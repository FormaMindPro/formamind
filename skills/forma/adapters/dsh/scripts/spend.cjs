#!/usr/bin/env node
'use strict';

/**
 * spend.cjs - the formatter of this zone's spend records.
 *
 * The ledger `.dsh/.ledger/calls.jsonl` is written by the forma-engine plugin (one record per
 * session/event, see `.dsh/rules/dsh-8.md`, "Spend fields"). This script only reads it; when the
 * ledger is absent it reports `unknown` - it never invents and never estimates. A record's call key
 * is `(session, turn, step)`; a record carrying no usage counters prints `unknown` for that counter.
 *
 *   node .dsh/scripts/spend.cjs --last [--card NNN] [--json]
 *   node .dsh/scripts/spend.cjs --session <id> [--turn N] [--step N] [--card NNN] [--json]
 *
 * --last  the latest record of the ledger (after the optional filters); the default.
 * --card   keep only the calls the card's spend lines in `## History` name (the board file of card NNN,
 *          including `done/`); the ledger record itself carries no card number.
 * --json   print the record with the computed line instead of the bare line.
 *
 * The printed line: `N tokens (R cache-read), O out, T s, `dsh-<call id>`` - the last field is the
 * record's own `id` (the plugin's call id, shaped like `dsh-1a2b3c4d-1-57`), backticked so the
 * canonical spend-line parser (`.forma/dashboard/spend-line.cjs`) reads it; a record without a valid
 * `id` falls back to a sanitized `dsh-<session>-<turn>-<step>`, and missing parts print `id unknown`.
 * Exit codes: 0 - a line was printed (possibly `unknown`); 1 - bad arguments; 2 - unreadable ledger.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const LEDGER_PATH = path.join(ROOT, '.dsh', '.ledger', 'calls.jsonl');

const ARITY = { '--last': 0, '--card': 1, '--session': 1, '--turn': 1, '--step': 1, '--json': 0, '--help': 0 };

function parseArgs(argv) {
  const out = { json: false, last: false };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (flag === '--help') {
      out.help = true;
      continue;
    }
    if (!(flag in ARITY)) throw new Error('unknown argument: ' + flag);
    if (ARITY[flag] === 0) {
      out[flag.slice(2)] = true;
      continue;
    }
    const value = argv[++i];
    if (value === undefined) throw new Error('missing value after ' + flag);
    out[flag.slice(2)] = value;
  }
  return out;
}

function asNumber(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** The usage counters of a record: the canonical names first, then the host's own field names. */
function usageOf(record) {
  const usage = record && (record.usage || record.usage_counters || record);
  if (!usage || typeof usage !== 'object') return null;
  const pick = (keys) => {
    for (const key of keys) {
      const n = asNumber(usage[key]);
      if (n != null) return n;
    }
    return null;
  };
  const tokensIn = pick(['tokens_in', 'inputTokens', 'input_tokens', 'input']);
  const tokensOut = pick(['tokens_out', 'outputTokens', 'output_tokens', 'output']);
  const cacheRead = pick(['cache_read', 'cacheReadTokens', 'cache_read_tokens']);
  const cacheWrite = pick(['cache_write', 'cacheWriteTokens', 'cache_write_tokens']);
  if (tokensIn == null && tokensOut == null && cacheRead == null && cacheWrite == null && !(record && record.usage)) return null;
  return { tokens_in: tokensIn, tokens_out: tokensOut, cache_read: cacheRead, cache_write: cacheWrite };
}

/** The call key of a record; missing parts are `unknown`, never a made-up value. */
function callKey(record) {
  const session = record.session || record.session_id || record.sessionId;
  const turn = record.turn != null ? record.turn : record.turn_index;
  const step = record.step != null ? record.step : record.step_index;
  return {
    session: session != null && String(session).trim() ? String(session).trim() : 'unknown',
    turn: turn != null && String(turn).trim() !== '' ? String(turn) : 'unknown',
    step: step != null && String(step).trim() !== '' ? String(step) : 'unknown',
  };
}

