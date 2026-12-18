#!/usr/bin/env node
'use strict';

// Model-free graph sanitizer and health checker.
// Guarantees unique node.id, non-empty label and type, zero dangling edges,
// zero self-loops, deduplicated source|target|relation edges, and records
// graph.report.health metrics.
//
// CLI:
//   node graph-sanitize.cjs --check <graph.json | dir> [--json]
//   node graph-sanitize.cjs --selftest
//
// Module API: { sanitizeGraph, checkGraphHealth, selftest }

const fs = require('fs');
const os = require('os');
const path = require('path');

function inferType(id) {
  const idx = id.indexOf(':');
  if (idx > 0) {
    const prefix = id.slice(0, idx).trim();
    if (prefix) return prefix;
  }
  return 'unknown';
}

function inferLabel(id) {
  const idx = id.indexOf(':');
  if (idx > 0 && idx + 1 < id.length) {
    const rest = id.slice(idx + 1).trim();
    if (rest) return rest;
  }
  return id;
}

function nonEmptyStr(v) {
  return typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim();
}

function sanitizeGraph(graph) {
  const srcGraph = graph && typeof graph === 'object' ? graph : {};
  const rawNodes = Array.isArray(srcGraph.nodes) ? srcGraph.nodes : [];
  const rawEdges = Array.isArray(srcGraph.edges) ? srcGraph.edges : [];

  let emptyLabelsFixed = 0;
  const nodeMap = new Map();

  for (const raw of rawNodes) {
    if (!raw || typeof raw !== 'object') continue;
    const id = nonEmptyStr(raw.id);
    if (!id) continue;

    const prev = nodeMap.get(id);
    if (prev && raw.stub && !prev.stub) continue;

    const rawLabel = nonEmptyStr(raw.label);
    const prevLabel = prev ? nonEmptyStr(prev.label) : '';
    let label = rawLabel || prevLabel;
    if (!label) {
      label = inferLabel(id);
      if (!prev) emptyLabelsFixed++;
    }

    const rawType = nonEmptyStr(raw.type);
    const prevType = prev ? nonEmptyStr(prev.type) : '';
    const type = rawType || prevType || inferType(id);

    const merged = prev ? { ...prev, ...raw, id, label, type } : { ...raw, id, label, type };
    if (prev && !prev.stub && merged.stub) delete merged.stub;
    nodeMap.set(id, merged);
  }

  const nodes = [...nodeMap.values()];
  const nodeIds = new Set(nodeMap.keys());

  let droppedDangling = 0;
  let duplicateEdgesRemoved = 0;
  let selfLoopsRemoved = 0;
  const seenEdges = new Set();
  const edges = [];

  for (const raw of rawEdges) {
    if (!raw || typeof raw !== 'object') {
      droppedDangling++;
      continue;
    }
    const source = nonEmptyStr(raw.source);
    const target = nonEmptyStr(raw.target);
    const relation = nonEmptyStr(raw.relation) || 'related_to';

    if (!source || !target || !nodeIds.has(source) || !nodeIds.has(target)) {
      droppedDangling++;
      continue;
    }
    if (source === target) {
      selfLoopsRemoved++;
      continue;
    }
    const key = source + '|' + target + '|' + relation;
    if (seenEdges.has(key)) {
      duplicateEdgesRemoved++;
      continue;
    }
    seenEdges.add(key);
    edges.push({ ...raw, source, target, relation });
  }

  const connected = new Set();
  for (const e of edges) {
    connected.add(e.source);
    connected.add(e.target);
  }
  const isolatedNodes = nodes.filter((n) => !connected.has(n.id)).length;

  const report = srcGraph.report && typeof srcGraph.report === 'object' ? { ...srcGraph.report } : {};
  report.health = {
    dangling_edges: 0,
    dropped_dangling: droppedDangling,
    duplicate_edges_removed: duplicateEdgesRemoved,
    self_loops_removed: selfLoopsRemoved,
    empty_labels_fixed: emptyLabelsFixed,
    isolated_nodes: isolatedNodes,
  };

  return { ...srcGraph, nodes, edges, report };
}

