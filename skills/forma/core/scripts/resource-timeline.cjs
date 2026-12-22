#!/usr/bin/env node
'use strict';

/**
 * resource-timeline.cjs - 0-token chronological ledger of every resource (model, provider,
 * engine, role) across completed Run cards, ledgers, Plumb events, and Kit role deltas.
 *
 * Primary input for Epic 2 (Archivist -> experience docs) and Epic 1 (Broker -> model selection).
 * Outputs:
 *   .forma/living/resource-timeline.jsonl         (90-day rolling event log, atomic rename)
 *   .forma/living/resource-timeline.summary.json  (all-time per-resource aggregates)
 *
 * Usage:
 *   node .forma/scripts/resource-timeline.cjs [--root <dir>] [--write] [--json]
 *
 * Pure ASCII (prohibition 19). Clean zone: no project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { cardFiles, field, zone } = require('../dashboard/lib/card.cjs');
const { linksOf, roleCardIndex, boardNumberOf, shortCardId } = require('../board/checks/board-links.cjs');

const TIMELINE_REL = path.join('.forma', 'living', 'resource-timeline.jsonl');
const SUMMARY_REL = path.join('.forma', 'living', 'resource-timeline.summary.json');
const NINETY_DAYS_MS = 90 * 24 * 3600 * 1000;

const SPEND_LINE_RE = /^\s*-\s*`([A-Za-z]+)`\s*,\s*(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}))?\s*:(.*?)(?:\s+[-\u2014]+\s+(.*))?$/;
const TOKENS_RE = /\b(\d+|unknown)\s+tokens\b/i;
const CACHE_RE = /\((\d+|unknown)\s+cache-read\)/i;
const OUT_RE = /\b(\d+|unknown)\s+out\b/i;
const DUR_RE = /\b(\d+(?:\.\d+)?|unknown)\s+s\b/i;
const ID_TICK_RE = /`([A-Za-z0-9._:-]{6,})`/g;
const ROLE_UNIT_RE = /^\s*(?:[-*+]\s*)?Role\s*:\s*`?([a-z0-9][a-z0-9_-]*(?:\.[a-z0-9_-]+)*)`?/im;
const MODEL_TAG_RE = /\bmodel:\s*([^\s,;`]+)/i;
const ENGINE_TAG_RE = /\b([a-z0-9_-]+):\s/i;

function numOrNull(token) {
  if (token == null || String(token).toLowerCase() === 'unknown') return null;
  const n = Number(token);
  return Number.isFinite(n) ? n : null;
}

function sha1Short(s) {
  return crypto.createHash('sha1').update(String(s || '')).digest('hex').slice(0, 16);
}

function atomicWrite(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = filePath + '.tmp.' + process.pid + '.' + Date.now();
  fs.writeFileSync(tmp, content, 'utf8');
  fs.renameSync(tmp, filePath);
}

function parseCardHistoryEvents(cid, cardMeta, text, roleIdx) {
  const hist = zone(text, 'history') || '';
  const kit = zone(text, 'kit') || '';
  const roleMatch = kit.match(ROLE_UNIT_RE);
  const cardRole = roleMatch ? roleMatch[1] : null;
  const roleInfo = cardRole ? (roleIdx.get(cardRole) || null) : null;
  const hasKitReturn = /^\s*-\s*`Kit`.*return/im.test(hist);
  const out = [];
  let runAttempt = 0;

  for (const line of hist.split(/\r?\n/)) {
    const m = line.match(SPEND_LINE_RE);
    if (!m) continue;
    const node = m[1];
    const date = m[2];
    const hhmm = m[3] || '00:00';
    const meta = m[4] || '';
    const desc = m[5] || '';
    if (!/tokens|attempt|stage\s+exec/i.test(meta)) continue;

    const tk = (meta.match(TOKENS_RE) || [])[1];
    const cc = (meta.match(CACHE_RE) || [])[1];
    const ot = (meta.match(OUT_RE) || [])[1];
    const dr = (meta.match(DUR_RE) || [])[1];
    const tokensIn = numOrNull(tk);
    const tokensCache = numOrNull(cc);
    const tokensOut = numOrNull(ot);
    const durationS = numOrNull(dr);

    const unknown = [];
    if (tokensIn === null) unknown.push('tokens_in');
    if (tokensCache === null) unknown.push('tokens_cache');
    if (tokensOut === null) unknown.push('tokens_out');
    if (durationS === null) unknown.push('duration_s');

    const ids = [];
    let im;
    ID_TICK_RE.lastIndex = 0;
    while ((im = ID_TICK_RE.exec(meta)) !== null) ids.push(im[1]);
    const agentId = ids.length ? ids[ids.length - 1] : null;

    const modelM = desc.match(MODEL_TAG_RE);
    const engM = desc.match(ENGINE_TAG_RE);
    const engine = engM ? engM[1].toLowerCase() : null;
    const model = modelM ? modelM[1] : null;

    let attempt = null;
    if (node === 'Run') {
      runAttempt += 1;
      attempt = runAttempt;
    }

    let outcome = 'unknown';
    if (cardMeta.status === 'done' && node === 'Run') outcome = hasKitReturn && attempt === 1 ? 'fail' : 'ok';
    else if (hasKitReturn && node === 'Run') outcome = 'retry';

    const dedupeKey = agentId
      ? 'aid:' + agentId
      : 'h:' + sha1Short(`${cid}|${date}|${tokensIn}|${node}|${attempt}`);

    out.push({
      v: 1,
      ts: `${date}T${hhmm}:00Z`,
      card: cid,
      goal: cardMeta.goal,
      board: cardMeta.board,
      node,
      attempt,
      outcome,
      engine,
      provider: null,
      model,
      role: cardRole,
      role_card: roleInfo ? roleInfo.created : null,
      kit_event: roleInfo && roleInfo.created === cid ? 'created' : (roleInfo && roleInfo.extended.includes(cid) ? 'extended' : null),
      tokens_in: tokensIn,
      tokens_cache: tokensCache,
      tokens_out: tokensOut,
      duration_s: durationS,
      agent_id: agentId,
      src: 'history',
      unknown,
      _key: dedupeKey,
    });
  }
  return out;
}

function readLedgerSafe(filePath, parser) {
  if (!fs.existsSync(filePath)) return [];
  let raw = '';
  try { raw = fs.readFileSync(filePath, 'utf8'); } catch { return []; }
  if (!raw.trim()) return [];
  const out = [];
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim()) continue;
    let obj;
    try { obj = JSON.parse(line); } catch { continue; }
    if (!obj || typeof obj !== 'object') continue;
    const rec = parser(obj);
    if (rec) out.push(rec);
  }
  return out;
}

function discoverLedgerDirs(root) {
  const seen = new Set();
  const out = [];
  const add = (dirName, tag) => {
    if (!dirName) return;
    const cleanDir = String(dirName).replace(/[\\/]+$/, '');
    const file = path.join(root, cleanDir, '.ledger', 'calls.jsonl');
    const key = path.resolve(file);
    if (seen.has(key) || !fs.existsSync(file)) return;
    seen.add(key);
    out.push({ dir: cleanDir, tag: String(tag || cleanDir.replace(/^\./, '')), file });
  };
  try {
    const engines = require('../dashboard/lib/engines.cjs');
    for (const ad of engines.loadAdapters(root)) {
      if (ad && ad.dir) add(ad.dir, ad.engine || ad.spendTag || engines.idOf(ad));
    }
  } catch { /* fall back to directory scan */ }
  try {
    for (const e of fs.readdirSync(root, { withFileTypes: true })) {
      if (!e.isDirectory() || !e.name.startsWith('.') || e.name === '.forma' || e.name === '.git' || e.name === '.devtool') continue;
      add(e.name, e.name.slice(1));
    }
  } catch { /* ignore unreadable root */ }
  return out;
}

