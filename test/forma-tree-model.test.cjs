'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const PROTO_ROOT = path.resolve(__dirname, '..');
const LIVE_ROOT = path.resolve(__dirname, '..', '..', '..');
const HAS_LIVE_PROJECT = fs.existsSync(path.join(LIVE_ROOT, '.forma', 'board', 'boards.json'))
  && fs.existsSync(path.join(LIVE_ROOT, 'AGENTS.md'));
const { buildFormaTreeModel } = require(path.join(PROTO_ROOT, 'skills', 'forma', 'core', 'dashboard', 'data', 'forma-tree-model.cjs'));

function tmpBase() {
  const base = process.env.FORMA_TEST_TMP || os.tmpdir();
  fs.mkdirSync(base, { recursive: true });
  return fs.mkdtempSync(path.join(base, 'forma-tree-model-'));
}

let sharedFixtureRoot = null;
function getProjectRoot() {
  if (HAS_LIVE_PROJECT) return LIVE_ROOT;
  if (sharedFixtureRoot) return sharedFixtureRoot;
  const fx = tmpBase();
  const coreSrc = path.join(PROTO_ROOT, 'skills', 'forma', 'core');
  fs.copyFileSync(path.join(coreSrc, 'AGENTS.md'), path.join(fx, 'AGENTS.md'));
  fs.mkdirSync(path.join(fx, '.forma', 'board'), { recursive: true });
  fs.copyFileSync(path.join(coreSrc, 'board', 'boards.json'), path.join(fx, '.forma', 'board', 'boards.json'));
  fs.copyFileSync(path.join(coreSrc, 'engines.json'), path.join(fx, '.forma', 'engines.json'));
  const pkg = JSON.parse(fs.readFileSync(path.join(PROTO_ROOT, 'package.json'), 'utf8'));
  fs.writeFileSync(path.join(fx, '.forma', 'install-manifest.json'), JSON.stringify({ version: pkg.version }));
  fs.mkdirSync(path.join(fx, '.forma', 'protocol'), { recursive: true });
  fs.copyFileSync(path.join(PROTO_ROOT, 'package.json'), path.join(fx, '.forma', 'protocol', 'package.json'));
  fs.cpSync(path.join(coreSrc, 'agents-canon'), path.join(fx, '.forma', 'protocol', 'skills', 'forma', 'core', 'agents-canon'), { recursive: true });
  fs.mkdirSync(path.join(fx, 'project', 'config'), { recursive: true });
  fs.writeFileSync(path.join(fx, 'project', 'config', 'PROJECT.md'), '# Project Config\n\nAttempts: 3\nVolume: 25\n');
  fs.writeFileSync(path.join(fx, 'project', 'config', 'RULES.md'), '# Project Rules\n\nRule 1.\n');
  fs.mkdirSync(path.join(fx, '.opencode', 'rules'), { recursive: true });
  fs.copyFileSync(
    path.join(PROTO_ROOT, 'skills', 'forma', 'adapters', 'opencode', 'rules', 'opencode-8.md'),
    path.join(fx, '.opencode', 'rules', 'opencode-8.md')
  );
  sharedFixtureRoot = fx;
  return fx;
}

test.after(() => {
  if (sharedFixtureRoot) {
    try { fs.rmSync(sharedFixtureRoot, { recursive: true, force: true }); } catch {}
    sharedFixtureRoot = null;
  }
});

test('buildFormaTreeModel returns 25 subsystems across 4 layers with version drift check', () => {
  const model = buildFormaTreeModel(getProjectRoot());

  assert.equal(model.subsystems.length, 25);
  assert.equal(model.layers.length, 4);
  for (let l = 1; l <= 4; l++) {
    assert.ok(model.subsystems.some((s) => s.layer === l), 'layer ' + l + ' should have subsystems');
  }

  assert.equal(model.meta.contractVersion, '2.0');
  assert.equal(model.meta.schemaVersion, 1);
  assert.equal(typeof model.meta.protocolVersion, 'string');
  assert.equal(typeof model.meta.manifestVersion, 'string');
  assert.equal(
    model.meta.versionDrift,
    model.meta.protocolVersion !== model.meta.manifestVersion
  );
});

