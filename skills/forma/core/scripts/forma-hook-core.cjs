#!/usr/bin/env node
'use strict';

/**
 * forma-hook-core.cjs - Shared core hook multiplexer for all FormaMind engines.
 *
 * Supports engine output dialects:
 *   - claude   (hookSpecificOutput / exit 2 on PostToolUse credential stop / plain UserPromptSubmit)
 *   - gemini   ({ decision } / { injectSteps })
 *   - zcode    (ZCode { decision } / stderr warnings)
 *   - qoder    (Qoder hookSpecificOutput on deny / plain UserPromptSubmit)
 *   - opencode (OpenCode plugin structured { decision, reason, warnings, injectSteps, additionalContext })
 *
 * CLI:
 *   node .forma/scripts/forma-hook-core.cjs <Event> [--engine <dialect>] [--gate-only] [--matcher <str>]
 *   node .forma/scripts/forma-hook-core.cjs --selftest
 *
 * Events:
 *   PreToolUse | PostToolUse | UserPromptSubmit | PreInvocation | SessionStart | Stop | PostInvocation
 *
 * Clean zone: strictly ASCII (prohibition 19), zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const SUPPORTED_DIALECTS = new Set(['claude', 'gemini', 'zcode', 'qoder', 'opencode']);

const FILE_TOOLS = new Set([
  'write_file',
  'edit_file',
  'replace_file_content',
  'multi_replace_file_content',
  'write_to_file',
  'write',
  'edit',
  'multiedit',
  'notebookedit',
]);

const READ_TOOLS = new Set(['read_file', 'read']);
const SHELL_TOOLS = new Set(['run_command', 'bash', 'powershell']);
const SUBAGENT_TOOLS = new Set(['invoke_subagent', 'agent', 'task']);

const NATIVE_BIN_NAME = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';
const NATIVE_GUARD_TIMEOUT_MS = 5000;
const BROKER_PRESET_TTL_MS = 6 * 3600 * 1000;
const DISPATCHER_SAFE_TTL_MS = 600000;

const _safeRequireCache = new Map();

function normalizeDialect(dialect) {
  const d = String(dialect || 'gemini').toLowerCase().trim();
  return SUPPORTED_DIALECTS.has(d) ? d : 'gemini';
}

function normalizeEvent(eventName) {
  const e = String(eventName || '').trim();
  const low = e.toLowerCase();
  if (low === 'pretooluse') return 'PreToolUse';
  if (low === 'posttooluse') return 'PostToolUse';
  if (low === 'preinvocation') return 'PreInvocation';
  if (low === 'userpromptsubmit') return 'UserPromptSubmit';
  if (low === 'postinvocation') return 'PostInvocation';
  if (low === 'stop') return 'Stop';
  if (low === 'sessionstart') return 'SessionStart';
  return e;
}

/** Resolve workspace root from payload, environment, or cwd. */
function resolveRoot(payload, opts) {
  if (opts && opts.root) return path.resolve(String(opts.root));
  if (payload && Array.isArray(payload.workspacePaths) && payload.workspacePaths[0]) {
    return path.resolve(String(payload.workspacePaths[0]));
  }
  if (payload && typeof payload.cwd === 'string' && payload.cwd.trim()) {
    return path.resolve(payload.cwd.trim());
  }
  if (process.env.CLAUDE_PROJECT_DIR) return path.resolve(process.env.CLAUDE_PROJECT_DIR);
  if (process.env.ZCODE_PROJECT_DIR) return path.resolve(process.env.ZCODE_PROJECT_DIR);
  return path.resolve(process.cwd());
}

/** Extract normalized toolName and args from supported host hook payloads. */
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

function targetFileOf(args) {
  if (!args || typeof args !== 'object') return '';
  return String(
    args.file_path
    || args.notebook_path
    || args.TargetFile
    || args.targetFile
    || args.Path
    || args.path
    || ''
  ).trim();
}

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

function tryLoadModule(hookPath) {
  if (!hookPath || !fs.existsSync(hookPath)) return null;
  if (!canRequireSafely(hookPath)) return null;
  try {
    return require(hookPath);
  } catch {
    return null;
  }
}

function tryLoadCoreRule(root, name) {
  const candidates = [
    path.resolve(__dirname, '..', 'rules', name),
    path.join(root, '.forma', 'rules', name),
    path.join(root, '.forma', 'protocol', 'skills', 'forma', 'core', 'rules', name),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      try { return require(p); } catch { /* try next */ }
    }
  }
  return null;
}

function parseLastJson(stdout) {
  const text = String(stdout || '').trim();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      try { return JSON.parse(lines[i]); } catch { /* continue */ }
    }
    return null;
  }
}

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
    stdout: r.stdout || '',
  };
}

function resolveScript(root, name) {
  const candidates = [
    path.join(root, '.forma', 'scripts', name),
    path.join(root, '.claude', 'scripts', name),
    path.join(root, '.agents', 'scripts', name),
    path.join(root, '.zcode', 'scripts', name),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function resolveHookDir(root, dialect, opts) {
  if (opts && opts.hooksDir) return path.resolve(String(opts.hooksDir));
  const zoneMap = {
    claude: path.join(root, '.claude', 'hooks'),
    gemini: path.join(root, '.agents', 'plugins', 'forma', 'hooks'),
    zcode: path.join(root, '.zcode', 'hooks'),
    qoder: path.join(root, '.qoder', 'engine', 'hooks'),
    opencode: path.join(root, '.opencode', 'hooks'),
  };
  const primary = zoneMap[dialect];
  if (primary && fs.existsSync(primary)) return primary;
  if (dialect === 'gemini') {
    const legacy = path.join(root, '.agents', 'hooks');
    if (fs.existsSync(legacy)) return legacy;
  }
  return primary || path.join(root, '.forma', 'hooks');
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

// ---- Unlock marker helpers -------------------------------------------------------------------------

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

// ---- Native guard helpers --------------------------------------------------------------------------

function loadCoreRuntime(root) {
  const candidates = [
    path.join(__dirname, 'forma-core-runtime.cjs'),
    path.join(root ? path.resolve(root) : path.resolve(process.cwd()), '.forma', 'scripts', 'forma-core-runtime.cjs'),
  ];
  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) return require(c);
    } catch { /* ignore */ }
  }
  return null;
}

