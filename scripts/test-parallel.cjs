#!/usr/bin/env node
'use strict';

// Parallel test runner with persistent LPT timings cache, per-file FORMA_TEST_TMP isolation,
// host health concurrency capping, --all-suites discovery (JS protocol + UI plugins + cargo test),
// and JSON timings output.
// Pure Node.js, strict ASCII (prohibition 19), zero project traces (prohibition 16).

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const PROTOCOL_ROOT = path.resolve(__dirname, '..');
const DEFAULT_TEST_DIR = path.join(PROTOCOL_ROOT, 'test');
const DEFAULT_TIMINGS_NAME = 'forma-test-timings.json';
const DEFAULT_JOBS = 4;
const HEALTH_TIMEOUT_MS = 500;
const NATIVE_BIN_NAME = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';
const DEFAULT_CARGO_HINT_MS = 45000;
const DEFAULT_RAM_CARGO_TARGET = 'R:\\forma-tmp\\cargo-target';

const HEAVY_SUITE_HINTS_MS = {
  'card-move.test.cjs': 90000,
  'engines-install.test.cjs': 80000,
  'checks-output.test.cjs': 70000,
  'dashboard-web.test.cjs': 60000,
  'cargo:native/forma-core': DEFAULT_CARGO_HINT_MS,
};

const HELP = [
  'Usage: node test-parallel.cjs [--jobs <N>] [--dir <testDir>] [--all-suites] [--timings <jsonPath>] [--self-test] [--help]',
  '',
  'Options:',
  '  --jobs <N>         Maximum parallel test workers (default: 4; capped by forma-core health)',
  '  --dir <testDir>    Directory to scan recursively for *.test.cjs (default: .forma/protocol/test)',
  '  --all-suites       Include JS protocol tests, UI plugin tests, and cargo test for native/forma-core',
  '  --timings <path>   JSON timings cache path (default: $FORMA_TEST_TMP/forma-test-timings.json)',
  '  --self-test        Run isolated synthetic self-tests and exit',
  '  --help             Show this help message and exit',
  '',
].join('\n');

function parseArgs(argv) {
  const opts = {
    jobs: DEFAULT_JOBS,
    dir: DEFAULT_TEST_DIR,
    timings: null,
    allSuites: false,
    selfTest: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--self-test') opts.selfTest = true;
    else if (arg === '--all-suites') opts.allSuites = true;
    else if (arg === '--jobs' && argv[i + 1]) opts.jobs = Number(argv[++i]);
    else if (arg.startsWith('--jobs=')) opts.jobs = Number(arg.slice(7));
    else if (arg === '--dir' && argv[i + 1]) opts.dir = path.resolve(argv[++i]);
    else if (arg.startsWith('--dir=')) opts.dir = path.resolve(arg.slice(6));
    else if (arg === '--timings' && argv[i + 1]) opts.timings = path.resolve(argv[++i]);
    else if (arg.startsWith('--timings=')) opts.timings = path.resolve(arg.slice(10));
    else throw new Error('Unknown argument: ' + arg);
  }
  if (!Number.isInteger(opts.jobs) || opts.jobs < 1) {
    throw new Error('Invalid --jobs value: must be a positive integer');
  }
  return opts;
}

function resolveBaseTmp(overrideTmp) {
  const raw = overrideTmp || process.env.FORMA_TEST_TMP;
  if (raw) {
    const resolved = path.resolve(raw);
    try {
      fs.mkdirSync(resolved, { recursive: true });
      fs.accessSync(resolved, fs.constants.W_OK);
      return resolved;
    } catch {
      // Fallback to OS temp dir if custom tmp path is unavailable.
    }
  }
  const fallback = path.join(os.tmpdir(), 'forma-parallel-tmp');
  fs.mkdirSync(fallback, { recursive: true });
  return fallback;
}

function resolveTimingsPath(overrideTimings, baseTmp) {
  if (overrideTimings) return path.resolve(overrideTimings);
  return path.join(baseTmp, DEFAULT_TIMINGS_NAME);
}

function resolveCargoBin(env) {
  const activeEnv = env || process.env;
  const exe = process.platform === 'win32' ? 'cargo.exe' : 'cargo';
  const pathDirs = String(activeEnv.PATH || activeEnv.Path || '').split(path.delimiter).filter(Boolean);
  for (const dir of pathDirs) {
    const candidate = path.join(dir, exe);
    if (fs.existsSync(candidate)) return { cmd: candidate, binDir: dir };
  }
  const homeCargoDir = path.join(os.homedir(), '.cargo', 'bin');
  const homeCandidate = path.join(homeCargoDir, exe);
  if (fs.existsSync(homeCandidate)) return { cmd: homeCandidate, binDir: homeCargoDir };
  return null;
}

