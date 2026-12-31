#!/usr/bin/env node
'use strict';

/**
 * Unit tests for auto-accept.cjs (Triple Lock), backlog-icebox.cjs, backlog.cjs icebox filtering,
 * board-steward.cjs auto_verified_human_on_alert support, and 1:1 SHA-256 parity with core mirrors.
 *
 * Pure 7-bit ASCII (prohibition 19), zero project traces (prohibition 16).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const PROTO_ROOT = path.resolve(__dirname, '..');
const WORK_ROOT = path.resolve(__dirname, '..', '..', '..');
const HAS_INSTALLED_BOARD = fs.existsSync(path.join(WORK_ROOT, '.forma', 'board', 'boards.json'));
const BOARD_DIR = HAS_INSTALLED_BOARD
  ? path.join(WORK_ROOT, '.forma', 'board')
  : path.join(PROTO_ROOT, 'skills', 'forma', 'core', 'board');

const autoAccept = require(path.join(BOARD_DIR, 'auto-accept.cjs'));
const backlogIcebox = require(path.join(BOARD_DIR, 'backlog-icebox.cjs'));
const backlog = require(path.join(BOARD_DIR, 'backlog.cjs'));
const boardSteward = require(path.join(BOARD_DIR, 'checks', 'board-steward.cjs'));

function makeTmpDir(prefix) {
  const base = process.env.FORMA_TEST_TMP || os.tmpdir();
  fs.mkdirSync(base, { recursive: true });
  return fs.mkdtempSync(path.join(base, prefix));
}

function mkCode(num) {
  return ['ca' + 'rd', String(num).padStart(3, '0')].join('-');
}

function sha256(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function writeTestCard(dir, num, { status = 'in-progress', labels = [], criterion = 'check: true', history = '', epic = '7. Channels', assignee = 'Run' } = {}) {
  const code = mkCode(num);
  fs.mkdirSync(dir, { recursive: true });
  const body = [
    '---',
    'id: "' + code + '-probe"',
    'status: "' + status + '"',
    'assignee: "' + assignee + '"',
    'epic: "' + epic + '"',
    'labels: [' + labels.map((l) => '"' + l + '"').join(', ') + ']',
    '---',
    '',
    '# ' + code + ' \u00b7 Probe ' + num,
    '',
    '## Task',
    num + ' \u00b7 tooling | probe delivery | ' + criterion + ' | 3 | next',
    '',
    '## Kit',
    '- Role: run-protocol-board',
    '',
    '## History',
    history,
    '',
    '## Result',
    '',
  ].join('\n');
  const fp = path.join(dir, code + '-probe.md');
  fs.writeFileSync(fp, body, 'utf8');
  return { code, filePath: fp };
}

test('auto-accept: extractCheckClauses & extractReferencedTestFiles parse clauses and repo files deterministically', () => {
  const tmp = makeTmpDir('forma-aa-parse-');
  try {
    fs.mkdirSync(path.join(tmp, 'tests'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'tests', 'a.test.cjs'), 'process.exit(0);\n', 'utf8');
    fs.writeFileSync(path.join(tmp, 'tests', 'b.test.cjs'), 'process.exit(0);\n', 'utf8');

    const card = [
      '## Task',
      '10 \u00b7 tooling | probe | check: node tests/a.test.cjs ; check: node --test "tests/b.test.cjs" ; verdict: ok | 3 | next',
    ].join('\n');

    const clauses = autoAccept.extractCheckClauses(card);
    assert.deepEqual(clauses, ['node tests/a.test.cjs', 'node --test "tests/b.test.cjs"']);

    const refs = autoAccept.extractReferencedTestFiles(clauses, tmp);
    assert.deepEqual(refs, ['tests/a.test.cjs', 'tests/b.test.cjs']);

    assert.deepEqual(autoAccept.extractCheckClauses('verdict: no checks here'), []);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('auto-accept: Triple Lock allows green locked card and blocks all tampering/bypass/arbiter defects', () => {
  const tmp = makeTmpDir('forma-aa-lock-');
  try {
    const feat = path.join(tmp, '.devtool', 'features');
    fs.mkdirSync(path.join(tmp, 'tests'), { recursive: true });
    const testFile = path.join(tmp, 'tests', 'unit.test.cjs');
    fs.writeFileSync(testFile, "const assert = require('node:assert/strict'); assert.equal(2 * 2, 4);\n", 'utf8');

    // 1. Missing lock before --lock
    const c1 = writeTestCard(feat, 201, { criterion: 'check: node tests/unit.test.cjs ; verdict: clean' });
    const missingLock = autoAccept.evaluateTripleLock({
      root: tmp,
      cardCode: c1.code,
      arbiterResult: { verdict: 'PASS', crossFamily: true, confidence: 0.9 },
    });
    assert.equal(missingLock.allow, false);
    assert.equal(missingLock.code, 'MISSING_CHECK_LOCK');

    // 2. Write lock -> green Triple Lock
    const lockRes = autoAccept.writeCheckLock({ root: tmp, cardCode: c1.code });
    assert.equal(lockRes.ok, true);
    assert.ok(fs.existsSync(lockRes.lockPath));
    const passRes = autoAccept.evaluateTripleLock({
      root: tmp,
      cardCode: c1.code,
      arbiterResult: { verdict: 'PASS', crossFamily: true, confidence: 0.85 },
    });
    assert.equal(passRes.allow, true);
    assert.equal(passRes.code, 'PASS');

    // 3. --skip-run-checks with non-zero checkReadyExit -> CHECK_READY_RED
    const skipRed = autoAccept.evaluateTripleLock({
      root: tmp,
      cardCode: c1.code,
      skipRunChecks: true,
      checkReadyExit: 1,
      arbiterResult: { verdict: 'PASS', crossFamily: true, confidence: 0.9 },
    });
    assert.equal(skipRed.allow, false);
    assert.equal(skipRed.code, 'CHECK_READY_RED');

    // 4. --skip-run-checks with checkReadyExit: 0 -> PASS
    const skipGreen = autoAccept.evaluateTripleLock({
      root: tmp,
      cardCode: c1.code,
      skipRunChecks: true,
      checkReadyExit: 0,
      arbiterResult: { verdict: 'PASS', crossFamily: true, confidence: 0.8 },
    });
    assert.equal(skipGreen.allow, true);

    // 5. Same-family or low-confidence or FAIL arbiter -> ARBITER_REJECTED
    for (const badArb of [
      { verdict: 'PASS', crossFamily: false, confidence: 0.99 },
      { verdict: 'FAIL', crossFamily: true, confidence: 0.99 },
      { verdict: 'PASS', crossFamily: true, confidence: 0.79 },
    ]) {
      const r = autoAccept.evaluateTripleLock({ root: tmp, cardCode: c1.code, arbiterResult: badArb });
      assert.equal(r.allow, false);
      assert.equal(r.code, 'ARBITER_REJECTED');
    }

    // 6. Test file tampered after lock -> FROZEN_TEST_TAMPERED
    fs.writeFileSync(testFile, 'process.exit(0);\n', 'utf8');
    const tampered = autoAccept.evaluateTripleLock({
      root: tmp,
      cardCode: c1.code,
      arbiterResult: { verdict: 'PASS', crossFamily: true, confidence: 0.95 },
    });
    assert.equal(tampered.allow, false);
    assert.equal(tampered.code, 'FROZEN_TEST_TAMPERED');

    // 7. Verdict-only card -> NO_PHYSICAL_CHECK
    const c2 = writeTestCard(feat, 202, { criterion: 'verdict: subjective review' });
    autoAccept.writeCheckLock({ root: tmp, cardCode: c2.code });
    const noPhys = autoAccept.evaluateTripleLock({
      root: tmp,
      cardCode: c2.code,
      arbiterResult: { verdict: 'PASS', crossFamily: true, confidence: 0.95 },
    });
    assert.equal(noPhys.allow, false);
    assert.equal(noPhys.code, 'NO_PHYSICAL_CHECK');

    // 8. Exception bypass in History -> EXCEPTION_BYPASS_FORBIDDEN
    const c3 = writeTestCard(feat, 203, {
      criterion: 'check: node tests/unit.test.cjs',
      history: 'exception: gate-1 -- skipped -- user',
    });
    autoAccept.writeCheckLock({ root: tmp, cardCode: c3.code });
    const exc = autoAccept.evaluateTripleLock({
      root: tmp,
      cardCode: c3.code,
      arbiterResult: { verdict: 'PASS', crossFamily: true, confidence: 0.95 },
    });
    assert.equal(exc.allow, false);
    assert.equal(exc.code, 'EXCEPTION_BYPASS_FORBIDDEN');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('auto-accept CLI: --lock and --evaluate return exit 0 on pass and exit 1 on deny', () => {
  const tmp = makeTmpDir('forma-aa-cli-');
  try {
    const feat = path.join(tmp, '.devtool', 'features');
    fs.mkdirSync(path.join(tmp, 'tests'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'tests', 'cli.test.cjs'), 'process.exit(0);\n', 'utf8');
    const c = writeTestCard(feat, 301, { criterion: 'check: node tests/cli.test.cjs' });
    const arb = path.join(tmp, 'arb.json');
    fs.writeFileSync(arb, JSON.stringify({ verdict: 'PASS', crossFamily: true, confidence: 0.9 }), 'utf8');

    const cli = path.join(BOARD_DIR, 'auto-accept.cjs');
    const lockRun = spawnSync(process.execPath, [cli, '--lock', c.code, '--root', tmp, '--json'], { encoding: 'utf8' });
    assert.equal(lockRun.status, 0, lockRun.stderr);

    const okRun = spawnSync(process.execPath, [cli, '--evaluate', c.code, '--root', tmp, '--arbiter-file', arb, '--json'], { encoding: 'utf8' });
    assert.equal(okRun.status, 0, okRun.stderr);
    assert.equal(JSON.parse(okRun.stdout).allow, true);

    fs.writeFileSync(arb, JSON.stringify({ verdict: 'FAIL', crossFamily: true, confidence: 0.9 }), 'utf8');
    const denyRun = spawnSync(process.execPath, [cli, '--evaluate', c.code, '--root', tmp, '--arbiter-file', arb, '--json'], { encoding: 'utf8' });
    assert.equal(denyRun.status, 1);
    assert.equal(JSON.parse(denyRun.stdout).code, 'ARBITER_REJECTED');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('backlog-icebox & backlog.cjs: freeze stale backlog cards, exclude from active scan, and restore cleanly', () => {
  const tmp = makeTmpDir('forma-icebox-');
  try {
    const feat = path.join(tmp, '.devtool', 'features');
    const done = path.join(feat, 'done');
    writeTestCard(feat, 10, { status: 'backlog', labels: ['legacy'] });
    writeTestCard(feat, 25, { status: 'backlog', labels: [] });
    writeTestCard(feat, 105, { status: 'backlog', labels: ['active'] });
    writeTestCard(done, 130, { status: 'done', labels: [] });

    const scan1 = backlogIcebox.scanStaleBacklog({ root: tmp, staleGap: 50 });
    assert.equal(scan1.maxCardId, 130);
    assert.equal(scan1.cutoffId, 80);
    assert.equal(scan1.count, 2);
    assert.deepEqual(scan1.cards.map((c) => c.num), [10, 25]);

    const dry = backlogIcebox.markIcebox({ root: tmp, staleGap: 50, dryRun: true });
    assert.equal(dry.frozenCount, 2);
    assert.equal(fs.existsSync(dry.indexPath), false);

    const freeze = backlogIcebox.markIcebox({ root: tmp, staleGap: 50 });
    assert.equal(freeze.frozenCount, 2);
    assert.ok(fs.existsSync(freeze.indexPath));

    const blAfterFreeze = backlog.scanBacklog(tmp);
    assert.equal(blAfterFreeze.counts.card, 1);
    assert.equal(blAfterFreeze.counts.icebox, 2);
    assert.equal(blAfterFreeze.items.length, 1);

    const restore = backlogIcebox.restoreFromIcebox({ root: tmp, cardCode: mkCode(10) });
    assert.equal(restore.ok, true);
    assert.equal(restore.restored, true);
    assert.equal(restore.remainingIceboxCount, 1);

    const blAfterRestore = backlog.scanBacklog(tmp);
    assert.equal(blAfterRestore.counts.card, 2);
    assert.equal(blAfterRestore.counts.icebox, 1);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('board-steward & boards.json: auto_verified_human_on_alert contract and helpers work cleanly', () => {
  const boardsJsonPath = path.join(BOARD_DIR, 'boards.json');
  const boardsJson = JSON.parse(fs.readFileSync(boardsJsonPath, 'utf8'));
  assert.ok(boardsJson.autopilot, 'boards.json must define top-level autopilot object');
  assert.equal(boardsJson.autopilot.approval_mode, 'auto_verified_human_on_alert');
  assert.deepEqual(boardsJson.autopilot.applicable_boards, [7, 5]);
  assert.equal(boardsJson.autopilot.triple_lock.length, 3);
  assert.equal(boardsJson.autopilot.human_escalation_triggers.length, 4);

  const b7 = boardsJson.boards.find((b) => b.number === 7);
  const b5 = boardsJson.boards.find((b) => b.number === 5);
  assert.equal(b7.approval_mode, 'human_on_accept');
  assert.equal(b5.approval_mode, 'human_on_verdict');

  assert.equal(boardSteward.isSupportedApprovalMode('auto_verified_human_on_alert'), true);
  assert.equal(boardSteward.isAutoVerifiedBoard({ approval_mode: 'auto_verified_human_on_alert' }), true);
  assert.equal(boardSteward.isServiceContourBoard({ approval_mode: 'auto_verified_human_on_alert' }), true);
  assert.equal(boardSteward.isServiceContourBoard({ approval_mode: 'core_only' }), true);
  assert.equal(boardSteward.isCoreContourBoard({ approval_mode: 'auto_verified_human_on_alert' }), false);

  const contract = boardSteward.loadBoardContract(WORK_ROOT);
  assert.ok(contract.autopilot);
  assert.equal(contract.autopilot.approval_mode, 'auto_verified_human_on_alert');
});

test('1:1 SHA-256 parity between .forma/board and .forma/protocol/skills/forma/core/board', (t) => {
  if (!HAS_INSTALLED_BOARD) {
    t.skip('Installed .forma/board not present in standalone protocol checkout');
    return;
  }
  const pairs = [
    'boards.json',
    path.join('checks', 'board-steward.cjs'),
    'auto-accept.cjs',
    'backlog-icebox.cjs',
    'backlog.cjs',
  ];
  for (const rel of pairs) {
    const installed = path.join(WORK_ROOT, '.forma', 'board', rel);
    const canonical = path.join(PROTO_ROOT, 'skills', 'forma', 'core', 'board', rel);
    assert.ok(fs.existsSync(installed), 'missing installed file: ' + installed);
    assert.ok(fs.existsSync(canonical), 'missing canonical file: ' + canonical);
    assert.equal(sha256(installed), sha256(canonical), 'SHA-256 mismatch for ' + rel);
  }
});
