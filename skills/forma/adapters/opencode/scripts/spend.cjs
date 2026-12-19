#!/usr/bin/env node
'use strict';

/**
 * spend.cjs - OpenCode Harness factual spend reader for opencode.db (SQLite)
 * and .opencode/.ledger/calls.jsonl.
 *
 * Verified schema (opencode 1.19.6):
 *   - v2: session_v2 / session_message (type='assistant', data JSON has tokens & time)
 *   - v1: session / message (data JSON has role='assistant', tokens, time)
 *   - tokens = { input, output, reasoning, cache: { read, write } }
 *     where input is NON-overlapping (uncached input only).
 *
 * Missing counters or missing DB always produce `unknown` / null - never 0 or estimates.
 *
 * CLI:
 *   node .opencode/scripts/spend.cjs [--last] [--session <id>] [--db <path>] [--json] [--selftest]
 *
 * Pure ASCII (prohibition 19), zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_LEDGER = path.join(ROOT, '.opencode', '.ledger', 'calls.jsonl');

function asNumber(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function defaultDbPath() {
  if (process.env.OPENCODE_DB_PATH) return path.resolve(process.env.OPENCODE_DB_PATH);
  const localDb = path.join(ROOT, '.opencode', 'opencode.db');
  if (fs.existsSync(localDb)) return localDb;
  const xdgData = process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share');
  return path.join(xdgData, 'opencode', 'opencode.db');
}

function tryLoadSqlite() {
  try {
    return require('node:sqlite');
  } catch {
    return null;
  }
}

function extractTokensFromData(data) {
  if (!data || typeof data !== 'object') {
    return { tokens_in: null, tokens_out: null, cache_read: null, cache_write: null, reasoning: null };
  }
  const t = data.tokens && typeof data.tokens === 'object' ? data.tokens : data;
  const cache = t.cache && typeof t.cache === 'object' ? t.cache : {};
  return {
    tokens_in: asNumber(t.input != null ? t.input : t.tokens_input),
    tokens_out: asNumber(t.output != null ? t.output : t.tokens_output),
    cache_read: asNumber(cache.read != null ? cache.read : t.tokens_cache_read),
    cache_write: asNumber(cache.write != null ? cache.write : t.tokens_cache_write),
    reasoning: asNumber(t.reasoning != null ? t.reasoning : t.tokens_reasoning),
  };
}

function durationFromTime(timeObj) {
  if (!timeObj || typeof timeObj !== 'object') return null;
  const c = asNumber(timeObj.created);
  const done = asNumber(timeObj.completed);
  if (c == null || done == null || done < c) return null;
  return Math.round((done - c) / 1000);
}

function readDbSpend(dbPath, sessionId) {
  const sqlite = tryLoadSqlite();
  if (!sqlite || !sqlite.DatabaseSync || !dbPath || !fs.existsSync(dbPath)) return null;

  let db = null;
  try {
    db = new sqlite.DatabaseSync(dbPath, { readOnly: true });

    const tryQueryV2 = () => {
      try {
        const row = sessionId
          ? db.prepare("SELECT id, session_id, time_created, time_updated, data FROM session_message WHERE session_id = ? AND type = 'assistant' ORDER BY time_created DESC LIMIT 1").get(sessionId)
          : db.prepare("SELECT id, session_id, time_created, time_updated, data FROM session_message WHERE type = 'assistant' ORDER BY time_created DESC LIMIT 1").get();
        if (!row) return null;
        const data = JSON.parse(row.data);
        const tokens = extractTokensFromData(data);
        const model = data.model && typeof data.model === 'object'
          ? (data.model.providerID ? data.model.providerID + '/' + data.model.id : data.model.id)
          : (typeof data.model === 'string' ? data.model : null);
        return {
          source: 'opencode.db:session_message',
          session: row.session_id,
          id: row.id,
          model,
          duration_s: durationFromTime(data.time),
          ...tokens,
        };
      } catch {
        return null;
      }
    };

    const tryQueryV1 = () => {
      try {
        const row = sessionId
          ? db.prepare("SELECT id, session_id, time_created, time_updated, data FROM message WHERE session_id = ? AND json_extract(data, '$.role') = 'assistant' ORDER BY time_created DESC LIMIT 1").get(sessionId)
          : db.prepare("SELECT id, session_id, time_created, time_updated, data FROM message WHERE json_extract(data, '$.role') = 'assistant' ORDER BY time_created DESC LIMIT 1").get();
        if (!row) return null;
        const data = JSON.parse(row.data);
        const tokens = extractTokensFromData(data);
        const model = data.modelID
          ? (data.providerID ? data.providerID + '/' + data.modelID : data.modelID)
          : null;
        return {
          source: 'opencode.db:message',
          session: row.session_id,
          id: row.id,
          model,
          duration_s: durationFromTime(data.time),
          ...tokens,
        };
      } catch {
        return null;
      }
    };

    const v2 = tryQueryV2();
    const v1 = tryQueryV1();
    if (v2 && v1) {
      return (v2.session === sessionId) ? v2 : v1;
    }
    return v2 || v1 || null;
  } catch {
    return null;
  } finally {
    if (db) {
      try { db.close(); } catch { /* ignore */ }
    }
  }
}

