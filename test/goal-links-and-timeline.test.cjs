'use strict';

// Tests for v0.0.99 Waves 0-2: sub-epics 9.x, unmapped_cards[], board-links (L1-L6),
// kit-completeness-gate (route-9 + helper epics), resource-timeline, and goal-status.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const boardLinks = require('../skills/forma/core/board/checks/board-links.cjs');
const kitGate = require('../skills/forma/core/board/checks/kit-completeness-gate.cjs');
const epicsCheck = require('../skills/forma/core/board/checks/epics.cjs');
const dispatcher = require('../skills/forma/core/scripts/board-dispatcher.cjs');
const { buildResourceTimeline } = require('../skills/forma/core/scripts/resource-timeline.cjs');
const { computeGoalStatuses } = require('../skills/forma/core/scripts/goal-status.cjs');
const templateCli = require('../skills/forma/core/extensions/template-cli.cjs');
const plumbRun = require('../skills/forma/core/plumb/plumb-run.cjs');
const { tally } = require('../skills/forma/core/dashboard/tally.cjs');
const { spawnSync } = require('node:child_process');

const cid = (n) => 'card-' + String(n).padStart(3, '0');

function writeCard(root, num, { status = 'backlog', assignee = 'Intent', epic = '9. Results', labels = ['goal-' + 1], task = 'probe | d | c | 1 | next', kit = '', history = '', created = '2026-12-22T10:00:00Z', done = false } = {}) {
  const dir = done ? path.join(root, '.devtool', 'features', 'done') : path.join(root, '.devtool', 'features');
  fs.mkdirSync(dir, { recursive: true });
  const id = 'card-' + String(num).padStart(3, '0') + '-probe';
  const text = [
    '---',
    `id: "${id}"`,
    `status: "${status}"`,
    `assignee: "${assignee}"`,
    `epic: "${epic}"`,
    `created: "${created}"`,
    `modified: "${created}"`,
    `labels: [${labels.map((l) => `"${l}"`).join(', ')}]`,
    '---',
    `# card-${num} probe`,
    '',
    '## Task',
    task,
    '',
    '## Kit',
    kit,
    '',
    '## History',
    history,
    '',
    '## Result',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(dir, id + '.md'), text, 'utf8');
}

