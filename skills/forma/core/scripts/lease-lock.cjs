#!/usr/bin/env node
'use strict';

/**
 * lease-lock.cjs - atomic PID-verified file leases and locks.
 *
 * Lock payload format (TSV single line):
 *   <actor>\t<pid>\t<start_ms>\t<epoch_ms>\n
 *
 * Pure Node.js, zero external dependencies, strict ASCII (prohibition 19),
 * zero project traces (prohibition 16).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

function sanitizeActor(actor) {
  const clean = String(actor || 'unknown').replace(/[\t\r\n]/g, ' ').trim();
  return clean || 'unknown';
}

function parseLockPayload(raw) {
  if (typeof raw !== 'string') return null;
  const line = raw.replace(/\r?\n$/, '');
  if (!line || line.includes('\n')) return null;
  const parts = line.split('\t');
  if (parts.length !== 4) return null;
  const [actor, pidStr, startStr, epochStr] = parts;
  if (!actor || !/^[1-9]\d*$/.test(pidStr)) return null;
  if (!/^\d+(?:\.\d+)?$/.test(startStr) || !/^\d+(?:\.\d+)?$/.test(epochStr)) return null;
  const pid = Number(pidStr);
  const startMs = Number(startStr);
  const epochMs = Number(epochStr);
  if (!Number.isInteger(pid) || pid <= 0) return null;
  if (!Number.isFinite(startMs) || !Number.isFinite(epochMs)) return null;
  return { actor, pid, startMs, epochMs };
}

function formatLockPayload(holder) {
  return `${holder.actor}\t${holder.pid}\t${holder.startMs}\t${holder.epochMs}\n`;
}

function isPidAlive(pid) {
  const n = Number(pid);
  if (!Number.isInteger(n) || n <= 0) return false;
  try {
    process.kill(n, 0);
    return true;
  } catch (err) {
    return Boolean(err && err.code === 'EPERM');
  }
}

function writeAtomicReplace(lockPath, payload) {
  const suffix = `${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`;
  const tmpPath = `${lockPath}.tmp.${suffix}`;
  try {
    fs.writeFileSync(tmpPath, payload, { encoding: 'utf8', flag: 'wx' });
    fs.renameSync(tmpPath, lockPath);
  } catch (err) {
    try { fs.unlinkSync(tmpPath); } catch { /* ignore cleanup error */ }
    throw err;
  }
}

function unlinkSafe(lockPath) {
  try {
    fs.unlinkSync(lockPath);
    return { ok: true };
  } catch (err) {
    if (err && err.code === 'ENOENT') return { ok: true, missing: true };
    return { ok: false, error: err };
  }
}

function resolveExistingLock(lockPath, ctx) {
  let raw = null;
  try {
    raw = fs.readFileSync(lockPath, 'utf8');
  } catch (err) {
    if (err && err.code === 'ENOENT') return { action: 'retry' };
    raw = null;
  }
  const holder = raw !== null ? parseLockPayload(raw) : null;
  if (holder) {
    if (holder.actor === ctx.actor && holder.pid === ctx.pid) {
      const next = {
        actor: ctx.actor,
        pid: ctx.pid,
        startMs: ctx.hasExplicitStart ? ctx.startMs : holder.startMs,
        epochMs: ctx.nowMs,
      };
      writeAtomicReplace(lockPath, formatLockPayload(next));
      return { action: 'done', result: { acquired: true, renewed: true, reclaimed: false, holder: next } };
    }
    if (isPidAlive(holder.pid)) {
      return { action: 'done', result: { acquired: false, code: 6, reason: 'held_by_live_pid', holder } };
    }
    const rm = unlinkSafe(lockPath);
    if (!rm.ok) return { action: 'done', result: { acquired: false, code: 6, reason: 'unlink_failed', holder } };
    return { action: 'reclaimed' };
  }
  let st;
  try {
    st = fs.statSync(lockPath);
  } catch (err) {
    if (err && err.code === 'ENOENT') return { action: 'retry' };
    return { action: 'done', result: { acquired: false, code: 6, reason: 'unreadable_lock', holder: null } };
  }
  const ageMs = ctx.nowMs - st.mtimeMs;
  if (ageMs >= ctx.minAgeMs) {
    const rm = unlinkSafe(lockPath);
    if (!rm.ok) return { action: 'done', result: { acquired: false, code: 6, reason: 'unlink_failed', holder: null } };
    return { action: 'reclaimed' };
  }
  return { action: 'done', result: { acquired: false, code: 6, reason: 'corrupt_lock_fresh', holder: null } };
}

