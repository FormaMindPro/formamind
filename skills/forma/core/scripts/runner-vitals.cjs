#!/usr/bin/env node
'use strict';

/**
 * runner-vitals.cjs - zero-token runner supervisor for active card lanes.
 *
 * Tracks busy-state records at `.forma/living/runners/<cardId>.busy.json`,
 * verifies process liveness, detects interactive launch/auth prompts without
 * calling an LLM, inspects `project/cards/<cardId>/work/` mtime activity, and
 * defers `wedged` escalation when host memory health is `CRITICAL`.
 *
 * Pure Node.js, zero external dependencies, strict ASCII (prohibition 19),
 * zero project traces (prohibition 16).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const DEFAULT_PROMPT_STALE_MS = 30000;
const DEFAULT_WEDGE_THRESHOLD_MS = 180000;
const HOST_HEALTH_TIMEOUT_MS = 300;
const NATIVE_BIN_NAME = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';

let leaseIsPidAlive = null;
try {
  ({ isPidAlive: leaseIsPidAlive } = require('./lease-lock.cjs'));
} catch {
  leaseIsPidAlive = null;
}

const LAUNCH_PROMPT_PATTERNS = [
  /\btrust\s+this\s+(?:folder|directory|workspace|project)\b/i,
  /\bdo\s+you\s+trust\s+the\s+files\s+in\s+this\s+folder\b/i,
  /\bpress\s+(?:enter|return|any\s+key)\s+to\s+continue\b/i,
  /\bsign\s+in\s+(?:to|with)\b/i,
  /\bauthenticate\b/i,
  /\ballow\s+once\b/i,
  /\byes,\s*proceed\b/i,
  /\bwaiting\s+for\s+(?:authentication|login|approval|confirmation)\b/i,
  /\benter\s+(?:verification|auth|device|one-time)\s+code\b/i,
  /\bopen\s+(?:the\s+)?(?:browser|url)\s+to\s+(?:sign\s+in|authenticate|login)\b/i,
];

let genSeq = 0;

function isPidAlive(pid) {
  if (typeof leaseIsPidAlive === 'function') return leaseIsPidAlive(pid);
  const n = Number(pid);
  if (!Number.isInteger(n) || n <= 0) return false;
  try {
    process.kill(n, 0);
    return true;
  } catch (err) {
    return Boolean(err && err.code === 'EPERM');
  }
}

function safeCardId(cardId) {
  const raw = String(cardId || '').trim();
  if (!raw || raw.includes('/') || raw.includes('\\') || raw.includes('..')) {
    throw new Error('invalid cardId: ' + raw);
  }
  return raw;
}

function runnersDir(root) {
  return path.join(root, '.forma', 'living', 'runners');
}

function busyStatePath(root, cardId) {
  return path.join(runnersDir(root), `${safeCardId(cardId)}.busy.json`);
}

function generateGenToken() {
  genSeq += 1;
  const rand = typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : crypto.randomBytes(8).toString('hex');
  return `${Date.now()}-${genSeq}-${rand}`;
}

function writeAtomicJson(filePath, obj) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const suffix = `${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`;
  const tmpPath = `${filePath}.tmp.${suffix}`;
  try {
    fs.writeFileSync(tmpPath, JSON.stringify(obj, null, 2) + '\n', { encoding: 'utf8', flag: 'wx' });
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    try { fs.unlinkSync(tmpPath); } catch { /* ignore cleanup error */ }
    throw err;
  }
}

function writeBusyState(root, cardId, payload) {
  const safeId = safeCardId(cardId);
  const p = payload && typeof payload === 'object' ? payload : {};
  const nowIso = new Date().toISOString();
  const gen = p.gen != null && String(p.gen).trim() !== '' ? String(p.gen) : generateGenToken();
  const pid = p.pid !== undefined ? (p.pid === null ? null : Number(p.pid)) : process.pid;
  const record = {
    card: p.card ? String(p.card) : safeId,
    actor: p.actor != null ? String(p.actor) : null,
    pid,
    gen,
    state: p.state != null ? String(p.state) : 'busy',
    startedAt: p.startedAt || nowIso,
    updatedAt: p.updatedAt || nowIso,
    lastToolAt: p.lastToolAt != null ? p.lastToolAt : null,
    lastOutputSnippet: typeof p.lastOutputSnippet === 'string' ? p.lastOutputSnippet : '',
    engine: p.engine != null ? String(p.engine) : null,
    model: p.model != null ? String(p.model) : null,
  };
  writeAtomicJson(busyStatePath(root, safeId), record);
  return record;
}

