#!/usr/bin/env node
'use strict';

/**
 * gen-roles.cjs - the role mirror of the DSH zone.
 *
 * The reference is `.claude/agents` (recursively); the mirror is `.dsh/agents`. Every role file is
 * rewritten for this zone:
 *  - the frontmatter keeps its keys; `model` gets the node's launchable address from the zone
 *    adapter's `nodeModels` (`<provider>/<model>$<effort>`), `effort` gets the node's declared level;
 *    a role file without a frontmatter gets one with these two keys (its source carries no keys);
 *  - the body paths move to this zone: `.claude/agents/` -> `agents/`, `.claude/skills/` ->
 *    `.dsh/skills/`, `.claude/rules/claude-8.md` -> `.dsh/rules/dsh-8.md`, `claude-8.md` ->
 *    `dsh-8.md`, `CLAUDE.md` -> `AGENTS.md`. Shared core paths (`.claude/scripts/`, `.forma/`,
 *    `project/extensions/`) are a dependency by name and stay as they are.
 *
 * A role outside the five nodes carries the Run declaration - the zone's light model; the model
 * registry row for this engine is the protocol layer's (see `.dsh/rules/dsh-8.md`), so the generator
 * never reads an absent registry row and never invents a value.
 *
 * A source role with `layer: project` is not mirrored: project-extensions own their roles.
 *
 *   node .dsh/scripts/gen-roles.cjs              write the mirror (changed files only, stale removed)
 *   node .dsh/scripts/gen-roles.cjs --check      write nothing; exit 1 when the mirror drifts
 *   node .dsh/scripts/gen-roles.cjs --print-paths print the mirror's relative paths
 *
 * Exit codes: 0 - in sync / written; 1 - drift (--check) or a write error; 2 - a missing reference
 * directory or a broken adapter declaration.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const SRC_DIR = path.join(ROOT, '.claude', 'agents');
const DST_DIR = path.join(ROOT, '.dsh', 'agents');
const ADAPTER_PATH = path.join(ROOT, '.dsh', 'forma-adapter.cjs');

const NODES = ['intent', 'spec', 'kit', 'run', 'core'];
const NODE_OF = { 'intent.md': 'intent', 'spec.md': 'spec', 'kit.md': 'kit', 'core.md': 'core' };
const FALLBACK_NODE = 'run';
const EFFORTS = ['low', 'medium', 'high', 'max', 'xhigh'];
// The Plumb's local executor is not one of the five nodes and not the Run declaration: its address is the
// zone's own fact (the cheap measurable executor), kept here rather than read from the adapter's nodeModels.
const PLUMB_MODEL = { model: 'opencode-go/deepseek-v4.1-flash', effort: 'low' };

/** The five node declarations from the zone adapter; a broken declaration is a loud refusal. */
function loadNodeModels() {
  let adapter;
  try {
    adapter = require(ADAPTER_PATH);
  } catch (e) {
    throw new Error('gen-roles: the zone adapter is unreadable: ' + ADAPTER_PATH + ' (' + e.message + ')');
  }
  const declared = adapter && adapter.nodeModels;
  if (!declared || typeof declared !== 'object') {
    throw new Error('gen-roles: the zone adapter has no nodeModels: ' + ADAPTER_PATH);
  }
  const models = {};
  for (const node of NODES) {
    const row = declared[node] || declared[node[0].toUpperCase() + node.slice(1)];
    if (!row || typeof row.model !== 'string' || !row.model.trim()) {
      throw new Error('gen-roles: nodeModels.' + node + ' has no model: ' + ADAPTER_PATH);
    }
    if (typeof row.effort !== 'string' || EFFORTS.indexOf(row.effort) === -1) {
      throw new Error('gen-roles: nodeModels.' + node + '.effort is not one of ' + EFFORTS.join('|') + ': ' + ADAPTER_PATH);
    }
    models[node] = { model: row.model.trim(), effort: row.effort };
  }
  models.plumb = { model: PLUMB_MODEL.model, effort: PLUMB_MODEL.effort };
  return models;
}

/** The node a role file belongs to; a role outside the five carries the Run declaration. */
function nodeOf(rel) {
  const relPosix = rel.split(path.sep).join('/');
  const base = path.posix.basename(relPosix);
  if (NODE_OF[base]) return NODE_OF[base];
  if (base === 'plumb.md') return 'plumb';
  if (relPosix === 'run.md' || relPosix.indexOf('run/') === 0) return 'run';
  return FALLBACK_NODE;
}

/** The launchable address: a provider address carries the effort as a `$<level>` suffix. */
function launchableModel(model, effort) {
  return model.indexOf('/') === -1 ? model : model + '$' + effort;
}

/** The frontmatter block and the body of a role file. */
function splitFrontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!m) return { frontmatter: null, body: text };
  return { frontmatter: m[1], body: text.slice(m[0].length) };
}

const KEY_LINE_RE = /^([A-Za-z][A-Za-z0-9_-]*):/;

/**
 * The mirror's frontmatter: the source's keys in their order, with `model` and `effort` replaced by
 * the node declarations (`effort` follows `model`); a file without a frontmatter gets `model` and
 * `effort` only - no invented name or description.
 */
function buildFrontmatter(sourceFrontmatter, node, models) {
  const decl = models[node];
  const lines = sourceFrontmatter == null ? [] : sourceFrontmatter.split(/\r?\n/);
  const out = [];
  let modelPlaced = false;
  for (const line of lines) {
    const m = KEY_LINE_RE.exec(line);
    if (!m) {
      if (line.trim()) out.push(line);
      continue;
    }
    if (m[1] === 'model') {
      out.push('model: ' + launchableModel(decl.model, decl.effort));
      out.push('effort: ' + decl.effort);
      modelPlaced = true;
      continue;
    }
    if (m[1] === 'effort') continue;
    out.push(line);
  }
  if (!modelPlaced) {
    out.push('model: ' + launchableModel(decl.model, decl.effort));
    out.push('effort: ' + decl.effort);
  }
  return out.join('\n');
}

