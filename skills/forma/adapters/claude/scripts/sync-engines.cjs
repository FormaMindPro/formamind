#!/usr/bin/env node
'use strict';

/**
 * sync-engines.cjs - the deterministic check and synchronization of the rules
 * between Claude Code (.claude/ + .claude/rules/claude-8.md), Google Antigravity (.agents/ + .agents/rules/gemini-8.md)
 * and Codex (.codex/ + CODEX-8.md).
 *
 * Claude and Gemini are reconciled by text - their roles are equal by content. Codex reads
 * the canonical Claude text by an executable reference, so what is checked is the reference,
 * the construction and the availability of the skills mirror (see checks/codex.cjs).
 *
 * Purpose:
 *   1. Check the roles' parity without a manual file-by-file comparison.
 *   2. Check the root rules' construction: AGENTS.md - the only source, both wrapper files import it
 *      and hold no copy of §1-7 of their own (two rules texts no longer need comparing - the text is one).
 *   3. Give an instant status for the SessionStart hooks (check-ready.sh) and the intent-housekeeping procedure.
 *
 * Usage:
 *   node .claude/scripts/sync-engines.cjs [--check] [--zones-only|--rules-only] [--diff] [--quiet] [--file <path>]
 *   node .claude/scripts/sync-engines.cjs --apply [--dry-run] [--active-only]
 *   node .claude/scripts/sync-engines.cjs --selftest
 *   node .claude/scripts/sync-engines.cjs --help
 *
 * Flags:
 *   --check    (the default) Reconcile the file pairs and print the status. Code 0 - parity, 1 - drift.
 *   --zones-only, --rules-only
 *              Check only the root rules, the engine zones, the role parity and the adapter
 *              conformance. The project board registry - cards, card materials and the
 *              `.agents/.ledger` spend lines - is skipped: its findings are project data, not a
 *              broken install, so install integrity stays green on a project whose board has them.
 *              The two names are the same mode.
 *   --selftest The self-test of the registry checks that carry one (export selftest()): the rigs run in
 *              a temp directory of the OS. Code 0 - all rigs green, 1 - a red one or no self-tests.
 *   --diff     Show the diverging lines for the files where drift was found.
 *   --quiet    Print the single status line only (handy for hooks).
 *   --file     One file (the clean zones hook): a project trace - into the output, exit 0 always; outside the zone - silence.
 *   --apply    Generate `.agents/plugins/forma/agents/` from `.claude/agents/` (the node roles and
 *              on-demand) by the rules of `checks/support/gen-gemini-roles.cjs`. Idempotent: with
 *              no change in the source a re-run writes nothing. The frontmatter (model/effort/
 *              tools/skills) is untouched - it is an engineering choice per the engine, not generated.
 *              Code 0 - applied (or already in sync), 1 - there is a `problem` (a new file without
 *              the destination's frontmatter, a one-time manual edit needed).
 *   --dry-run  With `--apply`: show what would be written, without writing.
 *   --active-only
 *              With `--apply`: resolve the active engine via `.forma/scripts/active-engine.cjs` (or
 *              `FORMA_ENGINE`). Only regenerate `.agents/plugins/forma/agents/` when the active
 *              engine is `gemini`; otherwise skip cleanly with exit 0 so non-active engine zones
 *              stay untouched.
 *
 * What is checked: the core's integrity (the law, the manual, the economy module and its conformance
 * test) and every installed engine adapter - by its own economy-contract conformance test. An adapter
 * without a test ("not ready") is named an info note, not a violation; the Claude<->Gemini roles parity
 * and the .codex/ construction are also info notes only.
 *
 * The checks - a registry in checks/index.cjs: one check - one file, the script only runs them in a circle.
 *
 * Printed labels come from the core dictionary: English key in code, ru value as data.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const i18n = require('../../.forma/i18n/index.cjs');
const msg = (code, params) => i18n.message(code, params, 'ru');

// The template copy runs only from an installed project: every require of the shared code (the script
// itself and the checks/ registry) is built for the install depth and converges on one root <__dirname/../..>.
// No install - an intelligible exit on an engine's copy instead of a MODULE_NOT_FOUND stack.
const ROOT = path.resolve(__dirname, '../..');
const checksLib = ['.forma/dashboard/lib/checks.cjs', 'dashboard/lib/checks.cjs']
  .map((rel) => path.join(ROOT, rel))
  .find((abs) => fs.existsSync(abs));
if (!checksLib) {
  process.stderr.write(msg('sync-engines.template_copy_only'));
  process.exit(1);
}
const { runChecks } = require(checksLib);
const rulesLib = require(path.join(path.dirname(checksLib), 'rules.cjs'));
const CHECKS = require('./checks/index.cjs');
// The board registry is project data (cards, their material folders, the `.agents/.ledger` spend lines).
// Its findings never mean the install is broken: `--zones-only` runs every other check - the root rules,
// the engine zones and the adapter conformance - so an install integrity gate can be green while the
// board is read and printed by its own check.
const BOARD_IDS = (() => {
  try {
    const board = require('../../.forma/board/checks/index.cjs');
    return new Set((Array.isArray(board) ? board : []).map((c) => c && c.id).filter(Boolean));
  } catch { return new Set(); }
})();
const scopedChecks = (zonesOnly) => (zonesOnly ? CHECKS.filter((c) => !BOARD_IDS.has(c.id)) : CHECKS);
const { cleanOwn, inCleanZone, scanCleanFile } = require('./checks/support/clean-zone.cjs');
const parity = require('./checks/support/role-parity.cjs');
const geminiGen = require('./checks/support/gen-gemini-roles.cjs');

const NL = String.fromCharCode(10);

// The checks the reconciliation runs in a circle - in checks/index.cjs. The info notes (not violations) a check lays
// into ctx.info as ready lines, in the registry's order. The labels below are read by the dashboard (.forma/dashboard/data/law.cjs) - the order and the words hold.

// --- The third environment: Codex -------------------------------------------------
// The codex check (checks/codex.cjs): Codex reads the canonical Claude text by reference - the referential
// construction is checked, not the edit time. Findings are info notes, not violations.

// --- The core and the adapters ------------------------------------------------------
// The core is one for all engines: the law, the manual, the economy module with its conformance test. An engine's
// adapter is checked by its own economy-contract conformance test (ECONOMY.md).

/** One file (the hook): a trace in a clean zone - into the output, exit 0 always; outside the zone - silence. */
function checkOneFile(fileArg) {
  const abs = path.resolve(fileArg || '');
  const rel = path.relative(ROOT, abs).split(path.sep).join('/');
  if (!rel.startsWith('..') && fs.existsSync(abs) && inCleanZone(rel, cleanOwn(ROOT))) {
    const found = scanCleanFile(rel, fs.readFileSync(abs, 'utf8'));
    if (found.length) console.log(found.join(NL));
  }
  process.exit(0);
}

