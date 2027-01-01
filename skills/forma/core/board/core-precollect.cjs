#!/usr/bin/env node
'use strict';

/**
 * core-precollect.cjs - Model-less pre-Core collector (0 LLM tokens).
 * Scans `.devtool/features/done/` for accepted cards (`status: "done"`, `assignee: "Core"`),
 * aggregates trend (`core-trend.cjs`), spend (`tally.cjs`), card form findings, and
 * machine-only gates (`check-board.cjs`, `checks/check-english-code.cjs`, `checks/docs-privacy.cjs`),
 * and writes `.forma/living/core-precheck-<epicSlug>.json` atomically.
 *
 * Usage:
 *   node .forma/board/core-precollect.cjs [--root <dir>] [--epic <name|prefix>] [--out <file>] [--json]
 *   node .forma/board/core-precollect.cjs --selftest
 *   node .forma/board/core-precollect.cjs --help
 *
 * Module:
 *   require('./core-precollect.cjs') -> { collectPreCore, selftest }
 *
 * Clean zone (prohibition 16): zero project traces. ASCII only (prohibition 19).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { parseFrontmatter, labelsOf, zone } = require('../dashboard/lib/card.cjs');
const { writeJsonAtomic, readIfExists, projectFile } = require('../dashboard/lib/fs.cjs');
const i18n = require('../i18n/index.cjs');
const engines = require('../dashboard/lib/engines.cjs');
const { computeTrend, readPlumbTelemetry } = require('../dashboard/core-trend.cjs');
const { tally } = require('../dashboard/tally.cjs');
const { projectVolume, DEFAULT_VOLUME } = require('../rules/guard-cycle-volume.cjs');
const { checkBoard } = require('./check-board.cjs');
const { loadBoardContract, matchBoard } = require('./checks/board-steward.cjs');
const checkEnglishCode = require('./checks/check-english-code.cjs');
const docsPrivacy = require('./checks/docs-privacy.cjs');

const PLUMB_RE = /^-\s*`Plumb`,\s*\d{4}-\d{2}-\d{2}:/m;
const PLUMB_NOT_CALLED_RE = /\bPlumb not called\b/i;
const BOOLEAN_FLAGS = new Set(['json', 'selftest', 'help']);
const VALUE_FLAGS = new Set(['root', 'epic', 'out']);

const CYR_MAP = {
  '\u0430': 'a', '\u0431': 'b', '\u0432': 'v', '\u0433': 'g', '\u0434': 'd', '\u0435': 'e',
  '\u0451': 'e', '\u0436': 'zh', '\u0437': 'z', '\u0438': 'i', '\u0439': 'y', '\u043a': 'k',
  '\u043b': 'l', '\u043c': 'm', '\u043d': 'n', '\u043e': 'o', '\u043f': 'p', '\u0440': 'r',
  '\u0441': 's', '\u0442': 't', '\u0443': 'u', '\u0444': 'f', '\u0445': 'h', '\u0446': 'ts',
  '\u0447': 'ch', '\u0448': 'sh', '\u0449': 'sch', '\u044a': '', '\u044b': 'y', '\u044c': '',
  '\u044d': 'e', '\u044e': 'yu', '\u044f': 'ya',
};

const HELP = [
  'core-precollect.cjs - Model-less pre-Core cycle summary collector (0 LLM tokens).',
  '',
  'Usage:',
  '  node .forma/board/core-precollect.cjs [--root <dir>] [--epic <name|prefix>] [--out <file>] [--json]',
  '  node .forma/board/core-precollect.cjs --selftest',
  '  node .forma/board/core-precollect.cjs --help',
  '',
  'Flags:',
  '  --root <dir>           Project root directory (auto-detected by default).',
  '  --epic <name|prefix>   Filter done/Core cards by epic name, prefix, or PROJECT.md code.',
  '  --out <file>           Override output JSON path (default: .forma/living/core-precheck-<epicSlug>.json).',
  '  --json                 Print full JSON output to stdout.',
  '  --selftest             Run isolated self-tests in FORMA_TEST_TMP / os.tmpdir().',
  '  --help                 Print this help.',
].join('\n');

function findDefaultRoot() {
  const upTwo = path.resolve(__dirname, '..', '..');
  if (fs.existsSync(path.join(upTwo, '.devtool'))) return upTwo;
  let cur = path.resolve(__dirname);
  for (let i = 0; i < 8; i++) {
    if (fs.existsSync(path.join(cur, '.devtool'))) return cur;
    const up = path.dirname(cur);
    if (up === cur) break;
    cur = up;
  }
  return process.cwd();
}

const DEFAULT_ROOT = findDefaultRoot();

/** Parse the `<!-- k:epics -->` table in PROJECT.md into `{ code -> epicName }`. */
function readEpicTable(root) {
  const md = readIfExists(projectFile(root, 'PROJECT.md'));
  if (!md) return {};
  const start = md.indexOf('<!-- k:epics -->');
  if (start < 0) return {};
  const rest = md.slice(start);
  const next = rest.slice(1).indexOf('<!-- k:');
  const block = next < 0 ? rest : rest.slice(0, next + 1);
  const out = {};
  for (const m of block.matchAll(/^\|\s*`([a-z][a-z0-9-]*)`\s*\|\s*([^|]+)\|/gm)) {
    out[m[1].trim().toLowerCase()] = m[2].trim().replace(/\s+/g, ' ');
  }
  return out;
}

