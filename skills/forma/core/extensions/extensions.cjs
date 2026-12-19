'use strict'
// Project extensions: roles, skills, scripts and hooks a project builds on top of the protocol live in
// project/extensions/<engine>/ and survive `forma uninstall`. This module copies them into the engine
// folders (the engines read only their own folders) and reports drift.
//   project/extensions/<name>/ -> .<name>/   (the folder of every engine adapter, see engines.cjs `loadAdapters`, and of any other
//   engine named by a folder under project/extensions/; no engine is named in this file)
// Layers, later wins on the same relative path:
//   project/extensions/<engine>/           (unsorted, the oldest layout)
//   project/extensions/template/<engine>/  (what the project takes from a shared project template)
//   project/extensions/custom/<engine>/    (what belongs to this project alone; overrides template)
// CLI: node extensions.cjs [sync|check] [--dir <path>]

const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')

// The contract between the core and the engine adapters; absent module — no adapters, the folders under project/extensions/ still work.
let loadAdapters = () => []
let sourcesOf = null
try {
  const enginesMod = require('../dashboard/lib/engines.cjs')
  loadAdapters = enginesMod.loadAdapters
  sourcesOf = enginesMod.sourcesOf
} catch { /* no engines module */ }

const ROOT_DIR = path.join('project', 'extensions')
const LAYERS = ['', 'template', 'custom'] // '' = project/extensions/<engine>/ directly
/**
 * Engine folders by extension name: { <name>: '.<name>' }. The folders of the engine adapters (engines.cjs) plus every
 * <name> that has a folder under project/extensions/ (any layer) — an engine without an adapter still gets its copies.
 * Adding or removing an engine folder changes the answer, not this file.
 */
function engineDirs(root) {
  const out = {}
  for (const a of loadAdapters(root)) out[String(a.dir).replace(/^\./, '')] = a.dir
  for (const layer of LAYERS) {
    const layerDir = path.join(root, ROOT_DIR, ...(layer ? [layer] : []))
    let entries = []
    try { entries = fs.readdirSync(layerDir, { withFileTypes: true }) } catch { /* no layer */ }
    for (const e of entries) {
      if (!e.isDirectory() || LAYERS.includes(e.name) || e.name === SHARED) continue
      if (!out[e.name]) out[e.name] = '.' + e.name
    }
  }
  return out
}
// project/extensions/shared/<part>/ is one source copied into every active engine adapter; only parts whose format is the same for them
const SHARED = 'shared'
const SHARED_PARTS = ['skills', 'scripts']
const STATE = path.join('.forma', 'extensions-state.json')
const BLOCK_START = '# Forma: extension copies (generated from project/extensions/)'
const BLOCK_END = '# Forma: end of extension copies'

const sha = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
const posix = (p) => p.split(path.sep).join('/')

function sharedTargets(root, part) {
  const adapters = loadAdapters(root)
  const out = []
  const seen = new Set()
  if (adapters.length) {
    for (const a of adapters) {
      const engine = String(a.dir).replace(/^\./, '')
      const src = a.sources || {}
      const dir = part === 'skills'
        ? (src.skillsDir || posix(path.join(a.dir, 'skills')))
        : (src.scriptsDir || posix(path.join(a.dir, 'scripts')))
      if (!dir || seen.has(dir)) continue
      seen.add(dir)
      out.push({ engine, dir })
    }
    return out
  }
  for (const [engine, dirName] of Object.entries(engineDirs(root))) {
    const dir = posix(path.join(dirName, part))
    if (seen.has(dir)) continue
    seen.add(dir)
    out.push({ engine, dir })
  }
  return out
}

function walk(dir, base = dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === '.sessions' || e.name === 'node_modules') continue
    const full = path.join(dir, e.name)
    if (e.isDirectory()) walk(full, base, out)
    else out.push(path.relative(base, full))
  }
  return out
}

/** Map an engine-local extension relative path using `engines.sourcesOf(adapter)` when declared. */
function mapEngineTarget(adapter, dirName, rel) {
  const relPosix = posix(rel)
  if (adapter && typeof sourcesOf === 'function') {
    const src = sourcesOf(adapter) || {}
    const prefixes = [
      ['agents/run/', src.runRolesDir],
      ['agents/on-demand/', src.onDemandRolesDir],
      ['agents/', src.rolesDir],
      ['scripts/', src.scriptsDir],
      ['tests/', src.testsDir],
    ]
    for (const [prefix, targetDir] of prefixes) {
      if (relPosix.startsWith(prefix) && typeof targetDir === 'string' && targetDir) {
        const tail = relPosix.slice(prefix.length)
        return path.join(...posix(targetDir).split('/'), ...tail.split('/'))
      }
    }
  }
  return path.join(dirName, rel)
}