function findNativeBinary(root) {
  if (process.env.FORMA_DISABLE_NATIVE === '1') return null;
  const rt = loadCoreRuntime(root);
  if (rt) {
    const wasm = rt.findCoreWasm(root);
    if (wasm) return wasm;
    const bin = rt.findCoreBinary(root);
    if (bin) return bin;
  }
  const base = root ? path.resolve(root) : path.resolve(process.cwd());
  const candidate = path.join(base, '.forma', 'bin', NATIVE_BIN_NAME);
  try {
    return fs.statSync(candidate).isFile() ? candidate : null;
  } catch {
    return null;
  }
}

function invokeNativeGuard(binPath, rawInput, root) {
  try {
    const inputStr = typeof rawInput === 'string' ? rawInput : JSON.stringify(rawInput || {});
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

// ---- Output dialect formatter ----------------------------------------------------------------------

function formatOutput(dialect, eventName, internal) {
  const d = normalizeDialect(dialect);
  const ev = normalizeEvent(eventName);
  const res = internal && typeof internal === 'object' ? internal : {};
  const exitCode = typeof res.exitCode === 'number' ? res.exitCode : 0;

  if (ev === 'PreToolUse') {
    const decision = res.decision === 'deny' ? 'deny' : 'allow';
    const reason = res.reason ? String(res.reason) : '';
    if (d === 'claude') {
      if (decision === 'deny') {
        return {
          stdout: JSON.stringify({
            hookSpecificOutput: {
              hookEventName: 'PreToolUse',
              permissionDecision: 'deny',
              permissionDecisionReason: reason || 'denied by forma-hook-core',
            },
          }) + '\n',
          exitCode: 0,
        };
      }
      return { stdout: '', exitCode: 0 };
    }
    if (d === 'qoder') {
      if (decision === 'deny') {
        return {
          stdout: JSON.stringify({
            hookSpecificOutput: {
              hookEventName: 'PreToolUse',
              permissionDecision: 'deny',
              permissionDecisionReason: reason || 'denied by forma-hook-core',
            },
          }) + '\n',
          exitCode: 0,
        };
      }
      return { stdout: JSON.stringify({ decision: 'allow' }) + '\n', exitCode: 0 };
    }
    if (d === 'opencode') {
      const out = { decision };
      if (reason) out.reason = reason;
      if (Array.isArray(res.warnings) && res.warnings.length) out.warnings = res.warnings;
      return { stdout: JSON.stringify(out) + '\n', exitCode: 0 };
    }
    // gemini and zcode
    const out = reason ? { decision, reason } : { decision };
    return { stdout: JSON.stringify(out) + '\n', exitCode: 0 };
  }

  if (ev === 'PostToolUse') {
    const warnings = Array.isArray(res.warnings) ? res.warnings : [];
    if (d === 'gemini') {
      return { stdout: JSON.stringify({ injectSteps: res.injectSteps || [] }) + '\n', exitCode };
    }
    if (d === 'zcode') {
      return { stdout: JSON.stringify({ decision: 'allow' }) + '\n', exitCode };
    }
    if (d === 'opencode') {
      return { stdout: JSON.stringify({ decision: exitCode === 2 ? 'deny' : 'allow', warnings }) + '\n', exitCode };
    }
    // claude / qoder
    if (res.jsonOutput) {
      return { stdout: JSON.stringify(res.jsonOutput) + '\n', exitCode };
    }
    return { stdout: '', exitCode };
  }

  if (ev === 'SessionStart') {
    const ctx = typeof res.additionalContext === 'string' ? res.additionalContext : '';
    const sysMsg = typeof res.systemMessage === 'string' ? res.systemMessage : '';
    if (d === 'gemini') {
      const steps = ctx ? [{ systemMessage: ctx }] : [];
      return { stdout: JSON.stringify({ injectSteps: steps }) + '\n', exitCode: 0 };
    }
    if (d === 'opencode') {
      return { stdout: JSON.stringify({ systemMessage: sysMsg, additionalContext: ctx }) + '\n', exitCode: 0 };
    }
    // claude / qoder / zcode
    if (sysMsg || ctx) {
      const payload = {};
      if (sysMsg) payload.systemMessage = sysMsg;
      if (ctx) {
        payload.hookSpecificOutput = {
          hookEventName: 'SessionStart',
          additionalContext: ctx,
        };
      }
      return { stdout: JSON.stringify(payload) + '\n', exitCode: 0 };
    }
    return { stdout: '', exitCode: 0 };
  }

  if (ev === 'UserPromptSubmit' || ev === 'PreInvocation') {
    const injectSteps = Array.isArray(res.injectSteps) ? res.injectSteps : [];
    const text = typeof res.text === 'string' ? res.text : '';
    if (d === 'gemini') {
      return { stdout: JSON.stringify({ injectSteps }) + '\n', exitCode: 0 };
    }
    if (d === 'opencode') {
      return { stdout: JSON.stringify({ injectSteps, text }) + '\n', exitCode: 0 };
    }
    // claude / qoder / zcode
    return { stdout: text ? text + '\n' : '', exitCode: 0 };
  }

  if (ev === 'Stop' || ev === 'PostInvocation') {
    if (d === 'gemini') {
      return { stdout: JSON.stringify({ injectSteps: [] }) + '\n', exitCode: 0 };
    }
    if (d === 'opencode') {
      const warnings = Array.isArray(res.warnings) ? res.warnings : [];
      return { stdout: JSON.stringify({ warnings, injectSteps: [] }) + '\n', exitCode: 0 };
    }
    return { stdout: '', exitCode: 0 };
  }

  return { stdout: JSON.stringify({ injectSteps: [] }) + '\n', exitCode };
}

// ---- Tool usage logger (replaces tool-usage.sh without bash/jq) ------------------------------------

function resolveToolUsageLogPath(root) {
  const override = String(process.env.FORMA_TOOL_USAGE_LOG || '').trim();
  if (override === '0' || override.toLowerCase() === 'none') return null;
  if (override) return path.resolve(override);
  if (process.env.NODE_TEST_CONTEXT) {
    const tmpBases = [os.tmpdir()];
    if (process.env.FORMA_TEST_TMP) tmpBases.push(process.env.FORMA_TEST_TMP);
    const normRoot = path.resolve(root).toLowerCase();
    const inTmp = tmpBases.some((b) => normRoot.startsWith(path.resolve(b).toLowerCase()));
    if (!inTmp) {
      const testBase = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
        ? process.env.FORMA_TEST_TMP
        : os.tmpdir();
      return path.join(testBase, 'forma-test-tool-usage.log');
    }
  }
  return path.join(root, '.forma', 'dashboard', 'tool-usage.log');
}

function appendToolUsage(payload, root) {
  try {
    const logPath = resolveToolUsageLogPath(root);
    if (!logPath) return;
    const dashDir = path.dirname(logPath);
    if (!fs.existsSync(dashDir)) fs.mkdirSync(dashDir, { recursive: true });
    if (!fs.existsSync(logPath)) {
      fs.appendFileSync(logPath, [
        '# Tool log by node - written by forma-hook-core.cjs',
        '# on every PreToolUse, append-only. Summary: tool-usage.cjs',
        '#',
        '# Format: YYYY-MM-DDTHH:MM \u00b7 node \u00b7 agent_id \u00b7 tool_name',
        '# Node `session` - a call of the shared session (no agent_type in the input).',
        '# Node `!ERROR` - the hook itself broke; the tool field holds the reason.',
      ].join('\n') + '\n', 'utf8');
    }
    const ts = new Date().toISOString().slice(0, 16);
    const p = payload && typeof payload === 'object' ? payload : {};
    const agentType = String(p.agent_type || 'session').trim() || 'session';
    const agentId = String(p.agent_id || '-').trim() || '-';
    const { toolName, args } = normalizeCall(p);
    if (!toolName) {
      fs.appendFileSync(logPath, ts + ' \u00b7 !ERROR \u00b7 ' + agentId + ' \u00b7 no tool_name in the input\n', 'utf8');
      return;
    }
    let filePath = targetFileOf(args);
    if (!filePath && typeof args.command === 'string') {
      const m = new RegExp('(?:project|\\.' + ['cl', 'aude'].join('') + '|\\.forma|\\.devtool)/[^\\s"\';|&<>`]+').exec(args.command);
      if (m) filePath = m[0];
    }
    if (filePath) {
      filePath = filePath.replace(/\\/g, '/').replace(/[\r\n]/g, '');
      const base = path.basename(root);
      const marker = '/' + base + '/';
      const idx = filePath.indexOf(marker);
      if (idx >= 0) filePath = filePath.slice(idx + marker.length);
      fs.appendFileSync(logPath, ts + ' \u00b7 ' + agentType + ' \u00b7 ' + agentId + ' \u00b7 ' + toolName + ' \u00b7 ' + filePath + '\n', 'utf8');
      return;
    }
    fs.appendFileSync(logPath, ts + ' \u00b7 ' + agentType + ' \u00b7 ' + agentId + ' \u00b7 ' + toolName + '\n', 'utf8');
  } catch {
    // Never block on logging error
  }
}

// ---- PreToolUse dispatch ---------------------------------------------------------------------------

function invokeDecisionHook(hooksDir, hookName, payload, rawInput, root, opts) {
  const options = opts || {};
  const failClosed = options.failClosed === true;
  const hookPath = path.join(hooksDir, hookName);

  if (!fs.existsSync(hookPath)) {
    if (failClosed) {
      return { decision: 'deny', reason: hookName + ' fail-closed: hook script missing' };
    }
    return { decision: 'allow' };
  }

  const mod = tryLoadModule(hookPath);
  if (mod) {
    try {
      if (typeof options.inProcess === 'function') {
        const res = options.inProcess(mod, payload, root);
        if (res && typeof res.decision === 'string') return res;
      } else {
        const fn = typeof mod.evaluate === 'function' ? mod.evaluate
          : (typeof mod.run === 'function' ? mod.run : null);
        if (fn) {
          const res = fn(payload, { root, rawInput });
          if (res && typeof res.decision === 'string') return res;
        }
      }
    } catch (err) {
      process.stderr.write('[forma-hook-core ' + hookName + ' error] ' + err.message + '\n');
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

function handleClaudePreToolUse(payload, rawInput, root, hooksDir) {
  const { toolName, args } = normalizeCall(payload);
  const tool = toolName.toLowerCase();

  // 1. Append tool-usage log in-process (replaces bash tool-usage.sh)
  appendToolUsage(payload, root);

  // 2. guard-core-cycle (for Agent / Task / invoke_subagent)
  if (SUBAGENT_TOOLS.has(tool)) {
    const coreCycleMod = tryLoadModule(path.join(hooksDir, 'guard-core-cycle.cjs'));
    if (coreCycleMod && typeof coreCycleMod.guardCoreCycle === 'function') {
      try {
        const res = coreCycleMod.guardCoreCycle(payload, { root });
        if (res && res.decision === 'deny') return res;
      } catch { /* fail-open */ }
    } else {
      const rule = tryLoadCoreRule(root, 'guard-core-cycle.cjs');
      if (rule && typeof rule.checkCoreCycleGuard === 'function') {
        try {
          const subType = String(args.subagent_type || args.TypeName || args.role || args.name || '').trim();
          if (/^core(?:$|[._-])/i.test(subType)) {
            const res = rule.checkCoreCycleGuard({
              toolName: 'invoke_subagent',
              args: { TypeName: subType, Prompt: String(args.prompt || args.Prompt || args.description || '') },
              root,
            });
            if (res && res.decision === 'deny') return res;
          }
        } catch { /* fail-open */ }
      }
    }
  }

  // 3. guard-run-boundaries
  const rbMod = tryLoadModule(path.join(hooksDir, 'guard-run-boundaries.cjs'));
  if (rbMod && typeof rbMod.guardRunBoundaries === 'function') {
    try {
      const res = rbMod.guardRunBoundaries(payload, { root });
      if (res && res.decision === 'deny') return res;
    } catch { /* fail-open */ }
  }

  // 4. guard-kit-scope
  const ksMod = tryLoadModule(path.join(hooksDir, 'guard-kit-scope.cjs'));
  if (ksMod && typeof ksMod.guardKitScope === 'function') {
    try {
      const res = ksMod.guardKitScope(payload, { root });
      if (res && res.decision === 'deny') return res;
    } catch { /* fail-open */ }
  }

  // 5. guard-delete (fail-closed)
  const delMod = tryLoadModule(path.join(hooksDir, 'guard-delete.cjs'));
  if (delMod && typeof delMod.decide === 'function') {
    try {
      const res = delMod.decide(payload, root);
      if (res && res.decision === 'deny') return res;
    } catch (err) {
      return { decision: 'deny', reason: 'guard-delete fail-closed: ' + err.message };
    }
  } else if (SHELL_TOOLS.has(tool)) {
    const coreDel = tryLoadCoreRule(root, 'guard-delete.cjs');
    const cmd = String(args.command || args.CommandLine || '');
    if (coreDel && typeof coreDel.checkCommand === 'function' && cmd) {
      const res = coreDel.checkCommand(cmd, root, { toolName });
      if (res && res.blocked) return { decision: 'deny', reason: res.reason || 'blocked protected deletion' };
    }
  }

  // 6. guard-cards (Write | Edit on .devtool/features/)
  if (tool === 'write' || tool === 'edit') {
    const gcPath = path.join(hooksDir, 'guard-cards.lib.cjs');
    if (fs.existsSync(gcPath)) {
      try {
        const { guardCards } = require(gcPath);
        const fp = targetFileOf(args);
        if (fp && /\/\.devtool\/features(\/|$)/.test(fp.replace(/\\/g, '/'))) {
          const exists = fs.existsSync(path.resolve(root, fp));
          const verdict = guardCards({ tool_name: tool === 'write' ? 'Write' : 'Edit', tool_input: args }, exists);
          if (verdict !== 'allow') {
            return {
              decision: 'deny',
              reason: verdict === 'deny-handmade'
                ? 'A card is created only by the script: node .forma/board/new-card.cjs (the law \u00a76) - a hand-made file lands outside the epic/label machine.'
                : 'The edit breaks the card form (the law \u00a76): status outside backlog|todo|in-progress|review|done, or a labels line with not exactly one goal-*/more than one route-N.',
            };
          }
        }
      } catch { /* fail-open */ }
    }
  }

  return { decision: 'allow' };
}

function handlePreToolUse(payload, rawInput, opts) {
  const dialect = normalizeDialect(opts && opts.dialect);
  const root = resolveRoot(payload, opts);
  const hooksDir = resolveHookDir(root, dialect, opts);
  const { toolName } = normalizeCall(payload);
  const tool = toolName.toLowerCase();
  const inputJson = typeof rawInput === 'string' && rawInput.trim()
    ? rawInput
    : JSON.stringify(payload || {});

  if (dialect === 'claude') {
    return handleClaudePreToolUse(payload, inputJson, root, hooksDir);
  }

  appendToolUsage(payload, root);

  // Native guard fast-path for gemini / zcode / qoder / opencode
  if (SHELL_TOOLS.has(tool) || FILE_TOOLS.has(tool) || READ_TOOLS.has(tool)) {
    const nativeBin = findNativeBinary(root);
    if (nativeBin) {
      const nativeDecision = invokeNativeGuard(nativeBin, inputJson, root);
      if (nativeDecision) return nativeDecision;
    }
  }

  if (SHELL_TOOLS.has(tool)) {
    const delDecision = invokeDecisionHook(hooksDir, 'guard-delete.cjs', payload, inputJson, root, { failClosed: true });
    if (delDecision.decision === 'deny') return delDecision;

    return invokeDecisionHook(hooksDir, 'guard-write-boundaries.cjs', payload, inputJson, root, {
      failClosed: false,
      inProcess: runWriteBoundariesInProcess,
    });
  }

  if (FILE_TOOLS.has(tool) || READ_TOOLS.has(tool)) {
    return invokeDecisionHook(hooksDir, 'guard-write-boundaries.cjs', payload, inputJson, root, {
      failClosed: false,
      inProcess: runWriteBoundariesInProcess,
    });
  }

  if (SUBAGENT_TOOLS.has(tool)) {
    const coreDecision = invokeDecisionHook(hooksDir, 'guard-core-cycle.cjs', payload, inputJson, root, { failClosed: false });
    if (coreDecision.decision === 'deny') return coreDecision;
    return invokeDecisionHook(hooksDir, 'guard-subagent-card.cjs', payload, inputJson, root, { failClosed: false });
  }

  if (tool === 'send_message') {
    const sendHookPath = path.join(hooksDir, 'guard-send-message.cjs');
    if (fs.existsSync(sendHookPath)) {
      return invokeDecisionHook(hooksDir, 'guard-send-message.cjs', payload, inputJson, root, { failClosed: false });
    }
    return { decision: 'allow' };
  }

  return { decision: 'allow' };
}

// ---- PostToolUse dispatch --------------------------------------------------------------------------

function relSlash(abs, root) {
  const rel = path.relative(root, abs).replace(/\\/g, '/');
  return rel && !rel.startsWith('..') ? rel : path.basename(abs);
}

function runClaudePostToolUse(payload, root) {
  const { args } = normalizeCall(payload);
  const file = targetFileOf(args);
  const norm = file.replace(/\\/g, '/');
  const warnings = [];
  let exitCode = 0;
  let jsonOutput = null;

  if (!file) return { warnings, exitCode: 0, jsonOutput: null };

  // 1. credentials-zone (prohibition 15, fail-closed exit 2)
  const credCheck = path.join(root, '.forma', 'board', 'checks', 'credentials-zone.cjs');
  if (fs.existsSync(credCheck)) {
    const r = spawnSync(process.execPath, [credCheck, '--file', file], {
      cwd: root,
      encoding: 'utf8',
      timeout: 10000,
      windowsHide: true,
    });
    if (r.status === 1) {
      const msg = String(r.stderr || r.stdout || '').trim();
      if (msg) {
        process.stderr.write(msg + '\n');
        warnings.push(msg);
      }
      exitCode = 2;
    }
  }

  // 2. check-card (on .devtool/features/*.md)
  if (/\.devtool\/features\/[^/]+\.md$/i.test(norm)) {
    const boardCheck = path.join(root, '.forma', 'board', 'check-board.cjs');
    const cliPath = path.join(root, '.forma', 'i18n', 'cli.cjs');
    if (fs.existsSync(boardCheck)) {
      const id = path.basename(norm, '.md');
      const r = spawnSync(process.execPath, [boardCheck, id], {
        cwd: root,
        encoding: 'utf8',
        timeout: 15000,
        windowsHide: true,
      });
      const problems = String((r.stdout || '') + (r.stderr || '')).trim();
      if (problems) {
        warnings.push(problems);
        if (fs.existsSync(cliPath)) {
          const fmt = spawnSync(process.execPath, [cliPath, 'hook-output', 'PostToolUse', 'hook.card_failed_user', 'hook.card_failed_agent'], {
            cwd: root,
            input: problems,
            encoding: 'utf8',
            timeout: 5000,
            windowsHide: true,
          });
          const parsed = parseLastJson(fmt.stdout);
          if (parsed) jsonOutput = parsed;
        }
      }
    }
  }

  // 3. sync-extensions (on project/extensions/)
  if (/project\/extensions\//i.test(norm)) {
    const extScript = path.join(root, '.forma', 'extensions', 'extensions.cjs');
    if (fs.existsSync(extScript)) {
      spawnSync(process.execPath, [extScript, 'sync'], {
        cwd: root,
        stdio: 'ignore',
        timeout: 15000,
        windowsHide: true,
      });
    }
  }

  // 4. auto-graphs touch
  const ignoredGraph = /(\.forma\/living\/graphs\/|\.forma\/dashboard\/\.cache\/|node_modules\/|project\/cards\/[^/]+\/work\/|project\/work\/)/i.test(norm);
  const relevantGraph = new RegExp('(\\.devtool/features/|/project/|/\\.' + ['cl', 'aude'].join('') + '/|/\\.forma/manual/)', 'i').test('/' + norm.replace(/^\/+/, ''));
  if (!ignoredGraph && relevantGraph) {
    const ag = resolveScript(root, 'auto-graphs.cjs');
    if (ag) {
      spawnBgScript(ag, ['touch', file], root);
    }
  }

  // 5. check-clean-zone (prohibition 16)
  const syncScript = path.join(root, '.claude', 'scripts', 'sync-engines.cjs');
  const cliPath = path.join(root, '.forma', 'i18n', 'cli.cjs');
  if (fs.existsSync(syncScript)) {
    const r = spawnSync(process.execPath, [syncScript, '--file', file], {
      cwd: root,
      encoding: 'utf8',
      timeout: 10000,
      windowsHide: true,
    });
    const problems = String(r.stdout || '').trim();
    if (problems) {
      warnings.push(problems);
      if (!jsonOutput && fs.existsSync(cliPath)) {
        const fmt = spawnSync(process.execPath, [cliPath, 'hook-output', 'PostToolUse', 'hook.clean_zone_user', 'hook.clean_zone_agent'], {
          cwd: root,
          input: problems,
          encoding: 'utf8',
          timeout: 5000,
          windowsHide: true,
        });
        const parsed = parseLastJson(fmt.stdout);
        if (parsed) jsonOutput = parsed;
      }
    }
  }

  return { warnings, exitCode, jsonOutput };
}

function handlePostToolUse(payload, rawInput, opts) {
  const dialect = normalizeDialect(opts && opts.dialect);
  const root = resolveRoot(payload, opts);
  const hooksDir = resolveHookDir(root, dialect, opts);
  const { toolName } = normalizeCall(payload);
  const tool = toolName.toLowerCase();

  if (dialect === 'claude') {
    return runClaudePostToolUse(payload, root);
  }

  let exitCode = 0;
  const warnings = [];
  if (!tool || FILE_TOOLS.has(tool)) {
    const hookPath = path.join(hooksDir, 'check-write-safety.cjs');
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
                  const msg = '[check-write-safety] STOP (prohibition 15): credential value outside allowed places in '
                    + rel + ' - ' + result.credentialFindings + ' finding(s); value not printed.';
                  process.stderr.write(msg + '\n');
                  warnings.push(msg);
                }
                if (result.cleanZoneProblems && result.cleanZoneProblems.length) {
                  const hdr = '[check-write-safety] WARNING (prohibition 16): a project trace in a clean zone, ' + rel + ':';
                  process.stderr.write(hdr + '\n');
                  warnings.push(hdr);
                  for (const line of result.cleanZoneProblems) {
                    process.stderr.write('  ' + line + '\n');
                    warnings.push(line);
                  }
                }
              }
            }
          }
        } catch (err) {
          process.stderr.write('[forma-hook-core check-write-safety error] ' + err.message + '\n');
          exitCode = 0;
        }
      } else {
        const child = spawnHook(hookPath, rawInput, root, 15000);
        if (typeof child.status === 'number' && child.status === 2) exitCode = 2;
      }
    }
  }

  return { warnings, exitCode, injectSteps: [] };
}

