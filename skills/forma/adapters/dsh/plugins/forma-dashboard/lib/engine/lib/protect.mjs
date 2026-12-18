// Protected-path detection and destructive-command inspection.
// The defaults are portable Forma protocol paths; a project may extend them
// through `.forma/rules/protected-paths.json` (protectedRoots, protectedFiles,
// protectedPatterns).

import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readJsonCached } from './util.mjs'

const require = createRequire(import.meta.url)
const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url))

function loadCommandPolicy(root) {
  const candidates = [
    root && path.join(root, '.forma', 'rules', 'command-policy.cjs'),
    path.resolve(MODULE_DIR, '..', '..', '..', '..', '..', '..', '..', 'core', 'rules', 'command-policy.cjs'),
    root && path.join(root, '.forma', 'protocol', 'skills', 'forma', 'core', 'rules', 'command-policy.cjs'),
  ].filter(Boolean)
  for (const file of candidates) {
    try {
      if (fs.existsSync(file)) return require(file)
    } catch {
      // keep trying
    }
  }
  return null
}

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

const FILE_WRITE_KEYS = new Set([
  'write',
  'edit',
  'multiedit',
  'notebookedit',
  'writefile',
  'editfile',
  'writetofile',
  'replacefilecontent',
  'multireplacefilecontent',
  'strreplaceeditor',
])
const SHELL_TOOL_PATTERN = /bash|pwsh|powershell|shell|terminal|exec|run_?command|\bcmd\b/i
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

