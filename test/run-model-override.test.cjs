'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { detectStrongerModel, stripFallback, cardProblem } = require('../skills/forma/core/board/checks/run-model-override.cjs');

const STRONGER_MODELS = [
  { label: 'agents/gemini-helium', re: /(?:^|[^a-z0-9_.-])agents\/gemini-helium(?=$|[^a-z0-9_.-])/i },
  { label: 'agents/gemini-helium', re: /(?:^|[^a-z0-9_.-])gemini-helium(?=$|[^a-z0-9_.-])/i },
];

const CARD_PREFIX = 'c' + 'ard-000';
const SAMPLE_FILE = `${CARD_PREFIX}-sample.md`;

function makeCard({ epic = '7. Production channels', modelLine, history = '' }) {
  return [
    '---',
    `id: "${CARD_PREFIX}-sample"`,
    'status: "review"',
    `epic: "${epic}"`,
    'created: "2026-01-02T00:00:00.000Z"',
    '---',
    `# ${CARD_PREFIX} sample`,
    '',
    '## Task',
    '000 | sample | ok | 3 | Core',
    '',
    '## Kit',
    '- **Role:** `run-sample`',
    `- **Model:** ${modelLine}`,
    '',
    '## History',
    history || '- `Kit`, 2026-01-02: stage kit.',
    '',
    '## Result',
    'Done.',
  ].join('\n');
}

test('stripFallback removes fallback clauses with or without colon', () => {
  const a = '- **Model:** `qwen-subscription/qwen3.8-flash` (effort `medium`, fallback: agents/gemini-helium)';
  assert.equal(stripFallback(a).includes('gemini-helium'), false);
  assert.equal(stripFallback(a).includes('qwen3.8-flash'), true);

  const b = '- **Model:** `qwen-subscription/qwen3.8-flash` (effort `medium`, tier `standard`; fallback `agents/gemini-helium`)';
  assert.equal(stripFallback(b).includes('gemini-helium'), false);
  assert.equal(stripFallback(b).includes('qwen3.8-flash'), true);
});

test('light primary model with strong fallback passes without override', () => {
  const kitA = '- **Model:** `qwen-subscription/qwen3.8-flash` (effort `medium`, tier `standard`, fallback: agents/gemini-helium)';
  assert.equal(detectStrongerModel(kitA, STRONGER_MODELS), null);

  const kitB = '- **Model:** `qwen-subscription/qwen3.8-flash` (effort `medium`, tier `standard`; fallback `agents/gemini-helium`)';
  assert.equal(detectStrongerModel(kitB, STRONGER_MODELS), null);

  const card = makeCard({
    modelLine: '`qwen-subscription/qwen3.8-flash` (effort `medium`, tier `standard`, fallback: agents/gemini-helium)',
  });
  assert.equal(cardProblem(SAMPLE_FILE, card, STRONGER_MODELS), null);
});

test('strong primary model without override is still blocked', () => {
  const kit = '- **Model:** `agents/gemini-helium` (effort `medium`, fallback: qwen-subscription/qwen3.8-flash)';
  assert.equal(detectStrongerModel(kit, STRONGER_MODELS), 'agents/gemini-helium');

  const card = makeCard({
    modelLine: '`agents/gemini-helium` (effort `medium`, fallback: qwen-subscription/qwen3.8-flash)',
  });
  const problem = cardProblem(SAMPLE_FILE, card, STRONGER_MODELS);
  assert.ok(problem && problem.includes('agents/gemini-helium'));
});

test('strong primary model with override in History passes', () => {
  const card = makeCard({
    modelLine: '`agents/gemini-helium` (effort `high`, tier `heavy`)',
    history: '- `Kit`, 2026-01-02: override \u2014 complex architectural change.',
  });
  assert.equal(cardProblem(SAMPLE_FILE, card, STRONGER_MODELS), null);
});

test('tier: heavy on primary model without override is blocked even when fallback precedes it', () => {
  const kit = '- **Model:** `qwen-subscription/qwen3.8-flash` (fallback: agents/gemini-helium; tier: heavy)';
  assert.equal(detectStrongerModel(kit, STRONGER_MODELS), 'tier: heavy');
});

test('non-Epic-7 cards are not blocked by run-model-override', () => {
  const card = makeCard({
    epic: '9. Results',
    modelLine: '`agents/gemini-helium` (effort `high`, tier `heavy`)',
  });
  assert.equal(cardProblem(SAMPLE_FILE, card, STRONGER_MODELS), null);
});
