#!/usr/bin/env node
'use strict';

/**
 * check-write-safety.cjs - PostToolUse write-safety hook for Antigravity (parity with the
 * Claude adapters check-credentials.sh and check-clean-zone.sh):
 *  - prohibition 15: the just-written file is scanned for credential VALUES by the core
 *    scanner (.forma/board/checks/credentials-zone.cjs --file <path>, installed layout;
 *    the protocol-layout core copy is the fallback). A finding is a STOP: a warning on
 *    stderr naming the file and the finding count, exit 2 - the credential value itself
 *    is never printed (the scanner's own dossier masks values; this hook forwards none
 *    of its output text at all).
 *  - prohibition 16: a write into a clean zone is checked for project traces by
 *    sync-engines.cjs --file <path> (.forma/scripts copy, falling back to .claude/scripts
 *    and the protocol-layout Claude adapter copy). Problems are reported on stderr and never block.
 *
 * Input (Antigravity PostToolUse JSON): { workspacePaths?, toolCall: { name, args } } for
 * write_file, edit_file, replace_file_content, multi_replace_file_content, write_to_file.
 * The Claude payload shape ({ tool_name, tool_input }) is accepted too. Output on stdout:
 * { injectSteps: [] } (the host's PostInvocation-style contract); findings go to stderr.
 * Fail-open: a missing scanner, a missing file or unreadable input exits 0 silently -
 * a broken guard never blocks every write (the Claude *.sh precedent).
 *
 * Module: require('./check-write-safety.cjs') -> { extractTargetPath, runChecks, FILE_TOOLS }
 * Part of the core: carries no project traces (prohibition 16). ASCII only (prohibition 19).
 */

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const FILE_TOOLS = new Set(['write_file', 'edit_file', 'replace_file_content', 'multi_replace_file_content', 'write_to_file']);
const PATH_KEYS = ['targetfile', 'absolutepath', 'filepath', 'file_path', 'targetpath', 'path', 'filename', 'file', 'fileuri', 'uri'];
const NATIVE_BIN_NAME = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';
const NATIVE_SCRUB_TIMEOUT_MS = 5000;

function findNativeBinary(root) {
  if (process.env.FORMA_DISABLE_NATIVE === '1' || !root) return null;
  const candidate = path.join(root, '.forma', 'bin', NATIVE_BIN_NAME);
  try {
    return fs.statSync(candidate).isFile() ? candidate : null;
  } catch {
    return null;
  }
}

function loadCleanZoneHelper(root) {
  const modPath = firstExisting([
    path.join(root, '.forma', 'scripts', 'checks', 'support', 'clean-zone.cjs'),
    path.join(root, '.claude', 'scripts', 'checks', 'support', 'clean-zone.cjs'),
    path.resolve(__dirname, '../../claude/scripts/checks/support/clean-zone.cjs'),
    path.resolve(__dirname, '../../../claude/scripts/checks/support/clean-zone.cjs'),
  ]);
  if (!modPath) return null;
  try {
    const mod = require(modPath);
    if (mod && typeof mod.inCleanZone === 'function' && typeof mod.cleanOwn === 'function') {
      return mod;
    }
  } catch {
    /* fail-open */
  }
  return null;
}

function tryNativeScrubAll(fileAbs, root) {
  const binPath = findNativeBinary(root);
  if (!binPath) return null;
  try {
    const r = spawnSync(binPath, ['scrub', '--mode', 'all', '--file', fileAbs, '--root', root], {
      cwd: root,
      encoding: 'utf8',
      timeout: NATIVE_SCRUB_TIMEOUT_MS,
      windowsHide: true,
    });
    if (!r || r.error || (r.status !== 0 && r.status !== 1) || !r.stdout) return null;
    const parsed = JSON.parse(String(r.stdout).trim());
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      Array.isArray(parsed) ||
      typeof parsed.clean !== 'boolean' ||
      !Array.isArray(parsed.secrets) ||
      !Array.isArray(parsed.clean_zone)
    ) {
      return null;
    }
    const out = { credentialFindings: 0, cleanZoneProblems: [], exitCode: 0 };
    if (!parsed.skipped_allowed_place && parsed.secrets.length > 0) {
      out.credentialFindings = parsed.secrets.length;
      out.exitCode = 2;
    }
    if (parsed.clean_zone.length > 0) {
      const rel = relSlash(fileAbs, root);
      const cz = loadCleanZoneHelper(root);
      if (cz && cz.inCleanZone(rel, cz.cleanOwn(root))) {
        out.cleanZoneProblems = parsed.clean_zone
          .map((f) => rel + ':' + (f.line || 0) + ': [' + (f.kind || 'trace') + '] ' + (f.preview || ''))
          .slice(0, 20);
      }
    }
    return out;
  } catch {
    return null;
  }
}

function normalizeCall(call) {
  const c = call && typeof call === 'object' ? call : {};
  const toolCall = c.toolCall && typeof c.toolCall === 'object' ? c.toolCall : {};
  const args = toolCall.args && typeof toolCall.args === 'object' ? toolCall.args
    : (c.tool_input && typeof c.tool_input === 'object' ? c.tool_input
      : (c.toolInput && typeof c.toolInput === 'object' ? c.toolInput
        : (c.args && typeof c.args === 'object' ? c.args : {})));
  const toolName = String(toolCall.name || c.tool_name || c.toolName || c.name || '');
  return { toolName, args, raw: c };
}

