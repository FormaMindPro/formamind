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

const fs = require('node:fs');
const path = require('node:path');
const {
  stripQuotedStrings,
  tokenizeShellSegments,
  hasShellRedirection,
  isWriteSegment,
  isWriteCommand,
} = require('./guard-run-boundaries.cjs');

function loadCommandPolicy(root) {
  const candidates = [
    root && path.join(root, '.forma', 'rules', 'command-policy.cjs'),
    path.resolve(__dirname, '..', '..', '..', 'core', 'rules', 'command-policy.cjs'),
    root && path.join(root, '.forma', 'protocol', 'skills', 'forma', 'core', 'rules', 'command-policy.cjs'),
  ].filter(Boolean);
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) return require(p);
    } catch {
      // keep trying
    }
  }
  return null;
}

const EDIT_TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit']);
const BUILTIN_TOOLS = new Set(['Bash', 'PowerShell']);
const BOOKKEEPING = new Set(['config', 'cards', 'goals', 'experience', 'extensions', 'docs', 'reference', 'brief']);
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
    const cp = loadCommandPolicy(root);
    if (cp) {
      const res = cp.analyzeCommand(command, {
        toolName: tool,
        engine: 'claude',
        root,
        role: String((call && call.agent_type) || 'kit'),
        checkDelete: false,
        checkCd: false,
        checkAgentCli: false,
        checkWriteLaw: false,
        checkBoundaries: true,
        relOf: (t, r) => relOf(t, r),
      });
      if (!res.allow && res.kind === 'kit-scope') {
        return {
          decision: 'deny',
          reason: 'Kit does not edit product code: ' + res.target + ' is outside the kit scope (AGENTS.md section 2, prohibition 12).',
        };
      }
      return { decision: 'allow' };
    }
    for (const seg of tokenizeShellSegments(command)) {
      if (!isWriteSegment(seg)) continue;
      for (const m of seg.raw.matchAll(PRODUCT_IN_CMD_RE)) targets.push(m[0]);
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

module.exports = { isKit, isProductPath, stripQuotedStrings, tokenizeShellSegments, hasShellRedirection, isWriteCommand, guardKitScope, relOf, BOOKKEEPING };

if (require.main === module) main();
