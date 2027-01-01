#!/usr/bin/env node
'use strict';

/**
 * dispatch-node.cjs - unified node dispatcher across layers 1-3 and transports (harness/cli/bridge).
 *
 * Resolution order:
 *   Layer 3: card `## Kit` -> `Model:` unit (explicit address/effort/profile/channel)
 *   Layer 2: `project/config/models.json` (`task_profiles` when profile given, else `role_bindings`)
 *   Layer 1: zone adapter `nodeModels` default (discovered via `.forma/dashboard/lib/engines.cjs`)
 *
 * Automatic fallback:
 *   When Layer 3 or Layer 2 fails or is unavailable (malformed address, missing from snapshot,
 *   unreadable/missing models.json, missing role binding, or cli/bridge transport failure/timeout),
 *   the dispatcher automatically falls back to Layer 1 (zone default, harness transport) and emits
 *   an explicit structured notification: { fallback: true, reason, from, to }.
 *
 * Usage:
 *   node .forma/scripts/dispatch-node.cjs --node <Intent|Spec|Kit|Run|Core> --card <path>
 *        --marker <holding course|counting cost|assembling|preserving>
 *        [--engine <engine-id>] [--snapshot <path>] [--profile <id>]
 *        [--transport <harness|cli|bridge>] [--cli-bin <path>] [--cli-flavor <qwen-code|qwen-preview>]
 *        [--note "..."] [--with-task] [--probe] [--allow-no-role]
 *        [--exec] [--timeout-ms <ms>] [--root <dir>] [--verify-json] [--out-file <path>]
 *   node .forma/scripts/dispatch-node.cjs --node Plumb --card <path> [--engine <engine-id>] [--plumb-dry]
 *        [--root <dir>] [--timeout-ms <ms>]
 *   node .forma/scripts/dispatch-node.cjs --self-test
 *
 * Plumb (a measure, not a node): `--node Plumb` (or `--plumb`) runs core/plumb/plumb-run.cjs in
 * read-only - never `--write`, so no line is added to the card's `## History`, and the card is not
 * touched. The driver's answer is printed as the dispatcher output. `--plumb-dry` passes `--dry` to
 * the driver so only the model address is returned, without any model call.
 *
 * CLI flavors (--cli-flavor, applied to qwen models; default qwen-code):
 *   qwen-code    - the qwen-code CLI: -p <prompt> -m <bare> [--auth-type qwen-subscription]
 *                  --approval-mode yolo; binary defaults to "qwen" (PATH lookup).
 *   qwen-preview - a standalone preview binary (requires --cli-bin): -p <prompt> -m <bare>
 *                  --reasoning-effort <level, default max> --permission-mode bypass_permissions;
 *                  --auth-type is never passed.
 * An unknown flavor and a non-spawnable --cli-bin (a path with a separator that does not exist
 * on disk and ENOENT at spawn) are named refusals with exit 2 - never a fallback; other spawn
 * errors, nonzero exits and timeouts fall back to the zone default as before.
 *
 * Helper post-checks (Extractor / Describer / Archivist / Verifier): a helper is detected by `--node`
 * (those names dispatch as Run for model resolution), by the card's Role unit, or by the card
 * file name. After an executed (--exec) transport returns, its output is checked constructively:
 * Extractor/Describer output must parse as JSON when JSON is expected (--verify-json, or a JSON
 * contract in the prompt/card) and a named --out-file must exist on disk; Verifier must return strict
 * JSON with `suite`, `exit_code`, `passed`, `failed`, `duration_ms`, and `failing_addresses`;
 * Archivist runs the docs-privacy check (docs-privacy.cjs) and is refused fail-closed on a finding.
 * The check rides in output.helperCheck; a failed contract is a refusal (exit 2) with the output attached.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');

// Sibling loader: the core layout (.forma/scripts or core/scripts) keeps siblings beside this file;
// if a module-not-found happens when invoked elsewhere, walk up checking .forma/scripts and core/scripts.
function loadSibling(name) {
  try {
    return require('./' + name);
  } catch (e) {
    if (!e || e.code !== 'MODULE_NOT_FOUND') throw e;
    for (const start of [path.resolve(__dirname), process.cwd()]) {
      let d = start;
      for (;;) {
        const candidates = [
          path.join(d, '.forma', 'scripts', name),
          path.join(d, '.forma', 'protocol', 'skills', 'forma', 'core', 'scripts', name),
        ];
        for (const cand of candidates) {
          if (fs.existsSync(cand)) return require(cand);
        }
        const parent = path.dirname(d);
        if (parent === d) break;
        d = parent;
      }
    }
    throw e;
  }
}
const { MARKERS, NODES, build } = loadSibling('dispatch-prompt.cjs');
const { modelUnit, unitAddress, exactAddress, readSnapshot, spec } = loadSibling('dispatch-address.cjs');
const { loadEnvKeyOptional, loadRegistryProvidersAndRates, callChatCompletions, scrubOutgoing } = loadSibling('external-model-bridge.cjs');
let formaTrace = null;
try { formaTrace = loadSibling('forma-trace.cjs'); } catch { formaTrace = null; }
let brokerPreset = null;
try {
  brokerPreset = loadSibling('broker-preset.cjs');
} catch {
  brokerPreset = null;
}
// The route gate (AGENTS.md section 2): installed layout (.forma/scripts -> .forma/rules) first, then the
// protocol source (.forma/protocol/skills/forma/core/rules); the same dual-path rule the other core readers use.
const ROUTE_GUARD = [
  path.resolve(__dirname, '../rules/guard-route-transition.cjs'),
  path.resolve(__dirname, '../../.forma/rules/guard-route-transition.cjs'),
  path.resolve(__dirname, '../../../core/rules/guard-route-transition.cjs'),
].find((p) => fs.existsSync(p));
const { checkRunDispatch } = require(ROUTE_GUARD);
// The Run-role gate (AGENTS.md section 2, section 6): the same dual-path rule as the route gate -
// installed layout (.forma/scripts -> .forma/rules) first, then the legacy/protocol sources.
const RUN_ROLE_GUARD = [
  path.resolve(__dirname, '../rules/guard-run-role.cjs'),
  path.resolve(__dirname, '../../.forma/rules/guard-run-role.cjs'),
  path.resolve(__dirname, '../../../core/rules/guard-run-role.cjs'),
].find((p) => fs.existsSync(p));
const runRoleGuard = RUN_ROLE_GUARD ? require(RUN_ROLE_GUARD) : null;
const checkRunRole = runRoleGuard ? runRoleGuard.checkRunRole : null;
const stripFrontmatter = runRoleGuard ? runRoleGuard.stripFrontmatter : ((md) => String(md || ''));

// The Plumb driver (a measure, not a node): the core layout (../plumb) first,
// then the installed (.forma/plumb) and protocol source paths.
const PLUMB_DRIVER = [
  path.resolve(__dirname, '../plumb/plumb-run.cjs'),
  path.resolve(__dirname, '../../.forma/plumb/plumb-run.cjs'),
  path.resolve(__dirname, '../../../core/plumb/plumb-run.cjs'),
].find((p) => fs.existsSync(p)) || null;

const REGISTRY_REL = path.join('project', 'config', 'models.json');
const TRANSPORTS = ['harness', 'cli', 'bridge', 'native'];
const EFFORT_LEVELS = ['low', 'medium', 'high', 'max', 'xhigh'];
const HARNESS_LEVELS = ['low', 'high', 'max'];
const CLI_FLAVORS = ['qwen-code', 'qwen-preview'];
const NATIVE_CORE_BIN_NAME = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';
const MEMORY_HEALTH_TIMEOUT_MS = 500;

function findFormaCoreBinary(root, opts = {}) {
  if (opts && opts.formaCoreBin) {
    try {
      if (fs.statSync(opts.formaCoreBin).isFile()) return opts.formaCoreBin;
    } catch {
      return null;
    }
  }
  if (process.env.FORMA_DISABLE_NATIVE === '1' || !root) return null;
  const candidate = path.join(root, '.forma', 'bin', NATIVE_CORE_BIN_NAME);
  try {
    return fs.statSync(candidate).isFile() ? candidate : null;
  } catch {
    return null;
  }
}

/** Fast fail-open host RAM/swap check via in-process Node.js `os` (or injected runner). */
function checkHostMemory(root, opts = {}) {
  try {
    if (!(opts && opts._spawnSync)) {
      const rt = (() => {
        try { return require('./forma-core-runtime.cjs'); } catch { return null; }
      })();
      if (rt && typeof rt.runHealthJson === 'function') {
        const parsed = rt.runHealthJson();
        if (parsed && typeof parsed === 'object' && typeof parsed.status === 'string') {
          return parsed;
        }
      }
    }
    const binPath = findFormaCoreBinary(root, opts);
    const runFn = (opts && opts._spawnSync) || spawnSync;
    if (!binPath && !(opts && opts._spawnSync)) {
      return { status: 'UNKNOWN' };
    }
    const timeoutMs = Number.isFinite(Number(opts && opts.timeoutMs))
      ? Number(opts.timeoutMs)
      : MEMORY_HEALTH_TIMEOUT_MS;
    const res = runFn(binPath || NATIVE_CORE_BIN_NAME, ['health', '--json'], {
      encoding: 'utf8',
      timeout: timeoutMs,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    if (!res || res.error || res.status !== 0 || !res.stdout) {
      return { status: 'UNKNOWN' };
    }
    const parsed = JSON.parse(String(res.stdout).trim());
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { status: 'UNKNOWN' };
    }
    const st = typeof parsed.status === 'string' ? parsed.status.toUpperCase() : '';
    if (!['OK', 'WARNING', 'CRITICAL', 'UNKNOWN'].includes(st)) {
      return { status: 'UNKNOWN' };
    }
    return Object.assign({}, parsed, { status: st });
  } catch {
    return { status: 'UNKNOWN' };
  }
}

/** Map host health reading into concurrency cap and operator warning (fail-open on UNKNOWN). */
function evaluateMemoryHealth(health) {
  const h = health && typeof health === 'object' ? health : { status: 'UNKNOWN' };
  const status = typeof h.status === 'string' ? h.status.toUpperCase() : 'UNKNOWN';
  const details = [];
  if (Number.isFinite(h.mem_used_pct)) details.push('mem_used=' + h.mem_used_pct + '%');
  if (Number.isFinite(h.mem_available_gb)) details.push('avail=' + h.mem_available_gb + ' GB');
  if (Number.isFinite(h.swap_used_pct)) details.push('swap=' + h.swap_used_pct + '%');
  const detailStr = details.length ? ' (' + details.join(', ') + ')' : '';
  if (status === 'CRITICAL') {
    return {
      status: 'CRITICAL',
      recommendedMaxConcurrency: 1,
      warning: 'host memory CRITICAL' + detailStr + '; capping recommendedMaxConcurrency=1',
      health: h,
    };
  }
  if (status === 'WARNING') {
    return {
      status: 'WARNING',
      recommendedMaxConcurrency: 2,
      warning: 'host memory WARNING' + detailStr + '; capping recommendedMaxConcurrency=2',
      health: h,
    };
  }
  if (status === 'OK') {
    return {
      status: 'OK',
      recommendedMaxConcurrency: null,
      warning: null,
      health: h,
    };
  }
  return {
    status: 'UNKNOWN',
    recommendedMaxConcurrency: null,
    warning: null,
    health: h,
  };
}

function resolveEnginesLib(root) {
  const candidates = [
    root && path.join(root, '.forma', 'dashboard', 'lib', 'engines.cjs'),
    path.resolve(__dirname, '../dashboard/lib/engines.cjs'),
    path.resolve(__dirname, '../../.forma/dashboard/lib/engines.cjs'),
    path.resolve(__dirname, '../../../core/dashboard/lib/engines.cjs'),
  ].filter(Boolean);
  for (const cand of candidates) {
    if (fs.existsSync(cand)) {
      try { return require(cand); } catch { /* ignore */ }
    }
  }
  return null;
}

// The zones of the engines that dispatch. Derived per project root from `.forma/engines.json`
// (producers.dispatch) and discovered adapters via `engines.cjs::loadAdapters(root)`.
function readEngineRows(root) {
  try {
    const doc = JSON.parse(fs.readFileSync(path.join(root, '.forma', 'engines.json'), 'utf8'));
    const rows = Array.isArray(doc && doc.engines) ? doc.engines : [];
    return rows.filter((row) => row && row.producers && row.producers.dispatch === true && typeof row.zone === 'string' && row.zone);
  } catch (e) {
    return [];
  }
}

function engineZones(root) {
  const zones = {};
  for (const row of readEngineRows(root)) {
    const keys = [];
    for (const key of (Array.isArray(row.dispatch) ? row.dispatch : []).concat([row.id])) {
      const alias = String(key || '').trim().toLowerCase();
      if (alias && keys.indexOf(alias) === -1) keys.push(alias);
    }
    for (const alias of keys) zones[alias] = { dir: row.zone, registryKeys: keys };
  }
  const enginesLib = resolveEnginesLib(root);
  if (enginesLib && typeof enginesLib.loadAdapters === 'function') {
    for (const adapter of enginesLib.loadAdapters(root)) {
      const keys = [];
      const dirAlias = adapter.dir ? String(adapter.dir).replace(/^\./, '') : '';
      const idAlias = typeof enginesLib.idOf === 'function' ? enginesLib.idOf(adapter) : adapter.id;
      for (const raw of [idAlias, adapter.engine, adapter.spendTag, dirAlias]) {
        const alias = String(raw || '').trim().toLowerCase();
        if (alias && alias !== 'unknown' && keys.indexOf(alias) === -1) keys.push(alias);
      }
      for (const alias of keys) {
        if (!zones[alias]) zones[alias] = { dir: adapter.dir, registryKeys: keys };
      }
    }
  }
  return zones;
}

function defaultEngineFromRoot(root) {
  const zones = engineZones(root);
  const keys = Object.keys(zones);
  return keys.length ? keys[0] : 'unknown';
}

// The DSH host runs a node as a real subagent in its own process: the dispatch does not spawn a
// CLI and does not call an external bridge, the host executes the returned prompt. An engine whose
// zone adapter declares that capability (`native: true` or id `dsh`) is dispatched with this
// transport, and the caller passes the printed object to `subagent`.
function zoneIsNative(adapterInfo) {
  const adapter = (adapterInfo && adapterInfo.adapter) || {};
  return Boolean(adapterInfo && (adapterInfo.engine === 'dsh'
    || adapterInfo.id === 'dsh'
    || adapter.id === 'dsh'
    || adapter.native === true));
}

function normalizeEngine(engine, zones) {
  const key = String(engine || '').trim().toLowerCase();
  if (!key) return null;
  if (zones[key]) return key;
  return null;
}

function loadZoneAdapter(root, engine) {
  const zones = engineZones(root);
  const norm = normalizeEngine(engine, zones);
  if (!norm) {
    return { error: 'unknown --engine "' + engine + '"; expected one of: ' + Object.keys(zones).join(', ') };
  }
  const zoneDir = zones[norm].dir;
  const adapterPath = path.join(root, zoneDir, 'forma-adapter.cjs');
  if (!fs.existsSync(adapterPath)) {
    return { error: 'zone adapter not found: ' + adapterPath };
  }
  try {
    delete require.cache[require.resolve(adapterPath)];
    const adapter = require(adapterPath);
    return { adapter, adapterPath, zoneDir, engine: norm, registryKeys: zones[norm].registryKeys };
  } catch (e) {
    return { error: 'failed to load zone adapter ' + adapterPath + ': ' + e.message };
  }
}

function resolveLayer1(adapterInfo, node) {
  const table = adapterInfo.adapter && adapterInfo.adapter.nodeModels;
  if (!table || typeof table !== 'object') {
    return { error: 'zone adapter ' + adapterInfo.adapterPath + ' has no nodeModels' };
  }
  const entry = table[node];
  if (!entry || !entry.model) {
    return { error: 'zone adapter ' + adapterInfo.adapterPath + ' has no nodeModels.' + node };
  }
  const effort = entry.effort || null;
  const hasLevel = /\$(low|high|max|medium|xhigh)$/i.test(entry.model);
  const address = hasLevel || !effort || !HARNESS_LEVELS.includes(effort)
    ? entry.model
    : entry.model + '$' + effort;
  return {
    layer: 1,
    source: adapterInfo.zoneDir + '/forma-adapter.cjs nodeModels.' + node,
    model: entry.model,
    effort,
    address,
    transport: 'harness',
  };
}

function inferTransportFromChannel(channel, model) {
  const ch = String(channel || '').trim().toLowerCase();
  if (ch === 'cli') return 'cli';
  if (ch === 'bridge' || ch === 'external') return 'bridge';
  if (ch === 'harness' || ch === 'internal') return 'harness';
  const m = String(model || '').toLowerCase();
  if (m.startsWith('qwen-subscription/') || m.startsWith('qwen/')) return 'cli';
  if (m.startsWith('antigravity/') || m.startsWith('agy/')) return 'cli';
  if (m.startsWith('opencode/') || m.startsWith('opencode-go/')) return 'cli';
  if (m.startsWith('openrouter:') || m.startsWith('openrouter/') || m.startsWith('deepseek/')) return 'bridge';
  return 'harness';
}

function parseLayer3FromCard(cardText) {
  const unit = modelUnit(cardText);
  if (unit == null) return { absent: true };

  const profileMatch = /\bprofile\s*:\s*([A-Za-z0-9_-]+)/i.exec(unit);
  const channelMatch = /(?:channel|transport|\u043a\u0430\u043d\u0430\u043b)\s*:\s*([A-Za-z0-9_-]+)/i.exec(unit);
  const effortMatch = /\beffort\s*:\s*([A-Za-z]+)/i.exec(unit);

  const addr = unitAddress(unit);
  if (addr && addr.malformed) {
    return { error: 'malformed Model address in card ## Kit: ' + addr.malformed, raw: unit };
  }

  let effort = addr ? addr.level : null;
  if (!effort && effortMatch) {
    const e = effortMatch[1].toLowerCase();
    if (!EFFORT_LEVELS.includes(e)) {
      return { error: 'unknown effort level "' + effortMatch[1] + '" in card ## Kit Model', raw: unit };
    }
    effort = e;
  }

  const profile = profileMatch ? profileMatch[1].toLowerCase() : null;
  const channel = channelMatch ? channelMatch[1].toLowerCase() : null;

  if (!addr && !profile) {
    return { absent: true, channel, effort };
  }

  return {
    absent: false,
    address: addr ? addr.address : null,
    provider: addr ? addr.provider : null,
    model: addr ? addr.model : null,
    effort,
    profile,
    channel,
    transport: inferTransportFromChannel(channel, addr ? addr.address : null),
  };
}

function validateAgainstSnapshot(address, snapshotFile) {
  if (!snapshotFile) return { ok: true };
  const abs = path.resolve(snapshotFile);
  const rows = readSnapshot(abs);
  if (rows == null) {
    return { error: 'snapshot is absent or unreadable: ' + abs };
  }
  if (!rows.length) {
    return { error: 'snapshot holds no model addresses: ' + abs };
  }
  const parsed = exactAddress(address);
  if (!parsed || parsed.malformed) {
    return { error: 'invalid model address for snapshot check: ' + address };
  }
  if (!parsed.provider) {
    const hitBare = rows.find((r) => String(r.model).toLowerCase() === String(parsed.model).toLowerCase());
    if (!hitBare) {
      return { error: 'bare model "' + parsed.model + '" is absent from snapshot ' + abs };
    }
    return { ok: true, resolvedAddress: hitBare.provider + '/' + parsed.model + (parsed.level ? '$' + parsed.level : '') };
  }
  const hit = rows.find((r) => String(r.provider).toLowerCase() === String(parsed.provider).toLowerCase()
    && String(r.model).toLowerCase() === String(parsed.model).toLowerCase());
  if (!hit) {
    return { error: 'address "' + parsed.provider + '/' + parsed.model + '" is absent from snapshot ' + abs };
  }
  return { ok: true, resolvedAddress: address };
}

function readRegistry(root) {
  const file = path.join(root, REGISTRY_REL);
  if (!fs.existsSync(file)) {
    return { error: 'model registry is absent: ' + file };
  }
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    return { data, file };
  } catch (e) {
    return { error: 'model registry is unreadable JSON (' + file + '): ' + e.message };
  }
}

