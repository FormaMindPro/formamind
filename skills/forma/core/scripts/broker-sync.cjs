#!/usr/bin/env node
'use strict';

/**
 * broker-sync.cjs - model-free environment and external model catalog indexer for Broker.
 *
 * Scans installed CLIs, .env API key booleans and sanitized hostnames, plus live model
 * catalogs (OpenCode CLI verbose models, OpenRouter public /api/v1/models, Antigravity
 * CLI models, local Ollama if installed, and cached Go-Cost allowance), writes a compact
 * machine index `.forma/living/broker-index.json` with a 3-tier fallback ladder per
 * spectrum (Tier 1 preset -> Tier 2 cheap/free online -> Tier 3 local fallback) and a diff
 * against the previous snapshot. No LLM calls; secrets never enter outputs (prohibition 15).
 *
 * Usage:
 *   node .forma/scripts/broker-sync.cjs --sync [--ttl-hours 12] [--force] [--no-net] [--json] [--root <dir>]
 *   node .forma/scripts/broker-sync.cjs --bg [--ttl-hours 12] [--root <dir>]
 *   node .forma/scripts/broker-sync.cjs --repair [--apply] [--json] [--root <dir>]
 *   node .forma/scripts/broker-sync.cjs --self-test
 *
 * Code ASCII (prohibition 19); no project traces (prohibition 16).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const https = require('https');
const { spawn, spawnSync } = require('child_process');
const { acquireLock, releaseLock, transferLock, isPidAlive } = require('./lease-lock.cjs');

const ROOT = path.resolve(__dirname, '../..');
const DEFAULT_TTL_HOURS = 12;
const REGISTRY_WRITE_TTL_MS = 24 * 3600 * 1000;
const STALE_LOCK_MS = 10 * 60 * 1000;
const EXTRA_CLI_BINS = ['ollama', 'openrouter', 'gemini'];
const TRACKED_ENV_KEYS = ['SUBQ_API_KEY', 'TYPESAFE_API_KEY', 'OPENCODE_GO_API_KEY'];

function parseArgs(argv) {
  const o = { sync: false, bg: false, bgWorker: false, repair: false, apply: false, force: false, noNet: false, json: false, selfTest: false, ttlHours: DEFAULT_TTL_HOURS, root: null };
  for (let i = 0; i < argv.length; i += 1) {
    const v = argv[i];
    if (v === '--sync') o.sync = true;
    else if (v === '--bg') o.bg = true;
    else if (v === '--bg-worker') o.bgWorker = true;
    else if (v === '--repair') o.repair = true;
    else if (v === '--apply') o.apply = true;
    else if (v === '--force') o.force = true;
    else if (v === '--no-net') o.noNet = true;
    else if (v === '--json') o.json = true;
    else if (v === '--self-test') o.selfTest = true;
    else if (v === '--ttl-hours') o.ttlHours = Math.max(0, Number(argv[++i]) || DEFAULT_TTL_HOURS);
    else if (v === '--root') o.root = argv[++i];
    else { console.error('broker-sync: unknown argument ' + v); process.exit(1); }
  }
  if (!o.sync && !o.bg && !o.repair && !o.selfTest) o.sync = true;
  return o;
}

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

function indexPathFor(root) {
  return path.join(root, '.forma', 'living', 'broker-index.json');
}

function lockPathFor(root) {
  return path.join(root, '.forma', 'dashboard', '.cache', 'broker-sync.lock');
}

function isFresh(file, ttlHours) {
  if (!ttlHours || ttlHours <= 0) return false;
  try {
    const st = fs.statSync(file);
    return (Date.now() - st.mtimeMs) < ttlHours * 3600 * 1000;
  } catch {
    return false;
  }
}

function probeOllama(runner) {
  const exec = typeof runner === 'function' ? runner : (bin, args) => spawnSync(bin, args, { encoding: 'utf8', shell: true, timeout: 4000, windowsHide: true });
  const verRes = exec('ollama', ['--version']);
  const combined = String((verRes && verRes.stdout) || '') + '\n' + String((verRes && verRes.stderr) || '');
  const verMatch = /ollama version is\s+([^\r\n]+)/i.exec(combined);
  const firstNonWarn = combined.split(/\r?\n/).map((l) => l.trim()).find((l) => l && !/^warning:/i.test(l) && !/could not connect/i.test(l));
  const binaryPresent = Boolean((verRes && verRes.status === 0) || verMatch || /ollama version/i.test(combined));
  if (!binaryPresent) return null;
  const version = verMatch ? verMatch[1].trim().slice(0, 64) : (firstNonWarn ? firstNonWarn.slice(0, 64) : 'present');
  const listRes = exec('ollama', ['list']);
  const listErr = String((listRes && listRes.stderr) || '');
  const daemonRunning = Boolean(listRes && listRes.status === 0 && !/could not connect/i.test(listErr));
  const models = [];
  if (daemonRunning) {
    for (const raw of String((listRes && listRes.stdout) || '').split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || /^NAME\b/i.test(line)) continue;
      const name = line.split(/\s+/)[0];
      if (name) models.push(name);
    }
  }
  return { id: 'ollama', found: true, binaryPresent: true, daemonRunning, version, models };
}

function probeExtraClis(opts) {
  const o = opts || {};
  const out = [];
  for (const bin of EXTRA_CLI_BINS) {
    if (bin === 'ollama') {
      const ol = probeOllama(o._mockOllama);
      if (ol) out.push(ol);
      continue;
    }
    const r = spawnSync(bin, ['--version'], { encoding: 'utf8', shell: true, timeout: 4000, windowsHide: true });
    if (r.status === 0) {
      const txt = String(r.stdout || r.stderr || '').trim().split(/\r?\n/)[0] || 'present';
      out.push({ id: bin, found: true, binaryPresent: true, version: txt.slice(0, 64) });
    }
  }
  return out;
}

function parseOpencodeVerbose(raw) {
  const models = [];
  const lines = String(raw || '').split(/\r?\n/);
  let curAddr = null;
  let buf = [];
  let depth = 0;
  const flush = () => {
    if (!curAddr || !buf.length) return;
    try {
      const obj = JSON.parse(buf.join('\n'));
      const costIn = Number(obj && obj.cost && obj.cost.input);
      const costOut = Number(obj && obj.cost && obj.cost.output);
      const free = Number.isFinite(costIn) && Number.isFinite(costOut) && costIn === 0 && costOut === 0;
      const inp = (obj && obj.capabilities && obj.capabilities.input) || {};
      const providerID = String((obj && obj.providerID) || curAddr.split('/')[0] || '');
      models.push({
        address: curAddr,
        provider: providerID,
        id: String((obj && obj.id) || curAddr.slice(providerID.length + 1)),
        name: String((obj && obj.name) || curAddr),
        source: 'opencode',
        priceClass: providerID === 'opencode-go' ? 'subscription' : (free ? 'free' : 'metered'),
        free,
        priceIn1M: Number.isFinite(costIn) ? costIn : null,
        priceOut1M: Number.isFinite(costOut) ? costOut : null,
        context: (obj && obj.limit && obj.limit.context) || null,
        output: (obj && obj.limit && obj.limit.output) || null,
        vision: Boolean(inp.image),
        video: Boolean(inp.video),
        pdf: Boolean(inp.pdf),
        reasoning: Boolean(obj && obj.capabilities && obj.capabilities.reasoning),
        status: String((obj && obj.status) || 'active')
      });
    } catch { /* skip partial entry */ }
    curAddr = null;
    buf = [];
    depth = 0;
  };
  for (const line of lines) {
    if (depth === 0 && /^[a-z0-9_~-]+\/\S+$/i.test(line.trim())) {
      curAddr = line.trim();
      buf = [];
      continue;
    }
    if (curAddr) {
      for (const ch of line) {
        if (ch === '{') depth += 1;
        else if (ch === '}') depth -= 1;
      }
      buf.push(line);
      if (depth <= 0 && buf.length) flush();
    }
  }
  return models;
}

