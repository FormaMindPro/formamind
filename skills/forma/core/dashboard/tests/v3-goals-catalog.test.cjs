'use strict';

/**
 * Unit & HTTP integration tests for:
 *  - GET /api/doc?path=project/brief/... allowlist & security guards (Prohibition 15)
 *  - goals.interviewCatalog schema (5 system categories + custom, scope, outline, readMin, cover)
 *  - goals.targetTasks[].waves (W1..WN) and sourceBrief resolution
 *
 * Strictly ASCII (Prohibition 19), zero project traces (Prohibition 16), dynamic IDs/dates only.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const net = require('net');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const v3State = require('../data/v3-state.cjs');
const v3Content = require('../data/v3-content.cjs');

const DASH_DIR = path.resolve(__dirname, '..');
const SKIP_COPY = (name) => name === '.cache' || name.endsWith('.log');

function pickTmpBase() {
  const envTmp = process.env.FORMA_TEST_TMP;
  if (envTmp && fs.existsSync(envTmp)) return fs.realpathSync(envTmp);
  return fs.realpathSync(os.tmpdir());
}

function makeWorkspace(prefix) {
  const ws = fs.mkdtempSync(path.join(pickTmpBase(), prefix || 'forma-goals-cat-'));
  fs.mkdirSync(path.join(ws, '.devtool', 'features'), { recursive: true });
  fs.mkdirSync(path.join(ws, 'project', 'brief'), { recursive: true });
  return ws;
}

function writeText(ws, rel, content) {
  const abs = path.join(ws, ...rel.split('/'));
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
}

function writeBinary(ws, rel, buf) {
  const abs = path.join(ws, ...rel.split('/'));
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, buf);
}

function copyTree(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (SKIP_COPY(entry.name)) continue;
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyTree(s, d);
    else fs.copyFileSync(s, d);
  }
}

function dynCardId(offset) {
  return 'card-' + (900 + offset);
}

function dynDate() {
  return new Date().toISOString().slice(0, 10);
}

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

function rawHttpGet(port, reqPath) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1',
      port,
      method: 'GET',
      path: reqPath,
      headers: { Host: 'localhost:' + port },
    }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: Buffer.concat(chunks).toString('utf8'),
        });
      });
    });
    req.on('error', reject);
    req.end();
  });
}

function waitExit(child, ms) {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null) return resolve();
    const t = setTimeout(resolve, ms);
    child.on('exit', () => { clearTimeout(t); resolve(); });
  });
}

function waitForServer(port, child, getErr, ms) {
  const deadline = Date.now() + ms;
  return new Promise((resolve, reject) => {
    const tick = async () => {
      if (child.exitCode !== null) {
        return reject(new Error('sandbox serve.js exited (' + child.exitCode + '): ' + getErr()));
      }
      try {
        const r = await rawHttpGet(port, '/api/status');
        if (r.status === 200) return resolve(r);
      } catch { /* wait for bind */ }
      if (Date.now() >= deadline) {
        return reject(new Error('sandbox serve.js timeout: ' + getErr()));
      }
      setTimeout(tick, 120);
    };
    tick();
  });
}

// ---- 1. HTTP /api/doc allowlist for project/brief -----------------------------------------------

