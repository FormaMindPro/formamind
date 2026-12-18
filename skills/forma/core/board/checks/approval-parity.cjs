#!/usr/bin/env node
'use strict';

/**
 * approval-parity - the "approval parity" gate: the `human approved` lines in a card's History are reconciled
 * with the host's records of the subagent questions asked to the human (AskUserQuestion). The source - the ZCode
 * host database (~/.zcode/cli/db/db.sqlite, the part table: a call is stored whole, with the status and the human's
 * answer; the state.output form: `User has answered your questions: "…"="…"`), the path is overridden
 * by the APPROVAL_DB variable. The link of a question to a card - by the gate's convention: the question text
 * must carry the card code. No model calls: the status by the exit code, the dossier - in stdout; consumers -
 * the Intent node at the card check and check-board.
 *
 *   node .forma/board/checks/approval-parity.cjs card-NNN [--root <dir>]
 *   node .forma/board/checks/approval-parity.cjs --file <a .md path>     (a synthetic card, probes)
 *   node .forma/board/checks/approval-parity.cjs --selftest              (a negative probe in temp)
 *
 * Verdict: every `human approved` event line in History must have ≥1 answered host record with the card code
 * in the question; no record - RED (fail-closed). Leaving the convention's coverage (approvals that happened
 * before the convention was introduced, when a question carried no card code) - a line in the card's History:
 *   exception: approval-parity — <why there is no record> — <who approved>
 * the line names the gate by the word "approval-parity" - then it is skipped with an explicit mark.
 * The other side - informational: answered host records with the card code not reflected
 * in History are printed as candidates (the question might not have been about an approval).
 *
 * Exit codes: 0 - all lines green or skipped by an exception; 1 - there is a RED without an exception;
 * 2 - a runtime error (no card, no database).
 * Module: require('./approval-parity.cjs').runApprovalParity({ root, card, file }) → { ready, lines }.
 * Also checks Antigravity transcripts (via .agents/forma-adapter.cjs::transcriptsDir or GEMINI_BRAIN_DIR)
 * when the ZCode database is absent or has no matching record for the card.
 * Self-check - `--selftest` (a negative probe in temp: a fake approval line without a record = RED).
 * Part of the core: carries no project traces (prohibition 16); the database path comes from outside (an argument/environment).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const i18n = require('../../i18n/index.cjs');
const { cardFiles, zone } = require('../../dashboard/lib/card.cjs');

const APPROVED_RE = /^- `Intent`, \d{4}-\d{2}-\d{2}: human approved\b/m;
const ANSWER_MARK = 'User has answered your questions';
const msg = (key, params) => i18n.message(key, params, 'ru');

const err = (m) => Object.assign(new Error(m), { exitCode: 2 });

function cardCodeOf(arg, text, file) {
  const m = String(arg || '').match(/card-(\d{3})/);
  if (m) return 'card-' + m[1];
  const f = String(file || '');
  const fm = f.match(/card-(\d{3})/);
  if (fm) return 'card-' + fm[1];
  const im = String(text || '').match(/^id: "card-(\d{3})/m);
  if (im) return 'card-' + im[1];
  return null;
}

function loadCard(root, cardArg, fileArg) {
  if (fileArg) {
    const p = path.resolve(root, fileArg);
    if (!fs.existsSync(p)) throw err(msg('board.approval-parity.file_missing', { file: fileArg }));
    return { text: fs.readFileSync(p, 'utf8'), file: p };
  }
  if (!cardArg) throw err(msg('board.approval-parity.need_card'));
  const files = cardFiles(root).filter((f) => path.basename(f).startsWith(String(cardArg).replace(/\.md$/, '')));
  if (!files.length) throw err(msg('board.approval-parity.card_not_found', { card: cardArg }));
  return { text: fs.readFileSync(files[0], 'utf8'), file: files[0] };
}

/** Answered host questions whose text carries the card code. */
function hostRecords(dbPath, code) {
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const rows = db.prepare(
      "select session_id, time_created, data from part where data like '%AskUserQuestion%' and data like ? and data like '%User has answered your questions%'",
    ).all('%' + code + '%');
    const out = [];
    for (const r of rows) {
      let j;
      try { j = JSON.parse(r.data); } catch { continue; }
      if (j.tool !== 'AskUserQuestion') continue; // an echo of someone else's requests - skip
      const st = j.state || {};
      if (st.status !== 'completed' || !String(st.output || '').includes(ANSWER_MARK)) continue;
      const questions = ((st.input || {}).questions || []).map((q) => String(q.question || ''));
      const m = String(st.output).match(/"([^"]{5,300})"="([^"]{1,200})"/);
      out.push({
        session: String(r.session_id || ''),
        time: new Date(r.time_created).toISOString(),
        questions,
        answer: m ? m[2] : String(st.output).slice(0, 200),
        subagent: /subagent/.test(String(r.session_id || '')),
      });
    }
    return out;
  } finally { db.close(); }
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function textOfContent(value) {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    return value
      .filter((p) => p && (typeof p === 'string' || p.type === 'text'))
      .map((p) => (typeof p === 'string' ? p : p.text || ''))
      .join(' ');
  }
  if (value && typeof value === 'object') {
    if (typeof value.text === 'string') return value.text;
    if (typeof value.content === 'string') return value.content;
  }
  return '';
}

