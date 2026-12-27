'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const check = require('./route0-clean-close.cjs');
const { isEpic9Solo, inspectIntentSoloClose, run } = check;

const C = (n) => 'card' + '-' + n;
const D = ['2026', '12', '01'].join('-');

function makeCard({ status = 'done', epic = '9. Results', labels = ['goal-results'], history = '', result = '' } = {}) {
  const labelStr = labels.map((l) => JSON.stringify(l)).join(', ');
  return [
    '---',
    `id: "${C(900)}-test"`,
    `status: "${status}"`,
    'priority: "medium"',
    'assignee: null',
    `epic: "${epic}"`,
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
  assert.equal(typeof isEpic9Solo, 'function');
  assert.equal(typeof inspectIntentSoloClose, 'function');
});

test('isEpic9Solo matches Epic 9 and sub-epics 9.N and ignores other epics', () => {
  assert.equal(isEpic9Solo('9. Results'), true);
  assert.equal(isEpic9Solo('9.1. Release goals'), true);
  assert.equal(isEpic9Solo('7. Channels'), false);
  assert.equal(isEpic9Solo('3. Protocol'), false);
  assert.equal(isEpic9Solo(''), false);
});

test('clean closed Epic 9 (Intent solo) card produces no warnings', () => {
  const text = makeCard({
    history: [
      `- \`Intent\`, ${D}: stage card \u2014 solo production.`,
      SPEND_LINE,
    ].join('\n'),
    result: 'Completed 2 edits in 1 file; check green.',
  });
  const res = inspectIntentSoloClose(text, { file: `${C(900)}-test.md` });
  assert.equal(res.isEpic9Solo, true);
  assert.equal(res.status, 'done');
  assert.equal(res.hasResult, true);
  assert.equal(res.hasSpend, true);
  assert.equal(res.hasException, false);
  assert.deepEqual(res.warnings, []);
});

test('bypassed closed Epic 9 card warns when Result and spend are missing without exception', () => {
  const text = makeCard({
    history: `- \`Intent\`, ${D}: stage close \u2014 closed.`,
    result: '',
  });
  const res = inspectIntentSoloClose(text, { file: `${C(900)}-test.md` });
  assert.equal(res.hasResult, false);
  assert.equal(res.hasSpend, false);
  assert.equal(res.hasException, false);
  assert.equal(res.warnings.length, 1);
  assert.equal(res.warnings[0].code, 'epic9-solo-bypass');
  assert.equal(res.warnings[0].level, 'warn');
  assert.match(res.warnings[0].message, /empty Result/);
  assert.match(res.warnings[0].message, /no spend line/);
});

test('bypassed closed Epic 9 card warns when only spend line is missing without exception', () => {
  const text = makeCard({
    history: `- \`Intent\`, ${D}: stage close \u2014 done.`,
    result: 'Summary present.',
  });
  const res = inspectIntentSoloClose(text);
  assert.equal(res.hasResult, true);
  assert.equal(res.hasSpend, false);
  assert.equal(res.warnings.length, 1);
  assert.equal(res.warnings[0].code, 'epic9-solo-bypass');
  assert.match(res.warnings[0].message, /no spend line/);
});

test('documented closed Epic 9 card with exception: produces no warnings', () => {
  const text = makeCard({
    history: [
      `- \`Intent\`, ${D}: stage card \u2014 solo fix.`,
      `- \`Intent\`, ${D}: exception: epic-9 solo bypass approved by human for emergency config fix.`,
    ].join('\n'),
    result: '',
  });
  const res = inspectIntentSoloClose(text);
  assert.equal(res.hasException, true);
  assert.deepEqual(res.warnings, []);
});

test('legacy Russian spend line counts as present', () => {
  const text = makeCard({
    history: `- \`Intent\`, ${D}: \u0437\u0430\u0445\u043e\u0434, 500 \u0442\u043e\u043a\u0435\u043d\u043e\u0432 (\u043a\u044d\u0448-\u0447\u0442\u0435\u043d\u0438\u0435 \u043d\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043d\u043e), 3 \u0441, \`abc12345\` \u2014 legacy line`,
    result: 'Done.',
  });
  const res = inspectIntentSoloClose(text);
  assert.equal(res.hasSpend, true);
  assert.deepEqual(res.warnings, []);
});

test('open Epic 9 card does not trigger close warning', () => {
  const text = makeCard({
    status: 'in-progress',
    history: `- \`Intent\`, ${D}: stage exec \u2014 working.`,
    result: '',
  });
  const res = inspectIntentSoloClose(text);
  assert.deepEqual(res.warnings, []);
});

test('closed non-Epic-9 card does not trigger Epic 9 solo close warning', () => {
  const text = makeCard({
    epic: '7. Channels',
    labels: ['goal-channels'],
    history: '',
    result: '',
  });
  const res = inspectIntentSoloClose(text);
  assert.equal(res.isEpic9Solo, false);
  assert.deepEqual(res.warnings, []);
});

test('run() pushes Epic 9 warnings to ctx.info and returns [] without failing', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'epic9-close-check-'));
  try {
    const doneDir = path.join(tmp, '.devtool', 'features', 'done');
    fs.mkdirSync(doneDir, { recursive: true });
    fs.writeFileSync(
      path.join(doneDir, `${C(901)}-bypass.md`),
      makeCard({ epic: '9. Results', labels: ['goal-results'], history: '', result: '' }),
      'utf8',
    );
    fs.writeFileSync(
      path.join(doneDir, `${C(902)}-clean.md`),
      makeCard({ epic: '9. Results', labels: ['goal-results'], history: SPEND_LINE, result: 'Ok.' }),
      'utf8',
    );
    fs.writeFileSync(
      path.join(doneDir, `${C(903)}-epic7.md`),
      makeCard({ epic: '7. Channels', labels: ['goal-channels'], history: '', result: '' }),
      'utf8',
    );

    const info = [];
    const findings = run({ root: tmp, info });
    assert.deepEqual(findings, []);
    assert.equal(info.length, 1);
    assert.ok(info[0].includes(`${C(901)}-bypass.md`) && info[0].includes('epic 9 (Intent solo) closed with'));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
