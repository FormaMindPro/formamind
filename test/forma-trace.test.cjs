'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PROTO = path.resolve(__dirname, '..');
const CORE = path.join(PROTO, 'skills', 'forma', 'core');
const TRACE_SCRIPT = path.join(CORE, 'scripts', 'forma-trace.cjs');
const PROMPT_SCRIPT = path.join(CORE, 'scripts', 'dispatch-prompt.cjs');
const SYNC_MODELS_SCRIPT = path.join(CORE, 'scripts', 'sync-node-models.cjs');

const formaTrace = require(TRACE_SCRIPT);
const dispatchPrompt = require(PROMPT_SCRIPT);

function tempBase() {
  const env = process.env.FORMA_TEST_TMP;
  try {
    if (env && fs.statSync(env).isDirectory()) return env;
  } catch { /* fall through */ }
  return os.tmpdir();
}

function sha256(file) {
  const buf = fs.readFileSync(file);
  const norm = buf.includes(13) ? Buffer.from(buf.toString('latin1').replace(/\r\n/g, '\n'), 'latin1') : buf;
  return crypto.createHash('sha256').update(norm).digest('hex');
}

test('1:1 SHA-256 parity with host .forma/scripts/forma-trace.cjs when present', () => {
  const hostRoot = path.resolve(PROTO, '..', '..');
  const hostScript = path.join(hostRoot, '.forma', 'scripts', 'forma-trace.cjs');
  if (!fs.existsSync(hostScript)) return;
  assert.equal(sha256(TRACE_SCRIPT), sha256(hostScript));
});

