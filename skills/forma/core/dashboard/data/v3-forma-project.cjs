'use strict';

/**
 * V3 Backend collector for Forma (Wu-Xing 5+5 nodes/helpers, roles, 10 boards,
 * laws, models, skills core/harness/project, connectors MCP/API/Plugins without secrets,
 * scripts/hooks, guards, guard events) and Project (dynamic name from PROJECT.md,
 * thresholds, envKeys name+bool only, adapters, hygiene, releases, cleanZone).
 *
 * Pure dependency-free Node.js CJS, strict ASCII (Prohibition 19),
 * zero project traces (Prohibition 16), zero .env value reads (Prohibition 15).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { readJson, readIfExists, projectFile } = require('../lib/fs.cjs');
const engines = require('../lib/engines.cjs');
const rolesMod = require('./roles.cjs');
const nodesMod = require('./nodes.cjs');
const helpersMod = require('./helpers.cjs');
const modelsMod = require('./models.cjs');
const {
  loadBoardsConfig,
  CONTOUR_CLASSES,
  CONTOUR_CLASS_ORDER,
  contourClassOf,
  laneClassOf,
  contourIdOf,
  contourLabelOf,
} = require('./routes.cjs');

function statSafe(abs) {
  try {
    return fs.statSync(abs);
  } catch {
    return null;
  }
}

function listDirSafe(abs, opts) {
  try {
    if (!fs.existsSync(abs)) return [];
    return fs.readdirSync(abs, opts);
  } catch {
    return [];
  }
}

function readJsonlSafe(abs) {
  const txt = readIfExists(abs, '');
  if (!txt) return [];
  const out = [];
  for (const line of txt.split(/\r?\n/)) {
    const s = line.trim();
    if (!s) continue;
    try {
      const obj = JSON.parse(s);
      if (obj && typeof obj === 'object') out.push(obj);
    } catch { /* skip malformed line */ }
  }
  return out;
}

function relFromRoot(root, absPath) {
  return path.relative(root, absPath).replace(/\\/g, '/');
}

function cleanInlineText(s, maxLen) {
  const out = String(s || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!maxLen || out.length <= maxLen) return out;
  return out.slice(0, maxLen - 1).trimEnd() + '\u2026';
}

