#!/usr/bin/env node
'use strict';

// Forma install integrity: is everything the installer put down present and wired together.
//   node .forma/verify/verify-install.cjs [--root <folder>] [--json] [--skip-behavior]
// Exit 0 — everything matches (secondary engines may only warn); 1 — a main engine is red.
//
// Three layers; every discrepancy is "address — expected — found" (prohibition 13 of AGENTS.md):
//   1. Manifest — `.forma/install-manifest.json`: sha256 of the files the installer wrote; for human zones
//      (`project/`) — the skeleton (heading counts), not a hash: people fill those in.
//   2. Closure — every .cjs parses, every .json reads; the engine profile checks the wiring
//      (hooks ↔ files ↔ settings, roles, bare-name references).
//   3. Behavior — the engine profile runs the start-up checks (no model call).
// The project board's findings (cards, material folders, `<engine>/.ledger` spend lines) are project data:
// they are printed apart and never change the install verdict.
// The engine profile lives in the adapter and is named in the manifest (`engines[].profile`); the core does not know engines by name.
// The zones it does know: every root zone carrying `forma-adapter.cjs` must be claimed by an `engines[]` row whose profile lies inside that zone.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');

const MANIFEST = path.join('.forma', 'install-manifest.json');
const MANIFEST_VERSION = 1;

/** sha256 with normalized line endings: a git checkout on Windows must not turn it red. */
function sha256(file) {
  const buf = fs.readFileSync(file);
  const norm = buf.includes(13) ? Buffer.from(buf.toString('latin1').replace(/\r\n/g, '\n'), 'latin1') : buf;
  return crypto.createHash('sha256').update(norm).digest('hex');
}

/** Markdown skeleton: count of `#` and `##` headings outside code blocks. Independent of the text language. */
function skeletonOf(text) {
  let fence = false, h1 = 0, h2 = 0;
  for (const line of text.split(/\r?\n/)) {
    if (/^(```|~~~)/.test(line)) { fence = !fence; continue; }
    if (fence) continue;
    if (/^# /.test(line)) h1++;
    else if (/^## /.test(line)) h2++;
  }
  return { h1, h2 };
}

const rel = (root, abs) => path.relative(root, abs).split(path.sep).join('/');
const isHumanZone = (r) => /^(project|\.devtool)\//.test(r) || r.startsWith('.forma/living/') || r.startsWith('.forma/bin/')
  || r === '.gitignore' || r === '.forma/dashboard/graphify.config.json' || r === MANIFEST.split(path.sep).join('/');

/**
 * Install manifest. `owned` — absolute paths the installer wrote in this pass.
 * Non-`project/` files get a hash; `project/*.md` — a skeleton; the rest — presence only.
 * `previous` — the earlier manifest: the `project/` skeleton is not recomputed when the folder already existed.
 */
function buildManifest(root, { owned, projectCreated, previous, engines, lang, version, line, template }) {
  const files = {};
  // config and service files moved from project/ to project/config/ and project/ops/ — the earlier manifest follows the files
  const moved = (k) => k.replace(/^project\/(PROJECT|CONFIG|SETUP|ROUTE|SITE)\.md$/, 'project/config/$1.md');
  const skeleton = projectCreated || !previous ? {} : Object.fromEntries(Object.entries(previous.skeleton || {}).map(([k, v]) => [moved(k), v]));
  for (const abs of owned) {
    if (!fs.existsSync(abs)) continue;
    const r = rel(root, abs);
    if (r.startsWith('project/')) {
      if (projectCreated) skeleton[r] = /\.md$/.test(r) ? skeletonOf(fs.readFileSync(abs, 'utf8')) : {};
    } else if (!isHumanZone(r)) files[r] = sha256(abs);
  }
  return {
    manifestVersion: MANIFEST_VERSION,
    version,
    ...(line ? { line } : {}),
    lang,
    template: template || 'none',
    engines,
    dirs: ['project', '.forma/living', '.devtool/features'],
    files: Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b))),
    skeleton: Object.fromEntries(Object.entries(skeleton).sort(([a], [b]) => a.localeCompare(b))),
  };
}

function readManifest(root) {
  const f = path.join(root, MANIFEST);
  if (!fs.existsSync(f)) return null;
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}

// Release comparison, the same semantics as the installer's downgrade guard (bin/forma.cjs): the line
// first (the numbering was reset once, semver alone cannot tell newer from older), then semver within
// one line; a suffix (-alpha) ranks below its own release.
function parseRelease(version, line) {
  const m = /^(\d+)\.(\d+)\.(\d+)(-.+)?$/.exec(String(version || '').trim());
  return { line: Number(line) || 1, nums: m ? [m[1], m[2], m[3]].map(Number) : [0, 0, 0], pre: m && m[4] ? 1 : 0 };
}
function compareRelease(a, b) {
  if (a.line !== b.line) return a.line < b.line ? -1 : 1;
  for (let i = 0; i < 3; i++) if (a.nums[i] !== b.nums[i]) return a.nums[i] < b.nums[i] ? -1 : 1;
  return a.pre === b.pre ? 0 : (a.pre ? -1 : 1);
}

/**
 * The dev cycle's manifest refresh (the source project, PROTOCOL-DEVELOPMENT: engine -> clone -> release).
 * The disk is the truth: every file hash is re-recorded from the file as it is now; the version and line
 * come from the dev clone (the caller reads them). A file gone from the disk keeps its old entry — a
 * refresh never blesses a deletion, the check keeps naming it. Returns a summary, null when no manifest.
 */
function refreshManifest(root, { version, line } = {}) {
  const manifest = readManifest(root);
  if (!manifest || !manifest.files) return null;
  const files = {}; const missing = []; let changed = 0;
  for (const [r, want] of Object.entries(manifest.files)) {
    const f = path.join(root, r);
    if (!fs.existsSync(f)) { missing.push(r); files[r] = want; continue; }
    const got = sha256(f);
    if (got !== want) changed++;
    files[r] = got;
  }
  const next = {
    ...manifest,
    version: version != null ? version : manifest.version,
    ...(line != null ? { line } : {}),
    files: Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b))),
  };
  fs.writeFileSync(path.join(root, MANIFEST), JSON.stringify(next, null, 2) + '\n');
  return { version: next.version, line: next.line == null ? null : next.line, changed, total: Object.keys(files).length, missing };
}

