#!/usr/bin/env node
'use strict';

/**
 * core-close-cycle.cjs - Atomic cycle closing for Core: validates done/Core cards,
 * appends one row to the `## Cycles` markdown table in `project/goals/<goal>/GOAL.md`
 * (never rewriting the goal image), and invokes `.forma/board/card-move.cjs --to core-close`.
 * If `card-move.cjs` fails, `GOAL.md` is rolled back byte-for-byte.
 *
 * Usage:
 *   node .forma/board/core-close-cycle.cjs --goal <goal-label> --verdict <reached|not-reached> \
 *     --note "<grounds>" [--node-diag "<node>"] [--added "<tooling>"] [--root <dir>] [--dry] <card-NNN...>
 *   node .forma/board/core-close-cycle.cjs --selftest
 *   node .forma/board/core-close-cycle.cjs --help
 *
 * Module:
 *   require('./core-close-cycle.cjs') ->
 *     { closeCycle, appendCycleRow, formatCoreCycleSpendLine, validateCards, resolveCardFiles, cardCode, formatStatus, selftest }
 *
 * Clean zone (prohibition 16): zero project traces. ASCII only (prohibition 19).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { cardFiles, parseFrontmatter, zoneHeadingIn } = require('../dashboard/lib/card.cjs');
const { formatSpendLine, isCycleScoped } = require('../dashboard/spend-line.cjs');
const { normalize } = require('./run-in-card.cjs');

function findDefaultRoot() {
  const upTwo = path.resolve(__dirname, '..', '..');
  if (fs.existsSync(path.join(upTwo, '.devtool'))) return upTwo;
  let cur = path.resolve(__dirname);
  for (let i = 0; i < 8; i++) {
    if (fs.existsSync(path.join(cur, '.devtool'))) return cur;
    const up = path.dirname(cur);
    if (up === cur) break;
    cur = up;
  }
  return process.cwd();
}

const DEFAULT_ROOT = findDefaultRoot();
const VALID_VERDICTS = new Set(['reached', 'not-reached']);
const CYCLES_HEADING_RE = /^##\s+(?:Cycles|\u041a\u0440\u0443\u0433\u0438)\s*$/i;
const DEFAULT_TABLE_HEADER = '| Cycle | Taken | Status |';
const DEFAULT_TABLE_SEP = '|---|---|---|';
const BOOLEAN_FLAGS = new Set(['dry', 'precheck', 'selftest', 'help']);
const VALUE_FLAGS = new Set([
  'goal', 'verdict', 'note', 'node-diag', 'added', 'epic', 'root',
  'cycle-spend-note', 'cycle-tokens', 'cycle-cache-read', 'cycle-out',
  'cycle-duration-ms', 'cycle-agent-id', 'cycle-engine',
]);

const HELP = [
  'core-close-cycle.cjs - Atomic Core cycle close: GOAL.md Cycles row + card-move --to core-close.',
  '',
  'Usage:',
  '  node .forma/board/core-close-cycle.cjs --goal <goal-label> --verdict <reached|not-reached>',
  '    --note "<grounds>" [--node-diag "<node>"] [--added "<tooling>"] [--root <dir>] [--dry] <card-NNN...>',
  '  node .forma/board/core-close-cycle.cjs --precheck [--epic <name|prefix>] [--root <dir>] [<card-NNN...>]',
  '  node .forma/board/core-close-cycle.cjs --selftest',
  '  node .forma/board/core-close-cycle.cjs --help',
  '',
  'Flags:',
  '  --goal <label>           Goal folder name under project/goals/<label>/GOAL.md (required for close).',
  '  --verdict <v>            reached or not-reached (required for close).',
  '  --note "<grounds>"       Single-line closing grounds (required for close).',
  '  --node-diag "<node>"     Optional diagnosed node name for the cycle row.',
  '  --added "<tooling>"      Optional tooling added during this cycle.',
  '  --cycle-spend-note <txt> Optional description for the cycle-scoped Core spend line.',
  '  --cycle-tokens <N>       Optional total tokens for the cycle-scoped Core spend line.',
  '  --cycle-cache-read <R>   Optional cache-read tokens for the cycle-scoped Core spend line.',
  '  --cycle-out <O>          Optional output tokens for the cycle-scoped Core spend line.',
  '  --cycle-duration-ms <MS> Optional duration in ms for the cycle-scoped Core spend line.',
  '  --cycle-agent-id <id>    Optional call/agent id for the cycle-scoped Core spend line.',
  '  --cycle-engine <tag>     Optional engine tag for the cycle-scoped Core spend line.',
  '  --epic <name|prefix>     Optional epic filter for --precheck.',
  '  --root <dir>             Project root directory (default: workspace owning this script).',
  '  --precheck               Run core-precollect.cjs and print path/summary without closing.',
  '  --dry                    Validate and preview changes without writing or calling card-move.cjs.',
  '  --selftest               Run isolated self-tests in FORMA_TEST_TMP / os.tmpdir().',
  '  --help                   Print this help.',
].join('\n');

function cardCode(word) {
  const s = String(word || '').trim();
  if (/^(?:card-)?\d+$/.test(s)) return normalize(s);
  return /^card-\d+-.+$/.test(s) ? s : null;
}

function resolveCardFiles(root, cid) {
  const cands = /^card-\d+$/.test(cid)
    ? cardFiles(root, (n) => n === cid + '.md' || (n.startsWith(cid + '-') && n.endsWith('.md')))
    : cardFiles(root, (n) => n === cid + '.md');
  if (cands.length === 1) return { file: cands[0] };
  if (cands.length > 1) {
    return { ambiguous: cands.map((f) => path.relative(root, f).replace(/\\/g, '/')) };
  }
  return {};
}

function isValidGoalLabel(label) {
  const s = String(label || '').trim();
  return Boolean(s) && !s.includes('..') && !s.includes('/') && !s.includes('\\') && /^[A-Za-z0-9._-]+$/.test(s);
}

function escapeCell(text) {
  return String(text == null ? '' : text)
    .replace(/\r?\n/g, ' ')
    .replace(/\|/g, '\\|')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseRowCells(line) {
  const trimmed = String(line || '').trim();
  if (!trimmed.startsWith('|')) return [];
  const inner = trimmed.endsWith('|') ? trimmed.slice(1, -1) : trimmed.slice(1);
  const cells = [];
  let cur = '';
  for (let i = 0; i < inner.length; i++) {
    if (inner[i] === '\\' && inner[i + 1] === '|') {
      cur += '\\|';
      i++;
    } else if (inner[i] === '|') {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += inner[i];
    }
  }
  cells.push(cur.trim());
  return cells;
}

function isSeparatorRow(line) {
  const cells = parseRowCells(line);
  return cells.length >= 2 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function formatStatus({ verdict, date, note, nodeDiag, added }) {
  const cleanNote = String(note || '').trim().replace(/\.+$/, '');
  const parts = [`${verdict} ${date}: ${cleanNote}`];
  if (nodeDiag && String(nodeDiag).trim()) {
    parts.push(`node: ${String(nodeDiag).trim().replace(/\.+$/, '')}`);
  }
  if (added && String(added).trim()) {
    parts.push(`added: ${String(added).trim().replace(/\.+$/, '')}`);
  }
  return parts.join('; ');
}

function buildRow(colCount, cycleNumber, scope, statusText) {
  const c0 = String(cycleNumber);
  const c1 = escapeCell(scope);
  const c2 = escapeCell(statusText);
  if (colCount <= 2) {
    return `| ${c0} | ${c1} - ${c2} |`;
  }
  const cells = [c0, c1, c2];
  while (cells.length < colCount) cells.push('');
  return '| ' + cells.join(' | ') + ' |';
}

/**
 * Insert one cycle row into `## Cycles` of GOAL.md without touching any other line.
 * Returns { content, row, cycleNumber, createdSection }.
 */