function parseGenericLedgerEntry(o, tag, dirName) {
  const usage = o.usage && typeof o.usage === 'object' ? o.usage : null;
  const cid = shortCardId(o.card);
  const ts = o.timestamp || o.time || o.ts || null;
  const srcTag = String(dirName || tag || 'engine').replace(/^\./, '');
  let key;
  if (o.conversationId && o.step_index != null) key = `${srcTag}:${o.conversationId}:${o.step_index}`;
  else if (o.conversationId) key = 'aid:' + o.conversationId;
  else if (o.id) key = 'aid:' + o.id;
  else key = 'h:' + sha1Short(`${srcTag}|${cid}|${o.session || ''}|${o.turn || ''}|${o.step || ''}|${ts}|${o.model || ''}|${o.input_tokens ?? (usage && usage.input_tokens) ?? ''}`);

  const tin = numOrNull(o.input_tokens ?? (usage && (usage.input_tokens ?? usage.prompt_tokens)));
  const tcc = numOrNull(o.cache_read_tokens ?? (usage && (usage.cache_read_input_tokens ?? usage.cached_tokens)));
  const tot = numOrNull(o.output_tokens ?? (usage && (usage.output_tokens ?? usage.completion_tokens)));
  const unk = [];
  if (tin === null) unk.push('tokens_in');
  if (tcc === null) unk.push('tokens_cache');
  if (tot === null) unk.push('tokens_out');

  return {
    v: 1,
    ts,
    card: cid,
    goal: null,
    board: null,
    node: o.node || null,
    attempt: null,
    outcome: 'unknown',
    engine: o.engine || tag || srcTag,
    provider: o.provider || null,
    model: o.model || null,
    role: null,
    role_card: null,
    kit_event: null,
    tokens_in: tin,
    tokens_cache: tcc,
    tokens_out: tot,
    duration_s: numOrNull(o.duration_s),
    agent_id: o.conversationId || o.id || null,
    src: `ledger:${srcTag}`,
    unknown: unk,
    _key: key,
  };
}

