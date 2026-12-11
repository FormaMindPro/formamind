#!/usr/bin/env node
'use strict';

/**
 * dispatch-node.cjs - unified node dispatcher across layers 1-3 and transports (harness/cli/bridge).
 *
 * Resolution order:
 *   Layer 3: card `## Kit` -> `Model:` unit (explicit address/effort/profile/channel)
 *   Layer 2: `project/config/models.json` (`task_profiles` when profile given, else `role_bindings`)
 *   Layer 1: zone adapter `nodeModels` default (`.agents/forma-adapter.cjs`, `.zcode/forma-adapter.cjs`, `.claude/forma-adapter.cjs`)
 *
 * Automatic fallback:
 *   When Layer 3 or Layer 2 fails or is unavailable (malformed address, missing from snapshot,
 *   unreadable/missing models.json, missing role binding, or cli/bridge transport failure/timeout),
 *   the dispatcher automatically falls back to Layer 1 (zone default, harness transport) and emits
 *   an explicit structured notification: { fallback: true, reason, from, to }.
 *
 * Usage:
 *   node .claude/scripts/dispatch-node.cjs --node <Intent|Spec|Kit|Run|Core> --card <path>
 *        --marker <holding course|counting cost|assembling|preserving>
 *        [--engine <agents|gemini|zcode|claude>] [--snapshot <path>] [--profile <id>]
 *        [--transport <harness|cli|bridge>] [--cli-bin <path>] [--cli-flavor <qwen-code|qwen-preview>]
 *        [--note "..."] [--with-task] [--probe] [--allow-no-role]
 *        [--exec] [--timeout-ms <ms>] [--root <dir>]
 *   node .claude/scripts/dispatch-node.cjs --node Plumb --card <path> [--plumb-dry]
 *        [--root <dir>] [--timeout-ms <ms>]
 *   node .claude/scripts/dispatch-node.cjs --self-test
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
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');

const { MARKERS, NODES, build } = require('./dispatch-prompt.cjs');
const { modelUnit, unitAddress, exactAddress, readSnapshot, spec } = require('./dispatch-address.cjs');
const { loadEnvKeyOptional, loadRegistryProvidersAndRates, callChatCompletions, scrubOutgoing } = require('./external-model-bridge.cjs');
// The route gate (AGENTS.md section 2): installed layout (.claude/scripts -> .forma/rules) first, then the
// protocol source (.forma/protocol/skills/forma/core/rules); the same dual-path rule the other core readers use.
const ROUTE_GUARD = [
  path.resolve(__dirname, '../../.forma/rules/guard-route-transition.cjs'),
  path.resolve(__dirname, '../../../core/rules/guard-route-transition.cjs'),
].find((p) => fs.existsSync(p));
const { checkRunDispatch } = require(ROUTE_GUARD);
// The Run-role gate (AGENTS.md section 2, section 6): the same dual-path rule as the route gate -
// installed layout (.claude/scripts -> .forma/rules) first, then the protocol source.
const RUN_ROLE_GUARD = [
  path.resolve(__dirname, '../../.forma/rules/guard-run-role.cjs'),
  path.resolve(__dirname, '../../../core/rules/guard-run-role.cjs'),
].find((p) => fs.existsSync(p));
const runRoleGuard = RUN_ROLE_GUARD ? require(RUN_ROLE_GUARD) : null;
const checkRunRole = runRoleGuard ? runRoleGuard.checkRunRole : null;
const stripFrontmatter = runRoleGuard ? runRoleGuard.stripFrontmatter : ((md) => String(md || ''));

// The Plumb driver (a measure, not a node): the installed layout (.claude/scripts -> .forma/plumb) first,
// then the protocol source (.forma/protocol/skills/forma/adapters/claude/scripts -> core/plumb).
const PLUMB_DRIVER = [
  path.resolve(__dirname, '../../.forma/plumb/plumb-run.cjs'),
  path.resolve(__dirname, '../../../core/plumb/plumb-run.cjs'),
].find((p) => fs.existsSync(p)) || null;

const REGISTRY_REL = path.join('project', 'config', 'models.json');
const TRANSPORTS = ['harness', 'cli', 'bridge', 'native'];
const EFFORT_LEVELS = ['low', 'medium', 'high', 'max', 'xhigh'];
const HARNESS_LEVELS = ['low', 'high', 'max'];
const CLI_FLAVORS = ['qwen-code', 'qwen-preview'];

// The zones of the engines that dispatch. ENGINE_ZONES is derived per project root from the registry
// rows (`.forma/engines.json`, producers.dispatch), never declared here by hand: dir = row.zone,
// registryKeys = row.dispatch plus the row id, without duplicates.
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
  return zones;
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

function resolveLayer2({ root, adapterInfo, node, profile }) {
  const reg = readRegistry(root);
  if (reg.error) return { error: reg.error };
  const data = reg.data;

  if (profile) {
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

function buildCliCommand({ model, prompt, cliBin, cliFlavor, effort }) {
  const flavorRaw = String(cliFlavor || '').trim();
  const flavor = (flavorRaw || 'qwen-code').toLowerCase();
  if (!CLI_FLAVORS.includes(flavor)) {
    return { refused: 'unknown --cli-flavor "' + flavorRaw + '"; expected one of: ' + CLI_FLAVORS.join(', ') };
  }
  const m = String(model || '').replace(/\$[a-z]+$/i, '');
  const bare = m.includes('/') ? m.split('/').pop() : m;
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
      command: cliBin || 'qwen',
      args,
    };
  }
  if (m.startsWith('opencode/') || m.startsWith('opencode-go')) {
    return {
      command: cliBin || 'opencode',
      args: ['run', '-m', m, '--dangerously-skip-permissions', prompt],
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

/** The read-only Plumb argv: the card and root first, `--dry` only when the model is all that is wanted.
 *  `--write` is never passed - the driver then prints its answer and leaves `## History` alone. */
