#!/usr/bin/env node
'use strict'
// Installer of the Forma protocol: `npx formamind@latest init`.
// Dependency-free Node. Always installs the core, then three steps: engines, project template, Kanban Markdown.
// A rerun is an update: the schema configuration is overwritten; `project/`, the board and `.forma/living/` are left alone.

const fs = require('node:fs')
const path = require('node:path')
const readline = require('node:readline')
const { spawnSync } = require('node:child_process')
const os = require('node:os')
const { walk, projectFile } = require('../skills/forma/core/dashboard/lib/fs.cjs')
const i18n = require('../skills/forma/core/i18n/index.cjs')
const registers = require('../skills/forma/core/i18n/registers.cjs')
const { parseLong } = require('../skills/forma/core/dashboard/lib/cli.cjs')
const verifyInstall = require('../skills/forma/core/verify/verify-install.cjs')
const extensions = require('../skills/forma/core/extensions/extensions.cjs')
const templateCli = require('../skills/forma/core/extensions/template-cli.cjs')
const { writeProbes } = require('../skills/forma/core/dashboard/lib/capability-probe.cjs')
const adoptExisting = require('../scripts/layout/adopt-existing.cjs')
const { cleanEngineFiles } = require('../scripts/layout/clean-engine-files.cjs')
const { findBash } = require('../skills/forma/adapters/claude/verify-profile.cjs')

const PKG = path.resolve(__dirname, '..')
const VERSION = require('../package.json').version
// Protocol line: version numbering was once reset (0.4.x -> 0.0.x), so semver alone cannot tell newer from older.
// The line is compared first (a missing one is line 1), semver only within one line.
const LINE = Number(require('../package.json').line) || 1
const SKILL = path.join(PKG, 'skills', 'forma')
const CORE = path.join(SKILL, 'core')
const ADAPTERS = path.join(SKILL, 'adapters')
const TEMPLATES = path.join(PKG, 'templates')
const SCAFFOLD = path.join(TEMPLATES, '_scaffold')
const EXT_ID = 'LachyFS.kanban-markdown'
const EDITOR_CLIS = ['code', 'antigravity-ide', 'antigravity']
// The engine rows of the one registry (core/engines.json): every engine the installer can lay down,
// its label and its dormant flag come from the rows (producers.installer) - no hand list here.
const ENGINE_ROWS = (() => {
  try {
    const doc = JSON.parse(fs.readFileSync(path.join(CORE, 'engines.json'), 'utf8'))
    const rows = Array.isArray(doc.engines) ? doc.engines : []
    return rows.filter((row) => row && row.producers && row.producers.installer === true)
  } catch { return [] }
})()
// An engine dormant in this release (a row's flag) is shipped as files, but not offered in the menu and
// not installed; waking it = flipping the flag in core/engines.json.
const DORMANT = ENGINE_ROWS.filter((row) => row.dormant === true).map((row) => row.id)
const ACTIVE_ENGINES = ENGINE_ROWS.filter((row) => row.dormant !== true)
const ACTIVE_MENU = 'claude[' + ACTIVE_ENGINES.filter((e) => e.id !== 'claude').map((e) => e.id).join(',') + ']'
// Alphabetic order keeps the human phrase stable ("codex and qoder are dormant") whichever registry order the rows take.
const DORMANT_WORDS = DORMANT.slice().sort().join(' and ')

// ---------- arguments ----------
function parseArgs(argv) {
  const { opts, rest } = parseLong(argv, ['help', 'yes', 'version', 'dashboard', 'no-dashboard', 'adopt', 'no-adopt', 'archive-foreign', 'no-archive-foreign', 'check', 'allow-downgrade', 'all'])
  const o = { cmd: 'init', dir: process.cwd(), ...opts }
  if (rest[0]) o.cmd = rest[0]
  o.dir = path.resolve(o.dir)
  return o
}

const HELP = `forma ${VERSION} init — install/update the Forma protocol in the current folder

  npx formamind@latest init [flags]

  --engines  ${ACTIVE_MENU} engines (claude is always core; ${DORMANT_WORDS} are dormant: core/engines.json).
                                     On an update without the flag the recorded engines are reinstalled, not claude alone
  --all                              every component the project records, one run: the engines of its install manifest
                                     (no manifest yet — a first install: every active engine); --engines wins over --all
  --template <name>|none             project template from templates/ (default: none)
  --board    auto|skip               Kanban Markdown: find editor CLIs and install (default: auto)
  --lang     <code>                  project document language (default: en). Catalogs shipped: en, ru; any other code (fr, de, ...)
                                     works too: the agent translates the scaffold after install, hook messages stay English
  --dir      <path>                  project root (default: current folder)
  --compact  <n>|off                 Claude Code auto-compact window for this project, written only by this explicit
                                     flag — the installer asks nothing (project-setup offers it at setup). Your own value
                                     (env, ~/.claude, settings.local.json) is never changed
  --adopt / --no-adopt               first install only: move the folders and files already in the project root into
                                     project/source/; only the protocol's files, Git's and .env* stay in the
                                     root. Without either flag: asked in a terminal, skipped otherwise
  --archive-foreign / --no-archive-foreign
                                     after the install, files in the engine folders' managed subfolders that this
                                     pass did not write (a foreign framework's agents, hooks, scripts) move into
                                     project/source/engine-archive-<time>/; stale forma files (the previous manifest
                                     lists them, this release does not ship them) are removed; hook registrations in
                                     .claude/settings.json pointing at archived files are cleaned. A journal with a
                                     rollback command is written to .forma/living/migrations/ (default: on)
  --allow-downgrade                  install even if this installer is older than the installed version or than the .forma/protocol clone
  --yes                              no questions, defaults for anything missing
  --dashboard / --no-dashboard       start the dashboard at the end (default: start it when run in a terminal); print the link either way
  --version                          print the installer version and exit

  npx formamind@latest uninstall [--dir <path>] [--yes]
                                     remove the protocol from the project (engine folders, .forma, AGENTS.md, .env.example,
                                     installer lines in .gitignore). Dry run unless --yes. project/, .devtool/, .env, .mcp.json stay

  npx formamind@latest extensions [--check] [--dir <path>]
                                     copy project/extensions/<engine>/ into the engine folders (project wins on a name clash);
                                     --check only reports missing, stale and hand-edited copies

  npx formamind@latest template <list|check|pack|apply> [flags]
                                     list templates and current k:template status; check template readiness and privacy;
                                     pack an anonymized template package (template.json); apply a template to all active engines

  npx formamind@latest antigravity-plugin [--dir <path>]
                                     install or update the single global Antigravity FormaMind dashboard plugin into
                                     ~/.gemini/config/plugins/forma-dashboard (keeps existing config.json workspace;
                                     registers server.mjs in mcp_config.json without per-project duplicates)

  npx formamind@latest lab <create|teardown|status> [flags]
                                     create or tear down an isolated disposable polygon with .forma-lab-home marker
                                     and git/board scaffold for FORMA_LAB_GATE=1 isolated runs

All four flags set (or --yes, or no terminal) — the menu is not shown.
`

// ---------- input ----------
function makeAsk() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  const lines = []
  let waiter = null
  rl.on('line', (l) => { if (waiter) { const w = waiter; waiter = null; w(l) } else lines.push(l) })
  rl.on('close', () => { if (waiter) { const w = waiter; waiter = null; w('') } })
  const ask = (q) => new Promise((res) => {
    process.stdout.write(q)
    if (lines.length) { const l = lines.shift(); process.stdout.write(l + '\n'); res(l) } else waiter = res
  })
  ask.close = () => rl.close()
  return ask
}

