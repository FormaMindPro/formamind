'use strict';

/**
 * core-repeat-diagnosis.cjs - the stop gate of `Core` (AGENTS.md section 2, prohibition 14):
 * a second identical diagnosis in a row is a stop and a report to the human, not a third
 * reassembly. What counts is the repetition of the diagnosis, not of failure.
 *
 * The gate reads the cycle journal (project/ops/JOURNAL.md, then project/JOURNAL.md) and compares
 * the two most recent cycles (ordered by the date in the heading; file order breaks a tie). A
 * cycle's diagnosis is the node named on its "Verdict" line - one of Intent, Spec, Kit, Run - the
 * law's five pairs (AGENTS.md section 1). A "not reached" cycle names the node; a reached cycle
 * names no node. An explicit line `diagnosis: <text>` (or `diagnoz: <text>` in the journal's
 * language) overrides the node as the signature, so a repeated written diagnosis stops even when
 * the node word has drifted. Two not-reached cycles carrying the same signature - a stop.
 *
 *   node core-repeat-diagnosis.cjs [--root <dir>] [--journal <file>]
 *   require(...) -> { detectRepeatDiagnosis, readJournal, cycleBlocks, diagnosisOf, NODES }
 *
 * Exit codes: 0 - no repeat, 1 - stop, 2 - bad usage. No journal or fewer than two cycles - 0:
 * nothing to compare, not a defect. Pure reading: no write, no network, no engine paths.
 */

const fs = require('fs');
const path = require('path');
const i18n = require('../i18n/index.cjs');

// The Russian markup words, as data from ASCII source: the journal may be written in the project's
// language. Escapes keep this file free of Cyrillic (prohibition 19).
const W = {
  circle: '\u041a\u0440\u0443\u0433',        // "Krug" - circle
  verdict: '\u0412\u0435\u0440\u0434\u0438\u043a\u0442', // "Verdikt"
  notReached: '\u043d\u0435\\s+\u0434\u043e\u0441\u0442\u0438\u0433\u043d\u0443\u0442', // "not reached"
  reached: '\u0434\u043e\u0441\u0442\u0438\u0433\u043d\u0443\u0442', // "reached"
  noNode: '\u0443\u0437\u043b\u0430\\s+\u043d\u0435\u0442', // "no node"
  label: '(?:\u0443\u0437\u0435\u043b|\u0443\u0437\u043b\u0430|\u0434\u0438\u0430\u0433\u043d\u043e\u0437)', // node / diagnosis
  diagnosis: '\u0434\u0438\u0430\u0433\u043d\u043e\u0437', // "diagnoz"
};

