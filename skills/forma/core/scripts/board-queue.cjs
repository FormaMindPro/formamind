#!/usr/bin/env node
'use strict';

/**
 * board-queue.cjs - fail-safe atomic JSONL event bus for the 10-board dispatcher.
 *
 * Manages `.forma/living/board-queue.jsonl` relative to a project root, with
 * size rotation at 5 MB (`board-queue.prev.jsonl`) and lightweight ack markers.
 *
 * Pure Node.js, zero external dependencies, strict ASCII (prohibition 19),
 * zero project traces (prohibition 16).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const MAX_BYTES = 5 * 1024 * 1024;
const QUEUE_REL = path.join('.forma', 'living', 'board-queue.jsonl');
const PREV_REL = path.join('.forma', 'living', 'board-queue.prev.jsonl');

function queuePath(root) {
  return path.join(path.resolve(root), QUEUE_REL);
}

function prevQueuePath(root) {
  return path.join(path.resolve(root), PREV_REL);
}

function makeEventId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function rotateIfNeeded(qp, pp) {
  try {
    if (!fs.existsSync(qp)) return false;
    const st = fs.statSync(qp);
    if (st.size < MAX_BYTES) return false;
    try {
      if (fs.existsSync(pp)) fs.unlinkSync(pp);
    } catch { /* ignore old prev cleanup */ }
    fs.renameSync(qp, pp);
    return true;
  } catch {
    return false;
  }
}

function appendEvent(root, event) {
  try {
    const qp = queuePath(root);
    const pp = prevQueuePath(root);
    const dir = path.dirname(qp);
    fs.mkdirSync(dir, { recursive: true });
    rotateIfNeeded(qp, pp);

    const ev = (event && typeof event === 'object') ? event : {};
    const record = {
      id: ev.id ? String(ev.id) : makeEventId(),
      ts: ev.ts ? String(ev.ts) : new Date().toISOString(),
      event: ev.event ? String(ev.event) : 'unknown',
      card: ev.card != null ? String(ev.card) : null,
      board: ev.board != null ? String(ev.board) : null,
      epic: ev.epic != null ? String(ev.epic) : null,
      goal: ev.goal != null ? String(ev.goal) : null,
      assignee: ev.assignee != null ? String(ev.assignee) : null,
      status: ev.status != null ? String(ev.status) : null,
      triggered_by: ev.triggered_by != null ? String(ev.triggered_by) : null,
      engine: ev.engine != null ? String(ev.engine) : null,
    };
    if (ev.to != null) record.to = String(ev.to);
    if (ev.mode != null) record.mode = String(ev.mode);
    if (ev.ack_id != null) record.ack_id = String(ev.ack_id);
    if (ev.note != null) record.note = String(ev.note);
    if (ev.dedupe_key != null) record.dedupe_key = String(ev.dedupe_key);
    if (ev.ttl_s != null && Number.isFinite(Number(ev.ttl_s))) record.ttl_s = Number(ev.ttl_s);
    if (ev.payload && typeof ev.payload === 'object') record.payload = ev.payload;

    // Idempotency: skip duplicate unacked events with matching dedupe_key.
    if (record.dedupe_key) {
      const existing = parseRawLines(qp);
      const dup = existing.events.find((e) => (
        e.event !== 'event.ack'
        && e.dedupe_key === record.dedupe_key
        && !(e.id && existing.ackedIds.has(String(e.id)))
      ));
      if (dup) {
        return { ok: true, id: dup.id, deduped: true, path: qp };
      }
    }

    fs.appendFileSync(qp, JSON.stringify(record) + '\n', 'utf8');
    return { ok: true, id: record.id, path: qp };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : String(err) };
  }
}

function parseRawLines(qp) {
  let raw = '';
  try {
    if (!fs.existsSync(qp)) return { events: [], ackedIds: new Set(), malformed: 0, exists: false, bytes: 0 };
    const st = fs.statSync(qp);
    raw = fs.readFileSync(qp, 'utf8');
    const events = [];
    const ackedIds = new Set();
    let malformed = 0;

    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      let parsed;
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        malformed += 1;
        continue;
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        malformed += 1;
        continue;
      }
      if (parsed.event === 'event.ack' && parsed.ack_id) {
        ackedIds.add(String(parsed.ack_id));
      }
      events.push(parsed);
    }
    return { events, ackedIds, malformed, exists: true, bytes: st.size };
  } catch {
    return { events: [], ackedIds: new Set(), malformed: 0, exists: false, bytes: 0 };
  }
}

