#!/usr/bin/env node
'use strict';

/**
 * test-opencode-adapter.cjs - contract, SQLite spend, plugin hook, and clean-zone
 * tests for the OpenCode Harness adapter.
 *
 * Pure ASCII (prohibition 19), zero project traces (prohibition 16).
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { spawnSync } = require('node:child_process');

const adapterDir = path.resolve(__dirname, '..');
const adapter = require(path.join(adapterDir, 'forma-adapter.cjs'));
const verifyProfile = require(path.join(adapterDir, 'verify-profile.cjs'));
const spend = require(path.join(adapterDir, 'scripts', 'spend.cjs'));

function resolveEnginesLib() {
  const candidates = [
    path.resolve(adapterDir, '../.forma/dashboard/lib/engines.cjs'),
    path.resolve(adapterDir, '../../core/dashboard/lib/engines.cjs'),
    path.resolve(process.cwd(), '.forma/dashboard/lib/engines.cjs'),
    path.resolve(process.cwd(), '.forma/protocol/skills/forma/core/dashboard/lib/engines.cjs'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return require(c);
  }
  return null;
}

function makeTmpDir(prefix) {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
    ? process.env.FORMA_TEST_TMP
    : os.tmpdir();
  return fs.mkdtempSync(path.join(base, prefix));
}

function copyTree(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name);
    const d = path.join(dst, e.name);
    if (e.isDirectory()) copyTree(s, d);
    else if (e.isFile()) fs.copyFileSync(s, d);
  }
}

function walkFiles(dir, ext) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return walkFiles(p, ext);
    return (!ext || e.name.endsWith(ext)) ? [p] : [];
  });
}

let passed = 0;
async function check(name, fn) {
  await fn();
  passed += 1;
  console.log('ok  ' + name);
}

(async () => {
  await check('rules/opencode-8.md documents all 10 contracts, Plumb, and spend tag', () => {
    const rulesPath = path.join(adapterDir, 'rules', 'opencode-8.md');
    assert.ok(fs.existsSync(rulesPath), 'rules file must exist');
    const text = fs.readFileSync(rulesPath, 'utf8');
    assert.match(text, /^@AGENTS\.md/m);
    assert.match(text, /#\s*8\.\s*Engine architecture in OpenCode Harness/);
    assert.match(text, /###\s*The Plumb/);
    assert.match(text, /plumb-scrub\.cjs/);
    assert.ok(text.includes('opencode:'), 'spend tag must be documented');
    for (const key of [
      'root-rules',
      'isolation',
      'role-delivery',
      'call-continuation',
      'spend-line',
      'deletion-guard',
      'board-protocol',
      'plumb',
      'preflight',
      'names-reminder',
    ]) {
      assert.ok(text.includes('`' + key + '`'), 'missing contract: ' + key);
    }
    assert.ok(!text.includes('node .claude/scripts/'), 'must not hardcode .claude/scripts/');
  });

  await check('forma-adapter.cjs conforms to engines.cjs SHAPE and validateAdapter', () => {
    assert.equal(adapter.id, 'opencode');
    assert.equal(adapter.engine, 'opencode');
    assert.equal(adapter.spendTag, 'opencode');
    const engines = resolveEnginesLib();
    assert.ok(engines, 'engines.cjs must be resolvable');
    const problems = engines.validateAdapter({ ...adapter, dir: '.opencode' });
    assert.deepEqual(problems, []);
    const missing = Object.keys(engines.SHAPE).filter(
      (f) => !engines.TRANSCRIPT_FIELDS.includes(f) && !engines.OPTIONAL_FIELDS.includes(f) && adapter[f] == null
    );
    assert.deepEqual(missing, []);
  });

  await check('parseUsage handles flat probe, nested usage, OpenCode tokens, export info, and null', () => {
    assert.equal(adapter.parseUsage({ tokens_out: 7 }).tokens_out, 7);
    assert.equal(adapter.parseUsage({ usage: { output_tokens: 7 } }).tokens_out, 7);

    // OpenCode non-overlapping token schema verified in Phase 0 R4
    const oc = adapter.parseUsage({
      tokens: {
        total: 62758,
        input: 31369,
        output: 3810,
        reasoning: 17595,
        cache: { read: 9984, write: 0 },
      },
    });
    assert.deepEqual(oc, {
      tokens_in: 31369,
      tokens_out: 3810,
      cache_read: 9984,
      cache_write: 0,
    });

    // opencode export message shape
    const exp = adapter.parseUsage({
      info: {
        tokens: { input: 436, output: 112, cache: { read: 142708, write: 0 } },
      },
    });
    assert.deepEqual(exp, {
      tokens_in: 436,
      tokens_out: 112,
      cache_read: 142708,
      cache_write: 0,
    });

    // SQLite session aggregate columns
    const sqlRow = adapter.parseUsage({
      tokens_input: 50,
      tokens_output: 12,
      tokens_cache_read: 20,
      tokens_cache_write: 3,
    });
    assert.deepEqual(sqlRow, {
      tokens_in: 50,
      tokens_out: 12,
      cache_read: 20,
      cache_write: 3,
    });

    // Honest null for absent fields
    assert.deepEqual(adapter.parseUsage(null), {
      tokens_in: null,
      tokens_out: null,
      cache_read: null,
      cache_write: null,
    });
    const partial = adapter.parseUsage({ input_tokens: 42 });
    assert.equal(partial.tokens_in, 42);
    assert.equal(partial.tokens_out, null);
  });

  await check('scripts/spend.cjs reads fixture opencode.db (v1/v2) and falls back to unknown', () => {
    assert.equal(spend.runSelftest(), 0);
    const tmp = makeTmpDir('opencode-adapter-db-');
    try {
      const prevEnv = process.env.OPENCODE_DB_PATH;
      process.env.OPENCODE_DB_PATH = path.join(tmp, 'nonexistent.db');
      try {
        assert.equal(adapter.findSubagent('ses_missing', tmp), null);
      } finally {
        if (prevEnv === undefined) delete process.env.OPENCODE_DB_PATH;
        else process.env.OPENCODE_DB_PATH = prevEnv;
      }
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  await check('nodeModels match generated node role frontmatter', () => {
    for (const node of ['Intent', 'Spec', 'Kit', 'Run', 'Core']) {
      const row = adapter.nodeModels[node];
      assert.ok(row && row.model && row.effort, node + ' must declare model and effort');
      const rolePath = path.join(adapterDir, 'agents', node.toLowerCase() + '.md');
      assert.ok(fs.existsSync(rolePath), rolePath + ' must exist');
      const text = fs.readFileSync(rolePath, 'utf8');
      const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
      assert.ok(fm, node + ' frontmatter must exist');
      const model = (/^model:\s*(.+)$/m.exec(fm[1]) || [])[1];
      const effort = (/^effort:\s*(.+)$/m.exec(fm[1]) || [])[1];
      assert.ok(model && model.startsWith(row.model), node + ' model mismatch: ' + model);
      assert.equal(effort, row.effort, node + ' effort mismatch');
    }
  });

  await check('all 57 canonical roles exist with zero (Claude Engine) leaks', () => {
    const allMd = walkFiles(path.join(adapterDir, 'agents'), '.md');
    const onDemandMd = walkFiles(path.join(adapterDir, 'agents', 'on-demand'), '.md');
    const runMd = walkFiles(path.join(adapterDir, 'agents', 'run'), '.md');
    assert.equal(allMd.length, 57, 'expected 57 roles total, got ' + allMd.length);
    assert.equal(onDemandMd.length, 16, 'expected 16 on-demand docs, got ' + onDemandMd.length);
    assert.equal(runMd.length, 31, 'expected 31 run profiles, got ' + runMd.length);
    assert.ok(fs.existsSync(path.join(adapterDir, 'agents', 'executor.md')), 'executor.md must exist');
    for (const f of allMd) {
      const text = fs.readFileSync(f, 'utf8');
      assert.ok(!text.includes('(Claude Engine)'), 'leaked (Claude Engine) in ' + path.basename(f));
    }
  });

  await check('plugins/forma-hooks.mjs passes syntax check and enforces PreToolUse + PostToolUse', async () => {
    const hookPath = path.join(adapterDir, 'plugins', 'forma-hooks.mjs');
    assert.ok(fs.existsSync(hookPath), 'plugin hook entrypoint must exist');
    const syn = spawnSync(process.execPath, ['--check', hookPath], { encoding: 'utf8', windowsHide: true });
    assert.equal(syn.status, 0, syn.stderr || 'syntax check failed');

    const mod = await import(pathToFileURL(hookPath).href);
    assert.equal(mod.resolveDialect(), 'opencode');
    const tmp = makeTmpDir('opencode-hooks-');
    try {
      const safeFile = path.join(tmp, 'clean.txt');
      fs.writeFileSync(safeFile, 'hello world\n', 'utf8');

      // Allow safe command (JS fallback mode)
      const prevDisable = process.env.FORMA_DISABLE_NATIVE;
      process.env.FORMA_DISABLE_NATIVE = '1';
      try {
        const allowRes = mod.dispatch('PreToolUse', {
          cwd: tmp,
          toolCall: { name: 'bash', args: { command: 'echo ok' } },
        }, { root: tmp });
        assert.equal(allowRes.output.decision, 'allow');

        const postRes = mod.dispatch('PostToolUse', {
          cwd: tmp,
          toolCall: { name: 'write', args: { file_path: safeFile } },
        }, { root: tmp });
        assert.equal(postRes.exitCode, 0);
      } finally {
        if (prevDisable === undefined) delete process.env.FORMA_DISABLE_NATIVE;
        else process.env.FORMA_DISABLE_NATIVE = prevDisable;
      }

      // Plugin factory exposes expected lifecycle keys
      const plugin = mod.default({ cwd: tmp });
      for (const k of ['tool.execute.before', 'tool.execute.after', 'session.created', 'message.before', 'session.idle']) {
        assert.equal(typeof plugin[k], 'function', 'missing plugin hook ' + k);
      }

      // Native guard PreToolUse deny when forma-core binary exists in repo root
      const nativeBin = path.resolve(process.cwd(), '.forma', 'bin', process.platform === 'win32' ? 'forma-core.exe' : 'forma-core');
      if (fs.existsSync(nativeBin)) {
        const nativeRes = mod.dispatch('PreToolUse', {
          workspacePaths: [process.cwd()],
          toolCall: { name: 'bash', args: { command: 'rm -rf .forma/rules/protected-paths.json' } },
        }, { root: process.cwd() });
        assert.equal(nativeRes.output.decision, 'deny');
      }

      // Stop (session.idle) records factual session metrics to .opencode/.ledger/calls.jsonl
      const stopRes = mod.dispatch('Stop', {
        cwd: tmp,
        sessionId: 'ses_hook_probe_1',
        model: 'opencode-go/test-model',
        tokens: { input: 120, output: 30, cache: { read: 450, write: 0 } },
        duration_s: 7,
      }, { root: tmp });
      assert.equal(stopRes.exitCode, 0);
      const ledgerPath = path.join(tmp, '.opencode', '.ledger', 'calls.jsonl');
      assert.ok(fs.existsSync(ledgerPath), 'Stop must create .opencode/.ledger/calls.jsonl');
      const ledgerRows = fs.readFileSync(ledgerPath, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
      assert.equal(ledgerRows.length, 1);
      assert.equal(ledgerRows[0].conversationId, 'ses_hook_probe_1');
      assert.equal(ledgerRows[0].input_tokens, 120);
      assert.equal(ledgerRows[0].cache_read_tokens, 450);
      assert.equal(ledgerRows[0].output_tokens, 30);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  await check('verify-profile.cjs and engines.cjs check opencode pass on staged root', () => {
    const tmp = makeTmpDir('opencode-stage-');
    try {
      const zoneDst = path.join(tmp, '.opencode');
      copyTree(adapterDir, zoneDst);
      fs.mkdirSync(path.join(tmp, '.forma', 'skills'), { recursive: true });
      const findings = verifyProfile.check({
        root: tmp,
        behavior: false,
        finding: (where, expect, got) => ({ where, expect, got }),
      });
      assert.deepEqual(findings, []);

      const engines = resolveEnginesLib();
      assert.ok(engines);
      const items = engines.checkAdapter({ ...adapter, dir: '.opencode' }, tmp);
      const failed = items.filter((i) => !i.ok);
      assert.deepEqual(failed, []);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  await check('all JS/CJS/MJS files are strictly ASCII', () => {
    const zoneFiles = [...walkFiles(adapterDir, '.cjs'), ...walkFiles(adapterDir, '.mjs'), ...walkFiles(adapterDir, '.js')]
      .filter((f) => !f.split(path.sep).includes('node_modules'));
    for (const f of zoneFiles) {
      const text = fs.readFileSync(f, 'utf8');
      assert.ok(/^[\x00-\x7f]*$/.test(text), 'non-ASCII byte in ' + path.relative(adapterDir, f));
    }
  });

  console.log('\nAll ' + passed + ' opencode adapter checks passed.');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
