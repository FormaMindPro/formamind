'use strict';

const fs = require('fs');
const path = require('path');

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

function readGoCostRates(root) {
  const out = {};
  try {
    const p = path.join(root, '.zcode', '.state', 'go-cost-models.json');
    if (!fs.existsSync(p)) return out;
    const doc = JSON.parse(fs.readFileSync(p, 'utf8'));
    if (doc && doc.models && typeof doc.models === 'object') {
      for (const [id, r] of Object.entries(doc.models)) {
        if (r && typeof r === 'object') {
          out[id] = { input: Number(r.input || 0), cache: Number(r.cache || 0), output: Number(r.output || 0) };
        }
      }
    }
  } catch { /* ignore */ }
  return out;
}

function readAdapterNodeModels(root, relPath) {
  try {
    const abs = path.join(root, relPath);
    if (!fs.existsSync(abs)) return null;
    const resolved = require.resolve(abs);
    delete require.cache[resolved];
    const mod = require(resolved);
    return mod && mod.nodeModels && typeof mod.nodeModels === 'object' ? mod.nodeModels : null;
  } catch {
    return null;
  }
}

function readDormantSet(root) {
  const set = new Set();
  try {
    const p = path.join(root, '.forma', 'engines.json');
    if (!fs.existsSync(p)) return set;
    const doc = JSON.parse(fs.readFileSync(p, 'utf8'));
    for (const e of Array.isArray(doc && doc.engines) ? doc.engines : []) {
      if (e && e.dormant) set.add(e.id);
    }
  } catch { /* ignore */ }
  return set;
}

function buildModels(root) {
  const regPath = path.join(root, 'project', 'config', 'models.json');
  if (!fs.existsSync(regPath)) {
    return { present: false, updated: null, apiProviders: [], taskProfiles: [], harnesses: [], models: [] };
  }
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(regPath, 'utf8'));
  } catch {
    return { present: false, updated: null, apiProviders: [], taskProfiles: [], harnesses: [], models: [] };
  }
  const enginesById = {};
  for (const e of Array.isArray(raw.engines) ? raw.engines : []) {
    if (e && e.id) enginesById[e.id] = e;
  }
  const apiProvidersMap = raw.api_providers && typeof raw.api_providers === 'object' ? raw.api_providers : {};
  const envPresence = readEnvPresence(root);
  const envDeclared = readEnvDeclaredResources(root);
  const goRates = readGoCostRates(root);
  const dormantSet = readDormantSet(root);

  const models = [];
  for (const row of Array.isArray(raw.models) ? raw.models : []) {
    if (!row || !row.address) continue;
    const eng = enginesById[row.engine] || {};
    const engineStatus = eng.status || 'unknown';
    const transport = row.transport || (row.engine === 'dsh' ? 'native' : (String(row.address).startsWith('qwen-subscription/') ? 'cli' : (apiProvidersMap[row.engine] ? 'bridge' : 'harness')));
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

  const harnessSpecs = [
    {
      id: 'zcode',
      title: 'Z-Code',
      engines: ['zcode', 'opencode', 'qwen'],
      adapterFile: '.zcode/forma-adapter.cjs',
      rbKey: 'zcode',
      plan: (enginesById.zcode && enginesById.zcode.plan) || 'ZAI + OpenCode Go',
      status: (enginesById.zcode && enginesById.zcode.status) || 'unknown',
    },
    {
      id: 'gemini',
      title: 'Gemini (Antigravity)',
      engines: ['agents', 'antigravity'],
      adapterFile: '.agents/forma-adapter.cjs',
      rbKey: 'antigravity',
      plan: 'Antigravity + Gemini zone',
      status: (enginesById.antigravity && enginesById.antigravity.status) || (enginesById.agents && enginesById.agents.status) || 'unknown',
    },
    {
      id: 'dsh',
      title: 'DeepSeek Harness',
      engines: ['dsh'],
      adapterFile: '.dsh/forma-adapter.cjs',
      rbKey: null,
      plan: (enginesById.dsh && enginesById.dsh.plan) || 'OpenCode Go',
      status: (enginesById.dsh && enginesById.dsh.status) || 'unknown',
    },
    {
      id: 'claude',
      title: 'Claude Code',
      engines: ['claude'],
      adapterFile: '.claude/forma-adapter.cjs',
      rbKey: 'claude',
      plan: 'Claude subscription',
      status: dormantSet.has('claude') ? 'inactive' : ((enginesById.claude && enginesById.claude.status) || 'inactive'),
    },
    {
      id: 'external',
      title: 'External API (bridge)',
      engines: ['openrouter', 'deepseek', 'subq', 'typesafe'],
      adapterFile: null,
      rbKey: null,
      plan: 'OpenRouter + DeepSeek + SubQ + TypeSafe',
      status: apiProviders.some((p) => p.envReady) ? 'active' : 'unavailable',
    },
  ];

  const harnessPresetsMap = raw.harness_presets && typeof raw.harness_presets === 'object' ? raw.harness_presets : {};
  const harnesses = harnessSpecs.map((h) => {
    const owned = models.filter((m) => h.engines.includes(m.engine));
    const nodeModels = h.adapterFile ? readAdapterNodeModels(root, h.adapterFile) : null;
    const rb = h.rbKey && rbEngines[h.rbKey] ? rbEngines[h.rbKey] : null;
    const presetSpec = harnessPresetsMap[h.id] || null;
    return {
      id: h.id,
      title: h.title,
      status: h.status,
      plan: h.plan,
      engines: h.engines,
      nodeModels,
      roleBindings: rb,
      presets: presetSpec,
      modelsTotal: owned.length,
      modelsReady: owned.filter((m) => m.ready).length,
    };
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
  };
}

module.exports = { buildModels };
