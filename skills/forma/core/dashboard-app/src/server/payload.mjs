import fs from "node:fs";
import path from "node:path";
import { PLUGIN_DIR, PLUGIN_VERSION } from "./config.mjs";
import { escapeRe, loadBoard, roleUsageOf } from "./card-parser.mjs";
import { loadBrokerIndex, loadBrokerHealth, loadArchivistStatus, loadHelpersStatus, loadWavesStatus, loadSectionsStatus } from "./broker-data.mjs";
import { getBoardSignature, loadProject, loadJournal, mergeEpics, mergeGoals, loadGoalsTree, loadBoardExtras, loadInterview, loadInterviewCatalog, loadDocsBooks, tocTitle } from "./project-data.mjs";

// ---- project structure (compact: counts, not file lists) ----

export const SKIP_DIRS = new Set(["node_modules", ".git", ".cache", "dist", "build", ".next"]);

export function countTree(abs, maxDepth) {
  let files = 0;
  let dirs = 0;
  const stack = [[abs, 0]];
  while (stack.length) {
    const [dir, depth] = stack.pop();
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      if (e.isDirectory()) {
        if (SKIP_DIRS.has(e.name)) continue;
        dirs++;
        if (depth < maxDepth) stack.push([path.join(dir, e.name), depth + 1]);
      } else if (e.isFile()) files++;
      if (files > 20000) return { files, dirs };
    }
  }
  return { files, dirs };
}

export function rootNode(workspaceDir, rel) {
  const abs = path.join(workspaceDir, rel);
  let st;
  try { st = fs.statSync(abs); } catch { return { rel, exists: false }; }
  if (st.isDirectory()) {
    const c = countTree(abs, 2);
    return { rel, exists: true, dir: true, files: c.files, dirs: c.dirs };
  }
  return { rel, exists: true, dir: false, files: 1, size: st.size };
}

export function displayLabel(title, prog) {
  const t = tocTitle(title);
  return t ? `${prog}. ${t}` : prog;
}