function translitAscii(str) {
  let out = '';
  for (const ch of String(str || '').toLowerCase()) {
    out += Object.prototype.hasOwnProperty.call(CYR_MAP, ch) ? CYR_MAP[ch] : ch;
  }
  return out;
}

/** Deterministic ASCII slug for an epic name, preferring its PROJECT.md epic code when listed. */
function epicSlug(epicName, epicTable) {
  if (!epicName) return 'all';
  const raw = String(epicName).trim();
  if (!raw) return 'all';
  const table = epicTable || {};
  const low = raw.toLowerCase();
  for (const [code, title] of Object.entries(table)) {
    if (code === low || title.toLowerCase() === low) return code;
  }
  const stripped = raw.replace(/^\d+\.\s*/, '');
  const slug = translitAscii(stripped)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'epic';
}

function matchEpic(cardEpic, query, epicTable) {
  if (!query) return true;
  const q = String(query).trim();
  if (!q) return true;
  const ce = String(cardEpic || '').trim();
  if (!ce) return false;
  const qNorm = i18n.epicCodeOf(q) || q;
  const cNorm = i18n.epicCodeOf(ce) || ce;
  if (qNorm === cNorm) return true;
  const qLow = q.toLowerCase();
  const cLow = ce.toLowerCase();
  if (cLow === qLow || cLow.startsWith(qLow)) return true;
  const table = epicTable || {};
  if (table[qLow] && table[qLow].toLowerCase() === cLow) return true;
  return epicSlug(ce, table) === epicSlug(q, table);
}

const NATIVE_BIN_NAME = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';

function findNativeBinary(root) {
  if (process.env.FORMA_DISABLE_NATIVE === '1' || !root) return null;
  const candidate = path.join(root, '.forma', 'bin', NATIVE_BIN_NAME);
  try {
    return fs.statSync(candidate).isFile() ? candidate : null;
  } catch {
    return null;
  }
}

/** Reuse fast native `forma-core board --tally --json` summary when available (~20 ms). */
function readNativeBoard(root) {
  const bin = findNativeBinary(root);
  if (!bin) return null;
  const res = spawnSync(bin, ['board', '--root', root, '--tally', '--json'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 1 << 24,
    timeout: 10000,
    windowsHide: true,
  });
  if (res.error || res.status !== 0 || !res.stdout) return null;
  try {
    const j = JSON.parse(res.stdout);
    if (!j || typeof j.cards !== 'number') return null;
    return {
      cards: j.cards,
      live: j.live,
      done: j.done,
      coreQueue: j.core_queue,
      findingsCount: Array.isArray(j.findings) ? j.findings.length : 0,
      elapsedMs: typeof j.elapsed_ms === 'number' ? j.elapsed_ms : null,
      tally: j.tally || null,
    };
  } catch {
    return null;
  }
}

