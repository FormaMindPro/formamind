#!/usr/bin/env node
'use strict';

/**
 * verify-profile.cjs - the DSH zone's own answer to the protocol installer.
 *
 * Shape: `.forma/verify/verify-install.cjs` loads a manifest entry `engines[].profile` with
 * `require()` and calls `check(ctx)`; the findings become the installer's rows. This file therefore
 * exports `{ id: 'dsh', check }` like its neighbours.
 *
 *   node .dsh/verify-profile.cjs --check [--json]
 *
 * Without the manifest (it arrives with the protocol layer), the fallback expectation lists this
 * zone's own files - the same list the installer would record. The catalog check runs
 * `gen-roles.cjs --check` (autonomous: the catalog syncs with the zone adapter, no other engine zone
 * is required); the behaviour check runs the zone test; nothing here writes the profile.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
let runCounter = 0;
const foreignDirs = ['node_modules'];

/** The files this zone installs; the fallback for a manifest that has not recorded its expect yet. */
const DEFAULT_EXPECT = {
  files: [
    '.dsh/forma-adapter.cjs',
    '.dsh/rules/dsh-8.md',
    '.dsh/scripts/gen-roles.cjs',
    '.dsh/scripts/lint-agent-keys.cjs',
    '.dsh/scripts/spend.cjs',
    '.dsh/tests/test-dsh-adapter.cjs',
    '.dsh/verify-profile.cjs',
    '.dsh/agents/intent.md',
    '.dsh/agents/on-demand/intent-session-start.md',
    '.dsh/skills/.gitkeep',
    '.dsh/skills/human-register/SKILL.md',
    '.dsh/plugins/forma-dashboard/package.json',
    '.dsh/plugins/forma-dashboard/index.js',
    '.dsh/plugins/forma-dashboard/client.js',
    '.dsh/plugins/forma-dashboard/server.mjs',
    '.dsh/plugins/forma-dashboard/cordis.patch.yml',
  ],
};

function walkFiles(dir, out) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (foreignDirs.indexOf(entry.name) !== -1) continue;
      walkFiles(abs, out);
    } else if (entry.isFile() && /\.md$/.test(entry.name)) out.push(abs);
  }
  return out;
}

/**
 * Runs a node script with file-redirected stdio: a sandbox may forbid the named pipes of a piped
 * spawn, and this file must stay usable under any sandbox mode.
 */
function runNode(args) {
  const { spawnSync } = require('child_process');
  const base = path.join(os.tmpdir(), 'dsh-verify-' + process.pid + '-' + (runCounter++));
  const outPath = base + '.out';
  const errPath = base + '.err';
  const outFd = fs.openSync(outPath, 'w');
  const errFd = fs.openSync(errPath, 'w');
  let result;
  try {
    result = spawnSync(process.execPath, args, { cwd: ROOT, stdio: ['ignore', outFd, errFd] });
  } finally {
    fs.closeSync(outFd);
    fs.closeSync(errFd);
  }
  let stdout = '';
  let stderr = '';
  try {
    stdout = fs.readFileSync(outPath, 'utf8');
    stderr = fs.readFileSync(errPath, 'utf8');
  } catch {
    stdout = '';
  }
  try {
    fs.unlinkSync(outPath);
    fs.unlinkSync(errPath);
  } catch {
    // temp files are best-effort
  }
  return { status: result.status, error: result.error, stdout, stderr };
}

function firstLines(text, count) {
  return String(text || '')
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .slice(0, count)
    .join(' / ');
}

function checkFiles(ctx, expect, out) {
  for (const rel of expect.files || []) {
    const abs = path.join(ctx.root, rel);
    if (!fs.existsSync(abs)) out.push(ctx.finding(rel, 'installer file', 'file missing'));
  }
}