// ---- PreInvocation / UserPromptSubmit dispatch -----------------------------------------------------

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
  const dialect = normalizeDialect(options.dialect);
  const root = resolveRoot(payload, options);
  const injectSteps = [];
  let text = '';

  try {
    if (!options.gateOnly) {
      const unlockRule = tryLoadCoreRule(root, 'unlock-delete.cjs');
      if (unlockRule && typeof unlockRule.evaluate === 'function') {
        try {
          unlockRule.evaluate(payload, { engine: dialect, root });
        } catch { /* fail-open */ }
      }
      const namesRule = tryLoadCoreRule(root, 'names-context.cjs');
      if (namesRule && typeof namesRule.evaluate === 'function') {
        try {
          const res = namesRule.evaluate(payload, { root });
          if (res && res.text) text = res.text;
          if (res && Array.isArray(res.injectSteps)) {
            for (const step of res.injectSteps) injectSteps.push(step);
          }
        } catch { /* fail-open */ }
      }
    }
    if (dialect === 'gemini') {
      const gateStep = runStartGate(payload, root);
      if (gateStep) injectSteps.push(gateStep);
    }
  } catch {
    // fail-open
  }

  return { injectSteps, text, exitCode: 0 };
}

// ---- SessionStart dispatch (Claude / multi-engine) -------------------------------------------------

