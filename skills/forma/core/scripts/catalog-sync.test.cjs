'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const SCRIPT = path.join(__dirname, 'catalog-sync.cjs');
const {
  discoverSkills,
  resolveConnectors,
  checkCatalogs,
  loadDotEnvKeys,
} = require('./catalog-sync.cjs');

function findRepoRoot(startDir) {
  let dir = path.resolve(startDir);
  for (;;) {
    if (
      fs.existsSync(path.join(dir, '.forma', 'templates', 'skills-catalog.json')) ||
      fs.existsSync(path.join(dir, 'skills', 'forma', 'core', 'templates', 'skills-catalog.json'))
    ) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) return path.resolve(startDir);
    dir = parent;
  }
}

const REPO_ROOT = findRepoRoot(__dirname);

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

function runCli(args) {
  try {
    const stdout = execFileSync(process.execPath, [SCRIPT, ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { status: 0, stdout, stderr: '' };
  } catch (err) {
    return {
      status: err.status === undefined ? 1 : err.status,
      stdout: err.stdout || '',
      stderr: err.stderr || '',
    };
  }
}

function createFixtureRepo(root) {
  const skillsCatalog = {
    version: 1,
    schema: 'forma.skills-catalog.v1',
    ownership_layers: {
      core: { path: '.forma/skills', managed_by: 'protocol', copy_external: false },
      project: {
        path: 'project/skills',
        fallback_paths: [
          'project/extensions/custom/skills',
          'project/extensions/{custom,template}/*/skills',
        ],
        managed_by: 'project',
        copy_external: false,
      },
      harness: {
        path: null,
        search_paths: [
          ['~', '.agents', 'skills'].join('/'),
          ['~', '.gemini', 'config', 'skills'].join('/'),
          ['~', '.claude', 'skills'].join('/'),
        ],
        managed_by: 'harness',
        discovery_only: true,
        copy_external: false,
      },
    },
    precedence: ['project', 'core', 'harness'],
    shadowing_policy: 'warn_and_protect_core',
    protected_core_prefixes: ['forma-', 'project-setup', 'market-'],
    categories: [
      { id: 'protocol-core', title: 'Protocol Core' },
      { id: 'market-growth', title: 'Market and Growth' },
    ],
    skills: [
      { id: 'project-setup', category: 'protocol-core', origin: 'core', protected: true, summary: 'Setup wizard' },
      { id: 'market-radar', category: 'market-growth', origin: 'core', protected: true, summary: 'Market radar' },
      { id: 'tool-pruning', category: 'protocol-core', origin: 'core', protected: false, summary: 'Tool pruning' },
    ],
  };

  const connectorsCatalog = {
    version: 1,
    schema: 'forma.connectors-catalog.v1',
    policy: {
      public_only: true,
      store_secrets: false,
      transport_order: ['mcp', 'cli', 'rest'],
    },
    categories: [
      { id: 'research-trends', title: 'Research and Trends' },
      { id: 'media-production', title: 'Media Production' },
    ],
    connectors: [
      {
        id: 'tri-transport',
        name: 'Tri Transport',
        category: 'research-trends',
        capabilities: ['search'],
        public_only: true,
        transports: [
          { kind: 'mcp', ref: 'tri-mcp', auth_env: 'TRI_API_KEY' },
          { kind: 'cli', ref: 'tri-cli', auth_env: 'TRI_API_KEY' },
          { kind: 'rest', ref: 'https://api.tri.example', auth_env: 'TRI_API_KEY' },
        ],
      },
      {
        id: 'open-rest',
        name: 'Open REST',
        category: 'research-trends',
        capabilities: ['public-feed'],
        public_only: true,
        transports: [
          { kind: 'rest', ref: 'public-feed', auth_env: null },
        ],
      },
      {
        id: 'secret-rest',
        name: 'Secret REST',
        category: 'media-production',
        capabilities: ['render'],
        public_only: true,
        transports: [
          { kind: 'rest', ref: 'https://api.render.example', auth_env: 'RENDER_SECRET_TOKEN' },
        ],
      },
    ],
  };

  writeJson(path.join(root, '.forma', 'templates', 'skills-catalog.json'), skillsCatalog);
  writeJson(path.join(root, '.forma', 'templates', 'connectors-catalog.json'), connectorsCatalog);
  fs.mkdirSync(path.join(root, '.forma', 'skills', 'project-setup'), { recursive: true });
  fs.mkdirSync(path.join(root, '.forma', 'skills', 'market-radar'), { recursive: true });
  fs.mkdirSync(path.join(root, '.forma', 'skills', 'tool-pruning'), { recursive: true });
}

test('1. live repo --check passes with 0 errors and discovers 35 core skills and 30 connectors', () => {
  const res = runCli(['--check', '--root', REPO_ROOT, '--json']);
  assert.equal(res.status, 0, 'Expected exit 0, got stderr: ' + res.stderr + ' stdout: ' + res.stdout);
  const data = JSON.parse(res.stdout);
  assert.equal(data.ok, true);
  assert.deepEqual(data.errors, []);
  assert.equal(data.skills.layers.project.path, 'project/skills');
  assert.equal(data.skills.counts.core, 35);
  assert.equal(data.skills.counts.catalogRegistered, 35);
  assert.equal(data.connectors.counts.total, 30);
});

test('2. 3-layer discovery (core, project, harness) merges without copying external files', () => {
  const tmp = makeTempDir('catalog-3layer-');
  const repo = path.join(tmp, 'repo');
  const harness = path.join(tmp, 'harness-skills');
  try {
    createFixtureRepo(repo);
    fs.mkdirSync(path.join(repo, 'project', 'skills', 'custom-project-skill'), { recursive: true });
    fs.mkdirSync(path.join(harness, 'external-harness-skill'), { recursive: true });

    const res = discoverSkills({ root: repo, harnessDir: harness });
    assert.equal(res.ok, true);
    assert.equal(res.counts.core, 3);
    assert.equal(res.counts.project, 1);
    assert.equal(res.counts.harness, 1);
    assert.equal(res.counts.total, 5);

    const byId = new Map(res.skills.map((s) => [s.id, s]));
    assert.equal(byId.get('custom-project-skill').origin, 'project');
    assert.equal(byId.get('custom-project-skill').path, 'project/skills/custom-project-skill');
    assert.equal(byId.get('custom-project-skill').readOnly, false);
    assert.equal(byId.get('external-harness-skill').origin, 'harness');
    assert.equal(byId.get('external-harness-skill').readOnly, true);

    // Verify harness skill was NEVER copied into .forma/skills
    assert.equal(fs.existsSync(path.join(repo, '.forma', 'skills', 'external-harness-skill')), false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('3. precedence (project > core > harness) resolves non-protected skills properly', () => {
  const tmp = makeTempDir('catalog-precedence-');
  const repo = path.join(tmp, 'repo');
  const harness = path.join(tmp, 'harness-skills');
  try {
    createFixtureRepo(repo);
    // tool-pruning is non-protected core; place it in harness first -> core should win
    fs.mkdirSync(path.join(harness, 'tool-pruning'), { recursive: true });
    const coreWins = discoverSkills({ root: repo, harnessDir: harness });
    assert.equal(coreWins.ok, true);
    const tpCore = coreWins.skills.find((s) => s.id === 'tool-pruning');
    assert.equal(tpCore.origin, 'core');
    assert.deepEqual(tpCore.shadowedLayers, ['harness']);

    // Now also place tool-pruning in project -> project should win over core and harness
    fs.mkdirSync(path.join(repo, 'project', 'extensions', 'custom', 'skills', 'tool-pruning'), { recursive: true });
    const projectWins = discoverSkills({ root: repo, harnessDir: harness });
    assert.equal(projectWins.ok, true);
    const tpProj = projectWins.skills.find((s) => s.id === 'tool-pruning');
    assert.equal(tpProj.origin, 'project');
    assert.deepEqual(tpProj.shadowedLayers, ['core', 'harness']);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('4. protected-core shadowing guard flags harness or project collision with protected_core_prefixes', () => {
  const tmp = makeTempDir('catalog-shadow-');
  const repo = path.join(tmp, 'repo');
  const harness = path.join(tmp, 'harness-skills');
  try {
    createFixtureRepo(repo);
    // Harness collides with market-radar (prefix market-)
    fs.mkdirSync(path.join(harness, 'market-radar'), { recursive: true });
    // Project collides with project-setup (prefix project-setup)
    fs.mkdirSync(path.join(repo, 'project', 'extensions', 'custom', 'skills', 'project-setup'), { recursive: true });

    const disc = discoverSkills({ root: repo, harnessDir: harness });
    assert.equal(disc.ok, false);
    assert.equal(disc.shadowingErrors.length, 2);
    const flaggedIds = disc.shadowingErrors.map((e) => e.id).sort();
    assert.deepEqual(flaggedIds, ['market-radar', 'project-setup']);

    // Protected skills remain core
    const mr = disc.skills.find((s) => s.id === 'market-radar');
    const ps = disc.skills.find((s) => s.id === 'project-setup');
    assert.equal(mr.origin, 'core');
    assert.equal(ps.origin, 'core');

    // checkCatalogs also reports failure
    const chk = checkCatalogs({ root: repo, harnessDir: harness, env: {} });
    assert.equal(chk.ok, false);
    assert.ok(chk.errors.some((e) => e.includes('market-radar')));
    assert.ok(chk.errors.some((e) => e.includes('project-setup')));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('5. connector transport resolver follows mcp -> cli -> rest -> unconfigured without exposing secret values', () => {
  const tmp = makeTempDir('catalog-connectors-');
  const repo = path.join(tmp, 'repo');
  try {
    createFixtureRepo(repo);
    const secretVal = 'TOP_SECRET_VALUE_DO_NOT_LEAK_XYZ999';
    fs.writeFileSync(
      path.join(repo, '.env'),
      '# comment\nTRI_API_KEY="' + secretVal + '"\nEMPTY_KEY=\n',
      'utf8'
    );

    const keys = loadDotEnvKeys(repo);
    assert.equal(keys.has('TRI_API_KEY'), true);
    assert.equal(keys.has('EMPTY_KEY'), false);

    // Case A: MCP available -> picks mcp
    const rMcp = resolveConnectors({
      root: repo,
      mcpAvailable: ['tri-mcp'],
      cliAvailable: ['tri-cli'],
      env: {},
    });
    assert.equal(rMcp.connectors.find((c) => c.id === 'tri-transport').selectedTransport, 'mcp');

    // Case B: CLI available (no MCP) -> picks cli
    const rCli = resolveConnectors({
      root: repo,
      mcpAvailable: [],
      cliAvailable: ['tri-cli'],
      env: {},
    });
    assert.equal(rCli.connectors.find((c) => c.id === 'tri-transport').selectedTransport, 'cli');

    // Case C: REST fallback when auth_env present or null, else unconfigured
    const rRest = resolveConnectors({
      root: repo,
      mcpAvailable: [],
      cliAvailable: [],
      env: {},
    });
    assert.equal(rRest.connectors.find((c) => c.id === 'tri-transport').selectedTransport, 'rest');
    assert.equal(rRest.connectors.find((c) => c.id === 'open-rest').selectedTransport, 'rest');
    assert.equal(rRest.connectors.find((c) => c.id === 'secret-rest').selectedTransport, 'unconfigured');

    // Ensure secret value never appears anywhere in serialized outputs
    const dump = JSON.stringify({ rMcp, rCli, rRest });
    assert.equal(dump.includes(secretVal), false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('6. --selftest exits 0', () => {
  const res = runCli(['--selftest']);
  assert.equal(res.status, 0, 'Expected exit 0, got stderr: ' + res.stderr);
  assert.match(res.stdout, /PASS/);
});

test('7. project/skills takes priority over legacy project/extensions fallback paths', () => {
  const tmp = makeTempDir('catalog-project-fallback-');
  const repo = path.join(tmp, 'repo');
  try {
    createFixtureRepo(repo);
    fs.mkdirSync(path.join(repo, 'project', 'skills', 'shared-skill'), { recursive: true });
    fs.mkdirSync(path.join(repo, 'project', 'extensions', 'custom', 'skills', 'shared-skill'), { recursive: true });
    fs.mkdirSync(path.join(repo, 'project', 'extensions', 'custom', 'skills', 'legacy-custom'), { recursive: true });
    fs.mkdirSync(path.join(repo, 'project', 'extensions', 'template', 'pack-one', 'skills', 'tpl-pack-skill'), { recursive: true });

    const res = discoverSkills({ root: repo, harnessDir: null });
    assert.equal(res.ok, true);
    assert.equal(res.counts.project, 3);
    const byId = new Map(res.skills.map((s) => [s.id, s]));
    assert.equal(byId.get('shared-skill').path, 'project/skills/shared-skill');
    assert.equal(byId.get('legacy-custom').path, 'project/extensions/custom/skills/legacy-custom');
    assert.equal(byId.get('tpl-pack-skill').path, 'project/extensions/template/pack-one/skills/tpl-pack-skill');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('8. multi-directory read-only harness discovery merges dirs in order without copying', () => {
  const tmp = makeTempDir('catalog-multi-harness-');
  const repo = path.join(tmp, 'repo');
  const h1 = path.join(tmp, 'h1');
  const h2 = path.join(tmp, 'h2');
  try {
    createFixtureRepo(repo);
    fs.mkdirSync(path.join(h1, 'skill-a'), { recursive: true });
    fs.mkdirSync(path.join(h1, 'skill-both'), { recursive: true });
    fs.mkdirSync(path.join(h2, 'skill-b'), { recursive: true });
    fs.mkdirSync(path.join(h2, 'skill-both'), { recursive: true });

    const res = discoverSkills({ root: repo, harnessDir: [h1, h2] });
    assert.equal(res.ok, true);
    assert.equal(res.counts.harness, 3);
    assert.equal(res.layers.harness.paths.length, 2);
    const byId = new Map(res.skills.map((s) => [s.id, s]));
    assert.equal(byId.get('skill-a').origin, 'harness');
    assert.equal(byId.get('skill-b').origin, 'harness');
    assert.ok(byId.get('skill-both').harnessOrigin.endsWith('/h1'));
    assert.equal(fs.existsSync(path.join(repo, '.forma', 'skills', 'skill-a')), false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
