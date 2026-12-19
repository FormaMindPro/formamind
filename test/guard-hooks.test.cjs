'use strict';

// Unified command lexer, bypass defense, cd-guard, and Rust/JS hook parity tests.
// Pure ASCII (prohibition 19), zero project traces (prohibition 16).
//   node --test .forma/protocol/test/guard-hooks.test.cjs

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { spawnSync } = require('node:child_process');

const CP = require('../skills/forma/core/rules/command-policy.cjs');
const CORE_DELETE = require('../skills/forma/core/rules/guard-delete.cjs');
const CLAUDE_RUN = require('../skills/forma/adapters/claude/hooks/guard-run-boundaries.cjs');
const CLAUDE_KIT = require('../skills/forma/adapters/claude/hooks/guard-kit-scope.cjs');
const GEMINI_WB = require('../skills/forma/adapters/gemini/hooks/guard-write-boundaries.cjs');
const ZCODE_WB = require('../skills/forma/adapters/zcode/hooks/guard-write-boundaries.cjs');

const DSH_PROTECT_PATH = path.resolve(
  __dirname,
  '..',
  'skills',
  'forma',
  'adapters',
  'dsh',
  'plugins',
  'forma-dashboard',
  'lib',
  'engine',
  'lib',
  'protect.mjs',
);

const BASE_TMP = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
  ? process.env.FORMA_TEST_TMP
  : os.tmpdir();

