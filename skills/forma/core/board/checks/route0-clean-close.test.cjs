'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const check = require('./route0-clean-close.cjs');
const { extractOverlays, inspectRoute0AndOverlays, run } = check;

const C = (n) => 'card' + '-' + n;
const D = ['2026', '12', '01'].join('-');

function makeCard({ status = 'done', labels = ['goal-protocol', 'route-0'], history = '', result = '' } = {}) {
  const labelStr = labels.map((l) => JSON.stringify(l)).join(', ');
  return [
    '---',
    `id: "${C(900)}-test"`,
    `status: "${status}"`,
    'priority: "medium"',
    'assignee: null',
    'epic: "3. Project protocol"',
    `created: "${D}T00:00:00.000Z"`,
    `labels: [${labelStr}]`,
    '---',
    `# ${C(900)} \u00b7 Test card`,
    '',
    '## Task',
    '900 \u00b7 tooling | Test deliverable | check: ok | 3 | human',
    '',
    '## Kit',
    '',
    '## History',
    history,
    '',
    '## Result',
    result,
    '',
  ].join('\n');
}

const SPEND_LINE = `- \`Intent\`, ${D}: attempt, 1 200 tokens (400 cache-read), 100 out, 4 s, \`abc12345\` \u2014 ag: ${C(900)}`;

test('check metadata matches registry contract', () => {
  assert.equal(check.id, 'route0-clean-close');
  assert.equal(check.since, null);
  assert.equal(typeof check.run, 'function');
  assert.equal(typeof extractOverlays, 'function');
  assert.equal(typeof inspectRoute0AndOverlays, 'function');
});

test('clean closed route-0 card produces no warnings', () => {
  const text = makeCard({
    history: [
      `- \`Intent\`, ${D}: route route-0 (why: ready).`,
      SPEND_LINE,
    ].join('\n'),
    result: 'Completed 2 edits in 1 file; check green.',
  });
  const res = inspectRoute0AndOverlays(text, { file: `${C(900)}-test.md` });
  assert.equal(res.isRoute0, true);
  assert.equal(res.status, 'done');
  assert.equal(res.hasResult, true);
  assert.equal(res.hasSpend, true);
  assert.equal(res.hasException, false);
  assert.deepEqual(res.warnings, []);
});

test('bypassed closed route-0 card warns when Result and spend are missing without exception', () => {
  const text = makeCard({
    history: `- \`Intent\`, ${D}: route route-0 (why: ready).`,
    result: '',
  });
  const res = inspectRoute0AndOverlays(text, { file: `${C(900)}-test.md` });
  assert.equal(res.hasResult, false);
  assert.equal(res.hasSpend, false);
  assert.equal(res.hasException, false);
  assert.equal(res.warnings.length, 1);
  assert.equal(res.warnings[0].code, 'route0-bypass');
  assert.equal(res.warnings[0].level, 'warn');
  assert.match(res.warnings[0].message, /empty Result/);
  assert.match(res.warnings[0].message, /no spend line/);
});

test('bypassed closed route-0 card warns when only spend line is missing without exception', () => {
  const text = makeCard({
    history: `- \`Intent\`, ${D}: stage close \u2014 done.`,
    result: 'Summary present.',
  });
  const res = inspectRoute0AndOverlays(text);
  assert.equal(res.hasResult, true);
  assert.equal(res.hasSpend, false);
  assert.equal(res.warnings.length, 1);
  assert.equal(res.warnings[0].code, 'route0-bypass');
  assert.match(res.warnings[0].message, /no spend line/);
});

test('documented closed route-0 card with exception: produces no warnings', () => {
  const text = makeCard({
    history: [
      `- \`Intent\`, ${D}: route route-0 (why: ready).`,
      `- \`Intent\`, ${D}: exception: route-0 bypass approved by human for emergency config fix.`,
    ].join('\n'),
    result: '',
  });
  const res = inspectRoute0AndOverlays(text);
  assert.equal(res.hasException, true);
  assert.deepEqual(res.warnings, []);
});

