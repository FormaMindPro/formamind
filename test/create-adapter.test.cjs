#!/usr/bin/env node
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PROTOCOL_ROOT = path.resolve(__dirname, '..');
const BIN_FORMA = path.join(PROTOCOL_ROOT, 'bin', 'forma.cjs');
const CREATE_ADAPTER = path.join(PROTOCOL_ROOT, 'scripts', 'create-adapter.cjs');
const ENGINES_LIB = path.join(PROTOCOL_ROOT, 'skills', 'forma', 'core', 'dashboard', 'lib', 'engines.cjs');
const CLEAN_ZONE_LIB = path.join(PROTOCOL_ROOT, 'skills', 'forma', 'adapters', 'claude', 'scripts', 'checks', 'support', 'clean-zone.cjs');

const engines = require(ENGINES_LIB);
const scaffolder = require(CREATE_ADAPTER);

function makeTmpDir(prefix) {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
    ? process.env.FORMA_TEST_TMP
    : os.tmpdir();
  return fs.mkdtempSync(path.join(base, prefix));
}

function walkFiles(dir, base = dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(abs, base, out);
    else if (entry.isFile()) out.push(path.relative(base, abs).split(path.sep).join('/'));
  }
  return out;
}

function runNode(args, opts = {}) {
  return spawnSync(process.execPath, args, {
    cwd: opts.cwd || PROTOCOL_ROOT,
    env: { ...process.env, ...(opts.env || {}) },
    encoding: 'utf8',
    windowsHide: true,
    timeout: opts.timeout || 30000,
  });
}

function assertFullShape(adapterMod, zone) {
  const problems = engines.validateAdapter({ ...adapterMod, dir: zone });
  assert.deepEqual(problems, [], 'validateAdapter failed: ' + problems.join('; '));
  const missing = Object.keys(engines.SHAPE).filter(
    (field) => !engines.TRANSCRIPT_FIELDS.includes(field)
      && !engines.OPTIONAL_FIELDS.includes(field)
      && adapterMod[field] == null
  );
  assert.deepEqual(missing, [], 'missing mandatory SHAPE fields: ' + missing.join(', '));
  assert.equal(adapterMod.parseUsage({ tokens_out: 7 }).tokens_out, 7);
  assert.equal(adapterMod.parseUsage({ usage: { output_tokens: 7 } }).tokens_out, 7);
  assert.equal(adapterMod.parseUsage(null).tokens_out, null);
  assert.equal(adapterMod.parseUsage({ input_tokens: 10 }).tokens_out, null);
}

test('create-adapter --selftest passes via direct script and bin/forma.cjs', () => {
  const r1 = runNode([CREATE_ADAPTER, '--selftest']);
  assert.equal(r1.status, 0, r1.stderr || r1.stdout);
  assert.match(r1.stdout, /create-adapter selftest: ok/);

  const r2 = runNode([BIN_FORMA, 'create-adapter', '--selftest']);
  assert.equal(r2.status, 0, r2.stderr || r2.stdout);
  assert.match(r2.stdout, /create-adapter selftest: ok/);
});

