'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SCRIPTS_DIR = path.resolve(
  __dirname,
  '..',
  'templates',
  'forma-wordpress-novamira',
  'extensions',
  'shared',
  'scripts'
);

const shiftCheck = require(path.join(SCRIPTS_DIR, 'po_shift_check.cjs'));
const translator = require(path.join(SCRIPTS_DIR, 'tokenator_translator.cjs'));
const locoPipeline = require(path.join(SCRIPTS_DIR, 'loco-pipeline.cjs'));

function tmpBase() {
  const base = process.env.FORMA_TEST_TMP || os.tmpdir();
  fs.mkdirSync(base, { recursive: true });
  return fs.mkdtempSync(path.join(base, 'forma-po-test-'));
}

test('po_shift_check: parsePo parses header, comments, flags, context, plurals, and obsolete entries', () => {
  const sample = [
    'msgid ""',
    'msgstr ""',
    '"Content-Type: text/plain; charset=UTF-8\\n"',
    '"Plural-Forms: nplurals=3; plural=(n%10==1 && n%100!=11 ? 0 : 1);\\n"',
    '',
    '# Translator note',
    '#. Extracted comment',
    '#: src/app.php:12',
    '#, fuzzy',
    'msgctxt "menu"',
    'msgid "Hello %s"',
    'msgstr "Privet %s"',
    '',
    'msgid "%d file"',
    'msgid_plural "%d files"',
    'msgstr[0] "%d fayl"',
    'msgstr[1] "%d fayla"',
    'msgstr[2] "%d faylov"',
    '',
    '#~ msgid "Old"',
    '#~ msgstr "Staryy"',
    '',
  ].join('\n');

  const po = shiftCheck.parsePo(sample);
  assert.equal(po.metadata['Content-Type'], 'text/plain; charset=UTF-8');
  assert.equal(po.entries.length, 3);
  assert.equal(po.entries[0].msgctxt, 'menu');
  assert.deepEqual(po.entries[0].flags, ['fuzzy']);
  assert.deepEqual(po.entries[0].translatorComments, ['Translator note']);
  assert.equal(po.entries[1].msgid_plural, '%d files');
  assert.equal(po.entries[1].msgstr_plural[2], '%d faylov');
  assert.equal(po.entries[2].obsolete, true);
});

test('po_shift_check: heuristic detects shifted block and groups consecutive offsets', () => {
  const poText = [
    'msgid "Hello %s"',
    'msgstr "Udaleno 5"',
    '',
    'msgid "Deleted 5"',
    'msgstr "Otkroyte https://example.com"',
    '',
    'msgid "Open https://example.com"',
    'msgstr "Vse horosho"',
    '',
  ].join('\n');
  const po = shiftCheck.parsePo(poText);
  const rows = shiftCheck.heuristic(po.entries);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].neighbor_offset, 1);
  assert.equal(rows[1].neighbor_offset, 1);
  const blocks = shiftCheck.runs(rows);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].offset, 1);
  assert.equal(blocks[0].count, 2);
});

test('po_shift_check: lengthOdd flags extreme ratios only for long source strings', () => {
  assert.equal(shiftCheck.lengthOdd('short', 'very very very long translation string'), false);
  assert.equal(shiftCheck.lengthOdd('Save settings now', 'OK'), true);
  assert.equal(shiftCheck.lengthOdd('Save settings now', 'Sohranit nastroyki'), false);
});

test('po_shift_check: llm parses fenced JSON response with mocked chatComplete', async () => {
  const po = shiftCheck.parsePo('msgid "Yes"\nmsgstr "Net"\n\nmsgid "No"\nmsgstr "Da"\n');
  const { bad, usage } = await shiftCheck.llm(po.entries, 'test-model', 10, {
    chatComplete: async () => ({
      usage: { prompt_tokens: 12, completion_tokens: 5 },
      choices: [{ message: { content: '```json\n{"bad":[{"id":0,"translates_id":1}]}\n```' } }],
    }),
  });
  assert.deepEqual(usage, [12, 5]);
  assert.equal(bad.length, 1);
  assert.equal(bad[0].reason, 'llm');
  assert.equal(bad[0].neighbor_offset, 1);
});

