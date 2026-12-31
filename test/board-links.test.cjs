'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const boardLinks = require('../skills/forma/core/board/checks/board-links.cjs');

const C = (n) => 'card' + '-' + n;
const D_BEFORE = '2026-01-02';
const D_SINCE = '2026-01-10';

function makeTempBoard(cards) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-board-links-'));
  const featDir = path.join(root, '.devtool', 'features');
  const doneDir = path.join(featDir, 'done');
  fs.mkdirSync(doneDir, { recursive: true });
  for (const c of cards) {
    const dir = c.inDone ? doneDir : featDir;
    const fname = c.file || `${c.id}.md`;
    const fm = [
      '---',
      `id: "${c.id}"`,
      `status: "${c.status || 'todo'}"`,
      `priority: "${c.priority || 'medium'}"`,
      `assignee: "${c.assignee || 'Run'}"`,
      `epic: "${c.epic || '7. Channels'}"`,
      `created: "${c.created || `${D_SINCE}T10:00:00.000Z`}"`,
      `labels: [${(c.labels || []).map((l) => `"${l}"`).join(', ')}]`,
      ...(c.extraFm || []),
      '---',
    ].join('\n');
    const body = [
      `# ${c.id} - ${c.title || 'Test card'}`,
      '',
      '## Task',
      c.task || `${c.num || 900} | ${c.kind || 'tooling'} | Deliverable | Ready | 3 | Next`,
      '',
      '## Kit',
      'Role: run-test',
      '',
      '## History',
      c.history || `- \`Spec\`, ${D_SINCE}: stage card.`,
      '',
      '## Result',
      c.result || '',
    ].join('\n');
    fs.writeFileSync(path.join(dir, fname), fm + '\n' + body + '\n', 'utf8');
  }
  return root;
}

function cleanup(dir) {
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ }
}

test('goal-has-children: passes with linked child (from-card and for-goal) and fails without children', () => {
  const rootPass = makeTempBoard([
    {
      id: C(900),
      num: 900,
      status: 'in-progress',
      epic: '9. Results',
      labels: ['goal-results', 'goal:alpha'],
      created: `${D_SINCE}T10:00:00.000Z`,
    },
    {
      id: C(901),
      num: 901,
      status: 'in-progress',
      epic: '7. Channels',
      labels: ['goal-channels', 'for-goal:alpha'],
      created: `${D_SINCE}T11:00:00.000Z`,
    },
    {
      id: C(902),
      num: 902,
      status: 'in-progress',
      epic: '9. Results',
      labels: ['lane-results', 'goal'],
      created: `${D_SINCE}T10:00:00.000Z`,
    },
    {
      id: C(903),
      num: 903,
      status: 'todo',
      epic: '7. Channels',
      labels: ['lane-channels', `from-${C(902)}`],
      created: `${D_SINCE}T11:00:00.000Z`,
    },
  ]);
  try {
    const res = boardLinks.scanGoalStandard(rootPass, { since: D_SINCE });
    assert.deepEqual(res, []);
  } finally {
    cleanup(rootPass);
  }

  const rootFail = makeTempBoard([
    {
      id: C(900),
      num: 900,
      status: 'in-progress',
      epic: '9. Results',
      labels: ['lane-results', '#goal'],
      created: `${D_SINCE}T10:00:00.000Z`,
    },
    {
      id: C(901),
      num: 901,
      status: 'todo',
      epic: '10. Template',
      kind: 'hygiene',
      labels: ['lane-template'],
      created: `${D_SINCE}T11:00:00.000Z`,
    },
  ]);
  try {
    const res = boardLinks.scanGoalStandard(rootFail, { since: D_SINCE });
    assert.equal(res.length, 1);
    assert.equal(res[0].rule, 'goal-has-children');
    assert.equal(res[0].card, C(900));
  } finally {
    cleanup(rootFail);
  }
});

test('goal-has-children: respects grandfathering before since and exception: override', () => {
  const root = makeTempBoard([
    {
      id: C(800),
      num: 800,
      status: 'backlog',
      epic: '9. Results',
      labels: ['goal-results', 'goal'],
      created: `${D_BEFORE}T10:00:00.000Z`, // before since -> grandfathered
    },
    {
      id: C(900),
      num: 900,
      status: 'in-progress',
      epic: '9. Results',
      kind: 'goal',
      labels: ['lane-results'],
      created: `${D_SINCE}T10:00:00.000Z`,
      history: `- \`Intent\`, ${D_SINCE}: exception: goal-has-children (slicing pending).`,
    },
    {
      id: C(901),
      num: 901,
      status: 'done',
      epic: '10. Template',
      labels: ['lane-template'],
      created: `${D_BEFORE}T10:00:00.000Z`,
    },
    {
      id: C(902),
      num: 902,
      status: 'done',
      epic: '10. Template',
      labels: ['lane-template'],
      created: `${D_BEFORE}T10:00:00.000Z`,
    },
  ]);
  try {
    const res = boardLinks.scanGoalStandard(root, { since: D_SINCE });
    assert.deepEqual(res, []);
  } finally {
    cleanup(root);
  }
});

