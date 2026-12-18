#!/usr/bin/env node
'use strict';

/**
 * guard-write-boundaries.cjs - PreToolUse file/shell boundary guard for Antigravity
 * (parity with the Claude adapters guard-run-boundaries.cjs and guard-kit-scope.cjs):
 *  - write law (prohibition 8, registry writeProtectedFiles): writing AGENTS.md, CLAUDE.md,
 *    GOAL.md or protected-paths.json is denied without a sanction (the one-time unlock
 *    marker of the code phrase, consumed by this hook's main on the allowed write);
 *  - Run boundaries (prohibitions 1, 7 and section 6): Run never writes cards directly
 *    (only new-card.cjs / card-move.cjs), never moves a card into done, writes card
 *    material only under project/cards/card-NNN/, and reads task-clean.md instead of
 *    .devtool/features/card-NNN-*.md when task-clean.md exists;
 *  - Verifier boundaries: verifier / test-executor never writes files outside
 *    project/cards/card-NNN/work/ or temp RAM disk (R:/forma-tmp/);
 *  - Kit scope (prohibition 12): Kit never edits product code under project/ outside the
 *    bookkeeping trees (config, cards, goals, experience, extensions, docs, reference, brief);
 *  - PreToolUse credential scan (prohibition 15): blocks secret VALUES in incoming write
 *    text before disk write (except .env, .env.example, project/VARS/credentials.md) without
 *    printing the secret value;
 *  - direct external agent CLI (opencode run, claude -p, qwen, codex) in run_command is
 *    denied for every node: dispatch goes through dispatch-node.cjs; read-only probes pass.
 *
 * Input (Antigravity PreToolUse JSON): { agent_type, workspacePaths?, toolCall: { name, args } }.
 * File tools: write_file, edit_file, replace_file_content, multi_replace_file_content,
 * write_to_file. Read tools: read_file, view_file. Shell tool: run_command (args CommandLine
 * or command). The Claude payload shape ({ tool_name, tool_input }) is accepted too.
 * Output: { decision, reason? } on stdout.
 * Fail-open on unreadable input (allow), like the Claude boundary guards.
 *
 * Module: require('./guard-write-boundaries.cjs') ->
 *   { guardWriteBoundaries, isRunAgent, isKitAgent, isVerifierAgent, isWriteLawPath,
 *     writeLawTarget, isMaterialOutsideCard, isProductPath, isVerifierAllowedWritePath,
 *     isCredentialAllowedTarget, scanIncomingCredentials, stripQuotedStrings,
 *     tokenizeShellSegments, hasShellRedirection, isWriteCommand, agentCliViolation,
 *     isDirectAgentCli, extractTargetPath, extractCommand, extractWriteContent, relOf }
 * Part of the core: carries no project traces (prohibition 16). ASCII only (prohibition 19).
 */

const fs = require('node:fs');
const path = require('node:path');

