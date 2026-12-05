#!/usr/bin/env node
'use strict';

/**
 * lint-agent-keys.cjs - the frontmatter/structure lint of the DSH zone's agent files.
 *
 * A closed key list fixed by this zone's fact: a typoed key is an error with the file's address and
 * the key's name (exit 1), not silence. The structure is checked too: a role file has a frontmatter
 * block, every file carries `model` and `effort` (the mirror generator writes them), a non-on-demand
 * role carries `name` and `description` and starts its body with an H1 heading, and the five node
 * roles have at least one `## ` section. The model address, when it carries the launchable effort
 * suffix, must match the `effort` line.
 *
 *   node .dsh/scripts/lint-agent-keys.cjs [directory]
 *
 * The default directory is `.dsh/agents` (recursively). Exit codes:
 *   0 - no violations; 1 - errors found (a line per violation); 2 - the directory is missing.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_DIR = path.join(ROOT, '.dsh', 'agents');

/** The closed list of this zone's frontmatter keys. */
const KEYS = ['name', 'description', 'model', 'effort', 'tier', 'uses', 'tools', 'omitClaudeMd', 'layer'];
const NODE_FILES = ['intent.md', 'spec.md', 'kit.md', 'run.md', 'core.md'];
const EFFORTS = ['low', 'medium', 'high', 'max', 'xhigh'];
const KEY_LINE_RE = /^([A-Za-z][A-Za-z0-9_-]*):/;
const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

function listMarkdown(dir, relBase, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const abs = path.join(dir, entry.name);
    const rel = relBase ? relBase + '/' + entry.name : entry.name;
    if (entry.isDirectory()) listMarkdown(abs, rel, out);
    else if (entry.isFile() && /\.md$/.test(entry.name)) out.push({ abs, rel });
  }
  return out;
}

function lintFile(file, violations) {
  const text = fs.readFileSync(file.abs, 'utf8');
  const fail = (why) => violations.push(file.rel + ': ' + why);
  const m = FRONTMATTER_RE.exec(text);
  if (!m) {
    fail('no frontmatter block');
    return;
  }
  const fields = {};
  for (const raw of m[1].split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const key = KEY_LINE_RE.exec(line);
    if (!key) {
      fail('a frontmatter line is not a `key: value` pair: ' + line.slice(0, 60));
      continue;
    }
    if (KEYS.indexOf(key[1]) === -1) fail('unknown key `' + key[1] + '`; allowed: ' + KEYS.join(', '));
    if (fields[key[1]] !== undefined) fail('duplicate key `' + key[1] + '`');
    fields[key[1]] = line.slice(key[0].length).trim();
  }

  if (!fields.model) fail('no `model`');
  if (!fields.effort) fail('no `effort`');
  else if (EFFORTS.indexOf(fields.effort) === -1) fail('`effort` is not one of ' + EFFORTS.join('|') + ': ' + fields.effort);
  if (fields.model && fields.effort) {
    const suffix = /\$([A-Za-z]+)$/.exec(fields.model);
    if (suffix && suffix[1] !== fields.effort) fail('the model suffix `$' + suffix[1] + '` disagrees with `effort: ' + fields.effort + '`');
    if (fields.model.endsWith('$')) fail('`model` ends with a bare `$`');
  }

  const isOnDemand = file.rel === 'on-demand' || file.rel.indexOf('on-demand/') === 0;
  if (!isOnDemand) {
    if (!fields.name) fail('no `name`');
    if (!fields.description) fail('no `description`');
  }
  if (fields.name && !/^[A-Za-z0-9][A-Za-z0-9-]*$/.test(fields.name)) fail('`name` is not a plain role name: ' + fields.name);

  const body = text.slice(m[0].length);
  if (!body.trim()) {
    fail('empty body');
    return;
  }
  const firstLine = body.split(/\r?\n/).find((line) => line.trim() !== '') || '';
  if (!/^#\s+\S/.test(firstLine.trim())) fail('the body does not start with an H1 heading');
  if (NODE_FILES.indexOf(file.rel) !== -1 && !/^##\s+\S/m.test(body)) fail('a node role has no `## ` section');
}

function main(argv) {
  const dir = path.resolve(argv[0] || DEFAULT_DIR);
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
    process.stderr.write('lint-agent-keys: the directory is missing: ' + dir + '\n');
    return 2;
  }
  const files = listMarkdown(dir, '', []);
  const violations = [];
  for (const file of files) lintFile(file, violations);
  if (violations.length) {
    for (const v of violations) process.stderr.write(v + '\n');
    process.stderr.write('lint-agent-keys: ' + violations.length + ' violation(s) in ' + files.length + ' file(s)\n');
    return 1;
  }
  process.stdout.write('lint-agent-keys: ' + files.length + ' file(s) clean (' + KEYS.join(', ') + ')\n');
  return 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = { main, KEYS };
