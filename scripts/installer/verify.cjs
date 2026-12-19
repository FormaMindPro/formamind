'use strict'
// Install manifest expectations, manifest writing, downgrade guard, version line,
// dashboard launch/reporting, and install integrity verification.

const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const verifyInstall = require('../../skills/forma/core/verify/verify-install.cjs')
const { PKG, VERSION, LINE, ADAPTERS, parseRelease, compareRelease } = require('./args.cjs')
const { CLAUDE_HOOKS } = require('./adapters.cjs')

const DASHBOARD_START = 'node .forma/dashboard/ensure-running.js'

function claudeExpect() {
  const hooks = []
  for (const [event, groups] of Object.entries(CLAUDE_HOOKS)) {
    for (const g of groups) {
      for (const h of g.hooks) {
        const [name, timeout] = Array.isArray(h) ? h : [h]
        hooks.push({ event, matcher: g.matcher || '', name, ...(timeout ? { timeout } : {}) })
      }
    }
  }
  return { hooks }
}

function geminiExpect() {
  const hooksFile = path.join(ADAPTERS, 'gemini', 'hooks.json')
  return { hooks: fs.existsSync(hooksFile) }
}

function zcodeExpect() {
  return {
    files: [
      '.zcode/forma-adapter.cjs',
      '.zcode/config.json',
      '.zcode/rules/zcode-8.md',
      '.zcode/hooks/guard-destructive.cjs',
      '.zcode/hooks/unlock-delete.cjs',
      '.zcode/scripts/gen-roles.cjs',
      '.zcode/scripts/go-cost.cjs',
      '.zcode/scripts/hooks-trust.cjs',
      '.zcode/tests/test-go-cost.cjs',
      '.zcode/tests/test-zcode-adapter.cjs',
      '.zcode/verify-profile.cjs',
      '.zcode/plugins/marketplace.json',
      '.zcode/plugins/forma-hooks/.zcode-plugin/plugin.json',
      '.zcode/plugins/forma-hooks/hooks/hooks.json',
      '.zcode/plugins/forma-hooks/hooks/names-context.cjs',
      '.zcode/plugins/forma-dashboard/.zcode-plugin/plugin.json',
      '.zcode/plugins/forma-dashboard/server.mjs',
      '.zcode/plugins/forma-dashboard/app.html',
      '.zcode/plugins/forma-dashboard/hooks/hooks.json',
      '.zcode/plugins/forma-dashboard/sync-hook.mjs',
    ],
    mirrorFrom: '.claude/agents',
  }
}

function qoderExpect() {
  return {
    files: [
      '.qoder/forma-adapter.cjs',
      '.qoder/verify-profile.cjs',
      '.qoder/engine/qoder-8.md',
      '.qoder/engine/hooks/guard-destructive.cjs',
      '.qoder/engine/hooks/guard-cards.cjs',
      '.qoder/engine/hooks/unlock-delete.cjs',
      '.qoder/engine/hooks/names-context.cjs',
      '.qoder/engine/scripts/gen-roles.cjs',
      '.qoder/engine/agents/intent.md',
      '.qoder/engine/agents/on-demand/intent-session-start.md',
      '.qoder/skills/human-register/SKILL.md',
      '.qoder/tests/test-qoder-adapter.cjs',
      '.qoder/tests/test-qoder-skills.cjs',
      '.qoder/tests/test-qoder-spend.cjs',
      '.qoder/settings.json',
    ],
    mirrorFrom: '.claude/agents',
    hooks: [
      { event: 'PreToolUse', matcher: 'Bash', name: 'guard-destructive.cjs' },
      { event: 'PreToolUse', matcher: 'Write|Edit', name: 'guard-cards.cjs' },
      { event: 'UserPromptSubmit', matcher: '', name: 'unlock-delete.cjs' },
      { event: 'UserPromptSubmit', matcher: '', name: 'names-context.cjs' },
    ],
  }
}

function dshExpect() {
  return {
    files: [
      '.dsh/forma-adapter.cjs',
      '.dsh/rules/dsh-8.md',
      '.dsh/scripts/gen-roles.cjs',
      '.dsh/scripts/lint-agent-keys.cjs',
      '.dsh/scripts/spend.cjs',
      '.dsh/tests/test-dsh-adapter.cjs',
      '.dsh/verify-profile.cjs',
      '.dsh/agents/intent.md',
      '.dsh/agents/on-demand/intent-session-start.md',
      '.dsh/skills/.gitkeep',
      '.dsh/skills/human-register/SKILL.md',
      '.dsh/plugins/forma-dashboard/package.json',
      '.dsh/plugins/forma-dashboard/index.js',
      '.dsh/plugins/forma-dashboard/client.js',
      '.dsh/plugins/forma-dashboard/server.mjs',
      '.dsh/plugins/forma-dashboard/cordis.patch.yml',
    ],
  }
}

function opencodeExpect() {
  return {
    files: [
      '.opencode/forma-adapter.cjs',
      '.opencode/rules/opencode-8.md',
      '.opencode/plugins/forma-hooks.mjs',
      '.opencode/scripts/spend.cjs',
      '.opencode/tests/test-opencode-adapter.cjs',
      '.opencode/verify-profile.cjs',
      '.opencode/agents/intent.md',
    ],
  }
}

