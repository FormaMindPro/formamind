#!/usr/bin/env node
'use strict';

/**
 * guard-delete.test.cjs - the unified test of the deletion guard (contract 6, AGENTS.md section 2).
 *
 * It holds the registry `.forma/rules/protected-paths.json`, the registry-less fallback of the
 * core rulebook `.forma/rules/guard-delete.cjs` and the fallback of the DSH engine
 * `.dsh/plugins/forma-dashboard/lib/engine/lib/protect.mjs` to one another, and checks the live refusal of
 * the core on the zones the card adds: `.qoder`, `dsh-8.md`, `qoder-8.md`.
 *
 * The test is in-process: run(root) -> { checks, failures }, no spawn, no writes. A one-time
 * unlock marker is never consumed: the command checks run against a throw-away root under the
 * platform temp directory, so a human's armed marker in the project stays untouched.
 *
 * Usage: node .forma/rules/guard-delete.test.cjs [--root <dir>]
 * ASCII only (prohibition 19).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const REGISTRY_REL = '.forma/rules/protected-paths.json';
const CORE_REL = '.forma/rules/guard-delete.cjs';
const DSH_PROTECT_REL = '.dsh/plugins/forma-dashboard/lib/engine/lib/protect.mjs';

const REQUIRED_ROOTS = ['.claude', '.agents', '.codex', '.zcode', '.dsh', '.qoder', '.devtool', '.forma', 'manual', 'living', 'VARS'];
const REQUIRED_FILES = ['AGENTS.md', 'CLAUDE.md', 'PROJECT.md', 'GOAL.md', 'gemini-8.md', 'CODEX-8.md', 'claude-8.md', 'zcode-8.md', 'dsh-8.md', 'qoder-8.md'];
const WRITE_LAW = ['AGENTS.md', 'CLAUDE.md', 'GOAL.md'];
const DSH_REQUIRED_FILES = ['AGENTS.md', 'CLAUDE.md', 'PROJECT.md', 'GOAL.md', 'dsh-8.md', 'qoder-8.md'];

const sameSet = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x) => b.includes(x));
const subset = (a, b) => Array.isArray(a) && Array.isArray(b) && a.every((x) => b.includes(x));

function readJson(root, rel) {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
  } catch {
    return null;
  }
}

/** The DSH engine's fallback lists, taken from the module the host really uses (no spawn, no copy of the list). */
async function dshFallback(root) {
  try {
    const mod = await import(pathToFileURL(path.join(root, DSH_PROTECT_REL)).href);
    return {
      roots: Array.isArray(mod.FALLBACK_PROTECTED_ROOTS) ? [...mod.FALLBACK_PROTECTED_ROOTS] : null,
      files: Array.isArray(mod.FALLBACK_PROTECTED_FILES) ? [...mod.FALLBACK_PROTECTED_FILES] : null,
    };
  } catch (error) {
    return { error: (error && error.message) || String(error) };
  }
}