// ---------- files ----------
const stats = { written: 0, kept: 0 }
const owned = new Set() // files written by the installer in this pass: the install manifest is built from them
const keptFiles = new Set() // files found and deliberately left (live edits): written-or-kept for the hygiene pass
// live counter of installed files (terminal only, so piped output and tests stay clean)
function progress() {
  if (process.stdout.isTTY && stats.written % 5 === 0) process.stdout.write(`\r  installing files: ${stats.written}`)
}
function progressDone() {
  if (process.stdout.isTTY) process.stdout.write(`\r  installing files: ${stats.written} — done
`)
}
function copyFile(src, dst, { overwrite = true } = {}) {
  if (fs.existsSync(dst) && !overwrite) { stats.kept++; keptFiles.add(dst); return false }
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
function ensureLine(file, line, comment) {
  const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : ''
  if (text.split(/\r?\n/).some((l) => l.trim() === line)) return
  fs.appendFileSync(file, (text && !text.endsWith('\n') ? '\n' : '') + (comment ? `# ${comment}\n` : '') + line + '\n')
}

// ---------- step 0: Git ----------
function gitBoundary(root) {
  const r = spawnSync(process.execPath, [path.join(PKG, 'scripts', 'initialize-project-git.cjs'), root], { encoding: 'utf8' })
  if (r.status !== 0) {
    const why = r.stderr || r.stdout || (r.error && r.error.message) || `the Git step did not finish (exit ${String(r.status)})`
    process.stderr.write(String(why).endsWith('\n') ? String(why) : String(why) + '\n')
    process.exit(1)
  }
  return r.stdout.trim()
}

// ---------- adopting an existing folder (first install only) ----------
// What is already in the root moves into project/source/ (scripts/layout/adopt-existing.cjs). Planned before the
// core is copied, applied after it, so project/ still gets its scaffold. An update never adopts: folders made later are the human's.
function isFirstInstall(root) {
  return !fs.existsSync(path.join(root, verifyInstall.MANIFEST))
}

async function chooseAdopt(o, root, ask) {
  if (o['no-adopt'] || !isFirstInstall(root)) return { items: [], note: null }
  const items = adoptExisting.plan(root)
  if (!items.length) return { items, note: null }
  const list = items.map((m) => `${m.name}${m.kind === 'dir' ? '/' : ''}`).join(', ')
  if (o.adopt) return { items, note: null }
  const live = ask || (o.yes || process.stdin.isTTY === false ? null : makeAsk())
  if (!live) return { items: [], note: `adopt: found ${items.length} item(s) in the root (${list}) — not moved; rerun with --adopt to move them into project/source/` }
  console.log(`
Found in the project root: ${list}`)
  console.log("      They can move into project/source/ — only the protocol's files, Git's and .env* stay in the root.")
  const a = (await live('Move them? [y/N]: ')).trim().toLowerCase()
  if (!ask) live.close()
  return a === 'y' || a === '\u0434' || a === 'yes' || a === '\u0434\u0430' ? { items, note: null } : { items: [], note: 'adopt: declined — nothing moved' }
}

function adoptStep(root, adopt) {
  if (adopt.note) return adopt.note
  if (!adopt.items.length) return 'adopt: nothing to move'
  let r
  try { r = adoptExisting.apply(root, adopt.items) } catch (e) { return `adopt: failed (${e.message}) — nothing is lost; the install goes on, run adopt-existing.cjs --apply afterwards` }
  const script = path.join(PKG, 'scripts', 'layout', 'adopt-existing.cjs')
  const parts = [`adopt: ${r.moved} item(s) moved into project/source/${r.journal ? ` (journal ${r.journal}; undo: node ${script} --rollback ${r.journal} --root .)` : ''}`]
  if (r.failed.length) parts.push(`adopt: NOT moved — ${r.failed.map((f) => `${f.name} (${f.error})`).join('; ')}. Close whatever holds them (editor, Explorer), then: node ${script} --apply --allow-dirty --root .`)
  return parts.join('\n')
}

// ---------- core ----------
function installCore(root, protectedPaths, lang = 'en') {
  const skip = (d) => protectedPaths.has(path.resolve(d))
  const forma = path.join(root, '.forma')
  copyFile(path.join(CORE, 'AGENTS.md'), path.join(root, 'AGENTS.md'))
  copyFile(path.join(CORE, 'engines.json'), path.join(forma, 'engines.json'))
  copyTree(path.join(CORE, 'manual'), path.join(forma, 'manual'))
  copyTree(path.join(CORE, 'board'), path.join(forma, 'board'))
  copyTree(path.join(CORE, 'verify'), path.join(forma, 'verify'))
  copyTree(path.join(CORE, 'rules'), path.join(forma, 'rules')) // the guards' rulebook: .forma/rules/guard-delete.cjs + protected-paths.json
  copyTree(path.join(CORE, 'plumb'), path.join(forma, 'plumb')) // the Plumb driver the roles call: node .forma/plumb/plumb-run.cjs
  copyTree(path.join(CORE, 'scripts'), path.join(forma, 'scripts')) // core shared scripts: plumb-scrub, dispatch, graph, spend
  if (fs.existsSync(path.join(CORE, 'bin'))) copyTree(path.join(CORE, 'bin'), path.join(forma, 'bin'), { overwrite: false })
  if (fs.existsSync(path.join(forma, 'bin'))) keepExistingTree(path.join(forma, 'bin')) // local native binary (e.g. forma-core.exe) stays untouched
  copyTree(path.join(CORE, 'i18n'), path.join(forma, 'i18n'))
  copyTree(path.join(CORE, 'extensions'), path.join(forma, 'extensions'), { skip: (d) => path.basename(d) === 'PROJECT-README.md' })
  copyTree(path.join(CORE, 'skills'), path.join(forma, 'skills'), { skip })
  // dashboard: code is overwritten, the human's settings are not
  copyTree(path.join(CORE, 'dashboard'), path.join(forma, 'dashboard'), {
    skip: (d) => /graphify\.config\.json$/.test(d) && fs.existsSync(d),
  })
  // living files — only add what is missing
  copyTree(path.join(CORE, 'living'), path.join(forma, 'living'), { overwrite: false })
  const features = path.join(root, '.devtool', 'features')
  const boardState = fs.existsSync(features) ? 'already present, untouched' : 'created'
  if (!fs.existsSync(features)) copyTree(path.join(CORE, '.devtool', 'features'), features)
  // project/ — first install only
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
  // project/extensions/ — the project's own roles, skills, scripts; never overwritten, survives uninstall
  const extReadme = path.join(root, extensions.ROOT_DIR, 'README.md')
  if (!fs.existsSync(extReadme)) {
    const langExtReadme = path.join(SCAFFOLD, lang, 'extensions', 'README.md')
    if (fs.existsSync(langExtReadme)) copyFile(langExtReadme, extReadme)
    else copyFile(path.join(CORE, 'extensions', 'PROJECT-README.md'), extReadme)
  }
  ensureLine(path.join(root, '.gitignore'), '.forma/dashboard/.cache/', 'Forma: dashboard runtime')
  ensureLine(path.join(root, '.gitignore'), 'project/cards/*/assets/', 'Forma: card assets stay out of git')
  ensureLine(path.join(root, '.gitignore'), 'project/cards/*/work/', 'Forma: card work files stay out of git')
  return { boardState, projectState, projectCreated: projectState === 'scaffold created' }
}

// ---------- Claude adapter ----------
const CLAUDE_HOOKS = {
  PreToolUse: [{ hooks: ['guard-delete.cjs', 'tool-usage.sh', 'guard-run-boundaries.cjs', 'guard-kit-scope.cjs'] }, { matcher: 'Write|Edit', hooks: ['guard-cards.sh'] }],
  UserPromptSubmit: [{ hooks: ['unlock-delete.sh', 'names-context.cjs'] }],
  SessionStart: [{ matcher: 'startup', hooks: ['check-ready.sh', ['check-plugin-update.sh', 15], 'check-dashboard.sh', 'intent-start.sh', 'check-thresholds-gate.sh', ['ram-disk-status.sh', 30]] },
                 { matcher: 'resume|clear|compact', hooks: ['check-ready.sh'] }],
  PostToolUse: [{ matcher: 'Write|Edit', hooks: ['check-card.sh', 'sync-extensions.sh', 'auto-graphs.sh', 'check-credentials.sh', 'check-clean-zone.sh'] }],
}
// Auto-compact window. Forma proposes COMPACT_DEFAULT and asks first; the human's own value always wins:
// found in the environment, ~/.claude/settings.json or .claude/settings.local.json, Forma writes nothing. A project
// settings.json value that Forma itself wrote (an old unasked default or the current one) is Forma's to change.
const COMPACT_KEY = 'CLAUDE_CODE_AUTO_COMPACT_WINDOW'
const COMPACT_DEFAULT = '250000'
const COMPACT_OURS = ['200000', COMPACT_DEFAULT] // 200000 was written unasked before the question existed
function envValue(file) {
  try { return (JSON.parse(fs.readFileSync(file, 'utf8')).env || {})[COMPACT_KEY] || null } catch { return null }
}
function ownCompact(root) {
  if (process.env[COMPACT_KEY]) return { value: process.env[COMPACT_KEY], where: 'environment variable' }
  const places = [[path.join(os.homedir(), '.claude', 'settings.json'), '~/.claude/settings.json'], [path.join(root, '.claude', 'settings.local.json'), '.claude/settings.local.json']]
  for (const [file, where] of places) { const value = envValue(file); if (value) return { value, where } }
  const project = envValue(path.join(root, '.claude', 'settings.json'))
  if (project && !COMPACT_OURS.includes(String(project))) return { value: project, where: '.claude/settings.json' }
  return null
}
/** Applies the choice to settings.env; returns the summary line. `compact`: a number string, 'off', or { own }. */
function applyCompact(env, compact) {
  const ours = COMPACT_OURS.includes(String(env[COMPACT_KEY]))
  if (compact.own) {
    if (ours && compact.own.where !== '.claude/settings.json') delete env[COMPACT_KEY]
    return `auto-compact window: your ${compact.own.value} (${compact.own.where}) — left as is`
  }
  if (compact === 'leave') { // the installer asks nothing and writes nothing — project-setup offers the window
    return 'auto-compact window: not set by the installer — project-setup offers it (or --compact <n|off>)'
  }
  if (compact === 'off') { // reached only by the explicit --compact off
    delete env[COMPACT_KEY]
    return 'auto-compact window: Claude Code default (not set by Forma)'
  }
  env[COMPACT_KEY] = compact
  return `auto-compact window: ${compact} (.claude/settings.json; change it with --compact <n|off>)`
}

function mergeClaudeSettings(root, compact) {
  const file = path.join(root, '.claude', 'settings.json')
  let s = {}
  if (fs.existsSync(file)) {
    try { s = JSON.parse(fs.readFileSync(file, 'utf8')) } catch { throw new Error(`.claude/settings.json is not valid JSON — fix it by hand and rerun`) }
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
        const command = name.endsWith('.cjs') ? `node .claude/hooks/${name}` : `bash .claude/hooks/${name}`
        if (name.endsWith('.cjs')) {
          const legacy = `bash .claude/hooks/${name.replace(/\.cjs$/, '.sh')}`
          group.hooks = group.hooks.filter((x) => x.command !== legacy)
        }
        if (group.hooks.some((x) => x.command === command)) continue
        const entry = { type: 'command', command }
        if (timeout) entry.timeout = timeout
        group.hooks.push(entry)
      }
    }
  }
  // The spend hooks live in scripts/, not hooks/ (Contract 5): the SubagentStop recorder and the
  // SessionEnd session-spend line are merged as plain commands, not as hook-file entries.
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
function installClaude(root, protectedPaths, compact) {
  const A = path.join(ADAPTERS, 'claude')
  const C = path.join(root, '.claude')
  const skip = (d) => protectedPaths.has(path.resolve(d))
  copyFile(path.join(A, 'forma-adapter.cjs'), path.join(C, 'forma-adapter.cjs')) // core/adapter boundary: the core finds it by file name
  copyFile(path.join(A, 'verify-profile.cjs'), path.join(C, 'verify-profile.cjs')) // install verify profile: the core finds it via the manifest
  copyFile(path.join(A, 'permission-levels.json'), path.join(C, 'permission-levels.json')) // access levels read by scripts/permissions-level.cjs
  copyTree(path.join(A, 'rules'), path.join(C, 'rules'))
  copyTree(path.join(A, 'agents'), path.join(C, 'agents'))
  copyTree(path.join(A, 'hooks'), path.join(C, 'hooks'))
  for (const f of fs.readdirSync(path.join(C, 'hooks'))) {
    if (f.endsWith('.sh')) try { fs.chmodSync(path.join(C, 'hooks', f), 0o755) } catch { /* exec bits cannot be set on filesystems without chmod (Windows) — bash will run the hook */ }
  }
  copyTree(path.join(A, 'scripts'), path.join(C, 'scripts'), { skip })
  copyTree(path.join(A, 'skills'), path.join(C, 'skills'), { skip })
  // interview delivered from the core — a copy, no edits
  copyTree(path.join(CORE, 'skills'), path.join(C, 'skills'), { skip })
  copyTree(path.join(A, 'dashboard'), path.join(root, '.forma', 'dashboard'))
  const compactLine = mergeClaudeSettings(root, compact)
  const rootClaude = path.join(root, 'CLAUDE.md')
  const warn = fs.existsSync(rootClaude)
    ? 'CLAUDE.md found in the root — it shadows reading AGENTS.md; move anything unique into .claude/rules/claude-8.md and delete it'
    : null
  return { warn, compactLine }
}

