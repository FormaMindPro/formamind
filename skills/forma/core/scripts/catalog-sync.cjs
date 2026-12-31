'use strict';

// Catalog sync and validation engine for Forma skills and connectors.
// Pure Node.js (.cjs), zero external dependencies, strict ASCII, zero project traces.
// Reads three skill ownership layers (core, project, harness) without copying external skills,
// enforces protected-core shadowing guards, and resolves connector transports (mcp -> cli -> rest)
// using boolean env key presence only (never storing or printing secret values).

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const VALID_TRANSPORT_KINDS = new Set(['mcp', 'cli', 'rest']);
const DEFAULT_PRECEDENCE = ['project', 'core', 'harness'];
const DEFAULT_TRANSPORT_ORDER = ['mcp', 'cli', 'rest'];
const DEFAULT_PROJECT_PATH = 'project/skills';
const DEFAULT_PROJECT_FALLBACK_PATHS = [
  'project/extensions/custom/skills',
  'project/extensions/{custom,template}/*/skills',
];
const DEFAULT_HARNESS_SEARCH_PATHS = [
  ['~', '.agents', 'skills'].join('/'),
  ['~', '.gemini', 'config', 'skills'].join('/'),
  ['~', '.claude', 'skills'].join('/'),
];
const ENV_KEY_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;
const AUTH_ENV_SCHEMA_RE = /^[A-Z][A-Z0-9_]*$/;

function toPosix(p) {
  return String(p).replace(/\\/g, '/');
}

function maskHomePath(absPath) {
  if (!absPath) return null;
  const absPosix = toPosix(path.resolve(absPath));
  const homePosix = toPosix(path.resolve(os.homedir())).replace(/\/+$/, '');
  if (!homePosix) return absPosix;
  if (process.platform === 'win32') {
    const absLower = absPosix.toLowerCase();
    const homeLower = homePosix.toLowerCase();
    if (absLower === homeLower) return '~';
    if (absLower.startsWith(homeLower + '/')) {
      return '~' + absPosix.slice(homePosix.length);
    }
    return absPosix;
  }
  if (absPosix === homePosix) return '~';
  if (absPosix.startsWith(homePosix + '/')) {
    return '~' + absPosix.slice(homePosix.length);
  }
  return absPosix;
}

function expandTilde(rawPath) {
  const s = String(rawPath || '').trim();
  if (!s) return null;
  if (s === '~') return os.homedir();
  if (s.startsWith('~/') || s.startsWith('~\\')) {
    return path.join(os.homedir(), s.slice(2));
  }
  return path.resolve(s);
}

function expandPatternDirs(root, pattern) {
  if (typeof pattern !== 'string' || !pattern.trim()) return [];
  const segments = toPosix(pattern.trim()).split('/').filter(Boolean);
  let current = [path.resolve(root)];
  for (const seg of segments) {
    const next = [];
    const braceMatch = /^\{([^}]+)\}$/.exec(seg);
    if (braceMatch) {
      const alts = braceMatch[1].split(',').map((s) => s.trim()).filter(Boolean);
      for (const dir of current) {
        for (const alt of alts) {
          const candidate = path.join(dir, alt);
          if (fs.existsSync(candidate)) next.push(candidate);
        }
      }
    } else if (seg === '*') {
      for (const dir of current) {
        for (const sub of listSubdirs(dir)) {
          next.push(path.join(dir, sub));
        }
      }
    } else {
      for (const dir of current) {
        const candidate = path.join(dir, seg);
        if (fs.existsSync(candidate)) next.push(candidate);
      }
    }
    current = next;
    if (current.length === 0) break;
  }
  const seen = new Set();
  const out = [];
  for (const dir of current) {
    try {
      if (!fs.statSync(dir).isDirectory()) continue;
    } catch {
      continue;
    }
    const key = process.platform === 'win32' ? dir.toLowerCase() : dir;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(dir);
    }
  }
  out.sort();
  return out;
}

function discoverProjectSkillMap(root, projectRelPath, fallbackPatterns) {
  const map = new Map();
  const primaryAbsDir = path.join(root, projectRelPath);
  for (const id of listSubdirs(primaryAbsDir)) {
    map.set(id, toPosix(path.join(projectRelPath, id)));
  }
  const patterns = Array.isArray(fallbackPatterns) ? fallbackPatterns : [];
  for (const pattern of patterns) {
    const matchedDirs = expandPatternDirs(root, pattern);
    for (const dir of matchedDirs) {
      for (const id of listSubdirs(dir)) {
        if (!map.has(id)) {
          map.set(id, toPosix(path.relative(root, path.join(dir, id))));
        }
      }
    }
  }
  return map;
}

function resolveTemplateFile(root, filename) {
  const installed = path.join(root, '.forma', 'templates', filename);
  if (fs.existsSync(installed)) return installed;
  const source = path.join(root, 'skills', 'forma', 'core', 'templates', filename);
  if (fs.existsSync(source)) return source;
  return installed;
}

function resolveCoreSkillsDir(root, coreRelPath) {
  const primary = path.join(root, coreRelPath);
  if (fs.existsSync(primary)) return { absDir: primary, relPath: coreRelPath };
  if (coreRelPath === '.forma/skills') {
    const sourceRel = 'skills/forma/core/skills';
    const sourceAbs = path.join(root, sourceRel);
    if (fs.existsSync(sourceAbs)) return { absDir: sourceAbs, relPath: sourceRel };
  }
  return { absDir: primary, relPath: coreRelPath };
}

