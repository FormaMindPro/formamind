// production-data.mjs - Wave 1 backend of the FormaMind «Production» tab.
// Zero external dependencies: node:fs and node:path only.
// Public contract (shared with production-data for Wave 2 integration in production-view):
//   buildProductionData(workspaceDir, options?), parseCardHistoryTrace(historyLines, cardMeta),
//   extractCardLinks(cards), computeProductionMetrics(stream, links).
// Nothing here is hardcoded to a project: the board is read from the workspace and every
// aggregate is derived from the parsed cards.

import fs from "node:fs";
import path from "node:path";

// ---------------------------------------------------------------------------
// small shared helpers
// ---------------------------------------------------------------------------

const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const ZONE_LABELS = {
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
  const m = String(raw).match(/^---\r?\n([\s\S]*?)\r?\n---/);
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

// ---- spend lines (same wording family as .forma/dashboard; legacy Russian is read, never rewritten) ----

const DIGITS = "\\d[\\d \\u00a0\\u202f]*?";
const CLAIM_RE = /\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2})?:\s*attempt,/;
const OUT_RE = new RegExp(",\\s*(" + DIGITS + ")\\s*out(?![A-Za-z])");
const RETURN_RE = /:\s*(?:task check|\u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0430 \u0437\u0430\u0434\u0430\u0447\u0438)\b[^—]*—?\s*(?:[^—]*\b)?(?:\u043d\u0435 \u043f\u0440\u043e\u0439\u0434\u0435\u043d|not passed)/i;
const HUMAN_RE = /awaiting a decision|awaiting decision|\u043e\u0436\u0438\u0434\u0430\u0435\u0442 \u0440\u0435\u0448\u0435\u043d\u0438\u044f|\u043e\u0436\u0438\u0434\u0430\u044e\u0442 \u0440\u0435\u0448\u0435\u043d\u0438\u044f|\u043e\u0436\u0438\u0434\u0430\u043d\u0438\u0435 \u0440\u0435\u0448\u0435\u043d\u0438\u044f|\u0436\u0434\u0451\u0442 \u0440\u0435\u0448\u0435\u043d\u0438\u044f/i;

const spaceless = (s) => Number(String(s).replace(/[\s\u00a0\u202f]/g, ""));

function cutOf(line) {
  const cut = String(line).indexOf("—");
  return cut === -1 ? String(line) : String(line).slice(0, cut);
}

function toEnglish(line) {
  const s = String(line);
  const cut = s.indexOf("—");
  const head = cut === -1 ? s : s.slice(0, cut);
  const rest = cut === -1 ? "" : s.slice(cut);
  const en = head
    .replace(/(\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2})?:\s*)\u0437\u0430\u0445\u043e\u0434,/g, "$1attempt,")
    .replace(new RegExp("(attempt,\\s*" + DIGITS + ")\\s*\u0442\u043e\u043a\u0435\u043d[\u0430-\u044f\u0451]*", "gu"), "$1 tokens")
    .replace(/\(\s*tokens unknown\s*\)/g, "unknown tokens")
    .replace(/\(\s*time unknown\s*\)/g, "unknown s")
    .replace(/\(\s*\u043a\u044d\u0448-\u0447\u0442\u0435\u043d\u0438\u0435 \u043d\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043d\u043e\s*\)/g, "(cache-read unknown)")
    .replace(/(\d)\s*\u043a\u044d\u0448[^)]*\)/g, "$1 cache-read)")
    .replace(/id \u043d\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u0435\u043d/g, "id unknown")
    .replace(/(,\s*\d+)\s*\u0441(?![\u0430-\u044f\u0451])/g, "$1 s");
  return en + rest;
}

