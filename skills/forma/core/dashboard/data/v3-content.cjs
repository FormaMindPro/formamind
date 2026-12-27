'use strict';

/**
 * V3 Content collector (.forma/dashboard/data/v3-content.cjs).
 *
 * Dynamically collects graphs, goals & interviews, production stream/assets/chains,
 * and documentation/experience/ADR catalogs for any Forma workspace.
 * Pure Node.js CJS, zero external dependencies, strict ASCII (Prohibition 19),
 * zero project-specific traces (Prohibition 16), zero secret reads (Prohibition 15).
 */

const fs = require('fs');
const path = require('path');

const { readJson, readIfExists, projectFile } = require('../lib/fs.cjs');
const { pathUnder } = require('../lib/http-guards.cjs');
const cardLib = require('../lib/card.cjs');
const { buildGraphify, graphsBuilt } = require('./graphify.cjs');
const { readInterview } = require('./interview.cjs');
const { readIdea, readPictureText, readAnswers } = require('./interview-files.cjs');
const { buildDocs: buildLegacyDocs } = require('./docs.cjs');
const { buildChain } = require('./chain.cjs');
const {
  loadBoardsConfig,
  buildEpicLaneSet,
  isLaneLabel,
  isProductGoalLabel,
  extractGoalSlug,
  extractForGoals,
} = require('./v3-board-economy.cjs');

// ---- safe filesystem helpers --------------------------------------------------------------------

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

function readTextSafe(root, relOrAbs, fallback) {
  const abs = path.isAbsolute(relOrAbs) ? relOrAbs : path.join(root, relOrAbs);
  const txt = readIfExists(abs, null);
  return txt === null ? fallback : txt;
}

function readJsonSafe(root, relOrAbs, fallback) {
  const abs = path.isAbsolute(relOrAbs) ? relOrAbs : path.join(root, relOrAbs);
  return readJson(abs, fallback);
}

function readJsonlSafe(root, relOrAbs) {
  const txt = readTextSafe(root, relOrAbs, '');
  if (!txt) return [];
  const out = [];
  for (const line of txt.split(/\r?\n/)) {
    const s = line.trim();
    if (!s) continue;
    try {
      out.push(JSON.parse(s));
    } catch {
      continue;
    }
  }
  return out;
}

function relFromRoot(root, absPath) {
  return path.relative(root, absPath).replace(/\\/g, '/');
}

