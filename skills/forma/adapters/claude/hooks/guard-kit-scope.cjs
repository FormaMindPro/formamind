#!/usr/bin/env node
'use strict';

/**
 * guard-kit-scope.cjs - PreToolUse scope guard of the Kit node (AGENTS.md section 2, prohibition 12):
 * Kit kits and repairs tooling; it does not fix product code. A write by Kit into a product tree under
 * `project/` is refused. Protocol zones and the project's bookkeeping trees stay open to Kit.
 *
 * The input is Claude Code's PreToolUse JSON: { agent_type, tool_name, tool_input }.
 * File tools (Write, Edit, MultiEdit, NotebookEdit) are judged by their target path; a Bash or
 * PowerShell command is judged only when it writes (a redirect or a write verb), by the `project/...`
 * paths it names. Reads pass. The hook prints a PreToolUse decision and always exits 0.
 *
 * Product tree: `project/<sub>` where <sub> is not a bookkeeping directory:
 * config, cards, goals, experience, extensions, docs, reference, brief.
 *
 * Module: require('./guard-kit-scope.cjs') -> { isKit, isProductPath, isWriteCommand, guardKitScope }
 * Part of the core: carries no project traces (prohibition 16). ASCII only (prohibition 19).
 */

const path = require('node:path');

const EDIT_TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit']);
const BUILTIN_TOOLS = new Set(['Bash', 'PowerShell']);
const BOOKKEEPING = new Set(['config', 'cards', 'goals', 'experience', 'extensions', 'docs', 'reference', 'brief']);
const WRITE_RE = /\b(?:rm|rmdir|mv|cp|install|touch|truncate|tee|sed\s+-i|perl\s+-i|python[0-9.]*\s+-c|node\s+-e|del|erase|rd|remove-item|move-item|copy-item|set-content|out-file|new-item|rename-item)\b/i;
const REDIRECT_RE = /(?:^|[^>])>{1,2}\s*[^&\s;|]+/;
const PRODUCT_IN_CMD_RE = /project\/[^\s"'`;|&<>()]+/gi;

function rootOf(root) {
  return path.resolve(root || process.env.CLAUDE_PROJECT_DIR || process.cwd());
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

/** Is the node name the Kit node - `kit`, `kit-subagent`, `kit.subagent` (not `toolkit`). */
function isKit(call) {
  const type = String((call && call.agent_type) || '').toLowerCase().trim();
  if (!type) return false;
  return type === 'kit' || /^kit[._-]/.test(type);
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

/** Does a shell command write anything? Reads and searches do not. */
function isWriteCommand(command) {
  const cmd = String(command || '');
  return REDIRECT_RE.test(cmd) || WRITE_RE.test(cmd);
}

/** The decision for one tool call: { decision: 'allow' | 'deny', reason? }. */
function guardKitScope(call, opts = {}) {
  if (!isKit(call)) return { decision: 'allow' };
  const tool = String((call && call.tool_name) || '');
  const input = (call && call.tool_input) || {};
  const root = opts.root;
  const targets = [];
  if (EDIT_TOOLS.has(tool)) {
    for (const key of ['file_path', 'path', 'notebook_path']) {
      if (input[key]) targets.push(input[key]);
    }
  } else if (BUILTIN_TOOLS.has(tool)) {
    const command = String(input.command || '');
    if (isWriteCommand(command)) {
      for (const m of command.matchAll(PRODUCT_IN_CMD_RE)) targets.push(m[0]);
    }
  }
  const hit = targets.find((t) => isProductPath(t, root));
  if (hit) {
    return {
      decision: 'deny',
      reason: 'Kit does not edit product code: ' + relOf(hit, root) + ' is outside the kit scope (AGENTS.md section 2, prohibition 12).',
    };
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
    const result = guardKitScope(call);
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

module.exports = { isKit, isProductPath, isWriteCommand, guardKitScope, relOf, BOOKKEEPING };

if (require.main === module) main();
