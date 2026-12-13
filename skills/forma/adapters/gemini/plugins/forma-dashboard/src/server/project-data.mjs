import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { PLUGIN_DIR } from "./config.mjs";

// ---- project config, goals, journal ----

export const PROJECT_FILES = ["project/config/PROJECT.md", "PROJECT.md"];
export const JOURNAL_FILES = ["project/ops/JOURNAL.md", "JOURNAL.md"];

export function statPart(p, label) {
  try {
    const st = fs.statSync(p);
    return `${label}:${st.mtimeMs}:${st.size}`;
  } catch {
    return "";
  }
}

export function getBoardSignature(workspaceDir) {
  if (!workspaceDir) return "none";
  const featuresDir = path.join(workspaceDir, ".devtool", "features");
  if (!fs.existsSync(featuresDir)) return "missing";
  const parts = [];
  for (const sub of ["", "done"]) {
    const dir = path.join(featuresDir, sub);
    if (!fs.existsSync(dir)) continue;
    let files = [];
    try { files = fs.readdirSync(dir).filter((f) => f.startsWith("card-") && f.endsWith(".md")).sort(); } catch { continue; }
    for (const f of files) {
      parts.push(statPart(path.join(dir, f), sub ? `done/${f}` : f) || f);
    }
  }
  for (const rel of [
    ...PROJECT_FILES, ...JOURNAL_FILES,
    "project/goals", "project/brief", "project/docs", "project/docs/_toc.json", ".forma/manual", ".forma/manual/_toc.json", "project/config",
    "project/config/models.json",
    ".forma/living/broker-index.json",
    ".forma/living/archivist-queue.json",
    ".forma/living/archivist-drafts",
    "project/ops", "project/cards", "AGENTS.md"
  ]) {
    const part = statPart(path.join(workspaceDir, rel), rel);
    if (part) parts.push(part);
  }
  // a locale added/changed next to the server must also wake the poll (the switcher learns it without a restart)
  try {
    const locDir = path.join(PLUGIN_DIR, "locales");
    for (const f of fs.readdirSync(locDir).filter((x) => x.endsWith(".json")).sort()) {
      parts.push(statPart(path.join(locDir, f), `locales/${f}`) || `locales/${f}`);
    }
  } catch {}
  return crypto.createHash("sha1").update(parts.join("|")).digest("hex").slice(0, 20);
}

export function readFirstExisting(workspaceDir, rels) {
  for (const rel of rels) {
    try {
      const p = path.join(workspaceDir, rel);
      if (fs.existsSync(p) && fs.statSync(p).isFile()) return { name: rel, content: fs.readFileSync(p, "utf8") };
    } catch {}
  }
  return null;
}

export function tableNumber(text, anchor, labelRe) {
  const anchored = new RegExp("\\|[^|\\n]*<!--\\s*k:" + anchor + "\\s*-->[^|\\n]*\\|\\s*(\\d+)");
  const m = text.match(anchored);
  if (m) return +m[1];
  for (const l of text.split(/\r?\n/)) {
    if (!l.startsWith("|")) continue;
    const cells = l.split("|").map((s) => s.trim());
    if (cells.length >= 3 && labelRe.test(cells[1])) {
      const n = (cells[2].match(/^\d+/) || [])[0];
      if (n) return +n;
    }
  }
  return null;
}

