'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PROTO = path.resolve(__dirname, '..');
const CORE = path.join(PROTO, 'skills', 'forma', 'core');
const ARCHIVIST_SYNC = path.join(CORE, 'scripts', 'archivist-sync.cjs');
const DISPATCH_NODE = path.join(CORE, 'scripts', 'dispatch-node.cjs');
const OPENCODE_TEST = path.join(PROTO, 'skills', 'forma', 'adapters', 'opencode', 'tests', 'test-opencode-adapter.cjs');

function tempRoot() {
  const base = process.env.FORMA_TEST_TMP;
  try {
    if (base && fs.statSync(base).isDirectory()) return base;
  } catch {}
  return os.tmpdir();
}

function makeFixture() {
  const tmp = fs.mkdtempSync(path.join(tempRoot(), 'archivist-gp-'));
  fs.mkdirSync(path.join(tmp, '.devtool', 'features', 'done'), { recursive: true });
  fs.mkdirSync(path.join(tmp, 'project', 'goals', 'goal-protocol'), { recursive: true });
  fs.mkdirSync(path.join(tmp, 'project', 'docs', '03-protocol'), { recursive: true });
  fs.mkdirSync(path.join(tmp, 'project', 'docs', '09-results'), { recursive: true });
  fs.mkdirSync(path.join(tmp, '.forma', 'living'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'project', 'docs', '03-protocol', 'README.md'), '# 03\n', 'utf8');
  fs.writeFileSync(path.join(tmp, 'project', 'docs', '09-results', 'README.md'), '# 09\n', 'utf8');
  return tmp;
}

test('1. --sync-goals discovers GOAL.md and #goal cards without modifying GOAL.md, scaffolds PLAYBOOK.md, and updates _toc.json + archivist-queue.json', () => {
  const tmp = makeFixture();
  try {
    const goalFile = path.join(tmp, 'project', 'goals', 'goal-protocol', 'GOAL.md');
    const goalBody = '---\ndraft: false\n---\n\n# Protocol Goal\n\n**End image**: Deterministic protocol gates.\n';
    fs.writeFileSync(goalFile, goalBody, 'utf8');
    const beforeStat = fs.statSync(goalFile);

    const cardGoalId = ['card', '901'].join('-');
    fs.writeFileSync(path.join(tmp, '.devtool', 'features', `${cardGoalId}-umbrella.md`), [
      '---',
      `id: "${cardGoalId}-umbrella"`,
      'status: "in-progress"',
      'assignee: "Intent"',
      'epic: "results"',
      'labels: ["goal-results", "goal"]',
      '---',
      `# ${cardGoalId} \u00b7 Umbrella Deliverable`,
      '',
      '## Task',
      '901 \u00b7 tooling | Deliver umbrella goal | check: ok | 3 | Intent'
    ].join('\n'), 'utf8');

    const res = spawnSync(process.execPath, [ARCHIVIST_SYNC, '--sync-goals', '--json', '--root', tmp], {
      encoding: 'utf8',
      windowsHide: true
    });
    assert.equal(res.status, 0, res.stderr);
    const out = JSON.parse(res.stdout);
    assert.equal(out.ok, true);
    assert.equal(out.created.length, 2);

    assert.equal(fs.readFileSync(goalFile, 'utf8'), goalBody, 'GOAL.md bytes must remain untouched (Prohibition 8)');
    assert.equal(fs.statSync(goalFile).mtimeMs, beforeStat.mtimeMs, 'GOAL.md mtime must remain untouched (Prohibition 8)');

    const pbProto = path.join(tmp, 'project', 'docs', '03-protocol', 'goals', 'goal-protocol', 'PLAYBOOK.md');
    const pbCard = path.join(tmp, 'project', 'docs', '09-results', 'goals', cardGoalId, 'PLAYBOOK.md');
    assert.ok(fs.existsSync(pbProto), 'goal-protocol PLAYBOOK.md exists in 03-protocol');
    assert.ok(fs.existsSync(pbCard), '#goal card PLAYBOOK.md exists in 09-results');

    const pbText = fs.readFileSync(pbProto, 'utf8');
    assert.ok(pbText.includes('<!-- k:playbook.target -->'));
    assert.ok(pbText.includes('<!-- k:playbook.methodology -->'));
    assert.ok(pbText.includes('<!-- k:playbook.reality -->'));
    assert.ok(pbText.includes('<!-- status: methodology-pending -->'));

    const tocProto = JSON.parse(fs.readFileSync(path.join(tmp, 'project', 'docs', '03-protocol', '_toc.json'), 'utf8'));
    assert.ok(JSON.stringify(tocProto).includes('goals/goal-protocol/PLAYBOOK.md'), '_toc.json registers PLAYBOOK.md');

    const queue = JSON.parse(fs.readFileSync(path.join(tmp, '.forma', 'living', 'archivist-queue.json'), 'utf8'));
    assert.ok(Array.isArray(queue.goalPlaybooks));
    const entry = queue.goalPlaybooks.find((x) => x.goalId === 'goal-protocol');
    assert.ok(entry && entry.kind === 'goal-playbook' && entry.section === '03-protocol' && entry.methodologyPending === true);
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 }); } catch {}
  }
});