function acquireLock(lockPath, opts) {
  const o = opts || {};
  const actor = sanitizeActor(o.actor);
  const pid = o.pid != null ? Number(o.pid) : process.pid;
  if (!Number.isInteger(pid) || pid <= 0) {
    return { acquired: false, code: 1, reason: 'invalid_pid', holder: null };
  }
  const nowMs = o.nowMs != null ? Number(o.nowMs) : Date.now();
  const hasExplicitStart = o.startMs != null;
  const startMs = hasExplicitStart ? Number(o.startMs) : nowMs;
  const minAgeMs = o.minAgeMs != null ? Number(o.minAgeMs) : 30000;
  const ctx = { actor, pid, startMs, hasExplicitStart, minAgeMs, nowMs };

  fs.mkdirSync(path.dirname(lockPath), { recursive: true });
  let reclaimed = false;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const holder = { actor, pid, startMs, epochMs: nowMs };
    try {
      fs.writeFileSync(lockPath, formatLockPayload(holder), { flag: 'wx', encoding: 'utf8' });
      return { acquired: true, renewed: false, reclaimed, holder };
    } catch (err) {
      if (!err || err.code !== 'EEXIST') throw err;
    }
    const step = resolveExistingLock(lockPath, ctx);
    if (step.action === 'done') return step.result;
    if (step.action === 'reclaimed') reclaimed = true;
  }
  return { acquired: false, code: 6, reason: 'lock_contention', holder: null };
}

function releaseLock(lockPath, opts) {
  const o = opts || {};
  const actor = sanitizeActor(o.actor);
  const pid = o.pid != null ? Number(o.pid) : process.pid;
  const force = Boolean(o.force);
  if (force) {
    const rm = unlinkSafe(lockPath);
    if (!rm.ok) return { released: false, reason: 'unlink_failed' };
    return { released: true, forced: true, missing: Boolean(rm.missing) };
  }
  let raw;
  try {
    raw = fs.readFileSync(lockPath, 'utf8');
  } catch (err) {
    if (err && err.code === 'ENOENT') return { released: false, reason: 'not_found' };
    return { released: false, reason: 'read_failed' };
  }
  const holder = parseLockPayload(raw);
  if (!holder) return { released: false, reason: 'corrupt_lock' };
  if (holder.actor !== actor || holder.pid !== pid) {
    return { released: false, reason: 'not_owner', holder };
  }
  const rm = unlinkSafe(lockPath);
  if (!rm.ok) return { released: false, reason: 'unlink_failed', holder };
  return { released: true, holder };
}

function transferLock(lockPath, opts) {
  const o = opts || {};
  const actor = sanitizeActor(o.actor);
  const fromPid = o.fromPid != null ? Number(o.fromPid) : process.pid;
  const toPid = Number(o.toPid);
  const nowMs = o.nowMs != null ? Number(o.nowMs) : Date.now();
  if (!Number.isInteger(toPid) || toPid <= 0) {
    return { transferred: false, reason: 'invalid_target_pid' };
  }
  let raw;
  try {
    raw = fs.readFileSync(lockPath, 'utf8');
  } catch (err) {
    if (err && err.code === 'ENOENT') return { transferred: false, reason: 'not_found' };
    return { transferred: false, reason: 'read_failed' };
  }
  const holder = parseLockPayload(raw);
  if (!holder) return { transferred: false, reason: 'corrupt_lock' };
  if (holder.actor !== actor || holder.pid !== fromPid) {
    return { transferred: false, reason: 'not_owner', holder };
  }
  const next = { actor, pid: toPid, startMs: nowMs, epochMs: nowMs };
  writeAtomicReplace(lockPath, formatLockPayload(next));
  return { transferred: true, holder: next };
}

function withLock(lockPath, opts, fn) {
  const lockOpts = typeof opts === 'function' ? {} : (opts || {});
  const task = typeof opts === 'function' ? opts : fn;
  const res = acquireLock(lockPath, lockOpts);
  if (!res.acquired) {
    if (lockOpts.throwOnBusy) {
      const err = new Error('Lock busy: ' + lockPath + ' (' + (res.reason || 'busy') + ')');
      err.code = res.code || 6;
      err.lockResult = res;
      throw err;
    }
    return res;
  }
  let released = false;
  const cleanup = () => {
    if (released) return;
    released = true;
    releaseLock(lockPath, { actor: lockOpts.actor, pid: lockOpts.pid });
  };
  try {
    const out = task(res);
    if (out && typeof out.then === 'function') {
      return out.then(
        (val) => { cleanup(); return val; },
        (err) => { cleanup(); throw err; }
      );
    }
    cleanup();
    return out;
  } catch (err) {
    cleanup();
    throw err;
  }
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
  const candidates = [999999, 999998, 999991, 888889, 777779];
  for (const cand of candidates) {
    if (!isPidAlive(cand)) return cand;
  }
  for (let p = 999000; p < 999500; p += 1) {
    if (!isPidAlive(p)) return p;
  }
  throw new Error('unable to find a dead PID for test');
}

