#!/usr/bin/env node
'use strict';

/**
 * executor-run.cjs - zero-token deterministic CLI runner for the unified Core/Intent
 * helper Executor (mode: "suite").
 *
 * Runs requested verification gates and test suites directly via child_process
 * (0 LLM tokens on green runs), isolates temp/cargo outputs on RAM disk
 * (R:\forma-tmp or os.tmpdir()), logs telemetry to .forma/living/executor-runs.jsonl
 * via helper-log.cjs, and prints the strict 14-field JSON contract to stdout.
 *
 * Supported gate IDs (--gates a,b,c or --suite <label>):
 *   check-board         node .forma/board/check-board.cjs
 *   check-ready         node .forma/board/check-ready.cjs [--card <id>]
 *   check-english-code  node .forma/board/checks/check-english-code.cjs
 *   docs-privacy        node .forma/board/checks/docs-privacy.cjs
 *   node-test           node --test [args...]
 *   cargo-test          cargo test [--manifest-path <path>]
 *
 * CLI:
 *   node executor-run.cjs --gates check-english-code,docs-privacy [--root <dir>]
 *     [--caller Core|Intent] [--cycle <id>] [--epic <slug>] [--card <id>]
 *     [--suite <label>] [--run-id <id>] [--test-path <path>] [--manifest <path>]
 *     [--no-log]
 *   node executor-run.cjs --selftest
 *
 * ASCII-only (prohibition 19); zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');

const TAIL_MAX_CHARS = 2000;
const DEFAULT_RAM_TMP = 'R:\\forma-tmp';

function findRoot(startDir) {
  let d = path.resolve(startDir || process.cwd());
  for (;;) {
    if (
      fs.existsSync(path.join(d, '.forma', 'living'))
      || fs.existsSync(path.join(d, '.devtool', 'features'))
      || fs.existsSync(path.join(d, 'AGENTS.md'))
    ) {
      return d;
    }
    const parent = path.dirname(d);
    if (parent === d) break;
    d = parent;
  }
  return path.resolve(process.cwd());
}

function resolveTmpBase() {
  if (process.env.FORMA_TEST_TMP && String(process.env.FORMA_TEST_TMP).trim()) {
    return path.resolve(String(process.env.FORMA_TEST_TMP).trim());
  }
  if (process.platform === 'win32') {
    try {
      if (fs.existsSync('R:\\')) return DEFAULT_RAM_TMP;
    } catch { /* fall through */ }
  }
  return os.tmpdir();
}

function buildIsolatedEnv(baseTmp) {
  const tmpDir = path.resolve(baseTmp || resolveTmpBase());
  const cargoDir = process.env.CARGO_TARGET_DIR
    ? path.resolve(process.env.CARGO_TARGET_DIR)
    : path.join(tmpDir, 'cargo-target');
  try { fs.mkdirSync(tmpDir, { recursive: true }); } catch { /* ignore */ }
  return {
    ...process.env,
    FORMA_TEST_TMP: tmpDir,
    CARGO_TARGET_DIR: cargoDir,
    TMP: tmpDir,
    TEMP: tmpDir,
  };
}

function tailText(str, maxChars = TAIL_MAX_CHARS) {
  const s = String(str || '').trim();
  if (s.length <= maxChars) return s;
  return s.slice(-maxChars);
}

function normalizeGateId(raw) {
  const k = String(raw || '').trim().toLowerCase();
  if (!k) return '';
  if (k === 'check-board' || k === 'check-board.cjs' || k === 'board') return 'check-board';
  if (k === 'check-ready' || k === 'check-ready.cjs' || k === 'ready') return 'check-ready';
  if (k === 'check-english-code' || k === 'check-english-code.cjs' || k === 'english') return 'check-english-code';
  if (k === 'docs-privacy' || k === 'docs-privacy.cjs' || k === 'privacy') return 'docs-privacy';
  if (k === 'guard-matrix' || k === 'guard-matrix.cjs') return 'guard-matrix';
  if (k === 'node-test' || k === 'node --test' || k === 'node_test') return 'node-test';
  if (k === 'cargo-test' || k === 'cargo test' || k === 'cargo_test') return 'cargo-test';
  return k;
}

