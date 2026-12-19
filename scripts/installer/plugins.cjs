'use strict'
// Global UI plugin installation and downgrade protection helpers.

const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { VERSION, LINE, ADAPTERS, parseRelease, compareRelease } = require('./args.cjs')

function readJsonSafe(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')) } catch { return null }
}

function pluginDowngradeReason(destPkgPath, srcPkgPath) {
  if (!fs.existsSync(destPkgPath) || process.env.FORMA_ALLOW_PLUGIN_DOWNGRADE === '1') return null
  const cur = readJsonSafe(destPkgPath)
  if (!cur || typeof cur !== 'object') return null
  if (cur.devLock === true) {
    return `devLock=true, installed v${cur.formaProtocolVersion || cur.version || 'dev'}; set FORMA_ALLOW_PLUGIN_DOWNGRADE=1 to overwrite`
  }
  const curProto = cur.formaProtocolVersion
  if (curProto && compareRelease(parseRelease(VERSION, LINE), parseRelease(curProto, LINE)) < 0) {
    return `installed protocol v${curProto} > v${VERSION}`
  }
  const src = srcPkgPath ? readJsonSafe(srcPkgPath) : null
  const curPluginVer = cur.version
  const srcPluginVer = src && src.version
  if (curPluginVer && srcPluginVer && compareRelease(parseRelease(srcPluginVer, 1), parseRelease(curPluginVer, 1)) < 0) {
    return `installed plugin v${curPluginVer} > v${srcPluginVer}`
  }
  return null
}

function shouldAutoInstallGlobalPlugin(root) {
  if (process.env.FORMA_NO_GLOBAL_PLUGIN === '1') return false
  if (process.env.FORMA_GLOBAL_PLUGIN === '1') return true
  const norm = (p) => path.resolve(p).replace(/\\/g, '/').toLowerCase()
  const r = norm(root)
  const tmp = norm(os.tmpdir())
  if (r === tmp || r.startsWith(tmp + '/')) return false
  if (r.startsWith('r:/forma-tmp/') || r === 'r:/forma-tmp') return false
  return true
}

function installAntigravityPlugin(targetDir, { silent = false } = {}) {
  const dashSrc = path.join(ADAPTERS, 'gemini', 'plugins', 'forma-dashboard')
  if (!fs.existsSync(dashSrc)) {
    if (!silent) console.error(`Antigravity plugin source not found: ${dashSrc}`)
    return { code: 1, msg: `Antigravity plugin source not found: ${dashSrc}` }
  }
  // Never downgrade a newer or dev-locked global forma-dashboard (unless explicitly forced).
  const destPkgPath = path.join(targetDir, 'plugin.json')
  const whyKept = pluginDowngradeReason(destPkgPath, path.join(dashSrc, 'plugin.json'))
  if (whyKept) {
    const msg = `global Antigravity plugin kept (${whyKept})`
    if (!silent) console.log(msg)
    return { code: 0, msg }
  }
  const copyClean = (src, dst) => {
    for (const e of fs.readdirSync(src, { withFileTypes: true })) {
      if (e.name === 'mcp_config.json' || e.name === 'config.json' || e.name === '.ledger' || e.name === '.agents' || e.name === 'node_modules') continue
      const s = path.join(src, e.name)
      const d = path.join(dst, e.name)
      if (e.isDirectory()) {
        fs.mkdirSync(d, { recursive: true })
        copyClean(s, d)
      } else if (e.isFile()) {
        fs.mkdirSync(path.dirname(d), { recursive: true })
        fs.copyFileSync(s, d)
      }
    }
  }
  fs.mkdirSync(targetDir, { recursive: true })
  copyClean(dashSrc, targetDir)
  try {
    const pj = JSON.parse(fs.readFileSync(destPkgPath, 'utf8'))
    pj.formaProtocolVersion = VERSION
    fs.writeFileSync(destPkgPath, JSON.stringify(pj, null, 2) + '\n', 'utf8')
  } catch { /* ignore if custom plugin.json */ }
  const mcpPath = path.join(targetDir, 'mcp_config.json')
  fs.writeFileSync(mcpPath, JSON.stringify({
    mcpServers: {
      FormaMind: {
        command: 'node',
        args: [path.join(targetDir, 'server.mjs').replace(/\\/g, '/')],
      },
    },
  }, null, 2) + '\n', 'utf8')
  const pluginsParent = path.dirname(targetDir)
  if (path.basename(pluginsParent) === 'plugins') {
    const gemCfgPath = path.join(path.dirname(pluginsParent), 'config.json')
    try {
      const cfg = fs.existsSync(gemCfgPath) ? JSON.parse(fs.readFileSync(gemCfgPath, 'utf8')) : {}
      if (!cfg.plugins || typeof cfg.plugins !== 'object') cfg.plugins = {}
      if (!cfg.plugins['forma-dashboard'] || cfg.plugins['forma-dashboard'].enabled !== true) {
        cfg.plugins['forma-dashboard'] = { ...(cfg.plugins['forma-dashboard'] || {}), enabled: true }
        fs.mkdirSync(path.dirname(gemCfgPath), { recursive: true })
        fs.writeFileSync(gemCfgPath, JSON.stringify(cfg, null, 2) + '\n', 'utf8')
      }
    } catch { /* keep user config untouched on parse error */ }
  }
  const msg = `Antigravity FormaMind plugin (v${VERSION}) installed -> ${targetDir}`
  if (!silent) console.log(msg)
  return { code: 0, msg }
}

