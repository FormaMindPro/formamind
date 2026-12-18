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

function readJsonSafe(filePath, fallback = null) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

function readJsonlSafe(filePath, limit = 100) {
  if (!fs.existsSync(filePath)) return [];
  try {
    const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/).filter((l) => l.trim().length > 0);
    const out = [];
    for (const line of lines.slice(-limit)) {
      try {
        const obj = JSON.parse(line);
        if (obj && typeof obj === "object") out.push(obj);
      } catch {}
    }
    return out;
  } catch {
    return [];
  }
}

function deriveEnginesHealth(idx) {
  const out = {};
  for (const c of Array.isArray(idx && idx.cli) ? idx.cli : []) {
    if (!c || !c.id) continue;
    out[c.id] = {
      id: c.id,
      available: !/warning|error|not found/i.test(String(c.version || "")),
      version: c.version || null,
      layer: c.layer || null
    };
  }
  const sources = idx && idx.sources && typeof idx.sources === "object" ? idx.sources : {};
  for (const [k, s] of Object.entries(sources)) {
    if (!s || typeof s !== "object" || s.ok == null) continue;
    out[k] = {
      ...(out[k] || { id: k }),
      sourceOk: Boolean(s.ok),
      count: s.count != null ? Number(s.count) : null,
      error: s.error || null
    };
  }
  return out;
}

export function loadBrokerHealth(workspaceDir) {
  if (!workspaceDir) {
    return {
      present: false,
      updatedAt: null,
      activeEngine: null,
      presetHealth: null,
      enginesHealth: {},
      nodeOptimality: {},
      incidents: [],
      registrySync: null
    };
  }
  const livingDir = path.join(workspaceDir, ".forma", "living");
  const idx = readJsonSafe(path.join(livingDir, "broker-index.json"), null);
  const events = readJsonlSafe(path.join(livingDir, "broker-events.jsonl"), 30);
  const eventIncidents = events
    .filter((e) => e && (e.ok === false || e.error || e.event === "incident" || e.event === "fallback" || e.event === "fallback_failed"))
    .slice(-15);
  if (!idx || typeof idx !== "object") {
    return {
      present: false,
      updatedAt: null,
      activeEngine: null,
      presetHealth: null,
      enginesHealth: {},
      nodeOptimality: {},
      incidents: eventIncidents,
      registrySync: null
    };
  }
  const presetHealth = idx.presetHealth || null;
  return {
    present: true,
    updatedAt: idx.updatedAt || null,
    activeEngine: idx.activeEngine || (presetHealth && presetHealth.engine) || null,
    presetHealth,
    enginesHealth: (idx.enginesHealth && typeof idx.enginesHealth === "object") ? idx.enginesHealth : deriveEnginesHealth(idx),
    nodeOptimality: (idx.nodeOptimality && typeof idx.nodeOptimality === "object") ? idx.nodeOptimality : {},
    incidents: Array.isArray(idx.incidents) ? idx.incidents : eventIncidents,
    registrySync: idx.registrySync || (idx.sources && idx.sources.goCost ? { updatedAt: idx.updatedAt || null, goCost: idx.sources.goCost } : null)
  };
}

export function loadBrokerIndex(workspaceDir) {
  if (!workspaceDir) return null;
  const doc = readJsonSafe(path.join(workspaceDir, ".forma", "living", "broker-index.json"), null);
  if (!doc || typeof doc !== "object") return null;
  const h = doc.highlights || {};
  const health = loadBrokerHealth(workspaceDir);
  return {
    updatedAt: doc.updatedAt || null,
    ttlHours: doc.ttlHours || 12,
    activeEngine: health.activeEngine,
    cli: Array.isArray(doc.cli) ? doc.cli : [],
    env: doc.env || { keys: {}, declaredResources: {}, endpoints: {} },
    sources: doc.sources || {},
    tiers: doc.tiers || {},
    freeCount: Number(h.freeCount) || 0,
    visionFreeCount: Number(h.visionFreeCount) || 0,
    freeTop: Array.isArray(h.freeTop) ? h.freeTop.slice(0, 10) : [],
    cheapTop: Array.isArray(h.cheapTop) ? h.cheapTop.slice(0, 10) : [],
    presetHealth: doc.presetHealth || null,
    enginesHealth: health.enginesHealth,
    nodeOptimality: health.nodeOptimality,
    incidents: health.incidents,
    registrySync: health.registrySync,
    diff: doc.diff || { addedFree: [], removedFree: [] }
  };
}

