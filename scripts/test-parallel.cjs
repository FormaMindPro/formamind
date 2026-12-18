#!/usr/bin/env node
'use strict';

// Parallel test runner with longest-hint-first scheduling, per-file FORMA_TEST_TMP isolation,
// host health concurrency capping, and JSON timings output.
// Pure Node.js, strict ASCII (prohibition 19), zero project traces (prohibition 16).

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const PROTOCOL_ROOT = path.resolve(__dirname, '..');
const DEFAULT_TEST_DIR = path.join(PROTOCOL_ROOT, 'test');
const DEFAULT_JOBS = 4;
const HEALTH_TIMEOUT_MS = 500;
const NATIVE_BIN_NAME = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';

const HEAVY_SUITE_HINTS_MS = {
  'card-move.test.cjs': 90000,
  'engines-install.test.cjs': 80000,
  'checks-output.test.cjs': 70000,
  'dashboard-web.test.cjs': 60000,
};

const HELP = [
  'Usage: node test-parallel.cjs [--jobs <N>] [--dir <testDir>] [--timings <jsonPath>] [--self-test] [--help]',
  '',
  'Options:',
  '  --jobs <N>         Maximum parallel test workers (default: 4; capped by forma-core health)',
  '  --dir <testDir>    Directory to scan recursively for *.test.cjs (default: .forma/protocol/test)',
  '  --timings <path>   JSON timings file to read hints from and write results to',
  '  --self-test        Run isolated synthetic self-tests and exit',
  '  --help             Show this help message and exit',
  '',
].join('\n');

function parseArgs(argv) {
  const opts = { jobs: DEFAULT_JOBS, dir: DEFAULT_TEST_DIR, timings: null, selfTest: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--self-test') opts.selfTest = true;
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

function findTestFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules' && entry.name !== 'fixture' && entry.name !== 'helpers') {
        out.push(...findTestFiles(full));
      }
    } else if (entry.isFile() && entry.name.endsWith('.test.cjs')) {
      out.push(full);
    }
  }
  return out;
}

function loadTimingHints(timingsPath) {
  const map = new Map();
  if (!timingsPath || !fs.existsSync(timingsPath)) return map;
  try {
    const data = JSON.parse(fs.readFileSync(timingsPath, 'utf8'));
    const list = Array.isArray(data && data.files) ? data.files : [];
    for (const row of list) {
      if (row && typeof row.file === 'string' && Number.isFinite(row.ms)) {
        const norm = row.file.replace(/\\/g, '/');
        map.set(norm, row.ms);
        map.set(path.basename(norm), row.ms);
      }
    }
  } catch {
    // Ignore malformed historical timings and fall back to heuristic hints.
  }
  return map;
}

function sortFilesByHint(files, testDir, hintsMap) {
  return files
    .map((absPath) => {
      const rel = path.relative(testDir, absPath).replace(/\\/g, '/');
      const base = path.basename(absPath);
      const hintMs = hintsMap.has(rel)
        ? hintsMap.get(rel)
        : (hintsMap.has(base) ? hintsMap.get(base) : (HEAVY_SUITE_HINTS_MS[base] || 0));
      return { absPath, rel, hintMs };
    })
    .sort((a, b) => (b.hintMs !== a.hintMs ? b.hintMs - a.hintMs : a.rel.localeCompare(b.rel)));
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

function runSingleTestFile(item, index, ctx) {
  const slug = item.rel.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 48);
  const workerTmp = path.join(ctx.runTmpRoot, `w-${index}-${slug}`);
  fs.mkdirSync(workerTmp, { recursive: true });
  const env = { ...process.env, FORMA_TEST_TMP: workerTmp, TMPDIR: workerTmp, TEMP: workerTmp, TMP: workerTmp };
  const startedAt = Date.now();

  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    const child = spawn(process.execPath, ['--test', item.absPath], {
      cwd: ctx.cwd,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    child.stdout.on('data', (chunk) => { stdout += chunk.toString('utf8'); });
    child.stderr.on('data', (chunk) => { stderr += chunk.toString('utf8'); });
    child.on('error', (err) => {
      resolve({
        file: item.rel,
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
      const counts = parseCountsFromOutput(stdout + '\n' + stderr);
      if (!counts.sawSummary) {
        if (ok) counts.passed = 1;
        else counts.failed = 1;
      }
      if (!ctx.keepTmp) {
        try { fs.rmSync(workerTmp, { recursive: true, force: true }); } catch { /* ignore cleanup errors */ }
      }
      resolve({
        file: item.rel,
        hintMs: item.hintMs,
        workerTmp,
        ms: Date.now() - startedAt,
        ok,
        exitCode,
        passed: counts.passed,
        failed: counts.failed,
        skipped: counts.skipped,
        output: ok ? '' : (stdout + '\n' + stderr).trim(),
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
      results[idx] = await runSingleTestFile(items[idx], idx, ctx);
    }
  }

  const workerCount = Math.min(jobs, Math.max(1, items.length));
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return { results, startOrder };
}

function summarizeResults(results, jobs, totalMs) {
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
  const files = results.map((r) => ({ file: r.file, ms: r.ms, ok: r.ok, exitCode: r.exitCode }));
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
    `test-parallel: ${results.length} file(s), pass=${summary.passed}, fail=${summary.failed}, skipped=${summary.skipped}, jobs=${summary.artifact.jobs} (health=${healthStatus}), total=${summary.artifact.totalMs} ms`
  );
  console.log(`timings: ${timingsPath}`);
}

async function runParallelTests(opts = {}) {
  const testDir = path.resolve(opts.dir || DEFAULT_TEST_DIR);
  const baseTmp = resolveBaseTmp(opts.baseTmp);
  const timingsPath = opts.timings ? path.resolve(opts.timings) : path.join(baseTmp, 'test-parallel-timings.json');
  const requestedJobs = Number.isInteger(opts.jobs) && opts.jobs > 0 ? opts.jobs : DEFAULT_JOBS;
  const healthStatus = probeHealthStatus(opts);
  const jobs = applyHealthCap(requestedJobs, healthStatus);
  const discovered = findTestFiles(testDir);
  const hints = loadTimingHints(timingsPath);
  const ordered = sortFilesByHint(discovered, testDir, hints);

  const runTmpRoot = path.join(baseTmp, `tp-${process.pid}-${Date.now()}`);
  fs.mkdirSync(runTmpRoot, { recursive: true });

  const startedAt = Date.now();
  const ctx = { cwd: opts.cwd || PROTOCOL_ROOT, runTmpRoot, keepTmp: Boolean(opts.keepTmp) };
  const { results, startOrder } = ordered.length ? await runPool(ordered, jobs, ctx) : { results: [], startOrder: [] };
  const totalMs = Date.now() - startedAt;
  if (!opts.keepTmp) {
    try { fs.rmSync(runTmpRoot, { recursive: true, force: true }); } catch { /* ignore cleanup errors */ }
  }

  const summary = summarizeResults(results, jobs, totalMs);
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
      "const path = require('node:path');",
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
    const timingsPath = path.join(root, 'timings.json');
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
  parseArgs,
  findTestFiles,
  loadTimingHints,
  sortFilesByHint,
  applyHealthCap,
  probeHealthStatus,
  runParallelTests,
  runSelfTest,
};
