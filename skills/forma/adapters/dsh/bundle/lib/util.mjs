// Shared helpers: fail-quiet wrappers, byte-safe truncation, cached text and
// JSON reads, prompt-message construction, and project hook command execution.

import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'

const CACHE_LIMIT = 512
const OUTPUT_LIMIT = 256 * 1024

/** Run a callback and swallow any error. */
export function safe(fn, fallback) {
  try {
    return fn()
  } catch {
    return fallback
  }
}

/** Truncate text to a UTF-8 byte budget, appending a visible marker. */
export function truncateByBytes(text, maxBytes) {
  const value = typeof text === 'string' ? text : ''
  const limit = Number.isFinite(maxBytes) && maxBytes > 0 ? Math.floor(maxBytes) : 0
  if (!limit || Buffer.byteLength(value, 'utf8') <= limit) return value
  const marker = '\n\n[... forma-engine: truncated]'
  const markerSize = Buffer.byteLength(marker, 'utf8')
  const budget = Math.max(0, limit - markerSize)
  let used = 0
  let out = ''
  for (const char of value) {
    const size = Buffer.byteLength(char, 'utf8')
    if (used + size > budget) break
    out += char
    used += size
  }
  return out + marker
}

function rememberInCache(cache, key, value) {
  if (!cache || typeof cache.set !== 'function') return
  if (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next()
    if (!oldest.done) cache.delete(oldest.value)
  }
  cache.set(key, value)
}

/** Read a text file, reusing the cached body while size and mtime are stable. */
export function readTextCached(cache, file) {
  try {
    const stat = fs.statSync(file)
    if (!stat.isFile()) return null
    const hit = cache && cache.get(file)
    if (hit && hit.mtimeMs === stat.mtimeMs && hit.size === stat.size) return hit.text
    const text = fs.readFileSync(file, 'utf8')
    rememberInCache(cache, file, { mtimeMs: stat.mtimeMs, size: stat.size, text })
    return text
  } catch {
    return null
  }
}

/** Read a JSON file, reusing the parsed value while size and mtime are stable. */
export function readJsonCached(cache, file) {
  const text = readTextCached(cache, file)
  if (typeof text !== 'string' || !text.trim()) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

/** Remove a leading YAML frontmatter block, keeping the body intact. */
export function stripFrontmatter(text) {
  const value = typeof text === 'string' ? text : ''
  if (!value.startsWith('---')) return value
  const match = /^---[^\n]*\n[\s\S]*?\n---[^\n]*\n?/.exec(value)
  return match ? value.slice(match[0].length) : value
}

/** Flatten message content blocks into plain text. */
export function messageText(content) {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  const parts = []
  for (const block of content) {
    if (!block || typeof block !== 'object') continue
    if (block.type === 'text' && typeof block.text === 'string') parts.push(block.text)
  }
  return parts.join('\n')
}

/** Build a Forma-owned user-role message for durable context injection. */
export function createInjectionMessage(text) {
  return {
    id: randomUUID(),
    role: 'user',
    content: [{ type: 'text', text: String(text || '') }],
    source: { kind: 'forma-engine', form: 'instructions' },
  }
}

/** Executable used to run project Node scripts from inside DSH. */
export function nodeExecutable() {
  if (process.versions && process.versions.electron) {
    return process.env.DSH_NODE_EXECUTABLE || process.execPath
  }
  return process.execPath
}

/** Read additionalContext from a SessionStart-style hook JSON payload. */
export function parseHookOutput(stdout) {
  const trimmed = String(stdout || '').trim()
  if (!trimmed) return ''
  try {
    const parsed = JSON.parse(trimmed)
    const hook = parsed && parsed.hookSpecificOutput
    if (hook && typeof hook.additionalContext === 'string') return hook.additionalContext.trim()
    if (parsed && typeof parsed.additionalContext === 'string') return parsed.additionalContext.trim()
    if (parsed && typeof parsed.message === 'string') return parsed.message.trim()
  } catch {
    // fall through to raw text
  }
  return trimmed
}

/**
 * Run a project script (for example `.forma/i18n/cli.cjs gate --json`) and
 * return its additionalContext, or an empty string on any failure.
 *
 * @param {string} root - project root working directory.
 * @param {string[]} args - executable arguments (script path first).
 * @param {number} timeoutMs - hard timeout for the child process.
 * @returns {Promise<string>} hook context text.
 */
export function runHookCommand(root, args, timeoutMs) {
  return new Promise((resolve) => {
    let settled = false
    let timer = null
    let child = null
    const finish = (value) => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      resolve(value)
    }
    try {
      if (!Array.isArray(args) || args.length === 0 || !root) {
        finish('')
        return
      }
      const env = { ...process.env }
      if (process.versions && process.versions.electron) env.ELECTRON_RUN_AS_NODE = '1'
      child = spawn(nodeExecutable(), args, {
        cwd: root,
        env,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      let out = ''
      child.stdout.on('data', (chunk) => {
        if (out.length >= OUTPUT_LIMIT) return
        out += String(chunk)
      })
      child.on('error', () => finish(''))
      child.on('close', (code) => finish(code === 0 ? parseHookOutput(out) : ''))
      timer = setTimeout(() => {
        safe(() => child.kill())
        finish('')
      }, Math.max(1000, Number(timeoutMs) || 10000))
    } catch {
      finish('')
    }
  })
}

/** Join non-empty text parts with a blank line. */
export function joinParts(parts) {
  const kept = []
  for (const part of parts) {
    if (typeof part === 'string' && part.trim()) kept.push(part.trim())
  }
  return kept.join('\n\n')
}

/** Path of `child` relative to `root` using forward slashes. */
export function relativeToRoot(root, target) {
  const rel = path.relative(root, target)
  return rel.split(path.sep).join('/')
}
