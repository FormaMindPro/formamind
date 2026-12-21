#!/usr/bin/env node
'use strict';

/**
 * guard-delete.cjs - the Claude Code PreToolUse guard of the protected paths (AGENTS.md section 2,
 * prohibition 1). The registry is the one of the protocol: `.forma/rules/protected-paths.json`,
 * read through the common core rulebook `.forma/rules/guard-delete.cjs`. This file keeps no list
 * of its own: it reads the Claude `tool_input` payload, asks the core and turns a refusal into
 * exit code 2 with a message from the core dictionary (no spawn, no shell).
 *
 * stdin: { tool_name, tool_input } (Claude Code PreToolUse JSON); the command is
 * `tool_input.command` (Bash, PowerShell); the older `CommandLine` is read too.
 * Exit: 0 - allow, 2 - deny (the core refused the command). A missing or unreadable core is
 * fail-closed: exit 2 with the reason, because a guard that cannot read the registry must not
 * silently open the zone.
 *
 * Module: require('./guard-delete.cjs') -> { decide, main }
 * ASCII only (prohibition 19).
 */

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const CORE_REL = '../../.forma/rules/guard-delete.cjs';
const I18N_REL = '../../.forma/i18n/index.cjs';
const NATIVE_BIN_NAME = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';
const NATIVE_GUARD_TIMEOUT_MS = 5000;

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

function loadCore(root) {
  const candidates = [
    path.join(__dirname, CORE_REL),
    path.join(rootOf(root), '.forma', 'rules', 'guard-delete.cjs'),
    path.resolve(__dirname, '../../../core/rules/guard-delete.cjs'),
  ];
  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) return require(c);
    } catch {}
  }
  return null;
}

function loadCommandPolicy(root) {
  const candidates = [
    path.join(rootOf(root), '.forma', 'rules', 'command-policy.cjs'),
    path.join(__dirname, '../../.forma/rules/command-policy.cjs'),
    path.resolve(__dirname, '../../../core/rules/command-policy.cjs'),
    path.join(rootOf(root), '.forma', 'protocol', 'skills', 'forma', 'core', 'rules', 'command-policy.cjs'),
  ];
  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) return require(c);
    } catch {}
  }
  return null;
}

/** The core dictionary message; without the dictionary - an English line, never a silent pass. */
function blockText(command, core) {
  try {
    const i18n = require(path.join(__dirname, I18N_REL));
    const text = i18n.message('hook.delete_blocked', { cmd: command }, 'ru');
    if (text && text !== 'hook.delete_blocked') return text;
  } catch {}
  return 'guard-delete: the command looks like a delete or overwrite of a protected path (' + command + '); a protected deletion needs the one-time human phrase (AGENTS.md section 2).';
}

/** The command of the payload: Claude `tool_input.command`, the older `CommandLine`, else null. */
function commandOf(payload) {
  if (!payload || typeof payload !== 'object') return null;
  const input = payload.tool_input;
  if (!input || typeof input !== 'object') return null;
  const command = input.command || input.CommandLine;
  return typeof command === 'string' && command.trim() ? command : null;
}

/**
 * The decision of one payload: { decision: 'allow' } or { decision: 'deny', reason, exitCode: 2 }.
 * The core consumes a one-time unlock marker itself, so the answer already accounts for the phrase.
 */
function decide(payload, root) {
  const command = commandOf(payload);
  const resolvedRoot = rootOf(root);
  if (command) {
    const nativeBin = findNativeBinary(resolvedRoot);
    if (nativeBin) {
      const nativePayload = {
        tool_name: (payload && payload.tool_name) || 'Bash',
        tool_input: { command },
        workspacePaths: [resolvedRoot],
      };
      const nativeDecision = invokeNativeGuard(nativeBin, nativePayload, resolvedRoot);
      if (nativeDecision) {
        if (nativeDecision.decision === 'deny') {
          return {
            decision: 'deny',
            exitCode: 2,
            reason: nativeDecision.reason || blockText(command),
            target: null,
          };
        }
        return { decision: 'allow' };
      }
    }
  }
  const core = loadCore(resolvedRoot);
  if (!core) {
    return {
      decision: 'deny',
      exitCode: 2,
      reason: 'guard-delete: fail-closed - the core rulebook .forma/rules/guard-delete.cjs is not readable, so the deletion guard cannot judge the command.',
    };
  }
  if (!command) return { decision: 'allow' };
  const toolName = (payload && (payload.tool_name || payload.toolName)) || 'Bash';
  const res = core.checkCommand(command, resolvedRoot, { toolName });
  if (res && res.blocked) {
    return { decision: 'deny', exitCode: 2, reason: res.reason || blockText(command, core), target: res.target || null };
  }
  const policy = loadCommandPolicy(resolvedRoot);
  if (policy && typeof policy.checkCdPolicy === 'function') {
    const cd = policy.checkCdPolicy(command, { toolName, engine: 'claude' });
    if (cd && cd.blocked) {
      return { decision: 'deny', exitCode: 2, reason: cd.reason, target: cd.verb || 'cd' };
    }
  }
  return { decision: 'allow' };
}

/** The CLI entry: stdin JSON -> allow (silent, exit 0) or deny (stderr, exit 2). */
function main(argv) {
  let raw = '';
  try {
    raw = fs.readFileSync(0, 'utf8');
  } catch {
    raw = '';
  }
  let payload = null;
  try {
    payload = raw.trim() ? JSON.parse(raw) : null;
  } catch {
    payload = null;
  }
  const verdict = decide(payload, rootOf(null));
  if (verdict.decision === 'deny') {
    process.stderr.write(verdict.reason + '\n');
    process.exitCode = verdict.exitCode || 2;
    return verdict;
  }
  process.exitCode = 0;
  return verdict;
}

module.exports = { decide, main, commandOf, rootOf, findNativeBinary, invokeNativeGuard };

if (require.main === module) main(process.argv.slice(2));
