// Native forma-core PreToolUse guard fast-path for DeepSeek Harness.
//
// Invokes `<root>/.forma/bin/forma-core(.exe) guard PreToolUse` when present
// and not disabled via `FORMA_DISABLE_NATIVE=1`. Returns `null` on missing
// binary, timeout, spawn failure, or malformed output so the caller falls back
// transparently to the JS guards.
//
// Strictly ASCII (prohibition 19), zero project traces (prohibition 16).

import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { sessionHeaderOf } from './root.mjs'
import { safe } from './util.mjs'

const _require = createRequire(import.meta.url)

function loadCoreRuntime(root) {
  const candidates = [
    root ? path.join(path.resolve(root), '.forma', 'scripts', 'forma-core-runtime.cjs') : '',
    path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../../../../../../../core/scripts/forma-core-runtime.cjs'),
  ].filter(Boolean)
  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) return _require(c)
    } catch { /* ignore */ }
  }
  return null
}

export const NATIVE_BIN_NAME = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core'
export const DEFAULT_NATIVE_TIMEOUT_MS = 5000

const SHELL_TOOL_PATTERN = /bash|pwsh|powershell|shell|terminal|exec|run_?command|\bcmd\b/i
const GUARDED_ROLE_RE = /^(?:run|kit|verifier|test-executor)(?:[._-]|$)/i
const MAX_ANCESTRY_DEPTH = 8

const NATIVE_TOOL_MAP = Object.freeze({
  write: 'write_file',
  writefile: 'write_file',
  writetofile: 'write_file',
  edit: 'edit_file',
  editfile: 'edit_file',
  strreplaceeditor: 'edit_file',
  notebookedit: 'edit_file',
  multiedit: 'multiedit',
  replacefilecontent: 'replace_file_content',
  multireplacefilecontent: 'multi_replace_file_content',
  read: 'read_file',
  readfile: 'read_file',
  viewfile: 'read_file',
  runcommand: 'run_command',
  bash: 'bash',
  powershell: 'powershell',
  pwsh: 'pwsh',
  cmd: 'cmd',
})

const NATIVE_FILE_TOOLS = new Set([
  'write_file',
  'edit_file',
  'multiedit',
  'replace_file_content',
  'multi_replace_file_content',
])

const NATIVE_READ_TOOLS = new Set(['read_file'])

const NATIVE_SHELL_TOOLS = new Set(['run_command', 'bash', 'powershell', 'pwsh', 'cmd'])