/** Source files of the extensions: [{ engine, rel, layer, src, dst }] — `dst` is relative to the project root; on a clash the later layer wins. */
function sources(root) {
  const byDst = new Map()
  const dirs = engineDirs(root)
  const adaptersByEngine = new Map()
  for (const a of loadAdapters(root)) {
    adaptersByEngine.set(String(a.dir).replace(/^\./, ''), a)
  }
  for (const layer of LAYERS) {
    const layerDir = path.join(root, ROOT_DIR, ...(layer ? [layer] : []))
    for (const part of SHARED_PARTS) {
      const partBase = path.join(layerDir, SHARED, part)
      if (!fs.existsSync(partBase)) continue
      const targets = sharedTargets(root, part)
      for (const rel of walk(partBase)) {
        for (const { engine, dir } of targets) {
          const dst = path.join(...dir.split('/'), ...posix(rel).split('/'))
          byDst.set(posix(dst), { engine, rel: posix(path.join(part, rel)), layer, src: path.join(partBase, rel), dst })
        }
      }
    }
    for (const [engine, dirName] of Object.entries(dirs)) {
      const base = path.join(layerDir, engine)
      const adapter = adaptersByEngine.get(engine) || null
      for (const rel of walk(base)) {
        const dst = mapEngineTarget(adapter, dirName, rel)
        byDst.set(posix(dst), { engine, rel, layer, src: path.join(base, rel), dst })
      }
    }
  }
  return [...byDst.values()]
}

function readState(root) {
  try { return JSON.parse(fs.readFileSync(path.join(root, STATE), 'utf8')).files || {} } catch { return {} }
}
function writeState(root, files) {
  const f = path.join(root, STATE)
  fs.mkdirSync(path.dirname(f), { recursive: true })
  fs.writeFileSync(f, JSON.stringify({ stateVersion: 1, files }, null, 2) + '\n')
}

// The generated copies are listed in .gitignore between two marker lines, rewritten on every sync.
function writeIgnoreBlock(root, dsts) {
  const gi = path.join(root, '.gitignore')
  const lines = fs.existsSync(gi) ? fs.readFileSync(gi, 'utf8').split(/\r?\n/) : []
  const a = lines.indexOf(BLOCK_START)
  const b = lines.indexOf(BLOCK_END)
  const kept = a >= 0 && b > a ? [...lines.slice(0, a), ...lines.slice(b + 1)] : lines
  while (kept.length && kept[kept.length - 1] === '') kept.pop()
  if (dsts.length) kept.push('', BLOCK_START, ...dsts.map((d) => '/' + posix(d)), BLOCK_END)
  if (!kept.length && !fs.existsSync(gi)) return
  fs.writeFileSync(gi, kept.join('\n') + '\n')
}

/** The installer has just overwritten these files with engine defaults: forget their records so they are not read as hand edits. */
function forgetOwned(root, owned) {
  const state = readState(root)
  const keep = {}
  for (const [k, v] of Object.entries(state)) if (!owned.has(path.resolve(root, k))) keep[k] = v
  if (Object.keys(keep).length !== Object.keys(state).length) writeState(root, keep)
}

/** Removes the generated-copies block from .gitignore (uninstall). */
function stripIgnoreBlock(root) {
  const gi = path.join(root, '.gitignore')
  if (!fs.existsSync(gi)) return
  const lines = fs.readFileSync(gi, 'utf8').split(/\r?\n/)
  const a = lines.indexOf(BLOCK_START)
  const b = lines.indexOf(BLOCK_END)
  if (a < 0 || b < a) return
  const rest = [...lines.slice(0, a), ...lines.slice(b + 1)]
  while (rest.length && rest[rest.length - 1] === '') rest.pop()
  while (a > 0 && rest[a - 1] === '' && rest[a] === '') rest.splice(a, 1)
  fs.writeFileSync(gi, rest.join('\n') + '\n')
}

/**
 * Copies project/extensions/<engine>/ into the engine folders.
 * The project wins on a name clash with an engine file (`overrides`); a copy edited by hand is never overwritten (`drift`).
 * With `dry`, only reports. Returns { written, overrides, drift, removed }.
 */
function sync(root, { dry = false } = {}) {
  const state = readState(root)
  const next = {}
  const res = { written: [], overrides: [], drift: [], removed: [] }
  const srcs = sources(root)
  for (const { rel, src, dst, engine } of srcs) {
    const key = posix(dst)
    const full = path.join(root, dst)
    const srcHash = sha(src)
    const rec = state[key]
    const exists = fs.existsSync(full)
    const curHash = exists ? sha(full) : null
    if (exists && rec && curHash !== rec.copy && curHash !== srcHash) { // the copy was edited by hand
      res.drift.push(key)
      next[key] = rec
      continue
    }
    if (exists && curHash === srcHash) { next[key] = { src: srcHash, copy: srcHash, override: rec ? rec.override : false }; continue }
    const override = exists && !rec
    if (override) res.overrides.push(key)
    if (!dry) {
      fs.mkdirSync(path.dirname(full), { recursive: true })
      fs.copyFileSync(src, full)
    }
    res.written.push(key)
    next[key] = { src: srcHash, copy: srcHash, override: override || (rec ? rec.override : false), engine, rel: posix(rel) }
  }
  // a copy whose source is gone: remove it if it is still exactly what we wrote
  for (const [key, rec] of Object.entries(state)) {
    if (next[key]) continue
    const full = path.join(root, key)
    if (fs.existsSync(full) && sha(full) === rec.copy) {
      if (!dry) fs.rmSync(full, { force: true })
      res.removed.push(key)
    } else if (fs.existsSync(full)) {
      res.drift.push(key)
      next[key] = rec
    }
  }
  if (!dry) {
    if (srcs.length || Object.keys(state).length) writeState(root, next)
    if (srcs.length || Object.keys(state).length) writeIgnoreBlock(root, Object.keys(next))
  }
  return res
}

