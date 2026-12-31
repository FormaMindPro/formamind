'use strict';

// Constructive enforcement of `card_stays_in_epic` (boards.json contract_version 2.0)
// in guard-route-transition.cjs and card-move.cjs.
// Pure ASCII (prohibition 19), dynamic fixture codes (prohibition 16).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { makeFixture } = require('./helpers/fixture.cjs');

const GUARD = require('../skills/forma/core/rules/guard-route-transition.cjs');
const DAY = new Date().toISOString().slice(0, 10);

function mkCard({ id, status = 'todo', assignee = 'Kit', epic = '7. Channels', history = '' }) {
  const epicLine = epic != null ? 'epic: "' + epic + '"\n' : '';
  return [
    '---',
    'id: "' + id + '"',
    'status: "' + status + '"',
    'assignee: "' + assignee + '"',
    epicLine.trimEnd(),
    'modified: "' + DAY + 'T00:00:00.000Z"',
    'labels: ["goal-probe"]',
    '---',
    '# ' + id,
    '',
    '## Task',
    '901 | probe | check: true | 2 | core',
    '',
    '## Kit',
    '- Role: run-probe',
    '- Skill: probe',
    '- Tool: node',
    '- Access: local',
    '- Data: card',
    '- Model: internal, standard',
    '',
    '## History',
    history || ('- `Spec`, ' + DAY + ' 09:00: stage card -- opened.'),
    '',
    '## Result',
    '- probe output',
    '',
  ].filter((line) => line !== undefined).join('\n');
}