function readLedgerLast(ledgerPath, sessionId) {
  if (!ledgerPath || !fs.existsSync(ledgerPath)) return null;
  try {
    const lines = fs.readFileSync(ledgerPath, 'utf8').split(/\r?\n/).filter(Boolean);
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      try {
        const rec = JSON.parse(lines[i]);
        if (sessionId && rec.session !== sessionId && rec.session_id !== sessionId) continue;
        return {
          source: 'ledger',
          session: rec.session || rec.session_id || 'unknown',
          id: rec.id || 'unknown',
          model: rec.model || null,
          duration_s: asNumber(rec.duration_s),
          tokens_in: asNumber(rec.tokens_in),
          tokens_out: asNumber(rec.tokens_out),
          cache_read: asNumber(rec.cache_read),
          cache_write: asNumber(rec.cache_write),
          reasoning: asNumber(rec.reasoning),
        };
      } catch { /* skip bad line */ }
    }
    return null;
  } catch {
    return null;
  }
}

function formatLine(rec) {
  if (!rec) {
    return 'unknown tokens (cache-read unknown), out unknown, unknown s, `opencode-unknown`';
  }
  const hasAny = rec.tokens_in != null || rec.tokens_out != null || rec.cache_read != null || rec.cache_write != null;
  const total = hasAny
    ? (rec.tokens_in || 0) + (rec.tokens_out || 0) + (rec.cache_read || 0) + (rec.cache_write || 0) + (rec.reasoning || 0)
    : null;
  const nStr = total != null ? String(total) : 'unknown';
  const rStr = rec.cache_read != null ? String(rec.cache_read) : 'unknown';
  const oStr = rec.tokens_out != null ? String(rec.tokens_out) : 'unknown';
  const tStr = rec.duration_s != null ? rec.duration_s + ' s' : 'unknown s';
  const rawId = rec.id && rec.id !== 'unknown' ? String(rec.id).replace(/[^A-Za-z0-9._-]/g, '_') : 'unknown';
  const idTag = rawId.startsWith('opencode-') ? rawId : 'opencode-' + rawId;
  return nStr + ' tokens (' + rStr + ' cache-read), ' + oStr + ' out, ' + tStr + ', `' + idTag + '`';
}

function parseArgs(argv) {
  const out = { json: false, selftest: false, session: null, db: null, ledger: DEFAULT_LEDGER };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--json') out.json = true;
    else if (a === '--selftest') out.selftest = true;
    else if (a === '--last') continue;
    else if (a === '--session' && argv[i + 1]) out.session = argv[++i];
    else if (a === '--db' && argv[i + 1]) out.db = path.resolve(argv[++i]);
    else if (a === '--ledger' && argv[i + 1]) out.ledger = path.resolve(argv[++i]);
    else throw new Error('unknown argument: ' + a);
  }
  return out;
}

