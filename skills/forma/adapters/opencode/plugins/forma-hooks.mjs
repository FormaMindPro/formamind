/**
 * forma-hooks.mjs - Hybrid ESM plugin hook bridge for the OpenCode Harness adapter.
 *
 * Bridges OpenCode plugin lifecycle events:
 *   - tool.execute.before -> PreToolUse  (native forma-core guard fast-path + JS fallback)
 *   - tool.execute.after  -> PostToolUse (native forma-core scrub --mode all + JS fallback)
 *   - session.created     -> SessionStart (start-gate via .forma/i18n/cli.cjs gate)
 *   - message.before      -> UserPromptSubmit (names-context + unlock-delete)
 *   - session.idle        -> Stop (URL-safe stop-names + ledger hooks)
 *
 * Respects FORMA_DISABLE_NATIVE=1 for JS fallback. Never prints secret values.
 * Pure ASCII (prohibition 19), zero project traces (prohibition 16).
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ADAPTER_ID = 'opencode';
const SCRUB_TIMEOUT_MS = 5000;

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

function loadSpendMod() {
  try {
    const p = path.resolve(__dirname, '../scripts/spend.cjs');
    if (fs.existsSync(p)) return require(p);
  } catch { /* ignore */ }
  return null;
}

export function resolveDialect() {
  const requested = String(process.env.FORMA_HOOK_DIALECT || ADAPTER_ID).toLowerCase().trim();
  return core.SUPPORTED_DIALECTS.has(requested) ? requested : 'opencode';
}

export function resolveRoot(payload, opts) {
  return core.resolveRoot(payload, opts);
}

export function findNativeBinary(root) {
  if (process.env.FORMA_DISABLE_NATIVE === '1') return null;
  return core.findNativeBinary(root);
}

export function invokeNativeGuard(binPath, rawInput, root) {
  return core.invokeNativeGuard(binPath, rawInput, root);
}

export function targetFileFromPayload(payload) {
  if (!payload || typeof payload !== 'object') return '';
  const { args } = core.normalizeCall(payload);
  return String(
    args.file_path
    || args.notebook_path
    || args.TargetFile
    || args.targetFile
    || args.Path
    || args.path
    || payload.file
    || ''
  ).trim();
}

export function invokeNativeScrub(binPath, filePath, root) {
  if (!binPath || !filePath) return null;
  const abs = path.resolve(root, filePath);
  if (!fs.existsSync(abs)) return null;
  try {
    const r = spawnSync(
      binPath,
      ['scrub', '--file', abs, '--root', root, '--mode', 'all'],
      {
        cwd: root,
        encoding: 'utf8',
        timeout: SCRUB_TIMEOUT_MS,
        windowsHide: true,
      }
    );
    if (r.error) return null;
    const raw = String(r.stdout || '').trim();
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return { status: r.status, result: parsed, file: abs };
  } catch {
    return null;
  }
}

export function invokeJsDeleteGuard(rawPayload, root) {
  const { toolName, args } = core.normalizeCall(rawPayload);
  const tool = toolName.toLowerCase();
  if (!core.SHELL_TOOLS.has(tool)) return { decision: 'allow' };
  const cmd = String(args.command || args.CommandLine || '');
  if (!cmd) return { decision: 'allow' };

  const candidates = [
    path.join(root, '.forma', 'rules', 'guard-delete.cjs'),
    path.resolve(__dirname, '../../../core/rules/guard-delete.cjs'),
    path.resolve(process.cwd(), '.forma/rules/guard-delete.cjs'),
    path.resolve(process.cwd(), '.forma/protocol/skills/forma/core/rules/guard-delete.cjs'),
  ];
  const rulePath = candidates.find((p) => fs.existsSync(p));
  if (!rulePath) return { decision: 'allow' };
  try {
    const rule = require(rulePath);
    if (typeof rule.checkCommand === 'function') {
      const res = rule.checkCommand(cmd, root, { toolName });
      if (res && res.blocked) {
        return { decision: 'deny', reason: res.reason || 'Blocked protected deletion' };
      }
    }
    return { decision: 'allow' };
  } catch (err) {
    return { decision: 'deny', reason: 'guard-delete fail-closed: ' + err.message };
  }
}

