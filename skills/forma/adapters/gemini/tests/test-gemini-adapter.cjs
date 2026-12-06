#!/usr/bin/env node
'use strict';

/**
 * test-gemini-adapter.cjs - the Gemini (Antigravity) adapter's fit test.
 * It checks:
 *  1. The presence and the validity of .agents/rules/gemini-8.md (the @AGENTS.md import, the section 8, the Plumb description, the gemini: tag);
 *  2. The parity of the Gemini roles with the canonical roles (.claude/);
 *  3. The absence of the project's Run profiles in the clean zone .agents/;
 *  4. The making and the parsing of the spend lines with the gemini: tag by the ECONOMY.md contract;
 *  5. The cleanliness of the adapter's files (prohibition 16).
 *
 * The ru literals below are pins on ru output (the linter's, the role parity's) or fixture data -
 * held as-is, the escape pass turns them into \u sequences.
 *
 * Run:
 *   node .agents/tests/test-gemini-adapter.cjs
 */

const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '../..');
const gemini8Path = path.join(root, '.agents', 'rules', 'gemini-8.md');
const parity = require('../../.claude/scripts/checks/support/role-parity.cjs');
const { formatSpendLine } = require('../../.forma/dashboard/spend-line.cjs');
const { tally } = require('../../.forma/dashboard/tally.cjs');
const { inCleanZone, scanCleanFile, cleanOwn } = require('../../.claude/scripts/checks/support/clean-zone.cjs');