function fetchOpencodeCatalog() {
  const t0 = Date.now();
  const r = spawnSync('opencode', ['models', '--verbose'], { encoding: 'utf8', shell: true, timeout: 18000, windowsHide: true, maxBuffer: 16 * 1024 * 1024 });
  if (r.status !== 0 || !r.stdout) {
    return { ok: false, ms: Date.now() - t0, error: String(r.stderr || 'opencode failed').trim().slice(0, 140), models: [] };
  }
  const models = parseOpencodeVerbose(r.stdout);
  return { ok: true, ms: Date.now() - t0, count: models.length, models };
}

function parseOpenRouterPayload(raw) {
  const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
  const list = Array.isArray(data && data.data) ? data.data : [];
  return list.map((m) => {
    const id = String((m && m.id) || '');
    const pIn = Number(m && m.pricing && m.pricing.prompt);
    const pOut = Number(m && m.pricing && m.pricing.completion);
    const in1M = Number.isFinite(pIn) ? Math.round(pIn * 1e6 * 10000) / 10000 : null;
    const out1M = Number.isFinite(pOut) ? Math.round(pOut * 1e6 * 10000) / 10000 : null;
    const free = (in1M === 0 && out1M === 0) || /:free$/i.test(id);
    const mods = Array.isArray(m && m.architecture && m.architecture.input_modalities) ? m.architecture.input_modalities : [];
    return {
      address: 'openrouter:' + id,
      provider: 'openrouter',
      id,
      name: String((m && m.name) || id),
      source: 'openrouter',
      priceClass: free ? 'free' : 'metered',
      free,
      priceIn1M: in1M,
      priceOut1M: out1M,
      context: Number((m && m.context_length) || 0) || null,
      vision: mods.includes('image') || /-vl\b|vision/i.test(id),
      video: mods.includes('video'),
      pdf: mods.includes('file') || mods.includes('pdf'),
      reasoning: /reason|pro|opus|sonnet|r1|thinking/i.test(id)
    };
  }).filter((x) => x.id);
}

function fetchOpenRouterCatalog(timeoutMs = 12000) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const req = https.get('https://openrouter.ai/api/v1/models', { headers: { 'user-agent': 'forma-broker-sync' }, timeout: timeoutMs }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        resolve({ ok: false, ms: Date.now() - t0, error: 'HTTP ' + res.statusCode, models: [] });
        return;
      }
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        try {
          const models = parseOpenRouterPayload(Buffer.concat(chunks).toString('utf8'));
          resolve({ ok: true, ms: Date.now() - t0, count: models.length, models });
        } catch (err) {
          resolve({ ok: false, ms: Date.now() - t0, error: String(err && err.message || err), models: [] });
        }
      });
    });
    req.on('timeout', () => { req.destroy(); resolve({ ok: false, ms: Date.now() - t0, error: 'timeout', models: [] }); });
    req.on('error', (err) => { resolve({ ok: false, ms: Date.now() - t0, error: String(err && err.message || err), models: [] }); });
  });
}

function parseAgyModelsOutput(stdout) {
  const seen = new Set();
  const models = [];
  for (const raw of String(stdout || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || /^using\b/i.test(line)) continue;
    const head = line.split('\t')[0].trim();
    if (!head || seen.has(head.toLowerCase())) continue;
    seen.add(head.toLowerCase());
    models.push(head);
  }
  return models;
}

function fetchAgyModels() {
  const t0 = Date.now();
  const r = spawnSync('agy', ['models'], { encoding: 'utf8', shell: true, timeout: 10000, windowsHide: true });
  if (r.status !== 0 || !r.stdout) return { ok: false, ms: Date.now() - t0, models: [] };
  const models = parseAgyModelsOutput(r.stdout);
  return { ok: true, ms: Date.now() - t0, count: models.length, models };
}

function normalizePoolKey(address) {
  const raw = String(address || '').trim();
  const lower = raw.toLowerCase();
  if (/^openrouter[:/]+/.test(lower)) {
    return 'openrouter:' + lower.replace(/^openrouter[:/]+/, '');
  }
  return lower;
}

function mergeCatalogPools(ocModels, orModels) {
  const seen = new Map();
  for (const m of [...(ocModels || []), ...(orModels || [])]) {
    if (!m || !m.address) continue;
    const key = normalizePoolKey(m.address);
    const prev = seen.get(key);
    if (!prev) {
      seen.set(key, { ...m });
    } else {
      if (prev.priceIn1M == null && m.priceIn1M != null) prev.priceIn1M = m.priceIn1M;
      if (prev.priceOut1M == null && m.priceOut1M != null) prev.priceOut1M = m.priceOut1M;
      if (prev.context == null && m.context != null) prev.context = m.context;
      if (!prev.free && m.free) { prev.free = true; prev.priceClass = 'free'; }
      if (!prev.vision && m.vision) prev.vision = true;
      if (!prev.video && m.video) prev.video = true;
      if (!prev.pdf && m.pdf) prev.pdf = true;
      if (!prev.reasoning && m.reasoning) prev.reasoning = true;
    }
  }
  return [...seen.values()];
}