test('po_shift_check: CLI writes shift-report.json in target directory', (t) => {
  const work = tmpBase();
  t.after(() => fs.rmSync(work, { recursive: true, force: true }));
  const poFile = path.join(work, 'sample.po');
  fs.writeFileSync(poFile, 'msgid "Save %s"\nmsgstr "Sohranit %s"\n', 'utf8');

  const res = spawnSync(
    process.execPath,
    [path.join(SCRIPTS_DIR, 'po_shift_check.cjs'), poFile],
    { encoding: 'utf8' }
  );
  assert.equal(res.status, 0, res.stderr);
  const reportPath = path.join(work, 'shift-report.json');
  assert.equal(fs.existsSync(reportPath), true);
  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  assert.equal(report.length, 1);
  assert.equal(report[0].translated, 1);
  assert.equal(report[0].blocks.length, 0);
});

test('tokenator_translator: signature and valid enforce placeholder and HTML tag parity', () => {
  assert.equal(translator.valid('Hello <strong>%s</strong>', 'Privet <strong>%s</strong>'), true);
  assert.equal(translator.valid('Hello <strong>%s</strong>', 'Privet %s'), false);
  assert.equal(translator.valid('Hello %1$d', 'Privet %s'), false);
  assert.equal(translator.valid('Hello', '   '), false);
});

test('tokenator_translator: needs and apply handle singular, plural, fuzzy, and obsolete entries', () => {
  const po = translator.parsePo([
    '#, fuzzy',
    'msgid "Skip fuzzy"',
    'msgstr ""',
    '',
    '#~ msgid "Skip obsolete"',
    '#~ msgstr ""',
    '',
    'msgid "Save"',
    'msgstr ""',
    '',
    'msgid "%d item"',
    'msgid_plural "%d items"',
    'msgstr[0] ""',
    'msgstr[1] ""',
    'msgstr[2] ""',
    '',
  ].join('\n'));

  assert.equal(translator.needs(po.entries[0], 3), false);
  assert.equal(translator.needs(po.entries[1], 3), false);
  assert.equal(translator.needs(po.entries[2], 3), true);
  assert.equal(translator.needs(po.entries[3], 3), true);

  assert.equal(translator.apply(po.entries[2], { translation: 'Sohranit' }, 3), true);
  assert.equal(po.entries[2].msgstr, 'Sohranit');

  assert.equal(translator.apply(po.entries[3], { translation_plural: ['%d'] }, 3), false);
  assert.equal(
    translator.apply(po.entries[3], { translation_plural: ['%d element', '%d elementa', '%d elementov'] }, 3),
    true
  );
  assert.equal(translator.needs(po.entries[3], 3), false);
});

test('tokenator_translator: formatPo round-trips parsed PO cleanly', () => {
  const original = [
    'msgid ""',
    'msgstr ""',
    '"Language: ru_RU\\n"',
    '"Plural-Forms: nplurals=3; plural=(n%10==1 && n%100!=11 ? 0 : 1);\\n"',
    '',
    '#: file.php:5',
    'msgctxt "btn"',
    'msgid "Cancel"',
    'msgstr "Otmena"',
    '',
    'msgid "%d day"',
    'msgid_plural "%d days"',
    'msgstr[0] "%d den"',
    'msgstr[1] "%d dnya"',
    'msgstr[2] "%d dney"',
    '',
  ].join('\n');
  const parsed = translator.parsePo(original);
  const formatted = translator.formatPo(parsed);
  const reparsed = translator.parsePo(formatted);
  assert.equal(reparsed.metadata.Language, 'ru_RU');
  assert.equal(reparsed.entries.length, 2);
  assert.equal(reparsed.entries[0].msgctxt, 'btn');
  assert.equal(reparsed.entries[0].msgstr, 'Otmena');
  assert.equal(reparsed.entries[1].msgstr_plural[2], '%d dney');
});

