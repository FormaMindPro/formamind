'use strict';

/**
 * The economy and the spend for the dashboard: the whole corpus (the fields without tokens) and the slices by engines.
 * `spend-views.cjs` does the counting; here - the instruction weight from the adapter and the reading of `tally.cjs` (routes, engines).
 */

const fs = require('fs');
const path = require('path');
const { boardDir } = require('../lib/card.cjs');
const engines = require('../lib/engines.cjs');
const { spendViews } = require('./spend-views.cjs');
const { buildSpeed, buildSummary } = require('./speed.cjs');
const { epicNumFromString, contourClassOf, contourIdOf } = require('./routes.cjs');
const { message: coreMessage } = require('../../i18n/index.cjs');

const NO_ROUTE = coreMessage('tally.routes.no_route', undefined, 'en');
const isCycle = (z) => Boolean(z && z.scope === 'cycle');

function emptyRouteRow(key) {
  return {
    key, cards: 0, attempts: 0, tokens: 0, tokensUnknown: 0, cacheRead: 0, cacheUnknown: 0,
    seconds: 0, secondsUnknown: 0, turns: 0, returns: 0, prepTokens: 0, prepNodes: 'Spec+Kit',
  };
}

/** In-memory contour/wave spend breakdown for one engine (v2.0 contours, no legacy route-0..8/over-1..4). */
function byRouteFromCards(cards, engine) {
  const tables = { contour: {}, contourClass: {}, route: {}, seg: {}, wave: {} };
  for (const c of cards) {
    const rawLabels = Array.isArray(c.labels) ? c.labels : [];
    if (rawLabels.includes('demo')) continue;
    const attempts = (engine ? c.attempts.filter((z) => z.engine === engine) : c.attempts).filter((z) => !isCycle(z));
    if (engine && !attempts.length) continue;
    const byNode = {};
    for (const z of attempts) {
      const node = z.node || 'unknown';
      const v = byNode[node] || (byNode[node] = {
        attempts: 0, tokens: 0, tokensUnknown: 0, cacheRead: 0, cacheUnknown: 0,
        seconds: 0, secondsUnknown: 0, turns: 0,
      });
      v.attempts += 1;
      if (z.tokensUnknown) v.tokensUnknown += 1;
      else if (typeof z.tokens === 'number') v.tokens += z.tokens;
      if (z.cacheReadUnknown) v.cacheUnknown += 1;
      else if (typeof z.cacheRead === 'number') v.cacheRead += z.cacheRead;
      if (z.secondsUnknown) v.secondsUnknown += 1;
      else if (typeof z.seconds === 'number') v.seconds += z.seconds;
      if (typeof z.turns === 'number') v.turns += z.turns;
    }
    if (engine && !Object.keys(byNode).length) continue;
    const epicNum = epicNumFromString(c.epic)
      || epicNumFromString(rawLabels.find((l) => /^(?:goal|lane)-[a-z]+$/i.test(l)));
    const contourKey = epicNum ? contourIdOf(epicNum) : NO_ROUTE;
    const clsKey = epicNum ? contourClassOf(epicNum) : NO_ROUTE;
    const prep = epicNum === 3 ? ['Spec', 'Plumb']
      : (epicNum === 8 ? ['Spec'] : (epicNum === 9 ? ['Intent'] : ['Spec', 'Kit']));
    const prepLabel = prep.join('+');
    const executor = epicNum === 3 ? 'Kit'
      : (epicNum === 8 ? 'Plumb' : (epicNum === 9 ? 'Intent' : 'Run'));
    const keys = [
      ['contour', contourKey],
      ['contourClass', clsKey],
      ['route', contourKey],
    ];
    for (const l of rawLabels) {
      const k = /^(seg|wave)-\d+$/.exec(l);
      if (k) keys.push([k[1], l]);
    }
    for (const [table, key] of keys) {
      const row = tables[table][key] || (tables[table][key] = emptyRouteRow(key));
      if (table === 'contour' || table === 'route') row.prepNodes = prepLabel;
      row.cards += 1;
      for (const [node, v] of Object.entries(byNode)) {
        row.attempts += v.attempts;
        row.tokens += v.tokens;
        row.tokensUnknown += v.tokensUnknown;
        row.cacheRead += v.cacheRead;
        row.cacheUnknown += v.cacheUnknown;
        row.seconds += v.seconds;
        row.secondsUnknown += v.secondsUnknown;
        row.turns += v.turns;
        if (prep.includes(node)) row.prepTokens += v.tokens;
        if (node === executor) row.returns += Math.max(0, v.attempts - 1);
      }
    }
  }
  const order = (a, b) => (a.key === NO_ROUTE) - (b.key === NO_ROUTE)
    || a.key.localeCompare(b.key, 'en', { numeric: true });
  const out = {};
  for (const [name, rows] of Object.entries(tables)) {
    out[name] = Object.values(rows).sort(order).map((r) => ({
      ...r, prepShare: r.tokens ? Math.round((r.prepTokens / r.tokens) * 100) : null,
    }));
  }
  return out;
}

