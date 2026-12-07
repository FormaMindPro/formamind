#!/usr/bin/env node
'use strict';

/**
 * spend.cjs - the formatter of this zone's spend records.
 *
 * The ledger `.dsh/.ledger/calls.jsonl` is written by the forma-mind plugin (one record per assistant message,
 * see `.dsh/rules/dsh-8.md`, "Spend fields"). This script only reads it; when a number is absent it reports
 * `unknown` - it never invents and never estimates. A record's call key is `(session, turn, step)`.
 *
 * A spend line of a card is an ATTEMPT aggregate: the calls of one session (the same session the latest matching
 * call belongs to). N is the sum of the four counters (uncached input + cache-read + cache-write + output), T is
 * the span between the first and the last call's `time`, in whole seconds. Fewer than two calls, or a call
 * without a parseable timestamp, makes T `unknown` - never zero, never an estimate. `--call` prints the latest
 * single record instead (the old behaviour).
 *
 *   node .dsh/scripts/spend.cjs --last [--card NNN] [--json]
 *   node .dsh/scripts/spend.cjs --session <id> [--turn N] [--step N] [--card NNN] [--json]
 *   node .dsh/scripts/spend.cjs --call [--session <id>] [--json]
 *   node .dsh/scripts/spend.cjs --selftest
 *
 * --last    the latest call of the ledger (after the optional filters); the default.
 * --session a full session id or its prefix (the id before the first `-` group is enough).
 * --call    do not aggregate: print the latest single record.
 * --card    keep only the calls the card's spend lines in `## History` name (the board file of card NNN,
 *           including `done/`); the ledger record itself carries no card number.
 * --json    print the record/attempt with the computed line instead of the bare line.
 * --selftest the focused self-test of the formatter (no ledger is read).
 *
 * The printed line: `N tokens (R cache-read), O out, T s, `dsh-<call id>`` - the last field is the record's own
 * `id` (the plugin's call id, shaped like `dsh-1a2b3c4d-1-57`), backticked so the canonical spend-line parser
 * (`.forma/dashboard/spend-line.cjs`) reads it; a record without a valid `id` falls back to a sanitized
 * `dsh-<session>-<turn>-<step>`, and missing parts print `id unknown`.
 * Exit codes: 0 - a line was printed (possibly `unknown`) or the self-test passed; 1 - bad arguments or a failed
 * self-test; 2 - unreadable ledger.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const LEDGER_PATH = path.join(ROOT, '.dsh', '.ledger', 'calls.jsonl');

const ARITY = { '--last': 0, '--card': 1, '--session': 1, '--turn': 1, '--step': 1, '--call': 0, '--json': 0, '--selftest': 0, '--help': 0 };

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

/**
 * The usage counters of a record: the canonical names first, then the host's own field names. The host omits a
 * zero cache counter; when `totalTokens` equals the input, the output and the counters present, the omitted one
 * is zero, otherwise it stays null (unknown).
 */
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
  let cacheRead = pick(['cache_read', 'cacheReadTokens', 'cache_read_tokens']);
  let cacheWrite = pick(['cache_write', 'cacheWriteTokens', 'cache_write_tokens']);
  const total = pick(['totalTokens', 'total_tokens']);
  const fits = () => total != null && tokensIn != null && tokensOut != null
    && total === tokensIn + tokensOut + (cacheRead || 0) + (cacheWrite || 0);
  if (total != null && cacheRead == null && cacheWrite == null && fits()) {
    cacheRead = 0;
    cacheWrite = 0;
  } else if (cacheRead == null && cacheWrite != null && fits()) {
    cacheRead = 0;
  } else if (cacheWrite == null && cacheRead != null && fits()) {
    cacheWrite = 0;
  }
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

/** The record's timestamp in milliseconds, or null when it carries none. */
function timeOf(record) {
  for (const key of ['time', 'timestamp', 'created_at']) {
    const value = record[key];
    if (typeof value !== 'string' || !value.trim()) continue;
    const ms = Date.parse(value);
    if (Number.isFinite(ms)) return ms;
  }
  return null;
}