function checkMirror(ctx, out) {
  const script = path.join(ctx.root, '.dsh', 'scripts', 'gen-roles.cjs');
  if (!fs.existsSync(script)) {
    out.push(ctx.finding('.dsh/agents - the role catalog', 'gen-roles.cjs from the installer', 'gen-roles.cjs is missing'));
    return;
  }
  const result = runNode([script, '--check']);
  if (result.status !== 0) {
    out.push(ctx.finding(
      '.dsh/agents - the role catalog',
      'in sync with the zone adapter (gen-roles --check)',
      'exit ' + result.status + ': ' + (firstLines(result.stderr || result.stdout, 3) || 'no output'),
    ));
  }
}

/** Every backticked `name.md` in §8 must exist somewhere the zone can reach. */
function checkReferences(ctx, out) {
  const rulesPath = path.join(ctx.root, '.dsh', 'rules', 'dsh-8.md');
  if (!fs.existsSync(rulesPath)) return;
  const text = fs.readFileSync(rulesPath, 'utf8');
  const known = new Set();
  for (const dir of ['.dsh', '.claude', '.agents', '.forma']) {
    for (const file of walkFiles(path.join(ctx.root, dir), [])) known.add(path.basename(file));
  }
  const seen = new Set();
  for (const match of text.matchAll(/`([a-z][a-z0-9-]*\.md)`/g)) seen.add(match[1]);
  for (const name of seen) {
    if (!known.has(name)) out.push(ctx.finding('.dsh/rules/dsh-8.md', 'a reference to ' + name + ' that exists', 'no such file in the zone'));
  }
}

function checkBehavior(ctx, out) {
  if (!ctx.behavior) return;
  const test = path.join(ctx.root, '.dsh', 'tests', 'test-dsh-adapter.cjs');
  if (!fs.existsSync(test)) {
    out.push(ctx.finding('.dsh/tests/test-dsh-adapter.cjs', 'zone test from the installer', 'test file missing'));
    return;
  }
  const result = runNode([test]);
  if (result.status !== 0) {
    out.push(ctx.finding(
      '.dsh/tests/test-dsh-adapter.cjs',
      'exit 0 (adapter contract, mirror, spend, clean zone)',
      'exit ' + result.status + ': ' + (firstLines(result.stdout + '\n' + result.stderr, 3) || 'no output'),
    ));
  }
}

/** The installer's entry point: expectations from the manifest, findings through ctx.finding. */
function check(ctx) {
  const root = ctx.root || ROOT;
  const expect = (ctx.engine && ctx.engine.expect) || DEFAULT_EXPECT;
  const out = [];
  const local = {
    root,
    behavior: ctx.behavior,
    finding: (address, expected, found) => (typeof ctx.finding === 'function'
      ? ctx.finding(address, expected, found)
      : { address, expected, found }),
  };
  checkFiles(local, expect, out);
  checkMirror(local, out);
  checkReferences(local, out);
  checkBehavior(local, out);
  return out;
}

function main(argv) {
  const json = argv.indexOf('--json') !== -1;
  const checkOnly = argv.indexOf('--check') !== -1;
  if (!json && !checkOnly) {
    process.stderr.write('usage: node .dsh/verify-profile.cjs --check [--json]\n');
    return 1;
  }
  const findings = check({ root: ROOT, engine: { expect: DEFAULT_EXPECT }, behavior: true });
  if (json) {
    process.stdout.write(JSON.stringify({ id: 'dsh', ok: findings.length === 0, findings }, null, 2) + '\n');
    return findings.length ? 1 : 0;
  }
  if (findings.length) {
    for (const f of findings) process.stderr.write(f.address + ': expected ' + f.expected + ', found ' + f.found + '\n');
    process.stderr.write('verify-profile dsh: ' + findings.length + ' finding(s)\n');
    return 1;
  }
  process.stdout.write('verify-profile dsh: check is clear\n');
  return 0;
}

module.exports = { id: 'dsh', check };

if (require.main === module) process.exitCode = main(process.argv.slice(2));
