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
const CORE_PROJECT = path.join(REPO_ROOT, 'skills', 'forma', 'core', 'project', 'config', 'PROJECT.md');
const EN_SCAFFOLD_PROJECT = path.join(REPO_ROOT, 'templates', '_scaffold', 'en', 'config', 'PROJECT.md');
const RU_SCAFFOLD_PROJECT = path.join(REPO_ROOT, 'templates', '_scaffold', 'ru', 'config', 'PROJECT.md');

const gen = require(SCRIPT);

function tmpBase() {
  const envTmp = process.env.FORMA_TEST_TMP;
  if (envTmp && fs.existsSync(envTmp)) return envTmp;
  return os.tmpdir();
}

function runCli(args) {
  return spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    windowsHide: true,
  });
}

function makeTempTree(includeScaffolds = false) {
  const dir = fs.mkdtempSync(path.join(tmpBase(), 'gen-epics-table-test-'));
  const copies = [
    [BOARDS_PATH, path.join(dir, 'skills', 'forma', 'core', 'board', 'boards.json')],
    [EN_NAMES, path.join(dir, 'skills', 'forma', 'core', 'manual', 'en', '03-protocol', 'NAMES.md')],
    [RU_NAMES, path.join(dir, 'skills', 'forma', 'core', 'manual', 'ru', '03-protocol', 'NAMES.md')],
  ];
  if (includeScaffolds) {
    copies.push(
      [CORE_PROJECT, path.join(dir, 'skills', 'forma', 'core', 'project', 'config', 'PROJECT.md')],
      [EN_SCAFFOLD_PROJECT, path.join(dir, 'templates', '_scaffold', 'en', 'config', 'PROJECT.md')],
      [RU_SCAFFOLD_PROJECT, path.join(dir, 'templates', '_scaffold', 'ru', 'config', 'PROJECT.md')]
    );
  }
  for (const [src, dst] of copies) {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
  return dir;
}

test('gen-epics-table: --check passes on live repo (NAMES.md + 3 scaffold PROJECT.md + live project/config/PROJECT.md)', () => {
  const res = runCli(['--check']);
  assert.equal(res.status, 0, res.stderr || res.stdout);
  assert.match(res.stdout, /gen-epics-table: OK/);
});

test('gen-epics-table: drift in temp NAMES.md fails --check (exit 1) and --apply restores sync (exit 0)', () => {
  const tmp = makeTempTree(false);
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

test('gen-epics-table: drift in scaffold PROJECT.md fails --check (exit 1) and --apply restores sync (exit 0)', () => {
  const tmp = makeTempTree(true);
  try {
    const enProj = path.join(tmp, 'templates', '_scaffold', 'en', 'config', 'PROJECT.md');
    const original = fs.readFileSync(enProj, 'utf8');
    const drifted = original.replace('`core_only`', '`human_on_plan`');
    assert.notEqual(drifted, original);
    fs.writeFileSync(enProj, drifted, 'utf8');

    const failRes = runCli(['--check', '--root', tmp]);
    assert.equal(failRes.status, 1, 'expected --check to fail on drifted scaffold PROJECT.md');
    assert.ok(failRes.stderr.includes(enProj), `expected drifted path in stderr, got: ${failRes.stderr}`);

    const applyRes = runCli(['--apply', '--root', tmp]);
    assert.equal(applyRes.status, 0, applyRes.stderr);

    const passRes = runCli(['--check', '--root', tmp]);
    assert.equal(passRes.status, 0, passRes.stderr || passRes.stdout);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('gen-epics-table: live project/config/PROJECT.md allows trailing notes + custom names, fails (exit 1) on contract drift', () => {
  const tmp = makeTempTree(false);
  try {
    const liveProj = path.join(tmp, 'project', 'config', 'PROJECT.md');
    fs.mkdirSync(path.dirname(liveProj), { recursive: true });
    const baseRu = fs.readFileSync(RU_SCAFFOLD_PROJECT, 'utf8');
    const customized = baseRu
      .replace('1. \u0410\u043d\u0430\u043b\u0438\u0442\u0438\u043a\u0430 \u043f\u0440\u043e\u0435\u043a\u0442\u0430', '1. Custom analytics')
      .replace('`spec:broker -> kit:broker -> run:broker -> intent:intent -> human:human -> core:core`', '`spec:broker \u2192 kit:broker \u2192 run:broker \u2192 intent:intent \u2192 human:human \u2192 core:core`')
      .replace('* | `Broker` |', '* (project-specific note). | `Broker` |');
    fs.writeFileSync(liveProj, customized, 'utf8');

    const okRes = runCli(['--check', '--root', tmp]);
    assert.equal(okRes.status, 0, okRes.stderr || okRes.stdout);

    const drifted = customized.replace('kit:kit/plumb', 'kit:plumb');
    assert.notEqual(drifted, customized);
    fs.writeFileSync(liveProj, drifted, 'utf8');

    const failRes = runCli(['--check', '--root', tmp]);
    assert.equal(failRes.status, 1, 'expected --check to fail on live PROJECT.md stage_chain drift');
    assert.ok(failRes.stderr.includes(liveProj), `expected drifted path in stderr, got: ${failRes.stderr}`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('gen-epics-table: --format docs-en, docs-ru, project-en, project-ru, and json output all 10 epics in numeric order 1..10', () => {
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

  for (const fmt of ['project-en', 'project-ru']) {
    const res = runCli(['--format', fmt]);
    assert.equal(res.status, 0, res.stderr);
    const rows = res.stdout.trim().split(/\r?\n/).slice(2);
    assert.equal(rows.length, 10, `${fmt} should have 10 data rows`);
    rows.forEach((row, idx) => {
      const board = expected[idx];
      assert.ok(
        row.startsWith(`| \`${board.code}\` |`) && row.endsWith(`| \`${board.owner}\` |`),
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
  const enProj = gen.renderProjectEpicsTable(boardsData, 'en');
  const ruProj = gen.renderProjectEpicsTable(boardsData, 'ru');
  assert.equal(enTable.split('\n').length, 12);
  assert.equal(ruTable.split('\n').length, 12);
  assert.equal(enProj.split('\n').length, 12);
  assert.equal(ruProj.split('\n').length, 12);
  assert.equal(typeof gen.syncNamesFiles, 'function');
  assert.equal(typeof gen.checkNamesFiles, 'function');
  assert.equal(typeof gen.checkProjectEpicsFile, 'function');
  assert.equal(typeof gen.syncProjectEpicsFiles, 'function');
  assert.equal(typeof gen.checkProjectEpicsFiles, 'function');
  assert.equal(typeof gen.renderDocsExport, 'function');
});
