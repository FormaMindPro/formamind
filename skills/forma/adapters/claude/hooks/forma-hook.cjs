#!/usr/bin/env node
'use strict';

/**
 * forma-hook.cjs - Unified hook multiplexer delegate for Claude Code.
 * Delegates all event routing to core/scripts/forma-hook-core.cjs with dialect 'claude'.
 *
 * CLI:
 *   node .claude/hooks/forma-hook.cjs <PreToolUse|PostToolUse|UserPromptSubmit|SessionStart|Stop> [--matcher <str>]
 *
 * ASCII only (prohibition 19). Zero project traces (prohibition 16).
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
  return null;
}

const core = loadCore();

function dispatch(eventName, rawInput, opts) {
  if (!core) {
    return { stdout: '', output: { decision: 'allow' }, exitCode: 0 };
  }
  return core.dispatch(eventName, rawInput, {
    ...(opts || {}),
    dialect: 'claude',
    hooksDir: __dirname,
  });
}

function parseArg(args, flag) {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : null;
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--selftest')) {
    if (!core) { process.stderr.write('forma-hook: core multiplexer missing\n'); process.exit(1); }
    core.runSelftest();
    return;
  }
  const eventName = args[0] || '';
  const matcher = parseArg(args, '--matcher') || '';
  const gateOnly = args.includes('--gate-only');

  let inputData = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => { inputData += chunk; });
  process.stdin.on('end', () => {
    let result;
    try {
      result = dispatch(eventName, inputData, { matcher, gateOnly });
    } catch (err) {
      process.stderr.write('[forma-hook claude error] ' + err.message + '\n');
      result = { stdout: '', exitCode: 0 };
    }
    if (result.stdout) process.stdout.write(result.stdout);
    process.exit(result.exitCode || 0);
  });
}

module.exports = { dispatch, loadCore };

if (require.main === module) main();