function findRepoRoot(startDir) {
  let dir = path.resolve(startDir || process.cwd());
  for (;;) {
    if (
      fs.existsSync(path.join(dir, '.forma', 'templates', 'skills-catalog.json')) ||
      fs.existsSync(path.join(dir, 'skills', 'forma', 'core', 'templates', 'skills-catalog.json')) ||
      fs.existsSync(path.join(dir, '.git'))
    ) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) return path.resolve(startDir || process.cwd());
    dir = parent;
  }
}

function listSubdirs(dirPath) {
  if (!dirPath || !fs.existsSync(dirPath)) return [];
  let entries;
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return [];
  }
  const names = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (entry.name.startsWith('.')) continue;
    names.push(entry.name);
  }
  names.sort();
  return names;
}

function readJsonFile(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw);
}

function stripOuterQuotes(value) {
  if (value.length >= 2) {
    const first = value[0];
    const last = value[value.length - 1];
    if ((first === '"' && last === '"') || (first === '\'' && last === '\'')) {
      return value.slice(1, -1);
    }
  }
  return value;
}

/**
 * Extracts only non-empty environment variable key names from a .env file.
 * Values are never stored, returned, or logged.
 *
 * @param {string} rootOrFilePath Directory containing .env, or direct path to a .env file.
 * @returns {Set<string>} Set of key names that have a non-empty value.
 */
function loadDotEnvKeys(rootOrFilePath) {
  const keys = new Set();
  if (!rootOrFilePath) return keys;
  let envPath = rootOrFilePath;
  try {
    const st = fs.statSync(envPath);
    if (st.isDirectory()) {
      envPath = path.join(envPath, '.env');
    }
  } catch {
    return keys;
  }
  if (!fs.existsSync(envPath)) return keys;
  let content;
  try {
    content = fs.readFileSync(envPath, 'utf8');
  } catch {
    return keys;
  }
  const lines = content.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    let key = line.slice(0, eqIdx).trim();
    if (key.startsWith('export ')) {
      key = key.slice(7).trim();
    }
    if (!ENV_KEY_RE.test(key)) continue;
    const valPart = line.slice(eqIdx + 1).trim();
    if (stripOuterQuotes(valPart).trim().length > 0) {
      keys.add(key);
    }
  }
  return keys;
}

function normalizeNameSet(input) {
  const out = new Set();
  if (!input) return out;
  if (input instanceof Set) {
    for (const item of input) {
      const s = String(item || '').trim().toLowerCase();
      if (s) out.add(s);
    }
    return out;
  }
  const items = Array.isArray(input) ? input : String(input).split(',');
  for (const item of items) {
    const s = String(item || '').trim().toLowerCase();
    if (s) out.add(s);
  }
  return out;
}

function isProtectedSkillId(id, catalogEntry, protectedPrefixes) {
  if (catalogEntry && catalogEntry.protected === true) return true;
  if (!Array.isArray(protectedPrefixes)) return false;
  for (const prefix of protectedPrefixes) {
    if (typeof prefix !== 'string' || !prefix) continue;
    if (id === prefix || id.startsWith(prefix)) return true;
  }
  return false;
}

function resolveHarnessDirs(harnessDirOption, searchPaths) {
  if (harnessDirOption === null || harnessDirOption === false || harnessDirOption === '') {
    return [];
  }
  if (typeof harnessDirOption === 'string') {
    return [path.resolve(harnessDirOption)];
  }
  if (Array.isArray(harnessDirOption)) {
    const out = [];
    const seen = new Set();
    for (const entry of harnessDirOption) {
      if (typeof entry !== 'string' || !entry.trim()) continue;
      const resolved = expandTilde(entry);
      if (!resolved) continue;
      const key = process.platform === 'win32' ? resolved.toLowerCase() : resolved;
      if (!seen.has(key)) {
        seen.add(key);
        out.push(resolved);
      }
    }
    return out;
  }
  if (process.env.FORMA_HARNESS_SKILLS_DIR) {
    const resolved = expandTilde(process.env.FORMA_HARNESS_SKILLS_DIR);
    return resolved ? [resolved] : [];
  }
  const candidates = Array.isArray(searchPaths) && searchPaths.length > 0
    ? searchPaths
    : DEFAULT_HARNESS_SEARCH_PATHS;
  const out = [];
  const seen = new Set();
  for (const candidate of candidates) {
    const resolved = expandTilde(candidate);
    if (!resolved || !fs.existsSync(resolved)) continue;
    const key = process.platform === 'win32' ? resolved.toLowerCase() : resolved;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(resolved);
    }
  }
  return out;
}

function discoverHarnessSkillMap(harnessDirs) {
  const map = new Map();
  for (const dir of harnessDirs) {
    const maskedDir = maskHomePath(dir);
    for (const id of listSubdirs(dir)) {
      if (!map.has(id)) {
        map.set(id, {
          absDir: dir,
          maskedDir,
          maskedSkillPath: maskHomePath(path.join(dir, id)),
        });
      }
    }
  }
  return map;
}

/**
 * Discovers skills across core, project, and read-only harness layers.
 * Never copies or writes files into .forma/skills.
 *
 * @param {object} [options]
 * @returns {object}
 */