function pickKeyFromMap(map, keys) {
  if (!map || typeof map !== 'object') return null;
  for (const k of keys) {
    if (map[k] != null) return { key: k, value: map[k] };
  }
  return null;
}

function parsePresetNodeBinding(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const firstAlt = trimmed.split(/\s+\/\s+/)[0].trim();
  if (/\.(cjs|js|yml|yaml|md)$/i.test(firstAlt) || /^##\s*Kit\b/i.test(firstAlt) || /\badapter\b/i.test(firstAlt)) {
    return null;
  }
  let model = firstAlt;
  let effort = null;
  const m = /^(.+?)\s*\(([^)]+)\)\s*$/.exec(firstAlt);
  if (m) {
    model = m[1].trim();
    const parts = m[2].split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    const last = parts[parts.length - 1];
    if (last && EFFORT_LEVELS.includes(last)) effort = last;
  }
  if (!model) return null;
  return { model, effort };
}

function findNodeKey(map, node) {
  if (!map || typeof map !== 'object') return null;
  if (Object.prototype.hasOwnProperty.call(map, node)) return node;
  const low = String(node || '').toLowerCase();
  return Object.keys(map).find((k) => k.toLowerCase() === low) || null;
}

function resolveLayer2({ root, adapterInfo, node, helperNode, profile, explicitProfile }) {
  const reg = readRegistry(root);
  if (reg.error) return { error: reg.error };
  const data = reg.data;

  const resolveTaskProfile = () => {
    const profiles = Array.isArray(data.task_profiles) ? data.task_profiles : [];
    const prof = profiles.find((p) => p && String(p.id).toLowerCase() === String(profile).toLowerCase());
    if (!prof) {
      return { error: 'task_profile "' + profile + '" not found in ' + reg.file };
    }
    const cand = pickKeyFromMap(prof.candidates, adapterInfo.registryKeys);
    if (!cand || !cand.value) {
      return { error: 'task_profile "' + profile + '" has no candidate for engine ' + adapterInfo.engine };
    }
    const effort = prof.effort || null;
    const addr = effort && HARNESS_LEVELS.includes(effort) && !/\$/.test(cand.value)
      ? cand.value + '$' + effort
      : cand.value;
    return {
      layer: 2,
      source: REGISTRY_REL + ' task_profiles.' + prof.id + '.' + cand.key,
      model: cand.value,
      effort,
      tier: prof.tier || null,
      address: addr,
      transport: inferTransportFromChannel(null, cand.value),
    };
  };

  if (profile && explicitProfile) {
    return resolveTaskProfile();
  }

  const presetEngine = pickKeyFromMap(data.harness_presets, adapterInfo.registryKeys);
  if (presetEngine && presetEngine.value && typeof presetEngine.value === 'object') {
    const activePreset = presetEngine.value.active_preset;
    if (activePreset) {
      const presets = presetEngine.value.presets;
      const presetObj = presets && typeof presets === 'object' ? presets[activePreset] : null;
      if (!presetObj || typeof presetObj !== 'object') {
        return { error: 'harness_presets.' + presetEngine.key + '.active_preset "' + activePreset + '" not found in ' + reg.file };
      }
      if (helperNode) {
        const helpersMap = presetObj.helpers && typeof presetObj.helpers === 'object' ? presetObj.helpers : {};
        const helperKey = findNodeKey(helpersMap, helperNode);
        if (helperKey) {
          const parsedHelper = parsePresetNodeBinding(helpersMap[helperKey]);
          if (parsedHelper) {
            const addr = parsedHelper.effort && HARNESS_LEVELS.includes(parsedHelper.effort) && !/\$/.test(parsedHelper.model)
              ? parsedHelper.model + '$' + parsedHelper.effort
              : parsedHelper.model;
            return {
              layer: 2,
              source: REGISTRY_REL + ' harness_presets.' + presetEngine.key + '.presets.' + activePreset + '.helpers.' + helperKey,
              model: parsedHelper.model,
              effort: parsedHelper.effort,
              tier: null,
              address: addr,
              transport: inferTransportFromChannel(null, parsedHelper.model),
            };
          }
        }
      }
      const nodesMap = presetObj.nodes && typeof presetObj.nodes === 'object' ? presetObj.nodes : {};
      const nodeKey = findNodeKey(nodesMap, node);
      if (nodeKey) {
        const parsed = parsePresetNodeBinding(nodesMap[nodeKey]);
        if (parsed) {
          const addr = parsed.effort && HARNESS_LEVELS.includes(parsed.effort) && !/\$/.test(parsed.model)
            ? parsed.model + '$' + parsed.effort
            : parsed.model;
          return {
            layer: 2,
            source: REGISTRY_REL + ' harness_presets.' + presetEngine.key + '.presets.' + activePreset + '.nodes.' + nodeKey,
            model: parsed.model,
            effort: parsed.effort,
            tier: null,
            address: addr,
            transport: inferTransportFromChannel(null, parsed.model),
          };
        }
      }
    }
  }

  if (profile) {
    return resolveTaskProfile();
  }

  const enginesMap = data.role_bindings && data.role_bindings.engines;
  if (!enginesMap || typeof enginesMap !== 'object') {
    return { error: 'role_bindings.engines missing in ' + reg.file };
  }
  const engineEntry = pickKeyFromMap(enginesMap, adapterInfo.registryKeys);
  if (!engineEntry || !engineEntry.value) {
    return { error: 'role_bindings.engines has no entry for engine ' + adapterInfo.engine };
  }
  const nodeLower = node.toLowerCase();
  const roleEntry = engineEntry.value[nodeLower];
  if (!roleEntry || !roleEntry.default || !roleEntry.default.model) {
    if (nodeLower === 'intent') {
      return { absent: true };
    }
    return { error: 'role_bindings.engines.' + engineEntry.key + ' has no default for node ' + nodeLower };
  }
  const def = roleEntry.default;
  const effort = def.effort || null;
  const addr = effort && HARNESS_LEVELS.includes(effort) && !/\$/.test(def.model)
    ? def.model + '$' + effort
    : def.model;
  return {
    layer: 2,
    source: REGISTRY_REL + ' role_bindings.' + engineEntry.key + '.' + nodeLower + '.default',
    model: def.model,
    effort,
    tier: def.tier || null,
    address: addr,
    transport: inferTransportFromChannel(null, def.model),
  };
}

const WIN_CLI_SPECS = {
  opencode: {
    bins: [path.join('node_modules', 'opencode-ai', 'bin', 'opencode.exe'), 'opencode.exe', 'opencode.cmd'],
    dirs: (env) => [
      env.APPDATA && path.join(env.APPDATA, 'npm'),
      env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'pnpm'),
      env.USERPROFILE && path.join(env.USERPROFILE, '.opencode', 'bin'),
    ],
  },
  agy: {
    bins: ['agy.exe', 'agy.cmd'],
    dirs: (env) => [
      env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'agy', 'bin'),
      env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Programs', 'Antigravity', 'bin'),
    ],
  },
  qwen: {
    bins: ['qwen.exe', 'qwen.cmd'],
    dirs: (env) => [
      env.USERPROFILE && path.join(env.USERPROFILE, '.qwen', 'bin', 'qwen'),
      env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'qwen-code', 'bin'),
      env.APPDATA && path.join(env.APPDATA, 'npm'),
    ],
  },
};

function resolveCliBinary(name, opts) {
  const o = opts || {};
  const platform = o.platform || process.platform;
  if (platform !== 'win32') return name;
  const specEntry = WIN_CLI_SPECS[String(name || '').toLowerCase()];
  if (!specEntry) return name;
  const env = o.env || process.env;
  const existsFn = o.existsSync || fs.existsSync;
  const pathDirs = String(env.PATH || env.Path || '').split(path.delimiter).filter(Boolean);
  const extraDirs = specEntry.dirs(env).filter(Boolean);
  const dirs = [];
  for (const d of pathDirs.concat(extraDirs)) {
    if (dirs.indexOf(d) === -1) dirs.push(d);
  }
  for (const d of dirs) {
    for (const binName of specEntry.bins) {
      const cand = path.join(d, binName);
      try {
        if (existsFn(cand)) return cand;
      } catch {
        // ignore fs probe errors
      }
    }
  }
  return name;
}

function resolveOpenCodeAgent({ root, node, helperByNode }) {
  if (!root) return null;
  const raw = String(helperByNode || node || '').trim().toLowerCase();
  if (!raw) return null;
  const candidate = raw === 'describer' ? 'asset-describer' : raw;
  const agentPath = path.join(root, '.opencode', 'agents', candidate + '.md');
  try {
    return fs.existsSync(agentPath) ? candidate : null;
  } catch {
    return null;
  }
}

function buildCliCommand({ model, prompt, cliBin, cliFlavor, effort, agent, _platform, _env, _existsSync }) {
  const flavorRaw = String(cliFlavor || '').trim();
  const flavor = (flavorRaw || 'qwen-code').toLowerCase();
  if (!CLI_FLAVORS.includes(flavor)) {
    return { refused: 'unknown --cli-flavor "' + flavorRaw + '"; expected one of: ' + CLI_FLAVORS.join(', ') };
  }
  const resolveOpts = { platform: _platform, env: _env, existsSync: _existsSync };
  const m = String(model || '').replace(/\$[a-z]+$/i, '');
  const bare = m.includes('/') ? m.split('/').pop() : m;
  const binBase = cliBin ? path.basename(String(cliBin)).toLowerCase() : '';
  if (m.startsWith('antigravity/') || m.startsWith('agy/') || /^agy(\.(exe|cmd|bat))?$/.test(binBase)) {
    const level = String(effort || 'medium');
    return {
      command: cliBin || resolveCliBinary('agy', resolveOpts),
      args: ['--model', bare, '--effort', level, '--output-format', 'json', '--disable-slash-commands', '-p=' + prompt],
    };
  }
  if (m.startsWith('qwen-subscription/') || m.startsWith('qwen/') || bare.startsWith('qwen')) {
    if (flavor === 'qwen-preview') {
      if (!cliBin) {
        return { refused: 'cli flavor "qwen-preview" requires --cli-bin with the path to the preview binary; none given' };
      }
      return {
        command: cliBin,
        args: [
          '-p', prompt,
          '-m', bare,
          '--reasoning-effort', String(effort || 'max'),
          '--permission-mode', 'bypass_permissions',
        ],
      };
    }
    const args = ['-p', prompt, '-m', bare];
    if (m.startsWith('qwen-subscription/')) {
      args.push('--auth-type', 'qwen-subscription');
    }
    args.push('--approval-mode', 'yolo');
    return {
      command: cliBin || resolveCliBinary('qwen', resolveOpts),
      args,
    };
  }
  if (m.startsWith('opencode/') || m.startsWith('opencode-go')) {
    const args = ['run', '-m', m];
    const agentName = String(agent || '').trim();
    if (agentName) args.push('--agent', agentName);
    args.push('--auto', prompt);
    return {
      command: cliBin || resolveCliBinary('opencode', resolveOpts),
      args,
    };
  }
  return {
    command: cliBin || 'node',
    args: ['-e', 'process.stderr.write("unsupported cli model")', '--', m],
  };
}

