#!/usr/bin/env node
'use strict';

/**
 * plumb-reading - the Plumb reading gate (AGENTS.md section 2, "The Plumb"; contract v2.0):
 * a live card (`in-progress`, `review`) in Epic 7 (`channels`) or Epic 8 (`competencies`)
 * carries either a Plumb reading line (`- `Plumb`, YYYY-MM-DD: ...`), an explicit
 * `Plumb not called` marker, or an `exception:` entry naming `plumb-reading` in `## History`.
 * Cards in `backlog`, `todo`, `done` (including `done/`) and other epics are not judged (prohibition 5).
 *
 *   node .forma/board/checks/plumb-reading.cjs --board [--root <dir>]
 *   node .forma/board/checks/plumb-reading.cjs --selftest
 *
 * Exit codes: 0 - green; 1 - a live Epic 7/8 card lacks a Plumb reading or explicit skip; 2 - runtime error.
 * Module: require('./plumb-reading.cjs') -> { id, since, run, runBoard, selftest, ... }
 * Part of the core: carries no project traces (prohibition 16). ASCII only (prohibition 19).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { cardFiles, zone, field } = require('../../dashboard/lib/card.cjs');

const LIVE = new Set(['in-progress', 'review']);
const PLUMB_EPICS = new Set([7, 8]);

const PLUMB_LINE_RE = /^\s*-\s*`Plumb`\s*,\s*\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2})?:/m;
const PLUMB_SKIP_RE = /\bPlumb not called\b/i;
const PLUMB_EXC_RE = /exception:\s*[^\n]*\bplumb-reading\b/i;

const quiet = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

function epicTagOf(text) {
  const m = quiet(field(text, 'epic')).match(/^(\d+)\./);
  if (!m) return null;
  const n = Number(m[1]);
  return PLUMB_EPICS.has(n) ? `epic-${n}` : null;
}

function hasPlumbLine(history) {
  return PLUMB_LINE_RE.test(String(history || ''));
}

function hasPlumbNotCalled(history) {
  return PLUMB_SKIP_RE.test(String(history || ''));
}

function hasPlumbException(history) {
  return String(history || '').split(/\r?\n/).some((l) => PLUMB_EXC_RE.test(l));
}

function codeOf(file) {
  return (path.basename(file).match(/card-\d+/) || [path.basename(file)])[0];
}

/** Board scan: live Epic 7/8 cards must record a Plumb reading, `Plumb not called`, or `exception: plumb-reading`. */
function runBoard({ root } = {}) {
  root = root || process.cwd();
  const lines = [];
  let red = 0;
  let cardsScanned = 0;
  let cardsJudged = 0;
  for (const file of cardFiles(root)) {
    if (path.basename(path.dirname(file)) === 'done') continue;
    let text;
    try { text = fs.readFileSync(file, 'utf8'); } catch { continue; }
    cardsScanned += 1;
    const status = quiet(field(text, 'status'));
    if (!LIVE.has(status)) continue;
    const epicTag = epicTagOf(text);
    if (!epicTag) continue;
    cardsJudged += 1;
    const code = codeOf(file);
    const history = zone(text, 'history');
    if (hasPlumbLine(history) || hasPlumbNotCalled(history) || hasPlumbException(history)) {
      lines.push({ status: 'green', fact: `${code}: ${epicTag} carries a Plumb reading or explicit skip` });
    } else {
      red += 1;
      lines.push({
        status: 'red',
        fact: `${code}: ${epicTag} in ${status} has no Plumb reading, no "Plumb not called", and no exception: plumb-reading in History`,
      });
    }
  }
  return { ready: red === 0, lines, cardsScanned, cardsJudged, red };
}

/** Registry form: red findings as strings, an empty list when clean. */
function run(ctx = {}) {
  const r = runBoard({ root: ctx.root });
  return r.lines.filter((l) => l.status === 'red').map((l) => 'plumb-reading: ' + l.fact);
}

// ---- --selftest -----------------------------------------------------------------------------------

function probeCard(name, status, epic, historyLines, resultLines) {
  return (
    '---\nid: "' + name + '"\nstatus: "' + status + '"\nassignee: "Spec"\nepic: "' + epic + '"\n' +
    'labels: ["goal-channels"]\n---\n# ' + name +
    '\n\n## Task\n910 | tooling | probe | 3 | probe\n\n## Kit\n\n## History\n' +
    (historyLines || []).join('\n') + '\n\n## Result\n' + (resultLines || []).join('\n') + '\n'
  );
}

function writeProbe(dir, name, text, inDone) {
  const p = inDone
    ? path.join(dir, '.devtool', 'features', 'done', name + '.md')
    : path.join(dir, '.devtool', 'features', name + '.md');
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, text);
}