function discoverSkills(options) {
  const opts = options || {};
  const root = path.resolve(opts.root || findRepoRoot());
  const catalogPath = opts.catalogPath
    ? path.resolve(opts.catalogPath)
    : resolveTemplateFile(root, 'skills-catalog.json');

  const catalog = readJsonFile(catalogPath);
  const layersCfg = catalog.ownership_layers || {};
  const coreRelPathCfg = (layersCfg.core && layersCfg.core.path) || '.forma/skills';
  const resolvedCore = resolveCoreSkillsDir(root, coreRelPathCfg);
  const coreRelPath = resolvedCore.relPath;
  const projectRelPath = (layersCfg.project && layersCfg.project.path) || DEFAULT_PROJECT_PATH;
  const fallbackPatterns = (layersCfg.project && Array.isArray(layersCfg.project.fallback_paths))
    ? layersCfg.project.fallback_paths.slice()
    : DEFAULT_PROJECT_FALLBACK_PATHS.slice();
  const harnessSearchPaths = (layersCfg.harness && Array.isArray(layersCfg.harness.search_paths))
    ? layersCfg.harness.search_paths.slice()
    : DEFAULT_HARNESS_SEARCH_PATHS.slice();
  const precedence = Array.isArray(catalog.precedence) && catalog.precedence.length > 0
    ? catalog.precedence.slice()
    : DEFAULT_PRECEDENCE.slice();
  const shadowingPolicy = catalog.shadowing_policy || 'warn_and_protect_core';
  const protectedPrefixes = Array.isArray(catalog.protected_core_prefixes)
    ? catalog.protected_core_prefixes.slice()
    : [];

  const catalogSkills = Array.isArray(catalog.skills) ? catalog.skills : [];
  const catalogById = new Map();
  for (const entry of catalogSkills) {
    if (entry && typeof entry.id === 'string') {
      catalogById.set(entry.id, entry);
    }
  }

  const coreAbsDir = path.join(root, coreRelPath);
  const harnessAbsDirs = resolveHarnessDirs(opts.harnessDir, harnessSearchPaths);
  const maskedHarnessDirs = harnessAbsDirs.map((d) => maskHomePath(d));

  const coreDirs = listSubdirs(coreAbsDir);
  const projectMap = discoverProjectSkillMap(root, projectRelPath, fallbackPatterns);
  const harnessMap = discoverHarnessSkillMap(harnessAbsDirs);

  const projectDirs = Array.from(projectMap.keys()).sort();
  const harnessDirs = Array.from(harnessMap.keys()).sort();

  const coreSet = new Set(coreDirs);
  const projectSet = new Set(projectDirs);
  const harnessSet = new Set(harnessDirs);

  const unregisteredCore = coreDirs.filter((id) => !catalogById.has(id));
  const missingCoreOnDisk = catalogSkills
    .filter((entry) => entry && entry.origin === 'core' && !coreSet.has(entry.id))
    .map((entry) => entry.id);

  const allIds = new Set([...coreDirs, ...projectDirs, ...harnessDirs, ...catalogById.keys()]);
  const sortedIds = Array.from(allIds).sort();

  const resolvedSkills = [];
  const shadowingErrors = [];
  const warnings = [];

  for (const id of sortedIds) {
    const catalogEntry = catalogById.get(id) || null;
    const isProtected = isProtectedSkillId(id, catalogEntry, protectedPrefixes);
    const presentLayers = [];
    if (projectSet.has(id)) presentLayers.push('project');
    if (coreSet.has(id)) presentLayers.push('core');
    if (harnessSet.has(id)) presentLayers.push('harness');

    const existsInCore = coreSet.has(id);
    let winner = null;
    const shadowedLayers = [];

    if (isProtected && (existsInCore || catalogEntry)) {
      // Protected core skill cannot be shadowed by project or harness layers.
      for (const layer of ['project', 'harness']) {
        if (presentLayers.includes(layer)) {
          const finding = {
            id,
            layer,
            policy: shadowingPolicy,
            blocked: true,
            reason: 'Protected core skill "' + id + '" cannot be shadowed by ' + layer + ' layer',
          };
          shadowingErrors.push(finding);
          warnings.push(finding);
          shadowedLayers.push(layer);
        }
      }
      winner = 'core';
    } else if (presentLayers.length > 0) {
      for (const layer of precedence) {
        if (presentLayers.includes(layer)) {
          if (!winner) {
            winner = layer;
          } else {
            shadowedLayers.push(layer);
          }
        }
      }
      if (!winner) {
        winner = presentLayers[0];
      }
      if (shadowedLayers.length > 0) {
        warnings.push({
          id,
          winner,
          shadowed: shadowedLayers.slice(),
          policy: shadowingPolicy,
          blocked: false,
          reason: 'Skill "' + id + '" from ' + winner + ' overrides ' + shadowedLayers.join(', '),
        });
      }
    } else if (catalogEntry) {
      winner = catalogEntry.origin || 'core';
    }

    const harnessInfo = harnessMap.get(id) || null;
    let skillPath = null;
    if (winner === 'core') {
      skillPath = toPosix(path.join(coreRelPath, id));
    } else if (winner === 'project') {
      skillPath = projectMap.get(id) || toPosix(path.join(projectRelPath, id));
    } else if (winner === 'harness' && harnessInfo) {
      skillPath = harnessInfo.maskedSkillPath;
    }

    const existsOnDisk =
      (winner === 'core' && coreSet.has(id)) ||
      (winner === 'project' && projectSet.has(id)) ||
      (winner === 'harness' && harnessSet.has(id));

    resolvedSkills.push({
      id,
      origin: winner,
      readOnly: winner === 'harness',
      category: catalogEntry ? catalogEntry.category : null,
      protected: isProtected,
      registered: catalogEntry !== null,
      existsOnDisk,
      path: skillPath,
      harnessOrigin: harnessInfo ? harnessInfo.maskedDir : null,
      summary: catalogEntry && typeof catalogEntry.summary === 'string' ? catalogEntry.summary : '',
      shadowedLayers,
    });
  }

  return {
    ok: shadowingErrors.length === 0 && unregisteredCore.length === 0 && missingCoreOnDisk.length === 0,
    schema: catalog.schema || null,
    precedence,
    shadowingPolicy,
    layers: {
      core: { path: toPosix(coreRelPath), count: coreDirs.length },
      project: { path: toPosix(projectRelPath), fallbackPaths: fallbackPatterns, count: projectDirs.length },
      harness: {
        path: maskedHarnessDirs[0] || null,
        paths: maskedHarnessDirs,
        count: harnessDirs.length,
        readOnly: true,
      },
    },
    counts: {
      total: resolvedSkills.length,
      core: coreDirs.length,
      project: projectDirs.length,
      harness: harnessDirs.length,
      catalogRegistered: catalogSkills.length,
    },
    skills: resolvedSkills,
    unregisteredCore,
    missingCoreOnDisk,
    shadowingErrors,
    warnings,
  };
}