export function dispatch(eventName, payload, opts = {}) {
  const objPayload = (typeof payload === 'object' && payload !== null) ? payload : {};
  const rawInput = typeof payload === 'string' ? payload : JSON.stringify(objPayload);
  const dialect = resolveDialect();
  const root = core.resolveRoot(objPayload, opts);
  const hooksDir = opts.hooksDir || path.resolve(__dirname, '../hooks');
  const normEvent = core.normalizeEvent(eventName);

  if (normEvent === 'PreToolUse') {
    const { toolName } = core.normalizeCall(objPayload);
    const bin = findNativeBinary(root);
    if (bin) {
      const nativeDecision = invokeNativeGuard(bin, rawInput, root);
      if (nativeDecision) {
        if (nativeDecision.decision === 'allow' && typeof core.logGuardPass === 'function') {
          core.logGuardPass(root, dialect, toolName);
        }
        const formatted = core.formatOutput(dialect, 'PreToolUse', nativeDecision);
        return {
          output: JSON.parse(formatted.stdout),
          exitCode: formatted.exitCode || 0,
        };
      }
    }
    // Plugin-mode JS fallback when native binary is disabled/unavailable and no hooks/ dir exists.
    if (!fs.existsSync(path.join(hooksDir, 'guard-delete.cjs'))) {
      const jsDel = invokeJsDeleteGuard(objPayload, root);
      if (jsDel.decision === 'deny') {
        const formatted = core.formatOutput(dialect, 'PreToolUse', jsDel);
        return { output: JSON.parse(formatted.stdout), exitCode: 0 };
      }
      if (core.SHELL_TOOLS.has(toolName.toLowerCase())) {
        if (typeof core.logGuardPass === 'function') core.logGuardPass(root, dialect, toolName);
        const formatted = core.formatOutput(dialect, 'PreToolUse', { decision: 'allow' });
        return { output: JSON.parse(formatted.stdout), exitCode: 0 };
      }
    }
    return core.dispatch('PreToolUse', rawInput, { ...opts, dialect, hooksDir });
  }

  if (normEvent === 'PostToolUse') {
    const warnings = [];
    let exitCode = 0;
    const bin = findNativeBinary(root);
    const target = targetFileFromPayload(objPayload);
    if (bin && target) {
      const scrub = invokeNativeScrub(bin, target, root);
      if (scrub && scrub.result && scrub.result.clean === false) {
        const secretFindings = (scrub.result.secrets && Array.isArray(scrub.result.secrets.findings))
          ? scrub.result.secrets.findings
          : [];
        const czFindings = (scrub.result.clean_zone && Array.isArray(scrub.result.clean_zone.findings))
          ? scrub.result.clean_zone.findings
          : [];
        if (secretFindings.length > 0) {
          exitCode = 2;
          const msg = '[forma-hooks] STOP (prohibition 15): ' + secretFindings.length
            + ' secret finding(s) detected in ' + target + ' (values suppressed).';
          warnings.push(msg);
          process.stderr.write(msg + '\n');
        }
        if (czFindings.length > 0) {
          const msg = '[forma-hooks] WARNING (prohibition 16): ' + czFindings.length
            + ' clean-zone finding(s) in ' + target + '.';
          warnings.push(msg);
          process.stderr.write(msg + '\n');
        }
      }
    }
    const coreRes = core.dispatch('PostToolUse', rawInput, { ...opts, dialect, hooksDir });
    const mergedWarnings = [
      ...warnings,
      ...(coreRes.output && Array.isArray(coreRes.output.warnings) ? coreRes.output.warnings : []),
    ];
    return {
      output: {
        ...(coreRes.output || {}),
        warnings: mergedWarnings,
      },
      exitCode: Math.max(exitCode, coreRes.exitCode || 0),
    };
  }

  if (normEvent === 'Stop' || normEvent === 'PostInvocation') {
    const spendMod = loadSpendMod();
    if (spendMod && typeof spendMod.recordSessionToLedger === 'function') {
      try {
        spendMod.recordSessionToLedger(root, objPayload, opts);
      } catch { /* best-effort telemetry */ }
    }
  }

  return core.dispatch(eventName, rawInput, { ...opts, dialect, hooksDir });
}

export default function createFormaPlugin(ctx = {}) {
  const root = ctx.directory || ctx.cwd || process.cwd();
  return {
    'tool.execute.before': async (input, output) => {
      const merged = { ...(input || {}), args: (output && output.args) || (input && input.args) || {}, cwd: root };
      const res = dispatch('PreToolUse', merged, { root });
      if (res.output && res.output.decision === 'deny') {
        throw new Error(res.output.reason || 'Blocked by FormaMind guard');
      }
      return res.output;
    },
    'tool.execute.after': async (input) => {
      const res = dispatch('PostToolUse', { ...(input || {}), cwd: root }, { root });
      return res.output;
    },
    'session.created': async (input) => {
      try {
        const activeEngineScript = path.join(root, '.forma', 'scripts', 'active-engine.cjs');
        if (fs.existsSync(activeEngineScript)) {
          spawnSync(process.execPath, [activeEngineScript, '--set', 'opencode'], {
            cwd: root,
            stdio: 'ignore',
            timeout: 3000,
            windowsHide: true,
          });
        }
      } catch { /* fail-open */ }
      const res = dispatch('SessionStart', { ...(input || {}), cwd: root }, { root });
      return res.output;
    },
    'message.before': async (input) => {
      const res = dispatch('UserPromptSubmit', { ...(input || {}), cwd: root }, { root });
      return res.output;
    },
    'session.idle': async (input) => {
      const res = dispatch('Stop', { ...(input || {}), cwd: root }, { root });
      return res.output;
    },
  };
}
