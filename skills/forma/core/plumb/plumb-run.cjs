#!/usr/bin/env node
'use strict';
// The external executor's Plumb driver (plumb: jev, OpenRouter / System One Decisions API).
// The model address is a project value: it comes only from project/config/PROJECT.md, the
// routes.plumb_model key. A scrubbed card + a compact roles catalog -> the bridge
// (external-model-bridge.cjs, Decisions API) -> strict JSON {choice, score, noul}.
// Step 1 sends {role, clarity} + state.task (without duplicating the catalog or 46 fit_* noul
// questions) under a preflight byte budget (MAX_PAYLOAD_BYTES), adaptively shrinking criterion
// length at word boundaries (520 -> 360 -> 240 -> 160). Step 2 sends a small follow-up request
// with only the top-2 roles' fit_<role> noul questions and their full scrubbed criteria.
// On a missing key, preflight skip, bridge error or scrub refusal it writes a single-file
// local fallback catalog (.forma/living/plumb-catalog-<engine>.md), appends a telemetry record
// to .forma/living/plumb-events.jsonl, prints {fallback:"local", reason:..., catalog_file:...}
// and exits with code 0. An unreadable or address-less project/config/PROJECT.md refuses with
// exit code 2. On a typesafe bridge error (or token blowup) with SUBQ_API_KEY present, the
// driver retries once on subq:subq-snap-1.3; every fallback carries a broker_alert field.
//
// Usage:
//   node .forma/plumb/plumb-run.cjs <card.md> [--root DIR] [--engine ID | --roles-dir PATH]
//                                   [--site host[,host]] [--out FILE] [--write]
//
// --write: on a jev answer it appends one Plumb line to the end of the card's "## History" zone
// (role, confidence, gap, clarity, noul, executor, the verdict against the PROJECT.md thresholds,
// the spend in its own unit: tokens, ms, USD) and prints the same JSON. With {fallback:"local"}
// no history line is written.
//
// Roles catalog: --roles-dir (the path as is) or --engine via .forma/dashboard/lib/engines.cjs
// (sourcesOf(ad).runRolesDir). Without arguments - active engine via FORMA_ENGINE or the first
// adapter with an existing runRolesDir.
//
// The output contract is {choice, score, noul}, plus meta (not part of the contract, only for
// the spend line): usage, cost_usd, duration_ms, id, model_served, roles_dir, roles.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const i18n = require('../i18n/index.cjs');

// The scrubber and the bridge sit next to the driver, in .forma/scripts, or in the active engine's scriptsDir.
function requireSibling(name) {
  const candidates = [__dirname, path.join(__dirname, '..', 'scripts')];
  for (const dir of candidates) {
    const file = path.join(dir, name);
    if (fs.existsSync(file)) return require(file);
  }
  const enginesCandidates = [
    path.join(__dirname, '..', 'dashboard', 'lib', 'engines.cjs'),
    path.join(process.cwd(), '.forma', 'dashboard', 'lib', 'engines.cjs'),
  ];
  for (const ep of enginesCandidates) {
    if (!fs.existsSync(ep)) continue;
    try {
      const engines = require(ep);
      const roots = [path.resolve(__dirname, '..', '..'), process.cwd()];
      for (const root of roots) {
        const adapters = engines.loadAdapters(root);
        if (!adapters.length) continue;
        const preferred = (process.env.FORMA_ENGINE || '').trim();
        const ordered = preferred
          ? [
              ...adapters.filter((a) => [engines.idOf(a), a.engine, a.spendTag, a.dir && String(a.dir).replace(/^\./, ''), a.dir].includes(preferred)),
              ...adapters.filter((a) => ![engines.idOf(a), a.engine, a.spendTag, a.dir && String(a.dir).replace(/^\./, ''), a.dir].includes(preferred)),
            ]
          : adapters;
        for (const ad of ordered) {
          const dir = engines.resolveRel(root, engines.sourcesOf(ad).scriptsDir);
          const file = path.join(dir, name);
          if (fs.existsSync(file)) return require(file);
        }
      }
    } catch {
      // continue searching
    }
  }
  throw new Error(`module not found: ${name}`);
}
const { extractTask, loadSecrets, scrub, residue } = requireSibling('plumb-scrub.cjs');
const { loadEnvKeyOptional, callDecisions, estimateCostUsd } = requireSibling('external-model-bridge.cjs');

// The model address is a project value, never the driver's: project/config/PROJECT.md, the first
// `provider/model` in the line with the routes.plumb_model key. No readable address - a throw naming the
// file, never an in-memory default.
const PROJECT_FILE = 'project/config/PROJECT.md';

// Compact criterion ceiling, guaranteed positive/negative quotas, and adaptive preflight payload budget.
const TAKES_MAX = 300;
const DOES_NOT_TAKE_MAX = 220;
const CATALOG_CRITERION_MAX = TAKES_MAX + DOES_NOT_TAKE_MAX;
const MAX_PAYLOAD_BYTES = 48000;
const CRITERION_STEPS = [CATALOG_CRITERION_MAX, 360, 240, 160];
const CATALOG_CACHE_SCHEMA = 2;

// The analogue fallback on the same /v1/systemone contract (registry service role "plumb"):
// retried once when the typesafe call errors or blows the token budget and its key is present.
const FALLBACK_PROVIDER = 'subq';
const FALLBACK_MODEL = 'subq-snap-1.3';
const FALLBACK_ENV_KEY = 'SUBQ_API_KEY';

function readModelTarget(root) {
  let md;
  try {
    md = fs.readFileSync(path.join(root, 'project', 'config', 'PROJECT.md'), 'utf8');
  } catch (e) {
    throw new Error(`no external executor address: ${PROJECT_FILE} is unreadable (${e.code || e.message})`);
  }
  const row = md.split(/\r?\n/).find((l) => l.includes('routes.plumb_model'));
  const cell = row ? row.split('-->').slice(1).join('-->') : '';
  const m = /`(?:([a-z0-9-]+):([\w.-]+(?:\/[\w.:-]+)?)|([\w.-]+\/[\w.:-]+))`/.exec(cell);
  if (!m) throw new Error(`no external executor address: ${PROJECT_FILE} has no readable routes.plumb_model key`);
  const provider = m[1] || 'openrouter';
  const model = m[2] || m[3];
  const envByProvider = {
    typesafe: 'TYPESAFE_API_KEY',
    subq: 'SUBQ_API_KEY',
    deepseek: 'DEEPSEEK_API_KEY',
    openrouter: 'OPENROUTER_API_KEY',
  };
  return {
    provider,
    model,
    address: m[1] ? `${m[1]}:${model}` : model,
    envKey: envByProvider[provider] || 'OPENROUTER_API_KEY',
  };
}

function readModel(root) {
  return readModelTarget(root).model;
}

function parseArgs(argv) {
  const a = { card: null, root: process.cwd(), site: [], out: null, engine: null, rolesDir: null, write: false, dry: false };
  for (let i = 0; i < argv.length; i++) {
    const v = argv[i];
    if (v === '--root') a.root = path.resolve(argv[++i]);
    else if (v === '--engine') a.engine = argv[++i];
    else if (v === '--roles-dir') a.rolesDir = argv[++i];
    else if (v === '--site') a.site.push(...argv[++i].split(',').map((s) => s.trim().toLowerCase()).filter(Boolean));
    else if (v === '--out') a.out = argv[++i];
    else if (v === '--write') a.write = true;
    else if (v === '--dry') a.dry = true;
    else if (!a.card) a.card = v;
  }
  return a;
}

function adapterMatches(engines, ad, name) {
  return [
    engines.idOf(ad),
    ad.engine,
    ad.spendTag,
    ad.dir && String(ad.dir).replace(/^\./, ''),
    ad.dir,
  ].includes(name);
}

