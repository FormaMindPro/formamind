'use strict';

// The Run and Plumb gates: the Run boundary guard (guard-run-boundaries.cjs - prohibitions 1 and 8,
// section 6 card materials) and the read-only Plumb dispatch in dispatch-node.cjs (a measure, not a node).
// Fixtures are dynamic (prohibition 16) and live in the resolved temp base; the source is ASCII (prohibition 19).
//
//   node --test .forma/protocol/test/run-plumb-gates.test.cjs

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { makeFixture } = require('./helpers/fixture.cjs');

const HOOKS = path.join(__dirname, '..', 'skills', 'forma', 'adapters', 'claude', 'hooks');
const guard = require(path.join(HOOKS, 'guard-run-boundaries.cjs'));

const BASE = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
  ? process.env.FORMA_TEST_TMP
  : os.tmpdir();

const code = (k, slug) => 'card-' + (900 + k) + '-' + slug;

function tmp(prefix) {
  return fs.mkdtempSync(path.join(BASE, prefix + '-'));
}

function runCli(script, args, options) {
  return spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', ...options });
}

// The dispatcher is required from an installed fixture: the protocol source copy has no sibling
// .forma/i18n, the install does (the same reason plumb-run.test.cjs loads the installed driver).
let fx;
let dispatch;
test.before(() => {
  fx = makeFixture();
  dispatch = require(path.join(fx.root, '.claude', 'scripts', 'dispatch-node.cjs'));
});
test.after(() => { if (fx) fx.cleanup(); });

// ---- guard-run-boundaries: prohibition 8, GOAL.md and AGENTS.md stay frozen ----------------------

test('guard-run-boundaries: Run may not edit GOAL.md or AGENTS.md', () => {
  const edit = (p) => guard.guardRunBoundaries({ agent_type: 'run', tool_name: 'Edit', tool_input: { file_path: p } });
  assert.equal(edit('project/goals/goal-alpha/GOAL.md').decision, 'deny');
  assert.equal(edit('AGENTS.md').decision, 'deny');
  assert.equal(edit('project/config/PROJECT.md').decision, 'allow');
  assert.equal(edit('project/notes/AGENT.md').decision, 'allow');
  assert.equal(
    guard.guardRunBoundaries({ agent_type: 'run', tool_name: 'Read', tool_input: { file_path: 'AGENTS.md' } }).decision,
    'allow',
    'a read is not a write',
  );
  const denied = edit('AGENTS.md');
  assert.match(denied.reason, /AGENTS\.md/);
});

test('guard-run-boundaries: a shell write to the frozen files is denied, a read passes', () => {
  const shell = (command) => guard.guardRunBoundaries({ agent_type: 'run', tool_name: 'Bash', tool_input: { command } }).decision;
  assert.equal(shell('echo x > AGENTS.md'), 'deny');
  assert.equal(shell('cp project/goals/goal-alpha/GOAL.md /tmp/x'), 'deny');
  assert.equal(shell('cat AGENTS.md'), 'allow');
  assert.equal(shell('grep -n goal project/goals/goal-alpha/GOAL.md'), 'allow');
});

// ---- guard-run-boundaries: section 6, card material only in project/cards/card-NNN/ ---------------

test('guard-run-boundaries: material is allowed only under a card folder', () => {
  const write = (p) => guard.guardRunBoundaries({ agent_type: 'run', tool_name: 'Write', tool_input: { file_path: p, content: 'x' } }).decision;
  assert.equal(write('project/cards/card-099/assets/a.png'), 'allow');
  assert.equal(write('project/cards/card-099/records/r.txt'), 'allow');
  assert.equal(write('project/cards/materials/a.md'), 'deny');
  assert.equal(write('project/cards/a.md'), 'deny');
  assert.equal(write('project/cards/README.md'), 'allow');
  assert.equal(write('project/src/main.py'), 'allow');
  const shell = (command) => guard.guardRunBoundaries({ agent_type: 'run', tool_name: 'Bash', tool_input: { command } }).decision;
  assert.equal(shell('echo x > project/cards/loose.md'), 'deny');
  assert.equal(shell('cp a project/cards/card-099/assets/a.png'), 'allow');
});

// ---- guard-run-boundaries: prohibition 1, Run confirms nothing ------------------------------------

test('guard-run-boundaries: Run never moves a card into done', () => {
  const card = '.devtool/features/' + code(1, 'probe') + '.md';
  const write = guard.guardRunBoundaries({ agent_type: 'run', tool_name: 'Write', tool_input: { file_path: card, content: '---\nstatus: "done"\n---\n' } });
  assert.equal(write.decision, 'deny');
  const move = guard.guardRunBoundaries({ agent_type: 'run', tool_name: 'Bash', tool_input: { command: 'node .forma/board/card-move.cjs 901 --to done' } });
  assert.equal(move.decision, 'deny');
  const other = guard.guardRunBoundaries({ agent_type: 'run', tool_name: 'Edit', tool_input: { file_path: card, new_string: 'status: "review"' } });
  assert.equal(other.decision, 'allow');
  const intent = guard.guardRunBoundaries({ agent_type: 'intent', tool_name: 'Write', tool_input: { file_path: card, content: 'status: "done"' } });
  assert.equal(intent.decision, 'allow', 'the receiving node is not judged here');
  assert.equal(guard.guardRunBoundaries({ agent_type: 'running', tool_name: 'Edit', tool_input: { file_path: 'AGENTS.md' } }).decision, 'allow');
});

