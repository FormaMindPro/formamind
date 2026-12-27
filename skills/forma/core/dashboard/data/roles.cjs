'use strict';

/**
 * The "Roles" tab: unified catalog of Run roles (core/engine + project/extensions)
 * paired with usage statistics computed from board cards (.devtool/features/**).
 * ASCII only (prohibition 19).
 */

const fs = require('fs');
const path = require('path');
const engines = require('../lib/engines.cjs');
const { cardFiles, field, parseFlatFrontmatter, zone } = require('../lib/card.cjs');
const { epicNumFromString } = require('./routes.cjs');
const i18n = require('../../i18n/index.cjs');

const ROLE_LINE_RE = new RegExp('^\\s*(?:' + i18n.alt('kit.role') + '):\\s*(.+)$', 'mi');
const TICKED_RE = /`([A-Za-z0-9][A-Za-z0-9._-]*)`/g;
const ATTEMPT_RE = new RegExp('^\\s*-\\s*`Run`,\\s*(\\d{4}-\\d{2}-\\d{2}):\\s*(?:' + i18n.alt('hist.attempt') + ')', 'gmi');
const DELTA_RE = /^\s*-\s*`Kit`,\s*(\d{4}-\d{2}-\d{2}):.*?\brole (created|extended):\s*([A-Za-z0-9][A-Za-z0-9._-]*)/gmi;
const DATE_RE = /^\s*-\s*`[^`]+`,\s*(\d{4}-\d{2}-\d{2}):/gm;

function splitList(raw) {
  const s = String(raw || '').trim();
  if (!s || s.toLowerCase() === 'none') return [];
  return s.split(/,\s*/).map((x) => x.trim()).filter(Boolean);
}

function readRoleFile(filePath, meta) {
  let text = '';
  try { text = fs.readFileSync(filePath, 'utf8'); } catch { return null; }
  const [fm] = parseFlatFrontmatter(text);
  const name = fm.name || path.basename(filePath, '.md');
  if (name === 'run') return null; // base template, not an assignable role
  const desc = (fm.description || '').trim();
  const tools = splitList(fm.tools);
  const skills = splitList(fm.skills);
  return {
    name,
    description: desc,
    model: fm.model || null,
    tier: fm.tier || null,
    effort: fm.effort || null,
    skills,
    toolCount: tools.length,
    layer: meta.layer,
    engine: meta.engine,
    file: meta.rel,
  };
}

function collectExtensionRoles(root, byName) {
  const extRoot = path.join(root, 'project', 'extensions');
  let lvl1 = [];
  try { lvl1 = fs.readdirSync(extRoot, { withFileTypes: true }); } catch { return; }
  for (const d1 of lvl1) {
    if (!d1.isDirectory()) continue;
    const layer = d1.name === 'template' || d1.name === 'custom' ? d1.name : 'custom';
    const directDir = path.join(extRoot, d1.name, 'agents', 'run');
    if (fs.existsSync(directDir)) {
      addDirRoles(root, directDir, { layer, engine: 'shared' }, byName);
    }
    let lvl2 = [];
    try { lvl2 = fs.readdirSync(path.join(extRoot, d1.name), { withFileTypes: true }); } catch { lvl2 = []; }
    for (const d2 of lvl2) {
      if (!d2.isDirectory()) continue;
      const nestedDir = path.join(extRoot, d1.name, d2.name, 'agents', 'run');
      if (fs.existsSync(nestedDir)) {
        addDirRoles(root, nestedDir, { layer, engine: d2.name }, byName);
      }
    }
  }
}

function addDirRoles(root, dirPath, meta, byName) {
  let entries = [];
  try { entries = fs.readdirSync(dirPath, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    if (!e.isFile() || !e.name.endsWith('.md')) continue;
    const abs = path.join(dirPath, e.name);
    const rel = path.relative(root, abs).split(path.sep).join('/');
    const parsed = readRoleFile(abs, { ...meta, rel });
    if (!parsed) continue;
    const existing = byName.get(parsed.name);
    if (!existing) {
      byName.set(parsed.name, {
        ...parsed,
        engines: parsed.engine ? [parsed.engine] : [],
        files: [parsed.file],
      });
    } else {
      if (parsed.engine && !existing.engines.includes(parsed.engine)) existing.engines.push(parsed.engine);
      if (!existing.files.includes(parsed.file)) existing.files.push(parsed.file);
      // Prefer extension layer label (template/custom) over core mirror
      if (existing.layer === 'core' && parsed.layer !== 'core') existing.layer = parsed.layer;
      if (!existing.description && parsed.description) existing.description = parsed.description;
      if (!existing.model && parsed.model) existing.model = parsed.model;
      if (!existing.tier && parsed.tier) existing.tier = parsed.tier;
      if (!existing.effort && parsed.effort) existing.effort = parsed.effort;
      if (!existing.skills.length && parsed.skills.length) existing.skills = parsed.skills;
    }
  }
}

function extractKitRoles(kitText) {
  const m = ROLE_LINE_RE.exec(kitText || '');
  if (!m) return [];
  const line = m[1] || '';
  const out = [];
  let t;
  TICKED_RE.lastIndex = 0;
  while ((t = TICKED_RE.exec(line)) !== null) {
    if (t[1] !== 'run' && !out.includes(t[1])) out.push(t[1]);
  }
  if (!out.length) {
    const bare = line.trim().match(/^([a-z][a-z0-9-]+)$/);
    if (bare && bare[1] !== 'run') out.push(bare[1]);
  }
  return out;
}

function emptyStats() {
  return {
    usesTotal: 0,
    usesDone: 0,
    usesLive: 0,
    directCount: 0,
    kitCount: 0,
    createdCount: 0,
    extendedCount: 0,
    attemptsCount: 0,
    lastUsed: null,
  };
}

function bumpDate(stats, day) {
  if (!day) return;
  if (!stats.lastUsed || day > stats.lastUsed) stats.lastUsed = day;
}

function buildRoles(root) {
  const byName = new Map();

  // 1. Engine adapters' Run roles
  let adapters = [];
  try { adapters = engines.loadAdapters(root); } catch { adapters = []; }
  for (const adapter of adapters) {
    const engId = engines.idOf(adapter);
    try {
      const relDir = engines.sourcesOf(adapter).runRolesDir;
      if (relDir) addDirRoles(root, engines.resolveRel(root, relDir), { layer: 'core', engine: engId }, byName);
    } catch { /* adapter without runRolesDir */ }
  }

  // 2. Project extensions (template / custom)
  collectExtensionRoles(root, byName);

  // Ensure stats bucket for every known role
  const statsByRole = new Map();
  for (const name of byName.keys()) statsByRole.set(name, emptyStats());

  const ensureStat = (name) => {
    if (!statsByRole.has(name)) statsByRole.set(name, emptyStats());
    return statsByRole.get(name);
  };

  let totalDirectUses = 0;
  let totalKitUses = 0;

  // 3. Scan board cards for usage & Kit deltas
  for (const file of cardFiles(root, /^card-\d+.*\.md$/)) {
    let text = '';
    try { text = fs.readFileSync(file, 'utf8'); } catch { continue; }
    const status = String(field(text, 'status') || '').trim();
    const isDone = status === 'done';
    const epicNum = epicNumFromString(field(text, 'epic'));

    const kitBody = zone(text, 'kit');
    const histBody = zone(text, 'history');
    const hasKitHist = /^\s*-\s*`Kit`,/mi.test(histBody);
    const isKit = epicNum === 3 || hasKitHist;
    const isDirect = !isKit && (epicNum === 7 || epicNum === 9 || /^\s*-\s*`(?:Plumb|Run)`,/mi.test(histBody));

    // Last date on this card
    let cardLastDay = null;
    DATE_RE.lastIndex = 0;
    let dm;
    while ((dm = DATE_RE.exec(histBody)) !== null) {
      if (!cardLastDay || dm[1] > cardLastDay) cardLastDay = dm[1];
    }
    if (!cardLastDay) {
      const cd = (text.match(/^created:\s*"?(\d{4}-\d{2}-\d{2})/m) || [])[1] || null;
      cardLastDay = cd;
    }

    // Count Run attempts in History
    let attemptsOnCard = 0;
    ATTEMPT_RE.lastIndex = 0;
    while (ATTEMPT_RE.exec(histBody) !== null) attemptsOnCard += 1;

    // Count Kit role created / extended markers
    DELTA_RE.lastIndex = 0;
    let km;
    while ((km = DELTA_RE.exec(histBody)) !== null) {
      const kind = km[2].toLowerCase();
      const roleName = km[3];
      const st = ensureStat(roleName);
      if (kind === 'created') st.createdCount += 1;
      else if (kind === 'extended') st.extendedCount += 1;
      bumpDate(st, km[1]);
    }

    // Assigned roles in ## Kit
    const assigned = extractKitRoles(kitBody);
    for (const roleName of assigned) {
      const st = ensureStat(roleName);
      st.usesTotal += 1;
      if (isDone) st.usesDone += 1;
      else st.usesLive += 1;
      if (isDirect) {
        st.directCount += 1;
        totalDirectUses += 1;
      } else if (isKit) {
        st.kitCount += 1;
        totalKitUses += 1;
      }
      st.attemptsCount += attemptsOnCard;
      bumpDate(st, cardLastDay);
    }
  }

  // Build final role list (catalog roles first, plus any historical-only roles if used)
  const roles = [];
  for (const [name, info] of byName.entries()) {
    const st = statsByRole.get(name) || emptyStats();
    roles.push({
      name,
      description: info.description,
      model: info.model,
      tier: info.tier,
      effort: info.effort,
      skills: info.skills,
      toolCount: info.toolCount,
      layer: info.layer,
      engines: info.engines,
      files: info.files,
      inCatalog: true,
      ...st,
    });
  }

  // Sort default: most used first, then alphabetically
  roles.sort((a, b) => (b.usesTotal - a.usesTotal) || a.name.localeCompare(b.name));

  const totalRoles = roles.length;
  const usedRoles = roles.filter((r) => r.usesTotal > 0).length;
  const unusedRoles = totalRoles - usedRoles;
  const customRoles = roles.filter((r) => r.layer === 'custom' || r.layer === 'template').length;
  const totalUses = roles.reduce((acc, r) => acc + r.usesTotal, 0);
  const routeTracked = totalDirectUses + totalKitUses;
  const directPct = routeTracked > 0 ? Math.round((totalDirectUses * 100) / routeTracked) : 0;

  return {
    summary: {
      totalRoles,
      usedRoles,
      unusedRoles,
      customRoles,
      totalUses,
      directUses: totalDirectUses,
      kitUses: totalKitUses,
      directPct,
    },
    roles,
  };
}

module.exports = { buildRoles, extractKitRoles };