function handleSessionStart(payload, opts) {
  const options = opts || {};
  const root = resolveRoot(payload, options);
  const matcher = String(options.matcher || payload.source || 'startup').toLowerCase();
  const isStartup = matcher === 'startup' || !matcher;
  const ctxParts = [];
  let systemMessage = '';

  const runCli = (script, args, timeout) => {
    try {
      if (!script || !fs.existsSync(script)) return '';
      const r = spawnSync(process.execPath, [script, ...(args || [])], {
        cwd: root,
        encoding: 'utf8',
        timeout: timeout || 5000,
        windowsHide: true,
      });
      return r.status === 0 ? String(r.stdout || '').trim() : '';
    } catch { return ''; }
  };

  // 1. check-ready (startup, resume, clear, compact)
  const cyc = resolveScript(root, 'cycle-status.cjs');
  if (cyc) {
    const out = runCli(cyc, [], 5000);
    if (out) ctxParts.push(out);
  }
  const cliPath = path.join(root, '.forma', 'i18n', 'cli.cjs');
  if (fs.existsSync(cliPath)) {
    for (const cmd of ['demo-tick', 'gate', 'ready', 'backlog-line']) {
      const out = runCli(cliPath, [cmd], 5000);
      if (out) ctxParts.push(out);
    }
  }

  if (isStartup) {
    // 2. check-dashboard (ensure-running.js)
    const ensureDash = path.join(root, '.forma', 'dashboard', 'ensure-running.js');
    if (fs.existsSync(ensureDash)) {
      const out = runCli(ensureDash, [], 5000);
      if (out) ctxParts.push(out);
    }

    // 3. intent-start (intent.md + intent-session-start.md + graph digest + bg sync)
    try {
      const read = (p) => { try { return fs.readFileSync(p, 'utf8'); } catch { return ''; } };
      const role = read(path.join(root, '.claude', 'agents', 'intent.md')).replace(/^---[\s\S]*?---\r?\n/, '');
      const start = read(path.join(root, '.claude', 'agents', 'on-demand', 'intent-session-start.md'));
      const port = (() => {
        try { return require(path.join(root, '.forma', 'dashboard', 'port.cjs')).DEFAULT_PORT; } catch { return 5050; }
      })();
      const url = 'http://localhost:' + port + '/';
      let i18nText = (code) => code;
      try {
        const i18n = require(path.join(root, '.forma', 'i18n', 'index.cjs'));
        const lang = i18n.projectLang(root);
        i18nText = (code, params) => i18n.message(code, params, lang);
      } catch { /* fallback */ }
      const gq = resolveScript(root, 'graph-query.cjs');
      const digest = gq ? runCli(gq, ['digest'], 10000) : '';
      const bs = resolveScript(root, 'broker-sync.cjs');
      if (bs) spawnBgScript(bs, ['--bg', '--ttl-hours', '12'], root);
      const as = resolveScript(root, 'archivist-sync.cjs');
      if (as) spawnBgScript(as, ['--bg', '--event', 'idle'], root);
      runBrokerPresetBg(root);
      systemMessage = i18nText('hook.dashboard_link', { url });
      if (role || start || digest) {
        ctxParts.push(i18nText('hook.intent_context', { url }) + '\n\n' + role + '\n\n' + start + (digest ? '\n\n' + digest : ''));
      }
    } catch { /* fail-open */ }

    // 4. check-thresholds-gate
    try {
      const tdPath = path.join(root, '.forma', 'board', 'checks', 'thresholds-declared.cjs');
      if (fs.existsSync(tdPath)) {
        const r = require(tdPath).runProject({ root });
        if (!r || !r.ready) {
          ctxParts.push('STOP START is active (AGENTS.md \u00a73): the thresholds and the nine goals are not declared in project/config/PROJECT.md \u2014 offer the human the standard parameters (skill project-setup) and verify node .forma/board/checks/thresholds-declared.cjs --project before opening a cycle; a request meanwhile becomes a card and waits in backlog.');
        }
      }
    } catch (e) {
      ctxParts.push('STOP START probe failed: ' + String((e && e.message) || e).slice(0, 160));
    }

    // 5. ram-disk-status
    try {
      const ramLib = path.join(root, '.claude', 'hooks', 'ram-disk-status.lib.cjs');
      if (fs.existsSync(ramLib)) {
        const { readStatus } = require(ramLib);
        readStatus((line) => { if (line) ctxParts.push(line); });
      }
    } catch { /* fail-open */ }
  }

  return {
    systemMessage,
    additionalContext: ctxParts.filter(Boolean).join('\n\n'),
    exitCode: 0,
  };
}

