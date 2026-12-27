'use strict';

// guard-run-role.cjs: a task may enter Run only under a valid Role in ## Kit naming an existing
// profile (AGENTS.md section 2, section 6) - in card-move.cjs --to run, in dispatch-node.cjs
// --node Run, and against a direct agent-CLI bypass in the shell (guard-run-boundaries.cjs).
// Fixture codes are dynamic (prohibition 16); the source stays ASCII (prohibition 19) - the
// Russian labels below are unicode escapes.
//   node --test .forma/protocol/test/guard-run-role.test.cjs

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { makeFixture } = require('./helpers/fixture.cjs');

const GUARD = require('../skills/forma/core/rules/guard-run-role.cjs');
const HOOK = require('../skills/forma/adapters/claude/hooks/guard-run-boundaries.cjs');

const BASE = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
  ? process.env.FORMA_TEST_TMP
  : os.tmpdir();
const TODAY = new Date().toISOString().slice(0, 10);
const code = (k, slug) => 'card-' + (940 + k) + '-' + slug;

// ---- pure guard: parsing + catalog ---------------------------------------------------------------

function tmpRoot(roleNames = []) {
  const root = fs.mkdtempSync(path.join(BASE, 'run-role-'));
  const catalog = path.join(root, '.claude', 'agents', 'run');
  fs.mkdirSync(catalog, { recursive: true });
  for (const name of roleNames) {
    fs.writeFileSync(path.join(catalog, name + '.md'), '---\nname: ' + name + '\n---\n# ' + name + '\n');
  }
  return root;
}

function cardWith(kitLines, labels = ['route-7']) {
  return [
    '---',
    'id: "probe"',
    'labels: [' + labels.map((l) => '"' + l + '"').join(', ') + ']',
    '---',
    '# probe',
    '',
    '## Kit',
    ...kitLines,
    '',
    '## History',
    '',
    '## Result',
    '',
  ].join('\n');
}

