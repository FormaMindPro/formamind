import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createRequire } from "node:module";
import { PLUGIN_DIR } from "./config.mjs";
import { escapeRe, loadBoard } from "./card-parser.mjs";
import { brokerCaps } from "./broker-data.mjs";
import { PROJECT_FILES, readFirstExisting, loadProject, loadJournal, mergeEpics } from "./project-data.mjs";
import { buildProductionData, loadProductionCardDetail as buildCardDetail } from "../../production-data.mjs";

// ---- forma catalog + graph summaries (loaded on demand via read_text, like interview/docs) ----

export const ALLOWED_ENGINE_DIRS = new Set([".claude", ".agents", ".zcode", ".dsh", ".gemini"]);
export const requireCjs = createRequire(import.meta.url);
export function clearServerCache() {
  try {
    for (const k of Object.keys(requireCjs.cache || {})) {
      delete requireCjs.cache[k];
    }
  } catch {}
}

/** Presence-by-name only: whether a named env key has a non-empty value (file or process env). Values never leave the server. */
export function envKeyPresence(workspaceDir, names) {
  const present = new Set();
  try {
    const text = fs.readFileSync(path.join(workspaceDir, ".env"), "utf8");
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
      if (m && m[2].trim().replace(/^"|"$/, "").length) present.add(m[1]);
    }
  } catch {}
  for (const n of names) if (process.env[n]) present.add(n);
  return names.map((name) => ({ name, set: present.has(name) }));
}

/** The PROJECT.md node-defaults summary table (k:routes.node_defaults): columns are engines, rows are the five nodes. */
export function parseNodeDefaults(workspaceDir) {
  try {
    const file = readFirstExisting(workspaceDir, PROJECT_FILES);
    if (!file) return null;
    const lines = file.content.split(/\r?\n/);
    const anchor = lines.findIndex((l) => /k:routes\.node_defaults/.test(l));
    if (anchor < 0) return null;
    const cellsOf = (l) => l.split("|").map((s) => s.trim().replace(/\*\*/g, ""));
    let head = -1;
    for (let i = anchor; i < Math.min(lines.length, anchor + 8); i++) {
      if (!lines[i].startsWith("|")) continue;
      const c = cellsOf(lines[i]);
      if (c.length >= 3 && ["Intent", "Spec", "Kit", "Run", "Core"].includes(c[2] || "") === false && /^Node|\u0423\u0437\u0435\u043b/.test(c[1] || "")) { head = i; break; }
      if (c.length >= 3 && /\u0423\u0437\u0435\u043b|Node/.test(c[1] || "")) { head = i; break; }
    }
    if (head < 0) return null;
    const columns = cellsOf(lines[head]).slice(2, -1);
    const rows = [];
    for (let i = head + 2; i < lines.length; i++) {
      if (!lines[i].startsWith("|")) break;
      const c = cellsOf(lines[i]);
      const node = (c[1] || "").replace(/`/g, "");
      if (!["Intent", "Spec", "Kit", "Run", "Core"].includes(node)) continue;
      const values = {};
      columns.forEach((col, k) => { values[col] = (c[2 + k] || "").replace(/`/g, "").slice(0, 260); });
      rows.push({ node, values });
    }
    return rows.length ? { columns, rows } : null;
  } catch {
    return null;
  }
}

/**
 * Arsenal slice for the Forma tab showcase: provider/API cards and the
 * 5-node x 4-preset matrix, from models.json + go-cost-models.json +
 * PROJECT.md node defaults. Key status is by name only (set / not set).
 */
