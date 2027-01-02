'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PROTO_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(PROTO_ROOT, '..', '..');
const GEN_ROLES_LIVE = path.join(REPO_ROOT, '.forma', 'verify', 'gen-adapter-roles.cjs');
const GEN_ROLES_PROTO = path.join(PROTO_ROOT, 'skills', 'forma', 'core', 'verify', 'gen-adapter-roles.cjs');
const SYNC_ENGINES_LIVE = path.join(REPO_ROOT, '.claude', 'scripts', 'sync-engines.cjs');
const SYNC_ENGINES_PROTO = path.join(PROTO_ROOT, 'skills', 'forma', 'adapters', 'claude', 'scripts', 'sync-engines.cjs');
const ACTIVE_ENGINE_LIVE = path.join(REPO_ROOT, '.forma', 'scripts', 'active-engine.cjs');
const ACTIVE_ENGINE_PROTO = path.join(PROTO_ROOT, 'skills', 'forma', 'core', 'scripts', 'active-engine.cjs');
const HAS_LIVE = fs.existsSync(GEN_ROLES_LIVE) && fs.existsSync(SYNC_ENGINES_LIVE) && fs.existsSync(ACTIVE_ENGINE_LIVE);
const GEN_ROLES_BIN = HAS_LIVE ? GEN_ROLES_LIVE : GEN_ROLES_PROTO;
const ACTIVE_ENGINE_SRC = HAS_LIVE ? ACTIVE_ENGINE_LIVE : ACTIVE_ENGINE_PROTO;
const FORMA_BIN = path.join(PROTO_ROOT, 'bin', 'forma.cjs');

function tmpBaseDir() {
  const envTmp = process.env.FORMA_TEST_TMP;
  if (envTmp && fs.existsSync(envTmp)) return envTmp;
  return os.tmpdir();
}