function resolveCargoTargetDir(baseTmp, env) {
  const activeEnv = env || process.env;
  if (activeEnv.CARGO_TARGET_DIR) return activeEnv.CARGO_TARGET_DIR;
  if (process.platform === 'win32' && fs.existsSync('R:\\forma-tmp')) {
    return DEFAULT_RAM_CARGO_TARGET;
  }
  return path.join(baseTmp, 'cargo-target');
}

function findFormaCoreBin(customBin) {
  if (customBin) return fs.existsSync(customBin) ? customBin : null;
  if (process.env.FORMA_DISABLE_NATIVE === '1') return null;
  const candidates = [
    path.resolve(PROTOCOL_ROOT, '..', 'bin', NATIVE_BIN_NAME),
    path.resolve(process.cwd(), '.forma', 'bin', NATIVE_BIN_NAME),
    process.env.CARGO_TARGET_DIR && path.join(process.env.CARGO_TARGET_DIR, 'release', NATIVE_BIN_NAME),
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p)) || NATIVE_BIN_NAME;
}

function probeHealthStatus(opts) {
  try {
    const runFn = (opts && opts._healthSpawnSync) || spawnSync;
    const bin = findFormaCoreBin(opts && opts.formaCoreBin);
    if (!bin) return 'UNKNOWN';
    const res = runFn(bin, ['health', '--json'], {
      encoding: 'utf8',
      timeout: HEALTH_TIMEOUT_MS,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    if (!res || res.error || res.status !== 0 || !res.stdout) return 'UNKNOWN';
    const parsed = JSON.parse(String(res.stdout).trim());
    const st = parsed && typeof parsed.status === 'string' ? parsed.status.toUpperCase() : 'UNKNOWN';
    return ['OK', 'WARNING', 'CRITICAL', 'UNKNOWN'].includes(st) ? st : 'UNKNOWN';
  } catch {
    return 'UNKNOWN';
  }
}

function applyHealthCap(requestedJobs, healthStatus) {
  if (healthStatus === 'CRITICAL') return Math.min(requestedJobs, 1);
  if (healthStatus === 'WARNING') return Math.min(requestedJobs, 2);
  return requestedJobs;
}

function findTestFiles(dir, suffix = '.test.cjs') {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules' && entry.name !== 'fixture' && entry.name !== 'helpers') {
        out.push(...findTestFiles(full, suffix));
      }
    } else if (entry.isFile() && entry.name.endsWith(suffix)) {
      out.push(full);
    }
  }
  return out;
}

