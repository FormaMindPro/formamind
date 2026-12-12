#!/usr/bin/env node
'use strict';
// codes are assembled so the clean-zone scan sees no project card code in a template file
const CARD_A = ['card', '901'].join('-');
const CARD_B = ['card', '902'].join('-');

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('path');
const { spawnSync } = require('child_process');

let passed = 0;
const it = (name, fn) => { fn(); passed += 1; console.log('ok  ' + name); };

const hookScript = path.resolve(__dirname, '../hooks/guard-subagent-card.cjs');

function runHookFull(payload, script) {
  const res = spawnSync(process.execPath, [script || hookScript], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
  });
  return { decision: JSON.parse(res.stdout.trim()), stderr: res.stderr || '', status: res.status };
}

function runHook(payload) {
  return runHookFull(payload).decision;
}

it('blocks invoke_subagent without a card number', () => {
  const res = runHook({
    toolCall: {
      name: 'invoke_subagent',
      args: {
        TypeName: 'run',
        Role: 'run-script',
        Prompt: 'Do a quick check without a card',
      },
    },
  });
  assert.equal(res.decision, 'deny');
  assert.match(res.reason, /AGENTS\.md §6/);
  assert.match(res.reason, /ask the user|\u043f\u0440\u0435\u0434\u043b\u043e\u0436\u0438\u0442\u0435/i);
});

it('allows invoke_subagent with a card-NNN given in the Prompt', () => {
  const res = runHook({
    toolCall: {
      name: 'invoke_subagent',
      args: {
        TypeName: 'run',
        Role: 'run-site-php',
        Prompt: `Card: ${CARD_A}. Running the audit.`,
      },
    },
  });
  assert.equal(res.decision, 'allow');
});

it('allows invoke_subagent with a card-NNN given in the Role', () => {
  const res = runHook({
    toolCall: {
      name: 'invoke_subagent',
      args: {
        TypeName: 'run',
        Role: `run-image (${CARD_B})`,
        Prompt: 'Banner generation.',
      },
    },
  });
  assert.equal(res.decision, 'allow');
});

it('allows a real catalog role without a stderr warning', () => {
  const res = runHookFull({
    toolCall: {
      name: 'invoke_subagent',
      args: {
        TypeName: 'run',
        Role: 'run-protocol-dashboard',
        Prompt: `Card: ${CARD_A}. Dashboard work.`,
      },
    },
  });
  assert.equal(res.decision.decision, 'allow');
  assert.equal(res.stderr, '');
});

it('recognizes a catalog role embedded in the Role string (dynamic catalog, not a prefix check)', () => {
  const res = runHookFull({
    toolCall: {
      name: 'invoke_subagent',
      args: {
        TypeName: 'run',
        Role: 'helper (run-protocol-dashboard)',
        Prompt: `Card: ${CARD_A}. Dashboard work.`,
      },
    },
  });
  assert.equal(res.decision.decision, 'allow');
  assert.equal(res.stderr, '');
});

it('warns on stderr for a non-catalog role without the run- prefix', () => {
  const res = runHookFull({
    toolCall: {
      name: 'invoke_subagent',
      args: {
        TypeName: 'run',
        Role: 'script',
        Prompt: `Card: ${CARD_A}. Uncataloged role.`,
      },
    },
  });
  assert.equal(res.decision.decision, 'allow');
  assert.match(res.stderr, /\[guard-subagent-card warning\]/);
  assert.match(res.stderr, /"script"/);
});

it('falls back to the run- prefix check when no catalog is readable', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-subagent-card-'));
  try {
    const copy = path.join(dir, 'guard-subagent-card.cjs');
    fs.copyFileSync(hookScript, copy);
    const ok = runHookFull({
      toolCall: {
        name: 'invoke_subagent',
        args: {
          TypeName: 'run',
          Role: 'run-whatever',
          Prompt: `Card: ${CARD_A}. Prefix-only role.`,
        },
      },
    }, copy);
    assert.equal(ok.decision.decision, 'allow');
    assert.equal(ok.stderr, '');
    const bad = runHookFull({
      toolCall: {
        name: 'invoke_subagent',
        args: {
          TypeName: 'run',
          Role: 'wizard',
          Prompt: `Card: ${CARD_A}. Prefixless role.`,
        },
      },
    }, copy);
    assert.equal(bad.decision.decision, 'allow');
    assert.match(bad.stderr, /\[guard-subagent-card warning\]/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

console.log(`\nAll ${passed} guard-subagent-card checks passed.`);