function extractCallId(en) {
  const ticks = [...String(en).matchAll(/`([^`]+)`/g)].map((m) => m[1]);
  if (ticks.length <= 1) return null;
  const rest = ticks.slice(1).filter((t) => !/\s/.test(t) && !/^\d{4}-\d{2}-\d{2}$/.test(t));
  return rest.length ? rest[rest.length - 1] : null;
}

const MODEL_TOKEN_RE = /\b([a-z][a-z0-9-]*\/[a-z0-9][a-z0-9._-]*(?:\/[a-z0-9][a-z0-9._-]*)*)\b/g;
const FILE_EXT_RE = /\.(?:py|js|mjs|cjs|ts|tsx|jsx|md|json|jsonl|yml|yaml|html|css|txt|wav|mp3|jpg|jpeg|png|webp|svg|sh|ps1|bat|cmd|lock|zip|tar|gz|exe|whl|dmg)$/i;

function isLikelyModelId(token) {
  if (!token) return false;
  const clean = String(token).replace(/[.,;:)\]]+$/, "");
  if (!clean.includes("/") && !clean.includes(":")) return false;
  if (FILE_EXT_RE.test(clean)) return false;
  if (/card-\d+|\.md\//i.test(clean)) return false;
  if (/^T?\d+[:/]\d+/i.test(clean)) return false;
  if (/^[a-z]+-\d+\/[a-z]+-\d+$/i.test(clean)) return false;
  const parts = clean.split("/");
  const last = parts[parts.length - 1];
  // Real model IDs (e.g. deepseek-v4.1-flash, qwen4-max, jev-1.14) have a digit in the model segment.
  return /[a-z]/i.test(last) && /\d/.test(last);
}

function findModelInText(text) {
  const s = String(text || "");
  const extM = /`external\s+([^`\s]+)`/i.exec(s);
  if (extM) return extM[1];
  for (const m of s.matchAll(MODEL_TOKEN_RE)) {
    if (isLikelyModelId(m[1])) return m[1];
  }
  return null;
}

function extractModel(en) {
  const s = String(en);
  const usdM = /\$[\d.]+\s*\(([^)]+)\)/.exec(s);
  if (usdM && isLikelyModelId(usdM[1])) return usdM[1];
  const cut = s.indexOf("—");
  const tail = cut === -1 ? s : s.slice(cut);
  return findModelInText(tail);
}

/** One spend line -> fields of a per-attempt record; `null` when the line is not a spend claim. */
function parseSpendLine(line, cardMeta) {
  const en = toEnglish(String(line).replace(/^\s*-\s*/, ""));
  if (!CLAIM_RE.test(en)) return null;
  const tokensUnknown = /attempt,\s*unknown\s*tokens/i.test(en);
  const t = new RegExp("attempt,\\s*(" + DIGITS + ")\\s*tokens?(?![A-Za-z])").exec(en);
  const cache = new RegExp("\\((" + DIGITS + ")\\s*cache-read\\)").exec(en);
  const out = OUT_RE.exec(cutOf(en));
  const sec = /,\s*(\d+)\s*s(?![A-Za-z])/.exec(en);
  const usd = /\$([\d.]+)/.exec(en);
  const engine = (/—\s*([a-z][a-z0-9-]*):/.exec(en) || [])[1] || "untagged";
  return {
    engine,
    model: extractModel(en) || (cardMeta && cardMeta.model) || null,
    tokens: t && !tokensUnknown ? spaceless(t[1]) : null,
    cacheRead: cache ? spaceless(cache[1]) : null,
    out: out ? spaceless(out[1]) : null,
    sec: sec ? Number(sec[1]) : null,
    usd: usd ? parseFloat(usd[1]) : 0,
    callId: extractCallId(en),
    tokensUnknown: tokensUnknown || !t
  };
}

/** Card-level spend aggregate: `{ lines, tokens, cache, tokensCached, unknown, sec, out, usd, byEngine }`. */
export function spendOf(historyLines) {
  const spend = { lines: 0, unknown: 0, tokens: 0, cache: 0, tokensCached: 0, sec: 0, out: 0, usd: 0, byEngine: {} };
  for (const raw of historyLines || []) {
    const rec = parseSpendLine(raw, null);
    if (!rec) continue;
    spend.lines++;
    const E = spend.byEngine[rec.engine] || (spend.byEngine[rec.engine] = { tokens: 0, cache: 0, lines: 0, unknown: 0, mixed: false });
    E.lines++;
    spend.sec += rec.sec || 0;
    spend.out += rec.out || 0;
    spend.usd += rec.usd || 0;
    if (rec.tokensUnknown) { spend.unknown++; E.unknown++; continue; }
    const n = rec.tokens || 0;
    spend.tokens += n;
    E.tokens += n;
    if (rec.cacheRead != null) {
      spend.cache += rec.cacheRead;
      E.cache += rec.cacheRead;
      spend.tokensCached += n;
      if (rec.cacheRead > n) E.mixed = true;
    }
  }
  return spend;
}

// ---- kit units ----

const KIT_UNITS = ["role", "skill", "tool", "access", "data", "model"];
const KIT_LABELS = {
  role: ["Role", "\u0420\u043e\u043b\u044c"],
  skill: ["Skill", "\u0421\u043a\u0438\u043b\u043b", "\u041d\u0430\u0432\u044b\u043a", "\u0423\u043c\u0435\u043d\u0438\u044f"],
  tool: ["Tool", "\u0418\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442"],
  access: ["Access", "\u0414\u043e\u0441\u0442\u0443\u043f"],
  data: ["Data", "\u0414\u0430\u043d\u043d\u044b\u0435"],
  model: ["Model", "\u041c\u043e\u0434\u0435\u043b\u044c"]
};
const KIT_KEY = new RegExp(
  "(?:^|[\\s.·(;])((?:" + Object.values(KIT_LABELS).flat().map(escapeRe).join("|") + ")\\p{L}{0,3})(?![\\p{L}])\\s*[:—–·-]?\\s*",
  "gu"
);

function kitPartsOf(kit) {
  const parts = {};
  const flat = String(kit || "").replace(/\*\*/g, "");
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

function modelFromKit(kitParts) {
  const text = String((kitParts && kitParts.model) || "").replace(/`/g, "");
  return findModelInText(text);
}

// ---------------------------------------------------------------------------
// route trace: the actual path over `## History`, every return loop preserved
// ---------------------------------------------------------------------------

const NODE_ALIASES = { spec: "Spec", plumb: "Plumb", kit: "Kit", run: "Run", intent: "Intent", core: "Core", broker: "Broker", human: "Human", archivist: "Archivist", describer: "Describer", "asset-describer": "Describer" };
const nodeName = (n) => {
  const key = String(n || "").trim().toLowerCase();
  return NODE_ALIASES[key] || String(n || "").trim();
};
const NODE_RE = /^`([^`]+)`,\s*(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}))?:\s*([\s\S]*)$/;

function num(re, text) {
  const m = re.exec(String(text));
  return m ? Number(m[1]) : null;
}

function parsePlumb(rest) {
  const executorM = /^([^\s(]+)\s*\(/.exec(rest);
  const parenM = /\(([^)]*)\)/.exec(rest);
  const paren = parenM ? parenM[1] : "";
  const modelHit = findModelInText(paren);
  const roleM = /\u0440\u043e\u043b\u044c\s+([a-z0-9-]+)/i.exec(rest) || /role\s+([a-z0-9-]+)/i.exec(rest);
  const clarityM = /\u044f\u0441\u043d\u043e\u0441\u0442[\u0430-\u044f\u0451]*\s+(\d+)(?:\s*\/\s*(\d+))?/i.exec(rest) || /clarity\s+(\d+)(?:\s*\/\s*(\d+))?/i.exec(rest);
  const passed = /\u043f\u043e\u0440\u043e\u0433\u0438 \u043f\u0440\u043e\u0439\u0434\u0435\u043d\u044b|thresholds? passed|passed the threshold/i.test(rest)
    ? true
    : /\u043d\u0438\u0436\u0435 \u043f\u043e\u0440\u043e\u0433\u0430|below (?:the )?threshold/i.test(rest)
      ? false
      : null;
  const reasons = [];
  if (passed === false) {
    const reasonM = /\u043d\u0438\u0436\u0435 \u043f\u043e\u0440\u043e\u0433\u0430\s*\(([^)]*)\)/i.exec(rest);
    if (reasonM) reasons.push(...reasonM[1].split(";").map((s) => s.trim()).filter(Boolean));
    else reasons.push("below threshold");
  }
  const conf = num(/\u0443\u0432\u0435\u0440\u0435\u043d\u043d\u043e\u0441\u0442[\u0430-\u044f\u0451]*\s+(\d+)/i, rest) ?? num(/confidence\s+(\d+)/i, rest) ?? num(/(\d+)\s*%/, rest);
  return {
    executor: executorM ? executorM[1] : null,
    model: modelHit,
    role: roleM ? roleM[1] : null,
    confidence: conf,
    gap: num(/\u0437\u0430\u0437\u043e\u0440[\u0430-\u044f\u0451]*\s+(\d+)/i, rest) ?? num(/gap\s+(\d+)/i, rest),
    clarity: clarityM ? Number(clarityM[1]) : null,
    clarityMax: clarityM && clarityM[2] ? Number(clarityM[2]) : null,
    noul: num(/noul\s+([\d.]+)/i, rest),
    passed,
    reasons
  };
}

function parseReturnTarget(rest) {
  const paren = /\((\w+)\s*,\s*\d+\s*\/\s*\d+\)/.exec(rest);
  if (paren) return nodeName(paren[1]);
  const patterns = [
    /\u0432\u043e\u0437\u0432\u0440\u0430\u0442\w*\s+(?:\u0432|\u043d\u0430|\u043e\u0431\u0440\u0430\u0442\u043d\u043e\s+\u0432)?\s*`?([A-Za-z\u0410-\u044f\u0401\u0451]+)`?/i,
    /return(?:ed|s)?\s+(?:to\s+)?`?([A-Za-z]+)`?/i,
    /→\s*`?([A-Za-z]+)`?/
  ];
  for (const re of patterns) {
    const m = re.exec(rest);
    if (m) return nodeName(m[1]);
  }
  return null;
}

function summarize(rest) {
  const idx = rest.search(/—/);
  const body = idx >= 0 ? rest.slice(idx + 1) : rest;
  return body.replace(/^[\s:;,.-]+/, "").trim().slice(0, 240);
}

function contourOf({ node, rest }) {
  const text = node + " " + rest;
  const byNode = { Archivist: "archivist", Describer: "describer", Broker: "broker", Plumb: "plumb" }[node];
  if (byNode) return byNode;
  if (/\barchivist\b[^\n]{0,60}\b(collected|sync|queue|draft|consolidat|gather|assembl|summar)/i.test(text)) return "archivist";
  if (/\barchivist-(sync|queue)\b|\u0430\u0440\u0438\u0432\u0430\u0440\u0438\u0443\u0441[^\n]{0,40}(\u0441\u043e\u0431\u0440\u0430\u043b|\u0441\u0438\u043d\u0445\u0440\u043e\u043d|\u043e\u0447\u0435\u0440\u0435\u0434|\u0447\u0435\u0440\u043d\u043e\u0432\u0438\u043a)/iu.test(text)) return "archivist";
  if (/run-all-describer\b/i.test(text)) return "describer";
  if (/\bdescriber\b[^\n]{0,60}\b(describ|caption|asset|run-all|vision|\u043e\u043f\u0438\u0441\u0430|\u043e\u043f\u0438\u0441\u044b\u0432\u0430\u043b|\u0430\u043a\u0442\u0438\u0432)/i.test(text)) return "describer";
  if (/asset-describer\b[^\n]{0,60}\b(describ|caption|run|fail|error|\u043e\u043f\u0438\u0441\u0430)/i.test(text)) return "describer";
  if (/\bbroker\b[^\n]{0,60}\b(checked|price|model|tier|attempt|lim)/i.test(text)) return "broker";
  return null;
}

function classifyStep({ node, date, time, rest, raw, meta }) {
  const isAttempt = /^attempt\b/i.test(rest);
  const isPlumb = node === "Plumb" || /^plumb\b/i.test(rest);
  const lengthened = /route-\d+\s*→\s*route-\d+/i.test(rest);
  const routeOpen = /^route\s+route-\d+/i.test(rest);
  const roleM = /^role\s+(created|extended)\s*:\s*([^\s—]+)/i.exec(rest);
  const returnish = /(?:task check|\u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0430 \u0437\u0430\u0434\u0430\u0447\u0438)\b[^—]*—?\s*(?:[^—]*\b)?(?:\u043d\u0435 \u043f\u0440\u043e\u0439\u0434\u0435\u043d|not passed)/i.test(rest)
    || /^(?:\u0432\u043e\u0437\u0432\u0440\u0430\u0442|return(?:ed|s)?|check\s+failed)\b/i.test(rest)
    || /\b\u0432\u043e\u0437\u0432\u0440\u0430\u0442\s+(?:\u0432|\u043d\u0430|\u043a)\s+`?(?:Kit|Spec|Intent|Run|Core)\b/i.test(rest)
    || /\breturn(?:ed|s)?\s+to\s+`?(?:Kit|Spec|Intent|Run|Core)\b/i.test(rest);
  const humanWait = /awaiting a decision|awaiting decision|\u043e\u0436\u0438\u0434\u0430\u0435\u0442 \u0440\u0435\u0448\u0435\u043d\u0438\u044f|\u043e\u0436\u0438\u0434\u0430\u044e\u0442 \u0440\u0435\u0448\u0435\u043d\u0438\u044f|\u043e\u0436\u0438\u0434\u0430\u043d\u0438\u0435 \u0440\u0435\u0448\u0435\u043d\u0438\u044f|\u0436\u0434\u0451\u0442 \u0440\u0435\u0448\u0435\u043d\u0438\u044f/i.test(rest);
  const approval = /human approved|human accepted|\u0447\u0435\u043b\u043e\u0432\u0435\u043a \u043e\u0434\u043e\u0431\u0440\u0438\u043b|\u0447\u0435\u043b\u043e\u0432\u0435\u043a \u043f\u0440\u0438\u043d\u044f\u043b|\u043e\u0434\u043e\u0431\u0440\u0438\u043b/i.test(rest);
  const accept = /^stage accept\b|accept(ed)?\b|\u043f\u0440\u0438\u0451\u043c\u043a|\u043f\u0440\u0438\u043d\u044f\u0442[\u043e\u0430]?\b/i.test(rest);
  const close = /^close\b|closed\b|\u0437\u0430\u043a\u0440\u044b\u0442\w*|\u0432\u0435\u0440\u0434\u0438\u043a\u0442|core-close/i.test(rest);
  const stageM = /^stage\s+([A-Za-z]+)/i.exec(rest);

  const contour = contourOf({ node, rest });
  let kind = "other";
  if (contour === "archivist" || contour === "describer" || contour === "broker") kind = "contour";
  else if (isAttempt) kind = "attempt";
  else if (isPlumb) kind = "plumb";
  else if (lengthened) kind = "route_lengthened";
  else if (routeOpen) kind = "route";
  else if (roleM) kind = "role_delta";
  else if (/^extension file\b/i.test(rest)) kind = "extension";
  else if (/^similar\s*:/i.test(rest)) kind = "similar";
  else if (returnish) kind = "return";
  else if (humanWait) kind = "human_wait";
  else if (approval) kind = "approval";
  else if (accept) kind = "accept";
  else if (close) kind = "close";
  else if (stageM) kind = "stage";

  const isReturn = kind === "return";
  let stage = stageM ? stageM[1].toLowerCase() : "";
  if (kind === "contour") stage = contour;
  if (kind === "plumb") stage = "fit";
  if (kind === "role_delta") stage = roleM ? roleM[1].toLowerCase() : "role";
  if (kind === "attempt") stage = "exec";

  return {
    index: 0,
    node,
    date,
    time,
    kind,
    stage,
    summary: summarize(rest),
    raw,
    isReturn,
    returnTarget: isReturn ? parseReturnTarget(rest) : null,
    plumb: kind === "plumb" ? parsePlumb(rest) : null,
    roleDelta: roleM ? { action: roleM[1].toLowerCase(), role: roleM[2].replace(/[`.,;]+$/, "") } : null,
    contour,
    attempt: isAttempt ? parseSpendLine(raw, meta) : null
  };
}

