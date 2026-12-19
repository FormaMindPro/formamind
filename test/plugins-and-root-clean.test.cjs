'use strict';
// Tests for D3 (forma plugin status|doctor|sync + appendDshMcpRow moved workspace)
// and D5 (nested .forma/**/.forma/ detection and cleanup in root-clean.cjs + installCore).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const BIN = path.join(__dirname, '..', 'bin', 'forma.cjs');
const { VERSION } = require('../scripts/installer/args.cjs');
const { appendDshMcpRow } = require('../scripts/installer/adapters.cjs');
const { getPluginStatus, syncPlugins, parseDshMcpBlock } = require('../scripts/installer/plugins.cjs');
const { createInstallState, installCore } = require('../scripts/installer/core.cjs');
const rootClean = require('../skills/forma/core/board/checks/root-clean.cjs');

function tmpBase() {
  const env = process.env.FORMA_TEST_TMP;
  if (env && fs.existsSync(env)) return env;
  return os.tmpdir();
}

function mkTmp(prefix) {
  return fs.mkdtempSync(path.join(tmpBase(), prefix));
}

test('appendDshMcpRow updates moved workspace FORMA_WORKSPACE_ROOT, cwd, and args', () => {
  const dir = mkTmp('dsh-mcp-');
  try {
    const patchFile = path.join(dir, 'cordis.patch.yml');
    const oldRoot = 'D:/Old/Workspace';
    const newRoot = path.join(dir, 'new-workspace');
    const dashDst = path.join(newRoot, '.dsh', 'plugins', 'forma-dashboard');
    fs.writeFileSync(patchFile, [
      '- insert:',
      '    - id: forma-mind',
      "      name: '@formamindpro/dsh-forma-mind'",
      '      config:',
      '        projectRoot: null',
      '    - id: forma-mind-mcp',
      "      name: '@deepseek-ai/dsh-mcp-client'",
      '      config:',
      '        serverName: formamind',
      '        transport: stdio',
      '        command: node',
      '        args:',
      `          - ${oldRoot}/.dsh/plugins/forma-dashboard/server.mjs`,
      '        env:',
      `          FORMA_WORKSPACE_ROOT: ${oldRoot}`,
      `        cwd: ${oldRoot}`,
      '        failOnStartupError: true',
      '',
    ].join('\n'), 'utf8');

    const res = appendDshMcpRow(patchFile, dashDst, newRoot);
    assert.equal(res.action, 'updated');
    assert.equal(res.changed, true);

    const expectedRoot = path.resolve(newRoot).split(path.sep).join('/');
    const expectedServer = path.join(dashDst, 'server.mjs').split(path.sep).join('/');
    const parsed = parseDshMcpBlock(fs.readFileSync(patchFile, 'utf8'));
    assert.equal(parsed.workspaceRoot, expectedRoot);
    assert.equal(parsed.cwd, expectedRoot);
    assert.equal(parsed.serverArg, expectedServer);

    // Second call with same workspace is a no-op.
    const res2 = appendDshMcpRow(patchFile, dashDst, newRoot);
    assert.equal(res2.action, 'unchanged');
    assert.equal(res2.changed, false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('plugin status, doctor, and sync check Antigravity, ZCode, and DSH cleanly', () => {
  const root = mkTmp('plugin-root-');
  const gemRoot = mkTmp('plugin-gem-');
  const agyDir = path.join(gemRoot, 'plugins', 'forma-dashboard');
  try {
    // Prepare Antigravity plugin with devLock=true and older version.
    fs.mkdirSync(agyDir, { recursive: true });
    fs.writeFileSync(path.join(agyDir, 'plugin.json'), JSON.stringify({
      name: 'forma-dashboard',
      version: '0.3.0-dev',
      formaProtocolVersion: '0.0.70',
      devLock: true,
    }, null, 2));
    fs.writeFileSync(path.join(agyDir, 'server.mjs'), '// stub\n');
    fs.writeFileSync(path.join(agyDir, 'mcp_config.json'), JSON.stringify({
      mcpServers: { FormaMind: { command: 'node', args: [path.join(agyDir, 'server.mjs').replace(/\\/g, '/')] } },
    }, null, 2));
    fs.writeFileSync(path.join(gemRoot, 'config.json'), JSON.stringify({
      plugins: { 'forma-dashboard': { enabled: true } },
    }, null, 2));

    // Prepare ZCode plugin with stale version and bad CLAUDE_PLUGIN_ROOT hook.
    const zDst = path.join(root, '.zcode', 'plugins', 'forma-dashboard');
    fs.mkdirSync(path.join(zDst, '.zcode-plugin'), { recursive: true });
    fs.mkdirSync(path.join(zDst, 'hooks'), { recursive: true });
    fs.writeFileSync(path.join(zDst, '.zcode-plugin', 'plugin.json'), JSON.stringify({
      name: 'forma-dashboard',
      version: '0.1.0',
      formaProtocolVersion: '0.0.70',
    }));
    fs.writeFileSync(path.join(zDst, 'hooks', 'hooks.json'), JSON.stringify({
      hooks: { SessionStart: [{ hooks: [{ type: 'command', command: 'node "${CLAUDE_PLUGIN_ROOT}/sync-hook.mjs"' }] }] },
    }));
    fs.writeFileSync(path.join(zDst, 'server.mjs'), '// stub\n');

    // Prepare DSH plugin with moved workspace path.
    const dDst = path.join(root, '.dsh', 'plugins', 'forma-dashboard');
    fs.mkdirSync(dDst, { recursive: true });
    fs.writeFileSync(path.join(dDst, 'package.json'), JSON.stringify({
      name: '@formamindpro/dsh-forma-mind',
      version: '0.2.0',
      formaProtocolVersion: '0.0.75',
    }));
    fs.writeFileSync(path.join(dDst, 'server.mjs'), '// stub\n');
    fs.writeFileSync(path.join(dDst, 'cordis.patch.yml'), [
      '- insert:',
      '    - id: forma-mind-mcp',
      "      name: '@deepseek-ai/dsh-mcp-client'",
      '      config:',
      '        serverName: formamind',
      '        transport: stdio',
      '        command: node',
      '        args:',
      '          - D:/Moved/Old/.dsh/plugins/forma-dashboard/server.mjs',
      '        env:',
      '          FORMA_WORKSPACE_ROOT: D:/Moved/Old',
      '        cwd: D:/Moved/Old',
      '        failOnStartupError: true',
      '',
    ].join('\n'));

    // CLI status and doctor succeed and report accurate findings.
    const cliStatus = spawnSync(process.execPath, [BIN, 'plugin', 'status', '--dir', root, '--antigravity-dir', agyDir, '--json'], { encoding: 'utf8' });
    assert.equal(cliStatus.status, 0, cliStatus.stderr);
    const parsed = JSON.parse(cliStatus.stdout);
    const byId = Object.fromEntries(parsed.plugins.map((p) => [p.id, p]));
    assert.equal(byId.antigravity.status, 'locked');
    assert.equal(byId.zcode.status, 'drift');
    assert.ok(byId.zcode.issues.some((i) => i.includes('CLAUDE_PLUGIN_ROOT')));
    assert.equal(byId.dsh.status, 'drift');
    assert.equal(byId.dsh.workspaceMatch, false);

    // Sync keeps devLocked Antigravity, updates ZCode & DSH (including moved workspace path).
    syncPlugins(root, { antigravityDir: agyDir });
    const after = getPluginStatus(root, { antigravityDir: agyDir });
    const afterById = Object.fromEntries(after.plugins.map((p) => [p.id, p]));
    assert.equal(afterById.antigravity.status, 'locked');
    assert.equal(afterById.antigravity.formaProtocolVersion, '0.0.70');
    assert.equal(afterById.zcode.status, 'ok');
    assert.equal(afterById.zcode.formaProtocolVersion, VERSION);
    assert.equal(afterById.dsh.status, 'ok');
    assert.equal(afterById.dsh.formaProtocolVersion, VERSION);
    assert.equal(afterById.dsh.workspaceMatch, true);

    // Unknown subcommand returns exit 2.
    const cliBad = spawnSync(process.execPath, [BIN, 'plugin', 'bogus', '--dir', root], { encoding: 'utf8' });
    assert.equal(cliBad.status, 2);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(gemRoot, { recursive: true, force: true });
  }
});

test('root-clean and installCore detect and remove parasitic nested .forma/**/.forma/', () => {
  const root = mkTmp('nested-forma-');
  try {
    const junk = path.join(root, '.forma', 'dashboard', '.forma', 'dashboard', '.cache');
    fs.mkdirSync(junk, { recursive: true });
    fs.writeFileSync(path.join(junk, 'gemini-usage.json'), '{}', 'utf8');
    // Protocol clone fixtures must never be touched.
    const protoKeep = path.join(root, '.forma', 'protocol', 'test', '.forma');
    fs.mkdirSync(protoKeep, { recursive: true });

    const hits = rootClean.scanNestedForma(root);
    assert.equal(hits.length, 1);
    assert.equal(hits[0].name, '.forma/dashboard/.forma');

    const state = createInstallState();
    const res = installCore(root, new Set(), 'en', state);
    assert.deepEqual(res.cleanedNested, ['.forma/dashboard/.forma']);
    assert.equal(fs.existsSync(path.join(root, '.forma', 'dashboard', '.forma')), false);
    assert.equal(fs.existsSync(protoKeep), true);
    assert.deepEqual(rootClean.run({ root }), []);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
