import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { buildBrokerRows } from "./broker-data.mjs";

// ---- card parsing (mirrors .forma/dashboard/lib/card.cjs + data/board-card.cjs + data/attempts.cjs) ----

export const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const ZONE_LABELS = {
  task: ["Task", "\u0417\u0430\u0434\u0430\u0447\u0430"],
  kit: ["Kit", "\u0421\u043d\u0430\u0440\u044f\u0436\u0435\u043d\u0438\u0435"],
  history: ["History", "\u0418\u0441\u0442\u043e\u0440\u0438\u044f"],
  result: ["Result", "\u0420\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442"]
};

export function zone(text, key) {
  const labels = ZONE_LABELS[key].map(escapeRe).join("|");
  const head = new RegExp("^##\\s+(?:" + labels + ")(?:\\s*$|\\s|<!--)");
  const anchor = new RegExp("<!--\\s*k:zone\\." + key + "\\s*-->");
  const lines = String(text).split(/\r?\n/);
  const i = lines.findIndex((l) => head.test(l) || (l.startsWith("## ") && anchor.test(l)));
  if (i < 0) return "";
  let end = lines.findIndex((l, k) => k > i && l.startsWith("## "));
  if (end < 0) end = lines.length;
  return lines.slice(i + 1, end).join("\n").trim();
}

export function parseFrontmatter(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const fm = {};
  if (!m) return fm;
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z][a-zA-Z0-9_]*):\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1];
    const val = kv[2].trim();
    if (val === "null") { fm[key] = null; continue; }
    if (val.startsWith('"') && val.endsWith('"')) { fm[key] = val.slice(1, -1); continue; }
    if (val.startsWith("[") && val.endsWith("]")) {
      fm[key] = val.slice(1, -1).split(",").map((s) => s.trim().replace(/^"|"$/g, "")).filter(Boolean);
      continue;
    }
    fm[key] = val;
  }
  return fm;
}

// ---- spend lines (AGENTS.md §3; the legacy Russian wording is read, never rewritten) ----

export const DIGITS = "\\d[\\d \\u00a0\\u202f]*?";
// Groups: 1 node, 2 date, 3 tokens, 4 cache-read, 5 seconds, 6 turns, 7 $, 8 provider, 9 tail.
export const SPEND_SOURCE =
  "`([^`]+)`,\\s*(\\d{4}-\\d{2}-\\d{2}):\\s*attempt,\\s*(" + DIGITS + "|unknown)\\s*tokens?(?![A-Za-z])" +
  "(?:\\s*\\(\\s*(" + DIGITS + ")\\s*cache-read\\s*\\)|\\s*\\(\\s*cache-read unknown\\s*\\))?" +
  "(?:,\\s*(?:" + DIGITS + "\\s*out(?![A-Za-z])|out unknown))?" +
  "(?:,\\s*(\\d+|unknown)\\s*s(?![A-Za-z]))?" +
  "(?:,\\s*(\\d+)\\s*turns?(?![A-Za-z]))?" +
  "(?:,\\s*\\$([\\d.]+)\\s*\\(([^)]+)\\))?" +
  "([^\\n—]*)";
export const SPEND_LINE_RE = new RegExp("^-\\s*" + SPEND_SOURCE);
export const CLAIM_RE = /\d{4}-\d{2}-\d{2}:\s*attempt,/;
export const ID_UNKNOWN_RE = /`?id unknown`?\s*—/;
export const OUT_RE = new RegExp(",\\s*(" + DIGITS + ")\\s*out(?![A-Za-z])");
export const SESSION_WINDOW_END_RE = /(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)/;
export const BATCH_SHARE_RE = /\(batch\s+(\d+)\/(\d+)\)/;