/** The "Root rules" line: the wording depends on the Claude side's construction - an import from the root, or §8 served by a hook. */
function rootRulesOk() {
  const claudeNative = !fs.existsSync(path.join(ROOT, 'CLAUDE.md'));
  return claudeNative
    ? msg('sync-engines.root_rules_native')
    : msg('sync-engines.root_rules_wrappers');
}

function printReport({ problems, info, results, isDiff }) {
  const hasDrift = problems.length > 0;
  const rule = '='.repeat(70);
  console.log(rule);
  console.log(msg('sync-engines.report_header'));
  console.log(rule + '\n');

  if (!hasDrift) {
    console.log(rootRulesOk());
  } else {
    console.log(msg('sync-engines.root_rules_broken'));
    for (const problem of problems) console.log(`    — ${problem}`);
    console.log('');
  }

  console.log(msg('sync-engines.core_and_adapters'));
  for (const l of info) console.log(l);
  console.log('');
  for (const l of parity.parityTable(results)) console.log(l);
  console.log('\n' + parity.RULE);

  if (!hasDrift) { console.log(msg('sync-engines.all_ok')); return; }
  console.log(msg('sync-engines.failure_line'));
  if (results.some(({ res }) => res.status !== 'synced' && res.status !== 'own')) console.log(msg('sync-engines.drift_hint'));
  if (isDiff) for (const l of parity.driftDetails(results)) console.log(l);
  else console.log(msg('sync-engines.diff_hint'));
}

