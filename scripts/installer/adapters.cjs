'use strict'
// Engine adapters installation, hook merging (including managed forma-* key updates
// in mergeGeminiHooks), role mirror rebuilds, extension sync, and Kanban extension setup.

const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const verifyInstall = require('../../skills/forma/core/verify/verify-install.cjs')
const extensions = require('../../skills/forma/core/extensions/extensions.cjs')
const { writeProbes } = require('../../skills/forma/core/dashboard/lib/capability-probe.cjs')
const { findBash } = require('../../skills/forma/adapters/claude/verify-profile.cjs')
const { VERSION, SKILL, CORE, ADAPTERS, EXT_ID, EDITOR_CLIS } = require('./args.cjs')
const { applyCompact } = require('./tui.cjs')
const { pluginDowngradeReason, installAntigravityPlugin, shouldAutoInstallGlobalPlugin } = require('./plugins.cjs')

const CLAUDE_HOOKS = {
  PreToolUse: [
    { hooks: ['forma-hook.cjs PreToolUse'] },
  ],
  UserPromptSubmit: [{ hooks: ['forma-hook.cjs UserPromptSubmit'] }],
  SessionStart: [
    { matcher: 'startup', hooks: [['forma-hook.cjs SessionStart --matcher startup', 30]] },
    { matcher: 'resume|clear|compact', hooks: ['forma-hook.cjs SessionStart --matcher resume'] },
  ],
  Stop: [{ hooks: ['forma-hook.cjs Stop'] }],
  PostToolUse: [{ matcher: 'Write|Edit', hooks: ['forma-hook.cjs PostToolUse'] }],
}

const QODER_HOOKS = {
  PreToolUse: [{ matcher: 'Bash', hooks: ['guard-destructive.cjs'] }, { matcher: 'Write|Edit', hooks: ['guard-cards.cjs'] }],
  UserPromptSubmit: [{ hooks: ['unlock-delete.cjs', 'names-context.cjs'] }],
}

const NO_BASH = process.platform === 'win32'
  ? 'no working bash found: Claude Code hooks (delete guard, card check, session start) will not run. Install Git for Windows (https://git-scm.com/download/win) and rerun'
  : 'no working bash found: Claude Code hooks (delete guard, card check, session start) will not run. Install bash and rerun'

function mergeClaudeSettings(root, compact) {
  const file = path.join(root, '.claude', 'settings.json')
  let s = {}
  if (fs.existsSync(file)) {
    try { s = JSON.parse(fs.readFileSync(file, 'utf8')) } catch { throw new Error('.claude/settings.json is not valid JSON \u2014 fix it by hand and rerun') }
  }
  s.env = s.env || {}
  const compactLine = applyCompact(s.env, compact)
  if (!Object.keys(s.env).length) delete s.env
  s.hooks = s.hooks || {}
  for (const [event, groups] of Object.entries(CLAUDE_HOOKS)) {
    s.hooks[event] = s.hooks[event] || []
    for (const g of groups) {
      let group = s.hooks[event].find((x) => (x.matcher || '') === (g.matcher || ''))
      if (!group) { group = g.matcher ? { matcher: g.matcher, hooks: [] } : { hooks: [] }; s.hooks[event].push(group) }
      group.hooks = group.hooks || []
      for (const h of g.hooks) {
        const [name, timeout] = Array.isArray(h) ? h : [h]
        const baseName = String(name).split(/\s+/)[0]
        const command = baseName.endsWith('.cjs') ? `node .claude/hooks/${name}` : `bash .claude/hooks/${name}`
        if (baseName.endsWith('.cjs')) {
          const legacy = `bash .claude/hooks/${baseName.replace(/\.cjs$/, '.sh')}`
          group.hooks = group.hooks.filter((x) => x.command !== legacy)
        }
        if (group.hooks.some((x) => x.command === command)) continue
        const entry = { type: 'command', command }
        if (timeout) entry.timeout = timeout
        group.hooks.push(entry)
      }
    }
  }
  const ensureHook = (event, command) => {
    s.hooks[event] = s.hooks[event] || []
    if (s.hooks[event].some((g) => (g.hooks || []).some((x) => x.command === command))) return
    s.hooks[event].push({ hooks: [{ type: 'command', command }] })
  }
  ensureHook('SubagentStop', 'node .claude/scripts/ledger-recorder.cjs')
  ensureHook('SessionEnd', 'node .claude/scripts/card-session-spend.cjs --auto')
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(s, null, 2) + '\n')
  return compactLine
}