export function parseEpics(text) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => /<!--\s*k:epics\s*-->/.test(l));
  if (start < 0) return [];
  const out = [];
  let inTable = false;
  for (let i = start + 1; i < lines.length; i++) {
    const l = lines[i];
    if (l.startsWith("|")) {
      inTable = true;
      const cells = l.split("|").map((s) => s.trim());
      if (cells.length >= 4) {
        const code = cells[1].replace(/`/g, "");
        if (/^[a-z][a-z0-9-]*$/i.test(code) && !/^code$/i.test(code) && !/^\u043a\u043e\u0434/i.test(code)) {
          out.push({ code: code.toLowerCase(), name: cells[2], purpose: cells[3] || "" });
        }
      }
    } else if (inTable || /^#/.test(l)) {
      break;
    }
  }
  return out;
}

export function loadGoals(workspaceDir) {
  const out = [];
  try {
    const dir = path.join(workspaceDir, "project", "goals");
    if (!fs.existsSync(dir)) return out;
    for (const d of fs.readdirSync(dir).sort()) {
      try {
        const f = path.join(dir, d, "GOAL.md");
        if (!fs.existsSync(f) || !fs.statSync(f).isFile()) continue;
        const t = fs.readFileSync(f, "utf8");
        const title = (t.match(/^#\s+(.+)$/m) || [null, d])[1].trim();
        const labelM = t.match(/\*\*\u041c\u0435\u0442\u043a\u0430 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a\*\*\s*:\s*`?([a-z0-9-]+)`?/i) || t.match(/^label\s*:\s*`?([a-z0-9-]+)`?/im);
        const kindM = t.match(/\*\*\u0412\u0438\u0434\*\*\s*:\s*`([a-z0-9-]+)`/i);
        const imageM = t.match(/\*\*\u041e\u0431\u0440\u0430\u0437 \u0432 \u044d\u0442\u043e\u043c \u043f\u0440\u043e\u0435\u043a\u0442\u0435\*\*\s*:\s*([^\n]+)/i);
        const label = labelM ? labelM[1] : (d.match(/^goal-[0-9]+/) || [d])[0];
        out.push({
          code: d,
          label,
          title,
          kind: kindM ? kindM[1] : "",
          image: imageM ? imageM[1].trim().slice(0, 300) : "",
          draft: /^\s*draft:\s*true\s*$/im.test(t)
        });
      } catch {}
    }
  } catch {}
  return out;
}

export function parseTemplateMeta(text) {
  const out = { name: "—", source: "—", status: "none", route: "project/config/ROUTE.md" };
  if (!text) return out;
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => /<!--\s*k:template\s*-->/.test(l));
  if (start < 0) return out;
  let inTable = false;
  for (let i = start + 1; i < lines.length; i++) {
    const l = lines[i];
    if (l.startsWith("|")) {
      inTable = true;
      const cells = l.split("|").map((s) => s.trim());
      if (cells.length >= 3) {
        const keyCell = cells[1];
        const valCell = cells[2].replace(/`/g, "").trim();
        if (/<!--\s*k:name\s*-->|^\u0438\u043c\u044f\b|^name\b/i.test(keyCell) && valCell) out.name = valCell;
        else if (/<!--\s*k:source\s*-->|^\u0438\u0441\u0442\u043e\u0447\u043d\u0438\u043a\b|^source\b/i.test(keyCell) && valCell) out.source = valCell;
        else if (/<!--\s*k:status\s*-->|^\u0441\u0442\u0430\u0442\u0443\u0441\b|^status\b/i.test(keyCell) && valCell) out.status = valCell;
        else if (/^\u043c\u0430\u0440\u0448\u0440\u0443\u0442\b|^route\b/i.test(keyCell) && valCell) out.route = valCell;
      }
    } else if (inTable || /^#/.test(l) || /<!--\s*k:epics\s*-->/.test(l)) {
      if (inTable) break;
    }
  }
  return out;
}

export function loadProject(workspaceDir) {
  const out = {
    file: "",
    thresholds: { attempts: null, volume: null },
    template: { name: "—", source: "—", status: "none", route: "project/config/ROUTE.md" },
    epics: [],
    goals: []
  };
  if (!workspaceDir) return out;
  out.goals = loadGoals(workspaceDir);
  const file = readFirstExisting(workspaceDir, PROJECT_FILES);
  if (!file) return out;
  out.file = file.name;
  out.thresholds.attempts = tableNumber(file.content, "attempts", /\u043f\u043e\u043f\u044b\u0442\u043e\u043a|attempts/i);
  out.thresholds.volume = tableNumber(file.content, "volume", /\u043e\u0431\u044a\u0451\u043c|\u043e\u0431\u044a\u0435\u043c|volume/i);
  out.template = parseTemplateMeta(file.content);
  out.epics = parseEpics(file.content);
  return out;
}

export function mergeEpics(projectEpics, cardEpics) {
  const byName = new Map(cardEpics.map((e) => [e.epic, e]));
  const list = projectEpics.map((e) => {
    const s = byName.get(e.name) || {};
    byName.delete(e.name);
    const count = s.count || 0;
    const done = (s.byStatus && s.byStatus.done) || 0;
    return {
      code: e.code, epic: e.name, name: e.name, purpose: e.purpose,
      count, done, attempts: s.attempts || 0, tokens: s.tokens || 0, cache: s.cache || 0,
      pct: count ? Math.round((done / count) * 100) : 0
    };
  });
  for (const s of byName.values()) list.push({ ...s, name: s.epic, code: "", purpose: "" });
  return list.sort((a, b) => a.epic.localeCompare(b.epic, "ru"));
}

