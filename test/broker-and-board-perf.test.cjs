'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const CORE = path.resolve(__dirname, '..', 'skills', 'forma', 'core');
const brokerPreset = require(path.join(CORE, 'scripts', 'broker-preset.cjs'));
const checkBoardMod = require(path.join(CORE, 'board', 'check-board.cjs'));
const BOARD_CHECKS = require(path.join(CORE, 'board', 'checks', 'index.cjs'));
const ledgerParity = require(path.join(CORE, 'board', 'checks', 'ledger-parity.cjs'));
const i18n = require(path.join(CORE, 'i18n', 'index.cjs'));

function tmpBase() {
  const env = process.env.FORMA_TEST_TMP;
  try {
    if (env && fs.statSync(env).isDirectory()) return env;
  } catch { /* fall through */ }
  return os.tmpdir();
}

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(tmpBase(), prefix));
}

function writeFile(file, body) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, body, 'utf8');
}

function makeBrokerFixture(dir) {
  const fakeBinDir = path.join(dir, 'bin');
  const fakeAgy = path.join(fakeBinDir, 'agy.exe');
  writeFile(fakeAgy, 'fake');
  writeFile(path.join(dir, '.forma', 'engines.json'), JSON.stringify({
    engines: [{ id: 'gemini', zone: '.agents', dormant: false, dispatch: ['agents', 'antigravity'] }],
  }, null, 2));
  writeFile(path.join(dir, '.env'), 'TYPESAFE_API_KEY=secret-never-leak\n');
  writeFile(path.join(dir, 'project', 'config', 'models.json'), JSON.stringify({
    engines: [
      {
        id: 'antigravity',
        status: 'active',
        presence: { binaries: ['agy.exe'], dirs: [fakeBinDir], version_args: ['--version'] },
      },
    ],
    models: [
      { address: 'antigravity/Model A', engine: 'antigravity', price_class: 'subscription', status: 'available', tier: 'standard', kind: 'text' },
      { address: 'typesafe:jev-latest', engine: 'typesafe', price_class: 'external', status: 'available', tier: 'light', kind: 'text' },
    ],
    api_providers: {
      typesafe: { id: 'typesafe', env_key: 'TYPESAFE_API_KEY', prefixes: ['typesafe:'] },
    },
    harness_presets: {
      gemini: {
        active_preset: 'p1',
        presets: {
          p1: {
            label: 'test preset',
            nodes: {
              Intent: 'antigravity/Model A',
              Spec: 'antigravity/Model A',
              Kit: 'antigravity/Model A',
              Run: 'antigravity/Model A',
              Core: 'antigravity/Model A',
            },
          },
        },
      },
    },
    service_roles: [
      { id: 'plumb', primary: 'typesafe:jev-latest', analogue: 'antigravity/Model A', fallback: 'antigravity/Model A' },
    ],
    role_bindings: {
      engines: {
        gemini: {
          spec: { default: { model: 'antigravity/Model A' } },
          kit: { default: { model: 'antigravity/Model A' } },
          run: { default: { model: 'antigravity/Model A' } },
          core: { default: { model: 'antigravity/Model A' } },
        },
      },
    },
  }, null, 2));
  return { fakeBinDir, fakeAgy };
}