export function loadArchivistStatus(workspaceDir) {
  if (!workspaceDir) return null;
  const doc = readJsonSafe(path.join(workspaceDir, ".forma", "living", "archivist-queue.json"), null);
  if (!doc || typeof doc !== "object") return null;
  const queueLen = Array.isArray(doc.queue) ? doc.queue.length : 0;
  const rawSections = Array.isArray(doc.sections) ? doc.sections : [];
  const sectionsPending = rawSections.reduce((s, x) => s + (Number(x && x.pendingCards) || 0), 0);
  const sections = rawSections.map((s, idx) => ({
    id: s.id,
    num: s.num,
    order: s.order != null ? Number(s.order) : (Number(s.num) || idx + 1),
    title: s.title,
    fileCount: Number(s.fileCount) || 0,
    tocItems: Number(s.tocItems) || 0,
    articlesCount: s.articlesCount != null ? Number(s.articlesCount) : (Number(s.tocItems) || Number(s.fileCount) || 0),
    completenessPct: s.completenessPct != null ? Number(s.completenessPct) : null,
    subsections: Array.isArray(s.subsections) ? s.subsections : [],
    draftExists: !!s.draftExists,
    pendingCards: Number(s.pendingCards) || 0,
    pendingDraftCards: s.pendingDraftCards != null ? Number(s.pendingDraftCards) : 0,
    pendingCloseCards: s.pendingCloseCards != null ? Number(s.pendingCloseCards) : (Number(s.pendingCards) || 0),
    status: s.status || "empty"
  }));
  const structuredSectionsCount = doc.structuredSectionsCount != null
    ? Number(doc.structuredSectionsCount)
    : sections.filter((s) => s.status === "structured").length;
  const pctValues = sections.map((s) => s.completenessPct).filter((v) => v != null && Number.isFinite(v));
  const overallCompletenessPct = doc.overallCompletenessPct != null
    ? Number(doc.overallCompletenessPct)
    : (pctValues.length
      ? Math.round(pctValues.reduce((a, b) => a + b, 0) / pctValues.length)
      : (sections.length ? Math.round((structuredSectionsCount / sections.length) * 100) : 0));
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
    overallCompletenessPct,
    structuredSectionsCount,
    sections
  };
}

// ---- 6 Helpers, Live Waves, and 10 Sections slices ----

const HELPER_ORDER = ["Archivist", "Describer", "Plumb", "Broker", "Extractor", "Verifier"];
const HELPER_OWNERS = {
  Archivist: "Intent",
  Describer: "Kit",
  Plumb: "Spec",
  Broker: "Kit",
  Extractor: "Core",
  Verifier: "Core"
};

function maxTs(...values) {
  let best = null;
  for (const v of values) {
    if (!v) continue;
    const s = String(v);
    if (!best || s > best) best = s;
  }
  return best;
}

function readCorePrechecks(livingDir) {
  if (!fs.existsSync(livingDir)) return [];
  const out = [];
  try {
    for (const f of fs.readdirSync(livingDir).filter((x) => /^core-precheck-.*\.json$/i.test(x)).sort()) {
      const doc = readJsonSafe(path.join(livingDir, f), null);
      if (doc && typeof doc === "object") out.push(doc);
    }
  } catch {}
  return out;
}

