'use strict';

// The line declares itself a spend record (there is a "DATE: attempt,") and does not fit the §3 format - so the
// spend happened, but did not land in the tally. The claim - CLAIM_LINE_RE; the full format - PARSES_RE (the
// same one the dashboard parser uses). Most often the cause is not the numbers but the node label: the format
// expects `Node` at the very start of the line, and a number behind a note is read by nothing, silently.

const i18n = require('../../i18n/index.cjs');
const { toEnglish, CLAIM_LINE_RE, PARSES_RE } = require('../../dashboard/spend-line.cjs');
const { cardLines, bulletList } = require('./support/lines.cjs');

const DATE_COLON_RE = /\d{4}-\d{2}-\d{2}:/;
const CANONICAL_NODES = Object.freeze(['Intent', 'Spec', 'Kit', 'Run', 'Core']);
const CANONICAL_NODE_SET = new Set(CANONICAL_NODES);
// Optional model tag in spend lines: "@<model-id>" or "model: <model-id>" (e.g. @gemini-4-hydrogen, @deepseek-v4.1-flash).
// Leading boundary excludes emails (user@example.com); trailing lookahead drops sentence punctuation.
const AT_MODEL_RE = /(?:^|[\s(\[,;])@([A-Za-z][A-Za-z0-9._/-]*[A-Za-z0-9])(?=$|[\s)\],;.:!?\u2014])/;
const MODEL_KV_RE = /\bmodel\s*:\s*([A-Za-z][A-Za-z0-9._/-]*[A-Za-z0-9])(?=$|[\s)\],;.:!?\u2014])/i;
const NODE_DATE_RE = /`([^`]+)`,\s*(\d{4}-\d{2}-\d{2}):/;
const ENGINE_AFTER_DASH_RE = /\u2014\s*([a-z][a-z0-9-]*):/;

/** Extract an optional @model or "model: <id>" tag from a spend line; returns the bare id or null. */
function extractModelTag(line) {
  const s = String(line || '');
  const at = AT_MODEL_RE.exec(s);
  if (at) return at[1];
  const kv = MODEL_KV_RE.exec(s);
  return kv ? kv[1] : null;
}

/**
 * Parse key metadata from a spend-claim line without altering PARSES_RE strictness.
 * Returns { node, isCanonicalNode, date, engine, model, parses } or null for non-claim lines.
 */
function parseSpendLine(line) {
  const t = toEnglish(String(line || '').trim());
  if (!DATE_COLON_RE.test(t) || !CLAIM_LINE_RE.test(t)) return null;
  const nd = NODE_DATE_RE.exec(t);
  const node = nd ? nd[1] : null;
  const date = nd ? nd[2] : null;
  const eng = ENGINE_AFTER_DASH_RE.exec(t);
  return {
    node,
    isCanonicalNode: node ? CANONICAL_NODE_SET.has(node) : false,
    date,
    engine: eng ? eng[1] : null,
    model: extractModelTag(t),
    parses: PARSES_RE.test(t),
  };
}

function run({ root }) {
  const bad = [];
  for (const { file, line } of cardLines(root)) {
    if (!DATE_COLON_RE.test(line)) continue;
    const t = toEnglish(line.trim());
    if (CLAIM_LINE_RE.test(t) && !PARSES_RE.test(t)) bad.push(`${file}: ${t.replace(/^-\s*/, '').slice(0, 90)}`);
  }
  if (!bad.length) return [];
  return [i18n.message('board.attempt-parses.header', { n: bad.length }, 'ru') + bulletList(bad)];
}

module.exports = {
  id: 'attempt-parses',
  since: null,
  run,
  CANONICAL_NODES,
  AT_MODEL_RE,
  MODEL_KV_RE,
  extractModelTag,
  parseSpendLine,
};