function withTmpBoards(jsonObj, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-epic-stay-'));
  try {
    const boardDir = path.join(dir, '.forma', 'board');
    fs.mkdirSync(boardDir, { recursive: true });
    fs.writeFileSync(path.join(boardDir, 'boards.json'), JSON.stringify(jsonObj, null, 2), 'utf8');
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// ---- guard-route-transition.cjs: policy reading & deterministic checks -------------------------

test('guard-route-transition: readCardStaysInEpicPolicy reads boards.json and defaults to true on v2.0', () => {
  assert.equal(GUARD.readCardStaysInEpicPolicy(path.join(__dirname, '..')), true);

  withTmpBoards({ contract_version: '2.0', boards: [] }, (dir) => {
    assert.equal(GUARD.readCardStaysInEpicPolicy(dir), true);
  });

  withTmpBoards({ contract_version: '2.0', card_stays_in_epic: false, boards: [] }, (dir) => {
    assert.equal(GUARD.readCardStaysInEpicPolicy(dir), false);
  });
});

test('guard-route-transition: blocks epic change on existing card (Epic 7 -> Epic 8, Epic 6 -> Epic 7)', () => {
  const r78 = GUARD.checkCardStaysInEpic({
    previousEpic: '7. Channels',
    nextEpic: '8. Competencies',
  });
  assert.equal(r78.allowed, false);
  assert.equal(r78.code, 'epic_change_forbidden');
  assert.equal(r78.rule, 'card_stays_in_epic');
  assert.match(r78.reason, /card_stays_in_epic/);
  assert.match(r78.reason, /epic_change_forbidden/);

  const r67 = GUARD.checkCardStaysInEpic({
    previousEpic: '6. Discussion',
    nextEpic: '7. Production channels',
  });
  assert.equal(r67.allowed, false);
  assert.equal(r67.code, 'epic_change_forbidden');
  assert.equal(r67.fromNumber, 6);
  assert.equal(r67.toNumber, 7);

  const cleared = GUARD.checkCardStaysInEpic({
    previousEpic: '7. Channels',
    nextEpic: '',
  });
  assert.equal(cleared.allowed, false);
  assert.equal(cleared.code, 'epic_change_forbidden');
});

test('guard-route-transition: checkCardEdit and checkTransition block epic mutation on existing cards', () => {
  const prevCard = mkCard({ id: 'probe', epic: '7. Channels' });
  const nextCard = mkCard({ id: 'probe', epic: '8. Competencies' });

  const editRes = GUARD.checkCardEdit({ previousCard: prevCard, nextCard });
  assert.equal(editRes.allowed, false);
  assert.equal(editRes.code, 'epic_change_forbidden');
  assert.equal(editRes.rule, 'card_stays_in_epic');

  const trRes = GUARD.checkTransition({
    to: 'run',
    status: 'todo',
    assignee: 'Kit',
    epic: '7. Channels',
    nextEpic: '8. Competencies',
  });
  assert.equal(trRes.allowed, false);
  assert.equal(trRes.code, 'epic_change_forbidden');
  assert.match(trRes.reason, /card_stays_in_epic/);

  const trCardRes = GUARD.checkTransition({
    to: 'intent',
    status: 'in-progress',
    assignee: 'Run',
    previousCard: prevCard,
    nextCard,
  });
  assert.equal(trCardRes.allowed, false);
  assert.equal(trCardRes.code, 'epic_change_forbidden');
});

test('guard-route-transition: allows same-epic transitions and new card creation', () => {
  // Same epic with different display forms (number / code / full title)
  assert.equal(GUARD.checkCardStaysInEpic({
    previousEpic: '7. Production channels',
    nextEpic: '7. Channels',
  }).allowed, true);

  assert.equal(GUARD.checkCardStaysInEpic({
    previousEpic: '7. Channels',
    nextEpic: 7,
  }).allowed, true);

  assert.equal(GUARD.checkCardStaysInEpic({
    previousEpic: '6. Discussion',
    nextEpic: 'discussion',
  }).allowed, true);

  // New card creation (no previous epic / empty previousCard)
  assert.equal(GUARD.checkCardStaysInEpic({
    previousEpic: null,
    nextEpic: '7. Channels',
  }).allowed, true);

  const newCard = mkCard({ id: 'probe-new', epic: '7. Channels' });
  const editNew = GUARD.checkCardEdit({ previousCard: null, nextCard: newCard });
  assert.equal(editNew.allowed, true);
  assert.equal(editNew.isNewCard, true);

  // Same-epic checkTransition succeeds
  const trSame = GUARD.checkTransition({
    to: 'run',
    status: 'todo',
    assignee: 'Kit',
    previousEpic: '7. Channels',
    nextEpic: '7. Production channels',
  });
  assert.equal(trSame.allowed, true);

  // Explicit policy opt-out via boards.json
  withTmpBoards({ contract_version: '2.0', card_stays_in_epic: false, boards: [] }, (dir) => {
    const optOut = GUARD.checkCardStaysInEpic({
      previousEpic: '6. Discussion',
      nextEpic: '7. Channels',
      root: dir,
    });
    assert.equal(optOut.allowed, true);
    assert.equal(optOut.enforced, false);
  });
});

// ---- card-move.cjs: preserves epic and rejects epic mutation -----------------------------------

test('card-move: preserves epic on normal --to transition and rejects --epic mutation', () => {
  const fx = makeFixture();
  try {
    const num = 900 + 41;
    const code = 'card-' + num + '-epic-stay';
    const file = path.join(fx.root, '.devtool', 'features', code + '.md');
    fs.writeFileSync(file, mkCard({
      id: code,
      status: 'in-progress',
      assignee: 'Run',
      epic: '7. Channels',
    }), 'utf8');

    // Reject --epic changing Epic 7 -> Epic 8 before any write
    const denied = spawnSync(
      process.execPath,
      ['.forma/board/card-move.cjs', String(num), '--to', 'intent', '--epic', '8. Competencies', '--note', 'handoff', '--dry'],
      { cwd: fx.root, encoding: 'utf8', env: fx.env },
    );
    assert.notEqual(denied.status, 0, denied.stdout + denied.stderr);
    assert.match(denied.stderr, /card_stays_in_epic/);
    assert.match(fs.readFileSync(file, 'utf8'), /^epic:\s*"7\. Channels"$/m);

    // Normal --to intent succeeds in dry mode and preserves the exact epic field
    const allowed = spawnSync(
      process.execPath,
      ['.forma/board/card-move.cjs', String(num), '--to', 'intent', '--note', 'result ready', '--dry'],
      { cwd: fx.root, encoding: 'utf8', env: fx.env },
    );
    assert.equal(allowed.status, 0, allowed.stdout + allowed.stderr);
    assert.match(allowed.stdout, /^epic:\s*"7\. Channels"$/m);
  } finally {
    fx.cleanup();
  }
});

test('card-move: rejects move when frontmatter epic was mutated relative to git HEAD', () => {
  const fx = makeFixture();
  try {
    const num = 900 + 42;
    const code = 'card-' + num + '-epic-drift';
    const rel = '.devtool/features/' + code + '.md';
    const file = path.join(fx.root, '.devtool', 'features', code + '.md');

    fs.writeFileSync(file, mkCard({
      id: code,
      status: 'in-progress',
      assignee: 'Spec',
      epic: '6. Discussion',
    }), 'utf8');

    // Commit the card in Epic 6 to git HEAD inside the isolated fixture
    const gitAdd = spawnSync('git', ['add', rel], { cwd: fx.root, encoding: 'utf8' });
    assert.equal(gitAdd.status, 0, gitAdd.stderr);
    const gitCommit = spawnSync(
      'git',
      ['-c', 'user.name=Probe', '-c', 'user.email=probe@example.com', 'commit', '-m', 'add probe card'],
      { cwd: fx.root, encoding: 'utf8' },
    );
    assert.equal(gitCommit.status, 0, gitCommit.stderr);

    // Manually mutate frontmatter epic on disk from Epic 6 -> Epic 7
    const mutated = fs.readFileSync(file, 'utf8').replace('epic: "6. Discussion"', 'epic: "7. Channels"');
    fs.writeFileSync(file, mutated, 'utf8');

    const denied = spawnSync(
      process.execPath,
      ['.forma/board/card-move.cjs', String(num), '--to', 'intent', '--note', 'handoff', '--dry'],
      { cwd: fx.root, encoding: 'utf8', env: fx.env },
    );
    assert.notEqual(denied.status, 0, denied.stdout + denied.stderr);
    assert.match(denied.stderr, /card_stays_in_epic/);
  } finally {
    fx.cleanup();
  }
});