function readExtraEnvKeyPresence(root, existingKeys, names) {
  const out = { ...(existingKeys || {}) };
  const envFile = path.join(root, '.env');
  const present = new Set();
  if (fs.existsSync(envFile)) {
    try {
      for (const raw of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
        const line = raw.trim();
        if (!line || line.startsWith('#')) continue;
        const eq = line.indexOf('=');
        if (eq <= 0) continue;
        const k = line.slice(0, eq).trim();
        const v = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
        if (k && v.length > 0) present.add(k);
      }
    } catch { /* ignore */ }
  }
  for (const name of names || []) {
    if (out[name] === undefined) out[name] = present.has(name);
    else if (present.has(name)) out[name] = true;
  }
  return out;
}

function resolveActiveEngine(root, registry, cliList) {
  const enginesFile = readJson(path.join(root, '.forma', 'engines.json'), { engines: [] });
  const formaEngines = Array.isArray(enginesFile.engines) ? enginesFile.engines : [];
  const regEngines = Array.isArray(registry && registry.engines) ? registry.engines : [];
  const regMap = new Map(regEngines.filter((e) => e && e.id).map((e) => [String(e.id), e]));
  const presets = (registry && registry.harness_presets) || {};
  const cliSet = new Set((cliList || []).map((c) => c.id));

  const isEligible = (id) => {
    const fRow = formaEngines.find((r) => r && r.id === id);
    if (fRow && fRow.dormant) return false;
    const rRow = regMap.get(id);
    if (rRow && (rRow.status === 'unavailable' || rRow.status === 'asleep')) return false;
    return true;
  };

  if (cliSet.has('antigravity') && isEligible('gemini') && presets.gemini) return 'gemini';
  for (const row of formaEngines) {
    if (!row || !row.id || !isEligible(row.id)) continue;
    if (presets[row.id]) return row.id;
  }
  for (const id of Object.keys(presets)) {
    if (isEligible(id)) return id;
  }
  for (const row of formaEngines) {
    if (row && row.id && isEligible(row.id)) return row.id;
  }
  return Object.keys(presets)[0] || null;
}

function collectDeployServices(registry) {
  const providers = (registry && registry.api_providers) || {};
  const out = [];
  for (const p of Object.values(providers)) {
    if (!p || !p.id || !p.deploy || !p.deploy.health_url) continue;
    out.push({
      id: String(p.id),
      title: p.title || p.id,
      kind: p.deploy.kind || 'service',
      triggerEnv: p.deploy.trigger_env || p.env_key || null,
      healthUrl: String(p.deploy.health_url),
      composeFile: p.deploy.compose_file || null,
      startCommand: p.deploy.start_command || null,
      requires: Array.isArray(p.deploy.requires) ? p.deploy.requires : []
    });
  }
  return out;
}

function probeHttpHealth(url, timeoutMs) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    try {
      const mod = /^https:/i.test(url) ? https : http;
      const req = mod.get(url, { timeout: timeoutMs || 2000, headers: { 'user-agent': 'forma-broker-sync' } }, (res) => {
        res.resume();
        finish(res.statusCode >= 200 && res.statusCode < 300);
      });
      req.on('timeout', () => { req.destroy(); finish(false); });
      req.on('error', () => finish(false));
    } catch { finish(false); }
  });
}

async function buildServicesHealth(registry, envKeys, opts) {
  const o = opts || {};
  const services = [];
  for (const svc of collectDeployServices(registry)) {
    const keyPresent = svc.triggerEnv ? Boolean(envKeys && envKeys[svc.triggerEnv]) : false;
    let up = false;
    if (typeof o._mockServiceProbe === 'function') up = Boolean(o._mockServiceProbe(svc));
    else up = await probeHttpHealth(svc.healthUrl, o._serviceProbeTimeoutMs || 2000);
    const healthy = Boolean(keyPresent && up);
    services.push({
      id: svc.id,
      title: svc.title,
      kind: svc.kind,
      triggerEnv: svc.triggerEnv,
      keyPresent,
      up,
      healthy,
      healthUrl: svc.healthUrl,
      composeFile: svc.composeFile,
      requires: svc.requires,
      // Broker rule: present key + dead service = deploy anomaly; action is the exact recipe start command for Kit to execute.
      action: keyPresent && !up ? svc.startCommand : null
    });
  }
  return services;
}

function buildEnginesHealth(root, registry, cliList, services) {
  const enginesFile = readJson(path.join(root, '.forma', 'engines.json'), { engines: [] });
  const formaEngines = Array.isArray(enginesFile.engines) ? enginesFile.engines : [];
  const regEngines = Array.isArray(registry && registry.engines) ? registry.engines : [];
  const presets = (registry && registry.harness_presets) || {};
  const cliById = new Map((cliList || []).map((c) => [c.id, c]));
  const seenIds = new Set();
  const list = [];
  const addId = (id, fRow, rRow) => {
    if (!id || seenIds.has(id)) return;
    seenIds.add(id);
    const cli = cliById.get(id) || (id === 'gemini' ? cliById.get('antigravity') : null);
    const dormant = Boolean(fRow && fRow.dormant);
    const registryStatus = rRow ? String(rRow.status || 'unknown') : 'unknown';
    const presetBlock = presets[id] || null;
    const service = (services || []).find((s) => s && s.id === id) || null;
    const healthy = !dormant && registryStatus !== 'unavailable' && registryStatus !== 'asleep' && (Boolean(cli && cli.daemonRunning !== false) || Boolean(presetBlock) || Boolean(service && service.healthy));
    list.push({
      id,
      label: (fRow && fRow.label) || id,
      zone: (fRow && fRow.zone) || null,
      dormant,
      registryStatus,
      cliFound: Boolean(cli),
      cliVersion: cli ? (cli.version || null) : null,
      cliLayer: cli ? (cli.layer || null) : null,
      presetConfigured: Boolean(presetBlock),
      activePreset: presetBlock && presetBlock.active_preset ? presetBlock.active_preset : null,
      serviceUp: service ? Boolean(service.up) : null,
      serviceKeyPresent: service ? Boolean(service.keyPresent) : null,
      healthy,
    });
  };
  for (const fRow of formaEngines) {
    if (!fRow || !fRow.id) continue;
    addId(fRow.id, fRow, regEngines.find((r) => r && r.id === fRow.id));
  }
  for (const rRow of regEngines) {
    if (!rRow || !rRow.id) continue;
    addId(rRow.id, null, rRow);
  }
  return list;
}

