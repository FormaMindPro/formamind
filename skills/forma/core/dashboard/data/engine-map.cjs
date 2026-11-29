'use strict';
const fs = require('fs');
const path = require('path');

const DESC = require('./engine-map-desc.json');

const SKIP_DIRS = new Set(['node_modules', '.git', '.mimosa', '.cache', '__pycache__', 'temp']);
const ENGINES = ['claude', 'codex', 'gemini', 'minimax', 'qoder', 'zcode'];

function classifyEngine(rel) {
  const m = /^skills\/forma\/adapters\/([^/]+)\//.exec(rel);
  if (m) return m[1];
  if (rel.startsWith('skills/forma/core/living/dictionary/')) {
    const base = rel.slice('skills/forma/core/living/dictionary/'.length);
    if (base.startsWith('claude-') || base === 'CLAUDE.md.md') return 'claude';
    if (base.startsWith('gemini-')) return 'gemini';
  }
  return 'shared';
}

function classifyLayer(rel) {
  if (
    rel === 'skills/forma/core/AGENTS.md' ||
    rel === 'skills/forma/SKILL.md' ||
    rel === 'skills/forma/core/engines.json' ||
    rel === 'skills/forma/core/.env.example' ||
    rel === '.env.example' ||
    rel.startsWith('skills/forma/core/rules/') ||
    rel.startsWith('skills/forma/core/i18n/')
  ) return 1;

  if (
    rel.startsWith('skills/forma/core/plumb/') ||
    rel.startsWith('skills/forma/core/living/') ||
    /^skills\/forma\/adapters\/[^/]+\/agents\//.test(rel) ||
    /^skills\/forma\/adapters\/claude\/scripts\/(dispatch-|external-model-bridge|model-catalog|run-catalog|plumb-)/.test(rel)
  ) return 2;

  if (
    rel.startsWith('skills/forma/core/board/') ||
    rel.startsWith('skills/forma/core/dashboard/') ||
    rel.startsWith('skills/forma/core/skills/') ||
    rel.startsWith('skills/forma/core/manual/') ||
    rel.startsWith('skills/forma/core/.devtool/') ||
    /^skills\/forma\/adapters\/claude\/scripts\/(ledger-recorder|card-session-spend|card-subagent-spend|session-economy|claude-economy|tool-usage|build-.*graph|build-tendons|graph-query|auto-graphs)/.test(rel)
  ) return 3;

  if (
    rel.startsWith('skills/forma/core/project/') ||
    rel.startsWith('templates/_scaffold/')
  ) return 5;

  return 4;
}

