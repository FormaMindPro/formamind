#!/usr/bin/env node
'use strict';

/**
 * sync-node-models.test.cjs - unit and CLI integration tests for sync-node-models.cjs.
 *
 * Clean zone: strict 7-bit ASCII (prohibition 19), zero project traces (prohibition 16).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PROTO = path.resolve(__dirname, '..');
const SCRIPT = path.join(PROTO, 'skills', 'forma', 'core', 'scripts', 'sync-node-models.cjs');

function tempBase() {
  const env = process.env.FORMA_TEST_TMP;
  try {
    if (env && fs.statSync(env).isDirectory()) return env;
  } catch { /* fall through */ }
  return os.tmpdir();
}

function runCli(args) {
  return spawnSync(process.execPath, [SCRIPT].concat(args), {
    cwd: PROTO,
    encoding: 'utf8',
    windowsHide: true,
  });
}

function writeFixture(dir) {
  const write = (rel, text) => {
    const abs = path.join(dir, ...rel.split('/'));
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, text, 'utf8');
  };
  write('project/config/models.json', JSON.stringify({
    harness_presets: {
      alpha: {
        active_preset: 'default',
        presets: {
          default: {
            nodes: {
              Intent: 'alpha-go/model-one (high)',
              Spec: 'alpha-go/model-one (max)',
              Kit: 'alpha-go/model-one (medium)',
              Run: 'alpha-go/model-one (low)',
              Core: 'alpha-go/model-one (high)',
            },
          },
        },
      },
      gemini: {
        active_preset: 'default',
        presets: {
          default: {
            nodes: {
              Intent: 'Gemini Helium (High)',
              Spec: 'Gemini Helium (High)',
              Kit: 'Gemini Helium (Medium)',
              Run: 'Gemini Helium (Low)',
              Core: 'Gemini Helium (Medium)',
            },
          },
        },
      },
    },
  }, null, 2) + '\n');

  write('project/config/PROJECT.md', [
    '# Project',
    '',
    '**Node defaults** <!-- k:routes.node_defaults -->:',
    '',
    '| Node | alpha | gemini |',
    '|---|---|---|',
    '| Intent | `alpha-go/model-one`, effort high | `Gemini Helium (High)` |',
    '| Spec | `alpha-go/model-one`, effort max | `Gemini Helium (High)` |',
    '| Kit | `alpha-go/model-one`, effort medium | `Gemini Helium (Medium)` |',
    '| Run | `alpha-go/model-one`, effort low | `Gemini Helium (Low)` |',
    '| Core | `alpha-go/model-one`, effort high | `Gemini Helium (Medium)` |',
    '',
  ].join('\n'));

  write('.alpha/forma-adapter.cjs', [
    "'use strict';",
    '// comment mentioning nodeModels: should be ignored by parser',
    'module.exports = {',
    "  engine: 'alpha',",
    "  id: 'alpha',",
    '  nodeModels: {',
    "    Intent: { model: 'alpha-go/model-one', effort: 'high' },",
    "    Spec: { model: 'alpha-go/model-one', effort: 'max' },",
    "    Kit: { model: 'alpha-go/model-one', effort: 'medium' },",
    "    Run: { model: 'alpha-go/model-one', effort: 'low' },",
    "    Core: { model: 'alpha-go/model-one', effort: 'high' },",
    '  },',
    "  engineRulesFile: '.alpha/rules/alpha-8.md',",
    "  rolesDir: '.alpha/agents',",
    '};',
    '',
  ].join('\n'));

  write('.alpha/rules/alpha-8.md', [
    '# 8. Alpha',
    '',
    '<!-- k:alpha.node_defaults -->',
    '',
    '| Node | Model | Effort |',
    '| --- | --- | --- |',
    '| `Intent` | `alpha-go/model-one` | `high` |',
    '| `Spec` | `alpha-go/model-one` | `max` |',
    '| `Kit` | `alpha-go/model-one` | `medium` |',
    '| `Run` | `alpha-go/model-one` | `low` |',
    '| `Core` | `alpha-go/model-one` | `high` |',
    '',
  ].join('\n'));

  const alphaEfforts = { Intent: 'high', Spec: 'max', Kit: 'medium', Run: 'low', Core: 'high' };
  for (const node of ['Intent', 'Spec', 'Kit', 'Run', 'Core']) {
    write(`.alpha/agents/${node.toLowerCase()}.md`, [
      '---',
      `name: ${node.toLowerCase()}`,
      'model: alpha-go/model-one',
      `effort: ${alphaEfforts[node]}`,
      '---',
      '',
    ].join('\n'));
  }

  write('.agents/forma-adapter.cjs', [
    "'use strict';",
    'module.exports = {',
    "  engine: 'gemini',",
    "  id: 'gemini',",
    '  nodeModels: {',
    "    Intent: { model: 'gemini-4-hydrogen', effort: 'medium' },",
    "    Spec: { model: 'gemini-4-hydrogen', effort: 'high' },",
    "    Kit: { model: 'gemini-4-hydrogen', effort: 'medium' },",
    "    Run: { model: 'gemini-4-hydrogen', effort: 'low' },",
    "    Core: { model: 'gemini-4-hydrogen', effort: 'high' },",
    '  },',
    "  engineRulesFile: '.agents/rules/gemini-8.md',",
    "  rolesDir: '.agents/plugins/forma/agents',",
    '};',
    '',
  ].join('\n'));

  write('.agents/rules/gemini-8.md', [
    '# 8. Gemini',
    '',
    '<!-- k:gemini.node_defaults -->',
    '',
    '| Node | Model | Effort |',
    '| --- | --- | --- |',
    '| `Intent` | `gemini-4-hydrogen` | `medium` |',
    '| `Spec` | `gemini-4-hydrogen` | `high` |',
    '| `Kit` | `gemini-4-hydrogen` | `medium` |',
    '| `Run` | `gemini-4-hydrogen` | `low` |',
    '| `Core` | `gemini-4-hydrogen` | `high` |',
    '',
  ].join('\n'));

  const gemEfforts = { Intent: 'medium', Spec: 'high', Kit: 'medium', Run: 'low', Core: 'high' };
  for (const node of ['Intent', 'Spec', 'Kit', 'Run', 'Core']) {
    write(`.agents/plugins/forma/agents/${node.toLowerCase()}.md`, [
      '---',
      `name: ${node.toLowerCase()}`,
      'model: gemini-4-hydrogen',
      `effort: ${gemEfforts[node]}`,
      '---',
      '',
    ].join('\n'));
  }
}