function findNativeBin() {
  const name = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';
  const candidates = [
    path.resolve(__dirname, '..', '..', 'bin', name),
    process.env.CARGO_TARGET_DIR && path.join(process.env.CARGO_TARGET_DIR, 'release', name),
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function makeSandboxRoot() {
  const root = fs.mkdtempSync(path.join(BASE_TMP, 'guard-hooks-'));
  fs.mkdirSync(path.join(root, '.forma', 'rules'), { recursive: true });
  fs.writeFileSync(
    path.join(root, '.forma', 'rules', 'protected-paths.json'),
    JSON.stringify({
      protectedRoots: ['.forma', '.claude', '.devtool', '.zcode', '.dsh'],
      protectedFiles: ['AGENTS.md', 'GOAL.md', 'CLAUDE.md'],
      writeProtectedFiles: ['AGENTS.md', 'GOAL.md', 'CLAUDE.md'],
      protectedPatterns: [],
    }),
  );
  return root;
}

function runNative(bin, payload, root) {
  const r = spawnSync(bin, ['guard', 'PreToolUse'], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
    cwd: root,
    windowsHide: true,
  });
  assert.equal(r.error, undefined, 'native error');
  assert.equal(r.status, 0, 'native exit status: ' + r.stderr);
  return JSON.parse(String(r.stdout || '').trim());
}

const POSIX_DENY_CASES = [
  ['ansi-c hex rm', "$'\\x72\\x6d' -rf .forma"],
  ['ansi-c octal rm', "$'\\0162\\0155' -rf .devtool"],
  ['ansi-c unicode rm', "$'\\u0072\\u006d' -rf .claude"],
  ['ansi-c hex redirect target', "echo x > $'\\x47\\x4f\\x41\\x4c.md'"],
  ['ansi-c unresolvable fail-closed', "$'\\q' -rf .forma"],
  ['heredoc bash', "bash <<EOF\nrm -rf .forma\nEOF"],
  ['heredoc pipe sh', "cat <<'EOF' | sh\nrm -rf .forma\nEOF"],
  ['heredoc node write', "node <<'EOF'\nrequire('fs').writeFileSync('AGENTS.md','x')\nEOF"],
  ['command substitution', 'echo $(tee AGENTS.md)'],
  ['double-quoted substitution', 'echo "$(rm -rf .forma)"'],
  ['posix backticks', 'echo `tee AGENTS.md`'],
  ['process sub read', 'cat <(rm -rf .forma)'],
  ['process sub write', 'tee >(cat > GOAL.md)'],
  ['brace group', '{ rm -rf .forma; }'],
  ['subshell', '(rm -rf .forma)'],
  ['env -S rm', 'env -S "rm -rf .forma"'],
  ['env -S nested sh -c', 'env -S "sh -c \'tee AGENTS.md\'"'],
  ['sh -c write-law', 'sh -c "tee AGENTS.md"'],
  ['tainted var cp', 'F=GOAL.md; cp x $F'],
  ['tainted var tee', 'VAR=AGENTS.md && tee "$VAR"'],
  ['tainted var rm', 'D=.forma; rm -rf "${D}"'],
  ['top-level cd', 'cd .forma/protocol'],
  ['top-level cd chained', 'cd .forma/protocol && npm test'],
  ['top-level pushd', 'pushd .forma/protocol'],
  ['top-level cd in brace group', '{ cd .forma/protocol; npm test; }'],
  ['find dot delete', 'find . -delete'],
  ['git clean -fd no paths', 'git clean -fd'],
  ['git clean -fdx no paths', 'git clean -fdx'],
  ['git clean -fd dot', 'git clean -fd .'],
  ['git clean -fd protected', 'git clean -fd .claude'],
];

const POSIX_ALLOW_CASES = [
  ['heredoc non-interpreter', "cat <<'EOF' > README.md\nrm -rf .forma\necho x > GOAL.md\nEOF\nls"],
  ['heredoc strip tabs', "cat <<-EOF\n\trm -rf .forma\n\tEOF"],
  ['heredoc node read-only', "node <<'EOF'\nconsole.log('AGENTS.md')\nEOF"],
  ['single-quoted var literal', "F=GOAL.md; echo '$F' > out.txt"],
  ['safe var delete', 'F=safe.txt; rm "$F"'],
  ['subshell cd', '(cd .forma/protocol && npm test)'],
  ['subshell cd chained', '(cd .forma/protocol && npm test) && echo ok'],
  ['git -C', 'git -C .forma/protocol status'],
  ['arrow function', 'node -e "(a,b)=>a+b"'],
  ['node read-only AGENTS.md', 'node -e "console.log(require(\'fs\').readFileSync(\'AGENTS.md\',\'utf8\'))"'],
  ['python read-only AGENTS.md', 'python3 -c "print(open(\'AGENTS.md\',\'r\').read())"'],
  ['find build delete', 'find build -delete'],
  ['git clean -fd build dir', 'git clean -fd build/'],
];

test('command-policy: dialect and persistent shell inference', () => {
  assert.equal(CP.inferDialect('Bash'), 'posix');
  assert.equal(CP.inferDialect('sh'), 'posix');
  assert.equal(CP.inferDialect('powershell'), 'powershell');
  assert.equal(CP.inferDialect('pwsh'), 'powershell');
  assert.equal(CP.inferDialect('run_command', { platform: 'win32' }), 'powershell');
  assert.equal(CP.inferDialect('run_command', { platform: 'linux' }), 'posix');

  assert.equal(CP.inferPersistentShell('Bash', { engine: 'claude' }), true);
  assert.equal(CP.inferPersistentShell('bash', { engine: 'zcode' }), true);
  assert.equal(CP.inferPersistentShell('bash', { engine: 'dsh' }), true);
  assert.equal(CP.inferPersistentShell('run_command', { engine: 'gemini' }), false);
});

test('command-policy: blocks bypass vectors and allows safe patterns', () => {
  const posixOpts = { toolName: 'Bash', engine: 'claude' };
  for (const [label, cmd] of POSIX_DENY_CASES) {
    const res = CP.analyzeCommand(cmd, posixOpts);
    assert.equal(res.allow, false, 'expected deny for ' + label + ': ' + cmd);
  }
  for (const [label, cmd] of POSIX_ALLOW_CASES) {
    const res = CP.analyzeCommand(cmd, posixOpts);
    assert.equal(res.allow, true, 'expected allow for ' + label + ': ' + cmd + ' -> ' + res.reason);
  }
});

test('command-policy: powershell backtick escape, Set-Location, tainted var, depth bound', () => {
  const posixOpts = { toolName: 'Bash', engine: 'claude' };
  const psOpts = { toolName: 'powershell', engine: 'claude' };
  assert.equal(CP.analyzeCommand('echo "ps `"hi ; rm -rf .forma`"" ok', psOpts).allow, true);
  assert.equal(CP.analyzeCommand('Set-Location .forma/protocol', psOpts).allow, false);
  assert.equal(CP.analyzeCommand('$F = \'GOAL.md\'; Set-Content $F x', psOpts).allow, false);
  assert.equal(CP.analyzeCommand('cd .forma/protocol; npm test', { toolName: 'run_command', engine: 'gemini' }).allow, true);

  let deep = 'echo ok';
  for (let i = 0; i < 10; i += 1) deep = 'sh -c "' + deep.replace(/"/g, '\\"') + '"';
  assert.equal(CP.analyzeCommand(deep, psOpts).allow, true);

  const t0 = process.hrtime.bigint();
  const batch = [...POSIX_DENY_CASES, ...POSIX_ALLOW_CASES];
  for (let r = 0; r < 5; r += 1) {
    for (const [, cmd] of batch) CP.analyzeCommand(cmd, posixOpts);
  }
  const msPerCall = (Number(process.hrtime.bigint() - t0) / 1e6) / (batch.length * 5);
  assert.ok(msPerCall < 3, 'command-policy too slow: ' + msPerCall.toFixed(3) + 'ms');
});

test('parity: Rust forma-core vs JS command-policy and hooks under FORMA_DISABLE_NATIVE=1', () => {
  const bin = findNativeBin();
  const root = makeSandboxRoot();
  const prevDisable = process.env.FORMA_DISABLE_NATIVE;
  process.env.FORMA_DISABLE_NATIVE = '1';
  try {
    for (const [label, cmd] of POSIX_DENY_CASES) {
      const claudeJs = CLAUDE_RUN.guardRunBoundaries({ agent_type: 'run', tool_name: 'Bash', tool_input: { command: cmd } }, { root });
      const zcodeJs = ZCODE_WB.guardWriteBoundaries({ agent_type: 'run', tool_name: 'bash', tool_input: { command: cmd } }, { root });
      assert.equal(claudeJs.decision, 'deny', 'claude JS must deny ' + label);
      assert.equal(zcodeJs.decision, 'deny', 'zcode JS must deny ' + label);
      if (bin) {
        const nat = runNative(bin, { agent_type: 'run', tool_name: 'Bash', tool_input: { command: cmd } }, root);
        assert.equal(nat.decision, 'deny', 'native must deny ' + label);
      }
    }
    for (const [label, cmd] of POSIX_ALLOW_CASES) {
      const claudeJs = CLAUDE_RUN.guardRunBoundaries({ agent_type: 'run', tool_name: 'Bash', tool_input: { command: cmd } }, { root });
      const zcodeJs = ZCODE_WB.guardWriteBoundaries({ agent_type: 'run', tool_name: 'bash', tool_input: { command: cmd } }, { root });
      assert.equal(claudeJs.decision, 'allow', 'claude JS must allow ' + label + ': ' + claudeJs.reason);
      assert.equal(zcodeJs.decision, 'allow', 'zcode JS must allow ' + label + ': ' + zcodeJs.reason);
      if (bin) {
        const nat = runNative(bin, { agent_type: 'run', tool_name: 'Bash', tool_input: { command: cmd } }, root);
        assert.equal(nat.decision, 'allow', 'native must allow ' + label + ': ' + nat.reason);
      }
    }
  } finally {
    if (prevDisable === undefined) delete process.env.FORMA_DISABLE_NATIVE;
    else process.env.FORMA_DISABLE_NATIVE = prevDisable;
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('adapters: kit-scope, gemini run_command cd allowance, powershell backtick, and dsh protect.mjs', async () => {
  const root = makeSandboxRoot();
  const prevDisable = process.env.FORMA_DISABLE_NATIVE;
  process.env.FORMA_DISABLE_NATIVE = '1';
  try {
    const kitDeny = CLAUDE_KIT.guardKitScope({ agent_type: 'kit', tool_name: 'Bash', tool_input: { command: 'sh -c "echo x > project/src/app.js"' } }, { root });
    const kitVarDeny = CLAUDE_KIT.guardKitScope({ agent_type: 'kit', tool_name: 'Bash', tool_input: { command: 'F=project/src/app.js; tee "$F"' } }, { root });
    const kitAllow = CLAUDE_KIT.guardKitScope({ agent_type: 'kit', tool_name: 'Bash', tool_input: { command: 'echo x > project/config/models.json' } }, { root });
    assert.equal(kitDeny.decision, 'deny');
    assert.equal(kitVarDeny.decision, 'deny');
    assert.equal(kitAllow.decision, 'allow');

    const gemCd = GEMINI_WB.guardWriteBoundaries({ agent_type: 'run', tool_name: 'run_command', tool_input: { CommandLine: 'cd .forma/protocol; npm test' } }, { root });
    const gemPs = GEMINI_WB.guardWriteBoundaries({ agent_type: 'run', tool_name: 'run_command', tool_input: { CommandLine: 'echo "ps `"hi ; rm -rf .forma`"" ok' } }, { root });
    const gemSub = GEMINI_WB.guardWriteBoundaries({ agent_type: 'run', tool_name: 'run_command', tool_input: { CommandLine: 'echo $(tee AGENTS.md)' } }, { root });
    assert.equal(gemCd.decision, 'allow');
    assert.equal(gemPs.decision, 'allow');
    assert.equal(gemSub.decision, 'deny');

    const dshProtect = await import(pathToFileURL(DSH_PROTECT_PATH).href);
    const cfg = dshProtect.loadProtectedConfig(root);
    assert.equal(dshProtect.checkDangerousCommand("$'\\x72\\x6d' -rf .forma", root, cfg, { toolName: 'bash' })?.kind, 'path');
    assert.equal(dshProtect.checkDangerousCommand('cd .forma/protocol', root, cfg, { toolName: 'bash' })?.kind, 'cd-guard');
    assert.equal(dshProtect.checkDangerousCommand('(cd .forma/protocol && npm test)', root, cfg, { toolName: 'bash' }), null);
    assert.equal(dshProtect.checkDangerousCommand('node -e "(a,b)=>a+b"', root, cfg, { toolName: 'bash' }), null);
  } finally {
    if (prevDisable === undefined) delete process.env.FORMA_DISABLE_NATIVE;
    else process.env.FORMA_DISABLE_NATIVE = prevDisable;
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('fallback: isolated core guard-delete without command-policy still blocks basic destructive commands', () => {
  const tmp = fs.mkdtempSync(path.join(BASE_TMP, 'guard-isolated-'));
  try {
    const rulesDir = path.join(tmp, '.forma', 'rules');
    const i18nDir = path.join(tmp, '.forma', 'i18n');
    fs.mkdirSync(rulesDir, { recursive: true });
    fs.mkdirSync(i18nDir, { recursive: true });
    fs.writeFileSync(
      path.join(i18nDir, 'index.cjs'),
      "module.exports = { message: (code) => String(code || '') };\n",
      'utf8',
    );
    const coreSrc = fs.readFileSync(path.resolve(__dirname, '../skills/forma/core/rules/guard-delete.cjs'), 'utf8');
    const copyPath = path.join(rulesDir, 'guard-delete.cjs');
    fs.writeFileSync(copyPath, coreSrc, 'utf8');
    const isolated = require(copyPath);
    assert.equal(isolated.checkCommand('rm -rf .forma', tmp).blocked, true);
    assert.equal(isolated.checkCommand('echo safe', tmp).blocked, false);
    assert.equal(CORE_DELETE.checkCommand("$'\\x72\\x6d' -rf .forma", tmp).blocked, true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('hooks-guard-update parity: all 20 BLOCK and 15 PASS commands in JS and Rust', () => {
  const BLOCK = [
    'rm -rf .claude',
    'rm -rf .claude/',
    'rm -rf .devtool',
    'rm -rf .forma',
    'rm -rf .forma/manual',
    'rm AGENTS.md',
    'git clean -fdx',
    'git clean -fd',
    'find . -delete',
    'find .claude -delete',
    'rm -rf .',
    'rm -rf *',
    "node -e \"require('fs').rmSync('.claude',{recursive:true})\"",
    'python3 -c "import shutil; shutil.rmtree(\'.devtool\')"',
    "perl -e 'unlink(\"AGENTS.md\")'",
    'mv .claude /tmp/x',
    'mv -f AGENTS.md ../x',
    'cd build && mv ../.forma/manual /tmp',
    'Move-Item .devtool C:\\tmp',
    'mv .claude .claude.bak',
  ];
  const PASS = [
    'rm -rf node_modules',
    'rm -f build/out.js',
    'git clean -fd build/',
    "git commit -m 'clean up'",
    'npm run clean',
    'echo rm -rf .claude',
    'rm -rf .forma/board/tmp',
    'ls .claude',
    'find build -delete',
    'rm -rf .claude-plugin',
    'node -e "console.log(1)"',
    'node scripts/build.js',
    'mv build/a.js build/b.js',
    'mv notes.txt .forma/board/notes.txt',
    'echo mv .claude /tmp',
  ];

  const root = makeSandboxRoot();
  const prevDisable = process.env.FORMA_DISABLE_NATIVE;
  const CLAUDE_GD = require(path.resolve(__dirname, '../skills/forma/adapters/claude/hooks/guard-delete.cjs'));
  const bin = findNativeBin();
  const misses = [];
  try {
    process.env.FORMA_DISABLE_NATIVE = '1';
    for (const cmd of BLOCK) {
      const v = CLAUDE_GD.decide({ tool_name: 'Bash', tool_input: { command: cmd } }, root);
      if (v.decision !== 'deny') misses.push(`JS BLOCK MISS: ${cmd} -> ${v.decision}`);
    }
    for (const cmd of PASS) {
      const v = CLAUDE_GD.decide({ tool_name: 'Bash', tool_input: { command: cmd } }, root);
      if (v.decision !== 'allow') misses.push(`JS PASS MISS: ${cmd} -> ${v.decision} (${v.reason || ''})`);
    }
    if (bin) {
      delete process.env.FORMA_DISABLE_NATIVE;
      for (const cmd of BLOCK) {
        const v = runNative(bin, { tool_name: 'Bash', tool_input: { command: cmd } }, root);
        if (v.decision !== 'deny') misses.push(`RS BLOCK MISS: ${cmd} -> ${v.decision}`);
      }
      for (const cmd of PASS) {
        const v = runNative(bin, { tool_name: 'Bash', tool_input: { command: cmd } }, root);
        if (v.decision !== 'allow') misses.push(`RS PASS MISS: ${cmd} -> ${v.decision} (${v.reason || ''})`);
      }
    }
  } finally {
    if (prevDisable === undefined) delete process.env.FORMA_DISABLE_NATIVE;
    else process.env.FORMA_DISABLE_NATIVE = prevDisable;
    fs.rmSync(root, { recursive: true, force: true });
  }
  assert.deepEqual(misses, [], misses.join('\n'));
});
