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
const SERVER_DIR = path.join(PLUGIN_DIR, "src", "server");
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

function createEconomySandbox() {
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
  for (const [id, tag] of ids) byId.set(id, makeFakeElement(tag, id));

  const document = {
    documentElement: { lang: "en" },
    getElementById(id) {
      if (id === "dashActionCenter") return makeFakeElement("section", "dashActionCenter");
      return byId.get(id) || null;
    },
    createElement(tag) { return makeFakeElement(tag); },
    querySelector() { return null; },
    querySelectorAll(sel) {
      if (sel === ".tab") return byId.get("tabs").children;
      if (sel === "[data-lang-select]") return [byId.get("langSelect")];
      return [];
    },
    addEventListener() {}
  };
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
  return { sandbox, byId, posted };
}

function makeTarget(attrs) {
  return {
    dataset: attrs,
    closest(sel) {
      if (sel === "[data-eco-tab]" && attrs.ecoTab) return this;
      if (sel === "[data-eco-models]" && attrs.ecoModels) return this;
      if (sel === "[data-code]" && attrs.code) return this;
      return null;
    }
  };
}

function makeSampleEconomyData(workspace = "d:/Project/eco-demo", cardCount = 18) {
  const epic1 = "3. \u041f\u0440\u043e\u0442\u043e\u043a\u043e\u043b \u043f\u0440\u043e\u0435\u043a\u0442\u0430";
  const epic2 = "6. \u0420\u0430\u0437\u0431\u043e\u0440 \u0434\u0435\u043b";
  const epic3 = "7. \u041a\u0430\u043d\u0430\u043b\u044b";

  const cards = [];
  for (let i = 1; i <= cardCount; i++) {
    const code = "card-" + String(i).padStart(3, "0");
    const tokens = (cardCount + 1 - i) * 1000;
    const cache = i % 2 === 0 ? Math.round(tokens * 0.5) : 0;
    cards.push({
      code,
      num: i,
      title: `Task human title ${i}`,
      status: i <= 2 ? "done" : "in-progress",
      assignee: "Run",
      epic: i <= 2 ? epic1 : (i <= 5 ? epic2 : epic3),
      goal: i <= 2 ? "goal-protocol" : "goal-discussion",
      route: "route-7",
      priority: "medium",
      attempts: (i % 3) + 1,
      returns: i === 1 ? 1 : 0,
      returnsByNode: i === 1 ? { Kit: 1 } : {},
      routeLengthened: i === 2 ? 1 : 0,
      spend: {
        lines: (i % 2) + 1,
        tokens,
        cache,
        tokensCached: cache > 0 ? tokens : 0,
        sec: 20 + i,
        out: 300,
        byEngine: { opencode: { tokens, cache, lines: 1, unknown: 0 } }
      }
    });
  }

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
      active: cards.length - 2,
      progressPct: Math.round((2 / Math.max(1, cards.length)) * 100),
      byStatus: { done: 2, "in-progress": cards.length - 2 },
      byPriority: { high: 0, medium: cards.length, low: 0 },
      epics: [
        { code: "3", epic: epic1, name: epic1, count: 2, done: 2, attempts: 4, tokens: 35000, cache: 15000 },
        { code: "6", epic: epic2, name: epic2, count: 3, done: 0, attempts: 6, tokens: 42000, cache: 14000 },
        { code: "7", epic: epic3, name: epic3, count: Math.max(0, cards.length - 5), done: 0, attempts: 10, tokens: 12000, cache: 0 }
      ],
      goals: [
        { code: "goal-protocol", label: "goal-protocol", title: "Protocol parity", cards: 2, done: 2, attempts: 4, tokens: 35000, pct: 100 },
        { code: "goal-discussion", label: "goal-discussion", title: "Dashboard UX", cards: Math.max(0, cards.length - 2), done: 0, attempts: 16, tokens: 54000, pct: 0 },
        { code: "goal-empty", label: "goal-empty", title: "Empty goal", cards: 0, done: 0, attempts: 0, tokens: 0, pct: 0 }
      ],
      eco: {
        attempts: 20,
        attemptsRecorded: 20,
        tokens: 89000,
        cache: 29000,
        tokensCached: 58000,
        cacheShare: 50,
        out: 5400,
        sec: 480,
        usd: 0.0125,
        unknown: 1,
        unknownShare: 5,
        avg: 1.5,
        returns: 1,
        routeLengthened: 1,
        returnsByNode: { Kit: 1 },
        byEngine: {
          opencode: { tokens: 60000, cache: 20000, lines: 14, unknown: 0 },
          claude: { tokens: 29000, cache: 9000, lines: 6, unknown: 1 }
        }
      }
    },
    broker: {
      rows: [
        {
          model: "opencode-go/muse-ember-1.1-free",
          provider: "opencode",
          transport: "cli",
          contextLimit: "1M",
          priceIn: 0,
          priceOut: 0,
          caps: "opencode-go",
          cards: 12,
          attempts: 18,
          sec: 270,
          avgSec: 15
        },
        {
          model: "claude-sonnet-5-5",
          provider: "claude",
          transport: "cli",
          contextLimit: "200k",
          priceIn: 3,
          priceOut: 15,
          caps: "pro",
          cards: 2,
          attempts: 4,
          sec: 160,
          avgSec: 40
        },
        {
          model: "unused/cold-archive-model",
          provider: "openrouter",
          transport: "api",
          contextLimit: "128k",
          priceIn: 0.25,
          priceOut: 1.0,
          caps: "payg",
          cards: 0,
          attempts: 0,
          sec: 0,
          avgSec: null
        }
      ],
      index: {
        updatedAt: `${["2026","12","13"].join("-")}T07:33:20.093Z`,
        cli: [
          { id: "opencode", version: "1.19.6", layer: "os-path" },
          { id: "ollama", version: "Warning: could not connect to a running Ollama instance", layer: "os-path" }
        ],
        env: {
          keys: { OPENROUTER_API_KEY: true, JEV_API_KEY: false },
          declaredResources: {
            opencode: { active: true, plan: "opencode-go" },
            "claude-cli": { active: false, plan: null }
          },
          endpoints: { S3_URL: "s3.twcstorage.ru" }
        },
        sources: {
          opencode: { count: 502 },
          openrouter: { count: 466 },
          antigravity: { count: 20 },
          goCost: { present: true, models: 37 }
        },
        freeCount: 18,
        visionFreeCount: 4,
        tiers: {
          fast_cheap: {
            spectrum: "fast_cheap",
            tier1_preset: "opencode-go/muse-ember-1.1-free",
            tier2_online: [
              { address: "opencode-go/subq-savant-1.4-free", priceIn1M: 0, free: true },
              { address: "opencode-go/hy4-flash", priceIn1M: 0.07, free: false }
            ],
            tier3_local: "antigravity/gemini-4-neon-high\tGemini 4 Neon (High)"
          },
          reasoning: {
            spectrum: "reasoning",
            tier1_preset: "opencode-go/muse-ember-1.1-free",
            tier2_online: [
              { address: "opencode-go/deepseek-v4.1-flash", priceIn1M: 0.15, free: false }
            ],
            tier3_local: "gemini-flash-lite (local)"
          }
        },
        presetHealth: {
          engine: "claude",
          preset: "default",
          verdict: "incomplete",
          findingsCount: 4
        },
        diff: {
          addedFree: ["opencode-go/new-free-1"]
        }
      }
    }
  };
}

