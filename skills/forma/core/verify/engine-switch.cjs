#!/usr/bin/env node
'use strict';

// The engines' switch: the engine registry `.forma/engines.json` (one row per engine, `dormant` flag).
//   node .claude/scripts/engine-switch.cjs status
//   node .claude/scripts/engine-switch.cjs sleep <engine>     - the row's dormant flag set; the engine is neither reconciled nor installed
//   node .claude/scripts/engine-switch.cjs wake <engine>      - the flag cleared, the engine's data rebuilt, reconciled
//   node .claude/scripts/engine-switch.cjs rebuild            - the mirrors of all active engines rebuilt from .claude/; the sleeping ones untouched;
//                                                                 an engine without an installed adapter (no zone of its own) - a skip marker, exit 0
// The engine list, the rows and their zones are read from the registry; the switch names no engine by hand (the REBUILD
// table is the mechanics of a rebuild, not the list of engines). The whole registry is written back: rows it does not
// touch, and fields it does not know, stay as they are.
// The rebuild (wake) is per engine - the REBUILD table. An engine missing from the table - only the marker and the general reconciliation.
// The registry is edited here, in the project; into the protocol source it goes by the usual forma-commit (engine-to-protocol, core/engines.json).
// Printed labels come from the core dictionary: English key in code, ru value as data.

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
// Installed layout first (.claude/scripts -> .forma/i18n); the protocol source keeps it in core/i18n (tests load this file in place).
const i18n = require([
  path.resolve(__dirname, '../i18n/index.cjs'),
  path.resolve(__dirname, '../../.forma/i18n/index.cjs'),
  path.resolve(__dirname, '../../../core/i18n/index.cjs'),
].find((p) => fs.existsSync(p)));
const msg = (code, params) => i18n.message(code, params, 'ru');

const ROOT = process.cwd();
const REGISTRY = path.join(ROOT, '.forma', 'engines.json');

// The engine rows of the registry: the switch's list, the zones and the sleeping flags all come from them.
function readDoc() {
  try {
    const doc = JSON.parse(fs.readFileSync(REGISTRY, 'utf8'));
    return doc && Array.isArray(doc.engines) ? doc : null;
  } catch { return null; }
}
// The adapter's zone - the sign of "the engine is installed"; claude - the base, lives in .claude/ and has no zone of its own.
const ENGINES = (() => {
  const doc = readDoc();
  if (!doc) return [];
  return doc.engines.filter((row) => row && row.producers && row.producers.switch === true).map((row) => row.id);
})();
const ZONE = (() => {
  const doc = readDoc();
  const zones = {};
  for (const row of doc ? doc.engines : []) if (row && typeof row.zone === 'string' && row.zone) zones[row.id] = row.zone;
  return zones;
})();
const installed = (id) => id === 'claude' || Boolean(ZONE[id]) && fs.existsSync(path.join(ROOT, ZONE[id]));
const sleepingIds = () => {
  const doc = readDoc();
  return doc ? doc.engines.filter((row) => row && row.dormant === true).map((row) => row.id) : [];
};
// Sleep and wake flip one row's flag and write the whole registry back: the other rows and unknown fields survive.
function setDormant(id, asleep) {
  const doc = readDoc();
  const row = doc ? doc.engines.find((item) => item && item.id === id) : null;
  if (!row) fail(msg('engine-switch.usage', { engines: ENGINES.join(', ') }));
  row.dormant = asleep;
  fs.writeFileSync(REGISTRY, JSON.stringify(doc, null, 2) + '\n');
}
// DeepSeek Harness carries no file hooks and no zonal MCP: the host bundle installed into the DSH
// profile (plugin_manager install_bundle) does that work, and the switch only rebuilds the zone's
// role mirror and re-runs the zone test.
const REBUILD = {
  gemini: [
    ['.claude/scripts/sync-engines.cjs', '--apply'], // the roles mirror .agents/plugins/forma/agents/ anew from .claude/agents/
  ],
  kimi: [
    ['.kimi/scripts/sync-kimi.cjs'],        // the roles mirror .kimi/agents/ anew from .claude/agents/
    ['.kimi/scripts/sync-kimi-agents.cjs'], // the native agents .kimi/agents-code/ from the mirror
    ['.kimi/tests/test-kimi-adapter.cjs'],
  ],
  codex: [
    ['.codex/scripts/sync-codex.cjs', '--apply'],   // the roles and the skills mirror anew from .claude/
    ['.codex/tests/test-sync-codex.cjs'],
  ],
  zcode: [
    ['.zcode/scripts/gen-roles.cjs'],        // the roles mirror .zcode/agents/ anew from .claude/agents/
    ['.zcode/tests/test-zcode-adapter.cjs'],
  ],
  qoder: [
    ['.qoder/engine/scripts/gen-roles.cjs'],  // the role catalog .qoder/engine/agents/ anew from .claude/agents/
    ['.qoder/tests/test-qoder-adapter.cjs'],
  ],
  dsh: [
    ['.dsh/scripts/gen-roles.cjs'],        // the roles mirror .dsh/agents/ anew from .claude/agents/
    ['.dsh/tests/test-dsh-adapter.cjs'],
  ],
  opencode: [
    ['.opencode/scripts/gen-roles.cjs'],        // the roles mirror .opencode/agents/ anew from .claude/agents/
    ['.opencode/tests/test-opencode-adapter.cjs'],
  ],
};

const node = (args) => spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8' });
const fail = (m) => { console.error(msg('engine-switch.stop', { m })); process.exit(1); };

