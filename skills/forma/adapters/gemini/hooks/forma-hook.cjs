#!/usr/bin/env node
'use strict';

/**
 * forma-hook.cjs - Unified hook multiplexer for the Gemini (Antigravity) adapter.
 *
 * CLI:
 *   node hooks/forma-hook.cjs <PreToolUse|PostToolUse|PreInvocation|PostInvocation> [--gate-only]
 *
 * Reads the Antigravity JSON payload from stdin and dispatches to the appropriate hook
 * handlers in-process via require() whenever a hook module is safe to load (guarded by
 * require.main === module) and exposes evaluate()/run() or its exported API, falling back
 * safely to child-process spawn for standalone CLI-only hook scripts.
 *
 * Events:
 *   - PreToolUse:
 *       run_command, file write tools, read_file -> native forma-core guard PreToolUse (when installed and not disabled),
 *         falling back seamlessly to JS hooks (guard-delete.cjs / guard-write-boundaries.cjs) on missing binary or error.
 *       run_command (JS fallback) -> guard-delete.cjs (fail-closed) then guard-write-boundaries.cjs (first deny wins)
 *       write_file|edit_file|replace_file_content|multi_replace_file_content|write_to_file|read_file (JS fallback) -> guard-write-boundaries.cjs
 *       invoke_subagent -> guard-core-cycle.cjs then guard-subagent-card.cjs (first deny wins)
 *       send_message -> guard-send-message.cjs (when installed)
 *   - PostToolUse:
 *       file write tools -> check-write-safety.cjs
 *   - PreInvocation:
 *       unlock-delete.cjs + names-context.cjs + Contract 3 start-gate auto-injection (once per conversationId)
 *       Always fail-open ({ injectSteps: [] }, exit 0).
 *   - PostInvocation:
 *       post-invocation.cjs + stop-names.cjs
 *       Always fail-open ({ injectSteps: [] }, exit 0).
 *
 * Clean zone: strictly ASCII (prohibition 19), zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const FILE_TOOLS = new Set([
  'write_file',
  'edit_file',
  'replace_file_content',
  'multi_replace_file_content',
  'write_to_file',
]);

const READ_TOOLS = new Set(['read_file']);

const SHELL_TOOLS = new Set(['run_command', 'bash', 'powershell']);

const NATIVE_BIN_NAME = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';
const NATIVE_GUARD_TIMEOUT_MS = 5000;

const _safeRequireCache = new Map();

/** Resolve workspace root from payload.workspacePaths[0] or process.cwd(). */
function resolveRoot(payload) {
  if (payload && Array.isArray(payload.workspacePaths) && payload.workspacePaths[0]) {
    return path.resolve(String(payload.workspacePaths[0]));
  }
  return path.resolve(process.cwd());
}

/** Extract normalized toolName and args from Antigravity or Claude payload shapes. */
function normalizeCall(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const tc = p.toolCall && typeof p.toolCall === 'object' ? p.toolCall : {};
  const toolName = String(tc.name || p.tool_name || p.toolName || p.name || '').trim();
  const args = tc.args && typeof tc.args === 'object' ? tc.args
    : (p.tool_input && typeof p.tool_input === 'object' ? p.tool_input
      : (p.toolInput && typeof p.toolInput === 'object' ? p.toolInput
        : (p.args && typeof p.args === 'object' ? p.args : {})));
  return { toolName, args };
}

/**
 * True only when the hook file guards its CLI entrypoint with `require.main === module`,
 * so requiring it in-process will not attach top-level stdin listeners.
 */
function canRequireSafely(hookPath) {
  if (_safeRequireCache.has(hookPath)) return _safeRequireCache.get(hookPath);
  let safe = false;
  try {
    if (fs.existsSync(hookPath)) {
      const src = fs.readFileSync(hookPath, 'utf8');
      safe = /\brequire\.main\s*===\s*module\b/.test(src);
    }
  } catch {
    safe = false;
  }
  _safeRequireCache.set(hookPath, safe);
  return safe;
}