/** Collect all cards in `.devtool/features/done/` with `status === "done"` and `assignee === "Core"`. */
function findCoreQueueCards(root, nativeBoard) {
  if (nativeBoard && nativeBoard.coreQueue === 0) return [];
  const doneDir = path.join(root, '.devtool', 'features', 'done');
  if (!fs.existsSync(doneDir)) return [];
  const { boards } = loadBoardContract(root);
  const entries = fs.readdirSync(doneDir).filter((n) => n.endsWith('.md')).sort();
  const out = [];
  for (const name of entries) {
    const file = path.join(doneDir, name);
    let text;
    try { text = fs.readFileSync(file, 'utf8'); } catch { continue; }
    const fm = parseFrontmatter(text);
    if (fm.status !== 'done' || fm.assignee !== 'Core') continue;
    const board = matchBoard(fm.epic, boards);
    out.push({
      code: path.basename(name, '.md'),
      file,
      relFile: path.relative(root, file).replace(/\\/g, '/'),
      text,
      fm,
      epic: fm.epic || null,
      boardNumber: board ? board.number : null,
      boardCode: board ? board.code : null,
      labels: labelsOf(text),
    });
  }
  return out;
}

function inspectCardForm(cards) {
  const emptyResult = [];
  const emptyKitOnWorkRoutes = [];
  const missingPlumb = [];
  const items = [];
  for (const c of cards) {
    if (!zone(c.text, 'result').trim()) {
      emptyResult.push(c.code);
      items.push({ card: c.code, epic: c.epic, kind: 'empty_result', detail: 'empty ## Result zone' });
    }
    if (c.boardNumber === 7 && !zone(c.text, 'kit').trim()) {
      emptyKitOnWorkRoutes.push(c.code);
      items.push({ card: c.code, epic: c.epic, kind: 'empty_kit', detail: 'empty ## Kit on Epic 7 production lane' });
    }
    const hist = zone(c.text, 'history');
    if (!PLUMB_RE.test(hist) && !PLUMB_NOT_CALLED_RE.test(hist)) {
      missingPlumb.push(c.code);
      items.push({ card: c.code, epic: c.epic, kind: 'missing_plumb', detail: 'missing Plumb reading or Plumb not called line' });
    }
  }
  return {
    emptyResult,
    emptyKitOnWorkRoutes,
    missingPlumb,
    items,
    count: items.length,
  };
}

function runSingleGate(suite, fn) {
  const t0 = Date.now();
  try {
    const raw = fn();
    const findings = Array.isArray(raw) ? raw.map((x) => String(x)) : [];
    return {
      suite,
      exit_code: findings.length ? 1 : 0,
      findings_count: findings.length,
      failing_addresses: findings,
      duration_ms: Date.now() - t0,
    };
  } catch (e) {
    return {
      suite,
      exit_code: 2,
      findings_count: 1,
      failing_addresses: [String((e && e.message) || e)],
      duration_ms: Date.now() - t0,
    };
  }
}

/** Run model-less verification gates in-process; output shape is compatible with verifier.md. */
function runGateChecks(root) {
  const hasFullWorkspace = fs.existsSync(path.join(root, 'AGENTS.md'))
    && fs.existsSync(path.join(root, '.forma', 'board', 'check-ready-sandbox.cjs'));
  return [
    runSingleGate('check-board.cjs', () => checkBoard(root, { skipGlobal: !hasFullWorkspace })),
    runSingleGate('checks/check-english-code.cjs', () => checkEnglishCode.run({ root })),
    runSingleGate('checks/docs-privacy.cjs', () => docsPrivacy.run({ root })),
  ];
}

function emptySpend() {
  return {
    filesProcessed: 0,
    cardsWithAttempt: 0,
    byNode: {},
    byEngine: {},
    rolesCreated: 0,
    rolesExtended: 0,
    rolesByCard: {},
    total: { attempts: 0, tokens: 0, tokensUnknown: 0, seconds: 0, secondsUnknown: 0, turns: 0, usd: 0, services: {} },
    unparsed: [],
    cardsWithoutSpendLine: [],
    cardsWithUnknownTokens: [],
  };
}