/**
 * Resolves connector transports in policy order (mcp -> cli -> rest -> unconfigured).
 * Checks boolean env key presence only; never reads, stores, or outputs secret values.
 *
 * @param {object} [options]
 * @returns {object}
 */
function resolveConnectors(options) {
  const opts = options || {};
  const root = path.resolve(opts.root || findRepoRoot());
  const catalogPath = opts.catalogPath
    ? path.resolve(opts.catalogPath)
    : resolveTemplateFile(root, 'connectors-catalog.json');

  const catalog = readJsonFile(catalogPath);
  const policy = catalog.policy || {};
  const transportOrder = Array.isArray(policy.transport_order) && policy.transport_order.length > 0
    ? policy.transport_order.slice()
    : DEFAULT_TRANSPORT_ORDER.slice();

  const mcpSet = normalizeNameSet(opts.mcpAvailable);
  const cliSet = normalizeNameSet(opts.cliAvailable);

  const availableEnvKeys = new Set();
  const dotEnvKeys = opts.dotEnvKeys instanceof Set ? opts.dotEnvKeys : loadDotEnvKeys(root);
  for (const key of dotEnvKeys) {
    availableEnvKeys.add(key);
  }
  const envObj = opts.env === undefined ? process.env : opts.env;
  if (envObj && typeof envObj === 'object') {
    for (const key of Object.keys(envObj)) {
      const val = envObj[key];
      if (typeof val === 'string' && val.trim().length > 0) {
        availableEnvKeys.add(key);
      }
    }
  }

  const connectors = Array.isArray(catalog.connectors) ? catalog.connectors : [];
  const resolved = [];
  const byTransport = { mcp: 0, cli: 0, rest: 0, unconfigured: 0 };

  for (const connector of connectors) {
    const transports = Array.isArray(connector.transports) ? connector.transports : [];
    let selected = null;

    for (const kind of transportOrder) {
      const matching = transports.filter((t) => t && t.kind === kind);
      for (const candidate of matching) {
        const refNorm = String(candidate.ref || '').trim().toLowerCase();
        if (kind === 'mcp') {
          if (refNorm && mcpSet.has(refNorm)) {
            selected = candidate;
            break;
          }
        } else if (kind === 'cli') {
          if (refNorm && cliSet.has(refNorm)) {
            selected = candidate;
            break;
          }
        } else if (kind === 'rest') {
          const authKey = candidate.auth_env;
          if (authKey === null || authKey === undefined || availableEnvKeys.has(authKey)) {
            selected = candidate;
            break;
          }
        }
      }
      if (selected) break;
    }

    const selectedKind = selected ? selected.kind : 'unconfigured';
    byTransport[selectedKind] = (byTransport[selectedKind] || 0) + 1;

    const firstAuthTransport = transports.find((t) => t && t.auth_env);
    const effectiveAuthEnv = selected
      ? (selected.auth_env || null)
      : (firstAuthTransport ? firstAuthTransport.auth_env : null);
    const authEnvPresent = effectiveAuthEnv === null
      ? (selected !== null)
      : availableEnvKeys.has(effectiveAuthEnv);

    resolved.push({
      id: connector.id,
      name: connector.name || connector.id,
      category: connector.category || null,
      capabilities: Array.isArray(connector.capabilities) ? connector.capabilities.slice() : [],
      publicOnly: Boolean(connector.public_only),
      status: selected ? 'configured' : 'unconfigured',
      selectedTransport: selectedKind,
      selectedRef: selected ? selected.ref : null,
      authEnv: effectiveAuthEnv,
      authEnvPresent,
      availableTransports: transports.map((t) => t.kind),
    });
  }

  return {
    ok: true,
    schema: catalog.schema || null,
    transportOrder,
    counts: {
      total: resolved.length,
      configured: resolved.filter((c) => c.status === 'configured').length,
      unconfigured: resolved.filter((c) => c.status === 'unconfigured').length,
      byTransport,
    },
    connectors: resolved,
  };
}

/**
 * Validates both skills and connectors catalogs against disk state and policy invariants.
 *
 * @param {object} [options]
 * @returns {object}
 */