/**
 * The instruction weight from the adapter. No adapter or weight field - the 'unknown' value, not null and not 0
 * (`weightKnown` - whether the steps can be counted).
 */
function weightContext(projectRoot) {
  const weightOf = engines.first(projectRoot, 'instructionWeight');
  const stepsOf = engines.first(projectRoot, 'stepsFromCacheRead');
  const instrWeight = weightOf ? weightOf() : null;
  return {
    instrWeight,
    stepsOf,
    weightKnown: instrWeight !== null && !!stepsOf,
    stepWeight: (node) => ((instrWeight && instrWeight.byNode) || {})[node],
  };
}

/** The slice by route tags for one engine; `tally.cjs` unreadable - `null`. */
function readByRoute(projectRoot, engine) {
  try {
    return require('../tally.cjs').byRoute([boardDir(projectRoot)], engine, engines.canonicalTag(projectRoot));
  } catch { return null; } // no parse - the tab will show "no data", not zero
}

/** The adapters' call ledgers: { the engine's canonical tag: [records] } from <the adapter's directory>/.ledger/calls.jsonl; a missing file or a broken line - skipped. */
function readLedgers(projectRoot, canon) {
  const out = {};
  for (const a of engines.loadAdapters(projectRoot)) {
    const tag = canon(a.spendTag || a.engine || engines.idOf(a));
    let text = '';
    try { text = fs.readFileSync(path.join(projectRoot, a.dir, '.ledger', 'calls.jsonl'), 'utf8'); } catch { continue; }
    const list = out[tag] || (out[tag] = []);
    for (const l of text.split(String.fromCharCode(10))) { if (!l.trim()) continue; try { list.push(JSON.parse(l)); } catch {} }
  }
  return out;
}

/** The accepted cards - the files of `done/` (no directory - 0). */
function countAccepted(projectRoot) {
  try {
    return fs.readdirSync(path.join(boardDir(projectRoot), 'done')).filter((f) => f.endsWith('.md')).length;
  } catch { return 0; } // no done/ - no accepted cards
}

/**
 * The slice by engines: a column per tag, the tokens of different engines are not summed. The common row - only
 * the common fields: attempts, time, accepted cards.
 */
/** The project's engines by the adapters (`engines.engineTags`). */
const adapterEngines = (projectRoot) => engines.engineTags(projectRoot);

function readByEngine(projectRoot) {
  try {
    const t = require('../tally.cjs').tally([boardDir(projectRoot)], engines.canonicalTag(projectRoot));
    const columns = { ...t.byEngine };
    // An engine with an adapter gets its column from the engine's folder itself, even without a single spend line.
    for (const { tag, aliases } of adapterEngines(projectRoot)) {
      if (aliases.some((x) => x in columns)) continue;
      columns[tag] = { attempts: 0, tokens: 0, cacheRead: 0, withCacheRead: 0, seconds: 0, withSeconds: 0, usd: 0, cards: 0, unknown: require('../economy.cjs').unknownCount(require('../economy.cjs').emptyAcc()) };
    }
    const keys = Object.keys(columns).sort((a, b) => (a === 'untagged') - (b === 'untagged') || a.localeCompare(b));
    const common = { attempts: 0, seconds: 0, withSeconds: 0, secondsUnknown: 0, accepted: countAccepted(projectRoot) };
    for (const k of keys) {
      const v = columns[k];
      common.attempts += v.attempts; common.seconds += v.seconds;
      common.withSeconds += v.withSeconds; common.secondsUnknown += v.unknown.duration_s;
    }
    return { keys, columns, common };
  } catch { return null; } // no parse - the tab will show "no data"
}

/** The cards holding only one engine's card-owned attempts (cycle-scoped spend excluded; tokens and money re-counted). */
function cardsOfEngine(cards, engine) {
  return cards.map((c) => {
    const a = c.attempts.filter((z) => z.engine === engine && !isCycle(z));
    return { ...c, attempts: a, tokensTotal: a.reduce((s, z) => s + (z.tokens || 0), 0), costUsdTotal: a.reduce((s, z) => s + z.costUsd, 0) };
  });
}

