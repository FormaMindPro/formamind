// RAM-disk start line: on the start of a main session the bundle says one
// line about the machine's temporary RAM disk - the path when it is mounted,
// and, when it is not, one provisioning attempt followed by one degradation
// line naming os.tmpdir().
//
// The start is never blocked: the probe runs on the next tick, the provision
// runs as a child process with a hard timeout, and nothing is thrown into the
// session. A refusal is quiet: the session hears the one line only, and a
// missing project root, script or executable is a reason to degrade, never an
// error to report.
//
// The module exports one function - register(ctx) - and takes its options from
// ctx.config, with the defaults below. index.js wires it; this file only
// carries the feature.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { cwdOf, findProjectRoot, isMainSession, sessionIdOf } from './root.mjs'
import { createInjectionMessage, safe } from './util.mjs'

const HEADER = '[forma-engine ramdisk]'
const IS_WINDOWS = process.platform === 'win32'

/** The machine's temp RAM disk; the same address the vdisk-setup skill uses. */
const DEFAULT_PATH = IS_WINDOWS ? 'R:\\forma-tmp' : '/dev/shm/forma-tmp'

/**
 * The machine's provision: the project's own vdisk-setup script, run once.
 * It is machine-local; nothing outside this default hardcodes the machine.
 */
const DEFAULT_SETUP_COMMAND = IS_WINDOWS ? 'powershell.exe' : ''
const DEFAULT_SETUP_ARGS = IS_WINDOWS
  ? ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', '.forma/skills/vdisk-setup/scripts/setup-ramdisk.ps1']
  : []

const DEFAULTS = Object.freeze({
  ramdisk: true,
  ramdiskPath: DEFAULT_PATH,
  ramdiskSetupCommand: DEFAULT_SETUP_COMMAND,
  ramdiskSetupArgs: Object.freeze(DEFAULT_SETUP_ARGS.slice()),
  ramdiskTimeoutMs: 20000,
})

const SESSION_LIMIT = 500

function asObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function textOf(value, fallback) {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  return trimmed || fallback
}

function listOf(value, fallback) {
  if (!Array.isArray(value)) return fallback.slice()
  const items = []
  for (const item of value) {
    if (typeof item === 'string' && item.trim()) items.push(item.trim())
  }
  return items
}

function integerOf(value, fallback, min, max) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, Math.floor(value)))
}

/** Merge the bundle options with the module defaults; never throws. */
function readOptions(raw) {
  const source = asObject(raw)
  const fallback = textOf(source.ramdiskFallback, '')
  return {
    enabled: typeof source.ramdisk === 'boolean' ? source.ramdisk : DEFAULTS.ramdisk,
    path: textOf(source.ramdiskPath, DEFAULTS.ramdiskPath),
    fallback: fallback || safe(() => os.tmpdir(), '') || '.',
    setupCommand: textOf(source.ramdiskSetupCommand, DEFAULTS.ramdiskSetupCommand),
    setupArgs: listOf(source.ramdiskSetupArgs, DEFAULTS.ramdiskSetupArgs),
    timeoutMs: integerOf(source.ramdiskTimeoutMs, DEFAULTS.ramdiskTimeoutMs, 200, 120000),
  }
}

/** A configured value can never turn the single line into two. */
function singleLine(value) {
  return String(value).replace(/[\r\n]+/g, ' ')
}

function mountedLine(target) {
  return `${HEADER} RAM-\u0434\u0438\u0441\u043a \u0441\u043c\u043e\u043d\u0442\u0438\u0440\u043e\u0432\u0430\u043d: ${singleLine(target)}`
}

function provisionedLine(target) {
  return `${HEADER} RAM-\u0434\u0438\u0441\u043a \u043f\u043e\u0434\u0433\u043e\u0442\u043e\u0432\u043b\u0435\u043d: ${singleLine(target)}`
}

function degradedLine(fallback) {
  return `${HEADER} RAM-\u0434\u0438\u0441\u043a \u043d\u0435\u0434\u043e\u0441\u0442\u0443\u043f\u0435\u043d: \u0440\u0430\u0431\u043e\u0442\u0430 \u0438\u0434\u0451\u0442 \u043d\u0430 ${singleLine(fallback)}`
}

/** True when the path is a writable directory: a mounted, usable RAM disk. */
function diskReady(target) {
  try {
    if (!target) return false
    if (!fs.statSync(target).isDirectory()) return false
    const probe = path.join(target, `.forma-ramdisk-${process.pid}-${Date.now().toString(36)}.probe`)
    fs.writeFileSync(probe, 'ok')
    safe(() => fs.unlinkSync(probe))
    return true
  } catch {
    return false
  }
}

