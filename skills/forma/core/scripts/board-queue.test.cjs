#!/usr/bin/env node
'use strict';

/**
 * board-queue.test.cjs - unit tests for board-queue.cjs.
 *
 * Pure ASCII (prohibition 19), zero project traces (prohibition 16).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SCRIPT = path.join(__dirname, 'board-queue.cjs');
const bq = require('./board-queue.cjs');

function makeTmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'forma-bq-test-'));
}

function syntheticCard(n) {
  return `card-${String(n).padStart(3, '0')}`;
}

test('queuePath resolves under .forma/living/board-queue.jsonl', () => {
  const root = makeTmp();
  try {
    const p = bq.queuePath(root);
    assert.equal(p, path.join(root, '.forma', 'living', 'board-queue.jsonl'));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('appendEvent creates directory and persists normalized event fields', () => {
  const root = makeTmp();
  try {
    const card = syntheticCard(201);
    const res = bq.appendEvent(root, {
      event: 'card.created',
      card,
      board: 'protocol',
      epic: '3. Protocol',
      goal: 'goal-protocol',
      assignee: 'Intent',
      status: 'backlog',
      triggered_by: syntheticCard(200),
      engine: 'test-engine',
    });
    assert.equal(res.ok, true);
    assert.ok(res.id);

    const events = bq.readEvents(root);
    assert.equal(events.length, 1);
    assert.equal(events[0].id, res.id);
    assert.equal(events[0].event, 'card.created');
    assert.equal(events[0].card, card);
    assert.equal(events[0].board, 'protocol');
    assert.equal(events[0].triggered_by, syntheticCard(200));
    assert.equal(events[0].engine, 'test-engine');
    assert.ok(Number.isFinite(Date.parse(events[0].ts)));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('readEvents skips malformed lines and supports since/board/unacked filters', () => {
  const root = makeTmp();
  try {
    const baseMs = Date.now() - 60000;
    const t1 = new Date(baseMs).toISOString();
    const t2 = new Date(baseMs + 20000).toISOString();
    const t3 = new Date(baseMs + 40000).toISOString();

    const r1 = bq.appendEvent(root, { ts: t1, event: 'card.created', card: syntheticCard(301), board: 'channels' });
    const r2 = bq.appendEvent(root, { ts: t2, event: 'card.moved', card: syntheticCard(301), board: 'protocol' });
    const r3 = bq.appendEvent(root, { ts: t3, event: 'card.created', card: syntheticCard(302), board: 'channels' });

    fs.appendFileSync(bq.queuePath(root), 'not-json\n[1,2,3]\n\n', 'utf8');

    assert.equal(bq.readEvents(root).length, 3);
    assert.equal(bq.readEvents(root, { board: 'channels' }).length, 2);
    assert.equal(bq.readEvents(root, { since: t2 }).length, 2);

    const ack = bq.ackEvent(root, r1.id);
    assert.equal(ack.ok, true);
    const unacked = bq.readEvents(root, { unacked: true });
    assert.deepEqual(unacked.map((e) => e.id), [r2.id, r3.id]);
    assert.equal(bq.readEvents(root, { board: 'channels', unacked: true }).length, 1);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('appendEvent rotates queue to prev file when size reaches 5 MB', () => {
  const root = makeTmp();
  try {
    const qp = bq.queuePath(root);
    fs.mkdirSync(path.dirname(qp), { recursive: true });
    fs.writeFileSync(qp, 'a'.repeat(bq.MAX_BYTES + 10) + '\n', 'utf8');

    const res = bq.appendEvent(root, { event: 'card.created', card: syntheticCard(401), board: 'results' });
    assert.equal(res.ok, true);
    assert.equal(fs.existsSync(bq.prevQueuePath(root)), true);

    const events = bq.readEvents(root);
    assert.equal(events.length, 1);
    assert.equal(events[0].card, syntheticCard(401));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('appendEvent is fail-safe and never throws on invalid disk target', () => {
  const root = makeTmp();
  try {
    const blocker = path.join(root, 'file-blocker');
    fs.writeFileSync(blocker, 'x', 'utf8');
    const res = bq.appendEvent(blocker, { event: 'card.created', card: syntheticCard(501) });
    assert.equal(res.ok, false);
    assert.ok(typeof res.error === 'string' && res.error.length > 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('CLI supports --tail, --stats --json, and --selftest', () => {
  const root = makeTmp();
  try {
    for (let i = 1; i <= 5; i += 1) {
      bq.appendEvent(root, { event: 'card.created', card: syntheticCard(600 + i), board: 'channels' });
    }
    const tail = spawnSync(process.execPath, [SCRIPT, '--root', root, '--tail', '2'], { encoding: 'utf8', windowsHide: true });
    assert.equal(tail.status, 0);
    const tailLines = tail.stdout.trim().split(/\r?\n/).filter(Boolean);
    assert.equal(tailLines.length, 2);

    const stats = spawnSync(process.execPath, [SCRIPT, '--root', root, '--stats', '--json'], { encoding: 'utf8', windowsHide: true });
    assert.equal(stats.status, 0);
    const parsed = JSON.parse(stats.stdout);
    assert.equal(parsed.total, 5);
    assert.equal(parsed.unacked, 5);

    const st = spawnSync(process.execPath, [SCRIPT, '--selftest'], { encoding: 'utf8', windowsHide: true });
    assert.equal(st.status, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
