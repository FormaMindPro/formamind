'use strict';

/**
 * The checks registry: one check - one module `{ id, since, run(ctx) -> findings }`. Part of the core's
 * shared library (`.forma/dashboard/lib/`); the registry is an array of such modules in the `index.cjs` next
 * to them, the array's order is the findings' order.
 *
 *   id      the check's name, latin through a hyphen; equals its file's name
 *   since   a rule key in `.forma/living/checks.json` or `null` when the rule is undated. The core knows only
 *           the key, the entry day is written by the project (`rules.ruleSince`)
 *   run     `run(ctx)` -> an array of finding lines; an empty one - the check is clean. `ctx.root` - the
 *           project root, `ctx.since` - the rule's entry day (`YYYY-MM-DD`) or `null`; the rest of ctx the
 *           checks take from the runner (say, `ctx.info` - the facts that are not violations)
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const rules = require('./rules.cjs');
// Canonical ru strings of the registry's findings live in the core dictionary; the language is fixed.
const { message: coreMessage } = require('../../i18n/index.cjs');
const ruMsg = (key, params) => coreMessage(key, params, 'ru');

const ID_RE = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/** The findings of all the registry's checks, glued in the registry's order; each one's entry day is taken from `.forma/living/checks.json`. */
function runChecks(checks, ctx) {
  return checks.flatMap((check) => {
    const since = check.since ? rules.ruleSince(ctx.root, check.since) : null;
    return check.run({ ...ctx, since });
  });
}

/** What is wrong with the registry: an empty list - the shape is held (the fields, the `since` type, the `id` uniqueness). */
function validateChecks(checks) {
  const problems = [];
  const seen = new Set();
  for (const check of checks) {
    const id = check && check.id;
    if (typeof id !== 'string' || !ID_RE.test(id)) { problems.push(ruMsg('checks.id_latin', { id })); continue; }
    if (seen.has(id)) problems.push(ruMsg('checks.id_twice', { id }));
    seen.add(id);
    if (check.since !== null && typeof check.since !== 'string') problems.push(ruMsg('checks.since_key', { id }));
    if (typeof check.run !== 'function') problems.push(ruMsg('checks.run_fn', { id }));
  }
  return problems;
}

// A test file is not expected to run longer than a few seconds; the slowest one in the suite was measured
// at 6.4 s. The cap only turns a hung child into a named finding, it does not make a slow test pass.
const TEST_TIMEOUT_MS = 120000;

/** The last non-empty line of the captured output, shortened for a single finding line; no output - an empty string. */
function lastLine(text) {
  const lines = String(text || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  return lines.length ? lines[lines.length - 1].slice(0, 160) : '';
}

/**
 * Runs a test file with its stdout and stderr redirected to files, not to pipes. A sandboxed host can deny
 * the named pipes a piped spawn needs (spawnSync then returns status null with error EPERM), while regular
 * files in the platform temp directory stay writable. The child's real status and error are kept either way.
 */
function captureTest(root, file, timeout) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-check-'));
  const outPath = path.join(dir, 'stdout.txt');
  const errPath = path.join(dir, 'stderr.txt');
  let outFd = null;
  let errFd = null;
  try {
    outFd = fs.openSync(outPath, 'w');
    errFd = fs.openSync(errPath, 'w');
    const r = spawnSync(process.execPath, [file], {
      cwd: root, stdio: ['ignore', outFd, errFd], timeout, windowsHide: true,
    });
    fs.closeSync(outFd);
    outFd = null;
    fs.closeSync(errFd);
    errFd = null;
    return { r, out: fs.readFileSync(outPath, 'utf8'), err: fs.readFileSync(errPath, 'utf8') };
  } finally {
    if (outFd !== null) fs.closeSync(outFd);
    if (errFd !== null) fs.closeSync(errFd);
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** Running a test file as an integrity check: `null` - passed, otherwise a line naming the real reason. */
function runTestFile(root, rel, timeoutMs = TEST_TIMEOUT_MS) {
  const file = path.join(root, rel);
  let captured;
  try {
    captured = captureTest(root, file, timeoutMs);
  } catch (e) {
    const code = (e && e.code) || 'EUNKNOWN';
    const text = `${code}: ${(e && e.message) || e}`.slice(0, 200);
    return ruMsg('checks.test_spawn_error', { file: rel, error: text });
  }
  const { r, out, err } = captured;
  const tail = lastLine(err || out);
  if (r.error) {
    if (r.error.code === 'ETIMEDOUT') return ruMsg('checks.test_timeout', { file: rel, ms: timeoutMs, tail });
    return ruMsg('checks.test_spawn_error', { file: rel, error: `${(r.error.code || 'EUNKNOWN')}: ${r.error.message}`.slice(0, 200) });
  }
  if (r.status === 0) return null;
  if (r.status === null) return ruMsg('checks.test_no_status', { file: rel, signal: r.signal || 'unknown' });
  return ruMsg('checks.test_failed', { file: rel, code: r.status, tail });
}

module.exports = { runChecks, validateChecks, runTestFile };