function describeFile(rel) {
  if (DESC.exact[rel]) return DESC.exact[rel];
  const P = DESC.patterns;
  if (rel.startsWith('skills/forma/core/i18n/')) return P.i18n;
  if (rel.startsWith('skills/forma/core/living/dictionary/')) return P.living_dict;
  if (rel.startsWith('skills/forma/core/living/')) return P.living;
  if (rel.startsWith('skills/forma/core/board/checks/')) return P.board_checks;
  if (rel.startsWith('skills/forma/core/board/')) return P.board;
  if (rel.startsWith('skills/forma/core/dashboard/data/')) return P.dash_data;
  if (rel.startsWith('skills/forma/core/dashboard/lib/')) return P.dash_lib;
  if (rel.startsWith('skills/forma/core/dashboard/web/')) return P.dash_web;
  if (rel.startsWith('skills/forma/core/dashboard/locales/')) return P.dash_locales;
  if (rel.startsWith('skills/forma/core/dashboard/checks/')) return P.dash_checks;
  if (rel.startsWith('skills/forma/core/dashboard/')) return P.dash;
  if (rel.startsWith('skills/forma/core/skills/')) return P.skills;
  if (rel.startsWith('skills/forma/core/manual/')) return P.manual;
  if (/^skills\/forma\/adapters\/[^/]+\/agents\//.test(rel)) return P.adapter_agents;
  if (/^skills\/forma\/adapters\/[^/]+\/hooks\//.test(rel)) return P.adapter_hooks;
  if (/^skills\/forma\/adapters\/[^/]+\/rules\//.test(rel)) return P.adapter_rules;
  if (/^skills\/forma\/adapters\/[^/]+\/scripts\//.test(rel)) return P.adapter_scripts;
  if (rel.startsWith('skills/forma/adapters/')) return P.adapter;
  if (rel.startsWith('skills/forma/core/extensions/')) return P.extensions;
  if (rel.startsWith('skills/forma/core/project/config/') || /^templates\/_scaffold\/[^/]+\/config\//.test(rel)) return P.proj_config;
  if (rel.startsWith('skills/forma/core/project/goals/') || /^templates\/_scaffold\/[^/]+\/goals\//.test(rel)) return P.proj_goals;
  if (rel.startsWith('skills/forma/core/project/brief/') || /^templates\/_scaffold\/[^/]+\/brief\//.test(rel)) return P.proj_brief;
  if (rel.startsWith('skills/forma/core/project/ops/') || /^templates\/_scaffold\/[^/]+\/ops\//.test(rel)) return P.proj_ops;
  if (rel.startsWith('skills/forma/core/project/') || rel.startsWith('templates/_scaffold/')) return P.proj;
  if (rel.startsWith('templates/')) return P.templates;
  if (rel.startsWith('scripts/')) return P.scripts;
  if (rel.startsWith('test/')) return P.test;
  if (rel.startsWith('docs/')) return P.docs;
  if (rel.startsWith('assets/')) return P.assets;
  if (rel.startsWith('.github/') || rel.startsWith('.claude-plugin/')) return P.ci;
  return P.default;
}

function walkFiles(baseDir, prefix, out) {
  if (!fs.existsSync(baseDir)) return;
  const entries = fs.readdirSync(baseDir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const e of entries) {
    if (SKIP_DIRS.has(e.name)) continue;
    const full = path.join(baseDir, e.name);
    const rel = prefix ? prefix + '/' + e.name : e.name;
    if (e.isDirectory()) {
      walkFiles(full, rel, out);
    } else if (e.isFile()) {
      out.push(rel);
    }
  }
}

function buildEngineMapFromDir(rootDir, sourceLabel) {
  const relFiles = [];
  walkFiles(rootDir, '', relFiles);

  const byLayer = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const byEngineOwn = {};
  for (const e of ENGINES) byEngineOwn[e] = 0;
  let sharedCount = 0;

  const items = [];
  for (const rel of relFiles) {
    const layer = classifyLayer(rel);
    const engine = classifyEngine(rel);
    byLayer[layer] += 1;
    if (engine === 'shared') sharedCount += 1;
    else byEngineOwn[engine] = (byEngineOwn[engine] || 0) + 1;

    const slash = rel.lastIndexOf('/');
    const dir = slash >= 0 ? rel.slice(0, slash) : '.';
    const name = slash >= 0 ? rel.slice(slash + 1) : rel;
    items.push({
      layer,
      engine,
      dir,
      name,
      path: rel,
      desc: describeFile(rel)
    });
  }

  // Sort by layer (1..5), then path
  items.sort((a, b) => (a.layer - b.layer) || a.path.localeCompare(b.path));
  items.forEach((it, idx) => { it.num = idx + 1; });

  return {
    sourceRoot: sourceLabel || '.forma/protocol',
    totalFiles: items.length,
    sharedCount,
    engines: ENGINES.map((id) => ({
      id,
      ownCount: byEngineOwn[id] || 0,
      totalCount: sharedCount + (byEngineOwn[id] || 0)
    })),
    layers: DESC.layers.map((l) => ({
      id: l.id,
      key: l.key,
      ru: l.ru,
      en: l.en,
      count: byLayer[l.id] || 0
    })),
    files: items
  };
}

function buildEngineMap(projectRoot) {
  const protoRoot = path.join(projectRoot, '.forma', 'protocol');
  if (fs.existsSync(protoRoot)) {
    return buildEngineMapFromDir(protoRoot, '.forma/protocol');
  }
  const snapPath = path.join(__dirname, 'engine-map-snapshot.json');
  if (fs.existsSync(snapPath)) {
    try {
      return JSON.parse(fs.readFileSync(snapPath, 'utf8'));
    } catch { /* fall through to empty */ }
  }
  return buildEngineMapFromDir(protoRoot, 'snapshot-missing');
}

module.exports = { buildEngineMap, buildEngineMapFromDir };