function checkGraphHealth(graphOrPath) {
  let g = graphOrPath;
  let file = null;
  if (typeof graphOrPath === 'string') {
    file = graphOrPath;
    g = JSON.parse(fs.readFileSync(graphOrPath, 'utf8'));
  }
  const rawNodes = g && Array.isArray(g.nodes) ? g.nodes : [];
  const rawEdges = g && Array.isArray(g.edges) ? g.edges : [];

  const seenIds = new Set();
  let duplicateNodes = 0;
  let emptyLabels = 0;
  let emptyTypes = 0;

  for (const n of rawNodes) {
    const id = n && typeof n === 'object' ? nonEmptyStr(n.id) : '';
    if (!id || seenIds.has(id)) duplicateNodes++;
    else seenIds.add(id);
    if (!n || !nonEmptyStr(n.label)) emptyLabels++;
    if (!n || !nonEmptyStr(n.type)) emptyTypes++;
  }

  let danglingEdges = 0;
  let selfLoops = 0;
  let duplicateEdges = 0;
  const seenEdges = new Set();
  const connected = new Set();

  for (const e of rawEdges) {
    if (!e || typeof e !== 'object') {
      danglingEdges++;
      continue;
    }
    const s = nonEmptyStr(e.source);
    const t = nonEmptyStr(e.target);
    const r = nonEmptyStr(e.relation);
    if (!s || !t || !seenIds.has(s) || !seenIds.has(t)) {
      danglingEdges++;
      continue;
    }
    if (s === t) selfLoops++;
    const key = s + '|' + t + '|' + r;
    if (seenEdges.has(key)) duplicateEdges++;
    else seenEdges.add(key);
    connected.add(s);
    connected.add(t);
  }

  const isolatedNodes = rawNodes.filter((n) => n && seenIds.has(nonEmptyStr(n.id)) && !connected.has(nonEmptyStr(n.id))).length;
  const ok = duplicateNodes === 0 && emptyLabels === 0 && emptyTypes === 0
    && danglingEdges === 0 && selfLoops === 0 && duplicateEdges === 0;

  return {
    ...(file ? { file } : {}),
    ok,
    nodes: rawNodes.length,
    edges: rawEdges.length,
    duplicate_nodes: duplicateNodes,
    empty_labels: emptyLabels,
    empty_types: emptyTypes,
    dangling_edges: danglingEdges,
    self_loops: selfLoops,
    duplicate_edges: duplicateEdges,
    isolated_nodes: isolatedNodes,
    health: g && g.report && g.report.health ? g.report.health : null,
  };
}

function collectGraphFiles(targetPath) {
  const abs = path.resolve(targetPath);
  if (!fs.existsSync(abs)) return [];
  const st = fs.statSync(abs);
  if (st.isFile()) return [abs];
  const out = [];
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (ent.name === 'node_modules' || ent.name === '.git') continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (ent.isFile() && ent.name === 'graph.json') out.push(full);
    }
  };
  walk(abs);
  return out;
}

