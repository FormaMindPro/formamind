// Usage ledger: append one JSONL row per assistant message that reports token
// usage. Rows are de-duplicated by session/turn/step and written below the
// project root. The format matches the Forma spend reader:
// {time, id, session, turn, step, provider, model, usage}.
//
// `id` is the call key the Forma spend line consumes: `dsh-<8 chars of the
// session id>-<turn>-<step>`. It consists of [A-Za-z0-9-] only, starts with a
// letter and is at least 10 characters long, so the canonical spend-line
// parser accepts it as an external call id (backticked `[A-Za-z][\w-]{9,}`).
// Spaces, colons and dots are deliberately absent from the key.

import fs from 'node:fs'
import path from 'node:path'
import { sessionIdOf } from './root.mjs'
import { safe } from './util.mjs'

const SEEN_LIMIT = 20000
const ROUTE_LIMIT = 500
const USAGE_KEYS = Object.freeze([
  'inputTokens',
  'outputTokens',
  'cacheReadTokens',
  'cacheWriteTokens',
  'totalTokens',
  'reasoningTokens',
])

function pickUsage(usage) {
  if (!usage || typeof usage !== 'object') return null
  const picked = {}
  let found = false
  for (const key of USAGE_KEYS) {
    const value = usage[key]
    if (typeof value === 'number' && Number.isFinite(value)) {
      picked[key] = value
      found = true
    }
  }
  return found ? picked : null
}

function pickRoute(data) {
  const provider = typeof data.provider === 'string' ? data.provider : null
  const model = typeof data.model === 'string' ? data.model : null
  return { provider, model }
}

/**
 * Build the Forma call id for a ledger row.
 * Only [A-Za-z0-9-] characters, at least 10 characters: the canonical spend
 * line parser treats it as an external call id.
 */
export function callIdOf(sessionId, turn, step) {
  const slice = String(sessionId || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'session0'
  const turnPart = Number.isInteger(turn) ? String(turn) : 'x'
  const stepPart = Number.isInteger(step) ? String(step) : 'x'
  return `dsh-${slice}-${turnPart}-${stepPart}`
}

function appendRow(root, ledgerFile, row) {
  const file = path.resolve(root, ledgerFile)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.appendFileSync(file, `${JSON.stringify(row)}\n`, 'utf8')
}

/**
 * Create the ledger feature.
 *
 * @param {object} options
 * @param {object} options.ctx - plugin context.
 * @param {object} options.config - normalized bundle configuration.
 * @param {object} options.rootFinder - project-root resolver.
 * @returns {{dispose: Function}}
 */
export function createLedgerFeature(options) {
  const { ctx, config, rootFinder } = options
  const seen = new Set()
  const routes = new Map()

  const onSessionEvent = (session, event) => {
    try {
      if (!event || typeof event.type !== 'string') return
      const data = event.data && typeof event.data === 'object' ? event.data : {}
      const sessionId = sessionIdOf(session)

      if (event.type === 'request/context') {
        if (!sessionId) return
        if (routes.size > ROUTE_LIMIT) {
          const oldest = routes.keys().next()
          if (!oldest.done) routes.delete(oldest.value)
        }
        routes.set(sessionId, pickRoute(data))
        return
      }

      if (event.type !== 'assistant/message') return
      const usage = pickUsage(data.usage)
      if (!usage) return

      const turn = Number.isInteger(data.turn) ? data.turn : null
      const step = Number.isInteger(data.step) ? data.step : null
      const dedupeKey = `${sessionId}:${turn}:${step}`
      if (seen.has(dedupeKey)) return
      if (seen.size > SEEN_LIMIT) seen.clear()
      seen.add(dedupeKey)

      const root = rootFinder.forSession(session)
      if (!root) return

      const message = data.message && typeof data.message === 'object' ? data.message : {}
      const source = message.source && typeof message.source === 'object' ? message.source : {}
      let provider = typeof source.provider === 'string' ? source.provider : null
      let model = typeof source.model === 'string' ? source.model : null
      const route = sessionId ? routes.get(sessionId) : null
      if (provider === null && route) provider = route.provider
      if (model === null && route) model = route.model

      const time = typeof event.time === 'number' ? event.time : Date.now()
      appendRow(root, config.ledgerFile, {
        time: new Date(time).toISOString(),
        id: callIdOf(sessionId, turn, step),
        session: sessionId,
        turn,
        step,
        provider,
        model,
        usage,
      })
    } catch {
      // a ledger failure must never disturb the session
    }
  }

  const off = safe(() => ctx.on('session/event', onSessionEvent))

  return {
    dispose() {
      safe(() => off && off())
      seen.clear()
      routes.clear()
    },
  }
}
