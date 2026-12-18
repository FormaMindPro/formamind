#!/usr/bin/env node
'use strict';

/**
 * guard-core-cycle.cjs - PreToolUse hook for Claude Code:
 * Intercepts Agent / Task tool calls targeting 'core', delegates cycle-volume
 * checking to .forma/rules/guard-core-cycle.cjs, and prints a PreToolUse deny
 * decision when accepted cards < cycle volume (AGENTS.md section 7).
 *
 * Output on deny: { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason } }
 * Always exits 0 (fail-open on unreadable input or missing core module).
 * ASCII only (prohibition 19).
 */

const fs = require('node:fs');
const path = require('node:path');

function resolveGuardModule() {
  const candidates = [
    path.resolve(__dirname, '../../.forma/rules/guard-core-cycle.cjs'),
    path.resolve(__dirname, '../../.forma/protocol/skills/forma/core/rules/guard-core-cycle.cjs'),
    path.resolve(__dirname, '../../../core/rules/guard-core-cycle.cjs'),
    path.resolve(process.cwd(), '.forma/rules/guard-core-cycle.cjs'),
    path.resolve(process.cwd(), '.forma/protocol/skills/forma/core/rules/guard-core-cycle.cjs'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0];
}

function rootOf(root) {
  return path.resolve(root || process.env.CLAUDE_PROJECT_DIR || process.cwd());
}

function guardCoreCycle(payload, opts = {}) {
  const call = payload && typeof payload === 'object' ? payload : {};
  const toolName = String(call.tool_name || call.toolName || (call.toolCall && call.toolCall.name) || '');
  if (toolName && toolName !== 'Agent' && toolName !== 'Task' && toolName !== 'invoke_subagent') {
    return { decision: 'allow' };
  }
  const input = (call.tool_input && typeof call.tool_input === 'object' ? call.tool_input : null)
    || (call.toolInput && typeof call.toolInput === 'object' ? call.toolInput : null)
    || (call.toolCall && call.toolCall.args && typeof call.toolCall.args === 'object' ? call.toolCall.args : null)
    || {};
  const subagentType = String(input.subagent_type || input.TypeName || input.role || input.name || '').trim();
  if (!/^core(?:$|[._-])/i.test(subagentType)) {
    return { decision: 'allow' };
  }
  const modPath = opts.guardModule || resolveGuardModule();
  if (!fs.existsSync(modPath)) {
    return { decision: 'allow' };
  }
  const { checkCoreCycleGuard } = require(modPath);
  const prompt = String(input.prompt || input.Prompt || input.description || '');
  const root = rootOf(opts.root);
  return checkCoreCycleGuard({
    toolName: 'invoke_subagent',
    args: { TypeName: subagentType, Prompt: prompt },
    root,
    force: Boolean(opts.force),
    epic: opts.epic || null,
  });
}

function main() {
  let inputData = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => { inputData += chunk; });
  process.stdin.on('end', () => {
    try {
      if (inputData.trim()) {
        const payload = JSON.parse(inputData);
        const result = guardCoreCycle(payload);
        if (result && result.decision === 'deny') {
          process.stdout.write(JSON.stringify({
            hookSpecificOutput: {
              hookEventName: 'PreToolUse',
              permissionDecision: 'deny',
              permissionDecisionReason: result.reason,
            },
          }));
        }
      }
    } catch (err) {
      process.stderr.write('[guard-core-cycle error] ' + err.message + '\n');
    }
    process.exit(0);
  });
}

module.exports = { guardCoreCycle, resolveGuardModule };

if (require.main === module) main();