function clearBusyState(root, cardId, gen) {
  if (gen == null || String(gen).trim() === '') {
    return { cleared: false, reason: 'missing_gen' };
  }
  const target = busyStatePath(root, cardId);
  let raw;
  try {
    raw = fs.readFileSync(target, 'utf8');
  } catch (err) {
    if (err && err.code === 'ENOENT') return { cleared: false, reason: 'not_found' };
    return { cleared: false, reason: 'read_failed' };
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { cleared: false, reason: 'corrupt_state' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { cleared: false, reason: 'corrupt_state' };
  }
  const expected = String(gen);
  const actual = parsed.gen != null ? String(parsed.gen) : '';
  if (!actual || actual !== expected) {
    return { cleared: false, reason: 'gen_mismatch', actualGen: actual || null };
  }
  try {
    fs.unlinkSync(target);
  } catch (err) {
    if (err && err.code === 'ENOENT') return { cleared: true, gen: expected };
    return { cleared: false, reason: 'unlink_failed' };
  }
  return { cleared: true, gen: expected };
}

function detectLaunchPrompt(snippet) {
  if (typeof snippet !== 'string' || !snippet.trim()) return false;
  return LAUNCH_PROMPT_PATTERNS.some((re) => re.test(snippet));
}

function scanLatestMtime(dir) {
  let fileCount = 0;
  let latestMtimeMs = null;
  const stack = [dir];
  while (stack.length > 0) {
    const cur = stack.pop();
    let entries;
    try { entries = fs.readdirSync(cur, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      const abs = path.join(cur, e.name);
      if (e.isDirectory()) { stack.push(abs); continue; }
      if (!e.isFile()) continue;
      fileCount += 1;
      try {
        const st = fs.statSync(abs);
        if (Number.isFinite(st.mtimeMs) && (latestMtimeMs === null || st.mtimeMs > latestMtimeMs)) {
          latestMtimeMs = st.mtimeMs;
        }
      } catch { /* file vanished mid-scan */ }
    }
  }
  return { fileCount, latestMtimeMs };
}

function inspectWorkActivity(root, cardId, nowMs) {
  const safeId = safeCardId(cardId);
  const refNow = Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
  const workDir = path.join(root, 'project', 'cards', safeId, 'work');
  try {
    if (!fs.statSync(workDir).isDirectory()) {
      return { exists: false, fileCount: 0, latestMtimeMs: null, ageMs: null };
    }
  } catch {
    return { exists: false, fileCount: 0, latestMtimeMs: null, ageMs: null };
  }
  const { fileCount, latestMtimeMs } = scanLatestMtime(workDir);
  const ageMs = latestMtimeMs !== null ? Math.max(0, refNow - latestMtimeMs) : null;
  return { exists: true, fileCount, latestMtimeMs, ageMs };
}

function normalizeHostHealth(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const st = typeof raw.status === 'string' ? raw.status.toUpperCase() : '';
  if (!['OK', 'WARNING', 'CRITICAL', 'UNKNOWN'].includes(st)) return null;
  return Object.assign({}, raw, { status: st });
}

function readHostHealth(root, opts) {
  const o = opts || {};
  const injected = normalizeHostHealth(o.hostHealth);
  if (injected) return injected;
  try {
    if (process.env.FORMA_DISABLE_NATIVE === '1' && !o._spawnSync) {
      return { status: 'UNKNOWN' };
    }
    const binPath = o.formaCoreBin || (root ? path.join(root, '.forma', 'bin', NATIVE_BIN_NAME) : null);
    const runFn = o._spawnSync || spawnSync;
    if (!binPath && !o._spawnSync) return { status: 'UNKNOWN' };
    if (binPath && !o._spawnSync && !fs.statSync(binPath).isFile()) return { status: 'UNKNOWN' };
    const timeoutMs = Number.isFinite(Number(o.healthTimeoutMs)) ? Number(o.healthTimeoutMs) : HOST_HEALTH_TIMEOUT_MS;
    const res = runFn(binPath || NATIVE_BIN_NAME, ['health', '--json'], {
      encoding: 'utf8',
      timeout: timeoutMs,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    if (!res || res.error || res.status !== 0 || !res.stdout) return { status: 'UNKNOWN' };
    return normalizeHostHealth(JSON.parse(String(res.stdout).trim())) || { status: 'UNKNOWN' };
  } catch {
    return { status: 'UNKNOWN' };
  }
}

function parseTimestampMs(val) {
  if (val == null || val === '') return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  const ms = Date.parse(String(val));
  return Number.isFinite(ms) ? ms : null;
}

function maxTimestampMs(values) {
  let best = null;
  for (const v of values) {
    const ms = parseTimestampMs(v);
    if (ms !== null && (best === null || ms > best)) best = ms;
  }
  return best;
}

function baseClassification(card, status, reason, extra) {
  return Object.assign({
    card,
    actor: null,
    pid: null,
    gen: null,
    status,
    engine: null,
    model: null,
    startedAt: null,
    updatedAt: null,
    ageMs: null,
    ageSec: null,
    workActive: false,
    workLatestMtimeMs: null,
    deferredByMemoryPressure: false,
    reason,
  }, extra || {});
}

function readBusyJson(filePath) {
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { state: 'corrupt' };
    return { state: 'ok', data: parsed };
  } catch (err) {
    if (err && err.code === 'ENOENT') return { state: 'missing' };
    return { state: 'corrupt' };
  }
}

function resolveActivityAge(data, filePath, nowMs) {
  let activityMs = maxTimestampMs([data.updatedAt, data.lastToolAt, data.startedAt]);
  if (activityMs === null) {
    try {
      const st = fs.statSync(filePath);
      if (Number.isFinite(st.mtimeMs)) activityMs = st.mtimeMs;
    } catch { /* ignore stat fallback error */ }
  }
  return activityMs !== null ? Math.max(0, nowMs - activityMs) : null;
}

function classifyActiveRunner(ctx) {
  const { root, safeId, data, heartbeatAgeMs, opts, nowMs } = ctx;
  const pid = Number(data.pid);
  const promptStaleMs = Number.isFinite(Number(opts.promptStaleMs)) ? Number(opts.promptStaleMs) : DEFAULT_PROMPT_STALE_MS;
  const wedgeThresholdMs = Number.isFinite(Number(opts.wedgeThresholdMs)) ? Number(opts.wedgeThresholdMs) : DEFAULT_WEDGE_THRESHOLD_MS;
  const pidAliveFn = typeof opts.isPidAlive === 'function' ? opts.isPidAlive : isPidAlive;

  const meta = {
    actor: data.actor || null,
    pid: Number.isInteger(pid) && pid > 0 ? pid : null,
    gen: data.gen || null,
    engine: data.engine || null,
    model: data.model || null,
    startedAt: data.startedAt || null,
    updatedAt: data.updatedAt || null,
  };
  if (!Number.isInteger(pid) || pid <= 0) {
    return baseClassification(data.card || safeId, 'unknown', 'invalid_pid', meta);
  }
  const work = inspectWorkActivity(root, data.card || safeId, nowMs);
  const workActive = work.ageMs !== null && work.ageMs <= wedgeThresholdMs;
  const effectiveAgeMs = work.ageMs !== null && (heartbeatAgeMs === null || work.ageMs < heartbeatAgeMs)
    ? work.ageMs
    : heartbeatAgeMs;
  const ageSec = effectiveAgeMs !== null ? Math.round(effectiveAgeMs / 1000) : null;
  const telemetry = Object.assign({}, meta, {
    ageMs: effectiveAgeMs,
    ageSec,
    workActive,
    workLatestMtimeMs: work.latestMtimeMs,
  });

  if (!pidAliveFn(pid)) return baseClassification(data.card || safeId, 'dead', 'pid_not_alive', telemetry);
  if (detectLaunchPrompt(data.lastOutputSnippet) && effectiveAgeMs !== null && effectiveAgeMs > promptStaleMs) {
    return baseClassification(data.card || safeId, 'launch-prompt', 'launch_prompt_stale', telemetry);
  }
  if ((heartbeatAgeMs !== null && heartbeatAgeMs <= wedgeThresholdMs) || workActive) {
    const reason = workActive && (heartbeatAgeMs === null || heartbeatAgeMs > wedgeThresholdMs)
      ? 'work_activity'
      : 'recent_heartbeat';
    return baseClassification(data.card || safeId, 'busy', reason, telemetry);
  }
  const hostHealth = readHostHealth(root, opts);
  if (hostHealth.status === 'CRITICAL') {
    return baseClassification(data.card || safeId, 'busy', 'deferred_memory_critical',
      Object.assign({}, telemetry, { deferredByMemoryPressure: true }));
  }
  return baseClassification(data.card || safeId, 'wedged', 'silent_beyond_threshold', telemetry);
}

function classifyRunner(root, cardId, opts) {
  const safeId = safeCardId(cardId);
  const o = opts || {};
  const nowMs = Number.isFinite(Number(o.nowMs)) ? Number(o.nowMs) : Date.now();
  const filePath = busyStatePath(root, safeId);
  const loaded = readBusyJson(filePath);
  if (loaded.state === 'missing') return baseClassification(safeId, 'idle', 'no_busy_file');
  if (loaded.state === 'corrupt') return baseClassification(safeId, 'unknown', 'corrupt_state');

  const data = loaded.data;
  const heartbeatAgeMs = resolveActivityAge(data, filePath, nowMs);
  if (String(data.state || '').toLowerCase() === 'idle') {
    const pid = Number(data.pid);
    return baseClassification(data.card || safeId, 'idle', 'explicit_idle', {
      actor: data.actor || null,
      pid: Number.isInteger(pid) && pid > 0 ? pid : null,
      gen: data.gen || null,
      engine: data.engine || null,
      model: data.model || null,
      startedAt: data.startedAt || null,
      updatedAt: data.updatedAt || null,
      ageMs: heartbeatAgeMs,
      ageSec: heartbeatAgeMs !== null ? Math.round(heartbeatAgeMs / 1000) : null,
    });
  }
  return classifyActiveRunner({ root, safeId, data, heartbeatAgeMs, opts: o, nowMs });
}

function cardSortKey(card) {
  const m = /(\d+)/.exec(String(card || ''));
  return m ? Number(m[1]) : Number.MAX_SAFE_INTEGER;
}

function scanRunners(root, opts) {
  const o = opts || {};
  const hostHealth = readHostHealth(root, o);
  const summary = { busy: 0, idle: 0, wedged: 0, launchPrompt: 0, dead: 0, unknown: 0 };
  const dir = runnersDir(root);
  let entries = [];
  try {
    if (fs.statSync(dir).isDirectory()) {
      entries = fs.readdirSync(dir).filter((f) => /\.busy\.json$/i.test(f));
    }
  } catch {
    entries = [];
  }
  const runners = [];
  for (const file of entries) {
    const cardId = file.replace(/\.busy\.json$/i, '');
    const entry = classifyRunner(root, cardId, Object.assign({}, o, { hostHealth }));
    runners.push(entry);
    if (entry.status === 'busy') summary.busy += 1;
    else if (entry.status === 'idle') summary.idle += 1;
    else if (entry.status === 'wedged') summary.wedged += 1;
    else if (entry.status === 'launch-prompt') summary.launchPrompt += 1;
    else if (entry.status === 'dead') summary.dead += 1;
    else summary.unknown += 1;
  }
  runners.sort((a, b) => cardSortKey(a.card) - cardSortKey(b.card) || String(a.card).localeCompare(String(b.card)));
  return { runners, summary, hostHealth };
}

function tempBaseDir() {
  const env = process.env.FORMA_TEST_TMP;
  if (env) {
    try {
      fs.mkdirSync(env, { recursive: true });
      if (fs.statSync(env).isDirectory()) return env;
    } catch { /* fallback to os.tmpdir() */ }
  }
  return os.tmpdir();
}

function findDeadPid() {
  for (const cand of [999999, 999998, 999991, 888889, 777779]) {
    if (!isPidAlive(cand)) return cand;
  }
  for (let p = 999000; p < 999500; p += 1) {
    if (!isPidAlive(p)) return p;
  }
  throw new Error('unable to find a dead PID for self-test');
}

function resolveWavesModule() {
  const candidates = [
    path.resolve(__dirname, '../dashboard/data/waves.cjs'),
    path.resolve(__dirname, '../.forma/dashboard/data/waves.cjs'),
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function testRunnerClassifications(assert, tmp, nowMs, deadPid) {
  const okHealth = { status: 'OK' };
  const recentIso = new Date(nowMs - 5000).toISOString();
  const launchIso = new Date(nowMs - 45000).toISOString();
  const staleIso = new Date(nowMs - 300000).toISOString();

  const bRec = writeBusyState(tmp, 'lane-1', {
    actor: 'Run', pid: process.pid, state: 'busy', startedAt: recentIso, updatedAt: recentIso,
  });
  assert.ok(bRec.gen && bRec.gen.length > 8, 'gen token generated');
  assert.strictEqual(classifyRunner(tmp, 'lane-1', { nowMs, hostHealth: okHealth }).status, 'busy');

  writeBusyState(tmp, 'lane-2', {
    actor: 'Run', pid: deadPid, state: 'idle', startedAt: staleIso, updatedAt: staleIso,
  });
  assert.strictEqual(classifyRunner(tmp, 'lane-2', { nowMs, hostHealth: okHealth }).status, 'idle');
  assert.strictEqual(classifyRunner(tmp, 'lane-9', { nowMs, hostHealth: okHealth }).status, 'idle');

  writeBusyState(tmp, 'lane-3', {
    actor: 'Run', pid: process.pid, state: 'busy', startedAt: staleIso, updatedAt: staleIso,
  });
  const wedged = classifyRunner(tmp, 'lane-3', { nowMs, hostHealth: okHealth });
  assert.strictEqual(wedged.status, 'wedged');
  assert.strictEqual(wedged.deferredByMemoryPressure, false);

  const deferred = classifyRunner(tmp, 'lane-3', { nowMs, hostHealth: { status: 'CRITICAL' } });
  assert.strictEqual(deferred.status, 'busy');
  assert.strictEqual(deferred.deferredByMemoryPressure, true);

  writeBusyState(tmp, 'lane-4', {
    actor: 'Run', pid: process.pid, state: 'busy', startedAt: launchIso, updatedAt: launchIso,
    lastOutputSnippet: 'Trust this folder? Press Enter to continue',
  });
  assert.strictEqual(detectLaunchPrompt('Trust this folder?'), true);
  assert.strictEqual(detectLaunchPrompt('All unit tests passed'), false);
  assert.strictEqual(classifyRunner(tmp, 'lane-4', { nowMs, hostHealth: okHealth }).status, 'launch-prompt');

  writeBusyState(tmp, 'lane-5', {
    actor: 'Run', pid: deadPid, state: 'busy', startedAt: recentIso, updatedAt: recentIso,
  });
  assert.strictEqual(classifyRunner(tmp, 'lane-5', { nowMs, hostHealth: okHealth }).status, 'dead');

  fs.mkdirSync(runnersDir(tmp), { recursive: true });
  fs.writeFileSync(busyStatePath(tmp, 'lane-6'), '{corrupt-json', 'utf8');
  assert.strictEqual(classifyRunner(tmp, 'lane-6', { nowMs, hostHealth: okHealth }).status, 'unknown');
}

function testGenAndWorkActivity(assert, tmp, nowMs) {
  const okHealth = { status: 'OK' };
  const staleIso = new Date(nowMs - 300000).toISOString();

  const rec = writeBusyState(tmp, 'lane-7', {
    actor: 'Run', pid: process.pid, state: 'busy', startedAt: staleIso, updatedAt: staleIso,
  });
  assert.strictEqual(clearBusyState(tmp, 'lane-7', 'wrong-gen').cleared, false);
  assert.strictEqual(fs.existsSync(busyStatePath(tmp, 'lane-7')), true, 'mismatch must keep busy file');

  const workFile = path.join(tmp, 'project', 'cards', 'lane-7', 'work', 'probe.log');
  fs.mkdirSync(path.dirname(workFile), { recursive: true });
  fs.writeFileSync(workFile, 'writing output\n', 'utf8');
  const workTouchSec = (nowMs - 10000) / 1000;
  fs.utimesSync(workFile, workTouchSec, workTouchSec);

  const quietWithWork = classifyRunner(tmp, 'lane-7', { nowMs, hostHealth: okHealth });
  assert.strictEqual(quietWithWork.status, 'busy');
  assert.strictEqual(quietWithWork.workActive, true);
  assert.strictEqual(quietWithWork.reason, 'work_activity');

  assert.strictEqual(clearBusyState(tmp, 'lane-7', rec.gen).cleared, true);
  assert.strictEqual(fs.existsSync(busyStatePath(tmp, 'lane-7')), false, 'matching gen removes busy file');

  const scan = scanRunners(tmp, { nowMs, hostHealth: okHealth });
  assert.deepEqual(scan.summary, { busy: 1, idle: 1, wedged: 1, launchPrompt: 1, dead: 1, unknown: 1 });
}

function testWavesIntegration(assert, tmp, nowMs) {
  const wavesModPath = resolveWavesModule();
  if (!wavesModPath) return false;
  const { buildWaves } = require(wavesModPath);
  const cards = [{
    code: 'lane-1', num: 101, title: 'Active runner lane',
    epic: '3. Protocol', status: 'in-progress', assignee: 'Run', labels: ['wave-2'],
  }];
  const payload = buildWaves(tmp, {
    cards, persist: false, vitalsOpts: { nowMs, hostHealth: { status: 'OK' } },
  });
  assert.ok(payload && Array.isArray(payload.epics), 'buildWaves returns { epics, runnerVitals }');
  assert.ok(payload.runnerVitals && Array.isArray(payload.runnerVitals.runners), 'runnerVitals attached');
  assert.strictEqual(payload.runnerVitals.summary.busy, 1);
  const card = payload.epics[0].waves[0].ready_cards[0];
  assert.ok(card.runner && card.runner.status === 'busy', 'active wave card enriched with runner telemetry');
  assert.strictEqual(card.runner.pid, process.pid);
  assert.strictEqual(card.runner.workActive, false);
  assert.strictEqual(card.runner.deferredByMemoryPressure, false);
  return true;
}

function runSelfTest() {
  const assert = require('assert');
  const tmp = fs.mkdtempSync(path.join(tempBaseDir(), 'runner-vitals-test-'));
  try {
    const nowMs = Date.now();
    const deadPid = findDeadPid();
    testRunnerClassifications(assert, tmp, nowMs, deadPid);
    testGenAndWorkActivity(assert, tmp, nowMs);
    const wavesTested = testWavesIntegration(assert, tmp, nowMs);
    console.log(`PASS: runner-vitals self-test (6 states, gen-guard, work/, CRITICAL deferral${wavesTested ? ', waves.cjs' : ''})`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function formatScanText(report) {
  const s = report.summary;
  const lines = [
    `runner-vitals: total=${report.runners.length} busy=${s.busy} idle=${s.idle} wedged=${s.wedged} launch-prompt=${s.launchPrompt} dead=${s.dead} unknown=${s.unknown} hostHealth=${report.hostHealth.status}`,
  ];
  for (const r of report.runners) {
    lines.push(`  - ${r.card}: status=${r.status} pid=${r.pid ?? 'none'} ageSec=${r.ageSec ?? 'none'} workActive=${r.workActive} deferred=${r.deferredByMemoryPressure} reason=${r.reason}`);
  }
  return lines.join('\n');
}

function printHelp() {
  console.log([
    'runner-vitals.cjs - zero-token runner supervisor.',
    '',
    'Usage:',
    '  node .forma/scripts/runner-vitals.cjs --scan [--root <dir>] [--json]',
    '  node .forma/scripts/runner-vitals.cjs --self-test',
    '  node .forma/scripts/runner-vitals.cjs --help',
  ].join('\n'));
}

module.exports = {
  DEFAULT_PROMPT_STALE_MS,
  DEFAULT_WEDGE_THRESHOLD_MS,
  isPidAlive,
  writeBusyState,
  clearBusyState,
  detectLaunchPrompt,
  inspectWorkActivity,
  readHostHealth,
  classifyRunner,
  scanRunners,
};

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    printHelp();
    process.exit(0);
  }
  if (args.includes('--self-test')) {
    runSelfTest();
    process.exit(0);
  }
  if (args.includes('--scan')) {
    const ri = args.indexOf('--root');
    const root = ri >= 0 && args[ri + 1] ? path.resolve(args[ri + 1]) : process.cwd();
    const report = scanRunners(root);
    if (args.includes('--json')) console.log(JSON.stringify(report, null, 2));
    else console.log(formatScanText(report));
    process.exit(0);
  }
  printHelp();
  process.exit(0);
}
