// @formamindpro/dsh-forma - Forma protocol layer for DeepSeek Harness.
//
// The bundle replaces host hooks the Forma protocol relied on:
//   1. project rules as a durable system-prompt context,
//   2. the session-start gate, update notice and Intent role text as one durable injection,
//   3. a detached dashboard raise on the same session start,
//   4. a synchronous guard for destructive commands and protected writes,
//   5. a token-usage ledger written as JSONL,
//   6. project-root discovery shared by all of the above,
//   7. post-call features: card check, extensions sync, graph rebuild and tool usage,
//   8. node reminders and the write boundaries of a Run child.
//
// Every entry point is fail-quiet: a missing project, file, service or failing
// project script only disables the corresponding feature for that session.

import { Config, normalizeConfig } from './lib/config.mjs'
import { dashboardEnabled, scheduleDashboardStart } from './lib/dashboard.mjs'
import { createGuardFeature } from './lib/guard.mjs'
import { createLedgerFeature } from './lib/ledger.mjs'
import { register as registerCardCheck } from './lib/card-check.mjs'
import { register as registerExtensionsSync } from './lib/ext-sync.mjs'
import { register as registerGraphs } from './lib/graphs.mjs'
import { register as registerNamesGuard } from './lib/names.mjs'
import { register as registerNotice } from './lib/notice.mjs'
import { register as registerRamdiskLine } from './lib/ramdisk-line.mjs'
import { registerAgentRules } from './lib/rules.mjs'
import { register as registerRunBounds } from './lib/run-bounds.mjs'
import { register as registerToolUsage } from './lib/tool-usage.mjs'
import { scheduleStartContext, startEnabled } from './lib/start.mjs'
import { createRootFinder, isMainSession, sessionIdOf } from './lib/root.mjs'
import { safe } from './lib/util.mjs'

export const name = 'forma-engine'
export const inject = ['tools', 'systemPrompt', 'sessions']
export { Config }

const TEXT_CACHE = new Map()
const PROTECTED_CACHE = new Map()
const STARTED_LIMIT = 500

/**
 * A narrow context for the feature modules. The host context keeps `on` and
 * `get` on its prototype, so spreading it would lose them; the wrapper forwards
 * only the services the features actually use and supplies the bundle config.
 */
function featureContextOf(ctx, config) {
  return {
    config,
    on(type, handler) {
      return ctx.on(type, handler)
    },
    get tools() {
      return ctx.tools
    },
    get logger() {
      return ctx.logger
    },
    get subagents() {
      return ctx.subagents
    },
    get agents() {
      return ctx.agents
    },
    get(name) {
      return typeof ctx.get === 'function' ? ctx.get(name) : undefined
    },
  }
}

export function apply(ctx, rawConfig) {
  const config = normalizeConfig(rawConfig)
  const rootFinder = createRootFinder()
  const started = new Set()
  const raised = new Set()
  const perAgent = new Map()

  const disposeAgent = (agent) => {
    const owned = perAgent.get(agent)
    if (!owned) return
    perAgent.delete(agent)
    for (const off of owned) safe(off)
  }

  ctx.effect(() => {
    let guardFeature = null
    let ledgerFeature = null
    const featureCtx = featureContextOf(ctx, config)
    const disposers = []
    const keep = (value) => {
      if (!value) return
      if (typeof value === 'function') disposers.push(value)
      else if (typeof value.dispose === 'function') disposers.push(() => value.dispose())
    }

    // The update notice is collected by the start delivery itself, so its
    // registration must exist before the first `agent/created` event.
    const noticeFeature = safe(() => registerNotice(featureCtx), null)
    const notice = noticeFeature && typeof noticeFeature.collect === 'function'
      ? (input) => noticeFeature.collect(input)
      : null
    keep(safe(() => registerRamdiskLine(featureCtx), null))

    try {
      if (config.guard) {
        guardFeature = createGuardFeature({ ctx, config, rootFinder, protectedCache: PROTECTED_CACHE })
      }
      if (config.ledger) {
        ledgerFeature = createLedgerFeature({ ctx, config, rootFinder })
      }
    } catch {
      // features are independent; a failure in one must not disable the rest
    }

    if (config.names) keep(safe(() => registerNamesGuard(featureCtx), null))
    keep(safe(() => registerCardCheck(featureCtx, config), null))
    if (config.extensionsSync) keep(safe(() => registerExtensionsSync(featureCtx), null))
    keep(safe(() => registerGraphs(featureCtx, { config, rootFinder }), null))
    if (config.runBounds) keep(safe(() => registerRunBounds(featureCtx), null))
    keep(safe(() => registerToolUsage(featureCtx, { enabled: config.toolUsage }), null))

    const onAgentCreated = (payload) => {
      try {
        const agent = payload && payload.agent ? payload.agent : payload
        if (!agent || typeof agent !== 'object') return
        const root = rootFinder.forAgent(agent)
        if (!root) return

        const owned = []
        if (Array.isArray(config.rulesFiles) && config.rulesFiles.length > 0) {
          const offRules = registerAgentRules(agent, root, config, TEXT_CACHE)
          if (typeof offRules === 'function') owned.push(offRules)
        }

        if (startEnabled(config) && isMainSession(agent)) {
          const sessionId = sessionIdOf(agent)
          const source = payload && typeof payload.source === 'string' ? payload.source : 'startup'
          const key = `${sessionId}:${source}`
          if (!started.has(key)) {
            if (started.size > STARTED_LIMIT) started.clear()
            started.add(key)
            scheduleStartContext({ agent, root, config, textCache: TEXT_CACHE, notice })
          }
        }

        // The dashboard is raised once per main session, detached from it: the
        // supervisor keeps running after the session exits. Child sessions
        // never raise it, and a failed raise stays in the state log.
        if (dashboardEnabled(config) && isMainSession(agent)) {
          const sessionKey = sessionIdOf(agent)
          if (!raised.has(sessionKey)) {
            if (raised.size > STARTED_LIMIT) raised.clear()
            raised.add(sessionKey)
            scheduleDashboardStart({ root, config })
          }
        }

        if (owned.length > 0) perAgent.set(agent, owned)
      } catch {
        // a broken session must not fail agent creation
      }
    }

    const onAgentDisposed = (payload) => {
      try {
        const agent = payload && payload.agent ? payload.agent : payload
        disposeAgent(agent)
      } catch {
        // ignore
      }
    }

    const offCreated = safe(() => ctx.on('agent/created', onAgentCreated))
    const offDisposed = safe(() => ctx.on('agent/disposed', onAgentDisposed))

    return () => {
      safe(() => offCreated && offCreated())
      safe(() => offDisposed && offDisposed())
      if (guardFeature) safe(() => guardFeature.dispose())
      if (ledgerFeature) safe(() => ledgerFeature.dispose())
      for (const off of disposers.splice(0)) safe(off)
      for (const agent of [...perAgent.keys()]) disposeAgent(agent)
      started.clear()
      raised.clear()
    }
  }, 'forma-engine')
}