function parseBridgeTarget(model, root) {
  const m = String(model || '');
  const { providers } = loadRegistryProvidersAndRates(root);
  for (const [id, p] of Object.entries(providers)) {
    for (const pref of p.prefixes || []) {
      if (m.startsWith(pref)) {
        return { provider: id, model: m.slice(pref.length), envKey: p.envKey };
      }
    }
  }
  if (m.startsWith('openrouter:')) {
    return { provider: 'openrouter', model: m.slice('openrouter:'.length), envKey: 'OPENROUTER_API_KEY' };
  }
  if (m.startsWith('openrouter/')) {
    return { provider: 'openrouter', model: m.slice('openrouter/'.length), envKey: 'OPENROUTER_API_KEY' };
  }
  if (m.startsWith('deepseek/')) {
    return { provider: 'deepseek', model: m.slice('deepseek/'.length), envKey: 'DEEPSEEK_API_KEY' };
  }
  return { provider: 'openrouter', model: m, envKey: 'OPENROUTER_API_KEY' };
}

function makeFallbackNotification({ reason, from, to }) {
  return {
    fallback: true,
    reason,
    from,
    to,
  };
}

function runReactiveBroker({ broker, root, engine, node, role, failedModel, error, probe }) {
  const mod = broker === undefined ? brokerPreset : broker;
  if (!mod || typeof mod.repairOnNodeError !== 'function') return null;
  try {
    const res = mod.repairOnNodeError({
      root,
      engine,
      node,
      role: role || null,
      failedModel: failedModel || null,
      error: error || null,
      probe: probe || undefined,
    });
    if (!res || typeof res !== 'object') return null;
    return {
      ok: Boolean(res.ok),
      action: res.action || 'stop',
      failed: res.failed || { model: failedModel || null, error: error || null, class: 'unknown' },
      replacement: res.replacement || null,
      envMissing: Array.isArray(res.envMissing) ? res.envMissing : [],
      report: Array.isArray(res.report) ? res.report : [],
    };
  } catch (e) {
    return {
      ok: false,
      action: 'stop',
      failed: { model: failedModel || null, error: String(e && e.message ? e.message : e), class: 'broker_error' },
      replacement: null,
      envMissing: [],
      report: ['broker error: ' + String(e && e.message ? e.message : e)],
    };
  }
}

// ---- helper post-checks: Executor / Describer / Archivist output contract ----

const HELPER_NODES = ['Broker', 'Archivist', 'Describer', 'Plumb', 'Executor'];

const HELPER_ALIASES = {
  broker: 'Broker',
  archivist: 'Archivist',
  describer: 'Describer',
  'asset-describer': 'Describer',
  plumb: 'Plumb',
  executor: 'Executor',
  verifier: 'Executor',
  extractor: 'Executor',
  'test-executor': 'Executor',
};

const ROLE_ALIASES = {
  describer: 'asset-describer',
};

function resolveRoleFile(roleName, root, roleDirs) {
  const raw = String(roleName || '').trim().replace(/\.md$/i, '');
  if (!raw) return null;
  const dirs = Array.isArray(roleDirs)
    ? roleDirs
    : (runRoleGuard && typeof runRoleGuard.defaultRoleDirs === 'function' ? runRoleGuard.defaultRoleDirs(root) : []);
  // Also include top-level <zone>/agents directories for helper profiles (e.g. asset-describer.md)
  const allDirs = new Set(dirs);
  if (root) {
    try {
      for (const e of fs.readdirSync(path.resolve(root), { withFileTypes: true })) {
        if (e.isDirectory() && e.name.startsWith('.')) {
          const ag = path.join(path.resolve(root), e.name, 'agents');
          try { if (fs.statSync(ag).isDirectory()) allDirs.add(ag); } catch {}
        }
      }
    } catch {}
  }
  const candidates = [raw];
  const alias = ROLE_ALIASES[raw.toLowerCase()];
  if (alias && alias.toLowerCase() !== raw.toLowerCase()) candidates.push(alias);
  for (const cand of candidates) {
    for (const d of allDirs) {
      const f = path.join(d, cand + '.md');
      try { if (fs.statSync(f).isFile()) return f; } catch {}
    }
  }
  return null;
}

function resolveHelperNode(raw) {
  const k = String(raw || '').trim().toLowerCase();
  if (!k) return null;
  if (HELPER_ALIASES[k]) return HELPER_ALIASES[k];
  return HELPER_NODES.find((h) => h.toLowerCase() === k) || null;
}

function helperFromText(s) {
  const t = String(s || '').toLowerCase();
  if (t.includes('executor') || t.includes('verifier') || t.includes('extractor')) return 'Executor';
  if (t.includes('archivist')) return 'Archivist';
  if (t.includes('describer')) return 'Describer';
  return null;
}

/** Detect the helper of a dispatch: by --node name, by an explicit role, by the card's Role unit,
 *  or by the card file name. Returns 'Executor' | 'Describer' | 'Archivist' | null. */
function detectHelper({ node, cardText, cardPath, role } = {}) {
  const byNode = resolveHelperNode(node);
  if (byNode) return byNode;
  if (role) {
    const byRole = helperFromText(role);
    if (byRole) return byRole;
  }
  if (cardText) {
    for (const line of String(cardText).split(/\r?\n/)) {
      if (/^\s*(?:[-*+]\s*)?(?:\*\*)?Role(?:\*\*)?\s*:/i.test(line)) {
        const found = helperFromText(line);
        if (found) return found;
      }
    }
  }
  if (cardPath) {
    const byFile = helperFromText(path.basename(String(cardPath)));
    if (byFile) return byFile;
  }
  return null;
}

/** Parse JSON out of a helper's output: the whole text when it parses, else the first JSON
 *  object/array embedded in prose (bracket scan respecting strings and escapes). */
function extractJson(text) {
  const s = String(text == null ? '' : text).trim();
  if (!s) return { ok: false, error: 'empty output' };
  try { return { ok: true, value: JSON.parse(s), raw: s }; } catch { /* scan for an embedded value */ }
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch !== '{' && ch !== '[') continue;
    let depth = 0;
    let inStr = false;
    let esc = false;
    for (let j = i; j < s.length; j++) {
      const c = s[j];
      if (inStr) {
        if (esc) esc = false;
        else if (c === '\\') esc = true;
        else if (c === '"') inStr = false;
        continue;
      }
      if (c === '"') { inStr = true; continue; }
      if (c === '{' || c === '[') depth += 1;
      else if (c === '}' || c === ']') {
        depth -= 1;
        if (depth === 0) {
          const raw = s.slice(i, j + 1);
          try { return { ok: true, value: JSON.parse(raw), raw }; }
          catch (e) { return { ok: false, error: e.message, raw }; }
        }
      }
    }
    return { ok: false, error: 'unterminated JSON value' };
  }
  return { ok: false, error: 'no JSON object or array found in output' };
}

function outFileFromSources(sources) {
  for (const s of sources) {
    const m = /--out-file\s+["']?([^\s"'`]+)/.exec(String(s || ''));
    if (m) return m[1].replace(/[,;]+$/, '');
  }
  return null;
}

/** Parse strict JSON only (no surrounding prose, no markdown fences). */
function parseStrictJson(text) {
  const s = String(text == null ? '' : text).trim();
  if (!s) return { ok: false, error: 'empty output' };
  try {
    return { ok: true, value: JSON.parse(s), raw: s };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/** Validate the Verifier helper strict-JSON contract:
 *  suite (string), exit_code (integer), passed (non-neg int|null), failed (non-neg int|null),
 *  duration_ms (non-neg number|null), failing_addresses (array of strings). */
function validateVerifierPayload(value) {
  const problems = [];
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return ['Verifier output must be a strict JSON object'];
  }
  const required = ['suite', 'exit_code', 'passed', 'failed', 'duration_ms', 'failing_addresses'];
  for (const key of required) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) {
      problems.push('Verifier JSON missing required field: ' + key);
    }
  }
  if (Object.prototype.hasOwnProperty.call(value, 'suite') && (typeof value.suite !== 'string' || !value.suite.trim())) {
    problems.push('Verifier JSON field "suite" must be a non-empty string');
  }
  if (Object.prototype.hasOwnProperty.call(value, 'exit_code') && !Number.isInteger(value.exit_code)) {
    problems.push('Verifier JSON field "exit_code" must be an integer');
  }
  if (Object.prototype.hasOwnProperty.call(value, 'passed') && value.passed !== null && !(Number.isInteger(value.passed) && value.passed >= 0)) {
    problems.push('Verifier JSON field "passed" must be a non-negative integer or null');
  }
  if (Object.prototype.hasOwnProperty.call(value, 'failed') && value.failed !== null && !(Number.isInteger(value.failed) && value.failed >= 0)) {
    problems.push('Verifier JSON field "failed" must be a non-negative integer or null');
  }
  if (Object.prototype.hasOwnProperty.call(value, 'duration_ms') && value.duration_ms !== null && !(typeof value.duration_ms === 'number' && Number.isFinite(value.duration_ms) && value.duration_ms >= 0)) {
    problems.push('Verifier JSON field "duration_ms" must be a non-negative number or null');
  }
  if (Object.prototype.hasOwnProperty.call(value, 'failing_addresses') && (!Array.isArray(value.failing_addresses) || value.failing_addresses.some((x) => typeof x !== 'string'))) {
    problems.push('Verifier JSON field "failing_addresses" must be an array of strings');
  }
  return problems;
}

/** Validate the unified Executor strict-JSON contract for suite | dossier | graph modes. */
function validateExecutorPayload(value, modeHint) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return ['Executor output must be a strict JSON object'];
  }
  const rawMode = String(value.mode || modeHint || '').toLowerCase();
  const isDossierOrGraph = rawMode === 'dossier' || rawMode === 'core-dossier' || rawMode === 'graph'
    || (Object.prototype.hasOwnProperty.call(value, 'sources_read') && !Object.prototype.hasOwnProperty.call(value, 'suite'));
  if (isDossierOrGraph) {
    const problems = [];
    for (const key of ['sources_read', 'facts', 'gaps']) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) {
        problems.push('Executor dossier/graph JSON missing required field: ' + key);
      } else if (!Array.isArray(value[key])) {
        problems.push('Executor dossier/graph JSON field "' + key + '" must be an array');
      }
    }
    return problems;
  }
  return validateVerifierPayload(value);
}

/** The Executor/Describer output contract: JSON validity when JSON is expected (--verify-json,
 *  Executor helper, or a JSON contract in the prompt/card), and existence (and JSON validity, when
 *  expected) of a named --out-file. Returns a structured result; problems are named, never a silent pass. */
