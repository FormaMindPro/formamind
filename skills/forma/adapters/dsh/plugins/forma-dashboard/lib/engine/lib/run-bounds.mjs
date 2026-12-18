/**
 * Run node write boundaries for DeepSeek Harness.
 *
 * The Run node executes an assignment. It does not confirm the work, it does not move its own
 * card into done, and it does not rewrite the goal or the law while it works. Under DSH an agent
 * carries no role field, so the node is recognised by its name path in the subagent catalog
 * (`run`, `run-node`, `run-node/helper`), by the `agentPreset` of its session, or through the
 * parent session of an unnamed child.
 *
 * The boundaries are the ones `.claude/hooks/guard-run-boundaries.cjs` enforces for file edits:
 *   - `GOAL.md` and `AGENTS.md` stay frozen (AGENTS.md section 5, prohibition 8);
 *   - card material is written only under `project/cards/card-NNN/` (AGENTS.md section 6);
 *   - a board card is not moved into done by its doer (section 5, prohibition 1).
 *
 * A violation returns one reason line to the model and leaves exactly one line in the host log.
 * The guard never throws: a call it cannot attribute to Run is allowed, so an unnamed child
 * session and a non-Run node never receive a false denial.
 *
 * The file exports exactly one function, `register(ctx, options)`. It is not wired into
 * `index.js` by this card: the engine owner calls it from `apply` and disposes the result.
 */

import path from 'node:path'
import { createRootFinder } from './root.mjs'
import { safe } from './util.mjs'

const FILE_TOOL_KEYS = new Set([
  'write',
  'edit',
  'multiedit',
  'notebookedit',
  'writefile',
  'editfile',
  'strreplaceeditor'
])

const TARGET_KEYS = [
  'file_path',
  'filePath',
  'path',
  'notebook_path',
  'notebookPath',
  'target_file',
  'targetFile'
]

