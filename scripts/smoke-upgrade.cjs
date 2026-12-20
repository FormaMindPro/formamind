#!/usr/bin/env node
'use strict'
// Smoke test for upgrading from the latest published npm release to the current checkout.
// Installs `formamind@latest` into a temporary directory, applies the local `bin/forma.cjs init --yes`
// over it, and verifies install integrity, DSH adapter parity, and engine sync.
// ASCII only (prohibition 19). No project traces (prohibition 16).

const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const ROOT = path.resolve(__dirname, '..')
const FORMA = path.join(ROOT, 'bin', 'forma.cjs')
const ENGINES = 'claude,dsh,gemini,zcode'
const TMP_BASE = process.env.FORMA_TEST_TMP || os.tmpdir()

function run(cmd, args, opts = {}) {
  const res = spawnSync(cmd, args, {
    stdio: 'inherit',
    encoding: 'utf8',
    shell: process.platform === 'win32' && cmd === 'npx',
    ...opts,
  })
  if (res.error) throw res.error
  if (res.status !== 0) {
    throw new Error(`${cmd} ${args.join(' ')} exited with code ${res.status}`)
  }
}

function main() {
  fs.mkdirSync(TMP_BASE, { recursive: true })
  const dir = fs.mkdtempSync(path.join(TMP_BASE, 'forma-smoke-upgrade-'))
  try {
    console.log(`[smoke-upgrade] 1/5 install latest published formamind into ${dir}`)
    run('npx', ['--yes', 'formamind@latest', 'init', '--dir', dir, '--engines', ENGINES, '--board', 'skip', '--yes'])

    console.log('[smoke-upgrade] 2/5 upgrade using local checkout bin/forma.cjs')
    run(process.execPath, [FORMA, 'init', '--dir', dir, '--engines', ENGINES, '--board', 'skip', '--yes'])

    console.log('[smoke-upgrade] 3/5 verify .dsh/tests/test-dsh-adapter.cjs')
    run(process.execPath, [path.join(dir, '.dsh', 'tests', 'test-dsh-adapter.cjs')], { cwd: dir })

    console.log('[smoke-upgrade] 4/5 verify .claude/scripts/sync-engines.cjs --check')
    run(process.execPath, [path.join(dir, '.claude', 'scripts', 'sync-engines.cjs'), '--check'], { cwd: dir })

    console.log('[smoke-upgrade] 5/5 verify .forma/verify/verify-install.cjs')
    run(process.execPath, [path.join(dir, '.forma', 'verify', 'verify-install.cjs')], { cwd: dir })

    console.log('[smoke-upgrade] PASS')
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

main()
