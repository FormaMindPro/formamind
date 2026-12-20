'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
  EVENTS_REL,
  MAX_FILE_BYTES,
  MAX_RECENT,
  logGuardEvent,
  readGuardSummary,
} = require('./guard-events.cjs');

const C = (n) => 'card' + '-' + n;
const D = ['2026', '12', '20'].join('-');

function makeTempRoot(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('logGuardEvent creates dir and appends compact JSONL events', () => {
  const root = makeTempRoot('forma-guard-events-append-');
  try {
    const ok1 = logGuardEvent({
      root,
      engine: 'Claude',
      guardId: 'guard-delete',
      action: 'block',
      card: C(101),
      reasonCode: 'protected_path',
    });
    const ok2 = logGuardEvent({
      root,
      engine: 'antigravity',
      guardId: 'secret-scan',
      action: 'warn',
      card: 'CARD-42',
      reasonCode: 'write_law',
    });
    assert.equal(ok1, true);
    assert.equal(ok2, true);

    const filePath = path.join(root, EVENTS_REL);
    const lines = fs.readFileSync(filePath, 'utf8').trim().split('\n');
    assert.equal(lines.length, 2);

    const e1 = JSON.parse(lines[0]);
    assert.deepEqual(Object.keys(e1).sort(), ['action', 'card', 'engine', 'guard_id', 'reason_code', 'ts']);
    assert.equal(e1.engine, 'claude');
    assert.equal(e1.guard_id, 'guard-delete');
    assert.equal(e1.action, 'block');
    assert.equal(e1.card, C(101));
    assert.equal(e1.reason_code, 'protected_path');
    assert.match(e1.ts, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);

    const e2 = JSON.parse(lines[1]);
    assert.equal(e2.card, 'card-42');
    assert.equal(e2.action, 'warn');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('logGuardEvent sanitizes tokens and never leaks secrets or extra fields', () => {
  const root = makeTempRoot('forma-guard-events-sanitize-');
  try {
    const fakeKey = 'sk' + '-proj-fakeValueForUnitTestOnly';
    const fakeGhp = 'ghp' + '_fakeTokenForUnitTest';
    const fakeJwt = 'eyJ' + 'hbGciOiJIUzI1NiJ9';
    const ok = logGuardEvent({
      root,
      engine: fakeKey,
      guardId: 'rm -rf /etc/passwd',
      action: 'API_KEY=xyz',
      card: `${C(101)}-secret-suffix`,
      reasonCode: 'TOKEN=' + fakeKey,
      command: 'echo ' + fakeKey,
      content: 'password=sample-value',
    });
    assert.equal(ok, true);

    const raw = fs.readFileSync(path.join(root, EVENTS_REL), 'utf8');
    assert.equal(raw.includes(fakeKey), false);
    assert.equal(raw.includes('sample-value'), false);
    assert.equal(raw.includes('passwd'), false);
    assert.equal(raw.includes('API_KEY'), false);

    const e = JSON.parse(raw.trim());
    assert.equal(e.engine, 'unknown');
    assert.equal(e.guard_id, 'unknown');
    assert.equal(e.action, 'unknown');
    assert.equal(e.card, null);
    assert.equal(e.reason_code, null);
    assert.deepEqual(Object.keys(e).sort(), ['action', 'card', 'engine', 'guard_id', 'reason_code', 'ts']);

    // Also verify hex blob and token prefixes are rejected.
    logGuardEvent({
      root,
      engine: fakeGhp,
      guardId: '0123456789abcdef0123456789abcdef',
      action: 'block',
      card: 'not-a-card',
      reasonCode: fakeJwt,
    });
    const lines = fs.readFileSync(path.join(root, EVENTS_REL), 'utf8').trim().split('\n');
    const e2 = JSON.parse(lines[1]);
    assert.equal(e2.engine, 'unknown');
    assert.equal(e2.guard_id, 'unknown');
    assert.equal(e2.card, null);
    assert.equal(e2.reason_code, null);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('readGuardSummary aggregates counts and caps recent entries', () => {
  const root = makeTempRoot('forma-guard-events-summary-');
  try {
    for (let i = 0; i < MAX_RECENT + 5; i += 1) {
      logGuardEvent({
        root,
        engine: i % 2 === 0 ? 'claude' : 'codex',
        guardId: i % 3 === 0 ? 'write-law' : 'guard-delete',
        action: i % 4 === 0 ? 'warn' : 'block',
        card: 'card-' + (i + 1),
        reasonCode: 'r' + i,
      });
    }
    // Inject a malformed line and an extra unsafe field line to verify robustness.
    const filePath = path.join(root, EVENTS_REL);
    fs.appendFileSync(filePath, '{not json\n', 'utf8');
    fs.appendFileSync(
      filePath,
      JSON.stringify({
        ts: `${D}T00:00:00Z`,
        engine: 'dsh',
        guard_id: '__proto__',
        action: 'block',
        card: C(999),
        leaked: 'should-not-appear',
      }) + '\n',
      'utf8'
    );

    const summary = readGuardSummary(root);
    assert.equal(summary.total, MAX_RECENT + 6);
    assert.equal(summary.byEngine.claude, 13);
    assert.equal(summary.byEngine.codex, 12);
    assert.equal(summary.byEngine.dsh, 1);
    assert.equal(summary.byGuard['write-law'], 9);
    assert.equal(summary.byGuard['guard-delete'], 16);
    assert.equal(summary.byGuard.unknown, 1);
    assert.equal(summary.byAction.warn, 7);
    assert.equal(summary.byAction.block, 19);
    assert.equal(summary.recent.length, MAX_RECENT);

    const last = summary.recent[summary.recent.length - 1];
    assert.equal(last.card, C(999));
    assert.equal(last.guard_id, 'unknown');
    assert.equal('leaked' in last, false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('readGuardSummary returns empty object on missing file', () => {
  const root = makeTempRoot('forma-guard-events-missing-');
  try {
    assert.deepEqual(readGuardSummary(root), {
      total: 0,
      byGuard: {},
      byEngine: {},
      byAction: {},
      recent: [],
    });
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('logGuardEvent rotates when file exceeds 5 MB', () => {
  const root = makeTempRoot('forma-guard-events-rotate-');
  try {
    const filePath = path.join(root, EVENTS_REL);
    const rotatedPath = filePath + '.1';
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, 'x'.repeat(MAX_FILE_BYTES + 10) + '\n', 'utf8');

    const ok = logGuardEvent({
      root,
      engine: 'claude',
      guardId: 'guard-delete',
      action: 'block',
      card: 'card-10',
      reasonCode: 'protected_path',
    });
    assert.equal(ok, true);
    assert.equal(fs.existsSync(rotatedPath), true);
    const lines = fs.readFileSync(filePath, 'utf8').trim().split('\n');
    assert.equal(lines.length, 1);
    assert.equal(JSON.parse(lines[0]).card, 'card-10');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('logGuardEvent and readGuardSummary never throw on invalid root or args', () => {
  const root = makeTempRoot('forma-guard-events-invalid-');
  try {
    // Create a regular file where a directory is expected so mkdir/append fails.
    const blockerFile = path.join(root, 'not-a-dir');
    fs.writeFileSync(blockerFile, 'file', 'utf8');

    assert.equal(logGuardEvent(null), false);
    assert.equal(logGuardEvent({ root: null, guardId: 'g', action: 'block' }), false);
    assert.equal(logGuardEvent({ root: '', guardId: 'g', action: 'block' }), false);
    assert.equal(logGuardEvent({ root: 'bad\0root', guardId: 'g', action: 'block' }), false);
    assert.equal(logGuardEvent({ root: blockerFile, guardId: 'g', action: 'block' }), false);

    assert.deepEqual(readGuardSummary(null), {
      total: 0,
      byGuard: {},
      byEngine: {},
      byAction: {},
      recent: [],
    });
    assert.deepEqual(readGuardSummary(blockerFile), {
      total: 0,
      byGuard: {},
      byEngine: {},
      byAction: {},
      recent: [],
    });
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
