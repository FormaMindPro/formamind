'use strict';

// node --test .claude/scripts/engine-presence.test.cjs
// The contract of engine-presence.cjs on temp fixtures: the built-in self-test, the second layer,
// the named refusal and the mirror's ignored last-probe column. No real engine path is touched.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const presence = require('./engine-presence.cjs');

function tempBase() {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
    ? process.env.FORMA_TEST_TMP
    : os.tmpdir();
  return fs.mkdtempSync(path.join(base, 'engine-presence-test-'));
}

function fixtureDir() {
  const dir = tempBase();
  const bin = process.platform === 'win32' ? 'fixture-test-engine.cmd' : 'fixture-test-engine';
  const body = process.platform === 'win32' ? '@echo off\r\necho 7.7.7\r\n' : '#!/bin/sh\necho 7.7.7\n';
  fs.writeFileSync(path.join(dir, bin), body);
  if (process.platform !== 'win32') fs.chmodSync(path.join(dir, bin), 0o755);
  const registry = {
    engines: [{
      id: 'fixture-test',
      presence: {
        binaries: [bin],
        dirs: [dir],
        state_dirs: [path.join(dir, 'state-absent')],
        version_args: ['--version'],
        auth: 'fixture auth',
      },
    }],
  };
  return { dir, bin, registry };
}

test('the built-in self-test is green', () => {
  const result = presence.selftest({ quiet: true });
  assert.strictEqual(result.ok, true, result.failures.join('; '));
  assert.ok(result.passed >= 20, 'checks ran: ' + result.passed);
});

test('the declared directory answers with the absolute path, the version and the layer', () => {
  const { dir, bin, registry } = fixtureDir();
  try {
    const result = presence.probeEngine('fixture-test', registry, {
      env: process.env,
      persistent: { ok: false, dirs: [], scopes: [], reason: 'test: layer skipped' },
    });
    assert.strictEqual(result.found, true, result.refusal);
    assert.strictEqual(result.version, '7.7.7');
    assert.strictEqual(result.layer, 'declared-dir');
    assert.strictEqual(result.path, path.join(dir, bin));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('an engine without a row is a named refusal, never a guess', () => {
  const { dir, registry } = fixtureDir();
  try {
    const result = presence.probeEngine('fixture-ghost', registry, { env: process.env });
    assert.strictEqual(result.found, false);
    assert.match(String(result.refusal), /fixture-ghost/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the mirror compares the map and leaves the last-probe column out', () => {
  const { dir, registry } = fixtureDir();
  try {
    const built = presence.buildMirrorText(registry, {
      date: 'fixture-date',
      env: process.env,
      persistent: { ok: false, dirs: [], scopes: [], reason: 'test: layer skipped' },
    });
    assert.deepStrictEqual(presence.checkMirrorText(registry, built.text), []);
    const probeCell = built.text.replace(/(\| 7\.7\.7 \(declared-dir\)[^|]*)/, '| other probe');
    assert.deepStrictEqual(presence.checkMirrorText(registry, probeCell), []);
    const mapCell = built.text.replace('| fixture auth |', '| other auth |');
    assert.strictEqual(presence.checkMirrorText(registry, mapCell).length, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
