'use strict'
// Installer core file operations, progress output (with ANSI \x1b[K clear),
// Git boundary initialization, folder adoption, core tree installation, and language setup.

const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { walk, projectFile } = require('../../skills/forma/core/dashboard/lib/fs.cjs')
const i18n = require('../../skills/forma/core/i18n/index.cjs')
const verifyInstall = require('../../skills/forma/core/verify/verify-install.cjs')
const extensions = require('../../skills/forma/core/extensions/extensions.cjs')
const { cleanNestedForma } = require('../../skills/forma/core/board/checks/root-clean.cjs')
const adoptExisting = require('../layout/adopt-existing.cjs')
const { formatProgress, formatProgressDone } = require('../lib/tui-prompt.cjs')
const { PKG, CORE, SCAFFOLD } = require('./args.cjs')

const MESSAGES = path.join(CORE, 'i18n', 'messages')

function createInstallState() {
  const stats = { written: 0, kept: 0 }
  const owned = new Set()
  const keptFiles = new Set()

  function progress() {
    if (process.stdout.isTTY && stats.written % 5 === 0) {
      process.stdout.write(formatProgress('installing files', stats.written))
    }
  }

  function progressDone() {
    if (process.stdout.isTTY) {
      process.stdout.write(formatProgressDone('installing files', stats.written))
    }
  }

  function copyFile(src, dst, { overwrite = true } = {}) {
    if (fs.existsSync(dst) && !overwrite) {
      stats.kept++
      keptFiles.add(dst)
      return false
    }
    fs.mkdirSync(path.dirname(dst), { recursive: true })
    fs.copyFileSync(src, dst)
    stats.written++
    progress()
    owned.add(dst)
    return true
  }

  function copyTree(src, dst, opts = {}) {
    if (!fs.existsSync(src)) return
    const st = fs.statSync(src)
    if (st.isFile()) { copyFile(src, dst, opts); return }
    for (const e of fs.readdirSync(src, { withFileTypes: true })) {
      if (e.name === '.sessions' || e.name === 'node_modules') continue
      const s = path.join(src, e.name)
      const d = path.join(dst, e.name)
      if (opts.skip && opts.skip(d)) { stats.kept++; continue }
      if (e.isDirectory()) copyTree(s, d, opts)
      else copyFile(s, d, opts)
    }
  }

  function writeExtFile(src, dst) {
    fs.mkdirSync(path.dirname(dst), { recursive: true })
    fs.copyFileSync(src, dst)
    stats.written++
    progress()
  }

  function keepExistingTree(dir) {
    if (!fs.existsSync(dir)) return
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, e.name)
      if (e.isDirectory()) keepExistingTree(abs)
      else if (e.isFile()) keptFiles.add(abs)
    }
  }

  function claimBundle(src, dst) {
    if (!fs.existsSync(src)) return
    for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
      if (entry.name === '.sessions' || entry.name === 'node_modules') continue
      const s = path.join(src, entry.name)
      const d = path.join(dst, entry.name)
      if (entry.isDirectory()) claimBundle(s, d)
      else if (fs.existsSync(d)) owned.add(d)
    }
  }

  function bundleExtras(src, dst) {
    const mine = new Set()
    const collect = (s, d) => {
      for (const entry of fs.readdirSync(s, { withFileTypes: true })) {
        if (entry.name === '.sessions' || entry.name === 'node_modules') continue
        const sp = path.join(s, entry.name)
        const dp = path.join(d, entry.name)
        if (entry.isDirectory()) collect(sp, dp)
        else if (fs.existsSync(dp)) mine.add(path.relative(dst, dp).split(path.sep).join('/'))
      }
    }
    if (!fs.existsSync(dst)) return []
    collect(src, dst)
    const extras = []
    const walkDst = (base, rel) => {
      for (const entry of fs.readdirSync(rel ? path.join(base, rel) : base, { withFileTypes: true })) {
        if (entry.name === 'node_modules' || entry.name === '.sessions') continue
        const r = rel ? rel + '/' + entry.name : entry.name
        if (entry.isDirectory()) walkDst(base, r)
        else if (!mine.has(r)) extras.push(r)
      }
    }
    walkDst(dst, '')
    return extras.sort()
  }

  return {
    stats,
    owned,
    keptFiles,
    progress,
    progressDone,
    copyFile,
    copyTree,
    writeExtFile,
    keepExistingTree,
    claimBundle,
    bundleExtras,
  }
}

