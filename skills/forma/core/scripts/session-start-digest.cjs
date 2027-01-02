#!/usr/bin/env node
'use strict';

/**
 * session-start-digest.cjs - Zero-token session-start digest with cycle-scoped cache,
 * live dashboard port probe, start-gate/thresholds check, RULES.md forbidden bullets,
 * and board/cycle summary.
 *
 * CLI:
 *   node .forma/scripts/session-start-digest.cjs [--root <dir>] [--port <N>]
 *        [--no-probe] [--no-cache] [--json] [--self-test]
 *
 * Strict 7-bit ASCII (prohibition 19). Zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

function resolveCoreModule(relFromCore) {
  const candidates = [
    path.resolve(__dirname, '..', relFromCore),
    path.resolve(__dirname, '../../.forma', relFromCore),
    path.resolve(__dirname, '../../../core', relFromCore),
    path.resolve(process.cwd(), '.forma', relFromCore),
    path.resolve(process.cwd(), '.forma/protocol/skills/forma/core', relFromCore),
  ];
  for (const cand of candidates) {
    if (fs.existsSync(cand)) return require(cand);
  }
  throw new Error('Cannot resolve core module: ' + relFromCore);
}

const i18n = resolveCoreModule(path.join('i18n', 'index.cjs'));
const projectChecks = resolveCoreModule(path.join('i18n', 'project-checks.cjs'));
const cardLib = resolveCoreModule(path.join('dashboard', 'lib', 'card.cjs'));
const fsLib = resolveCoreModule(path.join('dashboard', 'lib', 'fs.cjs'));

const DEFAULT_ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_PORT = 5050;
const PROBE_TIMEOUT_MS = 250;
const CACHE_REL = path.join('.forma', 'living', 'start-digest-cache.json');

function probeDashboard(port, opts = {}) {
  const p = Number.isFinite(Number(port)) && Number(port) > 0 ? Number(port) : DEFAULT_PORT;
  const url = 'http://localhost:' + p + '/';
  if (opts.noProbe) {
    return Promise.resolve({ url, reachable: false, probed: false });
  }
  const timeoutMs = Number.isFinite(Number(opts.timeoutMs)) ? Number(opts.timeoutMs) : PROBE_TIMEOUT_MS;
  return new Promise((resolve) => {
    let settled = false;
    const done = (reachable) => {
      if (settled) return;
      settled = true;
      resolve({ url, reachable, probed: true });
    };
    const req = http.get({ host: '127.0.0.1', port: p, path: '/', timeout: timeoutMs }, (res) => {
      res.resume();
      done(true);
    });
    req.on('timeout', () => {
      req.destroy();
      done(false);
    });
    req.on('error', () => {
      done(false);
    });
  });
}

function statMtimeMs(filePath) {
  try {
    return Math.floor(fs.statSync(filePath).mtimeMs);
  } catch {
    return 0;
  }
}

function listMdNamesMtimes(dirPath) {
  if (!fs.existsSync(dirPath)) return [];
  let entries;
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter((e) => e.isFile() && e.name.endsWith('.md'))
    .map((e) => e.name + ':' + statMtimeMs(path.join(dirPath, e.name)))
    .sort();
}

function listGoalMtimes(root) {
  const goalsRel = fs.existsSync(path.join(root, 'goals')) ? 'goals' : path.join('project', 'goals');
  const goalsDir = path.join(root, goalsRel);
  if (!fs.existsSync(goalsDir)) return [];
  let entries;
  try {
    entries = fs.readdirSync(goalsDir, { withFileTypes: true });
  } catch {
    return [];
  }
  const out = [];
  for (const e of entries) {
    if (!e.isDirectory()) continue;
    const goalFile = path.join(goalsDir, e.name, 'GOAL.md');
    if (fs.existsSync(goalFile)) {
      out.push(e.name + '/GOAL.md:' + statMtimeMs(goalFile));
    }
  }
  return out.sort();
}

function computeFingerprint(root) {
  const hash = crypto.createHash('sha256');
  const projectMd = fsLib.readIfExists(fsLib.projectFile(root, 'PROJECT.md'));
  const rulesMd = fsLib.readIfExists(fsLib.projectFile(root, 'RULES.md'));
  const boardsJson = fsLib.readIfExists(path.join(root, '.forma', 'board', 'boards.json'));
  const goals = listGoalMtimes(root);
  const featDir = cardLib.boardDir(root);
  const liveCards = listMdNamesMtimes(featDir);
  const doneCards = listMdNamesMtimes(path.join(featDir, 'done'));

  hash.update('PROJECT.md\n' + projectMd + '\n');
  hash.update('RULES.md\n' + rulesMd + '\n');
  hash.update('boards.json\n' + boardsJson + '\n');
  hash.update('goals\n' + goals.join('\n') + '\n');
  hash.update('liveCards\n' + liveCards.join('\n') + '\n');
  hash.update('doneCards\n' + doneCards.join('\n') + '\n');
  return hash.digest('hex');
}

function extractForbiddenBullets(rulesText, limit = 6) {
  if (!rulesText) return [];
  const lines = String(rulesText).split(/\r?\n/);
  const headingRe = /^##\s+(?:\u0417\u0430\u043f\u0440\u0435\u0449\u0435\u043d\u043e|Forbidden)(?:\s|$)/i;
  let inSection = false;
  const bullets = [];
  for (const raw of lines) {
    if (/^##\s+/.test(raw)) {
      if (inSection) break;
      if (headingRe.test(raw)) inSection = true;
      continue;
    }
    if (!inSection) continue;
    const m = /^\s*[-*]\s+(.+)$/.exec(raw);
    if (!m) continue;
    const cleaned = m[1].replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
    if (cleaned) {
      bullets.push(cleaned);
      if (bullets.length >= limit) break;
    }
  }
  return bullets;
}

function cleanCardTitle(code, title) {
  const raw = String(title || '').trim();
  if (!raw || !code) return raw;
  const escaped = String(code).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp('^' + escaped + '\\s*(?:[\\u00b7\\u2014:-]+\\s*)?', 'i');
  const stripped = raw.replace(re, '').trim();
  return stripped || raw;
}

function collectStaticDigest(root) {
  const lang = i18n.projectLang(root);
  const pmPath = fsLib.projectFile(root, 'PROJECT.md');
  const pm = fsLib.readIfExists(pmPath);
  const attempts = pm ? i18n.rowNumber(pm, 'attempts') : null;
  const volume = pm ? i18n.rowNumber(pm, 'volume') : null;
  const langDeclared = pm ? Boolean(i18n.reader(pm).inline('language')) : false;

  const briefDir = fs.existsSync(path.join(root, 'project', 'brief'))
    ? path.join(root, 'project', 'brief')
    : path.join(root, 'brief');
  let briefPresent = false;
  if (fs.existsSync(briefDir)) {
    try {
      briefPresent = fs.readdirSync(briefDir).some((f) => !f.startsWith('.'));
    } catch {
      briefPresent = false;
    }
  }

  let gateItems = [];
  let gateOutput = '';
  let readyOutput = '';
  try {
    gateItems = projectChecks.startGate(root);
    gateOutput = projectChecks.gateText(root).trim();
    readyOutput = projectChecks.readyText(root).trim();
  } catch {
    gateItems = [];
  }

  const rulesPath = fsLib.projectFile(root, 'RULES.md');
  const rulesText = fsLib.readIfExists(rulesPath);
  const forbidden = extractForbiddenBullets(rulesText, 6);

  const reviewCards = [];
  const openEpic9 = [];
  const unslicedBacklog = [];
  let iceboxCount = 0;
  const perEpic = new Map();

  for (const file of cardLib.cardFiles(root)) {
    const text = fsLib.readIfExists(file);
    if (!text) continue;
    const fm = cardLib.parseFrontmatter(text);
    const base = path.basename(file, '.md');
    const codeMatch = /^(card-\d+)/i.exec(base);
    const code = codeMatch ? codeMatch[1] : (fm.id || base);
    const title = cleanCardTitle(code, cardLib.cardTitle(text) || fm.title || code);
    const status = fm.status || '';
    const assignee = fm.assignee === undefined ? null : fm.assignee;
    const epicRaw = fm.epic || '';
    const epicCode = epicRaw ? (i18n.epicCodeOf(epicRaw) || epicRaw) : '';
    const epicNum = epicRaw ? i18n.epicNumberOf(epicRaw) : null;
    const labels = (Array.isArray(fm.labels)
      ? fm.labels
      : (typeof fm.labels === 'string'
        ? fm.labels.replace(/^\[|\]$/g, '').split(',').map((s) => s.trim().replace(/^["']|["']$/g, ''))
        : [])
    ).filter(Boolean).map((s) => String(s).toLowerCase());
    const isIcebox = labels.includes('icebox');

    if (status === 'review') {
      reviewCards.push({ code, title, epic: epicCode, assignee });
    }
    if (status === 'done' && assignee === 'Core' && epicCode) {
      perEpic.set(epicCode, (perEpic.get(epicCode) || 0) + 1);
    }
    if (status !== 'done' && (epicNum === 9 || epicCode === 'epic-9' || epicCode === 'results')) {
      openEpic9.push({ code, title, status, assignee });
    }
    if (status === 'backlog' && (assignee === null || assignee === 'null' || assignee === '')) {
      if (isIcebox) {
        iceboxCount += 1;
      } else {
        unslicedBacklog.push({ code, title, epic: epicCode });
      }
    }
  }

  const cycleCounts = [...perEpic.entries()].map(([epic, accepted]) => ({
    epic,
    label: i18n.epicLabel(epic, lang).replace(/\/.*$/, ''),
    accepted,
    volume,
    full: volume != null && accepted >= volume,
  }));

  let auditMode = 'user';
  let auditIssuesUrl = 'https://github.com/FormaMindPro/formamind/issues';
  try {
    const ft = require('./forma-trace.cjs');
    if (ft && typeof ft.readProjectAuditConfig === 'function') {
      const ac = ft.readProjectAuditConfig(root);
      if (ac && ac.mode) auditMode = ac.mode;
      if (ac && ac.issuesUrl) auditIssuesUrl = ac.issuesUrl;
    }
  } catch { /* fallback to user */ }

  return {
    lang,
    langDeclared,
    auditMode,
    auditIssuesUrl,
    thresholds: { attempts, volume },
    briefPresent,
    startStop: gateItems.length > 0,
    gateItems,
    gateText: gateOutput,
    readyText: readyOutput,
    forbidden,
    board: {
      review: reviewCards,
      cycleCounts,
      openEpic9,
      unslicedBacklog,
      iceboxCount,
    },
  };
}