export function mergeGoals(projectGoals, goalAgg) {
  const used = new Set();
  const list = projectGoals.map((g) => {
    const s = goalAgg.get(g.label) || {};
    used.add(g.label);
    const count = s.cards || 0;
    const done = s.done || 0;
    return { ...g, cards: count, done, attempts: s.attempts || 0, tokens: s.tokens || 0, pct: count ? Math.round((done / count) * 100) : 0 };
  });
  for (const [label, s] of goalAgg) {
    if (used.has(label)) continue;
    list.push({ code: label, label, title: label, kind: "", image: "", draft: false, cards: s.cards, done: s.done, attempts: s.attempts, tokens: s.tokens, pct: s.cards ? Math.round((s.done / s.cards) * 100) : 0 });
  }
  return list.sort((a, b) => a.code.localeCompare(b.code, "ru"));
}

export function loadJournal(workspaceDir) {
  const out = { file: "", cycles: [], total: 0 };
  if (!workspaceDir) return out;
  const file = readFirstExisting(workspaceDir, JOURNAL_FILES);
  if (!file) return out;
  out.file = file.name;
  const text = file.content;
  const re = /^##\s+(?:\u041a\u0440\u0443\u0433|Cycle)\s+(\d+)\s*(?:·|—|-)?\s*(.*)$/gm;
  const matches = [];
  let m;
  while ((m = re.exec(text))) matches.push({ n: +m[1], head: m[2].trim(), index: m.index, end: m.index + m[0].length });
  out.total = matches.length;
  const cycles = matches.map((hit, i) => {
    const bodyEnd = i + 1 < matches.length ? matches[i + 1].index : text.length;
    const body = text.slice(hit.end, bodyEnd);
    const date = (hit.head.match(/\d{4}-\d{2}-\d{2}/) || [])[0] || "";
    const epic = (hit.head.match(/\u044d\u043f\u0438\u043a\w*\s+(\d+)/i) || [])[1] || "";
    const epicName = (hit.head.match(/«([^»]+)»/) || [])[1] || "";
    const rawTitle = hit.head.replace(/\d{4}-\d{2}-\d{2}/, "").replace(/\u044d\u043f\u0438\u043a\w*\s+\d+\s*/i, "").replace(/^[·—\-\s]+|[·—\-\s]+$/g, "").trim();
    const title = /\u0412\u0435\u0440\u0434\u0438\u043a\u0442|Reached|reached/i.test(rawTitle) || rawTitle.length > 90 ? "" : rawTitle;
    const result = (body.match(/\*\*(?:\u0418\u0442\u043e\u0433|Result|Outcome):?\*\*:?\s*([^\n]+)/) || [])[1] || "";
    const goal = (body.match(/\*\*(?:\u0426\u0435\u043b\u044c \u043a\u0440\u0443\u0433\u0430|Goal):?\*\*:?\s*([^\n]+)/) || [])[1] || "";
    return { n: hit.n, date, epic: epic ? Number(epic) : null, epicName, title: title || epicName, result: result.slice(0, 240), goal: goal.slice(0, 200) };
  }).sort((a, b) => b.n - a.n);
  out.cycles = cycles.slice(0, 12);
  return out;
}

// ---- interview, docs ----

export const INTERVIEW_DIR = "project/brief";

export function loadInterview(workspaceDir) {
  if (!workspaceDir) return [];
  const out = [];
  const dir = path.join(workspaceDir, INTERVIEW_DIR);
  const order = ["README.md", "idea.md", "interview.md", "picture.md", "landing-prompt.md"];
  try {
    if (fs.existsSync(dir) && fs.statSync(dir).isDirectory()) {
      const files = fs.readdirSync(dir).filter((f) => f.endsWith(".md"));
      const sorted = [...new Set([...order.filter((f) => files.includes(f)), ...files.sort()])];
      for (const f of sorted) {
        try { out.push({ name: `${INTERVIEW_DIR}/${f}`, content: fs.readFileSync(path.join(dir, f), "utf8") }); } catch {}
      }
      if (out.length) return out;
    }
  } catch {}
  for (const rel of ["project/brief.md", ".devtool/brief.md", "PROJECT.md", "GOAL.md"]) {
    try {
      const p = path.join(workspaceDir, rel);
      if (fs.existsSync(p) && fs.statSync(p).isFile()) out.push({ name: rel, content: fs.readFileSync(p, "utf8") });
    } catch {}
  }
  return out;
}

