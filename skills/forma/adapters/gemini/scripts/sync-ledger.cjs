#!/usr/bin/env node
'use strict';

/**
 * sync-ledger.cjs - a module and CLI for the Gemini call ledger (.agents/.ledger/calls.jsonl):
 *  - formatting spend lines by the ECONOMY.md / AGENTS.md §3 contract;
 *  - checking the parity between the ledger records and the board cards (.devtool/features/);
 *  - dumping the aggregated spend into the dashboard's cache (.forma/dashboard/.cache/gemini-usage.json);
 *  - creating the .agents/.ledger/ directory structure in the shipped template.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const NATIVE_BIN_NAME = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';
const NATIVE_INDEX_TIMEOUT_MS = 5000;

function findNativeBinary(root) {
  if (process.env.FORMA_DISABLE_NATIVE === '1' || !root) return null;
  const candidate = path.join(root, '.forma', 'bin', NATIVE_BIN_NAME);
  try {
    return fs.statSync(candidate).isFile() ? candidate : null;
  } catch {
    return null;
  }
}

function tryNativeTranscriptSummary(filePath, root) {
  const binPath = findNativeBinary(root);
  if (!binPath) return null;
  try {
    const r = spawnSync(binPath, ['index', 'transcript', filePath], {
      cwd: root,
      encoding: 'utf8',
      timeout: NATIVE_INDEX_TIMEOUT_MS,
      windowsHide: true,
    });
    if (!r || r.error || r.status !== 0 || !r.stdout) return null;
    const parsed = JSON.parse(String(r.stdout).trim());
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      Array.isArray(parsed) ||
      typeof parsed.steps_with_usage !== 'number'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function resolveModule(candidates) {
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0];
}

// The layout differs between the installed copy and the template checkout - the same resolver the
// spend-line and ledger-parity modules go through.
function getI18nModule() {
  const p = resolveModule([
    path.resolve(__dirname, '../../.forma/i18n/index.cjs'),
    path.resolve(__dirname, '../../../core/i18n/index.cjs'),
    path.resolve(process.cwd(), '.forma/i18n/index.cjs'),
  ]);
  return require(p);
}

function getSpendLineModule() {
  const p = resolveModule([
    path.resolve(__dirname, '../../.forma/dashboard/spend-line.cjs'),
    path.resolve(__dirname, '../../../core/dashboard/spend-line.cjs'),
    path.resolve(__dirname, '../../claude/dashboard/spend-line.cjs'),
    path.resolve(process.cwd(), '.forma/dashboard/spend-line.cjs'),
  ]);
  return require(p);
}

function getLedgerParityModule() {
  const p = resolveModule([
    path.resolve(__dirname, '../../.forma/board/checks/ledger-parity.cjs'),
    path.resolve(__dirname, '../../../core/board/checks/ledger-parity.cjs'),
    path.resolve(process.cwd(), '.forma/board/checks/ledger-parity.cjs'),
    path.resolve(process.cwd(), '.forma/protocol/skills/forma/core/board/checks/ledger-parity.cjs'),
  ]);
  return require(p);
}

// Printed and written labels come from the core dictionary: English key in code, ru value as data -
// the CLI prints the same ru lines as before the translation.
const i18n = getI18nModule();
const msg = (code, params) => i18n.message(code, params, 'ru');

function hasProjectRoot(dir) {
  return (
    fs.existsSync(path.join(dir, '.forma', 'engines.json'))
    || fs.existsSync(path.join(dir, '.forma', 'i18n'))
    || (fs.existsSync(path.join(dir, '.forma')) && fs.existsSync(path.join(dir, '.devtool')))
    || (fs.existsSync(path.join(dir, '.forma')) && fs.existsSync(path.join(dir, 'AGENTS.md')))
  );
}

function walkUp(startDir, accept) {
  let dir = path.resolve(startDir);
  for (;;) {
    if (accept(dir)) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function resolveProjectRoot(explicitRoot) {
  if (explicitRoot) return path.resolve(explicitRoot);
  for (const start of [process.cwd(), __dirname]) {
    const found = walkUp(start, hasProjectRoot);
    if (found) return found;
  }
  const byDirname = path.resolve(__dirname, '../..');
  if (fs.existsSync(path.join(byDirname, '.forma'))) return byDirname;
  return walkUp(__dirname, (d) => fs.existsSync(path.join(d, '.forma'))) || byDirname;
}

function parseRootArg(args) {
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--root' && args[i + 1]) return args[i + 1];
    if (a.startsWith('--root=')) return a.slice('--root='.length);
  }
  return null;
}

/**
 * Makes sure the .agents/.ledger/ directory structure and the calls.jsonl file exist.
 */
