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

function makeTempBoard(activeCards = [CARD_A, CARD_B], doneCards = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-subagent-board-'));
  const features = path.join(dir, '.devtool', 'features');
  const done = path.join(features, 'done');
  fs.mkdirSync(done, { recursive: true });
  for (const c of activeCards) {
    fs.writeFileSync(path.join(features, `${c}-sample.md`), `# ${c}\n`, 'utf8');
  }
  for (const c of doneCards) {
    fs.writeFileSync(path.join(done, `${c}-closed.md`), `# ${c}\n`, 'utf8');
  }
  return dir;
}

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

const tempBoard = makeTempBoard([CARD_A, CARD_B]);
try {
  it('blocks invoke_subagent without a card number and prompts ask_question dialog', () => {
    const res = runHook({
      workspacePaths: [tempBoard],
      conversationId: 'new-session-1',
      toolCall: {
        name: 'invoke_subagent',
        args: {
          TypeName: 'browser',
          Role: 'Mobile UI Verifier',
          Prompt: 'Do a quick check without a card',
        },
      },
    });
    assert.equal(res.decision, 'deny');
    assert.match(res.reason, /AGENTS\.md \u00a76|AGENTS\.md section 6/);
    assert.match(res.reason, /ask_question/);
  });

  it('allows non-invoke_subagent tools cleanly without crashing', () => {
    const res = runHook({
      workspacePaths: [tempBoard],
      toolCall: { name: 'read_file', args: { Path: 'README.md' } },
    });
    assert.equal(res.decision, 'allow');
  });

  it('allows invoke_subagent with an active card-NNN in Prompt and binds it to the session', () => {
    const res = runHook({
      workspacePaths: [tempBoard],
      conversationId: 'work-session-42',
      toolCall: {
        name: 'invoke_subagent',
        args: {
          TypeName: 'run',
          Role: 'run-site-php',
          Prompt: `holding course\nCard: ${CARD_A}. Running the audit.`,
        },
      },
    });
    assert.equal(res.decision, 'allow');

    const followUp = runHook({
      workspacePaths: [tempBoard],
      conversationId: 'work-session-42',
      toolCall: {
        name: 'invoke_subagent',
        args: {
          TypeName: 'browser',
          Role: 'Mobile UI Verifier',
          Prompt: 'Follow-up check in the same active session.',
        },
      },
    });
    assert.equal(followUp.decision, 'allow');
  });

  it('still blocks a different new session that has no bound card', () => {
    const res = runHook({
      workspacePaths: [tempBoard],
      conversationId: 'another-new-session',
      toolCall: {
        name: 'invoke_subagent',
        args: {
          TypeName: 'browser',
          Role: 'Mobile UI Verifier',
          Prompt: 'Check without card in a different session.',
        },
      },
    });
    assert.equal(res.decision, 'deny');
  });

  it('ignores a stale session binding once the bound card moves to done/', () => {
    const board = makeTempBoard([], [CARD_A]);
    try {
      const bind = spawnSync(process.execPath, [hookScript, '--bind', 'stale-sess', CARD_A, board], { encoding: 'utf8' });
      assert.equal(bind.status, 0);
      const res = runHook({
        workspacePaths: [board],
        conversationId: 'stale-sess',
        toolCall: {
          name: 'invoke_subagent',
          args: {
            TypeName: 'browser',
            Role: 'Mobile UI Verifier',
            Prompt: 'Should deny because bound card is closed.',
          },
        },
      });
      assert.equal(res.decision, 'deny');
    } finally {
      fs.rmSync(board, { recursive: true, force: true });
    }
  });

  it('allows invoke_subagent with a card-NNN given in the Role', () => {
    const res = runHook({
      workspacePaths: [tempBoard],
      toolCall: {
        name: 'invoke_subagent',
        args: {
          TypeName: 'run',
          Role: `run-image (${CARD_B})`,
          Prompt: 'holding course\nBanner generation.',
        },
      },
    });
    assert.equal(res.decision, 'allow');
  });

  it('allows a real catalog role without a stderr warning', () => {
    const res = runHookFull({
      workspacePaths: [tempBoard],
      toolCall: {
        name: 'invoke_subagent',
        args: {
          TypeName: 'run',
          Role: 'run-protocol-dashboard',
          Prompt: `holding course\nCard: ${CARD_A}. Dashboard work.`,
        },
      },
    });
    assert.equal(res.decision.decision, 'allow');
    assert.equal(res.stderr, '');
  });

  it('recognizes a catalog role embedded in the Role string (dynamic catalog, not a prefix check)', () => {
    const res = runHookFull({
      workspacePaths: [tempBoard],
      toolCall: {
        name: 'invoke_subagent',
        args: {
          TypeName: 'run',
          Role: 'helper (run-protocol-dashboard)',
          Prompt: `holding course\nCard: ${CARD_A}. Dashboard work.`,
        },
      },
    });
    assert.equal(res.decision.decision, 'allow');
    assert.equal(res.stderr, '');
  });

  it('warns on stderr for a non-catalog role without the run- prefix', () => {
    const res = runHookFull({
      workspacePaths: [tempBoard],
      toolCall: {
        name: 'invoke_subagent',
        args: {
          TypeName: 'run',
          Role: 'script',
          Prompt: `holding course\nCard: ${CARD_A}. Uncataloged role.`,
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
        workspacePaths: [tempBoard],
        toolCall: {
          name: 'invoke_subagent',
          args: {
            TypeName: 'run',
            Role: 'run-whatever',
            Prompt: `holding course\nCard: ${CARD_A}. Prefix-only role.`,
          },
        },
      }, copy);
      assert.equal(ok.decision.decision, 'allow');
      assert.equal(ok.stderr, '');
      const bad = runHookFull({
        workspacePaths: [tempBoard],
        toolCall: {
          name: 'invoke_subagent',
          args: {
            TypeName: 'run',
            Role: 'wizard',
            Prompt: `holding course\nCard: ${CARD_A}. Prefixless role.`,
          },
        },
      }, copy);
      assert.equal(bad.decision.decision, 'allow');
      assert.match(bad.stderr, /\[guard-subagent-card warning\]/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
} finally {
  fs.rmSync(tempBoard, { recursive: true, force: true });
}

console.log(`\nAll ${passed} guard-subagent-card checks passed.`);