function sha256(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function makeTempProject() {
  const root = fs.mkdtempSync(path.join(tmpBaseDir(), 'lazy-adapter-sync-'));
  fs.writeFileSync(path.join(root, 'AGENTS.md'), '# Test Root\n', 'utf8');
  fs.mkdirSync(path.join(root, '.forma', 'scripts'), { recursive: true });
  fs.copyFileSync(ACTIVE_ENGINE_SRC, path.join(root, '.forma', 'scripts', 'active-engine.cjs'));

  const canon = path.join(root, 'canon');
  fs.mkdirSync(path.join(canon, 'on-demand'), { recursive: true });
  fs.mkdirSync(path.join(canon, 'run'), { recursive: true });

  fs.writeFileSync(path.join(canon, 'broker.md'), [
    '---',
    'name: broker',
    'description: Broker helper',
    'model: claude-haiku-5-5',
    'effort: low',
    'tools: Read, Bash',
    'omitClaudeMd: true',
    'uses: caveman',
    '---',
    '',
    '# `broker`',
    '',
  ].join('\n'), 'utf8');

  fs.writeFileSync(path.join(canon, 'intent.md'), [
    '---',
    'name: intent',
    'description: Intent node',
    'model: claude-sonnet-5-5',
    'effort: medium',
    'tools: Read, Bash(node .forma/board/new-card.cjs *)',
    'uses: human-register, kinship, caveman',
    '---',
    '',
    '# `Intent`',
    '',
    'See `.claude/agents/on-demand/route-choice.md`.',
    '',
  ].join('\n'), 'utf8');

  fs.writeFileSync(path.join(canon, 'on-demand', 'route-choice.md'), 'Tag: `claude-code:`\n', 'utf8');
  fs.writeFileSync(path.join(canon, 'run', 'run-script.md'), [
    '---',
    'name: run-script',
    'description: Runs scripts',
    'model: claude-haiku-5-5',
    'effort: low',
    'tools: Read, Bash',
    'uses: caveman',
    '---',
    '',
    '# `run-script`',
    '',
  ].join('\n'), 'utf8');

  return { root, canon };
}

function runGenRoles(args, envOverrides = {}) {
  const env = { ...process.env, ...envOverrides };
  if (Object.prototype.hasOwnProperty.call(envOverrides, 'FORMA_ENGINE') && envOverrides.FORMA_ENGINE === undefined) {
    delete env.FORMA_ENGINE;
  }
  return spawnSync(process.execPath, [GEN_ROLES_BIN, ...args], {
    cwd: HAS_LIVE ? REPO_ROOT : PROTO_ROOT,
    encoding: 'utf8',
    env,
  });
}

test('(a) gen-adapter-roles --apply --active-only with FORMA_ENGINE=gemini writes only .agents/plugins/forma/agents/', () => {
  const { root, canon } = makeTempProject();
  try {
    const res = runGenRoles(
      ['--apply', '--active-only', '--root', root, '--canon', canon],
      { FORMA_ENGINE: 'gemini' }
    );
    assert.equal(res.status, 0, res.stdout + res.stderr);
    assert.equal(fs.existsSync(path.join(root, '.agents', 'plugins', 'forma', 'agents', 'intent.md')), true);
    assert.equal(fs.existsSync(path.join(root, '.agents', 'plugins', 'forma', 'agents', 'broker.md')), true);
    assert.equal(fs.existsSync(path.join(root, '.agents', 'plugins', 'forma', 'agents', 'run', 'run-script.md')), true);
    assert.equal(fs.existsSync(path.join(root, '.agents', 'plugins', 'forma', 'agents', 'on-demand', 'route-choice.md')), true);

    for (const nonActive of ['.claude', '.zcode', '.dsh', '.qoder', '.opencode']) {
      assert.equal(fs.existsSync(path.join(root, nonActive)), false, `${nonActive} must remain untouched`);
    }

    const chk = runGenRoles(
      ['--check', '--active-only', '--root', root, '--canon', canon],
      { FORMA_ENGINE: 'gemini' }
    );
    assert.equal(chk.status, 0, chk.stdout + chk.stderr);
    assert.match(chk.stdout, /OK\s+project\/gemini:/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('(b) gen-adapter-roles --apply --active-only with zcode (env and active-engine.json) writes only .zcode/agents/', () => {
  const { root, canon } = makeTempProject();
  try {
    fs.mkdirSync(path.join(root, '.forma', 'living'), { recursive: true });
    fs.writeFileSync(
      path.join(root, '.forma', 'living', 'active-engine.json'),
      JSON.stringify({ engine: 'zcode', updatedAt: '2026-01-01T00:00:00.000Z' }, null, 2) + '\n',
      'utf8'
    );
    const res = runGenRoles(
      ['--apply', '--active-only', '--root', root, '--canon', canon],
      { FORMA_ENGINE: undefined }
    );
    assert.equal(res.status, 0, res.stdout + res.stderr);
    assert.equal(fs.existsSync(path.join(root, '.zcode', 'agents', 'intent.md')), true);
    assert.equal(fs.existsSync(path.join(root, '.zcode', 'agents', 'broker.md')), true);
    assert.equal(fs.existsSync(path.join(root, '.zcode', 'agents', 'run', 'run-script.md')), true);

    for (const nonActive of ['.agents', '.claude', '.dsh', '.qoder', '.opencode']) {
      assert.equal(fs.existsSync(path.join(root, nonActive)), false, `${nonActive} must remain untouched`);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('(c) gen-adapter-roles --apply --active-only handles opencode & codex (in ADAPTER_SPECS) and kimi (skipped cleanly)', () => {
  const { root, canon } = makeTempProject();
  try {
    const openRes = runGenRoles(
      ['--apply', '--active-only', '--root', root, '--canon', canon],
      { FORMA_ENGINE: 'opencode' }
    );
    assert.equal(openRes.status, 0, openRes.stdout + openRes.stderr);
    assert.equal(fs.existsSync(path.join(root, '.opencode', 'agents', 'intent.md')), true);
    for (const nonActive of ['.agents', '.claude', '.zcode', '.dsh', '.qoder', '.codex']) {
      assert.equal(fs.existsSync(path.join(root, nonActive)), false, `${nonActive} must remain untouched`);
    }

    for (const skipEngine of ['kimi']) {
      const skipRoot = fs.mkdtempSync(path.join(tmpBaseDir(), `lazy-skip-${skipEngine}-`));
      try {
        fs.writeFileSync(path.join(skipRoot, 'AGENTS.md'), '# Test Root\n', 'utf8');
        const res = runGenRoles(
          ['--apply', '--active-only', '--root', skipRoot, '--canon', canon],
          { FORMA_ENGINE: skipEngine }
        );
        assert.equal(res.status, 0, res.stdout + res.stderr);
        assert.match(res.stdout, new RegExp(`gen-adapter-roles: active-only: engine "${skipEngine}" uses no generated role zone \\(skipped\\)`));
        assert.deepEqual(fs.readdirSync(skipRoot), ['AGENTS.md']);
      } finally {
        fs.rmSync(skipRoot, { recursive: true, force: true });
      }
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('(d) gen-adapter-roles --apply --adapter all --target project populates all 7 adapter zones', () => {
  const { root, canon } = makeTempProject();
  try {
    const res = runGenRoles(['--apply', '--adapter', 'all', '--target', 'project', '--root', root, '--canon', canon]);
    assert.equal(res.status, 0, res.stdout + res.stderr);

    const expectedFiles = [
      path.join(root, '.claude', 'agents', 'intent.md'),
      path.join(root, '.agents', 'plugins', 'forma', 'agents', 'intent.md'),
      path.join(root, '.zcode', 'agents', 'intent.md'),
      path.join(root, '.dsh', 'agents', 'intent.md'),
      path.join(root, '.qoder', 'engine', 'agents', 'intent.md'),
      path.join(root, '.opencode', 'agents', 'intent.md'),
      path.join(root, '.codex', 'roles', 'intent.md'),
    ];
    for (const f of expectedFiles) {
      assert.equal(fs.existsSync(f), true, `expected full release mirror: ${f}`);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('(e) sync-engines --help and --apply --active-only honor active engine without dirtying non-active gemini zone', () => {
  const base = fs.mkdtempSync(path.join(tmpBaseDir(), 'lazy-sync-engines-'));
  const proj = path.join(base, 'project');
  const home = path.join(base, 'home');
  fs.mkdirSync(home, { recursive: true });
  const env = { ...process.env, HOME: home, USERPROFILE: home, HOMEDRIVE: '', HOMEPATH: '' };
  try {
    const init = spawnSync(process.execPath, [
      FORMA_BIN, 'init', '--dir', proj, '--engines', 'claude,gemini', '--template', 'none', '--board', 'skip', '--yes',
    ], { encoding: 'utf8', env });
    assert.equal(init.status, 0, init.stdout + init.stderr);

    const installedSyncEngines = path.join(proj, '.claude', 'scripts', 'sync-engines.cjs');
    const helpRes = spawnSync(process.execPath, [installedSyncEngines, '--help'], {
      cwd: proj,
      encoding: 'utf8',
      env,
    });
    assert.equal(helpRes.status, 0, helpRes.stdout + helpRes.stderr);
    assert.match(helpRes.stdout, /--active-only/);

    const geminiIntent = path.join(proj, '.agents', 'plugins', 'forma', 'agents', 'intent.md');
    const sentinel = fs.readFileSync(geminiIntent, 'utf8') + '\n<!-- sentinel-drift -->\n';
    fs.writeFileSync(geminiIntent, sentinel, 'utf8');

    const skipRes = spawnSync(process.execPath, [
      installedSyncEngines, '--apply', '--active-only',
    ], { cwd: proj, encoding: 'utf8', env: { ...env, FORMA_ENGINE: 'claude' } });
    assert.equal(skipRes.status, 0, skipRes.stdout + skipRes.stderr);
    assert.match(skipRes.stdout, /sync-engines: active-only: active engine is "claude"/);
    assert.equal(fs.readFileSync(geminiIntent, 'utf8'), sentinel, 'gemini zone must stay untouched when active engine is claude');

    const applyRes = spawnSync(process.execPath, [
      installedSyncEngines, '--apply', '--active-only',
    ], { cwd: proj, encoding: 'utf8', env: { ...env, FORMA_ENGINE: 'gemini' } });
    assert.equal(applyRes.status, 0, applyRes.stdout + applyRes.stderr);
    assert.notEqual(fs.readFileSync(geminiIntent, 'utf8'), sentinel, 'gemini zone must resync when active engine is gemini');
  } finally {
    fs.rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});

test('(f) 1:1 SHA-256 parity between live scripts and .forma/protocol/ canonical mirrors', (t) => {
  if (!HAS_LIVE) {
    t.skip('Installed workspace mirrors not present in standalone protocol checkout');
    return;
  }
  assert.equal(sha256(GEN_ROLES_LIVE), sha256(GEN_ROLES_PROTO), 'gen-adapter-roles.cjs must match protocol mirror');
  assert.equal(sha256(SYNC_ENGINES_LIVE), sha256(SYNC_ENGINES_PROTO), 'sync-engines.cjs must match protocol mirror');
});
