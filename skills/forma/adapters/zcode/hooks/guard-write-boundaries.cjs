#!/usr/bin/env node
'use strict';

/**
 * guard-write-boundaries.cjs - PreToolUse boundary guard for the ZCode zone.
 *
 * Fast-path: calls native `.forma/bin/forma-core(.exe) guard PreToolUse` when present
 * and `FORMA_DISABLE_NATIVE !== '1'`. On missing binary, disable flag, timeout, non-zero
 * exit, or unparseable output, falls back transparently to the JS implementation below.
 *
 * Enforces:
 *  - deletion (when invoked for shell tools via guard-destructive.cjs or native fast-path);
 *  - write law (prohibition 8): AGENTS.md, CLAUDE.md, GOAL.md, protected-paths.json require
 *    a sanction or a one-time unlock marker (consumed on the allowed hit);
 *  - Run boundaries (prohibitions 1, 7 and section 6): no direct card writes outside
 *    new-card.cjs / card-move.cjs, no moving cards into done, card material only under
 *    project/cards/card-NNN/, redirect card reads to task-clean.md when present;
 *  - Verifier boundaries: verifier / test-executor writes only under
 *    project/cards/card-NNN/work/ or R:/forma-tmp/;
 *  - Kit scope (prohibition 12): Kit never edits product code under project/ outside the
 *    bookkeeping trees;
 *  - PreToolUse credential scan (prohibition 15): blocks secret VALUES in incoming write
 *    text before disk write (except .env, .env.example, VARS/credentials.md,
 *    project/VARS/credentials.md) without printing secret values;
 *  - direct external agent CLI (opencode run, claude -p, qwen, codex) denied; read-only
 *    probes and dispatch-node.cjs pass.
 *
 * ZCode host contract (zcode-8.md, "Host facts"): exit 0 allows the call; exit 2 denies
 * the call and stderr comes back as permissionDecisionReason.
 *
 * Strictly ASCII (prohibition 19). Zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const NATIVE_BIN_NAME = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';
const NATIVE_GUARD_TIMEOUT_MS = 5000;

const FILE_TOOLS = new Set([
  'write_file',
  'edit_file',
  'replace_file_content',
  'multi_replace_file_content',
  'write_to_file',
  'write',
  'edit',
  'multiedit',
]);
const READ_TOOLS = new Set(['read_file', 'view_file', 'read']);
const SHELL_TOOLS = new Set(['run_command', 'bash', 'powershell', 'pwsh', 'cmd']);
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
const MOVE_DONE_RE = /--to[=\s]+["']?done["']?/i;
const WRITE_RE = /\b(?:rm|rmdir|mv|cp|install|touch|truncate|tee|sed\s+-i|perl\s+-i|python[0-9.]*\s+-c|node\s+-e|del|erase|rd|remove-item|move-item|copy-item|set-content|out-file|new-item|rename-item)\b/i;
const FD_DUP_RE = /(?:[0-9*])?>&[0-9-]/g;
const STRIPPED_REDIRECT_RE = /(?:^|[^>])(?:[0-9*])?>>?\|?[ \t]*[^\s&;|<>=]/;
const CARDS_IN_CMD_RE = /project[\\/]cards[^\s"'`;|&<>()]*/gi;
const PRODUCT_IN_CMD_RE = /project\/[^\s"'`;|&<>()]+/gi;
const CARD_DIR_IN_CMD_RE = /\.devtool[\\/]features[^\s"'`;|&<>()]*/gi;
const WRITE_LAW_IN_CMD_RE = /(?:(^|[\s"'`\/\\>|&])(AGENTS|CLAUDE|GOAL)\.md\b|protected-paths\.json\b)/i;

const PATH_KEYS = ['targetfile', 'absolutepath', 'filepath', 'file_path', 'targetpath', 'path', 'filename', 'file', 'fileuri', 'uri'];
const COMMAND_KEYS = ['commandline', 'command_line', 'command', 'cmd'];
const WRITE_CONTENT_KEYS = new Set(['content', 'codecontent', 'replacement', 'replacementcontent', 'new_string', 'newstring', 'text', 'body']);
const EDIT_REPLACEMENT_KEYS = new Set(['replacement', 'replacementcontent', 'new_string', 'newstring', 'content']);

function rootOf(root, call) {
  if (root) return path.resolve(String(root));
  const c = call && typeof call === 'object' ? call : {};
  if (typeof c.cwd === 'string' && c.cwd.trim()) return path.resolve(c.cwd);
  if (Array.isArray(c.workspacePaths) && c.workspacePaths[0]) return path.resolve(String(c.workspacePaths[0]));
  if (process.env.ZCODE_PROJECT_DIR) return path.resolve(process.env.ZCODE_PROJECT_DIR);
  return path.resolve(process.cwd());
}

function findRoot(start) {
  let dir = path.resolve(start || process.cwd());
  for (;;) {
    if (
      fs.existsSync(path.join(dir, '.forma', 'rules', 'guard-delete.cjs'))
      || fs.existsSync(path.join(dir, '.forma', 'bin', NATIVE_BIN_NAME))
    ) {
      return dir;
    }
    const up = path.dirname(dir);
    if (up === dir) return null;
    dir = up;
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
        // scan backwards for trailing JSON object
      }
    }
    return null;
  }
}

/** Resolve <root>/.forma/bin/forma-core(.exe) unless FORMA_DISABLE_NATIVE === '1'. */
function findNativeBinary(root) {
  if (process.env.FORMA_DISABLE_NATIVE === '1') return null;
  const base = root ? path.resolve(String(root)) : path.resolve(process.cwd());
  const candidate = path.join(base, '.forma', 'bin', NATIVE_BIN_NAME);
  try {
    return fs.statSync(candidate).isFile() ? candidate : null;
  } catch {
    return null;
  }
}

/**
 * Run native `forma-core guard PreToolUse` on a payload (injecting workspacePaths: [root]
 * when absent so Rust resolves ZCode's cwd reliably). Returns { decision, reason? } or null.
 */
function invokeNativeGuard(binPath, payload, root) {
  try {
    let bodyObj;
    if (typeof payload === 'string') {
      bodyObj = JSON.parse(payload);
    } else if (payload && typeof payload === 'object') {
      bodyObj = Object.assign({}, payload);
    } else {
      return null;
    }
    if (!Array.isArray(bodyObj.workspacePaths) || !bodyObj.workspacePaths.length) {
      bodyObj.workspacePaths = [path.resolve(String(root))];
    }
    const r = spawnSync(binPath, ['guard', 'PreToolUse'], {
      input: JSON.stringify(bodyObj),
      encoding: 'utf8',
      cwd: path.resolve(String(root)),
      timeout: NATIVE_GUARD_TIMEOUT_MS,
      windowsHide: true,
    });
    if (r.error || r.status !== 0) return null;
    const parsed = parseLastJson(r.stdout);
    if (
      parsed
      && typeof parsed === 'object'
      && !Array.isArray(parsed)
      && (parsed.decision === 'allow' || parsed.decision === 'deny')
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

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

function agentTypeOf(call) {
  if (typeof call === 'string') return call;
  const c = call && typeof call === 'object' ? call : {};
  const { args } = normalizeCall(c);
  const direct = c.agent_type || c.agentType || c.TypeName || c.typeName || '';
  if (direct) return String(direct);
  return String(args.TypeName || args.typeName || args.Role || args.role || args.Agent || args.agent || '');
}

function isRunAgent(call) {
  const type = String(agentTypeOf(call) || '').toLowerCase().trim();
  if (!type) return false;
  return type === 'run' || /^run[._-]/.test(type);
}

function isKitAgent(call) {
  const type = String(agentTypeOf(call) || '').toLowerCase().trim();
  if (!type) return false;
  return type === 'kit' || /^kit[._-]/.test(type);
}

function isVerifierAgent(call) {
  const type = String(agentTypeOf(call) || '').toLowerCase().trim();
  if (!type) return false;
  return type === 'verifier' || /^verifier[._-]/.test(type)
    || type === 'test-executor' || /^test-executor[._-]/.test(type);
}

function relOf(target, root) {
  const s = String(target == null ? '' : target).trim().replace(/^['"]|['"]$/g, '').replace(/\\/g, '/');
  if (!s) return '';
  const absolute = path.isAbsolute(s) || /^[A-Za-z]:\//.test(s);
  if (absolute) {
    const rel = path.relative(rootOf(root), path.resolve(s)).replace(/\\/g, '/');
    if (!rel.startsWith('..')) return rel.replace(/^\.\//, '');
  }
  return s.replace(/^\.\//, '');
}

function extractTargetPath(call) {
  const { args } = normalizeCall(call);
  return argByKeys(args, PATH_KEYS);
}

function extractCommand(call) {
  const { args } = normalizeCall(call);
  return argByKeys(args, COMMAND_KEYS);
}

function incomingText(call) {
  const { args } = normalizeCall(call);
  return Object.values(args).filter((v) => typeof v === 'string').join('\n');
}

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
    } catch {
      // try next candidate
    }
  }
  return null;
}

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

function isWriteLawPath(target, root) {
  const rel = relOf(target, root);
  return WRITE_LAW_RE.test(rel) || PROTECTED_PATHS_RE.test(rel);
}

function isMaterialOutsideCard(rel) {
  const p = relOf(rel);
  if (!CARDS_DIR_RE.test(p)) return false;
  if (CARD_FOLDER_RE.test(p)) return false;
  if (CARDS_README_RE.test(p)) return false;
  return true;
}

function isProductPath(target, root) {
  const rel = relOf(target, root);
  const m = /^project(?:\/(.*))?$/i.exec(rel);
  if (!m) return false;
  const sub = String(m[1] || '').split('/')[0].toLowerCase();
  if (!sub) return true;
  return !BOOKKEEPING.has(sub);
}

function isVerifierAllowedWritePath(target, root) {
  const raw = String(target == null ? '' : target).trim().replace(/^['"]|['"]$/g, '').replace(/\\/g, '/');
  if (!raw) return false;
  const normRaw = path.posix.normalize(raw);
  if (RAM_DISK_TMP_RE.test(normRaw)) return true;
  const rel = path.posix.normalize(relOf(target, root));
  if (RAM_DISK_TMP_RE.test(rel)) return true;
  return CARD_WORK_RE.test(rel);
}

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
        else {
          quote = '';
          out += ch;
        }
      }
    } else if ((ch === '\\' || ch === '`') && i + 1 < s.length && (s[i + 1] === '"' || s[i + 1] === ch)) {
      i += 1;
    } else if (ch === '"') {
      quote = '';
      out += ch;
    }
  }
  return out;
}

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
      else if (ch === ';' || ch === '\n') {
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
    } else if ((ch === '\\' || ch === '`') && next && (next === '"' || next === ch)) {
      i += 1;
    } else if (ch === '"') {
      quote = '';
    }
  }
  pushSeg(s.length);
  return segments;
}

function hasStrippedRedirection(stripped) {
  const cleaned = String(stripped || '').replace(FD_DUP_RE, ' ');
  return STRIPPED_REDIRECT_RE.test(cleaned);
}

function isWriteSegment(seg) {
  const stripped = typeof seg === 'string' ? stripQuotedStrings(seg) : String((seg && seg.stripped) || '');
  return hasStrippedRedirection(stripped) || WRITE_RE.test(stripped);
}

function agentCliViolation(command) {
  const cmd = String(command || '');
  if (!cmd.trim()) return null;
  for (const { raw: seg } of tokenizeShellSegments(cmd)) {
    if (/dispatch-node\.cjs/.test(seg)) continue;
    let s = seg.trim();
    for (;;) {
      const prefix = /^(?:[A-Za-z_][A-Za-z0-9_]*=\S+\s+|npx\s+|sudo\s+|timeout\s+(?:\d+(?:\.\d+)?\s+)?|&\s*)/i.exec(s);
      if (!prefix) break;
      s = s.slice(prefix[0].length);
    }
    const m = /^"?([^\s"'`]*[\\/])?(opencode|claude|qwen|codex)(?:\.(?:exe|cmd|ps1|bat))?\b([^\n;|&]*)/i.exec(s);
    if (!m) continue;
    const bin = m[2].toLowerCase();
    const rest = String(m[3] || '');
    const head = rest.trim().split(/\s+/)[0] || '';
    const readonly = /^(--version|--help|-h|-v|help|models|auth|login)$/i.test(head);
    const printFlag = /(?:^|\s)(?:-p|--print|--prompt)(?:\s|=|$)/.test(rest);
    let exec = false;
    if (bin === 'opencode') exec = /(?:^|\s)run(?:\s|$)/.test(rest);
    else if (bin === 'claude') exec = printFlag;
    else if (bin === 'qwen') exec = printFlag || rest.trim() !== '';
    else if (bin === 'codex') exec = /(?:^|\s)exec(?:\s|$)/.test(rest) || rest.trim() !== '';
    if (exec && !readonly) return { bin, rest: rest.trim() };
  }
  return null;
}

function isSanctioned(call, opts) {
  if (opts && opts.sanctioned === true) return true;
  const c = call && typeof call === 'object' ? call : {};
  const { args } = normalizeCall(c);
  return c.sanction === true || c.sanctioned === true || args.sanction === true || args.sanctioned === true;
}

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
      + ' registry writeProtectedFiles in protected-paths.json). Denied without a sanction or one-time unlock marker.',
  };
}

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
          + ': dispatch the task through dispatch-node.cjs instead (AGENTS.md section 2).'
          + ' Read-only probes (--version, --help, models, auth) stay allowed.',
      };
    }
    const segments = tokenizeShellSegments(command);
    if (run) {
      for (const seg of segments) {
        if (/\bcard-move(?:\.cjs)?\b/.test(seg.stripped) && MOVE_DONE_RE.test(seg.raw)) {
          return {
            decision: 'deny',
            reason: 'Run confirms nothing: moving a card into done is the receiving node\'s decision, never the doer\'s (AGENTS.md section 5, prohibition 1).',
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
              + taskCleanRel + ' exists for ' + cardId + '. Read ' + taskCleanRel + ' instead of ' + rel + '.',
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
      try { fs.unlinkSync(p); consumed = true; } catch { /* ignore race */ }
    }
  }
  return consumed;
}

function evaluateWithFallback(payload, root) {
  const nativeBin = findNativeBinary(root);
  if (nativeBin) {
    const nativeDecision = invokeNativeGuard(nativeBin, payload, root);
    if (nativeDecision) return nativeDecision;
  }
  const byMarker = unlockActive(root);
  const byField = Boolean(payload && (payload.sanction === true || payload.sanctioned === true));
  const decision = guardWriteBoundaries(payload, { root, sanctioned: byField || byMarker });
  if (decision.decision === 'allow' && byMarker && !byField && writeLawTarget(payload, { root })) {
    consumeUnlock(root);
  }
  return decision;
}

function deny(text) {
  process.stderr.write(text + '\n');
  process.exit(2);
}

function selftest() {
  const root = findRoot(__dirname);
  let failed = 0;
  const check = (name, ok) => {
    if (ok) return;
    process.stderr.write('guard-write-boundaries selftest: ' + name + '\n');
    failed += 1;
  };
  if (!root) {
    process.stderr.write('guard-write-boundaries selftest: project root not found from ' + __dirname + '\n');
    process.exit(1);
  }

  const fakeSecret = 'sk-' + 'Ab12Cd34Ef56Gh78Ij90Kl12Mn34';
  const cases = [
    ['allow normal write', { tool_name: 'Write', tool_input: { file_path: 'src/ok.js', content: 'const x = 1;' } }, 'allow'],
    ['deny write-law AGENTS.md', { tool_name: 'Write', tool_input: { file_path: 'AGENTS.md', content: 'x' } }, 'deny'],
    ['deny run direct card write', { agent_type: 'run', tool_name: 'Write', tool_input: { file_path: '.devtool/features/card-1-x.md', content: 'x' } }, 'deny'],
    ['deny kit product edit', { agent_type: 'kit', tool_name: 'Edit', tool_input: { file_path: 'project/app/main.js', new_string: 'x' } }, 'deny'],
    ['deny verifier outside work', { agent_type: 'verifier', tool_name: 'Write', tool_input: { file_path: 'src/out.js', content: 'x' } }, 'deny'],
    ['allow verifier RAM tmp', { agent_type: 'verifier', tool_name: 'Write', tool_input: { file_path: 'R:/forma-tmp/out.log', content: 'x' } }, 'allow'],
    ['deny PreToolUse credential', { tool_name: 'Write', tool_input: { file_path: 'src/cfg.js', content: 'TOKEN=' + fakeSecret } }, 'deny'],
    ['allow credential in .env', { tool_name: 'Write', tool_input: { file_path: '.env', content: 'TOKEN=' + fakeSecret } }, 'allow'],
  ];

  // Test JS fallback explicitly.
  for (const [name, payload, want] of cases) {
    const got = guardWriteBoundaries(payload, { root });
    check('js ' + name + ' (got ' + got.decision + ')', got.decision === want);
  }

  // Test native fast-path when installed and not disabled.
  const bin = findNativeBinary(root);
  if (bin) {
    for (const [name, payload, want] of cases) {
      const got = invokeNativeGuard(bin, payload, root);
      check('native ' + name + ' (got ' + (got && got.decision) + ')', got !== null && got.decision === want);
    }
  }

  // One-time marker round trip in a temp directory.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'zcode-wb-'));
  try {
    const marker = path.join(tmp, '.zcode', '.state', '.delete-unlock');
    fs.mkdirSync(path.dirname(marker), { recursive: true });
    fs.writeFileSync(marker, 'unlock\n', 'utf8');
    const byMarker = unlockActive(tmp);
    const first = guardWriteBoundaries(
      { tool_name: 'Write', tool_input: { file_path: 'AGENTS.md', content: 'x' } },
      { root: tmp, sanctioned: byMarker }
    );
    check('marker allows one AGENTS.md write', first.decision === 'allow');
    if (first.decision === 'allow' && byMarker) consumeUnlock(tmp);
    check('marker consumed after allowed write', !fs.existsSync(marker));
    const second = guardWriteBoundaries(
      { tool_name: 'Write', tool_input: { file_path: 'AGENTS.md', content: 'x' } },
      { root: tmp, sanctioned: unlockActive(tmp) }
    );
    check('second AGENTS.md write denied again', second.decision === 'deny');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  if (failed) process.exit(1);
  console.log('guard-write-boundaries selftest: ok' + (bin ? ' (native+js)' : ' (js-only)'));
}

function main() {
  if (process.argv.includes('--selftest')) return selftest();

  let raw = '';
  try {
    raw = fs.readFileSync(0, 'utf8');
  } catch (error) {
    process.stderr.write('[guard-write-boundaries error] unreadable stdin: ' + error.message + '\n');
    process.exit(0);
  }
  if (!String(raw).trim()) process.exit(0);

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch (error) {
    process.stderr.write('[guard-write-boundaries error] invalid JSON: ' + error.message + '\n');
    process.exit(0);
  }

  const root = rootOf(null, payload);
  const decision = evaluateWithFallback(payload, root);
  if (decision && decision.decision === 'deny') {
    deny(decision.reason || 'Blocked by guard-write-boundaries.');
  }
  process.exit(0);
}

module.exports = {
  findNativeBinary,
  invokeNativeGuard,
  evaluateWithFallback,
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
  hasShellRedirection: (cmd) => hasStrippedRedirection(stripQuotedStrings(cmd)),
  agentCliViolation,
  extractTargetPath,
  extractCommand,
  extractWriteContent,
  relOf,
  unlockActive,
  consumeUnlock,
  FILE_TOOLS,
  READ_TOOLS,
  SHELL_TOOLS,
  BOOKKEEPING,
};

if (require.main === module) main();
