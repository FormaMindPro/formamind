// Post-write card check: a write into `.devtool/features/card-*.md` runs the
// core board check on that card at once and turns a red report into one
// warning line of the session. A green card is silent, a failed run is
// swallowed, and the tool that wrote the card is never blocked.
//
// The host has no file hooks, so the reaction is a `tools/result` listener:
// the host emits it synchronously after every tool call with the frozen final
// outcome. The check is spawned off the turn, and a red report reaches the next
// model request as durable Forma context - the same `agent.inject()` the
// session start uses. The report itself stays the project's own text: the core
// check prints it in the project language, the bundle only marks it.

import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { createRootFinder } from './root.mjs'
import { createInjectionMessage, nodeExecutable, relativeToRoot, safe } from './util.mjs'

const MARKER = '[forma-engine card check]'
const BOARD_DIR = '.devtool/features'
const CARD_NAME = /^card-[0-9][0-9a-z-]*\.md$/i
const WRITE_TOOLS = new Set(['write', 'edit', 'multi_edit', 'write_file', 'create_file', 'apply_patch'])
const DEFAULT_ARGS = ['.forma/board/check-board.cjs']
const DEFAULT_TIMEOUT_MS = 20000
const DEFAULT_LOG_FILE = '.dsh/.state/card-check.log'
const DEFAULT_MAX_CHARS = 400
const OUTPUT_LIMIT = 64 * 1024
const STATE_LIMIT = 200

const noop = () => {}

function errorText(error) {
  if (error && typeof error.message === 'string' && error.message) return error.message
  return String(error)
}

/** One line of the warning: the check prints `    \u2014 report`; keep the report only. */
function parseFindings(output) {
  const findings = []
  for (const line of String(output || '').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || !trimmed.startsWith('\u2014')) continue
    const finding = trimmed.slice(1).replace(/\s+/g, ' ').trim()
    if (finding) findings.push(finding)
  }
  return findings
}

function cutChars(text, limit) {
  if (text.length <= limit) return text
  let out = ''
  for (const char of text) {
    if (out.length + char.length > limit - 4) break
    out += char
  }
  return `${out.trim()} ...`
}

/** One warning line: the marker plus the report, widened up to `maxChars`. */
function composeWarning(findings, maxChars) {
  const list = Array.isArray(findings) ? findings.map((finding) => String(finding || '').replace(/\s+/g, ' ').trim()).filter((finding) => finding) : []
  if (list.length === 0) return ''
  const limit = Number.isFinite(maxChars) && maxChars > 0 ? Math.floor(maxChars) : DEFAULT_MAX_CHARS
  const budget = Math.max(80, limit - MARKER.length - 1)
  let body = ''
  let taken = 0
  for (const finding of list) {
    if (taken === 0) {
      body = finding.length > budget ? cutChars(finding, budget) : finding
      taken = 1
      if (body.length >= budget) break
      continue
    }
    const piece = `; ${finding}`
    if (body.length + piece.length > budget) break
    body += piece
    taken += 1
  }
  const omitted = list.length - taken
  return `${MARKER} ${body}${omitted > 0 ? ` (+${omitted})` : ''}`
}

