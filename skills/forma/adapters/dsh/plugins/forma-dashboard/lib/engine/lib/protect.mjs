// Protected-path detection and destructive-command inspection.
// The defaults are portable Forma protocol paths; a project may extend them
// through `.forma/rules/protected-paths.json` (protectedRoots, protectedFiles,
// protectedPatterns).

import path from 'node:path'
import { readJsonCached } from './util.mjs'

export const FALLBACK_PROTECTED_ROOTS = Object.freeze([
  '.dsh',
  '.forma',
  '.claude',
  '.agents',
  '.codex',
  '.zcode',
  '.qoder',
  '.devtool',
  'manual',
  'living',
  'VARS',
])

export const FALLBACK_PROTECTED_FILES = Object.freeze([
  'AGENTS.md',
  'CLAUDE.md',
  'PROJECT.md',
  'GOAL.md',
  'dsh-8.md',
  'qoder-8.md',
])

// The files whose write is guarded when the project registry names none: the root law only
// (prohibition 8). The registry key `writeProtectedFiles` overrides this list. `PROJECT.md` is a
// summary and configuration document of the project (node defaults, routes) and is maintained by
// the normal route, the way it is in every other engine zone, which carries no write guard at all.
export const WRITE_PROTECTED_FILES = Object.freeze([
  'agents.md',
  'claude.md',
  'goal.md',
])

const WRITE_TOOLS = new Set(['write', 'edit'])
const SHELL_TOOL_PATTERN = /bash|pwsh|powershell|shell|terminal|exec/i
const COMMAND_WORDS = new Set([
  'rm', 'rmdir', 'unlink', 'del', 'erase', 'rd', 'remove-item', 'ri',
  'mv', 'move', 'move-item', 'mi', 'find', 'git', 'clean', 'reset', 'sudo',
  'command', 'pwsh', 'powershell', 'bash', 'sh', 'xargs', 'cmd',
])

const DELETE_PATTERN = /(^|[;&|\s])(rm|rmdir|unlink|del|erase|rd|remove-item|ri)(\.exe)?(\s|$)/i
const FIND_DELETE_PATTERN = /\bfind\s+.*-delete\b/i
const GIT_CLEAN_PATTERN = /\bgit\s+clean\b/i
const GIT_RESET_HARD_PATTERN = /\bgit\s+reset\s+--hard\b/i
const MOVE_PATTERN = /(^|[;&|\s])(mv|move|move-item|mi)(\.exe)?(\s|$)/i
const RECURSIVE_FLAG_PATTERN = /^(?:-r|-rf|--recursive|-recurse|\/s)$/i
const RECURSIVE_MASK_PATTERN = /^(?:\.\*|\*|\.\/\*|\.\/|\.)$/
const LONG_GIT_CLEAN_PATTERN = /^--(?:force|directories)$/i
const SHORT_FLAG_PATTERN = /^-[a-z]+$/i

function compilePatterns(value) {
  const patterns = []
  if (!Array.isArray(value)) return patterns
  for (const item of value) {
    if (typeof item !== 'string' || !item) continue
    try {
      patterns.push(new RegExp(item, 'i'))
    } catch {
      // ignore an invalid project pattern
    }
  }
  return patterns
}

