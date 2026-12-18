#!/usr/bin/env node
'use strict';

/**
 * worktree-lane.cjs - Isolated git worktree lane manager with refuse-discard safety.
 *
 * Manages per-card git worktrees under a dedicated lane base directory (default:
 * path.join(process.env.FORMA_TEST_TMP || os.tmpdir(), 'lanes')) on branch
 * `forma-lane/<card-NNN>`.
 *
 * Usage:
 *   node worktree-lane.cjs <create|status|merge|remove|list> --card <card-NNN> [--repo <dir>] [--base-dir <dir>] [--force] [--json] [--self-test] [--help]
 *
 * Safety invariants:
 *   - refuse-discard: `merge` refuses if the lane has uncommitted changes (never discards or resets).
 *   - conflict-safe: if cherry-pick/merge conflicts, aborts cleanly and leaves main working tree untouched.
 *   - Windows longpaths: passes `-c core.longpaths=true` and supports `node_modules` junction.
 *
 * Pure Node.js .cjs, zero external dependencies, strict ASCII (prohibition-19),
 * zero project traces (prohibition-16).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const NL = String.fromCharCode(10);

const HELP = [
  'worktree-lane.cjs - isolated git worktree lanes with refuse-discard safety.',
  '',
  'Usage:',
  '  node worktree-lane.cjs create --card <card-NNN> [--repo <dir>] [--base-dir <dir>]',
  '  node worktree-lane.cjs status --card <card-NNN> [--repo <dir>] [--base-dir <dir>]',
  '  node worktree-lane.cjs merge  --card <card-NNN> [--repo <dir>] [--base-dir <dir>]',
  '  node worktree-lane.cjs remove --card <card-NNN> [--repo <dir>] [--base-dir <dir>] [--force]',
  '  node worktree-lane.cjs list   [--repo <dir>] [--base-dir <dir>] [--json]',
  '  node worktree-lane.cjs --self-test',
].join(NL);

function die(msg, code = 1) {
  console.error('worktree-lane: ' + msg);
  process.exit(code);
}

function defaultBaseDir() {
  const tmp = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
    ? process.env.FORMA_TEST_TMP
    : os.tmpdir();
  return path.join(tmp, 'lanes');
}

function normalizeCard(raw) {
  const s = String(raw || '').trim();
  if (!s) throw new Error('missing --card <card-NNN>');
  const m = s.match(/^(?:card-)?(\d+)(?:-[a-z0-9-]+)?$/i);
  if (m) return 'card-' + m[1].padStart(3, '0');
  if (/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(s) && !s.includes('..')) return s;
  throw new Error('invalid --card identifier: ' + s);
}

function parseArgs(argv) {
  const opts = { cmd: null, card: null, repo: null, baseDir: null, force: false, json: false, selfTest: false, help: false };
  const cmds = new Set(['create', 'status', 'merge', 'remove', 'list']);
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    const nextVal = () => {
      const v = argv[i + 1];
      if (v === undefined || String(v).startsWith('--')) throw new Error(a + ' requires a value');
      i += 1;
      return v;
    };
    if (a === '--card') opts.card = nextVal();
    else if (a === '--repo') opts.repo = path.resolve(nextVal());
    else if (a === '--base-dir') opts.baseDir = path.resolve(nextVal());
    else if (a === '--force') opts.force = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--self-test' || a === '--selftest') opts.selfTest = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else if (!opts.cmd && cmds.has(a)) opts.cmd = a;
    else throw new Error('unknown argument: ' + a);
  }
  return opts;
}

function git(cwd, args, allowFail = false) {
  const full = process.platform === 'win32' ? ['-c', 'core.longpaths=true', ...args] : args;
  const r = spawnSync('git', full, { cwd, encoding: 'utf8', windowsHide: true });
  const out = { status: r.status, stdout: (r.stdout || '').trim(), stderr: (r.stderr || '').trim() };
  if (!allowFail && r.status !== 0) {
    throw new Error('git ' + args.join(' ') + ' failed: ' + (out.stderr || out.stdout || 'exit ' + r.status));
  }
  return out;
}

function repoTopLevel(repoDir) {
  const dir = path.resolve(repoDir || process.cwd());
  const r = git(dir, ['rev-parse', '--show-toplevel']);
  return path.resolve(r.stdout);
}

function laneInfo(opts) {
  const repoRoot = repoTopLevel(opts.repo);
  const baseDir = path.resolve(opts.baseDir || defaultBaseDir());
  const card = normalizeCard(opts.card);
  const branch = 'forma-lane/' + card;
  const laneDir = path.join(baseDir, card);
  return { repoRoot, baseDir, card, branch, laneDir };
}

function branchExists(repoRoot, branch) {
  return git(repoRoot, ['show-ref', '--verify', '--quiet', 'refs/heads/' + branch], true).status === 0;
}

function dirtyFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const r = git(dir, ['status', '--porcelain']);
  return r.stdout ? r.stdout.split(/\r?\n/).filter(Boolean) : [];
}

function createNodeModulesJunction(repoRoot, laneDir) {
  const src = path.join(repoRoot, 'node_modules');
  const dst = path.join(laneDir, 'node_modules');
  if (!fs.existsSync(src) || fs.existsSync(dst)) return false;
  try {
    fs.symlinkSync(src, dst, process.platform === 'win32' ? 'junction' : 'dir');
    return true;
  } catch {
    return false;
  }
}

function unlinkNodeModulesJunction(laneDir) {
  const dst = path.join(laneDir, 'node_modules');
  try {
    const st = fs.lstatSync(dst);
    if (st.isSymbolicLink()) fs.unlinkSync(dst);
  } catch {
    // not a junction/symlink or absent
  }
}

function createLane(opts) {
  const info = laneInfo(opts);
  if (fs.existsSync(info.laneDir)) throw new Error('lane directory already exists: ' + info.laneDir);
  if (branchExists(info.repoRoot, info.branch)) throw new Error('branch already exists: ' + info.branch);
  fs.mkdirSync(info.baseDir, { recursive: true });
  git(info.repoRoot, ['worktree', 'add', '-b', info.branch, info.laneDir, 'HEAD']);
  const linked = createNodeModulesJunction(info.repoRoot, info.laneDir);
  return { ok: true, action: 'create', ...info, nodeModulesJunction: linked };
}

function laneStatus(opts) {
  const info = laneInfo(opts);
  const exists = fs.existsSync(info.laneDir);
  const hasBranch = branchExists(info.repoRoot, info.branch);
  const dirty = exists ? dirtyFiles(info.laneDir) : [];
  let ahead = 0;
  if (hasBranch) {
    const r = git(info.repoRoot, ['rev-list', '--count', 'HEAD..' + info.branch], true);
    ahead = r.status === 0 ? Number(r.stdout || 0) : 0;
  }
  return {
    ok: exists && hasBranch,
    action: 'status',
    ...info,
    exists,
    hasBranch,
    clean: dirty.length === 0,
    dirtyCount: dirty.length,
    dirtyFiles: dirty,
    ahead,
  };
}

function mergeLane(opts) {
  const info = laneInfo(opts);
  if (!fs.existsSync(info.laneDir)) throw new Error('lane directory does not exist: ' + info.laneDir);
  if (!branchExists(info.repoRoot, info.branch)) throw new Error('lane branch does not exist: ' + info.branch);
  const laneDirty = dirtyFiles(info.laneDir);
  if (laneDirty.length > 0) {
    throw new Error('refuse-discard: lane ' + info.card + ' has ' + laneDirty.length + ' uncommitted change(s); commit or clean inside lane before merge');
  }
  const mainDirty = dirtyFiles(info.repoRoot);
  if (mainDirty.length > 0) {
    throw new Error('refused: main repo has ' + mainDirty.length + ' uncommitted change(s); clean main repo before merge');
  }
  const commitsRaw = git(info.repoRoot, ['rev-list', '--reverse', 'HEAD..' + info.branch]).stdout;
  const commits = commitsRaw ? commitsRaw.split(/\r?\n/).filter(Boolean) : [];
  if (!commits.length) {
    return { ok: true, action: 'merge', ...info, merged: 0, mode: 'up-to-date' };
  }
  const isFF = git(info.repoRoot, ['merge-base', '--is-ancestor', 'HEAD', info.branch], true).status === 0;
  if (isFF) {
    git(info.repoRoot, ['merge', '--ff-only', info.branch]);
    return { ok: true, action: 'merge', ...info, merged: commits.length, mode: 'ff-only' };
  }
  const origHead = git(info.repoRoot, ['rev-parse', 'HEAD']).stdout;
  const cp = git(info.repoRoot, ['cherry-pick', ...commits], true);
  if (cp.status !== 0) {
    git(info.repoRoot, ['cherry-pick', '--abort'], true);
    if (git(info.repoRoot, ['rev-parse', 'HEAD']).stdout !== origHead || dirtyFiles(info.repoRoot).length > 0) {
      git(info.repoRoot, ['reset', '--hard', origHead], true);
    }
    throw new Error('merge conflict cherry-picking ' + info.branch + '; aborted cleanly without corrupting main working tree');
  }
  return { ok: true, action: 'merge', ...info, merged: commits.length, mode: 'cherry-pick' };
}

function removeLane(opts) {
  const info = laneInfo(opts);
  const exists = fs.existsSync(info.laneDir);
  const hasBranch = branchExists(info.repoRoot, info.branch);
  if (!opts.force) {
    if (exists) {
      const dirty = dirtyFiles(info.laneDir);
      if (dirty.length > 0) {
        throw new Error('refuse-discard: lane ' + info.card + ' has ' + dirty.length + ' uncommitted change(s) (pass --force to discard)');
      }
    }
    if (hasBranch) {
      const ahead = Number(git(info.repoRoot, ['rev-list', '--count', 'HEAD..' + info.branch], true).stdout || 0);
      if (ahead > 0) {
        throw new Error('refused: lane ' + info.card + ' has ' + ahead + ' unmerged commit(s) (merge first or pass --force)');
      }
    }
  }
  if (exists) {
    unlinkNodeModulesJunction(info.laneDir);
    const rmArgs = opts.force ? ['worktree', 'remove', '--force', info.laneDir] : ['worktree', 'remove', info.laneDir];
    git(info.repoRoot, rmArgs);
  }
  git(info.repoRoot, ['worktree', 'prune'], true);
  if (hasBranch) git(info.repoRoot, ['branch', '-D', info.branch]);
  return { ok: true, action: 'remove', ...info, removed: true };
}

function listLanes(opts) {
  const repoRoot = repoTopLevel(opts.repo);
  const out = git(repoRoot, ['worktree', 'list', '--porcelain']).stdout;
  const lanes = [];
  let cur = {};
  const flush = () => {
    if (cur.branch && cur.branch.startsWith('refs/heads/forma-lane/')) {
      const branch = cur.branch.replace(/^refs\/heads\//, '');
      const card = branch.slice('forma-lane/'.length);
      const dirty = cur.path && fs.existsSync(cur.path) ? dirtyFiles(cur.path).length : 0;
      const ahead = Number(git(repoRoot, ['rev-list', '--count', 'HEAD..' + branch], true).stdout || 0);
      lanes.push({ card, branch, path: cur.path, dirtyCount: dirty, ahead });
    }
    cur = {};
  };
  for (const line of out.split(/\r?\n/)) {
    if (!line.trim()) { flush(); continue; }
    if (line.startsWith('worktree ')) cur.path = line.slice(9).trim();
    else if (line.startsWith('branch ')) cur.branch = line.slice(7).trim();
  }
  flush();
  return { ok: true, action: 'list', repoRoot, lanes };
}

// ---- --self-test ----------------------------------------------------------------------------------

function assertTest(cond, msg) {
  if (!cond) throw new Error('self-test assertion failed: ' + msg);
}

function expectThrow(fn, pattern, label) {
  let err = null;
  try { fn(); } catch (e) { err = e; }
  assertTest(Boolean(err), label + ' should have refused');
  if (pattern) assertTest(pattern.test(err.message), label + ' unexpected error: ' + err.message);
}

function initDisposableRepo(repoDir) {
  fs.mkdirSync(repoDir, { recursive: true });
  git(repoDir, ['init']);
  git(repoDir, ['config', 'user.email', 'test@example.com']);
  git(repoDir, ['config', 'user.name', 'Test User']);
  fs.writeFileSync(path.join(repoDir, 'README.md'), 'base\n', 'utf8');
  git(repoDir, ['add', 'README.md']);
  git(repoDir, ['commit', '-m', 'init']);
}

function testCleanLaneLifecycle(repo, baseDir) {
  const c1 = ['card', '901'].join('-');
  const created = createLane({ card: c1, repo, baseDir });
  assertTest(fs.existsSync(created.laneDir), 'lane dir created');
  const laneFile = path.join(created.laneDir, 'feature.txt');
  fs.writeFileSync(laneFile, 'lane-work\n', 'utf8');
  git(created.laneDir, ['add', 'feature.txt']);
  git(created.laneDir, ['commit', '-m', 'add feature']);
  assertTest(!fs.existsSync(path.join(repo, 'feature.txt')), 'main repo untouched before merge');
  const st = laneStatus({ card: c1, repo, baseDir });
  assertTest(st.clean && st.ahead === 1, 'status shows clean and 1 commit ahead');
  const merged = mergeLane({ card: c1, repo, baseDir });
  assertTest(merged.merged === 1 && fs.readFileSync(path.join(repo, 'feature.txt'), 'utf8') === 'lane-work\n', 'commit merged to main repo');
  const dirtyFile = path.join(created.laneDir, 'uncommitted.txt');
  fs.writeFileSync(dirtyFile, 'keep-me\n', 'utf8');
  expectThrow(() => mergeLane({ card: c1, repo, baseDir }), /refuse-discard/i, 'dirty lane merge');
  assertTest(fs.readFileSync(dirtyFile, 'utf8') === 'keep-me\n', 'dirty file preserved after refuse-discard');
  expectThrow(() => removeLane({ card: c1, repo, baseDir }), /refuse-discard/i, 'dirty lane remove without --force');
  removeLane({ card: c1, repo, baseDir, force: true });
  assertTest(!fs.existsSync(created.laneDir), 'lane dir removed with --force');
}

function testConflictAndNormalRemove(repo, baseDir) {
  fs.writeFileSync(path.join(repo, 'shared.txt'), 'base\n', 'utf8');
  git(repo, ['add', 'shared.txt']);
  git(repo, ['commit', '-m', 'add shared']);
  const c2 = ['card', '902'].join('-');
  const l2 = createLane({ card: c2, repo, baseDir });
  fs.writeFileSync(path.join(l2.laneDir, 'shared.txt'), 'from-lane\n', 'utf8');
  git(l2.laneDir, ['add', 'shared.txt']);
  git(l2.laneDir, ['commit', '-m', 'lane edit']);
  fs.writeFileSync(path.join(repo, 'shared.txt'), 'from-main\n', 'utf8');
  git(repo, ['add', 'shared.txt']);
  git(repo, ['commit', '-m', 'main edit']);
  expectThrow(() => mergeLane({ card: c2, repo, baseDir }), /conflict/i, 'conflict merge');
  assertTest(fs.readFileSync(path.join(repo, 'shared.txt'), 'utf8') === 'from-main\n', 'main file untouched after conflict');
  assertTest(dirtyFiles(repo).length === 0, 'main working tree clean after conflict abort');
  removeLane({ card: c2, repo, baseDir, force: true });

  const c3 = ['card', '903'].join('-');
  const l3 = createLane({ card: c3, repo, baseDir });
  fs.writeFileSync(path.join(l3.laneDir, 'clean.txt'), 'ok\n', 'utf8');
  git(l3.laneDir, ['add', 'clean.txt']);
  git(l3.laneDir, ['commit', '-m', 'clean commit']);
  mergeLane({ card: c3, repo, baseDir });
  removeLane({ card: c3, repo, baseDir });
  assertTest(listLanes({ repo, baseDir }).lanes.length === 0, 'all lanes removed cleanly');
}

function selfTest() {
  const tmpRoot = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
    ? process.env.FORMA_TEST_TMP
    : os.tmpdir();
  const dir = fs.mkdtempSync(path.join(tmpRoot, 'worktree-lane-test-'));
  const repo = path.join(dir, 'repo');
  const baseDir = path.join(dir, 'lanes');
  try {
    initDisposableRepo(repo);
    testCleanLaneLifecycle(repo, baseDir);
    testConflictAndNormalRemove(repo, baseDir);
    console.log('PASS: worktree-lane self-test');
    return 0;
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); } catch { /* ignore transient win32 handle */ }
  }
}

function main(argv) {
  const opts = parseArgs(argv);
  if (opts.help) { console.log(HELP); return 0; }
  if (opts.selfTest) return selfTest();
  if (!opts.cmd) die('missing command <create|status|merge|remove|list> (or --self-test)', 2);
  let res;
  if (opts.cmd === 'create') res = createLane(opts);
  else if (opts.cmd === 'status') res = laneStatus(opts);
  else if (opts.cmd === 'merge') res = mergeLane(opts);
  else if (opts.cmd === 'remove') res = removeLane(opts);
  else if (opts.cmd === 'list') res = listLanes(opts);
  console.log(JSON.stringify(res, null, 2));
  return 0;
}

module.exports = { createLane, laneStatus, mergeLane, removeLane, listLanes, normalizeCard, selfTest };

if (require.main === module) {
  try {
    process.exit(main(process.argv.slice(2)));
  } catch (e) {
    console.error('worktree-lane: ' + e.message);
    process.exit(1);
  }
}
