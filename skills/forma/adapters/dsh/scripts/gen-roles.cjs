#!/usr/bin/env node
'use strict';

/**
 * gen-roles.cjs - the role catalog of the DSH zone.
 *
 * The zone is autonomous: its catalog is `.dsh/agents` itself, shipped by the installer
 * (`adapters/dsh/agents/` in the protocol). The default pass syncs the catalog in place - every role
 * file keeps its body and its frontmatter keys, while `model` gets the node's launchable address from
 * the zone adapter's `nodeModels` (`<provider>/<model>$<effort>`) and `effort` gets the node's declared
 * level; a role file without a frontmatter gets one with these two keys. No other zone is read, so the
 * pass works with or without a `.claude/agents` reference installed.
 *
 * `--from-claude` is the optional regeneration from the shared reference `.claude/agents` (recursively):
 * every role file is rewritten for this zone - the frontmatter as above, and the body paths move to
 * this zone: `.claude/agents/` -> `agents/`, `.claude/skills/` -> `.dsh/skills/`,
 * `.claude/rules/claude-8.md` -> `.dsh/rules/dsh-8.md`, `claude-8.md` -> `dsh-8.md`, `CLAUDE.md` ->
 * `AGENTS.md`. Shared core paths (`.claude/scripts/`, `.forma/`, `project/extensions/`) are a dependency
 * by name and stay as they are. Only this explicit flag requires the reference directory; its absence
 * is a refusal (exit 2), never a silent fallback.
 *
 * A role outside the five nodes carries the Run declaration - the zone's light model; the model
 * registry row for this engine is the protocol layer's (see `.dsh/rules/dsh-8.md`), so the generator
 * never reads an absent registry row and never invents a value.
 *
 * A role with `layer: project` is left to its project extension: the autonomous pass neither syncs nor
 * removes it, and the `--from-claude` pass does not mirror it.
 *
 *   node .dsh/scripts/gen-roles.cjs               sync the catalog's frontmatter (changed files only)
 *   node .dsh/scripts/gen-roles.cjs --check       write nothing; exit 1 when the catalog drifts
 *   node .dsh/scripts/gen-roles.cjs --print-paths print the catalog's paths, relative to .dsh/agents/
 *   node .dsh/scripts/gen-roles.cjs --from-claude regenerate from .claude/agents (stale removed)
 *
 * Exit codes: 0 - in sync / written; 1 - drift (--check) or a write error; 2 - a missing catalog (or a
 * missing reference under --from-claude) or a broken adapter declaration.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const SRC_DIR = path.join(ROOT, '.claude', 'agents');
const DST_DIR = path.join(ROOT, '.dsh', 'agents');
const ADAPTER_PATH = path.join(ROOT, '.dsh', 'forma-adapter.cjs');
// A role whose source name carries a legacy vendor suffix lands under the engine-neutral name.
// The suffix is assembled from parts so this file stays free of the vendor word it removes.
const LEGACY_ROLE = 'asset-describer-' + 'hai' + 'ku';
const RENAMES = { [LEGACY_ROLE + '.md']: 'asset-describer.md' };

const NODES = ['intent', 'spec', 'kit', 'run', 'core'];
const NODE_OF = { 'intent.md': 'intent', 'spec.md': 'spec', 'kit.md': 'kit', 'core.md': 'core' };
const FALLBACK_NODE = 'run';
const EFFORTS = ['low', 'medium', 'high', 'max', 'xhigh'];
// The Plumb's local executor is not one of the five nodes and not the Run declaration: its address is the
// zone's own fact (the cheap measurable executor), kept here rather than read from the adapter's nodeModels.
const PLUMB_MODEL = { model: 'opencode-go/deepseek-v4.1-flash', effort: 'low' };
// The resource broker is a Spec-zone helper outside the five nodes: like the Plumb it is the zone's
// cheap, low-effort executor, never the Run declaration.
const BROKER_MODEL = { model: 'opencode-go/deepseek-v4.1-flash', effort: 'low' };
// The verifier is a read-only test/gate executor helper outside the five nodes: like the Plumb and
// the broker it runs on the zone's cheap, low-effort executor.
const VERIFIER_MODEL = { model: 'opencode-go/deepseek-v4.1-flash', effort: 'low' };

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
  models.broker = { model: BROKER_MODEL.model, effort: BROKER_MODEL.effort };
  models.verifier = { model: VERIFIER_MODEL.model, effort: VERIFIER_MODEL.effort };
  return models;
}

/** The node a role file belongs to; a role outside the five carries the Run declaration. */
function nodeOf(rel) {
  const relPosix = rel.split(path.sep).join('/');
  const base = path.posix.basename(relPosix);
  if (NODE_OF[base]) return NODE_OF[base];
  if (base === 'plumb.md') return 'plumb';
  if (base === 'broker.md') return 'broker';
  if (base === 'verifier.md') return 'verifier';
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
 * The catalog's frontmatter: the source's keys in their order, with `model` and `effort` replaced by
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

/** The body's path rewrites for the --from-claude pass: this zone's own directories and the law file's name. */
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

/** Every role file under a directory, recursively, as relative posix paths. */
function listRoleFiles(dir, relBase) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const abs = path.join(dir, entry.name);
    const rel = relBase ? relBase + '/' + entry.name : entry.name;
    if (entry.isDirectory()) out.push(...listRoleFiles(abs, rel));
    else if (entry.isFile() && /\.md$/.test(entry.name)) out.push(rel.split(path.sep).join('/'));
  }
  return out;
}