/** .cjs syntax without running it: the body is wrapped the way the CommonJS loader does. */
function syntaxError(file) {
  const src = fs.readFileSync(file, 'utf8').replace(/^#!.*/, '');
  try { new vm.Script('(function (exports, require, module, __filename, __dirname) {' + src + '\n})', { filename: file }); return null; }
  catch (e) { return String(e.message).split('\n')[0]; }
}

const finding = (address, expected, found) => ({ address, expected, found });

/** Layer 1 + core closure: manifest, hashes, skeleton, syntax, JSON. */
// Dormant engines (`.forma/engines.json`, the rows' flag): not verified — neither the engine row nor the files of its folder.
function dormantIds(root) {
  try {
    const doc = JSON.parse(fs.readFileSync(path.join(root, '.forma', 'engines.json'), 'utf8'));
    return (Array.isArray(doc.engines) ? doc.engines : [])
      .filter((row) => row && row.dormant === true)
      .map((row) => String(row.id));
  } catch { return []; }
}

/** Engine zones the installer laid down: root directories starting with '.', each carrying the
 *  adapter `forma-adapter.cjs`. The core knows no engine names - the zone is the fact on disk,
 *  and the manifest row is the claim that has to close over it. */
function installedEngineZones(root) {
  let entries = [];
  try { entries = fs.readdirSync(root, { withFileTypes: true }); } catch { return []; }
  return entries
    .filter((e) => e.isDirectory() && e.name.startsWith('.') && e.name !== '.git')
    .map((e) => e.name)
    .filter((name) => fs.existsSync(path.join(root, name, 'forma-adapter.cjs')))
    .sort();
}

/** Engine rows vs the zones on disk - the closure the manifest has to satisfy: every installed
 *  engine zone is claimed by one `engines[]` row whose profile lies inside that zone, every row
 *  points at its own zone and at an existing profile. A zone with an adapter and no row is the
 *  installer hole this check exists for: a manifest that misses an installed engine cannot be
 *  green. A dormant engine is no exception - dormant means "not verified", not "not installed". */
function checkEngineRows(root, manifest) {
  const out = [];
  const zones = installedEngineZones(root);
  const rows = Array.isArray(manifest && manifest.engines) ? manifest.engines.filter((r) => r && typeof r === 'object') : [];
  const claimed = new Set();
  for (const row of rows) {
    const id = String(row.id || '?');
    if (typeof row.profile !== 'string' || !row.profile.trim()) continue; // no profile: "not verified" is a note, not a row finding
    const profile = row.profile.split('\\').join('/');
    const zone = profile.split('/')[0];
    if (!zones.includes(zone)) {
      out.push(finding(profile, 'a verify profile inside an installed engine zone (' + (zones.join(', ') || 'none') + ')',
        'engine ' + id + ' points outside the installed engine zones'));
    } else claimed.add(zone);
    if (!fs.existsSync(path.join(root, profile))) out.push(finding(profile, 'the verify profile of engine ' + id, 'file missing'));
  }
  for (const zone of zones) {
    if (!claimed.has(zone)) {
      out.push(finding(zone + '/forma-adapter.cjs', 'an engines[] row naming a verify profile inside ' + zone + '/',
        'the zone carries an adapter but no manifest row (a manifest that misses an installed engine cannot be green)'));
    }
  }
  return out;
}

function checkCore(root, manifest) {
  const out = [];
  const asleep = dormantIds(root).map((id) => '.' + id + '/');
  if (!fs.existsSync(path.join(root, 'AGENTS.md'))) out.push(finding('AGENTS.md', 'protocol root law', 'file missing'));
  for (const d of manifest.dirs || []) {
    if (!fs.existsSync(path.join(root, d))) out.push(finding(d + '/', 'directory exists', 'directory missing'));
  }
  for (const [r, want] of Object.entries(manifest.files || {})) {
    if (asleep.some((p) => r.startsWith(p))) continue;
    const f = path.join(root, r);
    if (!fs.existsSync(f)) { out.push(finding(r, 'installer file', 'file missing')); continue; }
    const got = sha256(f);
    if (got !== want) out.push(finding(r, 'sha256 ' + want.slice(0, 12) + '…', 'sha256 ' + got.slice(0, 12) + '… (file changed after install)'));
    if (/\.cjs$/.test(r)) { const e = syntaxError(f); if (e) out.push(finding(r, 'parses as CommonJS', e)); }
    else if (/\.json$/.test(r)) { try { JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { out.push(finding(r, 'valid JSON', e.message)); } }
  }
  for (const [r, want] of Object.entries(manifest.skeleton || {})) {
    const f = path.join(root, r);
    if (!fs.existsSync(f)) { out.push(finding(r, 'project/ scaffold file', 'file missing')); continue; }
    if (!/\.md$/.test(r)) continue;
    const got = skeletonOf(fs.readFileSync(f, 'utf8'));
    if (got.h1 < want.h1) out.push(finding(r + ' — «#» headings', '≥ ' + want.h1, String(got.h1)));
    if (got.h2 < want.h2) out.push(finding(r + ' — «##» headings', '≥ ' + want.h2, String(got.h2)));
  }
  return out;
}

/** Engine profile from the manifest: an adapter file with `check(ctx)`. No profile declared - not
 *  verified (the engine may be installed and working, the protocol just cannot check it yet - a note,
 *  not a finding; only a declared-but-missing or a broken profile is a finding). */
function loadProfile(root, engine) {
  if (!engine.profile) return { status: 'not-verified', why: engine.note || 'no verify profile declared yet' };
  const f = path.join(root, engine.profile);
  if (!fs.existsSync(f)) return { status: 'missing', file: engine.profile };
  try { return { status: 'ok', profile: require(f) }; }
  catch (e) { return { status: 'broken', file: engine.profile, why: e.message.split('\n')[0] }; }
}

/**
 * A child run captured through files, not pipes: a confined host may deny the named pipes a piped
 * spawn needs (the same reason `.forma/dashboard/lib/checks.cjs` captures a test that way).
 */
function runCapture(root, args) {
  let dir
  try { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-verify-')) }
  catch (e) { return { status: null, error: e, text: '' } }
  const outPath = path.join(dir, 'stdout.txt');
  const errPath = path.join(dir, 'stderr.txt');
  let outFd = null;
  let errFd = null;
  try {
    outFd = fs.openSync(outPath, 'w');
    errFd = fs.openSync(errPath, 'w');
    const r = spawnSync(process.execPath, args, { cwd: root, stdio: ['ignore', outFd, errFd], windowsHide: true });
    fs.closeSync(outFd); outFd = null;
    fs.closeSync(errFd); errFd = null;
    return { status: r.status, error: r.error, text: fs.readFileSync(outPath, 'utf8') + fs.readFileSync(errPath, 'utf8') };
  } catch (e) {
    return { status: null, error: e, text: '' };
  } finally {
    if (outFd !== null) fs.closeSync(outFd);
    if (errFd !== null) fs.closeSync(errFd);
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* a locked temp file does not change the verdict */ }
  }
}

/**
 * Re-read a `sync-engines --check` finding in zones-and-rules-only mode. The full check also runs the
 * project board registry (cards, material folders, the `<engine>/.ledger` spend lines); those are project
 * data, not a broken install. The script comes from the finding's own address, so the core names no
 * engine. Returns null when the script cannot be resolved or spawned.
 */
function zonesOnlyResult(root, address) {
  const m = /(?:^|\s)([^\s]*sync-engines\.cjs)\s+--check\b/.exec(String(address || ''));
  if (!m) return null;
  const script = path.isAbsolute(m[1]) ? m[1] : path.join(root, m[1]);
  if (!fs.existsSync(script)) return null;
  const r = runCapture(root, [script, '--check', '--zones-only']);
  if (r.error) return null;
  return { ok: r.status === 0, status: r.status, text: r.text };
}

/**
 * The project board's own findings, printed apart from the install verdict. The board check is part of
 * the core and its findings are project data: an install stays intact while the board has something to
 * fix. One problem per entry; the check's info notes are not findings and are left out.
 */
function boardFindings(root) {
  const script = path.join(root, '.forma', 'board', 'check-board.cjs');
  if (!fs.existsSync(script)) return [];
  const r = runCapture(root, [script, '--root', root]);
  if (r.error) return [];
  const text = r.text;
  const out = [];
  let cur = null;
  const flush = () => { if (cur) { out.push(cur); cur = null; } };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\s+$/, '');
    if (/^ {4}\u2014 /.test(line)) { flush(); cur = line.replace(/^ {4}\u2014 /, '').trim(); continue; }
    if (cur && /^ {6,}\S/.test(line)) { cur += '\n      ' + line.trim(); continue; }
    if (!line.trim()) { flush(); continue; }
    if (cur) flush();
  }
  flush();
  return out;
}

