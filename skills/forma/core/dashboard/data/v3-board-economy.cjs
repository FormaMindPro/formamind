'use strict';

/**
 * Dynamic collector for V3 dashboard board, links, summary, waves, routes, and economy.
 * Built strictly on top of existing .forma/dashboard/data/* and lib/* modules.
 *
 * Invariants:
 *   - Pure Node.js CJS, zero external dependencies, zero network/LLM calls.
 *   - Strict ASCII source (prohibition 19); zero project-specific traces (prohibition 16).
 *   - Engine-neutral: discovers adapters, ledgers, and tariffs dynamically via lib/engines.cjs.
 *   - Factual economy (sec. 3): tariff USD is an API-equivalent estimate, never a cap or budget.
 */

const fs = require('fs');
const path = require('path');

const { cardFiles, parseFrontmatter, labelsOf, cardTitle, zone } = require('../lib/card.cjs');
const engines = require('../lib/engines.cjs');
const { readJson, readIfExists } = require('../lib/fs.cjs');
const { readSpendCards } = require('./cards.cjs');
const { buildSpend } = require('./spend.cjs');
const { buildWaves } = require('./waves.cjs');
const { parseBoardCard } = require('./board-card.cjs');
const { parseAttempts } = require('./attempts.cjs');
const {
  readRoutesCatalog,
  loadBoardsConfig: loadBoardsV2,
  CONTOUR_CLASSES,
  CONTOUR_CLASS_ORDER,
  epicNumFromString,
  contourClassOf,
  laneClassOf,
  contourIdOf,
  contourLabelOf,
} = require('./routes.cjs');

const KIT_UNITS = ['role', 'skill', 'tool', 'access', 'data', 'model'];
const NODE_ORDER = ['Intent', 'Spec', 'Kit', 'Run', 'Core', 'Plumb', 'Broker', 'Describer', 'Archivist', 'Executor'];

const FALLBACK_EPIC_ALIAS = {
  'goal-analytics': '1. Analytics',
  'goal-structure': '2. Structure',
  'goal-protocol': '3. Protocol',
  'goal-resources': '4. Resources',
  'goal-balance': '5. Balance',
  'goal-achievement': '5. Balance',
  'goal-discussion': '6. Discussion',
  'goal-channels': '7. Channels',
  'goal-competencies': '8. Competencies',
  'goal-segments': '8. Competencies',
  'goal-results': '9. Results',
  'goal-goals': '9. Results',
  'goal-template': '10. Template',
};

const DEFAULT_PROXY_RATE = { input: 0.20, cache: 0.03, output: 0.80, source: 'proxy' };

const CHECKLIST_HEAD_RE = /^###\s+(?:Checklist|\u0427\u0435\u043a-?\u043b\u0438\u0441\u0442|\u0421\u043f\u0438\u0441\u043e\u043a \u043f\u0440\u043e\u0432\u0435\u0440\u043e\u043a)\b/i;
const CHECKLIST_ITEM_RE = /^[ \t]*[-*]\s+\[([ xX])\]\s+(.+)$/;
const ORIGIN_RE = /(?:from-card-|spawned from|origin(?:ated)? from|\u043f\u043e\u0440\u043e\u0436\u0434\u0435\u043d[\u0430\u043e\u044b]? \u0438\u0437|\u0438\u0437 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438|\u043e\u0441\u043d\u043e\u0432\u0430:?)\s*`?(?:card-)?(\d+)`?(?!\d)/i;
const RETURN_LINE_RE = /\b(?:return(?:ed|s)?|not passed)\b|\u0432\u043e\u0437\u0432\u0440\u0430\u0442|\u043d\u0435 \u043f\u0440\u043e\u0439\u0434\u0435\u043d/i;
const RETURN_CTX_RE = /task check|\u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0430 \u0437\u0430\u0434\u0430\u0447\u0438|\u2192\s*Kit|return(?:ed)?\s+to\s+(?:Kit|Spec|Plumb)/i;

function cardNumOf(code) {
  const m = /(\d+)/.exec(String(code || ''));
  return m ? Number(m[1]) : 0;
}

function cleanInlineText(s, maxLen) {
  const out = String(s || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!maxLen || out.length <= maxLen) return out;
  return out.slice(0, maxLen - 1).trimEnd() + '\u2026';
}