function parseYamlFrontmatter(text) {
  const raw = String(text || '');
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { fm: {}, body: raw };
  const fmLines = m[1].split(/\r?\n/);
  const fm = {};
  let curKey = null;
  let blockMode = '';
  for (let i = 0; i < fmLines.length; i++) {
    const line = fmLines[i];
    if (curKey && blockMode && (/^\s+/.test(line) || !line.trim())) {
      const part = line.trim();
      if (part) {
        fm[curKey] = fm[curKey]
          ? (fm[curKey] + (blockMode === '|' ? '\n' : ' ') + part)
          : part;
      }
      continue;
    }
    curKey = null;
    blockMode = '';
    const km = line.match(/^([A-Za-z0-9_.\-/]+):\s*(.*)$/);
    if (!km) continue;
    const key = km[1].trim();
    const val = km[2].trim();
    if (val === '>' || val === '|-' || val === '>-' || val === '|') {
      curKey = key;
      blockMode = val[0];
      fm[key] = '';
    } else {
      fm[key] = val.replace(/^["']|["']$/g, '').trim();
    }
  }
  return { fm, body: raw.slice(m[0].length) };
}

function cleanSkillExcerpt(body, maxLen) {
  const cleaned = String(body || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/```[\s\S]*?```/g, ' [code] ')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!maxLen || cleaned.length <= maxLen) return cleaned;
  return cleaned.slice(0, maxLen - 1).trimEnd() + '\u2026';
}

function extractCommentHeader(text) {
  const lines = String(text || '').split(/\r?\n/);
  const previewLines = [];
  const descLines = [];
  let inBlock = false;
  let seenCode = false;

  for (let i = 0; i < Math.min(lines.length, 40); i++) {
    const line = lines[i];
    const t = line.trim();
    if (i === 0 && t.startsWith('#!')) {
      previewLines.push(line);
      continue;
    }
    if (!seenCode && (t === "'use strict';" || t === '"use strict";' || t === '')) {
      if (previewLines.length < 18) previewLines.push(line);
      continue;
    }
    if (!seenCode && t.startsWith('/**')) {
      inBlock = true;
      if (previewLines.length < 18) previewLines.push(line);
      const inner = t.replace(/^\/\*\*\s?/, '').replace(/\*\/$/, '').trim();
      if (inner) descLines.push(inner);
      if (t.endsWith('*/')) inBlock = false;
      continue;
    }
    if (!seenCode && t.startsWith('/*')) {
      inBlock = true;
      if (previewLines.length < 18) previewLines.push(line);
      const inner = t.replace(/^\/\*\s?/, '').replace(/\*\/$/, '').trim();
      if (inner) descLines.push(inner);
      if (t.endsWith('*/')) inBlock = false;
      continue;
    }
    if (inBlock) {
      if (previewLines.length < 18) previewLines.push(line);
      const endHere = t.endsWith('*/');
      const inner = t.replace(/^\*\s?/, '').replace(/\*\/$/, '').trim();
      if (inner) descLines.push(inner);
      if (endHere) inBlock = false;
      continue;
    }
    if (!seenCode && t.startsWith('//')) {
      if (previewLines.length < 18) previewLines.push(line);
      const inner = t.replace(/^\/\/\s?/, '').trim();
      if (inner && !/^[-=]{3,}$/.test(inner)) descLines.push(inner);
      continue;
    }
    if (!seenCode && t.startsWith('#') && !t.startsWith('#!')) {
      if (previewLines.length < 18) previewLines.push(line);
      const inner = t.replace(/^#+\s?/, '').trim();
      if (inner && !/^[-=]{3,}$/.test(inner)) descLines.push(inner);
      continue;
    }
    seenCode = true;
    if (previewLines.length < 18) previewLines.push(line);
    if (previewLines.length >= 18) break;
  }

  let desc = descLines
    .filter((l) => !/^usage\s*:/i.test(l) && !/^node\s+/i.test(l) && !/^@\w+/.test(l))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (desc.length > 240) desc = desc.slice(0, 239).trimEnd() + '\u2026';

  const preview = previewLines.join('\n').trimEnd().slice(0, 1400);
  return { description: desc, preview, rawComment: descLines.join(' ') };
}

function extractCliFlags(text) {
  const flags = new Set();
  const re = /(?:^|[\s'"`(])(--[a-z][a-z0-9-]{1,30})(?=$|[\s'"`),=:])/g;
  const s = String(text || '');
  let m;
  while ((m = re.exec(s)) !== null) {
    const f = m[1];
    if (f === '--' || /^---/.test(f)) continue;
    flags.add(f);
    if (flags.size >= 16) break;
  }
  return [...flags].sort();
}

function parseProjectName(projectRoot, projectMdText) {
  const txt = String(projectMdText || '');
  const genericHeadings = new Set([
    'project configuration',
    'project',
    'project.md',
    '\u043a\u043e\u043d\u0444\u0438\u0433\u0443\u0440\u0430\u0446\u0438\u044f \u043f\u0440\u043e\u0435\u043a\u0442\u0430',
    '\u043f\u0440\u043e\u0435\u043a\u0442',
  ]);

  // 1. Explicit project name anchor or inline label in PROJECT.md
  const anchorM = txt.match(/<!--\s*k:project_name\s*-->[^:\n]*:\s*`?([^`\n*]+)`?/i)
    || txt.match(/\*\*(?:Project(?:\s+name)?|\u0418\u043c\u044f \u043f\u0440\u043e\u0435\u043a\u0442\u0430|\u041d\u0430\u0437\u0432\u0430\u043d\u0438\u0435 \u043f\u0440\u043e\u0435\u043a\u0442\u0430)\*\*[^:\n]*:\s*`?([^`\n*]+)`?/i);
  if (anchorM && anchorM[1] && anchorM[1].trim()) {
    return anchorM[1].trim().replace(/\.$/, '');
  }

  // 2. Non-generic H1 heading in PROJECT.md
  const h1M = txt.match(/^#\s+(.+)$/m);
  if (h1M && h1M[1]) {
    const cleaned = h1M[1].replace(/\*\*/g, '').replace(/`/g, '').trim();
    if (cleaned && !genericHeadings.has(cleaned.toLowerCase())) {
      return cleaned;
    }
  }

  // 3. Root package.json name
  const pkg = readJson(path.join(projectRoot, 'package.json'), null);
  if (pkg && typeof pkg.name === 'string' && pkg.name.trim()) {
    return pkg.name.trim();
  }

  // 4. Workspace directory basename
  return path.basename(path.resolve(projectRoot)) || 'workspace';
}

function detectRamDrive(projectRoot, hygieneCfg) {
  const envDrive = process.env.FORMA_RAM_DRIVE || process.env.FORMA_VDISK || '';
  if (envDrive && String(envDrive).trim()) return String(envDrive).trim();

  const qDir = hygieneCfg && typeof hygieneCfg.quarantine_dir === 'string'
    ? hygieneCfg.quarantine_dir.trim()
    : '';
  const qm = qDir.match(/^([A-Za-z]:)[\\/]/);
  if (qm) return qm[1] + '\\';

  const tmpEnv = process.env.FORMA_TEST_TMP || '';
  const tm = String(tmpEnv).trim().match(/^([A-Za-z]:)[\\/]/);
  if (tm) return tm[1] + '\\';

  return null;
}

function parseProjectMeta(projectRoot) {
  const txt = readIfExists(projectFile(projectRoot, 'PROJECT.md'), '');
  const pickNum = (anchor, re, fallback) => {
    const m = txt.match(new RegExp('\\|[^|\\n]*<!--\\s*k:' + anchor + '\\s*-->[^|\\n]*\\|\\s*(\\d+)'));
    if (m) return Number(m[1]);
    for (const line of txt.split(/\r?\n/)) {
      if (!line.startsWith('|')) continue;
      const cells = line.split('|').map((s) => s.trim());
      if (cells.length >= 3 && re.test(cells[1])) {
        const n = (cells[2].match(/^\d+/) || [])[0];
        if (n) return Number(n);
      }
    }
    return fallback;
  };
  const langM = txt.match(/<!--\s*k:language\s*-->[^:\n]*:\s*([^.\n]+)/i);
  const language = langM ? langM[1].replace(/\*/g, '').trim() : null;
  const auditModeM = txt.match(/\|[^|\n]*<!--\s*k:audit\.mode\s*-->[^|\n]*\|([^|\n]*)\|/);
  const auditModeTok = auditModeM ? (auditModeM[1].replace(/`/g, '').match(/\b(user|audit|dev)\b/i) || [])[1] : null;
  const auditMode = auditModeTok ? auditModeTok.toLowerCase() : 'user';
  const auditUrlM = txt.match(/\|[^|\n]*<!--\s*k:audit\.issues_url\s*-->[^|\n]*\|([^|\n]*)\|/);
  const auditIssuesUrl = auditUrlM && (auditUrlM[1].match(/(https?:\/\/[^\s|)`'"]+)/i) || [])[1]
    ? (auditUrlM[1].match(/(https?:\/\/[^\s|)`'"]+)/i) || [])[1]
    : 'https://github.com/FormaMindPro/formamind/issues';
  return {
    name: parseProjectName(projectRoot, txt),
    language,
    auditMode,
    auditIssuesUrl,
    cycleThreshold: pickNum('volume', /volume|\u043e\u0431\u044a[\u0435\u0451]\u043c/i, 25),
    attemptBudget: pickNum('attempts', /attempts|\u043f\u043e\u043f\u044b\u0442\u043e\u043a/i, 3),
    parallelJobs: pickNum('routes\\.parallel', /parallel|\u043f\u0430\u0440\u0430\u043b\u043b\u0435\u043b/i, 6),
    kitCap: pickNum('routes\\.kit_cap', /kit_cap|\u043f\u043e\u0442\u043e\u043b\u043e\u043a/i, 4),
    archivistInterval: pickNum('archivist_interval', /archivist/i, 25),
    hygieneInterval: pickNum('hygiene_interval', /hygiene|\u0447\u0438\u0441\u0442\u043e\u0442/i, 25),
  };
}

function parseReleases(projectRoot) {
  const protoChangelog = path.join(projectRoot, '.forma', 'protocol', 'CHANGELOG.md');
  const rootChangelog = path.join(projectRoot, 'CHANGELOG.md');
  const txt = readIfExists(protoChangelog, '') || readIfExists(rootChangelog, '');
  const releases = [];
  const lines = txt.split(/\r?\n/);
  let cur = null;
  for (const line of lines) {
    const hm = line.match(/^##\s+\[([^\]]+)\]\s*-\s*(\d{4}-\d{2}-\d{2})/);
    if (hm) {
      if (cur) releases.push(cur);
      cur = { ver: hm[1], date: hm[2], summary: '' };
      continue;
    }
    if (cur && !cur.summary && line.startsWith('- ')) {
      const clean = line.slice(2).replace(/\*\*/g, '').replace(/`/g, '').trim();
      cur.summary = clean.slice(0, 220);
    }
    if (releases.length >= 10 && cur && cur.summary) break;
  }
  if (cur && releases.length < 12) releases.push(cur);
  return releases.slice(0, 12);
}

function runHygieneCheck(projectRoot) {
  const cfg = readJson(path.join(projectRoot, 'project', 'config', 'HYGIENE.json'), {}) || {};
  const modPath = path.join(projectRoot, '.forma', 'scripts', 'hygiene-check.cjs');
  try {
    if (fs.existsSync(modPath)) {
      const mod = require(modPath);
      if (typeof mod.scanRepository === 'function') {
        const res = mod.scanRepository(projectRoot);
        const violations = Array.isArray(res.violations) ? res.violations : [];
        const exempted = Array.isArray(res.exempted_paths) ? res.exempted_paths : [];
        const score = res.ok ? 100 : Math.max(0, 100 - violations.length * 5);
        return {
          ok: Boolean(res.ok),
          score,
          status: res.ok ? 'clean' : 'warn',
          scanned: Number(res.scanned || 0),
          exempted: Number(res.exempted || exempted.length || 0),
          exemptedPaths: exempted.slice(0, 12),
          violationsCount: violations.length,
          violations: violations.slice(0, 12),
          quarantineDir: cfg.quarantine_dir || null,
          checks: [
            { id: 'root-clean', label: 'Root tmp/bak scan', ok: !violations.some((v) => String(v.zone || '').includes('root')) },
            { id: 'assets-clean', label: 'Assets archive scan', ok: !violations.some((v) => String(v.zone || '').includes('assets')) },
            { id: 'exceptions', label: 'HYGIENE.json exemptions', ok: true, count: Number(res.exempted || exempted.length || 0) },
          ],
        };
      }
    }
  } catch (err) {
    return {
      ok: false,
      score: 0,
      status: 'error',
      scanned: 0,
      exempted: 0,
      exemptedPaths: [],
      violationsCount: 0,
      violations: [],
      quarantineDir: cfg.quarantine_dir || null,
      error: String(err && err.message ? err.message : err),
      checks: [],
    };
  }
  return {
    ok: true,
    score: 100,
    status: 'clean',
    scanned: 0,
    exempted: 0,
    exemptedPaths: [],
    violationsCount: 0,
    violations: [],
    quarantineDir: cfg.quarantine_dir || null,
    checks: [],
  };
}

function parseGuardEvents(projectRoot) {
  const rows = readJsonlSafe(path.join(projectRoot, '.forma', 'living', 'guard-events.jsonl'));
  const byGuard = {};
  const byAction = { pass: 0, block: 0 };
  const byEngine = {};
  for (const o of rows) {
    if (!o || typeof o !== 'object') continue;
    const g = String(o.guard_id || o.guard || 'unknown');
    const rawA = String(o.action || 'unknown').trim().toLowerCase();
    const a = rawA === 'allow' ? 'pass' : (rawA === 'deny' ? 'block' : rawA);
    const e = String(o.engine || 'unknown');
    byGuard[g] = (byGuard[g] || 0) + 1;
    byAction[a] = (byAction[a] || 0) + 1;
    byEngine[e] = (byEngine[e] || 0) + 1;
  }
  const passCount = byAction.pass || 0;
  const blockCount = byAction.block || 0;
  const warnCount = byAction.warn || 0;
  const decided = passCount + blockCount;
  const blockRatePct = decided > 0 ? Number(((blockCount / decided) * 100).toFixed(1)) : null;
  return {
    total: rows.length,
    byGuard,
    byAction,
    byEngine,
    passCount,
    blockCount,
    warnCount,
    blockRatePct,
  };
}

function collectEnvKeysSafe(modelsCfg) {
  const map = new Map();
  const resEnv = (modelsCfg && modelsCfg.registry && modelsCfg.registry.resources && modelsCfg.registry.resources.env_keys) || {};
  for (const [k, v] of Object.entries(resEnv)) {
    const name = String(k || '').trim();
    if (!name) continue;
    map.set(name, Boolean(v));
  }
  const apiProviders = (modelsCfg && modelsCfg.api_providers) || {};
  for (const p of Object.values(apiProviders)) {
    if (!p || typeof p !== 'object' || !p.env_key) continue;
    const name = String(p.env_key).trim();
    if (!name || map.has(name)) continue;
    map.set(name, Boolean(process.env[name]));
  }
  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, set]) => ({ name, set: Boolean(set) }));
}

function discoverEngineZones(projectRoot, adapters) {
  const zones = [];
  const seen = new Set();
  const addZone = (id, dir) => {
    if (!dir) return;
    const norm = String(dir).replace(/\\/g, '/').replace(/\/+$/, '');
    if (!norm || seen.has(norm)) return;
    seen.add(norm);
    zones.push({ id: id || norm.replace(/^\./, ''), dir: norm });
  };
  for (const a of adapters || []) {
    addZone(engines.idOf(a), a.dir);
  }
  const enginesJson = readJson(path.join(projectRoot, '.forma', 'engines.json'), null);
  for (const e of Array.isArray(enginesJson && enginesJson.engines) ? enginesJson.engines : []) {
    if (e && e.zone) addZone(e.id, e.zone);
  }
  return zones;
}

const DEFAULT_PROTECTED_CORE_PREFIXES = [
  'forma-',
  'project-setup',
  'human-register',
  'acceptance-',
  'market-',
  'feedback-',
  'content-factory',
  'video-blueprint',
];

const SERVICE_NODE_ROLES = new Set([
  'spec',
  'kit',
  'core',
  'plumb',
  'broker',
  'archivist',
  'asset-describer',
  'describer',
  'executor',
]);

function maskHomePath(absPath, homeOverride) {
  const norm = String(absPath || '').replace(/\\/g, '/').replace(/\/+$/, '');
  if (!norm) return '';
  const rawHome = homeOverride != null ? String(homeOverride) : os.homedir();
  const homeNorm = rawHome.replace(/\\/g, '/').replace(/\/+$/, '');
  if (!homeNorm) return norm;
  const cmpPath = process.platform === 'win32' ? norm.toLowerCase() : norm;
  const cmpHome = process.platform === 'win32' ? homeNorm.toLowerCase() : homeNorm;
  if (cmpPath === cmpHome) return '~';
  if (cmpPath.startsWith(cmpHome + '/')) {
    return '~' + norm.slice(homeNorm.length);
  }
  return norm;
}

function isInsideHome(absPath, homeOverride) {
  const masked = maskHomePath(absPath, homeOverride);
  return masked === '~' || masked.startsWith('~/');
}

function computeSkillConsumers(source, roles) {
  const set = new Set();
  if (source === 'harness') set.add('intent');
  if (source === 'project') set.add('runners');
  for (const raw of Array.isArray(roles) ? roles : []) {
    const r = String(raw || '').trim().toLowerCase();
    if (!r) continue;
    if (r === 'intent' || r.startsWith('intent-')) set.add('intent');
    if (SERVICE_NODE_ROLES.has(r)) set.add('nodes');
    if (r === 'run' || r.startsWith('run-')) set.add('runners');
  }
  return ['intent', 'nodes', 'runners'].filter((c) => set.has(c));
}

function loadSkillsCatalogConfig(projectRoot) {
  const doc = readJson(path.join(projectRoot, '.forma', 'templates', 'skills-catalog.json'), null) || {};
  const precedence = Array.isArray(doc.precedence) && doc.precedence.length
    ? doc.precedence.map((x) => String(x))
    : ['project', 'core', 'harness'];
  const shadowingPolicy = typeof doc.shadowing_policy === 'string' && doc.shadowing_policy.trim()
    ? doc.shadowing_policy.trim()
    : 'warn_and_protect_core';
  const protectedCorePrefixes = Array.isArray(doc.protected_core_prefixes)
    ? doc.protected_core_prefixes.map((x) => String(x))
    : DEFAULT_PROTECTED_CORE_PREFIXES.slice();
  const protectedExplicit = new Set();
  for (const s of Array.isArray(doc.skills) ? doc.skills : []) {
    if (s && s.id && s.protected === true) protectedExplicit.add(String(s.id));
  }
  return {
    precedence,
    shadowingPolicy,
    protectedCorePrefixes,
    protectedExplicit,
  };
}

function resolveGlobalHarnessDirs(options) {
  const opts = options && typeof options === 'object' ? options : {};
  const homeDir = opts.homeDir != null ? String(opts.homeDir) : os.homedir();
  const disableEnv = process.env.FORMA_DISABLE_GLOBAL_HARNESS === '1'
    || String(process.env.FORMA_DISABLE_GLOBAL_HARNESS || '').toLowerCase() === 'true';
  const disableGlobal = opts.disableGlobalHarness === true || disableEnv;

  const dirs = [];
  const seen = new Set();
  const pushDir = (absDir, originLabel) => {
    if (!absDir) return;
    const resolved = path.resolve(absDir);
    const key = process.platform === 'win32' ? resolved.toLowerCase() : resolved;
    if (seen.has(key)) return;
    seen.add(key);
    dirs.push({ absDir: resolved, origin: originLabel });
  };

  if (!disableGlobal && homeDir) {
    const defaults = [
      ['.agents', 'skills'],
      ['.gemini', 'config', 'skills'],
      ['.claude', 'skills'],
      ['.gemini', 'antigravity', 'builtin', 'skills'],
    ];
    for (const segs of defaults) {
      const abs = path.join(homeDir, ...segs);
      pushDir(abs, '~/' + segs.join('/'));
    }
  }

  const extraRaw = opts.harnessSkillsDir != null
    ? String(opts.harnessSkillsDir)
    : String(process.env.FORMA_HARNESS_SKILLS_DIR || '');
  if (extraRaw.trim()) {
    const parts = extraRaw.split(path.delimiter).map((s) => s.trim()).filter(Boolean);
    for (let i = 0; i < parts.length; i++) {
      const abs = path.resolve(parts[i]);
      const origin = isInsideHome(abs, homeDir)
        ? maskHomePath(abs, homeDir)
        : (parts.length > 1 ? ('env:FORMA_HARNESS_SKILLS_DIR[' + i + ']') : 'env:FORMA_HARNESS_SKILLS_DIR');
      pushDir(abs, origin);
    }
  }

  return dirs;
}

function hasMarkdownFiles(dirAbs) {
  return listDirSafe(dirAbs).some((f) => {
    if (!f.endsWith('.md')) return false;
    const st = statSafe(path.join(dirAbs, f));
    return Boolean(st && st.isFile());
  });
}

function resolveCanonicalRolesDir(projectRoot, adapters) {
  const candidates = ['.forma/protocol/skills/forma/core/agents-canon', '.forma/roles'];
  for (const rel of candidates) {
    const abs = path.join(projectRoot, rel);
    if (hasMarkdownFiles(abs)) {
      return { absDir: abs, relDir: rel };
    }
  }
  const zones = discoverEngineZones(projectRoot, adapters);
  for (const z of zones) {
    for (const rel of [z.dir + '/agents', z.dir + '/plugins/forma/agents']) {
      const abs = path.join(projectRoot, rel);
      if (hasMarkdownFiles(abs)) {
        return { absDir: abs, relDir: rel };
      }
    }
  }
  const fallbackRel = '.forma/protocol/skills/forma/core/agents-canon';
  return { absDir: path.join(projectRoot, fallbackRel), relDir: fallbackRel };
}

function resolveCanonicalOnDemandDir(projectRoot, adapters, rolesInfo) {
  const info = rolesInfo || resolveCanonicalRolesDir(projectRoot, adapters);
  const candidates = [
    '.forma/protocol/skills/forma/core/agents-canon/on-demand',
    info.relDir + '/on-demand',
    '.forma/roles/on-demand',
  ];
  const seen = new Set();
  for (const rel of candidates) {
    if (!rel || seen.has(rel)) continue;
    seen.add(rel);
    const abs = path.join(projectRoot, rel);
    if (hasMarkdownFiles(abs)) {
      return { absDir: abs, relDir: rel };
    }
  }
  const zones = discoverEngineZones(projectRoot, adapters);
  for (const z of zones) {
    for (const sub of [z.dir + '/agents/on-demand', z.dir + '/plugins/forma/agents/on-demand']) {
      if (seen.has(sub)) continue;
      seen.add(sub);
      const abs = path.join(projectRoot, sub);
      if (hasMarkdownFiles(abs)) {
        return { absDir: abs, relDir: sub };
      }
    }
  }
  const fallbackRel = info.relDir + '/on-demand';
  return { absDir: path.join(projectRoot, fallbackRel), relDir: fallbackRel };
}

function buildSkillsCatalog(projectRoot, adapters, options) {
  const opts = options && typeof options === 'object' ? options : {};
  const cfg = loadSkillsCatalogConfig(projectRoot);
  const zones = discoverEngineZones(projectRoot, adapters);
  const skillRoles = new Map();

  // 1. Collect role-to-skill references from role frontmatter
  const canonRoles = resolveCanonicalRolesDir(projectRoot, adapters);
  const roleDirs = new Set([
    canonRoles.relDir,
    'project/extensions',
  ]);
  for (const a of adapters || []) {
    const src = engines.sourcesOf(a);
    if (src.rolesDir) roleDirs.add(src.rolesDir);
    if (src.runRolesDir) roleDirs.add(src.runRolesDir);
  }
  for (const z of zones) {
    roleDirs.add(z.dir + '/agents');
  }

  const walkRoleMd = (abs) => {
    for (const e of listDirSafe(abs, { withFileTypes: true })) {
      const p = path.join(abs, e.name);
      if (e.isDirectory()) {
        if (e.name === 'skills' || e.name === 'node_modules') continue;
        walkRoleMd(p);
      } else if (e.name.endsWith('.md') && e.name !== 'README.md') {
        const txt = readIfExists(p, '');
        if (!txt.startsWith('---')) continue;
        const { fm } = parseYamlFrontmatter(txt);
        const rawList = fm.skills || fm.uses || fm['.forma/skills'];
        if (!rawList || String(rawList).trim().toLowerCase() === 'none') continue;
        const roleName = path.basename(e.name, '.md');
        const items = String(rawList).split(/,\s*(?![^()]*\))/).map((s) =>
          s.trim()
            .replace(/^["'`]|["'`]$/g, '')
            .replace(/^\.forma\/skills\//, '')
            .replace(/\/SKILL\.md$/i, '')
            .trim()
        ).filter((s) => s && s.toLowerCase() !== 'none');
        for (const sk of items) {
          if (!skillRoles.has(sk)) skillRoles.set(sk, new Set());
          skillRoles.get(sk).add(roleName);
        }
      }
    }
  };
  for (const d of roleDirs) walkRoleMd(path.join(projectRoot, d));

  // 2. Scan 3 real layers: core, project, harness (+ local adapter mirrors)
  const SOURCE_LABELS = {
    core: '\u042f\u0434\u0440\u043e',
    project: '\u041f\u0440\u043e\u0435\u043a\u0442',
    harness: '\u0425\u0430\u0440\u043d\u0435\u0441\u0441',
  };

  const isProtectedCore = (id) =>
    cfg.protectedExplicit.has(id)
    || cfg.protectedCorePrefixes.some((p) => id === p || id.startsWith(p));

  const parseSkillEntry = (id, skFile, source, meta) => {
    const txt = readIfExists(skFile, null);
    if (!txt) return null;
    const { fm, body } = parseYamlFrontmatter(txt);
    const headings = [];
    for (const line of body.split(/\r?\n/)) {
      const hm = line.match(/^##\s+(.+)$/);
      if (hm) {
        const h = hm[1].replace(/\*\*/g, '').replace(/`/g, '').trim();
        if (h) headings.push(h.slice(0, 96));
        if (headings.length >= 16) break;
      }
    }
    const roles = [...(skillRoles.get(id) || [])].sort();
    const desc = cleanInlineText(fm.description || '', 360);
    const m = meta || {};
    const scope = source === 'harness' ? 'externalHarness' : source;
    return {
      id,
      name: fm.name || id,
      source,
      scope,
      population: scope,
      sourceLabel: SOURCE_LABELS[source] || source,
      path: m.displayPath || relFromRoot(projectRoot, skFile),
      description: desc,
      rolesCount: roles.length,
      roles,
      consumers: computeSkillConsumers(source, roles),
      mirrors: Array.isArray(m.mirrors) ? m.mirrors.slice() : [],
      protected: source === 'core' ? isProtectedCore(id) : false,
      readOnly: Boolean(m.readOnly),
      adapterOnly: Boolean(m.adapterOnly),
      harnessOrigin: m.harnessOrigin || null,
      overrides: [],
      shadowedBy: null,
      headings,
      excerpt: cleanSkillExcerpt(body, 900),
    };
  };

  const coreById = new Map();
  const projectById = new Map();
  const harnessById = new Map();

  // Layer 1: Core skills (.forma/skills/*/SKILL.md)
  const coreDir = path.join(projectRoot, '.forma', 'skills');
  for (const d of listDirSafe(coreDir).sort()) {
    const skFile = path.join(coreDir, d, 'SKILL.md');
    if (!statSafe(skFile)) continue;
    const entry = parseSkillEntry(d, skFile, 'core', { readOnly: false, adapterOnly: false });
    if (entry) coreById.set(d, entry);
  }

  // Layer 2: Project skills (project/skills/ + fallbacks project/extensions/custom/skills/ & project/extensions/{custom,template}/*/skills/)
  const projSkillRoots = [
    path.join(projectRoot, 'project', 'skills'),
    path.join(projectRoot, 'project', 'extensions', 'custom', 'skills'),
  ];
  for (const layer of ['custom', 'template']) {
    const layerDir = path.join(projectRoot, 'project', 'extensions', layer);
    for (const eng of listDirSafe(layerDir).sort()) {
      if (eng === 'skills') continue;
      projSkillRoots.push(path.join(layerDir, eng, 'skills'));
    }
  }
  for (const rootDir of projSkillRoots) {
    for (const d of listDirSafe(rootDir).sort()) {
      if (projectById.has(d)) continue;
      const skFile = path.join(rootDir, d, 'SKILL.md');
      if (!statSafe(skFile)) continue;
      const entry = parseSkillEntry(d, skFile, 'project', { readOnly: false, adapterOnly: false });
      if (entry) projectById.set(d, entry);
    }
  }

  // Local adapter mirrors (.claude/skills/, .qoder/skills/, .agents/skills/, etc.)
  const adapterSkillDirs = [];
  const seenAdapterDir = new Set();
  const addAdapterDir = (engId, relDir) => {
    const norm = String(relDir || '').replace(/\\/g, '/').replace(/\/+$/, '');
    if (!norm || seenAdapterDir.has(norm)) return;
    seenAdapterDir.add(norm);
    adapterSkillDirs.push([engId, norm]);
  };
  for (const a of adapters || []) {
    const src = engines.sourcesOf(a);
    const id = engines.idOf(a);
    if (src.skillsDir) addAdapterDir(id, src.skillsDir);
    if (a.skillsDir) addAdapterDir(id, a.skillsDir);
  }
  for (const z of zones) {
    addAdapterDir(z.id, z.dir + '/skills');
  }
  for (const [engId, relDir] of adapterSkillDirs) {
    const absDir = path.join(projectRoot, relDir);
    for (const d of listDirSafe(absDir).sort()) {
      const skFile = path.join(absDir, d, 'SKILL.md');
      if (!statSafe(skFile)) continue;
      const coreHit = coreById.get(d);
      const projHit = projectById.get(d);
      if (coreHit || projHit) {
        if (coreHit && !coreHit.mirrors.includes(engId)) coreHit.mirrors.push(engId);
        if (projHit && !projHit.mirrors.includes(engId)) projHit.mirrors.push(engId);
      } else {
        // Orphan skill existing only in a local adapter dir (NOT global harness)
        const entry = parseSkillEntry(d, skFile, 'project', {
          readOnly: false,
          adapterOnly: true,
          mirrors: [engId],
        });
        if (entry) projectById.set(d, entry);
      }
    }
  }

  // Layer 3: Global harness skills (read-only scan, ~/ masked)
  const globalHarnessDirs = resolveGlobalHarnessDirs(opts);
  for (const { absDir, origin } of globalHarnessDirs) {
    if (!statSafe(absDir)) continue;
    for (const d of listDirSafe(absDir).sort()) {
      if (harnessById.has(d)) continue;
      const skFile = path.join(absDir, d, 'SKILL.md');
      if (!statSafe(skFile)) continue;
      const displayPath = origin + '/' + d + '/SKILL.md';
      const entry = parseSkillEntry(d, skFile, 'harness', {
        readOnly: true,
        adapterOnly: false,
        harnessOrigin: origin,
        displayPath,
      });
      if (entry) harnessById.set(d, entry);
    }
  }

  // 3. Resolve cross-layer collisions (precedence: project > core > harness)
  const allIds = new Set([...coreById.keys(), ...projectById.keys(), ...harnessById.keys()]);
  for (const id of allIds) {
    const p = projectById.get(id) || null;
    const c = coreById.get(id) || null;
    const h = harnessById.get(id) || null;
    if (p && c) {
      if (!p.overrides.includes('core')) p.overrides.push('core');
      c.shadowedBy = 'project';
    }
    if (p && h) {
      if (!p.overrides.includes('harness')) p.overrides.push('harness');
      h.shadowedBy = 'project';
    } else if (c && h) {
      if (!c.overrides.includes('harness')) c.overrides.push('harness');
      h.shadowedBy = 'core';
    }
    if (p && c && h) {
      if (!c.overrides.includes('harness')) c.overrides.push('harness');
    }
  }

  const order = { core: 0, project: 1, harness: 2 };
  const out = [...coreById.values(), ...projectById.values(), ...harnessById.values()];
  for (const s of out) {
    s.mirrors.sort();
    s.overrides.sort();
  }
  out.sort((a, b) =>
    ((order[a.source] ?? 9) - (order[b.source] ?? 9))
    || ((a.shadowedBy ? 1 : 0) - (b.shadowedBy ? 1 : 0))
    || (b.rolesCount - a.rolesCount)
    || a.id.localeCompare(b.id)
  );
  return out;
}

function buildSkillsSummary(skills) {
  const list = Array.isArray(skills) ? skills : [];
  let core = 0;
  let project = 0;
  let externalHarness = 0;
  for (const s of list) {
    if (!s) continue;
    const pop = s.population || s.scope || (s.source === 'harness' ? 'externalHarness' : s.source);
    if (pop === 'core') core++;
    else if (pop === 'project') project++;
    else if (pop === 'externalHarness') externalHarness++;
  }
  return {
    core,
    project,
    repoTotal: core + project,
    externalHarness,
    total: list.length,
  };
}

function buildSkillsPolicy(projectRoot, skills) {
  const cfg = loadSkillsCatalogConfig(projectRoot);
  const list = Array.isArray(skills) ? skills : [];
  const coreList = list.filter((s) => s && s.source === 'core');
  const projList = list.filter((s) => s && s.source === 'project');
  const harList = list.filter((s) => s && s.source === 'harness');

  const coreOverriddenCount = coreList.filter((s) => Boolean(s.shadowedBy)).length;
  const harOverriddenCount = harList.filter((s) => Boolean(s.shadowedBy)).length;
  const totalOverridden = coreOverriddenCount + harOverriddenCount;
  const harOrigins = [...new Set(harList.map((s) => s.harnessOrigin).filter(Boolean))].sort();

  return {
    precedence: cfg.precedence,
    shadowingPolicy: cfg.shadowingPolicy,
    protectedCorePrefixes: cfg.protectedCorePrefixes,
    totalCount: list.length,
    overriddenCount: totalOverridden,
    collisionsCount: totalOverridden,
    layers: {
      core: {
        path: '.forma/skills',
        count: coreList.length,
        protectedCount: coreList.filter((s) => Boolean(s.protected)).length,
        overridesCount: coreList.filter((s) => Array.isArray(s.overrides) && s.overrides.length > 0).length,
        overriddenCount: coreOverriddenCount,
      },
      project: {
        path: 'project/skills',
        count: projList.length,
        adapterOnlyCount: projList.filter((s) => Boolean(s.adapterOnly)).length,
        overridesCount: projList.filter((s) => Array.isArray(s.overrides) && s.overrides.length > 0).length,
        overriddenCount: 0,
      },
      harness: {
        path: '~/.agents/skills',
        readOnly: true,
        count: harList.length,
        overriddenCount: harOverriddenCount,
        origins: harOrigins,
      },
    },
  };
}

function readMcpSourcesSafe(projectRoot, adapters) {
  const sources = [];
  const seenFiles = new Set();
  const extractServerNames = (doc) => {
    if (!doc || typeof doc !== 'object') return [];
    const bag = doc.mcpServers || doc.mcp || doc.servers || null;
    if (!bag || typeof bag !== 'object' || Array.isArray(bag)) return [];
    return Object.keys(bag).filter((k) => typeof k === 'string' && k.trim()).sort();
  };
  const addFile = (filePath, label) => {
    if (!filePath) return;
    const norm = path.resolve(filePath);
    if (seenFiles.has(norm)) return;
    seenFiles.add(norm);
    if (!statSafe(norm)) return;
    const doc = readJson(norm, null);
    const servers = extractServerNames(doc);
    if (servers.length) {
      sources.push({ label: label || relFromRoot(projectRoot, norm), servers });
    }
  };

  for (const a of adapters || []) {
    if (typeof a.mcpConfigs === 'function') {
      let list = [];
      try { list = a.mcpConfigs(projectRoot) || []; } catch { list = []; }
      for (const item of list) {
        if (!item || !item.file) continue;
        addFile(item.file, item.rel || path.basename(item.file));
      }
    }
    const src = engines.sourcesOf(a);
    for (const rel of src.mcpConfigs || []) {
      addFile(engines.resolveRel(projectRoot, rel), rel);
    }
  }
  addFile(path.join(projectRoot, '.mcp.json'), '.mcp.json');
  return sources;
}

function buildConnectorsCatalog(projectRoot, adapters, modelsCfg, envKeysMap) {
  const connectors = [];
  const seenIds = new Set();
  const pushConn = (c) => {
    if (!c || !c.id || seenIds.has(c.id)) return;
    seenIds.add(c.id);
    connectors.push(c);
  };

  // 1. MCP servers (names and config labels ONLY; zero commands, args, headers, tokens)
  const mcpSources = readMcpSourcesSafe(projectRoot, adapters);
  for (const src of mcpSources) {
    for (const sName of src.servers) {
      pushConn({
        id: 'mcp-' + sName.toLowerCase().replace(/[^a-z0-9_-]+/g, '-'),
        name: sName,
        kind: 'mcp',
        status: 'active',
        protocol: 'MCP',
        description: 'MCP server configured in ' + src.label + '.',
        envKeys: [],
        howToConnect: 'Configured in ' + src.label + '.',
        usedBy: ['Kit', 'Run'],
        path: src.label,
      });
    }
  }

  // 2. API bridges from project/config/models.json (env var NAMES + boolean set ONLY)
  const engineStatusById = new Map(((modelsCfg && modelsCfg.engines) || []).map((e) => [e.id, e.status || 'configured']));
  const apiProviders = (modelsCfg && modelsCfg.api_providers) || {};
  for (const [id, p] of Object.entries(apiProviders)) {
    if (!p || typeof p !== 'object') continue;
    const envName = p.env_key ? String(p.env_key).trim() : '';
    const isSet = envName
      ? (envKeysMap.has(envName) ? Boolean(envKeysMap.get(envName)) : Boolean(process.env[envName]))
      : false;
    const host = p.hostname ? String(p.hostname) + (p.port ? ':' + p.port : '') + (p.path || '') : '';
    const status = engineStatusById.get(id) || (isSet ? 'active' : 'configured');
    const prefixes = Array.isArray(p.prefixes) ? p.prefixes : [];
    const descParts = [];
    if (host) descParts.push('Endpoint: ' + host);
    if (p.default_model) descParts.push('default: ' + p.default_model);
    if (prefixes.length) descParts.push('prefixes: ' + prefixes.join(', '));
    pushConn({
      id: 'api-' + id,
      name: p.title || (id + ' API'),
      kind: 'api',
      status,
      protocol: String(p.protocol || 'http'),
      description: descParts.join(' \u00b7 ') || 'API bridge from project/config/models.json.',
      envKeys: envName ? [{ name: envName, set: isSet }] : [],
      howToConnect: envName
        ? ('Set ' + envName + ' in .env (Prohibition 15) and invoke via external-model-bridge.cjs.')
        : 'Configured in project/config/models.json.',
      usedBy: ['Broker', 'Kit', 'Run'],
      path: 'project/config/models.json',
    });
  }

  // 3. Plugins discovered dynamically from engine adapter zones
  const zones = discoverEngineZones(projectRoot, adapters);
  const pluginManifests = [];
  const seenManifest = new Set();
  const addPluginManifest = (engId, relPath, protocol) => {
    const norm = String(relPath || '').replace(/\\/g, '/');
    if (!norm || seenManifest.has(norm)) return;
    const abs = path.join(projectRoot, norm);
    if (!statSafe(abs)) return;
    seenManifest.add(norm);
    pluginManifests.push({ engId, relPath: norm, abs, protocol });
  };

  for (const a of adapters || []) {
    const engId = engines.idOf(a);
    const src = engines.sourcesOf(a);
    if (src.packageManifest) {
      addPluginManifest(engId, src.packageManifest, engId + ' plugin');
    }
  }
  for (const z of zones) {
    const pluginsDir = path.join(projectRoot, z.dir, 'plugins');
    for (const ent of listDirSafe(pluginsDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const subRel = z.dir + '/plugins/' + ent.name;
      if (ent.isFile() && /\.(mjs|cjs|js)$/i.test(ent.name)) {
        addPluginManifest(z.id, subRel, z.id + ' ESM/CJS plugin');
      } else if (ent.isDirectory()) {
        const candidates = [
          subRel + '/plugin.json',
          subRel + '/package.json',
          subRel + '/config.json',
          subRel + '/.' + z.id + '-plugin/plugin.json',
        ];
        for (const cand of candidates) {
          if (statSafe(path.join(projectRoot, cand))) {
            addPluginManifest(z.id, cand, z.id + ' plugin');
            break;
          }
        }
      }
    }
  }

  for (const pm of pluginManifests) {
    const baseName = path.basename(path.dirname(pm.relPath)) + ' (' + pm.engId + ')';
    let name = baseName;
    let desc = '';
    if (pm.relPath.endsWith('.json')) {
      const j = readJson(pm.abs, {});
      name = (j && (j.displayName || j.name))
        ? (j.displayName || j.name) + (j.version ? ' v' + j.version : '')
        : baseName;
      desc = cleanInlineText((j && j.description) || baseName, 220);
    } else {
      const hdr = extractCommentHeader(readIfExists(pm.abs, ''));
      name = path.basename(pm.relPath, path.extname(pm.relPath)) + ' (' + pm.engId + ')';
      desc = hdr.description || baseName;
    }
    pushConn({
      id: 'plugin-' + pm.engId + '-' + pm.relPath.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase(),
      name,
      kind: 'plugin',
      status: 'active',
      protocol: pm.protocol,
      description: desc,
      envKeys: [],
      howToConnect: 'Loaded from ' + pm.relPath + '.',
      usedBy: ['Intent', 'Kit', 'Run', 'Core'],
      path: pm.relPath,
    });
  }

  return { connectors, mcpSources };
}

function buildScriptsAndHooks(projectRoot, adapters) {
  const zones = discoverEngineZones(projectRoot, adapters);
  const wiredByPath = new Map();
  const wiredByEngine = new Map();

  const addWired = (engine, event, matcher, command, relHint) => {
    const trig = matcher && matcher !== '*' ? (event + ' (' + matcher + ')') : event;
    const normCmd = String(command || '').replace(/\$\{[A-Z0-9_]+\}\//g, '').trim();
    const entry = {
      engine,
      event,
      matcher: matcher || '*',
      trigger: trig,
      command: cleanInlineText(normCmd, 140),
    };
    if (!wiredByEngine.has(engine)) wiredByEngine.set(engine, []);
    wiredByEngine.get(engine).push(entry);

    const matchedPath = relHint
      || (normCmd.match(/(\.[a-z0-9_-]+\/[^\s'"]+\.(?:cjs|mjs|js|sh))/i) || [])[1]
      || null;
    if (matchedPath) {
      const key = matchedPath.replace(/\\/g, '/');
      if (!wiredByPath.has(key)) wiredByPath.set(key, []);
      wiredByPath.get(key).push(entry);
    }
  };

  // 1. Discover wired hooks from engine zone configs dynamically
  for (const z of zones) {
    const settingsDoc = readJson(path.join(projectRoot, z.dir, 'settings.json'), null);
    if (settingsDoc && settingsDoc.hooks && typeof settingsDoc.hooks === 'object') {
      for (const [ev, list] of Object.entries(settingsDoc.hooks)) {
        for (const grp of Array.isArray(list) ? list : []) {
          const matcher = (grp && grp.matcher) || '*';
          for (const h of Array.isArray(grp && grp.hooks) ? grp.hooks : []) {
            addWired(z.id, ev, matcher, (h && h.command) || '', null);
          }
        }
      }
    }

    const hooksDoc = readJson(path.join(projectRoot, z.dir, 'hooks.json'), null);
    if (hooksDoc && typeof hooksDoc === 'object') {
      for (const cfg of Object.values(hooksDoc)) {
        if (!cfg || !cfg.enabled) continue;
        for (const ev of ['PreToolUse', 'PostToolUse', 'PreInvocation', 'PostInvocation']) {
          for (const entry of Array.isArray(cfg[ev]) ? cfg[ev] : []) {
            const list = Array.isArray(entry.hooks) ? entry.hooks : (entry.command ? [entry] : []);
            for (const h of list) {
              const rawCmd = String((h && h.command) || '').replace(/^node\s+hooks\//, 'node ' + z.dir + '/hooks/');
              addWired(z.id, ev, entry.matcher || '*', rawCmd, null);
            }
          }
        }
      }
    }

    const cfgDoc = readJson(path.join(projectRoot, z.dir, 'config.json'), null);
    const eventsObj = cfgDoc && cfgDoc.hooks && cfgDoc.hooks.events;
    if (eventsObj && typeof eventsObj === 'object') {
      for (const [ev, list] of Object.entries(eventsObj)) {
        for (const grp of Array.isArray(list) ? list : []) {
          const matcher = (grp && grp.matcher) || '*';
          for (const h of Array.isArray(grp && grp.hooks) ? grp.hooks : []) {
            const cmd = [h && h.command, ...(Array.isArray(h && h.args) ? h.args : [])].filter(Boolean).join(' ');
            if (!cmd || cmd.includes('-e ')) continue;
            addWired(z.id, ev, matcher, cmd, null);
          }
        }
      }
    }
  }

  // 2. Scan CLI scripts (.forma/scripts/, .forma/board/, .forma/verify/)
  const scripts = [];
  const classifyScriptKind = (relDir, fileName) => {
    const low = fileName.toLowerCase();
    if (/sync|auto-graphs|migrate-keys/.test(low)) return 'sync';
    if (relDir === '.forma/board' || /^(?:board-|card-|cycle-|core-|backlog|new-card|setup-card|slice-batch|check-board|check-ready|run-in-card)/.test(low)) {
      return 'board';
    }
    return 'protocol';
  };
  const isTestScript = (fileName) => /\.(?:test|spec)\.(?:cjs|mjs|js)$/i.test(fileName);
  const scanScriptDir = (relDir) => {
    const absDir = path.join(projectRoot, relDir);
    for (const f of listDirSafe(absDir).sort()) {
      if (!/\.(cjs|mjs|js|sh)$/i.test(f)) continue;
      if (isTestScript(f)) continue;
      const abs = path.join(absDir, f);
      const st = statSafe(abs);
      if (!st || !st.isFile()) continue;
      const txt = readIfExists(abs, '');
      const hdr = extractCommentHeader(txt);
      const relPath = relDir + '/' + f;
      const isShell = f.endsWith('.sh');
      const baseId = path.basename(f, path.extname(f));
      const folderTag = path.basename(relDir);
      scripts.push({
        id: folderTag + '-' + baseId,
        name: f,
        kind: classifyScriptKind(relDir, f),
        trigger: 'CLI',
        command: (isShell ? 'sh ' : 'node ') + relPath,
        path: relPath,
        description: hdr.description || ('Script ' + relPath + '.'),
        flags: extractCliFlags(txt),
        preview: hdr.preview,
        sizeKb: Math.max(1, Math.round(st.size / 1024)),
      });
    }
  };
  scanScriptDir('.forma/scripts');
  scanScriptDir('.forma/board');
  scanScriptDir('.forma/verify');

  const countWorkingScriptsInDir = (relDir, options) => {
    const o = options && typeof options === 'object' ? options : {};
    const absDir = path.join(projectRoot, relDir);
    let count = 0;
    const walk = (dir, recursive) => {
      for (const e of listDirSafe(dir, { withFileTypes: true })) {
        const abs = path.join(dir, e.name);
        if (e.isDirectory()) {
          if (recursive) walk(abs, true);
          continue;
        }
        if (!e.isFile()) continue;
        const extOk = o.cjsOnly ? /\.cjs$/i.test(e.name) : /\.(cjs|mjs|js|sh)$/i.test(e.name);
        if (!extOk) continue;
        if (isTestScript(e.name)) continue;
        count++;
      }
    };
    walk(absDir, Boolean(o.recursive));
    return count;
  };
  const coreScripts = countWorkingScriptsInDir('.forma/scripts');
  const boardScripts = countWorkingScriptsInDir('.forma/board');
  const boardChecks = countWorkingScriptsInDir('.forma/board/checks', { cjsOnly: true, recursive: true });
  const verifyScripts = countWorkingScriptsInDir('.forma/verify');
  const scriptsSummary = {
    coreScripts,
    boardScripts,
    boardChecks,
    verifyScripts,
    totalWorking: coreScripts + boardScripts + boardChecks + verifyScripts,
  };

  // 3. Scan hooks in discovered engine zones + wired hook paths
  const hooks = [];
  const seenHookPaths = new Set();
  const inferTriggerFromComment = (rawComment, fileName) => {
    const m = String(rawComment || '').match(/\b(PreToolUse|PostToolUse|SessionStart|SessionEnd|UserPromptSubmit|SubagentStop|PreInvocation|PostInvocation|Stop)(?:\s*\(([^)]+)\)|\s*\/\s*([A-Za-z|_-]+))?/);
    if (m) {
      const target = (m[2] || m[3] || '').trim();
      return target ? (m[1] + ' (' + target + ')') : m[1];
    }
    if (/unlock-delete/i.test(fileName)) return 'UserPromptSubmit';
    if (/names-context/i.test(fileName)) return 'PreInvocation / UserPromptSubmit';
    if (/stop-names/i.test(fileName)) return 'Stop / PostInvocation';
    if (/guard-/i.test(fileName)) return 'PreToolUse';
    return 'Delegate / Hook';
  };

  for (const z of zones) {
    const relDir = z.dir + '/hooks';
    const absDir = path.join(projectRoot, relDir);
    for (const f of listDirSafe(absDir).sort()) {
      if (!/\.(cjs|mjs|js|sh)$/i.test(f)) continue;
      if (/\.test\.cjs$/i.test(f)) continue;
      const abs = path.join(absDir, f);
      const st = statSafe(abs);
      if (!st || !st.isFile()) continue;
      const txt = readIfExists(abs, '');
      const hdr = extractCommentHeader(txt);
      const relPath = relDir + '/' + f;
      seenHookPaths.add(relPath);
      const wiredList = wiredByPath.get(relPath) || [];
      const trigger = wiredList.length
        ? [...new Set(wiredList.map((w) => w.trigger))].slice(0, 3).join('; ')
        : inferTriggerFromComment(hdr.rawComment, f);
      const command = wiredList.length
        ? wiredList[0].command
        : ((f.endsWith('.sh') ? 'sh ' : 'node ') + relPath);
      hooks.push({
        id: z.id + '-' + path.basename(f, path.extname(f)),
        name: f,
        kind: 'hook',
        engine: z.id,
        trigger,
        command,
        path: relPath,
        description: hdr.description || ('Hook ' + z.id + ': ' + f + '.'),
        flags: extractCliFlags(txt),
        preview: hdr.preview,
        wired: wiredList.length > 0,
      });
    }
  }

  for (const [relPath, wList] of wiredByPath.entries()) {
    if (seenHookPaths.has(relPath)) continue;
    const abs = path.join(projectRoot, relPath);
    const exists = Boolean(statSafe(abs));
    const txt = exists ? readIfExists(abs, '') : '';
    const hdr = exists ? extractCommentHeader(txt) : { description: '', preview: '' };
    const eng = wList[0] ? wList[0].engine : 'protocol';
    hooks.push({
      id: 'wired-' + eng + '-' + path.basename(relPath, path.extname(relPath)),
      name: path.basename(relPath),
      kind: 'hook',
      engine: eng,
      trigger: [...new Set(wList.map((w) => w.trigger))].slice(0, 3).join('; '),
      command: wList[0].command,
      path: relPath,
      description: hdr.description || ('Wired hook for ' + eng + '.'),
      flags: exists ? extractCliFlags(txt) : [],
      preview: hdr.preview,
      wired: true,
    });
  }

  const wiredHooksSummary = [...wiredByEngine.entries()].map(([engine, items]) => ({
    engine,
    count: items.length,
    events: [...new Set(items.map((it) => it.event))],
    items: items.slice(0, 20).map((it) => ({
      event: it.event,
      matcher: it.matcher,
      command: it.command,
    })),
  }));

  return { scripts, scriptsSummary, hooks, wiredHooksSummary };
}

function parseLawFromRepo(projectRoot, adapters, wiredHooksSummary) {
  const agentsMd = readIfExists(path.join(projectRoot, 'AGENTS.md'), '');

  // 1. Parse ## N. Title sections
  const sections = [];
  const secParts = agentsMd.split(/^##\s+/m);
  for (let i = 1; i < secParts.length; i++) {
    const chunk = secParts[i];
    const nl = chunk.indexOf('\n');
    const title = (nl >= 0 ? chunk.slice(0, nl) : chunk).trim();
    const body = (nl >= 0 ? chunk.slice(nl + 1) : '').trim();
    const idM = title.match(/^(\d+)\./);
    sections.push({
      id: idM ? ('s' + idM[1]) : ('s' + i),
      title,
      summary: cleanInlineText(body.replace(/\*\*/g, '').replace(/`/g, '').replace(/\|/g, ' '), 240),
    });
  }

  // 2. Parse 5 Wu-Xing pairs table from §1
  const pairs = [];
  for (const line of agentsMd.split(/\r?\n/)) {
    if (!line.startsWith('|')) continue;
    const cells = line.split('|').slice(1, -1).map((c) => c.trim());
    if (cells.length < 4) continue;
    const node = cells[0].replace(/`/g, '').trim();
    if (['Intent', 'Spec', 'Kit', 'Run', 'Core'].includes(node)) {
      pairs.push({
        node,
        judges: cells[1],
        decides: cells[2],
        collapses: cells[3],
      });
    }
  }

  // 3. Parse 5 Minimal Core invariants from §1
  const invariants = [];
  const invLineM = agentsMd.match(/\*\*Minimal Core[^*]*\*\*[^\n]*/i);
  if (invLineM) {
    const invRe = /\((\d+)\)\s*([^;()]+(?:\([^)]*\)[^;()]*)?)/g;
    let m;
    while ((m = invRe.exec(invLineM[0])) !== null) {
      invariants.push({ n: Number(m[1]), text: cleanInlineText(m[2].replace(/\.$/, ''), 220) });
    }
  }

  // 4. Parse 20 numbered prohibitions from §5
  const prohibitions = [];
  const p5Idx = agentsMd.search(/^##\s+5\./m);
  if (p5Idx >= 0) {
    const after5 = agentsMd.slice(p5Idx);
    const nextSec = after5.slice(5).search(/^##\s+\d+\./m);
    const sec5 = nextSec >= 0 ? after5.slice(0, nextSec + 5) : after5;
    for (const line of sec5.split(/\r?\n/)) {
      const pm = line.match(/^(\d+)\.\s+(.+)$/);
      if (pm) {
        prohibitions.push({ n: Number(pm[1]), text: cleanInlineText(pm[2], 220) });
      }
    }
  }

  // 5. Parse nodeLaws & onDemandDocs from canonical agents-canon (with fallbacks)
  const nodeLaws = [];
  const canonRoles = resolveCanonicalRolesDir(projectRoot, adapters);
  for (const f of listDirSafe(canonRoles.absDir).sort()) {
    if (!f.endsWith('.md')) continue;
    const abs = path.join(canonRoles.absDir, f);
    if (!statSafe(abs) || !statSafe(abs).isFile()) continue;
    const txt = readIfExists(abs, '');
    const { fm } = parseYamlFrontmatter(txt);
    const name = fm.name || path.basename(f, '.md');
    const rawSkills = fm.skills || fm.uses;
    const skills = rawSkills ? String(rawSkills).split(/,\s*/).filter(Boolean) : [];
    const tools = fm.tools ? String(fm.tools).split(/,\s*/).filter(Boolean) : [];
    nodeLaws.push({
      kind: ['intent', 'spec', 'kit', 'run', 'core'].includes(name.toLowerCase()) ? 'node' : 'helper',
      name,
      file: canonRoles.relDir + '/' + f,
      model: fm.model || 'unknown',
      tier: fm.tier || 'unknown',
      effort: fm.effort || 'unknown',
      skills,
      toolsCount: tools.length,
    });
  }

  const onDemandDocs = [];
  const onDemandInfo = resolveCanonicalOnDemandDir(projectRoot, adapters, canonRoles);
  for (const f of listDirSafe(onDemandInfo.absDir).sort()) {
    if (!f.endsWith('.md')) continue;
    const txt = readIfExists(path.join(onDemandInfo.absDir, f), '');
    const h1 = (txt.match(/^#\s+(.+)$/m) || [])[1] || path.basename(f, '.md');
    onDemandDocs.push({
      name: path.basename(f, '.md'),
      file: onDemandInfo.relDir + '/' + f,
      owner: path.basename(f, '.md').split('-')[0] || 'protocol',
      title: cleanInlineText(h1, 120),
    });
  }

  // 6. Board checks (.forma/board/checks/*.cjs) and hard guards (.forma/rules/guard-*.cjs)
  const boardChecks = [];
  const checksDir = path.join(projectRoot, '.forma', 'board', 'checks');
  for (const f of listDirSafe(checksDir).sort()) {
    if (!f.endsWith('.cjs')) continue;
    const txt = readIfExists(path.join(checksDir, f), '');
    const hdr = extractCommentHeader(txt);
    boardChecks.push({
      id: path.basename(f, '.cjs'),
      file: '.forma/board/checks/' + f,
      summary: cleanInlineText(hdr.description || f, 180),
    });
  }

  const hardGuards = [];
  const rulesDir = path.join(projectRoot, '.forma', 'rules');
  for (const f of listDirSafe(rulesDir).sort()) {
    if (!/^guard-.*\.(?:cjs|mjs|js)$/i.test(f) || /\.test\.cjs$/i.test(f)) continue;
    const txt = readIfExists(path.join(rulesDir, f), '');
    const hdr = extractCommentHeader(txt);
    hardGuards.push({
      file: '.forma/rules/' + f,
      summary: cleanInlineText(hdr.description || f, 180),
    });
  }

  // 7. Project rules (project/config/RULES.md)
  const projectRules = [];
  const rulesMd = readIfExists(projectFile(projectRoot, 'RULES.md'), '');
  if (rulesMd) {
    let cur = null;
    for (const line of rulesMd.split(/\r?\n/)) {
      const hm = line.match(/^##\s+(.+)$/);
      if (hm) {
        if (cur) projectRules.push(cur);
        cur = { title: cleanInlineText(hm[1], 100), items: [] };
        continue;
      }
      if (cur && /^\s*[-*]\s+/.test(line) && cur.items.length < 12) {
        cur.items.push(cleanInlineText(line.replace(/^\s*[-*]\s+/, ''), 200));
      }
    }
    if (cur) projectRules.push(cur);
  }

  // 8. Engine rules files declared by adapters
  const engineRules = [];
  for (const a of adapters || []) {
    if (!a.engineRulesFile) continue;
    const txt = readIfExists(path.join(projectRoot, a.engineRulesFile), '');
    if (!txt) continue;
    const h1 = (txt.match(/^#\s+(.+)$/m) || [])[1] || a.engineRulesFile;
    engineRules.push({ file: a.engineRulesFile, title: cleanInlineText(h1, 100) });
  }

  return {
    sections,
    pairs,
    invariants,
    prohibitions,
    nodeLaws,
    onDemandDocs,
    boardChecks,
    hardGuards,
    wiredHooks: wiredHooksSummary,
    projectRules,
    engineRules,
  };
}

function buildContoursModel(boardsCfg, cards) {
  const boards = Array.isArray(boardsCfg && boardsCfg.boards) ? boardsCfg.boards : [];
  const items = boards
    .map((b) => {
      const matching = (cards || []).filter((c) => c && c.epicNum === b.number);
      const done = matching.filter((c) => c.isDone).length;
      const stageChain = Array.isArray(b.stage_chain) ? b.stage_chain : [];
      const laneClass = b.lane_class || laneClassOf(b.number, b);
      const contourClass = contourClassOf(b.number);
      return {
        code: contourIdOf(b.number),
        key: contourIdOf(b.number),
        epicNum: b.number,
        name: b.code,
        owner: b.owner,
        class: b.class || 'node',
        laneClass,
        contourClass,
        label: contourLabelOf(b.number, b),
        desc: cleanInlineText(b.mono_function || '', 200),
        monoFunction: b.mono_function || '',
        stageChain,
        chain: stageChain.join(' -> '),
        approvalMode: b.approval_mode || 'core_only',
        exitGate: b.exit_gate || '',
        triggers: Array.isArray(b.triggers) ? b.triggers : [],
        cards: matching.length,
        done,
        active: matching.length - done,
        pct: matching.length ? Math.round((done / matching.length) * 100) : 0,
      };
    })
    .sort((a, b) => a.epicNum - b.epicNum);

  const production = items.filter((it) => it.laneClass === 'production');
  const gateways = items.filter((it) => it.laneClass === 'gateway');
  const workshops = items.filter((it) => it.laneClass === 'workshop');

  const classes = CONTOUR_CLASS_ORDER.map((clsId) => {
    const meta = CONTOUR_CLASSES[clsId];
    const clsItems = items.filter((it) => it.contourClass === clsId);
    const totalCards = clsItems.reduce((s, it) => s + it.cards, 0);
    const doneCards = clsItems.reduce((s, it) => s + it.done, 0);
    return {
      id: clsId,
      contourClass: clsId,
      laneClass: meta.laneClass,
      label: meta.label,
      epics: meta.epics,
      owners: meta.owners,
      contoursCount: clsItems.length,
      cards: totalCards,
      done: doneCards,
      active: totalCards - doneCards,
      pct: totalCards ? Math.round((doneCards / totalCards) * 100) : 0,
    };
  });

  const contours = {
    contractVersion: (boardsCfg && boardsCfg.contract_version) || '2.0',
    stageModel: (boardsCfg && boardsCfg.stage_model) || 'stage:executor',
    total: items.length,
    counts: {
      production: production.length,
      gateways: gateways.length,
      workshops: workshops.length,
    },
    groups: {
      production,
      gateways,
      workshops,
    },
    classes,
    items,
    vectors: Array.isArray(boardsCfg && boardsCfg.vectors) ? boardsCfg.vectors : [],
  };

  return {
    contours,
    routesCatalog: items,
    overlays: [],
  };
}

function buildModelsSummarySafe(projectRoot, adapters, modelsCfg, envKeysMap) {
  const brokerHealth = modelsMod.readBrokerHealth(projectRoot);
  if (!modelsCfg || typeof modelsCfg !== 'object' || !Array.isArray(modelsCfg.models)) {
    return {
      present: false,
      updated: null,
      apiProviders: [],
      harnesses: [],
      models: [],
      brokerHealth,
    };
  }

  const enginesById = {};
  for (const e of Array.isArray(modelsCfg.engines) ? modelsCfg.engines : []) {
    if (e && e.id) enginesById[e.id] = e;
  }
  const apiProvidersMap = modelsCfg.api_providers && typeof modelsCfg.api_providers === 'object'
    ? modelsCfg.api_providers
    : {};

  const dormantSet = new Set();
  const enginesJson = readJson(path.join(projectRoot, '.forma', 'engines.json'), null);
  for (const e of Array.isArray(enginesJson && enginesJson.engines) ? enginesJson.engines : []) {
    if (e && e.dormant) dormantSet.add(e.id);
  }

  const models = [];
  for (const row of modelsCfg.models) {
    if (!row || !row.address) continue;
    const eng = enginesById[row.engine] || {};
    const engineStatus = eng.status || 'unknown';
    const api = apiProvidersMap[row.engine] || null;
    const envKey = api ? api.env_key : null;
    const envReady = envKey
      ? (envKeysMap.has(envKey) ? Boolean(envKeysMap.get(envKey)) : Boolean(process.env[envKey]))
      : null;
    const transport = row.transport || (api ? 'bridge' : 'harness');
    const ready = row.status === 'available'
      && engineStatus === 'active'
      && (transport !== 'bridge' || envReady === true);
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
      rates: (row.rates && typeof row.rates === 'object') ? row.rates : null,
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

  const apiProviders = Object.entries(apiProvidersMap).map(([id, p]) => {
    const envKey = p && p.env_key ? String(p.env_key).trim() : null;
    const envReady = envKey
      ? (envKeysMap.has(envKey) ? Boolean(envKeysMap.get(envKey)) : Boolean(process.env[envKey]))
      : false;
    return {
      id: (p && p.id) || id,
      title: (p && p.title) || id,
      hostname: (p && p.hostname) || null,
      envKey,
      envReady,
      defaultModel: (p && p.default_model) || null,
    };
  });

  const rbEngines = (modelsCfg.role_bindings && modelsCfg.role_bindings.engines) || {};
  const harnessPresetsMap = modelsCfg.harness_presets && typeof modelsCfg.harness_presets === 'object'
    ? modelsCfg.harness_presets
    : {};

  const harnesses = (adapters || []).map((a) => {
    const id = engines.idOf(a);
    const dirSlug = a.dir ? String(a.dir).replace(/^\./, '') : id;
    const candidateKeys = [...new Set([id, dirSlug, a.engine, a.spendTag].filter(Boolean))];
    const engRec = candidateKeys.map((k) => enginesById[k]).find(Boolean) || {};
    const owned = models.filter((m) => candidateKeys.includes(m.engine));
    const rb = candidateKeys.map((k) => rbEngines[k]).find(Boolean) || null;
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

  return {
    present: true,
    updated: modelsCfg.registry && modelsCfg.registry.updated ? modelsCfg.registry.updated : null,
    apiProviders,
    harnesses,
    models,
    brokerHealth,
  };
}

function parseModelParts(rawModel) {
  const model = String(rawModel || '').trim();
  if (!model) return { model: '', shortModel: '', effort: '' };
  let effort = '';
  const parenMatch = model.match(/\(([^)]+)\)\s*$/);
  let base = model;
  if (parenMatch) {
    const inner = parenMatch[1].trim();
    const parts = inner.split(',').map((s) => s.trim()).filter(Boolean);
    const lastPart = parts[parts.length - 1] || '';
    if (/^(low|medium|med|high|max|minimal|none)$/i.test(lastPart)) {
      effort = /^med$/i.test(lastPart)
        ? 'Medium'
        : lastPart.charAt(0).toUpperCase() + lastPart.slice(1).toLowerCase();
    }
    base = model.slice(0, parenMatch.index).trim();
  }
  const cleanBase = base.replace(/^[^/]+\//, '').trim();
  let shortModel = cleanBase;
  const geminiM = cleanBase.match(/^Gemini\s+([A-Za-z0-9._-]+)/i);
  if (geminiM) shortModel = geminiM[1];
  return { model, shortModel, effort };
}

function resolveActiveEngine(projectRoot, hp) {
  const hpObj = hp && typeof hp === 'object' ? hp : {};
  const hpKeys = Object.keys(hpObj);
  if (projectRoot) {
    try {
      const aePath = path.join(projectRoot, '.forma', 'scripts', 'active-engine.cjs');
      if (fs.existsSync(aePath)) {
        const aeMod = require(aePath);
        if (aeMod && typeof aeMod.readActiveEngine === 'function') {
          const detected = aeMod.readActiveEngine(projectRoot);
          if (detected && typeof detected === 'string' && detected.trim()) {
            const id = detected.trim();
            if (!hpKeys.length || hpObj[id]) return id;
          }
        }
      }
    } catch { /* fail-open */ }
  }
  const envEng = typeof process.env.FORMA_ENGINE === 'string' ? process.env.FORMA_ENGINE.trim() : '';
  if (envEng && (!hpKeys.length || hpObj[envEng])) return envEng;
  if (projectRoot) {
    const livingAe = readJson(path.join(projectRoot, '.forma', 'living', 'active-engine.json'), null);
    const livingId = livingAe && typeof livingAe.engine === 'string' ? livingAe.engine.trim() : '';
    if (livingId && (!hpKeys.length || hpObj[livingId])) return livingId;
    const engCfg = readJson(path.join(projectRoot, '.forma', 'engines.json'), null);
    const engList = Array.isArray(engCfg && engCfg.engines) ? engCfg.engines : [];
    const firstActive = engList.find((e) => e && e.id && !e.dormant && (!hpKeys.length || hpObj[e.id]));
    if (firstActive) return String(firstActive.id);
  }
  return hpObj.gemini ? 'gemini' : (hpKeys[0] || 'gemini');
}

function buildActivePreset(modelsCfg, projectRoot) {
  const NODE_IDS = ['Intent', 'Spec', 'Kit', 'Run', 'Core'];
  const HELPER_IDS = ['Plumb', 'Broker', 'Archivist', 'Describer', 'Executor'];
  const HELPER_ROLE_MAP = {
    Plumb: ['plumb'],
    Broker: ['broker'],
    Archivist: ['archivist'],
    Describer: ['asset-describer', 'describer'],
    Executor: ['executor'],
  };
  const HELPER_DESC_DEFAULTS = {
    Plumb: {
      en: 'Role-fit and task-clarity scoring via /v1/systemone.',
      ru: '\u041e\u0446\u0435\u043d\u043a\u0430 \u0441\u043e\u043e\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0438\u044f \u0440\u043e\u043b\u0438 \u0438 \u044f\u0441\u043d\u043e\u0441\u0442\u0438 \u0437\u0430\u0434\u0430\u0447\u0438.',
    },
    Broker: {
      en: 'Resource inventory, availability checks, and price-vs-value matching.',
      ru: '\u0418\u043d\u0432\u0435\u043d\u0442\u0430\u0440\u0438\u0437\u0430\u0446\u0438\u044f \u0440\u0435\u0441\u0443\u0440\u0441\u043e\u0432, \u043f\u0440\u0435\u0441\u0435\u0442\u044b \u0438 \u043f\u043e\u0434\u0431\u043e\u0440 \u043c\u043e\u0434\u0435\u043b\u0435\u0439.',
    },
    Archivist: {
      en: 'Documentation audit, deduplication, and project/docs/ maintenance.',
      ru: '\u0410\u0443\u0434\u0438\u0442, \u0434\u0435\u0434\u0443\u043f\u043b\u0438\u043a\u0430\u0446\u0438\u044f \u0438 \u043f\u043e\u0434\u0434\u0435\u0440\u0436\u043a\u0430 project/docs/.',
    },
    Describer: {
      en: 'Visual captions and resource indexing for media assets.',
      ru: '\u041e\u043f\u0438\u0441\u0430\u043d\u0438\u0435 \u0438 \u0438\u043d\u0434\u0435\u043a\u0441\u0430\u0446\u0438\u044f \u043c\u0435\u0434\u0438\u0430\u0440\u0435\u0441\u0443\u0440\u0441\u043e\u0432.',
    },
    Executor: {
      en: 'Hygiene checks, config templates, and fast draft extraction.',
      ru: '\u0413\u0438\u0433\u0438\u0435\u043d\u0430, \u043a\u043e\u043d\u0444\u0438\u0433\u0438, \u0448\u0430\u0431\u043b\u043e\u043d \u0438 \u0431\u044b\u0441\u0442\u0440\u044b\u0435 \u0447\u0435\u0440\u043d\u043e\u0432\u0438\u043a\u0438.',
    },
  };
  const ENGINE_LABELS = {
    gemini: 'Antigravity (gemini)',
    zcode: 'ZCode (zcode)',
    opencode: 'OpenCode (opencode)',
    claude: 'Claude (claude)',
    dsh: 'DSH (dsh)',
  };
  const PRESET_KEYS = ['default', 'tier2', 'tier3', 'custom'];

  const cfg = modelsCfg && typeof modelsCfg === 'object' ? modelsCfg : {};
  const hp = cfg.harness_presets && typeof cfg.harness_presets === 'object' ? cfg.harness_presets : {};
  const hpKeys = Object.keys(hp);
  const engine = resolveActiveEngine(projectRoot, hp);

  const enginesMeta = {};
  if (projectRoot) {
    const engCfg = readJson(path.join(projectRoot, '.forma', 'engines.json'), null);
    const engList = Array.isArray(engCfg && engCfg.engines) ? engCfg.engines : [];
    for (const e of engList) {
      if (e && e.id) enginesMeta[String(e.id)] = e;
    }
  }
  const orderedEngIds = [...new Set([
    ...Object.keys(enginesMeta).filter((id) => hp[id]),
    ...hpKeys,
  ])];
  if (!orderedEngIds.length) orderedEngIds.push(engine);

  const srList = Array.isArray(cfg.service_roles) ? cfg.service_roles : [];
  const srById = new Map();
  for (const r of srList) {
    if (r && r.id) srById.set(String(r.id).toLowerCase(), r);
  }

  const resolveHelpers = (rawHelpers) => {
    const hMap = rawHelpers && typeof rawHelpers === 'object' ? rawHelpers : {};
    return HELPER_IDS.map((id) => {
      const candidates = HELPER_ROLE_MAP[id] || [id.toLowerCase()];
      const sr = candidates.map((k) => srById.get(k)).find(Boolean) || {};
      const defaults = HELPER_DESC_DEFAULTS[id] || { en: '', ru: '' };
      const model = (typeof hMap[id] === 'string' && hMap[id].trim())
        ? hMap[id].trim()
        : (sr.primary || '');
      const description = (typeof sr.purpose === 'string' && sr.purpose.trim())
        ? sr.purpose.trim()
        : defaults.en;
      const descriptionRu = (typeof sr.purpose_ru === 'string' && sr.purpose_ru.trim())
        ? sr.purpose_ru.trim()
        : defaults.ru;
      return {
        id,
        model,
        analogue: sr.analogue || null,
        fallback: sr.fallback || null,
        description,
        descriptionRu,
      };
    });
  };

  const resolveNodes = (rawNodes) => {
    const nMap = rawNodes && typeof rawNodes === 'object' ? rawNodes : {};
    return NODE_IDS.map((id) => {
      const parsed = parseModelParts(nMap[id] || '');
      return {
        id,
        model: parsed.model,
        shortModel: parsed.shortModel,
        effort: parsed.effort,
      };
    });
  };

  const buildForEngine = (engId) => {
    const engSpec = hp[engId] && typeof hp[engId] === 'object' ? hp[engId] : {};
    const rawPresets = engSpec.presets && typeof engSpec.presets === 'object' ? engSpec.presets : {};
    const presetKey = typeof engSpec.active_preset === 'string' && engSpec.active_preset.trim()
      ? engSpec.active_preset.trim()
      : 'default';
    const meta = enginesMeta[engId] || {};
    const label = (typeof meta.label === 'string' && meta.label.trim())
      ? meta.label.trim()
      : (ENGINE_LABELS[engId] || engId);

    const presetKeySet = [...new Set([...PRESET_KEYS, ...Object.keys(rawPresets)])];
    const presets = presetKeySet
      .filter((k) => rawPresets[k] || PRESET_KEYS.includes(k))
      .slice(0, 8)
      .map((key) => {
        const p = rawPresets[key] && typeof rawPresets[key] === 'object' ? rawPresets[key] : {};
        return {
          key,
          label: typeof p.label === 'string' && p.label.trim() ? p.label.trim() : key,
          active: key === presetKey,
          nodes: resolveNodes(p.nodes),
          helpers: resolveHelpers(p.helpers),
        };
      });

    const activeObj = presets.find((p) => p.key === presetKey) || presets[0] || {
      key: presetKey,
      label: presetKey,
      nodes: resolveNodes({}),
      helpers: resolveHelpers({}),
    };

    const nodeMap = {};
    for (const n of activeObj.nodes) nodeMap[n.id] = n;

    return {
      engine: engId,
      label,
      presetKey: activeObj.key,
      presetLabel: activeObj.label,
      nodes: activeObj.nodes,
      nodeMap,
      helpers: activeObj.helpers,
      presets,
    };
  };

  const byEngine = {};
  const availableEngines = [];
  for (const engId of orderedEngIds) {
    const entry = buildForEngine(engId);
    byEngine[engId] = entry;
    availableEngines.push({
      id: engId,
      label: entry.label,
      activePresetKey: entry.presetKey,
      activePresetLabel: entry.presetLabel,
    });
  }

  const activeEntry = byEngine[engine] || byEngine[orderedEngIds[0]];

  return {
    engine: activeEntry.engine,
    availableEngines,
    byEngine,
    presetKey: activeEntry.presetKey,
    presetLabel: activeEntry.presetLabel,
    nodes: activeEntry.nodes,
    nodeMap: activeEntry.nodeMap,
    helpers: activeEntry.helpers,
    presets: activeEntry.presets,
  };
}

function buildForma(projectRoot, cards, boardsCfg, economyData, guardSummary, modelsCfg, adapters, envKeysMap) {
  const econByNode = new Map(((economyData && economyData.byNode) || []).map((n) => [n.node, n]));
  const nodeConfigRows = nodesMod.readNodeConfig(projectRoot);

  const NODE_META = [
    { id: 'Spec', name: 'Spec', ru: '\u041d\u0430\u0440\u0435\u0437\u043a\u0430', wuxing: '\u0414\u0435\u0440\u0435\u0432\u043e', color: '#3b8252', vector: '\u043f\u0440\u043e\u0441\u0442\u043e / \u043f\u043e\u043b\u043d\u043e', collapse: '\u0443\u043f\u0443\u0449\u0435\u043d\u0438\u0435', epic: 6 },
    { id: 'Intent', name: 'Intent', ru: '\u041d\u0430\u043c\u0435\u0440\u0435\u043d\u0438\u0435', wuxing: '\u041e\u0433\u043e\u043d\u044c', color: '#c45136', vector: '\u043a\u0440\u0430\u0441\u0438\u0432\u043e / \u0441\u043f\u0440\u0430\u0432\u0435\u0434\u043b\u0438\u0432\u043e', collapse: '\u043e\u0431\u043e\u0431\u0449\u0435\u043d\u0438\u0435', epic: 9 },
    { id: 'Run', name: 'Run', ru: '\u0418\u0441\u043f\u043e\u043b\u043d\u0435\u043d\u0438\u0435', wuxing: '\u0417\u0435\u043c\u043b\u044f', color: '#b47d28', vector: '\u0447\u0435\u0441\u0442\u043d\u043e / \u0447\u0435\u043b\u043e\u0432\u0435\u0447\u043d\u043e', collapse: '\u043f\u043e\u0434\u043c\u0435\u043d\u0430', epic: 7 },
    { id: 'Core', name: 'Core', ru: '\u0411\u0430\u043b\u0430\u043d\u0441', wuxing: '\u041c\u0435\u0442\u0430\u043b\u043b', color: '#5c6b7a', vector: '\u0438\u043d\u0434\u0438\u0432\u0438\u0434\u0443\u0430\u043b\u044c\u043d\u043e / \u0432\u0435\u0440\u043d\u044b\u0439 \u043f\u0443\u0442\u044c', collapse: '\u043a\u0430\u0440\u0442\u0430 \u043d\u0435 \u0442\u0435\u0440\u0440\u0438\u0442\u043e\u0440\u0438\u044f', epic: 5 },
    { id: 'Kit', name: 'Kit', ru: '\u0421\u043d\u0430\u0440\u044f\u0436\u0435\u043d\u0438\u0435', wuxing: '\u0412\u043e\u0434\u0430', color: '#2b5f8c', vector: '\u0435\u0441\u0442\u0435\u0441\u0442\u0432\u0435\u043d\u043d\u043e / \u0437\u0430\u043a\u043e\u043d\u043d\u043e', collapse: '\u0438\u0441\u043a\u0430\u0436\u0435\u043d\u0438\u0435', epic: 3 },
  ];

  const nodes = NODE_META.map((n) => {
    const en = econByNode.get(n.id) || {};
    const assignedCards = (cards || []).filter((c) => c.assignee && c.assignee.toLowerCase() === n.id.toLowerCase());
    return {
      ...n,
      cards: en.cards || assignedCards.length,
      attempts: en.attempts || 0,
      tokens: en.tokens || 0,
      estUsd: en.estUsd || 0,
      active: assignedCards.filter((c) => !c.isDone).length,
      done: assignedCards.filter((c) => c.isDone).length,
      engines: nodeConfigRows.filter((r) => r.node === n.id),
    };
  });

  const HELPER_META = [
    { id: 'Broker', name: 'Broker', ru: '\u0411\u0440\u043e\u043a\u0435\u0440', epic: 1, desc: '\u041c\u043e\u0434\u0435\u043b\u0438, \u043f\u0440\u0435\u0441\u0435\u0442\u044b \u0438 \u044d\u043a\u043e\u043d\u043e\u043c\u0438\u043a\u0430' },
    { id: 'Archivist', name: 'Archivist', ru: '\u0410\u0440\u0445\u0438\u0432\u0430\u0440\u0438\u0443\u0441', epic: 2, desc: '\u0421\u0431\u043e\u0440 \u0438 \u043f\u043e\u0434\u0434\u0435\u0440\u0436\u043a\u0430 project/docs/' },
    { id: 'Describer', name: 'Describer', ru: '\u041e\u043f\u0438\u0441\u0430\u0442\u0435\u043b\u044c', epic: 4, desc: '\u041e\u043f\u0438\u0441\u0430\u043d\u0438\u0435 \u0438 \u0438\u043d\u0434\u0435\u043a\u0441\u0430\u0446\u0438\u044f \u0440\u0435\u0441\u0443\u0440\u0441\u043e\u0432' },
    { id: 'Plumb', name: 'Plumb', ru: '\u041e\u0442\u0432\u0435\u0441', epic: 8, desc: '\u0421\u043e\u043f\u043e\u0441\u0442\u0430\u0432\u043b\u0435\u043d\u0438\u0435 \u0437\u0430\u0434\u0430\u0447 \u0441 \u0440\u043e\u043b\u044f\u043c\u0438' },
    { id: 'Executor', name: 'Executor', ru: '\u0418\u0441\u043f\u043e\u043b\u043d\u0438\u0442\u0435\u043b\u044c', epic: 10, desc: '\u0413\u0438\u0433\u0438\u0435\u043d\u0430, \u043a\u043e\u043d\u0444\u0438\u0433\u0438 \u0438 \u0448\u0430\u0431\u043b\u043e\u043d' },
  ];
  const boardsByNum = new Map(((boardsCfg && boardsCfg.boards) || []).map((b) => [b.number, b]));
  const liveHelpers = new Map(helpersMod.buildHelpers(projectRoot).map((h) => [h.id, h]));
  const helpers = HELPER_META.map((h) => {
    const b = boardsByNum.get(h.epic) || {};
    const en = econByNode.get(h.id) || {};
    const live = liveHelpers.get(h.id) || {};
    return {
      ...h,
      cards: en.cards || (cards || []).filter((c) => c.epicNum === h.epic).length,
      triggers: b.triggers || [],
      approvalMode: b.approval_mode || 'core_only',
      status: live.status || 'idle',
      lastRunAt: live.last_run_at || null,
      queuePending: live.queue_pending || 0,
      recentRunsOk: live.recent_runs_ok || 0,
      recentRunsFail: live.recent_runs_fail || 0,
    };
  });

  // Roles: ONLY real roles backed by role files (roles.cjs catalog + .forma/roles/*.md).
  // Historical resource-timeline stats are merged onto real roles by normalized alias;
  // ghost residents without backing role files are never synthesized.
  const activePresetForRoles = buildActivePreset(modelsCfg, projectRoot);
  const MEDIA_SPECIALIZED_ROLES = new Set([
    'run-image',
    'run-image-series',
    'run-media-producer',
    'run-visual-check',
    'run-vector',
  ]);
  const ROLE_ALIAS_MAP = {
    intent: 'intent',
    kit: 'kit',
    spec: 'spec',
    run: 'run',
    core: 'core',
    describer: 'asset-describer',
    'asset-describer': 'asset-describer',
  };
  const normalizeRoleKey = (raw) => {
    const k = String(raw || '').trim().toLowerCase();
    return ROLE_ALIAS_MAP[k] || k;
  };
  const nodeModelMap = {};
  const presetNodeMap = (activePresetForRoles && activePresetForRoles.nodeMap) || {};
  for (const [nKey, nVal] of Object.entries(presetNodeMap)) {
    if (nVal && nVal.model) nodeModelMap[nKey.toLowerCase()] = nVal.model;
  }
  const defaultRunModel = nodeModelMap.run || null;

  const resolveRoleModelInfo = (roleName, layer, rawModel, fm) => {
    const low = String(roleName || '').toLowerCase();
    const specModel = fm && fm.specialized_model ? String(fm.specialized_model).trim() : '';
    const fmLocked = Boolean(fm && (String(fm.model_locked || '').toLowerCase() === 'true' || fm.model_locked === true));
    const fmModel = rawModel ? String(rawModel).trim() : '';
    const isMedia = MEDIA_SPECIALIZED_ROLES.has(low);
    const explicitNonInherit = Boolean(fmModel && fmModel.toLowerCase() !== 'inherit');
    const isLocked = Boolean(specModel || fmLocked || (isMedia && explicitNonInherit));

    if (isLocked) {
      return {
        model: specModel || (explicitNonInherit ? fmModel : null),
        modelMode: 'specialized',
        modelSource: 'specialized',
        modelLocked: true,
      };
    }

    let presetModel = null;
    if (nodeModelMap[low]) {
      presetModel = nodeModelMap[low];
    } else if (/^run-/.test(low) || layer === 'run' || layer === 'custom' || layer === 'core') {
      presetModel = defaultRunModel;
    } else if (activePresetForRoles && activePresetForRoles.helpers && activePresetForRoles.helpers[low]) {
      presetModel = activePresetForRoles.helpers[low].model || defaultRunModel;
    } else {
      presetModel = defaultRunModel;
    }

    return {
      model: presetModel,
      modelMode: 'preset',
      modelSource: 'preset',
      modelLocked: false,
    };
  };

  const roleMap = new Map();
  let catalogRoles = [];
  try {
    const built = rolesMod.buildRoles(projectRoot);
    catalogRoles = Array.isArray(built && built.roles) ? built.roles : [];
  } catch { catalogRoles = []; }

  for (const cr of catalogRoles) {
    const file = (cr.files && cr.files[0]) || null;
    let fm = {};
    if (file) {
      const absFile = path.isAbsolute(file) ? file : path.join(projectRoot, file);
      const txt = readIfExists(absFile, '');
      if (txt) fm = parseYamlFrontmatter(txt).fm || {};
    }
    const modelInfo = resolveRoleModelInfo(cr.name, cr.layer || 'run', cr.model, fm);
    roleMap.set(cr.name, {
      id: cr.name,
      name: cr.name,
      layer: cr.layer || 'run',
      file,
      description: cr.description || '',
      model: modelInfo.model,
      modelMode: modelInfo.modelMode,
      modelSource: modelInfo.modelSource,
      modelLocked: modelInfo.modelLocked,
      tier: cr.tier || null,
      effort: cr.effort || null,
      skills: Array.isArray(cr.skills) ? cr.skills : [],
      cards: cr.usesTotal || 0,
      firstTryOk: 0,
      okRatePct: null,
      retries: 0,
      failures: 0,
      avgTokens: null,
      avgDurationS: null,
      lastUsed: cr.lastUsed || null,
    });
  }

  // Also include canonical node/helper roles from agents-canon (with fallbacks)
  const canonRolesInfo = resolveCanonicalRolesDir(projectRoot, adapters);
  const formaRolesDir = canonRolesInfo.absDir;
  for (const f of listDirSafe(formaRolesDir)) {
    if (!f.endsWith('.md')) continue;
    const name = path.basename(f, '.md');
    const abs = path.join(formaRolesDir, f);
    const st = statSafe(abs);
    if (!st || !st.isFile()) continue;
    const txt = readIfExists(abs, '');
    const { fm } = parseYamlFrontmatter(txt);
    const desc = cleanInlineText(fm.description || '', 220);
    const modelInfo = resolveRoleModelInfo(name, 'node', fm.model || null, fm);
    const rawSkills = fm.skills || fm.uses;
    const existing = roleMap.get(name);
    if (existing) {
      if (!existing.file) existing.file = relFromRoot(projectRoot, abs);
      if (!existing.description && desc) existing.description = desc;
      if (!existing.model && modelInfo.model) {
        existing.model = modelInfo.model;
        existing.modelMode = modelInfo.modelMode;
        existing.modelSource = modelInfo.modelSource;
        existing.modelLocked = modelInfo.modelLocked;
      }
    } else {
      roleMap.set(name, {
        id: name,
        name,
        layer: 'node',
        file: relFromRoot(projectRoot, abs),
        description: desc,
        model: modelInfo.model,
        modelMode: modelInfo.modelMode,
        modelSource: modelInfo.modelSource,
        modelLocked: modelInfo.modelLocked,
        tier: fm.tier || null,
        effort: fm.effort || null,
        skills: rawSkills ? String(rawSkills).split(/,\s*/).filter(Boolean) : [],
        cards: 0,
        firstTryOk: 0,
        okRatePct: null,
        retries: 0,
        failures: 0,
        avgTokens: null,
        avgDurationS: null,
        lastUsed: null,
      });
    }
  }

  // Index real roles by normalized key for merging historical card stats
  const roleByNormKey = new Map();
  for (const entry of roleMap.values()) {
    roleByNormKey.set(normalizeRoleKey(entry.name), entry);
  }

  const rtSummary = readJson(path.join(projectRoot, '.forma', 'living', 'resource-timeline.summary.json'), { resources: {} }) || { resources: {} };
  for (const [key, r] of Object.entries(rtSummary.resources || {})) {
    if (!r || r.kind !== 'role') continue;
    const rawName = key.replace(/^role:/, '');
    const target = roleByNormKey.get(normalizeRoleKey(rawName));
    if (!target) continue; // Skip ghost roles not backed by any role file
    target.cards = (target.cards || 0) + (r.total_cards || 0);
    target.firstTryOk = (target.firstTryOk || 0) + (r.first_try_ok || 0);
    target.retries = (target.retries || 0) + (r.retries || 0);
    target.failures = (target.failures || 0) + (r.failures || 0);
    target.okRatePct = target.cards ? Math.round((target.firstTryOk / target.cards) * 100) : null;
    if (r.avg_tokens != null && target.avgTokens == null) target.avgTokens = Math.round(r.avg_tokens);
    if (r.avg_duration_s != null && target.avgDurationS == null) target.avgDurationS = Math.round(r.avg_duration_s);
    const lu = r.last_used_ts ? String(r.last_used_ts).slice(0, 10) : null;
    if (lu && (!target.lastUsed || lu > target.lastUsed)) target.lastUsed = lu;
  }

  const roles = [...roleMap.values()].sort((a, b) => (b.cards - a.cards) || a.name.localeCompare(b.name));

  const skills = buildSkillsCatalog(projectRoot, adapters);
  const skillsSummary = buildSkillsSummary(skills);
  const skillsPolicy = buildSkillsPolicy(projectRoot, skills);
  const { connectors, mcpSources } = buildConnectorsCatalog(projectRoot, adapters, modelsCfg, envKeysMap);
  const { skillLibrary, connectorLibrary } = buildCatalogLibrariesSummary(projectRoot);
  const { scripts, scriptsSummary, hooks, wiredHooksSummary } = buildScriptsAndHooks(projectRoot, adapters);
  const law = parseLawFromRepo(projectRoot, adapters, wiredHooksSummary);
  const engineLaws = buildEngineLaws(projectRoot, adapters, hooks, wiredHooksSummary);
  const coreArsenal = buildCoreArsenal(projectRoot);
  const { contours, routesCatalog, overlays } = buildContoursModel(boardsCfg, cards);
  const models = buildModelsSummarySafe(projectRoot, adapters, modelsCfg, envKeysMap);

  // Guards from .forma/rules/ (executable scripts only; exclude tests & JSON configs) + guard-events.jsonl
  const rulesDir = path.join(projectRoot, '.forma', 'rules');
  const guards = [];
  for (const f of listDirSafe(rulesDir).sort()) {
    if (!/\.(?:cjs|mjs|js|sh)$/i.test(f)) continue;
    if (/\.(?:test|spec)\.(?:cjs|mjs|js)$/i.test(f)) continue;
    const abs = path.join(rulesDir, f);
    const st = statSafe(abs);
    if (!st || !st.isFile()) continue;
    const baseId = path.basename(f, path.extname(f));
    guards.push({
      id: baseId,
      name: f,
      path: '.forma/rules/' + f,
      kind: path.extname(f).slice(1),
      events: guardSummary.byGuard[baseId] || 0,
    });
  }
  for (const [gid, count] of Object.entries(guardSummary.byGuard || {})) {
    if (!guards.some((g) => g.id === gid)) {
      guards.push({
        id: gid,
        name: gid,
        path: 'native/forma-core/src/guard.rs',
        kind: 'wasm-guard',
        events: count,
      });
    }
  }
  guards.sort((a, b) => (b.events - a.events) || a.id.localeCompare(b.id));

  // 10 Boards from .forma/board/boards.json
  const boards = ((boardsCfg && boardsCfg.boards) || []).map((b) => {
    const matching = (cards || []).filter((c) => c.epicNum === b.number);
    const done = matching.filter((c) => c.isDone).length;
    return {
      number: b.number,
      code: b.code,
      owner: b.owner,
      class: b.class,
      laneClass: b.lane_class,
      contour: contourIdOf(b.number),
      contourClass: contourClassOf(b.number),
      monoFunction: b.mono_function,
      approvalMode: b.approval_mode,
      exitGate: b.exit_gate,
      stageChain: b.stage_chain || [],
      triggers: b.triggers || [],
      active: matching.length - done,
      done,
      total: matching.length,
      pct: matching.length ? Math.round((done / matching.length) * 100) : 0,
    };
  });

  // Five Wu-Xing node pairs enriched from AGENTS.md
  const nodeMetaById = new Map(NODE_META.map((m) => [m.id, m]));
  const rawPairs = law.pairs.length
    ? law.pairs
    : NODE_META.map((m) => ({
        node: m.id,
        judges: (m.vector.split('/')[0] || '').trim(),
        decides: (m.vector.split('/')[1] || '').trim(),
        collapses: m.collapse,
      }));
  const pairOrder = ['Spec', 'Intent', 'Run', 'Core', 'Kit'];
  const nodePairs = rawPairs
    .map((p) => {
      const m = nodeMetaById.get(p.node) || {};
      const nodeStats = nodes.find((n) => n.id === p.node) || {};
      return {
        node: p.node,
        ru: m.ru || p.node,
        wuxing: m.wuxing || '',
        color: m.color || '#5c6b7a',
        epic: m.epic || null,
        judges: p.judges || '',
        decides: p.decides || '',
        collapses: p.collapses || '',
        cards: nodeStats.cards || 0,
        attempts: nodeStats.attempts || 0,
        tokens: nodeStats.tokens || 0,
      };
    })
    .sort((a, b) => {
      const ia = pairOrder.indexOf(a.node);
      const ib = pairOrder.indexOf(b.node);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });

  const processes = {
    sections: law.sections,
    invariants: law.invariants,
    prohibitions: law.prohibitions,
    nodeLaws: law.nodeLaws,
    onDemandDocs: law.onDemandDocs,
    boardChecks: law.boardChecks,
    hardGuards: law.hardGuards,
    wiredHooks: law.wiredHooks,
    projectRules: law.projectRules,
    engineRules: law.engineRules,
    mcpServers: mcpSources,
  };

  const operatorPhrases = buildOperatorPhrases();

  const subtabs = [
    { id: 'overview', i18nKey: 'v3.forma.tab.overview', label: '\u041e\u0431\u0449\u0430\u044f', count: nodes.length + helpers.length },
    { id: 'tree', i18nKey: 'v3.forma.tab.tree', label: '\u0414\u0435\u0440\u0435\u0432\u043e', count: nodes.length + helpers.length },
    { id: 'processes', i18nKey: 'v3.forma.tab.processes', label: '\u041f\u0440\u043e\u0446\u0435\u0441\u0441\u044b', count: contours.total },
    { id: 'nodes', i18nKey: 'v3.forma.tab.nodes', label: '\u0423\u0437\u043b\u044b 5+5', count: nodes.length + helpers.length },
    { id: 'cards', i18nKey: 'v3.forma.tab.cards', label: '\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0438', count: boards.length },
    { id: 'roles', i18nKey: 'v3.forma.tab.roles', label: '\u0413\u043e\u0440\u043e\u0434 \u0440\u043e\u043b\u0435\u0439', count: roles.length },
    { id: 'boards', i18nKey: 'v3.forma.tab.boards', label: '10 \u0414\u043e\u0441\u043e\u043a', count: boards.length },
    { id: 'laws', i18nKey: 'v3.forma.tab.laws', label: '\u0417\u0430\u043a\u043e\u043d\u044b 5+20', count: (law.invariants.length || 5) + (law.prohibitions.length || 20) },
    { id: 'phrases', i18nKey: 'v3.forma.tab.phrases', label: '\u0414\u0435\u0436\u0443\u0440\u043d\u044b\u0435 \u0444\u0440\u0430\u0437\u044b', count: operatorPhrases.length },
    { id: 'models', i18nKey: 'v3.forma.tab.models', label: '\u041c\u043e\u0434\u0435\u043b\u0438', count: Array.isArray(models && models.models) ? models.models.length : 0 },
    { id: 'skills', i18nKey: 'v3.forma.tab.skills', label: '\u0421\u043a\u0438\u043b\u043b\u044b', count: skills.length },
    { id: 'mcp', i18nKey: 'v3.forma.tab.mcp', label: '\u041a\u043e\u043d\u043d\u0435\u043a\u0442\u043e\u0440\u044b', count: connectors.length },
    { id: 'scripts', i18nKey: 'v3.forma.tab.scripts', label: '\u0421\u043a\u0440\u0438\u043f\u0442\u044b', count: scripts.length },
    { id: 'hooks', i18nKey: 'v3.forma.tab.hooks', label: '\u0425\u0443\u043a\u0438', count: hooks.length },
    { id: 'guards', i18nKey: 'v3.forma.tab.guards', label: '\u0421\u0442\u0440\u0430\u0436\u0438', count: guards.length },
    { id: 'engines', i18nKey: 'v3.forma.tab.engines', label: '\u0414\u0432\u0438\u0436\u043a\u0438', count: engineLaws.length },
    { id: 'core', i18nKey: 'v3.forma.tab.core', label: '\u042f\u0434\u0440\u043e \u0438 \u0430\u0440\u0441\u0435\u043d\u0430\u043b', count: coreArsenal.totalItems },
  ];

  const activePreset = buildActivePreset(modelsCfg, projectRoot);

  let treeModel = null;
  try {
    const treeMod = require('./forma-tree-model.cjs');
    if (treeMod && typeof treeMod.buildFormaTreeModel === 'function') {
      treeModel = treeMod.buildFormaTreeModel(projectRoot, {
        boardsCfg,
        adapters,
        law,
        engineLaws,
        skillsSummary,
        scriptsSummary,
        hooks,
        guards,
        roles,
      });
    }
  } catch {
    treeModel = null;
  }

  return {
    nodes,
    nodePairs,
    helpers,
    roles,
    models,
    activePreset,
    skills,
    skillsSummary,
    skillsPolicy,
    skillLibrary,
    connectors,
    connectorLibrary,
    scripts,
    scriptsSummary,
    hooks,
    guards,
    guardEvents: guardSummary,
    boards,
    law,
    engineLaws,
    coreArsenal,
    contours,
    routesCatalog,
    overlays,
    processes,
    operatorPhrases,
    subtabs,
    prohibitionsCount: law.prohibitions.length || 20,
    invariantsCount: law.invariants.length || 5,
    hooksCount: hooks.length,
    treeModel,
  };
}

function parseLatestJournalCycle(projectRoot) {
  const journalPath = path.join(projectRoot, 'project', 'ops', 'JOURNAL.md');
  const txt = readIfExists(journalPath, '');
  if (!txt) return null;
  const headings = [];
  for (const line of txt.split(/\r?\n/)) {
    const m = line.match(/^##\s+(.+)$/);
    if (!m) continue;
    const raw = m[1].trim();
    const dateM = raw.match(/(\d{4}-\d{2}-\d{2})/);
    headings.push({
      title: raw,
      date: dateM ? dateM[1] : null,
    });
  }
  if (!headings.length) return null;
  // Pick the entry with the latest date if dates exist; otherwise first heading
  let latest = headings[0];
  for (const h of headings) {
    if (h.date && (!latest.date || h.date > latest.date)) latest = h;
  }
  return {
    title: latest.title,
    date: latest.date,
    cyclesCount: headings.length,
  };
}

function parseExecutorRunsTail(projectRoot, limit) {
  const rows = readJsonlSafe(path.join(projectRoot, '.forma', 'living', 'executor-runs.jsonl'));
  const cap = limit > 0 ? limit : 10;
  const items = rows.slice(-cap).reverse().map((r) => ({
    ts: r.ts || null,
    status: r.status || 'unknown',
    mode: r.mode || null,
    epic: r.epic || null,
    cards: r.cards != null ? Number(r.cards) : null,
    volumeThreshold: r.volumeThreshold != null ? Number(r.volumeThreshold) : null,
    readyForCore: r.readyForCore != null ? Boolean(r.readyForCore) : null,
    formFindings: r.formFindings != null ? Number(r.formFindings) : null,
    durationMs: r.duration_ms != null ? Number(r.duration_ms) : null,
    summary: r.summary || null,
  }));
  return { total: rows.length, items };
}

function parseReadinessMeta(projectRoot) {
  const setupPath = projectFile(projectRoot, 'SETUP.md');
  const routePath = projectFile(projectRoot, 'ROUTE.md');
  const tplPath = projectFile(projectRoot, 'TEMPLATE.json');
  const setupSt = statSafe(setupPath);
  const routeSt = statSafe(routePath);
  const tpl = statSafe(tplPath) ? readJson(tplPath, null) : null;
  return {
    setupPresent: Boolean(setupSt && setupSt.isFile()),
    setupBytes: setupSt ? setupSt.size : 0,
    routePresent: Boolean(routeSt && routeSt.isFile()),
    routeBytes: routeSt ? routeSt.size : 0,
    template: tpl && typeof tpl === 'object' ? {
      name: tpl.name || null,
      version: tpl.version || null,
      status: tpl.status || null,
    } : null,
  };
}

function buildAdapters(projectRoot, cards, economyData, modelsCfg, adapters) {
  const enginesJson = readJson(path.join(projectRoot, '.forma', 'engines.json'), { engines: [] }) || { engines: [] };
  const modelEngines = new Map(((modelsCfg && modelsCfg.engines) || []).map((e) => [e.id, e]));
  const econEngines = new Map(((economyData && economyData.byEngine) || []).map((e) => [e.engine, e]));

  const out = [];
  const seen = new Set();

  for (const e of enginesJson.engines || []) {
    if (!e || !e.id) continue;
    seen.add(e.id);
    const me = modelEngines.get(e.id) || {};
    const ee = econEngines.get(e.id) || {};
    const cardHits = (cards || []).filter((c) => Array.isArray(c.engines) && c.engines.includes(e.id));
    out.push({
      id: e.id,
      name: e.label || e.id,
      zone: e.zone || null,
      dormant: Boolean(e.dormant),
      status: e.dormant ? 'dormant' : (me.status || 'active'),
      defaultModel: me.default_model || 'unknown',
      plan: me.plan || 'unknown',
      cards: ee.cards != null ? ee.cards : cardHits.length,
      attempts: ee.attempts != null ? ee.attempts : 0,
      tokens: ee.tokens != null ? ee.tokens : 0,
      estUsd: ee.estUsd != null ? ee.estUsd : 0,
    });
  }

  for (const a of adapters || []) {
    const id = engines.idOf(a);
    if (seen.has(id)) continue;
    seen.add(id);
    const me = modelEngines.get(id) || {};
    const ee = econEngines.get(id) || {};
    const cardHits = (cards || []).filter((c) => Array.isArray(c.engines) && c.engines.includes(id));
    out.push({
      id,
      name: a.engine || id,
      zone: a.dir || null,
      dormant: false,
      status: me.status || 'active',
      defaultModel: me.default_model || 'unknown',
      plan: me.plan || 'unknown',
      cards: ee.cards != null ? ee.cards : cardHits.length,
      attempts: ee.attempts != null ? ee.attempts : 0,
      tokens: ee.tokens != null ? ee.tokens : 0,
      estUsd: ee.estUsd != null ? ee.estUsd : 0,
    });
  }

  return out;
}

/**
 * Collect dynamic `{ project, forma }` snapshot for Dashboard V3.
 * @param {string} projectRoot
 * @param {object} [ctx] Optional precomputed context `{ cards, economy, boardsCfg, modelsCfg }`
 * @returns {{ project: object, forma: object }}
 */
function collectFormaAndProject(projectRoot, ctx) {
  const root = path.resolve(projectRoot || process.cwd());
  const c = ctx && typeof ctx === 'object' ? ctx : {};
  const cards = Array.isArray(c.cards) ? c.cards : [];
  const economyData = c.economy || null;
  const boardsCfg = c.boardsCfg || loadBoardsConfig(root);
  const modelsCfg = c.modelsCfg || readJson(path.join(root, 'project', 'config', 'models.json'), { models: [], engines: [], registry: { resources: { env_keys: {} } } });
  const protoPkg = readJson(path.join(root, '.forma', 'protocol', 'package.json'), null)
    || readJson(path.join(root, '.forma', 'package.json'), null)
    || { version: '0.0.0' };
  const hygieneCfg = readJson(path.join(root, 'project', 'config', 'HYGIENE.json'), {}) || {};

  const adaptersList = engines.loadAdapters(root);
  const projectMeta = parseProjectMeta(root);
  const hygiene = runHygieneCheck(root);
  const guardSummary = parseGuardEvents(root);
  const releases = parseReleases(root);
  const envKeys = collectEnvKeysSafe(modelsCfg);
  const envKeysMap = new Map(envKeys.map((k) => [k.name, k.set]));
  const latestCycle = parseLatestJournalCycle(root);
  const executorRunsData = parseExecutorRunsTail(root, 10);
  const readinessMeta = parseReadinessMeta(root);

  const forma = buildForma(root, cards, boardsCfg, economyData, guardSummary, modelsCfg, adaptersList, envKeysMap);
  const adapters = buildAdapters(root, cards, economyData, modelsCfg, adaptersList);

  const project = {
    name: projectMeta.name,
    language: projectMeta.language,
    protocolVersion: protoPkg.version || '0.0.0',
    cycleThreshold: projectMeta.cycleThreshold,
    attemptBudget: projectMeta.attemptBudget,
    parallelJobs: projectMeta.parallelJobs,
    kitCap: projectMeta.kitCap,
    archivistInterval: projectMeta.archivistInterval,
    hygieneInterval: projectMeta.hygieneInterval,
    ramDrive: detectRamDrive(root, hygieneCfg),
    modelsCount: (modelsCfg && Array.isArray(modelsCfg.models) ? modelsCfg.models.length : 0),
    providersCount: Object.keys((modelsCfg && modelsCfg.api_providers) || {}).length,
    envKeys,
    adapters,
    hygiene,
    releases,
    latestCycle,
    executorRuns: executorRunsData.items,
    executorRunsCount: executorRunsData.total,
    readinessMeta,
    cleanZone: {
      ok: hygiene.ok,
      guardsCount: forma.guards.length,
      hooksCount: forma.hooksCount,
      guardEventsTotal: guardSummary.total,
      byGuard: guardSummary.byGuard,
      byAction: guardSummary.byAction,
      byEngine: guardSummary.byEngine,
      passCount: guardSummary.passCount,
      blockCount: guardSummary.blockCount,
      blockRatePct: guardSummary.blockRatePct,
    },
  };

  return { project, forma };
}

function buildCatalogLibrariesSummary(projectRoot) {
  const emptySkillLib = {
    total: 0,
    core: 0,
    project: 0,
    harness: 0,
    protectedCount: 0,
    warningsCount: 0,
    categories: [],
    items: [],
  };
  const emptyConnLib = {
    total: 0,
    configured: 0,
    unconfigured: 0,
    transportOrder: ['mcp', 'cli', 'rest'],
    byTransport: { mcp: 0, cli: 0, rest: 0, unconfigured: 0 },
    categories: [],
    items: [],
  };
  try {
    const syncScript = path.join(projectRoot, '.forma', 'scripts', 'catalog-sync.cjs');
    if (!fs.existsSync(syncScript)) return { skillLibrary: emptySkillLib, connectorLibrary: emptyConnLib };
    const catalogSync = require(syncScript);

    const skillsCatJson = readJson(path.join(projectRoot, '.forma', 'templates', 'skills-catalog.json'), null);
    const connsCatJson = readJson(path.join(projectRoot, '.forma', 'templates', 'connectors-catalog.json'), null);

    const skillRes = catalogSync.discoverSkills(projectRoot);
    const skillCatMeta = new Map(
      ((skillsCatJson && Array.isArray(skillsCatJson.categories)) ? skillsCatJson.categories : [])
        .map((c) => [c.id, c.title || c.id])
    );
    const skillCatCounts = new Map();
    for (const [cid] of skillCatMeta.entries()) skillCatCounts.set(cid, 0);
    let protectedCount = 0;
    const skillItems = (Array.isArray(skillRes.skills) ? skillRes.skills : []).map((s) => {
      if (s.protected) protectedCount += 1;
      const cid = s.category || 'harness';
      if (skillCatCounts.has(cid)) skillCatCounts.set(cid, skillCatCounts.get(cid) + 1);
      else if (cid !== 'harness') skillCatCounts.set(cid, (skillCatCounts.get(cid) || 0) + 1);
      return {
        id: s.id,
        category: s.category || 'external',
        origin: s.origin || 'core',
        protected: Boolean(s.protected),
        readOnly: Boolean(s.readOnly),
        summary: s.summary || '',
      };
    });
    const skillCategories = [...skillCatCounts.entries()].map(([id, count]) => ({
      id,
      title: skillCatMeta.get(id) || id,
      count,
    }));

    const connRes = catalogSync.resolveConnectors(projectRoot);
    const connCatMeta = new Map(
      ((connsCatJson && Array.isArray(connsCatJson.categories)) ? connsCatJson.categories : [])
        .map((c) => [c.id, c.title || c.id])
    );
    const connCatStats = new Map();
    for (const [cid] of connCatMeta.entries()) connCatStats.set(cid, { count: 0, configured: 0 });
    const connItems = (Array.isArray(connRes.connectors) ? connRes.connectors : []).map((c) => {
      const cid = c.category || 'other';
      const entry = connCatStats.get(cid) || { count: 0, configured: 0 };
      entry.count += 1;
      if (c.configured) entry.configured += 1;
      connCatStats.set(cid, entry);
      return {
        id: c.id,
        name: c.name || c.id,
        category: cid,
        configured: Boolean(c.configured),
        activeTransport: c.activeTransport || 'unconfigured',
        capabilities: Array.isArray(c.capabilities) ? c.capabilities : [],
      };
    });
    const connCategories = [...connCatStats.entries()].map(([id, st]) => ({
      id,
      title: connCatMeta.get(id) || id,
      count: st.count,
      configured: st.configured,
    }));

    return {
      skillLibrary: {
        total: (skillRes.counts && skillRes.counts.total) || skillItems.length,
        core: (skillRes.counts && skillRes.counts.core) || 0,
        project: (skillRes.counts && skillRes.counts.project) || 0,
        harness: (skillRes.counts && skillRes.counts.harness) || 0,
        protectedCount,
        warningsCount: (Array.isArray(skillRes.warnings) ? skillRes.warnings.length : 0) +
          (Array.isArray(skillRes.shadowingErrors) ? skillRes.shadowingErrors.length : 0),
        categories: skillCategories,
        items: skillItems,
      },
      connectorLibrary: {
        total: (connRes.counts && connRes.counts.total) || connItems.length,
        configured: (connRes.counts && connRes.counts.configured) || 0,
        unconfigured: (connRes.counts && connRes.counts.unconfigured) || 0,
        transportOrder: Array.isArray(connRes.transportOrder) ? connRes.transportOrder : ['mcp', 'cli', 'rest'],
        byTransport: (connRes.counts && connRes.counts.byTransport) || { mcp: 0, cli: 0, rest: 0, unconfigured: 0 },
        categories: connCategories,
        items: connItems,
      },
    };
  } catch {
    return { skillLibrary: emptySkillLib, connectorLibrary: emptyConnLib };
  }
}

const FALLBACK_ENGINE_ZONES = [
  { id: 'claude', label: 'Claude Code', zone: '.claude', dormant: false },
  { id: 'gemini', label: 'Gemini', zone: '.agents', dormant: false },
  { id: 'opencode', label: 'OpenCode', zone: '.opencode', dormant: false },
  { id: 'zcode', label: 'ZCode', zone: '.zcode', dormant: false },
  { id: 'dsh', label: 'DeepSeek Harness', zone: '.dsh', dormant: false },
  { id: 'qoder', label: 'Qoder', zone: '.qoder', dormant: true },
  { id: 'codex', label: 'Codex', zone: '.codex', dormant: true },
];

function extractMarkdownSummary(text) {
  const raw = String(text || '');
  const lines = raw.split(/\r?\n/);
  let heading = '';
  const bodyLines = [];
  let inCode = false;
  for (const line of lines) {
    const t = line.trim();
    if (t.startsWith('```')) {
      inCode = !inCode;
      continue;
    }
    if (inCode || !t) {
      if (bodyLines.length) break;
      continue;
    }
    if (t.startsWith('#')) {
      if (!heading) heading = t.replace(/^#+\s*/, '').trim();
      continue;
    }
    if (t.startsWith('|') || t.startsWith('---')) {
      if (bodyLines.length) break;
      continue;
    }
    bodyLines.push(t.replace(/^[-*]\s+/, ''));
    if (bodyLines.join(' ').length >= 220) break;
  }
  const picked = bodyLines.length ? bodyLines.join(' ') : heading;
  return cleanInlineText(picked.replace(/\*\*/g, '').replace(/`/g, ''), 240);
}

function resolveSec8ForEngine(projectRoot, zone, id, adapter) {
  const zoneNorm = String(zone || '').replace(/\\/g, '/').replace(/\/+$/, '');
  const zoneSlug = zoneNorm.replace(/^\./, '');
  const candidates = [];
  if (adapter && typeof adapter.engineRulesFile === 'string' && adapter.engineRulesFile.trim()) {
    candidates.push(adapter.engineRulesFile.replace(/\\/g, '/').trim());
  }
  if (zoneNorm) {
    candidates.push(zoneNorm + '/rules/' + id + '-8.md');
    if (zoneSlug && zoneSlug !== id) {
      candidates.push(zoneNorm + '/rules/' + zoneSlug + '-8.md');
    }
    const rulesDir = path.join(projectRoot, zoneNorm, 'rules');
    for (const f of listDirSafe(rulesDir).sort()) {
      if (/-8\.md$/i.test(f)) {
        candidates.push(zoneNorm + '/rules/' + f);
      }
    }
  }
  const seen = new Set();
  for (const rel of candidates) {
    if (!rel || seen.has(rel)) continue;
    seen.add(rel);
    const abs = path.join(projectRoot, rel);
    const st = statSafe(abs);
    if (st && st.isFile()) {
      const content = readIfExists(abs, '');
      const lines = content ? content.replace(/\r?\n$/, '').split(/\r?\n/).length : 0;
      const bytes = Buffer.byteLength(content, 'utf8');
      return {
        sec8Path: rel,
        sec8Exists: true,
        lines,
        bytes,
        summary: extractMarkdownSummary(content),
        content,
      };
    }
  }
  const fallbackPath = candidates[0] || (zoneNorm ? (zoneNorm + '/rules/' + id + '-8.md') : '');
  return {
    sec8Path: fallbackPath,
    sec8Exists: false,
    lines: 0,
    bytes: 0,
    summary: '',
    content: '',
  };
}

function buildEngineLaws(projectRoot, adapters, hooks, wiredHooksSummary) {
  const enginesJson = readJson(path.join(projectRoot, '.forma', 'engines.json'), null);
  const sourceList = (enginesJson && Array.isArray(enginesJson.engines) && enginesJson.engines.length)
    ? enginesJson.engines
    : FALLBACK_ENGINE_ZONES;

  const adapterByZone = new Map();
  const adapterById = new Map();
  for (const a of adapters || []) {
    if (a && a.dir) adapterByZone.set(String(a.dir).replace(/\\/g, '/').replace(/\/+$/, ''), a);
    const aid = engines.idOf(a);
    if (aid && aid !== engines.UNKNOWN) adapterById.set(aid, a);
  }

  const wiredCountByEngine = new Map();
  for (const w of wiredHooksSummary || []) {
    if (w && w.engine) wiredCountByEngine.set(w.engine, Number(w.count || 0));
  }

  const out = [];
  const seenZones = new Set();

  const pushEngine = (entry) => {
    if (!entry || !entry.zone) return;
    const zoneNorm = String(entry.zone).replace(/\\/g, '/').replace(/\/+$/, '');
    if (!zoneNorm || seenZones.has(zoneNorm)) return;
    const zoneAbs = path.join(projectRoot, zoneNorm);
    const st = statSafe(zoneAbs);
    if (!st || !st.isDirectory()) return;
    seenZones.add(zoneNorm);

    const id = String(entry.id || zoneNorm.replace(/^\./, ''));
    const adapter = adapterByZone.get(zoneNorm) || adapterById.get(id) || null;
    const sec8 = resolveSec8ForEngine(projectRoot, zoneNorm, id, adapter);
    const hasAdapter = Boolean(adapter || statSafe(path.join(zoneAbs, 'forma-adapter.cjs')));
    const hasVerifyProfile = Boolean(statSafe(path.join(zoneAbs, 'verify-profile.cjs')));
    const nodeModelsCount = (adapter && adapter.nodeModels && typeof adapter.nodeModels === 'object')
      ? Object.keys(adapter.nodeModels).length
      : 0;

    const engineHooks = (hooks || []).filter((h) =>
      h && (h.engine === id || String(h.path || '').startsWith(zoneNorm + '/'))
    );
    const hooksCount = engineHooks.length;
    const wiredHooksCount = wiredCountByEngine.has(id)
      ? wiredCountByEngine.get(id)
      : engineHooks.filter((h) => h.wired).length;

    out.push({
      id,
      label: String(entry.label || (adapter && (adapter.title || adapter.engine)) || id),
      zone: zoneNorm,
      dormant: Boolean(entry.dormant),
      sec8Path: sec8.sec8Path,
      sec8Exists: sec8.sec8Exists,
      lines: sec8.lines,
      bytes: sec8.bytes,
      summary: sec8.summary,
      content: sec8.content,
      hasAdapter,
      hasVerifyProfile,
      nodeModelsCount,
      hooksCount,
      wiredHooksCount,
    });
  };

  for (const e of sourceList) pushEngine(e);
  for (const a of adapters || []) {
    if (!a || !a.dir) continue;
    pushEngine({
      id: engines.idOf(a),
      label: a.title || a.engine || engines.idOf(a),
      zone: a.dir,
      dormant: false,
    });
  }

  return out;
}

function countFilesRecursive(absDir) {
  let count = 0;
  for (const ent of listDirSafe(absDir, { withFileTypes: true })) {
    if (ent.name === 'node_modules' || ent.name === '.cache') continue;
    const full = path.join(absDir, ent.name);
    if (ent.isDirectory()) count += countFilesRecursive(full);
    else if (ent.isFile()) count += 1;
  }
  return count;
}

function parsePlumbFromProjectMd(projectRoot) {
  const txt = readIfExists(projectFile(projectRoot, 'PROJECT.md'), '');
  let mode = 'local';
  const modeRow = txt.match(/\|[^|\n]*<!--\s*k:routes\.plumb\s*-->[^|\n]*\|([^|\n]*)\|/);
  if (modeRow && modeRow[1]) {
    const mm = modeRow[1].match(/\b(jev|local)\b/i);
    if (mm) mode = mm[1].toLowerCase();
  }
  const pickFloat = (anchor) => {
    const m = txt.match(new RegExp('\\|[^|\\n]*<!--\\s*k:' + anchor.replace(/\./g, '\\.') + '\\s*-->[^|\\n]*\\|\\s*(\\d+(?:\\.\\d+)?)'));
    return m ? Number(m[1]) : null;
  };
  return {
    mode,
    thresholds: {
      localLeader: pickFloat('plumb.local.leader'),
      localGap: pickFloat('plumb.local.gap'),
      jevLeader: pickFloat('plumb.jev.leader'),
      jevGap: pickFloat('plumb.jev.gap'),
      jevNoul: pickFloat('plumb.jev.noul'),
      jevClarity: pickFloat('plumb.jev.clarity'),
    },
  };
}

function buildCoreArsenal(projectRoot) {
  // 1. Native binary (.forma/bin/)
  const binDir = path.join(projectRoot, '.forma', 'bin');
  const binFiles = [];
  for (const f of listDirSafe(binDir).sort()) {
    const abs = path.join(binDir, f);
    const st = statSafe(abs);
    if (!st || !st.isFile()) continue;
    binFiles.push({
      name: f,
      path: '.forma/bin/' + f,
      bytes: st.size,
      sizeKb: Math.max(1, Math.round(st.size / 1024)),
      ext: path.extname(f).replace(/^\./, '').toLowerCase() || 'bin',
    });
  }
  const nativeDisabled = process.env.FORMA_DISABLE_NATIVE === '1'
    || String(process.env.FORMA_DISABLE_NATIVE || '').toLowerCase() === 'true';
  const nativeBin = {
    path: '.forma/bin',
    disabledByEnv: nativeDisabled,
    status: nativeDisabled ? 'disabled' : (binFiles.length > 0 ? 'active' : 'absent'),
    count: binFiles.length,
    files: binFiles,
  };

  // 2. Plumb (.forma/plumb/ + safe mode & thresholds from PROJECT.md)
  const plumbDir = path.join(projectRoot, '.forma', 'plumb');
  const plumbScripts = [];
  for (const f of listDirSafe(plumbDir).sort()) {
    if (/\.(?:test|spec)\.(?:cjs|mjs|js)$/i.test(f)) continue;
    const abs = path.join(plumbDir, f);
    const st = statSafe(abs);
    if (!st || !st.isFile()) continue;
    const hdr = /\.(?:cjs|mjs|js|sh)$/i.test(f) ? extractCommentHeader(readIfExists(abs, '')) : { description: '' };
    plumbScripts.push({
      name: f,
      path: '.forma/plumb/' + f,
      bytes: st.size,
      sizeKb: Math.max(1, Math.round(st.size / 1024)),
      description: hdr.description || ('Plumb script ' + f + '.'),
    });
  }
  const plumbCfg = parsePlumbFromProjectMd(projectRoot);
  const plumb = {
    path: '.forma/plumb',
    mode: plumbCfg.mode,
    thresholds: plumbCfg.thresholds,
    count: plumbScripts.length,
    scripts: plumbScripts,
  };

  // 3. Verify (.forma/verify/ + .forma/install-manifest.json)
  const verifyDir = path.join(projectRoot, '.forma', 'verify');
  const verifyScripts = [];
  for (const f of listDirSafe(verifyDir).sort()) {
    if (/\.(?:test|spec)\.(?:cjs|mjs|js)$/i.test(f)) continue;
    const abs = path.join(verifyDir, f);
    const st = statSafe(abs);
    if (!st || !st.isFile()) continue;
    const isCode = /\.(?:cjs|mjs|js|sh)$/i.test(f);
    const hdr = isCode ? extractCommentHeader(readIfExists(abs, '')) : { description: '' };
    verifyScripts.push({
      name: f,
      path: '.forma/verify/' + f,
      kind: isCode ? 'script' : 'config',
      bytes: st.size,
      sizeKb: Math.max(1, Math.round(st.size / 1024)),
      description: hdr.description || ('Verification artifact ' + f + '.'),
    });
  }
  const manifestAbs = path.join(projectRoot, '.forma', 'install-manifest.json');
  const manifestSt = statSafe(manifestAbs);
  const manifestDoc = manifestSt && manifestSt.isFile() ? readJson(manifestAbs, null) : null;
  const manifest = manifestDoc && typeof manifestDoc === 'object'
    ? {
        present: true,
        path: '.forma/install-manifest.json',
        version: manifestDoc.version || null,
        manifestVersion: manifestDoc.manifestVersion != null ? manifestDoc.manifestVersion : null,
        updatedAt: manifestDoc.updatedAt || manifestDoc.installedAt || (manifestSt ? manifestSt.mtime.toISOString() : null),
        lang: manifestDoc.lang || null,
        template: manifestDoc.template || null,
        enginesCount: Array.isArray(manifestDoc.engines) ? manifestDoc.engines.length : 0,
        filesCount: manifestDoc.files && typeof manifestDoc.files === 'object' ? Object.keys(manifestDoc.files).length : 0,
      }
    : {
        present: false,
        path: '.forma/install-manifest.json',
        version: null,
        manifestVersion: null,
        updatedAt: null,
        lang: null,
        template: null,
        enginesCount: 0,
        filesCount: 0,
      };
  const verify = {
    path: '.forma/verify',
    manifest,
    count: verifyScripts.length + (manifest.present ? 1 : 0),
    scripts: verifyScripts,
  };

  // 4. Extensions (.forma/extensions/ + project/extensions/)
  const sysExtDir = path.join(projectRoot, '.forma', 'extensions');
  const systemExtensions = [];
  for (const f of listDirSafe(sysExtDir).sort()) {
    if (/\.(?:test|spec)\.(?:cjs|mjs|js)$/i.test(f)) continue;
    const abs = path.join(sysExtDir, f);
    const st = statSafe(abs);
    if (!st || !st.isFile()) continue;
    const hdr = /\.(?:cjs|mjs|js|sh)$/i.test(f) ? extractCommentHeader(readIfExists(abs, '')) : { description: '' };
    systemExtensions.push({
      name: f,
      path: '.forma/extensions/' + f,
      bytes: st.size,
      sizeKb: Math.max(1, Math.round(st.size / 1024)),
      description: hdr.description || ('System extension module ' + f + '.'),
    });
  }
  const projectExtensions = [];
  for (const layer of ['custom', 'template']) {
    const layerDir = path.join(projectRoot, 'project', 'extensions', layer);
    for (const ent of listDirSafe(layerDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!ent.isDirectory()) continue;
      const abs = path.join(layerDir, ent.name);
      projectExtensions.push({
        layer,
        name: ent.name,
        path: 'project/extensions/' + layer + '/' + ent.name,
        filesCount: countFilesRecursive(abs),
      });
    }
  }
  const extensions = {
    systemPath: '.forma/extensions',
    projectPath: 'project/extensions',
    system: systemExtensions,
    project: projectExtensions,
    count: systemExtensions.length + projectExtensions.length,
  };

  // 5. Templates (.forma/templates/)
  const tplDir = path.join(projectRoot, '.forma', 'templates');
  const templateItems = [];
  for (const ent of listDirSafe(tplDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const abs = path.join(tplDir, ent.name);
    if (ent.isFile()) {
      const st = statSafe(abs);
      if (!st) continue;
      templateItems.push({
        name: ent.name,
        path: '.forma/templates/' + ent.name,
        kind: path.extname(ent.name).replace(/^\./, '').toLowerCase() || 'file',
        bytes: st.size,
        sizeKb: Math.max(1, Math.round(st.size / 1024)),
      });
    } else if (ent.isDirectory()) {
      templateItems.push({
        name: ent.name,
        path: '.forma/templates/' + ent.name,
        kind: 'dir',
        filesCount: countFilesRecursive(abs),
      });
    }
  }
  const templates = {
    path: '.forma/templates',
    count: templateItems.length,
    items: templateItems,
  };

  // 6. i18n (.forma/i18n/)
  const i18nDir = path.join(projectRoot, '.forma', 'i18n');
  const keysAbs = path.join(i18nDir, 'keys.json');
  const keysDoc = statSafe(keysAbs) ? readJson(keysAbs, null) : null;
  const keysSections = [];
  let keysCount = 0;
  if (keysDoc && typeof keysDoc === 'object') {
    for (const [secName, secVal] of Object.entries(keysDoc)) {
      if (secName.startsWith('_')) continue;
      if (Array.isArray(secVal)) {
        keysSections.push({ name: secName, count: secVal.length });
        keysCount += secVal.length;
      } else if (secVal && typeof secVal === 'object') {
        const cnt = Object.keys(secVal).length;
        keysSections.push({ name: secName, count: cnt });
        keysCount += cnt;
      }
    }
  }
  const i18nModules = [];
  for (const f of listDirSafe(i18nDir).sort()) {
    if (/\.(?:test|spec)\.(?:cjs|mjs|js)$/i.test(f)) continue;
    const abs = path.join(i18nDir, f);
    const st = statSafe(abs);
    if (!st || !st.isFile()) continue;
    const isCode = /\.(?:cjs|mjs|js)$/i.test(f);
    const hdr = isCode ? extractCommentHeader(readIfExists(abs, '')) : { description: '' };
    i18nModules.push({
      name: f,
      path: '.forma/i18n/' + f,
      kind: isCode ? 'module' : 'data',
      bytes: st.size,
      sizeKb: Math.max(1, Math.round(st.size / 1024)),
      description: hdr.description || ('i18n asset ' + f + '.'),
    });
  }
  const i18n = {
    path: '.forma/i18n',
    keysJson: {
      present: Boolean(keysDoc),
      path: '.forma/i18n/keys.json',
      sectionsCount: keysSections.length,
      keysCount,
      sections: keysSections,
    },
    hasNamesCjs: Boolean(statSafe(path.join(i18nDir, 'names.cjs'))),
    hasCliCjs: Boolean(statSafe(path.join(i18nDir, 'cli.cjs'))),
    count: i18nModules.length,
    modules: i18nModules,
  };

  const totalItems = nativeBin.count
    + plumb.count
    + verify.count
    + extensions.count
    + templates.count
    + i18n.count;

  return {
    totalItems,
    subsystemsCount: 6,
    nativeBin,
    plumb,
    verify,
    extensions,
    templates,
    i18n,
  };
}

function buildOperatorPhrases() {
  return [
    {
      id: 'trace-task',
      category: 'audit',
      phraseEn: 'Enable through-line audit for this task: <task>',
      phraseRu: '\u0412\u043a\u043b\u044e\u0447\u0438 \u0441\u043a\u0432\u043e\u0437\u043d\u043e\u0439 \u0430\u0443\u0434\u0438\u0442 \u043d\u0430 \u044d\u0442\u0443 \u0437\u0430\u0434\u0430\u0447\u0443: <\u0437\u0430\u0434\u0430\u0447\u0430>',
      actionEn: 'Enables forma-trace for this card so every visited node and JSON helper returns a self-report in the same single pass.',
      actionRu: '\u0412\u043a\u043b\u044e\u0447\u0430\u0435\u0442 \u0441\u043a\u0432\u043e\u0437\u043d\u043e\u0439 \u0442\u0440\u0430\u0441\u0441\u0438\u0440\u043e\u0432\u0449\u0438\u043a \u043d\u0430 \u044d\u0442\u0443 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0443: \u043a\u0430\u0436\u0434\u044b\u0439 \u0432\u044b\u0437\u0432\u0430\u043d\u043d\u044b\u0439 \u0443\u0437\u0435\u043b \u0438 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a \u0437\u0430 \u0442\u043e\u0442 \u0436\u0435 1 \u043f\u0440\u043e\u0445\u043e\u0434 \u0432\u043e\u0437\u0432\u0440\u0430\u0449\u0430\u0435\u0442 \u0441\u0430\u043c\u043e\u043e\u0442\u0447\u0451\u0442 \u043e \u043f\u043e\u043d\u044f\u0442\u043d\u043e\u0441\u0442\u0438 \u0438\u043d\u0441\u0442\u0440\u0443\u043a\u0446\u0438\u0439 \u0438 \u0442\u0440\u0435\u043d\u0438\u0438.',
      holder: 'forma-trace.cjs --on --scope card-NNN',
    },
    {
      id: 'trace-cycle',
      category: 'audit',
      phraseEn: 'Enable through-line audit for this cycle',
      phraseRu: '\u0412\u043a\u043b\u044e\u0447\u0438 \u0441\u043a\u0432\u043e\u0437\u043d\u043e\u0439 \u0430\u0443\u0434\u0438\u0442 \u043d\u0430 \u044d\u0442\u043e\u0442 \u043a\u0440\u0443\u0433',
      actionEn: 'Enables zero-overhead through-line self-reporting across all tasks and waves of the current cycle.',
      actionRu: '\u0412\u043a\u043b\u044e\u0447\u0430\u0435\u0442 \u0441\u043a\u0432\u043e\u0437\u043d\u043e\u0439 \u0430\u0443\u0434\u0438\u0442 \u043d\u0430 \u0432\u0441\u044e \u0441\u0435\u0440\u0438\u044e \u0437\u0430\u0434\u0430\u0447 \u0442\u0435\u043a\u0443\u0449\u0435\u0433\u043e \u043a\u0440\u0443\u0433\u0430 \u0431\u0435\u0437 \u0434\u043e\u043f\u043e\u043b\u043d\u0438\u0442\u0435\u043b\u044c\u043d\u044b\u0445 \u0432\u044b\u0437\u043e\u0432\u043e\u0432 \u043c\u043e\u0434\u0435\u043b\u0435\u0439.',
      holder: 'forma-trace.cjs --on --scope cycle',
    },
    {
      id: 'trace-canary',
      category: 'audit',
      phraseEn: 'Run the canary through-line stand',
      phraseRu: '\u041f\u0440\u043e\u0433\u043e\u043d\u0438 \u0442\u0435\u0441\u0442\u043e\u0432\u044b\u0439 \u0441\u043a\u0432\u043e\u0437\u043d\u043e\u0439 \u0441\u0442\u0435\u043d\u0434',
      actionEn: 'Runs an isolated 10/10 canary check (5 control nodes + 5 JSON helpers) in temporary storage without touching the live board.',
      actionRu: '\u0417\u0430\u043f\u0443\u0441\u043a\u0430\u0435\u0442 \u0438\u0437\u043e\u043b\u0438\u0440\u043e\u0432\u0430\u043d\u043d\u044b\u0439 \u0434\u0435\u043c\u043e-\u043f\u0440\u043e\u0433\u043e\u043d \u0432\u0441\u0435\u0445 5 \u0443\u0437\u043b\u043e\u0432 \u0438 5 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432 (10/10) \u0432\u043e \u0432\u0440\u0435\u043c\u0435\u043d\u043d\u043e\u0439 \u043f\u0430\u043f\u043a\u0435, \u043d\u0435 \u0442\u0440\u043e\u0433\u0430\u044f \u0436\u0438\u0432\u0443\u044e \u0434\u043e\u0441\u043a\u0443.',
      holder: 'forma-trace.cjs --canary',
    },
    {
      id: 'trace-report',
      category: 'audit',
      phraseEn: 'Show through-line audit report and disable audit',
      phraseRu: '\u041f\u043e\u043a\u0430\u0436\u0438 \u043e\u0442\u0447\u0451\u0442 \u0441\u043a\u0432\u043e\u0437\u043d\u043e\u0433\u043e \u0430\u0443\u0434\u0438\u0442\u0430 \u0438 \u0432\u044b\u043a\u043b\u044e\u0447\u0438 \u0441\u043a\u0432\u043e\u0437\u043d\u043e\u0439 \u0430\u0443\u0434\u0438\u0442',
      actionEn: 'Aggregates recorded node/helper traces (first-pass rate, friction, unclear rules) and turns trace mode off.',
      actionRu: '\u0421\u043e\u0431\u0438\u0440\u0430\u0435\u0442 \u0441\u0432\u043e\u0434\u043d\u044b\u0439 \u043e\u0442\u0447\u0451\u0442 \u043f\u043e \u0432\u0441\u0435\u043c \u043f\u0440\u043e\u0448\u0435\u0434\u0448\u0438\u043c \u0443\u0437\u043b\u0430\u043c (\u043f\u0440\u043e\u0446\u0435\u043d\u0442 \u0441 1-\u0433\u043e \u043f\u0440\u043e\u0445\u043e\u0434\u0430, \u0443\u0437\u043a\u0438\u0435 \u043c\u0435\u0441\u0442\u0430, \u043d\u0435\u044f\u0441\u043d\u043e\u0441\u0442\u0438) \u0438 \u0432\u044b\u043a\u043b\u044e\u0447\u0430\u0435\u0442 \u0442\u0440\u0430\u0441\u0441\u0438\u0440\u043e\u0432\u0449\u0438\u043a.',
      holder: 'forma-trace.cjs --report / --off',
    },
    {
      id: 'trace-mode',
      category: 'audit',
      phraseEn: 'Switch through-line audit mode to <user | audit | dev>',
      phraseRu: '\u041f\u0435\u0440\u0435\u043a\u043b\u044e\u0447\u0438 \u0440\u0435\u0436\u0438\u043c \u0441\u043a\u0432\u043e\u0437\u043d\u043e\u0433\u043e \u0430\u0443\u0434\u0438\u0442\u0430 \u043d\u0430 <user | audit | dev>',
      actionEn: 'Sets k:audit.mode in PROJECT.md: user (default off), audit (always-on with project fixes + scrubbed GitHub Issue recommendation for core), or dev (always-on direct core edits).',
      actionRu: '\u0417\u0430\u0434\u0430\u0451\u0442 k:audit.mode \u0432 PROJECT.md: user (\u043e\u0431\u044b\u0447\u043d\u044b\u0439), audit (\u043f\u043e\u0441\u0442\u043e\u044f\u043d\u043d\u044b\u0439 \u0441 \u043f\u043e\u0447\u0438\u043d\u043a\u043e\u0439 \u043f\u0440\u043e\u0435\u043a\u0442\u0430 \u0438 \u0440\u0435\u043a\u043e\u043c\u0435\u043d\u0434\u0430\u0446\u0438\u0435\u0439 GitHub Issue \u0434\u043b\u044f \u044f\u0434\u0440\u0430) \u0438\u043b\u0438 dev (\u043f\u043e\u0441\u0442\u043e\u044f\u043d\u043d\u044b\u0439 \u0434\u043b\u044f \u043f\u0440\u044f\u043c\u044b\u0445 \u043f\u0440\u0430\u0432\u043e\u043a \u044f\u0434\u0440\u0430).',
      holder: 'forma-trace.cjs --set-mode <user|audit|dev>',
    },
    {
      id: 'card-runner',
      category: 'models',
      phraseEn: 'Use <model> as the executor for this task',
      phraseRu: '\u041d\u0430 \u044d\u0442\u0443 \u0437\u0430\u0434\u0430\u0447\u0443 \u043f\u043e\u0441\u0442\u0430\u0432\u044c \u0438\u0441\u043f\u043e\u043b\u043d\u0438\u0442\u0435\u043b\u0435\u043c <\u043c\u043e\u0434\u0435\u043b\u044c>',
      actionEn: 'Writes the human-selected model or subscription into card ## Kit -> Model (Layer 3 top priority over presets; reactive Broker suggests an analogue if unavailable).',
      actionRu: '\u0417\u0430\u043f\u0438\u0441\u044b\u0432\u0430\u0435\u0442 \u0432\u044b\u0431\u0440\u0430\u043d\u043d\u0443\u044e \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u043e\u043c \u043c\u043e\u0434\u0435\u043b\u044c \u0438\u043b\u0438 \u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0443 \u0432 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0443 (## Kit -> Model, \u043f\u0440\u0438\u043e\u0440\u0438\u0442\u0435\u0442 \u21161 \u043d\u0430\u0434 \u0440\u0435\u0436\u0438\u043c\u0430\u043c\u0438; \u043f\u0440\u0438 \u0441\u0431\u043e\u0435 \u0411\u0440\u043e\u043a\u0435\u0440 \u043f\u0440\u0435\u0434\u043b\u043e\u0436\u0438\u0442 \u0436\u0438\u0432\u043e\u0439 \u0430\u043d\u0430\u043b\u043e\u0433).',
      holder: 'dispatch-node.cjs (Layer 3)',
    },
    {
      id: 'switch-preset',
      category: 'models',
      phraseEn: 'Switch model preset mode to <default | tier2 | tier3 | custom>',
      phraseRu: '\u041f\u0435\u0440\u0435\u043a\u043b\u044e\u0447\u0438 \u0440\u0435\u0436\u0438\u043c \u043c\u043e\u0434\u0435\u043b\u0435\u0439 \u043d\u0430 <1 | 2 | 3 | 4>',
      actionEn: 'Switches between the 4 governed Broker modes (5 nodes + 5 helpers) after human confirmation and syncs role mirrors.',
      actionRu: '\u041f\u0435\u0440\u0435\u043a\u043b\u044e\u0447\u0430\u0435\u0442 \u043e\u0434\u0438\u043d \u0438\u0437 4 \u043d\u0430\u0441\u0442\u0440\u043e\u0435\u043d\u043d\u044b\u0445 \u0440\u0435\u0436\u0438\u043c\u043e\u0432 \u0411\u0440\u043e\u043a\u0435\u0440\u0430 (5 \u0443\u0437\u043b\u043e\u0432 + 5 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432) \u0438 \u0441\u0438\u043d\u0445\u0440\u043e\u043d\u0438\u0437\u0438\u0440\u0443\u0435\u0442 \u0437\u0435\u0440\u043a\u0430\u043b\u0430 \u0440\u043e\u043b\u0435\u0439.',
      holder: 'broker-preset.cjs --set-preset',
    },
    {
      id: 'disconnect-sensors',
      category: 'safety',
      phraseEn: 'Disconnect sensors',
      phraseRu: '\u041e\u0442\u043a\u043b\u044e\u0447\u0438 \u0441\u0435\u043d\u0441\u043e\u0440\u0438\u043a\u0443',
      actionEn: 'Lifts delete-guard or protected-path lock once for one named action, with mandatory record in card ## History (Prohibition 11).',
      actionRu: '\u0420\u0430\u0437\u043e\u0432\u043e \u0441\u043d\u0438\u043c\u0430\u0435\u0442 \u0437\u0430\u0449\u0438\u0442\u0443 delete-guard / \u0437\u0430\u0449\u0438\u0449\u0451\u043d\u043d\u044b\u0445 \u043f\u0443\u0442\u0435\u0439 \u043d\u0430 \u043e\u0434\u043d\u043e \u043d\u0430\u0437\u0432\u0430\u043d\u043d\u043e\u0435 \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0435 \u0441 \u0437\u0430\u043f\u0438\u0441\u044c\u044e \u0432 ## History \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438 (\u0417\u0430\u043f\u0440\u0435\u0442 11).',
      holder: 'guard-delete / Prohibition 11',
    },
    {
      id: 'list-phrases',
      category: 'help',
      phraseEn: 'Show operator command phrases',
      phraseRu: '\u041f\u043e\u043a\u0430\u0436\u0438 \u0434\u0435\u0436\u0443\u0440\u043d\u044b\u0435 \u0444\u0440\u0430\u0437\u044b',
      actionEn: 'Prints the canonical list of operator trigger phrases and how to invoke test stands, audits, or overrides in chat.',
      actionRu: '\u0412\u044b\u0432\u043e\u0434\u0438\u0442 \u0432 \u0447\u0430\u0442 \u043f\u0430\u043c\u044f\u0442\u043a\u0443 \u0441\u043e \u0432\u0441\u0435\u043c\u0438 \u0434\u0435\u0436\u0443\u0440\u043d\u044b\u043c\u0438 \u0444\u0440\u0430\u0437\u0430\u043c\u0438 \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u0430 \u0434\u043b\u044f \u0443\u043f\u0440\u0430\u0432\u043b\u0435\u043d\u0438\u044f \u0430\u0443\u0434\u0438\u0442\u043e\u043c, \u0440\u0435\u0436\u0438\u043c\u0430\u043c\u0438 \u043c\u043e\u0434\u0435\u043b\u0435\u0439 \u0438 \u0437\u0430\u0449\u0438\u0442\u043e\u0439.',
      holder: 'intent.md',
    },
  ];
}

module.exports = {
  collectFormaAndProject,
  parseProjectMeta,
  parseReleases,
  runHygieneCheck,
  parseGuardEvents,
  buildSkillsCatalog,
  buildSkillsSummary,
  buildSkillsPolicy,
  resolveCanonicalRolesDir,
  resolveCanonicalOnDemandDir,
  resolveSec8ForEngine,
  maskHomePath,
  computeSkillConsumers,
  buildConnectorsCatalog,
  buildScriptsAndHooks,
  buildEngineLaws,
  buildCoreArsenal,
  buildForma,
  buildOperatorPhrases,
  buildActivePreset,
  parseModelParts,
  buildAdapters,
};