/**
 * One provisioning attempt, bounded by the timeout. Never rejects: every
 * outcome - exit code, spawn error, kill on timeout - settles as a boolean.
 */
function provisionOnce(options, cwd) {
  return new Promise((resolve) => {
    let settled = false
    let child = null
    let timer = null
    const finish = (value) => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      resolve(value)
    }
    try {
      const env = { ...process.env }
      if (process.versions && process.versions.electron) env.ELECTRON_RUN_AS_NODE = '1'
      child = spawn(options.setupCommand, options.setupArgs.slice(), {
        cwd,
        env,
        windowsHide: true,
        stdio: 'ignore',
      })
      if (!child || typeof child.on !== 'function') {
        finish(false)
        return
      }
      child.on('error', () => finish(false))
      child.on('exit', (code) => finish(code === 0))
      timer = setTimeout(() => {
        safe(() => child.kill())
        finish(false)
      }, options.timeoutMs)
      safe(() => timer.unref())
      safe(() => child.unref())
    } catch {
      finish(false)
    }
  })
}

/** Deliver exactly one line: ready, provisioned or degraded. Never throws. */
async function deliverLine(agent, root, options, state) {
  if (state.disposed) return
  let line = ''
  try {
    if (diskReady(options.path)) {
      line = mountedLine(options.path)
    } else {
      const canProvision = Boolean(options.setupCommand) && options.setupArgs.length > 0
      if (canProvision) await provisionOnce(options, root)
      line = canProvision && diskReady(options.path) ? provisionedLine(options.path) : degradedLine(options.fallback)
    }
  } catch {
    line = degradedLine(options.fallback)
  }
  if (state.disposed) return
  safe(() => {
    if (!agent || typeof agent.inject !== 'function') return
    agent.inject(createInjectionMessage(line))
  })
}

function schedule(job) {
  safe(() => {
    setImmediate(() => {
      Promise.resolve()
        .then(job)
        .catch(() => {})
    })
  })
}

/**
 * Register the RAM-disk start line on a plugin context.
 *
 * `ctx.on(type, handler)` is required; `ctx.config` carries the optional bundle
 * options - `ramdisk`, `ramdiskPath`, `ramdiskFallback`, `ramdiskSetupCommand`,
 * `ramdiskSetupArgs`, `ramdiskTimeoutMs`. Every option has a default in this
 * module, so `register({ on })` is a valid call.
 *
 * One line per main session: a repeated or resumed `agent/created` for the same
 * session adds nothing, a child session adds nothing, and a project without a
 * Forma root adds nothing. The line is injected on the next tick through
 * `agent.inject()`, never during the event and never in a way that can throw.
 *
 * @param {object} ctx - plugin context with `on` and, optionally, `config`.
 * @returns {() => void} idempotent disposer; after it no line is delivered.
 */
export function register(ctx) {
  const options = readOptions(ctx && typeof ctx === 'object' ? ctx.config : null)
  const state = { disposed: false }
  const seenSessions = new Set()
  const seenAgents = new WeakSet()
  let off = null

  if (!options.enabled || !ctx || typeof ctx.on !== 'function') {
    return function dispose() {
      state.disposed = true
    }
  }

  const onAgentCreated = (payload) => {
    try {
      if (state.disposed) return
      const agent = payload && payload.agent ? payload.agent : payload
      if (!agent || typeof agent !== 'object') return
      if (!isMainSession(agent)) return
      const root = safe(() => findProjectRoot(cwdOf(agent)), '')
      if (!root) return

      const sessionId = sessionIdOf(agent)
      if (sessionId) {
        if (seenSessions.has(sessionId)) return
        if (seenSessions.size > SESSION_LIMIT) seenSessions.clear()
        seenSessions.add(sessionId)
      } else {
        if (seenAgents.has(agent)) return
        seenAgents.add(agent)
      }

      schedule(() => deliverLine(agent, root, options, state))
    } catch {
      // a broken session must not fail agent creation
    }
  }

  off = safe(() => ctx.on('agent/created', onAgentCreated))

  return function dispose() {
    if (state.disposed) return
    state.disposed = true
    safe(() => {
      if (typeof off === 'function') off()
    })
    seenSessions.clear()
    off = null
  }
}