function copyPluginTree(src, dst, skipNames = new Set(['node_modules', '.ledger', '.agents', 'config.json', 'mcp_config.json'])) {
  if (!fs.existsSync(src)) return
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (skipNames.has(e.name)) continue
    const s = path.join(src, e.name)
    const d = path.join(dst, e.name)
    if (e.isDirectory()) {
      fs.mkdirSync(d, { recursive: true })
      copyPluginTree(s, d, skipNames)
    } else if (e.isFile()) {
      fs.mkdirSync(path.dirname(d), { recursive: true })
      fs.copyFileSync(s, d)
    }
  }
}

function normSlash(p) {
  return path.resolve(p).split(path.sep).join('/')
}

function parseDshMcpBlock(patchText) {
  const startRe = /^([ \t]*-[ \t]*id:[ \t]*forma-mind-mcp\b.*)$/m
  const startMatch = startRe.exec(patchText)
  if (!startMatch) return null
  const startIdx = startMatch.index
  const nextEntryRe = /^[ \t]*-[ \t]*id:/gm
  nextEntryRe.lastIndex = startIdx + startMatch[0].length
  const nextMatch = nextEntryRe.exec(patchText)
  const block = patchText.slice(startIdx, nextMatch ? nextMatch.index : patchText.length)
  const wsMatch = /FORMA_WORKSPACE_ROOT:\s*(.+)/.exec(block)
  const cwdMatch = /^[ \t]*cwd:\s*(.+)$/m.exec(block)
  const argsMatch = /^[ \t]*args:\s*\r?\n[ \t]*-\s*(.+)$/m.exec(block)
  return {
    workspaceRoot: wsMatch ? wsMatch[1].trim() : null,
    cwd: cwdMatch ? cwdMatch[1].trim() : null,
    serverArg: argsMatch ? argsMatch[1].trim() : null,
  }
}

function versionRelation(installedProto, expectedVersion = VERSION, expectedLine = LINE) {
  if (!installedProto) return 'unknown'
  const cmp = compareRelease(parseRelease(installedProto, expectedLine), parseRelease(expectedVersion, expectedLine))
  if (cmp === 0) return 'match'
  return cmp < 0 ? 'older' : 'newer'
}

