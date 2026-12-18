// @formamindpro/dsh-forma-mind - native panel, data routes and the Forma engine.
//
// One installed package carries both halves. The engine (rules context,
// session-start gates, guard, ledger, dashboard raise, post-call reactions)
// is applied first on this same context, then the read-only web routes are
// registered. `inject` lists the engine services as well, so the host waits
// for them before the plugin starts.
//
// A failure in either half is visible, never fatal.

import { apply as applyEngine, inject as engineInject } from './lib/engine/index.js'
import { normalizeConfig } from './lib/engine/lib/config.mjs'
import { registerRoutes } from './lib/routes.mjs'

export const name = 'forma-mind'
export const inject = [...engineInject, 'webServer']

/**
 * Accept every engine key plus `projectRoot`. The engine normalizes its own
 * keys; `projectRoot` is kept for the route half only, where it takes the
 * explicit-argument place in the MCP workspace resolution chain
 * (FORMA_WORKSPACE_ROOT env > explicit > session binding > synced config).
 */
export const Config = Object.freeze({
  '~standard': Object.freeze({
    version: 1,
    vendor: 'formamindpro',
    validate(raw) {
      const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
      const value = normalizeConfig(source)
      value.projectRoot = typeof source.projectRoot === 'string' && source.projectRoot.trim()
        ? source.projectRoot.trim()
        : null
      return { value }
    },
  }),
})

export function apply(ctx, rawConfig) {
  const source = rawConfig && typeof rawConfig === 'object' ? rawConfig : {}
  const config = normalizeConfig(source)
  const configuredRoot = typeof source.projectRoot === 'string' && source.projectRoot.trim()
    ? source.projectRoot
    : null

  // Engine first: it owns the session events and the tool guard; the routes only
  // read project files, so registering them after it cannot race a start.
  applyEngine(ctx, config)
  ctx.effect(() => registerRoutes(ctx.webServer, configuredRoot), 'forma-mind-routes')
}
