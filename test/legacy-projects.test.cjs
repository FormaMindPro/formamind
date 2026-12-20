'use strict'
// Regression tests for upgrading/installing over anonymized legacy project states:
//   1. A project with a bare-id zcode model row in project/config/models.json.
//   2. A project with a retired core skill file left in .forma/skills/.
//   3. Scaffold models.json schema sanity across bundled languages (en, ru).
// ASCII only (prohibition 19). No project traces (prohibition 16).

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const ROOT = path.resolve(__dirname, '..')
const FORMA = path.join(ROOT, 'bin', 'forma.cjs')
const VALID_TIERS = new Set(['strong', 'standard', 'light'])
const TMP_BASE = process.env.FORMA_TEST_TMP || os.tmpdir()
const tmps = []

function makeTmp(prefix) {
  fs.mkdirSync(TMP_BASE, { recursive: true })
  const dir = fs.mkdtempSync(path.join(TMP_BASE, prefix))
  tmps.push(dir)
  return dir
}

function runNode(script, args, cwd) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd,
    encoding: 'utf8',
    timeout: 60000,
  })
}

function install(dir, engines, lang = 'ru') {
  return runNode(FORMA, ['init', '--dir', dir, '--engines', engines, '--board', 'skip', '--lang', lang, '--yes'], ROOT)
}

test.after(() => {
  for (const dir of tmps) fs.rmSync(dir, { recursive: true, force: true })
})

test('scaffold models.json files satisfy schema invariants', () => {
  for (const lang of ['en', 'ru']) {
    const file = path.join(ROOT, 'templates', '_scaffold', lang, 'config', 'models.json')
    const data = JSON.parse(fs.readFileSync(file, 'utf8'))
    assert.ok(Array.isArray(data.engines) && data.engines.length > 0, `${lang}: engines must be non-empty`)
    assert.ok(Array.isArray(data.models) && data.models.length > 0, `${lang}: models must be non-empty`)
    const addresses = new Set(data.models.map((m) => m.address))
    for (const model of data.models) {
      assert.ok(model.address && typeof model.address === 'string', `${lang}: model address required`)
      assert.ok(VALID_TIERS.has(model.tier), `${lang}: invalid tier "${model.tier}" for ${model.address}`)
    }
    for (const eng of data.engines) {
      assert.ok(addresses.has(eng.default_model), `${lang}: engine ${eng.id} default_model "${eng.default_model}" missing from models`)
    }
  }
})

test('legacy bare-id zcode row in project/config/models.json passes zcode test and verify-install', () => {
  const dir = makeTmp('forma-legacy-zcode-')
  const modelsPath = path.join(dir, 'project', 'config', 'models.json')
  fs.mkdirSync(path.dirname(modelsPath), { recursive: true })
  fs.writeFileSync(modelsPath, JSON.stringify({
    models: [
      { key: 'glm-5.3-flash', engine: 'zcode', address: 'GLM-5.3-Flash', tier: 'standard' },
    ],
    engines: [
      { id: 'zcode', default_model: 'GLM-5.3-Flash' },
    ],
    bindings: [
      { role: 'intent', engine: 'zcode', candidates: ['GLM-5.3-Flash'] },
      { role: 'spec', engine: 'zcode', candidates: ['GLM-5.3-Flash'] },
      { role: 'kit', engine: 'zcode', candidates: ['GLM-5.3-Flash'] },
      { role: 'run', engine: 'zcode', candidates: ['GLM-5.3-Flash'] },
      { role: 'core', engine: 'zcode', candidates: ['GLM-5.3-Flash'] },
    ],
  }, null, 2))

  const init = install(dir, 'claude,zcode', 'ru')
  if (init.status !== 0) {
    const zcodeDiag = runNode(path.join(dir, '.zcode', 'tests', 'test-zcode-adapter.cjs'), [], dir)
    assert.equal(init.status, 0, `${init.stdout}\n${init.stderr}\n--- zcode test ---\n${zcodeDiag.stdout}\n${zcodeDiag.stderr}`)
  }

  const zcodeTest = runNode(path.join(dir, '.zcode', 'tests', 'test-zcode-adapter.cjs'), [], dir)
  assert.equal(zcodeTest.status, 0, zcodeTest.stdout + zcodeTest.stderr)

  const verify = runNode(path.join(dir, '.forma', 'verify', 'verify-install.cjs'), ['--root', dir], dir)
  assert.equal(verify.status, 0, verify.stdout + verify.stderr)
})

test('legacy stale retired skill file in .forma/skills is cleaned on init', () => {
  const dir = makeTmp('forma-legacy-skill-')
  const stale = path.join(dir, '.forma', 'skills', 'vdisk-setup', 'scripts', 'setup-ramdisk.ps1')
  fs.mkdirSync(path.dirname(stale), { recursive: true })
  fs.writeFileSync(stale, '# stale retired file\n')

  const init = install(dir, 'claude,dsh', 'ru')
  assert.equal(init.status, 0, init.stdout + init.stderr)
  assert.equal(fs.existsSync(stale), false, 'retired skill file must be removed during init')

  const dshTest = runNode(path.join(dir, '.dsh', 'tests', 'test-dsh-adapter.cjs'), [], dir)
  assert.equal(dshTest.status, 0, dshTest.stdout + dshTest.stderr)

  const verify = runNode(path.join(dir, '.forma', 'verify', 'verify-install.cjs'), ['--root', dir], dir)
  assert.equal(verify.status, 0, verify.stdout + verify.stderr)
})