export function loadHelpersStatus(workspaceDir) {
  if (!workspaceDir) {
    return HELPER_ORDER.map((id) => ({
      id, owner_node: HELPER_OWNERS[id], status: "idle",
      last_run_at: null, last_mode: null, last_model: null,
      queue_pending: 0, recent_runs_ok: 0, recent_runs_fail: 0, last_error: null
    }));
  }
  const livingDir = path.join(workspaceDir, ".forma", "living");
  const prechecks = readCorePrechecks(livingDir);
  let precheckTs = null;
  for (const p of prechecks) precheckTs = maxTs(precheckTs, p && p.generatedAt);

  // Archivist
  const archQueue = readJsonSafe(path.join(livingDir, "archivist-queue.json"), null);
  const archState = readJsonSafe(path.join(livingDir, "archivist-state.json"), null);
  const archRuns = readJsonlSafe(path.join(livingDir, "archivist-runs.jsonl"));
  let archErrors = [];
  try {
    const errFile = path.join(livingDir, "archivist-errors.log");
    if (fs.existsSync(errFile)) archErrors = fs.readFileSync(errFile, "utf8").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(-50);
  } catch {}
  const archQueuePending = archQueue ? (Array.isArray(archQueue.queue) ? archQueue.queue.length : (Number(archQueue.pendingAcceptCount) || 0)) : 0;
  const archLastRun = archRuns.length ? archRuns[archRuns.length - 1] : null;
  const archLastAt = maxTs(archLastRun && archLastRun.ts, archState && archState.lastRunAt, archQueue && archQueue.lastRunAt, archQueue && archQueue.updatedAt);
  let archOk = 0, archFail = 0, archLastErr = null;
  if (archRuns.length) {
    for (const r of archRuns) {
      if (r.ok === false || r.error || (r.exit_code != null && r.exit_code !== 0)) { archFail++; archLastErr = r.error || r.reason || archLastErr; }
      else archOk++;
    }
  } else {
    archOk = archState && archState.archived && typeof archState.archived === "object" ? Object.keys(archState.archived).length : 0;
  }
  if (archErrors.length) { archFail = Math.max(archFail, archErrors.length); if (!archLastErr) archLastErr = archErrors[archErrors.length - 1]; }
  const archStatus = (archLastRun && (archLastRun.ok === false || archLastRun.error)) || (archErrors.length > 0 && !archLastAt)
    ? "error" : (archQueuePending > 0 ? "pending" : (archLastAt || archOk > 0 ? "ok" : "idle"));

  // Describer
  const descQueue = readJsonSafe(path.join(livingDir, "describer-queue.json"), null);
  const descRuns = readJsonlSafe(path.join(livingDir, "describer-runs.jsonl"));
  const descPending = descQueue ? (Number(descQueue.pendingCount) || (Array.isArray(descQueue.pending) ? descQueue.pending.length : 0)) : 0;
  const descLast = descRuns.length ? descRuns[descRuns.length - 1] : null;
  let descOk = 0, descFail = 0, descErr = null;
  for (const r of descRuns) {
    if (r.ok === false || r.error || (r.exit_code != null && r.exit_code !== 0)) { descFail++; descErr = r.error || r.reason || descErr; }
    else descOk++;
  }
  const descLastAt = maxTs(descLast && descLast.ts, descQueue && descQueue.updatedAt);
  const descStatus = descLast && (descLast.ok === false || descLast.error || (descLast.exit_code != null && descLast.exit_code !== 0))
    ? "error" : (descPending > 0 ? "pending" : (descRuns.length > 0 || descLastAt ? "ok" : "idle"));

  // Plumb
  const plumbEvs = readJsonlSafe(path.join(livingDir, "plumb-events.jsonl"));
  const plumbLast = plumbEvs.length ? plumbEvs[plumbEvs.length - 1] : null;
  let plumbOk = 0, plumbFail = 0, plumbFallback = 0, plumbErr = null;
  if (plumbEvs.length) {
    for (const e of plumbEvs) {
      if (e.fallback) plumbFallback++;
      if (e.ok === false || e.error) { plumbFail++; plumbErr = e.error || e.reason || plumbErr; }
      else plumbOk++;
    }
  } else {
    for (const p of prechecks) {
      const pt = p && p.trend && p.trend.plumbHealth && p.trend.plumbHealth.plumbTelemetry;
      if (!pt || !pt.totalCalls) continue;
      const fails = (Number(pt.scrubRefused) || 0) + (Number(pt.preflightSkips) || 0);
      plumbOk += Math.max(0, Number(pt.totalCalls) - fails);
      plumbFail += fails;
      plumbFallback += (Number(pt.subqFallbacks) || 0) + (Number(pt.localFallbacks) || 0);
    }
  }
  const plumbLastAt = maxTs(plumbLast && plumbLast.ts, plumbEvs.length ? null : precheckTs);
  const plumbStatus = (plumbLast && plumbLast.ok === false && !plumbLast.fallback)
    ? "error" : (plumbFail > 0 || plumbFallback > 0 ? "warn" : (plumbOk > 0 || plumbLastAt ? "ok" : "idle"));

  // Broker
  const brokerIdx = readJsonSafe(path.join(livingDir, "broker-index.json"), null);
  const brokerEvs = readJsonlSafe(path.join(livingDir, "broker-events.jsonl"));
  const brokerLast = brokerEvs.length ? brokerEvs[brokerEvs.length - 1] : null;
  let brokerOk = 0, brokerFail = 0, brokerErr = null;
  for (const e of brokerEvs) {
    if (e.ok === false || e.error || e.event === "fallback_failed") { brokerFail++; brokerErr = e.error || e.reason || brokerErr; }
    else brokerOk++;
  }
  const brokerPending = (brokerIdx && Array.isArray(brokerIdx.incidents) ? brokerIdx.incidents.length : 0)
    || (brokerIdx && brokerIdx.presetHealth && Number(brokerIdx.presetHealth.findingsCount)) || 0;
  const brokerLastAt = maxTs(brokerLast && brokerLast.ts, brokerIdx && brokerIdx.updatedAt);
  const brokerStatus = (brokerLast && (brokerLast.ok === false || brokerLast.error)) || (brokerIdx && brokerIdx.presetHealth && brokerIdx.presetHealth.verdict === "fail")
    ? "error" : (brokerFail > 0 || brokerPending > 0 ? "warn" : (brokerLastAt || brokerOk > 0 ? "ok" : "idle"));

  // Extractor
  const extRuns = readJsonlSafe(path.join(livingDir, "extractor-runs.jsonl"));
  const extLast = extRuns.length ? extRuns[extRuns.length - 1] : null;
  let extOk = 0, extFail = 0, extErr = null;
  for (const r of extRuns) {
    if (r.ok === false || r.error || (r.exit_code != null && r.exit_code !== 0)) { extFail++; extErr = r.error || (Array.isArray(r.gaps) && r.gaps[0]) || extErr; }
    else extOk++;
  }
  const readyPre = prechecks.filter((p) => p && p.readyForCore).length;
  const extLastAt = (extLast && extLast.ts) || null;
  const extPending = (readyPre > 0 && (!extLastAt || (precheckTs && precheckTs > extLastAt))) ? readyPre : 0;
  const extStatus = (extLast && (extLast.ok === false || extLast.error || (extLast.exit_code != null && extLast.exit_code !== 0)))
    ? "error" : (extPending > 0 ? "pending" : (extRuns.length > 0 ? "ok" : "idle"));

  // Verifier
  const verRuns = readJsonlSafe(path.join(livingDir, "verifier-runs.jsonl"));
  const verLast = verRuns.length ? verRuns[verRuns.length - 1] : null;
  let verOk = 0, verFail = 0, verErr = null;
  const isVerFail = (r) => (r.exit_code != null && r.exit_code !== 0) || (Number(r.failed) || 0) > 0 || r.suite_empty === true || r.ok === false || Boolean(r.error);
  for (const r of verRuns) {
    if (isVerFail(r)) {
      verFail++;
      verErr = r.error || (Array.isArray(r.failing_addresses) && r.failing_addresses[0]) || (r.stdout_tail ? String(r.stdout_tail).slice(0, 160) : null) || verErr;
    } else verOk++;
  }
  const verStatus = (verLast && isVerFail(verLast)) || (verFail > 0 && verOk === 0) ? "error" : (verRuns.length > 0 ? "ok" : "idle");

  return [
    {
      id: "Archivist", owner_node: HELPER_OWNERS.Archivist, status: archStatus,
      last_run_at: archLastAt,
      last_mode: (archLastRun && archLastRun.mode) || (archState && archState.lastMode) || (archQueue && archQueue.lastMode) || null,
      last_model: (archLastRun && archLastRun.model) || (archState && archState.lastModel) || (archQueue && archQueue.lastModel) || null,
      queue_pending: archQueuePending, recent_runs_ok: archOk, recent_runs_fail: archFail, last_error: archLastErr
    },
    {
      id: "Describer", owner_node: HELPER_OWNERS.Describer, status: descStatus,
      last_run_at: descLastAt,
      last_mode: (descLast && (descLast.mode || descLast.stage)) || null,
      last_model: (descLast && descLast.model) || null,
      queue_pending: descPending, recent_runs_ok: descOk, recent_runs_fail: descFail, last_error: descErr
    },
    {
      id: "Plumb", owner_node: HELPER_OWNERS.Plumb, status: plumbStatus,
      last_run_at: plumbLastAt,
      last_mode: plumbLast ? (plumbLast.mode || plumbLast.executor || (plumbLast.fallback ? "fallback:" + plumbLast.fallback : (plumbLast.event || "measure"))) : null,
      last_model: plumbLast ? (plumbLast.model || (plumbLast.broker_alert && plumbLast.broker_alert.to) || null) : null,
      queue_pending: 0, recent_runs_ok: plumbOk, recent_runs_fail: plumbFail, last_error: plumbErr
    },
    {
      id: "Broker", owner_node: HELPER_OWNERS.Broker, status: brokerStatus,
      last_run_at: brokerLastAt,
      last_mode: (brokerLast && (brokerLast.mode || brokerLast.event)) || (brokerIdx ? "sync" : null),
      last_model: (brokerLast && (brokerLast.model || brokerLast.to || brokerLast.from)) || null,
      queue_pending: brokerPending, recent_runs_ok: brokerOk, recent_runs_fail: brokerFail, last_error: brokerErr
    },
    {
      id: "Extractor", owner_node: HELPER_OWNERS.Extractor, status: extStatus,
      last_run_at: extLastAt || precheckTs,
      last_mode: (extLast && extLast.mode) || (prechecks.length ? "precheck" : null),
      last_model: (extLast && extLast.model) || null,
      queue_pending: extPending, recent_runs_ok: extOk, recent_runs_fail: extFail, last_error: extErr
    },
    {
      id: "Verifier", owner_node: HELPER_OWNERS.Verifier, status: verStatus,
      last_run_at: (verLast && verLast.ts) || precheckTs,
      last_mode: (verLast && (verLast.suite || verLast.mode || (verLast.caller ? "caller:" + verLast.caller : null))) || null,
      last_model: (verLast && verLast.model) || null,
      queue_pending: 0, recent_runs_ok: verOk, recent_runs_fail: verFail, last_error: verErr
    }
  ];
}

