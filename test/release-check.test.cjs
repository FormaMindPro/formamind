// check-release.cjs: the move-damage scanner catches the samples and leaves honest paths alone; the protocol clone is clean.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { gitRun } = require('../scripts/lib/git.cjs');
const { scanCorruption, RULES } = require('../scripts/check-release.cjs');
// Trace-pattern data the scanner must catch (the ru card label, the attempt and criterion words)
// and the language-finding input: byte-identical from ASCII source through unicode escapes.
const TR = {
  see: '\u0441\u043c.',
  card: '\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 ',
  attempt: '\u043f\u043e\u043f\u044b\u0442\u043a\u0430 ',
  crit: '\u043a\u0440\u0438\u0442\u0435\u0440\u0438\u0439 ',
  cleanMsg: '\u0427\u0438\u0441\u0442\u043e\u0435 \u0441\u043e\u043e\u0431\u0449\u0435\u043d\u0438\u0435',
};


const R = '.' + 'forma/'; // not a whole literal - so the scanner does not blush on its own test

function repoWith(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-check-'));
  gitRun(dir, 'init', '-q');
  for (const [f, t] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), t); }
  gitRun(dir, 'add', '-A');
  return dir;
}

test('the scanner catches the three kinds of damage', () => {
  const dir = repoWith({
    'a.md': `${TR.see} github.com/mattpocock/${R}skills\n`,
    'b.md': `the path ${R}protocol/${R}skills/forma/\n`,
    'c.md': `the key \`${R}skills:\` and ${R}dashboard's\n`,
    'd.md': `site pages/${R}templates/blocks\n`,
  });
  assert.deepEqual([...new Set(scanCorruption(dir).map((x) => x.file))].sort(), ['a.md', 'b.md', 'c.md', 'd.md']);
});

test('the scanner leaves honest paths alone', () => {
  const dir = repoWith({ 'ok.md': `\`${R}skills/forma/SKILL.md\`, \`${R}manual/\`, ../${R}board/x, node ${R}board/new-card.cjs\n` });
  assert.deepEqual(scanCorruption(dir), []);
});

test('no damage has leaked into the protocol clone itself', () => {
  const bad = scanCorruption(path.join(__dirname, '..'));
  assert.deepEqual(bad.map((b) => `${b.file}:${b.line} ${b.rule}`), []);
});

test('there are at least three damage rules', () => {
  assert.ok(RULES.length >= 3);
});

const { scanTraces, fixTraces, scanMessages, changelogGate, parseParallelFlag } = require('../scripts/check-release.cjs');

test('project traces in files: the card code and number, an attempt, a criterion, a date, the site name', () => {
  const dir = repoWith({
    'a.cjs': '// ' + 'card-' + '123\n',
    'b.md': TR.see + ' ' + TR.card + '45\n',
    'c.cjs': '// ' + TR.attempt + '2\n',
    'd.md': '' + TR.crit + '3\n',
    'e.md': 'updated 20' + '31-01-05\n',
    'f.md': 'the site iamforma' + '.pro\n',
    'g.cjs': '// ' + 'goal-' + '12\n',
  });
  assert.deepEqual([...new Set(scanTraces(dir).map((x) => x.file))].sort(), ['a.cjs', 'b.md', 'c.cjs', 'd.md', 'e.md', 'f.md', 'g.cjs']);
});

test('the card-001...009, card-099, goal-00 stubs and dates in test/ are not a trace', () => {
  const dir = repoWith({
    'a.md': 'card-001-x, card-099, goal-00, goal-01\n',
    'test/t.cjs': "// created: '20" + "31-01-05'\n",
  });
  assert.deepEqual(scanTraces(dir), []);
});

test('a date in CHANGELOG.md is not a trace - the version history is published by design', () => {
  const changelog = repoWith({ 'CHANGELOG.md': '## [1.0.0] - 20' + '31-01-05\n' });
  assert.deepEqual(scanTraces(changelog), []);
  const other = repoWith({ 'NOTES.md': 'dated 20' + '31-01-05\n' });
  assert.deepEqual(scanTraces(other).map((x) => x.rule), ['date']);
});

test('project traces in commit messages; a date in a message is allowed', () => {
  assert.equal(scanMessages(['Card ' + '134: grid', 'card-' + '197: set', 'v1 — 20' + '31-01-05', 'Clean message']).length, 2);
});

test('commit messages in Cyrillic are a language finding', () => {
  const bad = scanMessages(['Clean message', TR.cleanMsg]);
  assert.deepEqual(bad.map((b) => b.rule), ['language']);
});

test('no project traces have leaked into the protocol clone itself', () => {
  const bad = scanTraces(path.join(__dirname, '..'));
  assert.deepEqual(bad.map((b) => `${b.file}:${b.line} ${b.rule}`), []);
});

test('project traces: the domain, the site connector and the card count in a message', () => {
  const dir = repoWith({
    'a.md': 'on formacraft.studio the site\n',
    'b.md': 'use `mcp__novamira-example-site__execute` here\n',
    'c.md': 'clean line about mcp__site__ connector\n',
  });
  assert.deepEqual([...new Set(scanTraces(dir).map((x) => x.file))].sort(), ['a.md', 'b.md']);
  assert.deepEqual(scanMessages(['Core closed 11 cards', 'Add graph renderer']).map((x) => x.rule), ['card-count']);
});