function inspectAntigravityPlugin(targetDir, { expectedVersion = VERSION, expectedLine = LINE } = {}) {
  const pkgPath = path.join(targetDir, 'plugin.json')
  const mcpPath = path.join(targetDir, 'mcp_config.json')
  const serverPath = path.join(targetDir, 'server.mjs')
  const entry = {
    id: 'antigravity',
    label: 'Antigravity (global)',
    path: normSlash(targetDir),
    installed: fs.existsSync(pkgPath),
    version: null,
    formaProtocolVersion: null,
    devLock: false,
    enabled: null,
    mcpValid: false,
    serverExists: fs.existsSync(serverPath),
    status: 'missing',
    issues: [],
  }
  if (!entry.installed) {
    entry.issues.push('plugin.json missing (run: npx formamind antigravity-plugin)')
    return entry
  }
  const pkg = readJsonSafe(pkgPath)
  if (!pkg || typeof pkg !== 'object') {
    entry.status = 'error'
    entry.issues.push('plugin.json is invalid JSON')
    return entry
  }
  entry.version = pkg.version || null
  entry.formaProtocolVersion = pkg.formaProtocolVersion || null
  entry.devLock = pkg.devLock === true
  if (!entry.serverExists) entry.issues.push('server.mjs missing')

  const mcp = readJsonSafe(mcpPath)
  const fm = mcp && mcp.mcpServers && mcp.mcpServers.FormaMind
  if (!mcp) {
    entry.issues.push('mcp_config.json missing or invalid JSON')
  } else if (!fm || !fm.command || !Array.isArray(fm.args) || !fm.args[0]) {
    entry.issues.push('mcp_config.json missing mcpServers.FormaMind command/args')
  } else if (!fs.existsSync(fm.args[0])) {
    entry.issues.push(`mcp_config.json server path not found: ${fm.args[0]}`)
  } else {
    entry.mcpValid = true
  }

  const pluginsParent = path.dirname(targetDir)
  if (path.basename(pluginsParent) === 'plugins') {
    const gemCfgPath = path.join(path.dirname(pluginsParent), 'config.json')
    const cfg = readJsonSafe(gemCfgPath)
    if (cfg && cfg.plugins && cfg.plugins['forma-dashboard']) {
      entry.enabled = cfg.plugins['forma-dashboard'].enabled === true
      if (!entry.enabled) entry.issues.push('plugin disabled in ~/.gemini/config/config.json')
    } else if (cfg) {
      entry.enabled = false
      entry.issues.push('plugin not enabled in ~/.gemini/config/config.json')
    }
  }

  const rel = versionRelation(entry.formaProtocolVersion, expectedVersion, expectedLine)
  if (entry.devLock) {
    entry.status = 'locked'
    if (rel !== 'match') {
      entry.issues.push(`devLock=true (protocol v${entry.formaProtocolVersion || '?'} vs v${expectedVersion})`)
    }
  } else if (rel === 'older') {
    entry.issues.push(`formaProtocolVersion drift: v${entry.formaProtocolVersion} < v${expectedVersion}`)
  } else if (rel === 'unknown') {
    entry.issues.push('formaProtocolVersion missing in plugin.json')
  }

  if (entry.status !== 'locked') {
    const hasFatal = !entry.serverExists || !entry.mcpValid
    entry.status = hasFatal ? 'error' : (entry.issues.length ? 'drift' : 'ok')
  }
  return entry
}

function inspectZcodePlugin(root, { expectedVersion = VERSION, expectedLine = LINE } = {}) {
  const targetDir = path.join(root, '.zcode', 'plugins', 'forma-dashboard')
  const pkgPath = path.join(targetDir, '.zcode-plugin', 'plugin.json')
  const hooksPath = path.join(targetDir, 'hooks', 'hooks.json')
  const serverPath = path.join(targetDir, 'server.mjs')
  const entry = {
    id: 'zcode',
    label: 'ZCode (project)',
    path: normSlash(targetDir),
    installed: fs.existsSync(pkgPath),
    version: null,
    formaProtocolVersion: null,
    devLock: false,
    hooksValid: false,
    serverExists: fs.existsSync(serverPath),
    status: 'missing',
    issues: [],
  }
  if (!entry.installed) {
    entry.issues.push('.zcode-plugin/plugin.json missing')
    return entry
  }
  const pkg = readJsonSafe(pkgPath)
  if (!pkg || typeof pkg !== 'object') {
    entry.status = 'error'
    entry.issues.push('.zcode-plugin/plugin.json is invalid JSON')
    return entry
  }
  entry.version = pkg.version || null
  entry.formaProtocolVersion = pkg.formaProtocolVersion || null
  entry.devLock = pkg.devLock === true
  if (!entry.serverExists) entry.issues.push('server.mjs missing')

  if (fs.existsSync(hooksPath)) {
    const rawHooks = fs.readFileSync(hooksPath, 'utf8')
    const hooksObj = readJsonSafe(hooksPath)
    if (!hooksObj) {
      entry.issues.push('hooks/hooks.json is invalid JSON')
    } else if (rawHooks.includes('${CLAUDE_PLUGIN_ROOT}')) {
      entry.issues.push('hooks/hooks.json uses ${CLAUDE_PLUGIN_ROOT} instead of ${ZCODE_PLUGIN_ROOT}')
    } else {
      entry.hooksValid = true
    }
  } else {
    entry.issues.push('hooks/hooks.json missing')
  }

  const rel = versionRelation(entry.formaProtocolVersion, expectedVersion, expectedLine)
  if (entry.devLock) {
    entry.status = 'locked'
    if (rel !== 'match') {
      entry.issues.push(`devLock=true (protocol v${entry.formaProtocolVersion || '?'} vs v${expectedVersion})`)
    }
  } else if (rel === 'older') {
    entry.issues.push(`formaProtocolVersion drift: v${entry.formaProtocolVersion} < v${expectedVersion}`)
  } else if (rel === 'unknown') {
    entry.issues.push('formaProtocolVersion missing in .zcode-plugin/plugin.json')
  }

  if (entry.status !== 'locked') {
    entry.status = !entry.serverExists ? 'error' : (entry.issues.length ? 'drift' : 'ok')
  }
  return entry
}

