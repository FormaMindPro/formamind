#!/usr/bin/env node
'use strict';

/**
 * lint-agent-keys.cjs - Shared core frontmatter and structure linter for engine agent files.
 *
 * Parameterized by zone profile (`zcode`, `dsh`, `gemini`) with closed allowed-key sets
 * matching each zone's host contract.
 *
 * CLI:
 *   node .forma/rules/lint-agent-keys.cjs --zone <zcode|dsh|gemini> [directory]
 *
 * Exit codes:
 *   0 - clean (no violations)
 *   1 - violations found (one line per violation)
 *   2 - target directory missing
 *
 * ASCII only (prohibition 19). Zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');

const KEY_LINE_RE = /^([A-Za-z][A-Za-z0-9_-]*):/;
const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
const ON_DEMAND_RE = /(?:^|[\\/])on-demand(?:[\\/]|$)/;
const NODE_FILES = ['intent.md', 'spec.md', 'kit.md', 'run.md', 'core.md'];
const EFFORTS = ['low', 'medium', 'high', 'max', 'xhigh'];

const PROFILES = {
  zcode: {
    keys: ['name', 'description', 'model', 'effort', 'tier', 'uses', 'tools', 'aliases', 'omitClaudeMd', 'layer'],
    defaultRelDir: path.join('.zcode', 'agents'),
    skipOnDemandNoFrontmatter: false,
    checkStructure: false,
    msgPrefix: 'zlint',
  },
  gemini: {
    keys: [
      'name',
      'description',
      'model',
      'effort',
      'tier',
      'uses',
      'tools',
      'skills',
      'aliases',
      'omitClaudeMd',
      'excludeDefaultComponents',
    ],
    defaultRelDir: path.join('.agents', 'plugins', 'forma', 'agents'),
    skipOnDemandNoFrontmatter: true,
    checkStructure: false,
    msgPrefix: 'glint',
  },
  dsh: {
    keys: ['name', 'description', 'model', 'effort', 'tier', 'uses', 'tools', 'aliases', 'omitClaudeMd', 'layer'],
    defaultRelDir: path.join('.dsh', 'agents'),
    skipOnDemandNoFrontmatter: false,
    checkStructure: true,
    msgPrefix: null,
  },
};

function loadI18n() {
  const candidates = [
    path.resolve(__dirname, '..', 'i18n', 'index.cjs'),
    path.resolve(process.cwd(), '.forma', 'i18n', 'index.cjs'),
    path.resolve(__dirname, '../../../core/i18n/index.cjs'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      try { return require(p); } catch { /* next */ }
    }
  }
  return null;
}

function getProfile(zone) {
  const key = String(zone || 'zcode').toLowerCase().trim();
  return PROFILES[key] || PROFILES.zcode;
}

function formatMsg(profile, code, params) {
  if (profile.msgPrefix) {
    const i18n = loadI18n();
    if (i18n) {
      try { return i18n.message(profile.msgPrefix + '.' + code, params, 'ru'); } catch { /* fallback */ }
    }
  }
  if (code === 'no_frontmatter') return params.rel + ': no frontmatter block';
  if (code === 'unknown_key') return params.rel + ': unknown key `' + params.key + '`; allowed: ' + params.keys;
  if (code === 'dir_not_found') return 'lint-agent-keys: the directory is missing: ' + params.dir;
  if (code === 'clean') return 'lint-agent-keys: ' + params.count + ' file(s) clean (' + params.keys + ')';
  return code;
}

/** All .md files under dir, recursively, in deterministic order: [{ file, abs, rel }]. */
function listMd(dir, base = '') {
  const out = [];
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const abs = path.join(dir, e.name);
    const rel = base ? base + '/' + e.name : e.name;
    if (e.isDirectory()) out.push(...listMd(abs, rel));
    else if (e.isFile() && e.name.endsWith('.md')) out.push({ file: abs, abs, rel });
  }
  return out;
}

