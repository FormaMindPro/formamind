#!/usr/bin/env node
'use strict';
/**
 * The engine tabs on the "Form": one tab per adapter with the `formaRoles` field.
 * The root is temporary, the adapters are fake.
 *   node .forma/dashboard/forma-tabs.test.cjs
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readFormaCatalog } = require('./data/forma.cjs');
const { parseToml, readTomlCatalog, readMdCatalog } = require('./lib/forma-roles.cjs');

let passed = 0;
const it = (name, fn) => { fn(); passed += 1; console.log('ok  ' + name); };

function fakeRoot(adapters) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-tabs-'));
  for (const [dir, body] of Object.entries(adapters)) {
    fs.mkdirSync(path.join(root, dir), { recursive: true });
    fs.writeFileSync(path.join(root, dir, 'forma-adapter.cjs'), body);
  }
  return root;
}
const ok = (engine, title) => `module.exports = { engine: '${engine}', formaRoles: () => ({ title: '${title}', nodes: [], runRoles: [] }) };`;

it('three adapters -> three tabs, ordered by the adapter directory, without the first by name', () => {
  const root = fakeRoot({ '.a': ok('eng-a', 'A'), '.b': ok('claude-code', 'B'), '.c': ok('eng-c', 'C') });
  const tabs = readFormaCatalog(root).engines;
  assert.deepEqual(tabs.map((t) => t.engine), ['eng-a', 'claude-code', 'eng-c']);
});

it('the adapter removed -> two tabs', () => {
  const root = fakeRoot({ '.a': ok('eng-a', 'A'), '.c': ok('eng-c', 'C') });
  assert.equal(readFormaCatalog(root).engines.length, 2);
});

it('an adapter without formaRoles gets no tab', () => {
  const root = fakeRoot({ '.a': "module.exports = { engine: 'eng-a' };" });
  assert.equal(readFormaCatalog(root).engines.length, 0);
});

it('an adapter whose formaRoles throws is skipped; the rest live on', () => {
  const root = fakeRoot({ '.a': "module.exports = { engine: 'x', formaRoles: () => { throw new Error('boom'); } };", '.c': ok('eng-c', 'C') });
  assert.deepEqual(readFormaCatalog(root).engines.map((t) => t.engine), ['eng-c']);
});

it('toml: the top-level values, a multiline string is skipped', () => {
  const { top, tables } = parseToml('name = "kit"\nmodel = "m-1" # c\nmodel_reasoning_effort = "medium"\ndeveloper_instructions = """\nmodel = "bad"\n"""\n[mcp_servers.site]\nurl = "x"\n');
  assert.equal(top.model, 'm-1');
  assert.equal(top.model_reasoning_effort, 'medium');
  assert.deepEqual(tables, ['mcp_servers.site']);
});

it('Codex: the nodes from toml, Run has one role and a note about the directory', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-toml-'));
  fs.mkdirSync(path.join(root, 'ag'));
  for (const n of ['kit', 'run']) fs.writeFileSync(path.join(root, 'ag', n + '.toml'), `name = "${n}"\nmodel = "m-${n}"\nmodel_reasoning_effort = "low"\n`);
  const cat = readTomlCatalog(root, { title: 'T', agentsDir: 'ag' });
  assert.deepEqual(cat.nodes.map((n) => n.name), ['Kit', 'Run']);
  assert.equal(cat.runRoles.length, 1);
  assert.equal(cat.runRoles[0].model, 'm-run');
  assert.equal(cat.runNote.key, 'fm.runNote.single');
});

it('no roles directory -> rolesMissing, not a crash', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-none-'));
  assert.equal(readTomlCatalog(root, { title: 'T', agentsDir: 'x' }).rolesMissing, true);
  assert.equal(readMdCatalog(root, { title: 'T', rolesDir: 'x', mcpFiles: [] }).rolesMissing, true);
});

it('Forma -> Skills UI: precedence banner, KPI counts, 3 sections, badges, consumer filter, and modal', () => {
  const vm = require('node:vm');
  const jsPath = path.join(__dirname, 'web', 'js', 'v3-graphs-goals-forma.js');
  const code = fs.readFileSync(jsPath, 'utf8');
  const ctx = {
    window: {},
    console,
    setTimeout,
    clearTimeout,
    FORMA_I18N: { lang: 'en', t: (_k, fb) => fb },
  };
  ctx.globalThis = ctx.window;
  ctx.window.FORMA_I18N = ctx.FORMA_I18N;
  vm.runInNewContext(code, ctx, { filename: 'v3-graphs-goals-forma.js' });

  const ui = ctx.window.FORMA_V3_SKILLS_UI;
  assert.ok(ui && typeof ui.renderFormaSkills === 'function', 'FORMA_V3_SKILLS_UI.renderFormaSkills exported');
  assert.ok(typeof ui.buildSkillModalParts === 'function', 'FORMA_V3_SKILLS_UI.buildSkillModalParts exported');

  const sampleForma = {
    skillsPolicy: {
      precedence: ['project', 'core', 'harness'],
      shadowingPolicy: 'warn_and_protect_core',
      overriddenCount: 1,
      layers: {
        core: { path: '.forma/skills', count: 1 },
        project: { path: 'project/skills', count: 2 },
        harness: { path: '~/.agents/skills', readOnly: true, count: 2 },
      },
    },
    skills: [
      {
        id: 'forma-core-skill',
        name: 'forma-core-skill',
        source: 'core',
        path: '.forma/skills/forma-core-skill/SKILL.md',
        description: 'Protected core protocol skill',
        rolesCount: 2,
        roles: ['spec', 'kit'],
        consumers: ['nodes'],
        mirrors: ['claude', 'gemini'],
        protected: true,
        readOnly: false,
        adapterOnly: false,
        harnessOrigin: null,
        overrides: [],
        shadowedBy: null,
        headings: ['Usage', 'Rules'],
        excerpt: 'Core protocol instructions.',
      },
      {
        id: 'shared-tool',
        name: 'shared-tool',
        source: 'project',
        path: 'project/skills/shared-tool/SKILL.md',
        description: 'Project override of harness skill',
        rolesCount: 1,
        roles: ['run-builder'],
        consumers: ['runners'],
        mirrors: ['claude'],
        protected: false,
        readOnly: false,
        adapterOnly: false,
        harnessOrigin: null,
        overrides: ['harness'],
        shadowedBy: null,
        headings: ['Overview'],
        excerpt: 'Project custom instructions.',
      },
      {
        id: 'orphan-adapter-skill',
        name: 'orphan-adapter-skill',
        source: 'project',
        path: '.claude/skills/orphan-adapter-skill/SKILL.md',
        description: 'Adapter-only skill warning',
        rolesCount: 0,
        roles: [],
        consumers: ['runners'],
        mirrors: ['claude'],
        protected: false,
        readOnly: false,
        adapterOnly: true,
        harnessOrigin: null,
        overrides: [],
        shadowedBy: null,
        headings: [],
        excerpt: '',
      },
      {
        id: 'shared-tool',
        name: 'shared-tool',
        source: 'harness',
        path: '~/.agents/skills/shared-tool/SKILL.md',
        description: 'Global harness skill shadowed by project',
        rolesCount: 0,
        roles: [],
        consumers: ['intent'],
        mirrors: [],
        protected: false,
        readOnly: true,
        adapterOnly: false,
        harnessOrigin: '~/.agents/skills',
        overrides: [],
        shadowedBy: 'project',
        headings: ['Global'],
        excerpt: 'Global harness excerpt.',
      },
      {
        id: 'ide-helper',
        name: 'ide-helper',
        source: 'harness',
        path: '~/.gemini/config/skills/ide-helper/SKILL.md',
        description: 'Global IDE helper skill',
        rolesCount: 0,
        roles: [],
        consumers: ['intent'],
        mirrors: [],
        protected: false,
        readOnly: true,
        adapterOnly: false,
        harnessOrigin: '~/.gemini/config/skills',
        overrides: [],
        shadowedBy: null,
        headings: [],
        excerpt: 'IDE helper excerpt.',
      },
    ],
  };

  // Default view: all layers, all consumers
  ui.setUiState({ skillFilter: 'all', skillConsumer: 'all', skillSearch: '' });
  const htmlAll = ui.renderFormaSkills(sampleForma);
  assert.match(htmlAll, /data-sk-policy="1"/, 'precedence banner rendered');
  assert.match(htmlAll, /project\/skills\//, 'precedence chain mentions project/skills/');
  assert.match(htmlAll, /\.forma\/skills\//, 'precedence chain mentions .forma/skills/');
  assert.match(htmlAll, /1 overrides/, 'collision counter rendered in banner');
  assert.match(htmlAll, /data-sk-flt="all"[\s\S]*?>5</, 'KPI All shows 5');
  assert.match(htmlAll, /data-sk-flt="core"[\s\S]*?>1</, 'KPI Core shows 1');
  assert.match(htmlAll, /data-sk-flt="project"[\s\S]*?>2</, 'KPI Project shows 2');
  assert.match(htmlAll, /data-sk-flt="harness"[\s\S]*?>2</, 'KPI Harness shows 2');
  assert.match(htmlAll, /data-sk-cons="all"/, 'consumer pill All');
  assert.match(htmlAll, /data-sk-cons="intent"/, 'consumer pill Intent');
  assert.match(htmlAll, /data-sk-cons="nodes"/, 'consumer pill Nodes');
  assert.match(htmlAll, /data-sk-cons="runners"/, 'consumer pill Runners');
  assert.match(htmlAll, /data-sk-section="core"/, 'Core section rendered');
  assert.match(htmlAll, /data-sk-section="project"/, 'Project section rendered');
  assert.match(htmlAll, /data-sk-section="harness"/, 'Harness section rendered');
  assert.match(htmlAll, /protected/, 'protected badge rendered');
  assert.match(htmlAll, /overrides harness/, 'overrides badge rendered');
  assert.match(htmlAll, /adapter-only/, 'adapterOnly warning badge rendered');
  assert.match(htmlAll, /shadowed by project/, 'shadowedBy badge rendered');
  assert.match(htmlAll, /is-shadowed/, 'shadowed harness card gets muted class');
  assert.match(htmlAll, /~\/\.agents\/skills/, 'harnessOrigin rendered');
  assert.match(htmlAll, /data-open-skill="shared-tool" data-open-skill-src="project"/, 'disambiguated project collision card');
  assert.match(htmlAll, /data-open-skill="shared-tool" data-open-skill-src="harness"/, 'disambiguated harness collision card');

  // Consumer filter: nodes -> only forma-core-skill matches
  ui.setUiState({ skillFilter: 'all', skillConsumer: 'nodes', skillSearch: '' });
  const htmlNodes = ui.renderFormaSkills(sampleForma);
  assert.match(htmlNodes, /forma-core-skill/, 'nodes consumer includes core node skill');
  assert.doesNotMatch(htmlNodes, /ide-helper/, 'nodes consumer excludes harness-only skill');
  assert.doesNotMatch(htmlNodes, /orphan-adapter-skill/, 'nodes consumer excludes runner-only skill');

  // Layer filter: harness -> only harness section rendered
  ui.setUiState({ skillFilter: 'harness', skillConsumer: 'all', skillSearch: '' });
  const htmlHarness = ui.renderFormaSkills(sampleForma);
  assert.doesNotMatch(htmlHarness, /data-sk-section="core"/, 'Core section hidden when filtered to harness');
  assert.doesNotMatch(htmlHarness, /data-sk-section="project"/, 'Project section hidden when filtered to harness');
  assert.match(htmlHarness, /data-sk-section="harness"/, 'Harness section visible');

  // Modal parts: verify layer, policy, protected, overrides/shadowedBy, harnessOrigin, consumers, mirrors, roles, headings, excerpt
  const modalCore = ui.buildSkillModalParts(sampleForma.skills[0], sampleForma.skillsPolicy);
  assert.match(modalCore.headHtml, /protected/, 'modal header shows protected');
  assert.match(modalCore.bodyHtml, /warn_and_protect_core/, 'modal body shows shadowingPolicy');
  assert.match(modalCore.bodyHtml, /claude/, 'modal body shows mirrors');
  assert.match(modalCore.bodyHtml, /spec/, 'modal body shows bound roles');
  assert.match(modalCore.bodyHtml, /Usage/, 'modal body shows headings');
  assert.match(modalCore.bodyHtml, /Core protocol instructions\./, 'modal body shows excerpt');

  const modalHarness = ui.buildSkillModalParts(sampleForma.skills[3], sampleForma.skillsPolicy);
  assert.match(modalHarness.headHtml, /read-only/, 'harness modal header shows read-only');
  assert.match(modalHarness.bodyHtml, /~\/\.agents\/skills/, 'harness modal shows harnessOrigin');
  assert.match(modalHarness.bodyHtml, /shadowed by project/, 'harness modal shows shadowedBy');
  assert.match(modalHarness.bodyHtml, /Intent/, 'harness modal shows consumers');
});

console.log(`\n${passed} passed`);