// ---------- templates ----------
function listTemplates() {
  if (!fs.existsSync(TEMPLATES)) return []
  return fs.readdirSync(TEMPLATES, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('_') && !e.name.startsWith('.'))
    .map((e) => {
      const tDir = path.join(TEMPLATES, e.name)
      let title = ''
      const mf = path.join(tDir, 'template.json')
      if (fs.existsSync(mf)) {
        try { title = String(JSON.parse(fs.readFileSync(mf, 'utf8')).description || '') } catch { /* ignore */ }
      }
      if (!title) {
        const readme = path.join(tDir, 'README.md')
        if (fs.existsSync(readme)) title = (fs.readFileSync(readme, 'utf8').split(/\r?\n/).find((l) => l.trim() && !l.startsWith('#')) || '').trim()
      }
      return { name: e.name, title: title.slice(0, 110) }
    })
}
function readProjectTemplate(root) {
  const f = projectFile(root, 'PROJECT.md')
  if (!fs.existsSync(f)) return null
  const name = i18n.rowValue(i18n.reader(fs.readFileSync(f, 'utf8')).table('template'), 'name')
  const value = name && name.trim()
  return value && value !== '—' && value !== '\u043d\u0435\u0442' && value !== 'none' ? value : null
}
function isManifestTemplate(name) {
  const tDir = path.join(TEMPLATES, name)
  return fs.existsSync(path.join(tDir, 'template.json'))
    || (!fs.existsSync(path.join(tDir, 'skills', name, 'template'))
      && (fs.existsSync(path.join(tDir, 'ROUTE.md')) || fs.existsSync(path.join(tDir, 'extensions'))))
}
function templateFiles(name) {
  // what a template puts into the project: [source, path in the project]
  const tDir = path.join(TEMPLATES, name)
  const out = []
  const add = (src, dst) => {
    for (const rel of walk(src, { symlinks: true })) out.push([path.join(src, rel), path.join(dst, rel)])
  }
  if (isManifestTemplate(name)) {
    if (fs.existsSync(path.join(tDir, 'ROUTE.md'))) out.push([path.join(tDir, 'ROUTE.md'), path.join('project', 'config', 'ROUTE.md')])
    if (fs.existsSync(path.join(tDir, 'project'))) add(path.join(tDir, 'project'), 'project')
    if (fs.existsSync(path.join(tDir, 'goals'))) add(path.join(tDir, 'goals'), path.join('project', 'goals'))
    if (fs.existsSync(path.join(tDir, 'config'))) add(path.join(tDir, 'config'), path.join('project', 'config'))
    if (fs.existsSync(path.join(tDir, 'mcp.json'))) out.push([path.join(tDir, 'mcp.json'), path.join('project', 'config', 'template-mcp.json')])
    if (fs.existsSync(path.join(tDir, 'extensions'))) add(path.join(tDir, 'extensions'), path.join(extensions.ROOT_DIR, 'template'))
    return out
  }
  const T = path.join(tDir, 'skills')
  const own = path.join(T, name, 'template')
  add(path.join(own, 'project'), 'project')
  add(path.join(own, 'scripts'), path.join('.claude', 'scripts'))
  // the template's own skill: SKILL.md and template/mcp.json lie down into .claude/skills/<name>/
  // (mcp.json is data next to the skill - it connects nothing by itself, the SKILL.md step 5b semantics)
  if (fs.existsSync(path.join(T, name, 'SKILL.md'))) out.push([path.join(T, name, 'SKILL.md'), path.join('.claude', 'skills', name, 'SKILL.md')])
  if (fs.existsSync(path.join(own, 'mcp.json'))) out.push([path.join(own, 'mcp.json'), path.join('.claude', 'skills', name, 'mcp.json')])
  // the template's Run roles: .claude/agents/run/ - the names are recorded in .claude/project-layer.txt
  const runDir = path.join(own, 'agents', 'run')
  if (fs.existsSync(runDir)) {
    for (const e of fs.readdirSync(runDir, { withFileTypes: true })) {
      if (e.isFile() && /\.md$/.test(e.name)) out.push([path.join(runDir, e.name), path.join('.claude', 'agents', 'run', e.name)])
    }
  }
  if (fs.existsSync(T)) {
    for (const e of fs.readdirSync(T, { withFileTypes: true })) {
      if (e.isDirectory() && e.name !== name) add(path.join(T, e.name), path.join('.claude', 'skills', e.name))
    }
  }
  return out
}
function writeExtFile(src, dst) {
  fs.mkdirSync(path.dirname(dst), { recursive: true })
  fs.copyFileSync(src, dst)
  stats.written++
  progress()
}
function installTemplate(root, name, projectCreated) {
  const runRoles = { written: [], kept: [] }
  let written = 0, kept = 0
  if (isManifestTemplate(name)) {
    const tDir = path.join(TEMPLATES, name)
    const files = templateFiles(name)
    for (const [src, rel] of files) {
      const dst = path.join(root, rel)
      const inProject = rel.split(path.sep)[0] === 'project' && !rel.startsWith(path.join(extensions.ROOT_DIR) + path.sep)
      if (!projectCreated && fs.existsSync(dst)) { keptFiles.add(dst); kept++; continue }
      if (inProject) copyFile(src, dst)
      else writeExtFile(src, dst)
      written++
    }
    extensions.sync(root)
    if (projectCreated) {
      let ver = null
      try { ver = JSON.parse(fs.readFileSync(path.join(tDir, 'template.json'), 'utf8')).version } catch { /* ignore */ }
      const f = projectFile(root, 'PROJECT.md')
      let t = fs.readFileSync(f, 'utf8')
      t = i18n.setRow(t, 'name', `\`${name}\``)
      t = i18n.setRow(t, 'source', ver ? `\`${name}@${ver}\`` : `forma template, \`${name}\``)
      t = i18n.setRow(t, 'status', '`forming with the human`')
      fs.writeFileSync(f, t)
    }
    return { written, kept, runRoles }
  }
  const T = path.join(TEMPLATES, name, 'skills')
  const own = path.join(T, name, 'template')
  const extTpl = path.join(root, extensions.ROOT_DIR, 'template')
  const layerLines = []
  // 1. project/ files
  const projSrc = path.join(own, 'project')
  if (fs.existsSync(projSrc)) {
    for (const rel of walk(projSrc, { symlinks: true })) {
      const src = path.join(projSrc, rel)
      const dst = path.join(root, 'project', rel)
      if (!projectCreated || fs.existsSync(dst)) { keptFiles.add(dst); kept++; continue }
      copyFile(src, dst); written++
    }
  }
  // 2. shared scripts and skills -> project/extensions/template/shared/ (synced to all active engines)
  const copyExtItem = (src, extRel, legacyEngineRel) => {
    const extDst = path.join(extTpl, extRel)
    const legacyDst = path.join(root, legacyEngineRel)
    if (!projectCreated && (fs.existsSync(legacyDst) || fs.existsSync(extDst))) {
      keptFiles.add(legacyDst); kept++; return false
    }
    writeExtFile(src, extDst); written++; return true
  }
  const scriptsSrc = path.join(own, 'scripts')
  if (fs.existsSync(scriptsSrc)) {
    for (const rel of walk(scriptsSrc, { symlinks: true })) {
      copyExtItem(path.join(scriptsSrc, rel), path.join('shared', 'scripts', rel), path.join('.claude', 'scripts', rel))
    }
  }
  if (fs.existsSync(path.join(T, name, 'SKILL.md'))) {
    copyExtItem(path.join(T, name, 'SKILL.md'), path.join('shared', 'skills', name, 'SKILL.md'), path.join('.claude', 'skills', name, 'SKILL.md'))
  }
  if (fs.existsSync(path.join(own, 'mcp.json'))) {
    copyExtItem(path.join(own, 'mcp.json'), path.join('shared', 'skills', name, 'mcp.json'), path.join('.claude', 'skills', name, 'mcp.json'))
  }
  if (fs.existsSync(T)) {
    for (const e of fs.readdirSync(T, { withFileTypes: true })) {
      if (!e.isDirectory() || e.name === name) continue
      const sub = path.join(T, e.name)
      for (const rel of walk(sub, { symlinks: true })) {
        copyExtItem(path.join(sub, rel), path.join('shared', 'skills', e.name, rel), path.join('.claude', 'skills', e.name, rel))
      }
    }
  }
  // 3. template Run roles -> project/extensions/template/claude/agents/run/ + .claude/project-layer.txt
  const runDir = path.join(own, 'agents', 'run')
  if (fs.existsSync(runDir)) {
    for (const e of fs.readdirSync(runDir, { withFileTypes: true })) {
      if (!e.isFile() || !/\.md$/.test(e.name)) continue
      layerLines.push('.claude/agents/run/' + e.name)
      const ok = copyExtItem(path.join(runDir, e.name), path.join('claude', 'agents', 'run', e.name), path.join('.claude', 'agents', 'run', e.name))
      if (ok) runRoles.written.push(e.name)
      else runRoles.kept.push(e.name)
    }
  }
  extensions.sync(root)
  // the template's run roles travel into .claude/project-layer.txt (the layer-4 list): the names are
  // appended, an existing line and an existing role file are never overwritten silently
  if (layerLines.length) {
    const layerPath = path.join(root, '.claude', 'project-layer.txt')
    let layer = ''
    try { layer = fs.readFileSync(layerPath, 'utf8') } catch { /* no file yet */ }
    const have = new Set(layer.split(/\r?\n/).map((l) => l.trim()).filter(Boolean))
    const add = layerLines.filter((l) => !have.has(l))
    if (add.length) {
      fs.mkdirSync(path.dirname(layerPath), { recursive: true })
      fs.writeFileSync(layerPath, layer + (layer && !layer.endsWith('\n') ? '\n' : '') + add.join('\n') + '\n')
    }
  }
  if (projectCreated) {
    const f = projectFile(root, 'PROJECT.md')
    let t = fs.readFileSync(f, 'utf8')
    // a fresh scaffold is English (translation comes later); the rows are found by anchor
    t = i18n.setRow(t, 'name', `\`${name}\``)
    t = i18n.setRow(t, 'source', `forma plugin, \`templates/${name}\``)
    t = i18n.setRow(t, 'status', '`forming with the human`')
    fs.writeFileSync(f, t)
  }
  return { written, kept, runRoles }
}

