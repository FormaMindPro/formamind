'use strict';

// The kit gates: the six `## Kit` units (kit-completeness-gate), the kit hash on a repeat attempt
// (kit-diff-gate, prohibition 10) and the Kit product-code scope (guard-kit-scope, prohibition 12).
// Fixtures are dynamic (prohibition 16) and live in the resolved temp base.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const CHECKS = path.join(__dirname, '..', 'skills', 'forma', 'core', 'board', 'checks');
const HOOKS = path.join(__dirname, '..', 'skills', 'forma', 'adapters', 'claude', 'hooks');
const completeness = require(path.join(CHECKS, 'kit-completeness-gate.cjs'));
const diff = require(path.join(CHECKS, 'kit-diff-gate.cjs'));
const scope = require(path.join(HOOKS, 'guard-kit-scope.cjs'));

const BASE = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
  ? process.env.FORMA_TEST_TMP
  : os.tmpdir();

const candName = (k, slug) => 'card-' + (900 + k) + '-' + slug;
const today = new Date().toISOString().slice(0, 10);
const KIT = [
  'Role: `run-probe`',
  'Skill: no ready skill',
  'Tool: node',
  'Access: local files',
  'Data: the card',
  'Model: internal',
].join('\n');

function board() {
  const root = fs.mkdtempSync(path.join(BASE, 'kit-gates-'));
  fs.mkdirSync(path.join(root, '.devtool', 'features'), { recursive: true });
  return root;
}

function cardText(name, kit, history) {
  return (
    '---\nid: "' + name + '"\nstatus: "in-progress"\nassignee: "Kit"\nepic: "probe"\n---\n# ' + name +
    '\n\n## Task\n900 | tooling | probe | 3 | probe\n\n## Kit\n' + kit +
    '\n\n## History\n' + (history || []).join('\n') + '\n\n## Result\n'
  );
}

function put(root, name, text) {
  fs.writeFileSync(path.join(root, '.devtool', 'features', name + '.md'), text);
}

function runCli(script, args, options) {
  return spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', ...options });
}

// ---- kit-completeness-gate -----------------------------------------------------------------------

