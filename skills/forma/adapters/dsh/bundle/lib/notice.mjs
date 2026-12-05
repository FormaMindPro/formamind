// Protocol update notice for the main-session start.
//
// The bundle does not guess versions and never touches the network itself: the
// project already owns a check core (`.claude/hooks/check-repo-update.sh`)
// that compares the installed protocol version from
// `.forma/install-manifest.json` with the version published on GitHub, keeps
// the once-a-day stamp and exits silently on any failure. This module is the
// DSH wrapper around that core: it decides whether the core is worth running,
// runs it under a hard timeout, and turns the first meaningful line of its
// answer into one short line for the session-start text.
//
// Guarantees:
// - no network code here: the core is the only process that may fetch;
// - the session start is never blocked: the returned promise is bounded by
//   `noticeTimeoutMs` and never rejects;
// - every failure (no manifest, no core, a fresh stamp, a crash, a timeout, a
//   non-zero exit, a garbage answer) resolves to an empty string;
// - a fresh daily stamp means the core is not even spawned, and at most one
//   line is produced per project root per process and local day.
//
// Integration: the bundle calls `register(ctx)` once in `apply` and awaits
// `collect({ root, agent })` on the main-session start path (the same place
// that builds the `[forma-engine session start]` text); the non-empty line is
// appended there. All settings come from `ctx.config` with the defaults below.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { cwdOf, findProjectRoot, isMainSession } from './root.mjs'
import { nodeExecutable, safe } from './util.mjs'

const DEFAULT_CORE = '.claude/hooks/check-repo-update.sh'
const DEFAULT_MANIFEST = '.forma/install-manifest.json'
const DEFAULT_STATE_FILE = '.claude/hooks/.repo-check-state'
const DEFAULT_TIMEOUT_MS = 5000
const DEFAULT_MAX_CHARS = 240
const MIN_TIMEOUT_MS = 200
const MAX_TIMEOUT_MS = 15000
const MIN_MAX_CHARS = 40
const MAX_MAX_CHARS = 1000
const OUTPUT_LIMIT = 64 * 1024
const READ_LIMIT = 8 * 1024
const REMEMBER_LIMIT = 64

// A line worth printing carries a version or a commit id; anything else is
// transport noise, not a protocol notice.
const VERSION_RE = /\b\d+\.\d+\.\d+\b/
const SHA_RE = /\b[0-9a-f]{7,40}\b/i
const CONTROL_RE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g
const CSI_RE = /\x1b\[[0-?]*[ -/]*[@-~]/g
const OSC_RE = /\x1b\][^\x07]*\x07/g
const SPACE_RE = /\s+/g