function emptyTrend(root) {
  return {
    corpus: { cards: 0, withRunAttempt: 0 },
    n1: { firstPass: 0, withRun: 0, share: null },
    n2: { overBudget: 0, excessAttempts: 0, coverage: 0 },
    n3: { tokens: 0, usd: 0 },
    n6: { notFirstPass: 0, withRun: 0, share: null, overheadSpendShare: null, note: 'not computable from histories' },
    n8: {
      fits: 0,
      base: 0,
      share: null,
      plumbLines: { fits: 0, belowThreshold: 0, returned: 0, unclassified: 0 },
      missingOnRunRoutes: 0,
      notCalledExplicit: 0,
    },
    plumbHealth: {
      missingOnRunRoutes: 0,
      notCalledExplicit: 0,
      plumbTelemetry: readPlumbTelemetry(root),
    },
  };
}

function computeSpendForCards(root, queueCards) {
  if (!queueCards.length) return emptySpend();
  const canon = engines.canonicalTag(root);
  const paths = queueCards.map((c) => c.file);
  const agg = tally(paths, canon);
  const cardsWithoutSpendLine = [];
  const cardsWithUnknownTokens = [];
  for (const c of queueCards) {
    const single = tally([c.file], canon);
    if (single.cardsWithAttempt === 0) cardsWithoutSpendLine.push(c.code);
    if (single.total && single.total.tokensUnknown > 0) cardsWithUnknownTokens.push(c.code);
  }
  return {
    ...agg,
    cardsWithoutSpendLine,
    cardsWithUnknownTokens,
  };
}

function buildCompactSummary(snapshot) {
  const g = snapshot.gates || {};
  const gateStatus = {};
  for (const [k, v] of Object.entries(g)) {
    if (v && typeof v === 'object') {
      gateStatus[k] = v.ok === true ? 'ok' : (v.ok === false ? 'red' : (v.status || 'unknown'));
    } else {
      gateStatus[k] = v;
    }
  }
  const anomalies = [];
  if (snapshot.formFindings && Array.isArray(snapshot.formFindings.items)) {
    for (const item of snapshot.formFindings.items) {
      anomalies.push({ code: item.code || item.card || '', issue: item.issue || item.kind || 'form' });
    }
  }
  if (snapshot.spend && Array.isArray(snapshot.spend.cardsWithoutSpendLine)) {
    for (const code of snapshot.spend.cardsWithoutSpendLine) {
      anomalies.push({ code, issue: 'no_spend_line' });
    }
  }
  const totalTokens = snapshot.spend && snapshot.spend.total ? snapshot.spend.total.tokens : 0;
  const totalUsd = snapshot.spend && snapshot.spend.total ? snapshot.spend.total.usd : 0;
  return {
    generatedAt: snapshot.generatedAt,
    epic: snapshot.epic,
    epicSlug: snapshot.epicSlug,
    cardCount: snapshot.cardCount,
    volumeThreshold: snapshot.volumeThreshold,
    readyForCore: snapshot.readyForCore,
    spend: { tokens: totalTokens, usd: totalUsd },
    trend: snapshot.trend ? {
      n1: snapshot.trend.n1 || null,
      n2: snapshot.trend.n2 || null,
      n3: snapshot.trend.n3 || null,
    } : null,
    gates: gateStatus,
    formFindingsCount: snapshot.formFindings ? snapshot.formFindings.count : 0,
    anomalies: anomalies.slice(0, 20),
    anomaliesTruncated: anomalies.length > 20,
    fullSnapshot: snapshot.outputPath,
  };
}

