'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PROTO_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const INSTALLED_SCRIPT = path.join(REPO_ROOT, '.forma', 'scripts', 'check-model-heterogeneity.cjs');
const CANONICAL_SCRIPT = path.join(
  PROTO_ROOT,
  'skills',
  'forma',
  'core',
  'scripts',
  'check-model-heterogeneity.cjs'
);
const HAS_INSTALLED = fs.existsSync(INSTALLED_SCRIPT);
const SCRIPT_PATH = HAS_INSTALLED ? INSTALLED_SCRIPT : CANONICAL_SCRIPT;

const {
  classifyFamily,
  extractBaseModel,
  checkModelsHeterogeneity,
  checkProjectMdNodeDefaultsSync,
  runCheck,
} = require(SCRIPT_PATH);

function sha256File(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function makeTempDir(prefix) {
  const base = process.env.FORMA_TEST_TMP || os.tmpdir();
  fs.mkdirSync(base, { recursive: true });
  return fs.mkdtempSync(path.join(base, prefix));
}

function writeProjectFixture(dir, modelsObj, projectMdText) {
  const cfgDir = path.join(dir, 'project', 'config');
  fs.mkdirSync(cfgDir, { recursive: true });
  fs.writeFileSync(path.join(cfgDir, 'models.json'), JSON.stringify(modelsObj, null, 2) + '\n', 'utf8');
  if (projectMdText !== null && projectMdText !== undefined) {
    fs.writeFileSync(path.join(cfgDir, 'PROJECT.md'), projectMdText, 'utf8');
  }
}

describe('check-model-heterogeneity', () => {
  it('maintains 1:1 SHA-256 parity between installed script and canonical core mirror', (t) => {
    if (!HAS_INSTALLED) {
      t.skip('Installed .forma/scripts not present in standalone protocol checkout');
      return;
    }
    assert.equal(fs.existsSync(INSTALLED_SCRIPT), true, 'installed script must exist');
    assert.equal(fs.existsSync(CANONICAL_SCRIPT), true, 'canonical mirror must exist');
    assert.equal(sha256File(INSTALLED_SCRIPT), sha256File(CANONICAL_SCRIPT));
  });

  it('classifyFamily deterministically classifies model families and ignores adapter pointers', () => {
    assert.equal(classifyFamily('Gemini Helium (Low)'), 'gemini');
    assert.equal(classifyFamily('google/gemini-flash-lite-latest'), 'gemini');
    assert.equal(classifyFamily('claude-haiku-5-5 (medium)'), 'claude');
    assert.equal(classifyFamily('opencode-go/deepseek-v4.1-flash (medium)'), 'deepseek');
    assert.equal(classifyFamily('openrouter/qwen/qwen3.7-flash'), 'qwen');
    assert.equal(classifyFamily('opencode-go-chat/glm-5.3-flash (low)'), 'glm');
    assert.equal(classifyFamily('openai/gpt-5.3-codex'), 'gpt-codex');
    assert.equal(classifyFamily('subq:subq-savant-1.4'), 'subq');
    assert.equal(classifyFamily('typesafe:jev-latest'), 'jev');
    assert.equal(classifyFamily('opencode-go/muse-ember-1.1'), 'muse');
    assert.equal(classifyFamily('## Kit -> - Model:'), 'other');
    assert.equal(classifyFamily('.synthetic-zone/forma-adapter.cjs'), 'other');
    assert.equal(classifyFamily(''), 'other');
  });

  it('extractBaseModel strips effort tags and provider prefixes', () => {
    assert.equal(extractBaseModel('opencode-go/deepseek-v4.1-flash (medium)'), 'deepseek-v4.1-flash');
    assert.equal(extractBaseModel('openrouter/qwen/qwen3.7-flash'), 'qwen3.7-flash');
    assert.equal(extractBaseModel('Gemini Helium (High)'), 'gemini helium');
    assert.equal(extractBaseModel('claude-haiku-5-5 (medium)'), 'claude-haiku-5-5');
    assert.equal(extractBaseModel('## Kit -> - Model:'), '');
  });

  it('passes on green heterogeneous synthetic fixture and compensates nodeHomogeneous with crossFamilyArbiter', () => {
    const tmp = makeTempDir('forma-het-green-');
    try {
      const models = {
        harness_presets: {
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
                helpers: {
                  Executor: 'openrouter/qwen/qwen3.7-flash',
                },
              },
            },
          },
          opencode: {
            active_preset: 'default',
            presets: {
              default: {
                nodes: {
                  Intent: 'opencode-go/deepseek-v4.1-flash (high)',
                  Spec: 'opencode-go/deepseek-v4.1-flash (max)',
                  Kit: 'opencode-go/deepseek-v4.1-flash (high)',
                  Run: 'opencode-go/deepseek-v4.1-flash (medium)',
                  Core: 'opencode-go/deepseek-v4.1-flash (max)',
                },
                helpers: {
                  Executor: 'openrouter/qwen/qwen3.7-flash',
                },
              },
            },
          },
          claude: {
            active_preset: 'custom',
            presets: {
              custom: {
                nodes: {
                  Intent: '.synthetic-zone/forma-adapter.cjs',
                  Spec: '## Kit -> - Model:',
                  Kit: '.synthetic-zone/forma-adapter.cjs',
                  Run: '## Kit -> - Model:',
                  Core: '.synthetic-zone/forma-adapter.cjs',
                },
                helpers: {
                  Executor: 'openrouter/deepseek/deepseek-v4-flash',
                },
              },
            },
          },
        },
      };
      const md = [
        '**Node defaults** <!-- k:routes.node_defaults -->:',
        '',
        '| Node | gemini | opencode | claude |',
        '|---|---|---|---|',
        '| Intent | `Gemini Helium (High)` | `opencode-go/deepseek-v4.1-flash`, effort high | `claude-sonnet-5-5`, effort medium |',
        '| Spec | `Gemini Helium (High)` | `opencode-go/deepseek-v4.1-flash`, effort max | `claude-sonnet-5-5`, effort medium |',
        '| Kit | `Gemini Helium (Medium)` | `opencode-go/deepseek-v4.1-flash`, effort high | `claude-sonnet-5-5`, effort medium |',
        '| Run | `Gemini Helium (Low)` | `opencode-go/deepseek-v4.1-flash`, effort medium | `claude-haiku-5-5`, effort medium |',
        '| Core | `Gemini Helium (Medium)` | `opencode-go/deepseek-v4.1-flash`, effort max | `claude-sonnet-5-5`, effort medium |',
      ].join('\n');

      writeProjectFixture(tmp, models, md);
      const res = runCheck({ root: tmp, requireCrossArbiter: true, allPresets: true });
      assert.equal(res.ok, true);
      assert.equal(res.heterogeneity.violations.length, 0);
      assert.equal(res.projectMdSync.drifts.length, 0);

      const gem = res.heterogeneity.engines.find((e) => e.engine === 'gemini');
      assert.equal(gem.nodeHomogeneous, true);
      assert.equal(gem.crossFamilyArbiter, true);
      assert.equal(gem.compensated, true);

      const cli = spawnSync(
        process.execPath,
        [SCRIPT_PATH, '--check', '--require-cross-arbiter', '--root', tmp, '--json'],
        { cwd: tmp, encoding: 'utf8', windowsHide: true }
      );
      assert.equal(cli.status, 0);
      assert.equal(JSON.parse(cli.stdout).ok, true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('fails closed on non-canonical helper and missing cross-family compensation when --require-cross-arbiter is enabled', () => {
    const tmp = makeTempDir('forma-het-arbiter-');
    try {
      const models = {
        registry: {
          resources: {
            env_keys: {
              OPENROUTER_API_KEY: false,
              SUBQ_API_KEY: false,
              DEEPSEEK_API_KEY: false,
            },
          },
        },
        harness_presets: {
          gemini: {
            active_preset: 'default',
            presets: {
              default: {
                nodes: { Run: 'Gemini Helium (Low)', Core: 'Gemini Helium (Medium)' },
                helpers: {},
              },
            },
          },
          claude: {
            active_preset: 'default',
            presets: {
              default: {
                nodes: { Run: 'claude-haiku-5-5 (medium)', Core: 'claude-sonnet-5-5 (medium)' },
                helpers: { Arbiter: 'claude-sonnet-5-5 (high)' },
              },
            },
          },
        },
      };
      writeProjectFixture(tmp, models, null);

      const het = checkModelsHeterogeneity({ root: tmp, requireCrossArbiter: true });
      assert.equal(het.ok, false);
      assert.ok(het.violations.some((v) => v.code === 'MISSING_CROSS_FAMILY_COMPENSATION' && v.engine === 'gemini'));
      assert.ok(het.violations.some((v) => v.code === 'NON_CANONICAL_HELPER' && v.engine === 'claude'));
      assert.ok(het.violations.some((v) => v.code === 'MISSING_CROSS_FAMILY_COMPENSATION' && v.engine === 'claude'));

      const cli = spawnSync(
        process.execPath,
        [SCRIPT_PATH, '--check', '--require-cross-arbiter', '--root', tmp],
        { cwd: tmp, encoding: 'utf8', windowsHide: true }
      );
      assert.equal(cli.status, 1);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('detects PROJECT.md vs models.json drift and exits 1', () => {
    const tmp = makeTempDir('forma-het-drift-');
    try {
      const models = {
        harness_presets: {
          opencode: {
            active_preset: 'default',
            presets: {
              default: {
                nodes: {
                  Intent: 'opencode-go/deepseek-v4.1-flash (high)',
                  Spec: 'opencode-go/deepseek-v4.1-flash (max)',
                  Kit: 'opencode-go/deepseek-v4.1-flash (high)',
                  Run: 'opencode-go/deepseek-v4.1-flash (medium)',
                  Core: 'opencode-go/deepseek-v4.1-flash (max)',
                },
                helpers: { Executor: 'openrouter/qwen/qwen3.7-flash' },
              },
            },
          },
        },
      };
      const md = [
        '**Node defaults** <!-- k:routes.node_defaults -->:',
        '',
        '| Node | opencode |',
        '|---|---|',
        '| Intent | `opencode-go/muse-ember-1.1`, effort high |',
        '| Spec | `opencode-go/muse-ember-1.1`, effort high |',
        '| Kit | `opencode-go/muse-ember-1.1`, effort high |',
        '| Run | `opencode-go/muse-ember-1.1`, effort medium |',
        '| Core | `opencode-go/muse-ember-1.1`, effort high |',
      ].join('\n');

      writeProjectFixture(tmp, models, md);
      const sync = checkProjectMdNodeDefaultsSync({ root: tmp });
      assert.equal(sync.ok, false);
      assert.equal(sync.drifts.length, 5);
      assert.ok(sync.drifts.every((d) => d.code === 'PROJECT_MD_NODE_DEFAULT_DRIFT' && d.engine === 'opencode'));

      const cli = spawnSync(
        process.execPath,
        [SCRIPT_PATH, '--check', '--require-cross-arbiter', '--root', tmp, '--json'],
        { cwd: tmp, encoding: 'utf8', windowsHide: true }
      );
      assert.equal(cli.status, 1);
      assert.equal(JSON.parse(cli.stdout).ok, false);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('validates live models.json and PROJECT.md in workspace', (t) => {
    const modelsFile = path.join(REPO_ROOT, 'project', 'config', 'models.json');
    const projectMdFile = path.join(REPO_ROOT, 'project', 'config', 'PROJECT.md');
    if (!fs.existsSync(modelsFile) || !fs.existsSync(projectMdFile)) {
      t.skip('Live project/config not present in standalone protocol checkout');
      return;
    }
    assert.equal(fs.existsSync(modelsFile), true);
    assert.equal(fs.existsSync(projectMdFile), true);

    const het = checkModelsHeterogeneity({
      root: REPO_ROOT,
      requireCrossArbiter: true,
      allPresets: true,
    });
    assert.equal(het.ok, true, 'live models.json violations: ' + JSON.stringify(het.violations));
    assert.ok(het.engines.length >= 5);
    for (const eng of het.engines) {
      assert.equal(eng.crossFamilyArbiter, true, 'expected crossFamilyArbiter for ' + eng.engine);
    }

    const sync = checkProjectMdNodeDefaultsSync({ root: REPO_ROOT });
    assert.equal(sync.ok, true, 'live PROJECT.md drifts: ' + JSON.stringify(sync.drifts));
    const checkedIds = sync.checkedEngines.filter((e) => !e.skipped).map((e) => e.engine);
    for (const expectedEngine of ['claude', 'zcode', 'opencode', 'dsh', 'gemini']) {
      assert.ok(checkedIds.includes(expectedEngine), 'expected checked engine ' + expectedEngine);
    }
  });
});