export function loadArsenal(workspaceDir) {
  if (!workspaceDir) return null;
  let doc = null;
  let go = null;
  try { doc = JSON.parse(fs.readFileSync(path.join(workspaceDir, "project", "config", "models.json"), "utf8")); } catch {}
  try { go = JSON.parse(fs.readFileSync(path.join(workspaceDir, ".zcode", ".state", "go-cost-models.json"), "utf8")); } catch {}
  if (!doc && !go) return null;
  const models = Array.isArray(doc && doc.models) ? doc.models : [];
  const uniqueAddresses = [...new Set(models.map((m) => m && m.address).filter(Boolean))];
  const envKeysList = doc && doc.registry && doc.registry.resources && doc.registry.resources.env_keys ? Object.keys(doc.registry.resources.env_keys) : [];
  const apiProviders = (doc && doc.api_providers) || {};
  const envNames = [...new Set([...envKeysList, ...Object.values(apiProviders).map((p) => p && p.env_key).filter(Boolean), "OPENCODE_GO_API_KEY"])];
  const envByName = new Map(envKeyPresence(workspaceDir, envNames).map((e) => [e.name, e.set]));
  const statsFor = (list) => ({
    rows: list.length,
    unique: new Set(list.map((m) => m.address).filter(Boolean)).size,
    available: list.filter((m) => m.status === "available").length,
    models: [...new Set(list.map((m) => m.address).filter(Boolean))].slice(0, 8)
  });
  const byEngine = (ids) => models.filter((m) => ids.includes(m.engine));
  const byPrefix = (prefixes) => models.filter((m) => (prefixes || []).some((p) => String(m.address || "").startsWith(p)));
  const union = (...lists) => [...new Map(lists.flat().map((m) => [String(m.address || ""), m])).values()];
  const engineStatus = (ids) => {
    const es = (Array.isArray(doc && doc.engines) ? doc.engines : []).filter((e) => ids.includes(e.id));
    if (es.some((e) => e.status === "active")) return "active";
    return (es[0] && es[0].status) || "unknown";
  };
  const apiCard = (id, title, kind) => {
    const a = apiProviders[id] || {};
    // opencode is both the Go harness engine and a direct API prefix - the direct card counts prefix rows only.
    const list = id === "opencode" ? byPrefix(a.prefixes) : union(byPrefix(a.prefixes), byEngine([id]));
    return {
      id, title: a.title || title, kind, hostname: a.hostname || "", protocol: a.protocol || "",
      plan: ((Array.isArray(doc && doc.engines) ? doc.engines : []).find((e) => e.id === id) || {}).plan || "",
      status: engineStatus([id]),
      envKey: a.env_key || null, envSet: a.env_key ? !!envByName.get(a.env_key) : null,
      defaultModel: a.default_model || "",
      ...statsFor(list),
      note: list.length ? "" : "no registry model rows yet"
    };
  };
  const goModels = go && go.models && typeof go.models === "object" ? go.models : {};
  const goEntries = Object.keys(goModels);
  const providers = [
    {
      id: "gemini-antigravity", title: "Gemini / Antigravity", kind: "subscription harness",
      hostname: "", protocol: "harness", plan: "unknown", status: engineStatus(["antigravity", "agents"]),
      envKey: null, envSet: null, defaultModel: "antigravity/Gemini 4 Hydrogen",
      ...statsFor(byEngine(["antigravity", "agents"])),
      note: "account session, no API key card"
    },
    (() => {
      const a = apiProviders.openrouter || {};
      const list = union(byPrefix(a.prefixes), byEngine(["openrouter"]));
      return {
        id: "openrouter", title: a.title || "OpenRouter API", kind: "external API",
        hostname: a.hostname || "", protocol: a.protocol || "", plan: "OpenRouter", status: engineStatus(["openrouter"]),
        envKey: a.env_key || null, envSet: a.env_key ? !!envByName.get(a.env_key) : null,
        defaultModel: a.default_model || "", ...statsFor(list), note: ""
      };
    })(),
    {
      id: "opencode-go", title: "OpenCode Go", kind: "subscription harness",
      hostname: "", protocol: "harness", plan: "OpenCode Go", status: engineStatus(["opencode"]),
      envKey: "OPENCODE_API_KEY", envSet: !!envByName.get("OPENCODE_API_KEY"),
      defaultModel: ((Array.isArray(doc && doc.engines) ? doc.engines : []).find((e) => e.id === "opencode") || {}).default_model || "",
      ...statsFor(byEngine(["opencode"])),
      note: `price list: ${goEntries.length} models${go && go.fetchedAt ? ", fetched " + String(go.fetchedAt).slice(0, 10) : ""}`
    },
    apiCard("typesafe", "TypeSafe API", "direct API"),
    apiCard("subq", "SubQ API", "direct API"),
    apiCard("deepseek", "DeepSeek API", "direct API"),
    apiCard("opencode", "OpenCode API", "direct API"),
    apiCard("tokenator", "Tokenator API", "direct API")
  ];
  const engines = (Array.isArray(doc && doc.engines) ? doc.engines : []).filter((e) => e && e.id !== "qoder").map((e) => ({
    id: e.id, status: e.status || "unknown", plan: e.plan || "unknown",
    defaultModel: e.default_model || "", checked: e.checked || "",
    ...statsFor(byEngine([e.id]))
  }));
  // ---- subscription/resource detail per model (models.json models[]+engines[], go-cost caps) ----
  const enginesList = Array.isArray(doc && doc.engines) ? doc.engines : [];
  const engineById = new Map(enginesList.filter((e) => e && e.id).map((e) => [e.id, e]));
  const bareNorm = (s) => String(s || "").toLowerCase().trim().replace(/\s+/g, "-");
  const bareOf = (address) => {
    const slash = String(address || "").trim().split("/").pop() || "";
    return bareNorm(slash.includes(":") ? slash.split(":").pop() : slash);
  };
  const goByBare = new Map();
  for (const [k, v] of Object.entries(goModels)) goByBare.set(bareNorm(k), { key: k, ...(v || {}) });
  const capsString = (caps) => {
    if (!caps || typeof caps !== "object") return "unknown";
    const parts = Object.entries(caps).filter(([, v]) => v != null).map(([k, v]) => `${k}: ${v}`);
    return parts.length ? parts.join(" · ") : "unknown";
  };
  const RESOURCE_LABELS = {
    opencode: "OpenCode Go", zcode: "ZAI Coding Plan", antigravity: "Antigravity",
    agents: "Antigravity", gemini: "Antigravity", claude: "Claude", openrouter: "OpenRouter",
    subq: "SubQ", typesafe: "TypeSafe", deepseek: "DeepSeek API", qwen: "Qwen subscription",
    "qwen-subscription": "Qwen subscription", dsh: "OpenCode Go (DSH)", tokenator: "Tokenator API", qoder: "Qoder"
  };
  const providerTitle = (engineId, address) => {
    const a = apiProviders[engineId] || {};
    if (a.title) return a.title;
    const prefix = String(address || "").split(/[/:]/)[0].toLowerCase();
    return (apiProviders[prefix] || {}).title || RESOURCE_LABELS[engineId] || RESOURCE_LABELS[prefix] || engineId || "unknown";
  };
  const resourceFor = (engineId, address, plan) => {
    if (plan && plan !== "unknown") return plan;
    const prefix = String(address || "").split(/[/:]/)[0].toLowerCase();
    return RESOURCE_LABELS[engineId] || RESOURCE_LABELS[prefix] || providerTitle(engineId, address);
  };
  const useGoFor = (row) => !row || row.engine === "opencode" || row.engine === "dsh" || row.plan === "OpenCode Go";
  const capsFor = (row, goEntry) => {
    if (row && useGoFor(row) && goEntry) return capsString(goEntry.caps);
    if (!row && goEntry) return capsString(goEntry.caps);
    if (row) {
      const c = brokerCaps(row);
      return c && c !== row.plan ? c : "unknown";
    }
    return "unknown";
  };
  const detailFromRow = (m) => {
    const goEntry = goByBare.get(bareOf(m.address));
    const plan = m.plan && m.plan !== "unknown" ? String(m.plan) : (((engineById.get(m.engine) || {}).plan) || "unknown");
    return {
      address: String(m.address),
      engine: String(m.engine || "unknown"),
      provider: providerTitle(m.engine, m.address),
      plan, subscription: plan,
      resource: resourceFor(m.engine, m.address, plan),
      priceClass: String(m.price_class || (goEntry && useGoFor(m) ? "metered" : "unknown")),
      caps: capsFor(m, goEntry),
      goCost: goEntry && useGoFor(m) ? { input: goEntry.input ?? null, cache: goEntry.cache ?? null, output: goEntry.output ?? null, caps: goEntry.caps || null } : null,
      transport: String(m.transport || ""),
      status: String(m.status || "unknown"),
      levels: String(m.levels || m.variant || m.level || ""),
      kind: String(m.kind || "unknown"),
      tier: String(m.tier || "unknown"),
      strengths: String(m.strengths || ""),
      limits: String(m.limits || ""),
      description: String(m.description || ""),
      priceNote: String(m.price_note || ""),
      rates: m.rates ? { input: m.rates.input ?? null, cache: m.rates.cache ?? null, output: m.rates.output ?? null } : null
    };
  };
  const byAddress = {};
  const byBareRows = new Map();
  for (const m of models) {
    const addr = m && m.address ? String(m.address) : "";
    if (!addr) continue;
    const lk = addr.toLowerCase();
    if (!byAddress[lk]) byAddress[lk] = detailFromRow(m);
    const b = bareOf(addr);
    if (!byBareRows.has(b)) byBareRows.set(b, []);
    if (!byBareRows.get(b).some((r) => String(r.address).toLowerCase() === lk)) byBareRows.get(b).push(m);
  }
  for (const [b, goEntry] of goByBare) {
    if (byBareRows.has(b)) continue;
    const address = `opencode-go/${goEntry.key}`;
    byAddress[address.toLowerCase()] = {
      address, engine: "opencode", provider: "OpenCode Go", plan: "OpenCode Go", subscription: "OpenCode Go",
      resource: "OpenCode Go", priceClass: "metered", caps: capsString(goEntry.caps),
      goCost: { input: goEntry.input ?? null, cache: goEntry.cache ?? null, output: goEntry.output ?? null, caps: goEntry.caps || null },
      transport: "harness", status: "unknown", levels: "",
      kind: "unknown", tier: "unknown", strengths: "", limits: "", description: "", priceNote: "", rates: null
    };
  }
  const modelCatalog = Object.values(byAddress);
  const byBare = {};
  for (const [b, rows] of byBareRows) byBare[b] = String(rows[0].address);
  for (const d of modelCatalog) { const b = bareOf(d.address); if (!byBare[b]) byBare[b] = d.address; }
  const PRESET_ENGINES = { claude: ["claude"], gemini: ["agents", "antigravity", "gemini"], zcode: ["zcode", "opencode"], dsh: ["dsh", "opencode", "deepseek"] };
  const EFFORT_RE = /^(low|medium|high|max|xhigh|xxhigh|effort\b.*|\d+\s*\/\s*\d+)$/i;
  const presetNodeDetail = (presetEngine, raw) => {
    const rawStr = String(raw || "").trim();
    const parts = rawStr.split(/\s+\/\s+/).filter(Boolean);
    const primary = parts[0] || "";
    const paren = primary.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
    const modelPart = (paren ? paren[1] : primary).trim();
    const innerTokens = paren ? paren[2].split(",").map((s) => s.trim()).filter(Boolean) : [];
    const effortHits = innerTokens.filter((t) => EFFORT_RE.test(t));
    const effort = effortHits.length ? effortHits[effortHits.length - 1] : "unknown";
    const planHint = innerTokens.filter((t) => !EFFORT_RE.test(t)).join(", ");
    const isRef = !modelPart || modelPart.startsWith(".") || modelPart.startsWith("#") || /\.(cjs|js|yml|yaml|mjs|md|json)$/i.test(modelPart) || modelPart.includes("##");
    const bare = bareOf(modelPart);
    let matched = byAddress[modelPart.toLowerCase()] ? (models.find((m) => String(m.address).toLowerCase() === modelPart.toLowerCase()) || null) : null;
    if (!matched && !isRef) {
      const cands = byBareRows.get(bare) || [];
      const presetEngines = PRESET_ENGINES[presetEngine] || [presetEngine];
      let best = null, bestScore = -1;
      for (const c of cands) {
        let score = 0;
        const engIdx = presetEngines.indexOf(c.engine);
        if (engIdx >= 0) score += 4 - engIdx;
        if (planHint && String(c.plan || "").toLowerCase().includes(planHint.toLowerCase().split(" ")[0])) score += 3;
        if (c.status === "available") score += 2;
        if (c.candidate) score += 1;
        if (score > bestScore) { best = c; bestScore = score; }
      }
      matched = best;
    }
    const goEntry = goByBare.get(bare);
    const base = matched ? detailFromRow(matched) : null;
    const prefix = modelPart.split(/[/:]/)[0].toLowerCase();
    const prefixEngine = prefix.startsWith("opencode-go") ? "opencode" : (engineById.has(prefix) ? prefix : (prefix === "qwen-subscription" ? "qwen" : ""));
    const engineResolved = isRef ? presetEngine : String((base && base.engine) || prefixEngine || presetEngine || "unknown");
    const goUsable = goEntry && useGoFor(matched) && (engineResolved === "opencode" || engineResolved === "dsh" || prefix.startsWith("opencode-go")) ? goEntry : null;
    const planFromEngine = ((engineById.get(engineResolved) || {}).plan) || "";
    const hintUsable = planHint && /[A-Za-z]/.test(planHint) && !/\bdocs?\b/i.test(planHint) ? planHint : "";
    const plan = isRef ? "unknown"
      : (base && base.plan && base.plan !== "unknown" ? base.plan
        : (hintUsable || (planFromEngine && planFromEngine !== "unknown" ? planFromEngine : "") || (goUsable ? "OpenCode Go" : "unknown")));
    const noteParts = [];
    if (planHint && base && planHint !== base.plan) noteParts.push(`(${planHint})`);
    if (parts.length > 1) noteParts.push(`also: ${parts.slice(1).join(" / ")}`);
    return {
      raw: rawStr,
      model: modelPart,
      address: base ? base.address : modelPart,
      effort,
      plan, subscription: plan,
      provider: isRef ? (RESOURCE_LABELS[presetEngine] || presetEngine) : providerTitle(engineResolved, modelPart),
      engine: engineResolved,
      resource: isRef ? "adapter / custom" : resourceFor(engineResolved, modelPart, plan),
      priceClass: isRef ? "unknown" : String((base && base.priceClass) || (goUsable ? "metered" : "unknown")),
      caps: isRef ? "unknown" : capsFor(matched, goUsable),
      goCost: !isRef && goUsable ? { input: goUsable.input ?? null, cache: goUsable.cache ?? null, output: goUsable.output ?? null, caps: goUsable.caps || null } : null,
      transport: base ? base.transport : "",
      status: base ? base.status : "unknown",
      levels: base ? base.levels : "",
      note: noteParts.join(" ")
    };
  };
  const presetTitles = [["claude", "Claude"], ["gemini", "Gemini / Antigravity"], ["zcode", "ZCode"], ["dsh", "DSH"]];
  const hp = (doc && doc.harness_presets) || {};
  const harnessPresets = presetTitles.filter(([k]) => hp[k]).map(([engine, title]) => {
    const variantsIn = hp[engine].presets || {};
    const variants = {};
    for (const [vk, v] of Object.entries(variantsIn)) {
      const nodes = (v && v.nodes) || {};
      const nodeDetails = {};
      for (const node of ["Intent", "Spec", "Kit", "Run", "Core"]) nodeDetails[node] = presetNodeDetail(engine, nodes[node] || "");
      variants[vk] = { label: (v && v.label) || "", nodes, nodeDetails };
    }
    return {
      engine, title,
      active: hp[engine].active_preset || "default",
      variants
    };
  });
  // ---- Broker table slice ("Models" subtab): only available/used models, no qoder ----
  // Source: models.json models[] with status "available" (subscription models included),
  // plus free OpenCode Go models verified in .zcode/.state/go-cost-models.json
  // (input/output $0, e.g. opencode-go/muse-ember-1.1-free, beam-contributor,
  // iceman-contributor-free) that are not already represented by a registry row.
  const brokerByKey = new Map();
  for (const m of models) {
    if (!m || m.status !== "available" || m.engine === "qoder") continue;
    const address = String(m.address || "");
    const addrLower = address.toLowerCase();
    if (!address || addrLower.startsWith("qoder/") || addrLower.startsWith("qoder:")) continue;
    const detail = detailFromRow(m);
    const lvl = String(m.levels || m.variant || m.level || "").trim();
    if (!brokerByKey.has(addrLower)) {
      brokerByKey.set(addrLower, { ...detail, levels: lvl });
      continue;
    }
    const cur = brokerByKey.get(addrLower);
    if (lvl && !cur.levels.split("; ").includes(lvl)) cur.levels = cur.levels ? `${cur.levels}; ${lvl}` : lvl;
    if (!cur.description && detail.description) cur.description = detail.description;
    if (!cur.limits && detail.limits) cur.limits = detail.limits;
    if (!cur.strengths && detail.strengths) cur.strengths = detail.strengths;
  }
  const brokerBares = new Set([...brokerByKey.values()].map((d) => bareOf(d.address)));
  for (const [k, v] of Object.entries(goModels)) {
    const entry = v || {};
    const isFree = Number(entry.input || 0) === 0 && Number(entry.output || 0) === 0;
    if (!isFree) continue;
    const bare = bareNorm(k);
    const bareNoFree = bare.endsWith("-free") ? bare.slice(0, -5) : bare;
    if (brokerBares.has(bare) || brokerBares.has(bareNoFree)) continue;
    const address = `opencode-go/${k}`;
    if (brokerByKey.has(address.toLowerCase())) continue;
    const caps = capsString(entry.caps);
    brokerByKey.set(address.toLowerCase(), {
      address, engine: "opencode", provider: "OpenCode Go", plan: "OpenCode Go", subscription: "OpenCode Go",
      resource: "OpenCode Go", priceClass: "subscription", caps,
      goCost: { input: entry.input ?? null, cache: entry.cache ?? null, output: entry.output ?? null, caps: entry.caps || null },
      transport: "harness", status: "available", levels: "",
      kind: "text", tier: "unknown", strengths: "",
      limits: caps === "unknown"
        ? "\u0431\u0435\u0441\u043f\u043b\u0430\u0442\u043d\u0430\u044f \u043c\u043e\u0434\u0435\u043b\u044c OpenCode Go (\u043f\u0440\u0430\u0439\u0441 go-cost: \u0432\u0445\u043e\u0434/\u0432\u044b\u0445\u043e\u0434 $0); \u043c\u0435\u0441\u044f\u0447\u043d\u044b\u0445 caps \u0432 \u043f\u0440\u0430\u0439\u0441\u0435 \u043d\u0435\u0442"
        : `\u0431\u0435\u0441\u043f\u043b\u0430\u0442\u043d\u0430\u044f \u043c\u043e\u0434\u0435\u043b\u044c OpenCode Go (\u043f\u0440\u0430\u0439\u0441 go-cost: \u0432\u0445\u043e\u0434/\u0432\u044b\u0445\u043e\u0434 $0); caps: ${caps}`,
      description: `\u0411\u0435\u0441\u043f\u043b\u0430\u0442\u043d\u0430\u044f \u043f\u043e\u0434\u043f\u0438\u0441\u043d\u0430\u044f \u043c\u043e\u0434\u0435\u043b\u044c OpenCode Go (${k}): \u0435\u0441\u0442\u044c \u0432 \u043a\u0430\u0442\u0430\u043b\u043e\u0433\u0435 go-cost-models.json \u0441 \u0446\u0435\u043d\u043e\u0439 \u0432\u0432\u043e\u0434/\u0432\u044b\u0432\u043e\u0434 $0 — \u0438\u0441\u043f\u043e\u043b\u044c\u0437\u0443\u0439\u0442\u0435 \u0434\u043b\u044f \u043b\u0451\u0433\u043a\u0438\u0445 \u0442\u0435\u043a\u0441\u0442\u043e\u0432\u044b\u0445 \u0438 \u043a\u043e\u0434\u043e\u0432\u044b\u0445 \u0437\u0430\u0434\u0430\u0447, \u0433\u0434\u0435 \u043f\u043b\u0430\u0442\u043d\u0430\u044f \u043c\u043e\u0434\u0435\u043b\u044c \u043d\u0435 \u043d\u0443\u0436\u043d\u0430.`,
      priceNote: "", rates: { input: 0, cache: 0, output: 0 }
    });
    brokerBares.add(bare);
  }
  const classifyBrokerRow = (m) => {
    const addr = String(m.address || "").toLowerCase();
    const eng = String(m.engine || "").toLowerCase();
    const planRaw = String(m.plan || m.subscription || "").trim();
    const planLow = planRaw.toLowerCase();
    const hasKey = (k) => !!envByName.get(k);
    if (planLow.includes("zai") || addr.includes("zai-")) {
      return { groupOrder: 1, subOrder: 0, groupLabel: "1. ZAI (\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430)", plan: planRaw && planLow !== "unknown" ? planRaw : "ZAI Coding Plan", priceClass: "subscription", verified: "\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430 ZAI · \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d\u0430" };
    }
    if (planLow.includes("opencode") || eng === "opencode" || eng === "dsh" || addr.startsWith("opencode-go") || addr.startsWith("opencode/")) {
      return { groupOrder: 2, subOrder: 0, groupLabel: "2. OpenCode (\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430)", plan: "OpenCode Go", priceClass: "subscription", verified: hasKey("OPENCODE_API_KEY") ? "\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430 OpenCode Go · \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d\u0430" : "\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430 OpenCode Go" };
    }
    if (eng === "antigravity" || eng === "agents" || eng === "gemini" || addr.startsWith("antigravity/") || addr.startsWith("agents/") || addr.startsWith("gemini-")) {
      return { groupOrder: 3, subOrder: 0, groupLabel: "3. Google (Antigravity)", plan: "Google (Antigravity)", priceClass: "subscription", verified: "\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430 Google · \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d\u0430" };
    }
    if (eng === "openrouter" || addr.startsWith("openrouter:")) {
      return { groupOrder: 4, subOrder: 0, groupLabel: "4. OpenRouter (API)", plan: "OpenRouter API", priceClass: "external", verified: hasKey("OPENROUTER_API_KEY") ? "OPENROUTER_API_KEY · \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d" : "OPENROUTER_API_KEY · \u043d\u0435 \u0437\u0430\u0434\u0430\u043d" };
    }
    if (eng === "typesafe" || addr.startsWith("typesafe:")) {
      return { groupOrder: 5, subOrder: 1, groupLabel: "5. \u041f\u0440\u044f\u043c\u044b\u0435 API (.env)", plan: "TypeSafe API", priceClass: "external", verified: hasKey("TYPESAFE_API_KEY") ? "TYPESAFE_API_KEY · \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d" : "TYPESAFE_API_KEY · \u043d\u0435 \u0437\u0430\u0434\u0430\u043d" };
    }
    if (eng === "subq" || addr.startsWith("subq:")) {
      return { groupOrder: 5, subOrder: 2, groupLabel: "5. \u041f\u0440\u044f\u043c\u044b\u0435 API (.env)", plan: "SubQ API", priceClass: "external", verified: hasKey("SUBQ_API_KEY") ? "SUBQ_API_KEY · \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d" : "SUBQ_API_KEY · \u043d\u0435 \u0437\u0430\u0434\u0430\u043d" };
    }
    if (eng === "deepseek" || addr.startsWith("deepseek/")) {
      return { groupOrder: 5, subOrder: 3, groupLabel: "5. \u041f\u0440\u044f\u043c\u044b\u0435 API (.env)", plan: "DeepSeek API", priceClass: "metered", verified: hasKey("DEEPSEEK_API_KEY") ? "DEEPSEEK_API_KEY · \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d" : "DEEPSEEK_API_KEY · \u043d\u0435 \u0437\u0430\u0434\u0430\u043d" };
    }
    if (eng === "tokenator" || addr.startsWith("tokenator:")) {
      return { groupOrder: 5, subOrder: 4, groupLabel: "5. \u041f\u0440\u044f\u043c\u044b\u0435 API (.env)", plan: "Tokenator API", priceClass: "metered", verified: hasKey("TOKENATOR_API_KEY") ? "TOKENATOR_API_KEY · \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d" : "TOKENATOR_API_KEY · \u043d\u0435 \u0437\u0430\u0434\u0430\u043d" };
    }
    if (eng === "qwen" || addr.startsWith("qwen/") || addr.startsWith("qwen-subscription/")) {
      return { groupOrder: 5, subOrder: 5, groupLabel: "5. \u041f\u0440\u043e\u0447\u0438\u0435 \u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0438 / API", plan: "Qwen (\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430)", priceClass: "subscription", verified: "\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430 Qwen · \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d\u0430" };
    }
    return { groupOrder: 5, subOrder: 9, groupLabel: "5. \u041f\u0440\u044f\u043c\u044b\u0435 API (.env)", plan: planRaw && planLow !== "unknown" ? planRaw : (m.engine || "API"), priceClass: m.priceClass && m.priceClass !== "unknown" ? m.priceClass : "external", verified: "\u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d\u043e \u0432 \u0440\u0435\u0435\u0441\u0442\u0440\u0435" };
  };
  const brokerModels = [...brokerByKey.values()].map((m) => {
    const cls = classifyBrokerRow(m);
    return { ...m, ...cls, subscription: cls.plan, resource: cls.plan };
  }).sort((a, b) => (a.groupOrder - b.groupOrder) || (a.subOrder - b.subOrder) || String(a.address || "").localeCompare(String(b.address || "")));
  return {
    source: "project/config/models.json",
    goCostSource: ".zcode/.state/go-cost-models.json",
    updated: (doc && doc.registry && doc.registry.updated) || "",
    totalRows: models.length,
    uniqueAddresses: uniqueAddresses.length,
    available: models.filter((m) => m.status === "available").length,
    absent: models.filter((m) => m.status === "absent").length,
    goCost: {
      fetchedAt: (go && go.fetchedAt) || null,
      entries: goEntries.length,
      freeEntries: goEntries.filter((k) => { const v = goModels[k] || {}; return Number(v.input || 0) === 0 && Number(v.output || 0) === 0; }).length
    },
    envKeys: envNames.map((name) => ({ name, set: !!envByName.get(name) })),
    providers,
    engines,
    harnessPresets,
    modelCatalog,
    brokerModels,
    modelDetails: { byAddress, byBare },
    nodeDefaults: parseNodeDefaults(workspaceDir)
  };
}