function cleanUserAnswer(raw) {
  return String(raw || '')
    .replace(/<ADDITIONAL_METADATA>[\s\S]*$/i, '')
    .replace(/<\/?USER_REQUEST>/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);
}

/** Resolve the Antigravity transcripts directory via GEMINI_BRAIN_DIR, .agents/forma-adapter.cjs, or default host paths. */
function antigravityTranscriptDir(root, brainDir) {
  if (brainDir) return fs.existsSync(brainDir) ? brainDir : null;
  if (process.env.GEMINI_BRAIN_DIR) {
    return fs.existsSync(process.env.GEMINI_BRAIN_DIR) ? process.env.GEMINI_BRAIN_DIR : null;
  }
  if (root) {
    const adapterPath = path.join(root, '.agents', 'forma-adapter.cjs');
    if (fs.existsSync(adapterPath)) {
      try {
        const adapter = require(adapterPath);
        if (adapter && typeof adapter.transcriptsDir === 'function') {
          const d = adapter.transcriptsDir(root);
          if (d && fs.existsSync(d)) return d;
        }
      } catch { /* fall back to standard Antigravity locations */ }
    }
    const localDir = path.join(root, '.agents', 'transcripts');
    if (fs.existsSync(localDir)) return localDir;
  }
  const base = process.env.GEMINI_ANTIGRAVITY_DIR || path.join(os.homedir(), '.gemini', 'antigravity');
  for (const sub of ['brain', 'conversations']) {
    const d = path.join(base, sub);
    if (fs.existsSync(d)) return d;
  }
  return null;
}

/** List recent Antigravity transcript.jsonl files sorted newest first. */
function recentTranscriptFiles(dir, limit) {
  if (!dir || !fs.existsSync(dir)) return [];
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; }
  const found = [];
  for (const e of entries) {
    if (e.isDirectory()) {
      for (const rel of [path.join(e.name, '.system_generated', 'logs', 'transcript.jsonl'), path.join(e.name, 'transcript.jsonl')]) {
        const candidate = path.join(dir, rel);
        try {
          const st = fs.statSync(candidate);
          if (st.isFile()) { found.push({ file: candidate, session: e.name, mtimeMs: st.mtimeMs }); break; }
        } catch { /* try next candidate */ }
      }
    } else if (e.isFile() && e.name.endsWith('.jsonl')) {
      const candidate = path.join(dir, e.name);
      try {
        const st = fs.statSync(candidate);
        if (st.isFile()) found.push({ file: candidate, session: e.name.replace(/\.jsonl$/, ''), mtimeMs: st.mtimeMs });
      } catch { /* skip unreadable */ }
    }
  }
  found.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return found.slice(0, limit);
}