// Roles catalog: --roles-dir > --engine adapter's runRolesDir > FORMA_ENGINE > first adapter with existing runRolesDir.
function resolveRolesContext(a) {
  const enginesPath = path.join(a.root, '.forma', 'dashboard', 'lib', 'engines.cjs');
  if (a.rolesDir) {
    const rolesDir = path.resolve(a.root, a.rolesDir);
    let engineId = a.engine || (process.env.FORMA_ENGINE || '').trim() || 'custom';
    try {
      if (fs.existsSync(enginesPath)) {
        const engines = require(enginesPath);
        const adapters = engines.loadAdapters(a.root);
        const match = a.engine
          ? adapters.find((x) => adapterMatches(engines, x, a.engine))
          : adapters.find((x) => path.resolve(engines.resolveRel(a.root, engines.sourcesOf(x).runRolesDir)) === path.resolve(rolesDir));
        if (match) engineId = engines.idOf(match);
      }
    } catch {
      // keep fallback engineId
    }
    return { rolesDir, engineId };
  }
  const engines = require(enginesPath);
  const adapters = engines.loadAdapters(a.root);
  if (a.engine) {
    const adapter = adapters.find((x) => adapterMatches(engines, x, a.engine));
    if (!adapter) throw new Error(`unknown engine: ${a.engine}`);
    return {
      rolesDir: engines.resolveRel(a.root, engines.sourcesOf(adapter).runRolesDir),
      engineId: engines.idOf(adapter),
    };
  }
  const preferred = (process.env.FORMA_ENGINE || '').trim();
  if (preferred) {
    const envAd = adapters.find((x) => adapterMatches(engines, x, preferred));
    if (envAd) {
      const dir = engines.resolveRel(a.root, engines.sourcesOf(envAd).runRolesDir);
      if (fs.existsSync(dir)) {
        return { rolesDir: dir, engineId: engines.idOf(envAd) };
      }
    }
  }
  for (const ad of adapters) {
    const dir = engines.resolveRel(a.root, engines.sourcesOf(ad).runRolesDir);
    if (fs.existsSync(dir)) {
      return { rolesDir: dir, engineId: engines.idOf(ad) };
    }
  }
  throw new Error('no engine adapter with an existing runRolesDir found');
}

function resolveRolesDir(a) {
  return resolveRolesContext(a).rolesDir;
}