function checkHelperOutput({ helper, rawNode, text, prompt, cardText, root, verifyJson, outFile } = {}) {
  const problems = [];
  const rawLower = String(rawNode || '').trim().toLowerCase();
  const isLegacyExtractor = rawLower === 'extractor';
  const isExecutor = helper === 'Executor' || helper === 'Verifier';
  const isStrictExecutor = isExecutor && !isLegacyExtractor;
  const promptStr = String(prompt || '') + '\n' + String(cardText || '');
  const modeMatch = /\bmode\s*[:=]\s*["']?(suite|dossier|core-dossier|graph)["']?/i.exec(promptStr);
  const modeHint = modeMatch ? modeMatch[1].toLowerCase() : null;
  const strictSuite = helper === 'Verifier' || rawLower === 'verifier' || (isStrictExecutor && modeHint === 'suite');
  const expectJson = isExecutor
    || Boolean(verifyJson)
    || /\bjson\b/i.test(promptStr);
  let json = null;
  if (expectJson) {
    json = isStrictExecutor ? parseStrictJson(text) : extractJson(text);
    if (!json.ok) problems.push((isStrictExecutor ? 'invalid strict JSON output: ' : 'invalid JSON output: ') + json.error);
    else if (isStrictExecutor) problems.push(...(strictSuite ? validateVerifierPayload(json.value) : validateExecutorPayload(json.value, modeHint)));
  }
  const relOut = outFile || outFileFromSources([prompt, text, cardText]);
  let outInfo = null;
  if (relOut) {
    const abs = path.resolve(root || process.cwd(), relOut);
    const exists = fs.existsSync(abs);
    outInfo = { path: abs, exists };
    if (!exists) {
      problems.push('output file not found: ' + relOut + ' (' + abs + ')');
    } else if (expectJson) {
      let fileText = '';
      try { fileText = fs.readFileSync(abs, 'utf8'); }
      catch (e) { problems.push('output file unreadable: ' + abs + ' (' + e.message + ')'); }
      if (fileText) {
        const fileJson = isStrictExecutor ? parseStrictJson(fileText) : extractJson(fileText);
        if (!fileJson.ok) problems.push('output file is not valid JSON: ' + fileJson.error);
        else if (isStrictExecutor) problems.push(...(strictSuite ? validateVerifierPayload(fileJson.value) : validateExecutorPayload(fileJson.value, modeHint)));
      }
    }
  }
  return {
    ok: problems.length === 0,
    helper: helper || null,
    expectJson,
    json: expectJson ? { ok: json.ok, value: json.ok ? json.value : undefined, error: json.ok ? undefined : json.error } : null,
    outFile: outInfo,
    problems,
  };
}

function docsPrivacyCandidates(root, explicit) {
  const list = [];
  if (explicit) list.push(path.resolve(String(explicit)));
  list.push(path.join(root, '.forma', 'board', 'checks', 'docs-privacy.cjs'));
  list.push(path.join(root, '.forma', 'protocol', 'skills', 'forma', 'core', 'board', 'checks', 'docs-privacy.cjs'));
  list.push(path.resolve(__dirname, '../board/checks/docs-privacy.cjs'));
  list.push(path.resolve(__dirname, '../../.forma/board/checks/docs-privacy.cjs'));
  list.push(path.resolve(__dirname, '../../../core/board/checks/docs-privacy.cjs'));
  return list;
}

/** Run the docs-privacy check for an Archivist return: the checker is loaded fresh (no stale
 *  cache), its findings are returned named; a missing or failing checker is a named problem. */
function runDocsPrivacy(root, explicitChecker) {
  const rootAbs = path.resolve(root || process.cwd());
  const checker = docsPrivacyCandidates(rootAbs, explicitChecker)
    .find((p) => { try { return fs.existsSync(p); } catch { return false; } });
  if (!checker) {
    return {
      ok: false, checker: null, findings: [], error: 'docs-privacy.cjs not found under ' + rootAbs,
      problems: ['docs-privacy.cjs not found (expected .forma/board/checks/docs-privacy.cjs)'],
    };
  }
  try {
    const resolved = require.resolve(checker);
    delete require.cache[resolved];
    const mod = require(resolved);
    const res = typeof mod.run === 'function' ? mod.run({ root: rootAbs }) : null;
    const findings = Array.isArray(res) ? res
      : (res && Array.isArray(res.problems) ? res.problems
        : (res && Array.isArray(res.findings) ? res.findings : []));
    return { ok: findings.length === 0, checker, findings: findings.map((f) => String(f)), problems: findings.map((f) => String(f)) };
  } catch (e) {
    return { ok: false, checker, findings: [], error: e.message, problems: ['docs-privacy check failed: ' + e.message] };
  }
}

/** The read-only Plumb argv: the card and root first, `--engine` when known, `--dry` only when the
 *  model is all that is wanted. `--write` is never passed - the driver leaves `## History` alone. */
function plumbArgs({ card, root, dry, engine }) {
  const args = [card, '--root', root];
  if (engine) args.push('--engine', String(engine));
  if (dry) args.push('--dry');
  return args;
}

/** Resolve the driver: an explicit card/kit path, the module's dual-path default, or the root's install. */
function resolvePlumbDriver(root, explicit) {
  if (explicit && fs.existsSync(explicit)) return explicit;
  if (PLUMB_DRIVER) return PLUMB_DRIVER;
  const installed = path.join(root, '.forma', 'plumb', 'plumb-run.cjs');
  return fs.existsSync(installed) ? installed : null;
}

/** Run the Plumb driver read-only and shape its answer as the dispatcher output. */
function dispatchPlumb(opts, { root, card, timeoutMs }) {
  const cardAbs = path.resolve(root, card);
  if (!fs.existsSync(cardAbs)) return { exitCode: 2, refused: 'card is unreadable: ' + cardAbs };
  const driver = resolvePlumbDriver(root, opts.plumbDriver);
  if (!driver) return { exitCode: 2, refused: 'Plumb driver not found for a read-only dispatch' };
  const engine = opts.engine || process.env.FORMA_ENGINE || null;
  const args = plumbArgs({ card: cardAbs, root, dry: Boolean(opts.plumbDry), engine });
  const runFn = opts._spawnSync || spawnSync;
  const res = runFn(process.execPath, [driver, ...args], {
    encoding: 'utf8',
    timeout: timeoutMs,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  const stdout = String(res.stdout || '').trim();
  const stderr = String(res.stderr || '').trim();
  let parsed = null;
  try { parsed = JSON.parse(stdout); } catch { /* the driver may print a usage line */ }
  return {
    exitCode: 0,
    output: {
      engine: 'plumb',
      node: 'Plumb',
      readOnly: true,
      executed: true,
      command: driver,
      args,
      status: typeof res.status === 'number' ? res.status : (res.error ? 1 : 0),
      result: parsed,
      stdout: parsed ? undefined : stdout,
      stderr: stderr || undefined,
      error: res.error ? String(res.error.message || res.error) : undefined,
    },
  };
}

function parseFrontmatterField(cardText, keys) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(String(cardText || ''));
  if (!m) return null;
  const block = m[1];
  for (const key of keys) {
    const km = new RegExp('^' + key + ':\\s*(.*)$', 'm').exec(block);
    if (!km) continue;
    let val = km[1].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1).trim();
    }
    if (!val || val.toLowerCase() === 'null') return null;
    return val;
  }
  return null;
}

function resolveCardMarker(node, cardText) {
  const explicit = parseFrontmatterField(cardText, ['marker', 'position_marker']);
  if (explicit) {
    const low = explicit.toLowerCase();
    const matched = MARKERS.find((m) => m.toLowerCase() === low);
    if (matched) return matched;
  }
  if (node === 'Kit') return 'assembling';
  const dueDate = parseFrontmatterField(cardText, ['dueDate']);
  const priority = parseFrontmatterField(cardText, ['priority']);
  if (dueDate || (priority && ['high', 'urgent', 'critical'].includes(priority.toLowerCase()))) {
    return 'counting cost';
  }
  if (node === 'Core') return 'preserving';
  return 'holding course';
}

async function dispatchNode(opts) {
  const root = path.resolve(opts.root || process.cwd());
  const node = opts.node;
  const card = opts.card;
  let marker = opts.marker;
  const autoMarker = Boolean(opts.autoMarker);
  const engine = opts.engine || process.env.FORMA_ENGINE || defaultEngineFromRoot(root);
  const snapshot = opts.snapshot || null;
  const explicitProfile = opts.profile || null;
  const explicitTransport = opts.transport || null;
  const timeoutMs = Number.isFinite(Number(opts.timeoutMs)) ? Number(opts.timeoutMs) : 240000;
  const execMode = Boolean(opts.exec);

  // Plumb is a measure, not one of the five nodes: it takes no card and confirms nothing. It runs
  // read-only - the driver never gets `--write`, so no History line is written and the card is untouched.
  if (opts.plumb || String(node || '').toLowerCase() === 'plumb') {
    if (!card) return { exitCode: 1, problems: ['--card is required for Plumb'] };
    return dispatchPlumb(opts, { root, card, timeoutMs });
  }

  // A helper name (--node Executor/Verifier/Extractor/Describer/Archivist) dispatches as Run for model resolution
  // and the prompt template; the helper identity is kept for the post-check and the output.
  const helperByNode = resolveHelperNode(node);
  const dispatchAs = helperByNode ? 'Run' : node;

  const problems = [];
  if (!NODES.includes(node) && !helperByNode) problems.push('node "' + node + '" is not one of ' + NODES.join('|') + '|' + HELPER_NODES.join('|'));
  if (!card) problems.push('--card is required');
  if (marker != null && !autoMarker && !MARKERS.includes(marker)) {
    problems.push('marker "' + marker + '" is not one of ' + MARKERS.join('|'));
  }
  if (explicitTransport && !TRANSPORTS.includes(explicitTransport)) {
    problems.push('transport "' + explicitTransport + '" is not one of ' + TRANSPORTS.join('|'));
  }
  if (problems.length) return { exitCode: 1, problems };

  const adapterInfo = loadZoneAdapter(root, engine);
  if (adapterInfo.error) return { exitCode: 2, refused: adapterInfo.error };

  const layer1 = resolveLayer1(adapterInfo, dispatchAs);
  if (layer1.error) return { exitCode: 2, refused: layer1.error };

  const cardAbs = path.resolve(root, card);
  let cardText;
  try {
    cardText = fs.readFileSync(cardAbs, 'utf8');
  } catch (e) {
    return { exitCode: 2, refused: 'card is unreadable: ' + cardAbs };
  }

  if (!marker || autoMarker) {
    marker = resolveCardMarker(node, cardText);
  }
  if (!MARKERS.includes(marker)) {
    return { exitCode: 1, problems: ['marker "' + marker + '" is not one of ' + MARKERS.join('|')] };
  }

  // The helper of this dispatch (post-check below): by --node name, by the Role unit, or by file name.
  const helper = detectHelper({ node: helperByNode ? helperByNode : node, cardText, cardPath: cardAbs });

  // The route gate: `Run` is dispatched only on a card in execution; a review/done/backlog card is a
  // direct return bypassing Kit and is refused before any prompt or transport work. A probe is a channel
  // check, not execution, and stays outside the gate.
  if (node === 'Run' && !opts.probe) {
    const routeGate = checkRunDispatch(cardText);
    if (!routeGate.allowed) return { exitCode: 2, refused: routeGate.reason };
  }

  // The Run-role gate (AGENTS.md section 2, section 6; guard-run-role.cjs): a Run dispatch
  // needs a --card whose ## Kit names a Role with an existing profile, verified before any
  // prompt or transport work - non-Epic-7 owner lanes and an explicit --allow-no-role are the only
  // exemptions, and a missing guard file is a refusal, never a silent pass. A probe is a
  // channel check, not execution, and stays outside the gate (as with the route gate).
  let runRole = null;
  if (node === 'Run' && !opts.probe) {
    if (!checkRunRole) return { exitCode: 2, refused: 'guard-run-role.cjs not found - the Run-role gate cannot be checked' };
    const roleGate = checkRunRole({ root, cardText, allowNoRole: Boolean(opts.allowNoRole) });
    if (roleGate.decision === 'deny') return { exitCode: 2, refused: roleGate.reason };
    runRole = roleGate;
  }

  // Build prompt first (Prohibition 17 scrub applies regardless of layer/transport).
  let prompt;
  if (opts.probe) {
    prompt = 'Return exactly the marker "' + marker + '" and do nothing else.';
  } else {
    const built = build({ node: dispatchAs, card: cardAbs, marker, note: opts.note, withTask: Boolean(opts.withTask), root, engine: adapterInfo.engine, trace: helperByNode ? false : opts.trace });
    if (built.problems) return { exitCode: 1, problems: built.problems };
    if (built.refused) {
      return { exitCode: 2, refused: 'dispatch note/task refused by scrub: ' + built.refused.join('; ') };
    }
    prompt = built.prompt;
    if (helperByNode) prompt += '\nHelper role: ' + helperByNode + '.';
    if (helperByNode && formaTrace && (opts.trace === true || (opts.trace !== false && formaTrace.isTraceActive(root, { card: cardAbs })))) {
      prompt += formaTrace.getTracePromptBlock(helperByNode, { isHelper: true });
    }
  }

  // The resolved role profile rides with the Run prompt (frontmatter stripped), so the doer
  // executes under the named profile even when the card body was not embedded (--with-task).
  const resolvedRolePath = (runRole && runRole.rolePath)
    || (helperByNode === 'Describer' ? resolveRoleFile(node, root) : null);
  const resolvedRoleName = (runRole && runRole.role)
    || (resolvedRolePath ? path.basename(resolvedRolePath, '.md') : null);
  if ((node === 'Run' || helperByNode === 'Describer') && resolvedRolePath) {
    try {
      const body = stripFrontmatter(fs.readFileSync(resolvedRolePath, 'utf8')).trim();
      if (body && !prompt.includes(body.slice(0, 60))) {
        prompt += '\n\nRole profile (' + resolvedRoleName + '):\n' + body;
      }
    } catch {}
  }

  let selected = null;
  let fallbackInfo = null;
  let brokerReport = null;
  const brokerCtx = {
    broker: opts._brokerPreset,
    root,
    engine: adapterInfo.engine,
    node: dispatchAs,
    role: (runRole && runRole.role) || helper || null,
    probe: opts._brokerProbe,
  };

  // Layer 3: card ## Kit -> Model
  const l3 = parseLayer3FromCard(cardText);
  if (l3.error) {
    fallbackInfo = makeFallbackNotification({
      reason: l3.error,
      from: { layer: 3, model: l3.raw || '(invalid)', transport: explicitTransport || 'harness' },
      to: { layer: 1, model: layer1.model, effort: layer1.effort, transport: 'harness', engine: adapterInfo.engine },
    });
    brokerReport = runReactiveBroker(Object.assign({}, brokerCtx, { failedModel: l3.raw || null, error: l3.error }));
    selected = layer1;
  } else if (!l3.absent && l3.address) {
    const snapCheck = validateAgainstSnapshot(l3.address, snapshot);
    if (!snapCheck.ok) {
      const reason = 'layer 3 snapshot validation failed: ' + snapCheck.error;
      fallbackInfo = makeFallbackNotification({
        reason,
        from: { layer: 3, model: l3.address, transport: explicitTransport || l3.transport },
        to: { layer: 1, model: layer1.model, effort: layer1.effort, transport: 'harness', engine: adapterInfo.engine },
      });
      brokerReport = runReactiveBroker(Object.assign({}, brokerCtx, { failedModel: l3.address, error: reason }));
      selected = layer1;
    } else {
      const addr = snapCheck.resolvedAddress || l3.address;
      selected = {
        layer: 3,
        source: 'card ## Kit Model',
        model: addr,
        effort: l3.effort,
        address: addr,
        transport: explicitTransport || l3.transport || 'harness',
      };
    }
  }

  // Layer 2: models.json (harness_presets, task_profiles, or role_bindings) if Layer 3 was absent
  if (!selected) {
    const profileToUse = explicitProfile || (l3 && !l3.absent ? l3.profile : null);
    const l2 = resolveLayer2({
      root,
      adapterInfo,
      node: dispatchAs,
      helperNode: helperByNode || helper,
      profile: profileToUse,
      explicitProfile: Boolean(explicitProfile),
    });
    if (l2.error) {
      const reason = 'layer 2 unavailable: ' + l2.error;
      fallbackInfo = makeFallbackNotification({
        reason,
        from: { layer: 2, model: profileToUse ? 'profile:' + profileToUse : node.toLowerCase(), transport: explicitTransport || 'harness' },
        to: { layer: 1, model: layer1.model, effort: layer1.effort, transport: 'harness', engine: adapterInfo.engine },
      });
      brokerReport = runReactiveBroker(Object.assign({}, brokerCtx, { failedModel: profileToUse ? 'profile:' + profileToUse : null, error: reason }));
      selected = layer1;
    } else if (l2.absent) {
      selected = layer1;
    } else {
      const snapCheck = validateAgainstSnapshot(l2.address, snapshot);
      if (!snapCheck.ok) {
        const reason = 'layer 2 snapshot validation failed: ' + snapCheck.error;
        fallbackInfo = makeFallbackNotification({
          reason,
          from: { layer: 2, model: l2.address, transport: explicitTransport || l2.transport },
          to: { layer: 1, model: layer1.model, effort: layer1.effort, transport: 'harness', engine: adapterInfo.engine },
        });
        brokerReport = runReactiveBroker(Object.assign({}, brokerCtx, { failedModel: l2.address, error: reason }));
        selected = layer1;
      } else {
        selected = {
          layer: 2,
          source: l2.source,
          model: snapCheck.resolvedAddress || l2.address,
          effort: l2.effort,
          tier: l2.tier,
          address: snapCheck.resolvedAddress || l2.address,
          transport: explicitTransport || (l3 && l3.channel ? inferTransportFromChannel(l3.channel, l2.address) : l2.transport) || 'harness',
        };
      }
    }
  }

  if (explicitTransport && !fallbackInfo) {
    selected.transport = explicitTransport;
  }

  // DSH is a host-executed engine: no spawn and no bridge are possible for it. A named CLI/bridge
  // transport is a stopped decision rather than a silent downgrade, and the harness transport is
  // the host's own: the printed spec is passed straight to `subagent`.
  if (zoneIsNative(adapterInfo)) {
    if (explicitTransport && explicitTransport !== 'native' && explicitTransport !== 'harness') {
      return {
        exitCode: 1,
        problems: [
          'transport "' + explicitTransport + '" is not available for --engine ' + adapterInfo.engine
            + ': the DSH host runs the node itself (native transport, no spawn, no bridge)',
        ],
      };
    }
    selected.transport = 'native';
  } else if (selected.transport === 'native' && !fallbackInfo) {
    selected.transport = 'harness';
  }

  // Preflight host memory guard before external runner dispatch (CLI or bridge)
  let memoryGuard = null;
  if (execMode && !opts.probe && (selected.transport === 'cli' || selected.transport === 'bridge')) {
    const rawHealth = opts._hostHealth !== undefined
      ? opts._hostHealth
      : checkHostMemory(root, { _spawnSync: opts._healthSpawnSync, formaCoreBin: opts.formaCoreBin });
    memoryGuard = evaluateMemoryHealth(rawHealth);
    if (memoryGuard.warning && !opts._quietMemoryWarning) {
      console.error('[memory-guard] ' + memoryGuard.warning);
    }
  }

  // Transport execution / preparation
  let transportResult = null;
  if (selected.transport === 'cli') {
    const ocAgent = (String(selected.model || '').startsWith('opencode/') || String(selected.model || '').startsWith('opencode-go'))
      ? resolveOpenCodeAgent({ root, node, helperByNode })
      : null;
    const cliSpec = buildCliCommand({
      model: selected.model,
      prompt,
      cliBin: opts.cliBin,
      cliFlavor: opts.cliFlavor,
      effort: selected.effort,
      agent: ocAgent,
    });
    if (cliSpec.refused) {
      return { exitCode: 2, refused: cliSpec.refused };
    }
    if (execMode) {
      const runFn = opts._spawnSync || spawnSync;
      const missingExplicitPath = Boolean(opts.cliBin)
        && /[\\\/]/.test(String(cliSpec.command))
        && !fs.existsSync(cliSpec.command);
      const isWinCmd = (opts._platform || process.platform) === 'win32'
        && /\.(cmd|bat)$/i.test(String(cliSpec.command))
        && !missingExplicitPath;
      const spawnFile = isWinCmd
        ? (process.env.ComSpec || path.join(process.env.SystemRoot || process.env.windir || 'C:\\Windows', 'System32', 'cmd.exe'))
        : cliSpec.command;
      const spawnArgs = isWinCmd ? ['/d', '/c', cliSpec.command].concat(cliSpec.args) : cliSpec.args;
      const res = runFn(spawnFile, spawnArgs, {
        encoding: 'utf8',
        timeout: timeoutMs,
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      });
      const errCode = res.error && res.error.code;
      const outText = String(res.stdout || '').trim();
      const cliErrorMatch = /^(?:ProviderModelNotFoundError|Error:\s*(?:Model not found|Insufficient balance)[^\n]*)/m.exec(outText);
      // A named refusal, not a fallback: the binary is a path with a separator, absent from
      // disk, and the spawn failed with ENOENT - the kit named a binary that is not there.
      const enoentRefusal = errCode === 'ENOENT' && missingExplicitPath;
      if (enoentRefusal) {
        return { exitCode: 2, refused: 'cli binary is not spawnable (ENOENT) and the path does not exist on disk: ' + cliSpec.command };
      }
      const failed = Boolean(res.error) || res.status !== 0 || !outText || Boolean(cliErrorMatch);
      if (failed) {
        const why = res.error
          ? 'cli error (' + (errCode || res.error.message) + ')'
          : cliErrorMatch
            ? 'cli error: ' + cliErrorMatch[0].slice(0, 200)
            : 'cli exit ' + res.status + (res.stderr ? ': ' + String(res.stderr).trim().slice(0, 200) : ' (empty output)');
        fallbackInfo = makeFallbackNotification({
          reason: why,
          from: { layer: selected.layer, model: selected.address, transport: 'cli' },
          to: { layer: 1, model: layer1.model, effort: layer1.effort, transport: 'harness', engine: adapterInfo.engine },
        });
        brokerReport = runReactiveBroker(Object.assign({}, brokerCtx, { failedModel: selected.address || selected.model, error: why }));
        selected = layer1;
      } else {
        transportResult = { executed: true, output: String(res.stdout).trim(), command: cliSpec.command };
      }
    } else {
      transportResult = { executed: false, command: cliSpec.command, args: cliSpec.args, timeoutMs };
    }
  } else if (selected.transport === 'bridge') {
    const target = parseBridgeTarget(selected.model, root);
    let scrubbedPrompt;
    try {
      scrubbedPrompt = scrubOutgoing(prompt);
    } catch (e) {
      return { exitCode: 2, refused: 'bridge scrub failed: ' + e.message };
    }
    const apiKey = loadEnvKeyOptional(target.envKey, root);
    if (execMode) {
      if (!apiKey) {
        const reason = 'bridge key missing in .env: ' + target.envKey;
        fallbackInfo = makeFallbackNotification({
          reason,
          from: { layer: selected.layer, model: selected.address, transport: 'bridge' },
          to: { layer: 1, model: layer1.model, effort: layer1.effort, transport: 'harness', engine: adapterInfo.engine },
        });
        brokerReport = runReactiveBroker(Object.assign({}, brokerCtx, { failedModel: selected.address || selected.model, error: reason }));
        selected = layer1;
      } else {
        try {
          const callFn = opts._callBridge || callChatCompletions;
          const resp = await callFn({
            provider: target.provider,
            apiKey,
            model: target.model,
            prompt: scrubbedPrompt,
            maxTokens: 4096,
          });
          const text = resp && resp.choices && resp.choices[0] && resp.choices[0].message ? resp.choices[0].message.content : '';
          if (!String(text || '').trim()) {
            throw new Error('empty bridge response');
          }
          transportResult = { executed: true, provider: target.provider, model: target.model, output: text };
        } catch (e) {
          const reason = 'bridge call failed: ' + e.message;
          fallbackInfo = makeFallbackNotification({
            reason,
            from: { layer: selected.layer, model: selected.address, transport: 'bridge' },
            to: { layer: 1, model: layer1.model, effort: layer1.effort, transport: 'harness', engine: adapterInfo.engine },
          });
          brokerReport = runReactiveBroker(Object.assign({}, brokerCtx, { failedModel: selected.address || selected.model, error: reason }));
          selected = layer1;
        }
      }
    } else {
      transportResult = {
        executed: false,
        provider: target.provider,
        model: target.model,
        envKey: target.envKey,
        keyPresent: Boolean(apiKey),
      };
    }
  }

  if (selected.transport === 'harness') {
    transportResult = {
      executed: false,
      spec: spec({ node: dispatchAs, card: cardAbs, prompt, address: selected.address }),
    };
  }

  // Native transport of the DSH host: the caller executes the payload with `subagent`; the host
  // spawns nothing and no GUI is opened. The address keeps the form `<provider>/<model>$<effort>`,
  // so the provider and the reasoning effort travel beside the prompt.
  if (selected.transport === 'native') {
    const address = String(selected.address || '');
    const dollar = address.lastIndexOf('$');
    const bare = dollar > 0 ? address.slice(0, dollar) : address;
    const slash = bare.indexOf('/');
    transportResult = {
      executed: false,
      native: true,
      engine: (adapterInfo.adapter && adapterInfo.adapter.id) || adapterInfo.engine,
      provider: slash > 0 ? bare.slice(0, slash) : null,
      model: bare,
      reasoningEffort: dollar > 0 ? address.slice(dollar + 1) : (selected.effort || null),
      prompt,
      cwd: root,
    };
  }

  // The helper post-check: only on an executed transport return (a probe is a channel check, not
  // a helper production). Archivist runs docs-privacy; Extractor/Describer run the output contract.
  let helperCheck = null;
  if (helper && execMode && !opts.probe && transportResult && transportResult.executed) {
    if (helper === 'Archivist') {
      const priv = runDocsPrivacy(root, opts._docsPrivacyChecker);
      helperCheck = {
        ok: priv.ok,
        helper,
        docsPrivacy: { ok: priv.ok, findings: priv.findings, checker: priv.checker, error: priv.error },
        problems: priv.ok ? [] : priv.problems,
      };
    } else {
      helperCheck = checkHelperOutput({
        helper,
        rawNode: node,
        text: typeof transportResult.output === 'string' ? transportResult.output : '',
        prompt, cardText, root,
        verifyJson: Boolean(opts.verifyJson),
        outFile: opts.outFile || null,
      });
    }
  }

  let traceRecorded = false;
  if (execMode && !opts.probe && transportResult && transportResult.executed && formaTrace
    && (opts.trace === true || (opts.trace !== false && formaTrace.isTraceActive(root, { card: cardAbs })))) {
    try {
      formaTrace.recordNodeTrace({
        root,
        node: helperByNode || node,
        card: cardAbs,
        engine: adapterInfo.engine,
        model: selected.address || selected.model,
        response: typeof transportResult.output === 'string' ? transportResult.output : '',
      });
      traceRecorded = true;
    } catch { /* fail-open */ }
  }

  const output = {
    engine: adapterInfo.engine,
    zoneDir: adapterInfo.zoneDir,
    node,
    marker,
    layer: selected.layer,
    source: selected.source,
    model: selected.model,
    effort: selected.effort || null,
    address: selected.address,
    transport: selected.transport,
    fallback: Boolean(fallbackInfo),
    notification: fallbackInfo,
    result: transportResult,
  };
  if (fallbackInfo) {
    output.reason = fallbackInfo.reason;
    output.from = fallbackInfo.from;
    output.to = fallbackInfo.to;
  }
  if (brokerReport) output.broker_report = brokerReport;
  if (helper) output.helper = helper;
  if (helperCheck) output.helperCheck = helperCheck;
  if (traceRecorded) output.traceRecorded = true;
  if (memoryGuard) {
    output.hostHealth = memoryGuard.health;
    if (memoryGuard.recommendedMaxConcurrency !== null) {
      output.recommendedMaxConcurrency = memoryGuard.recommendedMaxConcurrency;
    }
    if (memoryGuard.warning) {
      output.memoryWarning = memoryGuard.warning;
    }
  }

  if (helperCheck && !helperCheck.ok) {
    return {
      exitCode: 2,
      refused: 'helper output contract failed (' + helper + '): ' + helperCheck.problems.join('; '),
      output,
    };
  }

  return { exitCode: 0, output };
}