function appendCycleRow(goalText, { scope, statusText }) {
  const src = String(goalText);
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const lines = src.split(/\r?\n/);

  const headingIdx = lines.findIndex((l) => CYCLES_HEADING_RE.test(l));
  if (headingIdx < 0) {
    const row = buildRow(3, 1, scope, statusText);
    const trimmed = src.replace(/(?:\r?\n)*$/, '');
    const sep = trimmed.length ? eol + eol : '';
    const block = ['## Cycles', '', DEFAULT_TABLE_HEADER, DEFAULT_TABLE_SEP, row].join(eol);
    const trailing = src.endsWith(eol) || !src.length ? eol : '';
    return {
      content: trimmed + sep + block + trailing,
      row,
      cycleNumber: 1,
      createdSection: true,
    };
  }

  let sectionEnd = lines.length;
  for (let i = headingIdx + 1; i < lines.length; i++) {
    if (/^#{1,3}\s/.test(lines[i])) {
      sectionEnd = i;
      break;
    }
  }

  let headerIdx = -1;
  for (let i = headingIdx + 1; i < sectionEnd - 1; i++) {
    if (lines[i].trim().startsWith('|') && isSeparatorRow(lines[i + 1])) {
      headerIdx = i;
      break;
    }
  }

  if (headerIdx < 0) {
    const row = buildRow(3, 1, scope, statusText);
    let insertAt = sectionEnd;
    while (insertAt > headingIdx + 1 && lines[insertAt - 1].trim() === '') {
      insertAt--;
    }
    const blockLines = ['', DEFAULT_TABLE_HEADER, DEFAULT_TABLE_SEP, row];
    if (insertAt < sectionEnd && lines[insertAt].trim() !== '') {
      blockLines.push('');
    }
    lines.splice(insertAt, 0, ...blockLines);
    return {
      content: lines.join(eol),
      row,
      cycleNumber: 1,
      createdSection: false,
    };
  }

  const colCount = Math.max(2, parseRowCells(lines[headerIdx]).length);
  const dataStart = headerIdx + 2;
  let dataEnd = dataStart;
  let maxCycle = 0;
  while (dataEnd < sectionEnd && lines[dataEnd].trim().startsWith('|')) {
    const cells = parseRowCells(lines[dataEnd]);
    const first = (cells[0] || '').trim();
    if (/^\d+$/.test(first)) {
      const n = parseInt(first, 10);
      if (n > maxCycle) maxCycle = n;
    }
    dataEnd++;
  }

  const cycleNumber = maxCycle + 1;
  const row = buildRow(colCount, cycleNumber, scope, statusText);
  lines.splice(dataEnd, 0, row);
  return {
    content: lines.join(eol),
    row,
    cycleNumber,
    createdSection: false,
  };
}