test('sync-node-models --self-test passes', () => {
  const res = runCli(['--self-test']);
  assert.equal(res.status, 0, res.stdout + res.stderr);
  assert.match(res.stdout, /sync-node-models self-test: PASS/);
});

test('sync-node-models --resolve returns deterministic JSON for single node and full engine', () => {
  const dir = fs.mkdtempSync(path.join(tempBase(), 'forma-sync-resolve-'));
  try {
    writeFixture(dir);
    const single = runCli(['--resolve', '--engine', 'alpha', '--node', 'Run', '--root', dir]);
    assert.equal(single.status, 0, single.stdout + single.stderr);
    const parsedSingle = JSON.parse(single.stdout);
    assert.equal(parsedSingle.engine, 'alpha');
    assert.equal(parsedSingle.active_preset, 'default');
    assert.equal(parsedSingle.node, 'Run');
    assert.equal(parsedSingle.model, 'alpha-go/model-one');
    assert.equal(parsedSingle.effort, 'low');

    const full = runCli(['--resolve', '--engine', 'alpha', '--root', dir]);
    assert.equal(full.status, 0, full.stdout + full.stderr);
    const parsedFull = JSON.parse(full.stdout);
    assert.equal(parsedFull.nodes.Spec.effort, 'max');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('sync-node-models --check detects drift in all 4 targets and --apply heals them while preserving gemini adapter ID', () => {
  const dir = fs.mkdtempSync(path.join(tempBase(), 'forma-sync-drift-'));
  try {
    writeFixture(dir);
    assert.equal(runCli(['--check', '--root', dir]).status, 0);

    // 1) Drift in PROJECT.md
    const pmPath = path.join(dir, 'project', 'config', 'PROJECT.md');
    const pmOrig = fs.readFileSync(pmPath, 'utf8');
    fs.writeFileSync(pmPath, pmOrig.replace('`alpha-go/model-one`, effort low', '`alpha-go/model-stale`, effort low'), 'utf8');
    let chk = runCli(['--check', '--root', dir]);
    assert.equal(chk.status, 1);
    assert.ok(chk.stdout.includes('alpha / Run / project/config/PROJECT.md:'));

    // 2) Drift in forma-adapter.cjs
    const adPath = path.join(dir, '.alpha', 'forma-adapter.cjs');
    fs.writeFileSync(adPath, fs.readFileSync(adPath, 'utf8').replace("Kit: { model: 'alpha-go/model-one', effort: 'medium' }", "Kit: { model: 'alpha-go/model-stale', effort: 'high' }"), 'utf8');
    chk = runCli(['--check', '--root', dir]);
    assert.equal(chk.status, 1);
    assert.ok(chk.stdout.includes('alpha / Kit / .alpha/forma-adapter.cjs:'));

    // 3) Drift in *-8.md
    const rulesPath = path.join(dir, '.alpha', 'rules', 'alpha-8.md');
    fs.writeFileSync(rulesPath, fs.readFileSync(rulesPath, 'utf8').replace('| `Spec` | `alpha-go/model-one` | `max` |', '| `Spec` | `alpha-go/model-stale` | `low` |'), 'utf8');
    chk = runCli(['--check', '--root', dir]);
    assert.equal(chk.status, 1);
    assert.ok(chk.stdout.includes('alpha / Spec / .alpha/rules/alpha-8.md:'));

    // 4) Drift in agents/intent.md
    const intentPath = path.join(dir, '.alpha', 'agents', 'intent.md');
    fs.writeFileSync(intentPath, fs.readFileSync(intentPath, 'utf8').replace('model: alpha-go/model-one', 'model: alpha-go/model-stale'), 'utf8');
    chk = runCli(['--check', '--root', dir]);
    assert.equal(chk.status, 1);
    assert.ok(chk.stdout.includes('alpha / Intent / .alpha/agents/intent.md:'));

    // Heal all 4 targets with --apply
    const app = runCli(['--apply', '--root', dir]);
    assert.equal(app.status, 0, app.stdout + app.stderr);

    // Verify green again and gemini adapter kept internal ID
    const post = runCli(['--check', '--root', dir]);
    assert.equal(post.status, 0, post.stdout + post.stderr);
    assert.ok(fs.readFileSync(path.join(dir, '.agents', 'forma-adapter.cjs'), 'utf8').includes('gemini-4-hydrogen'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
