// Auto-rebuild of the knowledge graphs after a write into one of their sources.
//
// DSH has no PostToolUse file hook (see `.dsh/rules/dsh-8.md`, "Host facts"), so
// the bundle listens to `session/event` instead: a successful write tool call
// whose target is a graph source marks the project graphs dirty, and one
// deferred worker rebuilds them with the same command the project hook runs.
// Writes into the graphs themselves, their caches, node_modules, card materials
// and work files are ignored, so the feature can never loop on its own output.
//
// A batch is debounced: any number of writes inside the window produces a
// single invocation, and only the last write restarts the window. The
// invocation is a detached, unreferenced child process, so the turn never waits
// for it. A refusal (missing script, spawn error, non-zero exit) leaves exactly
// one line in the state log and never reaches the turn.
//
// The module exports one function, meant to be called inside the bundle's
// `ctx.effect` so the listener is tracked and disposed with the whole bundle:
//
//   register(ctx, options) -> { dispose }
//
//   ctx      plugin context; the feature uses only `ctx.on('session/event', ...)`.
//   options  optional overrides, all of them for the integrator and the tests:
//              config            normalized bundle configuration; recognized keys:
//                                  graphs            - false switches the feature off
//                                  graphsArgs        - command, script path first
//                                  graphsLogFile     - one line per refusal
//                                  graphsDebounceMs  - quiet window before a batch runs
//              root              fixed project root (tests, single-project hosts)
//              rootFinder        { forSession(session) } from lib/root.mjs
//              spawnImpl         child_process.spawn replacement (tests)
//              setTimeoutImpl    timer replacement (tests)
//              clearTimeoutImpl  timer replacement (tests)
//              now               clock replacement (tests)
//            the four settings keys are also accepted directly on options as
//            graphs, graphsArgs, logFile and delayMs (tests; config wins).
//   returns  { dispose }; dispose cancels the pending window, flushes one
//            invocation for every dirty root, and detaches the listener.

import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { cwdOf, findProjectRoot, sessionIdOf } from './root.mjs'
import { nodeExecutable, safe } from './util.mjs'

const LOG_HEADER = '[forma-engine graphs]'
const DEFAULT_ARGS = Object.freeze(['.forma/scripts/auto-graphs.cjs', 'touch'])
const DEFAULT_LOG = '.dsh/.state/graphs.log'
const DEFAULT_DEBOUNCE_MS = 5000
const MAX_DEBOUNCE_MS = 600000
const PENDING_LIMIT = 2000
const ROOT_LIMIT = 500

// Tools that write one named file. The guard and the host name them in lower
// case; the extra names keep the feature useful when a host spells them out.
const WRITE_TOOL = /^(?:write|edit|multiedit|multi_edit|apply_patch|str_replace|create|append)$/i

// Never sources: the graphs themselves, their caches and run state, installed
// packages and work files (card assets under project/cards/*/assets/ stay included).
const EXCLUDED = Object.freeze([
  /(?:^|\/)node_modules\//,
  /^\.git\//,
  /^\.forma\/living\/graphs\//,
  /^\.forma\/dashboard\/\.cache\//,
  /^\.dsh\/\.state\//,
  /^project\/cards\/[^/]+\/work\//,
  /^project\/work\//,
])

// Sources: the live board and the closed cards, the project's own documents
// (goals, roadmap, brief, references), the protocol manual, and every engine
// zone's roles, skills, scripts and tests (the arsenal graph reads all of them).
const INCLUDED = Object.freeze([
  /^\.devtool\/features\//,
  /^project\//,
  /^\.forma\/manual\//,
  /^\.[\w.-]+\/(?:[\w.-]+\/)*(?:agents|skills|scripts|tests)\//,
])

function errorText(error) {
  if (error && typeof error.message === 'string' && error.message) return error.message
  return 'unknown error'
}