const RUN_NAME_RE = /^run(?:[._-]|$)/i
const PROTECTED_RE = /(^|\/)(?:goal|agents)\.md$/i
const CARDS_DIR_RE = /(^|\/)project\/cards(\/|$)/i
const CARD_FOLDER_RE = /(^|\/)project\/cards\/card-\d+(\/|$)/i
const CARDS_README_RE = /(^|\/)project\/cards\/readme\.md$/i
const BOARD_DIR_RE = /(^|\/)\.devtool\/features(\/|$)/i
const DONE_RE = /status:\s*["']?done["']?/i

/** The tool name without separators and case, so Write, write and write_file agree. */
function toolKey(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

function isFileTool(name) {
  return FILE_TOOL_KEYS.has(toolKey(name))
}

/** The write target of a file tool, or an empty string when the call names none. */
function targetPath(args) {
  for (const key of TARGET_KEYS) {
    const value = args[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
}

/** The text a file tool is about to write; covers Write, Edit, MultiEdit and NotebookEdit. */
function incomingText(args) {
  const chunks = []
  for (const key of ['content', 'new_string', 'new_str', 'new_source', 'newText', 'text']) {
    if (typeof args[key] === 'string') chunks.push(args[key])
  }
  if (Array.isArray(args.edits)) {
    for (const edit of args.edits) {
      if (!edit || typeof edit !== 'object') continue
      for (const key of ['new_string', 'new_str', 'newText', 'text']) {
        if (typeof edit[key] === 'string') chunks.push(edit[key])
      }
    }
  }
  return chunks.join('\n')
}

/** A path relative to the project root, with slashes; an outside path is returned as written. */
function relativePath(root, target) {
  let raw = String(target == null ? '' : target).trim()
  if (raw.length >= 2) {
    const first = raw[0]
    const last = raw[raw.length - 1]
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) raw = raw.slice(1, -1)
  }
  raw = raw.replace(/\\/g, '/')
  if (!raw) return ''
  const absolute = path.isAbsolute(raw) || /^[A-Za-z]:\//.test(raw)
  if (absolute && root) {
    const rel = path.relative(path.resolve(root), path.resolve(raw)).replace(/\\/g, '/')
    if (rel && rel !== '..' && !rel.startsWith('../') && !path.isAbsolute(rel)) return rel
  }
  return raw.replace(/^\.\//, '')
}

/** True when a name path names the Run node at any level, so its children inherit the boundary. */
function namePathIsRun(value) {
  const text = String(value == null ? '' : value).trim()
  if (!text) return false
  return text.split('/').some((segment) => RUN_NAME_RE.test(segment))
}

function sessionHeaderOf(agent) {
  const session = agent && agent.session
  return session && typeof session === 'object' ? session.header || null : null
}

/** Read a host service without letting a missing service turn into a crash. */
function serviceOf(ctx, name) {
  return safe(() => {
    if (ctx && typeof ctx.get === 'function') {
      const service = ctx.get(name)
      if (service) return service
    }
    return ctx ? ctx[name] : null
  }, null)
}

/** Build the Run probe: explicit option, then catalog name path, then parent/preset ancestry. */
function createRunProbe(ctx, options) {
  if (typeof options.isRun === 'function') {
    return (agent) => {
      try {
        return options.isRun(agent) === true
      } catch {
        return false
      }
    }
  }
  const ownNameIsRun = (agent, service) => {
    const header = sessionHeaderOf(agent)
    if (header && namePathIsRun(header.agentPreset)) return true
    const names = safe(() => {
      if (!service || typeof service.namesOf !== 'function') return null
      return service.namesOf(agent)
    }, null)
    return Boolean(names && namePathIsRun(names.self))
  }

  return (agent) => {
    const subagents = serviceOf(ctx, 'subagents')
    if (ownNameIsRun(agent, subagents)) return true
    const agents = serviceOf(ctx, 'agents')
    let header = sessionHeaderOf(agent)
    for (let depth = 0; depth < 8 && header && header.parentSession; depth += 1) {
      const parent = safe(() => {
        if (!agents || typeof agents.get !== 'function') return null
        return agents.get(header.parentSession)
      }, null)
      if (!parent) return false
      if (ownNameIsRun(parent, subagents)) return true
      header = sessionHeaderOf(parent)
    }
    return false
  }
}

/** Resolve the log sink without letting a missing logger turn a denial into a crash. */
function createLog(ctx, options) {
  if (typeof options.log === 'function') {
    return (line) => safe(() => options.log(line))
  }
  const logger = safe(() => (ctx ? ctx.logger : null), null)
  if (logger && typeof logger.warn === 'function') {
    return (line) => safe(() => logger.warn(line))
  }
  return (line) => safe(() => console.warn(line))
}

function oneLine(value) {
  return String(value == null ? '' : value)
    .replace(/\s+/g, ' ')
    .trim()
}

function protectedReason(rel) {
  return (
    'Run does not edit ' +
    rel +
    ': a goal and the law stay frozen until the human confirms (AGENTS.md section 5, prohibition 8).'
  )
}

function cardMaterialReason(rel) {
  return (
    'Run writes card material only under project/cards/card-NNN/: ' +
    rel +
    ' is outside it (AGENTS.md section 6).'
  )
}

function doneReason(rel) {
  return (
    'Run confirms nothing: moving ' +
    rel +
    ' into done is the receiving node\'s decision, never the doer\'s (AGENTS.md section 5, prohibition 1).'
  )
}

/**
 * Register the Run write boundary on the host tool guard.
 *
 * @param {object} ctx DSH plugin context. `ctx.tools.guard` installs the guard; `ctx.subagents`
 *   (or `ctx.get('subagents')`) supplies the subagent name path; `ctx.agents` (or
 *   `ctx.get('agents')`) resolves a parent session for an unnamed child; `ctx.logger.warn`
 *   receives the denial line.
 * @param {object} [options]
 * @param {(agent: object) => boolean} [options.isRun] explicit node probe; when supplied it
 *   replaces the name-path, preset and parent-session detection.
 * @param {(line: string) => void} [options.log] log sink; replaces `ctx.logger.warn`.
 * @returns {{guard: (execution: object) => (string|undefined), dispose: () => void}} the installed
 *   guard (the same function the host calls) and a disposer that unregisters it once.
 *
 * The returned guard is synchronous: a string denies the call and is shown to the model, while
 * `undefined` lets the host execute it. Every denial adds exactly one log line and never throws.
 */
export function register(ctx, options = {}) {
  const opts = options || {}
  const rootFinder = createRootFinder()
  const isRun = createRunProbe(ctx, opts)
  const log = createLog(ctx, opts)

  const guard = (execution) => {
    try {
      if (!execution || typeof execution !== 'object') return undefined
      if (!isFileTool(execution.name)) return undefined
      const agent = execution.agent || null
      if (!isRun(agent)) return undefined
      const root = rootFinder.forAgent(agent)
      if (!root) return undefined
      const args = execution.arguments && typeof execution.arguments === 'object'
        ? execution.arguments
        : {}
      const rel = oneLine(relativePath(root, targetPath(args)))
      if (!rel) return undefined

      let reason = ''
      if (PROTECTED_RE.test(rel)) reason = protectedReason(rel)
      else if (CARDS_DIR_RE.test(rel) && !CARDS_README_RE.test(rel) && !CARD_FOLDER_RE.test(rel)) {
        reason = cardMaterialReason(rel)
      } else if (BOARD_DIR_RE.test(rel) && DONE_RE.test(incomingText(args))) {
        reason = doneReason(rel)
      }
      if (!reason) return undefined

      const line = oneLine('[forma-engine] Run boundary denied ' + execution.name + ' ' + rel + ': ' + reason)
      log(line)
      return reason
    } catch {
      return undefined
    }
  }

  const tools = safe(() => (ctx ? ctx.tools : null), null)
  let offGuard = null
  if (tools && typeof tools.guard === 'function') {
    offGuard = safe(() => tools.guard(guard), null)
  }
  let disposed = false

  return {
    guard,
    dispose() {
      if (disposed) return
      disposed = true
      safe(() => {
        if (typeof offGuard === 'function') offGuard()
      })
    }
  }
}