export function buildStructure(workspaceDir) {
  if (!workspaceDir) return { groups: [], projectKinds: [], settingsFiles: [] };
  const groups = [
    {
      key: "protocol", title: "\u041f\u0440\u043e\u0442\u043e\u043a\u043e\u043b · \u0438\u0441\u0442\u043e\u0447\u043d\u0438\u043a \u043f\u043b\u0430\u0433\u0438\u043d\u0430", note: "\u043e\u0442\u0434\u0435\u043b\u044c\u043d\u044b\u0439 \u0440\u0435\u043f\u043e\u0437\u0438\u0442\u043e\u0440\u0438\u0439: \u043f\u043b\u0430\u0433\u0438\u043d \u0441\u0442\u0430\u0432\u0438\u0442\u0441\u044f \u0432 \u043f\u0440\u043e\u0435\u043a\u0442\u044b \u0438\u0437 \u043d\u0435\u0433\u043e",
      roots: [".forma/protocol"].map((rel) => rootNode(workspaceDir, rel))
    },
    {
      key: "engine", title: "\u0414\u0432\u0438\u0436\u043e\u043a", note: "\u0441\u0430\u043c\u0430 \u0441\u0438\u0441\u0442\u0435\u043c\u0430 \u0432 \u044d\u0442\u043e\u043c \u043f\u0440\u043e\u0435\u043a\u0442\u0435 — \u0431\u0435\u0437 \u0438\u0441\u0445\u043e\u0434\u043d\u0438\u043a\u0430 \u043f\u0440\u043e\u0442\u043e\u043a\u043e\u043b\u0430",
      roots: ["AGENTS.md", ".forma/board", ".devtool", ".forma/skills", ".forma/manual", ".forma/dashboard", ".forma/living"]
        .map((rel) => rootNode(workspaceDir, rel))
    },
    {
      key: "project", title: "\u041f\u0440\u043e\u0435\u043a\u0442", note: "\u0438\u0437 \u0447\u0435\u0433\u043e \u0441\u043e\u0441\u0442\u043e\u0438\u0442 \u043f\u0440\u043e\u0435\u043a\u0442 — \u043f\u0435\u0440\u0432\u044b\u0439 \u0443\u0440\u043e\u0432\u0435\u043d\u044c",
      roots: (() => {
        const dir = path.join(workspaceDir, "project");
        let entries = [];
        try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; }
        return entries.sort((a, b) => a.name.localeCompare(b.name, "ru")).map((e) => rootNode(workspaceDir, `project/${e.name}`));
      })()
    }
  ];

  const kind = (key, title, note, items) => ({
    key, title, note,
    items: items.map(({ p, note: n }) => {
      const node = rootNode(workspaceDir, p);
      return { rel: p, dir: node.dir || false, exists: node.exists, files: node.files || 0, note: n };
    })
  });
  const projectKinds = [
    kind("static", "\u0421\u0442\u0430\u0442\u0438\u043a\u0430 · \u043d\u0430\u0441\u0442\u0440\u043e\u0439\u043a\u0438", "\u043f\u0440\u0430\u0432\u0438\u0442 \u0447\u0435\u043b\u043e\u0432\u0435\u043a; \u0432\u043e \u0432\u0440\u0435\u043c\u044f \u0440\u0430\u0431\u043e\u0442\u044b \u043d\u0435 \u043c\u0435\u043d\u044f\u0435\u0442\u0441\u044f", [
      { p: "project/config/PROJECT.md", note: "\u044f\u0437\u044b\u043a, \u043f\u043e\u0440\u043e\u0433\u0438, \u044d\u043f\u0438\u043a\u0438, \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u044b, \u0441\u0435\u0440\u0432\u0438\u0441\u044b, \u043e\u0441\u043d\u0430\u0441\u0442\u043a\u0430, \u0434\u043e\u0441\u0442\u0443\u043f\u044b" },
      { p: "project/config/CONFIG.md", note: "\u0441\u0442\u0440\u0443\u043a\u0442\u0443\u0440\u0430 \u0440\u0430\u0437\u0434\u0435\u043b\u043e\u0432 \u043f\u0440\u043e\u0435\u043a\u0442\u0430 \u0438 \u0434\u043e\u0441\u043a\u0438" },
      { p: "project/config/ROUTE.md", note: "\u0448\u0430\u0433\u0438 \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u0430 \u0448\u0430\u0431\u043b\u043e\u043d\u0430" },
      { p: "project/config/SETUP.md", note: "\u043f\u043e\u0440\u044f\u0434\u043e\u043a \u043f\u043e\u0434\u0433\u043e\u0442\u043e\u0432\u043a\u0438 \u043f\u0440\u043e\u0435\u043a\u0442\u0430" }
    ]),
    kind("dynamic", "\u0414\u0438\u043d\u0430\u043c\u0438\u043a\u0430 · \u0432\u0435\u0434\u0435\u043d\u0438\u0435 \u043f\u0440\u043e\u0435\u043a\u0442\u0430", "\u043f\u0438\u0448\u0443\u0442 \u0443\u0437\u043b\u044b \u043f\u043e \u0445\u043e\u0434\u0443 \u0440\u0430\u0431\u043e\u0442\u044b", [
      { p: "project/ops/JOURNAL.md", note: "\u0436\u0443\u0440\u043d\u0430\u043b \u043a\u0440\u0443\u0433\u043e\u0432" },
      { p: "project/ops/VALUE.md", note: "\u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043a\u0430 \u0438 \u0446\u0435\u043d\u043d\u043e\u0441\u0442\u044c \u043f\u043e \u0437\u0430\u043a\u0440\u044b\u0442\u044b\u043c \u0446\u0435\u043b\u044f\u043c" },
      { p: "project/ops/ROADMAP.md", note: "\u043a\u0430\u0440\u0442\u0430 \u0446\u0435\u043b\u0435\u0439 \u0438 \u0438\u0445 \u0441\u043e\u0441\u0442\u043e\u044f\u043d\u0438\u0435" },
      { p: "project/goals", note: "\u0446\u0435\u043b\u0438: \u043e\u0431\u0440\u0430\u0437, \u043a\u0440\u0443\u0433\u0438, \u0432\u0435\u0440\u0434\u0438\u043a\u0442\u044b" },
      { p: "project/cards", note: "\u043c\u0430\u0442\u0435\u0440\u0438\u0430\u043b, \u0440\u043e\u0436\u0434\u0451\u043d\u043d\u044b\u0439 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430\u043c\u0438" },
      { p: "project/experience", note: "\u043e\u043f\u044b\u0442: \u0444\u0430\u043a\u0442\u044b \u0441\u0440\u0435\u0434\u044b" },
      { p: ".devtool/features", note: "\u0434\u043e\u0441\u043a\u0430: \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438" }
    ]),
    kind("data", "\u041f\u043e\u0441\u0442\u043e\u044f\u043d\u043d\u044b\u0435 \u0434\u0430\u043d\u043d\u044b\u0435", "\u0437\u0430\u0434\u0430\u043d\u043e \u043e\u0434\u0438\u043d \u0440\u0430\u0437, \u0434\u0430\u043b\u044c\u0448\u0435 \u0442\u043e\u043b\u044c\u043a\u043e \u0447\u0438\u0442\u0430\u0435\u0442\u0441\u044f", [
      { p: "project/brief", note: "\u044f\u043a\u043e\u0440\u044c: \u0447\u0442\u043e \u0441\u043a\u0430\u0437\u0430\u043b \u0447\u0435\u043b\u043e\u0432\u0435\u043a \u0434\u043e \u043f\u0435\u0440\u0432\u043e\u0439 \u0446\u0435\u043b\u0438" },
      { p: "project/VARS", note: "\u0440\u0435\u0448\u0451\u043d\u043d\u044b\u0435 \u0432\u0435\u043b\u0438\u0447\u0438\u043d\u044b \u0438 \u0434\u043e\u0441\u0442\u0443\u043f\u044b" },
      { p: "project/reference", note: "\u0441\u043f\u0440\u0430\u0432\u043e\u0447\u043d\u044b\u0435 \u043c\u0430\u0442\u0435\u0440\u0438\u0430\u043b\u044b" },
      { p: "project/design-system", note: "\u0434\u0438\u0437\u0430\u0439\u043d-\u0441\u0438\u0441\u0442\u0435\u043c\u0430" }
    ]),
    kind("free", "\u0421\u043e\u0434\u0435\u0440\u0436\u0438\u043c\u043e\u0435 \u043f\u0440\u043e\u0435\u043a\u0442\u0430", "\u0441\u0430\u043c \u043f\u0440\u043e\u0434\u0443\u043a\u0442 — \u0443 \u043a\u0430\u0436\u0434\u043e\u0433\u043e \u043f\u0440\u043e\u0435\u043a\u0442\u0430 \u0441\u0432\u043e\u0439", [
      { p: "project/mockups", note: "\u043c\u0430\u043a\u0435\u0442\u044b \u0438 \u043a\u0430\u0440\u0442\u0430 \u0441\u0430\u0439\u0442\u0430 (SITEMAP.md)" },
      { p: "project/theme", note: "\u0442\u0435\u043c\u0430 \u0441\u0430\u0439\u0442\u0430" },
      { p: "project/prompts", note: "\u043f\u0440\u043e\u043c\u043f\u0442\u044b \u0441\u0442\u0440\u0430\u043d\u0438\u0446" },
      { p: "project/docs", note: "\u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f \u0434\u043b\u044f \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u0430" }
    ])
  ];

  const settingsFiles = ["PROJECT.md", "CONFIG.md", "SETUP.md", "ROUTE.md", "SITE.md", "JOURNAL.md", "VALUE.md", "ROADMAP.md"]
    .map((name) => {
      const rel = path.join("project", ["JOURNAL.md", "VALUE.md", "ROADMAP.md"].includes(name) ? "ops" : "config", name);
      const node = rootNode(workspaceDir, rel);
      return { name, rel: rel.replace(/\\/g, "/"), exists: node.exists, size: node.size || 0 };
    });

  return { groups, projectKinds, settingsFiles };
}