function installClaude(root, protectedPaths, compact, state) {
  const A = path.join(ADAPTERS, 'claude')
  const C = path.join(root, '.claude')
  const skip = (d) => protectedPaths.has(path.resolve(d))
  state.copyFile(path.join(A, 'forma-adapter.cjs'), path.join(C, 'forma-adapter.cjs'))
  state.copyFile(path.join(A, 'verify-profile.cjs'), path.join(C, 'verify-profile.cjs'))
  state.copyFile(path.join(A, 'permission-levels.json'), path.join(C, 'permission-levels.json'))
  state.copyTree(path.join(A, 'rules'), path.join(C, 'rules'))
  state.copyTree(path.join(A, 'agents'), path.join(C, 'agents'))
  state.copyTree(path.join(A, 'hooks'), path.join(C, 'hooks'))
  for (const f of fs.readdirSync(path.join(C, 'hooks'))) {
    if (f.endsWith('.sh')) try { fs.chmodSync(path.join(C, 'hooks', f), 0o755) } catch { /* Windows filesystems */ }
  }
  state.copyTree(path.join(A, 'scripts'), path.join(C, 'scripts'), { skip })
  state.copyTree(path.join(A, 'skills'), path.join(C, 'skills'), { skip })
  state.copyTree(path.join(CORE, 'skills'), path.join(C, 'skills'), { skip })
  state.copyTree(path.join(A, 'dashboard'), path.join(root, '.forma', 'dashboard'))
  const compactLine = mergeClaudeSettings(root, compact)
  const rootClaude = path.join(root, 'CLAUDE.md')
  const warn = fs.existsSync(rootClaude)
    ? 'CLAUDE.md found in the root \u2014 it shadows reading AGENTS.md; move anything unique into .claude/rules/claude-8.md and delete it'
    : null
  return { warn, compactLine }
}

function installCodex(root, protectedPaths, state) {
  const A = path.join(ADAPTERS, 'codex')
  const skip = (d) => protectedPaths.has(path.resolve(d))
  const cfg = path.join(root, '.codex', 'config.toml')
  const hadCfg = fs.existsSync(cfg)
  state.copyTree(path.join(A, '.codex'), path.join(root, '.codex'), { skip: (d) => skip(d) || (hadCfg && path.resolve(d) === path.resolve(cfg)) })
  state.copyTree(path.join(A, '.agents', 'skills'), path.join(root, '.agents', 'skills'), { skip })
  const coreGrillPage = path.join(CORE, 'skills', 'forma-grill-with-ui', 'page.html')
  if (fs.existsSync(coreGrillPage)) {
    const codexGrillPage = path.join(root, '.agents', 'skills', 'forma-grill-with-ui', 'page.html')
    if (!skip(codexGrillPage)) state.copyFile(coreGrillPage, codexGrillPage)
  }
  const out = ['Codex (beta): .codex/ (roles, agents, hooks, tests, \u00a78) and .agents/skills \u2014 installed' + (hadCfg ? '; project config.toml kept' : '')]
  const sync = path.join(root, '.codex', 'scripts', 'sync-codex.cjs')
  if (!fs.existsSync(path.join(root, '.claude', 'agents'))) {
    out.push('  ! .claude/agents not found \u2014 install Claude Code (--engines claude,codex), then: node .codex/scripts/sync-codex.cjs --apply --plugin <skills/forma>')
  } else {
    const r = spawnSync(process.execPath, [sync, '--apply', '--root', root, '--plugin', SKILL], { encoding: 'utf8' })
    out.push(r.status === 0 ? '  sync-codex --apply: roles and skills mirror built' : '  ! sync-codex --apply exited with code ' + r.status + ': ' + ((r.stdout || '') + (r.stderr || '')).trim().split(/\r?\n/).slice(-3).join(' | '))
  }
  return out
}

// Merge canonical Gemini hooks.json into .agents/hooks.json:
// - Managed keys present in source (e.g. forma-*) are updated/migrated to canonical spec.
// - Stale managed forma-* keys absent from source are removed.
// - User-defined custom keys (not starting with "forma-") are preserved untouched.
function mergeGeminiHooks(root, src, state) {
  const dst = path.join(root, '.agents', 'hooks.json')
  if (!fs.existsSync(src)) return { changed: false, added: [], updated: [], removed: [], kept: [] }
  if (!fs.existsSync(dst)) {
    if (state && typeof state.copyFile === 'function') {
      state.copyFile(src, dst, { overwrite: false })
    } else {
      fs.mkdirSync(path.dirname(dst), { recursive: true })
      fs.copyFileSync(src, dst)
    }
    let added = []
    try { added = Object.keys(JSON.parse(fs.readFileSync(src, 'utf8'))) } catch { /* ignore */ }
    return { changed: true, added, updated: [], removed: [], kept: [] }
  }
  let s = null
  let d = null
  try { s = JSON.parse(fs.readFileSync(src, 'utf8')) } catch { return { changed: false, added: [], updated: [], removed: [], kept: [] } }
  try { d = JSON.parse(fs.readFileSync(dst, 'utf8')) } catch { return { changed: false, added: [], updated: [], removed: [], kept: [] } }
  if (!s || typeof s !== 'object' || Array.isArray(s)) return { changed: false, added: [], updated: [], removed: [], kept: [] }
  if (!d || typeof d !== 'object' || Array.isArray(d)) return { changed: false, added: [], updated: [], removed: [], kept: [] }

  const next = {}
  const added = []
  const updated = []
  const removed = []
  const kept = []
  let changed = false

  for (const [hookId, spec] of Object.entries(s)) {
    next[hookId] = spec
    if (!Object.prototype.hasOwnProperty.call(d, hookId)) {
      added.push(hookId)
      changed = true
    } else if (JSON.stringify(d[hookId]) !== JSON.stringify(spec)) {
      updated.push(hookId)
      changed = true
    }
  }
  for (const [hookId, spec] of Object.entries(d)) {
    if (Object.prototype.hasOwnProperty.call(s, hookId)) continue
    if (hookId.startsWith('forma-')) {
      removed.push(hookId)
      changed = true
      continue
    }
    next[hookId] = spec
    kept.push(hookId)
  }
  if (changed) {
    fs.mkdirSync(path.dirname(dst), { recursive: true })
    fs.writeFileSync(dst, JSON.stringify(next, null, 2) + '\n', 'utf8')
  }
  return { changed, added, updated, removed, kept }
}