test('--on / --status / --off lifecycle and scope matching (all, cycle, wave-3, card-001)', () => {
  const dir = fs.mkdtempSync(path.join(tempBase(), 'forma-trace-t1-'));
  try {
    const run = (args) => spawnSync(process.execPath, [TRACE_SCRIPT].concat(args), { encoding: 'utf8', windowsHide: true });

    let res = run(['--on', '--scope', 'all', '--run-id', 'r1', '--engine', 'gemini', '--root', dir, '--json']);
    assert.equal(res.status, 0, res.stderr);
    assert.equal(JSON.parse(res.stdout).enabled, true);
    assert.equal(formaTrace.isTraceActive(dir, { card: 'card-001' }), true);

    res = run(['--on', '--scope', 'cycle', '--run-id', 'r2', '--root', dir, '--json']);
    assert.equal(res.status, 0, res.stderr);
    assert.equal(formaTrace.isTraceActive(dir, { card: 'card-009' }), true);

    res = run(['--on', '--scope', 'wave-3', '--run-id', 'r3', '--root', dir, '--json']);
    assert.equal(res.status, 0, res.stderr);
    const waveCard = path.join(dir, '.devtool', 'features', 'card-004-wave.md');
    fs.mkdirSync(path.dirname(waveCard), { recursive: true });
    fs.writeFileSync(waveCard, '---\nid: "card-004"\nlabels: ["wave-3"]\n---\n# c4\n', 'utf8');
    assert.equal(formaTrace.isTraceActive(dir, { card: waveCard }), true);
    assert.equal(formaTrace.isTraceActive(dir, { wave: 'wave-2' }), false);

    res = run(['--on', '--scope', 'card-001', '--run-id', 'r4', '--root', dir, '--json']);
    assert.equal(res.status, 0, res.stderr);
    assert.equal(formaTrace.isTraceActive(dir, { card: 'card-001' }), true);
    assert.equal(formaTrace.isTraceActive(dir, { card: 'card-002' }), false);

    res = run(['--status', '--root', dir, '--json']);
    assert.equal(res.status, 0, res.stderr);
    const st = JSON.parse(res.stdout);
    assert.equal(st.enabled, true);
    assert.equal(st.scope, 'card-001');

    res = run(['--off', '--root', dir, '--json']);
    assert.equal(res.status, 0, res.stderr);
    assert.equal(JSON.parse(res.stdout).enabled, false);
    assert.equal(formaTrace.isTraceActive(dir, { card: 'card-001' }), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('dispatch-prompt.cjs unchanged when trace off, appends [FORMA_TRACE] and keeps line 1 marker when on', () => {
  const dir = fs.mkdtempSync(path.join(tempBase(), 'forma-trace-t2-'));
  try {
    const cardPath = path.join(dir, '.devtool', 'features', 'card-001-prompt.md');
    fs.mkdirSync(path.dirname(cardPath), { recursive: true });
    fs.writeFileSync(cardPath, '---\nid: "card-001"\nstatus: "in-progress"\nassignee: "Run"\n---\n# c1\n\n## Task\n001 \u00b7 work | Demo | check: echo ok | 3 | done\n\n## Kit\n- Role: x\n\n## Result\n', 'utf8');

    const offRes = dispatchPrompt.build({ node: 'Run', card: cardPath, marker: 'holding course', root: dir });
    assert.ok(offRes.prompt);
    assert.ok(!offRes.prompt.includes('[FORMA_TRACE]'));

    spawnSync(process.execPath, [TRACE_SCRIPT, '--on', '--scope', 'all', '--run-id', 'r-prompt', '--root', dir], { encoding: 'utf8', windowsHide: true });
    const onRes = dispatchPrompt.build({ node: 'Run', card: cardPath, marker: 'holding course', root: dir });
    assert.ok(onRes.prompt);
    assert.equal(onRes.prompt.split('\n')[0], 'holding course');
    assert.ok(onRes.prompt.includes('[FORMA_TRACE]'));

    // Byte-for-byte identical when trace is explicitly disabled
    const forcedOff = dispatchPrompt.build({ node: 'Run', card: cardPath, marker: 'holding course', root: dir, trace: false });
    assert.equal(forcedOff.prompt, offRes.prompt);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('--record parses node [FORMA_TRACE], helper _trace, guard-events.jsonl, and --report renders markdown', () => {
  const dir = fs.mkdtempSync(path.join(tempBase(), 'forma-trace-t3-'));
  try {
    const run = (args) => spawnSync(process.execPath, [TRACE_SCRIPT].concat(args), { encoding: 'utf8', windowsHide: true });
    fs.mkdirSync(path.join(dir, '.forma', 'living'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, '.forma', 'living', 'guard-events.jsonl'),
      JSON.stringify({ ts: new Date().toISOString(), guard_id: 'guard-delete', action: 'block', card: 'card-005' }) + '\n',
      'utf8'
    );

    const rNode = run([
      '--record', '--node', 'Run', '--card', 'card-005', '--trace-id', 't-rep',
      '--engine', 'gemini', '--model', 'agents/gemini-hydrogen',
      '--response', 'Done.\n[FORMA_TRACE] {"clarity":3,"guessed":["missing path"],"mismatch":[],"env_gap":["none"],"fix_at":"run.md:1"}',
      '--root', dir, '--json',
    ]);
    assert.equal(rNode.status, 0, rNode.stderr);
    const jNode = JSON.parse(rNode.stdout);
    assert.equal(jNode.entry.clarity, 3);
    assert.equal(jNode.entry.objective.guardBlocks, 1);
    assert.deepEqual(jNode.entry.objective.guardCodes, ['guard-delete']);

    const rHelper = run([
      '--record', '--node', 'Broker', '--card', 'card-005', '--trace-id', 't-rep',
      '--engine', 'gemini', '--model', 'agents/gemini-hydrogen',
      '--response', JSON.stringify({ ok: true, _trace: { clarity: 4, guessed: [], mismatch: ['table drift'], env_gap: [], fix_at: 'broker.md:2' } }),
      '--root', dir, '--json',
    ]);
    assert.equal(rHelper.status, 0, rHelper.stderr);
    const jHelper = JSON.parse(rHelper.stdout);
    assert.equal(jHelper.entry.roleClass, 'helper');
    assert.deepEqual(jHelper.entry.mismatch, ['table drift']);

    const rep = run(['--report', '--trace', 't-rep', '--format', 'markdown', '--root', dir]);
    assert.equal(rep.status, 0, rep.stderr);
    assert.ok(rep.stdout.includes('| Role | Engine/Model | Clarity | Guard Blocks |'));
    assert.ok(rep.stdout.includes('run.md:1'));
    assert.ok(rep.stdout.includes('broker.md:2'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('--canary executes all 10 roles in FORMA_TEST_TMP and exits 0 with 10/10 verified', () => {
  const dir = fs.mkdtempSync(path.join(tempBase(), 'forma-trace-t4-'));
  try {
    const res = spawnSync(process.execPath, [TRACE_SCRIPT, '--canary', '--engine', 'gemini', '--root', dir, '--json'], {
      encoding: 'utf8',
      windowsHide: true,
    });
    assert.equal(res.status, 0, res.stdout + res.stderr);
    const out = JSON.parse(res.stdout);
    assert.equal(out.verifiedRoles, 10);
    assert.equal(out.totalRoles, 10);
    assert.equal(out.verdict, 'healthy');
    const names = out.checks.map((c) => c.role);
    for (const expected of ['Intent', 'Broker', 'Spec', 'Plumb', 'Kit', 'Describer', 'Run', 'Archivist', 'Executor', 'Core']) {
      assert.ok(names.includes(expected), 'missing canary role: ' + expected);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('sync-node-models.cjs --apply updates .forma/install-manifest.json hashes in synthetic fixture', () => {
  const dir = fs.mkdtempSync(path.join(tempBase(), 'forma-trace-t5-'));
  try {
    const write = (rel, text) => {
      const abs = path.join(dir, ...rel.split('/'));
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, text, 'utf8');
    };
    const models = {
      harness_presets: {
        synth: {
          active_preset: 'default',
          presets: {
            default: {
              nodes: {
                Intent: 'synth-go/model-beta (high)',
                Spec: 'synth-go/model-beta (high)',
                Kit: 'synth-go/model-beta (medium)',
                Run: 'synth-go/model-beta (low)',
                Core: 'synth-go/model-beta (high)',
              },
            },
          },
        },
      },
    };
    write('project/config/models.json', JSON.stringify(models, null, 2) + '\n');
    write('project/config/PROJECT.md', '# Project\n\n<!-- k:routes.node_defaults -->\n\n| Node | synth |\n|---|---|\n| Run | `synth-go/model-alpha`, effort low |\n');
    write('.synth/forma-adapter.cjs', "'use strict';\nmodule.exports = {\n  id: 'synth',\n  nodeModels: {\n    Run: { model: 'synth-go/model-alpha', effort: 'low' },\n  },\n  engineRulesFile: '.synth/rules/synth-8.md',\n  rolesDir: '.synth/agents',\n};\n");
    write('.synth/rules/synth-8.md', '# 8\n\n<!-- k:synth.node_defaults -->\n\n| Node | Model | Effort |\n| --- | --- | --- |\n| `Run` | `synth-go/model-alpha` | `low` |\n');
    write('.synth/agents/run.md', '---\nname: run\nmodel: synth-go/model-alpha\neffort: low\n---\n');

    const staleHash = '0'.repeat(64);
    write('.forma/install-manifest.json', JSON.stringify({
      manifestVersion: 1,
      files: {
        '.synth/forma-adapter.cjs': staleHash,
        '.synth/rules/synth-8.md': staleHash,
        '.synth/agents/run.md': staleHash,
      },
    }, null, 2) + '\n');

    const res = spawnSync(process.execPath, [SYNC_MODELS_SCRIPT, '--apply', '--root', dir], { encoding: 'utf8', windowsHide: true });
    assert.equal(res.status, 0, res.stdout + res.stderr);

    const manifest = JSON.parse(fs.readFileSync(path.join(dir, '.forma', 'install-manifest.json'), 'utf8'));
    assert.equal(manifest.files['.synth/forma-adapter.cjs'], sha256(path.join(dir, '.synth', 'forma-adapter.cjs')));
    assert.equal(manifest.files['.synth/rules/synth-8.md'], sha256(path.join(dir, '.synth', 'rules', 'synth-8.md')));
    assert.equal(manifest.files['.synth/agents/run.md'], sha256(path.join(dir, '.synth', 'agents', 'run.md')));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
