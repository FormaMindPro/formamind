#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

/**
 * PreToolUse hook for Antigravity:
 * Intercepts send_message (Recipient, Message).
 * Looks up Recipient (conversationId) in .agents/.ledger/calls.jsonl to check whether it
 * belongs to a live Run subagent tied to a card. Tracks continuations in
 * .agents/.state/continuations.json (keyed by conversationId).
 *
 * Per AGENTS.md section 2 and kit.md ("Return", variant A/B):
 *  - Allows at most 1 written-correction continuation per live Run call (variant A).
 *  - Denies a 2nd send_message to the same Run call, instructing to reassemble via Kit (variant B).
 *  - Non-Run or unknown recipients fail-open (allow).
 *
 * Exports evaluate(payload) for in-process callers (e.g. forma-hook.cjs) and supports
 * CLI stdin -> stdout ({ decision: "deny" | "allow", reason?: string }).
 * Part of the core: carries no project traces (prohibition 16). ASCII only (prohibition 19).
 */

const RUN_NODE_RE = /^run(?:[._-\s]|$)/i;
const CARD_RE = /\b(card-\d{1,4})\b/i;

function resolveRoot(payload) {
  if (payload && Array.isArray(payload.workspacePaths) && payload.workspacePaths.length > 0 && payload.workspacePaths[0]) {
    return path.resolve(String(payload.workspacePaths[0]));
  }
  return path.resolve(process.cwd());
}

function normalizePayload(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const toolCall = p.toolCall && typeof p.toolCall === 'object' ? p.toolCall : {};
  const toolName = String(toolCall.name || p.tool_name || p.toolName || '');
  const toolArgs = toolCall.args && typeof toolCall.args === 'object'
    ? toolCall.args
    : (p.tool_input && typeof p.tool_input === 'object' ? p.tool_input : {});
  return { toolName, toolArgs };
}

/** True when subagentCall metadata identifies a Run subagent. */
function isRunSubagent(subagentCall) {
  if (!subagentCall || typeof subagentCall !== 'object') return false;
  const name = String(subagentCall.name || '').trim();
  const role = String(subagentCall.role || '').trim();
  return RUN_NODE_RE.test(name) || RUN_NODE_RE.test(role);
}

/**
 * Look up conversationId in .agents/.ledger/calls.jsonl.
 * Returns { conversationId, card, role } when it belongs to a Run subagent tied to a card,
 * or null when absent, unreadable, non-Run, or not tied to a card.
 */
function lookupRunCall(root, conversationId) {
  const ledgerFile = path.join(root, '.agents', '.ledger', 'calls.jsonl');
  if (!fs.existsSync(ledgerFile)) return null;

  let content;
  try {
    content = fs.readFileSync(ledgerFile, 'utf8');
  } catch {
    return null;
  }

  let matched = null;
  const lines = content.split(/\r?\n/);
  for (const line of lines) {
    if (!line.trim()) continue;
    try {
      const obj = JSON.parse(line);
      if (obj && obj.conversationId === conversationId && obj.subagentCall) {
        matched = obj;
      }
    } catch { /* skip malformed jsonl line */ }
  }

  if (!matched || !isRunSubagent(matched.subagentCall)) return null;

  const sub = matched.subagentCall;
  const cardSource = [
    String(sub.promptSnippet || ''),
    String(sub.role || ''),
    String(sub.name || ''),
    String(matched.card || ''),
  ].join(' ');
  const cardMatch = cardSource.match(CARD_RE);
  if (!cardMatch) return null;

  return {
    conversationId,
    card: cardMatch[1].toLowerCase(),
    role: String(sub.name || sub.role || 'run'),
  };
}

function readContinuations(stateFile) {
  if (!fs.existsSync(stateFile)) return {};
  try {
    const parsed = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function writeContinuations(stateFile, state) {
  fs.mkdirSync(path.dirname(stateFile), { recursive: true });
  fs.writeFileSync(stateFile, JSON.stringify(state, null, 2) + '\n', 'utf8');
}

/**
 * Evaluate one PreToolUse payload for send_message.
 * Returns { decision: "allow" } or { decision: "deny", reason: string }.
 */
function evaluate(payload) {
  const { toolName, toolArgs } = normalizePayload(payload);
  if (toolName !== 'send_message') {
    return { decision: 'allow' };
  }

  const recipient = String(toolArgs.Recipient || toolArgs.recipient || '').trim();
  if (!recipient) {
    return { decision: 'allow' };
  }

  const root = resolveRoot(payload);
  const runCall = lookupRunCall(root, recipient);
  if (!runCall) {
    return { decision: 'allow' };
  }

  const stateFile = path.join(root, '.agents', '.state', 'continuations.json');
  const state = readContinuations(stateFile);
  const prev = state[recipient];
  const count = prev && typeof prev.count === 'number' ? prev.count : 0;

  if (count >= 1) {
    return {
      decision: 'deny',
      reason: 'Blocked send_message (AGENTS.md section 2, kit.md Return variant A/B): live Run subagent "'
        + recipient + '" (' + runCall.card + ') already used its 1 allowed written-correction continuation. '
        + 'Do not send a second direct message to the same Run call; return the card to Kit to reassemble the assignment (variant B) and dispatch a fresh Run.',
    };
  }

  const now = new Date().toISOString();
  state[recipient] = {
    count: 1,
    card: runCall.card,
    role: runCall.role,
    firstAt: now,
    lastAt: now,
  };
  try {
    writeContinuations(stateFile, state);
  } catch (err) {
    process.stderr.write(`[guard-send-message error] failed to persist continuations state: ${err.message}\n`);
  }

  return { decision: 'allow' };
}

function main() {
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
        decision = evaluate(payload);
      }
    } catch (err) {
      process.stderr.write(`[guard-send-message error] ${err.message}\n`);
    }
    process.stdout.write(JSON.stringify(decision) + '\n');
  });
}

module.exports = {
  evaluate,
  lookupRunCall,
  isRunSubagent,
};

if (require.main === module) main();
