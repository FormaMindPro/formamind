'use strict';

// Cards in `done` with `assignee: "Core"` - accepted by the human, waiting for the `Core` cycle closing (§7, "`done` - two
// states in one column"). This is a normal queue, not a violation: cards accumulate until the cycle reaches its volume
// or the human calls `Core`. So the check returns nothing into the violations - it only puts one info line into `ctx.info`
// (if the runner gave it). The queue is never red.
//
// Cards closed BEFORE the rule was introduced do not land here: they have `assignee: null`.
//
// It also holds prohibition 5 (AGENTS.md §5): every cycle entry in the journal ends with a filled "What was missing"
// field - an absent or empty field is a violation, named with the cycle's heading. The field is found through the core
// dictionary phrases (`journal_missing`), never a code literal; fenced example blocks (the entry template) are skipped.
// A project without a journal has nothing to close yet - silence, not an error.

const fs = require('fs');
const path = require('path');
const i18n = require('../../i18n/index.cjs');
const { boardDir } = require('../../dashboard/lib/card.cjs');

const FENCE = /^\s*(?:```|~~~)/;
// "Krug" / Circle / Cycle as a top-level heading - the journal's language is not fixed.
const CYCLE_HEADING = new RegExp('^##\\s+.*(?:' + '\u041a\u0440\u0443\u0433' + '|Circle|Cycle)', 'i');
const BOLD_FIELD = /^\*\*.+\*\*\s*$/;

/** The journal path in the installed project (project/ops first, the older project/ next); null when neither reads. */
function readJournal(root) {
  const base = root || process.cwd();
  for (const p of [path.join(base, 'project', 'ops', 'JOURNAL.md'), path.join(base, 'project', 'JOURNAL.md')]) {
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

/** Text on the label line after the phrase itself (a one-line field), ignoring bold marks and placeholder angles. */
function inlineValue(line) {
  let t = String(line).replace(/\*/g, '');
  const low = t.toLowerCase();
  for (const phrase of i18n.phrases('journal_missing')) {
    const p = String(phrase);
    const at = low.indexOf(p.toLowerCase());
    if (at >= 0) { t = t.slice(at + p.length); break; }
  }
  t = t.replace(/^[\s:\uFF1A\-\u2014]+|[\s]+$/g, '');
  return t.length > 0 && !/^<.*>$/.test(t);
}

/** Does the block carry a non-empty "What was missing" field? The label is a dictionary phrase. */
function hasMissingField(block) {
  const lines = block.lines || [];
  const at = lines.findIndex((l) => i18n.hasPhrase(l, 'journal_missing'));
  if (at < 0) return false;
  if (inlineValue(lines[at])) return true;
  for (let i = at + 1; i < lines.length; i++) {
    const t = lines[i].trim();
    if (BOLD_FIELD.test(t) || /^#{1,6}\s/.test(t)) break;
    if (!t) continue;
    if (/^<.*>$/.test(t)) continue;
    return true;
  }
  return false;
}

function run({ root, info }) {
  const done = path.join(boardDir(root), 'done');
  if (info && fs.existsSync(done)) {
    let waiting = 0;
    for (const f of fs.readdirSync(done)) {
      if (!f.endsWith('.md')) continue;
      const m = fs.readFileSync(path.join(done, f), 'utf8').match(/^assignee:\s*"?([^"\n]*)"?\s*$/m);
      if (m && m[1].trim() === 'Core') waiting++;
    }
    if (waiting) info.push(i18n.message('board.core-closing.queue', { n: waiting }, 'ru'));
  }

  const violations = [];
  const journal = readJournal(root);
  if (journal) {
    for (const block of cycleBlocks(journal.raw)) {
      if (!hasMissingField(block)) {
        violations.push(i18n.message('board.core-closing.missing_what_was_missing',
          { cycle: block.heading }, 'ru'));
      }
    }
  }
  return violations;
}

module.exports = { id: 'core-closing', since: null, run, readJournal, cycleBlocks, hasMissingField };