// ---- payload ----

/** UI locales: every `locales/<lang>.json` next to this server (add a language = drop a file).
 *  `en` is the canonical default; a missing/unreadable file is skipped, never fatal. */
export function loadLocales() {
  const dir = path.join(PLUGIN_DIR, "locales");
  const locales = {};
  if (typeof globalThis !== "undefined" && globalThis.__FORMA_EMBEDDED_LOCALES__) {
    for (const [lang, dict] of Object.entries(globalThis.__FORMA_EMBEDDED_LOCALES__)) {
      if (dict && typeof dict === "object" && !Array.isArray(dict)) locales[lang] = dict;
    }
  }
  let names = [];
  try { names = fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort(); } catch { names = []; }
  for (const name of names) {
    const lang = name.slice(0, -".json".length);
    if (!/^[a-zA-Z0-9_-]+$/.test(lang)) continue;
    try {
      const dict = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"));
      if (dict && typeof dict === "object" && !Array.isArray(dict)) locales[lang] = dict;
    } catch {}
  }
  const localeList = Object.keys(locales).sort((a, b) => (a === "en" ? -1 : b === "en" ? 1 : a.localeCompare(b)));
  return { locales, localeList, defaultLocale: locales.en ? "en" : (localeList[0] || "en") };
}

export function detectProjectLang(ws, locales) {
  if (!ws) return null;
  const available = locales || {};
  try {
    const md = fs.readFileSync(path.join(ws, "project", "config", "PROJECT.md"), "utf8");
    const line = md.split(/\r?\n/).find((l) => l.includes("k:language"));
    if (line) {
      const idx = line.indexOf(":");
      const val = (idx >= 0 ? line.slice(idx + 1) : line).toLowerCase();
      if (/\u0440\u0443\u0441|\bru\b|russian/.test(val) && available.ru) return "ru";
      if (/\benglish\b|\ben\b|\u0430\u043d\u0433\u043b/.test(val) && available.en) return "en";
      for (const code of Object.keys(available)) {
        if (new RegExp("\\b" + escapeRe(code) + "\\b", "i").test(val)) return code;
      }
    }
  } catch {}
  try {
    const man = JSON.parse(fs.readFileSync(path.join(ws, ".forma", "install-manifest.json"), "utf8"));
    if (man && typeof man.lang === "string" && available[man.lang]) return man.lang;
  } catch {}
  return null;
}