// ---- PostInvocation / Stop dispatch ----------------------------------------------------------------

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

  try {
    const boardDispatcher = resolveScript(root, 'board-dispatcher.cjs');
    if (boardDispatcher) {
      const livingDir = path.join(root, '.forma', 'living');
      const stampPath = path.join(livingDir, 'dispatcher-safe.stamp');
      let shouldRun = true;
      if (fs.existsSync(stampPath)) {
        const age = Date.now() - fs.statSync(stampPath).mtimeMs;
        if (age >= 0 && age < DISPATCHER_SAFE_TTL_MS) shouldRun = false;
      }
      if (shouldRun) {
        fs.mkdirSync(livingDir, { recursive: true });
        fs.writeFileSync(stampPath, new Date().toISOString() + '\n', 'utf8');
        spawnBgScript(boardDispatcher, ['--run-safe', '--json'], root);
      }
    }
  } catch {
    // fail-open
  }
}

function handlePostInvocation(payload, rawInput, opts) {
  const options = opts || {};
  const dialect = normalizeDialect(options.dialect);
  const root = resolveRoot(payload, options);
  const hooksDir = resolveHookDir(root, dialect, options);
  const warnings = [];

  try {
    if (dialect === 'gemini') {
      const postPath = path.join(hooksDir, 'post-invocation.cjs');
      if (fs.existsSync(postPath)) {
        const mod = tryLoadModule(postPath);
        if (mod) {
          try {
            const fn = typeof mod.evaluate === 'function' ? mod.evaluate
              : (typeof mod.run === 'function' ? mod.run : null);
            if (fn) fn(payload, { root, rawInput });
            else runPostInvocationInProcess(mod, payload, root);
          } catch (err) {
            process.stderr.write('[forma-hook-core post-invocation error] ' + err.message + '\n');
          }
        } else {
          spawnHook(postPath, rawInput, root, 10000);
        }
      }
    }

    const stopRule = tryLoadCoreRule(root, 'stop-names.cjs');
    if (stopRule && typeof stopRule.evaluate === 'function') {
      const res = stopRule.evaluate(payload, { engine: dialect, root });
      if (res && res.warning) warnings.push(res.warning);
    }

    // Auto-record [FORMA_TRACE] payloads when through-line audit is active (fail-open, deduplicated).
    try {
      const traceScript = [
        path.join(root, '.forma', 'scripts', 'forma-trace.cjs'),
        path.join(__dirname, 'forma-trace.cjs'),
      ].find((p) => fs.existsSync(p));
      if (traceScript) {
        const ft = require(traceScript);
        if (ft && typeof ft.isTraceActive === 'function' && ft.isTraceActive(root)) {
          const textCand = [
            payload && payload.last_assistant_message,
            payload && payload.response,
            payload && payload.output,
            payload && payload.message,
          ].find((v) => typeof v === 'string' && v.includes('[FORMA_TRACE]'));
          if (textCand && typeof ft.extractTracePayload === 'function' && ft.extractTracePayload(textCand)) {
            const nodeName = (payload && (payload.agent_name || payload.role || payload.node)) || 'Intent';
            const convId = (payload && (payload.conversationId || payload.session_id || payload.subagent_id)) || '';
            const cardRef = (payload && payload.card) || null;
            const dedupKey = convId ? `hook:${dialect}:${convId}:${textCand.slice(-64)}` : null;
            ft.recordNodeTrace({
              root,
              node: nodeName,
              card: cardRef,
              engine: dialect,
              response: textCand,
              agentId: convId || null,
              dedupKey,
            });
          }
        }
      }
    } catch {
      // fail-open
    }
  } catch {
    // fail-open
  }

  return { warnings, injectSteps: [], exitCode: 0 };
}

