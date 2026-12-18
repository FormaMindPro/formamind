#!/usr/bin/env node
// The engine graph: which file exports which names and which file depends on which
// (require/import/source). Parsing by regexes, no model - the structure is visible right
// in the file's text, no need to extract meaning.
//
//   node .forma/scripts/build-engine-graph.cjs
//
// Sources: core directories (.forma/scripts, .forma/board, .forma/dashboard, .forma/protocol/bin,
// .forma/protocol/scripts) and each adapter's scripts and hooks directories discovered via engines.cjs.
// Real file targets outside the scan directories are linked as external:<rel> nodes so zero edges dangle.
//
// Output: .forma/living/graphs/engine/graph.json (the graphify format: {nodes, edges, report}), a cache by
// the content hash of each file - .forma/living/graphs/engine/.cache.json. An unchanged
// file takes its nodes and edges from the cache; a changed one is parsed anew; a deleted
// one leaves the graph together with its nodes.
//
// Printed labels come from the core dictionary: English key in code, ru value as data.

'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function resolveCore(subpath) {
  const candidates = [
    path.resolve(__dirname, '..', subpath),
    path.resolve(__dirname, '../../.forma', subpath),
    path.resolve(__dirname, '../../../core', subpath),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0];
}

function findRoot() {
  if (process.env.FORMA_ROOT) return path.resolve(process.env.FORMA_ROOT);
  const direct = path.resolve(__dirname, '..', '..');
  if (fs.existsSync(path.join(direct, '.forma', 'living')) || fs.existsSync(path.join(direct, '.devtool', 'features'))) return direct;
  let d = __dirname;
  for (;;) {
    if (fs.existsSync(path.join(d, '.forma', 'living')) || fs.existsSync(path.join(d, '.devtool', 'features'))) return d;
    const parent = path.dirname(d);
    if (parent === d) break;
    d = parent;
  }
  return direct;
}

const i18n = require(resolveCore('i18n/index.cjs'));
const msg = (code, params) => i18n.message(code, params, 'ru');
const { walk, readJson } = require(resolveCore('dashboard/lib/fs.cjs'));
const ENGINES = require(resolveCore('dashboard/lib/engines.cjs'));
const { sanitizeGraph } = require('./graph-sanitize.cjs');

const ROOT = findRoot();
const OUT_DIR = path.join(ROOT, '.forma/living', 'graphs', 'engine');
const GRAPH_FILE = path.join(OUT_DIR, 'graph.json');
const CACHE_FILE = path.join(OUT_DIR, '.cache.json');

const CORE_SCAN_DIRS = ['.forma/scripts', '.forma/board', '.forma/dashboard', '.forma/protocol/bin', '.forma/protocol/scripts'];
const EXTS = ['.cjs', '.js', '.py', '.sh'];

function scanDirs() {
  const dirs = new Set(CORE_SCAN_DIRS);
  for (const a of ENGINES.loadAdapters(ROOT)) {
    const src = ENGINES.sourcesOf(a);
    if (src && src.scriptsDir) {
      dirs.add(src.scriptsDir);
      const parent = path.posix.dirname(src.scriptsDir);
      if (parent && parent !== '.' && parent !== a.dir) dirs.add(parent + '/hooks');
    }
    if (a.dir) dirs.add(a.dir + '/hooks');
  }
  return [...dirs];
}

const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');
const hash = (s) => crypto.createHash('sha1').update(s).digest('hex');

// --- the list of files in scope -------------------------------------------

function sourceFiles() {
  const out = [];
  for (const d of scanDirs()) {
    const abs = path.join(ROOT, ...d.split('/'));
    const files = walk(abs, {
      abs: true, tolerant: true,
      skip: (entry) => entry.isDirectory() && (entry.name === '.cache' || entry.name === 'node_modules'),
    });
    for (const f of files) if (EXTS.includes(path.extname(f))) out.push(f);
  }
  return out;
}

// --- parsing one file: the exports and the references to other files ----------------------

function jsExports(text) {
  const names = new Set();
  for (const m of text.matchAll(/module\.exports\.(\w+)\s*=/g)) names.add(m[1]);
  for (const m of text.matchAll(/(?:^|[^.\w])exports\.(\w+)\s*=/g)) names.add(m[1]);
  const block = text.match(/module\.exports\s*=\s*\{([\s\S]*?)\n\}/);
  if (block) {
    for (const piece of block[1].split(',')) {
      const name = piece.trim().split(':')[0].trim();
      if (/^[A-Za-z_$][\w$]*$/.test(name)) names.add(name);
    }
  }
  return [...names];
}

