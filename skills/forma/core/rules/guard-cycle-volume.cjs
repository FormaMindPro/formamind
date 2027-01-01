'use strict';

/**
 * guard-cycle-volume.cjs - the constructive gate of the epic's cycle volume (AGENTS.md section 3).
 * The volume is the number of cards a cycle may hold per epic (`k:volume` in PROJECT.md, counted per
 * epic). A card already accepted into the cycle waits in done/ with `assignee: "Core"`; once the epic
 * holds the threshold the cycle closes first (`--to core-close`) and the next work goes after.
 *
 * The same reading is embedded in `new-card.cjs` (a new card does not enter a full epic) and in
 * `card-move.cjs` (a card does not enter execution while the epic is full). One reading, one language.
 *
 *   node guard-cycle-volume.cjs --epic "<name>" [--root <dir>] [--volume N]
 *   require('./guard-cycle-volume.cjs') -> { DEFAULT_VOLUME, volumeThreshold, projectVolume,
 *     acceptedCount, volumeGate, checkCycleVolume }
 *
 * Exit codes: 0 - allowed (or no epic to count); 1 - blocked; 2 - bad usage.
 * Pure reading helpers: no write, no network, no engine paths.
 */

const fs = require('fs');
const path = require('path');
const i18n = require('../i18n/index.cjs');
const { projectFile } = require('../dashboard/lib/fs.cjs');

// The law keeps no number in code (section 3: the threshold lives in PROJECT.md); this default only
// mirrors the documented 25 for a project whose table has not been filled yet.
const DEFAULT_VOLUME = 25;

/** The `k:volume` threshold of PROJECT.md, by anchor or label; null when the row is absent. */
function volumeThreshold(projectMd) {
  return i18n.rowNumber(projectMd || '', 'volume');
}

/** The threshold read from the project at `root`; null when the document or the row is absent. */
function projectVolume(root) {
  let md = '';
  try { md = fs.readFileSync(projectFile(root || process.cwd(), 'PROJECT.md'), 'utf8'); } catch {}
  return volumeThreshold(md);
}

/** The epic's cards already accepted, waiting for `Core`: `done` with `assignee: "Core"` in done/. */
function acceptedCount(root, epic) {
  let count = 0;
  if (!epic) return count;
  const target = i18n.epicCodeOf(epic) || epic;
  const doneDir = path.join(root || process.cwd(), '.devtool', 'features', 'done');
  if (!fs.existsSync(doneDir)) return count;
  for (const f of fs.readdirSync(doneDir)) {
    if (!f.endsWith('.md')) continue;
    try {
      const text = fs.readFileSync(path.join(doneDir, f), 'utf8');
      const cEpic = (text.match(/^epic:\s*"(.+?)"/m) || [])[1];
      const cAssignee = (text.match(/^assignee:\s*"?(.+?)"?\s*$/m) || [])[1];
      const cStatus = (text.match(/^status:\s*"(.+?)"/m) || [])[1];
      const cur = i18n.epicCodeOf(cEpic) || cEpic;
      if (cur === target && cStatus === 'done' && cAssignee === 'Core') count++;
    } catch {}
  }
  return count;
}

/** At or over the threshold the gate blocks; below it the work goes on. No threshold - no gate. */
function volumeGate({ count, volume }) {
  return volume != null && count >= volume ? 'block' : 'pass';
}

/**
 * The reading for one epic.
 *   checkCycleVolume({ root, epic }) -> { decision: 'allow'|'deny', accepted, volume, epic, reason? }
 * No epic - no lane to count: allowed. An explicit `count`/`volume` wins over the disk reading.
 */
function checkCycleVolume({ root = process.cwd(), epic = null, volume, count } = {}) {
  if (!epic) return { decision: 'allow', epic: null };
  const vol = volume != null ? volume : (projectVolume(root) ?? DEFAULT_VOLUME);
  const accepted = count != null ? count : acceptedCount(root, epic);
  if (volumeGate({ count: accepted, volume: vol }) === 'block') {
    return {
      decision: 'deny',
      reason: 'the epic "' + epic + '" holds ' + accepted + '/' + vol
        + ' cards - the cycle volume threshold is reached; the cycle closes first (--to core-close)',
      accepted,
      volume: vol,
      epic,
    };
  }
  return { decision: 'allow', accepted, volume: vol, epic };
}

module.exports = {
  DEFAULT_VOLUME,
  volumeThreshold,
  projectVolume,
  acceptedCount,
  volumeGate,
  checkCycleVolume,
};

if (require.main === module) {
  const args = process.argv.slice(2);
  const at = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : undefined; };
  const epic = at('--epic');
  if (args.includes('--help')) {
    console.log('usage: node guard-cycle-volume.cjs --epic "<name>" [--root <dir>] [--volume N]');
    process.exit(0);
  }
  if (args.length && !epic) {
    console.error('usage: node guard-cycle-volume.cjs --epic "<name>" [--root <dir>] [--volume N]');
    process.exit(2);
  }
  const rawVolume = at('--volume');
  const volume = rawVolume != null ? Number(rawVolume) : undefined;
  if (rawVolume != null && !Number.isFinite(volume)) {
    console.error('guard-cycle-volume: --volume must be a number');
    process.exit(2);
  }
  const res = checkCycleVolume({ root: at('--root') || process.cwd(), epic, volume });
  if (res.decision === 'deny') {
    console.error(res.reason);
    process.exit(1);
  }
  console.log(res.epic
    ? 'ok: ' + res.epic + ' holds ' + res.accepted + '/' + res.volume + ' cards'
    : 'ok: no epic to count');
  process.exit(0);
}
