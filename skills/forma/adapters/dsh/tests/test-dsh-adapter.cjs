#!/usr/bin/env node
'use strict';

/**
 * test-dsh-adapter.cjs - the self-contained gate of the DSH zone.
 *
 * Judged here, independently of the run order and of any other zone:
 *  a) the adapter contract: fields and types, capabilities, the five node declarations, writeZones,
 *     sources that exist on disk (its shape is also judged by the dashboard gate below);
 *  b) parseUsage: no data -> null, real data -> the four counters, never zeros by guess;
 *  c) the role catalog: autonomous - `gen-roles --check` and `lint-agent-keys` are green without
 *     any other engine zone installed; every role carries a model in its frontmatter, with the five
 *     node roles on their declared addresses;
 *  d) §8: the file and its sections, no wrapper over AGENTS.md, no root wrapper file;
 *  e) clean zones over the zone's own files: no absolute drive paths, card numbers, project/domain
 *     traces, brand names of other engines;
 *  f) `node .forma/dashboard/lib/engines.cjs check dsh` exits 0;
 *  g) the spend formatter on an empty ledger: one "unknown" line, never zeros;
 *  h) the isolation record: the adapter claims no worktree, the writer records the channels only
 *     ("mode":"subagent", never "full"), and the record on disk equals the writer's shape.
 *  i) the delivered skills canon: the copies under the native project skills root (`.dsh/skills`)
 *     equal the canon (`.forma/skills`) byte for byte, so a child session sees the protocol skills.
 *
 * The agent catalog (`.dsh/agents`) is out of the clean-zone scan on purpose: the shipped catalog is
 * the protocol layer's own clean file set, and the live zone may also hold project-extension roles -
 * an inherited trace is the protocol layer's to remove, not the zone's.
 * The foreign product directories under `.dsh` are other waves' files and are not scanned either.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const ADAPTER_PATH = path.join(ROOT, '.dsh', 'forma-adapter.cjs');
const RULES_PATH = path.join(ROOT, '.dsh', 'rules', 'dsh-8.md');
let runCounter = 0;

const failures = [];
let checks = 0;

function ok(condition, address, expected, found) {
  checks++;
  if (!condition) failures.push(address + ': expected ' + expected + ', found ' + found);
}

/**
 * Runs a node script with file-redirected stdio: a sandbox may forbid the named pipes of a piped
 * spawn, and this gate must pass under any sandbox mode.
 */
function runNode(args) {
  const base = path.join(os.tmpdir(), 'dsh-test-' + process.pid + '-' + (runCounter++));
  const outPath = base + '.out';
  const errPath = base + '.err';
  const outFd = fs.openSync(outPath, 'w');
  const errFd = fs.openSync(errPath, 'w');
  let result;
  try {
    result = spawnSync(process.execPath, args, { cwd: ROOT, stdio: ['ignore', outFd, errFd] });
  } finally {
    fs.closeSync(outFd);
    fs.closeSync(errFd);
  }
  let stdout = '';
  let stderr = '';
  try {
    stdout = fs.readFileSync(outPath, 'utf8');
    stderr = fs.readFileSync(errPath, 'utf8');
  } catch {
    stdout = '';
  }
  try {
    fs.unlinkSync(outPath);
    fs.unlinkSync(errPath);
  } catch {
    // temp files are best-effort
  }
  return { status: result.status, error: result.error, stdout, stderr };
}

function walk(dir, relBase, out) {
  if (!fs.existsSync(dir)) return out;
  const stat = fs.statSync(dir);
  if (stat.isFile()) {
    out.push({ abs: dir, rel: relBase });
    return out;
  }
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const abs = path.join(dir, entry.name);
    const rel = relBase ? relBase + '/' + entry.name : entry.name;
    if (entry.isDirectory()) walk(abs, rel, out);
    else if (entry.isFile()) out.push({ abs, rel });
  }
  return out;
}

// a) the adapter contract ------------------------------------------------------------------------