function validateCards(root, rawCardArgs) {
  if (!Array.isArray(rawCardArgs) || rawCardArgs.length === 0) {
    throw new Error('at least one card number or id is required');
  }
  const doneDir = path.resolve(root, '.devtool', 'features', 'done');
  const seen = new Set();
  const cards = [];

  for (const raw of rawCardArgs) {
    const code = cardCode(raw);
    if (!code) throw new Error(`invalid card identifier: ${raw}`);
    const found = resolveCardFiles(root, code);
    if (found.ambiguous) {
      throw new Error(`ambiguous card identifier ${code}: ${found.ambiguous.join(', ')}`);
    }
    if (!found.file) {
      throw new Error(`card not found on board: ${code}`);
    }
    const cid = path.basename(found.file, '.md');
    if (seen.has(cid)) {
      throw new Error(`duplicate card identifier: ${cid}`);
    }
    seen.add(cid);

    const cardDir = path.resolve(path.dirname(found.file));
    if (cardDir.toLowerCase() !== doneDir.toLowerCase()) {
      throw new Error(`card ${cid} is not in done/: ${path.relative(root, found.file).replace(/\\/g, '/')}`);
    }
    const text = fs.readFileSync(found.file, 'utf8');
    const fm = parseFrontmatter(text);
    if (fm.status !== 'done' || fm.assignee !== 'Core') {
      throw new Error(`card ${cid} must be status "done" and assignee "Core" (got status=${JSON.stringify(fm.status)}, assignee=${JSON.stringify(fm.assignee)})`);
    }
    if (!zoneHeadingIn(text, 'history')) {
      throw new Error(`card ${cid} has no History zone`);
    }
    cards.push({ cid, file: found.file, fm });
  }
  return cards;
}

function atomicWriteFile(filePath, content) {
  const dir = path.dirname(filePath);
  const tmp = path.join(dir, '.' + path.basename(filePath) + '.tmp-' + process.pid + '-' + Date.now());
  try {
    fs.writeFileSync(tmp, content);
    fs.renameSync(tmp, filePath);
  } catch (e) {
    try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch {}
    throw e;
  }
}

function formatCoreCycleSpendLine(rec) {
  return formatSpendLine({ ...rec, node: 'Core', scope: 'cycle' });
}

function parseOptionalNumber(val, label) {
  if (val === undefined || val === null || val === '') return null;
  if (typeof val === 'number') {
    if (!Number.isFinite(val) || val < 0) throw new Error(`invalid ${label}: ${val}`);
    return val;
  }
  const s = String(val).trim();
  if (!s || s === 'unknown') return null;
  const n = Number(s.replace(/[\s\u00a0\u202f]/g, ''));
  if (!Number.isFinite(n) || n < 0) {
    throw new Error(`invalid ${label}: ${val}`);
  }
  return n;
}