test('legacy Russian spend line counts as present', () => {
  const text = makeCard({
    history: `- \`Intent\`, ${D}: \u0437\u0430\u0445\u043e\u0434, 500 \u0442\u043e\u043a\u0435\u043d\u043e\u0432 (\u043a\u044d\u0448-\u0447\u0442\u0435\u043d\u0438\u0435 \u043d\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043d\u043e), 3 \u0441, \`abc12345\` \u2014 legacy line`,
    result: 'Done.',
  });
  const res = inspectRoute0AndOverlays(text);
  assert.equal(res.hasSpend, true);
  assert.deepEqual(res.warnings, []);
});

test('open route-0 card does not trigger close warning', () => {
  const text = makeCard({
    status: 'in-progress',
    history: `- \`Intent\`, ${D}: route route-0 (why: ready).`,
    result: '',
  });
  const res = inspectRoute0AndOverlays(text);
  assert.deepEqual(res.warnings, []);
});

test('extractOverlays accepts valid over-1..4 labels and ignores invalid ones', () => {
  assert.deepEqual(
    extractOverlays(['goal-protocol', 'over-1', 'over-4', 'over-9', 'over-0', 'over-2', 'over-1', 'route-0']),
    ['over-1', 'over-4', 'over-2'],
  );
  assert.deepEqual(extractOverlays(null), []);
});

test('valid over-1..4 labels produce no warnings', () => {
  const text = makeCard({
    labels: ['goal-protocol', 'route-0', 'over-1', 'over-2', 'over-3', 'over-4'],
    history: SPEND_LINE,
    result: 'Done.',
  });
  const res = inspectRoute0AndOverlays(text);
  assert.deepEqual(res.overlays, ['over-1', 'over-2', 'over-3', 'over-4']);
  assert.deepEqual(res.invalidOverlays, []);
  assert.deepEqual(res.warnings, []);
});

test('malformed over-9 label triggers invalid-overlay warning', () => {
  const text = makeCard({
    labels: ['goal-protocol', 'route-0', 'over-2', 'over-9', 'over-x'],
    history: SPEND_LINE,
    result: 'Done.',
  });
  const res = inspectRoute0AndOverlays(text);
  assert.deepEqual(res.overlays, ['over-2']);
  assert.deepEqual(res.invalidOverlays, ['over-9', 'over-x']);
  assert.equal(res.warnings.length, 2);
  assert.equal(res.warnings[0].code, 'invalid-overlay');
  assert.match(res.warnings[0].message, /over-9/);
  assert.equal(res.warnings[1].code, 'invalid-overlay');
  assert.match(res.warnings[1].message, /over-x/);
});

test('run() pushes warnings to ctx.info and returns [] without failing', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'route0-check-'));
  try {
    const doneDir = path.join(tmp, '.devtool', 'features', 'done');
    fs.mkdirSync(doneDir, { recursive: true });
    fs.writeFileSync(
      path.join(doneDir, `${C(901)}-bypass.md`),
      makeCard({ labels: ['goal-protocol', 'route-0', 'over-9'], history: '', result: '' }),
      'utf8',
    );
    fs.writeFileSync(
      path.join(doneDir, `${C(902)}-clean.md`),
      makeCard({ labels: ['goal-protocol', 'route-0', 'over-1'], history: SPEND_LINE, result: 'Ok.' }),
      'utf8',
    );

    const info = [];
    const findings = run({ root: tmp, info });
    assert.deepEqual(findings, []);
    assert.equal(info.length, 2);
    assert.ok(info.some((line) => line.includes(`${C(901)}-bypass.md`) && line.includes('route-0 closed with')));
    assert.ok(info.some((line) => line.includes(`${C(901)}-bypass.md`) && line.includes('over-9')));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
