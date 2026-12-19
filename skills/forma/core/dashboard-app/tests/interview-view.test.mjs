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
  let innerSide = null;
  let innerMain = null;
  let searchEl = null;
  const headingEls = [];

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
      if (id === "view-interview") {
        innerSide = (html.includes('class="iv-side"') || html.includes('class="iv-outline-side"'))
          ? makeFakeElement("aside")
          : null;
        innerMain = (html.includes('class="iv-main"') || html.includes('class="iv-reader-content"'))
          ? makeFakeElement("div")
          : null;
        if (html.includes("data-iv-search")) {
          searchEl = makeFakeElement("input");
          searchEl.dataset.ivSearch = "";
          searchEl.className = "iv-search";
          const mVal = html.match(/data-iv-search[^>]*value="([^"]*)"/);
          if (mVal) searchEl.value = mVal[1];
        } else {
          searchEl = null;
        }
        headingEls.length = 0;
        for (const m of html.matchAll(/<h([23])\s+id="([^"]+)"/gi)) {
          const hEl = makeFakeElement("h" + m[1], m[2]);
          hEl.scrolledCalls = [];
          hEl.scrollIntoView = (opts) => { hEl.scrolledCalls.push(opts); };
          headingEls.push(hEl);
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
      if (sel === ".iv-reader-layout") return html.includes('class="iv-reader-layout"') ? makeFakeElement("div") : null;
      if (sel === ".iv-side, .iv-outline-side") return innerSide;
      if (sel === ".iv-main, .iv-reader-content") return innerMain;
      if (sel === "[data-iv-search]" || sel === ".iv-search") {
        if (searchEl) searchEl._doc = el._doc;
        return searchEl;
      }
      return null;
    },
    querySelectorAll(sel) {
      if (sel === "h2[id], h3[id]") return headingEls;
      if (sel === ".tab") return [];
      if (sel === "[data-lang-select]") return [];
      if (sel === ".col[data-col]") return [];
      return [];
    },
    scrollIntoView() {}
  };
  return el;
}

function createInterviewSandbox() {
  const byId = new Map();
  const posted = [];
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
      if (byId.has(id)) return byId.get(id);
      const ivEl = byId.get("view-interview");
      if (ivEl) {
        const h = ivEl.querySelectorAll("h2[id], h3[id]").find((x) => x.id === id);
        if (h) return h;
      }
      return null;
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
    addEventListener() {}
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
      if (sel === "[data-iv-back]" && attrs.ivBack !== undefined) return this;
      if (sel === "[data-iv-cat]" && attrs.ivCat !== undefined) return this;
      if (sel === "[data-iv-status]" && attrs.ivStatus !== undefined) return this;
      if (sel === "[data-iv-page]" && attrs.ivPage !== undefined) return this;
      if (sel === "[data-iv-anchor]" && attrs.ivAnchor !== undefined) return this;
      return null;
    }
  };
}

