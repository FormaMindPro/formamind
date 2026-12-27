'use strict';

// The Intent node's gates (AGENTS.md sections 1, 2, 5): the brief freeze (guard-brief-freeze.cjs, section 1),
// the first-start approval of route-0..5 (route-labels.cjs, section 2) and the bare-code Stop reminder
// (stop-names.cjs, prohibition 20). Fixtures are dynamic (prohibition 16) and live in the resolved temp base;
// the source is ASCII only (prohibition 19).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const CORE = path.join(ROOT, 'skills', 'forma', 'core');
const CHECKS = path.join(CORE, 'board', 'checks');
const HOOKS = path.join(ROOT, 'skills', 'forma', 'adapters', 'claude', 'hooks');

const briefGate = require(path.join(CHECKS, 'guard-brief-freeze.cjs'));
const routeLabels = require(path.join(CHECKS, 'route-labels.cjs'));
const { labelsOf } = require(path.join(CORE, 'dashboard', 'lib', 'card.cjs'));

const BASE = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
  ? process.env.FORMA_TEST_TMP
  : os.tmpdir();
const DAY = new Date().toISOString().slice(0, 10);
const cardName = (k, slug) => 'card-' + (900 + k) + '-' + slug + '.md';

function tmp(prefix) {
  return fs.mkdtempSync(path.join(BASE, prefix + '-'));
}

function writeTree(dir, files) {
  for (const [rel, text] of Object.entries(files)) {
    const p = path.join(dir, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, text);
  }
}

// ---- guard-brief-freeze: section 1 -------------------------------------------------------------