function checkAdapterRoles(root) {
  const script = path.join(root, '.forma', 'verify', 'gen-adapter-roles.cjs');
  const canonCandidates = [
    path.join(root, '.forma', 'protocol', 'skills', 'forma', 'core', 'agents-canon'),
    path.join(root, 'skills', 'forma', 'core', 'agents-canon'),
  ];
  const canon = canonCandidates.find((p) => fs.existsSync(p));
  if (!fs.existsSync(script) || !canon) return [];
  const r = runCapture(root, [script, '--check', '--adapter', 'all', '--target', 'project', '--root', root, '--canon', canon]);
  if (r.error || r.status === 0) return [];
  const lines = r.text.split(/\r?\n/).map((l) => l.trim()).filter((l) => /^(FAIL|missing:|drift:|stale:)/.test(l));
  const detail = lines.slice(0, 12).join(' | ') || ('exit ' + r.status);
  return [finding('gen-adapter-roles.cjs --check --adapter all --target project', 'all adapter role mirrors synced with canon', detail)];
}

/** Full verification. Returns { main, engines:[{id, role, notes, findings}], core, board, ok }. */
function verify(root, { behavior = true } = {}) {
  root = path.resolve(root);
  const result = { root, ok: true, core: [], engines: [] };
  let manifest;
  try { manifest = readManifest(root); }
  catch (e) { result.core.push(finding(MANIFEST.split(path.sep).join('/'), 'readable JSON', e.message)); result.ok = false; return result; }
  if (!manifest) {
    result.core.push(finding(MANIFEST.split(path.sep).join('/'), 'install manifest', 'file missing — install has no manifest; rerun the installer'));
    result.ok = false;
    return result;
  }
  result.manifest = { version: manifest.version, lang: manifest.lang, template: manifest.template };
  result.core = checkCore(root, manifest);
  result.core.push(...checkEngineRows(root, manifest));
  result.core.push(...checkAdapterRoles(root));
  // The dev clone (the source project): a manifest older than the clone means the dev cycle did not
  // refresh the install state. Named by address with the remedy (prohibition 13); a consumer project
  // has no clone and is never touched by this.
  let clone = null;
  try { clone = JSON.parse(fs.readFileSync(path.join(root, '.forma', 'protocol', 'package.json'), 'utf8')); } catch { /* no clone */ }
  if (clone && clone.version && manifest.version
      && compareRelease(parseRelease(manifest.version, manifest.line), parseRelease(clone.version, clone.line)) < 0) {
    result.core.push(finding('install-manifest.json — version', 'the dev clone protocol/package.json: ' + clone.version,
      manifest.version + ' — the manifest lags the clone; refresh it: forma-commit (the dev cycle) or rerun the installer'));
  }
  if (result.core.length) result.ok = false;

  const asleepIds = dormantIds(root);
  const engines = (manifest.engines || []).filter((e) => !asleepIds.includes(e.id));
  engines.forEach((engine, i) => {
    const role = i === 0 ? 'main' : 'secondary';
    const row = { id: engine.id, role, notes: [], findings: [] };
    const loaded = loadProfile(root, engine);
    if (loaded.status === 'not-verified') row.notes.push('not verified: no profile yet');
    else if (loaded.status !== 'ok') row.findings.push(finding(loaded.file, 'engine verify profile', loaded.status === 'missing' ? 'file missing' : loaded.why));
    else {
      const ctx = { root, engine, manifest, behavior, finding, syntaxError, mainFindings: result.engines[0] ? result.engines[0].findings : [] };
      try { row.findings.push(...loaded.profile.check(ctx)); }
      catch (e) { row.findings.push(finding(engine.profile, 'profile ran cleanly', e.message.split('\n')[0])); }
      // The full reconciliation also reads the project board. Re-read its finding in zones-only mode:
      // when the install's own zones and rules pass, a board finding is not a broken install and is
      // printed apart by boardFindings() below.
      const sync = row.findings.find((f) => /sync-engines\.cjs\s+--check\b/.test(String(f.address)));
      if (sync) {
        const zones = zonesOnlyResult(root, sync.address);
        if (zones && zones.ok) {
          row.findings = row.findings.filter((f) => !/sync-engines\.cjs\s+--check\b/.test(String(f.address)));
          row.notes.push('project board findings present; the install zones and rules are intact');
        } else if (zones) {
          const why = zones.text.split(/\r?\n/).map((l) => l.trim()).filter((l) => /^\u2014/.test(l)).slice(0, 5).join(' | ');
          const at = row.findings.indexOf(sync);
          row.findings[at] = finding(sync.address, 'exit 0 (zones and rules)', 'exit ' + zones.status + (why ? ': ' + why : ''));
        }
      }
    }
    if (role === 'main' && row.findings.length) result.ok = false;
    result.engines.push(row);
  });
  if (!engines.length) { result.core.push(finding('install-manifest.json — engines', 'at least one main engine', 'list is empty')); result.ok = false; }
  const board = boardFindings(root);
  if (board.length) result.board = board;
  return result;
}