test('kit-completeness: all six units pass; an empty kit is not judged', () => {
  const root = board();
  try {
    put(root, candName(1, 'full'), cardText(candName(1, 'full'), KIT));
    put(root, candName(2, 'empty'), cardText(candName(2, 'empty'), ''));
    const r = completeness.runBoard({ root });
    assert.equal(r.ready, true, JSON.stringify(r.lines));
    assert.equal(r.kitsSeen, 1);
    assert.equal(r.lines.filter((l) => l.fact.includes('902')).length, 0, 'the empty kit is not judged');
    assert.equal(runCli(path.join(CHECKS, 'kit-completeness-gate.cjs'), ['--board', '--root', root]).status, 0);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('kit-completeness: a missing unit is named and the CLI is red', () => {
  const root = board();
  try {
    const partial = KIT.split('\n').filter((l) => !/^Model:/.test(l)).join('\n');
    put(root, candName(1, 'partial'), cardText(candName(1, 'partial'), partial));
    const r = completeness.runBoard({ root });
    assert.equal(r.ready, false);
    assert.ok(r.lines.some((l) => l.status === 'red' && l.fact.includes('Model')), JSON.stringify(r.lines));
    const f = runCli(path.join(CHECKS, 'kit-completeness-gate.cjs'), ['--board', '--root', root]);
    assert.equal(f.status, 1);
    assert.match(f.stdout, /misses Model/);
    const findings = completeness.run({ root });
    assert.equal(findings.length, 1);
    assert.match(findings[0], /^kit-completeness-gate: /);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('kit-completeness: translated unit keys are recognized', () => {
  const ru = [
    '\u0420\u043e\u043b\u044c: `run-probe`',
    '\u0421\u043a\u0438\u043b\u043b: no ready skill',
    '\u0418\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442: node',
    '\u0414\u043e\u0441\u0442\u0443\u043f: local files',
    '\u0414\u0430\u043d\u043d\u044b\u0435: the card',
    '\u041c\u043e\u0434\u0435\u043b\u044c: internal',
  ].join('\n');
  const units = completeness.unitsOf(ru);
  assert.deepEqual(completeness.missingUnits(ru), []);
  assert.match(units['kit.data'], /\u0414\u0430\u043d\u043d\u044b\u0435/);
});

test('kit-completeness: a continuation line belongs to its unit; --selftest passes', () => {
  const units = completeness.unitsOf('Data: the card\n  - the named constraint\nModel: internal');
  assert.match(units['kit.data'], /named constraint/);
  assert.equal(completeness.unitsOf('Data: a\nModel: m')['kit.data'], 'Data: a');
  const r = runCli(path.join(CHECKS, 'kit-completeness-gate.cjs'), ['--selftest']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

// ---- kit-diff-gate -------------------------------------------------------------------------------

function hashCard(name, kit, history) { return cardText(name, kit, history); }
const KIT_CHANGED = KIT.replace('Data: the card', 'Data: the card and the named constraint');
const att = '- `Run`, ' + today + ': attempt, 10 tokens (0 cache-read), 1 s, `id` - probe';
const rec = (h) => '- `Kit`, ' + today + ': kit-hash: ' + h + ' - the handoff record';

test('kit-diff: an identical hash on a repeat attempt is blocked', () => {
  const root = board();
  try {
    const ha = diff.kitHash(KIT);
    put(root, candName(1, 'same'), hashCard(candName(1, 'same'), KIT, [att, rec(ha), att, rec(ha)]));
    const r = diff.runBoard({ root });
    assert.equal(r.ready, false);
    assert.ok(r.lines.some((l) => l.status === 'red' && l.fact.includes('same kit hash')), JSON.stringify(r.lines));
    assert.equal(diff.run({ root }).length, 1);
    const cli = runCli(path.join(CHECKS, 'kit-diff-gate.cjs'), ['--board', '--root', root]);
    assert.equal(cli.status, 1);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('kit-diff: a changed unit on a repeat attempt passes', () => {
  const root = board();
  try {
    const ha = diff.kitHash(KIT);
    const hb = diff.kitHash(KIT_CHANGED);
    assert.notEqual(ha, hb, 'a changed unit changes the hash');
    put(root, candName(1, 'changed'), hashCard(candName(1, 'changed'), KIT_CHANGED, [att, rec(ha), att, rec(hb)]));
    const r = diff.runBoard({ root });
    assert.equal(r.ready, true, JSON.stringify(r.lines));
    assert.equal(runCli(path.join(CHECKS, 'kit-diff-gate.cjs'), ['--board', '--root', root]).status, 0);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('kit-diff: a card without a record is not judged; an attempt without a record is red', () => {
  const root = board();
  try {
    const ha = diff.kitHash(KIT);
    put(root, candName(1, 'no-record'), hashCard(candName(1, 'no-record'), KIT, [att, att]));
    put(root, candName(2, 'short'), hashCard(candName(2, 'short'), KIT, [att, rec(ha), att]));
    const r = diff.runBoard({ root });
    assert.ok(r.lines.every((l) => !l.fact.includes('901')), 'no record: nothing to compare');
    assert.ok(r.lines.some((l) => l.status === 'red' && l.fact.includes('unprovable')), JSON.stringify(r.lines));
    assert.equal(diff.attemptsOf(cardText('x', KIT, [att, att])), 2);
    assert.deepEqual(diff.hashRecords(cardText('x', KIT, [rec('aaaaaaaa')])), ['aaaaaaaa']);
    assert.equal(runCli(path.join(CHECKS, 'kit-diff-gate.cjs'), ['--selftest']).status, 0);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

// ---- guard-kit-scope -----------------------------------------------------------------------------

test('guard-kit-scope: a product path is recognized, bookkeeping and protocol paths are not', () => {
  const root = path.resolve(BASE, 'scope-root');
  assert.equal(scope.isProductPath('project/app/main.py', root), true);
  assert.equal(scope.isProductPath('project', root), true);
  assert.equal(scope.isProductPath('./project/app/main.py', root), true);
  assert.equal(scope.isProductPath('project/config/PROJECT.md', root), false);
  assert.equal(scope.isProductPath('project/cards/probe/a.md', root), false);
  assert.equal(scope.isProductPath('.forma/protocol/x.cjs', root), false);
  assert.equal(scope.isProductPath(path.join(root, 'project', 'src', 'a.py'), root), true);
  assert.equal(scope.isProductPath(path.join(root, '.forma', 'x.cjs'), root), false);
});

test('guard-kit-scope: Kit editing product code is denied; readers and other nodes pass', () => {
  const kit = (tool, input) => ({ agent_type: 'kit', tool_name: tool, tool_input: input });
  assert.equal(scope.guardKitScope(kit('Edit', { file_path: 'project/app/main.py' })).decision, 'deny');
  assert.equal(scope.guardKitScope(kit('Write', { file_path: 'project/src/new.ts' })).decision, 'deny');
  assert.equal(scope.guardKitScope(kit('Edit', { file_path: '.forma/protocol/skills/x.cjs' })).decision, 'allow');
  assert.equal(scope.guardKitScope(kit('Edit', { file_path: 'project/extensions/custom/x.cjs' })).decision, 'allow');
  assert.equal(scope.guardKitScope({ agent_type: 'run', tool_name: 'Edit', tool_input: { file_path: 'project/app/main.py' } }).decision, 'allow');
  assert.equal(scope.guardKitScope({ agent_type: 'toolkit', tool_name: 'Edit', tool_input: { file_path: 'project/app/main.py' } }).decision, 'allow');
  assert.equal(scope.guardKitScope({ tool_name: 'Edit', tool_input: { file_path: 'project/app/main.py' } }).decision, 'allow');
  const denied = scope.guardKitScope(kit('Edit', { file_path: 'project/app/main.py' }));
  assert.match(denied.reason, /project\/app\/main\.py/);
});

test('guard-kit-scope: a writing shell command is judged, a reading one passes', () => {
  const root = path.resolve(BASE, 'scope-command-root');
  const shell = (command) => scope.guardKitScope({ agent_type: 'kit', tool_name: 'Bash', tool_input: { command } }, { root });
  assert.equal(shell('echo x > project/app/main.py').decision, 'deny');
  assert.equal(shell('sed -i s/a/b/ project/app/main.py').decision, 'deny');
  assert.equal(shell('cp project/config/x project/app/y').decision, 'deny');
  assert.equal(shell('cat project/app/main.py').decision, 'allow');
  assert.equal(shell('grep -n x project/app/main.py').decision, 'allow');
});

test('guard-kit-scope: the hook prints a PreToolUse decision and always exits 0', () => {
  const root = path.resolve(BASE, 'scope-hook-root');
  const hook = path.join(HOOKS, 'guard-kit-scope.cjs');
  const call = { agent_type: 'kit', tool_name: 'Edit', tool_input: { file_path: 'project/app/main.py' } };
  const r = runCli(hook, [], { input: JSON.stringify(call), env: { ...process.env, CLAUDE_PROJECT_DIR: root } });
  assert.equal(r.status, 0);
  const decision = JSON.parse(r.stdout);
  assert.equal(decision.hookSpecificOutput.permissionDecision, 'deny');
  assert.equal(decision.hookSpecificOutput.hookEventName, 'PreToolUse');
  const allow = { agent_type: 'kit', tool_name: 'Edit', tool_input: { file_path: '.forma/protocol/x.cjs' } };
  const a = runCli(hook, [], { input: JSON.stringify(allow), env: { ...process.env, CLAUDE_PROJECT_DIR: root } });
  assert.equal(a.status, 0);
  assert.equal(a.stdout, '');
  const bad = runCli(hook, [], { input: 'not json', env: { ...process.env, CLAUDE_PROJECT_DIR: root } });
  assert.equal(bad.status, 0);
});
