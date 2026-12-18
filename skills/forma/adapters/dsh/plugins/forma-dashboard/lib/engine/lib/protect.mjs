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
const EVAL_DESTRUCTIVE_API_RE = /\b(?:rmSync|rmdir|rmdirSync|unlink|unlinkSync|rename|renameSync)\b|\bfs\.rm\b|promises\.rm|shutil\.(?:rmtree|move)|os\.(?:remove|unlink|rename)/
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

/** Strip contents inside single and double quotes while keeping quote delimiters. */
export function stripQuotedStrings(cmd) {
  const s = String(cmd || '')
  let out = ''
  let quote = ''
  let inBacktick = false
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i]
    const next = i + 1 < s.length ? s[i + 1] : ''
    if (!quote) {
      if ((ch === '\\' || ch === '`') && next && ['"', '\'', '>', '`', ';', '|', '&'].includes(next)) {
        out += '  '
        i += 1
        continue
      }
      if (ch === '"' || ch === '\'') {
        quote = ch
        inBacktick = false
        out += ch
      } else {
        out += ch
      }
    } else if (quote === '\'') {
      if (ch === '\'') {
        if (next === '\'') i += 1
        else {
          quote = ''
          out += ch
        }
      }
    } else if ((ch === '\\' && ['"', '\\', '`'].includes(next)) || (ch === '`' && !inBacktick && ['"', '`'].includes(next))) {
      i += 1
    } else if (ch === '`') {
      inBacktick = !inBacktick
    } else if (ch === '"') {
      quote = ''
      inBacktick = false
      out += ch
    }
  }
  return out
}

/** Split a shell command into segments on unquoted &&, ||, ;, |, and newlines. */
export function tokenizeShellSegments(command) {
  const s = String(command || '')
  if (!s) return []
  const segments = []
  let rawStart = 0
  let quote = ''
  let inBacktick = false
  const pushSeg = (endIdx) => {
    const raw = s.slice(rawStart, endIdx)
    if (raw.trim()) segments.push({ raw, stripped: stripQuotedStrings(raw) })
  }
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i]
    const next = i + 1 < s.length ? s[i + 1] : ''
    if (!quote) {
      if ((ch === '\\' || ch === '`') && next && ['"', '\'', '>', '`', ';', '|', '&'].includes(next)) {
        i += 1
        continue
      }
      if (ch === '"' || ch === '\'') {
        quote = ch
        inBacktick = false
      } else if (ch === ';' || ch === '\n') {
        pushSeg(i)
        rawStart = i + 1
      } else if (ch === '\r') {
        pushSeg(i)
        if (next === '\n') i += 1
        rawStart = i + 1
      } else if (ch === '&' && next === '&') {
        pushSeg(i)
        i += 1
        rawStart = i + 1
      } else if (ch === '|') {
        if (i > 0 && s[i - 1] === '>' && next !== '|') continue
        pushSeg(i)
        if (next === '|') i += 1
        rawStart = i + 1
      }
    } else if (quote === '\'') {
      if (ch === '\'') {
        if (next === '\'') i += 1
        else quote = ''
      }
    } else if ((ch === '\\' && ['"', '\\', '`'].includes(next)) || (ch === '`' && !inBacktick && ['"', '`'].includes(next))) {
      i += 1
    } else if (ch === '`') {
      inBacktick = !inBacktick
    } else if (ch === '"') {
      quote = ''
      inBacktick = false
    }
  }
  pushSeg(s.length)
  return segments
}

