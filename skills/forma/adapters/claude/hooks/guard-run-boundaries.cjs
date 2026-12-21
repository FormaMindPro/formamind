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
const WRITE_VERB_FALLBACK_RE = /\b(?:rm|rmdir|unlink|mv|cp|install|touch|truncate|tee|del|erase|rd|remove-item|move-item|copy-item|set-content|add-content|out-file|new-item|rename-item)\b/i;
const CARDS_IN_CMD_RE = /project[\\/]cards[^\s"'`;|&<>()]*/gi;

function loadCommandPolicy(root) {
  const r = rootOf(root);
  const candidates = [
    path.join(r, '.forma', 'rules', 'command-policy.cjs'),
    path.join(__dirname, '..', '..', '.forma', 'rules', 'command-policy.cjs'),
    path.join(__dirname, '..', '..', '..', 'core', 'rules', 'command-policy.cjs'),
    path.join(r, '.forma', 'protocol', 'skills', 'forma', 'core', 'rules', 'command-policy.cjs'),
  ];
  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) return require(c);
    } catch {
      // try next candidate
    }
  }
  return null;
}

function rootOf(root) {
  return path.resolve(root || process.env.CLAUDE_PROJECT_DIR || process.cwd());
}

function loadCoreRuntime(root) {
  const candidates = [
    path.join(rootOf(root), '.forma', 'scripts', 'forma-core-runtime.cjs'),
    path.resolve(__dirname, '../../../core/scripts/forma-core-runtime.cjs'),
  ];
  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) return require(c);
    } catch { /* ignore */ }
  }
  return null;
}

/** Resolve <root>/.forma/bin/forma-core.wasm (or legacy .exe) unless FORMA_DISABLE_NATIVE === '1'. */
function findNativeBinary(root) {
  if (process.env.FORMA_DISABLE_NATIVE === '1') return null;
  const rt = loadCoreRuntime(root);
  if (rt) {
    const wasm = rt.findCoreWasm(root);
    if (wasm) return wasm;
    const bin = rt.findCoreBinary(root);
    if (bin) return bin;
  }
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
 * Run `forma-core guard PreToolUse` (WASM in-process first, legacy native fallback).
 * Returns { decision: 'allow' | 'deny', reason?: string } or null on any error.
 */
function invokeNativeGuard(binPath, payload, root) {
  try {
    const inputStr = typeof payload === 'string' ? payload : JSON.stringify(payload || {});
    let r = null;
    const rt = loadCoreRuntime(root);
    if (rt && (!binPath || String(binPath).endsWith('.wasm'))) {
      r = rt.runFormaCore(root, ['guard', 'PreToolUse'], {
        input: inputStr,
        cwd: root,
        timeout: NATIVE_GUARD_TIMEOUT_MS,
      });
    } else if (binPath) {
      r = spawnSync(binPath, ['guard', 'PreToolUse'], {
        input: inputStr,
        encoding: 'utf8',
        cwd: root,
        timeout: NATIVE_GUARD_TIMEOUT_MS,
        windowsHide: true,
      });
    }
    if (!r || r.error || r.status !== 0) return null;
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

function directAgentCliDeny(command, opts = {}) {
  const violation = agentCliViolation(command, opts);
  if (!violation) return null;
  return {
    decision: 'deny',
    reason: 'Direct ' + violation.bin + ' invocation bypasses card-move.cjs and dispatch-node.cjs'
      + ': dispatch the task through dispatch-node.cjs --node Run instead (AGENTS.md section 2).'
      + ' Read-only probes (--version, --help, models, auth) stay allowed.',
  };
}

function analyzeShellFallback(command, tool, call, opts) {
  const cp = loadCommandPolicy(opts && opts.root);
  const root = opts.root;
  if (cp) {
    const res = cp.analyzeCommand(command, {
      root,
      toolName: tool,
      role: String((call && call.agent_type) || ''),
      engine: 'claude',
      checkDelete: true,
      isWriteProtected: (tok, r) => isProtectedName(tok, { ...opts, root: r }),
      relOf: (tok, r) => relOf(tok, r),
    });
    if (!res.allow) {
      const reason = res.kind === 'write-law'
        ? res.reason + ' (AGENTS.md section 5, prohibition 8).'
        : res.reason;
      return { decision: 'deny', reason };
    }
    return { decision: 'allow' };
  }
  for (const seg of fallbackSplitSegments(command)) {
    if (/\bcard-move(?:\.cjs)?\b/i.test(seg.stripped) && MOVE_DONE_RE.test(seg.raw)) {
      return { decision: 'deny', reason: 'Run/Verifier confirms nothing (AGENTS.md section 5, prohibition 1).' };
    }
    if (!isWriteSegment(seg, opts)) continue;
    const hit = shellProtectedMatch(seg.raw, opts);
    if (hit) return { decision: 'deny', reason: 'Writing ' + hit + ' is frozen (AGENTS.md section 5, prohibition 8).' };
    if (isRun(call)) {
      for (const m of seg.raw.matchAll(CARDS_IN_CMD_RE)) {
        if (isMaterialOutsideCard(relOf(m[0], root))) {
          return { decision: 'deny', reason: 'Run writes card material only under project/cards/card-NNN/ (AGENTS.md section 6).' };
        }
      }
    }
  }
  return { decision: 'allow' };
}







/** The decision for one tool call: { decision: 'allow' | 'deny', reason? }. */
function guardRunBoundaries(call, opts = {}) {
  const tool = String((call && call.tool_name) || '');
  const input = (call && call.tool_input) || {};
  const root = opts.root;
  // The dispatcher bypass (section 2) is judged for every node: a direct agent CLI in a shell
  // command never reaches card-move.cjs / dispatch-node.cjs, whoever typed it.
  if (BUILTIN_TOOLS.has(tool)) {
    const direct = directAgentCliDeny(input.command, opts);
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
      return analyzeShellFallback(String(input.command || ''), tool, call, opts);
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
    return analyzeShellFallback(String(input.command || ''), tool, call, opts);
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
