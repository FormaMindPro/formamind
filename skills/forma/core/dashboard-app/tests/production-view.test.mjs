import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const pluginDir = path.resolve(here, "..");
const viewPath = path.join(pluginDir, "production-view.js");
const enPath = path.join(pluginDir, "locales", "en.json");
const ruPath = path.join(pluginDir, "locales", "ru.json");
const src = fs.readFileSync(viewPath, "utf8");
const en = JSON.parse(fs.readFileSync(enPath, "utf8"));
const ru = JSON.parse(fs.readFileSync(ruPath, "utf8"));

function loadView(withModule) {
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  if (withModule) { sandbox.module = { exports: {} }; sandbox.exports = sandbox.module.exports; }
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { filename: "production-view.js" });
  return withModule ? sandbox.module.exports : sandbox.FormaProductionView;
}
const View = loadView(true);

const nf = new Intl.NumberFormat("ru-RU");
const nfC = new Intl.NumberFormat("ru-RU", { notation: "compact", maximumFractionDigits: 1 });
const t = (key, params) => {
  let s = en[key] != null ? en[key] : key;
  if (params) for (const [k, v] of Object.entries(params)) s = String(s).split("{" + k + "}").join(String(v));
  return s;
};
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fmt = (n) => nf.format(n || 0);
const fmtC = (n) => nfC.format(n || 0);
const fmtSec = (s) => (!s ? "-" : Math.max(1, Math.round(s / 60)) + " min");
const dayOf = (iso) => (iso ? String(iso).slice(0, 10) : "");

