'use strict';

/**
 * Unit tests for:
 *  - Global in-place card modal window.FORMA_V3_OPEN_CARD_MODAL(cardIdOrCode)
 *    before Kanban tab is ever mounted, without switching active tab
 *  - In-modal linked-card navigation, back button, and close/Escape handling
 *  - Compact 1-line telemetry & relationship markers on Kanban and Production cards
 *
 * Strictly ASCII (Prohibition 19), zero project traces (Prohibition 16), dynamic IDs/dates only.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SCRIPT_PATH = path.resolve(__dirname, '..', 'web', 'js', 'v3-kanban-production.js');
const SCRIPT_SRC = fs.readFileSync(SCRIPT_PATH, 'utf8');

function dynCode(offset) {
  return 'card-' + (900 + offset);
}

function dynDate(offsetDays) {
  const d = new Date(Date.now() - (offsetDays || 0) * 86400000);
  return d.toISOString().slice(0, 10);
}

function createFakeDom(lang) {
  const byId = {};
  const listeners = {};

  function makeEl(tag, id) {
    const attrs = {};
    const children = [];
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      id: id || '',
      lang: lang || 'en',
      innerHTML: '',
      textContent: '',
      children,
      appendChild(child) {
        children.push(child);
        if (child && child.id) byId[child.id] = child;
        return child;
      },
      setAttribute(k, v) {
        attrs[k] = String(v);
        if (k === 'id') {
          el.id = String(v);
          byId[el.id] = el;
        }
      },
      getAttribute(k) {
        return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null;
      },
      closest(sel) {
        const m = String(sel).match(/^\[([a-z0-9-]+)(?:="([^"]*)")?\]$/i);
        if (!m) return null;
        const val = el.getAttribute(m[1]);
        if (val == null) return null;
        if (m[2] !== undefined && val !== m[2]) return null;
        return el;
      },
    };
    if (el.id) byId[el.id] = el;
    return el;
  }

  const head = makeEl('head', '');
  const body = makeEl('body', '');
  const documentElement = makeEl('html', '');
  documentElement.lang = lang || 'en';

  const doc = {
    head,
    body,
    documentElement,
    activeElement: null,
    getElementById(id) {
      return byId[id] || null;
    },
    createElement(tag) {
      return makeEl(tag, '');
    },
    addEventListener(type, fn) {
      if (!listeners[type]) listeners[type] = [];
      listeners[type].push(fn);
    },
    dispatchEvent(type, ev) {
      const list = listeners[type] || [];
      for (const fn of list) fn(ev);
    },
    _makeTarget(attrs) {
      const t = makeEl('button', '');
      for (const k of Object.keys(attrs || {})) t.setAttribute(k, attrs[k]);
      return t;
    },
    _byId: byId,
    _listeners: listeners,
  };

  return doc;
}

function buildSampleState() {
  const goalCode = dynCode(1);
  const parentCode = dynCode(2);
  const mainCode = dynCode(3);
  const depCode = dynCode(4);
  const blockedCode = dynCode(5);
  const unknownCode = dynCode(6);
  const today = dynDate(0);
  const yesterday = dynDate(1);

  return {
    codes: { goalCode, parentCode, mainCode, depCode, blockedCode, unknownCode },
    state: {
      generatedAt: today + 'T12:00:00Z',
      goals: {
        targetTasks: [
          {
            id: goalCode,
            cardId: goalCode,
            name: 'Unified Telemetry Goal',
            short: 'Telemetry Goal',
            done: 1,
            total: 4,
            cards: [goalCode, parentCode, mainCode, unknownCode],
          },
        ],
        orphans: [],
      },
      cards: [
        {
          id: goalCode + '-goal-root',
          code: goalCode,
          title: 'Unified Telemetry Goal',
          status: 'in-progress',
          priority: 'high',
          assignee: 'Intent',
          epic: '9. Results',
          epicNum: 9,
          contour: 'epic-9',
          route: 'epic-9',
          labels: ['#goal', 'wave-1'],
          created: yesterday,
          modified: today,
          isGoalTag: true,
          tokens: 4200,
          seconds: 32,
          attempts: 1,
          returns: 0,
        },
        {
          id: parentCode + '-parent-item',
          code: parentCode,
          title: 'Parent Orchestrator Task',
          status: 'done',
          priority: 'medium',
          assignee: 'Spec',
          epic: '6. Discussion',
          epicNum: 6,
          contour: 'epic-6',
          route: 'epic-6',
          labels: ['wave-1', 'from-' + goalCode],
          created: yesterday,
          modified: today,
          completedAt: today,
          forGoals: [goalCode],
          tokens: 8500,
          seconds: 65,
          attempts: 1,
          returns: 0,
        },
        {
          id: depCode + '-prereq-item',
          code: depCode,
          title: 'Prerequisite Schema Task',
          status: 'done',
          priority: 'medium',
          assignee: 'Run',
          epic: '7. Channels',
          epicNum: 7,
          contour: 'epic-7',
          route: 'epic-7',
          labels: ['wave-1'],
          created: yesterday,
          modified: today,
          completedAt: today,
          forGoals: [goalCode],
          tokens: 3100,
          seconds: 22,
          attempts: 1,
          returns: 0,
        },
        {
          id: mainCode + '-active-worker',
          code: mainCode,
          title: 'Active Worker With Full Telemetry',
          status: 'in-progress',
          priority: 'high',
          assignee: 'Run',
          epic: '7. Channels',
          epicNum: 7,
          contour: 'epic-7',
          route: 'epic-7',
          labels: ['wave-2', 'from-' + parentCode, 'after-' + depCode],
          created: yesterday,
          modified: today,
          forGoals: [goalCode],
          blocks: [blockedCode],
          tokens: 14500,
          cacheRead: 6000,
          seconds: 95,
          estUsd: 0.014,
          attempts: 3,
          returns: 2,
          fiveFields: {
            kind: 'tooling',
            delivers: 'Compact telemetry strip and global modal',
            criterion: 'All checks pass',
            attemptBudget: '3',
            whereNext: 'Next wave',
          },
          historyLines: [
            '`Spec`, ' + yesterday + ': stage card created.',
            '`Run`, ' + today + ': attempt, (14500 in / 420 out, 95s).',
          ],
          resultPreview: 'Implemented compact markers and global modal helper.',
        },
        {
          id: blockedCode + '-downstream-item',
          code: blockedCode,
          title: 'Downstream Verification Task',
          status: 'todo',
          priority: 'medium',
          assignee: 'Run',
          epic: '7. Channels',
          epicNum: 7,
          contour: 'epic-7',
          route: 'epic-7',
          labels: ['wave-3', 'after-' + mainCode],
          created: today,
          modified: today,
          forGoals: [goalCode],
          tokens: 0,
          seconds: 0,
          attempts: 0,
          returns: 0,
        },
        {
          id: unknownCode + '-no-spend-item',
          code: unknownCode,
          title: 'Fresh Backlog Item Without Telemetry',
          status: 'backlog',
          priority: 'low',
          assignee: 'Spec',
          epic: '7. Channels',
          epicNum: 7,
          contour: 'epic-7',
          route: 'epic-7',
          labels: ['wave-2'],
          created: today,
          modified: today,
          forGoals: [goalCode],
          tokens: 0,
          seconds: 0,
          attempts: 0,
          returns: 0,
        },
      ],
    },
  };
}

function createSandbox(opts) {
  const lang = (opts && opts.lang) || 'en';
  const doc = createFakeDom(lang);
  const tabCalls = [];
  const registeredStrings = { en: {}, ru: {} };
  const registeredTabs = {};
  let activeTab = (opts && opts.activeTab) || 'processes';

  const win = {
    __FORMA_V3_STATE__: opts && opts.useLegacyStateKey ? opts.state : undefined,
    FORMA_V3_STATE: opts && opts.useLegacyStateKey ? undefined : (opts && opts.state),
    FORMA_V3_SHELL: {
      getLang() { return lang; },
      registerStrings(code, dict) {
        Object.assign(registeredStrings[code] || (registeredStrings[code] = {}), dict);
      },
      setTab(tab) {
        tabCalls.push(tab);
        activeTab = tab;
      },
      getActiveTab() { return activeTab; },
    },
    FORMA_V3_TABS: {
      register(name, fn) { registeredTabs[name] = fn; },
    },
    v3t(key, fallback, vars) {
      const dict = registeredStrings[lang] || registeredStrings.en || {};
      const raw = Object.prototype.hasOwnProperty.call(dict, key)
        ? dict[key]
        : (fallback !== undefined ? fallback : key);
      if (!vars) return String(raw);
      return String(raw).replace(/\{(\w+)\}/g, (m, k) => (
        Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m
      ));
    },
    document: doc,
  };

  const sandbox = {
    window: win,
    document: doc,
    console,
    Math,
    Date,
    Number,
    String,
    Array,
    Object,
    RegExp,
    JSON,
    parseInt,
    parseFloat,
    isFinite,
    isNaN,
    setTimeout,
    clearTimeout,
  };
  sandbox.globalThis = sandbox;

  vm.createContext(sandbox);
  vm.runInContext(SCRIPT_SRC, sandbox, { filename: 'v3-kanban-production.js' });

  return {
    win,
    sandbox,
    doc,
    tabCalls,
    registeredTabs,
    registeredStrings,
    getActiveTab: () => activeTab,
  };
}

test('FORMA_V3_OPEN_CARD_MODAL initializes modal before Kanban mounts without switching tabs', () => {
  const { codes, state } = buildSampleState();
  const env = createSandbox({ state, activeTab: 'processes', useLegacyStateKey: true });

  // Kanban container exists in DOM but has NEVER been mounted
  const kbEl = env.doc.createElement('div');
  kbEl.setAttribute('id', 'view-kanban');
  env.doc.body.appendChild(kbEl);

  assert.equal(typeof env.win.FORMA_V3_OPEN_CARD_MODAL, 'function');
  assert.equal(env.sandbox.globalThis.FORMA_V3_OPEN_CARD_MODAL, env.win.FORMA_V3_OPEN_CARD_MODAL);
  assert.equal(env.doc.getElementById('v3-kp-styles'), null, 'styles not injected yet');
  assert.equal(env.doc.getElementById('v3kp-modal-root'), null, 'modal root not created yet');

  // Open by full slug id from __FORMA_V3_STATE__ while on Processes tab
  const opened = env.win.FORMA_V3_OPEN_CARD_MODAL(codes.mainCode + '-active-worker');
  assert.equal(opened, true);

  // Styles, modal root, and delegated listeners are now initialized
  assert.ok(env.doc.getElementById('v3-kp-styles'), 'styles injected on demand');
  const modalRoot = env.doc.getElementById('v3kp-modal-root');
  assert.ok(modalRoot, 'modal root created on demand');
  assert.equal(env.win.__v3kpBound, true, 'delegated listeners bound');

  // Active tab was NOT switched and Kanban was NOT mounted
  assert.equal(env.getActiveTab(), 'processes');
  assert.equal(env.tabCalls.length, 0);
  assert.equal(kbEl.innerHTML, '');

  // Full card modal content is rendered
  const html = modalRoot.innerHTML;
  assert.match(html, new RegExp(codes.mainCode));
  assert.match(html, /Active Worker With Full Telemetry/);
  assert.match(html, /7\. Channels/);
  assert.match(html, /#7 Run/);
  assert.match(html, /Run/);
  assert.match(html, /Telemetry Goal/);
  assert.match(html, new RegExp(codes.parentCode));
  assert.match(html, new RegExp(codes.depCode));
  assert.match(html, new RegExp(codes.blockedCode));
  assert.match(html, /Implemented compact markers and global modal helper/);
  assert.match(html, /14\.5k|15k|14\.5K|15K/);

  // Unknown card returns false cleanly
  assert.equal(env.win.FORMA_V3_OPEN_CARD_MODAL('card-099'), false);
});

test('in-modal linked card click navigates inside modal, back works, and close stays on active tab', () => {
  const { codes, state } = buildSampleState();
  const env = createSandbox({ state, activeTab: 'goals' });

  assert.equal(env.win.FORMA_V3_OPEN_CARD_MODAL(codes.mainCode), true);
  const modalRoot = env.doc.getElementById('v3kp-modal-root');
  assert.match(modalRoot.innerHTML, new RegExp(codes.mainCode));

  // Click linked parent card inside modal
  const linkTarget = env.doc._makeTarget({ 'data-kb-open': codes.parentCode });
  env.doc.dispatchEvent('click', {
    target: linkTarget,
    stopPropagation() {},
  });

  // Modal navigated in-place to parentCode with back button to mainCode
  assert.match(modalRoot.innerHTML, new RegExp(codes.parentCode));
  assert.match(modalRoot.innerHTML, /Parent Orchestrator Task/);
  assert.match(modalRoot.innerHTML, new RegExp('data-kb-back="1"[^>]*>[^<]*' + codes.mainCode));
  assert.equal(env.getActiveTab(), 'goals');
  assert.equal(env.tabCalls.length, 0);

  // Click Back button inside modal
  const backTarget = env.doc._makeTarget({ 'data-kb-back': '1' });
  env.doc.dispatchEvent('click', {
    target: backTarget,
    stopPropagation() {},
  });
  assert.match(modalRoot.innerHTML, new RegExp(codes.mainCode));
  assert.equal(env.getActiveTab(), 'goals');

  // Click Close button -> clears modal, active tab unchanged
  const closeTarget = env.doc._makeTarget({ 'data-v3kp-close': '1' });
  env.doc.dispatchEvent('click', {
    target: closeTarget,
    stopPropagation() {},
  });
  assert.equal(modalRoot.innerHTML, '');
  assert.equal(env.getActiveTab(), 'goals');
  assert.equal(env.tabCalls.length, 0);

  // Re-open and close via Escape key
  assert.equal(env.win.FORMA_V3_OPEN_CARD_MODAL(codes.depCode), true);
  assert.match(modalRoot.innerHTML, new RegExp(codes.depCode));
  env.doc.dispatchEvent('keydown', { key: 'Escape' });
  assert.equal(modalRoot.innerHTML, '');
  assert.equal(env.getActiveTab(), 'goals');
});

test('Kanban cards render compact 1-line telemetry and relationship markers', () => {
  const { codes, state } = buildSampleState();
  const env = createSandbox({ state, activeTab: 'kanban' });

  const kbEl = env.doc.createElement('div');
  kbEl.setAttribute('id', 'view-kanban');
  env.doc.body.appendChild(kbEl);

  env.registeredTabs.kanban(kbEl, state);

  // Verify 1-line CSS rule exists
  const styleEl = env.doc.getElementById('v3-kp-styles');
  assert.ok(styleEl);
  assert.match(styleEl.textContent, /\.v3kp-marker-strip\{[^}]*flex-wrap:nowrap[^}]*white-space:nowrap/);

  const html = kbEl.innerHTML;
  const cardBlocks = html.split('<button type="button" class="v3kp-card"');
  const mainBlock = cardBlocks.find((b) => b.includes('data-kb-open="' + codes.mainCode + '"'));
  const unknownBlock = cardBlocks.find((b) => b.includes('data-kb-open="' + codes.unknownCode + '"'));

  assert.ok(mainBlock, 'main card rendered in Kanban');
  assert.match(mainBlock, /class="v3kp-marker-strip" data-marker-mode="kanban"/);
  assert.match(mainBlock, /data-mk-goal="1"[^>]*>#goal Telemetry Goal/);
  assert.match(mainBlock, /data-mk-wave="wave-2"[^>]*>wave-2/);
  assert.match(mainBlock, /data-mk-blocks="1"[^>]*>blocks 1/);
  assert.match(mainBlock, /data-mk-deps="1"[^>]*>waits 1/);
  assert.match(mainBlock, /data-mk-telemetry="known"[^>]*>~15K \u00b7 1m 35s/);
  assert.match(mainBlock, /data-mk-retries="2"[^>]*>\u21ba 2/);

  assert.ok(unknownBlock, 'unknown telemetry card rendered in Kanban');
  assert.match(unknownBlock, /data-mk-telemetry="unknown"[^>]*>.*unknown/);
  assert.doesNotMatch(unknownBlock, /data-mk-retries=/);
});

test('Production flow card headers render compact 1-line markers (#goal, wave, blocks/after, spend)', () => {
  const { codes, state } = buildSampleState();
  const env = createSandbox({ state, activeTab: 'production' });

  const prEl = env.doc.createElement('div');
  prEl.setAttribute('id', 'view-production');
  env.doc.body.appendChild(prEl);

  env.registeredTabs.production(prEl, state);

  const html = prEl.innerHTML;
  const pillBlocks = html.split('<li class="v3kp-pp');
  const mainPill = pillBlocks.find((b) => b.includes('data-prod-pill="' + codes.mainCode + '"'));
  const unknownPill = pillBlocks.find((b) => b.includes('data-prod-pill="' + codes.unknownCode + '"'));

  assert.ok(mainPill, 'main card rendered in Production flow');
  // Marker strip must be inside the card header (.v3kp-pp-head), before .v3kp-pp-body
  const headPart = mainPill.split('<div class="v3kp-pp-body">')[0];
  assert.match(headPart, /class="v3kp-marker-strip" data-marker-mode="production"/);
  assert.match(headPart, /data-mk-goal="1"[^>]*>#goal Telemetry Goal/);
  assert.match(headPart, /data-mk-wave="wave-2"[^>]*>wave-2/);
  assert.match(headPart, /data-mk-blocks="1"[^>]*>blocks 1/);
  assert.match(headPart, /data-mk-deps="1"[^>]*>after 1/);
  assert.match(headPart, /data-mk-telemetry="known"[^>]*>~15K \u00b7 1m 35s/);
  assert.match(headPart, /data-mk-retries="2"[^>]*>\u21ba 2/);

  assert.ok(unknownPill, 'unknown telemetry card rendered in Production flow');
  const unkHead = unknownPill.split('<div class="v3kp-pp-body">')[0];
  assert.match(unkHead, /data-mk-telemetry="unknown"[^>]*>.*unknown/);
  assert.doesNotMatch(unkHead, /data-mk-retries=/);
});

test('EN/RU inline marker strings have full parity and RU renders localized labels', () => {
  const { codes, state } = buildSampleState();
  const env = createSandbox({ state, activeTab: 'kanban', lang: 'ru' });

  const expectedKeys = [
    'v3.kp.mk.waits',
    'v3.kp.mk.after',
    'v3.kp.mk.unknown',
    'v3.kp.mk.unknownTitle',
    'v3.kp.mk.telemetryTitle',
    'v3.kp.mk.retriesTitle',
    'v3.kp.mk.goalTitle',
  ];
  for (const k of expectedKeys) {
    assert.ok(env.registeredStrings.en[k], 'EN string missing: ' + k);
    assert.ok(env.registeredStrings.ru[k], 'RU string missing: ' + k);
  }

  const kbEl = env.doc.createElement('div');
  kbEl.setAttribute('id', 'view-kanban');
  env.doc.body.appendChild(kbEl);
  env.registeredTabs.kanban(kbEl, state);

  assert.match(kbEl.innerHTML, /\u0436\u0434\u0451\u0442 1/);
  assert.match(kbEl.innerHTML, /\u0431\u043b\u043e\u043a\u0438\u0440\. 1/);

  const prEl = env.doc.createElement('div');
  prEl.setAttribute('id', 'view-production');
  env.doc.body.appendChild(prEl);
  env.registeredTabs.production(prEl, state);

  assert.match(prEl.innerHTML, /\u043f\u043e\u0441\u043b\u0435 1/);
  assert.ok(prEl.innerHTML.includes(codes.mainCode));
});

test('flowStageState highlights real card.assignee (Spec/Kit/Run) and separates Intent approve from post-Run acceptance', () => {
  const { state } = buildSampleState();
  const env = createSandbox({ state, activeTab: 'production' });
  const flowStageState = env.win.FORMA_V3_KP.flowStageState;
  assert.equal(typeof flowStageState, 'function');

  const approveTrace = [
    { node: 'Intent', summary: 'stage approve - approved 5 fields', kind: 'approval', isReturn: false },
  ];

  // When in-progress with Spec, Spec is active (orange), Run is pending, and Intent acceptance (7th) is pending (NOT green from approve!)
  const specCard = { status: 'in-progress', assignee: 'Spec' };
  assert.equal(flowStageState(specCard, 'entry', approveTrace), 'done');
  assert.equal(flowStageState(specCard, 'approval', approveTrace), 'done');
  assert.equal(flowStageState(specCard, 'spec', approveTrace), 'active');
  assert.equal(flowStageState(specCard, 'run', approveTrace), 'pending');
  assert.equal(flowStageState(specCard, 'intent', approveTrace), 'pending');

  // When in-progress with Kit, Kit is active, Run is pending
  const kitCard = { status: 'in-progress', assignee: 'Kit' };
  assert.equal(flowStageState(kitCard, 'kit', approveTrace), 'active');
  assert.equal(flowStageState(kitCard, 'run', approveTrace), 'pending');

  // When in-progress with Run, Run is active
  const runCard = { status: 'in-progress', assignee: 'Run' };
  assert.equal(flowStageState(runCard, 'run', approveTrace), 'active');
  assert.equal(flowStageState(runCard, 'intent', approveTrace), 'pending');

  // Intent (7th position) turns done ONLY after a real post-Run stage check/accept event
  const acceptedTrace = [
    { node: 'Intent', summary: 'stage approve - approved 5 fields', kind: 'approval', isReturn: false },
    { node: 'Run', summary: 'stage exec - completed', kind: 'attempt', isReturn: false },
    { node: 'Intent', summary: 'stage check - accepted', kind: 'check', isReturn: false },
  ];
  const coreCard = { status: 'in-progress', assignee: 'Core' };
  assert.equal(flowStageState(coreCard, 'run', acceptedTrace), 'done');
  assert.equal(flowStageState(coreCard, 'intent', acceptedTrace), 'done');
  assert.equal(flowStageState(coreCard, 'core', acceptedTrace), 'active');
});

test('Production tags row omits Fresh, hides No goal when 0, and resets orphanOnly on quick-filter switch', () => {
  const { codes, state } = buildSampleState();
  const env = createSandbox({ state, activeTab: 'production' });
  const prEl = env.doc.createElement('div');
  prEl.setAttribute('id', 'view-production');
  env.doc.body.appendChild(prEl);

  env.registeredTabs.production(prEl, state);
  assert.doesNotMatch(prEl.innerHTML, /data-prod-qf="fresh"/);
  assert.doesNotMatch(prEl.innerHTML, /id="v3kp-pr-orphanonly"/);

  // Now add an orphan card and re-render
  state.goals.orphans = [codes.unknownCode];
  env.registeredTabs.production(prEl, state);
  assert.match(prEl.innerHTML, /id="v3kp-pr-orphanonly"/);
  assert.match(prEl.innerHTML, /No goal/);

  // Click No goal filter -> narrows to orphan only
  const orphBtn = env.doc._makeTarget({ id: 'v3kp-pr-orphanonly' });
  env.doc.dispatchEvent('click', { target: orphBtn, stopPropagation() {} });
  assert.ok(prEl.innerHTML.includes(codes.unknownCode));
  assert.ok(!prEl.innerHTML.includes('data-prod-pill="' + codes.mainCode + '"'));

  // Switch to In work now -> MUST reset orphanOnly so mainCode appears (list never sticks empty!)
  const workingBtn = env.doc._makeTarget({ 'data-prod-qf': 'working' });
  env.doc.dispatchEvent('click', { target: workingBtn, stopPropagation() {} });
  assert.ok(prEl.innerHTML.includes('data-prod-pill="' + codes.mainCode + '"'));
});

test('Card files block renders clickable chips under Result in expanded Production card and global modal', () => {
  const { codes, state } = buildSampleState();
  state.production = {
    items: [
      {
        id: 'art-1',
        code: codes.mainCode,
        title: 'Implementation Report',
        kind: 'docs',
        status: 'done',
        path: 'project/cards/' + codes.mainCode + '/REPORT.md',
      },
      {
        id: 'art-2',
        code: codes.mainCode,
        title: 'Preview Screenshot',
        kind: 'asset',
        status: 'done',
        path: 'project/cards/' + codes.mainCode + '/preview.png',
      },
    ],
  };

  const env = createSandbox({ state, activeTab: 'production' });
  const prEl = env.doc.createElement('div');
  prEl.setAttribute('id', 'view-production');
  env.doc.body.appendChild(prEl);

  env.registeredTabs.production(prEl, state);

  // Expand mainCode in Production flow
  const togTarget = env.doc._makeTarget({ 'data-prod-toggle': codes.mainCode });
  env.doc.dispatchEvent('click', { target: togTarget, stopPropagation() {} });
  assert.match(prEl.innerHTML, new RegExp('Card files \\(project/cards/' + codes.mainCode + '/\\): 2'));
  assert.match(prEl.innerHTML, /data-prod-art="art-1"/);
  assert.match(prEl.innerHTML, /REPORT\.md/);
  assert.match(prEl.innerHTML, /preview\.png/);

  // Open global card modal for mainCode -> also renders Card files block under Result
  assert.equal(env.win.FORMA_V3_OPEN_CARD_MODAL(codes.mainCode), true);
  const modalRoot = env.doc.getElementById('v3kp-modal-root');
  assert.match(modalRoot.innerHTML, new RegExp('Card files \\(project/cards/' + codes.mainCode + '/\\): 2'));
  assert.match(modalRoot.innerHTML, /data-prod-art="art-2"/);
});