function selftest() {
  const failures = [];
  const assert = (cond, label) => { if (!cond) failures.push(label); };

  const dirty = {
    built: 'now',
    nodes: [
      { id: 'role:a', label: 'Alpha', type: 'role' },
      { id: 'role:a', label: '', type: 'role', extra: 1 },
      { id: 'goal:g1', label: '', type: '' },
      { id: 'file:orphan.js', label: 'orphan.js', type: 'file' },
      { id: '', label: 'invalid', type: 'file' },
    ],
    edges: [
      { source: 'role:a', target: 'goal:g1', relation: 'serves' },
      { source: 'role:a', target: 'goal:g1', relation: 'serves' },
      { source: 'role:a', target: 'role:a', relation: 'self' },
      { source: 'role:a', target: 'missing:x', relation: 'broken' },
      { source: 'missing:y', target: 'goal:g1', relation: 'broken' },
    ],
  };

  const pre = checkGraphHealth(dirty);
  assert(!pre.ok, 'dirty graph should fail health check');
  assert(pre.dangling_edges === 2, 'dirty graph dangling_edges === 2');
  assert(pre.self_loops === 1, 'dirty graph self_loops === 1');
  assert(pre.duplicate_edges === 1, 'dirty graph duplicate_edges === 1');

  const clean = sanitizeGraph(dirty);
  const post = checkGraphHealth(clean);
  assert(post.ok, 'sanitized graph should pass health check');
  assert(clean.nodes.length === 3, 'deduped nodes === 3');
  assert(clean.edges.length === 1, 'cleaned edges === 1');
  assert(clean.nodes.find((n) => n.id === 'goal:g1').label === 'g1', 'empty label inferred');
  assert(clean.nodes.find((n) => n.id === 'goal:g1').type === 'goal', 'empty type inferred');
  assert(clean.report.health.dangling_edges === 0, 'health.dangling_edges === 0');
  assert(clean.report.health.dropped_dangling === 2, 'health.dropped_dangling === 2');
  assert(clean.report.health.duplicate_edges_removed === 1, 'health.duplicate_edges_removed === 1');
  assert(clean.report.health.self_loops_removed === 1, 'health.self_loops_removed === 1');
  assert(clean.report.health.empty_labels_fixed === 1, 'health.empty_labels_fixed === 1');
  assert(clean.report.health.isolated_nodes === 1, 'health.isolated_nodes === 1');

  const tmpBase = process.env.FORMA_TEST_TMP || os.tmpdir();
  fs.mkdirSync(tmpBase, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(tmpBase, 'graph-sanitize-test-'));
  try {
    const gPath = path.join(tmpDir, 'graph.json');
    fs.writeFileSync(gPath, JSON.stringify(clean), 'utf8');
    const fileRes = checkGraphHealth(gPath);
    assert(fileRes.ok && fileRes.nodes === 3 && fileRes.edges === 1, 'checkGraphHealth on file');
    const collected = collectGraphFiles(tmpDir);
    assert(collected.length === 1 && collected[0] === gPath, 'collectGraphFiles finds graph.json');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  return { ok: failures.length === 0, failures };
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('--selftest')) {
    const res = selftest();
    if (res.ok) {
      console.log('graph-sanitize selftest: PASS');
      process.exit(0);
    }
    console.error('graph-sanitize selftest: FAIL (' + res.failures.length + ')');
    for (const f of res.failures) console.error('  - ' + f);
    process.exit(1);
  }

  const ci = argv.indexOf('--check');
  const jsonOut = argv.includes('--json');
  if (ci < 0 || !argv[ci + 1]) {
    console.error('usage: node graph-sanitize.cjs --check <graph.json | dir> [--json] | --selftest');
    process.exit(2);
  }
  const files = collectGraphFiles(argv[ci + 1]);
  if (!files.length) {
    console.error('graph-sanitize: no graph.json found at ' + argv[ci + 1]);
    process.exit(2);
  }
  const results = files.map((f) => checkGraphHealth(f));
  const allOk = results.every((r) => r.ok);
  if (jsonOut) {
    console.log(JSON.stringify({ ok: allOk, checked: results.length, graphs: results }, null, 2));
  } else {
    for (const r of results) {
      const mark = r.ok ? 'OK' : 'FAIL';
      console.log(`[${mark}] ${r.file}: nodes=${r.nodes} edges=${r.edges} dangling=${r.dangling_edges} dupEdges=${r.duplicate_edges} selfLoops=${r.self_loops} dupNodes=${r.duplicate_nodes} emptyLabels=${r.empty_labels} isolated=${r.isolated_nodes}`);
    }
  }
  process.exit(allOk ? 0 : 1);
}

if (require.main === module) main();

module.exports = { sanitizeGraph, checkGraphHealth, selftest };