function aggregateBrokerIncidents(root) {
  const file = path.join(root, '.forma', 'living', 'broker-events.jsonl');
  const out = { total: 0, recent: [], byClass: {}, byModel: {} };
  if (!fs.existsSync(file)) return out;
  let lines = [];
  try { lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l.trim()); } catch { return out; }
  const parsed = [];
  for (const line of lines) {
    try {
      const obj = JSON.parse(line);
      if (!obj || typeof obj !== 'object') continue;
      out.total += 1;
      const cls = String(obj.class || obj.kind || obj.event || 'unknown');
      out.byClass[cls] = (out.byClass[cls] || 0) + 1;
      const mdl = obj.model || obj.failedModel || obj.address || null;
      if (mdl) out.byModel[String(mdl)] = (out.byModel[String(mdl)] || 0) + 1;
      parsed.push({
        ts: obj.ts || obj.at || null,
        class: cls,
        node: obj.node || null,
        model: mdl,
        replacement: obj.replacement || null,
      });
    } catch { /* skip malformed line */ }
  }
  out.recent = parsed.slice(-10);
  return out;
}

function maybeAutoSyncRegistry(root, registryFile, registry, prevIndex, opts) {
  if (opts && opts._skipRegistryWrite) {
    return { attempted: false, ok: true, ttlHours: 24, reason: 'skipped_by_option' };
  }
  const resources = registry && registry.registry && registry.registry.resources;
  const scannedDate = (resources && resources.scanned) || (registry && registry.registry && registry.registry.updated) || null;
  let lastMs = 0;
  if (prevIndex && prevIndex.registrySync && prevIndex.registrySync.lastWriteAt) {
    const t = Date.parse(prevIndex.registrySync.lastWriteAt);
    if (Number.isFinite(t)) lastMs = Math.max(lastMs, t);
  }
  if (scannedDate && /^\d{4}-\d{2}-\d{2}$/.test(String(scannedDate))) {
    const todayStr = new Date().toISOString().slice(0, 10);
    if (String(scannedDate) === todayStr) {
      return { attempted: false, ok: true, ttlHours: 24, lastScanned: scannedDate, reason: 'ttl_fresh_24h' };
    }
    const t = Date.parse(String(scannedDate) + 'T00:00:00Z');
    if (Number.isFinite(t)) lastMs = Math.max(lastMs, t);
  }
  if (lastMs > 0 && (Date.now() - lastMs) < REGISTRY_WRITE_TTL_MS) {
    return { attempted: false, ok: true, ttlHours: 24, lastScanned: scannedDate, reason: 'ttl_fresh_24h' };
  }
  const scannerCandidates = [
    path.join(__dirname, 'resource-scanner.cjs'),
    path.join(root, '.forma', 'scripts', 'resource-scanner.cjs'),
  ];
  const scannerPath = scannerCandidates.find((p) => fs.existsSync(p));
  if (!scannerPath) {
    return { attempted: false, ok: false, ttlHours: 24, lastScanned: scannedDate, reason: 'scanner_not_found' };
  }
  try {
    const r = spawnSync(process.execPath, [scannerPath, '--scan', '--write', '--root', root, '--registry', registryFile], {
      cwd: root, encoding: 'utf8', timeout: 30000, windowsHide: true,
    });
    const nowIso = new Date().toISOString();
    return {
      attempted: true,
      ok: r.status === 0,
      ttlHours: 24,
      lastWriteAt: r.status === 0 ? nowIso : null,
      lastScanned: r.status === 0 ? nowIso.slice(0, 10) : scannedDate,
      reason: r.status === 0 ? 'updated' : ('exit_' + r.status),
    };
  } catch (err) {
    return {
      attempted: true,
      ok: false,
      ttlHours: 24,
      lastScanned: scannedDate,
      reason: String((err && err.message) || 'scanner_error').slice(0, 120),
    };
  }
}

function pickBestOnline(pool, envKeys, cliSet, filterFn) {
  const allowed = pool.filter((m) => {
    if (!filterFn(m)) return false;
    if (m.provider === 'opencode' || m.provider === 'opencode-go') return cliSet.has('opencode') || Boolean(envKeys.OPENCODE_API_KEY);
    if (m.provider === 'openrouter') return Boolean(envKeys.OPENROUTER_API_KEY);
    if (m.provider === 'deepseek') return Boolean(envKeys.DEEPSEEK_API_KEY);
    if (m.provider === 'tokenator') return Boolean(envKeys.TOKENATOR_API_KEY);
    return false;
  });
  allowed.sort((a, b) => {
    const rank = (m) => {
      if (m.provider === 'opencode-go') return 0;
      if (m.free && m.provider === 'opencode') return 1;
      if (m.free) return 2;
      if (m.priceIn1M != null && m.priceIn1M <= 0.25) return 3;
      return 4;
    };
    const r = rank(a) - rank(b);
    if (r !== 0) return r;
    const pa = a.priceIn1M != null ? a.priceIn1M : 999;
    const pb = b.priceIn1M != null ? b.priceIn1M : 999;
    if (pa !== pb) return pa - pb;
    return (b.context || 0) - (a.context || 0) || a.address.localeCompare(b.address);
  });
  return allowed.slice(0, 5).map((m) => ({
    address: m.address,
    priceIn1M: m.priceIn1M,
    priceOut1M: m.priceOut1M,
    free: m.free,
    context: m.context,
    priceClass: m.priceClass
  }));
}

