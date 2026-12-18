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
import {
  extractShellCommand,
  isCardMoveCloseSegment,
  isShellTool,
  isWriteSegment,
  tokenizeShellSegments
} from './protect.mjs'
import { createRootFinder, sessionHeaderOf } from './root.mjs'
import { safe } from './util.mjs'

const FILE_TOOL_KEYS = new Set([
  'write',
  'edit',
  'multiedit',
  'notebookedit',
  'writefile',
  'editfile',
  'writetofile',
  'replacefilecontent',
  'multireplacefilecontent',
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
const VERIFIER_NAME_RE = /^(?:verifier|test-executor)(?:[._-]|$)/i
const PROTECTED_RE = /(^|\/)(?:goal|agents|claude)\.md$|(^|\/)protected-paths\.json$/i
const CARDS_DIR_RE = /(^|\/)project\/cards(\/|$)/i
const CARD_FOLDER_RE = /(^|\/)project\/cards\/card-\d+(\/|$)/i
const CARD_WORK_RE = /^project\/cards\/card-\d+\/work\/.+$/i
const RAM_DISK_TMP_RE = /^r:\/forma-tmp\/.+$/i
const CARDS_README_RE = /(^|\/)project\/cards\/readme\.md$/i
const BOARD_DIR_RE = /(^|\/)\.devtool\/features(\/|$)/i
const DONE_RE = /status:\s*["']?done["']?/i
const CARD_DIR_IN_CMD_RE = /\.devtool[\\/]features[^\s"'`;|&<>()]*/gi
const CARDS_IN_CMD_RE = /project[\\/]cards[^\s"'`;|&<>()]*/gi
const WRITE_LAW_IN_CMD_RE = /(?:(^|[\s"'`\/\\>|&])((?:AGENTS|CLAUDE|GOAL)\.md)\b|protected-paths\.json\b)/i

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

/** True when a name path matches the given role pattern at any level. */
function namePathMatches(value, pattern) {
  const text = String(value == null ? '' : value).trim()
  if (!text) return false
  return text.split('/').some((segment) => pattern.test(segment))
}

function isVerifierAllowedWritePath(target, root) {
  const rel = path.posix.normalize(relativePath(root, target))
  if (!rel) return false
  if (RAM_DISK_TMP_RE.test(rel)) return true
  return CARD_WORK_RE.test(rel)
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

function createRoleProbe(ctx, pattern, explicitFn) {
  if (typeof explicitFn === 'function') {
    return (agent) => {
      try {
        return explicitFn(agent) === true
      } catch {
        return false
      }
    }
  }
  const ownMatches = (agent, service) => {
    if (!agent || typeof agent !== 'object') return false
    const header = sessionHeaderOf(agent)
    for (const candidate of [
      header && header.agentPreset,
      agent.agentType,
      agent.agent_type,
      header && header.agentType,
      header && header.agent_type,
      header && header.role,
    ]) {
      if (namePathMatches(candidate, pattern)) return true
    }
    const names = safe(() => {
      if (!service || typeof service.namesOf !== 'function') return null
      return service.namesOf(agent)
    }, null)
    return Boolean(names && namePathMatches(names.self, pattern))
  }

  return (agent) => {
    const subagents = serviceOf(ctx, 'subagents')
    if (ownMatches(agent, subagents)) return true
    const agents = serviceOf(ctx, 'agents')
    let header = sessionHeaderOf(agent)
    for (let depth = 0; depth < 8 && header && header.parentSession; depth += 1) {
      const parent = safe(() => {
        if (!agents || typeof agents.get !== 'function') return null
        return agents.get(header.parentSession)
      }, null)
      if (!parent) return false
      if (ownMatches(parent, subagents)) return true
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

function cardMoveCloseReason() {
  return (
    'Run/Verifier confirms nothing: moving a card into done/close/accept/core-close ' +
    'is the receiving node\'s decision, never the doer\'s (AGENTS.md section 5, prohibition 1).'
  )
}

function verifierWriteReason(rel) {
  return (
    'Verifier writes only inside project/cards/card-NNN/work/ or R:/forma-tmp/: ' +
    (rel || '(no path)') +
    ' is denied (AGENTS.md section 5, prohibition 1; section 6).'
  )
}

/**
 * Register the Run and Verifier write boundaries on the host tool guard.
 *
 * @param {object} ctx DSH plugin context.
 * @param {object} [options]
 * @returns {{guard: (execution: object) => (string|undefined), dispose: () => void}}
 */
export function register(ctx, options = {}) {
  const opts = options || {}
  const rootFinder = createRootFinder()
  const isRun = createRoleProbe(ctx, RUN_NAME_RE, opts.isRun)
  const isVerifier = createRoleProbe(ctx, VERIFIER_NAME_RE, opts.isVerifier)
  const log = createLog(ctx, opts)

  const deny = (toolName, target, reason) => {
    const line = oneLine('[forma-engine] Boundary denied ' + toolName + ' ' + target + ': ' + reason)
    log(line)
    return reason
  }

  const guard = (execution) => {
    try {
      if (!execution || typeof execution !== 'object') return undefined
      const agent = execution.agent || null
      const run = isRun(agent)
      const verifier = isVerifier(agent)
      if (!run && !verifier) return undefined
      const root = rootFinder.forAgent(agent)
      if (!root) return undefined
      const args = execution.arguments && typeof execution.arguments === 'object'
        ? execution.arguments
        : {}

      if (isShellTool(execution.name)) {
        const command = extractShellCommand(args)
        if (!command) return undefined
        for (const seg of tokenizeShellSegments(command)) {
          if (isCardMoveCloseSegment(seg)) {
            return deny(execution.name, 'card-move', cardMoveCloseReason())
          }
          if (!isWriteSegment(seg)) continue
          if (WRITE_LAW_IN_CMD_RE.test(seg.raw)) {
            const m = /(?:(^|[\s"'`\/\\>|&])((?:AGENTS|CLAUDE|GOAL)\.md|protected-paths\.json)\b)/i.exec(seg.raw)
            const hit = oneLine(relativePath(root, (m && m[2]) || 'protected file'))
            return deny(execution.name, hit, protectedReason(hit))
          }
          if (run && !/\b(?:new-card|card-move)(?:\.cjs)?\b/i.test(seg.stripped)) {
            for (const m of seg.raw.matchAll(CARD_DIR_IN_CMD_RE)) {
              const hit = oneLine(relativePath(root, m[0]))
              return deny(
                execution.name,
                hit,
                'Run does not write cards directly: ' + hit + ' goes through new-card.cjs / card-move.cjs (AGENTS.md section 6).'
              )
            }
          }
          if (run) {
            for (const m of seg.raw.matchAll(CARDS_IN_CMD_RE)) {
              const hit = oneLine(relativePath(root, m[0]))
              if (CARDS_DIR_RE.test(hit) && !CARDS_README_RE.test(hit) && !CARD_FOLDER_RE.test(hit)) {
                return deny(execution.name, hit, cardMaterialReason(hit))
              }
            }
          }
          if (verifier) {
            for (const m of seg.raw.matchAll(CARD_DIR_IN_CMD_RE)) {
              const hit = oneLine(relativePath(root, m[0]))
              return deny(execution.name, hit, verifierWriteReason(hit))
            }
          }
        }
        return undefined
      }

      if (!isFileTool(execution.name)) return undefined
      const rawTarget = targetPath(args)
      const rel = oneLine(relativePath(root, rawTarget))
      if (!rel) return undefined

      let reason = ''
      if (PROTECTED_RE.test(rel)) reason = protectedReason(rel)
      else if (verifier && !isVerifierAllowedWritePath(rawTarget, root)) {
        reason = verifierWriteReason(rel)
      } else if (run && CARDS_DIR_RE.test(rel) && !CARDS_README_RE.test(rel) && !CARD_FOLDER_RE.test(rel)) {
        reason = cardMaterialReason(rel)
      } else if (run && BOARD_DIR_RE.test(rel) && DONE_RE.test(incomingText(args))) {
        reason = doneReason(rel)
      }
      if (!reason) return undefined

      return deny(execution.name, rel, reason)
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