test('child-has-goal: enforces goal linkage for new non-service cards, allows transitive from-card, service cards, exception:, and grandfathering', () => {
  const root = makeTempBoard([
    {
      id: C(900),
      num: 900,
      status: 'in-progress',
      epic: '9. Results',
      labels: ['lane-results', 'goal:beta'],
      created: `${D_SINCE}T09:00:00.000Z`,
    },
    {
      id: C(901),
      num: 901,
      status: 'in-progress',
      epic: '6. Discussion',
      labels: ['lane-discussion', `from-${C(900)}`],
      created: `${D_SINCE}T10:00:00.000Z`,
    },
    {
      id: C(902),
      num: 902,
      status: 'todo',
      epic: '7. Channels',
      labels: ['lane-channels', `from-${C(901)}`], // transitive link to C(900) -> OK
      created: `${D_SINCE}T11:00:00.000Z`,
    },
    {
      id: C(903),
      num: 903,
      status: 'todo',
      epic: '7. Channels',
      labels: ['lane-channels', 'for-goal:beta'], // direct for-goal -> OK
      created: `${D_SINCE}T11:00:00.000Z`,
    },
    {
      id: C(904),
      num: 904,
      status: 'todo',
      epic: '10. Template', // service board -> OK
      labels: ['lane-template'],
      created: `${D_SINCE}T11:00:00.000Z`,
    },
    {
      id: C(905),
      num: 905,
      status: 'todo',
      epic: '7. Channels',
      labels: ['lane-channels'],
      created: `${D_SINCE}T11:00:00.000Z`,
      history: `- \`Intent\`, ${D_SINCE}: exception: child-has-goal (service maintenance).`, // explicit exception -> OK
    },
    {
      id: C(906),
      num: 906,
      status: 'todo',
      epic: '7. Channels',
      labels: ['lane-channels'],
      created: `${D_BEFORE}T11:00:00.000Z`, // before since -> grandfathered
    },
    {
      id: C(907),
      num: 907,
      status: 'todo',
      epic: '7. Channels',
      labels: ['lane-channels'], // orphan new card -> MUST FAIL
      created: `${D_SINCE}T12:00:00.000Z`,
    },
  ]);
  try {
    const res = boardLinks.scanGoalStandard(root, { since: D_SINCE });
    assert.equal(res.length, 1);
    assert.equal(res[0].rule, 'child-has-goal');
    assert.equal(res[0].card, C(907));
  } finally {
    cleanup(root);
  }
});