function readEvents(root, opts = {}) {
  const qp = queuePath(root);
  const { events, ackedIds } = parseRawLines(qp);
  const options = (opts && typeof opts === 'object') ? opts : {};

  let sinceMs = null;
  if (options.since !== undefined && options.since !== null && options.since !== '') {
    sinceMs = typeof options.since === 'number' ? options.since : Date.parse(String(options.since));
    if (!Number.isFinite(sinceMs)) sinceMs = null;
  }

  const boardFilter = options.board ? String(options.board).toLowerCase() : null;
  const unackedOnly = Boolean(options.unacked);
  const includeAcks = Boolean(options.includeAcks);
  const includeExpired = Boolean(options.includeExpired);
  const nowMs = Number.isFinite(options.nowMs) ? options.nowMs : Date.now();

  return events.filter((ev) => {
    if (!includeAcks && ev.event === 'event.ack') return false;
    if (sinceMs !== null) {
      const evMs = Date.parse(String(ev.ts || ''));
      if (!Number.isFinite(evMs) || evMs < sinceMs) return false;
    }
    if (boardFilter !== null) {
      const evBoard = ev.board ? String(ev.board).toLowerCase() : '';
      if (evBoard !== boardFilter) return false;
    }
    if (unackedOnly && ev.id && ackedIds.has(String(ev.id))) return false;
    if (!includeExpired && ev.ttl_s != null && Number.isFinite(Number(ev.ttl_s)) && ev.ts) {
      const evMs = Date.parse(String(ev.ts));
      if (Number.isFinite(evMs) && evMs + Number(ev.ttl_s) * 1000 < nowMs) return false;
    }
    return true;
  });
}

function ackEvent(root, eventId) {
  if (!eventId) return { ok: false, error: 'missing eventId' };
  return appendEvent(root, { event: 'event.ack', ack_id: String(eventId) });
}

function queueStats(root) {
  const qp = queuePath(root);
  const parsed = parseRawLines(qp);
  const nonAck = parsed.events.filter((e) => e.event !== 'event.ack');
  const byEvent = {};
  const byBoard = {};
  let ackedCount = 0;

  for (const ev of nonAck) {
    const k = ev.event || 'unknown';
    byEvent[k] = (byEvent[k] || 0) + 1;
    const b = ev.board || 'unassigned';
    byBoard[b] = (byBoard[b] || 0) + 1;
    if (ev.id && parsed.ackedIds.has(String(ev.id))) ackedCount += 1;
  }

  return {
    path: qp,
    exists: parsed.exists,
    bytes: parsed.bytes,
    max_bytes: MAX_BYTES,
    total: nonAck.length,
    acked: ackedCount,
    unacked: nonAck.length - ackedCount,
    malformed: parsed.malformed,
    by_event: byEvent,
    by_board: byBoard,
  };
}

