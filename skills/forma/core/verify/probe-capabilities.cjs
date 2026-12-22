#!/usr/bin/env node
'use strict';

/**
 * probe-capabilities.cjs - the single capabilities prober of the engine zones.
 *
 * It measures what the host really delivers and writes one record per adapter zone:
 * `<zone>/.state/capabilities.json`. The record is derived, never copied from an adapter
 * declaration (`source: 'probe'`): a declaration is only an input, the measurement is the fact.
 *
 * Flags (the prober's contract):
 *  - subagents / sendMessage - promisedChannels(adapter): the zone declares both channels.
 *  - hooks - the measured `adapter.engineSettings(root).hooks` entries, 0 when the adapter has
 *    no engineSettings at all; DSH is such a host (it has no file hooks, the forma-mind bundle
 *    reacts to events instead), so hooks are false with that evidence.
 *  - mcp - the zone's MCP configs with non-empty server maps (claude/gemini/zcode). DSH is the
 *    host-level case: a live `mcp__<server>__<tool>` line in the tool usage journal AND the host
 *    profile bundle (`project/dsh/vibeforma/cordis.patch.yml`, row `@deepseek-ai/dsh-mcp-client`,
 *    serverName vibeforma). The zone keeps `sources.mcpConfigs: []` - the host config is not a
 *    zone config, so the empty list stays a fact of the zone.
 *
 * Isolation - the writer's rules (kept from `.forma/dashboard/lib/capability-probe.cjs`):
 *  - promised / available come from the channels alone;
 *  - worktree is the declaration AND a host that can host one (`git rev-parse --verify --quiet
 *    HEAD` resolves a commit); a declaration alone never buys "full";
 *  - mode is `full` (channels and worktree), `subagent` (channels only, the worktree gap is
 *    recorded) or `degraded` (no channels), and a stale `full` is never carried over.
 *
 * Evidence:
 *  - mcp: the journal lines counted, the zone config files read, the host config path;
 *  - hooks: the measured entries and the config files of the zone;
 *  - isolation: live subagent records (`.agents/.ledger/calls.jsonl` `subagentCall` lines plus
 *    the journal `subagent` / `send_message` tool lines) and the evidence files read.
 *
 * CLI: `[--root DIR] [--json] [--write] [--check]`
 *  - no flag  - print the measured records (JSON with --json);
 *  - --write  - write every loaded zone (a dormant zone is a side artifact, not an error);
 *  - --check  - compare the measured records with the written probes, print discrepancies,
 *               exit 1 when the record disagrees with the probe and 0 when it agrees;
 *  - exit 2 on a usage error.
 *
 * Exports: { probeCapabilities, probeOf, writeProbes, PROBE_REL, GAP_WORKTREE }.
 */

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PROBE_REL = path.join('.state', 'capabilities.json');
const JOURNAL_REL = '.forma/dashboard/tool-usage.log';
const LEDGER_REL = '.agents/.ledger/calls.jsonl';
const HOST_MCP_REL = 'project/dsh/vibeforma/cordis.patch.yml';
const MCP_CLIENT_ROW = '@deepseek-ai/dsh-mcp-client';
const GAP_WORKTREE = 'worktree is not available in this host: separate context only (subagent)';
const SEP = ' \u00b7 ';

const CAPABILITY_KEYS = ['subagents', 'sendMessage', 'hooks', 'mcp'];
const ISOLATION_KEYS = ['promised', 'available', 'worktree', 'mode'];

function isObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function readText(file) {
  try { return fs.readFileSync(file, 'utf8'); } catch { return null; }
}

function readJsonObject(file) {
  const text = readText(file);
  if (text == null) return null;
  try {
    const data = JSON.parse(text);
    return isObject(data) ? data : null;
  } catch {
    return null;
  }
}

/** A project-relative path in posix form: records travel between hosts, so backslashes never leak. */
function toPosix(value) {
  return String(value).split(path.sep).join('/').split('\\').join('/');
}

function fromPosix(value) {
  return String(value).split('/').join(path.sep);
}

/** The adapter's zone name (the root directory name, `.claude`, ...), posix form. */
function zoneOf(adapter) {
  return toPosix((adapter && adapter.dir) || '').replace(/\/+$/, '');
}

function promisedChannels(adapter) {
  const caps = adapter && adapter.capabilities;
  return Boolean(isObject(caps) && caps.subagents === true && caps.sendMessage === true);
}