function plumbArgs({ card, root, dry }) {
  const args = [card, '--root', root];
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
  const args = plumbArgs({ card: cardAbs, root, dry: Boolean(opts.plumbDry) });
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

async function dispatchNode(opts) {
  const root = path.resolve(opts.root || process.cwd());
  const node = opts.node;
  const card = opts.card;
  const marker = opts.marker;
  const engine = opts.engine || 'agents';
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

  const problems = [];
  if (!NODES.includes(node)) problems.push('node "' + node + '" is not one of ' + NODES.join('|'));
  if (!card) problems.push('--card is required');
  if (!MARKERS.includes(marker)) problems.push('marker "' + marker + '" is not one of ' + MARKERS.join('|'));
  if (explicitTransport && !TRANSPORTS.includes(explicitTransport)) {
    problems.push('transport "' + explicitTransport + '" is not one of ' + TRANSPORTS.join('|'));
  }
  if (problems.length) return { exitCode: 1, problems };

  const adapterInfo = loadZoneAdapter(root, engine);
  if (adapterInfo.error) return { exitCode: 2, refused: adapterInfo.error };

  const layer1 = resolveLayer1(adapterInfo, node);
  if (layer1.error) return { exitCode: 2, refused: layer1.error };

  const cardAbs = path.resolve(root, card);
  let cardText;
  try {
    cardText = fs.readFileSync(cardAbs, 'utf8');
  } catch (e) {
    return { exitCode: 2, refused: 'card is unreadable: ' + cardAbs };
  }

  // The route gate: `Run` is dispatched only on a card in execution; a review/done/backlog card is a
  // direct return bypassing Kit and is refused before any prompt or transport work. A probe is a channel
  // check, not execution, and stays outside the gate.
  if (node === 'Run' && !opts.probe) {
    const routeGate = checkRunDispatch(cardText);
    if (!routeGate.allowed) return { exitCode: 2, refused: routeGate.reason };
  }

  // The Run-role gate (AGENTS.md section 2, section 6; guard-run-role.cjs): a Run dispatch
  // needs a --card whose ## Kit names a Role with an existing profile, verified before any
  // prompt or transport work - route-0/route-4 and an explicit --allow-no-role are the only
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
    const built = build({ node, card: cardAbs, marker, note: opts.note, withTask: Boolean(opts.withTask), root });
    if (built.problems) return { exitCode: 1, problems: built.problems };
    if (built.refused) {
      return { exitCode: 2, refused: 'dispatch note/task refused by scrub: ' + built.refused.join('; ') };
    }
    prompt = built.prompt;
  }

  // The resolved role profile rides with the Run prompt (frontmatter stripped), so the doer
  // executes under the named profile even when the card body was not embedded (--with-task).
  if (node === 'Run' && runRole && runRole.rolePath) {
    try {
      const body = stripFrontmatter(fs.readFileSync(runRole.rolePath, 'utf8')).trim();
      if (body && !prompt.includes(body.slice(0, 60))) {
        prompt += '\n\nRole profile (' + runRole.role + '):\n' + body;
      }
    } catch {}
  }

  let selected = null;
  let fallbackInfo = null;

  // Layer 3: card ## Kit -> Model
  const l3 = parseLayer3FromCard(cardText);
  if (l3.error) {
    fallbackInfo = makeFallbackNotification({
      reason: l3.error,
      from: { layer: 3, model: l3.raw || '(invalid)', transport: explicitTransport || 'harness' },
      to: { layer: 1, model: layer1.model, effort: layer1.effort, transport: 'harness', engine: adapterInfo.engine },
    });
    selected = layer1;
  } else if (!l3.absent && l3.address) {
    const snapCheck = validateAgainstSnapshot(l3.address, snapshot);
    if (!snapCheck.ok) {
      fallbackInfo = makeFallbackNotification({
        reason: 'layer 3 snapshot validation failed: ' + snapCheck.error,
        from: { layer: 3, model: l3.address, transport: explicitTransport || l3.transport },
        to: { layer: 1, model: layer1.model, effort: layer1.effort, transport: 'harness', engine: adapterInfo.engine },
      });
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

  // Layer 2: models.json (task_profiles or role_bindings) if Layer 3 was absent
  if (!selected) {
    const profileToUse = explicitProfile || (l3 && !l3.absent ? l3.profile : null);
    const l2 = resolveLayer2({ root, adapterInfo, node, profile: profileToUse });
    if (l2.error) {
      fallbackInfo = makeFallbackNotification({
        reason: 'layer 2 unavailable: ' + l2.error,
        from: { layer: 2, model: profileToUse ? 'profile:' + profileToUse : node.toLowerCase(), transport: explicitTransport || 'harness' },
        to: { layer: 1, model: layer1.model, effort: layer1.effort, transport: 'harness', engine: adapterInfo.engine },
      });
      selected = layer1;
    } else if (l2.absent) {
      selected = layer1;
    } else {
      const snapCheck = validateAgainstSnapshot(l2.address, snapshot);
      if (!snapCheck.ok) {
        fallbackInfo = makeFallbackNotification({
          reason: 'layer 2 snapshot validation failed: ' + snapCheck.error,
          from: { layer: 2, model: l2.address, transport: explicitTransport || l2.transport },
          to: { layer: 1, model: layer1.model, effort: layer1.effort, transport: 'harness', engine: adapterInfo.engine },
        });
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

  // Transport execution / preparation
  let transportResult = null;
  if (selected.transport === 'cli') {
    const cliSpec = buildCliCommand({
      model: selected.model,
      prompt,
      cliBin: opts.cliBin,
      cliFlavor: opts.cliFlavor,
      effort: selected.effort,
    });
    if (cliSpec.refused) {
      return { exitCode: 2, refused: cliSpec.refused };
    }
    if (execMode) {
      const runFn = opts._spawnSync || spawnSync;
      const res = runFn(cliSpec.command, cliSpec.args, {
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
      const enoentRefusal = errCode === 'ENOENT'
        && /[\\\/]/.test(String(cliSpec.command))
        && !fs.existsSync(cliSpec.command);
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
        fallbackInfo = makeFallbackNotification({
          reason: 'bridge key missing in .env: ' + target.envKey,
          from: { layer: selected.layer, model: selected.address, transport: 'bridge' },
          to: { layer: 1, model: layer1.model, effort: layer1.effort, transport: 'harness', engine: adapterInfo.engine },
        });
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
          fallbackInfo = makeFallbackNotification({
            reason: 'bridge call failed: ' + e.message,
            from: { layer: selected.layer, model: selected.address, transport: 'bridge' },
            to: { layer: 1, model: layer1.model, effort: layer1.effort, transport: 'harness', engine: adapterInfo.engine },
          });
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
      spec: spec({ node, card: cardAbs, prompt, address: selected.address }),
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

  const output = {
    engine: adapterInfo.engine,
    zoneDir: adapterInfo.zoneDir,
    node,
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
    // Fixture adapters for .agents, .zcode and .dsh
    write('.agents/forma-adapter.cjs', 'module.exports = { id: "gemini", nodeModels: { Intent: { model: "gemini-4-hydrogen", effort: "medium" }, Run: { model: "gemini-4-hydrogen", effort: "low" } } };\n');
    write('.zcode/forma-adapter.cjs', 'module.exports = { id: "zcode", nodeModels: { Intent: { model: "account:zai-start-plan/GLM-5.3-Flash", effort: "high" }, Run: { model: "opencode-go-chat/deepseek-v4.1-flash", effort: "high" } } };\n');
    write('.dsh/forma-adapter.cjs', 'module.exports = { engine: "deepseek-harness", id: "dsh", nodeModels: { Intent: { model: "opencode-go/deepseek-v4.1-flash", effort: "max" }, Run: { model: "opencode-go/deepseek-v4.1-flash", effort: "high" } } };\n');
    // The role catalog the Run-role gate verifies against: every Run fixture card names this profile.
    write('.claude/agents/run/run-probe.md', '---\nname: run-probe\n---\n# run-probe\nProbe role body.\n');

    // The engine registry the dispatcher derives its zones from: rows with producers.dispatch and their aliases.
    const registryFixture = {
      schema: 'forma-engines@1',
      updated: 'fixture',
      engines: [
        { id: 'claude', zone: '.claude', dormant: false, producers: { dispatch: true }, dispatch: ['claude'] },
        { id: 'gemini', zone: '.agents', dormant: false, producers: { dispatch: true }, dispatch: ['gemini', 'antigravity', 'agents'] },
        { id: 'zcode', zone: '.zcode', dormant: false, producers: { dispatch: true }, dispatch: ['zcode'] },
        { id: 'dsh', zone: '.dsh', dormant: false, producers: { dispatch: true }, dispatch: ['dsh'] },
      ],
    };
    write('.forma/engines.json', JSON.stringify(registryFixture, null, 2));

    // Fixture models.json with Layer 2 role_bindings and task_profiles
    const modelsFixture = {
      role_bindings: {
        engines: {
          agents: { run: { default: { model: 'agents/gemini-3.8-flash', effort: 'low', tier: 'light' } } },
          zcode: { run: { default: { model: 'opencode-go-chat/deepseek-v4.1-flash', effort: 'high', tier: 'standard' } } },
        },
      },
      task_profiles: [
        {
          id: 'code',
          effort: 'high',
          tier: 'standard',
          candidates: { agents: 'agents/gemini-3.8-flash', zcode: 'opencode-go-chat/deepseek-v4.1-flash' },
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
      const r = await dispatchNode({ root: dir, node: 'Run', card: l3Card, marker: 'assembling', engine: 'zcode' });
      assert.equal(r.exitCode, 0);
      assert.equal(r.output.layer, 3);
      assert.equal(r.output.model, 'qwen-subscription/qwen3.8-flash');
      assert.equal(r.output.transport, 'cli');
      assert.equal(r.output.fallback, false);
    });

    // 2. Layer 2 resolution (role_bindings and task_profiles)
    await ok('layer 2 resolves role_bindings when card Model is absent', async () => {
      const r = await dispatchNode({ root: dir, node: 'Run', card: l2Card, marker: 'assembling', engine: 'agents' });
      assert.equal(r.exitCode, 0);
      assert.equal(r.output.layer, 2);
      assert.equal(r.output.address, 'agents/gemini-3.8-flash$low');
      assert.equal(r.output.fallback, false);
    });

    await ok('layer 2 resolves task_profiles when profile is declared in Kit Model', async () => {
      const r = await dispatchNode({ root: dir, node: 'Run', card: l2ProfileCard, marker: 'assembling', engine: 'zcode' });
      assert.equal(r.exitCode, 0);
      assert.equal(r.output.layer, 2);
      assert.equal(r.output.address, 'opencode-go-chat/deepseek-v4.1-flash$high');
      assert.equal(r.output.fallback, false);
    });

    // 3. Layer 1 resolution (Intent has no role_bindings entry -> zone default)
    await ok('layer 1 resolves zone default for Intent without fallback error', async () => {
      const r = await dispatchNode({ root: dir, node: 'Intent', card: l2Card, marker: 'holding course', engine: 'agents' });
      assert.equal(r.exitCode, 0);
      assert.equal(r.output.layer, 1);
      assert.equal(r.output.address, 'gemini-4-hydrogen');
      assert.equal(r.output.effort, 'medium');
      assert.equal(r.output.transport, 'harness');
      assert.equal(r.output.fallback, false);
    });

    // 4. Fallback from Layer 3 malformed address -> Layer 1 with explicit structured notification
    await ok('layer 3 malformed address falls back to layer 1 with structured notification', async () => {
      const r = await dispatchNode({ root: dir, node: 'Run', card: badL3Card, marker: 'assembling', engine: 'agents' });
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
        engine: 'zcode',
        exec: true,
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
        engine: 'agents',
        exec: true,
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
        const r = await dispatchNode({ root: dir, node: 'Run', card: l2Card, marker: 'assembling', engine: 'zcode' });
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

    // 8. Parity between .agents and .zcode
    await ok('parity: .agents and .zcode produce identical structure and fallback behavior', async () => {
      const rAgents = await dispatchNode({ root: dir, node: 'Run', card: l2Card, marker: 'assembling', engine: 'agents' });
      const rZcode = await dispatchNode({ root: dir, node: 'Run', card: l2Card, marker: 'assembling', engine: 'zcode' });
      assert.deepEqual(Object.keys(rAgents.output).sort(), Object.keys(rZcode.output).sort());
      assert.equal(rAgents.output.layer, rZcode.output.layer);
      assert.equal(rAgents.output.transport, rZcode.output.transport);
      assert.equal(rAgents.output.fallback, rZcode.output.fallback);
      assert.equal(rAgents.output.result.spec.name, rZcode.output.result.spec.name);
    });

    // 8b. DSH native transport: the host executes the node, the dispatch returns the payload for
    // `subagent` instead of spawning anything.
    await ok('dsh dispatches natively with provider, model, reasoning effort, prompt and cwd', async () => {
      const r = await dispatchNode({ root: dir, node: 'Run', card: l2Card, marker: 'assembling', engine: 'dsh' });
      assert.equal(r.exitCode, 0);
      assert.equal(r.output.engine, 'dsh');
      assert.equal(r.output.transport, 'native');
      assert.equal(r.output.layer, 1);
      // The fixture registry has no dsh binding: layer 2 is absent and the resolution falls back to
      // the zone table with a structured notification, the way every engine does without a registry.
      assert.equal(r.output.fallback, true);
      assert.equal(r.output.from.layer, 2);
      const spec = r.output.result;
      assert.equal(spec.native, true);
      assert.equal(spec.executed, false);
      assert.equal(spec.provider, 'opencode-go');
      assert.equal(spec.engine, 'dsh');
      assert.equal(spec.model, 'opencode-go/deepseek-v4.1-flash');
      assert.equal(spec.reasoningEffort, 'high');
      assert.equal(spec.cwd, dir);
      assert.match(spec.prompt, /assembling/);
    });

    await ok('dsh refuses a named cli transport instead of silently degrading', async () => {
      const r = await dispatchNode({
        root: dir,
        node: 'Run',
        card: l2Card,
        marker: 'assembling',
        engine: 'dsh',
        transport: 'cli',
      });
      assert.equal(r.exitCode, 1);
      assert.match(r.problems[0], /native transport/);
    });

    // 9. Zone wrapper parity (if wrappers exist in real repo)
    await ok('parity: live .agents and .zcode wrappers invoke the same dispatcher', async () => {
      const realRoot = path.resolve(__dirname, '../..');
      const agentsWrapper = path.join(realRoot, '.agents', 'scripts', 'dispatch-node.cjs');
      const zcodeWrapper = path.join(realRoot, '.zcode', 'scripts', 'dispatch-node.cjs');
      if (fs.existsSync(agentsWrapper) && fs.existsSync(zcodeWrapper)) {
        const ra = spawnSync(process.execPath, [agentsWrapper, '--root', dir, '--node', 'Run', '--card', l2Card, '--marker', 'holding course', '--probe'], { encoding: 'utf8' });
        const rz = spawnSync(process.execPath, [zcodeWrapper, '--root', dir, '--node', 'Run', '--card', l2Card, '--marker', 'holding course', '--probe'], { encoding: 'utf8' });
        assert.equal(ra.status, 0, ra.stderr);
        assert.equal(rz.status, 0, rz.stderr);
        const ja = JSON.parse(ra.stdout);
        const jz = JSON.parse(rz.stdout);
        assert.deepEqual(Object.keys(ja).sort(), Object.keys(jz).sort());
        assert.equal(ja.engine, 'agents');
        assert.equal(jz.engine, 'zcode');
      }
    });
    // 10. CLI command builder for Qwen & OpenCode + stdio ignore + stdout error detection
    await ok('buildCliCommand builds valid Qwen and OpenCode args and detects stdout errors', async () => {
      const qCmd = buildCliCommand({ model: 'qwen-subscription/qwen3.8-flash', prompt: 'hi' });
      assert.equal(qCmd.command, 'qwen');
      assert.ok(qCmd.args.includes('qwen3.8-flash') && !qCmd.args.includes('qwen-subscription/qwen3.8-flash'));
      assert.ok(qCmd.args.includes('--auth-type') && qCmd.args.includes('qwen-subscription'));
      assert.ok(qCmd.args.includes('--approval-mode') && qCmd.args.includes('yolo'));
      assert.ok(!qCmd.args.includes('--permission-mode'));

      const oCmd = buildCliCommand({ model: 'opencode/deepseek-v4.1-flash', prompt: 'hi' });
      assert.equal(oCmd.command, 'opencode');
      assert.deepEqual(oCmd.args.slice(0, 4), ['run', '-m', 'opencode/deepseek-v4.1-flash', '--dangerously-skip-permissions']);

      let seenOpts = null;
      const r = await dispatchNode({
        root: dir,
        node: 'Run',
        card: l3Card,
        marker: 'holding course',
        engine: 'agents',
        exec: true,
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
        engine: 'zcode',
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
        engine: 'zcode',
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
        engine: 'zcode',
        exec: true,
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
        root: dir, node: 'Run', card: noRoleCard, marker: 'assembling', engine: 'agents', exec: true,
        _spawnSync: () => { spawned = true; return { status: 0, stdout: 'x', stderr: '' }; },
      });
      assert.equal(denied.exitCode, 2);
      assert.match(denied.refused, /valid Role in ## Kit/);
      assert.equal(spawned, false, 'no runner is spawned on a role-gate deny');
      const okRun = await dispatchNode({ root: dir, node: 'Run', card: l2Card, marker: 'assembling', engine: 'agents' });
      assert.equal(okRun.exitCode, 0);
      assert.match(okRun.output.result.spec.script, /Probe role body/);
      assert.doesNotMatch(okRun.output.result.spec.script, /name: run-probe/);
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
    node: null, card: null, marker: null, engine: null, snapshot: null,
    profile: null, transport: null, cliBin: null, cliFlavor: null,
    note: null, withTask: false, probe: false, allowNoRole: false,
    exec: false, timeoutMs: 240000, root: process.cwd(),
    plumb: false, plumbDry: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const v = argv[i];
    if (v === '--node') opts.node = argv[++i];
    else if (v === '--card') opts.card = argv[++i];
    else if (v === '--marker') opts.marker = argv[++i];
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
  if (r.refused) { console.error('refused: ' + r.refused); process.exit(2); }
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
  loadZoneAdapter,
  resolveLayer1,
  resolveLayer2,
  parseLayer3FromCard,
  validateAgainstSnapshot,
  makeFallbackNotification,
  plumbArgs,
  resolvePlumbDriver,
};