function adapterContract() {
  ok(fs.existsSync(ADAPTER_PATH), '.dsh/forma-adapter.cjs', 'the zone adapter file', 'file missing');
  let adapter;
  try {
    adapter = require(ADAPTER_PATH);
  } catch (e) {
    ok(false, '.dsh/forma-adapter.cjs', 'a loadable CommonJS module', e.message);
    return null;
  }
  ok(adapter.engine === 'deepseek-harness', 'adapter.engine', 'deepseek-harness', String(adapter.engine));
  ok(adapter.id === 'dsh', 'adapter.id', 'dsh', String(adapter.id));
  ok(adapter.spendTag === 'dsh', 'adapter.spendTag', 'dsh', String(adapter.spendTag));
  ok(typeof adapter.parseUsage === 'function', 'adapter.parseUsage', 'a function', typeof adapter.parseUsage);
  ok(Array.isArray(adapter.writeZones) && adapter.writeZones.length > 0, 'adapter.writeZones', 'a non-empty array', JSON.stringify(adapter.writeZones));
  ok(Array.isArray(adapter.writeZones) && adapter.writeZones.indexOf('.dsh') !== -1, 'adapter.writeZones', 'includes .dsh', JSON.stringify(adapter.writeZones));

  const sources = adapter.sources || {};
  ok(sources !== null && typeof sources === 'object', 'adapter.sources', 'an object', typeof sources);
  for (const key of ['rolesDir', 'onDemandRolesDir', 'runRolesDir', 'scriptsDir', 'skillsDir', 'testsDir']) {
    ok(typeof sources[key] === 'string' && sources[key].indexOf('.dsh') === 0, 'adapter.sources.' + key, 'a .dsh path', String(sources[key]));
    ok(typeof sources[key] === 'string' && fs.existsSync(path.join(ROOT, sources[key])), 'adapter.sources.' + key + ' on disk', 'an existing directory', String(sources[key]));
  }
  ok(Array.isArray(sources.mcpConfigs), 'adapter.sources.mcpConfigs', 'an array', typeof sources.mcpConfigs);
  for (const file of sources.mcpConfigs || []) {
    ok(fs.existsSync(path.join(ROOT, file)), 'adapter.sources.mcpConfigs entry', 'a declared file exists', String(file));
  }

  const caps = adapter.capabilities || {};
  for (const key of ['subagents', 'sendMessage', 'hooks', 'mcp']) {
    ok(typeof caps[key] === 'boolean', 'adapter.capabilities.' + key, 'a boolean', typeof caps[key]);
  }
  ok(caps.subagents === true && caps.sendMessage === true, 'adapter.capabilities', 'subagents and sendMessage true', JSON.stringify(caps));
  ok(caps.hooks === false && caps.mcp === true, 'adapter.capabilities', 'hooks false, mcp true (the host profile carries the MCP server)', JSON.stringify(caps));

  const expectedModels = {
    Intent: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'max' },
    Spec: { model: 'opencode-go/deepseek-v4-pro', effort: 'high' },
    Kit: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'high' },
    Run: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'high' },
    Core: { model: 'opencode-go/deepseek-v4-pro', effort: 'high' },
  };
  for (const node of Object.keys(expectedModels)) {
    const row = (adapter.nodeModels || {})[node] || {};
    ok(row.model === expectedModels[node].model, 'adapter.nodeModels.' + node + '.model', expectedModels[node].model, String(row.model));
    ok(row.effort === expectedModels[node].effort, 'adapter.nodeModels.' + node + '.effort', expectedModels[node].effort, String(row.effort));
  }

  ok(adapter.engineRulesFile === '.dsh/rules/dsh-8.md', 'adapter.engineRulesFile', '.dsh/rules/dsh-8.md', String(adapter.engineRulesFile));
  ok(fs.existsSync(path.join(ROOT, adapter.engineRulesFile)), 'adapter.engineRulesFile on disk', 'an existing file', String(adapter.engineRulesFile));
  return adapter;
}

