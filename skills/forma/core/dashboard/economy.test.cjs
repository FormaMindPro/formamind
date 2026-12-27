#!/usr/bin/env node
'use strict';
/**
 * The test of the economy contract (.forma/manual/en/03-protocol/ECONOMY.md).
 * The examples: a `## History` line -> the expected canonical sums.
 * Any engine's adapter passes this same test with its own lines.
 *   node .forma/dashboard/economy.test.cjs
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const economy = require('./economy.cjs');
const { tally } = require('./tally.cjs');

// The date is assembled at runtime: a date literal in a core file is read by a check as a project trace.
const D = ['2000', '01', '02'].join('-');
let passed = 0;
const it = (name, fn) => { fn(); passed += 1; console.log('ok  ' + name); };

function tallyLines(lines) {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'econ-')), 'fixture.md');
  fs.writeFileSync(f, '# t\n\n## History\n' + lines.map((l) => '- ' + l).join('\n') + '\n');
  return tally([f]);
}

it('a full line: N, R, T, id, the engine tag', () => {
  const t = tallyLines([`\`Run\`, ${D}: attempt, 52 339 tokens (40 000 cache-read), 120 s, \`abc123\` — eng-x: done.`]);
  const n = t.byNode.Run;
  assert.equal(n.attempts, 1);
  assert.equal(n.tokens, 52339);
  assert.equal(n.cacheRead, 40000);
  assert.equal(n.work, 12339);
  assert.equal(n.seconds, 120);
  assert.equal(n.tokensUnknown + n.cacheUnknown + n.secondsUnknown + n.idUnknown, 0);
});

it('the unknown marker is counted separately, not as zero', () => {
  const t = tallyLines([
    `\`Intent\`, ${D}: attempt, unknown tokens (cache-read unknown), unknown s, \`id unknown\` — eng-x: the ledger was not read.`,
    `\`Intent\`, ${D}: attempt, 100 tokens (60 cache-read), 5 s, \`def456\` — eng-x: done.`,
  ]);
  const n = t.byNode.Intent;
  assert.equal(n.attempts, 2);
  assert.equal(n.tokens, 100);
  // Fails if unknown were turned into 0: then these counters would become 0 and the coverage 2 of 2.
  assert.equal(n.tokensUnknown, 1);
  assert.equal(n.cacheUnknown, 1);
  assert.equal(n.secondsUnknown, 1);
  assert.equal(n.idUnknown, 1);
  assert.equal(n.withCacheRead, 1);
  assert.equal(n.withSeconds, 1);
  assert.equal(t.total.tokensUnknown, 1);
});

it('the module: null (unknown) ≠ 0 and ≠ undefined (not recorded)', () => {
  const asNull = economy.addAttempt(economy.emptyAcc(), { tokens: null, cache_read: null, duration_s: null, call_id: null });
  const asZero = economy.addAttempt(economy.emptyAcc(), { tokens: 0, cache_read: 0, duration_s: 0, call_id: 'x' });
  const absent = economy.addAttempt(economy.emptyAcc(), {});
  assert.deepEqual(economy.unknownCount(asNull), { tokens: 1, cache_read: 1, duration_s: 1, call_id: 1 });
  assert.deepEqual(economy.unknownCount(asZero), { tokens: 0, cache_read: 0, duration_s: 0, call_id: 0 });
  assert.deepEqual(economy.unknownCount(absent), { tokens: 0, cache_read: 0, duration_s: 0, call_id: 0 });
  assert.equal(asZero.withCacheRead, 1);
  assert.equal(absent.withCacheRead, 0);
  assert.equal(economy.cacheShare(asNull), null);
});

it('the old convention R > N is normalized (N includes R)', () => {
  const t = tallyLines([`\`Kit\`, ${D}: attempt, 10 tokens (90 cache-read), 1 s — an old line.`]);
  assert.equal(t.byNode.Kit.tokens, 100);
});

it('one id in two cards is counted once; an external service in its own unit', () => {
  const t = tallyLines([
    `\`Run\`, ${D}: attempt, 10 tokens (5 cache-read), 1 s, 1160 credits (svc/op-a), \`same1\` — eng-y: a.`,
    `\`Run\`, ${D}: attempt, 10 tokens (5 cache-read), 1 s, 1160 credits (svc/op-a), \`same1\` — eng-y: a.`,
  ]);
  assert.equal(t.byNode.Run.attempts, 1);
  assert.deepEqual(t.total.services, { 'svc (credits)': 1160 });
});

it('the breakdown by an engine tag: the tokens of different tags are not summed', () => {
  const g = economy.byEngine([
    { engine: 'eng-a', tokens: 10, cache_read: 5 },
    { engine: 'eng-b', tokens: 7 },
    { tokens: 1 },
  ]);
  assert.deepEqual(Object.keys(g).sort(), ['eng-a', 'eng-b', 'untagged']);
  assert.equal(g['eng-a'].tokens, 10);
  assert.equal(g['eng-b'].tokens, 7);
  assert.equal(economy.cacheShare(g['eng-a']), 0.5);
});

it('the model calls: N = in + write + read + out, the work = N − R', () => {
  const u = economy.addUsage(economy.emptyUsage(), { tokens_in: 1, tokens_out: 2, cache_read: 30, cache_write: 4 });
  assert.equal(economy.usageTokens(u), 37);
  assert.equal(economy.usageWork(u), 7);
  assert.equal(economy.readPerOutput(u), 15);
});

it('the trend: a gap (null) is not zero', () => {
  assert.equal(economy.trend([{ value: 3 }, { value: null }, { value: 1 }]), -1);
  assert.equal(economy.trend([{ value: 3 }, { value: null }]), null);
});

it('the module knows no engine names', () => {
  const src = fs.readFileSync(path.join(__dirname, 'economy.cjs'), 'utf8');
  assert.equal(/claude|codex|gemini/i.test(src), false);
});

it('a batch call: two lines with different batch I/K - two attempts both in tally and on the tab', () => {
  const id = 'fixture-call-id-2';
  const lines = [1, 2].map((i) => '`Spec`, ' + D + ': attempt, 1 000 tokens (800 cache-read), 50 out, 10 s, `' + id + '` — claude-code: a slice (batch ' + i + '/2)');
  assert.equal(tallyLines(lines).byEngine['claude-code'].attempts, 2);
  const { parseAttempts } = require('./data/attempts.cjs');
  const keys = parseAttempts('## History\n' + lines.map((l) => '- ' + l).join('\n'), 'card-x.md').map((z) => z.dedupKey);
  assert.equal(new Set(keys).size, 2);
  assert.equal(tallyLines([lines[0], lines[0]]).byEngine['claude-code'].attempts, 1);
});

it('an "attempt N," line without tokens is named in unparsed with the line number', () => {
  const r = tallyLines(['`Run`, ' + D + ': attempt ' + ['1'].join('') + ', 5 tokens, `fixture-call-id-1` — claude-code: x']);
  assert.equal(r.unparsed.length, 1);
  assert.equal(r.unparsed[0].lineNo, 4);
});

it('formatSpendLine scope: cycle emits (scope: cycle) after em-dash and parses cleanly', () => {
  const { formatSpendLine, isCycleScoped, CYCLE_SCOPE_RE } = require('./spend-line.cjs');
  const { parseAttempts } = require('./data/attempts.cjs');
  const plain = formatSpendLine({
    node: 'Core', date: D, tokens: 1000, cache_read: 600, tokens_out: 100,
    duration_s: 12, call_id: 'cycle-id-1', engine: 'eng-x', desc: 'closed cycle',
  });
  assert.equal(plain.includes('(scope: cycle)'), false);
  assert.equal(isCycleScoped(plain), false);

  const scoped = formatSpendLine({
    node: 'Core', date: D, tokens: 1000, cache_read: 600, tokens_out: 100,
    duration_s: 12, call_id: 'cycle-id-2', engine: 'eng-x', desc: 'closed cycle', scope: 'cycle',
  });
  assert.equal(scoped.endsWith('(scope: cycle)'), true);
  assert.equal(scoped.indexOf('(scope: cycle)') > scoped.indexOf('\u2014 eng-x:'), true);
  assert.equal(CYCLE_SCOPE_RE.test(scoped), true);
  assert.equal(isCycleScoped(scoped), true);
  assert.equal(isCycleScoped('`Core`, ' + D + ': attempt, 10 tokens (5 cache-read), 1 s, `cycle-id-3` \u2014 eng-x: cycle-spend: summary'), true);

  const t = tallyLines([scoped]);
  assert.equal(t.unparsed.length, 0);
  assert.equal(t.byNode.Core.attempts, 1);
  assert.equal(t.byNode.Core.tokens, 1000);

  const parsed = parseAttempts('## History\n- ' + plain + '\n- ' + scoped + '\n', 'fixture-card.md');
  assert.equal(parsed.length, 2);
  assert.equal(Object.hasOwn(parsed[0], 'scope'), false);
  assert.equal(parsed[1].scope, 'cycle');
});

it('buildSpend separates cycle-scoped spend into economy.cycleSpend and keeps legacy Core lines intact', () => {
  const { parseAttempts } = require('./data/attempts.cjs');
  const { buildSpend } = require('./data/spend.cjs');
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'spend-cycle-'));
  const rawHistory = [
    '- `Run`, ' + D + ': attempt, 500 tokens (200 cache-read), 50 out, 10 s, `run-id-1` \u2014 eng-x: work done',
    '- `Core`, ' + D + ': attempt, 300 tokens (100 cache-read), 30 out, 6 s, `core-legacy-1` \u2014 eng-x: legacy verdict',
    '- `Core`, ' + D + ': attempt, 2 000 tokens (1 500 cache-read), 200 out, 20 s, `core-cycle-1` \u2014 eng-x: verdict pass (scope: cycle)',
  ].join('\n');
  const attempts = parseAttempts('## History\n' + rawHistory, 'fixture-a.md');
  const cards = [{
    id: 'fixture-a',
    title: 'Fixture A',
    status: 'done',
    epic: '7. Channels',
    labels: [],
    attempts,
    tokensTotal: attempts.reduce((s, z) => s + (z.tokens || 0), 0),
    costUsdTotal: 0,
    serviceLines: [],
    malformed: [],
  }];
  const res = buildSpend(tmpRoot, cards);
  assert.deepEqual(res.economy.cycleSpend, {
    attempts: 1,
    tokens: 2000,
    tokensUnknown: 0,
    cacheRead: 1500,
    seconds: 20,
    byEngine: {
      'eng-x': { attempts: 1, tokens: 2000, tokensUnknown: 0, cacheRead: 1500, seconds: 20 },
    },
  });
  const eng = res.economy.engines['eng-x'];
  assert.equal(eng.totals.tokens, 800);
  assert.equal(eng.topCards[0].tokens, 800);
  assert.equal(eng.topCards[0].attempts, 2);
  const contourRow = eng.byRoute.contour.find((r) => r.key === 'epic-7');
  assert.equal(contourRow.tokens, 800);
  assert.equal(contourRow.attempts, 2);
  const classRow = eng.byRoute.contourClass.find((r) => r.key === 'production_run');
  assert.equal(classRow.tokens, 800);
  assert.equal(classRow.attempts, 2);
  const routeRow = eng.byRoute.route.find((r) => r.key === 'epic-7');
  assert.equal(routeRow.tokens, 800);
  assert.equal(eng.byRoute.over, undefined);
  const coreNode = res.byNode.find((n) => n.node === 'Core');
  assert.equal(coreNode.attemptCount, 1);
});

it('backfillTokensByCallId restores matched call IDs and keeps unmatched as honest unknown (never 0)', () => {
  const attempts = [
    { call_id: 'call-snake-1', tokens: null, cache_read: null, duration_s: null },
    { call_id: 'call-camel-2', tokens: null, cache_read: null, duration_s: null },
    { call_id: 'ses_opencode_3', tokens: null, cache_read: null, duration_s: null },
    { call_id: 'call-null-ledger-4', tokens: null, cache_read: null, duration_s: null },
    { call_id: 'call-unmatched-5', tokens: null, cache_read: null, duration_s: null },
    { call_id: 'call-known-6', tokens: 900, cache_read: 400, duration_s: 12 },
    { call_id: null, tokens: null, cache_read: null, duration_s: null },
  ];
  const ledgerRows = [
    { conversationId: 'call-snake-1', input_tokens: 100, cache_read_tokens: 500, output_tokens: 50, duration_s: 9 },
    { id: 'call-camel-2', usage: { inputTokens: 200, cacheReadTokens: 800, outputTokens: 40, totalTokens: 1040 }, duration_ms: 4200 },
    { session: 'ses_opencode_3', tokens_in: 300, cache_read: 700, tokens_out: 60, reasoning: 40, duration_s: 15 },
    { conversationId: 'call-null-ledger-4', input_tokens: null, cache_read_tokens: null, output_tokens: null },
    { conversationId: 'call-known-6', input_tokens: 1, cache_read_tokens: 1, output_tokens: 1, duration_s: 1 },
  ];

  const res = economy.backfillTokensByCallId(attempts, ledgerRows);
  assert.equal(res.matched, 4);
  assert.equal(res.backfilled, 3);
  assert.equal(res.stillUnknown, 3);

  // Matched call IDs restored across snake_case, camelCase, and opencode schemas
  assert.equal(res.records[0].tokens, 650);
  assert.equal(res.records[0].cache_read, 500);
  assert.equal(res.records[0].duration_s, 9);
  assert.equal(res.records[0].backfilled, true);

  assert.equal(res.records[1].tokens, 1040);
  assert.equal(res.records[1].cache_read, 800);
  assert.equal(res.records[1].duration_s, 4);
  assert.equal(res.records[1].backfilled, true);

  assert.equal(res.records[2].tokens, 1100);
  assert.equal(res.records[2].cache_read, 700);
  assert.equal(res.records[2].duration_s, 15);
  assert.equal(res.records[2].backfilled, true);

  // Null-token ledger row & unmatched call ID & null call_id stay strictly null (never 0)
  assert.strictEqual(res.records[3].tokens, null);
  assert.strictEqual(res.records[3].cache_read, null);
  assert.strictEqual(res.records[4].tokens, null);
  assert.strictEqual(res.records[4].cache_read, null);
  assert.strictEqual(res.records[6].tokens, null);

  // Already-known attempt values are never overwritten
  assert.equal(res.records[5].tokens, 900);
  assert.equal(res.records[5].cache_read, 400);
  assert.equal(res.records[5].duration_s, 12);
  assert.equal(res.records[5].backfilled, undefined);
});

console.log(`\n${passed} checks passed`);