/** The duration in seconds, or null when the record carries no duration. */
function secondsOf(record) {
  const ms = asNumber(record.duration_ms != null ? record.duration_ms : record.durationMs);
  if (ms != null) return ms / 1000;
  const s = asNumber(record.duration_s != null ? record.duration_s : record.duration);
  return s;
}

/**
 * The canonical record -> the printed line. A counter the source did not return prints `unknown`;
 * a record with no usage at all prints `unknown` as the whole spend and no invented zeros.
 */
function formatLine(record) {
  const usage = usageOf(record);
  const key = callKey(record);
  const callerId = record && (record.id || record.call_id || record.callId);
  const validId = typeof callerId === 'string' && /^[A-Za-z][A-Za-z0-9-]{9,}$/.test(callerId) ? callerId : null;
  const fallback = () => {
    const session = String(key.session).replace(/[^A-Za-z0-9]/g, '').slice(0, 8);
    const turn = String(key.turn).replace(/[^A-Za-z0-9]/g, '');
    const step = String(key.step).replace(/[^A-Za-z0-9]/g, '');
    if (!session || !turn || !step) return null;
    return 'dsh-' + session + '-' + turn + '-' + step;
  };
  const id = validId || fallback();
  const tail = id ? ', `' + id + '`' : ', id unknown';
  if (!usage) return 'unknown' + tail;

  const grouping = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const known = [usage.tokens_in, usage.tokens_out, usage.cache_read, usage.cache_write].filter((n) => n != null);
  const total = known.length ? known.reduce((sum, n) => sum + n, 0) : null;

  const parts = [];
  const totalText = total == null ? 'unknown tokens' : grouping(total) + ' tokens';
  const cacheText = usage.cache_read == null ? '(cache-read unknown)' : '(' + grouping(usage.cache_read) + ' cache-read)';
  parts.push(totalText + ' ' + cacheText);
  parts.push(usage.tokens_out == null ? 'out unknown' : grouping(usage.tokens_out) + ' out');
  const seconds = secondsOf(record);
  parts.push(seconds == null ? 'unknown s' : grouping(seconds) + ' s');
  return parts.join(', ') + tail;
}

/** Reads the ledger: one JSON object per line, blank lines skipped, a broken line is skipped. */
function readLedger() {
  if (!fs.existsSync(LEDGER_PATH)) return { exists: false, records: [], broken: 0 };
  const text = fs.readFileSync(LEDGER_PATH, 'utf8');
  const records = [];
  let broken = 0;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    try {
      const record = JSON.parse(line);
      if (record && typeof record === 'object' && !Array.isArray(record)) records.push(record);
      else broken++;
    } catch {
      broken++;
    }
  }
  return { exists: true, records, broken };
}

/** The board files of card number n: the board root and its `done/` archive; [] when the board has none. */
function cardFilesOf(root, n) {
  const wanted = 'card-' + String(n).replace(/^card-/i, '');
  const files = [];
  for (const dir of [path.join(root, '.devtool', 'features'), path.join(root, '.devtool', 'features', 'done')]) {
    let names;
    try {
      names = fs.readdirSync(dir);
    } catch {
      continue;
    }
    for (const name of names) {
      if (name === wanted + '.md' || (name.startsWith(wanted + '-') && name.endsWith('.md'))) {
        files.push(path.join(dir, name));
      }
    }
  }
  return files;
}

/**
 * The call ids the card's spend lines in `## History` name; `null` when the board has no such card, so the
 * search stays empty instead of falling back to the whole ledger (the ledger record carries no card number).
 */