function inspectDshPlugin(root, { expectedVersion = VERSION, expectedLine = LINE } = {}) {
  const targetDir = path.join(root, '.dsh', 'plugins', 'forma-dashboard')
  const pkgPath = path.join(targetDir, 'package.json')
  const patchPath = path.join(targetDir, 'cordis.patch.yml')
  const serverPath = path.join(targetDir, 'server.mjs')
  const expectedRoot = normSlash(root)
  const expectedServer = normSlash(serverPath)
  const entry = {
    id: 'dsh',
    label: 'DSH (project)',
    path: normSlash(targetDir),
    installed: fs.existsSync(pkgPath),
    version: null,
    formaProtocolVersion: null,
    devLock: false,
    cordisValid: false,
    workspaceMatch: false,
    serverExists: fs.existsSync(serverPath),
    status: 'missing',
    issues: [],
  }
  if (!entry.installed) {
    entry.issues.push('package.json missing')
    return entry
  }
  const pkg = readJsonSafe(pkgPath)
  if (!pkg || typeof pkg !== 'object') {
    entry.status = 'error'
    entry.issues.push('package.json is invalid JSON')
    return entry
  }
  entry.version = pkg.version || null
  entry.formaProtocolVersion = pkg.formaProtocolVersion || null
  entry.devLock = pkg.devLock === true
  if (!entry.serverExists) entry.issues.push('server.mjs missing')

  if (!fs.existsSync(patchPath)) {
    entry.issues.push('cordis.patch.yml missing')
  } else {
    const parsed = parseDshMcpBlock(fs.readFileSync(patchPath, 'utf8'))
    if (!parsed) {
      entry.issues.push('cordis.patch.yml missing id: forma-mind-mcp row')
    } else {
      entry.cordisValid = true
      const wsOk = parsed.workspaceRoot && parsed.workspaceRoot.split(path.sep).join('/').toLowerCase() === expectedRoot.toLowerCase()
      const cwdOk = parsed.cwd && parsed.cwd.split(path.sep).join('/').toLowerCase() === expectedRoot.toLowerCase()
      const argOk = parsed.serverArg && parsed.serverArg.split(path.sep).join('/').toLowerCase() === expectedServer.toLowerCase()
      entry.workspaceMatch = Boolean(wsOk && cwdOk && argOk)
      if (!wsOk) entry.issues.push(`cordis.patch.yml FORMA_WORKSPACE_ROOT mismatch: ${parsed.workspaceRoot || '(empty)'} != ${expectedRoot}`)
      if (!cwdOk) entry.issues.push(`cordis.patch.yml cwd mismatch: ${parsed.cwd || '(empty)'} != ${expectedRoot}`)
      if (!argOk) entry.issues.push(`cordis.patch.yml server.mjs arg mismatch: ${parsed.serverArg || '(empty)'} != ${expectedServer}`)
    }
  }

  const rel = versionRelation(entry.formaProtocolVersion, expectedVersion, expectedLine)
  if (entry.devLock) {
    entry.status = 'locked'
    if (rel !== 'match') {
      entry.issues.push(`devLock=true (protocol v${entry.formaProtocolVersion || '?'} vs v${expectedVersion})`)
    }
  } else if (rel === 'older') {
    entry.issues.push(`formaProtocolVersion drift: v${entry.formaProtocolVersion} < v${expectedVersion}`)
  } else if (rel === 'unknown') {
    entry.issues.push('formaProtocolVersion missing in package.json')
  }

  if (entry.status !== 'locked') {
    entry.status = !entry.serverExists || !entry.cordisValid ? 'error' : (entry.issues.length ? 'drift' : 'ok')
  }
  return entry
}