/** Shared Core cycle-close overhead aggregated separately from card-owned spend. */
function cycleSpendSummary(cards) {
  const out = { attempts: 0, tokens: 0, tokensUnknown: 0, cacheRead: 0, seconds: 0, byEngine: {} };
  for (const c of cards) {
    for (const z of c.attempts) {
      if (!isCycle(z)) continue;
      const eng = z.engine || 'untagged';
      const bucket = out.byEngine[eng] || (out.byEngine[eng] = { attempts: 0, tokens: 0, tokensUnknown: 0, cacheRead: 0, seconds: 0 });
      out.attempts += 1;
      bucket.attempts += 1;
      if (z.tokensUnknown) {
        out.tokensUnknown += 1;
        bucket.tokensUnknown += 1;
      } else if (typeof z.tokens === 'number') {
        out.tokens += z.tokens;
        bucket.tokens += z.tokens;
      }
      if (typeof z.cacheRead === 'number') {
        out.cacheRead += z.cacheRead;
        bucket.cacheRead += z.cacheRead;
      }
      if (typeof z.seconds === 'number') {
        out.seconds += z.seconds;
        bucket.seconds += z.seconds;
      }
    }
  }
  return out;
}

/** The token slices - per engine: the corpus token fields are summed across engines and are not shown on the tab. */
function engineViews(projectRoot, cards, w) {
  const out = {};
  const seen = new Set(cards.flatMap((c) => c.attempts.map((z) => z.engine)));
  for (const { tag, aliases } of adapterEngines(projectRoot)) if (!aliases.some((x) => seen.has(x))) seen.add(tag);
  for (const k of seen) {
    const v = spendViews(cardsOfEngine(cards, k), w);
    out[k] = {
      byNode: v.byNode, totals: v.economy.totals, coverage: v.economy.coverage,
      topCards: v.economy.topCards, byDate: v.economy.byDate, efficiency: v.economy.efficiency,
      byRoute: byRouteFromCards(cards, k),
    };
  }
  return out;
}

/**
 * The spend: the corpus's `byNode` and `economy` - only the fields without tokens (the coverage, the services, the
 * blind spots, the malformed lines) - plus `economy.byEngine` and `economy.engines[tag]`.
 */
function buildSpend(projectRoot, rawCards) {
  // The aliases of one engine's tag fold into one column; the spend lines in the cards are not rewritten.
  const canon = engines.canonicalTag(projectRoot);
  const cards = rawCards.map((c) => ({ ...c, attempts: c.attempts.map((z) => ({ ...z, engine: canon(z.engine) })) }));
  const cardOwnedCards = cards.map((c) => {
    const own = c.attempts.filter((z) => !isCycle(z));
    return { ...c, attempts: own, tokensTotal: own.reduce((s, z) => s + (z.tokens || 0), 0), costUsdTotal: own.reduce((s, z) => s + z.costUsd, 0) };
  });
  const w = weightContext(projectRoot);
  const corpus = spendViews(cardOwnedCards.map((c) => ({ ...c, tokensTotal: 0 })), w);
  const byNode = corpus.byNode.map((n) => ({
    node: n.node, costUsdTotal: n.costUsdTotal, attemptCount: n.attemptCount,
    externalAttemptCount: n.externalAttemptCount, cardCount: n.cardCount,
    secondsTotal: n.secondsTotal, withSeconds: n.withSeconds, avgSeconds: n.avgSeconds,
  }));
  const economy = corpus.economy;
  for (const k of ['totals', 'topCards', 'byDate', 'efficiency']) delete economy[k];
  economy.byEngine = readByEngine(projectRoot);
  economy.engines = engineViews(projectRoot, cardOwnedCards, w);
  economy.cycleSpend = cycleSpendSummary(cards);
  // The speed and the efficiency per engines, and the model/effort per nodes from the adapter's contract (`nodeModels`) - for each engine.
  const tables = engines.nodeModelTables(projectRoot);
  // An attempt's model - by the node-model table of its engine's adapter; no table or the node absent from it - `unknown` in the slice.
  const modelOf = (engine, node) => {
    const t = tables.find((x) => canon(x.tag) === engine);
    const row = t && t.nodeModels && t.nodeModels[node];
    return row && typeof row.model === 'string' ? row.model : null;
  };
  economy.speed = buildSpeed(cardOwnedCards, adapterEngines(projectRoot).filter((e) => !e.aliases.some((x) => cardOwnedCards.some((c) => c.attempts.some((z) => z.engine === x)))).map((e) => e.tag), modelOf);
  economy.speed.summary = buildSummary(cardOwnedCards, readLedgers(projectRoot, canon), adapterEngines(projectRoot).map((e) => e.tag));
  economy.nodeModels = tables.map(({ tag, nodeModels }) => ({ tag, nodes: nodeModels }));
  return { byNode, economy };
}

module.exports = { buildSpend };