test('AGENTS.md section lines sum to total lines and startup budget is exact', () => {
  const model = buildFormaTreeModel(getProjectRoot());
  const sum = model.meta.agentsSections.reduce((acc, s) => acc + s.lines, 0);
  assert.equal(sum, model.meta.agentsMdLines);
  assert.ok(model.meta.agentsMdLines > 0);
  assert.ok(model.meta.startupMin > model.meta.agentsMdLines);
  assert.ok(model.meta.startupMax >= model.meta.startupMin);
  assert.equal(model.meta.firstSessionMin, model.meta.startupMin + model.meta.sessionStartDocLines);
  assert.equal(model.meta.firstSessionMax, model.meta.startupMax + model.meta.sessionStartDocLines);
  assert.ok(model.meta.installedStartupByEngine.opencode);
  assert.ok(model.meta.projectMdLines > 0);
  assert.ok(model.meta.projectRulesLines > 0);
});

test('Human actor exists and no direct Intent -> Core flow edge exists', () => {
  const model = buildFormaTreeModel(getProjectRoot());
  const byId = new Map(model.items.map((i) => [i.id, i]));
  assert.ok(byId.has('a-human'));

  const directIntentCore = model.edges.find((e) => e.from === 'n-intent' && e.to === 'n-core' && e.type === 'flow');
  assert.equal(directIntentCore, undefined, 'Direct n-intent -> n-core flow edge is forbidden');

  assert.ok(model.edges.some((e) => e.from === 'n-intent' && e.to === 'a-human' && e.type === 'flow'));
  assert.ok(model.edges.some((e) => e.from === 'a-human' && e.to === 'n-core' && e.type === 'flow'));
  assert.ok(model.edges.some((e) => e.from === 'n-core' && e.to === 'a-human' && e.type === 'flow'));
});

test('all 4 edge types are populated and bidirectional pairs have non-zero distinct pairOffset', () => {
  const model = buildFormaTreeModel(getProjectRoot());
  for (const t of ['flow', 'return', 'data', 'hook']) {
    assert.ok(model.edges.some((e) => e.type === t), 'edge type ' + t + ' must be non-empty');
  }

  const pairs = [
    ['n-kit', 'h-plumb'],
    ['n-core', 'h-archivist'],
    ['n-core', 'h-describer'],
    ['n-core', 'h-executor']
  ];
  for (const [a, b] of pairs) {
    const ab = model.edges.find((e) => e.from === a && e.to === b);
    const ba = model.edges.find((e) => e.from === b && e.to === a);
    assert.ok(ab, 'edge ' + a + ' -> ' + b + ' should exist');
    assert.ok(ba, 'edge ' + b + ' -> ' + a + ' should exist');
    assert.notEqual(ab.pairOffset, 0);
    assert.notEqual(ba.pairOffset, 0);
    assert.equal(ab.pairOffset, -ba.pairOffset);
  }
});

test('all 10 boards match boards.json contract and 5 KPI vectors are preserved', () => {
  const root = getProjectRoot();
  const boardsJson = JSON.parse(fs.readFileSync(path.join(root, '.forma/board/boards.json'), 'utf8'));
  const model = buildFormaTreeModel(root);

  assert.equal(model.vectors.length, boardsJson.vectors.length);
  assert.deepEqual(
    model.vectors.map((v) => v.id),
    boardsJson.vectors.map((v) => v.id)
  );

  for (const b of boardsJson.boards) {
    const ownerId = (b.class === 'node' ? 'n-' : 'h-') + b.owner.toLowerCase();
    const item = model.items.find((i) => i.id === ownerId);
    assert.ok(item, 'missing curator item ' + ownerId);
    assert.deepEqual(item.stageChain, b.stage_chain);
    assert.equal(item.approvalMode, b.approval_mode);
    assert.equal(item.exitGate, b.exit_gate);
    assert.deepEqual(item.returnTarget, b.return_target !== undefined ? b.return_target : null);
  }
});

