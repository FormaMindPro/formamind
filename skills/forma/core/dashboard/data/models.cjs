'use strict';

/**
 * Models catalog & Broker health telemetry.
 * Engine-neutral: adapter metadata and go-cost caches are discovered via `../lib/engines.cjs`.
 * ASCII-only (prohibition 19); zero project traces (prohibition 16).
 */

const fs = require('fs');
const path = require('path');
const engines = require('../lib/engines.cjs');

function readJsonSafe(file, fallback = null) {
  try {
    if (!fs.existsSync(file)) return fallback;
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function readEnvPresence(root) {
  const out = {};
  try {
    const p = path.join(root, '.env');
    if (!fs.existsSync(p)) return out;
    const text = fs.readFileSync(p, 'utf8');
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=(.*)$/);
      if (m) out[m[1]] = m[2].trim().length > 0;
    }
  } catch { /* ignore */ }
  return out;
}

function readEnvDeclaredResources(root) {
  const items = [];
  let systemScanAllowed = false;
  try {
    const p = path.join(root, '.env');
    if (!fs.existsSync(p)) return { systemScanAllowed, items };
    const text = fs.readFileSync(p, 'utf8');
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const m = line.match(/^([A-Z0-9_]+)\s*=(.*)$/);
      if (!m) continue;
      const key = m[1];
      const val = m[2].trim();
      if (key === 'FORMA_ALLOW_SYSTEM_SCAN') {
        systemScanAllowed = /^(1|true|yes)$/i.test(val);
        continue;
      }
      if (key.startsWith('FORMA_RES_')) {
        const id = key.slice('FORMA_RES_'.length).toLowerCase().replace(/_/g, '-');
        const active = val.length > 0 && !/^(0|false|off|disabled|no)$/i.test(val);
        items.push({ id, envVar: key, plan: active ? val : null, active });
      }
    }
  } catch { /* ignore */ }
  return { systemScanAllowed, items };
}

function readGoCostRates(root, adapters) {
  const out = {};
  const dirs = [];
  for (const a of adapters || []) {
    if (a && a.dir) dirs.push(a.dir);
  }
  try {
    for (const e of fs.readdirSync(root, { withFileTypes: true })) {
      if (e.isDirectory() && e.name.startsWith('.') && !dirs.includes(e.name)) dirs.push(e.name);
    }
  } catch { /* ignore */ }

  for (const dir of dirs) {
    const p = path.join(root, dir, '.state', 'go-cost-models.json');
    const doc = readJsonSafe(p, null);
    if (doc && doc.models && typeof doc.models === 'object') {
      for (const [id, r] of Object.entries(doc.models)) {
        if (r && typeof r === 'object') {
          out[id] = { input: Number(r.input || 0), cache: Number(r.cache || 0), output: Number(r.output || 0) };
        }
      }
      break;
    }
  }
  return out;
}

function readDormantSet(root) {
  const set = new Set();
  const doc = readJsonSafe(path.join(root, '.forma', 'engines.json'), null);
  for (const e of Array.isArray(doc && doc.engines) ? doc.engines : []) {
    if (e && e.dormant) set.add(e.id);
  }
  return set;
}

function readRecentBrokerEvents(root, limit = 30) {
  const p = path.join(root, '.forma', 'living', 'broker-events.jsonl');
  if (!fs.existsSync(p)) return [];
  try {
    const lines = fs.readFileSync(p, 'utf8').split(/\r?\n/).filter((l) => l.trim().length > 0);
    const out = [];
    for (const line of lines.slice(-limit)) {
      try {
        const obj = JSON.parse(line);
        if (obj && typeof obj === 'object') out.push(obj);
      } catch { /* ignore */ }
    }
    return out;
  } catch {
    return [];
  }
}

function deriveEnginesHealthFromIndex(idx) {
  const out = {};
  const cliList = Array.isArray(idx && idx.cli) ? idx.cli : [];
  for (const c of cliList) {
    if (!c || !c.id) continue;
    out[c.id] = {
      id: c.id,
      available: !/warning|error|not found/i.test(String(c.version || '')),
      version: c.version || null,
      layer: c.layer || null,
    };
  }
  const sources = idx && idx.sources && typeof idx.sources === 'object' ? idx.sources : {};
  for (const [k, s] of Object.entries(sources)) {
    if (!s || typeof s !== 'object') continue;
    if (s.ok != null) {
      out[k] = {
        ...(out[k] || { id: k }),
        sourceOk: Boolean(s.ok),
        count: s.count != null ? Number(s.count) : null,
        error: s.error || null,
      };
    }
  }
  return out;
}