function normModelName(s) {
  if (!s) return '';
  return String(s)
    .toLowerCase()
    .replace(/^account:[^/]+\//, '')
    .replace(/^[a-z0-9._-]+\//, '')
    .replace(/\s*@.*$/, '')
    .replace(/-free$/, '')
    .trim();
}

function normEpicNum(epicStr) {
  const m = String(epicStr || '').match(/^(\d+)(?:\.\d+)?\./);
  return m ? Number(m[1]) : null;
}

function loadBoardsConfig(root) {
  return loadBoardsV2(root);
}

function buildEpicAlias(boardsCfg) {
  const alias = {};
  for (const [k, v] of Object.entries(FALLBACK_EPIC_ALIAS)) {
    alias[k] = v;
    if (k.startsWith('goal-')) alias['lane-' + k.slice(5)] = v;
  }
  for (const b of (boardsCfg && boardsCfg.boards) || []) {
    if (!b || !b.code) continue;
    const code = String(b.code).toLowerCase();
    const label = String(b.number) + '. ' + String(b.title || b.name || b.code);
    alias['goal-' + code] = label;
    alias['lane-' + code] = label;
  }
  return alias;
}

function buildEpicLaneSet(boardsCfg) {
  const set = new Set();
  for (const k of Object.keys(FALLBACK_EPIC_ALIAS)) {
    const low = k.toLowerCase();
    set.add(low);
    if (low.startsWith('goal-')) set.add('lane-' + low.slice(5));
  }
  for (const b of (boardsCfg && boardsCfg.boards) || []) {
    if (!b || !b.code) continue;
    const code = String(b.code).toLowerCase();
    set.add('goal-' + code);
    set.add('lane-' + code);
  }
  return set;
}

function isLaneLabel(label, epicLaneSet) {
  const low = String(label || '').trim().toLowerCase();
  if (!low) return false;
  if (/^lane-[a-z0-9-]+$/.test(low)) return true;
  return Boolean(epicLaneSet && epicLaneSet.has(low));
}

function isProductGoalLabel(label, epicLaneSet) {
  const low = String(label || '').trim().toLowerCase();
  if (!low) return false;
  if (isLaneLabel(low, epicLaneSet)) return false;
  if (low === 'goal' || low === '#goal') return true;
  if (/^goal:[a-z0-9][a-z0-9_-]*$/.test(low)) return true;
  if (/^goal-\d+(?:-[a-z0-9-]+)?$/.test(low)) return true;
  return false;
}

function extractGoalSlug(label) {
  const low = String(label || '').trim().toLowerCase();
  const mColon = /^goal:([a-z0-9][a-z0-9_-]*)$/.exec(low);
  if (mColon) return mColon[1];
  const mNum = /^(goal-\d+(?:-[a-z0-9-]+)?)$/.exec(low);
  if (mNum) return mNum[1];
  return null;
}

function extractForGoals(labels) {
  const out = new Set();
  for (const l of labels || []) {
    const m = /^for-goal:([a-z0-9][a-z0-9_-]*)$/i.exec(String(l).trim());
    if (m) out.add(m[1].toLowerCase());
  }
  return [...out].sort();
}

function loadTariffRates(root) {
  const rates = {};
  const addFromFile = (absPath) => {
    const cfg = readJson(absPath, null);
    if (!cfg || typeof cfg !== 'object') return;
    const models = cfg.models && typeof cfg.models === 'object' ? cfg.models : cfg;
    for (const [k, v] of Object.entries(models)) {
      if (!v || typeof v !== 'object') continue;
      if (typeof v.input !== 'number' && typeof v.output !== 'number') continue;
      const nm = normModelName(k);
      if (nm && !rates[nm]) {
        rates[nm] = {
          input: Number(v.input || 0),
          cache: Number(v.cache != null ? v.cache : (v.input || 0) * 0.2),
          output: Number(v.output || 0),
          source: 'tariff-file',
        };
      }
    }
  };

  addFromFile(path.join(root, 'project', 'config', 'cost-models.json'));
  for (const a of engines.loadAdapters(root)) {
    addFromFile(path.join(root, a.dir, '.state', 'go-cost-models.json'));
    addFromFile(path.join(root, a.dir, '.state', 'cost-models.json'));
  }
  return rates;
}

function buildRateAndPlanLookup(root, modelsCfg, tariffRates, canon) {
  const modelMeta = {};
  const enginePlanMeta = {};
  for (const m of (modelsCfg && modelsCfg.models) || []) {
    if (!m || typeof m !== 'object') continue;
    const n = normModelName(m.address || m.key);
    const meta = {
      plan: m.plan || 'unknown',
      priceClass: m.price_class || 'unknown',
      engine: m.engine ? canon(String(m.engine).toLowerCase()) : 'unknown',
      tier: m.tier || 'standard',
      status: m.status || 'unknown',
    };
    if (n && !modelMeta[n]) modelMeta[n] = meta;
    if (meta.engine !== 'unknown' && meta.plan !== 'unknown' && !enginePlanMeta[meta.engine]) {
      enginePlanMeta[meta.engine] = { plan: meta.plan, priceClass: meta.priceClass };
    }
  }

  const nodeTables = engines.nodeModelTables(root);
  const adapterModelByEngineNode = {};
  const adapterDefaultModelByEngine = {};
  for (const t of nodeTables) {
    const tag = canon(t.tag);
    adapterModelByEngineNode[tag] = {};
    for (const [node, row] of Object.entries(t.nodeModels || {})) {
      if (row && typeof row.model === 'string' && row.model) {
        adapterModelByEngineNode[tag][node] = row.model;
        if (!adapterDefaultModelByEngine[tag]) adapterDefaultModelByEngine[tag] = row.model;
      }
    }
  }

  function findRate(rawModel, engine, node) {
    const candidates = [rawModel];
    if (engine && node && adapterModelByEngineNode[engine] && adapterModelByEngineNode[engine][node]) {
      candidates.push(adapterModelByEngineNode[engine][node]);
    }
    if (engine && adapterDefaultModelByEngine[engine]) {
      candidates.push(adapterDefaultModelByEngine[engine]);
    }

    for (const cand of candidates) {
      const n = normModelName(cand);
      if (!n) continue;
      if (tariffRates[n]) return tariffRates[n];
      for (const [k, v] of Object.entries(tariffRates)) {
        if (k.length >= 6 && (n === k || n.startsWith(k + '-') || k.startsWith(n + '-'))) {
          return { ...v, source: 'tariff-prefix' };
        }
      }
      if (n.includes('flash') || n.includes('mini') || n.includes('lite') || n.includes('helium')) {
        return { input: 0.12, cache: 0.025, output: 0.45, source: 'proxy' };
      }
      if (n.includes('haiku')) return { input: 0.80, cache: 0.08, output: 4.0, source: 'proxy' };
      if (n.includes('sonnet')) return { input: 3.0, cache: 0.30, output: 15.0, source: 'proxy' };
      if (n.includes('opus')) return { input: 15.0, cache: 1.50, output: 75.0, source: 'proxy' };
      if (n.includes('pro') || n.includes('neon')) return { input: 1.25, cache: 0.31, output: 5.0, source: 'proxy' };
      if (n.includes('carbon') || n.includes('hydrogen')) return { input: 0.40, cache: 0.10, output: 1.60, source: 'proxy' };
    }
    return DEFAULT_PROXY_RATE;
  }

  function findPlan(engine, rawModel) {
    const nm = normModelName(rawModel);
    if (nm && modelMeta[nm] && modelMeta[nm].plan !== 'unknown') {
      return { plan: modelMeta[nm].plan, priceClass: modelMeta[nm].priceClass };
    }
    if (String(rawModel || '').toLowerCase().includes('free')) {
      return { plan: 'Free tier', priceClass: 'free' };
    }
    const eng = engine ? canon(String(engine).toLowerCase()) : '';
    if (eng && enginePlanMeta[eng]) return enginePlanMeta[eng];
    return { plan: eng ? ('Plan (' + eng + ')') : 'Unassigned plan', priceClass: 'unknown' };
  }

  function defaultModelFor(engine, node) {
    if (engine && node && adapterModelByEngineNode[engine] && adapterModelByEngineNode[engine][node]) {
      return adapterModelByEngineNode[engine][node];
    }
    if (engine && adapterDefaultModelByEngine[engine]) {
      return adapterDefaultModelByEngine[engine];
    }
    return 'unknown';
  }

  return { findRate, findPlan, defaultModelFor };
}

function estimateCostUsd(tokens, cacheRead, outTok, rate) {
  if (!rate || !tokens || tokens <= 0) return 0;
  const cr = Math.min(Math.max(cacheRead || 0, 0), tokens);
  const rem = Math.max(0, tokens - cr);
  const out = outTok != null ? Math.min(Math.max(outTok, 0), rem) : Math.round(rem * 0.20);
  const freshIn = Math.max(0, rem - out);
  return (freshIn / 1e6) * (rate.input || 0)
    + (cr / 1e6) * (rate.cache || 0)
    + (out / 1e6) * (rate.output || 0);
}

function parseFiveFields(taskZone) {
  const raw = String(taskZone || '').replace(/<!--[\s\S]*?-->/g, '').trim();
  if (!raw) return { kind: '', delivers: '', ready: '', budget: '', next: '' };
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let headerLine = lines.find((l) => l.includes('|')) || lines[0] || '';
  if (headerLine.startsWith('|') && headerLine.endsWith('|')) {
    headerLine = headerLine.slice(1, -1);
  }
  const parts = headerLine.split('|').map((s) => s.trim());
  return {
    kind: cleanInlineText(parts[0] || '', 44),
    delivers: cleanInlineText(parts[1] || '', 120),
    ready: cleanInlineText(parts[2] || '', 140),
    budget: cleanInlineText(parts[3] || '', 36),
    next: cleanInlineText(parts[4] || '', 100),
  };
}

function parseChecklist(mdText) {
  const lines = String(mdText || '').split(/\r?\n/);
  const items = [];
  const startIdx = lines.findIndex((l) => CHECKLIST_HEAD_RE.test(l.trim()));
  let scanLines = lines;
  if (startIdx >= 0) {
    let endIdx = lines.findIndex((l, k) => k > startIdx && /^#{2,3}\s+/.test(l.trim()));
    if (endIdx < 0) endIdx = lines.length;
    const sectionLines = lines.slice(startIdx + 1, endIdx);
    if (sectionLines.some((l) => CHECKLIST_ITEM_RE.test(l))) {
      scanLines = sectionLines;
    }
  }

  const scan = (arr) => {
    let inFence = false;
    for (const raw of arr) {
      const t = raw.trim();
      if (t.startsWith('```')) {
        inFence = !inFence;
        continue;
      }
      if (inFence) continue;
      const m = CHECKLIST_ITEM_RE.exec(raw);
      if (!m) continue;
      const done = m[1].toLowerCase() === 'x';
      const itemText = cleanInlineText(m[2], 100);
      if (!itemText) continue;
      items.push({ text: itemText, done });
    }
  };

  scan(scanLines);
  if (!items.length && scanLines !== lines) scan(lines);

  const doneCount = items.filter((it) => it.done).length;
  return {
    done: doneCount,
    total: items.length,
    items: items.slice(0, 20),
  };
}

function buildResultPreview(resultZone) {
  const cleaned = String(resultZone || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/^#{1,6}\s+.*$/gm, ' ')
    .replace(/^\s*[-*]\s+/gm, '')
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || /^[-\u2014\u2013\s]*$/.test(cleaned)) return '';
  if (cleaned.length <= 260) return cleaned;
  return cleaned.slice(0, 259).trimEnd() + '\u2026';
}

function extractFromCard(labels, histZone, taskZone, selfId) {
  for (const l of labels || []) {
    const ml = /^from-card-(\d+)$/i.exec(String(l).trim());
    if (ml) {
      const code = 'card-' + ml[1];
      if (code !== selfId) return code;
    }
  }
  const sourceText = String(histZone || '') + '\n' + String(taskZone || '');
  const mh = ORIGIN_RE.exec(sourceText);
  if (mh) {
    const code = 'card-' + mh[1];
    if (code !== selfId) return code;
  }
  return null;
}

function extractAfterCards(labels, selfId) {
  const out = new Set();
  for (const l of labels || []) {
    const m = /^after-card-(\d+)$/i.exec(String(l).trim());
    if (!m) continue;
    const code = 'card-' + m[1];
    if (code !== selfId) out.add(code);
  }
  return [...out].sort((a, b) => cardNumOf(a) - cardNumOf(b));
}

function weekStart(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return 'unknown';
  const d = new Date(dateStr + 'T00:00:00Z');
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() - (day - 1));
  return d.toISOString().slice(0, 10);
}

function makeAgg(key) {
  return {
    key,
    cards: new Set(),
    doneCards: new Set(),
    cardsWithSpend: new Set(),
    attempts: 0,
    retries: 0,
    tokens: 0,
    tokensKnownAttempts: 0,
    tokensUnknownAttempts: 0,
    cacheRead: 0,
    cacheKnownAttempts: 0,
    tokensWithCache: 0,
    workTokens: 0,
    seconds: 0,
    secondsKnownAttempts: 0,
    recordedUsd: 0,
    estUsd: 0,
    pricedTokens: 0,
  };
}

function addToAgg(a, r) {
  a.cards.add(r.card);
  if (r.isDone) a.doneCards.add(r.card);
  a.attempts += 1;
  if (r.isRetry) a.retries += 1;
  if (r.tokens != null) {
    a.tokens += r.tokens;
    a.tokensKnownAttempts += 1;
    a.cardsWithSpend.add(r.card);
    if (r.estUsd > 0 || r.rateKind === 'recorded') a.pricedTokens += r.tokens;
  } else {
    a.tokensUnknownAttempts += 1;
  }
  if (r.cacheRead != null && r.tokens != null) {
    a.cacheRead += r.cacheRead;
    a.tokensWithCache += r.tokens;
    a.workTokens += Math.max(0, r.tokens - r.cacheRead);
    a.cacheKnownAttempts += 1;
  }
  if (r.seconds != null) {
    a.seconds += r.seconds;
    a.secondsKnownAttempts += 1;
  }
  a.recordedUsd += r.recordedUsd || 0;
  a.estUsd += r.estUsd || 0;
}

function finishAgg(a) {
  const cardCount = a.cards.size;
  const spentCards = a.cardsWithSpend.size;
  return {
    key: a.key,
    cards: cardCount,
    doneCards: a.doneCards.size,
    cardsWithSpend: spentCards,
    attempts: a.attempts,
    retries: a.retries,
    tokens: a.tokens,
    tokensKnownAttempts: a.tokensKnownAttempts,
    tokensUnknownAttempts: a.tokensUnknownAttempts,
    cacheRead: a.cacheRead,
    cacheKnownAttempts: a.cacheKnownAttempts,
    tokensWithCache: a.tokensWithCache,
    workTokens: a.workTokens,
    seconds: a.seconds,
    secondsKnownAttempts: a.secondsKnownAttempts,
    pricedTokens: a.pricedTokens,
    estUsd: Number(a.estUsd.toFixed(4)),
    recordedUsd: Number(a.recordedUsd.toFixed(4)),
    avgTokensPerCard: spentCards ? Math.round(a.tokens / spentCards) : null,
    avgTokensPerAttempt: a.tokensKnownAttempts ? Math.round(a.tokens / a.tokensKnownAttempts) : null,
    avgUsdPerCard: spentCards ? Number((a.estUsd / spentCards).toFixed(4)) : null,
    avgSecondsPerAttempt: a.secondsKnownAttempts ? Math.round(a.seconds / a.secondsKnownAttempts) : null,
    cacheSharePct: a.tokensWithCache ? Number(((a.cacheRead / a.tokensWithCache) * 100).toFixed(1)) : null,
    firstTryPct: a.attempts ? Number((((a.attempts - a.retries) / a.attempts) * 100).toFixed(1)) : null,
    covTokPct: a.attempts ? Number(((a.tokensKnownAttempts / a.attempts) * 100).toFixed(1)) : null,
  };
}

function groupAttempts(allAttempts, keyFn, sortFn) {
  const m = new Map();
  for (const a of allAttempts) {
    const k = keyFn(a);
    if (!m.has(k)) m.set(k, makeAgg(k));
    addToAgg(m.get(k), a);
  }
  const out = [...m.values()].map(finishAgg);
  return sortFn ? out.sort(sortFn) : out.sort((x, y) => y.tokens - x.tokens || y.attempts - x.attempts);
}

function readLedgerModels(root, canon, lookup) {
  const map = new Map();
  const seenFiles = new Set();

  const addRecord = (engine, provider, rawModel, inTok, cacheTok, outTok, totalTok, hasTok) => {
    const effModel = String(rawModel || 'unknown').trim() || 'unknown';
    const effProv = String(provider || engine || 'unknown').trim() || 'unknown';
    const modelKey = effProv + '/' + effModel;
    const existing = map.get(modelKey) || {
      engine,
      provider: effProv,
      model: effModel,
      calls: 0,
      withTokCalls: 0,
      inTokens: 0,
      cacheTokens: 0,
      outTokens: 0,
      totalTokens: 0,
    };
    existing.calls += 1;
    if (hasTok) existing.withTokCalls += 1;
    existing.inTokens += inTok;
    existing.cacheTokens += cacheTok;
    existing.outTokens += outTok;
    existing.totalTokens += totalTok;
    map.set(modelKey, existing);
  };

  const ingestFile = (filePath, defaultEngine) => {
    if (seenFiles.has(filePath)) return;
    seenFiles.add(filePath);
    const txt = readIfExists(filePath, '');
    if (!txt) return;
    for (const line of txt.split(/\r?\n/)) {
      if (!line.trim()) continue;
      let r;
      try { r = JSON.parse(line); } catch { continue; }
      if (!r || typeof r !== 'object') continue;
      const eng = canon(String(r.engine || defaultEngine || 'untagged').toLowerCase());
      if (r.usage && typeof r.usage === 'object') {
        const u = r.usage;
        const inT = Number(u.inputTokens || u.input_tokens || 0);
        const crT = Number(u.cacheReadTokens || u.cache_read_tokens || 0);
        const outT = Number(u.outputTokens || u.output_tokens || 0);
        const totT = Number(u.totalTokens || u.total_tokens || (inT + crT + outT));
        addRecord(eng, r.provider || eng, r.model || 'unknown', inT, crT, outT, totT, totT > 0);
      } else {
        const inT = Number(r.input_tokens || 0);
        const crT = Number(r.cache_read_tokens || 0);
        const outT = Number(r.output_tokens || 0);
        const hasTok = r.input_tokens != null || r.output_tokens != null || r.cache_read_tokens != null;
        const totT = inT + crT + outT;
        addRecord(eng, r.provider || eng, r.model || 'unknown', inT, crT, outT, totT, hasTok);
      }
    }
  };

  for (const a of engines.loadAdapters(root)) {
    const tag = canon(a.spendTag || a.engine || engines.idOf(a));
    ingestFile(path.join(root, a.dir, '.ledger', 'calls.jsonl'), tag);
  }

  let rootEntries = [];
  try { rootEntries = fs.readdirSync(root, { withFileTypes: true }); } catch { rootEntries = []; }
  for (const e of rootEntries) {
    if (!e.isDirectory() || !e.name.startsWith('.')) continue;
    const fp = path.join(root, e.name, '.ledger', 'calls.jsonl');
    if (fs.existsSync(fp)) {
      ingestFile(fp, canon(e.name.slice(1).toLowerCase()));
    }
  }

  return [...map.values()].map((m) => {
    const rate = lookup.findRate(m.model, m.engine, null);
    const { plan, priceClass } = lookup.findPlan(m.engine, m.model);
    const estUsd = rate
      ? Number((((m.inTokens / 1e6) * (rate.input || 0))
        + ((m.cacheTokens / 1e6) * (rate.cache || 0))
        + ((m.outTokens / 1e6) * (rate.output || 0))).toFixed(4))
      : 0;
    return {
      ...m,
      plan,
      priceClass,
      rateIn: rate ? rate.input : null,
      rateCache: rate ? rate.cache : null,
      rateOut: rate ? rate.output : null,
      rateSource: rate ? rate.source : 'unpriced',
      estUsd,
      cacheSharePct: m.totalTokens ? Number(((m.cacheTokens / m.totalTokens) * 100).toFixed(1)) : null,
      avgTokensPerCall: m.withTokCalls ? Math.round(m.totalTokens / m.withTokCalls) : null,
    };
  }).sort((a, b) => b.totalTokens - a.totalTokens || b.calls - a.calls);
}

function buildSummary(cards, economy) {
  const byStatus = { backlog: 0, assigned: 0, inProgress: 0, review: 0, done: 0 };
  let todoCount = 0;
  let doneCards = 0;
  let inWaveTotal = 0;
  let inWaveDone = 0;
  let firstTryCount = 0;
  let attemptCards = 0;
  const doneOutsideDirCards = [];

  for (const c of cards) {
    if (c.doneOutsideDir) {
      doneOutsideDirCards.push(c.id);
    }
    if (c.isDone || c.status === 'done') {
      doneCards += 1;
      byStatus.done += 1;
    } else if (c.status === 'backlog') {
      byStatus.backlog += 1;
    } else if (c.status === 'in-progress' || c.status === 'inprogress' || c.status === 'active') {
      byStatus.inProgress += 1;
    } else if (c.status === 'review' || c.status === 'accept') {
      byStatus.review += 1;
    } else if (c.status === 'todo') {
      todoCount += 1;
      byStatus.assigned += 1;
    } else {
      byStatus.assigned += 1;
    }

    if (c.wave) {
      inWaveTotal += 1;
      if (c.isDone) inWaveDone += 1;
    }
    if (c.isDone) {
      attemptCards += 1;
      if (c.returns === 0 && c.attempts <= 1) firstTryCount += 1;
    }
  }

  const totalCards = cards.length;
  const activeCards = totalCards - doneCards;
  const standaloneTotal = totalCards - inWaveTotal;
  const standaloneDone = doneCards - inWaveDone;
  const firstTryPct = attemptCards ? Math.round((firstTryCount / attemptCards) * 100) : 0;
  const econTotals = (economy && economy.totals) || {};
  const warnings = doneOutsideDirCards.length
    ? [{
        code: 'done-outside-dir',
        count: doneOutsideDirCards.length,
        cards: doneOutsideDirCards,
      }]
    : [];

  return {
    totalCards,
    doneCards,
    activeCards,
    doneOutsideDirCount: doneOutsideDirCards.length,
    doneOutsideDirCards,
    warnings,
    byStatus,
    todoCount,
    standalone: {
      total: standaloneTotal,
      done: standaloneDone,
      active: standaloneTotal - standaloneDone,
    },
    inWaves: {
      total: inWaveTotal,
      done: inWaveDone,
      active: inWaveTotal - inWaveDone,
    },
    firstTryPct,
    totalAttempts: econTotals.attemptsTotal || cards.reduce((s, c) => s + c.attempts, 0),
    totalTokens: econTotals.tokensTotal || cards.reduce((s, c) => s + c.tokens, 0),
    totalCacheRead: econTotals.cacheReadTokens || cards.reduce((s, c) => s + c.cacheRead, 0),
    cacheSharePct: econTotals.cacheSharePct || 0,
    tariffUsdEst: econTotals.tariffUsdEst || 0,
    hoursTotal: econTotals.hoursTotal || 0,
    paretoTop10PctShare: econTotals.paretoTop10PctShare || 0,
  };
}

function buildWavesList(cards, economy, wavesRaw) {
  const econByWave = new Map(((economy && economy.byWave) || []).map((w) => [w.wave, w]));
  const readinessByWave = new Map();
  for (const ep of (wavesRaw && wavesRaw.epics) || []) {
    for (const w of ep.waves || []) {
      const cur = readinessByWave.get(w.wave) || { readyCount: 0, blockedCount: 0 };
      cur.readyCount += (w.ready_cards || []).length;
      cur.blockedCount += (w.blocked_cards || []).length;
      readinessByWave.set(w.wave, cur);
    }
  }

  const map = new Map();
  for (const c of cards) {
    if (!c.wave) continue;
    if (!map.has(c.wave)) {
      map.set(c.wave, {
        id: c.wave,
        name: c.wave.replace(/^wave-(\d+)/i, 'Wave $1'),
        total: 0,
        done: 0,
        active: 0,
        cards: [],
        epics: {},
        tokens: 0,
        attempts: 0,
        returns: 0,
      });
    }
    const w = map.get(c.wave);
    w.total += 1;
    if (c.isDone) w.done += 1;
    else w.active += 1;
    w.cards.push(c.id);
    w.epics[c.epic] = (w.epics[c.epic] || 0) + 1;
    w.tokens += c.tokens;
    w.attempts += c.attempts;
    w.returns += c.returns;
  }

  return [...map.values()].map((w) => {
    const ew = econByWave.get(w.id) || {};
    const rw = readinessByWave.get(w.id) || { readyCount: 0, blockedCount: 0 };
    const status = w.done === w.total ? 'done' : (w.done > 0 ? 'in-progress' : 'planned');
    const topEpic = Object.entries(w.epics).sort((a, b) => b[1] - a[1])[0];
    return {
      id: w.id,
      name: w.name,
      status,
      total: w.total,
      done: w.done,
      active: w.active,
      readyCount: rw.readyCount,
      blockedCount: rw.blockedCount,
      progressPct: w.total ? Math.round((w.done / w.total) * 100) : 0,
      topEpic: ew.topEpic || (topEpic ? topEpic[0] : '-'),
      tokens: ew.tokens != null ? ew.tokens : w.tokens,
      attempts: ew.attempts != null ? ew.attempts : w.attempts,
      retries: ew.retries != null ? ew.retries : w.returns,
      estUsd: ew.estUsd != null ? ew.estUsd : 0,
      cards: w.cards,
    };
  }).sort((a, b) => {
    const na = parseInt(a.id.replace(/\D/g, ''), 10) || 999;
    const nb = parseInt(b.id.replace(/\D/g, ''), 10) || 999;
    return na - nb || a.id.localeCompare(b.id);
  });
}

function buildRoutesList(cards, boardsCfg, routesCatalog, economy) {
  const econByContour = new Map(((economy && economy.byContour) || []).map((r) => [r.contour, r]));
  const catalogByNum = new Map(((routesCatalog && routesCatalog.contours) || []).map((r) => [r.epicNum, r]));
  const routes = [];

  for (const b of (boardsCfg && boardsCfg.boards) || []) {
    const id = contourIdOf(b.number);
    const matching = cards.filter((c) => c.epicNum === b.number);
    const done = matching.filter((c) => c.isDone).length;
    const firstTry = matching.filter((c) => c.isDone && c.returns === 0 && c.attempts <= 1).length;
    const attempts = matching.reduce((s, c) => s + c.attempts, 0);
    const returns = matching.reduce((s, c) => s + c.returns, 0);
    const ec = econByContour.get(id) || {};
    const cat = catalogByNum.get(b.number) || {};
    const stageChain = Array.isArray(b.stage_chain) ? b.stage_chain : (cat.stageChain || []);
    routes.push({
      id,
      kind: 'contour',
      epicNum: b.number,
      code: b.code,
      name: b.code,
      owner: b.owner,
      class: b.class || 'node',
      laneClass: b.lane_class || laneClassOf(b.number, b),
      contourClass: contourClassOf(b.number),
      label: contourLabelOf(b.number, b),
      chain: stageChain.join(' -> '),
      stageChain,
      approvalMode: b.approval_mode || 'core_only',
      exitGate: b.exit_gate || '',
      triggers: Array.isArray(b.triggers) ? b.triggers : [],
      note: b.mono_function || '',
      total: matching.length,
      done,
      active: matching.length - done,
      pct: matching.length ? Math.round((done / matching.length) * 100) : 0,
      firstTryPct: done ? Math.round((firstTry / done) * 100) : 0,
      returnRatePct: ec.returnRatePct != null ? ec.returnRatePct : (attempts ? Number(((returns / attempts) * 100).toFixed(1)) : 0),
      tokens: ec.tokens != null ? ec.tokens : matching.reduce((s, c) => s + c.tokens, 0),
      estUsd: ec.estUsd != null ? ec.estUsd : Number(matching.reduce((s, c) => s + (c.estUsd || 0), 0).toFixed(4)),
      avgTokensPerCard: ec.avgTokensPerCard != null ? ec.avgTokensPerCard : null,
    });
  }

  return routes.sort((a, b) => (a.epicNum || 99) - (b.epicNum || 99));
}

/**
 * Collect board cards, directed links, summary KPIs, waves, routes, and factual economy
 * for any Forma workspace root.
 *
 * @param {string} [projectRoot]
 * @returns {{ cards: Array, cardLinks: Array, summary: Object, waves: Array, routes: Array, economy: Object }}
 */
function collectBoardEconomy(projectRoot) {
  const root = path.resolve(projectRoot || process.cwd());
  const canon = engines.canonicalTag(root);

  const boardsCfg = loadBoardsConfig(root);
  const boardsByNum = new Map(((boardsCfg && boardsCfg.boards) || []).map((b) => [b.number, b]));
  const epicAlias = buildEpicAlias(boardsCfg);
  const epicLaneSet = buildEpicLaneSet(boardsCfg);
  const routesCatalog = readRoutesCatalog(root);
  const modelsCfg = readJson(path.join(root, 'project', 'config', 'models.json'), { models: [], api_providers: {} }) || { models: [], api_providers: {} };
  const rtSummary = readJson(path.join(root, '.forma', 'living', 'resource-timeline.summary.json'), { resources: {} }) || { resources: {} };
  const autoVision = readJson(path.join(root, '.forma', 'living', 'auto-vision-spend.json'), null);
  const tariffRates = loadTariffRates(root);
  const lookup = buildRateAndPlanLookup(root, modelsCfg, tariffRates, canon);

  // 1. Waves state (read-only: persist=false)
  const wavesRaw = buildWaves(root, { persist: false });
  const waveFromState = {};
  for (const ep of (wavesRaw && wavesRaw.epics) || []) {
    for (const w of ep.waves || []) {
      for (const c of (w.ready_cards || []).concat(w.blocked_cards || [])) {
        if (c && c.code && w.wave && w.wave !== 'unassigned') {
          waveFromState[String(c.code).toLowerCase()] = w.wave;
        }
      }
    }
  }

  // 2. Official spend corpus via existing data/cards.cjs & data/spend.cjs
  const spendCards = readSpendCards(root);
  const spendData = buildSpend(root, spendCards);
  const spendCardByCode = new Map();
  for (const sc of spendCards) {
    const codeM = /^(card-\d+)/i.exec(String(sc.id || ''));
    const key = codeM ? codeM[1].toLowerCase() : String(sc.id || '').toLowerCase();
    if (key) spendCardByCode.set(key, sc);
  }

  // 3. Parse all board cards (active + done)
  const files = cardFiles(root, (name) => /^card-\d+.*\.md$/.test(name));
  const cards = [];
  const rawRecords = [];
  const allAttempts = [];

  for (const fp of files) {
    const md = readIfExists(fp, '');
    if (!md) continue;
    const inDoneDir = fp.includes(path.sep + 'done' + path.sep);
    const file = path.basename(fp);
    const base = path.basename(fp, '.md');
    const fm = parseFrontmatter(md) || {};
    const labels = Array.isArray(fm.labels) && fm.labels.length ? fm.labels : labelsOf(md);
    if (labels.includes('demo')) continue;

    const codeM = /^(card-\d+)/i.exec(base);
    const id = codeM ? codeM[1].toLowerCase() : base.toLowerCase();
    const num = cardNumOf(id);
    const parsed = parseBoardCard(file, md, []);

    const titleRaw = cardTitle(md) || base;
    const title = String(titleRaw).replace(/^card-\d+\s*[\u00b7\-:\s]+/i, '').trim();
    const fmStatus = String(fm.status || 'backlog').toLowerCase();
    const isDone = inDoneDir || fmStatus === 'done';
    const doneOutsideDir = !inDoneDir && fmStatus === 'done';
    const status = isDone ? 'done' : fmStatus;
    const assignee = fm.assignee ? String(fm.assignee).trim() : null;
    const laneLabel = labels.find((l) => isLaneLabel(l, epicLaneSet)) || null;
    const productGoalLabel = labels.find((l) => isProductGoalLabel(l, epicLaneSet)) || null;
    const goalLabel = productGoalLabel;
    const forGoals = extractForGoals(labels);
    const epicRaw = fm.epic
      ? String(fm.epic).trim()
      : (laneLabel ? (epicAlias[String(laneLabel).toLowerCase()] || laneLabel) : '(no epic)');
    const epic = epicAlias[String(epicRaw).toLowerCase()] || epicAlias[epicRaw] || epicRaw;
    const epicNum = normEpicNum(epic) || epicNumFromString(epic) || epicNumFromString(laneLabel);
    const boardDef = boardsByNum.get(epicNum) || null;
    const contour = contourIdOf(epicNum);
    const contourClass = contourClassOf(epicNum);
    const laneClass = laneClassOf(epicNum, boardDef);
    const contourOwner = boardDef ? boardDef.owner : null;
    const contourCode = boardDef ? boardDef.code : null;
    const contourLabel = contourLabelOf(epicNum, boardDef);
    const stageChain = boardDef && Array.isArray(boardDef.stage_chain) ? boardDef.stage_chain : [];
    const route = contour;
    const waveLabel = labels.find((l) => /^wave-\d+$/i.test(l));
    const wave = waveLabel ? waveLabel.toLowerCase() : (waveFromState[id] || null);

    const taskZone = zone(md, 'task') || '';
    const histZone = zone(md, 'history') || '';
    const resultZone = zone(md, 'result') || '';

    const fiveFields = parseFiveFields(taskZone);
    const kindPart = fiveFields.kind || (taskZone.split('|')[0] || '').trim();
    const kind = kindPart.replace(/^.*[\u00b7:]/, '').trim() || null;
    const isGoalTag = Boolean(productGoalLabel) || Boolean(kind && String(kind).trim().toLowerCase() === 'goal');

    const kitParts = parsed.kitParts || {};
    const kitPresent = KIT_UNITS.filter((u) => Boolean(kitParts[u]));
    const kitMissing = KIT_UNITS.filter((u) => !kitParts[u]);
    const kit = {
      present: kitPresent,
      missing: kitMissing,
      count: kitPresent.length,
      total: KIT_UNITS.length,
      parts: kitParts,
    };

    const checklist = parseChecklist(md);
    const resultPreview = buildResultPreview(resultZone);
    const fromCard = extractFromCard(labels, histZone, taskZone, id);
    const after = extractAfterCards(labels, id);

    const histBulletLines = histZone
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.startsWith('- '))
      .map((l) => l.slice(2).trim())
      .filter(Boolean);

    const historyLines = histBulletLines
      .slice(-6)
      .map((l) => cleanInlineText(l.replace(/`/g, ''), 110));

    // Card-owned attempts from readSpendCards (already deduplicated via spend-line.cjs)
    const sc = spendCardByCode.get(id);
    const rawAttempts = sc ? sc.attempts : parseAttempts(md, fp);
    const cardOwnedAttempts = rawAttempts.filter((z) => z.scope !== 'cycle');

    const nodeCounts = {};
    const enginesSeen = new Set();
    let tokens = 0;
    let cacheRead = 0;
    let outTokens = 0;
    let seconds = 0;
    let recordedUsd = 0;
    let estUsdSum = 0;
    let retryByNode = 0;

    for (const z of cardOwnedAttempts) {
      const eng = canon(z.engine || 'untagged');
      enginesSeen.add(eng);
      const nodeName = z.node ? (z.node.charAt(0).toUpperCase() + z.node.slice(1)) : 'Unknown';
      nodeCounts[nodeName] = (nodeCounts[nodeName] || 0) + 1;
      const isRetry = nodeCounts[nodeName] > 1;
      if (isRetry) retryByNode += 1;

      const modelRaw = z.provider || kitParts.model || lookup.defaultModelFor(eng, nodeName);
      const rate = lookup.findRate(modelRaw, eng, nodeName);
      const lineEstUsd = z.costUsd > 0 ? z.costUsd : estimateCostUsd(z.tokens, z.cacheRead, z.tokensOut, rate);
      const { plan, priceClass } = lookup.findPlan(eng, modelRaw);

      if (typeof z.tokens === 'number') tokens += z.tokens;
      if (typeof z.cacheRead === 'number') cacheRead += z.cacheRead;
      if (typeof z.tokensOut === 'number') outTokens += z.tokensOut;
      if (typeof z.seconds === 'number') seconds += z.seconds;
      recordedUsd += z.costUsd || 0;
      estUsdSum += lineEstUsd;

      allAttempts.push({
        card: id,
        epic,
        epicNum,
        contour,
        contourClass,
        wave: wave || 'unassigned',
        route,
        isDone,
        role: kitParts.role || (assignee ? (assignee + ' (node)') : '-'),
        node: nodeName,
        date: z.date || '',
        month: z.date ? String(z.date).slice(0, 7) : 'unknown',
        engine: eng,
        model: modelRaw || 'unknown',
        plan,
        priceClass,
        tokens: typeof z.tokens === 'number' ? z.tokens : null,
        tokensUnknown: Boolean(z.tokensUnknown),
        cacheRead: typeof z.cacheRead === 'number' ? z.cacheRead : null,
        workTokens: typeof z.tokens === 'number' && typeof z.cacheRead === 'number' ? Math.max(0, z.tokens - z.cacheRead) : null,
        seconds: typeof z.seconds === 'number' ? z.seconds : null,
        recordedUsd: z.costUsd || 0,
        estUsd: lineEstUsd,
        rateKind: z.costUsd > 0 ? 'recorded' : (rate ? rate.source : 'unpriced'),
        isRetry,
      });
    }

    let returnsByHistory = 0;
    for (const hl of histBulletLines) {
      if (RETURN_LINE_RE.test(hl) && RETURN_CTX_RE.test(hl)) returnsByHistory += 1;
    }
    const returns = Math.max(returnsByHistory, retryByNode);

    const estUsd = Number((estUsdSum || recordedUsd || 0).toFixed(4));
    const recUsdRounded = Number(recordedUsd.toFixed(4));
    const durationMin = seconds > 0 ? Number((seconds / 60).toFixed(1)) : 0;
    const engList = [...enginesSeen];

    const card = {
      id,
      num,
      title,
      status,
      assignee,
      epic,
      epicNum,
      contour,
      contourClass,
      laneClass,
      contourOwner,
      contourCode,
      contourLabel,
      stageChain,
      route,
      wave,
      labels,
      priority: fm.priority ? String(fm.priority) : 'medium',
      created: fm.created ? String(fm.created) : null,
      modified: fm.modified ? String(fm.modified) : (fm.created ? String(fm.created) : null),
      completedAt: fm.completedAt ? String(fm.completedAt) : null,
      isDone,
      doneOutsideDir,
      isGoalTag,
      laneLabel,
      goalLabel,
      forGoals,
      kind,
      fromCard,
      after,
      blocks: [],
      goalOf: [],
      children: [],
      descendants: [],
      linkedCards: [],
      fiveFields,
      checklist,
      kit,
      attempts: cardOwnedAttempts.length,
      returns,
      historyLines,
      resultPreview,
      tokens,
      cacheRead,
      outTokens,
      seconds,
      engines: engList,
      spend: {
        tokens,
        cacheRead,
        outTokens,
        seconds,
        estUsd,
        recordedUsd: recUsdRounded,
        durationMin,
        engines: engList,
      },
    };
    if (estUsd > 0) card.estUsd = estUsd;

    cards.push(card);
    rawRecords.push({ id, md });
  }

  // 4. Populate children, blocks, goalOf, descendants, and linkedCards
  const cardById = new Map(cards.map((c) => [c.id, c]));
  const mentionRe = /\bcard-(\d+)\b/gi;
  for (const rec of rawRecords) {
    const c = cardById.get(rec.id);
    if (!c) continue;
    const refs = new Set();
    mentionRe.lastIndex = 0;
    let m;
    while ((m = mentionRe.exec(rec.md)) !== null) {
      const target = 'card-' + m[1];
      if (target !== c.id && cardById.has(target)) refs.add(target);
    }
    c.linkedCards = [...refs].sort((a, b) => cardNumOf(a) - cardNumOf(b));
    if (c.fromCard && cardById.has(c.fromCard)) {
      cardById.get(c.fromCard).children.push(c.id);
    }
    for (const dep of c.after) {
      const target = cardById.get(dep);
      if (target && !target.blocks.includes(c.id)) {
        target.blocks.push(c.id);
      }
    }
  }
  for (const c of cards) {
    if (c.children.length > 1) {
      c.children.sort((a, b) => cardNumOf(a) - cardNumOf(b));
    }
    if (c.blocks.length > 1) {
      c.blocks.sort((a, b) => cardNumOf(a) - cardNumOf(b));
    }
  }

  // Index product goal cards by id and explicit goal:<slug> so for-goal:<slug> links bidirectionally
  const goalCardBySlug = new Map();
  for (const c of cards) {
    if (!c.isGoalTag) continue;
    goalCardBySlug.set(c.id, c.id);
    for (const l of c.labels || []) {
      const slug = extractGoalSlug(l);
      if (slug && !goalCardBySlug.has(slug)) goalCardBySlug.set(slug, c.id);
    }
  }

  // Optional project/goals/goal-map.json for archive done/ cards and subgoal hierarchy
  let goalMapCards = {};
  let goalMapSubgoals = {};
  try {
    const gmPath = path.join(projectRoot, 'project', 'goals', 'goal-map.json');
    if (fs.existsSync(gmPath)) {
      const gm = JSON.parse(fs.readFileSync(gmPath, 'utf8'));
      if (gm && typeof gm.cards === 'object' && gm.cards) goalMapCards = gm.cards;
      if (gm && typeof gm.subgoals === 'object' && gm.subgoals) goalMapSubgoals = gm.subgoals;
    }
  } catch { /* ignore malformed goal-map.json */ }

  const directForGoalKids = new Map();
  for (const c of cards) {
    const gSet = new Set();
    for (const fg of c.forGoals || []) {
      gSet.add(fg);
      const targetGoalId = goalCardBySlug.get(fg);
      if (targetGoalId && targetGoalId !== c.id) {
        gSet.add(targetGoalId);
        if (!directForGoalKids.has(targetGoalId)) directForGoalKids.set(targetGoalId, []);
        directForGoalKids.get(targetGoalId).push(c.id);
      }
    }
    // Walk fromCard ancestors to attach transitive children to ancestor product goals
    const seenAnc = new Set([c.id]);
    let cur = c.fromCard;
    while (cur && !seenAnc.has(cur)) {
      seenAnc.add(cur);
      const anc = cardById.get(cur);
      if (!anc) break;
      if (anc.isGoalTag) gSet.add(anc.id);
      cur = anc.fromCard;
    }
    // Subgoal label (e.g. goal-01) on a non-root task card links it to that product goal
    const isExplicitRootGoal = (c.labels || []).some((l) => {
      const low = String(l).trim().toLowerCase();
      return low === 'goal' || low === '#goal' || /^goal:/.test(low);
    }) || (c.kind && String(c.kind).trim().toLowerCase() === 'goal');
    if (!isExplicitRootGoal && c.goalLabel && /^goal-\d+/.test(c.goalLabel.toLowerCase())) {
      gSet.add(c.goalLabel.toLowerCase());
    }
    // Archive / registry fallback from project/goals/goal-map.json
    const mappedGoal = goalMapCards[c.id];
    if (mappedGoal) {
      const normMapped = String(mappedGoal).trim().toLowerCase();
      if (normMapped) gSet.add(normMapped);
    }
    // Propagate subgoals (e.g. program goal -> global goal)
    const subKeys = [c.id, ...(c.goalLabel ? [String(c.goalLabel).toLowerCase()] : []), ...gSet];
    for (const sk of subKeys) {
      const parentGoal = goalMapSubgoals[sk];
      if (parentGoal) {
        const normParent = String(parentGoal).trim().toLowerCase();
        if (normParent && normParent !== c.id) gSet.add(normParent);
      }
    }
    c.goalOf = [...gSet].sort();
  }

  for (const c of cards) {
    const visited = new Set([c.id]);
    const queue = [...c.children, ...(directForGoalKids.get(c.id) || [])];
    const desc = [];
    while (queue.length) {
      const nextId = queue.shift();
      if (!nextId || visited.has(nextId)) continue;
      visited.add(nextId);
      desc.push(nextId);
      const nextCard = cardById.get(nextId);
      if (nextCard) {
        for (const ch of nextCard.children) {
          if (!visited.has(ch)) queue.push(ch);
        }
        for (const ch of directForGoalKids.get(nextId) || []) {
          if (!visited.has(ch)) queue.push(ch);
        }
      }
    }
    desc.sort((a, b) => cardNumOf(a) - cardNumOf(b));
    c.descendants = desc;
  }

  cards.sort((a, b) => (b.num - a.num) || a.id.localeCompare(b.id));

  // 5. Directed cardLinks: from-card | after | ref (synthetic wave edges removed)
  const cardLinks = [];
  const edgeSeen = new Set();
  const pushEdge = (from, to, type) => {
    if (!from || !to || from === to) return;
    const key = from + '|' + to + '|' + type;
    if (edgeSeen.has(key)) return;
    edgeSeen.add(key);
    cardLinks.push({ from, to, type });
  };

  for (const c of cards) {
    if (c.fromCard && cardById.has(c.fromCard)) {
      pushEdge(c.fromCard, c.id, 'from-card');
    }
    for (const dep of c.after) {
      if (cardById.has(dep)) pushEdge(dep, c.id, 'after');
    }
    for (const ref of c.linkedCards) {
      pushEdge(c.id, ref, 'ref');
    }
  }

  // 6. Economy slices
  // 6a. byWave
  const waveMap = new Map();
  for (const c of cards) {
    const k = c.wave || 'unassigned';
    if (!waveMap.has(k)) {
      waveMap.set(k, {
        wave: k, cardsTotal: 0, cardsDone: 0, cardsActive: 0, cardsWithSpend: 0,
        attempts: 0, retries: 0, tokens: 0, cacheRead: 0, tokensWithCache: 0, seconds: 0, estUsd: 0, epics: {},
      });
    }
    const w = waveMap.get(k);
    w.cardsTotal += 1;
    if (c.isDone) w.cardsDone += 1;
    else w.cardsActive += 1;
    if (c.tokens > 0) w.cardsWithSpend += 1;
    w.attempts += c.attempts;
    w.retries += c.returns;
    w.tokens += c.tokens;
    w.cacheRead += c.cacheRead;
    if (c.cacheRead > 0) w.tokensWithCache += c.tokens;
    w.seconds += c.seconds;
    w.estUsd += c.estUsd || 0;
    w.epics[c.epic] = (w.epics[c.epic] || 0) + 1;
  }
  const byWave = [...waveMap.values()].map((w) => {
    const topEpicEntry = Object.entries(w.epics).sort((a, b) => b[1] - a[1])[0];
    return {
      wave: w.wave,
      cardsTotal: w.cardsTotal,
      cardsDone: w.cardsDone,
      cardsActive: w.cardsActive,
      cardsWithSpend: w.cardsWithSpend,
      attempts: w.attempts,
      retries: w.retries,
      tokens: w.tokens,
      cacheRead: w.cacheRead,
      seconds: w.seconds,
      estUsd: Number(w.estUsd.toFixed(4)),
      avgTokensPerCard: w.cardsWithSpend ? Math.round(w.tokens / w.cardsWithSpend) : null,
      avgUsdPerCard: w.cardsWithSpend ? Number((w.estUsd / w.cardsWithSpend).toFixed(4)) : null,
      cacheSharePct: w.tokensWithCache ? Number(((w.cacheRead / w.tokensWithCache) * 100).toFixed(1)) : null,
      completionPct: w.cardsTotal ? Math.round((w.cardsDone / w.cardsTotal) * 100) : 0,
      topEpic: topEpicEntry ? topEpicEntry[0] : '-',
    };
  }).sort((a, b) => {
    if (a.wave === 'unassigned') return 1;
    if (b.wave === 'unassigned') return -1;
    const na = parseInt(a.wave.replace(/\D/g, ''), 10) || 0;
    const nb = parseInt(b.wave.replace(/\D/g, ''), 10) || 0;
    return na - nb;
  });

  // 6b. byEpic
  const epicMap = new Map();
  for (const c of cards) {
    const k = c.epic || '(no epic)';
    if (!epicMap.has(k)) {
      epicMap.set(k, {
        epic: k, cardsTotal: 0, cardsDone: 0, cardsWithSpend: 0,
        attempts: 0, retries: 0, tokens: 0, cacheRead: 0, seconds: 0, estUsd: 0,
      });
    }
    const e = epicMap.get(k);
    e.cardsTotal += 1;
    if (c.isDone) e.cardsDone += 1;
    if (c.tokens > 0) e.cardsWithSpend += 1;
    e.attempts += c.attempts;
    e.retries += c.returns;
    e.tokens += c.tokens;
    e.cacheRead += c.cacheRead;
    e.seconds += c.seconds;
    e.estUsd += c.estUsd || 0;
  }
  const byEpic = [...epicMap.values()].map((e) => ({
    ...e,
    estUsd: Number(e.estUsd.toFixed(4)),
    avgTokensPerCard: e.cardsWithSpend ? Math.round(e.tokens / e.cardsWithSpend) : null,
    avgUsdPerCard: e.cardsWithSpend ? Number((e.estUsd / e.cardsWithSpend).toFixed(4)) : null,
    completionPct: e.cardsTotal ? Math.round((e.cardsDone / e.cardsTotal) * 100) : 0,
  })).sort((a, b) => b.tokens - a.tokens || b.cardsTotal - a.cardsTotal);

  // 6c. byNode
  const parsedByNode = new Map(groupAttempts(allAttempts, (a) => a.node).map((r) => [r.key, r]));
  const nodeKeys = [...new Set([...NODE_ORDER, ...parsedByNode.keys()])];
  const byNode = nodeKeys.filter((k) => parsedByNode.has(k)).map((k) => {
    const pt = parsedByNode.get(k);
    const known = Math.max(0, pt.attempts - pt.tokensUnknownAttempts);
    return {
      node: k,
      cards: pt.cards,
      attempts: pt.attempts,
      knownAttempts: known,
      tokensUnknown: pt.tokensUnknownAttempts,
      tokens: pt.tokens,
      cacheRead: pt.cacheRead,
      workTokens: pt.workTokens,
      cacheSharePct: pt.cacheSharePct,
      seconds: pt.seconds,
      avgSeconds: pt.avgSecondsPerAttempt,
      avgTokensPerCard: pt.avgTokensPerCard,
      avgTokensPerAttempt: pt.avgTokensPerAttempt,
      estUsd: pt.estUsd,
      avgUsdPerCard: pt.avgUsdPerCard,
      covTokPct: pt.covTokPct,
    };
  });

  // 6d. byEngine (anchored to spendData.economy.byEngine from tally.cjs)
  const officialEngines = (spendData.economy && spendData.economy.byEngine && spendData.economy.byEngine.columns) || {};
  const parsedByEngine = new Map(groupAttempts(allAttempts, (a) => a.engine).map((r) => [r.key, r]));
  const engineKeys = [...new Set([...Object.keys(officialEngines), ...parsedByEngine.keys()])];
  const byEngine = engineKeys.map((eng) => {
    const oe = officialEngines[eng] || null;
    const pe = parsedByEngine.get(eng) || null;
    const tokens = oe ? (oe.tokens || 0) : (pe ? pe.tokens : 0);
    const cacheRead = oe ? (oe.cacheRead || 0) : (pe ? pe.cacheRead : 0);
    const attempts = oe ? (oe.attempts || 0) : (pe ? pe.attempts : 0);
    const unknownTok = oe ? ((oe.unknown && oe.unknown.tokens) || 0) : (pe ? pe.tokensUnknownAttempts : 0);
    const known = Math.max(0, attempts - unknownTok);
    const seconds = oe ? (oe.seconds || 0) : (pe ? pe.seconds : 0);
    const withSeconds = oe ? (oe.withSeconds || 0) : (pe ? pe.secondsKnownAttempts : 0);
    const cardCount = oe ? (oe.cards || 0) : (pe ? pe.cards : 0);
    const recUsd = oe ? Number((oe.usd || 0).toFixed(4)) : (pe ? pe.recordedUsd : 0);
    const rate = lookup.findRate('', eng, null);
    const estUsd = pe && pe.estUsd > 0 && pe.tokens > 0 && tokens > 0
      ? Number((pe.estUsd * (tokens / pe.tokens)).toFixed(4))
      : Number(estimateCostUsd(tokens, cacheRead, null, rate).toFixed(4));
    const { plan, priceClass } = lookup.findPlan(eng, '');
    return {
      engine: eng,
      plan,
      priceClass,
      cards: cardCount,
      attempts,
      knownAttempts: known,
      tokensUnknown: unknownTok,
      tokens,
      cacheRead,
      cacheSharePct: tokens && cacheRead ? Number(((cacheRead / tokens) * 100).toFixed(1)) : null,
      seconds,
      withSeconds,
      avgSeconds: withSeconds ? Math.round(seconds / withSeconds) : null,
      avgTokensPerAttempt: known && tokens ? Math.round(tokens / known) : null,
      recordedUsd: recUsd,
      estUsd,
      covTokPct: attempts ? Number(((known / attempts) * 100).toFixed(1)) : null,
    };
  }).sort((a, b) => b.tokens - a.tokens || b.attempts - a.attempts);

  // 6e. byPlan
  const planMap = new Map();
  for (const e of byEngine) {
    const k = e.plan;
    if (!planMap.has(k)) {
      planMap.set(k, {
        plan: k, priceClass: e.priceClass, engines: [], cards: 0, attempts: 0,
        tokens: 0, cacheRead: 0, seconds: 0, estUsd: 0, modelsInRegistry: 0,
      });
    }
    const p = planMap.get(k);
    if (!p.engines.includes(e.engine)) p.engines.push(e.engine);
    p.cards += e.cards;
    p.attempts += e.attempts;
    p.tokens += e.tokens;
    p.cacheRead += e.cacheRead;
    p.seconds += e.seconds;
    p.estUsd += e.estUsd;
  }
  for (const m of modelsCfg.models || []) {
    const k = (m.plan && m.plan !== 'unknown') ? m.plan : 'Unassigned plan';
    if (!planMap.has(k)) {
      planMap.set(k, {
        plan: k, priceClass: m.price_class || 'unknown', engines: m.engine ? [canon(m.engine)] : [],
        cards: 0, attempts: 0, tokens: 0, cacheRead: 0, seconds: 0, estUsd: 0, modelsInRegistry: 0,
      });
    }
    const p = planMap.get(k);
    p.modelsInRegistry += 1;
    const engTag = m.engine ? canon(m.engine) : null;
    if (engTag && !p.engines.includes(engTag)) p.engines.push(engTag);
  }
  const byPlan = [...planMap.values()].map((p) => ({
    ...p,
    estUsd: Number(p.estUsd.toFixed(4)),
    cacheSharePct: p.tokens ? Number(((p.cacheRead / p.tokens) * 100).toFixed(1)) : null,
  })).sort((a, b) => b.tokens - a.tokens || b.modelsInRegistry - a.modelsInRegistry);

  // 6f. byContourClass (4 v2.0 contour classes) & byContour / byRoute (v2.0 contours, zero legacy route-0..8)
  const contourClassMap = new Map();
  for (const clsId of CONTOUR_CLASS_ORDER) {
    const meta = CONTOUR_CLASSES[clsId];
    contourClassMap.set(clsId, {
      contourClass: clsId,
      laneClass: meta.laneClass,
      label: meta.label,
      epics: meta.epics,
      owners: meta.owners,
      cardsTotal: 0,
      cardsDone: 0,
      cardsActive: 0,
      cardsWithSpend: 0,
      attempts: 0,
      returns: 0,
      tokens: 0,
      cacheRead: 0,
      seconds: 0,
      estUsd: 0,
    });
  }
  const contourMap = new Map();
  for (const c of cards) {
    const clsKey = c.contourClass || 'unassigned';
    if (!contourClassMap.has(clsKey)) {
      contourClassMap.set(clsKey, {
        contourClass: clsKey,
        laneClass: 'unassigned',
        label: 'Unassigned',
        epics: [],
        owners: [],
        cardsTotal: 0,
        cardsDone: 0,
        cardsActive: 0,
        cardsWithSpend: 0,
        attempts: 0,
        returns: 0,
        tokens: 0,
        cacheRead: 0,
        seconds: 0,
        estUsd: 0,
      });
    }
    const cc = contourClassMap.get(clsKey);
    cc.cardsTotal += 1;
    if (c.isDone) cc.cardsDone += 1;
    else cc.cardsActive += 1;
    if (c.tokens > 0) cc.cardsWithSpend += 1;
    cc.attempts += c.attempts;
    cc.returns += c.returns;
    cc.tokens += c.tokens;
    cc.cacheRead += c.cacheRead;
    cc.seconds += c.seconds;
    cc.estUsd += c.estUsd || 0;

    const k = c.contour || 'unassigned';
    if (!contourMap.has(k)) {
      const bDef = boardsByNum.get(c.epicNum) || null;
      contourMap.set(k, {
        contour: k,
        route: k,
        epicNum: c.epicNum || null,
        code: bDef ? bDef.code : null,
        owner: bDef ? bDef.owner : null,
        laneClass: c.laneClass || 'unassigned',
        contourClass: clsKey,
        label: c.contourLabel || k,
        cardsTotal: 0,
        cardsDone: 0,
        cardsWithSpend: 0,
        attempts: 0,
        returns: 0,
        tokens: 0,
        cacheRead: 0,
        seconds: 0,
        estUsd: 0,
      });
    }
    const r = contourMap.get(k);
    r.cardsTotal += 1;
    if (c.isDone) r.cardsDone += 1;
    if (c.tokens > 0) r.cardsWithSpend += 1;
    r.attempts += c.attempts;
    r.returns += c.returns;
    r.tokens += c.tokens;
    r.cacheRead += c.cacheRead;
    r.seconds += c.seconds;
    r.estUsd += c.estUsd || 0;
  }

  const byContourClass = [...contourClassMap.values()].map((cc) => ({
    ...cc,
    estUsd: Number(cc.estUsd.toFixed(4)),
    avgTokensPerCard: cc.cardsWithSpend ? Math.round(cc.tokens / cc.cardsWithSpend) : null,
    avgUsdPerCard: cc.cardsWithSpend ? Number((cc.estUsd / cc.cardsWithSpend).toFixed(4)) : null,
    avgAttemptsPerCard: cc.cardsWithSpend ? Number((cc.attempts / cc.cardsWithSpend).toFixed(2)) : null,
    returnRatePct: cc.attempts ? Number(((cc.returns / cc.attempts) * 100).toFixed(1)) : 0,
    completionPct: cc.cardsTotal ? Math.round((cc.cardsDone / cc.cardsTotal) * 100) : 0,
  }));

  const byContour = [...contourMap.values()].map((r) => ({
    ...r,
    estUsd: Number(r.estUsd.toFixed(4)),
    avgTokensPerCard: r.cardsWithSpend ? Math.round(r.tokens / r.cardsWithSpend) : null,
    avgUsdPerCard: r.cardsWithSpend ? Number((r.estUsd / r.cardsWithSpend).toFixed(4)) : null,
    avgAttemptsPerCard: r.cardsWithSpend ? Number((r.attempts / r.cardsWithSpend).toFixed(2)) : null,
    returnRatePct: r.attempts ? Number(((r.returns / r.attempts) * 100).toFixed(1)) : 0,
  })).sort((a, b) => b.tokens - a.tokens || b.cardsTotal - a.cardsTotal);

  const byRoute = byContour;

  // 6g. byRole (from resource-timeline.summary.json)
  const byRole = [];
  const lowerNodes = new Set(NODE_ORDER.map((n) => n.toLowerCase()));
  for (const [resId, r] of Object.entries(rtSummary.resources || {})) {
    if (!r || r.kind !== 'role') continue;
    const roleName = resId.replace(/^role:/, '');
    const roleCards = (r.cards || []).map((code) => cardById.get(String(code).toLowerCase())).filter(Boolean);
    const exactTokens = roleCards.reduce((s, c) => s + (c.tokens || 0), 0);
    const exactUsd = roleCards.reduce((s, c) => s + (c.estUsd || 0), 0);
    const spentCards = roleCards.filter((c) => c.tokens > 0).length;
    const avgTok = r.avg_tokens != null ? Math.round(r.avg_tokens) : (spentCards ? Math.round(exactTokens / spentCards) : null);
    const totalTokEst = exactTokens > 0 ? exactTokens : (avgTok != null ? avgTok * (r.total_cards || 0) : 0);
    const totalUsdEst = exactUsd > 0
      ? Number(exactUsd.toFixed(4))
      : Number(estimateCostUsd(totalTokEst, Math.round(totalTokEst * 0.78), null, DEFAULT_PROXY_RATE).toFixed(4));
    const okRate = r.total_cards ? Math.round(((r.first_try_ok || 0) / r.total_cards) * 100) : null;
    byRole.push({
      role: roleName,
      isNode: /node/i.test(roleName) || lowerNodes.has(roleName.toLowerCase()),
      cards: r.total_cards || 0,
      cardsWithSpend: spentCards,
      firstTryOk: r.first_try_ok || 0,
      okRatePct: okRate,
      retries: r.retries || 0,
      failures: r.failures || 0,
      avgTokens: avgTok,
      tokens: totalTokEst,
      tokensExact: exactTokens > 0,
      estUsd: totalUsdEst,
      avgDurationS: r.avg_duration_s != null ? Math.round(r.avg_duration_s) : null,
      goals: r.goals || [],
      lastUsed: r.last_used_ts ? String(r.last_used_ts).slice(0, 10) : '-',
    });
  }
  byRole.sort((a, b) => b.tokens - a.tokens || b.cards - a.cards);

  // 6h. Ledgers (kept separate from card-level totals)
  const ledgerModels = readLedgerModels(root, canon, lookup);
  const ledgerTotalTokens = ledgerModels.reduce((s, m) => s + m.totalTokens, 0);
  const ledgerTotalUsd = Number(ledgerModels.reduce((s, m) => s + m.estUsd, 0).toFixed(2));
  const ledgerTotalCalls = ledgerModels.reduce((s, m) => s + m.calls, 0);

  // 6i. Time trends & top cards
  const byWeek = groupAttempts(allAttempts, (a) => weekStart(a.date), (a, b) => a.key.localeCompare(b.key))
    .filter((w) => /^\d{4}-\d{2}-\d{2}$/.test(w.key));
  const byMonth = groupAttempts(allAttempts, (a) => a.month, (a, b) => a.key.localeCompare(b.key))
    .filter((m) => /^\d{4}-\d{2}$/.test(m.key));

  const sortedSpent = cards.filter((c) => c.tokens > 0).sort((a, b) => b.tokens - a.tokens);
  const topCards = sortedSpent.slice(0, 12).map((c) => ({
    code: c.id,
    title: c.title,
    epic: c.epic,
    epicNum: c.epicNum,
    contour: c.contour,
    contourClass: c.contourClass,
    contourLabel: c.contourLabel,
    wave: c.wave || 'unassigned',
    route: c.contour,
    attempts: c.attempts,
    returns: c.returns,
    tokens: c.tokens,
    cacheRead: c.cacheRead,
    seconds: c.seconds,
    estUsd: c.estUsd || 0,
  }));

  // 6j. Totals
  const totalTokens = byEngine.reduce((s, e) => s + e.tokens, 0);
  const totalAttempts = byEngine.reduce((s, e) => s + e.attempts, 0);
  const totalTokensUnknown = byEngine.reduce((s, e) => s + e.tokensUnknown, 0);
  const totalSeconds = byEngine.reduce((s, e) => s + e.seconds, 0);
  const totalWithSeconds = byEngine.reduce((s, e) => s + e.withSeconds, 0);
  const totalSecondsUnknown = Math.max(0, totalAttempts - totalWithSeconds);
  const totalEstUsd = Number(byEngine.reduce((s, e) => s + e.estUsd, 0).toFixed(2));
  const totalRecordedUsd = Number(byEngine.reduce((s, e) => s + e.recordedUsd, 0).toFixed(4));
  const totalCacheRead = byNode.reduce((s, n) => s + n.cacheRead, 0);
  const totalTokensWithCache = byNode.reduce((s, n) => s + (n.cacheRead + n.workTokens), 0);
  const totalWorkTokens = Math.max(0, totalTokensWithCache - totalCacheRead);

  const cardsTotal = cards.length;
  const cardsDone = cards.filter((c) => c.isDone).length;
  const cardsDoneOutsideDir = cards.filter((c) => c.doneOutsideDir).length;
  const cardsActive = cardsTotal - cardsDone;
  const cardsWithSpend = cards.filter((c) => c.tokens > 0).length;
  const cardsWorked = cards.filter((c) => c.status !== 'backlog').length;
  const blindSpots = cards.filter((c) => c.attempts === 0 && c.status !== 'backlog').length;
  const totalRetries = allAttempts.filter((a) => a.isRetry).length;
  const retryTokens = allAttempts.filter((a) => a.isRetry).reduce((s, a) => s + (a.tokens || 0), 0);
  const attemptsTokensSum = allAttempts.reduce((s, a) => s + (a.tokens || 0), 0);

  const top10PctCount = sortedSpent.length ? Math.max(1, Math.ceil(sortedSpent.length * 0.1)) : 0;
  const top10PctTokens = sortedSpent.slice(0, top10PctCount).reduce((s, c) => s + c.tokens, 0);
  const top10PctSumBase = sortedSpent.reduce((s, c) => s + c.tokens, 0);

  const rawCoverage = spendData.economy && spendData.economy.coverage
    ? spendData.economy.coverage
    : null;
  const coverage = rawCoverage
    ? {
        ...rawCoverage,
        cardsTotal,
        cardsDone,
        cardsWorked,
        cardsDoneOutsideDir,
        spendCorpusCardsTotal: rawCoverage.cardsTotal,
      }
    : {
        cardsTotal,
        cardsDone,
        cardsWorked,
        cardsDoneOutsideDir,
        cardsWithAttempts: cards.filter((c) => c.attempts > 0).length,
        attemptsTotal: totalAttempts,
        attemptsWithSeconds: totalWithSeconds,
        attemptsWithCacheRead: 0,
        attemptsCacheReadUnknown: 0,
        attemptsTokensUnknown: totalTokensUnknown,
        blindSpotCount: blindSpots,
        attemptsWithService: 0,
      };

  const economy = {
    generatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    totals: {
      cardsTotal,
      cardsDone,
      cardsDoneOutsideDir,
      cardsActive,
      cardsWorked,
      cardsWithSpend,
      blindSpots,
      attemptsTotal: totalAttempts,
      attemptsKnownTokens: Math.max(0, totalAttempts - totalTokensUnknown),
      attemptsUnknownTokens: totalTokensUnknown,
      tokensTotal: totalTokens,
      cacheReadTokens: totalCacheRead,
      workTokens: totalWorkTokens,
      tokensWithCache: totalTokensWithCache,
      cacheSharePct: totalTokensWithCache ? Number(((totalCacheRead / totalTokensWithCache) * 100).toFixed(1)) : 0,
      tariffUsdEst: totalEstUsd,
      recordedUsd: totalRecordedUsd,
      secondsTotal: totalSeconds,
      hoursTotal: Number((totalSeconds / 3600).toFixed(1)),
      avgTokensPerCard: cardsWithSpend ? Math.round(totalTokens / cardsWithSpend) : 0,
      avgUsdPerCard: cardsWithSpend ? Number((totalEstUsd / cardsWithSpend).toFixed(3)) : 0,
      avgTokensPerAttempt: (totalAttempts - totalTokensUnknown) ? Math.round(totalTokens / (totalAttempts - totalTokensUnknown)) : 0,
      avgSecondsPerAttempt: (totalAttempts - totalSecondsUnknown) ? Math.round(totalSeconds / (totalAttempts - totalSecondsUnknown)) : 0,
      covTokCardsPct: cardsWorked ? Number(((cardsWithSpend / cardsWorked) * 100).toFixed(1)) : 0,
      covTokAttemptsPct: totalAttempts ? Number((((totalAttempts - totalTokensUnknown) / totalAttempts) * 100).toFixed(1)) : 0,
      covTimeAttemptsPct: totalAttempts ? Number((((totalAttempts - totalSecondsUnknown) / totalAttempts) * 100).toFixed(1)) : 0,
      retriesTotal: totalRetries,
      retryTokens,
      retrySharePct: attemptsTokensSum ? Number(((retryTokens / attemptsTokensSum) * 100).toFixed(1)) : 0,
      paretoTop10PctShare: top10PctSumBase ? Number(((top10PctTokens / top10PctSumBase) * 100).toFixed(1)) : 0,
      paretoTop10Count: top10PctCount,
      modelsInRegistry: (modelsCfg.models || []).length,
      providersInRegistry: Object.keys(modelsCfg.api_providers || {}).length,
      providersList: Object.keys(modelsCfg.api_providers || {}),
      tariffModelsLoaded: Object.keys(tariffRates).length,
      ledgerCalls: ledgerTotalCalls,
      ledgerTokens: ledgerTotalTokens,
      ledgerUsdEst: ledgerTotalUsd,
      rtRecords: rtSummary.total_records || 0,
      rtUnknownCalls: rtSummary.unknown_calls || 0,
      rtDedupDropped: rtSummary.dedup_dropped || 0,
    },
    byWave,
    byEpic,
    byNode,
    byEngine,
    byPlan,
    byContourClass,
    byContour,
    byRoute,
    byRole,
    ledgerModels,
    byWeek,
    byMonth,
    topCards,
    autoVision,
    coverage,
    byService: spendData.economy ? spendData.economy.byService : [],
    malformed: spendData.economy ? spendData.economy.malformed : [],
    cycleSpend: spendData.economy ? spendData.economy.cycleSpend : null,
    notes: {
      tariffDisclaimer: 'Tariff USD is an API-equivalent factual estimate (sec. 3), never a preset budget or spending cap.',
      separationRule: 'Card-level spend (tally/attempts) and per-call ledgers (calls.jsonl) are kept separate and never summed to avoid double-counting.',
    },
  };

  const summary = buildSummary(cards, economy);
  const waves = buildWavesList(cards, economy, wavesRaw);
  const routes = buildRoutesList(cards, boardsCfg, routesCatalog, economy);
  const contours = {
    contractVersion: (boardsCfg && boardsCfg.contract_version) || '2.0',
    stageModel: (boardsCfg && boardsCfg.stage_model) || 'stage:executor',
    classes: byContourClass,
    items: routes,
  };

  return {
    cards,
    cardLinks,
    summary,
    waves,
    routes,
    contours,
    economy,
  };
}

module.exports = {
  collectBoardEconomy,
  loadBoardsConfig,
  buildEpicLaneSet,
  isLaneLabel,
  isProductGoalLabel,
  extractGoalSlug,
  extractForGoals,
};