const card1 = {
  code: "card-1", num: 1, title: "Alpha root fixture", status: "in-progress", assignee: "Run",
  epic: "6. Fixture", goal: "goal-a", route: "route-7", kind: "work", priority: "medium",
  labels: ["wave-1"], wave: "wave-1", seg: "", created: `${["2026","12","10"].join("-")}T00:00:00.000Z`,
  attempts: 2, spend: { tokens: 1200, durationSec: 125, model: "model-a" },
  returns: 1, routeLengthened: true, humanFlag: false,
  kitParts: ["role:builder", "tool:node-test"], hasLoops: true, isChainMember: true,
  routeTrace: [
    { index: 0, node: "Spec", date: "1999-12-10", time: "10:00", kind: "stage", stage: "slice", summary: "Spec sliced the fixture card", isReturn: false, returnTarget: "", plumb: null, roleDelta: "", attempt: 1 },
    { index: 1, node: "Plumb", date: "1999-12-10", time: "10:01", kind: "check", stage: "fit", summary: "Plumb confirmed the role", isReturn: false, returnTarget: "", plumb: { pass: true, confidence: 90 }, roleDelta: "", attempt: 1 },
    { index: 2, node: "Kit", date: "1999-12-10", time: "10:02", kind: "stage", stage: "kit", summary: "Kit returned the card for a tighter kit", isReturn: true, returnTarget: "Spec", plumb: null, roleDelta: "role extended: builder", attempt: 1 },
    { index: 3, node: "Run", date: "1999-12-10", time: "10:03", kind: "stage", stage: "exec", summary: "Run executed the fixture", isReturn: false, returnTarget: "", plumb: null, roleDelta: "", attempt: 2 }
  ],
  links: { after: [], parentCode: "", dependents: ["card-2"], similar: ["card-3"] }
};
const card2 = {
  code: "card-2", num: 2, title: "Beta child fixture", status: "done", assignee: null,
  epic: "6. Fixture", goal: "goal-a", route: "route-6", kind: "work", priority: "low",
  labels: [], wave: "wave-1", seg: "", created: `${["2026","12","11"].join("-")}T00:00:00.000Z`,
  attempts: 1, spend: { tokens: 300, durationSec: 60, model: "model-a" },
  returns: 0, routeLengthened: false, humanFlag: false, kitParts: [], hasLoops: false, isChainMember: true,
  routeTrace: [
    { index: 0, node: "Kit", date: "1999-12-11", time: "09:00", kind: "stage", stage: "kit", summary: "Kit handed off", isReturn: false, returnTarget: "", plumb: null, roleDelta: "", attempt: 1 },
    { index: 1, node: "Run", date: "1999-12-11", time: "09:05", kind: "stage", stage: "exec", summary: "Run finished", isReturn: false, returnTarget: "", plumb: null, roleDelta: "", attempt: 1 }
  ],
  links: { after: ["card-1"], parentCode: "card-1", dependents: ["card-4"], similar: [] }
};
const card3 = {
  code: "card-3", num: 3, title: "Gamma similar fixture", status: "done", assignee: null,
  epic: "6. Fixture", goal: "goal-b", route: "route-6", kind: "investigation", priority: "low",
  labels: [], wave: "", seg: "", created: `${["2026","12","11"].join("-")}T00:00:00.000Z`,
  attempts: 1, spend: { tokens: 100, durationSec: 30, model: "model-b" },
  returns: 0, routeLengthened: false, humanFlag: true, kitParts: [], hasLoops: false, isChainMember: false,
  routeTrace: [], links: { after: [], parentCode: "", dependents: [], similar: ["card-1"] }
};
const card4 = {
  code: "card-4", num: 4, title: "Delta grandchild fixture", status: "in-progress", assignee: "Kit",
  epic: "6. Fixture", goal: "goal-a", route: "route-7", kind: "work", priority: "high",
  labels: [], wave: "wave-1", seg: "", created: `${["2026","12","12"].join("-")}T00:00:00.000Z`,
  attempts: 3, spend: { tokens: 4500, durationSec: 600, model: "model-b" },
  returns: 2, routeLengthened: true, humanFlag: false, kitParts: ["tool:node-test"], hasLoops: true, isChainMember: true,
  routeTrace: [
    { index: 0, node: "Intent", date: "1999-12-12", time: "08:00", kind: "stage", stage: "check", summary: "Intent failed the check", isReturn: false, returnTarget: "", plumb: null, roleDelta: "", attempt: 1 },
    { index: 1, node: "Kit", date: "1999-12-12", time: "08:01", kind: "stage", stage: "kit", summary: "Kit reassembled after return", isReturn: true, returnTarget: "Intent", plumb: { pass: false, confidence: 40 }, roleDelta: "role created: reviewer", attempt: 2 },
    { index: 2, node: "Run", date: "1999-12-12", time: "08:02", kind: "stage", stage: "exec", summary: "Run resumed", isReturn: false, returnTarget: "", plumb: null, roleDelta: "", attempt: 3 }
  ],
  links: { after: ["card-2"], parentCode: "card-2", dependents: [], similar: [] }
};
const stream = [card1, card2, card3, card4];
const cardsByCode = Object.fromEntries(stream.map((c) => [c.code, c]));
const production = {
  summary: {
    total: 4, done: 2, active: 2, progressPct: 50, totalReturns: 3, returnRatePct: 42.9,
    plumbPassRatePct: 50, chainCount: 1, humanWaitingCount: 1, totalTokens: 6100, totalAttempts: 7,
    byStatus: { done: 2, "in-progress": 2 }, byRoute: { "route-7": 2, "route-6": 2 },
    byGoal: { "goal-a": 3, "goal-b": 1 }, modelsUsed: ["model-a", "model-b"]
  },
  stream, cardsByCode,
  chains: [{ rootCode: "card-1", card: card1, totalCards: 3, doneCards: 1, activeCards: 2, returnCount: 3, nodes: ["card-2", "card-4"] }],
  links: {}
};
function ctx(over = {}) {
  return { production, t, esc, fmt, fmtC, fmtSec, dayOf, openCard: () => {}, ...over };
}
function streamSection(html) {
  const i = html.indexOf("data-prod-passport");
  return i >= 0 ? html.slice(0, i) : html;
}