test('GET /api/doc allows project/brief/*.md (200 text/markdown) and blocks traversal, .env, non-md (403)', async () => {
  const tmpRoot = fs.mkdtempSync(path.join(pickTmpBase(), 'forma-brief-doc-'));
  const proj = path.join(tmpRoot, 'sandbox-ws');
  const canary = 'SECRET_CANARY_VALUE_NEVER_EXPOSE_42';
  let child = null;
  let stderr = '';

  try {
    copyTree(DASH_DIR, path.join(proj, '.forma', 'dashboard'));
    const i18nSrc = path.resolve(DASH_DIR, '..', 'i18n');
    if (fs.existsSync(i18nSrc)) copyTree(i18nSrc, path.join(proj, '.forma', 'i18n'));

    fs.mkdirSync(path.join(proj, '.devtool', 'features'), { recursive: true });
    fs.mkdirSync(path.join(proj, '.forma', 'manual'), { recursive: true });
    fs.mkdirSync(path.join(proj, '.forma', 'living'), { recursive: true });
    writeText(proj, 'PROJECT.md', '# Sandbox Workspace\n\nk:attempts: 3\nk:volume: 5\n');
    writeText(proj, '.env', 'API_SECRET=' + canary + '\n');
    writeText(proj, 'outside.md', '# Outside Brief\nShould not be served.\n');
    writeText(proj, 'project/brief/idea.md', '# Sandbox Idea\n\nCore idea markdown body.\n');
    writeText(proj, 'project/brief/research/notes.md', '# Research Notes\n\nNested brief markdown.\n');
    writeText(proj, 'project/brief/answers.jsonl', '{"q":"1","a":"secret"}\n');
    writeText(proj, 'project/brief/catalog.json', '{"categories":[]}\n');

    const port = await freePort();
    const cacheDir = path.join(proj, '.forma', 'dashboard', '.cache');
    fs.mkdirSync(cacheDir, { recursive: true });
    fs.writeFileSync(path.join(cacheDir, 'server.json'), JSON.stringify({
      url: 'http://localhost:' + port + '/',
      port,
      pid: process.pid,
      started: new Date().toISOString(),
    }));

    child = spawn(process.execPath, [path.join(proj, '.forma', 'dashboard', 'serve.js')], {
      cwd: proj,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    child.stderr.on('data', (c) => { stderr += c.toString('utf8'); });
    child.stdout.on('data', () => {});

    await waitForServer(port, child, () => stderr, 10000);

    const okRoot = await rawHttpGet(port, '/api/doc?path=project/brief/idea.md');
    assert.equal(okRoot.status, 200);
    assert.match(String(okRoot.headers['content-type'] || ''), /text\/markdown/i);
    assert.match(okRoot.body, /Core idea markdown body/);

    const okNested = await rawHttpGet(port, '/api/doc?path=project/brief/research/notes.md');
    assert.equal(okNested.status, 200);
    assert.match(String(okNested.headers['content-type'] || ''), /text\/markdown/i);
    assert.match(okNested.body, /Nested brief markdown/);

    const forbiddenCases = [
      '/api/doc?path=project/brief/../../.env',
      '/api/doc?path=../../.env',
      '/api/doc?path=.env',
      '/api/doc?path=project/brief/../outside.md',
      '/api/doc?path=project/brief/answers.jsonl',
      '/api/doc?path=project/brief/catalog.json',
      '/api/doc?path=/etc/passwd',
    ];
    for (const p of forbiddenCases) {
      const res = await rawHttpGet(port, p);
      assert.equal(res.status, 403, p + ' must return 403, got ' + res.status);
      assert.ok(!res.body.includes(canary), p + ' must never leak .env');
    }

    const missing = await rawHttpGet(port, '/api/doc?path=project/brief/missing.md');
    assert.equal(missing.status, 404);
  } finally {
    if (child && child.exitCode === null) {
      child.kill();
      await waitExit(child, 2000);
    }
    try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch { /* best effort */ }
  }
});

// ---- 2. interviewCatalog schema -----------------------------------------------------------------

test('scanBriefCatalog returns 5 system categories when project/brief is empty or missing', () => {
  const ws = makeWorkspace('forma-cat-empty-');
  try {
    const emptyCat = v3Content.scanBriefCatalog(ws);
    assert.equal(emptyCat.categories.length, 5);
    assert.deepEqual(
      emptyCat.categories.map((c) => c.id),
      ['brief', 'core-interview', 'vision', 'product', 'other']
    );
    assert.ok(emptyCat.categories.every((c) => c.system === true && c.count === 0 && c.filled === false));
    assert.deepEqual(emptyCat.items, []);
    assert.deepEqual(emptyCat.coverage, { filled: 0, total: 5 });
    assert.equal(emptyCat.hasCustom, false);

    fs.rmSync(path.join(ws, 'project', 'brief'), { recursive: true, force: true });
    const missingCat = v3Content.scanBriefCatalog(ws);
    assert.equal(missingCat.categories.length, 5);
    assert.deepEqual(missingCat.coverage, { filled: 0, total: 5 });
    assert.equal(missingCat.hasCustom, false);
  } finally {
    try { fs.rmSync(ws, { recursive: true, force: true }); } catch { /* best effort */ }
  }
});

test('scanBriefCatalog parses system files, scope, outline (h2/h3), readMin, covers, and catalog.json custom rubrics', () => {
  const ws = makeWorkspace('forma-cat-full-');
  try {
    const today = dynDate();
    const longParagraph = 'Word '.repeat(65).trim();
    writeBinary(ws, 'project/brief/covers/ok.webp', Buffer.from('RIFF1234WEBP'));
    writeBinary(ws, 'project/brief/covers/too-big.png', Buffer.alloc(80001, 1));
    writeText(ws, 'project/brief/covers/bad.svg', '<svg></svg>');
    writeBinary(ws, 'outside.png', Buffer.from('PNG'));

    writeText(ws, 'project/brief/idea.md', [
      '---',
      'cover: covers/ok.webp',
      '---',
      '# Workspace Idea',
      '',
      longParagraph,
      '',
      '## \u041e\u0431\u043b\u0438\u043a \u043f\u0440\u043e\u0435\u043a\u0442\u0430',
      'Body A',
      '```md',
      '## Ignored inside fence',
      '```',
      '### \u041f\u043e\u0434\u0440\u0430\u0437\u0434\u0435\u043b',
      '## \u041e\u0431\u043b\u0438\u043a \u043f\u0440\u043e\u0435\u043a\u0442\u0430',
    ].join('\n'));

    writeText(ws, 'project/brief/interview.md', [
      '---',
      'title: "Core Interview Round 1"',
      'date: ' + today,
      'status: anchor',
      'summary: "Custom short summary"',
      'tags: ["grilling", "round-1"]',
      'outputs:',
      '  - project/docs/01-intro.md',
      '---',
      '# Ignored H1',
      '',
      '## Position 1',
      'Details here.',
    ].join('\n'));

    writeText(ws, 'project/brief/picture.md', '---\ncover: covers/too-big.png\n---\n# Vision\nPicture body.\n');
    writeText(ws, 'project/brief/landing-prompt.md', '---\ncover: covers/bad.svg\n---\n# Product Brief\nLanding body.\n');
    writeText(ws, 'project/brief/reference.md', '---\ncover: ../outside.png\n---\n# Style Refs\nRef body.\n');
    writeText(ws, 'project/brief/research/competitors.md', '# Competitors\nDraft notes.\n');
    writeText(ws, 'project/brief/research/verified.md', '---\nstatus: anchor\nscope: goal\n---\n# Verified\nConfirmed.\n');

    // Broken catalog.json must not throw
    writeText(ws, 'project/brief/catalog.json', '{ invalid json');
    const brokenCat = v3Content.scanBriefCatalog(ws);
    assert.equal(brokenCat.hasCustom, true);
    assert.deepEqual(brokenCat.coverage, { filled: 5, total: 5 });

    // Valid catalog.json enriches custom category and item metadata
    writeText(ws, 'project/brief/catalog.json', JSON.stringify({
      categories: [
        { id: 'research', title: { ru: '\u0418\u0441\u0441\u043b\u0435\u0434\u043e\u0432\u0430\u043d\u0438\u044f', en: 'Research' }, order: 6 },
      ],
      items: {
        'idea.md': {
          outputs: ['project/goals/goal-alpha/GOAL.md'],
          tags: ['anchor'],
        },
      },
    }));

    const cat = v3Content.scanBriefCatalog(ws);
    assert.deepEqual(cat.coverage, { filled: 5, total: 5 });
    assert.equal(cat.hasCustom, true);
    assert.equal(cat.categories.length, 6);
    assert.equal(cat.items.length, 7);

    const researchCat = cat.categories.find((c) => c.id === 'research');
    assert.ok(researchCat);
    assert.equal(researchCat.system, false);
    assert.equal(researchCat.count, 2);
    assert.deepEqual(researchCat.title, { ru: '\u0418\u0441\u0441\u043b\u0435\u0434\u043e\u0432\u0430\u043d\u0438\u044f', en: 'Research' });

    const idea = cat.items.find((i) => i.rel === 'idea.md');
    assert.ok(idea);
    assert.equal(idea.path, 'project/brief/idea.md');
    assert.equal(idea.category, 'brief');
    assert.equal(idea.scope, 'goal');
    assert.equal(idea.isAnchor, true);
    assert.equal(idea.status, 'anchor');
    assert.ok(idea.summary.length > 0 && idea.summary.length <= 180);
    assert.equal(idea.readMin, 1);
    assert.equal(idea.hasCover, true);
    assert.equal(idea.coverRel, 'covers/ok.webp');
    assert.deepEqual(idea.outputs, ['project/goals/goal-alpha/GOAL.md']);
    assert.equal('content' in idea, false);
    assert.equal('dataUrl' in idea, false);
    assert.deepEqual(idea.outline, [
      { level: 2, text: '\u041e\u0431\u043b\u0438\u043a \u043f\u0440\u043e\u0435\u043a\u0442\u0430', slug: '\u043e\u0431\u043b\u0438\u043a-\u043f\u0440\u043e\u0435\u043a\u0442\u0430' },
      { level: 3, text: '\u041f\u043e\u0434\u0440\u0430\u0437\u0434\u0435\u043b', slug: '\u043f\u043e\u0434\u0440\u0430\u0437\u0434\u0435\u043b' },
      { level: 2, text: '\u041e\u0431\u043b\u0438\u043a \u043f\u0440\u043e\u0435\u043a\u0442\u0430', slug: '\u043e\u0431\u043b\u0438\u043a-\u043f\u0440\u043e\u0435\u043a\u0442\u0430-2' },
    ]);

    const iv = cat.items.find((i) => i.rel === 'interview.md');
    assert.equal(iv.category, 'core-interview');
    assert.equal(iv.scope, 'goal');
    assert.equal(iv.date, today);
    assert.equal(iv.summary, 'Custom short summary');

    const pic = cat.items.find((i) => i.rel === 'picture.md');
    assert.equal(pic.category, 'vision');
    assert.equal(pic.scope, 'goal');
    assert.equal(pic.hasCover, false);
    assert.equal(pic.coverRel, '');

    const prod = cat.items.find((i) => i.rel === 'landing-prompt.md');
    assert.equal(prod.category, 'product');
    assert.equal(prod.scope, 'project');
    assert.equal(prod.hasCover, false);

    const ref = cat.items.find((i) => i.rel === 'reference.md');
    assert.equal(ref.category, 'other');
    assert.equal(ref.scope, 'project');
    assert.equal(ref.hasCover, false);

    const comp = cat.items.find((i) => i.rel === 'research/competitors.md');
    assert.equal(comp.category, 'research');
    assert.equal(comp.scope, 'project');
    assert.equal(comp.status, 'draft');
    assert.equal(comp.isAnchor, false);

    const ver = cat.items.find((i) => i.rel === 'research/verified.md');
    assert.equal(ver.scope, 'goal');
    assert.equal(ver.isAnchor, true);
  } finally {
    try { fs.rmSync(ws, { recursive: true, force: true }); } catch { /* best effort */ }
  }
});

// ---- 3. targetTasks[].waves and sourceBrief -----------------------------------------------------

test('goals.targetTasks computes sorted waves (W1..WN) and resolves sourceBrief', () => {
  const ws = makeWorkspace('forma-goal-waves-');
  try {
    const today = dynDate();
    const idRoot = dynCardId(1);
    const idW1a = dynCardId(2);
    const idW1b = dynCardId(3);
    const idW2a = dynCardId(4);
    const idW2b = dynCardId(5);
    const idW3 = dynCardId(6);
    const idBetaW1 = dynCardId(7);

    writeText(ws, 'PROJECT.md', '# Waves Test WS\n\nk:attempts: 3\nk:volume: 10\n');
    writeText(ws, 'project/brief/idea.md', '# Default Project Brief\n\nMain workspace brief.\n');
    writeText(ws, 'project/brief/interview.md', [
      '---',
      'title: "Discovery Interview"',
      'outputs:',
      '  - ' + idRoot,
      '---',
      '# Discovery Interview',
      '',
      'Goal discovery notes.',
    ].join('\n'));
    writeText(ws, 'project/brief/product-brief.md', '# Product Beta Brief\n\nSpecific brief for beta.\n');

    writeText(ws, 'project/goals/goal-beta/GOAL.md', [
      '# Beta Product Goal',
      '',
      'label: beta',
      'Source: project/brief/product-brief.md',
    ].join('\n'));

    writeText(ws, '.devtool/features/' + idRoot + '-root-goal.md', [
      '---',
      'id: "' + idRoot + '-root-goal"',
      'status: "in-progress"',
      'assignee: "Intent"',
      'epic: "9. Results"',
      'labels: ["goal-results", "goal"]',
      '---',
      '# ' + idRoot + ' Root Product Goal',
      '',
      '## Task',
      '901 | results | Deliver program | check: echo ok | 3 | done',
      '## Kit',
      '## History',
      '## Result',
    ].join('\n'));

    writeText(ws, '.devtool/features/done/' + idW1a + '-w1-a.md', [
      '---',
      'id: "' + idW1a + '-w1-a"',
      'status: "done"',
      'assignee: "Core"',
      'epic: "7. Channels"',
      'labels: ["goal-channels", "from-' + idRoot + '", "wave-1"]',
      '---',
      '# ' + idW1a + ' Wave 1 task A',
      '## Task',
      '902 | code | W1 A | check: echo ok | 3 | done',
      '## Kit',
      '## History',
      '- `Run`, ' + today + ': done.',
      '## Result',
      'Done.',
    ].join('\n'));

    writeText(ws, '.devtool/features/done/' + idW1b + '-w1-b.md', [
      '---',
      'id: "' + idW1b + '-w1-b"',
      'status: "done"',
      'assignee: "Core"',
      'epic: "7. Channels"',
      'labels: ["goal-channels", "from-' + idRoot + '", "wave-1"]',
      '---',
      '# ' + idW1b + ' Wave 1 task B',
      '## Task',
      '903 | code | W1 B | check: echo ok | 3 | done',
      '## Kit',
      '## History',
      '## Result',
      'Done.',
    ].join('\n'));

    writeText(ws, '.devtool/features/' + idW2a + '-w2-a.md', [
      '---',
      'id: "' + idW2a + '-w2-a"',
      'status: "in-progress"',
      'assignee: "Run"',
      'epic: "7. Channels"',
      'labels: ["goal-channels", "from-' + idRoot + '", "wave-2"]',
      '---',
      '# ' + idW2a + ' Wave 2 task A',
      '## Task',
      '904 | code | W2 A | check: echo ok | 3 | done',
      '## Kit',
      '## History',
      '## Result',
    ].join('\n'));

    writeText(ws, '.devtool/features/' + idW2b + '-w2-b.md', [
      '---',
      'id: "' + idW2b + '-w2-b"',
      'status: "todo"',
      'assignee: "Spec"',
      'epic: "7. Channels"',
      'labels: ["goal-channels", "from-' + idRoot + '", "wave-2"]',
      '---',
      '# ' + idW2b + ' Wave 2 task B',
      '## Task',
      '905 | code | W2 B | check: echo ok | 3 | done',
      '## Kit',
      '## History',
      '## Result',
    ].join('\n'));

    writeText(ws, '.devtool/features/' + idW3 + '-w3-a.md', [
      '---',
      'id: "' + idW3 + '-w3-a"',
      'status: "backlog"',
      'assignee: "Spec"',
      'epic: "7. Channels"',
      'labels: ["goal-channels", "from-' + idRoot + '", "wave-3"]',
      '---',
      '# ' + idW3 + ' Wave 3 task A',
      '## Task',
      '906 | code | W3 A | check: echo ok | 3 | done',
      '## Kit',
      '## History',
      '## Result',
    ].join('\n'));

    writeText(ws, '.devtool/features/' + idBetaW1 + '-beta-w1.md', [
      '---',
      'id: "' + idBetaW1 + '-beta-w1"',
      'status: "in-progress"',
      'assignee: "Run"',
      'epic: "7. Channels"',
      'labels: ["goal-channels", "for-goal:beta", "wave-1"]',
      '---',
      '# ' + idBetaW1 + ' Beta Wave 1',
      '## Task',
      '907 | code | Beta W1 | check: echo ok | 3 | done',
      '## Kit',
      '## History',
      '## Result',
    ].join('\n'));

    v3State.invalidateV3State(ws);
    const state = v3State.buildV3State(ws, { force: true });

    const rootGoal = state.goals.targetTasks.find((g) => g.id === idRoot);
    assert.ok(rootGoal, 'root goal present in targetTasks');
    assert.deepEqual(rootGoal.waves, [
      {
        id: 'wave-1',
        label: 'W1',
        waveNum: 1,
        total: 2,
        done: 2,
        active: 0,
        running: 0,
        pct: 100,
        cards: [idW1a, idW1b],
      },
      {
        id: 'wave-2',
        label: 'W2',
        waveNum: 2,
        total: 2,
        done: 0,
        active: 2,
        running: 1,
        pct: 0,
        cards: [idW2a, idW2b],
      },
      {
        id: 'wave-3',
        label: 'W3',
        waveNum: 3,
        total: 1,
        done: 0,
        active: 1,
        running: 0,
        pct: 0,
        cards: [idW3],
      },
    ]);
    // Matched via interview.md outputs referencing idRoot
    assert.deepEqual(rootGoal.sourceBrief, {
      rel: 'interview.md',
      path: 'project/brief/interview.md',
      title: 'Discovery Interview',
    });

    const betaGoal = state.goals.targetTasks.find((g) => g.id === 'goal-beta');
    assert.ok(betaGoal, 'beta goal present in targetTasks');
    assert.deepEqual(betaGoal.waves, [
      {
        id: 'wave-1',
        label: 'W1',
        waveNum: 1,
        total: 1,
        done: 0,
        active: 1,
        running: 1,
        pct: 0,
        cards: [idBetaW1],
      },
    ]);
    // Matched via explicit project/brief/product-brief.md in GOAL.md
    assert.deepEqual(betaGoal.sourceBrief, {
      rel: 'product-brief.md',
      path: 'project/brief/product-brief.md',
      title: 'Product Beta Brief',
    });
  } finally {
    try { fs.rmSync(ws, { recursive: true, force: true }); } catch { /* best effort */ }
  }
});
