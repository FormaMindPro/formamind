#!/usr/bin/env node
'use strict';

/**
 * guard-brief-freeze - the brief freeze gate (AGENTS.md section 1, fail-closed): after the first goal
 * exists, a committed change under project/brief/ is stopped unless a card's History on the board carries
 * a "human approved" line naming this file. The brief is the anchor point: what the human said before the
 * first goal is never rewritten; a discrepancy with the end-image is named, never overwritten. No goal yet -
 * the brief is still being collected, nothing is frozen.
 *
 *   node .forma/board/checks/guard-brief-freeze.cjs                  (the frozen set, code 0)
 *   node .forma/board/checks/guard-brief-freeze.cjs --staged         (the list from `git diff --cached --name-only`)
 *   node .forma/board/checks/guard-brief-freeze.cjs --files <path>.. (the listed count as staged; probes without the index)
 *   node .forma/board/checks/guard-brief-freeze.cjs --selftest       (probes in the resolved temp base)
 *   node .forma/board/checks/guard-brief-freeze.cjs --wired          (inclusion into the pre-commit chain; fixes the local hook)
 *
 * The `--staged`/`--files` verdict: after the first goal, every staged file under project/brief/ must have a
 * "human approved" record (a line `- `Node`, YYYY-MM-DD: human approved ...` in the History zone of any card
 * of the board, closed ones included) naming the file; no record - RED and a message of which record is
 * required. The exception path - at the card's acceptance: an `exception:` line in History naming this gate
 * (the check-ready convention); it does not affect the commit. `--wired`: reads the actual commit hook
 * (`.git/hooks/pre-commit`) and the scripts it calls; if the chain does not call guard-brief-freeze.cjs it
 * appends the call into the local hook (outside git) and re-checks; no real commit is made.
 *
 * Exit codes: 0 - green; 1 - RED (a frozen file without an approval); 2 - a runtime error (no repository,
 * git unavailable, the self-probe mismatched).
 * Module: require('./guard-brief-freeze.cjs').runBriefFreeze({ root, staged }) -> { ready, lines, frozen, files }.
 * Part of the core: carries no project traces (prohibition 16). ASCII only (prohibition 19).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { cardFiles, zone } = require('../../dashboard/lib/card.cjs');

const BRIEF_REL = 'project/brief';
const GOALS_REL = 'project/goals';
const GOAL_FILE = 'GOAL.md';
const APPROVED_RE = /^- `[^`]+`, \d{4}-\d{2}-\d{2}: human approved\b/;

const err = (m) => Object.assign(new Error(m), { exitCode: 2 });
const norm = (p) => String(p).replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '');

/** The first goal's GOAL.md path (relative) when a goal exists, else null: before it the brief is still open. */
function firstGoal(root) {
  const goalsDir = path.join(root, GOALS_REL);
  let entries;
  try { entries = fs.readdirSync(goalsDir, { withFileTypes: true }); } catch { return null; }
  for (const e of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (!e.isDirectory()) continue;
    const rel = `${GOALS_REL}/${e.name}/${GOAL_FILE}`;
    if (fs.existsSync(path.join(root, rel))) return rel;
  }
  return null;
}

/** Every file under project/brief/ (recursive), relative paths; a missing directory - an empty list. */
function briefFiles(root) {
  const dir = path.join(root, BRIEF_REL);
  if (!fs.existsSync(dir)) return [];
  const out = [];
  const walk = (rel) => {
    const abs = path.join(dir, rel);
    for (const e of fs.readdirSync(abs, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) walk(r);
      else if (e.isFile()) out.push(BRIEF_REL + '/' + r);
    }
  };
  walk('');
  return out;
}

/** The frozen set: frozen only once the first goal exists, holding every file under project/brief/. */
function frozenSet(root) {
  const goal = firstGoal(root);
  return { frozen: Boolean(goal), goal, files: goal ? briefFiles(root) : [] };
}

