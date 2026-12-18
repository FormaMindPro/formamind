#!/usr/bin/env node
// The board check of .devtool/features/ - part of the core, one for all engines (AGENTS.md §6–7).
// Epics and goals, route labels and stages, card materials, spend lines (§3), the Core closing.
// The checks themselves - the registry `.forma/board/checks/`: one check - one file, the order - in `.forma/board/checks/index.cjs`.
//
//   node .forma/board/check-board.cjs [--root <dir>] [<card-id>]   - all the board violations; with <card-id> - only this card's lines.
//   Exit: 0 - no violations, 1 - there are (printed line by line, with the «— » prefix).
// Module: require('./check-board.cjs').checkBoard(root) → [lines of violations]. The engine calls it
// from its reconciliation (sync-engines) and from its card-write hook. --root names the project whose
// board is checked (new-card.cjs passes it when it has written into another project's board).

const fs = require('fs');
const path = require('path');
const { runChecks } = require('../dashboard/lib/checks.cjs');
const CHECKS = require('./checks/index.cjs');
const { setActiveSnapshot } = require('./checks/support/lines.cjs');

const ROOT = path.resolve(__dirname, '..', '..');

// Checks that inspect only global repo/protocol state or spawn standalone self-test subprocesses
// and never evaluate an individual board card. Skipped on the single-card fast path ({ onlyCard }).
const GLOBAL_ONLY_CHECKS = new Set([
  'check-ready',
  'check-english-code',
  'docs-privacy',
  'route-regression',
  'plumb-name-gate',
  'law-external-exits',
  'law-push-verify-rule',
  'law-thresholds-declared',
  'check-register',
  'changelog-sync',
  'root-clean',
]);

const normKey = process.platform === 'win32'
  ? (p) => path.resolve(p).toLowerCase()
  : (p) => path.resolve(p);

function isUtf8Opts(opts) {
  return opts === 'utf8' || opts === 'utf-8'
    || Boolean(opts && typeof opts === 'object' && (opts.encoding === 'utf8' || opts.encoding === 'utf-8'));
}

/** Single-pass read of `.devtool/features/` and `done/` shared across all checks in one run. */
function buildSnapshot(root) {
  const resolvedRoot = path.resolve(root);
  const boardDir = path.join(resolvedRoot, '.devtool', 'features');
  const doneDir = path.join(boardDir, 'done');
  const files = [];
  const texts = new Map();
  const _exists = new Map();
  const _dirs = new Map();
  const _texts = new Map();

  for (const dir of [boardDir, doneDir]) {
    const dirKey = normKey(dir);
    let exists = false;
    try { exists = fs.existsSync(dir); } catch { exists = false; }
    _exists.set(dirKey, exists);
    if (!exists) continue;
    let entries;
    try { entries = fs.readdirSync(dir); } catch { continue; }
    _dirs.set(dirKey, entries);
    for (const name of entries) {
      if (!name.endsWith('.md')) continue;
      const fp = path.join(dir, name);
      const fk = normKey(fp);
      let text;
      try { text = fs.readFileSync(fp, 'utf8'); } catch { continue; }
      files.push(fp);
      texts.set(fp, text);
      _exists.set(fk, true);
      _texts.set(fk, text);
    }
  }

  return {
    root: resolvedRoot,
    rootKey: normKey(resolvedRoot),
    boardDir,
    doneDir,
    files,
    texts,
    cardContents: texts,
    lines: null,
    _exists,
    _dirs,
    _texts,
  };
}

/** Run `fn` with scoped in-memory caching for snapshot board directories and card reads. */
function withSnapshotCache(snapshot, fn) {
  const origExists = fs.existsSync;
  const origReaddir = fs.readdirSync;
  const origRead = fs.readFileSync;
  const prevSnap = setActiveSnapshot(snapshot);
  const { _exists, _dirs, _texts } = snapshot;

  fs.existsSync = function cachedExistsSync(p) {
    if (typeof p === 'string' && p.indexOf('features') >= 0) {
      const k = normKey(p);
      if (_exists.has(k)) return _exists.get(k);
    }
    return origExists.apply(this, arguments);
  };
  fs.readdirSync = function cachedReaddirSync(p, opts) {
    if (opts == null && typeof p === 'string' && p.indexOf('features') >= 0) {
      const k = normKey(p);
      if (_dirs.has(k)) return _dirs.get(k).slice();
    }
    return origReaddir.apply(this, arguments);
  };
  fs.readFileSync = function cachedReadFileSync(p, opts) {
    if (isUtf8Opts(opts) && typeof p === 'string' && p.indexOf('features') >= 0) {
      const k = normKey(p);
      if (_texts.has(k)) return _texts.get(k);
    }
    return origRead.apply(this, arguments);
  };

  try {
    return fn();
  } finally {
    fs.existsSync = origExists;
    fs.readdirSync = origReaddir;
    fs.readFileSync = origRead;
    setActiveSnapshot(prevSnap);
  }
}

/** The board violations of the project `root` (by default - the project the script lies in), in the registry's order.
 *  `infoOrOpts` - either an optional `info` array (backward-compatible) or `{ info, onlyCard, skipGlobal }`. */
function checkBoard(root, infoOrOpts) {
  const opts = Array.isArray(infoOrOpts)
    ? { info: infoOrOpts }
    : (infoOrOpts && typeof infoOrOpts === 'object' ? infoOrOpts : {});
  const resolvedRoot = root ? path.resolve(root) : ROOT;
  const info = Array.isArray(opts.info) ? opts.info : undefined;
  const onlyCards = Array.isArray(opts.onlyCard)
    ? opts.onlyCard.filter(Boolean)
    : (typeof opts.onlyCard === 'string' && opts.onlyCard ? [opts.onlyCard] : null);
  const skipGlobal = Boolean(opts.skipGlobal || onlyCards);
  const activeChecks = skipGlobal ? CHECKS.filter((c) => !GLOBAL_ONLY_CHECKS.has(c.id)) : CHECKS;
  const snapshot = buildSnapshot(resolvedRoot);
  const ctx = {
    root: resolvedRoot,
    ...(info ? { info } : {}),
    snapshot,
    ...(onlyCards ? { onlyCard: onlyCards.length === 1 ? onlyCards[0] : onlyCards } : {}),
  };
  const findings = withSnapshotCache(snapshot, () => runChecks(activeChecks, ctx));
  return onlyCards ? findings.filter((p) => onlyCards.some((cid) => p.includes(cid))) : findings;
}

module.exports = { checkBoard, CHECKS, buildSnapshot, GLOBAL_ONLY_CHECKS };

if (require.main === module) {
  const argv = process.argv.slice(2);
  const at = argv.indexOf('--root');
  const root = at >= 0 ? argv.splice(at, 2)[1] : undefined;
  const id = argv[0];
  const info = [];
  const problems = checkBoard(root, info).filter((p) => !id || p.includes(id));
  for (const n of info.filter((n) => !id || n.includes(id))) console.log('    · ' + n);
  for (const p of problems) console.log('    — ' + p);
  process.exit(problems.length ? 1 : 0);
}