/** The valid id of a record, or the sanitized `dsh-<session>-<turn>-<step>` fallback; null - no parts. */
function recordId(record) {
  const callerId = record && (record.id || record.call_id || record.callId);
  if (typeof callerId === 'string' && /^[A-Za-z][A-Za-z0-9-]{9,}$/.test(callerId)) return callerId;
  const key = callKey(record || {});
  const session = String(key.session).replace(/[^A-Za-z0-9]/g, '').slice(0, 8);
  const turn = String(key.turn).replace(/[^A-Za-z0-9]/g, '');
  const step = String(key.step).replace(/[^A-Za-z0-9]/g, '');
  if (!session || !turn || !step) return null;
  return 'dsh-' + session + '-' + turn + '-' + step;
}

/**
 * The canonical record -> the printed line. A counter the source did not return prints `unknown`;
 * a record with no usage at all prints `unknown` as the whole spend and no invented zeros.
 */
function formatLine(record) {
  const usage = usageOf(record);
  const id = recordId(record);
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

/** Removes repeated call keys (a re-sent event), the last record of a key wins. */
function dedupe(records) {
  const seen = new Map();
  for (const record of records) {
    const key = callKey(record);
    seen.set(key.session + '\u0000' + key.turn + '\u0000' + key.step, record);
  }
  return [...seen.values()];
}

/** The latest record by `time`; records without a time do not outrank a timed one. */
function latestOf(records) {
  let best = records[records.length - 1];
  let bestAt = timeOf(best);
  for (const record of records) {
    const at = timeOf(record);
    if (at != null && (bestAt == null || at >= bestAt)) {
      best = record;
      bestAt = at;
    }
  }
  return best;
}

/**
 * A set of records -> the attempt: the sums of the four counters (null when any record lacks a counter), the
 * first and the last timestamp, and T in whole seconds - only for two or more records every one of which has a
 * parseable time; otherwise null (`unknown`, never zero).
 */
function attemptOf(records) {
  const calls = records.map((record) => ({ record, usage: usageOf(record), at: timeOf(record) }));
  calls.sort((a, b) => {
    const at = a.at == null ? Infinity : a.at;
    const bt = b.at == null ? Infinity : b.at;
    return at - bt;
  });
  const timed = calls.length >= 2 && calls.every((c) => c.at != null);
  const first = timed ? calls[0].at : null;
  const last = timed ? calls[calls.length - 1].at : null;
  const sums = { tokens_in: 0, tokens_out: 0, cache_read: 0, cache_write: 0 };
  let known = calls.length > 0;
  for (const call of calls) {
    if (!known) break;
    if (!call.usage) { known = false; break; }
    for (const key of Object.keys(sums)) {
      if (call.usage[key] == null) { known = false; break; }
      sums[key] += call.usage[key];
    }
  }
  return {
    calls,
    usage: known ? sums : null,
    duration_s: timed ? (last - first) / 1000 : null,
    seconds: timed ? Math.round((last - first) / 1000) : null,
    first_time: timed ? new Date(first).toISOString() : null,
    last_time: timed ? new Date(last).toISOString() : null,
  };
}

/** The record that gives the attempt its id: the latest timed call, else the last call of the file order. */
function idRecordOf(attempt) {
  if (!attempt.calls.length) return null;
  const timed = attempt.calls.filter((call) => call.at != null);
  return (timed.length ? timed[timed.length - 1] : attempt.calls[attempt.calls.length - 1]).record;
}

/** The attempt -> the printed line; the id is the attempt's last call, as the card's spend line expects. */
function formatAttempt(attempt) {
  const record = idRecordOf(attempt);
  const id = record ? recordId(record) : null;
  const tail = id ? ', `' + id + '`' : ', id unknown';
  if (!attempt.usage) return 'unknown' + tail;
  const grouping = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const usage = attempt.usage;
  const total = usage.tokens_in + usage.tokens_out + usage.cache_read + usage.cache_write;
  const parts = [
    grouping(total) + ' tokens (' + grouping(usage.cache_read) + ' cache-read)',
    grouping(usage.tokens_out) + ' out',
    attempt.seconds == null ? 'unknown s' : attempt.seconds + ' s',
  ];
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
  const base = root || ROOT;
  const wanted = 'card-' + String(n).replace(/^card-/i, '');
  const files = [];
  for (const dir of [path.join(base, '.devtool', 'features'), path.join(base, '.devtool', 'features', 'done')]) {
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

/** The lines of the card section `## History`; null when the card carries none. */
function historyOf(text) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((line) => /^##\s+History\b/.test(line));
  if (start === -1) return null;
  const body = [];
  for (let i = start + 1; i < lines.length; i++) {
    if (/^##\s/.test(lines[i])) break;
    body.push(lines[i]);
  }
  return body;
}

/**
 * The call ids the card's spend lines in `## History` name - the only place on the board that ties a ledger
 * record to a card, since the record itself carries no card number. `null` when the board has no such card, so
 * the search stays empty instead of falling back to the whole ledger.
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
    const history = historyOf(text);
    if (!history) continue;
    for (const line of history) {
      const re = /`(dsh-[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)`/g;
      let match;
      while ((match = re.exec(line)) != null) ids.add(match[1]);
    }
  }
  return ids;
}

/** Applies the CLI filters (card, session prefix, turn, step). */
function filter(records, args, root) {
  const base = root || ROOT;
  let kept = records;
  if (args.card != null) {
    const wanted = String(args.card).replace(/^card-/i, '');
    const ids = cardCallIds(base, wanted);
    kept = kept.filter((r) => {
      const id = recordId(r);
      if (ids != null && id != null && ids.has(id)) return true;
      const card = r.card != null ? r.card : r.card_id;
      return card != null && String(card).replace(/^card-/i, '') === wanted;
    });
  }
  if (args.session != null) {
    const wanted = String(args.session);
    kept = kept.filter((r) => {
      const session = callKey(r).session;
      return session === wanted || session.startsWith(wanted + '-');
    });
  }
  if (args.turn != null) kept = kept.filter((r) => callKey(r).turn === String(args.turn));
  if (args.step != null) kept = kept.filter((r) => callKey(r).step === String(args.step));
  return kept;
}

/**
 * The CLI selection: `--call` - the latest matching record; otherwise the attempt of the latest matching
 * record's session (the whole session, so a card line is the session's spend, not one call's).
 */
function selectAttempt(records, args, root) {
  const matched = dedupe(filter(records, args, root));
  if (!matched.length) return { matched: 0, calls: [], attempt: null, single: null };
  const latest = latestOf(matched);
  if (args.call) return { matched: matched.length, calls: [latest], attempt: null, single: latest };
  const session = callKey(latest).session;
  const calls = matched.filter((r) => callKey(r).session === session);
  return { matched: matched.length, calls, attempt: attemptOf(calls), single: latest };
}

function helpText() {
  return [
    'usage: node .dsh/scripts/spend.cjs [--last] [--session <id>] [--card NNN] [--turn N] [--step N] [--json]',
    '       node .dsh/scripts/spend.cjs --call [--session <id>] [--json]',
    '       node .dsh/scripts/spend.cjs --selftest',
    '',
    'Reads .dsh/.ledger/calls.jsonl (written by the forma-mind plugin) and prints the spend line:',
    '  N tokens (R cache-read), O out, T s, `dsh-<call id>`',
    'A spend line is an attempt aggregate: the calls of one session. N sums the four counters (uncached input +',
    'cache-read + cache-write + output); T is the span between the first and the last call timestamp in whole',
    'seconds. Fewer than two calls, or a call without a parseable time, prints `unknown s` - never zero, never',
    'an estimate. `--call` prints the latest single record instead (the record\'s own duration, if any).',
    '`--card NNN` keeps the calls the card\'s spend lines in `## History` name: the ledger record carries no card',
    'number, so the card is resolved through its board file (`.devtool/features/card-NNN-*.md`, including',
    '`done/`). A card absent from the board selects nothing, never the whole ledger.',
    'The id field is the record\'s own id (shaped dsh-<session>-<turn>-<step>), backticked; a record without a',
    'usable id falls back to a sanitized dsh-<session>-<turn>-<step>, a record without a call key prints',
    '`id unknown`. A ledger without usage counters prints `unknown`.',
  ].join('\n');
}

// ---------------------------------------------------------------------------------------------------------------
// The self-test: the four counters sum, T is the timestamp span, and a missing time stays unknown, never zero.

function selftest() {
  const failures = [];
  const check = (name, ok) => { if (!ok) failures.push(name); };
  const usage = (input, output, cacheRead, cacheWrite) => ({ tokens_in: input, tokens_out: output, cache_read: cacheRead, cache_write: cacheWrite });
  const record = (session, turn, step, time, counters, id) => ({ session, turn, step, time, usage: counters, id });
  const first = record('aaaaaaaa-1111', 1, 1, '2026-12-04T10:00:00.000Z', usage(100, 10, 1000, 5), 'dsh-aaaaaaaa-1-1');
  const second = record('aaaaaaaa-1111', 1, 2, '2026-12-04T10:01:40.000Z', usage(200, 20, 2000, 0), 'dsh-aaaaaaaa-1-2');
  const attempt = attemptOf([first, second]);

  check('attempt sums all four counters', attempt.usage
    && attempt.usage.tokens_in === 300 && attempt.usage.tokens_out === 30
    && attempt.usage.cache_read === 3000 && attempt.usage.cache_write === 5);
  check('attempt T is the timestamp span', attempt.duration_s === 100 && attempt.seconds === 100);
  check('the line is canonical', formatAttempt(attempt) === '3 335 tokens (3 000 cache-read), 30 out, 100 s, `dsh-aaaaaaaa-1-2`');

  const missingTime = attemptOf([first, record('aaaaaaaa-1111', 1, 2, null, usage(1, 1, 1, 0), 'dsh-aaaaaaaa-1-3')]);
  check('a missing timestamp makes T unknown', missingTime.seconds === null && formatAttempt(missingTime).includes('unknown s'));
  check('one call makes T unknown, not zero', attemptOf([first]).seconds === null);
  check('no timestamp is ever printed as zero', !formatAttempt(missingTime).includes(' 0 s'));

  const unknownCounter = attemptOf([record('bbbbbbbb-2222', 1, 1, '2026-12-04T10:00:00.000Z', usage(5, 1, null, 0), 'dsh-bbbbbbbb-1-1')]);
  check('a missing counter keeps the attempt unknown', unknownCounter.usage === null && formatAttempt(unknownCounter).startsWith('unknown, `dsh-bbbbbbbb-1-1`'));

  const hostStyle = { session: 'cccccccc-3333', turn: 1, step: 1, time: '2026-12-04T10:00:00.000Z', usage: { inputTokens: 100, outputTokens: 10, cacheReadTokens: 900, totalTokens: 1010 } };
  const hostUsage = usageOf(hostStyle);
  check('an omitted zero cache counter is derived from totalTokens', hostUsage && hostUsage.cache_write === 0 && hostUsage.cache_read === 900);
  check('a record without its own id falls back to the call key', recordId(hostStyle) === 'dsh-cccccccc-1-1');

  const older = record('dddddddd-4444', 1, 1, '2026-12-04T09:00:00.000Z', usage(10, 1, 0, 0), 'dsh-dddddddd-1-1');
  const olderNext = record('dddddddd-4444', 1, 2, '2026-12-04T09:10:00.000Z', usage(10, 1, 0, 0), 'dsh-dddddddd-1-2');
  const selection = selectAttempt([older, olderNext, first, second], {});
  check('the default selection is the latest session attempt', selection.attempt && selection.attempt.calls.length === 2
    && callKey(selection.attempt.calls[0].record).session === 'aaaaaaaa-1111');

  const byPrefix = selectAttempt([older, olderNext, first, second], { session: 'dddddddd' });
  check('a session prefix selects its attempt', byPrefix.attempt && byPrefix.attempt.calls.length === 2
    && callKey(byPrefix.single).session === 'dddddddd-4444');

  const single = selectAttempt([older, first], { call: true });
  check('--call keeps one record', single.attempt === null && single.single === first && formatLine(single.single).includes('`dsh-aaaaaaaa-1-1`'));

  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'spend-selftest-'));
  const fixtureNumber = 700 + 77;
  const doneNumber = 800 + 88;
  const fixtureCard = path.join(fixture, '.devtool', 'features', 'card-' + fixtureNumber + '-spend-selftest.md');
  const fixtureDone = path.join(fixture, '.devtool', 'features', 'done', 'card-' + doneNumber + '-spend-selftest.md');
  fs.mkdirSync(path.dirname(fixtureDone), { recursive: true });
  fs.writeFileSync(fixtureCard, '# Card\n\n## History\n\n- attempt, 3 335 tokens, `dsh-aaaaaaaa-1-2` - dsh: selftest\n\n## Result\n\nok\n', 'utf8');
  fs.writeFileSync(fixtureDone, '# Card\n\n## History\n\n- attempt, 7 tokens, `dsh-bbbbbbbb-1-1` - dsh: selftest\n', 'utf8');
  const cardIds = cardCallIds(fixture, fixtureNumber);
  check('a card resolves its ids through the spend lines in ## History', cardIds && cardIds.size === 1 && cardIds.has('dsh-aaaaaaaa-1-2'));
  check('a card of done/ resolves too', (cardCallIds(fixture, 'card-' + doneNumber) || new Set()).has('dsh-bbbbbbbb-1-1'));
  check('a card absent from the board yields no ids', cardCallIds(fixture, 999999) === null);
  const cardRecord = record('bbbbbbbb-2222', 1, 1, '2026-12-04T11:00:00.000Z', usage(5, 1, 0, 0), 'dsh-bbbbbbbb-1-1');
  const cardSelection = selectAttempt([older, first, cardRecord], { card: String(doneNumber) }, fixture);
  check('--card keeps the call its History line names', cardSelection.matched === 1
    && recordId(cardSelection.single) === 'dsh-bbbbbbbb-1-1');
  const unknownCard = selectAttempt([older, first, cardRecord], { card: '999999' }, fixture);
  check('an unknown card selects nothing, never the whole ledger', unknownCard.matched === 0);
  try {
    fs.rmSync(fixture, { recursive: true, force: true });
  } catch {
    // the temporary fixture is disposable
  }

  return failures.length === 0
    ? { ok: true, note: 'selftest ok' }
    : { ok: false, note: 'mismatch: ' + failures.join('; ') };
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
  if (args.selftest) {
    const result = selftest();
    process.stdout.write((result.ok ? 'PASS ' : 'FAIL ') + result.note + '\n');
    return result.ok ? 0 : 1;
  }

  let ledger;
  try {
    ledger = readLedger();
  } catch (e) {
    process.stderr.write('spend: the ledger is unreadable: ' + LEDGER_PATH + ' (' + e.message + ')\n');
    return 2;
  }

  const selection = selectAttempt(ledger.records, args);
  const line = selection.attempt ? formatAttempt(selection.attempt) : (selection.single ? formatLine(selection.single) : 'unknown');
  const single = selection.single;
  const cardNumber = args.card != null ? String(args.card).replace(/^card-/i, '') : null;

  if (args.json) {
    const payload = {
      engine: 'dsh',
      card: cardNumber,
      line,
      id: single ? recordId(single) : null,
      call: single ? callKey(single) : null,
      usage: selection.attempt ? selection.attempt.usage : (single ? usageOf(single) : null),
      duration_s: selection.attempt ? selection.attempt.duration_s : (single ? secondsOf(single) : null),
      seconds: selection.attempt ? selection.attempt.seconds : null,
      calls: selection.attempt ? selection.attempt.calls.length : (single ? 1 : 0),
      first_time: selection.attempt ? selection.attempt.first_time : null,
      last_time: selection.attempt ? selection.attempt.last_time : null,
      records: ledger.records.length,
      matched: selection.matched,
      ledger: fs.existsSync(LEDGER_PATH),
      broken_lines: ledger.broken,
      note: selection.matched
        ? null
        : (cardNumber != null
          ? 'no spend line in `## History` of card ' + cardNumber + ' names a ledger call'
          : 'no matching call in .dsh/.ledger/calls.jsonl'),
    };
    process.stdout.write(JSON.stringify(payload, null, 2) + '\n');
    return 0;
  }

  process.stdout.write(line + '\n');
  if (!selection.matched) {
    const scope = cardNumber != null ? ' for card ' + cardNumber + ' (its spend lines in `## History` name the calls)' : '';
    process.stderr.write('spend: no matching call in .dsh/.ledger/calls.jsonl' + scope + ' (the ledger is written by the forma-mind plugin)\n');
  }
  if (ledger.broken) process.stderr.write('spend: skipped ' + ledger.broken + ' unreadable ledger line(s)\n');
  return 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = {
  main, formatLine, formatAttempt, usageOf, callKey, readLedger, timeOf,
  attemptOf, selectAttempt, recordId, cardFilesOf, historyOf, cardCallIds, selftest,
};
