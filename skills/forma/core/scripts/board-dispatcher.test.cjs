#!/usr/bin/env node
'use strict';

/**
 * board-dispatcher.test.cjs - unit tests for board-dispatcher.cjs.
 *
 * Pure ASCII (prohibition 19), zero project traces (prohibition 16).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SCRIPT = path.join(__dirname, 'board-dispatcher.cjs');
const bd = require('./board-dispatcher.cjs');
const bq = require('./board-queue.cjs');

function makeTmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'forma-bd-test-'));
}

function writeCard(dir, num, fm, body = '') {
  const cid = `card-${String(num).padStart(3, '0')}`;
  const fmLines = Object.entries(fm).map(([k, v]) => {
    if (Array.isArray(v)) return `${k}: [${v.map((x) => `"${x}"`).join(', ')}]`;
    if (v === null) return `${k}: null`;
    return `${k}: "${v}"`;
  });
  fs.writeFileSync(path.join(dir, `${cid}.md`), `---\nid: "${cid}"\n${fmLines.join('\n')}\n---\n# ${cid}\n\n${body}\n`, 'utf8');
  return cid;
}

function writeProjectMd(root, opts = {}) {
  const dir = path.join(root, 'project', 'config');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'PROJECT.md'),
    [
      '| Threshold | Value |',
      '|---|---|',
      `| Attempts <!-- k:attempts --> | ${opts.attempts ?? 3} |`,
      `| Volume <!-- k:volume --> | ${opts.volume ?? 25} |`,
      `| Archivist <!-- k:archivist_interval --> | ${opts.archivist ?? 25} |`,
      `| Hygiene <!-- k:hygiene_interval --> | ${opts.hygiene ?? 25} |`,
      `| Parallel <!-- k:routes.parallel --> | ${opts.parallel ?? 6} |`,
      `| Kit batch <!-- k:kit_batch_wave --> | true |`,
      '',
    ].join('\n'),
    'utf8'
  );
}

test('fallback exposes 10 boards when boards.json is absent', () => {
  const root = makeTmp();
  try {
    const plan = bd.buildDispatchPlan(root);
    assert.equal(plan.boards_source, 'builtin-default');
    assert.equal(plan.boards.length, 10);
    assert.equal(plan.counters.archivist.due, false);
    assert.equal(plan.counters.hygiene.due, false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('interval counters turn due at exactly 25 closed cards', () => {
  const root = makeTmp();
  try {
    writeProjectMd(root, { archivist: 25, hygiene: 25 });
    const doneDir = path.join(root, '.devtool', 'features', 'done');
    fs.mkdirSync(doneDir, { recursive: true });
    const baseMs = Date.now() - 100000;

    for (let i = 1; i <= 24; i += 1) {
      writeCard(doneDir, i, {
        status: 'done',
        assignee: 'Core',
        epic: '7. Channels',
        completedAt: new Date(baseMs + i * 1000).toISOString(),
        labels: ['goal-channels'],
      });
    }
    const before = bd.buildDispatchPlan(root);
    assert.equal(before.counters.archivist.closed_since_last, 24);
    assert.equal(before.counters.archivist.due, false);
    assert.equal(before.counters.hygiene.due, false);

    writeCard(doneDir, 25, {
      status: 'done',
      assignee: 'Core',
      epic: '7. Channels',
      completedAt: new Date(baseMs + 25000).toISOString(),
      labels: ['goal-channels'],
    });
    const after = bd.buildDispatchPlan(root);
    assert.equal(after.counters.archivist.closed_since_last, 25);
    assert.equal(after.counters.archivist.due, true);
    assert.equal(after.counters.hygiene.due, true);
    assert.ok(after.actions.some((a) => a.action === 'archivist.cycle'));
    assert.ok(after.actions.some((a) => a.action === 'executor.hygiene'));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('kit_wave_batch groups pending Kit cards and parallel/attempt caps govern run.ready', () => {
  const root = makeTmp();
  try {
    writeProjectMd(root, { parallel: 2, attempts: 2 });
    const featDir = path.join(root, '.devtool', 'features');
    fs.mkdirSync(featDir, { recursive: true });

    const k1 = writeCard(featDir, 501, { status: 'todo', assignee: 'Kit', epic: '3. Protocol', labels: ['goal-protocol'] });
    const k2 = writeCard(featDir, 502, { status: 'backlog', assignee: 'Intent', epic: '3. Protocol', labels: ['goal-protocol', 'role-missing'] });
    writeCard(featDir, 601, { status: 'todo', assignee: 'Run', epic: '7. Channels', labels: ['goal-channels'] });
    writeCard(featDir, 602, { status: 'todo', assignee: 'Run', epic: '7. Channels', labels: ['goal-channels'] });
    writeCard(featDir, 603, { status: 'todo', assignee: 'Run', epic: '7. Channels', labels: ['goal-channels'] });
    const exhausted = writeCard(
      featDir,
      604,
      { status: 'todo', assignee: 'Run', epic: '7. Channels', labels: ['goal-channels'] },
      '## History\n- `Run`, today: stage exec -- ' + 'att' + 'empt ' + 1 + '\n- `Run`, today: stage exec -- ' + 'att' + 'empt ' + 2 + '\n'
    );

    bq.appendEvent(root, { event: 'card.created', card: k1, board: 'competencies', assignee: 'Plumb' });

    const plan = bd.buildDispatchPlan(root);
    assert.equal(plan.counters.kit_wave_batch.ready, true);
    assert.deepEqual(plan.counters.kit_wave_batch.pending_cards.sort(), [k1, k2].sort());

    const kitAction = plan.actions.find((a) => a.action === 'kit.batch_wave');
    assert.ok(kitAction);
    assert.equal(kitAction.cards.length, 2);

    const runAction = plan.actions.find((a) => a.action === 'run.ready');
    assert.ok(runAction);
    assert.equal(runAction.cards.length, 2);
    assert.equal(runAction.queued_overflow, 1);
    assert.deepEqual(runAction.blocked_by_attempt_budget, [exhausted]);
    assert.ok(plan.actions.some((a) => a.action === 'plumb.auto'));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('CLI supports --status --json, --plan, --dry, and --selftest', () => {
  const root = makeTmp();
  try {
    const statusRes = spawnSync(process.execPath, [SCRIPT, '--root', root, '--status', '--json'], { encoding: 'utf8', windowsHide: true });
    assert.equal(statusRes.status, 0);
    const parsed = JSON.parse(statusRes.stdout);
    assert.equal(parsed.boards.length, 10);

    const planRes = spawnSync(process.execPath, [SCRIPT, '--root', root, '--plan'], { encoding: 'utf8', windowsHide: true });
    assert.equal(planRes.status, 0);
    assert.match(planRes.stdout, /board-dispatcher:/);

    const dryRes = spawnSync(process.execPath, [SCRIPT, '--root', root, '--dry'], { encoding: 'utf8', windowsHide: true });
    assert.equal(dryRes.status, 0);
    assert.match(dryRes.stdout, /dry-run/);

    const stRes = spawnSync(process.execPath, [SCRIPT, '--selftest'], { encoding: 'utf8', windowsHide: true });
    assert.equal(stRes.status, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('--mark-done archivist and hygiene reset closed_since_last to 0 and due to false', () => {
  const root = makeTmp();
  try {
    writeProjectMd(root, { archivist: 25, hygiene: 25 });
    const doneDir = path.join(root, '.devtool', 'features', 'done');
    fs.mkdirSync(doneDir, { recursive: true });
    const baseMs = Date.now() - 100000;

    for (let i = 1; i <= 25; i += 1) {
      writeCard(doneDir, i, {
        status: 'done',
        assignee: 'Core',
        epic: '7. Channels',
        completedAt: new Date(baseMs + i * 1000).toISOString(),
        labels: ['goal-channels'],
      });
    }

    const before = bd.buildDispatchPlan(root);
    assert.equal(before.counters.archivist.closed_since_last, 25);
    assert.equal(before.counters.archivist.due, true);
    assert.equal(before.counters.hygiene.closed_since_last, 25);
    assert.equal(before.counters.hygiene.due, true);

    // Mark archivist done -> only archivist resets
    const archRes = spawnSync(process.execPath, [SCRIPT, '--root', root, '--mark-done', 'archivist', '--json'], { encoding: 'utf8', windowsHide: true });
    assert.equal(archRes.status, 0);
    const archJson = JSON.parse(archRes.stdout);
    assert.equal(archJson.ok, true);
    assert.equal(archJson.event, 'archivist.done');
    assert.equal(archJson.board, 'structure');
    assert.equal(archJson.assignee, 'Archivist');
    assert.equal(archJson.note, 'checkpoint');

    const mid = bd.buildDispatchPlan(root);
    assert.equal(mid.counters.archivist.closed_since_last, 0);
    assert.equal(mid.counters.archivist.due, false);
    assert.equal(mid.counters.hygiene.closed_since_last, 25);
    assert.equal(mid.counters.hygiene.due, true);

    // Mark hygiene done -> hygiene resets too
    const hygRes = spawnSync(process.execPath, [SCRIPT, '--root', root, '--mark-done', 'hygiene', '--json'], { encoding: 'utf8', windowsHide: true });
    assert.equal(hygRes.status, 0);
    const hygJson = JSON.parse(hygRes.stdout);
    assert.equal(hygJson.ok, true);
    assert.equal(hygJson.event, 'hygiene.done');
    assert.equal(hygJson.board, 'template');
    assert.equal(hygJson.assignee, 'Executor');
    assert.equal(hygJson.note, 'checkpoint');

    const after = bd.buildDispatchPlan(root);
    assert.equal(after.counters.archivist.closed_since_last, 0);
    assert.equal(after.counters.archivist.due, false);
    assert.equal(after.counters.hygiene.closed_since_last, 0);
    assert.equal(after.counters.hygiene.due, false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('warnings[] emits kit_batch_wave when multiple cards await Kit', () => {
  const root = makeTmp();
  try {
    writeProjectMd(root, { parallel: 2, attempts: 3 });
    const featDir = path.join(root, '.devtool', 'features');
    fs.mkdirSync(featDir, { recursive: true });

    // Single Kit card -> no warning
    writeCard(featDir, 701, { status: 'todo', assignee: 'Kit', epic: '3. Protocol', labels: ['goal-protocol'] });
    const singlePlan = bd.buildDispatchPlan(root);
    assert.ok(Array.isArray(singlePlan.warnings));
    assert.equal(singlePlan.warnings.length, 0);

    // Two Kit cards -> warning emitted
    writeCard(featDir, 702, { status: 'backlog', assignee: 'Kit', epic: '3. Protocol', labels: ['goal-protocol'] });
    const batchPlan = bd.buildDispatchPlan(root);
    assert.equal(batchPlan.warnings.length, 1);
    assert.equal(batchPlan.warnings[0].code, 'kit_batch_wave');
    assert.equal(batchPlan.warnings[0].cards.length, 2);
    assert.match(batchPlan.warnings[0].message, /Kit wave/i);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('--run-safe previews in --dry mode and executes only existing deterministic scripts', () => {
  const root = makeTmp();
  try {
    writeProjectMd(root, { parallel: 2, attempts: 3 });
    const featDir = path.join(root, '.devtool', 'features');
    const scriptsDir = path.join(root, '.forma', 'scripts');
    fs.mkdirSync(featDir, { recursive: true });
    fs.mkdirSync(scriptsDir, { recursive: true });

    // Trigger broker.routine and describer.scan (broker-sync exists, resources.cjs does not)
    writeCard(featDir, 801, { status: 'todo', assignee: 'Broker', epic: '1. Analytics', labels: ['goal-analytics'] });
    writeCard(featDir, 802, { status: 'todo', assignee: 'Describer', epic: '4. Resources', labels: ['goal-resources'] });
    const markerFile = path.join(root, 'broker-ran.txt');
    fs.writeFileSync(
      path.join(scriptsDir, 'broker-sync.cjs'),
      `require('fs').writeFileSync(${JSON.stringify(markerFile)}, 'ok', 'utf8');\n`,
      'utf8'
    );

    // --run-safe --dry --json must NOT execute the mock script
    const dryRes = spawnSync(
      process.execPath,
      [SCRIPT, '--root', root, '--run-safe', '--dry', '--json'],
      { encoding: 'utf8', windowsHide: true }
    );
    assert.equal(dryRes.status, 0);
    const dryJson = JSON.parse(dryRes.stdout);
    assert.equal(fs.existsSync(markerFile), false);
    assert.ok(dryJson.executed.some((e) => e.action === 'broker.routine' && e.dry === true && e.exit_code === null));
    assert.ok(dryJson.skipped.some((s) => s.action === 'describer.scan' && s.reason === 'script_not_found'));

    // live --run-safe --json executes broker-sync.cjs and skips missing resources.cjs
    const liveRes = spawnSync(
      process.execPath,
      [SCRIPT, '--root', root, '--run-safe', '--json'],
      { encoding: 'utf8', windowsHide: true }
    );
    assert.equal(liveRes.status, 0);
    const liveJson = JSON.parse(liveRes.stdout);
    assert.equal(fs.existsSync(markerFile), true);
    assert.equal(liveJson.executed.some((e) => e.action === 'broker.routine' && e.exit_code === 0 && e.ok === true), true);
    assert.equal(liveJson.skipped.some((s) => s.action === 'describer.scan' && s.reason === 'script_not_found'), true);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('10-epic contract fields (stage_chain, approval_mode, lane_class) propagate from boards.json', () => {
  const root = makeTmp();
  try {
    const boardCfgDir = path.join(root, '.forma', 'board');
    fs.mkdirSync(boardCfgDir, { recursive: true });
    fs.copyFileSync(
      path.join(__dirname, '..', 'board', 'boards.json'),
      path.join(boardCfgDir, 'boards.json'),
    );
    const featDir = path.join(root, '.devtool', 'features');
    fs.mkdirSync(featDir, { recursive: true });
    writeCard(featDir, 901, { status: 'todo', assignee: 'Run', epic: '7. Channels', labels: ['goal-channels'] });
    writeCard(featDir, 902, { status: 'todo', assignee: 'Kit', epic: '3. Protocol', labels: ['goal-protocol'] });

    const plan = bd.buildDispatchPlan(root);
    assert.equal(plan.contract_version, '2.0');
    assert.equal(plan.stage_model, 'stage:executor');

    const b7 = plan.boards.find((b) => b.number === 7);
    assert.equal(b7.lane_class, 'production');
    assert.equal(b7.approval_mode, 'human_on_accept');
    assert.ok(Array.isArray(b7.stage_chain) && b7.stage_chain.includes('kit:plumb/kit?'));

    const b3 = plan.boards.find((b) => b.number === 3);
    assert.equal(b3.lane_class, 'gateway');
    assert.equal(b3.approval_mode, 'gateway_no_human');

    const b5 = plan.boards.find((b) => b.number === 5);
    assert.equal(b5.lane_class, 'workshop');
    assert.equal(b5.approval_mode, 'human_on_verdict');
    assert.equal(b5.stage_chain.includes('intent:intent'), false);

    const b10 = plan.boards.find((b) => b.number === 10);
    assert.equal(b10.approval_mode, 'core_only');

    const runAction = plan.actions.find((a) => a.action === 'run.ready');
    assert.equal(runAction.lane_class, 'production');
    assert.equal(runAction.approval_mode, 'human_on_accept');
    const kitAction = plan.actions.find((a) => a.action === 'kit.batch_wave');
    assert.equal(kitAction.lane_class, 'gateway');
    assert.equal(kitAction.approval_mode, 'gateway_no_human');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