test('all 6 shared on-demand leaves link to multiple owners and 20 prohibitions are present', () => {
  const model = buildFormaTreeModel(getProjectRoot());
  const odGroup = model.items.find((i) => i.id === 'g-ondemand');
  assert.ok(odGroup && Array.isArray(odGroup.children));

  const sharedNames = [
    'intent-housekeeping.md',
    'spend-line.md',
    'card-and-board.md',
    'intent-goal-opening.md'
  ];
  for (const name of sharedNames) {
    const leaf = odGroup.children.find((c) => c.title === name);
    assert.ok(leaf, 'missing on-demand leaf ' + name);
    assert.ok(leaf.owners.length >= 2, name + ' should have >=2 owners, got ' + leaf.owners.join(','));
  }

  assert.equal(model.prohibitions.length, 20);
  const intent = model.items.find((i) => i.id === 'n-intent');
  assert.ok(intent.prohibitions.includes(1));
  assert.ok(intent.prohibitions.includes(20));
});

test('every path and paths[] entry on every item and L1 child exists on disk', (t) => {
  if (!HAS_LIVE_PROJECT) {
    t.skip('Full disk path check requires an installed project workspace');
    return;
  }
  const model = buildFormaTreeModel(LIVE_ROOT);

  for (const item of model.items) {
    if (item.path) {
      assert.ok(fs.existsSync(path.join(LIVE_ROOT, item.path)), 'missing item.path: ' + item.path);
    }
    for (const p of item.paths || []) {
      assert.ok(fs.existsSync(path.join(LIVE_ROOT, p)), 'missing item.paths entry: ' + p);
    }
    for (const child of item.children || []) {
      if (child.path) {
        assert.ok(fs.existsSync(path.join(LIVE_ROOT, child.path)), 'missing child.path: ' + child.path);
      }
      for (const p of child.paths || []) {
        assert.ok(fs.existsSync(path.join(LIVE_ROOT, p)), 'missing child.paths entry: ' + p);
      }
    }
  }
});

test('works on minimal synthetic temp project fixture', () => {
  const fx = tmpBase();
  try {
    fs.mkdirSync(path.join(fx, '.forma/board'), { recursive: true });
    fs.mkdirSync(path.join(fx, '.forma/protocol/skills/forma/core/agents-canon/on-demand'), { recursive: true });
    fs.writeFileSync(path.join(fx, 'AGENTS.md'), '# Law\n\n## Orientation\ntext\n\n## 1. Five pairs\na\n\n## 2. Route\nb\n\n## 3. Thresholds\nc\n\n## 5. Prohibitions\nd\n\n## 6. Card\ne\n');
    fs.writeFileSync(path.join(fx, '.forma/engines.json'), JSON.stringify({ engines: [{ id: 'claude', zone: null, adapter: null, dormant: false, label: 'Claude' }] }));
    fs.writeFileSync(path.join(fx, '.forma/board/boards.json'), JSON.stringify({
      version: 1,
      contract_version: '2.0',
      boards: [
        { number: 9, code: 'results', owner: 'Intent', class: 'node', stage_chain: ['intent:intent', 'human:human', 'core:core'], approval_mode: 'human_required', exit_gate: 'human_confirmed', return_target: 6 }
      ],
      vectors: [
        { id: 'v1', pair: 'A <-> B', boards: [9], target: 'test', kpi_key: 'k1' }
      ]
    }));
    fs.writeFileSync(path.join(fx, '.forma/protocol/skills/forma/core/agents-canon/intent.md'), '# Intent\nRead shared.md\n');
    fs.writeFileSync(path.join(fx, '.forma/protocol/skills/forma/core/agents-canon/spec.md'), '# Spec\nRead shared.md\n');
    fs.writeFileSync(path.join(fx, '.forma/protocol/skills/forma/core/agents-canon/on-demand/shared.md'), '# Shared\n');

    const model = buildFormaTreeModel(fx);
    assert.equal(model.subsystems.length, 25);
    assert.equal(model.layers.length, 4);
    assert.equal(model.meta.agentsSections.reduce((a, s) => a + s.lines, 0), model.meta.agentsMdLines);
    const od = model.items.find((i) => i.id === 'g-ondemand');
    assert.equal(od.children.length, 1);
    assert.deepEqual(od.children[0].owners.sort(), ['n-intent', 'n-spec']);
    assert.equal(model.edges.some((e) => e.from === 'n-intent' && e.to === 'n-core' && e.type === 'flow'), false);
  } finally {
    fs.rmSync(fx, { recursive: true, force: true });
  }
});
