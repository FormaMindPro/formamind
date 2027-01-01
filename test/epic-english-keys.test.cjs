'use strict';
// Canonical English epic keys in cards and scripts + i18n dictionary labels.
// Strict 7-bit ASCII (prohibition 19), zero project traces (prohibition 16).

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PROTO = path.resolve(__dirname, '..');
const CORE = path.join(PROTO, 'skills', 'forma', 'core');
const i18n = require(path.join(CORE, 'i18n', 'index.cjs'));
const epicsCheck = require(path.join(CORE, 'board', 'checks', 'epics.cjs'));
const kitRoleDelta = require(path.join(CORE, 'board', 'checks', 'kit-role-delta.cjs'));
const kitComplete = require(path.join(CORE, 'board', 'checks', 'kit-completeness-gate.cjs'));
const { getCycleStatus } = require(path.join(CORE, 'scripts', 'cycle-status.cjs'));

function tmpBase() {
  const envTmp = process.env.FORMA_TEST_TMP;
  if (envTmp && fs.existsSync(envTmp)) return envTmp;
  return os.tmpdir();
}

function makeFixture({ lang = 'en', volume = 25 } = {}) {
  const dir = fs.mkdtempSync(path.join(tmpBase(), 'epic-keys-test-'));
  fs.mkdirSync(path.join(dir, 'project', 'config'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'project', 'goals', 'goal-channels'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'project', 'goals', 'goal-results'), { recursive: true });
  fs.mkdirSync(path.join(dir, '.devtool', 'features', 'done'), { recursive: true });
  fs.mkdirSync(path.join(dir, '.forma', 'board', 'checks'), { recursive: true });
  fs.mkdirSync(path.join(dir, '.forma', 'i18n'), { recursive: true });
  fs.mkdirSync(path.join(dir, '.forma', 'scripts'), { recursive: true });

  const langWord = lang === 'ru' ? '\u0440\u0443\u0441\u0441\u043a\u0438\u0439' : 'English';
  const pm = [
    '# Project',
    '',
    `**Project language** <!-- k:language -->: ${langWord}`,
    '',
    '**Thresholds** <!-- k:thresholds -->',
    '',
    '| Name <!-- k:name --> | Value |',
    '| --- | --- |',
    '| Attempts <!-- k:attempts --> | 3 |',
    `| Cycle volume <!-- k:volume --> | ${volume} |`,
    '',
    '**Project epics** <!-- k:epics -->',
    '',
    '| Code | Epic in this project | Function | Curator |',
    '| --- | --- | --- | --- |',
    '| `analytics` | 1. Project analytics | Models | Broker |',
    '| `structure` | 2. Project structure | Docs | Archivist |',
    '| `protocol` | 3. Project protocol | Roles | Kit |',
    '| `resources` | 4. Project resources | Assets | Describer |',
    '| `balance` | 5. Form balance | Audit | Core |',
    '| `discussion` | 6. Discussion of affairs | Slicing | Spec |',
    '| `channels` | 7. Production channels | Production | Run |',
    '| `competencies` | 8. Competence segments | Matching | Plumb |',
    '| `results` | 9. Goal achievement | Solo & goals | Intent |',
    '| `template` | 10. Project template | Hygiene | Executor |',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(dir, 'project', 'config', 'PROJECT.md'), pm, 'utf8');
  fs.writeFileSync(path.join(dir, 'project', 'goals', 'goal-channels', 'GOAL.md'), '# goal-channels\n', 'utf8');
  fs.writeFileSync(path.join(dir, 'project', 'goals', 'goal-results', 'GOAL.md'), '# goal-results\n', 'utf8');
  return dir;
}

test('i18n helpers: epicNumberOf, epicCodeOf, epicLabel return exact keys.json values', () => {
  assert.equal(i18n.epicNumberOf(7), 7);
  assert.equal(i18n.epicNumberOf('epic-7'), 7);
  assert.equal(i18n.epicNumberOf('channels'), 7);
  assert.equal(i18n.epicNumberOf('goal-channels'), 7);
  assert.equal(i18n.epicNumberOf('7. Production channels'), 7);
  assert.equal(i18n.epicNumberOf('7. \u041a\u0430\u043d\u0430\u043b\u044b \u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u0430'), 7);
  assert.equal(i18n.epicNumberOf('9.1. Sub-epic'), 9);
  assert.equal(i18n.epicNumberOf('unknown-lane'), null);

  assert.equal(i18n.epicCodeOf('7. Production channels'), 'channels');
  assert.equal(i18n.epicCodeOf('7. \u041a\u0430\u043d\u0430\u043b\u044b \u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u0430'), 'channels');
  assert.equal(i18n.epicCodeOf('results'), 'results');

  assert.equal(i18n.epicLabel('channels', 'en'), i18n.KEYS.epicNames['epic-7'].label_en);
  assert.equal(i18n.epicLabel('channels', 'ru'), i18n.KEYS.epicNames['epic-7'].label_ru);
  assert.equal(i18n.epicLabel('9.1. Sub-epic', 'ru'), '9.1. Sub-epic');
  assert.equal(i18n.epicLabel('custom-fixture-lane', 'en'), 'custom-fixture-lane');
});