function discoverUiPluginTests(protocolRoot) {
  const root = path.resolve(protocolRoot || PROTOCOL_ROOT);
  const dirs = [];
  const coreDashboardTests = path.join(root, 'skills', 'forma', 'core', 'dashboard-app', 'tests');
  if (fs.existsSync(coreDashboardTests)) dirs.push(coreDashboardTests);
  const adaptersRoot = path.join(root, 'skills', 'forma', 'adapters');
  if (fs.existsSync(adaptersRoot)) {
    for (const entry of fs.readdirSync(adaptersRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const candidate = path.join(adaptersRoot, entry.name, 'plugins', 'forma-dashboard', 'tests');
      if (fs.existsSync(candidate)) dirs.push(candidate);
    }
  }
  const files = [];
  for (const d of dirs) {
    files.push(...findTestFiles(d, '.test.mjs'));
    files.push(...findTestFiles(d, '.test.cjs'));
  }
  return files;
}

function discoverAllSuites(protocolRoot, opts = {}) {
  const root = path.resolve(protocolRoot || PROTOCOL_ROOT);
  const testDir = path.resolve(opts.dir || path.join(root, 'test'));
  const items = [];

  for (const absPath of findTestFiles(testDir, '.test.cjs')) {
    const rel = path.relative(testDir, absPath).replace(/\\/g, '/');
    items.push({ absPath, rel, kind: 'node', suite: 'protocol' });
  }

  for (const absPath of discoverUiPluginTests(root)) {
    const rel = path.relative(root, absPath).replace(/\\/g, '/');
    items.push({ absPath, rel, kind: 'node', suite: 'ui-plugin' });
  }

  if (!opts.skipCargo) {
    const manifestPath = path.join(root, 'native', 'forma-core', 'Cargo.toml');
    if (fs.existsSync(manifestPath)) {
      items.push({
        absPath: manifestPath,
        rel: 'cargo:native/forma-core',
        kind: 'cargo',
        suite: 'rust',
      });
    }
  }

  return items;
}

function loadTimingEntries(timingsPath) {
  const entries = new Map();
  if (!timingsPath || !fs.existsSync(timingsPath)) return entries;
  try {
    const data = JSON.parse(fs.readFileSync(timingsPath, 'utf8'));
    const list = Array.isArray(data && data.files) ? data.files : [];
    for (const row of list) {
      if (row && typeof row.file === 'string' && Number.isFinite(row.ms)) {
        const norm = row.file.replace(/\\/g, '/');
        entries.set(norm, {
          file: norm,
          ms: row.ms,
          ok: typeof row.ok === 'boolean' ? row.ok : true,
          exitCode: Number.isInteger(row.exitCode) ? row.exitCode : 0,
        });
      }
    }
  } catch {
    // Ignore malformed historical timings and fall back to heuristic hints.
  }
  return entries;
}

function loadTimingHints(timingsPath) {
  const map = new Map();
  for (const [norm, row] of loadTimingEntries(timingsPath).entries()) {
    map.set(norm, row.ms);
    map.set(path.basename(norm), row.ms);
  }
  return map;
}

function mergeTimingEntries(existingEntries, newResults) {
  const merged = new Map();
  if (existingEntries instanceof Map) {
    for (const [k, v] of existingEntries.entries()) merged.set(k, v);
  }
  for (const r of newResults) {
    const norm = String(r.file).replace(/\\/g, '/');
    merged.set(norm, { file: norm, ms: r.ms, ok: r.ok, exitCode: r.exitCode });
  }
  return [...merged.values()].sort((a, b) => a.file.localeCompare(b.file));
}

function sortItemsByHint(items, hintsMap) {
  return items
    .map((item) => {
      const rel = String(item.rel).replace(/\\/g, '/');
      const base = path.basename(item.absPath || rel);
      const hintMs = hintsMap.has(rel)
        ? hintsMap.get(rel)
        : (hintsMap.has(base) ? hintsMap.get(base) : (HEAVY_SUITE_HINTS_MS[rel] || HEAVY_SUITE_HINTS_MS[base] || 0));
      return { ...item, rel, hintMs };
    })
    .sort((a, b) => (b.hintMs !== a.hintMs ? b.hintMs - a.hintMs : a.rel.localeCompare(b.rel)));
}

function sortFilesByHint(files, testDir, hintsMap) {
  const items = files.map((absPath) => ({
    absPath,
    rel: path.relative(testDir, absPath).replace(/\\/g, '/'),
    kind: 'node',
    suite: 'protocol',
  }));
  return sortItemsByHint(items, hintsMap);
}

function parseCountsFromOutput(text) {
  const counts = { passed: 0, failed: 0, skipped: 0, sawSummary: false };
  for (const line of String(text || '').split(/\r?\n/)) {
    const trimmed = line.trim();
    const mPass = /^(?:\u2139|#)\s*pass\s+(\d+)\b/i.exec(trimmed);
    const mFail = /^(?:\u2139|#)\s*fail\s+(\d+)\b/i.exec(trimmed);
    const mSkip = /^(?:\u2139|#)\s*skipped\s+(\d+)\b/i.exec(trimmed);
    if (mPass) { counts.passed += Number(mPass[1]); counts.sawSummary = true; }
    if (mFail) { counts.failed += Number(mFail[1]); counts.sawSummary = true; }
    if (mSkip) { counts.skipped += Number(mSkip[1]); counts.sawSummary = true; }
  }
  return counts;
}

function parseCargoCountsFromOutput(text) {
  const counts = { passed: 0, failed: 0, skipped: 0, sawSummary: false };
  const re = /test result:\s+(?:ok|FAILED)\.\s+(\d+)\s+passed;\s+(\d+)\s+failed;\s+(\d+)\s+ignored\b/gi;
  let m;
  while ((m = re.exec(String(text || ''))) !== null) {
    counts.passed += Number(m[1]);
    counts.failed += Number(m[2]);
    counts.skipped += Number(m[3]);
    counts.sawSummary = true;
  }
  return counts;
}

function buildSpawnSpec(item, workerTmp, ctx) {
  const baseEnv = { ...process.env, FORMA_TEST_TMP: workerTmp, TMPDIR: workerTmp, TEMP: workerTmp, TMP: workerTmp };
  if (item.kind === 'cargo') {
    const targetDir = resolveCargoTargetDir(ctx.baseTmp, baseEnv);
    const resolved = ctx.spawnFn ? null : resolveCargoBin(baseEnv);
    const cargoEnv = { ...baseEnv, CARGO_TARGET_DIR: targetDir };
    if (resolved && resolved.binDir) {
      const sep = path.delimiter;
      const curPath = cargoEnv.PATH || cargoEnv.Path || '';
      if (!curPath.split(sep).includes(resolved.binDir)) {
        cargoEnv.PATH = resolved.binDir + (curPath ? sep + curPath : '');
      }
    }
    return {
      cmd: resolved ? resolved.cmd : 'cargo',
      args: ['test', '--manifest-path', item.absPath],
      cwd: ctx.protocolRoot,
      env: cargoEnv,
    };
  }
  return {
    cmd: process.execPath,
    args: ['--test', item.absPath],
    cwd: ctx.cwd,
    env: baseEnv,
  };
}

function runSingleTestItem(item, index, ctx) {
  const slug = item.rel.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 48);
  const workerTmp = path.join(ctx.runTmpRoot, `w-${index}-${slug}`);
  fs.mkdirSync(workerTmp, { recursive: true });
  const spec = buildSpawnSpec(item, workerTmp, ctx);
  const spawnFn = ctx.spawnFn || spawn;
  const startedAt = Date.now();

  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let child;
    try {
      child = spawnFn(spec.cmd, spec.args, {
        cwd: spec.cwd,
        env: spec.env,
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      });
    } catch (err) {
      resolve({
        file: item.rel,
        suite: item.suite || 'protocol',
        kind: item.kind || 'node',
        hintMs: item.hintMs,
        workerTmp,
        ms: Date.now() - startedAt,
        ok: false,
        exitCode: 1,
        passed: 0,
        failed: 1,
        skipped: 0,
        output: String(err && err.message ? err.message : err),
      });
      return;
    }
    if (child.stdout) child.stdout.on('data', (chunk) => { stdout += chunk.toString('utf8'); });
    if (child.stderr) child.stderr.on('data', (chunk) => { stderr += chunk.toString('utf8'); });
    child.on('error', (err) => {
      resolve({
        file: item.rel,
        suite: item.suite || 'protocol',
        kind: item.kind || 'node',
        hintMs: item.hintMs,
        workerTmp,
        ms: Date.now() - startedAt,
        ok: false,
        exitCode: 1,
        passed: 0,
        failed: 1,
        skipped: 0,
        output: String(err && err.message ? err.message : err),
      });
    });
    child.on('close', (code) => {
      const exitCode = typeof code === 'number' ? code : 1;
      const ok = exitCode === 0;
      const combined = stdout + '\n' + stderr;
      const counts = item.kind === 'cargo'
        ? parseCargoCountsFromOutput(combined)
        : parseCountsFromOutput(combined);
      if (!counts.sawSummary) {
        if (ok) counts.passed = 1;
        else counts.failed = 1;
      }
      if (!ctx.keepTmp) {
        try { fs.rmSync(workerTmp, { recursive: true, force: true }); } catch { /* ignore cleanup errors */ }
      }
      resolve({
        file: item.rel,
        suite: item.suite || 'protocol',
        kind: item.kind || 'node',
        hintMs: item.hintMs,
        workerTmp,
        ms: Date.now() - startedAt,
        ok,
        exitCode,
        passed: counts.passed,
        failed: counts.failed,
        skipped: counts.skipped,
        output: ok ? '' : combined.trim(),
      });
    });
  });
}

async function runPool(items, jobs, ctx) {
  const results = new Array(items.length);
  const startOrder = [];
  let cursor = 0;

  async function worker() {
    while (true) {
      const idx = cursor;
      cursor += 1;
      if (idx >= items.length) break;
      startOrder.push(items[idx].rel);
      results[idx] = await runSingleTestItem(items[idx], idx, ctx);
    }
  }

  const workerCount = Math.min(jobs, Math.max(1, items.length));
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return { results, startOrder };
}

function summarizeResults(results, jobs, totalMs, existingEntries) {
  let passed = 0;
  let failed = 0;
  let skipped = 0;
  let ok = true;
  for (const r of results) {
    passed += r.passed;
    failed += r.failed;
    skipped += r.skipped;
    if (!r.ok) ok = false;
  }
  const files = mergeTimingEntries(existingEntries, results);
  const artifact = { generatedAt: new Date().toISOString(), jobs, totalMs, files };
  return { ok, passed, failed, skipped, artifact };
}

function writeTimingsFile(timingsPath, artifact) {
  fs.mkdirSync(path.dirname(timingsPath), { recursive: true });
  fs.writeFileSync(timingsPath, JSON.stringify(artifact, null, 2) + '\n', 'utf8');
}

function printSummary(summary, results, timingsPath, healthStatus) {
  const sorted = results.slice().sort((a, b) => b.ms - a.ms);
  for (const r of sorted) {
    const tag = r.ok ? 'PASS' : 'FAIL';
    console.log(`  [${tag}] ${r.file} (${r.ms} ms, exit=${r.exitCode})`);
    if (!r.ok && r.output) console.error(r.output);
  }
  console.log(
    `test-parallel: ${results.length} suite(s), pass=${summary.passed}, fail=${summary.failed}, skipped=${summary.skipped}, jobs=${summary.artifact.jobs} (health=${healthStatus}), total=${summary.artifact.totalMs} ms`
  );
  console.log(`timings: ${timingsPath}`);
}

async function runParallelTests(opts = {}) {
  const protocolRoot = path.resolve(opts.protocolRoot || PROTOCOL_ROOT);
  const testDir = path.resolve(opts.dir || path.join(protocolRoot, 'test'));
  const baseTmp = resolveBaseTmp(opts.baseTmp);
  const timingsPath = resolveTimingsPath(opts.timings, baseTmp);
  const requestedJobs = Number.isInteger(opts.jobs) && opts.jobs > 0 ? opts.jobs : DEFAULT_JOBS;
  const healthStatus = probeHealthStatus(opts);
  const jobs = applyHealthCap(requestedJobs, healthStatus);

  const existingEntries = loadTimingEntries(timingsPath);
  const hints = loadTimingHints(timingsPath);

  const discovered = opts.allSuites
    ? discoverAllSuites(protocolRoot, { dir: testDir, skipCargo: Boolean(opts.skipCargo) })
    : findTestFiles(testDir, '.test.cjs').map((absPath) => ({
      absPath,
      rel: path.relative(testDir, absPath).replace(/\\/g, '/'),
      kind: 'node',
      suite: 'protocol',
    }));

  const ordered = sortItemsByHint(discovered, hints);

  const runTmpRoot = path.join(baseTmp, `tp-${process.pid}-${Date.now()}`);
  fs.mkdirSync(runTmpRoot, { recursive: true });

  const startedAt = Date.now();
  const ctx = {
    cwd: opts.cwd || protocolRoot,
    protocolRoot,
    baseTmp,
    runTmpRoot,
    keepTmp: Boolean(opts.keepTmp),
    spawnFn: opts._spawn || null,
  };
  const { results, startOrder } = ordered.length ? await runPool(ordered, jobs, ctx) : { results: [], startOrder: [] };
  const totalMs = Date.now() - startedAt;
  if (!opts.keepTmp) {
    try { fs.rmSync(runTmpRoot, { recursive: true, force: true }); } catch { /* ignore cleanup errors */ }
  }

  const summary = summarizeResults(results, jobs, totalMs, existingEntries);
  writeTimingsFile(timingsPath, summary.artifact);
  if (!opts.silent) printSummary(summary, results, timingsPath, healthStatus);
  return { ...summary, results, startOrder, timingsPath, healthStatus };
}

function writeSyntheticSuite(dir, specs) {
  fs.mkdirSync(dir, { recursive: true });
  for (const spec of specs) {
    const body = [
      "'use strict';",
      "const test = require('node:test');",
      "const assert = require('node:assert/strict');",
      "const fs = require('node:fs');",
      `test('${spec.name}', () => {`,
      "  const tmp = process.env.FORMA_TEST_TMP;",
      "  assert.ok(tmp && fs.existsSync(tmp), 'isolated FORMA_TEST_TMP exists');",
      `  fs.appendFileSync(${JSON.stringify(spec.logFile)}, ${JSON.stringify(spec.name)} + '|' + tmp + '\\n', 'utf8');`,
      `  ${spec.fail ? "assert.fail('intentional failure');" : 'assert.ok(true);'}`,
      '});',
      '',
    ].join('\n');
    fs.writeFileSync(path.join(dir, spec.name), body, 'utf8');
  }
}

async function runSelfTest() {
  const assert = require('node:assert/strict');
  const baseTmp = resolveBaseTmp();
  const root = fs.mkdtempSync(path.join(baseTmp, 'tp-selftest-'));
  try {
    const suiteDir = path.join(root, 'suite');
    const timingsPath = path.join(root, DEFAULT_TIMINGS_NAME);
    const logFile = path.join(root, 'exec.log');
    const specs = [
      { name: 'alpha.test.cjs', hintMs: 100, fail: false, logFile },
      { name: 'beta.test.cjs', hintMs: 900, fail: false, logFile },
      { name: 'gamma.test.cjs', hintMs: 500, fail: false, logFile },
      { name: 'delta.test.cjs', hintMs: 50, fail: false, logFile },
    ];
    writeSyntheticSuite(suiteDir, specs);
    fs.writeFileSync(timingsPath, JSON.stringify({
      files: specs.map((s) => ({ file: s.name, ms: s.hintMs, ok: true, exitCode: 0 })),
    }), 'utf8');

    const passRun = await runParallelTests({
      jobs: 2,
      dir: suiteDir,
      timings: timingsPath,
      baseTmp: root,
      silent: true,
      _healthSpawnSync: () => ({ status: 0, stdout: '{"status":"OK"}' }),
    });
    assert.equal(passRun.ok, true, 'all 4 synthetic suites pass');
    assert.deepEqual(passRun.startOrder, ['beta.test.cjs', 'gamma.test.cjs', 'alpha.test.cjs', 'delta.test.cjs']);
    const lines = fs.readFileSync(logFile, 'utf8').trim().split(/\r?\n/).map((l) => l.split('|')[1]);
    assert.equal(new Set(lines).size, 4, 'each worker got a unique FORMA_TEST_TMP');

    const jsonOut = JSON.parse(fs.readFileSync(timingsPath, 'utf8'));
    assert.equal(jsonOut.jobs, 2);
    assert.equal(jsonOut.files.length, 4);
    assert.equal(applyHealthCap(4, 'CRITICAL'), 1);
    assert.equal(applyHealthCap(4, 'WARNING'), 2);
    assert.equal(applyHealthCap(4, 'OK'), 4);

    writeSyntheticSuite(suiteDir, [{ name: 'zeta.test.cjs', hintMs: 10, fail: true, logFile }]);
    const failRun = await runParallelTests({
      jobs: 2,
      dir: suiteDir,
      timings: timingsPath,
      baseTmp: root,
      silent: true,
      _healthSpawnSync: () => ({ status: 0, stdout: '{"status":"OK"}' }),
    });
    assert.equal(failRun.ok, false, 'failing synthetic suite propagates failure');
    assert.ok(failRun.results.some((r) => r.file === 'zeta.test.cjs' && !r.ok && r.exitCode !== 0));
    console.log('PASS: test-parallel self-test');
    return 0;
  } finally {
    try { fs.rmSync(root, { recursive: true, force: true }); } catch { /* ignore cleanup errors */ }
  }
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    process.stderr.write(HELP);
    process.exit(2);
  }
  if (opts.help) {
    process.stdout.write(HELP);
    process.exit(0);
  }
  if (opts.selfTest) {
    process.exit(await runSelfTest());
  }
  const res = await runParallelTests(opts);
  process.exit(res.ok ? 0 : 1);
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err && err.stack ? err.stack : String(err));
    process.exit(1);
  });
}

module.exports = {
  DEFAULT_TIMINGS_NAME,
  parseArgs,
  resolveBaseTmp,
  resolveTimingsPath,
  resolveCargoTargetDir,
  findTestFiles,
  discoverUiPluginTests,
  discoverAllSuites,
  loadTimingEntries,
  loadTimingHints,
  mergeTimingEntries,
  sortItemsByHint,
  sortFilesByHint,
  parseCountsFromOutput,
  parseCargoCountsFromOutput,
  applyHealthCap,
  probeHealthStatus,
  runParallelTests,
  runSelfTest,
};