/** Quote-aware word tokenizer for one shell segment. */
export function tokenizeWords(seg) {
  const s = String(seg || '')
  const words = []
  let cur = ''
  let inWord = false
  let quote = ''
  let inBacktick = false
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i]
    const next = i + 1 < s.length ? s[i + 1] : ''
    if (!quote) {
      if (/\s/.test(ch) || ch === '(' || ch === ')' || ch === '{' || ch === '}') {
        if (inWord) {
          words.push(cur)
          cur = ''
          inWord = false
        }
      } else if ((ch === '\\' || ch === '`') && next && ['"', '\'', '>', '`', ';', '|', '&'].includes(next)) {
        inWord = true
        cur += next
        i += 1
      } else if (ch === '"' || ch === '\'') {
        inWord = true
        quote = ch
        inBacktick = false
      } else {
        inWord = true
        cur += ch
      }
    } else if (quote === '\'') {
      if (ch === '\'') {
        if (next === '\'') {
          cur += '\''
          i += 1
        } else {
          quote = ''
        }
      } else {
        cur += ch
      }
    } else if ((ch === '\\' && ['"', '\\', '`'].includes(next)) || (ch === '`' && !inBacktick && ['"', '`'].includes(next))) {
      cur += next
      i += 1
    } else if (ch === '`') {
      inBacktick = !inBacktick
      cur += ch
    } else if (ch === '"') {
      quote = ''
      inBacktick = false
    } else {
      cur += ch
    }
  }
  if (inWord) words.push(cur)
  return words
}

function isEnvAssignment(word) {
  const eq = word.indexOf('=')
  if (eq <= 0) return false
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(word.slice(0, eq))
}

function isTimeoutValue(word) {
  return /^\d+(?:\.\d+)?[smhd]?$/i.test(String(word || ''))
}

function commandIndex(words) {
  let idx = 0
  while (idx < words.length) {
    const w = words[idx]
    const lower = w.toLowerCase()
    if (
      isEnvAssignment(w) ||
      ['sudo', 'env', 'command', 'exec', 'nohup', 'npx', 'call', '&'].includes(lower)
    ) {
      idx += 1
      continue
    }
    if (lower === 'timeout') {
      idx += 1
      while (idx < words.length && words[idx].startsWith('-')) idx += 1
      if (idx < words.length && isTimeoutValue(words[idx])) idx += 1
      continue
    }
    return idx
  }
  return -1
}

function normalizeCommandName(rawCmd) {
  const base = String(rawCmd || '').replace(/^['"]|['"]$/g, '').split(/[\\/]/).pop() || ''
  return base.toLowerCase().replace(/\.(?:exe|cmd|ps1|bat)$/i, '')
}

function isShortFlagContaining(tok, needle) {
  if (!tok.startsWith('-') || tok.startsWith('--') || tok.length < 2) return false
  const rest = tok.slice(1)
  return /^[A-Za-z]+$/.test(rest) && rest.includes(needle)
}

function extractNodeEvalScripts(args) {
  const out = []
  for (let i = 0; i < args.length; i += 1) {
    const s = args[i]
    if (s === '--') break
    if (s === '-e' || s === '--eval' || isShortFlagContaining(s, 'e')) {
      if (i + 1 < args.length) {
        out.push(args[i + 1])
        i += 1
      }
    } else if (s.startsWith('--eval=')) {
      out.push(s.slice('--eval='.length))
    }
  }
  return out
}

function extractPythonEvalScripts(args) {
  const out = []
  for (let i = 0; i < args.length; i += 1) {
    const s = args[i]
    if (s === '--') break
    if (s === '-c') {
      if (i + 1 < args.length) {
        out.push(args[i + 1])
        i += 1
      }
    } else if (s.startsWith('-c') && s.length > 2) {
      out.push(s.slice(2))
    }
  }
  return out
}

function splitTopLevelCallArgs(inner) {
  const args = []
  let cur = ''
  let depth = 0
  let quote = ''
  let escaped = false
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i]
    if (quote) {
      cur += ch
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === quote) quote = ''
      continue
    }
    if (ch === '\'' || ch === '"') {
      quote = ch
      cur += ch
    } else if (ch === '(' || ch === '[' || ch === '{') {
      depth += 1
      cur += ch
    } else if (ch === ')' || ch === ']' || ch === '}') {
      depth = Math.max(0, depth - 1)
      cur += ch
    } else if (ch === ',' && depth === 0) {
      args.push(cur)
      cur = ''
    } else {
      cur += ch
    }
  }
  args.push(cur)
  return args
}

