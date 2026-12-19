import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_DIR = path.resolve(HERE, "..");
const UI_DIR = path.join(PLUGIN_DIR, "src", "ui");
const UI_SCRIPTS = ["core.js", "transport-extapps.js", "views-board.js", "views-texts.js", "views-forma.js", "../../production-view.js", "views-extra.js", "init.js"];

const en = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, "locales", "en.json"), "utf8"));
const ru = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, "locales", "ru.json"), "utf8"));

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
  let focused = false;
  let selStart = 0;
  let selEnd = 0;
  let modalBodyEl = null;
  let searchEl = null;

  const el = {
    tagName: tag.toUpperCase(),
    id,
    dataset: {},
    style: { display: "", setProperty() {} },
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
      if (id === "view-goals") {
        modalBodyEl = html.includes('class="gl-modal-body"') ? makeFakeElement("div") : null;
        if (html.includes("data-goal-search")) {
          searchEl = makeFakeElement("input");
          searchEl.dataset.goalSearch = "";
          searchEl.className = "gl-search";
          const mVal = html.match(/data-goal-search[^>]*value="([^"]*)"/);
          if (mVal) searchEl.value = mVal[1];
        } else {
          searchEl = null;
        }
      }
    },
    get textContent() { return text; },
    set textContent(v) { text = String(v ?? ""); },
    get value() { return value; },
    set value(v) {
      const s = String(v ?? "");
      if (el.tagName === "SELECT") value = options.includes(s) ? s : "";
      else value = s;
    },
    get options() { return options.map((v) => ({ value: v })); },
    get selectionStart() { return selStart; },
    set selectionStart(n) { selStart = n; },
    get selectionEnd() { return selEnd; },
    set selectionEnd(n) { selEnd = n; },
    get _focused() { return focused; },
    focus() {
      focused = true;
      if (el._doc) el._doc.activeElement = el;
    },
    setSelectionRange(a, b) { selStart = a; selEnd = b; },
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
      if (sel === ".gl-modal-body") return modalBodyEl;
      if (sel === "[data-goal-search]" || sel === ".gl-search") {
        if (searchEl) searchEl._doc = el._doc;
        return searchEl;
      }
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