test('2. --check-goals --json reports methodologyReady false on stub and true once filled', () => {
  const tmp = makeFixture();
  try {
    fs.writeFileSync(path.join(tmp, 'project', 'goals', 'goal-protocol', 'GOAL.md'), '# Protocol\n\nEnd image.\n', 'utf8');
    spawnSync(process.execPath, [ARCHIVIST_SYNC, '--sync-goals', '--root', tmp], { encoding: 'utf8', windowsHide: true });

    const r1 = spawnSync(process.execPath, [ARCHIVIST_SYNC, '--check-goals', '--json', '--root', tmp], {
      encoding: 'utf8',
      windowsHide: true
    });
    assert.equal(r1.status, 0);
    const j1 = JSON.parse(r1.stdout);
    assert.equal(j1.goals.length, 1);
    assert.equal(j1.goals[0].exists, true);
    assert.equal(j1.goals[0].methodologyReady, false);

    const pbProto = path.join(tmp, 'project', 'docs', '03-protocol', 'goals', 'goal-protocol', 'PLAYBOOK.md');
    const updated = fs.readFileSync(pbProto, 'utf8')
      .replace('<!-- status: methodology-pending -->', '')
      .replace('- TBD: chosen stack and rationale for this goal', '- Node.js CLI + strict JSON contract verified by unit tests');
    fs.writeFileSync(pbProto, updated, 'utf8');

    const r2 = spawnSync(process.execPath, [ARCHIVIST_SYNC, '--check-goals', '--json', '--root', tmp], {
      encoding: 'utf8',
      windowsHide: true
    });
    assert.equal(r2.status, 0);
    const j2 = JSON.parse(r2.stdout);
    assert.equal(j2.goals[0].methodologyReady, true);
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 }); } catch {}
  }
});

test('3. consolidating a closed card with for-goal:<id> updates Verified Reality idempotently', () => {
  const tmp = makeFixture();
  try {
    fs.writeFileSync(path.join(tmp, 'project', 'goals', 'goal-protocol', 'GOAL.md'), '# Protocol\n\nEnd image.\n', 'utf8');
    spawnSync(process.execPath, [ARCHIVIST_SYNC, '--sync-goals', '--root', tmp], { encoding: 'utf8', windowsHide: true });

    const childCode = ['card', '902'].join('-');
    fs.writeFileSync(path.join(tmp, '.devtool', 'features', 'done', `${childCode}-gate.md`), [
      '---',
      `id: "${childCode}-gate"`,
      'status: "done"',
      'assignee: "Core"',
      'epic: "protocol"',
      'labels: ["for-goal:goal-protocol"]',
      '---',
      `# ${childCode} \u00b7 Gate implementation`,
      '',
      '## Task',
      '902 \u00b7 work | Implement gate | check: ok | 2 | Core',
      '',
      '## Result',
      'Implemented deterministic gate with zero regressions.'
    ].join('\n'), 'utf8');

    const { runSyncWorkflow } = require(ARCHIVIST_SYNC);
    const c1 = runSyncWorkflow(tmp, {
      consolidate: true,
      _mockInvoke: () => ({ ok: true, model: 'mock', articles: [] })
    });
    assert.equal(c1.ok, true);
    assert.ok(c1.realitySynced.includes('project/docs/03-protocol/goals/goal-protocol/PLAYBOOK.md'));

    const pbProto = path.join(tmp, 'project', 'docs', '03-protocol', 'goals', 'goal-protocol', 'PLAYBOOK.md');
    const afterFirst = fs.readFileSync(pbProto, 'utf8');
    assert.ok(afterFirst.includes('Implemented deterministic gate with zero regressions.'));

    const c2 = runSyncWorkflow(tmp, {
      consolidate: true,
      _mockInvoke: () => ({ ok: true, model: 'mock', articles: [] })
    });
    assert.equal(c2.realitySynced.length, 0, 'second consolidate does not duplicate entry');
    assert.equal(fs.readFileSync(pbProto, 'utf8'), afterFirst);
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 }); } catch {}
  }
});

test('4. describer alias resolves to asset-describer.md and opencode adapter keeps 57 roles', () => {
  const { resolveRoleFile } = require(DISPATCH_NODE);
  const resolved = resolveRoleFile('describer', PROTO, [path.join(CORE, 'agents-canon')]);
  assert.ok(resolved && path.basename(resolved) === 'asset-describer.md', 'describer resolves to asset-describer.md');

  if (fs.existsSync(OPENCODE_TEST)) {
    const res = spawnSync(process.execPath, [OPENCODE_TEST], { encoding: 'utf8', windowsHide: true });
    assert.equal(res.status, 0, res.stdout + '\n' + res.stderr);
  }
});
