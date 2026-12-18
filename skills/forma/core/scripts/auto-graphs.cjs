#!/usr/bin/env node
// The auto-build of the Kit graphs after the project's files change: debounce and lock, no model.
//   node .forma/scripts/auto-graphs.cjs touch [file]  - mark "dirty"; with no worker yet - start one as a separate process
//   node .forma/scripts/auto-graphs.cjs --worker      - internal: waits for quiet, builds, repeats while the mark is fresher than the build
// Quiet - DEBOUNCE_MS without new marks; one worker at a time - a lock file (a stale lock is removed).
// A media file change under project/cards/*/assets/ updates only the model-free describer queue
// (resources.cjs auto --no-vision) without triggering heavy graph rebuilds for card text drafts.
// A build failure is not rethrown: the hook must not block writes.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const { acquireLock, releaseLock, transferLock, isPidAlive } = require('./lease-lock.cjs');

function findRoot() {
  if (process.env.FORMA_ROOT) return path.resolve(process.env.FORMA_ROOT);
  const direct = path.resolve(__dirname, '..', '..');
  if (fs.existsSync(path.join(direct, '.forma')) || fs.existsSync(path.join(direct, 'project'))) return direct;
  let d = __dirname;
  for (;;) {
    if (fs.existsSync(path.join(d, '.forma', 'dashboard')) || fs.existsSync(path.join(d, '.devtool', 'features'))) return d;
    const parent = path.dirname(d);
    if (parent === d) break;
    d = parent;
  }
  return direct;
}

const ROOT = findRoot();
const DIR = path.join(ROOT, '.forma', 'dashboard', '.cache');
const STAMP = path.join(DIR, 'graphs-dirty');
const RES_STAMP = path.join(DIR, 'resources-dirty');
const LOCK = path.join(DIR, 'graphs.lock');
const LOG = path.join(DIR, 'graphs-auto.log');
const DEBOUNCE_MS = Number(process.env.AUTO_GRAPHS_DEBOUNCE_MS) || 30000;
const STALE_LOCK_MS = 10 * 60 * 1000;
const POLL_MS = 2000;
const LOCK_ACTOR = 'auto-graphs';
const CARD_ASSET_MEDIA_RE = /(?:^|\/)project\/cards\/[^/]+\/assets\/.+\.(?:png|jpe?g|webp|gif|avif|svg|ico|bmp|tiff?|heic|mp4|mov|webm|mkv|avi|mp3|wav|ogg|m4a|flac)$/i;
const CARD_PATH_RE = /(?:^|\/)project\/cards\//i;

const now = () => Date.now();
const mtime = f => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = s => { try { fs.appendFileSync(LOG, new Date().toISOString() + ' ' + s + '\n'); } catch { /* the log is optional */ } };

function mark(file = STAMP) {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(file, String(now()));
}

function takeLock() {
  try {
    return acquireLock(LOCK, { actor: LOCK_ACTOR, pid: process.pid, minAgeMs: STALE_LOCK_MS }).acquired;
  } catch {
    return false;
  }
}

const dropLock = () => {
  try {
    releaseLock(LOCK, { actor: LOCK_ACTOR, pid: process.pid });
  } catch { /* already removed */ }
};

function resolveEnginesLib() {
  const candidates = [
    path.join(ROOT, '.forma', 'dashboard', 'lib', 'engines.cjs'),
    path.resolve(__dirname, '../dashboard/lib/engines.cjs'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      try { return require(p); } catch { /* ignore */ }
    }
  }
  return null;
}

function resolveScript(name) {
  const candidates = [
    path.join(__dirname, name),
    path.join(ROOT, '.forma', 'scripts', name),
  ];
  const hit = candidates.find((p) => fs.existsSync(p));
  if (hit) return hit;
  const engines = resolveEnginesLib();
  if (engines && typeof engines.loadAdapters === 'function' && typeof engines.sourcesOf === 'function') {
    for (const adapter of engines.loadAdapters(ROOT)) {
      const src = engines.sourcesOf(adapter);
      if (src && src.scriptsDir) {
        const cand = path.join(ROOT, ...String(src.scriptsDir).split('/'), name);
        if (fs.existsSync(cand)) return cand;
      }
    }
  }
  return null;
}

function classifyTouchTarget(filePath) {
  if (!filePath) return 'full';
  const norm = String(filePath).replace(/\\/g, '/');
  if (CARD_ASSET_MEDIA_RE.test(norm)) return 'resources-only';
  if (CARD_PATH_RE.test(norm)) return 'ignore';
  return 'full';
}

function touch(filePath) {
  const mode = classifyTouchTarget(filePath);
  if (mode === 'ignore') return;
  mark(mode === 'resources-only' ? RES_STAMP : STAMP);
  if (!takeLock()) return;                       // the worker is already waiting or building - it will see the fresh mark
  try {
    const child = spawn(process.execPath, [__filename, '--worker'], { cwd: ROOT, detached: true, stdio: 'ignore', windowsHide: true });
    if (!child || !child.pid) {
      dropLock();
      return;
    }
    transferLock(LOCK, { actor: LOCK_ACTOR, fromPid: process.pid, toPid: child.pid });
    child.unref();
  } catch {
    dropLock();
  }
}