async function buildEpicSnapshot({ root, epic, slug, queueCards, volumeThreshold, gates, outPath, nativeBoard }) {
  const startedAt = Date.now();
  const spend = computeSpendForCards(root, queueCards);
  let trend;
  if (queueCards.length) {
    trend = await computeTrend(queueCards.map((c) => c.file), { root, tally: false });
    trend.n3 = { tokens: spend.total.tokens, usd: spend.total.usd };
  } else {
    trend = emptyTrend(root);
  }
  const formFindings = inspectCardForm(queueCards);
  const cardCount = queueCards.length;
  const relOut = path.relative(root, outPath).replace(/\\/g, '/');
  const nativeMeta = nativeBoard ? {
    cards: nativeBoard.cards,
    live: nativeBoard.live,
    done: nativeBoard.done,
    coreQueue: nativeBoard.coreQueue,
    findingsCount: nativeBoard.findingsCount,
    elapsedMs: nativeBoard.elapsedMs,
  } : null;
  const snapshot = {
    generatedAt: new Date().toISOString(),
    epic: epic || null,
    epicSlug: slug,
    cardCount,
    volumeThreshold,
    readyForCore: cardCount >= volumeThreshold,
    ...(nativeMeta ? { nativeBoard: nativeMeta } : {}),
    cards: queueCards.map((c) => ({
      code: c.code,
      epic: c.epic,
      boardNumber: c.boardNumber,
      labels: c.labels,
      file: c.relFile,
    })),
    trend,
    spend,
    formFindings,
    gates,
    outputPath: relOut,
  };
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  writeJsonAtomic(outPath, snapshot);
  const summaryPath = outPath.endsWith('.json')
    ? outPath.slice(0, -5) + '.summary.json'
    : outPath + '.summary.json';
  const summary = buildCompactSummary(snapshot);
  let summaryBytes = Buffer.byteLength(JSON.stringify(summary), 'utf8');
  if (summaryBytes > 4096 && Array.isArray(summary.anomalies)) {
    while (summary.anomalies.length > 0 && summaryBytes > 4096) {
      summary.anomalies.pop();
      summary.anomaliesTruncated = true;
      summaryBytes = Buffer.byteLength(JSON.stringify(summary), 'utf8');
    }
  }
  if (summaryBytes > 4096 && summary.gates && typeof summary.gates === 'object') {
    const compactGates = {};
    for (const [k, v] of Object.entries(summary.gates)) {
      compactGates[k] = typeof v === 'object' && v ? { ok: v.ok, status: v.status, count: v.count } : v;
    }
    summary.gates = compactGates;
  }
  writeJsonAtomic(summaryPath, summary);
  try {
    const { logHelperRun } = require('../scripts/helper-log.cjs');
    logHelperRun(root, 'Executor', {
      status: 'ok',
      mode: 'precheck',
      epic: epic || 'all',
      cards: cardCount,
      volumeThreshold,
      readyForCore: snapshot.readyForCore,
      formFindings: formFindings.count,
      duration_ms: Date.now() - startedAt,
      summary: `precheck ${slug}: ${cardCount}/${volumeThreshold}, formFindings=${formFindings.count}`,
    });
  } catch { /* fail-open if helper-log unavailable in minimal fixtures */ }
  return snapshot;
}

/**
 * Collect the pre-Core summary snapshot(s) and write atomically to
 * `<root>/.forma/living/core-precheck-<epicSlug>.json` (or `opts.out`).
 */
async function collectPreCore(opts = {}) {
  const root = path.resolve(opts.root || DEFAULT_ROOT);
  const epicTable = readEpicTable(root);
  const volumeThreshold = projectVolume(root) ?? DEFAULT_VOLUME;
  const nativeBoard = readNativeBoard(root);
  const allQueue = findCoreQueueCards(root, nativeBoard);
  const gates = runGateChecks(root);
  const defaultOutFor = (slug) => path.join(root, '.forma', 'living', `core-precheck-${slug}.json`);

  if (opts.epic) {
    const filtered = allQueue.filter((c) => matchEpic(c.epic, opts.epic, epicTable));
    const qLow = String(opts.epic).trim().toLowerCase();
    const resolvedEpic = (filtered[0] && filtered[0].epic) || epicTable[qLow] || String(opts.epic).trim();
    const slug = epicSlug(resolvedEpic, epicTable);
    const outPath = opts.out ? path.resolve(opts.out) : defaultOutFor(slug);
    return buildEpicSnapshot({ root, epic: resolvedEpic, slug, queueCards: filtered, volumeThreshold, gates, outPath, nativeBoard });
  }

  const byEpic = new Map();
  for (const c of allQueue) {
    const key = c.epic || 'unassigned';
    if (!byEpic.has(key)) byEpic.set(key, []);
    byEpic.get(key).push(c);
  }

  if (byEpic.size === 0) {
    const outPath = opts.out ? path.resolve(opts.out) : defaultOutFor('all');
    return buildEpicSnapshot({ root, epic: null, slug: 'all', queueCards: [], volumeThreshold, gates, outPath, nativeBoard });
  }

  if (byEpic.size === 1) {
    const [epicName, cards] = [...byEpic.entries()][0];
    const slug = epicSlug(epicName, epicTable);
    const outPath = opts.out ? path.resolve(opts.out) : defaultOutFor(slug);
    return buildEpicSnapshot({ root, epic: epicName, slug, queueCards: cards, volumeThreshold, gates, outPath, nativeBoard });
  }

  const snapshots = [];
  for (const [epicName, cards] of byEpic.entries()) {
    const slug = epicSlug(epicName, epicTable);
    const snap = await buildEpicSnapshot({
      root,
      epic: epicName,
      slug,
      queueCards: cards,
      volumeThreshold,
      gates,
      outPath: defaultOutFor(slug),
      nativeBoard,
    });
    snapshots.push(snap);
  }

  const combined = {
    generatedAt: new Date().toISOString(),
    multiEpic: true,
    volumeThreshold,
    cardCount: snapshots.reduce((s, x) => s + x.cardCount, 0),
    readyForCore: snapshots.some((x) => x.readyForCore),
    epics: snapshots,
    gates,
  };
  if (opts.out) {
    const outPath = path.resolve(opts.out);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    writeJsonAtomic(outPath, combined);
    combined.outputPath = path.relative(root, outPath).replace(/\\/g, '/');
  }
  return combined;
}

function parseCliArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) throw new Error(`unexpected argument: ${a}`);
    const eq = a.indexOf('=');
    const key = eq >= 0 ? a.slice(2, eq) : a.slice(2);
    if (BOOLEAN_FLAGS.has(key)) {
      opts[key] = true;
      continue;
    }
    if (!VALUE_FLAGS.has(key)) throw new Error(`unknown flag: --${key}`);
    const val = eq >= 0 ? a.slice(eq + 1) : argv[++i];
    if (val === undefined) throw new Error(`missing value for flag: --${key}`);
    opts[key] = val;
  }
  return opts;
}

function formatSummary(res) {
  if (res.multiEpic && Array.isArray(res.epics)) {
    const lines = res.epics.map((s) =>
      `precollect: ${s.outputPath} | epic="${s.epic}" | cards=${s.cardCount}/${s.volumeThreshold} | ready=${s.readyForCore} | formFindings=${s.formFindings.count}`
    );
    const gateLine = res.gates.map((g) => `${g.suite}:${g.exit_code === 0 ? 'ok' : g.findings_count}`).join(', ');
    lines.push(`gates: ${gateLine}`);
    return lines.join('\n');
  }
  const gateLine = (res.gates || []).map((g) => `${g.suite}:${g.exit_code === 0 ? 'ok' : g.findings_count}`).join(', ');
  return [
    `precollect: ${res.outputPath}`,
    `epic: ${res.epic || '(none)'} | cards: ${res.cardCount}/${res.volumeThreshold} | readyForCore: ${res.readyForCore}`,
    `formFindings: ${res.formFindings ? res.formFindings.count : 0} | gates: ${gateLine}`,
  ].join('\n');
}

