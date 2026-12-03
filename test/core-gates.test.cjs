'use strict';

// The Core gates: the repeat-diagnosis stop (AGENTS.md section 2, prohibition 14) and the journal's
// "What was missing" field (prohibition 5, enforced by the core-closing board check). Fixtures are
// dynamic (prohibition 16) and live in the resolved temp base.
//
//   node --test .forma/protocol/test/core-gates.test.cjs

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const REPEAT = require('../skills/forma/core/rules/core-repeat-diagnosis.cjs');
const CLOSING = require('../skills/forma/core/board/checks/core-closing.cjs');
const REPEAT_CLI = path.join(__dirname, '..', 'skills', 'forma', 'core', 'rules', 'core-repeat-diagnosis.cjs');

const BASE = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
  ? process.env.FORMA_TEST_TMP
  : os.tmpdir();

// Journal markup in the project language, byte-identical from ASCII source through unicode escapes.
const D = {
  circle: '\u041a\u0440\u0443\u0433',
  dot: '\u00b7',
  outcome: '\u0418\u0442\u043e\u0433',
  verdict: '\u0412\u0435\u0440\u0434\u0438\u043a\u0442',
  goal: '\u0426\u0435\u043b\u044c \u043a\u0440\u0443\u0433\u0430',
  missing: '\u0427\u0435\u0433\u043e \u043d\u0435 \u0445\u0432\u0430\u0442\u0438\u043b\u043e',
  notReached: '\u043d\u0435 \u0434\u043e\u0441\u0442\u0438\u0433\u043d\u0443\u0442\u0430',
  reached: '\u0434\u043e\u0441\u0442\u0438\u0433\u043d\u0443\u0442\u0430',
};

/** One journal entry. `missing` - '' (an empty field), null (an absent field) or the line's text; `signature` - an optional `diagnosis:` line. */
function cycle(n, date, reached, node, missing, signature) {
  const verdict = reached ? 'reached' : 'not reached - node `' + node + '`';
  const out = [
    '## ' + D.circle + ' ' + n + ' ' + D.dot + ' ' + date,
    '',
    '**' + D.outcome + ':** ' + (reached ? D.reached : D.notReached) + '. '
      + D.verdict + ' `Core`: ' + verdict + '.',
    '',
    '**' + D.goal + ':** probe',
    '',
  ];
  if (signature) out.push('diagnosis: ' + signature, '');
  if (missing !== null) out.push('**' + D.missing + '**', '', missing, '');
  return out.join('\n');
}

const journalOf = (...entries) => entries.join('\n');

function tempRoot(journalText) {
  const root = fs.mkdtempSync(path.join(BASE, 'core-gates-'));
  const dir = path.join(root, 'project', 'ops');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'JOURNAL.md'), journalText + '\n');
  return root;
}

function doneCard(root, name, assignee) {
  const done = path.join(root, '.devtool', 'features', 'done');
  fs.mkdirSync(done, { recursive: true });
  fs.writeFileSync(path.join(done, name + '.md'),
    '---\nid: "' + name + '"\nstatus: "done"\nassignee: "' + assignee + '"\nepic: "lane-probe"\n---\n');
}

// ---- core-repeat-diagnosis -----------------------------------------------------------------------

test('repeat diagnosis: the same node in two consecutive not-reached cycles stops', () => {
  const raw = journalOf(
    cycle(1, '2026-01-01', false, 'Spec', 'probe gap'),
    cycle(2, '2026-01-02', false, 'Spec', 'probe gap', null)
  );
  const res = REPEAT.detectRepeatDiagnosis({ raw });
  assert.equal(res.stop, true);
  assert.equal(res.node, 'Spec');
  assert.equal(res.cycles.length, 2);
});

test('repeat diagnosis: a different node - no stop (the first fix opened the next layer)', () => {
  const raw = journalOf(
    cycle(1, '2026-01-01', false, 'Spec', 'probe gap'),
    cycle(2, '2026-01-02', false, 'Kit', 'probe gap')
  );
  assert.equal(REPEAT.detectRepeatDiagnosis({ raw }).stop, false);
});