async function run(root) {
  const dir = path.resolve(root || path.join(__dirname, '..', '..'));
  const checks = [];
  const failures = [];
  const check = (label, ok, detail) => {
    checks.push(label);
    if (!ok) failures.push(label + (detail ? ': ' + detail : ''));
  };

  const registry = readJson(dir, REGISTRY_REL);
  check('registry parses and carries the four arrays', Boolean(registry)
    && Array.isArray(registry.protectedRoots) && Array.isArray(registry.protectedFiles)
    && Array.isArray(registry.protectedPatterns) && Array.isArray(registry.writeProtectedFiles));

  const roots = registry && Array.isArray(registry.protectedRoots) ? registry.protectedRoots : [];
  const files = registry && Array.isArray(registry.protectedFiles) ? registry.protectedFiles : [];
  const patterns = registry && Array.isArray(registry.protectedPatterns) ? registry.protectedPatterns : [];
  const writeFiles = registry && Array.isArray(registry.writeProtectedFiles) ? registry.writeProtectedFiles : [];

  const missingRoots = REQUIRED_ROOTS.filter((zone) => !roots.includes(zone));
  check('registry protectedRoots names every zone', missingRoots.length === 0, 'missing ' + missingRoots.join(', '));
  check('registry protectedRoots has no duplicates', new Set(roots).size === roots.length);
  const missingFiles = REQUIRED_FILES.filter((name) => !files.includes(name));
  check('registry protectedFiles names every law file', missingFiles.length === 0, 'missing ' + missingFiles.join(', '));
  check('registry writeProtectedFiles is the root law and not PROJECT.md', sameSet(writeFiles, WRITE_LAW)
    && !writeFiles.some((name) => String(name).toLowerCase() === 'project.md'), 'got ' + JSON.stringify(writeFiles));

  const badPatterns = patterns.filter((source) => {
    try {
      new RegExp(source);
      return false;
    } catch {
      return true;
    }
  });
  check('registry protectedPatterns compile', patterns.length > 0 && badPatterns.length === 0, badPatterns.join(', '));
  const samples = ['.qoder/engine/qoder-8.md', 'dsh-8.md', 'qoder-8.md'];
  const unregulated = samples.filter((sample) => !patterns.some((source) => new RegExp(source).test(sample)));
  check('registry protectedPatterns close the new names', unregulated.length === 0, unregulated.join(', '));

  let core = null;
  try {
    core = require(path.join(dir, CORE_REL));
  } catch (error) {
    check('core rulebook is readable', false, (error && error.message) || String(error));
  }
  if (core) {
    const fallback = core.FALLBACK_PROTECTED;
    check('core exports FALLBACK_PROTECTED as { roots, files }', Boolean(fallback)
      && Array.isArray(fallback.roots) && Array.isArray(fallback.files));
    const fbRoots = fallback && Array.isArray(fallback.roots) ? fallback.roots : [];
    const fbFiles = fallback && Array.isArray(fallback.files) ? fallback.files : [];
    check('core fallback roots equal the registry roots', sameSet(fbRoots, roots), JSON.stringify(fbRoots));
    check('core fallback files equal the registry files', sameSet(fbFiles, files), JSON.stringify(fbFiles));
    check('core fallback is inside the registry', subset(fbRoots, roots) && subset(fbFiles, files));

    const live = ['.qoder/engine/qoder-8.md', 'dsh-8.md', 'qoder-8.md', 'AGENTS.md', '.dsh/rules/dsh-8.md'];
    const open = live.filter((target) => !core.isProtectedPath(target, dir));
    check('live core refuses the new protected paths', open.length === 0, open.join(', '));

    // A throw-away root: no unlock marker of the project can be consumed by this test.
    const scratch = path.join(os.tmpdir(), 'forma-guard-test-' + process.pid + '-' + Date.now());
    const denied = [
      ['rm -rf .qoder', 'the .qoder zone'],
      ['rm .qoder/engine/qoder-8.md', '.qoder/engine/qoder-8.md'],
      ['Remove-Item .dsh/rules/dsh-8.md -Force', 'dsh-8.md'],
      ['mv AGENTS.md AGENTS.md.bak', 'AGENTS.md'],
    ];
    for (const pair of denied) {
      const res = core.checkCommand(pair[0], scratch);
      check('live core refuses "' + pair[0] + '" (' + pair[1] + ')', Boolean(res && res.blocked), JSON.stringify(res));
    }
    check('live core lets a normal build command pass', Boolean(core.checkCommand('node .dsh/plugins/forma-dashboard/lib/engine/selftest.mjs', scratch))
      && core.checkCommand('node .dsh/plugins/forma-dashboard/lib/engine/selftest.mjs', scratch).blocked === false);
    check('core fallback names the .qoder zone', fbRoots.includes('.qoder'));
    check('core fallback names the section files', fbFiles.includes('dsh-8.md') && fbFiles.includes('qoder-8.md'));
  }

  const dsh = await dshFallback(dir);
  if (dsh.error) {
    check('DSH fallback is readable', false, dsh.error);
  } else {
    check('DSH fallback roots equal the registry roots', sameSet(dsh.roots, roots), JSON.stringify(dsh.roots));
    check('DSH fallback files are inside the registry', subset(dsh.files, files), JSON.stringify(dsh.files));
    const missingDshFiles = DSH_REQUIRED_FILES.filter((name) => !dsh.files.includes(name));
    check('DSH fallback files name the law and the section files', missingDshFiles.length === 0, 'missing ' + missingDshFiles.join(', '));
    check('DSH fallback roots name every zone', REQUIRED_ROOTS.every((zone) => dsh.roots.includes(zone)), JSON.stringify(dsh.roots));
  }

  return { checks: checks.length, failures };
}

function main() {
  const argv = process.argv.slice(2);
  const at = argv.indexOf('--root');
  const root = at >= 0 ? argv[at + 1] : path.join(__dirname, '..', '..');
  return run(root).then((result) => {
    const total = result.checks;
    const failed = result.failures.length;
    for (const failure of result.failures) process.stdout.write('not ok - ' + failure + '\n');
    process.stdout.write('guard-delete.test: ' + (total - failed) + ' passed, ' + failed + ' failed\n');
    process.exitCode = failed ? 1 : 0;
  });
}

module.exports = { run };

if (require.main === module) {
  main().catch((error) => {
    process.stderr.write('guard-delete.test: ' + ((error && error.message) || String(error)) + '\n');
    process.exitCode = 1;
  });
}