// ---------- Kanban Markdown ----------
function runCli(cli, args) {
  const extra = process.env.FORMA_EXTENSIONS_DIR ? ['--extensions-dir', process.env.FORMA_EXTENSIONS_DIR] : []
  const win = process.platform === 'win32'
  const all = [...extra, ...args]
  // Windows: editor CLIs are .cmd wrappers and run only through the shell; arguments are our constants and a quoted path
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
    else lines.push(`${cli}: ${verifyInstall.colorMark(false)} failed — run manually: ${cli} --install-extension ${EXT_ID}`)
  }
  if (!found) lines.push(`No editor CLI found (${EDITOR_CLIS.join(', ')}). Install the extension yourself: code --install-extension ${EXT_ID} (or from the extensions marketplace: Kanban Markdown, LachyFS)`)
  return lines
}

// The engines the project's install manifest records — what an update refreshes when nothing is named.
// An id dormant in this release (core/engines.json) or unknown to this installer is skipped with a note,
// not an error; claude lands anyway (the unshift in chooseEngines enforces the core). `all` without a
// manifest — a first install — takes every active engine; without it the claude default stands.
function manifestEngines(root, all) {
  let ids = []
  try { ids = (verifyInstall.readManifest(root).engines || []).map((e) => e && e.id).filter(Boolean) } catch { /* no manifest: a first install */ }
  if (!ids.length) return all
    ? { engines: ACTIVE_ENGINES.map((e) => e.id).join(','), fromManifest: false, notes: ['--all: no install manifest — every active engine of this release'] }
    : { engines: null, fromManifest: false, notes: [] }
  const notes = []
  const kept = ids.filter((id) => {
    if (DORMANT.includes(id)) { notes.push(`engine ${id}: recorded in the manifest, dormant in this release — skipped (wake it in core/engines.json)`); return false }
    if (!ENGINE_ROWS.some((x) => x.id === id)) { notes.push(`engine ${id}: recorded in the manifest, unknown to this installer — skipped`); return false }
    return true
  })
  return { engines: kept.length ? kept.join(',') : null, fromManifest: true, notes }
}

/// step 1: engines — by flag (--engines wins over --all), --all or a plain update takes the set recorded in the
/// project's install manifest (a first install with --all and no manifest: every active engine), from the menu,
/// or claude by default; an unknown one exits with 2.
/// Claude Code is the default core: pre-selected as 1, cannot be deselected (the unshift below enforces it).
async function chooseEngines(o, ask, root) {
  let engines = o.engines
  if (engines && o.all) console.error('! --engines and --all together — --engines wins')
  let recorded = null
  if (!engines && (o.all || !ask)) recorded = manifestEngines(root, o.all)
  else if (ask && !engines) recorded = manifestEngines(root, false) // the Enter default on an update: the recorded set, not claude alone
  if (recorded) {
    recorded.notes.forEach((n) => console.log('! ' + n))
    engines = recorded.engines
    if (engines && recorded.fromManifest && (o.all || !ask)) console.log(`Engines: ${engines.split(',').join(', ')} — the set recorded in .forma/install-manifest.json (--engines to change)`)
  }
  if (!engines && ask) {
    console.log('\n[1/4] Engines (Claude Code is the core — selected by default):')
    ACTIVE_ENGINES.forEach((e, i) => console.log(e.id === 'claude'
      ? `  ${i + 1}. ${e.label}  ${verifyInstall.colorMark(true)} default — the core, always installed`
      : `  ${i + 1}. ${e.label}`))
    const def = recorded && recorded.engines ? recorded.engines : '1'
    const a = await ask(`Numbers to add, comma-separated (Enter — ${def === '1' ? 'Claude Code only' : def.split(',').join(', ') + ' (the recorded set)'}): `)
    engines = (a.trim() || def).split(/[\s,]+/).map((x) => (ACTIVE_ENGINES[Number(x) - 1] || {}).id || x).join(',')
  }
  engines = (engines || 'claude').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean)
  if (!engines.includes('claude')) engines.unshift('claude')
  for (const e of engines) {
    if (DORMANT.includes(e)) { console.error(`Engine ${e} is dormant in this protocol version and is not installed (core/engines.json)`); process.exit(2) }
    if (!ENGINE_ROWS.some((x) => x.id === e)) { console.error(`Unknown engine: ${e}`); process.exit(2) }
  }
  return engines
}

// step 2: template — by flag, from the menu, or none; an unknown one exits with 2
async function chooseTemplate(o, ask, templates) {
  let template = o.template
  if (!template && ask) {
    console.log('\n[2/4] Project template:')
    console.log('  0. no template — the route is worked out in the interview (default)')
    templates.forEach((t, i) => console.log(`  ${i + 1}. ${t.name}${t.title ? ' — ' + t.title : ''}`))
    const a = (await ask('Number [0]: ')).trim()
    template = !a || a === '0' ? 'none' : ((templates[Number(a) - 1] || {}).name || a)
  }
  template = template || 'none'
  if (template !== 'none' && !templates.some((t) => t.name === template)) { console.error(`No such template: ${template}. Available: ${templates.map((t) => t.name).join(', ') || '—'}`); process.exit(2) }
  return template
}

// step 3: board — by flag, from the menu, or auto
async function chooseBoard(o, ask) {
  let boardMode = o.board
  if (!boardMode && ask) {
    console.log('\n[3/4] Kanban board — the Kanban Markdown editor extension:')
    const a = (await ask('Find editors and install it? [Y/n]: ')).trim().toLowerCase()
    boardMode = a === 'n' || a === '\u043d' || a === 'no' ? 'skip' : 'auto'
  }
  return boardMode || 'auto'
}

// step 4: project document language — by flag, from the menu, or en. A language with a message catalog
// (core/i18n/messages/<code>.json) gets hook output in it; any other code is accepted: the agent translates the scaffold
// (keeping the anchors), the hooks print English.
const MESSAGES = path.join(CORE, 'i18n', 'messages')
const catalogLangs = () => fs.readdirSync(MESSAGES).filter((n) => /^[a-z]{2,3}\.json$/.test(n)).map((n) => n.slice(0, -5)).sort((x, y) => (x === 'en' ? -1 : y === 'en' ? 1 : x.localeCompare(y)))
const scaffoldLangs = () => {
  if (!fs.existsSync(SCAFFOLD)) return ['en']
  return fs.readdirSync(SCAFFOLD, { withFileTypes: true })
    .filter((e) => e.isDirectory() && /^[a-z]{2,3}$/.test(e.name))
    .map((e) => e.name)
    .sort((x, y) => (x === 'en' ? -1 : y === 'en' ? 1 : x.localeCompare(y)))
}
// the name written into PROJECT.md: the native name of a known language (from keys.json), else code
const langName = (code) => { const n = (i18n.KEYS.languages[code] || [])[0]; return n ? n[0].toUpperCase() + n.slice(1) : code }
const langDisplay = (code) => {
  const names = i18n.KEYS.languages[code] || []
  const native = names[names.length - 1]
  return native ? native[0].toUpperCase() + native.slice(1) : code
}
async function chooseLang(o, ask) {
  const bundled = scaffoldLangs()
  let lang = o.lang
  if (!lang && ask) {
    console.log('\n[4/4] Project document language:')
    bundled.forEach((id, i) => console.log(`  ${i + 1}. ${langName(id)}${id === 'en' ? ' (default)' : ' (bundled scaffold)'}`))
    console.log('  or type another language code (fr, de, ...): installs English scaffold, agent translates after install')
    const a = (await ask('Number or code [1]: ')).trim()
    lang = !a ? 'en' : (bundled[Number(a) - 1] || a)
  }
  lang = String(lang || 'en').toLowerCase()
  if (!/^[a-z]{2,3}$/.test(lang)) { console.error(`Language not supported: ${lang}. Use a language code such as ${bundled.join(', ')}, fr, de`); process.exit(2) }
  return lang
}

// Project language: a field in PROJECT.md and, for non-bundled languages, a "translation pending" marker — the agent translates, not the installer.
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

// Paths the project template already wrote per project/config/PROJECT.md: the core does not overwrite them.
function protectedTemplatePaths(root, existingTemplate) {
  const protectedPaths = new Set()
  if (existingTemplate && fs.existsSync(path.join(TEMPLATES, existingTemplate))) {
    for (const [, rel] of templateFiles(existingTemplate)) protectedPaths.add(path.resolve(root, rel))
  }
  return protectedPaths
}

// Codex (beta): .codex/ and the .agents/skills mirror from the adapter; the project config.toml is not overwritten (it holds the project MCP);
// then sync-codex --apply rebuilds roles and the mirror from .claude/ (Claude Code must be installed).
function installCodex(root, protectedPaths) {
  const A = path.join(ADAPTERS, 'codex')
  const skip = (d) => protectedPaths.has(path.resolve(d))
  const cfg = path.join(root, '.codex', 'config.toml')
  const hadCfg = fs.existsSync(cfg)
  copyTree(path.join(A, '.codex'), path.join(root, '.codex'), { skip: (d) => skip(d) || (hadCfg && path.resolve(d) === path.resolve(cfg)) })
  copyTree(path.join(A, '.agents', 'skills'), path.join(root, '.agents', 'skills'), { skip })
  const out = ['Codex (beta): .codex/ (roles, agents, hooks, tests, §8) and .agents/skills — installed' + (hadCfg ? '; project config.toml kept' : '')]
  const sync = path.join(root, '.codex', 'scripts', 'sync-codex.cjs')
  if (!fs.existsSync(path.join(root, '.claude', 'agents'))) {
    out.push('  ! .claude/agents not found — install Claude Code (--engines claude,codex), then: node .codex/scripts/sync-codex.cjs --apply --plugin <skills/forma>')
  } else {
    const r = require('child_process').spawnSync(process.execPath, [sync, '--apply', '--root', root, '--plugin', SKILL], { encoding: 'utf8' })
    out.push(r.status === 0 ? '  sync-codex --apply: roles and skills mirror built' : '  ! sync-codex --apply exited with code ' + r.status + ': ' + ((r.stdout || '') + (r.stderr || '')).trim().split(/\r?\n/).slice(-3).join(' | '))
  }
  return out
}