/** Flat `key: value` frontmatter of a markdown text (first --- block); values unquoted, display only. */
export function mdFrontmatter(text) {
  const fm = {};
  const lines = String(text || "").split(/\r?\n/);
  if (!lines.length || lines[0].trim() !== "---") return { fm, body: String(text || "") };
  let end = -1;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === "---") { end = i; break; }
    const m = lines[i].match(/^([^\s:#][^:]*):\s?(.*)$/);
    if (m) fm[m[1].trim()] = m[2].trim().replace(/^"(.*)"$/, "$1").replace(/^'(.*)'$/, "$1");
  }
  return { fm, body: end >= 0 ? lines.slice(end + 1).join("\n") : String(text || "") };
}

/** Comma list of a frontmatter value (same split as the dashboard's splitSkills/splitTools family). */
export function fmList(raw) {
  return String(raw || "").split(/,\s*(?![^()]*\))/).map((s) => s.trim().replace(/^"|"$/g, "")).filter(Boolean);
}

/** The body of a `## <heading>` section, up to the next `## ` heading; capped, display only. */
export function mdSection(body, heading, cap) {
  const lines = String(body || "").split(/\r?\n/);
  const start = lines.findIndex((l) => new RegExp("^##\\s+" + escapeRe(heading) + "\\s*$").test(l.trim()));
  if (start < 0) return null;
  const out = [];
  for (let i = start + 1; i < lines.length; i++) {
    if (/^##\s+/.test(lines[i])) break;
    out.push(lines[i]);
  }
  const text = out.join("\n").trim();
  return text ? text.slice(0, cap) : null;
}

/**
 * Role-row enrichment from the role file itself: the adapters read skills under one key only
 * (nodes `uses:`, Run roles `.forma/skills`), but the engines declare `skills:` or `uses:` —
 * so an empty skills list is refilled from any of the three keys. Also the resume slice for the
 * Roles subtab modal: description, tools, and the When to take / Takes / Boundary sections.
 */
export function enrichRoleRow(workspaceDir, row, cache) {
  if (!row || !row.file) return row;
  let parsed = cache.get(row.file);
  if (!parsed) {
    try {
      const text = fs.readFileSync(path.join(workspaceDir, ...row.file.split("/")), "utf8");
      const { fm, body } = mdFrontmatter(text);
      parsed = {
        fm,
        description: fm.description || null,
        tools: fm.tools ? fmList(fm.tools) : [],
        whenToTake: mdSection(body, "When to take", 1800),
        takes: mdSection(body, "Takes / does not take", 2200),
        boundary: mdSection(body, "Boundary", 2600)
      };
    } catch {
      parsed = { fm: {}, description: null, tools: [], whenToTake: null, takes: null, boundary: null };
    }
    cache.set(row.file, parsed);
  }
  if (!Array.isArray(row.skills) || !row.skills.length) {
    const raw = parsed.fm.skills ?? parsed.fm.uses ?? parsed.fm[".forma/skills"];
    if (raw !== undefined) row.skills = raw.trim() && raw.trim().toLowerCase() !== "none" ? fmList(raw) : [];
  }
  if (!row.description && parsed.description) row.description = parsed.description.slice(0, 600);
  if (parsed.tools.length && !row.tools) row.tools = parsed.tools;
  if (parsed.whenToTake && !row.whenToTake) row.whenToTake = parsed.whenToTake;
  if (parsed.takes && !row.takes) row.takes = parsed.takes;
  if (parsed.boundary && !row.boundary) row.boundary = parsed.boundary;
  return row;
}

/** Strip backticks/bold from a markdown table cell (display only). */
export const mdCell = (s) => String(s || "").replace(/\*\*/g, "").replace(/`/g, "").trim();

/** Parse markdown into `{ intro, sections: [{ title, body }] }` split on `## ` headings. */
export function splitMdSections(body) {
  const lines = String(body || "").split(/\r?\n/);
  const intro = [];
  const sections = [];
  let cur = null;
  for (const line of lines) {
    const clean = line.replace(/<!--[\s\S]*?-->/g, "");
    const h = clean.match(/^##\s+(.+)$/);
    if (h) {
      cur = { title: h[1].trim(), lines: [] };
      sections.push(cur);
      continue;
    }
    if (cur) cur.lines.push(line);
    else intro.push(line);
  }
  return {
    intro: intro.join("\n").replace(/<!--[\s\S]*?-->/g, "").trim(),
    sections: sections.map((s) => ({ title: s.title, body: s.lines.join("\n").replace(/<!--[\s\S]*?-->/g, "").trim() })).filter((s) => s.body)
  };
}

export const NODE_LAW_SPECS = [
  { kind: "node", name: "Intent", files: [".claude/agents/intent.md", ".agents/plugins/forma/agents/intent.md"] },
  { kind: "node", name: "Spec", files: [".claude/agents/spec.md", ".agents/plugins/forma/agents/spec.md"] },
  { kind: "node", name: "Kit", files: [".claude/agents/kit.md", ".agents/plugins/forma/agents/kit.md"] },
  { kind: "node", name: "Run", files: [".claude/agents/run.md", ".agents/plugins/forma/agents/run.md"] },
  { kind: "node", name: "Core", files: [".claude/agents/core.md", ".agents/plugins/forma/agents/core.md"] },
  { kind: "helper", name: "Plumb", files: [".claude/agents/plumb.md", ".agents/plugins/forma/agents/plumb.md"] },
  { kind: "helper", name: "Extractor", files: [".claude/agents/extractor.md", ".agents/plugins/forma/agents/extractor.md"] },
  { kind: "helper", name: "Describer", files: [".claude/agents/asset-describer-haiku.md", ".agents/plugins/forma/agents/asset-describer-gemini.md", ".claude/agents/asset-describer.md", ".agents/plugins/forma/agents/asset-describer.md"] },
  { kind: "helper", name: "Broker", files: [".claude/agents/broker.md", ".agents/plugins/forma/agents/broker.md"] },
  { kind: "helper", name: "Archivist", files: [".claude/agents/archivist.md", ".agents/plugins/forma/agents/archivist.md"] },
  { kind: "helper", name: "Verifier", files: [".claude/agents/verifier.md", ".agents/plugins/forma/agents/verifier.md", ".zcode/agents/verifier.md", ".dsh/agents/verifier.md"] }
];

/** Constructive scripts/hooks vs disciplinary rules per node and helper (truth map of what enforces what). */
export const NODE_ENFORCEMENT = {
  Intent: {
    constructive: [
      ".claude/hooks/stop-names.cjs (\u0417\u0430\u043f\u0440\u0435\u0442 20: \u0438\u043c\u0435\u043d\u0430 \u0440\u044f\u0434\u043e\u043c \u0441 \u043a\u043e\u0434\u0430\u043c\u0438 \u0432 Claude; \u0432 Gemini Stop-\u0445\u0443\u043a\u0430 \u043d\u0435\u0442)",
      ".claude/hooks/names-context.cjs, .agents/hooks/names-context.cjs (\u043f\u043e\u0434\u0441\u0432\u0435\u0442\u043a\u0430 \u043a\u043e\u0434\u043e\u0432 \u0432\u043e \u0432\u0445\u043e\u0434\u044f\u0449\u0435\u043c \u043f\u0440\u043e\u043c\u043f\u0442\u0435)",
      ".claude/hooks/unlock-delete.sh, .agents/hooks/unlock-delete.cjs («\u041e\u0442\u043a\u043b\u044e\u0447\u0438 \u0441\u0435\u043d\u0441\u043e\u0440\u0438\u043a\u0443» — \u0440\u0430\u0437\u043e\u0432\u044b\u0439 \u0434\u043e\u043f\u0443\u0441\u043a)",
      ".claude/hooks/check-thresholds-gate.sh (\u0441\u0442\u043e\u043f \u0441\u0442\u0430\u0440\u0442\u0430 \u0431\u0435\u0437 \u043f\u043e\u0440\u043e\u0433\u043e\u0432 §3 \u0438 9 \u0446\u0435\u043b\u0435\u0439)",
      ".forma/board/new-card.cjs, .forma/board/card-move.cjs (\u0437\u0430\u043f\u0440\u0435\u0442 \u0440\u0443\u0447\u043d\u043e\u0433\u043e \u0441\u043e\u0437\u0434\u0430\u043d\u0438\u044f/\u043f\u0435\u0440\u0435\u043d\u043e\u0441\u0430 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a)",
      ".forma/board/checks/guard-brief-freeze.cjs (\u0437\u0430\u043c\u043e\u0440\u043e\u0437\u043a\u0430 project/brief)",
      ".forma/board/checks/human-row-trace.cjs, check-register.cjs, law-thresholds-declared.cjs, law-push-verify-rule.cjs"
    ],
    disciplinary: [
      "\u0412\u044b\u0431\u043e\u0440 \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u0430 \u0434\u043e \u043f\u0435\u0440\u0432\u043e\u0433\u043e \u0432\u044b\u0437\u043e\u0432\u0430 \u0443\u0437\u043b\u0430 (on-demand/route-choice.md)",
      "\u0417\u0430\u043f\u0440\u0435\u0442 \u0437\u0430\u043a\u0440\u044b\u0432\u0430\u0442\u044c \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438 \u0437\u0430 Core (\u043d\u0435 \u0432\u044b\u0437\u044b\u0432\u0430\u0442\u044c --to core-close \u043e\u0442 \u043b\u0438\u0446\u0430 Intent)",
      "\u0417\u0430\u043f\u0440\u0435\u0442 \u043b\u0438\u0448\u043d\u0435\u0433\u043e \u0442\u0435\u0445\u043c\u0443\u0441\u043e\u0440\u0430 \u0438 \u0441\u043a\u0440\u0438\u043f\u0442\u043e\u0432 \u0432 \u043e\u0442\u0432\u0435\u0442\u0435 \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u0443 (\u0432 Gemini \u043d\u0435\u0442 Stop-\u0445\u0443\u043a\u0430)",
      "human-register \u0438 2-\u0443\u0440\u043e\u0432\u043d\u0435\u0432\u044b\u0439 split \u043f\u0430\u043c\u044f\u0442\u0438 \u043c\u0435\u0436\u0434\u0443 \u0437\u0430\u0434\u0430\u0447\u0430\u043c\u0438 \u043f\u0440\u0438\u0451\u043c\u043a\u0438"
    ]
  },
  Spec: {
    constructive: [
      ".forma/plumb/plumb-run.cjs + .claude/scripts/plumb-scrub.cjs (\u0417\u0430\u043f\u0440\u0435\u0442 17, \u0441\u0430\u043d\u0438\u0442\u0430\u0440\u043d\u0430\u044f \u043e\u0447\u0438\u0441\u0442\u043a\u0430 \u0438 \u0432\u044b\u0437\u043e\u0432 Plumb)",
      ".forma/board/checks/plumb-name-gate.cjs (\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u0430\u044f \u0441\u0442\u0440\u043e\u043a\u0430 Plumb \u0432 \u0438\u0441\u0442\u043e\u0440\u0438\u0438)",
      ".forma/board/checks/kit-role-delta.cjs (\u0437\u0430\u043f\u0440\u0435\u0442 Spec \u043f\u0438\u0441\u0430\u0442\u044c ## Kit \u043d\u0438\u0436\u0435 \u043f\u043e\u0440\u043e\u0433\u0430 Plumb)",
      ".forma/board/new-card.cjs + .forma/board/checks/epics.cjs (5 \u043f\u043e\u043b\u0435\u0439, \u044d\u043f\u0438\u043a, \u043c\u0435\u0442\u043a\u0430 \u0446\u0435\u043b\u0438 \u0438 \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u0430)",
      ".forma/rules/guard-cycle-volume.cjs (\u043b\u0438\u043c\u0438\u0442 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a \u0432 \u0446\u0438\u043a\u043b\u0435 \u043f\u043e \u043a\u0430\u0436\u0434\u043e\u043c\u0443 \u044d\u043f\u0438\u043a\u0443)"
    ],
    disciplinary: [
      "\u0422\u0440\u0438 \u043f\u0440\u0430\u0432\u0438\u043b\u0430 \u043d\u0430\u0440\u0435\u0437\u043a\u0438: 1 \u043a\u0432\u0430\u043b\u0438\u0444\u0438\u043a\u0430\u0446\u0438\u044f / \u0432\u0445\u043e\u0434\u043d\u043e\u0435 \u043f\u043e\u043a\u0440\u044b\u0442\u0438\u0435 / \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 \u0441\u0431\u043e\u0440\u043a\u0438",
      "\u041e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u044b\u0435 4 \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0438 \u0434\u043e \u043d\u0430\u0440\u0435\u0437\u043a\u0438: project/experience, ROADMAP.md, grep \u0434\u043e\u0441\u043a\u0438 + graph-query.cjs, VARS/",
      "\u041e\u0434\u043d\u043e\u0440\u043e\u0434\u043d\u043e\u0441\u0442\u044c \u0446\u0438\u043a\u043b\u0430 \u0438 \u044d\u0441\u043a\u0430\u043b\u0430\u0446\u0438\u044f \u043d\u0435\u044f\u0441\u043d\u043e\u0433\u043e \u043e\u0431\u0440\u0430\u0437\u0430 \u043e\u0431\u0440\u0430\u0442\u043d\u043e \u0432 Intent",
      "\u041a\u0440\u0438\u0442\u0435\u0440\u0438\u0439 \u043d\u043e\u0432\u043e\u0439 \u0432\u0435\u0442\u043a\u0438 (\u043d\u0435\u043f\u0440\u043e\u0445\u043e\u0434\u0438\u043c\u043e\u0441\u0442\u044c \u043f\u0440\u0438 \u043c\u043e\u043b\u0447\u0430\u043b\u0438\u0432\u043e\u043c \u0444\u043e\u043b\u0431\u044d\u043a\u0435)"
    ]
  },
  Kit: {
    constructive: [
      ".forma/rules/guard-route-transition.cjs (\u043d\u0435\u0442 \u043f\u0440\u044f\u043c\u043e\u0433\u043e \u0432\u043e\u0437\u0432\u0440\u0430\u0442\u0430 \u0432 Run \u043c\u0438\u043d\u0443\u044f Kit)",
      ".forma/rules/guard-run-role.cjs (\u0431\u043b\u043e\u043a\u0438\u0440\u0443\u0435\u0442 --to run \u0438 dispatch-node --node Run \u0431\u0435\u0437 \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443\u044e\u0449\u0435\u0439 \u0440\u043e\u043b\u0438 \u0438\u0437 run/*.md)",
      ".forma/board/checks/kit-completeness-gate.cjs (6 \u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u044b\u0445 \u0435\u0434\u0438\u043d\u0438\u0446 ## Kit)",
      ".forma/board/checks/kit-diff-gate.cjs (\u0417\u0430\u043f\u0440\u0435\u0442 10: \u0432\u043e\u0437\u0432\u0440\u0430\u0442 \u043c\u0435\u043d\u044f\u0435\u0442 \u0445\u043e\u0442\u044f \u0431\u044b 1 \u0438\u0437 6 \u0435\u0434\u0438\u043d\u0438\u0446)",
      ".forma/board/checks/kit-role-delta.cjs (\u043d\u0438\u0436\u0435 \u043f\u043e\u0440\u043e\u0433\u0430 Kit \u043e\u0431\u044f\u0437\u0430\u043d \u0441\u043e\u0437\u0434\u0430\u0442\u044c/\u0440\u0430\u0441\u0448\u0438\u0440\u0438\u0442\u044c \u0440\u043e\u043b\u044c \u0432 \u043a\u0430\u0442\u0430\u043b\u043e\u0433\u0435)",
      ".forma/extensions/extensions.cjs (\u0441\u043b\u043e\u0439 template|custom)",
      ".claude/hooks/guard-kit-scope.cjs (\u043d\u0430\u043f\u0438\u0441\u0430\u043d \u0434\u043b\u044f \u0417\u0430\u043f\u0440\u0435\u0442\u0430 12, \u043d\u043e \u0432 Claude settings.json \u0435\u0449\u0451 state=ready, \u0432 Gemini/ZCode absent)"
    ],
    disciplinary: [
      "\u041e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u044b\u0439 \u0432\u044b\u0437\u043e\u0432 Broker \u043f\u0440\u0438 \u0432\u044b\u0431\u043e\u0440\u0435 \u043c\u043e\u0434\u0435\u043b\u0438/\u043f\u0440\u043e\u0432\u0430\u0439\u0434\u0435\u0440\u0430/\u043a\u043b\u044e\u0447\u0430 (broker.md, \u0442\u0440\u0438\u0433\u0433\u0435\u0440 #2)",
      "4 \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0438 \u0434\u043e \u043e\u0441\u043d\u0430\u0449\u0435\u043d\u0438\u044f + \u043f\u0440\u043e\u0431\u043d\u044b\u0439 \u043f\u0440\u043e\u0433\u043e\u043d (trial run) \u043f\u0435\u0440\u0435\u0434 \u0432\u044b\u0434\u0430\u0447\u0435\u0439 Run",
      "\u0417\u0430\u043f\u0440\u0435\u0442 \u0447\u0438\u043d\u0438\u0442\u044c \u0447\u0443\u0436\u0438\u0435 \u0434\u0435\u0444\u0435\u043a\u0442\u044b \u0432 \u0445\u043e\u0434\u0435 \u0441\u0431\u043e\u0440\u043a\u0438 (\u0432 Gemini/ZCode/DSH \u0438 \u043d\u0435\u043f\u043e\u0434\u043a\u043b\u044e\u0447\u0451\u043d\u043d\u043e\u043c Claude)"
    ]
  },
  Run: {
    constructive: [
      ".claude/hooks/guard-run-boundaries.cjs (Claude: \u0431\u043b\u043e\u043a \u043f\u0440\u0430\u0432\u043e\u043a AGENTS.md, GOAL.md, \u0441\u0430\u043c\u043e\u043f\u0440\u0438\u0451\u043c\u043a\u0438; DSH: .dsh/plugins/forma-dashboard/lib/engine/lib/run-bounds.mjs)",
      ".agents/hooks/guard-subagent-card.cjs (Gemini: \u043f\u0440\u043e\u0432\u0435\u0440\u044f\u0435\u0442 \u043f\u0440\u0438\u0432\u044f\u0437\u043a\u0443 \u043a \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0435 \u043f\u0440\u0438 invoke_subagent, \u043d\u043e \u041d\u0415 \u043a\u043e\u043d\u0442\u0440\u043e\u043b\u0438\u0440\u0443\u0435\u0442 write_file/edit_file)",
      ".forma/rules/guard-run-role.cjs + .forma/rules/guard-route-transition.cjs (\u0432\u044b\u0440\u0435\u0437\u0430\u0435\u0442 ## History \u043f\u043e \u0417\u0430\u043f\u0440\u0435\u0442\u0443 7)",
      ".forma/board/run-in-card.cjs + .forma/board/checks/run-model-override.cjs + .forma/board/checks/card-materials.cjs",
      ".claude/scripts/external-model-bridge.cjs + ledger-recorder.cjs + post-invocation.cjs"
    ],
    disciplinary: [
      "Form check \u0438\u0437 5 \u043f\u0443\u043d\u043a\u0442\u043e\u0432 \u0434\u043e \u043d\u0430\u0447\u0430\u043b\u0430 \u0440\u0430\u0431\u043e\u0442\u044b (\u043f\u0443\u0441\u0442\u0430\u044f \u0444\u043e\u0440\u043c\u0430 -> \u0432\u043e\u0437\u0432\u0440\u0430\u0442 \u0432 Kit)",
      "\u0417\u0430\u043f\u0440\u0435\u0442 \u0434\u043e\u043c\u044b\u0441\u043b\u0430/\u043f\u043e\u0434\u043c\u0435\u043d\u044b (substitution) \u043f\u0440\u0438 \u043d\u0435\u0445\u0432\u0430\u0442\u043a\u0435 \u0434\u0430\u043d\u043d\u044b\u0445 \u0438\u043b\u0438 \u0438\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442\u0430",
      "\u0425\u0438\u0440\u0443\u0440\u0433\u0438\u0447\u0435\u0441\u043a\u0438\u0435 \u0442\u0435\u0441\u0442\u044b \u043d\u0430 \u0438\u0442\u0435\u0440\u0430\u0446\u0438\u044f\u0445, \u0437\u0430\u043f\u0438\u0441\u044c \u043d\u0430\u0445\u043e\u0434\u043e\u043a \u0432 project/experience/, \u043e\u0442\u0447\u0451\u0442 \u043f\u043e \u0444\u0430\u043a\u0442\u0443 \u0432 ## Result",
      "\u0417\u0430\u043f\u0440\u0435\u0442 \u043f\u0440\u0430\u0432\u043e\u043a AGENTS.md / GOAL.md / done \u0432 Gemini \u0438 ZCode (\u043d\u0435\u0442 \u0444\u0430\u0439\u043b\u043e\u0432\u044b\u0445 PreToolUse \u0445\u0443\u043a\u043e\u0432)"
    ]
  },
  Core: {
    constructive: [
      ".forma/rules/guard-core-cycle.cjs + .agents/hooks/guard-core-cycle.cjs (\u0437\u0430\u043a\u0440\u044b\u0442\u0438\u0435 \u0446\u0438\u043a\u043b\u0430 \u0446\u0435\u043b\u0438\u043a\u043e\u043c, \u0430 \u043d\u0435 \u043f\u043e \u043e\u0434\u043d\u043e\u0439 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0435)",
      ".forma/rules/core-repeat-diagnosis.cjs (\u0417\u0430\u043f\u0440\u0435\u0442 14: \u043f\u043e\u0432\u0442\u043e\u0440\u043d\u044b\u0439 \u043e\u0434\u0438\u043d\u0430\u043a\u043e\u0432\u044b\u0439 \u0434\u0438\u0430\u0433\u043d\u043e\u0437 = \u0441\u0442\u043e\u043f \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u0443)",
      ".forma/board/checks/core-closing.cjs (\u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0430 \u0441\u0442\u0440\u043e\u043a\u0438 'closed —' \u0438 assignee: null)",
      ".forma/board/checks/budget-stop.cjs (\u0417\u0430\u043f\u0440\u0435\u0442 4: \u043e\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0430 \u043f\u0440\u0438 \u0438\u0441\u0447\u0435\u0440\u043f\u0430\u043d\u0438\u0438 \u0431\u044e\u0434\u0436\u0435\u0442\u0430 \u043f\u043e\u043f\u044b\u0442\u043e\u043a)",
      ".forma/dashboard/core-trend.cjs + .forma/dashboard/tally.cjs (\u043f\u043e\u0434\u0441\u0447\u0451\u0442 8 \u043c\u0435\u0442\u0440\u0438\u043a \u0438 \u0444\u0430\u043a\u0442\u043e\u0432 \u0440\u0430\u0441\u0445\u043e\u0434\u0430)"
    ],
    disciplinary: [
      "\u041d\u0435 \u043f\u0440\u0435\u0434\u043b\u0430\u0433\u0430\u0442\u044c \u0441\u0432\u043e\u0439 \u043a\u043e\u043d\u0442\u0435\u043d\u0442/\u0440\u0435\u0448\u0435\u043d\u0438\u044f \u043f\u043e \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443 \u0437\u0430\u0434\u0430\u0447\u0438, \u043d\u0435 \u0441\u0443\u0434\u0438\u0442\u044c \u043c\u0430\u043a\u0435\u0442\u044b/\u043f\u0440\u043e\u0442\u043e\u0442\u0438\u043f",
      "\u0414\u0443\u0431\u043b\u0438\u0440\u043e\u0432\u0430\u0442\u044c \u0440\u0435\u043a\u043e\u043c\u0435\u043d\u0434\u0430\u0446\u0438\u044e \u043f\u043e \u043e\u0441\u043d\u0430\u0441\u0442\u043a\u0435 \u0443\u0437\u043b\u0430 \u0432 GOAL.md \u0438 PROJECT.md ('Node tooling')",
      "\u0418\u0433\u043d\u043e\u0440\u0438\u0440\u043e\u0432\u0430\u0442\u044c \u0441\u043f\u044f\u0449\u0438\u0435 \u0434\u0432\u0438\u0436\u043a\u0438 (dormant \u0432 .forma/engines.json) \u0432 \u0432\u0435\u0440\u0434\u0438\u043a\u0442\u0430\u0445 \u0438 \u043f\u0440\u0435\u0434\u043b\u043e\u0436\u0435\u043d\u0438\u044f\u0445"
    ]
  },
  Plumb: {
    constructive: [
      "omitClaudeMd: true (\u0438\u0437\u043e\u043b\u044f\u0446\u0438\u044f: \u043e\u0431\u0449\u0438\u0435 \u0437\u0430\u043a\u043e\u043d\u044b \u0438 \u0438\u0441\u0442\u043e\u0440\u0438\u044f \u043d\u0435 \u0437\u0430\u0433\u0440\u0443\u0436\u0430\u044e\u0442\u0441\u044f)",
      ".claude/scripts/plumb-scrub.cjs (\u0417\u0430\u043f\u0440\u0435\u0442 17: fail-closed \u0441\u0430\u043d\u0438\u0442\u0430\u0440\u043d\u0430\u044f \u043e\u0447\u0438\u0441\u0442\u043a\u0430 \u0434\u043e \u0432\u043d\u0435\u0448\u043d\u0435\u0433\u043e \u0432\u044b\u0437\u043e\u0432\u0430)",
      ".forma/plumb/plumb-run.cjs (\u0441\u0442\u0440\u043e\u0433\u0438\u0439 JSON-\u0440\u0430\u0437\u0431\u043e\u0440, \u043f\u043e\u0440\u043e\u0433\u0438 PROJECT.md, \u0430\u0432\u0442\u043e-\u0444\u043e\u043b\u0431\u044d\u043a TypeSafe -> SubQ)",
      ".forma/board/checks/plumb-name-gate.cjs (\u0444\u0438\u043a\u0441\u0430\u0446\u0438\u044f \u0441\u0442\u0440\u043e\u043a\u0438 Plumb \u0432 ## History)"
    ],
    disciplinary: [
      "\u041d\u0435 \u0438\u0437\u043e\u0431\u0440\u0435\u0442\u0430\u0442\u044c \u0440\u043e\u043b\u044c \u0432\u043d\u0435 \u043a\u0430\u0442\u0430\u043b\u043e\u0433\u0430 \u0438 \u043e\u0446\u0435\u043d\u0438\u0432\u0430\u0442\u044c \u0441\u0442\u0440\u043e\u0433\u043e \u043f\u043e 'takes / does not take'",
      "\u0412 \u0440\u0435\u0436\u0438\u043c\u0435 \u0441\u043f\u0438\u0441\u043a\u0430 \u0432\u044b\u0431\u0438\u0440\u0430\u0442\u044c \u0441\u0442\u0440\u043e\u0433\u043e \u0438\u0437 \u043f\u0435\u0440\u0435\u0434\u0430\u043d\u043d\u043e\u0433\u043e \u0441\u043f\u0438\u0441\u043a\u0430 \u043c\u043e\u0434\u0435\u043b\u0435\u0439"
    ]
  },
  Broker: {
    constructive: [
      "omitClaudeMd: true (\u0438\u0437\u043e\u043b\u044f\u0446\u0438\u044f \u043e\u0442 \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u0430, \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a \u0438 \u0432\u0435\u0440\u0434\u0438\u043a\u0442\u043e\u0432)",
      ".forma/board/checks/credentials-zone.cjs (\u0417\u0430\u043f\u0440\u0435\u0442 15: \u043a\u043b\u044e\u0447\u0438 \u0442\u043e\u043b\u044c\u043a\u043e \u043f\u043e \u0438\u043c\u0435\u043d\u0438 \u043f\u0435\u0440\u0435\u043c\u0435\u043d\u043d\u043e\u0439, \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0430 \u0434\u043e \u043e\u0442\u0447\u0451\u0442\u0430)",
      ".forma/plumb/plumb-run.cjs + .claude/scripts/external-model-bridge.cjs (\u0437\u0430\u043f\u0438\u0441\u044c broker_alert \u043f\u0440\u0438 \u0441\u0431\u043e\u0435/\u0444\u043e\u043b\u0431\u044d\u043a\u0435 \u0432\u043d\u0435\u0448\u043d\u0435\u0433\u043e \u043c\u043e\u0441\u0442\u0430)"
    ],
    disciplinary: [
      "\u0422\u0440\u0438\u0433\u0433\u0435\u0440 #1: \u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u044b\u0439 \u0440\u0430\u0437\u0431\u043e\u0440 \u043a\u0430\u0436\u0434\u043e\u0433\u043e \u0441\u0431\u043e\u044f/\u0442\u0430\u0439\u043c\u0430\u0443\u0442\u0430/\u0444\u043e\u043b\u0431\u044d\u043a\u0430 \u0432\u043d\u0435\u0448\u043d\u0435\u0433\u043e \u043c\u043e\u0441\u0442\u0430",
      "\u0422\u0440\u0438\u0433\u0433\u0435\u0440 #2: \u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u0430\u044f \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0430 \u043a\u0430\u043d\u0434\u0438\u0434\u0430\u0442\u0430 \u043c\u043e\u0434\u0435\u043b\u0438/\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0438/\u043b\u0438\u043c\u0438\u0442\u0430 \u043f\u0435\u0440\u0435\u0434 \u0437\u0430\u043f\u0438\u0441\u044c\u044e \u0432 ## Kit (\u0432 Kit/Spec \u043d\u0435\u0442 \u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0433\u043e \u0445\u0443\u043a\u0430)",
      "\u0422\u0440\u0438\u0433\u0433\u0435\u0440 #3: \u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u0430\u044f \u0441\u0432\u0435\u0440\u043a\u0430 \u0440\u0430\u0441\u0445\u043e\u0434\u0430, caps \u0438 unknown \u0432 \u043a\u043e\u043d\u0446\u0435 \u0446\u0438\u043a\u043b\u0430 (\u043d\u0435\u0442 \u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0433\u043e \u0445\u0443\u043a\u0430)",
      "\u0421\u0442\u0440\u043e\u0433\u0438\u0439 JSON-\u0444\u043e\u0440\u043c\u0430\u0442 \u0431\u0435\u0437 \u0434\u043e\u043c\u044b\u0441\u043b\u0430 \u0446\u0435\u043d \u0438 \u043d\u0435\u0432\u044b\u0434\u0443\u043c\u043a\u0430 unknown \u0432\u043c\u0435\u0441\u0442\u043e 0"
    ]
  },
  Extractor: {
    constructive: [
      "omitClaudeMd: true + \u0443\u0437\u043a\u0438\u0439 \u0441\u043f\u0438\u0441\u043e\u043a \u0438\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442\u043e\u0432 (Read, Glob, Grep, Write)"
    ],
    disciplinary: [
      "\u041f\u043e\u043b\u043d\u043e\u0441\u0442\u044c\u044e \u043d\u0430 \u0434\u0438\u0441\u0446\u0438\u043f\u043b\u0438\u043d\u0435 \u0438 \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0435 \u0432\u044b\u0437\u044b\u0432\u0430\u044e\u0449\u0435\u0433\u043e \u0443\u0437\u043b\u0430: \u043e\u0442\u0434\u0435\u043b\u044c\u043d\u043e\u0433\u043e \u0433\u0435\u0439\u0442\u0430 \u0432\u0430\u043b\u0438\u0434\u0430\u0446\u0438\u0438 \u0441\u0445\u0435\u043c\u044b \u0432\u044b\u0432\u043e\u0434\u0430 \u0438 \u0437\u0430\u043f\u0438\u0441\u0438 \u0444\u0430\u0439\u043b\u0430 \u043d\u0435\u0442"
    ]
  },
  Describer: {
    constructive: [
      "omitClaudeMd: true + \u0438\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442 \u0442\u043e\u043b\u044c\u043a\u043e Read (\u043d\u0435\u0442 \u0437\u0430\u043f\u0438\u0441\u0438 \u0438 \u043a\u043e\u043c\u0430\u043d\u0434)",
      "\u0417\u0430\u043a\u0440\u044b\u0442\u044b\u0435 \u0441\u043f\u0438\u0441\u043a\u0438 type \u0438 tags \u043d\u0430 \u0441\u0442\u043e\u0440\u043e\u043d\u0435 \u0432\u044b\u0437\u044b\u0432\u0430\u044e\u0449\u0435\u0433\u043e \u0441\u043a\u0440\u0438\u043f\u0442\u0430 (\u043d\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043d\u044b\u0435 \u0442\u0435\u0433\u0438 \u043e\u0442\u0431\u0440\u0430\u0441\u044b\u0432\u0430\u044e\u0442\u0441\u044f)"
    ],
    disciplinary: [
      "\u041e\u043f\u0438\u0441\u044b\u0432\u0430\u0442\u044c \u0441\u0442\u0440\u043e\u0433\u043e \u0432\u0438\u0434\u0438\u043c\u043e\u0435, \u043f\u0438\u0441\u0430\u0442\u044c 'unreadable' \u043f\u0440\u0438 \u0441\u0431\u043e\u0435 \u0447\u0442\u0435\u043d\u0438\u044f, \u043d\u0435 \u043d\u0430\u0437\u044b\u0432\u0430\u0442\u044c \u0431\u0440\u0435\u043d\u0434\u044b/\u043b\u044e\u0434\u0435\u0439 \u0431\u0435\u0437 \u0442\u0435\u043a\u0441\u0442\u0430 \u043d\u0430 \u043a\u0430\u0434\u0440\u0435"
    ]
  },
  Archivist: {
    constructive: [
      "omitClaudeMd: true + \u0438\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442\u044b (Read, Glob, Grep, Write)",
      ".forma/board/checks/docs-privacy.cjs + root-clean.cjs + card-materials.cjs (\u043a\u0430\u043a \u043f\u043e\u0441\u0442-\u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0430 \u0434\u043e\u0441\u043a\u0438, \u043d\u043e \u043d\u0435 PreToolUse \u0445\u0443\u043a)"
    ],
    disciplinary: [
      "\u0421\u0430\u043c\u043e\u0441\u0442\u043e\u044f\u0442\u0435\u043b\u044c\u043d\u043e \u043f\u0440\u043e\u0433\u043e\u043d\u044f\u0442\u044c docs-privacy.cjs \u043f\u043e\u0441\u043b\u0435 \u043f\u0440\u0430\u0432\u043e\u043a \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u0438 (\u0417\u0430\u043f\u0440\u0435\u0442 15/17)",
      "\u041a\u043b\u0430\u0441\u0442\u044c \u043f\u0440\u043e\u043c\u0435\u0436\u0443\u0442\u043e\u0447\u043d\u044b\u0435 \u0444\u0430\u0439\u043b\u044b \u0442\u043e\u043b\u044c\u043a\u043e \u0432 project/cards/card-NNN/work/"
    ]
  },
  Verifier: {
    constructive: [
      "omitClaudeMd: true + read-only on tracked workspace (Read, Grep, Glob, Bash)",
      "dispatch-node.cjs Verifier JSON contract (suite, exit_code, passed, failed, duration_ms, failing_addresses) + helper-log.cjs -> .forma/living/verifier-runs.jsonl"
    ],
    disciplinary: [
      "No silent green when passed === 0 && failed === 0; isolate temp outputs to $FORMA_TEST_TMP / os.tmpdir()"
    ]
  }
};

/** Read all on-demand/*.md controlling docs with full text and owner grouping. */
export function loadOnDemandCatalog(workspaceDir) {
  const dirs = [".claude/agents/on-demand", ".agents/plugins/forma/agents/on-demand"];
  const byName = new Map();
  for (const d of dirs) {
    const absDir = path.join(workspaceDir, ...d.split("/"));
    let files = [];
    try { files = fs.readdirSync(absDir).filter((f) => f.endsWith(".md")).sort(); } catch { continue; }
    for (const fn of files) {
      if (byName.has(fn)) continue;
      const rel = `${d}/${fn}`;
      try {
        const text = fs.readFileSync(path.join(absDir, fn), "utf8");
        const m = text.match(/^#\s+(.+)$/m);
        let owner = "Shared";
        if (fn.startsWith("intent-")) owner = "Intent";
        else if (fn.startsWith("spec-")) owner = "Spec";
        else if (fn.startsWith("kit-")) owner = "Kit";
        else if (fn.startsWith("run-")) owner = "Run";
        else if (fn.startsWith("core-")) owner = "Core";
        byName.set(fn, {
          name: fn,
          file: rel,
          owner,
          title: m ? m[1].replace(/`/g, "").trim() : fn.replace(/\.md$/, ""),
          body: text.replace(/<!--[\s\S]*?-->/g, "").trim()
        });
      } catch {}
    }
  }
  return [...byName.values()];
}

/** Read governing rule files for the 5 nodes and 5 helpers plus their referenced on-demand docs and enforcement map. */
export function loadNodeLaws(workspaceDir, onDemandCatalog) {
  const odMap = new Map((onDemandCatalog || []).map((d) => [d.name, d]));
  const out = [];
  for (const spec of NODE_LAW_SPECS) {
    const existing = spec.files.filter((rel) => fs.existsSync(path.join(workspaceDir, ...rel.split("/"))));
    if (!existing.length) continue;
    const primary = existing[0];
    let text = "";
    try { text = fs.readFileSync(path.join(workspaceDir, ...primary.split("/")), "utf8"); } catch { continue; }
    const { fm, body } = mdFrontmatter(text);
    const { intro, sections } = splitMdSections(body);
    const referenced = [...new Set([...body.matchAll(/on-demand\/([a-z0-9-]+\.md)/gi)].map((m) => m[1]))];
    const owned = (onDemandCatalog || []).filter((d) => d.owner === spec.name).map((d) => d.name);
    const onDemandNames = [...new Set([...referenced, ...owned])];
    const onDemand = onDemandNames.map((fn) => {
      const hit = odMap.get(fn);
      if (hit) return { name: fn, file: hit.file, heading: hit.title, body: hit.body };
      return { name: fn, file: "on-demand/" + fn, heading: "", body: "" };
    });
    const enf = NODE_ENFORCEMENT[spec.name] || { constructive: [], disciplinary: [] };
    out.push({
      kind: spec.kind,
      name: spec.name,
      file: primary,
      mirrors: existing.slice(1),
      model: fm.model || "unknown",
      tier: fm.tier || "unknown",
      effort: fm.effort || "unknown",
      omitClaudeMd: fm.omitClaudeMd === "true" || fm.omitClaudeMd === true,
      skills: fmList(fm.skills || fm.uses),
      tools: fmList(fm.tools),
      description: fm.description || "",
      intro,
      sections,
      onDemand,
      constructive: enf.constructive,
      disciplinary: enf.disciplinary
    });
  }
  return out;
}

/** Read constructive enforcement sources: guard-matrix.json, .forma/rules/*.cjs, wired hooks across engines, and 34+ board checks. */
export function loadEnforcementMap(workspaceDir) {
  const out = { guardMatrix: null, hardGuards: [], wiredHooks: [], boardChecks: [] };
  try {
    out.guardMatrix = JSON.parse(fs.readFileSync(path.join(workspaceDir, ".forma", "rules", "guard-matrix.json"), "utf8"));
  } catch {}
  try {
    const rDir = path.join(workspaceDir, ".forma", "rules");
    for (const f of fs.readdirSync(rDir).filter((x) => x.endsWith(".cjs") && !x.endsWith(".test.cjs")).sort()) {
      let summary = "";
      try {
        const t = fs.readFileSync(path.join(rDir, f), "utf8");
        const m = t.match(/\/\*\*([\s\S]*?)\*\//);
        if (m) summary = m[1].replace(/^\s*\*\s?/gm, "").trim().split(/\r?\n\r?\n/)[0].replace(/\s+/g, " ").slice(0, 260);
      } catch {}
      out.hardGuards.push({ file: `.forma/rules/${f}`, summary });
    }
  } catch {}
  // Claude wired hooks
  try {
    const cs = JSON.parse(fs.readFileSync(path.join(workspaceDir, ".claude", "settings.json"), "utf8"));
    const items = [];
    for (const [ev, list] of Object.entries(cs.hooks || {})) {
      for (const entry of (list || [])) {
        for (const h of (entry.hooks || [])) {
          items.push({ event: ev, matcher: entry.matcher || "*", command: h.command || "" });
        }
      }
    }
    out.wiredHooks.push({ engine: "Claude Code (.claude/settings.json)", items });
  } catch {}
  // Gemini / Antigravity wired hooks
  try {
    const ah = JSON.parse(fs.readFileSync(path.join(workspaceDir, ".agents", "hooks.json"), "utf8"));
    const items = [];
    for (const [hookName, cfg] of Object.entries(ah || {})) {
      if (!cfg || !cfg.enabled) continue;
      for (const ev of ["PreToolUse", "PreInvocation", "PostInvocation", "PostToolUse"]) {
        for (const entry of (cfg[ev] || [])) {
          const list = Array.isArray(entry.hooks) ? entry.hooks : (entry.command ? [entry] : []);
          for (const h of list) {
            items.push({ event: ev, matcher: entry.matcher || "*", command: `${hookName}: ${h.command || ""}` });
          }
        }
      }
    }
    out.wiredHooks.push({ engine: "Gemini / Antigravity (.agents/hooks.json)", items });
  } catch {}
  // ZCode wired hooks
  try {
    const zc = JSON.parse(fs.readFileSync(path.join(workspaceDir, ".zcode", "config.json"), "utf8"));
    const items = [];
    for (const [ev, list] of Object.entries((zc.hooks && zc.hooks.events) || {})) {
      for (const entry of (list || [])) {
        for (const h of (entry.hooks || [])) {
          items.push({ event: ev, matcher: entry.matcher || "*", command: [h.command, ...(h.args || [])].join(" ") });
        }
      }
    }
    out.wiredHooks.push({ engine: "ZCode (.zcode/config.json)", items });
  } catch {}
  // Registered board checks (.forma/board/checks/index.cjs)
  try {
    const idxText = fs.readFileSync(path.join(workspaceDir, ".forma", "board", "checks", "index.cjs"), "utf8");
    const files = [...idxText.matchAll(/require\(['"]\.\/([^'"]+)['"]\)/g)].map((m) => m[1]);
    for (const f of files) {
      let summary = "";
      try {
        const t = fs.readFileSync(path.join(workspaceDir, ".forma", "board", "checks", f), "utf8");
        const lines = t.split(/\r?\n/).filter((l) => l.trim().startsWith("//")).slice(0, 3);
        summary = lines.map((l) => l.replace(/^\/\/\s?/, "").trim()).join(" ").slice(0, 260);
      } catch {}
      out.boardChecks.push({ file: `.forma/board/checks/${f}`, id: f.replace(/\.cjs$/, ""), summary });
    }
  } catch {}
  return out;
}

/** Engine §8 and hook-reminder rule files. */
export function loadEngineRules(workspaceDir) {
  const candidates = [
    ".claude/rules/claude-8.md",
    ".agents/rules/gemini-8.md",
    ".claude/rules/card-reminders.md"
  ];
  const out = [];
  for (const rel of candidates) {
    const abs = path.join(workspaceDir, ...rel.split("/"));
    if (!fs.existsSync(abs)) continue;
    try {
      const text = fs.readFileSync(abs, "utf8");
      const m = text.match(/^#\s+(.+)$/m);
      out.push({ file: rel, title: m ? m[1].trim() : path.basename(rel), body: text.trim() });
    } catch {}
  }
  return out;
}

/** AGENTS.md slices for the Laws subtab: pairs, invariants, §1-§7 sections, prohibitions 1-20, node/helper laws, on-demand docs, enforcement map, engine §8 rules. */
export function loadAgentsLaw(workspaceDir) {
  const onDemandDocs = loadOnDemandCatalog(workspaceDir);
  const out = {
    pairs: [], invariants: [], prohibitions: [], intro: "", sections: [],
    nodeLaws: loadNodeLaws(workspaceDir, onDemandDocs),
    onDemandDocs,
    enforcement: loadEnforcementMap(workspaceDir),
    engineRules: loadEngineRules(workspaceDir)
  };
  let text = "";
  try { text = fs.readFileSync(path.join(workspaceDir, "AGENTS.md"), "utf8"); } catch { return out; }
  const nodes = ["Intent", "Spec", "Kit", "Run", "Core"];
  for (const line of text.split(/\r?\n/)) {
    if (!line.startsWith("|")) continue;
    const cells = line.split("|").map((s) => mdCell(s));
    if (cells.length >= 6 && nodes.includes(cells[1] || "")) {
      out.pairs.push({ node: cells[1], judges: cells[2], decides: cells[3], collapses: cells[4] });
    }
  }
  const coreIdx = text.indexOf("Minimal Core");
  if (coreIdx >= 0) {
    const seg = text.slice(coreIdx, coreIdx + 2600);
    for (const m of seg.matchAll(/\((\d)\)\s*([^;.]+)/g)) {
      out.invariants.push({ n: Number(m[1]), text: m[2].replace(/\s+/g, " ").trim().slice(0, 320) });
    }
    out.invariants.sort((a, b) => a.n - b.n);
  }
  const parsed = splitMdSections(text);
  out.intro = parsed.intro;
  out.sections = parsed.sections.map((s) => {
    const m = s.title.match(/^(\d+)\.\s*(.+)$/);
    return { id: m ? m[1] : "", title: m ? `§${m[1]}. ${m[2]}` : s.title, body: s.body };
  });
  const pIdx = text.search(/^## 5\./m);
  if (pIdx >= 0) {
    const rest = text.slice(pIdx);
    const endRel = rest.slice(10).search(/^\n## 6\./m);
    const seg = endRel >= 0 ? rest.slice(0, endRel + 10) : rest;
    let cur = null;
    for (const line of seg.split(/\r?\n/)) {
      const m = line.match(/^(\d+)\.\s+(.*)$/);
      if (m) {
        if (cur) out.prohibitions.push(cur);
        cur = { n: Number(m[1]), text: m[2].trim() };
      } else if (cur && line.trim() && !line.startsWith("Phrased") && !line.startsWith("Numbering")) {
        cur.text += " " + line.trim();
      }
    }
    if (cur) out.prohibitions.push(cur);
    for (const p of out.prohibitions) p.text = p.text.replace(/\s+/g, " ").slice(0, 700);
  }
  return out;
}

/** project/config/RULES.md: sections with their bullet items (project law, display only). */
export function loadProjectRules(workspaceDir) {
  const sections = [];
  let text = "";
  try { text = fs.readFileSync(path.join(workspaceDir, "project", "config", "RULES.md"), "utf8"); } catch { return sections; }
  let cur = null;
  for (const line of text.split(/\r?\n/)) {
    const h = line.match(/^##\s+(.+)$/);
    if (h) { cur = { title: h[1].trim(), items: [] }; sections.push(cur); continue; }
    if (cur && line.startsWith("- ")) cur.items.push(line.slice(2).replace(/\s+/g, " ").trim().slice(0, 500));
  }
  return sections.filter((s) => s.items.length);
}

/** Route/overlay registry rows from the manual NAMES.md (`route-0`..`route-8`, `over-1`..`over-4`). */
export function loadRouteRegistry(workspaceDir) {
  const routes = [];
  const overs = [];
  let text = "";
  try { text = fs.readFileSync(path.join(workspaceDir, ".forma", "manual", "ru", "03-protocol", "NAMES.md"), "utf8"); } catch { return { routes, overs }; }
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\|\s*`(route-\d|over-\d)`\s*\|/);
    if (!m) continue;
    const cells = line.split("|").map((s) => mdCell(s));
    const row = { code: cells[1], key: cells[2] || "", name: cells[3] || "", desc: cells[4] || "" };
    if (m[1].startsWith("over")) { row.replaces = cells[4] || ""; row.desc = cells[5] || cells[4] || ""; overs.push(row); }
    else routes.push(row);
  }
  return { routes, overs };
}

/** Real skills of `.forma/skills/`: name + frontmatter description per SKILL.md. */
export function loadFormaSkills(workspaceDir) {
  const out = [];
  const root = path.join(workspaceDir, ".forma", "skills");
  let dirs = [];
  try { dirs = fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort(); } catch { return out; }
  for (const dir of dirs) {
    try {
      const { fm } = mdFrontmatter(fs.readFileSync(path.join(root, dir, "SKILL.md"), "utf8"));
      out.push({ name: fm.name || dir, description: (fm.description || "").slice(0, 400) });
    } catch {}
  }
  return out;
}

/**
 * Configured MCP servers by source — server NAMES only, never commands/env/tokens.
 * Sources: the user's Antigravity config, this plugin's own config, workspace configs, Codex toml.
 */
export function loadMcpServers(workspaceDir) {
  const sources = [];
  const jsonNames = (file) => {
    try {
      const j = JSON.parse(fs.readFileSync(file, "utf8"));
      const servers = j.mcpServers || j.servers || {};
      return Object.keys(servers).sort();
    } catch { return null; }
  };
  const candidates = [
    ["Antigravity · \u043f\u043e\u043b\u044c\u0437\u043e\u0432\u0430\u0442\u0435\u043b\u044c", path.join(os.homedir(), ".gemini", "antigravity", "mcp_config.json")],
    ["\u041f\u043b\u0430\u0433\u0438\u043d FormaMind", path.join(PLUGIN_DIR, "mcp_config.json")],
    ["\u041f\u0440\u043e\u0435\u043a\u0442 · .mcp.json", path.join(workspaceDir, ".mcp.json")],
    ["\u041f\u0440\u043e\u0435\u043a\u0442 · .claude/.mcp.json", path.join(workspaceDir, ".claude", ".mcp.json")],
    ["\u041f\u0440\u043e\u0435\u043a\u0442 · .agents/mcp_config.json", path.join(workspaceDir, ".agents", "mcp_config.json")]
  ];
  for (const [label, file] of candidates) {
    const names = jsonNames(file);
    if (names) sources.push({ label, servers: names });
  }
  try {
    const toml = fs.readFileSync(path.join(workspaceDir, ".codex", "config.toml"), "utf8");
    const names = [...new Set([...toml.matchAll(/^\[mcp_servers\.("?)([^.\]"]+)\1\]/gm)].map((m) => m[2]))].sort();
    if (names.length) sources.push({ label: "\u041f\u0440\u043e\u0435\u043a\u0442 · .codex/config.toml", servers: names });
  } catch {}
  return sources;
}

/** The extra slices of the Forma tab's subtabs (Nodes/Laws/Routes/Skills/MCP), read from the workspace itself. */
export function loadFormaExtra(workspaceDir) {
  if (!workspaceDir) return null;
  try {
    return {
      law: loadAgentsLaw(workspaceDir),
      rules: loadProjectRules(workspaceDir),
      routes: loadRouteRegistry(workspaceDir),
      skills: loadFormaSkills(workspaceDir),
      mcp: loadMcpServers(workspaceDir)
    };
  } catch {
    return null;
  }
}

/**
 * Roles snapshot built straight from the engine's agent files - the same
 * shape `formaRoles` returns, minus the adapter's external spawns (the
 * claude adapter synchronously runs sync-engines --check and spawns
 * `claude plugin list`, ~8 s). Node rows mirror readMdCatalog (core nodes
 * Intent/Spec/Kit/Core from `<rolesDir>/<node>.md`, Run catalog from
 * `<rolesDir>/run/*.md`); connectors come from the engine's MCP files when
 * the adapter exposes them without spawning (sources.mcpConfigs names).
 * Returns null when the roles dir is missing so the caller can fall back.
 */
function buildRolesFromFiles(workspaceDir, dir, mod, agentsRel) {
  try {
    const rolesAbs = path.join(workspaceDir, ...agentsRel.split("/"));
    if (!fs.existsSync(rolesAbs)) return null;
    // MCP server names from the adapter-declared config files (no spawn).
    const configured = new Set();
    const mcpFiles = (mod.sources && Array.isArray(mod.sources.mcpConfigs) ? mod.sources.mcpConfigs : []);
    for (const rel of mcpFiles) {
      try {
        const j = JSON.parse(fs.readFileSync(path.join(workspaceDir, ...String(rel).split("/")), "utf8"));
        for (const name of Object.keys(j.mcpServers || {})) configured.add(name);
      } catch {}
    }
    const connectorsOf = (tools) => {
      const names = new Set();
      for (const tool of tools || []) {
        const parts = String(tool).split("__");
        if (parts[0] === "mcp" && parts.length >= 3) names.add(parts[1]);
      }
      return [...names].sort().map((name) => ({ name, level: configured.has(name) ? "project" : null }));
    };
    const rowOf = (abs, name) => {
      const text = fs.readFileSync(abs, "utf8");
      const { fm } = mdFrontmatter(text);
      const tools = fm.tools ? fmList(fm.tools) : [];
      const rel = path.relative(workspaceDir, abs).split(path.sep).join("/");
      return {
        name: name || fm.name || path.basename(abs, ".md"),
        file: rel,
        model: fm.model || null,
        tier: fm.tier || null,
        effort: fm.effort || null,
        skills: fm.uses !== undefined ? fmList(fm.uses) : (fm[".forma/skills"] !== undefined ? fmList(fm[".forma/skills"]) : null),
        connectors: connectorsOf(tools),
        toolCount: tools.length
      };
    };
    const NODE_ORDER = ["Intent", "Spec", "Kit", "Run", "Core"];
    const nodes = NODE_ORDER
      .map((label) => {
        const file = path.join(rolesAbs, `${label.toLowerCase()}.md`);
        return fs.existsSync(file) ? rowOf(file, label) : null;
      })
      .filter(Boolean);
    const runDir = path.join(rolesAbs, "run");
    const runRoles = fs.existsSync(runDir)
      ? fs.readdirSync(runDir).filter((f) => f.endsWith(".md")).sort().map((f) => rowOf(path.join(runDir, f), null))
      : [];
    return {
      title: mod.title || mod.engine || dir.replace(/^\./, ""),
      nodes,
      runRoles,
      runNote: fs.existsSync(runDir) ? null : { key: "fm.runNote.noDir", vars: { dir: agentsRel } },
      rolesMissing: false
    };
  } catch {
    return null;
  }
}

/**
 * The "Forma" tab's slice: one entry per installed engine adapter that declares
 * `formaRoles(root)` (mirrors .forma/dashboard/data/forma.cjs). An adapter that
 * throws on load or in `formaRoles` is skipped - the other engines live on.
 */
export function loadFormaCatalog(workspaceDir) {
  const engines = [];
  if (!workspaceDir) return { engines, arsenal: null, extra: null };
  let arsenal = null;
  try { arsenal = loadArsenal(workspaceDir); } catch { arsenal = null; }
  let entries = [];
  try { entries = fs.readdirSync(workspaceDir, { withFileTypes: true }); } catch { return { engines, arsenal, extra: loadFormaExtra(workspaceDir) }; }
  const dirs = entries.filter((e) => e.isDirectory() && e.name.startsWith(".")).map((e) => e.name).sort();
  for (const dir of dirs) {
    if (dir === ".qoder") continue;
    const file = path.join(workspaceDir, dir, "forma-adapter.cjs");
    if (!fs.existsSync(file)) continue;
    let mod;
    try { mod = requireCjs(file); } catch { continue; }
    if (!mod || typeof mod !== "object") continue;
    const engineId = typeof mod.engine === "string" && mod.engine ? mod.engine : dir.replace(/^\./, "");
    const agentsRel = dir === ".agents" ? ".agents/plugins/forma/agents" : `${dir.replace(/\\/g, "/")}/agents`;
    const agentsAbs = path.join(workspaceDir, ...agentsRel.split("/"));
    let cat = null;
    if (typeof mod.formaRoles === "function") {
      // formaRoles may spawn external processes (the claude adapter runs
      // sync-engines --check and `claude plugin list`, ~8s via spawnSync).
      // The ZCode panel must never block on those: build the roles snapshot
      // from files directly (same shape, ~10ms) and skip engine plugins.
      cat = buildRolesFromFiles(workspaceDir, dir, mod, agentsRel);
      if (!cat) {
        try { cat = mod.formaRoles(workspaceDir); } catch { cat = null; }
      }
      if (cat && typeof cat === "object") {
        cat = { ...cat, plugins: { ran: false, project: [], user: [], reason: "skipped in ZCode panel (external spawn)" } };
      }
    } else if (fs.existsSync(agentsAbs)) {
      cat = { title: engineId === "dsh" ? "DeepSeek Harness" : engineId, nodes: [], runRoles: [], runNote: null, rolesMissing: false };
    }
    if (!cat || typeof cat !== "object") continue;
    const rawNodes = Array.isArray(cat.nodes) ? cat.nodes.slice() : [];
    const byName = new Map(rawNodes.map((n) => [String(n.name || "").toLowerCase(), n]));
    const NODE_LIST = [
      { label: "Intent", files: ["intent.md"] },
      { label: "Spec", files: ["spec.md"] },
      { label: "Kit", files: ["kit.md"] },
      { label: "Run", files: ["run.md"] },
      { label: "Core", files: ["core.md"] },
      { label: "Plumb", files: ["plumb.md"] },
      { label: "Extractor", files: ["extractor.md"] },
      { label: "Describer", files: ["asset-describer.md", "asset-describer-gemini.md", "asset-describer-haiku.md"] },
      { label: "Broker", files: ["broker.md"] },
      { label: "Archivist", files: ["archivist.md"] },
      { label: "Verifier", files: ["verifier.md"] }
    ];
    const fullNodes = NODE_LIST.map(({ label, files }) => {
      const existing = byName.get(label.toLowerCase());
      if (existing) return existing;
      const rel = files.map((f) => `${agentsRel}/${f}`).find((r) => fs.existsSync(path.join(workspaceDir, ...r.split("/"))));
      if (!rel) return null;
      const abs = path.join(workspaceDir, ...rel.split("/"));
      try {
        const text = fs.readFileSync(abs, "utf8");
        const { fm } = mdFrontmatter(text);
        const tools = fm.tools ? fmList(fm.tools) : [];
        const skills = fmList(fm.skills || fm.uses);
        return { name: label, file: rel, model: fm.model || "unknown", tier: fm.tier || "unknown", effort: fm.effort || "unknown", skills, connectors: [], toolCount: tools.length };
      } catch { return null; }
    }).filter(Boolean);
    engines.push({
      engine: engineId === "agents" ? "gemini" : engineId,
      dir,
      title: cat.title || engineId || dir,
      nodes: fullNodes,
      runRoles: Array.isArray(cat.runRoles) ? cat.runRoles : [],
      runNote: cat.runNote || null,
      rolesMissing: !!cat.rolesMissing,
      plugins: cat.plugins || null
    });
  }
  return { engines, arsenal, extra: loadFormaExtra(workspaceDir) };
}

/** Enrich one engine's node/run-role rows with frontmatter bodies (on demand). */
export function enrichEngine(workspaceDir, engine) {
  if (!engine) return engine;
  const rowCache = new Map();
  for (const r of engine.nodes || []) enrichRoleRow(workspaceDir, r, rowCache);
  for (const r of engine.runRoles || []) enrichRoleRow(workspaceDir, r, rowCache);
  return engine;
}

/**
 * Lite forma catalog for the list payload: engine stubs only. Nodes are
 * trimmed to picker lines (name/file/model/tier/effort/toolCount), runRoles
 * become counts, and `extra` (law bodies, rules, routes, skills) is omitted -
 * the UI loads one engine's full detail via loadFormaEngineDetail and the
 * law via loadFormaLaw on demand. Keeps the list response small.
 */
export function loadFormaCatalogLite(workspaceDir) {
  const full = loadFormaCatalog(workspaceDir);
  const slimNode = (n) => ({
    name: n.name, file: n.file, model: n.model, tier: n.tier, effort: n.effort,
    ...(n.toolCount != null ? { toolCount: n.toolCount } : {})
  });
  const engines = (full.engines || []).map((e) => ({
    engine: e.engine,
    dir: e.dir,
    title: e.title,
    nodes: (e.nodes || []).map(slimNode),
    runRoles: [],
    runRoleCount: (e.runRoles || []).length,
    runNote: e.runNote || null,
    rolesMissing: !!e.rolesMissing,
    plugins: e.plugins ? { ...e.plugins } : null
  }));
  return { engines, arsenal: full.arsenal, extra: null, lite: true };
}

/** Full detail of ONE engine (nodes enriched + runRoles), or null. */
export function loadFormaEngineDetail(workspaceDir, engineId) {
  const full = loadFormaCatalog(workspaceDir);
  const id = String(engineId || "");
  const engine = (full.engines || []).find((e) => e.engine === id || e.dir === id) || null;
  return engine ? enrichEngine(workspaceDir, engine) : null;
}

/** The law catalog (pairs/invariants/sections/node laws/on-demand/enforcement). */
export function loadFormaLaw(workspaceDir) {
  const extra = loadFormaExtra(workspaceDir);
  return (extra && extra.law) || null;
}

export const GRAPH_ORDER = ["goals", "arsenal", "structure", "resources", "board", "manual", "project", "central"];

/** Compact summaries of the built graphs in `.forma/living/graphs/<name>/graph.json` (counts, top types, top nodes by degree). */
export function loadGraphSummaries(workspaceDir) {
  const out = [];
  if (!workspaceDir) return out;
  const root = path.join(workspaceDir, ".forma", "living", "graphs");
  let names = [];
  try { names = fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name); } catch { return out; }
  names.sort((a, b) => {
    const ia = GRAPH_ORDER.indexOf(a);
    const ib = GRAPH_ORDER.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  });
  for (const name of names) {
    try {
      const jsonPath = path.join(root, name, "graph.json");
      if (!fs.existsSync(jsonPath)) continue;
      const st = fs.statSync(jsonPath);
      const data = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
      const nodes = Array.isArray(data.nodes) ? data.nodes : [];
      const edges = Array.isArray(data.edges) ? data.edges : [];
      const degree = new Map();
      const types = {};
      for (const n of nodes) {
        const t = String(n.type || "unknown");
        types[t] = (types[t] || 0) + 1;
        if (!degree.has(n.id)) degree.set(n.id, 0);
      }
      for (const e of edges) {
        if (degree.has(e.source)) degree.set(e.source, degree.get(e.source) + 1);
        if (degree.has(e.target)) degree.set(e.target, degree.get(e.target) + 1);
      }
      const topNodes = nodes
        .map((n) => ({ id: n.id, label: n.label || n.id, type: n.type || "", degree: degree.get(n.id) || 0 }))
        .sort((a, b) => b.degree - a.degree)
        .slice(0, 12);
      const topTypes = Object.entries(types).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([type, count]) => ({ type, count }));
      out.push({
        name,
        built: data.built || null,
        extractor: data.extractor || null,
        nodes: nodes.length,
        edges: edges.length,
        size: st.size,
        modified: new Date(st.mtimeMs).toISOString(),
        hasHtml: fs.existsSync(path.join(root, name, "graph.html")),
        topTypes,
        topNodes
      });
    } catch {}
  }
  return out;
}

const GRAPHIFY_LINE_RE = /^(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2})\s*\|\s*mode=(\S+)\s*\|\s*agents=(\d+)\s*\|\s*tokens=(\d+)\s*\|\s*\$([\d.]+)\s*\|\s*(.*)$/;
const GRAPHIFY_KV_RE = /^(corpus|trigger|nodes|edges|communities|warnings)=(.+)$/;

/** Latest Graphify log entry per corpus (`project`, `manual`, `site`, `engine`) from `.forma/dashboard/graphify.log`. */
export function loadGraphifyStatus(workspaceDir) {
  const byCorpus = {};
  if (!workspaceDir) return byCorpus;
  const logPath = path.join(workspaceDir, ".forma", "dashboard", "graphify.log");
  let raw = "";
  try { raw = fs.readFileSync(logPath, "utf8"); } catch { return byCorpus; }
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const m = GRAPHIFY_LINE_RE.exec(trimmed);
    if (!m) continue;
    const run = {
      at: m[1],
      mode: m[2],
      agents: Number.parseInt(m[3], 10) || 0,
      tokens: Number.parseInt(m[4], 10) || 0,
      costUsd: Number.parseFloat(m[5]) || 0,
      corpus: null,
      trigger: null,
      nodes: null,
      edges: null,
      communities: null,
      warnings: null
    };
    const parts = m[6].split(/\s*\|\s*/);
    for (const part of parts) {
      const km = GRAPHIFY_KV_RE.exec(part);
      if (!km) break;
      run[km[1]] = /^\d+$/.test(km[2]) ? Number.parseInt(km[2], 10) : km[2];
    }
    const c = run.corpus || "legacy";
    byCorpus[c] = run;
  }
  return byCorpus;
}

/** Compact interactive graph payload from `.forma/living/graphs/<name>/graph.json`, bounded safely under 1 MiB. */
export function loadGraphData(workspaceDir, name) {
  const safeName = String(name || "").trim();
  if (!workspaceDir || !/^[a-z0-9_-]+$/i.test(safeName)) {
    return { name: safeName, error: "Invalid graph name", nodes: [], edges: [], types: [], typeCounts: [], relations: [] };
  }
  const jsonPath = path.join(workspaceDir, ".forma", "living", "graphs", safeName, "graph.json");
  if (!fs.existsSync(jsonPath)) {
    return { name: safeName, error: `Graph not found: ${safeName}`, nodes: [], edges: [], types: [], typeCounts: [], relations: [] };
  }
  const data = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  const rawNodes = Array.isArray(data.nodes) ? data.nodes : [];
  const rawEdges = Array.isArray(data.edges) ? data.edges : [];

  const deg = new Map();
  const typeFreq = new Map();
  for (const n of rawNodes) {
    if (!n || !n.id) continue;
    deg.set(n.id, 0);
    const t = String(n.type || "other");
    typeFreq.set(t, (typeFreq.get(t) || 0) + 1);
  }
  for (const e of rawEdges) {
    if (!e) continue;
    if (deg.has(e.source)) deg.set(e.source, deg.get(e.source) + 1);
    if (deg.has(e.target)) deg.set(e.target, deg.get(e.target) + 1);
  }

  const sortedTypes = [...typeFreq.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const types = sortedTypes.map(([t]) => t);
  const typeCounts = sortedTypes.map(([, c]) => c);
  const typeIdxMap = new Map(types.map((t, i) => [t, i]));

  const idToIdx = new Map();
  const nodes = [];
  for (const n of rawNodes) {
    if (!n || !n.id || idToIdx.has(n.id)) continue;
    const idx = nodes.length;
    idToIdx.set(n.id, idx);
    const tIdx = typeIdxMap.get(String(n.type || "other")) ?? 0;
    const src = n.source_file && n.source_file !== n.id ? String(n.source_file) : "";
    nodes.push([String(n.id), String(n.label || n.id), tIdx, deg.get(n.id) || 0, src]);
  }

  const relMap = new Map();
  const relations = [];
  const edges = [];
  for (const e of rawEdges) {
    if (!e) continue;
    const s = idToIdx.get(e.source);
    const t = idToIdx.get(e.target);
    if (s == null || t == null) continue;
    const rel = String(e.relation || "");
    let rIdx = relMap.get(rel);
    if (rIdx == null) {
      rIdx = relations.length;
      relMap.set(rel, rIdx);
      relations.push(rel);
    }
    edges.push([s, t, rIdx]);
  }

  let outEdges = edges;
  let truncated = false;
  // Cap serialized response size safely below the 1 MiB MCP host response limit if a huge graph grows past 18k edges.
  const MAX_EDGES = 18000;
  if (outEdges.length > MAX_EDGES) {
    outEdges = outEdges
      .slice()
      .sort((a, b) => ((nodes[b[0]][3] + nodes[b[1]][3]) - (nodes[a[0]][3] + nodes[a[1]][3])))
      .slice(0, MAX_EDGES);
    truncated = true;
  }

  return {
    name: safeName,
    built: data.built || null,
    extractor: data.extractor || null,
    totalNodes: nodes.length,
    totalEdges: edges.length,
    truncated,
    types,
    typeCounts,
    relations,
    nodes,
    edges: outEdges
  };
}

// ---- goals texts + production summary (loaded on demand via read_text kinds goals/production) ----

/** Full GOAL.md texts from `project/goals/<dir>/GOAL.md` - the detail panel of the Goals tab. */
export function loadGoalTexts(workspaceDir) {
  const out = [];
  if (!workspaceDir) return out;
  const dir = path.join(workspaceDir, "project", "goals");
  let names = [];
  try { names = fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort(); } catch { return out; }
  for (const d of names) {
    try {
      const f = path.join(dir, d, "GOAL.md");
      if (!fs.existsSync(f) || !fs.statSync(f).isFile()) continue;
      const content = fs.readFileSync(f, "utf8");
      const title = (content.match(/^#\s+(.+)$/m) || [null, d])[1].trim();
      const labelM = content.match(/\*\*\u041c\u0435\u0442\u043a\u0430 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a\*\*\s*:\s*`?([a-z0-9-]+)`?/i) || content.match(/^label\s*:\s*`?([a-z0-9-]+)`?/im);
      const label = labelM ? labelM[1] : (d.match(/^goal-[0-9]+/) || [d])[0];
      out.push({ name: `project/goals/${d}/GOAL.md`, code: d, label, title, content });
    } catch {}
  }
  return out;
}

/** Production flow from the board (`.devtool/features`) + journal - the Production tab's slice. */
export function loadProduction(workspaceDir) {
  const board = loadBoard(workspaceDir);
  const project = loadProject(workspaceDir);
  const journal = loadJournal(workspaceDir);
  const prod = buildProductionData(workspaceDir);
  const epics = mergeEpics(project.epics, board.stats.epics);
  const pick = (c) => ({
    code: c.code, num: c.num, title: c.title, epic: c.epic || "",
    assignee: c.assignee ?? null, priority: c.priority || "medium",
    goal: c.goal || "", route: c.route || "", modified: c.modified || null, attempts: c.attempts || 0
  });
  const cards = board.cards;
  const readyCount = cards.filter((c) => c.done !== true && c.ready && c.ready.goal && c.ready.task && c.ready.kit && c.ready.route && c.ready.approval !== false && c.ready.access !== false && c.ready.access !== "unknown" && !(c.ready.depsOpen || []).length).length;
  return {
    ...prod,
    workspace: workspaceDir || "",
    updatedAt: prod.updatedAt || new Date().toISOString(),
    total: board.stats.total,
    done: board.stats.done,
    active: board.stats.active,
    progressPct: board.stats.progressPct,
    byStatus: board.stats.byStatus,
    byPriority: board.stats.byPriority,
    epics,
    activeEpics: board.stats.activeEpics,
    readyCount,
    inProgress: cards.filter((c) => c.status === "in-progress").map(pick).slice(0, 40),
    review: cards.filter((c) => c.status === "review").map(pick).slice(0, 40),
    humanWaiting: cards.filter((c) => c.humanFlag).map(pick).slice(0, 40),
    cycles: journal.cycles,
    journalFile: journal.file,
    thresholds: project.thresholds
  };
}

/** One production card WITH its routeTrace (the list payload is trace-free). */
export function loadProductionCardDetail(workspaceDir, code) {
  const detail = buildCardDetail(workspaceDir, code);
  return detail;
}