const FD_DUP_RE = /(?:[0-9*])?>&[0-9-]/g
const STRIPPED_REDIRECT_RE = /(?:^|[^>=-])(?:[0-9*])?>>?\|?[ \t]*[^\s&;|<>=]/
const WRITE_VERB_RE = /\b(?:rm|rmdir|unlink|mv|move|cp|install|touch|truncate|tee|sed\s+-i|perl\s+-i|del|erase|rd|remove-item|move-item|copy-item|set-content|add-content|clear-content|out-file|new-item|rename-item)\b/i
const EVAL_WRITE_API_RE = /\b(?:writeFile|writeFileSync|appendFile|appendFileSync|createWriteStream|rmSync|rmdir|rmdirSync|unlink|unlinkSync|rename|renameSync|copyFile|copyFileSync|mkdir|mkdirSync|chmod|chmodSync|truncate|truncateSync|write_text|write_bytes)\b|\bfs\.rm\b|promises\.(?:write|rm)|shutil\.|os\.(?:remove|unlink|rename)/
const MOVE_CLOSE_RE = /(?:^|\s)--to[=\s]+["']?(?:done|close|accept|core-close)(?=$|[\s"';&|])/i

function toolKey(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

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

function stripQuotedStringsFallback(cmd) {
  return String(cmd || '').replace(/'[^']*'|"[^"]*"/g, (m) => m[0] + m[m.length - 1])
}

function tokenizeShellSegmentsFallback(cmd) {
  return String(cmd || '')
    .split(/&&|\|\||;|\r?\n|\|/)
    .map((raw) => ({ raw, stripped: stripQuotedStringsFallback(raw) }))
    .filter((seg) => seg.raw.trim())
}

/** Strip contents inside single and double quotes while keeping quote delimiters. */
export function stripQuotedStrings(cmd) {
  const cp = loadCommandPolicy()
  return cp ? cp.stripQuotedStrings(cmd) : stripQuotedStringsFallback(cmd)
}

/** Split a shell command into segments on unquoted &&, ||, ;, |, and newlines. */
export function tokenizeShellSegments(command) {
  const cp = loadCommandPolicy()
  return cp ? cp.splitSegments(command) : tokenizeShellSegmentsFallback(command)
}

/** Quote-aware word tokenizer for one shell segment. */
export function tokenizeWords(seg) {
  const cp = loadCommandPolicy()
  if (cp) return cp.tokenizeWords(seg)
  return String(seg || '').trim().split(/\s+/).filter(Boolean)
}

/** True when a segment runs `node -e` or `python -c` with a file-write API. */
export function isEvalWriteSegment(raw) {
  const cp = loadCommandPolicy()
  if (cp) return cp.isEvalWriteSegment(raw)
  return EVAL_WRITE_API_RE.test(String(raw || ''))
}

/** True when stripped segment has an unquoted redirection (ignoring `2>&1`, `=>`, `->`). */
export function hasStrippedRedirection(stripped) {
  const cp = loadCommandPolicy()
  if (cp) return cp.hasStrippedRedirection(stripped)
  return STRIPPED_REDIRECT_RE.test(String(stripped || '').replace(FD_DUP_RE, ' '))
}

/** True when a shell command has an unquoted redirection outside `=>` / `->`. */
export function hasShellRedirection(command) {
  const cp = loadCommandPolicy()
  return cp ? cp.hasShellRedirection(command) : hasStrippedRedirection(stripQuotedStringsFallback(command))
}

/** True when a shell segment writes via redirection, write verb, or write-API eval. */
export function isWriteSegment(seg) {
  const cp = loadCommandPolicy()
  if (cp) return cp.isWriteSegment(seg)
  const raw = typeof seg === 'string' ? seg : String((seg && seg.raw) || '')
  const stripped = typeof seg === 'string' ? stripQuotedStringsFallback(seg) : String((seg && seg.stripped) || '')
  return hasStrippedRedirection(stripped) || WRITE_VERB_RE.test(stripped) || isEvalWriteSegment(raw)
}

/** True when a shell segment invokes `card-move --to (done|close|accept|core-close)`. */
export function isCardMoveCloseSegment(seg) {
  const cp = loadCommandPolicy()
  if (cp) return cp.isCardMoveCloseSegment(seg)
  const raw = typeof seg === 'string' ? seg : String((seg && seg.raw) || '')
  const stripped = typeof seg === 'string' ? stripQuotedStringsFallback(seg) : String((seg && seg.stripped) || '')
  return /\bcard-move(?:\.cjs)?\b/i.test(stripped) && MOVE_CLOSE_RE.test(raw)
}

function isProtectedToken(root, token, protectedConfig) {
  if (!token || token.startsWith('-')) return false
  if (token.startsWith('/') && /^\/[a-z]+$/i.test(token)) return false
  if (token.startsWith('$') || token.startsWith('%')) return false
  if (COMMAND_WORDS.has(token.toLowerCase())) return false
  return isProtectedPath(root, token, protectedConfig)
}

function isWriteProtectedToken(root, token, protectedConfig) {
  const rel = normalizedRelative(root, token)
  if (!rel || rel === '.') return false
  const segments = rel.split('/').filter((segment) => segment && segment !== '.')
  if (segments.length === 0 || segments[0] === '..') return false
  const writeFiles = protectedConfig && Array.isArray(protectedConfig.writeFiles) && protectedConfig.writeFiles.length
    ? protectedConfig.writeFiles
    : WRITE_PROTECTED_FILES
  const last = segments[segments.length - 1].toLowerCase()
  return writeFiles.includes(last) || last === 'protected-paths.json'
}

function fallbackDangerousCommand(text, root, protectedConfig) {
  for (const seg of tokenizeShellSegmentsFallback(text)) {
    const tokens = seg.raw.trim().split(/\s+/).filter(Boolean)
    if (GIT_RESET_HARD_PATTERN.test(seg.stripped)) return { kind: 'git-reset-hard' }
    if (GIT_CLEAN_PATTERN.test(seg.stripped) && tokens.some((t) => LONG_GIT_CLEAN_PATTERN.test(t) || (SHORT_FLAG_PATTERN.test(t) && /[fd]/i.test(t) && !/n/i.test(t)))) {
      return { kind: 'git-clean' }
    }
    if (DELETE_PATTERN.test(seg.stripped) || FIND_DELETE_PATTERN.test(seg.stripped) || MOVE_PATTERN.test(seg.stripped)) {
      const recFlag = tokens.some((t) => RECURSIVE_FLAG_PATTERN.test(t))
      const recMask = tokens.some((t) => RECURSIVE_MASK_PATTERN.test(t))
      if (recFlag && recMask) return { kind: 'recursive' }
      const hit = tokens.find((t) => isProtectedToken(root, t, protectedConfig))
      if (hit) return { kind: 'path', target: normalizedRelative(root, hit) }
    }
    if (hasStrippedRedirection(seg.stripped)) {
      const writeHit = seg.raw.split(/[\s"'`(),;<>|&]+/).find((t) => t && isWriteProtectedToken(root, t, protectedConfig))
      if (writeHit) return { kind: 'write', target: normalizedRelative(root, writeHit) }
    }
  }
  return null
}

function mapPolicyFinding(res) {
  if (!res || res.allow) return null
  if (res.kind === 'git-reset-hard' || res.kind === 'git-clean' || res.kind === 'recursive') return { kind: res.kind }
  if (res.kind === 'write-law') return { kind: 'write', target: res.target || 'protected file' }
  if (res.kind === 'cd-guard') return { kind: 'cd-guard', target: res.target || 'cd', reason: res.reason }
  return { kind: 'path', target: res.target || 'protected path' }
}

/**
 * Inspect a shell command line for destructive operations, write-protected
 * redirections, or write-API eval calls against protected paths.
 *
 * @returns {null | {kind: string, target?: string, reason?: string}} a finding, or null.
 */
export function checkDangerousCommand(command, root, protectedConfig, opts = {}) {
  const text = typeof command === 'string' ? command : ''
  if (!text.trim()) return null
  const cp = loadCommandPolicy(root)
  if (!cp) return fallbackDangerousCommand(text, root, protectedConfig)
  const toolName = opts && opts.toolName ? opts.toolName : ''
  const res = cp.analyzeCommand(text, {
    root,
    toolName,
    engine: 'dsh',
    role: opts && opts.role ? opts.role : '',
    checkDelete: true,
    checkWriteLaw: true,
    checkCd: Boolean(toolName),
    checkAgentCli: false,
    checkBoundaries: false,
    isProtectedPath: (tok, r) => isProtectedToken(r, tok, protectedConfig),
    isWriteProtected: (tok, r) => isWriteProtectedToken(r, tok, protectedConfig),
    relOf: (tok, r) => normalizedRelative(r, tok),
  })
  return mapPolicyFinding(res)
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
  if (!FILE_WRITE_KEYS.has(toolKey(toolName))) return ''
  const input = args && typeof args === 'object' ? args : {}
  const raw = input.file_path || input.path || input.filePath || input.target_file || input.targetFile || input.notebook_path || input.notebookPath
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
  if (finding.kind === 'cd-guard') {
    return `Forma guard: ${finding.reason || `top-level ${finding.target} mutates persistent shell cwd`}`
  }
  return `Forma guard: the command would destroy a protected path ("${finding.target}"). Nothing was deleted. ${unlock}`
}
