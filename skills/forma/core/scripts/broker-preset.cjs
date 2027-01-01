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
 *   node .forma/scripts/broker-preset.cjs --check [--json] [--engine <id>] [--preset <name>] [--live-probe] [--no-probe] [--root <dir>] [--registry <file>] [--timeout-ms <n>]
 *   node .forma/scripts/broker-preset.cjs --repair [--apply] [--json] [--engine <id>] [--preset <name>] [--no-probe] [--root <dir>] [--registry <file>]
 *   node .forma/scripts/broker-preset.cjs --resolve --engine <id> --node <Intent|Spec|Kit|Run|Core> [--profile <id>] [--kind <text|code|image>] [--tier <light|standard|heavy>] [--json] [--root <dir>] [--registry <file>]
 *   node .forma/scripts/broker-preset.cjs --set-preset <default|tier2|tier3|custom> --engine <id> [--apply] [--json] [--root <dir>] [--registry <file>]
 *   node .forma/scripts/broker-preset.cjs --probe [--json] [--root <dir>] [--timeout-ms <n>]
 *   node .forma/scripts/broker-preset.cjs --self-test
 *
 * Exit codes:
 *   0 - the audit is complete (preset whole, Plumb whole) / a repair plan was built
 *       or applied / the probes ran / --resolve succeeded / the self-test is green;
 *   2 - the audit found missing or broken bindings, the registry is unreadable, or
 *       the named engine/preset does not exist;
 *   1 - usage error or a red self-test.
 *
 * Module API (for the node dispatcher): auditPreset, probeResources, repairPreset,
 * repairOnNodeError, classifyError, resolveOptimalModel. Every function takes one options
 * object and returns a plain report object; none of them throws on a missing registry,
 * CLI or key - the refusal is a field of the report.
 * Code ASCII (prohibition 19); no project traces (prohibition 16).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const NL = String.fromCharCode(10);
const NODES = ['Intent', 'Spec', 'Kit', 'Run', 'Core'];
const HELPER_NODES = ['Broker', 'Archivist', 'Describer', 'Plumb', 'Executor'];
const HELPER_ALIASES = {
  'asset-describer': 'Describer',
  verifier: 'Executor',
  extractor: 'Executor',
  'test-executor': 'Executor',
};
const PURE_IMAGE_GEN_RE = /\b(imagen|flux|magnific|midjourney|recraft|ideogram|seedream|img-only)\b/i;
const MULTIMODAL_TEXT_RE = /\b(multimodal|text|code|caption|muse-ember|gemini|gpt|claude|qwen)\b/i;