function checkCatalogs(options) {
  const opts = options || {};
  const root = path.resolve(opts.root || findRepoRoot());
  const skillsCatalogPath = opts.skillsCatalogPath
    ? path.resolve(opts.skillsCatalogPath)
    : resolveTemplateFile(root, 'skills-catalog.json');
  const connectorsCatalogPath = opts.connectorsCatalogPath
    ? path.resolve(opts.connectorsCatalogPath)
    : resolveTemplateFile(root, 'connectors-catalog.json');

  const errors = [];
  const warnings = [];
  let skillsResult = null;
  let connectorsResult = null;

  // 1. Validate skills-catalog.json structure and disk alignment.
  let skillsCatalog = null;
  if (!fs.existsSync(skillsCatalogPath)) {
    errors.push('Missing skills catalog: ' + toPosix(skillsCatalogPath));
  } else {
    try {
      skillsCatalog = readJsonFile(skillsCatalogPath);
    } catch (err) {
      errors.push('Failed to parse skills-catalog.json: ' + err.message);
    }
  }

  if (skillsCatalog) {
    const validSkillCategories = new Set();
    if (!Array.isArray(skillsCatalog.categories) || skillsCatalog.categories.length === 0) {
      errors.push('skills-catalog.json must define a non-empty categories array');
    } else {
      for (const cat of skillsCatalog.categories) {
        if (!cat || typeof cat.id !== 'string' || !cat.id.trim()) {
          errors.push('skills-catalog.json contains a category without a valid id');
        } else if (validSkillCategories.has(cat.id)) {
          errors.push('Duplicate skill category id: ' + cat.id);
        } else {
          validSkillCategories.add(cat.id);
        }
      }
    }

    if (!Array.isArray(skillsCatalog.skills)) {
      errors.push('skills-catalog.json must define a skills array');
    } else {
      const seenSkillIds = new Set();
      for (const entry of skillsCatalog.skills) {
        if (!entry || typeof entry.id !== 'string' || !entry.id.trim()) {
          errors.push('skills-catalog.json contains a skill entry without a valid id');
          continue;
        }
        if (seenSkillIds.has(entry.id)) {
          errors.push('Duplicate skill id in skills-catalog.json: ' + entry.id);
        }
        seenSkillIds.add(entry.id);
        if (!validSkillCategories.has(entry.category)) {
          errors.push('Skill "' + entry.id + '" has invalid category: ' + String(entry.category));
        }
      }
    }

    skillsResult = discoverSkills({
      root,
      harnessDir: opts.harnessDir,
      catalogPath: skillsCatalogPath,
    });

    for (const id of skillsResult.unregisteredCore) {
      errors.push('Unregistered core skill directory in .forma/skills/: ' + id);
    }
    for (const id of skillsResult.missingCoreOnDisk) {
      errors.push('Catalog core skill missing on disk: ' + id);
    }
    for (const err of skillsResult.shadowingErrors) {
      errors.push(err.reason);
    }
    for (const warn of skillsResult.warnings) {
      if (!warn.blocked) {
        warnings.push(warn.reason);
      }
    }
  }

  // 2. Validate connectors-catalog.json structure and transport schema.
  let connectorsCatalog = null;
  if (!fs.existsSync(connectorsCatalogPath)) {
    errors.push('Missing connectors catalog: ' + toPosix(connectorsCatalogPath));
  } else {
    try {
      connectorsCatalog = readJsonFile(connectorsCatalogPath);
    } catch (err) {
      errors.push('Failed to parse connectors-catalog.json: ' + err.message);
    }
  }

  if (connectorsCatalog) {
    if (connectorsCatalog.policy && connectorsCatalog.policy.store_secrets !== false) {
      errors.push('connectors-catalog.json policy.store_secrets must be false');
    }

    const validConnectorCategories = new Set();
    if (!Array.isArray(connectorsCatalog.categories) || connectorsCatalog.categories.length === 0) {
      errors.push('connectors-catalog.json must define a non-empty categories array');
    } else {
      for (const cat of connectorsCatalog.categories) {
        if (!cat || typeof cat.id !== 'string' || !cat.id.trim()) {
          errors.push('connectors-catalog.json contains a category without a valid id');
        } else if (validConnectorCategories.has(cat.id)) {
          errors.push('Duplicate connector category id: ' + cat.id);
        } else {
          validConnectorCategories.add(cat.id);
        }
      }
    }

    if (!Array.isArray(connectorsCatalog.connectors)) {
      errors.push('connectors-catalog.json must define a connectors array');
    } else {
      const seenConnectorIds = new Set();
      for (const conn of connectorsCatalog.connectors) {
        if (!conn || typeof conn.id !== 'string' || !conn.id.trim()) {
          errors.push('connectors-catalog.json contains a connector without a valid id');
          continue;
        }
        if (seenConnectorIds.has(conn.id)) {
          errors.push('Duplicate connector id in connectors-catalog.json: ' + conn.id);
        }
        seenConnectorIds.add(conn.id);
        if (!validConnectorCategories.has(conn.category)) {
          errors.push('Connector "' + conn.id + '" has invalid category: ' + String(conn.category));
        }
        if (!Array.isArray(conn.transports) || conn.transports.length === 0) {
          errors.push('Connector "' + conn.id + '" must define at least one transport');
          continue;
        }
        for (const t of conn.transports) {
          if (!t || !VALID_TRANSPORT_KINDS.has(t.kind)) {
            errors.push('Connector "' + conn.id + '" has invalid transport kind: ' + String(t && t.kind));
          }
          if (!t || typeof t.ref !== 'string' || !t.ref.trim()) {
            errors.push('Connector "' + conn.id + '" has transport without valid ref');
          }
          if (t && t.auth_env !== null && t.auth_env !== undefined) {
            if (typeof t.auth_env !== 'string' || !AUTH_ENV_SCHEMA_RE.test(t.auth_env)) {
              errors.push('Connector "' + conn.id + '" has invalid auth_env key name: ' + String(t.auth_env));
            }
          }
        }
      }
    }

    connectorsResult = resolveConnectors({
      root,
      catalogPath: connectorsCatalogPath,
      mcpAvailable: opts.mcpAvailable,
      cliAvailable: opts.cliAvailable,
      env: opts.env,
    });
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    skills: skillsResult,
    connectors: connectorsResult,
  };
}