function toolKey(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

/** Map a DSH tool name onto a tool name understood by `forma-core guard`. */
export function normalizeNativeTool(toolName) {
  const raw = String(toolName || '').trim()
  if (!raw) return ''
  const key = toolKey(raw)
  if (NATIVE_TOOL_MAP[key]) return NATIVE_TOOL_MAP[key]
  if (SHELL_TOOL_PATTERN.test(raw)) return 'bash'
  return ''
}

export function nativeToolKind(nativeTool) {
  if (NATIVE_FILE_TOOLS.has(nativeTool)) return 'file'
  if (NATIVE_READ_TOOLS.has(nativeTool)) return 'read'
  if (NATIVE_SHELL_TOOLS.has(nativeTool)) return 'shell'
  return ''
}

/**
 * Resolve `<root>/.forma/bin/forma-core(.exe)` unless `FORMA_DISABLE_NATIVE=1`.
 */
export function findNativeBinary(root) {
  if (process.env.FORMA_DISABLE_NATIVE === '1') return null
  if (!root) return null
  const rt = loadCoreRuntime(root)
  if (rt) {
    const wasm = rt.findCoreWasm(root)
    if (wasm) return wasm
    const bin = rt.findCoreBinary(root)
    if (bin) return bin
  }
  const candidate = path.join(path.resolve(root), '.forma', 'bin', NATIVE_BIN_NAME)
  try {
    return fs.statSync(candidate).isFile() ? candidate : null
  } catch {
    return null
  }
}

function serviceOf(ctx, name) {
  return safe(() => {
    if (ctx && typeof ctx.get === 'function') {
      const service = ctx.get(name)
      if (service) return service
    }
    return ctx ? ctx[name] : null
  }, null)
}

function pickRoleSegment(value) {
  const text = String(value == null ? '' : value).trim()
  if (!text) return ''
  const segments = text.split('/').map((s) => s.trim()).filter(Boolean)
  if (segments.length === 0) return ''
  for (const segment of segments) {
    if (GUARDED_ROLE_RE.test(segment)) return segment
  }
  return ''
}

function ownRoleText(agent, subagents) {
  if (!agent || typeof agent !== 'object') return ''
  const header = sessionHeaderOf(agent)
  if (header && typeof header.agentPreset === 'string' && header.agentPreset.trim()) {
    return header.agentPreset.trim()
  }
  for (const candidate of [
    agent.agentType,
    agent.agent_type,
    header && header.agentType,
    header && header.agent_type,
    header && header.role,
  ]) {
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim()
  }
  const names = safe(() => {
    if (!subagents || typeof subagents.namesOf !== 'function') return null
    return subagents.namesOf(agent)
  }, null)
  if (names && typeof names.self === 'string' && names.self.trim()) {
    return names.self.trim()
  }
  return ''
}

/**
 * Resolve the agent role string for `forma-core` (`run*`, `kit*`, `verifier*`,
 * `test-executor*`). Walks parent sessions up to 8 hops so unnamed helpers
 * inherit a guarded parent boundary.
 */
export function resolveAgentRole(ctx, agent) {
  if (!agent || typeof agent !== 'object') return ''
  const subagents = serviceOf(ctx, 'subagents')
  const own = ownRoleText(agent, subagents)
  const ownGuarded = pickRoleSegment(own)
  if (ownGuarded) return ownGuarded

  const agents = serviceOf(ctx, 'agents')
  let header = sessionHeaderOf(agent)
  for (let depth = 0; depth < MAX_ANCESTRY_DEPTH && header && header.parentSession; depth += 1) {
    const parent = safe(() => {
      if (!agents || typeof agents.get !== 'function') return null
      return agents.get(header.parentSession)
    }, null)
    if (!parent) break
    const parentRole = ownRoleText(parent, subagents)
    const guarded = pickRoleSegment(parentRole)
    if (guarded) return guarded
    header = sessionHeaderOf(parent)
  }

  if (!own) return ''
  const parts = own.split('/').map((s) => s.trim()).filter(Boolean)
  return parts.length ? parts[parts.length - 1] : ''
}

function hasAnyKey(obj, keys) {
  const present = new Set(Object.keys(obj).map((k) => k.toLowerCase()))
  return keys.some((k) => present.has(k))
}

function normalizeArgs(nativeTool, rawArgs) {
  const input = rawArgs && typeof rawArgs === 'object' ? rawArgs : {}
  const kind = nativeToolKind(nativeTool)
  const args = { ...input }

  if (kind === 'shell') {
    if (!hasAnyKey(args, ['commandline', 'command_line', 'command', 'cmd'])) {
      const cmd = typeof args.script === 'string' && args.script
        ? args.script
        : (typeof args.input === 'string' ? args.input : '')
      if (cmd) args.command = cmd
    }
    return args
  }

  if (!hasAnyKey(args, [
    'targetfile', 'absolutepath', 'filepath', 'file_path', 'targetpath',
    'path', 'filename', 'file', 'fileuri', 'uri',
  ])) {
    for (const alias of ['notebook_path', 'notebookPath', 'target_file', 'targetFile']) {
      if (typeof args[alias] === 'string' && args[alias].trim()) {
        args.file_path = args[alias]
        break
      }
    }
  }

  if (kind === 'file') {
    if (!hasAnyKey(args, [
      'content', 'codecontent', 'replacement', 'replacementcontent',
      'new_string', 'newstring', 'text', 'body',
    ])) {
      for (const alias of ['new_str', 'new_source', 'newText']) {
        if (typeof args[alias] === 'string') {
          args.new_string = args[alias]
          break
        }
      }
    }
    if (Array.isArray(args.edits)) {
      args.edits = args.edits.map((item) => {
        if (!item || typeof item !== 'object') return item
        if (hasAnyKey(item, ['replacement', 'replacementcontent', 'new_string', 'newstring', 'content'])) {
          return item
        }
        const clone = { ...item }
        for (const alias of ['new_str', 'newText', 'text']) {
          if (typeof item[alias] === 'string') {
            clone.new_string = item[alias]
            break
          }
        }
        return clone
      })
    }
  }

  return args
}

/** Build the JSON payload consumed by `forma-core guard PreToolUse`. */
export function buildNativePayload(root, nativeTool, rawArgs, agentType, sanctioned) {
  const payload = {
    workspacePaths: [root],
    toolCall: {
      name: nativeTool,
      args: normalizeArgs(nativeTool, rawArgs),
    },
  }
  if (agentType) payload.agent_type = agentType
  if (sanctioned === true) payload.sanctioned = true
  return payload
}

function parseLastJson(stdout) {
  const text = String(stdout || '').trim()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      try {
        return JSON.parse(lines[i])
      } catch {
        // continue scanning backwards
      }
    }
    return null
  }
}