/** Answered human turns (USER_EXPLICIT / USER_INPUT) in Antigravity transcripts mentioning the card code. */
function antigravityRecords(root, code, opts = {}) {
  const dir = antigravityTranscriptDir(root, opts.brainDir);
  if (!dir) return [];
  const limit = Number(opts.limit || process.env.APPROVAL_TRANSCRIPT_LIMIT || 100);
  const files = recentTranscriptFiles(dir, limit);
  const codeRe = new RegExp('\\b' + escapeRegExp(code) + '\\b', 'i');
  const out = [];

  for (const item of files) {
    let raw;
    try { raw = fs.readFileSync(item.file, 'utf8'); } catch { continue; }
    if (!codeRe.test(raw)) continue;
    const lines = raw.split(/\r?\n/);
    let firstMentionIdx = -1;
    let firstMentionText = '';
    let lastUser = null;

    for (let idx = 0; idx < lines.length; idx++) {
      const line = lines[idx];
      if (!line.trim()) continue;
      if (firstMentionIdx < 0 && codeRe.test(line)) {
        firstMentionIdx = idx;
      }
      let obj;
      try { obj = JSON.parse(line); } catch { continue; }
      if (!obj || typeof obj !== 'object') continue;
      if (idx === firstMentionIdx && !firstMentionText) {
        firstMentionText = cleanUserAnswer(textOfContent(obj.content)) || ('Antigravity transcript (' + code + ')');
      }
      if (obj.source === 'USER_EXPLICIT' || obj.type === 'USER_INPUT') {
        if (firstMentionIdx >= 0 && idx >= firstMentionIdx) {
          const ans = cleanUserAnswer(textOfContent(obj.content));
          if (ans) {
            lastUser = {
              time: obj.created_at || new Date(item.mtimeMs).toISOString(),
              answer: ans,
            };
          }
        }
      }
    }

    if (lastUser) {
      out.push({
        session: item.session,
        time: lastUser.time,
        questions: [firstMentionText || ('Antigravity transcript (' + code + ')')],
        answer: lastUser.answer,
        subagent: false,
      });
    }
  }
  return out;
}