// ---- Top-level dispatch ----------------------------------------------------------------------------

function dispatch(eventName, rawInput, opts) {
  const options = opts || {};
  const dialect = normalizeDialect(options.dialect);
  const ev = normalizeEvent(eventName);

  let payload = {};
  if (typeof rawInput === 'object' && rawInput !== null) {
    payload = rawInput;
    rawInput = JSON.stringify(rawInput);
  } else if (rawInput && String(rawInput).trim()) {
    try {
      payload = JSON.parse(String(rawInput));
    } catch {
      const fallback = ev === 'PreToolUse' ? { decision: 'allow', exitCode: 0 } : { injectSteps: [], exitCode: 0 };
      const formatted = formatOutput(dialect, ev, fallback);
      return { output: parseLastJson(formatted.stdout) || { decision: 'allow' }, stdout: formatted.stdout, exitCode: formatted.exitCode };
    }
  }

  let internal;
  if (ev === 'PreToolUse') internal = handlePreToolUse(payload, rawInput || '{}', { ...options, dialect });
  else if (ev === 'PostToolUse') internal = handlePostToolUse(payload, rawInput || '{}', { ...options, dialect });
  else if (ev === 'PreInvocation' || ev === 'UserPromptSubmit') internal = handlePreInvocation(payload, rawInput || '{}', { ...options, dialect });
  else if (ev === 'PostInvocation' || ev === 'Stop') internal = handlePostInvocation(payload, rawInput || '{}', { ...options, dialect });
  else if (ev === 'SessionStart') internal = handleSessionStart(payload, { ...options, dialect });
  else internal = { injectSteps: [], exitCode: 0 };

  const formatted = formatOutput(dialect, ev, internal);
  const parsedOutput = parseLastJson(formatted.stdout)
    || (ev === 'PreToolUse' ? { decision: internal.decision || 'allow' } : { injectSteps: [] });

  return {
    internal,
    output: parsedOutput,
    stdout: formatted.stdout,
    exitCode: formatted.exitCode,
  };
}