function installGemini(root, state) {
  const A = path.join(ADAPTERS, 'gemini')
  const P = path.join(root, '.agents', 'plugins', 'forma')
  state.copyTree(path.join(A, 'rules'), path.join(root, '.agents', 'rules'))
  state.copyFile(path.join(A, 'forma-adapter.cjs'), path.join(root, '.agents', 'forma-adapter.cjs'))
  state.copyFile(path.join(A, 'verify-profile.cjs'), path.join(root, '.agents', 'verify-profile.cjs'))
  state.copyTree(path.join(A, 'tests'), path.join(root, '.agents', 'tests'))
  if (fs.existsSync(path.join(A, 'scripts'))) state.copyTree(path.join(A, 'scripts'), path.join(root, '.agents', 'scripts'))
  if (fs.existsSync(path.join(A, 'hooks'))) state.copyTree(path.join(A, 'hooks'), path.join(root, '.agents', 'hooks'))
  if (fs.existsSync(path.join(A, 'hooks.json'))) mergeGeminiHooks(root, path.join(A, 'hooks.json'), state)
  state.copyFile(path.join(A, 'plugin.json'), path.join(P, 'plugin.json'))
  state.copyTree(path.join(A, 'agents'), path.join(P, 'agents'))
  state.copyFile(path.join(A, 'mcp_config.json'), path.join(P, 'mcp_config.json'), { overwrite: false })
  if (fs.existsSync(path.join(A, 'mcp_config.json'))) {
    state.copyFile(path.join(A, 'mcp_config.json'), path.join(root, '.agents', 'mcp_config.json'), { overwrite: false })
  }
  fs.mkdirSync(path.join(root, '.agents', '.ledger'), { recursive: true })
  const ledgerCalls = path.join(root, '.agents', '.ledger', 'calls.jsonl')
  if (!fs.existsSync(ledgerCalls)) fs.writeFileSync(ledgerCalls, '', 'utf8')
  const globalDashDir = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'forma-dashboard')
  let dashNote
  if (shouldAutoInstallGlobalPlugin(root)) {
    const res = installAntigravityPlugin(globalDashDir, { silent: true })
    dashNote = res.msg
  } else {
    dashNote = 'global Antigravity UI plugin (~/.gemini/config/plugins/forma-dashboard) skipped in temp/test root (use: npx formamind antigravity-plugin)'
  }
  return [
    'Gemini (Antigravity): .agents/rules, .agents/tests, .agents/plugins/forma (roles, plugin.json) \u2014 installed',
    `  ui: ${dashNote}`,
  ]
}

function ensureZcodeModelSnapshot(root) {
  const snap = path.join(root, 'project', 'config', 'model-snapshot.txt')
  if (fs.existsSync(snap)) return
  let adapter = null
  try { adapter = require(path.join(root, '.zcode', 'forma-adapter.cjs')) } catch { return }
  const declared = adapter && adapter.nodeModels
  if (!declared || typeof declared !== 'object') return
  const addresses = []
  for (const key of ['Intent', 'Spec', 'Kit', 'Run', 'Core']) {
    const row = declared[key] || declared[key.toLowerCase()]
    const model = row && typeof row.model === 'string' ? row.model.trim() : ''
    if (model && !addresses.includes(model)) addresses.push(model)
  }
  if (!addresses.length) return
  fs.mkdirSync(path.dirname(snap), { recursive: true })
  const lines = ['<models count="' + addresses.length + '">']
  for (const address of addresses) lines.push(address + ' \u2014 declared by the zone adapter at install')
  fs.writeFileSync(snap, lines.join('\n') + '\n')
}