const FILE_TOOLS = new Set(['write_file', 'edit_file', 'replace_file_content', 'multi_replace_file_content', 'write_to_file']);
const READ_TOOLS = new Set(['read_file', 'view_file']);
const SHELL_TOOLS = new Set(['run_command', 'bash', 'powershell']);
const BOOKKEEPING = new Set(['config', 'cards', 'goals', 'experience', 'extensions', 'docs', 'reference', 'brief']);
const CARD_DIR_RE = /(^|\/)\.devtool\/features(\/|$)/;
const CARD_FILE_RE = /(?:^|\/)\.devtool\/features\/(card-\d+)-[^/]*\.md$/i;
const CARDS_DIR_RE = /(^|\/)project\/cards(\/|$)/;
const CARD_FOLDER_RE = /(^|\/)project\/cards\/card-\d+(\/|$)/;
const CARD_WORK_RE = /^project\/cards\/card-\d+\/work\/.+$/i;
const RAM_DISK_TMP_RE = /^r:\/forma-tmp\/.+$/i;
const CARDS_README_RE = /(^|\/)project\/cards\/README\.md$/i;
const WRITE_LAW_RE = /(^|\/)(AGENTS|CLAUDE|GOAL)\.md$/i;
const PROTECTED_PATHS_RE = /(^|\/)protected-paths\.json$/i;
const DONE_RE = /status:\s*["']?done["']?/i;
const MOVE_DONE_RE = /(?:^|\s)--to[=\s]+["']?(?:done|close|accept|core-close)(?=$|[\s"'`;&|])/i;
const WRITE_RE = /\b(?:rm|rmdir|unlink|mv|move|cp|install|touch|truncate|tee|sed\s+-i|perl\s+-i|del|erase|rd|ri|mi|remove-item|move-item|copy-item|set-content|add-content|clear-content|out-file|new-item|rename-item)\b/i;
const FD_DUP_RE = /(?:[0-9*])?>&[0-9-]/g;
const STRIPPED_REDIRECT_RE = /(?:^|[^>=-])(?:[0-9*])?>>?\|?[ \t]*[^\s&;|<>=]/;
const CARDS_IN_CMD_RE = /project[\\/]cards[^\s"'`;|&<>()]*/gi;
const PRODUCT_IN_CMD_RE = /project\/[^\s"'`;|&<>()]+/gi;
const CARD_DIR_IN_CMD_RE = /\.devtool[\\/]features[^\s"'`;|&<>()]*/gi;
const WRITE_LAW_IN_CMD_RE = /(?:(^|[\s"'`\/\\>|&])(AGENTS|CLAUDE|GOAL)\.md\b|protected-paths\.json\b)/i;

const PATH_KEYS = ['targetfile', 'absolutepath', 'filepath', 'file_path', 'targetpath', 'path', 'filename', 'file', 'fileuri', 'uri'];
const COMMAND_KEYS = ['commandline', 'command_line', 'command', 'cmd'];
const WRITE_CONTENT_KEYS = new Set(['content', 'codecontent', 'replacement', 'replacementcontent', 'new_string', 'newstring', 'text', 'body']);
const EDIT_REPLACEMENT_KEYS = new Set(['replacement', 'replacementcontent', 'new_string', 'newstring', 'content']);

/** The payload fields of one call, whatever shape the host sent. */
function normalizeCall(call) {
  const c = call && typeof call === 'object' ? call : {};
  const toolCall = c.toolCall && typeof c.toolCall === 'object' ? c.toolCall : {};
  const args = toolCall.args && typeof toolCall.args === 'object' ? toolCall.args
    : (c.tool_input && typeof c.tool_input === 'object' ? c.tool_input
      : (c.toolInput && typeof c.toolInput === 'object' ? c.toolInput
        : (c.args && typeof c.args === 'object' ? c.args : {})));
  const toolName = String(toolCall.name || c.tool_name || c.toolName || c.name || '');
  return { toolName, args, raw: c };
}

function argByKeys(args, keys) {
  const byLower = new Map();
  for (const [k, v] of Object.entries(args || {})) byLower.set(k.toLowerCase(), v);
  for (const k of keys) {
    const v = byLower.get(k);
    if (typeof v === 'string' && v.trim()) return v;
  }
  return '';
}

/** The agent (node) name of a call or a bare name: `run`, `run-script`, `kit`, ... */
function agentTypeOf(call) {
  if (typeof call === 'string') return call;
  const c = call && typeof call === 'object' ? call : {};
  const { args } = normalizeCall(c);
  const direct = c.agent_type || c.agentType || c.TypeName || c.typeName || '';
  if (direct) return String(direct);
  return String(args.TypeName || args.typeName || args.Role || args.role || args.Agent || args.agent || '');
}

/** Is the agent the Run node - `run`, `run-script`, `run.subagent` (not `running`). */
function isRunAgent(call) {
  const type = String(agentTypeOf(call) || '').toLowerCase().trim();
  if (!type) return false;
  return type === 'run' || /^run[._-]/.test(type);
}

/** Is the agent the Kit node - `kit`, `kit-subagent` (not `toolkit`). */
function isKitAgent(call) {
  const type = String(agentTypeOf(call) || '').toLowerCase().trim();
  if (!type) return false;
  return type === 'kit' || /^kit[._-]/.test(type);
}

/** Is the agent a Verifier / test-executor node (writes restricted to card work/ or RAM disk). */
function isVerifierAgent(call) {
  const type = String(agentTypeOf(call) || '').toLowerCase().trim();
  if (!type) return false;
  return type === 'verifier' || /^verifier[._-]/.test(type)
    || type === 'test-executor' || /^test-executor[._-]/.test(type);
}

function rootOf(root, call) {
  if (root) return path.resolve(root);
  const c = call && typeof call === 'object' ? call : {};
  if (Array.isArray(c.workspacePaths) && c.workspacePaths[0]) return path.resolve(String(c.workspacePaths[0]));
  return path.resolve(process.cwd());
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

/** The file a file-tool call writes, from every known Antigravity/Claude arg spelling. */
function extractTargetPath(call) {
  const { args } = normalizeCall(call);
  return argByKeys(args, PATH_KEYS);
}

/** The shell command of a run_command call. */
function extractCommand(call) {
  const { args } = normalizeCall(call);
  return argByKeys(args, COMMAND_KEYS);
}

/** The text a file-tool call puts into a file (every string arg, path and command included). */
function incomingText(call) {
  const { args } = normalizeCall(call);
  return Object.values(args).filter((v) => typeof v === 'string').join('\n');
}

/** Only the incoming replacement/content text of a file-tool call (excludes old Target/OldString). */
function extractWriteContent(call) {
  const { args } = normalizeCall(call);
  const parts = [];
  for (const [k, v] of Object.entries(args || {})) {
    const lk = k.toLowerCase();
    if (typeof v === 'string' && WRITE_CONTENT_KEYS.has(lk)) {
      parts.push(v);
    } else if ((lk === 'edits' || lk === 'replacementchunks') && Array.isArray(v)) {
      for (const item of v) {
        if (!item || typeof item !== 'object') continue;
        for (const [ik, iv] of Object.entries(item)) {
          if (typeof iv === 'string' && EDIT_REPLACEMENT_KEYS.has(ik.toLowerCase())) {
            parts.push(iv);
          }
        }
      }
    }
  }
  return parts.join('\n');
}

/** Allowed credential destinations (prohibition 15) plus .env.example template. */
function isCredentialAllowedTarget(rel) {
  const p = String(rel || '').replace(/\\/g, '/').replace(/^\.\//, '').toLowerCase();
  if (!p) return false;
  return p === '.env' || p === '.env.example' || p === 'vars/credentials.md' || p === 'project/vars/credentials.md';
}

function loadCredentialsScanner(root) {
  const candidates = [
    path.join(rootOf(root), '.forma', 'board', 'checks', 'credentials-zone.cjs'),
    path.resolve(__dirname, '../../.forma/board/checks/credentials-zone.cjs'),
    path.resolve(__dirname, '../../../core/board/checks/credentials-zone.cjs'),
    path.resolve(__dirname, '../../core/board/checks/credentials-zone.cjs'),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        const mod = require(candidate);
        if (mod && typeof mod.scanText === 'function') return mod.scanText;
      }
    } catch { /* try next candidate */ }
  }
  return null;
}

/** Scan incoming write text with credentials-zone.cjs; returns findings array (values masked). */
function scanIncomingCredentials(call, opts = {}) {
  const root = rootOf(opts.root, call);
  const rel = relOf(extractTargetPath(call), root);
  if (isCredentialAllowedTarget(rel)) return [];
  const text = extractWriteContent(call);
  if (!text) return [];
  const scanText = typeof opts.scanText === 'function' ? opts.scanText : loadCredentialsScanner(root);
  if (!scanText) return [];
  try {
    const findings = scanText(text);
    return Array.isArray(findings) ? findings : [];
  } catch {
    return [];
  }
}

/** AGENTS.md, CLAUDE.md, GOAL.md or protected-paths.json, wherever they lie (write law). */
function isWriteLawPath(target, root) {
  const rel = relOf(target, root);
  return WRITE_LAW_RE.test(rel) || PROTECTED_PATHS_RE.test(rel);
}

/** A path under project/cards/ outside a card-NNN/ folder (the material rule, section 6). */
function isMaterialOutsideCard(rel) {
  const p = relOf(rel);
  if (!CARDS_DIR_RE.test(p)) return false;
  if (CARD_FOLDER_RE.test(p)) return false;
  if (CARDS_README_RE.test(p)) return false;
  return true;
}

/** A product path: under `project/`, not in a bookkeeping subtree. */
function isProductPath(target, root) {
  const rel = relOf(target, root);
  const m = /^project(?:\/(.*))?$/i.exec(rel);
  if (!m) return false;
  const sub = String(m[1] || '').split('/')[0].toLowerCase();
  if (!sub) return true;
  return !BOOKKEEPING.has(sub);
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

/**
 * Strip characters inside single ('...') and double ("...") quotes while keeping the outer quote
 * delimiters ("" or ''). Handles POSIX/JS backslash escapes inside double quotes, PowerShell
 * backtick escapes inside double quotes, and PowerShell doubled '' inside single quotes.
 * Does not treat backslashes inside single quotes as escapes so Windows paths like 'D:\dir\' close.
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
        if (i + 1 < s.length && s[i + 1] === '\'') {
          i += 1;
        } else {
          quote = '';
          out += ch;
        }
      }
    } else {
      if ((ch === '\\' || ch === '`') && i + 1 < s.length && (s[i + 1] === '"' || s[i + 1] === ch)) {
        i += 1;
      } else if (ch === '"') {
        quote = '';
        out += ch;
      }
    }
  }
  return out;
}

/**
 * Split a shell command into segments on unquoted &&, ||, ;, |, and newlines.
 * Returns [{ raw, stripped }] preserving raw segment text for target path checks and
 * quote-stripped text for syntax checks (redirection, write verbs, command position).
 */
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
      if (ch === '"' || ch === '\'') {
        quote = ch;
      } else if (ch === ';' || ch === '\n') {
        pushSeg(i);
        rawStart = i + 1;
      } else if (ch === '\r') {
        pushSeg(i);
        if (next === '\n') i += 1;
        rawStart = i + 1;
      } else if (ch === '&' && next === '&') {
        pushSeg(i);
        i += 1;
        rawStart = i + 1;
      } else if (ch === '|') {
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
      if ((ch === '\\' || ch === '`') && next && (next === '"' || next === ch)) {
        i += 1;
      } else if (ch === '"') {
        quote = '';
      }
    }
  }
  pushSeg(s.length);
  return segments;
}

const EVAL_WRITE_MARKERS = [
  'writeFile',
  'appendFile',
  'createWriteStream',
  'rmSync',
  'rmdir',
  'unlink',
  'rename',
  'copyFile',
  'mkdir',
  'chmod',
  'truncate',
  'promises.write',
  'promises.rm',
  'write_text',
  'write_bytes',
  'shutil.',
  'os.remove',
  'os.unlink',
  'os.rename',
];

const WRITE_VERBS = new Set([
  'rm', 'rmdir', 'unlink', 'mv', 'move', 'cp', 'install', 'del', 'erase', 'rd', 'ri', 'mi',
  'remove-item', 'move-item', 'copy-item', 'set-content', 'add-content', 'clear-content',
  'out-file', 'new-item', 'rename-item', 'touch', 'truncate', 'tee',
]);

function isUnquotedEscapable(ch) {
  return ch === '"' || ch === '\'' || ch === '>' || ch === '`' || ch === ';' || ch === '|' || ch === '&';
}

function isDqEscape(ch, next, inBacktick) {
  if (ch === '\\') return next === '"' || next === '\\' || next === '`';
  if (ch === '`' && !inBacktick) return next === '"' || next === '`';
  return false;
}

function tokenizeWords(seg) {
  const s = String(seg || '');
  const words = [];
  let cur = '';
  let inWord = false;
  let quote = '';
  let inBacktick = false;

  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    const next = i + 1 < s.length ? s[i + 1] : '';
    if (!quote) {
      if (/\s/.test(ch) || ch === '(' || ch === ')' || ch === '{' || ch === '}') {
        if (inWord) {
          words.push(cur);
          cur = '';
          inWord = false;
        }
      } else if ((ch === '\\' || ch === '`') && next && isUnquotedEscapable(next)) {
        inWord = true;
        cur += next;
        i += 1;
      } else if (ch === '"' || ch === '\'') {
        inWord = true;
        quote = ch;
        inBacktick = false;
      } else {
        inWord = true;
        cur += ch;
      }
    } else if (quote === '\'') {
      if (ch === '\'') {
        if (next === '\'') {
          cur += '\'';
          i += 1;
        } else {
          quote = '';
        }
      } else {
        cur += ch;
      }
    } else {
      if (isDqEscape(ch, next, inBacktick)) {
        cur += next;
        i += 1;
      } else if (ch === '`') {
        inBacktick = !inBacktick;
        cur += ch;
      } else if (ch === '"') {
        quote = '';
        inBacktick = false;
      } else {
        cur += ch;
      }
    }
  }
  if (inWord) words.push(cur);
  return words;
}

function isEnvAssignment(word) {
  const eqIdx = word.indexOf('=');
  if (eqIdx <= 0) return false;
  const name = word.slice(0, eqIdx);
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(name);
}

function isTimeoutValue(word) {
  if (!word) return false;
  const trimmed = word.replace(/[smhd]+$/, '');
  return /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(trimmed);
}

function commandIndex(words) {
  let idx = 0;
  while (idx < words.length) {
    const w = words[idx];
    const lower = w.toLowerCase();
    if (isEnvAssignment(w) || ['sudo', 'env', 'command', 'exec', 'nohup', 'npx', 'call', '&'].includes(lower)) {
      idx += 1;
      continue;
    }
    if (lower === 'timeout') {
      idx += 1;
      while (idx < words.length && words[idx].startsWith('-')) idx += 1;
      if (idx < words.length && isTimeoutValue(words[idx])) idx += 1;
      continue;
    }
    return idx;
  }
  return -1;
}

function normalizeCommandName(rawCmd) {
  const base = String(rawCmd || '').split(/[\\/]/).pop() || '';
  return base.toLowerCase().replace(/\.(?:exe|cmd|ps1|bat)$/, '');
}

function pathBasenameLower(tok) {
  return String(tok || '').trim().replace(/^['"]|['"]$/g, '').split(/[\\/]/).pop().toLowerCase();
}

function isShortFlagContaining(tok, needle) {
  if (!tok.startsWith('-')) return false;
  const rest = tok.slice(1);
  if (!rest || rest.startsWith('-')) return false;
  return /^[A-Za-z]+$/.test(rest) && rest.includes(needle);
}

function hasInplaceFlag(args, skipAfter) {
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--') break;
    if (skipAfter.includes(a)) {
      i += 1;
      continue;
    }
    if (a === '-i' || a.startsWith('-i') || a === '--in-place' || a.startsWith('--in-place=') || isShortFlagContaining(a, 'i')) {
      return true;
    }
  }
  return false;
}

function extractNodeEvalScripts(args) {
  const out = [];
  for (let i = 0; i < args.length; i += 1) {
    const s = args[i];
    if (s === '--') break;
    if (s === '-e' || s === '--eval' || isShortFlagContaining(s, 'e')) {
      if (i + 1 < args.length) {
        out.push(args[i + 1]);
        i += 1;
      }
    } else if (s.startsWith('--eval=')) {
      out.push(s.slice('--eval='.length));
    }
  }
  return out;
}

function extractPythonEvalScripts(args) {
  const out = [];
  for (let i = 0; i < args.length; i += 1) {
    const s = args[i];
    if (s === '--') break;
    if (s === '-c') {
      if (i + 1 < args.length) {
        out.push(args[i + 1]);
        i += 1;
      }
    } else if (s.startsWith('-c') && s.length > 2) {
      out.push(s.slice(2));
    }
  }
  return out;
}

function splitTopLevelCallArgs(inner) {
  const args = [];
  let cur = '';
  let depth = 0;
  let quote = '';
  let escaped = false;
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (quote) {
      cur += ch;
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = '';
      continue;
    }
    if (ch === '\'' || ch === '"') {
      quote = ch;
      cur += ch;
    } else if (ch === '(' || ch === '[' || ch === '{') {
      depth += 1;
      cur += ch;
    } else if (ch === ')' || ch === ']' || ch === '}') {
      if (depth > 0) depth -= 1;
      cur += ch;
    } else if (ch === ',' && depth === 0) {
      args.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  args.push(cur);
  return args;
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
    const beforeOk = pos === 0 || !/[A-Za-z0-9_]/.test(s[pos - 1]);
    if (beforeOk) {
      const argsStart = pos + 'open('.length;
      let depth = 1;
      let quote = '';
      let escaped = false;
      let p = argsStart;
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
        const inner = s.slice(argsStart, p);
        const callArgs = splitTopLevelCallArgs(inner);
        if (callArgs.length > 1) {
          const second = callArgs[1].trim();
          if (!second.includes('=') && isWriteOpenModeExpr(second)) return true;
        }
        for (const arg of callArgs) {
          const eq = arg.indexOf('=');
          if (eq >= 0 && arg.slice(0, eq).trim() === 'mode' && isWriteOpenModeExpr(arg.slice(eq + 1))) {
            return true;
          }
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

function isPythonCmd(cmd) {
  if (cmd === 'python' || cmd === 'py') return true;
  if (!cmd.startsWith('python')) return false;
  const rest = cmd.slice('python'.length);
  return rest.length > 0 && /^[0-9.]+$/.test(rest);
}

function isWriteVerbAtCmdPos(words) {
  const idx = commandIndex(words);
  if (idx < 0) return false;
  const cmd = normalizeCommandName(words[idx]);
  const args = words.slice(idx + 1);
  if (WRITE_VERBS.has(cmd)) return true;
  if (cmd === 'sed') return hasInplaceFlag(args, ['-e', '-f', '--expression', '--file']);
  if (cmd === 'perl') return hasInplaceFlag(args, ['-e', '-E']);
  if (cmd === 'node' || cmd === 'nodejs') {
    return extractNodeEvalScripts(args).some((s) => scriptHasWriteMarkers(s));
  }
  if (isPythonCmd(cmd)) {
    return extractPythonEvalScripts(args).some((s) => scriptHasWriteMarkers(s));
  }
  return false;
}

function hasStrippedRedirection(stripped) {
  const cleaned = String(stripped || '').replace(FD_DUP_RE, ' ');
  return STRIPPED_REDIRECT_RE.test(cleaned);
}

/** Does a shell command redirect stdout/stderr to a file outside quotes (ignoring 2>&1)? */
function hasShellRedirection(command) {
  return hasStrippedRedirection(stripQuotedStrings(command));
}

function isWriteSegment(seg) {
  const raw = typeof seg === 'string' ? seg : String(seg && seg.raw || '');
  const stripped = typeof seg === 'string' ? stripQuotedStrings(seg) : String(seg && seg.stripped || '');
  if (hasStrippedRedirection(stripped)) return true;
  if (WRITE_RE.test(stripped)) return true;
  return isWriteVerbAtCmdPos(tokenizeWords(raw));
}

/** Does a shell command write anything? Reads and searches do not. */
function isWriteCommand(command) {
  return tokenizeShellSegments(command).some((seg) => isWriteSegment(seg));
}

function isDispatchNodeSegment(words, cmdIdx) {
  const bin = normalizeCommandName(words[cmdIdx]);
  if (bin === 'dispatch-node.cjs') return true;
  if (!['node', 'nodejs', 'bun'].includes(bin)) return false;
  const args = words.slice(cmdIdx + 1);
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--') {
      return i + 1 < args.length && pathBasenameLower(args[i + 1]) === 'dispatch-node.cjs';
    }
    if (a === '-e' || a === '--eval' || a === '-p' || a === '--print' || a.startsWith('--eval=')) {
      return false;
    }
    if (['-r', '--require', '--import', '--loader', '--experimental-loader', '--env-file'].includes(a)) {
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
 * Per segment (split on unquoted &&, ||, ;, |, newline): a `dispatch-node.cjs` segment at
 * executable script position is the sanctioned path and passes; a read-only probe
 * (`--version`, `--help`, `models`, `auth`, `help`) passes; the execution forms are blocked -
 * `opencode run`, `claude -p`/`--print`, and any substantive `qwen` / `codex` invocation.
 * A binary named inside an argument (a grep pattern, a path) is not at command position
 * and passes. (Parity with guard.rs and guard-run-boundaries.cjs.)
 */
function agentCliViolation(command) {
  const cmd = String(command || '');
  if (!cmd.trim()) return null;
  for (const { raw: seg } of tokenizeShellSegments(cmd)) {
    const words = tokenizeWords(seg);
    const idx = commandIndex(words);
    if (idx < 0) continue;
    if (isDispatchNodeSegment(words, idx)) continue;
    const bin = normalizeCommandName(words[idx]);
    if (!['opencode', 'claude', 'qwen', 'codex'].includes(bin)) continue;
    const restWords = words.slice(idx + 1);
    const rest = restWords.join(' ');
    const head = restWords[0] || '';
    const readonly = /^(--version|--help|-h|-v|help|models|auth|login)$/i.test(head);
    const printFlag = restWords.some((t) => (
      t === '-p' || t === '--print' || t === '--prompt'
      || t.startsWith('--print=') || t.startsWith('--prompt=') || t.startsWith('-p=')
    ));
    let exec = false;
    if (bin === 'opencode') exec = restWords.some((w) => w.toLowerCase() === 'run');
    else if (bin === 'claude') exec = printFlag;
    else if (bin === 'qwen') exec = printFlag || rest.trim() !== '';
    else if (bin === 'codex') exec = restWords.some((w) => w.toLowerCase() === 'exec') || rest.trim() !== '';
    if (exec && !readonly) return { bin, rest: rest.trim() };
  }
  return null;
}

/** Does the shell command invoke an external agent CLI directly, bypassing the dispatcher? */
function isDirectAgentCli(command) {
  return agentCliViolation(command) != null;
}

/** A sanctioned write: an explicit flag on the call or in opts (the hook's main also reads the unlock marker). */
function isSanctioned(call, opts) {
  if (opts && opts.sanctioned === true) return true;
  const c = call && typeof call === 'object' ? call : {};
  const { args } = normalizeCall(c);
  return c.sanction === true || c.sanctioned === true || args.sanction === true || args.sanctioned === true;
}

/**
 * The write-law target of a call (project-relative), or null: a file-tool write of a protected
 * name, or a writing shell command naming one. Reads pass (null).
 */
function writeLawTarget(call, opts = {}) {
  const { toolName } = normalizeCall(call);
  const tool = toolName.toLowerCase();
  const root = opts.root;
  if (FILE_TOOLS.has(tool)) {
    const rel = relOf(extractTargetPath(call), root);
    return rel && isWriteLawPath(rel, root) ? rel : null;
  }
  if (SHELL_TOOLS.has(tool)) {
    const command = extractCommand(call);
    for (const seg of tokenizeShellSegments(command)) {
      if (isWriteSegment(seg) && WRITE_LAW_IN_CMD_RE.test(seg.raw)) {
        const m = /(?:(^|[\s"'`\/\\>|&])((?:AGENTS|CLAUDE|GOAL)\.md|protected-paths\.json)\b)/i.exec(seg.raw);
        const named = seg.raw.match(/[\w./\\-]*(?:AGENTS|CLAUDE|GOAL)\.md|[\w./\\-]*protected-paths\.json/i);
        return relOf((m && m[2]) || (named && named[0]) || 'protected file', root);
      }
    }
  }
  return null;
}

function writeLawDeny(rel) {
  return {
    decision: 'deny',
    reason: 'Writing ' + rel + ' is frozen until the human confirms (AGENTS.md section 5, prohibition 8;'
      + ' registry writeProtectedFiles in protected-paths.json). Denied without a sanction: the one-time'
      + ' unlock by the code phrase ("Disable sensory", AGENTS.md section 2) allows exactly one such write.',
  };
}

/** The decision for one Antigravity (or Claude-shaped) tool call: { decision: 'allow' | 'deny', reason? }. */
function guardWriteBoundaries(call, opts = {}) {
  const { toolName } = normalizeCall(call);
  const tool = toolName.toLowerCase();
  const root = opts.root;
  const run = isRunAgent(call);
  const kit = isKitAgent(call);
  const verifier = isVerifierAgent(call);

  if (SHELL_TOOLS.has(tool)) {
    const command = extractCommand(call);
    if (!command) return { decision: 'allow' };
    const violation = agentCliViolation(command);
    if (violation) {
      return {
        decision: 'deny',
        reason: 'Direct ' + violation.bin + ' invocation bypasses card-move.cjs and dispatch-node.cjs'
          + ': dispatch the task through dispatch-node.cjs --node Run instead (AGENTS.md section 2).'
          + ' Read-only probes (--version, --help, models, auth) stay allowed.',
      };
    }
    const segments = tokenizeShellSegments(command);
    if (run || verifier) {
      for (const seg of segments) {
        if (/\bcard-move(?:\.cjs)?\b/.test(seg.stripped) && MOVE_DONE_RE.test(seg.raw)) {
          return {
            decision: 'deny',
            reason: 'Run/Verifier confirms nothing: a card is moved into done/close/accept/core-close by the receiving node, never by the doer (AGENTS.md section 5, prohibition 1).',
          };
        }
      }
    }
    const lawHit = writeLawTarget(call, opts);
    if (lawHit && !isSanctioned(call, opts)) return writeLawDeny(lawHit);
    for (const seg of segments) {
      if (!isWriteSegment(seg)) continue;
      if (run && !/\b(?:new-card|card-move)(?:\.cjs)?\b/.test(seg.stripped)) {
        for (const m of seg.raw.matchAll(CARD_DIR_IN_CMD_RE)) {
          return {
            decision: 'deny',
            reason: 'Run does not write cards directly: ' + relOf(m[0], root) + ' goes through new-card.cjs / card-move.cjs (AGENTS.md section 6).',
          };
        }
      }
      if (run) {
        for (const m of seg.raw.matchAll(CARDS_IN_CMD_RE)) {
          if (isMaterialOutsideCard(relOf(m[0], root))) {
            return {
              decision: 'deny',
              reason: 'Run writes card material only under project/cards/card-NNN/: the command names ' + relOf(m[0], root) + ' (AGENTS.md section 6).',
            };
          }
        }
      }
      if (kit) {
        for (const m of seg.raw.matchAll(PRODUCT_IN_CMD_RE)) {
          if (isProductPath(m[0], root)) {
            return {
              decision: 'deny',
              reason: 'Kit does not edit product code: ' + relOf(m[0], root) + ' is outside the kit scope (AGENTS.md section 2, prohibition 12).',
            };
          }
        }
      }
    }
    return { decision: 'allow' };
  }

  if (READ_TOOLS.has(tool)) {
    if (run) {
      const rel = path.posix.normalize(relOf(extractTargetPath(call), root));
      const cardMatch = CARD_FILE_RE.exec(rel);
      if (cardMatch) {
        const cardId = cardMatch[1].toLowerCase();
        const taskCleanRel = 'project/cards/' + cardId + '/work/task-clean.md';
        const taskCleanAbs = path.join(rootOf(root, call), 'project', 'cards', cardId, 'work', 'task-clean.md');
        if (fs.existsSync(taskCleanAbs)) {
          return {
            decision: 'deny',
            reason: 'Run gets a clean card without past failure history (AGENTS.md section 5, prohibition 7): '
              + taskCleanRel + ' exists for ' + cardId + '. Read ' + taskCleanRel
              + ' instead of ' + rel + '.',
          };
        }
      }
    }
    return { decision: 'allow' };
  }

  if (!FILE_TOOLS.has(tool)) return { decision: 'allow' };

  const target = extractTargetPath(call);
  const rel = relOf(target, root);
  if (rel && isWriteLawPath(rel, root) && !isSanctioned(call, opts)) return writeLawDeny(rel);
  if (verifier && !isVerifierAllowedWritePath(target, root)) {
    return {
      decision: 'deny',
      reason: 'Verifier (' + agentTypeOf(call) + ') writes only inside project/cards/card-NNN/work/ or R:/forma-tmp/: '
        + (rel || '(no path)') + ' is denied (AGENTS.md section 5, prohibition 1; section 6).',
    };
  }
  if (run && rel && isMaterialOutsideCard(rel)) {
    return {
      decision: 'deny',
      reason: 'Run writes card material only under project/cards/card-NNN/: ' + rel + ' is outside it (AGENTS.md section 6).',
    };
  }
  if (run && rel && CARD_DIR_RE.test(rel)) {
    if (DONE_RE.test(incomingText(call))) {
      return {
        decision: 'deny',
        reason: 'Run confirms nothing: moving ' + rel + ' into done is the receiving node\'s decision, never the doer\'s (AGENTS.md section 5, prohibition 1).',
      };
    }
    return {
      decision: 'deny',
      reason: 'Run does not write cards directly: ' + rel + ' goes through new-card.cjs / card-move.cjs, never a direct file write (AGENTS.md section 6).',
    };
  }
  if (kit && rel && isProductPath(rel, root)) {
    return {
      decision: 'deny',
      reason: 'Kit does not edit product code: ' + rel + ' is outside the kit scope (AGENTS.md section 2, prohibition 12).',
    };
  }
  const secretFindings = scanIncomingCredentials(call, opts);
  if (secretFindings.length > 0) {
    return {
      decision: 'deny',
      reason: 'Blocked write to ' + (rel || 'file') + ' (AGENTS.md section 5, prohibition 15):'
        + ' detected ' + secretFindings.length + ' credential value(s) outside allowed places'
        + ' (.env, .env.example, project/VARS/credentials.md). Secret values are not printed;'
        + ' use references by name ([[name]] or VARIABLE_NAME) instead.',
    };
  }
  return { decision: 'allow' };
}

// ---- the one-time unlock marker (the code phrase sanction, AGENTS.md section 2) -------------------

function unlockMarkerPaths(root) {
  const r = rootOf(root);
  return [
    path.join(r, '.forma', '.delete-unlock'),
    path.join(r, '.agents', '.state', '.delete-unlock'),
    path.join(r, '.claude', 'hooks', '.delete-unlock'),
    path.join(r, '.zcode', '.state', '.delete-unlock'),
  ];
}

function unlockActive(root) {
  return unlockMarkerPaths(root).some((p) => fs.existsSync(p));
}

function consumeUnlock(root) {
  let consumed = false;
  for (const p of unlockMarkerPaths(root)) {
    if (fs.existsSync(p)) {
      try { fs.unlinkSync(p); consumed = true; } catch { /* a raced marker stays a marker */ }
    }
  }
  return consumed;
}

// ---- PreToolUse hook ------------------------------------------------------------------------------

function main() {
  let input = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (d) => { input += d; });
  process.stdin.on('end', () => {
    let decision = { decision: 'allow' };
    try {
      const payload = JSON.parse(input || '{}');
      const root = rootOf(null, payload);
      const byMarker = unlockActive(root);
      const byField = payload.sanction === true || payload.sanctioned === true;
      decision = guardWriteBoundaries(payload, { root, sanctioned: byField || byMarker });
      // The marker sanctions exactly one protected write: allow it, then consume the marker.
      if (decision.decision === 'allow' && byMarker && !byField && writeLawTarget(payload, { root })) {
        consumeUnlock(root);
      }
    } catch (err) {
      process.stderr.write('[guard-write-boundaries error] ' + err.message + '\n');
      decision = { decision: 'allow' };
    }
    process.stdout.write(JSON.stringify(decision) + '\n');
  });
}

module.exports = {
  guardWriteBoundaries,
  isRunAgent,
  isKitAgent,
  isVerifierAgent,
  isWriteLawPath,
  writeLawTarget,
  isMaterialOutsideCard,
  isProductPath,
  isVerifierAllowedWritePath,
  isCredentialAllowedTarget,
  scanIncomingCredentials,
  stripQuotedStrings,
  tokenizeShellSegments,
  hasShellRedirection,
  isWriteCommand,
  agentCliViolation,
  isDirectAgentCli,
  extractTargetPath,
  extractCommand,
  extractWriteContent,
  relOf,
  FILE_TOOLS,
  READ_TOOLS,
  BOOKKEEPING,
};

if (require.main === module) main();