// ---- self-test ----

async function selfTest() {
  let passed = 0;
  let failed = 0;
  const ok = (name, fn) => {
    try {
      const r = fn();
      if (r && typeof r.then === 'function') {
        return r.then(() => { passed += 1; console.log('ok  ' + name); })
          .catch((e) => { failed += 1; console.log('FAIL ' + name + ' -- ' + e.message); });
      }
      passed += 1;
      console.log('ok  ' + name);
    } catch (e) {
      failed += 1;
      console.log('FAIL ' + name + ' -- ' + e.message);
    }
    return Promise.resolve();
  };

  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
    ? process.env.FORMA_TEST_TMP
    : os.tmpdir();
  const dir = fs.mkdtempSync(path.join(base, 'dispatch-node-'));
  const write = (rel, content) => {
    const abs = path.join(dir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content, 'utf8');
    return abs;
  };

  try {
    // Fixture adapters for synthetic engine zones (no real engine zone names in core tests)
    write('.engine-a/forma-adapter.cjs', 'module.exports = { id: "alpha", nodeModels: { Intent: { model: "gemini-4-hydrogen", effort: "medium" }, Run: { model: "gemini-4-hydrogen", effort: "low" } } };\n');
    write('.engine-b/forma-adapter.cjs', 'module.exports = { id: "beta", nodeModels: { Intent: { model: "account:zai-start-plan/GLM-5.3-Flash", effort: "high" }, Run: { model: "opencode-go-chat/deepseek-v4.1-flash", effort: "high" } } };\n');
    write('.engine-native/forma-adapter.cjs', 'module.exports = { engine: "native-harness", id: "native-host", native: true, nodeModels: { Intent: { model: "opencode-go/deepseek-v4.1-flash", effort: "max" }, Run: { model: "opencode-go/deepseek-v4.1-flash", effort: "high" } } };\n');
    // The role catalog the Run-role gate verifies against: every Run fixture card names this profile.
    write('.engine-a/agents/run/run-probe.md', '---\nname: run-probe\n---\n# run-probe\nProbe role body.\n');

    // The engine registry the dispatcher derives its zones from: rows with producers.dispatch and their aliases.
    const registryFixture = {
      schema: 'forma-engines@1',
      updated: 'fixture',
      engines: [
        { id: 'alpha', zone: '.engine-a', dormant: false, producers: { dispatch: true }, dispatch: ['alpha', 'engine-a'] },
        { id: 'beta', zone: '.engine-b', dormant: false, producers: { dispatch: true }, dispatch: ['beta', 'engine-b'] },
        { id: 'native-host', zone: '.engine-native', dormant: false, producers: { dispatch: true }, dispatch: ['native-host'] },
      ],
    };
    write('.forma/engines.json', JSON.stringify(registryFixture, null, 2));

    // Fixture models.json with Layer 2 role_bindings and task_profiles
    const modelsFixture = {
      role_bindings: {
        engines: {
          alpha: { run: { default: { model: 'alpha/gemini-3.8-flash', effort: 'low', tier: 'light' } } },
          beta: { run: { default: { model: 'opencode-go-chat/deepseek-v4.1-flash', effort: 'high', tier: 'standard' } } },
        },
      },
      task_profiles: [
        {
          id: 'code',
          effort: 'high',
          tier: 'standard',
          candidates: { alpha: 'alpha/gemini-3.8-flash', beta: 'opencode-go-chat/deepseek-v4.1-flash' },
        },
      ],
    };
    write('project/config/models.json', JSON.stringify(modelsFixture, null, 2));

    const l3Card = write('cards/l3.md', '---\nid: "c1"\n---\n# c1\n\n## Task\nTest\n\n## Kit\n- Role: run-probe\n- Model: `qwen-subscription/qwen3.8-flash` (channel: cli, effort: high)\n');
    const l2Card = write('cards/l2.md', '---\nid: "c2"\n---\n# c2\n\n## Task\nTest\n\n## Kit\n- Role: run-probe\n');
    const l2ProfileCard = write('cards/l2p.md', '---\nid: "c3"\n---\n# c3\n\n## Task\nTest\n\n## Kit\n- Role: run-probe\n- Model: profile: code; kind: code; tier: standard\n');
    const badL3Card = write('cards/bad-l3.md', '---\nid: "c4"\n---\n# c4\n\n## Task\nTest\n\n## Kit\n- Role: run-probe\n- Model: `provider/model$bogus`\n');
    const bridgeCard = write('cards/bridge.md', '---\nid: "c5"\n---\n# c5\n\n## Task\nTest\n\n## Kit\n- Role: run-probe\n- Model: `openrouter:deepseek/deepseek-v4-flash` (channel: bridge)\n');

    // 1. Layer 3 resolution
    await ok('layer 3 resolves card Model address and cli transport', async () => {
      const r = await dispatchNode({ root: dir, node: 'Run', card: l3Card, marker: 'assembling', engine: 'beta' });
      assert.equal(r.exitCode, 0);
      assert.equal(r.output.layer, 3);
      assert.equal(r.output.model, 'qwen-subscription/qwen3.8-flash');
      assert.equal(r.output.transport, 'cli');
      assert.equal(r.output.fallback, false);
    });

    // 2. Layer 2 resolution (role_bindings and task_profiles)
    await ok('layer 2 resolves role_bindings when card Model is absent', async () => {
      const r = await dispatchNode({ root: dir, node: 'Run', card: l2Card, marker: 'assembling', engine: 'alpha' });
      assert.equal(r.exitCode, 0);
      assert.equal(r.output.layer, 2);
      assert.equal(r.output.address, 'alpha/gemini-3.8-flash$low');
      assert.equal(r.output.fallback, false);
    });

    await ok('layer 2 resolves task_profiles when profile is declared in Kit Model', async () => {
      const r = await dispatchNode({ root: dir, node: 'Run', card: l2ProfileCard, marker: 'assembling', engine: 'beta' });
      assert.equal(r.exitCode, 0);
      assert.equal(r.output.layer, 2);
      assert.equal(r.output.address, 'opencode-go-chat/deepseek-v4.1-flash$high');
      assert.equal(r.output.fallback, false);
    });

    // 3. Layer 1 resolution (Intent has no role_bindings entry -> zone default)
    await ok('layer 1 resolves zone default for Intent without fallback error', async () => {
      const r = await dispatchNode({ root: dir, node: 'Intent', card: l2Card, marker: 'holding course', engine: 'alpha' });
      assert.equal(r.exitCode, 0);
      assert.equal(r.output.layer, 1);
      assert.equal(r.output.address, 'gemini-4-hydrogen');
      assert.equal(r.output.effort, 'medium');
      assert.equal(r.output.transport, 'harness');
      assert.equal(r.output.fallback, false);
    });

    const emptyProbe = { cli: [], envKeys: {} };

    // 4. Fallback from Layer 3 malformed address -> Layer 1 with explicit structured notification
    await ok('layer 3 malformed address falls back to layer 1 with structured notification', async () => {
      const r = await dispatchNode({ root: dir, node: 'Run', card: badL3Card, marker: 'assembling', engine: 'alpha', _brokerProbe: emptyProbe });
      assert.equal(r.exitCode, 0);
      assert.equal(r.output.layer, 1);
      assert.equal(r.output.fallback, true);
      assert.equal(r.output.notification.fallback, true);
      assert.equal(r.output.from.layer, 3);
      assert.equal(r.output.to.layer, 1);
      assert.equal(r.output.to.model, 'gemini-4-hydrogen');
      assert.match(r.output.reason, /malformed/i);
    });

    // 5. Fallback from CLI stall/failure -> Layer 1 with explicit notification
    await ok('cli transport failure/stall falls back to layer 1 harness with structured notification', async () => {
      const r = await dispatchNode({
        root: dir,
        node: 'Run',
        card: l3Card,
        marker: 'holding course',
        engine: 'beta',
        exec: true,
        _brokerProbe: emptyProbe,
        _spawnSync: () => ({ error: Object.assign(new Error('ETIMEDOUT'), { code: 'ETIMEDOUT' }), status: null, stdout: '', stderr: '' }),
      });
      assert.equal(r.exitCode, 0);
      assert.equal(r.output.layer, 1);
      assert.equal(r.output.transport, 'harness');
      assert.equal(r.output.fallback, true);
      assert.equal(r.output.from.layer, 3);
      assert.equal(r.output.from.transport, 'cli');
      assert.equal(r.output.to.layer, 1);
      assert.equal(r.output.to.model, 'opencode-go-chat/deepseek-v4.1-flash');
      assert.match(r.output.reason, /ETIMEDOUT/);
    });

    // 6. Fallback from Bridge missing key -> Layer 1 with explicit notification
    await ok('bridge transport missing key falls back to layer 1 harness with structured notification', async () => {
      const r = await dispatchNode({
        root: dir,
        node: 'Run',
        card: bridgeCard,
        marker: 'assembling',
        engine: 'alpha',
        exec: true,
        _brokerProbe: emptyProbe,
      });
      assert.equal(r.exitCode, 0);
      assert.equal(r.output.layer, 1);
      assert.equal(r.output.transport, 'harness');
      assert.equal(r.output.fallback, true);
      assert.equal(r.output.from.transport, 'bridge');
      assert.match(r.output.reason, /OPENROUTER_API_KEY/);
    });

    // 7. Fallback when models.json is corrupt -> Layer 1
    await ok('broken models.json falls back from layer 2 to layer 1 with notification', async () => {
      const regPath = path.join(dir, 'project', 'config', 'models.json');
      const saved = fs.readFileSync(regPath, 'utf8');
      fs.writeFileSync(regPath, '{not json', 'utf8');
      try {
        const r = await dispatchNode({ root: dir, node: 'Run', card: l2Card, marker: 'assembling', engine: 'beta', _brokerProbe: emptyProbe });
        assert.equal(r.exitCode, 0);
        assert.equal(r.output.layer, 1);
        assert.equal(r.output.fallback, true);
        assert.equal(r.output.from.layer, 2);
        assert.equal(r.output.to.layer, 1);
        assert.match(r.output.reason, /models\.json/);
      } finally {
        fs.writeFileSync(regPath, saved, 'utf8');
      }
    });

    // 8. Parity between engine zones
    await ok('parity: two engine zones produce identical structure and fallback behavior', async () => {
      const rAlpha = await dispatchNode({ root: dir, node: 'Run', card: l2Card, marker: 'assembling', engine: 'alpha' });
      const rBeta = await dispatchNode({ root: dir, node: 'Run', card: l2Card, marker: 'assembling', engine: 'beta' });
      assert.deepEqual(Object.keys(rAlpha.output).sort(), Object.keys(rBeta.output).sort());
      assert.equal(rAlpha.output.layer, rBeta.output.layer);
      assert.equal(rAlpha.output.transport, rBeta.output.transport);
      assert.equal(rAlpha.output.fallback, rBeta.output.fallback);
      assert.equal(rAlpha.output.result.spec.name, rBeta.output.result.spec.name);
    });

    // 8b. Native transport: the host executes the node, the dispatch returns the payload for
    // `subagent` instead of spawning anything.
    await ok('native-host dispatches natively with provider, model, reasoning effort, prompt and cwd', async () => {
      const r = await dispatchNode({ root: dir, node: 'Run', card: l2Card, marker: 'assembling', engine: 'native-host', _brokerProbe: emptyProbe });
      assert.equal(r.exitCode, 0);
      assert.equal(r.output.engine, 'native-host');
      assert.equal(r.output.transport, 'native');
      assert.equal(r.output.layer, 1);
      // The fixture registry has no native-host binding: layer 2 is absent and resolution falls back to
      // the zone table with a structured notification.
      assert.equal(r.output.fallback, true);
      assert.equal(r.output.from.layer, 2);
      const spec = r.output.result;
      assert.equal(spec.native, true);
      assert.equal(spec.executed, false);
      assert.equal(spec.provider, 'opencode-go');
      assert.equal(spec.engine, 'native-host');
      assert.equal(spec.model, 'opencode-go/deepseek-v4.1-flash');
      assert.equal(spec.reasoningEffort, 'high');
      assert.equal(spec.cwd, dir);
      assert.match(spec.prompt, /assembling/);
    });

    await ok('native-host refuses a named cli transport instead of silently degrading', async () => {
      const r = await dispatchNode({
        root: dir,
        node: 'Run',
        card: l2Card,
        marker: 'assembling',
        engine: 'native-host',
        transport: 'cli',
      });
      assert.equal(r.exitCode, 1);
      assert.match(r.problems[0], /native transport/);
    });

    // 9. Zone wrapper parity (discovered dynamically via engines.cjs)
    await ok('parity: live zone wrappers invoke the same dispatcher', async () => {
      const realRoot = path.resolve(__dirname, '../..');
      const enginesLib = resolveEnginesLib(realRoot);
      const adapters = enginesLib && typeof enginesLib.loadAdapters === 'function' ? enginesLib.loadAdapters(realRoot) : [];
      const wrappers = adapters
        .map((a) => ({
          id: enginesLib.idOf(a),
          file: path.join(realRoot, ...String(enginesLib.sourcesOf(a).scriptsDir || '').split('/'), 'dispatch-node.cjs'),
        }))
        .filter((w) => fs.existsSync(w.file));
      if (wrappers.length >= 2) {
        const ra = spawnSync(process.execPath, [wrappers[0].file, '--root', dir, '--engine', 'alpha', '--node', 'Run', '--card', l2Card, '--marker', 'holding course', '--probe'], { encoding: 'utf8' });
        const rb = spawnSync(process.execPath, [wrappers[1].file, '--root', dir, '--engine', 'alpha', '--node', 'Run', '--card', l2Card, '--marker', 'holding course', '--probe'], { encoding: 'utf8' });
        assert.equal(ra.status, 0, ra.stderr);
        assert.equal(rb.status, 0, rb.stderr);
        const ja = JSON.parse(ra.stdout);
        const jb = JSON.parse(rb.stdout);
        assert.deepEqual(Object.keys(ja).sort(), Object.keys(jb).sort());
      }
    });
    // 10. CLI command builder for Qwen & OpenCode + stdio ignore + stdout error detection
    await ok('buildCliCommand builds valid Qwen and OpenCode args and detects stdout errors', async () => {
      const qCmd = buildCliCommand({ model: 'qwen-subscription/qwen3.8-flash', prompt: 'hi', _existsSync: () => false });
      assert.equal(qCmd.command, 'qwen');
      assert.ok(qCmd.args.includes('qwen3.8-flash') && !qCmd.args.includes('qwen-subscription/qwen3.8-flash'));
      assert.ok(qCmd.args.includes('--auth-type') && qCmd.args.includes('qwen-subscription'));
      assert.ok(qCmd.args.includes('--approval-mode') && qCmd.args.includes('yolo'));
      assert.ok(!qCmd.args.includes('--permission-mode'));

      const oCmd = buildCliCommand({ model: 'opencode/deepseek-v4.1-flash', prompt: 'hi', _existsSync: () => false });
      assert.equal(oCmd.command, 'opencode');
      assert.deepEqual(oCmd.args.slice(0, 4), ['run', '-m', 'opencode/deepseek-v4.1-flash', '--auto']);

      const oAgentCmd = buildCliCommand({ model: 'opencode-go/muse-ember-1.1', prompt: 'hi', agent: 'archivist', _existsSync: () => false });
      assert.deepEqual(oAgentCmd.args, ['run', '-m', 'opencode-go/muse-ember-1.1', '--agent', 'archivist', '--auto', 'hi']);

      let seenOpts = null;
      const r = await dispatchNode({
        root: dir,
        node: 'Run',
        card: l3Card,
        marker: 'holding course',
        engine: 'alpha',
        exec: true,
        _brokerProbe: emptyProbe,
        _spawnSync: (_cmd, _args, spawnOpts) => {
          seenOpts = spawnOpts;
          return { status: 0, stdout: 'Error: Insufficient balance.', stderr: '' };
        },
      });
      assert.deepEqual(seenOpts.stdio, ['ignore', 'pipe', 'pipe']);
      assert.equal(r.output.fallback, true);
      assert.match(r.output.reason, /Insufficient balance/);
    });

    // 11. CLI qwen-preview flavor: preview binary, reasoning-effort max, no --auth-type
    await ok('buildCliCommand qwen-preview flavor spawns the given binary with reasoning-effort max and no auth-type', () => {
      const pCmd = buildCliCommand({
        model: 'qwen-subscription/qwen3.8-flash$max',
        prompt: 'hi',
        cliBin: 'C:\\tools\\qwen-preview\\qwen.exe',
        cliFlavor: 'qwen-preview',
      });
      assert.equal(pCmd.command, 'C:\\tools\\qwen-preview\\qwen.exe');
      assert.deepEqual(pCmd.args, ['-p', 'hi', '-m', 'qwen3.8-flash', '--reasoning-effort', 'max', '--permission-mode', 'bypass_permissions']);
      assert.ok(!pCmd.args.includes('--auth-type'));
      assert.ok(!pCmd.args.includes('--approval-mode'));

      const pEffort = buildCliCommand({ model: 'qwen/qwen3.8-flash', prompt: 'hi', cliBin: 'q.exe', cliFlavor: 'qwen-preview', effort: 'max' });
      const idx = pEffort.args.indexOf('--reasoning-effort');
      assert.ok(idx >= 0 && pEffort.args[idx + 1] === 'max');

      const pDefault = buildCliCommand({ model: 'qwen/qwen3.8-flash', prompt: 'hi', cliBin: 'q.exe', cliFlavor: 'qwen-preview' });
      const idx2 = pDefault.args.indexOf('--reasoning-effort');
      assert.ok(idx2 >= 0 && pDefault.args[idx2 + 1] === 'max', 'effort defaults to max in qwen-preview flavor');

      const qBin = buildCliCommand({ model: 'qwen-subscription/qwen3.8-flash', prompt: 'hi', cliBin: 'C:\\tools\\qwen\\qwen.cmd' });
      assert.equal(qBin.command, 'C:\\tools\\qwen\\qwen.cmd');
      assert.ok(qBin.args.includes('--auth-type') && qBin.args.includes('qwen-subscription'));
    });

    // 12. qwen-preview without --cli-bin refuses with a named error
    await ok('qwen-preview flavor without --cli-bin refuses with a named error', () => {
      const r = buildCliCommand({ model: 'qwen-subscription/qwen3.8-flash', prompt: 'hi', cliFlavor: 'qwen-preview' });
      assert.ok(r.refused, 'refusal expected');
      assert.match(r.refused, /--cli-bin/);
    });

    // 13. Unknown flavor refuses with exit 2 before any spawn, no fallback
    await ok('unknown cli flavor refuses with exit 2 before spawn, no fallback', async () => {
      let spawned = false;
      const r = await dispatchNode({
        root: dir,
        node: 'Run',
        card: l3Card,
        marker: 'holding course',
        engine: 'beta',
        transport: 'cli',
        exec: true,
        cliFlavor: 'bogus',
        _spawnSync: () => { spawned = true; return { status: 0, stdout: 'probe-ok', stderr: '' }; },
      });
      assert.equal(r.exitCode, 2);
      assert.match(r.refused, /unknown --cli-flavor/);
      assert.equal(spawned, false, 'spawn must not be called on an unknown flavor');
    });

    // 14. ENOENT on a path binary absent from disk refuses with exit 2 naming the path
    await ok('cli ENOENT on a nonexistent path binary refuses with exit 2 naming the path', async () => {
      const missingBin = path.join(dir, 'no-such-dir', 'qwen.exe');
      assert.ok(/[\\\/]/.test(missingBin));
      assert.equal(fs.existsSync(missingBin), false);
      const r = await dispatchNode({
        root: dir,
        node: 'Run',
        card: l3Card,
        marker: 'holding course',
        engine: 'beta',
        exec: true,
        cliBin: missingBin,
        cliFlavor: 'qwen-preview',
        _spawnSync: () => ({ error: Object.assign(new Error('spawn ENOENT'), { code: 'ENOENT' }), status: null, stdout: '', stderr: '' }),
      });
      assert.equal(r.exitCode, 2);
      assert.match(r.refused, /ENOENT/);
      assert.ok(r.refused.includes(missingBin));
    });

    // 15. ENOENT on a bare command name falls back to layer 1 as before
    await ok('cli ENOENT on a bare command name falls back to layer 1 as before', async () => {
      const r = await dispatchNode({
        root: dir,
        node: 'Run',
        card: l3Card,
        marker: 'holding course',
        engine: 'beta',
        exec: true,
        _brokerProbe: emptyProbe,
        _spawnSync: () => ({ error: Object.assign(new Error('spawn ENOENT'), { code: 'ENOENT' }), status: null, stdout: '', stderr: '' }),
      });
      assert.equal(r.exitCode, 0);
      assert.equal(r.output.layer, 1);
      assert.equal(r.output.fallback, true);
      assert.match(r.output.reason, /ENOENT/);
    });

    // 16. The Run-role gate: no Role in ## Kit - refused before any transport; a valid Role
    // loads its profile body (frontmatter stripped) into the dispatched prompt.
    await ok('run role gate refuses a card without Role and loads the profile into the prompt', async () => {
      const noRoleCard = write('cards/no-role.md', '---\nid: "c9"\n---\n# c9\n\n## Task\nTest\n\n## Kit\n- Model: profile: code\n');
      let spawned = false;
      const denied = await dispatchNode({
        root: dir, node: 'Run', card: noRoleCard, marker: 'assembling', engine: 'alpha', exec: true,
        _spawnSync: () => { spawned = true; return { status: 0, stdout: 'x', stderr: '' }; },
      });
      assert.equal(denied.exitCode, 2);
      assert.match(denied.refused, /valid Role in ## Kit/);
      assert.equal(spawned, false, 'no runner is spawned on a role-gate deny');
      const okRun = await dispatchNode({ root: dir, node: 'Run', card: l2Card, marker: 'assembling', engine: 'alpha' });
      assert.equal(okRun.exitCode, 0);
      assert.match(okRun.output.result.spec.script, /Probe role body/);
      assert.doesNotMatch(okRun.output.result.spec.script, /name: run-probe/);
    });

    // 17. Helper detection (by --node name, by the Role unit, by file name) and JSON extraction
    // from prose: one JSON value is pulled out, no silent pass on prose without JSON.
    await ok('helper detection by node, role unit and file name; extractJson pulls one value from prose', () => {
      assert.equal(detectHelper({ node: 'executor' }), 'Executor');
      assert.equal(detectHelper({ node: 'extractor' }), 'Executor');
      assert.equal(detectHelper({ node: 'verifier' }), 'Executor');
      assert.equal(detectHelper({ node: 'Run', cardText: '## Kit\n- Role: run-extractor-x\n' }), 'Executor');
      assert.equal(detectHelper({ node: 'Run', cardPath: path.join(dir, 'cards', 'asset-describer-1.md') }), 'Describer');
      assert.equal(detectHelper({ node: 'Run', cardText: '## Kit\n- Role: run-probe\n' }), null);
      assert.deepEqual(extractJson('see {"a":1} end').value, { a: 1 });
      assert.equal(extractJson('no json here').ok, false);
    });

    // 18. Extractor JSON contract: valid JSON in prose passes; invalid JSON is refused (exit 2)
    // with the structured check attached to the output.
    await ok('extractor helper: valid JSON passes, invalid JSON is refused with the check attached', async () => {
      write('.engine-a/agents/run/run-extractor.md', '---\nname: run-extractor\n---\n# run-extractor\n');
      const helperCard = write('cards/helper-extractor.md', '---\nid: "h1"\n---\n# h1\n\n## Task\nExtract as JSON.\n\n## Kit\n- Role: run-extractor\n- Model: `qwen-subscription/qwen3.8-flash` (channel: cli, effort: high)\n');
      const good = await dispatchNode({
        root: dir, node: 'Extractor', card: helperCard, marker: 'assembling', engine: 'beta', exec: true, verifyJson: true,
        _spawnSync: () => ({ status: 0, stdout: 'result: {"ok":true} done', stderr: '' }),
      });
      assert.equal(good.exitCode, 0, JSON.stringify(good));
      assert.equal(good.output.helper, 'Executor');
      assert.equal(good.output.helperCheck.ok, true);
      assert.deepEqual(good.output.helperCheck.json.value, { ok: true });
      const bad = await dispatchNode({
        root: dir, node: 'Extractor', card: helperCard, marker: 'assembling', engine: 'beta', exec: true, verifyJson: true,
        _spawnSync: () => ({ status: 0, stdout: 'not json at all', stderr: '' }),
      });
      assert.equal(bad.exitCode, 2);
      assert.match(bad.refused, /helper output contract failed \(Executor\)/);
      assert.equal(bad.output.helperCheck.ok, false);
    });

    // 19. Extractor --out-file contract: a named output file must exist on disk after the return.
    await ok('extractor helper: a named --out-file must exist on disk', async () => {
      const helperCard = path.join(dir, 'cards', 'helper-extractor.md');
      const withFile = await dispatchNode({
        root: dir, node: 'Extractor', card: helperCard, marker: 'assembling', engine: 'beta', exec: true, verifyJson: true, outFile: 'out/result.json',
        _spawnSync: () => {
          const abs = path.join(dir, 'out', 'result.json');
          fs.mkdirSync(path.dirname(abs), { recursive: true });
          fs.writeFileSync(abs, '{"ok":true}', 'utf8');
          return { status: 0, stdout: '{}', stderr: '' };
        },
      });
      assert.equal(withFile.exitCode, 0, JSON.stringify(withFile));
      assert.equal(withFile.output.helperCheck.outFile.exists, true);
      const missing = await dispatchNode({
        root: dir, node: 'Extractor', card: helperCard, marker: 'assembling', engine: 'beta', exec: true, verifyJson: true, outFile: 'out/nope.json',
        _spawnSync: () => ({ status: 0, stdout: '{}', stderr: '' }),
      });
      assert.equal(missing.exitCode, 2);
      assert.match(missing.refused, /output file not found/);
    });

    // 20. Archivist docs-privacy post-check: clean passes; a finding refuses fail-closed.
    await ok('archivist helper: docs-privacy runs after exec and a finding refuses fail-closed', async () => {
      write('.engine-a/agents/run/run-archivist.md', '---\nname: run-archivist\n---\n# run-archivist\n');
      const archCard = write('cards/helper-archivist.md', '---\nid: "h2"\n---\n# h2\n\n## Task\nArchive the docs.\n\n## Kit\n- Role: run-archivist\n- Model: `qwen-subscription/qwen3.8-flash` (channel: cli, effort: high)\n');
      write('.forma/board/checks/docs-privacy.cjs', 'module.exports = { id: "docs-privacy", run: () => [] };\n');
      const clean = await dispatchNode({
        root: dir, node: 'Archivist', card: archCard, marker: 'assembling', engine: 'beta', exec: true,
        _spawnSync: () => ({ status: 0, stdout: 'archived', stderr: '' }),
      });
      assert.equal(clean.exitCode, 0, JSON.stringify(clean));
      assert.equal(clean.output.helper, 'Archivist');
      assert.equal(clean.output.helperCheck.docsPrivacy.ok, true);
      write('.forma/board/checks/docs-privacy.cjs', 'module.exports = { id: "docs-privacy", run: () => ["project/docs/x.md: synthetic secret finding"] };\n');
      const dirty = await dispatchNode({
        root: dir, node: 'Archivist', card: archCard, marker: 'assembling', engine: 'beta', exec: true,
        _spawnSync: () => ({ status: 0, stdout: 'archived', stderr: '' }),
      });
      assert.equal(dirty.exitCode, 2);
      assert.match(dirty.refused, /synthetic secret finding/);
      assert.equal(dirty.output.helperCheck.docsPrivacy.findings.length, 1);
    });

    // 20b. describer -> asset-describer.md alias resolution
    await ok('role lookup resolves describer/Describer to asset-describer.md when describer.md is absent', async () => {
      const aliasFile = write('.engine-a/agents/asset-describer.md', '---\nname: asset-describer\naliases: [describer]\n---\n# asset-describer (Describer, Epic 4)\n');
      const r1 = resolveRoleFile('describer', dir);
      const r2 = resolveRoleFile('Describer', dir);
      assert.equal(path.resolve(r1), path.resolve(aliasFile));
      assert.equal(path.resolve(r2), path.resolve(aliasFile));
    });

    // 21. Layer 2 harness_presets.<engine>.active_preset resolution (and "custom" fall-through)
    await ok('layer 2 resolves harness_presets active_preset and falls through on custom', async () => {
      const regPath = path.join(dir, 'project', 'config', 'models.json');
      const saved = fs.readFileSync(regPath, 'utf8');
      const withPresets = Object.assign({}, JSON.parse(saved), {
        harness_presets: {
          alpha: {
            active_preset: 'tier2',
            presets: {
              tier2: { nodes: { Run: 'antigravity/gemini-4-hydrogen-medium (medium)' } },
              custom: { nodes: { Run: '## Kit -> - Model:' } },
            },
          },
        },
      });
      fs.writeFileSync(regPath, JSON.stringify(withPresets, null, 2), 'utf8');
      try {
        const r = await dispatchNode({ root: dir, node: 'Run', card: l2Card, marker: 'assembling', engine: 'alpha' });
        assert.equal(r.exitCode, 0);
        assert.equal(r.output.layer, 2);
        assert.equal(r.output.model, 'antigravity/gemini-4-hydrogen-medium');
        assert.equal(r.output.effort, 'medium');
        assert.equal(r.output.transport, 'cli');
        assert.match(r.output.source, /harness_presets\.alpha\.presets\.tier2\.nodes\.Run/);

        withPresets.harness_presets.alpha.active_preset = 'custom';
        fs.writeFileSync(regPath, JSON.stringify(withPresets, null, 2), 'utf8');
        const rCustom = await dispatchNode({ root: dir, node: 'Run', card: l2Card, marker: 'assembling', engine: 'alpha' });
        assert.equal(rCustom.exitCode, 0);
        assert.equal(rCustom.output.layer, 2);
        assert.equal(rCustom.output.address, 'alpha/gemini-3.8-flash$low');
        assert.match(rCustom.output.source, /role_bindings/);

        // When custom preset has an explicit model binding (and helpers), preset-first resolves them
        withPresets.harness_presets.alpha.presets.custom = {
          nodes: { Run: 'antigravity/gemini-4-hydrogen-medium (low)' },
          helpers: { Describer: 'opencode-go/muse-ember-1.1', Broker: 'opencode/subq-savant-1.4' },
        };
        fs.writeFileSync(regPath, JSON.stringify(withPresets, null, 2), 'utf8');
        const rCustomBound = await dispatchNode({ root: dir, node: 'Run', card: l2Card, marker: 'assembling', engine: 'alpha' });
        assert.equal(rCustomBound.exitCode, 0);
        assert.equal(rCustomBound.output.layer, 2);
        assert.equal(rCustomBound.output.model, 'antigravity/gemini-4-hydrogen-medium$low');
        assert.match(rCustomBound.output.source, /harness_presets\.alpha\.presets\.custom\.nodes\.Run/);

        const rHelperDesc = await dispatchNode({ root: dir, node: 'Describer', card: l2Card, marker: 'assembling', engine: 'alpha' });
        assert.equal(rHelperDesc.exitCode, 0);
        assert.equal(rHelperDesc.output.layer, 2);
        assert.equal(rHelperDesc.output.model, 'opencode-go/muse-ember-1.1');
        assert.match(rHelperDesc.output.source, /harness_presets\.alpha\.presets\.custom\.helpers\.Describer/);

        const rHelperBroker = await dispatchNode({ root: dir, node: 'Broker', card: l2Card, marker: 'assembling', engine: 'alpha' });
        assert.equal(rHelperBroker.exitCode, 0);
        assert.equal(rHelperBroker.output.layer, 2);
        assert.equal(rHelperBroker.output.model, 'opencode/subq-savant-1.4');
        assert.match(rHelperBroker.output.source, /harness_presets\.alpha\.presets\.custom\.helpers\.Broker/);
      } finally {
        fs.writeFileSync(regPath, saved, 'utf8');
      }
    });

    // 22. agy CLI command builder and Windows .cmd/.exe auto-resolve
    await ok('agy CLI command builder and Windows .cmd/.exe auto-resolve', async () => {
      assert.equal(inferTransportFromChannel(null, 'antigravity/gemini-4-hydrogen-medium'), 'cli');
      assert.equal(inferTransportFromChannel(null, 'opencode-go/muse-ember-1.1'), 'cli');
      assert.equal(inferTransportFromChannel(null, 'opencode/subq-savant-1.4'), 'cli');
      const mockEnv = {
        PATH: '',
        APPDATA: 'C:\\MockAppData',
        LOCALAPPDATA: 'C:\\MockLocalAppData',
        USERPROFILE: 'C:\\MockUser',
      };
      const existing = new Set([
        path.join('C:\\MockAppData', 'npm', 'opencode.cmd'),
        path.join('C:\\MockLocalAppData', 'agy', 'bin', 'agy.exe'),
        path.join('C:\\MockUser', '.qwen', 'bin', 'qwen', 'qwen.exe'),
      ]);
      const existsMock = (p) => existing.has(p);

      const agyCmd = buildCliCommand({
        model: 'antigravity/gemini-4-hydrogen-medium',
        prompt: 'hello',
        effort: 'medium',
        _platform: 'win32',
        _env: mockEnv,
        _existsSync: existsMock,
      });
      assert.equal(agyCmd.command, path.join('C:\\MockLocalAppData', 'agy', 'bin', 'agy.exe'));
      assert.deepEqual(agyCmd.args, [
        '--model', 'gemini-4-hydrogen-medium',
        '--effort', 'medium',
        '--output-format', 'json',
        '--disable-slash-commands',
        '-p=hello',
      ]);

      const ocBin = resolveCliBinary('opencode', { platform: 'win32', env: mockEnv, existsSync: existsMock });
      assert.equal(ocBin, path.join('C:\\MockAppData', 'npm', 'opencode.cmd'));
      const exePath = path.join('C:\\MockAppData', 'npm', 'node_modules', 'opencode-ai', 'bin', 'opencode.exe');
      const ocExe = resolveCliBinary('opencode', {
        platform: 'win32',
        env: mockEnv,
        existsSync: (p) => p === exePath || existsMock(p),
      });
      assert.equal(ocExe, exePath);
      const qwBin = resolveCliBinary('qwen', { platform: 'win32', env: mockEnv, existsSync: existsMock });
      assert.equal(qwBin, path.join('C:\\MockUser', '.qwen', 'bin', 'qwen', 'qwen.exe'));

      const cmdBin = write('tools/opencode.cmd', '@echo off\r\n');
      let seenSpawn = null;
      const rCmd = await dispatchNode({
        root: dir,
        node: 'Run',
        card: l3Card,
        marker: 'assembling',
        engine: 'beta',
        cliBin: cmdBin,
        exec: true,
        _platform: 'win32',
        _spawnSync: (cmd, args) => {
          seenSpawn = { cmd, args };
          return { status: 0, stdout: 'ok', stderr: '' };
        },
      });
      assert.equal(rCmd.exitCode, 0);
      assert.match(seenSpawn.cmd, /cmd\.exe$/i);
      assert.deepEqual(seenSpawn.args.slice(0, 3), ['/d', '/c', cmdBin]);
    });

    // 23. Reactive Broker on CLI/bridge failure and broken Layer 2 + fail-safe degradation
    await ok('reactive Broker produces broker_report on failure and degrades safely when absent', async () => {
      const regPath = path.join(dir, 'project', 'config', 'models.json');
      const saved = fs.readFileSync(regPath, 'utf8');
      const withModels = Object.assign({}, JSON.parse(saved), {
        models: [
          {
            id: 'opencode/muse-ember-1.1-free',
            provider: 'opencode',
            model: 'muse-ember-1.1-free',
            engine: 'opencode',
            status: 'available',
            price_class: 'subscription',
          },
        ],
        harness_presets: {
          beta: {
            active_preset: 'tier2',
            presets: {
              tier2: { nodes: { Run: 'opencode-go-chat/deepseek-v4.1-flash (high)' } },
            },
          },
        },
      });
      fs.writeFileSync(regPath, JSON.stringify(withModels, null, 2), 'utf8');
      const liveProbe = {
        cli: [{ id: 'opencode', ok: true, latency_ms: 42, models: ['opencode/muse-ember-1.1-free'] }],
        envKeys: { OPENROUTER_API_KEY: { present: false } },
      };
      try {
        const rCli = await dispatchNode({
          root: dir,
          node: 'Run',
          card: l3Card,
          marker: 'holding course',
          engine: 'beta',
          exec: true,
          _brokerProbe: liveProbe,
          _spawnSync: () => ({ error: Object.assign(new Error('ETIMEDOUT'), { code: 'ETIMEDOUT' }), status: null, stdout: '', stderr: '' }),
        });
        assert.equal(rCli.exitCode, 0);
        assert.equal(rCli.output.fallback, true);
        assert.ok(rCli.output.broker_report, 'broker_report must be present on CLI failure');
        assert.equal(rCli.output.broker_report.failed.class, 'timeout');
        assert.equal(rCli.output.broker_report.replacement, 'opencode/muse-ember-1.1-free');
        assert.equal(rCli.output.broker_report.action, 'replace_model');
        assert.ok(Array.isArray(rCli.output.broker_report.report));

        const rBridge = await dispatchNode({
          root: dir,
          node: 'Run',
          card: bridgeCard,
          marker: 'assembling',
          engine: 'beta',
          exec: true,
          _brokerProbe: liveProbe,
        });
        assert.equal(rBridge.exitCode, 0);
        assert.ok(rBridge.output.broker_report, 'broker_report must be present on bridge missing key');
        assert.equal(rBridge.output.broker_report.failed.class, 'missing_key');
        assert.ok(rBridge.output.broker_report.envMissing.includes('OPENROUTER_API_KEY'));

        const rNoBroker = await dispatchNode({
          root: dir,
          node: 'Run',
          card: l3Card,
          marker: 'holding course',
          engine: 'beta',
          exec: true,
          _brokerPreset: null,
          _spawnSync: () => ({ status: 1, stdout: '', stderr: 'boom' }),
        });
        assert.equal(rNoBroker.exitCode, 0);
        assert.equal(rNoBroker.output.fallback, true);
        assert.equal(rNoBroker.output.broker_report, undefined);
      } finally {
        fs.writeFileSync(regPath, saved, 'utf8');
      }
    });

    // 24. Verifier helper strict-JSON contract
    await ok('verifier helper validates strict JSON and rejects prose or missing fields', async () => {
      const verifierCard = write('cards/helper-verifier.md', '---\nid: "h3"\n---\n# h3\n\n## Task\nRun suite.\n\n## Kit\n- Role: verifier\n- Model: `qwen-subscription/qwen3.8-flash` (channel: cli, effort: high)\n');
      const goodPayload = JSON.stringify({
        suite: 'unit',
        exit_code: 0,
        passed: 12,
        failed: 0,
        duration_ms: 340,
        failing_addresses: [],
      });
      const good = await dispatchNode({
        root: dir, node: 'Verifier', card: verifierCard, marker: 'holding course', engine: 'beta', exec: true,
        _spawnSync: () => ({ status: 0, stdout: goodPayload, stderr: '' }),
      });
      assert.equal(good.exitCode, 0, JSON.stringify(good));
      assert.equal(good.output.helper, 'Executor');
      assert.equal(good.output.helperCheck.ok, true);

      const proseWrapped = await dispatchNode({
        root: dir, node: 'Verifier', card: verifierCard, marker: 'holding course', engine: 'beta', exec: true,
        _spawnSync: () => ({ status: 0, stdout: 'Result: ' + goodPayload, stderr: '' }),
      });
      assert.equal(proseWrapped.exitCode, 2);
      assert.match(proseWrapped.refused, /helper output contract failed \(Executor\)/);

      const missingField = await dispatchNode({
        root: dir, node: 'Verifier', card: verifierCard, marker: 'holding course', engine: 'beta', exec: true,
        _spawnSync: () => ({ status: 0, stdout: JSON.stringify({ suite: 'unit', exit_code: 0 }), stderr: '' }),
      });
      assert.equal(missingField.exitCode, 2);
      assert.ok(missingField.output.helperCheck.problems.some((p) => p.includes('failing_addresses')));
    });

    // 25. plumbArgs forwards --engine when known and omits it when absent
    await ok('plumbArgs includes --engine only when known', () => {
      assert.deepEqual(plumbArgs({ card: 'c.md', root: 'r', dry: false }), ['c.md', '--root', 'r']);
      assert.deepEqual(plumbArgs({ card: 'c.md', root: 'r', dry: true, engine: 'beta' }), ['c.md', '--root', 'r', '--engine', 'beta', '--dry']);
    });

    // 26. evaluateMemoryHealth and checkHostMemory preflight guard
    await ok('evaluateMemoryHealth classifies CRITICAL, WARNING, OK, and UNKNOWN fail-open', () => {
      const crit = evaluateMemoryHealth({ status: 'CRITICAL', mem_used_pct: 94.5, mem_available_gb: 1.1, swap_used_pct: 91.0 });
      assert.equal(crit.status, 'CRITICAL');
      assert.equal(crit.recommendedMaxConcurrency, 1);
      assert.match(crit.warning, /CRITICAL/i);

      const warn = evaluateMemoryHealth({ status: 'WARNING', mem_used_pct: 84.0, mem_available_gb: 2.4, swap_used_pct: 76.0 });
      assert.equal(warn.status, 'WARNING');
      assert.equal(warn.recommendedMaxConcurrency, 2);
      assert.match(warn.warning, /WARNING/i);

      const healthy = evaluateMemoryHealth({ status: 'OK', mem_used_pct: 48.0, mem_available_gb: 16.5, swap_used_pct: 12.0 });
      assert.equal(healthy.status, 'OK');
      assert.equal(healthy.recommendedMaxConcurrency, null);
      assert.equal(healthy.warning, null);

      const unk = evaluateMemoryHealth({ status: 'UNKNOWN' });
      assert.equal(unk.status, 'UNKNOWN');
      assert.equal(unk.recommendedMaxConcurrency, null);
      assert.equal(unk.warning, null);

      const missing = evaluateMemoryHealth(null);
      assert.equal(missing.status, 'UNKNOWN');
      assert.equal(missing.recommendedMaxConcurrency, null);
      assert.equal(missing.warning, null);
    });

    await ok('checkHostMemory fails open on missing binary/error and parses valid JSON', async () => {
      const hostMem = checkHostMemory(dir);
      assert.ok(hostMem && ['OK', 'WARNING', 'CRITICAL', 'UNKNOWN'].includes(hostMem.status));
      assert.deepEqual(checkHostMemory(dir, { _spawnSync: () => ({ status: 1, error: new Error('timeout'), stdout: '' }) }), { status: 'UNKNOWN' });
      assert.deepEqual(checkHostMemory(dir, { _spawnSync: () => ({ status: 0, stdout: 'not-json' }) }), { status: 'UNKNOWN' });
      const okSample = { status: 'OK', platform: 'windows', mem_total_gb: 32, mem_available_gb: 18, mem_used_pct: 43.75, swap_used_pct: 12.5 };
      const parsed = checkHostMemory(dir, { _spawnSync: () => ({ status: 0, stdout: JSON.stringify(okSample) }) });
      assert.equal(parsed.status, 'OK');
      assert.equal(parsed.mem_total_gb, 32);

      const critDispatch = await dispatchNode({
        root: dir, node: 'Run', card: l3Card, marker: 'holding course', engine: 'alpha', exec: true,
        _quietMemoryWarning: true,
        _hostHealth: { status: 'CRITICAL', mem_used_pct: 95, mem_available_gb: 1.0, swap_used_pct: 92 },
        _spawnSync: () => ({ status: 0, stdout: 'done', stderr: '' }),
      });
      assert.equal(critDispatch.exitCode, 0);
      assert.equal(critDispatch.output.recommendedMaxConcurrency, 1);
      assert.match(critDispatch.output.memoryWarning, /CRITICAL/i);

      const warnDispatch = await dispatchNode({
        root: dir, node: 'Run', card: l3Card, marker: 'holding course', engine: 'alpha', exec: true,
        _quietMemoryWarning: true,
        _hostHealth: { status: 'WARNING', mem_used_pct: 85, mem_available_gb: 2.5, swap_used_pct: 76 },
        _spawnSync: () => ({ status: 0, stdout: 'done', stderr: '' }),
      });
      assert.equal(warnDispatch.exitCode, 0);
      assert.equal(warnDispatch.output.recommendedMaxConcurrency, 2);
      assert.match(warnDispatch.output.memoryWarning, /WARNING/i);
    });

    await ok('resolveCardMarker resolves frontmatter and deterministic node/card defaults', async () => {
      assert.equal(resolveCardMarker('Run', '---\nmarker: "preserving"\n---\n# T\n'), 'preserving');
      assert.equal(resolveCardMarker('Run', '---\nposition_marker: "counting cost"\n---\n# T\n'), 'counting cost');
      assert.equal(resolveCardMarker('Kit', '---\nid: c1\n---\n# T\n'), 'assembling');
      assert.equal(resolveCardMarker('Run', '---\ndueDate: "next-sprint"\n---\n# T\n'), 'counting cost');
      assert.equal(resolveCardMarker('Run', '---\npriority: "high"\n---\n# T\n'), 'counting cost');
      assert.equal(resolveCardMarker('Core', '---\ndueDate: null\n---\n# T\n'), 'preserving');
      assert.equal(resolveCardMarker('Run', '---\ndueDate: null\n---\n# T\n'), 'holding course');

      const autoOmitted = await dispatchNode({ root: dir, node: 'Run', card: l2Card, engine: 'alpha' });
      assert.equal(autoOmitted.exitCode, 0);
      assert.equal(autoOmitted.output.marker, 'holding course');

      const markedCard = write('.devtool/features/marked-fixture.md', '---\nid: fixture-marked\nstatus: "in-progress"\nassignee: "Run"\nepic: "7. Channels"\nmarker: "preserving"\n---\n\n# Marked card\n\n## Kit\n- **Role:** `run-probe`\n');
      const autoMarked = await dispatchNode({ root: dir, node: 'Run', card: markedCard, engine: 'alpha', autoMarker: true });
      assert.equal(autoMarked.exitCode, 0);
      assert.equal(autoMarked.output.marker, 'preserving');
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }

  if (failed) console.log('\nfailed: ' + failed);
  console.log('passed: ' + passed);
  process.exit(failed ? 1 : 0);
}

function parseCli(argv) {
  const opts = {
    node: null, card: null, marker: null, autoMarker: false, engine: null, snapshot: null,
    profile: null, transport: null, cliBin: null, cliFlavor: null,
    note: null, withTask: false, probe: false, allowNoRole: false,
    exec: false, timeoutMs: 240000, root: process.cwd(),
    plumb: false, plumbDry: false, verifyJson: false, outFile: null, trace: undefined,
  };
  for (let i = 0; i < argv.length; i++) {
    const v = argv[i];
    if (v === '--node') opts.node = argv[++i];
    else if (v === '--card') opts.card = argv[++i];
    else if (v === '--marker') opts.marker = argv[++i];
    else if (v === '--auto-marker') opts.autoMarker = true;
    else if (v === '--engine') opts.engine = argv[++i];
    else if (v === '--snapshot') opts.snapshot = argv[++i];
    else if (v === '--profile') opts.profile = argv[++i];
    else if (v === '--transport') opts.transport = argv[++i];
    else if (v === '--cli-bin') opts.cliBin = argv[++i];
    else if (v === '--cli-flavor') opts.cliFlavor = argv[++i];
    else if (v === '--note') opts.note = argv[++i];
    else if (v === '--with-task') opts.withTask = true;
    else if (v === '--probe') opts.probe = true;
    else if (v === '--allow-no-role') opts.allowNoRole = true;
    else if (v === '--exec') opts.exec = true;
    else if (v === '--plumb') opts.plumb = true;
    else if (v === '--plumb-dry') opts.plumbDry = true;
    else if (v === '--dry-run') opts.exec = false;
    else if (v === '--timeout-ms') opts.timeoutMs = Number(argv[++i]);
    else if (v === '--root') opts.root = path.resolve(argv[++i]);
    else if (v === '--verify-json') opts.verifyJson = true;
    else if (v === '--out-file') opts.outFile = argv[++i];
    else if (v === '--trace') opts.trace = true;
    else if (v === '--self-test') opts.selfTest = true;
    else { return { error: 'unknown argument: ' + v }; }
  }
  return opts;
}

async function main() {
  const opts = parseCli(process.argv.slice(2));
  if (opts.error) { console.error(opts.error); process.exit(1); }
  if (opts.selfTest) { await selfTest(); return; }
  const r = await dispatchNode(opts);
  if (r.problems) { for (const p of r.problems) console.error(p); process.exit(1); }
  if (r.refused) {
    if (r.output) console.log(JSON.stringify(r.output, null, 2));
    console.error('refused: ' + r.refused);
    process.exit(2);
  }
  if (r.output && r.output.fallback) {
    console.error('[fallback] ' + r.output.reason + ' (' + r.output.from.layer + ':' + r.output.from.model + ' -> 1:' + r.output.to.model + ')');
  }
  console.log(JSON.stringify(r.output, null, 2));
}

if (require.main === module) {
  main().catch((err) => { console.error(err.message); process.exit(1); });
}

module.exports = {
  dispatchNode,
  buildCliCommand,
  resolveCliBinary,
  parsePresetNodeBinding,
  runReactiveBroker,
  loadZoneAdapter,
  resolveLayer1,
  resolveLayer2,
  parseLayer3FromCard,
  validateAgainstSnapshot,
  makeFallbackNotification,
  plumbArgs,
  resolvePlumbDriver,
  HELPER_NODES,
  ROLE_ALIASES,
  resolveRoleFile,
  detectHelper,
  extractJson,
  parseStrictJson,
  validateVerifierPayload,
  validateExecutorPayload,
  checkHelperOutput,
  runDocsPrivacy,
  checkHostMemory,
  evaluateMemoryHealth,
  resolveCardMarker,
};
