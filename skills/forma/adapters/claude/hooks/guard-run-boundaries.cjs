#!/usr/bin/env node
'use strict';

/**
 * guard-run-boundaries.cjs - PreToolUse boundary guard of the Run node (AGENTS.md section 5,
 * prohibitions 1 and 8; section 6, card materials):
 *  - GOAL.md and AGENTS.md are frozen until the human confirms the goal (prohibition 8);
 *  - Run confirms nothing, so it never moves a card into `done` (prohibition 1);
 *  - material born of a card lives only under project/cards/card-NNN/ (section 6).
 *
 * The input is Claude Code's PreToolUse JSON: { agent_type, tool_name, tool_input }.
 * File tools (Write, Edit, MultiEdit, NotebookEdit) are judged by the target path and, for the
 * board, by the status line they write; a Bash or PowerShell command is judged only when it writes
 * (a redirect or a write verb), by the GOAL.md/AGENTS.md and project/cards paths it names.
 * Reads pass. Only the Run node is judged (`run`, `run-*`). The hook prints a PreToolUse decision
 * and always exits 0 (a deny is the decision of the call, not a block of the session).
 *
 * Module: require('./guard-run-boundaries.cjs') -> { isRun, isProtectedName, isMaterialOutsideCard, guardRunBoundaries, relOf }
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

/** Does a shell command write anything? Reads and searches do not. */
function isWriteCommand(command) {
  const cmd = String(command || '');
  return REDIRECT_RE.test(cmd) || WRITE_RE.test(cmd);
}

/** The decision for one tool call: { decision: 'allow' | 'deny', reason? }. */
function guardRunBoundaries(call, opts = {}) {
  if (!isRun(call)) return { decision: 'allow' };
  const tool = String((call && call.tool_name) || '');
  const input = (call && call.tool_input) || {};
  const root = opts.root;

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

module.exports = { isRun, isProtectedName, isMaterialOutsideCard, isWriteCommand, guardRunBoundaries, relOf };

if (require.main === module) main();