export const RETURN_RE = /:\s*(?:task check|\u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0430 \u0437\u0430\u0434\u0430\u0447\u0438)\b[^—]*—?\s*(?:[^—]*\b)?(?:\u043d\u0435 \u043f\u0440\u043e\u0439\u0434\u0435\u043d|not passed)/i;
// Broader return forms the trace classifier (production-data.mjs) also counts:
// a line opening with the return word, or naming the node it returns to. The
// board counter previously matched only the narrow RETURN_RE above and so
// reported zero returns for every project.
export const RETURN_LOOSE_RE = /(?:^|\u2014\s*|: )(?:\u0432\u043e\u0437\u0432\u0440\u0430\u0442|return(?:ed|s)?|check\s+failed)(?![\p{L}\d])/iu;
export const RETURN_TO_RE = /\b(?:\u0432\u043e\u0437\u0432\u0440\u0430\u0442\s+(?:\u0432|\u043d\u0430|\u043a)\s+`?(?:Kit|Spec|Intent|Run|Core)\b|return(?:ed|s)?\s+to\s+`?(?:Kit|Spec|Intent|Run|Core)\b)/i;
export const ROUTE_LEN_RE = /:\s*(?:\u043c\u0430\u0440\u0448\u0440\u0443\u0442\s*|route\s+)?route-\d+\s*→\s*route-\d+\s*—/;
export const APPROVAL_RE = /human approved|human accepted|\u0447\u0435\u043b\u043e\u0432\u0435\u043a \u043e\u0434\u043e\u0431\u0440\u0438\u043b|\u0447\u0435\u043b\u043e\u0432\u0435\u043a \u043f\u0440\u0438\u043d\u044f\u043b|\u043e\u0434\u043e\u0431\u0440\u0438\u043b/i;
export const HUMAN_RE = /awaiting a decision|awaiting decision|\u043e\u0436\u0438\u0434\u0430\u0435\u0442 \u0440\u0435\u0448\u0435\u043d\u0438\u044f|\u043e\u0436\u0438\u0434\u0430\u044e\u0442 \u0440\u0435\u0448\u0435\u043d\u0438\u044f|\u043e\u0436\u0438\u0434\u0430\u043d\u0438\u0435 \u0440\u0435\u0448\u0435\u043d\u0438\u044f|\u0436\u0434\u0451\u0442 \u0440\u0435\u0448\u0435\u043d\u0438\u044f/i;

// Route stage dates and route lines go by history keys (mirrors .forma/dashboard/data/board-card.cjs).
const dateOfLine = (history, re) => {
  const l = history.find((x) => re.test(x));
  const m = l && l.match(/\d{4}-\d{2}-\d{2}/);
  return m ? m[0] : "";
};
export function routeDatesOf(history) {
  return {
    approve: dateOfLine(history, APPROVAL_RE),
    check: dateOfLine(history, /:\s*(?:review|check|\u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0430)/i),
    accept: dateOfLine(history, /:\s*(?:accepted|human accepted|\u043f\u0440\u0438\u043d\u044f\u0442|\u0441\u0434\u0430\u043d)/i)
  };
}
export function routeLinesOf(history) {
  return history.filter((l) => /route-\d/i.test(l) || /:\s*(?:route|\u043c\u0430\u0440\u0448\u0440\u0443\u0442)\b/i.test(l));
}

export const spaceless = (s) => Number(String(s).replace(/[\s\u00a0\u202f]/g, ""));

export function toEnglish(line) {
  const s = String(line);
  const cut = s.indexOf("—");
  const head = cut === -1 ? s : s.slice(0, cut);
  const rest = cut === -1 ? "" : s.slice(cut);
  const en = head
    .replace(/(\d{4}-\d{2}-\d{2}:\s*)\u0437\u0430\u0445\u043e\u0434,/g, "$1attempt,")
    .replace(new RegExp("(attempt,\\s*" + DIGITS + ")\\s*\u0442\u043e\u043a\u0435\u043d[\u0430-\u044f\u0451]*", "gu"), "$1 tokens")
    .replace(/\(\s*tokens unknown\s*\)/g, "unknown tokens")
    .replace(/\(\s*time unknown\s*\)/g, "unknown s")
    .replace(/\(\s*\u043a\u044d\u0448-\u0447\u0442\u0435\u043d\u0438\u0435 \u043d\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043d\u043e\s*\)/g, "(cache-read unknown)")
    .replace(/(\d)\s*\u043a\u044d\u0448[^)]*\)/g, "$1 cache-read)")
    .replace(/id \u043d\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u0435\u043d/g, "id unknown")
    .replace(/(,\s*\d+)\s*\u0441(?![\u0430-\u044f\u0451])/g, "$1 s");
  return en + rest;
}