function readLedgers(root) {
  const recs = [];
  for (const entry of discoverLedgerDirs(root)) {
    recs.push(...readLedgerSafe(entry.file, (o) => parseGenericLedgerEntry(o, entry.tag, entry.dir)));
  }
  return recs;
}

function readPlumbEvents(root) {
  return readLedgerSafe(path.join(root, '.forma', 'living', 'plumb-events.jsonl'), (o) => {
    const cid = shortCardId(o.card);
    const ts = o.ts || null;
    const key = 'plumb:' + sha1Short(`${cid}|${ts}|${o.engine}|${o.servedModel}`);
    const tin = numOrNull(o.promptTokens);
    const tot = numOrNull(o.completionTokens);
    const durMs = numOrNull(o.durationMs);
    const unk = [];
    if (tin === null) unk.push('tokens_in');
    if (tot === null) unk.push('tokens_out');
    if (durMs === null) unk.push('duration_s');
    return {
      v: 1, ts, card: cid, goal: null, board: 8, node: 'Plumb', attempt: null,
      outcome: o.outcome === 'ok' ? 'ok' : (o.outcome ? 'fail' : 'unknown'),
      engine: o.engine || null, provider: null, model: o.servedModel || o.configuredModel || null,
      role: o.role || null, role_card: null, kit_event: null,
      tokens_in: tin, tokens_cache: null, tokens_out: tot,
      duration_s: durMs !== null ? Math.round((durMs / 1000) * 100) / 100 : null,
      agent_id: null, src: 'plumb', unknown: unk, _key: key,
    };
  });
}

function mergeRecord(base, inc) {
  // History fields win; fill missing fields from ledger without turning null into 0.
  for (const k of ['goal', 'board', 'node', 'engine', 'provider', 'model', 'role', 'role_card', 'kit_event', 'tokens_in', 'tokens_cache', 'tokens_out', 'duration_s', 'agent_id', 'ts', 'card']) {
    if (base[k] == null && inc[k] != null) base[k] = inc[k];
  }
  base.unknown = ['tokens_in', 'tokens_cache', 'tokens_out', 'duration_s'].filter((f) => base[f] == null);
  return base;
}

function addToAgg(aggMap, key, kind, rec) {
  if (!key) return;
  if (!aggMap[key]) {
    aggMap[key] = {
      kind,
      role_card: rec.role_card || null,
      total_cards: 0,
      first_try_ok: 0,
      retries: 0,
      failures: 0,
      _tokensSum: 0,
      _tokensN: 0,
      _durSum: 0,
      _durN: 0,
      _cards: new Set(),
      _goals: new Set(),
      last_used_ts: null,
    };
  }
  const slot = aggMap[key];
  if (!slot.role_card && rec.role_card) slot.role_card = rec.role_card;
  if (rec.card) slot._cards.add(rec.card);
  if (rec.goal) slot._goals.add(rec.goal);
  if (rec.outcome === 'ok' && rec.attempt === 1) slot.first_try_ok += 1;
  else if (rec.outcome === 'retry') slot.retries += 1;
  else if (rec.outcome === 'fail') slot.failures += 1;
  if (rec.tokens_in != null) { slot._tokensSum += rec.tokens_in; slot._tokensN += 1; }
  if (rec.duration_s != null) { slot._durSum += rec.duration_s; slot._durN += 1; }
  if (rec.ts && (!slot.last_used_ts || rec.ts > slot.last_used_ts)) slot.last_used_ts = rec.ts;
}

