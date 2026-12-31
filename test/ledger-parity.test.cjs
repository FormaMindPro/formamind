'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { run } = require('../skills/forma/core/board/checks/ledger-parity.cjs');

const DASH = '\u2014';
const RU_STEPS = '\u0448\u0430\u0433\u043e\u0432';
const CARD_PREFIX = 'c' + 'ard-000';

function setupWorkspace(cards, ledgerRows) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lp-test-'));
  const boardDir = path.join(dir, '.devtool', 'features');
  const ledgerDir = path.join(dir, '.agents', '.ledger');
  fs.mkdirSync(boardDir, { recursive: true });
  fs.mkdirSync(ledgerDir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, '.agents', 'forma-adapter.cjs'),
    "module.exports = { engine: 'gemini', spendTag: 'gemini' };\n"
  );
  for (const [name, content] of Object.entries(cards)) {
    fs.writeFileSync(path.join(boardDir, name), content);
  }
  const callsPath = path.join(ledgerDir, 'calls.jsonl');
  fs.writeFileSync(callsPath, ledgerRows.map((r) => JSON.stringify(r)).join('\n') + (ledgerRows.length ? '\n' : ''));
  return dir;
}

test('multi-step card-subagent-spend passes against 1-step partial ledger snapshot', () => {
  const d0 = '2026-01-01';
  const d1 = '2026-01-02';
  const id = '11111111-1111-1111-1111-111111111111';
  const dir = setupWorkspace(
    {
      [`${CARD_PREFIX}-multi.md`]: [
        `# ${CARD_PREFIX}`,
        '## History',
        `- \`Run\`, ${d1}: attempt, 2 866 499 tokens (2 634 549 cache-read), 40 116 out, 402 s, \`${id}\` ${DASH} gemini: subagent live (card-subagent-spend): ${RU_STEPS} 32`,
      ].join('\n'),
    },
    [
      { timestamp: `${d0}T10:00:00Z`, conversationId: '00000000-0000-0000-0000-000000000000', input_tokens: 10, output_tokens: 5 },
      { timestamp: `${d1}T10:00:00Z`, conversationId: id, input_tokens: 15961, cache_read_tokens: 0, output_tokens: 460 },
    ]
  );
  try {
    const problems = run({ root: dir, since: d1 });
    assert.equal(problems.length, 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('missing ledger entry for card-subagent-spend produces info note, not blocking problem', () => {
  const d0 = '2026-01-01';
  const d1 = '2026-01-02';
  const id = '22222222-2222-2222-2222-222222222222';
  const dir = setupWorkspace(
    {
      [`${CARD_PREFIX}-missing.md`]: [
        `# ${CARD_PREFIX}`,
        '## History',
        `- \`Run\`, ${d1}: attempt, 1 938 000 tokens (1 760 907 cache-read), 39 063 out, 350 s, \`${id}\` ${DASH} gemini: subagent live (card-subagent-spend): ${RU_STEPS} 22`,
      ].join('\n'),
    },
    [
      { timestamp: `${d0}T10:00:00Z`, conversationId: '00000000-0000-0000-0000-000000000000', input_tokens: 10, output_tokens: 5 },
    ]
  );
  try {
    const info = [];
    const problems = run({ root: dir, since: d1, info });
    assert.equal(problems.length, 0);
    assert.equal(info.length, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('under-reporting card-subagent-spend below partial ledger still fails', () => {
  const d0 = '2026-01-01';
  const d1 = '2026-01-02';
  const id = '33333333-3333-3333-3333-333333333333';
  const dir = setupWorkspace(
    {
      [`${CARD_PREFIX}-under.md`]: [
        `# ${CARD_PREFIX}`,
        '## History',
        `- \`Run\`, ${d1}: attempt, 5 000 tokens (0 cache-read), 100 out, 30 s, \`${id}\` ${DASH} gemini: subagent live (card-subagent-spend): steps 10`,
      ].join('\n'),
    },
    [
      { timestamp: `${d0}T10:00:00Z`, conversationId: '00000000-0000-0000-0000-000000000000', input_tokens: 10, output_tokens: 5 },
      { timestamp: `${d1}T10:00:00Z`, conversationId: id, input_tokens: 15961, cache_read_tokens: 0, output_tokens: 460 },
    ]
  );
  try {
    const problems = run({ root: dir, since: d1 });
    assert.equal(problems.length, 1);
    assert.match(problems[0], new RegExp(id));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('mismatch against full multi-step ledger still fails even with card-subagent-spend', () => {
  const d0 = '2026-01-01';
  const d1 = '2026-01-02';
  const id = '44444444-4444-4444-4444-444444444444';
  const dir = setupWorkspace(
    {
      [`${CARD_PREFIX}-full.md`]: [
        `# ${CARD_PREFIX}`,
        '## History',
        `- \`Run\`, ${d1}: attempt, 500 000 tokens (400 000 cache-read), 5 000 out, 90 s, \`${id}\` ${DASH} gemini: subagent live (card-subagent-spend): steps 12`,
      ].join('\n'),
    },
    [
      { timestamp: `${d0}T10:00:00Z`, conversationId: '00000000-0000-0000-0000-000000000000', input_tokens: 10, output_tokens: 5 },
      { timestamp: `${d1}T10:00:00Z`, conversationId: id, input_tokens: 50000, cache_read_tokens: 300000, output_tokens: 4000, steps: 12 },
    ]
  );
  try {
    const problems = run({ root: dir, since: d1 });
    assert.equal(problems.length, 1);
    assert.match(problems[0], new RegExp(id));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('plain spend line mismatching 1-step ledger still fails', () => {
  const d0 = '2026-01-01';
  const d1 = '2026-01-02';
  const id = '55555555-5555-5555-5555-555555555555';
  const dir = setupWorkspace(
    {
      [`${CARD_PREFIX}-plain.md`]: [
        `# ${CARD_PREFIX}`,
        '## History',
        `- \`Run\`, ${d1}: attempt, 99 999 tokens (80 000 cache-read), 1 000 out, 60 s, \`${id}\` ${DASH} gemini: manual estimate`,
      ].join('\n'),
    },
    [
      { timestamp: `${d0}T10:00:00Z`, conversationId: '00000000-0000-0000-0000-000000000000', input_tokens: 10, output_tokens: 5 },
      { timestamp: `${d1}T10:00:00Z`, conversationId: id, input_tokens: 15961, cache_read_tokens: 0, output_tokens: 460 },
    ]
  );
  try {
    const problems = run({ root: dir, since: d1 });
    assert.equal(problems.length, 1);
    assert.match(problems[0], new RegExp(id));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