/** Load protected path configuration for a project root, with defaults. */
export function loadProtectedConfig(root, cache) {
  const roots = new Set(FALLBACK_PROTECTED_ROOTS.map((item) => item.toLowerCase()))
  const files = new Set(FALLBACK_PROTECTED_FILES.map((item) => item.toLowerCase()))
  const file = path.join(root, '.forma', 'rules', 'protected-paths.json')
  const raw = readJsonCached(cache, file)
  const patterns = []
  let writeFiles = null
  if (raw && typeof raw === 'object') {
    if (Array.isArray(raw.protectedRoots)) {
      for (const item of raw.protectedRoots) {
        if (typeof item !== 'string') continue
        const normalized = item.trim().replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '')
        if (normalized) roots.add(normalized.toLowerCase())
      }
    }
    if (Array.isArray(raw.protectedFiles)) {
      for (const item of raw.protectedFiles) {
        if (typeof item === 'string' && item.trim()) files.add(item.trim().toLowerCase())
      }
    }
    // The write guard's list comes from the registry; the fallback above holds only the root law.
    if (Array.isArray(raw.writeProtectedFiles)) {
      const fromRegistry = raw.writeProtectedFiles
        .filter((item) => typeof item === 'string' && item.trim())
        .map((item) => item.trim().toLowerCase())
      if (fromRegistry.length) writeFiles = fromRegistry
    }
    patterns.push(...compilePatterns(raw.protectedPatterns))
  }
  return {
    roots: [...roots],
    files: [...files],
    patterns,
    writeFiles: writeFiles || [...WRITE_PROTECTED_FILES],
  }
}

/** Normalize a target string to a forward-slash path relative to the root. */
export function normalizedRelative(root, raw) {
  let token = String(raw == null ? '' : raw).trim()
  if (!token) return ''
  if (
    (token.startsWith('"') && token.endsWith('"')) ||
    (token.startsWith("'") && token.endsWith("'"))
  ) {
    token = token.slice(1, -1).trim()
  }
  if (!token) return ''
  let absolute
  try {
    absolute = path.isAbsolute(token) ? path.normalize(token) : path.resolve(root, token)
  } catch {
    return ''
  }
  let relative = ''
  try {
    relative = path.relative(root, absolute)
  } catch {
    return ''
  }
  if (!relative || relative === '') return '.'
  return relative.split(path.sep).join('/')
}

/** True when the target path points inside a protected root or file. */
export function isProtectedPath(root, raw, protectedConfig) {
  const relative = normalizedRelative(root, raw)
  if (!relative) return false
  const segments = relative.split('/').filter((segment) => segment && segment !== '.')
  if (segments.length === 0 || segments[0] === '..') return false
  for (const pattern of protectedConfig.patterns) {
    try {
      if (pattern.test(relative)) return true
    } catch {
      // ignore a failing project pattern
    }
  }
  const first = segments[0].toLowerCase()
  if (protectedConfig.roots.some((item) => item === first)) return true
  const last = segments[segments.length - 1].toLowerCase()
  if (protectedConfig.files.some((item) => item === last)) return true
  if (last === 'goal.md') return true
  return false
}

