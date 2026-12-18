#!/usr/bin/env node
'use strict';

/**
 * guard-run-boundaries.cjs - PreToolUse boundary guard of the Run node (AGENTS.md section 5,
 * prohibitions 1 and 8; section 6, card materials):
 *  - GOAL.md, AGENTS.md and CLAUDE.md are frozen until the human confirms the goal (prohibition 8),
 *    as is the protected-paths.json registry itself; the write-protected names are read from that
 *    registry when present (cached, with a built-in fallback), never weakening the built-in set;
 *  - Run confirms nothing, so it never moves a card into `done` (prohibition 1);
 *  - material born of a card lives only under project/cards/card-NNN/ (section 6);
 *  - a direct external agent CLI (`opencode run`, `claude -p`, `qwen`, `codex`) in a shell
 *    command bypasses `card-move.cjs` and `dispatch-node.cjs` (section 2) - dispatch goes
 *    through `dispatch-node.cjs --node Run`; read-only probes (`--version`, `--help`,
 *    `models`, `auth`) stay allowed. This shell rule judges every node, not only `Run`.
 *
 * The input is Claude Code's PreToolUse JSON: { agent_type, tool_name, tool_input }.
 * File tools (Write, Edit, MultiEdit, NotebookEdit) are judged by the target path and, for the
 * board, by the status line they write; a Bash or PowerShell command is judged only when it writes
 * (a redirect or a write verb), by the protected law/registry and project/cards paths it names.
 * Reads pass. Only the Run node is judged (`run`, `run-*`): Intent/Kit housekeeping and the empty
 * main-session agent_type stay allowed, so a law edit under an explicit card keeps working there.
 * The hook prints a PreToolUse decision and always exits 0 (a deny is the decision of the call).
 *
 * Module: require('./guard-run-boundaries.cjs') -> { isRun, isProtectedName, isProtectedPath, isMaterialOutsideCard, agentCliViolation, isDirectAgentCli, guardRunBoundaries, relOf, loadWriteProtected }
 * Part of the core: carries no project traces (prohibition 16). ASCII only (prohibition 19).
 */

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const EDIT_TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit']);
const BUILTIN_TOOLS = new Set(['Bash', 'PowerShell']);
const NATIVE_BIN_NAME = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';
const NATIVE_GUARD_TIMEOUT_MS = 5000;
const CARD_DIR_RE = /(^|\/)\.devtool\/features(\/|$)/;
const CARDS_DIR_RE = /(^|\/)project\/cards(\/|$)/;
const CARD_FOLDER_RE = /(^|\/)project\/cards\/card-\d+(\/|$)/;
const CARD_WORK_RE = /^project\/cards\/card-\d+\/work\/.+$/i;
const RAM_DISK_TMP_RE = /^r:\/forma-tmp\/.+$/i;
const CARDS_README_RE = /(^|\/)project\/cards\/README\.md$/i;
const PROTECTED_RE = /(^|\/)(GOAL|AGENTS|CLAUDE)\.md$/i;
// The built-in write-protected set: the law files (any directory) and the registry file itself.
// The registry (protected-paths.json, writeProtectedFiles) may only widen this set, never narrow it.
const BUILTIN_PROTECTED_NAMES = new Set(['agents.md', 'claude.md', 'goal.md', 'protected-paths.json']);
const BUILTIN_PROTECTED_PATHS = new Set(['.forma/rules/protected-paths.json']);
const DONE_RE = /status:\s*["']?done["']?/i;
const MOVE_DONE_RE = /(?:^|\s)--to(?:=|\s+)["']?(?:done|close|accept|core-close)(?=$|[\s"'`;|&])/i;
const WRITE_VERBS = new Set([
  'rm', 'rmdir', 'mv', 'cp', 'install', 'touch', 'truncate', 'tee',
  'del', 'erase', 'rd', 'remove-item', 'move-item', 'copy-item',
  'set-content', 'add-content', 'out-file', 'new-item', 'rename-item',
]);
const EVAL_WRITE_MARKERS = [
  'writeFile', 'appendFile', 'createWriteStream', 'rmSync', 'rmdir',
  'unlink', 'rename', 'copyFile', 'mkdir', 'chmod', 'truncate',
  'promises.write', 'promises.rm', 'fs.rm', 'write_text', 'write_bytes',
  'shutil.', 'os.remove', 'os.unlink', 'os.rename',
];
const CARDS_IN_CMD_RE = /project[\\/]cards[^\s"'`;|&<>()]*/gi;

function rootOf(root) {
  return path.resolve(root || process.env.CLAUDE_PROJECT_DIR || process.cwd());
}

/** Resolve <root>/.forma/bin/forma-core(.exe) unless FORMA_DISABLE_NATIVE === '1'. */
function findNativeBinary(root) {
  if (process.env.FORMA_DISABLE_NATIVE === '1') return null;
  const base = rootOf(root);
  const candidate = path.join(base, '.forma', 'bin', NATIVE_BIN_NAME);
  try {
    return fs.statSync(candidate).isFile() ? candidate : null;
  } catch {
    return null;
  }
}

function parseLastJson(stdout) {
  const text = String(stdout || '').trim();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      try {
        return JSON.parse(lines[i]);
      } catch {
        // continue scanning backwards
      }
    }
    return null;
  }
}

/**
 * Run native `forma-core guard PreToolUse` with JSON payload on stdin.
 * Returns { decision: 'allow' | 'deny', reason?: string } or null on any error.
 */
function invokeNativeGuard(binPath, payload, root) {
  try {
    const r = spawnSync(binPath, ['guard', 'PreToolUse'], {
      input: typeof payload === 'string' ? payload : JSON.stringify(payload || {}),
      encoding: 'utf8',
      cwd: root,
      timeout: NATIVE_GUARD_TIMEOUT_MS,
      windowsHide: true,
    });
    if (r.error || r.status !== 0) return null;
    const parsed = parseLastJson(r.stdout);
    if (
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      (parsed.decision === 'allow' || parsed.decision === 'deny')
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

const protectedCache = new Map();

/** Registry candidates, first existing wins: explicit file, the installed registry, the source copy. */
function protectedFileCandidates(root, opts = {}) {
  if (opts && opts.protectedPathsFile) return [path.resolve(String(opts.protectedPathsFile))];
  const r = rootOf(root);
  return [
    path.join(r, '.forma', 'rules', 'protected-paths.json'),
    path.join(__dirname, '..', '..', '..', 'core', 'rules', 'protected-paths.json'),
    path.join(r, '.forma', 'protocol', 'skills', 'forma', 'core', 'rules', 'protected-paths.json'),
  ];
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * The write-protected set for Run: the built-in names/paths union the registry's
 * `writeProtectedFiles` when a registry file is present. Cached by file + mtime and
 * fail-safe: a missing, unreadable or malformed registry falls back to the built-in set.
 */
function loadWriteProtected(root, opts = {}) {
  const names = new Set(BUILTIN_PROTECTED_NAMES);
  const paths = new Set(BUILTIN_PROTECTED_PATHS);
  for (const file of protectedFileCandidates(root, opts)) {
    let stat;
    try { stat = fs.statSync(file); } catch { continue; }
    if (!stat.isFile()) continue;
    const key = file + '|' + stat.mtimeMs + '|' + stat.size;
    let hit = protectedCache.get(key);
    if (!hit) {
      hit = { names: new Set(), paths: new Set() };
      try {
        const data = JSON.parse(fs.readFileSync(file, 'utf8'));
        for (const entry of (data && Array.isArray(data.writeProtectedFiles) ? data.writeProtectedFiles : [])) {
          if (typeof entry !== 'string') continue;
          const norm = entry.trim().replace(/\\/g, '/').replace(/^\.\//, '');
          if (!norm || norm.length > 200 || norm.includes('..') || /[\s*?^${}()|[\]]/.test(norm)) continue;
          if (norm.includes('/')) hit.paths.add(norm.toLowerCase());
          else hit.names.add(norm.toLowerCase());
        }
      } catch { /* malformed registry: the built-in set stands */ }
      protectedCache.set(key, hit);
    }
    for (const n of hit.names) names.add(n);
    for (const p of hit.paths) paths.add(p);
    break;
  }
  return { names, paths };
}

/** Test hook: drop the cached registry reads. */
function clearProtectedCache() {
  protectedCache.clear();
}

/** A project-relative slash path, or the original path when it lies outside the root. */
function relOf(target, root) {
  let s = String(target == null ? '' : target).trim().replace(/^['"]|['"]$/g, '').replace(/\\/g, '/');
  if (!s) return '';
  const absolute = path.isAbsolute(s) || /^[A-Za-z]:\//.test(s);
  if (absolute) {
    const rel = path.relative(rootOf(root), path.resolve(s)).replace(/\\/g, '/');
    if (!rel.startsWith('..')) return rel.replace(/^\.\//, '');
  }
  return s.replace(/^\.\//, '');
}

/** Is the node name the Run node - `run`, `run-subagent`, `run.subagent` (not `running`). */
function isRun(call) {
  const type = String((call && call.agent_type) || '').toLowerCase().trim();
  if (!type) return false;
  return type === 'run' || /^run[._-]/.test(type);
}

/** Is the agent a Verifier / test-executor node (writes restricted to card work/ or RAM disk). */
function isVerifierAgent(call) {
  const type = String((call && call.agent_type) || '').toLowerCase().trim();
  if (!type) return false;
  return type === 'verifier' || /^verifier[._-]/.test(type)
    || type === 'test-executor' || /^test-executor[._-]/.test(type);
}

/** Allowed write destinations for Verifier / test-executor: card work/ or R:/forma-tmp/. */
function isVerifierAllowedWritePath(target, root) {
  const raw = String(target == null ? '' : target).trim().replace(/^['"]|['"]$/g, '').replace(/\\/g, '/');
  if (!raw) return false;
  const normRaw = path.posix.normalize(raw);
  if (RAM_DISK_TMP_RE.test(normRaw)) return true;
  const rel = path.posix.normalize(relOf(target, root));
  if (RAM_DISK_TMP_RE.test(rel)) return true;
  return CARD_WORK_RE.test(rel);
}

/** The text a tool call puts into a file: Write - the whole content, Edit - the injected string. */
function incomingText(call) {
  const input = (call && call.tool_input) || {};
  if (String((call && call.tool_name) || '') === 'Write') return String(input.content || '');
  return String(input.new_string || '');
}

/**
 * A write-protected path: GOAL.md / AGENTS.md / CLAUDE.md wherever they lie, the
 * protected-paths.json registry (exact installed path, or the file anywhere), and every
 * name/path the registry's writeProtectedFiles adds - frozen for Run until the human
 * confirms (prohibition 8). Reads are never judged here; only Run writes reach this.
 */
function isProtectedName(rel, opts = {}) {
  const p = relOf(rel, opts && opts.root).replace(/\\/g, '/');
  if (!p) return false;
  const lower = p.toLowerCase();
  if (BUILTIN_PROTECTED_PATHS.has(lower)) return true;
  if (PROTECTED_RE.test(p)) return true;
  const base = lower.split('/').pop() || '';
  if (base === 'protected-paths.json') return true;
  const reg = loadWriteProtected(opts && opts.root, opts || {});
  if (reg.paths.has(lower)) return true;
  return reg.names.has(base);
}

/** Alias kept for callers that read better with the path wording. */
function isProtectedPath(rel, opts = {}) {
  return isProtectedName(rel, opts);
}

/** The protected name a shell command writes, or null. Reads and searches do not match. */
function shellProtectedMatch(command, opts = {}) {
  const cmd = String(command || '');
  const m = /(^|[\s"'`\/\\])((?:GOAL|AGENTS|CLAUDE)\.md|protected-paths\.json)\b/i.exec(cmd);
  if (m) return m[2];
  const reg = loadWriteProtected(opts && opts.root, opts || {});
  for (const p of reg.paths) {
    if (cmd.toLowerCase().replace(/\\/g, '/').includes(p)) return p;
  }
  for (const n of reg.names) {
    const mm = new RegExp('(^|[\\s"\'`\\/\\\\])' + escapeRegExp(n) + '\\b', 'i').exec(cmd);
    if (mm) return n;
  }
  return null;
}

/** A path under project/cards/ outside a card-NNN/ folder (the material rule, section 6). */
function isMaterialOutsideCard(rel) {
  const p = relOf(rel);
  if (!CARDS_DIR_RE.test(p)) return false;
  if (CARD_FOLDER_RE.test(p)) return false;
  if (CARDS_README_RE.test(p)) return false;
  return true;
}

/**
 * Strip characters inside single ('...') and double ("...") quotes while keeping the outer quote
 * delimiters ("" or ''). Handles POSIX/JS backslash escapes inside double quotes, PowerShell
 * backtick escapes inside double quotes, and PowerShell doubled '' inside single quotes.
 */
function stripQuotedStrings(cmd) {
  const s = String(cmd || '');
  let out = '';
  let quote = '';
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (!quote) {
      if (ch === '\\' && i + 1 < s.length && (s[i + 1] === '"' || s[i + 1] === '\'' || s[i + 1] === '>' || s[i + 1] === '`')) {
        out += '  ';
        i += 1;
        continue;
      }
      if (ch === '"' || ch === '\'') {
        quote = ch;
        out += ch;
      } else {
        out += ch;
      }
    } else if (quote === '\'') {
      if (ch === '\'') {
        if (i + 1 < s.length && s[i + 1] === '\'') i += 1;
        else { quote = ''; out += ch; }
      }
    } else {
      if ((ch === '\\' || ch === '`') && i + 1 < s.length && (s[i + 1] === '"' || s[i + 1] === ch)) i += 1;
      else if (ch === '"') { quote = ''; out += ch; }
    }
  }
  return out;
}

/** Split a shell command into segments on unquoted &&, ||, ;, |, and newlines. */
function tokenizeShellSegments(command) {
  const s = String(command || '');
  if (!s) return [];
  const segments = [];
  let rawStart = 0;
  let quote = '';
  const pushSeg = (endIdx) => {
    const raw = s.slice(rawStart, endIdx);
    if (raw.trim()) segments.push({ raw, stripped: stripQuotedStrings(raw) });
  };
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    const next = i + 1 < s.length ? s[i + 1] : '';
    if (!quote) {
      if (ch === '\\' && next && (next === '"' || next === '\'' || next === ';' || next === '|' || next === '&' || next === '>')) {
        i += 1;
        continue;
      }
      if (ch === '"' || ch === '\'') quote = ch;
      else if (ch === ';' || ch === '\n') { pushSeg(i); rawStart = i + 1; }
      else if (ch === '\r') { pushSeg(i); if (next === '\n') i += 1; rawStart = i + 1; }
      else if (ch === '&' && next === '&') { pushSeg(i); i += 1; rawStart = i + 1; }
      else if (ch === '|') {
        if (i > 0 && s[i - 1] === '>' && next !== '|') continue;
        pushSeg(i);
        if (next === '|') i += 1;
        rawStart = i + 1;
      }
    } else if (quote === '\'') {
      if (ch === '\'') {
        if (next === '\'') i += 1;
        else quote = '';
      }
    } else {
      if ((ch === '\\' || ch === '`') && next && (next === '"' || next === ch)) i += 1;
      else if (ch === '"') quote = '';
    }
  }
  pushSeg(s.length);
  return segments;
}

/** Tokenize a shell segment into words, preserving quoted payloads without outer quote delimiters. */
function tokenizeWords(seg) {
  const s = String(seg || '');
  const words = [];
  let cur = '';
  let hasTok = false;
  let quote = '';
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    const next = i + 1 < s.length ? s[i + 1] : '';
    if (!quote) {
      if (/\s/.test(ch)) {
        if (hasTok) { words.push(cur); cur = ''; hasTok = false; }
      } else if (ch === '\\' && next) {
        cur += next;
        hasTok = true;
        i += 1;
      } else if (ch === '"' || ch === '\'') {
        quote = ch;
        hasTok = true;
      } else {
        cur += ch;
        hasTok = true;
      }
    } else if (quote === '\'') {
      if (ch === '\'') {
        if (next === '\'') { cur += '\''; i += 1; }
        else quote = '';
      } else {
        cur += ch;
      }
    } else {
      if ((ch === '\\' || ch === '`') && next && (next === '"' || next === ch)) {
        cur += next;
        i += 1;
      } else if (ch === '"') {
        quote = '';
      } else {
        cur += ch;
      }
    }
  }
  if (hasTok) words.push(cur);
  return words;
}

function normalizeCmdName(tok) {
  const base = String(tok || '').split(/[\\/]/).pop() || '';
  return base.replace(/\.(?:exe|cmd|ps1|bat)$/i, '').toLowerCase();
}

function pathBasenameLower(tok) {
  return (String(tok || '').split(/[\\/]/).pop() || '').toLowerCase();
}

function commandIndex(words) {
  let i = 0;
  while (i < words.length) {
    const w = words[i];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w)) { i += 1; continue; }
    const low = w.toLowerCase();
    if (low === 'env' || low === 'npx' || low === 'sudo' || low === '&') { i += 1; continue; }
    if (low === 'timeout') {
      i += 1;
      if (i < words.length && /^\d+(?:\.\d+)?$/.test(words[i])) i += 1;
      continue;
    }
    return i;
  }
  return -1;
}

function hasStrippedRedirection(stripped) {
  const s = String(stripped || '');
  for (let i = 0; i < s.length; i += 1) {
    if (s[i] !== '>') continue;
    // Arrow operators ('=>' and '->') are never file redirections.
    if (i > 0 && (s[i - 1] === '=' || s[i - 1] === '-')) continue;
    // Skip fd duplication/close such as 2>&1, 1>&2, >&2, >&-.
    if (s[i + 1] === '&' && /[0-9-]/.test(s[i + 2] || '')) {
      i += 2;
      continue;
    }
    let j = i + 1;
    if (s[j] === '>') j += 1;
    if (s[j] === '|') j += 1;
    while (j < s.length && (s[j] === ' ' || s[j] === '\t')) j += 1;
    if (j < s.length && !'&;|<>='.includes(s[j])) return true;
  }
  return false;
}

/** Does a shell command redirect stdout/stderr to a file outside quotes (excluding =>, ->, 2>&1)? */
function hasShellRedirection(command) {
  return hasStrippedRedirection(stripQuotedStrings(command));
}

function isShortFlagContaining(arg, letter) {
  return /^-[A-Za-z]+$/.test(arg) && !arg.startsWith('--') && arg.includes(letter);
}

function hasInPlaceFlag(args, valueFlags) {
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--') break;
    if (valueFlags.includes(a)) { i += 1; continue; }
    if (a === '-i' || a.startsWith('-i') || a === '--in-place' || a.startsWith('--in-place=') || isShortFlagContaining(a, 'i')) {
      return true;
    }
  }
  return false;
}

function extractEvalScripts(args, flagSet, shortLetter, prefixRe) {
  const out = [];
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--') break;
    if (flagSet.has(a) || isShortFlagContaining(a, shortLetter)) {
      if (i + 1 < args.length) { out.push(args[i + 1]); i += 1; }
    } else if (prefixRe) {
      const m = prefixRe.exec(a);
      if (m && m[1]) out.push(m[1]);
    }
  }
  return out;
}

function isWriteOpenModeExpr(expr) {
  const t = String(expr || '').trim();
  if (t.length >= 2 && ((t[0] === '\'' && t[t.length - 1] === '\'') || (t[0] === '"' && t[t.length - 1] === '"'))) {
    const mode = t.slice(1, -1);
    return /^[wax]/.test(mode) || mode.includes('+');
  }
  return false;
}

function hasPythonOpenWriteMode(script) {
  const s = String(script || '');
  let from = 0;
  while (from < s.length) {
    const pos = s.indexOf('open(', from);
    if (pos < 0) break;
    if (pos === 0 || !/[A-Za-z0-9_]/.test(s[pos - 1])) {
      let p = pos + 5;
      let depth = 1;
      let quote = '';
      let escaped = false;
      while (p < s.length && depth > 0) {
        const ch = s[p];
        if (quote) {
          if (escaped) escaped = false;
          else if (ch === '\\') escaped = true;
          else if (ch === quote) quote = '';
        } else if (ch === '\'' || ch === '"') {
          quote = ch;
        } else if (ch === '(') {
          depth += 1;
        } else if (ch === ')') {
          depth -= 1;
          if (depth === 0) break;
        }
        p += 1;
      }
      if (depth === 0) {
        const inner = s.slice(pos + 5, p);
        const callArgs = [];
        let cur = '';
        let argDepth = 0;
        let argQuote = '';
        let argEsc = false;
        for (const ch of inner) {
          if (argQuote) {
            cur += ch;
            if (argEsc) argEsc = false;
            else if (ch === '\\') argEsc = true;
            else if (ch === argQuote) argQuote = '';
          } else if (ch === '\'' || ch === '"') {
            argQuote = ch; cur += ch;
          } else if (ch === '(' || ch === '[' || ch === '{') {
            argDepth += 1; cur += ch;
          } else if (ch === ')' || ch === ']' || ch === '}') {
            argDepth = Math.max(0, argDepth - 1); cur += ch;
          } else if (ch === ',' && argDepth === 0) {
            callArgs.push(cur); cur = '';
          } else {
            cur += ch;
          }
        }
        callArgs.push(cur);
        if (callArgs.length >= 2) {
          const second = callArgs[1].trim();
          if (!second.includes('=') && isWriteOpenModeExpr(second)) return true;
        }
        for (const arg of callArgs) {
          const eq = arg.indexOf('=');
          if (eq > 0 && arg.slice(0, eq).trim() === 'mode' && isWriteOpenModeExpr(arg.slice(eq + 1))) return true;
        }
      }
    }
    from = pos + 1;
  }
  return false;
}

function scriptHasWriteMarkers(script) {
  const s = String(script || '');
  return EVAL_WRITE_MARKERS.some((m) => s.includes(m)) || hasPythonOpenWriteMode(s);
}

function isWriteSegment(seg) {
  const raw = typeof seg === 'string' ? seg : String((seg && seg.raw) || '');
  const stripped = typeof seg === 'string' ? stripQuotedStrings(seg) : String((seg && seg.stripped) || '');
  if (hasStrippedRedirection(stripped)) return true;
  const words = tokenizeWords(raw);
  const idx = commandIndex(words);
  if (idx < 0) return false;
  const cmd = normalizeCmdName(words[idx]);
  const args = words.slice(idx + 1);
  if (WRITE_VERBS.has(cmd)) return true;
  if (cmd === 'sed') return hasInPlaceFlag(args, ['-e', '-f', '--expression', '--file']);
  if (cmd === 'perl') {
    if (hasInPlaceFlag(args, ['-e', '-E'])) return true;
    return extractEvalScripts(args, new Set(['-e', '-E']), 'e', null).some(scriptHasWriteMarkers);
  }
  if (cmd === 'node' || cmd === 'nodejs' || cmd === 'bun') {
    return extractEvalScripts(args, new Set(['-e', '--eval']), 'e', /^--eval=(.+)$/).some(scriptHasWriteMarkers);
  }
  if (cmd === 'py' || /^python(?:\d+(?:\.\d+)*)?$/.test(cmd)) {
    return extractEvalScripts(args, new Set(['-c']), 'c', /^-c(.+)$/).some(scriptHasWriteMarkers);
  }
  return false;
}

function isDispatchNodeSegment(words, idx) {
  const bin = normalizeCmdName(words[idx]);
  if (bin === 'dispatch-node.cjs') return true;
  if (bin !== 'node' && bin !== 'nodejs' && bin !== 'bun') return false;
  const args = words.slice(idx + 1);
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--') {
      return i + 1 < args.length && pathBasenameLower(args[i + 1]) === 'dispatch-node.cjs';
    }
    if (a === '-e' || a === '--eval' || a === '-p' || a === '--print' || a.startsWith('--eval=')) {
      return false;
    }
    if (a === '-r' || a === '--require' || a === '--import' || a === '--loader' || a === '--experimental-loader' || a === '--env-file') {
      i += 1;
      continue;
    }
    if (a.startsWith('-')) continue;
    return pathBasenameLower(a) === 'dispatch-node.cjs';
  }
  return false;
}

/**
 * A direct external agent CLI invocation at command position in a shell command, or null.
 * Per segment (split on unquoted &&, ||, ;, |, newline): a `dispatch-node.cjs` segment at script
 * position is the sanctioned path and passes; a read-only probe (`--version`, `--help`, `models`,
 * `auth`, `help`) passes; the execution forms are blocked - `opencode run`, `claude -p`/`--print`,
 * and any substantive `qwen` / `codex` invocation.
 */
function agentCliViolation(command) {
  const cmd = String(command || '');
  if (!cmd.trim()) return null;
  for (const seg of tokenizeShellSegments(cmd)) {
    const words = tokenizeWords(seg.raw);
    const idx = commandIndex(words);
    if (idx < 0) continue;
    if (isDispatchNodeSegment(words, idx)) continue;
    const bin = normalizeCmdName(words[idx]);
    if (bin !== 'opencode' && bin !== 'claude' && bin !== 'qwen' && bin !== 'codex') continue;
    const args = words.slice(idx + 1);
    const rest = args.join(' ');
    const head = args[0] || '';
    const readonly = /^(--version|--help|-h|-v|help|models|auth|login)$/i.test(head);
    const printFlag = args.some((a) => /^(-p|--print|--prompt)(?:=|$)/.test(a));
    let exec = false;
    if (bin === 'opencode') exec = args.includes('run');
    else if (bin === 'claude') exec = printFlag;
    else if (bin === 'qwen') exec = printFlag || rest.trim() !== '';
    else if (bin === 'codex') exec = args.includes('exec') || rest.trim() !== '';
    if (exec && !readonly) return { bin, rest: rest.trim() };
  }
  return null;
}

/** Does the shell command invoke an external agent CLI directly, bypassing the dispatcher? */
function isDirectAgentCli(command) {
  return agentCliViolation(command) != null;
}

/** The deny decision for a direct agent-CLI shell command, or null. */
function directAgentCliDeny(command) {
  const violation = agentCliViolation(command);
  if (!violation) return null;
  return {
    decision: 'deny',
    reason: 'Direct ' + violation.bin + ' invocation bypasses card-move.cjs and dispatch-node.cjs'
      + ': dispatch the task through dispatch-node.cjs --node Run instead (AGENTS.md section 2).'
      + ' Read-only probes (--version, --help, models, auth) stay allowed.',
  };
}

/** Does a shell command write anything? Reads and searches do not. */
function isWriteCommand(command) {
  return tokenizeShellSegments(command).some((seg) => isWriteSegment(seg));
}

/** The decision for one tool call: { decision: 'allow' | 'deny', reason? }. */
function guardRunBoundaries(call, opts = {}) {
  const tool = String((call && call.tool_name) || '');
  const input = (call && call.tool_input) || {};
  const root = opts.root;
  // The dispatcher bypass (section 2) is judged for every node: a direct agent CLI in a shell
  // command never reaches card-move.cjs / dispatch-node.cjs, whoever typed it.
  if (BUILTIN_TOOLS.has(tool)) {
    const direct = directAgentCliDeny(input.command);
    if (direct) return direct;
  }
  const run = isRun(call);
  const verifier = isVerifierAgent(call);
  if (!run && !verifier) return { decision: 'allow' };

  if ((EDIT_TOOLS.has(tool) || BUILTIN_TOOLS.has(tool)) && !(opts && opts.protectedPathsFile)) {
    const resolvedRoot = rootOf(root);
    const skipNativeForNonDoneCard = run && EDIT_TOOLS.has(tool)
      && CARD_DIR_RE.test(relOf(input.file_path || input.path || input.notebook_path, root))
      && !DONE_RE.test(incomingText(call));
    if (!skipNativeForNonDoneCard) {
      const nativeBin = findNativeBinary(resolvedRoot);
      if (nativeBin) {
        const nativeDecision = invokeNativeGuard(nativeBin, { ...call, workspacePaths: [resolvedRoot] }, resolvedRoot);
        if (nativeDecision) return nativeDecision;
      }
    }
  }

  if (verifier) {
    if (EDIT_TOOLS.has(tool)) {
      const target = input.file_path || input.path || input.notebook_path;
      if (!isVerifierAllowedWritePath(target, root)) {
        return {
          decision: 'deny',
          reason: 'Verifier (' + String((call && call.agent_type) || 'verifier') + ') writes only inside project/cards/card-NNN/work/ or R:/forma-tmp/: '
            + (relOf(target, root) || '(no path)') + ' is denied (AGENTS.md section 5, prohibition 1; section 6).',
        };
      }
      return { decision: 'allow' };
    }
    if (BUILTIN_TOOLS.has(tool)) {
      const command = String(input.command || '');
      for (const seg of tokenizeShellSegments(command)) {
        if (/\bcard-move(?:\.cjs)?\b/i.test(seg.stripped) && MOVE_DONE_RE.test(seg.raw)) {
          return {
            decision: 'deny',
            reason: 'Run/Verifier confirms nothing: a card is moved into done/close/accept/core-close by the receiving node, never by the doer (AGENTS.md section 5, prohibition 1).',
          };
        }
        if (!isWriteSegment(seg)) continue;
        const protectedHit = shellProtectedMatch(seg.raw, opts);
        if (protectedHit) {
          return {
            decision: 'deny',
            reason: 'Verifier does not write ' + protectedHit + ' through a shell command: GOAL.md, AGENTS.md, CLAUDE.md and the protected-paths registry stay frozen until the human confirms (AGENTS.md section 5, prohibition 8).',
          };
        }
      }
    }
    return { decision: 'allow' };
  }

  if (EDIT_TOOLS.has(tool)) {
    const rel = relOf(input.file_path || input.path || input.notebook_path, root);
    if (rel && isProtectedName(rel, opts)) {
      return {
        decision: 'deny',
        reason: 'Run does not edit ' + rel + ': a goal and the law stay frozen until the human confirms (AGENTS.md section 5, prohibition 8).',
      };
    }
    if (rel && isMaterialOutsideCard(rel)) {
      return {
        decision: 'deny',
        reason: 'Run writes card material only under project/cards/card-NNN/: ' + rel + ' is outside it (AGENTS.md section 6).',
      };
    }
    if (rel && CARD_DIR_RE.test(rel) && DONE_RE.test(incomingText(call))) {
      return {
        decision: 'deny',
        reason: 'Run confirms nothing: moving ' + rel + ' into done is the receiving node\'s decision, never the doer\'s (AGENTS.md section 5, prohibition 1).',
      };
    }
    return { decision: 'allow' };
  }

  if (BUILTIN_TOOLS.has(tool)) {
    const command = String(input.command || '');
    for (const seg of tokenizeShellSegments(command)) {
      if (/\bcard-move(?:\.cjs)?\b/i.test(seg.stripped) && MOVE_DONE_RE.test(seg.raw)) {
        return {
          decision: 'deny',
          reason: 'Run/Verifier confirms nothing: a card is moved into done/close/accept/core-close by the receiving node, never by the doer (AGENTS.md section 5, prohibition 1).',
        };
      }
      if (!isWriteSegment(seg)) continue;
      const protectedHit = shellProtectedMatch(seg.raw, opts);
      if (protectedHit) {
        return {
          decision: 'deny',
          reason: 'Run does not write ' + protectedHit + ' through a shell command: GOAL.md, AGENTS.md, CLAUDE.md and the protected-paths registry stay frozen until the human confirms (AGENTS.md section 5, prohibition 8).',
        };
      }
      for (const m of seg.raw.matchAll(CARDS_IN_CMD_RE)) {
        if (isMaterialOutsideCard(relOf(m[0], root))) {
          return {
            decision: 'deny',
            reason: 'Run writes card material only under project/cards/card-NNN/: the command names ' + relOf(m[0], root) + ' (AGENTS.md section 6).',
          };
        }
      }
    }
  }

  return { decision: 'allow' };
}

// ---- PreToolUse hook ------------------------------------------------------------------------------

function main() {
  let input = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (d) => { input += d; });
  process.stdin.on('end', () => {
    let call = {};
    try { call = JSON.parse(input || '{}'); } catch { process.exit(0); }
    const result = guardRunBoundaries(call);
    if (result.decision === 'deny') {
      process.stdout.write(JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'PreToolUse',
          permissionDecision: 'deny',
          permissionDecisionReason: result.reason,
        },
      }));
    }
    process.exit(0);
  });
}

module.exports = { isRun, isVerifierAgent, isVerifierAllowedWritePath, isProtectedName, isProtectedPath, isMaterialOutsideCard, stripQuotedStrings, tokenizeShellSegments, hasShellRedirection, isWriteSegment, isWriteCommand, agentCliViolation, isDirectAgentCli, guardRunBoundaries, relOf, loadWriteProtected, shellProtectedMatch, clearProtectedCache, findNativeBinary, invokeNativeGuard };

if (require.main === module) main();
