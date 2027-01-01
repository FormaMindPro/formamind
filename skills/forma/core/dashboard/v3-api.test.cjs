#!/usr/bin/env node
'use strict';
/**
 * Integration and contract test suite for Dashboard V3 API, static assets, i18n parity,
 * Prohibition 15 (.env secrecy), Prohibition 16 (clean zone / foreign workspace), and Prohibition 19 (ASCII).
 *   node .forma/dashboard/v3-api.test.cjs
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const net = require('net');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const v3State = require('./data/v3-state.cjs');
const v3FormaProject = require('./data/v3-forma-project.cjs');
const locations = require('./web/js/v3-locations.js');
const i18n = require('./lib/i18n.cjs');
const i18nCore = require('./web/js/i18n.js');

const DASH_DIR = __dirname;
const SKIP_COPY = (name) => name === '.cache' || name.endsWith('.log');

let passed = 0;
let failed = 0;
const pending = [];

const it = (name, fn) => {
  const ok = () => { passed += 1; console.log('ok  ' + name); };
  const fail = (err) => { failed += 1; console.error('FAIL  ' + name + '\n  ' + String((err && err.stack) || err)); };
  try {
    const res = fn();
    if (res && typeof res.then === 'function') pending.push(res.then(ok, fail));
    else ok();
  } catch (err) {
    fail(err);
  }
};

function copyTree(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (SKIP_COPY(entry.name)) continue;
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyTree(s, d);
    else fs.copyFileSync(s, d);
  }
}

function pickTmpBase() {
  const envTmp = process.env.FORMA_TEST_TMP;
  if (envTmp && fs.existsSync(envTmp)) return fs.realpathSync(envTmp);
  return fs.realpathSync(os.tmpdir());
}

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

function httpGet(port, reqPath) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1',
      port,
      method: 'GET',
      path: reqPath,
      headers: { Host: 'localhost:' + port },
    }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        resolve({
          status: res.statusCode,
          headers: res.headers,
          buf,
          text: buf.toString('utf8'),
        });
      });
    });
    req.on('error', reject);
    req.end();
  });
}

function waitExit(child, ms) {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null) return resolve();
    const t = setTimeout(resolve, ms);
    child.on('exit', () => { clearTimeout(t); resolve(); });
  });
}

function waitForServer(port, child, getErr, ms) {
  const deadline = Date.now() + ms;
  return new Promise((resolve, reject) => {
    const tick = async () => {
      if (child.exitCode !== null) {
        return reject(new Error('sandbox serve.js exited with code ' + child.exitCode + ': ' + getErr()));
      }
      try {
        const r = await httpGet(port, '/api/status');
        if (r.status === 200) return resolve(r);
      } catch { /* wait for bind */ }
      if (Date.now() >= deadline) {
        return reject(new Error('sandbox serve.js timeout after ' + ms + 'ms; stderr: ' + getErr()));
      }
      setTimeout(tick, 120);
    };
    tick();
  });
}

// ---------- foreign workspace fixture ----------

const CANARY_SECRET = 'CANARY_SECRET_DO_NOT_LEAK_918273645';