function withFx(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-v99-'));
  try {
    fs.mkdirSync(path.join(dir, '.devtool', 'features'), { recursive: true });
    fs.mkdirSync(path.join(dir, '.forma', 'living'), { recursive: true });
    fs.mkdirSync(path.join(dir, '.forma', 'board'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'project', 'config'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'project', 'goals', 'goal-01-test'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'project', 'ops'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'project', 'goals', 'goal-01-test', 'GOAL.md'), '# Goal 1\n', 'utf8');
    fs.writeFileSync(path.join(dir, 'project', 'ops', 'ROADMAP.md'), '\u2500\u2500 goal-channels\n  \u2500\u2500 goal-01\n', 'utf8');
    fs.writeFileSync(path.join(dir, 'project', 'config', 'PROJECT.md'), [
      '<!-- k:epics -->',
      '| Code | Epic |',
      '| --- | --- |',
      '| `analytics` | 1. Analytics |',
      '| `structure` | 2. Structure |',
      '| `protocol` | 3. Protocol |',
      '| `resources` | 4. Resources |',
      '| `balance` | 5. Balance |',
      '| `discussion` | 6. Discussion |',
      '| `channels` | 7. Channels |',
      '| `competencies` | 8. Competencies |',
      '| `results` | 9. Results |',
      '| `template` | 10. Template |',
    ].join('\n'), 'utf8');
    fs.copyFileSync(
      path.join(__dirname, '..', 'skills', 'forma', 'core', 'board', 'boards.json'),
      path.join(dir, '.forma', 'board', 'boards.json'),
    );
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('epics.cjs accepts sub-epic 9.1 and numeric goal-01 in 9.1 without wrong_lane', () => withFx((root) => {
  writeCard(root, 10, { epic: '9.1. Docs Goal', labels: ['goal-01', 'route-2'] });
  const errs = epicsCheck.run({ root, since: '2026-01-01' });
  assert.deepEqual(errs, []);
}));

test('board-dispatcher exposes unmapped_cards so sum + unmapped equals totals', () => withFx((root) => {
  writeCard(root, 11, { epic: '7. Channels', assignee: 'Run', labels: ['goal-01'] });
  writeCard(root, 12, { epic: '', assignee: '', labels: ['goal-01'] });
  writeCard(root, 13, { epic: '', assignee: '', labels: ['goal-01'], status: 'done', done: true });
  const plan = dispatcher.buildDispatchPlan(root);
  const sumActive = plan.boards.reduce((s, b) => s + b.active_cards, 0);
  const sumDone = plan.boards.reduce((s, b) => s + b.done_cards, 0);
  assert.equal(sumActive + plan.summary.unmapped_active, plan.summary.active_total);
  assert.equal(sumDone + plan.summary.unmapped_done, plan.summary.done_total);
  assert.equal(plan.unmapped_cards.length, 2);
}));

test('kit-completeness-gate enforces route-9 and exempts helper epics (1/2/4/10)', () => withFx((root) => {
  writeCard(root, 20, { status: 'in-progress', epic: '7. Channels', labels: ['goal-01', 'route-9'], kit: '' });
  writeCard(root, 21, { status: 'in-progress', epic: '1. Analytics', labels: ['goal-01', 'route-2'], kit: '' });
  const errs = kitGate.run({ root });
  assert.equal(errs.length, 1);
  assert.match(errs[0], new RegExp(cid(20)));
}));

test('board-links flags L1/L2/L3/L4/L5/L6 accurately and ignores pre-since legacy cards', () => withFx((root) => {
  writeCard(root, 1, { epic: '9. Results', labels: ['goal-01', 'route-2'], created: '2026-12-22T10:00:00Z' });
  writeCard(root, 2, { epic: '6. Discussion', labels: ['goal-01', 'route-6'], created: '2026-12-22T10:00:00Z' }); // L1
  writeCard(root, 3, { epic: '7. Channels', labels: ['goal-01', 'route-6'], created: '2026-12-22T10:00:00Z' }); // L2
  writeCard(root, 4, { epic: '7. Channels', labels: ['goal-01', 'route-6', 'from-' + cid(999)], created: '2026-12-22T10:00:00Z' }); // L2 + L3
  writeCard(root, 5, { epic: '1. Analytics', labels: ['goal-01', 'route-2'], created: '2026-12-22T10:00:00Z' }); // L6
  writeCard(root, 6, { epic: '6. Discussion', labels: ['goal-01', 'route-6'], created: '2025-01-01T10:00:00Z' }); // legacy ignored
  writeCard(root, 7, { epic: '7. Channels', labels: ['goal-01', 'route-9', 'from-card-001'], created: '2026-12-22T10:00:00Z' }); // ok!
  writeCard(root, 8, { epic: '7. Channels', labels: ['goal-01', 'route-6', 'after-card-009'], created: '2026-12-22T10:00:00Z' });
  writeCard(root, 9, { epic: '7. Channels', labels: ['goal-01', 'route-6', 'after-card-008'], created: '2026-12-22T10:00:00Z' }); // L4 cycle

  fs.writeFileSync(path.join(root, '.forma', 'living', 'plumb-events.jsonl'), JSON.stringify({
    schema: 2, card: 'card-' + 7, verdict: 'match',
  }) + '\n' + JSON.stringify({
    schema: 2, card: 'card-' + 5, verdict: 'miss',
  }) + '\n', 'utf8');

  const f = boardLinks.scanLinks(root, { since: '2026-12-22' });
  const rules = new Set(f.map((x) => x.rule));
  assert.ok(rules.has('L1_spec_no_parent'));
  assert.ok(rules.has('L2_run_no_parent'));
  assert.ok(rules.has('L3_dangling'));
  assert.ok(rules.has('L4_cycle'));
  assert.ok(rules.has('L5_plumb_orphan'));
  assert.ok(rules.has('L6_helper_no_trigger'));
  assert.equal(f.some((x) => x.card === cid(6)), false, 'legacy card must be skipped');
  assert.equal(f.some((x) => x.card === cid(7) && x.rule === 'L2_run_no_parent'), false, 'route-9 from epic 9 allowed');
  assert.equal(f.some((x) => x.card === cid(7) && x.rule === 'L5_plumb_orphan'), false, 'route-9 plumb from epic 9 allowed');
}));

test('resource-timeline deduplicates by agent-id, survives empty opencode ledger, and tracks role_card', () => withFx((root) => {
  writeCard(root, 30, {
    epic: '3. Protocol',
    assignee: 'Kit',
    status: 'done',
    done: true,
    history: '- `Kit`, 2026-12-22: role created: run-demo-x.',
  });
  writeCard(root, 31, {
    epic: '7. Channels',
    assignee: 'Run',
    status: 'done',
    done: true,
    labels: ['goal-01', 'route-6'],
    kit: 'Role: run-demo-x\nModel: m-fast',
    history: '- `Run`, 2026-12-22 10:00: attempt, 1000 tokens (200 cache-read), 100 out, 5 s, `agent-xyz-1` — gemini: model: m-fast ok.',
  });
  fs.mkdirSync(path.join(root, '.opencode', '.ledger'), { recursive: true });
  fs.writeFileSync(path.join(root, '.opencode', '.ledger', 'calls.jsonl'), '', 'utf8');
  fs.mkdirSync(path.join(root, '.agents', '.ledger'), { recursive: true });
  fs.writeFileSync(path.join(root, '.agents', '.ledger', 'calls.jsonl'), JSON.stringify({
    timestamp: '2026-12-22T10:00:00Z', conversationId: 'agent-xyz-1', engine: 'gemini', card: 'card-' + 31,
    model: 'm-fast', input_tokens: 1000, cache_read_tokens: 200, output_tokens: 100,
  }) + '\n', 'utf8');

  const res = buildResourceTimeline(root, { write: true });
  assert.ok(res.summary.dedup_dropped >= 1, 'same agent-id must be deduplicated');
  assert.equal(res.summary.resources['role:run-demo-x'].role_card, cid(30));
  assert.equal(res.summary.resources['model:m-fast'].total_cards, 1);
  assert.equal(fs.existsSync(path.join(root, '.forma', 'living', 'resource-timeline.jsonl')), true);
  assert.equal(fs.existsSync(path.join(root, '.forma', 'living', 'resource-timeline.summary.json')), true);
}));

test('goal-status computes progress, blocks numeric goal-01 with open epic 7, ignores code goal-channels', () => withFx((root) => {
  writeCard(root, 40, { epic: '7. Channels', status: 'done', done: true, labels: ['goal-01', 'route-6'] });
  writeCard(root, 41, { epic: '7. Channels', status: 'in-progress', labels: ['goal-01', 'route-6'] });
  writeCard(root, 42, { epic: '7. Channels', status: 'in-progress', labels: ['goal-channels', 'route-6'] });
  const rep = computeGoalStatuses(root);
  const g1 = rep.goals.find((g) => g.goal === 'goal-01');
  const gc = rep.goals.find((g) => g.goal === 'goal-channels');
  assert.equal(g1.progress.total, 2);
  assert.equal(g1.progress.done, 1);
  assert.equal(g1.closable, false);
  assert.deepEqual(g1.blockers, [cid(41)]);
  assert.equal(gc.closable, true, 'code goal-channels must never be blocked');
}));

test('plumb v2 verdict boundary, catalogDigest, wave_misses dedupe, and miss_n >= 2 stop', () => {
  const thr = { leader: 80, gap: 40, clarity: 3, noul: 0.75 };
  // Boundary noul === 0.75 is match!
  assert.deepEqual(
    plumbRun.evaluatePlumbVerdict({ driver: 'jev', lead: 80, gap: 40, clarity: 3, leadNoul: 0.75, thresholds: thr }),
    { verdict: 'match', miss_reason: null }
  );
  assert.deepEqual(
    plumbRun.evaluatePlumbVerdict({ driver: 'jev', lead: 80, gap: 40, clarity: 3, leadNoul: 0.74, thresholds: thr }),
    { verdict: 'miss', miss_reason: 'noul' }
  );

  const d1 = plumbRun.catalogDigest([{ name: 'a' }, { name: 'b' }], { a: 'x', b: 'y' });
  const d2 = plumbRun.catalogDigest([{ name: 'b' }, { name: 'a' }], { a: 'x', b: 'y' });
  const d3 = plumbRun.catalogDigest([{ name: 'a' }, { name: 'b' }], { a: 'x', b: 'z' });
  assert.equal(d1, d2, 'catalogDigest must be order-independent');
  assert.notEqual(d1, d3, 'catalogDigest must change when criteria change');

  const cA = 'card-' + 81;
  const cB = 'card-' + 82;
  const cC = 'card-' + 83;
  const batch = plumbRun.buildWaveMissesBatch({
    goal: 'goal-01',
    wave: 3,
    events: [
      { schema: 1, card: cC, verdict: 'miss' }, // skipped
      { schema: 2, card: cA, task_hash: 'h1', role: 'run-x', score: 60, noul: 0.5, driver: 'jev', verdict: 'miss', miss_reason: 'leader', ts: '2026-12-22T10:00:00Z' },
      { schema: 2, card: cA, task_hash: 'h1', role: 'run-x', score: 62, noul: 0.52, driver: 'jev', verdict: 'miss', miss_reason: 'leader', ts: '2026-12-22T10:01:00Z' },
      { schema: 2, card: cB, task_hash: 'h2', role: 'run-y', score: 55, noul: 0.4, driver: 'jev', verdict: 'miss', miss_reason: 'noul', ts: '2026-12-22T10:02:00Z' },
    ],
    cardHistories: {
      [cA]: '- `Plumb`, 2026-12-22: below threshold.',
      [cB]: '- `Plumb`, 2026-12-22: below threshold.\n- `Kit`, 2026-12-22: role created: run-y.\n- `Plumb`, 2026-12-22: below threshold.',
    },
  });
  assert.equal(batch.skipped.length, 1);
  assert.equal(batch.event.payload.items.length, 1);
  assert.equal(batch.event.payload.items[0].dup_n, 2);
  assert.equal(batch.event.payload.items[0].miss_n, 1);
  assert.equal(batch.stops.length, 1);
  assert.equal(batch.stops[0].card, cB);
  assert.equal(batch.stops[0].miss_n, 2);
});

test('executor evaluateExport checks P1-P5, pack writes nothing when red, --allow-dirty keeps ready=false', () => withFx((root) => {
  fs.mkdirSync(path.join(root, 'project', 'extensions', 'template', 'shared', 'agents', 'run'), { recursive: true });
  fs.writeFileSync(path.join(root, 'project', 'config', 'ROUTE.md'), '# Route\n\n## Steps\n\n- step 1\n', 'utf8');
  fs.writeFileSync(path.join(root, 'project', 'extensions', 'template', 'shared', 'agents', 'run', 'run-orphan.md'), '# orphan\n', 'utf8');

  // P4 red: run-orphan has no role_card and no legacy:true
  const evRed = templateCli.evaluateExport({ root, record: true });
  assert.equal(evRed.template_export_ready, false);
  const p4 = evRed.predicates.find((p) => p.id === 'P4_experience');
  assert.equal(p4.ok, false);
  assert.match(p4.findings[0].address, /run-orphan/);
  assert.equal(fs.existsSync(path.join(root, '.forma', 'living', 'executor-runs.jsonl')), true);

  // pack without --allow-dirty refuses and writes nothing to outDir
  const outDir = path.join(root, 'packed-out');
  assert.throws(() => templateCli.packTemplate({ root, name: 'demo', out: outDir }), /P4_experience/);
  assert.equal(fs.existsSync(outDir), false, 'red pack must write nothing to disk');

  // pack with --allow-dirty succeeds as draft while template_export_ready remains false
  const dirty = templateCli.packTemplate({ root, name: 'demo', out: outDir, allowDirty: 'legacy test' });
  assert.equal(dirty.ok, true);
  assert.equal(dirty.template_export_ready, false);
  assert.equal(dirty.manifest.template_export_ready, false);
  assert.equal(dirty.manifest.status, 'draft');

  // Add ROLE-CARDS.json with legacy:true -> P4 turns green!
  fs.writeFileSync(path.join(root, 'project', 'config', 'ROLE-CARDS.json'), JSON.stringify({
    'run-orphan': { card: null, legacy: true, extended: [] },
  }), 'utf8');
  const evGreen = templateCli.evaluateExport({ root, record: false });
  assert.equal(evGreen.predicates.find((p) => p.id === 'P4_experience').ok, true);
  assert.equal(evGreen.template_export_ready, true);
}));

test('tally tolerates helper card without ## Kit or Spec/Kit history', () => withFx((root) => {
  writeCard(root, 90, {
    epic: '2. Structure',
    assignee: 'Archivist',
    status: 'done',
    done: true,
    labels: ['goal-01', 'route-1'],
    task: 'trigger: ev-1 | core.cycle_closed | key-1',
    kit: '',
    history: '- `Archivist`, 2026-12-22: closed - summary.',
  });
  const cardFile = path.join(root, '.devtool', 'features', 'done', cid(90) + '-probe.md');
  const res = tally([cardFile]);
  assert.ok(res && res.total);
}));

test('card-move blocks numeric goal-NN close in epic 9.x while epic 7 open, allows --allow-partial with exception', () => withFx((root) => {
  // Minimal .forma copy needed for card-move.cjs
  for (const sub of ['board', 'dashboard', 'i18n', 'rules']) {
    const src = path.join(__dirname, '..', 'skills', 'forma', 'core', sub);
    const dst = path.join(root, '.forma', sub);
    fs.cpSync(src, dst, { recursive: true });
  }
  fs.writeFileSync(path.join(root, 'project', 'config', 'PROJECT.md'), [
    '<!-- k:epics -->',
    '| Code | Epic |',
    '| --- | --- |',
    '| `channels` | 7. Channels |',
    '| `results` | 9. Results |',
    '| Threshold | Value |',
    '| --- | --- |',
    '| Attempts <!-- k:attempts --> | 3 |',
    '| Volume <!-- k:volume --> | 25 |',
  ].join('\n'), 'utf8');

  const taskLine = (n) => `${n} \u00b7 results | deliverable | check: true | 2 | core`;
  writeCard(root, 100, {
    epic: '9.1. Launch Goal',
    status: 'review',
    assignee: 'Intent',
    labels: ['goal-01', 'route-1'],
    task: taskLine(100),
    kit: 'Role: Intent',
    history: '- `Intent`, 2026-12-22: stage check - verified.',
  });
  writeCard(root, 101, {
    epic: '7. Channels',
    status: 'in-progress',
    assignee: 'Run',
    labels: ['goal-01', 'route-6'],
    task: '101 \u00b7 channels | open prod | check: true | 2 | intent',
    history: '',
  });
  const cm = path.join(root, '.forma', 'board', 'card-move.cjs');
  const c9 = 'card-' + 100;
  const c7 = 'card-' + 101;
  const blocked = spawnSync(process.execPath, [cm, '100', '--to', 'accept', '--note', 'try accept'], {
    cwd: root, encoding: 'utf8',
  });
  assert.notEqual(blocked.status, 0, 'numeric goal-01 must be blocked when epic 7 open');
  assert.match(blocked.stderr + blocked.stdout, new RegExp('goal-01.*' + c7, 's'));

  const allowed = spawnSync(process.execPath, [cm, '100', '--to', 'accept', '--note', 'partial ok', '--allow-partial', 'deferred remaining'], {
    cwd: root, encoding: 'utf8',
  });
  assert.equal(allowed.status, 0, allowed.stderr || allowed.stdout);
  const updated = fs.readFileSync(path.join(root, '.devtool', 'features', c9 + '-probe.md'), 'utf8');
  assert.match(updated, /exception: goal-partial \u2014 deferred remaining/);
}));

test('resources buildProducedBy merges provenance without overwriting top-level model', () => {
  const resources = require('../skills/forma/core/scripts/resources.cjs');
  const old = { model: 'describer-vision-1', produced_by: { role: 'run-image', role_card: cid(10), model: 'gen-v1', engine: 'gemini', card: cid(50) } };
  const merged = resources.buildProducedBy({ 'produced-model': 'gen-v2' }, old, cid(50));
  assert.equal(merged.role, 'run-image');
  assert.equal(merged.role_card, cid(10));
  assert.equal(merged.model, 'gen-v2');
  assert.equal(merged.engine, 'gemini');
  assert.equal(old.model, 'describer-vision-1');
});