/** One canonical spend line -> a record; `null` when the line is not a well-formed attempt. */
export function spendRecord(line, file) {
  const english = toEnglish(line.trim());
  const m = SPEND_LINE_RE.exec(english);
  if (!m) return null;
  const tokensUnknown = m[3] === "unknown";
  const rawTokens = tokensUnknown ? null : spaceless(m[3]);
  if (!tokensUnknown && !Number.isFinite(rawTokens)) return null;
  const cache = m[4] != null ? spaceless(m[4]) : null;
  if (cache != null && !Number.isFinite(cache)) return null;
  const sec = m[5] != null && m[5] !== "unknown" ? Number(m[5]) : null;
  if (sec != null && !Number.isFinite(sec)) return null;
  // economy.cjs canon: R greater than N means N was written without cache, total N + R.
  const tokens = !tokensUnknown && cache != null && cache > rawTokens ? rawTokens + cache : rawTokens;
  const tail = m[9] || "";
  const idm = !ID_UNKNOWN_RE.test(english) && /`([^`\s]+)`\s*$/.exec(tail);
  const tag = /—\s*([a-z][a-z0-9-]*):/.exec(english);
  const out = OUT_RE.exec(cutOf(english));
  let dedupKey = null;
  if (idm) {
    if (/card-session-spend/.test(english)) {
      const end = SESSION_WINDOW_END_RE.exec(english);
      dedupKey = path.basename(file) + "|" + idm[1] + "|" + (end ? end[1] : "");
    } else {
      const batch = BATCH_SHARE_RE.exec(english);
      dedupKey = batch
        ? path.basename(file) + "|" + idm[1] + "|batch|" + batch[1] + "/" + batch[2]
        : [idm[1], m[3], m[4] ?? "", m[5] ?? ""].join("|");
    }
  }
  return {
    tokens,
    rawTokens,
    tokensUnknown,
    cache,
    sec,
    out: out ? spaceless(out[1]) : null,
    usd: m[7] ? parseFloat(m[7]) : 0,
    engine: tag ? tag[1] : "untagged",
    dedupKey
  };
}

export function cutOf(line) {
  const cut = line.indexOf("—");
  return cut === -1 ? line : line.slice(0, cut);
}

/** All well-formed attempt records of a card (the whole file, items only - like data/attempts.cjs). */
export function parseAttempts(raw, file) {
  const out = [];
  for (const line of String(raw).split(/\r?\n/)) {
    const t = line.trim();
    if (!t.startsWith("- ")) continue;
    if (!CLAIM_RE.test(toEnglish(t))) continue;
    const rec = spendRecord(t, file);
    if (rec) out.push(rec);
  }
  return out;
}

/** Lines that claim a spend entry but do not parse - named, never counted. */
export function parseMalformed(raw) {
  const out = [];
  for (const line of String(raw).split(/\r?\n/)) {
    const t = line.trim();
    if (!t.startsWith("- ")) continue;
    const en = toEnglish(t);
    if (!CLAIM_RE.test(en)) continue;
    if (!SPEND_LINE_RE.exec(en)) out.push(en.replace(/^-\s*/, "").slice(0, 180));
  }
  return out;
}

/** The board's view of a card's spend (`data/board-card.cjs`): per engine, unknown counted apart. */
export function spendOf(history) {
  const spend = { lines: 0, unknown: 0, tokens: 0, cache: 0, tokensCached: 0, sec: 0, out: 0, byEngine: {} };
  for (const raw of history) {
    const l = toEnglish(raw);
    if (!/: attempt,/.test(l)) continue;
    spend.lines++;
    const tag = (/—\s*([a-z][a-z0-9-]*):/.exec(l) || [])[1] || "untagged";
    const E = spend.byEngine[tag] || (spend.byEngine[tag] = { tokens: 0, cache: 0, lines: 0, unknown: 0, mixed: false });
    E.lines++;
    const sec = /,\s*(\d+)\s*s(?![A-Za-z])/.exec(l);
    if (sec) spend.sec += Number(sec[1]);
    const out = OUT_RE.exec(cutOf(l));
    if (out) spend.out += spaceless(out[1]);
    const t = new RegExp("attempt,\\s*(" + DIGITS + ")\\s*tokens?(?![A-Za-z])").exec(l);
    if (!t || spaceless(t[1]) === 0) { spend.unknown++; E.unknown++; continue; }
    const n = spaceless(t[1]);
    E.tokens += n;
    spend.tokens += n;
    const r = new RegExp("\\((" + DIGITS + ")\\s*cache-read\\)").exec(l);
    if (r) {
      const c = spaceless(r[1]);
      E.cache += c;
      spend.cache += c;
      spend.tokensCached += n;
      if (c > n) E.mixed = true;
    }
  }
  return spend;
}

// ---- kit units ----

export const KIT_UNITS = ["role", "skill", "tool", "access", "data", "model"];
export const KIT_LABELS = {
  role: ["Role", "\u0420\u043e\u043b\u044c"],
  skill: ["Skill", "\u0421\u043a\u0438\u043b\u043b", "\u041d\u0430\u0432\u044b\u043a", "\u0423\u043c\u0435\u043d\u0438\u044f"],
  tool: ["Tool", "\u0418\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442"],
  access: ["Access", "\u0414\u043e\u0441\u0442\u0443\u043f"],
  data: ["Data", "\u0414\u0430\u043d\u043d\u044b\u0435"],
  model: ["Model", "\u041c\u043e\u0434\u0435\u043b\u044c"]
};
export const KIT_KEY = new RegExp(
  "(?:^|[\\s.·(;])((?:" + Object.values(KIT_LABELS).flat().map(escapeRe).join("|") + ")\\p{L}{0,3})(?![\\p{L}])\\s*[:—–·-]?\\s*",
  "gu"
);

export function kitPartsOf(kit) {
  const parts = {};
  const flat = kit.replace(/\*\*/g, "");
  const hits = [...flat.matchAll(KIT_KEY)];
  hits.forEach((m, i) => {
    const unit = KIT_UNITS.find((u) => KIT_LABELS[u].some((lbl) => m[1].startsWith(lbl)));
    if (!unit) return;
    const end = hits[i + 1] ? hits[i + 1].index : undefined;
    const val = flat
      .slice(m.index + m[0].length, end)
      .replace(/^[\s·.:;-]+|[\s·.;-]+$/g, "")
      .replace(/\s*\n\s*-?\s*/g, " ");
    if (val) parts[unit] = (parts[unit] ? parts[unit] + " · " : "") + val;
  });
  return parts;
}

export function accessStatus(kitParts) {
  const text = kitParts.access;
  if (text == null) return null;
  if (/unconfirmed|\u043d\u0435\u043f\u043e\u0434\u0442\u0432\u0435\u0440\u0436\u0434/i.test(text)) return false;
  if (/confirmed|not needed|none|\u043f\u043e\u0434\u0442\u0432\u0435\u0440\u0436\u0434|\u043d\u0435 \u043d\u0443\u0436\u0435\u043d|\u043d\u0435 \u0442\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044f/i.test(text)) return true;
  return text ? "unknown" : false;
}

export function readinessOf({ labels, fields, kitParts, history, attempts }) {
  const route = labels.find((l) => /^route-\d$/.test(l)) || null;
  const kitUnits = KIT_UNITS.filter((u) => kitParts[u]);
  const budgetN = parseInt(fields[3], 10);
  return {
    goal: labels.filter((l) => l.startsWith("goal-")).length === 1,
    task: fields.length >= 5 && fields.slice(0, 5).every(Boolean),
    kitUnits,
    kit: kitUnits.length === 6,
    route: !!route,
    approval: /^route-[0-5]$/.test(route || "") ? history.some((l) => APPROVAL_RE.test(l)) : null,
    access: accessStatus(kitParts),
    budgetLeft: Number.isFinite(budgetN) ? budgetN - attempts : null,
    deps: labels.filter((l) => /^after-card-\d+$/.test(l)).map((l) => l.replace("after-", "")),
    depsOpen: [],
    gate: /check:/.test(fields[2] || "")
  };
}

/**
 * A card with everything the dashboard needs. `detail` adds the heavy texts (kit/history/result) -
 * they are delivered by `card_detail` on demand, keeping the poll payload small.
 */
export function readCard(filePath, isDone) {
  const raw = fs.readFileSync(filePath, "utf8");
  const fm = parseFrontmatter(raw);
  const base = path.basename(filePath, ".md");
  const code = (base.match(/^card-\d+/) || [fm.id || base])[0];
  const titleMatch = raw.match(/^#\s+(.+)$/m);
  const title = (titleMatch ? titleMatch[1].trim() : base).replace(/^card-\d+\s*·\s*/, "");
  const labels = Array.isArray(fm.labels) ? fm.labels : [];
  const taskZone = zone(raw, "task");
  const fields = taskZone.split("|").map((s) => s.trim());
  const history = zone(raw, "history").split(/\r?\n/).filter((l) => l.startsWith("- ")).map((l) => l.slice(2));
  const kit = zone(raw, "kit");
  const kitParts = kitPartsOf(kit);
  const spend = spendOf(history);
  const ready = readinessOf({ labels, fields, kitParts, history, attempts: spend.lines });

  let returns = 0;
  let routeLengthened = 0;
  const returnsByNode = {};
  for (const l of history) {
    if (RETURN_RE.test(l) || RETURN_LOOSE_RE.test(l) || RETURN_TO_RE.test(l)) {
      returns++;
      const node = (l.match(/^`(\w+)`,/) || [])[1] || "unknown";
      returnsByNode[node] = (returnsByNode[node] || 0) + 1;
    }
    if (ROUTE_LEN_RE.test(l)) routeLengthened++;
  }

  const status = isDone ? "done" : (fm.status || "backlog");
  const card = {
    _file: filePath,
    id: fm.id || base,
    code,
    num: parseInt((code.match(/\d+/) || ["0"])[0], 10),
    title,
    status,
    priority: fm.priority || "medium",
    assignee: fm.assignee ?? null,
    epic: fm.epic || "",
    labels,
    goal: labels.find((l) => l.startsWith("goal-")) || null,
    route: labels.find((l) => /^route-\d$/.test(l)) || null,
    kind: ((fields[0] || "").split("·")[1] || "").trim(),
    delivers: fields[1] || "",
    criterion: fields[2] || "",
    budget: fields[3] || "",
    next: fields[4] || "",
    created: fm.created || null,
    modified: fm.modified || fm.created || null,
    completedAt: fm.completedAt || null,
    done: isDone,
    attempts: spend.lines,
    spend,
    ready,
    kitParts,
    returns,
    returnsByNode,
    routeLengthened,
    humanFlag: HUMAN_RE.test(raw) && status !== "done",
    routeDates: routeDatesOf(history),
    routeLines: routeLinesOf(history),
    historySpend: history.filter((l) => /: attempt,/.test(toEnglish(l))),
    lastEvent: history[history.length - 1] || ""
  };
  return {
    card,
    records: parseAttempts(raw, filePath),
    malformed: parseMalformed(raw),
    kit,
    history,
    result: zone(raw, "result")
  };
}

/** The card as the board/table list it - without kit/history/result texts (those come from `card_detail`). */
export function compactCard(c) {
  const card = {
    code: c.code,
    num: c.num,
    title: c.title,
    status: c.status,
    priority: c.priority,
    assignee: c.assignee,
    epic: c.epic,
    labels: c.labels,
    goal: c.goal,
    route: c.route,
    kind: c.kind,
    modified: c.modified,
    completedAt: c.completedAt,
    done: c.done,
    attempts: c.attempts,
    spend: {
      lines: c.spend.lines,
      tokens: c.spend.tokens,
      cache: c.spend.cache,
      tokensCached: c.spend.tokensCached,
      unknown: c.spend.unknown,
      sec: c.spend.sec,
      out: c.spend.out,
      byEngine: c.spend.byEngine || {}
    },
    ready: c.done ? null : c.ready,
    routeDates: c.routeDates || null,
    routeLines: c.done ? undefined : c.routeLines,
    links: c.links || null,
    returns: c.returns,
    returnsByNode: c.returnsByNode,
    routeLengthened: c.routeLengthened,
    humanFlag: c.humanFlag
  };
  // "where next" is an open card's field; a closed card's is the closure line, shown in the modal
  if (!c.done) card.next = (c.next || "").slice(0, 200);
  return card;
}

// ---- card links (mirrors .forma/dashboard/data/board.cjs linkCards): materials, mentions, ADRs, commits ----

const mentionRe = (code) => {
  const n = code.replace("card-", "");
  return new RegExp("(card-" + n + "(?!\\d)|[\u041a\u043a]\u0430\u0440\u0442\u043e\u0447\u043a\u0430\\p{L}*\\s+" + n + "(?!\\d))", "u");
};

function readAdrs(workspaceDir) {
  const dir = path.join(workspaceDir, "project", "adr");
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const f of fs.readdirSync(dir).filter((x) => /^\d{4}-.*\.md$/.test(x))) {
    try { out.push({ f, t: fs.readFileSync(path.join(dir, f), "utf8") }); } catch {}
  }
  return out;
}

function readCommits(workspaceDir) {
  try {
    const out = execFileSync("git", ["log", "--pretty=format:%h%x09%ad%x09%s", "--date=short"], {
      cwd: workspaceDir, encoding: "utf8", maxBuffer: 1 << 26, stdio: ["ignore", "pipe", "ignore"], windowsHide: true
    });
    return out.split("\n").map((l) => l.split("\t"));
  } catch { return []; }
}

function attachCardLinks(workspaceDir, internals) {
  const cardsDir = path.join(workspaceDir, "project", "cards");
  const adrs = readAdrs(workspaceDir);
  const commits = readCommits(workspaceDir);
  const texts = internals.map((x) => {
    try { return fs.readFileSync(x.parsed.card._file || "", "utf8"); } catch { return ""; }
  });
  internals.forEach((x, i) => {
    const code = x.parsed.card.code;
    const re = mentionRe(code);
    const md = path.join(cardsDir, code);
    let materials = [];
    try {
      if (fs.existsSync(md)) {
        materials = fs.readdirSync(md, { recursive: true }).map(String)
          .filter((f) => { try { return fs.statSync(path.join(md, f)).isFile(); } catch { return false; } });
      }
    } catch {}
    const mentions = internals.filter((o, j) => j !== i && re.test(texts[j] || "")).map((o) => o.parsed.card.code);
    const cardAdrs = adrs.filter((a) => re.test(a.t)).map((a) => a.f);
    const cardCommits = commits.filter((row) => re.test(row[2] || "")).slice(0, 15);
    x.parsed.card.links = materials.length || mentions.length || cardAdrs.length || cardCommits.length
      ? { materials, mentions, adrs: cardAdrs, commits: cardCommits }
      : null;
  });
}

// ---- totals (mirrors .forma/dashboard/data/cards.cjs: deduplicated, cache-normalized) ----

export function emptyEco() {
  return {
    attempts: 0, attemptsRecorded: 0, unknown: 0, malformed: 0,
    tokens: 0, cache: 0, tokensCached: 0, sec: 0, out: 0, usd: 0,
    byEngine: {}, returnsByNode: {}, returns: 0, routeLengthened: 0,
    withAttempts: 0, maxAttempts: 0, avg: 0, cacheShare: null, unknownShare: 0
  };
}

export function addRecord(eco, rec) {
  eco.attempts++;
  const E = eco.byEngine[rec.engine] || (eco.byEngine[rec.engine] = { tokens: 0, cache: 0, lines: 0, unknown: 0, mixed: false });
  E.lines++;
  if (rec.tokensUnknown) {
    eco.unknown++;
    E.unknown++;
  } else {
    eco.tokens += rec.tokens;
    E.tokens += rec.tokens;
    if (rec.cache != null) eco.tokensCached += rec.tokens;
  }
  if (rec.cache != null) {
    eco.cache += rec.cache;
    E.cache += rec.cache;
    if (!rec.tokensUnknown && rec.cache > rec.rawTokens) E.mixed = true;
  }
  if (rec.sec != null) eco.sec += rec.sec;
  if (rec.out != null) eco.out += rec.out;
  eco.usd += rec.usd || 0;
}

export const PRIO_KEYS = ["high", "medium", "low"];

export function loadBoard(workspaceDir) {
  const out = {
    cards: [], hasBoard: false,
    stats: {
      total: 0, done: 0, active: 0, progressPct: 0,
      byStatus: {}, byPriority: { high: 0, medium: 0, low: 0 },
      epics: [], goalAgg: new Map(), eco: emptyEco(), brokerRows: []
    }
  };
  if (!workspaceDir) return out;
  const featuresDir = path.join(workspaceDir, ".devtool", "features");
  if (!fs.existsSync(featuresDir)) return out;
  out.hasBoard = true;

  const internals = [];
  const dirs = [
    { dir: featuresDir, done: false },
    { dir: path.join(featuresDir, "done"), done: true }
  ];
  for (const { dir, done } of dirs) {
    let names = [];
    try { names = fs.readdirSync(dir).filter((f) => f.startsWith("card-") && f.endsWith(".md")).sort(); } catch { continue; }
    for (const name of names) {
      try { internals.push({ parsed: readCard(path.join(dir, name), done), done }); } catch {}
    }
  }

  const doneCodes = new Set(internals.filter((x) => x.parsed.card.status === "done").map((x) => x.parsed.card.code));
  for (const x of internals) {
    x.parsed.card.ready.depsOpen = x.parsed.card.ready.deps.filter((d) => !doneCodes.has(d));
  }
  attachCardLinks(workspaceDir, internals);

  const { stats } = out;
  const seen = new Set();
  const epicAgg = new Map();
  const goalAgg = new Map();
  const modelAgg = new Map();

  for (const x of internals) {
    const c = x.parsed.card;
    out.cards.push(compactCard(c));
    stats.total++;
    stats.byStatus[c.status] = (stats.byStatus[c.status] || 0) + 1;
    if (c.status === "done") stats.done++;
    stats.byPriority[PRIO_KEYS.includes(c.priority) ? c.priority : "medium"]++;

    const demo = c.labels.includes("demo"); // a demonstration cycle is not the project's spend
    let kept = [];
    let tokens = 0;
    let cache = 0;
    if (!demo) {
      for (const rec of x.parsed.records) {
        stats.eco.attemptsRecorded++;
        if (rec.dedupKey) {
          if (seen.has(rec.dedupKey)) continue;
          seen.add(rec.dedupKey);
        }
        kept.push(rec);
        addRecord(stats.eco, rec);
        if (!rec.tokensUnknown) tokens += rec.tokens;
        if (rec.cache != null) cache += rec.cache;
      }
      stats.eco.malformed += x.parsed.malformed.length;
    }
    stats.eco.returnsByNode = stats.eco.returnsByNode;
    for (const [n, k] of Object.entries(c.returnsByNode)) stats.eco.returnsByNode[n] = (stats.eco.returnsByNode[n] || 0) + k;
    stats.eco.returns += c.returns;
    stats.eco.routeLengthened += c.routeLengthened;

    // Broker table input: the real card's Kit model, with its deduped attempts and seconds.
    // The model unit is often prose around the address, so the first address-like token wins
    // (bare fallbacks are filtered again in buildBrokerRows - «default» is not a model).
    if (!demo) {
      const modelText = String((c.kitParts && c.kitParts.model) || "").replace(/`/g, "");
      const addrHit = modelText.match(/[a-z][a-z0-9-]*[/:][a-z0-9][a-z0-9._-]*(?:\/[a-z0-9][a-z0-9._-]*)*/i);
      const modelRaw = addrHit ? addrHit[0] : (modelText.split(/\s+/)[0] || "").replace(/[,.;:)\]]+$/, "");
      if (modelRaw) {
        const agg = modelAgg.get(modelRaw) || { cards: 0, attempts: 0, sec: 0 };
        agg.cards++;
        agg.attempts += kept.length;
        agg.sec += kept.reduce((sum, r) => sum + (r.sec || 0), 0);
        modelAgg.set(modelRaw, agg);
      }
    }

    const eKey = c.epic || "\u0411\u0435\u0437 \u044d\u043f\u0438\u043a\u0430";
    const e = epicAgg.get(eKey) || { epic: eKey, count: 0, byStatus: {}, attempts: 0, tokens: 0, cache: 0 };
    e.count++;
    e.byStatus[c.status] = (e.byStatus[c.status] || 0) + 1;
    e.attempts += kept.length;
    e.tokens += tokens;
    e.cache += cache;
    epicAgg.set(eKey, e);

    for (const label of c.labels) {
      if (!label.startsWith("goal-")) continue;
      const g = goalAgg.get(label) || { label, cards: 0, done: 0, attempts: 0, tokens: 0, cache: 0 };
      g.cards++;
      if (c.status === "done") g.done++;
      g.attempts += kept.length;
      g.tokens += tokens;
      g.cache += cache;
      goalAgg.set(label, g);
    }
    if (c.attempts > 0) {
      stats.eco.withAttempts++;
      stats.eco.maxAttempts = Math.max(stats.eco.maxAttempts, c.attempts);
    }
  }

  stats.active = stats.total - stats.done;
  stats.progressPct = stats.total ? Math.round((stats.done / stats.total) * 100) : 0;
  stats.eco.avg = stats.eco.withAttempts ? Math.round((stats.eco.attempts / stats.eco.withAttempts) * 100) / 100 : 0;
  stats.eco.unknownShare = stats.eco.attempts ? Math.round((stats.eco.unknown / stats.eco.attempts) * 100) : 0;
  stats.eco.cacheShare = stats.eco.tokensCached ? Math.round((stats.eco.cache / stats.eco.tokensCached) * 100) : null;
  stats.eco.usd = Math.round(stats.eco.usd * 1e6) / 1e6;

  stats.epics = [...epicAgg.values()]
    .map((e) => ({ ...e, pct: e.count ? Math.round(((e.byStatus.done || 0) / e.count) * 100) : 0 }))
    .sort((a, b) => a.epic.localeCompare(b.epic, "ru"));
  stats.goalAgg = goalAgg;
  stats.activeEpics = stats.epics.filter((e) => (e.byStatus.done || 0) < e.count).length;
  stats.epicCount = stats.epics.length;
  stats.brokerRows = buildBrokerRows(workspaceDir, modelAgg);
  return out;
}

