'use strict';

// Regression tests for stale .opencode/agents/ cleanup during Forma upgrade
// (`forma.cjs init`) and `engine-switch.cjs rebuild`.
// ASCII only (prohibition 19). Zero project traces (prohibition 16).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const FORMA_BIN = path.resolve(__dirname, '..', 'bin', 'forma.cjs');

function rmDirSafe(dir) {
  try {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch { /* Windows transient handle lock */ }
}

function makeTempDir(prefix) {
  const base = process.env.FORMA_TEST_TMP || os.tmpdir();
  fs.mkdirSync(base, { recursive: true });
  return fs.mkdtempSync(path.join(base, prefix));
}

function runNode(args, cwd) {
  return spawnSync(process.execPath, args, {
    cwd,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 120000,
  });
}

function installClaudeAndOpencode(dir) {
  return runNode([
    FORMA_BIN,
    'init',
    '--dir', dir,
    '--engines', 'claude,opencode',
    '--yes',
    '--no-dashboard',
    '--board', 'skip',
  ], dir);
}

test('init upgrade removes both manifested and unmanifested stale files in .opencode/agents/on-demand/', () => {
  const dir = makeTempDir('forma-opencode-upgrade-');
  try {
    const first = installClaudeAndOpencode(dir);
    assert.equal(first.status, 0, 'initial init failed:\n' + first.stdout + '\n' + first.stderr);

    const onDemandDir = path.join(dir, '.opencode', 'agents', 'on-demand');
    fs.mkdirSync(onDemandDir, { recursive: true });

    // (a) Manifested stale file simulating an upgrade from an earlier release
    const staleManifestedRel = '.opencode/agents/on-demand/degraded-mode.md';
    const staleManifestedAbs = path.join(dir, ...staleManifestedRel.split('/'));
    fs.writeFileSync(staleManifestedAbs, '# stale degraded-mode\n', 'utf8');

    const manifestPath = path.join(dir, '.forma', 'install-manifest.json');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    manifest.files = manifest.files || {};
    manifest.files[staleManifestedRel] = 'stale-hash-fixture';
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

    // (b) Unmanifested stale file
    const staleUnmanifestedAbs = path.join(onDemandDir, 'stale-unmanifested-role.md');
    fs.writeFileSync(staleUnmanifestedAbs, '# stale unmanifested role\n', 'utf8');

    // Re-run init as an upgrade
    const upgrade = installClaudeAndOpencode(dir);
    assert.equal(upgrade.status, 0, 'upgrade init failed:\n' + upgrade.stdout + '\n' + upgrade.stderr);

    assert.equal(
      fs.existsSync(staleManifestedAbs),
      false,
      'manifested stale file should be removed from .opencode/agents/on-demand/'
    );
    assert.equal(
      fs.existsSync(staleUnmanifestedAbs),
      false,
      'unmanifested stale file should be removed from .opencode/agents/on-demand/'
    );

    const adapterTest = runNode(['.opencode/tests/test-opencode-adapter.cjs'], dir);
    assert.equal(
      adapterTest.status,
      0,
      'test-opencode-adapter.cjs failed:\n' + adapterTest.stdout + '\n' + adapterTest.stderr
    );

    const verifyInstall = runNode(['.forma/verify/verify-install.cjs'], dir);
    assert.equal(
      verifyInstall.status,
      0,
      'verify-install.cjs failed:\n' + verifyInstall.stdout + '\n' + verifyInstall.stderr
    );
  } finally {
    rmDirSafe(dir);
  }
});

test('engine-switch.cjs rebuild cleans stale files in .opencode/agents/on-demand/ and passes adapter checks', () => {
  const dir = makeTempDir('forma-opencode-rebuild-');
  try {
    const init = installClaudeAndOpencode(dir);
    assert.equal(init.status, 0, 'initial init failed:\n' + init.stdout + '\n' + init.stderr);

    const staleAbs = path.join(dir, '.opencode', 'agents', 'on-demand', 'stale-before-rebuild.md');
    fs.mkdirSync(path.dirname(staleAbs), { recursive: true });
    fs.writeFileSync(staleAbs, '# stale before rebuild\n', 'utf8');
    assert.equal(fs.existsSync(staleAbs), true);

    const rebuild = runNode(['.claude/scripts/engine-switch.cjs', 'rebuild'], dir);
    assert.equal(
      rebuild.status,
      0,
      'engine-switch.cjs rebuild failed:\n' + rebuild.stdout + '\n' + rebuild.stderr
    );

    assert.equal(
      fs.existsSync(staleAbs),
      false,
      'stale-before-rebuild.md should be deleted by engine-switch rebuild'
    );

    const adapterTest = runNode(['.opencode/tests/test-opencode-adapter.cjs'], dir);
    assert.equal(
      adapterTest.status,
      0,
      'test-opencode-adapter.cjs failed:\n' + adapterTest.stdout + '\n' + adapterTest.stderr
    );

    const verifyInstall = runNode(['.forma/verify/verify-install.cjs'], dir);
    assert.equal(
      verifyInstall.status,
      0,
      'verify-install.cjs failed:\n' + verifyInstall.stdout + '\n' + verifyInstall.stderr
    );
  } finally {
    rmDirSafe(dir);
  }
});