test('guard-run-role: missing and placeholder Role values deny', () => {
  const root = tmpRoot(['run-probe']);
  try {
    const missing = GUARD.checkRunRole({ root, cardText: cardWith(['- Model: internal']) });
    assert.equal(missing.decision, 'deny');
    assert.match(missing.reason, /no Role unit/);
    for (const placeholder of ['<...>', '`<role>`', 'none', 'unknown', '\u2014', '']) {
      const r = GUARD.checkRunRole({ root, cardText: cardWith(['- Role: ' + placeholder]) });
      assert.equal(r.decision, 'deny', JSON.stringify(placeholder));
      assert.match(r.reason, /placeholder|empty/);
    }
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('guard-run-role: a Role with no profile denies, a valid Role allows with its path', () => {
  const root = tmpRoot(['run-probe']);
  try {
    const ghost = GUARD.checkRunRole({ root, cardText: cardWith(['- Role: run-ghost']) });
    assert.equal(ghost.decision, 'deny');
    assert.match(ghost.reason, /has no profile run-ghost\.md/);

    const ok = GUARD.checkRunRole({ root, cardText: cardWith(['- Role: run-probe']) });
    assert.equal(ok.decision, 'allow');
    assert.equal(ok.role, 'run-probe');
    assert.ok(ok.rolePath && ok.rolePath.endsWith(path.join('agents', 'run', 'run-probe.md')));

    // The backticked claim with a path note, and the bold unit, parse to the same name.
    for (const lines of [
      ['- **Role:** `run-probe` (.claude/agents/run/run-probe.md)'],
      ['Role: run-probe \u00b7 Skill: none'],
      ['| Role | `run-probe` |'],
      ['- **\u0420\u043e\u043b\u044c:** run-probe'],
    ]) {
      const r = GUARD.checkRunRole({ root, cardText: cardWith(lines) });
      assert.equal(r.decision, 'allow', lines.join(' '));
      assert.equal(r.role, 'run-probe');
    }
    assert.equal(GUARD.extractRole('- Role: run-probe \u00b7 Skill: x').role, 'run-probe');
    assert.equal(GUARD.parseRoleValue('.claude/agents/run/run-probe.md').role, 'run-probe');
    assert.equal(GUARD.isPlaceholderRole('\u2014'), true);
    assert.equal(GUARD.isPlaceholderRole('run-probe'), false);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('guard-run-role: route-0/route-4 and --allow-no-role are the only exemptions', () => {
  const root = tmpRoot([]);
  try {
    for (const route of ['route-0', 'route-4']) {
      const r = GUARD.checkRunRole({ root, cardText: cardWith(['- Role: <...>'], [route]) });
      assert.equal(r.decision, 'allow', route);
      assert.equal(r.exempt, route);
    }
    const forced = GUARD.checkRunRole({
      root, cardText: cardWith(['- Model: internal']), allowNoRole: true,
    });
    assert.equal(forced.decision, 'allow');
    assert.equal(forced.exempt, 'allow-no-role');
    // Without the exception the same card denies; with no catalog directory at all the deny
    // names the absent catalog, and an explicit empty catalog denies on verification too.
    const bare = fs.mkdtempSync(path.join(BASE, 'run-role-bare-'));
    try {
      const noCatalog = GUARD.checkRunRole({ root: bare, cardText: cardWith(['- Role: run-probe']) });
      assert.equal(noCatalog.decision, 'deny');
      assert.match(noCatalog.reason, /no role catalog directory/);
    } finally { fs.rmSync(bare, { recursive: true, force: true }); }
    const emptyDirs = GUARD.checkRunRole({
      root, cardText: cardWith(['- Role: run-probe']), roleDirs: [],
    });
    assert.equal(emptyDirs.decision, 'deny');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('guard-run-role: explicit roleName, roleDirs and the extensions catalog are honored', () => {
  const root = tmpRoot([]);
  const extDir = path.join(root, 'project', 'extensions', 'custom', 'claude', 'agents', 'run');
  fs.mkdirSync(extDir, { recursive: true });
  fs.writeFileSync(path.join(extDir, 'run-custom.md'), '# run-custom\n');
  try {
    const viaExt = GUARD.checkRunRole({ root, cardText: cardWith(['- Role: run-custom']) });
    assert.equal(viaExt.decision, 'allow');
    assert.ok(viaExt.rolePath.startsWith(extDir));

    const viaName = GUARD.checkRunRole({ root, cardText: cardWith(['- Model: x']), roleName: 'run-custom' });
    assert.equal(viaName.decision, 'allow');
    const badName = GUARD.checkRunRole({ root, cardText: cardWith(['- Role: run-custom']), roleName: 'none' });
    assert.equal(badName.decision, 'deny');

    const solo = path.join(root, 'solo-catalog');
    fs.mkdirSync(solo, { recursive: true });
    fs.writeFileSync(path.join(solo, 'run-solo.md'), '# run-solo\n');
    const viaDirs = GUARD.checkRunRole({
      root, cardText: cardWith(['- Role: run-solo']), roleDirs: [solo],
    });
    assert.equal(viaDirs.decision, 'allow');
    assert.ok(GUARD.defaultRoleDirs(root).includes(extDir));
    assert.equal(
      GUARD.stripFrontmatter('---\nname: x\n---\n# body\n'),
      '# body\n',
    );
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

// ---- card-move.cjs --to run (installed fixture) ---------------------------------------------------

let fx;
let dispatch;
test.before(() => {
  fx = makeFixture();
  dispatch = require(path.join(fx.root, '.claude', 'scripts', 'dispatch-node.cjs'));
  const catalog = path.join(fx.root, '.claude', 'agents', 'run');
  fs.mkdirSync(catalog, { recursive: true });
  fs.writeFileSync(path.join(catalog, 'run-probe.md'),
    '---\nname: run-probe\n---\n# run-probe\nPROBE_ROLE_BODY\n');
});
test.after(() => { if (fx) fx.cleanup(); });

function boardCard(k, kitLines, opts = {}) {
  const { route = 'route-2', status = 'todo', assignee = 'Kit' } = opts;
  const epic = route === 'route-4' ? '10. Template' : '7. Production channels';
  const name = code(k, 'run-role');
  const text = [
    '---',
    'id: "' + name + '"',
    'status: "' + status + '"',
    'assignee: "' + assignee + '"',
    'epic: "' + epic + '"',
    'labels: ["goal-probe"]',
    'created: "' + TODAY + 'T00:00:00.000Z"',
    'modified: "' + TODAY + 'T00:00:00.000Z"',
    '---',
    '# ' + name,
    '',
    '## Task',
    (940 + k) + ' | tooling | probe | 3 | probe',
    '',
    '## Kit',
    ...kitLines,
    '',
    '## History',
    '- `Plumb`, ' + TODAY + ': jev - role run-probe, confidence 3, gap 2, clarity 4/4.',
    '',
    '## Result',
    '',
  ].join('\n');
  const file = path.join(fx.root, '.devtool', 'features', name + '.md');
  fs.writeFileSync(file, text);
  return { name, file, text };
}

function move(args, input) {
  return spawnSync(process.execPath, ['.forma/board/card-move.cjs', ...args],
    { cwd: fx.root, encoding: 'utf8', env: fx.env, input });
}

test('card-move: --to run without a valid Role denies before any write', () => {
  const cases = [
    [1, ['- Model: internal'], /no Role unit/],
    [2, ['- Role: <...>'], /placeholder/],
    [3, ['- Role: run-ghost'], /has no profile run-ghost\.md/],
  ];
  for (const [k, kitLines, re] of cases) {
    const c = boardCard(k, kitLines);
    const r = move([String(940 + k), '--to', 'run', '--note', 'probe', '--dry']);
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.match(r.stderr, /valid Role in ## Kit/);
    assert.match(r.stderr, re);
    assert.equal(fs.readFileSync(c.file, 'utf8'), c.text, 'nothing is written');
  }
});

test('card-move: --to run allows a valid Role, the prospective --kit, route-4 and --allow-no-role', () => {
  boardCard(4, [
    '- Role: `run-probe`',
    '- Skill: probe',
    '- Tool: node',
    '- Access: local',
    '- Data: card',
    '- Model: internal, standard',
  ]);
  const ok = move([String(940 + 4), '--to', 'run', '--note', 'probe', '--dry']);
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.match(ok.stdout, /stage exec/);

  // The prospective kit wins over the zone: no Role on the card, a valid one in --kit.
  boardCard(5, ['- Model: internal']);
  const viaKit = move([String(940 + 5), '--to', 'run', '--note', 'probe', '--dry', '--kit', '-'],
    '- Role: run-probe\n- Skill: probe\n- Tool: node\n- Access: local\n- Data: card\n- Model: internal, standard\n');
  assert.equal(viaKit.status, 0, viaKit.stdout + viaKit.stderr);
  // ...and a placeholder in --kit denies even when the zone names a valid role.
  const badKit = move([String(940 + 4), '--to', 'run', '--note', 'probe', '--dry', '--kit', '-'],
    '- Role: none\n');
  assert.equal(badKit.status, 2, badKit.stdout + badKit.stderr);
  assert.match(badKit.stderr, /placeholder/);

  boardCard(6, ['- Model: internal'], { route: 'route-4' });
  const r4 = move([String(940 + 6), '--to', 'run', '--note', 'probe', '--dry']);
  assert.equal(r4.status, 0, r4.stdout + r4.stderr);

  boardCard(7, ['- Model: internal']);
  const forced = move([String(940 + 7), '--to', 'run', '--note', 'probe', '--dry', '--allow-no-role']);
  assert.equal(forced.status, 0, forced.stdout + forced.stderr);
  const wrongScope = move([String(940 + 7), '--to', 'kit', '--note', 'probe', '--allow-no-role']);
  assert.equal(wrongScope.status, 2);
  assert.match(wrongScope.stderr, /only with --to run/);
});

test('card-move: --to run with Plumb and a valid Role still denies an incomplete ## Kit', () => {
  const c = boardCard(11, ['- Role: run-probe'], { route: 'route-7' });
  const withPlumb = c.text.replace(
    '## History\n\n## Result',
    '## History\n- `Plumb`, ' + TODAY + ': jev - role run-probe, confidence 3, gap 2, clarity 4/4.\n\n## Result',
  );
  fs.writeFileSync(c.file, withPlumb);
  const r = move([String(940 + 11), '--to', 'run', '--note', 'probe', '--dry']);
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /misses unit\(s\)/);
  assert.match(r.stderr, /Skill/);
  assert.equal(fs.readFileSync(c.file, 'utf8'), withPlumb, 'nothing is written');
});

// ---- dispatch-node.cjs --node Run (installed fixture) ---------------------------------------------

test('dispatch-node: Run without a valid Role is refused before any spawn', async () => {
  const noRole = boardCard(8, ['- Model: internal'], { status: 'in-progress', assignee: 'Run' });
  let spawned = false;
  const denied = await dispatch.dispatchNode({
    root: fx.root, node: 'Run', card: noRole.file, marker: 'assembling', engine: 'claude', exec: true,
    _spawnSync: () => { spawned = true; return { status: 0, stdout: 'x', stderr: '' }; },
  });
  assert.equal(denied.exitCode, 2);
  assert.match(denied.refused, /valid Role in ## Kit/);
  assert.equal(spawned, false, 'no runner CLI or bridge is spawned on a role-gate deny');
});

test('dispatch-node: a valid Role loads its profile into the prompt; other nodes and probes pass', async () => {
  const good = boardCard(9, ['- Role: run-probe'], { status: 'in-progress', assignee: 'Run' });
  const r = await dispatch.dispatchNode({
    root: fx.root, node: 'Run', card: good.file, marker: 'assembling', engine: 'claude',
  });
  assert.equal(r.exitCode, 0, JSON.stringify(r));
  assert.match(r.output.result.spec.script, /PROBE_ROLE_BODY/);
  assert.doesNotMatch(r.output.result.spec.script, /name: run-probe/);

  const noRole = boardCard(10, ['- Model: internal'], { status: 'in-progress', assignee: 'Run' });
  const intent = await dispatch.dispatchNode({
    root: fx.root, node: 'Intent', card: noRole.file, marker: 'holding course', engine: 'claude',
  });
  assert.equal(intent.exitCode, 0, JSON.stringify(intent));
  const probe = await dispatch.dispatchNode({
    root: fx.root, node: 'Run', card: noRole.file, marker: 'assembling', engine: 'claude', probe: true,
  });
  assert.equal(probe.exitCode, 0, JSON.stringify(probe));
});

// ---- guard-run-boundaries: the direct agent-CLI bypass ---------------------------------------------

test('guard-run-boundaries: direct agent CLIs deny, probes and the dispatcher pass', () => {
  const denied = [
    'opencode run -m probe/model hi',
    'opencode.exe run hi',
    'claude -p hi',
    'claude --print hi',
    'qwen -p hi',
    'codex exec hi',
    'cd work && opencode run hi',
    'npx opencode run hi',
  ];
  for (const command of denied) {
    assert.equal(HOOK.isDirectAgentCli(command), true, command);
    const r = HOOK.guardRunBoundaries({
      agent_type: 'run', tool_name: 'Bash', tool_input: { command },
    });
    assert.equal(r.decision, 'deny', command);
    assert.match(r.reason, /dispatch-node\.cjs --node Run/);
  }
  const allowed = [
    'opencode models',
    'opencode --version',
    'opencode --help',
    'claude --help',
    'claude auth status',
    'qwen --version',
    'codex --help',
    'node .claude/scripts/dispatch-node.cjs --node Run --card .devtool/features/x.md --marker assembling',
    'grep -n claude README.md',
    'cat .claude/agents/run/run-probe.md',
  ];
  for (const command of allowed) {
    assert.equal(HOOK.isDirectAgentCli(command), false, command);
  }
});

test('guard-run-boundaries: the bypass is judged for every node, the dispatcher and file tools pass', () => {
  const shell = (agentType, tool, command) => HOOK.guardRunBoundaries({
    agent_type: agentType, tool_name: tool, tool_input: { command },
  });
  assert.equal(shell('intent', 'Bash', 'claude -p hi').decision, 'deny', 'Intent may not bypass either');
  assert.equal(shell('', 'PowerShell', 'qwen -p hi').decision, 'deny');
  assert.equal(
    shell('run', 'Bash', 'node .claude/scripts/dispatch-node.cjs --node Run --card x --marker assembling').decision,
    'allow',
  );
  assert.equal(shell('run', 'Bash', 'opencode models').decision, 'allow');
  const edit = HOOK.guardRunBoundaries({
    agent_type: 'intent', tool_name: 'Edit', tool_input: { file_path: 'project/src/main.py' },
  });
  assert.equal(edit.decision, 'allow', 'file tools are not the shell bypass');
});

test('guard-run-boundaries: the hook CLI denies a direct opencode run and exits 0', () => {
  const hook = path.join(__dirname, '..', 'skills', 'forma', 'adapters', 'claude', 'hooks', 'guard-run-boundaries.cjs');
  const call = { agent_type: 'intent', tool_name: 'Bash', tool_input: { command: 'opencode run hi' } };
  const r = spawnSync(process.execPath, [hook], { encoding: 'utf8', input: JSON.stringify(call) });
  assert.equal(r.status, 0);
  const decision = JSON.parse(r.stdout);
  assert.equal(decision.hookSpecificOutput.permissionDecision, 'deny');
  assert.match(decision.hookSpecificOutput.permissionDecisionReason, /dispatch-node\.cjs/);
});