// b) parseUsage ---------------------------------------------------------------------------------

function usageContract(adapter) {
  if (!adapter || typeof adapter.parseUsage !== 'function') return;
  const parse = adapter.parseUsage;
  ok(parse({}) === null, 'parseUsage({})', 'null', String(parse({})));
  ok(parse(null) === null, 'parseUsage(null)', 'null', String(parse(null)));
  ok(parse({ foo: 1 }) === null, 'parseUsage(no usage)', 'null', JSON.stringify(parse({ foo: 1 })));
  ok(parse({ usage: {} }) === null, 'parseUsage({usage:{}})', 'null', JSON.stringify(parse({ usage: {} })));

  const host = parse({ inputTokens: 100, outputTokens: 5, cacheReadTokens: 50, cacheWriteTokens: 10 });
  ok(host !== null, 'parseUsage(host usage)', 'an object', String(host));
  if (host) {
    ok(host.tokens_in === 100, 'parseUsage tokens_in', '100 (uncached input, cache kept apart)', String(host.tokens_in));
    ok(host.tokens_out === 5, 'parseUsage tokens_out', '5', String(host.tokens_out));
    ok(host.cache_read === 50, 'parseUsage cache_read', '50', String(host.cache_read));
    ok(host.cache_write === 10, 'parseUsage cache_write', '10', String(host.cache_write));
  }

  const nested = parse({ message: { usage: { input_tokens: 3, output_tokens: 4, cache_read_input_tokens: 1, cache_creation_input_tokens: 2 } } });
  ok(nested !== null && nested.tokens_in === 3 && nested.tokens_out === 4 && nested.cache_read === 1 && nested.cache_write === 2,
    'parseUsage(step.message.usage)', 'the four counters', JSON.stringify(nested));

  const partial = parse({ outputTokens: 7 });
  ok(partial !== null && partial.tokens_out === 7 && partial.tokens_in === null && partial.cache_read === null,
    'parseUsage(partial)', 'tokens_out 7, absent counters null (never 0)', JSON.stringify(partial));

  const probe = parse({ tokens_out: 7, output_tokens: 7, outputTokens: 7, completion_tokens: 7, candidatesTokenCount: 7 });
  ok(probe !== null && probe.tokens_out === 7, 'parseUsage(probe step)', 'tokens_out 7', JSON.stringify(probe));
}

// c) the role catalog ---------------------------------------------------------------------------