function firstHeading(mdText, fallback) {
  const m = String(mdText || '').match(/^#\s+(.+)$/m);
  return m ? m[1].replace(/\*\*/g, '').replace(/`/g, '').trim() : fallback;
}

function cleanExcerpt(mdText, maxLen) {
  const cleaned = String(mdText || '')
    .replace(/^---[\s\S]*?---\r?\n?/, '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/^#+\s+/gm, '')
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!maxLen || cleaned.length <= maxLen) return cleaned;
  return cleaned.slice(0, maxLen - 1).trimEnd() + '\u2026';
}

function deriveProjectName(projectRoot) {
  const projTxt = readIfExists(projectFile(projectRoot, 'PROJECT.md'), '');
  if (projTxt) {
    const h = firstHeading(projTxt, '');
    if (h) return h.replace(/^Project\s*[:\u00b7\-]\s*/i, '').trim();
  }
  return path.basename(path.resolve(projectRoot)) || 'project';
}

// ---- lightweight card fallback (when ctx.cards is not provided) ---------------------------------

function loadCardsFallback(projectRoot) {
  const boardsCfg = loadBoardsConfig(projectRoot);
  const epicLaneSet = buildEpicLaneSet(boardsCfg);
  const files = cardLib.cardFiles(projectRoot, (name) => name.startsWith('card-') && name.endsWith('.md'));
  const cards = [];
  for (const fp of files) {
    const md = readIfExists(fp, '');
    if (!md) continue;
    const fm = cardLib.parseFrontmatter(md) || {};
    const labels = Array.isArray(fm.labels) ? fm.labels : cardLib.labelsOf(md);
    const base = path.basename(fp, '.md');
    const codeM = /^(card-\d+)/i.exec(base);
    const id = codeM ? codeM[1].toLowerCase() : base;
    const num = Number((id.match(/\d+/) || [0])[0]);
    const isDone = fp.includes(path.sep + 'done' + path.sep) || String(fm.status || '').toLowerCase() === 'done';
    const status = isDone ? 'done' : String(fm.status || 'backlog').toLowerCase();
    const titleRaw = cardLib.cardTitle(md) || base;
    const title = String(titleRaw).replace(/^card-\d+\s*[\u00b7\-:\s]+/i, '').trim();
    const laneLabel = labels.find((l) => isLaneLabel(l, epicLaneSet)) || null;
    const goalLabel = labels.find((l) => isProductGoalLabel(l, epicLaneSet)) || null;
    const forGoals = extractForGoals(labels);
    const taskZone = cardLib.zone(md, 'task') || '';
    const kindRaw = (taskZone.split('|')[0] || '').trim().replace(/^.*[\u00b7:]/, '').trim() || null;
    const isGoalTag = Boolean(goalLabel) || Boolean(kindRaw && kindRaw.toLowerCase() === 'goal');
    let fromCard = null;
    const after = [];
    for (const l of labels) {
      const s = String(l).trim();
      const ml = /^from-card-(\d+)$/i.exec(s);
      if (ml && ('card-' + ml[1]) !== id && !fromCard) {
        fromCard = 'card-' + ml[1];
      }
      const ma = /^after-card-(\d+)$/i.exec(s);
      if (ma && ('card-' + ma[1]) !== id) {
        after.push('card-' + ma[1]);
      }
    }
    const histZone = cardLib.zone(md, 'history') || '';
    const histLines = histZone.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.startsWith('- '));
    let returns = 0;
    for (const l of histLines) {
      if (/\b(?:return(?:ed|s)?|not passed)\b|\u0432\u043e\u0437\u0432\u0440\u0430\u0442|\u043d\u0435 \u043f\u0440\u043e\u0439\u0434\u0435\u043d/i.test(l)) {
        returns += 1;
      }
    }
    cards.push({
      id,
      num,
      title,
      status,
      assignee: fm.assignee ? String(fm.assignee).trim() : null,
      labels,
      isDone,
      isGoalTag,
      laneLabel,
      goalLabel,
      forGoals,
      kind: kindRaw,
      fromCard,
      after,
      blocks: [],
      children: [],
      descendants: [],
      goalOf: [...forGoals],
      returns,
    });
  }
  const byId = new Map(cards.map((c) => [c.id, c]));
  for (const c of cards) {
    if (c.fromCard && byId.has(c.fromCard)) byId.get(c.fromCard).children.push(c.id);
    for (const dep of c.after) {
      if (byId.has(dep) && !byId.get(dep).blocks.includes(c.id)) byId.get(dep).blocks.push(c.id);
    }
  }
  cards.sort((a, b) => (b.num - a.num) || a.id.localeCompare(b.id));
  return cards;
}

function resolveCards(projectRoot, ctx) {
  if (ctx && Array.isArray(ctx.cards)) return ctx.cards;
  return loadCardsFallback(projectRoot);
}

// ---- 1. Graphs & Resources ----------------------------------------------------------------------

const GRAPH_META = {
  central: { code: 'G0', title: '\u0426\u0435\u043d\u0442\u0440\u0430\u043b\u044c\u043d\u044b\u0439 \u0433\u0440\u0430\u0444', node: 'Core', desc: '\u0421\u0432\u043e\u0434\u043d\u044b\u0439 \u0433\u0440\u0430\u0444 \u0432\u0441\u0435\u0445 \u0441\u0432\u044f\u0437\u0435\u0439 \u043f\u0440\u043e\u0435\u043a\u0442\u0430' },
  goals: { code: 'G1', title: '\u0413\u0440\u0430\u0444 \u0446\u0435\u043b\u0435\u0439', node: 'Intent', desc: 'ROADMAP, \u044d\u043f\u0438\u043a\u0438 \u0438 \u043f\u043e\u0434\u0446\u0435\u043b\u0438' },
  arsenal: { code: 'G2', title: '\u0413\u0440\u0430\u0444 \u0430\u0440\u0441\u0435\u043d\u0430\u043b\u0430', node: 'Kit', desc: '\u0420\u043e\u043b\u0438, \u0441\u043a\u0438\u043b\u043b\u044b, \u0438\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442\u044b \u0438 \u043c\u043e\u0434\u0435\u043b\u0438' },
  structure: { code: 'G3', title: '\u0413\u0440\u0430\u0444 \u0441\u0442\u0440\u0443\u043a\u0442\u0443\u0440\u044b', node: 'Archivist', desc: '\u0417\u043e\u043d\u044b \u043f\u0440\u043e\u0435\u043a\u0442\u0430 \u0438 \u043a\u0430\u0442\u0430\u043b\u043e\u0433\u0438 \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u0438' },
  resources: { code: 'G4', title: '\u0413\u0440\u0430\u0444 \u0440\u0435\u0441\u0443\u0440\u0441\u043e\u0432', node: 'Describer', desc: '\u0420\u0435\u0435\u0441\u0442\u0440 \u0430\u043a\u0442\u0438\u0432\u043e\u0432 project/resources/_assets.json' },
  board: { code: 'G5', title: '\u0413\u0440\u0430\u0444 \u0434\u043e\u0441\u043a\u0438', node: 'Spec', desc: '\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0438, \u0432\u043e\u043b\u043d\u044b \u0438 \u0446\u0435\u043f\u043e\u0447\u043a\u0438 \u0437\u0430\u0432\u0438\u0441\u0438\u043c\u043e\u0441\u0442\u0435\u0439' },
  manual: { code: 'G6', title: '\u0413\u0440\u0430\u0444 \u043c\u0430\u043d\u0443\u0430\u043b\u0430', node: 'Archivist', desc: '\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f \u043f\u0440\u043e\u0442\u043e\u043a\u043e\u043b\u0430 .forma/manual' },
  project: { code: 'G7', title: '\u0413\u0440\u0430\u0444 \u043f\u0440\u043e\u0435\u043a\u0442\u0430', node: 'Intent', desc: 'PROJECT.md, VARS, ADR, \u043e\u043f\u044b\u0442 \u0438 \u043a\u043e\u043d\u0444\u0438\u0433\u0438' },
  engine: { code: 'G8', title: '\u0413\u0440\u0430\u0444 \u0434\u0432\u0438\u0436\u043a\u0430', node: 'Executor', desc: '\u0421\u043a\u0440\u0438\u043f\u0442\u044b, \u0445\u0443\u043a\u0438, \u043f\u0440\u0430\u0432\u0438\u043b\u0430 \u0438 \u0430\u0434\u0430\u043f\u0442\u0435\u0440\u044b .forma' },
  site: { code: 'G9', title: '\u0413\u0440\u0430\u0444 \u0441\u0430\u0439\u0442\u0430', node: 'Describer', desc: '\u0421\u0442\u0440\u0430\u043d\u0438\u0446\u044b \u0438 \u0441\u0432\u044f\u0437\u0438 \u0441\u0430\u0439\u0442\u0430 \u043f\u0440\u043e\u0435\u043a\u0442\u0430' },
};

const GRAPH_ORDER = ['goals', 'arsenal', 'structure', 'resources', 'board', 'manual', 'project', 'engine', 'site', 'central'];

function sampleGraphNodes(nodes, limit, edges) {
  const degreeMap = new Map();
  if (Array.isArray(edges)) {
    for (const e of edges) {
      if (!e) continue;
      const s = String(e.source || e.from || '');
      const t = String(e.target || e.to || '');
      if (s) degreeMap.set(s, (degreeMap.get(s) || 0) + 1);
      if (t) degreeMap.set(t, (degreeMap.get(t) || 0) + 1);
    }
  }

  const ranked = nodes.slice().sort((a, b) => {
    const da = degreeMap.get(String((a && a.id) || '')) || 0;
    const db = degreeMap.get(String((b && b.id) || '')) || 0;
    return db - da;
  });

  const items = [];
  const seenTypes = new Set();
  const seenIds = new Set();

  const toItem = (n) => {
    const id = String((n && n.id) || '');
    const label = String((n && (n.label || n.name || n.id)) || '').slice(0, 96);
    const type = String((n && n.type) || 'node');
    const sourceFile = String((n && n.source_file) || '').slice(0, 120);
    const p = String((n && (n.path || n.source_file)) || '').slice(0, 120);
    return {
      id,
      label,
      name: label || id,
      type,
      group: type,
      path: p,
      source_file: sourceFile || p,
      degree: degreeMap.get(id) || 0,
      meta: p,
      status: (n && n.status) || null,
    };
  };

  for (const n of ranked) {
    if (items.length >= limit) break;
    const t = String((n && n.type) || 'node');
    if (seenTypes.size < 8 && seenTypes.has(t) && items.length < Math.floor(limit * 2 / 3)) continue;
    seenTypes.add(t);
    const item = toItem(n);
    seenIds.add(item.id);
    items.push(item);
  }
  for (const n of ranked) {
    if (items.length >= limit) break;
    const id = String((n && n.id) || '');
    if (seenIds.has(id)) continue;
    seenIds.add(id);
    items.push(toItem(n));
  }
  return items;
}

function sampleGraphEdges(edges, itemIds, limit) {
  if (!Array.isArray(edges) || !edges.length || !itemIds || !itemIds.size) return { edges: [], truncated: false };
  const out = [];
  for (const e of edges) {
    if (!e) continue;
    const s = String(e.source || e.from || '');
    const t = String(e.target || e.to || '');
    if (itemIds.has(s) && itemIds.has(t)) {
      out.push({ source: s, target: t, relation: String(e.relation || e.type || 'rel') });
      if (out.length >= limit) return { edges: out, truncated: true };
    }
  }
  return { edges: out, truncated: out.length < edges.length && edges.length > limit };
}

function buildGraphs(projectRoot) {
  let graphifyBundle = { graphify: null, graphifyPending: null, graphifyByCorpus: {} };
  let builtMap = {};
  try {
    graphifyBundle = buildGraphify(projectRoot);
  } catch {
    graphifyBundle = { graphify: null, graphifyPending: null, graphifyByCorpus: {} };
  }
  try {
    builtMap = graphsBuilt(projectRoot);
  } catch {
    builtMap = {};
  }

  const graphsRoot = path.join(projectRoot, '.forma', 'living', 'graphs');
  const discovered = listDirSafe(graphsRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);
  const ids = [...new Set(GRAPH_ORDER.concat(discovered))];

  const catalog = [];
  for (const id of ids) {
    const dir = path.join(graphsRoot, id);
    const gj = path.join(dir, 'graph.json');
    const gh = path.join(dir, 'graph.html');
    const st = statSafe(gj);
    const ghSt = statSafe(gh);
    const g = readJsonSafe(projectRoot, gj, null);
    if (!g || typeof g !== 'object') continue;

    const nodes = Array.isArray(g.nodes) ? g.nodes : [];
    const edges = Array.isArray(g.edges) ? g.edges : (Array.isArray(g.links) ? g.links : []);
    const nodeTypes = {};
    for (const n of nodes) {
      const t = String((n && n.type) || 'other');
      nodeTypes[t] = (nodeTypes[t] || 0) + 1;
    }

    const htmlExists = Boolean(builtMap[id] || ghSt);
    const htmlBuilt = ghSt ? new Date(ghSt.mtimeMs).toISOString().slice(0, 16) : null;
    const htmlStale = Boolean(htmlExists && st && ghSt && ghSt.mtimeMs + 1000 < st.mtimeMs);
    const corpusInfo = (graphifyBundle.graphifyByCorpus && graphifyBundle.graphifyByCorpus[id]) || null;
    const meta = GRAPH_META[id] || { code: id.toUpperCase(), title: id, node: 'Describer', desc: '' };
    const sampledItems = sampleGraphNodes(nodes, 24, edges);
    const sampledIds = new Set(sampledItems.map((it) => it.id));
    const sampledEdges = sampleGraphEdges(edges, sampledIds, 60);

    catalog.push({
      id,
      code: meta.code,
      title: meta.title,
      node: meta.node,
      count: nodes.length,
      indexed: nodes.length,
      edgesCount: edges.length,
      path: '.forma/living/graphs/' + id + '/graph.json',
      htmlPath: htmlExists ? ('/graphs/' + id + '/graph.html') : null,
      htmlExists,
      htmlBuilt,
      htmlStale,
      built: g.built ? String(g.built).slice(0, 16) : null,
      sizeKb: st ? Math.round(st.size / 1024) : 0,
      stale: corpusInfo ? corpusInfo.stale : null,
      runCount: corpusInfo ? corpusInfo.runCount : 0,
      desc: meta.desc,
      nodeTypes,
      items: sampledItems,
      edges: sampledEdges.edges,
      edgesTruncated: sampledEdges.truncated,
    });
  }

  const assetsDoc = readJsonSafe(projectRoot, 'project/resources/_assets.json', { entries: {} });
  const assetEntries = Object.values((assetsDoc && assetsDoc.entries) || {});
  const byClass = {};
  const byState = {};
  let orphanCount = 0;
  let undescribedCount = 0;
  for (const e of assetEntries) {
    const c = String((e && e.class) || 'other');
    const s = String((e && e.state) || 'unknown');
    byClass[c] = (byClass[c] || 0) + 1;
    byState[s] = (byState[s] || 0) + 1;
    if (s === '\u0431\u0435\u0441\u0445\u043e\u0437\u043d\u044b\u0439' || s === 'orphan') orphanCount += 1;
    if (!e || !e.description) undescribedCount += 1;
  }
  const sortDoc = readJsonSafe(projectRoot, 'project/resources/_sort.json', { count: {} });

  return {
    catalog,
    totalResources: assetEntries.length,
    byClass,
    byState,
    orphanCount,
    undescribedCount,
    describerQueue: undescribedCount,
    sortCounts: (sortDoc && sortDoc.count) || {},
    graphify: graphifyBundle.graphify,
    graphifyPending: graphifyBundle.graphifyPending,
    graphifyByCorpus: graphifyBundle.graphifyByCorpus,
    graphsBuilt: builtMap,
  };
}

// ---- 2. Goals (#goal) & Interviews --------------------------------------------------------------

function flattenPictureTree(nodes, out, depth) {
  const list = Array.isArray(nodes) ? nodes : (nodes ? [nodes] : []);
  const d = depth || 0;
  for (const n of list) {
    if (!n || typeof n !== 'object') continue;
    const prefix = n.from ? String(n.from).toUpperCase() : 'PLAN';
    out.push({
      q: prefix + ' \u00b7 ' + String(n.id || ('item-' + (out.length + 1))),
      a: String(n.label || ''),
      tag: n.kind === 'said'
        ? '\u043f\u043e\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043d\u043e'
        : (n.kind === 'guess' ? '\u0434\u043e\u0433\u0430\u0434\u043a\u0430' : '\u043e\u0442\u043a\u0440\u044b\u0442\u043e'),
      role: n.role || 'intent',
      depth: d,
    });
    if (Array.isArray(n.children) && n.children.length) {
      flattenPictureTree(n.children, out, d + 1);
    }
  }
}

const BRIEF_DIR_REL = 'project/brief';
const MAX_BRIEF_COVER_BYTES = 80000;
const BRIEF_COVER_EXTS = new Set(['.webp', '.jpg', '.jpeg', '.png']);

const SYSTEM_INTERVIEW_CATEGORIES = [
  {
    id: 'brief',
    title: { ru: '\u0417\u0430\u043c\u044b\u0441\u0435\u043b \u0438 \u0431\u0440\u0438\u0444', en: 'Brief & Idea' },
    system: true,
    order: 1,
    files: ['idea.md', 'README.md'],
  },
  {
    id: 'core-interview',
    title: { ru: '\u041e\u0441\u043d\u043e\u0432\u043d\u043e\u0435 \u0438\u043d\u0442\u0435\u0440\u0432\u044c\u044e', en: 'Core Interview' },
    system: true,
    order: 2,
    files: ['interview.md', 'history.md'],
  },
  {
    id: 'vision',
    title: { ru: '\u041c\u0438\u0441\u0441\u0438\u044f \u0438 \u043a\u0430\u0440\u0442\u0438\u043d\u0430', en: 'Vision & Picture' },
    system: true,
    order: 3,
    files: ['picture.md'],
  },
  {
    id: 'product',
    title: { ru: '\u041f\u0440\u043e\u0434\u0443\u043a\u0442 \u0438 \u043f\u043e\u0437\u0438\u0446\u0438\u043e\u043d\u0438\u0440\u043e\u0432\u0430\u043d\u0438\u0435', en: 'Product & Positioning' },
    system: true,
    order: 4,
    files: ['landing-prompt.md'],
  },
  {
    id: 'other',
    title: { ru: '\u041f\u0440\u043e\u0447\u0435\u0435 \u0438 \u0440\u0435\u0444\u0435\u0440\u0435\u043d\u0441\u044b', en: 'Other & References' },
    system: true,
    order: 5,
    files: ['reference.md'],
  },
];

const SYSTEM_FILE_CATEGORY = new Map();
const SYSTEM_FILE_ORDER = [];
for (const cat of SYSTEM_INTERVIEW_CATEGORIES) {
  for (const fname of cat.files) {
    SYSTEM_FILE_CATEGORY.set(fname, cat.id);
    SYSTEM_FILE_ORDER.push(fname);
  }
}
const SYSTEM_CATEGORY_IDS = new Set(SYSTEM_INTERVIEW_CATEGORIES.map((c) => c.id));
const IV_GOAL_FILES = new Set(['idea.md', 'readme.md', 'interview.md', 'picture.md']);
const IV_GOAL_CATS = new Set(['brief', 'core-interview', 'vision']);

function unquoteYamlScalar(raw) {
  const s = String(raw || '').trim();
  if (!s || s === 'null' || s === '~') return '';
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  return s;
}

function normalizeStringList(val) {
  if (Array.isArray(val)) return val.map((v) => unquoteYamlScalar(v)).filter(Boolean);
  if (typeof val === 'string' && val.trim()) {
    return val.split(',').map((v) => unquoteYamlScalar(v)).filter(Boolean);
  }
  return [];
}

function parseBriefMarkdown(raw) {
  const src = String(raw || '').replace(/^\uFEFF/, '');
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  const meta = {};
  if (!m) return { meta, body: src };
  const body = src.slice(m[0].length);
  const lines = m[1].split(/\r?\n/);
  let currentListKey = null;
  for (const line of lines) {
    const listItem = line.match(/^\s*-\s+(.*)$/);
    if (listItem && currentListKey) {
      if (!Array.isArray(meta[currentListKey])) meta[currentListKey] = [];
      const itemVal = unquoteYamlScalar(listItem[1]);
      if (itemVal) meta[currentListKey].push(itemVal);
      continue;
    }
    const kv = line.match(/^([a-zA-Z][a-zA-Z0-9_-]*):\s*(.*)$/);
    if (!kv) {
      if (line.trim()) currentListKey = null;
      continue;
    }
    const key = kv[1];
    const val = kv[2].trim();
    if (!val) {
      currentListKey = key;
      if (key === 'outputs' || key === 'tags') meta[key] = [];
      continue;
    }
    currentListKey = null;
    if (val.startsWith('[') && val.endsWith(']')) {
      meta[key] = val.slice(1, -1).split(',').map((s) => unquoteYamlScalar(s)).filter(Boolean);
    } else {
      meta[key] = unquoteYamlScalar(val);
    }
  }
  return { meta, body };
}

function stripInlineMd(text) {
  return String(text || '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[`*_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractH1(body) {
  const lines = String(body || '').split(/\r?\n/);
  let inFence = false;
  for (const line of lines) {
    if (/^\s*(?:```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = line.match(/^#\s+(.+?)\s*#*$/);
    if (m) return stripInlineMd(m[1]);
  }
  return '';
}

function slugifyHeading(text, seen) {
  const base = String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '') || 'section';
  const count = seen.get(base) || 0;
  seen.set(base, count + 1);
  return count === 0 ? base : (base + '-' + (count + 1));
}

function extractOutline(body) {
  const lines = String(body || '').split(/\r?\n/);
  const outline = [];
  const seen = new Map();
  let inFence = false;
  for (const line of lines) {
    if (/^\s*(?:```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = line.match(/^(#{2,3})\s+(.+?)\s*#*$/);
    if (!m) continue;
    const text = stripInlineMd(m[2]);
    if (!text) continue;
    outline.push({
      level: m[1].length,
      text,
      slug: slugifyHeading(text, seen),
    });
  }
  return outline;
}

function clampSummary(text, maxLen) {
  const limit = maxLen || 180;
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= limit) return clean;
  return clean.slice(0, limit - 1).trimEnd() + '\u2026';
}

function extractBriefSummary(body) {
  const lines = String(body || '').split(/\r?\n/);
  const chunks = [];
  const headingFallback = [];
  let inFence = false;
  let inComment = false;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (/^(?:```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    if (inComment) {
      if (line.includes('-->')) inComment = false;
      continue;
    }
    if (line.startsWith('<!--')) {
      if (!line.includes('-->')) inComment = true;
      continue;
    }
    if (!line || /^[-*_]{3,}$/.test(line) || /^\|[\s:|-]+\|$/.test(line)) continue;
    if (/^#\s+/.test(line)) continue;
    if (/^#{2,6}\s+/.test(line)) {
      const h = stripInlineMd(line.replace(/^#{2,6}\s+/, ''));
      if (h) headingFallback.push(h);
      continue;
    }
    const cleaned = stripInlineMd(
      line.replace(/^(?:[-*+]|\d+\.|>)\s+/, '').replace(/^\|+|\|+$/g, '').replace(/\|/g, ' ')
    );
    if (cleaned) chunks.push(cleaned);
    if (chunks.join(' ').length >= 220) break;
  }
  const source = chunks.length ? chunks.join(' ') : headingFallback.join(' ');
  return clampSummary(source, 180);
}

function computeReadMin(body) {
  const plain = stripInlineMd(String(body || '').replace(/```[\s\S]*?```/g, ' '));
  const words = plain.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

function normalizeBriefRel(rel) {
  const norm = String(rel || '').trim().replace(/\\/g, '/').replace(/^\/+/, '');
  if (norm.startsWith(BRIEF_DIR_REL + '/')) return norm.slice(BRIEF_DIR_REL.length + 1);
  return norm;
}

function safeBriefPath(briefRoot, rel) {
  const base = path.resolve(briefRoot);
  const abs = path.resolve(base, String(rel || ''));
  if (!pathUnder(base, abs) || abs === base) return null;
  return abs;
}

function resolveBriefCover(briefRoot, rawCover, itemRel) {
  if (!rawCover || typeof rawCover !== 'string') return { hasCover: false, coverRel: '' };
  const norm = normalizeBriefRel(rawCover);
  if (!norm || norm === '.') return { hasCover: false, coverRel: '' };
  const ext = path.posix.extname(norm).toLowerCase();
  if (!BRIEF_COVER_EXTS.has(ext)) return { hasCover: false, coverRel: '' };

  let candidateAbs = safeBriefPath(briefRoot, norm);
  if (!candidateAbs) return { hasCover: false, coverRel: '' };
  let st = statSafe(candidateAbs);
  if ((!st || !st.isFile()) && itemRel && itemRel.includes('/')) {
    const joined = path.posix.join(path.posix.dirname(itemRel), norm);
    const nestedAbs = safeBriefPath(briefRoot, joined);
    if (nestedAbs) {
      const nestedSt = statSafe(nestedAbs);
      if (nestedSt && nestedSt.isFile()) {
        candidateAbs = nestedAbs;
        st = nestedSt;
      }
    }
  }
  if (!st || !st.isFile() || st.size > MAX_BRIEF_COVER_BYTES) {
    return { hasCover: false, coverRel: '' };
  }
  try {
    const realBase = fs.realpathSync(briefRoot);
    const realTarget = fs.realpathSync(candidateAbs);
    if (!pathUnder(realBase, realTarget)) return { hasCover: false, coverRel: '' };
    const coverRel = path.relative(realBase, realTarget).split(path.sep).join('/');
    return { hasCover: true, coverRel };
  } catch {
    return { hasCover: false, coverRel: '' };
  }
}

function readBriefCatalogMeta(briefRoot) {
  const categories = new Map();
  const items = new Map();
  for (const fname of ['_catalog.json', 'catalog.json']) {
    const catFile = path.join(briefRoot, fname);
    if (!statSafe(catFile)) continue;
    const data = readJson(catFile, null);
    if (!data || typeof data !== 'object' || Array.isArray(data)) continue;
    if (Array.isArray(data.categories)) {
      data.categories.forEach((c, idx) => {
        if (!c || typeof c !== 'object' || !c.id) return;
        const id = String(c.id).trim();
        if (!id) return;
        categories.set(id, { ...c, id, order: typeof c.order === 'number' ? c.order : 100 + idx });
      });
    } else if (data.categories && typeof data.categories === 'object') {
      let idx = 0;
      for (const [id, c] of Object.entries(data.categories)) {
        if (!id) continue;
        const obj = typeof c === 'string' ? { title: c } : (c && typeof c === 'object' ? c : {});
        categories.set(id, { ...obj, id, order: typeof obj.order === 'number' ? obj.order : 100 + idx });
        idx += 1;
      }
    }
    const rawItems = data.items || data.files;
    if (Array.isArray(rawItems)) {
      for (const entry of rawItems) {
        if (!entry || typeof entry !== 'object') continue;
        const rel = normalizeBriefRel(entry.rel || entry.file || entry.page || entry.name || '');
        if (rel) items.set(rel, { ...(items.get(rel) || {}), ...entry });
      }
    } else if (rawItems && typeof rawItems === 'object') {
      for (const [k, entry] of Object.entries(rawItems)) {
        const rel = normalizeBriefRel(k);
        if (rel && entry && typeof entry === 'object') {
          items.set(rel, { ...(items.get(rel) || {}), ...entry });
        }
      }
    }
  }
  return { categories, items };
}

function walkBriefMd(dir, base, out) {
  for (const e of listDirSafe(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      walkBriefMd(full, base, out);
    } else if (e.isFile() && /\.md$/i.test(e.name)) {
      out.push(path.relative(base, full).split(path.sep).join('/'));
    }
  }
  return out;
}

function deriveBriefScope(rel, category, explicitScope) {
  const exp = String(explicitScope || '').trim().toLowerCase();
  if (exp === 'goal' || exp === 'project') return exp;
  const norm = String(rel || '').replace(/\\/g, '/').toLowerCase();
  if (!norm.includes('/') && IV_GOAL_FILES.has(norm)) return 'goal';
  if (IV_GOAL_CATS.has(String(category || '').toLowerCase())) return 'goal';
  return 'project';
}

function buildBriefItemMeta(briefRoot, rel, rawText, st, catOverride) {
  const ov = catOverride || {};
  const { meta: fm, body } = parseBriefMarkdown(rawText);
  const isRoot = !rel.includes('/');
  const baseName = path.posix.basename(rel);
  const slugDir = isRoot ? '' : rel.split('/')[0];
  const defaultCategory = isRoot ? (SYSTEM_FILE_CATEGORY.get(baseName) || 'other') : slugDir;
  const category = String(fm.category || ov.category || defaultCategory).trim() || defaultCategory;
  const scope = deriveBriefScope(rel, category, fm.scope || ov.scope);
  const status = String(fm.status || ov.status || (isRoot ? 'anchor' : 'draft')).trim();
  const isAnchor = isRoot ? status !== 'draft' : status === 'anchor';
  const h1 = extractH1(body);
  const title = String(fm.title || ov.title || h1 || baseName.replace(/\.md$/i, '')).trim();
  const date = String(fm.date || ov.date || '').trim();
  const summaryRaw = fm.summary || ov.summary || '';
  const summary = summaryRaw ? clampSummary(summaryRaw, 180) : extractBriefSummary(body);
  const outline = extractOutline(body);
  const readMin = computeReadMin(body);
  const outputs = normalizeStringList(fm.outputs !== undefined ? fm.outputs : ov.outputs);
  const tags = normalizeStringList(fm.tags !== undefined ? fm.tags : ov.tags);
  const coverInput = fm.cover || ov.cover || '';
  const coverInfo = coverInput ? resolveBriefCover(briefRoot, coverInput, rel) : { hasCover: false, coverRel: '' };
  const order = typeof ov.order === 'number' ? ov.order : null;

  return {
    id: 'brief-' + rel.replace(/\.md$/i, '').replace(/[^a-z0-9_-]+/gi, '-'),
    rel,
    name: baseName,
    path: BRIEF_DIR_REL + '/' + rel,
    title,
    category,
    scope,
    date,
    status,
    isAnchor,
    summary,
    excerpt: summary,
    outline,
    readMin,
    outputs,
    tags,
    hasCover: coverInfo.hasCover,
    coverRel: coverInfo.coverRel,
    sizeKb: st ? Math.max(1, Math.round(st.size / 1024)) : 1,
    updatedAt: st ? st.mtime.toISOString().slice(0, 10) : '',
    ...(order !== null ? { order } : {}),
  };
}

function scanBriefCatalog(projectRoot) {
  const catMap = new Map();
  for (const sys of SYSTEM_INTERVIEW_CATEGORIES) {
    catMap.set(sys.id, {
      id: sys.id,
      title: sys.title,
      system: true,
      order: sys.order,
      count: 0,
      filled: false,
    });
  }
  const emptyResult = () => ({
    categories: [...catMap.values()],
    items: [],
    coverage: { filled: 0, total: SYSTEM_INTERVIEW_CATEGORIES.length },
    hasCustom: false,
    totalFiles: 0,
  });

  const briefDir = path.join(projectRoot, 'project', 'brief');
  const dirSt = statSafe(briefDir);
  if (!dirSt || !dirSt.isDirectory()) return emptyResult();

  const overrides = readBriefCatalogMeta(briefDir);
  for (const [id, ov] of overrides.categories.entries()) {
    if (catMap.has(id)) {
      const existing = catMap.get(id);
      catMap.set(id, {
        ...existing,
        title: ov.title || existing.title,
        order: SYSTEM_CATEGORY_IDS.has(id) ? existing.order : (typeof ov.order === 'number' ? ov.order : existing.order),
      });
    } else {
      catMap.set(id, {
        id,
        title: ov.title || id,
        system: false,
        order: typeof ov.order === 'number' ? ov.order : 100 + catMap.size,
        count: 0,
        filled: false,
      });
    }
  }

  const mdRels = walkBriefMd(briefDir, briefDir, []).sort((a, b) => {
    const aRoot = !a.includes('/');
    const bRoot = !b.includes('/');
    if (aRoot !== bRoot) return aRoot ? -1 : 1;
    const ai = SYSTEM_FILE_ORDER.indexOf(a);
    const bi = SYSTEM_FILE_ORDER.indexOf(b);
    if (ai !== -1 || bi !== -1) {
      if (ai !== -1 && bi !== -1) return ai - bi;
      return ai !== -1 ? -1 : 1;
    }
    return a.localeCompare(b);
  });

  const items = [];
  for (const rel of mdRels) {
    const abs = safeBriefPath(briefDir, rel);
    if (!abs) continue;
    const st = statSafe(abs);
    if (!st || !st.isFile()) continue;
    const raw = readIfExists(abs, null);
    if (raw === null) continue;
    const catOverride = overrides.items.get(rel) || {};
    const meta = buildBriefItemMeta(briefDir, rel, raw, st, catOverride);
    items.push(meta);
    if (!catMap.has(meta.category)) {
      catMap.set(meta.category, {
        id: meta.category,
        title: meta.category,
        system: false,
        order: 100 + catMap.size,
        count: 0,
        filled: false,
      });
    }
    const catRec = catMap.get(meta.category);
    catRec.count += 1;
    catRec.filled = true;
  }

  items.sort((a, b) => {
    const ao = typeof a.order === 'number' ? a.order : Number.MAX_SAFE_INTEGER;
    const bo = typeof b.order === 'number' ? b.order : Number.MAX_SAFE_INTEGER;
    if (ao !== bo) return ao - bo;
    return 0;
  });
  for (const item of items) delete item.order;

  const categories = [...catMap.values()].sort((a, b) => {
    if (a.system !== b.system) return a.system ? -1 : 1;
    if (a.order !== b.order) return a.order - b.order;
    return a.id.localeCompare(b.id);
  });
  const filled = categories.filter((c) => c.system && c.filled).length;
  const hasCustom = categories.some((c) => !c.system);

  return {
    categories,
    items,
    coverage: { filled, total: SYSTEM_INTERVIEW_CATEGORIES.length },
    hasCustom,
    totalFiles: items.length,
  };
}

function computeGoalWaves(childCards) {
  const byWave = new Map();
  for (const c of childCards) {
    let waveNum = null;
    if (c.wave) {
      const mw = /^wave-(\d+)$/i.exec(String(c.wave).trim());
      if (mw) waveNum = Number(mw[1]);
    }
    if (waveNum === null && Array.isArray(c.labels)) {
      for (const l of c.labels) {
        const ml = /^wave-(\d+)$/i.exec(String(l).trim());
        if (ml) {
          waveNum = Number(ml[1]);
          break;
        }
      }
    }
    if (waveNum === null || !Number.isFinite(waveNum)) continue;
    if (!byWave.has(waveNum)) {
      byWave.set(waveNum, {
        id: 'wave-' + waveNum,
        label: 'W' + waveNum,
        waveNum,
        total: 0,
        done: 0,
        active: 0,
        running: 0,
        pct: 0,
        cards: [],
      });
    }
    const w = byWave.get(waveNum);
    w.total += 1;
    const isDone = Boolean(c.isDone || String(c.status || '').toLowerCase() === 'done');
    if (isDone) {
      w.done += 1;
    } else {
      w.active += 1;
      const st = String(c.status || '').toLowerCase();
      if (st === 'in-progress' || st === 'running') w.running += 1;
    }
    w.cards.push(c.id);
  }
  const waves = [...byWave.values()].sort((a, b) => a.waveNum - b.waveNum);
  for (const w of waves) {
    w.pct = w.total > 0 ? Math.round((w.done / w.total) * 100) : 0;
  }
  return waves;
}

function resolveSourceBrief(goalText, goalKeys, interviewCatalog) {
  const items = (interviewCatalog && Array.isArray(interviewCatalog.items)) ? interviewCatalog.items : [];
  if (!items.length) return null;
  const toRef = (it) => ({ rel: it.rel, path: it.path, title: it.title });
  const byRel = new Map(items.map((it) => [String(it.rel || '').toLowerCase(), it]));

  if (goalText) {
    const m = String(goalText).match(/project\/brief\/([a-z0-9._/-]+\.md)/i);
    if (m) {
      const hit = byRel.get(m[1].toLowerCase());
      if (hit) return toRef(hit);
    }
  }

  const keySet = new Set((goalKeys || []).filter(Boolean).map((k) => String(k).toLowerCase()));
  if (keySet.size > 0) {
    for (const it of items) {
      const outs = Array.isArray(it.outputs) ? it.outputs : [];
      for (const out of outs) {
        const low = String(out || '').trim().toLowerCase();
        if (!low) continue;
        if (keySet.has(low)) return toRef(it);
        for (const k of keySet) {
          if (low.includes('project/goals/' + k + '/') || low.endsWith('/' + k + '/goal.md')) {
            return toRef(it);
          }
        }
      }
    }
  }

  const fallback = byRel.get('idea.md')
    || byRel.get('interview.md')
    || items.find((it) => it.scope === 'goal')
    || items[0];
  return fallback ? toRef(fallback) : null;
}

function buildGoals(projectRoot, cards) {
  const projectName = deriveProjectName(projectRoot);

  let liveInterview = null;
  try {
    liveInterview = readInterview(projectRoot);
  } catch {
    liveInterview = null;
  }

  const rawPictureText = readPictureText(projectRoot);
  let rawPicture = null;
  if (rawPictureText) {
    try {
      rawPicture = JSON.parse(rawPictureText);
    } catch {
      rawPicture = null;
    }
  }
  const treeNodes = rawPicture && rawPicture.tree
    ? (Array.isArray(rawPicture.tree) ? rawPicture.tree : [rawPicture.tree])
    : [];

  const qaAll = [];
  flattenPictureTree(treeNodes, qaAll, 0);

  const answers = readAnswers(projectRoot);
  const ideaText = readIdea(projectRoot) || '';
  const ideaSummary = ideaText ? cleanExcerpt(ideaText, 240) : '';
  const saidOrGuess = qaAll.filter((x) => x.tag === '\u043f\u043e\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043d\u043e' || x.tag === '\u0434\u043e\u0433\u0430\u0434\u043a\u0430');
  const totalQ = Math.max(
    (liveInterview && Array.isArray(liveInterview.positions) ? liveInterview.positions.length : 0),
    qaAll.length > 0 ? Math.min(6, qaAll.length) : 6
  );
  const answeredCount = liveInterview && liveInterview.answered > 0
    ? liveInterview.answered
    : Math.min(totalQ, saidOrGuess.length || answers.length);

  const interviewCatalog = scanBriefCatalog(projectRoot);
  const hasBrief = Boolean(rawPicture || ideaText || interviewCatalog.totalFiles > 0);
  const interviews = [];
  if (hasBrief) {
    interviews.push({
      id: 'int-1',
      title: '\u0418\u043d\u0442\u0435\u0440\u0432\u044c\u044e #1 \u00b7 ' + ((rawPicture && rawPicture.topic) || projectName),
      status: (rawPicture && rawPicture.finished) || answeredCount > 0
        ? '\u043f\u0440\u043e\u0439\u0434\u0435\u043d\u043e'
        : '\u0432 \u0440\u0430\u0431\u043e\u0442\u0435',
      answered: answeredCount,
      totalQ,
      source: rawPicture ? 'project/brief/picture.json' : 'project/brief/',
      summary: ideaSummary || (qaAll[0] ? qaAll[0].a : ''),
      qa: qaAll.slice(0, 12),
    });
  }

  // Scan project/goals/*/GOAL.md and separate epic lanes from product goals
  const boardsCfg = loadBoardsConfig(projectRoot);
  const epicLaneSet = buildEpicLaneSet(boardsCfg);
  const cardById = new Map(cards.map((c) => [c.id, c]));

  const cardNum = (code) => {
    const m = /(\d+)/.exec(String(code || ''));
    return m ? Number(m[1]) : 0;
  };

  const expandTransitive = (seedCards, excludeId) => {
    const seen = new Set();
    if (excludeId) seen.add(excludeId);
    const queue = [];
    for (const sc of seedCards) {
      if (sc && sc.id && !seen.has(sc.id)) {
        seen.add(sc.id);
        queue.push(sc);
      }
    }
    const out = [];
    while (queue.length) {
      const cur = queue.shift();
      out.push(cur);
      const nextIds = [].concat(
        Array.isArray(cur.children) ? cur.children : [],
        Array.isArray(cur.descendants) ? cur.descendants : []
      );
      for (const nid of nextIds) {
        if (!nid || seen.has(nid)) continue;
        const nc = cardById.get(nid);
        if (nc) {
          seen.add(nid);
          queue.push(nc);
        }
      }
    }
    out.sort((a, b) => (cardNum(a.id) - cardNum(b.id)) || a.id.localeCompare(b.id));
    return out;
  };

  const computeGoalMetrics = (childCards) => {
    const total = childCards.length;
    const done = childCards.filter((c) => c.isDone || c.status === 'done').length;
    const active = total - done;
    const progressPct = total > 0 ? Math.round((done / total) * 100) : 0;

    let tokens = 0;
    let cacheRead = 0;
    let tariffUsdEst = 0;
    let seconds = 0;
    let cardsWithSpend = 0;
    for (const c of childCards) {
      const tok = Number(c.tokens || (c.spend && c.spend.tokens) || 0);
      const cr = Number(c.cacheRead || (c.spend && c.spend.cacheRead) || 0);
      const usd = Number(c.estUsd != null ? c.estUsd : ((c.spend && c.spend.estUsd) || 0));
      const sec = Number(c.seconds || (c.spend && c.spend.seconds) || 0);
      tokens += tok;
      cacheRead += cr;
      tariffUsdEst += usd;
      seconds += sec;
      if (tok > 0) cardsWithSpend += 1;
    }
    const unknownCards = total - cardsWithSpend;
    const unknownShare = total > 0 ? Number((unknownCards / total).toFixed(3)) : 0;
    const unknownSharePct = total > 0 ? Math.round((unknownCards / total) * 100) : 0;

    const blockers = [];
    for (const c of childCards) {
      if (c.isDone || c.status === 'done') continue;
      const deps = Array.isArray(c.after) ? c.after : [];
      const unmet = deps.filter((depId) => {
        const d = cardById.get(depId);
        return d && !(d.isDone || d.status === 'done');
      });
      if (unmet.length > 0) {
        blockers.push({
          card: c.id,
          title: c.title || c.id,
          blockedBy: unmet,
        });
      }
    }

    return {
      done,
      total,
      active,
      progressPct,
      pct: progressPct,
      spend: {
        tokens,
        cacheRead,
        tariffUsdEst: Number(tariffUsdEst.toFixed(4)),
        seconds,
        cardsWithSpend,
        cardsTotal: total,
        unknownCards,
        unknownShare,
        unknownSharePct,
      },
      blockers,
      orphanRisk: total === 0,
      // Prohibition 8: advisory suggestion only, never auto-locks status to 'reached'
      reachedSuggestion: Boolean(total > 0 && done === total),
    };
  };

  const goalsDir = path.join(projectRoot, 'project', 'goals');
  let goalMapSubgoals = {};
  let goalMapCards = {};
  try {
    const gmRaw = readTextSafe(projectRoot, path.join(goalsDir, 'goal-map.json'), null);
    if (gmRaw) {
      const gm = JSON.parse(gmRaw);
      if (gm && gm.subgoals && typeof gm.subgoals === 'object') goalMapSubgoals = gm.subgoals;
      if (gm && gm.cards && typeof gm.cards === 'object') goalMapCards = gm.cards;
    }
  } catch { /* ignore malformed goal-map.json */ }
  const mappedCardsByGoal = new Map();
  for (const [k, v] of Object.entries(goalMapCards)) {
    if (typeof v === 'string' && v.trim()) {
      const gk = v.trim().toLowerCase();
      if (!mappedCardsByGoal.has(gk)) mappedCardsByGoal.set(gk, new Set());
      mappedCardsByGoal.get(gk).add(String(k).trim());
    } else if (Array.isArray(v)) {
      const gk = String(k).trim().toLowerCase();
      if (!mappedCardsByGoal.has(gk)) mappedCardsByGoal.set(gk, new Set());
      for (const cid of v) {
        if (cid) mappedCardsByGoal.get(gk).add(String(cid).trim());
      }
    }
  }
  const targetTasks = [];
  const lanes = [];
  const seenGoalKeys = new Set();

  for (const d of listDirSafe(goalsDir).sort()) {
    const gf = path.join(goalsDir, d, 'GOAL.md');
    const txt = readTextSafe(projectRoot, gf, null);
    if (!txt) continue;
    const name = firstHeading(txt, d);
    const labelM = txt.match(/\*\*\u041c\u0435\u0442\u043a\u0430 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a\*\*\s*:\s*`?([a-z0-9:_-]+)`?/i)
      || txt.match(/^label\s*:\s*`?([a-z0-9:_-]+)`?/im);
    const shortCodeM = d.match(/^(goal-\d+)/i);
    const shortCode = shortCodeM ? shortCodeM[1].toLowerCase() : null;
    const label = labelM ? labelM[1].toLowerCase() : (shortCode || d.toLowerCase());
    const slug = d.toLowerCase().replace(/^goal-/, '');
    const imgM = txt.match(/\*\*(?:\u041e\u0431\u0440\u0430\u0437(?:\s+\u0432 \u044d\u0442\u043e\u043c \u043f\u0440\u043e\u0435\u043a\u0442\u0435)?|End-image|Image)\*\*\s*:\s*([^\n]+)/i);
    const statusM = txt.match(/\*\*(?:\u0421\u0442\u0430\u0442\u0443\u0441|Status)\*\*\s*:\s*`?([^\n`*]+)`?/i);
    const short = name.replace(/^goal-[a-z0-9-]+\s*[\u00b7\-:]\s*/i, '').replace(/^\d+\.\s*/, '').slice(0, 34);
    const explicitStatus = statusM ? statusM[1].trim() : 'open';

    if (isLaneLabel(d, epicLaneSet) || isLaneLabel(label, epicLaneSet)) {
      const laneAlias = 'lane-' + slug;
      const laneMatched = cards.filter((c) => {
        const lbls = Array.isArray(c.labels) ? c.labels.map((x) => String(x).toLowerCase()) : [];
        return (c.laneLabel && String(c.laneLabel).toLowerCase() === label)
          || (c.laneLabel && String(c.laneLabel).toLowerCase() === laneAlias)
          || lbls.includes(label)
          || lbls.includes(laneAlias);
      });
      const done = laneMatched.filter((c) => c.isDone || c.status === 'done').length;
      const total = laneMatched.length;
      const pct = total ? Math.round((done / total) * 100) : 0;
      lanes.push({
        id: d,
        label,
        laneLabel: laneAlias,
        name,
        short: short || d,
        status: explicitStatus,
        done,
        total,
        active: total - done,
        pct,
        progressPct: pct,
        reachedSuggestion: Boolean(total > 0 && done === total),
        req: imgM ? imgM[1].trim().slice(0, 220) : cleanExcerpt(txt, 180),
        cards: laneMatched.slice(0, 30).map((c) => c.id),
      });
      continue;
    }

    const matchKeys = new Set([d.toLowerCase(), label, slug]);
    if (shortCode) matchKeys.add(shortCode);

    // Optional root goal card linked to this GOAL.md by goal:<slug>
    const rootGoalCard = cards.find((c) => {
      if (!c.isGoalTag) return false;
      const lbls = Array.isArray(c.labels) ? c.labels : [];
      return lbls.some((l) => {
        const s = extractGoalSlug(l);
        return s && matchKeys.has(s) && /^goal:/i.test(String(l).trim());
      });
    }) || null;

    const directSeed = cards.filter((c) => {
      if (rootGoalCard && c.id === rootGoalCard.id) return false;
      const lbls = Array.isArray(c.labels) ? c.labels.map((x) => String(x).toLowerCase()) : [];
      const fgs = Array.isArray(c.forGoals) ? c.forGoals : [];
      const gOf = Array.isArray(c.goalOf) ? c.goalOf : [];
      for (const k of matchKeys) {
        if (fgs.includes(k) || gOf.includes(k) || lbls.includes(k) || lbls.includes('for-goal:' + k)) {
          return true;
        }
      }
      if (c.goalLabel && matchKeys.has(String(c.goalLabel).toLowerCase())) return true;
      if (rootGoalCard && (c.fromCard === rootGoalCard.id || gOf.includes(rootGoalCard.id))) return true;
      return false;
    });
    if (rootGoalCard && Array.isArray(rootGoalCard.children)) {
      for (const chId of rootGoalCard.children) {
        const ch = cardById.get(chId);
        if (ch) directSeed.push(ch);
      }
    }
    for (const mk of matchKeys) {
      const mappedSet = mappedCardsByGoal.get(mk);
      if (!mappedSet) continue;
      for (const cid of mappedSet) {
        const mc = cardById.get(cid);
        if (mc && !(rootGoalCard && mc.id === rootGoalCard.id)) directSeed.push(mc);
      }
    }

    const transitive = expandTransitive(directSeed, rootGoalCard ? rootGoalCard.id : null);
    const directIds = [...new Set(directSeed.map((c) => c.id))].sort((a, b) => cardNum(a) - cardNum(b));
    const metrics = computeGoalMetrics(transitive);
    const waves = computeGoalWaves(transitive);
    const sourceBrief = resolveSourceBrief(
      txt,
      [d, label, slug, rootGoalCard ? rootGoalCard.id : null],
      interviewCatalog
    );

    const parentGoal = goalMapSubgoals[d] || goalMapSubgoals[slug] || goalMapSubgoals[label] || null;
    targetTasks.push({
      id: d,
      cardId: rootGoalCard ? rootGoalCard.id : null,
      label,
      slug,
      tag: '#goal',
      source: rootGoalCard ? 'goal-md+card' : 'goal-md',
      tier: parentGoal ? 'umbrella' : 'global',
      parentGoal,
      sourceBrief,
      name,
      short: short || d,
      status: explicitStatus,
      req: imgM ? imgM[1].trim().slice(0, 220) : cleanExcerpt(txt, 180),
      children: directIds,
      descendants: transitive.map((c) => c.id),
      cards: transitive.map((c) => c.id),
      waves,
      ...metrics,
    });

    for (const k of matchKeys) seenGoalKeys.add(k);
    if (rootGoalCard) seenGoalKeys.add(rootGoalCard.id);
  }

  // Include explicit product goal cards (goal / #goal / goal:<slug> / kind === 'goal'), deduplicated
  const explicitGoalCards = cards.filter((c) => {
    if (!c.isGoalTag) return false;
    const lbls = Array.isArray(c.labels) ? c.labels.map((x) => String(x).trim().toLowerCase()) : [];
    const hasExplicitTag = lbls.some((l) => l === 'goal' || l === '#goal' || /^goal:[a-z0-9][a-z0-9_-]*$/.test(l));
    const hasGoalKind = Boolean(c.kind && String(c.kind).trim().toLowerCase() === 'goal');
    return hasExplicitTag || hasGoalKind;
  });

  for (const gc of explicitGoalCards) {
    const lbls = Array.isArray(gc.labels) ? gc.labels : [];
    const colonLabel = lbls.find((l) => /^goal:[a-z0-9][a-z0-9_-]*$/i.test(String(l).trim()));
    const slug = colonLabel ? extractGoalSlug(colonLabel) : gc.id;
    if (seenGoalKeys.has(gc.id) || seenGoalKeys.has(slug) || (colonLabel && seenGoalKeys.has(colonLabel.toLowerCase()))) {
      continue;
    }

    const matchKeys = new Set([gc.id, slug]);
    const directSeed = [];
    for (const chId of Array.isArray(gc.children) ? gc.children : []) {
      const ch = cardById.get(chId);
      if (ch && ch.id !== gc.id) directSeed.push(ch);
    }
    for (const other of cards) {
      if (other.id === gc.id) continue;
      const fgs = Array.isArray(other.forGoals) ? other.forGoals : [];
      const gOf = Array.isArray(other.goalOf) ? other.goalOf : [];
      if (fgs.some((k) => matchKeys.has(k)) || gOf.some((k) => matchKeys.has(k))) {
        directSeed.push(other);
      }
    }

    const transitive = expandTransitive(directSeed, gc.id);
    const directIds = [...new Set(directSeed.map((c) => c.id))].sort((a, b) => cardNum(a) - cardNum(b));
    const metrics = computeGoalMetrics(transitive);
    const waves = computeGoalWaves(transitive);
    const cardTextHint = [
      gc.title || '',
      (gc.fiveFields && gc.fiveFields.delivers) || '',
      (gc.fiveFields && gc.fiveFields.ready) || '',
      (gc.kit && gc.kit.data) || '',
      gc.resultPreview || '',
    ].join('\n');
    const sourceBrief = resolveSourceBrief(
      cardTextHint,
      [gc.id, slug, colonLabel ? colonLabel.toLowerCase() : null],
      interviewCatalog
    );
    const title = gc.title || gc.id;

    const parentGoal = goalMapSubgoals[gc.id] || goalMapSubgoals[slug] || null;
    targetTasks.push({
      id: gc.id,
      cardId: gc.id,
      label: colonLabel ? colonLabel.toLowerCase() : gc.id,
      slug,
      tag: '#goal',
      source: 'card',
      tier: 'umbrella',
      parentGoal,
      sourceBrief,
      name: title,
      short: title.slice(0, 34),
      // Prohibition 8: preserve card's actual status, never auto-set 'reached'
      status: gc.status || 'open',
      req: (gc.fiveFields && gc.fiveFields.delivers) || gc.resultPreview || '',
      children: directIds,
      descendants: transitive.map((c) => c.id),
      cards: transitive.map((c) => c.id),
      waves,
      ...metrics,
    });

    seenGoalKeys.add(gc.id);
    seenGoalKeys.add(slug);
    if (colonLabel) seenGoalKeys.add(colonLabel.toLowerCase());
  }

  const orphans = cards
    .filter((c) => !(c.isDone || c.status === 'done')
      && !c.isGoalTag
      && (!Array.isArray(c.goalOf) || c.goalOf.length === 0)
      && !c.fromCard
      && (!Array.isArray(c.children) || c.children.length === 0))
    .map((c) => c.id);

  let chain = null;
  try {
    chain = buildChain(projectRoot);
  } catch {
    chain = null;
  }

  const mainGoal = (rawPicture && rawPicture.topic)
    || (ideaText ? firstHeading(ideaText, '') : '')
    || projectName;

  const marketMdPath = path.join(projectRoot, 'project', 'ops', 'MARKET.md');
  const marketSt = statSafe(marketMdPath);
  let marketInterview = {
    present: false,
    status: 'absent',
    path: 'project/ops/MARKET.md',
    updatedAt: '',
  };
  if (marketSt && marketSt.isFile()) {
    const marketRaw = readIfExists(marketMdPath, '') || '';
    const mStatus = marketRaw.match(/(?:^|\n)\s*(?:\*\*(?:Status|\u0421\u0442\u0430\u0442\u0443\u0441)\*\*|status)\s*:\s*`?([a-z0-9_-]+)`?/i);
    marketInterview = {
      present: true,
      status: mStatus ? mStatus[1].trim().toLowerCase() : 'active',
      path: 'project/ops/MARKET.md',
      updatedAt: marketSt.mtime.toISOString().slice(0, 10),
    };
  }
  const hasGoalMdFiles = targetTasks.some((t) => t.source === 'goal-md' || t.source === 'goal-md+card');
  const briefFreeze = {
    frozen: hasGoalMdFiles,
    goalsCount: targetTasks.filter((t) => t.source === 'goal-md' || t.source === 'goal-md+card').length,
    guard: 'guard-brief-freeze',
    hint: 'human approved',
  };

  return {
    mainGoal,
    interviews,
    interviewCatalog,
    marketInterview,
    briefFreeze,
    picture: {
      present: Boolean(liveInterview && liveInterview.present) || Boolean(rawPicture),
      topic: (liveInterview && liveInterview.topic) || (rawPicture && rawPicture.topic) || null,
      round: (liveInterview && liveInterview.round) || (rawPicture && rawPicture.round) || null,
      updated: (liveInterview && liveInterview.updated) || (rawPicture && rawPicture.updated) || null,
      finished: (liveInterview && liveInterview.finished) || (rawPicture && rawPicture.finished) || null,
      answered: answeredCount,
      guesses: (liveInterview && liveInterview.guesses) || { open: 0, confirmed: 0, rejected: 0 },
      positions: (liveInterview && Array.isArray(liveInterview.positions)) ? liveInterview.positions : [],
      tree: treeNodes,
    },
    targetTasks,
    lanes,
    orphans,
    chain,
  };
}

// ---- 3. Production (assets, site pages, card chains, summary) -----------------------------------

const SKIP_PROD_DIRS = new Set(['node_modules', '.git', '.astro', 'dist', 'build', '.cache', '.next', 'coverage']);

function scanProductionDir(projectRoot, items, stats) {
  const prodRoot = path.join(projectRoot, 'project', 'production');
  if (!statSafe(prodRoot)) return;

  const MAX_PROD_ASSETS = 120;
  const walk = (dir, depth) => {
    if (depth > 8) return;
    for (const e of listDirSafe(dir, { withFileTypes: true })) {
      if (e.name.startsWith('.') || SKIP_PROD_DIRS.has(e.name)) continue;
      const abs = path.join(dir, e.name);
      if (e.isDirectory()) {
        walk(abs, depth + 1);
        continue;
      }
      if (!e.isFile()) continue;
      const rel = relFromRoot(projectRoot, abs);
      if (/\.(md|mdx)$/i.test(e.name) && /\/content\//i.test('/' + rel)) {
        stats.sitePagesCount += 1;
        continue;
      }
      if (items.length < MAX_PROD_ASSETS && /\.(webp|png|jpg|jpeg|svg)$/i.test(e.name)) {
        const st = statSafe(abs);
        if (!st) continue;
        const lowRel = rel.toLowerCase();
        const kind = lowRel.includes('/catalog/')
          ? 'catalog'
          : (lowRel.includes('/headers/') ? 'header' : 'production-asset');
        const base = path.basename(e.name, path.extname(e.name));
        items.push({
          id: kind + '-' + base + '-' + items.length,
          title: base.replace(/[-_]+/g, ' '),
          kind,
          status: 'done',
          epic: '7. Channels',
          wave: null,
          preview: rel,
          badges: [kind, path.extname(e.name).slice(1).toUpperCase()],
          path: rel,
          sizeKb: Math.max(1, Math.round(st.size / 1024)),
          updatedAt: st.mtime.toISOString().slice(0, 10),
        });
      }
    }
  };
  walk(prodRoot, 0);
}

function scanCardAssets(projectRoot, items) {
  const cardsRoot = path.join(projectRoot, 'project', 'cards');
  const cardDirs = listDirSafe(cardsRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory() && /^card-\d+$/i.test(d.name))
    .map((d) => d.name)
    .sort((a, b) => Number(b.replace(/\D/g, '')) - Number(a.replace(/\D/g, '')));

  let cardPreviews = 0;
  for (const cd of cardDirs) {
    if (cardPreviews >= 24) break;
    const assetsDir = path.join(cardsRoot, cd, 'assets');
    for (const f of listDirSafe(assetsDir).sort()) {
      if (cardPreviews >= 24) break;
      if (!/\.(webp|png|jpg|jpeg)$/i.test(f)) continue;
      const abs = path.join(assetsDir, f);
      const st = statSafe(abs);
      if (!st || !st.isFile()) continue;
      const rel = relFromRoot(projectRoot, abs);
      const ext = path.extname(f).slice(1).toLowerCase();
      const baseName = path.basename(f, path.extname(f));
      items.push({
        id: cd + '-' + baseName + (ext ? '-' + ext : ''),
        code: cd,
        title: cd + ' \u00b7 ' + baseName.replace(/[-_]+/g, ' '),
        kind: 'card-asset',
        status: 'done',
        epic: '9. Results',
        wave: null,
        preview: rel,
        badges: [cd, ext ? ext.toUpperCase() : 'preview'],
        path: rel,
        sizeKb: Math.max(1, Math.round(st.size / 1024)),
        updatedAt: st.mtime.toISOString().slice(0, 10),
      });
      cardPreviews += 1;
    }
  }
  return cardPreviews;
}

function buildCardChains(cards) {
  const byId = new Map();
  const childrenOf = new Map();
  for (const c of cards) {
    byId.set(c.id, c);
    if (!childrenOf.has(c.id)) childrenOf.set(c.id, []);
  }
  for (const c of cards) {
    if (c.fromCard && byId.has(c.fromCard)) {
      childrenOf.get(c.fromCard).push(c.id);
    }
  }

  const chains = [];
  const linkedSet = new Set();
  for (const c of cards) {
    const kids = childrenOf.get(c.id) || [];
    if (!kids.length) continue;
    // Root of a chain: has children and either no parent or parent not on board
    if (c.fromCard && byId.has(c.fromCard)) continue;

    const visited = new Set([c.id]);
    const queue = [c.id];
    let doneCards = 0;
    let returnCount = 0;
    while (queue.length) {
      const curId = queue.shift();
      linkedSet.add(curId);
      const cur = byId.get(curId);
      if (cur) {
        if (cur.isDone || cur.status === 'done') doneCards += 1;
        returnCount += Number(cur.returns || 0);
      }
      for (const chId of childrenOf.get(curId) || []) {
        if (!visited.has(chId)) {
          visited.add(chId);
          queue.push(chId);
        }
      }
    }
    const childIds = Array.from(visited).filter((id) => id !== c.id);
    chains.push({
      rootCode: c.id,
      title: c.title || c.id,
      totalCards: visited.size,
      doneCards,
      activeCards: visited.size - doneCards,
      returnCount,
      cards: childIds.slice(0, 60),
    });
  }

  chains.sort((a, b) => (b.totalCards - a.totalCards) || a.rootCode.localeCompare(b.rootCode));
  return { chains: chains.slice(0, 16), chainsCount: chains.length, linkedCardsCount: linkedSet.size };
}

function computePlumbPassRate(projectRoot) {
  const rows = readJsonlSafe(projectRoot, '.forma/living/plumb-events.jsonl');
  let match = 0;
  let miss = 0;
  let unlabelled = 0;
  let errors = 0;
  let tokens = 0;

  for (const r of rows) {
    if (!r || typeof r !== 'object') continue;

    const pt = Number(r.promptTokens != null ? r.promptTokens : (r.prompt_tokens != null ? r.prompt_tokens : 0));
    const ct = Number(r.completionTokens != null ? r.completionTokens : (r.completion_tokens != null ? r.completion_tokens : 0));
    const tt = Number(r.totalTokens != null ? r.totalTokens : (r.total_tokens != null ? r.total_tokens : 0));
    if (Number.isFinite(pt) && Number.isFinite(ct) && (pt > 0 || ct > 0)) {
      tokens += pt + ct;
    } else if (Number.isFinite(tt) && tt > 0) {
      tokens += tt;
    }

    const outcome = typeof r.outcome === 'string' ? r.outcome.toLowerCase() : '';
    const verdict = typeof r.verdict === 'string' ? r.verdict.toLowerCase() : '';
    const decision = typeof r.decision === 'string' ? r.decision.toLowerCase() : '';

    if (outcome === 'error') {
      errors += 1;
    } else if (verdict === 'match' || verdict === 'pass' || r.passed === true || r.match === true || decision === 'match') {
      match += 1;
    } else if (verdict === 'miss' || verdict === 'fail' || r.passed === false || r.match === false || decision === 'miss') {
      miss += 1;
    } else {
      unlabelled += 1;
    }
  }

  const labelled = match + miss;
  const passRatePct = labelled > 0 ? Math.round((match / labelled) * 100) : 0;
  return {
    passRatePct,
    plumbStats: {
      match,
      miss,
      unlabelled,
      errors,
      tokens,
      total: rows.length,
    },
  };
}

function buildProduction(projectRoot, cards) {
  const items = [];
  const stats = { sitePagesCount: 0 };

  scanProductionDir(projectRoot, items, stats);
  const cardPreviewCount = scanCardAssets(projectRoot, items);

  const { chains, chainsCount, linkedCardsCount } = buildCardChains(cards);
  const doneCount = cards.filter((c) => c.isDone || c.status === 'done').length;
  const activeCount = cards.length - doneCount;
  const totalReturns = cards.reduce((s, c) => s + Number(c.returns || 0), 0);
  const humanWaitingCount = cards.filter((c) => {
    if (c.isDone || c.status === 'done') return false;
    const asgn = String(c.assignee || '').toLowerCase();
    return asgn === 'human' || c.status === 'review';
  }).length;
  const plumb = computePlumbPassRate(projectRoot);

  return {
    summary: {
      total: cards.length,
      done: doneCount,
      inProgress: activeCount,
      assetsCount: items.length,
      catalogCount: items.filter((i) => i.kind === 'catalog').length,
      headerCount: items.filter((i) => i.kind === 'header').length,
      cardPreviewCount,
      sitePagesCount: stats.sitePagesCount,
      chainsCount,
      linkedCardsCount,
      totalReturns,
      plumbPassRatePct: plumb.passRatePct,
      plumbStats: plumb.plumbStats,
      humanWaitingCount,
    },
    items,
    chains,
  };
}

// ---- 4. Docs, Experience & ADR ------------------------------------------------------------------

function collectTocPages(items, out) {
  for (const it of items || []) {
    if (!it || typeof it !== 'object') continue;
    if (it.page) {
      const title = typeof it.title === 'string'
        ? it.title
        : ((it.title && (it.title.ru || it.title.en)) || it.page);
      out.push({ title, page: it.page });
    }
    if (Array.isArray(it.items)) collectTocPages(it.items, out);
  }
}

function listMdDir(projectRoot, relDir) {
  const absDir = path.join(projectRoot, relDir);
  const out = [];
  for (const f of listDirSafe(absDir).sort()) {
    if (!f.endsWith('.md')) continue;
    const abs = path.join(absDir, f);
    const st = statSafe(abs);
    if (!st || !st.isFile()) continue;
    const txt = readIfExists(abs, '');
    out.push({
      name: f,
      title: firstHeading(txt, path.basename(f, '.md')),
      path: relDir + '/' + f,
      sizeKb: Math.max(1, Math.round(st.size / 1024)),
      updatedAt: st.mtime.toISOString().slice(0, 10),
    });
  }
  return out;
}

function listMdDirRecursive(projectRoot, relDir) {
  const absRoot = path.join(projectRoot, relDir);
  const stRoot = statSafe(absRoot);
  if (!stRoot || !stRoot.isDirectory()) return [];
  const out = [];
  const walk = (dir) => {
    const entries = listDirSafe(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const e of entries) {
      if (e.name.startsWith('.')) continue;
      const abs = path.join(dir, e.name);
      if (e.isDirectory()) {
        walk(abs);
      } else if (e.isFile() && /\.md$/i.test(e.name)) {
        const st = statSafe(abs);
        if (!st) continue;
        const relInDir = path.relative(absRoot, abs).replace(/\\/g, '/');
        const txt = readIfExists(abs, '');
        out.push({
          name: e.name,
          rel: relInDir,
          title: firstHeading(txt, path.basename(e.name, '.md')),
          path: relDir + '/' + relInDir,
          sizeKb: Math.max(1, Math.round(st.size / 1024)),
          updatedAt: st.mtime.toISOString().slice(0, 10),
        });
      }
    }
  };
  walk(absRoot);
  return out;
}

function parseManualTocMeta(projectRoot) {
  const toc = readJsonSafe(projectRoot, '.forma/manual/_toc.json', { items: [] });
  const chapterMeta = new Map();
  const pageMeta = new Map();
  let chapterIdx = 0;
  let pageIdx = 0;

  const titlePair = (raw, fallback) => {
    if (typeof raw === 'string') return { ru: raw, en: raw };
    if (raw && typeof raw === 'object') {
      return {
        ru: String(raw.ru || raw.en || fallback || ''),
        en: String(raw.en || raw.ru || fallback || ''),
      };
    }
    return { ru: String(fallback || ''), en: String(fallback || '') };
  };

  const walkPages = (items) => {
    for (const it of items || []) {
      if (!it || typeof it !== 'object') continue;
      if (it.page) {
        const normPage = String(it.page).replace(/\\/g, '/');
        const tp = titlePair(it.title, path.posix.basename(normPage, '.md'));
        if (!pageMeta.has(normPage)) {
          pageMeta.set(normPage, { ru: tp.ru, en: tp.en, order: pageIdx++ });
        }
      }
      if (Array.isArray(it.items)) walkPages(it.items);
    }
  };

  for (const sec of (toc && Array.isArray(toc.items)) ? toc.items : []) {
    if (!sec || typeof sec !== 'object') continue;
    const pages = [];
    if (sec.page) pages.push(String(sec.page).replace(/\\/g, '/'));
    const collectFirst = (arr) => {
      for (const it of arr || []) {
        if (!it || typeof it !== 'object') continue;
        if (it.page) pages.push(String(it.page).replace(/\\/g, '/'));
        if (Array.isArray(it.items)) collectFirst(it.items);
      }
    };
    collectFirst(sec.items);
    const first = pages[0] || '';
    const folder = first.includes('/') ? first.split('/')[0] : '_root';
    const tp = titlePair(sec.title, folder);
    if (!chapterMeta.has(folder)) {
      chapterMeta.set(folder, { ru: tp.ru, en: tp.en, order: chapterIdx++ });
    }
    if (sec.page) {
      const normPage = String(sec.page).replace(/\\/g, '/');
      if (!pageMeta.has(normPage)) {
        pageMeta.set(normPage, { ru: tp.ru, en: tp.en, order: pageIdx++ });
      }
    }
    if (Array.isArray(sec.items)) walkPages(sec.items);
  }

  return { chapterMeta, pageMeta };
}

function humanizeChapterName(folder) {
  if (folder === '_root') {
    return { ru: '\u041e\u0431\u0437\u043e\u0440 \u043c\u0430\u043d\u0443\u0430\u043b\u0430', en: 'Manual overview' };
  }
  const m = /^(\d+)-(.+)$/.exec(folder);
  const label = (m ? (Number(m[1]) + '. ' + m[2]) : folder).replace(/[-_]+/g, ' ');
  const cap = label.charAt(0).toUpperCase() + label.slice(1);
  return { ru: cap, en: cap };
}

function indexManualLangDir(projectRoot, langDirRel, langCode, tocMeta) {
  const files = listMdDirRecursive(projectRoot, langDirRel);
  if (!files.length) return { totalFiles: 0, sections: [] };

  const byChapter = new Map();
  for (const f of files) {
    const relInLang = f.rel;
    const slashIdx = relInLang.indexOf('/');
    const chapterId = slashIdx === -1 ? '_root' : relInLang.slice(0, slashIdx);
    const pMeta = tocMeta.pageMeta.get(relInLang);
    const title = (pMeta && pMeta[langCode]) ? pMeta[langCode] : f.title;
    const order = pMeta ? pMeta.order : 10000;
    if (!byChapter.has(chapterId)) byChapter.set(chapterId, []);
    byChapter.get(chapterId).push({
      name: f.name,
      relInLang,
      title,
      path: f.path,
      sizeKb: f.sizeKb,
      updatedAt: f.updatedAt,
      _order: order,
    });
  }

  const chapters = [];
  for (const [chapterId, list] of byChapter.entries()) {
    list.sort((a, b) => {
      if (a._order !== b._order) return a._order - b._order;
      const aReadme = a.name.toLowerCase() === 'readme.md' ? 0 : 1;
      const bReadme = b.name.toLowerCase() === 'readme.md' ? 0 : 1;
      if (aReadme !== bReadme) return aReadme - bReadme;
      return a.relInLang.localeCompare(b.relInLang);
    });
    const cMeta = tocMeta.chapterMeta.get(chapterId);
    const fallbackTitles = humanizeChapterName(chapterId);
    const numM = /^(\d+)-/.exec(chapterId);
    chapters.push({
      id: chapterId,
      num: chapterId === '_root' ? 0 : (numM ? Number(numM[1]) : 999),
      _order: chapterId === '_root' ? -1 : (cMeta ? cMeta.order : 500),
      title: (cMeta && cMeta.ru) || fallbackTitles.ru,
      titleEn: (cMeta && cMeta.en) || fallbackTitles.en,
      count: list.length,
      files: list.map((it) => ({
        name: it.name,
        title: it.title,
        path: it.path,
        sizeKb: it.sizeKb,
        updatedAt: it.updatedAt,
      })),
    });
  }

  chapters.sort((a, b) => {
    if (a._order !== b._order) return a._order - b._order;
    if (a.num !== b.num) return a.num - b.num;
    return a.id.localeCompare(b.id);
  });

  return {
    totalFiles: files.length,
    sections: chapters.map((c) => ({
      id: c.id,
      num: c.num,
      title: c.title,
      titleEn: c.titleEn,
      count: c.count,
      files: c.files,
    })),
  };
}

function buildEngineDocs(projectRoot) {
  const tocMeta = parseManualTocMeta(projectRoot);
  const ruTree = indexManualLangDir(projectRoot, '.forma/manual/ru', 'ru', tocMeta);
  const enTree = indexManualLangDir(projectRoot, '.forma/manual/en', 'en', tocMeta);

  const byLang = { ru: ruTree, en: enTree };
  const langs = [];
  if (ruTree.totalFiles > 0) langs.push('ru');
  if (enTree.totalFiles > 0) langs.push('en');

  if (!langs.length) {
    const direct = indexManualLangDir(projectRoot, '.forma/manual', 'en', tocMeta);
    if (direct.totalFiles > 0) {
      byLang.en = direct;
      byLang.ru = direct;
      langs.push('en');
    }
  }

  return {
    byLang,
    langs,
    totalFiles: Math.max(byLang.ru.totalFiles, byLang.en.totalFiles),
  };
}

function buildDocs(projectRoot, cards, summary) {
  const toc = readJsonSafe(projectRoot, 'project/docs/_toc.json', { items: [] });
  const sections = [];
  let totalDocFiles = 0;

  for (const sec of (toc && Array.isArray(toc.items)) ? toc.items : []) {
    const pages = [];
    collectTocPages(sec.items || [], pages);
    const firstPage = pages[0] ? pages[0].page : '';
    const folder = firstPage ? firstPage.split('/')[0] : '';
    const numM = folder.match(/^(\d+)-/);
    const dirAbs = folder ? path.join(projectRoot, 'project', 'docs', folder) : '';
    const diskMd = dirAbs ? listDirSafe(dirAbs).filter((f) => f.endsWith('.md')) : [];
    const count = Math.max(pages.length, diskMd.length);
    totalDocFiles += count;
    const titleStr = typeof sec.title === 'string'
      ? sec.title
      : ((sec.title && (sec.title.ru || sec.title.en)) || folder);
    const titleEn = typeof sec.title === 'string'
      ? sec.title
      : ((sec.title && sec.title.en) || folder);
    sections.push({
      id: folder || ('sec-' + (sections.length + 1)),
      num: numM ? Number(numM[1]) : (sections.length + 1),
      title: titleStr,
      titleEn,
      count,
      files: pages.map((p) => ({
        title: p.title,
        path: 'project/docs/' + p.page,
      })),
    });
  }

  let legacyBooks = [];
  try {
    const built = buildLegacyDocs(projectRoot);
    if (built && Array.isArray(built.books)) {
      legacyBooks = built.books.map((b) => ({
        id: b.id,
        title: b.title,
        hasToc: Boolean(b.toc),
        error: b.error || null,
        unlistedCount: Array.isArray(b.unlisted)
          ? b.unlisted.length
          : (b.unlisted && typeof b.unlisted === 'object'
            ? Object.values(b.unlisted).reduce((s, arr) => s + (Array.isArray(arr) ? arr.length : 0), 0)
            : 0),
      }));
    }
  } catch {
    legacyBooks = [];
  }

  const experienceFiles = listMdDir(projectRoot, 'project/experience');
  const adrFiles = listMdDir(projectRoot, 'project/adr');
  const draftFiles = listMdDirRecursive(projectRoot, 'project/docs/_drafts');
  const engineDocs = buildEngineDocs(projectRoot);
  const livingCount = listDirSafe(path.join(projectRoot, '.forma', 'living')).length;
  const archState = readJsonSafe(projectRoot, '.forma/living/archivist-state.json', {});
  const archQueue = readJsonSafe(projectRoot, '.forma/living/archivist-queue.json', { queue: [] });
  const queuedCount = Array.isArray(archQueue && archQueue.queue) ? archQueue.queue.length : 0;
  const doneCards = (summary && typeof summary.doneCards === 'number')
    ? summary.doneCards
    : cards.filter((c) => c.isDone || c.status === 'done').length;
  const coveragePct = doneCards > 0
    ? Math.max(0, Math.min(100, Math.round(((doneCards - queuedCount) / doneCards) * 100)))
    : 0;

  return {
    sections,
    totalDocFiles,
    experienceFiles,
    adrFiles,
    draftFiles,
    engineDocs,
    books: legacyBooks,
    livingCount,
    queuedForDocs: queuedCount,
    archivistLastRun: (archState && archState.lastRunAt) || (archQueue && archQueue.lastRunAt) || null,
    archivistLastError: (archState && archState.lastError) || null,
    coveragePct,
  };
}

// ---- Main entry point ---------------------------------------------------------------------------

/**
 * Collects V3 content slices for the given workspace root.
 * @param {string} projectRoot
 * @param {object} [ctx] optional pre-computed context ({ cards, summary })
 * @returns {{ graphs: object, goals: object, production: object, docs: object }}
 */
function collectContent(projectRoot, ctx) {
  const root = path.resolve(projectRoot || process.cwd());
  const options = (ctx && typeof ctx === 'object') ? ctx : {};
  const cards = resolveCards(root, options);

  const graphs = buildGraphs(root);
  const goals = buildGoals(root, cards);
  const production = buildProduction(root, cards);
  const docs = buildDocs(root, cards, options.summary || null);

  return { graphs, goals, production, docs };
}

module.exports = {
  collectContent,
  buildGraphs,
  flattenPictureTree,
  scanBriefCatalog,
  computeGoalWaves,
  resolveSourceBrief,
  buildGoals,
  buildProduction,
  collectTocPages,
  buildEngineDocs,
  buildDocs,
};
