// Project extensions -> engine zones, one written file at a time.
//
// The host has no file hooks, so this feature listens to `tools/result`: the
// event is emit-only and a listener failure is contained, which keeps the turn
// alive when a copy cannot be made. After a successful `write`/`edit` inside
// `project/extensions/`, the protocol rule is applied to that one file: a
// project extension replaces the engine file of the same name, the later layer
// wins (`template/`, `custom/`), `shared/` feeds its target engines, and a copy
// edited by hand is never overwritten. A refusal is one quiet line in the state
// log of the zone that carries this bundle.
//
// Only copying happens here: no file of another zone is edited. Removals, the
// .gitignore block of generated copies and the full pass stay with the
// reconciler, `.forma/extensions/extensions.cjs`.

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { createRootFinder, cwdOf } from './root.mjs'

const EXTENSIONS = path.join('project', 'extensions')
const LAYERS = ['', 'template', 'custom'] // later layer wins on a clash
const SHARED = 'shared'
const SHARED_TARGETS = ['claude', 'agents']
const SHARED_PARTS = ['skills', 'scripts']
const WRITE_TOOLS = ['write', 'edit']
const STATE_DIR = '.state'
const JOURNAL_NAME = 'extensions-sync.json'
const LOG_NAME = 'extensions-sync.log'
const JOURNAL_VERSION = 1
const FOREIGN_STATE = path.join('.forma', 'extensions-state.json')
const DEFAULT_ZONE = '.dsh'
const SKIP_PARTS = ['.sessions', 'node_modules']
const ENGINE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/

const posix = (value) => value.split(path.sep).join('/')

/** Windows compares file names without case; a differently-cased tool path is the same file. */
function samePath(left, right) {
  const a = path.resolve(left)
  const b = path.resolve(right)
  return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b
}

function oneLine(value) {
  return String(value == null ? '' : value).replace(/[\r\n]+/g, ' ').trim()
}

function codeOf(error) {
  if (error && typeof error.code === 'string' && error.code) return error.code
  return 'error'
}

function sha(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
}

function isFile(file) {
  try {
    return fs.statSync(file).isFile()
  } catch {
    return false
  }
}

function readJson(file) {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

/**
 * The zone of this bundle: `<zone>/forma-engine/lib/ext-sync.mjs`. An installed
 * copy lives outside the zone, so an unexpected layout falls back to the zone
 * the bundle ships with.
 */
function zoneNameOfBundle() {
  try {
    const lib = path.dirname(fileURLToPath(import.meta.url))
    const zone = path.basename(path.dirname(path.dirname(lib)))
    if (/^\.[A-Za-z0-9][A-Za-z0-9._-]*$/.test(zone)) return zone
  } catch {
    // the module URL is unreadable: use the default zone
  }
  return DEFAULT_ZONE
}

const BUNDLE_ZONE = zoneNameOfBundle()

const BUNDLE_DIR = (() => {
  try {
    return path.dirname(path.dirname(fileURLToPath(import.meta.url)))
  } catch {
    return ''
  }
})()

/**
 * The state of the copy lives in the zone that carries this bundle, so the
 * journal and the log travel with the zone and no other engine folder is
 * touched. An installed copy sits outside the project: its state then goes to
 * the project zone the bundle ships with (`DEFAULT_ZONE`), never to the inside
 * of the host profile.
 */
function stateFile(root, name) {
  const inside = BUNDLE_DIR ? path.relative(root, BUNDLE_DIR) : '..'
  const zone = inside === '' || (!inside.startsWith('..') && !path.isAbsolute(inside)) ? BUNDLE_ZONE : DEFAULT_ZONE
  return path.join(root, zone, STATE_DIR, name)
}

/** Appends one line to the zone's state log; a broken log is the same as silence. */
function note(root, text) {
  try {
    const file = stateFile(root, LOG_NAME)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.appendFileSync(file, new Date().toISOString() + ' extensions-sync: ' + oneLine(text) + '\n')
  } catch {
    // best-effort: the copy path never depends on the log
  }
}

function readJournal(root) {
  const journal = readJson(stateFile(root, JOURNAL_NAME))
  return journal && journal.files && typeof journal.files === 'object' ? journal.files : {}
}

function writeJournal(root, files) {
  const file = stateFile(root, JOURNAL_NAME)
  const temp = file + '.tmp'
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(temp, JSON.stringify({ stateVersion: JOURNAL_VERSION, files }, null, 2) + '\n')
    fs.renameSync(temp, file)
    return true
  } catch (error) {
    try {
      fs.unlinkSync(temp)
    } catch {
      // nothing to clean
    }
    note(root, 'journal not written (' + codeOf(error) + ')')
    return false
  }
}

/** Records written by the reconciler; read only, never written back. */
function readForeign(root) {
  const state = readJson(path.join(root, FOREIGN_STATE))
  return state && state.files && typeof state.files === 'object' ? state.files : {}
}

function toRecord(value) {
  if (!value || typeof value !== 'object') return null
  if (typeof value.copy !== 'string' || !value.copy) return null
  return {
    src: typeof value.src === 'string' && value.src ? value.src : value.copy,
    copy: value.copy,
    override: value.override === true,
  }
}

function sameRecord(left, right) {
  return Boolean(left) && left.src === right.src && left.copy === right.copy && left.override === right.override
}

function extensionFile(root, layer, parts) {
  return path.join(root, EXTENSIONS, ...(layer ? [layer] : []), ...parts)
}