/** Require a hook module when safe to load in-process; otherwise return null. */
function tryLoadModule(hookPath) {
  if (!canRequireSafely(hookPath)) return null;
  try {
    return require(hookPath);
  } catch {
    return null;
  }
}

/** Parse the last valid JSON line from hook stdout, or null. */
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

/** Child-process fallback for standalone CLI hook scripts. */
function spawnHook(hookPath, rawInput, root, timeoutMs) {
  const r = spawnSync(process.execPath, [hookPath], {
    input: rawInput,
    encoding: 'utf8',
    cwd: root,
    timeout: timeoutMs || 10000,
    windowsHide: true,
  });
  if (r.stderr) process.stderr.write(r.stderr);
  return {
    ok: !r.error,
    status: r.status,
    error: r.error || null,
    parsed: parseLastJson(r.stdout),
  };
}

// ---- Unlock marker helpers (parity with guard-write-boundaries.cjs) --------------------------------

function unlockMarkerPaths(root) {
  const r = path.resolve(root);
  return [
    path.join(r, '.forma', '.delete-unlock'),
    path.join(r, '.agents', '.state', '.delete-unlock'),
    path.join(r, '.claude', 'hooks', '.delete-unlock'),
    path.join(r, '.zcode', '.state', '.delete-unlock'),
  ];
}

function unlockActive(root) {
  return unlockMarkerPaths(root).some((p) => fs.existsSync(p));
}

function consumeUnlock(root) {
  for (const p of unlockMarkerPaths(root)) {
    if (fs.existsSync(p)) {
      try { fs.unlinkSync(p); } catch { /* ignore race */ }
    }
  }
}

// ---- PreToolUse dispatch ---------------------------------------------------------------------------

/**
 * Invoke a PreToolUse decision hook in-process (evaluate/run/fallback) or via child spawn.
 * Returns { decision: 'allow' | 'deny', reason?: string }.
 */
function invokeDecisionHook(hookName, payload, rawInput, root, opts) {
  const options = opts || {};
  const failClosed = options.failClosed === true;
  const hookPath = path.join(__dirname, hookName);

  if (!fs.existsSync(hookPath)) {
    if (failClosed) {
      return { decision: 'deny', reason: hookName + ' fail-closed: hook script missing' };
    }
    return { decision: 'allow' };
  }

  const mod = tryLoadModule(hookPath);
  if (mod) {
    try {
      const fn = typeof mod.evaluate === 'function' ? mod.evaluate
        : (typeof mod.run === 'function' ? mod.run : null);
      if (fn) {
        const res = fn(payload, { root, rawInput });
        if (res && typeof res.decision === 'string') return res;
      } else if (typeof options.inProcess === 'function') {
        const res = options.inProcess(mod, payload, root);
        if (res && typeof res.decision === 'string') return res;
      }
    } catch (err) {
      process.stderr.write('[forma-hook ' + hookName + ' error] ' + err.message + '\n');
      if (failClosed) {
        return { decision: 'deny', reason: hookName + ' fail-closed: ' + err.message };
      }
      return { decision: 'allow' };
    }
  }

  const child = spawnHook(hookPath, rawInput, root, options.timeout || 10000);
  if (child.parsed && typeof child.parsed.decision === 'string') {
    return child.parsed;
  }
  if (failClosed) {
    const why = child.error ? child.error.message : 'hook returned no decision';
    return { decision: 'deny', reason: hookName + ' fail-closed: ' + why };
  }
  return { decision: 'allow' };
}

function runWriteBoundariesInProcess(mod, payload, root) {
  if (typeof mod.guardWriteBoundaries !== 'function') return null;
  const byMarker = unlockActive(root);
  const byField = payload.sanction === true || payload.sanctioned === true;
  const decision = mod.guardWriteBoundaries(payload, { root, sanctioned: byField || byMarker });
  if (
    decision &&
    decision.decision === 'allow' &&
    byMarker &&
    !byField &&
    typeof mod.writeLawTarget === 'function' &&
    mod.writeLawTarget(payload, { root })
  ) {
    consumeUnlock(root);
  }
  return decision;
}