// Console colors for the check marks; plain text everywhere else (pipes, tests, CI) — no ANSI codes.
const MARK_OK = '✓';
const MARK_FAIL = '✗';

/** Check mark for console output: green ok / red fail, but only on an interactive terminal without NO_COLOR. */
function colorMark(ok) {
  if (!(process.stdout.isTTY && !process.env.NO_COLOR)) return ok ? MARK_OK : MARK_FAIL;
  return `\x1b[${ok ? 32 : 31}m${ok ? MARK_OK : MARK_FAIL}\x1b[0m`;
}

/** Text form: OK or a list of "address — expected — found". */
function format(result) {
  const lines = [];
  const row = (f) => `  — ${f.address} — expected: ${f.expected} — found: ${f.found}`;
  for (const f of result.core) lines.push(row(f));
  for (const e of result.engines) {
    const tag = e.role === 'main' ? 'main' : 'secondary';
    for (const n of e.notes) lines.push(`  · ${e.id} (${tag}): ${n}`);
    for (const f of e.findings) lines.push(e.role === 'main' ? row(f) : row(f).replace('  — ', '  ! warning: '));
  }
  if (Array.isArray(result.board) && result.board.length) {
    lines.push('  Board findings (project data; not an install defect):');
    for (const b of result.board) for (const l of String(b).split('\n')) lines.push('    ' + l);
  }
  const head = `${colorMark(result.ok)} install is ${result.ok ? 'intact' : 'broken'}`;
  return head + (lines.length ? '\n' + lines.join('\n') : '');
}

function main(argv) {
  const get = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
  const root = get('--root') || process.cwd();
  const result = verify(root, { behavior: !argv.includes('--skip-behavior') });
  if (argv.includes('--json')) process.stdout.write(JSON.stringify(result, null, 2) + '\n');
  else process.stdout.write(format(result) + '\n');
  process.exit(result.ok ? 0 : 1);
}

module.exports = { MANIFEST, sha256, skeletonOf, buildManifest, readManifest, refreshManifest, parseRelease, compareRelease, verify, format, syntaxError, colorMark, installedEngineZones, checkEngineRows, checkAdapterRoles };
if (require.main === module) main(process.argv.slice(2));
