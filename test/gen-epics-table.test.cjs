'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const SCRIPT = path.join(REPO_ROOT, 'skills', 'forma', 'core', 'scripts', 'gen-epics-table.cjs');
const BOARDS_PATH = path.join(REPO_ROOT, 'skills', 'forma', 'core', 'board', 'boards.json');
const EN_NAMES = path.join(REPO_ROOT, 'skills', 'forma', 'core', 'manual', 'en', '03-protocol', 'NAMES.md');
const RU_NAMES = path.join(REPO_ROOT, 'skills', 'forma', 'core', 'manual', 'ru', '03-protocol', 'NAMES.md');

const gen = require(SCRIPT);

function runCli(args) {
  return spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    windowsHide: true,
  });
}

function makeTempTree() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gen-epics-table-test-'));
  const copies = [
    [BOARDS_PATH, path.join(dir, 'skills', 'forma', 'core', 'board', 'boards.json')],
    [EN_NAMES, path.join(dir, 'skills', 'forma', 'core', 'manual', 'en', '03-protocol', 'NAMES.md')],
    [RU_NAMES, path.join(dir, 'skills', 'forma', 'core', 'manual', 'ru', '03-protocol', 'NAMES.md')],
  ];
  for (const [src, dst] of copies) {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
  return dir;
}

test('gen-epics-table: --check passes on live repo', () => {
  const res = runCli(['--check']);
  assert.equal(res.status, 0, res.stderr || res.stdout);
  assert.match(res.stdout, /gen-epics-table: OK/);
});

test('gen-epics-table: drift in temp NAMES.md fails --check (exit 1) and --apply restores sync (exit 0)', () => {
  const tmp = makeTempTree();
  try {
    const enCopy = path.join(tmp, 'skills', 'forma', 'core', 'manual', 'en', '03-protocol', 'NAMES.md');
    const original = fs.readFileSync(enCopy, 'utf8');
    const drifted = original.replace('| 1 | `analytics` |', '| 1 | `drifted` |');
    assert.notEqual(drifted, original);
    fs.writeFileSync(enCopy, drifted, 'utf8');

    const failRes = runCli(['--check', '--root', tmp]);
    assert.equal(failRes.status, 1, 'expected --check to fail on drifted file');
    assert.ok(failRes.stderr.includes(enCopy), `expected drifted path in stderr, got: ${failRes.stderr}`);

    const applyRes = runCli(['--apply', '--root', tmp]);
    assert.equal(applyRes.status, 0, applyRes.stderr);

    const passRes = runCli(['--check', '--root', tmp]);
    assert.equal(passRes.status, 0, passRes.stderr || passRes.stdout);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('gen-epics-table: --format docs-en, docs-ru, and json output all 10 epics in numeric order 1..10', () => {
  const boardsData = JSON.parse(fs.readFileSync(BOARDS_PATH, 'utf8'));
  const expected = [...boardsData.boards].sort((a, b) => a.number - b.number);
  assert.equal(expected.length, 10);

  for (const fmt of ['docs-en', 'docs-ru']) {
    const res = runCli(['--format', fmt]);
    assert.equal(res.status, 0, res.stderr);
    const rows = res.stdout.trim().split(/\r?\n/).slice(2);
    assert.equal(rows.length, 10, `${fmt} should have 10 data rows`);
    rows.forEach((row, idx) => {
      const board = expected[idx];
      assert.ok(
        row.startsWith(`| ${board.number} | \`${board.code}\` | \`${board.owner}\` |`),
        `${fmt} row ${idx + 1} mismatch: ${row}`
      );
    });
  }

  const jsonRes = runCli(['--format', 'json']);
  assert.equal(jsonRes.status, 0, jsonRes.stderr);
  const parsed = JSON.parse(jsonRes.stdout);
  assert.equal(parsed.card_stays_in_epic, boardsData.card_stays_in_epic);
  assert.equal(parsed.contract_version, boardsData.contract_version);
  assert.equal(parsed.epics.length, 10);
  assert.deepEqual(
    parsed.epics.map((e) => [e.number, e.code, e.owner]),
    expected.map((b) => [b.number, b.code, b.owner])
  );
});

test('gen-epics-table: exports helper functions for programmatic use', () => {
  const boardsData = gen.loadBoards(BOARDS_PATH);
  const enTable = gen.renderEpicsTable(boardsData, 'en');
  const ruTable = gen.renderEpicsTable(boardsData, 'ru');
  assert.equal(enTable.split('\n').length, 12);
  assert.equal(ruTable.split('\n').length, 12);
  assert.equal(typeof gen.syncNamesFiles, 'function');
  assert.equal(typeof gen.checkNamesFiles, 'function');
  assert.equal(typeof gen.renderDocsExport, 'function');
});