test('broker-preset: resolvePresenceBin finds binary in presence.dirs', () => {
  const dir = makeTempDir('bp-pres-');
  try {
    const { fakeBinDir, fakeAgy } = makeBrokerFixture(dir);
    const found = brokerPreset.resolvePresenceBin({ binaries: ['agy.exe'], dirs: [fakeBinDir] });
    assert.equal(found, fakeAgy);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('broker-preset: fresh broker-index.json avoids absent warnings for antigravity/agy and rejects stale cache', () => {
  const dir = makeTempDir('bp-cache-');
  try {
    makeBrokerFixture(dir);
    const reg = JSON.parse(fs.readFileSync(path.join(dir, 'project', 'config', 'models.json'), 'utf8'));
    const freshTs = new Date(Date.now() - 60 * 1000).toISOString();
    writeFile(path.join(dir, '.forma', 'living', 'broker-index.json'), JSON.stringify({
      version: 2,
      updatedAt: freshTs,
      ttlHours: 12,
      cli: [
        { id: 'antigravity', version: '1.6.1', layer: 'os-path' },
        { id: 'opencode', version: '1.19.6', layer: 'os-path' },
      ],
      sources: {
        antigravity: { ok: false, count: 0, ms: 500 },
        opencode: { ok: true, count: 10, ms: 100 },
      },
      env: { keys: { TYPESAFE_API_KEY: false } },
    }, null, 2));

    const cached = brokerPreset.probesFromBrokerIndex(dir, reg);
    assert.ok(cached, 'expected fresh cached probes');
    assert.equal(cached.cached, true);
    assert.equal(cached.envKeys.TYPESAFE_API_KEY.present, true, 'live .env key presence overrides stale cache');
    const agyEntry = cached.cli.find((c) => c.id === 'antigravity');
    assert.equal(agyEntry.binaryPresent, true);
    assert.equal(agyEntry.ok, false);
    assert.equal(JSON.stringify(cached).includes('secret-never-leak'), false);

    const audit = brokerPreset.auditPreset({ root: dir, engine: 'gemini', probe: cached });
    const cliAbsent = audit.findings.filter((f) => f.kind === 'node_cli_absent' || f.kind === 'role_binding_cli_absent');
    assert.equal(cliAbsent.length, 0, 'unexpected false cli_absent findings: ' + JSON.stringify(cliAbsent));
    assert.equal(audit.verdict, 'complete');

    // Stale cache must return null
    const staleTs = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    writeFile(path.join(dir, '.forma', 'living', 'broker-index.json'), JSON.stringify({
      version: 2,
      updatedAt: staleTs,
      ttlHours: 12,
      cli: [],
    }, null, 2));
    assert.equal(brokerPreset.probesFromBrokerIndex(dir, reg), null);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('broker-preset: probeResourcesAsync runs probes and preserves binaryPresent when runner fails', async () => {
  const dir = makeTempDir('bp-async-');
  try {
    makeBrokerFixture(dir);
    const seen = [];
    const res = await brokerPreset.probeResourcesAsync({
      root: dir,
      _runCli: (bin) => {
        seen.push(bin);
        return { status: 1, stdout: '', stderr: 'not eligible', latency_ms: 5 };
      },
    });
    assert.ok(seen.length >= 2);
    const agy = res.cli.find((c) => c.id === 'agy');
    assert.ok(agy);
    assert.equal(agy.ok, false);
    assert.equal(agy.binaryPresent, false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('check-board: SELFTEST_CHECKS stays attached non-enumerably and is gated by selftestChecks', () => {
  assert.ok(Array.isArray(BOARD_CHECKS));
  assert.ok(BOARD_CHECKS.SELFTEST_CHECKS instanceof Set);
  for (const id of ['ready-selftest', 'plumb-name-gate', 'route-regression-gate', 'law-external-exits']) {
    assert.ok(BOARD_CHECKS.SELFTEST_CHECKS.has(id), 'missing from SELFTEST_CHECKS: ' + id);
    assert.ok(BOARD_CHECKS.some((c) => c.id === id), 'missing from registry array: ' + id);
  }
  assert.equal(checkBoardMod.SELFTEST_CHECKS, BOARD_CHECKS.SELFTEST_CHECKS);
});

test('ledger-parity: caps i18n.message formatting at preview limit while keeping exact overflow count', () => {
  const dir = makeTempDir('lp-cap-');
  try {
    writeFile(path.join(dir, '.forma', 'engines.json'), JSON.stringify({
      engines: [{ id: 'fake', zone: '.fake', dormant: false }],
    }));
    writeFile(path.join(dir, '.fake', 'forma-adapter.cjs'),
      "module.exports = { id: 'fake', spendTag: 'fake' };\n");
    writeFile(path.join(dir, '.devtool', 'features', 'card-001-demo.md'),
      '---\nid: card-001-demo\nstatus: todo\n---\n# card-001\n\n## Task\n1 | x | y | 1 | z\n\n## History\n');
    const lines = [];
    for (let i = 0; i < 200; i += 1) {
      lines.push(JSON.stringify({ conversationId: 'orphan-' + i, timestamp: '2026-12-19T00:00:00Z' }));
    }
    writeFile(path.join(dir, '.fake', '.ledger', 'calls.jsonl'), lines.join('\n') + '\n');

    const origMessage = i18n.message;
    let orphanMsgCalls = 0;
    i18n.message = function spy(key, vars, lang) {
      if (key === 'board.ledger-parity.orphan_call') orphanMsgCalls += 1;
      return origMessage.call(this, key, vars, lang);
    };
    let problems;
    try {
      problems = ledgerParity.run({ root: dir, since: null, info: [] });
    } finally {
      i18n.message = origMessage;
    }
    assert.equal(problems.length, 1);
    assert.equal(orphanMsgCalls, 10, 'expected orphan_call formatted at most 10 times, got ' + orphanMsgCalls);
    assert.match(problems[0], /\(200\b|200/);
    assert.match(problems[0], /194/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('check-board: CLI --selftest-checks flag is accepted cleanly', () => {
  const dir = makeTempDir('cb-flag-');
  try {
    writeFile(path.join(dir, '.devtool', 'features', 'card-001-demo.md'),
      '---\nid: card-001-demo\nstatus: todo\n---\n# card-001\n\n## Task\n1 | x | y | 1 | z\n');
    const script = path.join(CORE, 'board', 'check-board.cjs');
    const r = spawnSync(process.execPath, [script, '--root', dir, '--selftest-checks'], {
      encoding: 'utf8',
      windowsHide: true,
    });
    assert.equal(typeof r.status, 'number');
    assert.notEqual(r.status, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
