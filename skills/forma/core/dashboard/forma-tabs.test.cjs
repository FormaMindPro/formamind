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

it('Forma -> Tree UI: organic 2D map, live v0.1.7 counts, 6 filter chips, 16 on-demand leaves, Run readsLaw accuracy, inspector & legend (no structure subtab)', () => {
  const vm = require('node:vm');
  const { buildFormaTreeModel } = require('./data/forma-tree-model.cjs');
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

  const treeUi = ctx.window.FORMA_V3_TREE_UI;
  assert.ok(treeUi && typeof treeUi.renderFormaTree === 'function', 'FORMA_V3_TREE_UI.renderFormaTree exported');
  assert.ok(typeof treeUi.wireFormaTree === 'function', 'FORMA_V3_TREE_UI.wireFormaTree exported');
  assert.equal(ctx.window.FORMA_V3_STRUCTURE_UI, undefined, 'redundant structure subtab UI removed');

  const model = buildFormaTreeModel(path.join(__dirname, '../..'));
  const driftedModel = Object.assign({}, model, {
    meta: Object.assign({}, model.meta, { versionDrift: true, protocolVersion: '0.1.7', manifestVersion: '0.1.6' }),
  });

  // Default overview state (nothing selected)
  treeUi.setUiState({ treeFilter: 'all', treeSearch: '', treeSelected: null });
  const htmlOverview = treeUi.renderFormaTree({ treeModel: driftedModel }, []);
  assert.match(htmlOverview, /id="v3ft-root"/, 'organic v3ft-root container rendered');
  assert.match(htmlOverview, /data-ftree-drift="1"/, 'versionDrift warning badge rendered');
  assert.match(htmlOverview, /protocol v0\.1\.7 vs manifest v0\.1\.6/, 'drift badge shows both versions');
  assert.match(htmlOverview, /data-ft-filter="all"/, 'all filter chip present');
  assert.match(htmlOverview, /data-ft-filter="startup"/, 'startup filter chip present');
  assert.match(htmlOverview, /data-ft-filter="solo"/, 'solo filter chip present');
  assert.match(htmlOverview, /data-ft-filter="flow"/, 'flow filter chip present');
  assert.match(htmlOverview, /data-ft-filter="helpers"/, 'helpers filter chip present');
  assert.match(htmlOverview, /data-ft-filter="lazy"/, 'lazy filter chip present');
  assert.doesNotMatch(htmlOverview, /data-ft-filter="rename"/, 'obsolete rename chip removed');
  assert.match(htmlOverview, /viewBox="0 0 2400 1520"/, '2400x1520 organic SVG world rendered');
  assert.match(htmlOverview, /16 ON-DEMAND LEAVES/, 'live 16 on-demand leaves zone label rendered');
  assert.match(htmlOverview, /On-demand principle/, 'friendly default inspector rendered');
  assert.match(htmlOverview, /class="ft2-legend"/, 'bottom legend rendered');
  assert.doesNotMatch(htmlOverview, /\[object Object\]/, 'never renders [object Object]');

  // Selected Run node must show omitClaudeMd + Core Execution Law accuracy
  treeUi.setUiState({ treeFilter: 'all', treeSearch: '', treeSelected: 'n-run' });
  const htmlRun = treeUi.renderFormaTree({ treeModel: model }, []);
  assert.match(htmlRun, /No \(omitClaudeMd \+ Core Execution Law\)/, 'Run readsLaw reflects v0.1.7 accuracy');
  assert.match(htmlRun, /data-forma-jump="nodes"/, 'CTA button jumps to live Nodes 5+5 subtab');
  assert.match(htmlRun, /formamind\.pro\/docs-category\/channels\//, 'secondary docs link present');

  // Verify live graph contains exactly 16 on-demand leaves and zero overlapping leaf coordinates
  const graph = treeUi.buildOrganicGraph({ treeModel: model }, []);
  const leaves = graph.cards.filter((c) => c.type === 'leaf');
  assert.equal(leaves.length, 16, '16 live on-demand leaves built from treeModel');
  const coordSet = new Set(leaves.map((l) => l.x + ':' + l.y));
  assert.equal(coordSet.size, leaves.length, 'every on-demand leaf has a unique coordinate');

  // Graceful fallback when treeModel is absent
  treeUi.setUiState({ treeFilter: 'all', treeSearch: '', treeSelected: null });
  const htmlFallback = treeUi.renderFormaTree({}, [{ id: 'Intent', name: 'Intent', model: 'm' }]);
  assert.match(htmlFallback, /Live treeModel unavailable/, 'fallback note shown without treeModel');
});

it('Forma -> Tree UI: engine switcher adapts r-engine8, startup lines, zone paths, hooks count, skips switchOnly, and supports RU localization', () => {
  const vm = require('node:vm');
  const { buildFormaTreeModel } = require('./data/forma-tree-model.cjs');
  const jsPath = path.join(__dirname, 'web', 'js', 'v3-graphs-goals-forma.js');
  const code = fs.readFileSync(jsPath, 'utf8');
  const model = buildFormaTreeModel(path.join(__dirname, '../..'));

  function makeCtx(lang) {
    const dict = lang === 'ru'
      ? JSON.parse(fs.readFileSync(path.join(__dirname, 'locales', 'ru.json'), 'utf8'))
      : JSON.parse(fs.readFileSync(path.join(__dirname, 'locales', 'en.json'), 'utf8'));
    const ctx = {
      window: {},
      console,
      setTimeout,
      clearTimeout,
      document: { documentElement: { lang } },
      FORMA_I18N: {
        lang,
        t: (k, fb, vars) => {
          let s = Object.prototype.hasOwnProperty.call(dict, k) ? dict[k] : (fb !== undefined ? fb : k);
          if (vars) s = s.replace(/\{(\w+)\}/g, (m, key) => (Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : m));
          return s;
        },
      },
    };
    ctx.globalThis = ctx.window;
    ctx.window.document = ctx.document;
    ctx.window.FORMA_I18N = ctx.FORMA_I18N;
    ctx.window.v3t = ctx.FORMA_I18N.t;
    vm.runInNewContext(code, ctx, { filename: 'v3-graphs-goals-forma.js' });
    return ctx.window.FORMA_V3_TREE_UI;
  }

  const uiEn = makeCtx('en');
  const engines = uiEn.listTreeEngines(model);
  const engineIds = engines.map((e) => e.id);
  assert.ok(engineIds.includes('claude'), 'claude listed');
  assert.ok(engineIds.includes('gemini'), 'gemini listed');
  assert.ok(engineIds.includes('opencode'), 'opencode listed');
  assert.ok(!engineIds.includes('kimi'), 'switchOnly kimi skipped');

  // Switch to Claude Code
  const gClaude = uiEn.buildOrganicGraph({ treeModel: model }, [], 'claude');
  assert.equal(gClaude.byId['r-engine8'].title, 'claude-8.md');
  assert.equal(gClaude.byId['r-engine8'].path, '.claude/rules/claude-8.md');
  assert.equal(gClaude.byId['r-engine8'].lines, model.meta.installedStartupByEngine.claude.rule8Lines);
  assert.equal(gClaude.counts.startupLines, model.meta.installedStartupByEngine.claude.totalLines);
  assert.equal(gClaude.byId['n-intent'].path, '.claude/agents/intent.md');
  assert.equal(gClaude.byId['n-run'].path, '.claude/agents/run.md');
  assert.equal(gClaude.byId['h-broker'].path, '.claude/agents/broker.md');
  const claudeLeaf = gClaude.cards.find((c) => c.type === 'leaf' && c.title === 'intent-session-start.md');
  assert.ok(claudeLeaf, 'claude leaf intent-session-start.md present');
  assert.equal(claudeLeaf.path, '.claude/agents/on-demand/intent-session-start.md');
  assert.match(gClaude.byId['lz-hooks'].title, /\+ 27 hooks/);
  assert.match(gClaude.byId['lz-hooks'].path, /^\.claude, /);

  // Switch to Gemini (Antigravity)
  const gGemini = uiEn.buildOrganicGraph({ treeModel: model }, [], 'gemini');
  assert.equal(gGemini.byId['r-engine8'].title, 'gemini-8.md');
  assert.equal(gGemini.byId['r-engine8'].path, '.agents/rules/gemini-8.md');
  assert.equal(gGemini.counts.startupLines, model.meta.installedStartupByEngine.gemini.totalLines);
  assert.equal(gGemini.byId['n-intent'].path, '.agents/plugins/forma/agents/intent.md');
  assert.equal(gGemini.byId['h-plumb'].path, '.agents/plugins/forma/agents/plumb.md');
  const geminiLeaf = gGemini.cards.find((c) => c.type === 'leaf' && c.title === 'intent-session-start.md');
  assert.ok(geminiLeaf, 'gemini leaf intent-session-start.md present');
  assert.equal(geminiLeaf.path, '.agents/plugins/forma/agents/on-demand/intent-session-start.md');
  assert.match(gGemini.byId['lz-hooks'].title, /\+ 12 hooks/);

  // Switch to OpenCode Harness
  const gOpenCode = uiEn.buildOrganicGraph({ treeModel: model }, [], 'opencode');
  assert.equal(gOpenCode.byId['r-engine8'].title, 'opencode-8.md');
  assert.equal(gOpenCode.byId['r-engine8'].path, '.opencode/rules/opencode-8.md');
  assert.equal(gOpenCode.counts.startupLines, model.meta.installedStartupByEngine.opencode.totalLines);
  assert.equal(gOpenCode.byId['n-spec'].path, '.opencode/agents/spec.md');
  assert.match(gOpenCode.byId['lz-hooks'].title, /\+ 1 hooks/);

  // Render selector HTML and verify active selection + dormant suffix + startup chip
  uiEn.setUiState({ treeFilter: 'all', treeSearch: '', treeSelected: null, treeEngine: 'claude' });
  const htmlClaude = uiEn.renderFormaTree({ treeModel: model }, []);
  assert.match(htmlClaude, /class="ft2-engine-select" data-ft2-engine="1"/, 'engine select rendered');
  assert.match(htmlClaude, /<option value="claude" selected>Claude Code<\/option>/, 'claude selected');
  assert.match(htmlClaude, /Codex \(dormant\)/, 'dormant suffix shown');
  assert.match(htmlClaude, /Qoder \(dormant\)/, 'qoder dormant suffix shown');
  assert.doesNotMatch(htmlClaude, /value="kimi"/, 'kimi omitted from select');
  assert.match(htmlClaude, new RegExp(`~${model.meta.installedStartupByEngine.claude.totalLines} lines`), 'startup chip reflects claude totalLines');
  assert.match(htmlClaude, /\.claude\/agents\/intent\.md/, 'default inspector names claude intentPath');

  // Verify RU localization (readsLaw, AGENTS.md subtitle, Guards hooks pluralization)
  const uiRu = makeCtx('ru');
  uiRu.setUiState({ treeFilter: 'all', treeSearch: '', treeSelected: 'n-run', treeEngine: 'claude' });
  const htmlRu = uiRu.renderFormaTree({ treeModel: model }, []);
  assert.match(htmlRu, /\u0414\u0432\u0438\u0436\u043e\u043a:/, 'RU engine label rendered');
  assert.match(htmlRu, /\u041d\u0435\u0442 \(omitClaudeMd \+ Core Execution Law\)/, 'RU Run readsLaw localized');
  assert.match(htmlRu, /\u0415\u0434\u0438\u043d\u044b\u0439 \u0437\u0430\u043a\u043e\u043d/, 'RU AGENTS.md subtitle localized');
  assert.match(htmlRu, /27 \u0445\u0443\u043a\u043e\u0432/, 'RU Claude hooks pluralized');
  uiRu.setUiState({ treeEngine: 'zcode' });
  const htmlRuZcode = uiRu.renderFormaTree({ treeModel: model }, []);
  assert.match(htmlRuZcode, /3 \u0445\u0443\u043a\u0430/, 'RU ZCode hooks pluralized');
});

it('Forma -> Operator Phrases UI: renders 8 phrases, category filters, and copy buttons in EN & RU', () => {
  const vm = require('node:vm');
  const { buildOperatorPhrases } = require('./data/v3-forma-project.cjs');
  const jsPath = path.join(__dirname, 'web', 'js', 'v3-graphs-goals-forma.js');
  const code = fs.readFileSync(jsPath, 'utf8');
  const phrases = buildOperatorPhrases();
  assert.equal(phrases.length, 8, 'buildOperatorPhrases returns 8 canonical phrases');

  const makeUi = (lang) => {
    const ctx = {
      window: {},
      console,
      setTimeout,
      clearTimeout,
      FORMA_I18N: { lang, t: (_k, fb) => fb },
    };
    ctx.globalThis = ctx.window;
    ctx.window.FORMA_I18N = ctx.FORMA_I18N;
    vm.runInNewContext(code, ctx, { filename: 'v3-graphs-goals-forma.js' });
    return ctx.window.FORMA_V3_SKILLS_UI;
  };

  const uiEn = makeUi('en');
  assert.ok(typeof uiEn.renderFormaPhrases === 'function', 'FORMA_V3_SKILLS_UI.renderFormaPhrases exported');
  uiEn.setUiState({ phraseFilter: 'all', phraseSearch: '' });
  const htmlEn = uiEn.renderFormaPhrases({ operatorPhrases: phrases });
  assert.match(htmlEn, /data-phrase-flt="all"/, 'all category filter rendered');
  assert.match(htmlEn, /data-phrase-flt="audit"/, 'audit category filter rendered');
  assert.match(htmlEn, /data-phrase-flt="models"/, 'models category filter rendered');
  assert.match(htmlEn, /data-phrase-flt="safety"/, 'safety category filter rendered');
  assert.match(htmlEn, /data-phrase-flt="help"/, 'help category filter rendered');
  assert.equal((htmlEn.match(/data-copy-phrase=/g) || []).length, 8, '8 copy buttons rendered in EN');
  assert.match(htmlEn, /Enable through-line audit for this task/, 'EN trace-task phrase rendered');
  assert.match(htmlEn, /Disconnect sensors/, 'EN disconnect-sensors phrase rendered');

  const uiRu = makeUi('ru');
  uiRu.setUiState({ phraseFilter: 'all', phraseSearch: '' });
  const htmlRu = uiRu.renderFormaPhrases({ operatorPhrases: phrases });
  assert.equal((htmlRu.match(/data-copy-phrase=/g) || []).length, 8, '8 copy buttons rendered in RU');
  assert.match(htmlRu, /\u0412\u043a\u043b\u044e\u0447\u0438 \u0441\u043a\u0432\u043e\u0437\u043d\u043e\u0439 \u0430\u0443\u0434\u0438\u0442 \u043d\u0430 \u044d\u0442\u0443 \u0437\u0430\u0434\u0430\u0447\u0443/, 'RU trace-task phrase rendered');
  assert.match(htmlRu, /\u041e\u0442\u043a\u043b\u044e\u0447\u0438 \u0441\u0435\u043d\u0441\u043e\u0440\u0438\u043a\u0443/, 'RU disconnect-sensors phrase rendered');
});

console.log(`\n${passed} passed`);
