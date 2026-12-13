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
 *   node .claude/scripts/broker-sync.cjs --sync [--ttl-hours 12] [--force] [--no-net] [--json] [--root <dir>]
 *   node .claude/scripts/broker-sync.cjs --bg [--ttl-hours 12] [--root <dir>]
 *   node .claude/scripts/broker-sync.cjs --repair [--apply] [--json] [--root <dir>]
 *   node .claude/scripts/broker-sync.cjs --self-test
 *
 * Code ASCII (prohibition 19); no project traces (prohibition 16).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const https = require('https');
const { spawn, spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const DEFAULT_TTL_HOURS = 12;
const STALE_LOCK_MS = 10 * 60 * 1000;
const EXTRA_CLI_BINS = ['ollama', 'openrouter', 'gemini'];

function parseArgs(argv) {
  const o = { sync: false, bg: false, repair: false, apply: false, force: false, noNet: false, json: false, selfTest: false, ttlHours: DEFAULT_TTL_HOURS, root: null };
  for (let i = 0; i < argv.length; i += 1) {
    const v = argv[i];
    if (v === '--sync') o.sync = true;
    else if (v === '--bg') o.bg = true;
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

function probeExtraClis() {
  const out = [];
  for (const bin of EXTRA_CLI_BINS) {
    const r = spawnSync(bin, ['--version'], { encoding: 'utf8', shell: true, timeout: 4000, windowsHide: true });
    if (r.status === 0) {
      const txt = String(r.stdout || r.stderr || '').trim().split(/\r?\n/)[0] || 'present';
      out.push({ id: bin, found: true, version: txt.slice(0, 64) });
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

function fetchAgyModels() {
  const t0 = Date.now();
  const r = spawnSync('agy', ['models'], { encoding: 'utf8', shell: true, timeout: 10000, windowsHide: true });
  if (r.status !== 0 || !r.stdout) return { ok: false, ms: Date.now() - t0, models: [] };
  const models = String(r.stdout).split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#') && !/^using\b/i.test(l));
  return { ok: true, ms: Date.now() - t0, count: models.length, models };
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

function buildThreeTierMatrix(registry, pool, envKeys, cliFound, agyModels) {
  const cliSet = new Set(cliFound.map((c) => c.id));
  const roles = Array.isArray(registry && registry.service_roles) ? registry.service_roles : [];
  const rolePrimary = (id) => {
    const row = roles.find((r) => r && r.id === id);
    return row && row.primary ? String(row.primary).split(/\s+/)[0] : null;
  };
  const presets = (registry && registry.harness_presets) || {};
  const activeEngine = cliSet.has('antigravity') ? 'gemini' : (cliSet.has('claude') ? 'claude' : 'zcode');
  const activeNodes = (presets[activeEngine] && presets[activeEngine].presets && presets[activeEngine].presets[presets[activeEngine].active_preset] && presets[activeEngine].presets[presets[activeEngine].active_preset].nodes) || {};
  const localDefault = agyModels.length ? 'antigravity/' + agyModels[0] : (cliSet.has('ollama') ? 'ollama (local)' : 'session-engine (local)');

  const pickSpectrum = (label, presetVal, filterFn, localVal) => {
    const tier2 = pickBestOnline(pool, envKeys, cliSet, filterFn);
    return {
      spectrum: label,
      tier1_preset: presetVal || (tier2[0] ? tier2[0].address : null),
      tier2_online: tier2,
      tier3_local: localVal || localDefault
    };
  };

  return {
    fast_cheap: pickSpectrum(
      'fast_cheap',
      activeNodes.Run || 'opencode-go/deepseek-v4.1-flash',
      (m) => /flash|haiku|mini|nano|lite|hy4-flash|mimo|ember|savant/i.test(m.id) && (m.free || (m.priceIn1M != null && m.priceIn1M <= 0.35)),
      localDefault
    ),
    vision: pickSpectrum(
      'vision',
      rolePrimary('asset-describer') || 'opencode-go/muse-ember-1.1-free',
      (m) => m.vision && (m.free || m.provider === 'opencode-go' || (m.priceIn1M != null && m.priceIn1M <= 0.5)),
      'gemini-flash-lite (local)'
    ),
    reasoning: pickSpectrum(
      'reasoning',
      activeNodes.Spec || activeNodes.Core || 'opencode-go/deepseek-v4-pro',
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
      tier3_local: cliSet.has('ollama') ? 'ollama (offline)' : 'deterministic-scripts (no-model)'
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
  const scanRes = scanner.scanAll(root, registryFile, dateStr, { scanSystem: true });
  if (scanRes.error) return { error: scanRes.error, code: scanRes.code || 2 };

  const cliList = Object.entries(scanRes.cli || {})
    .filter(([, v]) => v && v.found)
    .map(([id, v]) => ({ id, version: v.version || null, layer: v.layer || null }));
  const extraCli = probeExtraClis();
  for (const ec of extraCli) {
    if (!cliList.some((c) => c.id === ec.id)) cliList.push({ id: ec.id, version: ec.version, layer: 'os-path' });
  }

  const oc = opts._mockOpencode || fetchOpencodeCatalog();
  const or = opts._mockOpenRouter || (opts.noNet ? { ok: false, error: 'disabled (--no-net)', models: [] } : await fetchOpenRouterCatalog());
  const agy = opts._mockAgy || fetchAgyModels();

  let presetAudit = null;
  try {
    const bp = require('./broker-preset.cjs');
    const a = bp.auditPreset({ root, noProbe: true });
    presetAudit = {
      engine: a.engine,
      preset: a.preset,
      verdict: a.verdict,
      findingsCount: (a.findings || []).length,
      findings: (a.findings || []).slice(0, 10)
    };
  } catch { /* optional */ }

  const seen = new Map();
  for (const m of [...(oc.models || []), ...(or.models || [])]) {
    if (!seen.has(m.address)) seen.set(m.address, m);
  }
  const pool = [...seen.values()];

  const prev = readJson(outFile, null);
  const index = {
    version: 1,
    updatedAt: new Date().toISOString(),
    ttlHours: opts.ttlHours,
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
      goCost: scanRes.goCost
    },
    tiers: buildThreeTierMatrix(scanRes.registry, pool, scanRes.envKeys, cliList, agy.models || []),
    highlights: buildHighlights(pool, scanRes.envKeys, cliList),
    presetHealth: presetAudit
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
  fs.mkdirSync(path.dirname(lock), { recursive: true });
  try {
    const age = fs.existsSync(lock) ? Date.now() - fs.statSync(lock).mtimeMs : -1;
    if (age >= 0 && age < STALE_LOCK_MS) return { spawned: false, reason: 'locked' };
    if (age >= 0) fs.unlinkSync(lock);
    fs.writeFileSync(lock, String(Date.now()), 'utf8');
  } catch { return { spawned: false, reason: 'lock_error' }; }
  const args = [__filename, '--sync', '--ttl-hours', String(opts.ttlHours), '--root', root];
  const child = spawn(process.execPath, args, { cwd: root, detached: true, stdio: 'ignore', windowsHide: true });
  child.unref();
  return { spawned: true };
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
    fs.writeFileSync(path.join(dir, '.env'),
      `OPENROUTER_API_KEY=${secretMarker}\nOPENCODE_API_KEY=${secretMarker}\nFORMA_RES_OPENCODE=opencode-go\nMCP_RELAY_URL=https://admin:${secretMarker}@relay.example.org/hook?k=${secretMarker}\n`,
      'utf8');
    fs.writeFileSync(path.join(dir, 'project', 'config', 'models.json'), JSON.stringify({
      registry: { name: 'models', version: 1 },
      engines: [{ id: 'opencode', status: 'active', presence: null, presence_note: 'test' }],
      service_roles: [{ id: 'asset-describer', primary: 'opencode-go/muse-ember-1.1-free' }],
      models: []
    }, null, 2), 'utf8');
    fs.writeFileSync(indexPathFor(dir), JSON.stringify({ highlights: { freeTop: [] } }), 'utf8');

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
      models: parseOpencodeVerbose('opencode-go/muse-ember-1.1-free\n{"id":"muse-ember-1.1-free","providerID":"opencode-go","cost":{"input":0,"output":0},"limit":{"context":1048576,"output":270000},"capabilities":{"input":{"text":true,"image":true}}}\n')
    };
    const res = await runSync({ root: dir, force: true, ttlHours: 12, _mockOpenRouter: mockOr, _mockOpencode: mockOc, _mockAgy: { ok: true, ms: 1, models: ['Gemini 4 Hydrogen'] } });
    const rawOut = fs.readFileSync(indexPathFor(dir), 'utf8');
    check('sync produces index file', !res.error && fs.existsSync(indexPathFor(dir)));
    check('secret value never leaked into broker-index.json', !rawOut.includes(secretMarker));
    check('endpoint sanitized to hostname only', res.env.endpoints.MCP_RELAY_URL === 'relay.example.org');
    check('3-tier matrix builds vision + fast_cheap', Boolean(res.tiers.vision.tier1_preset) && res.tiers.fast_cheap.tier2_online.length >= 1);
    check('diff catches newly appeared free model', res.diff.addedFree.includes('openrouter:vendor/new-vision:free'));
    const skipped = await runSync({ root: dir, force: false, ttlHours: 12 });
    check('TTL gate skips fresh re-sync', skipped.skipped === true && skipped.reason === 'fresh');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  if (failures) { console.log('broker-sync self-test: ' + failures + ' failed'); process.exit(1); }
  console.log('broker-sync self-test: green');
  process.exit(0);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.selfTest) return selfTest();
  if (opts.bg) {
    const r = runBg(opts);
    if (opts.json) console.log(JSON.stringify(r));
    process.exit(0);
  }
  if (opts.repair) {
    const idx = await runSync({ ...opts, ttlHours: opts.force ? 0 : opts.ttlHours });
    const bp = require('./broker-preset.cjs');
    const rep = bp.repairPreset({ root: opts.root ? path.resolve(opts.root) : ROOT, apply: opts.apply });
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
}

if (require.main === module) main();

module.exports = { runSync, runBg, parseOpencodeVerbose, parseOpenRouterPayload, buildThreeTierMatrix };
