'use strict';

// The Spec gates: the epic cycle volume (guard-cycle-volume, AGENTS.md section 3), the attempt budget
// cap at card creation (`k:attempts`) and the mandatory Plumb line before the route-7 handover to Run
// (section 2). Fixtures are dynamic (prohibition 16) and live in the resolved temp base.
//
//   node --test .forma/protocol/test/spec-gates.test.cjs

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { makeFixture } = require('./helpers/fixture.cjs');

const GUARD = require('../skills/forma/core/rules/guard-cycle-volume.cjs');
const GUARD_CLI = path.join(__dirname, '..', 'skills', 'forma', 'core', 'rules', 'guard-cycle-volume.cjs');
const NEW_CARD = path.join(__dirname, '..', 'skills', 'forma', 'core', 'board', 'new-card.cjs');

const BASE = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
  ? process.env.FORMA_TEST_TMP
  : os.tmpdir();
const TODAY = new Date().toISOString().slice(0, 10);

const code = (k, slug) => 'card-' + (900 + k) + '-' + slug;

function projectRoot(opts = {}) {
  const root = fs.mkdtempSync(path.join(BASE, 'spec-gates-'));
  const cfg = path.join(root, 'project', 'config');
  fs.mkdirSync(cfg, { recursive: true });
  const attempts = opts.attempts == null ? 3 : opts.attempts;
  const volume = opts.volume == null ? 25 : opts.volume;
  const md = [
    '# probe project',
    '',
    '| Code | Epic | Purpose |',
    '| --- | --- | --- |',
    '| `probe` | lane-probe | a probe lane |',
    '',
    '| Parameter | Value |',
    '| --- | --- |',
    '| Attempts per task <!-- k:attempts --> | ' + attempts + ' |',
    '| Cycle volume, cards (per epic) <!-- k:volume --> | ' + volume + ' |',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(cfg, 'PROJECT.md'), md);
  return root;
}

function putDone(root, name, epic) {
  const done = path.join(root, '.devtool', 'features', 'done');
  fs.mkdirSync(done, { recursive: true });
  fs.writeFileSync(path.join(done, name + '.md'),
    '---\nid: "' + name + '"\nstatus: "done"\nassignee: "Core"\nepic: "' + epic + '"\n---\n\n# ' + name + '\n');
}

function runCli(script, args, options) {
  return spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', ...options });
}

// ---- guard-cycle-volume --------------------------------------------------------------------------

test('guard: volumeGate blocks at and over the threshold, passes below, no threshold - no gate', () => {
  assert.equal(GUARD.volumeGate({ count: 25, volume: 25 }), 'block');
  assert.equal(GUARD.volumeGate({ count: 26, volume: 25 }), 'block');
  assert.equal(GUARD.volumeGate({ count: 24, volume: 25 }), 'pass');
  assert.equal(GUARD.volumeGate({ count: 99, volume: null }), 'pass');
});

