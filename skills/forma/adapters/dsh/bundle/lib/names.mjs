// The names reminder (AGENTS.md section 1, prohibition 20): a protocol code
// never goes alone in speech to the human, the human name rides beside it.
//
// Two quiet signals, both warnings that never block a turn:
//   - `agent/pre-step`: the human's prompt is marked when it carries bare
//     codes the registry knows but does not name; the mark rides the pre-step
//     decision as one notice message.
//   - `agent/turn-stopping`: the final answer is inspected and, when it
//     carries bare codes, one line goes to `.dsh/.state/names.log`. Nothing is
//     injected there on purpose: an injected message re-opens the turn, and a
//     reminder must not hold the stop.
//
// The closed code list, the human names and the project language are the
// protocol's own (`.forma/i18n`); the bundle keeps no second dictionary.
// Every failure stays quiet: a missing registry is silence, never an error.

import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { createRootFinder, isMainSession, sessionIdOf } from './root.mjs'
import { messageText, safe } from './util.mjs'

const SOURCE_KIND = 'forma-engine'
const SOURCE_FORM = 'notice'
const LOG_DIR = path.join('.dsh', '.state')
const LOG_FILE = 'names.log'
const MAX_HITS = 8
const MAX_REGISTRIES = 64

const requireFromHere = createRequire(import.meta.url)

/** The address as the human writes it: law sections keep the section sign. */
function addressOf(code) {
  return code.startsWith('law-') ? '\u00a7' + code.slice(4) : code
}

/** Loads the protocol registry of `root`; null when the root has none. */
function loadRegistry(root) {
  if (!root) return null
  try {
    const names = requireFromHere(path.join(root, '.forma', 'i18n', 'names.cjs'))
    const i18n = requireFromHere(path.join(root, '.forma', 'i18n', 'index.cjs'))
    if (!names || typeof names.scan !== 'function') return null
    if (!i18n || typeof i18n.message !== 'function' || typeof i18n.projectLang !== 'function') return null
    return { root, names, i18n, lang: '', override: null }
  } catch {
    return null
  }
}

/** Project language of the registry, refreshed when the explicit override changes. */
function languageOf(registry) {
  const override = String(process.env.FORMA_LANG || '')
  if (registry.lang === '' || registry.override !== override) {
    try {
      registry.lang = registry.i18n.projectLang(registry.root) || 'en'
    } catch {
      registry.lang = 'en'
    }
    registry.override = override
  }
  return registry.lang
}

/**
 * Bare codes of `text`: every registry code whose own line does not carry its
 * human name. A code named elsewhere in the message still counts as bare on
 * the line that mentions only the code, but is reported once.
 */
function bareHits(registry, text) {
  const lang = languageOf(registry)
  const hits = []
  const seen = new Set()
  for (const line of String(text || '').split(/\r?\n/)) {
    if (line.trim() === '') continue
    let found
    try {
      found = registry.names.scan(registry.root, line, lang)
    } catch {
      continue
    }
    for (const hit of found) {
      if (!hit || seen.has(hit.code)) continue
      if (line.includes(hit.name)) continue
      seen.add(hit.code)
      hits.push(hit)
    }
  }
  return hits
}

/** `address -> human name`, the protocol's own reading of a mention. */
function mentionLine(registry, hit, lang) {
  return registry.i18n.message('names.stop.line', { code: addressOf(hit.code), render: hit.render }, lang)
}

/** Text of the prompt mark: the tag, the rule, one line per bare code. */
function reminderText(registry, hits) {
  const lang = languageOf(registry)
  const head = registry.i18n.message('names.tag', {}, lang) + ' ' + registry.i18n.message('names.header', {}, lang)
  const lines = hits.slice(0, MAX_HITS).map((hit) => '- ' + mentionLine(registry, hit, lang))
  return [head].concat(lines).join('\n')
}

