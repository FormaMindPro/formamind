'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const PROTO = path.resolve(__dirname, '..');
const PLUMB_PATH = path.join(PROTO, 'skills', 'forma', 'core', 'plumb', 'plumb-run.cjs');
const GUARD_PATH = path.join(PROTO, 'skills', 'forma', 'core', 'rules', 'guard-run-role.cjs');
const AGENTS_CANON = path.join(PROTO, 'skills', 'forma', 'core', 'agents-canon');

const { checkRunRole } = require(GUARD_PATH);
const { buildCatalog, extensionRunDirs, canonicalRunDirs } = require(PLUMB_PATH);

function makeTmpDir(prefix) {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
    ? process.env.FORMA_TEST_TMP
    : os.tmpdir();
  return fs.mkdtempSync(path.join(base, prefix));
}

function writeFile(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

function hasCyrillic(text) {
  return /[\u0400-\u04FF]/.test(text);
}

test('guard-run-role allows brand-new role in project/extensions and prefers it over stale mirror', () => {
  const root = makeTmpDir('forma-onepass-guard-');
  try {
    const extRole = path.join(root, 'project', 'extensions', 'custom', 'gemini', 'agents', 'run', 'run-custom-widget.md');
    const staleRole = path.join(root, '.agents', 'plugins', 'forma', 'agents', 'run', 'run-custom-widget.md');
    writeFile(staleRole, '---\nname: run-custom-widget\ndescription: Stale mirror\n---\n# Stale\n');
    writeFile(extRole, '---\nname: run-custom-widget\ndescription: Fresh extension role\n---\n# Fresh\n');

    const cardText = [
      '---',
      'epic: "7. Production"',
      'labels: ["wave-1"]',
      '---',
      '## Kit',
      '- Role: `run-custom-widget`',
      '',
    ].join('\n');

    const res = checkRunRole({ root, cardText });
    assert.equal(res.decision, 'allow');
    assert.equal(res.role, 'run-custom-widget');
    assert.equal(path.resolve(res.rolePath), path.resolve(extRole));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('plumb-run buildCatalog includes new extension role and prefers updated extension text over stale mirror', () => {
  const root = makeTmpDir('forma-onepass-plumb-');
  try {
    const staleDir = path.join(root, '.agents', 'plugins', 'forma', 'agents', 'run');
    const extDir = path.join(root, 'project', 'extensions', 'custom', 'gemini', 'agents', 'run');
    const canonDir = path.join(root, '.forma', 'protocol', 'skills', 'forma', 'core', 'agents-canon', 'run');

    writeFile(
      path.join(staleDir, 'run-shared.md'),
      '---\nname: run-shared\ndescription: Old shared\n---\n## Takes / does not take\nTakes: old scope\nDoes not take: new scope\n'
    );
    writeFile(
      path.join(extDir, 'run-shared.md'),
      '---\nname: run-shared\ndescription: Extended shared\n---\n## Takes / does not take\nTakes: extended scope v2\nDoes not take: nothing relevant\n'
    );
    writeFile(
      path.join(extDir, 'run-brand-new.md'),
      '---\nname: run-brand-new\ndescription: Brand new role\n---\n## Takes / does not take\nTakes: brand new widget work\n'
    );
    writeFile(
      path.join(canonDir, 'run-canon-only.md'),
      '---\nname: run-canon-only\ndescription: Canonical only\n---\n## Takes / does not take\nTakes: canonical tasks\n'
    );

    const extraDirs = [...extensionRunDirs(root), ...canonicalRunDirs(root)];
    const roles = buildCatalog(staleDir, extraDirs);
    const byName = new Map(roles.map((r) => [r.name, r]));

    assert.ok(byName.has('run-brand-new'), 'brand-new extension role must be discovered on pass 1');
    assert.ok(byName.has('run-canon-only'), 'canonical agents-canon/run role must be discovered on pass 1');
    assert.match(byName.get('run-shared').tdn, /extended scope v2/);
    assert.doesNotMatch(byName.get('run-shared').tdn, /old scope/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('intent.md and intent-goal-opening.md have canonical phrases and archivist playbook trigger without Cyrillic', () => {
  const intentMd = fs.readFileSync(path.join(AGENTS_CANON, 'intent.md'), 'utf8');
  const housekeepingMd = fs.readFileSync(path.join(AGENTS_CANON, 'on-demand', 'intent-housekeeping.md'), 'utf8');
  const goalOpeningMd = fs.readFileSync(path.join(AGENTS_CANON, 'on-demand', 'intent-goal-opening.md'), 'utf8');

  assert.match(intentMd, /Operator Command Phrases/);
  assert.match(housekeepingMd, /Operator Command Phrases/);
  assert.match(goalOpeningMd, /archivist-sync\.cjs --sync-goals/);

  assert.equal(hasCyrillic(intentMd), false, 'intent.md must be English-only');
  assert.equal(hasCyrillic(housekeepingMd), false, 'intent-housekeeping.md must be English-only');
  assert.equal(hasCyrillic(goalOpeningMd), false, 'intent-goal-opening.md must be English-only');
});