function createGoalsSandbox() {
  const byId = new Map();
  const posted = [];
  const docListeners = {};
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
  const document = {
    documentElement: { lang: "en" },
    activeElement: null,
    getElementById(id) {
      if (id === "dashActionCenter") return makeFakeElement("section", "dashActionCenter");
      return byId.get(id) || null;
    },
    createElement(tag) {
      const el = makeFakeElement(tag);
      el._doc = document;
      return el;
    },
    querySelector() { return null; },
    querySelectorAll(sel) {
      if (sel === ".tab") return byId.get("tabs").children;
      if (sel === "[data-lang-select]") return [byId.get("langSelect")];
      return [];
    },
    addEventListener(type, fn) {
      if (!docListeners[type]) docListeners[type] = [];
      docListeners[type].push(fn);
    },
    dispatch(type, eventObj = {}) {
      for (const fn of (docListeners[type] || [])) fn(eventObj);
    }
  };
  for (const [id, tag] of ids) {
    const el = makeFakeElement(tag, id);
    el._doc = document;
    byId.set(id, el);
  }
  const window = {
    parent: { postMessage(msg) { posted.push(msg); } },
    devicePixelRatio: 1,
    addEventListener() {}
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
  return { sandbox, byId, posted, document };
}

function makeTarget(attrs, extra = {}) {
  return {
    dataset: attrs,
    value: extra.value || "",
    classList: { contains: (c) => (extra.classes || []).includes(c) },
    closest(sel) {
      if (sel === "[data-goal]" && attrs.goal !== undefined) return this;
      if (sel === "[data-goal-modal-close]" && attrs.goalModalClose !== undefined) return this;
      if (sel === "[data-goal-mtab]" && attrs.goalMtab !== undefined) return this;
      if (sel === "[data-code]" && attrs.code !== undefined) return this;
      if (sel === "[data-goal-expand]" && attrs.goalExpand !== undefined) return this;
      if (sel === "[data-goal-open]" && attrs.goalOpen !== undefined) return this;
      if (sel === "[data-goal-filter]" && attrs.goalFilter !== undefined) return this;
      if (sel === "[data-tpl-goal]" && attrs.tplGoal !== undefined) return this;
      return null;
    }
  };
}

const KINDS = [
  "analytics", "structure", "protocol", "resources", "balance",
  "discussion", "channels", "competencies", "results", "template"
];

function makeSampleGoalsData(workspace = "d:/Project/goals-demo") {
  const subsChannels = [
    { code: "goal-01-doc-site", label: "goal-01", parent: "goal-channels", kind: "channels", title: "Documentation Site", status: "open", image: "Astro Starlight portal", draft: false, hasFile: true, cyclesCount: 1, cards: 2, done: 1, active: 1, pct: 50, attempts: 3, tokens: 1200, cache: 200 },
    { code: "goal-02-cli", label: "goal-02", parent: "goal-channels", kind: "channels", title: "CLI Channel", status: "reached", image: "NPX installer CLI", draft: false, hasFile: true, cyclesCount: 2, cards: 1, done: 1, active: 0, pct: 100, attempts: 1, tokens: 800, cache: 100 },
    { code: "goal-03-blog", label: "goal-03", parent: "goal-channels", kind: "channels", title: "Dev Blog", status: "open", image: "Release journal posts", draft: false, hasFile: true, cyclesCount: 0, cards: 1, done: 0, active: 1, pct: 0, attempts: 1, tokens: 500, cache: 0 },
    { code: "goal-04-landing", label: "goal-04", parent: "goal-channels", kind: "channels", title: "Product Landing", status: "open", image: "Hero + CTA conversion page", draft: false, hasFile: true, cyclesCount: 1, cards: 1, done: 0, active: 1, pct: 0, attempts: 2, tokens: 900, cache: 0 },
    { code: "goal-05-video", label: "goal-05", parent: "goal-channels", kind: "channels", title: "Demo Reel", status: "not started", image: "60s walkthrough", draft: true, hasFile: false, cyclesCount: 0, cards: 0, done: 0, active: 0, pct: 0, attempts: 0, tokens: 0, cache: 0 }
  ];

  const main = KINDS.map((kind, idx) => {
    const code = `goal-${kind}`;
    const isChannels = kind === "channels";
    const isProtocol = kind === "protocol";
    const isTemplate = kind === "template";
    const status = isProtocol ? "reached" : (isTemplate ? "not started" : "open");
    const subgoals = isChannels ? subsChannels : [];
    const own = {
      cards: isProtocol ? 2 : (isChannels ? 1 : 0),
      done: isProtocol ? 2 : 0,
      active: isChannels ? 1 : 0,
      pct: isProtocol ? 100 : 0,
      attempts: isProtocol ? 2 : (isChannels ? 1 : 0),
      tokens: isProtocol ? 2400 : (isChannels ? 600 : 0),
      cache: 0,
      cycles: isProtocol ? 2 : (isChannels ? 1 : 0)
    };
    const total = isChannels
      ? { cards: 6, done: 2, active: 4, pct: 33, attempts: 8, tokens: 4000, cache: 300, cycles: 5 }
      : { ...own };
    return {
      num: idx + 1,
      code,
      kind,
      label: code,
      epicName: `${idx + 1}. Epic ${kind}`,
      purpose: `Purpose of ${kind}`,
      title: `Main Goal ${kind}`,
      status,
      image: `Image for ${kind} global contour`,
      draft: false,
      hasFile: !isTemplate,
      cyclesCount: own.cycles,
      own,
      total,
      subgoals
    };
  });

  const orphanSubs = [
    { code: "goal-99-orphan", label: "goal-99", parent: "goal-missing", kind: "", title: "Orphan Subgoal", status: "postponed", image: "Unlinked work", draft: false, hasFile: true, cyclesCount: 0, cards: 1, done: 0, active: 1, pct: 0, attempts: 1, tokens: 300, cache: 0 }
  ];

  const cards = [
    { code: `${["card","101"].join("-")}`, num: 101, title: "Docs site navigation", status: "in-progress", assignee: "Run", goal: "goal-01", labels: ["goal-01", "route-7"], attempts: 2, spend: { tokens: 1200 } },
    { code: `${["card","102"].join("-")}`, num: 102, title: "Channel router setup", status: "done", assignee: null, goal: "goal-channels", labels: ["goal-channels", "route-6"], attempts: 1, spend: { tokens: 600 } },
    { code: `${["card","103"].join("-")}`, num: 103, title: "Protocol gate update", status: "done", assignee: null, goal: "goal-protocol", labels: ["goal-protocol", "route-6"], attempts: 1, spend: { tokens: 1400 } }
  ];

  return {
    workspace,
    hasBoard: true,
    needsMessage: false,
    locales: { en, ru },
    localeList: ["en", "ru"],
    defaultLocale: "en",
    cards,
    stats: {
      total: cards.length,
      done: 2,
      active: 1,
      progressPct: 67,
      byStatus: { "in-progress": 1, done: 2 },
      byPriority: { high: 0, medium: 3, low: 0 },
      epics: [],
      goals: main.map((m) => ({ code: m.code, label: m.label, title: m.title, cards: m.total.cards, done: m.total.done, attempts: m.total.attempts, tokens: m.total.tokens, pct: m.total.pct })),
      eco: {}
    },
    project: {
      file: "project/config/PROJECT.md",
      goals: main.map((m) => ({ code: m.code, label: m.label, title: m.title, cards: m.total.cards, done: m.total.done, attempts: m.total.attempts, tokens: m.total.tokens, pct: m.total.pct })),
      epics: [],
      template: { name: "Demo", source: "repo", status: "forming", route: "project/config/ROUTE.md" }
    },
    goalsTree: {
      whole: "Build the unified VibeForma product and documentation ecosystem.",
      totalMain: 10,
      totalSub: 6,
      main,
      orphanSubs,
      deps: [{ goal: "goal-01", waits: "goal-structure", detail: "Documentation hierarchy ready" }]
    }
  };
}

test("renderGoals renders 1-line header, 2x5 grid of 10 goals, filters, search, accordion >3 subgoals, and orphanSubs", () => {
  const { sandbox, byId } = createGoalsSandbox();
  sandbox.setTab("goals");
  sandbox.render(makeSampleGoalsData("d:/Project/gl-one"));

  const el = byId.get("view-goals");
  const html = el.innerHTML;

  // Header: whole, 10 main / 6 subgoals, filters, search
  assert.ok(html.includes("Build the unified VibeForma product"), "renders goalsTree.whole");
  assert.ok(html.includes("10 main \u00b7 6 subgoals"), "renders 10 main / N subgoals counter");
  for (const fk of ["all", "open", "reached", "with_subs"]) {
    assert.ok(html.includes(`data-goal-filter="${fk}"`), `renders filter ${fk}`);
  }
  assert.ok(html.includes("data-goal-search"), "renders search input");

  // 2x5 grid: all 10 numbered 01..10
  const cardMatches = [...html.matchAll(/data-goal-card="([^"]+)"/g)];
  assert.equal(cardMatches.length, 10, "renders all 10 global goals");
  assert.ok(html.includes('<span class="gl-num">01</span>'), "renders 01 index");
  assert.ok(html.includes('<span class="gl-num">10</span>'), "renders 10 index");
  assert.ok(html.includes(en["goals.noSubgoals"]), "renders quiet empty subgoals line for goals with 0 subs");
  assert.ok(html.includes("Orphan Subgoal"), "renders orphanSubs panel");
  assert.ok(!/https?:\/\//i.test(html), "zero external CDN URLs");

  // >3 subgoals accordion: initially shows 3 and "+ 2 more subgoals", hides 4th/5th
  assert.ok(html.includes("Documentation Site"), "subgoal 1 visible");
  assert.ok(html.includes("CLI Channel"), "subgoal 2 visible");
  assert.ok(html.includes("Dev Blog"), "subgoal 3 visible");
  assert.ok(!html.includes("Product Landing"), "subgoal 4 collapsed before expand");
  assert.ok(html.includes("+ 2 more subgoals"), "shows + 2 more subgoals accordion button");

  // Click expand -> shows all 5 subgoals
  el.dispatch("click", { target: makeTarget({ goalExpand: "goal-channels" }) });
  assert.ok(el.innerHTML.includes("Product Landing"), "subgoal 4 visible after expand");
  assert.ok(el.innerHTML.includes("Demo Reel"), "subgoal 5 visible after expand");
  assert.ok(el.innerHTML.includes(en["goals.hideSubgoals"]), "shows collapse button when expanded");

  // Click again -> collapses back
  el.dispatch("click", { target: makeTarget({ goalExpand: "goal-channels" }) });
  assert.ok(!el.innerHTML.includes("Product Landing"), "subgoal 4 collapsed again");

  // Filter: reached -> only protocol
  el.dispatch("click", { target: makeTarget({ goalFilter: "reached" }) });
  assert.ok(el.innerHTML.includes("Main Goal protocol"), "reached filter keeps reached goal");
  assert.ok(!el.innerHTML.includes("Main Goal channels"), "reached filter hides open goal");

  // Filter: with_subs -> only channels
  el.dispatch("click", { target: makeTarget({ goalFilter: "with_subs" }) });
  assert.ok(el.innerHTML.includes("Main Goal channels"), "with_subs keeps channels");
  assert.ok(!el.innerHTML.includes("Main Goal analytics"), "with_subs hides goal without subgoals");

  // Filter: all + search by subgoal text
  el.dispatch("click", { target: makeTarget({ goalFilter: "all" }) });
  el.dispatch("input", { target: makeTarget({ goalSearch: "" }, { value: "Starlight", classes: ["gl-search"] }) });
  assert.ok(el.innerHTML.includes("Main Goal channels"), "search matches parent via subgoal image");
  assert.ok(!el.innerHTML.includes("Main Goal protocol"), "search hides non-matching goals");
});

test("goal modal loads on-demand via read_text(kind=goals, page), switches 4 tabs, opens card modal, and closes on close/backdrop/Escape", () => {
  const { sandbox, byId, posted, document } = createGoalsSandbox();
  sandbox.setTab("goals");
  sandbox.render(makeSampleGoalsData("d:/Project/gl-modal"));

  const el = byId.get("view-goals");
  el.dispatch("click", { target: makeTarget({ goalOpen: "goal-channels" }) });
  assert.equal(vm.runInContext("goalsState.modalGoal", sandbox), "goal-channels");
  assert.ok(el.innerHTML.includes('id="goalModal"'), "renders #goalModal");
  assert.ok(el.innerHTML.includes(en["goals.modal.loading"]), "shows loading state while waiting for goal_page");

  const reqs = posted.filter((m) => m.params?.name === "read_text" && m.params?.arguments?.kind === "goals" && m.params?.arguments?.page === "goal-channels");
  assert.equal(reqs.length, 1, "requests goal page on-demand");

  // Deliver goal_page structuredContent
  sandbox.handlePayload({
    kind: "goal_page",
    code: "goal-channels",
    label: "goal-channels",
    goalKind: "channels",
    name: "project/goals/goal-channels/GOAL.md",
    title: "Main Goal channels",
    status: "open",
    image: "Channels image from GOAL.md",
    segment: "All delivery channels of VibeForma.",
    arrivalCriteria: [
      { done: true, text: "Site live" },
      { done: false, text: "CLI published" }
    ],
    outOfScope: ["Paid ads"],
    fog: ["Social schedule"],
    cycles: [
      { num: 1, taken: `Initial setup (${["card","102"].join("-")})`, state: `reached ${["2026","12","01"].join("-")}: Detailed multi-line verdict text here.`, outcome: "reached", date: ["2026","12","01"].join("-") }
    ],
    content: "# Main Goal channels\n\n## Arrival criterion\n- [x] Site live\n"
  });

  // Tab 1: passport
  const passHtml = el.innerHTML;
  assert.ok(passHtml.includes("Channels image from GOAL.md"), "passport shows image");
  assert.ok(passHtml.includes("Site live") && passHtml.includes("CLI published"), "passport shows arrivalCriteria checklist");
  assert.ok(passHtml.includes("Paid ads"), "passport shows outOfScope");
  assert.ok(passHtml.includes("Social schedule"), "passport shows fog");
  assert.ok(passHtml.includes("goal-structure"), "passport shows cross-branch dependency");
  assert.ok(passHtml.includes('data-goal-open="goal-01-doc-site"'), "passport shows clickable subgoals");

  // Tab 2: tasks -> includes linked cards, clicking opens #modalOverlay
  el.dispatch("click", { target: makeTarget({ goalMtab: "tasks" }) });
  assert.ok(el.innerHTML.includes(["card","101"].join("-")) && el.innerHTML.includes(["card","102"].join("-")), "tasks tab lists linked cards");
  el.dispatch("click", { target: makeTarget({ code: ["card","101"].join("-") }) });
  assert.equal(byId.get("modalOverlay").hidden, false, "clicking task row calls openCard -> shows #modalOverlay");
  assert.equal(vm.runInContext("openCode", sandbox), ["card","101"].join("-"));

  // First Escape closes card modal (#modalOverlay), keeps #goalModal open
  document.dispatch("keydown", { key: "Escape" });
  assert.equal(byId.get("modalOverlay").hidden, true, "first Escape closes card modal");
  assert.equal(vm.runInContext("goalsState.modalGoal", sandbox), "goal-channels", "goalModal stays open after closing card modal");

  // Tab 3: cycles -> collapsible <details>
  el.dispatch("click", { target: makeTarget({ goalMtab: "cycles" }) });
  assert.ok(el.innerHTML.includes("<details class=\"gl-cycle-details\">"), "cycles tab uses collapsible details");
  assert.ok(el.innerHTML.includes("Detailed multi-line verdict text here."), "cycles tab includes verdict inside details");

  // Tab 4: raw -> mdToHtml
  el.dispatch("click", { target: makeTarget({ goalMtab: "raw" }) });
  assert.ok(el.innerHTML.includes("<h1>Main Goal channels</h1>"), "raw tab renders Markdown via mdToHtml");

  // Close by Escape -> closes #goalModal
  document.dispatch("keydown", { key: "Escape" });
  assert.equal(vm.runInContext("goalsState.modalGoal", sandbox), null);
  assert.ok(!el.innerHTML.includes('id="goalModal"'), "Escape closes goalModal");

  // Re-open -> uses cache without extra read_text call
  el.dispatch("click", { target: makeTarget({ goalOpen: "goal-channels" }) });
  const reqsAfter = posted.filter((m) => m.params?.name === "read_text" && m.params?.arguments?.kind === "goals" && m.params?.arguments?.page === "goal-channels");
  assert.equal(reqsAfter.length, 1, "re-opening cached goal does not re-fetch");

  // Close by backdrop click and close button
  el.dispatch("click", { target: makeTarget({ goalModalBackdrop: "" }) });
  assert.equal(vm.runInContext("goalsState.modalGoal", sandbox), null, "backdrop click closes modal");

  // Also test [data-tpl-goal] transition from view-template + close button
  byId.get("view-template").dispatch("click", { target: makeTarget({ tplGoal: "goal-protocol" }) });
  assert.equal(vm.runInContext("activeTab", sandbox), "goals");
  assert.equal(vm.runInContext("goalsState.modalGoal", sandbox), "goal-protocol");
  el.dispatch("click", { target: makeTarget({ goalModalClose: "" }) });
  assert.equal(vm.runInContext("goalsState.modalGoal", sandbox), null, "close button closes modal");
});

test("goalsState, scroll, and search focus survive poll_sync and reset on wsChanged and resetCacheBtn", () => {
  const { sandbox, byId } = createGoalsSandbox();
  sandbox.setTab("goals");
  sandbox.render(makeSampleGoalsData("d:/Project/gl-ws1"));

  const el = byId.get("view-goals");
  el.dispatch("click", { target: makeTarget({ goalFilter: "open" }) });
  el.dispatch("click", { target: makeTarget({ goalExpand: "goal-channels" }) });
  el.dispatch("input", { target: makeTarget({ goalSearch: "" }, { value: "chan", classes: ["gl-search"] }) });

  const searchInp = el.querySelector("[data-goal-search]");
  searchInp.focus();
  searchInp.setSelectionRange(1, 4);
  el.scrollTop = 180;

  // poll_sync on same workspace preserves state, scrollTop, search focus & selection
  sandbox.render(makeSampleGoalsData("d:/Project/gl-ws1"));
  assert.equal(vm.runInContext("goalsState.filter", sandbox), "open");
  assert.equal(vm.runInContext("goalsState.q", sandbox), "chan");
  assert.equal(vm.runInContext("goalsState.expanded['goal-channels']", sandbox), true);
  assert.equal(el.scrollTop, 180);
  const newSearchInp = el.querySelector("[data-goal-search]");
  assert.equal(newSearchInp._focused, true, "search input re-focused after poll_sync");
  assert.equal(newSearchInp.selectionStart, 1);
  assert.equal(newSearchInp.selectionEnd, 4);

  // Open modal and cache page, then trigger wsChanged
  el.dispatch("click", { target: makeTarget({ goalOpen: "goal-channels" }) });
  sandbox.handlePayload({ kind: "goal_page", code: "goal-channels", label: "goal-channels", content: "# Channels" });
  assert.equal(vm.runInContext("textCache.goalPages.size", sandbox), 1);

  sandbox.render(makeSampleGoalsData("d:/Project/gl-ws2"));
  assert.deepEqual(
    JSON.parse(vm.runInContext("JSON.stringify(goalsState)", sandbox)),
    { filter: "all", q: "", expanded: {}, modalGoal: null, modalTab: "passport" }
  );
  assert.equal(vm.runInContext("textCache.goalPages.size", sandbox), 0);

  // resetCacheBtn also resets goalsState and goalPages cache
  el.dispatch("click", { target: makeTarget({ goalFilter: "reached" }) });
  el.dispatch("click", { target: makeTarget({ goalOpen: "goal-protocol" }) });
  byId.get("resetCacheBtn").dispatch("click");
  assert.deepEqual(
    JSON.parse(vm.runInContext("JSON.stringify(goalsState)", sandbox)),
    { filter: "all", q: "", expanded: {}, modalGoal: null, modalTab: "passport" }
  );
});

test("graceful fallback works for legacy payload without goalsTree and empty workspace", () => {
  const { sandbox, byId, posted } = createGoalsSandbox();
  sandbox.setTab("goals");

  assert.doesNotThrow(() => {
    sandbox.render({ workspace: "", cards: [], needsMessage: true, locales: { en, ru } });
  });
  const el = byId.get("view-goals");
  assert.ok(el.innerHTML.includes(en["goals.waiting"]), "empty workspace renders waiting state");

  sandbox.render({
    workspace: "d:/Project/gl-legacy",
    hasBoard: true,
    needsMessage: false,
    locales: { en, ru },
    cards: [],
    project: {
      goals: [
        { code: "goal-analytics", label: "goal-analytics", title: "Legacy Analytics", cards: 2, done: 1, pct: 50, attempts: 2, tokens: 500, image: "Legacy image" }
      ]
    }
  });
  assert.ok(el.innerHTML.includes(en["goals.legacyWarn"]), "legacy warning banner shown");
  assert.ok(el.innerHTML.includes("Legacy Analytics"), "renders flat legacy goal card");
  assert.ok(posted.some((m) => m.params?.name === "read_text" && m.params?.arguments?.kind === "goals" && !m.params?.arguments?.page), "requests legacy goals bundle");

  sandbox.handlePayload({
    kind: "goals",
    files: [{ code: "goal-analytics", name: "project/goals/goal-analytics/GOAL.md", content: "# Legacy Goal Body\nDetails." }]
  });
  assert.ok(el.innerHTML.includes("Legacy Goal Body"), "renders legacy GOAL.md content");
});

test("goals UI sources are strict ASCII and en/ru locale keys stay in parity", () => {
  const checked = [
    path.join(UI_DIR, "core.js"),
    path.join(UI_DIR, "views-extra.js"),
    path.join(UI_DIR, "init.js"),
    path.join(HERE, "goals-view.test.mjs")
  ];
  for (const file of checked) {
    const content = fs.readFileSync(file, "utf8");
    assert.ok(!/[\u0400-\u04FF]/.test(content), `Cyrillic forbidden in ${file}`);
  }
  const testSrc = fs.readFileSync(path.join(HERE, "goals-view.test.mjs"), "utf8");
  assert.equal(/[^\x00-\x7F]/.test(testSrc), false, "Non-ASCII character found in tests/goals-view.test.mjs");
  assert.deepEqual(Object.keys(en).sort(), Object.keys(ru).sort(), "en.json and ru.json must have identical keys");
  assert.ok(!/[\u0400-\u04FF]/.test(JSON.stringify(en)), "en.json must not contain Cyrillic");
  for (const [k, v] of Object.entries(en)) assert.ok(String(v).trim().length > 0, `en.json empty value for ${k}`);
  for (const [k, v] of Object.entries(ru)) assert.ok(String(v).trim().length > 0, `ru.json empty value for ${k}`);
  assert.ok(typeof testTmpBase() === "string");
});