function ensureLine(file, line, comment) {
  const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : ''
  if (text.split(/\r?\n/).some((l) => l.trim() === line)) return
  fs.appendFileSync(file, (text && !text.endsWith('\n') ? '\n' : '') + (comment ? `# ${comment}\n` : '') + line + '\n')
}

function gitBoundary(root) {
  const r = spawnSync(process.execPath, [path.join(PKG, 'scripts', 'initialize-project-git.cjs'), root], { encoding: 'utf8' })
  if (r.status !== 0) {
    const why = r.stderr || r.stdout || (r.error && r.error.message) || `the Git step did not finish (exit ${String(r.status)})`
    process.stderr.write(String(why).endsWith('\n') ? String(why) : String(why) + '\n')
    process.exit(1)
  }
  return r.stdout.trim()
}

function isFirstInstall(root) {
  return !fs.existsSync(path.join(root, verifyInstall.MANIFEST))
}

function adoptStep(root, adopt) {
  if (adopt.note) return adopt.note
  if (!adopt.items.length) return 'adopt: nothing to move'
  let r
  try {
    r = adoptExisting.apply(root, adopt.items)
  } catch (e) {
    return `adopt: failed (${e.message}) \u2014 nothing is lost; the install goes on, run adopt-existing.cjs --apply afterwards`
  }
  const script = path.join(PKG, 'scripts', 'layout', 'adopt-existing.cjs')
  const parts = [`adopt: ${r.moved} item(s) moved into project/source/${r.journal ? ` (journal ${r.journal}; undo: node ${script} --rollback ${r.journal} --root .)` : ''}`]
  if (r.failed.length) {
    parts.push(`adopt: NOT moved \u2014 ${r.failed.map((f) => `${f.name} (${f.error})`).join('; ')}. Close whatever holds them (editor, Explorer), then: node ${script} --apply --allow-dirty --root .`)
  }
  return parts.join('\n')
}

function installCore(root, protectedPaths, lang = 'en', state) {
  const { copyFile, copyTree, keepExistingTree } = state
  const skip = (d) => protectedPaths.has(path.resolve(d))
  const forma = path.join(root, '.forma')
  copyFile(path.join(CORE, 'AGENTS.md'), path.join(root, 'AGENTS.md'))
  copyFile(path.join(CORE, 'engines.json'), path.join(forma, 'engines.json'))
  copyTree(path.join(CORE, 'manual'), path.join(forma, 'manual'))
  copyTree(path.join(CORE, 'board'), path.join(forma, 'board'))
  copyTree(path.join(CORE, 'verify'), path.join(forma, 'verify'))
  copyTree(path.join(CORE, 'rules'), path.join(forma, 'rules'))
  copyTree(path.join(CORE, 'plumb'), path.join(forma, 'plumb'))
  copyTree(path.join(CORE, 'scripts'), path.join(forma, 'scripts'))
  if (fs.existsSync(path.join(CORE, 'bin'))) copyTree(path.join(CORE, 'bin'), path.join(forma, 'bin'), { overwrite: false })
  if (fs.existsSync(path.join(forma, 'bin'))) keepExistingTree(path.join(forma, 'bin'))
  copyTree(path.join(CORE, 'i18n'), path.join(forma, 'i18n'))
  copyTree(path.join(CORE, 'extensions'), path.join(forma, 'extensions'), { skip: (d) => path.basename(d) === 'PROJECT-README.md' })
  copyTree(path.join(CORE, 'templates'), path.join(forma, 'templates'))
  copyTree(path.join(CORE, 'skills'), path.join(forma, 'skills'), { skip })
  copyTree(path.join(CORE, 'dashboard'), path.join(forma, 'dashboard'), {
    skip: (d) => /graphify\.config\.json$/.test(d) && fs.existsSync(d),
  })
  copyTree(path.join(CORE, 'living'), path.join(forma, 'living'), { overwrite: false })
  const features = path.join(root, '.devtool', 'features')
  const boardState = fs.existsSync(features) ? 'already present, untouched' : 'created'
  if (!fs.existsSync(features)) copyTree(path.join(CORE, '.devtool', 'features'), features)
  const projectDir = path.join(root, 'project')
  let projectState = 'already existed, untouched'
  if (!fs.existsSync(projectDir)) {
    const scaffoldDir = path.join(SCAFFOLD, lang)
    const enScaffold = path.join(SCAFFOLD, 'en')
    const src = fs.existsSync(scaffoldDir) ? scaffoldDir : (fs.existsSync(enScaffold) ? enScaffold : path.join(CORE, 'project'))
    copyTree(src, projectDir)
    projectState = 'scaffold created'
  }
  const modelsPath = path.join(projectDir, 'config', 'models.json')
  if (!fs.existsSync(modelsPath)) {
    const langModels = path.join(SCAFFOLD, lang, 'config', 'models.json')
    const enModels = path.join(SCAFFOLD, 'en', 'config', 'models.json')
    const srcModels = fs.existsSync(langModels) ? langModels : (fs.existsSync(enModels) ? enModels : null)
    if (srcModels) copyFile(srcModels, modelsPath)
  }
  const extReadme = path.join(root, extensions.ROOT_DIR, 'README.md')
  if (!fs.existsSync(extReadme)) {
    const langExtReadme = path.join(SCAFFOLD, lang, 'extensions', 'README.md')
    if (fs.existsSync(langExtReadme)) copyFile(langExtReadme, extReadme)
    else copyFile(path.join(CORE, 'extensions', 'PROJECT-README.md'), extReadme)
  }
  ensureLine(path.join(root, '.gitignore'), '.forma/dashboard/.cache/', 'Forma: dashboard runtime')
  ensureLine(path.join(root, '.gitignore'), 'project/cards/*/assets/', 'Forma: card assets stay out of git')
  ensureLine(path.join(root, '.gitignore'), 'project/cards/*/work/', 'Forma: card work files stay out of git')
  const cleanedNested = cleanNestedForma(root)
  return { boardState, projectState, projectCreated: projectState === 'scaffold created', cleanedNested }
}