test('guard: acceptedCount counts only the epic done/Core cards', () => {
  const root = projectRoot();
  try {
    putDone(root, code(1, 'accepted'), 'lane-probe');
    putDone(root, code(2, 'closed'), 'lane-other');
    fs.writeFileSync(path.join(root, '.devtool', 'features', 'done', code(3, 'waiting') + '.md'),
      '---\nid: "' + code(3, 'waiting') + '"\nstatus: "done"\nassignee: "null"\nepic: "lane-probe"\n---\n');
    assert.equal(GUARD.acceptedCount(root, 'lane-probe'), 1);
    assert.equal(GUARD.acceptedCount(root, 'lane-other'), 1);
    assert.equal(GUARD.acceptedCount(root, 'lane-none'), 0);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('guard: checkCycleVolume denies the epic at its threshold and the CLI exits 1', () => {
  const root = projectRoot({ volume: 2 });
  try {
    putDone(root, code(1, 'a'), 'lane-probe');
    putDone(root, code(2, 'b'), 'lane-probe');
    assert.equal(GUARD.checkCycleVolume({ root, epic: 'lane-probe' }).decision, 'deny');
    assert.equal(GUARD.checkCycleVolume({ root, epic: 'lane-free' }).decision, 'allow');
    const cli = runCli(GUARD_CLI, ['--epic', 'lane-probe', '--root', root]);
    assert.equal(cli.status, 1, cli.stdout + cli.stderr);
    assert.match(cli.stderr, /lane-probe/);
    assert.match(cli.stderr, /2\/2/);
    assert.match(cli.stderr, /core-close/);
    const ok = runCli(GUARD_CLI, ['--epic', 'lane-free', '--root', root]);
    assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

// ---- new-card: budget cap, epic volume -----------------------------------------------------------

test('new-card: a budget above k:attempts is refused before any write', () => {
  const root = projectRoot({ attempts: 3, volume: 25 });
  try {
    const over = runCli(NEW_CARD, ['--root', root, '--kind', 'probe', '--title', 'probe over budget', '--budget', '5', '--dry']);
    assert.equal(over.status, 2, over.stdout + over.stderr);
    assert.match(over.stderr, /budget 5 is above the cap 3/);
    const written = path.join(root, '.devtool', 'features');
    assert.equal(fs.existsSync(written) ? fs.readdirSync(written).filter((n) => n.endsWith('.md')).length : 0, 0);

    const atCap = runCli(NEW_CARD, ['--root', root, '--kind', 'probe', '--title', 'probe at cap', '--budget', '3', '--dry']);
    assert.equal(atCap.status, 0, atCap.stdout + atCap.stderr);
    assert.match(atCap.stdout, /\| 3 \|/);

    const blank = runCli(NEW_CARD, ['--root', root, '--kind', 'probe', '--title', 'probe no budget', '--dry']);
    assert.equal(blank.status, 0, blank.stdout + blank.stderr);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('new-card: a new card does not enter an epic at its volume', () => {
  const root = projectRoot({ attempts: 3, volume: 1 });
  try {
    putDone(root, code(1, 'full'), 'lane-probe');
    const r = runCli(NEW_CARD, ['--root', root, '--kind', 'probe', '--title', 'probe full epic', '--dry']);
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.match(r.stderr, /lane-probe/);
    assert.match(r.stderr, /holds 1\/1/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

// ---- card-move: the Plumb line before route-7 -> Run ---------------------------------------------

let fx;
test.before(() => { fx = makeFixture(); });
test.after(() => { if (fx) fx.cleanup(); });

function cardText(name, history) {
  return [
    '---',
    'id: "' + name + '"',
    'status: "todo"',
    'assignee: "Kit"',
    'epic: "7. Production channels"',
    'labels: ["goal-probe"]',
    'created: "' + TODAY + '"',
    'modified: "' + TODAY + '"',
    '---',
    '# ' + name,
    '',
    '## Task',
    '905 | tooling | probe | 2 | probe',
    '',
    '## Kit',
    'Role: `run-probe`',
    'Skill: probe',
    'Tool: node',
    'Access: local',
    'Data: card',
    'Model: internal, standard',
    '',
    '## History',
    history || '',
    '',
    '## Result',
    '',
  ].join('\n');
}

function writeCard(name, history) {
  const p = path.join(fx.root, '.devtool', 'features', name + '.md');
  fs.writeFileSync(p, cardText(name, history));
  return p;
}

const move = (arg) => runCli('.forma/board/card-move.cjs', [arg, '--to', 'run', '--note', 'probe', '--dry'], { cwd: fx.root, env: fx.env });

test('card-move: route-7 -> Run is refused without a Plumb line, allowed with one', () => {
  const n = 900 + 5;
  const name = code(5, 'route-seven');
  const p = writeCard(name);

  const blocked = move(String(n));
  assert.equal(blocked.status, 2, blocked.stdout + blocked.stderr);
  assert.match(blocked.stderr, /no Plumb line/);
  assert.match(blocked.stderr, /Epic 7/);
  assert.doesNotMatch(fs.readFileSync(p, 'utf8'), /stage exec/);

  fs.writeFileSync(p, cardText(name, '- `Plumb`, ' + TODAY + ': jev - role run-probe, confidence 3, gap 2, clarity 4/4.'));
  // The Run-role gate (guard-run-role.cjs): the named profile must exist in the catalog.
  const catalog = path.join(fx.root, '.claude', 'agents', 'run');
  fs.mkdirSync(catalog, { recursive: true });
  fs.writeFileSync(path.join(catalog, 'run-probe.md'), '# run-probe\n');

  const allowed = move(String(n));
  assert.equal(allowed.status, 0, allowed.stdout + allowed.stderr);
  assert.match(allowed.stdout, /stage exec/);
});

test('card-move: a route-4 card needs no Plumb line', () => {
  const n = 900 + 6;
  const name = code(6, 'route-four');
  fs.writeFileSync(path.join(fx.root, '.devtool', 'features', name + '.md'),
    cardText(name).replace('7. Production channels', '10. Template'));

  const r = move(String(n));
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /stage exec/);
});