export function walkMd(dir, base, out) {
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    if (e.name.startsWith(".")) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walkMd(full, base, out);
    else if (e.name.endsWith(".md")) out.push(path.relative(base, full).split(path.sep).join("/"));
  }
  return out;
}

export function tocPages(items, trail, out) {
  for (const item of items || []) {
    if (item.items) tocPages(item.items, [...trail, item.title], out);
    else if (item.page) out.push({ page: item.page, trail: [...trail, item.title] });
  }
  return out;
}

export function tocTitle(t) {
  if (!t) return "";
  if (typeof t === "string") return t;
  return t.ru || t.en || "";
}

export function loadDocs(workspaceDir) {
  if (!workspaceDir) return [];
  const out = [];
  const root = path.join(workspaceDir, "project", "docs");
  if (!fs.existsSync(root)) return out;
  const pages = new Map();
  let toc = null;
  try { toc = JSON.parse(fs.readFileSync(path.join(root, "_toc.json"), "utf8")); } catch {}
  const ordered = toc ? tocPages(toc.items, [], []) : [];
  const read = (rel, titleTrail) => {
    try {
      const abs = path.join(root, rel);
      if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) return;
      pages.set(rel, {
        name: `project/docs/${rel}`,
        title: (titleTrail || []).map(tocTitle).filter(Boolean).slice(-1)[0] || rel,
        trail: (titleTrail || []).map(tocTitle).filter(Boolean),
        content: fs.readFileSync(abs, "utf8")
      });
    } catch {}
  };
  for (const p of ordered) read(p.page, p.trail);
  for (const rel of walkMd(root, root, []).sort()) if (!pages.has(rel)) read(rel, []);
  for (const v of pages.values()) out.push(v);
  return out;
}

function safeDocPath(baseDir, rel) {
  const base = path.resolve(baseDir);
  const abs = path.resolve(base, String(rel || ""));
  if (abs !== base && !abs.startsWith(base + path.sep)) return null;
  return abs;
}

function walkDocToc(items, trail, onLeaf) {
  for (const item of items || []) {
    if (!item || typeof item !== "object") continue;
    if (Array.isArray(item.items)) {
      walkDocToc(item.items, [...trail, item.title], onLeaf);
    } else if (item.page) {
      onLeaf(item, trail);
    }
  }
}

function synthFallbackToc(rootDir) {
  const files = walkMd(rootDir, rootDir, []).sort();
  if (!files.length) return { title: { key: "docs.title.project" }, items: [] };
  const groups = new Map();
  const top = [];
  for (const rel of files) {
    const slash = rel.indexOf("/");
    if (slash === -1) {
      top.push({ title: rel.replace(/\.md$/i, ""), page: rel });
    } else {
      const dir = rel.slice(0, slash);
      if (!groups.has(dir)) groups.set(dir, []);
      groups.get(dir).push({ title: rel.slice(slash + 1).replace(/\.md$/i, ""), page: rel });
    }
  }
  const items = [];
  for (const [dir, children] of groups.entries()) {
    if (children.length === 1 && children[0].page === `${dir}/README.md`) {
      items.push({ title: dir, page: children[0].page });
    } else {
      items.push({ title: dir, items: children });
    }
  }
  return { title: { key: "docs.title.project" }, items: [...items, ...top] };
}

function readJsonSafe(file) {
  try {
    return { ok: true, data: JSON.parse(fs.readFileSync(file, "utf8")) };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : String(err) };
  }
}