const catalogLangs = () => fs.readdirSync(MESSAGES).filter((n) => /^[a-z]{2,3}\.json$/.test(n)).map((n) => n.slice(0, -5)).sort((x, y) => (x === 'en' ? -1 : y === 'en' ? 1 : x.localeCompare(y)))

const scaffoldLangs = () => {
  if (!fs.existsSync(SCAFFOLD)) return ['en']
  return fs.readdirSync(SCAFFOLD, { withFileTypes: true })
    .filter((e) => e.isDirectory() && /^[a-z]{2,3}$/.test(e.name))
    .map((e) => e.name)
    .sort((x, y) => (x === 'en' ? -1 : y === 'en' ? 1 : x.localeCompare(y)))
}

const langName = (code) => {
  const n = (i18n.KEYS.languages[code] || [])[0]
  return n ? n[0].toUpperCase() + n.slice(1) : code
}

const langDisplay = (code) => {
  const names = i18n.KEYS.languages[code] || []
  const native = names[names.length - 1]
  return native ? native[0].toUpperCase() + native.slice(1) : code
}

function applyLanguage(root, lang) {
  const f = projectFile(root, 'PROJECT.md')
  let t = fs.readFileSync(f, 'utf8')
  t = t.replace(/(\*\*.*<!--\s*k:language\s*-->[^\n]*?\)\*?:\s*)[^\n.]+/, `$1${langDisplay(lang)}`)
  fs.writeFileSync(f, t)
  if (lang === 'en' || fs.existsSync(path.join(SCAFFOLD, lang))) return null
  const files = []
  for (const rel of walk(path.join(root, 'project'), { symlinks: true })) {
    if (/\.md$/.test(rel) && !rel.startsWith('brief' + path.sep + 'answers')) files.push('project/' + rel.split(path.sep).join('/'))
  }
  const marker = path.join(root, '.forma', 'translation-pending.json')
  fs.mkdirSync(path.dirname(marker), { recursive: true })
  fs.writeFileSync(marker, JSON.stringify({ from: 'en', to: lang, files: files.sort() }, null, 2) + '\n')
  return files.length
}

module.exports = {
  createInstallState,
  ensureLine,
  gitBoundary,
  isFirstInstall,
  adoptStep,
  installCore,
  catalogLangs,
  scaffoldLangs,
  langName,
  langDisplay,
  applyLanguage,
}