function buildThreeTierMatrix(registry, pool, envKeys, cliFound, agyModels, activeEngineArg) {
  const cliSet = new Set(cliFound.map((c) => c.id));
  const ollamaEntry = cliFound.find((c) => c.id === 'ollama');
  const ollamaLive = Boolean(ollamaEntry && ollamaEntry.daemonRunning);
  const roles = Array.isArray(registry && registry.service_roles) ? registry.service_roles : [];
  const rolePrimary = (id) => {
    const row = roles.find((r) => r && r.id === id);
    return row && row.primary ? String(row.primary).split(/\s+/)[0] : null;
  };
  const presets = (registry && registry.harness_presets) || {};
  const activeEngine = activeEngineArg || Object.keys(presets)[0] || 'zcode';
  const activeNodes = (presets[activeEngine] && presets[activeEngine].presets && presets[activeEngine].presets[presets[activeEngine].active_preset] && presets[activeEngine].presets[presets[activeEngine].active_preset].nodes) || {};
  const cleanAgy = (agyModels || []).map((m) => String(m).split('\t')[0].trim()).filter(Boolean);
  const localDefault = cleanAgy.length
    ? (cleanAgy[0].toLowerCase().startsWith('antigravity/') ? cleanAgy[0] : 'antigravity/' + cleanAgy[0])
    : (ollamaLive ? (ollamaEntry.models && ollamaEntry.models[0] ? 'ollama/' + ollamaEntry.models[0] : 'ollama (local)') : 'session-engine (local)');

  const pickSpectrum = (label, presetVal, filterFn, localVal) => {
    const tier2 = pickBestOnline(pool, envKeys, cliSet, filterFn);
    return {
      spectrum: label,
      tier1_preset: presetVal || (tier2[0] ? tier2[0].address : null),
      tier2_online: tier2,
      tier3_local: localVal || localDefault
    };
  };

  const visionCandidates = pickBestOnline(
    pool,
    envKeys,
    cliSet,
    (m) => m.vision && (m.free || m.provider === 'opencode-go' || (m.priceIn1M != null && m.priceIn1M <= 0.5))
  );
  const freeVisionTop = visionCandidates.find((m) => m.free);
  const visionPreset = freeVisionTop
    ? freeVisionTop.address
    : (rolePrimary('asset-describer') || 'opencode-go/hy4-flash');

  return {
    fast_cheap: pickSpectrum(
      'fast_cheap',
      activeNodes.Run || 'opencode-go-chat/deepseek-v4.1-flash',
      (m) => /flash|haiku|mini|nano|lite|hy4-flash|mimo|ember|savant/i.test(m.id) && (m.free || (m.priceIn1M != null && m.priceIn1M <= 0.35)),
      localDefault
    ),
    vision: {
      spectrum: 'vision',
      tier1_preset: visionPreset,
      tier2_online: visionCandidates,
      tier3_local: localDefault || 'gemini-flash-lite (local)'
    },
    reasoning: pickSpectrum(
      'reasoning',
      activeNodes.Spec || activeNodes.Core || 'opencode-go-chat/deepseek-v4.1-flash',
      (m) => /pro|sonnet|opus|max|plus|savant|r1|deepseek-v4/i.test(m.id) && !/image/i.test(m.id),
      localDefault
    ),
    long_context: pickSpectrum(
      'long_context',
      rolePrimary('archivist') || 'opencode/subq-savant-1.4',
      (m) => (m.context || 0) >= 500000,
      'gemini-4-hydrogen (local)'
    ),
    local: {
      spectrum: 'local',
      tier1_preset: cliSet.has('antigravity') ? 'gemini-4-hydrogen (local)' : localDefault,
      tier2_online: pickBestOnline(pool, envKeys, cliSet, (m) => m.free),
      tier3_local: ollamaLive ? 'ollama (offline)' : 'deterministic-scripts (no-model)'
    }
  };
}

function buildHighlights(pool, envKeys, cliFound) {
  const cliSet = new Set(cliFound.map((c) => c.id));
  const freeModels = pool.filter((m) => m.free && (
    (m.provider === 'openrouter' && envKeys.OPENROUTER_API_KEY) ||
    ((m.provider === 'opencode' || m.provider === 'opencode-go') && (cliSet.has('opencode') || envKeys.OPENCODE_API_KEY))
  ));
  const cheapPaid = pool.filter((m) => !m.free && m.priceIn1M != null && m.priceIn1M > 0 && m.priceIn1M <= 0.25 && /deepseek|haiku|hy4|qwen|glm|flash/i.test(m.id))
    .sort((a, b) => a.priceIn1M - b.priceIn1M);
  const visionFree = freeModels.filter((m) => m.vision);
  return {
    freeCount: freeModels.length,
    visionFreeCount: visionFree.length,
    freeTop: freeModels.slice(0, 15).map((m) => ({ address: m.address, name: m.name, context: m.context, vision: m.vision, source: m.source })),
    cheapTop: cheapPaid.slice(0, 15).map((m) => ({ address: m.address, priceIn1M: m.priceIn1M, priceOut1M: m.priceOut1M, context: m.context, vision: m.vision, source: m.source }))
  };
}

function computeDiff(prev, next) {
  const prevFree = new Set(((prev && prev.highlights && prev.highlights.freeTop) || []).map((m) => m.address));
  const nextFreeList = (next.highlights && next.highlights.freeTop) || [];
  const addedFree = nextFreeList.filter((m) => !prevFree.has(m.address)).map((m) => m.address);
  const nextFreeSet = new Set(nextFreeList.map((m) => m.address));
  const removedFree = [...prevFree].filter((a) => !nextFreeSet.has(a));
  return { addedFree, removedFree };
}

