#!/usr/bin/env node
// The capability probes of the engine zones: `<zone>/.state/capabilities.json`, one per adapter.
// The single prober is `.forma/verify/probe-capabilities.cjs`: it measures the zone
// (source `probe`, evidence included) and writes the record. This file keeps the long-standing
// public API of the dashboard core - `writeProbes`, `readProbe`, `probeOf`, `promisedChannels`,
// `promisedWorktree`, `PROBE_REL` - and delegates the measurement to the single prober, so the
// board gate, the engine switch and the protocol installer keep one caller surface while there is
// one place of truth.
//
// The isolation contract has a second half - a git worktree per parallel agent. It is never inferred:
// a zone declares it (`isolation: { worktree: true, gap }`) and the prober accepts the declaration
// only when the project can host a worktree at all (a commit a worktree could branch from). `mode`
// names what is delivered - `full` (channels and worktree), `subagent` (a separate context per
// agent, no worktree) or `degraded` (no channels). `promised` and `available` keep meaning the
// channels alone, so a zone can promise channels without a worktree and the board gate stays open
// while `gap` records the missing half.
//
//   const { writeProbes, readProbe, probeOf, PROBE_REL } = require('.forma/dashboard/lib/capability-probe.cjs');
//   writeProbes(root[, zone])  -> [{ zone, file, isolation }]   (every loaded adapter's probe, or one zone)
//   readProbe(root, '.agents') -> the parsed probe or null (missing and unreadable give null alike)
//   probeOf(adapter, existing, root) -> the record for an adapter without writing it
//   node .forma/dashboard/lib/capability-probe.cjs [--root <dir>] [--zone <dir>]  (writes and prints)
//
// The probe is written at install and at every engine switch (forma.cjs, engine-switch.cjs); the
// board's channels gate reads it fail-closed: a missing probe of a zone that promised channels closes
// the gate no less than a probe saying the isolation is unavailable.

const fs = require('fs');
const path = require('path');
const single = require('../../verify/probe-capabilities.cjs');

const PROBE_REL = single.PROBE_REL;
const GAP_WORKTREE = single.GAP_WORKTREE;

function promisedChannels(adapter) {
  const c = adapter && adapter.capabilities;
  return Boolean(c && typeof c === 'object' && c.subagents === true && c.sendMessage === true);
}

/** The zone's worktree declaration: only an explicit `true` counts, a note or a string never does. */
function promisedWorktree(adapter) {
  const d = adapter && adapter.isolation;
  return Boolean(d && typeof d === 'object' && d.worktree === true);
}

/** The probe of one zone directory (`.agents`, `.qoder`, ...) - or null when it is absent or unreadable. */
function readProbe(root, dir) {
  try {
    const data = JSON.parse(fs.readFileSync(path.join(root, dir, PROBE_REL), 'utf8'));
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
}

/** The record for an adapter without writing it - the single prober's measurement. */
function probeOf(adapter, existing, root) {
  return single.probeOf(adapter, existing, root);
}

/** Writes the probe of every adapter zone of the project, or of the named one; returns the readings. */
function writeProbes(root = process.cwd(), zone = null) {
  return single.writeProbes(root, zone);
}

module.exports = { writeProbes, readProbe, probeOf, promisedChannels, promisedWorktree, PROBE_REL };

if (require.main === module) {
  const at = process.argv.indexOf('--root');
  const root = at >= 0 ? path.resolve(process.argv[at + 1]) : process.cwd();
  const zi = process.argv.indexOf('--zone');
  const zone = zi >= 0 ? process.argv[zi + 1] : null;
  const probes = writeProbes(root, zone);
  if (!probes.length) {
    console.log('no adapter zones found under ' + root + (zone ? ' for ' + zone : ''));
  } else {
    for (const p of probes) {
      console.log(p.zone + ': isolation ' + (p.isolation.available ? 'available' : 'not available')
        + ', mode ' + p.isolation.mode
        + ', worktree ' + (p.isolation.worktree ? 'declared' : 'absent')
        + (p.isolation.promised ? '' : ' (channels not promised)'));
    }
  }
}