function finalizeAgg(aggMap) {
  const out = {};
  for (const [key, s] of Object.entries(aggMap)) {
    out[key] = {
      kind: s.kind,
      role_card: s.role_card,
      total_cards: s._cards.size,
      first_try_ok: s.first_try_ok,
      retries: s.retries,
      failures: s.failures,
      avg_tokens: s._tokensN ? Math.round(s._tokensSum / s._tokensN) : null,
      avg_duration_s: s._durN ? Math.round((s._durSum / s._durN) * 100) / 100 : null,
      cards: [...s._cards].sort(),
      goals: [...s._goals].sort(),
      last_used_ts: s.last_used_ts,
    };
  }
  return out;
}

function buildResourceTimeline(root, opts = {}) {
  const base = path.resolve(root || process.cwd());
  const nowMs = Number.isFinite(opts.nowMs) ? opts.nowMs : Date.now();
  const roleIdx = roleCardIndex(base);
  const byKey = new Map();
  let dedupDropped = 0;

  function ingest(rec) {
    const k = rec._key;
    if (byKey.has(k)) {
      mergeRecord(byKey.get(k), rec);
      dedupDropped += 1;
    } else {
      byKey.set(k, { ...rec });
    }
  }

  // Priority 1: Card ## History (law fact)
  for (const f of cardFiles(base, /^card-\d+.*\.md$/)) {
    const cid = shortCardId(path.basename(f));
    if (!cid) continue;
    let text;
    try { text = fs.readFileSync(f, 'utf8'); } catch { continue; }
    const status = String(field(text, 'status') || '').trim().toLowerCase();
    const epic = String(field(text, 'epic') || '').trim();
    const links = linksOf(text);
    const meta = { status, goal: links.goal, board: boardNumberOf(epic) };
    for (const r of parseCardHistoryEvents(cid, meta, text, roleIdx)) ingest(r);
  }

  // Priority 2: Ledgers (enrich missing fields; gracefully survive empty/absent files)
  for (const r of readLedgers(base)) ingest(r);

  // Priority 3: Plumb measurement events
  for (const r of readPlumbEvents(base)) ingest(r);

  const records = [...byKey.values()].map((r) => {
    const clean = { ...r };
    delete clean._key;
    return clean;
  });

  const aggMap = {};
  let unknownCalls = 0;
  for (const rec of records) {
    if (rec.unknown && rec.unknown.length > 0) unknownCalls += 1;
    if (rec.model) addToAgg(aggMap, 'model:' + rec.model, 'model', rec);
    if (rec.engine) addToAgg(aggMap, 'engine:' + rec.engine, 'engine', rec);
    if (rec.role) addToAgg(aggMap, 'role:' + rec.role, 'role', rec);
    if (rec.provider) addToAgg(aggMap, 'provider:' + rec.provider, 'provider', rec);
  }

  const cutoffMs = nowMs - NINETY_DAYS_MS;
  const rolling = records.filter((r) => {
    if (!r.ts) return true;
    const ms = Date.parse(String(r.ts));
    return !Number.isFinite(ms) || ms >= cutoffMs;
  });

  const summary = {
    v: 1,
    generated: new Date(nowMs).toISOString(),
    total_records: records.length,
    rolling_records: rolling.length,
    unknown_calls: unknownCalls,
    dedup_dropped: dedupDropped,
    resources: finalizeAgg(aggMap),
  };

  if (opts.write) {
    const jsonl = rolling.map((r) => JSON.stringify(r)).join('\n') + (rolling.length ? '\n' : '');
    atomicWrite(path.join(base, TIMELINE_REL), jsonl);
    atomicWrite(path.join(base, SUMMARY_REL), JSON.stringify(summary, null, 2) + '\n');
  }

  return { records, rolling, summary };
}

function parseCli(argv) {
  const out = { root: null, write: false, json: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--root' && argv[i + 1]) out.root = argv[++i];
    else if (a === '--write') out.write = true;
    else if (a === '--json') out.json = true;
    else if (a === '--help' || a === '-h') out.help = true;
  }
  return out;
}

if (require.main === module) {
  const args = parseCli(process.argv.slice(2));
  if (args.help) {
    console.log('Usage: node .forma/scripts/resource-timeline.cjs [--root <dir>] [--write] [--json]');
    process.exit(0);
  }
  const root = args.root ? path.resolve(args.root) : path.resolve(__dirname, '..', '..');
  const { summary } = buildResourceTimeline(root, { write: args.write });
  if (args.json) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    const nRes = Object.keys(summary.resources).length;
    console.log(`resource-timeline: ${summary.total_records} records (${summary.rolling_records} in 90d), ${nRes} resources, dedup_dropped=${summary.dedup_dropped}, unknown_calls=${summary.unknown_calls}`);
  }
  process.exit(0);
}

module.exports = { buildResourceTimeline, parseCardHistoryEvents, readLedgers, readPlumbEvents };
