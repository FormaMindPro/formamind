// Session helpers and project-root discovery.
// A Forma project root is the nearest ancestor that holds a `.forma`
// directory or an `AGENTS.md` file.

import fs from 'node:fs'
import path from 'node:path'

const ROOT_CACHE_LIMIT = 500
const ROOT_MAX_DEPTH = 32

/** Session object behind an Agent or a Session. */
export function sessionObjectOf(value) {
  if (!value || typeof value !== 'object') return null
  if (value.session && typeof value.session === 'object') return value.session
  return value
}

/** Detached session header, when present. */
export function sessionHeaderOf(value) {
  const session = sessionObjectOf(value)
  if (!session || !session.header || typeof session.header !== 'object') return null
  return session.header
}

/** Stable session id, or an empty string. */
export function sessionIdOf(value) {
  const session = sessionObjectOf(value)
  if (!session || session.id == null) return ''
  return String(session.id)
}

/** Working directory recorded for the session, or an empty string. */
export function cwdOf(value) {
  const header = sessionHeaderOf(value)
  if (header && typeof header.cwd === 'string' && header.cwd) return header.cwd
  return ''
}

/**
 * Main-session test: a subagent session carries `origin: 'subagent'`, a
 * positive `delegationDepth`, or a parent session id.
 */
export function isMainSession(value) {
  const header = sessionHeaderOf(value)
  if (!header) return true
  if (header.origin === 'subagent') return false
  if (typeof header.delegationDepth === 'number' && header.delegationDepth > 0) return false
  if (header.parentSession) return false
  return true
}

/** Walk upwards from a directory until a Forma project root is found. */
export function findProjectRoot(startCwd) {
  let dir
  try {
    const base = typeof startCwd === 'string' && startCwd ? startCwd : process.cwd()
    dir = path.resolve(base)
  } catch {
    return ''
  }
  for (let depth = 0; depth < ROOT_MAX_DEPTH; depth += 1) {
    try {
      if (fs.existsSync(path.join(dir, '.forma'))) return dir
      if (fs.existsSync(path.join(dir, 'AGENTS.md'))) return dir
    } catch {
      // keep walking
    }
    const parent = path.dirname(dir)
    if (!parent || parent === dir) break
    dir = parent
  }
  return ''
}

/** Cache project roots by session id and agent object. */
export function createRootFinder() {
  const bySession = new Map()
  const byAgent = new WeakMap()

  const remember = (sessionId, root) => {
    if (!sessionId || !root) return
    if (bySession.size > ROOT_CACHE_LIMIT) {
      const oldest = bySession.keys().next()
      if (!oldest.done) bySession.delete(oldest.value)
    }
    bySession.set(sessionId, root)
  }

  return {
    forAgent(agent) {
      if (!agent || typeof agent !== 'object') return ''
      try {
        if (byAgent.has(agent)) return byAgent.get(agent)
      } catch {
        // weak map miss is harmless
      }
      const sessionId = sessionIdOf(agent)
      let root = sessionId ? bySession.get(sessionId) || '' : ''
      if (!root) root = findProjectRoot(cwdOf(agent))
      if (root) {
        try {
          byAgent.set(agent, root)
        } catch {
          // non-extensible agent object: cache by session only
        }
        remember(sessionId, root)
      }
      return root
    },
    forSession(session) {
      const sessionId = sessionIdOf(session)
      let root = sessionId ? bySession.get(sessionId) || '' : ''
      if (!root) root = findProjectRoot(cwdOf(session))
      if (root) remember(sessionId, root)
      return root
    },
  }
}
