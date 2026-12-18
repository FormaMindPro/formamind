#!/usr/bin/env node
// The auto-build of the Kit graphs after the project's files change: debounce and lock, no model.
//   node .forma/scripts/auto-graphs.cjs touch [file]  - mark "dirty"; with no worker yet - start one as a separate process
//   node .forma/scripts/auto-graphs.cjs --worker      - internal: waits for quiet, builds, repeats while the mark is fresher than the build
// Quiet - DEBOUNCE_MS without new marks; one worker at a time - a lock file (a stale lock is removed).
// A media file change under project/cards/*/assets/ updates only the model-free describer queue
// (resources.cjs auto --no-vision) without triggering heavy graph rebuilds for card text drafts.
// A build failure is not rethrown: the hook must not block writes.

const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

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
  fs.mkdirSync(DIR, { recursive: true });
  if (mtime(LOCK) && now() - mtime(LOCK) > STALE_LOCK_MS) { try { fs.unlinkSync(LOCK); } catch { /* held by another */ } }
  try { fs.closeSync(fs.openSync(LOCK, 'wx')); return true; } catch { return false; }
}

const dropLock = () => { try { fs.unlinkSync(LOCK); } catch { /* already removed */ } };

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
  const child = spawn(process.execPath, [__filename, '--worker'], { cwd: ROOT, detached: true, stdio: 'ignore', windowsHide: true });
  child.unref();
}

async function worker() {
  try {
    let fullBuiltAt = 0;
    for (;;) {
      while (now() - Math.max(mtime(STAMP), mtime(RES_STAMP)) < DEBOUNCE_MS) {
        fs.utimesSync(LOCK, new Date(), new Date());
        await sleep(POLL_MS);
      }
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

const cmd = process.argv[2];
const fi = process.argv.indexOf('--file');
const fileArg = fi >= 0 ? process.argv[fi + 1] : (process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : process.env.FORMA_CHANGED_FILE || '');
if (cmd === 'touch') touch(fileArg);
else if (cmd === '--worker') worker();
else { console.error('auto-graphs: touch [file] | --worker'); process.exit(2); }