function promisedWorktree(adapter) {
  const declared = adapter && adapter.isolation;
  return Boolean(isObject(declared) && declared.worktree === true);
}

/** A necessary condition of a worktree - a commit it could branch from, not a promise of the tool. */
function worktreeHostable(root) {
  if (!root) return false;
  try {
    const result = spawnSync('git', ['-C', String(root), 'rev-parse', '--verify', '--quiet', 'HEAD'], {
      stdio: 'ignore',
      windowsHide: true,
    });
    return result.status === 0;
  } catch {
    return false;
  }
}

/** Journal lines whose tool part names a live MCP call: `time <sep> node <sep> agent <sep> mcp__...`. */
function countJournalMcp(root) {
  if (!root) return 0;
  const text = readText(path.join(root, fromPosix(JOURNAL_REL)));
  if (text == null) return 0;
  let count = 0;
  for (const line of text.split(/\r?\n/)) {
    if (line.indexOf(SEP) === -1) continue;
    const parts = line.split(SEP);
    const tool = parts.length > 3 ? parts[3].trim() : '';
    if (tool.startsWith('mcp__')) count += 1;
  }
  return count;
}

/** Journal lines whose tool part is one of the channels: `subagent` or `send_message`. */
function countJournalChannels(root) {
  if (!root) return 0;
  const text = readText(path.join(root, fromPosix(JOURNAL_REL)));
  if (text == null) return 0;
  let count = 0;
  for (const line of text.split(/\r?\n/)) {
    if (line.indexOf(SEP) === -1) continue;
    const parts = line.split(SEP);
    const tool = parts.length > 3 ? parts[3].trim() : '';
    if (tool === 'subagent' || tool === 'send_message') count += 1;
  }
  return count;
}

/** Live subagent records of the Gemini calls ledger (the `subagentCall` field). */
function countLedgerSubagents(root) {
  if (!root) return 0;
  const text = readText(path.join(root, fromPosix(LEDGER_REL)));
  if (text == null) return 0;
  let count = 0;
  for (const line of text.split(/\r?\n/)) {
    if (line.indexOf('"subagentCall"') !== -1) count += 1;
  }
  return count;
}

/** A config object carries MCP servers when its server map (either shape) is not empty. */
function hasServers(data) {
  for (const key of ['mcpServers', 'mcp']) {
    if (isObject(data[key]) && Object.keys(data[key]).length > 0) return true;
  }
  return false;
}

/** The zone-level MCP fact: the adapter's declared config files, read for non-empty server maps. */
function zoneMcp(adapter, root) {
  const sources = isObject(adapter && adapter.sources) ? adapter.sources : {};
  const listed = Array.isArray(sources.mcpConfigs) ? sources.mcpConfigs : [];
  const files = [];
  let configured = false;
  if (!root) return { value: false, evidence: { liveCalls: 0, files, hostConfig: [] } };
  for (const rel of listed) {
    if (typeof rel !== 'string' || !rel) continue;
    const data = readJsonObject(path.join(root, fromPosix(rel)));
    if (!data) continue;
    files.push(toPosix(rel));
    if (hasServers(data)) configured = true;
  }
  return { value: configured, evidence: { liveCalls: 0, files, hostConfig: [] } };
}

/** The DSH case: a live host MCP call AND the host profile bundle that carries the server. */
function dshMcp(root) {
  if (!root) return { value: false, evidence: { liveCalls: 0, files: [], hostConfig: [] } };
  const liveCalls = countJournalMcp(root);
  const host = readText(path.join(root, fromPosix(HOST_MCP_REL)));
  const hostConfig = host !== null && host.indexOf(MCP_CLIENT_ROW) !== -1 && host.indexOf('vibeforma') !== -1
    ? [HOST_MCP_REL]
    : [];
  return { value: liveCalls >= 1 && hostConfig.length > 0, evidence: { liveCalls, files: [], hostConfig } };
}

/** The hook config files that sit in the zone root - evidence of the measured entries. */
function hookFiles(adapter, root) {
  if (!root) return [];
  const zone = zoneOf(adapter);
  const files = [];
  for (const name of ['hooks.json', 'settings.json', 'config.json']) {
    const rel = zone ? zone + '/' + name : name;
    if (fs.existsSync(path.join(root, fromPosix(rel)))) files.push(rel);
  }
  return files;
}

