import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { loadJournal } from "../src/server/project-data.mjs";
import { loadBoard, roleUsageOf } from "../src/server/card-parser.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_DIR = path.resolve(HERE, "..");
const UI_DIR = path.join(PLUGIN_DIR, "src", "ui");
const SERVER_DIR = path.join(PLUGIN_DIR, "src", "server");
const UI_SCRIPTS = ["core.js", "transport-extapps.js", "views-board.js", "views-texts.js", "views-forma.js", "../../production-view.js", "views-extra.js", "init.js"];

const en = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, "locales", "en.json"), "utf8"));
const ru = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, "locales", "ru.json"), "utf8"));

function makeTempWorkspace() {
  const dir = fs.mkdtempSync(path.join(testTmpBase(), "forma-dash-fix-"));
  fs.mkdirSync(path.join(dir, ".devtool", "features", "done"), { recursive: true });
  return dir;
}

function writeCard(wsDir, filename, content) {
  fs.writeFileSync(path.join(wsDir, ".devtool", "features", filename), content, "utf8");
}

function testTmpBase() {
  if (process.env.FORMA_TEST_TMP) {
    fs.mkdirSync(process.env.FORMA_TEST_TMP, { recursive: true });
    return process.env.FORMA_TEST_TMP;
  }
  return os.tmpdir();
}

function makeFakeElement(tag, id = "") {
  const classes = new Set();
  const listeners = {};
  const children = [];
  let html = "";
  let text = "";
  let value = "";
  let options = [];
  const el = {
    tagName: tag.toUpperCase(),
    id,
    dataset: {},
    style: {
      display: "",
      setProperty() {}
    },
    hidden: false,
    scrollTop: 0,
    scrollLeft: 0,
    offsetWidth: 100,
    children,
    classList: {
      add(...names) { names.forEach((n) => classes.add(n)); },
      remove(...names) { names.forEach((n) => classes.delete(n)); },
      toggle(name, force) {
        if (force === undefined) {
          if (classes.has(name)) { classes.delete(name); return false; }
          classes.add(name); return true;
        }
        if (force) classes.add(name);
        else classes.delete(name);
        return !!force;
      },
      contains(name) { return classes.has(name); }
    },
    get className() { return [...classes].join(" "); },
    set className(v) {
      classes.clear();
      for (const p of String(v || "").split(/\s+/).filter(Boolean)) classes.add(p);
    },
    get innerHTML() { return html; },
    set innerHTML(v) {
      html = String(v || "");
      if (el.tagName === "SELECT") {
        options = [...html.matchAll(/<option\b[^>]*\bvalue="([^"]*)"/gi)].map((m) => m[1]);
        if (!options.includes(value)) value = "";
      }
    },
    get textContent() { return text; },
    set textContent(v) { text = String(v ?? ""); },
    get value() { return value; },
    set value(v) {
      const s = String(v ?? "");
      if (el.tagName === "SELECT") {
        value = options.includes(s) ? s : "";
      } else {
        value = s;
      }
    },
    get options() { return options.map((v) => ({ value: v })); },
    appendChild(child) { children.push(child); return child; },
    addEventListener(type, fn) {
      if (!listeners[type]) listeners[type] = [];
      listeners[type].push(fn);
    },
    dispatch(type, eventObj = {}) {
      for (const fn of (listeners[type] || [])) fn(eventObj);
    },
    querySelector(sel) {
      if (sel === ".cards") return makeFakeElement("div");
      return null;
    },
    querySelectorAll(sel) {
      if (sel === ".tab") return [];
      if (sel === "[data-lang-select]") return [];
      if (sel === ".col[data-col]") return [];
      return [];
    },
    scrollIntoView() {}
  };
  return el;
}