function cardCallIds(root, n) {
  const files = cardFilesOf(root, n);
  if (!files.length) return null;
  const ids = new Set();
  for (const file of files) {
    let text;
    try {
      text = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    const lines = text.split(/\r?\n/);
    const start = lines.findIndex((line) => /^##\s+History\b/.test(line));
    if (start === -1) continue;
    for (let i = start + 1; i < lines.length; i++) {
      if (/^##\s/.test(lines[i])) break;
      const re = /`(dsh-[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)`/g;
      let match;
      while ((match = re.exec(lines[i])) != null) ids.add(match[1]);
    }
  }
  return ids;
}

/** Applies the CLI filters; --last keeps the latest record after deduplication by call key. */
function select(records, args) {
  let kept = records;
  if (args.card != null) {
    const wanted = String(args.card).replace(/^card-/i, '');
    const ids = cardCallIds(ROOT, wanted);
    kept = kept.filter((r) => {
      const id = r.id != null ? r.id : null;
      if (ids != null && typeof id === 'string' && ids.has(id)) return true;
      const card = r.card != null ? r.card : r.card_id;
      return card != null && String(card).replace(/^card-/i, '') === wanted;
    });
  }
  if (args.session != null) kept = kept.filter((r) => callKey(r).session === String(args.session));
  if (args.turn != null) kept = kept.filter((r) => callKey(r).turn === String(args.turn));
  if (args.step != null) kept = kept.filter((r) => callKey(r).step === String(args.step));
  if (args.last || args.session != null) {
    const seen = new Map();
    for (const record of kept) {
      const key = callKey(record);
      seen.set(key.session + '\u0000' + key.turn + '\u0000' + key.step, record);
    }
    kept = [...seen.values()];
  }
  return kept;
}

function helpText() {
  return [
    'usage: node .dsh/scripts/spend.cjs --last [--card NNN] [--json]',
    '       node .dsh/scripts/spend.cjs --session <id> [--turn N] [--step N] [--card NNN] [--json]',
    '',
    'Reads .dsh/.ledger/calls.jsonl (written by the forma-engine plugin) and prints the spend line:',
    '  N tokens (R cache-read), O out, T s, `dsh-<call id>`',
    'The last field is the record\'s own id (shaped dsh-<session>-<turn>-<step>), backticked; a record',
    'without a usable id falls back to a sanitized dsh-<session>-<turn>-<step>, a record without a call',
    'key prints `id unknown`. The host returns no duration: the field prints `unknown s`, never zero.',
    'A ledger without usage counters prints `unknown`; nothing is estimated.',
    '`--card NNN` keeps the calls the card spend lines in `## History` name (its board file, including `done/`).',
  ].join('\n');
}

function main(argv) {
  let args;
  try {
    args = parseArgs(argv);
  } catch (e) {
    process.stderr.write('spend: ' + e.message + '\n');
    return 1;
  }
  if (args.help) {
    process.stdout.write(helpText() + '\n');
    return 0;
  }

  let ledger;
  try {
    ledger = readLedger();
  } catch (e) {
    process.stderr.write('spend: the ledger is unreadable: ' + LEDGER_PATH + ' (' + e.message + ')\n');
    return 2;
  }

  const kept = select(ledger.records, args);
  const record = kept.length ? kept[kept.length - 1] : null;
  const line = record ? formatLine(record) : 'unknown';

  if (args.json) {
    const payload = {
      engine: 'dsh',
      card: args.card != null ? String(args.card).replace(/^card-/i, '') : null,
      line,
      call: record ? callKey(record) : null,
      usage: record ? usageOf(record) : null,
      duration_s: record ? secondsOf(record) : null,
      records: ledger.records.length,
      matched: kept.length,
      ledger: fs.existsSync(LEDGER_PATH),
      broken_lines: ledger.broken,
      note: record ? null : 'no matching call in .dsh/.ledger/calls.jsonl',
    };
    process.stdout.write(JSON.stringify(payload, null, 2) + '\n');
    return 0;
  }

  process.stdout.write(line + '\n');
  if (!record) process.stderr.write('spend: no matching call in .dsh/.ledger/calls.jsonl (the ledger is written by the forma-engine plugin)\n');
  if (ledger.broken) process.stderr.write('spend: skipped ' + ledger.broken + ' unreadable ledger line(s)\n');
  return 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = { main, formatLine, usageOf, callKey, readLedger, cardFilesOf, cardCallIds };
