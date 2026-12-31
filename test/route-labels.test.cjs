'use strict';

/**
 * route-labels.test.cjs - unit tests for route-labels.cjs (contract v2.0).
 *
 * Pure ASCII (prohibition 19), zero project traces (prohibition 16).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const check = require('../skills/forma/core/board/checks/route-labels.cjs');
const { formProblems, routeProblems, afterProblems, run } = check;
const { DEFAULT_BOARDS } = require('../skills/forma/core/board/checks/board-steward.cjs');

const C = (n) => 'card' + '-' + n;
const D = '2026-01-02';
const D_SINCE = '2026-01-01';

function makeCard({ id = `${C(900)}-test`, status = 'todo', epic = '7. Channels', labels = ['goal-channels'], created = `${D}T00:00:00.000Z` } = {}) {
  const labelStr = labels.map((l) => JSON.stringify(l)).join(', ');
  return [
    '---',
    `id: "${id}"`,
    `status: "${status}"`,
    'priority: "medium"',
    'assignee: "Run"',
    `epic: "${epic}"`,
    `created: "${created}"`,
    `labels: [${labelStr}]`,
    '---',
    `# ${id}`,
    '',
    '## Task',
    '900 | tooling | Test | Ready | 3 | Next',
    '',
    '## Kit',
    '',
    '## History',
    `- \`Spec\`, ${D}: stage card.`,
    '',
    '## Result',
    '',
  ].join('\n');
}

test('route-labels: formProblems rejects every legacy route-0..8 and route-intent-run label', () => {
  const legacyRoutes = ['route-0', 'route-1', 'route-2', 'route-3', 'route-4', 'route-5', 'route-6', 'route-7', 'route-8', 'route-9', 'route-intent-run'];
  for (const r of legacyRoutes) {
    const problems = formProblems({ name: `${C(901)}-test.md`, labels: ['goal-channels', r] });
    assert.equal(problems.length, 1, `expected rejection for ${r}`);
    assert.match(problems[0], /forbidden in v2\.0/);
    assert.ok(problems[0].includes(r));
  }
});

test('route-labels: formProblems rejects every legacy over-1..4 and malformed over-* label', () => {
  const legacyOverlays = ['over-1', 'over-2', 'over-3', 'over-4', 'over-9', 'over-x'];
  for (const ov of legacyOverlays) {
    const problems = formProblems({ name: `${C(902)}-test.md`, labels: ['goal-channels', ov] });
    assert.equal(problems.length, 1, `expected rejection for ${ov}`);
    assert.match(problems[0], /forbidden in v2\.0/);
    assert.ok(problems[0].includes(ov));
  }
});

test('route-labels: formProblems accepts clean v2.0 labels and validates wave-/seg- numbers', () => {
  const clean = formProblems({
    name: `${C(903)}-clean.md`,
    labels: ['goal-channels', 'for-goal:alpha', 'wave-13', 'seg-2', `after-${C(900)}`],
  });
  assert.deepEqual(clean, []);

  const badWave = formProblems({ name: `${C(903)}-bad.md`, labels: ['goal-channels', 'wave-0', 'seg-abc'] });
  assert.equal(badWave.length, 2);
});

test('route-labels: routeProblems accepts numbered v2.0 epics 1..10 and rejects missing/unknown epic', () => {
  for (const b of DEFAULT_BOARDS) {
    const text = makeCard({ epic: `${b.number}. ${b.code}` });
    const problems = routeProblems({ name: `${C(904)}-ok.md`, labels: [`goal-${b.code}`], text }, DEFAULT_BOARDS);
    assert.deepEqual(problems, [], `expected epic ${b.number} to pass`);
  }

  const missingEpicText = makeCard({ epic: '' });
  const missingProblems = routeProblems({ name: `${C(905)}-no-epic.md`, labels: ['goal-channels'], text: missingEpicText }, DEFAULT_BOARDS);
  assert.equal(missingProblems.length, 1);
  assert.match(missingProblems[0], /missing or unknown v2\.0 epic lane/);
});

test('route-labels: afterProblems validates card existence and wave order', () => {
  const cards = new Map([
    ['900', { name: `${C(900)}-dep.md`, labels: ['goal-channels', 'wave-12'] }],
    ['901', { name: `${C(901)}-ok.md`, labels: ['goal-channels', 'wave-13', `after-${C(900)}`] }],
    ['902', { name: `${C(902)}-same-wave.md`, labels: ['goal-channels', 'wave-12', `after-${C(900)}`] }],
    ['903', { name: `${C(903)}-missing.md`, labels: ['goal-channels', 'wave-13', `after-${C(999)}`] }],
  ]);
  assert.deepEqual(afterProblems(cards.get('901'), cards), []);
  assert.equal(afterProblems(cards.get('902'), cards).length, 1);
  assert.equal(afterProblems(cards.get('903'), cards).length, 1);
});

test('route-labels: run() rejects legacy route-* and over-* on a temp board and passes clean v2.0 cards', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-route-labels-'));
  try {
    const feat = path.join(tmp, '.devtool', 'features');
    fs.mkdirSync(feat, { recursive: true });
    fs.writeFileSync(
      path.join(feat, `${C(910)}-clean.md`),
      makeCard({ id: `${C(910)}-clean`, epic: '7. Channels', labels: ['goal-channels', 'wave-12'] }),
      'utf8',
    );
    fs.writeFileSync(
      path.join(feat, `${C(911)}-legacy-route.md`),
      makeCard({ id: `${C(911)}-legacy-route`, epic: '7. Channels', labels: ['goal-channels', 'route-6'] }),
      'utf8',
    );
    fs.writeFileSync(
      path.join(feat, `${C(912)}-legacy-over.md`),
      makeCard({ id: `${C(912)}-legacy-over`, epic: '9. Results', labels: ['goal-results', 'over-2'] }),
      'utf8',
    );

    const problems = run({ root: tmp, since: D_SINCE });
    assert.equal(problems.length, 2);
    assert.ok(problems.some((p) => p.includes(`${C(911)}-legacy-route.md`) && p.includes('route-6')));
    assert.ok(problems.some((p) => p.includes(`${C(912)}-legacy-over.md`) && p.includes('over-2')));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