test('tokenator_translator: main translates file, copies non-letter strings, moves to completed, writes usage.json', async (t) => {
  const work = tmpBase();
  t.after(() => fs.rmSync(work, { recursive: true, force: true }));
  const newDir = path.join(work, 'new');
  const doneDir = path.join(work, 'completed');
  fs.mkdirSync(newDir, { recursive: true });
  fs.mkdirSync(doneDir, { recursive: true });

  const poFile = path.join(newDir, 'plugin-ru_RU.po');
  fs.writeFileSync(
    poFile,
    [
      'msgid ""',
      'msgstr ""',
      '"Plural-Forms: nplurals=3; plural=(n%10==1 && n%100!=11 ? 0 : 1);\\n"',
      '',
      'msgid "123"',
      'msgstr ""',
      '',
      'msgid "Hello %s"',
      'msgstr ""',
      '',
    ].join('\n'),
    'utf8'
  );

  const code = await translator.main(['--dir', work, '--model', 'mock-model'], {
    sleep: async () => {},
    chatComplete: async () => ({
      usage: { prompt_tokens: 20, completion_tokens: 8 },
      choices: [
        { message: { content: JSON.stringify({ translations: [{ id: 0, translation: 'Privet %s' }] }) } },
      ],
    }),
  });

  assert.equal(code, 0);
  assert.equal(fs.existsSync(poFile), false);
  const completedPath = path.join(doneDir, 'plugin-ru_RU.po');
  assert.equal(fs.existsSync(completedPath), true);
  const result = translator.parsePo(fs.readFileSync(completedPath, 'utf8'));
  assert.equal(result.entries[0].msgstr, '123');
  assert.equal(result.entries[1].msgstr, 'Privet %s');
  const usage = JSON.parse(fs.readFileSync(path.join(work, 'usage.json'), 'utf8'));
  assert.equal(usage.prompt_tokens, 20);
  assert.equal(usage.completion_tokens, 8);
  assert.equal(usage.model, 'mock-model');
});

test('loco-pipeline: mergePo preserves translations, adds new entries, and marks removed obsolete', () => {
  const existing = translator.parsePo([
    'msgid ""',
    'msgstr ""',
    '"Language: ru_RU\\n"',
    '',
    'msgid "Keep"',
    'msgstr "Sohranit"',
    '',
    'msgid "Removed"',
    'msgstr "Udaleno"',
    '',
  ].join('\n'));
  const tpl = translator.parsePo([
    'msgid "Keep"',
    'msgstr ""',
    '',
    'msgid "Added"',
    'msgstr ""',
    '',
  ].join('\n'));

  const merged = locoPipeline.mergePo(existing, tpl);
  assert.equal(merged.entries.length, 3);
  const byId = Object.fromEntries(merged.entries.map((e) => [e.msgid, e]));
  assert.equal(byId.Keep.msgstr, 'Sohranit');
  assert.equal(byId.Keep.obsolete, false);
  assert.equal(byId.Added.msgstr, '');
  assert.equal(byId.Added.obsolete, false);
  assert.equal(byId.Removed.obsolete, true);

  const [empty, total] = locoPipeline.countEmpties(merged);
  assert.equal(empty, 1);
  assert.equal(total, 3);
});

test('loco-pipeline: defaultRuMetadata and parseArgs work as expected', () => {
  const meta = locoPipeline.defaultRuMetadata({ 'Project-Id-Version': '1.0' });
  assert.equal(meta.Language, 'ru_RU');
  assert.match(meta['Plural-Forms'], /nplurals=3/);
  assert.equal(meta['Project-Id-Version'], '1.0');

  const args = locoPipeline.parseArgs([
    '--domains', 'a,b',
    '--work', 'w',
    '--report', 'r.json',
    '--site', 'example.com',
    '--dry-run',
    '--write',
    '--llm',
  ]);
  assert.equal(args.domains, 'a,b');
  assert.equal(args.dryRun, true);
  assert.equal(args.write, true);
  assert.equal(args.llm, true);
});