/**
 * Ordered steps of a card's actual path over `## History`.
 * Every return loop stays as its own step - nothing is collapsed or de-duplicated.
 */
export function parseCardHistoryTrace(historyLines, cardMeta = {}) {
  const meta = cardMeta && typeof cardMeta === "object" ? cardMeta : {};
  const steps = [];
  const lines = Array.isArray(historyLines)
    ? historyLines
    : String(historyLines || "").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = String(rawLine).replace(/^\s*-\s*/, "").trim();
    if (!line.startsWith("`")) continue;
    const m = NODE_RE.exec(line);
    if (!m) continue;
    const step = classifyStep({
      node: nodeName(m[1]),
      date: m[2],
      time: m[3] || "",
      rest: m[4].trim(),
      raw: line,
      meta
    });
    step.index = steps.length;
    steps.push(step);
  }
  return steps;
}

// ---------------------------------------------------------------------------
// card stream
// ---------------------------------------------------------------------------

/**
 * Wire shape of one stream card for the MCP response.
 * The full card carries internal fields (textRefs, slicedFrom) and the raw
 * history lines inside routeTrace steps. The host rejects MCP responses over
 * its size limit (the whole production payload reached ~11.7 MB and broke
 * the connection), so the wire card drops the internals and the duplicate
 * `raw`/`attempt` text, keeping everything the UI renders (index, node,
 * date, time, kind, stage, summary, isReturn, returnTarget, plumb,
 * roleDelta). Chain `card` refs are replaced by codes - the UI resolves
 * them from `stream`/`cardsByCode`.
 */