function getPluginStatus(root, opts = {}) {
  const absRoot = path.resolve(root || process.cwd())
  const antigravityDir = opts.antigravityDir
    ? path.resolve(opts.antigravityDir)
    : path.join(os.homedir(), '.gemini', 'config', 'plugins', 'forma-dashboard')
  const plugins = [
    inspectAntigravityPlugin(antigravityDir, opts),
    inspectZcodePlugin(absRoot, opts),
    inspectDshPlugin(absRoot, opts),
  ]
  return {
    protocolVersion: opts.expectedVersion || VERSION,
    root: normSlash(absRoot),
    plugins,
  }
}

function formatPluginReport(report, mode = 'status') {
  const lines = [`FormaMind UI plugins (protocol v${report.protocolVersion}, root ${report.root}):`]
  for (const p of report.plugins) {
    const tag = p.status.toUpperCase()
    const ver = p.installed
      ? `plugin v${p.version || '?'}, proto v${p.formaProtocolVersion || '?'}${p.devLock ? ', devLock' : ''}`
      : 'not installed'
    lines.push(`  [${tag}] ${p.label}: ${ver} (${p.path})`)
    if (mode === 'doctor' || p.status !== 'ok') {
      for (const issue of p.issues) lines.push(`         - ${issue}`)
    }
  }
  return lines.join('\n')
}

function syncPlugins(root, opts = {}) {
  const absRoot = path.resolve(root || process.cwd())
  const antigravityDir = opts.antigravityDir
    ? path.resolve(opts.antigravityDir)
    : path.join(os.homedir(), '.gemini', 'config', 'plugins', 'forma-dashboard')
  const actions = []
  const { appendDshMcpRow } = require('./adapters.cjs')

  // Antigravity (only auto-install/update if present or explicitly requested via antigravityDir/global allowed).
  if (fs.existsSync(antigravityDir) || opts.antigravityDir || shouldAutoInstallGlobalPlugin(absRoot)) {
    const res = installAntigravityPlugin(antigravityDir, { silent: true })
    actions.push({ id: 'antigravity', code: res.code, msg: res.msg })
  } else {
    actions.push({ id: 'antigravity', code: 0, msg: 'skipped in temp/test root' })
  }

  // ZCode
  const zSrc = path.join(ADAPTERS, 'zcode', 'plugins', 'forma-dashboard')
  const zDst = path.join(absRoot, '.zcode', 'plugins', 'forma-dashboard')
  if (fs.existsSync(path.join(absRoot, '.zcode')) && fs.existsSync(zSrc)) {
    const zPkg = path.join(zDst, '.zcode-plugin', 'plugin.json')
    const whyKept = pluginDowngradeReason(zPkg, path.join(zSrc, '.zcode-plugin', 'plugin.json'))
    if (whyKept) {
      actions.push({ id: 'zcode', code: 0, msg: `ZCode plugin kept (${whyKept})` })
    } else {
      fs.mkdirSync(zDst, { recursive: true })
      copyPluginTree(zSrc, zDst)
      try {
        const pj = JSON.parse(fs.readFileSync(zPkg, 'utf8'))
        pj.formaProtocolVersion = VERSION
        fs.writeFileSync(zPkg, JSON.stringify(pj, null, 2) + '\n', 'utf8')
      } catch { /* keep custom manifest */ }
      actions.push({ id: 'zcode', code: 0, msg: `ZCode plugin (v${VERSION}) synced -> ${normSlash(zDst)}` })
    }
  } else {
    actions.push({ id: 'zcode', code: 0, msg: 'ZCode zone absent (skipped)' })
  }

  // DSH
  const dSrc = path.join(ADAPTERS, 'dsh', 'plugins', 'forma-dashboard')
  const dDst = path.join(absRoot, '.dsh', 'plugins', 'forma-dashboard')
  if (fs.existsSync(path.join(absRoot, '.dsh')) && fs.existsSync(dSrc)) {
    const dPkg = path.join(dDst, 'package.json')
    const patchPath = path.join(dDst, 'cordis.patch.yml')
    const whyKept = pluginDowngradeReason(dPkg, path.join(dSrc, 'package.json'))
    if (whyKept) {
      const patchRes = appendDshMcpRow(patchPath, dDst, absRoot)
      const patchNote = patchRes && patchRes.changed ? `; cordis.patch.yml ${patchRes.action}` : ''
      actions.push({ id: 'dsh', code: 0, msg: `DSH plugin kept (${whyKept})${patchNote}` })
    } else {
      fs.mkdirSync(dDst, { recursive: true })
      copyPluginTree(dSrc, dDst)
      try {
        const pj = JSON.parse(fs.readFileSync(dPkg, 'utf8'))
        pj.formaProtocolVersion = VERSION
        fs.writeFileSync(dPkg, JSON.stringify(pj, null, 2) + '\n', 'utf8')
      } catch { /* keep custom manifest */ }
      const patchRes = appendDshMcpRow(patchPath, dDst, absRoot)
      const patchNote = patchRes && patchRes.changed ? `; cordis.patch.yml ${patchRes.action}` : ''
      actions.push({ id: 'dsh', code: 0, msg: `DSH plugin (v${VERSION}) synced -> ${normSlash(dDst)}${patchNote}` })
    }
  } else {
    actions.push({ id: 'dsh', code: 0, msg: 'DSH zone absent (skipped)' })
  }

  return actions
}