test("economy renders all 4 layers with Layer 3 breakdowns and Layer 4 Broker Arsenal", () => {
  const { sandbox, byId } = createEconomySandbox();
  const data = makeSampleEconomyData();
  sandbox.render(data);

  const ecoEl = byId.get("view-economy");
  const html = ecoEl.innerHTML;

  // All 4 layers present
  assert.ok(html.includes('data-eco-layer="pulse"'), "Layer 1 pulse KPIs present");
  assert.ok(html.includes('data-eco-layer="engines"'), "Layer 2 engines donut present");
  assert.ok(html.includes('data-eco-layer="losses"'), "Layer 2 losses chart present");
  assert.ok(html.includes('id="ecoWave2"'), "#ecoWave2 mount point present");
  assert.ok(html.includes('data-eco-layer="cost"'), "Layer 3 Cost of results present");
  assert.ok(html.includes('data-eco-layer="broker"'), "Layer 4 Broker Arsenal present");

  // Default Layer 3 mode: "epics" sorted by tokens desc, with two-color bar, %, tokens/done (safe when done=0)
  assert.equal(vm.runInContext("ecoState.breakdown", sandbox), "epics");
  assert.ok(html.includes("eco-seg-cache") && html.includes("eco-seg-input"), "two-color cache/net bars rendered");
  const idxEpic6 = html.indexOf("6. \u0420\u0430\u0437\u0431\u043e\u0440 \u0434\u0435\u043b");
  const idxEpic3 = html.indexOf("3. \u041f\u0440\u043e\u0442\u043e\u043a\u043e\u043b \u043f\u0440\u043e\u0435\u043a\u0442\u0430");
  assert.ok(idxEpic6 > 0 && idxEpic3 > idxEpic6, "epics sorted by tokens descending");
  assert.ok(!html.includes("NaN") && !html.includes("Infinity") && !html.includes("undefined"), "safe tokens/done when done === 0");

  // Layer 4 environment map & 3-tier ladder
  assert.ok(html.includes('data-eco-broker="env"'), "Broker env panel rendered");
  assert.ok(html.includes("opencode: <b>1.19.6</b>"), "CLI online pill rendered");
  assert.ok(html.includes("ollama: <b>offline</b>"), "CLI offline warning rendered as offline");
  assert.ok(html.includes("OPENROUTER_API_KEY: <b>ON</b>"), ".env key ON pill rendered");
  assert.ok(html.includes("JEV_API_KEY: <b>OFF</b>"), ".env key OFF pill rendered");
  assert.ok(html.includes("Free: 18 (vision: 4)"), "freeCount and visionFreeCount rendered");
  assert.ok(html.includes("incomplete") && html.includes("findings: 4"), "presetHealth badge rendered");
  assert.ok(html.includes('data-eco-broker="ladder"'), "3-tier savings ladder rendered");
  assert.ok(html.includes('data-spectrum="fast_cheap"') && html.includes('data-spectrum="reasoning"'), "spectrum ladder cards rendered");
  assert.ok(html.includes("$0.07") && html.includes(">free<"), "Tier 2 free and priceIn1M pills rendered");
  assert.ok(!html.includes("\t"), "tab characters sanitized in tier3_local");

  // Layer 4 model efficiency table defaults to "used" (hides unused model)
  assert.equal(vm.runInContext("ecoState.modelFilter", sandbox), "used");
  assert.ok(html.includes("opencode-go/muse-ember-1.1-free"), "used model shown");
  assert.ok(html.includes("claude-sonnet-5-5"), "used claude model shown");
  assert.ok(!html.includes("unused/cold-archive-model"), "unused model hidden by default");
  assert.ok(html.includes("eco-speed-track"), "avgSec speed bar rendered");
});

