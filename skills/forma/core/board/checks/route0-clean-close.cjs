'use strict';

// route0-clean-close - non-breaking advisory check for closed route-0 cards and over-* labels.
//
// Legacy done cards are NOT turned into fatal findings: warnings are pushed to `ctx.info`
// (same non-fatal channel as core-closing.cjs and queue-digest.cjs) and `run()` returns [].
//
// Rules:
//   1. Closed (`status: done`) `route-0` card: warn when BOTH (`## Result` is empty OR no spend
//      line exists in `## History`) AND there is no explicit `exception:` line in `## History`.
//   2. Overlay labels (`over-*`): every `over-*` label must match `over-1`..`over-4`; warn on any
//      malformed overlay label (for example `over-9` or `over-x`).

const fs = require('fs');
const path = require('path');
const { boardDir, cardFiles, field, labelsOf, zone } = require('../../dashboard/lib/card.cjs');
const { toEnglish, SPEND_TOKENS_OR_UNKNOWN_RE } = require('../../dashboard/spend-line.cjs');

const VALID_OVERLAY_RE = /^over-[1-4]$/;
const ANY_OVERLAY_RE = /^over-/;
const EXCEPTION_RE = /(?:^|[\s:`])exception:\s*\S/im;

/** Return valid overlay labels (`over-1`..`over-4`), preserving order without duplicates. */
function extractOverlays(labels) {
  if (!Array.isArray(labels)) return [];
  const seen = new Set();
  const out = [];
  for (const raw of labels) {
    const label = String(raw || '').trim();
    if (VALID_OVERLAY_RE.test(label) && !seen.has(label)) {
      seen.add(label);
      out.push(label);
    }
  }
  return out;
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
 * Pure inspector for a single card's route-0 clean-close state and `over-*` labels.
 *
 * @param {string} cardText - Full markdown text of the card.
 * @param {{ file?: string, name?: string, status?: string, labels?: string[] }} [meta]
 */
function inspectRoute0AndOverlays(cardText, meta) {
  const text = String(cardText || '');
  const m = meta && typeof meta === 'object' ? meta : {};
  const file = m.file || m.name || null;
  const status = String(m.status !== undefined ? m.status : (field(text, 'status') || '')).trim();
  const labels = Array.isArray(m.labels) ? m.labels.map((l) => String(l || '').trim()).filter(Boolean) : labelsOf(text);
  const isRoute0 = labels.includes('route-0');

  const resultBody = zone(text, 'result');
  const historyBody = zone(text, 'history');
  const hasResult = resultBody.length > 0;
  const hasSpend = hasSpendLine(historyBody);
  const hasException = EXCEPTION_RE.test(historyBody);

  const rawOverlays = labels.filter((l) => ANY_OVERLAY_RE.test(l));
  const overlays = extractOverlays(rawOverlays);
  const invalidOverlays = rawOverlays.filter((l) => !VALID_OVERLAY_RE.test(l));

  const warnings = [];

  if (status === 'done' && isRoute0 && (!hasResult || !hasSpend) && !hasException) {
    const missing = [];
    if (!hasResult) missing.push('empty Result');
    if (!hasSpend) missing.push('no spend line');
    warnings.push({
      code: 'route0-bypass',
      level: 'warn',
      message: `route-0 closed with ${missing.join(' and ')} (no exception: line)`,
    });
  }

  for (const bad of invalidOverlays) {
    warnings.push({
      code: 'invalid-overlay',
      level: 'warn',
      message: `malformed overlay label "${bad}" (expected over-1..over-4)`,
    });
  }

  return {
    file,
    status,
    isRoute0,
    hasResult,
    hasSpend,
    hasException,
    overlays,
    invalidOverlays,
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
    const res = inspectRoute0AndOverlays(text, { file: name });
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
  extractOverlays,
  inspectRoute0AndOverlays,
};