function toWireCard(card) {
  const { textRefs, slicedFrom, routeTrace, ...rest } = card;
  return {
    ...rest,
    routeTrace: (routeTrace || []).map((s) => ({
      index: s.index,
      node: s.node,
      date: s.date,
      time: s.time,
      kind: s.kind,
      stage: s.stage,
      summary: s.summary,
      isReturn: s.isReturn,
      returnTarget: s.returnTarget,
      plumb: s.plumb,
      roleDelta: s.roleDelta,
      contour: s.contour || null
    }))
  };
}

function chainsToWire(chains, byCode) {
  return (chains || []).map((chain) => ({
    rootCode: chain.rootCode,
    cardCode: chain.card ? chain.card.code : chain.rootCode,
    totalCards: chain.totalCards,
    doneCards: chain.doneCards,
    activeCards: chain.activeCards,
    returnCount: chain.returnCount,
    nodes: chain.nodes
  }));
}

function readCardFile(filePath, isDone) {
  const raw = fs.readFileSync(filePath, "utf8");
  const fm = parseFrontmatter(raw);
  const base = path.basename(filePath, ".md");
  const code = (base.match(/^card-\d+/) || [fm.id || base])[0];
  const titleM = raw.match(/^#\s+(.+)$/m);
  const title = (titleM ? titleM[1].trim() : base).replace(/^card-\d+\s*·\s*/, "");
  const labels = Array.isArray(fm.labels) ? fm.labels : [];
  const taskZone = zone(raw, "task");
  const fields = taskZone.split("|").map((s) => s.trim());
  const historyLines = zone(raw, "history").split(/\r?\n/).filter((l) => l.trim());
  const kitParts = kitPartsOf(zone(raw, "kit"));
  const spend = spendOf(historyLines);
  const created = fm.created || null;
  const createdMs = created ? (Number.isNaN(Date.parse(created)) ? 0 : Date.parse(created)) : 0;
  const status = isDone ? "done" : (fm.status || "backlog");
  const routeTrace = parseCardHistoryTrace(historyLines, { model: modelFromKit(kitParts), code, title });
  const returns = routeTrace.filter((s) => s.isReturn).length;
  const returnsByNode = {};
  for (const s of routeTrace) {
    if (s.isReturn) returnsByNode[s.node] = (returnsByNode[s.node] || 0) + 1;
  }
  const routeLengthened = routeTrace.filter((s) => s.kind === "route_lengthened").length;
  const textRefs = [...new Set([...raw.matchAll(/card-\d+/g)].map((m) => m[0]).filter((c) => c !== code))];
  const slicedM = /\u043d\u0430\u0440\u0435\u0437\u043a\w*\s+(?:\u0438\u0437|\u043e\u0442)\s+(card-\d+)/i.exec(raw) || /sliced\s+from\s+(card-\d+)/i.exec(raw);

  return {
    code,
    num: parseInt((code.match(/\d+/) || ["0"])[0], 10),
    title,
    status,
    assignee: fm.assignee ?? null,
    epic: fm.epic || "",
    goal: labels.find((l) => l.startsWith("goal-")) || null,
    route: labels.find((l) => /^route-\d$/.test(l)) || null,
    kind: ((fields[0] || "").split("·")[1] || "").trim(),
    priority: fm.priority || "medium",
    labels,
    wave: labels.find((l) => /^wave-\d+/.test(l)) || "",
    seg: labels.find((l) => /^seg-\d+/.test(l)) || "",
    created,
    createdMs,
    modified: fm.modified || fm.created || null,
    completedAt: fm.completedAt || null,
    done: isDone,
    attempts: spend.lines,
    spend,
    returns,
    returnsByNode,
    routeLengthened,
    humanFlag: HUMAN_RE.test(raw) && status !== "done",
    kitParts,
    hasLoops: returns > 0,
    isChainMember: false,
    routeTrace,
    links: null,
    // Internal fields for link/chain building only. They are stripped from
    // the wire payload in buildProductionData (see toWireCard) so the MCP
    // response stays under the host limit; they never reach the UI.
    textRefs,
    slicedFrom: slicedM ? slicedM[1] : null
  };
}

function loadStream(workspaceDir) {
  const out = [];
  if (!workspaceDir) return out;
  const featuresDir = path.join(workspaceDir, ".devtool", "features");
  if (!fs.existsSync(featuresDir)) return out;
  const dirs = [
    { dir: featuresDir, done: false },
    { dir: path.join(featuresDir, "done"), done: true }
  ];
  for (const { dir, done } of dirs) {
    let names = [];
    try { names = fs.readdirSync(dir).filter((f) => f.startsWith("card-") && f.endsWith(".md")).sort(); } catch { continue; }
    for (const name of names) {
      try { out.push(readCardFile(path.join(dir, name), done)); } catch {}
    }
  }
  out.sort((a, b) => (a.createdMs - b.createdMs) || (a.num - b.num));
  return out;
}

// ---------------------------------------------------------------------------
// links and root chains
// ---------------------------------------------------------------------------

/**
 * Builds the per-card link record and the flat edge list.
 * `after`/`parentCode` come from `after-card-NNN` labels, `similar` from `Similar:` history steps,
 * `mentions` from card references elsewhere in the text, `wavePeers` from `wave-N`/`seg-N` labels.
 */
export function extractCardLinks(cards) {
  const list = Array.isArray(cards) ? cards : Object.values(cards || {});
  const codes = new Set(list.map((c) => c.code));
  const byCode = {};
  const edges = [];
  const edgeSeen = new Set();
  const pushEdge = (from, to, type, undirected) => {
    if (!from || !to || from === to) return;
    const a = undirected && from > to ? to : from;
    const b = undirected && from > to ? from : to;
    const key = type + ":" + a + ":" + b;
    if (edgeSeen.has(key)) return;
    edgeSeen.add(key);
    edges.push({ from: a, to: b, type });
  };

  for (const c of list) {
    byCode[c.code] = { after: [], dependents: [], similar: [], mentions: [], wavePeers: [], parentCode: null, rootCode: c.code };
  }

  for (const c of list) {
    const after = (c.labels || [])
      .filter((l) => /^after-card-\d+$/.test(l))
      .map((l) => l.replace(/^after-/, ""))
      .filter((code) => codes.has(code));
    byCode[c.code].after = [...new Set(after)];
  }

  for (const c of list) {
    const similar = new Set();
    for (const step of c.routeTrace || []) {
      if (step.kind !== "similar") continue;
      for (const hit of String(step.summary || step.raw || "").matchAll(/card-\d+/g)) {
        if (hit[0] !== c.code && codes.has(hit[0])) similar.add(hit[0]);
      }
    }
    byCode[c.code].similar = [...similar];
  }

  for (const c of list) {
    const b = byCode[c.code];
    const known = new Set([...b.after, ...b.similar, c.code]);
    const mentions = (c.textRefs || []).filter((code) => codes.has(code) && !known.has(code));
    b.mentions = [...new Set(mentions)];
  }

  const groups = new Map();
  for (const c of list) {
    const group = c.wave || c.seg || (c.labels || []).find((l) => /^wave-\d+/.test(l)) || (c.labels || []).find((l) => /^seg-\d+/.test(l)) || "";
    if (!group) continue;
    const bucket = groups.get(group) || [];
    bucket.push(c.code);
    groups.set(group, bucket);
  }
  for (const bucket of groups.values()) {
    if (bucket.length < 2) continue;
    for (const code of bucket) byCode[code].wavePeers = bucket.filter((x) => x !== code);
  }

  for (const c of list) {
    for (const parent of byCode[c.code].after) {
      if (byCode[parent]) byCode[parent].dependents.push(c.code);
    }
  }
  for (const c of list) byCode[c.code].parentCode = byCode[c.code].after[0] || null;

  for (const c of list) {
    let cur = c.code;
    const seen = new Set();
    while (byCode[cur] && byCode[cur].parentCode && byCode[byCode[cur].parentCode] && !seen.has(cur)) {
      seen.add(cur);
      cur = byCode[cur].parentCode;
    }
    byCode[c.code].rootCode = cur;
  }

  for (const c of list) {
    const b = byCode[c.code];
    for (const parent of b.after) pushEdge(c.code, parent, "after");
    for (const similar of b.similar) pushEdge(c.code, similar, "similar", true);
    for (const mention of b.mentions) pushEdge(c.code, mention, "mention");
  }
  for (const bucket of groups.values()) {
    for (let i = 0; i < bucket.length; i++) {
      for (let j = i + 1; j < bucket.length; j++) pushEdge(bucket[i], bucket[j], "wave");
    }
  }

  return { byCode, edges };
}

function buildChains(stream, byCode, slicedFrom) {
  const cardByCode = Object.fromEntries(stream.map((c) => [c.code, c]));
  const codes = new Set(stream.map((c) => c.code));
  const parentOf = new Map();
  const children = new Map(); // code -> [{ code, relation }]
  const addChild = (parent, code, relation) => {
    const bucket = children.get(parent) || [];
    if (!bucket.some((x) => x.code === code)) bucket.push({ code, relation });
    children.set(parent, bucket);
  };

  for (const c of stream) {
    const after = (byCode[c.code].after || []).find((x) => codes.has(x));
    const sliced = slicedFrom[c.code] && codes.has(slicedFrom[c.code]) ? slicedFrom[c.code] : null;
    if (after) {
      parentOf.set(c.code, after);
      addChild(after, c.code, "after");
    } else if (sliced) {
      parentOf.set(c.code, sliced);
      addChild(sliced, c.code, "sliced");
    }
  }

  const groups = new Map();
  for (const c of stream) {
    const group = c.wave || c.seg || "";
    if (!group) continue;
    const bucket = groups.get(group) || [];
    bucket.push(c);
    groups.set(group, bucket);
  }
  for (const bucket of groups.values()) {
    if (bucket.length < 2) continue;
    const roots = bucket.filter((c) => !parentOf.has(c.code)).sort((a, b) => a.num - b.num);
    if (roots.length < 2) continue;
    const root = roots[0];
    for (const c of roots.slice(1)) {
      parentOf.set(c.code, root.code);
      addChild(root.code, c.code, "wave");
    }
  }

  const roots = stream
    .filter((c) => !parentOf.has(c.code) && (children.get(c.code) || []).length > 0)
    .sort((a, b) => a.num - b.num);

  const chains = [];
  for (const root of roots) {
    const nodes = [];
    const seen = new Set();
    const walk = (code, relation, depth) => {
      if (seen.has(code)) return null;
      seen.add(code);
      const node = { code, parentCode: parentOf.get(code) || null, relation, depth, children: [] };
      nodes.push(node);
      node.children = (children.get(code) || [])
        .filter((k) => !seen.has(k.code))
        .map((k) => walk(k.code, k.relation, depth + 1))
        .filter(Boolean);
      return node;
    };
    walk(root.code, "root", 0);
    const chainCards = nodes.map((n) => cardByCode[n.code]).filter(Boolean);
    for (const n of nodes) if (cardByCode[n.code]) cardByCode[n.code].isChainMember = true;
    chains.push({
      rootCode: root.code,
      card: cardByCode[root.code],
      totalCards: nodes.length,
      doneCards: chainCards.filter((c) => c.status === "done").length,
      activeCards: chainCards.filter((c) => c.status !== "done").length,
      returnCount: chainCards.reduce((sum, c) => sum + (c.returns || 0), 0),
      nodes
    });
  }
  return chains;
}

// ---------------------------------------------------------------------------
// dynamic metrics
// ---------------------------------------------------------------------------

function countChainRoots(cards) {
  const roots = new Set();
  for (const c of cards) {
    if (c.isChainMember && c.links) roots.add(c.links.rootCode || c.code);
  }
  return roots.size;
}

/**
 * Dynamic production aggregator. No card lists, goal names or counters are hardcoded:
 * every number is derived from the parsed stream and, optionally, the link/chain result.
 */
export function computeProductionMetrics(stream, links) {
  const cards = Array.isArray(stream) ? stream : Object.values(stream || {});
  const byStatus = {};
  const byRoute = {};
  const byNode = {};
  const byGoal = {};
  const byEpic = {};
  const models = new Set();

  let done = 0;
  let totalAttempts = 0;
  let totalTokens = 0;
  let totalCache = 0;
  let totalSec = 0;
  let totalUsd = 0;
  let totalReturns = 0;
  let cardsWithReturns = 0;
  let humanWaitingCount = 0;
  let plumbReadings = 0;
  let plumbPassed = 0;
  let plumbBelowThreshold = 0;
  let roleDeltasCreated = 0;
  let roleDeltasExtended = 0;

  for (const c of cards) {
    const status = c.status || "unknown";
    byStatus[status] = (byStatus[status] || 0) + 1;
    if (status === "done") done++;
    if (c.route) byRoute[c.route] = (byRoute[c.route] || 0) + 1;
    if (c.goal) byGoal[c.goal] = (byGoal[c.goal] || 0) + 1;
    const epic = c.epic || "—";
    byEpic[epic] = (byEpic[epic] || 0) + 1;

    totalAttempts += c.attempts || 0;
    const spend = c.spend || {};
    totalTokens += spend.tokens || 0;
    totalCache += spend.cache || 0;
    totalSec += spend.sec || 0;
    totalUsd += spend.usd || 0;
    for (const engine of Object.keys(spend.byEngine || {})) models.add(engine);

    totalReturns += c.returns || 0;
    if ((c.returns || 0) > 0) cardsWithReturns++;
    if (c.humanFlag && status !== "done") humanWaitingCount++;

    for (const step of c.routeTrace || []) {
      if (step.node && step.node !== "unknown") byNode[step.node] = (byNode[step.node] || 0) + 1;
      if (step.kind === "plumb" && step.plumb && (step.plumb.confidence != null || step.plumb.passed != null)) {
        plumbReadings++;
        if (step.plumb.passed === true) plumbPassed++;
        else if (step.plumb.passed === false) plumbBelowThreshold++;
        if (step.plumb.model) models.add(step.plumb.model);
      }
      if (step.roleDelta) {
        if (step.roleDelta.action === "created") roleDeltasCreated++;
        else if (step.roleDelta.action === "extended") roleDeltasExtended++;
      }
      if (step.attempt && step.attempt.model) models.add(step.attempt.model);
    }
  }

  const total = cards.length;
  const active = total - done;
  const progressPct = total ? Math.round((done / total) * 100) : 0;
  const returnRatePct = total ? Math.round((cardsWithReturns / total) * 1000) / 10 : 0;
  const plumbPassRatePct = plumbReadings ? Math.round((plumbPassed / plumbReadings) * 1000) / 10 : 0;
  const chainCount = links && Array.isArray(links.chains) ? links.chains.length : countChainRoots(cards);
  const linkedCardsCount = cards.filter((c) => {
    const l = c.links || {};
    return (l.after && l.after.length) || (l.dependents && l.dependents.length) ||
      (l.similar && l.similar.length) || (l.mentions && l.mentions.length) ||
      (l.wavePeers && l.wavePeers.length);
  }).length;

  return {
    total,
    done,
    active,
    progressPct,
    byStatus,
    byRoute,
    byNode,
    byGoal,
    byEpic,
    totalAttempts,
    totalTokens,
    totalCache,
    totalSec,
    totalUsd: Math.round(totalUsd * 1e6) / 1e6,
    totalReturns,
    cardsWithReturns,
    returnRatePct,
    plumbReadings,
    plumbPassed,
    plumbBelowThreshold,
    plumbPassRatePct,
    roleDeltasCreated,
    roleDeltasExtended,
    chainCount,
    linkedCardsCount,
    humanWaitingCount,
    modelsUsed: [...models].sort()
  };
}

// ---------------------------------------------------------------------------
// project aggregates
// ---------------------------------------------------------------------------

function aggregateBy(cards, keyFn, keyName) {
  const map = new Map();
  for (const c of cards) {
    const key = keyFn(c);
    if (key == null || key === "") continue;
    const entry = map.get(key) || { [keyName]: key, total: 0, done: 0, active: 0, attempts: 0, tokens: 0 };
    entry.total++;
    if (c.status === "done") entry.done++;
    entry.attempts += c.attempts || 0;
    entry.tokens += (c.spend && c.spend.tokens) || 0;
    map.set(key, entry);
  }
  return [...map.values()]
    .map((e) => ({ ...e, active: e.total - e.done, progressPct: e.total ? Math.round((e.done / e.total) * 100) : 0 }))
    .sort((a, b) => String(a[keyName]).localeCompare(String(b[keyName]), "ru"));
}

function loadCycles(workspaceDir) {
  const out = [];
  if (!workspaceDir) return out;
  for (const rel of ["project/ops/JOURNAL.md", "JOURNAL.md"]) {
    const file = path.join(workspaceDir, rel);
    try {
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) continue;
      const text = fs.readFileSync(file, "utf8");
      const re = /^##\s+(?:\u041a\u0440\u0443\u0433|Cycle)\s+(\d+)\s*(?:·|—|-)?\s*(.*)$/gm;
      let m;
      while ((m = re.exec(text))) {
        const head = m[2] || "";
        const date = (head.match(/\d{4}-\d{2}-\d{2}/) || [""])[0];
        out.push({ n: Number(m[1]), date, title: head.replace(date, "").trim().slice(0, 120) });
      }
      break;
    } catch {}
  }
  return out.reverse();
}