function mergeGeminiHooks(root, src) {
  const dst = path.join(root, '.agents', 'hooks.json')
  if (!fs.existsSync(src)) return
  if (!fs.existsSync(dst)) {
    copyFile(src, dst, { overwrite: false })
    return
  }
  let s = {}, d = {}
  try { s = JSON.parse(fs.readFileSync(src, 'utf8')) } catch { return }
  try { d = JSON.parse(fs.readFileSync(dst, 'utf8')) } catch { return }
  let changed = false
  for (const [hookId, spec] of Object.entries(s)) {
    if (!d[hookId]) {
      d[hookId] = spec
      changed = true
    }
  }
  if (changed) {
    fs.mkdirSync(path.dirname(dst), { recursive: true })
    fs.writeFileSync(dst, JSON.stringify(d, null, 2) + '\n', 'utf8')
  }
}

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
function keepExistingTree(dir) {
  if (!fs.existsSync(dir)) return
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, e.name)
    if (e.isDirectory()) keepExistingTree(abs)
    else if (e.isFile()) keptFiles.add(abs)
  }
}

// Gemini (beta, Antigravity): §8 wrapper, plugin, node roles; mcp_config.json is an empty stub, an existing one is not touched.
// Skills are not laid here: the adapter declares the core canon .forma/skills, which the core step lays on every install.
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

function installGemini(root) {
  const A = path.join(ADAPTERS, 'gemini')
  const P = path.join(root, '.agents', 'plugins', 'forma')
  copyTree(path.join(A, 'rules'), path.join(root, '.agents', 'rules'))
  copyFile(path.join(A, 'forma-adapter.cjs'), path.join(root, '.agents', 'forma-adapter.cjs'))
  copyFile(path.join(A, 'verify-profile.cjs'), path.join(root, '.agents', 'verify-profile.cjs'))
  copyTree(path.join(A, 'tests'), path.join(root, '.agents', 'tests')) // test-gemini-adapter.cjs: adapter-conformance.cjs looks for it here
  if (fs.existsSync(path.join(A, 'scripts'))) {
    copyTree(path.join(A, 'scripts'), path.join(root, '.agents', 'scripts'))
  }
  if (fs.existsSync(path.join(A, 'hooks'))) {
    copyTree(path.join(A, 'hooks'), path.join(root, '.agents', 'hooks'))
  }
  if (fs.existsSync(path.join(A, 'hooks.json'))) {
    mergeGeminiHooks(root, path.join(A, 'hooks.json'))
  }
  copyFile(path.join(A, 'plugin.json'), path.join(P, 'plugin.json'))
  copyTree(path.join(A, 'agents'), path.join(P, 'agents'))
  copyFile(path.join(A, 'mcp_config.json'), path.join(P, 'mcp_config.json'), { overwrite: false })
  if (fs.existsSync(path.join(A, 'mcp_config.json'))) {
    copyFile(path.join(A, 'mcp_config.json'), path.join(root, '.agents', 'mcp_config.json'), { overwrite: false })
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
    'Gemini (Antigravity): .agents/rules, .agents/tests, .agents/plugins/forma (roles, plugin.json) — installed',
    `  ui: ${dashNote}`,
  ]
}

// ZCode: .zcode/ adapter, rules, agents, tests, scripts. Skills are not laid here: the zcode and gemini adapters
// declare .forma/skills (the engine-neutral core canon) and read it natively, and the core step of every install
// lays that canon first. The .agents/skills mirror is Codex's consumer path - installCodex lays it for codex.
// Roles are regenerated from .claude/agents so the mirror matches the reference actually installed, not the shipped snapshot.
// Machine state (.state/) is never shipped — it belongs to the host, not to the protocol.
// The role mirror (.zcode/agents) is generated from .claude/agents by the shipped gen-roles script.
// A fresh install has no host model catalog yet: gen-roles confirms every node address against
// project/config/model-snapshot.txt. Seed that file from the zone's own declaration so the install
// completes; an existing (host-scanned) catalog is never overwritten.
function ensureZcodeModelSnapshot(root) {
  const snap = path.join(root, 'project', 'config', 'model-snapshot.txt')
  if (fs.existsSync(snap)) return
  let adapter = null
  try {
    adapter = require(path.join(root, '.zcode', 'forma-adapter.cjs'))
  } catch {
    return
  }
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
    ? '  gen-roles: role mirror rebuilt from .claude/agents' + (why ? ` — ${why}` : '')
    : '  ! gen-roles exited with code ' + r.status + ': ' + ((r.stdout || '') + (r.stderr || '')).trim().split(/\r?\n/).slice(-3).join(' | ')
}
function installZCode(root) {
  const A = path.join(ADAPTERS, 'zcode')
  const Z = path.join(root, '.zcode')
  copyFile(path.join(A, 'forma-adapter.cjs'), path.join(Z, 'forma-adapter.cjs'))
  copyFile(path.join(A, 'verify-profile.cjs'), path.join(Z, 'verify-profile.cjs')) // install verify profile: the core finds it via the manifest
  copyFile(path.join(A, 'config.json'), path.join(Z, 'config.json')) // workspace hooks: SessionStart (gate, backlog), PreToolUse/Bash (guard), UserPromptSubmit (phrase listener)
  copyTree(path.join(A, 'rules'), path.join(Z, 'rules'))
  copyTree(path.join(A, 'tests'), path.join(Z, 'tests'))
  copyTree(path.join(A, 'scripts'), path.join(Z, 'scripts'))
  copyTree(path.join(A, 'agents'), path.join(Z, 'agents'))
  const pluginsSrc = path.join(A, 'plugins')
  const pluginsDst = path.join(Z, 'plugins')
  copyTree(pluginsSrc, pluginsDst, { skip: (d) => path.basename(d) === 'forma-dashboard' && path.dirname(d) === pluginsDst })
  const zDashSrc = path.join(pluginsSrc, 'forma-dashboard')
  const zDashDst = path.join(pluginsDst, 'forma-dashboard')
  const zDashPkg = path.join(zDashDst, '.zcode-plugin', 'plugin.json')
  const zDashNote = pluginDowngradeReason(zDashPkg, path.join(zDashSrc, '.zcode-plugin', 'plugin.json'))
  if (zDashNote) {
    keepExistingTree(zDashDst)
  } else {
    copyTree(zDashSrc, zDashDst)
    try {
      const pj = JSON.parse(fs.readFileSync(zDashPkg, 'utf8'))
      pj.formaProtocolVersion = VERSION
      fs.writeFileSync(zDashPkg, JSON.stringify(pj, null, 2) + '\n', 'utf8')
    } catch { /* keep custom zcode plugin manifest */ }
    const zDashCfg = path.join(zDashDst, 'config.json')
    if (fs.existsSync(zDashCfg)) keptFiles.add(zDashCfg)
  }
  copyTree(path.join(A, 'hooks'), path.join(Z, 'hooks')) // the deletion guard and the phrase listener (project hooks: the human grants trust)
  const out = ['ZCode: .zcode/rules, .zcode/tests, .zcode/scripts, .zcode/agents, .zcode/hooks, .zcode/plugins (forma-hooks, forma-dashboard) — installed (skills are read from the core .forma/skills)']
  if (zDashNote) out.push(`  plugins/forma-dashboard kept (${zDashNote})`)
  if (fs.existsSync(path.join(root, '.claude', 'agents'))) out.push(rebuildZcodeRoles(root))
  else out.push('  ! .claude/agents not found — roles ship as installed; install Claude Code, then run: node .zcode/scripts/gen-roles.cjs')
  return out
}