function writeJsonFile(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

function runSelftest() {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-catalog-selftest-'));
  const harnessDir = path.join(tmpRoot, 'external-harness-skills');
  const repoDir = path.join(tmpRoot, 'repo');
  const failures = [];

  function check(cond, label) {
    if (!cond) failures.push(label);
  }

  try {
    const sampleSkillsCatalog = {
      version: 1,
      schema: 'forma.skills-catalog.v1',
      ownership_layers: {
        core: { path: '.forma/skills', managed_by: 'protocol', copy_external: false },
        project: {
          path: 'project/skills',
          fallback_paths: [
            'project/extensions/custom/skills',
            'project/extensions/{custom,template}/*/skills',
          ],
          managed_by: 'project',
          copy_external: false,
        },
        harness: { path: null, managed_by: 'harness', discovery_only: true, copy_external: false },
      },
      precedence: ['project', 'core', 'harness'],
      shadowing_policy: 'warn_and_protect_core',
      protected_core_prefixes: ['project-setup', 'market-'],
      categories: [
        { id: 'protocol-core', title: 'Protocol Core' },
        { id: 'market-growth', title: 'Market and Growth' },
      ],
      skills: [
        { id: 'project-setup', category: 'protocol-core', origin: 'core', protected: true, summary: 'Setup' },
        { id: 'market-radar', category: 'market-growth', origin: 'core', protected: true, summary: 'Radar' },
        { id: 'helper-tool', category: 'protocol-core', origin: 'core', protected: false, summary: 'Helper' },
      ],
    };

    const sampleConnectorsCatalog = {
      version: 1,
      schema: 'forma.connectors-catalog.v1',
      policy: {
        public_only: true,
        store_secrets: false,
        transport_order: ['mcp', 'cli', 'rest'],
      },
      categories: [
        { id: 'research-trends', title: 'Research and Trends' },
      ],
      connectors: [
        {
          id: 'multi',
          name: 'Multi Transport',
          category: 'research-trends',
          capabilities: ['search'],
          public_only: true,
          transports: [
            { kind: 'mcp', ref: 'multi-mcp', auth_env: 'MULTI_TOKEN' },
            { kind: 'cli', ref: 'multi-cli', auth_env: 'MULTI_TOKEN' },
            { kind: 'rest', ref: 'https://api.example.test', auth_env: 'MULTI_TOKEN' },
          ],
        },
        {
          id: 'public-rest',
          name: 'Public REST',
          category: 'research-trends',
          capabilities: ['read'],
          public_only: true,
          transports: [
            { kind: 'rest', ref: 'public-endpoint', auth_env: null },
          ],
        },
        {
          id: 'needs-key',
          name: 'Needs Key',
          category: 'research-trends',
          capabilities: ['read'],
          public_only: true,
          transports: [
            { kind: 'rest', ref: 'https://locked.example.test', auth_env: 'MISSING_SECRET_KEY' },
          ],
        },
      ],
    };

    writeJsonFile(path.join(repoDir, '.forma', 'templates', 'skills-catalog.json'), sampleSkillsCatalog);
    writeJsonFile(path.join(repoDir, '.forma', 'templates', 'connectors-catalog.json'), sampleConnectorsCatalog);

    // Core skill directories
    fs.mkdirSync(path.join(repoDir, '.forma', 'skills', 'project-setup'), { recursive: true });
    fs.mkdirSync(path.join(repoDir, '.forma', 'skills', 'market-radar'), { recursive: true });
    fs.mkdirSync(path.join(repoDir, '.forma', 'skills', 'helper-tool'), { recursive: true });

    // Project skills: primary project/skills/ + legacy fallback paths
    fs.mkdirSync(path.join(repoDir, 'project', 'skills', 'helper-tool'), { recursive: true });
    fs.mkdirSync(path.join(repoDir, 'project', 'skills', 'proj-only'), { recursive: true });
    fs.mkdirSync(path.join(repoDir, 'project', 'extensions', 'custom', 'skills', 'legacy-only'), { recursive: true });
    fs.mkdirSync(path.join(repoDir, 'project', 'extensions', 'custom', 'pack-a', 'skills', 'pack-skill'), { recursive: true });

    // Harness skills (read-only external)
    fs.mkdirSync(path.join(harnessDir, 'harness-only'), { recursive: true });
    fs.mkdirSync(path.join(harnessDir, 'helper-tool'), { recursive: true });

    // 1. 3-layer discovery without copying harness skills + precedence project > core > harness
    const disc1 = discoverSkills({ root: repoDir, harnessDir });
    check(disc1.ok === true, 'clean 3-layer discovery should be ok');
    check(!fs.existsSync(path.join(repoDir, '.forma', 'skills', 'harness-only')), 'harness skill must not be copied into .forma/skills');
    const byId1 = new Map(disc1.skills.map((s) => [s.id, s]));
    check(byId1.get('helper-tool').origin === 'project' && byId1.get('helper-tool').path === 'project/skills/helper-tool', 'project/skills must override non-protected core and harness');
    check(byId1.get('harness-only').origin === 'harness' && byId1.get('harness-only').readOnly === true, 'harness skill must be marked origin=harness and readOnly=true');
    check(byId1.get('proj-only').origin === 'project' && byId1.get('proj-only').path === 'project/skills/proj-only', 'project-only skill discovered from project/skills');
    check(byId1.get('legacy-only').origin === 'project' && byId1.get('legacy-only').path === 'project/extensions/custom/skills/legacy-only', 'legacy fallback skill discovered');
    check(byId1.get('pack-skill').origin === 'project' && byId1.get('pack-skill').path === 'project/extensions/custom/pack-a/skills/pack-skill', 'wildcard fallback skill discovered');

    // 2. Protected-core shadowing block
    fs.mkdirSync(path.join(harnessDir, 'market-radar'), { recursive: true });
    const disc2 = discoverSkills({ root: repoDir, harnessDir });
    check(disc2.ok === false, 'protected-core shadowing must fail ok');
    check(disc2.shadowingErrors.length === 1 && disc2.shadowingErrors[0].id === 'market-radar', 'market-radar shadowing must be flagged');
    const byId2 = new Map(disc2.skills.map((s) => [s.id, s]));
    check(byId2.get('market-radar').origin === 'core', 'protected core skill must remain core');
    fs.rmSync(path.join(harnessDir, 'market-radar'), { recursive: true, force: true });

    // 3. Unregistered core skill detection
    fs.mkdirSync(path.join(repoDir, '.forma', 'skills', 'rogue-core-skill'), { recursive: true });
    const chkUnreg = checkCatalogs({ root: repoDir, harnessDir, env: {} });
    check(chkUnreg.ok === false, 'unregistered core skill must fail check');
    check(chkUnreg.errors.some((e) => e.includes('rogue-core-skill')), 'unregistered core skill error must name rogue-core-skill');
    fs.rmSync(path.join(repoDir, '.forma', 'skills', 'rogue-core-skill'), { recursive: true, force: true });

    // 4. Connector transport resolution (mcp -> cli -> rest -> unconfigured) + zero secret leak
    const secretSentinel = 'SELFTEST_SECRET_VALUE_987654321';
    fs.writeFileSync(path.join(repoDir, '.env'), 'MULTI_TOKEN=' + secretSentinel + '\nEMPTY_VAR=\n', 'utf8');

    const connMcp = resolveConnectors({ root: repoDir, mcpAvailable: ['multi-mcp'], cliAvailable: ['multi-cli'], env: {} });
    const connCli = resolveConnectors({ root: repoDir, mcpAvailable: [], cliAvailable: ['multi-cli'], env: {} });
    const connRest = resolveConnectors({ root: repoDir, mcpAvailable: [], cliAvailable: [], env: {} });

    const findConn = (res, id) => res.connectors.find((c) => c.id === id);
    check(findConn(connMcp, 'multi').selectedTransport === 'mcp', 'mcp transport must take top priority');
    check(findConn(connCli, 'multi').selectedTransport === 'cli', 'cli transport must be second priority');
    check(findConn(connRest, 'multi').selectedTransport === 'rest', 'rest transport must be third priority when auth_env is present');
    check(findConn(connRest, 'public-rest').selectedTransport === 'rest', 'rest transport with auth_env=null must resolve as rest');
    check(findConn(connRest, 'needs-key').selectedTransport === 'unconfigured', 'missing auth_env must resolve as unconfigured');

    const serialized = JSON.stringify({ connMcp, connCli, connRest });
    check(!serialized.includes(secretSentinel), 'secret value must never appear in connector output');
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  return { ok: failures.length === 0, failures };
}

function parseArgs(argv) {
  const args = {
    mode: null,
    root: null,
    harnessDir: undefined,
    mcpAvailable: null,
    cliAvailable: null,
    json: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--skills') {
      args.mode = 'skills';
    } else if (token === '--connectors') {
      args.mode = 'connectors';
    } else if (token === '--all') {
      args.mode = 'all';
    } else if (token === '--check') {
      args.mode = 'check';
    } else if (token === '--selftest') {
      args.mode = 'selftest';
    } else if (token === '--json') {
      args.json = true;
    } else if (token === '--help' || token === '-h') {
      args.help = true;
    } else if (token === '--root') {
      if (i + 1 >= argv.length) return { error: 'Missing value for --root' };
      args.root = argv[++i];
    } else if (token === '--harness-dir') {
      if (i + 1 >= argv.length) return { error: 'Missing value for --harness-dir' };
      args.harnessDir = argv[++i];
    } else if (token === '--mcp-available') {
      if (i + 1 >= argv.length) return { error: 'Missing value for --mcp-available' };
      args.mcpAvailable = argv[++i];
    } else if (token === '--cli-available') {
      if (i + 1 >= argv.length) return { error: 'Missing value for --cli-available' };
      args.cliAvailable = argv[++i];
    } else {
      return { error: 'Unknown argument: ' + token };
    }
  }
  return args;
}

function printUsage() {
  const lines = [
    'Usage: node .forma/scripts/catalog-sync.cjs <mode> [options]',
    '',
    'Modes:',
    '  --skills       Discover skills across core, project, and read-only harness layers',
    '  --connectors   Resolve connectors and preferred transports (mcp -> cli -> rest)',
    '  --all          Run both --skills and --connectors discovery',
    '  --check        Validate catalogs against disk state and shadowing policy (exit 0/1)',
    '  --selftest     Run built-in deterministic temp-dir self-tests (exit 0/1)',
    '',
    'Options:',
    '  --root <dir>             Repository root directory',
    '  --harness-dir <dir>      External read-only harness skills directory',
    '  --mcp-available <csv>    Comma-separated list of available MCP refs',
    '  --cli-available <csv>    Comma-separated list of available CLI refs',
    '  --json                   Output structured JSON',
  ];
  process.stdout.write(lines.join('\n') + '\n');
}

function formatSkillsText(res) {
  const lines = [
    'Skills Catalog: total=' + res.counts.total
      + ' core=' + res.counts.core
      + ' project=' + res.counts.project
      + ' harness=' + res.counts.harness
      + ' warnings=' + res.warnings.length
      + ' errors=' + res.shadowingErrors.length,
  ];
  for (const s of res.skills) {
    const flags = [];
    if (s.protected) flags.push('protected');
    if (s.readOnly) flags.push('read-only');
    if (!s.registered && s.origin === 'core') flags.push('unregistered');
    lines.push('  - ' + s.id + ' [' + s.origin + (s.category ? '/' + s.category : '') + ']'
      + (flags.length ? ' (' + flags.join(', ') + ')' : ''));
  }
  return lines.join('\n') + '\n';
}

function formatConnectorsText(res) {
  const lines = [
    'Connectors Catalog: total=' + res.counts.total
      + ' configured=' + res.counts.configured
      + ' unconfigured=' + res.counts.unconfigured
      + ' (mcp=' + res.counts.byTransport.mcp
      + ', cli=' + res.counts.byTransport.cli
      + ', rest=' + res.counts.byTransport.rest + ')',
  ];
  for (const c of res.connectors) {
    lines.push('  - ' + c.id + ' [' + c.category + '] -> ' + c.selectedTransport
      + (c.selectedRef ? ' (' + c.selectedRef + ')' : ''));
  }
  return lines.join('\n') + '\n';
}

function formatCheckText(res) {
  const lines = [];
  if (res.skills) {
    lines.push('Skills: core=' + res.skills.counts.core
      + ' catalog=' + res.skills.counts.catalogRegistered
      + ' project=' + res.skills.counts.project
      + ' harness=' + res.skills.counts.harness);
  }
  if (res.connectors) {
    lines.push('Connectors: total=' + res.connectors.counts.total
      + ' configured=' + res.connectors.counts.configured
      + ' unconfigured=' + res.connectors.counts.unconfigured);
  }
  for (const w of res.warnings) {
    lines.push('WARN: ' + w);
  }
  for (const e of res.errors) {
    lines.push('ERROR: ' + e);
  }
  lines.push(res.ok ? 'PASS: catalogs valid (0 errors)' : 'FAIL: ' + res.errors.length + ' error(s)');
  return lines.join('\n') + '\n';
}

function main(argv) {
  const parsed = parseArgs(argv);
  if (parsed.error) {
    process.stderr.write('Error: ' + parsed.error + '\n');
    printUsage();
    return 2;
  }
  if (parsed.help || !parsed.mode) {
    printUsage();
    return parsed.help ? 0 : 2;
  }

  if (parsed.mode === 'selftest') {
    const st = runSelftest();
    if (st.ok) {
      process.stdout.write('PASS: catalog-sync selftest passed\n');
      return 0;
    }
    for (const f of st.failures) {
      process.stderr.write('FAIL: ' + f + '\n');
    }
    return 1;
  }

  const root = parsed.root ? path.resolve(parsed.root) : findRepoRoot();

  if (parsed.mode === 'skills') {
    const res = discoverSkills({ root, harnessDir: parsed.harnessDir });
    process.stdout.write(parsed.json ? JSON.stringify(res, null, 2) + '\n' : formatSkillsText(res));
    return res.ok ? 0 : 1;
  }

  if (parsed.mode === 'connectors') {
    const res = resolveConnectors({
      root,
      mcpAvailable: parsed.mcpAvailable,
      cliAvailable: parsed.cliAvailable,
    });
    process.stdout.write(parsed.json ? JSON.stringify(res, null, 2) + '\n' : formatConnectorsText(res));
    return 0;
  }

  if (parsed.mode === 'all') {
    const skills = discoverSkills({ root, harnessDir: parsed.harnessDir });
    const connectors = resolveConnectors({
      root,
      mcpAvailable: parsed.mcpAvailable,
      cliAvailable: parsed.cliAvailable,
    });
    const combined = { ok: skills.ok && connectors.ok, skills, connectors };
    if (parsed.json) {
      process.stdout.write(JSON.stringify(combined, null, 2) + '\n');
    } else {
      process.stdout.write(formatSkillsText(skills));
      process.stdout.write(formatConnectorsText(connectors));
    }
    return combined.ok ? 0 : 1;
  }

  if (parsed.mode === 'check') {
    const res = checkCatalogs({
      root,
      harnessDir: parsed.harnessDir,
      mcpAvailable: parsed.mcpAvailable,
      cliAvailable: parsed.cliAvailable,
    });
    process.stdout.write(parsed.json ? JSON.stringify(res, null, 2) + '\n' : formatCheckText(res));
    return res.ok ? 0 : 1;
  }

  return 2;
}

if (require.main === module) {
  process.exit(main(process.argv.slice(2)));
}

module.exports = {
  discoverSkills,
  resolveConnectors,
  checkCatalogs,
  loadDotEnvKeys,
  runSelftest,
};