function rebuildZcodeRoles(root, why) {
  ensureZcodeModelSnapshot(root)
  const r = spawnSync(process.execPath, [path.join(root, '.zcode', 'scripts', 'gen-roles.cjs')], { encoding: 'utf8' })
  return r.status === 0
    ? '  gen-roles: role mirror rebuilt from .claude/agents' + (why ? ` \u2014 ${why}` : '')
    : '  ! gen-roles exited with code ' + r.status + ': ' + ((r.stdout || '') + (r.stderr || '')).trim().split(/\r?\n/).slice(-3).join(' | ')
}

function installZCode(root, state) {
  const A = path.join(ADAPTERS, 'zcode')
  const Z = path.join(root, '.zcode')
  state.copyFile(path.join(A, 'forma-adapter.cjs'), path.join(Z, 'forma-adapter.cjs'))
  state.copyFile(path.join(A, 'verify-profile.cjs'), path.join(Z, 'verify-profile.cjs'))
  state.copyFile(path.join(A, 'config.json'), path.join(Z, 'config.json'))
  state.copyTree(path.join(A, 'rules'), path.join(Z, 'rules'))
  state.copyTree(path.join(A, 'tests'), path.join(Z, 'tests'))
  state.copyTree(path.join(A, 'scripts'), path.join(Z, 'scripts'))
  state.copyTree(path.join(A, 'agents'), path.join(Z, 'agents'))
  const pluginsSrc = path.join(A, 'plugins')
  const pluginsDst = path.join(Z, 'plugins')
  state.copyTree(pluginsSrc, pluginsDst, { skip: (d) => path.basename(d) === 'forma-dashboard' && path.dirname(d) === pluginsDst })
  const zDashSrc = path.join(pluginsSrc, 'forma-dashboard')
  const zDashDst = path.join(pluginsDst, 'forma-dashboard')
  const zDashPkg = path.join(zDashDst, '.zcode-plugin', 'plugin.json')
  const zDashNote = pluginDowngradeReason(zDashPkg, path.join(zDashSrc, '.zcode-plugin', 'plugin.json'))
  if (zDashNote) {
    state.keepExistingTree(zDashDst)
  } else {
    state.copyTree(zDashSrc, zDashDst, { skip: (d) => path.basename(d) === 'config.json' && path.dirname(d) === zDashDst })
    try {
      const pj = JSON.parse(fs.readFileSync(zDashPkg, 'utf8'))
      pj.formaProtocolVersion = VERSION
      fs.writeFileSync(zDashPkg, JSON.stringify(pj, null, 2) + '\n', 'utf8')
    } catch { /* keep custom zcode plugin manifest */ }
    const zDashCfg = path.join(zDashDst, 'config.json')
    if (fs.existsSync(zDashCfg)) state.keptFiles.add(zDashCfg)
  }
  state.copyTree(path.join(A, 'hooks'), path.join(Z, 'hooks'))
  const out = ['ZCode: .zcode/rules, .zcode/tests, .zcode/scripts, .zcode/agents, .zcode/hooks, .zcode/plugins (forma-hooks, forma-dashboard) \u2014 installed (skills are read from the core .forma/skills)']
  if (zDashNote) out.push(`  plugins/forma-dashboard kept (${zDashNote})`)
  if (fs.existsSync(path.join(root, '.claude', 'agents'))) out.push(rebuildZcodeRoles(root))
  else out.push('  ! .claude/agents not found \u2014 roles ship as installed; install Claude Code, then run: node .zcode/scripts/gen-roles.cjs')
  return out
}

function mergeQoderSettings(root) {
  const file = path.join(root, '.qoder', 'settings.json')
  let s = {}
  if (fs.existsSync(file)) {
    try { s = JSON.parse(fs.readFileSync(file, 'utf8')) } catch { throw new Error('.qoder/settings.json is not valid JSON \u2014 fix it by hand and rerun') }
  }
  s.hooks = s.hooks || {}
  for (const [event, groups] of Object.entries(QODER_HOOKS)) {
    s.hooks[event] = s.hooks[event] || []
    for (const g of groups) {
      let group = s.hooks[event].find((x) => (x.matcher || '') === (g.matcher || ''))
      if (!group) { group = g.matcher ? { matcher: g.matcher, hooks: [] } : { hooks: [] }; s.hooks[event].push(group) }
      group.hooks = group.hooks || []
      for (const name of g.hooks) {
        const command = `node .qoder/engine/hooks/${name}`
        if (!group.hooks.some((x) => x.command === command)) group.hooks.push({ type: 'command', command })
      }
    }
  }
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(s, null, 2) + '\n')
  return 'settings.json: hooks wired (PreToolUse Bash, PreToolUse Write|Edit, UserPromptSubmit)'
}