// Qoder: the adapter, its §8, the guard hooks and the role catalog; settings.json is merged, so a project's
// own SessionStart or command hooks survive an update. The catalog is regenerated from .claude/agents when
// that reference is installed, otherwise the shipped snapshot is kept.
const QODER_HOOKS = {
  PreToolUse: [{ matcher: 'Bash', hooks: ['guard-destructive.cjs'] }, { matcher: 'Write|Edit', hooks: ['guard-cards.cjs'] }],
  UserPromptSubmit: [{ hooks: ['unlock-delete.cjs', 'names-context.cjs'] }],
}
function mergeQoderSettings(root) {
  const file = path.join(root, '.qoder', 'settings.json')
  let s = {}
  if (fs.existsSync(file)) {
    try { s = JSON.parse(fs.readFileSync(file, 'utf8')) } catch { throw new Error('.qoder/settings.json is not valid JSON — fix it by hand and rerun') }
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
    ? '  gen-roles: role catalog rebuilt from .claude/agents' + (why ? ` — ${why}` : '')
    : '  ! gen-roles exited with code ' + r.status + ': ' + ((r.stdout || '') + (r.stderr || '')).trim().split(/\r?\n/).slice(-3).join(' | ')
}
function installQoder(root) {
  const A = path.join(ADAPTERS, 'qoder')
  const Q = path.join(root, '.qoder')
  copyFile(path.join(A, 'forma-adapter.cjs'), path.join(Q, 'forma-adapter.cjs'))
  copyFile(path.join(A, 'verify-profile.cjs'), path.join(Q, 'verify-profile.cjs')) // install verify profile: the core finds it via the manifest
  copyTree(path.join(A, 'rules'), path.join(Q, 'engine'))
  copyTree(path.join(A, 'hooks'), path.join(Q, 'engine', 'hooks'))
  copyTree(path.join(A, 'scripts'), path.join(Q, 'engine', 'scripts'))
  copyTree(path.join(A, 'tests'), path.join(Q, 'tests'))
  copyTree(path.join(A, 'agents'), path.join(Q, 'engine', 'agents'))
  copyTree(path.join(A, 'skills'), path.join(Q, 'skills'))
  const out = ['Qoder: .qoder/forma-adapter.cjs, .qoder/engine (section 8, guards, scripts, agents), .qoder/skills, .qoder/tests — installed', '  ' + mergeQoderSettings(root)]
  if (fs.existsSync(path.join(root, '.claude', 'agents'))) out.push(rebuildQoderRoles(root))
  else out.push('  ! .claude/agents not found — the shipped role catalog is kept; install Claude Code, then run: node .qoder/engine/scripts/gen-roles.cjs')
  return out
}

// DSH (DeepSeek Harness): the adapter, its §8, scripts, tests, the standalone role catalog and the host
// plugin package. The catalog (adapters/dsh/agents) ships with the release and needs no other engine zone;
// when the .claude/agents reference is installed, the shipped gen-roles script refreshes the catalog from
// it (--from-claude), otherwise it syncs the catalog's frontmatter with the zone adapter autonomously.
// The plugin package (.dsh/plugins/forma-dashboard) is the full dashboard host bundle: the downgrade guard
// keeps a newer or dev-locked tree as it is, otherwise the tree is refreshed, the release version is stamped
// into its package.json and the MCP client row (absolute server path and install root) is appended to its
// cordis.patch.yml - the generated row lives only in the zone copy, never in the shipped source. The kept
// files stay registered as owned so the foreign-file cleaner does not archive them. The installer never
// touches a DSH profile: installing the package into the profile is the human's step, printed at the end.
function rebuildDshRoles(root, why) {
  const fromClaude = fs.existsSync(path.join(root, '.claude', 'agents'))
  const args = [path.join(root, '.dsh', 'scripts', 'gen-roles.cjs')]
  if (fromClaude) args.push('--from-claude')
  const r = spawnSync(process.execPath, args, { encoding: 'utf8' })
  return r.status === 0
    ? '  gen-roles: role catalog synced' + (fromClaude ? ' from .claude/agents' : ' with the zone adapter') + (why ? ` — ${why}` : '')
    : '  ! gen-roles exited with code ' + r.status + ': ' + ((r.stdout || '') + (r.stderr || '')).trim().split(/\r?\n/).slice(-3).join(' | ')
}
// The zone copy of the plugin patch gets the generated MCP client row: the shipped patch carries only the
// plugin's own row, because the row's absolute paths are install state - they are written here, into the
// laid copy, and never into the release source. Idempotent: a copy that already carries the row is left.
function appendDshMcpRow(patchFile, dashDst, root) {
  if (!fs.existsSync(patchFile)) return
  const text = fs.readFileSync(patchFile, 'utf8')
  if (text.includes('id: forma-mind-mcp')) return
  const server = path.join(dashDst, 'server.mjs').split(path.sep).join('/')
  const rootPath = path.resolve(root).split(path.sep).join('/')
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
}
function installDsh(root) {
  const A = path.join(ADAPTERS, 'dsh')
  const D = path.join(root, '.dsh')
  copyFile(path.join(A, 'forma-adapter.cjs'), path.join(D, 'forma-adapter.cjs'))
  copyFile(path.join(A, 'verify-profile.cjs'), path.join(D, 'verify-profile.cjs')) // install verify profile: the core finds it via the manifest
  copyTree(path.join(A, 'rules'), path.join(D, 'rules'))
  copyTree(path.join(A, 'scripts'), path.join(D, 'scripts'))
  copyTree(path.join(A, 'tests'), path.join(D, 'tests'))
  copyTree(path.join(A, 'agents'), path.join(D, 'agents')) // the standalone role catalog: DSH needs no other engine zone
  copyFile(path.join(A, 'skills', '.gitkeep'), path.join(D, 'skills', '.gitkeep')) // the native skills root exists before a project adds its own
  copyTree(path.join(CORE, 'skills'), path.join(D, 'skills')) // the canon is laid into the native root, a project's own skills stay untouched
  // The plugin package is release-owned down to the downgrade guard: a newer tree (or a dev-locked one)
  // is kept whole, otherwise the shipped tree is laid, stamped with this release's version and given the
  // generated MCP row. The plugin is installed into the DSH profile by the human, not here.
  const dashSrc = path.join(A, 'plugins', 'forma-dashboard')
  const dashDst = path.join(D, 'plugins', 'forma-dashboard')
  const dashPkg = path.join(dashDst, 'package.json')
  const dashNote = pluginDowngradeReason(dashPkg, path.join(dashSrc, 'package.json'))
  if (dashNote) {
    keepExistingTree(dashDst)
  } else {
    copyTree(dashSrc, dashDst)
    try {
      const pj = JSON.parse(fs.readFileSync(dashPkg, 'utf8'))
      pj.formaProtocolVersion = VERSION
      fs.writeFileSync(dashPkg, JSON.stringify(pj, null, 2) + '\n', 'utf8')
    } catch { /* keep custom plugin manifest */ }
    appendDshMcpRow(path.join(dashDst, 'cordis.patch.yml'), dashDst, root)
  }
  // Every shipped package file is registered as owned, so the foreign-file cleaner never moves it out.
  claimBundle(dashSrc, dashDst)
  const extras = bundleExtras(dashSrc, dashDst)
  const out = ['DeepSeek Harness: .dsh/rules, .dsh/scripts, .dsh/tests, .dsh/agents, .dsh/plugins/forma-dashboard (host plugin package) - installed']
  if (dashNote) out.push(`  plugins/forma-dashboard kept (${dashNote})`)
  if (extras.length) out.push(`  ! .dsh/plugins/forma-dashboard has ${extras.length} local file(s) the release does not ship - kept as they are (node_modules and local edits stay); first: ${extras.slice(0, 3).join(', ')}`)
  out.push(rebuildDshRoles(root))
  out.push('  checks: node .forma/dashboard/lib/engines.cjs check dsh; node .dsh/tests/test-dsh-adapter.cjs; node .dsh/verify-profile.cjs --check')
  out.push('  plugin: install the host plugin package into the DSH profile - plugin_manager install_bundle ' + dashDst)
  return out
}

// The files under dst that the release does not ship (a dependency tree or a local addition) - kept by an
// update and named in the report. node_modules and the session cache are skipped.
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
  const walk = (base, rel) => {
    for (const entry of fs.readdirSync(rel ? path.join(base, rel) : base, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name === '.sessions') continue
      const r = rel ? rel + '/' + entry.name : entry.name
      if (entry.isDirectory()) walk(base, r)
      else if (!mine.has(r)) extras.push(r)
    }
  }
  walk(dst, '')
  return extras.sort()
}


// The bundle's shipped files are owned whether this pass wrote or kept them: the recipe is the source file
// list, so a node_modules tree or a local edit the copy left alone is not mistaken for a foreign file later.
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

// The gemini generator rewrites the roles its plan names and leaves a mirror file whose source role was
// removed from .claude/agents. The mirror belongs to the zone, so the stale .md files are removed here.
// The expected set is the generator's plan plus the roles the release itself ships for this engine (the
// gemini zone carries its own engine-specific profiles, e.g. run-dsh-plugin.md, that no source role names).
function cleanStaleGeminiRoles(root, gen, shippedDir) {
  let plan
  try { plan = gen.planAll(root) } catch { return 0 }
  if (!plan || !shippedDir || !fs.existsSync(shippedDir)) return 0
  const mirror = path.join(root, '.agents', 'plugins', 'forma', 'agents')
  if (!fs.existsSync(mirror)) return 0
  const expected = new Set(plan.map((e) => path.resolve(root, e.destRel)))
  const walk = (dir, relBase) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name)
      const rel = relBase ? path.join(relBase, entry.name) : entry.name
      if (entry.isDirectory()) { walk(abs, rel); continue }
      if (/\.md$/.test(entry.name)) expected.add(path.resolve(mirror, rel))
    }
  }
  walk(shippedDir, '')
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
// The gemini mirror generator lives in the claude adapter's tree (it reads .claude/agents as the reference);
// it has no CLI, so it is called through require. A stale mirror file is removed after the rewrite.
function rebuildGeminiRoles(root, gen, why) {
  const r = spawnSync(process.execPath, ['-e', 'require(process.argv[1]).applyAll(process.argv[2])', gen, root], { encoding: 'utf8' })
  if (r.status !== 0) return '  ! gemini roles exited with code ' + r.status + ': ' + ((r.stdout || '') + (r.stderr || '')).trim().split(/\r?\n/).slice(-3).join(' | ')
  let genModule = null
  try { genModule = require(gen) } catch { /* the spawn reported the failure first */ }
  const shipped = path.join(ADAPTERS, 'gemini', 'agents')
  const removed = genModule ? cleanStaleGeminiRoles(root, genModule, shipped) : 0
  // The generated mirror is forma's output: protect every remaining .md from the foreign-file cleaner,
  // which otherwise sees a role the release does not ship (a project extension's on-demand role) as foreign.
  const mirror = path.join(root, '.agents', 'plugins', 'forma', 'agents')
  if (fs.existsSync(mirror)) {
    const keep = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const abs = path.join(dir, entry.name)
        if (entry.isDirectory()) { keep(abs); continue }
        if (/\.md$/.test(entry.name)) keptFiles.add(abs)
      }
    }
    keep(mirror)
  }
  return '  gemini roles: mirror rebuilt from .claude/agents' + (removed ? ` (${removed} stale removed)` : '') + (why ? ` — ${why}` : '')
}
function rebuildCodexRoles(root, why) {
  const r = spawnSync(process.execPath, [path.join(root, '.codex', 'scripts', 'sync-codex.cjs'), '--apply', '--root', root, '--plugin', SKILL], { encoding: 'utf8' })
  return r.status === 0
    ? '  codex roles: mirror rebuilt from .claude/agents' + (why ? ` — ${why}` : '')
    : '  ! sync-codex exited with code ' + r.status + ': ' + ((r.stdout || '') + (r.stderr || '')).trim().split(/\r?\n/).slice(-3).join(' | ')
}
// The claude-bound role mirrors read .claude/agents; the DSH catalog is autonomous and syncs with or
// without that reference. An update may narrow --engines while the other zones stay on disk, and the
// template writes run roles after the engines step: the reference is the disk, so every installed
// zone's generator runs after the template. A write pass also removes a stale mirror file whose source
// role is gone (.dsh under --from-claude, .qoder, .zcode) and the gemini cleaner does the same.
function rebuildMirrors(root, why) {
  const out = []
  if (fs.existsSync(path.join(root, '.dsh', 'scripts', 'gen-roles.cjs'))) out.push(rebuildDshRoles(root, why))
  if (!fs.existsSync(path.join(root, '.claude', 'agents'))) return out
  if (fs.existsSync(path.join(root, '.zcode', 'scripts', 'gen-roles.cjs'))) out.push(rebuildZcodeRoles(root, why))
  if (fs.existsSync(path.join(root, '.qoder', 'engine', 'scripts', 'gen-roles.cjs'))) out.push(rebuildQoderRoles(root, why))
  const ggen = path.join(root, '.claude', 'scripts', 'checks', 'support', 'gen-gemini-roles.cjs')
  if (fs.existsSync(ggen) && fs.existsSync(path.join(root, '.agents', 'forma-adapter.cjs'))) out.push(rebuildGeminiRoles(root, ggen, why))
  if (fs.existsSync(path.join(root, '.codex', 'scripts', 'sync-codex.cjs'))) out.push(rebuildCodexRoles(root, why))
  return out
}