test('goal-status-consistency: catches backlog with active children, done with open children, and unconfirmed reached (prohibition 8)', () => {
  const root = makeTempBoard([
    // Case 1: backlog goal with active child -> FAIL
    {
      id: C(910),
      num: 910,
      status: 'backlog',
      epic: '9. Results',
      labels: ['lane-results', 'goal:g1'],
      created: `${D_SINCE}T09:00:00.000Z`,
    },
    {
      id: C(911),
      num: 911,
      status: 'in-progress',
      epic: '7. Channels',
      labels: ['lane-channels', 'for-goal:g1'],
      created: `${D_SINCE}T10:00:00.000Z`,
    },
    // Case 2: done goal with open child -> FAIL
    {
      id: C(920),
      num: 920,
      status: 'done',
      epic: '9. Results',
      labels: ['lane-results', 'goal:g2'],
      created: `${D_SINCE}T09:00:00.000Z`,
    },
    {
      id: C(921),
      num: 921,
      status: 'todo',
      epic: '7. Channels',
      labels: ['lane-channels', 'for-goal:g2'],
      created: `${D_SINCE}T10:00:00.000Z`,
    },
    // Case 3: reached goal WITHOUT human confirmation (even before since!) -> FAIL (prohibition 8)
    {
      id: C(830),
      num: 830,
      status: 'reached',
      epic: '9. Results',
      labels: ['lane-results', 'goal:g3'],
      created: `${D_BEFORE}T09:00:00.000Z`,
      history: `- \`Run\`, ${D_BEFORE}: auto-marked reached at 100%.`,
    },
    {
      id: C(831),
      num: 831,
      status: 'done',
      inDone: true,
      epic: '7. Channels',
      labels: ['lane-channels', 'for-goal:g3'],
      created: `${D_BEFORE}T10:00:00.000Z`,
    },
    // Case 4: reached goal WITH human confirmation and all children done -> PASS
    {
      id: C(940),
      num: 940,
      status: 'reached',
      epic: '9. Results',
      labels: ['lane-results', 'goal:g4'],
      created: `${D_SINCE}T09:00:00.000Z`,
      history: `- \`Human\`, ${D_SINCE}: confirmed goal reached.`,
    },
    {
      id: C(941),
      num: 941,
      status: 'done',
      inDone: true,
      epic: '7. Channels',
      labels: ['lane-channels', 'for-goal:g4'],
      created: `${D_SINCE}T10:00:00.000Z`,
    },
    // Case 5: reached goal with Russian human confirmation phrasing -> PASS
    {
      id: C(950),
      num: 950,
      status: 'reached',
      epic: '9. Results',
      labels: ['lane-results', 'goal:g5'],
      created: `${D_SINCE}T09:00:00.000Z`,
      history: `- \`Intent\`, ${D_SINCE}: \u0447\u0435\u043b\u043e\u0432\u0435\u043a \u043f\u043e\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u043b \u0434\u043e\u0441\u0442\u0438\u0436\u0435\u043d\u0438\u0435 \u0446\u0435\u043b\u0438.`,
    },
    {
      id: C(951),
      num: 951,
      status: 'done',
      inDone: true,
      epic: '7. Channels',
      labels: ['lane-channels', 'for-goal:g5'],
      created: `${D_SINCE}T10:00:00.000Z`,
    },
    // Extra non-goal cards to keep isGoalTag <= 50%
    { id: C(960), num: 960, status: 'done', epic: '10. Template', labels: ['lane-template'], created: `${D_BEFORE}T10:00:00.000Z` },
    { id: C(961), num: 961, status: 'done', epic: '10. Template', labels: ['lane-template'], created: `${D_BEFORE}T10:00:00.000Z` },
  ]);
  try {
    const res = boardLinks.scanGoalStandard(root, { since: D_SINCE });
    const byCard = new Map(res.map((f) => [f.card, f]));
    assert.equal(res.length, 3);
    assert.equal(byCard.get(C(910)).rule, 'goal-status-consistency');
    assert.match(byCard.get(C(910)).detail, /backlog/);
    assert.equal(byCard.get(C(920)).rule, 'goal-status-consistency');
    assert.match(byCard.get(C(920)).detail, /still open/);
    assert.equal(byCard.get(C(830)).rule, 'goal-status-consistency');
    assert.match(byCard.get(C(830)).detail, /prohibition 8/);
  } finally {
    cleanup(root);
  }
});

test('goal-spend-parity: validates declared aggregated spend against children sum and skips undeclared goals', () => {
  const root = makeTempBoard([
    // Goal 1: declared spend matches children sum (10 000 + 20 000 = 30 000) -> PASS
    {
      id: C(900),
      num: 900,
      status: 'done',
      epic: '9. Results',
      labels: ['lane-results', 'goal:s1'],
      created: `${D_SINCE}T09:00:00.000Z`,
      result: 'goal-spend: 30 000 tokens',
    },
    {
      id: C(901),
      num: 901,
      status: 'done',
      epic: '7. Channels',
      labels: ['lane-channels', 'for-goal:s1'],
      created: `${D_SINCE}T10:00:00.000Z`,
      history: `- \`Run\`, ${D_SINCE}: attempt, 10 000 tokens, 500 out, 12 s`,
    },
    {
      id: C(902),
      num: 902,
      status: 'done',
      epic: '7. Channels',
      labels: ['lane-channels', 'for-goal:s1'],
      created: `${D_SINCE}T10:00:00.000Z`,
      history: `- \`Run\`, ${D_SINCE}: attempt, 20 000 tokens, 900 out, 25 s`,
    },
    // Goal 2: declared spend mismatches children sum (99 000 vs 5 000) -> FAIL
    {
      id: C(910),
      num: 910,
      status: 'done',
      epic: '9. Results',
      labels: ['lane-results', 'goal:s2'],
      created: `${D_SINCE}T09:00:00.000Z`,
      extraFm: ['goal_spend_tokens: 99000'],
    },
    {
      id: C(911),
      num: 911,
      status: 'done',
      epic: '7. Channels',
      labels: ['lane-channels', 'for-goal:s2'],
      created: `${D_SINCE}T10:00:00.000Z`,
      history: `- \`Run\`, ${D_SINCE}: attempt, 5 000 tokens, 200 out, 10 s`,
    },
    // Goal 3: no declared spend -> PASS
    {
      id: C(920),
      num: 920,
      status: 'in-progress',
      epic: '9. Results',
      labels: ['lane-results', 'goal:s3'],
      created: `${D_SINCE}T09:00:00.000Z`,
    },
    {
      id: C(921),
      num: 921,
      status: 'in-progress',
      epic: '7. Channels',
      labels: ['lane-channels', 'for-goal:s3'],
      created: `${D_SINCE}T10:00:00.000Z`,
      history: `- \`Run\`, ${D_SINCE}: attempt, 7 500 tokens, 300 out, 11 s`,
    },
  ]);
  try {
    const res = boardLinks.scanGoalStandard(root, { since: D_SINCE });
    assert.equal(res.length, 1);
    assert.equal(res[0].rule, 'goal-spend-parity');
    assert.equal(res[0].card, C(910));
  } finally {
    cleanup(root);
  }
});