/** Resolve the current session active engine id via active-engine.cjs with env fallback. */
function resolveActiveEngine(root) {
  const candidates = [
    path.join(root, '.forma', 'scripts', 'active-engine.cjs'),
    path.join(root, '.forma', 'protocol', 'skills', 'forma', 'core', 'scripts', 'active-engine.cjs'),
  ];
  for (const candidate of candidates) {
    if (!fs.existsSync(candidate)) continue;
    try {
      const mod = require(candidate);
      if (mod && typeof mod.readActiveEngine === 'function') {
        const resolved = String(mod.readActiveEngine(root) || '').trim().toLowerCase();
        if (resolved) return resolved;
      }
    } catch {
      // Fall through to next candidate or env fallback.
    }
  }
  return String(process.env.FORMA_ENGINE || 'claude').trim().toLowerCase() || 'claude';
}

/** `--apply`: the roles mirror generation, separate from the law/core reconciliation below. */
function runApply(args) {
  const dryRun = args.includes('--dry-run');
  const activeOnly = args.includes('--active-only');
  if (activeOnly) {
    const activeEngine = resolveActiveEngine(ROOT);
    if (activeEngine !== 'gemini') {
      console.log(`sync-engines: active-only: active engine is "${activeEngine}" (not "gemini") - skipping .agents/plugins/forma/agents/ regeneration`);
      process.exit(0);
    }
  }
  const { written, unchanged, problems } = geminiGen.applyAll(ROOT, { dryRun });
  const rule = '='.repeat(70);
  console.log(rule);
  console.log('  ' + (dryRun ? msg('sync-engines.apply_dry_header') : msg('sync-engines.apply_header')) + msg('sync-engines.apply_target'));
  console.log(rule + '\n');
  if (written.length) {
    console.log((dryRun ? msg('sync-engines.would_write') : msg('sync-engines.wrote')) + `: ${written.length}`);
    for (const w of written) console.log(`  — ${w.relFile} (${w.was})`);
  } else {
    console.log(msg('sync-engines.no_changes'));
  }
  console.log(msg('sync-engines.unchanged_line', { count: unchanged.length }));
  if (problems.length) {
    console.log(msg('sync-engines.problems_header', { count: problems.length }));
    for (const p of problems) console.log(`  — ${p.relFile}: ${p.reason}`);
  }
  process.exit(problems.length ? 1 : 0);
}

/** `--selftest`: the self-test of the registry checks that carry one; each one's rigs - in an OS temp directory. */
function runSelftest() {
  const withSelftest = CHECKS.filter((c) => typeof c.selftest === 'function');
  if (!withSelftest.length) {
    console.log(msg('sync-engines.no_selftest'));
    process.exit(1);
  }
  let bad = 0;
  for (const c of withSelftest) {
    try {
      const st = c.selftest();
      if (!st || typeof st.ok !== 'boolean') { bad += 1; console.log(`\u2717 ${c.id}: ` + msg('sync-engines.selftest_bad_shape')); continue; }
      if (!st.ok) bad += 1;
      console.log((st.ok ? '\u2713 ' : '\u2717 ') + c.id + ': ' + st.note);
    } catch (e) {
      bad += 1;
      console.log(`\u2717 ${c.id}: ` + msg('sync-engines.selftest_failed', { error: String((e && e.message) || e) }));
    }
  }
  process.exit(bad ? 1 : 0);
}

const ADAPTER_TEST_TIMEOUT_MS = 120000;
const ADAPTER_TEST_RE = /^(test-.*(adapter|usage).*\.cjs|.*(economy|adapter)\.test\.cjs)$/;
const ADAPTER_STATIC = [{ id: 'codex', name: 'Codex', eight: '.codex/CODEX-8.md', test: '.codex/tests/test-codex-usage.cjs' }];