function jsRefs(text) {
  const refs = [];
  for (const m of text.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)) refs.push(m[1]);
  for (const m of text.matchAll(/import\s+(?:[^'"]+?)\s+from\s+['"]([^'"]+)['"]/g)) refs.push(m[1]);
  for (const m of text.matchAll(/import\(\s*['"]([^'"]+)['"]\s*\)/g)) refs.push(m[1]);
  return refs;
}

function pyExports(text) {
  const names = new Set();
  for (const m of text.matchAll(/^def\s+(\w+)\s*\(/gm)) names.add(m[1]);
  for (const m of text.matchAll(/^class\s+(\w+)\b/gm)) names.add(m[1]);
  return [...names];
}

function pyRefs(text) {
  const refs = [];
  for (const m of text.matchAll(/^from\s+(\.[\w.]*)\s+import/gm)) refs.push(m[1].replace(/\./g, '/'));
  return refs;
}

function shRefs(text) {
  const refs = [];
  for (const m of text.matchAll(/\bsource\s+["']?([^\s"';]+\.sh)/g)) refs.push(m[1]);
  for (const m of text.matchAll(/\bnode\s+["']?([^\s"';]+\.(?:cjs|js))/g)) refs.push(m[1]);
  for (const m of text.matchAll(/\bbash\s+["']?([^\s"';]+\.sh)/g)) refs.push(m[1]);
  return refs;
}

function parseFile(file, text) {
  const ext = path.extname(file);
  if (ext === '.cjs' || ext === '.js') return { exports: jsExports(text), refs: jsRefs(text) };
  if (ext === '.py') return { exports: pyExports(text), refs: pyRefs(text) };
  if (ext === '.sh') return { exports: [], refs: shRefs(text) };
  return { exports: [], refs: [] };
}

// --- resolving a reference into a file path (or "not ours" - empty) -----

function resolveRef(fromFile, ref) {
  if (!ref.startsWith('.') && !ref.startsWith('/')) return null; // a package/module, not a repository file
  const base = ref.startsWith('/') ? path.join(ROOT, ref) : path.resolve(path.dirname(fromFile), ref);
  const candidates = [base, base + '.cjs', base + '.js', base + '.py', base + '.sh',
    path.join(base, 'index.cjs'), path.join(base, 'index.js')];
  for (const c of candidates) if (fs.existsSync(c) && fs.statSync(c).isFile()) return { file: 'file:' + rel(c) };
  return null;
}

// --- extracting one file into {nodes, edges} -------------------------------------

function extract(file, text) {
  const id = 'file:' + rel(file);
  const nodes = [{ id, label: path.basename(file), type: 'file', source_file: rel(file) }];
  const edges = [];
  let parsed;
  try { parsed = parseFile(file, text); }
  catch (err) { return { nodes, edges, excluded: String(err && err.message || err) }; }

  for (const name of parsed.exports) {
    const expId = id + '#' + name;
    nodes.push({ id: expId, label: name, type: 'export', source_file: rel(file) });
    edges.push({ source: id, target: expId, relation: 'exports' });
  }
  const seen = new Set();
  for (const ref of parsed.refs) {
    const r = resolveRef(file, ref);
    if (!r || !r.file) continue;
    if (r.file === id || seen.has(r.file)) continue;
    seen.add(r.file);
    edges.push({ source: id, target: r.file, relation: 'requires' });
  }
  return { nodes, edges, excluded: null };
}

// --- building with a cache by the content hash --------------------------------------------

function build(cache) {
  const files = sourceFiles();
  const alive = new Set();
  const nodes = new Map(), edges = [];
  const excluded = [];
  let hit = 0, miss = 0;
  for (const file of files) {
    const key = rel(file);
    alive.add(key);
    const text = fs.readFileSync(file, 'utf8');
    const h = hash(text);
    let part = cache[key];
    if (part && part.hash === h) hit++;
    else { const r = extract(file, text); part = { hash: h, nodes: r.nodes, edges: r.edges, excluded: r.excluded }; cache[key] = part; miss++; }
    if (part.excluded) excluded.push({ file: key, reason: part.excluded });
    for (const n of part.nodes) nodes.set(n.id, { ...nodes.get(n.id), ...n });
    for (const e of part.edges) edges.push(e);
  }
  let gone = 0;
  for (const key of Object.keys(cache)) if (!alive.has(key)) { delete cache[key]; gone++; }

  // Promote real repository targets outside scanDirs to external:<rel> nodes so edges do not dangle.
  const resolvedEdges = [];
  for (const e of edges) {
    if (e && e.relation === 'requires' && typeof e.target === 'string' && e.target.startsWith('file:') && !nodes.has(e.target)) {
      const relPath = e.target.slice('file:'.length);
      const absTarget = path.join(ROOT, ...relPath.split('/'));
      if (fs.existsSync(absTarget) && fs.statSync(absTarget).isFile()) {
        const extId = 'external:' + relPath;
        if (!nodes.has(extId)) {
          nodes.set(extId, { id: extId, label: path.posix.basename(relPath), type: 'external', path: relPath, source_file: relPath });
        }
        resolvedEdges.push({ ...e, target: extId });
        continue;
      }
    }
    resolvedEdges.push(e);
  }

  const sanitized = sanitizeGraph({ nodes: [...nodes.values()], edges: resolvedEdges });
  return {
    nodes: sanitized.nodes,
    edges: sanitized.edges,
    report: sanitized.report,
    hit,
    miss,
    gone,
    excluded,
    fileCount: files.length,
  };
}

// --- the report: files without incoming edges, dependency cycles --------------------------

function reportEntryPoints(nodes, edges) {
  const fileIds = new Set(nodes.filter((n) => n.type === 'file').map((n) => n.id));
  const hasIncoming = new Set();
  for (const e of edges) if (e.relation === 'requires' && fileIds.has(e.target)) hasIncoming.add(e.target);
  return [...fileIds].filter((id) => !hasIncoming.has(id)).sort();
}

function reportCycles(nodes, edges) {
  const adj = new Map();
  for (const n of nodes) if (n.type === 'file') adj.set(n.id, []);
  for (const e of edges) if (e.relation === 'requires' && adj.has(e.source) && adj.has(e.target)) adj.get(e.source).push(e.target);

  const cycles = [];
  const state = new Map(); // 0 unvisited, 1 in stack, 2 done
  const stack = [];
  function dfs(u) {
    state.set(u, 1); stack.push(u);
    for (const v of adj.get(u) || []) {
      if (state.get(v) === 1) {
        const i = stack.indexOf(v);
        cycles.push(stack.slice(i).concat(v));
      } else if (!state.get(v)) dfs(v);
    }
    stack.pop(); state.set(u, 2);
  }
  for (const u of adj.keys()) if (!state.get(u)) dfs(u);
  return cycles;
}

// --- the run -------------------------------------------------------------------------

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const cache = readJson(CACHE_FILE, {});
  const g = build(cache);

  fs.writeFileSync(CACHE_FILE, JSON.stringify(cache));
  fs.writeFileSync(GRAPH_FILE, JSON.stringify({
    built: new Date().toISOString(), extractor: 'deterministic', model_tokens: 0,
    nodes: g.nodes, edges: g.edges, report: g.report,
  }, null, 1));

  console.log(msg('engine-graph.summary', { nodes: g.nodes.length, edges: g.edges.length, files: g.fileCount, hit: g.hit, miss: g.miss, gone: g.gone }));

  if (g.excluded.length) {
    console.log(msg('engine-graph.excluded_header'));
    for (const e of g.excluded) console.log(`  ${e.file} \u2014 ${e.reason}`);
  } else {
    console.log(msg('engine-graph.no_excluded'));
  }

  const entry = reportEntryPoints(g.nodes, g.edges);
  console.log(msg('engine-graph.entry_points', { count: entry.length }));
  for (const id of entry) console.log(`  ${id.slice('file:'.length)}`);

  const cycles = reportCycles(g.nodes, g.edges);
  if (cycles.length) {
    console.log(msg('engine-graph.cycles', { count: cycles.length }));
    for (const c of cycles) console.log('  ' + c.map((id) => id.slice('file:'.length)).join(' -> '));
  } else {
    console.log(msg('engine-graph.no_cycles'));
  }
}

if (require.main === module) {
  try { main(); } catch (err) { console.error(String(err && err.message || err)); process.exit(2); }
}

module.exports = { sourceFiles, extract, resolveRef, reportEntryPoints, reportCycles, build };