function loadBoardContract(root, epicHint) {
  const base = root ? path.resolve(root) : process.cwd();
  const candidates = [
    path.join(base, '.forma', 'board', 'boards.json'),
    path.join(base, '.forma', 'protocol', 'skills', 'forma', 'core', 'board', 'boards.json'),
    path.resolve(__dirname, '../board/boards.json'),
  ];
  let boards = [];
  for (const file of candidates) {
    try {
      if (!fs.existsSync(file)) continue;
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (raw && Array.isArray(raw.boards) && raw.boards.length) {
        boards = raw.boards;
        break;
      }
    } catch { /* try next */ }
  }
  if (!boards.length) return null;
  const pick = (b) => ({
    number: b.number,
    code: b.code,
    owner: b.owner,
    lane_class: b.lane_class || 'workshop',
    approval_mode: b.approval_mode || 'core_only',
    stage_chain: Array.isArray(b.stage_chain) ? b.stage_chain.slice() : [],
  });
  if (epicHint != null && String(epicHint).trim()) {
    const s = String(epicHint).trim();
    const numM = /^(\d+)(?:\b|\.)/.exec(s);
    if (numM) {
      const byNum = boards.find((b) => Number(b.number) === Number(numM[1]));
      if (byNum) return pick(byNum);
    }
    const low = s.toLowerCase();
    const byCode = boards.find((b) => String(b.code || '').toLowerCase() === low
      || String(b.owner || '').toLowerCase() === low
      || low.includes(String(b.code || '').toLowerCase()));
    if (byCode) return pick(byCode);
  }
  // Default to Epic 10 (Executor / template) when no specific epic matches.
  const execBoard = boards.find((b) => Number(b.number) === 10 || String(b.code || '').toLowerCase() === 'template');
  return execBoard ? pick(execBoard) : null;
}