/** The body's path rewrites: this zone's own directories and the law file's name. */
const BODY_TRANSFORMS = [
  [/\.claude\/agents\/on-demand\//g, 'agents/on-demand/'],
  [/\.claude\/agents\/run\//g, 'agents/run/'],
  [/\.claude\/agents\//g, 'agents/'],
  [/\.claude\/skills\//g, '.dsh/skills/'],
  [/\.claude\/rules\/claude-8\.md/g, '.dsh/rules/dsh-8.md'],
  [/\bclaude-8\.md\b/g, 'dsh-8.md'],
  [/\bCLAUDE\.md\b/g, 'AGENTS.md'],
];

function transformBody(body) {
  let out = body;
  for (const [pattern, replacement] of BODY_TRANSFORMS) out = out.replace(pattern, replacement);
  return out;
}

/** Every reference role file, recursively, as project-relative posix paths under `.claude/agents`. */
function listRoleFiles(dir, relBase) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const abs = path.join(dir, entry.name);
    const rel = relBase ? relBase + '/' + entry.name : entry.name;
    if (entry.isDirectory()) out.push(...listRoleFiles(abs, rel));
    else if (entry.isFile() && /\.md$/.test(entry.name)) out.push(rel);
  }
  return out;
}

/** A source role with `layer: project` - owned by a project extension, not mirrored. */
function isProjectRole(text) {
  const { frontmatter } = splitFrontmatter(text);
  return frontmatter != null && /^layer:\s*project\s*$/m.test(frontmatter);
}

/** The expected mirror: relative path -> content. */
function buildExpected(models) {
  const expected = new Map();
  const skipped = [];
  for (const rel of listRoleFiles(SRC_DIR, '')) {
    const source = fs.readFileSync(path.join(SRC_DIR, rel), 'utf8');
    if (isProjectRole(source)) {
      skipped.push(rel);
      continue;
    }
    const { frontmatter, body } = splitFrontmatter(source);
    const node = nodeOf(rel);
    const content = '---\n' + buildFrontmatter(frontmatter, node, models) + '\n---\n' + transformBody(body);
    expected.set(rel.split(path.sep).join('/'), content);
  }
  return { expected, skipped };
}

/** The mirror's .md files, recursively, as relative posix paths. */
function listMirrorFiles(dir, relBase) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const abs = path.join(dir, entry.name);
    const rel = relBase ? relBase + '/' + entry.name : entry.name;
    if (entry.isDirectory()) out.push(...listMirrorFiles(abs, rel));
    else if (entry.isFile() && /\.md$/.test(entry.name)) out.push(rel.split(path.sep).join('/'));
  }
  return out;
}

function main(argv) {
  const check = argv.indexOf('--check') !== -1;
  const printPaths = argv.indexOf('--print-paths') !== -1;

  if (!fs.existsSync(SRC_DIR)) {
    process.stderr.write('gen-roles: the reference directory is missing: '.concat(path.relative(ROOT, SRC_DIR), '\n'));
    return 2;
  }

  let models;
  try {
    models = loadNodeModels();
  } catch (e) {
    process.stderr.write(e.message + '\n');
    return 2;
  }

  const { expected, skipped } = buildExpected(models);

  if (printPaths) {
    for (const rel of [...expected.keys()].sort()) process.stdout.write('.dsh/agents/' + rel + '\n');
    return 0;
  }

  const mirror = listMirrorFiles(DST_DIR, '');

  if (check) {
    const problems = [];
    for (const rel of [...expected.keys()].sort()) {
      const abs = path.join(DST_DIR, rel);
      if (!fs.existsSync(abs)) {
        problems.push(path.relative(ROOT, abs).split(path.sep).join('/') + ': missing');
        continue;
      }
      if (fs.readFileSync(abs, 'utf8') !== expected.get(rel)) {
        problems.push(path.relative(ROOT, abs).split(path.sep).join('/') + ': drifted from .claude/agents/' + rel);
      }
    }
    for (const rel of mirror) {
      if (!expected.has(rel)) problems.push('.dsh/agents/' + rel + ': stale, no reference in .claude/agents/' + rel);
    }
    if (problems.length) {
      for (const p of problems) process.stderr.write(p + '\n');
      process.stderr.write('gen-roles: ' + problems.length + ' role(s) out of sync with .claude/agents\n');
      return 1;
    }
    process.stdout.write('gen-roles: ' + expected.size + ' role(s) in sync with .claude/agents\n');
    return 0;
  }

  let written = 0;
  for (const [rel, content] of expected) {
    const abs = path.join(DST_DIR, rel.split('/').join(path.sep));
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    let current = null;
    try {
      current = fs.readFileSync(abs, 'utf8');
    } catch {
      current = null;
    }
    if (current !== content) {
      fs.writeFileSync(abs, content, 'utf8');
      written++;
    }
  }

  let removed = 0;
  for (const rel of mirror) {
    if (expected.has(rel)) continue;
    fs.unlinkSync(path.join(DST_DIR, rel.split('/').join(path.sep)));
    removed++;
  }

  process.stdout.write('gen-roles: ' + expected.size + ' role(s) in .dsh/agents (' + written + ' written, ' + removed + ' stale removed'
    + (skipped.length ? '; ' + skipped.length + ' project role(s) left to their extension' : '') + ')\n');
  return 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = { main, nodeOf, launchableModel, buildFrontmatter, transformBody, loadNodeModels };