function runSelftest() {
  const assert = require('assert');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-bq-'));
  try {
    const r1 = appendEvent(tmp, { event: 'card.created', card: 'card-' + 101, board: 'protocol', goal: 'goal-protocol' });
    assert.strictEqual(r1.ok, true, 'appendEvent must succeed');
    const r2 = appendEvent(tmp, { event: 'card.moved', card: 'card-' + 101, board: 'channels', status: 'todo' });
    assert.strictEqual(r2.ok, true, 'second appendEvent must succeed');

    fs.appendFileSync(queuePath(tmp), '{bad json line\n', 'utf8');

    const all = readEvents(tmp);
    assert.strictEqual(all.length, 2, 'malformed line must be skipped');
    const protoOnly = readEvents(tmp, { board: 'protocol' });
    assert.strictEqual(protoOnly.length, 1, 'board filter must match');

    const ackRes = ackEvent(tmp, r1.id);
    assert.strictEqual(ackRes.ok, true, 'ackEvent must succeed');
    const unacked = readEvents(tmp, { unacked: true });
    assert.strictEqual(unacked.length, 1, 'unacked filter must exclude acked event');
    assert.strictEqual(unacked[0].id, r2.id);

    const st = queueStats(tmp);
    assert.strictEqual(st.total, 2);
    assert.strictEqual(st.acked, 1);
    assert.strictEqual(st.unacked, 1);
    assert.strictEqual(st.malformed, 1);

    // Rotation test
    const pad = 'x'.repeat(MAX_BYTES + 32);
    fs.writeFileSync(queuePath(tmp), pad + '\n', 'utf8');
    const r3 = appendEvent(tmp, { event: 'card.created', card: 'card-' + 102, board: 'results' });
    assert.strictEqual(r3.ok, true, 'append after rotation must succeed');
    assert.strictEqual(fs.existsSync(prevQueuePath(tmp)), true, 'prev queue file must exist after rotation');
    const afterRot = readEvents(tmp);
    assert.strictEqual(afterRot.length, 1, 'fresh queue must contain only new event');

    // Fail-safe test: parent path is a file
    const blocker = path.join(tmp, 'blocker');
    fs.writeFileSync(blocker, 'not a dir', 'utf8');
    const bad = appendEvent(blocker, { event: 'card.created' });
    assert.strictEqual(bad.ok, false, 'appendEvent must return ok:false instead of throwing');

    console.log('board-queue selftest: ok');
    return 0;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function archiveQueue(root) {
  const qp = queuePath(root);
  if (!fs.existsSync(qp)) return { ok: true, archived: false, path: null, count: 0 };
  const parsed = parseRawLines(qp);
  const nonAck = parsed.events.filter((e) => e.event !== 'event.ack').length;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dest = path.join(path.dirname(qp), `board-queue.archive-${stamp}.jsonl`);
  fs.renameSync(qp, dest);
  return { ok: true, archived: true, path: dest, count: nonAck };
}

function parseCli(argv) {
  const out = { root: null, tail: null, stats: false, json: false, ack: null, archiveAll: false, selftest: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--root' && argv[i + 1]) {
      out.root = argv[++i];
    } else if (a === '--ack' && argv[i + 1]) {
      out.ack = argv[++i];
    } else if (a === '--archive-all') {
      out.archiveAll = true;
    } else if (a === '--tail') {
      const next = argv[i + 1];
      if (next && /^\d+$/.test(next)) {
        out.tail = Number(next);
        i += 1;
      } else {
        out.tail = 20;
      }
    } else if (a === '--stats') {
      out.stats = true;
    } else if (a === '--json') {
      out.json = true;
    } else if (a === '--selftest') {
      out.selftest = true;
    } else if (a === '--help' || a === '-h') {
      out.help = true;
    }
  }
  return out;
}

function printHelp() {
  console.log([
    'board-queue.cjs - fail-safe JSONL event bus for the 10-board dispatcher',
    '',
    'Usage:',
    '  node .forma/scripts/board-queue.cjs --tail [N] [--root <dir>]',
    '  node .forma/scripts/board-queue.cjs --stats --json [--root <dir>]',
    '  node .forma/scripts/board-queue.cjs --ack <event-id> [--root <dir>]',
    '  node .forma/scripts/board-queue.cjs --archive-all [--root <dir>]',
    '  node .forma/scripts/board-queue.cjs --selftest',
  ].join('\n'));
}

if (require.main === module) {
  const args = parseCli(process.argv.slice(2));
  if (args.help) {
    printHelp();
    process.exit(0);
  }
  if (args.selftest) {
    process.exit(runSelftest());
  }
  const root = args.root ? path.resolve(args.root) : path.resolve(__dirname, '..', '..');
  if (args.archiveAll) {
    const res = archiveQueue(root);
    console.log(JSON.stringify(res));
    process.exit(res.ok ? 0 : 1);
  }
  if (args.ack) {
    const res = ackEvent(root, args.ack);
    console.log(JSON.stringify(res));
    process.exit(res.ok ? 0 : 1);
  }
  if (args.stats) {
    const st = queueStats(root);
    if (args.json) {
      console.log(JSON.stringify(st, null, 2));
    } else {
      console.log(`queue: ${st.path} (${st.bytes} bytes, total=${st.total}, unacked=${st.unacked}, malformed=${st.malformed})`);
    }
    process.exit(0);
  }
  if (args.tail !== null) {
    const events = readEvents(root);
    const slice = events.slice(-args.tail);
    for (const ev of slice) {
      console.log(JSON.stringify(ev));
    }
    process.exit(0);
  }
  printHelp();
  process.exit(0);
}

module.exports = {
  MAX_BYTES,
  queuePath,
  prevQueuePath,
  appendEvent,
  readEvents,
  ackEvent,
  archiveQueue,
  queueStats,
};
