/**
 * Tool usage journal for the project dashboard.
 *
 * The bundle records one line per tool call into `.forma/dashboard/tool-usage.log`,
 * in the format the Claude Code hook `.claude/hooks/tool-usage.sh` writes and the
 * summary `node .claude/scripts/tool-usage.cjs` reads:
 *
 *     YYYY-MM-DDTHH:MM <sep> node <sep> agent_id <sep> tool_name [<sep> path]
 *
 * Four fields plus an optional fifth one - the project-relative path of the file the
 * call touches. The line is an ATTEMPT, not a success: it is written before the tool
 * decides anything, so a rejected call stands in the log on a par with an executed one.
 *
 * The writer takes no decision and blocks no turn: the guard it installs always
 * returns `undefined`. A journal it cannot write never breaks the work either - the
 * failure becomes one line in `.dsh/.state/tool-usage.log` and the turn goes on.
 * Exactly one line per call: a guard invoked twice for one call, or two identical
 * calls inside a quarter of a second, leave a single line.
 *
 * The module has one entry point, `register(ctx)`; the second argument is a set of
 * seams for the tests of the zone and stays absent in the live plugin.
 */

import fs from 'node:fs'
import path from 'node:path'

import { createRootFinder, isMainSession, sessionHeaderOf, sessionIdOf } from './root.mjs'
import { safe } from './util.mjs'