function argByKeys(args, keys) {
  const byLower = new Map();
  for (const [k, v] of Object.entries(args || {})) byLower.set(k.toLowerCase(), v);
  for (const k of keys) {
    const v = byLower.get(k);
    if (typeof v === 'string' && v.trim()) return v;
  }
  return '';
}

/** The file a file-tool call wrote, from every known Antigravity/Claude arg spelling. */
function extractTargetPath(call) {
  const { args } = normalizeCall(call);
  return argByKeys(args, PATH_KEYS);
}

function firstExisting(candidates) {
  for (const c of candidates) {
    try { if (c && fs.existsSync(c)) return c; } catch { /* keep looking */ }
  }
  return null;
}

function credentialsScanner(root) {
  return firstExisting([
    path.join(root, '.forma', 'board', 'checks', 'credentials-zone.cjs'),
    path.resolve(__dirname, '../../.forma/board/checks/credentials-zone.cjs'),
    path.resolve(__dirname, '../../../core/board/checks/credentials-zone.cjs'),
    path.resolve(__dirname, '../../core/board/checks/credentials-zone.cjs'),
  ]);
}

function cleanZoneScanner(root) {
  return firstExisting([
    path.join(root, '.forma', 'scripts', 'sync-engines.cjs'),
    path.join(root, '.claude', 'scripts', 'sync-engines.cjs'),
    path.resolve(__dirname, '../../.forma/scripts/sync-engines.cjs'),
    path.resolve(__dirname, '../../claude/scripts/sync-engines.cjs'),
    path.resolve(__dirname, '../../../claude/scripts/sync-engines.cjs'),
  ]);
}

/** The number of finding lines in a credentials-zone dossier (values stay unprinted). */
function countFindings(stdout) {
  return String(stdout || '').split(/\r?\n/).filter((l) => /^ {2}\S/.test(l)).length;
}

/**
 * Run both checks over one written file. Returns
 *   { credentialFindings: number, cleanZoneProblems: string[], exitCode: 0 | 2 }
 * exitCode 2 only on a credential finding (the STOP); clean-zone problems never block.
 * A missing scanner or a scanner runtime error contributes nothing (fail-open).
 */
function runChecks(fileAbs, root, opts = {}) {
  const hasCustomRunner = typeof opts.runner === 'function';
  if (!hasCustomRunner) {
    const nativeResult = tryNativeScrubAll(fileAbs, root);
    if (nativeResult) return nativeResult;
  }

  const runner = hasCustomRunner ? opts.runner : (script, args) =>
    spawnSync(process.execPath, [script, ...args], { cwd: root, encoding: 'utf8', timeout: 20000, windowsHide: true });
  const out = { credentialFindings: 0, cleanZoneProblems: [], exitCode: 0 };

  const cred = credentialsScanner(root);
  if (cred) {
    let r = null;
    try { r = runner(cred, ['--file', fileAbs]); } catch { r = null; }
    if (r && r.status === 1) {
      out.credentialFindings = Math.max(1, countFindings(r.stdout));
      out.exitCode = 2;
    }
  }

  const clean = cleanZoneScanner(root);
  if (clean) {
    let r = null;
    try { r = runner(clean, ['--file', fileAbs]); } catch { r = null; }
    const text = r && typeof r.stdout === 'string' ? r.stdout.trim() : '';
    if (text) out.cleanZoneProblems = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 20);
  }

  return out;
}

function relSlash(abs, root) {
  const rel = path.relative(root, abs).replace(/\\/g, '/');
  return rel && !rel.startsWith('..') ? rel : path.basename(abs);
}

// ---- PostToolUse hook -----------------------------------------------------------------------------

function main() {
  let input = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (d) => { input += d; });
  process.stdin.on('end', () => {
    let exitCode = 0;
    try {
      const payload = JSON.parse(input || '{}');
      const { toolName } = normalizeCall(payload);
      const root = Array.isArray(payload.workspacePaths) && payload.workspacePaths[0]
        ? path.resolve(String(payload.workspacePaths[0]))
        : path.resolve(process.cwd());
      if (!toolName || FILE_TOOLS.has(toolName.toLowerCase())) {
        const target = extractTargetPath(payload);
        if (target) {
          const abs = path.resolve(root, target);
          if (fs.existsSync(abs)) {
            const result = runChecks(abs, root);
            const rel = relSlash(abs, root);
            if (result.credentialFindings > 0) {
              exitCode = 2;
              process.stderr.write('[check-write-safety] STOP (prohibition 15): credential value outside the allowed'
                + ' places (.env at the root, project/VARS/credentials.md) in ' + rel + ' - ' + result.credentialFindings
                + ' finding(s); the value is not printed. References by name ([[name]] / VARIABLE_NAME) instead of values.\n');
            }
            if (result.cleanZoneProblems.length) {
              process.stderr.write('[check-write-safety] WARNING (prohibition 16): a project trace in a clean zone, ' + rel + ':\n');
              for (const line of result.cleanZoneProblems) process.stderr.write('  ' + line + '\n');
            }
          }
        }
      }
    } catch (err) {
      process.stderr.write('[check-write-safety error] ' + err.message + '\n');
      exitCode = 0; // fail-open: a broken guard never blocks every write
    }
    process.stdout.write(JSON.stringify({ injectSteps: [] }) + '\n');
    process.exit(exitCode);
  });
}

module.exports = { extractTargetPath, runChecks, countFindings, findNativeBinary, tryNativeScrubAll, FILE_TOOLS };

if (require.main === module) main();
