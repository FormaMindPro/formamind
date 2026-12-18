// Synchronous tool guard: tries the native `forma-core guard PreToolUse`
// fast-path when installed (unless `FORMA_DISABLE_NATIVE=1`), and falls back
// transparently to the JS guard for destructive shell commands against
// protected paths, wildcard recursive deletions, dangerous git commands, and
// writes to the root law (AGENTS.md and its fallbacks). The native fast-path
// adds AST Bash/PowerShell lexing, kit-scope checks, PreToolUse credential
// scanning (prohibition 15), Verifier write restrictions, and Run
// task-clean.md read protection. Engine §8 files remain writable by the zone
// itself; deletion inside a protected root stays guarded. The human unlock
// phrase allows exactly one next unlock-eligible operation in the same session.

import {
  evaluateNativeGuard,
  formatNativeDenial,
  nativeToolKind,
  resolveAgentRole,
} from './native-guard.mjs'
import {
  checkDangerousCommand,
  checkProtectedWrite,
  denialText,
  extractShellCommand,
  isCardMoveCloseSegment,
  isShellTool,
  loadProtectedConfig,
  tokenizeShellSegments,
} from './protect.mjs'
import { sessionIdOf } from './root.mjs'
import { messageText, safe } from './util.mjs'

const PENDING_LIMIT = 1000
const ANONYMOUS_SESSION = '_anonymous'
const DOER_ROLE_RE = /^(?:run|verifier|test-executor)(?:[._-]|$)/i

function normalizePhrase(text) {
  return String(text == null ? '' : text).replace(/\s+/g, ' ').trim().toLowerCase()
}

/**
 * Create the guard feature.
 *
 * @param {object} options
 * @param {object} options.ctx - plugin context.
 * @param {object} options.config - normalized bundle configuration.
 * @param {object} options.rootFinder - project-root resolver.
 * @param {Map} options.protectedCache - protected-paths cache.
 * @returns {{guard: Function, dispose: Function}}
 */
export function createGuardFeature(options) {
  const { ctx, config, rootFinder, protectedCache } = options
  const pending = new Map()

  const sessionKey = (session) => sessionIdOf(session) || ANONYMOUS_SESSION

  const protectedFor = (root) => {
    try {
      return loadProtectedConfig(root, protectedCache)
    } catch {
      return { roots: [], files: [], patterns: [] }
    }
  }

  const consumeUnlock = (sessionId) => {
    if (!pending.has(sessionId)) return false
    pending.delete(sessionId)
    return true
  }

  const guard = (execution) => {
    try {
      const toolName = String(execution && execution.name ? execution.name : '')
      const args = execution && execution.arguments && typeof execution.arguments === 'object'
        ? execution.arguments
        : {}
      const agent = execution && execution.agent ? execution.agent : null
      const root = rootFinder.forAgent(agent)
      if (!root) return undefined
      const sessionId = agent ? sessionKey(agent) : ANONYMOUS_SESSION
      const protectedConfig = protectedFor(root)

      const nativeResult = evaluateNativeGuard({
        root,
        toolName,
        args,
        ctx,
        agent,
        hasUnlock: pending.has(sessionId),
      })
      if (nativeResult) {
        if (nativeResult.decision === 'deny') {
          return formatNativeDenial(nativeResult.reason, config.unlockPhrase)
        }
        if (nativeResult.unlocked) {
          consumeUnlock(sessionId)
          return undefined
        }
        const kind = nativeToolKind(nativeResult.nativeTool)
        if (kind === 'file') {
          // Honor custom project writeProtectedFiles entries beyond the native defaults.
          const customWrite = checkProtectedWrite(root, toolName, args, protectedConfig)
          if (customWrite) {
            if (consumeUnlock(sessionId)) return undefined
            return denialText({ kind: 'write', target: customWrite }, config.unlockPhrase)
          }
        }
        return undefined
      }

      const writeTarget = checkProtectedWrite(root, toolName, args, protectedConfig)
      if (writeTarget) {
        if (consumeUnlock(sessionId)) return undefined
        return denialText({ kind: 'write', target: writeTarget }, config.unlockPhrase)
      }

      if (!isShellTool(toolName)) return undefined
      const command = extractShellCommand(args)
      if (!command) return undefined
      const role = resolveAgentRole(ctx, agent)
      if (DOER_ROLE_RE.test(role) && tokenizeShellSegments(command).some(isCardMoveCloseSegment)) {
        return 'Forma guard: Run/Verifier confirms nothing: moving a card into done/close/accept/core-close is the receiving node\'s decision, never the doer\'s.'
      }
      const finding = checkDangerousCommand(command, root, protectedConfig, { toolName, role })
      if (!finding) return undefined
      if (finding.kind !== 'cd-guard' && consumeUnlock(sessionId)) return undefined
      return denialText(finding, config.unlockPhrase)
    } catch {
      return undefined
    }
  }

  const phrase = normalizePhrase(config.unlockPhrase)
  const onSessionEvent = (session, event) => {
    try {
      if (!phrase) return
      if (!event || event.type !== 'user/message') return
      const data = event.data && typeof event.data === 'object' ? event.data : {}
      const message = data.message && typeof data.message === 'object' ? data.message : data
      const source = (message && message.source) || data.source
      if (!source || typeof source !== 'object' || source.kind !== 'user') return
      const text = normalizePhrase(messageText(message && message.content))
      if (!text || !text.includes(phrase)) return
      if (pending.size > PENDING_LIMIT) pending.clear()
      pending.set(sessionKey(session), true)
    } catch {
      // never break the event feed
    }
  }

  const offGuard = safe(() => ctx.tools.guard(guard))
  const offEvents = safe(() => ctx.on('session/event', onSessionEvent))

  return {
    guard,
    dispose() {
      safe(() => offGuard && offGuard())
      safe(() => offEvents && offEvents())
      pending.clear()
    },
  }
}