export function buildProjectBook(workspaceDir, opts = {}) {
  const id = "project";
  const fallbackTitle = { key: "docs.title.project" };
  if (!workspaceDir) return { id, title: fallbackTitle, toc: null, pages: {}, unlisted: [] };
  const root = path.join(workspaceDir, "project", "docs");
  if (!fs.existsSync(root)) return { id, title: fallbackTitle, toc: null, pages: {}, unlisted: [] };

  const tocFile = path.join(root, "_toc.json");
  let toc = null;
  if (fs.existsSync(tocFile)) {
    const parsed = readJsonSafe(tocFile);
    if (!parsed.ok) return { id, title: fallbackTitle, toc: null, pages: {}, unlisted: [], error: `project/docs/_toc.json: ${parsed.error}` };
    toc = parsed.data;
    if (toc && Array.isArray(toc.items)) {
      const prefixSub = (arr, sec) => arr.map((sub) => {
        if (!sub || typeof sub !== "object") return sub;
        const c = { ...sub };
        if (typeof c.page === "string" && !c.page.startsWith(sec + "/")) c.page = `${sec}/${c.page.replace(/^\/+/, "")}`;
        if (Array.isArray(c.items)) c.items = prefixSub(c.items, sec);
        return c;
      });
      toc = {
        ...toc,
        items: toc.items.map((item) => {
          if (!item || typeof item !== "object" || Array.isArray(item.items) || !item.page) return item;
          const sec = String(item.page).split("/")[0];
          const secTocPath = safeDocPath(root, `${sec}/_toc.json`);
          if (!secTocPath || !fs.existsSync(secTocPath)) return item;
          const sub = readJsonSafe(secTocPath);
          if (!sub.ok || !sub.data || !Array.isArray(sub.data.items) || !sub.data.items.length) return item;
          return { title: item.title || sub.data.title || sec, items: prefixSub(sub.data.items, sec) };
        })
      };
    }
  } else {
    toc = synthFallbackToc(root);
  }

  const pages = {};
  const referenced = new Set();
  walkDocToc(toc.items || [], [], (item, trail) => {
    referenced.add(item.page);
    const abs = safeDocPath(root, item.page);
    const exists = !!(abs && fs.existsSync(abs) && fs.statSync(abs).isFile());
    const rec = { page: item.page, title: item.title, breadcrumbs: [...trail, item.title] };
    if (!exists) rec.missing = true;
    else if (opts.includeText && (!opts.page || opts.page === item.page)) {
      try { rec.text = fs.readFileSync(abs, "utf8"); } catch {}
    }
    pages[item.page] = rec;
  });

  const unlisted = walkMd(root, root, []).filter((p) => p !== "_toc.json" && !referenced.has(p)).sort();
  for (const rel of unlisted) {
    if (!pages[rel]) {
      pages[rel] = { page: rel, title: rel, breadcrumbs: [rel], unlisted: true };
    }
  }
  return { id, title: toc.title || fallbackTitle, toc, pages, unlisted };
}

export function buildManualBook(workspaceDir, opts = {}) {
  const id = ".forma/manual";
  const fallbackTitle = { key: "docs.title.manual" };
  if (!workspaceDir) return { id, title: fallbackTitle, toc: null, langs: [], pages: {}, unlisted: {} };
  const root = path.join(workspaceDir, ".forma", "manual");
  if (!fs.existsSync(root)) return { id, title: fallbackTitle, toc: null, langs: [], pages: {}, unlisted: {} };

  let langs = [];
  try {
    langs = fs.readdirSync(root, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith("."))
      .map((e) => e.name)
      .sort();
  } catch {}
  const emptyMap = () => Object.fromEntries(langs.map((l) => [l, {}]));
  const emptyArrMap = () => Object.fromEntries(langs.map((l) => [l, []]));

  const tocFile = path.join(root, "_toc.json");
  if (!fs.existsSync(tocFile)) {
    return { id, title: fallbackTitle, toc: null, langs, pages: emptyMap(), unlisted: emptyArrMap(), error: ".forma/manual/_toc.json not found" };
  }
  const parsed = readJsonSafe(tocFile);
  if (!parsed.ok) {
    return { id, title: fallbackTitle, toc: null, langs, pages: emptyMap(), unlisted: emptyArrMap(), error: `.forma/manual/_toc.json: ${parsed.error}` };
  }
  const toc = parsed.data;
  const pages = emptyMap();
  const referenced = new Set();

  walkDocToc(toc.items || [], [], (item, trail) => {
    referenced.add(item.page);
    for (const lang of langs) {
      const abs = safeDocPath(path.join(root, lang), item.page);
      const exists = !!(abs && fs.existsSync(abs) && fs.statSync(abs).isFile());
      const rec = { page: item.page, title: item.title, breadcrumbs: [...trail, item.title] };
      if (!exists) rec.missing = true;
      else if (opts.includeText && (!opts.lang || opts.lang === lang) && (!opts.page || opts.page === item.page)) {
        try { rec.text = fs.readFileSync(abs, "utf8"); } catch {}
      }
      pages[lang][item.page] = rec;
    }
  });

  const unlisted = {};
  for (const lang of langs) {
    const langDir = path.join(root, lang);
    const list = walkMd(langDir, langDir, []).filter((p) => !referenced.has(p)).sort();
    unlisted[lang] = list;
    for (const rel of list) {
      if (!pages[lang][rel]) {
        pages[lang][rel] = { page: rel, title: rel, breadcrumbs: [rel], unlisted: true };
      }
    }
  }
  return { id, title: toc.title || fallbackTitle, toc, langs, pages, unlisted };
}