/** Run the check script as a child process; never rejects, never throws. */
function defaultRunner({ root, args, timeoutMs }) {
  return new Promise((resolve) => {
    let settled = false
    let timer = null
    let child = null
    const finish = (value) => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      resolve(value)
    }
    try {
      const script = path.resolve(root, args[0])
      if (!fs.existsSync(script)) {
        finish({ code: null, output: '', reason: `missing script ${script}` })
        return
      }
      const env = { ...process.env }
      if (process.versions && process.versions.electron) env.ELECTRON_RUN_AS_NODE = '1'
      child = spawn(nodeExecutable(), [script, ...args.slice(1)], {
        cwd: root,
        env,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      let out = ''
      const collect = (chunk) => {
        if (out.length >= OUTPUT_LIMIT) return
        out += String(chunk)
      }
      child.stdout.on('data', collect)
      child.stderr.on('data', collect)
      child.on('error', (error) => finish({ code: null, output: out, reason: `spawn: ${errorText(error)}` }))
      child.on('close', (code) => finish({ code: typeof code === 'number' ? code : null, output: out }))
      timer = setTimeout(() => {
        safe(() => child.kill())
        finish({ code: null, output: out, reason: 'timeout' })
      }, Math.max(1000, Number(timeoutMs) || DEFAULT_TIMEOUT_MS))
    } catch (error) {
      finish({ code: null, output: '', reason: `spawn: ${errorText(error)}` })
    }
  })
}

/** First path-like argument of a write tool, whatever the host calls it. */
function toolPath(args) {
  if (!args || typeof args !== 'object') return ''
  for (const key of ['file_path', 'filePath', 'path', 'file', 'target']) {
    const value = args[key]
    if (typeof value === 'string' && value) return value
  }
  return ''
}

function normalizeOptions(raw) {
  const source = raw && typeof raw === 'object' ? raw : {}
  const configured = Array.isArray(source.cardCheckArgs) ? source.cardCheckArgs.filter((value) => typeof value === 'string' && value) : []
  const timeout = Number(source.cardCheckTimeoutMs)
  const maxChars = Number(source.cardCheckMaxChars)
  let logFile = DEFAULT_LOG_FILE
  if (source.cardCheckLogFile === null) logFile = ''
  else if (typeof source.cardCheckLogFile === 'string' && source.cardCheckLogFile) logFile = source.cardCheckLogFile
  return {
    enabled: source.cardCheck !== false,
    args: configured.length > 0 ? configured : [...DEFAULT_ARGS],
    timeoutMs: Number.isFinite(timeout) && timeout > 0 ? timeout : DEFAULT_TIMEOUT_MS,
    maxChars: Number.isFinite(maxChars) && maxChars > 0 ? maxChars : DEFAULT_MAX_CHARS,
    logFile,
    runner: typeof source.runner === 'function' ? source.runner : defaultRunner,
    root: typeof source.root === 'string' && source.root ? path.resolve(source.root) : '',
    rootFinder: source.rootFinder && typeof source.rootFinder === 'object' ? source.rootFinder : null,
  }
}

/**
 * Register the post-write card check on the plugin context.
 *
 * A write tool call whose target is a card file under `.devtool/features/`
 * starts the core board check on that card. A red report becomes exactly one
 * warning line injected as durable Forma context; a green card is silent; a
 * broken or slow check leaves one line in the state log and nothing in the
 * session. Writes outside the board are not touched, and the write itself is
 * never refused or delayed by this feature.
 *
 * @param {object} ctx - plugin context; only `ctx.on(event, handler)` is used.
 * @param {object} [options] - optional overrides, normally the normalized plugin config.
 * @param {boolean} [options.cardCheck] - the feature switch; `false` disables it (default `true`).
 * @param {string[]} [options.cardCheckArgs] - the command run per card, script first
 *   (default `['.forma/board/check-board.cjs']`); the card id is appended as the last argument.
 * @param {number} [options.cardCheckTimeoutMs] - hard timeout of one check (default 20000).
 * @param {string|null} [options.cardCheckLogFile] - root-relative failure log
 *   (default `.dsh/.state/card-check.log`; `null` disables it).
 * @param {number} [options.cardCheckMaxChars] - width of the warning line (default 400).
 * @param {(run: {root: string, args: string[], timeoutMs: number}) => (object | Promise<object>)} [options.runner]
 *   - test seam replacing the child process; resolves to `{code, output, reason?}`.
 * @param {{forAgent: (agent: object) => string}} [options.rootFinder] - test seam replacing root discovery.
 * @param {string} [options.root] - test seam fixing the project root.
 * @returns {() => void} an idempotent disposer that never throws.
 */
export function register(ctx, options = {}) {
  const opts = normalizeOptions(options)
  if (!opts.enabled || !ctx || typeof ctx.on !== 'function') return noop

  const rootFinder = opts.rootFinder || createRootFinder()
  const pending = new Map()
  const warned = new Map()
  let disposed = false

  const remember = (map, key, value) => {
    if (map.size > STATE_LIMIT) {
      const oldest = map.keys().next()
      if (!oldest.done) map.delete(oldest.value)
    }
    map.set(key, value)
  }

  const noteFailure = (root, reason) => {
    if (!opts.logFile) return
    safe(() => {
      const file = path.resolve(root, opts.logFile)
      fs.mkdirSync(path.dirname(file), { recursive: true })
      fs.appendFileSync(file, `${new Date().toISOString()} ${MARKER} ${reason}\n`, 'utf8')
    })
  }

  const warn = (state, findings) => {
    const text = composeWarning(findings, opts.maxChars)
    if (!text || warned.get(state.file) === text) return
    remember(warned, state.file, text)
    safe(() => state.agent.inject(createInjectionMessage(text)))
  }

  const start = (state) => {
    if (disposed) return
    state.running = true
    state.again = false
    let outcome
    try {
      outcome = opts.runner({ root: state.root, args: [...opts.args, state.cardId], timeoutMs: opts.timeoutMs })
    } catch (error) {
      outcome = Promise.reject(error)
    }
    Promise.resolve(outcome).then(
      (value) => finish(state, value),
      (error) => finish(state, { code: null, output: '', reason: `runner: ${errorText(error)}` }),
    )
  }

  const finish = (state, outcome) => {
    state.running = false
    try {
      if (!disposed) {
        const findings = parseFindings(outcome && outcome.output)
        if (findings.length > 0) warn(state, findings)
        else if (!outcome || outcome.code !== 0) {
          const reason = outcome && outcome.reason ? outcome.reason : `exit ${outcome ? outcome.code : 'null'}`
          noteFailure(state.root, `check failed: ${reason}`)
        }
      }
    } catch {
      // a broken report must not break the turn
    }
    try {
      if (!disposed && state.again) {
        start(state)
        return
      }
      pending.delete(state.file)
    } catch {
      pending.delete(state.file)
    }
  }

  const onToolResult = (exec, result) => {
    try {
      if (disposed || !exec || typeof exec !== 'object') return
      if (result && result.isError === true) return
      if (!WRITE_TOOLS.has(String(exec.name || '').toLowerCase())) return
      const target = toolPath(exec.arguments)
      if (!target) return
      const root = opts.root || safe(() => rootFinder.forAgent(exec.agent), '')
      if (!root) return
      let file = ''
      try {
        file = path.resolve(root, target)
      } catch {
        return
      }
      const rel = relativeToRoot(root, file)
      if (!rel || rel === '..' || rel.startsWith('../')) return
      if (rel.toLowerCase().indexOf(`${BOARD_DIR.toLowerCase()}/`) !== 0) return
      const name = rel.slice(rel.lastIndexOf('/') + 1)
      if (!CARD_NAME.test(name)) return
      const agent = exec.agent
      if (!agent || typeof agent.inject !== 'function') return
      const cardId = name.replace(/\.md$/i, '')
      const state = pending.get(file)
      if (state) {
        // The card changed again while its check is running: one more run
        // covers the final state, and the burst stays two checks, not ten.
        state.again = true
        state.agent = agent
        return
      }
      const fresh = { file, root, cardId, agent, running: false, again: false }
      remember(pending, file, fresh)
      start(fresh)
    } catch {
      // never throw into the host's event emission
    }
  }

  const off = safe(() => ctx.on('tools/result', onToolResult), null)

  return () => {
    if (disposed) return
    disposed = true
    pending.clear()
    warned.clear()
    safe(() => off && off())
  }
}