/** The hooks fact: the entries the adapter's own engineSettings reads, never its declaration. */
function measuredHooks(adapter, root) {
  let entries = 0;
  if (typeof adapter.engineSettings === 'function') {
    try {
      const settings = adapter.engineSettings(root);
      const hooks = isObject(settings) ? settings.hooks : null;
      if (Array.isArray(hooks)) entries = hooks.length;
      else if (isObject(hooks)) entries = Object.keys(hooks).length;
    } catch {
      entries = 0;
    }
  }
  return { value: entries > 0, evidence: { entries, files: hookFiles(adapter, root) } };
}

/** Live isolation evidence: the channels actually called, and the files that carry that evidence. */
function isolationEvidence(root) {
  const ledgers = [LEDGER_REL];
  if (!root) return { liveRecords: 0, ledgers };
  const liveRecords = countLedgerSubagents(root) + countJournalChannels(root);
  if (fs.existsSync(path.join(root, fromPosix(JOURNAL_REL)))) ledgers.push(JOURNAL_REL);
  return { liveRecords, ledgers };
}

/** The canonical fields the prober owns; every other key of an existing record is foreign. */
const OWN_KEYS = ['engine', 'zone', 'source', 'capabilities', 'isolation', 'evidence', 'written'];

function foreignKeys(existing) {
  const kept = {};
  if (!isObject(existing)) return kept;
  for (const key of Object.keys(existing)) {
    if (OWN_KEYS.indexOf(key) === -1) kept[key] = existing[key];
  }
  return kept;
}

function priorIsolation(existing) {
  return isObject(existing) && isObject(existing.isolation) ? existing.isolation : {};
}

/** The record for one adapter, without writing it. `existing` is only a source of foreign keys. */
function probeOf(adapter, existing, root) {
  const base = root ? path.resolve(root) : null;
  const zone = zoneOf(adapter);
  const promised = promisedChannels(adapter);
  const worktree = promisedWorktree(adapter) && worktreeHostable(base);
  const declared = isObject(adapter && adapter.isolation) ? adapter.isolation : {};

  const isolation = { ...priorIsolation(existing), promised, available: promised, worktree };
  isolation.mode = (promised && worktree) ? 'full' : (promised ? 'subagent' : 'degraded');
  if (isolation.mode === 'subagent') {
    isolation.gap = typeof declared.gap === 'string' && declared.gap.trim() ? declared.gap.trim() : GAP_WORKTREE;
  } else if (isolation.mode === 'degraded') {
    delete isolation.gap;
  }

  const hooks = measuredHooks(adapter, base);
  const mcp = zone === '.dsh' ? dshMcp(base) : zoneMcp(adapter, base);

  return {
    ...foreignKeys(existing),
    engine: String((adapter && adapter.id) || (adapter && adapter.engine) || zone.replace(/^\./, '')),
    zone,
    source: 'probe',
    capabilities: {
      subagents: promised,
      sendMessage: promised,
      hooks: hooks.value,
      mcp: mcp.value,
    },
    isolation,
    evidence: {
      mcp: mcp.evidence,
      hooks: hooks.evidence,
      isolation: isolationEvidence(base),
    },
    written: new Date().toISOString(),
  };
}

/** The written probe of one zone, or null when it is absent or unreadable. */
function readProbeFile(root, zone) {
  const file = path.join(root, fromPosix(zone), PROBE_REL);
  return readJsonObject(file);
}

/** The measured records of every loaded adapter zone (or of the named one). No writes. */
function probeCapabilities(root, zone) {
  const base = path.resolve(root || process.cwd());
  let adapters = [];
  try {
    const engines = require(path.join(base, '.forma', 'dashboard', 'lib', 'engines.cjs'));
    adapters = engines.loadAdapters(base);
  } catch {
    adapters = [];
  }
  const wanted = zone ? toPosix(zone).replace(/\/+$/, '') : null;
  const records = [];
  for (const adapter of adapters) {
    const name = zoneOf(adapter);
    if (!name) continue;
    if (wanted && name !== wanted) continue;
    records.push(probeOf(adapter, readProbeFile(base, name), base));
  }
  return records;
}