const cardNumOf = (code) => {
  const m = /(\d+)/.exec(String(code || ""));
  return m ? Number(m[1]) : 0;
};
const cmpStr = (a, b) => {
  const sa = String(a || ""), sb = String(b || "");
  return sa < sb ? -1 : sa > sb ? 1 : 0;
};

export function loadWavesStatus(workspaceDir, boardCards = null) {
  if (Array.isArray(boardCards)) {
    const doneCodes = new Set(boardCards.filter((c) => c.status === "done").map((c) => c.code));
    const byEpic = new Map();
    for (const c of boardCards) {
      const labels = Array.isArray(c.labels) ? c.labels : [];
      if (labels.includes("demo")) continue;
      const waveLabel = labels.find((l) => /^wave-\d+$/i.test(l)) || null;
      const segLabel = labels.find((l) => /^seg-\d+$/i.test(l)) || null;
      const deps = labels.filter((l) => /^after-card-\d+$/i.test(l)).map((l) => l.replace(/^after-/i, "").toLowerCase());
      if (!waveLabel && !segLabel && !(c.status !== "done" && deps.length > 0)) continue;
      const waveKey = waveLabel ? waveLabel.toLowerCase() : (segLabel ? segLabel.toLowerCase() : "unassigned");
      const numMatch = /(\d+)$/.exec(waveKey);
      const waveNum = numMatch ? Number(numMatch[1]) : null;
      const epicName = c.epic || "(no epic)";
      if (!byEpic.has(epicName)) byEpic.set(epicName, new Map());
      const wavesMap = byEpic.get(epicName);
      if (!wavesMap.has(waveKey)) {
        wavesMap.set(waveKey, {
          wave: waveKey, wave_num: waveNum, status: "empty", total: 0,
          counts: { done: 0, in_progress: 0, review: 0, backlog: 0, ready: 0, blocked: 0, other: 0 },
          progress_pct: 0, ready_cards: [], blocked_cards: []
        });
      }
      const w = wavesMap.get(waveKey);
      w.total += 1;
      const st = String(c.status || "backlog").toLowerCase();
      if (st === "done") w.counts.done += 1;
      else if (st === "in-progress" || st === "in_progress") w.counts.in_progress += 1;
      else if (st === "review") w.counts.review += 1;
      else if (st === "backlog") w.counts.backlog += 1;
      else w.counts.other += 1;

      if (c.status !== "done") {
        const openDeps = deps.filter((d) => !doneCodes.has(d));
        const summary = {
          code: c.code, title: c.title, status: c.status, assignee: c.assignee ?? null,
          seg: segLabel ? segLabel.toLowerCase() : null, route: c.route || null
        };
        if (openDeps.length > 0) {
          w.counts.blocked += 1;
          w.blocked_cards.push({ ...summary, open_deps: openDeps });
        } else {
          w.counts.ready += 1;
          w.ready_cards.push(summary);
        }
      }
    }
    const epics = [];
    for (const [epic, wavesMap] of byEpic.entries()) {
      const waves = [...wavesMap.values()].map((w) => {
        w.ready_cards.sort((a, b) => cardNumOf(a.code) - cardNumOf(b.code));
        w.blocked_cards.sort((a, b) => cardNumOf(a.code) - cardNumOf(b.code));
        w.progress_pct = w.total > 0 ? Math.round((w.counts.done / w.total) * 100) : 0;
        if (w.total > 0 && w.counts.done === w.total) w.status = "done";
        else if (w.counts.in_progress > 0 || w.counts.review > 0 || (w.counts.done > 0 && w.counts.done < w.total)) w.status = "active";
        else if (w.ready_cards.length === 0 && w.blocked_cards.length > 0) w.status = "blocked";
        else if (w.ready_cards.length > 0) w.status = "ready";
        else w.status = "empty";
        return w;
      }).sort((a, b) => {
        if (a.wave_num != null && b.wave_num != null && a.wave_num !== b.wave_num) return a.wave_num - b.wave_num;
        if (a.wave_num != null && b.wave_num == null) return -1;
        if (a.wave_num == null && b.wave_num != null) return 1;
        return cmpStr(a.wave, b.wave);
      });
      epics.push({ epic, waves });
    }
    return epics.sort((a, b) => cmpStr(a.epic, b.epic));
  }
  if (!workspaceDir) return [];
  const cached = readJsonSafe(path.join(workspaceDir, ".forma", "living", "waves-state.json"), null);
  return cached && Array.isArray(cached.epics) ? cached.epics : [];
}