function normalizePath(value) {
  return String(value == null ? '' : value)
    .replace(/\\/g, '/')
    .replace(/\/{2,}/g, '/')
    .replace(/^\.\//, '')
}

/** Project-relative path of a tool target, or an empty string when it is outside. */
function relativePath(root, file) {
  const raw = normalizePath(file)
  if (!raw) return ''
  if (path.isAbsolute(file) || /^[A-Za-z]:\//.test(raw)) {
    const rel = normalizePath(path.relative(root, path.resolve(file)))
    if (!rel || rel === '..' || rel.startsWith('../') || path.isAbsolute(rel)) return ''
    return rel
  }
  if (raw === '..' || raw.startsWith('../')) return ''
  return raw
}

/** True when the relative path belongs to a graph source. */
function isSource(rel) {
  if (!rel) return false
  for (const pattern of EXCLUDED) {
    if (pattern.test(rel)) return false
  }
  for (const pattern of INCLUDED) {
    if (pattern.test(rel)) return true
  }
  return false
}

/** Parse the tool arguments: the host sends JSON text, some hosts send an object. */
function parseArguments(raw) {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw
  if (typeof raw !== 'string' || !raw.trim()) return null
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}

/** The single file a write tool names, or an empty string. */
function fileFromArguments(args) {
  if (!args || typeof args !== 'object') return ''
  for (const key of ['file_path', 'filePath', 'path', 'file']) {
    if (typeof args[key] === 'string' && args[key].trim()) return args[key].trim()
  }
  if (Array.isArray(args.files)) {
    for (const item of args.files) {
      if (typeof item === 'string' && item.trim()) return item.trim()
    }
  }
  return ''
}

function argumentList(value, fallback) {
  if (Array.isArray(value)) {
    const kept = value.filter((item) => typeof item === 'string' && item.length > 0)
    if (kept.length > 0) return kept
  }
  if (typeof value === 'string' && value.trim()) return value.trim().split(/\s+/)
  return fallback.slice()
}

function integerValue(value, fallback, min, max) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, Math.floor(value)))
}

function settingsOf(options) {
  const config = options && options.config && typeof options.config === 'object' ? options.config : {}
  const enabled = config.graphs !== false && options.graphs !== false
  const args = argumentList(
    config.graphsArgs != null ? config.graphsArgs : options.graphsArgs,
    DEFAULT_ARGS,
  )
  const logFile = typeof config.graphsLogFile === 'string' && config.graphsLogFile
    ? config.graphsLogFile
    : (typeof options.logFile === 'string' && options.logFile ? options.logFile : DEFAULT_LOG)
  const delayMs = integerValue(
    config.graphsDebounceMs != null ? config.graphsDebounceMs : options.delayMs,
    DEFAULT_DEBOUNCE_MS,
    0,
    MAX_DEBOUNCE_MS,
  )
  return { enabled, args, logFile, delayMs }
}

/**
 * Register the graph auto-rebuild feature on a plugin context.
 *
 * @param {object} ctx - plugin context exposing `on(event, handler)`.
 * @param {object} [options] - optional overrides (config, root, spawn and timers for tests).
 * @returns {{dispose: Function}} the disposer of the registered listener and timers.
 */