const FENCE = /^\s*(?:```|~~~)/;
const CYCLE_HEADING = new RegExp('^##\\s+.*(?:' + W.circle + '|Circle|Cycle)', 'i');
const DATE = /[\u00b7]\s*(\d{4}-\d{2}-\d{2})/;
const VERDICT = new RegExp('(?:' + W.verdict + '|Verdict)', 'i');
const NOT_REACHED = new RegExp('not\\s+reached|' + W.notReached, 'i');
const REACHED = new RegExp('\\breached\\b|' + W.reached, 'i');
const NO_NODE = new RegExp(W.noNode + '|no\\s+node', 'i');
const NODE_LABEL = new RegExp('(?:' + W.label + '|node)[^A-Za-z]{0,8}`?(Intent|Spec|Kit|Run)`?', 'i');
const ANY_NODE = /\b(Intent|Spec|Kit|Run)\b/i;
const SIGNATURE = new RegExp('^(?:' + W.diagnosis + '|diagnosis)\\s*:\\s*(.+)$', 'i');
const BOLD_FIELD = /^\*\*.+\*\*\s*$/;

const NODES = ['Intent', 'Spec', 'Kit', 'Run'];

/** Canonical node spelling of a loose capture, or null. */
function normNode(value) {
  if (!value) return null;
  const low = String(value).trim().toLowerCase();
  return NODES.find((n) => n.toLowerCase() === low) || null;
}

/** The journal: the first readable of the two places; `{ path, raw }` or null. */
function readJournal(root, explicit) {
  const base = root || process.cwd();
  const candidates = explicit ? [explicit] : [
    path.join(base, 'project', 'ops', 'JOURNAL.md'),
    path.join(base, 'project', 'JOURNAL.md'),
  ];
  for (const p of candidates) {
    try { return { path: p, raw: fs.readFileSync(p, 'utf8') }; } catch {}
  }
  return null;
}

/** Cycle blocks of the journal, in file order; fenced example blocks (the entry template) skipped. */
function cycleBlocks(raw) {
  const lines = String(raw || '').split(/\r?\n/);
  const blocks = [];
  let inFence = false;
  let cur = null;
  for (const line of lines) {
    if (FENCE.test(line)) {
      inFence = !inFence;
      if (cur) cur.lines.push(line);
      continue;
    }
    if (!inFence && /^##\s/.test(line)) {
      if (cur) blocks.push(cur);
      cur = CYCLE_HEADING.test(line) ? { heading: line.replace(/^##\s+/, '').trim(), lines: [] } : null;
      continue;
    }
    if (cur) cur.lines.push(line);
  }
  if (cur) blocks.push(cur);
  return blocks;
}

/** The verdict paragraph: from the verdict line to the next blank line, bold field or heading. */
function verdictText(lines, at) {
  const out = [];
  for (let i = at; i < lines.length; i++) {
    const t = lines[i].trim();
    if (i > at && (!t || BOLD_FIELD.test(t) || /^#{1,6}\s/.test(t))) break;
    if (t) out.push(t);
  }
  return out.join(' ');
}

/** The diagnosis of one cycle block: { reached, node, signature, cycle }. */
function diagnosisOf(block) {
  const lines = block.lines || [];
  const cycle = block.heading || '';
  let written = null;
  for (const line of lines) {
    const m = String(line).trim().match(SIGNATURE);
    if (m) { written = m[1].trim().toLowerCase(); break; }
  }
  const at = lines.findIndex((l) => VERDICT.test(l));
  if (at < 0) return { reached: null, node: null, signature: written, cycle };
  const text = verdictText(lines, at);
  const notReached = NOT_REACHED.test(text);
  const reached = notReached ? false : REACHED.test(text);
  let node = null;
  if (notReached) {
    const labelled = text.match(NODE_LABEL);
    if (labelled) node = normNode(labelled[1]);
    else if (!NO_NODE.test(text)) node = normNode((text.match(ANY_NODE) || [])[1]);
  }
  return { reached, node, signature: written || node, cycle };
}

/** Does the same signature repeat across the two most recent cycles? { stop, node, latest, previous, cycles, journal }. */
function detectRepeatDiagnosis(opts = {}) {
  const root = opts.root || process.cwd();
  const journal = opts.raw != null
    ? { path: opts.path || '(inline)', raw: opts.raw }
    : readJournal(root, opts.journal);
  const raw = journal ? journal.raw : '';
  const cycles = cycleBlocks(raw).map((b) => {
    const d = diagnosisOf(b);
    return { ...d, date: (DATE.exec(b.heading) || [])[1] || '' };
  });
  if (cycles.length < 2) {
    return { stop: false, node: null, latest: cycles[cycles.length - 1] || null, previous: null, cycles, journal };
  }
  const ordered = cycles.map((c, i) => ({ c, i }))
    .sort((a, b) => (a.c.date < b.c.date ? -1 : a.c.date > b.c.date ? 1 : a.i - b.i))
    .map((x) => x.c);
  const previous = ordered[ordered.length - 2];
  const latest = ordered[ordered.length - 1];
  const stop = Boolean(
    previous.reached === false && latest.reached === false
    && previous.signature && latest.signature && previous.signature === latest.signature
  );
  return { stop, node: stop ? latest.node : null, latest, previous, cycles: ordered, journal };
}

function main(argv) {
  const take = (flag) => {
    const i = argv.indexOf(flag);
    if (i === -1) return undefined;
    const v = argv[i + 1];
    if (!v || v.startsWith('--')) return null;
    return v;
  };
  const root = take('--root');
  const journal = take('--journal');
  if (root === null || journal === null) {
    console.error('usage: node core-repeat-diagnosis.cjs [--root <dir>] [--journal <file>]');
    return 2;
  }
  const res = detectRepeatDiagnosis({ root: root || process.cwd(), journal: journal || undefined });
  if (res.stop) {
    console.error(i18n.message('gate.core_repeat_diagnosis',
      { node: res.node || '', cycle: (res.latest && res.latest.cycle) || '' }, 'ru'));
    return 1;
  }
  console.log(i18n.message('gate.core_repeat_ok', {}, 'ru'));
  return 0;
}

module.exports = { detectRepeatDiagnosis, readJournal, cycleBlocks, diagnosisOf, normNode, NODES };

if (require.main === module) process.exitCode = main(process.argv.slice(2));