/**
 * Destinations a written file can reach. `[]` means the path is not a project
 * extension - the write is left alone.
 */
function destinations(root, writtenAbs) {
  const base = path.join(root, EXTENSIONS)
  const rel = path.relative(base, writtenAbs)
  if (!rel || rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel)) return []
  const parts = rel.split(path.sep)
  if (parts.some((part) => !part || part === '.' || part === '..' || SKIP_PARTS.includes(part))) return []
  if (parts[0] === 'template' || parts[0] === 'custom') parts.shift()
  if (parts.length < 2) return []
  if (parts[0] === SHARED) {
    const relParts = parts.slice(1)
    if (relParts.length < 2 || !SHARED_PARTS.includes(relParts[0])) return []
    return SHARED_TARGETS.map((engine) => ({ engine, relParts }))
  }
  if (!ENGINE_NAME.test(parts[0])) return []
  return [{ engine: parts[0], relParts: parts.slice(1) }]
}

/** The file that owns this relative path: the last existing layer, engine over shared. */
function sourceOf(root, engine, relParts) {
  const candidates = []
  const shared = SHARED_TARGETS.includes(engine) && SHARED_PARTS.includes(relParts[0])
  for (const layer of LAYERS) {
    if (shared) candidates.push(extensionFile(root, layer, [SHARED, ...relParts]))
    candidates.push(extensionFile(root, layer, [engine, ...relParts]))
  }
  let effective = ''
  for (const candidate of candidates) if (isFile(candidate)) effective = candidate
  return effective
}

function syncOne(root, engine, relParts, writtenAbs, foreign) {
  const source = sourceOf(root, engine, relParts)
  if (!source || !samePath(source, writtenAbs)) return 'shadowed'
  const target = path.join(root, '.' + engine, ...relParts)
  const key = posix(path.join('.' + engine, ...relParts))
  const sourceHash = sha(source)
  const exists = isFile(target)
  const currentHash = exists ? sha(target) : ''
  const journal = readJournal(root)
  const own = toRecord(journal[key])
  const known = [own, toRecord(foreign[key])].filter(Boolean)
  const current = known.find((record) => record.copy === currentHash) || null

  if (exists && currentHash === sourceHash) {
    const next = { src: sourceHash, copy: sourceHash, override: current ? current.override : false }
    if (!sameRecord(own, next)) writeJournal(root, Object.assign(journal, { [key]: next }))
    return 'unchanged'
  }
  if (exists && !current && known.length) {
    // The copy is neither the source nor a copy any record knows: it was edited by hand.
    if (!own) writeJournal(root, Object.assign(journal, { [key]: known[0] }))
    note(root, 'drift kept ' + key + ' (the copy was edited by hand)')
    return 'drift'
  }
  const baseRecord = current || known[0] || null
  const override = exists && !baseRecord
  try {
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.copyFileSync(source, target)
    if (sha(target) !== sourceHash) {
      note(root, 'copy mismatch ' + key)
      return 'failed'
    }
  } catch (error) {
    note(root, 'copy failed ' + key + ' (' + codeOf(error) + ')')
    return 'failed'
  }
  const next = { src: sourceHash, copy: sourceHash, override: override || (baseRecord ? baseRecord.override : false) }
  writeJournal(root, Object.assign(journal, { [key]: next }))
  return override ? 'overridden' : 'copied'
}

function targetPathOf(exec) {
  const args = exec && exec.arguments
  if (!args || typeof args !== 'object') return ''
  for (const key of ['file_path', 'path', 'filePath']) {
    if (typeof args[key] === 'string' && args[key]) return args[key]
  }
  return ''
}

function isWriteTool(name) {
  if (!name) return false
  if (WRITE_TOOLS.includes(name)) return true
  return WRITE_TOOLS.includes(name.split('.').pop())
}

/**
 * Subscribes the extension copy to the tool pipeline.
 *
 * @param {{ on: (name: string, listener: Function) => unknown, off?: Function }} ctx
 *   The plugin context; `ctx.on('tools/result', listener)` is the only service it uses.
 * @returns {() => void} A disposer that detaches the listener; idempotent and it never throws.
 */
export function register(ctx) {
  if (!ctx || typeof ctx.on !== 'function') return () => {}
  const roots = createRootFinder()
  let disposed = false

  const onResult = (exec, result) => {
    let root = ''
    try {
      if (!exec || !result || result.isError) return
      if (!isWriteTool(String(exec.name || ''))) return
      const written = targetPathOf(exec)
      if (!written) return
      root = roots.forAgent(exec.agent)
      if (!root) return
      const base = cwdOf(exec.agent) || root
      const absolute = path.isAbsolute(written) ? written : path.resolve(base, written)
      const targets = destinations(root, absolute)
      if (!targets.length) return
      const foreign = readForeign(root)
      for (const { engine, relParts } of targets) syncOne(root, engine, relParts, absolute, foreign)
    } catch (error) {
      // The pipeline is never blocked: the failure is one line, or nothing when there is no root.
      if (root) note(root, 'sync skipped (' + codeOf(error) + ')')
    }
  }

  let off
  try {
    off = ctx.on('tools/result', onResult)
  } catch {
    return () => {}
  }

  return function dispose() {
    if (disposed) return
    disposed = true
    try {
      if (typeof off === 'function') off()
      else if (off && typeof off.dispose === 'function') off.dispose()
      else if (typeof ctx.off === 'function') ctx.off('tools/result', onResult)
    } catch {
      // the listener is already gone
    }
  }
}