function textOf(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function settingPath(value, fallback) {
  const text = textOf(value)
  return text || fallback
}

function clampInt(value, fallback, min, max) {
  if (value == null || value === '') return fallback
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(max, Math.max(min, Math.floor(number)))
}

// Normalized settings: every value is safe to use even when the patch row
// overrides nothing at all.
function noticeConfig(raw) {
  const config = raw && typeof raw === 'object' ? raw : {}
  return {
    enabled: config.notice !== false,
    core: settingPath(config.noticeCore, DEFAULT_CORE),
    manifest: settingPath(config.noticeManifest, DEFAULT_MANIFEST),
    stateFile: settingPath(config.noticeStateFile, DEFAULT_STATE_FILE),
    runner: textOf(config.noticeRunner).toLowerCase(),
    shell: textOf(config.noticeShell),
    timeoutMs: clampInt(config.noticeTimeoutMs, DEFAULT_TIMEOUT_MS, MIN_TIMEOUT_MS, MAX_TIMEOUT_MS),
    maxChars: clampInt(config.noticeMaxChars, DEFAULT_MAX_CHARS, MIN_MAX_CHARS, MAX_MAX_CHARS),
  }
}

function isFile(file) {
  try {
    return fs.statSync(file).isFile()
  } catch {
    return false
  }
}

function isDirectory(target) {
  try {
    return fs.statSync(target).isDirectory()
  } catch {
    return false
  }
}

/** Read at most `limit` bytes of a small file; an empty string on any failure. */
function readSmall(file, limit) {
  try {
    const stat = fs.statSync(file)
    if (!stat.isFile()) return ''
    const size = Math.min(stat.size, limit)
    if (size <= 0) return ''
    const fd = fs.openSync(file, 'r')
    try {
      const buffer = Buffer.alloc(size)
      const read = fs.readSync(fd, buffer, 0, size, 0)
      return buffer.subarray(0, read).toString('utf8')
    } finally {
      safe(() => fs.closeSync(fd))
    }
  } catch {
    return ''
  }
}

/** The installed version from the install manifest, or an empty string. */
function installedVersion(file) {
  const text = readSmall(file, READ_LIMIT)
  if (!text) return ''
  try {
    const parsed = JSON.parse(text)
    const version = parsed && typeof parsed.version === 'string' ? parsed.version.trim() : ''
    if (!version || version.length > 64 || /\s/.test(version)) return ''
    return version
  } catch {
    return ''
  }
}

/** Local calendar day in the core's stamp format, `YYYY-MM-DD`. */
function localDay(value) {
  const date = value == null ? new Date() : value instanceof Date ? value : new Date(value)
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return ''
  const pad = (number) => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** True when the core already ran today: the first state field is the day. */
function freshStamp(file, day) {
  const text = readSmall(file, READ_LIMIT)
  if (!text || !day) return false
  const first = text.trim().split(/\s+/)[0]
  return first === day
}

/** The state path the core and the wrapper must agree on. */
function statePathOf(root, config) {
  const override = textOf(process.env.REPO_UPDATE_STATE)
  return path.resolve(root, override || config.stateFile)
}

/** Git Bash on Windows, `sh` elsewhere, unless the config names a shell. */
function defaultShell() {
  if (process.platform !== 'win32') return 'sh'
  const candidates = [
    textOf(process.env.FORMA_SHELL),
    textOf(process.env.SHELL),
    envPath('ProgramFiles', 'Git', 'bin', 'sh.exe'),
    envPath('ProgramW6432', 'Git', 'bin', 'sh.exe'),
    envPath('ProgramFiles(x86)', 'Git', 'bin', 'sh.exe'),
    envPath('ProgramFiles', 'Git', 'usr', 'bin', 'sh.exe'),
    envPath('LOCALAPPDATA', 'Programs', 'Git', 'bin', 'sh.exe'),
  ]
  for (const candidate of candidates) {
    if (candidate && isFile(candidate)) return candidate
  }
  return 'sh'
}

function envPath(name, ...rest) {
  const base = textOf(process.env[name])
  return base ? path.join(base, ...rest) : ''
}

// A POSIX shell reads its own kind of path: forward slashes work on Windows
// too, so everything handed to the shell runner takes that form.
function shellPath(value) {
  return process.platform === 'win32' ? String(value).split(path.sep).join('/') : String(value)
}

function runnerFor(core, config) {
  const ext = path.extname(core).toLowerCase()
  const byExtension = ext === '.js' || ext === '.cjs' || ext === '.mjs'
  if (config.runner === 'node' || (config.runner !== 'shell' && byExtension)) {
    return { command: nodeExecutable(), args: [core], node: true }
  }
  return { command: config.shell || defaultShell(), args: [shellPath(core)], node: false }
}

// The child's stdout is captured through a file descriptor, not a pipe: DSH
// confines tool shells so that a child process cannot be given a pipe (spawn
// fails with EPERM there), while an inherited file always works. The file
// lives in the OS temp directory, is read once after the child exits and is
// removed with its directory on every path; when even that is impossible the
// notice stays silent.
function openCapture() {
  try {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-notice-'))
    const file = path.join(dir, 'stdout')
    return { dir, file, fd: fs.openSync(file, 'w') }
  } catch {
    return null
  }
}

function removeDir(dir) {
  try {
    fs.rmSync(dir, { recursive: true, force: true })
    return true
  } catch {
    return false
  }
}

/**
 * Run the check core and return its raw stdout.
 *
 * The child gets the project root as its working directory and the resolved
 * state file, so the wrapper and the core never disagree about the stamp. A
 * non-zero exit, a spawn error or the timeout all resolve to an empty string;
 * the promise never rejects.
 */
function runCore(options) {
  const { core, root, stateFile, config } = options
  return new Promise((resolve) => {
    let settled = false
    let timer = null
    let child = null
    let capture = null
    const cleanup = () => {
      if (!capture) return
      if (capture.fd >= 0) safe(() => fs.closeSync(capture.fd))
      const dir = capture.dir
      capture = null
      if (!removeDir(dir)) {
        // A killed child may still hold its handle for a moment.
        const retry = setTimeout(() => removeDir(dir), 1000)
        if (retry.unref) retry.unref()
      }
    }
    const finish = (value) => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      cleanup()
      resolve(value)
    }
    try {
      const runner = runnerFor(core, config)
      capture = openCapture()
      if (!capture) {
        finish('')
        return
      }
      // A POSIX shell reads its own kind of path: forward slashes work on
      // Windows too, so the shell runner gets a shell-friendly form of the
      // working directory and the state file.
      const env = { ...process.env }
      env.CLAUDE_PROJECT_DIR = runner.node ? root : shellPath(root)
      env.REPO_UPDATE_STATE = runner.node ? stateFile : shellPath(stateFile)
      if (runner.node && process.versions && process.versions.electron) env.ELECTRON_RUN_AS_NODE = '1'
      child = spawn(runner.command, runner.args, {
        cwd: root,
        env,
        windowsHide: true,
        stdio: ['ignore', capture.fd, 'ignore'],
      })
      safe(() => fs.closeSync(capture.fd))
      capture.fd = -1
      child.on('error', () => finish(''))
      child.on('close', (code) => {
        if (settled) return
        finish(code === 0 ? readSmall(capture.file, OUTPUT_LIMIT) : '')
      })
      timer = setTimeout(() => {
        safe(() => child && child.kill())
        finish('')
      }, config.timeoutMs)
    } catch {
      finish('')
    }
  })
}

/**
 * Turn the core's stdout into one short printable line.
 *
 * The core is trusted to answer with its own message, but the wrapper still
 * validates: transport noise (an ANSI fragment, a control byte, an HTML or
 * JSON error body, an HTTP status page) must never reach the session text.
 */
function noticeLine(text, maxChars) {
  const cleaned = String(text == null ? '' : text).replace(OSC_RE, '').replace(CSI_RE, '')
  let line = ''
  for (const candidate of cleaned.split(/\r?\n/)) {
    const normalized = candidate.replace(CONTROL_RE, ' ').replace(SPACE_RE, ' ').trim()
    if (normalized) {
      line = normalized
      break
    }
  }
  if (!line) return ''
  if (!/[0-9]/.test(line)) return ''
  if (!/\p{L}/u.test(line)) return ''
  if (/[<>{}]/.test(line)) return ''
  if (!VERSION_RE.test(line) && !SHA_RE.test(line)) return ''
  if (line.length > maxChars) {
    line = `${line.slice(0, Math.max(1, maxChars - 3)).trimEnd()}...`
  }
  return line
}

function rootOf(options) {
  const given = textOf(options.root)
  if (given) {
    const resolved = path.resolve(given)
    return isDirectory(resolved) ? resolved : ''
  }
  if (options.agent) return findProjectRoot(cwdOf(options.agent)) || ''
  return ''
}

/**
 * Create the start-notice feature.
 *
 * @param {object} ctx - the plugin context; `ctx.config` is the only field
 *   read (missing keys fall back to the defaults inside this module).
 * @returns {{enabled: boolean, collect: (options: object) => Promise<string>}}
 *   `enabled` is false when the feature is switched off; `collect` returns one
 *   short line or an empty string and never rejects.
 */
export function register(ctx) {
  const config = noticeConfig(ctx && ctx.config)
  const checked = new Map()

  const remember = (root, day) => {
    if (checked.size >= REMEMBER_LIMIT) checked.clear()
    checked.set(root, day)
  }

  /**
   * @param {object} options - `{ root?: string, agent?: object, now?: Date }`.
   *   When `root` is absent it is derived from the agent's session cwd; when
   *   `agent` is present and is not a main session, nothing is produced.
   */
  async function collect(options) {
    try {
      if (!config.enabled) return ''
      const opts = options && typeof options === 'object' ? options : {}
      const root = rootOf(opts)
      if (!root) return ''
      if (opts.agent && !isMainSession(opts.agent)) return ''
      const day = localDay(opts.now) || localDay()
      if (checked.get(root) === day) return ''

      const manifest = path.resolve(root, config.manifest)
      if (!installedVersion(manifest)) return ''
      const stateFile = statePathOf(root, config)
      if (freshStamp(stateFile, day)) return ''
      const core = path.resolve(root, config.core)
      if (!isFile(core)) return ''

      // One attempt per root and day in this process: a resumed session must
      // not repeat the line the startup already delivered, and a core that
      // timed out is not retried on every start.
      remember(root, day)
      const answer = await runCore({ core, root, stateFile, config })
      return noticeLine(answer, config.maxChars)
    } catch {
      return ''
    }
  }

  return { enabled: config.enabled, collect }
}
