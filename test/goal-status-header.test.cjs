'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const PROTO = path.resolve(__dirname, '..');
const CHECK = path.join(PROTO, 'skills', 'forma', 'core', 'board', 'checks', 'goal-status-header.cjs');
const mod = require(CHECK);

function makeTmp() {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
    ? process.env.FORMA_TEST_TMP
    : os.tmpdir();
  return fs.mkdtempSync(path.join(base, 'goal-status-test-'));
}

test('goal-status-header --selftest exits 0', () => {
  const out = execFileSync(process.execPath, [CHECK, '--selftest'], { encoding: 'utf8' });
  assert.match(out, /^PASS /);
});

test('goals with draft or Status header return 0 findings in default and strict modes', () => {
  const dir = makeTmp();
  try {
    const g1 = path.join(dir, 'project', 'goals', 'goal-one');
    const g2 = path.join(dir, 'project', 'goals', 'goal-two');
    fs.mkdirSync(g1, { recursive: true });
    fs.mkdirSync(g2, { recursive: true });
    fs.writeFileSync(path.join(g1, 'GOAL.md'), '---\ndraft: false\n---\n\n# One\n');
    fs.writeFileSync(path.join(g2, 'GOAL.md'), '# Two\n\n**Status**: `open`\n');

    assert.deepEqual(mod.run({ root: dir }), []);
    assert.deepEqual(mod.run({ root: dir, strict: true }), []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('legacy goal without header fails without ROADMAP, passes with ROADMAP, fails in strict mode', () => {
  const dir = makeTmp();
  try {
    const g = path.join(dir, 'project', 'goals', 'goal-01-legacy');
    fs.mkdirSync(g, { recursive: true });
    fs.writeFileSync(path.join(g, 'GOAL.md'), '# Legacy Goal\n\nBody without header.\n');

    const f1 = mod.run({ root: dir });
    assert.equal(f1.length, 1);
    assert.match(f1[0], /goal-01-legacy/);

    const roadmap = path.join(dir, 'project', 'ops', 'ROADMAP.md');
    fs.mkdirSync(path.dirname(roadmap), { recursive: true });
    fs.writeFileSync(roadmap, '\u251c\u2500\u2500 goal-01 \u00b7 Legacy Goal \u00b7 open\n');

    assert.deepEqual(mod.run({ root: dir }), []);

    const f3 = mod.run({ root: dir, strict: true });
    assert.equal(f3.length, 1);
    assert.match(f3[0], /goal-01-legacy/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('runBoard returns 0 findings for valid fixture goals', () => {
  const dir = makeTmp();
  try {
    const g1 = path.join(dir, 'project', 'goals', 'goal-one');
    const g2 = path.join(dir, 'project', 'goals', 'goal-two');
    fs.mkdirSync(g1, { recursive: true });
    fs.mkdirSync(g2, { recursive: true });
    fs.writeFileSync(path.join(g1, 'GOAL.md'), '---\ndraft: false\n---\n\n# One\n');
    fs.writeFileSync(path.join(g2, 'GOAL.md'), '# Two\n\n**Status**: `open`\n');

    const r = mod.runBoard({ root: dir });
    assert.equal(r.ready, true, JSON.stringify(r.lines.filter((l) => l.status === 'red')));
    assert.equal(r.red, 0);
    assert.equal(r.scanned, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