test('a version without a tag needs its CHANGELOG section - the release does not ship without it', () => {
  const pending = repoWith({ '.claude-plugin/plugin.json': '{"version":"2.0.0"}', 'CHANGELOG.md': '## [1.0.0] - 20' + '31-01-05\n' });
  assert.equal(changelogGate(pending).ok, false);
  const ready = repoWith({ '.claude-plugin/plugin.json': '{"version":"2.0.0"}', 'CHANGELOG.md': '## [2.0.0] - 20' + '31-01-05\n\n### Added\n\n- the change\n' });
  assert.equal(changelogGate(ready).ok, true);
  const released = repoWith({ '.claude-plugin/plugin.json': '{"version":"2.0.0"}', 'CHANGELOG.md': 'no section\n' });
  gitRun(released, '-c', 'user.email=g@test', '-c', 'user.name=g', 'commit', '--allow-empty', '-m', 'fixture');
  gitRun(released, 'tag', 'v2.0.0');
  assert.equal(changelogGate(released).ok, true);
});

test('fixTraces strips card references and measurement dates without leaving traces', () => {
  const dir = repoWith({
    'lib.cjs': `// Feature (${'card-' + '1234'}) measured ${'20' + '31-01-05'}\nconst x = 1; // ${'card-' + '467'}: keep\n`,
  });
  assert.equal(fixTraces(dir), 1);
  assert.deepEqual(scanTraces(dir), []);
  const fixed = fs.readFileSync(path.join(dir, 'lib.cjs'), 'utf8');
  assert.match(fixed, /\/\/ Feature/);
  assert.match(fixed, /const x = 1; \/\/ keep/);
});

test('scanTraces catches measurement chronicle and variable-length card codes', () => {
  const dir = repoWith({
    'a.cjs': '// ' + 'card-' + '123\n',
    'b.cjs': '// ' + 'card-' + '1234\n',
    'c.cjs': '// measured ' + '20' + '31-01-05\n',
  });
  assert.deepEqual([...new Set(scanTraces(dir).map((x) => x.file))].sort(), ['a.cjs', 'b.cjs', 'c.cjs']);
});

// The card's fixtures (project/cards/card-519/fixtures): the honest twin proves the fix is byte-honest, the damaged
// twin proves the scanner sees the swallowed space. A standalone protocol clone has no card folder - the inline twins
// stand in, so npm test stays green outside the project.
const CARD_FIXTURES = path.resolve(__dirname, '..', '..', '..', 'project', 'cards', 'card-519', 'fixtures');
const HONEST_TWIN = '# honest twin\n\nTwo  spaces  inside  prose  stay.\n  indented block line (two leading spaces)\nGuard  :  value  ?  yes  !  ok\nRun `node .claude/scripts/sync-engines.cjs` then `node .forma/board/check-ready.cjs`.\nStart `bash .claude/hooks/check-ready.sh` first and keep trailing  \n';
const DAMAGED_TWIN = '# damaged twin\n\nTwo spaces inside prose stay.\n indented block line (two leading spaces)\nGuard: value? yes! ok\nRun `node.claude/scripts/sync-engines.cjs` then `node.forma/board/check-ready.cjs`.\nStart `bash.claude/hooks/check-ready.sh` first and keep trailing\nGates: Bash(.forma/board/checks/index.cjs) refused.\nArtifact docs/card-move.cjs.devtool/features/x.md stayed.\n';
function twin(name, inline) {
  try { return fs.readFileSync(path.join(CARD_FIXTURES, name), 'utf8'); } catch { return inline; }
}

test('the honest twin is byte-identical after fixTraces: space runs and trailing spaces stay', () => {
  const honest = twin('honest.md', HONEST_TWIN);
  const dir = repoWith({ 'honest.md': honest });
  assert.equal(fixTraces(dir), 0);
  assert.equal(fs.readFileSync(path.join(dir, 'honest.md'), 'utf8'), honest);
  assert.deepEqual(scanCorruption(dir), []);
});

test('the damaged twin is caught at the swallowed space, the honest twin is not', () => {
  const damaged = twin('damaged.md', DAMAGED_TWIN);
  const dir = repoWith({ 'damaged.md': damaged });
  const hits = scanCorruption(dir).filter((h) => h.rule === 'glued-path');
  assert.ok(hits.length >= 4, 'the glued paths were not caught');
  for (const sample of ['node.claude/', 'node.forma/', 'Bash(.forma/', '.cjs.devtool/']) {
    assert.ok(hits.some((h) => h.text.includes(sample)), sample);
  }
  const clean = repoWith({ 'honest.md': twin('honest.md', HONEST_TWIN) });
  assert.deepEqual(scanCorruption(clean), []);
});

test('no glued path in the protocol clone itself', () => {
  const bad = scanCorruption(path.join(__dirname, '..')).filter((h) => h.rule === 'glued-path');
  assert.deepEqual(bad.map((b) => `${b.file}:${b.line} ${b.text}`), []);
});

test('parseParallelFlag defaults to parallel all-suites and respects opt-out flags', () => {
  assert.deepEqual(parseParallelFlag([]), { parallel: true, allSuites: true, jobs: null });
  assert.deepEqual(parseParallelFlag(['--jobs=6']), { parallel: true, allSuites: true, jobs: '6' });
  assert.deepEqual(parseParallelFlag(['--jobs', '3', '--no-all-suites']), { parallel: true, allSuites: false, jobs: '3' });
  assert.deepEqual(parseParallelFlag(['--serial']), { parallel: false, allSuites: true, jobs: null });
});
