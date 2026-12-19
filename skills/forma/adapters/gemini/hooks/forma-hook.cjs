#!/usr/bin/env node
'use strict';

/**
 * forma-hook.cjs - Unified hook multiplexer delegate for the Gemini (Antigravity) adapter.
 * Delegates all event routing to core/scripts/forma-hook-core.cjs with dialect 'gemini'
 * while preserving the legacy module API surface for tests and sibling hooks.
 *
 * CLI:
 *   node hooks/forma-hook.cjs <PreToolUse|PostToolUse|PreInvocation|PostInvocation> [--gate-only]
 *
 * Clean zone: strictly ASCII (prohibition 19), zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');

function loadCore() {
  const candidates = [
    path.resolve(__dirname, '../../.forma/scripts/forma-hook-core.cjs'),
    path.resolve(__dirname, '../../../core/scripts/forma-hook-core.cjs'),
    path.resolve(process.cwd(), '.forma/scripts/forma-hook-core.cjs'),
    path.resolve(process.cwd(), '.forma/protocol/skills/forma/core/scripts/forma-hook-core.cjs'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return require(p);
  }
  throw new Error('core/scripts/forma-hook-core.cjs not found');
}

const core = loadCore();

function wrapResult(eventName, internal) {
  const formatted = core.formatOutput('gemini', eventName, internal);
  let output;
  try { output = JSON.parse(formatted.stdout); } catch { output = { injectSteps: [] }; }
  return { output, exitCode: formatted.exitCode || 0 };
}

function handlePreToolUse(payload, rawInput) {
  const internal = core.handlePreToolUse(payload, rawInput, { dialect: 'gemini', hooksDir: __dirname });
  return wrapResult('PreToolUse', internal);
}

function handlePostToolUse(payload, rawInput) {
  const internal = core.handlePostToolUse(payload, rawInput, { dialect: 'gemini', hooksDir: __dirname });
  return wrapResult('PostToolUse', internal);
}

function handlePreInvocation(payload, rawInput, opts) {
  const internal = core.handlePreInvocation(payload, rawInput, { ...(opts || {}), dialect: 'gemini', hooksDir: __dirname });
  return wrapResult('PreInvocation', internal);
}

function handlePostInvocation(payload, rawInput) {
  const internal = core.handlePostInvocation(payload, rawInput, { dialect: 'gemini', hooksDir: __dirname });
  return wrapResult('PostInvocation', internal);
}

function dispatch(eventName, rawInput, opts) {
  const res = core.dispatch(eventName, rawInput, { ...(opts || {}), dialect: 'gemini', hooksDir: __dirname });
  return { output: res.output, exitCode: res.exitCode || 0 };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--selftest')) { core.runSelftest(); return; }
  const eventName = args[0] || '';
  const gateOnly = args.includes('--gate-only');

  let inputData = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => { inputData += chunk; });
  process.stdin.on('end', () => {
    let result;
    try {
      result = dispatch(eventName, inputData, { gateOnly });
    } catch (err) {
      process.stderr.write('[forma-hook error] ' + err.message + '\n');
      result = eventName === 'PreToolUse'
        ? { output: { decision: 'allow' }, exitCode: 0 }
        : { output: { injectSteps: [] }, exitCode: 0 };
    }
    process.stdout.write(JSON.stringify(result.output) + '\n');
    process.exit(result.exitCode || 0);
  });
}

module.exports = {
  dispatch,
  findNativeBinary: core.findNativeBinary,
  invokeNativeGuard: core.invokeNativeGuard,
  handlePreToolUse,
  handlePostToolUse,
  handlePreInvocation,
  handlePostInvocation,
  runStartGate: core.runStartGate,
  normalizeCall: core.normalizeCall,
  resolveRoot: core.resolveRoot,
  FILE_TOOLS: core.FILE_TOOLS,
  READ_TOOLS: core.READ_TOOLS,
  SHELL_TOOLS: core.SHELL_TOOLS,
};

if (require.main === module) main();
