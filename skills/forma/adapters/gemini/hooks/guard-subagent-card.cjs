#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

/**
 * PreToolUse hook for Antigravity:
 * Intercepts invoke_subagent, verifies that the call is bound to a valid card (card-NNN)
 * per AGENTS.md §6 ("Any reach to a subagent is tied to a card — no exceptions"),
 * and validates that Run roles follow the catalog convention.
 * Outputs { decision: "deny" | "allow", reason?: string } on stdout.
 */

/** Message from the core dictionary by its English key, fixed ru language (the labels the hook has
 * always printed); English fallback when the dictionary is absent. The hook file runs from the
 * installed layout only, where the dictionary sits two levels up at .forma/i18n. */
function msg(code, params, fallback) {
  try {
    return require('../../.forma/i18n/index.cjs').message(code, params, 'ru');
  } catch {
    return fallback;
  }
}

/** Run role names read dynamically from the on-disk catalogs: the installed layout
 * (.agents/plugins/forma/agents/run/), the template layout (.agents/../agents/run/ next to
 * this hook in the adapters tree), and the project extensions (project/extensions/<x>/agents/run/
 * and project/extensions/<x>/<y>/agents/run/) under the project root when present. The project
 * root is the nearest ancestor holding project/extensions; the installed depth is the fallback.
 * A missing or empty catalog yields an empty list and never throws: the caller then falls back
 * to the plain run- prefix check. */
function catalogRoleNames() {
  const dirs = [
    path.resolve(__dirname, '../plugins/forma/agents/run'),
    path.resolve(__dirname, '../agents/run'),
  ];
  let root = path.resolve(__dirname, '../..');
  let cursor = __dirname;
  for (let i = 0; i < 10; i += 1) {
    if (fs.existsSync(path.join(cursor, 'project', 'extensions'))) { root = cursor; break; }
    const parent = path.dirname(cursor);
    if (parent === cursor) break;
    cursor = parent;
  }
  const extRoot = path.join(root, 'project', 'extensions');
  try {
    for (const first of fs.readdirSync(extRoot, { withFileTypes: true })) {
      if (!first.isDirectory()) continue;
      dirs.push(path.join(extRoot, first.name, 'agents', 'run'));
      try {
        for (const second of fs.readdirSync(path.join(extRoot, first.name), { withFileTypes: true })) {
          if (second.isDirectory()) dirs.push(path.join(extRoot, first.name, second.name, 'agents', 'run'));
        }
      } catch { /* an unreadable extensions bucket is skipped */ }
    }
  } catch { /* no extensions folder: the hook-relative catalogs still apply */ }
  const names = new Set();
  for (const dir of dirs) {
    try {
      for (const file of fs.readdirSync(dir)) {
        if (file.toLowerCase().endsWith('.md')) names.add(file.slice(0, -3).toLowerCase());
      }
    } catch { /* catalog absent: the run- prefix check in the caller still applies */ }
  }
  return [...names];
}

let inputData = '';

process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  inputData += chunk;
});

process.stdin.on('end', () => {
  let decision = { decision: 'allow' };

  try {
    if (inputData.trim()) {
      const payload = JSON.parse(inputData);
      const toolCall = payload.toolCall || {};
      const toolName = toolCall.name || '';
      const toolArgs = toolCall.args || {};

      if (toolName === 'invoke_subagent') {
        const prompt = String(toolArgs.Prompt || '');
        const role = String(toolArgs.Role || '');
        const typeName = String(toolArgs.TypeName || '');

        // 1. A card number (card-NNN) must be named in the prompt or the role
        const cardMatch = (prompt + ' ' + role).match(/\b(card-\d{1,4})\b/i);
        if (!cardMatch) {
          decision = {
            decision: 'deny',
            reason: msg('hook.subagent_no_card', {},
              'Blocked invoke_subagent (AGENTS.md §6): every subagent call (including browser, research, etc.) must be tied to its own card to record the work. If a card already exists, pass "Card: card-NNN" (or "card-NNN") in Prompt or Role and retry. If no card exists yet, ask the user whether to open a task to continue and what to name it, create the card, and retry with its number.'),
          };
        }

        // 2. A Run role must follow the catalog convention (a warning on stderr)
        if (decision.decision === 'allow' && (typeName.toLowerCase() === 'run' || role.toLowerCase().startsWith('run'))) {
          const knownRunRoles = catalogRoleNames();
          const isCatalog = knownRunRoles.some(r => role.toLowerCase().includes(r) || typeName.toLowerCase().includes(r));
          if (!isCatalog && !role.toLowerCase().startsWith('run-')) {
            process.stderr.write(msg('hook.subagent_role_uncataloged', { role },
              `[guard-subagent-card warning] Role "${role}" does not follow the catalog .agents/plugins/forma/agents/run/ (expected: run-site-php, run-image, etc.).`) + '\n');
          }
        }
      }
    }
  } catch (err) {
    process.stderr.write(`[guard-subagent-card error] ${err.message}\n`);
  }

  process.stdout.write(JSON.stringify(decision) + '\n');
});