export function register(ctx, options = {}) {
  const settings = settingsOf(options || {})
  const spawnImpl = typeof options.spawnImpl === 'function' ? options.spawnImpl : spawn
  const setTimer = typeof options.setTimeoutImpl === 'function' ? options.setTimeoutImpl : setTimeout
  const clearTimer = typeof options.clearTimeoutImpl === 'function' ? options.clearTimeoutImpl : clearTimeout
  const clock = typeof options.now === 'function' ? options.now : Date.now

  const pendingCalls = new Map()
  const timers = new Map()
  const dirty = new Set()
  const missingLogged = new Set()
  const rootCache = new Map()
  let disposed = false

  const note = (root, reason) => {
    safe(() => {
      const file = path.resolve(root, settings.logFile)
      fs.mkdirSync(path.dirname(file), { recursive: true })
      fs.appendFileSync(file, `${new Date(clock()).toISOString()} ${LOG_HEADER} ${reason}\n`)
    })
  }

  const resolveScriptArg = (root, arg0) => {
    const norm = normalizePath(arg0)
    if (norm === '.forma/scripts/auto-graphs.cjs' || norm === '.claude/scripts/auto-graphs.cjs') {
      for (const candidate of ['.forma/scripts/auto-graphs.cjs', '.claude/scripts/auto-graphs.cjs']) {
        if (fs.existsSync(path.resolve(root, candidate))) return candidate
      }
      return ''
    }
    return fs.existsSync(path.resolve(root, arg0)) ? arg0 : ''
  }

  const launch = (root) => {
    try {
      const resolvedArg0 = resolveScriptArg(root, settings.args[0])
      if (!resolvedArg0) {
        if (!missingLogged.has(root)) {
          missingLogged.add(root)
          note(root, `script missing: ${settings.args[0]}`)
        }
        return null
      }
      const env = { ...process.env }
      if (process.versions && process.versions.electron) env.ELECTRON_RUN_AS_NODE = '1'
      const spawnArgs = [resolvedArg0, ...settings.args.slice(1)]
      const child = spawnImpl(nodeExecutable(), spawnArgs, {
        cwd: root,
        env,
        detached: true,
        windowsHide: true,
        stdio: 'ignore',
      })
      if (!child) return null
      if (typeof child.on === 'function') {
        let settled = false
        const fail = (reason) => {
          if (settled) return
          settled = true
          note(root, reason)
        }
        safe(() => child.on('error', (error) => fail(`start failed: ${errorText(error)}`)))
        safe(() => child.on('exit', (code, signal) => {
          if (code === 0) return
          const status = code === null || code === undefined ? 'none' : String(code)
          fail(`start exited: code=${status} signal=${signal || 'none'}`)
        }))
      }
      safe(() => child.unref())
      return child
    } catch (error) {
      note(root, `start threw: ${errorText(error)}`)
      return null
    }
  }

  const mark = (root) => {
    if (disposed || !settings.enabled || !root) return
    dirty.add(root)
    if (timers.has(root)) clearTimer(timers.get(root))
    const id = setTimer(() => {
      timers.delete(root)
      dirty.delete(root)
      if (!disposed) launch(root)
    }, settings.delayMs)
    timers.set(root, id)
  }

  const flush = () => {
    const roots = [...dirty]
    dirty.clear()
    for (const id of timers.values()) clearTimer(id)
    timers.clear()
    for (const root of roots) launch(root)
  }

  const rootFor = (session) => {
    if (typeof options.root === 'string' && options.root) return options.root
    if (options.rootFinder && typeof options.rootFinder.forSession === 'function') {
      const found = safe(() => options.rootFinder.forSession(session), '')
      if (found) return found
    }
    const sessionId = sessionIdOf(session)
    if (sessionId && rootCache.has(sessionId)) return rootCache.get(sessionId)
    const found = findProjectRoot(cwdOf(session))
    if (found && sessionId) {
      if (rootCache.size > ROOT_LIMIT) {
        const oldest = rootCache.keys().next()
        if (!oldest.done) rootCache.delete(oldest.value)
      }
      rootCache.set(sessionId, found)
    }
    return found
  }

  const resultCallId = (data, message) => {
    if (typeof message.toolCallId === 'string' && message.toolCallId) return message.toolCallId
    if (typeof data.toolCallId === 'string' && data.toolCallId) return data.toolCallId
    if (typeof data.callId === 'string' && data.callId) return data.callId
    const source = message.source && typeof message.source === 'object' ? message.source : {}
    if (typeof source.callId === 'string' && source.callId) return source.callId
    return ''
  }

  const onSessionEvent = (session, event) => {
    try {
      if (!settings.enabled || disposed) return
      if (!event || typeof event.type !== 'string') return
      const data = event.data && typeof event.data === 'object' ? event.data : {}

      if (event.type === 'tool/call') {
        const name = typeof data.name === 'string' ? data.name : ''
        if (!WRITE_TOOL.test(name)) return
        const file = fileFromArguments(parseArguments(data.arguments))
        if (!file) return
        const callId = typeof data.callId === 'string' && data.callId ? data.callId : ''
        if (!callId) return
        const root = rootFor(session)
        if (!root) return
        if (pendingCalls.size > PENDING_LIMIT) pendingCalls.clear()
        pendingCalls.set(callId, { file, root })
        return
      }

      if (event.type !== 'tool/result') return
      const message = data.message && typeof data.message === 'object' ? data.message : {}
      const callId = resultCallId(data, message)
      if (!callId || !pendingCalls.has(callId)) return
      const entry = pendingCalls.get(callId)
      pendingCalls.delete(callId)
      const failed = message.isError === true || data.isError === true || Boolean(data.error)
      if (failed) return
      const rel = relativePath(entry.root, entry.file)
      if (isSource(rel)) mark(entry.root)
    } catch {
      // a broken event must never disturb the turn
    }
  }

  const off = safe(
    () => (ctx && typeof ctx.on === 'function' ? ctx.on('session/event', onSessionEvent) : null),
    null,
  )

  const dispose = () => {
    if (disposed) return
    disposed = true
    safe(() => flush())
    safe(() => off && off())
    pendingCalls.clear()
    rootCache.clear()
    missingLogged.clear()
  }

  return { dispose }
}