function parseCountsFromOutput(gateId, output, exitCode) {
  const text = String(output || '');
  if (gateId === 'node-test') {
    const passM = /(?:#|ℹ)\s*pass\s+(\d+)/i.exec(text);
    const failM = /(?:#|ℹ)\s*fail\s+(\d+)/i.exec(text);
    if (passM || failM) {
      return {
        passed: passM ? Number(passM[1]) : 0,
        failed: failM ? Number(failM[1]) : 0,
        counted: true,
      };
    }
    const okLines = (text.match(/^ok \d+/gm) || []).length;
    const notOkLines = (text.match(/^not ok \d+/gm) || []).length;
    if (okLines > 0 || notOkLines > 0) {
      return { passed: okLines, failed: notOkLines, counted: true };
    }
    return { passed: 0, failed: 0, counted: true };
  }
  if (gateId === 'cargo-test') {
    let passed = 0;
    let failed = 0;
    let found = false;
    const re = /test result:\s+\w+\.\s+(\d+)\s+passed;\s+(\d+)\s+failed/gi;
    let m;
    while ((m = re.exec(text)) !== null) {
      passed += Number(m[1]);
      failed += Number(m[2]);
      found = true;
    }
    return { passed: found ? passed : 0, failed: found ? failed : 0, counted: true };
  }
  // Gate scripts count as 1 check each.
  return { passed: exitCode === 0 ? 1 : 0, failed: exitCode === 0 ? 0 : 1, counted: true };
}

function extractFailingAddresses(gateId, output, exitCode) {
  if (exitCode === 0) return [];
  const lines = String(output || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const hits = [];
  for (const line of lines) {
    if (
      /^not ok \d+/i.test(line)
      || /^test .+ \.\.\. FAILED$/i.test(line)
      || /^(?:FAIL|ERROR|RED)[:\s]/i.test(line)
      || /^[^\s]+\.(?:cjs|js|mjs|rs|md):\d+/.test(line)
    ) {
      hits.push(`${gateId}: ${line.slice(0, 180)}`);
      if (hits.length >= 10) break;
    }
  }
  if (!hits.length) {
    hits.push(`${gateId}: exit_code=${exitCode}`);
  }
  return hits;
}

function resolveGateCommand(gateId, root, opts = {}) {
  const boardCheck = (rel) => path.join(root, '.forma', 'board', rel);
  if (gateId === 'check-board') {
    const script = boardCheck('check-board.cjs');
    if (!fs.existsSync(script)) return { skip: true, reason: 'check-board.cjs missing' };
    return { cmd: process.execPath, args: [script], label: 'check-board' };
  }
  if (gateId === 'check-ready') {
    const script = boardCheck('check-ready.cjs');
    if (!fs.existsSync(script)) return { skip: true, reason: 'check-ready.cjs missing' };
    const args = [script];
    if (opts.card) args.push(String(opts.card));
    return { cmd: process.execPath, args, label: 'check-ready' };
  }
  if (gateId === 'check-english-code') {
    const script = boardCheck(path.join('checks', 'check-english-code.cjs'));
    if (!fs.existsSync(script)) return { skip: true, reason: 'check-english-code.cjs missing' };
    return { cmd: process.execPath, args: [script], label: 'check-english-code' };
  }
  if (gateId === 'docs-privacy') {
    const script = boardCheck(path.join('checks', 'docs-privacy.cjs'));
    if (!fs.existsSync(script)) return { skip: true, reason: 'docs-privacy.cjs missing' };
    return { cmd: process.execPath, args: [script], label: 'docs-privacy' };
  }
  if (gateId === 'guard-matrix') {
    const candidates = [
      path.join(root, '.forma', 'verify', 'guard-matrix.cjs'),
      path.join(root, '.forma', 'protocol', 'skills', 'forma', 'core', 'verify', 'guard-matrix.cjs'),
    ];
    const script = candidates.find((p) => fs.existsSync(p));
    if (!script) return { skip: true, reason: 'guard-matrix.cjs missing' };
    return { cmd: process.execPath, args: [script], label: 'guard-matrix' };
  }
  if (gateId === 'node-test') {
    const args = ['--test'];
    if (Array.isArray(opts.testPaths) && opts.testPaths.length) {
      for (const p of opts.testPaths) args.push(String(p));
    } else if (opts.testPath) {
      args.push(String(opts.testPath));
    }
    return { cmd: process.execPath, args, label: 'node-test' };
  }
  if (gateId === 'cargo-test') {
    const manifest = opts.manifest
      ? path.resolve(root, String(opts.manifest))
      : path.join(root, '.forma', 'protocol', 'native', 'forma-core', 'Cargo.toml');
    if (!fs.existsSync(manifest)) return { skip: true, reason: 'Cargo.toml missing' };
    return { cmd: 'cargo', args: ['test', '--manifest-path', manifest], label: 'cargo-test' };
  }
  return { skip: false, unsupported: true, reason: `unsupported gate "${gateId}"` };
}

function logToHelperStream(root, record) {
  const candidates = [
    path.join(root, '.forma', 'scripts', 'helper-log.cjs'),
    path.join(__dirname, 'helper-log.cjs'),
  ];
  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) {
        const { logHelperRun } = require(c);
        return logHelperRun(root, 'Executor', { ...record, mode: 'suite' });
      }
    } catch { /* try next */ }
  }
  return null;
}

