// guard-route-transition.cjs: the route gate (AGENTS.md section 2, prohibition 12), the position marker
// (section 4) and the clean card of Run (prohibition 7), plus their use in card-move.cjs,
// dispatch-node.cjs and dispatch-prompt.cjs. Fixture codes are dynamic; source stays ASCII (prohibition 19).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { makeFixture } = require('./helpers/fixture.cjs');

const GUARD = require('../skills/forma/core/rules/guard-route-transition.cjs');
const DAY = new Date().toISOString().slice(0, 10);

const CARD = [
  '---',
  'id: "probe"',
  'status: "in-progress"',
  'assignee: "Run"',
  '---',
  '# probe',
  '',
  '## Task',
  'do the probe',
  '',
  '## Kit',
  '- Role: fixture',
  '',
  '## History',
  '- `Run`, ' + DAY + ': attempt, a past failure',
  '',
  '## Result',
  '',
].join('\n');

let fx;
test.before(() => { fx = makeFixture(); });
test.after(() => { if (fx) fx.cleanup(); });

test('the route gate blocks a direct return to Run', () => {
  const blocked = [
    { status: 'review', assignee: 'Intent' },
    { status: 'done', assignee: 'Core' },
    { status: 'backlog', assignee: 'Spec' },
    { status: 'todo', assignee: 'Intent' },
  ];
  for (const state of blocked) {
    const r = GUARD.checkTransition({ to: 'run', ...state });
    assert.equal(r.allowed, false, JSON.stringify(state));
    assert.match(r.reason, /direct return to Run/);
  }
});

test('the route gate lets Kit kitting and the live continuation through', () => {
  assert.equal(GUARD.checkTransition({ to: 'run', status: 'todo', assignee: 'Kit' }).allowed, true);
  assert.equal(GUARD.checkTransition({ to: 'run', status: 'in-progress', assignee: 'Run' }).allowed, true);
  assert.equal(GUARD.checkTransition({ to: 'run', status: 'in-progress', assignee: 'Kit' }).allowed, true);
  assert.equal(GUARD.checkTransition({ to: 'run', status: 'in-progress', assignee: 'Intent' }).allowed, true);
  assert.equal(GUARD.checkTransition({ to: 'run', status: 'backlog', assignee: 'Spec', epic: '7. Production channels', hasKit: true }).allowed, true, 'Epic 7 from Spec with filled Kit');
  assert.equal(GUARD.checkTransition({ to: 'run', status: 'backlog', assignee: 'Spec', epic: '7. Production channels', hasKit: false }).allowed, false, 'Epic 7 from Spec without Kit stays blocked');
  assert.equal(GUARD.checkTransition({ to: 'run' }).allowed, true, 'a legacy card without state');
  for (const to of ['kit', 'intent', 'accept', 'close']) {
    assert.equal(GUARD.checkTransition({ to, status: 'review', assignee: 'Intent' }).allowed, true, to);
  }
});

test('the Run dispatch gate needs a card in execution', () => {
  assert.equal(GUARD.checkRunDispatch('---\nstatus: "in-progress"\n---\n').allowed, true);
  assert.equal(GUARD.checkRunDispatch('---\nid: "x"\n---\n').allowed, true, 'legacy card');
  for (const status of ['review', 'done', 'backlog', 'todo']) {
    const r = GUARD.checkRunDispatch('---\nstatus: "' + status + '"\nassignee: "Intent"\n---\n');
    assert.equal(r.allowed, false, status);
    assert.match(r.reason, /in execution/);
  }
});

test('the position marker is the first line of the handoff', () => {
  for (const marker of GUARD.POSITION_MARKERS) {
    assert.equal(GUARD.checkPositionMarker(marker + '\nCard address: x').ok, true, marker);
  }
  assert.equal(GUARD.checkPositionMarker('just do it\nassembling').ok, false);
  assert.equal(GUARD.checkPositionMarker('').ok, false);
});

test('the clean Run card cuts the History zone only', () => {
  const clean = GUARD.cleanCardForRun(CARD);
  assert.match(clean, /## Task[\s\S]*do the probe/);
  assert.match(clean, /## Kit[\s\S]*Role: fixture/);
  assert.match(clean, /## Result/);
  assert.doesNotMatch(clean, /## History/);
  assert.doesNotMatch(clean, /past failure/);
  assert.equal(GUARD.stripHistory('no heading here'), 'no heading here');
});

test('card-move: a direct return to Run is refused before any write', () => {
  const code = 'card-' + (900 + 7) + '-route-probe';
  const file = path.join(fx.root, '.devtool', 'features', code + '.md');
  fs.writeFileSync(file, CARD.replace('status: "in-progress"', 'status: "review"')
    .replace('assignee: "Run"', 'assignee: "Intent"'));
  const r = spawnSync(process.execPath, ['.forma/board/card-move.cjs', String(900 + 7), '--to', 'run', '--note', 'probe', '--dry'],
    { cwd: fx.root, encoding: 'utf8', env: fx.env });
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /direct return to Run/);
  assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /stage exec/);
});

test('dispatch-node: a Run dispatch on a review card is refused', () => {
  const card = path.join(fx.root, 'review-probe.md');
  fs.writeFileSync(card, CARD.replace('status: "in-progress"', 'status: "review"')
    .replace('assignee: "Run"', 'assignee: "Intent"'));
  const r = spawnSync(process.execPath, [path.join(fx.root, '.claude', 'scripts', 'dispatch-node.cjs'),
    '--root', fx.root, '--node', 'Run', '--card', card, '--marker', 'holding course', '--engine', 'claude'],
  { cwd: fx.root, encoding: 'utf8', env: fx.env });
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /in execution/);
});

test('dispatch-prompt: the Run prompt is clean and opens with the marker', () => {
  const { build } = require(path.join(fx.root, '.claude', 'scripts', 'dispatch-prompt.cjs'));
  const card = path.join(fx.root, 'prompt-probe.md');
  fs.writeFileSync(card, CARD);

  const run = build({ node: 'Run', card, marker: 'holding course', withTask: true, root: fx.root });
  assert.ok(run.prompt, JSON.stringify(run));
  assert.match(run.prompt, /^holding course/);
  assert.match(run.prompt, /do the probe/);
  assert.match(run.prompt, /Role: fixture/);
  assert.doesNotMatch(run.prompt, /## History/);
  assert.doesNotMatch(run.prompt, /past failure/);

  const kit = build({ node: 'Kit', card, marker: 'assembling', withTask: true, root: fx.root });
  assert.ok(kit.prompt, JSON.stringify(kit));
  assert.match(kit.prompt, /do the probe/);
  assert.doesNotMatch(kit.prompt, /Role: fixture/);
});
