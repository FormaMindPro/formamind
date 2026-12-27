// Unified v3 Dashboard Shell (.forma/dashboard/web/js/v3-shell.js)
// Strictly ASCII (Prohibition 19), zero project traces (Prohibition 16), zero external CDNs.
(function (root) {
  'use strict';

  var STORAGE_MODE = 'forma.v3.dataMode';
  var STORAGE_THEME = 'forma.v3.theme';
  var STORAGE_LANG = 'forma.lang';
  var STORAGE_PIN = 'forma.v3.presetsPinned';
  var STORAGE_MAP_ONLY = 'forma.v3.hudMapOnly';

  var TAB_IDS = [
    'city', 'economy', 'processes', 'graphs', 'goals',
    'forma', 'kanban', 'production', 'docs', 'project'
  ];

  var TAB_ALIASES = {
    prod: 'production',
    board: 'kanban',
    resources: 'graphs',
    dash: 'city',
    dashboard: 'city'
  };

  // Legacy i18n key compatibility map (preserves legacy locale-parity coverage until Wave 5 merge).
  var LEGACY_I18N_KEY_MAP = {
    'tab.dashboard': 'city',
    'tab.board': 'kanban',
    'tab.interview': 'goals',
    'tab.docs': 'docs',
    'tab.economy': 'economy',
    'tab.graphs': 'graphs',
    'tab.settings': 'project',
    'dash.epics.title': 'processes',
    'dash.crit.title': 'goals',
    'dash.table.title': 'kanban',
    'dash.search.ph': 'kanban',
    'dash.view.table': 'kanban',
    'dash.view.kanban': 'kanban',
    'board.search': 'kanban',
    'set.tab.law': 'forma',
    'set.tab.project': 'project',
    'set.tab.engine': 'project',
    'set.tab.structure': 'docs',
    'set.tab.schema': 'forma',
    'tab.roles': 'forma',
    'tab.models': 'forma',
    'tab.formaEngine': 'forma'
  };

  // Inline EN/RU fallback dictionary for v3.* keys (used before Wave 5 merges locales/{en,ru}.json).
  var V3_DICT = {
    en: {
      'v3.brand.fallback': 'Forma City',
      'v3.brand.sub': 'Protocol v{version} \u00b7 {done}/{total} done',
      'v3.brand.subDemo': 'Sandbox \u00b7 4 seasonal dashboards',
      'v3.tab.city': 'City',
      'v3.tab.economy': 'Economy',
      'v3.tab.processes': 'Processes',
      'v3.tab.graphs': 'Resources',
      'v3.tab.goals': 'Goals',
      'v3.tab.forma': 'Forma',
      'v3.tab.kanban': 'Management',
      'v3.tab.production': 'Production',
      'v3.tab.docs': 'Docs',
      'v3.tab.project': 'Project',
      'v3.loc.prefix': 'Location',
      'v3.loc.ancient.name': 'Ancient City',
      'v3.loc.future.name': 'Future City',
      'v3.hud.map': 'Map',
      'v3.hud.panels': 'Panels',
      'v3.hud.toggleTitle': 'Toggle: clean map / glass panels',
      'v3.mode.demo': 'Demo',
      'v3.mode.real': 'Real',
      'v3.theme.light': 'Light',
      'v3.theme.dark': 'Dark',
      'v3.settings.title': 'Project Settings',
      'v3.settings.toggleTitle': 'Project settings (open / collapse)',
      'v3.settings.lang': 'Language',
      'v3.settings.cycle': 'Cycle volume',
      'v3.settings.parallel': 'Parallel jobs',
      'v3.settings.attempts': 'Attempts / task',
      'v3.settings.laws': 'Laws',
      'v3.settings.lawsTitle': 'Open Laws (20 prohibitions, 5 invariants)',
      'v3.settings.pin': 'Pin',
      'v3.settings.pinned': 'Pinned',
      'v3.settings.pinTitle': 'Pin settings bar on screen',
      'v3.ram.loading': 'RAM ...',
      'v3.ram.unmounted': 'unmounted',
      'v3.ram.title': 'RAM drive status (polled every 5s via /api/status)',
      'v3.placeholder.title': 'Section ready for Wave 4 module',
      'v3.placeholder.desc': 'Live workspace state is loaded and ready. This tab module will mount here automatically once installed.',
      'v3.placeholder.cards': 'Cards',
      'v3.placeholder.done': 'Done',
      'v3.placeholder.waves': 'Waves',
      'v3.placeholder.tokens': 'Tokens'
    },
    ru: {
      'v3.brand.fallback': '\u0413\u043e\u0440\u043e\u0434 \u0424\u043e\u0440\u043c\u0430',
      'v3.brand.sub': '\u041f\u0440\u043e\u0442\u043e\u043a\u043e\u043b v{version} \u00b7 {done}/{total} \u0433\u043e\u0442\u043e\u0432\u043e',
      'v3.brand.subDemo': '\u0414\u0435\u043c\u043e \u00b7 4 \u0434\u0430\u0448\u0431\u043e\u0440\u0434\u0430 \u0441\u0435\u0437\u043e\u043d\u043e\u0432',
      'v3.tab.city': '\u0413\u043e\u0440\u043e\u0434',
      'v3.tab.economy': '\u042d\u043a\u043e\u043d\u043e\u043c\u0438\u043a\u0430',
      'v3.tab.processes': '\u041f\u0440\u043e\u0446\u0435\u0441\u0441\u044b',
      'v3.tab.graphs': '\u0420\u0435\u0441\u0443\u0440\u0441\u044b',
      'v3.tab.goals': '\u0426\u0435\u043b\u0438',
      'v3.tab.forma': '\u0424\u043e\u0440\u043c\u0430',
      'v3.tab.kanban': '\u0423\u043f\u0440\u0430\u0432\u043b\u0435\u043d\u0438\u0435',
      'v3.tab.production': '\u041f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u043e',
      'v3.tab.docs': '\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f',
      'v3.tab.project': '\u041f\u0440\u043e\u0435\u043a\u0442',
      'v3.loc.prefix': '\u041b\u043e\u043a\u0430\u0446\u0438\u044f',
      'v3.loc.ancient.name': '\u0414\u0440\u0435\u0432\u043d\u0438\u0439 \u0433\u043e\u0440\u043e\u0434',
      'v3.loc.future.name': '\u0413\u043e\u0440\u043e\u0434 \u0431\u0443\u0434\u0443\u0449\u0435\u0433\u043e',
      'v3.hud.map': '\u041a\u0430\u0440\u0442\u0430',
      'v3.hud.panels': '\u041f\u0430\u043d\u0435\u043b\u044c\u043a\u0438',
      'v3.hud.toggleTitle': '\u041f\u0435\u0440\u0435\u043a\u043b\u044e\u0447\u0438\u0442\u044c: \u0447\u0438\u0441\u0442\u0430\u044f \u043a\u0430\u0440\u0442\u0430 / \u0441\u0442\u0435\u043a\u043b\u044f\u043d\u043d\u044b\u0435 \u043f\u0430\u043d\u0435\u043b\u044c\u043a\u0438',
      'v3.mode.demo': '\u0414\u0435\u043c\u043e',
      'v3.mode.real': '\u0420\u0435\u0430\u043b',
      'v3.theme.light': '\u0421\u0432\u0435\u0442\u043b\u0430\u044f',
      'v3.theme.dark': '\u0422\u0451\u043c\u043d\u0430\u044f',
      'v3.settings.title': '\u0423\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0438 \u043f\u0440\u043e\u0435\u043a\u0442\u0430',
      'v3.settings.toggleTitle': '\u0423\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0438 \u043f\u0440\u043e\u0435\u043a\u0442\u0430 (\u043e\u0442\u043a\u0440\u044b\u0442\u044c / \u0441\u0432\u0435\u0440\u043d\u0443\u0442\u044c)',
      'v3.settings.lang': '\u042f\u0437\u044b\u043a',
      'v3.settings.cycle': '\u0417\u0430\u0445\u043e\u0434\u043e\u0432 \u043d\u0430 \u0446\u0438\u043a\u043b',
      'v3.settings.parallel': '\u041f\u0430\u0440\u0430\u043b\u043b\u0435\u043b\u044c\u043d\u044b\u0445 \u0440\u0430\u0431\u043e\u0442',
      'v3.settings.attempts': '\u041f\u043e\u043f\u044b\u0442\u043e\u043a / \u0437\u0430\u0434\u0430\u0447\u0443',
      'v3.settings.laws': '\u0417\u0430\u043a\u043e\u043d\u044b',
      'v3.settings.lawsTitle': '\u041e\u0442\u043a\u0440\u044b\u0442\u044c \u0417\u0430\u043a\u043e\u043d\u044b (20 \u0437\u0430\u043f\u0440\u0435\u0442\u043e\u0432, 5 \u0438\u043d\u0432\u0430\u0440\u0438\u0430\u043d\u0442\u043e\u0432)',
      'v3.settings.pin': '\u0417\u0430\u043a\u0440\u0435\u043f\u0438\u0442\u044c',
      'v3.settings.pinned': '\u0417\u0430\u043a\u0440\u0435\u043f\u043b\u0435\u043d\u043e',
      'v3.settings.pinTitle': '\u0417\u0430\u043a\u0440\u0435\u043f\u0438\u0442\u044c \u043f\u0430\u043d\u0435\u043b\u044c \u043d\u0430\u0441\u0442\u0440\u043e\u0435\u043a \u043d\u0430 \u044d\u043a\u0440\u0430\u043d\u0435',
      'v3.ram.loading': 'RAM ...',
      'v3.ram.unmounted': '\u043d\u0435 \u0441\u043c\u043e\u043d\u0442\u0438\u0440\u043e\u0432\u0430\u043d',
      'v3.ram.title': '\u0421\u0442\u0430\u0442\u0443\u0441 RAM-\u0434\u0438\u0441\u043a\u0430 (\u043e\u0431\u043d\u043e\u0432\u043b\u044f\u0435\u0442\u0441\u044f \u043a\u0430\u0436\u0434\u044b\u0435 5 \u0441\u0435\u043a \u0447\u0435\u0440\u0435\u0437 /api/status)',
      'v3.placeholder.title': '\u0420\u0430\u0437\u0434\u0435\u043b \u0433\u043e\u0442\u043e\u0432 \u043a \u043c\u043e\u0434\u0443\u043b\u044e \u0412\u043e\u043b\u043d\u044b 4',
      'v3.placeholder.desc': '\u0416\u0438\u0432\u044b\u0435 \u0434\u0430\u043d\u043d\u044b\u0435 \u043f\u0440\u043e\u0435\u043a\u0442\u0430 \u0437\u0430\u0433\u0440\u0443\u0436\u0435\u043d\u044b. \u041c\u043e\u0434\u0443\u043b\u044c \u0432\u043a\u043b\u0430\u0434\u043a\u0438 \u043f\u043e\u0434\u043a\u043b\u044e\u0447\u0438\u0442\u0441\u044f \u0430\u0432\u0442\u043e\u043c\u0430\u0442\u0438\u0447\u0435\u0441\u043a\u0438 \u043f\u043e\u0441\u043b\u0435 \u0443\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0438.',
      'v3.placeholder.cards': '\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0438',
      'v3.placeholder.done': '\u0417\u0430\u043a\u0440\u044b\u0442\u043e',
      'v3.placeholder.waves': '\u0412\u043e\u043b\u043d\u044b',
      'v3.placeholder.tokens': '\u0422\u043e\u043a\u0435\u043d\u044b'
    }
  };

  function lsGet(key, fallback) {
    try {
      var v = localStorage.getItem(key);
      return v !== null ? v : fallback;
    } catch (_e) {
      return fallback;
    }
  }

  function lsSet(key, val) {
    try {
      localStorage.setItem(key, String(val));
    } catch (_e) {
      // ignore storage quota / private mode
    }
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatTemplate(str, vars) {
    if (!vars) return String(str);
    return String(str).replace(/\{(\w+)\}/g, function (m, k) {
      return Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m;
    });
  }

  function fmtNum(n) {
    var v = Number(n || 0);
    if (!isFinite(v)) return '0';
    return Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  function fmtTok(n) {
    var v = Number(n || 0);
    if (!isFinite(v) || v <= 0) return '0';
    if (v >= 1e9) return (v / 1e9).toFixed(2) + 'B';
    if (v >= 1e6) return (v / 1e6).toFixed(1) + 'M';
    if (v >= 1e3) return (v / 1e3).toFixed(1) + 'K';
    return String(Math.round(v));
  }

  function fmtUsd(n) {
    var v = Number(n || 0);
    if (!isFinite(v)) return '$0.00';
    return '$' + v.toFixed(2);
  }

  var storedLang = lsGet(STORAGE_LANG, null);
  var activeLang = (storedLang === 'ru' || storedLang === 'en') ? storedLang : 'en';

  var activeTheme = lsGet(STORAGE_THEME, 'light');
  if (activeTheme !== 'dark' && activeTheme !== 'light') activeTheme = 'light';

  var activeMode = 'real';

  var activeTab = 'city';
  var activeSubtab = null;
  var presetsPinned = lsGet(STORAGE_PIN, '0') === '1';
  var presetsOpen = presetsPinned;
  var mapOnly = lsGet(STORAGE_MAP_ONLY, '0') === '1';

  var realState = null;
  var ramStatus = null;
  var sseSource = null;
  var sseTimer = null;
  var statusTimer = null;

  // Global i18n helper: prefers merged window.t() dict when present, falls back to V3_DICT, then fallback string.
  function tr(key, fallback, vars) {
    if (typeof root.t === 'function') {
      var translated = root.t(key, vars);
      if (translated && translated !== key) return translated;
    }
    var dict = V3_DICT[activeLang] || V3_DICT.en;
    if (dict && Object.prototype.hasOwnProperty.call(dict, key)) {
      return formatTemplate(dict[key], vars);
    }
    var enDict = V3_DICT.en;
    if (enDict && Object.prototype.hasOwnProperty.call(enDict, key)) {
      return formatTemplate(enDict[key], vars);
    }
    return formatTemplate(fallback !== undefined ? fallback : key, vars);
  }
  var v3t = tr;

  // Allow modules (like v3-city.js) to register additional inline EN/RU strings cleanly.
  function registerV3Strings(lang, map) {
    if (!V3_DICT[lang]) V3_DICT[lang] = {};
    if (!map || typeof map !== 'object') return;
    Object.keys(map).forEach(function (k) {
      V3_DICT[lang][k] = map[k];
    });
  }

  // Tab renderer registry (window.FORMA_V3_TABS).
  var tabRenderers = Object.create(null);
  var tabsRegistry = {
    register: function (tabId, fn) {
      if (typeof tabId === 'string' && typeof fn === 'function') {
        tabRenderers[tabId] = fn;
        if (tabId === activeTab && root.FORMA_V3_STATE) {
          renderActiveTab();
        }
      }
      return tabsRegistry;
    },
    get: function (tabId) {
      if (typeof tabRenderers[tabId] === 'function') return tabRenderers[tabId];
      if (typeof tabsRegistry[tabId] === 'function') return tabsRegistry[tabId];
      return null;
    },
    has: function (tabId) {
      return Boolean(tabsRegistry.get(tabId));
    },
    list: function () {
      return TAB_IDS.slice();
    },
    render: function (tabId, state, ctx) {
      var fn = tabsRegistry.get(tabId);
      var container = document.getElementById('view-' + tabId);
      if (!container) return false;
      if (fn) {
        fn(container, state, ctx || buildRenderContext());
        return true;
      }
      renderPlaceholder(container, tabId, state);
      return false;
    }
  };

  function buildDemoState() {
    return {
      generatedAt: new Date().toISOString(),
      isDemo: true,
      project: {
        name: tr('v3.brand.fallback', 'Forma City'),
        language: activeLang === 'ru' ? 'RU' : 'EN',
        protocolVersion: '3.0.0',
        cycleThreshold: 25,
        attemptBudget: 3,
        parallelJobs: 6,
        kitCap: 4,
        archivistInterval: 25,
        hygieneInterval: 25,
        ramDrive: 'R:\\',
        modelsCount: 16,
        providersCount: 4,
        envKeys: []
      },
      summary: {
        totalCards: 120,
        doneCards: 96,
        activeCards: 24,
        byStatus: { backlog: 8, assigned: 5, inProgress: 9, review: 2, done: 96 },
        todoCount: 5,
        standalone: { total: 40, done: 32, active: 8 },
        inWaves: { total: 80, done: 64, active: 16 },
        firstTryPct: 84,
        totalAttempts: 138,
        totalTokens: 101200000,
        totalCacheRead: 88500000,
        cacheSharePct: 87.5,
        tariffUsdEst: 24.5,
        hoursTotal: 14.8,
        paretoTop10PctShare: 41.2
      },
      waves: [
        { id: 'wave-1', name: 'Wave 1', status: 'done', total: 20, done: 20, active: 0, readyCount: 0, blockedCount: 0, progressPct: 100, tokens: 24000000, attempts: 24, retries: 2, estUsd: 5.8, cards: [] },
        { id: 'wave-2', name: 'Wave 2', status: 'done', total: 22, done: 22, active: 0, readyCount: 0, blockedCount: 0, progressPct: 100, tokens: 29500000, attempts: 27, retries: 3, estUsd: 7.1, cards: [] },
        { id: 'wave-3', name: 'Wave 3', status: 'in-progress', total: 20, done: 14, active: 6, readyCount: 2, blockedCount: 0, progressPct: 70, tokens: 26700000, attempts: 26, retries: 4, estUsd: 6.4, cards: [] },
        { id: 'wave-4', name: 'Wave 4', status: 'in-progress', total: 18, done: 8, active: 10, readyCount: 4, blockedCount: 1, progressPct: 44, tokens: 21000000, attempts: 19, retries: 2, estUsd: 5.2, cards: [] }
      ],
      routes: [
        { id: 'epic-7', kind: 'contour', epicNum: 7, owner: 'Run', laneClass: 'production', contourClass: 'production_run', label: '#7 Run', total: 60, done: 44 },
        { id: 'epic-9', kind: 'contour', epicNum: 9, owner: 'Intent', laneClass: 'production', contourClass: 'production_intent', label: '#9 Intent', total: 28, done: 24 },
        { id: 'epic-3', kind: 'contour', epicNum: 3, owner: 'Kit', laneClass: 'gateway', contourClass: 'gateway', label: '#3 Kit', total: 14, done: 12 },
        { id: 'epic-6', kind: 'contour', epicNum: 6, owner: 'Spec', laneClass: 'workshop', contourClass: 'workshop', label: '#6 Spec', total: 18, done: 16 }
      ],
      cards: [],
      cardLinks: [],
      economy: {
        totals: {
          cardsTotal: 120,
          cardsDone: 96,
          cardsActive: 24,
          tokensTotal: 101200000,
          cacheReadTokens: 88500000,
          cacheSharePct: 87.5,
          tariffUsdEst: 24.5,
          hoursTotal: 14.8,
          attemptsTotal: 138
        },
        byEngine: [
          { name: 'primary', tokens: 56200000, cards: 64, usd: 13.4 },
          { name: 'secondary', tokens: 28400000, cards: 36, usd: 6.9 },
          { name: 'external', tokens: 16600000, cards: 20, usd: 4.2 }
        ],
        byWave: [],
        byEpic: [],
        byNode: [],
        ledgerModels: []
      },
      graphs: {
        totalResources: 48,
        byClass: { doc: 18, script: 14, spec: 9, asset: 7 },
        catalog: [],
        graphsBuilt: 2
      },
      goals: {
        mainGoal: { title: 'Workspace Goal', summary: 'Generic sandbox goal overview' },
        interviews: [{ id: 'interview-1', title: 'Interview #1', status: 'done' }],
        targetTasks: [
          { id: 'goal-1', title: 'Foundation', done: 24, total: 24 },
          { id: 'goal-2', title: 'Core Engine', done: 32, total: 36 },
          { id: 'goal-3', title: 'Dashboard UI', done: 26, total: 36 },
          { id: 'goal-4', title: 'Verification', done: 14, total: 24 }
        ]
      },
      forma: {
        nodes: [{ name: 'Intent' }, { name: 'Spec' }, { name: 'Kit' }, { name: 'Run' }, { name: 'Core' }],
        helpers: [{ name: 'Broker' }, { name: 'Archivist' }, { name: 'Describer' }, { name: 'Plumb' }, { name: 'Executor' }],
        roles: new Array(18),
        models: new Array(16),
        skills: new Array(12),
        connectors: new Array(6),
        scripts: new Array(24),
        hooks: new Array(8),
        guards: new Array(14),
        boards: new Array(10),
        prohibitionsCount: 20,
        invariantsCount: 5
      },
      production: {
        summary: { total: 120, done: 96, active: 24, firstTryPct: 84 },
        items: [],
        chains: []
      },
      docs: {
        sections: [
          { id: 'architecture', title: 'Architecture', files: 6 },
          { id: 'protocol', title: 'Protocol', files: 8 },
          { id: 'guides', title: 'Guides', files: 5 },
          { id: 'experience', title: 'Experience', files: 9 }
        ],
        totalDocFiles: 28,
        experienceFiles: 9,
        adrFiles: 6,
        coveragePct: 78
      }
    };
  }

  function getActiveState() {
    if (activeMode === 'demo') return buildDemoState();
    return realState || buildDemoState();
  }

  function buildRenderContext() {
    return {
      tab: activeTab,
      subtab: activeSubtab,
      mode: activeMode,
      lang: activeLang,
      ram: ramStatus,
      t: v3t,
      navigate: setActiveTab,
      shell: shellApi
    };
  }

  function renderPlaceholder(container, tabId, state) {
    var sum = (state && state.summary) || {};
    var wavesCount = Array.isArray(state && state.waves) ? state.waves.length : 0;
    var tabTitle = tr('v3.tab.' + tabId, tabId);
    container.innerHTML =
      '<section class="panel" style="max-width:960px;margin:12px auto;">' +
        '<div class="panel-head">' +
          '<h2>' + escapeHtml(tabTitle) + '</h2>' +
          '<span class="badge">' + escapeHtml(tr('v3.placeholder.title', 'Section ready for Wave 4 module')) + '</span>' +
        '</div>' +
        '<p class="sub" style="margin:0;">' + escapeHtml(tr('v3.placeholder.desc', 'Live workspace state is loaded and ready.')) + '</p>' +
        '<div class="kpi-row" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-top:6px;">' +
          '<div class="kpi"><span class="sub">' + escapeHtml(tr('v3.placeholder.cards', 'Cards')) + '</span><strong class="mono" style="font-size:20px;">' + escapeHtml(fmtNum(sum.totalCards)) + '</strong></div>' +
          '<div class="kpi"><span class="sub">' + escapeHtml(tr('v3.placeholder.done', 'Done')) + '</span><strong class="mono" style="font-size:20px;">' + escapeHtml(fmtNum(sum.doneCards)) + '</strong></div>' +
          '<div class="kpi"><span class="sub">' + escapeHtml(tr('v3.placeholder.waves', 'Waves')) + '</span><strong class="mono" style="font-size:20px;">' + escapeHtml(fmtNum(wavesCount)) + '</strong></div>' +
          '<div class="kpi"><span class="sub">' + escapeHtml(tr('v3.placeholder.tokens', 'Tokens')) + '</span><strong class="mono" style="font-size:20px;">' + escapeHtml(fmtTok(sum.totalTokens)) + '</strong></div>' +
        '</div>' +
      '</section>';
  }

  function normalizeTab(raw) {
    var clean = String(raw || '').replace(/^#/, '').split('/')[0].split('?')[0].toLowerCase().trim();
    if (TAB_ALIASES[clean]) clean = TAB_ALIASES[clean];
    return TAB_IDS.indexOf(clean) !== -1 ? clean : 'city';
  }

  function applyBodyClasses() {
    var isCity = activeTab === 'city';
    document.body.classList.toggle('mode-city-hud', isCity);
    document.body.classList.toggle('theme-dark', activeTheme === 'dark');
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.dataset.theme = activeTheme;
    }
    document.body.classList.toggle('hud-map-only', isCity && mapOnly);

    var lightBtn = document.getElementById('theme-light');
    var darkBtn = document.getElementById('theme-dark');
    if (lightBtn) lightBtn.setAttribute('aria-pressed', activeTheme === 'light' ? 'true' : 'false');
    if (darkBtn) darkBtn.setAttribute('aria-pressed', activeTheme === 'dark' ? 'true' : 'false');

    var atlasFrame = document.getElementById('city-atlas-frame');
    if (atlasFrame) {
      atlasFrame.style.display = isCity ? '' : 'none';
    }
    var hudBtn = document.getElementById('btn-hud-mode');
    if (hudBtn) {
      hudBtn.style.display = isCity ? '' : 'none';
      hudBtn.textContent = mapOnly
        ? '\u25e7 ' + tr('v3.hud.panels', 'Panels')
        : '\u25e7 ' + tr('v3.hud.map', 'Map');
      hudBtn.title = tr('v3.hud.toggleTitle', 'Toggle: clean map / glass panels');
    }
  }

  var TOPBAR_LABEL_KEYS = [
    { id: 'ui-presets-title', key: 'v3.settings.title' },
    { id: 'lbl-lang', key: 'v3.settings.lang' },
    { id: 'lbl-cycle', key: 'v3.settings.cycle' },
    { id: 'lbl-parallel', key: 'v3.settings.parallel' },
    { id: 'lbl-attempts', key: 'v3.settings.attempts' },
    { id: 'laws-pill-lbl', key: 'v3.settings.laws' },
    { id: 'theme-light', key: 'v3.theme.light' },
    { id: 'theme-dark', key: 'v3.theme.dark' }
  ];

  function renderTopbarLabels() {
    var nodes = document.querySelectorAll('[data-v3-i18n]');
    for (var i = 0; i < nodes.length; i += 1) {
      var el = nodes[i];
      var key = el.getAttribute('data-v3-i18n');
      if (key) el.textContent = tr(key, el.textContent);
    }
    for (var k = 0; k < TOPBAR_LABEL_KEYS.length; k += 1) {
      var item = TOPBAR_LABEL_KEYS[k];
      var node = document.getElementById(item.id);
      if (node && !node.getAttribute('data-v3-i18n')) node.textContent = tr(item.key, node.textContent);
    }

    var toggleBtn = document.getElementById('btn-presets-toggle');
    if (toggleBtn) toggleBtn.title = tr('v3.settings.toggleTitle', 'Project settings');

    var pinBtn = document.getElementById('btn-presets-pin');
    var pinLbl = document.getElementById('pin-btn-lbl');
    if (pinBtn) pinBtn.title = tr('v3.settings.pinTitle', 'Pin settings bar');
    if (pinLbl) pinLbl.textContent = presetsPinned ? tr('v3.settings.pinned', 'Pinned') : tr('v3.settings.pin', 'Pin');

    var lawsBtn = document.getElementById('laws-pill');
    if (lawsBtn) lawsBtn.title = tr('v3.settings.lawsTitle', 'Open Laws');

    var ramPill = document.getElementById('ram-pill');
    if (ramPill) ramPill.title = tr('v3.ram.title', 'RAM drive status');

    renderLocationSelect();
    applyBodyClasses();
  }

  function renderBrandAndSettings(state) {
    var proj = (state && state.project) || {};
    var sum = (state && state.summary) || {};
    var forma = (state && state.forma) || {};

    var titleEl = document.getElementById('ui-brand-title');
    if (titleEl) {
      titleEl.textContent = proj.name || tr('v3.brand.fallback', 'Forma City');
    }
    var markEl = document.getElementById('ui-brand-mark');
    if (markEl && proj.name) {
      var letters = String(proj.name).replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase();
      markEl.textContent = letters || 'FM';
    }
    var subEl = document.getElementById('ui-brand-sub');
    if (subEl) {
      if (activeMode === 'demo') {
        subEl.textContent = tr('v3.brand.subDemo', 'Sandbox \u00b7 4 seasonal dashboards');
      } else {
        subEl.textContent = tr('v3.brand.sub', 'Protocol v{version} \u00b7 {done}/{total} done', {
          version: proj.protocolVersion || '3.0',
          done: fmtNum(sum.doneCards || 0),
          total: fmtNum(sum.totalCards || 0)
        });
      }
    }

    var cycleInput = document.getElementById('cfg-cycle');
    if (cycleInput && proj.cycleThreshold != null) cycleInput.value = String(proj.cycleThreshold);

    var parallelInput = document.getElementById('cfg-parallel');
    if (parallelInput && proj.parallelJobs != null) parallelInput.value = String(proj.parallelJobs);

    var attemptsInput = document.getElementById('cfg-attempts');
    if (attemptsInput && proj.attemptBudget != null) attemptsInput.value = String(proj.attemptBudget);

    var lawsCnt = document.getElementById('laws-pill-cnt');
    if (lawsCnt) lawsCnt.textContent = String(forma.prohibitionsCount || 20);

    var langSel = document.getElementById('cfg-lang');
    if (langSel) langSel.value = activeLang;

    var lightBtn = document.getElementById('theme-light');
    var darkBtn = document.getElementById('theme-dark');
    if (lightBtn) lightBtn.setAttribute('aria-pressed', activeTheme === 'light' ? 'true' : 'false');
    if (darkBtn) darkBtn.setAttribute('aria-pressed', activeTheme === 'dark' ? 'true' : 'false');

    renderActivePresetRow(state);
  }

  function getThemePackRegistry() {
    return root.FORMA_THEME_PACKS || root.FORMA_CITY_LOCATIONS || null;
  }

  function hydrateThemes(payload) {
    var reg = getThemePackRegistry();
    if (!reg || typeof reg.hydrate !== 'function' || !payload) return;
    reg.hydrate(payload);
    renderLocationSelect();
  }

  function renderLocationSelect() {
    var sel = document.getElementById('cfg-location');
    var reg = getThemePackRegistry();
    if (!sel || !reg || typeof reg.list !== 'function') return;

    var items = reg.list();
    var activeId = reg.getActiveId();
    var prefix = tr('v3.loc.prefix', 'Location');
    sel.innerHTML = items.map(function (loc) {
      var name = typeof reg.resolveName === 'function'
        ? reg.resolveName(loc, activeLang)
        : tr('v3.loc.' + loc.id + '.name', loc.id);
      var desc = typeof reg.resolveDesc === 'function'
        ? reg.resolveDesc(loc, activeLang)
        : tr('v3.loc.' + loc.id + '.desc', '');
      var label = prefix + ': ' + name;
      return '<option value="' + escapeHtml(loc.id) + '"' + (desc ? ' title="' + escapeHtml(desc) + '"' : '') + (loc.id === activeId ? ' selected' : '') + '>' + escapeHtml(label) + '</option>';
    }).join('');
    applyThemePack(reg.getActive(), activeTheme);
  }

  function applyThemePack(loc, themeMode) {
    if (!loc) return;
    var mode = themeMode === 'dark' ? 'dark' : (activeTheme === 'dark' ? 'dark' : 'light');
    var reg = getThemePackRegistry();

    if (typeof document !== 'undefined' && document.body) {
      document.body.dataset.location = loc.id;
    }

    var packLink = document.getElementById('v3-pack-css');
    if (packLink) {
      var cssHref = typeof loc.css === 'string' ? loc.css : '';
      if (cssHref) {
        if (packLink.getAttribute('href') !== cssHref) {
          packLink.setAttribute('href', cssHref);
        }
        packLink.disabled = false;
      } else {
        packLink.removeAttribute('href');
        packLink.disabled = true;
      }
    }

    var cityMapSrc = (reg && typeof reg.asset === 'function')
      ? reg.asset('cityMap', mode, loc)
      : loc.src;
    var wuxingMapSrc = (reg && typeof reg.asset === 'function')
      ? reg.asset('wuxingMap', mode, loc)
      : '/web/assets/forma-wuxing-map.jpg';
    var citizensInfo = (reg && typeof reg.citizensSheet === 'function')
      ? reg.citizensSheet(mode, loc)
      : null;

    if (typeof document !== 'undefined' && document.documentElement && document.documentElement.style) {
      document.documentElement.style.setProperty('--asset-city-map', 'url("' + cityMapSrc + '")');
      document.documentElement.style.setProperty('--asset-wuxing-map', 'url("' + wuxingMapSrc + '")');
      if (citizensInfo && citizensInfo.url) {
        document.documentElement.style.setProperty('--asset-citizens-sheet', 'url("' + citizensInfo.url + '")');
        document.documentElement.style.setProperty('--av-cols', String(citizensInfo.cols || 8));
        document.documentElement.style.setProperty('--av-rows', String(citizensInfo.rows || 8));
      } else {
        document.documentElement.style.removeProperty('--asset-citizens-sheet');
        document.documentElement.style.removeProperty('--av-cols');
        document.documentElement.style.removeProperty('--av-rows');
      }
    }

    if (typeof document !== 'undefined' && document.body) {
      if (citizensInfo && citizensInfo.url) {
        document.body.dataset.hasCitizensSheet = '1';
      } else {
        delete document.body.dataset.hasCitizensSheet;
      }
      var explicitDark = reg && typeof reg.hasExplicitDarkAsset === 'function'
        ? reg.hasExplicitDarkAsset('wuxingMap', loc)
        : false;
      if (explicitDark) {
        document.body.dataset.wuxingDark = 'explicit';
      } else {
        delete document.body.dataset.wuxingDark;
      }
    }

    var bgImg = document.getElementById('hub-city-bg-img');
    if (bgImg && cityMapSrc && bgImg.getAttribute('src') !== cityMapSrc) {
      bgImg.src = cityMapSrc;
    }
    var mapImg = document.getElementById('city-map-img');
    if (mapImg && cityMapSrc && mapImg.getAttribute('src') !== cityMapSrc) {
      mapImg.src = cityMapSrc;
    }
  }

  function applyBackdropImage(loc) {
    applyThemePack(loc, activeTheme);
  }

  function updatePresetsDrawerUI() {
    var bar = document.getElementById('presets-bar');
    var toggle = document.getElementById('btn-presets-toggle');
    var pinBtn = document.getElementById('btn-presets-pin');
    var pinLbl = document.getElementById('pin-btn-lbl');

    var isOpen = presetsOpen || presetsPinned;
    if (bar) bar.classList.toggle('open', isOpen);
    document.body.classList.toggle('presets-open', isOpen);
    syncPresetsBarHeight();
    if (toggle) {
      toggle.setAttribute('aria-expanded', (presetsOpen || presetsPinned) ? 'true' : 'false');
      toggle.classList.toggle('is-pinned', presetsPinned);
    }
    if (pinBtn) {
      pinBtn.setAttribute('aria-pressed', presetsPinned ? 'true' : 'false');
      pinBtn.classList.toggle('pinned', presetsPinned);
    }
    if (pinLbl) {
      pinLbl.textContent = presetsPinned ? tr('v3.settings.pinned', 'Pinned') : tr('v3.settings.pin', 'Pin');
    }
  }

  function syncPresetsBarHeight() {
    var bar = document.getElementById('presets-bar');
    var isOpen = presetsOpen || presetsPinned;
    if (isOpen && bar) {
      var syncH = function () {
        var h = bar.offsetHeight || 0;
        document.documentElement.style.setProperty('--v3-presets-h', h ? (h + 6) + 'px' : '0px');
      };
      syncH();
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(syncH);
    } else {
      document.documentElement.style.setProperty('--v3-presets-h', '0px');
    }
  }

  var helpersExpanded = false;
  var selectedHarness = null;

  function getSelectedHarness(state) {
    var ap = getActivePreset(state);
    if (!ap) return selectedHarness || 'gemini';
    var engines = Array.isArray(ap.availableEngines) ? ap.availableEngines : [];
    if (selectedHarness && (engines.length === 0 || engines.some(function (e) { return e.id === selectedHarness; }))) {
      return selectedHarness;
    }
    selectedHarness = ap.engine || (engines[0] && engines[0].id) || 'gemini';
    return selectedHarness;
  }

  function getEnginePreset(state, engineId) {
    var ap = getActivePreset(state);
    if (!ap) return null;
    var eng = engineId || getSelectedHarness(state);
    if (ap.byEngine && ap.byEngine[eng]) {
      return ap.byEngine[eng];
    }
    return ap;
  }

  function setSelectedHarness(engineId) {
    var next = String(engineId || '').trim();
    if (!next) return;
    selectedHarness = next;
    var st = getActiveState();
    renderActivePresetRow(st);
    renderActiveTab();
  }

  function applyModelPreset(payload) {
    if (!payload || typeof payload !== 'object' || typeof fetch !== 'function') {
      return Promise.reject(new Error('invalid payload'));
    }
    var body = {
      engine: String(payload.engine || getSelectedHarness(getActiveState())),
      presetKey: String(payload.presetKey || 'default')
    };
    if (payload.nodes && typeof payload.nodes === 'object') body.nodes = payload.nodes;
    if (payload.helpers && typeof payload.helpers === 'object') body.helpers = payload.helpers;

    return fetch('/api/v3/model-preset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
      .then(function (r) {
        return r.json().then(function (data) {
          if (!r.ok || !data || data.ok === false) {
            throw new Error((data && data.error) || ('HTTP ' + r.status));
          }
          return data;
        });
      })
      .then(function (data) {
        if (body.engine) selectedHarness = body.engine;
        return fetchV3State().then(function () {
          return data;
        });
      });
  }

  function shortEffortLabel(effort) {
    var s = String(effort || '').trim();
    if (!s) return '';
    var low = s.toLowerCase();
    if (low === 'medium' || low === 'med') return 'Med';
    if (low === 'high') return 'High';
    if (low === 'low') return 'Low';
    if (low === 'minimal' || low === 'min') return 'Min';
    return s;
  }

  function shortModelLabel(raw) {
    var s = String(raw || '').trim();
    if (!s) return '';
    s = s.replace(/\s*\([^)]*\)\s*$/, '').trim();
    s = s.replace(/^Gemini\s+/i, '');
    return s;
  }

  function parseModelStr(raw) {
    var s = String(raw || '').trim();
    if (!s) return { model: '', shortModel: '', effort: '' };
    var m = s.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
    if (m) {
      var base = m[1].trim();
      var eff = m[2].trim();
      return {
        model: s,
        shortModel: shortModelLabel(base),
        effort: shortEffortLabel(eff)
      };
    }
    return {
      model: s,
      shortModel: shortModelLabel(s),
      effort: ''
    };
  }

  function getActivePreset(state) {
    var st = state || getActiveState();
    var forma = (st && st.forma) || {};
    return forma.activePreset && typeof forma.activePreset === 'object' ? forma.activePreset : null;
  }

  function resolveModelBadge(state, nodeName, cardModel) {
    var factual = String(cardModel || '').trim();
    if (factual && factual.toLowerCase() !== 'unknown' && factual.toLowerCase() !== 'inherit') {
      var p = parseModelStr(factual);
      var lbl = p.shortModel + (p.effort ? ' \u00b7 ' + p.effort : '');
      return { label: lbl, title: p.model, effort: p.effort, source: 'card' };
    }
    var ap = getActivePreset(state);
    if (!ap || !ap.nodeMap) return null;
    var key = String(nodeName || '').trim();
    if (!key) return null;
    var normKey = key.charAt(0).toUpperCase() + key.slice(1).toLowerCase();
    var n = ap.nodeMap[key] || ap.nodeMap[normKey];
    if (!n) return null;
    var eff = shortEffortLabel(n.effort);
    var sm = n.shortModel || shortModelLabel(n.model);
    if (!sm) return null;
    return {
      label: sm + (eff ? ' \u00b7 ' + eff : ''),
      title: n.model || (sm + (eff ? ' (' + eff + ')' : '')),
      effort: eff,
      source: 'preset'
    };
  }

  function renderActivePresetRow(state) {
    var bar = document.getElementById('presets-bar');
    if (!bar) return;
    var row = document.getElementById('presets-model-row');
    var ap = getActivePreset(state);
    if (!ap) {
      if (row) row.style.display = 'none';
      return;
    }
    if (!row) {
      row = document.createElement('div');
      row.id = 'presets-model-row';
      row.className = 'presets-model-row';
      bar.appendChild(row);
    }
    row.style.display = '';

    var curEngine = getSelectedHarness(state);
    var engData = getEnginePreset(state, curEngine) || ap;
    var availableEngines = Array.isArray(ap.availableEngines) && ap.availableEngines.length
      ? ap.availableEngines
      : [{ id: curEngine, label: curEngine, activePresetKey: engData.presetKey || 'default', presets: engData.presets || [] }];

    var nodes = Array.isArray(engData.nodes) ? engData.nodes : (Array.isArray(ap.nodes) ? ap.nodes : []);
    var helpers = Array.isArray(engData.helpers) ? engData.helpers : (Array.isArray(ap.helpers) ? ap.helpers : []);
    var presets = Array.isArray(engData.presets) ? engData.presets : [];
    if (!presets.length) {
      var foundEng = availableEngines.find(function (e) { return e.id === curEngine; });
      if (foundEng && Array.isArray(foundEng.presets)) presets = foundEng.presets;
    }
    if (!presets.length) {
      presets = [
        { key: 'default', label: tr('v3.preset.mode.default', '1. Default') },
        { key: 'tier2', label: tr('v3.preset.mode.tier2', '2. Tier 2') },
        { key: 'tier3', label: tr('v3.preset.mode.tier3', '3. Tier 3') },
        { key: 'custom', label: tr('v3.preset.mode.custom', '4. Custom') }
      ];
    }

    var curPresetKey = engData.presetKey || ap.presetKey || 'default';
    var harnessLbl = tr('v3.preset.harness', 'Harness');
    var modeLbl = tr('v3.preset.mode', 'Mode');
    var nodesLbl = tr('v3.preset.nodes', 'Nodes');
    var helpersLbl = tr('v3.preset.helpers', 'Helpers');
    var isRu = activeLang === 'ru';

    var engineOptions = availableEngines.map(function (eng) {
      var lbl = eng.label || eng.id;
      return '<option value="' + escapeHtml(eng.id) + '"' + (eng.id === curEngine ? ' selected' : '') + '>' + escapeHtml(lbl) + '</option>';
    }).join('');

    var presetOptions = presets.map(function (p) {
      var key = p.key || p.id || 'default';
      var lbl = p.label || key;
      return '<option value="' + escapeHtml(key) + '"' + (key === curPresetKey ? ' selected' : '') + '>' + escapeHtml(lbl) + '</option>';
    }).join('');

    var nodeChips = nodes.map(function (n) {
      var modelShort = shortModelLabel(n.shortModel || n.model || '');
      var eff = shortEffortLabel(n.effort);
      var display = modelShort && eff ? (modelShort + ' \u00b7 ' + eff) : (modelShort || eff || '\u2014');
      var title = n.id + ': ' + (n.model || n.shortModel || '') + (eff ? ' (' + eff + ')' : '');
      return '<span class="preset-chip preset-node-chip" title="' + escapeHtml(title) + '">' +
        '<strong class="preset-chip-id">' + escapeHtml(n.id) + ':</strong> ' +
        '<span>' + escapeHtml(display) + '</span>' +
      '</span>';
    }).join('');

    var helperChips = helpers.map(function (h) {
      var desc = isRu ? (h.descriptionRu || h.description || '') : (h.description || h.descriptionRu || '');
      var hModel = shortModelLabel(h.model || h.primary || '');
      var hEff = shortEffortLabel(h.effort);
      var hDisplay = hModel && hEff ? (hModel + ' \u00b7 ' + hEff) : (hModel || hEff || '\u2014');
      var title = h.id + (desc ? ' \u2014 ' + desc : '') + ': ' + (h.model || h.primary || '') + (h.fallback ? ' (fallback: ' + h.fallback + ')' : '');
      return '<span class="preset-chip preset-helper-chip" title="' + escapeHtml(title) + '">' +
        '<strong class="preset-chip-id">' + escapeHtml(h.id) + ':</strong> ' +
        '<span class="mono">' + escapeHtml(hDisplay) + '</span>' +
      '</span>';
    }).join('');

    row.innerHTML =
      '<div class="presets-model-inner">' +
        '<label class="preset-select-wrap" title="' + escapeHtml(harnessLbl) + '">' +
          '<span class="preset-select-lbl">' + escapeHtml(harnessLbl) + '</span>' +
          '<select id="cfg-harness" class="cfg-preset-select" aria-label="' + escapeHtml(harnessLbl) + '">' + engineOptions + '</select>' +
        '</label>' +
        '<label class="preset-select-wrap" title="' + escapeHtml(modeLbl) + '">' +
          '<span class="preset-select-lbl">' + escapeHtml(modeLbl) + '</span>' +
          '<select id="cfg-model-preset" class="cfg-preset-select" aria-label="' + escapeHtml(modeLbl) + '">' + presetOptions + '</select>' +
        '</label>' +
        '<span class="preset-group-sep" aria-hidden="true"></span>' +
        '<span class="preset-group-lbl">' + escapeHtml(nodesLbl) + '</span>' +
        '<span class="preset-nodes-group">' + nodeChips + '</span>' +
        '<span class="preset-group-sep" aria-hidden="true"></span>' +
        '<span class="preset-group">' +
          '<span class="preset-group-lbl">' + escapeHtml(helpersLbl) + '</span>' +
          '<span class="preset-helpers-list" id="preset-helpers-list">' + helperChips + '</span>' +
        '</span>' +
      '</div>';

    var hSel = document.getElementById('cfg-harness');
    if (hSel) {
      hSel.addEventListener('change', function () {
        setSelectedHarness(hSel.value);
      });
    }

    var pSel = document.getElementById('cfg-model-preset');
    if (pSel) {
      pSel.addEventListener('change', function () {
        var nextKey = pSel.value;
        pSel.disabled = true;
        applyModelPreset({ engine: curEngine, presetKey: nextKey })
          .catch(function (err) {
            if (typeof console !== 'undefined' && console.warn) {
              console.warn('[v3-shell] model-preset update failed:', err);
            }
          })
          .finally(function () {
            if (pSel) pSel.disabled = false;
          });
      });
    }

    var hBtn = document.getElementById('btn-preset-helpers');
    if (hBtn) {
      hBtn.addEventListener('click', function () {
        helpersExpanded = !helpersExpanded;
        renderActivePresetRow(getActiveState());
        syncPresetsBarHeight();
      });
    }
    syncPresetsBarHeight();
  }

  function renderRamPill(ram) {
    var pill = document.getElementById('ram-pill');
    var dot = document.getElementById('ram-dot');
    var lbl = document.getElementById('ram-label');
    var fill = document.getElementById('ram-bar-fill');
    var pctEl = document.getElementById('ram-pct');
    if (!pill || !dot || !lbl || !fill || !pctEl) return;

    if (!ram) {
      pill.classList.remove('warn', 'off');
      dot.className = 'w-dot';
      lbl.textContent = tr('v3.ram.loading', 'RAM ...');
      fill.style.width = '0%';
      pctEl.textContent = '--';
      return;
    }

    var drive = ram.drive || 'R:\\';
    if (!ram.mounted) {
      pill.classList.remove('warn');
      pill.classList.add('off');
      dot.className = 'w-dot blk';
      lbl.textContent = drive + ' ' + tr('v3.ram.unmounted', 'unmounted');
      fill.style.width = '0%';
      pctEl.textContent = '0%';
      return;
    }

    var pct = Math.max(0, Math.min(100, Number(ram.pct || 0)));
    pill.classList.remove('off');
    pill.classList.toggle('warn', pct >= 80);
    dot.className = pct >= 80 ? 'w-dot run' : 'w-dot done';
    lbl.textContent = drive + ' ' + ram.usedGiB + '/' + ram.totalGiB + ' GiB';
    fill.style.width = pct + '%';
    pctEl.textContent = pct + '%';
  }

  function pollStatus() {
    if (typeof fetch !== 'function') return Promise.resolve(null);
    return fetch('/api/status', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (data && data.ram) {
          ramStatus = data.ram;
          renderRamPill(ramStatus);
        }
        return ramStatus;
      })
      .catch(function () { return null; });
  }

  function renderActiveTab() {
    var state = getActiveState();
    root.FORMA_V3_STATE = state;
    renderBrandAndSettings(state);

    for (var i = 0; i < TAB_IDS.length; i += 1) {
      var id = TAB_IDS[i];
      var view = document.getElementById('view-' + id);
      if (view) {
        var isCurrent = id === activeTab;
        view.hidden = !isCurrent;
        view.style.display = isCurrent ? '' : 'none';
      }
    }

    var navBtns = document.querySelectorAll('#v3-nav-tabs .nav-tab');
    for (var j = 0; j < navBtns.length; j += 1) {
      var btn = navBtns[j];
      var isAct = btn.getAttribute('data-tab') === activeTab;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-current', isAct ? 'page' : 'false');
    }

    applyBodyClasses();
    tabsRegistry.render(activeTab, state, buildRenderContext());
  }

  function setActiveTab(tabId, opts) {
    var next = normalizeTab(tabId);
    activeTab = next;
    activeSubtab = opts && opts.subtab ? String(opts.subtab) : null;
    if (typeof location !== 'undefined' && location.hash !== '#' + next) {
      try {
        history.replaceState(null, '', '#' + next);
      } catch (_e) {
        location.hash = '#' + next;
      }
    }
    renderActiveTab();
    if (typeof document !== 'undefined' && typeof CustomEvent === 'function') {
      document.dispatchEvent(new CustomEvent('forma:v3-tab-change', {
        detail: { tab: activeTab, subtab: activeSubtab }
      }));
    }
  }

  function setMode(_mode) {
    // Demo/Real toggle removed; dashboard always runs on live real data.
    activeMode = 'real';
  }

  function setTheme(theme) {
    if (theme !== 'light' && theme !== 'dark') return;
    activeTheme = theme;
    lsSet(STORAGE_THEME, theme);
    applyBodyClasses();
    var reg = getThemePackRegistry();
    if (reg && typeof reg.getActive === 'function') {
      applyThemePack(reg.getActive(), activeTheme);
    }
    if (typeof document !== 'undefined' && typeof CustomEvent === 'function') {
      document.dispatchEvent(new CustomEvent('forma:theme-change', { detail: { theme: activeTheme } }));
    }
  }

  function setLang(lang) {
    if (lang !== 'en' && lang !== 'ru') return;
    activeLang = lang;
    lsSet(STORAGE_LANG, lang);
    document.documentElement.lang = lang;
    if (typeof root.i18nSet === 'function') {
      root.i18nSet(lang).then(function () {
        renderTopbarLabels();
        renderRamPill(ramStatus);
        renderActiveTab();
      }).catch(function () {
        renderTopbarLabels();
        renderRamPill(ramStatus);
        renderActiveTab();
      });
    } else {
      renderTopbarLabels();
      renderRamPill(ramStatus);
      renderActiveTab();
    }
  }

  function fetchV3State() {
    if (typeof fetch !== 'function') return Promise.resolve(null);
    return fetch('/api/v3/state', { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        realState = data;
        if (data && data.themes) {
          hydrateThemes(data.themes);
        }
        if (!lsGet(STORAGE_LANG, null) && data && data.project && data.project.language) {
          var projLangRaw = String(data.project.language).toLowerCase();
          var inferred = projLangRaw.indexOf('ru') !== -1 || projLangRaw.indexOf('\u0440\u0443\u0441') !== -1 ? 'ru' : (projLangRaw.indexOf('en') !== -1 ? 'en' : null);
          if (inferred && inferred !== activeLang) {
            activeLang = inferred;
            document.documentElement.lang = inferred;
            renderTopbarLabels();
          }
        }
        renderActiveTab();
        if (typeof document !== 'undefined' && typeof CustomEvent === 'function') {
          document.dispatchEvent(new CustomEvent('forma:v3-state-update', { detail: getActiveState() }));
        }
        return data;
      })
      .catch(function () {
        renderActiveTab();
        return null;
      });
  }

  function connectSSE() {
    if (typeof EventSource !== 'function') return;
    if (sseSource) {
      try { sseSource.close(); } catch (_e) { /* ignore */ }
    }
    try {
      sseSource = new EventSource('/events');
      sseSource.onmessage = function () {
        if (sseTimer) clearTimeout(sseTimer);
        sseTimer = setTimeout(function () {
          fetchV3State();
        }, 250);
      };
      sseSource.onerror = function () {
        // EventSource auto-reconnects; keep UI responsive
      };
    } catch (_e) {
      sseSource = null;
    }
  }

  function bindEvents() {
    var nav = document.getElementById('v3-nav-tabs');
    if (nav) {
      nav.addEventListener('click', function (ev) {
        var btn = ev.target && ev.target.closest ? ev.target.closest('.nav-tab[data-tab]') : null;
        if (!btn) return;
        setActiveTab(btn.getAttribute('data-tab'));
      });
    }

    var locSel = document.getElementById('cfg-location');
    if (locSel) {
      locSel.addEventListener('change', function () {
        if (root.FORMA_CITY_LOCATIONS && typeof root.FORMA_CITY_LOCATIONS.setActive === 'function') {
          var loc = root.FORMA_CITY_LOCATIONS.setActive(locSel.value);
          applyBackdropImage(loc);
        }
      });
    }

    var hudBtn = document.getElementById('btn-hud-mode');
    if (hudBtn) {
      hudBtn.addEventListener('click', function () {
        mapOnly = !mapOnly;
        lsSet(STORAGE_MAP_ONLY, mapOnly ? '1' : '0');
        applyBodyClasses();
      });
    }

    var lightBtn = document.getElementById('theme-light');
    var darkBtn = document.getElementById('theme-dark');
    if (lightBtn) lightBtn.addEventListener('click', function () { setTheme('light'); });
    if (darkBtn) darkBtn.addEventListener('click', function () { setTheme('dark'); });

    var toggleBtn = document.getElementById('btn-presets-toggle');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', function () {
        if (presetsPinned) {
          presetsPinned = false;
          presetsOpen = false;
          lsSet(STORAGE_PIN, '0');
        } else {
          presetsOpen = !presetsOpen;
        }
        updatePresetsDrawerUI();
      });
    }

    var pinBtn = document.getElementById('btn-presets-pin');
    if (pinBtn) {
      pinBtn.addEventListener('click', function () {
        presetsPinned = !presetsPinned;
        presetsOpen = presetsPinned;
        lsSet(STORAGE_PIN, presetsPinned ? '1' : '0');
        updatePresetsDrawerUI();
      });
    }

    var langSel = document.getElementById('cfg-lang');
    if (langSel) {
      langSel.addEventListener('change', function () {
        setLang(langSel.value);
      });
    }

    var lawsBtn = document.getElementById('laws-pill');
    if (lawsBtn) {
      lawsBtn.addEventListener('click', function () {
        setActiveTab('forma', { subtab: 'laws' });
      });
    }

    document.addEventListener('forma:location-change', function (ev) {
      if (ev && ev.detail && ev.detail.location) {
        applyBackdropImage(ev.detail.location);
        if (activeTab === 'forma') renderActiveTab();
      }
    });

    root.addEventListener('hashchange', function () {
      var target = normalizeTab(location.hash);
      if (target !== activeTab) {
        activeTab = target;
        renderActiveTab();
      }
    });
  }

  function init() {
    activeTab = normalizeTab(typeof location !== 'undefined' ? location.hash : '#city');
    bindEvents();
    updatePresetsDrawerUI();
    renderTopbarLabels();
    renderRamPill(null);

    var i18nReady = typeof root.i18nInit === 'function'
      ? root.i18nInit().then(function () {
        if (typeof root.i18nLang === 'function') {
          var l = root.i18nLang();
          if (l === 'en' || l === 'ru') activeLang = l;
        }
        renderTopbarLabels();
      }).catch(function () { /* keep inline dict */ })
      : Promise.resolve();

    i18nReady.then(function () {
      renderActiveTab();
      fetchV3State();
      pollStatus();
      connectSSE();
      if (statusTimer) clearInterval(statusTimer);
      statusTimer = setInterval(pollStatus, 5000);
    });
  }

  var shellApi = {
    TAB_IDS: TAB_IDS,
    LEGACY_I18N_KEY_MAP: LEGACY_I18N_KEY_MAP,
    getActiveTab: function () { return activeTab; },
    setActiveTab: setActiveTab,
    getMode: function () { return 'real'; },
    setMode: setMode,
    getTheme: function () { return activeTheme; },
    setTheme: setTheme,
    getLang: function () { return activeLang; },
    setLang: setLang,
    getState: getActiveState,
    refresh: fetchV3State,
    getActivePreset: getActivePreset,
    getSelectedHarness: getSelectedHarness,
    setSelectedHarness: setSelectedHarness,
    getEnginePreset: getEnginePreset,
    applyModelPreset: applyModelPreset,
    resolveModelBadge: resolveModelBadge,
    shortEffort: shortEffortLabel,
    openLaws: function () { setActiveTab('forma', { subtab: 'laws' }); },
    registerStrings: registerV3Strings,
    escapeHtml: escapeHtml,
    fmtNum: fmtNum,
    fmtTok: fmtTok,
    fmtUsd: fmtUsd
  };

  root.FORMA_V3_TABS = tabsRegistry;
  root.FORMA_V3_STATE = buildDemoState();
  root.v3t = v3t;
  root.FORMA_V3_SHELL = shellApi;

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
