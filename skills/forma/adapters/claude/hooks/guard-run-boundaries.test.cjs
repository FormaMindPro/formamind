'use strict';

// guard-run-boundaries.cjs (Claude adapter): Run may not write the law files
// (AGENTS.md, CLAUDE.md, GOAL.md) or the protected-paths.json registry, may not
// confirm a card into done, and may not place card material outside a card folder.
// Also pins the CLAUDE_HOOKS wiring in bin/forma.cjs: the ready protection hooks
// (guard-kit-scope.cjs, check-credentials.sh, check-clean-zone.sh) are declared there.
//   node --test .forma/protocol/skills/forma/adapters/claude/hooks/*.test.cjs

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const guard = require('./guard-run-boundaries.cjs');
const kitGuard = require('./guard-kit-scope.cjs');
const coreCycleGuard = require('./guard-core-cycle.cjs');

const PROTOCOL_ROOT = [
  path.join(__dirname, '..', '..', '..', '..', '..'),
  path.join(__dirname, '..', '..', '.forma', 'protocol'),
].find((d) => fs.existsSync(path.join(d, 'bin', 'forma.cjs'))) || path.join(__dirname, '..', '..', '..', '..', '..');
const FORMA_BIN = path.join(PROTOCOL_ROOT, 'bin', 'forma.cjs');
const OPTS = { root: PROTOCOL_ROOT };

const run = (tool_name, tool_input) =>
  guard.guardRunBoundaries({ agent_type: 'run', tool_name, tool_input }, OPTS);
const edit = (p) => run('Edit', { file_path: p, new_string: 'probe' });
const write = (p) => run('Write', { file_path: p, content: 'probe' });

// ---- prohibition 8: the law files and the registry stay frozen for Run ------------------------------

test('guard-run-boundaries: Write/Edit to AGENTS.md, CLAUDE.md and GOAL.md deny for Run', () => {
  for (const tool of ['Write', 'Edit', 'MultiEdit', 'NotebookEdit']) {
    const input = tool === 'Write' ? { content: 'x' } : tool === 'NotebookEdit'
      ? { new_string: 'x' } : { new_string: 'x' };
    for (const p of ['AGENTS.md', 'CLAUDE.md', 'GOAL.md', 'project/goals/goal-probe/GOAL.md']) {
      const r = run(tool, { file_path: p, ...input });
      assert.equal(r.decision, 'deny', tool + ' ' + p);
      assert.match(r.reason, /prohibition 8/);
    }
  }
  assert.match(edit('CLAUDE.md').reason, /CLAUDE\.md/);
  assert.equal(guard.isProtectedName('sub/dir/CLAUDE.md', OPTS), true);
  assert.equal(guard.isProtectedName('AGENT.md', OPTS), false);
  assert.equal(guard.isProtectedName('project/config/PROJECT.md', OPTS), false,
    'PROJECT.md stays editable by Run (existing guard contract)');
  assert.equal(guard.isProtectedPath('.forma/rules/protected-paths.json', OPTS), true);
});

test('guard-run-boundaries: the protected-paths.json registry itself denies for Run', () => {
  for (const p of [
    '.forma/rules/protected-paths.json',
    '.forma/protocol/skills/forma/core/rules/protected-paths.json',
  ]) {
    assert.equal(write(p).decision, 'deny', p);
    assert.equal(edit(p).decision, 'deny', p);
  }
  const shell = (command, tool = 'Bash') => run(tool, { command }).decision;
  assert.equal(shell('echo x > .forma/rules/protected-paths.json'), 'deny');
  assert.equal(shell('Set-Content CLAUDE.md x', 'PowerShell'), 'deny');
  assert.equal(shell('echo x > CLAUDE.md'), 'deny');
  assert.equal(shell('cp a GOAL.md'), 'deny');
  assert.equal(shell('cat CLAUDE.md'), 'allow', 'a read is not a write');
  assert.equal(shell('grep -n goal project/goals/goal-probe/GOAL.md'), 'allow');
});