function readBrokerHealth(root) {
  const idx = readJsonSafe(path.join(root, '.forma', 'living', 'broker-index.json'), null);
  const events = readRecentBrokerEvents(root, 30);
  const eventIncidents = events
    .filter((e) => e && (e.ok === false || e.error || e.event === 'incident' || e.event === 'fallback' || e.event === 'fallback_failed'))
    .slice(-15);
  if (!idx || typeof idx !== 'object') {
    return {
      present: false,
      updatedAt: null,
      activeEngine: null,
      presetHealth: null,
      enginesHealth: {},
      nodeOptimality: {},
      incidents: eventIncidents,
      registrySync: null,
    };
  }
  const presetHealth = idx.presetHealth || null;
  const activeEngine = idx.activeEngine || (presetHealth && presetHealth.engine) || null;
  const enginesHealth = (idx.enginesHealth && typeof idx.enginesHealth === 'object')
    ? idx.enginesHealth
    : deriveEnginesHealthFromIndex(idx);
  const nodeOptimality = (idx.nodeOptimality && typeof idx.nodeOptimality === 'object')
    ? idx.nodeOptimality
    : {};
  const incidents = Array.isArray(idx.incidents) ? idx.incidents : eventIncidents;
  const registrySync = idx.registrySync || (idx.sources && idx.sources.goCost
    ? { updatedAt: idx.updatedAt || null, goCost: idx.sources.goCost }
    : null);
  return {
    present: true,
    updatedAt: idx.updatedAt || null,
    activeEngine,
    presetHealth,
    enginesHealth,
    nodeOptimality,
    incidents,
    registrySync,
  };
}