async function runSync(opts) {
  const root = opts.root ? path.resolve(opts.root) : ROOT;
  const outFile = indexPathFor(root);
  if (!opts.force && isFresh(outFile, opts.ttlHours)) {
    return { skipped: true, reason: 'fresh', path: outFile };
  }
  const scanner = require('./resource-scanner.cjs');
  const registryFile = path.join(root, 'project', 'config', 'models.json');
  const dateStr = new Date().toISOString().slice(0, 10);
  const prev = readJson(outFile, null);
  let scanRes = scanner.scanAll(root, registryFile, dateStr, { scanSystem: true });
  if (scanRes.error) return { error: scanRes.error, code: scanRes.code || 2 };

  const registrySync = maybeAutoSyncRegistry(root, registryFile, scanRes.registry, prev, opts);
  if (registrySync.attempted && registrySync.ok) {
    const refreshed = scanner.scanAll(root, registryFile, dateStr, { scanSystem: true });
    if (!refreshed.error) scanRes = refreshed;
  }

  const deployServices = collectDeployServices(scanRes.registry);
  const trackedKeys = [...TRACKED_ENV_KEYS, ...deployServices.map((s) => s.triggerEnv).filter(Boolean)];
  scanRes.envKeys = readExtraEnvKeyPresence(root, scanRes.envKeys, trackedKeys);

  const cliList = Object.entries(scanRes.cli || {})
    .filter(([, v]) => v && v.found)
    .map(([id, v]) => ({ id, version: v.version || null, layer: v.layer || null }));
  const extraCli = probeExtraClis(opts);
  for (const ec of extraCli) {
    if (!cliList.some((c) => c.id === ec.id)) {
      const entry = { id: ec.id, version: ec.version, layer: 'os-path' };
      if (ec.id === 'ollama') {
        entry.binaryPresent = Boolean(ec.binaryPresent);
        entry.daemonRunning = Boolean(ec.daemonRunning);
        entry.models = Array.isArray(ec.models) ? ec.models : [];
      }
      cliList.push(entry);
    }
  }

  const oc = opts._mockOpencode || fetchOpencodeCatalog();
  const or = opts._mockOpenRouter || (opts.noNet ? { ok: false, error: 'disabled (--no-net)', models: [] } : await fetchOpenRouterCatalog());
  const agyRaw = opts._mockAgy || fetchAgyModels();
  const agy = { ...agyRaw, models: parseAgyModelsOutput((agyRaw.models || []).join('\n')) };
  const ollamaCli = cliList.find((c) => c.id === 'ollama');

  const activeEngine = resolveActiveEngine(root, scanRes.registry, cliList);

  let presetAudit = null;
  let nodeOptimality = {
    engine: activeEngine,
    preset: null,
    verdict: 'unknown',
    kindMismatchesCount: 0,
    overProvisionedCount: 0,
    underProvisionedCount: 0,
    kindMismatches: [],
    overProvisioned: [],
    underProvisioned: [],
  };
  try {
    const bp = require('./broker-preset.cjs');
    const a = bp.auditPreset({ root, engine: activeEngine, noProbe: true });
    presetAudit = {
      engine: a.engine,
      preset: a.preset,
      verdict: a.verdict,
      findingsCount: (a.findings || []).length,
      findings: (a.findings || []).slice(0, 10)
    };
    const opt = a.optimality || {};
    nodeOptimality = {
      engine: a.engine,
      preset: a.preset,
      verdict: a.verdict,
      kindMismatchesCount: (opt.kindMismatches || []).length,
      overProvisionedCount: (opt.overProvisioned || []).length,
      underProvisionedCount: (opt.underProvisioned || []).length,
      kindMismatches: opt.kindMismatches || [],
      overProvisioned: opt.overProvisioned || [],
      underProvisioned: opt.underProvisioned || [],
    };
  } catch { /* optional */ }

  const pool = mergeCatalogPools(oc.models || [], or.models || []);
  const services = await buildServicesHealth(scanRes.registry, scanRes.envKeys, opts);
  const enginesHealth = buildEnginesHealth(root, scanRes.registry, cliList, services);
  const incidents = aggregateBrokerIncidents(root);

  const index = {
    version: 2,
    updatedAt: new Date().toISOString(),
    ttlHours: opts.ttlHours,
    activeEngine,
    cli: cliList,
    env: {
      keys: scanRes.envKeys,
      declaredResources: scanRes.declaredResources,
      endpoints: scanRes.apiEndpoints || {}
    },
    sources: {
      opencode: { ok: oc.ok, count: (oc.models || []).length, ms: oc.ms || 0, error: oc.error || null },
      openrouter: { ok: or.ok, count: (or.models || []).length, ms: or.ms || 0, error: or.error || null },
      antigravity: { ok: agy.ok, count: (agy.models || []).length, ms: agy.ms || 0 },
      ollama: ollamaCli ? { ok: Boolean(ollamaCli.daemonRunning), binaryPresent: true, daemonRunning: Boolean(ollamaCli.daemonRunning), count: (ollamaCli.models || []).length, models: ollamaCli.models || [] } : { ok: false, binaryPresent: false, daemonRunning: false, count: 0, models: [] },
      goCost: scanRes.goCost
    },
    tiers: buildThreeTierMatrix(scanRes.registry, pool, scanRes.envKeys, cliList, agy.models || [], activeEngine),
    highlights: buildHighlights(pool, scanRes.envKeys, cliList),
    presetHealth: presetAudit,
    services,
    enginesHealth,
    nodeOptimality,
    incidents,
    registrySync
  };
  index.diff = computeDiff(prev, index);

  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(index, null, 2) + '\n', 'utf8');
  return index;
}

function runBg(opts) {
  const root = opts.root ? path.resolve(opts.root) : ROOT;
  const outFile = indexPathFor(root);
  if (isFresh(outFile, opts.ttlHours)) return { spawned: false, reason: 'fresh' };
  const lock = lockPathFor(root);
  const lockOpts = { actor: 'broker-sync', pid: process.pid, minAgeMs: STALE_LOCK_MS };
  let lockRes;
  try {
    lockRes = acquireLock(lock, lockOpts);
  } catch {
    return { spawned: false, reason: 'lock_error' };
  }
  if (!lockRes.acquired) return { spawned: false, reason: 'locked', holder: lockRes.holder || null };
  const args = [__filename, '--sync', '--bg-worker', '--ttl-hours', String(opts.ttlHours), '--root', root];
  const spawnFn = typeof opts._spawn === 'function' ? opts._spawn : spawn;
  try {
    const child = spawnFn(process.execPath, args, { cwd: root, detached: true, stdio: 'ignore', windowsHide: true });
    if (!child || !child.pid) {
      releaseLock(lock, lockOpts);
      return { spawned: false, reason: 'spawn_error' };
    }
    transferLock(lock, { actor: 'broker-sync', fromPid: process.pid, toPid: child.pid });
    if (typeof child.unref === 'function') child.unref();
    return { spawned: true, pid: child.pid };
  } catch {
    releaseLock(lock, lockOpts);
    return { spawned: false, reason: 'spawn_error' };
  }
}

