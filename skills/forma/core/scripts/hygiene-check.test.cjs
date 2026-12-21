'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const SCRIPT = path.join(__dirname, 'hygiene-check.cjs');

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeRel(root, relPath, content = 'x') {
  const full = path.join(root, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
  return full;
}

function runCli(args) {
  try {
    const stdout = execFileSync(process.execPath, [SCRIPT, ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { status: 0, stdout, stderr: '' };
  } catch (err) {
    return {
      status: err.status === undefined ? 1 : err.status,
      stdout: err.stdout || '',
      stderr: err.stderr || '',
    };
  }
}

test('clean project returns exit 0 and empty violations', () => {
  const root = makeTempDir('hygiene-clean-');
  try {
    writeRel(root, 'README.md', '# clean');
    writeRel(root, 'assets/logo.png', 'png');
    writeRel(root, 'project/resources/palette.json', '{}');

    const res = runCli(['--root', root, '--json']);
    assert.equal(res.status, 0);
    const data = JSON.parse(res.stdout);
    assert.equal(data.ok, true);
    assert.equal(data.scanned, 3);
    assert.deepEqual(data.violations, []);
    assert.equal(data.config_path, null);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('catches forbidden backups and archives in assets and resources, root tmp, ignores work/', () => {
  const root = makeTempDir('hygiene-dirty-');
  const cardId = 'card-' + String(7).padStart(3, '0');
  try {
    writeRel(root, 'temp.tmp');
    writeRel(root, 'scratch-probe.txt');
    writeRel(root, 'assets/scene.bak');
    writeRel(root, 'assets/model_backup_v2.png');
    writeRel(root, 'project/resources/archive.zip');
    writeRel(root, 'project/cards/' + cardId + '/assets/dump_old.tar.gz');
    // Ignored scratch location:
    writeRel(root, 'project/cards/' + cardId + '/work/debug.bak');
    writeRel(root, 'project/cards/' + cardId + '/work/bundle.zip');
    // Clean asset:
    writeRel(root, 'assets/cover.webp');

    const res = runCli(['--root', root, '--json']);
    assert.equal(res.status, 1);
    const data = JSON.parse(res.stdout);
    assert.equal(data.ok, false);

    const paths = data.violations.map((v) => v.path);
    assert.deepEqual(paths, [
      'assets/model_backup_v2.png',
      'assets/scene.bak',
      'project/cards/' + cardId + '/assets/dump_old.tar.gz',
      'project/resources/archive.zip',
      'scratch-probe.txt',
      'temp.tmp',
    ]);

    for (const v of data.violations) {
      assert.equal(typeof v.path, 'string');
      assert.ok(v.zone === 'root' || v.zone === 'assets');
      assert.equal(typeof v.pattern, 'string');
      assert.equal(typeof v.hint, 'string');
      assert.ok(v.hint.length > 0);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('--soft exits 0 even when violations exist', () => {
  const root = makeTempDir('hygiene-soft-');
  try {
    writeRel(root, 'assets/old.bak');
    const res = runCli(['--root', root, '--json', '--soft']);
    assert.equal(res.status, 0);
    const data = JSON.parse(res.stdout);
    assert.equal(data.ok, false);
    assert.equal(data.violations.length, 1);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('--quarantine dry-run does not move files; --apply moves them to quarantine_dir', () => {
  const root = makeTempDir('hygiene-quarantine-');
  const qDir = path.join(root, 'quarantine-out');
  try {
    writeRel(
      root,
      'project/config/HYGIENE.json',
      JSON.stringify({
        version: 1,
        zones: {
          root: { forbid_patterns: ['*.tmp'] },
          assets: {
            paths: ['assets'],
            forbid_patterns: ['*.bak'],
          },
        },
        quarantine_dir: qDir,
      }),
    );
    const badFile = writeRel(root, 'assets/scene.bak', 'backup-data');

    // Dry-run.
    const dry = runCli(['--root', root, '--json', '--quarantine']);
    assert.equal(dry.status, 1);
    const dryData = JSON.parse(dry.stdout);
    assert.equal(dryData.config_path, 'project/config/HYGIENE.json');
    assert.equal(dryData.quarantine.dry_run, true);
    assert.equal(dryData.quarantine.count, 1);
    assert.equal(fs.existsSync(badFile), true, 'dry-run must keep original file');

    // Apply.
    const applied = runCli(['--root', root, '--json', '--quarantine', '--apply']);
    assert.equal(applied.status, 1);
    const appliedData = JSON.parse(applied.stdout);
    assert.equal(appliedData.quarantine.dry_run, false);
    assert.equal(appliedData.quarantine.count, 1);
    assert.equal(fs.existsSync(badFile), false, 'apply must move original file');
    const movedPath = path.join(qDir, 'assets', 'scene.bak');
    assert.equal(fs.existsSync(movedPath), true, 'quarantined file must exist');
    assert.equal(fs.readFileSync(movedPath, 'utf8'), 'backup-data');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('exceptions array exempts matching archive paths and reports exempted count', () => {
  const root = makeTempDir('hygiene-exempt-');
  const cardId = 'card-' + String(12).padStart(3, '0');
  const exemptRel = 'project/cards/' + cardId + '/assets/release-legacy.zip';
  try {
    writeRel(root, exemptRel, 'zip');
    writeRel(
      root,
      'project/config/HYGIENE.json',
      JSON.stringify({
        version: 1,
        exceptions: [exemptRel],
      }),
    );

    const res = runCli(['--root', root, '--json']);
    assert.equal(res.status, 0);
    const data = JSON.parse(res.stdout);
    assert.equal(data.ok, true);
    assert.deepEqual(data.violations, []);
    assert.equal(data.exempted, 1);
    assert.deepEqual(data.exempted_paths, [exemptRel]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