// ---------------------------------------------------------------------------
// public builder
// ---------------------------------------------------------------------------

/**
 * Reads the whole board and returns the production model:
 * `{ workspace, updatedAt, summary, stream, cardsByCode, chains, roots, links, epics, goals, cycles }`.
 */
export function buildProductionData(workspaceDir, options = {}) {
  const workspace = workspaceDir || (options && options.workspace) || "";
  const stream = loadStream(workspace);
  const { byCode, edges } = extractCardLinks(stream);
  for (const card of stream) card.links = byCode[card.code];

  const slicedFrom = {};
  for (const card of stream) if (card.slicedFrom) slicedFrom[card.code] = card.slicedFrom;
  const chains = buildChains(stream, byCode, slicedFrom);
  const summary = computeProductionMetrics(stream, { edges, chains });

  // Wire conversion: the full stream carries internal fields and raw history
  // text, and cardsByCode would duplicate it. The MCP response must stay
  // under the host size limit, so serialise ONE slim copy of each card and
  // drop the duplicate map entirely (the UI rebuilds it from `stream`).
  // List payloads carry NO routeTrace: traces are the bulk (~70% of bytes)
  // and the UI only needs them for the selected card, fetched on demand via
  // loadProductionCardDetail. Summary metrics are computed above from the
  // full stream, so headline numbers stay exact.
  const wireStream = stream.map((c) => ({ ...toWireCard(c), routeTrace: undefined }));
  const cardsByCode = {};
  for (const card of wireStream) cardsByCode[card.code] = card;

  return {
    workspace,
    updatedAt: new Date().toISOString(),
    summary,
    stream: wireStream,
    cardsByCode,
    chains: chainsToWire(chains, cardsByCode),
    roots: chains.map((chain) => chain.rootCode),
    links: edges,
    epics: aggregateBy(stream, (c) => c.epic || "—", "epic"),
    goals: aggregateBy(stream, (c) => c.goal, "goal"),
    cycles: loadCycles(workspace)
  };
}