test("economy interactive transitions: Layer 3 tabs, Layer 4 model filter, Top-15 card modal", () => {
  const { sandbox, byId, posted } = createEconomySandbox();
  const data = makeSampleEconomyData("d:/Project/eco-demo", 18);
  sandbox.render(data);

  const ecoEl = byId.get("view-economy");

  // 1) Switch Layer 3 to "goals"
  ecoEl.dispatch("click", { target: makeTarget({ ecoTab: "goals" }) });
  assert.equal(vm.runInContext("ecoState.breakdown", sandbox), "goals");
  assert.ok(ecoEl.innerHTML.includes("goal-protocol") && ecoEl.innerHTML.includes("Protocol parity"), "goals mode shows goal label and title");
  assert.ok(ecoEl.innerHTML.includes("2/2 done (100%)"), "goals mode renders progress bar metadata");
  assert.ok(!ecoEl.innerHTML.includes("NaN") && !ecoEl.innerHTML.includes("Infinity"), "empty goal cards=0 handled safely");

  // 2) Switch Layer 3 to "cards" (Top-15) and click a card to open modal
  ecoEl.dispatch("click", { target: makeTarget({ ecoTab: "cards" }) });
  assert.equal(vm.runInContext("ecoState.breakdown", sandbox), "cards");
  const topButtons = [...ecoEl.innerHTML.matchAll(/class="eco-top-item"\s+data-code="/g)];
  assert.equal(topButtons.length, 15, "Top-15 caps rendered cards at 15");
  assert.ok(ecoEl.innerHTML.includes("Task human title 1") && ecoEl.innerHTML.includes(`${["card","001"].join("-")}`), "Top-15 shows human title and code");
  assert.ok(!ecoEl.innerHTML.includes(`${["card","018"].join("-")}`), "18th card excluded from Top-15");

  byId.get("modalOverlay").hidden = true;
  ecoEl.dispatch("click", { target: makeTarget({ code: `${["card","001"].join("-")}` }) });
  assert.equal(vm.runInContext("openCode", sandbox), `${["card","001"].join("-")}`, "clicking Top-15 item sets openCode");
  assert.ok(byId.get("modalCode").textContent.startsWith(`${["card","001"].join("-")}`), "modal code updated");
  assert.equal(byId.get("modalOverlay").hidden, false, "modal opened");
  assert.ok(posted.some((m) => m.params && m.params.name === "card_detail"), "requested card_detail RPC");

  // 3) Switch Layer 4 model filter to "all"
  ecoEl.dispatch("click", { target: makeTarget({ ecoModels: "all" }) });
  assert.equal(vm.runInContext("ecoState.modelFilter", sandbox), "all");
  assert.ok(ecoEl.innerHTML.includes("unused/cold-archive-model"), "all filter reveals unused models");
});

test("economy preserves ecoState across poll_sync and resets on wsChanged", () => {
  const { sandbox, byId } = createEconomySandbox();
  const data1 = makeSampleEconomyData("d:/Project/ws-one", 10);
  sandbox.render(data1);

  const ecoEl = byId.get("view-economy");
  ecoEl.dispatch("click", { target: makeTarget({ ecoTab: "cards" }) });
  ecoEl.dispatch("click", { target: makeTarget({ ecoModels: "all" }) });
  ecoEl.scrollTop = 240;

  // Same workspace poll_sync update preserves state and scrollTop
  const data1Next = makeSampleEconomyData("d:/Project/ws-one", 11);
  sandbox.render(data1Next);
  assert.equal(vm.runInContext("ecoState.breakdown", sandbox), "cards", "breakdown preserved across poll_sync");
  assert.equal(vm.runInContext("ecoState.modelFilter", sandbox), "all", "modelFilter preserved across poll_sync");
  assert.equal(ecoEl.scrollTop, 240, "scrollTop preserved across poll_sync");
  assert.ok(ecoEl.innerHTML.includes("unused/cold-archive-model"), "all models still shown after poll_sync");

  // Workspace change resets ecoState back to defaults
  const data2 = makeSampleEconomyData("d:/Project/ws-two", 6);
  sandbox.render(data2);
  assert.equal(vm.runInContext("ecoState.breakdown", sandbox), "epics", "breakdown reset on wsChanged");
  assert.equal(vm.runInContext("ecoState.modelFilter", sandbox), "used", "modelFilter reset on wsChanged");
});

test("economy SVGs have valid viewBox, zero CDN URLs, and empty states are safe", () => {
  const { sandbox, byId } = createEconomySandbox();
  sandbox.render(makeSampleEconomyData());
  const richHtml = byId.get("view-economy").innerHTML;

  const svgs = [...richHtml.matchAll(/<svg\b([^>]*)>/gi)];
  assert.ok(svgs.length >= 3, "renders cache ring, engine donut, and loss bars SVGs");
  for (const m of svgs) {
    assert.ok(/\bviewBox="0 0 \d+ \d+"/.test(m[1]), `SVG must have viewBox: ${m[0]}`);
  }
  assert.ok(!/https?:\/\//i.test(richHtml), "zero remote http(s) URLs in #view-economy");

  // Empty state with missing optional sections
  const ecoEl = byId.get("view-economy");
  assert.doesNotThrow(() => {
    sandbox.render({
      workspace: "d:/Project/empty-eco",
      hasBoard: true,
      needsMessage: false,
      locales: { en, ru },
      cards: [],
      broker: { rows: [], index: null }
    });
  });
  const emptyEpics = ecoEl.innerHTML;
  assert.ok(emptyEpics.includes(en["eco.l3.noEpics"]), "empty epics fallback shown");
  assert.ok(emptyEpics.includes(en["eco.l4.noIndex"]), "empty broker index fallback shown");
  assert.ok(emptyEpics.includes(en["eco.l4.noModels"]), "empty models fallback shown");
  assert.ok(!emptyEpics.includes("NaN") && !emptyEpics.includes("Infinity") && !emptyEpics.includes("undefined"), "no NaN/Infinity/undefined in empty epics state");

  ecoEl.dispatch("click", { target: makeTarget({ ecoTab: "goals" }) });
  assert.ok(ecoEl.innerHTML.includes(en["eco.l3.noGoals"]), "empty goals fallback shown");

  ecoEl.dispatch("click", { target: makeTarget({ ecoTab: "cards" }) });
  assert.ok(ecoEl.innerHTML.includes(en["eco.l3.noCards"]), "empty cards fallback shown");

  // Empty "used" filter hint when registry exists but no models used yet
  sandbox.render({
    workspace: "d:/Project/unused-only",
    hasBoard: true,
    needsMessage: false,
    locales: { en, ru },
    cards: [],
    broker: {
      rows: [{ model: "m1", provider: "opencode", priceIn: 0, priceOut: 0, cards: 0, attempts: 0, avgSec: null }],
      index: null
    }
  });
  assert.ok(ecoEl.innerHTML.includes(en["eco.l4.noUsedModels"]), "empty used-models hint shown");
  assert.ok(ecoEl.innerHTML.includes('data-eco-models="all"'), "switch-to-all button shown in empty hint");
});

test("economy sources are strict ASCII and en/ru locale keys stay in parity", () => {
  const checked = [
    path.join(UI_DIR, "core.js"),
    path.join(UI_DIR, "views-extra.js"),
    path.join(UI_DIR, "init.js"),
    path.join(SERVER_DIR, "broker-data.mjs"),
    path.join(HERE, "economy-view.test.mjs")
  ];
  for (const file of checked) {
    const content = fs.readFileSync(file, "utf8");
    assert.ok(!/[\u0400-\u04FF]/.test(content), `Cyrillic forbidden in ${file}`);
  }
  assert.deepEqual(Object.keys(en).sort(), Object.keys(ru).sort(), "en.json and ru.json must have identical keys");
  assert.ok(!/[\u0400-\u04FF]/.test(JSON.stringify(en)), "en.json must not contain Cyrillic");
  // Ensure testTmpBase stays usable for tmp isolation
  assert.ok(typeof testTmpBase() === "string");
});