function lintText(rel, text, zone) {
  const profile = typeof zone === 'string' ? getProfile(zone) : (zone || PROFILES.zcode);
  const allowed = new Set(profile.keys);
  const m = FRONTMATTER_RE.exec(text);
  if (!m) {
    if (profile.skipOnDemandNoFrontmatter && ON_DEMAND_RE.test(rel)) return [];
    return [formatMsg(profile, 'no_frontmatter', { rel })];
  }

  const bad = [];
  const fields = {};
  for (const raw of m[1].split(/\r?\n/)) {
    const line = profile.checkStructure ? raw.trim() : raw;
    if (profile.checkStructure && !line) continue;
    const km = KEY_LINE_RE.exec(line);
    if (!km) {
      if (profile.checkStructure) {
        bad.push(rel + ': a frontmatter line is not a `key: value` pair: ' + line.slice(0, 60));
      }
      continue;
    }
    if (!allowed.has(km[1])) {
      bad.push(formatMsg(profile, 'unknown_key', { rel, key: km[1], keys: profile.keys.join(', ') }));
    }
    if (profile.checkStructure) {
      if (fields[km[1]] !== undefined) bad.push(rel + ': duplicate key `' + km[1] + '`');
      fields[km[1]] = line.slice(km[0].length).trim();
    }
  }

  if (profile.checkStructure) {
    if (!fields.model) bad.push(rel + ': no `model`');
    if (!fields.effort) bad.push(rel + ': no `effort`');
    else if (!EFFORTS.includes(fields.effort)) bad.push(rel + ': `effort` is not one of ' + EFFORTS.join('|') + ': ' + fields.effort);
    if (fields.model && fields.effort) {
      const suffix = /\$([A-Za-z]+)$/.exec(fields.model);
      if (suffix && suffix[1] !== fields.effort) bad.push(rel + ': the model suffix `$' + suffix[1] + '` disagrees with `effort: ' + fields.effort + '`');
      if (fields.model.endsWith('$')) bad.push(rel + ': `model` ends with a bare `$`');
    }
    const isOnDemand = rel === 'on-demand' || rel.indexOf('on-demand/') === 0;
    if (!isOnDemand) {
      if (!fields.name) bad.push(rel + ': no `name`');
      if (!fields.description) bad.push(rel + ': no `description`');
    }
    if (fields.name && !/^[A-Za-z0-9][A-Za-z0-9-]*$/.test(fields.name)) {
      bad.push(rel + ': `name` is not a plain role name: ' + fields.name);
    }
    const body = text.slice(m[0].length);
    if (!body.trim()) {
      bad.push(rel + ': empty body');
    } else {
      const firstLine = body.split(/\r?\n/).find((l) => l.trim() !== '') || '';
      if (!/^#\s+\S/.test(firstLine.trim())) bad.push(rel + ': the body does not start with an H1 heading');
      if (NODE_FILES.includes(rel) && !/^##\s+\S/m.test(body)) bad.push(rel + ': a node role has no `## ` section');
    }
  }

  return bad;
}

function lintDir(targetDir, zone) {
  const files = listMd(targetDir);
  const problems = files.flatMap(({ abs, rel }) => lintText(rel, fs.readFileSync(abs, 'utf8'), zone));
  return { files, problems };
}

function run(opts) {
  const options = opts && typeof opts === 'object' ? opts : {};
  const zone = String(options.zone || 'zcode').toLowerCase();
  const profile = getProfile(zone);
  const root = options.root ? path.resolve(options.root) : process.cwd();
  const dir = options.dir ? path.resolve(options.dir) : path.join(root, profile.defaultRelDir);

  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
    process.stderr.write(formatMsg(profile, 'dir_not_found', { dir }) + '\n');
    return 2;
  }

  const { files, problems } = lintDir(dir, profile);
  if (problems.length) {
    for (const p of problems) process.stderr.write(p + '\n');
    if (profile.checkStructure) {
      process.stderr.write('lint-agent-keys: ' + problems.length + ' violation(s) in ' + files.length + ' file(s)\n');
    }
    return 1;
  }
  process.stdout.write(formatMsg(profile, 'clean', { count: files.length, keys: profile.keys.join(', ') }) + '\n');
  return 0;
}

function main(argv) {
  const args = Array.isArray(argv) ? argv.slice() : process.argv.slice(2);
  let zone = 'zcode';
  const zIdx = args.indexOf('--zone');
  if (zIdx >= 0 && args[zIdx + 1]) {
    zone = args[zIdx + 1];
    args.splice(zIdx, 2);
  }
  return run({ zone, dir: args[0] || undefined });
}

module.exports = {
  PROFILES,
  getProfile,
  listMd,
  lintText,
  lintDir,
  run,
  main,
};

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}
