// roundtrip-install.test.cjs: `forma init` into an empty temp dir must reproduce the template canon
// file by file - the rules, the scripts, the gates, the roles, the skills - and the install must be
// declared intact. A missing installed file and a rewritten one are both red. The move-damage
// scanner is probed with a glued zone path, so de-identification stays a live claim on the release.
// The test-runner exits 0 when its pattern matches nothing (a vacuum green), so the release gate also
// greps this file's name in the runner output - the release-repair gate checks it.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { gitRun } = require('../scripts/lib/git.cjs');
const { scanCorruption } = require('../scripts/check-release.cjs');

const ROOT = path.resolve(__dirname, '..');
const FORMA = path.join(ROOT, 'bin', 'forma.cjs');
const TEMPLATE = path.join(ROOT, 'skills', 'forma');
// Not whole literals: the scanner must not blush on the file that tests it.
const F = '.' + 'forma/';
const C = '.' + 'claude/';

// The canon trees the installer lays down: template source -> installed path. Every file must land
// byte for byte; the list is the rules, the scripts, the gates, the roles and the skills.
const CANON = [
  ['core/AGENTS.md', 'AGENTS.md'],
  ['core/board', F + 'board'],
  ['core/dashboard/lib', F + 'dashboard/lib'],
  ['core/engines.json', F + 'engines.json'],
  ['core/i18n', F + 'i18n'],
  ['core/manual', F + 'manual'],
  ['core/plumb', F + 'plumb'],
  ['core/rules', F + 'rules'],
  ['core/skills', F + 'skills'],
  ['core/verify', F + 'verify'],
  ['adapters/claude/agents', C + 'agents'],
  ['adapters/claude/hooks', C + 'hooks'],
  ['adapters/claude/rules', C + 'rules'],
  ['adapters/claude/scripts', C + 'scripts'],
];

const made = [];
function tmpDir(prefix) {
  const base = process.env.FORMA_TEST_TMP || path.join(os.tmpdir(), 'forma-tmp');
  fs.mkdirSync(base, { recursive: true });
  const dir = fs.mkdtempSync(path.join(base, prefix));
  made.push(dir);
  return dir;
}
after(() => {
  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true });
});

/** The paths of a tree through "/"; a file itself is `['']`, a missing path is `[]`. */
function walk(abs) {
  if (!fs.existsSync(abs)) return [];
  if (fs.statSync(abs).isFile()) return [''];
  const out = [];
  for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
    if (entry.isDirectory()) for (const rel of walk(path.join(abs, entry.name))) out.push(entry.name + '/' + rel);
    else out.push(entry.name);
  }
  return out;
}

/** Compare a canon list across two roots: missing and rewritten files are named by address. */
function compareCanon(srcRoot, dstRoot, pairs) {
  const missing = [];
  const diff = [];
  for (const [src, dst] of pairs) {
    const srcAbs = path.join(srcRoot, src);
    if (!fs.existsSync(srcAbs)) {
      missing.push(src + ' (the template source itself is absent)');
      continue;
    }
    for (const rel of walk(srcAbs)) {
      const from = path.join(srcAbs, rel);
      const to = path.join(dstRoot, dst, rel);
      const address = rel ? dst + '/' + rel : dst;
      const source = rel ? src + '/' + rel : src;
      if (!fs.existsSync(to)) {
        missing.push(address + ' <- ' + source);
        continue;
      }
      const a = fs.readFileSync(from, 'utf8').replace(/\r\n/g, '\n');
      const b = fs.readFileSync(to, 'utf8').replace(/\r\n/g, '\n');
      if (a !== b) diff.push(address + ' <- ' + source);
    }
  }
  return { missing, diff };
}

const installs = {};
function install(lang) {
  if (installs[lang]) return installs[lang];
  const dir = tmpDir('roundtrip-' + lang + '-');
  const res = spawnSync(
    process.execPath,
    [FORMA, 'init', '--dir', dir, '--yes', '--board', 'skip', '--no-dashboard', '--lang', lang],
    { encoding: 'utf8', cwd: ROOT, timeout: 600000 }
  );
  installs[lang] = { dir, res };
  return installs[lang];
}

function assertCanon(lang) {
  const { dir, res } = install(lang);
  const detail = String(res.stderr || '').slice(0, 1500) + String(res.stdout || '').slice(-1500);
  assert.equal(res.status, 0, 'forma init --lang ' + lang + ' failed: ' + detail);
  assert.match(String(res.stdout), /install is intact/, 'the installer must report an intact install (' + lang + '): ' + detail);
  const { missing, diff } = compareCanon(TEMPLATE, dir, CANON);
  assert.deepEqual(missing, [], 'files missing from the ' + lang + ' install: ' + missing.join(', '));
  assert.deepEqual(diff, [], 'files that do not match the template in the ' + lang + ' install: ' + diff.join(', '));
}

test('a fresh ru install reproduces the template canon', () => {
  assertCanon('ru');
});

test('a fresh en install reproduces the template canon', () => {
  assertCanon('en');
});

test('the comparison turns red on a missing file and on a rewritten file', () => {
  const { dir } = install('ru');
  // A rewritten file: the source copy carries one extra line.
  const mutated = tmpDir('roundtrip-mutated-');
  fs.mkdirSync(path.join(mutated, 'core'), { recursive: true });
  const agent = fs.readFileSync(path.join(TEMPLATE, 'core', 'AGENTS.md'), 'utf8');
  fs.writeFileSync(path.join(mutated, 'core', 'AGENTS.md'), agent + '\nrewritten\n');
  const changed = compareCanon(mutated, dir, [['core/AGENTS.md', 'AGENTS.md']]);
  assert.deepEqual(changed.missing, []);
  assert.equal(changed.diff.length, 1, 'a rewritten installed file must be a diff, got: ' + JSON.stringify(changed));
  // A missing file: an empty destination root has nothing at the installed address.
  const empty = tmpDir('roundtrip-empty-');
  const absent = compareCanon(TEMPLATE, empty, [['core/engines.json', F + 'engines.json']]);
  assert.equal(absent.missing.length, 1, 'a missing installed file must be named, got: ' + JSON.stringify(absent));
  assert.deepEqual(absent.diff, []);
});

function repoWith(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roundtrip-scan-'));
  gitRun(dir, 'init', '-q');
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), text);
  }
  gitRun(dir, 'add', '-A');
  return dir;
}

test('the move-damage scanner catches a glued zone path and leaves the honest one alone', () => {
  const damaged = repoWith({ 'damaged.md': 'the hook lives in ' + 'node' + C + 'hooks/guard-delete.sh\n' });
  const damage = scanCorruption(damaged);
  assert.equal(damage.length, 1, 'the glued path must be one finding, got: ' + JSON.stringify(damage));
  assert.match(damage[0].rule || '', /glued-path/);
  const honest = repoWith({ 'honest.md': 'the hook lives in ' + 'node ' + C + 'hooks/guard-delete.sh\n' });
  assert.deepEqual(scanCorruption(honest), [], 'a spaced path is honest and must stay quiet');
});