async function buildDigest(opts = {}) {
  const root = path.resolve(opts.root || DEFAULT_ROOT);
  const port = opts.port || DEFAULT_PORT;
  const noProbe = Boolean(opts.noProbe);
  const noCache = Boolean(opts.noCache);

  const fingerprint = computeFingerprint(root);
  const cachePath = path.join(root, CACHE_REL);
  let staticData = null;
  let cacheHit = false;

  if (!noCache) {
    const cached = fsLib.readJson(cachePath, null);
    if (cached && cached.fingerprint === fingerprint && cached.data) {
      staticData = cached.data;
      cacheHit = true;
    }
  }

  if (!staticData) {
    staticData = collectStaticDigest(root);
    if (!noCache) {
      try {
        fs.mkdirSync(path.dirname(cachePath), { recursive: true });
        fsLib.writeJsonAtomic(cachePath, { fingerprint, data: staticData });
      } catch {
        // ignore cache write failure on read-only workspaces
      }
    }
  }

  const dashboard = await probeDashboard(port, { noProbe, timeoutMs: opts.timeoutMs });

  return {
    root,
    cacheHit,
    fingerprint,
    dashboard,
    ...staticData,
  };
}

function formatText(digest) {
  const isRu = digest.lang === 'ru';
  const lines = [];

  const dashState = !digest.dashboard.probed
    ? (isRu ? '\u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0430 \u043f\u0440\u043e\u043f\u0443\u0449\u0435\u043d\u0430' : 'probe skipped')
    : (digest.dashboard.reachable
      ? (isRu ? '\u0434\u043e\u0441\u0442\u0443\u043f\u0435\u043d' : 'live')
      : 'offline');
  lines.push((isRu ? '\u0414\u0430\u0448\u0431\u043e\u0440\u0434: ' : 'Dashboard: ') + digest.dashboard.url + ' (' + dashState + ')');

  const att = digest.thresholds.attempts != null ? digest.thresholds.attempts : '?';
  const vol = digest.thresholds.volume != null ? digest.thresholds.volume : '?';
  const briefLabel = digest.briefPresent ? (isRu ? '\u0435\u0441\u0442\u044c' : 'present') : (isRu ? '\u043d\u0435\u0442' : 'missing');
  const stopLabel = digest.startStop ? 'START STOP' : 'OK';
  lines.push(
    (isRu ? '\u0421\u0442\u0430\u0440\u0442-\u0433\u0435\u0439\u0442: ' : 'Start gate: ') +
    stopLabel + ' | ' +
    (isRu ? '\u044f\u0437\u044b\u043a=' : 'lang=') + digest.lang + ' | ' +
    (isRu ? '\u043f\u043e\u043f\u044b\u0442\u043a\u0438=' : 'attempts=') + att + ' | ' +
    (isRu ? '\u043e\u0431\u044a\u0451\u043c=' : 'volume=') + vol + ' | ' +
    'brief=' + briefLabel
  );

  if (digest.auditMode && digest.auditMode !== 'user') {
    const modeNote = digest.auditMode === 'dev'
      ? (isRu ? '\u043f\u043e\u0441\u0442\u043e\u044f\u043d\u043d\u044b\u0439, \u043f\u0440\u044f\u043c\u044b\u0435 \u043f\u0440\u0430\u0432\u043a\u0438 \u044f\u0434\u0440\u0430' : 'always-on, direct core edits')
      : (isRu ? '\u043f\u043e\u0441\u0442\u043e\u044f\u043d\u043d\u044b\u0439, \u043e\u0442\u0447\u0451\u0442\u044b \u043f\u043e \u044f\u0434\u0440\u0443 -> ' : 'always-on, core issues -> ') + (digest.auditIssuesUrl || 'https://github.com/FormaMindPro/formamind/issues');
    lines.push((isRu ? '\u0421\u043a\u0432\u043e\u0437\u043d\u043e\u0439 \u0430\u0443\u0434\u0438\u0442: ' : 'Through-line audit: ') + digest.auditMode + ' (' + modeNote + ')');
  }

  if (digest.gateText) {
    lines.push(digest.gateText);
  }

  if (digest.forbidden && digest.forbidden.length) {
    lines.push(isRu ? '\u0417\u0430\u043f\u0440\u0435\u0442\u044b (RULES.md):' : 'Forbidden (RULES.md):');
    for (const b of digest.forbidden) {
      lines.push('  - ' + b);
    }
  }

  const b = digest.board;
  if (b.cycleCounts && b.cycleCounts.length) {
    const parts = b.cycleCounts.map((c) => c.label + ' ' + c.accepted + '/' + (c.volume != null ? c.volume : '?') + (c.full ? ' [Core]' : ''));
    const fullEpics = b.cycleCounts.filter((c) => c.full);
    const cycleHint = fullEpics.length
      ? ' -> node .forma/board/core-close-cycle.cjs --precheck --epic ' + fullEpics[0].epic
      : '';
    lines.push((isRu ? '\u0426\u0438\u043a\u043b (done/Core): ' : 'Cycle (done/Core): ') + parts.join(' | ') + cycleHint);
  }
  if (b.review && b.review.length) {
    lines.push(
      (isRu ? '\u041d\u0430 \u043f\u0440\u0438\u0451\u043c\u043a\u0435 (review): ' : 'In review: ') +
      b.review.map((c) => c.code + ' "' + cleanCardTitle(c.code, c.title) + '"').join(', ') +
      ' -> node .forma/board/check-ready.cjs <id> ; node .forma/board/card-move.cjs <id> --to close --note "..."'
    );
  }
  if (b.openEpic9 && b.openEpic9.length) {
    lines.push((isRu ? '\u041e\u0442\u043a\u0440\u044b\u0442\u044b\u0435 \u042d\u043f\u0438\u043a 9: ' : 'Open Epic 9: ') + b.openEpic9.map((c) => c.code + ' "' + cleanCardTitle(c.code, c.title) + '" [' + c.status + ']').join(', '));
  }
  if (b.unslicedBacklog && b.unslicedBacklog.length) {
    lines.push(
      (isRu ? '\u041d\u0435\u043d\u0430\u0440\u0435\u0437\u0430\u043d\u043d\u044b\u0439 backlog: ' : 'Unsliced backlog: ') +
      b.unslicedBacklog.map((c) => c.code + ' "' + cleanCardTitle(c.code, c.title) + '"').join(', ') +
      ' -> Epic 6 Spec (slice-batch.cjs) / card-move.cjs'
    );
  }

  return lines.join('\n');
}

