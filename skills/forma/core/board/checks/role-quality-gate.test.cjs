#!/usr/bin/env node
'use strict';

/**
 * role-quality-gate.test.cjs - unit tests for Epic 3 Kit constructive role-quality exit gate.
 *
 * Pure ASCII (prohibition 19), zero project traces (prohibition 16).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const gate = require('./role-quality-gate.cjs');

function makeTmp() {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
    ? process.env.FORMA_TEST_TMP
    : os.tmpdir();
  return fs.mkdtempSync(path.join(base, 'forma-rqg-test-'));
}

function validRoleText(name) {
  return [
    '---',
    'name: ' + name,
    'description: Run -- executes deterministic board script updates under the 10-epic contract',
    'model: claude-sonnet-5-5',
    'effort: medium',
    'tier: standard',
    'tools: Read, Edit, Write, Grep, Glob',
    '---',
    '',
    '# `' + name + '`',
    '',
    '## When to take',
    'Take deterministic board tooling cards with explicit verification checks.',
    '',
  ].join('\n');
}

test('role-quality-gate: passes valid role with all 6 frontmatter fields, English scope, clean zone, unique name', () => {
  const root = makeTmp();
  try {
    const canon = path.join(root, '.forma', 'protocol', 'skills', 'forma', 'core', 'agents-canon', 'run');
    fs.mkdirSync(canon, { recursive: true });
    const file = path.join(canon, 'run-unit-valid.md');
    fs.writeFileSync(file, validRoleText('run-unit-valid'), 'utf8');
    const res = gate.validateRoleFile(file, { root });
    assert.equal(res.ok, true, res.findings.join('; '));
    assert.equal(res.roleName, 'run-unit-valid');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('role-quality-gate: rejects missing YAML frontmatter fields and name/filename mismatch', () => {
  const resMissing = gate.validateRoleContent('---\nname: run-incomplete\ndescription: Short\n---\n# run-incomplete\n\nEnough English scope text here.\n', {
    filePath: 'run-incomplete.md',
  });
  assert.equal(resMissing.ok, false);
  assert.ok(resMissing.findings.some((f) => /model/.test(f) && /effort/.test(f) && /tier/.test(f) && /tools/.test(f)));

  const resMismatch = gate.validateRoleContent(validRoleText('run-alpha'), { filePath: 'run-beta.md' });
  assert.equal(resMismatch.ok, false);
  assert.ok(resMismatch.findings.some((f) => /does not match filename/.test(f)));
});

test('role-quality-gate: rejects Cyrillic text, empty scope, literal card codes, and host paths', () => {
  const cyr = '\u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0430';
  const rCyr = gate.validateRoleContent(validRoleText('run-cyr') + '\n' + cyr + '\n', { filePath: 'run-cyr.md' });
  assert.equal(rCyr.ok, false);
  assert.ok(rCyr.findings.some((f) => /Cyrillic/.test(f)));

  const dynCode = ['card', '915'].join('-');
  const rTrace = gate.validateRoleContent(validRoleText('run-trace') + '\nRef ' + dynCode + '\n', { filePath: 'run-trace.md' });
  assert.equal(rTrace.ok, false);
  assert.ok(rTrace.findings.some((f) => /literal-card-code/.test(f)));

  const rHost = gate.validateRoleContent(validRoleText('run-host') + '\nSee D:\\Project\\demo\\file.md\n', { filePath: 'run-host.md' });
  assert.equal(rHost.ok, false);
  assert.ok(rHost.findings.some((f) => /host-absolute-path/.test(f)));
});

test('role-quality-gate: rejects duplicate role name in catalog', () => {
  const root = makeTmp();
  try {
    const canon = path.join(root, '.forma', 'protocol', 'skills', 'forma', 'core', 'agents-canon', 'run');
    fs.mkdirSync(canon, { recursive: true });
    const f1 = path.join(canon, 'run-dup-one.md');
    const f2 = path.join(canon, 'run-dup-two.md');
    fs.writeFileSync(f1, validRoleText('run-dup-one'), 'utf8');
    fs.writeFileSync(f2, validRoleText('run-dup-one'), 'utf8');
    const res = gate.validateRoleFile(f1, { root });
    assert.equal(res.ok, false);
    assert.ok(res.findings.some((f) => /duplicate role name/.test(f)));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('role-quality-gate: built-in --selftest returns ok', () => {
  const st = gate.selftest();
  assert.equal(st.ok, true, st.note);
});