function createForeignFixture() {
  const tmpRoot = fs.mkdtempSync(path.join(pickTmpBase(), 'forma-v3-api-'));
  const proj = path.join(tmpRoot, 'alpha-studio');

  copyTree(DASH_DIR, path.join(proj, '.forma', 'dashboard'));
  const i18nSrc = path.resolve(DASH_DIR, '..', 'i18n');
  if (fs.existsSync(i18nSrc)) copyTree(i18nSrc, path.join(proj, '.forma', 'i18n'));

  const write = (rel, content) => {
    const full = path.join(proj, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  };

  write('PROJECT.md', [
    '# Alpha Studio',
    '',
    'k:attempts: 4',
    'k:volume: 5',
    'parallel: 2',
    '',
  ].join('\n'));

  write('.env', [
    'OPENAI_API_KEY=' + CANARY_SECRET,
    'ANTHROPIC_API_KEY=',
    '',
  ].join('\n'));

  write('project/config/models.json', JSON.stringify({
    preset: 'default',
    providers: {
      openai: { envKey: 'OPENAI_API_KEY' },
      anthropic: { envKey: 'ANTHROPIC_API_KEY' },
    },
    models: [
      { id: 'gpt-test', provider: 'openai', tier: 'standard', envKey: 'OPENAI_API_KEY' },
    ],
  }, null, 2));

  write('project/goals/goal-alpha/GOAL.md', [
    '# Goal Alpha',
    '',
    'Deliver the Alpha Studio widget catalog.',
    '',
  ].join('\n'));

  write('project/docs/00-overview.md', [
    '# Alpha Studio Overview',
    '',
    'Minimal foreign workspace documentation fixture.',
    '',
  ].join('\n'));

  const card1 = [
    '---',
    'id: "card-001-alpha-foundation"',
    'status: "done"',
    'priority: "high"',
    'assignee: "Core"',
    'epic: "7. Channels"',
    'labels: ["goal-alpha", "wave-1"]',
    '---',
    '# card-001 Alpha foundation',
    '',
    '## Task',
    '001 | code | Build foundation | check: echo ok | 4 | card-002',
    '',
    '## Kit',
    'Role: run-dev',
    'Skill: general',
    'Tool: node',
    'Access: src/',
    'Data: spec',
    'Model: gpt-test',
    '',
    '## History',
    '- Run: done (1200 tok, $0.01)',
    '',
    '## Result',
    'Foundation ready.',
    '',
  ].join('\n');

  const card2 = [
    '---',
    'id: "card-002-alpha-ui"',
    'status: "in-progress"',
    'priority: "medium"',
    'assignee: "Run"',
    'epic: "7. Channels"',
    'labels: ["goal-alpha", "wave-1", "from-card-001", "after-card-001"]',
    '---',
    '# card-002 Alpha UI',
    '',
    '## Task',
    '002 | ui | Build UI | check: echo ok | 4 | done',
    '',
    '## Kit',
    'Role: run-dev',
    'Skill: general',
    'Tool: node',
    'Access: ui/',
    'Data: spec',
    'Model: gpt-test',
    '',
    '## History',
    '',
    '## Result',
    '',
  ].join('\n');

  write('.devtool/features/card-001-alpha-foundation.md', card1);
  write('.devtool/features/card-002-alpha-ui.md', card2);
  write('.forma/living/plumb-events.jsonl', [
    JSON.stringify({ schema: 2, card: 'card-001', outcome: 'success', verdict: 'match', promptTokens: 1000, completionTokens: 100 }),
    JSON.stringify({ schema: 2, card: 'card-002', outcome: 'success', verdict: 'match', promptTokens: 1200, completionTokens: 200 }),
    JSON.stringify({ schema: 2, card: 'card-003', outcome: 'success', verdict: 'miss', promptTokens: 800, completionTokens: 150 }),
    JSON.stringify({ card: 'card-004', outcome: 'success', promptTokens: 500, completionTokens: 50 }),
    JSON.stringify({ schema: 2, card: '--help', outcome: 'error', verdict: null, promptTokens: null, completionTokens: null }),
  ].join('\n') + '\n');
  write('.forma/rules/guard-delete.cjs', "'use strict';\nmodule.exports = {};\n");
  write('.forma/rules/guard-delete.test.cjs', "'use strict';\n");
  write('.forma/rules/guard-matrix.json', '{}\n');
  write('.forma/rules/protected-paths.json', '{}\n');
  write('.forma/living/guard-events.jsonl', [
    JSON.stringify({ ts: '2026-01-01T00:00:00Z', engine: 'gemini', guard_id: 'guard-delete', action: 'pass', card: null, reason_code: 'allow' }),
    JSON.stringify({ ts: '2026-01-01T00:00:01Z', engine: 'gemini', guard_id: 'write-law', action: 'pass', card: null, reason_code: 'allow' }),
    JSON.stringify({ ts: '2026-01-01T00:00:02Z', engine: 'gemini', guard_id: 'write-law', action: 'allow', card: null, reason_code: 'allow' }),
    JSON.stringify({ ts: '2026-01-01T00:00:03Z', engine: 'forma-core', guard_id: 'guard-delete', action: 'block', card: null, reason_code: 'protected' }),
  ].join('\n') + '\n');
  fs.mkdirSync(path.join(proj, 'project', 'brief'), { recursive: true });
  fs.mkdirSync(path.join(proj, '.forma', 'manual'), { recursive: true });
  fs.mkdirSync(path.join(proj, '.forma', 'living'), { recursive: true });

  return { tmpRoot, proj };
}

// ---------- static & unit checks ----------

it('v3-locations: ancient & future registered, i18n keys exist in en & ru, assets exist on disk', () => {
  const en = i18n.readDict('en');
  const ru = i18n.readDict('ru');
  const list = locations.list();
  assert.ok(list.length >= 2, 'at least 2 city locations');
  const ids = list.map((l) => l.id);
  assert.ok(ids.includes('ancient') && ids.includes('future'));
  for (const loc of list) {
    assert.ok(loc.nameKey in en, 'missing en key: ' + loc.nameKey);
    assert.ok(loc.nameKey in ru, 'missing ru key: ' + loc.nameKey);
    assert.ok(loc.descKey in en, 'missing en key: ' + loc.descKey);
    assert.ok(loc.descKey in ru, 'missing ru key: ' + loc.descKey);
    assert.ok(fs.existsSync(path.join(DASH_DIR, loc.src)), 'missing asset: ' + loc.src);
  }
});

it('locales en/ru: 100% parity on v3.* keys and clean translation across all v3 namespaces', () => {
  const en = i18n.readDict('en');
  const ru = i18n.readDict('ru');
  const enV3 = Object.keys(en).filter((k) => k.startsWith('v3.')).sort();
  const ruV3 = Object.keys(ru).filter((k) => k.startsWith('v3.')).sort();
  assert.ok(enV3.length >= 900, 'expected >= 900 v3.* keys, got ' + enV3.length);
  assert.deepEqual(enV3, ruV3, 'v3.* keys must match 100% between en.json and ru.json');

  const dicts = { en, ru };
  const sampleKeys = [
    'v3.tab.city',
    'v3.loc.ancient.name',
    'v3.city.compass.south',
    'v3.ep.kpi.totalTokens',
    'v3.graphs.kpi.graphs',
    'v3.goals.flow.goals',
    'v3.forma.wuxing.wood',
    'v3.kp.kb.kpiTotal',
    'v3.docs.title',
    'v3.project.ram.monitorTitle',
  ];
  for (const k of sampleKeys) {
    const valEn = i18nCore.translate(dicts, 'en', k);
    const valRu = i18nCore.translate(dicts, 'ru', k);
    assert.notEqual(valEn, k, 'en translation missing for ' + k);
    assert.notEqual(valRu, k, 'ru translation missing for ' + k);
  }
});

it('Prohibition 16 & 19: zero project traces and zero Cyrillic outside comments/locales in v3 files', () => {
  const forbiddenTrace = new RegExp(['vibe', 'forma'].join(''), 'i');
  const cyrRe = /[\u0410-\u044f\u0401\u0451]/;
  const stripJs = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/[ \t]\/\/ .*$/gm, '');

  const jsFiles = fs.readdirSync(path.join(DASH_DIR, 'web', 'js'))
    .filter((f) => f.startsWith('v3-') && f.endsWith('.js'))
    .map((f) => path.join(DASH_DIR, 'web', 'js', f));
  const dataFiles = fs.readdirSync(path.join(DASH_DIR, 'data'))
    .filter((f) => f.startsWith('v3-') && f.endsWith('.cjs'))
    .map((f) => path.join(DASH_DIR, 'data', f));
  const cssFiles = fs.readdirSync(path.join(DASH_DIR, 'web', 'css'))
    .filter((f) => f.startsWith('v3-') && f.endsWith('.css'))
    .map((f) => path.join(DASH_DIR, 'web', 'css', f));

  for (const file of [...jsFiles, ...dataFiles]) {
    const raw = fs.readFileSync(file, 'utf8');
    assert.ok(!forbiddenTrace.test(raw), 'Prohibition 16 trace in ' + path.basename(file));
    const codeOnly = stripJs(raw);
    assert.ok(!cyrRe.test(codeOnly), 'Prohibition 19 Cyrillic in ' + path.basename(file));
  }
  for (const file of cssFiles) {
    const raw = fs.readFileSync(file, 'utf8');
    assert.ok(!forbiddenTrace.test(raw), 'Prohibition 16 trace in ' + path.basename(file));
    const noComments = raw.replace(/\/\*[\s\S]*?\*\//g, '');
    assert.ok(!/content:\s*["'][^"']*[\u0410-\u044f\u0401\u0451]/.test(noComments), 'Cyrillic in CSS content: ' + path.basename(file));
  }
  for (const loc of ['en.json', 'ru.json']) {
    const raw = fs.readFileSync(path.join(DASH_DIR, 'locales', loc), 'utf8');
    assert.ok(!forbiddenTrace.test(raw), 'Prohibition 16 trace in locales/' + loc);
  }
});

// ---------- foreign fixture & live HTTP integration ----------

(async () => {
  const fixture = createForeignFixture();
  let child = null;
  let stderr = '';
  try {
    it('v3-state unit: builds full snapshot on foreign workspace without leaking .env values', () => {
      v3State.invalidateV3State(fixture.proj);
      const state = v3State.buildV3State(fixture.proj, { force: true });
      const requiredKeys = [
        'generatedAt', 'project', 'cards', 'cardLinks', 'summary',
        'waves', 'routes', 'contours', 'economy', 'graphs', 'goals', 'forma', 'production', 'docs',
      ];
      for (const k of requiredKeys) {
        assert.ok(k in state, 'missing state key: ' + k);
      }
      assert.equal(state.project.name, 'alpha-studio');
      assert.equal(state.cards.length, 2);
      assert.equal(state.summary.doneCards, 1);
      assert.equal(state.economy.totals.cardsDone, state.summary.doneCards);
      assert.equal(state.economy.totals.cardsTotal, state.summary.totalCards);
      assert.equal(state.economy.coverage.cardsTotal, state.summary.totalCards);
      assert.equal(state.summary.doneOutsideDirCount, 1);
      assert.deepEqual(state.summary.doneOutsideDirCards, ['card-001']);
      assert.ok(Array.isArray(state.summary.warnings) && state.summary.warnings.some((w) => w.code === 'done-outside-dir'));
      assert.equal(state.economy.totals.cardsDoneOutsideDir, 1);
      assert.equal(state.production.summary.plumbPassRatePct, 67);
      assert.deepEqual(state.production.summary.plumbStats, {
        match: 2,
        miss: 1,
        unlabelled: 1,
        errors: 1,
        tokens: 4000,
        total: 5,
      });
      assert.ok(state.forma.guards.some((g) => g.id === 'guard-delete'), 'executable guard must be present');
      assert.ok(!state.forma.guards.some((g) => ['.test', 'guard-matrix', 'protected-paths'].some((b) => String(g.id || g.name || '').includes(b))), 'tests and JSON configs must be excluded from forma.guards');
      assert.deepEqual(state.forma.subtabs.map((t) => t.id), [
        'overview', 'tree', 'processes', 'nodes', 'cards', 'roles', 'boards', 'laws', 'phrases', 'models', 'skills', 'mcp', 'scripts', 'hooks', 'guards', 'engines', 'core',
      ]);
      assert.ok(Array.isArray(state.forma.operatorPhrases) && state.forma.operatorPhrases.length >= 8, 'forma.operatorPhrases must contain >= 8 canonical phrases');
      // Pure v2.0 contours model in forma & economy (zero legacy route-0..8 / over-1..4)
      assert.equal(state.forma.contours.contractVersion, '2.0');
      assert.equal(state.forma.contours.total, 10);
      assert.deepEqual(state.forma.contours.counts, { production: 2, gateways: 2, workshops: 6 });
      assert.deepEqual(state.forma.contours.groups.production.map((x) => x.epicNum), [7, 9]);
      assert.deepEqual(state.forma.contours.groups.gateways.map((x) => x.epicNum), [3, 8]);
      assert.deepEqual(state.forma.contours.groups.workshops.map((x) => x.epicNum), [1, 2, 4, 5, 6, 10]);
      assert.deepEqual(state.forma.contours.classes.map((x) => x.contourClass), [
        'production_run', 'production_intent', 'gateway', 'workshop',
      ]);
      assert.deepEqual(state.forma.overlays, []);
      assert.ok(!state.forma.routesCatalog.some((r) => /^route-\d+$/i.test(String(r.code || ''))), 'no legacy route-N in forma.routesCatalog');
      assert.deepEqual(state.economy.byContourClass.map((x) => x.contourClass), [
        'production_run', 'production_intent', 'gateway', 'workshop',
      ]);
      const prodRunSlice = state.economy.byContourClass.find((x) => x.contourClass === 'production_run');
      assert.equal(prodRunSlice.cardsTotal, 2);
      assert.equal(prodRunSlice.cardsDone, 1);
      assert.ok(!state.economy.byRoute.some((r) => /^route-\d+$/i.test(String(r.route || ''))), 'no legacy route-N in economy.byRoute');
      assert.ok(!state.routes.some((r) => /^route-\d+$/i.test(String(r.id || ''))), 'no legacy route-N in state.routes');
      assert.equal(state.routes.length, 10);
      assert.equal(state.contours.contractVersion, '2.0');
      assert.equal(state.contours.classes.length, 4);
      const c1Check = state.cards.find((c) => c.id === 'card-001');
      assert.equal(c1Check.contour, 'epic-7');
      assert.equal(c1Check.contourClass, 'production_run');
      assert.equal(c1Check.laneClass, 'production');
      assert.equal(c1Check.contourOwner, 'Run');
      assert.equal(c1Check.route, 'epic-7');
      assert.ok(state.waves.length >= 1, 'expected at least 1 wave');
      assert.ok(state.cardLinks.length >= 1, 'expected at least 1 card link');
      assert.ok(!state.cardLinks.some((l) => l.type === 'wave'), 'synthetic wave edges must not exist');
      const c1 = state.cards.find((c) => c.id === 'card-001');
      assert.ok(c1 && Array.isArray(c1.blocks) && c1.blocks.includes('card-002'), 'server-side blocks must reverse after-card');

      const serialized = JSON.stringify(state);
      assert.ok(!serialized.includes(CANARY_SECRET), 'Prohibition 15 violation: .env value leaked in v3-state');
      if (Array.isArray(state.project.envKeys)) {
        for (const item of state.project.envKeys) {
          assert.equal(typeof item.name, 'string');
          assert.equal(typeof item.set, 'boolean');
          assert.ok(!('value' in item), 'envKeys entry must never contain value');
        }
      }
    });

    it('no-isGoalTag-all & #goal standard: lanes vs product goals, server-side blocks/goalOf/descendants, no wave edges, Prohibition 8', () => {
      const gTmp = fs.mkdtempSync(path.join(pickTmpBase(), 'forma-v3-goal-std-'));
      try {
        const gProj = path.join(gTmp, 'goal-std-ws');
        const w = (rel, content) => {
          const full = path.join(gProj, rel);
          fs.mkdirSync(path.dirname(full), { recursive: true });
          fs.writeFileSync(full, content, 'utf8');
        };
        w('PROJECT.md', '# Goal Standard WS\n\nk:attempts: 3\nk:volume: 10\n');
        w('project/goals/goal-protocol/GOAL.md', '# Protocol Lane\n\n**Label**: `goal-protocol`\n');
        w('project/goals/goal-beta/GOAL.md', '# Beta Product Goal\n\nlabel: beta\n');
        w('project/goals/goal-gamma/GOAL.md', '# Gamma Completed Goal\n\nlabel: gamma\n');
        w('project/goals/goal-empty/GOAL.md', '# Empty Orphan Goal\n\nlabel: empty\n');

        w('.devtool/features/card-007-root-goal.md', [
          '---',
          'id: "card-007-root-goal"',
          'status: "backlog"',
          'assignee: "Intent"',
          'epic: "9. Results"',
          'labels: ["goal-results", "goal"]',
          '---',
          '# card-007 Root product goal',
          '',
          '## Task',
          '010 | results | Deliver product goal | check: echo ok | 3 | done',
          '## Kit',
          '## History',
          '## Result',
        ].join('\n'));

        w('.devtool/features/done/card-008-child-done.md', [
          '---',
          'id: "card-008-child-done"',
          'status: "done"',
          'assignee: "Core"',
          'epic: "3. Protocol"',
          'labels: ["goal-protocol", "from-card-007", "wave-1"]',
          '---',
          '# card-008 Child done',
          '',
          '## Task',
          '011 | tooling | First child | check: echo ok | 3 | card-009',
          '## Kit',
          'Model: gpt-test',
          '## History',
          '- `Run`, ' + ['2026', '12', '01'].join('-') + ': attempt, 10000 tokens (8000 cache-read), 42 s - done.',
          '## Result',
          'Done.',
        ].join('\n'));

        w('.devtool/features/card-009-child-active.md', [
          '---',
          'id: "card-009-child-active"',
          'status: "in-progress"',
          'assignee: "Run"',
          'epic: "7. Channels"',
          'labels: ["lane-channels", "from-card-007", "after-card-008", "wave-1"]',
          '---',
          '# card-009 Child active',
          '',
          '## Task',
          '012 | code | Second child | check: echo ok | 3 | done',
          '## Kit',
          '## History',
          '## Result',
        ].join('\n'));

        w('.devtool/features/card-005-for-beta.md', [
          '---',
          'id: "card-005-for-beta"',
          'status: "todo"',
          'assignee: "Run"',
          'epic: "7. Channels"',
          'labels: ["goal-channels", "for-goal:beta", "after-card-009", "wave-1"]',
          '---',
          '# card-005 Beta task',
          '',
          '## Task',
          '013 | code | Beta task | check: echo ok | 3 | done',
          '## Kit',
          '## History',
          '## Result',
        ].join('\n'));

        w('.devtool/features/done/card-006-for-gamma.md', [
          '---',
          'id: "card-006-for-gamma"',
          'status: "done"',
          'assignee: "Core"',
          'epic: "3. Protocol"',
          'labels: ["goal-protocol", "for-goal:gamma"]',
          '---',
          '# card-006 Gamma task',
          '',
          '## Task',
          '014 | tooling | Gamma task | check: echo ok | 3 | done',
          '## Kit',
          '## History',
          '## Result',
          'Done.',
        ].join('\n'));

        v3State.invalidateV3State(gProj);
        const s = v3State.buildV3State(gProj, { force: true });

        // Regression test no-isGoalTag-all: <= 50% of cards
        const goalTagged = s.cards.filter((c) => c.isGoalTag);
        assert.ok(goalTagged.length <= s.cards.length * 0.5, 'isGoalTag share must be <= 50%, got ' + goalTagged.length + '/' + s.cards.length);
        assert.deepEqual(goalTagged.map((c) => c.id), ['card-007']);

        const byId = new Map(s.cards.map((c) => [c.id, c]));
        assert.equal(byId.get('card-007').laneLabel, 'goal-results');
        assert.equal(byId.get('card-008').isGoalTag, false);
        assert.equal(byId.get('card-008').laneLabel, 'goal-protocol');
        assert.equal(byId.get('card-009').laneLabel, 'lane-channels');

        // Server-side reverse links: blocks, goalOf, descendants
        assert.deepEqual(byId.get('card-008').blocks, ['card-009']);
        assert.deepEqual(byId.get('card-009').blocks, ['card-005']);
        assert.deepEqual(byId.get('card-007').descendants, ['card-008', 'card-009']);
        assert.ok(byId.get('card-008').goalOf.includes('card-007'));
        assert.ok(byId.get('card-009').goalOf.includes('card-007'));
        assert.ok(byId.get('card-005').goalOf.includes('beta'));
        assert.ok(byId.get('card-006').goalOf.includes('gamma'));

        // Zero synthetic wave edges; real edges preserved
        assert.ok(!s.cardLinks.some((l) => l.type === 'wave'), 'synthetic wave edge must be removed');
        assert.ok(s.cardLinks.some((l) => l.from === 'card-007' && l.to === 'card-008' && l.type === 'from-card'));
        assert.ok(s.cardLinks.some((l) => l.from === 'card-008' && l.to === 'card-009' && l.type === 'after'));

        // Lanes separated from product goals (targetTasks)
        assert.ok(Array.isArray(s.goals.lanes) && s.goals.lanes.some((l) => l.id === 'goal-protocol'));
        assert.ok(!s.goals.targetTasks.some((g) => g.id === 'goal-protocol'), 'epic lane must not appear in targetTasks');

        const ttById = new Map(s.goals.targetTasks.map((g) => [g.id, g]));
        assert.ok(ttById.has('card-007') && ttById.has('goal-beta') && ttById.has('goal-gamma') && ttById.has('goal-empty'));

        const gRoot = ttById.get('card-007');
        assert.equal(gRoot.progressPct, 50);
        assert.equal(gRoot.total, 2);
        assert.equal(gRoot.done, 1);
        assert.equal(gRoot.orphanRisk, false);
        assert.equal(gRoot.reachedSuggestion, false);
        assert.equal(gRoot.spend.tokens, 10000);
        assert.equal(gRoot.spend.cacheRead, 8000);
        assert.equal(gRoot.spend.seconds, 42);
        assert.equal(typeof gRoot.spend.tariffUsdEst, 'number');
        assert.equal(gRoot.spend.unknownShare, 0.5);

        const gBeta = ttById.get('goal-beta');
        assert.equal(gBeta.blockers.length, 1);
        assert.equal(gBeta.blockers[0].card, 'card-005');
        assert.deepEqual(gBeta.blockers[0].blockedBy, ['card-009']);

        // Prohibition 8: reachedSuggestion is advisory only; status stays 'open', never auto-'reached'
        const gGamma = ttById.get('goal-gamma');
        assert.equal(gGamma.progressPct, 100);
        assert.equal(gGamma.reachedSuggestion, true);
        assert.equal(gGamma.status, 'open');

        const gEmpty = ttById.get('goal-empty');
        assert.equal(gEmpty.orphanRisk, true);
        assert.equal(gEmpty.reachedSuggestion, false);
      } finally {
        try { fs.rmSync(gTmp, { recursive: true, force: true }); } catch { /* best effort */ }
      }
    });

    it('forma.engineLaws & forma.coreArsenal: isolated 1-engine workspace returns exactly 1 engineLaw, indexes all 6 subsystems, 0 secret leaks', () => {
      const eTmp = fs.mkdtempSync(path.join(pickTmpBase(), 'forma-v3-one-engine-'));
      try {
        const eProj = path.join(eTmp, 'single-engine-ws');
        const w = (rel, content) => {
          const full = path.join(eProj, rel);
          fs.mkdirSync(path.dirname(full), { recursive: true });
          fs.writeFileSync(full, content, 'utf8');
        };
        const LOCAL_SECRET = 'SINGLE_ENGINE_CANARY_SECRET_774411';
        w('project/config/PROJECT.md', [
          '# Single Engine WS',
          '',
          '| Threshold | Value |',
          '| --- | --- |',
          '| Attempts <!-- k:attempts --> | 3 |',
          '| Volume <!-- k:volume --> | 10 |',
          '| Plumb <!-- k:routes.plumb --> | `jev` |',
          '| Plumb local leader <!-- k:plumb.local.leader --> | 80 |',
          '| Plumb local gap <!-- k:plumb.local.gap --> | 40 |',
          '| Plumb jev leader <!-- k:plumb.jev.leader --> | 85 |',
          '| Plumb jev gap <!-- k:plumb.jev.gap --> | 35 |',
          '| Plumb jev noul <!-- k:plumb.jev.noul --> | 0.75 |',
          '| Plumb jev clarity <!-- k:plumb.jev.clarity --> | 3 |',
          '',
        ].join('\n'));
        w('.env', 'OPENROUTER_API_KEY=' + LOCAL_SECRET + '\nTYPESAFE_API_KEY=' + LOCAL_SECRET + '\n');
        w('.claude/rules/claude-8.md', [
          '# 8. Engine architecture in Claude Code',
          '',
          'Compact per-engine passport for isolated single-engine workspace test.',
          '',
          '- Subagents via Agent tool.',
          '',
        ].join('\n'));
        w('.claude/verify-profile.cjs', "'use strict';\nmodule.exports = {};\n");
        w('.forma/bin/forma-core.wasm', 'wasm-stub');
        w('.forma/plumb/plumb-run.cjs', "'use strict';\n/** Plumb runner stub. */\nmodule.exports = {};\n");
        w('.forma/verify/verify-install.cjs', "'use strict';\n/** Verify install stub. */\nmodule.exports = {};\n");
        w('.forma/install-manifest.json', JSON.stringify({
          manifestVersion: 1,
          version: '1.2.3',
          updatedAt: '2026-12-20T00:00:00Z',
          lang: 'en',
          template: 'generic',
          engines: [{ id: 'claude' }],
          files: { 'AGENTS.md': 'abc123' },
        }));
        w('.forma/extensions/extensions.cjs', "'use strict';\n/** Extensions manager. */\nmodule.exports = {};\n");
        w('project/extensions/custom/claude/agents/run/run-custom.md', '# Custom role\n');
        w('.forma/templates/skills-catalog.json', JSON.stringify({ categories: [] }));
        w('.forma/i18n/keys.json', JSON.stringify({
          _doc: 'Machine keys',
          languages: { en: ['english'] },
          labels: { 'term.limit': { en: ['limit'] } },
        }));
        w('.forma/i18n/names.cjs', "'use strict';\nmodule.exports = {};\n");
        w('.forma/i18n/cli.cjs', "'use strict';\nmodule.exports = {};\n");

        // Case A: without .forma/engines.json (fallback folder detection)
        v3State.invalidateV3State(eProj);
        const sFallback = v3State.buildV3State(eProj, { force: true });
        assert.equal(sFallback.forma.engineLaws.length, 1, 'fallback must detect exactly 1 installed engine');
        assert.equal(sFallback.forma.engineLaws[0].id, 'claude');
        assert.equal(sFallback.forma.engineLaws[0].zone, '.claude');
        assert.equal(sFallback.forma.engineLaws[0].sec8Path, '.claude/rules/claude-8.md');
        assert.equal(sFallback.forma.engineLaws[0].sec8Exists, true);
        assert.ok(sFallback.forma.engineLaws[0].lines >= 5);
        assert.ok(sFallback.forma.engineLaws[0].bytes > 0);
        assert.ok(sFallback.forma.engineLaws[0].summary.includes('Compact per-engine passport'));
        assert.ok(sFallback.forma.engineLaws[0].content.includes('# 8. Engine architecture in Claude Code'));
        assert.equal(sFallback.forma.engineLaws[0].hasAdapter, false);
        assert.equal(sFallback.forma.engineLaws[0].hasVerifyProfile, true);
        assert.equal(sFallback.forma.engineLaws[0].nodeModelsCount, 0);
        assert.equal(typeof sFallback.forma.engineLaws[0].hooksCount, 'number');
        assert.equal(typeof sFallback.forma.engineLaws[0].wiredHooksCount, 'number');

        // Case B: with .forma/engines.json listing 3 engines, only .claude exists on disk
        w('.forma/engines.json', JSON.stringify({
          schema: 'forma-engines@1',
          engines: [
            { id: 'claude', zone: '.claude', dormant: false, label: 'Claude Code' },
            { id: 'gemini', zone: '.agents', dormant: false, label: 'Gemini' },
            { id: 'zcode', zone: '.zcode', dormant: false, label: 'ZCode' },
          ],
        }));
        v3State.invalidateV3State(eProj);
        const sRegistry = v3State.buildV3State(eProj, { force: true });
        assert.equal(sRegistry.forma.engineLaws.length, 1, 'registry filter must return only 1 present engine');
        assert.equal(sRegistry.forma.engineLaws[0].id, 'claude');
        assert.equal(sRegistry.forma.engineLaws[0].label, 'Claude Code');

        // Verify all 6 coreArsenal subsystems
        const ca = sRegistry.forma.coreArsenal;
        assert.equal(ca.subsystemsCount, 6);
        assert.equal(ca.nativeBin.count, 1);
        assert.equal(ca.nativeBin.files[0].name, 'forma-core.wasm');
        assert.equal(ca.plumb.mode, 'jev');
        assert.equal(ca.plumb.thresholds.jevLeader, 85);
        assert.equal(ca.plumb.thresholds.jevNoul, 0.75);
        assert.equal(ca.plumb.count, 1);
        assert.equal(ca.verify.manifest.present, true);
        assert.equal(ca.verify.manifest.version, '1.2.3');
        assert.equal(ca.verify.scripts.length, 1);
        assert.equal(ca.verify.count, 2);
        assert.equal(ca.extensions.system.length, 1);
        assert.equal(ca.extensions.project.length, 1);
        assert.equal(ca.extensions.count, 2);
        assert.equal(ca.templates.count, 1);
        assert.equal(ca.i18n.keysJson.present, true);
        assert.equal(ca.i18n.keysJson.sectionsCount, 2);
        assert.equal(ca.i18n.keysJson.keysCount, 2);
        assert.equal(ca.i18n.hasNamesCjs, true);
        assert.equal(ca.i18n.hasCliCjs, true);
        assert.equal(ca.i18n.count, 3);
        assert.equal(ca.totalItems, 1 + 1 + 2 + 2 + 1 + 3);

        // Subtabs engines and core counts match
        const engTab = sRegistry.forma.subtabs.find((t) => t.id === 'engines');
        const coreTab = sRegistry.forma.subtabs.find((t) => t.id === 'core');
        assert.ok(engTab && engTab.count === 1);
        assert.ok(coreTab && coreTab.count === ca.totalItems);

        // Zero .env secret leakage (Prohibition 15)
        assert.ok(!JSON.stringify(sRegistry).includes(LOCAL_SECRET), 'Prohibition 15: .env secret leaked in engineLaws/coreArsenal');
      } finally {
        try { fs.rmSync(eTmp, { recursive: true, force: true }); } catch { /* best effort */ }
      }
    });

    it('3-layer skills catalog: core/project/harness, mirrors, adapterOnly, consumers, protected, overrides/shadowedBy, skillsPolicy, ~/ masking', () => {
      const sTmp = fs.mkdtempSync(path.join(pickTmpBase(), 'forma-v3-skills-3layer-'));
      const prevDisable = process.env.FORMA_DISABLE_GLOBAL_HARNESS;
      const prevExtra = process.env.FORMA_HARNESS_SKILLS_DIR;
      try {
        const sProj = path.join(sTmp, 'skills-ws');
        const fakeHome = path.join(sTmp, 'fake-home-secret-user-99');
        const envHarnessDir = path.join(sTmp, 'env-harness-dir');
        const w = (base, rel, content) => {
          const full = path.join(base, rel);
          fs.mkdirSync(path.dirname(full), { recursive: true });
          fs.writeFileSync(full, content, 'utf8');
        };
        const skMd = (name, desc) => [
          '---',
          'name: ' + name,
          'description: ' + desc,
          '---',
          '# ' + name,
          '',
          '## Usage',
          'Skill body for ' + name + '.',
          '',
        ].join('\n');

        w(sProj, 'PROJECT.md', '# Skills 3-Layer WS\n\nk:attempts: 3\nk:volume: 10\n');
        w(sProj, '.forma/engines.json', JSON.stringify({
          schema: 'forma-engines@1',
          engines: [
            { id: 'claude', zone: '.claude', dormant: false, label: 'Claude Code' },
            { id: 'qoder', zone: '.qoder', dormant: false, label: 'Qoder' },
          ],
        }));
        w(sProj, '.forma/templates/skills-catalog.json', JSON.stringify({
          precedence: ['project', 'core', 'harness'],
          shadowing_policy: 'warn_and_protect_core',
          protected_core_prefixes: ['forma-', 'project-setup'],
          skills: [
            { id: 'explicit-protected', protected: true },
          ],
        }));

        // Roles binding skills to intent, service nodes, and runners
        w(sProj, '.forma/roles/intent.md', '---\nname: intent\nskills: forma-core-sk, shared-core-harness\n---\n# Intent\n');
        w(sProj, '.forma/roles/kit.md', '---\nname: kit\nskills: explicit-protected\n---\n# Kit\n');
        w(sProj, 'project/extensions/custom/claude/agents/run/run-dev.md', '---\nname: run-dev\nskills: proj-only, shared-core-harness\n---\n# Run Dev\n');

        // Layer 1: Core (.forma/skills/)
        w(sProj, '.forma/skills/forma-core-sk/SKILL.md', skMd('forma-core-sk', 'Protected by prefix'));
        w(sProj, '.forma/skills/explicit-protected/SKILL.md', skMd('explicit-protected', 'Protected explicitly'));
        w(sProj, '.forma/skills/shared-core-harness/SKILL.md', skMd('shared-core-harness', 'Core skill also in harness'));
        w(sProj, '.forma/skills/core-overridden-by-proj/SKILL.md', skMd('core-overridden-by-proj', 'Core skill shadowed by project'));

        // Layer 2: Project (project/skills/ + fallback project/extensions/custom/skills/)
        w(sProj, 'project/skills/proj-only/SKILL.md', skMd('proj-only', 'Canonical project skill'));
        w(sProj, 'project/skills/shared-proj-harness/SKILL.md', skMd('shared-proj-harness', 'Project skill shadowing harness'));
        w(sProj, 'project/skills/core-overridden-by-proj/SKILL.md', skMd('core-overridden-by-proj', 'Project override of core'));
        w(sProj, 'project/extensions/custom/skills/legacy-ext-proj/SKILL.md', skMd('legacy-ext-proj', 'Fallback custom skills dir'));

        // Local adapter mirrors (.claude/skills/, .qoder/skills/) - NOT global harness
        w(sProj, '.claude/skills/forma-core-sk/SKILL.md', skMd('forma-core-sk', 'Claude mirror'));
        w(sProj, '.qoder/skills/forma-core-sk/SKILL.md', skMd('forma-core-sk', 'Qoder mirror'));
        w(sProj, '.claude/skills/proj-only/SKILL.md', skMd('proj-only', 'Claude mirror of project skill'));
        w(sProj, '.claude/skills/orphan-adapter-sk/SKILL.md', skMd('orphan-adapter-sk', 'Orphan local adapter skill'));

        // Layer 3: Simulated global harness dirs inside fakeHome + env dir
        w(fakeHome, '.agents/skills/harness-global-a/SKILL.md', skMd('harness-global-a', 'Global agents skill'));
        w(fakeHome, '.agents/skills/shared-proj-harness/SKILL.md', skMd('shared-proj-harness', 'Harness version shadowed by project'));
        w(fakeHome, '.gemini/config/skills/harness-gemini-b/SKILL.md', skMd('harness-gemini-b', 'Global gemini skill'));
        w(fakeHome, '.claude/skills/shared-core-harness/SKILL.md', skMd('shared-core-harness', 'Harness version shadowed by core'));
        w(envHarnessDir, 'harness-env-c/SKILL.md', skMd('harness-env-c', 'Env harness skill'));

        // A. Direct buildSkillsCatalog test with fakeHome (tests ~/ masking & global dirs)
        delete process.env.FORMA_DISABLE_GLOBAL_HARNESS;
        delete process.env.FORMA_HARNESS_SKILLS_DIR;
        const catalog = v3FormaProject.buildSkillsCatalog(sProj, [], {
          homeDir: fakeHome,
          disableGlobalHarness: false,
          harnessSkillsDir: envHarnessDir,
        });
        const findSk = (source, id) => catalog.find((s) => s.source === source && s.id === id);

        // Core protected & mirrors
        const coreProtected = findSk('core', 'forma-core-sk');
        assert.ok(coreProtected);
        assert.equal(coreProtected.protected, true);
        assert.deepEqual(coreProtected.mirrors, ['claude', 'qoder']);
        assert.deepEqual(coreProtected.consumers, ['intent']);
        assert.equal(coreProtected.adapterOnly, false);

        const coreExplicit = findSk('core', 'explicit-protected');
        assert.ok(coreExplicit);
        assert.equal(coreExplicit.protected, true);
        assert.deepEqual(coreExplicit.consumers, ['nodes']);

        // Core overriding harness
        const coreShared = findSk('core', 'shared-core-harness');
        const harSharedCore = findSk('harness', 'shared-core-harness');
        assert.ok(coreShared && harSharedCore);
        assert.deepEqual(coreShared.overrides, ['harness']);
        assert.equal(coreShared.shadowedBy, null);
        assert.deepEqual(coreShared.consumers, ['intent', 'runners']);
        assert.equal(harSharedCore.shadowedBy, 'core');
        assert.equal(harSharedCore.readOnly, true);
        assert.equal(harSharedCore.harnessOrigin, '~/.claude/skills');
        assert.equal(harSharedCore.path, '~/.claude/skills/shared-core-harness/SKILL.md');

        // Project overriding core
        const projOverCore = findSk('project', 'core-overridden-by-proj');
        const coreShadowed = findSk('core', 'core-overridden-by-proj');
        assert.ok(projOverCore && coreShadowed);
        assert.deepEqual(projOverCore.overrides, ['core']);
        assert.equal(coreShadowed.shadowedBy, 'project');

        // Project overriding harness
        const projSharedHar = findSk('project', 'shared-proj-harness');
        const harShadowedProj = findSk('harness', 'shared-proj-harness');
        assert.ok(projSharedHar && harShadowedProj);
        assert.deepEqual(projSharedHar.overrides, ['harness']);
        assert.deepEqual(projSharedHar.consumers, ['runners']);
        assert.equal(harShadowedProj.shadowedBy, 'project');
        assert.equal(harShadowedProj.harnessOrigin, '~/.agents/skills');

        // Project fallback dir & local adapter mirrors & orphan adapterOnly
        const projOnly = findSk('project', 'proj-only');
        assert.ok(projOnly);
        assert.deepEqual(projOnly.mirrors, ['claude']);
        assert.equal(projOnly.adapterOnly, false);
        assert.ok(findSk('project', 'legacy-ext-proj'));

        const orphan = findSk('project', 'orphan-adapter-sk');
        assert.ok(orphan, 'orphan local adapter skill must stay in project layer, not harness');
        assert.equal(orphan.adapterOnly, true);
        assert.deepEqual(orphan.mirrors, ['claude']);
        assert.equal(findSk('harness', 'orphan-adapter-sk'), undefined, 'local adapter dir must never be labeled harness');

        // Global harness skills & ~/ masking (Prohibition 16)
        const harA = findSk('harness', 'harness-global-a');
        const harB = findSk('harness', 'harness-gemini-b');
        const harEnv = findSk('harness', 'harness-env-c');
        assert.ok(harA && harB && harEnv);
        assert.equal(harA.harnessOrigin, '~/.agents/skills');
        assert.equal(harA.path, '~/.agents/skills/harness-global-a/SKILL.md');
        assert.deepEqual(harA.consumers, ['intent']);
        assert.equal(harB.harnessOrigin, '~/.gemini/config/skills');
        assert.equal(harEnv.harnessOrigin, 'env:FORMA_HARNESS_SKILLS_DIR');
        assert.equal(harEnv.path, 'env:FORMA_HARNESS_SKILLS_DIR/harness-env-c/SKILL.md');

        const serializedCatalog = JSON.stringify(catalog);
        assert.ok(!serializedCatalog.includes('fake-home-secret-user-99'), 'Prohibition 16: home directory must be masked as ~/');
        assert.ok(!serializedCatalog.includes(os.homedir().replace(/\\/g, '/')), 'Prohibition 16: os.homedir() must never appear in catalog');

        // Policy summary
        const policy = v3FormaProject.buildSkillsPolicy(sProj, catalog);
        assert.deepEqual(policy.precedence, ['project', 'core', 'harness']);
        assert.equal(policy.shadowingPolicy, 'warn_and_protect_core');
        assert.equal(policy.layers.core.path, '.forma/skills');
        assert.equal(policy.layers.core.count, 4);
        assert.equal(policy.layers.core.protectedCount, 2);
        assert.equal(policy.layers.core.overriddenCount, 1);
        assert.equal(policy.layers.project.path, 'project/skills');
        assert.equal(policy.layers.project.count, 5);
        assert.equal(policy.layers.project.adapterOnlyCount, 1);
        assert.equal(policy.layers.harness.readOnly, true);
        assert.equal(policy.layers.harness.count, 5);
        assert.equal(policy.layers.harness.overriddenCount, 2);
        assert.equal(policy.overriddenCount, 3);

        // B. Full v3-state integration with FORMA_DISABLE_GLOBAL_HARNESS=1 + FORMA_HARNESS_SKILLS_DIR
        process.env.FORMA_DISABLE_GLOBAL_HARNESS = '1';
        process.env.FORMA_HARNESS_SKILLS_DIR = envHarnessDir;
        v3State.invalidateV3State(sProj);
        const st = v3State.buildV3State(sProj, { force: true });
        assert.ok(st.forma.skillsPolicy, 'forma.skillsPolicy must be exposed in v3-state');
        assert.deepEqual(st.forma.skillsPolicy.precedence, ['project', 'core', 'harness']);
        assert.equal(st.forma.skillsPolicy.shadowingPolicy, 'warn_and_protect_core');
        assert.equal(st.forma.skillsPolicy.layers.harness.count, 1);
        assert.ok(st.forma.skills.some((s) => s.source === 'harness' && s.id === 'harness-env-c'));
      } finally {
        if (prevDisable === undefined) delete process.env.FORMA_DISABLE_GLOBAL_HARNESS;
        else process.env.FORMA_DISABLE_GLOBAL_HARNESS = prevDisable;
        if (prevExtra === undefined) delete process.env.FORMA_HARNESS_SKILLS_DIR;
        else process.env.FORMA_HARNESS_SKILLS_DIR = prevExtra;
        try { fs.rmSync(sTmp, { recursive: true, force: true }); } catch { /* best effort */ }
      }
    });

    const port = await freePort();
    const cacheDir = path.join(fixture.proj, '.forma', 'dashboard', '.cache');
    fs.mkdirSync(cacheDir, { recursive: true });
    fs.writeFileSync(path.join(cacheDir, 'server.json'), JSON.stringify({
      url: 'http://localhost:' + port + '/',
      port,
      pid: process.pid,
      started: new Date().toISOString(),
    }));

    child = spawn(process.execPath, [path.join(fixture.proj, '.forma', 'dashboard', 'serve.js')], {
      cwd: fixture.proj,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    child.stderr.on('data', (c) => { stderr += c.toString('utf8'); });
    child.stdout.on('data', () => {});

    await waitForServer(port, child, () => stderr, 10000);

    it('HTTP GET /api/v3/state: 200 JSON contract, foreign project name, zero .env secret leakage', async () => {
      const r = await httpGet(port, '/api/v3/state');
      assert.equal(r.status, 200);
      assert.match(String(r.headers['content-type'] || ''), /application\/json/);
      assert.ok(!r.text.includes(CANARY_SECRET), 'Prohibition 15 violation in /api/v3/state body');
      const data = JSON.parse(r.text);
      assert.equal(data.project.name, 'alpha-studio');
      assert.equal(data.cards.length, 2);
      assert.equal(data.summary.totalCards, 2);
      assert.equal(data.summary.doneCards, 1);

      const rFresh = await httpGet(port, '/api/v3/state?fresh=1');
      assert.equal(rFresh.status, 200);
      assert.ok(JSON.parse(rFresh.text).generatedAt);
    });

    it('HTTP GET /api/status: 200 JSON with ram status fields', async () => {
      const r = await httpGet(port, '/api/status');
      assert.equal(r.status, 200);
      assert.match(String(r.headers['content-type'] || ''), /application\/json/);
      const body = JSON.parse(r.text);
      assert.ok(body && typeof body.ram === 'object', 'ram object required');
      assert.equal(typeof body.ram.mounted, 'boolean');
      assert.equal(typeof body.ram.usedGiB, 'number');
      assert.equal(typeof body.ram.totalGiB, 'number');
      assert.equal(typeof body.ram.pct, 'number');
    });

    it('HTTP GET /web/assets/*.jpg: 200 image/jpeg with valid JPEG header', async () => {
      for (const name of ['city-atlas-widescreen.jpg', 'city-atlas-future.jpg', 'city-atlas-topdown.jpg']) {
        const r = await httpGet(port, '/web/assets/' + name);
        assert.equal(r.status, 200, name + ' HTTP status');
        assert.equal(r.headers['content-type'], 'image/jpeg', name + ' MIME');
        assert.ok(r.buf.length > 1000, name + ' non-empty');
        assert.equal(r.buf[0], 0xff, name + ' JPEG SOI byte 0');
        assert.equal(r.buf[1], 0xd8, name + ' JPEG SOI byte 1');
      }
    });

    it('HTTP GET /locales/en.json & /locales/ru.json: 200 JSON with 100% key parity', async () => {
      const rEn = await httpGet(port, '/locales/en.json');
      const rRu = await httpGet(port, '/locales/ru.json');
      assert.equal(rEn.status, 200);
      assert.equal(rRu.status, 200);
      const enObj = JSON.parse(rEn.text);
      const ruObj = JSON.parse(rRu.text);
      assert.deepEqual(Object.keys(enObj).sort(), Object.keys(ruObj).sort());
      assert.ok('v3.tab.city' in enObj && 'v3.loc.ancient.name' in enObj);
    });

    it('guardEvents: tracks pass alongside block in byAction with blockRatePct', async () => {
      const r = await httpGet(port, '/api/v3/state');
      assert.equal(r.status, 200);
      const body = JSON.parse(r.text);
      const ge = body.forma.guardEvents;
      assert.equal(ge.total, 4);
      assert.equal(ge.byAction.pass, 3);
      assert.equal(ge.byAction.block, 1);
      assert.equal(ge.passCount, 3);
      assert.equal(ge.blockCount, 1);
      assert.equal(ge.blockRatePct, 25);
    });

    it('buildActivePreset: parses 5 separate nodes, 5 helpers with service_roles fallback, effort, and 4 presets', () => {
      const mockModelsCfg = {
        service_roles: [
          { id: 'plumb', primary: 'p-default', analogue: 'p-alt', fallback: 'p-fb' },
          { id: 'broker', primary: 'b-default', analogue: 'b-alt', fallback: 'b-fb' },
          { id: 'archivist', primary: 'a-default', analogue: 'a-alt', fallback: 'a-fb' },
          { id: 'asset-describer', primary: 'd-default', analogue: 'd-alt', fallback: 'd-fb' },
          { id: 'executor', primary: 'e-default', analogue: 'e-alt', fallback: 'e-fb' },
        ],
        harness_presets: {
          gemini: {
            active_preset: 'default',
            presets: {
              default: {
                label: 'Base (Test)',
                nodes: {
                  Intent: 'Gemini Helium (High)',
                  Spec: 'Gemini Helium (High)',
                  Kit: 'Gemini Helium (Medium)',
                  Run: 'Gemini Helium (Low)',
                  Core: 'Gemini Helium (Medium)',
                },
                helpers: {
                  Plumb: 'typesafe:jev-latest',
                  Broker: 'gemini-flash-lite',
                },
              },
              tier2: { label: 'Tier 2' },
              tier3: { label: 'Tier 3' },
              custom: { label: 'Custom' },
            },
          },
        },
      };
      const ap = v3FormaProject.buildActivePreset(mockModelsCfg);
      assert.equal(ap.engine, 'gemini');
      assert.equal(ap.presetKey, 'default');
      assert.equal(ap.presetLabel, 'Base (Test)');
      assert.deepEqual(ap.nodes.map((n) => n.id), ['Intent', 'Spec', 'Kit', 'Run', 'Core']);
      assert.equal(ap.nodeMap.Run.shortModel, 'Helium');
      assert.equal(ap.nodeMap.Run.effort, 'Low');
      assert.equal(ap.nodeMap.Spec.effort, 'High');
      assert.equal(ap.nodeMap.Core.effort, 'Medium');
      assert.deepEqual(ap.helpers.map((h) => h.id), ['Plumb', 'Broker', 'Archivist', 'Describer', 'Executor']);
      assert.equal(ap.helpers[0].model, 'typesafe:jev-latest');
      assert.equal(ap.helpers[0].fallback, 'p-fb');
      assert.equal(ap.helpers[2].model, 'a-default');
      assert.equal(ap.helpers[3].model, 'd-default');
      assert.equal(ap.presets.length, 4);
      assert.deepEqual(ap.presets.map((p) => p.key), ['default', 'tier2', 'tier3', 'custom']);
      assert.equal(ap.presets[0].active, true);
      assert.equal(ap.presets[1].active, false);
      assert.ok(Array.isArray(ap.availableEngines) && ap.availableEngines.length === 1);
      assert.equal(ap.availableEngines[0].id, 'gemini');
      assert.ok(ap.byEngine && ap.byEngine.gemini);
      assert.equal(ap.byEngine.gemini.helpers.length, 5);
      for (const h of ap.byEngine.gemini.helpers) {
        assert.ok(typeof h.description === 'string' && h.description.length > 0);
        assert.ok(typeof h.descriptionRu === 'string' && h.descriptionRu.length > 0);
      }
      for (const p of ap.byEngine.gemini.presets) {
        assert.deepEqual(p.nodes.map((n) => n.id), ['Intent', 'Spec', 'Kit', 'Run', 'Core']);
        assert.deepEqual(p.helpers.map((h) => h.id), ['Plumb', 'Broker', 'Archivist', 'Describer', 'Executor']);
      }
    });

    it('POST /api/v3/model-preset validates input and updates models.json in isolated workspace', async () => {
      const modelsPath = path.join(fixture.proj, 'project', 'config', 'models.json');
      fs.mkdirSync(path.dirname(modelsPath), { recursive: true });
      fs.writeFileSync(modelsPath, JSON.stringify({
        service_roles: [{ id: 'plumb', primary: 'p-default', purpose: 'Plumb check' }],
        harness_presets: {
          gemini: {
            active_preset: 'default',
            presets: {
              default: { label: 'Base', nodes: { Run: 'Gemini Helium (Low)' }, helpers: { Plumb: 'p-default' } },
              tier2: { label: 'Tier 2', nodes: { Run: 'Gemini Helium (Medium)' }, helpers: { Plumb: 'p-default' } },
              tier3: { label: 'Tier 3', nodes: { Run: 'Gemini Helium (High)' }, helpers: { Plumb: 'p-default' } },
              custom: { label: 'Custom', nodes: { Run: 'Custom Model' }, helpers: { Plumb: 'p-custom' } },
            },
          },
        },
      }, null, 2), 'utf8');

      const postJson = (bodyObj) => new Promise((resolve, reject) => {
        const payload = JSON.stringify(bodyObj);
        const req = http.request({
          hostname: '127.0.0.1',
          port,
          path: '/api/v3/model-preset',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload),
            Host: `127.0.0.1:${port}`,
            Origin: `http://127.0.0.1:${port}`,
          },
        }, (res) => {
          let raw = '';
          res.on('data', (c) => { raw += c; });
          res.on('end', () => {
            try { resolve({ status: res.statusCode, json: JSON.parse(raw) }); } catch { resolve({ status: res.statusCode, json: null }); }
          });
        });
        req.on('error', reject);
        req.write(payload);
        req.end();
      });

      const badEngine = await postJson({ engine: 'nope', presetKey: 'tier2' });
      assert.equal(badEngine.status, 400);
      assert.equal(badEngine.json.ok, false);

      const badPreset = await postJson({ engine: 'gemini', presetKey: 'invalid' });
      assert.equal(badPreset.status, 400);
      assert.equal(badPreset.json.ok, false);

      const okRes = await postJson({
        engine: 'gemini',
        presetKey: 'custom',
        nodes: { Run: 'Gemini Carbon (High)' },
        helpers: { Plumb: 'subq:subq-snap-1.3' },
      });
      assert.equal(okRes.status, 200);
      assert.equal(okRes.json.ok, true);
      assert.equal(okRes.json.engine, 'gemini');
      assert.equal(okRes.json.presetKey, 'custom');
      assert.equal(okRes.json.activePreset.byEngine.gemini.nodeMap.Run.model, 'Gemini Carbon (High)');

      const saved = JSON.parse(fs.readFileSync(modelsPath, 'utf8'));
      assert.equal(saved.harness_presets.gemini.active_preset, 'custom');
      assert.equal(saved.harness_presets.gemini.presets.custom.nodes.Run, 'Gemini Carbon (High)');
      assert.equal(saved.harness_presets.gemini.presets.custom.helpers.Plumb, 'subq:subq-snap-1.3');
    });

    it('v3-state economy.byModelSource aggregates preset, override, and unknown', () => {
      const state = v3State.buildV3State(fixture.proj, { force: true });
      assert.ok(state.economy && state.economy.byModelSource);
      const bms = state.economy.byModelSource;
      assert.ok(bms.preset && typeof bms.preset.cards === 'number' && typeof bms.preset.tokens === 'number' && typeof bms.preset.usd === 'number');
      assert.ok(bms.override && typeof bms.override.cards === 'number' && typeof bms.override.tokens === 'number' && typeof bms.override.usd === 'number');
      assert.ok(bms.unknown && typeof bms.unknown.cards === 'number');
    });

    it('forma.roles excludes ghosts/duplicates, has descriptions, and resolves preset models', () => {
      const formaProj = require('./data/v3-forma-project.cjs');
      const live = formaProj.collectFormaAndProject(process.cwd(), { cards: [] }).forma;
      const roles = Array.isArray(live && live.roles) ? live.roles : [];
      assert.ok(roles.length > 0, 'expected real roles');
      const ghosts = new Set(['route-1', 'workshop', 'main', 'independent-auditor']);
      const seenNorm = new Set();
      const mediaRoles = new Set(['run-image', 'run-image-series', 'run-media-producer', 'run-visual-check', 'run-vector']);
      for (const r of roles) {
        assert.ok(r.description && r.description.trim() && r.description !== '-', `empty description on ${r.id}`);
        assert.ok(!ghosts.has(String(r.id).toLowerCase()), `ghost role leaked: ${r.id}`);
        const norm = String(r.id || '').toLowerCase();
        assert.ok(!seenNorm.has(norm), `case-duplicate role: ${r.id}`);
        seenNorm.add(norm);
        if (/^run-/.test(norm) && !mediaRoles.has(norm)) {
          assert.strictEqual(r.modelMode, 'preset', `expected preset modelMode on ${r.id}`);
          assert.strictEqual(r.modelSource, 'preset', `expected preset modelSource on ${r.id}`);
          assert.strictEqual(r.modelLocked, false, `expected unlocked model on ${r.id}`);
        }
      }
    });

    it('theme-packs: loads builtin ancient/future, supports project override/addition, and blocks traversal', () => {
      const themePacks = require('./lib/theme-packs.cjs');
      const dashRoot = path.resolve(__dirname);
      const customRoot = path.join(fixture.tmpRoot, 'theme-proj');
      const customDir = path.join(customRoot, 'project', 'dashboard', 'themes', 'custom-lab');
      const overrideDir = path.join(customRoot, 'project', 'dashboard', 'themes', 'future');
      fs.mkdirSync(customDir, { recursive: true });
      fs.mkdirSync(overrideDir, { recursive: true });
      fs.writeFileSync(path.join(customDir, 'pack.json'), JSON.stringify({
        id: 'custom-lab',
        version: 1,
        name: { en: 'Custom Lab' },
        desc: { en: 'Project custom theme' },
        css: 'theme.css',
        assets: { cityMap: { light: 'assets/map.jpg' } },
      }));
      fs.writeFileSync(path.join(customDir, 'theme.css'), 'body[data-location="custom-lab"] { color: inherit; }');
      fs.writeFileSync(path.join(overrideDir, 'pack.json'), JSON.stringify({
        id: 'future',
        version: 2,
        name: { en: 'Future Override' },
        desc: { en: 'Project override' },
        css: 'theme.css',
        assets: { cityMap: { light: '/web/assets/city-atlas-future.jpg' } },
      }));

      const loaded = themePacks.loadThemePacks(dashRoot, customRoot);
      assert.strictEqual(loaded.default, 'ancient');
      const byId = new Map(loaded.packs.map((p) => [p.id, p]));
      assert.ok(byId.has('ancient'));
      assert.strictEqual(byId.get('ancient').layer, 'builtin');
      assert.strictEqual(byId.get('ancient').css, '/themes/ancient/theme.css');
      assert.ok(byId.has('future'));
      assert.strictEqual(byId.get('future').layer, 'project');
      assert.strictEqual(byId.get('future').name.en, 'Future Override');
      assert.ok(byId.has('custom-lab'));
      assert.strictEqual(byId.get('custom-lab').layer, 'project');
      assert.strictEqual(byId.get('custom-lab').assets.cityMap.light, '/themes/custom-lab/assets/map.jpg');

      const okRes = themePacks.resolveThemeAssetFile(dashRoot, customRoot, 'ancient', 'pack.json');
      assert.strictEqual(okRes.ok, true);
      assert.strictEqual(okRes.layer, 'builtin');

      const badTraversal = themePacks.resolveThemeAssetFile(dashRoot, customRoot, 'ancient', '../../serve.js');
      assert.strictEqual(badTraversal.ok, false);
      assert.strictEqual(badTraversal.status, 403);

      const badId = themePacks.resolveThemeAssetFile(dashRoot, customRoot, '../secret', 'pack.json');
      assert.strictEqual(badId.ok, false);
      assert.strictEqual(badId.status, 400);

      const missing = themePacks.resolveThemeAssetFile(dashRoot, customRoot, 'ancient', 'does-not-exist.css');
      assert.strictEqual(missing.ok, false);
      assert.strictEqual(missing.status, 404);
    });

    await Promise.all(pending);
  } finally {
    if (child && child.exitCode === null) {
      child.kill();
      await waitExit(child, 2000);
    }
    try {
      fs.rmSync(fixture.tmpRoot, { recursive: true, force: true });
    } catch { /* best effort */ }
  }

  console.log(`\n${passed} passed${failed ? ', ' + failed + ' failed' : ''}`);
  if (failed) process.exitCode = 1;
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