// The capability probes are rewritten on every switch: install and a wake are the two moments the zones' mounts and
// their declared capabilities can change. Missing probes read fail-closed at the board's channels gate.
function writeProbes() {
  const file = [
    path.resolve(__dirname, '../dashboard/lib/capability-probe.cjs'),
    path.resolve(__dirname, '../../.forma/dashboard/lib/capability-probe.cjs'),
    path.resolve(__dirname, '../../core/dashboard/lib/capability-probe.cjs'),
  ].find((p) => fs.existsSync(p));
  if (!file) return [];
  const zones = require(file).writeProbes(ROOT);
  if (zones.length) console.log(msg('engine-switch.probes', { zones: zones.map((z) => z.zone).join(', ') }));
  return zones;
}

// The rebuild steps of one engine by the REBUILD table: the shared path for wake and rebuild.
function rebuildEngine(id) {
  for (const step of REBUILD[id] || []) {
    if (!fs.existsSync(path.join(ROOT, step[0]))) fail(msg('engine-switch.missing_step', { step: step[0], id }));
    const r = node(step);
    console.log(`${r.status === 0 ? '✓' : '✗'} ${step.join(' ')}`);
    if (r.status !== 0) { console.log(((r.stdout || '') + (r.stderr || '')).trim().split(/\r?\n/).slice(-8).join('\n')); fail(msg('engine-switch.rebuild_failed', { id })); }
  }
}

function resolveBrokerScript(name) {
  const candidates = [
    path.join(ROOT, '.forma', 'scripts', name),
    path.join(ROOT, '.claude', 'scripts', name),
  ];
  if (fs.existsSync(path.join(ROOT, 'project', 'config', 'models.json'))) {
    candidates.push(path.resolve(__dirname, '../scripts', name));
    candidates.push(path.resolve(__dirname, '../../../core/scripts', name));
  }
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function syncBrokerAfterSwitch() {
  try {
    const bs = resolveBrokerScript('broker-sync.cjs');
    if (bs) spawnSync(process.execPath, [bs, '--sync', '--no-net', '--root', ROOT], { cwd: ROOT, encoding: 'utf8', timeout: 15000, windowsHide: true });
  } catch { /* non-fatal broker sync */ }
  try {
    const bp = resolveBrokerScript('broker-preset.cjs');
    if (bp) spawnSync(process.execPath, [bp, '--check', '--no-probe', '--root', ROOT], { cwd: ROOT, encoding: 'utf8', timeout: 15000, windowsHide: true });
  } catch { /* non-fatal preset check */ }
}

const [cmd, id] = process.argv.slice(2);
if (cmd === 'status' || !cmd) {
  const sleeping = sleepingIds();
  for (const e of ENGINES) console.log(`${e}: ${sleeping.includes(e) ? msg('engine-switch.status_sleeping') : installed(e) ? msg('engine-switch.status_active') : msg('engine-switch.status_not_installed')}`);
  process.exit(0);
}
if (cmd === 'rebuild') {
  const sleeping = sleepingIds();
  const active = ENGINES.filter((e) => e !== 'claude' && !sleeping.includes(e));
  const built = [], noAdapter = [];
  for (const e of active) {
    if (!installed(e)) { console.log(msg('engine-switch.skipped_no_adapter', { id: e })); noAdapter.push(e); continue; }
    rebuildEngine(e);
    built.push(e);
  }
  const skipped = ENGINES.filter((e) => e !== 'claude' && sleeping.includes(e));
  writeProbes();
  syncBrokerAfterSwitch();
  console.log(msg('engine-switch.rebuilt', {
    built: built.join(', ') || msg('engine-switch.none'),
    no_adapter: noAdapter.length ? msg('engine-switch.no_adapter_suffix', { list: noAdapter.join(', ') }) : '',
    skipped: skipped.length ? msg('engine-switch.skipped_suffix', { list: skipped.join(', ') }) : '',
  }));
  process.exit(0);
}
if (!['sleep', 'wake'].includes(cmd) || !ENGINES.includes(id)) fail(msg('engine-switch.usage', { engines: ENGINES.join(', ') }));
if (id === 'claude') fail(msg('engine-switch.claude_no_sleep'));

if (cmd === 'sleep') {
  setDormant(id, true);
  console.log(msg('engine-switch.sleep_done', { id }));
} else {
  setDormant(id, false);
  console.log(msg('engine-switch.wake_done', { id }));
  rebuildEngine(id);
  writeProbes();
}
syncBrokerAfterSwitch();
const chk = node(['.claude/scripts/sync-engines.cjs', '--check']);
// A red for the engine - the reconciliation lines about the adapters and about this engine; other findings
// (cards, board) do not belong to the switch. \u0430\u0434\u0430\u043f\u0442\u0435\u0440 = "adapter" in ru (a parse pattern, escapes);
// \u0421\u0431\u043e\u0439 = the ru header naming the reconciliation failed.
const own = chk.stdout.split(/\r?\n/).filter((l) => /✗/.test(l) && new RegExp('\u0430\u0434\u0430\u043f\u0442\u0435\u0440|' + id, 'i').test(l));
const other = new RegExp('^\u0421\u0431\u043e\u0439', 'm').test(chk.stdout);
console.log(own.length ? msg('engine-switch.check_red') + own.join('\n') : msg('engine-switch.check_green'));
if (other && !own.length) console.log(msg('engine-switch.other_findings'));
process.exit(own.length ? 1 : 0);