export function localesPayloadFields(ws) {
  const base = loadLocales();
  const proj = detectProjectLang(ws, base.locales);
  const defaultLocale = proj && base.locales[proj] ? proj : base.defaultLocale;
  return { locales: base.locales, localeList: base.localeList, defaultLocale };
}

// Signature-keyed payload cache: rebuild only when the board signature
// changes. poll_sync already computes the signature, so repeated polls with
// an unchanged board are served from memory instead of re-reading ~75 files.
const payloadCache = new Map();
export function clearPayloadCache() { payloadCache.clear(); }

export function buildPayload(ws, signature) {
  const sig = signature || getBoardSignature(ws);
  const hit = payloadCache.get(ws);
  if (hit && hit.signature === sig) return hit.payload;
  const payload = buildPayloadFresh(ws, sig);
  payloadCache.set(ws, { signature: sig, payload });
  return payload;
}

function buildPayloadFresh(ws, signature) {
  const board = loadBoard(ws);
  const project = loadProject(ws);
  const journal = loadJournal(ws);
  const structure = buildStructure(ws);
  const interview = loadInterview(ws);
  const interviewCatalog = loadInterviewCatalog(ws);
  const docs = loadDocsBooks(ws, { includeText: false });
  const goals = mergeGoals(project.goals, board.stats.goalAgg);
  const goalsTree = loadGoalsTree(ws, board.stats);
  const epics = mergeEpics(project.epics, board.stats.epics);
  const stats = {
    ...board.stats,
    goals,
    epics,
    epicCount: board.stats.epics.length,
    thresholds: project.thresholds
  };
  delete stats.goalAgg;
  const archivist = loadArchivistStatus(ws);
  const waves = loadWavesStatus(ws, board.cards);
  const helpers = loadHelpersStatus(ws);
  const sections = loadSectionsStatus(ws, { boardCards: board.cards, project, waves, archivist });
  const brokerHealth = loadBrokerHealth(ws);
  return {
    workspace: ws,
    pluginVersion: PLUGIN_VERSION,
    hasBoard: board.hasBoard,
    needsMessage: false,
    signature: signature || getBoardSignature(ws),
    stats,
    project: { ...project, goals, epics },
    goalsTree,
    journal,
    structure,
    // texts by tab are loaded on demand (`read_text`): the poll payload must stay far below the 1 MiB host cap
    interview: interview.map((f) => ({ name: f.name })),
    interviewCatalog,
    docs,
    cards: board.cards,
    roleUsage: roleUsageOf(ws),
    boardExtras: loadBoardExtras(ws),
    broker: { rows: stats.brokerRows || [], file: "project/config/models.json", index: loadBrokerIndex(ws), health: brokerHealth },
    archivist,
    helpers,
    waves,
    sections,
    ...localesPayloadFields(ws),
    updatedAt: new Date().toISOString()
  };
}
