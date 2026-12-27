#!/usr/bin/env node
'use strict';

/**
 * board-steward.test.cjs - unit tests for board-steward.cjs advisory check.
 *
 * Pure ASCII (prohibition 19), zero project traces (prohibition 16).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const check = require('./board-steward.cjs');

function makeTmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'forma-steward-test-'));
}

function writeCard(dir, num, fm) {
  const cid = 'card' + '-' + String(num).padStart(3, '0');
  const lines = Object.entries(fm).map(([k, v]) => {
    if (Array.isArray(v)) return `${k}: [${v.map((x) => `"${x}"`).join(', ')}]`;
    if (v === null) return `${k}: null`;
    return `${k}: "${v}"`;
  });
  const body = `---\nid: "${cid}"\n${lines.join('\n')}\n---\n# ${cid}\n`;
  fs.writeFileSync(path.join(dir, `${cid}.md`), body, 'utf8');
  return cid;
}

test('board-steward: returns [] always and emits info only on non-steward non-pipeline assignee', () => {
  const root = makeTmp();
  try {
    const feat = path.join(root, '.devtool', 'features');
    fs.mkdirSync(feat, { recursive: true });

    // Matches steward (Broker) -> silent
    writeCard(feat, 1, { status: 'backlog', assignee: 'Broker', epic: '1. Analytics', labels: ['goal-analytics'] });
    // Standard pipeline node (Spec) -> silent
    writeCard(feat, 2, { status: 'backlog', assignee: 'Spec', epic: '1. Analytics', labels: ['goal-analytics'] });
    // Null assignee -> silent
    writeCard(feat, 3, { status: 'backlog', assignee: null, epic: '4. Resources', labels: ['goal-resources'] });
    // Non-steward, non-pipeline (Executor on analytics) -> advisory warn
    writeCard(feat, 4, { status: 'backlog', assignee: 'Executor', epic: '1. Analytics', labels: ['goal-analytics'] });
    // Done card with mismatched assignee -> ignored
    writeCard(feat, 5, { status: 'done', assignee: 'Describer', epic: '1. Analytics', labels: ['goal-analytics'] });

    const info = [];
    const errs = check.run({ root, info });
    assert.deepEqual(errs, []);
    assert.equal(info.length, 1);
    assert.match(info[0], /card-004/);
    assert.match(info[0], /Broker/);
    assert.match(info[0], /Executor/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('board-steward: emits kit_wave_batch advisory when multiple open cards await Kit', () => {
  const root = makeTmp();
  try {
    const feat = path.join(root, '.devtool', 'features');
    fs.mkdirSync(feat, { recursive: true });

    writeCard(feat, 10, { status: 'todo', assignee: 'Kit', epic: '3. Protocol', labels: ['goal-protocol'] });
    writeCard(feat, 11, { status: 'backlog', assignee: 'Intent', epic: '3. Protocol', labels: ['goal-protocol', 'role-missing'] });

    const info = [];
    const errs = check.run({ root, info });
    assert.deepEqual(errs, []);
    const c1 = 'card' + '-010';
    const c2 = 'card' + '-011';
    assert.ok(info.some((l) => /kit_wave_batch/.test(l) && l.includes(c1) && l.includes(c2)));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('board-steward: loads custom boards.json from project root', () => {
  const root = makeTmp();
  try {
    const cfgDir = path.join(root, '.forma', 'board');
    const feat = path.join(root, '.devtool', 'features');
    fs.mkdirSync(cfgDir, { recursive: true });
    fs.mkdirSync(feat, { recursive: true });

    fs.writeFileSync(
      path.join(cfgDir, 'boards.json'),
      JSON.stringify({ boards: [{ number: 1, code: 'analytics', owner: 'CustomOwner' }] }),
      'utf8'
    );
    writeCard(feat, 20, { status: 'todo', assignee: 'Broker', epic: '1. Analytics', labels: ['goal-analytics'] });

    const info = [];
    const errs = check.run({ root, info });
    assert.deepEqual(errs, []);
    assert.equal(info.length, 1);
    assert.match(info[0], /CustomOwner/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('board-steward: v2.0 contract helpers parse stage:executor slots, gateways, and Core contours', () => {
  const root = makeTmp();
  try {
    const c = check.loadBoardContract(root);
    assert.equal(c.contractVersion, '2.0');
    assert.equal(c.stageModel, 'stage:executor');
    assert.equal(c.boards.length, 10);
    assert.equal('legacyRouteMap' in c, false);
    assert.ok(c.boards.every((b) => !('legacy_routes' in b)));

    const b3 = c.boards.find((b) => b.number === 3);
    const b8 = c.boards.find((b) => b.number === 8);
    const b7 = c.boards.find((b) => b.number === 7);
    const b10 = c.boards.find((b) => b.number === 10);
    assert.equal(check.isGatewayBoard(b3), true);
    assert.equal(check.isGatewayBoard(b8), true);
    assert.equal(check.isCoreContourBoard(b10), true);
    assert.equal(check.isCoreContourBoard(b7), false);

    const slot = check.parseStageSlot('kit:plumb/kit?');
    assert.deepEqual(slot, { stage: 'kit', executors: ['plumb', 'kit'], optional: true });

    const feat = path.join(root, '.devtool', 'features');
    fs.mkdirSync(feat, { recursive: true });
    writeCard(feat, 30, { status: 'review', assignee: 'Kit', epic: '3. Protocol', labels: ['goal-protocol'] });
    writeCard(feat, 31, { status: 'in-progress', assignee: 'Intent', epic: '10. Template', labels: ['goal-template'] });
    writeCard(feat, 32, { status: 'in-progress', assignee: 'Intent', epic: '5. Balance', labels: ['goal-balance'] });

    const info = [];
    const errs = check.run({ root, info });
    assert.deepEqual(errs, []);
    assert.ok(info.some((l) => l.includes('gateway epic') && l.includes('3. Protocol')));
    assert.ok(info.some((l) => l.includes('service contour epic') && l.includes('10. Template')));
    assert.ok(info.some((l) => l.includes('epic 5') && l.includes('5. Balance')));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
