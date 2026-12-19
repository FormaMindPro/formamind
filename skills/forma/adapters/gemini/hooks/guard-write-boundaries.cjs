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
const CORE_LIVING_JSON_RE = /^\.forma\/living\/core-[^/]+\.json$/i;
const GRAPHIFY_OUT_RE = /^graphify-out\/.+$/i;
const CARDS_README_RE = /(^|\/)project\/cards\/README\.md$/i;
const WRITE_LAW_RE = /(^|\/)(AGENTS|CLAUDE|GOAL)\.md$/i;
const PROTECTED_PATHS_RE = /(^|\/)protected-paths\.json$/i;
const DONE_RE = /status:\s*["']?done["']?/i;
const MOVE_DONE_RE = /(?:^|\s)--to[=\s]+["']?(?:done|close|accept|core-close)(?=$|[\s"'`;&|])/i;
const WRITE_VERB_FALLBACK_RE = /\b(?:rm|rmdir|unlink|mv|move|cp|install|touch|truncate|tee|sed\s+-i|perl\s+-i|del|erase|rd|ri|mi|remove-item|move-item|copy-item|set-content|add-content|clear-content|out-file|new-item|rename-item)\b/i;
const CARDS_IN_CMD_RE = /project[\\/]cards[^\s"'`;|&<>()]*/gi;
const WRITE_LAW_IN_CMD_RE = /(?:(^|[\s"'`\/\\>|&])(AGENTS|CLAUDE|GOAL)\.md\b|protected-paths\.json\b)/i;

function loadCommandPolicy(root) {
  const r = rootOf(root);
  const candidates = [
    path.join(r, '.forma', 'rules', 'command-policy.cjs'),
    path.resolve(__dirname, '../../.forma/rules/command-policy.cjs'),
    path.resolve(__dirname, '../../../core/rules/command-policy.cjs'),
    path.join(r, '.forma', 'protocol', 'skills', 'forma', 'core', 'rules', 'command-policy.cjs'),
  ];
  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) return require(c);
    } catch { /* try next candidate */ }
  }
  return null;
}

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

/** Is the agent an Executor helper (aliases: verifier, test-executor, extractor)? */
function isVerifierAgent(call) {
  const type = String(agentTypeOf(call) || '').toLowerCase().trim();
  if (!type) return false;
  return type === 'executor' || /^executor[._-]/.test(type)
    || type === 'verifier' || /^verifier[._-]/.test(type)
    || type === 'test-executor' || /^test-executor[._-]/.test(type)
    || type === 'extractor' || /^extractor[._-]/.test(type);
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

/** Allowed write destinations for Executor (aliases: verifier, test-executor, extractor):
 *  card work/, R:/forma-tmp/, .forma/living/core-*.json, or graphify-out/. */
function isVerifierAllowedWritePath(target, root) {
  const raw = String(target == null ? '' : target).trim().replace(/^['"]|['"]$/g, '').replace(/\\/g, '/');
  if (!raw) return false;
  const normRaw = path.posix.normalize(raw);
  if (RAM_DISK_TMP_RE.test(normRaw)) return true;
  const rel = path.posix.normalize(relOf(target, root));
  if (RAM_DISK_TMP_RE.test(rel)) return true;
  if (rel.split('/').includes('..')) return false;
  return CARD_WORK_RE.test(rel) || CORE_LIVING_JSON_RE.test(rel) || GRAPHIFY_OUT_RE.test(rel);
}

/**
 * Strip characters inside single ('...') and double ("...") quotes while keeping the outer quote
 * delimiters ("" or ''). Handles POSIX/JS backslash escapes inside double quotes, PowerShell
 * backtick escapes inside double quotes, and PowerShell doubled '' inside single quotes.
 * Does not treat backslashes inside single quotes as escapes so Windows paths like 'D:\dir\' close.
 */
// ---- Shell lexing delegated to core/rules/command-policy.cjs (minimal fallback if absent) ------

function fallbackStripQuoted(cmd) {
  return String(cmd || '').replace(/'[^']*'|"(?:\\.|[^"\\])*"/g, (m) => m[0] + m[0]);
}

function fallbackSplitSegments(cmd) {
  return String(cmd || '').split(/\s*(?:&&|\|\||;|\||\r?\n)\s*/).filter((s) => s.trim())
    .map((raw) => ({ raw, stripped: fallbackStripQuoted(raw) }));
}

function fallbackHasRedirection(stripped) {
  const cleaned = String(stripped || '').replace(/(?:[0-9*])?>&[0-9-]/g, ' ');
  return /(?:^|[^>=-])(?:[0-9*])?>>?\|?[ \t]*[^\s&;|<>=]/.test(cleaned);
}

function stripQuotedStrings(cmd, opts = {}) {
  const cp = loadCommandPolicy(opts && opts.root);
  return cp ? cp.stripQuotedStrings(cmd, opts) : fallbackStripQuoted(cmd);
}

function tokenizeShellSegments(command, opts = {}) {
  const cp = loadCommandPolicy(opts && opts.root);
  return cp ? cp.splitSegments(command, opts) : fallbackSplitSegments(command);
}

function hasShellRedirection(command, opts = {}) {
  const cp = loadCommandPolicy(opts && opts.root);
  return cp ? cp.hasShellRedirection(command, opts) : fallbackHasRedirection(fallbackStripQuoted(command));
}

function isWriteSegment(seg, opts = {}) {
  const cp = loadCommandPolicy(opts && opts.root);
  if (cp) return cp.isWriteSegment(seg, opts);
  const stripped = typeof seg === 'string' ? fallbackStripQuoted(seg) : String((seg && seg.stripped) || '');
  return fallbackHasRedirection(stripped) || WRITE_VERB_FALLBACK_RE.test(stripped);
}

function isWriteCommand(command, opts = {}) {
  const cp = loadCommandPolicy(opts && opts.root);
  return cp ? cp.isWriteCommand(command, opts) : fallbackSplitSegments(command).some((s) => isWriteSegment(s, opts));
}

function agentCliViolation(command, opts = {}) {
  const cp = loadCommandPolicy(opts && opts.root);
  if (cp) return cp.agentCliViolation(command, opts);
  const cmd = String(command || '');
  if (!cmd.trim()) return null;
  for (const seg of fallbackSplitSegments(cmd)) {
    const m = /^\s*(opencode|claude|qwen|codex)\b(.*)$/i.exec(seg.raw);
    if (!m) continue;
    const bin = m[1].toLowerCase();
    const rest = m[2].trim();
    if (/^(--version|--help|-h|-v|help|models|auth|login)\b/i.test(rest)) continue;
    if ((bin === 'opencode' && /\brun\b/.test(rest)) || (bin === 'claude' && /(?:^|\s)(?:-p|--print)\b/.test(rest))
      || (bin === 'qwen' && rest) || (bin === 'codex' && rest)) {
      return { bin, rest };
    }
  }
  return null;
}

function isDirectAgentCli(command, opts = {}) {
  return agentCliViolation(command, opts) != null;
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
    const cp = loadCommandPolicy(root);
    if (cp) {
      const res = cp.analyzeCommand(command, {
        toolName: tool,
        engine: 'gemini',
        root,
        sanctioned: false,
        checkDelete: false,
        checkCd: false,
        checkAgentCli: false,
        checkBoundaries: false,
        checkWriteLaw: true,
        isWriteProtected: (t, r) => isWriteLawPath(relOf(t, r), r),
        relOf: (t, r) => relOf(t, r),
      });
      return !res.allow ? (res.target || 'protected file') : null;
    }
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
    const cp = loadCommandPolicy(root);
    if (cp) {
      const res = cp.analyzeCommand(command, {
        root,
        toolName: tool,
        role: agentTypeOf(call),
        engine: 'gemini',
        sanctioned: isSanctioned(call, opts),
        checkDelete: true,
        isWriteProtected: (tok, r) => isWriteLawPath(tok, r),
        relOf: (tok, r) => relOf(tok, r),
      });
      if (!res.allow) {
        if (res.kind === 'write-law') return writeLawDeny(res.target);
        if (res.kind === 'agent-cli') {
          return {
            decision: 'deny',
            reason: 'Direct ' + res.target + ' invocation bypasses card-move.cjs and dispatch-node.cjs'
              + ': dispatch the task through dispatch-node.cjs --node Run instead (AGENTS.md section 2).'
              + ' Read-only probes (--version, --help, models, auth) stay allowed.',
          };
        }
        return { decision: 'deny', reason: res.reason };
      }
      return { decision: 'allow' };
    }
    const violation = agentCliViolation(command, opts);
    if (violation) {
      return {
        decision: 'deny',
        reason: 'Direct ' + violation.bin + ' invocation bypasses card-move.cjs and dispatch-node.cjs'
          + ': dispatch the task through dispatch-node.cjs --node Run instead (AGENTS.md section 2).'
          + ' Read-only probes (--version, --help, models, auth) stay allowed.',
      };
    }
    const segments = tokenizeShellSegments(command, opts);
    if (run || verifier) {
      for (const seg of segments) {
        if (/\bcard-move(?:\.cjs)?\b/.test(seg.stripped) && MOVE_DONE_RE.test(seg.raw)) {
          return {
            decision: 'deny',
            reason: 'Run/Executor confirms nothing: a card is moved into done/close/accept/core-close by the receiving node, never by the doer (AGENTS.md section 5, prohibition 1).',
          };
        }
      }
    }
    const lawHit = writeLawTarget(call, opts);
    if (lawHit && !isSanctioned(call, opts)) return writeLawDeny(lawHit);
    for (const seg of segments) {
      if (!isWriteSegment(seg, opts)) continue;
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
      reason: 'Executor (' + agentTypeOf(call) + ') writes only inside project/cards/card-NNN/work/, R:/forma-tmp/, .forma/living/core-*.json, or graphify-out/: '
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