function tokenize(command) {
  return String(command || '')
    .split(/[ \t\r\n;|&'"<>`()]+/)
    .filter((token) => token.length > 0)
}

function isDangerousGitClean(tokens) {
  for (const token of tokens) {
    if (LONG_GIT_CLEAN_PATTERN.test(token)) return true
    if (SHORT_FLAG_PATTERN.test(token) && /[fd]/i.test(token) && !/n/i.test(token)) return true
  }
  return false
}

function isProtectedToken(root, token, protectedConfig) {
  if (!token || token.startsWith('-')) return false
  if (token.startsWith('/') && /^\/[a-z]+$/i.test(token)) return false
  if (token.startsWith('$') || token.startsWith('%')) return false
  if (COMMAND_WORDS.has(token.toLowerCase())) return false
  return isProtectedPath(root, token, protectedConfig)
}

/**
 * Inspect a shell command line for destructive operations.
 *
 * @returns {null | {kind: string, target?: string}} a finding, or null.
 */
export function checkDangerousCommand(command, root, protectedConfig) {
  const text = typeof command === 'string' ? command : ''
  if (!text.trim()) return null
  const deletes = DELETE_PATTERN.test(text) || FIND_DELETE_PATTERN.test(text)
  const moves = MOVE_PATTERN.test(text)
  const gitClean = GIT_CLEAN_PATTERN.test(text)
  const gitResetHard = GIT_RESET_HARD_PATTERN.test(text)
  if (!deletes && !moves && !gitClean && !gitResetHard) return null

  const tokens = tokenize(text)
  if (gitResetHard) return { kind: 'git-reset-hard' }
  if (gitClean && isDangerousGitClean(tokens)) return { kind: 'git-clean' }

  const recursiveFlag = tokens.some((token) => RECURSIVE_FLAG_PATTERN.test(token))
  const recursiveMask = tokens.some((token) => RECURSIVE_MASK_PATTERN.test(token))
  if ((deletes || moves) && recursiveFlag && recursiveMask) return { kind: 'recursive' }

  if (deletes || moves) {
    for (const token of tokens) {
      if (!isProtectedToken(root, token, protectedConfig)) continue
      return { kind: 'path', target: normalizedRelative(root, token) }
    }
  }
  return null
}

/**
 * Returns the protected file path a write/edit tool call targets, or ''.
 *
 * The list of guarded names comes from the project registry `.forma/rules/protected-paths.json`
 * (`writeProtectedFiles`), which `loadProtectedConfig` puts into `protectedConfig.writeFiles`; a
 * configuration without the list falls back to the root law (`AGENTS.md`, `CLAUDE.md`, `GOAL.md`,
 * prohibition 8). `PROJECT.md` and the engine §8 file (`<engine>-8.md`) are NOT write-guarded: the
 * project keeps its node defaults and routes in `PROJECT.md` and the engine zone maintains its own
 * §8 with ordinary file tools. Deletion of anything inside a protected root or a protected file
 * stays guarded above - a protected file is still a protected path to delete.
 */
export function checkProtectedWrite(root, toolName, args, protectedConfig) {
  if (!WRITE_TOOLS.has(String(toolName || ''))) return ''
  const input = args && typeof args === 'object' ? args : {}
  const raw = input.file_path || input.path || input.filePath
  if (typeof raw !== 'string' || !raw) return ''
  const relative = normalizedRelative(root, raw)
  if (!relative || relative === '.') return ''
  const segments = relative.split('/').filter((segment) => segment && segment !== '.')
  if (segments.length === 0 || segments[0] === '..') return ''
  const last = segments[segments.length - 1].toLowerCase()
  const writeFiles = protectedConfig && Array.isArray(protectedConfig.writeFiles) && protectedConfig.writeFiles.length
    ? protectedConfig.writeFiles
    : WRITE_PROTECTED_FILES
  const protectedFile = writeFiles.includes(last)
  return protectedFile ? relative : ''
}

/** True when the tool name names a shell-command tool. */
export function isShellTool(toolName) {
  return SHELL_TOOL_PATTERN.test(String(toolName || ''))
}

/** Extract a command line from shell-tool arguments. */
export function extractShellCommand(args) {
  const input = args && typeof args === 'object' ? args : {}
  for (const key of ['command', 'cmd', 'commandLine', 'command_line', 'script', 'input']) {
    if (typeof input[key] === 'string' && input[key]) return input[key]
  }
  return ''
}

/** Model-facing denial text; Cyrillic unlock phrase arrives at runtime. */
export function denialText(finding, unlockPhrase) {
  const unlock = unlockPhrase
    ? `If the human explicitly says the unlock phrase "${unlockPhrase}" in this session, repeat the same operation once - the unlock is single-use.`
    : 'This operation stays denied.'
  if (finding.kind === 'write') {
    return `Forma guard: "${finding.target}" is a protected file (project protocol). The write was not applied. ${unlock}`
  }
  if (finding.kind === 'recursive') {
    return `Forma guard: recursive deletion of a wildcard target is blocked. ${unlock}`
  }
  if (finding.kind === 'git-clean') {
    return `Forma guard: git clean with force/directory flags removes untracked files and is blocked. ${unlock}`
  }
  if (finding.kind === 'git-reset-hard') {
    return `Forma guard: git reset --hard discards uncommitted work and is blocked. ${unlock}`
  }
  return `Forma guard: the command would destroy a protected path ("${finding.target}"). Nothing was deleted. ${unlock}`
}