function makeSampleCatalogData(workspace = "d:/Project/iv-demo", withCustom = true) {
  const categories = [
    { id: "brief", title: { ru: "\u0417\u0430\u043c\u044b\u0441\u0435\u043b \u0438 \u0431\u0440\u0438\u0444", en: "Brief & Idea" }, system: true, order: 1, count: 1, filled: true },
    { id: "core-interview", title: { ru: "\u041e\u0441\u043d\u043e\u0432\u043d\u043e\u0435 \u0438\u043d\u0442\u0435\u0440\u0432\u044c\u044e", en: "Core Interview" }, system: true, order: 2, count: 1, filled: true },
    { id: "vision", title: { ru: "\u041c\u0438\u0441\u0441\u0438\u044f \u0438 \u043a\u0430\u0440\u0442\u0438\u043d\u0430", en: "Vision & Picture" }, system: true, order: 3, count: 0, filled: false },
    { id: "product", title: { ru: "\u041f\u0440\u043e\u0434\u0443\u043a\u0442 \u0438 \u043f\u043e\u0437\u0438\u0446\u0438\u043e\u043d\u0438\u0440\u043e\u0432\u0430\u043d\u0438\u0435", en: "Product & Positioning" }, system: true, order: 4, count: 1, filled: true },
    { id: "references", title: { ru: "\u0420\u0435\u0444\u0435\u0440\u0435\u043d\u0441\u044b \u0438 \u0441\u0442\u0438\u043b\u044c", en: "References & Style" }, system: true, order: 5, count: 0, filled: false }
  ];
  const items = [
    {
      rel: "idea.md",
      name: "project/brief/idea.md",
      title: "Project Idea & Core Concept",
      category: "brief",
      date: `${["2026","12","10"].join("-")}`,
      status: "anchor",
      isAnchor: true,
      summary: "Initial concept and target audience alignment.",
      outline: [
        { level: 2, text: "\u041e\u0431\u043b\u0438\u043a \u043f\u0440\u043e\u0435\u043a\u0442\u0430", slug: "\u043e\u0431\u043b\u0438\u043a-\u043f\u0440\u043e\u0435\u043a\u0442\u0430" },
        { level: 3, text: "\u041f\u043e\u0434\u0440\u0430\u0437\u0434\u0435\u043b", slug: "\u043f\u043e\u0434\u0440\u0430\u0437\u0434\u0435\u043b" },
        { level: 2, text: "\u041e\u0431\u043b\u0438\u043a \u043f\u0440\u043e\u0435\u043a\u0442\u0430", slug: "\u043e\u0431\u043b\u0438\u043a-\u043f\u0440\u043e\u0435\u043a\u0442\u0430-2" }
      ],
      readMin: 3,
      outputs: ["project/docs/01-brief/README.md", "project/docs/02-value/README.md"],
      tags: ["anchor", "round-1"],
      hasCover: true,
      coverRel: "covers/idea.webp"
    },
    {
      rel: "interview.md",
      name: "project/brief/interview.md",
      title: "Core Grilling Session",
      category: "core-interview",
      date: `${["2026","12","11"].join("-")}`,
      status: "anchor",
      isAnchor: true,
      summary: "Deep Q&A on business model and constraints.",
      outline: [
        { level: 2, text: "Key Decisions", slug: "key-decisions" }
      ],
      readMin: 5,
      outputs: ["ROADMAP.md"],
      tags: ["grilling"],
      hasCover: false,
      coverRel: ""
    },
    {
      rel: "landing-prompt.md",
      name: "project/brief/landing-prompt.md",
      title: "Product Positioning & Landing",
      category: "product",
      date: `${["2026","12","12"].join("-")}`,
      status: "anchor",
      isAnchor: true,
      summary: "Offer structure and conversion thesis.",
      outline: [],
      readMin: 2,
      outputs: [],
      tags: ["offer"],
      hasCover: false,
      coverRel: ""
    }
  ];

  if (withCustom) {
    categories.push({ id: "research", title: { ru: "\u0418\u0441\u0441\u043b\u0435\u0434\u043e\u0432\u0430\u043d\u0438\u044f", en: "Research" }, system: false, order: 100, count: 1, filled: true });
    items.push({
      rel: "research/competitors.md",
      name: "project/brief/research/competitors.md",
      title: "Competitor Analysis Draft",
      category: "research",
      date: `${["2026","12","13"].join("-")}`,
      status: "draft",
      isAnchor: false,
      summary: "Early notes comparing market alternatives.",
      outline: [{ level: 2, text: "Comparison", slug: "comparison" }],
      readMin: 4,
      outputs: ["project/docs/03-market/README.md"],
      tags: ["draft", "market"],
      hasCover: false,
      coverRel: ""
    });
  }

  return {
    workspace,
    hasBoard: true,
    needsMessage: false,
    locales: { en, ru },
    localeList: ["en", "ru"],
    defaultLocale: "en",
    cards: [],
    stats: { total: 0, done: 0, active: 0, progressPct: 0, byStatus: {}, byPriority: {}, epics: [], goals: [], eco: {} },
    interviewCatalog: {
      categories,
      items,
      coverage: { filled: 3, total: 5 },
      hasCustom: withCustom
    },
    interview: items.map((i) => ({ name: i.name }))
  };
}

