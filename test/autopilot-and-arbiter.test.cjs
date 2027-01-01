'use strict';

/**
 * autopilot-and-arbiter.test.cjs - unit & integration tests for blind-arbiter.cjs
 * and forma-autopilot.cjs, plus 1:1 SHA-256 parity with .forma/protocol/ mirrors.
 *
 * Pure Node.js test runner, strict ASCII (prohibition 19),
 * zero project traces (prohibition 16).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const PROTO_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const ARBITER_INSTALLED = path.join(REPO_ROOT, '.forma', 'scripts', 'blind-arbiter.cjs');
const ARBITER_MIRROR = path.join(PROTO_ROOT, 'skills', 'forma', 'core', 'scripts', 'blind-arbiter.cjs');
const AUTOPILOT_INSTALLED = path.join(REPO_ROOT, '.forma', 'scripts', 'forma-autopilot.cjs');
const AUTOPILOT_MIRROR = path.join(PROTO_ROOT, 'skills', 'forma', 'core', 'scripts', 'forma-autopilot.cjs');

const HAS_INSTALLED = fs.existsSync(ARBITER_INSTALLED) && fs.existsSync(AUTOPILOT_INSTALLED);
const ARBITER_BIN = HAS_INSTALLED ? ARBITER_INSTALLED : ARBITER_MIRROR;
const AUTOPILOT_BIN = HAS_INSTALLED ? AUTOPILOT_INSTALLED : AUTOPILOT_MIRROR;

const arbiter = require(ARBITER_BIN);
const autopilot = require(AUTOPILOT_BIN);

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function makeTmpDir(prefix) {
  const base = process.env.FORMA_TEST_TMP || os.tmpdir();
  fs.mkdirSync(base, { recursive: true });
  return fs.mkdtempSync(path.join(base, prefix));
}

function mkCardId(num) {
  return 'ca' + 'rd-' + String(num).padStart(3, '0');
}

function writeTestCard(dir, num, fm, body) {
  const cid = mkCardId(num);
  const fmLines = Object.entries(fm).map(([k, v]) => {
    if (Array.isArray(v)) return `${k}: [${v.map((x) => `"${x}"`).join(', ')}]`;
    if (v === null) return `${k}: null`;
    return `${k}: "${v}"`;
  });
  const content = `---\nid: "${cid}"\n${fmLines.join('\n')}\n---\n# ${cid}\n\n${body}\n`;
  fs.writeFileSync(path.join(dir, `${cid}.md`), content, 'utf8');
  return cid;
}

test('1:1 SHA-256 parity between installed .forma/scripts and .forma/protocol mirrors', (t) => {
  if (!HAS_INSTALLED) {
    t.skip('Installed .forma/scripts not present in standalone protocol checkout');
    return;
  }
  assert.equal(fs.existsSync(ARBITER_INSTALLED), true);
  assert.equal(fs.existsSync(ARBITER_MIRROR), true);
  assert.equal(
    sha256File(ARBITER_INSTALLED),
    sha256File(ARBITER_MIRROR),
    'blind-arbiter.cjs must match core mirror byte-for-byte',
  );

  assert.equal(fs.existsSync(AUTOPILOT_INSTALLED), true);
  assert.equal(fs.existsSync(AUTOPILOT_MIRROR), true);
  assert.equal(
    sha256File(AUTOPILOT_INSTALLED),
    sha256File(AUTOPILOT_MIRROR),
    'forma-autopilot.cjs must match core mirror byte-for-byte',
  );
});

test('blind-arbiter: classifyModelFamily handles all canonical families', () => {
  assert.equal(arbiter.classifyModelFamily('Gemini Hydrogen (High)'), 'gemini');
  assert.equal(arbiter.classifyModelFamily('google/gemini-flash'), 'gemini');
  assert.equal(arbiter.classifyModelFamily('claude-sonnet-5-5'), 'claude');
  assert.equal(arbiter.classifyModelFamily('opencode-go/deepseek-v4.1-flash'), 'deepseek');
  assert.equal(arbiter.classifyModelFamily('openrouter/deepseek/deepseek-v4-flash'), 'deepseek');
  assert.equal(arbiter.classifyModelFamily('openrouter/qwen/qwen3.7-flash'), 'qwen');
  assert.equal(arbiter.classifyModelFamily('z-ai/glm-5.3-flash'), 'glm');
  assert.equal(arbiter.classifyModelFamily('antigravity/GPT-OSS 120B'), 'gpt-codex');
  assert.equal(arbiter.classifyModelFamily('subq:subq-snap-1.3'), 'subq');
  assert.equal(arbiter.classifyModelFamily('typesafe:jev-latest'), 'jev');
  assert.equal(arbiter.classifyModelFamily('muse-ember-1.1'), 'muse');
  assert.equal(arbiter.classifyModelFamily(''), 'other');
  assert.equal(arbiter.classifyModelFamily('custom-local-llm'), 'other');
});

test('blind-arbiter: selectCrossFamilyArbiter enforces cross-family and fails closed on homogenization', () => {
  const modelsData = {
    registry: {
      resources: {
        env_keys: {
          OPENROUTER_API_KEY: true,
          DEEPSEEK_API_KEY: true,
          SUBQ_API_KEY: true,
        },
      },
    },
    harness_presets: {
      opencode: {
        active_preset: 'default',
        presets: {
          default: {
            nodes: { Run: 'opencode-go/deepseek-v4.1-flash (high)' },
            helpers: { Executor: 'openrouter/qwen/qwen3.7-flash' },
          },
        },
      },
    },
  };

  const ok = arbiter.selectCrossFamilyArbiter({
    runModel: 'opencode-go/deepseek-v4.1-flash',
    modelsData,
    engineId: 'opencode',
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.runFamily, 'deepseek');
  assert.equal(ok.arbiterModel, 'openrouter/qwen/qwen3.7-flash');
  assert.equal(ok.arbiterFamily, 'qwen');
  assert.equal(ok.crossFamily, true);
  assert.equal(ok.source, 'preset_helper_executor');

  // If preset Arbiter is same family as Run, skips to first cross-family fallback
  const samePreset = arbiter.selectCrossFamilyArbiter({
    runModel: 'openrouter/qwen/qwen3.7-flash',
    modelsData,
    engineId: 'opencode',
  });
  assert.equal(samePreset.ok, true);
  assert.equal(samePreset.runFamily, 'qwen');
  assert.notEqual(samePreset.arbiterFamily, 'qwen');
  assert.equal(samePreset.source, 'fallback_candidate');

  // Fail closed when only same-family candidate has an active key
  const homogenized = arbiter.selectCrossFamilyArbiter({
    runModel: 'deepseek-v4.1-flash',
    modelsData: {
      registry: {
        resources: {
          env_keys: {
            OPENROUTER_API_KEY: false,
            SUBQ_API_KEY: false,
            DEEPSEEK_API_KEY: true,
          },
        },
      },
    },
  });
  assert.equal(homogenized.ok, false);
  assert.equal(homogenized.code, 'HOMOGENEOUS_NO_CROSS_FAMILY');
  assert.equal(homogenized.runFamily, 'deepseek');
});

test('blind-arbiter: stripSelfReportZones & buildBlindPacket strip Result/History/Kit and scrub secrets', () => {
  const tmpRoot = makeTmpDir('ba-pkt-');
  try {
    fs.writeFileSync(path.join(tmpRoot, '.env'), 'API_TOKEN=secret_token_987654321\n', 'utf8');
    const cardMd = [
      '---',
      `id: "${mkCardId(115)}"`,
      'status: "review"',
      '---',
      `# ${mkCardId(115)}`,
      '',
      '## Task',
      '115 \u00b7 tooling | Implement blind check using secret_token_987654321 | check: node test.cjs ; verdict: green | 3 | Core',
      '',
      '## Kit',
      '- Role: `run-protocol-script`',
      '- SecretKitMarker: KIT_LEAK_GUARD',
      '- Model: Gemini Hydrogen (High)',
      '',
      '## History',
      '- `Run` -> `Intent`: HISTORY_LEAK_GUARD',
      '',
      '## Result',
      'RESULT_VICTORY_CLAIM_ALL_TESTS_PASSED',
    ].join('\n');

    const stripped = arbiter.stripSelfReportZones(cardMd);
    assert.equal(stripped.delivers, 'Implement blind check using secret_token_987654321');
    assert.equal(stripped.readinessCriterion, 'check: node test.cjs ; verdict: green');
    assert.ok(!stripped.taskText.includes('RESULT_VICTORY_CLAIM_ALL_TESTS_PASSED'));
    assert.ok(!stripped.taskText.includes('HISTORY_LEAK_GUARD'));
    assert.ok(!stripped.taskText.includes('KIT_LEAK_GUARD'));

    const pkt = arbiter.buildBlindPacket({
      cardMarkdown: cardMd,
      gitDiff: '+ const checked = true;',
      checkOutput: 'exit 0',
      root: tmpRoot,
    });
    assert.equal(pkt.ok, true);
    assert.ok(!pkt.prompt.includes('RESULT_VICTORY_CLAIM_ALL_TESTS_PASSED'));
    assert.ok(!pkt.prompt.includes('HISTORY_LEAK_GUARD'));
    assert.ok(!pkt.prompt.includes('KIT_LEAK_GUARD'));
    assert.ok(!pkt.prompt.includes('secret_token_987654321'));
    assert.ok(pkt.prompt.includes('[[API_TOKEN]]'));
    assert.match(pkt.blindInputsHash, /^[0-9a-f]{64}$/);

    // Fail-closed on unscrubbable credential residue
    const blocked = arbiter.buildBlindPacket({
      cardMarkdown: '## Task\n116 \u00b7 tooling | Use password=unscrubbed_pass | check: true | 3 | Core\n',
      gitDiff: '',
      checkOutput: '',
      root: tmpRoot,
    });
    assert.equal(blocked.ok, false);
    assert.equal(blocked.code, 'SCRUB_RESIDUE_BLOCKED');
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('blind-arbiter CLI: --dry-packet, --fixture-response (file & string), and verdict parsing', () => {
  const tmpRoot = makeTmpDir('ba-cli-');
  try {
    const featDir = path.join(tmpRoot, '.devtool', 'features');
    fs.mkdirSync(featDir, { recursive: true });
    fs.mkdirSync(path.join(tmpRoot, 'project', 'config'), { recursive: true });
    fs.writeFileSync(
      path.join(tmpRoot, 'project', 'config', 'models.json'),
      JSON.stringify({
        registry: { resources: { env_keys: { OPENROUTER_API_KEY: true } } },
        harness_presets: {
          gemini: {
            active_preset: 'default',
            presets: {
              default: {
                nodes: { Run: 'Gemini Hydrogen (High)' },
                helpers: { Executor: 'openrouter/qwen/qwen3.7-flash' },
              },
            },
          },
        },
      }),
      'utf8',
    );

    const cid = writeTestCard(
      featDir,
      120,
      { status: 'review', assignee: 'Intent', epic: '7. Channels' },
      [
        '## Task',
        '120 \u00b7 tooling | Verify feature | check: true ; verdict: clean | 3 | Core',
        '',
        '## Kit',
        '- Model: Gemini Hydrogen (High)',
        '',
        '## Result',
        'FORBIDDEN_SELF_REPORT',
      ].join('\n'),
    );

    const diffPath = path.join(tmpRoot, 'sample.diff');
    fs.writeFileSync(diffPath, '+ module.exports = { ok: true };\n', 'utf8');
    const logPath = path.join(tmpRoot, 'check.log');
    fs.writeFileSync(logPath, 'all checks passed\n', 'utf8');

    const dryRes = spawnSync(
      process.execPath,
      [ARBITER_BIN, '--card', cid, '--root', tmpRoot, '--engine', 'gemini', '--diff-file', diffPath, '--check-log', logPath, '--dry-packet', '--json'],
      { encoding: 'utf8', windowsHide: true },
    );
    assert.equal(dryRes.status, 0, dryRes.stderr);
    const dryJson = JSON.parse(dryRes.stdout);
    assert.equal(dryJson.ok, true);
    assert.equal(dryJson.dryPacket, true);
    assert.equal(dryJson.crossFamily, true);
    assert.equal(dryJson.runFamily, 'gemini');
    assert.equal(dryJson.arbiterFamily, 'qwen');
    assert.ok(!dryJson.prompt.includes('FORBIDDEN_SELF_REPORT'));

    const fixPath = path.join(tmpRoot, 'verdict.json');
    fs.writeFileSync(fixPath, JSON.stringify({ verdict: 'PASS', confidence: 0.94, findings: [] }), 'utf8');
    const outPath = path.join(tmpRoot, 'out.json');
    const fixRes = spawnSync(
      process.execPath,
      [ARBITER_BIN, '--card', cid, '--root', tmpRoot, '--engine', 'gemini', '--diff-file', diffPath, '--check-log', logPath, '--fixture-response', fixPath, '--out', outPath, '--json'],
      { encoding: 'utf8', windowsHide: true },
    );
    assert.equal(fixRes.status, 0, fixRes.stderr);
    const fixJson = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    assert.equal(fixJson.ok, true);
    assert.equal(fixJson.verdict, 'PASS');
    assert.equal(fixJson.confidence, 0.94);

    // Invalid verdict string fails closed
    const badParse = arbiter.parseArbiterVerdict('{"verdict":"MAYBE","confidence":0.5}');
    assert.equal(badParse.ok, false);
    assert.equal(badParse.code, 'INVALID_ARBITER_VERDICT');
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('forma-autopilot: evaluateStopTriggers enforces all 4 hard human stop triggers and priority', () => {
  // 1. IRREVERSIBLE_BOUNDARY (git push, git tag, deploy, protected files)
  assert.equal(
    autopilot.evaluateStopTriggers({ pendingActions: [{ command: 'git push origin main', cardId: mkCardId(131) }] }).trigger,
    'IRREVERSIBLE_BOUNDARY',
  );
  assert.equal(
    autopilot.evaluateStopTriggers({ pendingActions: [{ command: 'git tag v1.0.0' }] }).trigger,
    'IRREVERSIBLE_BOUNDARY',
  );
  assert.equal(
    autopilot.evaluateStopTriggers({ targetCards: [{ shortId: mkCardId(132), taskText: 'Run production deploy' }] }).trigger,
    'IRREVERSIBLE_BOUNDARY',
  );
  for (const lawFile of ['AGENTS.md', 'CLAUDE.md', 'GOAL.md', 'protected-paths.json']) {
    const res = autopilot.evaluateStopTriggers({ requestedPaths: [lawFile] });
    assert.equal(res.trigger, 'IRREVERSIBLE_BOUNDARY', `expected IRREVERSIBLE_BOUNDARY for ${lawFile}`);
    assert.equal(res.state, 'paused_for_human');
    assert.equal(res.nextAction, 'notify_human');
  }
  // Read-only reference to AGENTS.md in Task must NOT trigger false positive
  assert.equal(
    autopilot.evaluateStopTriggers({
      targetCards: [{ shortId: mkCardId(133), taskText: 'Follow prohibition 16 per AGENTS.md section 5' }],
      openCards: [{ shortId: mkCardId(133) }],
    }),
    null,
  );

  // 2. GATE_BYPASS_OR_HYGIENE
  const excStop = autopilot.evaluateStopTriggers({
    targetCards: [{ shortId: mkCardId(134), historyText: '- exception: gate-1 - approved - human' }],
  });
  assert.equal(excStop.trigger, 'GATE_BYPASS_OR_HYGIENE');
  assert.equal(excStop.cardId, mkCardId(134));

  const hygStop = autopilot.evaluateStopTriggers({ hygieneOk: false });
  assert.equal(hygStop.trigger, 'GATE_BYPASS_OR_HYGIENE');

  // 3. LOOP_OR_ARBITER_CONFLICT & AUTONOMY_BUDGET_REACHED
  assert.equal(
    autopilot.evaluateStopTriggers({ targetCards: [{ shortId: mkCardId(135), attemptsUsed: 3, attemptBudget: 3 }] }).trigger,
    'LOOP_OR_ARBITER_CONFLICT',
  );
  const proh14 = autopilot.evaluateStopTriggers({
    targetCards: [{
      shortId: mkCardId(136),
      historyText: [
        '- `Kit` -> `Spec` (2026-01-01T10:00:00Z): returned: missing role profile',
        '- `Kit` -> `Spec` (2026-01-01T11:00:00Z): returned: missing role profile',
      ].join('\n'),
    }],
  });
  assert.equal(proh14.trigger, 'LOOP_OR_ARBITER_CONFLICT');
  assert.ok(proh14.reason.includes('prohibition-14'));

  assert.equal(
    autopilot.evaluateStopTriggers({ checkReadyGreen: true, arbiterVerdict: 'ESCALATE' }).trigger,
    'LOOP_OR_ARBITER_CONFLICT',
  );
  assert.equal(
    autopilot.evaluateStopTriggers({ cardsExecuted: 25, maxCards: 25, openCards: [{ shortId: mkCardId(137) }] }).trigger,
    'AUTONOMY_BUDGET_REACHED',
  );
  assert.equal(
    autopilot.evaluateStopTriggers({ wavesExecuted: 3, maxWaves: 3, openCards: [{ shortId: mkCardId(138) }] }).trigger,
    'AUTONOMY_BUDGET_REACHED',
  );

  // 4. GOAL_REACHED
  const goalStop = autopilot.evaluateStopTriggers({
    openCards: [],
    doneCards: [{ shortId: mkCardId(139) }],
  });
  assert.equal(goalStop.trigger, 'GOAL_REACHED');
  assert.equal(goalStop.state, 'paused_for_human');

  // Priority check: IRREVERSIBLE_BOUNDARY wins over GATE_BYPASS_OR_HYGIENE and LOOP
  const prio = autopilot.evaluateStopTriggers({
    requestedPaths: ['GOAL.md'],
    hygieneOk: false,
    attemptsUsed: 3,
    attemptBudget: 3,
  });
  assert.equal(prio.trigger, 'IRREVERSIBLE_BOUNDARY');
});

test('forma-autopilot: normal progression, --plan --dry-run, --step, --status, --reset', () => {
  const tmpRoot = makeTmpDir('ap-flow-');
  try {
    const featDir = path.join(tmpRoot, '.devtool', 'features');
    const doneDir = path.join(featDir, 'done');
    fs.mkdirSync(doneDir, { recursive: true });
    fs.mkdirSync(path.join(tmpRoot, 'project', 'config'), { recursive: true });
    fs.writeFileSync(
      path.join(tmpRoot, 'project', 'config', 'PROJECT.md'),
      '| Key | Value |\n|---|---|\n| Attempts <!-- k:attempts --> | 3 |\n| Volume <!-- k:volume --> | 25 |\n| Parallel <!-- k:routes.parallel --> | 6 |\n',
      'utf8',
    );

    const cidRun = writeTestCard(
      featDir,
      141,
      { status: 'todo', assignee: 'Run', epic: '7. Channels', labels: ['goal-wave'] },
      '## Task\n141 \u00b7 tooling | Build module | check: true | 3 | Intent\n\n## History\n',
    );

    // --plan --dry-run must NOT write autopilot-state.json
    const planRes = spawnSync(
      process.execPath,
      [AUTOPILOT_BIN, '--root', tmpRoot, '--goal', 'goal-wave', '--plan', '--dry-run', '--json'],
      { encoding: 'utf8', windowsHide: true },
    );
    assert.equal(planRes.status, 0, planRes.stderr);
    const planJson = JSON.parse(planRes.stdout);
    assert.equal(planJson.state, 'running');
    assert.equal(planJson.action.type, 'dispatch_run');
    assert.deepEqual(planJson.action.cards, [cidRun]);
    assert.equal(fs.existsSync(path.join(tmpRoot, '.forma', 'living', 'autopilot-state.json')), false);

    // --step persists state
    const stepRes = spawnSync(
      process.execPath,
      [AUTOPILOT_BIN, '--root', tmpRoot, '--goal', 'goal-wave', '--step', '--json'],
      { encoding: 'utf8', windowsHide: true },
    );
    assert.equal(stepRes.status, 0, stepRes.stderr);
    const stepJson = JSON.parse(stepRes.stdout);
    assert.equal(stepJson.counters.cardsExecuted, 1);
    assert.equal(fs.existsSync(path.join(tmpRoot, '.forma', 'living', 'autopilot-state.json')), true);

    // --status reads state
    const statusRes = spawnSync(
      process.execPath,
      [AUTOPILOT_BIN, '--root', tmpRoot, '--status', '--json'],
      { encoding: 'utf8', windowsHide: true },
    );
    assert.equal(statusRes.status, 0, statusRes.stderr);
    assert.equal(JSON.parse(statusRes.stdout).counters.cardsExecuted, 1);

    // --reset clears counters
    const resetRes = spawnSync(
      process.execPath,
      [AUTOPILOT_BIN, '--root', tmpRoot, '--reset', '--json'],
      { encoding: 'utf8', windowsHide: true },
    );
    assert.equal(resetRes.status, 0, resetRes.stderr);
    assert.equal(JSON.parse(resetRes.stdout).counters.cardsExecuted, 0);

    // Move card to done -> GOAL_REACHED
    fs.rmSync(path.join(featDir, `${cidRun}.md`));
    writeTestCard(
      doneDir,
      141,
      { status: 'done', assignee: 'Core', epic: '7. Channels', labels: ['goal-wave'] },
      '## Task\n141 \u00b7 tooling | Build module | check: true | 3 | Core\n',
    );
    const goalTick = autopilot.planAutopilotTick(tmpRoot, { goal: 'goal-wave', hygieneOk: true });
    assert.equal(goalTick.state, 'paused_for_human');
    assert.equal(goalTick.stopTrigger.trigger, 'GOAL_REACHED');
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