function rebuildQoderRoles(root, why) {
  const r = spawnSync(process.execPath, [path.join(root, '.qoder', 'engine', 'scripts', 'gen-roles.cjs')], { encoding: 'utf8' })
  return r.status === 0
    ? '  gen-roles: role catalog rebuilt from .claude/agents' + (why ? ` \u2014 ${why}` : '')
    : '  ! gen-roles exited with code ' + r.status + ': ' + ((r.stdout || '') + (r.stderr || '')).trim().split(/\r?\n/).slice(-3).join(' | ')
}

function installQoder(root, state) {
  const A = path.join(ADAPTERS, 'qoder')
  const Q = path.join(root, '.qoder')
  state.copyFile(path.join(A, 'forma-adapter.cjs'), path.join(Q, 'forma-adapter.cjs'))
  state.copyFile(path.join(A, 'verify-profile.cjs'), path.join(Q, 'verify-profile.cjs'))
  state.copyTree(path.join(A, 'rules'), path.join(Q, 'engine'))
  state.copyTree(path.join(A, 'hooks'), path.join(Q, 'engine', 'hooks'))
  state.copyTree(path.join(A, 'scripts'), path.join(Q, 'engine', 'scripts'))
  state.copyTree(path.join(A, 'tests'), path.join(Q, 'tests'))
  state.copyTree(path.join(A, 'agents'), path.join(Q, 'engine', 'agents'))
  state.copyTree(path.join(A, 'skills'), path.join(Q, 'skills'))
  const out = ['Qoder: .qoder/forma-adapter.cjs, .qoder/engine (section 8, guards, scripts, agents), .qoder/skills, .qoder/tests \u2014 installed', '  ' + mergeQoderSettings(root)]
  if (fs.existsSync(path.join(root, '.claude', 'agents'))) out.push(rebuildQoderRoles(root))
  else out.push('  ! .claude/agents not found \u2014 the shipped role catalog is kept; install Claude Code, then run: node .qoder/engine/scripts/gen-roles.cjs')
  return out
}

function rebuildDshRoles(root, why) {
  const fromClaude = fs.existsSync(path.join(root, '.claude', 'agents'))
  const args = [path.join(root, '.dsh', 'scripts', 'gen-roles.cjs')]
  if (fromClaude) args.push('--from-claude')
  const r = spawnSync(process.execPath, args, { encoding: 'utf8' })
  return r.status === 0
    ? '  gen-roles: role catalog synced' + (fromClaude ? ' from .claude/agents' : ' with the zone adapter') + (why ? ` \u2014 ${why}` : '')
    : '  ! gen-roles exited with code ' + r.status + ': ' + ((r.stdout || '') + (r.stderr || '')).trim().split(/\r?\n/).slice(-3).join(' | ')
}

function appendDshMcpRow(patchFile, dashDst, root) {
  if (!fs.existsSync(patchFile)) return { action: 'missing', changed: false }
  const text = fs.readFileSync(patchFile, 'utf8')
  const server = path.join(dashDst, 'server.mjs').split(path.sep).join('/')
  const rootPath = path.resolve(root).split(path.sep).join('/')
  if (text.includes('id: forma-mind-mcp')) {
    const startRe = /^([ \t]*-[ \t]*id:[ \t]*forma-mind-mcp\b.*)$/m
    const startMatch = startRe.exec(text)
    if (!startMatch) return { action: 'unchanged', changed: false }
    const startIdx = startMatch.index
    const afterStart = startIdx + startMatch[0].length
    const nextEntryRe = /^[ \t]*-[ \t]*id:/gm
    nextEntryRe.lastIndex = afterStart
    const nextMatch = nextEntryRe.exec(text)
    const endIdx = nextMatch ? nextMatch.index : text.length
    const block = text.slice(startIdx, endIdx)
    let updated = block
    updated = updated.replace(/(FORMA_WORKSPACE_ROOT:\s*).+/, `$1${rootPath}`)
    updated = updated.replace(/(^[ \t]*cwd:\s*).+$/m, `$1${rootPath}`)
    updated = updated.replace(/(^[ \t]*args:\s*\r?\n[ \t]*-\s*).+$/m, `$1${server}`)
    if (updated === block) return { action: 'unchanged', changed: false }
    const nextText = text.slice(0, startIdx) + updated + text.slice(endIdx)
    fs.writeFileSync(patchFile, nextText, 'utf8')
    return { action: 'updated', changed: true }
  }
  const row = [
    '    - id: forma-mind-mcp',
    "      name: '@deepseek-ai/dsh-mcp-client'",
    '      config:',
    '        serverName: formamind',
    '        transport: stdio',
    '        command: node',
    '        args:',
    '          - ' + server,
    '        env:',
    '          FORMA_WORKSPACE_ROOT: ' + rootPath,
    '        cwd: ' + rootPath,
    '        failOnStartupError: true',
    '',
  ].join('\n')
  fs.appendFileSync(patchFile, (text.endsWith('\n') ? '' : '\n') + row, 'utf8')
  return { action: 'appended', changed: true }
}