/**
 * Role usage from `## Kit` across the board: the first word of each card's
 * Role unit, counted. Rows that are not catalog addresses (normalize to prose
 * like "external") are kept aside as `prose` - the UI shows catalog usage and
 * raw prose separately instead of merging them into one "roles used" number.
 */
export function roleUsageOf(workspaceDir) {
  const out = { cardsWithKit: 0, cardsTotal: 0, distinct: 0, byRole: {}, prose: {} };
  if (!workspaceDir) return out;
  const featuresDir = path.join(workspaceDir, ".devtool", "features");
  const dirs = [featuresDir, path.join(featuresDir, "done")];
  const addrRe = /^[a-z][a-z0-9-]*$/i;
  for (const dir of dirs) {
    let names = [];
    try { names = fs.readdirSync(dir).filter((f) => f.startsWith("card-") && f.endsWith(".md")); } catch { continue; }
    for (const name of names) {
      out.cardsTotal++;
      let raw = "";
      try { raw = fs.readFileSync(path.join(dir, name), "utf8"); } catch { continue; }
      const kit = zone(raw, "kit");
      const roleText = String(kitPartsOf(kit).role || "").replace(/`/g, "").trim();
      if (!roleText) continue;
      out.cardsWithKit++;
      const first = roleText.split(/[\s\u00b7,;]/)[0] || "";
      if (!first) continue;
      if (addrRe.test(first)) out.byRole[first] = (out.byRole[first] || 0) + 1;
      else out.prose[first] = (out.prose[first] || 0) + 1;
    }
  }
  out.distinct = Object.keys(out.byRole).length + Object.keys(out.prose).length;
  return out;
}