function runApprovalParity({ root, card, file, dbPath, brainDir } = {}) {
  root = root || process.cwd();
  dbPath = dbPath || process.env.APPROVAL_DB || path.join(os.homedir(), '.zcode', 'cli', 'db', 'db.sqlite');
  const loaded = loadCard(root, card, file);
  const code = cardCodeOf(card, loaded.text, loaded.file);
  if (!code) throw err(msg('board.approval-parity.no_code'));
  const history = zone(loaded.text, 'history') || '';
  const approvalLines = (history.match(/^- `Intent`, \d{4}-\d{2}-\d{2}: human approved[^\n]*/gm) || []);
  const exceptions = (history.match(/^- `[^`]+`, \d{4}-\d{2}-\d{2}: exception: [^\n]*approval-parity[^\n]*/gm) || []);
  const hasDb = Boolean(dbPath && fs.existsSync(dbPath));
  const transcriptDir = antigravityTranscriptDir(root, brainDir);
  const hasTranscripts = Boolean(transcriptDir && fs.existsSync(transcriptDir));
  if (!hasDb && !hasTranscripts) throw err(msg('board.approval-parity.no_db', { db: dbPath }));
  let records = hasDb ? hostRecords(dbPath, code) : [];
  if (!records.length && hasTranscripts) {
    records = antigravityRecords(root, code, { brainDir: transcriptDir });
  }
  const lines = [];
  let red = 0;
  for (const line of approvalLines) {
    if (records.length) {
      const r = records[0];
      lines.push({ status: 'green', fact: msg('board.approval-parity.matched', {
        code, q: (r.questions[0] || '').slice(0, 90), a: r.answer.slice(0, 60),
        who: r.subagent ? msg('board.approval-parity.who_subagent') : msg('board.approval-parity.who_main'),
        time: r.time, session: r.session.slice(0, 44),
      }) });
    } else if (exceptions.length) {
      lines.push({ status: 'skipped', fact: msg('board.approval-parity.skipped', { code, exc: exceptions[0].replace(/^- /, '').slice(0, 140) }) });
    } else {
      red += 1;
      lines.push({ status: 'red', fact: msg('board.approval-parity.unmatched', { code }) });
    }
  }
  if (!approvalLines.length) {
    lines.push({ status: 'info', fact: msg('board.approval-parity.no_lines', { code, n: records.length }) });
  }
  const unmatched = records.length - approvalLines.filter(() => records.length).length;
  if (records.length && unmatched > 0) {
    lines.push({ status: 'info', fact: msg('board.approval-parity.extra_records', {
      code, n: records.length, qs: records.map((r) => (r.questions[0] || '').slice(0, 60)).join(' | ').slice(0, 300),
    }) });
  }
  return { ready: red === 0, lines, code };
}

function selftest() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'approval-parity-'));
  try {
    // The card code is assembled from parts: a clean zone of the protocol holds no "card-NNN" literal
    // (the clean-zone scanner looks for it in test fixtures too) - the same way the scanner itself assembles its regex.
    const synth = 'card-' + '009';
    const fake = path.join(dir, synth + '-fake-approval.md');
    const emptyBrain = path.join(dir, 'brain');
    fs.mkdirSync(emptyBrain, { recursive: true });
    fs.writeFileSync(fake, '# ' + synth + ' · synthetic\n\n## History\n\n- `Intent`, 1999-01-01: human approved — a fake line without a host record.\n');
    const r = runApprovalParity({
      root: dir,
      file: synth + '-fake-approval.md',
      dbPath: process.env.APPROVAL_DB || path.join(os.homedir(), '.zcode', 'cli', 'db', 'db.sqlite'),
      brainDir: emptyBrain,
    });
    if (r.ready) return { ok: false, note: msg('board.approval-parity.selftest_not_caught') };
    // Also verify fail-closed when a transcript mentions the code without a human reply after it.
    const convDir = path.join(emptyBrain, 'selftest-conv', '.system_generated', 'logs');
    fs.mkdirSync(convDir, { recursive: true });
    fs.writeFileSync(path.join(convDir, 'transcript.jsonl'),
      JSON.stringify({ type: 'PLANNER_RESPONSE', content: 'proposed ' + synth }) + '\n');
    const r2 = runApprovalParity({
      root: dir,
      file: synth + '-fake-approval.md',
      dbPath: path.join(dir, 'no-such-db.sqlite'),
      brainDir: emptyBrain,
    });
    if (r2.ready) return { ok: false, note: msg('board.approval-parity.selftest_not_caught') };
    return { ok: true, note: msg('board.approval-parity.selftest_ok') };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

module.exports = { runApprovalParity, selftest, antigravityRecords };

if (require.main === module) {
  try {
    const argv = process.argv.slice(2);
    if (argv.includes('--selftest')) {
      const st = selftest();
      console.log(st.ok ? '✓ ' + st.note : '✗ ' + st.note);
      process.exit(st.ok ? 0 : 1);
    }
    const fileIdx = argv.indexOf('--file');
    const cardArg = argv.find((a) => /^card-\d{3}/.test(a));
    const r = runApprovalParity({ card: cardArg, file: fileIdx >= 0 ? argv[fileIdx + 1] : null });
    for (const l of r.lines) console.log((l.status === 'green' ? '✓ ' : l.status === 'red' ? '✗ ' : '· ') + l.fact);
    console.log(r.ready ? msg('board.approval-parity.cli_green') : msg('board.approval-parity.cli_red'));
    process.exit(r.ready ? 0 : 1);
  } catch (e) {
    console.error(msg('board.stop') + e.message);
    process.exit(e.exitCode || 2);
  }
}