function ensureLedgerDir(root) {
  const base = root ? path.resolve(root) : resolveProjectRoot();
  const dir = path.join(base, '.agents', '.ledger');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const callsFile = path.join(dir, 'calls.jsonl');
  if (!fs.existsSync(callsFile)) {
    fs.writeFileSync(callsFile, '', 'utf8');
  }
  return dir;
}

/**
 * Normalizes a card identifier (`card-NNN`, `card-NNN-slug`, or bare digits `NNN`) to `card-NNN`.
 * Returns null for null, undefined, empty, or invalid values.
 */
function normalizeCardId(value) {
  if (value == null) return null;
  const s = String(value).trim();
  if (!s) return null;
  const m = /^card-(\d+)(?:-.*)?$/.exec(s) || /^(\d+)$/.exec(s);
  if (!m) return null;
  return 'card-' + m[1].padStart(3, '0');
}

/**
 * Resolves the canonical `card-NNN` for a ledger call record, or null for 0-card / multi-card calls.
 */
function resolveCardForCall(call) {
  if (!call || typeof call !== 'object') return null;
  const direct = normalizeCardId(call.card);
  if (direct) return direct;
  if (Array.isArray(call.cards) && call.cards.length === 1) {
    return normalizeCardId(call.cards[0]);
  }
  return null;
}

/**
 * Appends a JSONL record with normalized `card` to .agents/.ledger/calls.jsonl, preserving other fields.
 */
function appendLedgerCall(root, entry) {
  const dir = ensureLedgerDir(root);
  const ledgerFile = path.join(dir, 'calls.jsonl');
  const record = Object.assign({}, entry && typeof entry === 'object' ? entry : {}, {
    card: resolveCardForCall(entry),
  });
  fs.appendFileSync(ledgerFile, JSON.stringify(record) + '\n', 'utf8');
  return record;
}

/**
 * Reads the call records from .agents/.ledger/calls.jsonl.
 */
function getLedgerCalls(root) {
  const base = root ? path.resolve(root) : resolveProjectRoot();
  const ledgerFile = path.join(base, '.agents', '.ledger', 'calls.jsonl');
  if (!fs.existsSync(ledgerFile)) return [];
  const lines = fs.readFileSync(ledgerFile, 'utf8').trim().split('\n').filter(Boolean);
  const calls = [];
  for (const l of lines) {
    try {
      calls.push(JSON.parse(l));
    } catch {}
  }
  return calls;
}

/**
 * The bill of a call: the sum of its four counters (uncached input + cache-read + cache-write + output);
 * a counter absent from the record is not added, all four absent - null (unknown, never zero).
 */
function billOf(call) {
  const counters = [call.input_tokens, call.cache_read_tokens, call.cache_write_tokens, call.output_tokens]
    .map((value) => (typeof value === 'number' && Number.isFinite(value) ? value : null));
  const known = counters.filter((value) => value !== null);
  return known.length ? known.reduce((sum, value) => sum + value, 0) : null;
}

/**
 * Builds a normalized spend line from a call record.
 */
function deriveSpendLineForCall(call, nodeName, description) {
  const { formatSpendLine } = getSpendLineModule();
  const d = (call.timestamp || new Date().toISOString()).slice(0, 10);

  return formatSpendLine({
    node: nodeName || 'Run',
    date: d,
    engine: 'gemini',
    tokens: billOf(call),
    cache_read: call.cache_read_tokens ?? null,
    tokens_out: call.output_tokens ?? null,
    duration_s: call.duration_s ?? null,
    call_id: call.conversationId || 'id unknown',
    desc: description || msg('spend.gemini-sync.default_desc'),
  });
}

/**
 * Checks the parity between the call ledger records and the cards.
 */
