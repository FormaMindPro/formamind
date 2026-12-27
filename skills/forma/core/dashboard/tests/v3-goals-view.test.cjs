'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SRC_PATH = path.resolve(__dirname, '..', 'web', 'js', 'v3-graphs-goals-forma.js');
const SRC_CODE = fs.readFileSync(SRC_PATH, 'utf8');

// Dynamic generators only (Prohibition 16: zero hardcoded card codes or dates)
const BASE_NUM = 500 + (process.pid % 200);
function dynCardId(offset) {
  return 'card-' + String(BASE_NUM + offset);
}
function dynDate(daysAgo) {
  return new Date(Date.now() - (daysAgo || 0) * 86400000).toISOString().slice(0, 10);
}

// Lightweight DOM + HTML attribute scanner for unit-testing vanilla browser renderers
function parseElementsFromHtml(html) {
  const nodes = [];
  const tagRe = /<([a-zA-Z0-9-]+)([^>]*)>/g;
  let m;
  while ((m = tagRe.exec(html)) !== null) {
    const tag = m[1].toLowerCase();
    const rawAttrs = m[2] || '';
    const attrs = {};
    const attrRe = /([a-zA-Z0-9_:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g;
    let am;
    while ((am = attrRe.exec(rawAttrs)) !== null) {
      attrs[am[1]] = am[2] !== undefined ? am[2] : (am[3] !== undefined ? am[3] : '');
    }
    const listeners = {};
    const el = {
      tagName: tag.toUpperCase(),
      attrs,
      value: attrs.value || '',
      classList: {
        _set: new Set(String(attrs.class || '').split(/\s+/).filter(Boolean)),
        add(c) { this._set.add(c); },
        remove(c) { this._set.delete(c); },
        contains(c) { return this._set.has(c); },
      },
      getAttribute(name) {
        return Object.prototype.hasOwnProperty.call(attrs, name) ? attrs[name] : null;
      },
      addEventListener(ev, fn) {
        if (!listeners[ev]) listeners[ev] = [];
        listeners[ev].push(fn);
      },
      dispatch(ev, payload) {
        const fns = listeners[ev] || [];
        for (const fn of fns) fn(payload || { target: el, preventDefault() {} });
      },
      click() {
        this.dispatch('click');
      },
      focus() {},
      setSelectionRange() {},
      scrollIntoView() {},
    };
    nodes.push(el);
  }
  return nodes;
}

function matchesSingleSelector(el, sel) {
  const s = sel.trim();
  if (!s) return false;
  if (s.startsWith('#')) {
    return el.getAttribute('id') === s.slice(1);
  }
  const attrEq = /^\[([a-zA-Z0-9_:-]+)="([^"]*)"\]$/.exec(s);
  if (attrEq) {
    return el.getAttribute(attrEq[1]) === attrEq[2];
  }
  const attrPresence = /^\[([a-zA-Z0-9_:-]+)\]$/.exec(s);
  if (attrPresence) {
    return el.getAttribute(attrPresence[1]) !== null;
  }
  if (s.startsWith('.')) {
    return el.classList.contains(s.slice(1));
  }
  return el.tagName.toLowerCase() === s.toLowerCase();
}

function matchesSelector(el, selector) {
  return String(selector || '')
    .split(',')
    .some((part) => matchesSingleSelector(el, part));
}

function createHost() {
  let html = '';
  let parsed = [];
  const host = {
    get innerHTML() { return html; },
    set innerHTML(val) {
      html = String(val || '');
      parsed = parseElementsFromHtml(html);
    },
    querySelectorAll(sel) {
      return parsed.filter((el) => matchesSelector(el, sel));
    },
    querySelector(sel) {
      return parsed.find((el) => matchesSelector(el, sel)) || null;
    },
  };
  return host;
}

function createSandbox(opts) {
  const options = opts || {};
  const registeredTabs = {};
  const registeredStrings = { en: {}, ru: {} };
  const createdById = {};
  const host = createHost();
  createdById['view-goals'] = host;

  const doc = {
    documentElement: { lang: options.lang || 'en' },
    head: { appendChild() {} },
    body: {
      appendChild(node) {
        if (node && node.id) createdById[node.id] = node;
      },
      removeChild() {},
    },
    getElementById(id) {
      return createdById[id] || null;
    },
    createElement(tag) {
      const node = createHost();
      node.tagName = String(tag || 'div').toUpperCase();
      node.id = '';
      node.className = '';
      node.style = {};
      node.textContent = '';
      node.classList = {
        _set: new Set(),
        add(c) { this._set.add(c); },
        remove(c) { this._set.delete(c); },
        contains(c) { return this._set.has(c); },
      };
      node.addEventListener = function () {};
      return node;
    },
    addEventListener() {},
  };

  const sandbox = {
    document: doc,
    console,
    setTimeout,
    clearTimeout,
    URLSearchParams,
    encodeURIComponent,
    FORMA_V3_TABS: {
      register(name, fn) { registeredTabs[name] = fn; },
    },
    FORMA_V3_SHELL: {
      registerStrings(lang, map) {
        Object.assign(registeredStrings[lang] || {}, map);
      },
    },
    FORMA_V3_STATE: options.state || {},
    fetch: options.fetchImpl || null,
  };
  if (typeof options.openCardModal === 'function') {
    sandbox.FORMA_V3_OPEN_CARD_MODAL = options.openCardModal;
  }
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  vm.runInNewContext(SRC_CODE, sandbox, { filename: SRC_PATH });
  return {
    sandbox,
    host,
    renderGoals: registeredTabs.goals,
    registeredStrings,
  };
}

function buildSampleState() {
  const c1 = dynCardId(1);
  const c2 = dynCardId(2);
  const c3 = dynCardId(3);
  const c4 = dynCardId(4);
  const c5 = dynCardId(5);
  const cOrphan = dynCardId(9);

  return {
    ids: { c1, c2, c3, c4, c5, cOrphan },
    state: {
      project: { name: 'Workspace Demo' },
      cards: [
        { id: c1, title: 'Wave 1 task A', status: 'done', laneLabel: 'goal-alpha' },
        { id: c2, title: 'Wave 1 task B', status: 'done', laneLabel: 'goal-alpha' },
        { id: c3, title: 'Wave 2 active task', status: 'in-progress', laneLabel: 'goal-alpha' },
        { id: c4, title: 'Goal Beta done task 1', status: 'done', laneLabel: 'goal-beta' },
        { id: c5, title: 'Goal Beta done task 2', status: 'done', laneLabel: 'goal-beta' },
        { id: cOrphan, title: 'Standalone orphan task', status: 'backlog', laneLabel: 'lane-misc' },
      ],
      goals: {
        mainGoal: 'Unified Product End-Image',
        picture: {
          round: 2,
          answered: 4,
          positions: [{ id: 'p1', label: 'Legacy Position 1', status: 'open' }],
          tree: [{ id: 'root', label: 'Legacy Picture Root', kind: 'said', children: [] }],
        },
        interviewCatalog: {
          categories: [
            { id: 'brief', title: { en: 'Brief & Idea', ru: '\u0417\u0430\u043c\u044b\u0441\u0435\u043b \u0438 \u0431\u0440\u0438\u0444' }, system: true, order: 1, count: 1, filled: true },
            { id: 'core-interview', title: { en: 'Core Interview', ru: '\u041e\u0441\u043d\u043e\u0432\u043d\u043e\u0435 \u0438\u043d\u0442\u0435\u0440\u0432\u044c\u044e' }, system: true, order: 2, count: 1, filled: true },
            { id: 'vision', title: { en: 'Vision & Picture', ru: '\u041c\u0438\u0441\u0441\u0438\u044f \u0438 \u043a\u0430\u0440\u0442\u0438\u043d\u0430' }, system: true, order: 3, count: 0, filled: false },
            { id: 'product', title: { en: 'Product & Positioning', ru: '\u041f\u0440\u043e\u0434\u0443\u043a\u0442' }, system: true, order: 4, count: 1, filled: true },
            { id: 'other', title: { en: 'Other & References', ru: '\u041f\u0440\u043e\u0447\u0435\u0435' }, system: true, order: 5, count: 0, filled: false },
            { id: 'research', title: { en: 'User Research', ru: '\u0418\u0441\u0441\u043b\u0435\u0434\u043e\u0432\u0430\u043d\u0438\u044f' }, system: false, order: 100, count: 1, filled: true },
          ],
          items: [
            {
              id: 'brief-idea',
              rel: 'idea.md',
              name: 'idea.md',
              path: 'project/brief/idea.md',
              title: 'Core Product Idea',
              category: 'brief',
              scope: 'goal',
              date: dynDate(5),
              status: 'anchor',
              isAnchor: true,
              summary: 'Main goal hypothesis and user problem statement.',
              outline: [
                { level: 2, text: 'Problem Statement', slug: 'problem-statement' },
                { level: 3, text: 'Key Metrics', slug: 'key-metrics' },
              ],
              readMin: 3,
              outputs: ['project/goals/goal-alpha/GOAL.md'],
              tags: ['anchor', 'discovery'],
              hasCover: false,
              coverRel: '',
            },
            {
              id: 'brief-interview',
              rel: 'interview.md',
              name: 'interview.md',
              path: 'project/brief/interview.md',
              title: 'Founder Deep Interview',
              category: 'core-interview',
              scope: 'goal',
              date: dynDate(3),
              status: 'anchor',
              isAnchor: true,
              summary: 'Detailed requirements from discovery session.',
              outline: [{ level: 2, text: 'Constraints', slug: 'constraints' }],
              readMin: 5,
              outputs: ['project/goals/goal-beta/GOAL.md'],
              tags: ['founder'],
              hasCover: true,
              coverRel: 'covers/founder.webp',
            },
            {
              id: 'brief-product',
              rel: 'landing-prompt.md',
              name: 'landing-prompt.md',
              path: 'project/brief/landing-prompt.md',
              title: 'Product Architecture Notes',
              category: 'product',
              scope: 'project',
              date: dynDate(2),
              status: 'draft',
              isAnchor: false,
              summary: 'Technical positioning and platform boundaries.',
              outline: [],
              readMin: 2,
              outputs: [],
              tags: ['architecture'],
              hasCover: false,
              coverRel: '',
            },
            {
              id: 'brief-research',
              rel: 'research/field-notes.md',
              name: 'field-notes.md',
              path: 'project/brief/research/field-notes.md',
              title: 'Field Study Notes',
              category: 'research',
              scope: 'project',
              date: dynDate(1),
              status: 'draft',
              isAnchor: false,
              summary: 'Custom rubric interview observations.',
              outline: [],
              readMin: 4,
              outputs: [],
              tags: ['field'],
              hasCover: false,
              coverRel: '',
            },
          ],
          coverage: { filled: 3, total: 5 },
          hasCustom: true,
          totalFiles: 4,
        },
        targetTasks: [
          {
            id: 'goal-alpha',
            label: 'goal-alpha',
            tag: '#goal',
            name: 'Alpha Release Delivery',
            status: 'in-progress',
            done: 2,
            total: 3,
            progressPct: 67,
            sourceBrief: { rel: 'idea.md', path: 'project/brief/idea.md', title: 'Core Product Idea' },
            reachedSuggestion: false,
            waves: [
              { id: 'wave-1', label: 'W1', waveNum: 1, total: 2, done: 2, active: 0, running: 0, pct: 100, cards: [c1, c2] },
              { id: 'wave-2', label: 'W2', waveNum: 2, total: 1, done: 0, active: 1, running: 1, pct: 0, cards: [c3] },
            ],
            spend: {
              tokens: 120000,
              cacheRead: 48000,
              tariffUsdEst: 0.42,
              seconds: 185,
              cardsWithSpend: 2,
              cardsTotal: 3,
              unknownCards: 1,
              unknownSharePct: 33,
            },
            blockers: [{ card: c3, title: 'Wave 2 active task', blockedBy: [c2] }],
            children: [c1, c2, c3],
            descendants: [c1, c2, c3],
          },
          {
            id: 'goal-beta',
            label: 'goal-beta',
            tag: '#goal',
            name: 'Beta Verification Goal',
            status: 'open',
            done: 2,
            total: 2,
            progressPct: 100,
            sourceBrief: { rel: 'interview.md', path: 'project/brief/interview.md', title: 'Founder Deep Interview' },
            reachedSuggestion: true,
            waves: [
              { id: 'wave-1', label: 'W1', waveNum: 1, total: 2, done: 2, active: 0, running: 0, pct: 100, cards: [c4, c5] },
            ],
            spend: {
              tokens: 50000,
              cacheRead: 25000,
              tariffUsdEst: 0.15,
              seconds: 90,
              cardsWithSpend: 2,
              cardsTotal: 2,
              unknownCards: 0,
              unknownSharePct: 0,
            },
            blockers: [],
            children: [c4, c5],
            descendants: [c4, c5],
          },
        ],
        orphans: [cOrphan],
      },
    },
  };
}

test('removes legacy picture tree block completely from #view-goals', () => {
  const { state } = buildSampleState();
  const { host, renderGoals } = createSandbox({ state, lang: 'en' });
  renderGoals(host, state, { lang: 'en' });

  assert.doesNotMatch(host.innerHTML, /Picture tree/i);
  assert.doesNotMatch(host.innerHTML, /Legacy Picture Root/);
  assert.doesNotMatch(host.innerHTML, /Legacy Position 1/);
  assert.doesNotMatch(host.innerHTML, /v3gl-note-form/);
  assert.doesNotMatch(host.innerHTML, /\u0414\u0435\u0440\u0435\u0432\u043e \u043a\u0430\u0440\u0442\u0438\u043d\u044b/);
});

test('renders interview catalog with rubrics, coverage X/5, scope filter, search, and SVG/img covers', () => {
  const { state } = buildSampleState();
  const { host, renderGoals } = createSandbox({ state, lang: 'en' });
  renderGoals(host, state, { lang: 'en' });

  // Switch to Interviews subtab (default subtab is Goals)
  const ivSubtabBtn = host.querySelector('[data-gl-subtab="interviews"]');
  assert.ok(ivSubtabBtn, 'Interviews subtab button should exist');
  ivSubtabBtn.click();

  // Coverage 3/5 and custom rubric present
  assert.match(host.innerHTML, /Coverage: 3\/5/);
  assert.match(host.innerHTML, /User Research/);
  assert.match(host.innerHTML, /Custom rubrics/);

  // Visual covers: deterministic SVG cover + custom img cover
  assert.match(host.innerHTML, /class="iv-cover-svg"/);
  assert.match(host.innerHTML, /class="iv-cover-img" src="covers\/founder\.webp"/);

  // Helper to inspect only Part 1 (Interview Catalog) so Part 2 sourceBrief links do not interfere
  const part1Html = () => host.innerHTML.split('id="v3gl-goals-section"')[0];

  // Scope filter: click "goal" -> only goal items shown in catalog
  const goalScopeBtn = host.querySelector('[data-iv-scope="goal"]');
  assert.ok(goalScopeBtn, 'goal scope button should exist');
  goalScopeBtn.click();
  assert.match(part1Html(), /Core Product Idea/);
  assert.match(part1Html(), /Founder Deep Interview/);
  assert.doesNotMatch(part1Html(), /Product Architecture Notes/);
  assert.doesNotMatch(part1Html(), /Field Study Notes/);

  // Scope filter: click "project" -> only project items shown in catalog
  host.querySelector('[data-iv-scope="project"]').click();
  assert.match(part1Html(), /Product Architecture Notes/);
  assert.match(part1Html(), /Field Study Notes/);
  assert.doesNotMatch(part1Html(), /Core Product Idea/);

  // Reset scope to all and test live search
  host.querySelector('[data-iv-scope="all"]').click();
  const searchEl = host.querySelector('#v3iv-search');
  assert.ok(searchEl, 'interview search input should exist');
  searchEl.value = 'Field Study';
  searchEl.dispatch('input');
  assert.match(part1Html(), /Field Study Notes/);
  assert.doesNotMatch(part1Html(), /Core Product Idea/);
});

test('interactive split reader fetches /api/doc, renders outline + markdown, and returns to catalog', async () => {
  const { state } = buildSampleState();
  const fetchedUrls = [];
  const mockFetch = (url) => {
    fetchedUrls.push(url);
    return Promise.resolve({
      ok: true,
      status: 200,
      text: () => Promise.resolve(
        '---\ntitle: Core Product Idea\n---\n# Core Product Idea\n\n## Problem Statement\n\nUsers need clarity.\n\n### Key Metrics\n\n- Fast onboarding\n'
      ),
    });
  };

  const { host, renderGoals } = createSandbox({ state, lang: 'en', fetchImpl: mockFetch });
  renderGoals(host, state, { lang: 'en' });

  // Switch to Interviews subtab first
  host.querySelector('[data-gl-subtab="interviews"]').click();

  const cardBtn = host.querySelector('[data-iv-open-rel="idea.md"]');
  assert.ok(cardBtn, 'interview card button should exist');
  cardBtn.click();

  // Wait for fetch promise microtasks to flush
  await new Promise((r) => setImmediate(r));

  assert.equal(fetchedUrls.length, 1);
  assert.equal(fetchedUrls[0], '/api/doc?path=project%2Fbrief%2Fidea.md');

  // Split reader renders outline sidebar and rendered Markdown with anchor IDs
  assert.match(host.innerHTML, /v3iv-outline-side/);
  assert.match(host.innerHTML, /data-iv-anchor="problem-statement"/);
  assert.match(host.innerHTML, /id="iv-h-problem-statement"/);
  assert.match(host.innerHTML, /Users need clarity\./);
  assert.match(host.innerHTML, /Fast onboarding/);

  // Back button returns to catalog view
  const backBtn = host.querySelector('[data-iv-back="1"]');
  assert.ok(backBtn, 'back button should exist');
  backBtn.click();
  assert.match(host.innerHTML, /v3iv-grid/);
  assert.doesNotMatch(host.innerHTML, /v3iv-outline-side/);
});

test('product goals render sourceBrief link, wave mini-ladder drawer, compact telemetry, and Prohibition 8 advisory', () => {
  const { state, ids } = buildSampleState();
  const fetchedUrls = [];
  const mockFetch = (url) => {
    fetchedUrls.push(url);
    return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve('# Brief\n\n## Scope\n\nBody') });
  };

  const { host, renderGoals } = createSandbox({ state, lang: 'en', fetchImpl: mockFetch });
  renderGoals(host, state, { lang: 'en' });

  // Compact telemetry markers: tokens, cache %, lower-bound USD, duration, unknown %, blockers
  assert.match(host.innerHTML, /120\.0K tok/);
  assert.match(host.innerHTML, /40% cache/);
  assert.match(host.innerHTML, /~\$0\.42/);
  assert.match(host.innerHTML, /3m/);
  assert.match(host.innerHTML, /33% unknown \(1\/3\)/);
  assert.match(host.innerHTML, /1 blockers/);

  // Prohibition 8: reachedSuggestion shows advisory hint while preserving original status 'open'
  assert.match(host.innerHTML, /data-reached-advisory="1"/);
  assert.match(host.innerHTML, /Prohibition 8, advisory only/);
  assert.match(host.innerHTML, /data-goal-status="open"/);

  // Wave mini-ladder W1..W2 present; clicking W1 expands wave cards
  const w1Btn = host.querySelector('[data-goal-wave="goal-alpha::wave-1"]');
  assert.ok(w1Btn, 'wave-1 step button should exist');
  assert.doesNotMatch(host.innerHTML, /v3gl-wave-drawer/);
  w1Btn.click();
  assert.match(host.innerHTML, /v3gl-wave-drawer/);
  assert.match(host.innerHTML, new RegExp('data-open-card="' + ids.c1 + '"'));
  assert.match(host.innerHTML, new RegExp('data-open-card="' + ids.c2 + '"'));

  // Clicking sourceBrief opens that interview in split reader
  const srcBtn = host.querySelector('.v3gl-source-btn');
  assert.ok(srcBtn, 'sourceBrief button should exist');
  srcBtn.click();
  assert.equal(fetchedUrls.length, 1);
  assert.match(fetchedUrls[0], /^\/api\/doc\?path=project%2Fbrief%2F/);
});

test('clicking wave card, child card, or orphan card calls window.FORMA_V3_OPEN_CARD_MODAL in-place', () => {
  const { state, ids } = buildSampleState();
  const opened = [];
  const { host, renderGoals } = createSandbox({
    state,
    lang: 'en',
    openCardModal: (cid) => opened.push(cid),
  });
  renderGoals(host, state, { lang: 'en' });

  // Expand wave-1 and click wave task card
  host.querySelector('[data-goal-wave="goal-alpha::wave-1"]').click();
  const waveCardBtn = host.querySelector('[data-open-card="' + ids.c1 + '"]');
  assert.ok(waveCardBtn, 'wave card button should exist');
  waveCardBtn.click();

  // Click orphan card row
  const orphanRow = host.querySelector('[data-open-card="' + ids.cOrphan + '"]');
  assert.ok(orphanRow, 'orphan card row should exist');
  orphanRow.click();

  assert.deepEqual(opened, [ids.c1, ids.cOrphan]);
});
