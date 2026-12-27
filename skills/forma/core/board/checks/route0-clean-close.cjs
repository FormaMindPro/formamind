'use strict';

// route0-clean-close - non-breaking advisory check for closed Epic 9 (Intent solo) cards (contract v2.0).
//
// Legacy done cards are NOT turned into fatal findings: warnings are pushed to `ctx.info`
// (same non-fatal channel as core-closing.cjs and queue-digest.cjs) and `run()` returns [].
//
// Rule:
//   Closed (`status: done`) Epic 9 (`Intent` solo, epic starting with `9.` or `9.N.`) card:
//   warn when (`## Result` is empty OR no spend line exists in `## History`)
//   AND there is no explicit `exception:` line in `## History`.

const fs = require('fs');
const path = require('path');
const { boardDir, cardFiles, field, zone } = require('../../dashboard/lib/card.cjs');
const { toEnglish, SPEND_TOKENS_OR_UNKNOWN_RE } = require('../../dashboard/spend-line.cjs');

const EPIC9_RE = /^9(?:\.\d+)?\./;
const EXCEPTION_RE = /(?:^|[\s:`])exception:\s*\S/im;

/** True when a card epic belongs to Epic 9 (Intent solo / Results). */
function isEpic9Solo(epic) {
  return EPIC9_RE.test(String(epic || '').trim());
}

/** True when a card history text contains at least one section 3 spend line (canonical or legacy Russian). */
function hasSpendLine(historyText) {
  if (!historyText) return false;
  for (const line of String(historyText).split(/\r?\n/)) {
    const t = toEnglish(line.trim());
    if (SPEND_TOKENS_OR_UNKNOWN_RE.test(t)) return true;
  }
  return false;
}

/**
 * Pure inspector for a single card's Epic 9 (Intent solo) clean-close state.
 *
 * @param {string} cardText - Full markdown text of the card.
 * @param {{ file?: string, name?: string, status?: string, epic?: string }} [meta]
 */
function inspectIntentSoloClose(cardText, meta) {
  const text = String(cardText || '');
  const m = meta && typeof meta === 'object' ? meta : {};
  const file = m.file || m.name || null;
  const status = String(m.status !== undefined ? m.status : (field(text, 'status') || '')).trim();
  const epic = String(m.epic !== undefined ? m.epic : (field(text, 'epic') || '')).trim();
  const epic9Solo = isEpic9Solo(epic);

  const resultBody = zone(text, 'result');
  const historyBody = zone(text, 'history');
  const hasResult = resultBody.length > 0;
  const hasSpend = hasSpendLine(historyBody);
  const hasException = EXCEPTION_RE.test(historyBody);

  const warnings = [];

  if (status === 'done' && epic9Solo && (!hasResult || !hasSpend) && !hasException) {
    const missing = [];
    if (!hasResult) missing.push('empty Result');
    if (!hasSpend) missing.push('no spend line');
    warnings.push({
      code: 'epic9-solo-bypass',
      level: 'warn',
      message: `epic 9 (Intent solo) closed with ${missing.join(' and ')} (no exception: line)`,
    });
  }

  return {
    file,
    status,
    epic,
    isEpic9Solo: epic9Solo,
    hasResult,
    hasSpend,
    hasException,
    warnings,
  };
}

function run({ root, info } = {}) {
  const base = root || process.cwd();
  if (!fs.existsSync(boardDir(base))) return [];
  if (!Array.isArray(info)) return [];

  for (const file of cardFiles(base, /^card-\d+.*\.md$/)) {
    let text;
    try { text = fs.readFileSync(file, 'utf8'); } catch { continue; }
    const name = path.basename(file);
    const res = inspectIntentSoloClose(text, { file: name });
    for (const w of res.warnings) {
      info.push(`route0-clean-close: warn: ${name} \u2014 ${w.message}`);
    }
  }
  return [];
}

module.exports = {
  id: 'route0-clean-close',
  since: null,
  run,
  isEpic9Solo,
  inspectIntentSoloClose,
};