const LOG_FILE = '.forma/dashboard/tool-usage.log'
const STATE_FILE = '.dsh/.state/tool-usage.log'
const SEP = ' \u00b7 '
const MAX_NODE = 32
const MAX_ID = 64
const MAX_TOOL = 64
const DEDUPE_MS = 250
const DEDUPE_LIMIT = 512
const KNOWN_NODES = ['intent', 'spec', 'kit', 'run', 'core']
const PATH_KEYS = ['file_path', 'notebook_path', 'path', 'filePath', 'notebookPath']
const COMMAND_KEYS = ['command', 'cmd']
const PROJECT_PATH_RE = /(?:project|\.claude|\.forma|\.devtool)\/[^\s"';|&<>`]+/
const NO_TOOL = 'no tool_name in the tool call'

const HEADER = [
  '# Tool log by node - written by the forma-engine bundle on every tool call, append-only.',
  '# Summary: node .claude/scripts/tool-usage.cjs',
  '#',
  '# Format: YYYY-MM-DDTHH:MM \u00b7 node \u00b7 agent_id \u00b7 tool_name [\u00b7 path]',
  '# Node `session` - a call the bundle cannot tie to a node; the main session is `intent`.',
  '# Node `!ERROR` - the writer itself broke; the tool field holds the reason.',
  '#',
  '# This file existing = the writer ran at least once. No file - the writer is not alive,',
  '# which is not the same as "there were no calls".',
  '#',
  '# ATTEMPTS HERE, NOT SUCCESSES. The line is written before the call is decided:',
  '# a rejected call stands in the log on a par with an executed one.',
  '',
].join('\n')

/** Trimmed string cut to `limit` characters; anything but a string becomes ''. */
function clip(value, limit) {
  const text = typeof value === 'string' ? value.trim() : ''
  return text.length > limit ? text.slice(0, limit) : text
}

/** Lowercase word of a role name: `kit` from `Kit` or `kit-3`, `''` from noise. */
function roleWord(value) {
  const text = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (!text) return ''
  const cut = text.indexOf('-')
  return (cut > 0 ? text.slice(0, cut) : text).replace(/[^a-z]/g, '')
}

/** Agent name kept as it is but safe for a field of the journal. */
function ownName(value) {
  const text = typeof value === 'string' ? value.trim().toLowerCase() : ''
  return text.replace(/[^a-z0-9_.-]/g, '')
}

function headerOf(agent) {
  return safe(() => sessionHeaderOf(agent), null) || {}
}

/**
 * Node the call belongs to: the role word of the agent when it names a known node,
 * `intent` for the main session (it is always Intent), the agent's own name for any
 * other child, `session` when nothing is left to say.
 */
function nodeOf(agent, explicit) {
  const forced = ownName(explicit)
  if (forced) return clip(forced, MAX_NODE)

  const header = headerOf(agent)
  const candidates = [
    agent && agent.role,
    agent && agent.node,
    agent && agent.agentType,
    agent && agent.type,
    agent && agent.name,
    header.role,
    header.agent,
    header.agentName,
    header.name,
    header.preset,
  ]
  for (const candidate of candidates) {
    const word = roleWord(candidate)
    if (word && KNOWN_NODES.includes(word)) return word
  }
  if (safe(() => isMainSession(agent), true)) return 'intent'
  for (const candidate of candidates) {
    const name = ownName(candidate)
    if (name) return clip(name, MAX_NODE)
  }
  return 'session'
}

/** Agent id of the call: the session id when the host gives one, else `-`. */
function agentIdOf(agent) {
  const session = clip(safe(() => sessionIdOf(agent), ''), MAX_ID)
  if (session) return session
  return clip(agent && agent.id, MAX_ID) || '-'
}

/** Path of the call as a project-relative string with forward slashes, or ''. */
function relativePath(root, value) {
  let text = typeof value === 'string' ? value.trim() : ''
  if (!text) return ''
  text = text.replace(/[\r\n\t]/g, ' ').trim()
  text = text.replace(/^["']/, '').replace(/["']$/, '')
  text = text.replace(/[\\]+/g, '/')
  text = text.replace(/[,.;:)\]}]+$/, '')
  text = text.replace(/^\.\//, '')
  if (!text) return ''

  const base = String(root || '').replace(/[\\]+/g, '/').replace(/\/+$/, '')
  if (base) {
    const prefix = base.toLowerCase() + '/'
    if (text.toLowerCase().startsWith(prefix)) return text.slice(prefix.length)
    const name = base.slice(base.lastIndexOf('/') + 1)
    if (name) {
      const marker = ('/' + name + '/').toLowerCase()
      const at = text.toLowerCase().indexOf(marker)
      if (at >= 0) return text.slice(at + marker.length)
    }
  }
  return text
}

/** Path the call touches: a file argument of the tool, else a project path in a command. */
function pathOf(args, root) {
  if (!args || typeof args !== 'object') return ''
  let value = ''
  for (const key of PATH_KEYS) {
    const candidate = args[key]
    if (typeof candidate === 'string' && candidate.trim()) {
      value = candidate
      break
    }
  }
  if (!value) {
    for (const key of COMMAND_KEYS) {
      const candidate = args[key]
      if (typeof candidate !== 'string' || !candidate.trim()) continue
      const match = PROJECT_PATH_RE.exec(candidate)
      if (match) {
        value = match[0]
        break
      }
    }
  }
  return relativePath(root, value)
}

/** Local `YYYY-MM-DDTHH:MM`, the stamp the dashboard journal has always carried. */
function stampOf(date) {
  const pad = (value) => String(value).padStart(2, '0')
  return (
    date.getFullYear() +
    '-' +
    pad(date.getMonth() + 1) +
    '-' +
    pad(date.getDate()) +
    'T' +
    pad(date.getHours()) +
    ':' +
    pad(date.getMinutes())
  )
}

function lineOf(stamp, node, agentId, tool, file) {
  const parts = [stamp, node, agentId, tool]
  if (file) parts.push(file)
  return parts.join(SEP) + '\n'
}

function appendLine(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  if (!fs.existsSync(file)) fs.appendFileSync(file, HEADER, 'utf8')
  fs.appendFileSync(file, text, 'utf8')
}

function appendState(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.appendFileSync(file, text, 'utf8')
}

function errorText(error) {
  if (error && typeof error.message === 'string' && error.message.trim()) return error.message.trim()
  return String(error)
}

/**
 * Installs the tool usage journal on the bundle context.
 *
 * The guard is synchronous and deny-only, so the line is an attempt and never a
 * verdict: `onCall` returns `undefined` for every call, written or not.
 *
 * @param {object} ctx - plugin context of the bundle; `inject` must carry `tools`.
 * @param {object} [options] - test seams, absent in the live plugin.
 * @param {string} [options.root] - project root; otherwise taken from the calling agent.
 * @param {string} [options.logFile] - journal path relative to the root.
 * @param {string} [options.stateFile] - failure journal path relative to the root.
 * @param {Date|(() => Date)} [options.now] - clock of the journal.
 * @param {(file: string, text: string) => void} [options.write] - journal append.
 * @param {(file: string, text: string) => void} [options.writeState] - failure append.
 * @param {string} [options.node] - node name override.
 * @param {boolean} [options.enabled] - `false` installs nothing.
 * @returns {() => void} removes the guard; safe to call more than once.
 */
export function register(ctx, options = {}) {
  const config = options && typeof options === 'object' ? options : {}
  if (config.enabled === false) return () => {}

  const explicitRoot = typeof config.root === 'string' && config.root ? path.resolve(config.root) : ''
  const logName = typeof config.logFile === 'string' && config.logFile ? config.logFile : LOG_FILE
  const stateName = typeof config.stateFile === 'string' && config.stateFile ? config.stateFile : STATE_FILE
  const write = typeof config.write === 'function' ? config.write : appendLine
  const writeState = typeof config.writeState === 'function' ? config.writeState : appendState
  const forcedNode = typeof config.node === 'string' ? config.node : ''
  const clock =
    typeof config.now === 'function'
      ? config.now
      : config.now instanceof Date
        ? () => config.now
        : () => new Date()

  const rootFinder = createRootFinder()
  const seen = new WeakSet()
  const recent = new Map()
  let noted = false

  const clockDate = () => {
    const value = safe(() => clock(), null)
    return value instanceof Date && !Number.isNaN(value.getTime()) ? value : new Date()
  }

  const remember = (key, ms) => {
    if (recent.size >= DEDUPE_LIMIT) {
      for (const [stored, at] of recent) {
        if (ms - at >= DEDUPE_MS) recent.delete(stored)
      }
      if (recent.size >= DEDUPE_LIMIT) recent.clear()
    }
    recent.set(key, ms)
  }

  /** One line into the failure journal per registration; never more, never a throw. */
  const note = (root, reason) => {
    if (noted) return
    noted = true
    safe(() =>
      writeState(
        path.resolve(root, stateName),
        clockDate().toISOString() + ' [forma-engine tool-usage] ' + reason + '\n',
      ),
    )
  }

  const onCall = (execution) => {
    try {
      if (!execution || typeof execution !== 'object') return undefined
      if (seen.has(execution)) return undefined
      seen.add(execution)

      const agent = execution.agent || null
      const root = explicitRoot || safe(() => rootFinder.forAgent(agent), '')
      if (!root) return undefined

      const tool = clip(execution.name, MAX_TOOL)
      const node = tool ? nodeOf(agent, forcedNode) : '!ERROR'
      const agentId = tool ? agentIdOf(agent) : '-'
      const label = tool || NO_TOOL
      const file = tool ? pathOf(execution.arguments, root) : ''

      const date = clockDate()
      const ms = date.getTime()
      const key = node + '|' + agentId + '|' + label + '|' + file
      const previous = recent.get(key)
      if (typeof previous === 'number' && ms - previous < DEDUPE_MS) return undefined
      remember(key, ms)

      const journal = path.resolve(root, logName)
      try {
        write(journal, lineOf(stampOf(date), node, agentId, label, file))
      } catch (error) {
        note(root, 'cannot write ' + journal + ': ' + errorText(error))
      }
    } catch {
      // The journal takes no decision and never breaks the turn.
    }
    return undefined
  }

  const disposer = safe(
    () => (ctx && ctx.tools && typeof ctx.tools.guard === 'function' ? ctx.tools.guard(onCall) : undefined),
    undefined,
  )

  let removed = false
  return () => {
    if (removed) return
    removed = true
    safe(() => {
      if (typeof disposer === 'function') disposer()
      else if (disposer && typeof disposer.dispose === 'function') disposer.dispose()
    })
    recent.clear()
  }
}
