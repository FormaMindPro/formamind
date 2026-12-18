#!/usr/bin/env node
'use strict';

/**
 * broker-preset.cjs - audit and repair of engine presets for the resource broker.
 *
 * One subject: whether the active engine preset is whole. The audit resolves the active
 * engine (explicit option, else the engines registry, else the preset table) and its
 * active preset, then checks every binding:
 *   - all five nodes (Intent, Spec, Kit, Run, Core) of the harness preset;
 *   - every service role of the model registry, Plumb included (primary, analogue,
 *     fallback per role);
 *   - the role bindings of the engine as a cross-check (Spec, Kit, Run, Core defaults).
 * A binding resolves when its model is evidenced by the registry model rows, by the
 * price cache, by a provider default, or by a live CLI probe - the evidence source is
 * named per binding. A non-model binding (an adapter file, a card field reference) is
 * reported as `custom`, never as broken.
 *
 * Probes are read-only: `opencode models` and `agy models` when the CLI is present
 * (availability plus latency in ms), and the presence of `.env` key names as booleans.
 * A secret value is never returned, stored or printed (prohibition 15): only the
 * variable name and `present: true|false` travel.
 *
 * Repair never edits silently (prohibition 11). `repairPreset` builds a structured
 * plan - candidates ranked by fitness, then by price class (an active subscription
 * or a free model wins at equal fitness) - and writes nothing unless `apply: true`
 * (CLI `--apply`) is given explicitly; an applied repair records the diff
 * (`from`/`to` per binding) in its report. `repairOnNodeError` only classifies a
 * node failure and returns a live replacement - it never writes the registry.
 *
 * Usage:
 *   node .claude/scripts/broker-preset.cjs --check [--json] [--engine <id>] [--preset <name>] [--no-probe] [--root <dir>] [--registry <file>] [--timeout-ms <n>]
 *   node .claude/scripts/broker-preset.cjs --repair [--apply] [--json] [--engine <id>] [--preset <name>] [--no-probe] [--root <dir>] [--registry <file>]
 *   node .claude/scripts/broker-preset.cjs --probe [--json] [--root <dir>] [--timeout-ms <n>]
 *   node .claude/scripts/broker-preset.cjs --self-test
 *
 * Exit codes:
 *   0 - the audit is complete (preset whole, Plumb whole) / a repair plan was built
 *       or applied / the probes ran / the self-test is green;
 *   2 - the audit found missing or broken bindings, the registry is unreadable, or
 *       the named engine/preset does not exist;
 *   1 - usage error or a red self-test.
 *
 * Module API (for the node dispatcher): auditPreset, probeResources, repairPreset,
 * repairOnNodeError, classifyError. Every function takes one options object and
 * returns a plain report object; none of them throws on a missing registry, CLI or
 * key - the refusal is a field of the report.
 * Code ASCII (prohibition 19); no project traces (prohibition 16).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const NL = String.fromCharCode(10);
const NODES = ['Intent', 'Spec', 'Kit', 'Run', 'Core'];
const SERVICE_CHANNELS = ['primary', 'analogue', 'fallback'];
const DEFAULT_ENV_KEYS = [
  'OPENROUTER_API_KEY',
  'TYPESAFE_API_KEY',
  'SUBQ_API_KEY',
  'DEEPSEEK_API_KEY',
  'OPENCODE_API_KEY',
  'TOKENATOR_API_KEY',
];
const CLI_BINS = [
  { id: 'opencode', bin: 'opencode', args: ['models'] },
  { id: 'agy', bin: 'agy', args: ['models'], aliases: ['antigravity', 'google'] },
];
const ENGINE_ALIASES = {
  claude: ['claude'],
  zcode: ['zcode'],
  gemini: ['gemini', 'agents', 'antigravity'],
  agents: ['agents', 'antigravity', 'gemini'],
  antigravity: ['antigravity', 'agents', 'gemini'],
  dsh: ['dsh'],
  qoder: ['qoder'],
  codex: ['codex'],
};
const DEFAULT_TIMEOUT_MS = 15000;
const USAGE = [
  'Usage:',
  '  node .claude/scripts/broker-preset.cjs --check [--json] [--engine <id>] [--preset <name>] [--no-probe] [--root <dir>] [--registry <file>] [--timeout-ms <n>]',
  '  node .claude/scripts/broker-preset.cjs --repair [--apply] [--json] [--engine <id>] [--preset <name>] [--no-probe] [--root <dir>] [--registry <file>] [--timeout-ms <n>]',
  '  node .claude/scripts/broker-preset.cjs --probe [--json] [--root <dir>] [--timeout-ms <n>]',
  '  node .claude/scripts/broker-preset.cjs --self-test',
  'Exit codes: 0 - preset whole / plan built or applied / probes ran; 2 - missing or broken bindings, unreadable registry, unknown engine or preset; 1 - usage error.',
].join(NL);

// ---- small helpers ----

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function firstLine(text) {
  return String(text === undefined || text === null ? '' : text).trim().split(/\r?\n/)[0] || '';
}

/** Error text that may be printed: capped, one line, credential-looking values redacted. */
function scrubErrorText(text) {
  let out = String(text === undefined || text === null ? '' : text);
  out = out.replace(/([A-Z][A-Z0-9_]*(?:_API_KEY|_TOKEN|_SECRET|_PASSWORD)\s*=)[^\s'"]+/g, '$1<redacted>');
  out = out.replace(/\b(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1<redacted>');
  out = out.replace(/\b(sk-[A-Za-z0-9_-]{8,}|ghp_[A-Za-z0-9]{8,}|xox[bpas]-[A-Za-z0-9-]{8,})/g, '<redacted>');
  out = out.replace(/[\r\n]+/g, ' ').trim();
  return out.length > 240 ? out.slice(0, 240) : out;
}

function readJsonFile(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (error) {
    return { ok: false, error: 'unreadable: ' + file + ' (' + (error && error.code ? error.code : 'read error') + ')' };
  }
  try {
    return { ok: true, data: JSON.parse(text) };
  } catch (error) {
    return { ok: false, error: 'not JSON: ' + file + ' (' + firstLine(error && error.message) + ')' };
  }
}

/** Walk up from a directory; the first ancestor satisfying `accept(dir)` wins. */
function walkUp(startDir, accept) {
  let dir = startDir;
  for (;;) {
    if (accept(dir)) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function rootHasProject(dir) {
  return fs.existsSync(path.join(dir, 'project', 'config', 'models.json'))
    && fs.existsSync(path.join(dir, '.forma', 'engines.json'));
}

function rootHasEither(dir) {
  return fs.existsSync(path.join(dir, 'project', 'config', 'models.json'))
    || fs.existsSync(path.join(dir, '.forma', 'engines.json'));
}

/**
 * The project root: an explicit root wins; then an explicit registry path anchors the
 * search; then walk up from this script and from the cwd (the template copy of this
 * script sits deeper in the tree than the installed one, so a fixed `../..` is wrong).
 */
function resolveRoot(opts) {
  const o = opts || {};
  if (o.root) return path.resolve(o.root);
  if (o.registryPath) {
    const registryDir = path.dirname(path.resolve(o.registryPath));
    const found = walkUp(registryDir, rootHasProject) || walkUp(registryDir, rootHasEither);
    if (found) return found;
  }
  for (const start of [__dirname, process.cwd()]) {
    const found = walkUp(path.resolve(start), rootHasProject) || walkUp(path.resolve(start), rootHasEither);
    if (found) return found;
  }
  return path.resolve(__dirname, '..', '..');
}

function registryFileFor(root, registryPath) {
  if (!registryPath) return path.join(root, 'project', 'config', 'models.json');
  return path.isAbsolute(registryPath) ? registryPath : path.resolve(root, registryPath);
}

function loadEnginesRows(root) {
  const read = readJsonFile(path.join(root, '.forma', 'engines.json'));
  if (!read.ok || !isPlainObject(read.data) || !Array.isArray(read.data.engines)) return [];
  return read.data.engines.filter((row) => row && typeof row.id === 'string');
}

/** `.env` key presence by name only (prohibition 15): the value is read to test emptiness, never kept. */
function envKeyPresence(root, extraNames) {
  const names = new Set(DEFAULT_ENV_KEYS);
  for (const name of extraNames || []) if (name) names.add(String(name));
  const present = new Set();
  const file = path.join(root, '.env');
  if (fs.existsSync(file)) {
    let lines = [];
    try {
      lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    } catch (error) {
      lines = [];
    }
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      const name = line.slice(0, eq).trim();
      if (!name || !names.has(name)) continue;
      const value = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
      if (value.length > 0) present.add(name);
    }
  }
  const out = {};
  for (const name of Array.from(names).sort()) out[name] = { present: present.has(name) };
  return out;
}

function providerEnvKeys(registry) {
  const names = [];
  const providers = isPlainObject(registry) && isPlainObject(registry.api_providers) ? registry.api_providers : {};
  for (const provider of Object.values(providers)) {
    if (provider && typeof provider.env_key === 'string' && provider.env_key) names.push(provider.env_key);
  }
  return names;
}

// ---- live probes ----

function runCliOnce(bin, args, timeoutMs, runner) {
  const started = Date.now();
  if (typeof runner === 'function') {
    let res;
    try {
      res = runner(bin, args.slice(), timeoutMs) || {};
    } catch (error) {
      return { status: null, stdout: '', stderr: '', error: String((error && error.code) || (error && error.message) || 'runner error'), latency_ms: Date.now() - started };
    }
    return {
      status: typeof res.status === 'number' ? res.status : null,
      stdout: String(res.stdout || ''),
      stderr: String(res.stderr || ''),
      error: res.error ? String(res.error) : null,
      latency_ms: typeof res.latency_ms === 'number' ? res.latency_ms : Date.now() - started,
    };
  }
  const attempt = (file, argv) => spawnSync(file, argv, {
    encoding: 'utf8', timeout: timeoutMs, windowsHide: true, shell: false, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let res = attempt(bin, args);
  const code = res && res.error ? res.error.code : null;
  if (process.platform === 'win32' && (code === 'EINVAL' || code === 'ENOENT')) {
    const comspec = path.join(process.env.SystemRoot || process.env.windir || 'C:\\Windows', 'System32', 'cmd.exe');
    if (fs.existsSync(comspec)) {
      const retry = attempt(comspec, ['/d', '/c', bin].concat(args));
      if (!retry.error || retry.error.code !== 'ENOENT') res = retry;
    }
  }
  return {
    status: typeof res.status === 'number' ? res.status : null,
    stdout: String(res.stdout || ''),
    stderr: String(res.stderr || ''),
    error: res.error ? String(res.error.code || res.error.message || 'spawn error') : null,
    latency_ms: Date.now() - started,
  };
}

function parseModelList(stdout) {
  const models = [];
  for (const raw of String(stdout || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || /^fetching\b/i.test(line)) continue;
    const token = line.split(/\s+/)[0];
    if (/^[A-Za-z0-9][A-Za-z0-9._:/-]*$/.test(token)) models.push(token);
  }
  return models;
}

/**
 * Live read-only probes: CLI model lists with latency, and `.env` key presence.
 * `providers` optionally limits the CLIs to probe (`opencode`, `agy`/`antigravity`).
 * Returns unknown-shaped entries instead of throwing when a CLI is absent.
 */
function probeResources(opts) {
  const o = opts || {};
  const root = resolveRoot(o);
  const timeoutMs = typeof o.timeoutMs === 'number' && o.timeoutMs > 0 ? o.timeoutMs : DEFAULT_TIMEOUT_MS;
  const wanted = Array.isArray(o.providers) && o.providers.length
    ? o.providers.map((p) => String(p).toLowerCase())
    : null;
  const registryRead = readJsonFile(registryFileFor(root, o.registryPath));
  const envKeys = envKeyPresence(root, registryRead.ok ? providerEnvKeys(registryRead.data) : []);
  const cli = [];
  for (const spec of CLI_BINS) {
    const aliases = [spec.id].concat(spec.aliases || []);
    if (wanted && !aliases.some((a) => wanted.indexOf(a) >= 0)) continue;
    const res = runCliOnce(spec.bin, spec.args, timeoutMs, o._runCli || o.runner || null);
    const models = res.status === 0 && !res.error ? parseModelList(res.stdout) : [];
    cli.push({
      id: spec.id,
      bin: spec.bin,
      ok: res.status === 0 && !res.error,
      latency_ms: res.latency_ms,
      models,
      modelCount: models.length,
      error: res.error || (res.status === 0 ? null : 'exit ' + res.status + ': ' + scrubErrorText(firstLine(res.stderr || res.stdout))),
    });
  }
  return { root, cli, envKeys };
}

function normalizeProbes(probes) {
  if (!isPlainObject(probes)) return { cli: [], envKeys: {} };
  const cli = Array.isArray(probes.cli) ? probes.cli.map((entry) => ({
    id: entry && entry.id ? String(entry.id) : 'unknown',
    bin: entry && entry.bin ? String(entry.bin) : null,
    ok: Boolean(entry && entry.ok),
    latency_ms: entry && typeof entry.latency_ms === 'number' ? entry.latency_ms : null,
    models: entry && Array.isArray(entry.models) ? entry.models.map(String) : [],
    modelCount: entry && Array.isArray(entry.models) ? entry.models.length : 0,
    error: entry && entry.error ? scrubErrorText(entry.error) : null,
  })) : [];
  const envKeys = {};
  if (isPlainObject(probes.envKeys)) {
    for (const [name, value] of Object.entries(probes.envKeys)) {
      envKeys[name] = { present: value === true || (isPlainObject(value) && value.present === true) };
    }
  }
  return { cli, envKeys };
}

function resolveProbes(opts, root) {
  const o = opts || {};
  if (o.probe === false || o.probe === 'none' || o.noProbe === true) return null;
  if (typeof o.probe === 'function') {
    try {
      return normalizeProbes(o.probe({ root, timeoutMs: o.timeoutMs }) || {});
    } catch (error) {
      return { cli: [], envKeys: envKeyPresence(root, []), probeError: scrubErrorText((error && error.message) || 'probe function error') };
    }
  }
  const injected = isPlainObject(o.probe) ? o.probe : (isPlainObject(o.probes) ? o.probes : null);
  if (injected) return normalizeProbes(injected);
  return normalizeProbes(probeResources({ root, providers: o.providers, timeoutMs: o.timeoutMs, _runCli: o._runCli }));
}

// ---- binding resolution ----

function formKeys(text) {
  const raw = String(text || '').trim();
  if (!raw) return [];
  const forms = new Set();
  const add = (value) => {
    const v = String(value || '').trim().toLowerCase();
    if (v) forms.add(v);
    const dashed = v.replace(/[\s_]+/g, '-');
    if (dashed) forms.add(dashed);
    const spaced = v.replace(/-/g, ' ');
    if (spaced) forms.add(spaced);
  };
  add(raw);
  const bare = raw.includes('/') ? raw.slice(raw.lastIndexOf('/') + 1) : (raw.includes(':') ? raw.slice(raw.lastIndexOf(':') + 1) : raw);
  add(bare);
  return Array.from(forms);
}

function stripEffort(text) {
  let out = String(text || '').trim();
  for (let i = 0; i < 2; i += 1) {
    const next = out.replace(/\s*\([^()]*\)\s*$/, '').trim();
    if (next === out) break;
    out = next;
  }
  return out;
}

function isCustomRef(text) {
  return /\.(?:cjs|js|mjs|yml|yaml|json|md)$/i.test(text) || text.indexOf('##') >= 0 || /\badapter\b/i.test(text);
}

function collectGoCostKeys(root) {
  const read = readJsonFile(path.join(root, '.zcode', '.state', 'go-cost-models.json'));
  if (!read.ok || !isPlainObject(read.data) || !isPlainObject(read.data.models)) return [];
  return Object.keys(read.data.models);
}

/**
 * The evidence index: every model form a binding may name, mapped to its first
 * evidence source (registry row, then price cache, then provider default, then probe).
 */
function buildModelIndex(registry, root, probes) {
  const index = new Map();
  const add = (forms, entry) => {
    for (const form of forms) if (!index.has(form)) index.set(form, entry);
  };
  const models = isPlainObject(registry) && Array.isArray(registry.models) ? registry.models : [];
  for (const row of models) {
    if (!row || typeof row.address !== 'string' || !row.address) continue;
    add(formKeys(row.address), {
      address: row.address,
      source: 'registry',
      engine: row.engine || null,
      price_class: row.price_class || 'unknown',
      status: row.status || 'unknown',
      tier: row.tier || 'unknown',
    });
    add(formKeys(row.address.replace(':', '/')), {
      address: row.address, source: 'registry', engine: row.engine || null,
      price_class: row.price_class || 'unknown', status: row.status || 'unknown', tier: row.tier || 'unknown',
    });
  }
  for (const key of collectGoCostKeys(root)) {
    add(formKeys(key), { address: key, source: 'go-cost', engine: 'opencode', price_class: 'subscription', status: 'available', tier: 'unknown' });
  }
  const providers = isPlainObject(registry) && isPlainObject(registry.api_providers) ? registry.api_providers : {};
  for (const provider of Object.values(providers)) {
    if (!provider || typeof provider.default_model !== 'string' || !provider.default_model) continue;
    const prefixes = Array.isArray(provider.prefixes) && provider.prefixes.length ? provider.prefixes : [(provider.id || '') + ':'];
    for (const prefix of prefixes) {
      add(formKeys(String(prefix) + provider.default_model), {
        address: String(prefix) + provider.default_model, source: 'provider-default',
        engine: provider.id || null, price_class: 'unknown', status: 'unconfirmed', tier: 'unknown',
      });
    }
  }
  if (probes) {
    for (const entry of probes.cli || []) {
      for (const model of entry.models || []) {
        add(formKeys(model), { address: model, source: 'probe:' + entry.id, engine: entry.id, price_class: 'unknown', status: 'available', tier: 'unknown' });
      }
    }
  }
  return index;
}

function resolveBinding(rawBinding, index) {
  const raw = typeof rawBinding === 'string' ? rawBinding.trim() : '';
  if (!raw) return { binding: rawBinding === undefined ? null : rawBinding, status: 'missing', matched: null, evidence: null, alternatives: [] };
  const alternatives = raw.split(/\s+\/\s+/).map((part) => part.trim()).filter(Boolean);
  for (const alt of alternatives) {
    const base = stripEffort(alt);
    for (const form of formKeys(base)) {
      const hit = index.get(form);
      if (hit) {
        return {
          binding: raw, status: 'ok', matched: hit.address, evidence: hit.source,
          price_class: hit.price_class, model_engine: hit.engine, alternatives,
        };
      }
    }
    for (const form of formKeys(alt)) {
      const hit = index.get(form);
      if (hit) {
        return {
          binding: raw, status: 'ok', matched: hit.address, evidence: hit.source,
          price_class: hit.price_class, model_engine: hit.engine, alternatives,
        };
      }
    }
  }
  const custom = alternatives.every((alt) => isCustomRef(stripEffort(alt)));
  const local = alternatives.some((alt) => /\(local\)\s*$/i.test(alt.trim()));
  return { binding: raw, status: custom ? 'custom' : (local ? 'local' : 'not_found'), matched: null, evidence: null, alternatives };
}

function providerForBinding(base, registry) {
  const providers = isPlainObject(registry) && isPlainObject(registry.api_providers) ? registry.api_providers : {};
  const text = String(base || '');
  for (const provider of Object.values(providers)) {
    if (!provider) continue;
    const prefixes = Array.isArray(provider.prefixes) ? provider.prefixes : [];
    if (prefixes.some((p) => text.toLowerCase().startsWith(String(p).toLowerCase()))) {
      return { id: provider.id || null, env_key: provider.env_key || null };
    }
  }
  return null;
}

function resolveEnginePreset(opts, registry, enginesRows) {
  const presetsTable = isPlainObject(registry) && isPlainObject(registry.harness_presets) ? registry.harness_presets : {};
  let engine = opts.engine ? String(opts.engine) : null;
  let engineSource = engine ? 'option' : null;
  if (!engine) {
    for (const row of enginesRows) {
      if (row.dormant) continue;
      if (Object.prototype.hasOwnProperty.call(presetsTable, row.id)) { engine = row.id; engineSource = 'engines-registry'; break; }
    }
  }
  if (!engine) {
    for (const row of enginesRows) if (!row.dormant) { engine = row.id; engineSource = 'engines-registry'; break; }
  }
  if (!engine) {
    const keys = Object.keys(presetsTable);
    if (keys.length) { engine = keys[0]; engineSource = 'preset-table'; }
  }
  const block = engine && isPlainObject(presetsTable[engine]) ? presetsTable[engine] : null;
  let preset = opts.preset ? String(opts.preset) : null;
  let presetSource = preset ? 'option' : null;
  const presets = block && isPlainObject(block.presets) ? block.presets : {};
  if (!preset && block && typeof block.active_preset === 'string' && presets[block.active_preset]) {
    preset = block.active_preset;
    presetSource = 'harness-presets';
  }
  if (!preset && presets.default) { preset = 'default'; presetSource = 'preset-table'; }
  if (!preset && Object.keys(presets).length) { preset = Object.keys(presets)[0]; presetSource = 'preset-table'; }
  return { engine, engineSource, preset, presetSource, block, presets };
}

function roleBindingEntry(registry, engine) {
  const engines = isPlainObject(registry) && isPlainObject(registry.role_bindings) && isPlainObject(registry.role_bindings.engines)
    ? registry.role_bindings.engines
    : {};
  const aliases = ENGINE_ALIASES[String(engine)] || [String(engine)];
  for (const alias of aliases) if (isPlainObject(engines[alias])) return { alias, entry: engines[alias] };
  return { alias: null, entry: null };
}

// ---- candidate ranking for repairs ----

function candidateScore(candidate) {
  let score = 0;
  const reasons = [];
  const byClass = { subscription: 30, metered: 12, external: 4, unknown: 6 };
  score += byClass[candidate.price_class] !== undefined ? byClass[candidate.price_class] : 6;
  reasons.push('price class ' + candidate.price_class);
  if (/free/i.test(candidate.model)) { score += 18; reasons.push('free model name'); }
  if (candidate.source === 'registry') { score += 10; reasons.push('registry row'); }
  if (candidate.source === 'go-cost') { score += 8; reasons.push('price cache'); }
  if (candidate.source && candidate.source.indexOf('probe:') === 0) { score += 8; reasons.push('live probe ' + candidate.source.slice(6)); }
  if (candidate.source === 'role-bindings') { score += 14; reasons.push('engine role option'); }
  if (candidate.sameEngine) { score += 6; reasons.push('same engine channel'); }
  return { model: candidate.model, score, reason: reasons.join(', ') };
}

function buildCandidates(ctx, failedBase) {
  const { registry, root, probes, engine, node } = ctx;
  const index = ctx.index;
  const pool = new Map();
  const failedForms = new Set(formKeys(failedBase || ''));
  const push = (model, meta) => {
    const text = String(model || '').trim();
    if (!text) return;
    if (formKeys(text).some((f) => failedForms.has(f))) return;
    const resolved = resolveBinding(text, index);
    if (resolved.status !== 'ok') return;
    if (!pool.has(resolved.matched)) pool.set(resolved.matched, Object.assign({ model: resolved.matched }, meta || {}));
  };
  const models = Array.isArray(registry && registry.models) ? registry.models : [];
  for (const row of models) {
    if (!row || typeof row.address !== 'string') continue;
    if (row.status && row.status !== 'available') continue;
    push(row.address, { price_class: row.price_class || 'unknown', source: 'registry', sameEngine: row.engine === engine });
  }
  const bindingCtx = roleBindingEntry(registry, engine);
  if (bindingCtx.entry && node) {
    const roleKey = String(node).toLowerCase();
    const roleEntry = isPlainObject(bindingCtx.entry[roleKey]) ? bindingCtx.entry[roleKey] : null;
    const options = roleEntry && Array.isArray(roleEntry.options) ? roleEntry.options : [];
    for (const option of options) {
      if (option && typeof option.model === 'string') {
        push(option.model, { price_class: 'unknown', source: 'role-bindings', sameEngine: true });
      }
    }
  }
  for (const key of collectGoCostKeys(root)) {
    const resolved = resolveBinding(key, index);
    push(resolved.status === 'ok' && resolved.matched ? resolved.matched : 'opencode-go/' + key,
      { price_class: 'subscription', source: 'go-cost', sameEngine: engine === 'opencode' || engine === 'zcode' });
  }
  if (probes) {
    for (const entry of probes.cli || []) {
      for (const model of entry.models || []) push(model, { price_class: 'unknown', source: 'probe:' + entry.id, sameEngine: false });
    }
  }
  return Array.from(pool.values())
    .map(candidateScore)
    .sort((a, b) => (b.score - a.score) || a.model.localeCompare(b.model))
    .slice(0, 3);
}

// ---- audit ----

function auditPreset(opts) {
  const o = opts || {};
  const root = resolveRoot(o);
  const registryPath = registryFileFor(root, o.registryPath);
  const enginesRows = loadEnginesRows(root);
  const read = readJsonFile(registryPath);
  const probes = resolveProbes(o, root);
  const base = {
    root, registryPath, engine: o.engine ? String(o.engine) : null, preset: o.preset ? String(o.preset) : null,
    engineSource: o.engine ? 'option' : null, presetSource: o.preset ? 'option' : null,
    nodes: {}, serviceRoles: [], plumb: null, roleBindings: [], findings: [], recommendations: [],
    probes, verdict: 'incomplete', ok: false,
  };
  if (!read.ok || !isPlainObject(read.data)) {
    if (o.engine) base.engine = String(o.engine);
    base.findings.push({ kind: 'registry_unreadable', severity: 'error', detail: read.error || 'the registry is unreadable: ' + registryPath });
    return base;
  }
  const registry = read.data;
  const resolved = resolveEnginePreset(o, registry, enginesRows);
  base.engine = resolved.engine;
  base.preset = resolved.preset;
  base.engineSource = resolved.engineSource;
  base.presetSource = resolved.presetSource;

  const index = buildModelIndex(registry, root, probes);
  const presetDef = resolved.preset && isPlainObject(resolved.presets[resolved.preset]) ? resolved.presets[resolved.preset] : null;
  const presetNodes = presetDef && isPlainObject(presetDef.nodes) ? presetDef.nodes : null;
  if (!resolved.engine || !resolved.block) {
    base.findings.push({
      kind: 'preset_missing', severity: 'error',
      detail: 'no harness preset for engine "' + (resolved.engine || 'unknown') + '" in the registry',
    });
  } else if (!presetNodes) {
    base.findings.push({
      kind: 'preset_missing', severity: 'error',
      detail: 'preset "' + resolved.preset + '" of engine "' + resolved.engine + '" has no nodes table',
    });
  }

  for (const node of NODES) {
    const raw = presetNodes ? presetNodes[node] : undefined;
    const binding = resolveBinding(raw, index);
    const isCustomPreset = resolved.preset === 'custom';
    const entry = {
      node,
      binding: raw === undefined ? null : raw,
      status: binding.status === 'not_found' && isCustomPreset ? 'custom' : binding.status,
      matched: binding.matched,
      evidence: binding.evidence,
      price_class: binding.price_class || null,
    };
    if (presetNodes && (raw === undefined || raw === null || String(raw).trim() === '')) {
      entry.status = 'missing';
    }
    base.nodes[node] = entry;
    if (entry.status === 'missing') {
      base.findings.push({ kind: 'node_missing', node, severity: 'error', detail: 'node ' + node + ' has no binding in preset "' + resolved.preset + '"' });
    } else if (entry.status === 'not_found') {
      base.findings.push({
        kind: 'binding_not_found', node, severity: 'error',
        detail: 'node ' + node + ' binding "' + entry.binding + '" is not evidenced by the registry, the price cache, a provider default, or a live probe',
      });
    }
  }

  base.roleBindings = [];
  const bindingCtx = roleBindingEntry(registry, resolved.engine);
  if (bindingCtx.entry) {
    for (const roleKey of ['spec', 'kit', 'run', 'core']) {
      const roleEntry = isPlainObject(bindingCtx.entry[roleKey]) ? bindingCtx.entry[roleKey] : null;
      const model = roleEntry && isPlainObject(roleEntry.default) && typeof roleEntry.default.model === 'string' ? roleEntry.default.model : null;
      const binding = resolveBinding(model, index);
      base.roleBindings.push({
        role: roleKey, engine: bindingCtx.alias, binding: model,
        status: binding.status, matched: binding.matched, evidence: binding.evidence,
      });
      if (binding.status === 'not_found') {
        base.findings.push({
          kind: 'role_binding_not_found', node: roleKey, severity: 'warning',
          detail: 'role binding ' + roleKey + ' default "' + model + '" is not evidenced',
        });
      } else if (binding.status === 'missing') {
        base.findings.push({
          kind: 'role_binding_missing', node: roleKey, severity: 'warning',
          detail: 'role binding ' + roleKey + ' has no default model for engine alias "' + bindingCtx.alias + '"',
        });
      }
    }
  }

  const serviceRoles = Array.isArray(registry.service_roles) ? registry.service_roles : [];
  for (const role of serviceRoles) {
    if (!isPlainObject(role) || typeof role.id !== 'string') continue;
    const channels = {};
    let resolvedCount = 0;
    let missingCount = 0;
    for (const channel of SERVICE_CHANNELS) {
      const raw = typeof role[channel] === 'string' ? role[channel] : null;
      const binding = resolveBinding(raw, index);
      let status = binding.status;
      let envKey = null;
      let envPresent = null;
      if (status === 'ok') {
        const provider = providerForBinding(stripEffort(String(raw).split(/\s+\/\s+/)[0]), registry);
        envKey = provider ? provider.env_key : null;
        if (envKey && probes && isPlainObject(probes.envKeys) && probes.envKeys[envKey]) {
          envPresent = probes.envKeys[envKey].present === true;
          if (!envPresent) status = 'missing_key';
        }
        resolvedCount += 1;
      } else if (status === 'local' || status === 'custom') {
        resolvedCount += 1;
      } else if (status === 'missing') {
        missingCount += 1;
      }
      channels[channel] = {
        binding: raw, status, matched: binding.matched, evidence: binding.evidence,
        price_class: binding.price_class || null, env_key: envKey,
        env_present: status === 'ok' ? envPresent : null,
      };
      if (status === 'missing') {
        base.findings.push({
          kind: 'service_channel_missing', role: role.id, severity: 'error',
          detail: 'service role ' + role.id + ' channel ' + channel + ' is empty',
        });
      } else if (status === 'not_found') {
        base.findings.push({
          kind: 'service_channel_not_found', role: role.id, severity: 'error',
          detail: 'service role ' + role.id + ' channel ' + channel + ' binding "' + raw + '" is not evidenced',
        });
      } else if (status === 'missing_key') {
        base.findings.push({
          kind: 'service_channel_missing_key', role: role.id, severity: 'warning',
          detail: 'service role ' + role.id + ' channel ' + channel + ' needs env key ' + envKey + ' by name (absent)',
        });
      }
    }
    const roleStatus = resolvedCount === 0 ? 'broken' : (missingCount > 0 || Object.values(channels).some((c) => c.status === 'missing_key' || c.status === 'not_found') ? 'degraded' : 'ok');
    const entry = { id: role.id, title: role.title || null, purpose: role.purpose || null, status: roleStatus, channels };
    base.serviceRoles.push(entry);
    if (role.id === 'plumb') base.plumb = entry;
  }
  if (!base.plumb && serviceRoles.length) {
    base.findings.push({ kind: 'plumb_missing', severity: 'error', detail: 'service role plumb is not declared in the registry' });
  } else if (!base.plumb) {
    base.findings.push({ kind: 'service_roles_missing', severity: 'error', detail: 'the registry declares no service roles (plumb included)' });
  }

  const ctx = { registry, root, probes, engine: resolved.engine, index };
  for (const node of NODES) {
    const entry = base.nodes[node];
    if (entry && (entry.status === 'missing' || entry.status === 'not_found')) {
      const failedBase = entry.binding === null ? '' : stripEffort(String(entry.binding).split(/\s+\/\s+/)[0]);
      const suggestions = buildCandidates(Object.assign({}, ctx, { node }), failedBase);
      base.recommendations.push({ node, from: entry.binding, suggestions });
    }
  }

  const nodeErrors = base.findings.filter((f) => f.severity === 'error').length;
  const plumbBroken = !base.plumb || base.plumb.status === 'broken';
  base.verdict = nodeErrors === 0 && !plumbBroken ? 'complete' : 'incomplete';
  base.ok = base.verdict === 'complete';
  return base;
}

// ---- repair ----

function repairPreset(opts) {
  const o = opts || {};
  const audit = auditPreset(o);
  const apply = o.apply === true;
  const reportLines = [];
  const plan = [];
  const diff = [];
  reportLines.push('broker-preset repair: engine=' + (audit.engine || 'unknown') + ' preset=' + (audit.preset || 'unknown') + ' apply=' + apply);
  for (const rec of audit.recommendations) {
    const top = rec.suggestions && rec.suggestions[0] ? rec.suggestions[0] : null;
    if (!top) {
      reportLines.push(rec.node + ': no evidenced replacement candidate (' + (rec.from === null ? 'empty binding' : '"' + rec.from + '"') + ')');
      plan.push({ node: rec.node, from: rec.from, to: null, reason: 'no evidenced replacement candidate' });
      continue;
    }
    plan.push({ node: rec.node, from: rec.from, to: top.model, reason: top.reason + ' (score ' + top.score + ')' });
    diff.push({ path: 'harness_presets.' + audit.engine + '.presets.' + audit.preset + '.nodes.' + rec.node, from: rec.from, to: top.model });
    reportLines.push(rec.node + ': "' + rec.from + '" -> "' + top.model + '" (' + top.reason + ')');
  }
  if (audit.plumb && audit.plumb.status === 'broken') {
    reportLines.push('plumb: no channel resolved; repair manually (primary/analogue/fallback all unevidenced)');
  }
  if (!plan.length) reportLines.push('no missing or broken node bindings: nothing to repair');
  const actionable = diff.slice();
  let applied = false;
  let writeError = null;
  if (apply && actionable.length) {
    const read = readJsonFile(audit.registryPath);
    if (!read.ok || !isPlainObject(read.data) || !isPlainObject(read.data.harness_presets) || !isPlainObject(read.data.harness_presets[audit.engine])) {
      writeError = 'cannot apply: the registry or the engine preset block is unreadable at ' + audit.registryPath;
      reportLines.push(writeError);
    } else {
      const doc = read.data;
      const block = doc.harness_presets[audit.engine];
      if (!isPlainObject(block.presets)) block.presets = {};
      if (!isPlainObject(block.presets[audit.preset])) block.presets[audit.preset] = { label: audit.preset, nodes: {} };
      if (!isPlainObject(block.presets[audit.preset].nodes)) block.presets[audit.preset].nodes = {};
      for (const entry of actionable) {
        block.presets[audit.preset].nodes[entry.path.split('.').pop()] = entry.to;
      }
      try {
        fs.writeFileSync(audit.registryPath, JSON.stringify(doc, null, 2) + NL, 'utf8');
        applied = true;
        reportLines.push('applied: ' + actionable.length + ' binding(s) written to ' + audit.registryPath + ' (diff fixed above)');
      } catch (error) {
        writeError = 'apply failed: ' + scrubErrorText((error && error.message) || 'write error');
        reportLines.push(writeError);
      }
    }
  } else if (apply && !actionable.length) {
    reportLines.push('apply requested but the plan has no actionable binding: no file written');
  } else if (actionable.length) {
    reportLines.push('dry run: no file written (explicit apply required)');
  }
  return {
    ok: !writeError && (audit.ok || actionable.length > 0 || plan.length === 0),
    applied,
    engine: audit.engine,
    preset: audit.preset,
    plan,
    diff,
    findings: audit.findings,
    recommendations: audit.recommendations,
    audit,
    report: reportLines,
  };
}

// ---- reactive repair on a node error ----

function classifyError(errorText) {
  const text = String(errorText || '');
  if (/(api[_ ]?key|unauthorized|\b401\b|\b403\b|invalid.{0,20}key|missing.{0,20}key|authentication failed)/i.test(text)) return 'missing_key';
  if (/(\b429\b|rate[_ ]limit|too many requests|quota|throttl)/i.test(text)) return 'rate_limit';
  if (/(timeout|timed out|ETIMEDOUT|deadline exceeded)/i.test(text)) return 'timeout';
  if (/(model.{0,30}(not found|unavailable|unknown)|unknown model|no such model|\b404\b|unavailable)/i.test(text)) return 'model_unavailable';
  return 'cli_error';
}

function repairOnNodeError(opts) {
  const o = opts || {};
  const audit = auditPreset(o);
  const errorRaw = o.error instanceof Error ? (o.error.message || String(o.error)) : String(o.error || '');
  const errorText = scrubErrorText(errorRaw);
  const failureClass = classifyError(errorText);
  const failedModel = o.failedModel ? String(o.failedModel) : null;
  const probes = audit.probes;
  const envKeys = probes && isPlainObject(probes.envKeys) ? probes.envKeys : envKeyPresence(audit.root, providerEnvKeys(audit && readJsonFile(audit.registryPath).data));
  const envMissing = [];
  const addMissing = (name) => {
    if (name && envKeys[name] && envKeys[name].present !== true && envMissing.indexOf(name) < 0) envMissing.push(name);
  };
  const read = readJsonFile(audit.registryPath);
  const registry = read.ok && isPlainObject(read.data) ? read.data : {};
  if (failedModel) {
    const provider = providerForBinding(stripEffort(failedModel.split(/\s+\/\s+/)[0]), registry);
    if (provider && provider.env_key) addMissing(provider.env_key);
  }
  for (const match of errorText.matchAll(/\b([A-Z][A-Z0-9_]{2,})_(API_KEY|TOKEN)\b/g)) addMissing(match[0]);

  const index = buildModelIndex(registry, audit.root, probes);
  let replacement = null;
  let replacementReason = null;
  const roleId = o.role ? String(o.role) : null;
  if (roleId) {
    const role = (audit.serviceRoles || []).find((r) => r.id === roleId);
    if (role) {
      for (const channel of ['analogue', 'fallback', 'primary']) {
        const entry = role.channels[channel];
        if (entry && entry.status === 'ok' && entry.matched && entry.matched !== failedModel) {
          replacement = entry.matched;
          replacementReason = 'service role ' + roleId + ' ' + channel + ' channel';
          break;
        }
      }
    }
  }
  if (!replacement) {
    const ctx = { registry, root: audit.root, probes, engine: audit.engine, node: o.node || null, index };
    const candidates = buildCandidates(ctx, failedModel || (o.node && audit.nodes[o.node] ? audit.nodes[o.node].binding : ''));
    if (candidates.length) {
      replacement = candidates[0].model;
      replacementReason = candidates[0].reason + ' (score ' + candidates[0].score + ')';
    }
  }
  const action = replacement ? 'replace_model' : (failureClass === 'timeout' || failureClass === 'rate_limit' ? 'retry_later' : 'stop');
  const report = [
    'classification: ' + failureClass,
    'failed: ' + (failedModel || 'unknown') + ' (' + (errorText || 'no error text') + ')',
    envMissing.length ? 'env keys missing by name: ' + envMissing.join(', ') : 'env keys: none missing by name',
    replacement ? 'replacement: ' + replacement + ' (' + replacementReason + ')' : 'replacement: none evidenced',
    'action: ' + action + ' (the registry was not written)',
  ];
  return {
    ok: Boolean(replacement),
    action,
    failed: { model: failedModel, error: errorText || null, class: failureClass },
    replacement,
    envMissing,
    report,
    audit,
  };
}

// ---- self-test ----

function tempBaseDir() {
  const env = process.env.FORMA_TEST_TMP;
  try {
    if (env && fs.statSync(env).isDirectory()) return env;
  } catch (error) {
    // fall through to the OS temp base
  }
  return os.tmpdir();
}

function selftest() {
  const dir = fs.mkdtempSync(path.join(tempBaseDir(), 'broker-preset-'));
  const secretMarker = 'synth-secret-value-never-leak';
  let passed = 0;
  const failures = [];
  const ok = (name, cond, detail) => {
    if (cond) {
      passed += 1;
      console.log('ok   ' + name);
      return;
    }
    failures.push(name);
    console.log('FAIL ' + name + (detail ? ' -- ' + detail : ''));
  };
  const write = (file, body) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, body, 'utf8');
  };
  try {
    const root = path.join(dir, 'proj');
    const registryFile = path.join(root, 'project', 'config', 'models.json');
    const fixtureRegistry = {
      registry: { name: 'models', version: 1 },
      engines: [{ id: 'fixture', status: 'active' }],
      models: [
        { address: 'opencode-go-chat/deepseek-v4.1-flash', engine: 'opencode', price_class: 'subscription', status: 'available', tier: 'standard' },
        { address: 'qwen-subscription/qwen3.8-flash', engine: 'qwen', price_class: 'subscription', status: 'available', tier: 'standard' },
        { address: 'typesafe:jev-latest', engine: 'typesafe', price_class: 'external', status: 'available', tier: 'light' },
        { address: 'subq:subq-snap-1.3', engine: 'subq', price_class: 'external', status: 'available', tier: 'light' },
        { address: 'openrouter:deepseek/deepseek-v4-flash', engine: 'openrouter', price_class: 'external', status: 'available', tier: 'standard' },
      ],
      api_providers: {
        typesafe: { id: 'typesafe', env_key: 'TYPESAFE_API_KEY', prefixes: ['typesafe:'] },
        openrouter: { id: 'openrouter', env_key: 'OPENROUTER_API_KEY', prefixes: ['openrouter:'] },
        opencode: { id: 'opencode', env_key: 'OPENCODE_API_KEY', prefixes: ['opencode:', 'opencode/'] },
      },
      harness_presets: {
        fixture: {
          active_preset: 'tier2',
          presets: {
            tier2: {
              label: 'fixture preset',
              nodes: {
                Intent: 'opencode-go-chat/deepseek-v4.1-flash (high)',
                Spec: 'missing/model-x',
                Kit: 'qwen-subscription/qwen3.8-flash',
                Run: '',
                Core: 'missing/model-y',
              },
            },
          },
        },
      },
      service_roles: [
        {
          id: 'plumb', title: 'Plumb (fixture)',
          primary: 'typesafe:jev-latest', analogue: 'subq:subq-snap-1.3', fallback: 'qwen-subscription/qwen3.8-flash',
          purpose: 'fixture role-fit scoring',
        },
        {
          id: 'local-helper', title: 'Local helper (fixture)',
          primary: 'fixture-local-alias (local)', analogue: 'qwen-subscription/qwen3.8-flash', fallback: 'qwen-subscription/qwen3.8-flash',
          purpose: 'fixture zone-local alias channel',
        },
      ],
      role_bindings: {
        policy: 'fixture',
        engines: {
          fixture: {
            spec: { default: { model: 'missing/model-x' }, options: [{ model: 'qwen-subscription/qwen3.8-flash' }] },
          },
        },
      },
    };
    write(registryFile, JSON.stringify(fixtureRegistry, null, 2) + NL);
    write(path.join(root, '.forma', 'engines.json'), JSON.stringify({ engines: [{ id: 'fixture', zone: '.fixture', dormant: false }] }, null, 2));
    write(path.join(root, '.env'), 'OPENROUTER_API_KEY=' + secretMarker + '\nDEEPSEEK_API_KEY=\n');
    write(path.join(root, '.zcode', '.state', 'go-cost-models.json'), JSON.stringify({ fetchedAt: 'fixture', models: { 'deepseek-v4.1-flash': { input: 1 } } }));

    const before = fs.readFileSync(registryFile, 'utf8');

    // audit: broken fixture preset is reported, secrets never leak
    const audit = auditPreset({ root, engine: 'fixture', probe: false });
    ok('audit: engine and preset resolved from the fixture',
      audit.engine === 'fixture' && audit.preset === 'tier2' && audit.verdict === 'incomplete',
      JSON.stringify({ engine: audit.engine, preset: audit.preset, verdict: audit.verdict }));
    ok('audit: all five nodes reported with status',
      NODES.every((n) => audit.nodes[n] && typeof audit.nodes[n].status === 'string'),
      JSON.stringify(Object.keys(audit.nodes || {})));
    ok('audit: Intent ok, Spec broken, Run missing',
      audit.nodes.Intent.status === 'ok' && audit.nodes.Spec.status === 'not_found' && audit.nodes.Run.status === 'missing',
      JSON.stringify({ Intent: audit.nodes.Intent.status, Spec: audit.nodes.Spec.status, Run: audit.nodes.Run.status }));
    ok('audit: plumb reported with three channels',
      Boolean(audit.plumb) && audit.plumb.id === 'plumb'
      && audit.plumb.channels.primary.status === 'ok' && audit.plumb.channels.analogue.status === 'ok' && audit.plumb.channels.fallback.status === 'ok',
      JSON.stringify(audit.plumb && audit.plumb.channels));
    ok('audit: no secret value in the report', JSON.stringify(audit).indexOf(secretMarker) < 0);
    const localRole = (audit.serviceRoles || []).find((r) => r.id === 'local-helper');
    ok('audit: a zone-local alias channel is not a broken binding',
      Boolean(localRole) && localRole.channels.primary.status === 'local' && localRole.status !== 'broken'
      && !audit.findings.some((f) => f.role === 'local-helper' && f.severity === 'error'),
      JSON.stringify(localRole));

    // probes: injected runner, env booleans only
    const probes = probeResources({
      root,
      _runCli: (bin) => (bin === 'opencode'
        ? { status: 0, stdout: 'opencode/foo-free\nopencode/bar\n', stderr: '', latency_ms: 7 }
        : { status: null, stdout: '', stderr: '', error: 'ENOENT', latency_ms: 3 }),
    });
    const oc = probes.cli.find((c) => c.id === 'opencode');
    const agy = probes.cli.find((c) => c.id === 'agy');
    ok('probe: opencode ok with latency and models',
      Boolean(oc) && oc.ok === true && oc.latency_ms === 7 && oc.modelCount === 2, JSON.stringify(oc));
    ok('probe: absent agy is a named unknown, not a throw',
      Boolean(agy) && agy.ok === false && agy.error === 'ENOENT', JSON.stringify(agy));
    ok('probe: env keys by name and boolean only',
      probes.envKeys.OPENROUTER_API_KEY.present === true && probes.envKeys.TYPESAFE_API_KEY.present === false
      && JSON.stringify(probes).indexOf(secretMarker) < 0,
      JSON.stringify(probes.envKeys));

    // repair: dry run writes nothing, explicit apply writes with a recorded diff
    const dry = repairPreset({ root, engine: 'fixture', probe: false });
    const specPatch = dry.plan.find((p) => p.node === 'Spec');
    ok('repair dry-run: a plan patch for Spec is proposed',
      Boolean(specPatch) && typeof specPatch.to === 'string' && specPatch.to.length > 0 && specPatch.to !== specPatch.from,
      JSON.stringify(dry.plan));
    ok('repair dry-run: no file written, applied false, diff recorded',
      dry.applied === false && dry.diff.length >= 3 && fs.readFileSync(registryFile, 'utf8') === before,
      'applied=' + dry.applied + ' diff=' + dry.diff.length);
    const applied = repairPreset({ root, engine: 'fixture', probe: false, apply: true });
    const afterApply = fs.readFileSync(registryFile, 'utf8');
    ok('repair apply: explicit write with diff fixed in the report',
      applied.applied === true && applied.diff.length >= 3 && afterApply !== before && JSON.stringify(applied.report).indexOf('->') >= 0,
      JSON.stringify({ applied: applied.applied, diff: applied.diff.length }));
    const reaudit = auditPreset({ root, engine: 'fixture', probe: false });
    ok('repair apply: re-audit is complete after the repair',
      reaudit.verdict === 'complete' && reaudit.ok === true,
      JSON.stringify(reaudit.findings));

    // reactive repair: classification, replacement, no registry write
    const fileNow = fs.readFileSync(registryFile, 'utf8');
    const reactive = repairOnNodeError({
      root, engine: 'fixture', node: 'Spec', failedModel: 'typesafe:jev-latest',
      error: 'Error: 401 invalid api key', probe: probes,
    });
    ok('reactive: missing_key classified, named env key reported',
      reactive.failed.class === 'missing_key' && reactive.envMissing.indexOf('TYPESAFE_API_KEY') >= 0,
      JSON.stringify({ cls: reactive.failed.class, envMissing: reactive.envMissing }));
    ok('reactive: a live replacement other than the failed model',
      reactive.ok === true && reactive.action === 'replace_model' && reactive.replacement && reactive.replacement !== 'typesafe:jev-latest',
      JSON.stringify(reactive.replacement));
    ok('reactive: no registry write, no secret in the report',
      fs.readFileSync(registryFile, 'utf8') === fileNow && JSON.stringify(reactive).indexOf(secretMarker) < 0);
    const timeout = repairOnNodeError({ root, engine: 'fixture', failedModel: 'opencode-go-chat/deepseek-v4.1-flash', error: 'request timeout after 30s', probe: probes });
    ok('reactive: timeout classified', timeout.failed.class === 'timeout', timeout.failed.class);
    ok('classify: bare rate limit', classifyError('HTTP 429 too many') === 'rate_limit');
    ok('classify: unknown model', classifyError('model not found xyz') === 'model_unavailable');

    // CLI: --check --json exits 2 on the repaired fixture? No: complete now, so 0 with JSON.
    const cli = (args) => spawnSync(process.execPath, [__filename].concat(args), {
      encoding: 'utf8', cwd: root, timeout: 60000, windowsHide: true,
    });
    let run = cli(['--check', '--json', '--root', root, '--engine', 'fixture', '--no-probe']);
    let parsed = null;
    try { parsed = JSON.parse(run.stdout); } catch (error) { parsed = null; }
    ok('cli --check --json: exit 0, JSON with five nodes and plumb, no secret',
      run.status === 0 && Boolean(parsed) && Boolean(parsed.plumb)
      && NODES.every((n) => parsed.nodes && parsed.nodes[n])
      && run.stdout.indexOf(secretMarker) < 0,
      'status ' + run.status + ' ' + firstLine(run.stderr));
    const fileBeforeCliRepair = fs.readFileSync(registryFile, 'utf8');
    run = cli(['--repair', '--json', '--root', root, '--engine', 'fixture', '--no-probe']);
    ok('cli --repair (dry): exit 0 and no file written',
      run.status === 0 && fs.readFileSync(registryFile, 'utf8') === fileBeforeCliRepair,
      'status ' + run.status);
    run = cli(['--bogus-flag']);
    ok('cli: unknown argument is a usage error (1)', run.status === 1, 'status ' + run.status);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  console.log(failures.length ? 'self-test: red (' + passed + ' passed, ' + failures.length + ' failed)' : 'self-test: green (' + passed + ' checks)');
  return { ok: failures.length === 0, passed, failed: failures.length, failures };
}

// ---- CLI ----

function usageError(message) {
  const error = new Error(message);
  error.usage = true;
  return error;
}

function parseArgs(argv) {
  const opts = {
    mode: null, json: false, apply: false, dryRun: false, noProbe: false,
    engine: null, preset: null, root: null, registry: null, timeoutMs: null, selfTest: false, help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const value = () => {
      const next = argv[i + 1];
      if (next === undefined || String(next).startsWith('--')) throw usageError(arg + ' needs a value');
      i += 1;
      return next;
    };
    if (arg === '--check') opts.mode = 'check';
    else if (arg === '--repair') opts.mode = 'repair';
    else if (arg === '--probe') opts.mode = 'probe';
    else if (arg === '--json') opts.json = true;
    else if (arg === '--apply') opts.apply = true;
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--no-probe') opts.noProbe = true;
    else if (arg === '--engine') opts.engine = value();
    else if (arg === '--preset') opts.preset = value();
    else if (arg === '--root') opts.root = value();
    else if (arg === '--registry') opts.registry = value();
    else if (arg === '--timeout-ms') {
      const raw = value();
      const num = Number(raw);
      if (!Number.isFinite(num) || num <= 0) throw usageError('--timeout-ms needs a positive number');
      opts.timeoutMs = Math.floor(num);
    } else if (arg === '--self-test' || arg === '--selftest') opts.selfTest = true;
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else throw usageError('unknown argument: ' + arg);
  }
  return opts;
}

function printAuditHuman(report) {
  console.log('broker-preset: engine=' + (report.engine || 'unknown') + ' preset=' + (report.preset || 'unknown') + ' verdict=' + report.verdict);
  for (const node of NODES) {
    const entry = report.nodes[node] || {};
    const bits = [entry.status || 'unknown'];
    if (entry.matched) bits.push(entry.matched);
    else if (entry.binding) bits.push('"' + entry.binding + '"');
    if (entry.evidence) bits.push('[' + entry.evidence + ']');
    console.log('  ' + node + ': ' + bits.join(' '));
  }
  if (report.plumb) {
    for (const channel of SERVICE_CHANNELS) {
      const entry = report.plumb.channels[channel] || {};
      const bits = [entry.status || 'unknown'];
      if (entry.matched) bits.push(entry.matched);
      else if (entry.binding) bits.push('"' + entry.binding + '"');
      if (entry.evidence) bits.push('[' + entry.evidence + ']');
      if (entry.env_key) bits.push(entry.env_present === null || entry.env_present === undefined ? '' : (entry.env_present ? 'key present' : 'key ' + entry.env_key + ' absent'));
      console.log('  Plumb.' + channel + ': ' + bits.filter(Boolean).join(' '));
    }
  } else {
    console.log('  Plumb: missing');
  }
  for (const finding of report.findings || []) {
    console.log('  finding [' + finding.severity + '] ' + finding.kind + ': ' + finding.detail);
  }
  for (const rec of report.recommendations || []) {
    const top = rec.suggestions && rec.suggestions[0];
    console.log('  recommend ' + rec.node + ': ' + (top ? top.model + ' (' + top.reason + ')' : 'no evidenced candidate'));
  }
  if (report.probes) {
    const probeBits = (report.probes.cli || []).map((c) => c.id + '=' + (c.ok ? 'ok' : 'absent') + (c.latency_ms !== null && c.latency_ms !== undefined ? ' ' + c.latency_ms + 'ms' : '') + (c.ok ? ' ' + c.modelCount + ' models' : ''));
    console.log('  probes: ' + (probeBits.join('; ') || 'none'));
    const envBits = Object.entries(report.probes.envKeys || {}).map(([name, v]) => name + '=' + (v.present ? 'present' : 'absent'));
    if (envBits.length) console.log('  env keys (names only): ' + envBits.join(', '));
  } else {
    console.log('  probes: skipped');
  }
}

function main(argv) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (error) {
    process.stderr.write('broker-preset: ' + error.message + NL + USAGE + NL);
    return 1;
  }
  if (opts.help) {
    process.stdout.write(USAGE + NL);
    return 0;
  }
  if (opts.selfTest) return selftest().ok ? 0 : 1;
  if (!opts.mode) {
    process.stderr.write('broker-preset: a mode is required (--check, --repair, --probe or --self-test)' + NL + USAGE + NL);
    return 1;
  }
  const baseOpts = {};
  if (opts.root) baseOpts.root = opts.root;
  if (opts.engine) baseOpts.engine = opts.engine;
  if (opts.preset) baseOpts.preset = opts.preset;
  if (opts.registry) baseOpts.registryPath = opts.registry;
  if (opts.timeoutMs !== null) baseOpts.timeoutMs = opts.timeoutMs;
  if (opts.noProbe) baseOpts.probe = false;

  if (opts.mode === 'check') {
    const report = auditPreset(baseOpts);
    if (opts.json) console.log(JSON.stringify(report, null, 2));
    else printAuditHuman(report);
    return report.ok ? 0 : 2;
  }
  if (opts.mode === 'repair') {
    if (opts.dryRun && opts.apply) {
      process.stderr.write('broker-preset: --dry-run and --apply are contradictory' + NL + USAGE + NL);
      return 1;
    }
    const result = repairPreset(Object.assign({}, baseOpts, { apply: opts.apply === true && !opts.dryRun }));
    if (opts.json) {
      console.log(JSON.stringify({
        ok: result.ok, applied: result.applied, engine: result.engine, preset: result.preset,
        plan: result.plan, diff: result.diff, findings: result.findings, report: result.report,
      }, null, 2));
    } else {
      for (const line of result.report) console.log(line);
      console.log('broker-preset repair: engine=' + (result.engine || 'unknown') + ' preset=' + (result.preset || 'unknown') + ' applied=' + result.applied);
    }
    return result.ok ? 0 : 2;
  }
  if (opts.mode === 'probe') {
    const probes = probeResources(baseOpts);
    if (opts.json) {
      console.log(JSON.stringify(probes, null, 2));
    } else {
      for (const entry of probes.cli) {
        console.log(entry.id + ': ' + (entry.ok ? 'ok ' + entry.latency_ms + 'ms ' + entry.modelCount + ' models' : 'absent (' + (entry.error || 'unknown') + ')'));
      }
      console.log('env keys (names only): ' + Object.entries(probes.envKeys).map(([name, v]) => name + '=' + (v.present ? 'present' : 'absent')).join(', '));
    }
    return 0;
  }
  process.stderr.write('broker-preset: unknown mode' + NL + USAGE + NL);
  return 1;
}

module.exports = {
  auditPreset,
  probeResources,
  repairPreset,
  repairOnNodeError,
  classifyError,
  selftest,
  NODES,
  DEFAULT_ENV_KEYS,
};

if (require.main === module) process.exit(main(process.argv.slice(2)));