function isMultimodalTextCapable(modelObj, isExplicitPresetBinding) {
  if (!modelObj) return false;
  const addr = String(modelObj.address || modelObj.matched || '');
  const strengths = String(modelObj.strengths || '');
  const desc = String(modelObj.description || '');
  if (PURE_IMAGE_GEN_RE.test(addr) && !/\b(multimodal|text|code)\b/i.test(strengths)) {
    return false;
  }
  if (isExplicitPresetBinding) return true;
  return MULTIMODAL_TEXT_RE.test(addr) || MULTIMODAL_TEXT_RE.test(strengths) || MULTIMODAL_TEXT_RE.test(desc);
}
const SERVICE_CHANNELS = ['primary', 'analogue', 'fallback'];
const DEFAULT_ENV_KEYS = [
  'OPENROUTER_API_KEY',
  'TYPESAFE_API_KEY',
  'SUBQ_API_KEY',
  'DEEPSEEK_API_KEY',
  'OPENCODE_API_KEY',
  'OPENCODE_GO_API_KEY',
  'TOKENATOR_API_KEY',
  'JEV_API_KEY',
];
const CLI_BINS = [
  { id: 'opencode', bin: 'opencode', args: ['models'] },
  { id: 'agy', bin: 'agy', args: ['models'], aliases: ['antigravity', 'google'] },
];
const TIER_RANK = { light: 1, standard: 2, heavy: 3, pro: 3 };
const PRICE_CLASS_RANK = { subscription: 4, free: 3, metered: 2, external: 1, unknown: 0 };
const ENGINE_ALIASES = {
  gemini: ['gemini', 'agents', 'antigravity'],
  agents: ['agents', 'antigravity', 'gemini'],
  antigravity: ['antigravity', 'agents', 'gemini'],
};
const DEFAULT_TIMEOUT_MS = 15000;
const DEFAULT_BROKER_INDEX_TTL_HOURS = 12;
const USAGE = [
  'Usage:',
  '  node .forma/scripts/broker-preset.cjs --check [--json] [--engine <id>] [--preset <name>] [--live-probe] [--no-probe] [--root <dir>] [--registry <file>] [--timeout-ms <n>]',
  '  node .forma/scripts/broker-preset.cjs --repair [--apply] [--json] [--engine <id>] [--preset <name>] [--no-probe] [--root <dir>] [--registry <file>] [--timeout-ms <n>]',
  '  node .forma/scripts/broker-preset.cjs --resolve --engine <id> --node <Intent|Spec|Kit|Run|Core> [--profile <id>] [--kind <text|code|image>] [--tier <light|standard|heavy>] [--json] [--root <dir>] [--registry <file>]',
  '  node .forma/scripts/broker-preset.cjs --set-preset <default|tier2|tier3|custom> --engine <id> [--apply] [--json] [--root <dir>] [--registry <file>]',
  '  node .forma/scripts/broker-preset.cjs --probe [--json] [--root <dir>] [--timeout-ms <n>]',
  '  node .forma/scripts/broker-preset.cjs --self-test',
  'Exit codes: 0 - preset whole / plan built or applied / probes ran / resolved; 2 - missing or broken bindings, unreadable registry, unknown engine or preset; 1 - usage error.',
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

function loadEnginesLib(root) {
  const candidates = [
    path.resolve(__dirname, '../dashboard/lib/engines.cjs'),
    root ? path.join(root, '.forma', 'dashboard', 'lib', 'engines.cjs') : null,
  ].filter(Boolean);
  for (const file of candidates) {
    try {
      if (fs.existsSync(file)) return require(file);
    } catch { /* fallback */ }
  }
  return null;
}

function loadEnginesRows(root) {
  const read = readJsonFile(path.join(root, '.forma', 'engines.json'));
  if (!read.ok || !isPlainObject(read.data) || !Array.isArray(read.data.engines)) return [];
  return read.data.engines.filter((row) => row && typeof row.id === 'string');
}

function expandEnvPath(pattern) {
  return String(pattern || '').replace(/%([A-Za-z0-9_]+)%/g, (_, name) => process.env[name] || '');
}

function findPresenceForSpec(engines, spec) {
  const ids = new Set([spec.id].concat(spec.aliases || []).map((s) => String(s).toLowerCase()));
  for (const eng of engines || []) {
    if (!eng || !eng.id || !isPlainObject(eng.presence)) continue;
    if (ids.has(String(eng.id).toLowerCase())) return eng.presence;
  }
  return null;
}

function resolvePresenceBin(presence) {
  if (!isPlainObject(presence) || !Array.isArray(presence.binaries)) return null;
  for (const b of presence.binaries) {
    const raw = String(b || '').trim();
    if (!raw) continue;
    for (const dirPat of Array.isArray(presence.dirs) ? presence.dirs : []) {
      const dir = expandEnvPath(dirPat);
      if (!dir || dir.includes('*')) continue;
      const full = path.join(dir, raw);
      if (fs.existsSync(full)) return full;
    }
    return raw;
  }
  return null;
}

function isExistingAbsoluteBin(binPath) {
  if (typeof binPath !== 'string' || !binPath) return false;
  if (!path.isAbsolute(binPath)) return false;
  try { return fs.existsSync(binPath); } catch { return false; }
}

/**
 * Read cached probe summary from `.forma/living/broker-index.json` when younger than TTL.
 * Returns normalized probes object (`cached: true`), or `null` if missing, invalid, or stale.
 */
function probesFromBrokerIndex(root, registry, ttlHoursOverride) {
  const file = path.join(root, '.forma', 'living', 'broker-index.json');
  const read = readJsonFile(file);
  if (!read.ok || !isPlainObject(read.data)) return null;
  const data = read.data;
  const updatedMs = typeof data.updatedAt === 'string' ? Date.parse(data.updatedAt) : NaN;
  if (!Number.isFinite(updatedMs)) return null;
  const ttlHours = (typeof ttlHoursOverride === 'number' && ttlHoursOverride > 0)
    ? ttlHoursOverride
    : (typeof data.ttlHours === 'number' && data.ttlHours > 0 ? data.ttlHours : DEFAULT_BROKER_INDEX_TTL_HOURS);
  const ageMs = Date.now() - updatedMs;
  if (ageMs < 0 || ageMs > ttlHours * 3600 * 1000) return null;

  const sources = isPlainObject(data.sources) ? data.sources : {};
  const cli = [];
  for (const raw of Array.isArray(data.cli) ? data.cli : []) {
    if (!raw || !raw.id) continue;
    const id = String(raw.id);
    const src = isPlainObject(sources[id]) ? sources[id] : null;
    const hasDaemon = raw.daemonRunning !== undefined || (src && src.daemonRunning !== undefined);
    const daemonRunning = hasDaemon
      ? Boolean(raw.daemonRunning !== undefined ? raw.daemonRunning : src.daemonRunning)
      : undefined;
    const binaryPresent = raw.binaryPresent !== undefined
      ? Boolean(raw.binaryPresent)
      : Boolean(raw.version && String(raw.version).toLowerCase() !== 'absent');
    const ok = id === 'ollama'
      ? Boolean(binaryPresent && daemonRunning)
      : (src && typeof src.ok === 'boolean' ? src.ok : binaryPresent);
    const models = Array.isArray(raw.models) ? raw.models.map(String) : [];
    const modelCount = models.length || (src && typeof src.count === 'number' ? src.count : 0);
    const entry = {
      id,
      bin: raw.bin ? String(raw.bin) : id,
      ok,
      binaryPresent,
      latency_ms: src && typeof src.ms === 'number' ? src.ms : null,
      version: raw.version ? String(raw.version) : null,
      layer: raw.layer ? String(raw.layer) : null,
      models,
      modelCount,
      error: src && src.error ? scrubErrorText(src.error) : null,
    };
    if (hasDaemon) entry.daemonRunning = daemonRunning;
    cli.push(entry);
  }

  // Merge live `.env` key presence (names + booleans only, prohibition 15) over cached keys.
  const cachedKeys = isPlainObject(data.env) && isPlainObject(data.env.keys) ? data.env.keys : {};
  const liveKeys = envKeyPresence(root, registry ? providerEnvKeys(registry) : []);
  const envKeys = {};
  for (const [k, v] of Object.entries(cachedKeys)) {
    envKeys[k] = { present: Boolean(v) };
  }
  for (const [k, v] of Object.entries(liveKeys)) {
    envKeys[k] = { present: Boolean(v && v.present) };
  }

  return {
    root,
    cli,
    envKeys,
    cached: true,
    source: 'broker-index',
    updatedAt: data.updatedAt,
    ttlHours,
    ageMs,
  };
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

function spawnAsync(file, argv, timeoutMs) {
  return new Promise((resolve) => {
    const started = Date.now();
    let stdout = '';
    let stderr = '';
    let settled = false;
    let timer = null;
    let child;
    const finish = (status, error) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      resolve({
        status: typeof status === 'number' ? status : null,
        stdout,
        stderr,
        error: error ? String((error && error.code) || (error && error.message) || error) : null,
        latency_ms: Date.now() - started,
      });
    };
    try {
      child = spawn(file, argv, {
        windowsHide: true, shell: false, stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (error) {
      finish(null, error);
      return;
    }
    if (timeoutMs > 0) {
      timer = setTimeout(() => {
        try { child.kill(); } catch { /* ignore */ }
        finish(null, 'ETIMEDOUT');
      }, timeoutMs);
      if (typeof timer.unref === 'function') timer.unref();
    }
    if (child.stdout) child.stdout.on('data', (chunk) => { stdout += chunk.toString('utf8'); });
    if (child.stderr) child.stderr.on('data', (chunk) => { stderr += chunk.toString('utf8'); });
    child.on('error', (error) => finish(null, error));
    child.on('close', (code) => finish(code, null));
  });
}

async function runCliOnceAsync(bin, args, timeoutMs, runner) {
  if (typeof runner === 'function') return runCliOnce(bin, args, timeoutMs, runner);
  const started = Date.now();
  let res = await spawnAsync(bin, args, timeoutMs);
  if (process.platform === 'win32' && (res.error === 'EINVAL' || res.error === 'ENOENT')) {
    const comspec = path.join(process.env.SystemRoot || process.env.windir || 'C:\\Windows', 'System32', 'cmd.exe');
    if (fs.existsSync(comspec)) {
      const retry = await spawnAsync(comspec, ['/d', '/c', bin].concat(args), timeoutMs);
      if (retry.error !== 'ENOENT') res = retry;
    }
  }
  res.latency_ms = Date.now() - started;
  return res;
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

function parseOllamaList(stdout) {
  const models = [];
  for (const raw of String(stdout || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || /^NAME\b/i.test(line)) continue;
    const name = line.split(/\s+/)[0];
    if (name) models.push(name);
  }
  return models;
}

/**
 * Live read-only probes: CLI model lists with latency, engine presence CLIs, ollama
 * binary vs live daemon, and `.env` key presence.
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
  const registry = registryRead.ok && isPlainObject(registryRead.data) ? registryRead.data : null;
  const envKeys = envKeyPresence(root, registry ? providerEnvKeys(registry) : []);
  const runner = o._runCli || o.runner || null;
  const cli = [];
  const probedIds = new Set();

  const engines = registry && Array.isArray(registry.engines) ? registry.engines : [];

  for (const spec of CLI_BINS) {
    const aliases = [spec.id].concat(spec.aliases || []);
    if (wanted && !aliases.some((a) => wanted.indexOf(a) >= 0)) continue;
    const presence = findPresenceForSpec(engines, spec);
    const resolvedBin = runner ? spec.bin : (resolvePresenceBin(presence) || spec.bin);
    const presenceFound = !runner && isExistingAbsoluteBin(resolvedBin);
    const res = runCliOnce(resolvedBin, spec.args, timeoutMs, runner);
    const ok = res.status === 0 && !res.error;
    const binaryPresent = Boolean(ok || presenceFound);
    const models = ok ? parseModelList(res.stdout) : [];
    cli.push({
      id: spec.id,
      bin: resolvedBin,
      ok,
      binaryPresent,
      latency_ms: res.latency_ms,
      models,
      modelCount: models.length,
      error: res.error || (res.status === 0 ? null : 'exit ' + res.status + ': ' + scrubErrorText(firstLine(res.stderr || res.stdout))),
    });
    if (ok || presenceFound) {
      for (const a of aliases) probedIds.add(a);
    }
  }

  // Extended CLI probing from models.json engines[].presence (excluding already resolved CLIs)
  for (const eng of engines) {
    if (!eng || !eng.id || !isPlainObject(eng.presence)) continue;
    const id = String(eng.id).toLowerCase();
    if (probedIds.has(id)) continue;
    if (wanted && wanted.indexOf(id) < 0) continue;
    const bin = runner ? String((eng.presence.binaries && eng.presence.binaries[0]) || id) : resolvePresenceBin(eng.presence);
    if (!bin) continue;
    const presenceFound = !runner && isExistingAbsoluteBin(bin);
    const args = Array.isArray(eng.presence.version_args) && eng.presence.version_args.length ? eng.presence.version_args : ['--version'];
    const res = runCliOnce(bin, args, Math.min(timeoutMs, 5000), runner);
    const ok = res.status === 0 && !res.error;
    cli.push({
      id,
      bin,
      ok,
      binaryPresent: Boolean(ok || presenceFound),
      latency_ms: res.latency_ms,
      version: ok ? scrubErrorText(firstLine(res.stdout || res.stderr)) : null,
      models: [],
      modelCount: 0,
      error: res.error || (ok ? null : 'exit ' + res.status + ': ' + scrubErrorText(firstLine(res.stderr || res.stdout))),
    });
    probedIds.add(id);
  }

  // Ollama: separate binary presence from live daemon (`ollama list`)
  if (!probedIds.has('ollama') && (!wanted || wanted.indexOf('ollama') >= 0)) {
    const ver = runCliOnce('ollama', ['--version'], Math.min(timeoutMs, 4000), runner);
    const verText = firstLine(ver.stdout || ver.stderr);
    const binaryPresent = Boolean(ver.status === 0 || /ollama version/i.test(String(ver.stdout || '') + ' ' + String(ver.stderr || '')));
    let daemonRunning = false;
    let models = [];
    let daemonError = ver.error || null;
    if (binaryPresent) {
      const list = runCliOnce('ollama', ['list'], Math.min(timeoutMs, 4000), runner);
      if (list.status === 0 && !list.error && !/could not connect/i.test(String(list.stderr || ''))) {
        daemonRunning = true;
        models = parseOllamaList(list.stdout);
      } else {
        daemonError = list.error || scrubErrorText(firstLine(list.stderr || list.stdout)) || 'daemon not running';
      }
    }
    cli.push({
      id: 'ollama',
      bin: 'ollama',
      ok: binaryPresent && daemonRunning,
      binaryPresent,
      daemonRunning,
      latency_ms: ver.latency_ms,
      version: /ollama version/i.test(verText) ? verText : (binaryPresent ? 'present' : null),
      models,
      modelCount: models.length,
      error: daemonRunning ? null : daemonError,
    });
  }

  return { root, cli, envKeys };
}

/**
 * Parallel async variant of `probeResources` used by `--live-probe` and `--probe`.
 * Runs independent CLI probes concurrently via `Promise.all` instead of sequential `spawnSync`.
 */
async function probeResourcesAsync(opts) {
  const o = opts || {};
  const root = resolveRoot(o);
  const timeoutMs = typeof o.timeoutMs === 'number' && o.timeoutMs > 0 ? o.timeoutMs : DEFAULT_TIMEOUT_MS;
  const wanted = Array.isArray(o.providers) && o.providers.length
    ? o.providers.map((p) => String(p).toLowerCase())
    : null;
  const registryRead = readJsonFile(registryFileFor(root, o.registryPath));
  const registry = registryRead.ok && isPlainObject(registryRead.data) ? registryRead.data : null;
  const envKeys = envKeyPresence(root, registry ? providerEnvKeys(registry) : []);
  const runner = o._runCli || o.runner || null;
  const engines = registry && Array.isArray(registry.engines) ? registry.engines : [];

  const cliTasks = [];
  const plannedIds = new Set();

  for (const spec of CLI_BINS) {
    const aliases = [spec.id].concat(spec.aliases || []);
    if (wanted && !aliases.some((a) => wanted.indexOf(a) >= 0)) continue;
    const presence = findPresenceForSpec(engines, spec);
    const resolvedBin = runner ? spec.bin : (resolvePresenceBin(presence) || spec.bin);
    const presenceFound = !runner && isExistingAbsoluteBin(resolvedBin);
    for (const a of aliases) plannedIds.add(a);
    cliTasks.push((async () => {
      const res = await runCliOnceAsync(resolvedBin, spec.args, timeoutMs, runner);
      const ok = res.status === 0 && !res.error;
      const binaryPresent = Boolean(ok || presenceFound);
      const models = ok ? parseModelList(res.stdout) : [];
      return {
        id: spec.id,
        bin: resolvedBin,
        ok,
        binaryPresent,
        latency_ms: res.latency_ms,
        models,
        modelCount: models.length,
        error: res.error || (res.status === 0 ? null : 'exit ' + res.status + ': ' + scrubErrorText(firstLine(res.stderr || res.stdout))),
      };
    })());
  }

  for (const eng of engines) {
    if (!eng || !eng.id || !isPlainObject(eng.presence)) continue;
    const id = String(eng.id).toLowerCase();
    if (plannedIds.has(id)) continue;
    if (wanted && wanted.indexOf(id) < 0) continue;
    const bin = runner ? String((eng.presence.binaries && eng.presence.binaries[0]) || id) : resolvePresenceBin(eng.presence);
    if (!bin) continue;
    const presenceFound = !runner && isExistingAbsoluteBin(bin);
    const args = Array.isArray(eng.presence.version_args) && eng.presence.version_args.length ? eng.presence.version_args : ['--version'];
    plannedIds.add(id);
    cliTasks.push((async () => {
      const res = await runCliOnceAsync(bin, args, Math.min(timeoutMs, 5000), runner);
      const ok = res.status === 0 && !res.error;
      return {
        id,
        bin,
        ok,
        binaryPresent: Boolean(ok || presenceFound),
        latency_ms: res.latency_ms,
        version: ok ? scrubErrorText(firstLine(res.stdout || res.stderr)) : null,
        models: [],
        modelCount: 0,
        error: res.error || (ok ? null : 'exit ' + res.status + ': ' + scrubErrorText(firstLine(res.stderr || res.stdout))),
      };
    })());
  }

  if (!plannedIds.has('ollama') && (!wanted || wanted.indexOf('ollama') >= 0)) {
    cliTasks.push((async () => {
      const ver = await runCliOnceAsync('ollama', ['--version'], Math.min(timeoutMs, 4000), runner);
      const verText = firstLine(ver.stdout || ver.stderr);
      const binaryPresent = Boolean(ver.status === 0 || /ollama version/i.test(String(ver.stdout || '') + ' ' + String(ver.stderr || '')));
      let daemonRunning = false;
      let models = [];
      let daemonError = ver.error || null;
      if (binaryPresent) {
        const list = await runCliOnceAsync('ollama', ['list'], Math.min(timeoutMs, 4000), runner);
        if (list.status === 0 && !list.error && !/could not connect/i.test(String(list.stderr || ''))) {
          daemonRunning = true;
          models = parseOllamaList(list.stdout);
        } else {
          daemonError = list.error || scrubErrorText(firstLine(list.stderr || list.stdout)) || 'daemon not running';
        }
      }
      return {
        id: 'ollama',
        bin: 'ollama',
        ok: binaryPresent && daemonRunning,
        binaryPresent,
        daemonRunning,
        latency_ms: ver.latency_ms,
        version: /ollama version/i.test(verText) ? verText : (binaryPresent ? 'present' : null),
        models,
        modelCount: models.length,
        error: daemonRunning ? null : daemonError,
      };
    })());
  }

  const cli = await Promise.all(cliTasks);
  return { root, cli, envKeys };
}

function normalizeProbes(probes) {
  if (!isPlainObject(probes)) return { cli: [], envKeys: {} };
  const cli = Array.isArray(probes.cli) ? probes.cli.map((entry) => {
    const models = entry && Array.isArray(entry.models) ? entry.models.map(String) : [];
    const out = {
      id: entry && entry.id ? String(entry.id) : 'unknown',
      bin: entry && entry.bin ? String(entry.bin) : null,
      ok: Boolean(entry && entry.ok),
      binaryPresent: entry && entry.binaryPresent !== undefined ? Boolean(entry.binaryPresent) : Boolean(entry && entry.ok),
      latency_ms: entry && typeof entry.latency_ms === 'number' ? entry.latency_ms : null,
      models,
      modelCount: entry && typeof entry.modelCount === 'number' ? entry.modelCount : models.length,
      error: entry && entry.error ? scrubErrorText(entry.error) : null,
    };
    if (entry && entry.daemonRunning !== undefined) out.daemonRunning = Boolean(entry.daemonRunning);
    if (entry && entry.version !== undefined) out.version = entry.version ? String(entry.version) : null;
    if (entry && entry.layer !== undefined) out.layer = entry.layer ? String(entry.layer) : null;
    return out;
  }) : [];
  const envKeys = {};
  if (isPlainObject(probes.envKeys)) {
    for (const [name, value] of Object.entries(probes.envKeys)) {
      envKeys[name] = { present: value === true || (isPlainObject(value) && value.present === true) };
    }
  }
  const normalized = { cli, envKeys };
  if (probes.cached) normalized.cached = true;
  if (probes.source) normalized.source = String(probes.source);
  if (probes.updatedAt) normalized.updatedAt = String(probes.updatedAt);
  if (typeof probes.ageMs === 'number') normalized.ageMs = probes.ageMs;
  if (typeof probes.ttlHours === 'number') normalized.ttlHours = probes.ttlHours;
  return normalized;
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
  if (o.preferCache === true && !o.liveProbe) {
    const registryRead = readJsonFile(registryFileFor(root, o.registryPath));
    const registry = registryRead.ok && isPlainObject(registryRead.data) ? registryRead.data : null;
    const cached = probesFromBrokerIndex(root, registry, o.ttlHours);
    if (cached) return normalizeProbes(cached);
  }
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

function collectGoCostKeys(root, enginesRows) {
  const seenDirs = new Set();
  const tryRead = (dirAbs) => {
    const read = readJsonFile(path.join(dirAbs, '.state', 'go-cost-models.json'));
    if (read.ok && isPlainObject(read.data) && isPlainObject(read.data.models)) {
      return Object.keys(read.data.models);
    }
    return null;
  };
  const rows = Array.isArray(enginesRows) ? enginesRows : loadEnginesRows(root);
  for (const row of rows) {
    const dir = row && typeof row.zone === 'string' && row.zone ? row.zone : null;
    if (!dir || seenDirs.has(dir)) continue;
    seenDirs.add(dir);
    const keys = tryRead(path.join(root, dir));
    if (keys) return keys;
  }
  let entries = [];
  try { entries = fs.readdirSync(root, { withFileTypes: true }); } catch { entries = []; }
  for (const e of entries) {
    if (!e.isDirectory() || !e.name.startsWith('.') || seenDirs.has(e.name)) continue;
    const keys = tryRead(path.join(root, e.name));
    if (keys) return keys;
  }
  return [];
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
    const entry = {
      address: row.address,
      source: 'registry',
      engine: row.engine || null,
      price_class: row.price_class || 'unknown',
      status: row.status || 'unknown',
      tier: row.tier || 'unknown',
      kind: row.kind || 'unknown',
      strengths: row.strengths || '',
      description: row.description || '',
      transport: row.transport || 'unknown',
    };
    add(formKeys(row.address), entry);
    add(formKeys(row.address.replace(':', '/')), entry);
  }
  for (const key of collectGoCostKeys(root)) {
    add(formKeys(key), { address: key, source: 'go-cost', engine: 'opencode', price_class: 'subscription', status: 'available', tier: 'unknown', kind: 'text', strengths: '', transport: 'harness' });
  }
  const providers = isPlainObject(registry) && isPlainObject(registry.api_providers) ? registry.api_providers : {};
  for (const provider of Object.values(providers)) {
    if (!provider || typeof provider.default_model !== 'string' || !provider.default_model) continue;
    const prefixes = Array.isArray(provider.prefixes) && provider.prefixes.length ? provider.prefixes : [(provider.id || '') + ':'];
    for (const prefix of prefixes) {
      add(formKeys(String(prefix) + provider.default_model), {
        address: String(prefix) + provider.default_model, source: 'provider-default',
        engine: provider.id || null, price_class: 'unknown', status: 'unconfirmed', tier: 'unknown', kind: 'unknown', strengths: '', transport: 'bridge',
      });
    }
  }
  if (probes) {
    for (const entry of probes.cli || []) {
      for (const model of entry.models || []) {
        add(formKeys(model), { address: model, source: 'probe:' + entry.id, engine: entry.id, price_class: 'unknown', status: 'available', tier: 'unknown', kind: 'unknown', strengths: '', transport: 'cli' });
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
          price_class: hit.price_class, model_engine: hit.engine,
          kind: hit.kind || 'unknown', tier: hit.tier || 'unknown',
          strengths: hit.strengths || '', description: hit.description || '',
          model_status: hit.status || 'unknown', transport: hit.transport || 'unknown',
          alternatives,
        };
      }
    }
    for (const form of formKeys(alt)) {
      const hit = index.get(form);
      if (hit) {
        return {
          binding: raw, status: 'ok', matched: hit.address, evidence: hit.source,
          price_class: hit.price_class, model_engine: hit.engine,
          kind: hit.kind || 'unknown', tier: hit.tier || 'unknown',
          strengths: hit.strengths || '', description: hit.description || '',
          model_status: hit.status || 'unknown', transport: hit.transport || 'unknown',
          alternatives,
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
  if (/^opencode-go(?:-chat|-messages)?\//i.test(text)) {
    return null;
  }
  return null;
}

function tierRank(tier) {
  return TIER_RANK[String(tier || '').toLowerCase()] || 0;
}

function priceClassRank(priceClass, isFree) {
  const pc = String(priceClass || '').toLowerCase();
  if (pc === 'subscription') return 4;
  if (pc === 'free' || isFree === true) return 3;
  if (pc === 'metered') return 2;
  if (pc === 'external') return 1;
  return 0;
}

function cliForModel(address, modelEngine, probes, registry) {
  if (!probes || !Array.isArray(probes.cli)) return { cli_id: null, cli_present: null };
  const addr = String(address || '').toLowerCase();
  let cliId = null;
  if (/^opencode(?:-go|-go-chat|-go-messages)?\//i.test(addr) || modelEngine === 'opencode') cliId = 'opencode';
  else if (/^antigravity\//i.test(addr) || modelEngine === 'antigravity') cliId = 'agy';
  else if (/^qwen(?:-subscription)?\//i.test(addr) || modelEngine === 'qwen') cliId = 'qwen';
  else if (modelEngine) {
    const engRow = Array.isArray(registry && registry.engines)
      ? registry.engines.find((e) => e && e.id === modelEngine && isPlainObject(e.presence))
      : null;
    if (engRow) cliId = String(engRow.id).toLowerCase();
  }
  if (!cliId) return { cli_id: null, cli_present: null };
  const hit = probes.cli.find((c) => c && (
    c.id === cliId
    || (cliId === 'agy' && c.id === 'antigravity')
    || (cliId === 'antigravity' && c.id === 'agy')
  ));
  if (!hit) return { cli_id: cliId, cli_present: null };
  return { cli_id: cliId, cli_present: Boolean(hit.ok || hit.binaryPresent) };
}

function resolveEnvForBinding(raw, registry, probes) {
  const firstAlt = stripEffort(String(raw || '').split(/\s+\/\s+/)[0]);
  const provider = providerForBinding(firstAlt, registry);
  const envKey = provider ? provider.env_key : null;
  let envPresent = null;
  if (envKey && probes && isPlainObject(probes.envKeys) && probes.envKeys[envKey]) {
    envPresent = probes.envKeys[envKey].present === true;
  }
  return { envKey, envPresent };
}

function resolveEnginePreset(opts, registry, enginesRows) {
  const presetsTable = isPlainObject(registry) && isPlainObject(registry.harness_presets) ? registry.harness_presets : {};
  const engStatusMap = new Map();
  for (const row of Array.isArray(registry && registry.engines) ? registry.engines : []) {
    if (row && row.id) engStatusMap.set(String(row.id), String(row.status || 'unknown'));
  }
  let engine = opts.engine ? String(opts.engine) : null;
  let engineSource = engine ? 'option' : null;
  if (!engine) {
    for (const row of enginesRows) {
      if (row.dormant) continue;
      const st = engStatusMap.get(row.id);
      if (st === 'unavailable' || st === 'asleep') continue;
      if (Object.prototype.hasOwnProperty.call(presetsTable, row.id)) { engine = row.id; engineSource = 'engines-registry'; break; }
    }
  }
  if (!engine) {
    for (const row of enginesRows) {
      if (row.dormant) continue;
      const st = engStatusMap.get(row.id);
      if (st === 'unavailable' || st === 'asleep') continue;
      engine = row.id; engineSource = 'engines-registry'; break;
    }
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

function roleBindingEntry(registry, engine, enginesRows) {
  const engines = isPlainObject(registry) && isPlainObject(registry.role_bindings) && isPlainObject(registry.role_bindings.engines)
    ? registry.role_bindings.engines
    : {};
  const row = Array.isArray(enginesRows) ? enginesRows.find((r) => r && r.id === engine) : null;
  const fromRegistry = row && Array.isArray(row.dispatch) ? row.dispatch : [];
  const aliases = Array.from(new Set([String(engine)].concat(fromRegistry, ENGINE_ALIASES[String(engine)] || [])));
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

function buildAuditModelPool(registry, enginesRows, probes) {
  const dormantSet = new Set((enginesRows || []).filter((r) => r && r.dormant).map((r) => r.id));
  const unavailableSet = new Set();
  for (const eng of Array.isArray(registry && registry.engines) ? registry.engines : []) {
    if (eng && (eng.status === 'unavailable' || eng.status === 'asleep')) unavailableSet.add(eng.id);
  }
  const models = Array.isArray(registry && registry.models) ? registry.models : [];
  const out = [];
  for (const row of models) {
    if (!row || typeof row.address !== 'string' || !row.address) continue;
    if (row.status === 'absent' || row.reference === true) continue;
    if (dormantSet.has(row.engine) || unavailableSet.has(row.engine)) continue;
    const envInfo = resolveEnvForBinding(row.address, registry, probes);
    if (envInfo.envKey && envInfo.envPresent === false) continue;
    const cliInfo = cliForModel(row.address, row.engine, probes, registry);
    if (cliInfo.cli_id && cliInfo.cli_present === false) continue;
    out.push(row);
  }
  return out;
}

function isTransportReachableForEngine(row, targetEngineAliases, cliMap) {
  if (!row) return false;
  const transport = String(row.transport || 'unknown').toLowerCase();
  const addr = String(row.address || '');
  if (transport === 'bridge' || transport === 'cli') return true;
  if (addr.startsWith('opencode/') || addr.startsWith('opencode-go/')) {
    const oc = cliMap && cliMap.get('opencode');
    return !oc || !oc.probed || oc.found !== false;
  }
  if (transport === 'harness' || transport === 'native') {
    return Boolean(targetEngineAliases && targetEngineAliases.has(row.engine));
  }
  return true;
}

function findBetterSubscriptionAlt(pool, targetKind, minTierRank, engine, engineAliases) {
  const compatible = pool.filter((m) => {
    if (m.candidate === false) return false;
    if (!isTransportReachableForEngine(m, engineAliases, null)) return false;
    const k = String(m.kind || 'unknown').toLowerCase();
    if (targetKind === 'image') return k === 'image';
    if (k === 'image') return false;
    const tr = tierRank(m.tier);
    if (minTierRank > 0 && tr > 0 && tr < minTierRank) return false;
    return priceClassRank(m.price_class, /free/i.test(m.address)) >= 3;
  });
  compatible.sort((a, b) => {
    const sameA = a.engine === engine ? 1 : 0;
    const sameB = b.engine === engine ? 1 : 0;
    if (sameB !== sameA) return sameB - sameA;
    const pa = priceClassRank(a.price_class, /free/i.test(a.address));
    const pb = priceClassRank(b.price_class, /free/i.test(b.address));
    if (pb !== pa) return pb - pa;
    return tierRank(a.tier) - tierRank(b.tier) || a.address.localeCompare(b.address);
  });
  return compatible[0] || null;
}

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
    optimality: { kindMismatches: [], overProvisioned: [], underProvisioned: [] },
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

  const availPool = buildAuditModelPool(registry, enginesRows, probes);
  const auditEngineRow = enginesRows.find((r) => r && r.id === resolved.engine);
  const auditEngineAliases = new Set([resolved.engine].concat(auditEngineRow && Array.isArray(auditEngineRow.dispatch) ? auditEngineRow.dispatch : [], ENGINE_ALIASES[resolved.engine] || []));

  for (const node of NODES) {
    const raw = presetNodes ? presetNodes[node] : undefined;
    const binding = resolveBinding(raw, index);
    const isCustomPreset = resolved.preset === 'custom';
    const envInfo = binding.status === 'ok' ? resolveEnvForBinding(raw, registry, probes) : { envKey: null, envPresent: null };
    const cliInfo = binding.status === 'ok' ? cliForModel(binding.matched, binding.model_engine, probes, registry) : { cli_id: null, cli_present: null };
    const entry = {
      node,
      binding: raw === undefined ? null : raw,
      status: binding.status === 'not_found' && isCustomPreset ? 'custom' : binding.status,
      matched: binding.matched,
      evidence: binding.evidence,
      price_class: binding.price_class || null,
      kind: binding.kind || null,
      tier: binding.tier || null,
      env_key: envInfo.envKey,
      env_present: envInfo.envPresent,
      cli_id: cliInfo.cli_id,
      cli_present: cliInfo.cli_present,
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
    } else if (entry.status === 'ok') {
      if (entry.env_key && entry.env_present === false) {
        base.findings.push({
          kind: 'node_missing_key', node, severity: 'warning',
          detail: 'node ' + node + ' model "' + entry.matched + '" needs env key ' + entry.env_key + ' by name (absent)',
        });
      }
      if (entry.cli_id && entry.cli_present === false) {
        base.findings.push({
          kind: 'node_cli_absent', node, severity: 'warning',
          detail: 'node ' + node + ' model "' + entry.matched + '" needs CLI "' + entry.cli_id + '" (not found in probe)',
        });
      }
      if (entry.kind === 'image' && !isMultimodalTextCapable({ address: entry.matched, strengths: binding.strengths, description: binding.description }, true)) {
        const mm = { scope: 'node', target: node, model: entry.matched, expectedKind: 'text|code', actualKind: 'image', detail: 'node ' + node + ' requires text/code model, got image model "' + entry.matched + '"' };
        base.optimality.kindMismatches.push(mm);
        base.findings.push({ kind: 'kind_mismatch', node, severity: 'error', detail: mm.detail });
      }
      const tr = tierRank(entry.tier);
      const minExpectedRank = (node === 'Spec' || node === 'Core') ? 2 : 1;
      if ((node === 'Spec' || node === 'Core') && entry.tier === 'light') {
        const up = { node, model: entry.matched, tier: entry.tier, price_class: entry.price_class, expectedMinTier: 'standard', reason: node + ' requires at least standard tier' };
        base.optimality.underProvisioned.push(up);
        base.findings.push({ kind: 'under_provisioned', node, severity: 'warning', detail: 'node ' + node + ' uses light model "' + entry.matched + '" (standard/heavy recommended)' });
      }
      if (entry.price_class === 'metered' || entry.price_class === 'external') {
        const alt = findBetterSubscriptionAlt(availPool, 'text', Math.max(minExpectedRank, tr), resolved.engine, auditEngineAliases);
        if (alt && alt.address !== entry.matched) {
          const op = { node, model: entry.matched, price_class: entry.price_class, tier: entry.tier, alternative: alt.address, alternative_price_class: alt.price_class, reason: 'paid ' + entry.price_class + ' binding while subscription/free "' + alt.address + '" is available' };
          base.optimality.overProvisioned.push(op);
          base.findings.push({ kind: 'over_provisioned', node, severity: 'warning', detail: op.reason });
        }
      } else if ((node === 'Run' || node === 'Kit') && tr >= 3) {
        const stdSameEngine = availPool.find((m) => m.engine === resolved.engine && m.kind !== 'image' && tierRank(m.tier) === 2 && priceClassRank(m.price_class, /free/i.test(m.address)) >= 3);
        if (stdSameEngine && stdSameEngine.address !== entry.matched) {
          const op = { node, model: entry.matched, price_class: entry.price_class, tier: entry.tier, alternative: stdSameEngine.address, alternative_price_class: stdSameEngine.price_class, reason: 'heavy model on ' + node + ' while standard subscription "' + stdSameEngine.address + '" exists' };
          base.optimality.overProvisioned.push(op);
          base.findings.push({ kind: 'over_provisioned', node, severity: 'warning', detail: op.reason });
        }
      }
    }
  }

  base.roleBindings = [];
  const bindingCtx = roleBindingEntry(registry, resolved.engine, enginesRows);
  if (bindingCtx.entry) {
    for (const roleKey of ['spec', 'kit', 'run', 'core']) {
      const roleEntry = isPlainObject(bindingCtx.entry[roleKey]) ? bindingCtx.entry[roleKey] : null;
      const model = roleEntry && isPlainObject(roleEntry.default) && typeof roleEntry.default.model === 'string' ? roleEntry.default.model : null;
      const binding = resolveBinding(model, index);
      const envInfo = binding.status === 'ok' ? resolveEnvForBinding(model, registry, probes) : { envKey: null, envPresent: null };
      const cliInfo = binding.status === 'ok' ? cliForModel(binding.matched, binding.model_engine, probes, registry) : { cli_id: null, cli_present: null };
      base.roleBindings.push({
        role: roleKey, engine: bindingCtx.alias, binding: model,
        status: binding.status, matched: binding.matched, evidence: binding.evidence,
        kind: binding.kind || null, tier: binding.tier || null,
        env_key: envInfo.envKey, env_present: envInfo.envPresent,
        cli_id: cliInfo.cli_id, cli_present: cliInfo.cli_present,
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
      } else if (binding.status === 'ok') {
        if (envInfo.envKey && envInfo.envPresent === false) {
          base.findings.push({
            kind: 'role_binding_missing_key', node: roleKey, severity: 'warning',
            detail: 'role binding ' + roleKey + ' default "' + model + '" needs env key ' + envInfo.envKey + ' (absent)',
          });
        }
        if (cliInfo.cli_id && cliInfo.cli_present === false) {
          base.findings.push({
            kind: 'role_binding_cli_absent', node: roleKey, severity: 'warning',
            detail: 'role binding ' + roleKey + ' default "' + model + '" needs CLI "' + cliInfo.cli_id + '" (absent)',
          });
        }
        if (binding.kind === 'image' && !isMultimodalTextCapable({ address: binding.matched, strengths: binding.strengths, description: binding.description }, false)) {
          const mm = { scope: 'roleBinding', target: bindingCtx.alias + '.' + roleKey, model: binding.matched, expectedKind: 'text|code', actualKind: 'image', detail: 'role binding ' + roleKey + ' uses image model "' + binding.matched + '"' };
          base.optimality.kindMismatches.push(mm);
          base.findings.push({ kind: 'kind_mismatch', node: roleKey, severity: 'warning', detail: mm.detail });
        }
      }
    }
  }

  // Check task_profiles kind/tier alignment
  for (const tp of Array.isArray(registry.task_profiles) ? registry.task_profiles : []) {
    if (!isPlainObject(tp) || !isPlainObject(tp.candidates)) continue;
    for (const [eng, addr] of Object.entries(tp.candidates)) {
      const b = resolveBinding(addr, index);
      if (b.status !== 'ok' || !b.kind || b.kind === 'unknown') continue;
      if (tp.kind === 'image' && b.kind !== 'image') {
        base.optimality.kindMismatches.push({ scope: 'taskProfile', target: tp.id + '.' + eng, model: b.matched, expectedKind: 'image', actualKind: b.kind, detail: 'task_profile ' + tp.id + '.' + eng + ' expects image, got ' + b.kind });
      } else if ((tp.kind === 'text' || tp.kind === 'code') && b.kind === 'image') {
        base.optimality.kindMismatches.push({ scope: 'taskProfile', target: tp.id + '.' + eng, model: b.matched, expectedKind: tp.kind, actualKind: 'image', detail: 'task_profile ' + tp.id + '.' + eng + ' expects ' + tp.kind + ', got image' });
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

// ---- model-free optimal model resolver (0 LLM tokens) ----

function normalizeNodeName(raw) {
  const s = String(raw || '').trim().toLowerCase();
  for (const n of NODES) if (n.toLowerCase() === s) return n;
  for (const h of HELPER_NODES) if (h.toLowerCase() === s) return h;
  if (HELPER_ALIASES[s]) return HELPER_ALIASES[s];
  return null;
}

function defaultSpecForNode(node) {
  if (node === 'Spec' || node === 'Core') return { kind: 'text', tier: 'heavy', effort: 'high', keywords: ['reasoning', 'architecture', 'audit'] };
  if (node === 'Kit') return { kind: 'text', tier: 'standard', effort: 'medium', keywords: ['protocol', 'general'] };
  if (node === 'Run') return { kind: 'code', tier: 'standard', effort: 'high', keywords: ['code', 'protocol', 'fast'] };
  if (node === 'Broker') return { kind: 'text', tier: 'light', effort: 'low', keywords: ['fast', 'low-cost', 'routing'] };
  if (node === 'Archivist') return { kind: 'text', tier: 'standard', effort: 'medium', keywords: ['reasoning', 'general', 'protocol'] };
  if (node === 'Describer') return { kind: 'text', tier: 'light', effort: 'low', keywords: ['vision', 'image-caption', 'multimodal'] };
  if (node === 'Plumb') return { kind: 'text', tier: 'standard', effort: 'low', keywords: ['fast', 'protocol', 'general'] };
  if (node === 'Executor') return { kind: 'code', tier: 'light', effort: 'low', keywords: ['fast', 'code', 'json'] };
  return { kind: 'text', tier: 'standard', effort: 'medium', keywords: ['general', 'protocol'] };
}

function extractEffort(rawBinding, fallbackEffort) {
  const m = /\(([^()]+)\)\s*$/.exec(String(rawBinding || '').trim());
  if (m) {
    const parts = m[1].split(',').map((x) => x.trim().toLowerCase());
    for (const p of parts) {
      if (['low', 'medium', 'high', 'max', 'xhigh'].indexOf(p) >= 0) return p;
    }
  }
  return fallbackEffort || 'medium';
}

function isEngineReachable(engineId, registry, enginesRows, cliMap) {
  if (!engineId) return true;
  const engId = String(engineId).toLowerCase();
  const dormantRow = (enginesRows || []).find((r) => r && r.id === engId && r.dormant);
  if (dormantRow) return false;
  const regEng = Array.isArray(registry && registry.engines) ? registry.engines.find((e) => e && e.id === engId) : null;
  if (regEng && (regEng.status === 'unavailable' || regEng.status === 'asleep')) return false;
  if (cliMap && cliMap.has(engId)) {
    const c = cliMap.get(engId);
    if (c && c.probed && c.found === false) return false;
  }
  return true;
}

function resolveOptimalModel(opts) {
  const o = opts || {};
  const root = resolveRoot(o);
  const registryPath = registryFileFor(root, o.registryPath);
  const enginesRows = loadEnginesRows(root);
  const read = readJsonFile(registryPath);
  if (!read.ok || !isPlainObject(read.data)) {
    return {
      ok: false, address: null, effort: null, transport: null, price_class: null, tier: null,
      reason: read.error || 'unreadable registry: ' + registryPath, trail: [], fallbackChain: [],
      anomaly: { kind: 'registry_unreadable', severity: 'error', detail: read.error || 'unreadable registry' },
    };
  }
  const registry = read.data;
  const resolved = resolveEnginePreset(o, registry, enginesRows);
  const engine = resolved.engine;
  const node = normalizeNodeName(o.node) || 'Run';
  const nodeDefaults = defaultSpecForNode(node);

  const taskProfiles = Array.isArray(registry.task_profiles) ? registry.task_profiles : [];
  const profileDef = o.profile ? taskProfiles.find((p) => p && String(p.id).toLowerCase() === String(o.profile).toLowerCase()) : null;

  const targetKind = String(o.kind || (profileDef && profileDef.kind) || nodeDefaults.kind).toLowerCase();
  const targetTier = String(o.tier || (profileDef && profileDef.tier) || nodeDefaults.tier).toLowerCase();
  const targetEffort = String(o.effort || (profileDef && profileDef.effort) || nodeDefaults.effort).toLowerCase();
  const targetKeywords = profileDef && profileDef.id ? [String(profileDef.id).toLowerCase()].concat(nodeDefaults.keywords) : nodeDefaults.keywords;

  const probes = (o.probe === true || isPlainObject(o.probe) || isPlainObject(o.probes) || typeof o.probe === 'function' || typeof o._runCli === 'function')
    ? resolveProbes(o, root)
    : null;
  const envKeys = probes && isPlainObject(probes.envKeys)
    ? probes.envKeys
    : envKeyPresence(root, providerEnvKeys(registry));

  const brokerIdxRead = readJsonFile(path.join(root, '.forma', 'living', 'broker-index.json'));
  const brokerIdx = brokerIdxRead.ok && isPlainObject(brokerIdxRead.data) ? brokerIdxRead.data : null;

  const cliMap = new Map();
  if (probes && Array.isArray(probes.cli)) {
    for (const c of probes.cli) cliMap.set(c.id, { found: Boolean(c.ok || c.binaryPresent), probed: true });
  } else if (brokerIdx && Array.isArray(brokerIdx.cli)) {
    for (const c of brokerIdx.cli) cliMap.set(c.id, { found: c.daemonRunning !== false, probed: true });
  } else if (registry.registry && registry.registry.resources && Array.isArray(registry.registry.resources.cli_found)) {
    for (const c of registry.registry.resources.cli_found) cliMap.set(c.id, { found: true, probed: true });
  }

  const index = buildModelIndex(registry, root, probes);
  const isHelper = HELPER_NODES.includes(node);
  const presetDef = resolved.preset && isPlainObject(resolved.presets[resolved.preset]) ? resolved.presets[resolved.preset] : null;
  const presetNodes = presetDef && isPlainObject(presetDef.nodes) ? presetDef.nodes : null;
  const presetHelpers = presetDef && isPlainObject(presetDef.helpers) ? presetDef.helpers : null;
  const presetMap = isHelper ? presetHelpers : presetNodes;
  let currentRaw = null;
  if (presetMap) {
    if (Object.prototype.hasOwnProperty.call(presetMap, node)) currentRaw = presetMap[node];
    else {
      const low = node.toLowerCase();
      const k = Object.keys(presetMap).find((x) => x.toLowerCase() === low);
      if (k) currentRaw = presetMap[k];
    }
  }
  const currentResolved = resolveBinding(currentRaw, index);
  const currentEffort = extractEffort(currentRaw, targetEffort);

  const engineRow = enginesRows.find((r) => r && r.id === engine);
  const engineAliases = new Set([engine].concat(engineRow && Array.isArray(engineRow.dispatch) ? engineRow.dispatch : [], ENGINE_ALIASES[engine] || []));

  const pool = new Map();
  const addCandidate = (cand) => {
    if (!cand || !cand.address) return;
    const key = String(cand.address).toLowerCase();
    const prev = pool.get(key);
    if (!prev) {
      pool.set(key, Object.assign({}, cand));
    } else {
      if (cand.tier && cand.tier !== 'unknown' && (!prev.tier || prev.tier === 'unknown')) prev.tier = cand.tier;
      if (cand.kind && cand.kind !== 'unknown' && (!prev.kind || prev.kind === 'unknown')) prev.kind = cand.kind;
      if (cand.strengths && !prev.strengths) prev.strengths = cand.strengths;
      if (cand.description && !prev.description) prev.description = cand.description;
      if (cand.price_class && cand.price_class !== 'unknown' && (!prev.price_class || prev.price_class === 'unknown')) prev.price_class = cand.price_class;
      if (cand.isPreset) prev.isPreset = true;
      if (cand.isRoleBinding) prev.isRoleBinding = true;
      if (cand.isTaskProfile) prev.isTaskProfile = true;
    }
  };

  for (const row of Array.isArray(registry.models) ? registry.models : []) {
    if (!row || typeof row.address !== 'string' || !row.address) continue;
    if (row.status === 'absent') continue;
    if (row.candidate === false) continue;
    if (row.reference === true && !row.candidate) continue;
    addCandidate({
      address: row.address,
      engine: row.engine || null,
      kind: row.kind || 'text',
      tier: row.tier || 'standard',
      strengths: row.strengths || '',
      description: row.description || '',
      price_class: row.price_class || 'unknown',
      free: (row.rates && Number(row.rates.input) === 0 && Number(row.rates.output) === 0) || /\bfree\b/i.test(row.address),
      transport: row.transport || 'unknown',
      source: 'registry',
    });
  }

  if (brokerIdx && isPlainObject(brokerIdx.tiers)) {
    for (const spec of Object.values(brokerIdx.tiers)) {
      for (const m of Array.isArray(spec && spec.tier2_online) ? spec.tier2_online : []) {
        if (!m || !m.address) continue;
        const addr = String(m.address);
        const eng = addr.startsWith('openrouter') ? 'openrouter' : (addr.startsWith('opencode') ? 'opencode' : null);
        addCandidate({
          address: addr,
          engine: eng,
          kind: spec.spectrum === 'vision' ? 'image' : 'text',
          tier: (m.context && m.context >= 500000) ? 'heavy' : 'standard',
          strengths: spec.spectrum === 'reasoning' ? 'reasoning, code' : (spec.spectrum === 'vision' ? 'vision' : 'fast, low-cost'),
          price_class: m.free ? 'free' : (m.priceClass || 'unknown'),
          free: Boolean(m.free),
          transport: eng === 'openrouter' ? 'bridge' : 'cli',
          source: 'broker-index',
        });
      }
    }
  }

  if (currentResolved.status === 'ok' && currentResolved.matched) {
    addCandidate({ address: currentResolved.matched, engine: currentResolved.model_engine || engine, kind: currentResolved.kind, tier: currentResolved.tier, strengths: currentResolved.strengths, description: currentResolved.description || '', price_class: currentResolved.price_class, transport: currentResolved.transport, isPreset: true, source: 'preset' });
  }
  const rbCtx = roleBindingEntry(registry, engine, enginesRows);
  if (rbCtx.entry && rbCtx.entry[node.toLowerCase()]) {
    const rb = rbCtx.entry[node.toLowerCase()];
    if (rb.default && rb.default.model) addCandidate({ address: rb.default.model, engine, tier: rb.default.tier || 'standard', isRoleBinding: true });
    for (const opt of Array.isArray(rb.options) ? rb.options : []) {
      if (opt && opt.model) addCandidate({ address: opt.model, engine, tier: opt.tier || 'standard', isRoleBinding: true });
    }
  }
  if (profileDef && isPlainObject(profileDef.candidates)) {
    for (const [eng, addr] of Object.entries(profileDef.candidates)) {
      if (addr) addCandidate({ address: addr, engine: eng, kind: profileDef.kind, tier: profileDef.tier, isTaskProfile: engineAliases.has(eng) });
    }
  }

  const targetTierRank = tierRank(targetTier) || 2;
  const evaluated = [];
  for (const cand of pool.values()) {
    const candKind = String(cand.kind || 'text').toLowerCase();
    const candTier = String(cand.tier || 'standard').toLowerCase();
    const candTierRank = tierRank(candTier) || 2;
    const strengths = String(cand.strengths || '').toLowerCase();

    // Kind compatibility check
    let kindScore = 0;
    let kindCompatible = true;
    if (targetKind === 'image') {
      if (candKind === 'image' || /\bvision\b|\bimage\b/.test(strengths)) kindScore = 50;
      else kindCompatible = false;
    } else {
      if (candKind === 'image') {
        if (isMultimodalTextCapable(cand, Boolean(cand.isPreset))) {
          kindScore = (targetKind === 'code' && /\bcode\b/.test(strengths)) ? 46 : 42;
        } else {
          kindCompatible = false;
        }
      } else if (candKind === targetKind) kindScore = 50;
      else if (targetKind === 'code' && candKind === 'text' && /\bcode\b|\bprotocol\b/.test(strengths)) kindScore = 46;
      else if (targetKind === 'code' && candKind === 'text') kindScore = 38;
      else if (targetKind === 'text' && candKind === 'code') kindScore = 40;
      else kindScore = 35;
    }
    if (!kindCompatible) continue;

    // Availability check
    let available = true;
    let unavailableReason = null;
    if (!isEngineReachable(cand.engine, registry, enginesRows, cliMap)) {
      available = false;
      unavailableReason = 'engine ' + cand.engine + ' dormant/unavailable/cli-absent';
    }
    if (available && !cand.isPreset && !isTransportReachableForEngine(cand, engineAliases, cliMap)) {
      available = false;
      unavailableReason = 'transport ' + cand.transport + ' belongs to engine ' + cand.engine;
    }
    const envInfo = resolveEnvForBinding(cand.address, registry, { envKeys });
    if (available && envInfo.envKey && envInfo.envPresent === false) {
      available = false;
      unavailableReason = 'missing env key ' + envInfo.envKey;
    }
    const cliInfo = cliForModel(cand.address, cand.engine, probes, registry);
    if (available && cliInfo.cli_id && cliInfo.cli_present === false) {
      available = false;
      unavailableReason = 'missing CLI ' + cliInfo.cli_id;
    }

    // Tier fitness
    let tierScore = 0;
    if (candTierRank === targetTierRank) tierScore = 30;
    else if (candTierRank > targetTierRank) tierScore = (node === 'Spec' || node === 'Core') ? 28 : 22;
    else tierScore = 10;

    // Strengths fitness
    let strengthScore = 0;
    for (const kw of targetKeywords) {
      if (strengths.indexOf(kw) >= 0) strengthScore += 8;
    }
    strengthScore = Math.min(20, strengthScore);

    const fitness = kindScore + tierScore + strengthScore;
    const fitnessBand = fitness >= 80 ? 3 : (fitness >= 60 ? 2 : 1);
    const pRank = priceClassRank(cand.price_class, cand.free);
    const sameEngine = engineAliases.has(cand.engine) || cand.isPreset || cand.isRoleBinding || cand.isTaskProfile;

    const reasons = [];
    reasons.push('kind=' + candKind);
    reasons.push('tier=' + candTier);
    reasons.push('price=' + (cand.free && cand.price_class !== 'subscription' ? 'free' : cand.price_class));
    if (sameEngine) reasons.push('engine-affinity');
    if (unavailableReason) reasons.push('unavailable:' + unavailableReason);

    evaluated.push({
      address: cand.address,
      engine: cand.engine,
      kind: candKind,
      tier: candTier === 'pro' ? 'heavy' : candTier,
      transport: cand.transport || 'unknown',
      price_class: cand.free && cand.price_class !== 'subscription' ? 'free' : (cand.price_class || 'unknown'),
      fitness,
      fitnessBand,
      priceRank: pRank,
      sameEngine: Boolean(sameEngine),
      available,
      reason: reasons.join(', '),
    });
  }

  // Strictly rank per AGENTS.md s3: available first, fitnessBand, priceRank (subscription > free > metered > external), fitness, sameEngine
  evaluated.sort((a, b) => {
    if (a.available !== b.available) return a.available ? -1 : 1;
    if (b.fitnessBand !== a.fitnessBand) return b.fitnessBand - a.fitnessBand;
    if (b.priceRank !== a.priceRank) return b.priceRank - a.priceRank;
    if (b.fitness !== a.fitness) return b.fitness - a.fitness;
    if (a.sameEngine !== b.sameEngine) return a.sameEngine ? -1 : 1;
    return a.address.localeCompare(b.address);
  });

  const avail = evaluated.filter((c) => c.available);

  // Strict Preset-First check: active preset binding wins unless recommendOnly is set or binding is broken/unavailable/incompatible
  const curValid = Boolean(currentRaw && currentResolved.status === 'ok' && currentResolved.matched);
  const curKind = curValid ? String(currentResolved.kind || 'unknown').toLowerCase() : 'unknown';
  const curTier = curValid ? String(currentResolved.tier || 'unknown').toLowerCase() : 'unknown';
  const curPrice = curValid ? String(currentResolved.price_class || 'unknown').toLowerCase() : 'unknown';
  const curKindCompatible = curValid && (
    targetKind === 'image'
      ? (curKind === 'image' || curKind === 'unknown' || /\bvision\b|\bimage\b/i.test(currentResolved.strengths || ''))
      : (curKind !== 'image' || isMultimodalTextCapable(currentResolved, true))
  );
  const curEnv = curValid ? resolveEnvForBinding(currentRaw, registry, { envKeys }) : { envKey: null, envPresent: null };
  const curCli = curValid ? cliForModel(currentResolved.matched, currentResolved.model_engine, probes, registry) : { cli_id: null, cli_present: null };
  const curEngineReachable = curValid ? isEngineReachable(currentResolved.model_engine, registry, enginesRows, cliMap) : false;
  const curAvailable = curValid
    && currentResolved.model_status !== 'absent'
    && curEngineReachable
    && !(curEnv.envKey && curEnv.envPresent === false)
    && !(curCli.cli_id && curCli.cli_present === false);

  let winner = null;
  let fallbackChain = [];
  let winnerReason = 'no available candidate';
  let anomaly = null;

  if (!o.recommendOnly && curValid && curKindCompatible && curAvailable) {
    const matchedLower = currentResolved.matched.toLowerCase();
    const evalHit = avail.find((c) => c.address.toLowerCase() === matchedLower);
    winner = evalHit || {
      address: currentResolved.matched || stripEffort(currentRaw),
      engine: currentResolved.model_engine || engine,
      kind: curKind,
      tier: curTier === 'pro' ? 'heavy' : (curTier === 'unknown' ? 'standard' : curTier),
      transport: currentResolved.transport || 'unknown',
      price_class: curPrice,
      fitness: 100,
      available: true,
      reason: 'active preset (' + resolved.preset + ') binding',
    };
    winnerReason = 'active preset (' + resolved.preset + ') binding';
    fallbackChain = avail
      .filter((c) => c.address.toLowerCase() !== winner.address.toLowerCase())
      .slice(0, 4)
      .map((c) => ({
        address: c.address,
        transport: c.transport,
        price_class: c.price_class,
        tier: c.tier,
      }));
  } else {
    winner = avail[0] || null;
    fallbackChain = avail.slice(1, 5).map((c) => ({
      address: c.address,
      transport: c.transport,
      price_class: c.price_class,
      tier: c.tier,
    }));
    winnerReason = winner ? ('selected by fitness(' + winner.fitness + ') + price_class(' + winner.price_class + '): ' + winner.reason) : 'no available candidate';

    // Anomaly detection comparing configured preset node/helper against optimal choice
    if (!winner) {
      anomaly = { kind: 'no_available_model', severity: 'error', current: currentRaw, recommended: null, detail: 'no available candidate matches kind=' + targetKind + ' for ' + engine + '.' + node };
    } else if (!currentRaw || currentResolved.status === 'missing' || currentResolved.status === 'not_found') {
      anomaly = { kind: 'broken_binding', severity: 'error', current: currentRaw || null, recommended: winner.address, detail: 'preset binding for ' + engine + '.' + node + ' is ' + (currentResolved.status || 'missing') };
    } else if (currentResolved.status === 'ok') {
      if (curEnv.envKey && curEnv.envPresent === false) {
        anomaly = { kind: 'missing_key', severity: 'error', current: currentResolved.matched, recommended: winner.address, detail: 'missing env key ' + curEnv.envKey + ' for ' + currentResolved.matched };
      } else if (curCli.cli_id && curCli.cli_present === false) {
        anomaly = { kind: 'cli_absent', severity: 'error', current: currentResolved.matched, recommended: winner.address, detail: 'missing CLI ' + curCli.cli_id + ' for ' + currentResolved.matched };
      } else if (!curEngineReachable || currentResolved.model_status === 'absent') {
        anomaly = { kind: 'engine_unavailable', severity: 'error', current: currentResolved.matched, recommended: winner.address, detail: 'engine/model unavailable for ' + currentResolved.matched };
      } else if (!curKindCompatible) {
        anomaly = { kind: 'kind_mismatch', severity: 'error', current: currentResolved.matched, recommended: winner.address, detail: 'kind mismatch on ' + engine + '.' + node + ': expected ' + targetKind + ', got ' + curKind };
      } else if (priceClassRank(curPrice, false) < 3 && winner.priceRank >= 3) {
        anomaly = { kind: 'over_provisioned', severity: 'warning', current: currentResolved.matched, recommended: winner.address, detail: 'paid ' + curPrice + ' model "' + currentResolved.matched + '" configured while ' + winner.price_class + ' "' + winner.address + '" is available' };
      } else if ((node === 'Spec' || node === 'Core') && curTier === 'light' && tierRank(winner.tier) >= 2) {
        anomaly = { kind: 'under_provisioned', severity: 'warning', current: currentResolved.matched, recommended: winner.address, detail: 'light tier model "' + currentResolved.matched + '" on ' + node };
      }
    }
  }

  return {
    ok: Boolean(winner),
    engine,
    preset: resolved.preset,
    node,
    profile: profileDef ? profileDef.id : (o.profile || null),
    address: winner ? winner.address : null,
    effort: winner ? currentEffort : null,
    transport: winner ? winner.transport : null,
    price_class: winner ? winner.price_class : null,
    tier: winner ? winner.tier : null,
    reason: winnerReason,
    trail: evaluated.slice(0, 6).map((c) => ({
      address: c.address, fitness: c.fitness, price_class: c.price_class,
      tier: c.tier, kind: c.kind, transport: c.transport, available: c.available, reason: c.reason,
    })),
    fallbackChain,
    anomaly,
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
    write(path.join(root, '.fixture', '.state', 'go-cost-models.json'), JSON.stringify({ fetchedAt: 'fixture', models: { 'deepseek-v4.1-flash': { input: 1 } } }));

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

    // optimality diagnostics & --resolve: kindMismatch, overProvisioned, underProvisioned, 0-token resolve
    const badKindReg = JSON.parse(JSON.stringify(fixtureRegistry));
    badKindReg.models.push(
      { address: 'opencode-go/img-only', engine: 'opencode', kind: 'image', tier: 'light', price_class: 'subscription', status: 'available' },
      { address: 'opencode-go/heavy-sub', engine: 'opencode', kind: 'text', tier: 'heavy', price_class: 'subscription', strengths: 'reasoning, architecture, code', status: 'available' }
    );
    badKindReg.harness_presets.fixture.presets.tier2.nodes = {
      Intent: 'opencode-go-chat/deepseek-v4.1-flash (high)',
      Spec: 'typesafe:jev-latest',
      Kit: 'qwen-subscription/qwen3.8-flash',
      Run: 'opencode-go/img-only',
      Core: 'openrouter:deepseek/deepseek-v4-flash',
    };
    const badKindFile = path.join(root, 'project', 'config', 'models-opt.json');
    write(badKindFile, JSON.stringify(badKindReg, null, 2));
    const optAudit = auditPreset({ root, registryPath: badKindFile, engine: 'fixture', probe: false });
    ok('optimality: detects image model on text node (kindMismatch)',
      optAudit.ok === false && optAudit.optimality.kindMismatches.some((m) => m.target === 'Run' && m.actualKind === 'image'),
      JSON.stringify(optAudit.optimality.kindMismatches));
    ok('optimality: detects underProvisioned light model on Spec',
      optAudit.optimality.underProvisioned.some((u) => u.node === 'Spec'),
      JSON.stringify(optAudit.optimality.underProvisioned));
    ok('optimality: detects overProvisioned external model on Core when subscription exists',
      optAudit.optimality.overProvisioned.some((o) => o.node === 'Core'),
      JSON.stringify(optAudit.optimality.overProvisioned));

    const resolvedRun = resolveOptimalModel({ root, registryPath: badKindFile, engine: 'fixture', node: 'Run', noProbe: true });
    ok('resolveOptimalModel: selects non-image subscription model for Run and flags kind_mismatch anomaly',
      resolvedRun.ok === true && resolvedRun.address && resolvedRun.address !== 'opencode-go/img-only'
      && resolvedRun.price_class === 'subscription' && resolvedRun.anomaly && resolvedRun.anomaly.kind === 'kind_mismatch'
      && Array.isArray(resolvedRun.fallbackChain) && Array.isArray(resolvedRun.trail),
      JSON.stringify({ address: resolvedRun.address, price_class: resolvedRun.price_class, anomaly: resolvedRun.anomaly }));

    const resolvedImg = resolveOptimalModel({ root, registryPath: badKindFile, engine: 'fixture', node: 'Run', kind: 'image', noProbe: true });
    ok('resolveOptimalModel: selects image model when kind=image',
      resolvedImg.ok === true && resolvedImg.address === 'opencode-go/img-only',
      JSON.stringify(resolvedImg));

    // CLI: --check --json exits 2 on the repaired fixture? No: complete now, so 0 with JSON.
    const cli = (args) => spawnSync(process.execPath, [__filename].concat(args), {
      encoding: 'utf8', cwd: root, timeout: 60000, windowsHide: true,
    });
    let run = cli(['--resolve', '--engine', 'fixture', '--node', 'Run', '--json', '--root', root, '--registry', badKindFile]);
    let resParsed = null;
    try { resParsed = JSON.parse(run.stdout); } catch { resParsed = null; }
    ok('cli --resolve --json: exit 0 and returns address, transport, price_class, fallbackChain',
      run.status === 0 && Boolean(resParsed) && resParsed.ok === true && typeof resParsed.address === 'string' && Array.isArray(resParsed.fallbackChain),
      'status ' + run.status + ' ' + firstLine(run.stderr));
    run = cli(['--check', '--json', '--root', root, '--engine', 'fixture', '--no-probe']);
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

    // --set-preset (dry-run and --apply) on isolated temp fixture
    const setPresetFile = path.join(dir, 'set-preset-models.json');
    const setPresetObj = {
      harness_presets: {
        fixture: {
          active_preset: 'default',
          presets: {
            default: {
              nodes: { Intent: 'm1 (low)', Spec: 'm1 (medium)', Kit: 'm1 (medium)', Run: 'm1 (low)', Core: 'm1 (medium)' },
              helpers: { Broker: 'm1', Archivist: 'm1', Describer: 'm1', Plumb: 'm1', Executor: 'm1' },
            },
            tier2: {
              nodes: { Intent: 'm1 (low)', Spec: 'm1 (high)', Kit: 'm1 (medium)', Run: 'm1 (low)', Core: 'm1 (medium)' },
              helpers: { Broker: 'openrouter:deepseek/deepseek-v4-flash', Archivist: 'subq:subq-savant-1.4', Describer: 'opencode-go/muse-ember-1.1', Plumb: 'subq:subq-snap-1.3', Executor: 'opencode-go/muse-ember-1.1' },
            },
          },
        },
      },
    };
    fs.writeFileSync(setPresetFile, JSON.stringify(setPresetObj, null, 2) + NL, 'utf8');
    run = cli(['--set-preset', 'tier2', '--engine', 'fixture', '--json', '--root', root, '--registry', setPresetFile]);
    let spDry = null;
    try { spDry = JSON.parse(run.stdout); } catch { spDry = null; }
    ok('cli --set-preset (dry): exit 0, applied=false, shows nodes+helpers',
      run.status === 0 && Boolean(spDry) && spDry.ok === true && spDry.applied === false
      && spDry.from_preset === 'default' && spDry.to_preset === 'tier2'
      && Boolean(spDry.nodes) && Boolean(spDry.helpers)
      && JSON.parse(fs.readFileSync(setPresetFile, 'utf8')).harness_presets.fixture.active_preset === 'default',
      'status ' + run.status + ' ' + firstLine(run.stderr));
    run = cli(['--set-preset', 'tier2', '--engine', 'fixture', '--apply', '--json', '--root', root, '--registry', setPresetFile]);
    let spApp = null;
    try { spApp = JSON.parse(run.stdout); } catch { spApp = null; }
    ok('cli --set-preset --apply: exit 0, applied=true, updates active_preset',
      run.status === 0 && Boolean(spApp) && spApp.ok === true && spApp.applied === true
      && spApp.to_preset === 'tier2'
      && JSON.parse(fs.readFileSync(setPresetFile, 'utf8')).harness_presets.fixture.active_preset === 'tier2',
      'status ' + run.status + ' ' + firstLine(run.stderr));

    // Preset-First 4-mode (default, tier2, tier3, custom) for 5 nodes + 5 helpers + multimodal muse-ember-1.1
    const pfReg = JSON.parse(JSON.stringify(fixtureRegistry));
    pfReg.models.push(
      { address: 'opencode-go/muse-ember-1.1', engine: 'opencode', kind: 'image', tier: 'light', strengths: 'multimodal, text, code, vision, image-caption, ultra-low-cost', price_class: 'subscription', transport: 'harness', status: 'available' },
      { address: 'opencode-go/heavy-sub', engine: 'opencode', kind: 'text', tier: 'heavy', strengths: 'reasoning, architecture, code', price_class: 'subscription', transport: 'harness', status: 'available' }
    );
    pfReg.harness_presets.fixture.presets = {
      default: {
        nodes: {
          Intent: 'opencode-go/muse-ember-1.1 (low)',
          Spec: 'opencode-go/muse-ember-1.1 (medium)',
          Kit: 'opencode-go/muse-ember-1.1 (low)',
          Run: 'opencode-go/muse-ember-1.1 (low)',
          Core: 'opencode-go/muse-ember-1.1 (medium)',
        },
        helpers: {
          Broker: 'opencode-go/muse-ember-1.1',
          Archivist: 'qwen-subscription/qwen3.8-flash',
          Describer: 'opencode-go/muse-ember-1.1',
          Plumb: 'typesafe:jev-latest',
          Executor: 'opencode-go/muse-ember-1.1',
        },
      },
      tier2: {
        nodes: {
          Intent: 'qwen-subscription/qwen3.8-flash (low)',
          Spec: 'opencode-go/heavy-sub (high)',
          Kit: 'qwen-subscription/qwen3.8-flash (medium)',
          Run: 'opencode-go-chat/deepseek-v4.1-flash (high)',
          Core: 'opencode-go/heavy-sub (high)',
        },
        helpers: {
          Broker: 'qwen-subscription/qwen3.8-flash',
          Archivist: 'opencode-go/heavy-sub',
          Describer: 'opencode-go/muse-ember-1.1',
          Plumb: 'typesafe:jev-latest',
          Executor: 'qwen-subscription/qwen3.8-flash',
        },
      },
      tier3: {
        nodes: {
          Intent: 'opencode-go/heavy-sub (medium)',
          Spec: 'opencode-go/heavy-sub (high)',
          Kit: 'opencode-go/heavy-sub (medium)',
          Run: 'opencode-go/heavy-sub (high)',
          Core: 'opencode-go/heavy-sub (high)',
        },
        helpers: {
          Broker: 'opencode-go/heavy-sub',
          Archivist: 'opencode-go/heavy-sub',
          Describer: 'opencode-go/muse-ember-1.1',
          Plumb: 'typesafe:jev-latest',
          Executor: 'opencode-go/heavy-sub',
        },
      },
      custom: {
        nodes: {
          Intent: 'qwen-subscription/qwen3.8-flash (low)',
          Spec: 'opencode-go-chat/deepseek-v4.1-flash (high)',
          Kit: 'qwen-subscription/qwen3.8-flash (medium)',
          Run: 'opencode-go/muse-ember-1.1 (low)',
          Core: 'opencode-go/heavy-sub (high)',
        },
        helpers: {
          Broker: 'opencode-go/muse-ember-1.1',
          Archivist: 'opencode-go/heavy-sub',
          Describer: 'opencode-go/muse-ember-1.1',
          Plumb: 'typesafe:jev-latest',
          Executor: 'qwen-subscription/qwen3.8-flash',
        },
      },
    };
    const pfFile = path.join(root, 'project', 'config', 'models-pf.json');
    write(pfFile, JSON.stringify(pfReg, null, 2));

    for (const presetName of ['default', 'tier2', 'tier3', 'custom']) {
      const pObj = pfReg.harness_presets.fixture.presets[presetName];
      for (const n of NODES) {
        const expected = stripEffort(pObj.nodes[n]);
        const r = resolveOptimalModel({ root, registryPath: pfFile, engine: 'fixture', preset: presetName, node: n, noProbe: true });
        ok('preset-first ' + presetName + ' node ' + n + ' selects configured binding without anomaly',
          r.ok === true && r.address === expected && r.anomaly === null && r.reason.indexOf('active preset') === 0,
          JSON.stringify({ preset: presetName, node: n, got: r.address, expected, anomaly: r.anomaly, reason: r.reason }));
      }
      for (const h of HELPER_NODES) {
        const expected = stripEffort(pObj.helpers[h]);
        const r = resolveOptimalModel({
          root, registryPath: pfFile, engine: 'fixture', preset: presetName, node: h,
          probe: { cli: [], envKeys: { TYPESAFE_API_KEY: { present: true }, SUBQ_API_KEY: { present: true }, OPENROUTER_API_KEY: { present: true } } },
        });
        ok('preset-first ' + presetName + ' helper ' + h + ' selects configured binding without anomaly',
          r.ok === true && r.address === expected && r.anomaly === null && r.reason.indexOf('active preset') === 0,
          JSON.stringify({ preset: presetName, helper: h, got: r.address, expected, anomaly: r.anomaly, reason: r.reason }));
      }
    }
    const rMissingKey = resolveOptimalModel({
      root, registryPath: pfFile, engine: 'fixture', preset: 'default', node: 'Plumb',
      probe: { cli: [], envKeys: { TYPESAFE_API_KEY: { present: false } } },
    });
    ok('preset-first falls back with missing_key anomaly when preset binding env key is absent',
      rMissingKey.ok === true && rMissingKey.address !== 'typesafe:jev-latest' && rMissingKey.anomaly && rMissingKey.anomaly.kind === 'missing_key',
      JSON.stringify({ address: rMissingKey.address, anomaly: rMissingKey.anomaly }));
    const rAliasDesc = resolveOptimalModel({ root, registryPath: pfFile, engine: 'fixture', preset: 'tier2', node: 'asset-describer', noProbe: true });
    ok('preset-first helper alias asset-describer -> Describer',
      rAliasDesc.ok === true && rAliasDesc.node === 'Describer' && rAliasDesc.address === 'opencode-go/muse-ember-1.1' && rAliasDesc.anomaly === null,
      JSON.stringify(rAliasDesc));
    const rAliasExec = resolveOptimalModel({ root, registryPath: pfFile, engine: 'fixture', preset: 'tier2', node: 'verifier', noProbe: true });
    ok('preset-first helper alias verifier -> Executor',
      rAliasExec.ok === true && rAliasExec.node === 'Executor' && rAliasExec.address === 'qwen-subscription/qwen3.8-flash' && rAliasExec.anomaly === null,
      JSON.stringify(rAliasExec));
    const rRec = resolveOptimalModel({ root, registryPath: pfFile, engine: 'fixture', preset: 'default', node: 'Run', recommendOnly: true, noProbe: true });
    ok('recommendOnly bypasses preset-first and ranks by fitness',
      rRec.ok === true && rRec.reason.indexOf('selected by fitness') === 0,
      JSON.stringify({ address: rRec.address, reason: rRec.reason }));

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

const VALID_PRESET_MODES = ['default', 'tier2', 'tier3', 'custom'];

function setPreset(opts) {
  const o = opts || {};
  const root = resolveRoot(o);
  const regFile = registryFileFor(root, o.registryPath);
  const regRead = readJsonFile(regFile);
  if (!regRead.ok || !isPlainObject(regRead.data)) {
    return { ok: false, applied: false, error: regRead.error || 'unreadable registry' };
  }
  const reg = regRead.data;
  const engine = o.engine ? String(o.engine).trim() : null;
  if (!engine) {
    return { ok: false, applied: false, error: '--engine <id> is required with --set-preset' };
  }
  const toPreset = o.setPreset ? String(o.setPreset).trim() : null;
  if (!toPreset || !VALID_PRESET_MODES.includes(toPreset)) {
    return { ok: false, applied: false, error: 'preset must be one of: ' + VALID_PRESET_MODES.join(', ') };
  }
  const hp = isPlainObject(reg.harness_presets) ? reg.harness_presets : {};
  if (!isPlainObject(hp[engine])) {
    return { ok: false, applied: false, error: 'unknown engine in harness_presets: ' + engine };
  }
  const engBlock = hp[engine];
  const fromPreset = typeof engBlock.active_preset === 'string' ? engBlock.active_preset : 'default';
  const presets = isPlainObject(engBlock.presets) ? engBlock.presets : {};
  if (!isPlainObject(presets[toPreset])) {
    return { ok: false, applied: false, error: 'preset "' + toPreset + '" not found for engine "' + engine + '"' };
  }
  const targetPreset = presets[toPreset];
  const nodes = isPlainObject(targetPreset.nodes) ? targetPreset.nodes : {};
  const helpers = isPlainObject(targetPreset.helpers) ? targetPreset.helpers : {};

  if (!o.apply) {
    return {
      ok: true,
      engine,
      from_preset: fromPreset,
      to_preset: toPreset,
      applied: false,
      nodes,
      helpers,
    };
  }

  engBlock.active_preset = toPreset;
  fs.writeFileSync(regFile, JSON.stringify(reg, null, 2) + NL, 'utf8');

  let sync = { skipped: true };
  const syncCandidates = [
    path.join(__dirname, 'sync-node-models.cjs'),
    path.join(root, '.forma', 'scripts', 'sync-node-models.cjs'),
  ];
  const syncScript = syncCandidates.find((p) => fs.existsSync(p));
  if (syncScript && fs.existsSync(path.join(root, 'project', 'config', 'PROJECT.md'))) {
    const syncRes = spawnSync(process.execPath, [syncScript, '--apply', '--root', root], {
      encoding: 'utf8',
      cwd: root,
      windowsHide: true,
    });
    sync = { ok: syncRes.status === 0, status: syncRes.status };
  }

  return {
    ok: true,
    engine,
    from_preset: fromPreset,
    to_preset: toPreset,
    applied: true,
    nodes,
    helpers,
    sync,
  };
}

function parseArgs(argv) {
  const opts = {
    mode: null, json: false, apply: false, dryRun: false, noProbe: false, liveProbe: false, recommendOnly: false,
    engine: null, preset: null, setPreset: null, node: null, profile: null, kind: null, tier: null,
    root: null, registry: null, timeoutMs: null, selfTest: false, help: false,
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
    else if (arg === '--resolve') opts.mode = 'resolve';
    else if (arg === '--set-preset') { opts.mode = 'set-preset'; opts.setPreset = value(); }
    else if (arg === '--json') opts.json = true;
    else if (arg === '--apply') opts.apply = true;
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--no-probe') opts.noProbe = true;
    else if (arg === '--live-probe') opts.liveProbe = true;
    else if (arg === '--recommend') opts.recommendOnly = true;
    else if (arg === '--engine') opts.engine = value();
    else if (arg === '--preset') opts.preset = value();
    else if (arg === '--node') opts.node = value();
    else if (arg === '--profile') opts.profile = value();
    else if (arg === '--kind') opts.kind = value();
    else if (arg === '--tier') opts.tier = value();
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
    const probeBits = (report.probes.cli || []).map((c) => c.id + '=' + (c.ok ? 'ok' : (c.binaryPresent ? 'present' : 'absent')) + (c.latency_ms !== null && c.latency_ms !== undefined ? ' ' + c.latency_ms + 'ms' : '') + (c.ok ? ' ' + c.modelCount + ' models' : ''));
    const cacheTag = report.probes.cached ? ' [cached: broker-index]' : '';
    console.log('  probes' + cacheTag + ': ' + (probeBits.join('; ') || 'none'));
    const envBits = Object.entries(report.probes.envKeys || {}).map(([name, v]) => name + '=' + (v.present ? 'present' : 'absent'));
    if (envBits.length) console.log('  env keys (names only): ' + envBits.join(', '));
  } else {
    console.log('  probes: skipped');
  }
}

async function main(argv) {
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
    process.stderr.write('broker-preset: a mode is required (--check, --repair, --resolve, --probe or --self-test)' + NL + USAGE + NL);
    return 1;
  }
  const baseOpts = {};
  if (opts.root) baseOpts.root = opts.root;
  if (opts.engine) baseOpts.engine = opts.engine;
  if (opts.preset) baseOpts.preset = opts.preset;
  if (opts.node) baseOpts.node = opts.node;
  if (opts.profile) baseOpts.profile = opts.profile;
  if (opts.kind) baseOpts.kind = opts.kind;
  if (opts.tier) baseOpts.tier = opts.tier;
  if (opts.registry) baseOpts.registryPath = opts.registry;
  if (opts.timeoutMs !== null) baseOpts.timeoutMs = opts.timeoutMs;
  if (opts.noProbe) baseOpts.probe = false;
  if (opts.recommendOnly) baseOpts.recommendOnly = true;
  if (opts.setPreset) baseOpts.setPreset = opts.setPreset;

  if (opts.mode === 'set-preset') {
    const res = setPreset(Object.assign({}, baseOpts, { apply: opts.apply === true && !opts.dryRun }));
    if (opts.json) {
      console.log(JSON.stringify(res, null, 2));
    } else if (res.ok) {
      console.log('broker-preset set-preset: engine=' + res.engine + ' from=' + res.from_preset + ' to=' + res.to_preset + ' applied=' + res.applied);
      for (const n of NODES) console.log('  node ' + n + ': ' + (res.nodes[n] || 'unset'));
      for (const [hk, hv] of Object.entries(res.helpers || {})) console.log('  helper ' + hk + ': ' + hv);
    } else {
      process.stderr.write('broker-preset set-preset: ' + (res.error || 'failed') + NL);
    }
    return res.ok ? 0 : 2;
  }

  if (opts.mode === 'resolve') {
    const res = resolveOptimalModel(baseOpts);
    if (opts.json) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.log('broker-preset resolve: ok=' + res.ok + ' engine=' + (res.engine || 'unknown') + ' node=' + (res.node || 'Run') + ' address=' + (res.address || 'none') + ' price_class=' + (res.price_class || 'unknown') + ' effort=' + (res.effort || 'unknown'));
      if (res.reason) console.log('  reason: ' + res.reason);
      if (res.anomaly) console.log('  anomaly [' + res.anomaly.severity + '] ' + res.anomaly.kind + ': ' + res.anomaly.detail);
    }
    return res.ok ? 0 : 2;
  }

  if (opts.mode === 'check') {
    if (!opts.noProbe) {
      const checkRoot = resolveRoot(baseOpts);
      const regRead = readJsonFile(registryFileFor(checkRoot, baseOpts.registryPath));
      const reg = regRead.ok && isPlainObject(regRead.data) ? regRead.data : null;
      if (opts.liveProbe) {
        baseOpts.probe = await probeResourcesAsync(baseOpts);
      } else {
        const cached = probesFromBrokerIndex(checkRoot, reg);
        if (cached) {
          baseOpts.probe = cached;
        } else {
          baseOpts.probe = await probeResourcesAsync(baseOpts);
        }
      }
    }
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
    const probes = await probeResourcesAsync(baseOpts);
    if (opts.json) {
      console.log(JSON.stringify(probes, null, 2));
    } else {
      for (const entry of probes.cli) {
        console.log(entry.id + ': ' + (entry.ok ? 'ok ' + entry.latency_ms + 'ms ' + entry.modelCount + ' models' : (entry.binaryPresent ? 'present ' + entry.latency_ms + 'ms' : 'absent') + ' (' + (entry.error || 'unknown') + ')'));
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
  probeResourcesAsync,
  probesFromBrokerIndex,
  resolvePresenceBin,
  repairPreset,
  repairOnNodeError,
  resolveOptimalModel,
  setPreset,
  classifyError,
  selftest,
  NODES,
  DEFAULT_ENV_KEYS,
};

if (require.main === module) {
  main(process.argv.slice(2)).then((code) => process.exit(code));
}
