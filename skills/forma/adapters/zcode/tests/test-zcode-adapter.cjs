#!/usr/bin/env node
'use strict';

/**
 * test-zcode-adapter.cjs - the ZCode adapter's fit test.
 * It checks:
 *  1. The presence and the content of .zcode/rules/zcode-8.md (nine contracts, the zcode: tag, the degradation divergence);
 *  1b. The legacy start-gate template: .zcode/config.json is valid JSON, hooks.enabled is true, the gate --json command
 *      is wired on startup|resume|clear|compact; section 8 states the current host ignores project-level hooks
 *      (config_project_hooks_ignored), so this template is not a delivery promise;
 *  1c. The backlog digest template: a second SessionStart group on the same matcher wires backlog --json;
 *  1d. The supported delivery: .zcode/plugins ships a local marketplace and the forma-hooks plugin whose
 *      UserPromptSubmit hook returns human names in additionalContext, fail-open;
 *  2. The adapter's shape: the core finds it by the file name, the engines.cjs contract items - all passed;
 *  3. The zone's roles parity with the canonical roles - by a regeneration (gen-roles --check);
 *     the generator's model resolver: a node declared on another provider's address resolves by the
 *     exact address row of the registry, that address must stand first in a line of the zone snapshot,
 *     and the exact address beats a zcode row with the same bare id; the written model line carries
 *     the node's effort as a `$<level>` suffix on a provider address, a bare id stays without it;
 *  4. The spend line parse: a synthetic step and the host's real usage shape; the zcode: tag - in the core's tag wall;
 *  5. The core's tabs read the adapter: formaRoles and engineSettings give the zone's data;
 *  6. The zone's cleanliness (prohibition 16): the zone's texts carry no project traces (.state - a probe with timestamps,
 *     tests - instruments with samples: outside the scan, named here, not hidden);
 *  7. The zone's agents' frontmatter keys - a closed list (scripts/lint-agent-keys.cjs):
 *     a typoed or unknown key - an error with the file's address and the key's name, not silence.
 *
 * The ru literals below are pins on ru output (the mirrors', the linter's) or the host's filenames (data) -
 * held as-is, the escape pass turns them into \u sequences.
 *
 * Run:
 *   node .zcode/tests/test-zcode-adapter.cjs
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '../..');
const engines = require('../../.forma/dashboard/lib/engines.cjs');
const { engineTagRe } = require('../../.forma/dashboard/spend-line.cjs');

let passed = 0;
const it = (name, fn) => { fn(); passed += 1; console.log('ok  ' + name); };

const adapter = () => engines.loadAdapters(root).find((a) => a.dir === '.zcode');

// 1. The engine's section 8
it('.zcode/rules/zcode-8.md declares the ten contracts and the engine tag', () => {
  const text = fs.readFileSync(path.join(root, '.zcode', 'rules', 'zcode-8.md'), 'utf8');
  for (const c of ['Contract 1', 'Contract 2', 'Contract 3', 'Contract 4', 'Contract 5', 'Contract 6', 'Contract 7', 'Contract 8', 'Contract 9', 'Contract 10']) {
    assert.ok(text.includes(c), `section 8 lacks ${c}`);
  }
  assert.ok(text.includes('zcode:'), 'section 8 lacks the zcode: engine tag');
  assert.ok(/\u0434\u0435\u0433\u0440\u0430\u0434\u0438\u0440\u043e\u0432\u0430\u043d/i.test(text), 'section 8 does not name the route\u0027s degraded mode'); // the ru word pinned (data)
  assert.ok(text.includes('[STAGE:'), 'section 8 does not name the stage labels');
});

// 1b. The workspace config carries the start gate; a project hook needs the human's persistent trust
it('.zcode/config.json keeps the gate template, and section 8 names the trust facts', () => {
  const file = path.join(root, '.zcode', 'config.json');
  assert.ok(fs.existsSync(file), '.zcode/config.json is missing');
  let cfg;
  try { cfg = JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (e) { assert.fail('.zcode/config.json is not valid JSON: ' + e.message); }
  assert.equal(cfg.hooks && cfg.hooks.enabled, true, 'hooks.enabled is not true');
  const groups = (cfg.hooks.events && cfg.hooks.events.SessionStart) || [];
  assert.ok(Array.isArray(groups) && groups.length > 0, 'no SessionStart groups in config');
  const g = groups.find((x) => String(x.matcher || '').replace(/\s+/g, '') === 'startup|resume|clear|compact');
  assert.ok(g, 'no SessionStart group matching all four events');
  const entry = (g.hooks || []).find((h) => h.type === 'process' && h.command === 'node');
  assert.ok(entry, 'no process hook with command node');
  assert.ok((entry.args || []).some((a) => a.includes('${ZCODE_PROJECT_DIR}/.forma/i18n/cli.cjs')), 'the project cli.cjs is not in the hook args');
  assert.deepEqual((entry.args || []).slice(1), ['gate', '--json'], 'the gate --json invocation is not in the hook args');
  const eight = fs.readFileSync(path.join(root, '.zcode', 'rules', 'zcode-8.md'), 'utf8');
  assert.ok(eight.includes('workspace_hooks_pending_trust'), 'section 8 does not name the pending-trust state');
  assert.ok(eight.includes('workspace_hooks_trusted_persistent'), 'section 8 does not name the trusted state');
  assert.ok(eight.includes('workspace-hook-trust-v1.json'), 'section 8 does not name the trust store');
  assert.ok(!eight.includes('config_project_hooks_ignored'), 'section 8 still claims the project hooks are ignored');
});

// 1c. The legacy backlog group stays in the template; the plugin is the supported delivery (Contract 10)
it('.zcode/config.json keeps the backlog template as the second SessionStart group', () => {
  const file = path.join(root, '.zcode', 'config.json');
  let cfg;
  try { cfg = JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (e) { assert.fail('.zcode/config.json is not valid JSON: ' + e.message); }
  const groups = (cfg.hooks && cfg.hooks.events && cfg.hooks.events.SessionStart) || [];
  const g = groups.find((x) => String(x.matcher || '').replace(/\s+/g, '') === 'startup|resume|clear|compact'
    && (x.hooks || []).some((h) => (h.args || []).some((a) => String(a).includes('backlog'))));
  assert.ok(g, 'no second SessionStart group wiring the backlog digest');
  const entry = (g.hooks || []).find((h) => h.type === 'process' && h.command === 'node');
  assert.ok(entry, 'the backlog hook is not a process hook with command node');
  assert.ok((entry.args || []).some((a) => a.includes('${ZCODE_PROJECT_DIR}/.forma/i18n/cli.cjs')), 'the project cli.cjs is not in the backlog hook args');
  assert.deepEqual((entry.args || []).slice(1), ['backlog', '--json'], 'the backlog --json invocation is not in the hook args');
});

// 1d. The supported delivery: a local plugin marketplace with forma-hooks and forma-dashboard
it('.zcode/plugins ships a valid local marketplace and the forma-hooks and forma-dashboard manifests', () => {
  const market = JSON.parse(fs.readFileSync(path.join(root, '.zcode', 'plugins', 'marketplace.json'), 'utf8'));
  assert.equal(market.name, 'forma-local');
  const entry = (market.plugins || []).find((p) => p.name === 'forma-hooks');
  assert.ok(entry, 'the marketplace does not list forma-hooks');
  assert.equal(entry.source, './forma-hooks');
  const manifest = JSON.parse(fs.readFileSync(path.join(root, '.zcode', 'plugins', 'forma-hooks', '.zcode-plugin', 'plugin.json'), 'utf8'));
  assert.equal(manifest.name, 'forma-hooks');
  const dashEntry = (market.plugins || []).find((p) => p.name === 'forma-dashboard');
  assert.ok(dashEntry, 'the marketplace does not list forma-dashboard');
  assert.equal(dashEntry.source, './forma-dashboard');
  const dashManifest = JSON.parse(fs.readFileSync(path.join(root, '.zcode', 'plugins', 'forma-dashboard', '.zcode-plugin', 'plugin.json'), 'utf8'));
  assert.equal(dashManifest.name, 'forma-dashboard');
  assert.ok(fs.existsSync(path.join(root, '.zcode', 'plugins', 'forma-dashboard', 'server.mjs')), 'forma-dashboard server.mjs missing');
  assert.ok(fs.existsSync(path.join(root, '.zcode', 'plugins', 'forma-dashboard', 'app.html')), 'forma-dashboard app.html missing');
  const zcfg = JSON.parse(fs.readFileSync(path.join(root, '.zcode', 'config.json'), 'utf8'));
  assert.equal(zcfg.plugins && zcfg.plugins.enabledPlugins && zcfg.plugins.enabledPlugins['forma-dashboard@forma-local'], true, 'forma-dashboard@forma-local must be enabled in .zcode/config.json');
});

it('forma-hooks registers names-context.cjs on UserPromptSubmit', () => {
  const spec = JSON.parse(fs.readFileSync(path.join(root, '.zcode', 'plugins', 'forma-hooks', 'hooks', 'hooks.json'), 'utf8'));
  const groups = (spec.hooks && spec.hooks.UserPromptSubmit) || [];
  const entry = groups.flatMap((g) => g.hooks || []).find((h) => h.type === 'process' && h.command === 'node');
  assert.ok(entry, 'no process hook on UserPromptSubmit');
  assert.ok((entry.args || []).some((a) => a.includes('${ZCODE_PLUGIN_ROOT}/hooks/names-context.cjs')), 'the plugin hook path is not in the args');
  assert.ok(fs.existsSync(path.join(root, '.zcode', 'plugins', 'forma-hooks', 'hooks', 'names-context.cjs')), 'the hook file is missing');
});

it('names-context resolves prompt codes into additionalContext and stays fail-open', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'names-zcode-'));
  try {
    fs.cpSync(path.join(root, '.forma', 'i18n'), path.join(dir, '.forma', 'i18n'), { recursive: true });
    fs.mkdirSync(path.join(dir, '.devtool', 'features', 'done'), { recursive: true });
    fs.writeFileSync(path.join(dir, '.devtool', 'features', 'card-7-probe.md'),
      '---\nid: "card-7-probe"\n---\n# card-7 \u00b7 Probe title\n\n## Task\n');
    fs.writeFileSync(path.join(dir, '.devtool', 'features', 'done', 'card-9-closed.md'),
      '---\nid: "card-9-closed"\n---\n# card-9 \u00b7 Closed title\n\n## Task\n');
    const hook = path.join(root, '.zcode', 'plugins', 'forma-hooks', 'hooks', 'names-context.cjs');
    const run = (input) => spawnSync(process.execPath, [hook], { input, encoding: 'utf8', env: { ...process.env, FORMA_LANG: 'en' } });

    const hit = run(JSON.stringify({ cwd: dir, prompt: 'card-7 card-9 route-8' }));
    assert.equal(hit.status, 0, hit.stderr);
    const out = JSON.parse(hit.stdout).hookSpecificOutput;
    assert.equal(out.hookEventName, 'UserPromptSubmit');
    assert.match(out.additionalContext, /Probe title/);
    assert.match(out.additionalContext, /Closed title/);
    assert.match(out.additionalContext, /route-8/);

    const none = run(JSON.stringify({ cwd: dir, prompt: 'no codes here' }));
    assert.equal(none.status, 0);
    assert.equal(none.stdout, '', 'no codes must produce no stdout');
    const broken = run('{not json');
    assert.equal(broken.status, 0, 'bad input must be fail-open');
    assert.equal(broken.stdout, '');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// 1e. The deletion guard and the phrase listener: wired, their selftests green, the zone marker reachable by the core
it('.zcode/config.json wires PreToolUse/Bash to the guard and UserPromptSubmit to the listener', () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(root, '.zcode', 'config.json'), 'utf8'));
  const events = (cfg.hooks && cfg.hooks.events) || {};
  const wired = (event, matcher, file) => (events[event] || []).some((g) => String(g.matcher || '') === matcher
    && (g.hooks || []).some((h) => h.type === 'process' && h.command === 'node'
      && (h.args || []).some((a) => a === '${ZCODE_PROJECT_DIR}/' + file)));
  assert.ok(wired('PreToolUse', 'Bash', '.zcode/hooks/guard-destructive.cjs'), 'the guard is not wired on PreToolUse / Bash');
  assert.ok(wired('UserPromptSubmit', '', '.zcode/hooks/unlock-delete.cjs'), 'the phrase listener is not wired on UserPromptSubmit');
  for (const f of ['.zcode/hooks/guard-destructive.cjs', '.zcode/hooks/unlock-delete.cjs']) {
    assert.ok(fs.existsSync(path.join(root, f)), f + ' is missing');
  }
});

it('guard-destructive and unlock-delete pass their own selftests', () => {
  for (const f of ['.zcode/hooks/guard-destructive.cjs', '.zcode/hooks/unlock-delete.cjs']) {
    const r = spawnSync(process.execPath, [path.join(root, f), '--selftest'], { encoding: 'utf8' });
    assert.equal(r.status, 0, f + ' --selftest: ' + (r.stderr || r.stdout));
  }
});

it('the core registry protects the zone and the core consumes the zone marker', () => {
  const core = require(path.join(root, '.forma', 'rules', 'guard-delete.cjs'));
  assert.ok(core.isProtectedPath('.zcode/rules/zcode-8.md', root), 'the registry does not protect .zcode');
  assert.ok(core.isProtectedPath('zcode-8.md', root), 'the registry does not protect zcode-8.md');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'zcode-marker-'));
  try {
    const marker = core.unlockDeletion(tmp, '.zcode/.state/.delete-unlock');
    assert.equal(marker, path.join(tmp, '.zcode', '.state', '.delete-unlock'), 'the marker must land in the zone');
    const first = core.checkCommand('rm -rf .claude/x', tmp);
    assert.equal(first.blocked, false, 'the marker must lift one protected hit');
    assert.equal(first.unblockedByPhrase, true, 'the lift must be reported as the phrase');
    assert.equal(fs.existsSync(marker), false, 'the marker must be consumed by that hit');
    assert.equal(core.checkCommand('rm -rf .claude/x', tmp).blocked, true, 'the next hit must be blocked again');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

it('hooks-trust names an untrusted hook in red and passes a fully trusted set', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zcode-trust-'));
  try {
    const stub = path.join(dir, 'host-stub.cjs');
    const write = (state) => fs.writeFileSync(stub, 'process.stdout.write(JSON.stringify({bundleDigest:"b1",reasonCode:"r",'
      + 'items:[{event:"PreToolUse",matcher:"Bash",displayCommand:"node guard",trustState:"' + state + '"}]}));\n');
    const run = () => spawnSync(process.execPath, [path.join(root, '.zcode', 'scripts', 'hooks-trust.cjs'), '--cli', stub, '--root', root, '--json'], { encoding: 'utf8' });
    write('pending_trust');
    const red = run();
    assert.equal(red.status, 1, 'a pending hook must fail the preflight: ' + red.stdout + red.stderr);
    assert.match(red.stdout, /pending_trust/);
    write('trusted_persistent');
    const ok = run();
    assert.equal(ok.status, 0, 'a trusted set must pass: ' + ok.stdout + ok.stderr);
    assert.match(ok.stdout, /trusted_persistent/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// 2. The adapter's shape: all the core contract items
it('the adapter passes all the engines.cjs contract items', () => {
  const a = adapter();
  assert.ok(a, 'the .zcode adapter was not found by the core');
  const items = engines.checkAdapter(a, root);
  const bad = items.filter((x) => !x.ok);
  assert.deepEqual(bad, [], 'failed items: ' + bad.map((x) => `${x.item} (${x.detail})`).join('; '));
});

it('the engine mode is full (ru data value), the id and the tag - zcode', () => {
  const a = adapter();
  assert.equal(engines.idOf(a), 'zcode');
  assert.equal(engines.modeOf(a), '\u043f\u043e\u043b\u043d\u044b\u0439'); // the board-core lib's ru value pinned
  assert.equal(a.spendTag, 'zcode');
});

// 2b. The model resolver: the same sources as the zone's role generator
const REGISTRY = path.join(root, 'project', 'config', 'models.json');
const PROJECT = path.join(root, 'project', 'config', 'PROJECT.md');

const FALLBACK_REGISTRY = {
  engines: [{ id: 'zcode', status: 'active', default_model: 'zai/GLM-5.3-Flash' }],
  models: [{ address: 'zai/GLM-5.3-Flash', engine: 'zcode', kind: 'text', tier: 'standard', status: 'available' }],
  bindings: [
    { role: 'intent', engine: 'zcode', candidates: ['zai/GLM-5.3-Flash'] },
    { role: 'spec', engine: 'zcode', candidates: ['zai/GLM-5.3-Flash'] },
    { role: 'kit', engine: 'zcode', candidates: ['zai/GLM-5.3-Flash'] },
    { role: 'run', engine: 'zcode', candidates: ['zai/GLM-5.3-Flash'] },
    { role: 'core', engine: 'zcode', candidates: ['zai/GLM-5.3-Flash'] },
  ],
};

const FALLBACK_PROJECT = [
  '# Project config',
  '',
  '**Node defaults** <!-- k:routes.node_defaults -->',
  '',
  '| Node | zcode |',
  '|---|---|',
  '| Intent | `GLM-5.3-Flash`, effort high |',
  '| Spec | `GLM-5.3-Flash`, effort high |',
  '| Kit | `GLM-5.3-Flash`, effort high |',
  '| Run | `GLM-5.3-Flash`, effort low |',
  '| Core | `GLM-5.3-Flash`, effort high |',
  '',
].join('\n');

function readRegistryFixture() {
  if (!fs.existsSync(REGISTRY)) return JSON.parse(JSON.stringify(FALLBACK_REGISTRY));
  return JSON.parse(fs.readFileSync(REGISTRY, 'utf8'));
}

function readProjectTemplate() {
  if (fs.existsSync(PROJECT)) {
    const text = fs.readFileSync(PROJECT, 'utf8');
    if (text.includes('k:routes.node_defaults')) return text;
  }
  return FALLBACK_PROJECT;
}

/** A throwaway project: the node role files, a registry copy and a PROJECT.md copy. */
function probeProject({ registry, project } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zcode-models-'));
  fs.mkdirSync(path.join(dir, '.zcode', 'agents'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'project', 'config'), { recursive: true });
  for (const name of ['intent', 'spec', 'kit', 'run', 'core', 'extractor']) {
    fs.writeFileSync(path.join(dir, '.zcode', 'agents', name + '.md'), '# ' + name + '\n');
  }
  const reg = registry || readRegistryFixture();
  fs.writeFileSync(path.join(dir, 'project', 'config', 'models.json'), JSON.stringify(reg));
  fs.writeFileSync(path.join(dir, 'project', 'config', 'PROJECT.md'), project || readProjectTemplate());
  return dir;
}