export function buildDraftsBook(workspaceDir, opts = {}) {
  const id = ".forma/living/archivist-drafts";
  const fallbackTitle = { en: "Archivist drafts", ru: "\u0427\u0435\u0440\u043d\u043e\u0432\u0438\u043a\u0438 \u0410\u0440\u0445\u0438\u0432\u0430\u0440\u0438\u0443\u0441\u0430" };
  if (!workspaceDir) return null;
  const root = path.join(workspaceDir, ".forma", "living", "archivist-drafts");
  if (!fs.existsSync(root)) return null;
  const mdFiles = walkMd(root, root, []);
  if (!mdFiles.length) return null;
  const toc = synthFallbackToc(root);
  const pages = {};
  walkDocToc(toc.items || [], [], (item, trail) => {
    const abs = safeDocPath(root, item.page);
    const exists = !!(abs && fs.existsSync(abs) && fs.statSync(abs).isFile());
    const rec = { page: item.page, title: item.title, breadcrumbs: [...trail, item.title] };
    if (!exists) rec.missing = true;
    else if (opts.includeText && (!opts.page || opts.page === item.page)) {
      try { rec.text = fs.readFileSync(abs, "utf8"); } catch {}
    }
    pages[item.page] = rec;
  });
  return { id, title: fallbackTitle, toc, pages, unlisted: [] };
}

export function loadDocsBooks(workspaceDir, opts = {}) {
  const books = [buildProjectBook(workspaceDir, opts), buildManualBook(workspaceDir, opts)];
  const drafts = buildDraftsBook(workspaceDir, opts);
  if (drafts) books.push(drafts);
  return { books };
}

export function readDocPage(workspaceDir, { book = "project", lang = "", page = "" } = {}) {
  if (!workspaceDir || !page) return { book, lang: lang || null, page, text: "", error: "Missing page" };
  const isManual = book === ".forma/manual";
  const isDrafts = book === ".forma/living/archivist-drafts";
  const baseDir = isManual
    ? path.join(workspaceDir, ".forma", "manual", String(lang || ""))
    : (isDrafts
      ? path.join(workspaceDir, ".forma", "living", "archivist-drafts")
      : path.join(workspaceDir, "project", "docs"));
  const abs = safeDocPath(baseDir, page);
  if (!abs || !fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
    return { book, lang: isManual ? lang : null, page, text: "", error: `File not found: ${page}` };
  }
  let text = "";
  try { text = fs.readFileSync(abs, "utf8"); } catch (err) {
    return { book, lang: isManual ? lang : null, page, text: "", error: err && err.message ? err.message : String(err) };
  }
  const index = isManual
    ? buildManualBook(workspaceDir)
    : (isDrafts ? (buildDraftsBook(workspaceDir) || { id: ".forma/living/archivist-drafts", pages: {} }) : buildProjectBook(workspaceDir));
  const pages = isManual ? (index.pages[lang] || {}) : (index.pages || {});
  const meta = pages[page] || { page, title: page, breadcrumbs: [page] };
  return {
    book: index.id,
    lang: isManual ? lang : null,
    page,
    title: meta.title,
    breadcrumbs: meta.breadcrumbs || [page],
    text
  };
}

function docTitleText(title, lang) {
  if (title && typeof title === "object") return title[lang] || title.ru || title.en || title.key || "";
  return title == null ? "" : String(title);
}

function makeSnippet(text, needle) {
  const src = String(text || "");
  const idx = src.toLowerCase().indexOf(needle);
  if (idx === -1) return "";
  const start = Math.max(0, idx - 50);
  const end = Math.min(src.length, idx + needle.length + 90);
  return (start > 0 ? "…" : "") + src.slice(start, end).replace(/\s+/g, " ").trim() + (end < src.length ? "…" : "");
}