/**
 * Resolve <root>/.forma/bin/forma-core(.exe) unless FORMA_DISABLE_NATIVE === '1'.
 */
function findNativeBinary(root) {
  if (process.env.FORMA_DISABLE_NATIVE === '1') return null;
  const base = root ? path.resolve(root) : path.resolve(process.cwd());
  const candidate = path.join(base, '.forma', 'bin', NATIVE_BIN_NAME);
  try {
    return fs.statSync(candidate).isFile() ? candidate : null;
  } catch {
    return null;
  }
}

/**
 * Run native `forma-core guard PreToolUse` with JSON payload on stdin.
 * Returns { decision: 'allow' | 'deny', reason?: string } or null on any error.
 */
function invokeNativeGuard(binPath, rawInput, root) {
  try {
    const r = spawnSync(binPath, ['guard', 'PreToolUse'], {
      input: typeof rawInput === 'string' ? rawInput : JSON.stringify(rawInput || {}),
      encoding: 'utf8',
      cwd: root,
      timeout: NATIVE_GUARD_TIMEOUT_MS,
      windowsHide: true,
    });
    if (r.error || r.status !== 0) return null;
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

function handlePreToolUse(payload, rawInput) {
  const root = resolveRoot(payload);
  const { toolName } = normalizeCall(payload);
  const tool = toolName.toLowerCase();
  const inputJson = typeof rawInput === 'string' && rawInput.trim()
    ? rawInput
    : JSON.stringify(payload || {});

  if (SHELL_TOOLS.has(tool) || FILE_TOOLS.has(tool) || READ_TOOLS.has(tool)) {
    const nativeBin = findNativeBinary(root);
    if (nativeBin) {
      const nativeDecision = invokeNativeGuard(nativeBin, inputJson, root);
      if (nativeDecision) return { output: nativeDecision, exitCode: 0 };
    }
  }

  if (SHELL_TOOLS.has(tool)) {
    const delDecision = invokeDecisionHook('guard-delete.cjs', payload, inputJson, root, { failClosed: true });
    if (delDecision.decision === 'deny') return { output: delDecision, exitCode: 0 };

    const boundDecision = invokeDecisionHook('guard-write-boundaries.cjs', payload, inputJson, root, {
      failClosed: false,
      inProcess: runWriteBoundariesInProcess,
    });
    return { output: boundDecision, exitCode: 0 };
  }

  if (FILE_TOOLS.has(tool) || READ_TOOLS.has(tool)) {
    const boundDecision = invokeDecisionHook('guard-write-boundaries.cjs', payload, inputJson, root, {
      failClosed: false,
      inProcess: runWriteBoundariesInProcess,
    });
    return { output: boundDecision, exitCode: 0 };
  }

  if (tool === 'invoke_subagent') {
    const coreDecision = invokeDecisionHook('guard-core-cycle.cjs', payload, inputJson, root, { failClosed: false });
    if (coreDecision.decision === 'deny') return { output: coreDecision, exitCode: 0 };

    const cardDecision = invokeDecisionHook('guard-subagent-card.cjs', payload, inputJson, root, { failClosed: false });
    return { output: cardDecision, exitCode: 0 };
  }

  if (tool === 'send_message') {
    const sendHookPath = path.join(__dirname, 'guard-send-message.cjs');
    if (fs.existsSync(sendHookPath)) {
      const sendDecision = invokeDecisionHook('guard-send-message.cjs', payload, inputJson, root, { failClosed: false });
      return { output: sendDecision, exitCode: 0 };
    }
    return { output: { decision: 'allow' }, exitCode: 0 };
  }

  return { output: { decision: 'allow' }, exitCode: 0 };
}

// ---- PostToolUse dispatch --------------------------------------------------------------------------

function relSlash(abs, root) {
  const rel = path.relative(root, abs).replace(/\\/g, '/');
  return rel && !rel.startsWith('..') ? rel : path.basename(abs);
}

function handlePostToolUse(payload, rawInput) {
  const root = resolveRoot(payload);
  const { toolName } = normalizeCall(payload);
  const tool = toolName.toLowerCase();
  let exitCode = 0;

  if (!tool || FILE_TOOLS.has(tool)) {
    const hookPath = path.join(__dirname, 'check-write-safety.cjs');
    if (fs.existsSync(hookPath)) {
      const mod = tryLoadModule(hookPath);
      if (mod) {
        try {
          const fn = typeof mod.evaluate === 'function' ? mod.evaluate
            : (typeof mod.run === 'function' ? mod.run : null);
          if (fn) {
            const res = fn(payload, { root, rawInput });
            if (res && typeof res.exitCode === 'number') exitCode = res.exitCode;
          } else if (typeof mod.extractTargetPath === 'function' && typeof mod.runChecks === 'function') {
            const target = mod.extractTargetPath(payload);
            if (target) {
              const abs = path.resolve(root, target);
              if (fs.existsSync(abs)) {
                const result = mod.runChecks(abs, root);
                const rel = relSlash(abs, root);
                if (result.credentialFindings > 0) {
                  exitCode = 2;
                  process.stderr.write('[check-write-safety] STOP (prohibition 15): credential value outside the allowed'
                    + ' places (.env at the root, project/VARS/credentials.md) in ' + rel + ' - ' + result.credentialFindings
                    + ' finding(s); the value is not printed. References by name ([[name]] / VARIABLE_NAME) instead of values.\n');
                }
                if (result.cleanZoneProblems && result.cleanZoneProblems.length) {
                  process.stderr.write('[check-write-safety] WARNING (prohibition 16): a project trace in a clean zone, ' + rel + ':\n');
                  for (const line of result.cleanZoneProblems) process.stderr.write('  ' + line + '\n');
                }
              }
            }
          }
        } catch (err) {
          process.stderr.write('[forma-hook check-write-safety error] ' + err.message + '\n');
          exitCode = 0;
        }
      } else {
        const child = spawnHook(hookPath, rawInput, root, 15000);
        if (typeof child.status === 'number' && child.status === 2) exitCode = 2;
      }
    }
  }

  return { output: { injectSteps: [] }, exitCode };
}

// ---- PreInvocation dispatch + Contract 3 start-gate auto-injection ---------------------------------

function collectInjectSteps(hookName, payload, rawInput, root, outSteps) {
  const hookPath = path.join(__dirname, hookName);
  if (!fs.existsSync(hookPath)) return;

  const mod = tryLoadModule(hookPath);
  if (mod) {
    const fn = typeof mod.evaluate === 'function' ? mod.evaluate
      : (typeof mod.run === 'function' ? mod.run : null);
    if (fn) {
      try {
        const res = fn(payload, { root, rawInput });
        if (res && Array.isArray(res.injectSteps)) {
          for (const step of res.injectSteps) outSteps.push(step);
        }
      } catch {
        // fail-open
      }
      return;
    }
  }

  try {
    const child = spawnHook(hookPath, rawInput, root, 10000);
    if (child.parsed && Array.isArray(child.parsed.injectSteps)) {
      for (const step of child.parsed.injectSteps) outSteps.push(step);
    }
  } catch {
    // fail-open
  }
}

function resolveScript(root, name) {
  const candidates = [
    path.join(root, '.forma', 'scripts', name),
    path.join(root, '.claude', 'scripts', name),
    path.join(root, '.agents', 'scripts', name),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function spawnBgScript(scriptPath, args, cwd) {
  if (!scriptPath) return false;
  try {
    spawn(process.execPath, [scriptPath, ...(args || [])], {
      cwd,
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    }).unref();
    return true;
  } catch {
    return false;
  }
}

const BROKER_PRESET_TTL_MS = 6 * 3600 * 1000;

function runBrokerPresetBg(root) {
  try {
    const brokerPreset = resolveScript(root, 'broker-preset.cjs');
    if (!brokerPreset) return false;
    const stateDir = path.join(root, '.agents', '.state');
    const stampPath = path.join(stateDir, 'broker-preset-check.stamp');
    if (fs.existsSync(stampPath)) {
      const age = Date.now() - fs.statSync(stampPath).mtimeMs;
      if (age >= 0 && age < BROKER_PRESET_TTL_MS) return false;
    }
    fs.mkdirSync(stateDir, { recursive: true });
    fs.writeFileSync(stampPath, new Date().toISOString() + '\n', 'utf8');
    return spawnBgScript(brokerPreset, ['--check', '--no-probe', '--json', '--root', root], root);
  } catch {
    return false;
  }
}

/**
 * Contract 3 constructive start-gate auto-injection:
 * Runs once per conversationId (marker in .agents/.state/session-<safeId>.started),
 * executes `node .forma/i18n/cli.cjs gate` (read-only, timeout 3s), and returns a
 * concise { systemMessage } step when the gate emits text. Always fail-open.
 */
function runStartGate(payload, root) {
  try {
    const convId = payload && typeof payload.conversationId === 'string'
      ? payload.conversationId.trim()
      : '';
    if (!convId) return null;

    const safeId = convId.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 120);
    if (!safeId) return null;

    const stateDir = path.join(root, '.agents', '.state');
    const markerPath = path.join(stateDir, 'session-' + safeId + '.started');
    if (fs.existsSync(markerPath)) return null;

    fs.mkdirSync(stateDir, { recursive: true });
    fs.writeFileSync(markerPath, new Date().toISOString() + '\n', 'utf8');

    runBrokerPresetBg(root);

    const cliPath = path.join(root, '.forma', 'i18n', 'cli.cjs');
    if (!fs.existsSync(cliPath)) return null;

    const r = spawnSync(process.execPath, [cliPath, 'gate', '--root', root], {
      cwd: root,
      encoding: 'utf8',
      timeout: 3000,
      windowsHide: true,
    });
    if (r.error || r.status !== 0) return null;

    const text = typeof r.stdout === 'string' ? r.stdout.trim() : '';
    if (!text) return null;

    return { systemMessage: text.slice(0, 2000) };
  } catch {
    return null;
  }
}

function handlePreInvocation(payload, rawInput, opts) {
  const options = opts || {};
  const injectSteps = [];
  try {
    const root = resolveRoot(payload);
    if (!options.gateOnly) {
      collectInjectSteps('unlock-delete.cjs', payload, rawInput, root, injectSteps);
      collectInjectSteps('names-context.cjs', payload, rawInput, root, injectSteps);
    }
    const gateStep = runStartGate(payload, root);
    if (gateStep) injectSteps.push(gateStep);
  } catch {
    // fail-open
  }
  return { output: { injectSteps }, exitCode: 0 };
}

// ---- PostInvocation dispatch -----------------------------------------------------------------------

function runPostInvocationInProcess(mod, payload, root) {
  const ledgerDir = path.join(root, '.agents', '.ledger');
  fs.mkdirSync(ledgerDir, { recursive: true });
  const ledgerFile = path.join(ledgerDir, 'calls.jsonl');

  if (payload.transcriptPath && fs.existsSync(payload.transcriptPath) && typeof mod.recordFromTranscript === 'function') {
    mod.recordFromTranscript(payload.transcriptPath, ledgerFile, payload.conversationId);
  }

  const autoGraphs = resolveScript(root, 'auto-graphs.cjs');
  if (autoGraphs) {
    spawnBgScript(autoGraphs, ['touch'], root);
  } else {
    const resourcesScript = resolveScript(root, 'resources.cjs');
    if (resourcesScript) spawnBgScript(resourcesScript, ['auto', '--no-vision'], root);
  }

  const brokerSync = resolveScript(root, 'broker-sync.cjs');
  if (brokerSync) spawnBgScript(brokerSync, ['--bg', '--ttl-hours', '12'], root);

  const archSync = resolveScript(root, 'archivist-sync.cjs');
  if (archSync) spawnBgScript(archSync, ['--bg', '--event', 'idle'], root);

  runBrokerPresetBg(root);
}

function runStopNamesInProcess(mod, payload, root) {
  if (typeof mod.extractResponseText !== 'function' || typeof mod.findBareCodes !== 'function') return;
  const text = mod.extractResponseText(payload);
  const bare = text ? mod.findBareCodes(text, root) : [];
  if (bare.length) {
    process.stderr.write('[stop-names] bare code without its human name (prohibition 20): '
      + bare.map((b) => b.render || b.code).join(', ') + '\n');
  }
}

function handlePostInvocation(payload, rawInput) {
  try {
    const root = resolveRoot(payload);

    // 1. post-invocation.cjs
    const postPath = path.join(__dirname, 'post-invocation.cjs');
    if (fs.existsSync(postPath)) {
      const mod = tryLoadModule(postPath);
      if (mod) {
        try {
          const fn = typeof mod.evaluate === 'function' ? mod.evaluate
            : (typeof mod.run === 'function' ? mod.run : null);
          if (fn) fn(payload, { root, rawInput });
          else runPostInvocationInProcess(mod, payload, root);
        } catch (err) {
          process.stderr.write('[forma-hook post-invocation error] ' + err.message + '\n');
        }
      } else {
        spawnHook(postPath, rawInput, root, 10000);
      }
    }

    // 2. stop-names.cjs
    const stopPath = path.join(__dirname, 'stop-names.cjs');
    if (fs.existsSync(stopPath)) {
      const mod = tryLoadModule(stopPath);
      if (mod) {
        try {
          const fn = typeof mod.evaluate === 'function' ? mod.evaluate
            : (typeof mod.run === 'function' ? mod.run : null);
          if (fn) fn(payload, { root, rawInput });
          else runStopNamesInProcess(mod, payload, root);
        } catch {
          // fail-open
        }
      } else {
        spawnHook(stopPath, rawInput, root, 10000);
      }
    }
  } catch {
    // fail-open
  }

  return { output: { injectSteps: [] }, exitCode: 0 };
}

// ---- Top-level dispatch ----------------------------------------------------------------------------

function dispatch(eventName, rawInput, opts) {
  let payload = {};
  if (rawInput && rawInput.trim()) {
    try {
      payload = JSON.parse(rawInput);
    } catch {
      if (eventName === 'PreToolUse') {
        return { output: { decision: 'allow' }, exitCode: 0 };
      }
      return { output: { injectSteps: [] }, exitCode: 0 };
    }
  }

  if (eventName === 'PreToolUse') return handlePreToolUse(payload, rawInput || '{}');
  if (eventName === 'PostToolUse') return handlePostToolUse(payload, rawInput || '{}');
  if (eventName === 'PreInvocation') return handlePreInvocation(payload, rawInput || '{}', opts);
  if (eventName === 'PostInvocation') return handlePostInvocation(payload, rawInput || '{}');

  return { output: { injectSteps: [] }, exitCode: 0 };
}

function main() {
  const args = process.argv.slice(2);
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
  findNativeBinary,
  invokeNativeGuard,
  handlePreToolUse,
  handlePostToolUse,
  handlePreInvocation,
  handlePostInvocation,
  runStartGate,
  normalizeCall,
  resolveRoot,
  FILE_TOOLS,
  READ_TOOLS,
  SHELL_TOOLS,
};

if (require.main === module) main();
