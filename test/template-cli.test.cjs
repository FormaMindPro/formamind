'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const CLI = path.resolve(__dirname, '..', 'skills', 'forma', 'core', 'extensions', 'template-cli.cjs');
const tplCli = require(CLI);

function tmpBase() {
  const base = process.env.FORMA_TEST_TMP || os.tmpdir();
  fs.mkdirSync(base, { recursive: true });
  return fs.mkdtempSync(path.join(base, 'forma-tpl-test-'));
}

function writeFile(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content);
}

function setupAdapters(rootDir) {
  for (const eng of ['eng-a', 'eng-b']) {
    writeFile(
      path.join(rootDir, '.' + eng, 'forma-adapter.cjs'),
      `'use strict';\nmodule.exports = { engine: '${eng}', sources: { skillsDir: '.${eng}/skills', scriptsDir: '.${eng}/scripts', runRolesDir: '.${eng}/agents/run' } };\n`
    );
  }
}

function setupProjectMd(rootDir) {
  writeFile(
    path.join(rootDir, 'project', 'config', 'PROJECT.md'),
    [
      '# Project configuration',
      '**Project template** <!-- k:template -->:',
      '| Field | Value |',
      '|---|---|',
      '| Name <!-- k:name --> | - |',
      '| Source <!-- k:source --> | - |',
      '| Status <!-- k:status --> | `none` |',
      '',
    ].join('\n')
  );
}

function createCleanSource(rootDir) {
  setupAdapters(rootDir);
  setupProjectMd(rootDir);
  writeFile(
    path.join(rootDir, 'project', 'config', 'ROUTE.md'),
    '# Route\n\n## Steps\n\n| N | Step |\n|---|---|\n| 1 | Build |\n'
  );
  writeFile(
    path.join(rootDir, 'project', 'goals', 'goal-01', 'GOAL.md'),
    '# Goal 01\n\nDeliver clean static output.\n'
  );
  writeFile(
    path.join(rootDir, 'project', 'extensions', 'template', 'shared', 'skills', 'clean-skill', 'SKILL.md'),
    '---\nname: clean-skill\n---\n# Clean Skill\n'
  );
}

function runCli(args) {
  return spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });
}

test('computeTreeDigest is deterministic across CRLF and LF text files and skips template.json', (t) => {
  const work = tmpBase();
  t.after(() => fs.rmSync(work, { recursive: true, force: true }));

  const dirLf = path.join(work, 'lf');
  const dirCrlf = path.join(work, 'crlf');

  writeFile(path.join(dirLf, 'ROUTE.md'), '# Route\n\n## Steps\n\nLine 1\nLine 2\n');
  writeFile(path.join(dirLf, 'goals', 'g1.md'), 'Alpha\nBeta\n');
  writeFile(path.join(dirLf, 'template.json'), '{"version":"1.0.0"}\n');

  writeFile(path.join(dirCrlf, 'ROUTE.md'), '# Route\r\n\r\n## Steps\r\n\r\nLine 1\r\nLine 2\r\n');
  writeFile(path.join(dirCrlf, 'goals', 'g1.md'), 'Alpha\r\nBeta\r\n');
  writeFile(path.join(dirCrlf, 'template.json'), '{"version":"9.9.9","treeDigest":"sha256:0000"}\r\n');

  const dLf = tplCli.computeTreeDigest(dirLf);
  const dCrlf = tplCli.computeTreeDigest(dirCrlf);

  assert.match(dLf, /^sha256:[a-f0-9]{64}$/);
  assert.equal(dCrlf, dLf);

  // Binary file containing NUL byte must not normalize 0x0d 0x0a sequences
  const binA = Buffer.from([0x00, 0x01, 0x0d, 0x0a, 0x02]);
  const binB = Buffer.from([0x00, 0x01, 0x0a, 0x02]);
  writeFile(path.join(dirLf, 'assets', 'icon.bin'), binA);
  writeFile(path.join(dirCrlf, 'assets', 'icon.bin'), binB);
  assert.notEqual(tplCli.computeTreeDigest(dirCrlf), tplCli.computeTreeDigest(dirLf));
});