function cleanOneLine(s) {
  return String(s || '')
    .replace(/\*\*/g, '')
    .replace(/(?:^|\n)\s*[-*]\s+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function truncateAtWord(raw, maxLen) {
  const s = String(raw || '').replace(/\s+/g, ' ').trim();
  if (maxLen <= 0) return { text: '', truncated: s.length > 0 };
  if (s.length <= maxLen) return { text: s, truncated: false };
  if (maxLen <= 3) return { text: s.slice(0, maxLen), truncated: true };
  const limit = maxLen - 3;
  const win = s.slice(0, limit + 1);
  const lastSpace = win.lastIndexOf(' ');
  if (lastSpace > 0) {
    return { text: win.slice(0, lastSpace).trimEnd() + '...', truncated: true };
  }
  return { text: s.slice(0, limit) + '...', truncated: true };
}

// Split a "## Takes / does not take" section into separate positive and negative halves.
function splitTakesAndDoesNotTake(raw) {
  const s = String(raw || '').replace(/\r\n/g, '\n').trim();
  if (!s) return { takes: '', doesNotTake: '' };
  const dntMatch = /(?:^|\n)\s*(?:[-*]\s*)?\**\s*does\s+not\s+take\s*:?\s*\**\s*:?\s*/i.exec(s);
  if (!dntMatch) {
    const tOnly = s.replace(/^\s*(?:[-*]\s*)?\**\s*takes\s*:?\s*\**\s*:?\s*/i, '');
    return { takes: cleanOneLine(tOnly), doesNotTake: '' };
  }
  const before = s.slice(0, dntMatch.index).trim();
  const after = s.slice(dntMatch.index + dntMatch[0].length).trim();
  const takesRaw = before.replace(/^\s*(?:[-*]\s*)?\**\s*takes\s*:?\s*\**\s*:?\s*/i, '');
  return {
    takes: cleanOneLine(takesRaw),
    doesNotTake: cleanOneLine(after),
  };
}

// Compact role criterion with guaranteed separate quotas for Takes (<= TAKES_MAX)
// and Does not take (<= DOES_NOT_TAKE_MAX) so a long description never cuts off
// negative boundaries. Truncated strictly at word boundaries with "...".
function compactCriterionMeta(r, maxLen = CATALOG_CRITERION_MAX) {
  const desc = cleanOneLine(r && r.desc);
  const tdn = cleanOneLine(r && r.tdn);
  const take = cleanOneLine(r && r.take);
  const rawText = cleanOneLine(r && r.text);
  const split = splitTakesAndDoesNotTake(r && r.tdn);

  if (split.doesNotTake) {
    const sep = ' | ';
    const takesLabel = 'Takes: ';
    const dntLabel = 'Does not take: ';
    const posContent = split.takes || take || desc;
    const posLabel = split.takes ? takesLabel : (take ? 'When to take: ' : '');

    // Guaranteed negative boundary quota (scaled proportionally when shrinking below 520).
    const baseDntQuota = maxLen >= CATALOG_CRITERION_MAX
      ? DOES_NOT_TAKE_MAX
      : Math.max(40, Math.floor(maxLen * (DOES_NOT_TAKE_MAX / CATALOG_CRITERION_MAX)));
    const dntBudget = Math.min(DOES_NOT_TAKE_MAX, baseDntQuota, maxLen);
    const dntInnerMax = Math.max(0, dntBudget - dntLabel.length);
    const dntRes = dntInnerMax > 0
      ? truncateAtWord(split.doesNotTake, dntInnerMax)
      : { text: '', truncated: true };
    const dntPart = dntRes.text ? `${dntLabel}${dntRes.text}` : '';

    if (!posContent) {
      return dntPart
        ? { text: dntPart, truncated: dntRes.truncated }
        : truncateAtWord(tdn || desc || rawText, maxLen);
    }

    const availableForPos = maxLen - (dntPart ? dntPart.length + sep.length : 0);
    const posBudget = Math.min(TAKES_MAX, Math.max(0, availableForPos));
    const posInnerMax = Math.max(0, posBudget - posLabel.length);
    if (posInnerMax <= 0) {
      return { text: dntPart, truncated: true };
    }
    const posRes = truncateAtWord(posContent, posInnerMax);
    const posPart = posRes.text ? `${posLabel}${posRes.text}` : '';
    const joined = posPart && dntPart ? `${posPart}${sep}${dntPart}` : (posPart || dntPart);
    return {
      text: joined,
      truncated: Boolean(posRes.truncated || dntRes.truncated),
    };
  }

  if (!desc) {
    return truncateAtWord(tdn || take || rawText, maxLen);
  }
  if (desc.length > maxLen) {
    return truncateAtWord(desc, maxLen);
  }
  const extra = split.takes || tdn || take;
  if (!extra) return { text: desc, truncated: false };
  const rem = maxLen - desc.length;
  if (rem < 24) return { text: desc, truncated: true };
  const ex = truncateAtWord(extra, rem - 3);
  if (!ex.text) return { text: desc, truncated: true };
  return { text: `${desc} | ${ex.text}`, truncated: ex.truncated };
}

function compactCriterion(r, maxLen = CATALOG_CRITERION_MAX) {
  return compactCriterionMeta(r, maxLen).text;
}

// Backward-compatible alias for compactCriterion.
function compactDesc(r, maxLen = CATALOG_CRITERION_MAX) {
  return compactCriterion(r, maxLen);
}

function readRolesFromDir(dir, byName) {
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.md')).sort()) {
    const name = f.replace(/\.md$/, '');
    if (byName.has(name)) continue;
    const md = fs.readFileSync(path.join(dir, f), 'utf8');
    const desc = (/^description:\s*(.+)$/m.exec(md) || [])[1] || '';
    const take = (/## When to take\s+([\s\S]*?)(?:\n## |$)/.exec(md) || [])[1] || '';
    const tdn = (/## Takes \/ does not take\s+([\s\S]*?)(?:\n## |$)/.exec(md) || [])[1] || '';
    byName.set(name, {
      name,
      desc: desc.trim(),
      take: take.trim(),
      tdn: tdn.trim(),
      text: `${desc.trim()}\n${take.trim()}\n${tdn.trim()}`.trim(),
    });
  }
}

function extensionRunDirs(root) {
  const dirs = [];
  const ext = path.join(root, 'project', 'extensions');
  if (!fs.existsSync(ext)) return dirs;
  function walk(dir, depth) {
    const runDir = path.join(dir, 'agents', 'run');
    try {
      if (fs.existsSync(runDir) && fs.statSync(runDir).isDirectory()) dirs.push(runDir);
    } catch {
      // ignore unreadable path
    }
    if (depth >= 3) return;
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (!e.isDirectory() || e.name === 'agents') continue;
      walk(path.join(dir, e.name), depth + 1);
    }
  }
  walk(ext, 0);
  return dirs.sort();
}

function canonicalRunDirs(root) {
  const dir = path.join(root, '.forma', 'protocol', 'skills', 'forma', 'core', 'agents-canon', 'run');
  try {
    if (fs.existsSync(dir) && fs.statSync(dir).isDirectory()) return [dir];
  } catch {
    // ignore unreadable path
  }
  return [];
}

function buildCatalog(roleDir, extraDirs = []) {
  const byName = new Map();
  for (const dir of extraDirs) {
    try { readRolesFromDir(dir, byName); } catch { /* ignore unreadable extension dir */ }
  }
  readRolesFromDir(roleDir, byName);
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function safeEngineKey(engineId) {
  return String(engineId || 'default').replace(/[^a-z0-9_-]/gi, '-') || 'default';
}

function catalogFingerprint({ roles, roleDirs = [], secrets, siteHosts }) {
  const h = crypto.createHash('sha256');
  h.update(`schema:${CATALOG_CACHE_SCHEMA}\n`);
  h.update(`quotas:${TAKES_MAX}:${DOES_NOT_TAKE_MAX}:${CATALOG_CRITERION_MAX}\n`);
  // Include role file mtime/size when available plus exact parsed content hash.
  for (const dir of roleDirs) {
    try {
      const files = fs.readdirSync(dir).filter((n) => n.endsWith('.md')).sort();
      for (const f of files) {
        const st = fs.statSync(path.join(dir, f));
        h.update(`stat:${dir}:${f}:${st.size}:${Math.floor(st.mtimeMs)}\n`);
      }
    } catch {
      // ignore missing/unreadable dir
    }
  }
  for (const r of roles) {
    h.update(`role:${r.name}\0${r.desc}\0${r.take}\0${r.tdn}\n`);
  }
  // Never store secret values in the cache; only fold a sorted hash into the cache key
  // so changing .env or --site immediately invalidates the cached scrubbed catalog.
  const sites = siteHosts ? [...siteHosts].sort() : [];
  h.update(`sites:${sites.join(',')}\n`);
  if (secrets) {
    const rawValues = [];
    const serialize = (item) => (typeof item === 'string' ? item : JSON.stringify(item));
    if (secrets instanceof Map) {
      for (const [val, name] of secrets.entries()) {
        rawValues.push(`${String(name)}=${String(val)}`);
      }
    } else if (Array.isArray(secrets)) {
      for (const s of secrets) rawValues.push(serialize(s));
    } else if (typeof secrets === 'object') {
      for (const k of Object.keys(secrets).sort()) {
        const v = secrets[k];
        if (v instanceof Map) {
          for (const [mk, mv] of v.entries()) rawValues.push(`${k}:${String(mk)}=${String(mv)}`);
        } else if (v instanceof Set) rawValues.push(`${k}=${[...v].map(serialize).sort().join('\0')}`);
        else if (Array.isArray(v)) rawValues.push(`${k}=${v.map(serialize).sort().join('\0')}`);
        else if (typeof v === 'string') rawValues.push(`${k}=${v}`);
        else rawValues.push(`${k}=${serialize(v)}`);
      }
    }
    rawValues.sort();
    h.update(`sec:${crypto.createHash('sha256').update(rawValues.join('\n')).digest('hex')}\n`);
  }
  return h.digest('hex').slice(0, 16);
}

function catalogCachePath(root, engineId, hash) {
  return path.join(root, '.forma', 'living', '.cache', `plumb-scrubbed-${safeEngineKey(engineId)}-${hash}.json`);
}

function loadOrScrubCatalog({ root, engineId, roles, roleDirs = [], secrets, siteHosts, includeCompact = true }) {
  const hash = catalogFingerprint({ roles, roleDirs, secrets, siteHosts });
  const canCache = Boolean(root && fs.existsSync(path.join(root, '.forma')));
  const cacheFile = canCache ? catalogCachePath(root, engineId, hash) : null;

  if (cacheFile && fs.existsSync(cacheFile)) {
    try {
      const cached = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
      if (
        cached &&
        cached.schema === CATALOG_CACHE_SCHEMA &&
        cached.hash === hash &&
        cached.byRoleFull &&
        (!includeCompact || (cached.byRoleCompact && cached.compactBaseMeta))
      ) {
        return {
          ok: true,
          cacheHit: true,
          cacheHash: hash,
          cacheFile,
          byRoleFull: cached.byRoleFull,
          byRoleCompact: cached.byRoleCompact || {},
          compactBaseMeta: new Map(Object.entries(cached.compactBaseMeta || {})),
          catalogCounts: cached.catalogCounts || {},
        };
      }
    } catch {
      // corrupt cache falls through to fresh scrub
    }
  }

  const fullCatalogText = roles.map((r) => `### ${r.name}\n${r.text}`).join('\n\n');
  const { text: scrubbedFullCatalog, counts: catalogCounts } = scrub(fullCatalogText, secrets, siteHosts);
  const fullResidue = residue(scrubbedFullCatalog, secrets);
  if (fullResidue.length) {
    return { ok: false, refused: fullResidue, cacheHit: false, cacheHash: hash };
  }
  const byRoleFull = splitScrubbedSections(scrubbedFullCatalog);

  let byRoleCompact = {};
  const compactBaseMetaObj = {};
  if (includeCompact) {
    const compactCatalogText = roles.map((r) => {
      const m = compactCriterionMeta(r, CATALOG_CRITERION_MAX);
      compactBaseMetaObj[r.name] = m.truncated;
      return `### ${r.name}\n${m.text}`;
    }).join('\n\n');
    const { text: scrubbedCompactCatalog } = scrub(compactCatalogText, secrets, siteHosts);
    const compactResidue = residue(scrubbedCompactCatalog, secrets);
    if (compactResidue.length) {
      return { ok: false, refused: compactResidue, cacheHit: false, cacheHash: hash };
    }
    byRoleCompact = splitScrubbedSections(scrubbedCompactCatalog);
  }

  if (cacheFile) {
    try {
      const cacheDir = path.dirname(cacheFile);
      fs.mkdirSync(cacheDir, { recursive: true });
      const prefix = `plumb-scrubbed-${safeEngineKey(engineId)}-`;
      try {
        for (const f of fs.readdirSync(cacheDir)) {
          if (f.startsWith(prefix) && f.endsWith('.json') && path.join(cacheDir, f) !== cacheFile) {
            fs.rmSync(path.join(cacheDir, f), { force: true });
          }
        }
      } catch {
        // pruning old cache entries is best-effort
      }
      const record = {
        schema: CATALOG_CACHE_SCHEMA,
        engine: safeEngineKey(engineId),
        hash,
        rolesCount: roles.length,
        byRoleFull,
        byRoleCompact,
        compactBaseMeta: compactBaseMetaObj,
        catalogCounts: catalogCounts || {},
      };
      fs.writeFileSync(cacheFile, JSON.stringify(record), 'utf8');
    } catch {
      // caching must never break plumb
    }
  }

  return {
    ok: true,
    cacheHit: false,
    cacheHash: hash,
    cacheFile,
    byRoleFull,
    byRoleCompact,
    compactBaseMeta: new Map(Object.entries(compactBaseMetaObj)),
    catalogCounts: catalogCounts || {},
  };
}

// Writes a single-file pre-scrubbed catalog for local fallback reading (.forma/living/plumb-catalog-<engine>.md).
function writeLocalFallbackCatalog(root, engineId, scrubbedRoles) {
  if (!root || !Array.isArray(scrubbedRoles)) return null;
  try {
    const safeEngine = String(engineId || 'default').replace(/[^a-z0-9_-]/gi, '-') || 'default';
    const rel = `.forma/living/plumb-catalog-${safeEngine}.md`;
    const abs = path.join(root, '.forma', 'living', `plumb-catalog-${safeEngine}.md`);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    const body = scrubbedRoles.map((r) => {
      const content = r.text || [r.desc, r.tdn || r.take].filter(Boolean).join('\n');
      return `### ${r.name}\n${String(content || '').trim()}`;
    }).join('\n\n');
    fs.writeFileSync(abs, body + (body ? '\n' : ''), 'utf8');
    return rel;
  } catch {
    return null;
  }
}

function safeCardLabel(cardArg, root) {
  if (!cardArg) return null;
  const base = path.basename(String(cardArg), '.md');
  const m = /^(card-\d+)/i.exec(base);
  if (m) return m[1].toLowerCase();
  if (root) {
    try {
      const rel = path.relative(root, path.resolve(cardArg)).split(path.sep).join('/');
      if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) return rel;
    } catch {
      // fall through
    }
  }
  return base;
}

// Appends one telemetry JSONL line to <root>/.forma/living/plumb-events.jsonl when .forma/ exists.
function appendPlumbEvent(root, event) {
  if (!root || !event) return;
  try {
    const formaDir = path.join(root, '.forma');
    if (!fs.existsSync(formaDir)) return;
    const livingDir = path.join(formaDir, 'living');
    fs.mkdirSync(livingDir, { recursive: true });
    const file = path.join(livingDir, 'plumb-events.jsonl');
    fs.appendFileSync(file, JSON.stringify(event) + '\n', 'utf8');
  } catch {
    // telemetry must never fail the driver
  }
}

// The thresholds from PROJECT.md (the "Plumb" table row), the executor's set: jev - the text after "jev:",
// local - before "jev:". The keys are English (leader, gap, noul, clarity); local words are aliases.
// leader/gap are percents, clarity is 0..4; noul may be written as a fraction 0..1 (0.75) or a percent
// (75) - the comparison normalizes it to a fraction. For local, noul and clarity may be null.
function readThresholds(root, executor) {
  try {
    const md = fs.readFileSync(path.join(root, 'project', 'config', 'PROJECT.md'), 'utf8');
    // The thresholds as separate table rows by the plumb.<executor>.<threshold> keys.
    const who = executor === 'local' ? 'local' : 'jev';
    const byRow = { leader: null, gap: null, noul: null, clarity: null };
    for (const f of Object.keys(byRow)) byRow[f] = i18n.rowNumber(md, `plumb.${who}.${f}`);
    const needed = who === 'jev' ? Object.values(byRow) : [byRow.leader, byRow.gap];
    const ok = (v) => v !== null && Number.isFinite(v); // NaN counts as unread, never as a pass
    if (needed.every(ok)) return who === 'jev' ? byRow : { ...byRow, noul: null, clarity: null };
    // The older shape: the thresholds inside the "Plumb" row as the text "leader >= 60 %".
    let row = md.split(/\r?\n/).find((l) => /plumb/i.test(l) && /\u2265/.test(l));
    if (!row) return null;
    const cut = row.search(/jev\s*:/i);
    const isJev = (executor || 'jev') === 'jev';
    if (cut >= 0) row = isJev ? row.slice(cut) : row.slice(0, cut);
    const num = (re) => { const m = re.exec(row); return m ? Number(m[1].replace(',', '.')) : null; };
    // The capture stops before a list comma: "0.75," is 0.75, not "0.75." - Number("0.75.") is NaN.
    const re = (key, between) => new RegExp(`(?:${i18n.alt(key)})${between}\u2265\\s*(\\d+(?:[.,]\\d+)?)`, 'i');
    const t = {
      leader: num(re('plumb.leader', '\\s*')),
      gap: num(re('plumb.gap', '[^\u2265]*')),
      noul: num(re('plumb.noul', '[^\u2265]*')),
      clarity: num(re('plumb.clarity', '[^\u2265]*')),
    };
    const required = isJev ? Object.values(t) : [t.leader, t.gap];
    return required.some((v) => v === null || !Number.isFinite(v)) ? null : t;
  } catch (e) {
    return null;
  }
}

// The Plumb line for the card's history.
function plumbLine(result, root) {
  const { choice, score, noul, meta } = result;
  const probs = Object.entries(choice.probabilities).sort((x, y) => y[1] - x[1]);
  const lead = probs[0] ? probs[0][1] : 0;
  const second = probs[1] ? probs[1][1] : 0;
  const gap = lead - second;
  const leadNoul = noul[choice.role];
  const t = readThresholds(root, meta.executor);
  let outcome;
  if (!t) outcome = i18n.message('plumb.thresholds_unread', null, 'ru');
  else {
    const miss = [];
    if (lead < t.leader) miss.push(i18n.message('plumb.miss_leader', { v: lead, t: t.leader }, 'ru'));
    if (gap < t.gap) miss.push(i18n.message('plumb.miss_gap', { v: gap, t: t.gap }, 'ru'));
    if (t.noul !== null) {
      // noul arrives as a fraction 0..1; the threshold may be a fraction (0.75) or a percent (75): the
      // threshold is normalized to a fraction, the comparison and the message stay in one unit.
      const tFrac = t.noul <= 1 ? t.noul : t.noul / 100;
      if (typeof leadNoul !== 'number') miss.push(i18n.message('plumb.miss_noul_missing', { t: tFrac }, 'ru'));
      else if (leadNoul < tFrac) miss.push(i18n.message('plumb.miss_noul', { v: leadNoul, t: tFrac }, 'ru'));
    }
    if (t.clarity !== null && score.clarity < t.clarity) miss.push(i18n.message('plumb.miss_clarity', { v: score.clarity, t: t.clarity }, 'ru'));
    outcome = miss.length ? i18n.message('plumb.below_threshold', { miss: miss.join('; ') }, 'ru') : i18n.message('plumb.thresholds_passed', null, 'ru');
  }
  const u = meta.usage || {};
  const d = new Date();
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const spend = i18n.message('plumb.spend_line', {
    model: meta.model_requested, id: meta.id || 'id unknown',
    tok_in: u.prompt_tokens ?? 'unknown', tok_out: u.completion_tokens ?? 'unknown',
    ms: meta.duration_ms, cost: meta.cost_usd === null ? 'cost unknown' : '$' + meta.cost_usd,
  }, 'ru');
  const line = i18n.message('plumb.history_line', {
    date, executor: meta.executor, spend, role: choice.role, lead, gap, clarity: score.clarity,
    noul: leadNoul ?? i18n.message('plumb.no_value', null, 'ru'),
    outcome,
  }, 'ru');
  const alert = (result && result.broker_alert) || (meta && meta.broker_alert);
  if (alert && (alert.to || alert.trigger)) {
    return `${line} [fallback -> ${alert.to || 'unknown'}: ${alert.trigger || 'fallback'}]`;
  }
  return line;
}

// Appends the line to the end of the "## History" zone; no zone - an error.
function appendHistory(cardFile, line) {
  const md = fs.readFileSync(cardFile, 'utf8');
  const nl = md.includes('\r\n') ? '\r\n' : '\n';
  const lines = md.split(/\r?\n/);
  const start = lines.findIndex((l) => i18n.headingRe('zone.history', '').test(l));
  if (start < 0) throw new Error(i18n.message('plumb.no_history_zone', null, 'ru'));
  let end = lines.findIndex((l, i) => i > start && /^##\s/.test(l));
  if (end < 0) end = lines.length;
  let at = end;
  while (at > start + 1 && lines[at - 1].trim() === '') at--;
  lines.splice(at, 0, line);
  fs.writeFileSync(cardFile, lines.join(nl));
}

function emit(obj, outFile) {
  const json = JSON.stringify(obj, null, 2);
  if (outFile) fs.writeFileSync(outFile, json);
  else console.log(json);
}

// The Broker alert carried by every fallback: what failed, from which address, to where the driver
// went instead - so the Broker trigger point (external bridge failure or fallback) fires with the
// problem description attached, never as a bare "local".
function brokerAlert(trigger, problem, to, from) {
  return {
    trigger: String(trigger || 'fallback'),
    problem: String(problem || 'unknown'),
    from: from || null,
    to: to ? `${to.provider}:${to.model}` : 'local',
  };
}

function outcomeForFallbackReason(reason) {
  if (reason === 'preflight-budget-exceeded') return 'preflight-skip';
  if (reason === 'scrub-refused') return 'scrub-refused';
  if (reason === 'bad-response') return 'bad-response';
  if (reason === 'error') return 'error';
  return 'fallback-local';
}

function shortHash16(text) {
  return crypto.createHash('sha256').update(String(text || ''), 'utf8').digest('hex').slice(0, 16);
}

// Deterministic digest of the post-truncation catalog sent to Plumb (v2 telemetry).
function catalogDigest(roles, criteriaByRole) {
  const rows = (roles || []).map((r) => {
    const name = typeof r === 'string' ? r : r.name;
    const text = (criteriaByRole && criteriaByRole[name]) || (typeof r === 'object' ? (r.text || '') : '');
    return `${name}:${crypto.createHash('sha256').update(String(text), 'utf8').digest('hex')}`;
  }).sort();
  return shortHash16(rows.join('\n'));
}

// Strict >= verdict against driver thresholds; boundary (noul === thr.noul) is a match.
function evaluatePlumbVerdict({ driver, lead, gap, clarity, leadNoul, thresholds }) {
  if (!thresholds) return { verdict: null, miss_reason: null };
  if (typeof lead === 'number' && thresholds.leader != null && lead < thresholds.leader) {
    return { verdict: 'miss', miss_reason: 'leader' };
  }
  if (typeof gap === 'number' && thresholds.gap != null && gap < thresholds.gap) {
    return { verdict: 'miss', miss_reason: 'gap' };
  }
  if (thresholds.clarity != null && typeof clarity === 'number' && clarity < thresholds.clarity) {
    return { verdict: 'miss', miss_reason: 'clarity' };
  }
  if (driver === 'jev' && thresholds.noul != null) {
    const tFrac = thresholds.noul <= 1 ? thresholds.noul : thresholds.noul / 100;
    if (typeof leadNoul !== 'number' || leadNoul < tFrac) {
      return { verdict: 'miss', miss_reason: 'noul' };
    }
  }
  return { verdict: 'match', miss_reason: null };
}

const ROLE_DELTA_BETWEEN_RE = /\brole\s+(?:created|extended):/i;
const PLUMB_HISTORY_RE = /^\s*-\s*`Plumb`\s*,/i;
const PLUMB_MISS_HISTORY_RE = /below threshold|miss|\u043d\u0438\u0436\u0435 \u043f\u043e\u0440\u043e\u0433\u0430/i;

// Count consecutive misses for a task where a Kit role delta occurred between misses.
function countMissesWithRoleDelta(historyText) {
  const lines = String(historyText || '').split(/\r?\n/);
  let count = 0;
  let sawRoleDeltaAfterMiss = false;
  for (const line of lines) {
    if (ROLE_DELTA_BETWEEN_RE.test(line)) {
      if (count > 0) sawRoleDeltaAfterMiss = true;
      continue;
    }
    if (!PLUMB_HISTORY_RE.test(line)) continue;
    if (PLUMB_MISS_HISTORY_RE.test(line)) {
      if (count === 0 || sawRoleDeltaAfterMiss) {
        count += 1;
        sawRoleDeltaAfterMiss = false;
      }
    } else {
      count = 0;
      sawRoleDeltaAfterMiss = false;
    }
  }
  return count;
}

// Build a deduplicated plumb.wave_misses event + threshold.stop items for miss_n >= 2.
function buildWaveMissesBatch({ events = [], cardHistories = {}, goal = null, wave = null }) {
  const skipped = [];
  const byPair = new Map();
  for (const ev of events) {
    if (!ev || ev.schema !== 2) { skipped.push(ev && ev.card); continue; }
    if (ev.verdict !== 'miss') continue;
    if (!ev.task_hash || !ev.role) { skipped.push(ev.card); continue; }
    const key = `${ev.task_hash}|${ev.role}`;
    const prev = byPair.get(key);
    byPair.set(key, {
      card: ev.card || null,
      task_hash: ev.task_hash,
      best_role: ev.role,
      score: ev.score ?? null,
      noul: ev.noul ?? null,
      driver: ev.driver || 'jev',
      miss_reason: ev.miss_reason || null,
      dup_n: prev ? prev.dup_n + 1 : 1,
      ts: ev.ts || '',
      event_id: ev.id || ev.ts || '',
    });
  }
  const items = [];
  const stops = [];
  for (const item of byPair.values()) {
    const hist = item.card ? (cardHistories[item.card] || '') : '';
    const miss_n = Math.max(1, countMissesWithRoleDelta(hist));
    const entry = {
      card: item.card,
      task_hash: item.task_hash,
      best_role: item.best_role,
      score: item.score,
      noul: item.noul,
      driver: item.driver,
      miss_reason: item.miss_reason,
      miss_n,
      dup_n: item.dup_n,
    };
    if (miss_n >= 2) {
      stops.push({
        event: 'threshold.stop',
        target: 'Intent',
        card: item.card,
        role: item.best_role,
        score: item.score,
        noul: item.noul,
        miss_n,
        miss_reason: item.miss_reason,
      });
    } else {
      items.push(entry);
    }
  }
  if (!items.length) return { event: null, stops, skipped };
  const sig = crypto.createHash('sha1')
    .update(items.map((x) => `${x.task_hash}|${x.best_role}`).sort().join('\n'))
    .digest('hex')
    .slice(0, 8);
  const last = [...byPair.values()].sort((a, b) => String(a.ts).localeCompare(String(b.ts))).pop();
  return {
    event: {
      event: 'plumb.wave_misses',
      board: 'protocol',
      goal,
      triggered_by: last ? last.event_id : null,
      dedupe_key: `plumb.wave_misses:${goal || 'none'}:${wave ?? 'none'}:${sig}`,
      ttl_s: 259200,
      payload: { wave, items },
    },
    stops,
    skipped,
  };
}

function buildTelemetryEvent(ctx, outcome, reason, alert) {
  return {
    schema: 2,
    ts: new Date().toISOString(),
    card: safeCardLabel(ctx.card, ctx.root),
    engine: ctx.engineId || null,
    driver: ctx.driver || 'jev',
    role: ctx.role ?? null,
    score: ctx.score ?? null,
    gap: ctx.gap ?? null,
    clarity: ctx.clarity ?? null,
    noul: ctx.noul ?? null,
    thr: ctx.thr ?? null,
    verdict: ctx.verdict ?? null,
    miss_reason: ctx.miss_reason ?? null,
    task_hash: ctx.taskHash || null,
    catalog_digest: ctx.catalogDigest || null,
    rolesCount: ctx.rolesCount ?? null,
    truncatedRoles: ctx.truncatedRoles ?? null,
    payloadBytes: ctx.payloadBytes ?? null,
    configuredModel: ctx.configuredModel || null,
    servedModel: ctx.servedModel || null,
    outcome,
    reason: reason || null,
    broker_alert: alert || null,
    promptTokens: ctx.promptTokens ?? null,
    completionTokens: ctx.completionTokens ?? null,
    durationMs: ctx.durationMs ?? (ctx.startedAt ? Date.now() - ctx.startedAt : 0),
    catalogCacheHit: ctx.catalogCacheHit ?? null,
  };
}

function fallback(reason, extra, outFile, from, ctx) {
  const problem = (extra && extra.report && extra.report.message) || reason;
  const alert = brokerAlert(reason, problem, null, from);
  let catalogFile = (ctx && ctx.catalogFile) || null;
  if (!catalogFile && ctx && ctx.root && !ctx.skipCatalog && Array.isArray(ctx.scrubbedRoles)) {
    catalogFile = writeLocalFallbackCatalog(ctx.root, ctx.engineId, ctx.scrubbedRoles);
  }
  if (ctx && ctx.root) {
    appendPlumbEvent(ctx.root, buildTelemetryEvent(ctx, outcomeForFallbackReason(reason), reason, alert));
  }
  const payload = {
    fallback: 'local',
    reason,
    broker_alert: alert,
    ...(catalogFile ? { catalog_file: catalogFile } : {}),
    ...(extra || {}),
  };
  emit(payload, outFile);
  process.exit(0);
}

function splitScrubbedSections(scrubbedCatalog) {
  const byRole = {};
  for (const sec of scrubbedCatalog.split(/\n(?=### )/)) {
    const m = /^### (\S+)\n([\s\S]*)$/.exec(sec);
    if (m) byRole[m[1]] = m[2].trim();
  }
  return byRole;
}

function isTokenBlowup(err) {
  return /max_tokens_exceeded|max[_ ]tokens|token budget|tokens?_exceeded/i.test(String((err && err.message) || ''));
}

function sumOpt(a, b) {
  if (typeof a === 'number' || typeof b === 'number') {
    return (typeof a === 'number' ? a : 0) + (typeof b === 'number' ? b : 0);
  }
  return null;
}

function stepCostUsd(res, eff, root) {
  if (!res) return null;
  const u = res.usage || {};
  if (typeof u.cost === 'number') return u.cost;
  return estimateCostUsd(eff.provider, eff.model, {
    prompt_tokens: u.input_tokens,
    completion_tokens: u.output_tokens,
  }, root);
}

function buildStep1Questions(roleCriteria) {
  return {
    role: {
      type: 'choice',
      instructions: 'Which catalog role fits this task best, judged only by its own criteria text?',
      criteria: roleCriteria,
    },
    clarity: {
      type: 'score',
      instructions: 'How clearly is the task stated - result, form and criterion unambiguous?',
      criteria: [
        'Cannot tell what is wanted',
        'Vague: goal guessable, form or criterion missing',
        'Goal clear, form or criterion still ambiguous',
        'Goal and form clear, criterion has one small gap',
        'Result, form and criterion unambiguous',
      ],
    },
  };
}

function buildStep2Questions(topTwo) {
  const questions = {};
  for (const name of topTwo) {
    questions[`fit_${name}`] = {
      type: 'noul',
      instructions: `Does the role "${name}" (its criteria are in state.catalog) take this task as written?`,
      criteria: {
        true: 'The task matches this role\'s "takes" examples and stays inside its boundary.',
        false: 'The task matches this role\'s "does not take" examples or falls outside its boundary.',
      },
    };
  }
  return questions;
}

async function callWithSubqFallback({ target, apiKey, questions, state, root, existingAlert }) {
  let effective = { provider: target.provider, model: target.model, address: target.address };
  let effectiveKey = apiKey;
  let alert = existingAlert || null;
  try {
    const res = await callDecisions({ provider: target.provider, apiKey, model: target.model, questions, state });
    return { res, effective, effectiveKey, alert };
  } catch (e) {
    const subqKey = (target.provider === 'typesafe' || isTokenBlowup(e)) && target.provider !== FALLBACK_PROVIDER
      ? loadEnvKeyOptional(FALLBACK_ENV_KEY, root)
      : null;
    if (!subqKey) throw e;
    try {
      const res = await callDecisions({ provider: FALLBACK_PROVIDER, apiKey: subqKey, model: FALLBACK_MODEL, questions, state });
      effective = { provider: FALLBACK_PROVIDER, model: FALLBACK_MODEL, address: `${FALLBACK_PROVIDER}:${FALLBACK_MODEL}` };
      effectiveKey = subqKey;
      if (!alert) {
        alert = brokerAlert('bridge-error', e.message, { provider: FALLBACK_PROVIDER, model: FALLBACK_MODEL }, target.address);
      }
      return { res, effective, effectiveKey, alert };
    } catch (e2) {
      throw new Error(`${e.message}; fallback ${FALLBACK_PROVIDER}:${FALLBACK_MODEL} failed: ${e2.message}`);
    }
  }
}

// Step 2 (noul) with 1 retry on network/bridge error or empty noul response before degrading to {}.
async function runStep2WithRetry({ target, apiKey, questions, state, root, existingAlert, topTwo, callFn = callWithSubqFallback }) {
  const maxAttempts = 2;
  let lastRes = null;
  let lastEff = target;
  let lastAlert = existingAlert || null;
  let attempts = 0;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    attempts = attempt;
    try {
      const step2Out = await callFn({
        target,
        apiKey,
        questions,
        state,
        root,
        existingAlert: lastAlert,
      });
      lastRes = step2Out && step2Out.res ? step2Out.res : null;
      lastEff = (step2Out && step2Out.effective) || target;
      lastAlert = step2Out && step2Out.alert !== undefined ? step2Out.alert : lastAlert;
      const answers2 = (lastRes && lastRes.answers) || {};
      const noul = {};
      for (const name of topTwo) {
        const ans = answers2[`fit_${name}`];
        if (ans && typeof ans.noul === 'number') noul[name] = ans.noul;
      }
      if (Object.keys(noul).length > 0 || attempt === maxAttempts) {
        return { res: lastRes, effective: lastEff, alert: lastAlert, noul, attempts, retried: attempts > 1 };
      }
    } catch {
      lastRes = null;
      if (attempt === maxAttempts) {
        return { res: null, effective: lastEff, alert: lastAlert, noul: {}, attempts, retried: attempts > 1 };
      }
    }
  }
  return { res: lastRes, effective: lastEff, alert: lastAlert, noul: {}, attempts, retried: attempts > 1 };
}

let activeRunCtx = null;

async function main() {
  const startedAt = Date.now();
  const a = parseArgs(process.argv.slice(2));
  const ctx = {
    startedAt,
    card: a.card,
    root: a.root,
    out: a.out,
    engineId: a.engine || (process.env.FORMA_ENGINE || '').trim() || null,
    rolesCount: null,
    truncatedRoles: null,
    payloadBytes: null,
    configuredModel: null,
    servedModel: null,
    promptTokens: null,
    completionTokens: null,
    durationMs: null,
    scrubbedRoles: null,
    catalogFile: null,
    skipCatalog: false,
  };
  activeRunCtx = ctx;

  if (!a.card) {
    console.error('usage: plumb-run.cjs <card.md> [--root DIR] [--engine ID | --roles-dir PATH] [--site host] [--out FILE] [--write] [--dry]');
    process.exit(1);
  }

  let target;
  try {
    target = readModelTarget(a.root);
    ctx.configuredModel = target.address;
  } catch (e) {
    appendPlumbEvent(a.root, buildTelemetryEvent(ctx, 'error', 'unreadable-model-target', null));
    console.error(e.message);
    process.exit(2);
  }

  if (a.dry) {
    emit({ dry: true, model: target.model, provider: target.provider, address: target.address }, a.out);
    return;
  }

  let apiKey = loadEnvKeyOptional(target.envKey, a.root);
  let brokerAlertValue = null;
  // No typesafe key but the analogue's key is present: measure on subq:subq-snap-1.3 instead of
  // giving up to local sight unseen - the switch itself is the broker_alert's problem.
  if (!apiKey && target.provider === 'typesafe' && target.provider !== FALLBACK_PROVIDER) {
    const subqKey = loadEnvKeyOptional(FALLBACK_ENV_KEY, a.root);
    if (subqKey) {
      brokerAlertValue = brokerAlert('no-key', `missing ${target.envKey} for ${target.address}`,
        { provider: FALLBACK_PROVIDER, model: FALLBACK_MODEL }, target.address);
      target = {
        provider: FALLBACK_PROVIDER,
        model: FALLBACK_MODEL,
        address: `${FALLBACK_PROVIDER}:${FALLBACK_MODEL}`,
        envKey: FALLBACK_ENV_KEY,
      };
      apiKey = subqKey;
    }
  }
  if (!apiKey) {
    try {
      const rolesCtx = resolveRolesContext(a);
      ctx.engineId = rolesCtx.engineId;
      const extraDirs = a.rolesDir ? [] : [...extensionRunDirs(a.root), ...canonicalRunDirs(a.root)];
      const roles = buildCatalog(rolesCtx.rolesDir, extraDirs);
      ctx.rolesCount = roles.length;
      const siteHosts = new Set(a.site);
      const secrets = loadSecrets(a.root, siteHosts);
      const cat = loadOrScrubCatalog({
        root: a.root,
        engineId: ctx.engineId,
        roles,
        roleDirs: [rolesCtx.rolesDir, ...extraDirs],
        secrets,
        siteHosts,
        includeCompact: false,
      });
      if (cat.ok) {
        ctx.scrubbedRoles = roles.map((r) => ({ name: r.name, text: cat.byRoleFull[r.name] || '' }));
      }
    } catch {
      // catalog preparation on no-key is best-effort
    }
    return fallback('no-key', null, a.out, target.address, ctx);
  }

  let md;
  try {
    md = fs.readFileSync(a.card, 'utf8');
  } catch (e) {
    appendPlumbEvent(a.root, buildTelemetryEvent(ctx, 'error', 'card-unreadable', null));
    console.error(`cannot read card: ${e.message}`);
    process.exit(1);
  }
  const task = extractTask(md);
  if (!task) {
    appendPlumbEvent(a.root, buildTelemetryEvent(ctx, 'error', 'no-task-zone', null));
    console.error(i18n.message('plumb.no_task_zone', null, 'ru'));
    process.exit(1);
  }

  let rolesDir;
  try {
    const rolesCtx = resolveRolesContext(a);
    rolesDir = rolesCtx.rolesDir;
    ctx.engineId = rolesCtx.engineId;
  } catch (e) {
    appendPlumbEvent(a.root, buildTelemetryEvent(ctx, 'error', 'roles-dir-error', null));
    console.error(e.message);
    process.exit(1);
  }

  const siteHosts = new Set(a.site);
  const secrets = loadSecrets(a.root, siteHosts);

  const { text: scrubbedTask, counts: taskCounts } = scrub(task, secrets, siteHosts);
  ctx.taskHash = shortHash16(scrubbedTask);
  const taskResidue = residue(scrubbedTask, secrets);
  if (taskResidue.length) {
    ctx.skipCatalog = true;
    return fallback('scrub-refused', { report: { refused: taskResidue } }, a.out, target.address, ctx);
  }

  let roles;
  const extraRoleDirs = a.rolesDir ? [] : [...extensionRunDirs(a.root), ...canonicalRunDirs(a.root)];
  try {
    roles = buildCatalog(rolesDir, extraRoleDirs);
    ctx.rolesCount = roles.length;
  } catch (e) {
    appendPlumbEvent(a.root, buildTelemetryEvent(ctx, 'error', 'roles-read-error', null));
    console.error(`cannot read roles dir ${rolesDir}: ${e.message}`);
    process.exit(1);
  }

  // Scrub full + compact role criteria (cached by content/mtime/site/secrets hash in .forma/living/.cache/).
  const cat = loadOrScrubCatalog({
    root: a.root,
    engineId: ctx.engineId,
    roles,
    roleDirs: [rolesDir, ...extraRoleDirs],
    secrets,
    siteHosts,
    includeCompact: true,
  });
  if (!cat.ok) {
    ctx.skipCatalog = true;
    return fallback('scrub-refused', { report: { refused: cat.refused } }, a.out, target.address, ctx);
  }
  const { byRoleFull, byRoleCompact, compactBaseMeta, catalogCounts } = cat;
  ctx.scrubbedRoles = roles.map((r) => ({ name: r.name, text: byRoleFull[r.name] || '' }));
  ctx.catalogCacheHit = cat.cacheHit;

  // Preflight byte budget: Step 1 sends ONLY {role, clarity} + state.task (no state.catalog, no fit_*).
  let questions1 = null;
  let state1 = { task: scrubbedTask };
  let payloadBytes = 0;
  let truncatedRoles = 0;

  for (const cap of CRITERION_STEPS) {
    const roleCriteria = {};
    let truncCount = 0;
    for (const r of roles) {
      const base = byRoleCompact[r.name] || compactCriterion(r, CATALOG_CRITERION_MAX);
      if (cap === CATALOG_CRITERION_MAX) {
        roleCriteria[r.name] = base;
        if (compactBaseMeta.get(r.name)) truncCount++;
      } else {
        const res = truncateAtWord(base, cap);
        roleCriteria[r.name] = res.text;
        if (res.truncated || compactBaseMeta.get(r.name)) truncCount++;
      }
    }
    questions1 = buildStep1Questions(roleCriteria);
    payloadBytes = Buffer.byteLength(JSON.stringify({ model: target.model, questions: questions1, state: state1 }), 'utf8');
    truncatedRoles = truncCount;
    if (payloadBytes <= MAX_PAYLOAD_BYTES) break;
  }

  ctx.truncatedRoles = truncatedRoles;
  ctx.payloadBytes = payloadBytes;
  ctx.catalogDigest = catalogDigest(roles, (questions1 && questions1.role && questions1.role.criteria) || {});

  if (payloadBytes > MAX_PAYLOAD_BYTES) {
    return fallback('preflight-budget-exceeded', {
      report: {
        message: `step1 payloadBytes ${payloadBytes} exceeds MAX_PAYLOAD_BYTES ${MAX_PAYLOAD_BYTES}`,
        payloadBytes,
        maxPayloadBytes: MAX_PAYLOAD_BYTES,
      },
    }, a.out, target.address, ctx);
  }

  const t0 = Date.now();
  let step1Out;
  try {
    step1Out = await callWithSubqFallback({
      target,
      apiKey,
      questions: questions1,
      state: state1,
      root: a.root,
      existingAlert: brokerAlertValue,
    });
  } catch (e) {
    ctx.durationMs = Date.now() - t0;
    return fallback('bridge-error', { report: { message: e.message } }, a.out, target.address, ctx);
  }

  const res1 = step1Out.res;
  const eff1 = step1Out.effective;
  const eff1Key = step1Out.effectiveKey;
  brokerAlertValue = step1Out.alert;

  const answers1 = (res1 && res1.answers) || {};
  if (!answers1.role || typeof answers1.role.choice !== 'string' || !answers1.clarity) {
    ctx.durationMs = Date.now() - t0;
    return fallback('bad-response', { report: { message: 'missing role/clarity in answers' } }, a.out, eff1.address, ctx);
  }

  const choice = {
    role: answers1.role.choice,
    probabilities: Object.fromEntries(
      Object.entries(answers1.role.probabilities || {}).map(([k, v]) => [k, Math.round(v * 100)])
    ),
    confidence: Math.round((answers1.role.confidence || 0) * 100),
  };
  const score = {
    clarity: Math.max(0, Math.min(4, Math.round(answers1.clarity.score ?? 0))),
    confidence: Math.round((answers1.clarity.confidence || 0) * 100),
  };

  let topTwo = Object.entries(choice.probabilities)
    .sort((x, y) => y[1] - x[1])
    .slice(0, 2)
    .map(([k]) => k);
  if (!topTwo.length && choice.role) topTwo = [choice.role];

  // Step 2: small noul call for topTwo ONLY, with their full scrubbed criteria in state.catalog.
  let res2 = null;
  let eff2 = eff1;
  let step2Attempts = 0;
  let noul = {};
  if (topTwo.length > 0) {
    const questions2 = buildStep2Questions(topTwo);
    const topTwoFullScrubbedCriteria = topTwo
      .map((name) => `### ${name}\n${byRoleFull[name] || byRoleCompact[name] || ''}`)
      .join('\n\n');
    const state2 = { task: scrubbedTask, catalog: topTwoFullScrubbedCriteria };
    const step2Bytes = Buffer.byteLength(JSON.stringify({ model: eff1.model, questions: questions2, state: state2 }), 'utf8');
    ctx.payloadBytes = payloadBytes + step2Bytes;
    if (step2Bytes <= MAX_PAYLOAD_BYTES) {
      const s2 = await runStep2WithRetry({
        target: eff1,
        apiKey: eff1Key,
        questions: questions2,
        state: state2,
        root: a.root,
        existingAlert: brokerAlertValue,
        topTwo,
      });
      res2 = s2.res;
      eff2 = s2.effective;
      brokerAlertValue = s2.alert;
      noul = s2.noul;
      step2Attempts = s2.attempts;
    }
  }

  const durationMs = Date.now() - t0;
  const u1 = (res1 && res1.usage) || {};
  const u2 = (res2 && res2.usage) || {};
  const promptTokens = sumOpt(u1.input_tokens, u2.input_tokens);
  const completionTokens = sumOpt(u1.output_tokens, u2.output_tokens);
  const cost1 = stepCostUsd(res1, eff1, a.root);
  const cost2 = res2 ? stepCostUsd(res2, eff2, a.root) : null;
  const costUsd = sumOpt(cost1, cost2);

  const servedModel = (res2 && res2.model) || (res1 && res1.model) || null;
  ctx.servedModel = servedModel;
  ctx.promptTokens = promptTokens;
  ctx.completionTokens = completionTokens;
  ctx.durationMs = durationMs;

  const probsSorted = Object.entries(choice.probabilities).sort((x, y) => y[1] - x[1]);
  const leadScore = probsSorted[0] ? probsSorted[0][1] : 0;
  const secondScore = probsSorted[1] ? probsSorted[1][1] : 0;
  const leadGap = leadScore - secondScore;
  const leadNoulVal = typeof noul[choice.role] === 'number' ? noul[choice.role] : null;
  const thr = readThresholds(a.root, 'jev');
  const verdictInfo = evaluatePlumbVerdict({
    driver: 'jev',
    lead: leadScore,
    gap: leadGap,
    clarity: score.clarity,
    leadNoul: leadNoulVal,
    thresholds: thr,
  });
  ctx.driver = 'jev';
  ctx.role = choice.role;
  ctx.score = leadScore;
  ctx.gap = leadGap;
  ctx.clarity = score.clarity;
  ctx.noul = leadNoulVal;
  ctx.thr = thr;
  ctx.verdict = verdictInfo.verdict;
  ctx.miss_reason = verdictInfo.miss_reason;

  const usedSubqFallback = Boolean(brokerAlertValue && eff1.provider === FALLBACK_PROVIDER && target.provider !== FALLBACK_PROVIDER);
  appendPlumbEvent(
    a.root,
    buildTelemetryEvent(
      ctx,
      usedSubqFallback ? 'fallback-subq' : 'success',
      brokerAlertValue ? brokerAlertValue.trigger : null,
      brokerAlertValue
    )
  );

  const result = {
    choice,
    score,
    noul,
    ...(brokerAlertValue ? { broker_alert: brokerAlertValue } : {}),
    meta: {
      executor: 'jev',
      model_requested: eff1.address,
      model_configured: target.address,
      ...(brokerAlertValue ? { broker_alert: brokerAlertValue } : {}),
      model_served: servedModel,
      id: (res1 && res1.id) || null,
      usage: { prompt_tokens: promptTokens, completion_tokens: completionTokens },
      cost_usd: costUsd === null ? null : Number(costUsd.toFixed(6)),
      duration_ms: durationMs,
      scrub_report: { task: taskCounts, catalog: catalogCounts },
      roles_dir: path.relative(a.root, rolesDir).split(path.sep).join('/'),
      roles: roles.map((r) => r.name),
      truncated_roles: truncatedRoles,
      payload_bytes: ctx.payloadBytes,
      catalog_cache_hit: Boolean(ctx.catalogCacheHit),
      step2_attempts: step2Attempts,
    },
  };
  if (a.write) {
    try {
      appendHistory(a.card, plumbLine(result, a.root));
    } catch (e) {
      console.error(`--write failed: ${e.message}`);
      emit(result, a.out);
      process.exit(1);
    }
  }
  emit(result, a.out);
}

module.exports = {
  readThresholds, plumbLine, readModel, readModelTarget,
  buildCatalog, compactDesc, compactCriterion, compactCriterionMeta, truncateAtWord,
  splitTakesAndDoesNotTake, catalogFingerprint, catalogCachePath, loadOrScrubCatalog,
  runStep2WithRetry,
  brokerAlert, TAKES_MAX, DOES_NOT_TAKE_MAX, CATALOG_CRITERION_MAX, MAX_PAYLOAD_BYTES,
  FALLBACK_PROVIDER, FALLBACK_MODEL, FALLBACK_ENV_KEY,
  resolveRolesDir, resolveRolesContext, extensionRunDirs, canonicalRunDirs,
  writeLocalFallbackCatalog, appendPlumbEvent,
  shortHash16, catalogDigest, evaluatePlumbVerdict, countMissesWithRoleDelta, buildWaveMissesBatch,
};

async function runSelftest() {
  const assert = require('assert');
  const os = require('os');
  // 1. Separate quotas: long description must not cut off Does not take.
  const longDesc = 'Very long role description '.repeat(25).trim();
  const longTakes = 'Run explicit mechanical step '.repeat(20).trim();
  const longDnt = 'Make architectural choices or edit unrelated files '.repeat(10).trim();
  const meta = compactCriterionMeta({
    name: 'probe',
    desc: longDesc,
    tdn: `- **Takes:** ${longTakes}\n- **Does not take:** ${longDnt}`,
    take: '',
    text: `${longDesc}\n${longTakes}\n${longDnt}`,
  });
  assert.ok(meta.text.includes('Takes: '), 'missing Takes label');
  assert.ok(meta.text.includes('Does not take: '), 'missing Does not take label');
  assert.ok(meta.text.length <= CATALOG_CRITERION_MAX, `total length ${meta.text.length} > ${CATALOG_CRITERION_MAX}`);
  const parts = meta.text.split(' | ');
  assert.strictEqual(parts.length, 2, 'expected Takes | Does not take');
  assert.ok(parts[0].length <= TAKES_MAX, `Takes length ${parts[0].length} > ${TAKES_MAX}`);
  assert.ok(parts[1].length <= DOES_NOT_TAKE_MAX, `Does not take length ${parts[1].length} > ${DOES_NOT_TAKE_MAX}`);

  // 2. Scrubbed catalog cache hit & invalidation.
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
    ? process.env.FORMA_TEST_TMP
    : os.tmpdir();
  const tmpRoot = fs.mkdtempSync(path.join(base, 'plumb-selftest-'));
  try {
    fs.mkdirSync(path.join(tmpRoot, '.forma'), { recursive: true });
    const rolesDir = path.join(tmpRoot, 'roles');
    fs.mkdirSync(rolesDir, { recursive: true });
    const roleFile = path.join(rolesDir, 'run-probe.md');
    fs.writeFileSync(roleFile, '---\ndescription: Probe role\n---\n\n## Takes / does not take\n- **Takes:** one thing\n- **Does not take:** another thing\n', 'utf8');
    const roles1 = buildCatalog(rolesDir);
    const sec1 = loadSecrets(tmpRoot, new Set());
    const first = loadOrScrubCatalog({ root: tmpRoot, engineId: 'test', roles: roles1, roleDirs: [rolesDir], secrets: sec1, siteHosts: new Set() });
    assert.strictEqual(first.ok, true);
    assert.strictEqual(first.cacheHit, false);
    assert.ok(first.cacheFile && fs.existsSync(first.cacheFile), 'cache file should be written');
    const second = loadOrScrubCatalog({ root: tmpRoot, engineId: 'test', roles: roles1, roleDirs: [rolesDir], secrets: sec1, siteHosts: new Set() });
    assert.strictEqual(second.ok, true);
    assert.strictEqual(second.cacheHit, true);
    // Changing site invalidates cache key.
    const sec2 = loadSecrets(tmpRoot, new Set(['example.test']));
    const third = loadOrScrubCatalog({ root: tmpRoot, engineId: 'test', roles: roles1, roleDirs: [rolesDir], secrets: sec2, siteHosts: new Set(['example.test']) });
    assert.strictEqual(third.ok, true);
    assert.strictEqual(third.cacheHit, false);
    assert.notStrictEqual(third.cacheHash, first.cacheHash);
    // Changing a secret value invalidates cache key without storing secret values in cache.
    const sec3 = new Map(sec1);
    sec3.set('super-secret-value-12345', 'PROBE_TOKEN');
    const fourth = loadOrScrubCatalog({ root: tmpRoot, engineId: 'test', roles: roles1, roleDirs: [rolesDir], secrets: sec3, siteHosts: new Set() });
    assert.strictEqual(fourth.ok, true);
    assert.strictEqual(fourth.cacheHit, false);
    assert.notStrictEqual(fourth.cacheHash, first.cacheHash);
    const cachedText = fs.readFileSync(fourth.cacheFile, 'utf8');
    assert.ok(!cachedText.includes('super-secret-value-12345'));
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  // 3. Stage 2 retry on network error and empty noul response.
  let errCalls = 0;
  const rErr = await runStep2WithRetry({
    target: { provider: 'typesafe', model: 'm', address: 'typesafe:m' },
    apiKey: 'k',
    questions: {},
    state: {},
    root: process.cwd(),
    existingAlert: null,
    topTwo: ['run-a'],
    callFn: async () => {
      errCalls++;
      if (errCalls === 1) throw new Error('network timeout');
      return { res: { answers: { 'fit_run-a': { noul: 0.88 } } }, effective: { provider: 'typesafe', model: 'm', address: 'typesafe:m' }, alert: null };
    },
  });
  assert.strictEqual(errCalls, 2);
  assert.strictEqual(rErr.retried, true);
  assert.strictEqual(rErr.noul['run-a'], 0.88);

  let emptyCalls = 0;
  const rEmpty = await runStep2WithRetry({
    target: { provider: 'typesafe', model: 'm', address: 'typesafe:m' },
    apiKey: 'k',
    questions: {},
    state: {},
    root: process.cwd(),
    existingAlert: null,
    topTwo: ['run-a'],
    callFn: async () => {
      emptyCalls++;
      if (emptyCalls === 1) return { res: { answers: {} }, effective: { provider: 'typesafe', model: 'm', address: 'typesafe:m' }, alert: null };
      return { res: { answers: { 'fit_run-a': { noul: 0.91 } } }, effective: { provider: 'typesafe', model: 'm', address: 'typesafe:m' }, alert: null };
    },
  });
  assert.strictEqual(emptyCalls, 2);
  assert.strictEqual(rEmpty.retried, true);
  assert.strictEqual(rEmpty.noul['run-a'], 0.91);

  let failCalls = 0;
  const rFail = await runStep2WithRetry({
    target: { provider: 'typesafe', model: 'm', address: 'typesafe:m' },
    apiKey: 'k',
    questions: {},
    state: {},
    root: process.cwd(),
    existingAlert: null,
    topTwo: ['run-a'],
    callFn: async () => {
      failCalls++;
      throw new Error('offline');
    },
  });
  assert.strictEqual(failCalls, 2);
  assert.deepStrictEqual(rFail.noul, {});
  assert.strictEqual(rFail.res, null);

  console.log('plumb-run selftest: ok');
}

if (require.main === module) {
  if (process.argv.includes('--selftest')) {
    runSelftest().catch((e) => {
      console.error('plumb-run selftest failed:', e.message);
      process.exit(1);
    });
  } else {
    main().catch((e) => {
      console.error('plumb-run error:', e.message);
      fallback('error', { report: { message: e.message } }, activeRunCtx && activeRunCtx.out, activeRunCtx && activeRunCtx.configuredModel, activeRunCtx);
    });
  }
}