function runSelftest() {
  const assert = require('node:assert/strict');
  const tmpBase = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
    ? process.env.FORMA_TEST_TMP
    : os.tmpdir();
  const tmp = fs.mkdtempSync(path.join(tmpBase, 'opencode-spend-'));
  try {
    // 1. Missing DB -> honest unknown line
    assert.equal(readDbSpend(path.join(tmp, 'missing.db'), null), null);
    assert.match(formatLine(null), /unknown tokens \(cache-read unknown\), out unknown, unknown s/);

    // 2. Fixture SQLite DB (both v1 and v2)
    const sqlite = tryLoadSqlite();
    if (sqlite && sqlite.DatabaseSync) {
      const dbPath = path.join(tmp, 'opencode.db');
      const db = new sqlite.DatabaseSync(dbPath);
      db.exec('CREATE TABLE session (id TEXT PRIMARY KEY, directory TEXT, time_created INTEGER, time_updated INTEGER)');
      db.exec('CREATE TABLE message (id TEXT PRIMARY KEY, session_id TEXT, time_created INTEGER, time_updated INTEGER, data TEXT)');
      db.exec('CREATE TABLE session_v2 (id TEXT PRIMARY KEY, directory TEXT, time_created INTEGER, time_updated INTEGER)');
      db.exec('CREATE TABLE session_message (id TEXT PRIMARY KEY, session_id TEXT, type TEXT, seq INTEGER, time_created INTEGER, time_updated INTEGER, data TEXT)');
      db.prepare('INSERT INTO message VALUES (?, ?, ?, ?, ?)').run(
        'msg_v1', 'ses_v1', 1000, 4000,
        JSON.stringify({
          role: 'assistant',
          modelID: 'deepseek-v4.1-flash',
          providerID: 'opencode-go',
          tokens: { input: 100, output: 20, reasoning: 5, cache: { read: 50, write: 0 } },
          time: { created: 1000, completed: 4000 },
        })
      );
      db.prepare('INSERT INTO session_message VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        'msg_v2', 'ses_v2', 'assistant', 1, 2000, 7000,
        JSON.stringify({
          model: { id: 'deepseek-v4-pro', providerID: 'opencode-go' },
          tokens: { input: 200, output: 30, reasoning: 10, cache: { read: 80, write: 0 } },
          time: { created: 2000, completed: 7000 },
        })
      );
      db.close();

      const r1 = readDbSpend(dbPath, 'ses_v1');
      assert.equal(r1.tokens_in, 100);
      assert.equal(r1.tokens_out, 20);
      assert.equal(r1.cache_read, 50);
      assert.equal(r1.duration_s, 3);
      assert.match(formatLine(r1), /^175 tokens \(50 cache-read\), 20 out, 3 s, `opencode-msg_v1`$/);

      const r2 = readDbSpend(dbPath, 'ses_v2');
      assert.equal(r2.tokens_in, 200);
      assert.equal(r2.tokens_out, 30);
      assert.equal(r2.cache_read, 80);
      assert.equal(r2.duration_s, 5);
      assert.match(formatLine(r2), /^320 tokens \(80 cache-read\), 30 out, 5 s, `opencode-msg_v2`$/);
    }

    process.stdout.write('opencode spend selftest: ok\n');
    return 0;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function main(argv) {
  let opts;
  try {
    opts = parseArgs(argv || []);
  } catch (err) {
    process.stderr.write('spend: ' + err.message + '\n');
    return 1;
  }
  if (opts.selftest) return runSelftest();
  const dbPath = opts.db || defaultDbPath();
  const rec = readDbSpend(dbPath, opts.session) || readLedgerLast(opts.ledger, opts.session);
  const line = formatLine(rec);
  if (opts.json) {
    process.stdout.write(JSON.stringify({ ok: Boolean(rec), line, record: rec || null }, null, 2) + '\n');
  } else {
    process.stdout.write(line + '\n');
  }
  return 0;
}

module.exports = { readDbSpend, readLedgerLast, formatLine, extractTokensFromData, durationFromTime, runSelftest, main };

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}