async function selfTest() {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP) ? process.env.FORMA_TEST_TMP : os.tmpdir();
  const dir = fs.mkdtempSync(path.join(base, 'forma-broker-sync-'));
  const secretMarker = 'sk-secret-broker-never-leak-999';
  let failures = 0;
  const check = (name, cond, detail) => {
    if (cond) console.log('ok   ' + name);
    else { failures += 1; console.log('not ok  ' + name + (detail ? ' - ' + detail : '')); }
  };
  try {
    fs.mkdirSync(path.join(dir, 'project', 'config'), { recursive: true });
    fs.mkdirSync(path.join(dir, '.forma', 'living'), { recursive: true });
    fs.writeFileSync(path.join(dir, '.forma', 'engines.json'), JSON.stringify({
      engines: [
        { id: 'dormant-eng', zone: '.dormant', dormant: true, label: 'Dormant' },
        { id: 'unavail-eng', zone: '.unavail', dormant: false, label: 'Unavail' },
        { id: 'opencode', zone: '.opencode', dormant: false, label: 'OpenCode' }
      ]
    }, null, 2), 'utf8');
    fs.writeFileSync(path.join(dir, '.env'),
      `OPENROUTER_API_KEY=${secretMarker}\nOPENCODE_API_KEY=${secretMarker}\nSUBQ_API_KEY=${secretMarker}\nTYPESAFE_API_KEY=${secretMarker}\nOPENCODE_GO_API_KEY=\nLOCAL_SVC_KEY=${secretMarker}\nDEAD_SVC_KEY=${secretMarker}\nFORMA_RES_OPENCODE=opencode-go\nMCP_RELAY_URL=https://admin:${secretMarker}@relay.example.org/hook?k=${secretMarker}\n`,
      'utf8');
    const todayStr = new Date().toISOString().slice(0, 10);
    fs.writeFileSync(path.join(dir, 'project', 'config', 'models.json'), JSON.stringify({
      registry: { name: 'models', version: 1, updated: todayStr, resources: { scanned: todayStr } },
      engines: [
        { id: 'dormant-eng', status: 'active', presence: null },
        { id: 'unavail-eng', status: 'unavailable', presence: null },
        { id: 'opencode', status: 'active', presence: null, presence_note: 'test' },
        { id: 'localsvc-up', status: 'active', presence: null, presence_note: 'local deployable service test' }
      ],
      api_providers: {
        'localsvc-up': {
          id: 'localsvc-up', title: 'Local Svc Up', hostname: '127.0.0.1', port: 3009, scheme: 'http', env_key: 'LOCAL_SVC_KEY',
          deploy: { kind: 'local-docker', trigger_env: 'LOCAL_SVC_KEY', start_command: 'docker compose up -d localsvc-up', health_url: 'http://127.0.0.1:9/up' }
        },
        deadsvc: {
          id: 'deadsvc', title: 'Dead Svc', hostname: '127.0.0.1', port: 3010, scheme: 'http', env_key: 'DEAD_SVC_KEY',
          deploy: { kind: 'local-docker', trigger_env: 'DEAD_SVC_KEY', start_command: 'docker compose up -d deadsvc', health_url: 'http://127.0.0.1:9/down' }
        }
      },
      service_roles: [{ id: 'asset-describer', primary: 'opencode-go/muse-ember-1.1-free' }],
      harness_presets: {
        'unavail-eng': { active_preset: 'default', presets: { default: { nodes: { Run: 'missing/x' } } } },
        opencode: { active_preset: 'default', presets: { default: { nodes: { Intent: 'opencode-go/muse-ember-1.1-free', Spec: 'opencode-go/muse-ember-1.1-free', Kit: 'opencode-go/muse-ember-1.1-free', Run: 'opencode-go/muse-ember-1.1-free', Core: 'opencode-go/muse-ember-1.1-free' } } } }
      },
      models: [
        { address: 'opencode-go/muse-ember-1.1-free', engine: 'opencode', kind: 'text', tier: 'standard', price_class: 'subscription', status: 'available' }
      ]
    }, null, 2), 'utf8');
    fs.writeFileSync(indexPathFor(dir), JSON.stringify({ highlights: { freeTop: [] } }), 'utf8');
    fs.writeFileSync(path.join(dir, '.forma', 'living', 'broker-events.jsonl'),
      JSON.stringify({ ts: todayStr, class: 'rate_limit', node: 'Run', model: 'openrouter:deepseek/deepseek-v4-flash' }) + '\n',
      'utf8');

    const mockOr = {
      ok: true, ms: 5,
      models: parseOpenRouterPayload({
        data: [
          { id: 'deepseek/deepseek-v4-flash', name: 'DeepSeek Flash', context_length: 131072, pricing: { prompt: '0.000000049', completion: '0.000000097' }, architecture: { input_modalities: ['text'] } },
          { id: 'vendor/new-vision:free', name: 'New Vision Free', context_length: 200000, pricing: { prompt: '0', completion: '0' }, architecture: { input_modalities: ['text', 'image'] } }
        ]
      })
    };
    const mockOc = {
      ok: true, ms: 4,
      models: parseOpencodeVerbose(
        'opencode-go/muse-ember-1.1-free\n{"id":"muse-ember-1.1-free","providerID":"opencode-go","cost":{"input":0,"output":0},"limit":{"context":1048576,"output":270000},"capabilities":{"input":{"text":true,"image":true}}}\n' +
        'openrouter/deepseek/deepseek-v4-flash\n{"id":"deepseek/deepseek-v4-flash","providerID":"openrouter","cost":{"input":0.05,"output":0.1},"limit":{"context":131072,"output":8192},"capabilities":{"input":{"text":true}}}\n'
      )
    };
    const mockOllama = (bin, args) => {
      if (args[0] === '--version') return { status: 0, stdout: 'ollama version is 0.6.0\n', stderr: '' };
      return { status: 1, stdout: '', stderr: 'Error: could not connect to a running Ollama instance' };
    };
    const res = await runSync({
      root: dir, force: true, ttlHours: 12,
      _mockOpenRouter: mockOr, _mockOpencode: mockOc, _mockOllama: mockOllama,
      _mockServiceProbe: (svc) => svc.id === 'localsvc-up',
      _mockAgy: { ok: true, ms: 1, models: ['antigravity/gemini-4-neon-high\tGemini 4 Neon (High)'] }
    });
    const rawOut = fs.readFileSync(indexPathFor(dir), 'utf8');
    check('sync produces index v2 file', !res.error && res.version === 2 && fs.existsSync(indexPathFor(dir)));
    check('secret value never leaked into broker-index.json', !rawOut.includes(secretMarker));
    check('endpoint sanitized to hostname only', res.env.endpoints.MCP_RELAY_URL === 'relay.example.org');
    check('tracked env keys SUBQ/TYPESAFE/OPENCODE_GO checked by boolean', res.env.keys.SUBQ_API_KEY === true && res.env.keys.TYPESAFE_API_KEY === true && res.env.keys.OPENCODE_GO_API_KEY === false);
    check('fetchAgyModels strips tab suffix from tier3_local', !String(res.tiers.fast_cheap.tier3_local).includes('\t') && res.tiers.fast_cheap.tier3_local === 'antigravity/gemini-4-neon-high');
    check('ollama separates binary presence from offline daemon', res.sources.ollama.binaryPresent === true && res.sources.ollama.daemonRunning === false);
    check('activeEngine skips dormant and unavailable engines', res.activeEngine === 'opencode' && res.presetHealth && res.presetHealth.engine === 'opencode');
    check('openrouter:x and openrouter/x deduplicated in pool', mergeCatalogPools(mockOc.models, mockOr.models).filter((m) => /deepseek-v4-flash/.test(m.address)).length === 1);
    check('v2 telemetry includes enginesHealth, nodeOptimality, incidents, registrySync',
      Array.isArray(res.enginesHealth) && res.nodeOptimality && res.incidents && res.incidents.total === 1 && res.registrySync && res.registrySync.ok === true);
    const svcUp = (res.services || []).find((s) => s.id === 'localsvc-up');
    const svcDead = (res.services || []).find((s) => s.id === 'deadsvc');
    check('deploy services: present key + live probe = healthy, no action',
      Boolean(svcUp && svcUp.keyPresent === true && svcUp.up === true && svcUp.healthy === true && svcUp.action === null));
    check('deploy services: present key + dead probe = deploy anomaly with exact start action',
      Boolean(svcDead && svcDead.keyPresent === true && svcDead.up === false && svcDead.healthy === false && svcDead.action === 'docker compose up -d deadsvc'));
    const engSvc = (res.enginesHealth || []).find((e) => e.id === 'localsvc-up');
    check('engine backed by live deployable service reads healthy without CLI',
      Boolean(engSvc && engSvc.healthy === true && engSvc.serviceUp === true && engSvc.cliFound === false));
    check('3-tier matrix builds vision + fast_cheap', Boolean(res.tiers.vision.tier1_preset) && res.tiers.fast_cheap.tier2_online.length >= 1);
    check('vision tier1_preset selects available free vision model dynamically', res.tiers.vision.tier1_preset === 'opencode-go/muse-ember-1.1-free' || /free/i.test(res.tiers.vision.tier1_preset));
    check('diff catches newly appeared free model', res.diff.addedFree.includes('openrouter:vendor/new-vision:free'));
    const skipped = await runSync({ root: dir, force: false, ttlHours: 12 });
    check('TTL gate skips fresh re-sync', skipped.skipped === true && skipped.reason === 'fresh');

    const lockFile = lockPathFor(dir);
    fs.mkdirSync(path.dirname(lockFile), { recursive: true });
    fs.writeFileSync(lockFile, `other-actor\t${process.pid}\t1\t1\n`, 'utf8');
    const bgBusy = runBg({ root: dir, ttlHours: 0 });
    check('runBg refuses to steal lock held by live PID', bgBusy.spawned === false && bgBusy.reason === 'locked');
    fs.unlinkSync(lockFile);

    let deadPid = 999999;
    while (isPidAlive(deadPid)) deadPid -= 1;
    const nowTs = Date.now();
    fs.writeFileSync(lockFile, `dead-actor\t${deadPid}\t${nowTs}\t${nowTs}\n`, 'utf8');
    const bgReclaim = runBg({ root: dir, ttlHours: 0, _spawn: () => ({ pid: deadPid, unref() {} }) });
    check('runBg reclaims dead PID lock immediately', bgReclaim.spawned === true && bgReclaim.pid === deadPid);
    releaseLock(lockFile, { force: true });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  if (failures) { console.log('broker-sync self-test: ' + failures + ' failed'); process.exit(1); }
  console.log('broker-sync self-test: green');
  process.exit(0);
}