/** "human approved" lines in a card's History; no History zone - an empty list. */
function approvedLines(cardText) {
  const history = zone(cardText, 'history');
  if (!history) return [];
  return history.split(/\r?\n/).filter((l) => APPROVED_RE.test(l));
}

/** Does the approval line name this file (a relative path, any slash direction). */
function lineNames(line, relPath) {
  return line.replace(/\\/g, '/').toLowerCase().includes(relPath.toLowerCase());
}

/** Search of an approval record over all the board's cards (including done/). */
function findApproval(root, relPath) {
  for (const card of cardFiles(root)) {
    let text;
    try { text = fs.readFileSync(card, 'utf8'); } catch { continue; }
    const hit = approvedLines(text).find((l) => lineNames(l, relPath));
    if (hit) return { card: path.basename(card), line: hit.trim() };
  }
  return null;
}

/** Core of the gate: the staged list against the frozen brief and the approval records. */
function runBriefFreeze({ root, staged } = {}) {
  root = root || process.cwd();
  const { frozen, goal, files } = frozenSet(root);
  const lines = [];
  if (!frozen) {
    lines.push({ status: 'info', fact: 'the brief is open: no goal exists yet, nothing is frozen' });
    return { ready: true, lines, frozen: false, goal: null, files: [], frozenSeen: 0 };
  }
  const prefix = BRIEF_REL + '/';
  const seen = new Set();
  let red = 0;
  let frozenSeen = 0;
  for (const raw of staged || []) {
    const p = norm(raw);
    if (!p || seen.has(p.toLowerCase())) continue;
    seen.add(p.toLowerCase());
    if (!p.toLowerCase().startsWith(prefix)) {
      lines.push({ status: 'green', fact: `${p}: outside ${prefix}, not frozen` });
      continue;
    }
    frozenSeen += 1;
    const ok = findApproval(root, p);
    if (ok) lines.push({ status: 'green', fact: `${p}: frozen, approval found (${ok.card})` });
    else {
      red += 1;
      lines.push({
        status: 'red',
        fact: `${p}: frozen brief after the first goal, no approval; a "human approved" line in any card History naming this file is required (exception: an "exception:" line in the gate card's History at acceptance)`,
      });
    }
  }
  if (!staged || staged.length === 0) lines.push({ status: 'info', fact: 'no staged files' });
  return { ready: red === 0, lines, frozen, goal, files, frozenSeen };
}

/** The staged list from the git index (read-only). */
function stagedFromGit(root) {
  const r = spawnSync('git', ['diff', '--cached', '--name-only'], { cwd: root, encoding: 'utf8', windowsHide: true });
  if (r.error || r.status !== 0) {
    throw err('git is unavailable: ' + String(r.stderr || (r.error && r.error.message) || 'unknown error').trim());
  }
  return String(r.stdout || '').split(/\r?\n/).filter(Boolean);
}

// ---- --wired: inclusion into the pre-commit chain ------------------------------------------------

const WIRE_SNIPPET =
  '# forma: guard-brief-freeze - the brief freeze gate (AGENTS.md section 1, fail-closed)\n' +
  'node .forma/board/checks/guard-brief-freeze.cjs --staged || exit 1\n';
const HOOK_FALLBACK =
  '#!/bin/sh\n' +
  WIRE_SNIPPET +
  '# forma: the protocol commit chain\n' +
  'exec node .forma/protocol/scripts/forma-commit.cjs --sync-staged\n';

/** Scripts the hook calls (`node ...`/`exec ...` lines with paths inside the repository). */
function hookRefs(hookText, root) {
  const refs = [];
  for (const m of String(hookText).matchAll(/(?:^|\n)\s*(?:exec\s+)?node\s+(\S+\.cjs)/g)) {
    const p = path.resolve(root, m[1]);
    if (fs.existsSync(p) && !refs.includes(p)) refs.push(p);
  }
  return refs;
}

