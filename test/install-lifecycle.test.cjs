// The lifecycle of an installed project: an update does not only refresh the engines named on the
// command line. Every engine zone still on disk has its role mirror regenerated from .claude/agents,
// so a mirror file whose source role was removed is cleaned instead of surviving the update.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const FORMA = path.resolve(__dirname, '..', 'bin', 'forma.cjs');
const tmps = [];

const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-life-')); tmps.push(d); return d; };
const run = (dir, ...flags) => spawnSync(process.execPath, [FORMA, 'init', '--dir', dir, '--board', 'skip', '--yes', ...flags], { encoding: 'utf8' });
const node = (dir, rel, ...args) => spawnSync(process.execPath, [path.join(dir, rel), ...args], { cwd: dir, encoding: 'utf8' });

test.after(() => { for (const d of tmps) fs.rmSync(d, { recursive: true, force: true }); });

test('an update regenerates the mirror of a zone it did not reinstall: a stale .dsh role is removed', () => {
  const dir = tmp();
  const first = run(dir, '--engines', 'claude,dsh');
  assert.equal(first.status, 0, first.stdout + first.stderr);
  const stale = path.join(dir, '.dsh', 'agents', 'plumb-haiku.md');
  fs.mkdirSync(path.dirname(stale), { recursive: true });
  fs.writeFileSync(stale, '# stale mirror file\n');
  assert.ok(fs.existsSync(stale), 'the fixture is in place');

  // --engines claude narrows the install: DSH is not reinstalled, but its zone stays on disk.
  const update = run(dir, '--engines', 'claude');
  assert.equal(update.status, 0, update.stdout + update.stderr);
  assert.equal(fs.existsSync(stale), false, 'the update must remove the stale DSH mirror role');
  const check = node(dir, path.join('.dsh', 'scripts', 'gen-roles.cjs'), '--check');
  assert.equal(check.status, 0, check.stdout + check.stderr);
});

test('an update syncs the Gemini mirror and removes a stale role there too', () => {
  const dir = tmp();
  const first = run(dir, '--engines', 'claude,gemini');
  assert.equal(first.status, 0, first.stdout + first.stderr);
  const stale = path.join(dir, '.agents', 'plugins', 'forma', 'agents', 'plumb-haiku.md');
  fs.mkdirSync(path.dirname(stale), { recursive: true });
  fs.writeFileSync(stale, '# stale mirror file\n');
  assert.ok(fs.existsSync(stale), 'the fixture is in place');

  const update = run(dir, '--engines', 'claude');
  assert.equal(update.status, 0, update.stdout + update.stderr);
  assert.equal(fs.existsSync(stale), false, 'the update must remove the stale Gemini mirror role');
  assert.match(update.stdout, /gemini roles: mirror rebuilt/);
});