/**
 * Invoke `forma-core guard PreToolUse` synchronously.
 * Returns `{ decision: 'allow' | 'deny', reason?: string }` or `null` on failure.
 */
export function invokeNativeGuard(binPath, payload, root, timeoutMs) {
  if (!binPath) return null
  try {
    const inputStr = JSON.stringify(payload || {})
    const rt = loadCoreRuntime(root)
    const result = (rt && String(binPath).endsWith('.wasm'))
      ? rt.runFormaCore(root, ['guard', 'PreToolUse'], {
        input: inputStr,
        cwd: root,
        timeout: timeoutMs || DEFAULT_NATIVE_TIMEOUT_MS,
      })
      : spawnSync(binPath, ['guard', 'PreToolUse'], {
        input: inputStr,
        encoding: 'utf8',
        cwd: root,
        timeout: timeoutMs || DEFAULT_NATIVE_TIMEOUT_MS,
        windowsHide: true,
      })
    if (!result || result.error || result.status !== 0) return null
    const parsed = parseLastJson(result.stdout)
    if (
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      (parsed.decision === 'allow' || parsed.decision === 'deny')
    ) {
      return parsed
    }
    return null
  } catch {
    return null
  }
}

/**
 * Only delete-guard and write-law denials may be lifted by the single-use
 * session unlock phrase. Boundary, credential, verifier, kit-scope, and
 * task-clean denials stay denied without consuming the unlock.
 */
export function isUnlockableDenial(reason) {
  const text = String(reason || '')
  return (
    text.startsWith('Delete guard blocked destructive operation on protected path:') ||
    /^Writing .+ is frozen until human confirmation \(write law\)\./.test(text)
  )
}

/** Prefix native denial reasons with `Forma guard:` for DSH contract parity. */
export function formatNativeDenial(reason, unlockPhrase) {
  const raw = String(reason || 'Operation blocked by native guard.').trim()
  const base = raw.startsWith('Forma guard') ? raw : `Forma guard: ${raw}`
  if (!isUnlockableDenial(raw)) return base
  const suffix = unlockPhrase
    ? ` If the human explicitly says the unlock phrase "${unlockPhrase}" in this session, repeat the same operation once - the unlock is single-use.`
    : ' This operation stays denied.'
  return base + suffix
}

/**
 * Evaluate a tool call through native `forma-core guard PreToolUse`.
 *
 * Returns:
 *   - `null` when native guard is unavailable, disabled, unmapped, or failed
 *     (caller falls back to JS guards);
 *   - `{ decision: 'allow' | 'deny', reason?: string, unlocked?: boolean, nativeTool: string }`.
 */
export function evaluateNativeGuard(options) {
  const { root, toolName, args, ctx, agent, hasUnlock, timeoutMs } = options || {}
  const nativeTool = normalizeNativeTool(toolName)
  if (!nativeTool) return null
  const binPath = findNativeBinary(root)
  if (!binPath) return null

  const agentType = resolveAgentRole(ctx, agent)
  const payload = buildNativePayload(root, nativeTool, args, agentType, false)
  const decision = invokeNativeGuard(binPath, payload, root, timeoutMs)
  if (!decision) return null

  if (decision.decision === 'allow') {
    return { decision: 'allow', nativeTool }
  }

  if (hasUnlock && isUnlockableDenial(decision.reason)) {
    const unlockedPayload = buildNativePayload(root, nativeTool, args, agentType, true)
    const recheck = invokeNativeGuard(binPath, unlockedPayload, root, timeoutMs)
    if (!recheck) return null
    if (recheck.decision === 'allow') {
      return { decision: 'allow', unlocked: true, nativeTool }
    }
    return { decision: 'deny', reason: recheck.reason || decision.reason, nativeTool }
  }

  return { decision: 'deny', reason: decision.reason, nativeTool }
}
