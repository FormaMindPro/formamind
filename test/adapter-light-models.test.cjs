'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const CORE_DIR = path.join(ROOT, 'skills', 'forma', 'core');
const ADAPTERS_DIR = path.join(ROOT, 'skills', 'forma', 'adapters');

const engines = require(path.join(CORE_DIR, 'dashboard', 'lib', 'engines.cjs'));
const genRoles = require(path.join(CORE_DIR, 'verify', 'gen-adapter-roles.cjs'));

const REQUIRED_HELPERS = ['asset-describer', 'plumb', 'broker', 'executor'];

// Canonical light-tier model per active harness and whether a distinct strong/standard primary model exists.
const EXPECTED_LIGHT_MODELS = {
  claude: { lightModel: 'claude-haiku-5-5', distinctFromPrimary: true },
  gemini: { lightModel: 'gemini-flash-lite', distinctFromPrimary: true },
  zcode: { lightModel: 'glm-5.3-flash', distinctFromPrimary: false },
  dsh: { lightModel: 'opencode-go/deepseek-v4.1-flash', distinctFromPrimary: true },
  qoder: { lightModel: 'qwen-3.8-flash', distinctFromPrimary: true },
  opencode: { lightModel: 'opencode-go/deepseek-v4.1-flash-fast', distinctFromPrimary: true },
};

/**
 * Load an adapter module directly from skills/forma/adapters/<id>/forma-adapter.cjs.
 * Maps installed-project relative `.../.forma/*` requires to `skills/forma/core/*`
 * so adapters (such as claude) that assume an installed `.forma/` sibling load cleanly.
 */
function loadAdapter(id) {
  const adapterPath = path.join(ADAPTERS_DIR, id, 'forma-adapter.cjs');
  const origResolve = Module._resolveFilename;
  Module._resolveFilename = function patchedResolve(request, parent, isMain, options) {
    if (typeof request === 'string' && /(?:^|\/)\.forma\//.test(request)) {
      const sub = request.replace(/^(?:\.\.\/)+\.forma\//, '');
      const mapped = path.join(CORE_DIR, ...sub.split('/'));
      if (fs.existsSync(mapped)) return mapped;
    }
    return origResolve.call(this, request, parent, isMain, options);
  };
  try {
    delete require.cache[require.resolve(adapterPath)];
    return require(adapterPath);
  } finally {
    Module._resolveFilename = origResolve;
  }
}

test('all 6 active adapters declare light-tier helperModels with effort low', () => {
  for (const [id, spec] of Object.entries(EXPECTED_LIGHT_MODELS)) {
    const adapter = loadAdapter(id);
    assert.ok(adapter && typeof adapter === 'object', `${id}: adapter must load`);
    assert.ok(adapter.nodeModels && typeof adapter.nodeModels === 'object', `${id}: nodeModels must exist`);
    assert.ok(adapter.helperModels && typeof adapter.helperModels === 'object', `${id}: helperModels must exist`);

    const shapeProblems = engines.validateAdapter({ ...adapter, dir: '.' + id });
    assert.deepEqual(shapeProblems, [], `${id}: validateAdapter must accept helperModels`);

    const strongModels = new Set(
      ['Spec', 'Core']
        .map((n) => adapter.nodeModels[n] && adapter.nodeModels[n].model)
        .filter(Boolean)
    );

    for (const helper of REQUIRED_HELPERS) {
      const entry = adapter.helperModels[helper];
      assert.ok(entry && typeof entry === 'object', `${id}: missing helperModels['${helper}']`);
      assert.equal(entry.model, spec.lightModel, `${id}: helper '${helper}' must use light model ${spec.lightModel}`);
      assert.equal(entry.effort, 'low', `${id}: helper '${helper}' must use effort 'low'`);

      if (spec.distinctFromPrimary) {
        assert.ok(
          !strongModels.has(entry.model),
          `${id}: helper '${helper}' must not use primary strong/standard model (${[...strongModels].join(', ')})`
        );
      } else {
        assert.notEqual(
          entry.effort,
          adapter.nodeModels.Spec.effort,
          `${id}: helper '${helper}' effort must be lighter than primary node effort`
        );
      }
    }
  }
});

test('gemini antigravityModelMap routes all 4 helpers to flash_lite', () => {
  const gemini = loadAdapter('gemini');
  assert.ok(gemini.antigravityModelMap && typeof gemini.antigravityModelMap === 'object');
  for (const helper of REQUIRED_HELPERS) {
    assert.equal(
      gemini.antigravityModelMap[helper],
      'flash_lite',
      `gemini: antigravityModelMap['${helper}'] must be flash_lite`
    );
  }
});

test('gen-adapter-roles helperModels match adapter helperModels and read adapter overrides', () => {
  for (const [id, spec] of Object.entries(EXPECTED_LIGHT_MODELS)) {
    const genSpec = genRoles.ADAPTER_SPECS[id];
    assert.ok(genSpec, `${id}: missing in gen-adapter-roles ADAPTER_SPECS`);
    for (const helper of REQUIRED_HELPERS) {
      const row = genSpec.helperModels[helper];
      assert.ok(row, `${id}: missing gen-adapter-roles helperModels['${helper}']`);
      assert.equal(row.model, spec.lightModel, `${id}: gen-adapter-roles '${helper}' model mismatch`);
      assert.equal(row.effort, 'low', `${id}: gen-adapter-roles '${helper}' effort mismatch`);
    }
  }

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-helper-models-'));
  try {
    fs.mkdirSync(path.join(tmp, '.dsh'), { recursive: true });
    fs.writeFileSync(
      path.join(tmp, '.dsh', 'forma-adapter.cjs'),
      "module.exports = { helperModels: { plumb: { model: 'probe/light-model', effort: 'low' } } };\n",
      'utf8'
    );
    const loaded = genRoles.loadHelperModelsForAdapter(tmp, genRoles.ADAPTER_SPECS.dsh);
    assert.equal(loaded.plumb.model, 'probe/light-model');
    assert.equal(loaded.plumb.effort, 'low');
    assert.equal(loaded.executor.model, EXPECTED_LIGHT_MODELS.dsh.lightModel);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('engines.cjs keeps nodeModels to 5 primary nodes and validates helperModels entries', () => {
  assert.ok(engines.OPTIONAL_FIELDS.includes('helperModels'));
  assert.equal(engines.SHAPE.helperModels, 'object');

  const nodeModelRejectsHelper = engines.validateAdapter({
    nodeModels: {
      Intent: { model: 'm', effort: 'medium' },
      plumb: { model: 'light-m', effort: 'low' },
    },
  });
  assert.equal(nodeModelRejectsHelper.length, 1);

  const ok = engines.validateAdapter({
    helperModels: {
      plumb: { model: 'light-m', effort: 'low' },
      broker: { model: 'light-m', effort: 'low' },
      'asset-describer': { model: 'light-m', effort: 'low' },
      executor: { model: 'light-m', effort: 'low' },
    },
  });
  assert.deepEqual(ok, []);

  const badKey = engines.validateAdapter({
    helperModels: { bogus: { model: 'light-m', effort: 'low' } },
  });
  assert.equal(badKey.length, 1);

  const badShape = engines.validateAdapter({
    helperModels: { plumb: { model: 'light-m' } },
  });
  assert.equal(badShape.length, 1);
});
