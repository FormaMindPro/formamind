'use strict';

const assert = require('assert');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const SCRIPT = path.join(__dirname, 'theme-pack.cjs');
const SCHEMA_SRC = path.join(__dirname, '..', 'dashboard', 'web', 'themes', 'pack.schema.json');

function runCli(args) {
  try {
    const stdout = execFileSync(process.execPath, [SCRIPT, ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe']
    });
    return { status: 0, stdout, stderr: '' };
  } catch (err) {
    return {
      status: typeof err.status === 'number' ? err.status : 1,
      stdout: err.stdout ? String(err.stdout) : '',
      stderr: err.stderr ? String(err.stderr) : ''
    };
  }
}

function makeTempWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-theme-pack-test-'));
  const schemaDir = path.join(dir, '.forma', 'dashboard', 'web', 'themes');
  fs.mkdirSync(schemaDir, { recursive: true });
  fs.copyFileSync(SCHEMA_SRC, path.join(schemaDir, 'pack.schema.json'));
  return dir;
}

function testListSlots() {
  const tmp = makeTempWorkspace();
  try {
    const res = runCli(['--root', tmp, '--list-slots']);
    assert.strictEqual(res.status, 0, 'list-slots should exit 0');
    assert.ok(res.stdout.includes('cityMap.light'), 'should include cityMap.light');
    assert.ok(res.stdout.includes('wuxingMap.light'), 'should include wuxingMap.light');
    assert.ok(res.stdout.includes('icons.spec'), 'should include icons.spec');
    assert.ok(res.stdout.includes('citizensSheet'), 'should include citizensSheet');
    assert.ok(res.stdout.includes('16:9'), 'should include 16:9');
    assert.ok(res.stdout.includes('4:3'), 'should include 4:3');
    assert.ok(res.stdout.includes('1:1'), 'should include 1:1');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function testCreateAndValidatePass() {
  const tmp = makeTempWorkspace();
  try {
    const createRes = runCli([
      '--root', tmp,
      '--create', 'sample-city',
      '--name-en', 'Sample City',
      '--name-ru', 'Sample City RU',
      '--style', 'Clean geometric isometric daylight illustration'
    ]);
    assert.strictEqual(createRes.status, 0, 'create should exit 0: ' + createRes.stderr);

    const packDir = path.join(tmp, 'project', 'dashboard', 'themes', 'sample-city');
    assert.ok(fs.existsSync(path.join(packDir, 'pack.json')));
    assert.ok(fs.existsSync(path.join(packDir, 'theme.css')));
    assert.ok(fs.existsSync(path.join(packDir, 'prompts.json')));

    const prompts = JSON.parse(fs.readFileSync(path.join(packDir, 'prompts.json'), 'utf8'));
    assert.strictEqual(prompts.id, 'sample-city');
    assert.ok(prompts.slots['cityMap.light'], 'prompts.json should contain cityMap.light slot');

    // Create stub files for all declared assets
    const stubFiles = [
      'assets/city-map.jpg',
      'assets/city-map-dark.jpg',
      'assets/wuxing-map.jpg',
      'assets/wuxing-map-dark.jpg',
      'assets/icons/spec.svg',
      'assets/icons/kit.svg',
      'assets/icons/core.svg',
      'assets/icons/intent.svg',
      'assets/icons/run.svg',
      'assets/citizens-sheet.webp'
    ];
    for (const rel of stubFiles) {
      const full = path.join(packDir, rel);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, 'stub', 'utf8');
    }

    const valRes = runCli(['--root', tmp, '--validate', 'sample-city']);
    assert.strictEqual(valRes.status, 0, 'validate should PASS: ' + valRes.stdout + valRes.stderr);
    assert.ok(valRes.stdout.includes('PASS'));

    const listRes = runCli(['--root', tmp, '--list', '--json']);
    assert.strictEqual(listRes.status, 0);
    const list = JSON.parse(listRes.stdout);
    assert.strictEqual(list.length, 1);
    assert.strictEqual(list[0].id, 'sample-city');
    assert.strictEqual(list[0].source, 'project');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function testValidateFailures() {
  const tmp = makeTempWorkspace();
  try {
    // 1. Invalid JSON
    const badJsonDir = path.join(tmp, 'project', 'dashboard', 'themes', 'bad-json');
    fs.mkdirSync(badJsonDir, { recursive: true });
    fs.writeFileSync(path.join(badJsonDir, 'pack.json'), '{ invalid json', 'utf8');
    const r1 = runCli(['--root', tmp, '--validate', 'bad-json']);
    assert.strictEqual(r1.status, 1);
    assert.ok(r1.stdout.includes('Invalid JSON'));

    // 2. Missing required field
    const missingDir = path.join(tmp, 'project', 'dashboard', 'themes', 'missing-field');
    fs.mkdirSync(missingDir, { recursive: true });
    fs.writeFileSync(path.join(missingDir, 'pack.json'), JSON.stringify({ id: 'missing-field' }), 'utf8');
    const r2 = runCli(['--root', tmp, '--validate', 'missing-field']);
    assert.strictEqual(r2.status, 1);
    assert.ok(r2.stdout.includes('Missing required field: name'));
    assert.ok(r2.stdout.includes('Missing required field: assets'));

    // 3. Path traversal
    const travDir = path.join(tmp, 'project', 'dashboard', 'themes', 'bad-path');
    fs.mkdirSync(travDir, { recursive: true });
    fs.writeFileSync(path.join(travDir, 'pack.json'), JSON.stringify({
      id: 'bad-path',
      name: { en: 'Bad Path' },
      assets: { cityMap: { light: '../secret.jpg' } }
    }), 'utf8');
    const r3 = runCli(['--root', tmp, '--validate', 'bad-path']);
    assert.strictEqual(r3.status, 1);
    assert.ok(r3.stdout.includes('Unsafe path traversal'));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

testListSlots();
testCreateAndValidatePass();
testValidateFailures();
console.log('PASS: theme-pack.test.cjs (all tests passed)');
