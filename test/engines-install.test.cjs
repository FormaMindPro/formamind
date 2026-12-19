// Gemini (beta) is installed by the installer; Codex and Qoder sleep (core/engines.json) - not installed, an explicit request is rejected.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const FORMA = path.resolve(__dirname, '..', 'bin', 'forma.cjs');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-engines-'));
const init = (engines) => spawnSync(process.execPath, [FORMA, 'init', '--dir', dir, '--engines', engines, '--board', 'skip', '--yes'], { encoding: 'utf8' });

test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

test('claude,gemini: the Gemini adapter installed, Codex not installed, the sync intact', () => {
  const r = init('claude,gemini');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  for (const f of [
    '.forma/engines.json',
    '.agents/rules/gemini-8.md', '.agents/forma-adapter.cjs', '.agents/verify-profile.cjs',
    '.agents/plugins/forma/plugin.json', '.agents/plugins/forma/agents/kit.md', '.agents/plugins/forma/mcp_config.json',
  ]) assert.ok(fs.existsSync(path.join(dir, f)), f);
  assert.ok(!fs.existsSync(path.join(dir, '.agents', 'plugins', 'forma-dashboard')), 'forma-dashboard stays single global instance, never duplicated per project');
  assert.ok(!fs.existsSync(path.join(dir, '.codex')), 'Codex sleeps - .codex/ is not installed');
  assert.match(r.stdout, /Gemini \(Antigravity\)/);
  assert.doesNotMatch(r.stdout, /Codex/);
  assert.doesNotMatch(r.stdout, /not verified/);
  assert.match(r.stdout, /install is intact/);
  const m = JSON.parse(fs.readFileSync(path.join(dir, '.forma', 'install-manifest.json'), 'utf8'));
  const gemini = (m.engines || []).find((e) => e.id === 'gemini');
  assert.ok(gemini && gemini.profile === '.agents/verify-profile.cjs', 'manifest declares gemini profile');
});

test('a second run does not overwrite the project mcp_config.json', () => {
  const mcp = path.join(dir, '.agents', 'plugins', 'forma', 'mcp_config.json');
  fs.writeFileSync(mcp, '{"mcpServers":{"site":{}}}');
  const r = init('claude,gemini');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(fs.readFileSync(mcp, 'utf8'), /"site"/);
});

