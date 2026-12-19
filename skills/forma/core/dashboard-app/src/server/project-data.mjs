import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { PLUGIN_DIR } from "./config.mjs";
import { loadBoard } from "./card-parser.mjs";

// ---- project config, goals, journal ----

export const PROJECT_FILES = ["project/config/PROJECT.md", "PROJECT.md"];
export const JOURNAL_FILES = ["project/ops/JOURNAL.md", "JOURNAL.md"];
export const ROADMAP_FILES = ["project/ops/ROADMAP.md", "ROADMAP.md"];
export const STANDARD_GOAL_KINDS = [
  "analytics", "structure", "protocol", "resources", "balance",
  "discussion", "channels", "competencies", "results", "template"
];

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
    ...PROJECT_FILES, ...JOURNAL_FILES, ...ROADMAP_FILES,
    "project/goals", "project/brief", "project/brief/_catalog.json", "project/docs", "project/docs/_toc.json", ".forma/manual", ".forma/manual/_toc.json", "project/config",
    "project/config/models.json",
    ".forma/living/broker-index.json",
    ".forma/living/broker-events.jsonl",
    ".forma/living/archivist-queue.json",
    ".forma/living/archivist-drafts",
    ".forma/living/verifier-runs.jsonl",
    ".forma/living/extractor-runs.jsonl",
    ".forma/living/plumb-events.jsonl",
    ".forma/living/describer-queue.json",
    ".forma/living/describer-runs.jsonl",
    ".forma/living/node-events.jsonl",
    ".forma/living/waves-state.json",
    "project/ops", "project/cards", "AGENTS.md"
  ]) {
    const part = statPart(path.join(workspaceDir, rel), rel);
    if (part) parts.push(part);
  }
  const goalsRoot = path.join(workspaceDir, "project", "goals");
  try {
    if (fs.existsSync(goalsRoot) && fs.statSync(goalsRoot).isDirectory()) {
      const goalEntries = [];
      for (const e of fs.readdirSync(goalsRoot, { withFileTypes: true })) {
        if (e.name.startsWith(".")) continue;
        const abs = path.join(goalsRoot, e.name);
        const p = statPart(abs, `project/goals/${e.name}`);
        if (p) goalEntries.push(p);
        if (e.isDirectory()) {
          const gf = path.join(abs, "GOAL.md");
          const gp = statPart(gf, `project/goals/${e.name}/GOAL.md`);
          if (gp) goalEntries.push(gp);
        }
      }
      for (const p of goalEntries.sort()) parts.push(p);
    }
  } catch {}
  const briefRoot = path.join(workspaceDir, "project", "brief");
  try {
    if (fs.existsSync(briefRoot) && fs.statSync(briefRoot).isDirectory()) {
      const briefEntries = [];
      const walkBriefSig = (dir, relBase) => {
        let entries = [];
        try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
        for (const e of entries) {
          if (e.name.startsWith(".")) continue;
          const rel = relBase ? `${relBase}/${e.name}` : e.name;
          const abs = path.join(dir, e.name);
          const part = statPart(abs, `project/brief/${rel}`);
          if (part) briefEntries.push(part);
          if (e.isDirectory()) walkBriefSig(abs, rel);
        }
      };
      walkBriefSig(briefRoot, "");
      for (const p of briefEntries.sort()) parts.push(p);
    }
  } catch {}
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