test('new-card --dry and solo-edit write pure canonical English epic codes', () => {
  const dir = makeFixture({ lang: 'en' });
  try {
    const newCard = path.join(CORE, 'board', 'new-card.cjs');
    const rDry = spawnSync(process.execPath, [newCard, '--root', dir, '--kind', 'channels', '--title', 'Probe channels', '--force', '--dry'], {
      encoding: 'utf8',
      windowsHide: true,
    });
    assert.equal(rDry.status, 0, rDry.stderr || rDry.stdout);
    assert.match(rDry.stdout, /^epic: "channels"$/m);

    const soloEdit = path.join(CORE, 'board', 'solo-edit.cjs');
    const rSolo = spawnSync(process.execPath, [soloEdit, '--root', dir, '--task', 'Fix typo in README'], {
      encoding: 'utf8',
      windowsHide: true,
    });
    assert.equal(rSolo.status, 0, rSolo.stderr || rSolo.stdout);
    const createdCards = fs.readdirSync(path.join(dir, '.devtool', 'features')).filter((f) => f.endsWith('.md'));
    assert.equal(createdCards.length, 1);
    const soloCardText = fs.readFileSync(path.join(dir, '.devtool', 'features', createdCards[0]), 'utf8');
    assert.match(soloCardText, /^epic: "results"$/m);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('board checkers accept both canonical English codes and legacy numbered strings', () => {
  const dir = makeFixture({ lang: 'en' });
  try {
    const mkCard = (id, epic) => [
      '---',
      `id: "${id}"`,
      'status: "in-progress"',
      'priority: "medium"',
      'assignee: "Run"',
      `epic: "${epic}"`,
      'labels: ["goal-channels"]',
      'created: "2027-01-01T00:00:00Z"',
      '---',
      `# ${id}`,
      '',
      '## Task',
      `${id.replace('card-', '')} \u00b7 work | d | check: true | 2 | Intent`,
      '',
      '## Kit',
      '- Role: `run-protocol-script`',
      '- Skill: none',
      '- Tool: read_file',
      '- Access: confirmed',
      '- Data: none',
      '- Model: stub',
      '',
      '## History',
      '- `Plumb`, 2027-01-01: role matched.',
      '',
      '## Result',
      '',
    ].join('\n');

    fs.writeFileSync(path.join(dir, '.devtool', 'features', 'card-001-english.md'), mkCard('card-001', 'channels'), 'utf8');
    fs.writeFileSync(path.join(dir, '.devtool', 'features', 'card-002-legacy.md'), mkCard('card-002', '7. Production channels'), 'utf8');

    const epProbs = epicsCheck.run({ root: dir, since: '2026-01-01' });
    assert.deepEqual(epProbs, []);

    assert.equal(kitRoleDelta.epicNumOf(mkCard('card-001', 'channels')), 7);
    assert.equal(kitRoleDelta.epicNumOf(mkCard('card-002', '7. Production channels')), 7);

    const kc = kitComplete.runBoard({ root: dir });
    assert.equal(kc.red, 0, JSON.stringify(kc));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('cycle-status merges legacy numbered and canonical English done/Core cards into one counter', () => {
  const dir = makeFixture({ lang: 'ru', volume: 25 });
  try {
    const mkDone = (id, epic) => [
      '---',
      `id: "${id}"`,
      'status: "done"',
      'assignee: "Core"',
      `epic: "${epic}"`,
      'labels: ["goal-channels"]',
      '---',
      `# ${id}`,
      '',
    ].join('\n');

    fs.writeFileSync(path.join(dir, '.devtool', 'features', 'done', 'card-003-legacy.md'), mkDone('card-003', '7. \u041a\u0430\u043d\u0430\u043b\u044b \u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u0430'), 'utf8');
    fs.writeFileSync(path.join(dir, '.devtool', 'features', 'done', 'card-004-english.md'), mkDone('card-004', 'channels'), 'utf8');

    const st = getCycleStatus(dir);
    assert.equal(st.epics.length, 1);
    assert.equal(st.epics[0].epic, 'channels');
    assert.equal(st.epics[0].accepted, 2);
    assert.equal(i18n.epicLabel(st.epics[0].epic, 'ru'), i18n.KEYS.epicNames['epic-7'].label_ru);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