/** Read-only check: copies missing, stale or edited by hand. Returns { problems: [...] }. */
function check(root) {
  const state = readState(root)
  const problems = []
  for (const { src, dst } of sources(root)) {
    const key = posix(dst)
    const full = path.join(root, dst)
    if (!fs.existsSync(full)) { problems.push(`missing copy: ${key}`); continue }
    const cur = sha(full)
    const rec = state[key]
    if (rec && cur !== rec.copy && cur !== sha(src)) problems.push(`copy edited by hand: ${key} (move the edit into project/extensions/, then sync)`)
    else if (cur !== sha(src)) problems.push(`stale copy: ${key}`)
  }
  return { problems }
}

/**
 * Files in the engine folders that are neither in the release's adapter set nor a generated copy:
 * the project's own work. `release` is a Set of posix paths relative to the project root the installer would write.
 * Returns [{ engine, rel, from }] — `from` relative to the root. When `engines` is omitted, scans all discovered engine directories.
 */
function foreign(root, release, engines = null) {
  const state = readState(root)
  const out = []
  const dirs = engineDirs(root)
  const list = Array.isArray(engines) ? engines : Object.keys(dirs)
  const runtime = runtimePatterns(Object.values(dirs))
  for (const engine of list) {
    const dirName = dirs[engine]
    if (!dirName) continue
    const base = path.join(root, dirName)
    for (const rel of walk(base)) {
      const key = posix(path.join(dirName, rel))
      if (release.has(key) || isRuntime(key, runtime)) continue
      if (state[key]) { // a generated copy: only a hand edit is worth keeping, beside its source
        if (sha(path.join(base, rel)) !== state[key].copy) out.push({ engine, rel: posix(rel) + '.edited', from: key })
        continue
      }
      out.push({ engine, rel: posix(rel), from: key })
    }
  }
  return out
}

// settings, hooks state and caches the engines write themselves: not the project's work, never moved - nor the
// isolation probes in `<engine>/.state/`. Names are generic;
// the folder prefix is every engine folder of the project.
const RUNTIME_TAILS = ['hooks/\\.[^/]+$', 'settings(\\.local)?\\.json$', 'permission-level\\.state\\.json$', '\\.mcp\\.json$', 'projects/',
  'config\\.toml$', '(sessions|cache)/', 'plugins/forma/mcp_config\\.json$', '\\.state/']
const escapeRe = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
function runtimePatterns(dirs) { return dirs.flatMap((d) => RUNTIME_TAILS.map((t) => new RegExp('^' + escapeRe(d) + '/' + t))) }
function isRuntime(key, patterns) { return patterns.some((r) => r.test(key)) }

/** Moves foreign files into project/extensions/<engine>/<rel>; an existing target is kept and the move is skipped. */
function moveForeign(root, list) {
  const moved = []
  const skipped = []
  for (const f of list) {
    const to = path.join(root, ROOT_DIR, f.engine, f.rel)
    if (fs.existsSync(to)) { skipped.push(f.from); continue }
    fs.mkdirSync(path.dirname(to), { recursive: true })
    fs.copyFileSync(path.join(root, f.from), to)
    moved.push(f.from)
  }
  return { moved, skipped }
}

function main(argv) {
  const cmd = ['sync', 'check'].includes(argv[0]) ? argv[0] : 'sync'
  const i = argv.indexOf('--dir')
  const root = path.resolve(i >= 0 ? argv[i + 1] : process.cwd())
  if (cmd === 'check') {
    const { problems } = check(root)
    for (const p of problems) console.log(p)
    if (!problems.length) console.log('extensions: copies match project/extensions/')
    return problems.length ? 1 : 0
  }
  const r = sync(root)
  for (const k of r.overrides) console.log(`override: ${k} (project replaces the engine default)`)
  for (const k of r.drift) console.log(`drift: ${k} was edited by hand — kept; move the edit into project/extensions/ or delete the copy`)
  for (const k of r.removed) console.log(`removed: ${k} (source gone)`)
  console.log(`extensions: ${r.written.length} copied, ${r.removed.length} removed, ${r.drift.length} drifted`)
  return r.drift.length ? 1 : 0
}

module.exports = { forgetOwned, ROOT_DIR, LAYERS, engineDirs, STATE, sources, sync, check, foreign, moveForeign, stripIgnoreBlock, main }

if (require.main === module) process.exitCode = main(process.argv.slice(2))