// ---- Selftest --------------------------------------------------------------------------------------

function runSelftest() {
  const assert = require('node:assert/strict');
  let passed = 0;

  // 1. Dialect formatting for PreToolUse deny
  for (const dialect of ['claude', 'gemini', 'zcode', 'qoder', 'opencode']) {
    const f = formatOutput(dialect, 'PreToolUse', { decision: 'deny', reason: 'test-deny' });
    const parsed = JSON.parse(f.stdout);
    if (dialect === 'claude' || dialect === 'qoder') {
      assert.equal(parsed.hookSpecificOutput.permissionDecision, 'deny');
      assert.equal(parsed.hookSpecificOutput.permissionDecisionReason, 'test-deny');
    } else {
      assert.equal(parsed.decision, 'deny');
      assert.equal(parsed.reason, 'test-deny');
    }
    passed += 1;
  }

  // 2. Dialect formatting for PreToolUse allow
  const cAllow = formatOutput('claude', 'PreToolUse', { decision: 'allow' });
  assert.equal(cAllow.stdout, '');
  const gAllow = JSON.parse(formatOutput('gemini', 'PreToolUse', { decision: 'allow' }).stdout);
  assert.equal(gAllow.decision, 'allow');
  const oAllow = JSON.parse(formatOutput('opencode', 'PreToolUse', { decision: 'allow' }).stdout);
  assert.equal(oAllow.decision, 'allow');
  passed += 3;

  // 3. Dialect formatting for UserPromptSubmit / PreInvocation
  const gPrompt = JSON.parse(formatOutput('gemini', 'PreInvocation', { injectSteps: [{ systemMessage: 'hi' }], text: 'hi' }).stdout);
  assert.equal(gPrompt.injectSteps[0].systemMessage, 'hi');
  const cPrompt = formatOutput('claude', 'UserPromptSubmit', { injectSteps: [{ systemMessage: 'hi' }], text: 'hi' });
  assert.equal(cPrompt.stdout, 'hi\n');
  const qPrompt = formatOutput('qoder', 'UserPromptSubmit', { text: 'qoder-msg' });
  assert.equal(qPrompt.stdout, 'qoder-msg\n');
  const oPrompt = JSON.parse(formatOutput('opencode', 'UserPromptSubmit', { injectSteps: [], text: 'oc-msg' }).stdout);
  assert.equal(oPrompt.text, 'oc-msg');
  passed += 4;

  // 4. normalizeCall handles all payload shapes
  assert.equal(normalizeCall({ toolCall: { name: 'run_command', args: { CommandLine: 'ls' } } }).toolName, 'run_command');
  assert.equal(normalizeCall({ tool_name: 'Write', tool_input: { file_path: 'a.txt' } }).toolName, 'Write');
  assert.equal(normalizeCall({ toolName: 'edit', toolInput: { path: 'b.txt' } }).toolName, 'edit');
  passed += 3;

  process.stdout.write('forma-hook-core selftest: ok (' + passed + ' assertions across 5 dialects)\n');
}