test('clean template packs with requiredConsents [] and applies without --consent', (t) => {
  const work = tmpBase();
  t.after(() => fs.rmSync(work, { recursive: true, force: true }));

  const src = path.join(work, 'src');
  const packDir = path.join(work, 'packed', 'clean-tpl');
  const dst = path.join(work, 'dst');
  createCleanSource(src);
  setupAdapters(dst);
  setupProjectMd(dst);

  const packRes = runCli(['pack', '--root', src, '--name', 'clean-tpl', '--out', packDir, '--json']);
  assert.equal(packRes.status, 0, packRes.stderr);
  const packed = JSON.parse(packRes.stdout);
  assert.deepEqual(packed.manifest.requiredConsents, []);
  assert.match(packed.manifest.treeDigest, /^sha256:[a-f0-9]{64}$/);

  const checkRes = runCli(['check', '--root', dst, '--dir', packDir, '--json']);
  assert.equal(checkRes.status, 0, checkRes.stdout);
  assert.equal(JSON.parse(checkRes.stdout).ok, true);

  const applyRes = runCli(['apply', packDir, '--root', dst, '--yes', '--json']);
  assert.equal(applyRes.status, 0, applyRes.stdout + applyRes.stderr);
  assert.equal(fs.existsSync(path.join(dst, 'project', 'config', 'ROUTE.md')), true);
  assert.equal(fs.existsSync(path.join(dst, '.eng-a', 'skills', 'clean-skill', 'SKILL.md')), true);
});

test('tampering a file after pack fails check and apply with treeDigest mismatch', (t) => {
  const work = tmpBase();
  t.after(() => fs.rmSync(work, { recursive: true, force: true }));

  const src = path.join(work, 'src');
  const packDir = path.join(work, 'packed', 'tamper-tpl');
  const dst = path.join(work, 'dst');
  createCleanSource(src);
  setupAdapters(dst);
  setupProjectMd(dst);

  const packed = tplCli.packTemplate({ root: src, name: 'tamper-tpl', out: packDir });
  assert.equal(packed.ok, true);

  // Tamper with a packed file
  fs.appendFileSync(path.join(packDir, 'ROUTE.md'), '\n# injected\n', 'utf8');

  const checkRes = runCli(['check', '--root', dst, '--dir', packDir, '--json']);
  assert.equal(checkRes.status, 1);
  const checkDoc = JSON.parse(checkRes.stdout);
  assert.equal(checkDoc.ok, false);
  assert.ok(checkDoc.findings.some((f) => f.address === 'template.json#treeDigest'));

  const applyRes = runCli(['apply', packDir, '--root', dst, '--yes', '--json']);
  assert.equal(applyRes.status, 1);
  const applyDoc = JSON.parse(applyRes.stdout);
  assert.equal(applyDoc.ok, false);
  assert.match(applyDoc.error, /treeDigest mismatch/i);
  assert.equal(fs.existsSync(path.join(dst, 'project', 'config', 'ROUTE.md')), false);
});

test('template with hooks/ or mcp requires --consent even when --yes is passed', (t) => {
  const work = tmpBase();
  t.after(() => fs.rmSync(work, { recursive: true, force: true }));

  const src = path.join(work, 'src');
  const packDir = path.join(work, 'packed', 'hooks-tpl');
  const dst = path.join(work, 'dst');
  createCleanSource(src);
  writeFile(
    path.join(src, 'project', 'extensions', 'template', 'eng-a', 'hooks', 'guard.sh'),
    '#!/usr/bin/env sh\nexit 0\n'
  );
  setupAdapters(dst);
  setupProjectMd(dst);

  const packed = tplCli.packTemplate({ root: src, name: 'hooks-tpl', out: packDir });
  assert.deepEqual(packed.manifest.requiredConsents, ['hooks']);

  // Fails even with --yes if --consent is omitted
  const denied = runCli(['apply', packDir, '--root', dst, '--yes', '--json']);
  assert.equal(denied.status, 1);
  const deniedDoc = JSON.parse(denied.stdout);
  assert.equal(deniedDoc.ok, false);
  assert.match(deniedDoc.error, /consent/i);
  assert.match(deniedDoc.error, /hooks/);
  assert.equal(fs.existsSync(path.join(dst, 'project', 'config', 'ROUTE.md')), false);

  // Succeeds with --consent hooks
  const okRes = runCli(['apply', packDir, '--root', dst, '--yes', '--consent', 'hooks', '--json']);
  assert.equal(okRes.status, 0, okRes.stdout + okRes.stderr);
  assert.equal(fs.existsSync(path.join(dst, '.eng-a', 'hooks', 'guard.sh')), true);
});