function lastLineShort(text) {
  const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return '';
  const errIdx = lines.findIndex((l) => /^(?:AssertionError|TypeError|SyntaxError|ReferenceError|Error\b)/.test(l));
  if (errIdx !== -1) {
    const loc = lines.slice(errIdx + 1).find((l) => /^at\s+/.test(l));
    const snippet = loc ? `${lines[errIdx]} (${loc})` : lines[errIdx];
    return snippet.slice(0, 280);
  }
  const meaningful = lines.filter((l) => !/^Node\.js v\d/.test(l));
  const picked = meaningful.length ? meaningful[meaningful.length - 1] : lines[lines.length - 1];
  return picked.slice(0, 280);
}

function runTestFileAsync(root, rel, timeoutMs = ADAPTER_TEST_TIMEOUT_MS) {
  return new Promise((resolve) => {
    const file = path.join(root, rel);
    let dir = null;
    let outFd = null;
    let errFd = null;
    let settled = false;
    let timer = null;

    const cleanup = () => {
      if (timer) { clearTimeout(timer); timer = null; }
      if (outFd !== null) { try { fs.closeSync(outFd); } catch {} outFd = null; }
      if (errFd !== null) { try { fs.closeSync(errFd); } catch {} errFd = null; }
      if (dir) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} dir = null; }
    };

    const finish = (res) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(res);
    };

    try {
      dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-check-'));
      const outPath = path.join(dir, 'stdout.txt');
      const errPath = path.join(dir, 'stderr.txt');
      outFd = fs.openSync(outPath, 'w');
      errFd = fs.openSync(errPath, 'w');

      const child = spawn(process.execPath, [file], {
        cwd: root,
        stdio: ['ignore', outFd, errFd],
        windowsHide: true,
      });
      let timedOut = false;
      timer = setTimeout(() => {
        timedOut = true;
        try { child.kill(); } catch {}
      }, timeoutMs);

      const readOutputs = () => {
        if (outFd !== null) { try { fs.closeSync(outFd); } catch {} outFd = null; }
        if (errFd !== null) { try { fs.closeSync(errFd); } catch {} errFd = null; }
        let out = '';
        let err = '';
        try { out = fs.readFileSync(outPath, 'utf8'); } catch {}
        try { err = fs.readFileSync(errPath, 'utf8'); } catch {}
        return { out, err };
      };

      child.on('error', (e) => {
        const code = (e && e.code) || 'EUNKNOWN';
        const text = `${code}: ${(e && e.message) || e}`.slice(0, 200);
        finish(i18n.message('checks.test_spawn_error', { file: rel, error: text }, 'ru'));
      });

      child.on('close', (status, signal) => {
        const { out, err } = readOutputs();
        const tail = lastLineShort(err || out);
        if (timedOut) {
          finish(i18n.message('checks.test_timeout', { file: rel, ms: timeoutMs, tail }, 'ru'));
          return;
        }
        if (status === 0) { finish(null); return; }
        if (status === null) {
          finish(i18n.message('checks.test_no_status', { file: rel, signal: signal || 'unknown' }, 'ru'));
          return;
        }
        finish(i18n.message('checks.test_failed', { file: rel, code: status, tail }, 'ru'));
      });
    } catch (e) {
      const code = (e && e.code) || 'EUNKNOWN';
      const text = `${code}: ${(e && e.message) || e}`.slice(0, 200);
      finish(i18n.message('checks.test_spawn_error', { file: rel, error: text }, 'ru'));
    }
  });
}

function findAdapterTest(root, src) {
  for (const dir of [src.testsDir, src.scriptsDir]) {
    if (!dir) continue;
    const abs = path.join(root, ...dir.split('/'));
    let names = [];
    try { names = fs.readdirSync(abs).sort(); } catch { continue; }
    const hit = names.find((n) => ADAPTER_TEST_RE.test(n));
    if (hit) return dir + '/' + hit;
  }
  return null;
}

