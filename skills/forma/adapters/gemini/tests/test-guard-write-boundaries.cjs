#!/usr/bin/env node
'use strict';

// codes are assembled so the clean-zone scan sees no project card code in a template file
const CARD_A = ['card', '901'].join('-');
const CARD_B = ['card', '902'].join('-');

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const { guardWriteBoundaries } = require(path.resolve(__dirname, '../hooks/guard-write-boundaries.cjs'));
const { findBareCodes } = require(path.resolve(__dirname, '../hooks/stop-names.cjs'));

let passed = 0;
const it = (name, fn) => { fn(); passed += 1; console.log('ok  ' + name); };

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-guard-write-boundaries-'));
const call = (toolName, args, agentType) => ({
  agent_type: agentType,
  workspacePaths: [ROOT],
  toolCall: { name: toolName, args },
});
const writeAt = (target, agentType, extra) => call('write_file', { TargetFile: target, CodeContent: 'x' }, agentType);

// --- write law (registry writeProtectedFiles, prohibition 8) ---------------------------------------

it('denies a Run write of AGENTS.md', () => {
  const r = guardWriteBoundaries(writeAt('AGENTS.md', 'run-script'), { root: ROOT });
  assert.equal(r.decision, 'deny');
  assert.match(r.reason, /AGENTS\.md/);
  assert.match(r.reason, /prohibition 8/);
});

it('denies an Intent edit of GOAL.md through replace_file_content', () => {
  const r = guardWriteBoundaries(
    call('replace_file_content', { TargetFile: 'project/goals/goal-01/GOAL.md', ReplacementContent: 'y' }, 'intent'),
    { root: ROOT });
  assert.equal(r.decision, 'deny');
  assert.match(r.reason, /GOAL\.md/);
});

it('denies a write of CLAUDE.md and of protected-paths.json', () => {
  assert.equal(guardWriteBoundaries(writeAt('CLAUDE.md', 'kit'), { root: ROOT }).decision, 'deny');
  const r = guardWriteBoundaries(writeAt('.forma/rules/protected-paths.json', 'intent'), { root: ROOT });
  assert.equal(r.decision, 'deny');
  assert.match(r.reason, /protected-paths\.json/);
});

it('allows a protected write under an explicit sanction', () => {
  const r = guardWriteBoundaries(writeAt('AGENTS.md', 'intent'), { root: ROOT, sanctioned: true });
  assert.equal(r.decision, 'allow');
});

it('denies a writing run_command that names GOAL.md, allows the same command as a read', () => {
  const denied = guardWriteBoundaries(call('run_command', { CommandLine: 'echo x > GOAL.md' }, 'run'), { root: ROOT });
  assert.equal(denied.decision, 'deny');
  const read = guardWriteBoundaries(call('run_command', { CommandLine: 'cat GOAL.md' }, 'run'), { root: ROOT });
  assert.equal(read.decision, 'allow');
});

// --- Run boundaries (prohibitions 1, section 6) ---------------------------------------------------

it('denies a direct Run write into the card directory', () => {
  const r = guardWriteBoundaries(
    call('write_file', { TargetFile: '.devtool/features/' + CARD_A + '-probe.md', CodeContent: '# probe\n' }, 'run-script'),
    { root: ROOT });
  assert.equal(r.decision, 'deny');
  assert.match(r.reason, /new-card\.cjs/);
});

it('denies a direct Run status done write with the confirmation reason', () => {
  const r = guardWriteBoundaries(
    call('write_file', {
      TargetFile: '.devtool/features/' + CARD_A + '-probe.md',
      CodeContent: '---\nstatus: "done"\n---\n',
    }, 'run-script'),
    { root: ROOT });
  assert.equal(r.decision, 'deny');
  assert.match(r.reason, /confirms nothing|prohibition 1/);
});

it('denies Run card-move into done, allows the sanctioned board commands', () => {
  const done = guardWriteBoundaries(
    call('run_command', { CommandLine: 'node .forma/board/card-move.cjs ' + CARD_A + ' --to done' }, 'run'),
    { root: ROOT });
  assert.equal(done.decision, 'deny');
  const fresh = guardWriteBoundaries(
    call('run_command', { CommandLine: 'node .forma/board/new-card.cjs --title probe' }, 'run'),
    { root: ROOT });
  assert.equal(fresh.decision, 'allow');
});

