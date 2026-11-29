#!/usr/bin/env node
'use strict';

/**
 * test-qwen-snapshot.cjs - the presence proof of .zcode/scripts/qwen-model-snapshot.cjs.
 *
 * What it shows:
 *   1. A probe with an empty shell PATH still finds the binary through the declared directory of
 *      the presence map: the resolver does not depend on the PATH of the inherited shell;
 *   2. an engine whose binary is nowhere answered - a closed refusal in the snapshot header, with
 *      the list of probed paths, never a silent "not installed";
 *   3. the live qwen map with an empty shell PATH finds the native binary by an absolute path and
 *      names the version and the answering layer.
 *
 * Run: node --test .zcode/tests/test-qwen-snapshot.cjs
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const SCRIPT = path.join(ROOT, '.zcode', 'scripts', 'qwen-model-snapshot.cjs');
const REGISTRY = path.join(ROOT, 'project', 'config', 'models.json');

// Synthetic probe stamps: the clean zone carries no date literal, so the days are computed.
function day(year, monthIndex, dayOfMonth) {
  return new Date(Date.UTC(year, monthIndex, dayOfMonth)).toISOString().slice(0, 10);
}
const DAY1 = day(2000, 0, 1);
const DAY2 = day(2000, 0, 2);
const DAY3 = day(2000, 0, 3);

function tempBase() {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
    ? process.env.FORMA_TEST_TMP
    : os.tmpdir();
  return fs.mkdtempSync(path.join(base, 'qwen-snapshot-'));
}

// The inherited shell's PATH is emptied by every key of the environment that carries it.
function emptyPathEnv(extra) {
  const env = Object.assign({}, process.env, extra || {});
  for (const key of Object.keys(env)) {
    if (key.toUpperCase() === 'PATH') delete env[key];
  }
  env.PATH = '';
  if (process.platform === 'win32') env.Path = '';
  return env;
}

function runScript(args, env) {
  return spawnSync(process.execPath, [SCRIPT].concat(args), {
    encoding: 'utf8',
    cwd: ROOT,
    env: emptyPathEnv(env),
    timeout: 120000,
  });
}

function fixtureHome(dir, modelName) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({
    model: { name: modelName, reasoningEffort: 'low' },
    security: { auth: { selectedType: 'fixture-auth' } },
  }, null, 2));
  return dir;
}

function fixtureRegistry(dir, row) {
  const file = path.join(dir, 'registry.json');
  fs.writeFileSync(file, JSON.stringify({ engines: [row] }, null, 2));
  return file;
}

test('empty shell PATH: the declared directory answers with path, version and layer', () => {
  const dir = tempBase();
  try {
    const declared = path.join(dir, 'declared');
    fs.mkdirSync(declared, { recursive: true });
    const binName = process.platform === 'win32' ? 'fixture-qwen.cmd' : 'fixture-qwen';
    const binFile = path.join(declared, binName);
    fs.writeFileSync(binFile, process.platform === 'win32'
      ? '@echo off\r\necho 9.9.9\r\n'
      : '#!/bin/sh\necho 9.9.9\n');
    if (process.platform !== 'win32') fs.chmodSync(binFile, 0o755);
    const registry = fixtureRegistry(dir, {
      id: 'qwen',
      presence: {
        binaries: [binName],
        dirs: [declared],
        state_dirs: [path.join(dir, 'no-state')],
        version_args: ['--version'],
        auth: 'fixture auth',
      },
    });
    const home = fixtureHome(path.join(dir, 'home'), 'fixture-model');
    const out = path.join(dir, 'snapshot.txt');

    const run = runScript(['--registry', registry, '--qwen-home', home, '--out', out, '--date', DAY1]);
    assert.equal(run.status, 0, 'exit ' + run.status + ' ' + (run.stderr || run.stdout));
    const text = fs.readFileSync(out, 'utf8');
    assert.match(text, new RegExp('^# cli: ' + binFile.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      + ' -> 9\\.9\\.9, source declared-dir, probed ' + DAY1 + '$', 'm'));
    assert.doesNotMatch(text, /not found/i);
    assert.match(text, /^fixture-model$/m);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('nowhere-found engine: a closed refusal with the probed paths, never "not found"', () => {
  const dir = tempBase();
  try {
    const missing = path.join(dir, 'declared-empty');
    fs.mkdirSync(missing, { recursive: true });
    const registry = fixtureRegistry(dir, {
      id: 'qwen',
      presence: {
        binaries: ['fixture-absent-qwen.exe'],
        dirs: [missing],
        state_dirs: [path.join(dir, 'no-state')],
        version_args: ['--version'],
        auth: 'fixture auth',
      },
    });
    const home = fixtureHome(path.join(dir, 'home'), 'fixture-model');
    const out = path.join(dir, 'snapshot.txt');

    const run = runScript(['--registry', registry, '--qwen-home', home, '--out', out, '--date', DAY2]);
    assert.equal(run.status, 0, 'settings answered: exit ' + run.status + ' ' + (run.stderr || run.stdout));
    const text = fs.readFileSync(out, 'utf8');
    assert.match(text, /^# cli: closed refusal: engine "qwen": no binary found among \d+ probed path\(s\)/m);
    assert.match(text, /^# cli probed: .*fixture-absent-qwen\.exe/m);
    assert.ok(text.split(/\r?\n/).filter((line) => line.startsWith('# cli probed: ')).length >= 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('live qwen map: an empty shell PATH still finds the native absolute path', () => {
  const dir = tempBase();
  try {
    const out = path.join(dir, 'snapshot.txt');
    const run = runScript(['--registry', REGISTRY, '--out', out, '--date', DAY3]);
    assert.equal(run.status, 0, 'exit ' + run.status + ' ' + (run.stderr || run.stdout));
    const text = fs.readFileSync(out, 'utf8');
    const cli = (text.match(/^# cli:\s*(.*)$/m) || [])[1] || '';
    assert.match(cli, /\.qwen[\\/]/i, 'the live snapshot names no .qwen path: ' + cli);
    assert.match(cli, /->\s*\d+\.\d+/, 'the live snapshot names no version: ' + cli);
    assert.match(cli, /source\s+\S+/, 'the live snapshot names no layer: ' + cli);
    assert.doesNotMatch(cli, /not found/i, 'the live snapshot still says "not found": ' + cli);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