function isWriteOpenModeExpr(expr) {
  const t = String(expr || '').trim()
  if (t.length < 2) return false
  if ((t[0] === '\'' && t[t.length - 1] === '\'') || (t[0] === '"' && t[t.length - 1] === '"')) {
    const mode = t.slice(1, -1)
    return /^[wax]/i.test(mode) || mode.includes('+')
  }
  return false
}

function hasPythonOpenWriteMode(script) {
  const s = String(script || '')
  let from = 0
  while (from < s.length) {
    const idx = s.indexOf('open(', from)
    if (idx === -1) break
    const beforeOk = idx === 0 || !/[A-Za-z0-9_]/.test(s[idx - 1])
    if (beforeOk) {
      const start = idx + 5
      let depth = 1
      let quote = ''
      let escaped = false
      let p = start
      while (p < s.length && depth > 0) {
        const ch = s[p]
        if (quote) {
          if (escaped) escaped = false
          else if (ch === '\\') escaped = true
          else if (ch === quote) quote = ''
        } else if (ch === '\'' || ch === '"') {
          quote = ch
        } else if (ch === '(') {
          depth += 1
        } else if (ch === ')') {
          depth -= 1
          if (depth === 0) break
        }
        p += 1
      }
      if (depth === 0) {
        const callArgs = splitTopLevelCallArgs(s.slice(start, p))
        if (callArgs.length >= 2) {
          const second = callArgs[1].trim()
          if (!second.includes('=') && isWriteOpenModeExpr(second)) return true
        }
        for (const arg of callArgs) {
          const eq = arg.indexOf('=')
          if (eq !== -1 && arg.slice(0, eq).trim() === 'mode' && isWriteOpenModeExpr(arg.slice(eq + 1))) {
            return true
          }
        }
      }
    }
    from = idx + 1
  }
  return false
}

function isPythonCmd(cmd) {
  if (cmd === 'python' || cmd === 'py') return true
  if (!cmd.startsWith('python')) return false
  const rest = cmd.slice('python'.length)
  return rest.length > 0 && /^[0-9.]+$/.test(rest)
}

function evalScriptsOf(raw) {
  const words = tokenizeWords(raw)
  const idx = commandIndex(words)
  if (idx < 0) return { kind: '', scripts: [] }
  const cmd = normalizeCommandName(words[idx])
  const args = words.slice(idx + 1)
  if (cmd === 'node' || cmd === 'nodejs' || cmd === 'bun') {
    return { kind: 'node', scripts: extractNodeEvalScripts(args) }
  }
  if (isPythonCmd(cmd)) {
    return { kind: 'python', scripts: extractPythonEvalScripts(args) }
  }
  return { kind: '', scripts: [] }
}

/** True when a segment runs `node -e` or `python -c` with a file-write API. */
export function isEvalWriteSegment(raw) {
  const { kind, scripts } = evalScriptsOf(raw)
  if (kind === 'node') return scripts.some((code) => EVAL_WRITE_API_RE.test(code))
  if (kind === 'python') return scripts.some((code) => EVAL_WRITE_API_RE.test(code) || hasPythonOpenWriteMode(code))
  return false
}

function isEvalDestructiveSegment(raw) {
  const { kind, scripts } = evalScriptsOf(raw)
  if (!kind) return false
  return scripts.some((code) => EVAL_DESTRUCTIVE_API_RE.test(code))
}

/** True when stripped segment has an unquoted redirection (ignoring `2>&1`, `=>`, `->`). */
export function hasStrippedRedirection(stripped) {
  const cleaned = String(stripped || '').replace(FD_DUP_RE, ' ')
  return STRIPPED_REDIRECT_RE.test(cleaned)
}

/** True when a shell command has an unquoted redirection outside `=>` / `->`. */
export function hasShellRedirection(command) {
  return hasStrippedRedirection(stripQuotedStrings(command))
}

/** True when a shell segment writes via redirection, write verb, or write-API eval. */
export function isWriteSegment(seg) {
  const raw = typeof seg === 'string' ? seg : String((seg && seg.raw) || '')
  const stripped = typeof seg === 'string' ? stripQuotedStrings(seg) : String((seg && seg.stripped) || '')
  return hasStrippedRedirection(stripped) || WRITE_VERB_RE.test(stripped) || isEvalWriteSegment(raw)
}