function chainHasWire(root) {
  const hook = path.join(root, '.git', 'hooks', 'pre-commit');
  if (!fs.existsSync(hook)) return { hook, refs: [], wired: false, hookText: null };
  const hookText = fs.readFileSync(hook, 'utf8');
  const refs = hookRefs(hookText, root);
  const wired = hookText.includes('guard-brief-freeze.cjs') || refs.some((p) => {
    try { return fs.readFileSync(p, 'utf8').includes('guard-brief-freeze.cjs'); } catch { return false; }
  });
  return { hook, refs, wired, hookText };
}

/** Check (and fix) of the gate's inclusion into the pre-commit chain; no commit is made. */
function runWired(root) {
  root = root || process.cwd();
  if (!fs.existsSync(path.join(root, '.git'))) throw err('not a git repository: ' + root);
  let state = chainHasWire(root);
  const lines = [];
  if (!state.wired) {
    if (!fs.existsSync(state.hook)) {
      fs.mkdirSync(path.dirname(state.hook), { recursive: true });
      fs.writeFileSync(state.hook, HOOK_FALLBACK);
      lines.push({ status: 'info', fact: 'the commit hook was created' });
    } else if (!state.hookText.includes('guard-brief-freeze.cjs')) {
      const nl = state.hookText.includes('\r\n') ? '\r\n' : '\n';
      const parts = state.hookText.split(/\r?\n/);
      const at = parts[0].startsWith('#!') ? 1 : 0; // right behind the shebang, before the rest of the chain
      parts.splice(at, 0, ...WIRE_SNIPPET.trimEnd().split('\n'));
      fs.writeFileSync(state.hook, parts.join(nl));
      lines.push({ status: 'info', fact: 'the gate call was appended to the commit hook' });
    }
    try { fs.chmodSync(state.hook, 0o755); } catch { /* an FS without chmod - git will run the hook anyway */ }
    state = chainHasWire(root);
  }
  lines.push({ status: 'info', fact: 'hook: ' + path.relative(root, state.hook) + (state.refs.length ? '; chain: ' + state.refs.map((p) => path.relative(root, p)).join(', ') : '') });
  if (!state.wired) {
    lines.push({ status: 'red', fact: 'the gate is not in the commit chain' });
    return { ready: false, lines };
  }
  lines.push({ status: 'green', fact: 'the gate is the first line of the commit chain' });
  return { ready: true, lines };
}

// ---- --selftest: probes in the resolved temp base -------------------------------------------------

function writeTree(dir, files) {
  for (const [rel, text] of Object.entries(files)) {
    const p = path.join(dir, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, text);
  }
}