// Claude Code runs every hook as `bash .claude/hooks/<name>.sh`: without a working bash the delete guard, the card check
// and the session start all stay silent - the protocol looks installed and enforces nothing.
const NO_BASH = process.platform === 'win32'
  ? 'no working bash found: Claude Code hooks (delete guard, card check, session start) will not run. Install Git for Windows (https://git-scm.com/download/win) and rerun'
  : 'no working bash found: Claude Code hooks (delete guard, card check, session start) will not run. Install bash and rerun'
// project/extensions/ -> engine folders; the project wins on a name clash, a hand-edited copy is kept
function syncExtensions(root, report) {
  extensions.forgetOwned(root, new Set([...owned].map((p) => path.resolve(p))))
  const r = extensions.sync(root)
  if (!r.written.length && !r.drift.length && !r.removed.length) return
  report.push(`extensions: ${r.written.length} copied from project/extensions/` + (r.drift.length ? `; ! ${r.drift.length} edited by hand, kept: ${r.drift.join(', ')}` : ''))
  for (const k of r.overrides) report.push(`  override: ${k} (project replaces the engine default)`)
}
function installEngines(root, choice, protectedPaths, report) {
  for (const e of choice.engines) {
    if (e === 'claude') {
      const { warn, compactLine } = installClaude(root, protectedPaths, choice.compact)
      report.push('Claude Code: .claude/rules, agents, hooks, scripts, skills, settings.json (hooks) — synced')
      report.push('  ' + compactLine)
      if (warn) report.push('  ! ' + warn)
      if (!findBash()) report.push('  ! ' + NO_BASH)
      syncExtensions(root, report) // before Codex: sync-codex builds its roles from .claude/
    } else if (e === 'codex') {
      report.push(...installCodex(root, protectedPaths))
    } else if (e === 'gemini') {
      report.push(...installGemini(root))
    } else if (e === 'zcode') {
      report.push(...installZCode(root))
    } else if (e === 'qoder') {
      report.push(...installQoder(root))
    } else if (e === 'dsh') {
      report.push(...installDsh(root))
    }
  }
  syncExtensions(root, report)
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
    : 'capability probes: no adapter zone installed — nothing to probe')
}

// Returns the template result (or null when nothing was installed) so install() can react to what was written.
function installTemplateStep({ root, template, existingTemplate }, core, report) {
  if (template === 'none') {
    report.push(`template: ${existingTemplate ? `kept the recorded «${existingTemplate}» (the core does not overwrite its files)` : 'none (project/config/PROJECT.md, "Project template" — can be changed any time)'}`)
    return null
  }
  if (existingTemplate && existingTemplate !== template) {
    report.push(`template: project/config/PROJECT.md already records «${existingTemplate}» — not installing «${template}», project/ untouched`)
    return null
  }
  const t = installTemplate(root, template, core.projectCreated)
  let line = `template ${template}: written ${t.written}, left as is ${t.kept}${core.projectCreated ? '' : ' (project/ already existed — its template files are untouched)'}`
  if (t.runRoles.written.length) line += `; run roles written: ${t.runRoles.written.length}`
  if (t.runRoles.kept.length) line += `; run roles kept (an existing profile is not overwritten): ${t.runRoles.kept.join(', ')}`
  report.push(line)
  return t
}

// Install manifest: what the installer wrote and what must be wired for each ready engine.
function claudeExpect() {
  const hooks = []
  for (const [event, groups] of Object.entries(CLAUDE_HOOKS)) {
    for (const g of groups) for (const h of g.hooks) {
      const [name, timeout] = Array.isArray(h) ? h : [h]
      hooks.push({ event, matcher: g.matcher || '', name, ...(timeout ? { timeout } : {}) })
    }
  }
  return { hooks }
}
function geminiExpect() {
  const hooksFile = path.join(ADAPTERS, 'gemini', 'hooks.json')
  return { hooks: fs.existsSync(hooksFile) }
}
// ZCode: the adapter files laid down and where the role mirror is generated from — the profile checks the
// mirror against that reference (a regeneration is the only check that sees the mirror lag behind it).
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
// Qoder: the installed adapter files, the guard wiring and where the role catalog is generated from.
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
// DSH: the installed adapter files, the standalone role catalog and the host plugin package laid down in
// the zone. The catalog ships with the release and syncs with the zone adapter autonomously; .claude/agents
// is an optional refresh reference, not a requirement. The package is checked by its entry points only —
// its lib/ is the plugin's own business.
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
function manifestRow(id) {
  if (id === 'claude') return { id, profile: '.claude/verify-profile.cjs', expect: claudeExpect() }
  if (id === 'gemini') return { id, profile: '.agents/verify-profile.cjs', expect: geminiExpect() }
  if (id === 'zcode') return { id, profile: '.zcode/verify-profile.cjs', expect: zcodeExpect() }
  if (id === 'qoder') return { id, profile: '.qoder/verify-profile.cjs', expect: qoderExpect() }
  if (id === 'dsh') return { id, profile: '.dsh/verify-profile.cjs', expect: dshExpect() }
  return { id, note: 'not verified: no profile yet' }
}
function writeManifest(root, { engines, lang, template, projectCreated }) {
  let previous = null
  try { previous = verifyInstall.readManifest(root) } catch { /* a broken earlier manifest is recreated */ }
  const rows = engines.map((id) => manifestRow(id))
  // An update with --engines keeps the other engine zones on disk (the installer never removes
  // someone else's zone); a manifest that misses a zone it keeps cannot pass the install gate -
  // record every zone whose adapter is still present.
  for (const [id, adapter] of [
    ['gemini', '.agents/forma-adapter.cjs'],
    ['zcode', '.zcode/forma-adapter.cjs'],
    ['dsh', '.dsh/forma-adapter.cjs'],
    ['qoder', '.qoder/forma-adapter.cjs'],
  ]) {
    if (rows.some((r) => r.id === id)) continue
    if (fs.existsSync(path.join(root, adapter))) rows.push(manifestRow(id))
  }
  const manifest = verifyInstall.buildManifest(root, { owned, projectCreated, previous, engines: rows, lang, version: VERSION, line: LINE, template })
  const f = path.join(root, verifyInstall.MANIFEST)
  fs.mkdirSync(path.dirname(f), { recursive: true })
  fs.writeFileSync(f, JSON.stringify(manifest, null, 2) + '\n')
}

// Downgrade guard: an installer older than what the project already has must not roll the protocol back.
// Compared: protocol line first, then semver (a prerelease tag sorts before the release).
function parseRelease(version, line) {
  const m = /^(\d+)\.(\d+)\.(\d+)(-.+)?$/.exec(String(version || '').trim())
  return { line: Number(line) || 1, nums: m ? [m[1], m[2], m[3]].map(Number) : [0, 0, 0], pre: m && m[4] ? 1 : 0, text: String(version || '?') }
}
function compareRelease(a, b) {
  if (a.line !== b.line) return a.line < b.line ? -1 : 1
  for (let i = 0; i < 3; i++) if (a.nums[i] !== b.nums[i]) return a.nums[i] < b.nums[i] ? -1 : 1
  return a.pre === b.pre ? 0 : (a.pre ? -1 : 1)
}
function downgradeReason(root) {
  const self = parseRelease(VERSION, LINE)
  const label = (r) => `${r.text} (line ${r.line})`
  let manifest = null
  try { manifest = verifyInstall.readManifest(root) } catch { /* a broken manifest does not block */ }
  if (manifest && manifest.version) {
    const have = parseRelease(manifest.version, manifest.line)
    if (compareRelease(self, have) < 0) return `the project has Forma ${label(have)} installed, this installer is ${label(self)} — older`
  }
  const cloneDir = path.join(root, '.forma', 'protocol')
  let clone = null
  try { clone = JSON.parse(fs.readFileSync(path.join(cloneDir, 'package.json'), 'utf8')) } catch { /* no clone */ }
  if (clone && path.resolve(cloneDir) !== PKG) {
    const have = parseRelease(clone.version, clone.line)
    if (compareRelease(self, have) < 0) return `the protocol clone .forma/protocol is ${label(have)}, this installer is ${label(self)} — older. Run the installer from the clone: node .forma/protocol/bin/forma.cjs init …`
  }
  return null
}

// The version line at the end of an install: first install, update (from -> to) or a refresh of the same version.
function versionLine(before, now) {
  if (!before) return `${verifyInstall.colorMark(true)} Forma ${now} installed.`
  if (before === now) return `${verifyInstall.colorMark(true)} Forma ${now} — already this version, files refreshed.`
  return `${verifyInstall.colorMark(true)} Forma updated: ${before} → ${now}.`
}
function installedVersion(root) {
  try { return verifyInstall.readManifest(root).version || null } catch { return null }
}

// Dashboard: `ensure-running.js` starts it in the background and is safe to repeat; the real address (the port is dynamic)
// is the one the server writes to `.forma/dashboard/.cache/server.json`. Returns the address, or null if it did not come up.
const DASHBOARD_START = 'node .forma/dashboard/ensure-running.js'
function dashboardUrl(root) {
  try { return JSON.parse(fs.readFileSync(path.join(root, '.forma', 'dashboard', '.cache', 'server.json'), 'utf8')).url || null } catch { return null }
}
function startDashboard(root) {
  const script = path.join(root, '.forma', 'dashboard', 'ensure-running.js')
  if (!fs.existsSync(script)) return null
  spawnSync(process.execPath, [script], { cwd: root, stdio: 'ignore', timeout: 30000 })
  for (let i = 0; i < 300; i++) { // up to ~30 s for the server to write its address (a loaded machine boots slower)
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
    console.log(`Dashboard did not start in time — start it by hand: ${DASHBOARD_START}`)
    return
  }
  const known = dashboardUrl(root)
  console.log(`Dashboard: ${DASHBOARD_START}  (starts it in the background${known ? `; last address: ${known}` : '; the link is then in .forma/dashboard/.cache/server.json, usually http://localhost:5050/'})`)
}