/** True when a shell segment invokes `card-move --to (done|close|accept|core-close)`. */
export function isCardMoveCloseSegment(seg) {
  const raw = typeof seg === 'string' ? seg : String((seg && seg.raw) || '')
  const stripped = typeof seg === 'string' ? stripQuotedStrings(seg) : String((seg && seg.stripped) || '')
  return /\bcard-move(?:\.cjs)?\b/i.test(stripped) && MOVE_CLOSE_RE.test(raw)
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

function writeProtectedTargetInText(root, text, protectedConfig) {
  const writeFiles = protectedConfig && Array.isArray(protectedConfig.writeFiles) && protectedConfig.writeFiles.length
    ? protectedConfig.writeFiles
    : WRITE_PROTECTED_FILES
  const candidates = String(text || '').split(/[\s"'`(),;<>|&]+/).filter(Boolean)
  for (const tok of candidates) {
    const rel = normalizedRelative(root, tok)
    if (!rel || rel === '.') continue
    const segments = rel.split('/').filter((segment) => segment && segment !== '.')
    if (segments.length === 0 || segments[0] === '..') continue
    const last = segments[segments.length - 1].toLowerCase()
    if (writeFiles.includes(last) || last === 'protected-paths.json') return rel
  }
  return ''
}

function protectedTargetInEvalScripts(root, raw, protectedConfig) {
  const { scripts } = evalScriptsOf(raw)
  for (const code of scripts) {
    const writeTarget = writeProtectedTargetInText(root, code, protectedConfig)
    if (writeTarget) return { kind: 'write', target: writeTarget }
    if (isEvalDestructiveSegment(raw)) {
      const candidates = String(code || '').split(/[\s"'`(),;<>|&]+/).filter(Boolean)
      for (const tok of candidates) {
        if (isProtectedToken(root, tok, protectedConfig)) {
          return { kind: 'path', target: normalizedRelative(root, tok) }
        }
      }
    }
  }
  return null
}

/**
 * Inspect a shell command line for destructive operations, write-protected
 * redirections, or write-API eval calls against protected paths.
 *
 * @returns {null | {kind: string, target?: string}} a finding, or null.
 */
export function checkDangerousCommand(command, root, protectedConfig) {
  const text = typeof command === 'string' ? command : ''
  if (!text.trim()) return null

  for (const seg of tokenizeShellSegments(text)) {
    const tokens = tokenizeWords(seg.raw)
    if (GIT_RESET_HARD_PATTERN.test(seg.stripped)) return { kind: 'git-reset-hard' }
    if (GIT_CLEAN_PATTERN.test(seg.stripped) && isDangerousGitClean(tokens)) return { kind: 'git-clean' }

    const deletes = DELETE_PATTERN.test(seg.stripped) || FIND_DELETE_PATTERN.test(seg.stripped)
    const moves = MOVE_PATTERN.test(seg.stripped)
    if (deletes || moves) {
      const recursiveFlag = tokens.some((token) => RECURSIVE_FLAG_PATTERN.test(token))
      const recursiveMask = tokens.some((token) => RECURSIVE_MASK_PATTERN.test(token))
      if (recursiveFlag && recursiveMask) return { kind: 'recursive' }

      for (const token of tokens) {
        if (!isProtectedToken(root, token, protectedConfig)) continue
        return { kind: 'path', target: normalizedRelative(root, token) }
      }
    }

    if (hasStrippedRedirection(seg.stripped)) {
      const writeTarget = writeProtectedTargetInText(root, seg.raw, protectedConfig)
      if (writeTarget) return { kind: 'write', target: writeTarget }
    }

    if (isEvalWriteSegment(seg.raw)) {
      const evalHit = protectedTargetInEvalScripts(root, seg.raw, protectedConfig)
      if (evalHit) return evalHit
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
  return `Forma guard: the command would destroy a protected path ("${finding.target}"). Nothing was deleted. ${unlock}`
}