function buildModels(root) {
  const regPath = path.join(root, 'project', 'config', 'models.json');
  const brokerHealth = readBrokerHealth(root);
  if (!fs.existsSync(regPath)) {
    return {
      present: false,
      updated: null,
      apiProviders: [],
      declaredResources: [],
      systemScanAllowed: false,
      serviceRoles: [],
      taskProfiles: [],
      harnesses: [],
      models: [],
      brokerHealth,
    };
  }
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(regPath, 'utf8'));
  } catch {
    return {
      present: false,
      updated: null,
      apiProviders: [],
      declaredResources: [],
      systemScanAllowed: false,
      serviceRoles: [],
      taskProfiles: [],
      harnesses: [],
      models: [],
      brokerHealth,
    };
  }
  const adapters = engines.loadAdapters(root);
  const enginesById = {};
  for (const e of Array.isArray(raw.engines) ? raw.engines : []) {
    if (e && e.id) enginesById[e.id] = e;
  }
  const apiProvidersMap = raw.api_providers && typeof raw.api_providers === 'object' ? raw.api_providers : {};
  const envPresence = readEnvPresence(root);
  const envDeclared = readEnvDeclaredResources(root);
  const goRates = readGoCostRates(root, adapters);
  const dormantSet = readDormantSet(root);

  const models = [];
  for (const row of Array.isArray(raw.models) ? raw.models : []) {
    if (!row || !row.address) continue;
    const eng = enginesById[row.engine] || {};
    const engineStatus = eng.status || 'unknown';
    const transport = row.transport || (String(row.address).startsWith('qwen-subscription/') ? 'cli' : (apiProvidersMap[row.engine] ? 'bridge' : 'harness'));
    const api = apiProvidersMap[row.engine] || null;
    const envKey = api ? api.env_key : null;
    const envReady = envKey ? Boolean(envPresence[envKey]) : null;
    const bare = String(row.address).includes('/') ? String(row.address).slice(String(row.address).lastIndexOf('/') + 1) : String(row.address);
    const rates = (row.rates && typeof row.rates === 'object') ? row.rates : (goRates[bare] || null);
    const ready = row.status === 'available' && engineStatus === 'active' && (transport !== 'bridge' || envReady === true);
    models.push({
      key: row.key || row.address,
      address: row.address,
      engine: row.engine || 'unknown',
      engineStatus,
      plan: row.plan || 'unknown',
      transport,
      kind: row.kind || 'unknown',
      tier: row.tier || 'unknown',
      strengths: row.strengths || '',
      priceClass: row.price_class || 'unknown',
      rates,
      levels: row.levels || 'unknown',
      limits: row.limits || '',
      description: row.description || '',
      status: row.status || 'unknown',
      candidate: row.candidate === true,
      envKey,
      envReady,
      ready,
    });
  }

  const rbEngines = (raw.role_bindings && raw.role_bindings.engines) || {};
  const apiProviders = Object.values(apiProvidersMap).map((p) => ({
    id: p.id,
    title: p.title || p.id,
    hostname: p.hostname,
    envKey: p.env_key,
    envReady: Boolean(envPresence[p.env_key]),
    defaultModel: p.default_model || null,
  }));
  const knownEnvKeys = new Set(apiProviders.map((p) => p.envKey).filter(Boolean));
  for (const [k, ready] of Object.entries(envPresence)) {
    if (!/_API_KEY$/i.test(k) || knownEnvKeys.has(k)) continue;
    const base = k.replace(/_API_KEY$/i, '');
    apiProviders.push({
      id: base.toLowerCase(),
      title: base + ' API (.env)',
      hostname: 'auto-detected',
      envKey: k,
      envReady: Boolean(ready),
      defaultModel: null,
    });
  }

  const harnessPresetsMap = raw.harness_presets && typeof raw.harness_presets === 'object' ? raw.harness_presets : {};
  const harnesses = adapters.map((a) => {
    const id = engines.idOf(a);
    const dirSlug = a.dir ? String(a.dir).replace(/^\./, '') : id;
    const candidateKeys = [...new Set([id, dirSlug, a.engine, a.spendTag].filter(Boolean))];
    if (id === 'gemini' && enginesById.antigravity) candidateKeys.push('antigravity');
    if (id === 'zcode') {
      if (enginesById.opencode) candidateKeys.push('opencode');
      if (enginesById.qwen) candidateKeys.push('qwen');
    }
    const engRec = candidateKeys.map((k) => enginesById[k]).find(Boolean) || {};
    const owned = models.filter((m) => candidateKeys.includes(m.engine));
    const rb = candidateKeys.map((k) => rbEngines[k]).find(Boolean) || (id === 'gemini' ? rbEngines.antigravity || null : null);
    const presetSpec = harnessPresetsMap[id] || harnessPresetsMap[dirSlug] || null;
    const status = dormantSet.has(id) || dormantSet.has(dirSlug)
      ? 'inactive'
      : (engRec.status || 'unknown');
    return {
      id,
      title: a.title || engRec.title || a.engine || id,
      status,
      plan: engRec.plan || 'unknown',
      engines: candidateKeys,
      nodeModels: a.nodeModels && typeof a.nodeModels === 'object' ? a.nodeModels : null,
      roleBindings: rb,
      presets: presetSpec,
      modelsTotal: owned.length,
      modelsReady: owned.filter((m) => m.ready).length,
    };
  });

  const externalKeys = Object.keys(apiProvidersMap);
  const externalOwned = models.filter((m) => externalKeys.includes(m.engine));
  harnesses.push({
    id: 'external',
    title: 'External API (bridge)',
    status: apiProviders.some((p) => p.envReady) ? 'active' : 'unavailable',
    plan: apiProviders.map((p) => p.title || p.id).filter(Boolean).join(' + ') || 'External API',
    engines: externalKeys,
    nodeModels: null,
    roleBindings: null,
    presets: null,
    modelsTotal: externalOwned.length,
    modelsReady: externalOwned.filter((m) => m.ready).length,
  });

  return {
    present: true,
    updated: raw.registry && raw.registry.updated ? raw.registry.updated : null,
    apiProviders,
    declaredResources: envDeclared.items,
    systemScanAllowed: envDeclared.systemScanAllowed,
    serviceRoles: Array.isArray(raw.service_roles) ? raw.service_roles : [],
    taskProfiles: Array.isArray(raw.task_profiles) ? raw.task_profiles : [],
    harnesses,
    models,
    brokerHealth,
  };
}

module.exports = { buildModels, readBrokerHealth };
