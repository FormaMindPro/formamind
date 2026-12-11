#!/usr/bin/env node
'use strict';

/**
 * guard-run-boundaries.cjs - PreToolUse boundary guard of the Run node (AGENTS.md section 5,
 * prohibitions 1 and 8; section 6, card materials):
 *  - GOAL.md and AGENTS.md are frozen until the human confirms the goal (prohibition 8);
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
 * (a redirect or a write verb), by the GOAL.md/AGENTS.md and project/cards paths it names.
 * Reads pass. Only the Run node is judged (`run`, `run-*`). The hook prints a PreToolUse decision
 * and always exits 0 (a deny is the decision of the call, not a block of the session).
 *
 * Module: require('./guard-run-boundaries.cjs') -> { isRun, isProtectedName, isMaterialOutsideCard, agentCliViolation, isDirectAgentCli, guardRunBoundaries, relOf }
 * Part of the core: carries no project traces (prohibition 16). ASCII only (prohibition 19).
 */

const path = require('node:path');

const EDIT_TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit']);
const BUILTIN_TOOLS = new Set(['Bash', 'PowerShell']);
const CARD_DIR_RE = /(^|\/)\.devtool\/features(\/|$)/;
const CARDS_DIR_RE = /(^|\/)project\/cards(\/|$)/;
const CARD_FOLDER_RE = /(^|\/)project\/cards\/card-\d+(\/|$)/;
const CARDS_README_RE = /(^|\/)project\/cards\/README\.md$/i;
const PROTECTED_RE = /(^|\/)(GOAL|AGENTS)\.md$/i;
const DONE_RE = /status:\s*["']?done["']?/i;
const MOVE_DONE_RE = /--to[=\s]+["']?done["']?/i;
const WRITE_RE = /\b(?:rm|rmdir|mv|cp|install|touch|truncate|tee|sed\s+-i|perl\s+-i|python[0-9.]*\s+-c|node\s+-e|del|erase|rd|remove-item|move-item|copy-item|set-content|out-file|new-item|rename-item)\b/i;
const REDIRECT_RE = /(?:^|[^>])>{1,2}\s*[^&\s;|]+/;
const CARDS_IN_CMD_RE = /project[\\/]cards[^\s"'`;|&<>()]*/gi;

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

/** Is the node name the Run node - `run`, `run-subagent`, `run.subagent` (not `running`). */
function isRun(call) {
  const type = String((call && call.agent_type) || '').toLowerCase().trim();
  if (!type) return false;
  return type === 'run' || /^run[._-]/.test(type);
}

/** The text a tool call puts into a file: Write - the whole content, Edit - the injected string. */
function incomingText(call) {
  const input = (call && call.tool_input) || {};
  if (String((call && call.tool_name) || '') === 'Write') return String(input.content || '');
  return String(input.new_string || '');
}

/** GOAL.md and AGENTS.md, wherever they lie - frozen until the human confirms (prohibition 8). */
function isProtectedName(rel) {
  return PROTECTED_RE.test(rel);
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
 * A direct external agent CLI invocation at command position in a shell command, or null.
 * Per segment (split on &&, ||, ;, |, newline): a `dispatch-node.cjs` segment is the sanctioned
 * path and passes; a read-only probe (`--version`, `--help`, `models`, `auth`, `help`) passes;
 * the execution forms are blocked - `opencode run`, `claude -p`/`--print`, and any substantive
 * `qwen` / `codex` invocation. A binary named inside an argument (a grep pattern, a path) is
 * not at command position and passes.
 */
function agentCliViolation(command) {
  const cmd = String(command || '');
  if (!cmd.trim()) return null;
  for (const seg of cmd.split(/&&|\|\||;|\r?\n|\|/)) {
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
  const cmd = String(command || '');
  return REDIRECT_RE.test(cmd) || WRITE_RE.test(cmd);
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
  if (!isRun(call)) return { decision: 'allow' };

  if (EDIT_TOOLS.has(tool)) {
    const rel = relOf(input.file_path || input.path || input.notebook_path, root);
    if (rel && isProtectedName(rel)) {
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
    if (/\bcard-move(?:\.cjs)?\b/.test(command) && MOVE_DONE_RE.test(command)) {
      return {
        decision: 'deny',
        reason: 'Run confirms nothing: a card is moved into done by the receiving node, never by the doer (AGENTS.md section 5, prohibition 1).',
      };
    }
    if (!isWriteCommand(command)) return { decision: 'allow' };
    if (/(^|[\s"'`\/\\])(GOAL|AGENTS)\.md\b/i.test(command)) {
      return {
        decision: 'deny',
        reason: 'Run does not write GOAL.md or AGENTS.md through a shell command: they stay frozen until the human confirms (AGENTS.md section 5, prohibition 8).',
      };
    }
    for (const m of command.matchAll(CARDS_IN_CMD_RE)) {
      if (isMaterialOutsideCard(relOf(m[0], root))) {
        return {
          decision: 'deny',
          reason: 'Run writes card material only under project/cards/card-NNN/: the command names ' + relOf(m[0], root) + ' (AGENTS.md section 6).',
        };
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

module.exports = { isRun, isProtectedName, isMaterialOutsideCard, isWriteCommand, agentCliViolation, isDirectAgentCli, guardRunBoundaries, relOf };

if (require.main === module) main();
