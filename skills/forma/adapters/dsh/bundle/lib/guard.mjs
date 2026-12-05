// Synchronous tool guard: blocks destructive shell commands against protected
// paths, wildcard recursive deletions, dangerous git commands, and writes to
// the root law (AGENTS.md and its fallbacks). Engine §8 files are writable by
// the zone itself; deletion inside a protected root stays guarded. The human
// unlock phrase allows exactly one next dangerous operation in the same session.

import {
  checkDangerousCommand,
  checkProtectedWrite,
  denialText,
  extractShellCommand,
  isShellTool,
  loadProtectedConfig,
} from './protect.mjs'
import { sessionIdOf } from './root.mjs'
import { messageText, safe } from './util.mjs'

const PENDING_LIMIT = 1000
const ANONYMOUS_SESSION = '_anonymous'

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

      const writeTarget = checkProtectedWrite(root, toolName, args, protectedConfig)
      if (writeTarget) {
        if (consumeUnlock(sessionId)) return undefined
        return denialText({ kind: 'write', target: writeTarget }, config.unlockPhrase)
      }

      if (!isShellTool(toolName)) return undefined
      const command = extractShellCommand(args)
      if (!command) return undefined
      const finding = checkDangerousCommand(command, root, protectedConfig)
      if (!finding) return undefined
      if (consumeUnlock(sessionId)) return undefined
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
