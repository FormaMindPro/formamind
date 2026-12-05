// Project rules as a per-agent system-prompt context.
// The context text is a dynamic provider: it is re-read from disk (with an
// mtime/size cache) at every assembly and admission refresh. It is rendered
// as a durable user-role runtime-context snapshot by the DSH prompt registry.
// Interpolation is disabled: rule files may contain double braces literally.

import path from 'node:path'
import { readTextCached, safe, truncateByBytes } from './util.mjs'

export const RULES_CONTEXT_NAME = 'forma-rules'

/** Concatenate the configured project rule files into labeled blocks. */
export function renderRules(root, config, textCache) {
  if (!root || !Array.isArray(config.rulesFiles) || config.rulesFiles.length === 0) return ''
  const blocks = []
  for (const relative of config.rulesFiles) {
    const file = path.resolve(root, relative)
    const text = readTextCached(textCache, file)
    if (typeof text !== 'string') continue
    const body = text.trim()
    if (!body) continue
    blocks.push(`Instructions from: ${relative}\n\n${body}`)
  }
  if (blocks.length === 0) return ''
  return truncateByBytes(blocks.join('\n\n'), config.maxRulesBytes)
}

/**
 * Register the rules context in one agent's scope.
 *
 * @returns {(() => void) | null} the registration disposer.
 */
export function registerAgentRules(agent, root, config, textCache) {
  return safe(() => {
    const ctx = agent && agent.ctx
    const registry = ctx && ctx.systemPrompt
    if (!registry || typeof registry.context !== 'function') return null
    const disposer = registry.context({
      name: RULES_CONTEXT_NAME,
      order: config.rulesOrder,
      interpolate: false,
      text: () => safe(() => renderRules(root, config, textCache), ''),
    })
    return typeof disposer === 'function' ? disposer : null
  }, null)
}