function humanAdapterName(tag) {
  return String(tag).split(/[-_]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
}

function startAdapterConformanceParallel(root) {
  try {
    const E = require(path.join(path.dirname(checksLib), 'engines.cjs'));
    const { isDormant } = require('./checks/support/dormant.cjs');
    const { engineProblems } = require('./checks/guard-matrix.cjs');
    const found = E.loadAdapters(root)
      .filter((a) => typeof a.engineRulesFile === 'string')
      .map((a) => ({
        id: E.idOf(a),
        name: humanAdapterName(a.engine || E.idOf(a)),
        eight: a.engineRulesFile,
        test: findAdapterTest(root, E.sourcesOf(a)),
      }));
    const adapters = [...found, ...ADAPTER_STATIC];
    const entries = adapters.map((a) => {
      const matrixProblems = engineProblems(root, a.id);
      if (!fs.existsSync(path.join(root, a.eight))) return { a, matrixProblems, state: 'absent' };
      if (a.id && isDormant(root, a.id)) return { a, matrixProblems, state: 'dormant' };
      if (!a.test) return { a, matrixProblems, state: 'not_ready' };
      if (!fs.existsSync(path.join(root, a.test))) return { a, matrixProblems, state: 'no_test' };
      return { a, matrixProblems, state: 'run', promise: runTestFileAsync(root, a.test) };
    });

    return Promise.all(entries.map((e) => (e.promise ? e.promise : Promise.resolve(null)))).then((results) => {
      const problems = [];
      const notes = [];
      entries.forEach((e, idx) => {
        problems.push(...e.matrixProblems);
        if (e.state === 'absent') return;
        if (e.state === 'dormant') { notes.push(msg('adapter-conformance.dormant', { name: e.a.name })); return; }
        if (e.state === 'not_ready') { notes.push(msg('adapter-conformance.not_ready', { name: e.a.name })); return; }
        if (e.state === 'no_test') { problems.push(msg('adapter-conformance.no_test', { name: e.a.name, test: e.a.test })); return; }
        const bad = results[idx];
        if (bad) problems.push(msg('adapter-conformance.failed', { name: e.a.name, bad }));
        else notes.push(msg('adapter-conformance.passed', { name: e.a.name }));
      });
      if (!notes.length && !problems.length) problems.push(msg('adapter-conformance.none'));
      return { ok: true, problems, infoLines: notes.map((l) => '    \u2713 ' + l) };
    });
  } catch {
    return Promise.resolve({ ok: false });
  }
}

async function runChecksParallel(checks, ctx) {
  const hasAdapter = checks.some((c) => c && c.id === 'adapter-conformance');
  const adapterPromise = hasAdapter ? startAdapterConformanceParallel(ctx.root) : null;
  const problems = [];
  for (const check of checks) {
    const since = check.since ? rulesLib.ruleSince(ctx.root, check.since) : null;
    if (check.id === 'adapter-conformance' && adapterPromise) {
      const res = await adapterPromise;
      if (res && res.ok) {
        if (ctx.info) ctx.info.push(...res.infoLines);
        problems.push(...res.problems);
        continue;
      }
    }
    problems.push(...check.run({ ...ctx, since }));
  }
  return problems;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log('Usage: node .claude/scripts/sync-engines.cjs [--check] [--zones-only|--rules-only] [--diff] [--quiet] [--file <path>]');
    console.log('       node .claude/scripts/sync-engines.cjs --apply [--dry-run] [--active-only]');
    console.log('       node .claude/scripts/sync-engines.cjs --selftest');
    process.exit(0);
  }
  if (args.includes('--selftest')) runSelftest();
  if (args.includes('--apply')) runApply(args);
  const fi = args.indexOf('--file');
  if (fi >= 0) checkOneFile(args[fi + 1]);

  const zonesOnly = args.includes('--zones-only') || args.includes('--rules-only');
  const info = [];
  const checks = scopedChecks(zonesOnly);
  const problems = checks.some((c) => c && c.id === 'adapter-conformance')
    ? await runChecksParallel(checks, { root: ROOT, info })
    : runChecks(checks, { root: ROOT, info });
  const hasDrift = problems.length > 0;

  if (args.includes('--quiet')) {
    if (hasDrift) console.log(msg('sync-engines.quiet_drift', { count: problems.length }));
    else console.log(msg('sync-engines.quiet_ok'));
    process.exit(hasDrift ? 1 : 0);
  }

  printReport({ problems, info, results: parity.compareRoles(ROOT), isDiff: args.includes('--diff') });
  process.exit(hasDrift ? 1 : 0);
}

main().catch((e) => {
  process.stderr.write(String((e && e.stack) || e) + NL);
  process.exit(1);
});