function runPluginCommand(subArgv = [], opts = {}) {
  const args = Array.isArray(subArgv) ? subArgv : []
  let action = 'status'
  let root = opts.root || process.cwd()
  let antigravityDir = opts.antigravityDir || null
  const json = args.includes('--json')
  for (let i = 0; i < args.length; i++) {
    const v = args[i]
    if (v === '--dir' && args[i + 1]) { root = path.resolve(args[++i]); continue }
    if (v.startsWith('--dir=')) { root = path.resolve(v.slice(6)); continue }
    if (v === '--antigravity-dir' && args[i + 1]) { antigravityDir = path.resolve(args[++i]); continue }
    if (v.startsWith('--antigravity-dir=')) { antigravityDir = path.resolve(v.slice(18)); continue }
    if (v === '--json') continue
    if (!v.startsWith('-')) action = v
  }

  if (!['status', 'doctor', 'sync'].includes(action)) {
    const msg = `usage: forma plugin <status|doctor|sync> [--dir <path>] [--antigravity-dir <path>] [--json]`
    console.error(msg)
    return { code: 2, msg }
  }

  if (action === 'sync') {
    const actions = syncPlugins(root, { antigravityDir })
    const report = getPluginStatus(root, { antigravityDir })
    if (json) console.log(JSON.stringify({ action, actions, ...report }, null, 2))
    else {
      for (const a of actions) console.log(`  [${a.id}] ${a.msg}`)
      console.log(formatPluginReport(report, 'doctor'))
    }
    const code = actions.some((a) => a.code !== 0) ? 1 : 0
    return { code, actions, report }
  }

  const report = getPluginStatus(root, { antigravityDir })
  if (json) console.log(JSON.stringify(report, null, 2))
  else console.log(formatPluginReport(report, action))
  return { code: 0, report }
}

module.exports = {
  readJsonSafe,
  pluginDowngradeReason,
  shouldAutoInstallGlobalPlugin,
  installAntigravityPlugin,
  inspectAntigravityPlugin,
  inspectZcodePlugin,
  inspectDshPlugin,
  parseDshMcpBlock,
  getPluginStatus,
  formatPluginReport,
  syncPlugins,
  runPluginCommand,
}