function resolveAdapter() {
  const candidates = [
    path.resolve(__dirname, '../forma-adapter.cjs'),
    path.resolve(__dirname, '../../gemini/forma-adapter.cjs'),
    path.resolve(process.cwd(), '.agents/forma-adapter.cjs'),
    path.resolve(process.cwd(), '.forma/protocol/skills/forma/adapters/gemini/forma-adapter.cjs'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0];
}
const adapter = require(resolveAdapter());

let passed = 0;
const it = (name, fn) => { fn(); passed += 1; console.log('ok  ' + name); };

/**
 * Runs node with stdin, stdout and stderr on regular files in the platform temp folder instead of pipes.
 * A sandboxed host can deny the named pipes a piped spawn needs (spawnSync then returns status null with
 * EPERM), while temp files stay writable. The returned record keeps spawnSync's status, stdout and stderr.
 */
function runNode(args, options) {
  const opts = options || {};
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gemini-spawn-'));
  const inPath = path.join(dir, 'stdin.txt');
  const outPath = path.join(dir, 'stdout.txt');
  const errPath = path.join(dir, 'stderr.txt');
  let inFd = null;
  let outFd = null;
  let errFd = null;
  try {
    fs.writeFileSync(inPath, opts.input === undefined || opts.input === null ? '' : String(opts.input));
    inFd = fs.openSync(inPath, 'r');
    outFd = fs.openSync(outPath, 'w');
    errFd = fs.openSync(errPath, 'w');
    const r = spawnSync(process.execPath, args, {
      cwd: opts.cwd,
      env: opts.env,
      stdio: [inFd, outFd, errFd],
      timeout: opts.timeout,
      windowsHide: true,
    });
    fs.closeSync(inFd);
    inFd = null;
    fs.closeSync(outFd);
    outFd = null;
    fs.closeSync(errFd);
    errFd = null;
    return {
      status: r.status,
      signal: r.signal,
      error: r.error,
      stdout: fs.readFileSync(outPath, 'utf8'),
      stderr: fs.readFileSync(errPath, 'utf8'),
    };
  } finally {
    if (inFd !== null) fs.closeSync(inFd);
    if (outFd !== null) fs.closeSync(outFd);
    if (errFd !== null) fs.closeSync(errFd);
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// 1. The gemini-8.md check
it('.agents/rules/gemini-8.md exists and holds the Plumb rules and the engine rules', () => {
  assert.ok(fs.existsSync(gemini8Path), 'gemini-8.md must exist');
  const txt = fs.readFileSync(gemini8Path, 'utf8');
  assert.match(txt, /^@AGENTS\.md/m, 'the @AGENTS.md import must be there');
  assert.match(txt, /#\s*8\.\s*Engine architecture in Antigravity/, 'the section 8 heading must be there');
  assert.match(txt, /###\s*The Plumb/, 'the The Plumb section must be there');
  assert.match(txt, /gemini-3\.8-flash/, "the built-in Plumb" + String.fromCharCode(39) + "s model must be named");
  assert.match(txt, /plumb-scrub\.cjs/, 'the scrubbing script must be named');
  assert.match(txt, /gemini:/, 'the engine tag must be named');
});

// 1a. The names reminder wiring (section 1, prohibition 20)
it('.agents/hooks.json registers forma-names-context on PreInvocation, and the hook is installed', () => {
  const hooksFile = path.join(root, '.agents', 'hooks.json');
  assert.ok(fs.existsSync(hooksFile), 'hooks.json must exist');
  const spec = JSON.parse(fs.readFileSync(hooksFile, 'utf8'))['forma-names-context'];
  assert.ok(spec, 'forma-names-context must be registered');
  assert.equal(spec.enabled, true, 'the hook must be enabled');
  const commands = (spec.PreInvocation || []).flatMap((g) => (Array.isArray(g.hooks) ? g.hooks : (g.command ? [g] : []))).map((h) => h.command);
  assert.ok(commands.some((c) => c && c.endsWith('names-context.cjs')), 'PreInvocation must run names-context.cjs');
  assert.ok(fs.existsSync(path.join(root, '.agents', 'hooks', 'names-context.cjs')), 'the hook file must be installed');
});

it('names-context resolves prompt codes into names and stays fail-open', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'names-gemini-'));
  try {
    fs.cpSync(path.join(root, '.forma', 'i18n'), path.join(dir, '.forma', 'i18n'), { recursive: true });
    fs.mkdirSync(path.join(dir, '.devtool', 'features'), { recursive: true });
    fs.writeFileSync(path.join(dir, '.devtool', 'features', 'card-7-probe.md'),
      '---\nid: "card-7-probe"\n---\n# card-7 \u00b7 Probe title\n\n## Task\n');
    const hook = path.join(root, '.agents', 'hooks', 'names-context.cjs');
    const run = (input) => runNode([hook], { input, env: { ...process.env, FORMA_LANG: 'en' } });

    const hit = run(JSON.stringify({ workspacePaths: [dir], prompt: 'card-7 route-8' }));
    assert.equal(hit.status, 0, hit.stderr);
    const steps = JSON.parse(hit.stdout).injectSteps;
    assert.equal(steps.length, 1, 'one injection step expected');
    assert.match(steps[0].systemMessage, /Probe title/);
    assert.match(steps[0].systemMessage, /route-8/);

    const transcript = path.join(dir, 'transcript.jsonl');
    fs.writeFileSync(transcript, JSON.stringify({ source: 'USER_EXPLICIT', content: 'card-7' }) + '\n');
    const fromTranscript = run(JSON.stringify({ workspacePaths: [dir], transcriptPath: transcript }));
    assert.match(JSON.parse(fromTranscript.stdout).injectSteps[0].systemMessage, /Probe title/);

    const none = run(JSON.stringify({ workspacePaths: [dir], prompt: 'no codes here' }));
    assert.deepEqual(JSON.parse(none.stdout).injectSteps, []);
    const broken = run('{not json');
    assert.equal(broken.status, 0, 'bad input must be fail-open');
    assert.deepEqual(JSON.parse(broken.stdout).injectSteps, []);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// 2. The roles parity
it('the Gemini roles are in full parity with the reference', () => {
  const results = parity.compareRoles(root, { only: 'gemini' });
  const drifted = results.filter((r) => r.res.status !== 'synced');
  assert.equal(drifted.length, 0, `A role drift found: ${drifted.map((d) => d.pair.name + ' (' + d.res.status + ')').join(', ')}`);
});

// 2a. The node roles' model and effort against the adapter's nodeModels
it('the Gemini node roles carry the adapter nodeModels model and effort', () => {
  const rolesDir = path.join(root, '.agents', 'plugins', 'forma', 'agents');
  for (const node of ['Intent', 'Spec', 'Kit', 'Run', 'Core']) {
    const file = path.join(rolesDir, node.toLowerCase() + '.md');
    const fm = fs.readFileSync(file, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/);
    assert.ok(fm, `${node}: frontmatter must exist`);
    const field = (k) => (fm[1].match(new RegExp('^' + k + ':\\s*(.+)$', 'm')) || [])[1];
    assert.equal(field('model'), adapter.nodeModels[node].model, `${node}: model must match nodeModels`);
    assert.equal(field('effort'), adapter.nodeModels[node].effort, `${node}: effort must match nodeModels`);
  }
});

// 3. No project profiles in .agents/
it('.agents/plugins/forma/agents/run/ holds no Run profiles of the current product', () => {
  const runDir = path.join(root, '.agents', 'plugins', 'forma', 'agents', 'run');
  const files = fs.readdirSync(runDir);
  assert.ok(!files.includes('run-pillow-translate.md'), 'run-pillow-translate.md must not be in .agents/');
  assert.ok(!files.includes('run-site-upload.md'), 'run-site-upload.md must not be in .agents/');
});

it('the generator skips project-layer roles (frontmatter layer: project)', () => {
  const gen = require(path.join(root, '.claude', 'scripts', 'checks', 'support', 'gen-gemini-roles.cjs'));
  const refDir = path.join(root, '.claude', 'agents');
  const rels = fs.readdirSync(refDir).filter((f) => f.endsWith('.md'));
  const runDir = path.join(refDir, 'run');
  if (fs.existsSync(runDir)) for (const f of fs.readdirSync(runDir)) if (f.endsWith('.md')) rels.push('run/' + f);
  const projectRoles = rels.filter((rel) => {
    const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(fs.readFileSync(path.join(refDir, ...rel.split('/')), 'utf8'));
    return !!fm && /^layer:\s*project\s*$/m.test(fm[1]);
  });
  if (!projectRoles.length) return; // a stock install carries no project-layer roles
  const planned = gen.planAll(root).map((e) => e.relFile.split(path.sep).join('/'));
  for (const rel of projectRoles) {
    assert.ok(!planned.includes(rel), `${rel} must not be planned by the generator (project layer)`);
  }
});

// 3a. The Gemini platform roles and profiles
it('plumb-gemini.md exists and holds the measurement JSON contract (choice, score, noul)', () => {
  const plumbPath = path.join(root, '.agents', 'plugins', 'forma', 'agents', 'plumb-gemini.md');
  assert.ok(fs.existsSync(plumbPath), 'plumb-gemini.md must exist');
  const txt = fs.readFileSync(plumbPath, 'utf8');
  assert.match(txt, /"choice":\s*\{\s*"role"/, 'the choice field must be there');
  assert.match(txt, /"score":\s*\{\s*"clarity"/, 'the score field must be there');
  assert.match(txt, /"noul":/, 'the noul field must be there');
});

it('run-schema-markup.md exists in .agents/plugins/forma/agents/run/', () => {
  const schemaMarkupPath = path.join(root, '.agents', 'plugins', 'forma', 'agents', 'run', 'run-schema-markup.md');
  assert.ok(fs.existsSync(schemaMarkupPath), 'run-schema-markup.md must exist in .agents/plugins/forma/agents/run/');
});

// 4. The economy contract fit (the gemini: line, the tally parse)
it('the gemini: spend lines are made and parsed by tally.cjs by the contract', () => {
  const d = ['2000', '01', '02'].join('-');
  const normalLine = formatSpendLine({
    node: 'Run',
    date: d,
    engine: 'gemini',
    tokens: 1500,
    cache_read: 500,
    duration_s: 12,
    call_id: 'conv-12345678',
    desc: '\u0432\u044b\u043f\u043e\u043b\u043d\u0435\u043d\u043e.', // a ru desc fixture: the tally parse is language-independent (data)
  });

  const unknownLine = formatSpendLine({
    node: 'Plumb',
    date: d,
    engine: 'gemini',
    tokens: null,
    cache_read: null,
    duration_s: null,
    call_id: null,
    desc: 'role run-text, 85 % (gap 40, clarity 4), haiku, fits.',
  });

  const fixture = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gemini-econ-')), 'card.md');
  try {
    fs.writeFileSync(fixture, '# Card\n\n## History\n- ' + normalLine + '\n- ' + unknownLine + '\n\n## Result\n');
    const t = tally([fixture]);
    assert.equal(t.byNode.Run.attempts, 1);
    assert.equal(t.byNode.Run.tokens, 1500);
    assert.equal(t.byNode.Run.cacheRead, 500);
    assert.equal(t.byNode.Run.seconds, 12);
    assert.equal(t.byNode.Plumb.attempts, 1);
    assert.equal(t.byNode.Plumb.tokensUnknown, 1);
    assert.equal(t.byNode.Plumb.idUnknown, 1);
  } finally {
    fs.rmSync(path.dirname(fixture), { recursive: true, force: true });
  }
});

// 5. The clean zone (prohibition 16)
it('the .agents/ adapter files fit prohibition 16 (the clean zones)', () => {
  const own = cleanOwn(root);
  const targets = [
    '.agents/rules/gemini-8.md',
    '.agents/forma-adapter.cjs',
    '.agents/tests/test-gemini-adapter.cjs',
  ];
  for (const rel of targets) {
    const abs = path.join(root, rel);
    if (fs.existsSync(abs) && inCleanZone(rel, own)) {
      const problems = scanCleanFile(rel, fs.readFileSync(abs, 'utf8'));
      assert.deepEqual(problems, [], `A project trace in ${rel}: ${problems.join('; ')}`);
    }
  }
});

// 6. The dashboard adapter's extended fields
it("forma-adapter.cjs provides transcriptsDir and parseUsage for the Antigravity transcripts", () => {
  assert.equal(typeof adapter.transcriptsDir, 'function');
  const tDir = adapter.transcriptsDir(root);
  assert.ok(tDir === null || typeof tDir === 'string');

  assert.equal(typeof adapter.parseUsage, 'function');
  const u1 = adapter.parseUsage({
    input_tokens: 1200,
    output_tokens: 300,
    cache_read_tokens: 450,
    cache_write_tokens: 100,
  });
  assert.deepEqual(u1, {
    tokens_in: 1200,
    tokens_out: 300,
    cache_read: 450,
    cache_write: 100,
  });

  const uEmpty = adapter.parseUsage(null);
  assert.deepEqual(uEmpty, {
    tokens_in: null,
    tokens_out: null,
    cache_read: null,
    cache_write: null,
  });
});

it('forma-adapter.cjs declares a usageRefresh unloading into gemini-usage.json', () => {
  assert.ok(Array.isArray(adapter.usageRefresh));
  assert.equal(adapter.usageRefresh.length, 1);
  assert.equal(adapter.usageRefresh[0].cache, 'gemini-usage.json');
  assert.match(adapter.usageRefresh[0].script, /sync-ledger\.cjs/);
});

it('forma-adapter.cjs engineSettings returns the MCP, hooks and active nodes structure', () => {
  assert.equal(typeof adapter.engineSettings, 'function');
  const settings = adapter.engineSettings(root);
  assert.equal(settings.present, true);
  assert.ok(Array.isArray(settings.hooks));
  if (fs.existsSync(path.join(root, '.agents', 'hooks.json'))) {
    assert.ok(settings.hooks.some((h) => h.name === 'forma-guard-delete'));
  }
  assert.ok(Array.isArray(settings.nodes));
  const nodeNames = settings.nodes.map((n) => n.name);
  for (const exp of ['intent', 'spec', 'kit', 'run', 'core']) {
    assert.ok(nodeNames.includes(exp), `the node ${exp} must be in the nodes list`);
  }
  assert.ok(settings.mcp && Array.isArray(settings.mcp.project));
});

it('forma-adapter.cjs provides instructionWeight and stepsFromCacheRead for gemini-3.8-flash', () => {
  assert.equal(typeof adapter.instructionWeight, 'function');
  const iw = adapter.instructionWeight(root);
  assert.equal(iw.estimate, true);
  assert.equal(iw.model, 'gemini-3.8-flash');
  assert.ok(iw.common.tokens > 0);
  for (const n of ['Intent', 'Spec', 'Kit', 'Run', 'Core']) {
    assert.ok(iw.byNode[n], `the node ${n} must be present in byNode`);
    assert.ok(iw.byNode[n].perStep > iw.common.tokens);
    assert.equal(iw.byNode[n].model, 'gemini-3.8-flash');
  }

  assert.equal(typeof adapter.stepsFromCacheRead, 'function');
  assert.equal(adapter.stepsFromCacheRead(5000, 1000), 5);
  assert.equal(adapter.stepsFromCacheRead(null, 1000), null);
  assert.equal(adapter.stepsFromCacheRead(5000, 0), null);
});

// 7. The Gemini subagents' transcripts reading support
it('forma-adapter.cjs provides findSubagent and stepOf for the Gemini transcripts', () => {
  assert.equal(typeof adapter.findSubagent, 'function');
  assert.equal(typeof adapter.stepOf, 'function');

  const sEmpty = adapter.stepOf(null);
  assert.equal(sEmpty, null);

  const stepNative = adapter.stepOf({
    step_index: 5,
    type: 'PLANNER_RESPONSE',
    created_at: '2026-01-01T10:00:00Z',
    input_tokens: 1500,
    cache_read_tokens: 500,
    output_tokens: 80,
  });
  assert.deepEqual(stepNative, {
    usage: {
      input_tokens: 1500,
      output_tokens: 80,
      cache_read_tokens: 500,
      cache_write_tokens: null,
    },
    requestId: '5',
    model: 'gemini-3.8-flash',
    timestamp: '2026-01-01T10:00:00Z',
  });
});

it('an absent usage field stays null, never a measured zero', () => {
  const step = adapter.stepOf({
    step_index: 6,
    type: 'PLANNER_RESPONSE',
    created_at: '2026-01-01T10:01:00Z',
    input_tokens: 120,
  });
  assert.equal(step.usage.input_tokens, 120, 'a present field is read');
  assert.equal(step.usage.output_tokens, null, 'an absent output must not become 0');
  assert.equal(step.usage.cache_read_tokens, null, 'an absent cache read must not become 0');
  assert.equal(step.usage.cache_write_tokens, null, 'an absent cache write must not become 0');
  const parsed = adapter.parseUsage(step);
  assert.equal(parsed.tokens_out, null, 'parseUsage must not invent output tokens');
  assert.equal(parsed.cache_read, null, 'parseUsage must not invent a cache read');
});

// 8. The lint of the Gemini zone's agent files' frontmatter keys
it('lint-agent-keys: every file of the .agents zone passes, the keys are fine', () => {
  const r = runNode([path.join(root, '.agents', 'scripts', 'lint-agent-keys.cjs')]);
  assert.equal(r.status, 0, 'the zone lint gave an error:\n' + (r.stderr || r.stdout));
  assert.ok(r.stdout.includes('\u043a\u043b\u044e\u0447\u0438 \u0432 \u043d\u043e\u0440\u043c\u0435')); // the linter's ru output pinned byte-exact (dictionary)
});

it('lint-agent-keys: a key typo gives an error with the address and the name; a clean set - exit 0', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentkeys-gemini-'));
  try {
    const probe = path.join(dir, 'agent-probe.md');
    fs.writeFileSync(probe, '---\nname: probe\nefort: high\n---\n\n# probe\n');
    const rBad = runNode([path.join(root, '.agents', 'scripts', 'lint-agent-keys.cjs'), dir]);
    assert.notEqual(rBad.status, 0, 'a typo must cause an error');
    assert.ok((rBad.stderr || '').includes('agent-probe.md'), "the file" + String.fromCharCode(39) + "s address in stderr: " + rBad.stderr);
    assert.ok((rBad.stderr || '').includes('efort'), "the key" + String.fromCharCode(39) + "s name in stderr: " + rBad.stderr);

    fs.writeFileSync(probe, '---\nname: probe\ndescription: probe\nmodel: gemini-3.8-flash\neffort: low\ntier: light\nuses: a\ntools: Read\nskills: s\nomitClaudeMd: true\n---\n\n# probe\n');
    const rOk = runNode([path.join(root, '.agents', 'scripts', 'lint-agent-keys.cjs'), dir]);
    assert.equal(rOk.status, 0, 'a clean set must pass: ' + (rOk.stderr || rOk.stdout));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

console.log(`\nAll ${passed} Gemini adapter checks passed.`);