function runExecutorSuite(opts = {}) {
  const startedAt = Date.now();
  const root = path.resolve(opts.root || findRoot());
  const tmpBase = opts.tmpDir || resolveTmpBase();
  const env = buildIsolatedEnv(tmpBase);
  const rawGates = Array.isArray(opts.gates)
    ? opts.gates
    : String(opts.gates || '').split(',').map((s) => s.trim()).filter(Boolean);
  const gateIds = rawGates.map(normalizeGateId).filter(Boolean);

  const gates = [];
  let totalPassed = 0;
  let totalFailed = 0;
  let overallExit = 0;
  const failingAddresses = [];
  const tailChunks = [];

  for (const id of gateIds) {
    const spec = resolveGateCommand(id, root, opts);
    if (spec.skip) {
      gates.push({ id, status: 'skip', count: 0 });
      tailChunks.push(`[${id}] SKIP: ${spec.reason}`);
      continue;
    }
    if (spec.unsupported) {
      gates.push({ id, status: 'fail', count: 0 });
      totalFailed += 1;
      overallExit = 1;
      failingAddresses.push(`${id}: ${spec.reason}`);
      tailChunks.push(`[${id}] FAIL: ${spec.reason}`);
      continue;
    }
    const res = spawnSync(spec.cmd, spec.args, {
      cwd: root,
      env,
      encoding: 'utf8',
      timeout: Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : 120000,
      maxBuffer: 16 * 1024 * 1024,
      windowsHide: true,
    });
    const code = typeof res.status === 'number' ? res.status : (res.error ? 1 : 0);
    const combined = [res.stdout || '', res.stderr || '', res.error ? res.error.message : '']
      .filter(Boolean)
      .join('\n');
    const counts = parseCountsFromOutput(id, combined, code);
    const isEmptySuite = (id === 'node-test' || id === 'cargo-test') && counts.passed === 0 && counts.failed === 0;
    const failed = code !== 0 || counts.failed > 0 || isEmptySuite;
    gates.push({
      id,
      status: failed ? 'fail' : 'pass',
      count: counts.passed + counts.failed,
    });
    totalPassed += counts.passed;
    totalFailed += counts.failed;
    if (failed) {
      if (overallExit === 0) overallExit = code !== 0 ? code : 1;
      if (isEmptySuite) {
        failingAddresses.push(`${id}: suite_empty (0 passed, 0 failed)`);
      } else {
        const addrs = extractFailingAddresses(id, combined, code !== 0 ? code : 1);
        for (const a of addrs) failingAddresses.push(a);
      }
    }
    tailChunks.push(`[${id}] exit=${code} pass=${counts.passed} fail=${counts.failed}\n${tailText(combined, 600)}`);
  }

  const durationMs = Date.now() - startedAt;
  const suiteEmpty = totalPassed === 0 && totalFailed === 0;
  if (suiteEmpty && overallExit === 0) {
    overallExit = 1;
    if (!failingAddresses.length) {
      failingAddresses.push('executor-run: suite_empty (0 passed, 0 failed)');
    }
  }
  if (totalFailed > 0 && failingAddresses.length === 0) {
    failingAddresses.push('executor-run: non-zero failure count without extracted address');
  }

  const boardContract = loadBoardContract(root, opts.epic);
  const record = {
    run_id: opts.runId || `exec-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    ts: new Date().toISOString(),
    caller: opts.caller || 'Core',
    cycle: opts.cycle || null,
    epic: opts.epic || null,
    card: opts.card || null,
    suite: opts.suite || (gateIds.length ? gateIds.join(',') : 'empty'),
    gates,
    exit_code: overallExit,
    passed: totalPassed,
    failed: totalFailed,
    duration_ms: durationMs,
    failing_addresses: failingAddresses,
    stdout_tail: tailText(tailChunks.join('\n---\n')),
  };
  if (boardContract) {
    record.lane_class = boardContract.lane_class;
    record.approval_mode = boardContract.approval_mode;
    record.stage_chain = boardContract.stage_chain;
  }
  if (suiteEmpty) record.suite_empty = true;

  if (!opts.noLog) {
    logToHelperStream(root, record);
  }
  return record;
}

function selftest() {
  const tmpBase = resolveTmpBase();
  fs.mkdirSync(tmpBase, { recursive: true });
  const dir = fs.mkdtempSync(path.join(tmpBase, 'executor-run-test-'));
  try {
    // Prepare minimal workspace with a passing gate and a failing gate + node-test fixture.
    fs.mkdirSync(path.join(dir, '.forma', 'living'), { recursive: true });
    fs.mkdirSync(path.join(dir, '.forma', 'board', 'checks'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, '.forma', 'board', 'checks', 'check-english-code.cjs'),
      'console.log("PASS english check");\nprocess.exit(0);\n',
      'utf8'
    );
    fs.writeFileSync(
      path.join(dir, '.forma', 'board', 'checks', 'docs-privacy.cjs'),
      'console.log("FAIL docs-privacy.cjs:1 synthetic leak");\nprocess.exit(1);\n',
      'utf8'
    );
    const okTest = path.join(dir, 'sample.test.cjs');
    fs.writeFileSync(
      okTest,
      'const test = require("node:test");\nconst assert = require("node:assert/strict");\ntest("adds", () => assert.equal(1 + 1, 2));\n',
      'utf8'
    );

    // 1. Passing gate + node-test writes executor-runs.jsonl and returns strict 14-field JSON.
    const rPass = runExecutorSuite({
      root: dir,
      caller: 'Core',
      epic: 'protocol',
      card: 'card-001',
      gates: ['check-english-code', 'node-test'],
      testPath: okTest,
      tmpDir: dir,
    });
    const required = [
      'run_id', 'ts', 'caller', 'cycle', 'epic', 'card', 'suite',
      'gates', 'exit_code', 'passed', 'failed', 'duration_ms',
      'failing_addresses', 'stdout_tail',
    ];
    for (const k of required) {
      assert.ok(Object.prototype.hasOwnProperty.call(rPass, k), `missing field ${k}`);
    }
    assert.equal(rPass.exit_code, 0);
    assert.equal(rPass.passed, 2);
    assert.equal(rPass.failed, 0);
    assert.equal(rPass.failing_addresses.length, 0);
    assert.equal(rPass.lane_class, 'gateway');
    assert.equal(rPass.approval_mode, 'gateway_no_human');
    assert.ok(Array.isArray(rPass.stage_chain) && rPass.stage_chain.length === 3);
    const logPath = path.join(dir, '.forma', 'living', 'executor-runs.jsonl');
    assert.ok(fs.existsSync(logPath), 'executor-runs.jsonl must be written');
    const lines = fs.readFileSync(logPath, 'utf8').trim().split(/\r?\n/);
    assert.equal(lines.length, 1);
    const logged = JSON.parse(lines[0]);
    assert.equal(logged.helper, 'Executor');
    assert.equal(logged.mode, 'suite');

    // 2. Failing gate sets non-zero exit_code and non-empty failing_addresses.
    const rFail = runExecutorSuite({
      root: dir,
      caller: 'Intent',
      gates: ['docs-privacy'],
      tmpDir: dir,
    });
    assert.equal(rFail.exit_code, 1);
    assert.equal(rFail.failed, 1);
    assert.ok(rFail.failing_addresses.length >= 1, 'failing_addresses must be non-empty');

    // 3. Empty suite MUST NOT silently pass with exit_code 0.
    const rEmpty = runExecutorSuite({
      root: dir,
      gates: [],
      noLog: true,
      tmpDir: dir,
    });
    assert.equal(rEmpty.suite_empty, true);
    assert.notEqual(rEmpty.exit_code, 0);

    return { ok: true, checks: 3 };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function parseCliArgs(argv) {
  const out = {
    root: null,
    caller: 'Core',
    cycle: null,
    epic: null,
    card: null,
    suite: null,
    runId: null,
    gates: [],
    testPaths: [],
    manifest: null,
    tmpDir: null,
    timeoutMs: 120000,
    noLog: false,
    selftest: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--selftest' || a === '--self-test') out.selftest = true;
    else if (a === '--no-log') out.noLog = true;
    else if (a === '--root') out.root = argv[++i];
    else if (a === '--caller') out.caller = argv[++i];
    else if (a === '--cycle') out.cycle = argv[++i];
    else if (a === '--epic') out.epic = argv[++i];
    else if (a === '--card') out.card = argv[++i];
    else if (a === '--suite') out.suite = argv[++i];
    else if (a === '--run-id') out.runId = argv[++i];
    else if (a === '--gates' || a === '--gate') {
      const parts = String(argv[++i] || '').split(',').map((s) => s.trim()).filter(Boolean);
      out.gates.push(...parts);
    } else if (a === '--test-path') out.testPaths.push(argv[++i]);
    else if (a === '--manifest') out.manifest = argv[++i];
    else if (a === '--tmp-dir') out.tmpDir = argv[++i];
    else if (a === '--timeout-ms') out.timeoutMs = Number(argv[++i]);
    else throw new Error(`executor-run: unknown argument "${a}"`);
  }
  return out;
}

function main() {
  let opts;
  try {
    opts = parseCliArgs(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`${err.message}\n`);
    process.exit(2);
  }
  if (opts.selftest) {
    const res = selftest();
    console.log(`PASS executor-run selftest (${res.checks} checks)`);
    return;
  }
  const record = runExecutorSuite(opts);
  process.stdout.write(JSON.stringify(record) + '\n');
  if (record.exit_code !== 0) {
    process.exit(record.exit_code > 0 && record.exit_code < 256 ? record.exit_code : 1);
  }
}

if (require.main === module) main();

module.exports = {
  runExecutorSuite,
  loadBoardContract,
  normalizeGateId,
  parseCountsFromOutput,
  extractFailingAddresses,
  resolveTmpBase,
  buildIsolatedEnv,
  selftest,
};
