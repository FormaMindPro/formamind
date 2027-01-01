'use strict';

/**
 * session-start-digest.test.cjs - Unit tests for session-start-digest.cjs,
 * resolveCardMarker in dispatch-node.cjs, and single-canon Scale Ladder deduplication.
 *
 * Strict 7-bit ASCII (prohibition 19). Zero project traces (prohibition 16).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const DIGEST_SCRIPT = path.join(ROOT, '.forma', 'scripts', 'session-start-digest.cjs');
const digestMod = require(DIGEST_SCRIPT);
const dispatchMod = require(path.join(ROOT, '.forma', 'scripts', 'dispatch-node.cjs'));

function makeTempWorkspace(prefix) {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
    ? process.env.FORMA_TEST_TMP
    : os.tmpdir();
  return fs.mkdtempSync(path.join(base, prefix));
}

function seedWorkspace(dir) {
  fs.mkdirSync(path.join(dir, 'project', 'config'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'project', 'brief'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'project', 'goals', 'goal-results'), { recursive: true });
  fs.mkdirSync(path.join(dir, '.devtool', 'features', 'done'), { recursive: true });
  fs.mkdirSync(path.join(dir, '.forma', 'board'), { recursive: true });

  fs.writeFileSync(path.join(dir, 'project', 'config', 'PROJECT.md'), [
    '# Project',
    '',
    'Project language <!-- k:language -->: en',
    '',
    '## Thresholds',
    '',
    '| Threshold | Value |',
    '| --- | --- |',
    '| Attempts <!-- k:attempts --> | 3 |',
    '| Volume <!-- k:volume --> | 12 |',
    '',
  ].join('\n'), 'utf8');

  fs.writeFileSync(path.join(dir, 'project', 'config', 'RULES.md'), [
    '# Rules',
    '',
    '## \u0417\u0430\u043f\u0440\u0435\u0449\u0435\u043d\u043e',
    '',
    '- **No `git commit` or `git push` without human:** keep git clean.',
    '- **No secrets outside `.env`:** never print tokens.',
    '',
  ].join('\n'), 'utf8');

  fs.writeFileSync(path.join(dir, '.forma', 'board', 'boards.json'), '{"epics":[]}\n', 'utf8');
  fs.writeFileSync(path.join(dir, 'project', 'brief', 'intro.md'), '# Brief\n', 'utf8');
  fs.writeFileSync(path.join(dir, 'project', 'goals', 'goal-results', 'GOAL.md'), '# Results\n', 'utf8');
}

test('session-start-digest --self-test exits 0', () => {
  const res = spawnSync(process.execPath, [DIGEST_SCRIPT, '--self-test'], {
    encoding: 'utf8',
    windowsHide: true,
  });
  assert.equal(res.status, 0, res.stderr || res.stdout);
  assert.match(res.stdout, /self-test passed/);
});

test('session-start-digest cache miss -> cache hit -> invalidation on RULES.md change + --json CLI', async () => {
  const dir = makeTempWorkspace('ssd-cache-');
  try {
    seedWorkspace(dir);

    const d1 = await digestMod.buildDigest({ root: dir, noProbe: true });
    assert.equal(d1.cacheHit, false);
    assert.equal(d1.forbidden.length, 2);
    assert.match(d1.forbidden[0], /No `git commit` or `git push` without human/);

    const d2 = await digestMod.buildDigest({ root: dir, noProbe: true });
    assert.equal(d2.cacheHit, true);

    fs.appendFileSync(path.join(dir, 'project', 'config', 'RULES.md'), '- **No gate bypass:** keep checks honest.\n', 'utf8');
    const cliRes = spawnSync(process.execPath, [DIGEST_SCRIPT, '--root', dir, '--no-probe', '--json'], {
      encoding: 'utf8',
      windowsHide: true,
    });
    assert.equal(cliRes.status, 0, cliRes.stderr);
    const parsed = JSON.parse(cliRes.stdout);
    assert.equal(parsed.cacheHit, false);
    assert.equal(parsed.forbidden.length, 3);
    assert.match(parsed.forbidden[2], /No gate bypass/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('probeDashboard reports reachable: true for live ephemeral HTTP server and false for closed port', async () => {
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ok');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const livePort = server.address().port;

  try {
    const up = await digestMod.probeDashboard(livePort, { timeoutMs: 250 });
    assert.equal(up.probed, true);
    assert.equal(up.reachable, true);
    assert.equal(up.url, 'http://localhost:' + livePort + '/');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  const down = await digestMod.probeDashboard(livePort, { timeoutMs: 250 });
  assert.equal(down.probed, true);
  assert.equal(down.reachable, false);
});

test('resolveCardMarker resolves frontmatter and deterministic node/card defaults', () => {
  assert.equal(dispatchMod.resolveCardMarker('Run', '---\nmarker: "preserving"\n---\n# Card\n'), 'preserving');
  assert.equal(dispatchMod.resolveCardMarker('Run', '---\nposition_marker: "counting cost"\n---\n# Card\n'), 'counting cost');
  assert.equal(dispatchMod.resolveCardMarker('Kit', '---\nid: c1\n---\n# Card\n'), 'assembling');
  assert.equal(dispatchMod.resolveCardMarker('Run', '---\ndueDate: "next-sprint"\n---\n# Card\n'), 'counting cost');
  assert.equal(dispatchMod.resolveCardMarker('Run', '---\npriority: "urgent"\n---\n# Card\n'), 'counting cost');
  assert.equal(dispatchMod.resolveCardMarker('Core', '---\ndueDate: null\n---\n# Card\n'), 'preserving');
  assert.equal(dispatchMod.resolveCardMarker('Run', '---\ndueDate: null\n---\n# Card\n'), 'holding course');
});

test('single-canon check: intent.md references AGENTS.md Decision compass without duplicating 4 Level bullets', () => {
  const intentPath = path.join(ROOT, '.forma', 'protocol', 'skills', 'forma', 'core', 'agents-canon', 'intent.md');
  const intentText = fs.readFileSync(intentPath, 'utf8');
  assert.match(intentText, /AGENTS\.md/);
  assert.match(intentText, /Decision compass/i);
  assert.match(intentText, /session-start-digest\.cjs/);
  const dupMatches = intentText.match(/^- \*\*Level [0-3]\b/gm) || [];
  assert.equal(dupMatches.length, 0, 'intent.md must not duplicate the 4 Level 0-3 definition bullets');
});

test('session-start-digest excludes icebox cards, strips duplicate card-NNN prefix, and adds holder hints', async () => {
  const dir = makeTempWorkspace('ssd-wave59-');
  try {
    seedWorkspace(dir);
    fs.writeFileSync(path.join(dir, '.devtool', 'features', 'card-001-icebox.md'), [
      '---',
      'id: card-001',
      'status: "backlog"',
      'assignee: null',
      'epic: "6. Discussion"',
      'labels: ["icebox"]',
      '---',
      '',
      '# Icebox idea',
      '',
    ].join('\n'), 'utf8');

    fs.writeFileSync(path.join(dir, '.devtool', 'features', 'card-002-rev.md'), [
      '---',
      'id: card-002',
      'status: "review"',
      'assignee: "Intent"',
      'epic: "7. Production channels"',
      '---',
      '',
      '# card-002 \u00b7 Ready for review',
      '',
    ].join('\n'), 'utf8');

    for (let i = 1; i <= 12; i++) {
      fs.writeFileSync(path.join(dir, '.devtool', 'features', 'done', 'card-10' + i + '.md'), [
        '---',
        'id: card-10' + i,
        'status: "done"',
        'assignee: "Core"',
        'epic: "7. Production channels"',
        '---',
        '',
        '# Done item ' + i,
        '',
      ].join('\n'), 'utf8');
    }

    const d = await digestMod.buildDigest({ root: dir, noProbe: true, noCache: true });
    assert.equal(d.board.unslicedBacklog.length, 0);
    assert.equal(d.board.iceboxCount, 1);
    assert.equal(d.board.review[0].title, 'Ready for review');

    const txt = digestMod.formatText(d);
    assert.match(txt, /card-002 "Ready for review"/);
    assert.match(txt, /check-ready\.cjs <id>/);
    assert.match(txt, /core-close-cycle\.cjs --precheck --epic channels/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