function runSelfTest() {
  const assert = require('assert');
  const tmp = fs.mkdtempSync(path.join(tempBaseDir(), 'lease-lock-test-'));
  const lockFile = path.join(tmp, 'nested', 'test.lock');
  try {
    const t0 = 1700000000000;
    // 1. fresh acquire succeeds
    const r1 = acquireLock(lockFile, { actor: 'actor-a', pid: process.pid, startMs: t0, nowMs: t0 });
    assert.strictEqual(r1.acquired, true, 'fresh acquire should succeed');
    assert.strictEqual(r1.renewed, false, 'fresh acquire is not a renewal');
    const raw1 = fs.readFileSync(lockFile, 'utf8');
    assert.strictEqual(raw1, `actor-a\t${process.pid}\t${t0}\t${t0}\n`, 'TSV payload matches spec');

    // 2. idempotent renew by same actor+pid succeeds
    const r2 = acquireLock(lockFile, { actor: 'actor-a', pid: process.pid, nowMs: t0 + 5000 });
    assert.strictEqual(r2.acquired, true, 'idempotent renew should succeed');
    assert.strictEqual(r2.renewed, true, 'renewed flag should be true');
    assert.strictEqual(r2.holder.startMs, t0, 'original startMs preserved');
    assert.strictEqual(r2.holder.epochMs, t0 + 5000, 'epochMs refreshed');

    // 3. live competitor gets { acquired: false, code: 6 } even when epoch_ms is older than minAgeMs
    const r3 = acquireLock(lockFile, {
      actor: 'other-actor',
      pid: process.pid,
      minAgeMs: 1000,
      nowMs: t0 + 120000,
    });
    assert.strictEqual(r3.acquired, false, 'live PID lock must not be stolen');
    assert.strictEqual(r3.code, 6, 'live contention returns code 6');
    assert.strictEqual(r3.reason, 'held_by_live_pid', 'reason is held_by_live_pid');

    // 4. dead PID lock is reclaimed immediately without waiting minAgeMs
    const deadPid = findDeadPid();
    assert.strictEqual(isPidAlive(deadPid) || isPidAlive(-1) || isPidAlive('bad'), false, 'dead/invalid PIDs');
    const deadLock = path.join(tmp, 'dead.lock');
    const freshNow = Date.now();
    fs.writeFileSync(deadLock, `dead-actor\t${deadPid}\t${freshNow}\t${freshNow}\n`, 'utf8');
    const r4 = acquireLock(deadLock, { actor: 'reclaimer', pid: process.pid, minAgeMs: 600000, nowMs: freshNow + 5 });
    assert.strictEqual(r4.acquired && r4.reclaimed, true, 'dead PID lock reclaimed immediately');

    // 5. release by wrong actor is refused; release by owner succeeds
    const relWrong = releaseLock(deadLock, { actor: 'wrong-actor', pid: process.pid });
    assert.strictEqual(relWrong.released, false, 'wrong actor cannot release');
    assert.strictEqual(relWrong.reason, 'not_owner', 'reason is not_owner');
    assert.strictEqual(fs.existsSync(deadLock), true, 'lock remains after wrong release');
    const relOk = releaseLock(deadLock, { actor: 'reclaimer', pid: process.pid });
    assert.strictEqual(relOk.released && !fs.existsSync(deadLock), true, 'owner release succeeds');

    // 6. withLock executes and releases, and returns busy when held by live PID
    const wlLock = path.join(tmp, 'with.lock');
    const out = withLock(wlLock, { actor: 'wl-owner', pid: process.pid }, () => {
      const busy = withLock(wlLock, { actor: 'wl-other', pid: process.pid }, () => 'never');
      assert.strictEqual(busy.acquired, false, 'nested competitor blocked');
      assert.strictEqual(busy.code, 6, 'nested competitor gets code 6');
      return 'done';
    });
    assert.strictEqual(out, 'done', 'withLock returns callback output');
    assert.strictEqual(fs.existsSync(wlLock), false, 'withLock releases lock on exit');

    console.log('PASS: lease-lock self-test (6/6)');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function printHelp() {
  console.log([
    'lease-lock.cjs - atomic PID-verified file leases and locks.',
    '',
    'Usage:',
    '  node .forma/scripts/lease-lock.cjs --self-test',
    '  node .forma/scripts/lease-lock.cjs --help',
  ].join('\n'));
}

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
  printHelp();
  process.exit(0);
}

module.exports = {
  isPidAlive,
  acquireLock,
  releaseLock,
  transferLock,
  withLock,
  parseLockPayload,
  formatLockPayload,
};