test("Mode 1 catalog renders 5 system categories, coverage X/5, custom group, filters, 16:9 SVG/img covers, and empty rubric hint", () => {
  const { sandbox, byId, posted } = createInterviewSandbox();
  sandbox.setTab("interview");
  sandbox.render(makeSampleCatalogData("d:/Project/iv-one", true));

  const el = byId.get("view-interview");
  const html = el.innerHTML;

  // Coverage indicator 3/5 and custom rubrics block
  assert.ok(html.includes(en["interview.coverage"].replace("{filled}", "3").replace("{total}", "5")), "shows 3/5 coverage");
  assert.ok(html.includes(en["interview.customGroup"]), "shows custom rubrics heading when hasCustom=true");
  assert.ok(html.includes('data-iv-cat="all"'), "shows All interviews button");
  for (const sysId of ["brief", "core-interview", "vision", "product", "references"]) {
    assert.ok(html.includes(`data-iv-cat="${sysId}"`), `shows system category ${sysId}`);
  }
  assert.ok(html.includes('data-iv-cat="research"'), "shows custom category research");

  // 16:9 cards, inline SVG covers, badges, outputs, lazy cover request
  assert.ok(html.includes("Project Idea &amp; Core Concept"), "renders card title");
  assert.ok(html.includes("Initial concept and target audience alignment."), "renders card summary");
  assert.ok(html.includes("01-brief/README.md"), "renders outputs badge");
  assert.ok(html.includes("~3 min \u00b7 3 sections"), "renders duration and sections pill");
  const svgs = [...html.matchAll(/<svg\b([^>]*)>/gi)];
  assert.ok(svgs.length >= 3, "renders generative inline SVG covers");
  for (const m of svgs) {
    assert.ok(/\bviewBox="0 0 \d+ \d+"/.test(m[1]), `SVG must have valid viewBox: ${m[0]}`);
  }
  assert.ok(!/https?:\/\//i.test(html), "zero external CDN URLs in #view-interview");

  const coverReq = posted.find((m) => m.params?.name === "read_text" && m.params?.arguments?.kind === "interview" && m.params?.arguments?.cover === "covers/idea.webp");
  assert.ok(coverReq, "lazily requests interview cover via read_text");

  // Deliver interview_cover payload -> switches that card thumbnail to <img>
  sandbox.handlePayload({
    kind: "interview_cover",
    cover: "covers/idea.webp",
    mime: "image/webp",
    dataUrl: "data:image/webp;base64,UklGRg=="
  });
  assert.ok(el.innerHTML.includes('<img class="iv-cover-img" src="data:image/webp;base64,UklGRg=="'), "renders lazy cover img once loaded");

  // Status filter: anchor vs draft
  el.dispatch("click", { target: makeTarget({ ivStatus: "draft" }) });
  assert.equal(vm.runInContext("interviewState.status", sandbox), "draft");
  assert.ok(el.innerHTML.includes("Competitor Analysis Draft"), "draft filter keeps draft item");
  assert.ok(!el.innerHTML.includes("Core Grilling Session"), "draft filter hides anchor item");

  el.dispatch("click", { target: makeTarget({ ivStatus: "anchor" }) });
  assert.ok(!el.innerHTML.includes("Competitor Analysis Draft"), "anchor filter hides draft item");
  assert.ok(el.innerHTML.includes("Core Grilling Session"), "anchor filter keeps anchor item");

  // Search filter
  el.dispatch("click", { target: makeTarget({ ivStatus: "all" }) });
  el.dispatch("input", { target: makeTarget({ ivSearch: "" }, { value: "grilling", classes: ["iv-search"] }) });
  assert.ok(el.innerHTML.includes("Core Grilling Session"), "search finds matching item");
  assert.ok(!el.innerHTML.includes("Product Positioning &amp; Landing"), "search hides non-matching item");

  // Empty system rubric shows "Interview not conducted yet"
  el.dispatch("input", { target: makeTarget({ ivSearch: "" }, { value: "", classes: ["iv-search"] }) });
  el.dispatch("click", { target: makeTarget({ ivCat: "vision" }) });
  assert.ok(el.innerHTML.includes(en["interview.notConducted"]), "empty system rubric shows not-conducted card");

  // When hasCustom is false, custom block is hidden
  sandbox.render(makeSampleCatalogData("d:/Project/iv-no-custom", false));
  assert.ok(!el.innerHTML.includes(en["interview.customGroup"]), "hides custom rubrics heading when hasCustom=false");
});

test("Mode 2 reader loads page on-demand, generates deterministic outline heading IDs, scrolls on anchor click, and navigates back", () => {
  const { sandbox, byId, posted } = createInterviewSandbox();
  sandbox.setTab("interview");
  sandbox.render(makeSampleCatalogData("d:/Project/iv-reader", true));

  const el = byId.get("view-interview");
  el.dispatch("click", { target: makeTarget({ ivPage: "idea.md" }) });
  assert.equal(vm.runInContext("interviewState.activePage", sandbox), "idea.md");
  assert.ok(el.innerHTML.includes(en["interview.loadingPage"]), "shows loading state before page arrives");

  const pageReq = posted.find((m) => m.params?.name === "read_text" && m.params?.arguments?.kind === "interview" && m.params?.arguments?.page === "idea.md");
  assert.ok(pageReq, "requests interview page on-demand");

  // Deliver markdown where H1 has same title as H2, plus duplicate H2s (matching project-data.mjs extractOutline)
  const mdBody = [
    "# \u041e\u0431\u043b\u0438\u043a \u043f\u0440\u043e\u0435\u043a\u0442\u0430",
    "",
    "## \u041e\u0431\u043b\u0438\u043a \u043f\u0440\u043e\u0435\u043a\u0442\u0430",
    "First section.",
    "### \u041f\u043e\u0434\u0440\u0430\u0437\u0434\u0435\u043b",
    "Sub text.",
    "## \u041e\u0431\u043b\u0438\u043a \u043f\u0440\u043e\u0435\u043a\u0442\u0430",
    "Duplicate section."
  ].join("\n");

  sandbox.handlePayload({
    kind: "interview_page",
    page: "idea.md",
    rel: "idea.md",
    name: "project/brief/idea.md",
    title: "Project Idea & Core Concept",
    category: "brief",
    isAnchor: true,
    readMin: 3,
    outline: [
      { level: 2, text: "\u041e\u0431\u043b\u0438\u043a \u043f\u0440\u043e\u0435\u043a\u0442\u0430", slug: "\u043e\u0431\u043b\u0438\u043a-\u043f\u0440\u043e\u0435\u043a\u0442\u0430" },
      { level: 3, text: "\u041f\u043e\u0434\u0440\u0430\u0437\u0434\u0435\u043b", slug: "\u043f\u043e\u0434\u0440\u0430\u0437\u0434\u0435\u043b" },
      { level: 2, text: "\u041e\u0431\u043b\u0438\u043a \u043f\u0440\u043e\u0435\u043a\u0442\u0430", slug: "\u043e\u0431\u043b\u0438\u043a-\u043f\u0440\u043e\u0435\u043a\u0442\u0430-2" }
    ],
    outputs: ["project/docs/01-brief/README.md"],
    tags: ["anchor"],
    content: mdBody
  });

  const readerHtml = el.innerHTML;
  assert.ok(readerHtml.includes('data-iv-back'), "renders back button");
  assert.ok(readerHtml.includes(en["interview.outlineTitle"]), "renders outline sidebar title");
  assert.ok(readerHtml.includes('data-iv-anchor="\u043e\u0431\u043b\u0438\u043a-\u043f\u0440\u043e\u0435\u043a\u0442\u0430-2"'), "renders duplicate outline anchor");
  assert.ok(readerHtml.includes('<h2 id="\u043e\u0431\u043b\u0438\u043a-\u043f\u0440\u043e\u0435\u043a\u0442\u0430">'), "H2 slug matches server outline even when H1 has same title");
  assert.ok(readerHtml.includes('<h3 id="\u043f\u043e\u0434\u0440\u0430\u0437\u0434\u0435\u043b">'), "H3 slug matches server outline");
  assert.ok(readerHtml.includes('<h2 id="\u043e\u0431\u043b\u0438\u043a-\u043f\u0440\u043e\u0435\u043a\u0442\u0430-2">'), "second H2 gets -2 suffix matching server outline");

  // Click outline anchor -> scrollIntoView on matching heading
  el.dispatch("click", { target: makeTarget({ ivAnchor: "\u043e\u0431\u043b\u0438\u043a-\u043f\u0440\u043e\u0435\u043a\u0442\u0430-2" }) });
  const targetH = el.querySelectorAll("h2[id], h3[id]").find((h) => h.id === "\u043e\u0431\u043b\u0438\u043a-\u043f\u0440\u043e\u0435\u043a\u0442\u0430-2");
  assert.equal(targetH.scrolledCalls.length, 1, "clicking outline item scrolls matching heading into view");

  // Click back -> returns to catalog
  el.dispatch("click", { target: makeTarget({ ivBack: "" }) });
  assert.equal(vm.runInContext("interviewState.activePage", sandbox), null);
  assert.ok(el.innerHTML.includes('class="iv-catalog-layout"'), "back button returns to Mode 1 catalog");
});

test("interviewState, scroll, and search focus survive poll_sync and reset on wsChanged and resetCacheBtn", () => {
  const { sandbox, byId } = createInterviewSandbox();
  sandbox.setTab("interview");
  const ws1 = makeSampleCatalogData("d:/Project/iv-ws1", true);
  sandbox.render(ws1);

  const el = byId.get("view-interview");
  el.dispatch("click", { target: makeTarget({ ivCat: "brief" }) });
  el.dispatch("click", { target: makeTarget({ ivStatus: "anchor" }) });
  el.dispatch("input", { target: makeTarget({ ivSearch: "" }, { value: "idea", classes: ["iv-search"] }) });

  const searchInp = el.querySelector("[data-iv-search]");
  searchInp.focus();
  searchInp.setSelectionRange(1, 4);
  el.scrollTop = 145;

  // Same workspace poll_sync preserves state, scrollTop, search focus & selection
  sandbox.render(makeSampleCatalogData("d:/Project/iv-ws1", true));
  assert.equal(vm.runInContext("interviewState.category", sandbox), "brief");
  assert.equal(vm.runInContext("interviewState.status", sandbox), "anchor");
  assert.equal(vm.runInContext("interviewState.q", sandbox), "idea");
  assert.equal(el.scrollTop, 145);
  const newSearchInp = el.querySelector("[data-iv-search]");
  assert.equal(newSearchInp._focused, true, "search input re-focused after poll_sync");
  assert.equal(newSearchInp.selectionStart, 1);
  assert.equal(newSearchInp.selectionEnd, 4);

  // Open reader + populate cache, then trigger wsChanged
  el.dispatch("click", { target: makeTarget({ ivPage: "idea.md" }) });
  sandbox.handlePayload({ kind: "interview_page", page: "idea.md", content: "# Idea\nBody" });
  assert.equal(vm.runInContext("textCache.interviewPages.size", sandbox), 1);

  sandbox.render(makeSampleCatalogData("d:/Project/iv-ws2", false));
  assert.deepEqual(
    JSON.parse(vm.runInContext("JSON.stringify(interviewState)", sandbox)),
    { category: "all", status: "all", q: "", activePage: null }
  );
  assert.equal(vm.runInContext("textCache.interviewPages.size", sandbox), 0);
  assert.equal(vm.runInContext("textCache.interviewCovers.size", sandbox), 0);

  // resetCacheBtn also resets interviewState and caches
  el.dispatch("click", { target: makeTarget({ ivCat: "product" }) });
  byId.get("resetCacheBtn").dispatch("click");
  assert.deepEqual(
    JSON.parse(vm.runInContext("JSON.stringify(interviewState)", sandbox)),
    { category: "all", status: "all", q: "", activePage: null }
  );
});

test("graceful fallback works for legacy interview payload without interviewCatalog and empty workspace", () => {
  const { sandbox, byId, posted } = createInterviewSandbox();
  sandbox.setTab("interview");

  // Empty state before project loaded
  assert.doesNotThrow(() => {
    sandbox.render({ workspace: "", cards: [], needsMessage: true, locales: { en, ru } });
  });
  const el = byId.get("view-interview");
  assert.ok(el.innerHTML.includes(en["interview.empty"]), "empty state renders cleanly");

  // Legacy server without interviewCatalog
  sandbox.render({
    workspace: "d:/Project/legacy-iv",
    hasBoard: true,
    needsMessage: false,
    locales: { en, ru },
    cards: [],
    interview: [{ name: "project/brief/idea.md" }]
  });
  assert.ok(el.innerHTML.includes(en["interview.legacyWarn"]), "legacy warning banner shown");
  assert.ok(el.innerHTML.includes(en["interview.loadingLegacy"]), "legacy loading message shown");
  assert.ok(posted.some((m) => m.params?.name === "read_text" && m.params?.arguments?.kind === "interview" && !m.params?.arguments?.page), "requests legacy interview bundle");

  sandbox.handlePayload({
    kind: "interview",
    files: [{ name: "project/brief/idea.md", content: "# Legacy Idea\nHello world." }]
  });
  assert.ok(el.innerHTML.includes("Legacy Idea"), "renders legacy markdown content");
});

test("interview UI sources are strict ASCII and en/ru locale keys stay in parity", () => {
  const checked = [
    path.join(UI_DIR, "core.js"),
    path.join(UI_DIR, "views-texts.js"),
    path.join(UI_DIR, "init.js"),
    path.join(HERE, "interview-view.test.mjs")
  ];
  for (const file of checked) {
    const content = fs.readFileSync(file, "utf8");
    assert.ok(!/[\u0400-\u04FF]/.test(content), `Cyrillic forbidden in ${file}`);
  }
  assert.deepEqual(Object.keys(en).sort(), Object.keys(ru).sort(), "en.json and ru.json must have identical keys");
  assert.ok(!/[\u0400-\u04FF]/.test(JSON.stringify(en)), "en.json must not contain Cyrillic");
  for (const [k, v] of Object.entries(en)) assert.ok(String(v).trim().length > 0, `en.json empty value for ${k}`);
  for (const [k, v] of Object.entries(ru)) assert.ok(String(v).trim().length > 0, `ru.json empty value for ${k}`);
  assert.ok(typeof testTmpBase() === "string");
});