async function ensureWorkerLock() {
  const lockOpts = { actor: LOCK_ACTOR, pid: process.pid, minAgeMs: STALE_LOCK_MS };
  let res = acquireLock(LOCK, lockOpts);
  for (let i = 0; i < 10 && !res.acquired; i += 1) {
    await sleep(25);
    res = acquireLock(LOCK, lockOpts);
  }
  return res.acquired;
}

async function worker() {
  const ownsLock = await ensureWorkerLock();
  if (!ownsLock) return;
  try {
    let fullBuiltAt = 0;
    for (;;) {
      while (now() - Math.max(mtime(STAMP), mtime(RES_STAMP)) < DEBOUNCE_MS) {
        acquireLock(LOCK, { actor: LOCK_ACTOR, pid: process.pid, minAgeMs: STALE_LOCK_MS });
        await sleep(POLL_MS);
      }
      acquireLock(LOCK, { actor: LOCK_ACTOR, pid: process.pid, minAgeMs: STALE_LOCK_MS });
      const started = now();
      const needFull = mtime(STAMP) > fullBuiltAt;
      // The resources registry first (a quiet no-vision pass); its failure never blocks the graphs.
      const resScript = resolveScript('resources.cjs');
      if (resScript) {
        const ra = spawnSync(process.execPath, [resScript, 'auto', '--no-vision'], { cwd: ROOT, encoding: 'utf8', windowsHide: true });
        if (ra.status !== 0) log('resources auto fail code=' + ra.status + ' ' + String(ra.stderr || '').split('\n')[0]);
      }
      if (needFull) {
        fullBuiltAt = started;
        const kitScript = resolveScript('build-kit-graphs.cjs');
        const r = kitScript
          ? spawnSync(process.execPath, [kitScript], { cwd: ROOT, encoding: 'utf8', windowsHide: true })
          : { status: 1, stderr: 'build-kit-graphs.cjs not found' };
        const engineScript = resolveScript('build-engine-graph.cjs');
        if (engineScript) {
          const re = spawnSync(process.execPath, [engineScript], { cwd: ROOT, encoding: 'utf8', windowsHide: true });
          if (re.status !== 0) log('engine graph fail code=' + re.status + ' ' + String(re.stderr || '').split('\n')[0]);
        }
        log(r.status === 0 ? `ok ${Math.round((now() - started) / 1000)}s` : `fail code=${r.status} ${String(r.stderr || '').split('\n')[0]}`);
      } else {
        log(`resources-queue ok ${Math.round((now() - started) / 1000)}s`);
      }
      if (Math.max(mtime(STAMP), mtime(RES_STAMP)) <= started) break; // no edits happened during the build - done
    }
  } catch (err) { log('worker error ' + (err && err.message)); }
  finally { dropLock(); }
}

function selfTest() {
  const assert = require('assert');
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP) ? process.env.FORMA_TEST_TMP : os.tmpdir();
  const dir = fs.mkdtempSync(path.join(base, 'auto-graphs-test-'));
  try {
    const testLock = path.join(dir, 'graphs.lock');
    fs.writeFileSync(testLock, `other-actor\t${process.pid}\t1\t1\n`, 'utf8');
    const busy = acquireLock(testLock, { actor: LOCK_ACTOR, pid: process.pid, minAgeMs: STALE_LOCK_MS });
    assert.strictEqual(busy.acquired, false, 'live PID lock protected');
    assert.strictEqual(busy.code, 6, 'live lock returns code 6');
    fs.unlinkSync(testLock);

    let deadPid = 999999;
    while (isPidAlive(deadPid)) deadPid -= 1;
    const nowTs = Date.now();
    fs.writeFileSync(testLock, `dead-actor\t${deadPid}\t${nowTs}\t${nowTs}\n`, 'utf8');
    const reclaimed = acquireLock(testLock, { actor: LOCK_ACTOR, pid: process.pid, minAgeMs: STALE_LOCK_MS });
    assert.strictEqual(reclaimed.acquired, true, 'dead PID lock reclaimed immediately');
    assert.strictEqual(reclaimed.reclaimed, true, 'reclaimed flag set');
    const xfer = transferLock(testLock, { actor: LOCK_ACTOR, fromPid: process.pid, toPid: deadPid });
    assert.strictEqual(xfer.transferred, true, 'transferLock hands lease to child PID');
    releaseLock(testLock, { force: true });
    assert.strictEqual(classifyTouchTarget('project/cards/card-1/notes.md'), 'ignore');
    assert.strictEqual(classifyTouchTarget('project/cards/card-1/assets/img.png'), 'resources-only');
    assert.strictEqual(classifyTouchTarget('src/app.js'), 'full');
    console.log('PASS: auto-graphs self-test (green)');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const cmd = process.argv[2];
const fi = process.argv.indexOf('--file');
const fileArg = fi >= 0 ? process.argv[fi + 1] : (process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : process.env.FORMA_CHANGED_FILE || '');
if (cmd === 'touch') touch(fileArg);
else if (cmd === '--worker') worker();
else if (cmd === '--self-test') selfTest();
else { console.error('auto-graphs: touch [file] | --worker | --self-test'); process.exit(2); }