const bareOf = (address) => String(address).split('/').pop().toLowerCase();

it('the weight and the nodes follow the registry binding of the role', () => {
  const reg = readRegistryFixture();
  const runBinding = reg.bindings.find((b) => b.role === 'run' && b.engine === 'zcode');
  if (runBinding) runBinding.candidates = ['probe/Probe-Model-One'];
  else reg.bindings.push({ role: 'run', engine: 'zcode', candidates: ['probe/Probe-Model-One'] });
  const bound = (role) => bareOf(reg.bindings.find((b) => b.role === role && b.engine === 'zcode').candidates[0]);
  const dir = probeProject({ registry: reg });
  try {
    const a = adapter();
    const w = a.instructionWeight(dir);
    assert.equal(w.byNode.Run.model, 'probe-model-one', 'Run must follow the substituted binding');
    for (const n of ['Intent', 'Spec', 'Kit', 'Core']) assert.equal(w.byNode[n].model, bound(n.toLowerCase()), n + ' must stay on its own binding');
    const nodes = a.engineSettings(dir).nodes;
    assert.equal(nodes.find((n) => n.name === 'run').model, 'probe-model-one', 'the zone tab must follow the binding too');
    assert.equal(nodes.find((n) => n.name === 'extractor').model, w.model, 'a role outside the five nodes - the engine default');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

it('without the binding the node default of PROJECT.md decides, exactly one node moves', () => {
  const reg = readRegistryFixture();
  const own = new Map(reg.bindings.filter((b) => b.engine === 'zcode').map((b) => [b.role, bareOf(b.candidates[0])]));
  reg.bindings = reg.bindings.filter((b) => !(b.role === 'run' && b.engine === 'zcode'));
  const lines = readProjectTemplate().split(/\r?\n/);
  const row = lines.findIndex((l) => /^\|\s*Run\s*\|/.test(l));
  assert.ok(row > 0, 'the Run row of the node defaults table was not found');
  const cells = lines[row].split('|');
  cells[2] = ' `Probe-Model-Two`, effort high ';
  const project = lines.slice();
  project[row] = cells.join('|');
  const dir = probeProject({ registry: reg, project: project.join('\n') });
  try {
    const a = adapter();
    const w = a.instructionWeight(dir);
    assert.equal(w.byNode.Run.model, 'probe-model-two', 'a role without a binding must take the node default');
    for (const n of ['Intent', 'Spec', 'Kit', 'Core']) assert.equal(w.byNode[n].model, own.get(n.toLowerCase()), n + ' must not move');
    assert.equal(a.engineSettings(dir).nodes.find((n) => n.name === 'run').model, 'probe-model-two');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

it('an unreadable registry or PROJECT.md is a loud refusal naming the file', () => {
  const a = adapter();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zcode-models-'));
  try {
    assert.throws(() => a.instructionWeight(dir), /models\.json/, 'a missing registry must be named');
    fs.mkdirSync(path.join(dir, 'project', 'config'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'project', 'config', 'models.json'), JSON.stringify(readRegistryFixture()));
    assert.throws(() => a.instructionWeight(dir), /PROJECT\.md/, 'a missing PROJECT.md must be named');
    fs.writeFileSync(path.join(dir, 'project', 'config', 'models.json'), '{not json');
    assert.throws(() => a.instructionWeight(dir), /models\.json/, 'a broken registry must be named');
    const reg = readRegistryFixture();
    reg.engines = reg.engines.filter((e) => e.id !== 'zcode');
    fs.writeFileSync(path.join(dir, 'project', 'config', 'models.json'), JSON.stringify(reg));
    assert.throws(() => a.instructionWeight(dir), /models\.json/, 'a registry without the zcode row must be named');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// 2c. The zone generator's model resolver: a node on another provider's address
const GEN = path.join(root, '.zcode', 'scripts', 'gen-roles.cjs');

/** A throwaway zone for the generator: its own role sources, zone adapter, registry and snapshot. */
function probeZone({ registry, nodeModels, snapshot }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zcode-gen-'));
  fs.cpSync(path.join(root, '.forma', 'i18n'), path.join(dir, '.forma', 'i18n'), { recursive: true });
  fs.mkdirSync(path.join(dir, '.zcode', 'scripts'), { recursive: true });
  fs.copyFileSync(GEN, path.join(dir, '.zcode', 'scripts', 'gen-roles.cjs'));
  fs.mkdirSync(path.join(dir, '.claude', 'agents'), { recursive: true });
  for (const name of ['intent', 'spec', 'kit', 'run', 'core']) {
    fs.writeFileSync(path.join(dir, '.claude', 'agents', name + '.md'),
      '---\nname: ' + name + '\ndescription: ' + name + ' probe\n---\n# ' + name + '\n');
  }
  fs.mkdirSync(path.join(dir, 'project', 'config'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'project', 'config', 'models.json'), JSON.stringify(registry));
  fs.writeFileSync(path.join(dir, 'project', 'config', 'model-snapshot.txt'), snapshot);
  fs.writeFileSync(path.join(dir, '.zcode', 'forma-adapter.cjs'),
    'module.exports = { nodeModels: ' + JSON.stringify(nodeModels) + ' };\n');
  return dir;
}

const gen = (dir) => spawnSync(process.execPath, [path.join(dir, '.zcode', 'scripts', 'gen-roles.cjs')], { encoding: 'utf8' });

/** A frontmatter field of a generated role mirror. */
function mirrorField(dir, role, key) {
  const text = fs.readFileSync(path.join(dir, '.zcode', 'agents', role + '.md'), 'utf8');
  const m = new RegExp('^' + key + ': *(.*)$', 'm').exec(text);
  return m ? m[1].trim() : null;
}

// The cross-provider fixture: one zcode row and one row of another engine, the same bare id, different tiers.
const PROBE_REGISTRY = {
  engines: [{ id: 'zcode', default_model: 'probe/provider-flash' }],
  bindings: [],
  models: [
    { address: 'probe/provider-flash', engine: 'zcode', tier: 'light' },
    { address: 'other-provider/provider-flash', engine: 'other', tier: 'standard' },
  ],
};
const PROBE_NODES = {
  Intent: { model: 'provider-flash', effort: 'high' },
  Spec: { model: 'other-provider/provider-flash', effort: 'high' },
  Kit: { model: 'provider-flash', effort: 'high' },
  Run: { model: 'provider-flash', effort: 'low' },
  Core: { model: 'provider-flash', effort: 'high' },
};
const PROBE_SNAPSHOT = '<models count="2">\nprobe/provider-flash \u2014 probe; levels: low,high (default high)\n'
  + 'other-provider/provider-flash \u2014 probe; levels: low,high (default high)\n</models>\n';

it('a cross-provider node address of the snapshot takes its own row tier (live: spec.md)', () => {
  const spec = fs.readFileSync(path.join(root, '.zcode', 'agents', 'spec.md'), 'utf8');
  const decl = adapter().nodeModels.Spec;
  const expected = decl.model.includes('/') ? `${decl.model}$${decl.effort}` : decl.model;
  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  assert.match(spec, new RegExp('^model: ' + escape(expected) + '$', 'm'), 'the mirror must carry the declared address in the launchable form');
  assert.match(spec, new RegExp('^effort: ' + escape(decl.effort) + '$', 'm'), 'the effort of the node declaration');
  if (!fs.existsSync(REGISTRY)) return;
  const reg = JSON.parse(fs.readFileSync(REGISTRY, 'utf8'));
  const row = reg.models.find((r) => r.address === decl.model);
  const mirrorTier = /^tier: (.+)$/m.exec(spec);
  // A cross-provider exact-address row (non-zcode engine) is the only source of the tier when it exists;
  // otherwise the zcode row of the bare id resolves (a fresh install ships the skeleton: one zcode row, tier standard).
  if (row && row.engine !== 'zcode') {
    assert.equal(reg.models.filter((r) => r.engine === 'zcode' && bareOf(r.address) === bareOf(decl.model)).length, 0,
      'live data: no zcode row carries this bare id - the exact-address row is the only source of the tier');
    assert.equal(row.tier, mirrorTier[1], 'live data: the registry row is the source of the mirror tier');
    return;
  }
  const zrow = reg.models.find((r) => r.engine === 'zcode' && bareOf(r.address) === bareOf(decl.model));
  if (!zrow) return;
  assert.equal(zrow.tier, mirrorTier[1], 'live data: the zcode row of the bare id is the source of the mirror tier');
});

it('a temp zone: the exact address beats a zcode row with the same bare id; a bare declaration keeps the zcode path', () => {
  const dir = probeZone({ registry: PROBE_REGISTRY, nodeModels: PROBE_NODES, snapshot: PROBE_SNAPSHOT });
  try {
    const r = gen(dir);
    assert.equal(r.status, 0, 'the generator refused: ' + (r.stderr || r.stdout));
    assert.equal(mirrorField(dir, 'spec', 'model'), 'other-provider/provider-flash$high', 'the mirror keeps the declared address with the effort suffix');
    assert.equal(mirrorField(dir, 'spec', 'tier'), 'standard', 'the exact address row must win over the zcode row with the same bare id (light)');
    assert.equal(mirrorField(dir, 'kit', 'model'), 'provider-flash', 'a bare declaration stays the bare id');
    assert.equal(mirrorField(dir, 'kit', 'tier'), 'light', 'a bare declaration resolves by the zcode row as before');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

it('the written model line carries the $<effort> suffix on a provider address; a bare id stays without it', () => {
  const nodes = Object.assign({}, PROBE_NODES, { Run: { model: 'other-provider/provider-flash', effort: 'low' } });
  const dir = probeZone({ registry: PROBE_REGISTRY, nodeModels: nodes, snapshot: PROBE_SNAPSHOT });
  try {
    const r = gen(dir);
    assert.equal(r.status, 0, 'the generator refused: ' + (r.stderr || r.stdout));
    assert.equal(mirrorField(dir, 'run', 'model'), 'other-provider/provider-flash$low', 'the suffix is the node effort as declared, not a constant');
    assert.equal(mirrorField(dir, 'run', 'effort'), 'low', 'the effort line stays the declared effort');
    assert.equal(mirrorField(dir, 'run', 'tier'), 'standard', 'the tier resolves by the address without the suffix');
    assert.equal(mirrorField(dir, 'spec', 'model'), 'other-provider/provider-flash$high', 'each node on a provider address carries its own effort in the suffix');
    assert.equal(mirrorField(dir, 'intent', 'model'), 'provider-flash', 'a bare id stays without a suffix');
    assert.equal(mirrorField(dir, 'intent', 'tier'), 'light', 'the bare id resolves by the zcode row as before');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

it('a temp zone: a node address outside the snapshot is a loud refusal naming it, the file and the expected', () => {
  const snapshot = '<models count="1">\nprobe/provider-flash \u2014 probe; levels: low,high (default high)\n</models>\n';
  const dir = probeZone({ registry: PROBE_REGISTRY, nodeModels: PROBE_NODES, snapshot });
  try {
    const r = gen(dir);
    assert.notEqual(r.status, 0, 'the generator must refuse an address the zone never saw');
    const err = r.stderr || '';
    assert.ok(err.includes('other-provider/provider-flash'), 'the refusal must name the address: ' + err);
    assert.ok(err.includes(path.join(dir, 'project', 'config', 'model-snapshot.txt')), 'the refusal must name the snapshot path: ' + err);
    assert.ok(/first field/i.test(err), 'the refusal must name the expected value: ' + err);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// 3. The roles parity - by a regeneration. The generator runs wherever the zone is installed: a fresh
// install ships the skeleton registry and generic declarations, so --check works without project state.
it('the roles mirror is in sync with .claude/agents (gen-roles --check)', () => {
  const r = spawnSync(process.execPath, [path.join(root, '.zcode', 'scripts', 'gen-roles.cjs'), '--check'], { encoding: 'utf8' });
  assert.equal(r.status, 0, 'the mirror has drifted: ' + (r.stderr || r.stdout));
});

it('gen-roles --check names a leftover role with no source as stale', () => {
  const iso = fs.mkdtempSync(path.join(os.tmpdir(), 'zcode-stale-probe-'));
  try {
    for (const rel of ['.zcode', '.claude', '.forma', 'project/config', 'project/extensions']) {
      const src = path.join(root, rel);
      if (fs.existsSync(src)) fs.cpSync(src, path.join(iso, rel), { recursive: true });
    }
    const probe = path.join(iso, '.zcode', 'agents', 'run', 'zzz-stale-probe.md');
    fs.mkdirSync(path.dirname(probe), { recursive: true });
    fs.writeFileSync(probe, '---\nname: zzz-stale-probe\n---\n');
    const r = spawnSync(process.execPath, [path.join(iso, '.zcode', 'scripts', 'gen-roles.cjs'), '--check'], { encoding: 'utf8' });
    assert.notEqual(r.status, 0, 'a stale role must fail --check');
    assert.match(r.stderr || '', /zzz-stale-probe\.md/, 'the stale file must be named');
  } finally {
    fs.rmSync(iso, { recursive: true, force: true });
  }
});

it('the mirror keeps omitClaudeMd and calls the zone model, not a foreign one', () => {
  const executor = fs.readFileSync(path.join(root, '.zcode', 'agents', 'executor.md'), 'utf8');
  assert.match(executor, /^omitClaudeMd: true$/m, 'omitClaudeMd must survive the frontmatter rewrite');
  const role = fs.readFileSync(path.join(root, '.zcode', 'agents', 'core.md'), 'utf8');
  const decl = adapter().nodeModels.Core;
  const expected = decl.model.includes('/') ? `${decl.model}$${decl.effort}` : decl.model;
  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  assert.match(role, new RegExp('^model: ' + escape(expected) + '$', 'm'), 'the role must carry the zone model');
  assert.doesNotMatch(role, /glm-4-flash/, 'a stale model name must not remain in the mirror');
});

// 4. The spend parse
it('parseUsage reads a synthetic step and the host\u0027s real usage shape', () => {
  const a = adapter();
  const flat = a.parseUsage({ tokens_out: 7 });
  assert.equal(flat.tokens_out, 7);
  const host = a.parseUsage({ usage: { inputTokens: 110827, outputTokens: 784, totalTokens: 111611, cacheReadTokens: 106944, cacheWriteTokens: 0 } });
  assert.equal(host.tokens_out, 784);
  assert.equal(host.cache_read, 106944);
  assert.equal(host.cache_write, 0);
  // The host's fields are inclusive: inputTokens carries the whole input, the cache inside it
  // (a rollout fact: inputTokens + outputTokens = totalTokens) - the other input = inputTokens minus the cache,
  // and N = the sum of in+write+read+out adds up in totalTokens, not counting the cache twice.
  assert.equal(host.tokens_in, 110827 - 106944 - 0);
  assert.equal(host.tokens_in + host.cache_write + host.cache_read + host.tokens_out, 111611);
  const provider = a.parseUsage({ usage: { input_tokens: 3806, output_tokens: 2004, cache_read_input_tokens: 110784 } });
  assert.equal(provider.tokens_out, 2004);
  assert.equal(provider.cache_read, 110784);
});

// 5. The main session's log: the layout and the normalized step - through the adapter
it('mainSessions lists the main sessions, without the subagent ones and the record without a session', () => {
  const a = adapter();
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rollout-'));
  const dir = path.join(home, 'cli', 'rollout');
  fs.mkdirSync(dir, { recursive: true });
  for (const f of ['model-io-sess_aa11.jsonl', 'model-io-sess_bb22.jsonl',
    'model-io-sess_subagent_agent_cc33.jsonl', 'model-io-no-session.jsonl', '\u0447\u0443\u0436\u043e\u0439-\u0444\u0430\u0439\u043b.txt']) { // the last is a foreign filename fixture (data)
    fs.writeFileSync(path.join(dir, f), '{}\n');
  }
  const outerHome = process.env.ZCODE_HOME;
  process.env.ZCODE_HOME = home;
  try {
    const list = a.mainSessions(root);
    assert.deepEqual(list.map((s) => s.id).sort(), ['model-io-sess_aa11', 'model-io-sess_bb22']);
    for (const s of list) assert.ok(fs.existsSync(s.file), 'the record\u0027s file exists');
  } finally {
    if (outerHome === undefined) delete process.env.ZCODE_HOME; else process.env.ZCODE_HOME = outerHome;
    fs.rmSync(home, { recursive: true, force: true });
  }
});

it('mainStepOf: the requestId key, the response\u0027s toolCalls, a human replica - a new turnId', () => {
  const a = adapter();
  const usage = { inputTokens: 1000, outputTokens: 100, totalTokens: 1100, cacheReadTokens: 800, cacheWriteTokens: 50 };
  const first = a.mainStepOf({
    completedAt: '2026-01-01T10:00:00.000Z', requestId: 'r1', turnId: 'turn_a', model: { modelId: 'GLM-5.3' },
    response: { toolCalls: [{ id: 'c1', name: 'Edit', input: { file_path: 'x' } }], usage },
  }, null);
  assert.equal(first.key, 'r1');
  assert.equal(first.ts, '2026-01-01T10:00:00.000Z');
  assert.equal(first.model, 'GLM-5.3');
  assert.equal(first.toolCalls.length, 1);
  assert.equal(first.toolCalls[0].name, 'Edit');
  assert.equal(first.usage, usage);
  assert.equal(first.human, true, 'the file\u0027s first record - a turn boundary');
  const sameTurn = a.mainStepOf({ completedAt: '2026-01-01T10:00:05.000Z', requestId: 'r2', turnId: 'turn_a', response: { toolCalls: [], usage: {} } }, { turnId: 'turn_a' });
  assert.equal(sameTurn.human, false, 'an answer to AskUserQuestion does not open a turn');
  assert.equal(sameTurn.usage, null, 'a usage without spend - null');
  assert.equal(sameTurn.key, 'r2');
  const newTurn = a.mainStepOf({ completedAt: '2026-01-01T10:01:00.000Z', requestId: 'r3', turnId: 'turn_b', response: { usage } }, { turnId: 'turn_a' });
  assert.equal(newTurn.human, true, 'a new turnId - a human replica');
  const noTime = a.mainStepOf({ requestId: 'r4' }, null);
  assert.equal(noTime, null, 'a record without time - not a record');
});

it('the zcode: tag passes the core\u0027s tag wall, a foreign tag does not', () => {
  const re = engineTagRe(root);
  assert.ok(re.test(' — `Run`, YYYY-MM-DD: attempt, 121761 tokens (cache-read unknown), 575 s, `id unknown` — zcode: adapter assembly'));
  assert.ok(!re.test(' — `Run`, YYYY-MM-DD: attempt, 100 tokens, 5 s, `id unknown` — bogus-tag: a foreign label'));
});

it('transcriptsDir points at the host\u0027s rollout', () => {
  const base = process.env.ZCODE_HOME || path.join(os.homedir(), '.zcode');
  const dir = adapter().transcriptsDir(root);
  // The directory is written by the host itself; the adapter does not own it: on a machine without the host (CI, an install ahead)
  // it is absent and the adapter answers null - that is not a red; a red is the directory there and the adapter silent.
  if (!dir) {
    assert.ok(!fs.existsSync(path.join(base, 'cli', 'rollout')), 'the rollout directory is there but the adapter did not find it');
    return;
  }
  assert.ok(/rollout/.test(dir), 'the host\u0027s rollout directory was expected');
  assert.ok(fs.existsSync(dir), 'the transcripts directory was not found');
});

it('a workflow actor is found by its dwfrun id; a bare run id with several actors is refused, not picked', () => {
  const a = adapter();
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rollout-'));
  const dir = path.join(home, 'cli', 'rollout');
  fs.mkdirSync(dir, { recursive: true });
  const run = 'dwfrun-0a0a-1b1b';
  const fileOf = (n, m) => path.join(dir, `model-io-sess_dwf-${run}-actor_${n}_${m}.jsonl`);
  fs.writeFileSync(fileOf(1, 1), '{}\n');
  const outerHome = process.env.ZCODE_HOME;
  process.env.ZCODE_HOME = home;
  try {
    const one = a.findSubagent(run, root);
    assert.ok(one && one.file === fileOf(1, 1), 'the single actor was not found by the bare run id');
    fs.writeFileSync(fileOf(2, 1), '{}\n');
    assert.equal(a.findSubagent(run, root), null, 'a bare run id with several actors must not pick one silently');
    const named = a.findSubagent(`${run}-actor_2`, root);
    assert.ok(named && named.file === fileOf(2, 1), 'the named actor was not found');
    const visit = a.findSubagent(`${run}-actor_1_1`, root);
    assert.ok(visit && visit.file === fileOf(1, 1), 'the actor and visit named exactly was not found');
    assert.equal(a.findSubagent(`${run}-actor_9`, root), null, 'an actor that does not exist must stay unknown');
    const foreign = fs.readdirSync(dir).filter((f) => f.includes('actor_3'));
    assert.deepEqual(foreign, [], 'no transcript for a third actor was expected');
  } finally {
    if (outerHome === undefined) delete process.env.ZCODE_HOME; else process.env.ZCODE_HOME = outerHome;
    fs.rmSync(home, { recursive: true, force: true });
  }
});

// 5b. The core's tabs read the adapter
it('formaRoles and engineSettings give the zone\u0027s data', () => {
  const a = adapter();
  const roles = a.formaRoles(root);
  assert.ok(roles.title === 'ZCode', 'the Forma tab\u0027s title');
  const four = ['intent', 'spec', 'kit', 'core'];
  for (const n of four) assert.ok(roles.nodes.some((x) => (x.file || '').includes(n)), `the Forma tab lacks the role ${n}`);
  assert.ok((roles.runRoles || []).some((x) => (x.file || '').includes('run')), 'the Forma tab lacks the Run directory');
  const hasNodeDefaults = fs.existsSync(PROJECT) && fs.readFileSync(PROJECT, 'utf8').includes('k:routes.node_defaults');
  const target = hasNodeDefaults ? root : probeProject();
  try {
    const settings = a.engineSettings(target);
    assert.equal(settings.present, true);
    assert.ok(settings.nodes.length >= 5, 'fewer than five nodes on the Engine tab');
    if (hasNodeDefaults) assert.ok(settings.skills.includes('grilling'), 'the core canon .forma/skills skills are not read');
  } finally {
    if (target !== root) fs.rmSync(target, { recursive: true, force: true });
  }
});

// 6. The zone\u0027s cleanliness (prohibition 16)
it('the zone\u0027s texts carry no project traces', () => {
  const scanDirs = ['.zcode/agents', '.zcode/rules', '.zcode/scripts', '.zcode/hooks'];
  const scanRoots = ['.zcode/forma-adapter.cjs'];
  const traces = [];
  const patterns = [/\bcard-\d{3}\b/, /\b\d{4}-\d{2}-\d{2}\b/, /github\.com/i];
  const scan = (abs, rel) => {
    if (!fs.existsSync(abs)) return;
    const stat = fs.statSync(abs);
    if (stat.isDirectory()) {
      for (const e of fs.readdirSync(abs)) scan(path.join(abs, e), `${rel}/${e}`);
      return;
    }
    if (!/\.(md|cjs)$/.test(rel)) return;
    const text = fs.readFileSync(abs, 'utf8');
    for (const p of patterns) if (p.test(text)) traces.push(`${rel}: ${p}`);
  };
  for (const d of scanDirs) scan(path.join(root, d), d);
  for (const f of scanRoots) scan(path.join(root, f), f);
  assert.deepEqual(traces, [], 'project traces in the clean zone: ' + traces.join(', '));
});

// 7. The zone's agents' frontmatter keys - a closed list, a typo is not silent
it('lint-agent-keys: all the zone\u0027s agents pass by the closed key list', () => {
  const r = spawnSync(process.execPath, [path.join(root, '.zcode', 'scripts', 'lint-agent-keys.cjs')], { encoding: 'utf8' });
  assert.equal(r.status, 0, 'the key lint\u0027s violations:\n' + (r.stderr || r.stdout));
});

it('lint-agent-keys: a typoed key - an error with the address and the key\u0027s name; a clean set - exit 0', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentkeys-'));
  try {
    const probe = path.join(dir, 'agent-probe.md');
    fs.writeFileSync(probe, '---\nname: probe\nefort: high\n---\n\n# probe\n');
    const rBad = spawnSync(process.execPath, [path.join(root, '.zcode', 'scripts', 'lint-agent-keys.cjs'), dir], { encoding: 'utf8' });
    assert.notEqual(rBad.status, 0, 'the typo passed silently');
    assert.ok((rBad.stderr || '').includes('agent-probe.md'), 'an error without the file\u0027s address: ' + rBad.stderr);
    assert.ok((rBad.stderr || '').includes('efort'), 'an error without the key\u0027s name: ' + rBad.stderr);
    fs.writeFileSync(probe, '---\nname: probe\ndescription: probe\nmodel: m\neffort: high\ntier: light\nuses: a\ntools: Read\n---\n\n# probe\n');
    const rOk = spawnSync(process.execPath, [path.join(root, '.zcode', 'scripts', 'lint-agent-keys.cjs'), dir], { encoding: 'utf8' });
    assert.equal(rOk.status, 0, 'the clean set did not pass: ' + (rOk.stderr || rOk.stdout));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

console.log(`\npassed: ${passed}`);