function parseArg(args, flag) {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : null;
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--selftest')) {
    runSelftest();
    return;
  }

  const eventName = args[0] || '';
  const dialect = parseArg(args, '--engine') || 'gemini';
  const gateOnly = args.includes('--gate-only');
  const matcher = parseArg(args, '--matcher') || '';

  let inputData = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => { inputData += chunk; });
  process.stdin.on('end', () => {
    let result;
    try {
      result = dispatch(eventName, inputData, { dialect, gateOnly, matcher });
    } catch (err) {
      process.stderr.write('[forma-hook-core error] ' + err.message + '\n');
      const fallback = formatOutput(dialect, eventName, normalizeEvent(eventName) === 'PreToolUse'
        ? { decision: 'allow', exitCode: 0 }
        : { injectSteps: [], exitCode: 0 });
      result = { stdout: fallback.stdout, exitCode: fallback.exitCode };
    }
    if (result.stdout) process.stdout.write(result.stdout);
    process.exit(result.exitCode || 0);
  });
}

module.exports = {
  dispatch,
  formatOutput,
  findNativeBinary,
  invokeNativeGuard,
  handlePreToolUse,
  handlePostToolUse,
  handlePreInvocation,
  handlePostInvocation,
  handleSessionStart,
  runStartGate,
  normalizeCall,
  normalizeDialect,
  normalizeEvent,
  resolveRoot,
  runSelftest,
  SUPPORTED_DIALECTS,
  FILE_TOOLS,
  READ_TOOLS,
  SHELL_TOOLS,
  SUBAGENT_TOOLS,
};

if (require.main === module) main();