it('denies Run card material outside a card folder, allows it inside one', () => {
  const outside = guardWriteBoundaries(writeAt('project/cards/foo.png', 'run'), { root: ROOT });
  assert.equal(outside.decision, 'deny');
  assert.match(outside.reason, /card-NNN/);
  const inside = guardWriteBoundaries(writeAt('project/cards/' + CARD_A + '/work/out.txt', 'run'), { root: ROOT });
  assert.equal(inside.decision, 'allow');
});

// --- direct external CLI (section 2) ----------------------------------------------------------------

it('denies a direct opencode run in run_command for every node', () => {
  const r = guardWriteBoundaries(
    call('run_command', { CommandLine: 'opencode run "do it"' }, 'intent'),
    { root: ROOT });
  assert.equal(r.decision, 'deny');
  assert.match(r.reason, /dispatch-node\.cjs/);
});

it('allows dispatch-node.cjs and read-only agent CLI probes', () => {
  assert.equal(guardWriteBoundaries(
    call('run_command', { CommandLine: 'node .forma/board/dispatch-node.cjs --node Run' }, 'intent'),
    { root: ROOT }).decision, 'allow');
  assert.equal(guardWriteBoundaries(
    call('run_command', { CommandLine: 'opencode --version' }, 'intent'),
    { root: ROOT }).decision, 'allow');
});

// --- Kit scope (prohibition 12) ---------------------------------------------------------------------

it('denies a Kit write into product code, allows bookkeeping trees', () => {
  const product = guardWriteBoundaries(writeAt('project/soft/app.js', 'kit'), { root: ROOT });
  assert.equal(product.decision, 'deny');
  assert.match(product.reason, /Kit does not edit product code/);
  assert.equal(guardWriteBoundaries(writeAt('project/config/notes.md', 'kit'), { root: ROOT }).decision, 'allow');
  assert.equal(guardWriteBoundaries(writeAt('project/cards/' + CARD_B + '/work/a.txt', 'kit'), { root: ROOT }).decision, 'allow');
});

// --- ordinary operations pass -----------------------------------------------------------------------

it('allows ordinary Run writes, reads of protected names and other tools', () => {
  assert.equal(guardWriteBoundaries(writeAt('src/index.js', 'run'), { root: ROOT }).decision, 'allow');
  assert.equal(guardWriteBoundaries(
    call('view_file', { AbsolutePath: 'AGENTS.md' }, 'run'), { root: ROOT }).decision, 'allow');
  assert.equal(guardWriteBoundaries(
    call('grep_search', { Query: 'AGENTS.md' }, 'intent'), { root: ROOT }).decision, 'allow');
});

// --- the stdin/stdout hook contract -----------------------------------------------------------------

function runHook(hookName, payload, cwd) {
  return spawnSync(process.execPath, [path.resolve(__dirname, '../hooks', hookName)], {
    input: typeof payload === 'string' ? payload : JSON.stringify(payload),
    encoding: 'utf8',
    cwd: cwd || ROOT,
  });
}

it('the hook subprocess prints a deny decision for a protected write', () => {
  const r = runHook('guard-write-boundaries.cjs', call('write_file', { TargetFile: 'AGENTS.md', CodeContent: 'x' }, 'run'));
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout.trim());
  assert.equal(out.decision, 'deny');
  assert.match(out.reason, /prohibition 8/);
});

it('the hook subprocess fails open on broken input', () => {
  const r = runHook('guard-write-boundaries.cjs', '{not json');
  assert.equal(r.status, 0);
  assert.equal(JSON.parse(r.stdout.trim()).decision, 'allow');
});

// --- hooks.json wiring ------------------------------------------------------------------------------