function checkLedgerParity(root, since) {
  const base = root ? path.resolve(root) : resolveProjectRoot();
  try {
    const { run } = getLedgerParityModule();
    return run({ root: base, since });
  } catch (err) {
    return [msg('spend.gemini-sync.parity_error', { message: err.message })];
  }
}

function getGeminiAdapterModule(root) {
  const candidates = [];
  if (root) candidates.push(path.resolve(root, '.agents', 'forma-adapter.cjs'));
  candidates.push(
    path.resolve(__dirname, '../forma-adapter.cjs'),
    path.resolve(process.cwd(), '.agents/forma-adapter.cjs'),
    path.resolve(process.cwd(), '.forma/protocol/skills/forma/adapters/gemini/forma-adapter.cjs')
  );
  for (const c of candidates) {
    if (!fs.existsSync(c)) continue;
    try {
      const mod = require(c);
      if (mod && typeof mod.findSubagent === 'function' && typeof mod.stepOf === 'function' && typeof mod.parseUsage === 'function') {
        return mod;
      }
    } catch {}
  }
  return null;
}

function numOrNull(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function readTranscriptAggregates(conversationId, root, adapter, cache, opts) {
  if (!conversationId || !adapter) return null;
  if (cache.has(conversationId)) return cache.get(conversationId);

  const found = adapter.findSubagent(conversationId, root);
  if (!found || !found.file || !fs.existsSync(found.file)) {
    cache.set(conversationId, null);
    return null;
  }

  // Fast-path: use native forma-core index transcript when duration_s is already known or not required.
  if (opts && opts.hasDuration) {
    const nativeSum = tryNativeTranscriptSummary(found.file, root);
    if (nativeSum && nativeSum.steps_with_usage > 0) {
      const agg = {
        input_tokens: nativeSum.input_tokens,
        output_tokens: nativeSum.output_tokens,
        cache_read_tokens: nativeSum.cache_read_tokens,
        cache_write_tokens: nativeSum.cache_write_tokens,
        duration_s: null,
      };
      cache.set(conversationId, agg);
      return agg;
    }
  }

  let input = null;
  let output = null;
  let cacheRead = null;
  let cacheWrite = null;
  let minTs = null;
  let maxTs = null;

  const lines = fs.readFileSync(found.file, 'utf8').split('\n').filter(Boolean);
  for (const line of lines) {
    let parsed;
    try {
      parsed = JSON.parse(line);
    } catch {
      continue;
    }
    const step = adapter.stepOf(parsed);
    if (!step) continue;

    const u = adapter.parseUsage(step);
    if (u.tokens_in !== null) input = (input ?? 0) + u.tokens_in;
    if (u.tokens_out !== null) output = (output ?? 0) + u.tokens_out;
    if (u.cache_read !== null) cacheRead = (cacheRead ?? 0) + u.cache_read;
    if (u.cache_write !== null) cacheWrite = (cacheWrite ?? 0) + u.cache_write;

    const ts = step.timestamp ? Date.parse(step.timestamp) : NaN;
    if (Number.isFinite(ts)) {
      if (minTs === null || ts < minTs) minTs = ts;
      if (maxTs === null || ts > maxTs) maxTs = ts;
    }
  }

  const duration_s = (minTs !== null && maxTs !== null && maxTs >= minTs)
    ? Math.round((maxTs - minTs) / 1000)
    : null;

  const agg = {
    input_tokens: input,
    output_tokens: output,
    cache_read_tokens: cacheRead,
    cache_write_tokens: cacheWrite,
    duration_s,
  };
  cache.set(conversationId, agg);
  return agg;
}

function hydrateCallFromTranscript(call, root, adapter, cache) {
  if (billOf(call) !== null || !call.conversationId) {
    return call;
  }
  const agg = readTranscriptAggregates(call.conversationId, root, adapter, cache, {
    hasDuration: numOrNull(call.duration_s) !== null,
  });
  if (!agg) return call;

  return Object.assign({}, call, {
    input_tokens: agg.input_tokens,
    output_tokens: agg.output_tokens,
    cache_read_tokens: agg.cache_read_tokens,
    cache_write_tokens: agg.cache_write_tokens,
    duration_s: numOrNull(call.duration_s) !== null ? call.duration_s : agg.duration_s,
  });
}

/**
 * Dumps the aggregated session spend into the dashboard's cache (.forma/dashboard/.cache/gemini-usage.json).
 */
function dumpUsageCache(root) {
  const base = root ? path.resolve(root) : resolveProjectRoot();
  const calls = getLedgerCalls(base);
  const adapter = getGeminiAdapterModule(base);
  const transcriptCache = new Map();
  const hydratedCalls = calls.map((c) => hydrateCallFromTranscript(c, base, adapter, transcriptCache));

  let totalInput = 0;
  let totalOutput = 0;
  let totalCacheRead = 0;
  let totalCacheWrite = 0;
  let totalTokens = 0;

  for (const c of hydratedCalls) {
    const inp = numOrNull(c.input_tokens) ?? 0;
    const out = numOrNull(c.output_tokens) ?? 0;
    const cr = numOrNull(c.cache_read_tokens) ?? 0;
    const cw = numOrNull(c.cache_write_tokens) ?? 0;
    const bill = billOf(c);
    totalInput += inp;
    totalOutput += out;
    totalCacheRead += cr;
    totalCacheWrite += cw;
    totalTokens += bill !== null ? bill : 0;
  }

  const payload = {
    generatedAt: new Date().toISOString(),
    engine: 'gemini',
    project: base,
    totals: {
      calls: hydratedCalls.length,
      tokens: totalTokens,
      input: totalInput,
      output: totalOutput,
      cacheRead: totalCacheRead,
      cacheWrite: totalCacheWrite,
    },
    calls: hydratedCalls.map((c) => ({
      conversationId: c.conversationId,
      timestamp: c.timestamp,
      card: resolveCardForCall(c),
      tokens: billOf(c),
      input: numOrNull(c.input_tokens),
      output: numOrNull(c.output_tokens),
      cacheRead: numOrNull(c.cache_read_tokens),
      cacheWrite: numOrNull(c.cache_write_tokens),
      duration_s: numOrNull(c.duration_s),
      subagent: c.subagentCall ? c.subagentCall.name : null,
    })),
  };

  const cacheDir = path.join(base, '.forma', 'dashboard', '.cache');
  if (!fs.existsSync(cacheDir)) {
    fs.mkdirSync(cacheDir, { recursive: true });
  }
  const cacheFile = path.join(cacheDir, 'gemini-usage.json');
  fs.writeFileSync(cacheFile, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  return cacheFile;
}

function main() {
  const args = process.argv.slice(2);
  const root = resolveProjectRoot(parseRootArg(args));

  if (args.includes('--ensure')) {
    const dir = ensureLedgerDir(root);
    console.log(msg('spend.gemini-sync.ensured', { dir }));
    return;
  }

  if (args.includes('--dump-cache') || args.includes('--write-cache')) {
    const file = dumpUsageCache(root);
    console.log(msg('spend.gemini-sync.cache_saved', { file }));
    return;
  }

  if (args.includes('--format')) {
    const idx = args.indexOf('--format');
    const id = args[idx + 1];
    const calls = getLedgerCalls(root);
    const call = calls.find((c) => c.conversationId === id) || { conversationId: id };
    const nodeIdx = args.indexOf('--node');
    const node = nodeIdx >= 0 ? args[nodeIdx + 1] : 'Run';
    const descIdx = args.indexOf('--desc');
    const desc = descIdx >= 0 ? args[descIdx + 1] : msg('spend.gemini-sync.default_desc');
    console.log(deriveSpendLineForCall(call, node, desc));
    return;
  }

  if (args.includes('--check') || args.length === 0) {
    ensureLedgerDir(root);
    const problems = checkLedgerParity(root);
    if (problems.length > 0) {
      console.error(msg('spend.gemini-sync.parity_broken'));
      for (const p of problems) {
        console.error(`  — ${p}`);
      }
      process.exit(1);
    }
    console.log(msg('spend.gemini-sync.parity_ok'));
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  ensureLedgerDir,
  getLedgerCalls,
  normalizeCardId,
  resolveCardForCall,
  appendLedgerCall,
  deriveSpendLineForCall,
  checkLedgerParity,
  dumpUsageCache,
  resolveProjectRoot,
  findNativeBinary,
  tryNativeTranscriptSummary,
};