export function searchDocPages(workspaceDir, { book = "project", lang = "", q = "" } = {}) {
  const needle = String(q || "").trim().toLowerCase();
  if (!workspaceDir || !needle) return [];
  const isManual = book === ".forma/manual";
  const index = isManual ? buildManualBook(workspaceDir) : buildProjectBook(workspaceDir);
  const useLang = isManual ? (lang || (index.langs && index.langs[0]) || "ru") : null;
  const pages = isManual ? (index.pages[useLang] || {}) : (index.pages || {});
  const baseDir = isManual
    ? path.join(workspaceDir, ".forma", "manual", useLang)
    : path.join(workspaceDir, "project", "docs");
  const out = [];
  for (const p of Object.values(pages)) {
    if (p.missing) continue;
    const titleStr = docTitleText(p.title, useLang || "ru");
    const titleMatch = titleStr.toLowerCase().includes(needle) || p.page.toLowerCase().includes(needle);
    let snippet = "";
    let bodyMatch = false;
    const abs = safeDocPath(baseDir, p.page);
    if (abs && fs.existsSync(abs)) {
      try {
        const text = fs.readFileSync(abs, "utf8");
        if (text.toLowerCase().includes(needle)) {
          bodyMatch = true;
          snippet = makeSnippet(text, needle);
        }
      } catch {}
    }
    if (titleMatch || bodyMatch) {
      out.push({ page: p.page, title: p.title, breadcrumbs: p.breadcrumbs || [], snippet });
      if (out.length >= 30) break;
    }
  }
  return out;
}

export function loadTemplateData(workspaceDir) {
  const proj = loadProject(workspaceDir);
  const goal = (proj.goals || []).find((g) => g.code === "goal-template" || g.label === "goal-template" || g.kind === "template") || null;

  let routeExists = false;
  let routeContent = "";
  const routeRel = "project/config/ROUTE.md";
  if (workspaceDir) {
    const absRoute = path.join(workspaceDir, routeRel);
    try {
      if (fs.existsSync(absRoute) && fs.statSync(absRoute).isFile()) {
        routeExists = true;
        routeContent = fs.readFileSync(absRoute, "utf8").slice(0, 12000);
      }
    } catch {}
  }

  const experience = [];
  if (workspaceDir) {
    const expDir = path.join(workspaceDir, "project", "experience");
    try {
      if (fs.existsSync(expDir) && fs.statSync(expDir).isDirectory()) {
        const files = fs.readdirSync(expDir).filter((f) => f.endsWith(".md") && f.toLowerCase() !== "readme.md").sort();
        for (const f of files) {
          let title = f.replace(/\.md$/i, "");
          try {
            const head = fs.readFileSync(path.join(expDir, f), "utf8").slice(0, 400);
            const h1 = head.match(/^#\s+(.+)$/m);
            if (h1) title = h1[1].trim();
          } catch {}
          experience.push({ file: `project/experience/${f}`, name: f, title });
        }
      }
    } catch {}
  }

  const templateDocs = [];
  if (workspaceDir) {
    const pBook = buildProjectBook(workspaceDir, { includeText: false });
    for (const [pg, rec] of Object.entries(pBook.pages || {})) {
      if (pg.startsWith("10-template/") && !rec.missing) {
        templateDocs.push({ page: pg, title: tocTitle(rec.title) || pg });
      }
    }
  }

  let protocolVersion = "";
  let hasProtocolRepo = false;
  let hasAntigravityMirror = false;
  if (workspaceDir) {
    try {
      const pPkg = path.join(workspaceDir, ".forma", "protocol", "package.json");
      if (fs.existsSync(pPkg)) {
        hasProtocolRepo = true;
        protocolVersion = JSON.parse(fs.readFileSync(pPkg, "utf8")).version || "";
      }
    } catch {}
    try {
      hasAntigravityMirror = fs.existsSync(path.join(workspaceDir, "project", "antigravity-app", "server.mjs"));
    } catch {}
  }

  return {
    meta: proj.template,
    goal,
    routeFile: routeRel,
    routeExists,
    routeContent,
    experience,
    templateDocs,
    protocol: {
      hasRepo: hasProtocolRepo,
      version: protocolVersion,
      hasAntigravityMirror,
      pluginDir: PLUGIN_DIR
    }
  };
}

