import fs from "node:fs";
import path from "node:path";

// ---- Broker table (Economy tab): registry limits/prices merged with real-card stats ----

export function brokerBare(s) {
  let t = String(s || "").replace(/`/g, "").trim().split(/\s+/)[0] || "";
  t = t.replace(/\$.*$/, "");
  if (t.includes(":")) t = t.slice(t.indexOf(":") + 1);
  if (t.includes("/")) t = t.slice(t.lastIndexOf("/") + 1);
  return t.toLowerCase().replace(/[,.;:)\]]+$/, "");
}

/** An unmatched Kit model token earns its own Broker row only if it looks like a model name -
 *  file paths mentioned in the same prose (dispatch-node.cjs, project/cards/...) do not. */
export function brokerLooksLikeModel(raw) {
  const s = String(raw || "");
  if (/^(project\/|cards\/)/i.test(s) || /(^|[/:])cards\//i.test(s)) return false;
  if ((s.match(/[/:]/g) || []).length > 2) return false;
  const bare = brokerBare(s);
  if (!/^[a-z]/.test(bare)) return false;
  if (/\.(md|cjs|mjs|js|json|txt|bin|html|css)$/i.test(bare)) return false;
  if (/\d/.test(bare)) return true;
  return bare.includes("-") && bare.length >= 7;
}

export function brokerContextLimit(text) {
  const s = String(text || "");
  const norm = (num, unit) => {
    const n = parseFloat(String(num).replace(",", "."));
    if (!Number.isFinite(n)) return "unknown";
    const thousands = /^m$/i.test(unit) ? n * 1000 : n;
    return `${Math.round(thousands * 10) / 10}k`;
  };
  let m = s.match(/(?:\u043a\u043e\u043d\u0442\u0435\u043a\u0441\u0442|context)\D{0,16}?(\d+(?:[.,]\d+)?)\s*(M|K)\b/i);
  if (m) return norm(m[1], m[2]);
  m = s.match(/(\d+(?:[.,]\d+)?)\s*(M|K)\s*(?:\u0442\u043e\u043a\u0435\u043d\u043e\u0432|tokens|\u043a\u043e\u043d\u0442\u0435\u043a\u0441\u0442|context)/i);
  if (m) return norm(m[1], m[2]);
  return "unknown";
}

export function brokerCaps(row) {
  const s = [row.limits, row.price_note].filter(Boolean).join("; ");
  const callCap = s.match(/\d+\s*(?:\u0432\u044b\u0437\u043e\u0432[\u0430-\u044f\u0451]*|calls?|\u0437\u0430\u043f\u0440\u043e\u0441[\u0430-\u044f\u0451]*)/i);
  if (callCap) return callCap[0].trim();
  const capNum = s.match(/(?:cap|\u043f\u043e\u0442\u043e\u043b\u043e\u043a)[^\d.\n]{0,24}?(\d[\d\s]*\d|\d)/i);
  if (capNum) return `cap ${capNum[1].trim()}`;
  if (row.plan && row.plan !== "unknown") return String(row.plan);
  return "unknown";
}

export function loadModelsRegistry(workspaceDir) {
  const rows = [];
  if (!workspaceDir) return rows;
  let doc;
  try { doc = JSON.parse(fs.readFileSync(path.join(workspaceDir, "project", "config", "models.json"), "utf8")); } catch { return rows; }
  const seen = new Set();
  const numOrNull = (v) => (v != null && Number.isFinite(Number(v)) ? Number(v) : null);
  for (const m of Array.isArray(doc && doc.models) ? doc.models : []) {
    if (!m || !m.address) continue;
    const address = String(m.address);
    if (seen.has(address.toLowerCase())) continue; // effort variants share one address - one row
    seen.add(address.toLowerCase());
    const text = [m.limits, m.description, m.strengths].filter(Boolean).join(" ");
    rows.push({
      model: address,
      provider: String(m.engine || "unknown"),
      transport: String(m.transport || ""),
      contextLimit: brokerContextLimit(text),
      priceIn: numOrNull(m.rates && m.rates.input),
      priceCache: numOrNull(m.rates && m.rates.cache),
      priceOut: numOrNull(m.rates && m.rates.output),
      caps: brokerCaps(m),
      priceClass: String(m.price_class || "unknown"),
      status: String(m.status || "unknown"),
      cards: 0, attempts: 0, sec: 0, avgSec: null
    });
  }
  return rows;
}

/** Registry rows + the real cards' model stats (matched by address, then by bare model name). */
export function buildBrokerRows(workspaceDir, modelAgg) {
  const rows = loadModelsRegistry(workspaceDir);
  const byAddress = new Map();
  const byBare = new Map();
  for (const r of rows) {
    byAddress.set(r.model.toLowerCase(), r);
    const bare = brokerBare(r.model);
    if (bare && !byBare.has(bare)) byBare.set(bare, r);
  }
  for (const [rawModel, agg] of modelAgg || []) {
    const target = byAddress.get(String(rawModel).toLowerCase()) || byBare.get(brokerBare(rawModel));
    if (target) {
      target.cards += agg.cards;
      target.attempts += agg.attempts;
      target.sec += agg.sec;
    } else if (brokerLooksLikeModel(rawModel)) {
      rows.push({
        model: rawModel, provider: "unknown", transport: "", contextLimit: "unknown",
        priceIn: null, priceCache: null, priceOut: null, caps: "unknown",
        priceClass: "unknown", status: "unknown",
        cards: agg.cards, attempts: agg.attempts, sec: agg.sec, avgSec: null
      });
    }
  }
  for (const r of rows) r.avgSec = r.attempts && r.sec ? Math.round((r.sec / r.attempts) * 10) / 10 : null;
  return rows.sort((a, b) => (b.attempts - a.attempts) || a.model.localeCompare(b.model));
}

export function loadBrokerIndex(workspaceDir) {
  if (!workspaceDir) return null;
  let doc;
  try {
    doc = JSON.parse(fs.readFileSync(path.join(workspaceDir, ".forma", "living", "broker-index.json"), "utf8"));
  } catch { return null; }
  if (!doc || typeof doc !== "object") return null;
  const h = doc.highlights || {};
  return {
    updatedAt: doc.updatedAt || null,
    ttlHours: doc.ttlHours || 12,
    cli: Array.isArray(doc.cli) ? doc.cli : [],
    env: doc.env || { keys: {}, declaredResources: {}, endpoints: {} },
    sources: doc.sources || {},
    tiers: doc.tiers || {},
    freeCount: Number(h.freeCount) || 0,
    visionFreeCount: Number(h.visionFreeCount) || 0,
    freeTop: Array.isArray(h.freeTop) ? h.freeTop.slice(0, 10) : [],
    cheapTop: Array.isArray(h.cheapTop) ? h.cheapTop.slice(0, 10) : [],
    presetHealth: doc.presetHealth || null,
    diff: doc.diff || { addedFree: [], removedFree: [] }
  };
}

export function loadArchivistStatus(workspaceDir) {
  if (!workspaceDir) return null;
  let doc;
  try {
    doc = JSON.parse(fs.readFileSync(path.join(workspaceDir, ".forma", "living", "archivist-queue.json"), "utf8"));
  } catch { return null; }
  if (!doc || typeof doc !== "object") return null;
  // The queue fields are written by the archivist sync; the file's own
  // pendingAccept/pendingClose counters and the per-section pendingCards sums
  // disagree on real boards (three different truths). The queue array length
  // is recountable here, so it is the grounded number; the file's counters are
  // kept under `declared*` and both stay visible instead of one silently
  // winning. (Fixes the dashboard showing three unreconciled backlog numbers.)
  const queueLen = Array.isArray(doc.queue) ? doc.queue.length : 0;
  const sectionsPending = Array.isArray(doc.sections)
    ? doc.sections.reduce((s, x) => s + (Number(x && x.pendingCards) || 0), 0)
    : 0;
  return {
    updatedAt: doc.updatedAt || null,
    lastRunAt: doc.lastRunAt || null,
    lastModel: doc.lastModel || null,
    lastMode: doc.lastMode || null,
    pendingAcceptCount: queueLen,
    pendingCloseCount: Number(doc.pendingCloseCount) || 0,
    declaredAcceptCount: Number(doc.pendingAcceptCount) || 0,
    declaredCloseCount: Number(doc.pendingCloseCount) || 0,
    queueLength: queueLen,
    sectionsPendingCards: sectionsPending,
    draftsCount: Number(doc.draftsCount) || 0,
    experienceCount: Number(doc.experienceCount) || 0,
    sections: Array.isArray(doc.sections)
      ? doc.sections.map((s) => ({
          id: s.id,
          num: s.num,
          title: s.title,
          fileCount: Number(s.fileCount) || 0,
          tocItems: Number(s.tocItems) || 0,
          draftExists: !!s.draftExists,
          pendingCards: Number(s.pendingCards) || 0,
          status: s.status || "empty"
        }))
      : []
  };
}

