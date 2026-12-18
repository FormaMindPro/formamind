'use strict';

// Tests for `forma lab` (create, status, teardown safety) and `FORMA_LAB_GATE=1` in forma-core guard.
// Pure ASCII (prohibition 19), zero project traces (prohibition 16).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const BIN = path.resolve(__dirname, '..', 'bin', 'forma.cjs');
const BASE_TMP = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
  ? process.env.FORMA_TEST_TMP
  : os.tmpdir();

function findNativeBin() {
  const name = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';
  const candidates = [
    path.resolve(__dirname, '..', '..', 'bin', name),
    process.env.CARGO_TARGET_DIR && path.join(process.env.CARGO_TARGET_DIR, 'release', name),
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function runFormaLab(args, envExtra = {}) {
  return spawnSync(process.execPath, [BIN, 'lab', ...args], {
    encoding: 'utf8',
    env: { ...process.env, ...envExtra },
    windowsHide: true,
  });
}

function runGuard(bin, payload, cwd, envExtra = {}) {
  const res = spawnSync(bin, ['guard', 'PreToolUse'], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
    cwd,
    env: { ...process.env, ...envExtra },
    windowsHide: true,
  });
  assert.equal(res.error, undefined, 'forma-core guard spawn error');
  assert.equal(res.status, 0, 'forma-core guard exit status: ' + res.stderr);
  return JSON.parse(String(res.stdout || '').trim());
}

test('forma lab --help exits 0 and prints usage', () => {
  const r = runFormaLab(['--help']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Usage: forma lab <create\|teardown\|status>/);
  assert.match(r.stdout, /\.forma-lab-home/);
});

test('forma lab create, status, refusal on unmarked dir, and verified teardown', () => {
  const sandbox = fs.mkdtempSync(path.join(BASE_TMP, 'lab-test-'));
  try {
    const labDir = path.join(sandbox, 'poly-1');
    const c = runFormaLab(['create', labDir]);
    assert.equal(c.status, 0, c.stderr);
    assert.match(c.stdout, /FORMA_LAB_GATE=1/);
    assert.ok(c.stdout.includes(`FORMA_LAB_ROOT=${path.resolve(labDir)}`));

    const markerPath = path.join(labDir, '.forma-lab-home');
    assert.ok(fs.existsSync(markerPath), '.forma-lab-home created');
    const marker = JSON.parse(fs.readFileSync(markerPath, 'utf8'));
    assert.equal(marker.schema, 'forma-lab@1');
    assert.equal(path.resolve(marker.labRoot), path.resolve(labDir));
    assert.ok(fs.existsSync(path.join(labDir, '.git')), 'isolated .git initialized');
    assert.ok(fs.existsSync(path.join(labDir, '.devtool', 'features')), '.devtool/features created');
    assert.ok(fs.existsSync(path.join(labDir, '.forma', 'living')), '.forma/living created');

    const s = runFormaLab(['status', labDir, '--json']);
    assert.equal(s.status, 0, s.stderr);
    const st = JSON.parse(s.stdout);
    assert.equal(st.markerValid, true);
    assert.equal(st.gitInitialized, true);

    // Refuses non-empty create without --force, succeeds with --force.
    fs.writeFileSync(path.join(labDir, 'extra.txt'), 'keep', 'utf8');
    const cNoForce = runFormaLab(['create', labDir]);
    assert.notEqual(cNoForce.status, 0);
    const cForce = runFormaLab(['create', labDir, '--force']);
    assert.equal(cForce.status, 0, cForce.stderr);

    // Refuses teardown on unmarked directory and leaves it intact.
    const unmarked = path.join(sandbox, 'unmarked');
    fs.mkdirSync(unmarked, { recursive: true });
    fs.writeFileSync(path.join(unmarked, 'precious.txt'), 'do not delete', 'utf8');
    const tdUnmarked = runFormaLab(['teardown', unmarked]);
    assert.notEqual(tdUnmarked.status, 0);
    assert.match(tdUnmarked.stderr, /refusing teardown/i);
    assert.ok(fs.existsSync(path.join(unmarked, 'precious.txt')), 'unmarked dir untouched');

    // Refuses teardown when .forma-lab-home labRoot does not match target directory.
    const forged = path.join(sandbox, 'forged');
    fs.mkdirSync(forged, { recursive: true });
    fs.writeFileSync(path.join(forged, '.forma-lab-home'), JSON.stringify({
      schema: 'forma-lab@1',
      labRoot: labDir,
    }), 'utf8');
    const tdForged = runFormaLab(['teardown', forged]);
    assert.notEqual(tdForged.status, 0);
    assert.ok(fs.existsSync(forged), 'forged marker dir untouched');

    // Teardown succeeds on verified marked directory.
    const tdOk = runFormaLab(['teardown', labDir]);
    assert.equal(tdOk.status, 0, tdOk.stderr);
    assert.equal(fs.existsSync(labDir), false, 'verified lab directory removed');
  } finally {
    try { fs.rmSync(sandbox, { recursive: true, force: true }); } catch { /* ignore cleanup */ }
  }
});

test('FORMA_LAB_GATE=1 enforces lab boundaries via forma-core.exe guard', (t) => {
  const bin = findNativeBin();
  if (!bin) {
    t.skip('forma-core native binary not built yet');
    return;
  }
  const sandbox = fs.mkdtempSync(path.join(BASE_TMP, 'lab-gate-e2e-'));
  try {
    const labDir = path.join(sandbox, 'lab');
    const outsideDir = path.join(sandbox, 'host');
    fs.mkdirSync(outsideDir, { recursive: true });
    const c = runFormaLab(['create', labDir]);
    assert.equal(c.status, 0, c.stderr);

    const envOk = { FORMA_LAB_GATE: '1', FORMA_LAB_ROOT: labDir };
    const insideFile = path.join(labDir, 'src', 'index.js');
    const outsideFile = path.join(outsideDir, 'host.js');

    const allowIn = runGuard(bin, {
      agent_type: 'run',
      workspacePaths: [labDir],
      toolCall: { name: 'write_file', args: { Path: insideFile, Content: 'ok' } },
    }, labDir, envOk);
    assert.equal(allowIn.decision, 'allow');

    const denyOut = runGuard(bin, {
      agent_type: 'run',
      workspacePaths: [labDir],
      toolCall: { name: 'write_file', args: { Path: outsideFile, Content: 'bad' } },
    }, labDir, envOk);
    assert.equal(denyOut.decision, 'deny');
    assert.match(denyOut.reason, /lab-gate: target path is outside FORMA_LAB_ROOT/);

    const denyShellOut = runGuard(bin, {
      agent_type: 'run',
      workspacePaths: [labDir],
      toolCall: { name: 'bash', args: { command: `echo bad > "${outsideFile}"` } },
    }, labDir, envOk);
    assert.equal(denyShellOut.decision, 'deny');

    // Fail-closed when marker is missing from FORMA_LAB_ROOT.
    const denyNoMarker = runGuard(bin, {
      agent_type: 'intent',
      workspacePaths: [outsideDir],
      toolCall: { name: 'Write', args: { Path: path.join(outsideDir, 'a.txt'), Content: 'x' } },
    }, outsideDir, { FORMA_LAB_GATE: '1', FORMA_LAB_ROOT: outsideDir });
    assert.equal(denyNoMarker.decision, 'deny');
    assert.match(denyNoMarker.reason, /fail-closed/);

    const td = runFormaLab(['teardown', labDir]);
    assert.equal(td.status, 0, td.stderr);
  } finally {
    try { fs.rmSync(sandbox, { recursive: true, force: true }); } catch { /* ignore cleanup */ }
  }
});