/** Text of the stop note: one line, the address and the name of each bare code. */
function stopText(registry, hits) {
  const lang = languageOf(registry)
  const head = registry.i18n.message('names.stop.header', { n: hits.length }, lang)
  const body = hits.slice(0, MAX_HITS).map((hit) => mentionLine(registry, hit, lang)).join('; ')
  return head + ' ' + body
}

/** The mark message appended to the pre-step decision. */
function createReminder(registry, hits) {
  return {
    id: randomUUID(),
    role: 'user',
    content: [{ type: 'text', text: reminderText(registry, hits) }],
    source: {
      kind: SOURCE_KIND,
      form: SOURCE_FORM,
      summary: 'names: ' + hits.map((hit) => hit.code).join(', '),
    },
  }
}

/** Appends the stop note; the path is relative to the project root. */
function note(root, sessionId, line) {
  try {
    const dir = path.join(root, LOG_DIR)
    fs.mkdirSync(dir, { recursive: true })
    fs.appendFileSync(path.join(dir, LOG_FILE), new Date().toISOString() + ' ' + (sessionId || '-') + ' ' + line + '\n')
  } catch {
    // the note is best-effort
  }
}

/** Concatenated text of the human messages among `messages`. */
function humanText(messages) {
  if (!Array.isArray(messages)) return ''
  const parts = []
  for (const message of messages) {
    const source = message && message.source
    if (!source || source.kind !== 'user') continue
    const text = messageText(message.content)
    if (text.trim() !== '') parts.push(text)
  }
  return parts.join('\n')
}

/** Text of the last assistant message the session derives, or an empty string. */
function finalAnswer(agent) {
  try {
    const session = agent && agent.session
    if (!session || typeof session.deriveMessages !== 'function') return ''
    const messages = session.deriveMessages()
    if (!Array.isArray(messages)) return ''
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const message = messages[index]
      if (!message || message.role !== 'assistant') continue
      return messageText(message.content)
    }
  } catch {
    return ''
  }
  return ''
}

/**
 * Registers the names reminder on a Cordis context.
 *
 * @param {object} ctx - the plugin context of `forma-engine`; the only surface
 *   used is `ctx.on(name, listener)`, which returns the listener's disposer.
 * @returns {() => void} removes both listeners; safe to call more than once.
 */
export function register(ctx) {
  const rootFinder = createRootFinder()
  const registries = new Map()

  const registryFor = (root) => {
    if (registries.has(root)) return registries.get(root)
    const registry = loadRegistry(root)
    if (registries.size >= MAX_REGISTRIES) registries.clear()
    registries.set(root, registry)
    return registry
  }

  const onPreStep = async (payload, next) => {
    const decision = await next()
    try {
      if (!decision || decision.kind !== 'enter') return decision
      const agent = payload && payload.agent
      if (!agent || !isMainSession(agent)) return decision
      const text = humanText(payload.messages)
      if (text === '') return decision
      const registry = registryFor(rootFinder.forAgent(agent))
      if (!registry) return decision
      const hits = bareHits(registry, text)
      if (hits.length === 0) return decision
      return { ...decision, messages: decision.messages.concat(createReminder(registry, hits)) }
    } catch {
      return decision
    }
  }

  const onStopping = (payload) => {
    try {
      const agent = payload && payload.agent
      if (!agent || !isMainSession(agent)) return
      const root = rootFinder.forAgent(agent)
      if (!root) return
      const text = finalAnswer(agent)
      if (text.trim() === '') return
      const registry = registryFor(root)
      if (!registry) return
      const hits = bareHits(registry, text)
      if (hits.length === 0) return
      note(root, sessionIdOf(agent), stopText(registry, hits))
    } catch {
      // a reminder never blocks the stop
    }
  }

  const offPreStep = safe(() => ctx.on('agent/pre-step', onPreStep))
  const offStopping = safe(() => ctx.on('agent/turn-stopping', onStopping))

  return () => {
    safe(() => offPreStep && offPreStep())
    safe(() => offStopping && offStopping())
    registries.clear()
  }
}