function installDsh(root, state) {
  const A = path.join(ADAPTERS, 'dsh')
  const D = path.join(root, '.dsh')
  state.copyFile(path.join(A, 'forma-adapter.cjs'), path.join(D, 'forma-adapter.cjs'))
  state.copyFile(path.join(A, 'verify-profile.cjs'), path.join(D, 'verify-profile.cjs'))
  state.copyTree(path.join(A, 'rules'), path.join(D, 'rules'))
  state.copyTree(path.join(A, 'scripts'), path.join(D, 'scripts'))
  state.copyTree(path.join(A, 'tests'), path.join(D, 'tests'))
  state.copyTree(path.join(A, 'agents'), path.join(D, 'agents'))
  state.copyFile(path.join(A, 'skills', '.gitkeep'), path.join(D, 'skills', '.gitkeep'))
  state.copyTree(path.join(CORE, 'skills'), path.join(D, 'skills'))
  const dashSrc = path.join(A, 'plugins', 'forma-dashboard')
  const dashDst = path.join(D, 'plugins', 'forma-dashboard')
  const dashPkg = path.join(dashDst, 'package.json')
  const dashNote = pluginDowngradeReason(dashPkg, path.join(dashSrc, 'package.json'))
  if (dashNote) {
    state.keepExistingTree(dashDst)
  } else {
    state.copyTree(dashSrc, dashDst)
    try {
      const pj = JSON.parse(fs.readFileSync(dashPkg, 'utf8'))
      pj.formaProtocolVersion = VERSION
      fs.writeFileSync(dashPkg, JSON.stringify(pj, null, 2) + '\n', 'utf8')
    } catch { /* keep custom plugin manifest */ }
    appendDshMcpRow(path.join(dashDst, 'cordis.patch.yml'), dashDst, root)
  }
  state.claimBundle(dashSrc, dashDst)
  const extras = state.bundleExtras(dashSrc, dashDst)
  const out = ['DeepSeek Harness: .dsh/rules, .dsh/scripts, .dsh/tests, .dsh/agents, .dsh/plugins/forma-dashboard (host plugin package) - installed']
  if (dashNote) out.push(`  plugins/forma-dashboard kept (${dashNote})`)
  if (extras.length) out.push(`  ! .dsh/plugins/forma-dashboard has ${extras.length} local file(s) the release does not ship - kept as they are (node_modules and local edits stay); first: ${extras.slice(0, 3).join(', ')}`)
  out.push(rebuildDshRoles(root))
  out.push('  checks: node .forma/dashboard/lib/engines.cjs check dsh; node .dsh/tests/test-dsh-adapter.cjs; node .dsh/verify-profile.cjs --check')
  out.push('  plugin: install the host plugin package into the DSH profile - plugin_manager install_bundle ' + dashDst)
  return out
}

function rebuildOpencodeRoles(root, why) {
  const r = spawnSync(process.execPath, [path.join(root, '.opencode', 'scripts', 'gen-roles.cjs')], { encoding: 'utf8' })
  return r.status === 0
    ? '  gen-roles: role mirror rebuilt from .claude/agents' + (why ? ` \u2014 ${why}` : '')
    : '  ! gen-roles exited with code ' + r.status + ': ' + ((r.stdout || '') + (r.stderr || '')).trim().split(/\r?\n/).slice(-3).join(' | ')
}

function installOpencode(root, state) {
  const A = path.join(ADAPTERS, 'opencode')
  const O = path.join(root, '.opencode')
  state.copyFile(path.join(A, 'forma-adapter.cjs'), path.join(O, 'forma-adapter.cjs'))
  state.copyFile(path.join(A, 'verify-profile.cjs'), path.join(O, 'verify-profile.cjs'))
  state.copyTree(path.join(A, 'rules'), path.join(O, 'rules'))
  state.copyTree(path.join(A, 'plugins'), path.join(O, 'plugins'))
  state.copyTree(path.join(A, 'scripts'), path.join(O, 'scripts'))
  state.copyTree(path.join(A, 'tests'), path.join(O, 'tests'))
  state.copyTree(path.join(A, 'agents'), path.join(O, 'agents'))
  fs.mkdirSync(path.join(O, '.ledger'), { recursive: true })
  const ledgerCalls = path.join(O, '.ledger', 'calls.jsonl')
  if (!fs.existsSync(ledgerCalls)) fs.writeFileSync(ledgerCalls, '', 'utf8')
  const out = [
    'OpenCode Harness: .opencode/forma-adapter.cjs, .opencode/rules, .opencode/plugins (forma-hooks.mjs), .opencode/scripts, .opencode/agents, .opencode/tests \u2014 installed (skills are read from .forma/skills)',
    '  checks: node .forma/dashboard/lib/engines.cjs check opencode; node .opencode/tests/test-opencode-adapter.cjs; node .opencode/verify-profile.cjs --check',
  ]
  if (fs.existsSync(path.join(root, '.claude', 'agents'))) out.push(rebuildOpencodeRoles(root))
  else out.push('  ! .claude/agents not found \u2014 roles ship as installed; install Claude Code, then run: node .opencode/scripts/gen-roles.cjs')
  return out
}

