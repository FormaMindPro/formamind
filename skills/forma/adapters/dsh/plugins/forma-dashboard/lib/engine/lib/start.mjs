// Session-start delivery: the update notice, the Forma start gate, the backlog
// digest and the Intent role files are collected once per main-agent
// start/resume/compact and queued through `agent.inject()` as durable,
// non-waking model context. The notice line sits before the gates and outside
// the start-budget truncation: it is one short line, and losing it silently
// would defeat its purpose.

import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import {
  createInjectionMessage,
  joinParts,
  nodeExecutable,
  readTextCached,
  runHookCommand,
  safe,
  stripFrontmatter,
  truncateByBytes,
} from './util.mjs'

const START_HEADER = '[forma-engine session start]'
const START_BG_JOBS = Object.freeze([
  Object.freeze(['broker-sync.cjs', Object.freeze(['--bg', '--ttl-hours', '12'])]),
  Object.freeze(['archivist-sync.cjs', Object.freeze(['--bg', '--event', 'idle'])]),
  Object.freeze(['broker-preset.cjs', Object.freeze(['--check', '--no-probe', '--json'])]),
])

function resolveStartScript(root, name) {
  const primary = path.join(root, '.forma', 'scripts', name)
  if (fs.existsSync(primary)) return primary
  const fallback = path.join(root, '.claude', 'scripts', name)
  if (fs.existsSync(fallback)) return fallback
  return ''
}

/**
 * Spawn non-blocking detached background sync jobs on session start.
 * Never throws; missing scripts or spawn failures are silently ignored.
 */
export function startBackgroundSync(root, spawnImpl = spawn) {
  if (!root) return
  for (const [name, args] of START_BG_JOBS) {
    try {
      const script = resolveStartScript(root, name)
      if (!script) continue
      const env = { ...process.env }
      if (process.versions && process.versions.electron) env.ELECTRON_RUN_AS_NODE = '1'
      const child = spawnImpl(nodeExecutable(), [script, ...args], {
        cwd: root,
        env,
        detached: true,
        windowsHide: true,
        stdio: 'ignore',
      })
      if (child && typeof child.on === 'function') {
        safe(() => child.on('error', () => {}))
      }
      if (child && typeof child.unref === 'function') {
        safe(() => child.unref())
      }
    } catch {
      // non-blocking background sync
    }
  }
}

/** True when any session-start delivery is configured. */
export function startEnabled(config) {
  return Boolean(config.notice || config.gates || config.intent)
}

function renderIntentFiles(root, config, textCache) {
  if (!root || !Array.isArray(config.intentFiles) || config.intentFiles.length === 0) return ''
  const blocks = []
  for (const relative of config.intentFiles) {
    const file = path.resolve(root, relative)
    const text = readTextCached(textCache, file)
    if (typeof text !== 'string') continue
    const body = stripFrontmatter(text).trim()
    if (!body) continue
    blocks.push(`Instructions from: ${relative}\n\n${body}`)
  }
  return blocks.join('\n\n')
}

/** Collect the gate and backlog hook outputs in parallel. */
async function collectGates(root, config) {
  if (!config.gates) return ''
  const [gate, backlog] = await Promise.all([
    runHookCommand(root, config.gateArgs, config.gateTimeoutMs),
    runHookCommand(root, config.backlogArgs, config.gateTimeoutMs),
  ])
  return joinParts([gate, backlog])
}

/**
 * Run the session-start collection and inject one durable message.
 * Never throws; skipped silently when a project root or content is missing.
 * The optional `options.notice({root, agent})` collector supplies the update
 * line, which is delivered before the gates and outside their byte budget.
 */
export async function deliverStartContext(options) {
  const { agent, root, config, textCache } = options
  if (!agent || typeof agent.inject !== 'function' || !root) return false
  safe(() => startBackgroundSync(root, options && options.spawnImpl))
  const notice = typeof options.notice === 'function'
    ? Promise.resolve()
      .then(() => options.notice({ root, agent }))
      .catch(() => '')
    : Promise.resolve('')
  const [noticeLine, gates] = await Promise.all([notice, collectGates(root, config)])
  const intent = config.intent ? renderIntentFiles(root, config, textCache) : ''
  const content = joinParts([gates, intent])
  const line = typeof noticeLine === 'string' ? noticeLine.trim() : ''
  if (!content && !line) return false
  const head = `${START_HEADER}\n\n`
  const truncated = content ? truncateByBytes(`${head}${content}`, config.maxStartBytes) : ''
  const body = truncated.startsWith(head) ? truncated.slice(head.length) : truncated
  const text = line ? `${head}${line}${body ? `\n\n${body}` : ''}` : truncated
  safe(() => agent.inject(createInjectionMessage(text)))
  return true
}

/** Schedule delivery off the serial `agent/created` hook. */
export function scheduleStartContext(options) {
  safe(() => {
    setImmediate(() => {
      deliverStartContext(options).catch(() => {})
    })
  })
}