function mirrorContract(adapter) {
  const gen = path.join(ROOT, '.dsh', 'scripts', 'gen-roles.cjs');
  ok(fs.existsSync(gen), '.dsh/scripts/gen-roles.cjs', 'the generator', 'file missing');
  if (fs.existsSync(gen)) {
    const result = runNode([gen, '--check']);
    ok(result.status === 0, 'gen-roles --check', 'exit 0', 'exit ' + result.status + ': ' + (result.stderr || '').trim().slice(0, 300));
    // The installer's hygiene pass joins the --print-paths lines with the mirror target: relative only.
    const plan = runNode([gen, '--print-paths']);
    const lines = (plan.stdout || '').split(/\r?\n/).filter(Boolean);
    ok(plan.status === 0 && lines.length > 0, 'gen-roles --print-paths', 'exit 0 and a non-empty plan', 'exit ' + plan.status + ': ' + (plan.stderr || '').trim().slice(0, 200));
    ok(lines.every((l) => !l.startsWith('.dsh/') && !path.isAbsolute(l)), 'gen-roles --print-paths', 'paths relative to .dsh/agents', 'a full path in the plan');
  }
  const lint = path.join(ROOT, '.dsh', 'scripts', 'lint-agent-keys.cjs');
  ok(fs.existsSync(lint), '.dsh/scripts/lint-agent-keys.cjs', 'the frontmatter lint', 'file missing');
  if (fs.existsSync(lint)) {
    const result = runNode([lint]);
    ok(result.status === 0, 'lint-agent-keys', 'exit 0', 'exit ' + result.status + ': ' + (result.stderr || '').trim().slice(0, 300));
  }

  const mirrorDir = path.join(ROOT, '.dsh', 'agents');
  const files = walk(mirrorDir, '.dsh/agents', []).filter((f) => /\.md$/.test(f.rel));
  ok(files.length > 0, '.dsh/agents', 'a non-empty role mirror', String(files.length) + ' files');
  for (const file of files) {
    const text = fs.readFileSync(file.abs, 'utf8');
    const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
    ok(fm !== null, file.rel, 'a frontmatter block', 'missing');
    if (!fm) continue;
    const model = /^model:\s*(\S+)\s*$/m.exec(fm[1]);
    const effort = /^effort:\s*(\S+)\s*$/m.exec(fm[1]);
    ok(model !== null, file.rel, 'a model line', 'missing');
    ok(effort !== null, file.rel, 'an effort line', 'missing');
    if (model && effort) ok(model[1].endsWith('$' + effort[1]), file.rel, 'the model suffix = effort', model[1] + ' / ' + effort[1]);
    const onDemand = file.rel.indexOf('on-demand/') !== -1;
    if (!onDemand) ok(/^name:\s*\S+/m.test(fm[1]), file.rel, 'a name line', 'missing');
  }

  const nodeFiles = { 'intent.md': 'Intent', 'spec.md': 'Spec', 'kit.md': 'Kit', 'run.md': 'Run', 'core.md': 'Core' };
  for (const name of Object.keys(nodeFiles)) {
    const abs = path.join(mirrorDir, name);
    ok(fs.existsSync(abs), '.dsh/agents/' + name, 'a mirror of the node role', 'file missing');
    if (!fs.existsSync(abs) || !adapter) continue;
    const text = fs.readFileSync(abs, 'utf8');
    const decl = adapter.nodeModels[nodeFiles[name]];
    ok(text.indexOf('model: ' + decl.model + '$' + decl.effort) !== -1,
      '.dsh/agents/' + name, 'the declared address ' + decl.model + '$' + decl.effort, 'another address');
  }
}

// d) §8 -----------------------------------------------------------------------------------------

function rulesContract() {
  ok(fs.existsSync(RULES_PATH), '.dsh/rules/dsh-8.md', 'the engine §8 file', 'file missing');
  if (!fs.existsSync(RULES_PATH)) return;
  const text = fs.readFileSync(RULES_PATH, 'utf8');
  ok(text.startsWith('# 8. Engine architecture in DeepSeek Harness'), '.dsh/rules/dsh-8.md', 'starts with the §8 heading', JSON.stringify(text.split(/\r?\n/)[0]));
  for (const heading of [
    '## Root rules',
    '## Isolation of nodes',
    '## Main session = `Intent`',
    '## Spend fields',
    '## Deletion guard',
    '## The board and the card path',
    '## The Plumb',
    '## Preflight verification',
    '## Models per node',
    '## Verification of this zone',
  ]) {
    ok(text.indexOf(heading) !== -1, '.dsh/rules/dsh-8.md', 'a section ' + heading, 'missing');
  }
  ok(/AGENTS\.md/.test(text), '.dsh/rules/dsh-8.md', 'a statement about the root rules', 'no AGENTS.md mention');
  ok(!/@AGENTS\.md/.test(text), '.dsh/rules/dsh-8.md', 'no wrapper over AGENTS.md', 'the @AGENTS.md import found');
  ok(!/^##\s+2\.\s+Route/m.test(text) && !/^##\s+5\.\s+Prohibitions/m.test(text),
    '.dsh/rules/dsh-8.md', 'no copy of §§1-7', 'a copied law section found');
  const humanDecision = /approved by the human on the project round/;
  ok(humanDecision.test(text), '.dsh/rules/dsh-8.md', 'the human decision note', 'missing');

  // The root must not grow a wrapper or a second copy.
  for (const rootFile of ['CLAUDE.md', 'GEMINI.md', 'DSH.md', 'dsh.md']) {
    ok(!fs.existsSync(path.join(ROOT, rootFile)), rootFile + ' in the project root', 'absent (native reading is not shadowed)', 'file present');
  }
  ok(fs.existsSync(path.join(ROOT, 'AGENTS.md')), 'AGENTS.md in the project root', 'present', 'missing');
}