function cleanStaleGeminiRoles(root, gen, shippedDir) {
  let plan
  try { plan = gen.planAll(root) } catch { return 0 }
  if (!plan || !shippedDir || !fs.existsSync(shippedDir)) return 0
  const mirror = path.join(root, '.agents', 'plugins', 'forma', 'agents')
  if (!fs.existsSync(mirror)) return 0
  const expected = new Set(plan.map((e) => path.resolve(root, e.destRel)))
  const walkShipped = (dir, relBase) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name)
      const rel = relBase ? path.join(relBase, entry.name) : entry.name
      if (entry.isDirectory()) { walkShipped(abs, rel); continue }
      if (/\.md$/.test(entry.name)) expected.add(path.resolve(mirror, rel))
    }
  }
  walkShipped(shippedDir, '')
  let removed = 0
  const sweep = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name)
      if (entry.isDirectory()) { sweep(abs); continue }
      if (!/\.md$/.test(entry.name) || expected.has(path.resolve(abs))) continue
      fs.rmSync(abs, { force: true })
      removed++
    }
  }
  sweep(mirror)
  return removed
}

function rebuildGeminiRoles(root, gen, why, state) {
  const r = spawnSync(process.execPath, ['-e', 'require(process.argv[1]).applyAll(process.argv[2])', gen, root], { encoding: 'utf8' })
  if (r.status !== 0) return '  ! gemini roles exited with code ' + r.status + ': ' + ((r.stdout || '') + (r.stderr || '')).trim().split(/\r?\n/).slice(-3).join(' | ')
  let genModule = null
  try { genModule = require(gen) } catch { /* spawn reported error */ }
  const shipped = path.join(ADAPTERS, 'gemini', 'agents')
  const removed = genModule ? cleanStaleGeminiRoles(root, genModule, shipped) : 0
  const mirror = path.join(root, '.agents', 'plugins', 'forma', 'agents')
  if (state && fs.existsSync(mirror)) {
    const keep = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const abs = path.join(dir, entry.name)
        if (entry.isDirectory()) { keep(abs); continue }
        if (/\.md$/.test(entry.name)) state.keptFiles.add(abs)
      }
    }
    keep(mirror)
  }
  return '  gemini roles: mirror rebuilt from .claude/agents' + (removed ? ` (${removed} stale removed)` : '') + (why ? ` \u2014 ${why}` : '')
}

function rebuildCodexRoles(root, why) {
  const r = spawnSync(process.execPath, [path.join(root, '.codex', 'scripts', 'sync-codex.cjs'), '--apply', '--root', root, '--plugin', SKILL], { encoding: 'utf8' })
  return r.status === 0
    ? '  codex roles: mirror rebuilt from .claude/agents' + (why ? ` \u2014 ${why}` : '')
    : '  ! sync-codex exited with code ' + r.status + ': ' + ((r.stdout || '') + (r.stderr || '')).trim().split(/\r?\n/).slice(-3).join(' | ')
}

function rebuildMirrors(root, why, state) {
  const out = []
  if (fs.existsSync(path.join(root, '.dsh', 'scripts', 'gen-roles.cjs'))) out.push(rebuildDshRoles(root, why))
  if (!fs.existsSync(path.join(root, '.claude', 'agents'))) return out
  if (fs.existsSync(path.join(root, '.zcode', 'scripts', 'gen-roles.cjs'))) out.push(rebuildZcodeRoles(root, why))
  if (fs.existsSync(path.join(root, '.qoder', 'engine', 'scripts', 'gen-roles.cjs'))) out.push(rebuildQoderRoles(root, why))
  if (fs.existsSync(path.join(root, '.opencode', 'scripts', 'gen-roles.cjs'))) out.push(rebuildOpencodeRoles(root, why))
  const ggen = path.join(root, '.claude', 'scripts', 'checks', 'support', 'gen-gemini-roles.cjs')
  if (fs.existsSync(ggen) && fs.existsSync(path.join(root, '.agents', 'forma-adapter.cjs'))) out.push(rebuildGeminiRoles(root, ggen, why, state))
  if (fs.existsSync(path.join(root, '.codex', 'scripts', 'sync-codex.cjs'))) out.push(rebuildCodexRoles(root, why))
  return out
}