async function acquireWorkerLock(lockFile, bgWorker) {
  const lockOpts = { actor: 'broker-sync', pid: process.pid, minAgeMs: STALE_LOCK_MS };
  let res = acquireLock(lockFile, lockOpts);
  if (!res.acquired && bgWorker) {
    for (let i = 0; i < 10 && !res.acquired; i += 1) {
      await new Promise((r) => setTimeout(r, 25));
      res = acquireLock(lockFile, lockOpts);
    }
  }
  return res;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.selfTest) return selfTest();
  if (opts.bg) {
    const r = runBg(opts);
    if (opts.json) console.log(JSON.stringify(r));
    process.exit(0);
  }
  const root = opts.root ? path.resolve(opts.root) : ROOT;
  const lockFile = lockPathFor(root);
  const lockRes = await acquireWorkerLock(lockFile, opts.bgWorker);
  if (!lockRes.acquired) {
    if (opts.json) console.log(JSON.stringify({ skipped: true, reason: 'locked', holder: lockRes.holder || null }));
    else console.log('broker-sync: skipped (locked)');
    process.exit(0);
  }
  try {
    if (opts.repair) {
      const idx = await runSync({ ...opts, ttlHours: opts.force ? 0 : opts.ttlHours });
      const bp = require('./broker-preset.cjs');
      const rep = bp.repairPreset({ root, apply: opts.apply });
      const out = { indexUpdatedAt: idx.updatedAt || null, repair: rep };
      console.log(opts.json ? JSON.stringify(out, null, 2) : `broker-sync repair: verdict=${rep.audit && rep.audit.verdict}, repairs=${(rep.plan || []).length}`);
      process.exit(rep.error ? 2 : 0);
    }
    const idx = await runSync(opts);
    if (idx.error) { console.error(idx.error); process.exit(idx.code || 2); }
    if (opts.json) console.log(JSON.stringify(idx, null, 2));
    else if (idx.skipped) console.log('broker-sync: skipped (fresh)');
    else console.log(`broker-sync: ok (${idx.cli.length} CLIs, opencode=${idx.sources.opencode.count}, openrouter=${idx.sources.openrouter.count}, free=${idx.highlights.freeCount})`);
    process.exit(0);
  } finally {
    releaseLock(lockFile, { actor: 'broker-sync', pid: process.pid });
  }
}

if (require.main === module) main();

module.exports = { runSync, runBg, parseOpencodeVerbose, parseOpenRouterPayload, parseAgyModelsOutput, mergeCatalogPools, resolveActiveEngine, buildThreeTierMatrix, collectDeployServices, probeHttpHealth, buildServicesHealth };