test('repeatable and comma-separated --consent supports hooks, mcp, scripts, network', (t) => {
  const work = tmpBase();
  t.after(() => fs.rmSync(work, { recursive: true, force: true }));

  const src = path.join(work, 'src');
  const packDir = path.join(work, 'packed', 'full-tpl');
  const dst = path.join(work, 'dst');
  createCleanSource(src);
  writeFile(
    path.join(src, 'project', 'config', 'TEMPLATE.json'),
    JSON.stringify({ requiredConsents: ['network'] })
  );
  writeFile(
    path.join(src, '.mcp.json'),
    JSON.stringify({ mcpServers: { api: { type: 'http', url: 'https://api.example.test/mcp' } } })
  );
  writeFile(
    path.join(src, 'project', 'extensions', 'template', 'eng-a', 'hooks', 'pre.hook.cjs'),
    '\'use strict\';\n'
  );
  writeFile(
    path.join(src, 'project', 'extensions', 'template', 'shared', 'scripts', 'tool.cjs'),
    '\'use strict\';\n'
  );
  setupAdapters(dst);
  setupProjectMd(dst);

  const packed = tplCli.packTemplate({ root: src, name: 'full-tpl', out: packDir });
  assert.deepEqual(packed.manifest.requiredConsents, ['hooks', 'mcp', 'scripts', 'network']);

  // Partial consent must still fail
  const partial = runCli(['apply', packDir, '--root', dst, '--yes', '--consent', 'hooks,mcp', '--json']);
  assert.equal(partial.status, 1);
  assert.match(JSON.parse(partial.stdout).error, /scripts, network/);

  // Repeatable + comma-separated --consent grants all four
  const full = runCli([
    'apply', packDir, '--root', dst, '--yes',
    '--consent', 'hooks,mcp', '--consent', 'scripts', '--consent=network', '--json',
  ]);
  assert.equal(full.status, 0, full.stdout + full.stderr);
  assert.equal(fs.existsSync(path.join(dst, 'project', 'config', 'template-mcp.json')), true);
});

test('symlink inside template directory is rejected by check and apply (lstat unit mock + OS junction/symlink)', (t) => {
  const work = tmpBase();
  t.after(() => fs.rmSync(work, { recursive: true, force: true }));

  const src = path.join(work, 'src');
  const packDir = path.join(work, 'packed', 'sym-tpl');
  const dst = path.join(work, 'dst');
  createCleanSource(src);
  setupAdapters(dst);
  setupProjectMd(dst);
  tplCli.packTemplate({ root: src, name: 'sym-tpl', out: packDir });

  // 1. Deterministic unit-mocked lstatSync check (independent of OS symlink privileges)
  const evilPath = path.join(packDir, 'extensions', 'shared', 'skills', 'clean-skill', 'SKILL.md');
  const origLstat = fs.lstatSync;
  t.mock.method(fs, 'lstatSync', (p, opts) => {
    const st = origLstat.call(fs, p, opts);
    if (path.resolve(String(p)) === path.resolve(evilPath)) {
      return {
        isSymbolicLink: () => true,
        isDirectory: () => false,
        isFile: () => false,
      };
    }
    return st;
  });

  const chkMock = tplCli.checkTemplate({ root: dst, dir: packDir });
  assert.equal(chkMock.ok, false);
  assert.ok(
    chkMock.findings.some((f) => f.found === 'symbolic link' && f.address.includes('SKILL.md')),
    'checkTemplate flags symlink with relative path'
  );
  assert.throws(
    () => tplCli.applyTemplate(packDir, { root: dst, yes: true }),
    /symlink not allowed in template: .*SKILL\.md/
  );
  assert.throws(
    () => tplCli.computeTreeDigest(packDir),
    /symlink not allowed in template: .*SKILL\.md/
  );

  t.mock.restoreAll();

  // 2. Real filesystem symlink or Windows junction test via CLI subprocess
  const extDir = path.join(work, 'outside-secret');
  writeFile(path.join(extDir, 'leak.txt'), 'secret\n');
  const linkPath = path.join(packDir, 'extensions', 'linked-dir');
  let created = false;
  try {
    fs.symlinkSync(extDir, linkPath, process.platform === 'win32' ? 'junction' : 'dir');
    created = true;
  } catch {
    created = false;
  }
  if (created) {
    const chkCli = runCli(['check', '--root', dst, '--dir', packDir, '--json']);
    assert.equal(chkCli.status, 1);
    const chkDoc = JSON.parse(chkCli.stdout);
    assert.ok(chkDoc.findings.some((f) => f.found === 'symbolic link' && f.address.includes('linked-dir')));

    const appCli = runCli(['apply', packDir, '--root', dst, '--yes', '--json']);
    assert.equal(appCli.status, 1);
    assert.match(JSON.parse(appCli.stdout).error, /symlink not allowed.*linked-dir/);
    assert.equal(fs.existsSync(path.join(dst, 'project', 'config', 'ROUTE.md')), false);
  }
});