function roleFromKit(kitParts) {
  const text = String((kitParts && kitParts.role) || "").replace(/`/g, "").trim();
  if (!text) return null;
  const run = /(?:^|[\s\u00b7:;-])(run-[a-z0-9-]+)/i.exec(text);
  if (run) return run[1];
  const first = text.split(/[\s\u00b7,;]/)[0];
  return first || null;
}

function contourEvidence(workspace, code) {
  let archivist = null;
  try {
    const doc = JSON.parse(fs.readFileSync(path.join(workspace, ".forma", "living", "archivist-queue.json"), "utf8"));
    const queue = Array.isArray(doc && doc.queue) ? doc.queue : [];
    const hit = queue.find((x) => x && x.code === code);
    if (hit) {
      archivist = {
        inQueue: true,
        lastRunAt: doc.lastRunAt || null,
        lastModel: doc.lastModel || null,
        lastMode: doc.lastMode || null,
        sections: Array.isArray(hit.sections) ? hit.sections.slice(0, 12) : [],
        filesCount: Array.isArray(hit.files) ? hit.files.length : 0,
        needsDraft: hit.needsDraft === true,
        needsConsolidate: hit.needsConsolidate === true
      };
    }
  } catch { archivist = null; }
  let assets = null;
  try {
    const doc = JSON.parse(fs.readFileSync(path.join(workspace, "project", "resources", "_assets.json"), "utf8"));
    const entries = doc && isObjSafe(doc.entries) ? Object.values(doc.entries) : [];
    const mine = entries.filter((e) => e && e.card === code);
    if (mine.length) {
      const described = mine.filter((e) => !!e.described);
      const models = [...new Set(mine.map((e) => e.model).filter(Boolean))].slice(0, 3);
      const dates = mine.map((e) => e.described).filter(Boolean).sort();
      assets = {
        total: mine.length,
        described: described.length,
        undescribed: mine.length - described.length,
        models,
        firstDescribed: dates.length ? dates[0] : null,
        lastDescribed: dates.length ? dates[dates.length - 1] : null,
        sample: mine.slice(0, 5).map((e) => ({ path: e.path || "", described: e.described || null, model: e.model || null }))
      };
    }
  } catch { assets = null; }
  return { archivist, assets };
}

function isObjSafe(v) { return !!v && typeof v === "object" && !Array.isArray(v); }

function approvalEvents(steps) {
  const out = [];
  for (const s of steps || []) {
    if (s.kind === "approval" || s.kind === "accept" || s.kind === "close" || (s.stage === "approve" && s.kind === "stage") || (s.stage === "accept" && s.kind === "stage")) {
      out.push({
        node: s.node,
        date: s.date,
        time: s.time || "",
        when: (s.date || "") + (s.time ? " " + s.time : ""),
        kind: s.kind,
        stage: s.stage || "",
        summary: s.summary || ""
      });
    }
  }
  return out;
}

function lifePathOf(card, workspace) {
  const steps = card.routeTrace || [];
  const plumbSteps = steps.filter((s) => s.kind === "plumb");
  const lastPlumb = plumbSteps.length ? plumbSteps[plumbSteps.length - 1] : null;
  const evid = contourEvidence(workspace, card.code);
  return {
    role: roleFromKit(card.kitParts) || (lastPlumb && lastPlumb.plumb ? lastPlumb.plumb.role : null),
    model: modelFromKit(card.kitParts) || null,
    created: card.created || null,
    completedAt: card.completedAt || null,
    approvals: approvalEvents(steps),
    archivist: evid.archivist,
    assets: evid.assets
  };
}

/**
 * Full detail for ONE production card: the slim wire card WITH its routeTrace.
 * The list payload (buildProductionData) stays trace-free to respect the host
 * response-size limit; the UI loads this when a card is selected.
 * Returns null when the card code is unknown.
 */
export function loadProductionCardDetail(workspaceDir, code) {
  const workspace = workspaceDir || "";
  const stream = loadStream(workspace);
  const card = stream.find((c) => c.code === code);
  if (!card) return null;
  const { byCode } = extractCardLinks(stream);
  card.links = byCode[card.code] || null;
  const wire = toWireCard(card);
  wire.lifePath = lifePathOf(card, workspace);
  return wire;
}