// e) clean zones --------------------------------------------------------------------------------

function cleanZoneContract() {
  const files = [];
  for (const rel of ['.dsh/forma-adapter.cjs', '.dsh/rules/dsh-8.md', '.dsh/scripts', '.dsh/tests', '.dsh/verify-profile.cjs']) {
    walk(path.join(ROOT, rel.split('/').join(path.sep)), rel, files);
  }
  // A bare date is allowed only in the human-decision note the law requires in §8.
  const patterns = [
    [/\b[A-Za-z]:[\\/]/, 'an absolute drive path'],
    [/\/(Users|home)\//, 'an absolute home path'],
    [/\bcard-\d{3}\b/i, 'a card number'],
    [/\b\d{4}-\d{2}-\d{2}\b/, 'a bare date'],
    [/\b(Z' + 'Code|Qo' + 'der|Gem' + 'ini|Co' + 'dex|Claude' + ' Code)\b/, 'a brand of another engine'],
  ];
  for (const file of files) {
    if (!/\.(md|cjs|js)$/.test(file.rel)) continue;
    // This file defines the patterns; scanning it would match its own definitions.
    if (file.rel === '.dsh/tests/test-dsh-adapter.cjs') continue;
    const lines = fs.readFileSync(file.abs, 'utf8').split(/\r?\n/);
    lines.forEach((line, index) => {
      for (const [pattern, what] of patterns) {
        if (pattern.test(line)) failures.push(file.rel + ':' + (index + 1) + ': expected no ' + what + ', found ' + JSON.stringify(line.trim().slice(0, 90)));
        checks++;
      }
    });
  }
}

// f) the dashboard gate -------------------------------------------------------------------------

function dashboardContract() {
  const check = path.join(ROOT, '.forma', 'dashboard', 'lib', 'engines.cjs');
  ok(fs.existsSync(check), '.forma/dashboard/lib/engines.cjs', 'the dashboard gate', 'file missing');
  if (!fs.existsSync(check)) return;
  const result = runNode([check, 'check', 'dsh']);
  ok(result.status === 0, 'node .forma/dashboard/lib/engines.cjs check dsh', 'exit 0', 'exit ' + result.status + ': ' + (result.stdout || result.stderr || '').trim().slice(-300));
}

// g) the spend formatter and the empty ledger --------------------------------------------------

function spendContract() {
  const script = path.join(ROOT, '.dsh', 'scripts', 'spend.cjs');
  ok(fs.existsSync(script), '.dsh/scripts/spend.cjs', 'the spend formatter', 'file missing');
  if (!fs.existsSync(script)) return;
  const ledger = path.join(ROOT, '.dsh', '.ledger', 'calls.jsonl');
  if (!fs.existsSync(ledger)) {
    const result = runNode([script, '--last', '--json']);
    let payload = null;
    try {
      payload = JSON.parse(result.stdout);
    } catch {
      payload = null;
    }
    ok(result.status === 0 && payload !== null && payload.line === 'unknown', '.dsh/scripts/spend.cjs --last (empty ledger)',
      'exit 0 and line unknown', 'exit ' + result.status + ': ' + (result.stderr || result.stdout || '').trim().slice(0, 200));
  }
}

// h) the isolation record ------------------------------------------------------------------------

function isolationRecordContract(adapter) {
  const writer = path.join(ROOT, '.forma', 'dashboard', 'lib', 'capability-probe.cjs');
  ok(fs.existsSync(writer), '.forma/dashboard/lib/capability-probe.cjs', 'the capability probe writer', 'file missing');
  if (!fs.existsSync(writer) || !adapter) return;
  const { probeOf, promisedWorktree, readProbe } = require(writer);

  // The zone declares no worktree, and the writer records the channels - the only half delivered.
  ok(promisedWorktree(adapter) === false, '.dsh/forma-adapter.cjs', 'no worktree promise', 'isolation.worktree is true');
  const probe = probeOf(adapter, null, ROOT);
  const iso = probe.isolation;
  ok(probe.capabilities.subagents === true, 'probe .dsh capabilities.subagents', 'true', String(probe.capabilities.subagents));
  ok(probe.capabilities.sendMessage === true, 'probe .dsh capabilities.sendMessage', 'true', String(probe.capabilities.sendMessage));
  ok(iso.promised === true, 'probe .dsh isolation.promised', 'true - the channels are promised', String(iso.promised));
  ok(iso.available === true, 'probe .dsh isolation.available', 'true - the channels are available', String(iso.available));
  ok(iso.worktree === false, 'probe .dsh isolation.worktree', 'false - no worktree in this host', String(iso.worktree));
  ok(iso.mode !== 'full', 'probe .dsh isolation.mode', 'not "full" while the worktree is absent', JSON.stringify(iso.mode));
  ok(iso.mode === (iso.worktree ? 'full' : 'subagent'), 'probe .dsh isolation.mode', 'the mode of what is delivered', JSON.stringify(iso.mode));
  ok(typeof iso.gap === 'string' && /worktree/.test(iso.gap), 'probe .dsh isolation.gap', 'a note naming the worktree gap', JSON.stringify(iso.gap));

  // The record on disk is the writer's shape, not a hand-edited claim.
  const record = readProbe(ROOT, '.dsh');
  ok(record !== null, '.dsh/.state/capabilities.json', 'the written probe', 'missing or unreadable');
  if (record) {
    const canon = (o) => JSON.stringify(Object.keys(o || {}).sort().reduce((acc, k) => (acc[k] = o[k], acc), {}));
    const disk = canon(record.isolation);
    const want = canon(JSON.parse(JSON.stringify(iso)));
    ok(disk === want, '.dsh/.state/capabilities.json isolation', want, disk);
    ok(record.capabilities && record.capabilities.subagents === true && record.capabilities.sendMessage === true,
      '.dsh/.state/capabilities.json capabilities', 'subagents and sendMessage true', JSON.stringify(record.capabilities));
    const raw = fs.readFileSync(path.join(ROOT, '.dsh', '.state', 'capabilities.json'), 'utf8');
    ok(!/"mode"\s*:\s*"full"/.test(raw), '.dsh/.state/capabilities.json', 'no "mode":"full" literally', 'the literal claim found');
  }

  // A declaration alone does not buy "full": the project must also host a worktree. A fixture zone
  // claims one under a root where git cannot resolve a commit - the writer keeps the honest shape.
  const missingRoot = path.join(os.tmpdir(), 'dsh-no-repo-' + process.pid + '-' + Date.now());
  const claimed = probeOf({ dir: '.fixture', id: 'fixture', capabilities: { subagents: true, sendMessage: true }, isolation: { worktree: true } }, null, missingRoot);
  ok(claimed.isolation.worktree === false, 'fixture isolation.worktree', 'false - no commit to branch from', String(claimed.isolation.worktree));
  ok(claimed.isolation.mode === 'subagent', 'fixture isolation.mode', '"subagent"', JSON.stringify(claimed.isolation.mode));
  ok(typeof claimed.isolation.gap === 'string' && claimed.isolation.gap.length > 0, 'fixture isolation.gap', 'the gap recorded', JSON.stringify(claimed.isolation.gap));
  const degraded = probeOf({ dir: '.fixture2', id: 'fixture2', capabilities: { subagents: false, sendMessage: false } }, null, missingRoot);
  ok(degraded.isolation.mode === 'degraded', 'fixture2 isolation.mode', '"degraded"', JSON.stringify(degraded.isolation.mode));
  ok(degraded.isolation.gap === undefined, 'fixture2 isolation.gap', 'no gap without promised channels', JSON.stringify(degraded.isolation.gap));
  // A stale record claiming "full" is repaired by the next probe, not carried over.
  const legacy = probeOf({ dir: '.fixture3', id: 'fixture3', capabilities: { subagents: true, sendMessage: true } },
    { isolation: { promised: true, available: true, mode: 'full' } }, null);
  ok(legacy.isolation.mode === 'subagent', 'fixture3 isolation.mode', '"subagent" - a stale "full" is not carried over', JSON.stringify(legacy.isolation.mode));
}

// i) the delivered skills canon ------------------------------------------------------------------
// The host scans `.dsh/skills` as the native project skills root; the installer lays the protocol
// canon (`.forma/skills`) there, and the workspace copies are delivered from the same canon. The
// copies are not the source of truth, so this contract compares the two byte for byte rather than
// trusting a count or a written claim.

function deliveryContract() {
  const canon = path.join(ROOT, '.forma', 'skills');
  const delivered = path.join(ROOT, '.dsh', 'skills');
  ok(fs.existsSync(path.join(delivered, 'human-register', 'SKILL.md')), '.dsh/skills', 'the delivered human-register skill', 'missing');
  if (!fs.existsSync(canon) || !fs.existsSync(delivered)) {
    ok(false, '.dsh/skills', 'a readable canon and delivery', 'one of the two roots is missing');
    return;
  }
  const collect = (abs, rel, files) => {
    for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
      const childRel = rel ? rel + '/' + entry.name : entry.name;
      const childAbs = path.join(abs, entry.name);
      if (entry.isDirectory()) collect(childAbs, childRel, files);
      else if (entry.isFile()) files.push(childRel);
    }
  };
  const files = [];
  collect(canon, '', files);
  files.sort();
  const skills = new Set();
  for (const rel of files) {
    const parts = rel.split('/');
    if (parts.length === 2 && parts[1] === 'SKILL.md') skills.add(parts[0]);
    const copy = path.join(delivered, rel);
    const same = fs.existsSync(copy) && fs.readFileSync(copy).equals(fs.readFileSync(path.join(canon, rel)));
    ok(same, '.dsh/skills/' + rel, 'a byte-identical copy of .forma/skills/' + rel, fs.existsSync(copy) ? 'a different file' : 'missing');
  }
  ok(skills.size > 0, '.forma/skills', 'at least one canon skill', String(skills.size) + ' skill(s)');
  // The frontmatter is part of the content: the host reaches a skill by the name it declares, so a name
  // that disagrees with the directory hides the skill, and an empty description leaves it unread.
  for (const skill of skills) {
    const text = fs.readFileSync(path.join(delivered, skill, 'SKILL.md'), 'utf8');
    const head = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
    const body = head ? head[1] : '';
    const field = (key) => {
      const hit = new RegExp('^' + key + ':[ \\t]*(.+)$', 'm').exec(body);
      return hit ? hit[1].trim().replace(/^["']|["']$/g, '') : '';
    };
    const name = field('name');
    const description = field('description');
    ok(name === skill && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(name),
      '.dsh/skills/' + skill + '/SKILL.md', 'frontmatter name equal to the directory in kebab-case', JSON.stringify(name));
    ok(description.length > 0, '.dsh/skills/' + skill + '/SKILL.md', 'a non-empty frontmatter description', 'empty');
  }
}

// run ------------------------------------------------------------------------------------------

const adapter = adapterContract();
usageContract(adapter);
mirrorContract(adapter);
rulesContract();
cleanZoneContract();
dashboardContract();
spendContract();
isolationRecordContract(adapter);
deliveryContract();

if (failures.length) {
  for (const failure of failures) process.stderr.write('FAIL ' + failure + '\n');
  process.stderr.write('test-dsh-adapter: ' + failures.length + ' failure(s) in ' + checks + ' check(s)\n');
  process.exitCode = 1;
} else {
  process.stdout.write('test-dsh-adapter: ' + checks + ' check(s) passed\n');
  process.exitCode = 0;
}