test("locale parity: en/ru same keys, no empty values, no Cyrillic in en", () => {
  assert.deepEqual(Object.keys(en).sort(), Object.keys(ru).sort());
  for (const [lang, dict] of [["en", en], ["ru", ru]]) {
    for (const [k, v] of Object.entries(dict)) {
      assert.equal(typeof v, "string", lang + " " + k);
      assert.notEqual(v.trim(), "", lang + " " + k + " must not be empty");
    }
  }
  assert.ok(!/[\u0400-\u04FF]/.test(JSON.stringify(en)), "en.json must carry no Cyrillic");
  const prodKeys = Object.keys(en).filter((k) => k.startsWith("production."));
  assert.ok(prodKeys.length >= 30, "production.* keys present, got " + prodKeys.length);
  for (const k of prodKeys) assert.ok(src.includes(k), "production-view.js references " + k);
  const referenced = [...new Set([...src.matchAll(/["'](production\.[A-Za-z]+)["']/g)].map((m) => m[1]))];
  for (const k of referenced) {
    assert.ok(k in en, "referenced key exists in en.json: " + k);
    assert.ok(k in ru, "referenced key exists in ru.json: " + k);
  }
});

test("UMD export shape in CJS and browser-global modes", () => {
  for (const api of [View, loadView(false)]) {
    assert.deepEqual(Object.keys(api).sort(), ["STYLES", "bindProductionView", "buildLifePathHtml", "buildLinkGraphSvg", "buildPassportHtml", "renderProductionView"]);
    assert.equal(typeof api.renderProductionView, "function");
    assert.equal(typeof api.STYLES, "string");
    assert.ok(api.STYLES.includes(".prod-"), "STYLES has prodv classes (prod-*)");
    assert.ok(api.STYLES.includes("var(--accent)"), "STYLES uses app CSS variables");
    assert.ok(src.includes("--st-done"), "module maps status colors via --st-* variables");
  }
});

test("no external CDN or remote references in module or styles", () => {
  assert.ok(!/https?:\/\//.test(src), "no http(s) URLs in production-view.js");
  assert.ok(!/https?:\/\//.test(View.STYLES), "no http(s) URLs in STYLES");
  assert.ok(!/\bcdn\b/i.test(src), "no cdn references");
  assert.ok(!/<script[^>]+src=/i.test(src), "no external script tags");
  assert.ok(!/require\(|import\s*\(/.test(src), "no require/dynamic import in browser module");
});

test("stream render: stats panel, mode switcher, filters, goal select, search", () => {
  const html = View.renderProductionView(ctx({ state: { mode: "stream", filter: "all", goal: "", q: "", selectedCode: "" } }));
  for (const needle of ["0\" data-prod-mode=\"stream\"", "data-prod-mode=\"chains\""]) void needle;
  assert.ok(html.includes('data-prod-mode="stream"'), "stream mode button");
  assert.ok(html.includes('data-prod-mode="chains"'), "chains mode button");
  for (const f of ["all", "chains", "returns", "active"]) assert.ok(html.includes('data-prod-filter="' + f + '"'), "filter " + f);
  assert.ok(html.includes('data-prod-goal'), "goal select");
  assert.ok(html.includes('<option value="goal-a"'), "goal-a option");
  assert.ok(html.includes('<option value="goal-b"'), "goal-b option");
  assert.ok(html.includes("data-prod-search"), "search input");
  assert.ok(html.includes(en["production.statDone"]), "stats: accepted tile");
  assert.ok(html.includes(en["production.statReturns"]), "stats: returns tile");
  assert.ok(html.includes(en["production.statPlumb"]), "stats: plumb tile");
  assert.ok(html.includes(en["production.statTokens"]), "stats: tokens tile");
  assert.ok(html.includes("50%"), "stats progress pct from summary");
  const part = streamSection(html);
  for (const c of stream) assert.ok(part.includes('data-prod-row="' + c.code + '"'), "stream row " + c.code);
  assert.ok(part.includes("Alpha root fixture"), "stream shows titles");
  assert.ok(part.includes("prod-track"), "mini node track rendered");
  assert.ok(part.includes("data-prod-node=\"Spec\""), "track node Spec");
  assert.ok(part.includes("data-prod-node=\"Plumb\""), "track node Plumb");
});

test("stream filters: returns / chains / active, goal and search", () => {
  const rows = (state) => {
    const html = View.renderProductionView(ctx({ state }));
    return stream.map((c) => c.code).filter((code) => streamSection(html).includes('data-prod-row="' + code + '"'));
  };
  assert.deepEqual(rows({ mode: "stream", filter: "returns", goal: "", q: "", selectedCode: "" }), ["card-1", "card-4"]);
  assert.deepEqual(rows({ mode: "stream", filter: "chains", goal: "", q: "", selectedCode: "" }), ["card-1", "card-2", "card-4"]);
  assert.deepEqual(rows({ mode: "stream", filter: "active", goal: "", q: "", selectedCode: "" }), ["card-1", "card-4"]);
  assert.deepEqual(rows({ mode: "stream", filter: "all", goal: "goal-b", q: "", selectedCode: "" }), ["card-3"]);
  assert.deepEqual(rows({ mode: "stream", filter: "all", goal: "", q: "gamma similar", selectedCode: "" }), ["card-3"]);
  assert.deepEqual(rows({ mode: "stream", filter: "all", goal: "", q: "card-2", selectedCode: "" }), ["card-2"]);
  assert.deepEqual(rows({ mode: "stream", filter: "all", goal: "", q: "no-such-fixture", selectedCode: "" }), []);
});

test("chains render: collapsible root tree with counts", () => {
  const html = View.renderProductionView(ctx({ state: { mode: "chains", filter: "all", goal: "", q: "", selectedCode: "card-1" } }));
  assert.ok(html.includes('data-prod-chain="card-1"'), "chain details for root");
  assert.ok(html.includes("<details"), "collapsible details element");
  assert.ok(html.includes('data-prod-row="card-2"'), "chain contains card-2");
  assert.ok(html.includes('data-prod-row="card-4"'), "chain contains card-4");
  assert.ok(!html.includes('data-prod-row="card-3"'), "non-chain card-3 is not a tree node row");
  assert.ok(html.includes(en["production.chainMeta"].split("{")[0].trim()), "chain meta label rendered");
  assert.ok(html.includes('data-prod-mode-active="chains"'), "wrap marks chains mode");
});

test("passport: pipeline, return loop, disclosed Spec/Plumb/Kit/Run facts", () => {
  const html = View.buildPassportHtml(card1, ctx());
  assert.ok(html.includes("data-prod-passport"), "passport section");
  assert.ok(html.includes("Alpha root fixture"), "passport title");
  for (const node of ["Spec", "Plumb", "Kit", "Run"]) assert.ok(html.includes(">" + node + "<") || html.includes(node), "pipeline node " + node);
  assert.ok(html.includes('data-is-return="true"'), "return step flagged");
  assert.ok(html.includes('data-prod-loop="true"'), "visual loop badge");
  assert.ok(html.includes(en["production.returnTo"].split("{")[0] + "Spec"), "return target Spec named");
  assert.ok(html.includes(en["production.plumbPass"]), "plumb pass fact disclosed");
  assert.ok(html.includes("confidence: 90"), "plumb confidence fact");
  assert.ok(html.includes("role extended: builder"), "roleDelta fact disclosed");
  assert.ok(html.includes(en["production.attemptFact"].split("{")[0] + "2"), "attempt fact disclosed");
  assert.ok(html.includes("role:builder"), "kitParts disclosed");
  assert.ok((html.match(/<details/g) || []).length >= 1, "facts are collapsible details");
  const html4 = View.buildPassportHtml(card4, ctx());
  assert.ok(html4.includes(en["production.plumbFail"]), "plumb fail fact disclosed");
  assert.ok(html4.includes("role created: reviewer"), "card-4 roleDelta disclosed");
  assert.ok(html4.includes('data-return-target="Intent"'), "card-4 return target Intent");
});

test("passport: empty trace and empty card render without errors", () => {
  assert.ok(View.buildPassportHtml(card3, ctx()).includes(en["production.noTrace"]), "no-trace text for card-3");
  assert.ok(View.buildPassportHtml(null, ctx()).includes(en["production.passportEmpty"]), "empty passport text");
  assert.ok(View.buildPassportHtml(undefined, ctx()).includes(en["production.passportEmpty"]), "undefined passport text");
});

test("link graph SVG: predecessors left, current center, dependents right, similar dashed", () => {
  const svg = View.buildLinkGraphSvg(card2, cardsByCode, ctx());
  assert.ok(svg.startsWith("<svg"), "returns an svg element");
  assert.ok(/<svg[^>]*viewBox="0 0 \d+ \d+"/.test(svg), "svg has viewBox");
  const xOf = (code) => {
    const re = new RegExp('data-prod-select="' + code + '"[\\s\\S]*?<rect x="(\\d+)"');
    const m = svg.match(re);
    assert.ok(m, "graph node for " + code);
    return Number(m[1]);
  };
  assert.ok(xOf("card-1") < xOf("card-2"), "predecessor left of current");
  assert.ok(xOf("card-2") < xOf("card-4"), "current left of dependent");
  assert.ok(svg.includes('data-prod-select="card-2"'), "current card node present");
  assert.ok(svg.includes('data-prod-select="card-1"'), "predecessor node present");
  const svg1 = View.buildLinkGraphSvg(card1, cardsByCode, ctx());
  assert.ok(svg1.includes("prodv-edge--similar"), "similar edge dashed class");
  assert.ok(svg1.includes('stroke-dasharray="5 4"'), "similar edge dashed attribute");
  assert.ok(svg1.includes('data-prod-select="card-3"'), "similar node present");
  assert.ok(!/https?:/.test(svg), "svg has no remote refs");
});

test("empty production state renders without errors", () => {
  const emptyProd = { summary: { total: 0, done: 0, active: 0 }, stream: [], cardsByCode: {}, chains: [], links: {} };
  const html = View.renderProductionView(ctx({ production: emptyProd, state: { mode: "stream", filter: "all", goal: "", q: "", selectedCode: "" } }));
  assert.ok(html.includes(en["production.empty"]), "empty stream text");
  assert.ok(html.includes(en["production.passportEmpty"]), "empty passport text");
  const htmlChains = View.renderProductionView(ctx({ production: emptyProd, state: { mode: "chains", filter: "all", goal: "", q: "", selectedCode: "" } }));
  assert.ok(htmlChains.includes(en["production.emptyChains"]), "empty chains text");
  const svg = View.buildLinkGraphSvg(null, {}, ctx({ production: emptyProd }));
  assert.ok(svg.startsWith("<svg") && svg.includes(en["production.noCard"]), "empty svg without errors");
});

test("render into a DOM-like container sets innerHTML and binds once", () => {
  const listeners = {};
  const fake = {
    innerHTML: "",
    addEventListener(type, fn) { listeners[type] = fn; }
  };
  const html = View.renderProductionView(fake, ctx({ state: { mode: "stream", filter: "all", goal: "", q: "", selectedCode: "card-2" } }));
  assert.equal(fake.innerHTML, html);
  assert.ok(typeof listeners.click === "function", "click delegation bound");
  assert.ok(typeof listeners.input === "function", "input delegation bound");
});

test("bindProductionView: mode/filter/select/search/goal clicks emit state, Enter selects", () => {
  const listeners = {};
  const emitted = [];
  const container = {
    __prodState: { mode: "stream", filter: "all", goal: "", q: "", selectedCode: "" },
    addEventListener(type, fn) { listeners[type] = fn; }
  };
  const el = (dataset) => ({
    dataset,
    getAttribute() { return null; },
    closest(sel) {
      if (sel.includes("data-prod-mode") && dataset.prodMode != null) return this;
      if (sel.includes("data-prod-filter") && dataset.prodFilter != null) return this;
      if (sel.includes("data-prod-select") && dataset.prodSelect != null) return this;
      if (sel.includes("data-prod-search") && dataset.prodSearch != null) return this;
      if (sel.includes("data-prod-goal") && dataset.prodGoal != null) return this;
      return null;
    }
  });
  const ok = View.bindProductionView(container, { onStateChange: (s) => emitted.push({ ...s }) });
  assert.equal(ok, true);
  listeners.click({ target: el({ prodMode: "chains" }) });
  assert.equal(emitted.at(-1).mode, "chains");
  listeners.click({ target: el({ prodFilter: "returns" }) });
  assert.equal(emitted.at(-1).filter, "returns");
  listeners.click({ target: el({ prodSelect: "card-4" }) });
  assert.equal(emitted.at(-1).selectedCode, "card-4");
  let prevented = false;
  listeners.keydown({ key: "Enter", target: el({ prodSelect: "card-3" }), preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(emitted.at(-1).selectedCode, "card-3");
  listeners.input({ target: Object.assign(el({ prodSearch: "" }), { value: "delta" }) });
  assert.equal(emitted.at(-1).q, "delta");
  listeners.change({ target: Object.assign(el({ prodGoal: "" }), { value: "goal-b" }) });
  assert.equal(emitted.at(-1).goal, "goal-b");
  // stray target without closest must not throw
  listeners.click({ target: {} });
});

test("bindProductionView falls back to openCard when no state callback given", () => {
  const listeners = {};
  const opened = [];
  const container = { addEventListener(type, fn) { listeners[type] = fn; } };
  View.bindProductionView(container, { openCard: (code) => opened.push(code) });
  const target = { dataset: { prodSelect: "card-1" }, closest(sel) { return sel.includes("data-prod-select") ? this : null; } };
  listeners.click({ target });
  assert.deepEqual(opened, ["card-1"]);
});

test("escaping: malicious fixture title is escaped in passport and stream", () => {
  const evil = { ...card3, code: "card-9", title: "<script>alert(1)</script>", routeTrace: [], links: {} };
  const html = View.buildPassportHtml(evil, ctx());
  assert.ok(!html.includes("<script>alert(1)</script>"), "raw script tag absent");
  assert.ok(html.includes("&lt;script&gt;"), "escaped title present");
  const html2 = View.renderProductionView(ctx({
    production: { ...production, stream: [evil], cardsByCode: { "card-9": evil } },
    state: { mode: "stream", filter: "all", goal: "", q: "", selectedCode: "card-9" }
  }));
  assert.ok(!html2.includes("<script>alert(1)</script>"), "stream render escapes too");
});

test("life path: window renders route, Plumb role, contours and approvals from the card", () => {
  const lifeCard = {
    ...card1,
    lifePath: {
      role: "run-builder",
      model: "opencode-go/deepseek-v4.1-flash",
      created: `${["2026","12","10"].join("-")}T00:00:00.000Z`,
      completedAt: null,
      approvals: [{ node: "Intent", date: "1999-12-10", time: "09:59", when: "1999-12-10 09:59", kind: "approval", stage: "approve", summary: "human approved the five fields" }],
      archivist: { inQueue: true, lastRunAt: `${["2026","12","10"].join("-")}T12:00:00.000Z`, lastModel: "opencode-go/subq-savant-1.4-free", lastMode: "consolidate", sections: ["03-protocol"], filesCount: 0, needsDraft: true, needsConsolidate: true },
      assets: { total: 4, described: 3, undescribed: 1, models: ["opencode-go/muse-ember-1.1-free"], firstDescribed: `${["2026","12","09"].join("-")}`, lastDescribed: `${["2026","12","10"].join("-")}`, sample: [] }
    },
    routeTrace: [
      ...card1.routeTrace,
      { index: 4, node: "Broker", date: "1999-12-10", time: "10:04", kind: "contour", stage: "broker", contour: "broker", summary: "Broker checked prices", isReturn: false, returnTarget: "", plumb: null, roleDelta: null },
      { index: 5, node: "Intent", date: "1999-12-10", time: "09:59", kind: "approval", stage: "approve", contour: null, summary: "human approved the five fields", isReturn: false, returnTarget: "", plumb: null, roleDelta: null }
    ]
  };
  const html = View.buildLifePathHtml(lifeCard, ctx());
  assert.ok(html.includes("data-prod-life-overlay"), "life overlay present");
  assert.ok(html.includes("data-prod-life-close"), "close button present");
  assert.ok(html.includes("run-builder"), "role from lifePath shown");
  assert.ok(html.includes("confidence: 90"), "Plumb confidence shown");
  assert.ok(html.includes(en["production.plumbPass"]), "Plumb verdict shown");
  assert.ok(html.includes(en["production.lifeArchivist"]), "Archivist line shown");
  assert.ok(html.includes(en["production.lifeArchivistPending"]), "Archivist pending state honest");
  assert.ok(html.includes(en["production.lifeDescriber"]), "Describer line shown");
  assert.ok(html.includes("3/4"), "described counter shown");
  assert.ok(html.includes(en["production.lifeDescriberPending"]), "undescribed honest state");
  assert.ok(html.includes(en["production.lifeBroker"]), "Broker contour shown");
  assert.ok(html.includes("Broker checked prices"), "Broker step summary shown");
  assert.ok(html.includes("1999-12-10 09:59"), "approval date shown");
  assert.ok(html.includes("human approved the five fields"), "approval summary shown");
  assert.ok(html.includes('data-prod-life-open="card-1"'), "open full card button");
  // Stream render: lifeCode opens the window; without it, no overlay.
  const withLife = View.renderProductionView(ctx({ state: { mode: "stream", filter: "all", goal: "", q: "", selectedCode: "card-1", lifeCode: "card-1" } }));
  assert.ok(withLife.includes("data-prod-life-overlay"), "stream render opens life window for lifeCode");
  const withoutLife = View.renderProductionView(ctx({ state: { mode: "stream", filter: "all", goal: "", q: "", selectedCode: "card-1", lifeCode: "" } }));
  assert.ok(!withoutLife.includes("data-prod-life-overlay"), "no overlay without lifeCode");
});

test("life path: missing contour evidence renders honest not-recorded lines, never invented events", () => {
  const bare = { ...card3, lifePath: { role: null, model: null, created: card3.created, completedAt: card3.created, approvals: [], archivist: null, assets: null } };
  const html = View.buildLifePathHtml(bare, ctx());
  assert.ok(html.includes(en["production.lifePlumbNone"]), "missing Plumb is honest");
  assert.ok(html.includes(en["production.lifeRoleNone"]), "missing role is honest");
  assert.ok(html.includes(en["production.lifeArchivistNone"]), "missing Archivist is honest");
  assert.ok(html.includes(en["production.lifeDescriberNone"]), "missing assets is honest");
  assert.ok(html.includes(en["production.lifeBrokerNone"]), "missing Broker is honest");
  assert.ok(html.includes(en["production.lifeNoApprovals"]), "missing approvals is honest");
  const evil = { ...bare, title: "<script>alert(2)</script>", lifePath: { ...bare.lifePath, role: "<img src=x onerror=alert(1)>" } };
  const htmlEvil = View.buildLifePathHtml(evil, ctx());
  assert.ok(!htmlEvil.includes("<script>alert(2)</script>"), "life window escapes title");
  assert.ok(!htmlEvil.includes("<img src=x"), "life window escapes role");
});

test("life path binding: select opens window state, close and Escape clear it, open-full delegates", () => {
  const listeners = {};
  const emitted = [];
  const opened = [];
  const container = {
    __prodState: { mode: "stream", filter: "all", goal: "", q: "", selectedCode: "", lifeCode: "" },
    addEventListener(type, fn) { listeners[type] = fn; }
  };
  const mkEl = (dataset) => ({
    dataset,
    getAttribute() { return null; },
    closest(sel) {
      if (sel.includes("data-prod-life-close") && "prodLifeClose" in dataset) return this;
      if (sel.includes("data-prod-life-open") && dataset.prodLifeOpen != null) return this;
      if (sel.includes("data-prod-select") && dataset.prodSelect != null) return this;
      return null;
    }
  });
  View.bindProductionView(container, {
    onStateChange: (s) => emitted.push({ ...s }),
    openCard: (code) => opened.push(code)
  });
  listeners.click({ target: mkEl({ prodSelect: "card-2" }) });
  assert.equal(emitted.at(-1).selectedCode, "card-2");
  assert.equal(emitted.at(-1).lifeCode, "card-2", "select also opens the life window");
  listeners.click({ target: mkEl({ prodLifeClose: "" }) });
  assert.equal(emitted.at(-1).lifeCode, "", "close button clears life window");
  listeners.keydown({ key: "Escape", target: mkEl({}) });
  assert.equal(emitted.at(-1).lifeCode, "", "Escape clears life window");
  listeners.click({ target: mkEl({ prodLifeOpen: "card-2" }) });
  assert.deepEqual(opened, ["card-2"], "open-full delegates to openCard host");
  assert.equal(emitted.at(-1).lifeCode, "", "open-full clears life window in host state before delegating");
});

test("derived chains from parentCode links when production.chains is absent", () => {
  const noChains = { ...production, chains: undefined };
  const html = View.renderProductionView(ctx({ production: noChains, state: { mode: "chains", filter: "all", goal: "", q: "", selectedCode: "" } }));
  assert.ok(html.includes('data-prod-chain="card-1"'), "derived root card-1");
  assert.ok(html.includes('data-prod-row="card-2"'), "derived child card-2");
  assert.ok(html.includes('data-prod-row="card-4"'), "derived grandchild card-4");
});
