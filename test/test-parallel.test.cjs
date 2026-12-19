'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tp = require('../scripts/test-parallel.cjs');

function makeTmpDir(prefix = 'tp-unit-') {
  const base = process.env.FORMA_TEST_TMP || os.tmpdir();
  fs.mkdirSync(base, { recursive: true });
  return fs.mkdtempSync(path.join(base, prefix));
}

function writeFile(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

function makeFakeSpawn(handler) {
  return (cmd, args, opts) => {
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    setImmediate(() => {
      const res = handler(cmd, args, opts) || { code: 0, stdout: '', stderr: '' };
      if (res.stdout) child.stdout.emit('data', Buffer.from(res.stdout, 'utf8'));
      if (res.stderr) child.stderr.emit('data', Buffer.from(res.stderr, 'utf8'));
      child.emit('close', typeof res.code === 'number' ? res.code : 0);
    });
    return child;
  };
}

test('parseArgs parses --all-suites, --jobs, --dir, and --timings', () => {
  const parsed = tp.parseArgs(['--all-suites', '--jobs', '6', '--dir', 'custom-tests', '--timings=out.json']);
  assert.equal(parsed.allSuites, true);
  assert.equal(parsed.jobs, 6);
  assert.equal(parsed.dir, path.resolve('custom-tests'));
  assert.equal(parsed.timings, path.resolve('out.json'));
  assert.throws(() => tp.parseArgs(['--jobs', '0']), /positive integer/);
  assert.throws(() => tp.parseArgs(['--bogus']), /Unknown argument/);
});

test('resolveTimingsPath defaults to FORMA_TEST_TMP/forma-test-timings.json and falls back to os.tmpdir()', () => {
  const customTmp = makeTmpDir('tp-cache-');
  const prevTmp = process.env.FORMA_TEST_TMP;
  try {
    process.env.FORMA_TEST_TMP = customTmp;
    const base = tp.resolveBaseTmp();
    assert.equal(base, path.resolve(customTmp));
    assert.equal(
      tp.resolveTimingsPath(null, base),
      path.join(path.resolve(customTmp), 'forma-test-timings.json')
    );

    delete process.env.FORMA_TEST_TMP;
    const fallback = tp.resolveBaseTmp();
    assert.ok(fallback.startsWith(path.resolve(os.tmpdir())), 'fallback sits inside os.tmpdir()');
    assert.equal(
      tp.resolveTimingsPath(null, fallback),
      path.join(fallback, 'forma-test-timings.json')
    );
  } finally {
    if (prevTmp === undefined) delete process.env.FORMA_TEST_TMP;
    else process.env.FORMA_TEST_TMP = prevTmp;
    fs.rmSync(customTmp, { recursive: true, force: true });
  }
});

test('LPT cache persists measured timings in forma-test-timings.json and sorts longest first on next run', async (t) => {
  const root = makeTmpDir('tp-lpt-');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const suiteDir = path.join(root, 'test');
  writeFile(path.join(suiteDir, 'alpha.test.cjs'), '// stub\n');
  writeFile(path.join(suiteDir, 'beta.test.cjs'), '// stub\n');
  writeFile(path.join(suiteDir, 'card-move.test.cjs'), '// stub\n');

  const timingsPath = path.join(root, 'forma-test-timings.json');
  const delays = new Map([
    ['alpha.test.cjs', 10],
    ['beta.test.cjs', 90],
    ['card-move.test.cjs', 25],
  ]);

  const firstRun = await tp.runParallelTests({
    dir: suiteDir,
    baseTmp: root,
    jobs: 1,
    silent: true,
    _healthSpawnSync: () => ({ status: 0, stdout: '{"status":"OK"}' }),
    _spawn: (cmd, args) => {
      const child = new EventEmitter();
      child.stdout = new EventEmitter();
      child.stderr = new EventEmitter();
      const base = path.basename(args[1]);
      setTimeout(() => {
        child.stdout.emit('data', Buffer.from('# pass 1\n# fail 0\n# skipped 0\n', 'utf8'));
        child.emit('close', 0);
      }, delays.get(base) || 5);
      return child;
    },
  });

  assert.equal(firstRun.ok, true);
  assert.equal(firstRun.timingsPath, timingsPath);
  assert.equal(fs.existsSync(timingsPath), true);
  // First run uses static hints: card-move.test.cjs has static hint 90000 ms
  assert.deepEqual(firstRun.startOrder, ['card-move.test.cjs', 'alpha.test.cjs', 'beta.test.cjs']);

  const cached = JSON.parse(fs.readFileSync(timingsPath, 'utf8'));
  assert.equal(cached.files.length, 3);
  const betaEntry = cached.files.find((f) => f.file === 'beta.test.cjs');
  assert.ok(betaEntry && betaEntry.ms >= 60, 'measured duration persisted for beta.test.cjs');

  // Second run must override static hints with measured durations from forma-test-timings.json
  const secondRun = await tp.runParallelTests({
    dir: suiteDir,
    baseTmp: root,
    jobs: 1,
    silent: true,
    _healthSpawnSync: () => ({ status: 0, stdout: '{"status":"OK"}' }),
    _spawn: makeFakeSpawn(() => ({ code: 0, stdout: '# pass 1\n# fail 0\n# skipped 0\n' })),
  });

  assert.equal(secondRun.ok, true);
  assert.equal(secondRun.startOrder[0], 'beta.test.cjs', 'longest measured test runs first on subsequent run');

  // Partial run in a different folder merges instead of erasing previous cache entries
  const subDir = path.join(root, 'sub');
  writeFile(path.join(subDir, 'extra.test.cjs'), '// stub\n');
  await tp.runParallelTests({
    dir: subDir,
    baseTmp: root,
    jobs: 1,
    silent: true,
    _healthSpawnSync: () => ({ status: 0, stdout: '{"status":"OK"}' }),
    _spawn: makeFakeSpawn(() => ({ code: 0, stdout: '# pass 1\n# fail 0\n# skipped 0\n' })),
  });
  const merged = JSON.parse(fs.readFileSync(timingsPath, 'utf8'));
  assert.ok(merged.files.some((f) => f.file === 'beta.test.cjs'), 'previous timing retained after partial run');
  assert.ok(merged.files.some((f) => f.file === 'extra.test.cjs'), 'new timing merged into cache');
});

test('discoverAllSuites and --all-suites run JS protocol tests, UI plugin tests, and cargo test', async (t) => {
  const root = makeTmpDir('tp-all-');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const fakeProto = path.join(root, 'protocol');
  const jsTest = path.join(fakeProto, 'test', 'alpha.test.cjs');
  const uiAdapterTest = path.join(fakeProto, 'skills', 'forma', 'adapters', 'gemini', 'plugins', 'forma-dashboard', 'tests', 'view.test.mjs');
  const uiCoreTest = path.join(fakeProto, 'skills', 'forma', 'core', 'dashboard-app', 'tests', 'shared.test.mjs');
  const cargoToml = path.join(fakeProto, 'native', 'forma-core', 'Cargo.toml');

  writeFile(jsTest, '// js test\n');
  writeFile(uiAdapterTest, '// adapter ui test\n');
  writeFile(uiCoreTest, '// core ui test\n');
  writeFile(cargoToml, '[package]\nname = "forma-core"\nversion = "0.1.0"\n');

  const discovered = tp.discoverAllSuites(fakeProto);
  const rels = discovered.map((d) => d.rel);
  assert.ok(rels.includes('alpha.test.cjs'));
  assert.ok(rels.includes('skills/forma/adapters/gemini/plugins/forma-dashboard/tests/view.test.mjs'));
  assert.ok(rels.includes('skills/forma/core/dashboard-app/tests/shared.test.mjs'));
  assert.ok(rels.includes('cargo:native/forma-core'));

  const calls = [];
  const workerTmps = new Set();
  const prevTarget = process.env.CARGO_TARGET_DIR;
  try {
    delete process.env.CARGO_TARGET_DIR;
    const run = await tp.runParallelTests({
      protocolRoot: fakeProto,
      allSuites: true,
      jobs: 2,
      baseTmp: root,
      silent: true,
      _healthSpawnSync: () => ({ status: 0, stdout: '{"status":"OK"}' }),
      _spawn: makeFakeSpawn((cmd, args, opts) => {
        calls.push({ cmd, args, env: opts.env });
        workerTmps.add(opts.env.FORMA_TEST_TMP);
        if (cmd === 'cargo') {
          return {
            code: 0,
            stdout: 'test result: ok. 12 passed; 0 failed; 1 ignored; 0 measured; 0 filtered out\n',
          };
        }
        return { code: 0, stdout: '# pass 2\n# fail 0\n# skipped 0\n' };
      }),
    });

    assert.equal(run.ok, true);
    assert.equal(run.passed, 18); // 3 node suites * 2 + 12 cargo
    assert.equal(run.failed, 0);
    assert.equal(run.skipped, 1);
    assert.equal(workerTmps.size, 4, 'each suite runs with an isolated FORMA_TEST_TMP');
    assert.equal(run.startOrder[0], 'cargo:native/forma-core', 'cargo suite starts early via LPT hint');

    const cargoCall = calls.find((c) => c.cmd === 'cargo');
    assert.ok(cargoCall, 'cargo test was invoked');
    assert.deepEqual(cargoCall.args, ['test', '--manifest-path', cargoToml]);
    assert.ok(cargoCall.env.CARGO_TARGET_DIR, 'CARGO_TARGET_DIR was set for cargo test');

    const saved = JSON.parse(fs.readFileSync(run.timingsPath, 'utf8'));
    assert.equal(saved.files.length, 4);
    assert.ok(saved.files.some((f) => f.file === 'cargo:native/forma-core'));
  } finally {
    if (prevTarget === undefined) delete process.env.CARGO_TARGET_DIR;
    else process.env.CARGO_TARGET_DIR = prevTarget;
  }
});

test('parseCargoCountsFromOutput aggregates multiple binaries and failing cargo run propagates failure', async (t) => {
  const counts = tp.parseCargoCountsFromOutput([
    'test result: ok. 5 passed; 0 failed; 1 ignored; 0 measured; 0 filtered out',
    'test result: FAILED. 3 passed; 2 failed; 0 ignored; 0 measured; 0 filtered out',
  ].join('\n'));
  assert.deepEqual(counts, { passed: 8, failed: 2, skipped: 1, sawSummary: true });

  const root = makeTmpDir('tp-fail-');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const fakeProto = path.join(root, 'protocol');
  writeFile(path.join(fakeProto, 'test', 'ok.test.cjs'), '// ok\n');
  writeFile(path.join(fakeProto, 'native', 'forma-core', 'Cargo.toml'), '[package]\nname="forma-core"\n');

  const res = await tp.runParallelTests({
    protocolRoot: fakeProto,
    allSuites: true,
    jobs: 2,
    baseTmp: root,
    silent: true,
    _healthSpawnSync: () => ({ status: 0, stdout: '{"status":"OK"}' }),
    _spawn: makeFakeSpawn((cmd) => {
      if (cmd === 'cargo') {
        return { code: 101, stdout: 'test result: FAILED. 1 passed; 1 failed; 0 ignored;\n' };
      }
      return { code: 0, stdout: '# pass 1\n# fail 0\n# skipped 0\n' };
    }),
  });

  assert.equal(res.ok, false);
  assert.equal(res.passed, 2);
  assert.equal(res.failed, 1);
  assert.equal(tp.applyHealthCap(4, 'CRITICAL'), 1);
  assert.equal(tp.applyHealthCap(4, 'WARNING'), 2);
  assert.equal(tp.applyHealthCap(4, 'OK'), 4);
});
