'use strict';

/**
 * guard-10-epics.test.cjs - targeted unit tests for 10-epic stage:executor routing rules
 * across guard-route-transition.cjs, guard-triggers.cjs, guard-run-role.cjs, and guard-core-cycle.cjs.
 *
 * Pure ASCII (prohibition 19), zero project traces (prohibition 16).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const routeGuard = require('./guard-route-transition.cjs');
const triggerGuard = require('./guard-triggers.cjs');
const roleGuard = require('./guard-run-role.cjs');
const coreGuard = require('./guard-core-cycle.cjs');

const TMP_BASE = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
  ? process.env.FORMA_TEST_TMP
  : os.tmpdir();

test('guard-route-transition: Epic 5 (Core/balance) forbids Intent internal slot', () => {
  const denied = routeGuard.checkTransition({ to: 'intent', status: 'in-progress', assignee: 'Core', epic: '5. Balance' });
  assert.equal(denied.allowed, false);
  assert.match(denied.reason, /Epic 5.*Core.*never Intent/i);

  const ok = routeGuard.checkTransition({ to: 'close', status: 'review', assignee: 'Core', epic: '5. Balance' });
  assert.equal(ok.allowed, true);
});

test('guard-route-transition: Epic 3 (Kit) and Epic 8 (Plumb) short gateways block intent/human/accept and enforce exit gate', () => {
  for (const to of ['intent', 'human', 'accept']) {
    const r3 = routeGuard.checkTransition({ to, status: 'in-progress', assignee: 'Kit', epic: '3. Protocol' });
    assert.equal(r3.allowed, false, 'Epic 3 -> ' + to);
    assert.match(r3.reason, /gateway_no_human/);

    const r8 = routeGuard.checkTransition({ to, status: 'in-progress', assignee: 'Plumb', epic: '8. Competencies' });
    assert.equal(r8.allowed, false, 'Epic 8 -> ' + to);
    assert.match(r8.reason, /gateway_no_human/);
  }
  const failGate = routeGuard.checkTransition({
    to: 'plumb', status: 'in-progress', assignee: 'Kit', epic: '3. Protocol', roleQualityGatePassed: false,
  });
  assert.equal(failGate.allowed, false);
  assert.match(failGate.reason, /role_quality_gate/);

  // Pure v2 contours: Epic 3 stays a short gateway even if a stray legacy label is passed.
  const strayLegacy = routeGuard.checkTransition({
    to: 'intent', status: 'in-progress', assignee: 'Run', epic: '3. Protocol', labels: ['route-7'],
  });
  assert.equal(strayLegacy.allowed, false);
  assert.match(strayLegacy.reason, /gateway_no_human/);
});

test('guard-route-transition: Epic 7 conditional kit:plumb/kit? and no direct return to Run', () => {
  const condOk = routeGuard.checkTransition({
    to: 'run', status: 'backlog', assignee: 'Spec', epic: '7. Channels', hasKit: true, plumbMatched: true,
  });
  assert.equal(condOk.allowed, true);
  assert.equal(condOk.conditionalKitSkipped, true);

  const directReturn = routeGuard.checkTransition({
    to: 'run', status: 'review', assignee: 'Intent', epic: '7. Channels',
  });
  assert.equal(directReturn.allowed, false);
  assert.match(directReturn.reason, /Epic 8 \(Plumb\).*Epic 3 \(Kit\)/);

  assert.equal(routeGuard.checkReturnRoute({ fromEpic: 7, toEpic: 7 }).allowed, false);
  assert.equal(routeGuard.checkReturnRoute({ fromEpic: 7, toEpic: 8, reasonKind: 'role_defect' }).allowed, true);
  assert.equal(routeGuard.checkReturnRoute({ fromEpic: 7, toEpic: 6, reasonKind: 'slicing_or_budget' }).allowed, true);
  assert.equal(routeGuard.checkReturnRoute({ fromEpic: 3, toEpic: 8 }).allowed, true);
  assert.equal(routeGuard.checkReturnRoute({ fromEpic: 3, toEpic: 7 }).allowed, false);
});

test('guard-route-transition: Epics 2/4/10 short service contours under Core forbid Intent and routine human on Epic 10', () => {
  for (const ep of ['2. Structure', '4. Resources', '10. Template']) {
    const r = routeGuard.checkTransition({ to: 'intent', status: 'in-progress', assignee: 'Core', epic: ep });
    assert.equal(r.allowed, false, ep);
    assert.match(r.reason, /short service contour under Core/);
  }
  const r10Human = routeGuard.checkTransition({ to: 'human', status: 'in-progress', assignee: 'Executor', epic: '10. Template' });
  assert.equal(r10Human.allowed, false);
  assert.match(r10Human.reason, /core_only/);
  assert.equal(routeGuard.checkReturnRoute({ fromEpic: 10, toEpic: 5 }).allowed, true);
  assert.equal(routeGuard.checkReturnRoute({ fromEpic: 2, toEpic: 7 }).allowed, false);
});

test('guard-triggers: Epic 3 <-> Epic 8 gateway return and role_quality_gate check', () => {
  assert.equal(triggerGuard.checkGatewayReturn({ fromEpic: 3, toEpic: 7 }).allowed, false);
  assert.equal(triggerGuard.checkGatewayReturn({ fromEpic: 3, toEpic: 8, roleQualityGatePassed: false }).allowed, false);
  assert.equal(triggerGuard.checkGatewayReturn({ fromEpic: 3, toEpic: 8, roleQualityGatePassed: true }).allowed, true);
  assert.equal(triggerGuard.checkGatewayReturn({ fromEpic: 8, toEpic: 7 }).allowed, true);
  assert.equal(triggerGuard.checkGatewayReturn({ fromEpic: 8, toEpic: 3 }).allowed, true);
  assert.equal(triggerGuard.checkGatewayReturn({ fromEpic: 8, toEpic: 6 }).allowed, true);
  assert.equal(triggerGuard.checkGatewayReturn({ fromEpic: 8, toEpic: 9 }).allowed, false);

  const day = ['2031', '01', '01'].join('-');
  const histNoGate = [
    '- `Kit`, ' + day + ' 10:05: role created: run-sample.',
    '- `Plumb`, ' + day + ' 10:08: jev -- role run-sample, 92 %, fits.',
  ].join('\n');
  assert.equal(triggerGuard.checkKitPlumbLoop(histNoGate, { requireRoleQualityGate: true }).allowed, false);
  assert.equal(triggerGuard.checkKitPlumbLoop(histNoGate, { requireRoleQualityGate: true, roleQualityGatePassed: true }).allowed, true);
});

test('guard-run-role: Epic 7 requires Run role; non-Run epics without legacy prod route are exempt', () => {
  const root = fs.mkdtempSync(path.join(TMP_BASE, 'role-10e-'));
  try {
    const cat = path.join(root, '.claude', 'agents', 'run');
    fs.mkdirSync(cat, { recursive: true });
    fs.writeFileSync(path.join(cat, 'run-probe.md'), '# run-probe\n', 'utf8');

    const ep9 = roleGuard.checkRunRole({ root, cardText: '---\nepic: "9. Results"\n---\n## Kit\n- Model: internal\n' });
    assert.equal(ep9.decision, 'allow');
    assert.equal(ep9.exempt, 'epic-9');

    const ep10 = roleGuard.checkRunRole({ root, cardText: '---\nepic: "10. Template"\n---\n## Kit\n- Model: internal\n' });
    assert.equal(ep10.decision, 'allow');
    assert.equal(ep10.exempt, 'epic-10');

    const ep7Missing = roleGuard.checkRunRole({ root, cardText: '---\nepic: "7. Channels"\n---\n## Kit\n- Model: internal\n' });
    assert.equal(ep7Missing.decision, 'deny');

    const legacyEp3Route7 = roleGuard.checkRunRole({
      root,
      cardText: '---\nepic: "3. Protocol"\nlabels: ["route-7"]\n---\n## Kit\n- Model: internal\n',
    });
    assert.equal(legacyEp3Route7.decision, 'deny');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('guard-core-cycle: blocks Intent on Epic 5 and allows Core auto-gate on short service contours (2/4/10)', () => {
  const root = fs.mkdtempSync(path.join(TMP_BASE, 'core-10e-'));
  try {
    const boardCfgDir = path.join(root, '.forma', 'board');
    fs.mkdirSync(boardCfgDir, { recursive: true });
    fs.copyFileSync(
      path.join(__dirname, '..', 'board', 'boards.json'),
      path.join(boardCfgDir, 'boards.json'),
    );

    const denyIntentEp5 = coreGuard.checkCoreCycleGuard({
      toolName: 'invoke_subagent',
      args: { TypeName: 'intent', Role: 'Intent', Prompt: 'Audit Epic 5 balance' },
      epic: '5. Balance',
      root,
    });
    assert.equal(denyIntentEp5.decision, 'deny');
    assert.match(denyIntentEp5.reason, /Epic 5.*Core.*never Intent/i);

    const allowServiceEp10 = coreGuard.checkCoreCycleGuard({
      toolName: 'invoke_subagent',
      args: { TypeName: 'core', Role: 'Core' },
      epic: '10. Template',
      serviceAutoGate: true,
      root,
    });
    assert.equal(allowServiceEp10.decision, 'allow');
    assert.equal(allowServiceEp10.approval_mode, 'core_only');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