test('guard-run-boundaries: registry writeProtectedFiles widen the set, built-ins never weaken', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'grb-registry-'));
  try {
    const file = path.join(dir, 'protected-paths.json');
    fs.writeFileSync(file, JSON.stringify({
      writeProtectedFiles: ['SECRETLAW.md', 'docs/rules/locked.md', 42, '../evil.md'],
    }));
    const opts = { root: PROTOCOL_ROOT, protectedPathsFile: file };
    const at = (p) => guard.guardRunBoundaries(
      { agent_type: 'run', tool_name: 'Edit', tool_input: { file_path: p } }, opts).decision;
    assert.equal(at('SECRETLAW.md'), 'deny', 'a registry name is protected');
    assert.equal(at('docs/rules/locked.md'), 'deny', 'a registry path is protected');
    assert.equal(at('other/locked.md'), 'allow', 'a registry path is exact, not a basename');
    assert.equal(at('CLAUDE.md'), 'deny', 'the built-in set stands when the registry omits it');
    const shell = guard.guardRunBoundaries(
      { agent_type: 'run', tool_name: 'Bash', tool_input: { command: 'echo x > SECRETLAW.md' } }, opts);
    assert.equal(shell.decision, 'deny');

    const missing = guard.guardRunBoundaries(
      { agent_type: 'run', tool_name: 'Edit', tool_input: { file_path: 'AGENTS.md' } },
      { root: PROTOCOL_ROOT, protectedPathsFile: path.join(dir, 'absent.json') });
    assert.equal(missing.decision, 'deny', 'a missing registry falls back to the built-in set');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('guard-run-boundaries: Intent, Kit and the empty main session stay compatible', () => {
  for (const agent of ['intent', 'kit', '']) {
    const r = guard.guardRunBoundaries(
      { agent_type: agent, tool_name: 'Edit', tool_input: { file_path: 'AGENTS.md' } }, OPTS);
    assert.equal(r.decision, 'allow', JSON.stringify(agent) + ' housekeeping is not judged here');
  }
  assert.equal(
    guard.guardRunBoundaries({ agent_type: 'running', tool_name: 'Edit', tool_input: { file_path: 'CLAUDE.md' } }, OPTS).decision,
    'allow', 'only run / run-* is the Run node');
  assert.equal(run('Read', { file_path: 'AGENTS.md' }).decision, 'allow', 'a read passes');
  assert.equal(edit('project/src/main.py').decision, 'allow');
});

// ---- prohibition 1: Run confirms nothing ------------------------------------------------------------

test('guard-run-boundaries: Run never moves a card into done', () => {
  // Dynamic fixture code (prohibition 16): no literal card code in the clean zone.
  const code = 'card-' + (990) + '-probe';
  const card = '.devtool/features/' + code + '.md';
  assert.equal(
    run('Write', { file_path: card, content: '---\nstatus: "done"\n---\n' }).decision, 'deny');
  assert.equal(
    run('Edit', { file_path: card, old_string: 'status: "todo"', new_string: 'status: "done"' }).decision, 'deny');
  assert.equal(
    run('Bash', { command: 'node .forma/board/card-move.cjs ' + (990) + ' --to done' }).decision, 'deny');
  assert.equal(edit(card).decision, 'allow', 'a non-done card edit passes');
  const intent = guard.guardRunBoundaries(
    { agent_type: 'intent', tool_name: 'Write', tool_input: { file_path: card, content: 'status: "done"' } }, OPTS);
  assert.equal(intent.decision, 'allow', 'the receiving node is not judged here');
});

// ---- section 6: card material only under project/cards/card-NNN/ -------------------------------------

test('guard-run-boundaries: material outside a card folder denies', () => {
  assert.equal(write('project/cards/outside.png').decision, 'deny');
  assert.equal(write('project/cards/materials/a.md').decision, 'deny');
  assert.equal(
    run('Bash', { command: 'echo x > project/cards/outside.png' }).decision, 'deny');
  assert.equal(write('project/cards/card-' + (990) + '/assets/outside.png').decision, 'allow');
  assert.equal(write('project/cards/README.md').decision, 'allow');
});

// ---- CLAUDE_HOOKS wiring in bin/forma.cjs ----------------------------------------------------------

test('CLAUDE_HOOKS: protection hooks are wired for PreToolUse and PostToolUse Write|Edit', () => {
  const src = fs.readFileSync(FORMA_BIN, 'utf8');
  const start = src.indexOf('const CLAUDE_HOOKS = {');
  assert.ok(start >= 0, 'CLAUDE_HOOKS is declared in bin/forma.cjs');
  const end = src.indexOf('\n}\n', start);
  assert.ok(end > start, 'CLAUDE_HOOKS block closes');
  // The literal is plain data; evaluate it in isolation to pin its exact shape.
  const hooks = Function('return (' + src.slice(start + 'const CLAUDE_HOOKS = '.length, end + 2) + ')')();

  const preNames = (hooks.PreToolUse[0].hooks || []).map((h) => (Array.isArray(h) ? h[0] : h));
  assert.ok(preNames.includes('guard-kit-scope.cjs'), 'guard-kit-scope.cjs in PreToolUse: ' + preNames.join(','));
  assert.ok(preNames.includes('guard-run-boundaries.cjs'), 'guard-run-boundaries.cjs still in PreToolUse');

  const post = hooks.PostToolUse.find((g) => g.matcher === 'Write|Edit');
  assert.ok(post, 'PostToolUse Write|Edit group exists');
  const postNames = (post.hooks || []).map((h) => (Array.isArray(h) ? h[0] : h));
  for (const name of ['check-credentials.sh', 'check-clean-zone.sh', 'check-card.sh']) {
    assert.ok(postNames.includes(name), name + ' in PostToolUse Write|Edit: ' + postNames.join(','));
  }

  for (const name of ['guard-kit-scope.cjs', 'check-credentials.sh', 'check-clean-zone.sh', 'guard-run-boundaries.cjs']) {
    assert.ok(fs.existsSync(path.join(__dirname, name)), 'hook file present: ' + name);
  }
});

// ---- verifier boundary: writes only inside project/cards/card-NNN/work/ or R:/forma-tmp/ -------------

test('guard-run-boundaries: verifier denies writes outside card work/ and R:/forma-tmp/', () => {
  const ver = (tool_name, tool_input) =>
    guard.guardRunBoundaries({ agent_type: 'verifier', tool_name, tool_input }, OPTS);
  assert.equal(guard.isVerifierAgent({ agent_type: 'verifier' }), true);
  assert.equal(guard.isVerifierAgent({ agent_type: 'test-executor' }), true);
  assert.equal(guard.isVerifierAgent({ agent_type: 'run' }), false);

  assert.equal(ver('Write', { file_path: 'project/src/main.js', content: 'x' }).decision, 'deny');
  assert.equal(ver('Edit', { file_path: '.claude/hooks/stop-names.cjs', new_string: 'x' }).decision, 'deny');
  assert.equal(ver('Write', { file_path: 'project/cards/card-' + (990) + '/assets/a.png', content: 'x' }).decision, 'deny');
  assert.equal(ver('Write', { file_path: 'project/cards/card-' + (990) + '/work/report.json', content: '{}' }).decision, 'allow');
  assert.equal(ver('Write', { file_path: 'R:/forma-tmp/test-out.txt', content: 'ok' }).decision, 'allow');
  assert.equal(ver('Read', { file_path: 'project/src/main.js' }).decision, 'allow');
});

// ---- the hook CLI: a PreToolUse decision, always exit 0 ----------------------------------------------

test('guard-run-boundaries: the hook CLI denies a Run CLAUDE.md write and exits 0', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'grb-cli-'));
  try {
    const env = { ...process.env, CLAUDE_PROJECT_DIR: root };
    const hook = path.join(__dirname, 'guard-run-boundaries.cjs');
    const call = { agent_type: 'run', tool_name: 'Edit', tool_input: { file_path: 'CLAUDE.md' } };
    const denied = spawnSync(process.execPath, [hook], { encoding: 'utf8', input: JSON.stringify(call), env });
    assert.equal(denied.status, 0);
    const decision = JSON.parse(denied.stdout);
    assert.equal(decision.hookSpecificOutput.permissionDecision, 'deny');
    assert.equal(decision.hookSpecificOutput.hookEventName, 'PreToolUse');

    const ok = spawnSync(process.execPath, [hook], {
      encoding: 'utf8',
      input: JSON.stringify({ agent_type: 'run', tool_name: 'Edit', tool_input: { file_path: 'project/src/main.py' } }),
      env,
    });
    assert.equal(ok.status, 0);
    assert.equal(ok.stdout, '');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---- shell parity with guard.rs: stripQuotedStrings, => / ->, node -e / python -c, --to targets, dispatch-node ----

test('guard-run-boundaries & guard-kit-scope: => and -> are not redirections, quoted redirects are ignored', () => {
  assert.equal(guard.stripQuotedStrings('echo "A -> B" AGENTS.md'), 'echo "" AGENTS.md');
  assert.equal(guard.isWriteCommand('echo a => b'), false);
  assert.equal(guard.isWriteCommand('echo a -> b'), false);
  assert.equal(guard.isWriteCommand('echo "a > AGENTS.md"'), false);
  assert.equal(guard.isWriteCommand('echo hi 2>&1'), false);
  assert.equal(guard.isWriteCommand('echo hi > out.txt'), true);
  assert.equal(kitGuard.isWriteCommand('node -e "const f = (x) => x + 1"'), false);
  assert.equal(run('Bash', { command: 'echo "AGENTS.md" => ok' }).decision, 'allow');
  assert.equal(kitGuard.guardKitScope({ agent_type: 'kit', tool_name: 'Bash', tool_input: { command: 'node -e "console.log(\'project/src/app.js\')"' } }, OPTS).decision, 'allow');
});

test('guard-run-boundaries & guard-kit-scope: node -e / python -c require write-API', () => {
  assert.equal(guard.isWriteCommand('node -e "console.log(\'AGENTS.md\')"'), false);
  assert.equal(guard.isWriteCommand('python3 -c "print(open(\'AGENTS.md\', \'r\').read())"'), false);
  assert.equal(guard.isWriteCommand('node -e "require(\'fs\').writeFileSync(\'AGENTS.md\', \'x\')"'), true);
  assert.equal(guard.isWriteCommand('python3 -c "open(\'AGENTS.md\', \'w\').write(\'x\')"'), true);
  assert.equal(run('Bash', { command: 'node -e "console.log(\'AGENTS.md\')"' }).decision, 'allow');
  assert.equal(run('Bash', { command: 'node -e "require(\'fs\').writeFileSync(\'AGENTS.md\', \'x\')"' }).decision, 'deny');
  assert.equal(run('Bash', { command: 'python3 -c "open(\'GOAL.md\', \'w\').write(\'x\')"' }).decision, 'deny');
  assert.equal(kitGuard.guardKitScope({ agent_type: 'kit', tool_name: 'Bash', tool_input: { command: 'node -e "require(\'fs\').unlinkSync(\'project/src/app.js\')"' } }, OPTS).decision, 'deny');
});

test('guard-run-boundaries: Run and Verifier block card-move --to done|close|accept|core-close', () => {
  for (const agent of ['run', 'verifier']) {
    for (const target of ['done', 'close', 'accept', 'core-close']) {
      const r = guard.guardRunBoundaries({
        agent_type: agent,
        tool_name: 'Bash',
        tool_input: { command: 'node .forma/board/card-move.cjs 990 --to ' + target },
      }, OPTS);
      assert.equal(r.decision, 'deny', agent + ' --to ' + target);
    }
  }
});

test('guard-run-boundaries: dispatch-node.cjs bypass only allowed at script position', () => {
  assert.equal(run('Bash', { command: 'node .forma/scripts/dispatch-node.cjs --node Run --cli claude' }).decision, 'allow');
  assert.equal(run('Bash', { command: 'claude -p "use dispatch-node.cjs"' }).decision, 'deny');
  assert.equal(run('Bash', { command: 'node -e "console.log(\'dispatch-node.cjs\')" && claude -p "hi"' }).decision, 'deny');
});

test('guard-core-cycle (Claude hook): denies Core when accepted < volume, allows non-Core or --force', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gcc-claude-'));
  try {
    fs.mkdirSync(path.join(dir, 'project', 'config'), { recursive: true });
    fs.mkdirSync(path.join(dir, '.devtool', 'features', 'done'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'project', 'config', 'PROJECT.md'), '| <!-- k:volume --> | 25 |\n');
    const denyRes = coreCycleGuard.guardCoreCycle({
      tool_name: 'Agent',
      tool_input: { subagent_type: 'core', prompt: 'close cycle' },
    }, { root: dir });
    assert.equal(denyRes.decision, 'deny');

    const otherRes = coreCycleGuard.guardCoreCycle({
      tool_name: 'Task',
      tool_input: { subagent_type: 'run-protocol-adapters', prompt: 'work' },
    }, { root: dir });
    assert.equal(otherRes.decision, 'allow');

    const forceRes = coreCycleGuard.guardCoreCycle({
      tool_name: 'Agent',
      tool_input: { subagent_type: 'core', prompt: 'close --force' },
    }, { root: dir });
    assert.equal(forceRes.decision, 'allow');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