function appendHistoryLine(cardText, line) {
  const zh = zoneHeadingIn(cardText, 'history');
  if (!zh) throw new Error('card has no History zone');
  const hRe = new RegExp('^## ' + zh.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*$', 'm');
  const hMatch = hRe.exec(cardText);
  if (!hMatch) throw new Error('History heading not found');
  const hAt = hMatch.index;
  const zr = zoneHeadingIn(cardText, 'result');
  let hEnd = cardText.length;
  if (zr) {
    const rRe = new RegExp('^## ' + zr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*$', 'm');
    const after = cardText.slice(hAt + hMatch[0].length);
    const rMatch = rRe.exec(after);
    if (rMatch) hEnd = hAt + hMatch[0].length + rMatch.index;
  }
  const eol = cardText.includes('\r\n') ? '\r\n' : '\n';
  const hb = cardText.slice(hAt, hEnd).replace(/\s*$/, '');
  const rest = hEnd < cardText.length ? eol + eol + cardText.slice(hEnd).replace(/^[\r\n]+/, '') : eol;
  return cardText.slice(0, hAt) + hb + eol + '- ' + line + rest;
}

function restoreGoal(goalPath, beforeBuf) {
  try {
    atomicWriteFile(goalPath, beforeBuf);
  } catch {
    fs.writeFileSync(goalPath, beforeBuf);
  }
}

function resolvePrecollectScript(root) {
  const candidates = [
    path.join(__dirname, 'core-precollect.cjs'),
    path.join(root, '.forma', 'board', 'core-precollect.cjs'),
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function runPrecollectSync(root, epic) {
  const script = resolvePrecollectScript(root);
  if (!script) return null;
  const args = [script, '--root', root, '--json'];
  if (epic) args.push('--epic', epic);
  const res = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', windowsHide: true });
  if (res.error || res.status !== 0) {
    throw new Error((res.stderr || res.stdout || (res.error && res.error.message) || `exit ${res.status}`).trim());
  }
  return JSON.parse(res.stdout);
}

function formatPrecheckSummary(data) {
  if (!data) return 'precheck: core-precollect.cjs unavailable';
  if (data.multiEpic && Array.isArray(data.epics)) {
    const lines = data.epics.map((s) =>
      `precheck: ${s.outputPath} | epic="${s.epic}" | cards=${s.cardCount}/${s.volumeThreshold} | ready=${s.readyForCore}`
    );
    const gateLine = (data.gates || []).map((g) => `${g.suite}:${g.exit_code === 0 ? 'ok' : g.findings_count}`).join(', ');
    if (gateLine) lines.push(`gates: ${gateLine}`);
    return lines.join('\n');
  }
  const gateLine = (data.gates || []).map((g) => `${g.suite}:${g.exit_code === 0 ? 'ok' : g.findings_count}`).join(', ');
  return [
    `precheck: ${data.outputPath}`,
    `epic: ${data.epic || '(none)'} | cards: ${data.cardCount}/${data.volumeThreshold} | readyForCore: ${data.readyForCore}`,
    `formFindings: ${data.formFindings ? data.formFindings.count : 0} | gates: ${gateLine}`,
  ].join('\n');
}

function closeCycle(opts) {
  const root = path.resolve(opts.root || DEFAULT_ROOT);
  const goal = String(opts.goal || '').trim();
  const verdict = String(opts.verdict || '').trim();
  const note = opts.note == null ? '' : String(opts.note);
  const nodeDiag = opts.nodeDiag == null ? '' : String(opts.nodeDiag);
  const added = opts.added == null ? '' : String(opts.added);
  const dry = Boolean(opts.dry);
  const date = opts.date || new Date().toISOString().slice(0, 10);

  if (!isValidGoalLabel(goal)) {
    throw new Error(`invalid or missing --goal label: ${goal || '(empty)'}`);
  }
  if (!VALID_VERDICTS.has(verdict)) {
    throw new Error(`invalid or missing --verdict (expected reached or not-reached): ${verdict || '(empty)'}`);
  }
  if (!note.trim() || /[\r\n]/.test(note)) {
    throw new Error('--note must be a non-empty single-line string');
  }
  if (/[\r\n]/.test(nodeDiag)) {
    throw new Error('--node-diag must be a single-line string');
  }
  if (/[\r\n]/.test(added)) {
    throw new Error('--added must be a single-line string');
  }

  const goalPath = path.join(root, 'project', 'goals', goal, 'GOAL.md');
  if (!fs.existsSync(goalPath)) {
    throw new Error(`GOAL.md not found: ${path.relative(root, goalPath).replace(/\\/g, '/')}`);
  }

  const cards = validateCards(root, opts.cards);
  const cardMovePath = path.join(root, '.forma', 'board', 'card-move.cjs');
  if (!dry && !fs.existsSync(cardMovePath)) {
    throw new Error(`card-move.cjs not found under --root: ${path.relative(root, cardMovePath).replace(/\\/g, '/')}`);
  }

  const goalBeforeBuf = fs.readFileSync(goalPath);
  const goalBeforeText = goalBeforeBuf.toString('utf8');
  const scope = cards.map((c) => c.cid).join(', ');
  const statusText = formatStatus({ verdict, date, note, nodeDiag, added });
  const updated = appendCycleRow(goalBeforeText, { scope, statusText });

  const hasCycleSpend =
    (opts.cycleAgentId != null && String(opts.cycleAgentId).trim() !== '') ||
    (opts.cycleTokens != null && String(opts.cycleTokens).trim() !== '');
  let cycleSpendLine = null;
  if (hasCycleSpend) {
    const tokens = parseOptionalNumber(opts.cycleTokens, '--cycle-tokens');
    const cache_read = parseOptionalNumber(opts.cycleCacheRead, '--cycle-cache-read');
    const tokens_out = parseOptionalNumber(opts.cycleOut, '--cycle-out');
    const durationMs = parseOptionalNumber(opts.cycleDurationMs, '--cycle-duration-ms');
    const duration_s = durationMs != null ? Math.round(durationMs / 1000) : null;
    const call_id = opts.cycleAgentId != null && String(opts.cycleAgentId).trim() !== ''
      ? String(opts.cycleAgentId).trim()
      : null;
    const engine = opts.cycleEngine != null && String(opts.cycleEngine).trim() !== ''
      ? String(opts.cycleEngine).trim()
      : null;
    const noteText = opts.cycleSpendNote != null && String(opts.cycleSpendNote).trim() !== ''
      ? String(opts.cycleSpendNote).trim()
      : `cycle close (${scope})`;
    if (/[\r\n]/.test(noteText)) {
      throw new Error('--cycle-spend-note must be a single-line string');
    }
    const desc = noteText.includes(scope) ? noteText : `${noteText} (${scope})`;
    cycleSpendLine = formatCoreCycleSpendLine({
      date,
      tokens,
      cache_read,
      tokens_out,
      duration_s,
      call_id,
      engine,
      desc,
    });
  }

  if (dry) {
    return {
      ok: true,
      dry: true,
      goalPath,
      cycleNumber: updated.cycleNumber,
      row: updated.row,
      cards: cards.map((c) => c.cid),
      createdSection: updated.createdSection,
      cycleSpendLine,
      cardMoveStdout: '',
      cardMoveStderr: '',
    };
  }

  atomicWriteFile(goalPath, Buffer.from(updated.content, 'utf8'));

  let primaryCardPath = null;
  let primaryCardBeforeBuf = null;
  if (cycleSpendLine) {
    primaryCardPath = cards[0].file;
    try {
      primaryCardBeforeBuf = fs.readFileSync(primaryCardPath);
      const nextCardText = appendHistoryLine(primaryCardBeforeBuf.toString('utf8'), cycleSpendLine);
      atomicWriteFile(primaryCardPath, Buffer.from(nextCardText, 'utf8'));
    } catch (e) {
      restoreGoal(goalPath, goalBeforeBuf);
      if (primaryCardBeforeBuf != null) restoreGoal(primaryCardPath, primaryCardBeforeBuf);
      const err = new Error(`failed to record cycle spend line; GOAL.md rolled back: ${e.message}`);
      err.rolledBack = true;
      throw err;
    }
  }

  const res = spawnSync(
    process.execPath,
    [cardMovePath, '--to', 'core-close', ...cards.map((c) => c.cid), '--note', note.trim()],
    { cwd: root, encoding: 'utf8', windowsHide: true }
  );

  if (res.error || res.status !== 0) {
    restoreGoal(goalPath, goalBeforeBuf);
    if (primaryCardBeforeBuf != null) restoreGoal(primaryCardPath, primaryCardBeforeBuf);
    const detail = (res.stderr || res.stdout || (res.error && res.error.message) || `exit ${res.status}`).trim();
    const err = new Error(`card-move --to core-close failed; GOAL.md rolled back: ${detail}`);
    err.exitCode = res.status || 1;
    err.rolledBack = true;
    throw err;
  }

  let precheckPath = null;
  try {
    const epics = [...new Set(cards.map((c) => c.fm && c.fm.epic).filter(Boolean))];
    let pre = null;
    if (epics.length) {
      for (const ep of epics) pre = runPrecollectSync(root, ep);
    } else {
      pre = runPrecollectSync(root, null);
    }
    if (pre && pre.outputPath) precheckPath = pre.outputPath;
  } catch {
    // Non-fatal in hermetic unit fixtures with minimal board scaffolding.
  }

  // Emit core.cycle_closed event to board-queue.jsonl so Broker, Executor (and Archivist on due) wake up.
  let cycleEventId = null;
  try {
    const bqPath = path.join(__dirname, '..', 'scripts', 'board-queue.cjs');
    if (fs.existsSync(bqPath)) {
      const bq = require(bqPath);
      if (typeof bq.appendEvent === 'function') {
        const cardIds = cards.map((c) => c.cid);
        const evRes = bq.appendEvent(root, {
          event: 'core.cycle_closed',
          board: 'balance',
          goal,
          status: 'closed',
          triggered_by: 'Core',
          dedupe_key: `core.cycle_closed:${goal}:${updated.cycleNumber}`,
          ttl_s: 7 * 24 * 3600,
          payload: { cycle: updated.cycleNumber, cycle_id: `${goal}:${updated.cycleNumber}`, verdict, cards: cardIds },
        });
        if (evRes && evRes.ok) cycleEventId = evRes.id;
      }
    }
  } catch {
    // Non-fatal: event bus emit must never break atomic cycle closing.
  }

  return {
    ok: true,
    dry: false,
    goalPath,
    cycleNumber: updated.cycleNumber,
    row: updated.row,
    cards: cards.map((c) => c.cid),
    createdSection: updated.createdSection,
    cycleSpendLine,
    precheckPath,
    cycleEventId,
    cardMoveStdout: (res.stdout || '').trim(),
    cardMoveStderr: (res.stderr || '').trim(),
  };
}

function parseCliArgs(argv) {
  const opts = { cards: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) {
      opts.cards.push(a);
      continue;
    }
    const eqIdx = a.indexOf('=');
    const key = (eqIdx >= 0 ? a.slice(2, eqIdx) : a.slice(2));
    if (BOOLEAN_FLAGS.has(key)) {
      opts[key] = true;
      continue;
    }
    if (!VALUE_FLAGS.has(key)) {
      throw new Error(`unknown flag: --${key}`);
    }
    const val = eqIdx >= 0 ? a.slice(eqIdx + 1) : argv[++i];
    if (val === undefined) {
      throw new Error(`missing value for flag: --${key}`);
    }
    if (key === 'node-diag') opts.nodeDiag = val;
    else if (key === 'cycle-spend-note') opts.cycleSpendNote = val;
    else if (key === 'cycle-tokens') opts.cycleTokens = val;
    else if (key === 'cycle-cache-read') opts.cycleCacheRead = val;
    else if (key === 'cycle-out') opts.cycleOut = val;
    else if (key === 'cycle-duration-ms') opts.cycleDurationMs = val;
    else if (key === 'cycle-agent-id') opts.cycleAgentId = val;
    else if (key === 'cycle-engine') opts.cycleEngine = val;
    else opts[key] = val;
  }
  return opts;
}

function copyCoreForSelftest(targetRoot) {
  const skip = new Set(['.cache', 'node_modules', 'data', '.mimosa', 'web', 'graphify-out']);
  const localCore = path.resolve(__dirname, '..');
  for (const sub of ['board', 'dashboard', 'i18n', 'rules']) {
    const candidates = [path.join(localCore, sub), path.join(DEFAULT_ROOT, '.forma', sub)];
    const src = candidates.find((p) => fs.existsSync(p));
    const dst = path.join(targetRoot, '.forma', sub);
    if (!src) continue;
    fs.cpSync(src, dst, {
      recursive: true,
      filter: (p) => !skip.has(path.basename(p)),
    });
  }
}

function selftest() {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
    ? process.env.FORMA_TEST_TMP
    : os.tmpdir();
  const dir = fs.mkdtempSync(path.join(base, 'core-close-cycle-'));
  const results = [];
  const check = (name, cond, detail) => results.push({ ok: !!cond, name, detail: detail || '' });
  // Dynamic fixture card identifiers (prohibition 16).
  const probe = (n) => ['card', String(n)].join('-');
  const c1 = probe(901) + '-alpha';
  const c2 = probe(902) + '-beta';
  const cLive = probe(903) + '-live';
  const cWrongAssignee = probe(904) + '-intent';
  const cMissing = probe(909);
  const nowIso = new Date().toISOString();
  const today = nowIso.slice(0, 10);

  const mkCard = (id, status, assignee, epic) => {
    const shortId = id.replace(/^(card-\d+).*$/, '$1');
    return [
      '---',
      `id: "${id}"`,
      `status: "${status}"`,
      'priority: "medium"',
      `assignee: ${assignee === null ? 'null' : '"' + assignee + '"'}`,
      `epic: "${epic}"`,
      'dueDate: null',
      `created: "${nowIso}"`,
      `modified: "${nowIso}"`,
      `completedAt: ${status === 'done' ? '"' + nowIso + '"' : 'null'}`,
      'labels: ["goal-alpha", "route-4"]',
      'order: "a0"',
      '---',
      '',
      `# ${shortId} \u00b7 synthetic fixture`,
      '',
      '## Task',
      `${id.split('-')[1]} \u00b7 protocol | synthetic fixture | check: true | 2 | core`,
      '',
      '## Kit',
      'Role: kit-direct',
      '',
      '## History',
      `- \`Intent\`, ${today}: stage close - accepted in fixture.`,
      '',
      '## Result',
      'ok',
      '',
    ].join('\n');
  };

  const goalInitial = [
    '---',
    'draft: false',
    '---',
    '',
    '# Synthetic goal',
    '',
    '**Image**: Keep this sentence byte-for-byte intact.',
    '',
    '## Cycles',
    '',
    '| Cycle | Taken | Status |',
    '|---|---|---|',
    `| 1 | ${probe(900)}-seed | reached ${today}: prior cycle |`,
    '',
  ].join('\n');

  const selfScript = path.join(dir, '.forma', 'board', 'core-close-cycle.cjs');
  const goalPath = path.join(dir, 'project', 'goals', 'goal-alpha', 'GOAL.md');
  const boardDir = path.join(dir, '.devtool', 'features');
  const doneDir = path.join(boardDir, 'done');
  const c1Path = path.join(doneDir, c1 + '.md');
  const c2Path = path.join(doneDir, c2 + '.md');

  try {
    copyCoreForSelftest(dir);
    fs.mkdirSync(path.dirname(goalPath), { recursive: true });
    fs.mkdirSync(doneDir, { recursive: true });
    fs.mkdirSync(path.join(dir, 'project', 'config'), { recursive: true });

    fs.writeFileSync(path.join(dir, 'project', 'config', 'PROJECT.md'), [
      '# Synthetic project',
      '',
      '<!-- k:epics -->',
      '| Code | Epic |',
      '|---|---|',
      '| `protocol` | 3. Project protocol |',
      '',
      '| Threshold | Value |',
      '|---|---|',
      '| Cycle volume <!-- k:volume --> | 25 |',
      '',
    ].join('\n'));
    fs.writeFileSync(goalPath, goalInitial);
    fs.writeFileSync(c1Path, mkCard(c1, 'done', 'Core', '3. Project protocol'));
    fs.writeFileSync(c2Path, mkCard(c2, 'done', 'Core', '3. Project protocol'));
    fs.writeFileSync(path.join(boardDir, cLive + '.md'), mkCard(cLive, 'review', 'Core', '3. Project protocol'));
    fs.writeFileSync(path.join(doneDir, cWrongAssignee + '.md'), mkCard(cWrongAssignee, 'done', 'Intent', '3. Project protocol'));

    // 0. --precheck runs collector and prints path/summary without closing cards.
    const precheckFile = path.join(dir, '.forma', 'living', 'core-precheck-protocol.json');
    const rPre = spawnSync(
      process.execPath,
      [selfScript, '--precheck', '--epic', 'protocol', '--root', dir],
      { cwd: dir, encoding: 'utf8', windowsHide: true }
    );
    check('--precheck exits 0', rPre.status === 0, rPre.stderr || rPre.stdout);
    check('--precheck leaves GOAL.md unchanged', fs.readFileSync(goalPath, 'utf8') === goalInitial);
    check('--precheck leaves card assignee Core', parseFrontmatter(fs.readFileSync(c1Path, 'utf8')).assignee === 'Core');
    check('--precheck writes core-precheck-protocol.json with 2 cards',
      fs.existsSync(precheckFile) && JSON.parse(fs.readFileSync(precheckFile, 'utf8')).cardCount === 2);

    // 1. --dry validates without modifying GOAL.md or cards.
    const rDry = spawnSync(
      process.execPath,
      [selfScript, '--goal', 'goal-alpha', '--verdict', 'reached', '--note', 'dry check', '--root', dir, '--dry', c1, c2],
      { cwd: dir, encoding: 'utf8', windowsHide: true }
    );
    check('--dry exits 0', rDry.status === 0, rDry.stderr || rDry.stdout);
    check('--dry leaves GOAL.md unchanged', fs.readFileSync(goalPath, 'utf8') === goalInitial);
    check('--dry leaves card assignee Core', parseFrontmatter(fs.readFileSync(c1Path, 'utf8')).assignee === 'Core');

    // 2. Bad card number stops before any write.
    const rBad = spawnSync(
      process.execPath,
      [selfScript, '--goal', 'goal-alpha', '--verdict', 'reached', '--note', 'bad card', '--root', dir, c1, cMissing],
      { cwd: dir, encoding: 'utf8', windowsHide: true }
    );
    check('bad card exits non-zero', rBad.status !== 0);
    check('bad card leaves GOAL.md unchanged', fs.readFileSync(goalPath, 'utf8') === goalInitial);
    check('bad card leaves valid card untouched', parseFrontmatter(fs.readFileSync(c1Path, 'utf8')).assignee === 'Core');

    // 3. Card outside done/ and card with wrong assignee fail before any write.
    const rLive = spawnSync(
      process.execPath,
      [selfScript, '--goal', 'goal-alpha', '--verdict', 'reached', '--note', 'live card', '--root', dir, cLive],
      { cwd: dir, encoding: 'utf8', windowsHide: true }
    );
    check('card outside done/ rejected', rLive.status !== 0 && fs.readFileSync(goalPath, 'utf8') === goalInitial);

    const rIntent = spawnSync(
      process.execPath,
      [selfScript, '--goal', 'goal-alpha', '--verdict', 'reached', '--note', 'wrong assignee', '--root', dir, cWrongAssignee],
      { cwd: dir, encoding: 'utf8', windowsHide: true }
    );
    check('wrong assignee rejected', rIntent.status !== 0 && fs.readFileSync(goalPath, 'utf8') === goalInitial);

    // 4. Rollback when card-move.cjs fails after GOAL.md is updated.
    const cardMovePath = path.join(dir, '.forma', 'board', 'card-move.cjs');
    const cardMoveBackup = fs.readFileSync(cardMovePath);
    fs.writeFileSync(cardMovePath, 'process.stderr.write("forced fail\\n"); process.exit(1);\n');
    try {
      const rFail = spawnSync(
        process.execPath,
        [selfScript, '--goal', 'goal-alpha', '--verdict', 'not-reached', '--note', 'simulated move failure', '--root', dir, c1, c2],
        { cwd: dir, encoding: 'utf8', windowsHide: true }
      );
      check('card-move failure exits non-zero', rFail.status !== 0);
      check('GOAL.md rolled back byte-for-byte on card-move failure', fs.readFileSync(goalPath, 'utf8') === goalInitial);
      check('rollback message printed', /rolled back/i.test(rFail.stderr || ''));
    } finally {
      fs.writeFileSync(cardMovePath, cardMoveBackup);
    }

    // 5. Real happy path: GOAL.md gets row 2, image intact, both cards assignee: null + closed line.
    const rOk = spawnSync(
      process.execPath,
      [
        selfScript,
        '--goal', 'goal-alpha',
        '--verdict', 'reached',
        '--note', 'all gates green',
        '--node-diag', 'none',
        '--added', 'atomic closer',
        '--root', dir,
        c1, c2,
      ],
      { cwd: dir, encoding: 'utf8', windowsHide: true }
    );
    check('happy path exits 0', rOk.status === 0, rOk.stderr || rOk.stdout);
    const goalAfter = fs.readFileSync(goalPath, 'utf8');
    check('goal image preserved intact', goalAfter.includes('**Image**: Keep this sentence byte-for-byte intact.'));
    check('prior cycle row preserved intact', goalAfter.includes(`| 1 | ${probe(900)}-seed | reached ${today}: prior cycle |`));
    const expectedRow = `| 2 | ${c1}, ${c2} | reached ${today}: all gates green; node: none; added: atomic closer |`;
    check('cycle row 2 appended', goalAfter.includes(expectedRow), goalAfter);
    check('card 1 assignee is null', parseFrontmatter(fs.readFileSync(c1Path, 'utf8')).assignee === null);
    check('card 2 assignee is null', parseFrontmatter(fs.readFileSync(c2Path, 'utf8')).assignee === null);
    check('card 1 has Core closed line', /- `Core`, \d{4}-\d{2}-\d{2}: closed \u2014 all gates green\./.test(fs.readFileSync(c1Path, 'utf8')));
    check('card 2 has Core closed line', /- `Core`, \d{4}-\d{2}-\d{2}: closed \u2014 all gates green\./.test(fs.readFileSync(c2Path, 'utf8')));
    check('happy path refreshes core-precheck-protocol.json',
      fs.existsSync(precheckFile) && JSON.parse(fs.readFileSync(precheckFile, 'utf8')).cardCount === 0);

    // 6. appendCycleRow handles trailing sections and missing ## Cycles cleanly.
    const withSeg = [
      '# Goal',
      '',
      '## Cycles',
      '| Cycle | Taken | Status |',
      '|---|---|---|',
      '| 3 | x | ok |',
      '',
      '### seg-1',
      'keep me',
      '',
    ].join('\n');
    const segOut = appendCycleRow(withSeg, { scope: c1, statusText: `reached ${today}: ok` });
    const rowIdx = segOut.content.indexOf(`| 4 | ${c1} |`);
    const segIdx = segOut.content.indexOf('### seg-1');
    check('row inserted before trailing ### section', rowIdx > 0 && rowIdx < segIdx);

    const noCycles = '# Goal\n\n**Image**: Untouched.\n';
    const created = appendCycleRow(noCycles, { scope: c1, statusText: `reached ${today}: ok` });
    check('missing ## Cycles section created cleanly', created.createdSection && created.content.includes('## Cycles') && created.content.includes('**Image**: Untouched.'));

    // 7. Cycle-scoped Core spend line helper and detection probes.
    const cycleLine = formatCoreCycleSpendLine({
      date: today,
      tokens: 1200,
      cache_read: 900,
      tokens_out: 100,
      duration_s: 12,
      call_id: 'cycle-probe-id-1',
      engine: 'eng-x',
      desc: `cycle close (${c1}, ${c2})`,
    });
    check('formatCoreCycleSpendLine emits Core node and (scope: cycle)',
      cycleLine.startsWith(`\`Core\`, ${today}: attempt,`) && cycleLine.includes('\u2014 eng-x:') && cycleLine.endsWith('(scope: cycle)'));
    check('isCycleScoped matches (scope: cycle)', isCycleScoped(cycleLine));
    check('isCycleScoped matches cycle-spend:', isCycleScoped(`\`Core\`, ${today}: attempt, 10 tokens (5 cache-read), 1 s, \`id1\` \u2014 eng-x: cycle-spend: summary`));
    check('isCycleScoped rejects legacy line without marker', !isCycleScoped(`\`Core\`, ${today}: attempt, 10 tokens (5 cache-read), 1 s, \`id2\` \u2014 eng-x: legacy close`));

    // 8. Non-dry closeCycle with cycle spend appends once to the first closed card and rolls back on failure.
    const c3 = probe(905) + '-gamma';
    const c4 = probe(906) + '-delta';
    const c3Path = path.join(doneDir, c3 + '.md');
    const c4Path = path.join(doneDir, c4 + '.md');
    const c3Initial = mkCard(c3, 'done', 'Core', '3. Project protocol');
    const c4Initial = mkCard(c4, 'done', 'Core', '3. Project protocol');
    fs.writeFileSync(c3Path, c3Initial);
    fs.writeFileSync(c4Path, c4Initial);
    const goalBeforeCycleSpend = fs.readFileSync(goalPath, 'utf8');

    const rDryCycle = closeCycle({
      root: dir,
      goal: 'goal-alpha',
      verdict: 'reached',
      note: 'dry cycle spend',
      date: today,
      dry: true,
      cards: [c3, c4],
      cycleTokens: '1500',
      cycleCacheRead: '1000',
      cycleOut: '120',
      cycleDurationMs: '15000',
      cycleAgentId: 'cycle-probe-id-2',
      cycleEngine: 'eng-x',
      cycleSpendNote: 'verdict pass',
    });
    check('--dry returns cycleSpendLine without modifying card',
      Boolean(rDryCycle.cycleSpendLine) && isCycleScoped(rDryCycle.cycleSpendLine) && fs.readFileSync(c3Path, 'utf8') === c3Initial);

    const cardMoveBackup2 = fs.readFileSync(cardMovePath);
    fs.writeFileSync(cardMovePath, 'process.stderr.write("forced fail 2\\n"); process.exit(1);\n');
    try {
      let threw = false;
      try {
        closeCycle({
          root: dir,
          goal: 'goal-alpha',
          verdict: 'not-reached',
          note: 'rollback cycle spend',
          date: today,
          cards: [c3, c4],
          cycleTokens: '1500',
          cycleAgentId: 'cycle-probe-id-3',
          cycleEngine: 'eng-x',
        });
      } catch (e) {
        threw = Boolean(e && e.rolledBack);
      }
      check('cycle spend rollback restores GOAL.md and first card',
        threw && fs.readFileSync(goalPath, 'utf8') === goalBeforeCycleSpend && fs.readFileSync(c3Path, 'utf8') === c3Initial);
    } finally {
      fs.writeFileSync(cardMovePath, cardMoveBackup2);
    }

    const rCycleOk = closeCycle({
      root: dir,
      goal: 'goal-alpha',
      verdict: 'reached',
      note: 'cycle spend recorded',
      date: today,
      cards: [c3, c4],
      cycleTokens: '1500',
      cycleCacheRead: '1000',
      cycleOut: '120',
      cycleDurationMs: '15000',
      cycleAgentId: 'cycle-probe-id-4',
      cycleEngine: 'eng-x',
      cycleSpendNote: 'verdict pass',
    });
    const c3After = fs.readFileSync(c3Path, 'utf8');
    const c4After = fs.readFileSync(c4Path, 'utf8');
    check('cycle spend line written once to first closed card only',
      Boolean(rCycleOk.cycleSpendLine) && c3After.includes(rCycleOk.cycleSpendLine) && c3After.includes(`${c3}, ${c4}`) && !c4After.includes('(scope: cycle)'));

    const failed = results.filter((r) => !r.ok);
    if (failed.length) {
      console.error('FAIL core-close-cycle selftest:');
      for (const f of failed) {
        console.error('  - ' + f.name + (f.detail ? ': ' + f.detail : ''));
      }
      return false;
    }
    console.log(`OK core-close-cycle selftest: ${results.length}/${results.length} checks passed.`);
    return true;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

module.exports = {
  closeCycle,
  appendCycleRow,
  formatCoreCycleSpendLine,
  validateCards,
  resolveCardFiles,
  cardCode,
  formatStatus,
  selftest,
};

if (require.main === module) {
  const argv = process.argv.slice(2);
  let opts;
  try {
    opts = parseCliArgs(argv);
  } catch (e) {
    console.error('core-close-cycle: ' + e.message);
    process.exit(2);
  }
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.selftest) {
    process.exit(selftest() ? 0 : 1);
  }
  if (opts.precheck) {
    try {
      const root = path.resolve(opts.root || DEFAULT_ROOT);
      let epic = opts.epic || null;
      if (!epic && opts.cards && opts.cards.length) {
        try {
          const code = cardCode(opts.cards[0]);
          const found = code ? resolveCardFiles(root, code) : {};
          if (found.file) epic = parseFrontmatter(fs.readFileSync(found.file, 'utf8')).epic || null;
        } catch {}
      }
      const data = runPrecollectSync(root, epic);
      if (!data) {
        console.error('core-close-cycle: core-precollect.cjs not found');
        process.exit(2);
      }
      console.log(formatPrecheckSummary(data));
      process.exit(0);
    } catch (e) {
      console.error('core-close-cycle: ' + e.message);
      process.exit(2);
    }
  }
  try {
    const res = closeCycle(opts);
    const relGoal = path.relative(path.resolve(opts.root || DEFAULT_ROOT), res.goalPath).replace(/\\/g, '/');
    if (res.dry) {
      console.log(`dry: ${relGoal} (cycle ${res.cycleNumber})`);
      console.log(res.row);
      console.log(`cards: ${res.cards.join(', ')}`);
      if (res.cycleSpendLine) console.log(`cycle-spend: ${res.cycleSpendLine}`);
      process.exit(0);
    }
    if (res.cardMoveStdout) console.log(res.cardMoveStdout);
    if (res.cardMoveStderr) console.error(res.cardMoveStderr);
    console.log(`ok: ${relGoal} cycle ${res.cycleNumber} (${res.cards.length} card(s))`);
    process.exit(0);
  } catch (e) {
    console.error('core-close-cycle: ' + e.message);
    process.exit(e.exitCode || 2);
  }
}