test('pack refuses dirty workspace with hygiene violations unless exempted or --allow-dirty with reason', (t) => {
  const work = tmpBase();
  t.after(() => fs.rmSync(work, { recursive: true, force: true }));

  const src = path.join(work, 'src');
  const packDir = path.join(work, 'packed', 'hygiene-tpl');
  createCleanSource(src);
  writeFile(path.join(src, 'assets', 'junk.bak'), 'stale backup');

  // 1. Blocked when forbidden assets/junk.bak exists
  const blocked = runCli(['pack', '--root', src, '--name', 'hygiene-tpl', '--out', packDir, '--json']);
  assert.equal(blocked.status, 1);
  const blockedDoc = JSON.parse(blocked.stdout);
  assert.equal(blockedDoc.ok, false);
  assert.match(blockedDoc.error, /1 violation\(s\)/);
  assert.match(blockedDoc.error, /assets\/junk\.bak/);
  assert.match(blockedDoc.error, /--allow-dirty/);
  assert.equal(fs.existsSync(packDir), false);

  // 2. Refused when --allow-dirty has empty or missing reason
  const emptyReason = runCli(['pack', '--root', src, '--name', 'hygiene-tpl', '--out', packDir, '--allow-dirty', '', '--json']);
  assert.equal(emptyReason.status, 1);
  assert.match(JSON.parse(emptyReason.stdout).error, /non-empty reason/i);

  const missingReason = runCli(['pack', '--root', src, '--name', 'hygiene-tpl', '--out', packDir, '--allow-dirty', '--json']);
  assert.equal(missingReason.status, 1);
  assert.match(JSON.parse(missingReason.stdout).error, /non-empty reason/i);

  // 3. Allowed with warning and hygiene_override when --allow-dirty "legacy artifact" is passed
  const overridden = runCli([
    'pack', '--root', src, '--name', 'hygiene-tpl', '--out', packDir,
    '--allow-dirty', 'legacy artifact', '--json',
  ]);
  assert.equal(overridden.status, 0, overridden.stdout + overridden.stderr);
  const overriddenDoc = JSON.parse(overridden.stdout);
  assert.equal(overriddenDoc.ok, true);
  assert.equal(overriddenDoc.hygiene_override, 'legacy artifact');
  assert.match(overridden.stderr, /WARNING/i);
  assert.match(overridden.stderr, /legacy artifact/);

  // 4. Allowed cleanly when assets/junk.bak is exempted in project/config/HYGIENE.json
  const packExemptDir = path.join(work, 'packed', 'hygiene-exempt-tpl');
  writeFile(
    path.join(src, 'project', 'config', 'HYGIENE.json'),
    JSON.stringify({ version: 1, exceptions: ['assets/junk.bak'] })
  );
  const exempted = runCli(['pack', '--root', src, '--name', 'hygiene-tpl', '--out', packExemptDir, '--json']);
  assert.equal(exempted.status, 0, exempted.stdout + exempted.stderr);
  const exemptedDoc = JSON.parse(exempted.stdout);
  assert.equal(exemptedDoc.ok, true);
  assert.equal(exemptedDoc.hygiene_override, undefined);
});

test('parseExternalTemplateSpec parses github, git URL, and local path specs while ignoring built-in names', () => {
  assert.equal(tplCli.parseExternalTemplateSpec('none'), null);
  assert.equal(tplCli.parseExternalTemplateSpec('default'), null);
  assert.equal(tplCli.parseExternalTemplateSpec('formastack'), null);

  const gh = tplCli.parseExternalTemplateSpec('github:Acme/my-stack#v1.2.0//templates/saas');
  assert.equal(gh.kind, 'git');
  assert.equal(gh.url, 'https://github.com/Acme/my-stack.git');
  assert.equal(gh.ref, 'v1.2.0');
  assert.equal(gh.subdir, 'templates/saas');
  assert.equal(gh.defaultName, 'saas');

  const url = tplCli.parseExternalTemplateSpec('https://example.com/team/tpl.git#main');
  assert.equal(url.kind, 'git');
  assert.equal(url.url, 'https://example.com/team/tpl.git');
  assert.equal(url.ref, 'main');
  assert.equal(url.defaultName, 'tpl');

  const rel = tplCli.parseExternalTemplateSpec('./my-local-template', process.cwd());
  assert.equal(rel.kind, 'path');
  assert.equal(rel.defaultName, 'my-local-template');
});