const SECTION_SPECS = [
  { id: "01-analytics", num: "01", kind: "analytics", goal: "goal-analytics" },
  { id: "02-structure", num: "02", kind: "structure", goal: "goal-structure" },
  { id: "03-protocol", num: "03", kind: "protocol", goal: "goal-protocol" },
  { id: "04-resources", num: "04", kind: "resources", goal: "goal-resources" },
  { id: "05-balance", num: "05", kind: "balance", goal: "goal-balance" },
  { id: "06-discussion", num: "06", kind: "discussion", goal: "goal-discussion" },
  { id: "07-channels", num: "07", kind: "channels", goal: "goal-channels" },
  { id: "08-competencies", num: "08", kind: "competencies", goal: "goal-competencies" },
  { id: "09-results", num: "09", kind: "results", goal: "goal-results" },
  { id: "10-template", num: "10", kind: "template", goal: "goal-template" }
];

function countTocLeaves(items) {
  if (!Array.isArray(items)) return 0;
  let n = 0;
  for (const it of items) {
    if (!it || typeof it !== "object") continue;
    if (Array.isArray(it.items)) n += countTocLeaves(it.items);
    else if (it.page) n += 1;
  }
  return n;
}

export function loadSectionsStatus(workspaceDir, { boardCards = [], project = null, waves = [], archivist = null } = {}) {
  if (!workspaceDir) return [];
  const livingDir = path.join(workspaceDir, ".forma", "living");
  const arch = archivist || loadArchivistStatus(workspaceDir);
  const qMap = new Map();
  if (arch && Array.isArray(arch.sections)) {
    for (const s of arch.sections) {
      if (s.id) qMap.set(String(s.id), s);
      if (s.num) qMap.set(String(s.num), s);
    }
  }
  const projectEpicByKind = new Map();
  for (const e of (project && Array.isArray(project.epics) ? project.epics : [])) {
    if (e && e.code) projectEpicByKind.set(String(e.code).toLowerCase(), e.name || e.epic || "");
  }
  const prechecks = new Map();
  for (const doc of readCorePrechecks(livingDir)) {
    const slug = String(doc.epicSlug || "").toLowerCase();
    if (slug) prechecks.set(slug, doc);
  }
  const verifierRuns = readJsonlSafe(path.join(livingDir, "verifier-runs.jsonl"), 200);

  return SECTION_SPECS.map((spec) => {
    const numPrefixRe = new RegExp(`^\\s*${Number(spec.num)}\\.(?!\\d)`);
    const epicName = projectEpicByKind.get(spec.kind) || null;
    const matchEpic = (txt) => {
      const s = String(txt || "").trim();
      return !!s && (numPrefixRe.test(s) || s.toLowerCase() === spec.kind || s.toLowerCase() === spec.id);
    };

    let goalPath = null;
    for (const dirName of [spec.goal, spec.kind]) {
      const rel = `project/goals/${dirName}/GOAL.md`;
      if (fs.existsSync(path.join(workspaceDir, rel))) { goalPath = rel; break; }
    }

    const matched = (boardCards || []).filter((c) => {
      const labels = Array.isArray(c.labels) ? c.labels : [];
      if (labels.includes("demo")) return false;
      return (epicName && c.epic === epicName) || matchEpic(c.epic) || labels.includes(spec.goal);
    });
    const cardsSummary = { total: matched.length, done: 0, active: 0, backlog: 0, in_progress: 0, review: 0, awaiting_decision: 0 };
    for (const c of matched) {
      if (c.status === "done") cardsSummary.done++;
      else {
        cardsSummary.active++;
        if (c.status === "backlog") cardsSummary.backlog++;
        else if (c.status === "in-progress" || c.status === "in_progress") cardsSummary.in_progress++;
        else if (c.status === "review") cardsSummary.review++;
        if (c.humanFlag) cardsSummary.awaiting_decision++;
      }
    }

    const epicWave = (waves || []).find((w) => (epicName && w.epic === epicName) || matchEpic(w.epic));
    let activeWave = null;
    if (epicWave && Array.isArray(epicWave.waves) && epicWave.waves.length) {
      const wList = epicWave.waves;
      const chosen = wList.find((w) => w.status === "active") || wList.find((w) => w.status === "ready") || wList.find((w) => w.status === "blocked") || wList[wList.length - 1];
      if (chosen) {
        activeWave = {
          wave: chosen.wave, wave_num: chosen.wave_num, status: chosen.status, total: chosen.total,
          done: chosen.counts ? chosen.counts.done : 0,
          ready: chosen.ready_cards ? chosen.ready_cards.length : 0,
          blocked: chosen.blocked_cards ? chosen.blocked_cards.length : 0,
          progress_pct: chosen.progress_pct
        };
      }
    }

    const qSec = qMap.get(spec.id) || qMap.get(spec.num) || null;
    let mdCount = 0;
    const secDir = path.join(workspaceDir, "project", "docs", spec.id);
    if (fs.existsSync(secDir)) {
      try {
        const stack = [secDir];
        while (stack.length) {
          const cur = stack.pop();
          for (const e of fs.readdirSync(cur, { withFileTypes: true })) {
            if (e.name.startsWith(".")) continue;
            const abs = path.join(cur, e.name);
            if (e.isDirectory()) stack.push(abs);
            else if (e.isFile() && e.name.endsWith(".md")) mdCount++;
          }
        }
      } catch {}
    }
    const tocDoc = readJsonSafe(path.join(secDir, "_toc.json"), null);
    const liveToc = tocDoc ? countTocLeaves(tocDoc.items) : 0;
    const fileCount = qSec && qSec.fileCount != null ? qSec.fileCount : mdCount;
    const tocItems = qSec && qSec.tocItems != null ? qSec.tocItems : liveToc;
    const docs = {
      status: (qSec && qSec.status) || (fileCount > 1 ? "structured" : fileCount === 1 ? "readme_only" : "empty"),
      fileCount,
      tocItems,
      completenessPct: qSec && qSec.completenessPct != null ? qSec.completenessPct : null,
      articlesCount: qSec && qSec.articlesCount != null ? qSec.articlesCount : tocItems,
      subsections: qSec && Array.isArray(qSec.subsections) ? qSec.subsections : [],
      pendingDraftCards: qSec && qSec.pendingDraftCards != null ? qSec.pendingDraftCards : 0,
      pendingCloseCards: qSec && qSec.pendingCloseCards != null ? qSec.pendingCloseCards : (qSec && qSec.pendingCards != null ? qSec.pendingCards : 0),
      draftExists: qSec ? !!qSec.draftExists : fs.existsSync(path.join(livingDir, "archivist-drafts", `${spec.id}.md`))
    };

    const pre = prechecks.get(spec.kind) || prechecks.get(spec.id) || null;
    const secVerRuns = verifierRuns.filter((r) => r && (
      String(r.epic || "").toLowerCase() === spec.kind || String(r.epic || "").toLowerCase() === spec.id || (epicName && r.epic === epicName) || matchEpic(r.epic)
    ));
    let verifierOkCount = 0, verifierFailCount = 0;
    for (const r of secVerRuns) {
      const fail = (r.exit_code != null && r.exit_code !== 0) || (Number(r.failed) || 0) > 0 || r.suite_empty === true || r.ok === false || Boolean(r.error);
      if (fail) verifierFailCount++; else verifierOkCount++;
    }
    const lastVer = secVerRuns.length ? secVerRuns[secVerRuns.length - 1] : null;

    return {
      id: spec.id,
      num: spec.num,
      kind: spec.kind,
      epic: epicName || (qSec && qSec.title) || (pre && pre.epic) || spec.id,
      goal: spec.goal,
      goal_path: goalPath,
      cards: cardsSummary,
      active_wave: activeWave,
      docs,
      core: {
        precheckPresent: !!pre,
        generatedAt: (pre && pre.generatedAt) || null,
        readyForCore: pre ? !!pre.readyForCore : false,
        cardCount: pre && pre.cardCount != null ? Number(pre.cardCount) : 0,
        volumeThreshold: pre && pre.volumeThreshold != null ? Number(pre.volumeThreshold) : null,
        formFindingsCount: pre && pre.formFindings && pre.formFindings.count != null ? Number(pre.formFindings.count) : 0,
        gates: pre && Array.isArray(pre.gates) ? pre.gates : [],
        lastVerifierRun: lastVer ? {
          run_id: lastVer.run_id || null, ts: lastVer.ts || null, suite: lastVer.suite || null,
          exit_code: lastVer.exit_code ?? null, passed: lastVer.passed ?? null, failed: lastVer.failed ?? null
        } : null,
        verifierOkCount,
        verifierFailCount
      }
    };
  });
}
