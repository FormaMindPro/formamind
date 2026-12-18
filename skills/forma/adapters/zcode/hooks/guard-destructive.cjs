#!/usr/bin/env node
'use strict';

/**
 * guard-destructive.cjs - PreToolUse / Bash: the destructive-command and boundary guard of ZCode.
 *
 * Fast-path: delegates to native `.forma/bin/forma-core(.exe) guard PreToolUse` when installed
 * and `FORMA_DISABLE_NATIVE !== '1'`, covering deletion, write-law, write-cards, run-boundaries,
 * kit-scope, PreToolUse credentials, and direct external agent CLI checks in one native pass.
 * On missing binary, disable flag, timeout, non-zero exit, or invalid JSON output, falls back
 * transparently to `.forma/rules/guard-delete.cjs` (fail-closed) plus `guard-write-boundaries.cjs`.
 *
 * The host's contract (zcode-8.md, "Host facts"): exit 0 - the call proceeds, exit 2 - the call is
 * denied and stderr comes back to the model as permissionDecisionReason. An unreadable input or a
 * missing core is fail-closed: a guard that cannot read its rulebook does not pass anything.
 *
 * --selftest runs the guard's decisions on fixtures (both JS fallback and native fast-path when
 * present) and the one-time marker round trip; nothing on disk outside a temporary directory is touched.
 *
 * Strictly ASCII (prohibition 19). Zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const wb = require('./guard-write-boundaries.cjs');

const MARKER = path.join('.zcode', '.state', '.delete-unlock');
const FALLBACK = 'Blocked by the guard-delete hook: the command looks like deleting or overwriting a protected path.';

function findRoot(start) {
  let dir = path.resolve(start || process.cwd());
  for (;;) {
    if (fs.existsSync(path.join(dir, '.forma', 'rules', 'guard-delete.cjs'))) return dir;
    const up = path.dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

function loadCore(root) {
  const file = path.join(root, '.forma', 'rules', 'guard-delete.cjs');
  if (!fs.existsSync(file)) return null;
  const core = require(file);
  return core && typeof core.checkCommand === 'function' ? core : null;
}

function message(root, command) {
  try {
    const i18n = require(path.join(root, '.forma', 'i18n', 'index.cjs'));
    const text = i18n.message('hook.delete_blocked', { cmd: command }, i18n.projectLang(root));
    if (text && text !== 'hook.delete_blocked') return text;
  } catch { /* no catalog - the English line below */ }
  return FALLBACK;
}

function deny(text) {
  process.stderr.write(text + '\n');
  process.exit(2);
}

function normalizePayload(payload, command) {
  const base = payload && typeof payload === 'object' ? Object.assign({}, payload) : {};
  const hasToolName = Boolean(
    base.tool_name
    || base.toolName
    || base.name
    || (base.toolCall && typeof base.toolCall === 'object' && base.toolCall.name)
  );
  if (!hasToolName && command) {
    base.tool_name = 'Bash';
    if (!base.tool_input && !base.toolInput && !base.args) {
      base.tool_input = { command };
    }
  }
  return base;
}