function parseCli(argv) {
  const opts = {
    root: DEFAULT_ROOT,
    port: DEFAULT_PORT,
    noProbe: false,
    noCache: false,
    json: false,
    selfTest: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const v = argv[i];
    if (v === '--root') opts.root = path.resolve(argv[++i]);
    else if (v === '--port') opts.port = Number(argv[++i]);
    else if (v === '--no-probe') opts.noProbe = true;
    else if (v === '--no-cache') opts.noCache = true;
    else if (v === '--json') opts.json = true;
    else if (v === '--self-test') opts.selfTest = true;
    else return { error: 'unknown argument: ' + v };
  }
  return opts;
}

async function selfTest() {
  const tmpBase = process.env.FORMA_TEST_TMP || require('node:os').tmpdir();
  fs.mkdirSync(tmpBase, { recursive: true });
  const dir = fs.mkdtempSync(path.join(tmpBase, 'ssd-selftest-'));
  try {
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
      '| Volume <!-- k:volume --> | 10 |',
      '',
    ].join('\n'), 'utf8');

    fs.writeFileSync(path.join(dir, 'project', 'config', 'RULES.md'), [
      '# Rules',
      '',
      '## Forbidden',
      '',
      '- **No `git commit` or `git push` without explicit human order:** keep git clean.',
      '- **No secrets outside `.env`:** never print tokens.',
      '',
    ].join('\n'), 'utf8');

    fs.writeFileSync(path.join(dir, '.forma', 'board', 'boards.json'), '{"epics":[]}\n', 'utf8');
    fs.writeFileSync(path.join(dir, 'project', 'brief', 'intro.md'), '# Brief\n', 'utf8');
    fs.writeFileSync(path.join(dir, 'project', 'goals', 'goal-results', 'GOAL.md'), '# Results\n', 'utf8');

    fs.writeFileSync(path.join(dir, '.devtool', 'features', 'card-001-rev.md'), [
      '---',
      'id: card-001',
      'status: "review"',
      'assignee: "Intent"',
      'epic: "7. Production channels"',
      '---',
      '',
      '# card-001 \u00b7 Review task',
      '',
    ].join('\n'), 'utf8');

    fs.writeFileSync(path.join(dir, '.devtool', 'features', 'card-002-unsliced.md'), [
      '---',
      'id: card-002',
      'status: "backlog"',
      'assignee: null',
      'epic: "6. Discussion"',
      '---',
      '',
      '# Unsliced backlog item',
      '',
    ].join('\n'), 'utf8');

    fs.writeFileSync(path.join(dir, '.devtool', 'features', 'card-004-icebox.md'), [
      '---',
      'id: card-004',
      'status: "backlog"',
      'assignee: null',
      'epic: "6. Discussion"',
      'labels: ["icebox"]',
      '---',
      '',
      '# Frozen idea',
      '',
    ].join('\n'), 'utf8');

    fs.writeFileSync(path.join(dir, '.devtool', 'features', 'done', 'card-003-core.md'), [
      '---',
      'id: card-003',
      'status: "done"',
      'assignee: "Core"',
      'epic: "7. Production channels"',
      '---',
      '',
      '# Accepted task',
      '',
    ].join('\n'), 'utf8');

    const d1 = await buildDigest({ root: dir, noProbe: true });
    assert.equal(d1.cacheHit, false);
    assert.equal(d1.dashboard.probed, false);
    assert.equal(d1.dashboard.reachable, false);
    assert.equal(d1.thresholds.attempts, 3);
    assert.equal(d1.thresholds.volume, 10);
    assert.equal(d1.briefPresent, true);
    assert.equal(d1.forbidden.length, 2);
    assert.match(d1.forbidden[0], /No `git commit` or `git push`/);
    assert.equal(d1.board.review.length, 1);
    assert.equal(d1.board.review[0].code, 'card-001');
    assert.equal(d1.board.review[0].title, 'Review task');
    assert.equal(d1.board.unslicedBacklog.length, 1);
    assert.equal(d1.board.unslicedBacklog[0].code, 'card-002');
    assert.equal(d1.board.iceboxCount, 1);
    assert.equal(d1.board.cycleCounts.length, 1);
    assert.equal(d1.board.cycleCounts[0].accepted, 1);

    const d2 = await buildDigest({ root: dir, noProbe: true });
    assert.equal(d2.cacheHit, true);

    fs.appendFileSync(path.join(dir, 'project', 'config', 'RULES.md'), '- **No bypass:** never skip gates.\n', 'utf8');
    const d3 = await buildDigest({ root: dir, noProbe: true });
    assert.equal(d3.cacheHit, false);
    assert.equal(d3.forbidden.length, 3);

    const txt = formatText(d3);
    assert.match(txt, /Dashboard: http:\/\/localhost:5050\//);
    assert.match(txt, /Forbidden \(RULES\.md\):/);
    assert.match(txt, /card-001 "Review task"/);
    assert.match(txt, /check-ready\.cjs <id>/);
    assert.match(txt, /Epic 6 Spec \(slice-batch\.cjs\)/);
    console.log('session-start-digest self-test passed');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function main() {
  const opts = parseCli(process.argv.slice(2));
  if (opts.error) {
    console.error(opts.error);
    process.exit(1);
  }
  if (opts.selfTest) {
    await selfTest();
    return;
  }
  const digest = await buildDigest(opts);
  if (opts.json) {
    process.stdout.write(JSON.stringify(digest, null, 2) + '\n');
  } else {
    process.stdout.write(formatText(digest) + '\n');
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}

module.exports = {
  probeDashboard,
  computeFingerprint,
  extractForbiddenBullets,
  cleanCardTitle,
  collectStaticDigest,
  buildDigest,
  formatText,
  parseCli,
};