function syncExtensions(root, report, state) {
  extensions.forgetOwned(root, new Set([...state.owned].map((p) => path.resolve(p))))
  const r = extensions.sync(root)
  if (!r.written.length && !r.drift.length && !r.removed.length) return
  report.push(`extensions: ${r.written.length} copied from project/extensions/` + (r.drift.length ? `; ! ${r.drift.length} edited by hand, kept: ${r.drift.join(', ')}` : ''))
  for (const k of r.overrides) report.push(`  override: ${k} (project replaces the engine default)`)
}

function installEngines(root, choice, protectedPaths, report, state) {
  for (const e of choice.engines) {
    if (e === 'claude') {
      const { warn, compactLine } = installClaude(root, protectedPaths, choice.compact, state)
      report.push('Claude Code: .claude/rules, agents, hooks, scripts, skills, settings.json (hooks) \u2014 synced')
      report.push('  ' + compactLine)
      if (warn) report.push('  ! ' + warn)
      if (!findBash()) report.push('  ! ' + NO_BASH)
      syncExtensions(root, report, state)
    } else if (e === 'codex') {
      report.push(...installCodex(root, protectedPaths, state))
    } else if (e === 'gemini') {
      report.push(...installGemini(root, state))
    } else if (e === 'zcode') {
      report.push(...installZCode(root, state))
    } else if (e === 'qoder') {
      report.push(...installQoder(root, state))
    } else if (e === 'dsh') {
      report.push(...installDsh(root, state))
    } else if (e === 'opencode') {
      report.push(...installOpencode(root, state))
    }
  }
  syncExtensions(root, report, state)
  if (!choice.engines.includes('gemini')) {
    const globalDashDir = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'forma-dashboard')
    const hasGlobalDash = fs.existsSync(path.join(globalDashDir, 'plugin.json')) || fs.existsSync(path.join(globalDashDir, 'server.mjs'))
    if (hasGlobalDash) {
      if (shouldAutoInstallGlobalPlugin(root)) {
        const res = installAntigravityPlugin(globalDashDir, { silent: true })
        report.push(`Antigravity UI plugin (already present): ${res.msg}`)
      } else {
        report.push('Antigravity UI plugin (already present): skipped in temp/test root (use: npx formamind antigravity-plugin)')
      }
    }
  }
  const probes = writeProbes(root)
  report.push(probes.length
    ? `capability probes: ${probes.length} zone(s) written (${probes.map((p) => p.zone).join(', ')})`
    : 'capability probes: no adapter zone installed \u2014 nothing to probe')
}

function runCli(cli, args) {
  const extra = process.env.FORMA_EXTENSIONS_DIR ? ['--extensions-dir', process.env.FORMA_EXTENSIONS_DIR] : []
  const win = process.platform === 'win32'
  const all = [...extra, ...args]
  return win
    ? spawnSync([cli, ...all.map((a) => (/\s/.test(a) ? `"${a}"` : a))].join(' '), { encoding: 'utf8', shell: true, timeout: 180000 })
    : spawnSync(cli, all, { encoding: 'utf8', timeout: 180000 })
}

function board(mode) {
  const lines = []
  if (mode === 'skip') return [`skipped (--board skip); install it yourself: code --install-extension ${EXT_ID}`]
  let found = 0
  for (const cli of EDITOR_CLIS) {
    const list = runCli(cli, ['--list-extensions'])
    if (list.error || list.status !== 0) continue
    found++
    if (list.stdout.toLowerCase().split(/\r?\n/).includes(EXT_ID.toLowerCase())) { lines.push(`${cli}: ${verifyInstall.colorMark(true)} ok`); continue }
    const inst = runCli(cli, ['--install-extension', EXT_ID])
    const again = runCli(cli, ['--list-extensions'])
    if (inst.status === 0 && again.stdout.toLowerCase().includes(EXT_ID.toLowerCase())) lines.push(`${cli}: ${verifyInstall.colorMark(true)} installed`)
    else lines.push(`${cli}: ${verifyInstall.colorMark(false)} failed \u2014 run manually: ${cli} --install-extension ${EXT_ID}`)
  }
  if (!found) lines.push(`No editor CLI found (${EDITOR_CLIS.join(', ')}). Install the extension yourself: code --install-extension ${EXT_ID} (or from the extensions marketplace: Kanban Markdown, LachyFS)`)
  return lines
}

module.exports = {
  CLAUDE_HOOKS,
  QODER_HOOKS,
  NO_BASH,
  mergeClaudeSettings,
  mergeGeminiHooks,
  mergeQoderSettings,
  appendDshMcpRow,
  installClaude,
  installGemini,
  installZCode,
  installQoder,
  installDsh,
  installOpencode,
  installCodex,
  rebuildMirrors,
  syncExtensions,
  installEngines,
  runCli,
  board,
}