function manifestRow(id) {
  if (id === 'claude') return { id, profile: '.claude/verify-profile.cjs', expect: claudeExpect() }
  if (id === 'gemini') return { id, profile: '.agents/verify-profile.cjs', expect: geminiExpect() }
  if (id === 'zcode') return { id, profile: '.zcode/verify-profile.cjs', expect: zcodeExpect() }
  if (id === 'qoder') return { id, profile: '.qoder/verify-profile.cjs', expect: qoderExpect() }
  if (id === 'dsh') return { id, profile: '.dsh/verify-profile.cjs', expect: dshExpect() }
  if (id === 'opencode') return { id, profile: '.opencode/verify-profile.cjs', expect: opencodeExpect() }
  return { id, note: 'not verified: no profile yet' }
}

function writeManifest(root, { engines, lang, template, projectCreated, owned }) {
  let previous = null
  try { previous = verifyInstall.readManifest(root) } catch { /* recreated */ }
  const rows = engines.map((id) => manifestRow(id))
  for (const [id, adapter] of [
    ['gemini', '.agents/forma-adapter.cjs'],
    ['zcode', '.zcode/forma-adapter.cjs'],
    ['dsh', '.dsh/forma-adapter.cjs'],
    ['qoder', '.qoder/forma-adapter.cjs'],
    ['opencode', '.opencode/forma-adapter.cjs'],
  ]) {
    if (rows.some((r) => r.id === id)) continue
    if (fs.existsSync(path.join(root, adapter))) rows.push(manifestRow(id))
  }
  const manifest = verifyInstall.buildManifest(root, {
    owned,
    projectCreated,
    previous,
    engines: rows,
    lang,
    version: VERSION,
    line: LINE,
    template,
  })
  const f = path.join(root, verifyInstall.MANIFEST)
  fs.mkdirSync(path.dirname(f), { recursive: true })
  fs.writeFileSync(f, JSON.stringify(manifest, null, 2) + '\n')
}

function downgradeReason(root) {
  const self = parseRelease(VERSION, LINE)
  const label = (r) => `${r.text} (line ${r.line})`
  let manifest = null
  try { manifest = verifyInstall.readManifest(root) } catch { /* broken manifest does not block */ }
  if (manifest && manifest.version) {
    const have = parseRelease(manifest.version, manifest.line)
    if (compareRelease(self, have) < 0) return `the project has Forma ${label(have)} installed, this installer is ${label(self)} \u2014 older`
  }
  const cloneDir = path.join(root, '.forma', 'protocol')
  let clone = null
  try { clone = JSON.parse(fs.readFileSync(path.join(cloneDir, 'package.json'), 'utf8')) } catch { /* no clone */ }
  if (clone && path.resolve(cloneDir) !== PKG) {
    const have = parseRelease(clone.version, clone.line)
    if (compareRelease(self, have) < 0) return `the protocol clone .forma/protocol is ${label(have)}, this installer is ${label(self)} \u2014 older. Run the installer from the clone: node .forma/protocol/bin/forma.cjs init \u2026`
  }
  return null
}

function versionLine(before, now) {
  if (!before) return `${verifyInstall.colorMark(true)} Forma ${now} installed.`
  if (before === now) return `${verifyInstall.colorMark(true)} Forma ${now} \u2014 already this version, files refreshed.`
  return `${verifyInstall.colorMark(true)} Forma updated: ${before} \u2192 ${now}.`
}

function installedVersion(root) {
  try { return verifyInstall.readManifest(root).version || null } catch { return null }
}

function dashboardUrl(root) {
  try { return JSON.parse(fs.readFileSync(path.join(root, '.forma', 'dashboard', '.cache', 'server.json'), 'utf8')).url || null } catch { return null }
}

function startDashboard(root) {
  const script = path.join(root, '.forma', 'dashboard', 'ensure-running.js')
  if (!fs.existsSync(script)) return null
  spawnSync(process.execPath, [script], { cwd: root, stdio: 'ignore', timeout: 30000 })
  for (let i = 0; i < 300; i++) {
    const url = dashboardUrl(root)
    if (url) return url
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100)
  }
  return null
}

function printDashboard(root, o) {
  const start = o.dashboard || (!o['no-dashboard'] && process.stdout.isTTY === true)
  if (start) {
    const url = startDashboard(root)
    if (url) { console.log(`Dashboard: ${url}  (running in the background; it also starts with every Claude Code session)`); return }
    console.log(`Dashboard did not start in time \u2014 start it by hand: ${DASHBOARD_START}`)
    return
  }
  const known = dashboardUrl(root)
  console.log(`Dashboard: ${DASHBOARD_START}  (starts it in the background${known ? `; last address: ${known}` : '; the link is then in .forma/dashboard/.cache/server.json, usually http://localhost:5050/'})`)
}

function printVerify(root) {
  process.env.FORMA_SUPPRESS_SETUP_CARD = '1'
  let ok
  try {
    const res = verifyInstall.verify(root)
    console.log('Install integrity (node .forma/verify/verify-install.cjs): ' + verifyInstall.format(res))
    ok = res.ok
  } finally {
    delete process.env.FORMA_SUPPRESS_SETUP_CARD
  }
  return ok
}

function printReport({ report, boardLines }, stats) {
  console.log('\nSummary:')
  for (const l of report) console.log('  ' + l)
  console.log(`  files written ${stats.written}, kept ${stats.kept}`)
  console.log('Kanban Markdown:')
  for (const l of boardLines) console.log('  ' + l)
}

module.exports = {
  DASHBOARD_START,
  claudeExpect,
  geminiExpect,
  zcodeExpect,
  qoderExpect,
  dshExpect,
  manifestRow,
  writeManifest,
  downgradeReason,
  versionLine,
  installedVersion,
  dashboardUrl,
  startDashboard,
  printDashboard,
  printVerify,
  printReport,
}