// ---- guard-run-boundaries: the hook is fail-open ------------------------------------------------

test('guard-run-boundaries: the hook prints a PreToolUse decision and always exits 0', () => {
  const root = tmp('run-guard');
  try {
    const hook = path.join(HOOKS, 'guard-run-boundaries.cjs');
    const env = { ...process.env, CLAUDE_PROJECT_DIR: root };
    const denyCall = { agent_type: 'run', tool_name: 'Edit', tool_input: { file_path: 'AGENTS.md' } };
    const denied = runCli(hook, [], { input: JSON.stringify(denyCall), env });
    assert.equal(denied.status, 0);
    const decision = JSON.parse(denied.stdout);
    assert.equal(decision.hookSpecificOutput.permissionDecision, 'deny');
    assert.equal(decision.hookSpecificOutput.hookEventName, 'PreToolUse');
    const allowCall = { agent_type: 'run', tool_name: 'Edit', tool_input: { file_path: 'project/src/main.py' } };
    const allowed = runCli(hook, [], { input: JSON.stringify(allowCall), env });
    assert.equal(allowed.status, 0);
    assert.equal(allowed.stdout, '');
    const bad = runCli(hook, [], { input: 'not json', env });
    assert.equal(bad.status, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---- dispatch-node: Plumb is a read-only measure -------------------------------------------------

test('dispatch-node: the Plumb argv never writes history', () => {
  const plain = dispatch.plumbArgs({ card: 'c.md', root: 'r', dry: false });
  assert.deepEqual(plain, ['c.md', '--root', 'r']);
  assert.ok(!plain.includes('--write'));
  const dry = dispatch.plumbArgs({ card: 'c.md', root: 'r', dry: true });
  assert.ok(dry.includes('--dry') && !dry.includes('--write'));
});

test('dispatch-node: Plumb runs read-only and its answer is the output', async () => {
  const root = tmp('run-plumb');
  try {
    const cardRel = path.join('.devtool', 'features', code(2, 'probe') + '.md');
    const cardAbs = path.join(root, cardRel);
    fs.mkdirSync(path.dirname(cardAbs), { recursive: true });
    fs.writeFileSync(cardAbs, '---\nid: "probe"\n---\n# probe\n\n## Task\nprobe\n');
    let seen = null;
    const fake = (cmd, args, opts) => {
      seen = { cmd, args, opts };
      return { status: 0, stdout: JSON.stringify({ dry: true, model: 'probe/model-x' }), stderr: '' };
    };
    const r = await dispatch.dispatchNode({ root, node: 'Plumb', card: cardRel, plumb: true, _spawnSync: fake });
    assert.equal(r.exitCode, 0);
    assert.equal(r.output.node, 'Plumb');
    assert.equal(r.output.readOnly, true);
    assert.equal(r.output.result.dry, true);
    assert.ok(!seen.args.includes('--write'), 'no --write is ever passed');
    assert.ok(!seen.args.includes('--dry'), 'no --dry unless requested');

    const rd = await dispatch.dispatchNode({ root, node: 'Plumb', card: cardRel, plumb: true, plumbDry: true, _spawnSync: fake });
    assert.equal(rd.exitCode, 0);
    assert.ok(seen.args.includes('--dry'), '--plumb-dry passes --dry');
    assert.ok(!seen.args.includes('--write'));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('dispatch-node: an installed Plumb dry run prints the model and leaves the card untouched', () => {
  const cardRel = path.join('.devtool', 'features', code(3, 'plumb') + '.md');
  const cardAbs = path.join(fx.root, cardRel);
  fs.writeFileSync(cardAbs,
    '---\nid: "probe"\n---\n# probe\n\n## Task\nprobe\n\n## History\n\n## Result\n');
  const before = fs.readFileSync(cardAbs, 'utf8');
  fs.writeFileSync(path.join(fx.root, 'project', 'config', 'PROJECT.md'),
    '# probe\n\n| Plumb model <!-- k:routes.plumb_model --> `openrouter:probe/model-x` |\n');

  const r = runCli(path.join(fx.root, '.claude', 'scripts', 'dispatch-node.cjs'),
    ['--node', 'Plumb', '--card', cardRel, '--root', fx.root, '--plumb-dry'], { cwd: fx.root, env: fx.env });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const out = JSON.parse(r.stdout);
  assert.equal(out.node, 'Plumb');
  assert.equal(out.readOnly, true);
  assert.equal(out.result.dry, true);
  assert.equal(out.result.model, 'probe/model-x');
  assert.ok(!out.args.includes('--write'), 'read-only: no --write in the driver call');
  assert.equal(fs.readFileSync(cardAbs, 'utf8'), before, 'the card is not touched');
});
