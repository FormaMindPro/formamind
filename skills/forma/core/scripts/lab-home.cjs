#!/usr/bin/env node
'use strict';

// Isolated disposable polygon manager (`forma lab create|teardown|status`).
// Pure Node.js, strict ASCII (prohibition 19), zero project traces (prohibition 16).

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const MARKER_FILE = '.forma-lab-home';
const MARKER_SCHEMA = 'forma-lab@1';

const LAB_HELP = [
  'Usage: forma lab <create|teardown|status> [options]',
  '',
  'Commands:',
  '  create [<dir>] [--tmp] [--force]  Create an isolated git+board polygon with .forma-lab-home marker',
  '  teardown <dir>                    Remove a verified lab polygon (refuses unmarked directories)',
  '  status [<dir>] [--json]           Inspect .forma-lab-home marker and FORMA_LAB_GATE status',
  '  --help                            Show this help message and exit',
  '',
].join('\n');

function normForCompare(p) {
  const resolved = path.resolve(p);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function resolveTmpRoot() {
  const raw = process.env.FORMA_TEST_TMP;
  if (raw) {
    const resolved = path.resolve(raw);
    try {
      fs.mkdirSync(resolved, { recursive: true });
      fs.accessSync(resolved, fs.constants.W_OK);
      return resolved;
    } catch {
      // Fallback to OS temp dir when FORMA_TEST_TMP is unavailable.
    }
  }
  const fallback = path.join(os.tmpdir(), 'forma-lab');
  fs.mkdirSync(fallback, { recursive: true });
  return fallback;
}

function parseLabArgs(argv) {
  const opts = { cmd: null, dir: null, force: false, tmp: false, json: false, help: false };
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--force' || a === '-f') opts.force = true;
    else if (a === '--tmp') opts.tmp = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--dir' && argv[i + 1]) opts.dir = argv[++i];
    else if (a.startsWith('--dir=')) opts.dir = a.slice(6);
    else if (a.startsWith('-')) throw new Error('Unknown flag: ' + a);
    else positional.push(a);
  }
  if (positional.length > 0) opts.cmd = positional[0];
  if (!opts.dir && positional.length > 1) opts.dir = positional[1];
  return opts;
}

function readLabMarker(dir) {
  const resolved = path.resolve(dir);
  const markerPath = path.join(resolved, MARKER_FILE);
  if (!fs.existsSync(markerPath)) {
    return { valid: false, reason: 'missing .forma-lab-home marker', markerPath, data: null };
  }
  let stat;
  try {
    stat = fs.lstatSync(markerPath);
  } catch (err) {
    return { valid: false, reason: err.message, markerPath, data: null };
  }
  if (!stat.isFile() || stat.isSymbolicLink()) {
    return { valid: false, reason: '.forma-lab-home is not a regular file', markerPath, data: null };
  }
  let data;
  try {
    data = JSON.parse(fs.readFileSync(markerPath, 'utf8'));
  } catch {
    return { valid: false, reason: 'invalid JSON in .forma-lab-home', markerPath, data: null };
  }
  if (!data || data.schema !== MARKER_SCHEMA || typeof data.labRoot !== 'string' || !data.labRoot.trim()) {
    return { valid: false, reason: 'invalid schema or labRoot in .forma-lab-home', markerPath, data };
  }
  if (normForCompare(data.labRoot) !== normForCompare(resolved)) {
    return { valid: false, reason: 'labRoot in .forma-lab-home does not match target directory', markerPath, data };
  }
  return { valid: true, reason: null, markerPath, data };
}

function resolveCreateDir(opts) {
  if (opts.tmp) {
    const tmpBase = resolveTmpRoot();
    if (!opts.dir) {
      return path.join(tmpBase, `forma-lab-${process.pid}-${Date.now()}`);
    }
    return path.isAbsolute(opts.dir) ? path.resolve(opts.dir) : path.resolve(tmpBase, opts.dir);
  }
  if (!opts.dir) {
    throw new Error('create requires <dir> (or pass --tmp)');
  }
  return path.resolve(opts.dir);
}

function initIsolatedGit(labRoot) {
  if (!fs.existsSync(path.join(labRoot, '.git'))) {
    const init = spawnSync('git', ['-C', labRoot, 'init', '-q'], { encoding: 'utf8', windowsHide: true });
    if (init.error || init.status !== 0) {
      const msg = (init.stderr || (init.error && init.error.message) || 'git init failed').trim();
      throw new Error(msg);
    }
  }
  spawnSync('git', ['-C', labRoot, 'config', 'user.name', 'Forma Lab'], { encoding: 'utf8', windowsHide: true });
  spawnSync('git', ['-C', labRoot, 'config', 'user.email', 'lab@example.invalid'], { encoding: 'utf8', windowsHide: true });
}