async function selftest() {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
    ? process.env.FORMA_TEST_TMP
    : os.tmpdir();
  const dir = fs.mkdtempSync(path.join(base, 'core-precollect-'));
  const results = [];
  const check = (name, cond, detail) => results.push({ ok: !!cond, name, detail: detail || '' });
  const probe = (n) => ['card', String(n)].join('-');
  const today = new Date().toISOString().slice(0, 10);

  try {
    const doneDir = path.join(dir, '.devtool', 'features', 'done');
    const livingDir = path.join(dir, '.forma', 'living');
    const cfgDir = path.join(dir, 'project', 'config');
    const docsDir = path.join(dir, 'project', 'docs');
    fs.mkdirSync(doneDir, { recursive: true });
    fs.mkdirSync(livingDir, { recursive: true });
    fs.mkdirSync(cfgDir, { recursive: true });
    fs.mkdirSync(docsDir, { recursive: true });

    fs.writeFileSync(path.join(cfgDir, 'PROJECT.md'), [
      '# Synthetic project',
      '',
      '<!-- k:epics -->',
      '| Code | Epic |',
      '|---|---|',
      '| `channels` | 7. Synthetic channels |',
      '| `other` | 5. Other epic |',
      '',
      '| Threshold | Value |',
      '|---|---|',
      '| Cycle volume <!-- k:volume --> | 2 |',
      '',
    ].join('\n'));

    const c1 = probe(921) + '-clean';
    const c2 = probe(922) + '-gaps';
    const c3 = probe(923) + '-other';

    const mkCard = (id, epic, kitBody, histLines, resBody) => [
      '---',
      `id: "${id}"`,
      'status: "done"',
      'priority: "medium"',
      'assignee: "Core"',
      `epic: "${epic}"`,
      `created: "${today}T10:00:00.000Z"`,
      'labels: ["goal-alpha"]',
      '---',
      `# ${id}`,
      '',
      '## Task',
      `${id.split('-')[1]} | tooling | synthetic precollect fixture | check: true | 2 | core`,
      '',
      '## Kit',
      kitBody,
      '',
      '## History',
      ...histLines,
      '',
      '## Result',
      resBody,
      '',
    ].join('\n');

    const fullKit = [
      'Role: `run-probe`',
      'Skill: caveman',
      'Tool: node',
      'Access: local',
      'Data: card',
      'Model: internal',
    ].join('\n');

    fs.writeFileSync(path.join(doneDir, c1 + '.md'), mkCard(
      c1,
      '7. Synthetic channels',
      fullKit,
      [
        `- \`Plumb\`, ${today}: attempt, 40 tokens (cache-read unknown), 1 s, \`p-921\` — role run-probe fits.`,
        `- \`Run\`, ${today}: attempt, 200 tokens (20 cache-read), 5 s, \`r-921\` — green.`,
      ],
      'delivered clean'
    ));

    fs.writeFileSync(path.join(doneDir, c2 + '.md'), mkCard(
      c2,
      '7. Synthetic channels',
      '',
      [
        `- \`Run\`, ${today}: attempt, unknown tokens (cache-read unknown), unknown s, \`r-922\` — fallback.`,
      ],
      ''
    ));

    fs.writeFileSync(path.join(doneDir, c3 + '.md'), mkCard(
      c3,
      '5. Other epic',
      'Role: core-direct',
      [
        `- \`Core\`, ${today}: stage exec — Plumb not called — balance audit.`,
      ],
      'other epic ok'
    ));

    fs.writeFileSync(path.join(livingDir, 'plumb-events.jsonl'), [
      JSON.stringify({ ok: true, payloadBytes: 18000, truncatedRoles: 1 }),
      JSON.stringify({ ok: true, fallback: 'subq', payloadBytes: 42000, truncatedRoles: 2, broker_alert: { to: 'subq:subq-snap-1.3' } }),
      JSON.stringify({ ok: false, fallback: 'local', reason: 'scrub-refused', payloadBytes: 10000 }),
      JSON.stringify({ ok: false, event: 'preflight-skip', error: 'budget exceeded' }),
    ].join('\n') + '\n');

    // Dirty docs-privacy probe (synthetic pattern) to verify gate execution and failing_addresses.
    fs.writeFileSync(path.join(docsDir, 'leak.md'), 'token: ' + ['ghp', '_ABCDEFGHIJKLMNOPQRST123456'].join('') + '\n');

    const snap = await collectPreCore({ root: dir, epic: 'channels' });
    check('epic matched and resolved', snap.epic === '7. Synthetic channels' && snap.epicSlug === 'channels');
    check('cardCount and volume threshold', snap.cardCount === 2 && snap.volumeThreshold === 2 && snap.readyForCore === true);
    check('cards list includes codes and boardNumber 7', snap.cards.length === 2 && snap.cards[0].boardNumber === 7 && snap.cards[1].boardNumber === 7);
    check('trend plumbHealth missingOnRunRoutes mirrors n8', typeof snap.trend.n8.missingOnRunRoutes === 'number' && snap.trend.n8.missingOnRunRoutes === snap.trend.plumbHealth.missingOnRunRoutes);
    check('trend plumbTelemetry aggregated', snap.trend.plumbHealth.plumbTelemetry.totalCalls === 4
      && snap.trend.plumbHealth.plumbTelemetry.subqFallbacks === 1
      && snap.trend.plumbHealth.plumbTelemetry.localFallbacks === 1
      && snap.trend.plumbHealth.plumbTelemetry.scrubRefused === 1
      && snap.trend.plumbHealth.plumbTelemetry.preflightSkips === 1
      && snap.trend.plumbHealth.plumbTelemetry.brokerAlerts === 1
      && snap.trend.plumbHealth.plumbTelemetry.maxPayloadBytes === 42000
      && snap.trend.plumbHealth.plumbTelemetry.totalTruncatedRoles === 3);
    check('spend total and unknown tokens list', snap.spend.total.tokens === 240
      && snap.spend.cardsWithUnknownTokens.includes(c2)
      && snap.spend.cardsWithoutSpendLine.length === 0);
    check('formFindings catches emptyResult, emptyKitOnWorkRoutes, missingPlumb',
      snap.formFindings.emptyResult.includes(c2)
      && snap.formFindings.emptyKitOnWorkRoutes.includes(c2)
      && snap.formFindings.missingPlumb.includes(c2)
      && snap.formFindings.count === 3);
    const privacyGate = snap.gates.find((g) => g.suite === 'checks/docs-privacy.cjs');
    check('gates include all 3 suites in verifier shape',
      snap.gates.length === 3
      && snap.gates.every((g) => typeof g.suite === 'string' && typeof g.exit_code === 'number' && typeof g.findings_count === 'number' && Array.isArray(g.failing_addresses)));
    check('docs-privacy gate caught synthetic leak', Boolean(privacyGate && privacyGate.exit_code === 1 && privacyGate.findings_count === 1));

    const expectedFile = path.join(livingDir, 'core-precheck-channels.json');
    check('atomic output file exists and parses', fs.existsSync(expectedFile) && JSON.parse(fs.readFileSync(expectedFile, 'utf8')).cardCount === 2);

    const executorLogFile = path.join(livingDir, 'executor-runs.jsonl');
    let executorLines = [];
    if (fs.existsSync(executorLogFile)) {
      executorLines = fs.readFileSync(executorLogFile, 'utf8').split(/\r?\n/).filter((l) => l.trim().length > 0);
    }
    let firstExecutorRun = null;
    try { if (executorLines.length) firstExecutorRun = JSON.parse(executorLines[0]); } catch {}
    check('executor-runs.jsonl created with valid precheck JSON line', Boolean(
      executorLines.length === 1
      && firstExecutorRun
      && firstExecutorRun.status === 'ok'
      && firstExecutorRun.mode === 'precheck'
      && firstExecutorRun.helper === 'Executor'
    ));

    // CLI --out + --json check on epic 5 (cardsWithoutSpendLine).
    const customOut = path.join(dir, 'custom-out.json');
    const cliRes = spawnSync(
      process.execPath,
      [__filename, '--root', dir, '--epic', 'other', '--out', customOut, '--json'],
      { cwd: dir, encoding: 'utf8', windowsHide: true }
    );
    check('CLI --json --out exits 0', cliRes.status === 0, cliRes.stderr || cliRes.stdout);
    const cliJson = JSON.parse(cliRes.stdout);
    check('CLI output tracks cardsWithoutSpendLine', cliJson.cardCount === 1 && cliJson.spend.cardsWithoutSpendLine.includes(c3));
    check('CLI --out file written', fs.existsSync(customOut));

    const failed = results.filter((r) => !r.ok);
    if (failed.length) {
      console.error(`core-precollect selftest: FAIL (${failed.length})`);
      for (const f of failed) console.error('  - ' + f.name + (f.detail ? ': ' + f.detail : ''));
      return false;
    }
    console.log(`OK core-precollect selftest: ${results.length}/${results.length} checks passed.`);
    return true;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function main() {
  let opts;
  try {
    opts = parseCliArgs(process.argv.slice(2));
  } catch (e) {
    console.error('core-precollect: ' + e.message);
    return 2;
  }
  if (opts.help) {
    console.log(HELP);
    return 0;
  }
  if (opts.selftest) {
    return (await selftest()) ? 0 : 1;
  }
  try {
    const res = await collectPreCore(opts);
    process.stdout.write((opts.json ? JSON.stringify(res, null, 2) : formatSummary(res)) + '\n');
    return 0;
  } catch (e) {
    console.error('core-precollect: ' + e.message);
    return 2;
  }
}

module.exports = {
  collectPreCore,
  selftest,
  epicSlug,
  matchEpic,
  findCoreQueueCards,
  inspectCardForm,
  runGateChecks,
};

if (require.main === module) {
  main().then((code) => { process.exitCode = code; });
}
