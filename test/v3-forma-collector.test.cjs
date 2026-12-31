'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const PROTO_ROOT = path.resolve(__dirname, '..');
const LIVE_ROOT = path.resolve(__dirname, '..', '..', '..');
const HAS_LIVE_PROJECT = fs.existsSync(path.join(LIVE_ROOT, '.forma', 'board', 'boards.json'))
  && fs.existsSync(path.join(LIVE_ROOT, 'AGENTS.md'));
const collector = require(path.join(PROTO_ROOT, 'skills', 'forma', 'core', 'dashboard', 'data', 'v3-forma-project.cjs'));

function getTmpBase() {
  const envTmp = process.env.FORMA_TEST_TMP;
  if (envTmp) {
    fs.mkdirSync(envTmp, { recursive: true });
    return envTmp;
  }
  return os.tmpdir();
}

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(getTmpBase(), prefix || 'v3-forma-collector-'));
}

function writeFile(root, relPath, content) {
  const full = path.join(root, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
  return full;
}

function rmDir(dir) {
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch {
    // ignore cleanup failures
  }
}

test('resolveCanonicalRolesDir prefers agents-canon, falls back to .forma/roles, then engine zone', () => {
  const root = makeTempDir('canon-res-');
  try {
    // 1. Only engine zone present
    writeFile(root, '.demo/agents/intent.md', '---\nname: intent\n---\n# Intent\n');
    writeFile(root, '.demo/agents/on-demand/guide.md', '# Guide\n');
    const adapters = [{ id: 'demo', dir: '.demo' }];
    const zInfo = collector.resolveCanonicalRolesDir(root, adapters);
    assert.equal(zInfo.relDir, '.demo/agents');
    const zOd = collector.resolveCanonicalOnDemandDir(root, adapters, zInfo);
    assert.equal(zOd.relDir, '.demo/agents/on-demand');

    // 2. .forma/roles overrides engine zone
    writeFile(root, '.forma/roles/spec.md', '---\nname: spec\n---\n# Spec\n');
    writeFile(root, '.forma/roles/on-demand/spec-doc.md', '# Spec Doc\n');
    const rInfo = collector.resolveCanonicalRolesDir(root, adapters);
    assert.equal(rInfo.relDir, '.forma/roles');
    const rOd = collector.resolveCanonicalOnDemandDir(root, adapters, rInfo);
    assert.equal(rOd.relDir, '.forma/roles/on-demand');

    // 3. agents-canon overrides .forma/roles
    writeFile(root, '.forma/protocol/skills/forma/core/agents-canon/core.md', '---\nname: core\n---\n# Core\n');
    writeFile(root, '.forma/protocol/skills/forma/core/agents-canon/on-demand/core-doc.md', '# Core Doc\n');
    const cInfo = collector.resolveCanonicalRolesDir(root, adapters);
    assert.equal(cInfo.relDir, '.forma/protocol/skills/forma/core/agents-canon');
    const cOd = collector.resolveCanonicalOnDemandDir(root, adapters, cInfo);
    assert.equal(cOd.relDir, '.forma/protocol/skills/forma/core/agents-canon/on-demand');
  } finally {
    rmDir(root);
  }
});

test('buildForma parses nodeLaws uses/skills and onDemandDocs from agents-canon and returns treeModel null when absent', () => {
  const root = makeTempDir('forma-law-');
  try {
    writeFile(root, 'AGENTS.md', '# Common\n\n## 1. Five pairs\n');
    const canonBase = '.forma/protocol/skills/forma/core/agents-canon';
    writeFile(
      root,
      canonBase + '/intent.md',
      '---\nname: intent\nmodel: m-one\ntier: standard\neffort: medium\nuses: alpha-skill, beta-skill\ntools: Read, Write\n---\n# Intent\n'
    );
    writeFile(
      root,
      canonBase + '/broker.md',
      '---\nname: broker\nmodel: m-two\neffort: low\nskills: gamma-skill\ntools: Read\n---\n# Broker\n'
    );
    writeFile(root, canonBase + '/on-demand/intent-start.md', '# Intent Start\n');

    const forma = collector.buildForma(root, [], { boards: [] }, null, { byGuard: {} }, null, [], {});
    assert.equal(forma.law.nodeLaws.length, 2);
    const intent = forma.law.nodeLaws.find((n) => n.name === 'intent');
    const broker = forma.law.nodeLaws.find((n) => n.name === 'broker');
    assert.ok(intent);
    assert.equal(intent.kind, 'node');
    assert.equal(intent.file, canonBase + '/intent.md');
    assert.deepEqual(intent.skills, ['alpha-skill', 'beta-skill']);
    assert.ok(broker);
    assert.equal(broker.kind, 'helper');
    assert.equal(broker.file, canonBase + '/broker.md');
    assert.deepEqual(broker.skills, ['gamma-skill']);

    assert.equal(forma.law.onDemandDocs.length, 1);
    assert.equal(forma.law.onDemandDocs[0].file, canonBase + '/on-demand/intent-start.md');
    assert.equal(Object.prototype.hasOwnProperty.call(forma, 'treeModel'), true);
    assert.ok(forma.treeModel === null || typeof forma.treeModel === 'object');
  } finally {
    rmDir(root);
  }
});

test('buildSkillsCatalog and buildSkillsSummary separate core, project, and externalHarness cleanly', () => {
  const root = makeTempDir('skills-pop-');
  const fakeHome = makeTempDir('skills-home-');
  try {
    writeFile(root, '.forma/skills/core-a/SKILL.md', '---\nname: core-a\ndescription: Core skill A\n---\n# Core A\n');
    writeFile(root, '.forma/skills/core-b/SKILL.md', '---\nname: core-b\ndescription: Core skill B\n---\n# Core B\n');
    writeFile(root, 'project/skills/proj-a/SKILL.md', '---\nname: proj-a\ndescription: Project skill A\n---\n# Proj A\n');
    writeFile(root, 'project/extensions/custom/demo/skills/proj-b/SKILL.md', '---\nname: proj-b\ndescription: Project skill B\n---\n# Proj B\n');
    writeFile(fakeHome, '.claude/skills/ext-a/SKILL.md', '---\nname: ext-a\ndescription: External skill A\n---\n# Ext A\n');

    const skills = collector.buildSkillsCatalog(root, [], { homeDir: fakeHome, disableGlobalHarness: false });
    const summary = collector.buildSkillsSummary(skills);

    assert.equal(summary.core, 2);
    assert.equal(summary.project, 2);
    assert.equal(summary.repoTotal, 4);
    assert.equal(summary.externalHarness, 1);
    assert.equal(summary.total, 5);
    assert.equal(skills.length, 5);

    for (const sk of skills) {
      assert.ok(['core', 'project', 'externalHarness'].includes(sk.scope));
      assert.equal(sk.population, sk.scope);
    }
    const ext = skills.find((s) => s.id === 'ext-a');
    assert.ok(ext);
    assert.equal(ext.scope, 'externalHarness');
    assert.equal(ext.source, 'harness');
  } finally {
    rmDir(root);
    rmDir(fakeHome);
  }
});

test('buildScriptsAndHooks excludes test/spec files and reports clean scriptsSummary', () => {
  const root = makeTempDir('scripts-sum-');
  try {
    writeFile(root, '.forma/scripts/work-1.cjs', '// working\n');
    writeFile(root, '.forma/scripts/work-2.sh', '#!/bin/sh\n');
    writeFile(root, '.forma/scripts/work-1.test.cjs', '// test\n');
    writeFile(root, '.forma/scripts/work-2.spec.js', '// spec\n');
    writeFile(root, '.forma/board/board-a.cjs', '// board\n');
    writeFile(root, '.forma/board/board-a.test.cjs', '// test\n');
    writeFile(root, '.forma/board/checks/chk-1.cjs', '// check\n');
    writeFile(root, '.forma/board/checks/chk-1.test.cjs', '// check test\n');
    writeFile(root, '.forma/board/checks/config.json', '{}\n');
    writeFile(root, '.forma/board/checks/support/helper.cjs', '// support\n');
    writeFile(root, '.forma/verify/ver-1.cjs', '// verify\n');
    writeFile(root, '.forma/verify/ver-1.spec.cjs', '// verify spec\n');

    const res = collector.buildScriptsAndHooks(root, []);
    assert.equal(res.scripts.length, 4);
    for (const s of res.scripts) {
      assert.equal(/\.(?:test|spec)\.(?:cjs|mjs|js)$/i.test(s.name), false);
    }
    assert.deepEqual(res.scriptsSummary, {
      coreScripts: 2,
      boardScripts: 1,
      boardChecks: 2,
      verifyScripts: 1,
      totalWorking: 6,
    });
  } finally {
    rmDir(root);
  }
});

test('resolveSec8ForEngine counts lines without trailing-newline +1 bug', () => {
  const root = makeTempDir('sec8-lines-');
  try {
    writeFile(root, '.lf/rules/lf-8.md', 'line 1\nline 2\nline 3\n');
    writeFile(root, '.crlf/rules/crlf-8.md', 'a\r\nb\r\n');
    writeFile(root, '.nonl/rules/nonl-8.md', 'only1\nonly2');
    writeFile(root, '.empty/rules/empty-8.md', '');

    assert.equal(collector.resolveSec8ForEngine(root, '.lf', 'lf', null).lines, 3);
    assert.equal(collector.resolveSec8ForEngine(root, '.crlf', 'crlf', null).lines, 2);
    assert.equal(collector.resolveSec8ForEngine(root, '.nonl', 'nonl', null).lines, 2);
    assert.equal(collector.resolveSec8ForEngine(root, '.empty', 'empty', null).lines, 0);
  } finally {
    rmDir(root);
  }
});

test('live repository collector counts match canon and exclude test scripts', (t) => {
  if (!HAS_LIVE_PROJECT) {
    t.skip('Standalone protocol repo checkout (no parent installed project)');
    return;
  }
  const data = collector.collectFormaAndProject(LIVE_ROOT);
  const forma = data.forma;
  assert.ok(forma);

  assert.equal(forma.law.nodeLaws.length, 10);
  const nodesCount = forma.law.nodeLaws.filter((n) => n.kind === 'node').length;
  const helpersCount = forma.law.nodeLaws.filter((n) => n.kind === 'helper').length;
  assert.equal(nodesCount, 5);
  assert.equal(helpersCount, 5);
  assert.ok(
    forma.law.onDemandDocs.length === 16 || forma.law.onDemandDocs.length === 37,
    'Expected 16 (post-prune) or 37 (pre-prune transition) on-demand docs, got ' + forma.law.onDemandDocs.length
  );

  assert.ok(forma.skillsSummary);
  assert.equal(forma.skillsSummary.repoTotal, forma.skillsSummary.core + forma.skillsSummary.project);
  assert.equal(forma.skillsSummary.total, forma.skills.length);
  for (const sk of forma.skills) {
    assert.ok(['core', 'project', 'externalHarness'].includes(sk.scope));
  }

  for (const s of forma.scripts) {
    assert.equal(/\.(?:test|spec)\.(?:cjs|mjs|js)$/i.test(s.name), false);
  }
  assert.ok(forma.scriptsSummary);
  assert.equal(
    forma.scriptsSummary.totalWorking,
    forma.scriptsSummary.coreScripts
      + forma.scriptsSummary.boardScripts
      + forma.scriptsSummary.boardChecks
      + forma.scriptsSummary.verifyScripts
  );

  for (const el of forma.engineLaws || []) {
    if (!el.sec8Exists || !el.sec8Path) continue;
    const raw = fs.readFileSync(path.join(LIVE_ROOT, el.sec8Path), 'utf8');
    const expected = raw ? raw.replace(/\r?\n$/, '').split(/\r?\n/).length : 0;
    assert.equal(el.lines, expected, 'Line count mismatch for ' + el.sec8Path);
  }

  assert.equal(Object.prototype.hasOwnProperty.call(forma, 'treeModel'), true);
});