function selftest() {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP) ? process.env.FORMA_TEST_TMP : os.tmpdir();
  const dir = fs.mkdtempSync(path.join(base, 'plumb-reading-'));
  const today = new Date().toISOString().slice(0, 10);
  const results = [];
  const check = (name, cond) => results.push({ ok: !!cond, name });
  const name = (k, slug) => 'card-' + (910 + k) + '-' + slug;
  try {
    writeProbe(dir, name(1, 'plumb-line'), probeCard(name(1, 'plumb-line'), 'in-progress', '7. Channels', [
      '- `Plumb`, ' + today + ': local - role `run-probe`, confidence 92, gap 50.',
    ]));
    writeProbe(dir, name(2, 'not-called'), probeCard(name(2, 'not-called'), 'review', '7. Channels', [
      '- `Spec`, ' + today + ' 12:00: stage card - Plumb not called - direct catalog fit.',
    ]));
    writeProbe(dir, name(3, 'exception'), probeCard(name(3, 'exception'), 'in-progress', '8. Competencies', [
      '- `Intent`, ' + today + ': exception: plumb-reading - approved in session.',
    ]));
    writeProbe(dir, name(4, 'missing-e7'), probeCard(name(4, 'missing-e7'), 'in-progress', '7. Channels', [
      '- `Spec`, ' + today + ': stage card - created without Plumb.',
    ]));
    writeProbe(dir, name(5, 'missing-e8'), probeCard(name(5, 'missing-e8'), 'review', '8. Competencies', []));
    writeProbe(dir, name(6, 'backlog-e7'), probeCard(name(6, 'backlog-e7'), 'backlog', '7. Channels', []));
    writeProbe(dir, name(7, 'done-e7'), probeCard(name(7, 'done-e7'), 'done', '7. Channels', []), true);
    writeProbe(dir, name(8, 'epic10'), probeCard(name(8, 'epic10'), 'review', '10. Template', []));
    writeProbe(dir, name(9, 'wrong-zone'), probeCard(name(9, 'wrong-zone'), 'in-progress', '7. Channels', [], [
      '- `Spec`, ' + today + ': Plumb not called.',
    ]));

    const r = runBoard({ root: dir });
    const hasRed = (n) => r.lines.some((l) => l.status === 'red' && l.fact.includes(String(910 + n)));
    const hasAny = (n) => r.lines.some((l) => l.fact.includes(String(910 + n)));
    check('Plumb reading line on epic-7 = GREEN', !hasRed(1) && hasAny(1));
    check('Plumb not called on epic-7 = GREEN', !hasRed(2) && hasAny(2));
    check('exception: plumb-reading on epic-8 = GREEN', !hasRed(3) && hasAny(3));
    check('missing Plumb on live epic-7 = RED', hasRed(4));
    check('missing Plumb on review epic-8 = RED', hasRed(5));
    check('backlog epic-7 is not judged', !hasAny(6));
    check('done/ epic-7 is not judged', !hasAny(7));
    check('epic-10 is not judged', !hasAny(8));
    check('Plumb not called outside History = RED', hasRed(9));
    check('run() returns three findings', run({ root: dir }).length === 3);

    const failed = results.filter((x) => !x.ok);
    return {
      ok: failed.length === 0,
      note: failed.length ? 'mismatch: ' + failed.map((x) => x.name).join('; ') : 'selftest ok',
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// ---- CLI ------------------------------------------------------------------------------------------

function cli(argv) {
  const ri = argv.indexOf('--root');
  const root = ri >= 0 ? path.resolve(argv[ri + 1]) : process.cwd();
  if (argv.includes('--selftest')) {
    const st = selftest();
    console.log((st.ok ? 'PASS ' : 'FAIL ') + st.note);
    return st.ok ? 0 : 1;
  }
  if (argv.length && !argv.includes('--board')) {
    console.error('usage: node plumb-reading.cjs --board [--root <dir>] | --selftest');
    return 2;
  }
  const r = runBoard({ root });
  for (const l of r.lines) console.log((l.status === 'green' ? 'PASS ' : 'FAIL ') + l.fact);
  if (!r.lines.length) console.log(`no judged card on ${r.cardsScanned} card(s)`);
  console.log(r.ready ? 'plumb-reading: green' : `plumb-reading: ${r.red} finding(s)`);
  return r.ready ? 0 : 1;
}

module.exports = {
  id: 'plumb-reading',
  since: null,
  run,
  runBoard,
  selftest,
  hasPlumbLine,
  hasPlumbNotCalled,
  hasPlumbException,
  epicTagOf,
};

if (require.main === module) {
  try {
    process.exit(cli(process.argv.slice(2)));
  } catch (e) {
    console.error('plumb-reading: ' + e.message);
    process.exit(e.exitCode || 2);
  }
}
