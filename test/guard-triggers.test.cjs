'use strict';

// 18-scenario test matrix for v0.0.98 constructive helper triggers,
// Kit -> Plumb -> Run closed loop (C2), route-9 (C3), and board-queue dedupe/TTL.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { evaluateHelperTrigger, checkKitPlumbLoop } = require('../skills/forma/core/rules/guard-triggers.cjs');
const { checkTransition } = require('../skills/forma/core/rules/guard-route-transition.cjs');
const bq = require('../skills/forma/core/scripts/board-queue.cjs');

function withTmp(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-trg-'));
  try {
    fs.mkdirSync(path.join(dir, '.forma', 'living'), { recursive: true });
    fs.mkdirSync(path.join(dir, '.forma', 'board'), { recursive: true });
    fs.copyFileSync(
      path.join(__dirname, '..', 'skills', 'forma', 'core', 'board', 'boards.json'),
      path.join(dir, '.forma', 'board', 'boards.json'),
    );
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// 1-4: Deny each of the 4 trigger-gated helpers without an active event (enforce mode)
for (const helper of ['Broker', 'Describer', 'Archivist', 'Executor']) {
  test(`guard-triggers: deny ${helper} without trigger event`, () => withTmp((root) => {
    const r = evaluateHelperTrigger({ root, helper, card: 'card-' + 101, mode: 'enforce', engine: 'gemini' });
    assert.equal(r.decision, 'deny');
    assert.equal(r.reasonCode, 'missing_trigger');
    assert.equal(r.helper, helper);
  }));
}

// 5-8: Allow each of the 4 trigger-gated helpers with a matching unacked event
const MATCH_CASES = [
  ['Broker', 'project.start'],
  ['Describer', 'assets.unindexed'],
  ['Archivist', 'goal.closed'],
  ['Executor', 'hygiene.alert'],
];
for (const [helper, evName] of MATCH_CASES) {
  test(`guard-triggers: allow ${helper} with trigger ${evName}`, () => withTmp((root) => {
    const app = bq.appendEvent(root, { event: evName, card: 'card-' + 102 });
    assert.equal(app.ok, true);
    const r = evaluateHelperTrigger({ root, helper, card: 'card-' + 102, mode: 'enforce', engine: 'gemini' });
    assert.equal(r.decision, 'allow');
    assert.equal(r.reasonCode, 'trigger_matched');
    assert.equal(r.matchedEvent.event, evName);
  }));
}

// 9: Deny Kit -> Run after role created without subsequent Plumb reading
test('Kit -> Plumb loop: deny when role created lacks subsequent Plumb reading', () => {
  const hist = [
    '- `Plumb`, 2026-12-22 10:00: jev — role run-text, 55 % (gap 10, clarity 3), below threshold.',
    '- `Kit`, 2026-12-22 10:05: role created: run-custom-x.',
  ].join('\n');
  const r = checkKitPlumbLoop(hist);
  assert.equal(r.allowed, false);
  assert.equal(r.needsRetest, true);
  assert.equal(r.stop, false);
});

// 10: Allow Kit -> Run after role created + subsequent green Plumb reading
test('Kit -> Plumb loop: allow after role created with subsequent green Plumb', () => {
  const hist = [
    '- `Plumb`, 2026-12-22 10:00: jev — role run-text, 55 % (gap 10, clarity 3), below threshold.',
    '- `Kit`, 2026-12-22 10:05: role created: run-custom-x.',
    '- `Plumb`, 2026-12-22 10:08: jev — role run-custom-x, 92 % (gap 70, clarity 4), fits.',
  ].join('\n');
  const r = checkKitPlumbLoop(hist);
  assert.equal(r.allowed, true);
  assert.equal(r.stop, false);
  assert.equal(r.consecutiveMisses, 0);
});

// 11: Stop on 2nd consecutive below-threshold Plumb miss
test('Kit -> Plumb loop: stop on 2nd consecutive miss', () => {
  const hist = [
    '- `Plumb`, 2026-12-22 10:00: jev — role run-text, 55 %, below threshold.',
    '- `Kit`, 2026-12-22 10:05: role extended: run-text.',
    '- `Plumb`, 2026-12-22 10:08: jev — role run-text, 60 %, below threshold.',
  ].join('\n');
  const r = checkKitPlumbLoop(hist);
  assert.equal(r.allowed, false);
  assert.equal(r.stop, true);
  assert.equal(r.consecutiveMisses, 2);
});

// 12-14: core.cycle_closed wakes Broker and Executor; cycle.volume_reached wakes Archivist
test('core.cycle_closed triggers Broker', () => withTmp((root) => {
  bq.appendEvent(root, { event: 'core.cycle_closed', board: 'balance', goal: 'goal-channels' });
  const r = evaluateHelperTrigger({ root, helper: 'Broker', mode: 'enforce' });
  assert.equal(r.decision, 'allow');
  assert.equal(r.matchedEvent.event, 'core.cycle_closed');
}));

test('core.cycle_closed triggers Executor', () => withTmp((root) => {
  bq.appendEvent(root, { event: 'core.cycle_closed', board: 'balance', goal: 'goal-channels' });
  const r = evaluateHelperTrigger({ root, helper: 'Executor', mode: 'enforce' });
  assert.equal(r.decision, 'allow');
  assert.equal(r.matchedEvent.event, 'core.cycle_closed');
}));

test('cycle.volume_reached triggers Archivist (and Describer stays asleep on wave.closed)', () => withTmp((root) => {
  bq.appendEvent(root, { event: 'wave.closed', board: 'channels' });
  const desc = evaluateHelperTrigger({ root, helper: 'Describer', mode: 'enforce' });
  assert.equal(desc.decision, 'deny');

  bq.appendEvent(root, { event: 'cycle.volume_reached', board: 'balance' });
  const arch = evaluateHelperTrigger({ root, helper: 'Archivist', mode: 'enforce' });
  assert.equal(arch.decision, 'allow');
  assert.equal(arch.matchedEvent.event, 'cycle.volume_reached');
}));

// 15: Deduplication by dedupe_key in board-queue.cjs
test('board-queue: duplicate unacked event with same dedupe_key is skipped', () => withTmp((root) => {
  const r1 = bq.appendEvent(root, { event: 'core.cycle_closed', dedupe_key: 'cc:goal-1:1' });
  const r2 = bq.appendEvent(root, { event: 'core.cycle_closed', dedupe_key: 'cc:goal-1:1' });
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, true);
  assert.equal(r2.deduped, true);
  assert.equal(r2.id, r1.id);
  assert.equal(bq.readEvents(root, { unacked: true }).length, 1);
}));

// 16: Expired event past ttl_s is ignored by readEvents & guard-triggers
test('board-queue + guard-triggers: expired event past ttl_s does not open trigger', () => withTmp((root) => {
  const oldTs = new Date(Date.now() - 120 * 1000).toISOString();
  bq.appendEvent(root, { event: 'hygiene.alert', ts: oldTs, ttl_s: 30 });
  const active = bq.readEvents(root, { unacked: true });
  assert.equal(active.length, 0);
  const r = evaluateHelperTrigger({ root, helper: 'Executor', mode: 'enforce' });
  assert.equal(r.decision, 'deny');
}));

// 17: Legacy card without frontmatter state stays neutral
test('guard-route-transition: legacy card without state stays allowed', () => {
  const r = checkTransition({ to: 'run', status: null, assignee: null, labels: [] });
  assert.equal(r.allowed, true);
  assert.equal(r.legacy, true);
});

// 18: Epic 7 direct Intent -> Run requires filled Kit (and blocks stage skip)
test('route-9: Intent with Kit allowed, without Kit denied, stage skip denied', () => {
  assert.equal(checkTransition({ to: 'run', status: 'backlog', assignee: 'Intent', epic: '7. Production channels', hasKit: true }).allowed, true);
  assert.equal(checkTransition({ to: 'run', status: 'backlog', assignee: 'Intent', epic: '7. Production channels', hasKit: false }).allowed, false);
  assert.equal(checkTransition({ to: 'accept', status: 'backlog', assignee: 'Intent', epic: '7. Production channels' }).allowed, false);
});