function createDashboardSandbox() {
  const byId = new Map();
  const ids = [
    ["tabs", "div"], ["projectBadge", "span"], ["summary", "span"], ["langSelect", "select"],
    ["refreshBtn", "button"], ["resetCacheBtn", "button"], ["banner", "div"],
    ["view-dashboard", "section"], ["dashTop", "div"],
    ["view-kanban", "section"], ["kq", "input"], ["kEpic", "select"], ["kAssignee", "select"], ["kPriority", "select"], ["kReset", "button"], ["kFound", "span"], ["board", "main"],
    ["view-economy", "section"], ["view-interview", "section"], ["view-graphs", "section"],
    ["view-goals", "section"], ["view-forma", "section"], ["view-docs", "section"],
    ["view-production", "section"], ["prodFlowHost", "div"], ["prodExtrasHost", "div"],
    ["view-template", "section"], ["modalOverlay", "div"], ["modalCode", "span"], ["modalBody", "div"], ["modalClose", "button"]
  ];
  for (const [id, tag] of ids) byId.set(id, makeFakeElement(tag, id));

  const docListeners = {};
  const winListeners = {};
  const document = {
    documentElement: { lang: "en" },
    getElementById(id) {
      if (id === "dashActionCenter") return makeFakeElement("section", "dashActionCenter");
      return byId.get(id) || null;
    },
    createElement(tag) { return makeFakeElement(tag); },
    querySelector(sel) {
      if (sel === "#view-graphs canvas.gr-canvas") return null;
      return null;
    },
    querySelectorAll(sel) {
      if (sel === ".tab") return byId.get("tabs").children;
      if (sel === "[data-lang-select]") return [byId.get("langSelect")];
      return [];
    },
    addEventListener(type, fn) {
      if (!docListeners[type]) docListeners[type] = [];
      docListeners[type].push(fn);
    }
  };
  const window = {
    parent: { postMessage() {} },
    devicePixelRatio: 1,
    addEventListener(type, fn) {
      if (!winListeners[type]) winListeners[type] = [];
      winListeners[type].push(fn);
    }
  };
  const sandbox = {
    console,
    Math,
    Date,
    Intl,
    Map,
    Set,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    JSON,
    Error,
    setTimeout,
    clearTimeout,
    setInterval() { return 1; },
    clearInterval() {},
    document,
    window,
    localStorage: { getItem() { return null; }, setItem() {} }
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  for (const name of UI_SCRIPTS) {
    const code = fs.readFileSync(path.join(UI_DIR, name), "utf8");
    vm.runInContext(code, sandbox, { filename: name });
  }
  return { sandbox, byId };
}

function makeSampleData() {
  const epicNames = [
    "1. \u0410\u043d\u0430\u043b\u0438\u0442\u0438\u043a\u0430 \u043f\u0440\u043e\u0435\u043a\u0442\u0430",
    "2. \u0421\u0442\u0440\u0443\u043a\u0442\u0443\u0440\u0430 \u043f\u0440\u043e\u0435\u043a\u0442\u0430",
    "3. \u041f\u0440\u043e\u0442\u043e\u043a\u043e\u043b \u043f\u0440\u043e\u0435\u043a\u0442\u0430",
    "4. \u0420\u0435\u0441\u0443\u0440\u0441\u044b \u043f\u0440\u043e\u0435\u043a\u0442\u0430",
    "5. \u0411\u0430\u043b\u0430\u043d\u0441 \u0444\u043e\u0440\u043c\u044b",
    "6. \u0420\u0430\u0437\u0431\u043e\u0440 \u0434\u0435\u043b",
    "7. \u041a\u0430\u043d\u0430\u043b\u044b \u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u0430",
    "8. \u0421\u0435\u0433\u043c\u0435\u043d\u0442\u044b \u043a\u043e\u043c\u043f\u0435\u0442\u0435\u043d\u0446\u0438\u0439",
    "9. \u0414\u043e\u0441\u0442\u0438\u0436\u0435\u043d\u0438\u0435 \u0446\u0435\u043b\u0435\u0439",
    "10. \u0428\u0430\u0431\u043b\u043e\u043d \u043f\u0440\u043e\u0435\u043a\u0442\u0430"
  ];
  const cards = [
    {
      code: "card-1", num: 1, title: "Setup pipeline", status: "done", assignee: "Core",
      epic: epicNames[2], goal: "goal-protocol", route: "route-6", priority: "high",
      modified: `${["2026","12","12"].join("-")}T00:00:00.000Z`, spend: { lines: 1, tokens: 12000, cache: 6000, tokensCached: 12000, sec: 20, out: 500 },
      ready: null, humanFlag: false
    },
    {
      code: "card-2", num: 2, title: "Build layer 3", status: "in-progress", assignee: "Run",
      epic: epicNames[5], goal: "goal-discussion", route: "route-6", priority: "medium",
      modified: `${["2026","12","13"].join("-")}T00:00:00.000Z`, spend: { lines: 1, tokens: 8000, cache: 2000, tokensCached: 8000, sec: 30, out: 400 },
      ready: { goal: true, task: true, kit: true, route: true, budgetLeft: 2, depsOpen: [] }, humanFlag: false
    },
    {
      code: "card-3", num: 3, title: "Review release", status: "review", assignee: "Intent",
      epic: epicNames[6], goal: "goal-channels", route: "route-7", priority: "high",
      modified: `${["2026","12","13"].join("-")}T00:00:00.000Z`, spend: { lines: 1, tokens: 5000, cache: 0, tokensCached: 0, sec: 15, out: 200 },
      ready: { goal: true, task: true, kit: true, route: true, budgetLeft: 1, depsOpen: [] }, humanFlag: true
    }
  ];
  return {
    workspace: "d:/Project/demo",
    hasBoard: true,
    needsMessage: false,
    locales: { en, ru },
    localeList: ["en", "ru"],
    defaultLocale: "en",
    cards,
    stats: {
      total: 3,
      done: 1,
      active: 2,
      progressPct: 33,
      byStatus: { done: 1, "in-progress": 1, review: 1 },
      byPriority: { high: 2, medium: 1, low: 0 },
      activeEpics: 2,
      epicCount: 10,
      thresholds: { attempts: 3, volume: 25 },
      epics: epicNames.map((name, idx) => ({
        code: `ep-${idx + 1}`,
        epic: name,
        name,
        count: idx === 2 || idx === 5 || idx === 6 ? 1 : 0,
        done: idx === 2 ? 1 : 0
      })),
      goals: [
        { code: "goal-protocol", label: "goal-protocol", title: "Protocol", cards: 1, done: 1, pct: 100 },
        { code: "goal-discussion", label: "goal-discussion", title: "Discussion", cards: 1, done: 0, pct: 0 },
        { code: "goal-channels", label: "goal-channels", title: "Channels", cards: 1, done: 0, pct: 0 }
      ],
      eco: {
        attempts: 3,
        attemptsRecorded: 3,
        tokens: 25000,
        cache: 8000,
        tokensCached: 20000,
        cacheShare: 40,
        out: 1100,
        sec: 65,
        unknown: 0,
        unknownShare: 0,
        returns: 1,
        byEngine: {
          claude: { tokens: 17000, cache: 6000, lines: 2, unknown: 0 },
          opencode: { tokens: 8000, cache: 2000, lines: 1, unknown: 0 }
        }
      }
    },
    project: {
      file: "project/config/PROJECT.md",
      thresholds: { attempts: 3, volume: 25 },
      epics: epicNames.map((name, idx) => ({ code: `ep-${idx + 1}`, name, purpose: "" })),
      goals: [
        { code: "goal-protocol", label: "goal-protocol", title: "Protocol", cards: 1, done: 1, pct: 100 },
        { code: "goal-discussion", label: "goal-discussion", title: "Discussion", cards: 1, done: 0, pct: 0 },
        { code: "goal-channels", label: "goal-channels", title: "Channels", cards: 1, done: 0, pct: 0 }
      ]
    },
    journal: {
      file: "project/ops/JOURNAL.md",
      total: 3,
      cycles: [
        { n: 22, date: `${["2026","12","13"].join("-")}`, epic: 3, epicName: "Protocol", title: "Protocol", cardsCount: 24, returnsCount: 0, outcome: "reached" },
        { n: 21, date: `${["2026","12","08"].join("-")}`, epic: 7, epicName: "Channels", title: "Channels", cardsCount: 10, returnsCount: 2, outcome: "partial" },
        { n: 20, date: `${["2026","12","01"].join("-")}`, epic: 6, epicName: "Discussion", title: "Discussion", cardsCount: 6, returnsCount: 1, outcome: "not_reached" }
      ]
    },
    docs: {
      books: [{ id: "project", pages: { "01/README.md": { page: "01/README.md" } }, toc: { items: [{ title: "1" }] } }]
    },
    archivist: {
      pendingAcceptCount: 1,
      pendingCloseCount: 0,
      draftsCount: 0,
      experienceCount: 4,
      sections: [
        { id: "01", status: "structured", fileCount: 2 },
        { id: "02", status: "readme_only", fileCount: 1 }
      ]
    },
    broker: {
      rows: [],
      index: {
        updatedAt: `${["2026","12","13"].join("-")}T00:00:00.000Z`,
        cli: [{ id: "opencode", version: "1.19.6" }, { id: "claude", version: "2.0.1" }],
        env: { keys: { OPENROUTER_API_KEY: true }, declaredResources: { opencode: { active: true, plan: "go" } } },
        presetHealth: { engine: "claude", preset: "default", verdict: "complete", findingsCount: 0 }
      }
    }
  };
}

test("dashboard renders all 4 layers without legacy dashboard panels and keeps renderEconomyTab", () => {
  const { sandbox, byId } = createDashboardSandbox();
  const data = makeSampleData();
  sandbox.render(data);

  const dashHtml = byId.get("dashTop").innerHTML;
  assert.ok(dashHtml.includes("dash-l1-tiles"), "Layer 1 KPI tiles present");
  assert.ok(dashHtml.includes("segbar-legend"), "Layer 1 segbar legend present");
  assert.ok(dashHtml.includes("pipe-row"), "Layer 2 five-node pipeline present");
  assert.ok(dashHtml.includes("dashActionCenter"), "Layer 2 Action Center present");
  assert.ok(dashHtml.includes("epic-map-grid"), "Layer 3 2x5 epic map grid present");
  assert.equal([...dashHtml.matchAll(/<button\b[^>]*\bclass="epic-tile\b/g)].length, 10, "all 10 epics rendered in grid");
  assert.ok(dashHtml.includes('data-dash-layer="maturity"'), "Layer 3 project maturity panel present");
  for (const k of ["goals", "docs", "archivist", "broker"]) {
    assert.ok(dashHtml.includes(`data-maturity="${k}"`), `maturity bar ${k} present`);
  }
  assert.ok(dashHtml.includes('data-dash-layer="rhythm-cycles"'), "Layer 4 cycle rhythm bar chart present");
  assert.ok(dashHtml.includes('data-dash-tab="economy"'), "Layer 4 engine spend donut clickable block present");
  assert.ok(dashHtml.includes("cache ~40%"), "Layer 4 donut displays cache-read share");

  // Old redundant dashboard panels must not be rendered inside #view-dashboard
  assert.ok(!dashHtml.includes('<table class="dtable"'), "legacy cards table removed from #view-dashboard");
  assert.ok(!dashHtml.includes('<ol class="crit"'), "legacy open queue list removed from #view-dashboard");
  assert.ok(!dashHtml.includes('class="struct-group"'), "legacy structure panel removed from #view-dashboard");
  assert.ok(!dashHtml.includes('class="cycle-list"'), "legacy journal text list removed from #view-dashboard");

  // Economy tab remains fully rendered
  const ecoHtml = byId.get("view-economy").innerHTML;
  assert.ok(ecoHtml.includes("25\u00a0000") || ecoHtml.includes("25,000") || ecoHtml.includes("25000"), "renderEconomyTab still renders token totals");
  assert.ok(ecoHtml.includes("claude"), "renderEconomyTab renders engine breakdown");
});

test("dashboard SVGs have valid viewBox and zero external CDN references", () => {
  const { sandbox, byId } = createDashboardSandbox();
  sandbox.render(makeSampleData());
  const dashHtml = byId.get("dashTop").innerHTML;

  const svgs = [...dashHtml.matchAll(/<svg\b([^>]*)>/gi)];
  assert.ok(svgs.length >= 4, "renders KPI ring, pipeline arrows, cycle bars SVG, and engine donut SVG");
  for (const m of svgs) {
    assert.ok(/\bviewBox="0 0 \d+ \d+"/.test(m[1]), `SVG must have viewBox: ${m[0]}`);
  }
  assert.ok(dashHtml.includes("rhythm-bars-svg"), "rhythm bar chart SVG rendered");
  assert.ok(dashHtml.includes("eco-donut-svg"), "engine donut SVG rendered");
  assert.ok(dashHtml.includes('data-cycle="22"'), "cycle 22 bar rendered");
  assert.ok(dashHtml.includes('data-returns="2"'), "return indicator rendered for cycle with returnsCount > 0");
  assert.ok(dashHtml.indexOf('data-cycle="20"') < dashHtml.indexOf('data-cycle="22"'), "cycles ordered chronologically left-to-right");
  assert.ok(!/https?:\/\//i.test(dashHtml), "zero remote http(s) URLs in dashboard HTML");
});

test("dashboard renders empty state safely with cards: [] and missing optional sections", () => {
  const { sandbox, byId } = createDashboardSandbox();
  assert.doesNotThrow(() => {
    sandbox.render({
      workspace: "d:/Project/empty",
      hasBoard: true,
      needsMessage: false,
      locales: { en, ru },
      cards: []
    });
  });
  const dashHtml = byId.get("dashTop").innerHTML;
  assert.ok(dashHtml.includes("dash-l1-tiles"), "Layer 1 rendered on empty state");
  assert.ok(dashHtml.includes(en["dash.action.noBlockers"]), "Action Center shows no blockers");
  assert.ok(dashHtml.includes(en["dash.epics.empty"]), "Layer 3 shows empty epics fallback");
  assert.ok(dashHtml.includes(en["dash.rhythm.noCycles"]), "Layer 4 shows empty journal fallback");
  assert.ok(dashHtml.includes(en["dash.rhythm.noSpend"]), "Layer 4 shows empty spend fallback");
  assert.ok(!dashHtml.includes("NaN") && !dashHtml.includes("undefined"), "no NaN or undefined in empty state");
});

test("dashboard click transitions: [data-dash-epic], [data-dash-node], and [data-dash-tab=economy]", () => {
  const { sandbox, byId } = createDashboardSandbox();
  const data = makeSampleData();
  sandbox.render(data);

  const dashView = byId.get("view-dashboard");
  const epicTarget = "3. \u041f\u0440\u043e\u0442\u043e\u043a\u043e\u043b \u043f\u0440\u043e\u0435\u043a\u0442\u0430";
  const makeTarget = (attrs) => ({
    dataset: attrs,
    closest(sel) {
      if (sel === "[data-dash-human]" && attrs.dashHuman) return this;
      if (sel === "[data-dash-node]" && attrs.dashNode) return this;
      if (sel === "[data-dash-epic]" && attrs.dashEpic) return this;
      if (sel === "[data-dash-tab]" && attrs.dashTab) return this;
      if (sel === "[data-epic]" && attrs.epic) return this;
      if (sel === "[data-code]" && attrs.code) return this;
      return null;
    }
  });

  // 1) [data-dash-epic] -> Kanban filtered by epic
  dashView.dispatch("click", { target: makeTarget({ dashEpic: epicTarget }) });
  assert.equal(vm.runInContext("K.epic", sandbox), epicTarget, "K.epic updated on click");
  assert.equal(byId.get("kEpic").value, epicTarget, "#kEpic.value synced after renderBoard");
  assert.equal(byId.get("view-kanban").classList.contains("active"), true, "switched to Kanban tab");

  // 2) [data-dash-node] -> Kanban filtered by assignee
  dashView.dispatch("click", { target: makeTarget({ dashNode: "Run" }) });
  assert.equal(vm.runInContext("K.assignee", sandbox), "Run", "K.assignee updated on click");
  assert.equal(byId.get("kAssignee").value, "Run", "#kAssignee.value synced after renderBoard");
  assert.equal(byId.get("view-kanban").classList.contains("active"), true, "switched to Kanban tab");

  // 3) [data-dash-tab="economy"] -> Economy tab
  dashView.dispatch("click", { target: makeTarget({ dashTab: "economy" }) });
  assert.equal(byId.get("view-economy").classList.contains("active"), true, "switched to Economy tab");
});


test("returns: loose return forms count toward eco.returnsByNode (was always zero)", () => {
  const dir = makeTempWorkspace();
  try {
    const mk = (num, history) => [
      "---",
      'id: "card-' + String(num).padStart(3, "0") + '-t"',
      'status: "in-progress"',
      'priority: "medium"',
      'assignee: "Run"',
      'epic: "1. Core"',
      'labels: ["goal-core", "route-7"]',
      "---",
      "# card-" + String(num).padStart(3, "0") + " \u00b7 T" + num,
      "",
      "## Task",
      num + " \u00b7 work | Deliver | check: x | 3 | Next",
      "",
      "## Kit",
      "- Role: `run-core`",
      "",
      "## History",
      ...history,
      "",
      "## Result",
      ""
    ].join("\n");
    writeCard(dir, `${["card","001"].join("-")}-a.md`, mk(1, ["- `Intent`, " + ["2026","01","01"].join("-") + ": task check \u2014 criterion not passed, return to Kit"]));
    writeCard(dir, `${["card","002"].join("-")}-b.md`, mk(2, ["- `Kit`, " + ["2026","01","02"].join("-") + ": \u0432\u043e\u0437\u0432\u0440\u0430\u0442 \u0432 Kit \u2014 missing form field"]));
    writeCard(dir, `${["card","003"].join("-")}-c.md`, mk(3, ["- `Run`, " + ["2026","01","03"].join("-") + ": exec \u2014 returned to Spec for re-slicing"]));
    writeCard(dir, `${["card","004"].join("-")}-d.md`, mk(4, ["- `Run`, " + ["2026","01","04"].join("-") + ": exec \u2014 notes mention a return in a comment"]));

    const { stats } = loadBoard(dir);
    assert.ok(stats.eco.returns >= 3, "eco.returns counts loose forms, got " + stats.eco.returns);
    assert.ok((stats.eco.returnsByNode.Intent || 0) >= 1, "Intent-attributed return present");
    assert.ok((stats.eco.returnsByNode.Kit || 0) >= 1, "Kit-attributed return present");
    assert.ok((stats.eco.returnsByNode.Run || 0) >= 1, "Run-attributed return present");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("roleUsageOf separates catalog addresses from prose roles", () => {
  const dir = makeTempWorkspace();
  try {
    const mk = (num, role) => [
      "---",
      'id: "card-' + String(num).padStart(3, "0") + '-t"',
      'status: "backlog"',
      'priority: "medium"',
      'assignee: "Intent"',
      'epic: "1. Core"',
      'labels: ["goal-core", "route-4"]',
      "---",
      "# card-" + String(num).padStart(3, "0") + " \u00b7 T" + num,
      "",
      "## Task",
      num + " \u00b7 work | Deliver | check: x | 3 | Next",
      "",
      "## Kit",
      "- Role: " + role,
      "",
      "## History",
      "- `Intent`, " + ["2026","01","01"].join("-") + ": stage card",
      ""
    ].join("\n");
    writeCard(dir, `${["card","001"].join("-")}-a.md`, mk(1, "`run-core`"));
    writeCard(dir, `${["card","002"].join("-")}-b.md`, mk(2, "`run-core`"));
    writeCard(dir, `${["card","003"].join("-")}-c.md`, mk(3, "\u0432\u043d\u0435\u0448\u043d\u0438\u0439 \u0438\u0441\u043f\u043e\u043b\u043d\u0438\u0442\u0435\u043b\u044c"));
    const u = roleUsageOf(dir);
    assert.equal(u.byRole["run-core"], 2);
    assert.equal(Object.keys(u.prose).length, 1, "one prose bucket");
    assert.equal(u.cardsWithKit, 3);
    assert.equal(u.distinct, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("loadJournal parses cardsCount, returnsCount, and outcome while preserving existing fields", () => {
  const ws = fs.mkdtempSync(path.join(testTmpBase(), "forma-journal-test-"));
  try {
    const opsDir = path.join(ws, "project", "ops");
    fs.mkdirSync(opsDir, { recursive: true });
    const journalMd = [
      "# JOURNAL",
      "",
      `## \u041a\u0440\u0443\u0433 22 \u00b7 ${["2026","12","13"].join("-")} \u00b7 \u044d\u043f\u0438\u043a 3 \u00ab\u041f\u0440\u043e\u0442\u043e\u043a\u043e\u043b \u043f\u0440\u043e\u0435\u043a\u0442\u0430\u00bb`,
      "",
      "**\u0426\u0435\u043b\u044c \u043a\u0440\u0443\u0433\u0430:** \u043f\u0430\u0440\u0438\u0442\u0435\u0442 \u0438 \u0434\u0430\u0448\u0431\u043e\u0440\u0434",
      "",
      "**\u0418\u0442\u043e\u0433:** \u0434\u043e\u0441\u0442\u0438\u0433\u043d\u0443\u0442\u0430. \u0412\u0435\u0440\u0434\u0438\u043a\u0442 Core: reached.",
      "",
      "**\u041f\u043e\u043a\u0430\u0437\u0430\u0442\u0435\u043b\u0438**",
      "| \u041f\u043e\u043a\u0430\u0437\u0430\u0442\u0435\u043b\u044c | \u0417\u043d\u0430\u0447\u0435\u043d\u0438\u0435 | \u041f\u0440\u0435\u0434\u044b\u0434\u0443\u0449\u0438\u0439 \u043a\u0440\u0443\u0433 |",
      "|---|---|---|",
      "| \u0417\u0430\u0434\u0430\u0447 \u0432 \u043a\u0440\u0443\u0433\u0435 | 24 | 10 |",
      "| \u0412\u043e\u0437\u0432\u0440\u0430\u0442\u043e\u0432 \u043d\u0430 \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0435 \u0444\u043e\u0440\u043c\u044b | 0 | 0 |",
      "",
      `## \u041a\u0440\u0443\u0433 21 \u00b7 ${["2026","12","08"].join("-")} \u00b7 \u044d\u043f\u0438\u043a 7 \u00ab\u041a\u0430\u043d\u0430\u043b\u044b\u00bb`,
      "",
      "**\u0418\u0442\u043e\u0433:** \u0447\u0430\u0441\u0442\u0438\u0447\u043d\u043e \u0434\u043e\u0441\u0442\u0438\u0433\u043d\u0443\u0442\u0430.",
      "| \u0417\u0430\u0434\u0430\u0447 \u0432 \u043a\u0440\u0443\u0433\u0435 | 10 | 5 |",
      "| \u0412\u043e\u0437\u0432\u0440\u0430\u0442\u043e\u0432 \u043d\u0430 \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0435 \u0444\u043e\u0440\u043c\u044b | 3 | 0 |",
      "",
      `## \u041a\u0440\u0443\u0433 20 \u00b7 ${["2026","12","01"].join("-")} \u00b7 \u044d\u043f\u0438\u043a 6 \u00ab\u0420\u0430\u0437\u0431\u043e\u0440\u00bb`,
      "",
      "**\u0418\u0442\u043e\u0433:** \u043d\u0435 \u0434\u043e\u0441\u0442\u0438\u0433\u043d\u0443\u0442\u0430.",
      "| \u0417\u0430\u0434\u0430\u0447 \u0432 \u043a\u0440\u0443\u0433\u0435 | 5 | - |",
      "| \u0412\u043e\u0437\u0432\u0440\u0430\u0442\u043e\u0432 \u043d\u0430 \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0435 \u0444\u043e\u0440\u043c\u044b | \u043d\u0435 \u043f\u043e\u0434\u0441\u0447\u0438\u0442\u0430\u043d | - |"
    ].join("\n");
    fs.writeFileSync(path.join(opsDir, "JOURNAL.md"), journalMd, "utf8");

    const j = loadJournal(ws);
    assert.equal(j.total, 3);
    assert.equal(j.cycles.length, 3);
    const [c22, c21, c20] = j.cycles;
    assert.equal(c22.n, 22);
    assert.equal(c22.date, `${["2026","12","13"].join("-")}`);
    assert.equal(c22.epic, 3);
    assert.equal(c22.cardsCount, 24);
    assert.equal(c22.returnsCount, 0);
    assert.equal(c22.outcome, "reached");
    assert.ok(c22.goal.length > 0 && c22.result.length > 0);

    assert.equal(c21.n, 21);
    assert.equal(c21.cardsCount, 10);
    assert.equal(c21.returnsCount, 3);
    assert.equal(c21.outcome, "partial");

    assert.equal(c20.n, 20);
    assert.equal(c20.cardsCount, 5);
    assert.equal(c20.returnsCount, null);
    assert.equal(c20.outcome, "not_reached");
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});

test("strict ASCII across JS/MJS sources and tests, plus en/ru locale parity", () => {
  const dirs = [
    [UI_DIR, ".js"],
    [SERVER_DIR, ".mjs"],
    [HERE, ".mjs"]
  ];
  for (const [dir, ext] of dirs) {
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(ext))) {
      const content = fs.readFileSync(path.join(dir, f), "utf8");
      assert.ok(!/[\u0400-\u04FF]/.test(content), `Cyrillic forbidden in ${dir}/${f} (use \\uXXXX escapes)`);
    }
  }
  assert.deepEqual(Object.keys(en).sort(), Object.keys(ru).sort(), "en.json and ru.json must have identical keys");
  assert.ok(!/[\u0400-\u04FF]/.test(JSON.stringify(en)), "en.json must not contain Cyrillic");
  for (const k of Object.keys(en)) {
    assert.notEqual(String(en[k]).trim(), "", `en.json empty key: ${k}`);
    assert.notEqual(String(ru[k]).trim(), "", `ru.json empty key: ${k}`);
  }
});