test('no-isGoalTag-all: ignores epic lanes (goal-<epic>/lane-*) and fails when >50% of cards are tagged as product goals', () => {
  // Board with only epic lanes -> 0% product goals -> PASS
  const rootLanes = makeTempBoard([
    { id: C(801), num: 801, status: 'done', epic: '7. Channels', labels: ['goal-channels'], created: `${D_BEFORE}T10:00:00.000Z` },
    { id: C(802), num: 802, status: 'done', epic: '3. Protocol', labels: ['goal-protocol'], created: `${D_BEFORE}T10:00:00.000Z` },
    { id: C(803), num: 803, status: 'done', epic: '9. Results', labels: ['goal-results'], created: `${D_BEFORE}T10:00:00.000Z` },
    { id: C(804), num: 804, status: 'done', epic: '7. Channels', labels: ['lane-channels'], created: `${D_BEFORE}T10:00:00.000Z` },
  ]);
  try {
    const res = boardLinks.scanGoalStandard(rootLanes, { since: D_SINCE });
    assert.deepEqual(res, []);
  } finally {
    cleanup(rootLanes);
  }

  // Board where 3 of 4 cards (75% > 50%) have product goal tags -> FAIL
  const rootTooMany = makeTempBoard([
    { id: C(801), num: 801, status: 'done', epic: '9. Results', labels: ['goal'], created: `${D_BEFORE}T10:00:00.000Z` },
    { id: C(802), num: 802, status: 'done', epic: '9. Results', labels: ['#goal'], created: `${D_BEFORE}T10:00:00.000Z` },
    { id: C(803), num: 803, status: 'done', epic: '9. Results', labels: ['goal:gamma'], created: `${D_BEFORE}T10:00:00.000Z` },
    { id: C(804), num: 804, status: 'done', epic: '7. Channels', labels: ['lane-channels'], created: `${D_BEFORE}T10:00:00.000Z` },
  ]);
  try {
    const res = boardLinks.scanGoalStandard(rootTooMany, { since: D_SINCE });
    assert.equal(res.length, 1);
    assert.equal(res[0].rule, 'no-isGoalTag-all');
    assert.match(res[0].detail, /75\.0%/);
  } finally {
    cleanup(rootTooMany);
  }
});

test('run() returns blocking #goal findings on dirty temp board and 0 errors on clean temp board', () => {
  const cleanRoot = makeTempBoard([
    { id: C(900), num: 900, status: 'in-progress', epic: '9. Results', labels: ['lane-results', 'goal:clean'], created: `${D_SINCE}T09:00:00.000Z` },
    { id: C(901), num: 901, status: 'todo', epic: '7. Channels', labels: ['lane-channels', 'for-goal:clean'], created: `${D_SINCE}T10:00:00.000Z` },
  ]);
  const dirtyRoot = makeTempBoard([
    { id: C(900), num: 900, status: 'in-progress', epic: '9. Results', labels: ['lane-results', '#goal'], created: `${D_SINCE}T09:00:00.000Z` },
    { id: C(901), num: 901, status: 'todo', epic: '10. Template', labels: ['lane-template'], created: `${D_SINCE}T10:00:00.000Z` },
  ]);
  try {
    const infoClean = [];
    const findingsClean = boardLinks.run({ root: cleanRoot, info: infoClean, since: D_SINCE });
    assert.deepEqual(findingsClean, []);

    const infoDirty = [];
    const findingsDirty = boardLinks.run({ root: dirtyRoot, info: infoDirty, since: D_SINCE });
    assert.equal(findingsDirty.length, 1);
    assert.match(findingsDirty[0], /goal-has-children/);
  } finally {
    cleanup(cleanRoot);
    cleanup(dirtyRoot);
  }
});