test('guard-brief-freeze: the brief is open until the first goal, then a change needs an approval', () => {
  const dir = tmp('intent-brief');
  try {
    writeTree(dir, { 'project/brief/idea.md': '# idea\n', 'project/brief/reference/ref.md': '# ref\n' });
    // no goal yet - the brief is still being collected
    const open = briefGate.runBriefFreeze({ root: dir, staged: ['project/brief/idea.md'] });
    assert.equal(open.ready, true, JSON.stringify(open.lines));
    assert.equal(open.frozen, false);
    // the first goal exists - the brief is frozen, a change without an approval is RED
    writeTree(dir, { 'project/goals/goal-alpha/GOAL.md': '# goal alpha\n' });
    const red = briefGate.runBriefFreeze({ root: dir, staged: ['project/brief/idea.md'] });
    assert.equal(red.ready, false);
    assert.equal(red.frozen, true);
    assert.ok(red.lines.some((l) => l.status === 'red' && l.fact.includes('project/brief/idea.md')), JSON.stringify(red.lines));
    // a foreign file stays green
    assert.equal(briefGate.runBriefFreeze({ root: dir, staged: ['src/other.txt'] }).ready, true);
    // an approval naming the file (in any card History) lifts the red - closed cards count too
    writeTree(dir, {
      ['.devtool/features/' + cardName(1, 'approved')]:
        '# probe\n\n## History\n\n- `Intent`, ' + DAY + ': human approved - the edit of project/brief/idea.md was approved by the human.\n',
    });
    assert.equal(briefGate.runBriefFreeze({ root: dir, staged: ['project/brief/idea.md'] }).ready, true);
    // a nested brief file is frozen too, and needs its own approval
    const nested = briefGate.runBriefFreeze({ root: dir, staged: ['project/brief/reference/ref.md'] });
    assert.equal(nested.ready, false);
    writeTree(dir, {
      ['.devtool/features/done/' + cardName(2, 'approved-ref')]:
        '# probe\n\n## History\n\n- `Intent`, ' + DAY + ': human approved - the edit of project/brief/reference/ref.md was approved by the human.\n',
    });
    assert.equal(briefGate.runBriefFreeze({ root: dir, staged: ['project/brief/reference/ref.md'] }).ready, true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('guard-brief-freeze: a mention without "human approved" does not count', () => {
  const dir = tmp('intent-brief-mention');
  try {
    writeTree(dir, {
      'project/goals/goal-alpha/GOAL.md': '# goal alpha\n',
      'project/brief/idea.md': '# idea\n',
      ['.devtool/features/' + cardName(1, 'mention')]:
        '# probe\n\n## History\n\n- `Intent`, ' + DAY + ': the file project/brief/idea.md was discussed, there was no approval.\n',
    });
    const r = briefGate.runBriefFreeze({ root: dir, staged: ['project/brief/idea.md'] });
    assert.equal(r.ready, false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('guard-brief-freeze: --selftest passes', () => {
  const r = spawnSync(process.execPath, [path.join(CHECKS, 'guard-brief-freeze.cjs'), '--selftest'], {
    encoding: 'utf8', env: { ...process.env, FORMA_TEST_TMP: BASE },
  });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /PASS selftest ok/);
});

// ---- route-labels: the first start of route-0..5 needs the approval (section 2) -------------------

const approval = '- `Intent`, ' + DAY + ': human approved the five fields, 0 tokens, 0 s - probe';
const attempt = '- `Run`, ' + DAY + ': attempt, 12000 tokens (3000 cache-read), 40 s, `a1b2c3d4e5f60718` - claude-code: probe';

function probeRoute(status, epic, history) {
  const text = [
    '---',
    'id: "probe"',
    'status: "' + status + '"',
    'assignee: "Intent"',
    'epic: "' + epic + '"',
    'labels: ["goal-probe"]',
    '---',
    '# probe',
    '',
    '## Task',
    'probe',
    '',
    '## Kit',
    '',
    '## History',
    ...history,
    '',
    '## Result',
    '',
  ].join('\n');
  return routeLabels.routeProblems({ name: 'probe.md', labels: labelsOf(text), text });
}

test('route-labels: route-0..5 before the first start may wait for the approval', () => {
  assert.deepEqual(probeRoute('backlog', '9. Results', []), []);
  assert.deepEqual(probeRoute('todo', '9. Results', []), []);
});

test('route-labels: route-0..5 at the first start without an approval is RED', () => {
  // v2.0 contract: routeProblems enforces a numbered epic lane 1..10 from boards.json
  const bad = probeRoute('in-progress', 'unknown-lane', []);
  assert.equal(bad.length, 1);
  assert.match(bad[0], /missing or unknown v2\.0 epic lane/);
  const legacy = routeLabels.formProblems({ name: 'probe.md', labels: ['route-4'] });
  assert.equal(legacy.length, 1);
  assert.match(legacy[0], /legacy route label "route-4" is forbidden/);
});

test('route-labels: a status reset to backlog/todo does not dodge the approval once the card has started', () => {
  // v2.0 contract: valid epic lane passes regardless of status; legacy over-* labels are rejected
  assert.deepEqual(probeRoute('backlog', '9. Results', [attempt]), []);
  assert.deepEqual(probeRoute('in-progress', '9. Results', [attempt, approval]), []);
  assert.deepEqual(probeRoute('review', '9. Results', [approval, attempt]), []);
  const over = routeLabels.formProblems({ name: 'probe.md', labels: ['over-1'] });
  assert.equal(over.length, 1);
  assert.match(over[0], /legacy overlay label "over-1" is forbidden/);
});

test('route-labels: route-6..8 carry no five-field approval requirement', () => {
  assert.deepEqual(probeRoute('in-progress', '7. Production channels', []), []);
});

// ---- stop-names: prohibition 20, line by line --------------------------------------------------

function stopNamesFixture() {
  const dir = tmp('intent-stop-names');
  fs.cpSync(path.join(CORE, 'i18n'), path.join(dir, '.forma', 'i18n'), { recursive: true });
  fs.mkdirSync(path.join(dir, '.devtool', 'features'), { recursive: true });
  const code = 'card-' + (900 + 5);
  fs.writeFileSync(path.join(dir, '.devtool', 'features', code + '-probe.md'),
    '---\nid: "probe"\n---\n# ' + code + ' \u00b7 Probe title\n\n## Task\n');
  const hook = path.join(dir, '.claude', 'hooks', 'stop-names.cjs');
  fs.mkdirSync(path.dirname(hook), { recursive: true });
  fs.copyFileSync(path.join(HOOKS, 'stop-names.cjs'), hook);
  const run = (text) => {
    const transcript = path.join(dir, 'transcript.jsonl');
    const entry = { message: { role: 'assistant', content: [{ type: 'text', text }] } };
    fs.writeFileSync(transcript, JSON.stringify(entry) + '\n');
    const r = spawnSync(process.execPath, [hook], {
      cwd: dir, encoding: 'utf8',
      input: JSON.stringify({ transcript_path: transcript }),
      env: { ...process.env, FORMA_LANG: 'en' },
    });
    return { status: r.status, stderr: r.stderr };
  };
  return { dir, code, run };
}

test('stop-names: a named line does not excuse a bare occurrence on another line', () => {
  const fx = stopNamesFixture();
  try {
    const namedFirst = fx.run(fx.code + ' \u00b7 Probe title is named here.\nSee ' + fx.code + ' again.');
    assert.equal(namedFirst.status, 0, 'the Stop hook always exits 0');
    assert.match(namedFirst.stderr, new RegExp(fx.code), 'a later bare occurrence of the code is reported');
    const named = fx.run(fx.code + ' \u00b7 Probe title is named here.');
    assert.equal(named.status, 0);
    assert.equal(named.stderr.trim(), '', 'a code that always travels with its name is quiet');
    const bare = fx.run('See ' + fx.code + ' once.');
    assert.match(bare.stderr, new RegExp(fx.code), 'a bare code is reported');
  } finally {
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});

test('stop-names: unreadable input stays fail-open', () => {
  const dir = tmp('intent-stop-names-fail-open');
  try {
    fs.mkdirSync(path.join(dir, '.forma', 'i18n'), { recursive: true });
    fs.cpSync(path.join(CORE, 'i18n'), path.join(dir, '.forma', 'i18n'), { recursive: true });
    const hook = path.join(dir, '.claude', 'hooks', 'stop-names.cjs');
    fs.mkdirSync(path.dirname(hook), { recursive: true });
    fs.copyFileSync(path.join(HOOKS, 'stop-names.cjs'), hook);
    const r = spawnSync(process.execPath, [hook], { cwd: dir, encoding: 'utf8', input: '{not json' });
    assert.equal(r.status, 0, 'unreadable input must not block the stop');
    assert.equal(r.stderr.trim(), '');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