function selftest() {
  const root = findRoot(__dirname);
  const check = (name, ok) => {
    if (ok) return 0;
    process.stderr.write('guard-destructive selftest: ' + name + '\n');
    return 1;
  };
  let failed = 0;
  if (!root) {
    process.stderr.write('guard-destructive selftest: the project root was not found from ' + __dirname + '\n');
    process.exit(1);
  }
  const core = loadCore(root);
  if (!core) deny('guard-destructive selftest: .forma/rules/guard-delete.cjs does not export checkCommand');

  const blocked = ['rm -rf .forma/rules', 'rm -rf .claude', 'mv .zcode/agents elsewhere', 'git clean -fdx'];
  const allowed = ['rm -rf build', 'git status', 'node .zcode/tests/test-zcode-adapter.cjs', 'echo "rm -rf .forma"'];
  for (const cmd of blocked) failed += check('must block: ' + cmd, core.checkCommand(cmd, root).blocked === true);
  for (const cmd of allowed) failed += check('must allow: ' + cmd, core.checkCommand(cmd, root).blocked === false);

  // Verify native fast-path parity when installed and not disabled.
  const bin = wb.findNativeBinary(root);
  if (bin) {
    for (const cmd of blocked) {
      const d = wb.invokeNativeGuard(bin, { cwd: root, tool_name: 'Bash', tool_input: { command: cmd } }, root);
      failed += check('native must block: ' + cmd, d !== null && d.decision === 'deny');
    }
    for (const cmd of allowed) {
      const d = wb.invokeNativeGuard(bin, { cwd: root, tool_name: 'Bash', tool_input: { command: cmd } }, root);
      failed += check('native must allow: ' + cmd, d !== null && d.decision === 'allow');
    }
    const wl = wb.invokeNativeGuard(bin, { cwd: root, tool_name: 'Write', tool_input: { file_path: 'AGENTS.md', content: 'x' } }, root);
    failed += check('native must block write-law AGENTS.md', wl !== null && wl.decision === 'deny');
  }

  // The one-time marker of this zone: written where the listener writes it, consumed by the core on the
  // first protected hit, and a second hit is blocked again. A temporary root keeps the project untouched.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'zcode-guard-'));
  try {
    if (typeof core.unlockDeletion !== 'function') {
      failed += check('the core exports unlockDeletion', false);
    } else {
      const marker = core.unlockDeletion(tmp, MARKER);
      failed += check('the marker lands in the zone', marker === path.join(tmp, MARKER) && fs.existsSync(marker));
      const first = core.checkCommand('rm -rf .claude/x', tmp);
      failed += check('one protected hit passes after the phrase', first.blocked === false && first.unblockedByPhrase === true);
      failed += check('the marker is consumed by that hit', !fs.existsSync(marker));
      failed += check('the next hit is blocked again', core.checkCommand('rm -rf .claude/x', tmp).blocked === true);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  if (failed) process.exit(1);
  console.log('guard-destructive selftest: ok' + (bin ? ' (native+js)' : ' (js-only)'));
}

function main() {
  if (process.argv.includes('--selftest')) return selftest();

  let raw = '';
  try {
    raw = fs.readFileSync(0, 'utf8');
  } catch (error) {
    deny('guard-destructive fail-closed: the hook input is unreadable: ' + error.message);
  }
  if (!String(raw).trim()) deny('guard-destructive fail-closed: empty hook input');

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch (error) {
    deny('guard-destructive fail-closed: the hook input is not JSON: ' + error.message);
  }

  const toolInput = payload.tool_input || payload.toolInput || (payload.toolCall && payload.toolCall.args) || {};
  const toolName = String(payload.tool_name || payload.toolName || (payload.toolCall && payload.toolCall.name) || '');
  const command = typeof toolInput.command === 'string'
    ? toolInput.command
    : (typeof toolInput.CommandLine === 'string' ? toolInput.CommandLine : '');
  const isFileOrReadTool = wb.FILE_TOOLS.has(toolName.toLowerCase()) || wb.READ_TOOLS.has(toolName.toLowerCase());
  if (!isFileOrReadTool && !command.trim()) process.exit(0); // nothing to judge

  const start = payload.cwd
    || (Array.isArray(payload.workspacePaths) && payload.workspacePaths[0])
    || process.env.ZCODE_PROJECT_DIR
    || process.cwd();
  const root = findRoot(start);
  if (!root) deny('guard-destructive fail-closed: the project root was not found from ' + start);

  const normalized = normalizePayload(payload, command);

  // Native fast-path (disabled via FORMA_DISABLE_NATIVE=1); transparent JS fallback on any failure.
  const nativeBin = wb.findNativeBinary(root);
  if (nativeBin) {
    const nativeDecision = wb.invokeNativeGuard(nativeBin, normalized, root);
    if (nativeDecision) {
      if (nativeDecision.decision === 'deny') {
        deny(nativeDecision.reason || message(root, command));
      }
      process.exit(0);
    }
  }

  // JS fallback: fail-closed deletion guard for shell commands, then boundary guard.
  if (!isFileOrReadTool) {
    const core = loadCore(root);
    if (!core) deny('guard-destructive fail-closed: .forma/rules/guard-delete.cjs does not export checkCommand');

    let verdict;
    try {
      verdict = core.checkCommand(command, root);
    } catch (error) {
      deny('guard-destructive fail-closed: the rulebook did not answer: ' + error.message);
    }
    if (verdict && verdict.blocked) {
      deny(message(root, command) + (verdict.target ? ' [' + verdict.target + ']' : ''));
    }
  }

  const byMarker = wb.unlockActive(root);
  const byField = normalized.sanction === true || normalized.sanctioned === true;
  const bound = wb.guardWriteBoundaries(normalized, { root, sanctioned: byField || byMarker });
  if (bound && bound.decision === 'allow' && byMarker && !byField && wb.writeLawTarget(normalized, { root })) {
    wb.consumeUnlock(root);
  }
  if (bound && bound.decision === 'deny') {
    deny(bound.reason || FALLBACK);
  }
  process.exit(0);
}

main();