/** Writes the probe of every adapter zone (or of the named one); returns the readings. */
function writeProbes(root = process.cwd(), zone = null) {
  const base = path.resolve(root);
  const written = [];
  for (const record of probeCapabilities(base, zone)) {
    const dir = path.join(base, fromPosix(record.zone));
    const file = path.join(dir, PROBE_REL);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(record, null, 2) + '\n', 'utf8');
    written.push({ zone: record.zone, file, isolation: record.isolation });
  }
  return written;
}

function normGap(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/** The discrepancies between the measured records and the written probes; empty means clean. */
function discrepancies(root) {
  const base = path.resolve(root || process.cwd());
  const records = probeCapabilities(base);
  const out = [];
  if (records.length === 0) out.push('no adapter zone was probed under ' + base);
  for (const record of records) {
    const written = readProbeFile(base, record.zone);
    const address = record.zone + '/' + toPosix(PROBE_REL);
    if (!written) {
      out.push('missing probe record: ' + address);
      continue;
    }
    if (written.source !== 'probe') {
      out.push(address + ': source ' + JSON.stringify(written.source) + ' is not "probe"');
    }
    const caps = isObject(written.capabilities) ? written.capabilities : {};
    for (const key of CAPABILITY_KEYS) {
      if (caps[key] !== record.capabilities[key]) {
        out.push(address + ': capabilities.' + key + ' is ' + JSON.stringify(caps[key])
          + ', the probe measured ' + JSON.stringify(record.capabilities[key]));
      }
    }
    const isolation = isObject(written.isolation) ? written.isolation : {};
    for (const key of ISOLATION_KEYS) {
      if (isolation[key] !== record.isolation[key]) {
        out.push(address + ': isolation.' + key + ' is ' + JSON.stringify(isolation[key])
          + ', the probe measured ' + JSON.stringify(record.isolation[key]));
      }
    }
    if (normGap(isolation.gap) !== normGap(record.isolation.gap)) {
      out.push(address + ': isolation.gap is ' + JSON.stringify(normGap(isolation.gap))
        + ', the probe measured ' + JSON.stringify(normGap(record.isolation.gap)));
    }
  }
  return out;
}

function printRecords(records) {
  for (const record of records) {
    const caps = record.capabilities;
    const iso = record.isolation;
    console.log(record.zone + ': mcp ' + caps.mcp + ', hooks ' + caps.hooks
      + ', isolation ' + iso.mode + (iso.gap ? ' (gap: ' + iso.gap + ')' : ''));
  }
}

function main(argv) {
  const args = argv.slice(2);
  const at = args.indexOf('--root');
  if (at !== -1 && (!args[at + 1] || args[at + 1].startsWith('--'))) {
    process.stderr.write('usage: probe-capabilities.cjs [--root DIR] [--json] [--write] [--check]\n');
    return 2;
  }
  const root = at === -1 ? process.cwd() : path.resolve(args[at + 1]);
  const json = args.indexOf('--json') !== -1;

  if (args.indexOf('--check') !== -1) {
    const found = discrepancies(root);
    if (found.length === 0) {
      if (json) console.log(JSON.stringify({ ok: true, discrepancies: [] }, null, 2));
      else console.log('PROBE CHECK OK: every written record equals the fresh probe');
      return 0;
    }
    if (json) {
      console.log(JSON.stringify({ ok: false, discrepancies: found }, null, 2));
    } else {
      for (const line of found) console.log('MISMATCH ' + line);
    }
    return 1;
  }

  if (args.indexOf('--write') !== -1) {
    const written = writeProbes(root);
    if (json) {
      console.log(JSON.stringify(written.map((item) => ({ zone: item.zone, file: item.file, isolation: item.isolation })), null, 2));
    } else if (written.length === 0) {
      console.log('no adapter zones found under ' + root);
    } else {
      for (const item of written) {
        console.log(item.zone + ': wrote ' + toPosix(path.relative(root, item.file))
          + ' (' + item.isolation.mode + ')');
      }
    }
    return 0;
  }

  const records = probeCapabilities(root);
  if (json) {
    console.log(JSON.stringify(records, null, 2));
  } else if (records.length === 0) {
    console.log('no adapter zones found under ' + root);
  } else {
    printRecords(records);
  }
  return 0;
}

module.exports = { probeCapabilities, probeOf, writeProbes, PROBE_REL, GAP_WORKTREE };

if (require.main === module) {
  try {
    process.exitCode = main(process.argv);
  } catch (error) {
    process.stderr.write(String((error && error.stack) || error) + '\n');
    process.exitCode = 2;
  }
}