test('hooks mode generates complete valid adapter skeleton, 68 roles, and passes its own test', () => {
  const tmp = makeTmpDir('ca-hooks-');
  try {
    const outDir = path.join(tmp, 'mockcli');
    const r = runNode([
      BIN_FORMA,
      'create-adapter',
      'mockcli',
      '--zone', '.mockcli',
      '--label', 'Mock CLI',
      '--hook-mode', 'hooks',
      '--out', outDir,
    ]);
    assert.equal(r.status, 0, r.stderr || r.stdout);

    // Verify all 7 registration snippets are printed
    for (const marker of [
      'engines.json',
      'guard-matrix.json',
      'install-manifest.json',
      'bin/forma.cjs',
      'skill-delivery.json',
      'extensions.cjs',
      'docs-audiences.json',
    ]) {
      assert.ok(r.stdout.includes(marker), 'missing registration snippet marker: ' + marker);
    }

    // Core skeleton files exist
    assert.ok(fs.existsSync(path.join(outDir, 'forma-adapter.cjs')));
    assert.ok(fs.existsSync(path.join(outDir, 'verify-profile.cjs')));
    assert.ok(fs.existsSync(path.join(outDir, 'rules', 'mockcli-8.md')));
    assert.ok(fs.existsSync(path.join(outDir, 'hooks', 'forma-hook.cjs')));
    assert.ok(!fs.existsSync(path.join(outDir, 'plugins', 'forma-hooks.mjs')));
    assert.ok(fs.existsSync(path.join(outDir, 'tests', 'test-mockcli-adapter.cjs')));

    // Role counts: 5 nodes + 5 helpers + 33 on-demand + 25 run = 68
    const topMd = fs.readdirSync(path.join(outDir, 'agents')).filter((f) => f.endsWith('.md'));
    const onDemandMd = fs.readdirSync(path.join(outDir, 'agents', 'on-demand')).filter((f) => f.endsWith('.md'));
    const runMd = fs.readdirSync(path.join(outDir, 'agents', 'run')).filter((f) => f.endsWith('.md'));
    assert.equal(topMd.length, 10);
    assert.ok(topMd.includes('executor.md'));
    assert.equal(onDemandMd.length, 33);
    assert.equal(runMd.length, 25);

    // Zero (Claude Engine) leaks across all generated roles
    for (const rel of walkFiles(path.join(outDir, 'agents'))) {
      const content = fs.readFileSync(path.join(outDir, 'agents', rel), 'utf8');
      assert.ok(!content.includes('(Claude Engine)'), 'leaked (Claude Engine) in ' + rel);
    }

    // Adapter module loads cleanly and matches SHAPE
    const adapterMod = require(path.join(outDir, 'forma-adapter.cjs'));
    assertFullShape(adapterMod, '.mockcli');
    assert.equal(adapterMod.capabilities.hooks, true);

    // Hook syntax and delegation check
    const hookSrc = fs.readFileSync(path.join(outDir, 'hooks', 'forma-hook.cjs'), 'utf8');
    assert.match(hookSrc, /forma-hook-core\.cjs/);
    const chk = runNode(['--check', path.join(outDir, 'hooks', 'forma-hook.cjs')]);
    assert.equal(chk.status, 0, chk.stderr);

    // Generated smoke test passes
    const smoke = runNode([path.join(outDir, 'tests', 'test-mockcli-adapter.cjs')]);
    assert.equal(smoke.status, 0, smoke.stderr || smoke.stdout);
    assert.match(smoke.stdout, /All \d+ mockcli adapter checks passed/);

    // Verify profile runs clean against staged workspace
    const proj = path.join(tmp, 'proj');
    fs.mkdirSync(path.join(proj, '.mockcli'), { recursive: true });
    fs.cpSync(outDir, path.join(proj, '.mockcli'), { recursive: true });
    const profile = require(path.join(proj, '.mockcli', 'verify-profile.cjs'));
    assert.equal(profile.id, 'mockcli');
    const findings = profile.check({
      root: proj,
      behavior: false,
      finding: (addr, want, got) => ({ addr, want, got }),
    });
    assert.deepEqual(findings, []);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('plugin mode with --spec JSON applies nodeModels, helperModel, toolMap, and ESM plugin bridge', () => {
  const tmp = makeTmpDir('ca-plugin-');
  try {
    const specPath = path.join(tmp, 'spec.json');
    const outDir = path.join(tmp, 'plugcode');
    const specDoc = {
      id: 'plugcode',
      zone: '.plugcode',
      label: 'PlugCode',
      hookMode: 'plugin',
      nodeModels: {
        Intent: { model: 'pc-pro', effort: 'high' },
        Spec: { model: 'pc-pro', effort: 'high' },
        Kit: { model: 'pc-fast', effort: 'medium' },
        Run: { model: 'pc-fast', effort: 'low' },
        Core: { model: 'pc-pro', effort: 'high' },
      },
      helperModel: 'pc-mini',
      toolMap: {
        Bash: 'shell',
        WebFetch: 'fetch_url',
      },
    };
    fs.writeFileSync(specPath, JSON.stringify(specDoc, null, 2), 'utf8');

    const r = runNode([CREATE_ADAPTER, '--spec', specPath, '--out', outDir, '--json']);
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const parsed = JSON.parse(r.stdout);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.dry, false);
    assert.equal(parsed.roleCount, 68);
    assert.equal(Object.keys(parsed.snippets).length, 7);

    assert.ok(fs.existsSync(path.join(outDir, 'plugins', 'forma-hooks.mjs')));
    assert.ok(!fs.existsSync(path.join(outDir, 'hooks', 'forma-hook.cjs')));

    const pluginSrc = fs.readFileSync(path.join(outDir, 'plugins', 'forma-hooks.mjs'), 'utf8');
    assert.match(pluginSrc, /forma-hook-core\.cjs/);
    assert.match(pluginSrc, /invokeNativeGuard/);
    assert.match(pluginSrc, /tool\.execute\.before/);
    const chk = runNode(['--check', path.join(outDir, 'plugins', 'forma-hooks.mjs')]);
    assert.equal(chk.status, 0, chk.stderr);

    const adapterMod = require(path.join(outDir, 'forma-adapter.cjs'));
    assertFullShape(adapterMod, '.plugcode');
    assert.equal(adapterMod.capabilities.hooks, false);
    assert.equal(adapterMod.nodeModels.Intent.model, 'pc-pro');
    assert.equal(adapterMod.nodeModels.Run.model, 'pc-fast');

    const intentMd = fs.readFileSync(path.join(outDir, 'agents', 'intent.md'), 'utf8');
    assert.match(intentMd, /^model: pc-pro$/m);
    assert.match(intentMd, /^effort: high$/m);
    assert.match(intentMd, /^# `Intent` \(PlugCode Engine\)$/m);
    assert.ok(!intentMd.includes('(Claude Engine)'));

    const brokerMd = fs.readFileSync(path.join(outDir, 'agents', 'broker.md'), 'utf8');
    assert.match(brokerMd, /^model: pc-mini$/m);
    assert.match(brokerMd, /^effort: low$/m);
    assert.match(brokerMd, /^tools: .*shell/m);
    assert.match(brokerMd, /^# `broker` \(PlugCode Engine\)$/m);

    const smoke = runNode([path.join(outDir, 'tests', 'test-plugcode-adapter.cjs')]);
    assert.equal(smoke.status, 0, smoke.stderr || smoke.stdout);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('scaffolding is deterministic across repeated runs and clean-zone compliant', () => {
  const tmp = makeTmpDir('ca-det-');
  try {
    const spec = scaffolder.buildSpec({
      id: 'det-engine',
      label: 'Det Engine',
      hookMode: 'hooks',
      helperModel: 'det-mini',
      toolMap: { Bash: 'exec_cmd' },
    }, {});
    const outA = path.join(tmp, 'a');
    const outB = path.join(tmp, 'b');
    scaffolder.scaffoldAdapter(spec, { outDir: outA });
    scaffolder.scaffoldAdapter(spec, { outDir: outB });

    const filesA = walkFiles(outA);
    const filesB = walkFiles(outB);
    assert.deepEqual(filesA, filesB);
    for (const rel of filesA) {
      const a = fs.readFileSync(path.join(outA, rel), 'utf8');
      const b = fs.readFileSync(path.join(outB, rel), 'utf8');
      assert.equal(a, b, 'non-deterministic output in ' + rel);
    }

    // Dry run creates nothing
    const outDry = path.join(tmp, 'dry');
    const dryRes = scaffolder.scaffoldAdapter(spec, { outDir: outDry, dry: true });
    assert.equal(dryRes.dry, true);
    assert.equal(fs.existsSync(outDry), false);

    // Clean zone scan when helper is present
    if (fs.existsSync(CLEAN_ZONE_LIB)) {
      const { scanCleanFile } = require(CLEAN_ZONE_LIB);
      const scriptText = fs.readFileSync(CREATE_ADAPTER, 'utf8');
      assert.deepEqual(scanCleanFile('scripts/create-adapter.cjs', scriptText), []);
      for (const rel of ['forma-adapter.cjs', 'verify-profile.cjs', 'rules/det-engine-8.md', 'hooks/forma-hook.cjs', 'tests/test-det-engine-adapter.cjs']) {
        const text = fs.readFileSync(path.join(outA, rel), 'utf8');
        assert.deepEqual(scanCleanFile('skills/forma/adapters/det-engine/' + rel, text), [], 'clean-zone leak in ' + rel);
      }
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('invalid CLI arguments fail with exit code 2', () => {
  assert.equal(runNode([CREATE_ADAPTER]).status, 2);
  assert.equal(runNode([CREATE_ADAPTER, 'Bad_ID']).status, 2);
  assert.equal(runNode([CREATE_ADAPTER, 'good-id', '--hook-mode', 'invalid']).status, 2);
  assert.equal(runNode([CREATE_ADAPTER, '--spec', path.join(PROTOCOL_ROOT, 'missing-spec.json')]).status, 2);
});