test('repeat diagnosis: a reached latest cycle - no stop', () => {
  const raw = journalOf(
    cycle(1, '2026-01-01', false, 'Spec', 'probe gap'),
    cycle(2, '2026-01-02', true, null, 'probe gap')
  );
  assert.equal(REPEAT.detectRepeatDiagnosis({ raw }).stop, false);
});

test('repeat diagnosis: a single cycle or none - no stop', () => {
  const one = journalOf(cycle(1, '2026-01-01', false, 'Spec', 'probe gap'));
  assert.equal(REPEAT.detectRepeatDiagnosis({ raw: one }).stop, false);
  assert.equal(REPEAT.detectRepeatDiagnosis({ raw: '# journal without entries' }).stop, false);
});

test('repeat diagnosis: an explicit diagnosis line overrides the node word', () => {
  const raw = journalOf(
    cycle(1, '2026-01-01', false, 'Spec', 'probe gap', 'the criterion allows two readings'),
    cycle(2, '2026-01-02', false, 'Intent', 'probe gap', 'the criterion allows two readings')
  );
  assert.equal(REPEAT.detectRepeatDiagnosis({ raw }).stop, true);
});

test('repeat diagnosis: the CLI exits 1 on a repeat and 0 otherwise', () => {
  const stopRoot = tempRoot(journalOf(
    cycle(1, '2026-01-01', false, 'Run', 'probe gap'),
    cycle(2, '2026-01-02', false, 'Run', 'probe gap')
  ));
  const okRoot = tempRoot(journalOf(
    cycle(1, '2026-01-01', false, 'Run', 'probe gap'),
    cycle(2, '2026-01-02', false, 'Kit', 'probe gap')
  ));
  try {
    const stop = spawnSync(process.execPath, [REPEAT_CLI, '--root', stopRoot], { encoding: 'utf8' });
    assert.equal(stop.status, 1, stop.stdout + stop.stderr);
    const ok = spawnSync(process.execPath, [REPEAT_CLI, '--root', okRoot], { encoding: 'utf8' });
    assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  } finally {
    fs.rmSync(stopRoot, { recursive: true, force: true });
    fs.rmSync(okRoot, { recursive: true, force: true });
  }
});

test('repeat diagnosis: the fenced entry template is not a cycle', () => {
  const raw = ['```', cycle(1, '2026-01-01', false, 'Spec', 'probe gap'), cycle(2, '2026-01-02', false, 'Spec', 'probe gap'), '```'].join('\n');
  const res = REPEAT.detectRepeatDiagnosis({ raw });
  assert.equal(res.cycles.length, 0);
  assert.equal(res.stop, false);
});

// ---- core-closing: the "What was missing" field (prohibition 5) ----------------------------------

test('core-closing: an empty or absent "What was missing" field is a violation', () => {
  for (const missing of ['', null]) {
    const root = tempRoot(journalOf(cycle(1, '2026-01-01', true, null, missing)));
    try {
      const found = CLOSING.run({ root, info: [] });
      assert.equal(found.length, 1, found.join('\n'));
      assert.match(found[0], /2026-01-01/);
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
  }
});

test('core-closing: a filled field is not a violation, and the template is not a cycle', () => {
  const raw = ['```', cycle(1, '2026-01-01', false, 'Spec', ''), '```', cycle(2, '2026-01-02', true, null, 'probe gap')].join('\n');
  const root = tempRoot(raw);
  try {
    assert.deepEqual(CLOSING.run({ root, info: [] }), []);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('core-closing: no journal - silence, not an error', () => {
  const root = fs.mkdtempSync(path.join(BASE, 'core-gates-'));
  try {
    assert.deepEqual(CLOSING.run({ root, info: [] }), []);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('core-closing: the accepted queue still lands in info, never in the violations', () => {
  const root = tempRoot(journalOf(cycle(1, '2026-01-01', true, null, 'probe gap')));
  try {
    doneCard(root, 'card-' + (700 + 1) + '-probe', 'Core');
    const info = [];
    const found = CLOSING.run({ root, info });
    assert.deepEqual(found, []);
    assert.equal(info.length, 1);
    assert.match(info[0], /1/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
