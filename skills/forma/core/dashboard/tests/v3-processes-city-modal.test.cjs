'use strict';

/**
 * Unit tests for V3 Processes (v3-economy-processes.js) and City (v3-city.js):
 *  - Clicking any card in wave drawers or Standalone drawer opens
 *    window.FORMA_V3_OPEN_CARD_MODAL(cardId) in-place without switching tabs
 *  - Keyboard activation (Enter / Space) and accessibility attributes
 *  - Compact 1-line telemetry and relationship markers (#goal, Umbrella #goal,
 *    tokens/time or unknown, retries > 0, blocks / after)
 *  - Human-friendly wave labels in Processes (No goal / Goal #N in EN and RU, zero #legacy)
 *
 * Strictly ASCII (Prohibition 19), zero project traces (Prohibition 16), dynamic IDs/dates only.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const EP_PATH = path.resolve(__dirname, '..', 'web', 'js', 'v3-economy-processes.js');
const CITY_PATH = path.resolve(__dirname, '..', 'web', 'js', 'v3-city.js');
const EP_SRC = fs.readFileSync(EP_PATH, 'utf8');
const CITY_SRC = fs.readFileSync(CITY_PATH, 'utf8');

function dynNum(offset) {
  return 910 + offset;
}

function dynCode(offset) {
  return 'card-' + dynNum(offset);
}

function dynDate(offsetDays) {
  const d = new Date(Date.now() - (offsetDays || 0) * 86400000);
  return d.toISOString().slice(0, 10);
}

function parseAttrElements(html, attrName) {
  const results = [];
  const re = new RegExp('<([a-z0-9]+)([^>]*\\b' + attrName + '="([^"]*)"[^>]*)>', 'gi');
  let m;
  while ((m = re.exec(html)) !== null) {
    const tag = m[1].toUpperCase();
    const rawAttrs = m[2];
    const attrs = {};
    const attrRe = /([a-z0-9-]+)="([^"]*)"/gi;
    let am;
    while ((am = attrRe.exec(rawAttrs)) !== null) {
      attrs[am[1]] = am[2];
    }
    const listeners = {};
    results.push({
      tagName: tag,
      attrs,
      getAttribute(k) {
        return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null;
      },
      addEventListener(type, fn) {
        if (!listeners[type]) listeners[type] = [];
        listeners[type].push(fn);
      },
      dispatch(type, ev) {
        const list = listeners[type] || [];
        for (const fn of list) fn(ev || {});
      },
      closest(sel) {
        const sm = String(sel).match(/^\[([a-z0-9-]+)(?:="([^"]*)")?\]$/i);
        if (!sm) return null;
        const v = this.getAttribute(sm[1]);
        if (v == null) return null;
        if (sm[2] !== undefined && v !== sm[2]) return null;
        return this;
      },
    });
  }
  return results;
}

function createMockContainer(id) {
  let html = '';
  let cached = {};
  const container = {
    id: id || 'mock-view',
    onclick: null,
    onkeydown: null,
    get innerHTML() {
      return html;
    },
    set innerHTML(val) {
      html = String(val || '');
      cached = {};
    },
    querySelectorAll(sel) {
      if (cached[sel]) return cached[sel];
      let res = [];
      if (sel === '[data-open-card]') res = parseAttrElements(html, 'data-open-card');
      else if (sel === '[data-open-wave]') res = parseAttrElements(html, 'data-open-wave');
      else if (sel === '[data-ep-tip]') res = [];
      else if (sel === '[data-proc-wfilter] button') res = parseAttrElements(html, 'data-val').filter((el) => ['current', 'incomplete', 'done', 'all'].includes(el.getAttribute('data-val')));
      else if (sel === '[data-proc-rmode] button') res = [];
      else if (sel === '[data-proc-tfilter] button') res = [];
      cached[sel] = res;
      return res;
    },
    querySelector(sel) {
      if (sel === '#ep-wd-close') {
        const matches = parseAttrElements(html, 'id').filter((el) => el.getAttribute('id') === 'ep-wd-close');
        return matches[0] || null;
      }
      return null;
    },
  };
  return container;
}

function createFakeDoc(lang) {
  const byId = {};
  function makeNode(tag) {
    const attrs = {};
    const node = {
      tagName: String(tag || 'div').toUpperCase(),
      id: '',
      innerHTML: '',
      textContent: '',
      children: [],
      appendChild(c) {
        this.children.push(c);
        if (c && c.id) byId[c.id] = c;
        return c;
      },
      setAttribute(k, v) {
        attrs[k] = String(v);
        if (k === 'id') {
          this.id = String(v);
          byId[this.id] = this;
        }
      },
      getAttribute(k) {
        return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null;
      },
      addEventListener() {},
    };
    return node;
  }
  const head = makeNode('head');
  const body = makeNode('body');
  const documentElement = makeNode('html');
  documentElement.lang = lang || 'en';
  return {
    head,
    body,
    documentElement,
    getElementById(id) { return byId[id] || null; },
    createElement(tag) { return makeNode(tag); },
    createElementNS(ns, tag) { return makeNode(tag); },
    addEventListener() {},
  };
}

function buildSampleState() {
  const goalNum = dynNum(1);
  const goalCode = dynCode(1);
  const workerCode = dynCode(2);
  const blockedCode = dynCode(3);
  const legacyWaveCode = dynCode(4);
  const soloCode = dynCode(5);
  const today = dynDate(0);

  return {
    codes: { goalNum, goalCode, workerCode, blockedCode, legacyWaveCode, soloCode },
    state: {
      generatedAt: today + 'T10:00:00Z',
      project: { name: 'Generic Workspace', attemptBudget: 3, modelsCount: 2, providersCount: 1 },
      summary: {
        totalCards: 5,
        doneCards: 1,
        activeCards: 4,
        firstTryPct: 80,
        totalTokens: 21000,
        cacheSharePct: 40,
        tariffUsdEst: 0.02,
        byStatus: { backlog: 1, assigned: 1, inProgress: 2, review: 0, done: 1 },
        standalone: { total: 1, done: 0, active: 1 },
        warnings: [],
      },
      goals: {
        targetTasks: [
          {
            id: goalCode,
            cardId: goalCode,
            name: 'Unified Dashboard Experience',
            short: 'Unified Dashboard',
            done: 1,
            total: 3,
            cards: [goalCode, workerCode, blockedCode],
          },
        ],
        orphans: [],
      },
      waves: [
        { id: 'wave-1', name: 'W1', total: 3, done: 1, active: 2, tokens: 18500, cards: [goalCode, workerCode, legacyWaveCode] },
        { id: 'wave-2', name: 'W2', total: 1, done: 0, active: 1, tokens: 0, cards: [blockedCode] },
      ],
      cards: [
        {
          id: goalCode,
          code: goalCode,
          num: goalNum,
          title: 'Umbrella Dashboard Goal',
          status: 'in-progress',
          assignee: 'Intent',
          epicNum: 9,
          wave: 'wave-1',
          fromCard: goalCode,
          labels: ['#goal', 'wave-1'],
          isGoalTag: true,
          tokens: 6000,
          seconds: 45,
          attempts: 1,
          returns: 0,
        },
        {
          id: workerCode,
          code: workerCode,
          num: dynNum(2),
          title: 'Active Telemetry Worker',
          status: 'in-progress',
          assignee: 'Run',
          epicNum: 7,
          wave: 'wave-1',
          fromCard: goalCode,
          forGoals: [goalCode],
          labels: ['wave-1', 'from-' + goalCode, 'after-' + goalCode],
          blocks: [blockedCode],
          tokens: 12500,
          seconds: 95,
          attempts: 3,
          returns: 2,
        },
        {
          id: blockedCode,
          code: blockedCode,
          num: dynNum(3),
          title: 'Downstream Blocked Task',
          status: 'todo',
          assignee: 'Run',
          epicNum: 7,
          wave: 'wave-2',
          fromCard: goalCode,
          forGoals: [goalCode],
          labels: ['wave-2', 'after-' + workerCode],
          tokens: 0,
          seconds: 0,
          attempts: 0,
          returns: 0,
        },
        {
          id: legacyWaveCode,
          code: legacyWaveCode,
          num: dynNum(4),
          title: 'Historical Wave Task Without Goal',
          status: 'done',
          isDone: true,
          assignee: 'Run',
          epicNum: 7,
          wave: 'wave-1',
          labels: ['wave-1'],
          tokens: 2500,
          seconds: 20,
          attempts: 1,
          returns: 0,
        },
        {
          id: soloCode,
          code: soloCode,
          num: dynNum(5),
          title: 'Standalone Task Outside Waves',
          status: 'backlog',
          assignee: 'Spec',
          epicNum: 6,
          forGoals: [goalCode],
          labels: ['for-goal:' + goalCode],
          tokens: 0,
          seconds: 0,
          attempts: 0,
          returns: 0,
        },
      ],
      economy: {
        totals: { tokensTotal: 21000, tariffUsdEst: 0.02, attemptsTotal: 5, retriesTotal: 2, cardsWorked: 3, cardsWithSpend: 3 },
        byEngine: [],
        byRole: [],
        byWeek: [],
      },
      forma: { nodes: [], helpers: [], roles: [], skills: [], scripts: [], guards: [], connectors: [], hooks: [], boards: [] },
      graphs: { totalResources: 0, byClass: {}, graphsBuilt: 0 },
      docs: { totalDocFiles: 0, experienceFiles: 0, adrFiles: 0, coveragePct: 0, sections: [] },
    },
  };
}

function createSandbox(scriptSrc, lang) {
  const doc = createFakeDoc(lang || 'en');
  const registeredStrings = { en: {}, ru: {} };
  const registeredTabs = {};
  const modalCalls = [];
  const navCalls = [];

  const win = {
    FORMA_V3_SHELL: {
      getLang() { return lang || 'en'; },
      registerStrings(code, dict) {
        Object.assign(registeredStrings[code] || (registeredStrings[code] = {}), dict);
      },
      escapeHtml(s) {
        return String(s == null ? '' : s)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      },
      fmtNum(n) { return String(Number(n) || 0); },
      fmtTok(n) {
        const v = Number(n) || 0;
        if (v >= 1000) return (v / 1000).toFixed(1) + 'K';
        return String(v);
      },
      fmtUsd(n) { return '$' + (Number(n) || 0).toFixed(2); },
      setTab(tab) { navCalls.push(tab); },
    },
    FORMA_V3_TABS: {
      register(name, fn) { registeredTabs[name] = fn; },
    },
    FORMA_V3_OPEN_CARD_MODAL(cardId) {
      modalCalls.push(cardId);
    },
    v3t(key, fallback, vars) {
      const dict = registeredStrings[lang || 'en'] || registeredStrings.en || {};
      const raw = Object.prototype.hasOwnProperty.call(dict, key)
        ? dict[key]
        : (fallback !== undefined ? fallback : key);
      if (!vars) return String(raw);
      return String(raw).replace(/\{(\w+)\}/g, (m, k) => (
        Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m
      ));
    },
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
    isFinite,
    parseInt,
    parseFloat,
  };
  win.window = win;
  win.globalThis = win;

  vm.runInNewContext(scriptSrc, win, { filename: 'dashboard-tab.js' });
  return { win, doc, registeredTabs, modalCalls, navCalls };
}

test('Processes: flat sequential wave pills (W1..WN) without #legacy or per-goal duplication', () => {
  const { state } = buildSampleState();

  const enBox = createSandbox(EP_SRC, 'en');
  const enContainer = createMockContainer('view-processes');
  enBox.registeredTabs.processes(enContainer, state);

  assert.doesNotMatch(enContainer.innerHTML, /#legacy/i, 'EN Processes must not render #legacy');
  const w1Pills = enContainer.querySelectorAll('[data-open-wave]').filter((el) => el.getAttribute('data-open-wave') === 'wave-1' && String(el.getAttribute('class') || '').includes('ep-wpill'));
  assert.equal(w1Pills.length, 1, 'wave-1 must appear once as a single sequential wave pill');
  assert.match(enContainer.innerHTML, />W1</);

  const ruBox = createSandbox(EP_SRC, 'ru');
  const ruContainer = createMockContainer('view-processes');
  ruBox.registeredTabs.processes(ruContainer, state);
  assert.doesNotMatch(ruContainer.innerHTML, /#legacy/i, 'RU Processes must not render #legacy');
  assert.match(ruContainer.innerHTML, />W1</);
});

test('Processes: clicking wave drawer card and Standalone drawer card opens modal in-place with 1-line markers', () => {
  const { codes, state } = buildSampleState();
  const box = createSandbox(EP_SRC, 'en');
  const container = createMockContainer('view-processes');
  box.registeredTabs.processes(container, state);

  // Open wave-1 drawer
  const wavePills = container.querySelectorAll('[data-open-wave]');
  const targetWavePill = wavePills.find((el) => el.getAttribute('data-open-wave') === 'wave-1');
  assert.ok(targetWavePill, 'Expected wave-1 pill');
  targetWavePill.dispatch('click', {});

  // Verify compact 1-line markers inside wave drawer
  assert.match(container.innerHTML, /class="ep-task-mk"/, 'Expected 1-line marker strip in Processes drawer');
  assert.match(container.innerHTML, /data-mk-umbrella="1"/, 'Expected Umbrella #goal badge on goal card');
  assert.match(container.innerHTML, /Umbrella #goal/);
  assert.match(container.innerHTML, /data-mk-telemetry="known"/, 'Expected known telemetry pill');
  assert.match(container.innerHTML, /data-mk-retries="2"/, 'Expected retries badge');
  assert.match(container.innerHTML, /\u21ba 2/);
  assert.match(container.innerHTML, /data-mk-blocks="1"/, 'Expected blocks counter');
  assert.match(container.innerHTML, /data-mk-after="1"/, 'Expected after counter');

  // Click worker card -> opens global modal in-place without switching tab
  const openCards = container.querySelectorAll('[data-open-card]');
  const workerEl = openCards.find((el) => el.getAttribute('data-open-card') === codes.workerCode);
  assert.ok(workerEl, 'Expected worker card with data-open-card');
  assert.equal(workerEl.getAttribute('role'), 'button');
  assert.equal(workerEl.getAttribute('tabindex'), '0');
  workerEl.dispatch('click', {});
  assert.deepEqual(box.modalCalls, [codes.workerCode]);
  assert.equal(box.navCalls.length, 0, 'Must not switch tab on card click');

  // Keyboard Enter opens modal in-place
  workerEl.dispatch('keydown', { key: 'Enter', preventDefault() {} });
  assert.deepEqual(box.modalCalls, [codes.workerCode, codes.workerCode]);

  // Open Standalone drawer via Incomplete filter (Standalone is not a wave, so it lives in Incomplete/All, never Current)
  const soloState = JSON.parse(JSON.stringify(state));
  soloState.cards.find((c) => c.code === codes.soloCode).status = 'in-progress';
  box.registeredTabs.processes(container, soloState);
  const incBtn = container.querySelectorAll('[data-proc-wfilter] button').find((el) => el.getAttribute('data-val') === 'incomplete');
  assert.ok(incBtn, 'Expected Incomplete filter button');
  incBtn.onclick();
  const soloPill = container.querySelectorAll('[data-open-wave]').find((el) => el.getAttribute('data-open-wave') === 'standalone');
  assert.ok(soloPill, 'Expected Standalone pill in Incomplete filter');
  soloPill.dispatch('click', {});

  assert.match(container.innerHTML, /data-mk-telemetry="unknown"/, 'Expected unknown telemetry marker on fresh standalone card');
  assert.match(container.innerHTML, /data-mk-goal="1"/, 'Expected parent #goal marker on standalone card');

  const soloCardEl = container.querySelectorAll('[data-open-card]').find((el) => el.getAttribute('data-open-card') === codes.soloCode);
  assert.ok(soloCardEl, 'Expected standalone card with data-open-card');
  soloCardEl.dispatch('click', {});
  assert.equal(box.modalCalls[box.modalCalls.length - 1], codes.soloCode);
  assert.equal(box.navCalls.length, 0, 'Standalone card click must not switch tab');
});

test('City: clicking wave drawer card and Standalone drawer card opens modal in-place with 1-line markers', () => {
  const { codes, state } = buildSampleState();
  const box = createSandbox(CITY_SRC, 'ru');
  const container = createMockContainer('view-city');
  const ctx = {
    mode: 'real',
    navigate(tab) {
      box.navCalls.push(tab);
    },
  };
  box.registeredTabs.city(container, state, ctx);

  // Open wave-1 drawer via container.onclick
  container.onclick({
    target: {
      closest(sel) {
        if (sel === '[data-drawer-key]') {
          return { getAttribute: () => 'wave:wave-1' };
        }
        return null;
      },
    },
  });

  // Verify no data-nav-tab="kanban" on drawer cards and markers are present
  assert.doesNotMatch(container.innerHTML, /class="wd-task"[^>]*data-nav-tab="kanban"/);
  assert.match(container.innerHTML, /class="wd-task-mk"/, 'Expected 1-line marker strip in City drawer');
  assert.match(container.innerHTML, /data-mk-umbrella="1"/, 'Expected Umbrella #goal badge in City drawer');
  assert.match(container.innerHTML, /\u0417\u043e\u043d\u0442\u0438\u043a #goal/, 'Expected RU Umbrella #goal label');
  assert.match(container.innerHTML, /data-mk-telemetry="known"/);
  assert.match(container.innerHTML, /data-mk-retries="2"/);
  assert.match(container.innerHTML, /data-mk-blocks="1"/);
  assert.match(container.innerHTML, /data-mk-after="1"/);

  // Click card inside City wave drawer -> calls FORMA_V3_OPEN_CARD_MODAL without ctx.navigate
  const cardBtn = parseAttrElements(container.innerHTML, 'data-open-card')
    .find((el) => el.getAttribute('data-open-card') === codes.workerCode);
  assert.ok(cardBtn, 'Expected worker card in City wave drawer');
  container.onclick({ target: cardBtn, preventDefault() {} });
  assert.deepEqual(box.modalCalls, [codes.workerCode]);
  assert.equal(box.navCalls.length, 0, 'City card click must not navigate to Kanban');

  // Keyboard Enter on City card
  container.onkeydown({ key: 'Enter', target: cardBtn, preventDefault() {} });
  assert.deepEqual(box.modalCalls, [codes.workerCode, codes.workerCode]);

  // Open Standalone drawer in City and click standalone card
  container.onclick({
    target: {
      closest(sel) {
        if (sel === '[data-drawer-key]') {
          return { getAttribute: () => 'standalone' };
        }
        return null;
      },
    },
  });

  assert.match(container.innerHTML, /data-mk-telemetry="unknown"/, 'Expected unknown telemetry on City standalone card');
  const soloBtn = parseAttrElements(container.innerHTML, 'data-open-card')
    .find((el) => el.getAttribute('data-open-card') === codes.soloCode);
  assert.ok(soloBtn, 'Expected standalone card in City drawer');
  container.onclick({ target: soloBtn, preventDefault() {} });
  assert.equal(box.modalCalls[box.modalCalls.length - 1], codes.soloCode);
  assert.equal(box.navCalls.length, 0, 'City standalone card click must not navigate to Kanban');
});