function selftest() {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP) ? process.env.FORMA_TEST_TMP : os.tmpdir();
  const dir = fs.mkdtempSync(path.join(base, 'brief-freeze-'));
  const today = new Date().toISOString().slice(0, 10);
  const results = [];
  const check = (name, cond) => results.push({ ok: !!cond, name });
  // Fixture names - dynamic (prohibition 16): a card-NNN literal in a clean-zone source is caught by the trace check.
  const name = (k, slug) => 'card-' + (900 + k) + '-' + slug + '.md';
  const card = (body) => '# probe\n\n## History\n\n' + body + '\n';
  try {
    writeTree(dir, {
      'project/brief/idea.md': '# idea\n',
      'project/brief/reference/ref.md': '# reference\n',
    });
    // 1: no goal yet - the brief is open, a change passes
    const r1 = runBriefFreeze({ root: dir, staged: ['project/brief/idea.md'] });
    check('no goal yet = the brief is not frozen (green)', r1.ready && !r1.frozen);
    // 2: the first goal exists - a brief change without an approval = RED
    writeTree(dir, { 'project/goals/goal-alpha/GOAL.md': '# goal alpha\n' });
    const r2 = runBriefFreeze({ root: dir, staged: ['project/brief/idea.md'] });
    check('after the first goal a brief change without an approval = RED', !r2.ready && r2.frozen);
    // 3: a foreign file = GREEN
    const r3 = runBriefFreeze({ root: dir, staged: ['src/other/file.txt', 'README.md'] });
    check('foreign files = GREEN', r3.ready);
    // 4: a mention without the words "human approved" = RED (not every line counts)
    writeTree(dir, { ['.devtool/features/' + name(1, 'mention')]:
      card('- `Intent`, ' + today + ': the frozen file project/brief/idea.md was discussed, there was no approval.') });
    const r4 = runBriefFreeze({ root: dir, staged: ['project/brief/idea.md'] });
    check('a mention without "human approved" = RED', !r4.ready);
    // 5: an approval naming the file = GREEN
    writeTree(dir, { ['.devtool/features/' + name(2, 'approved')]:
      card('- `Intent`, ' + today + ': human approved - the edit of project/brief/idea.md was approved by the human.') });
    const r5 = runBriefFreeze({ root: dir, staged: ['project/brief/idea.md'] });
    check('an approval naming the file = GREEN', r5.ready);
    // 6: a nested brief file without an approval = RED
    const r6 = runBriefFreeze({ root: dir, staged: ['project/brief/reference/ref.md'] });
    check('a nested brief file without an approval = RED', !r6.ready);
    // 7: an approval for the nested file in a closed card = GREEN
    writeTree(dir, { ['.devtool/features/done/' + name(3, 'approved-ref')]:
      card('- `Intent`, ' + today + ': human approved - the edit of project/brief/reference/ref.md was approved by the human.') });
    const r7 = runBriefFreeze({ root: dir, staged: ['project/brief/reference/ref.md'] });
    check('an approval in a closed card = GREEN', r7.ready);
    // 8: the frozen set is dynamic - the brief files present
    const r8 = runBriefFreeze({ root: dir, staged: [] });
    check('the frozen set lists the brief files', r8.frozen && r8.files.length === 2);
    const failed = results.filter((r) => !r.ok);
    return {
      ok: failed.length === 0,
      note: failed.length ? 'mismatch: ' + failed.map((r) => r.name).join('; ') : 'selftest ok',
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// ---- CLI ------------------------------------------------------------------------------------------

function printFrozen(root) {
  const { frozen, goal, files } = frozenSet(root);
  if (!frozen) {
    console.log('the brief is open: no goal yet, nothing is frozen');
    return { frozen, files, goal };
  }
  console.log('frozen brief files (a goal exists: ' + goal + '):');
  for (const f of files) console.log('  ' + f);
  console.log('total: ' + files.length);
  return { frozen, files, goal };
}

module.exports = { runBriefFreeze, runWired, frozenSet, briefFiles, firstGoal, selftest, stagedFromGit };

if (require.main === module) {
  const argv = process.argv.slice(2);
  const root = process.cwd();
  try {
    if (argv.includes('--selftest')) {
      const st = selftest();
      console.log((st.ok ? 'PASS ' : 'FAIL ') + st.note);
      process.exit(st.ok ? 0 : 1);
    }
    if (argv.includes('--wired')) {
      const r = runWired(root);
      for (const l of r.lines) console.log((l.status === 'green' ? 'PASS ' : l.status === 'red' ? 'FAIL ' : 'INFO ') + l.fact);
      console.log(r.ready ? 'guard-brief-freeze: wired' : 'guard-brief-freeze: not wired');
      process.exit(r.ready ? 0 : 1);
    }
    const fi = argv.indexOf('--files');
    let staged = null;
    if (fi >= 0) staged = argv.slice(fi + 1).filter((a) => !a.startsWith('--'));
    else if (argv.includes('--staged')) staged = stagedFromGit(root);
    else {
      printFrozen(root);
      process.exit(0);
    }
    const r = runBriefFreeze({ root, staged });
    for (const l of r.lines) console.log((l.status === 'green' ? 'PASS ' : l.status === 'red' ? 'FAIL ' : 'INFO ') + l.fact);
    console.log(r.ready ? 'guard-brief-freeze: green' : 'guard-brief-freeze: RED');
    process.exit(r.ready ? 0 : 1);
  } catch (e) {
    console.error('guard-brief-freeze: ' + e.message);
    process.exit(e.exitCode || 2);
  }
}