function createLab(opts) {
  const labRoot = resolveCreateDir(opts);
  if (fs.existsSync(labRoot)) {
    const st = fs.lstatSync(labRoot);
    if (!st.isDirectory()) throw new Error('Target exists and is not a directory: ' + labRoot);
    const entries = fs.readdirSync(labRoot);
    if (entries.length > 0 && !opts.force) {
      throw new Error('Refusing to initialize non-empty directory without --force: ' + labRoot);
    }
  }

  fs.mkdirSync(path.join(labRoot, '.devtool', 'features'), { recursive: true });
  fs.mkdirSync(path.join(labRoot, '.forma', 'living'), { recursive: true });
  fs.writeFileSync(path.join(labRoot, '.devtool', 'features', '.gitkeep'), '', 'utf8');
  fs.writeFileSync(path.join(labRoot, '.forma', 'living', '.gitkeep'), '', 'utf8');
  const gitignorePath = path.join(labRoot, '.gitignore');
  if (!fs.existsSync(gitignorePath)) {
    fs.writeFileSync(gitignorePath, `${MARKER_FILE}\n.env\n`, 'utf8');
  }

  const marker = {
    schema: MARKER_SCHEMA,
    createdAt: new Date().toISOString(),
    labRoot,
    pid: process.pid,
  };
  fs.writeFileSync(path.join(labRoot, MARKER_FILE), JSON.stringify(marker, null, 2) + '\n', 'utf8');
  initIsolatedGit(labRoot);

  return { labRoot, markerPath: path.join(labRoot, MARKER_FILE), marker };
}

function teardownLab(dir) {
  if (!dir) throw new Error('teardown requires <dir>');
  const labRoot = path.resolve(dir);
  if (!fs.existsSync(labRoot)) {
    return { ok: false, reason: 'directory does not exist: ' + labRoot, labRoot };
  }
  const st = fs.lstatSync(labRoot);
  if (!st.isDirectory()) {
    return { ok: false, reason: 'target is not a directory: ' + labRoot, labRoot };
  }
  const check = readLabMarker(labRoot);
  if (!check.valid) {
    return { ok: false, reason: 'refusing teardown: ' + check.reason, labRoot };
  }
  fs.rmSync(labRoot, { recursive: true, force: true });
  return { ok: true, labRoot };
}

function statusLab(dir) {
  const target = path.resolve(dir || process.env.FORMA_LAB_ROOT || process.cwd());
  const exists = fs.existsSync(target);
  const check = exists ? readLabMarker(target) : { valid: false, reason: 'directory does not exist', data: null };
  const gateVal = String(process.env.FORMA_LAB_GATE || '').trim().toLowerCase();
  const gateActive = gateVal === '1' || gateVal === 'true';
  return {
    labRoot: target,
    exists,
    markerValid: check.valid,
    markerReason: check.reason,
    marker: check.data,
    gitInitialized: fs.existsSync(path.join(target, '.git')),
    hasFeaturesDir: fs.existsSync(path.join(target, '.devtool', 'features')),
    hasLivingDir: fs.existsSync(path.join(target, '.forma', 'living')),
    gateEnvActive: gateActive,
    gateEnvRoot: process.env.FORMA_LAB_ROOT || null,
  };
}

function printStatus(st, asJson) {
  if (asJson) {
    console.log(JSON.stringify(st, null, 2));
    return;
  }
  console.log(`labRoot: ${st.labRoot}`);
  console.log(`exists: ${st.exists}`);
  console.log(`markerValid: ${st.markerValid}${st.markerReason ? ' (' + st.markerReason + ')' : ''}`);
  console.log(`git: ${st.gitInitialized}, features: ${st.hasFeaturesDir}, living: ${st.hasLivingDir}`);
  console.log(`FORMA_LAB_GATE=${st.gateEnvActive ? '1' : '0'}`);
  if (st.gateEnvRoot) console.log(`FORMA_LAB_ROOT=${st.gateEnvRoot}`);
}

function main(argv = process.argv.slice(2)) {
  let opts;
  try {
    opts = parseLabArgs(argv);
  } catch (err) {
    console.error(err.message);
    process.stderr.write(LAB_HELP);
    return 2;
  }
  if (opts.help || !opts.cmd || opts.cmd === 'help') {
    process.stdout.write(LAB_HELP);
    return 0;
  }
  if (opts.cmd === 'create') {
    try {
      const res = createLab(opts);
      console.log(`Created Forma lab polygon: ${res.labRoot}`);
      console.log(`Marker: ${res.markerPath}`);
      console.log(`FORMA_LAB_GATE=1`);
      console.log(`FORMA_LAB_ROOT=${res.labRoot}`);
      return 0;
    } catch (err) {
      console.error(err.message);
      return 1;
    }
  }
  if (opts.cmd === 'teardown') {
    try {
      const res = teardownLab(opts.dir);
      if (!res.ok) {
        console.error(res.reason);
        return 1;
      }
      console.log(`Removed Forma lab polygon: ${res.labRoot}`);
      return 0;
    } catch (err) {
      console.error(err.message);
      return 1;
    }
  }
  if (opts.cmd === 'status') {
    printStatus(statusLab(opts.dir), opts.json);
    return 0;
  }
  console.error('Unknown lab subcommand: ' + opts.cmd);
  process.stderr.write(LAB_HELP);
  return 2;
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = {
  MARKER_FILE,
  MARKER_SCHEMA,
  LAB_HELP,
  parseLabArgs,
  readLabMarker,
  createLab,
  teardownLab,
  statusLab,
  main,
};