function journalMetricInt(body, labelRe) {
  for (const l of String(body || "").split(/\r?\n/)) {
    if (!l.startsWith("|")) continue;
    const cells = l.split("|").map((s) => s.trim());
    if (cells.length >= 3 && labelRe.test(cells[1])) {
      const m = cells[2].replace(/[`*]/g, "").trim().match(/^(\d+)/);
      if (m) return Number(m[1]);
    }
  }
  return null;
}

function parseCycleOutcome(result) {
  const raw = String(result || "").trim().toLowerCase();
  if (!raw) return "unknown";
  const head = raw.split(/[.\n]/)[0].trim();
  if (/^(?:\u043d\u0435\s+\u0434\u043e\u0441\u0442\u0438\u0433\u043d\u0443\u0442|\u043f\u0440\u043e\u0432\u0430\u043b|not\s+reached\b|not\s+achieved\b|failed\b)/i.test(head)) return "not_reached";
  if (/\u0447\u0430\u0441\u0442\u0438\u0447\u043d|\u043e\u0441\u0442\u0430\u043d\u043e\u0432\u043b\u0435\u043d|\bpartial/i.test(head)) return "partial";
  if (/\u0434\u043e\u0441\u0442\u0438\u0433\u043d\u0443\u0442|\breached\b|\bachieved\b/i.test(head)) return "reached";
  if (/^open\b/i.test(head)) return "open";
  if (/^closed\b/i.test(head)) return "closed";
  return "unknown";
}

// ---- roadmap, goals tree, on-demand goal page ----

const GOAL_STATUS_RE = /^(not\s+started|open|reached|closed|postponed)$/i;

function normalizeGoalStatus(raw) {
  const s = String(raw || "").trim().toLowerCase().replace(/\s+/g, " ");
  if (["not started", "open", "reached", "closed", "postponed"].includes(s)) return s;
  return "";
}

function extractMdSection(body, headingRe) {
  const lines = String(body || "").split(/\r?\n/);
  let inFence = false;
  let capturing = false;
  const out = [];
  for (const line of lines) {
    if (/^\s*(?:```|~~~)/.test(line)) {
      inFence = !inFence;
      if (capturing) out.push(line);
      continue;
    }
    if (!inFence) {
      const hm = line.match(/^(#{1,2})\s+(.+?)\s*#*$/);
      if (hm) {
        if (capturing) break;
        if (hm[1].length === 2 && headingRe.test(hm[2].trim())) {
          capturing = true;
          continue;
        }
      }
    }
    if (capturing) out.push(line);
  }
  return out.join("\n").trim();
}

function stripCommentsAndFences(text) {
  return String(text || "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/```[\s\S]*?```/g, "")
    .trim();
}

function parseBulletSection(secText) {
  const clean = stripCommentsAndFences(secText);
  if (!clean) return [];
  const items = [];
  for (const rawLine of clean.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || /^[-*_]{3,}$/.test(line)) continue;
    const m = line.match(/^(?:[-*+]|\d+\.)\s+(.+)$/);
    if (m) items.push(m[1].trim());
    else items.push(line);
  }
  return items;
}

function parseArrivalCriteria(secText) {
  const clean = stripCommentsAndFences(secText);
  if (!clean) return [];
  const items = [];
  for (const rawLine of clean.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || /^[-*_]{3,}$/.test(line)) continue;
    const cb = line.match(/^(?:[-*+]|\d+\.)\s+\[([ xX])\]\s+(.+)$/);
    if (cb) {
      items.push({ done: cb[1].toLowerCase() === "x", text: cb[2].trim() });
      continue;
    }
    const li = line.match(/^(?:[-*+]|\d+\.)\s+(.+)$/);
    if (li) items.push({ done: false, text: li[1].trim() });
  }
  return items;
}

function parseGoalCyclesTable(secText) {
  if (!secText) return [];
  const rows = [];
  for (const rawLine of String(secText).split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line.startsWith("|")) continue;
    const cells = line.split("|").map((s) => s.trim());
    if (cells.length < 4) continue;
    const c1 = cells[1];
    const c2 = cells[2];
    const c3 = cells[3] || "";
    if (!c1 || /^[-:\s]+$/.test(c1) || /^(?:\u041a\u0440\u0443\u0433|Cycle)$/i.test(c1)) continue;
    const num = /^\d+$/.test(c1) ? Number(c1) : c1;
    const date = (c3.match(/\d{4}-\d{2}-\d{2}/) || [])[0] || "";
    const outcome = parseCycleOutcome(c3);
    rows.push({
      num,
      taken: c2,
      state: c3,
      outcome,
      date
    });
  }
  return rows;
}

export function parseRoadmap(workspaceDir) {
  const empty = { file: "", whole: "", nodes: [], deps: [] };
  if (!workspaceDir) return empty;
  const file = readFirstExisting(workspaceDir, ROADMAP_FILES);
  if (!file) return empty;
  const text = String(file.content || "").replace(/^\uFEFF/, "");

  // 1. Whole section (<= 260 chars)
  const wholeSec = extractMdSection(text, /^(?:\u0426\u0435\u043b\u043e\u0435|Whole)(?:$|\s|[:\u00b7\u2014-])/i);
  const wholePlain = stripInlineMd(stripCommentsAndFences(wholeSec)).replace(/\s+/g, " ").trim();
  const whole = wholePlain ? clampSummary(wholePlain, 260) : "";

  // 2. Tree under ## Map section
  const mapSec = extractMdSection(text, /^(?:\u041a\u0430\u0440\u0442\u0430|Map)(?:$|\s|[:\u00b7\u2014-])/i);
  const nodes = [];
  const stack = [];
  let inComment = false;
  for (const rawLine of mapSec.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (inComment) {
      if (trimmed.includes("-->")) inComment = false;
      continue;
    }
    if (trimmed.startsWith("<!--")) {
      if (!trimmed.includes("-->")) inComment = true;
      continue;
    }
    if (!trimmed || /^(?:```|~~~)/.test(trimmed)) continue;
    const expanded = rawLine.replace(/\t/g, "    ");
    const m = expanded.match(/^([\s\u2502\u251c\u2514\u2500|+`*\->]*)(goal-(?:[a-z0-9-]+))\b(.*)$/i);
    if (!m) continue;
    const prefix = m[1];
    const key = m[2].toLowerCase();
    if (key === "goal-code" || key === "goal-nn") continue;
    const depth = prefix.length;
    while (stack.length && stack[stack.length - 1].depth >= depth) stack.pop();
    const parent = stack.length ? stack[stack.length - 1].key : null;
    stack.push({ depth, key });

    let rest = m[3].trim();
    let status = "";
    let title = "";
    if (rest.includes("\u00b7") || rest.includes("|")) {
      const sepRe = rest.includes("\u00b7") ? /\s*\u00b7\s*/ : /\s*\|\s*/;
      const parts = rest.split(sepRe).map((s) => s.trim()).filter(Boolean);
      if (parts.length && GOAL_STATUS_RE.test(parts[parts.length - 1])) {
        status = normalizeGoalStatus(parts.pop());
      }
      title = parts.join(" \u00b7 ");
    } else {
      const sm = rest.match(/^(.*?)(?:[\s\u2014-]+|\()(not\s+started|open|reached|closed|postponed)\)?\s*$/i);
      if (sm) {
        title = sm[1].replace(/^[\u00b7\u2014\-:\s]+|[\u00b7\u2014\-:\s]+$/g, "").trim();
        status = normalizeGoalStatus(sm[2]);
      } else {
        title = rest.replace(/^[\u00b7\u2014\-:\s]+/, "").trim();
      }
    }
    nodes.push({
      code: key,
      label: key,
      title,
      status,
      parent,
      order: nodes.length
    });
  }

  // 3. Optional cross-branch dependencies section
  const depsSec = extractMdSection(
    text,
    /^(?:\u0421\u0432\u044f\u0437\u0438(?:\s+\u043f\u043e\u043c\u0438\u043c\u043e\s+\u0432\u043b\u043e\u0436\u0435\u043d\u043d\u043e\u0441\u0442\u0438)?|Dependencies)(?:$|\s|[:\u00b7\u2014-])/i
  );
  const deps = [];
  for (const rawLine of stripCommentsAndFences(depsSec).split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line.startsWith("|")) continue;
    const cells = line.split("|").map((s) => s.trim());
    if (cells.length < 3) continue;
    const goal = cells[1].replace(/`/g, "").trim();
    const waits = (cells[2] || "").replace(/`/g, "").trim();
    const detail = (cells[3] || "").replace(/`/g, "").trim();
    if (!goal && !waits) continue;
    if (/^[-:\s]+$/.test(goal) || /^(?:\u0426\u0435\u043b\u044c|Goal)$/i.test(goal)) continue;
    deps.push({ goal, waits, detail });
  }

  return { file: file.name, whole, nodes, deps };
}

function parseGoalMarkdown(dirName, rawText) {
  const { meta: fm, body } = parseInterviewMarkdown(rawText);
  const titleMatch = body.match(/^#\s+(.+)$/m);
  const title = (titleMatch ? titleMatch[1] : dirName).trim();
  const labelM = body.match(/\*\*\u041c\u0435\u0442\u043a\u0430 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a\*\*\s*:\s*`?([a-z0-9-]+)`?/i)
    || body.match(/^label\s*:\s*`?([a-z0-9-]+)`?/im);
  const kindM = body.match(/\*\*\u0412\u0438\u0434\*\*\s*:\s*`?([a-z0-9-]+)`?/i)
    || body.match(/^kind\s*:\s*`?([a-z0-9-]+)`?/im);
  const parentM = body.match(/\*\*(?:\u0420\u043e\u0434\u0438\u0442\u0435\u043b\u044c|Parent)\*\*\s*:\s*`?([a-z0-9-]+)`?/i)
    || body.match(/^parent\s*:\s*`?([a-z0-9-]+)`?/im);
  const statusM = body.match(/\*\*(?:\u0421\u0442\u0430\u0442\u0443\u0441|\u0421\u043e\u0441\u0442\u043e\u044f\u043d\u0438\u0435|Status)\*\*\s*:\s*`?(not\s+started|open|reached|closed|postponed)`?/i);
  const imageM = body.match(/\*\*\u041e\u0431\u0440\u0430\u0437 \u0432 \u044d\u0442\u043e\u043c \u043f\u0440\u043e\u0435\u043a\u0442\u0435\*\*\s*:\s*([^\n]+)/i)
    || body.match(/\*\*\u041e\u0431\u0440\u0430\u0437 \u043f\u043e \u0443\u043c\u043e\u043b\u0447\u0430\u043d\u0438\u044e\*\*\s*:\s*([^\n]+)/i);

  const label = (fm.label || (labelM ? labelM[1] : (dirName.match(/^goal-[0-9]+/) || [dirName])[0])).toLowerCase();
  const inferredKind = !/^goal-\d+(?:-|$)/i.test(dirName) && dirName.startsWith("goal-") ? dirName.slice(5).toLowerCase() : "";
  const kind = String(fm.kind || (kindM ? kindM[1] : inferredKind) || "").toLowerCase();
  const parentRaw = fm.parent || (parentM ? parentM[1] : "");
  const parent = parentRaw ? String(parentRaw).toLowerCase() : null;
  const status = normalizeGoalStatus(fm.status || (statusM ? statusM[1] : ""));
  const draft = fm.draft === true || fm.draft === "true" || /^\s*draft:\s*true\s*$/im.test(rawText);
  const segment = stripCommentsAndFences(extractMdSection(body, /^(?:Segment|\u0421\u0435\u0433\u043c\u0435\u043d\u0442)(?:$|\s|[:\u00b7\u2014-])/i));
  const endImage = stripCommentsAndFences(extractMdSection(body, /^(?:End-image|\u041e\u0431\u0440\u0430\u0437(?:\s+\u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442\u0430)?)(?:$|\s|[:\u00b7\u2014-])/i));
  const image = imageM
    ? imageM[1].trim().slice(0, 300)
    : (segment ? segment.replace(/\s+/g, " ").trim().slice(0, 300) : (endImage ? endImage.replace(/\s+/g, " ").trim().slice(0, 300) : ""));

  const arrivalCriteria = parseArrivalCriteria(
    extractMdSection(body, /^(?:Arrival\s+criteri(?:on|a)|\u041a\u0440\u0438\u0442\u0435\u0440\u0438\u0439\s+\u043f\u0440\u0438\u0431\u044b\u0442\u0438\u044f)(?:$|\s|[:\u00b7\u2014-])/i)
  );
  const outOfScopeSec = extractMdSection(body, /^Out\s+of\s+scope(?:$|\s|[:\u00b7\u2014-])/i)
    || extractMdSection(body, /^(?:\u0427\u0442\u043e\s+\u0438\u0441\u043a\u043b\u044e\u0447\u0435\u043d\u043e|\u0412\u043d\u0435\s+\u0440\u0430\u043c\u043e\u043a)(?:$|\s|[:\u00b7\u2014-])/i);
  const outOfScope = parseBulletSection(outOfScopeSec);
  const fog = parseBulletSection(
    extractMdSection(body, /^(?:Not\s+yet\s+specified(?:\s*\(fog\))?|Fog|\u0422\u0443\u043c\u0430\u043d|\u041d\u0435\s+\u0443\u0442\u043e\u0447\u043d\u0435\u043d\u043e)(?:$|\s|[:\u00b7\u2014-])/i)
  );
  const cycles = parseGoalCyclesTable(
    extractMdSection(body, /^(?:Cycles|\u041a\u0440\u0443\u0433\u0438)(?:$|\s|[:\u00b7\u2014-])/i)
  );

  return {
    code: dirName,
    name: `project/goals/${dirName}/GOAL.md`,
    title,
    status,
    parent,
    kind,
    label,
    image,
    draft,
    segment,
    arrivalCriteria,
    outOfScope,
    fog,
    cycles
  };
}

function emptyGoalAgg() {
  return { cards: 0, done: 0, active: 0, pct: 0, attempts: 0, tokens: 0, cache: 0, cycles: 0 };
}

function buildGoalAggMap(boardStats) {
  const map = new Map();
  if (!boardStats || typeof boardStats !== "object") return map;
  if (boardStats.goalAgg instanceof Map) {
    for (const [k, v] of boardStats.goalAgg.entries()) {
      map.set(String(k).toLowerCase(), v);
    }
  } else if (boardStats.goalAgg && typeof boardStats.goalAgg === "object") {
    for (const [k, v] of Object.entries(boardStats.goalAgg)) {
      map.set(String(k).toLowerCase(), v);
    }
  } else if (Array.isArray(boardStats.goals)) {
    for (const g of boardStats.goals) {
      if (!g) continue;
      const key = String(g.label || g.code || "").toLowerCase();
      if (key) map.set(key, g);
    }
  }
  return map;
}

function computeOwnAgg(label, aggMap, cyclesCount) {
  const raw = aggMap.get(String(label || "").toLowerCase()) || {};
  const cards = raw.cards || 0;
  const done = raw.done || 0;
  return {
    cards,
    done,
    active: Math.max(0, cards - done),
    pct: cards ? Math.round((done / cards) * 100) : 0,
    attempts: raw.attempts || 0,
    tokens: raw.tokens || 0,
    cache: raw.cache || 0,
    cycles: cyclesCount || 0
  };
}

/** Board extras (mirrors .forma/dashboard/data/board.cjs): project skills, goal titles, goal end-images. */
export function loadBoardExtras(workspaceDir) {
  const skills = {};
  const skillsDir = path.join(workspaceDir || "", ".forma", "skills");
  try {
    if (workspaceDir && fs.existsSync(skillsDir)) {
      for (const d of fs.readdirSync(skillsDir)) {
        const f = path.join(skillsDir, d, "SKILL.md");
        if (!fs.existsSync(f)) continue;
        try {
          const text = fs.readFileSync(f, "utf8");
          skills[d] = ((text.match(/^description:\s*(.+)$/m) || [, ""])[1]).replace(/^["']|["']$/g, "");
        } catch {}
      }
    }
  } catch {}
  const goals = {};
  const goalInfo = {};
  const goalsDir = path.join(workspaceDir || "", "project", "goals");
  try {
    if (workspaceDir && fs.existsSync(goalsDir)) {
      for (const d of fs.readdirSync(goalsDir)) {
        const f = path.join(goalsDir, d, "GOAL.md");
        if (!fs.existsSync(f)) continue;
        try {
          const t = fs.readFileSync(f, "utf8");
          goals[d] = (t.match(/^# (.+)$/m) || [, d])[1].trim();
          const bold = (re) => ((t.match(re) || [, ""])[1] || "").trim();
          goalInfo[d] = {
            image: bold(/\*\*(?:\u041e\u0431\u0440\u0430\u0437|\u041e\u0431\u0440\u0430\u0437 \u0432 \u044d\u0442\u043e\u043c \u043f\u0440\u043e\u0435\u043a\u0442\u0435|End-image|Image)\*\*:\s*(.+)/i).slice(0, 600),
            draft: /^\s*draft:\s*true\s*$/im.test(t),
            closer: bold(/\*\*(?:\u041a\u0442\u043e \u0437\u0430\u043a\u0440\u044b\u0432\u0430\u0435\u0442|Closed by|Closer)\*\*:\s*(.+)/i)
          };
        } catch {}
      }
    }
  } catch {}
  return { skills, goals, goalInfo };
}

export function loadGoalsTree(workspaceDir, boardStats) {
  const empty = { whole: "", totalMain: 0, totalSub: 0, main: [], orphanSubs: [], deps: [] };
  if (!workspaceDir) return empty;
  const resolvedStats = boardStats === undefined ? loadBoard(workspaceDir).stats : boardStats;

  const roadmap = parseRoadmap(workspaceDir);
  const roadmapByKey = new Map();
  for (const n of roadmap.nodes) roadmapByKey.set(n.code, n);

  const projFile = readFirstExisting(workspaceDir, PROJECT_FILES);
  const projEpics = projFile ? parseEpics(projFile.content) : [];
  const epicByCode = new Map();
  for (const e of projEpics) epicByCode.set(e.code, e);

  // Read all GOAL.md files from project/goals/
  const diskGoals = [];
  const goalsDir = path.join(workspaceDir, "project", "goals");
  if (fs.existsSync(goalsDir)) {
    let entries = [];
    try { entries = fs.readdirSync(goalsDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort(); } catch {}
    for (const dirName of entries) {
      const abs = safeDocPath(goalsDir, `${dirName}/GOAL.md`);
      if (!abs || !fs.existsSync(abs) || !fs.statSync(abs).isFile()) continue;
      try {
        const rawText = fs.readFileSync(abs, "utf8");
        diskGoals.push(parseGoalMarkdown(dirName, rawText));
      } catch {}
    }
  }

  // Ordered list of main goal kinds: PROJECT.md epics + standard 10 kinds
  const mainKinds = [];
  const seenKind = new Set();
  for (const e of projEpics) {
    if (!seenKind.has(e.code)) {
      seenKind.add(e.code);
      mainKinds.push(e.code);
    }
  }
  for (const k of STANDARD_GOAL_KINDS) {
    if (!seenKind.has(k)) {
      seenKind.add(k);
      mainKinds.push(k);
    }
  }

  const isSubgoalCode = (c) => /^goal-\d+(?:-|$)/i.test(String(c || ""));
  const diskByKey = new Map();
  for (const g of diskGoals) {
    diskByKey.set(g.code.toLowerCase(), g);
    if (g.label) diskByKey.set(g.label.toLowerCase(), g);
  }

  // Discover any extra non-numeric goal-<code> without parent
  for (const g of diskGoals) {
    if (isSubgoalCode(g.code) || isSubgoalCode(g.label) || g.parent) continue;
    const k = (g.kind || g.code.replace(/^goal-/i, "")).toLowerCase();
    if (k && !seenKind.has(k)) {
      seenKind.add(k);
      mainKinds.push(k);
    }
  }
  for (const rn of roadmap.nodes) {
    if (isSubgoalCode(rn.code) || rn.parent) continue;
    const k = rn.code.replace(/^goal-/i, "").toLowerCase();
    if (k && !seenKind.has(k)) {
      seenKind.add(k);
      mainKinds.push(k);
    }
  }

  const aggMap = buildGoalAggMap(resolvedStats);
  const usedKeys = new Set();
  const mainByCode = new Map();
  const mainByKind = new Map();
  const main = [];

  mainKinds.forEach((kind, idx) => {
    const expectedCode = `goal-${kind}`;
    const disk = diskByKey.get(expectedCode) || diskGoals.find((g) => !isSubgoalCode(g.code) && !g.parent && g.kind === kind) || null;
    const rm = roadmapByKey.get(expectedCode) || (disk ? roadmapByKey.get(disk.label) : null) || null;
    const epic = epicByCode.get(kind) || null;

    const code = disk ? disk.code : expectedCode;
    const label = disk ? disk.label : expectedCode;
    usedKeys.add(code.toLowerCase());
    usedKeys.add(label.toLowerCase());
    if (rm) usedKeys.add(rm.code.toLowerCase());

    const cyclesCount = disk ? disk.cycles.length : 0;
    const own = computeOwnAgg(label, aggMap, cyclesCount);
    const status = (rm && rm.status) || (disk && disk.status) || (disk && disk.draft ? "not started" : (disk || own.cards ? "open" : "not started"));
    const title = (disk && disk.title) || (rm && rm.title) || (epic && epic.name) || expectedCode;

    const node = {
      num: idx + 1,
      code,
      kind,
      label,
      epicName: epic ? epic.name : "",
      purpose: epic ? epic.purpose : "",
      title,
      status,
      image: disk ? disk.image : "",
      draft: disk ? disk.draft : false,
      hasFile: !!disk,
      cyclesCount,
      own,
      total: { ...own },
      subgoals: []
    };
    main.push(node);
    mainByCode.set(code.toLowerCase(), node);
    mainByCode.set(label.toLowerCase(), node);
    mainByCode.set(expectedCode.toLowerCase(), node);
    mainByKind.set(kind.toLowerCase(), node);
  });

  // Collect all subgoals from disk and ROADMAP
  const subMap = new Map();
  for (const g of diskGoals) {
    if (usedKeys.has(g.code.toLowerCase()) || usedKeys.has(g.label.toLowerCase())) continue;
    const rm = roadmapByKey.get(g.label) || roadmapByKey.get(g.code) || null;
    const key = (g.label || g.code).toLowerCase();
    subMap.set(key, { disk: g, rm });
  }
  for (const rn of roadmap.nodes) {
    const key = rn.code.toLowerCase();
    if (usedKeys.has(key) || subMap.has(key)) continue;
    subMap.set(key, { disk: null, rm: rn });
  }

  const resolveMainParent = (startParent, kindHint) => {
    const visited = new Set();
    let cur = startParent ? String(startParent).toLowerCase() : "";
    while (cur && !visited.has(cur)) {
      visited.add(cur);
      if (mainByCode.has(cur)) return mainByCode.get(cur);
      if (mainByKind.has(cur)) return mainByKind.get(cur);
      const rmParent = roadmapByKey.get(cur);
      if (rmParent && rmParent.parent) {
        cur = rmParent.parent.toLowerCase();
        continue;
      }
      const subEntry = subMap.get(cur);
      if (subEntry && subEntry.disk && subEntry.disk.parent) {
        cur = subEntry.disk.parent.toLowerCase();
        continue;
      }
      break;
    }
    if (kindHint && mainByKind.has(kindHint.toLowerCase())) {
      return mainByKind.get(kindHint.toLowerCase());
    }
    return null;
  };

  const orphanSubs = [];
  for (const [key, { disk, rm }] of subMap.entries()) {
    const code = disk ? disk.code : rm.code;
    const label = disk ? disk.label : rm.code;
    const rawParent = (rm && rm.parent) || (disk && disk.parent) || null;
    const kindHint = (disk && disk.kind) || "";
    const parentMain = resolveMainParent(rawParent, kindHint);

    const cyclesCount = disk ? disk.cycles.length : 0;
    const own = computeOwnAgg(label, aggMap, cyclesCount);
    const status = (rm && rm.status) || (disk && disk.status) || (disk && disk.draft ? "not started" : (disk || own.cards ? "open" : "not started"));
    const title = (disk && disk.title) || (rm && rm.title) || code;

    const sub = {
      code,
      label,
      parent: parentMain ? parentMain.code : rawParent,
      kind: kindHint || (parentMain ? parentMain.kind : ""),
      title,
      status,
      image: disk ? disk.image : "",
      draft: disk ? disk.draft : false,
      hasFile: !!disk,
      order: rm ? rm.order : Number.MAX_SAFE_INTEGER,
      cyclesCount,
      cards: own.cards,
      done: own.done,
      active: own.active,
      pct: own.pct,
      attempts: own.attempts,
      tokens: own.tokens,
      cache: own.cache,
      own
    };

    if (parentMain) parentMain.subgoals.push(sub);
    else orphanSubs.push(sub);
  }

  for (const m of main) {
    m.subgoals.sort((a, b) => {
      if (a.order !== b.order) return a.order - b.order;
      return a.code.localeCompare(b.code, "ru");
    });
    const t = { ...emptyGoalAgg(), ...m.own };
    for (const s of m.subgoals) {
      delete s.order;
      t.cards += s.cards;
      t.done += s.done;
      t.attempts += s.attempts;
      t.tokens += s.tokens;
      t.cache += s.cache;
      t.cycles += s.cyclesCount;
    }
    t.active = Math.max(0, t.cards - t.done);
    t.pct = t.cards ? Math.round((t.done / t.cards) * 100) : 0;
    m.total = t;
  }
  for (const s of orphanSubs) delete s.order;

  return {
    whole: roadmap.whole,
    totalMain: main.length,
    totalSub: main.reduce((sum, m) => sum + m.subgoals.length, 0) + orphanSubs.length,
    main,
    orphanSubs,
    deps: roadmap.deps
  };
}

export function readGoalPage(workspaceDir, code) {
  const rawCode = String(code || "").trim();
  const emptyErr = (err) => ({
    code: rawCode,
    name: "",
    title: "",
    status: "",
    parent: null,
    kind: "",
    label: "",
    image: "",
    segment: "",
    arrivalCriteria: [],
    outOfScope: [],
    fog: [],
    cycles: [],
    content: "",
    error: err
  });
  if (!workspaceDir || !rawCode) return emptyErr("Missing goal code");

  let cleanCode = rawCode.replace(/\\/g, "/").replace(/^\/+/, "");
  if (cleanCode.endsWith("/GOAL.md")) cleanCode = cleanCode.slice(0, -"/GOAL.md".length);
  const goalsRoot = path.join(workspaceDir, "project", "goals");
  const rootResolved = path.resolve(goalsRoot);
  const dirAbs = safeDocPath(goalsRoot, cleanCode);
  if (!dirAbs || dirAbs === rootResolved) {
    return emptyErr(`Invalid goal path: ${rawCode}`);
  }

  let matchedDir = cleanCode;
  let fileAbs = safeDocPath(goalsRoot, `${cleanCode}/GOAL.md`);
  const existsDirect = !!(fileAbs && fs.existsSync(fileAbs) && fs.statSync(fileAbs).isFile());
  if (!existsDirect) {
    // Allow resolving a short label like "goal-01" to "goal-01-..." only when cleanCode is a single safe segment
    if (!cleanCode.includes("/") && !cleanCode.includes("..") && fs.existsSync(goalsRoot)) {
      let dirs = [];
      try { dirs = fs.readdirSync(goalsRoot, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort(); } catch {}
      const low = cleanCode.toLowerCase();
      const cand = dirs.find((d) => d.toLowerCase() === low || d.toLowerCase().startsWith(low + "-"));
      if (cand) {
        const candFile = safeDocPath(goalsRoot, `${cand}/GOAL.md`);
        if (candFile && fs.existsSync(candFile) && fs.statSync(candFile).isFile()) {
          matchedDir = cand;
          fileAbs = candFile;
        }
      }
    }
  }

  if (!fileAbs || !fs.existsSync(fileAbs) || !fs.statSync(fileAbs).isFile()) {
    return emptyErr(`Goal not found: ${rawCode}`);
  }

  let content = "";
  try {
    content = fs.readFileSync(fileAbs, "utf8");
  } catch (err) {
    return emptyErr(err && err.message ? err.message : String(err));
  }

  const parsed = parseGoalMarkdown(matchedDir, content);
  const roadmap = parseRoadmap(workspaceDir);
  const rm = roadmap.nodes.find((n) => n.code === parsed.label.toLowerCase() || n.code === parsed.code.toLowerCase()) || null;
  const status = (rm && rm.status) || parsed.status || (parsed.draft ? "not started" : "open");
  const parent = (rm && rm.parent) || parsed.parent || null;

  return {
    code: parsed.code,
    name: parsed.name,
    title: parsed.title,
    status,
    parent,
    kind: parsed.kind,
    label: parsed.label,
    image: parsed.image,
    segment: parsed.segment,
    arrivalCriteria: parsed.arrivalCriteria,
    outOfScope: parsed.outOfScope,
    fog: parsed.fog,
    cycles: parsed.cycles,
    content
  };
}

export function loadJournal(workspaceDir) {
  // Cycle numbers repeat across epics in real journals (each epic numbers its
  // own cycles), so the UI gets both the per-epic number and a global running
  // index; `total` stays the count of entries, not the max number.
  const out = { file: "", cycles: [], total: 0, numberedByEpic: true };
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
    const cardsCount = journalMetricInt(body, /\u0417\u0430\u0434\u0430\u0447 \u0432 \u043a\u0440\u0443\u0433\u0435|Tasks in cycle|Cards in cycle/i);
    const returnsCount = journalMetricInt(body, /\u0412\u043e\u0437\u0432\u0440\u0430\u0442\u043e\u0432 \u043d\u0430 \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0435 \u0444\u043e\u0440\u043c\u044b|Form check returns|Returns/i);
    const outcome = parseCycleOutcome(result);
    return {
      n: hit.n, seq: i + 1, date, epic: epic ? Number(epic) : null, epicName, title: title || epicName,
      result: result.slice(0, 240), goal: goal.slice(0, 200),
      cardsCount, returnsCount, outcome
    };
  }).sort((a, b) => b.n - a.n);
  out.cycles = cycles.slice(0, 12);
  return out;
}

// ---- interview, docs ----

export const INTERVIEW_DIR = "project/brief";
export const MAX_INTERVIEW_COVER_BYTES = 80_000;

const INTERVIEW_COVER_MIME = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png"
};

const SYSTEM_INTERVIEW_CATEGORIES = [
  {
    id: "brief",
    title: { ru: "\u0417\u0430\u043c\u044b\u0441\u0435\u043b \u0438 \u0431\u0440\u0438\u0444", en: "Brief & Idea" },
    system: true,
    order: 1,
    files: ["idea.md", "README.md"]
  },
  {
    id: "core-interview",
    title: { ru: "\u041e\u0441\u043d\u043e\u0432\u043d\u043e\u0435 \u0438\u043d\u0442\u0435\u0440\u0432\u044c\u044e", en: "Core Interview" },
    system: true,
    order: 2,
    files: ["interview.md", "history.md"]
  },
  {
    id: "vision",
    title: { ru: "\u041c\u0438\u0441\u0441\u0438\u044f \u0438 \u043a\u0430\u0440\u0442\u0438\u043d\u0430", en: "Vision & Picture" },
    system: true,
    order: 3,
    files: ["picture.md"]
  },
  {
    id: "product",
    title: { ru: "\u041f\u0440\u043e\u0434\u0443\u043a\u0442 \u0438 \u043f\u043e\u0437\u0438\u0446\u0438\u043e\u043d\u0438\u0440\u043e\u0432\u0430\u043d\u0438\u0435", en: "Product & Positioning" },
    system: true,
    order: 4,
    files: ["landing-prompt.md"]
  },
  {
    id: "references",
    title: { ru: "\u0420\u0435\u0444\u0435\u0440\u0435\u043d\u0441\u044b \u0438 \u0441\u0442\u0438\u043b\u044c", en: "References & Style" },
    system: true,
    order: 5,
    files: ["reference.md"]
  }
];

const SYSTEM_FILE_CATEGORY = new Map();
const SYSTEM_FILE_ORDER = [];
for (const cat of SYSTEM_INTERVIEW_CATEGORIES) {
  for (const fname of cat.files) {
    SYSTEM_FILE_CATEGORY.set(fname, cat.id);
    SYSTEM_FILE_ORDER.push(fname);
  }
}
const SYSTEM_CATEGORY_IDS = new Set(SYSTEM_INTERVIEW_CATEGORIES.map((c) => c.id));

function unquoteYamlScalar(raw) {
  const s = String(raw || "").trim();
  if (!s || s === "null" || s === "~") return "";
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  return s;
}

function normalizeStringList(val) {
  if (Array.isArray(val)) return val.map((v) => unquoteYamlScalar(v)).filter(Boolean);
  if (typeof val === "string" && val.trim()) {
    return val.split(",").map((v) => unquoteYamlScalar(v)).filter(Boolean);
  }
  return [];
}

function parseInterviewMarkdown(raw) {
  const src = String(raw || "").replace(/^\uFEFF/, "");
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  const meta = {};
  if (!m) return { meta, body: src };
  const body = src.slice(m[0].length);
  const lines = m[1].split(/\r?\n/);
  let currentListKey = null;
  for (const line of lines) {
    const listItem = line.match(/^\s*-\s+(.*)$/);
    if (listItem && currentListKey) {
      if (!Array.isArray(meta[currentListKey])) meta[currentListKey] = [];
      const itemVal = unquoteYamlScalar(listItem[1]);
      if (itemVal) meta[currentListKey].push(itemVal);
      continue;
    }
    const kv = line.match(/^([a-zA-Z][a-zA-Z0-9_-]*):\s*(.*)$/);
    if (!kv) {
      if (line.trim()) currentListKey = null;
      continue;
    }
    const key = kv[1];
    const val = kv[2].trim();
    if (!val) {
      currentListKey = key;
      if (key === "outputs" || key === "tags") meta[key] = [];
      continue;
    }
    currentListKey = null;
    if (val.startsWith("[") && val.endsWith("]")) {
      meta[key] = val.slice(1, -1).split(",").map((s) => unquoteYamlScalar(s)).filter(Boolean);
    } else {
      meta[key] = unquoteYamlScalar(val);
    }
  }
  return { meta, body };
}

function stripInlineMd(text) {
  return String(text || "")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[`*_~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractH1(body) {
  const lines = String(body || "").split(/\r?\n/);
  let inFence = false;
  for (const line of lines) {
    if (/^\s*(?:```|~~~)/.test(line)) { inFence = !inFence; continue; }
    if (inFence) continue;
    const m = line.match(/^#\s+(.+?)\s*#*$/);
    if (m) return stripInlineMd(m[1]);
  }
  return "";
}

function slugifyHeading(text, seen) {
  const base = String(text || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "") || "section";
  const count = seen.get(base) || 0;
  seen.set(base, count + 1);
  return count === 0 ? base : `${base}-${count + 1}`;
}

function extractOutline(body) {
  const lines = String(body || "").split(/\r?\n/);
  const outline = [];
  const seen = new Map();
  let inFence = false;
  for (const line of lines) {
    if (/^\s*(?:```|~~~)/.test(line)) { inFence = !inFence; continue; }
    if (inFence) continue;
    const m = line.match(/^(#{2,3})\s+(.+?)\s*#*$/);
    if (!m) continue;
    const text = stripInlineMd(m[2]);
    if (!text) continue;
    outline.push({
      level: m[1].length,
      text,
      slug: slugifyHeading(text, seen)
    });
  }
  return outline;
}

function clampSummary(text, maxLen = 180) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen - 1).trimEnd() + "\u2026";
}

function extractSummary(body) {
  const lines = String(body || "").split(/\r?\n/);
  const chunks = [];
  const headingFallback = [];
  let inFence = false;
  let inComment = false;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (/^(?:```|~~~)/.test(line)) { inFence = !inFence; continue; }
    if (inFence) continue;
    if (inComment) {
      if (line.includes("-->")) inComment = false;
      continue;
    }
    if (line.startsWith("<!--")) {
      if (!line.includes("-->")) inComment = true;
      continue;
    }
    if (!line || /^[-*_]{3,}$/.test(line) || /^\|[\s:|-]+\|$/.test(line)) continue;
    if (/^#\s+/.test(line)) continue;
    if (/^#{2,6}\s+/.test(line)) {
      const h = stripInlineMd(line.replace(/^#{2,6}\s+/, ""));
      if (h) headingFallback.push(h);
      continue;
    }
    const cleaned = stripInlineMd(line.replace(/^(?:[-*+]|\d+\.|>)\s+/, "").replace(/^\|+|\|+$/g, "").replace(/\|/g, " "));
    if (cleaned) chunks.push(cleaned);
    if (chunks.join(" ").length >= 220) break;
  }
  const source = chunks.length ? chunks.join(" ") : headingFallback.join(" ");
  return clampSummary(source, 180);
}

function computeReadMin(body) {
  const plain = stripInlineMd(String(body || "").replace(/```[\s\S]*?```/g, " "));
  const words = plain.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

function normalizeBriefRel(rel) {
  const norm = String(rel || "").trim().replace(/\\/g, "/").replace(/^\/+/, "");
  if (norm.startsWith(INTERVIEW_DIR + "/")) return norm.slice(INTERVIEW_DIR.length + 1);
  return norm;
}

function resolveInterviewCover(briefRoot, rawCover, itemRel = "") {
  if (!rawCover || typeof rawCover !== "string") {
    return { hasCover: false, coverRel: "", abs: null, ext: "", size: 0, error: "Missing cover" };
  }
  const norm = normalizeBriefRel(rawCover);
  if (!norm || norm === ".") {
    return { hasCover: false, coverRel: "", abs: null, ext: "", size: 0, error: "Invalid cover path" };
  }
  const ext = path.posix.extname(norm).toLowerCase();
  if (!INTERVIEW_COVER_MIME[ext]) {
    return { hasCover: false, coverRel: "", abs: null, ext, size: 0, error: `Unsupported cover extension: ${ext || "none"}` };
  }
  const directAbs = safeDocPath(briefRoot, norm);
  if (!directAbs) {
    return { hasCover: false, coverRel: "", abs: null, ext, size: 0, error: `Invalid path: ${norm}` };
  }
  let candidateAbs = directAbs;
  let candidateRel = path.relative(briefRoot, directAbs).split(path.sep).join("/");
  let exists = fs.existsSync(candidateAbs) && fs.statSync(candidateAbs).isFile();
  if (!exists && itemRel && itemRel.includes("/")) {
    const dirRel = path.posix.dirname(itemRel);
    const joined = path.posix.join(dirRel, norm);
    const nestedAbs = safeDocPath(briefRoot, joined);
    if (nestedAbs && fs.existsSync(nestedAbs) && fs.statSync(nestedAbs).isFile()) {
      candidateAbs = nestedAbs;
      candidateRel = path.relative(briefRoot, nestedAbs).split(path.sep).join("/");
      exists = true;
    }
  }
  if (!exists) {
    return { hasCover: false, coverRel: "", abs: null, ext, size: 0, error: `Cover not found: ${norm}` };
  }
  const st = fs.statSync(candidateAbs);
  if (st.size > MAX_INTERVIEW_COVER_BYTES) {
    return {
      hasCover: false,
      coverRel: "",
      abs: null,
      ext,
      size: st.size,
      error: `Cover exceeds ${MAX_INTERVIEW_COVER_BYTES} bytes (${st.size})`
    };
  }
  return { hasCover: true, coverRel: candidateRel, abs: candidateAbs, ext, size: st.size };
}

function readInterviewCatalogMeta(briefRoot) {
  const catFile = path.join(briefRoot, "_catalog.json");
  const categories = new Map();
  const items = new Map();
  if (!fs.existsSync(catFile)) return { categories, items };
  const parsed = readJsonSafe(catFile);
  if (!parsed.ok || !parsed.data || typeof parsed.data !== "object" || Array.isArray(parsed.data)) {
    return { categories, items };
  }
  const data = parsed.data;
  if (Array.isArray(data.categories)) {
    data.categories.forEach((c, idx) => {
      if (!c || typeof c !== "object" || !c.id) return;
      const id = String(c.id).trim();
      if (!id) return;
      categories.set(id, { ...c, id, order: typeof c.order === "number" ? c.order : 100 + idx });
    });
  } else if (data.categories && typeof data.categories === "object") {
    let idx = 0;
    for (const [id, c] of Object.entries(data.categories)) {
      if (!id) continue;
      const obj = typeof c === "string" ? { title: c } : (c && typeof c === "object" ? c : {});
      categories.set(id, { ...obj, id, order: typeof obj.order === "number" ? obj.order : 100 + idx });
      idx++;
    }
  }
  const rawItems = data.items || data.files;
  if (Array.isArray(rawItems)) {
    for (const entry of rawItems) {
      if (!entry || typeof entry !== "object") continue;
      const rel = normalizeBriefRel(entry.rel || entry.file || entry.page || entry.name || "");
      if (rel) items.set(rel, entry);
    }
  } else if (rawItems && typeof rawItems === "object") {
    for (const [k, entry] of Object.entries(rawItems)) {
      const rel = normalizeBriefRel(k);
      if (rel && entry && typeof entry === "object") items.set(rel, entry);
    }
  }
  return { categories, items };
}

function buildInterviewItemMeta(briefRoot, rel, rawText, catOverride = {}) {
  const { meta: fm, body } = parseInterviewMarkdown(rawText);
  const isRoot = !rel.includes("/");
  const baseName = path.posix.basename(rel);
  const slugDir = isRoot ? "" : rel.split("/")[0];
  const defaultCategory = isRoot ? (SYSTEM_FILE_CATEGORY.get(baseName) || "brief") : slugDir;
  const category = String(fm.category || catOverride.category || defaultCategory).trim() || defaultCategory;
  const status = String(fm.status || catOverride.status || (isRoot ? "anchor" : "draft")).trim();
  const isAnchor = isRoot ? status !== "draft" : status === "anchor";
  const h1 = extractH1(body);
  const title = String(fm.title || catOverride.title || h1 || baseName.replace(/\.md$/i, "")).trim();
  const date = String(fm.date || catOverride.date || "").trim();
  const summaryRaw = fm.summary || catOverride.summary || "";
  const summary = summaryRaw ? clampSummary(summaryRaw, 180) : extractSummary(body);
  const outline = extractOutline(body);
  const readMin = computeReadMin(body);
  const outputs = normalizeStringList(fm.outputs !== undefined ? fm.outputs : catOverride.outputs);
  const tags = normalizeStringList(fm.tags !== undefined ? fm.tags : catOverride.tags);
  const coverInput = fm.cover || catOverride.cover || "";
  const coverInfo = coverInput ? resolveInterviewCover(briefRoot, coverInput, rel) : { hasCover: false, coverRel: "" };
  const order = typeof catOverride.order === "number" ? catOverride.order : null;

  return {
    meta: {
      rel,
      name: `${INTERVIEW_DIR}/${rel}`,
      title,
      category,
      date,
      status,
      isAnchor,
      summary,
      outline,
      readMin,
      outputs,
      tags,
      hasCover: coverInfo.hasCover,
      coverRel: coverInfo.coverRel,
      ...(order !== null ? { order } : {})
    },
    body
  };
}

export function loadInterviewCatalog(workspaceDir) {
  const catMap = new Map();
  for (const sys of SYSTEM_INTERVIEW_CATEGORIES) {
    catMap.set(sys.id, {
      id: sys.id,
      title: sys.title,
      system: true,
      order: sys.order,
      count: 0,
      filled: false
    });
  }
  const emptyResult = () => ({
    categories: [...catMap.values()],
    items: [],
    coverage: { filled: 0, total: SYSTEM_INTERVIEW_CATEGORIES.length },
    hasCustom: false
  });
  if (!workspaceDir) return emptyResult();
  const briefRoot = path.join(workspaceDir, INTERVIEW_DIR);
  if (!fs.existsSync(briefRoot) || !fs.statSync(briefRoot).isDirectory()) return emptyResult();

  const overrides = readInterviewCatalogMeta(briefRoot);
  for (const [id, ov] of overrides.categories.entries()) {
    if (catMap.has(id)) {
      const existing = catMap.get(id);
      catMap.set(id, {
        ...existing,
        title: ov.title || existing.title,
        order: typeof ov.order === "number" && SYSTEM_CATEGORY_IDS.has(id) ? existing.order : existing.order
      });
    } else {
      catMap.set(id, {
        id,
        title: ov.title || id,
        system: false,
        order: typeof ov.order === "number" ? ov.order : 100 + catMap.size,
        count: 0,
        filled: false
      });
    }
  }

  const mdRels = walkMd(briefRoot, briefRoot, []).sort((a, b) => {
    const aRoot = !a.includes("/");
    const bRoot = !b.includes("/");
    if (aRoot !== bRoot) return aRoot ? -1 : 1;
    const ai = SYSTEM_FILE_ORDER.indexOf(a);
    const bi = SYSTEM_FILE_ORDER.indexOf(b);
    if (ai !== -1 || bi !== -1) {
      if (ai !== -1 && bi !== -1) return ai - bi;
      return ai !== -1 ? -1 : 1;
    }
    return a.localeCompare(b);
  });

  const items = [];
  for (const rel of mdRels) {
    const abs = safeDocPath(briefRoot, rel);
    if (!abs) continue;
    let raw = "";
    try { raw = fs.readFileSync(abs, "utf8"); } catch { continue; }
    const catOverride = overrides.items.get(rel) || {};
    const { meta } = buildInterviewItemMeta(briefRoot, rel, raw, catOverride);
    items.push(meta);
    if (!catMap.has(meta.category)) {
      catMap.set(meta.category, {
        id: meta.category,
        title: meta.category,
        system: false,
        order: 100 + catMap.size,
        count: 0,
        filled: false
      });
    }
    const catRec = catMap.get(meta.category);
    catRec.count++;
    catRec.filled = true;
  }

  items.sort((a, b) => {
    const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
    const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
    if (ao !== bo) return ao - bo;
    return 0;
  });
  for (const item of items) delete item.order;

  const categories = [...catMap.values()].sort((a, b) => {
    if (a.system !== b.system) return a.system ? -1 : 1;
    if (a.order !== b.order) return a.order - b.order;
    return a.id.localeCompare(b.id);
  });
  const filled = categories.filter((c) => c.system && c.filled).length;
  const hasCustom = categories.some((c) => !c.system);

  return {
    categories,
    items,
    coverage: { filled, total: SYSTEM_INTERVIEW_CATEGORIES.length },
    hasCustom
  };
}

export function readInterviewPage(workspaceDir, rel) {
  const cleanRel = normalizeBriefRel(rel);
  if (!workspaceDir || !cleanRel || cleanRel === ".") {
    return { page: cleanRel, content: "", text: "", error: "Missing page" };
  }
  const briefRoot = path.join(workspaceDir, INTERVIEW_DIR);
  const abs = safeDocPath(briefRoot, cleanRel);
  if (!abs) {
    return { page: cleanRel, content: "", text: "", error: `Invalid path: ${cleanRel}` };
  }
  if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
    return { page: cleanRel, content: "", text: "", error: `File not found: ${cleanRel}` };
  }
  let raw = "";
  try {
    raw = fs.readFileSync(abs, "utf8");
  } catch (err) {
    return { page: cleanRel, content: "", text: "", error: err && err.message ? err.message : String(err) };
  }
  const overrides = readInterviewCatalogMeta(briefRoot);
  const normRel = path.relative(briefRoot, abs).split(path.sep).join("/");
  const catOverride = overrides.items.get(normRel) || {};
  const { meta, body } = buildInterviewItemMeta(briefRoot, normRel, raw, catOverride);
  return {
    page: normRel,
    ...meta,
    content: body,
    text: body
  };
}

export function readInterviewCover(workspaceDir, rel) {
  const cleanRel = normalizeBriefRel(rel);
  if (!workspaceDir || !cleanRel || cleanRel === ".") {
    return { cover: cleanRel, dataUrl: "", error: "Missing cover" };
  }
  const briefRoot = path.join(workspaceDir, INTERVIEW_DIR);
  const info = resolveInterviewCover(briefRoot, cleanRel, "");
  if (!info.hasCover || !info.abs) {
    return { cover: cleanRel, dataUrl: "", error: info.error || "Cover unavailable" };
  }
  try {
    const buf = fs.readFileSync(info.abs);
    if (buf.length > MAX_INTERVIEW_COVER_BYTES) {
      return { cover: info.coverRel, dataUrl: "", error: `Cover exceeds ${MAX_INTERVIEW_COVER_BYTES} bytes` };
    }
    const mime = INTERVIEW_COVER_MIME[info.ext];
    return {
      cover: info.coverRel,
      mime,
      size: buf.length,
      dataUrl: `data:${mime};base64,${buf.toString("base64")}`
    };
  } catch (err) {
    return { cover: cleanRel, dataUrl: "", error: err && err.message ? err.message : String(err) };
  }
}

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
  return {
    id, title: toc.title || fallbackTitle, toc, pages, unlisted,
    tocPages: referenced.size,
    pagesTotal: Object.keys(pages).length,
    missingPages: Object.values(pages).filter((p) => p.missing).length,
    unlistedPages: unlisted.length
  };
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
  // Page counts a dashboard can trust: the first language's book was being
  // read as "2 pages" before (that was the language count). `tocPages` is the
  // in-toc count; `pagesTotal` includes unlisted files on disk.
  const firstLang = langs[0] || "";
  const firstPages = firstLang ? Object.values(pages[firstLang] || {}) : [];
  return {
    id, title: toc.title || fallbackTitle, toc, langs, pages, unlisted,
    tocPages: referenced.size,
    pagesTotal: firstPages.length,
    missingPages: firstPages.filter((p) => p.missing).length,
    unlistedPages: firstLang ? (unlisted[firstLang] || []).length : 0
  };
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
  return {
    id, title: fallbackTitle, toc, pages, unlisted: [],
    tocPages: Object.keys(pages).length,
    pagesTotal: Object.keys(pages).length,
    missingPages: Object.values(pages).filter((p) => p.missing).length,
    unlistedPages: 0
  };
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