// Install integrity check: red on the main engine stops; secondary engines only warn.
// The verify behavior layer runs the start hook (the gate) — the gate must not open the setup card here:
// a card belongs to a real session start, where the human is present (setup-card.cjs honors the marker).
function printVerify(root) {
  process.env.FORMA_SUPPRESS_SETUP_CARD = '1'
  let ok
  try {
    const res = verifyInstall.verify(root)
    console.log('Install integrity (node .forma/verify/verify-install.cjs): ' + verifyInstall.format(res))
    ok = res.ok
  } finally { delete process.env.FORMA_SUPPRESS_SETUP_CARD }
  return ok
}

// install: core, engines, template, board; returns the report lines and the board result
function install(root, choice) {
  const existingTemplate = readProjectTemplate(root)
  const protectedPaths = protectedTemplatePaths(root, existingTemplate)
  const core = installCore(root, protectedPaths, choice.lang)
  const report = []
  report.push(adoptStep(root, choice.adopt))
  report.push(`core: AGENTS.md, .forma/manual/, .forma/board/, .forma/skills/, .forma/dashboard/ synced; .forma/living/ — missing files added; board .devtool/features/ — ${core.boardState}; project/ — ${core.projectState}`)
  installEngines(root, choice, protectedPaths, report)
  const templateResult = installTemplateStep({ root, template: choice.template, existingTemplate }, core, report)
  // Engines (and their role mirrors) run before the template, so the run roles the template just wrote into
  // .claude/agents/run/ are not in a mirror yet - and a narrowing update leaves zones on disk that this
  // pass did not reinstall. Rebuild every installed mirror from the reference; the write pass also removes
  // a stale mirror file whose role is no longer in .claude/agents (the fixture: .dsh/agents/plumb-old.md).
  report.push(...rebuildMirrors(root, templateResult && templateResult.runRoles.written.length
    ? `the template wrote ${templateResult.runRoles.written.length} run roles after the first rebuild`
    : null))
  // Foreign files in the engine folders: everything is written by now (engines, extensions, template, every
  // role mirror rebuilt last), so any file in the managed subfolders that this pass did not write, is not a project
  // extension copy, is not a file of the recorded template, is protected or is absent from the previous manifest
  // is foreign — it moves into project/source/engine-archive-<stamp>/ (scripts/layout/clean-engine-files.cjs,
  // journal with a rollback command). The zcode mirror zone is classified by the regeneration, not by ownership:
  // a mirror whose source was just archived follows it out.
  if (choice.archiveForeign !== false) {
    const extensionPaths = new Set(extensions.sources(root).map((s) => path.resolve(root, s.dst)))
    const mirrors = [{ target: '.zcode/agents', genScript: '.zcode/scripts/gen-roles.cjs' },
                     { target: '.qoder/engine/agents', genScript: '.qoder/engine/scripts/gen-roles.cjs' },
                     { target: '.dsh/agents', genScript: '.dsh/scripts/gen-roles.cjs' }]
    const writtenOrKept = new Set([...owned, ...keptFiles]) // a kept live edit is not a stale forma file
    // the recorded template's files are forma's even when the template step did not run this pass (--yes keeps
    // the recorded template): the same set the engines are told not to overwrite, no scan zones of its own
    const clean = cleanEngineFiles(root, { owned: writtenOrKept, extensionPaths, templatePaths: protectedPaths, mirrors })
    report.push(clean.report)
    if (clean.rollbackCmd) report.push(`  undo: ${clean.rollbackCmd}`)
  }
  if (core.projectCreated) {
    const n = applyLanguage(root, choice.lang)
    const isBundled = choice.lang === 'en' || fs.existsSync(path.join(SCAFFOLD, choice.lang))
    report.push(isBundled
      ? (choice.lang === 'en' ? 'document language: English' : `document language: ${langName(choice.lang)} (bundled scaffold)`)
      : `document language: ${langName(choice.lang)} — translation awaits the agent: ${n} files (.forma/translation-pending.json; step in SKILL.md "Scaffold translation")${catalogLangs().includes(choice.lang) ? '' : `; no message catalog for "${choice.lang}": hook messages stay English (add core/i18n/messages/${choice.lang}.json)`}`)
  } else if (choice.lang !== 'en') report.push('language: project/ already existed — not translated (language is chosen on first install only)')
  // The speech register map is project data (epic names come from this project's own config), so it is built
  // here, after the language is in place, and never shipped as a file. An existing map is the human's edit:
  // a rerun heals a missing one only. Written outside `owned`, so it stays out of the install manifest.
  if (i18n.projectMdPath(root)) registers.write(root)
  writeManifest(root, { engines: choice.engines, lang: choice.lang, template: choice.template === 'none' ? (existingTemplate || 'none') : choice.template, projectCreated: core.projectCreated })
  return { report, boardLines: board(choice.boardMode) }
}

// The auto-compact window is not the installer's question anymore: project-setup offers it at setup,
// next to the cycle thresholds; `--compact` remains the explicit path. The human's own value always wins.
function chooseCompact(o, root, engines) {
  if (!engines.includes('claude')) return 'off'
  const flag = o.compact ? String(o.compact).trim().toLowerCase() : null
  if (flag && flag !== 'off' && !/^[1-9]\d{4,6}$/.test(flag)) {
    console.error(`--compact: a number of tokens (for example ${COMPACT_DEFAULT}) or off, got: ${o.compact}`); process.exit(2)
  }
  // the flag governs the project's settings.json only; env, ~/.claude and settings.local.json stay the human's
  const own = ownCompact(root)
  if (own && !(flag && own.where === '.claude/settings.json')) return { own }
  if (flag) return flag
  return 'leave' // no question at install, nothing written — project-setup will offer it
}

function printReport({ report, boardLines }) {
  console.log('\nSummary:')
  for (const l of report) console.log('  ' + l)
  console.log(`  files written ${stats.written}, kept ${stats.kept}`)
  console.log('Kanban Markdown:')
  for (const l of boardLines) console.log('  ' + l)
}

// ---------- main ----------
async function main() {
  const rawArgv = process.argv.slice(2)
  if (rawArgv[0] === 'lab') {
    process.exitCode = require('../skills/forma/core/scripts/lab-home.cjs').main(rawArgv.slice(1))
    return
  }
  const o = parseArgs(rawArgv)
  if (o.cmd === 'template') {
    const raw = process.argv.slice(2)
    const idx = raw.indexOf('template')
    const sub = raw.slice(idx + 1)
    const code = templateCli.main(sub, { templatesDir: TEMPLATES })
    if (sub[0] === 'apply' && code === 0) {
      const { opts: tOpts } = parseLong(sub.slice(1), ['yes', 'json'])
      const targetRoot = path.resolve(tOpts.root || tOpts.dir || process.cwd())
      if (fs.existsSync(targetRoot)) {
        for (const l of rebuildMirrors(targetRoot, 'template apply')) console.log(l)
      }
    }
    process.exitCode = code
    return
  }
  if (o.help || o.cmd === 'help') { process.stdout.write(HELP); return }
  if (o.version || o.cmd === 'version') { console.log(VERSION); return }
  if (o.cmd === 'extensions') { process.exitCode = extensions.main([o.check ? 'check' : 'sync', '--dir', o.dir]); return }
  if (o.cmd === 'antigravity-plugin') {
    const rawArgs = process.argv.slice(2)
    const hasDir = rawArgs.includes('--dir') || rawArgs.some((a) => a.startsWith('--dir='))
    const targetDir = hasDir ? o.dir : path.join(os.homedir(), '.gemini', 'config', 'plugins', 'forma-dashboard')
    process.exitCode = installAntigravityPlugin(targetDir).code
    return
  }
  if (o.cmd === 'uninstall') { process.exitCode = require('../scripts/uninstall.cjs').run({ dir: o.dir, yes: !!o.yes }); return }
  if (o.cmd !== 'init') { console.error(`Unknown command: ${o.cmd}\n\n${HELP}`); process.exit(2) }
  const root = o.dir
  const older = downgradeReason(root)
  if (older && !o['allow-downgrade']) {
    console.error(`Refusing to install: ${older}.
A plugin cache or an old checkout is not a source of the version. Use the newer installer, or pass --allow-downgrade to roll back on purpose.`)
    process.exit(3)
  }
  if (older) console.log(`! --allow-downgrade: ${older}`)
  if (!fs.existsSync(root)) fs.mkdirSync(root, { recursive: true })
  const templates = listTemplates()
  const interactive = !o.yes && process.stdin.isTTY !== false && !(o.engines && o.template && o.board && o.lang)
  const menu = interactive && (!o.engines || !o.template || !o.board || !o.lang)
  const ask = menu ? makeAsk() : null
  const installedBefore = fs.existsSync(path.join(root, 'AGENTS.md'))
  const versionBefore = installedVersion(root)

  console.log(`Forma ${VERSION} → ${root}${installedBefore ? ' (update)' : ''}`)
  console.log(`Git: ${gitBoundary(root)}`)

  const engines = await chooseEngines(o, ask, root)
  const template = await chooseTemplate(o, ask, templates)
  const boardMode = await chooseBoard(o, ask)
  const lang = await chooseLang(o, ask)
  const compact = chooseCompact(o, root, engines)
  const adopt = await chooseAdopt(o, root, ask)
  if (ask) ask.close()

  console.log('Installing…')
  const result = install(root, { engines, template, boardMode, lang, compact, adopt, archiveForeign: !o['no-archive-foreign'] })
  progressDone()
  printReport(result)
  const ok = printVerify(root)
  if (engines.includes('claude') && !findBash()) console.error('\n! ' + NO_BASH)
  if (!ok) { console.error('\nInstall is broken — fix the items above and rerun (rerunning is safe).'); process.exit(1) }
  console.log('\n' + versionLine(versionBefore, VERSION))
  printDashboard(root, o)
  if (!installedBefore) console.log('\nNext: open the folder in VSCode (Antigravity) or an agent harness — Intent will lead the setup per project/config/SETUP.md, starting with the interview.')
}

main().catch((e) => { console.error(e.message || e); process.exit(1) })