test('antigravity-plugin installs clean global UI plugin into --dir and preserves existing config.json', () => {
  const rootDash = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-agy-'));
  const pluginsDir = path.join(rootDash, 'plugins');
  const dashDir = path.join(pluginsDir, 'forma-dashboard');
  try {
    fs.mkdirSync(dashDir, { recursive: true });
    fs.writeFileSync(path.join(dashDir, 'config.json'), '{"workspace":"keep-me"}');
    const r = spawnSync(process.execPath, [FORMA, 'antigravity-plugin', '--dir', dashDir], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.ok(fs.existsSync(path.join(dashDir, 'server.mjs')), 'server.mjs installed');
    assert.ok(fs.existsSync(path.join(dashDir, 'app.html')), 'app.html installed');
    const mcp = JSON.parse(fs.readFileSync(path.join(dashDir, 'mcp_config.json'), 'utf8'));
    assert.equal(mcp.mcpServers.FormaMind.args[0], path.join(dashDir, 'server.mjs').replace(/\\/g, '/'));
    assert.equal(JSON.parse(fs.readFileSync(path.join(dashDir, 'config.json'), 'utf8')).workspace, 'keep-me');
    const cfg = JSON.parse(fs.readFileSync(path.join(rootDash, 'config.json'), 'utf8'));
    assert.equal(cfg.plugins['forma-dashboard'].enabled, true);
  } finally {
    fs.rmSync(rootDash, { recursive: true, force: true });
  }
});

test('init --engines gemini auto-installs global UI plugin into HOME/.gemini/config/plugins when FORMA_GLOBAL_PLUGIN=1', () => {
  const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-home-'));
  const projDir = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-proj-'));
  try {
    const r = spawnSync(process.execPath, [FORMA, 'init', '--dir', projDir, '--engines', 'gemini', '--board', 'skip', '--yes'], {
      encoding: 'utf8',
      env: { ...process.env, HOME: fakeHome, USERPROFILE: fakeHome, FORMA_GLOBAL_PLUGIN: '1' },
    });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const gDash = path.join(fakeHome, '.gemini', 'config', 'plugins', 'forma-dashboard');
    assert.ok(fs.existsSync(path.join(gDash, 'server.mjs')), 'global server.mjs auto-installed during init');
    assert.ok(!fs.existsSync(path.join(projDir, '.agents', 'plugins', 'forma-dashboard')), 'project dir stays clean of duplicate UI plugin');
    assert.ok(!fs.existsSync(path.join(projDir, '.zcode', 'plugins', 'forma-dashboard')), 'gemini-only must not install zcode plugin');
  } finally {
    fs.rmSync(fakeHome, { recursive: true, force: true });
    fs.rmSync(projDir, { recursive: true, force: true });
  }
});

test('per-engine plugin matrix: zcode-only, gemini+zcode, and zcode update preserves runtime config.json', () => {
  const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-home-matrix-'));
  const zOnlyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-zonly-'));
  const bothDir = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-both-'));
  try {
    // 1) --engines zcode installs ZCode plugin cleanly, must NOT install global Gemini/Antigravity plugin when absent
    const rz = spawnSync(process.execPath, [FORMA, 'init', '--dir', zOnlyDir, '--engines', 'zcode', '--board', 'skip', '--yes'], {
      encoding: 'utf8',
      env: { ...process.env, HOME: fakeHome, USERPROFILE: fakeHome, FORMA_GLOBAL_PLUGIN: '1' },
    });
    assert.equal(rz.status, 0, rz.stdout + rz.stderr);
    const zDash = path.join(zOnlyDir, '.zcode', 'plugins', 'forma-dashboard');
    const gDash = path.join(fakeHome, '.gemini', 'config', 'plugins', 'forma-dashboard');
    assert.ok(fs.existsSync(path.join(zDash, 'server.mjs')), 'zcode plugin installed on --engines zcode');
    assert.ok(fs.existsSync(path.join(zDash, 'app.html')), 'zcode app.html installed on --engines zcode');
    assert.ok(!fs.existsSync(gDash), 'antigravity plugin must NOT be installed on zcode-only install');

    // Runtime config.json inside .zcode/plugins/forma-dashboard must survive an update (not archived by clean-engine-files)
    const runtimeCfg = path.join(zDash, 'config.json');
    fs.writeFileSync(runtimeCfg, JSON.stringify({ workspace: zOnlyDir.replace(/\\/g, '/') }));
    const rz2 = spawnSync(process.execPath, [FORMA, 'init', '--dir', zOnlyDir, '--engines', 'zcode', '--board', 'skip', '--yes'], {
      encoding: 'utf8',
      env: { ...process.env, HOME: fakeHome, USERPROFILE: fakeHome, FORMA_GLOBAL_PLUGIN: '1' },
    });
    assert.equal(rz2.status, 0, rz2.stdout + rz2.stderr);
    assert.ok(fs.existsSync(runtimeCfg), 'runtime zcode plugin config.json survived update');
    assert.equal(JSON.parse(fs.readFileSync(runtimeCfg, 'utf8')).workspace, zOnlyDir.replace(/\\/g, '/'));

    // 2) --engines gemini,zcode installs BOTH plugins when both engines are selected
    const rb = spawnSync(process.execPath, [FORMA, 'init', '--dir', bothDir, '--engines', 'gemini,zcode', '--board', 'skip', '--yes'], {
      encoding: 'utf8',
      env: { ...process.env, HOME: fakeHome, USERPROFILE: fakeHome, FORMA_GLOBAL_PLUGIN: '1' },
    });
    assert.equal(rb.status, 0, rb.stdout + rb.stderr);
    assert.ok(fs.existsSync(path.join(bothDir, '.zcode', 'plugins', 'forma-dashboard', 'server.mjs')), 'zcode plugin installed on gemini,zcode');
    assert.ok(fs.existsSync(path.join(gDash, 'server.mjs')), 'antigravity plugin installed on gemini,zcode');
  } finally {
    fs.rmSync(fakeHome, { recursive: true, force: true });
    fs.rmSync(zOnlyDir, { recursive: true, force: true });
    fs.rmSync(bothDir, { recursive: true, force: true });
  }
});

test('plugin downgrade guard: protects newer version, newer formaProtocolVersion, and devLock on both Antigravity and ZCode plugins', () => {
  const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-dg-home-'));
  const zDir = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-dg-zcode-'));
  const gDash = path.join(fakeHome, '.gemini', 'config', 'plugins', 'forma-dashboard');
  try {
    // Antigravity: newer plugin version (9.9.0) must not be downgraded
    fs.mkdirSync(gDash, { recursive: true });
    fs.writeFileSync(path.join(gDash, 'plugin.json'), JSON.stringify({ name: 'forma-dashboard', version: '9.9.0', formaProtocolVersion: '0.0.1' }));
    fs.writeFileSync(path.join(gDash, 'server.mjs'), '// newer antigravity server\n');
    const agyKeepVer = spawnSync(process.execPath, [FORMA, 'antigravity-plugin', '--dir', gDash], { encoding: 'utf8' });
    assert.equal(agyKeepVer.status, 0, agyKeepVer.stdout + agyKeepVer.stderr);
    assert.match(agyKeepVer.stdout, /kept/);
    assert.equal(fs.readFileSync(path.join(gDash, 'server.mjs'), 'utf8'), '// newer antigravity server\n');

    // Antigravity: newer formaProtocolVersion (9.9.9) or devLock=true must not be downgraded
    fs.writeFileSync(path.join(gDash, 'plugin.json'), JSON.stringify({ name: 'forma-dashboard', version: '0.0.1', formaProtocolVersion: '9.9.9' }));
    const agyKeepProto = spawnSync(process.execPath, [FORMA, 'antigravity-plugin', '--dir', gDash], { encoding: 'utf8' });
    assert.equal(agyKeepProto.status, 0, agyKeepProto.stdout + agyKeepProto.stderr);
    assert.match(agyKeepProto.stdout, /kept/);
    assert.equal(fs.readFileSync(path.join(gDash, 'server.mjs'), 'utf8'), '// newer antigravity server\n');

    fs.writeFileSync(path.join(gDash, 'plugin.json'), JSON.stringify({ name: 'forma-dashboard', version: '0.0.1', devLock: true }));
    const agyKeepLock = spawnSync(process.execPath, [FORMA, 'antigravity-plugin', '--dir', gDash], { encoding: 'utf8' });
    assert.equal(agyKeepLock.status, 0);
    assert.match(agyKeepLock.stdout, /devLock=true/);
    assert.equal(fs.readFileSync(path.join(gDash, 'server.mjs'), 'utf8'), '// newer antigravity server\n');

    // Antigravity: FORMA_ALLOW_PLUGIN_DOWNGRADE=1 allows intentional overwrite
    const agyForce = spawnSync(process.execPath, [FORMA, 'antigravity-plugin', '--dir', gDash], {
      encoding: 'utf8',
      env: { ...process.env, FORMA_ALLOW_PLUGIN_DOWNGRADE: '1' },
    });
    assert.equal(agyForce.status, 0);
    assert.notEqual(fs.readFileSync(path.join(gDash, 'server.mjs'), 'utf8'), '// newer antigravity server\n');

    // ZCode: install initial, then bump version / devLock and confirm update does not downgrade .zcode/plugins/forma-dashboard
    const rzInit = spawnSync(process.execPath, [FORMA, 'init', '--dir', zDir, '--engines', 'zcode', '--board', 'skip', '--yes'], {
      encoding: 'utf8',
      env: { ...process.env, HOME: fakeHome, USERPROFILE: fakeHome, FORMA_NO_GLOBAL_PLUGIN: '1' },
    });
    assert.equal(rzInit.status, 0, rzInit.stdout + rzInit.stderr);
    const zDash = path.join(zDir, '.zcode', 'plugins', 'forma-dashboard');
    const zPkg = path.join(zDash, '.zcode-plugin', 'plugin.json');
    const zSrv = path.join(zDash, 'server.mjs');
    fs.writeFileSync(zSrv, '// newer zcode server\n');
    fs.writeFileSync(zPkg, JSON.stringify({ name: 'forma-dashboard', version: '9.9.0', formaProtocolVersion: '0.0.1' }));
    const rzKeepVer = spawnSync(process.execPath, [FORMA, 'init', '--dir', zDir, '--engines', 'zcode', '--board', 'skip', '--yes'], {
      encoding: 'utf8',
      env: { ...process.env, HOME: fakeHome, USERPROFILE: fakeHome, FORMA_NO_GLOBAL_PLUGIN: '1' },
    });
    assert.equal(rzKeepVer.status, 0, rzKeepVer.stdout + rzKeepVer.stderr);
    assert.match(rzKeepVer.stdout, /forma-dashboard kept/);
    assert.equal(fs.readFileSync(zSrv, 'utf8'), '// newer zcode server\n');

    // ZCode: devLock=true also protects against overwrite; FORMA_ALLOW_PLUGIN_DOWNGRADE=1 forces refresh
    fs.writeFileSync(zPkg, JSON.stringify({ name: 'forma-dashboard', version: '0.0.1', devLock: true }));
    const rzKeepLock = spawnSync(process.execPath, [FORMA, 'init', '--dir', zDir, '--engines', 'zcode', '--board', 'skip', '--yes'], {
      encoding: 'utf8',
      env: { ...process.env, HOME: fakeHome, USERPROFILE: fakeHome, FORMA_NO_GLOBAL_PLUGIN: '1' },
    });
    assert.equal(rzKeepLock.status, 0, rzKeepLock.stdout + rzKeepLock.stderr);
    assert.match(rzKeepLock.stdout, /devLock=true/);
    assert.equal(fs.readFileSync(zSrv, 'utf8'), '// newer zcode server\n');

    const rzForce = spawnSync(process.execPath, [FORMA, 'init', '--dir', zDir, '--engines', 'zcode', '--board', 'skip', '--yes'], {
      encoding: 'utf8',
      env: { ...process.env, HOME: fakeHome, USERPROFILE: fakeHome, FORMA_NO_GLOBAL_PLUGIN: '1', FORMA_ALLOW_PLUGIN_DOWNGRADE: '1' },
    });
    assert.equal(rzForce.status, 0, rzForce.stdout + rzForce.stderr);
    assert.notEqual(fs.readFileSync(zSrv, 'utf8'), '// newer zcode server\n');
  } finally {
    fs.rmSync(fakeHome, { recursive: true, force: true });
    fs.rmSync(zDir, { recursive: true, force: true });
  }
});

test('init --engines claude skips global UI plugin when absent, but refreshes it when already present', () => {
  const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-home-claude-'));
  const projDir1 = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-proj-c1-'));
  const projDir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-proj-c2-'));
  try {
    const r1 = spawnSync(process.execPath, [FORMA, 'init', '--dir', projDir1, '--engines', 'claude', '--board', 'skip', '--yes'], {
      encoding: 'utf8',
      env: { ...process.env, HOME: fakeHome, USERPROFILE: fakeHome, FORMA_GLOBAL_PLUGIN: '1' },
    });
    assert.equal(r1.status, 0, r1.stdout + r1.stderr);
    const gDash = path.join(fakeHome, '.gemini', 'config', 'plugins', 'forma-dashboard');
    assert.ok(!fs.existsSync(gDash), 'global UI plugin must not be installed when gemini is omitted and plugin is absent');

    fs.mkdirSync(gDash, { recursive: true });
    fs.writeFileSync(path.join(gDash, 'plugin.json'), JSON.stringify({ id: 'forma-dashboard', formaProtocolVersion: '0.0.1' }));
    fs.writeFileSync(path.join(gDash, 'config.json'), '{"workspace":"keep-me"}');
    const r2 = spawnSync(process.execPath, [FORMA, 'init', '--dir', projDir2, '--engines', 'claude', '--board', 'skip', '--yes'], {
      encoding: 'utf8',
      env: { ...process.env, HOME: fakeHome, USERPROFILE: fakeHome, FORMA_GLOBAL_PLUGIN: '1' },
    });
    assert.equal(r2.status, 0, r2.stdout + r2.stderr);
    assert.ok(fs.existsSync(path.join(gDash, 'server.mjs')), 'existing global UI plugin refreshed even on --engines claude');
    assert.equal(JSON.parse(fs.readFileSync(path.join(gDash, 'config.json'), 'utf8')).workspace, 'keep-me');
    assert.ok(!fs.existsSync(path.join(projDir2, '.agents')), 'project dir does not get .agents when gemini was not requested');
    assert.ok(!fs.existsSync(path.join(projDir1, '.zcode')), 'project dir does not get .zcode/plugins when zcode was not requested');
    assert.ok(!fs.existsSync(path.join(projDir2, '.zcode')), 'project dir does not get .zcode/plugins on claude-only install');
  } finally {
    fs.rmSync(fakeHome, { recursive: true, force: true });
    fs.rmSync(projDir1, { recursive: true, force: true });
    fs.rmSync(projDir2, { recursive: true, force: true });
  }
});

test('--engines codex: a dormant engine is rejected with code 2, nothing is installed', () => {
  const d2 = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-engines2-'));
  try {
    const r = spawnSync(process.execPath, [FORMA, 'init', '--dir', d2, '--engines', 'codex', '--board', 'skip', '--yes'], { encoding: 'utf8' });
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.match(r.stderr, /dormant/);
    assert.ok(!fs.existsSync(path.join(d2, '.codex')));
  } finally { fs.rmSync(d2, { recursive: true, force: true }); }
});

test('--engines <unknown>: an unknown engine is rejected with code 2, nothing is installed', () => {
  const d2 = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-engines3-'));
  try {
    const r = spawnSync(process.execPath, [FORMA, 'init', '--dir', d2, '--engines', 'no-such-engine', '--board', 'skip', '--yes'], { encoding: 'utf8' });
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.match(r.stderr, /Unknown engine: no-such-engine/);
    assert.ok(!fs.existsSync(path.join(d2, '.no-such-engine')));
  } finally { fs.rmSync(d2, { recursive: true, force: true }); }
});

test('the --engines help does not offer the dormant engines as a choice', () => {
  const r = spawnSync(process.execPath, [FORMA, 'init', '--help'], { encoding: 'utf8' });
  const line = r.stdout.split(String.fromCharCode(10)).find((l) => l.includes('--engines'));
  assert.match(line, /codex and qoder are dormant/);
  assert.ok(!line.includes('claude[,qoder'));
  assert.ok(!line.includes('claude[,gemini,zcode,qoder]'));
});

test('the default install: the dormant rows carry exactly codex and qoder', () => {
  const d3 = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-engines4-'));
  try {
    const r = spawnSync(process.execPath, [FORMA, 'init', '--dir', d3, '--board', 'skip', '--yes'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const reg = JSON.parse(fs.readFileSync(path.join(d3, '.forma', 'engines.json'), 'utf8'));
    assert.deepEqual(reg.engines.filter((row) => row && row.dormant === true).map((row) => row.id), ['qoder', 'codex']);
  } finally { fs.rmSync(d3, { recursive: true, force: true }); }
});

test('claude,zcode: the ZCode adapter installed, .state not shipped, the core canon in place, the adapter intact on a fresh machine', () => {
  const r = init('claude,zcode');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  for (const f of [
    '.zcode/rules/zcode-8.md', '.zcode/forma-adapter.cjs', '.zcode/scripts/gen-roles.cjs',
    '.zcode/tests/test-zcode-adapter.cjs', '.zcode/agents/intent.md',
    '.zcode/plugins/marketplace.json',
    '.zcode/plugins/forma-dashboard/.zcode-plugin/plugin.json',
    '.zcode/plugins/forma-dashboard/server.mjs',
    '.zcode/plugins/forma-dashboard/app.html',
  ]) assert.ok(fs.existsSync(path.join(dir, f)), f);
  // The probe of the zone's capabilities is written at install; any other machine state would be someone else's.
  assert.deepEqual(fs.existsSync(path.join(dir, '.zcode', '.state')) ? fs.readdirSync(path.join(dir, '.zcode', '.state')) : [],
    ['capabilities.json'], 'the .state/ carries only the capability probe - no machine state is shipped into someone else\'s project');
  assert.match(r.stdout, /ZCode: .*— installed/);
  assert.ok(!fs.existsSync(path.join(dir, '.agents', 'skills')), 'the .agents/skills mirror is Codex\'s consumer path - zcode/gemini read the core canon .forma/skills');
  assert.match(r.stdout, /gen-roles: role mirror rebuilt/);
  // The zcode verify profile is declared and shipped: the note is gone, the mirror parity is checked at every install.
  assert.doesNotMatch(r.stdout, /not verified/);
  assert.ok(fs.existsSync(path.join(dir, '.zcode', 'verify-profile.cjs')), '.zcode/verify-profile.cjs installed');
  const m7 = JSON.parse(fs.readFileSync(path.join(dir, '.forma', 'install-manifest.json'), 'utf8'));
  const zrow = (m7.engines || []).find((e) => e.id === 'zcode');
  assert.ok(zrow && zrow.profile === '.zcode/verify-profile.cjs', 'manifest declares zcode profile');
  assert.equal(zrow.expect && zrow.expect.mirrorFrom, '.claude/agents', 'manifest records the mirror reference');
  // The v0.0.5 red regression: the adapter conformance entirely on a fresh install. ZCODE_HOME
  // is swapped to an empty rollout - the check does not depend on whether ZCode sits on this machine.
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'zcode-home-'));
  fs.mkdirSync(path.join(home, 'cli', 'rollout'), { recursive: true });
  try {
    const t = spawnSync(process.execPath, [path.join(dir, '.zcode', 'tests', 'test-zcode-adapter.cjs')],
      { encoding: 'utf8', cwd: dir, env: { ...process.env, ZCODE_HOME: home } });
    assert.equal(t.status, 0, t.stdout + t.stderr);
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
});

test('--engines zcode: claude is installed by the core automatically, the skills in place', () => {
  const d4 = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-engines5-'));
  try {
    const r = spawnSync(process.execPath, [FORMA, 'init', '--dir', d4, '--engines', 'zcode', '--board', 'skip', '--yes'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.ok(fs.existsSync(path.join(d4, '.zcode', 'forma-adapter.cjs')), '.zcode/ was not installed');
    assert.ok(fs.existsSync(path.join(d4, '.zcode', 'plugins', 'forma-dashboard', 'server.mjs')), '.zcode/plugins/forma-dashboard was not installed');
    assert.ok(fs.existsSync(path.join(d4, '.claude', 'rules')), 'claude was not installed by the core');
    assert.ok(fs.existsSync(path.join(d4, '.forma', 'skills')), 'the core canon was not installed');
    assert.ok(!fs.existsSync(path.join(d4, '.agents', 'skills')), 'the mirror is Codex\'s consumer path - zcode reads the core canon');
    assert.deepEqual(fs.existsSync(path.join(d4, '.zcode', '.state')) ? fs.readdirSync(path.join(d4, '.zcode', '.state')) : [],
      ['capabilities.json'], 'the .state/ carries only the capability probe - no machine state is shipped');
  } finally { fs.rmSync(d4, { recursive: true, force: true }); }
});

// The menu itself (piped stdin stands in for a TTY): Claude Code is shown as the frozen
// default and stays installed even when the human's numbers name only other engines.
test('the menu: Claude Code is the frozen default, another number only adds to it', () => {
  const d7 = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-menu-'));
  try {
    // "3" adds ZCode; the installer asks nothing else (the compact question moved to project-setup)
    const r = spawnSync(process.execPath, [FORMA, 'init', '--dir', d7, '--template', 'none', '--board', 'skip', '--lang', 'en'],
      { encoding: 'utf8', input: '3\n' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /selected by default/);
    assert.match(r.stdout, /✓ default — the core, always installed/);
    assert.ok(fs.existsSync(path.join(d7, '.claude', 'rules')), 'the frozen default (claude) is not installed');
    assert.ok(fs.existsSync(path.join(d7, '.zcode', 'forma-adapter.cjs')), 'the picked engine (zcode) is not installed');
  } finally { fs.rmSync(d7, { recursive: true, force: true }); }
});

// The template ships whole (v0.0.10): the template's own SKILL.md and its mcp.json lie down into
// .claude/skills/<name>/ (mcp.json connects nothing by itself), the template's Run roles into
// .claude/agents/run/ with the names recorded in .claude/project-layer.txt.
const TEMPLATE = 'forma-wordpress-novamira';

test('the template ships whole: SKILL.md, mcp.json, and the run roles via forma-template@1', () => {
  const d5 = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-template-'));
  try {
    const r = spawnSync(process.execPath, [FORMA, 'init', '--dir', d5, '--engines', 'claude', '--template', TEMPLATE, '--board', 'skip', '--yes'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const skill = path.join(d5, '.claude', 'skills', TEMPLATE);
    assert.ok(fs.existsSync(path.join(skill, 'SKILL.md')), 'the template SKILL.md in .claude/skills/<name>/');
    assert.ok(fs.existsSync(path.join(skill, 'mcp.json')), 'the template mcp.json next to the skill');
    assert.ok(fs.existsSync(path.join(d5, 'project', 'config', 'template-mcp.json')), 'template-mcp.json in project/config/');
    const shipped = fs.readdirSync(path.resolve(__dirname, '..', 'templates', TEMPLATE, 'extensions', 'claude', 'agents', 'run')).filter((f) => /\.md$/.test(f));
    assert.ok(shipped.length >= 8, 'the template carries its run roles in the source (got ' + shipped.length + ')');
    for (const f of shipped) {
      assert.ok(fs.existsSync(path.join(d5, 'project', 'extensions', 'template', 'claude', 'agents', 'run', f)), f + ' installed into project/extensions/template/');
      assert.ok(fs.existsSync(path.join(d5, '.claude', 'agents', 'run', f)), f + ' synced into .claude/agents/run/');
    }
    assert.match(r.stdout, /run roles written: /);
  } finally { fs.rmSync(d5, { recursive: true, force: true }); }
});

test('the template run roles: an existing profile is kept and named in the report', () => {
  const d6 = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-template2-'));
  try {
    const first = spawnSync(process.execPath, [FORMA, 'init', '--dir', d6, '--engines', 'claude', '--template', TEMPLATE, '--board', 'skip', '--yes'], { encoding: 'utf8' });
    assert.equal(first.status, 0, first.stdout + first.stderr);
    const roleSrc = path.join(d6, 'project', 'extensions', 'template', 'claude', 'agents', 'run', 'run-site-upload.md');
    const role = path.join(d6, '.claude', 'agents', 'run', 'run-site-upload.md');
    assert.ok(fs.existsSync(roleSrc), 'the role file in project/extensions/template/ from the first install');
    assert.ok(fs.existsSync(role), 'the synced role file from the first install');
    fs.writeFileSync(roleSrc, '# the project edited this profile\n');
    const second = spawnSync(process.execPath, [FORMA, 'init', '--dir', d6, '--engines', 'claude', '--template', TEMPLATE, '--board', 'skip', '--yes'], { encoding: 'utf8' });
    assert.equal(second.status, 0, second.stdout + second.stderr);
    assert.equal(fs.readFileSync(roleSrc, 'utf8'), '# the project edited this profile\n', 'an existing profile in project/extensions/template/ is not overwritten');
    assert.match(second.stdout, /run roles kept \(an existing profile is not overwritten\): .*run-site-upload\.md/);
  } finally { fs.rmSync(d6, { recursive: true, force: true }); }
});

// The regression: engines (with the zcode mirror rebuild) ran before the template, so the run roles the
// template wrote landed in .claude/agents/run/ after the mirror was built — a first install with zcode
// ended "install is broken" (the mirror had 24 roles against 31 in .claude/agents/run).
test('zcode + template: the roles the template wrote land in the mirror too — the install stays intact', () => {
  const d8 = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-templ-roles-'));
  try {
    const r = spawnSync(process.execPath, [FORMA, 'init', '--dir', d8, '--engines', 'claude,zcode', '--template', TEMPLATE, '--board', 'skip', '--lang', 'en', '--yes'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /install is intact/);
    assert.match(r.stdout, /run roles written: /);
    assert.doesNotMatch(r.stdout, /not verified/);
    // the adapter conformance with the mirror, as the installed project runs it
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'zcode-home-'));
    fs.mkdirSync(path.join(home, 'cli', 'rollout'), { recursive: true });
    try {
      const t = spawnSync(process.execPath, [path.join(d8, '.zcode', 'tests', 'test-zcode-adapter.cjs')],
        { encoding: 'utf8', cwd: d8, env: { ...process.env, ZCODE_HOME: home } });
      assert.equal(t.status, 0, t.stdout + t.stderr);
    } finally { fs.rmSync(home, { recursive: true, force: true }); }
  } finally { fs.rmSync(d8, { recursive: true, force: true }); }
});

// The profile's value over the hashes: a role the reference gains after the install (the template or the
// human adds one) moves no hash - only a regeneration sees the mirror lag. The zcode row names it with the
// address and the fix; the red verdict itself belongs to the main layer - with claude always installed,
// the core's parity checks (check-ready, sync-engines) catch the same drift and turn the install red.
test('zcode profile: a role new to the reference is named with its address and the fix, the red verdict stays the main layer\'s', () => {
  const d9 = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-zdrift-'));
  try {
    const r = spawnSync(process.execPath, [FORMA, 'init', '--dir', d9, '--engines', 'claude,zcode', '--board', 'skip', '--lang', 'en', '--yes'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    fs.writeFileSync(path.join(d9, '.claude', 'agents', 'zz-drift-probe.md'), '# drift probe\n');
    const v = spawnSync(process.execPath, [path.join(d9, '.forma', 'verify', 'verify-install.cjs')], { cwd: d9, encoding: 'utf8' });
    assert.equal(v.status, 1, 'the drift turns the install red on the main layer: ' + v.stdout);
    assert.match(v.stdout, /! warning: .*zcode\/agents/);
    assert.match(v.stdout, /gen-roles --check/);
    assert.match(v.stdout, /zz-drift-probe/);
  } finally { fs.rmSync(d9, { recursive: true, force: true }); }
});

// The DeepSeek Harness zone: the adapter and its scripts/tests/rules, the standalone role catalog
// shipped by the release (refreshed from .claude/agents while that reference is installed), the host
// bundle copied into .dsh/plugins/forma-dashboard, and the one manual step named in the report - the bundle is
// installed into the DSH profile by the human, the installer never touches it.
test('claude,dsh: the DeepSeek Harness adapter installed, the host bundle shipped, the plugin step printed', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-engines-dsh-'));
  try {
    const r = spawnSync(process.execPath, [FORMA, 'init', '--dir', d, '--engines', 'claude,dsh', '--board', 'skip', '--lang', 'en', '--yes'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    for (const rel of ['.dsh/forma-adapter.cjs', '.dsh/rules/dsh-8.md', '.dsh/scripts/gen-roles.cjs',
      '.dsh/scripts/spend.cjs', '.dsh/tests/test-dsh-adapter.cjs', '.dsh/verify-profile.cjs',
      '.dsh/skills/.gitkeep', '.dsh/skills/human-register/SKILL.md', '.dsh/plugins/forma-dashboard/package.json', '.dsh/plugins/forma-dashboard/index.js',
      '.dsh/plugins/forma-dashboard/client.js', '.dsh/plugins/forma-dashboard/server.mjs', '.dsh/plugins/forma-dashboard/cordis.patch.yml',
      '.dsh/agents/intent.md']) {
      assert.ok(fs.existsSync(path.join(d, ...rel.split('/'))), rel + ' installed');
    }
    assert.match(r.stdout, /DeepSeek Harness: .*installed/);
    assert.match(r.stdout, /plugin_manager install_bundle/);
    const m = JSON.parse(fs.readFileSync(path.join(d, '.forma', 'install-manifest.json'), 'utf8'));
    const row = (m.engines || []).find((e) => e.id === 'dsh');
    assert.ok(row && row.profile === '.dsh/verify-profile.cjs', 'manifest declares the dsh profile');
    assert.ok(row.expect && row.expect.files.includes('.dsh/agents/intent.md'), 'manifest records the shipped role catalog');
    assert.equal(row.expect.mirrorFrom, undefined, 'the standalone catalog needs no mirror reference');
    const v = spawnSync(process.execPath, [path.join(d, '.dsh', 'verify-profile.cjs'), '--check'], { cwd: d, encoding: 'utf8' });
    assert.equal(v.status, 0, v.stdout + v.stderr);
    // The zone is autonomous: without the .claude/agents reference the catalog still checks green.
    fs.rmSync(path.join(d, '.claude', 'agents'), { recursive: true, force: true });
    const g = spawnSync(process.execPath, [path.join(d, '.dsh', 'scripts', 'gen-roles.cjs'), '--check'], { cwd: d, encoding: 'utf8' });
    assert.equal(g.status, 0, g.stdout + g.stderr);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