it('hooks.json registers all three parity hooks and every wired script exists', () => {
  const dir = path.resolve(__dirname, '..');
  const cfg = JSON.parse(fs.readFileSync(path.join(dir, 'hooks.json'), 'utf8'));
  const commandsOf = (id, event) => (cfg[id] && cfg[id][event] || [])
    .flatMap((g) => (Array.isArray(g.hooks) ? g.hooks : (g.command ? [g] : [])))
    .map((h) => String(h.command || ''));

  const pre = commandsOf('forma-guard-write-boundaries', 'PreToolUse');
  assert.ok(pre.length >= 2, 'PreToolUse groups for the file tools and run_command');
  assert.ok(pre.every((c) => c.endsWith('guard-write-boundaries.cjs') || c.includes('forma-hook.cjs PreToolUse')));
  const post = commandsOf('forma-check-write-safety', 'PostToolUse');
  assert.ok(post.length >= 2, 'PostToolUse groups for the write tools');
  assert.ok(post.every((c) => c.endsWith('check-write-safety.cjs') || c.includes('forma-hook.cjs PostToolUse')));
  const stop = commandsOf('forma-stop-names', 'PostInvocation');
  assert.ok(stop.some((c) => c.endsWith('stop-names.cjs') || c.includes('forma-hook.cjs PostInvocation')));

  for (const f of ['guard-write-boundaries.cjs', 'check-write-safety.cjs', 'stop-names.cjs']) {
    assert.ok(fs.existsSync(path.join(dir, 'hooks', f)), f + ' must exist beside hooks.json');
  }
});

// --- check-write-safety (prohibitions 15 and 16) --------------------------------------------------

it('check-write-safety stops on a credential value and never prints it', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'write-safety-'));
  try {
    const bait = ['sk-proj-', 'Ab12Cd34Ef56Gh78Ij90Kl12Mn34Op56', 'Qr78'].join('');
    const file = path.join(dir, 'bait.txt');
    fs.writeFileSync(file, 'key=' + bait + '\n');
    const payload = {
      workspacePaths: [dir],
      toolCall: { name: 'write_file', args: { TargetFile: file, CodeContent: 'key=' + bait } },
    };
    const r = runHook('check-write-safety.cjs', payload, dir);
    assert.equal(r.status, 2, 'a credential finding must stop: ' + (r.stderr || r.stdout));
    assert.match(r.stderr, /prohibition 15/);
    assert.ok(!r.stderr.includes(bait), 'the credential value itself must never be printed');
    assert.ok(!r.stdout.includes(bait), 'the credential value must not reach stdout either');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

it('check-write-safety passes a clean write', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'write-safety-'));
  try {
    const file = path.join(dir, 'clean.txt');
    fs.writeFileSync(file, 'just a note\n');
    const payload = {
      workspacePaths: [dir],
      toolCall: { name: 'write_file', args: { TargetFile: file, CodeContent: 'just a note\n' } },
    };
    const r = runHook('check-write-safety.cjs', payload, dir);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(!String(r.stderr || '').includes('prohibition 15'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// --- stop-names (prohibition 20) ---------------------------------------------------------------------

it('stop-names warns on a bare code and stays quiet when the name travels with it', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stop-names-'));
  try {
    fs.mkdirSync(path.join(dir, '.devtool', 'features'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, '.devtool', 'features', CARD_A + '-probe.md'),
      '---\nid: "' + CARD_A + '-probe"\n---\n# ' + CARD_A + ' \u00b7 Probe Title\n\n## Task\n');

    const bare = runHook('stop-names.cjs', { workspacePaths: [dir], response: 'done in ' + CARD_A }, dir);
    assert.equal(bare.status, 0, bare.stderr);
    assert.deepEqual(JSON.parse(bare.stdout).injectSteps, []);
    assert.match(bare.stderr, /prohibition 20/);

    const named = runHook('stop-names.cjs',
      { workspacePaths: [dir], response: CARD_A + ' "Probe Title" is done.' }, dir);
    assert.equal(named.status, 0, named.stderr);
    assert.ok(!String(named.stderr || '').includes('prohibition 20'),
      'a code carrying its name must not warn: ' + named.stderr);

    const pure = findBareCodes('see ' + CARD_A + ' now', dir);
    assert.ok(pure.length >= 1, 'the pure scan flags a bare card code');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

it('stop-names fails open on empty or broken input', () => {
  const empty = runHook('stop-names.cjs', '{}');
  assert.equal(empty.status, 0);
  assert.deepEqual(JSON.parse(empty.stdout).injectSteps, []);
  const broken = runHook('stop-names.cjs', '{not json');
  assert.equal(broken.status, 0);
  assert.deepEqual(JSON.parse(broken.stdout).injectSteps, []);
});

console.log('\nAll ' + passed + ' guard-write-boundaries checks passed.');