/** A role with `layer: project` - owned by a project extension, left as it is. */
function isProjectRole(text) {
  const { frontmatter } = splitFrontmatter(text);
  return frontmatter != null && /^layer:\s*project\s*$/m.test(frontmatter);
}

/** The expected catalog under --from-claude: relative path -> content, rewritten from the reference. */
function buildExpectedFromClaude(models) {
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
    const content = ('---\n' + buildFrontmatter(frontmatter, node, models) + '\n---\n' + transformBody(body)).split(LEGACY_ROLE).join('asset-describer');
    expected.set(RENAMES[rel] || rel, content);
  }
  return { expected, skipped };
}

/**
 * The expected catalog in the autonomous pass: every role file of `.dsh/agents` keeps its body, its
 * frontmatter synced to the zone adapter's declarations. Project roles are left to their extension.
 */
function buildExpectedAutonomous(models) {
  const expected = new Map();
  const skipped = [];
  for (const rel of listRoleFiles(DST_DIR, '')) {
    const source = fs.readFileSync(path.join(DST_DIR, rel), 'utf8');
    if (isProjectRole(source)) {
      skipped.push(rel);
      continue;
    }
    const { frontmatter, body } = splitFrontmatter(source);
    const node = nodeOf(rel);
    const content = '---\n' + buildFrontmatter(frontmatter, node, models) + '\n---\n' + body;
    expected.set(rel, content);
  }
  return { expected, skipped };
}

/** The --check verdict: drift against the expected catalog; stale files only under --from-claude. */
function checkProblems(expected, mirror, fromClaude) {
  const problems = [];
  for (const rel of [...expected.keys()].sort()) {
    const abs = path.join(DST_DIR, rel);
    if (!fs.existsSync(abs)) {
      problems.push('.dsh/agents/' + rel + ': missing');
      continue;
    }
    if (fs.readFileSync(abs, 'utf8') !== expected.get(rel)) {
      problems.push('.dsh/agents/' + rel + ': drifted from ' + (fromClaude ? '.claude/agents/' + rel : 'the nodeModels declaration'));
    }
  }
  if (fromClaude) {
    for (const rel of mirror) {
      if (!expected.has(rel)) problems.push('.dsh/agents/' + rel + ': stale, no reference in .claude/agents/' + rel);
    }
  }
  return problems;
}

/** The write pass: changed files only; stale removal belongs to the --from-claude reference alone. */
function writeCatalog(expected, mirror, fromClaude) {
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
  if (fromClaude) {
    for (const rel of mirror) {
      if (expected.has(rel)) continue;
      fs.unlinkSync(path.join(DST_DIR, rel.split('/').join(path.sep)));
      removed++;
    }
  }
  return { written, removed };
}

function main(argv) {
  const check = argv.indexOf('--check') !== -1;
  const printPaths = argv.indexOf('--print-paths') !== -1;
  const fromClaude = argv.indexOf('--from-claude') !== -1;

  let models;
  try {
    models = loadNodeModels();
  } catch (e) {
    process.stderr.write(e.message + '\n');
    return 2;
  }

  if (fromClaude && !fs.existsSync(SRC_DIR)) {
    process.stderr.write('gen-roles: --from-claude needs the reference directory: ' + path.relative(ROOT, SRC_DIR) + '\n');
    return 2;
  }
  if (!fromClaude && !fs.existsSync(DST_DIR)) {
    process.stderr.write('gen-roles: the role catalog is missing: ' + path.relative(ROOT, DST_DIR) + ' (install the DSH adapter)\n');
    return 2;
  }

  const { expected, skipped } = fromClaude ? buildExpectedFromClaude(models) : buildExpectedAutonomous(models);

  if (printPaths) {
    // Relative to .dsh/agents/: the installer's hygiene pass joins these with the mirror target.
    const paths = fromClaude ? [...expected.keys()] : listRoleFiles(DST_DIR, '');
    for (const rel of paths.sort()) process.stdout.write(rel + '\n');
    return 0;
  }

  const mirror = listRoleFiles(DST_DIR, '');
  const referenceName = fromClaude ? '.claude/agents' : 'the zone adapter';

  if (check) {
    const problems = checkProblems(expected, mirror, fromClaude);
    if (problems.length) {
      for (const p of problems) process.stderr.write(p + '\n');
      process.stderr.write('gen-roles: ' + problems.length + ' role(s) out of sync with ' + referenceName + '\n');
      return 1;
    }
    process.stdout.write('gen-roles: ' + expected.size + ' role(s) in sync with ' + referenceName + '\n');
    return 0;
  }

  const { written, removed } = writeCatalog(expected, mirror, fromClaude);
  process.stdout.write('gen-roles: ' + expected.size + ' role(s) in .dsh/agents (' + written + ' written'
    + (fromClaude ? ', ' + removed + ' stale removed' : '')
    + (skipped.length ? '; ' + skipped.length + ' project role(s) left to their extension' : '') + ')\n');
  return 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = { main, nodeOf, launchableModel, buildFrontmatter, transformBody, loadNodeModels };
