#!/usr/bin/env node
'use strict';

/**
 * kit-diff-gate - prohibition 10 (AGENTS.md section 5): a return changes at least one of the six `## Kit`
 * units. The kit is hashed over its six unit bodies; every handoff to Run records the hash in History as
 * `- `Kit`, YYYY-MM-DD: kit-hash: <hash> - <note>`. When a card carries more than one attempt, the records
 * of consecutive attempts must differ: an identical pair is a formal restart with an unchanged kit.
 *
 *   node .forma/board/checks/kit-diff-gate.cjs --board [--root <dir>]
 *   node .forma/board/checks/kit-diff-gate.cjs --selftest
 *
 * The gate compares recorded evidence. A card without a kit-hash record is not judged - there is nothing to
 * compare; the handoff that records the hash makes the gate active for that card. Once a record exists, the
 * number of attempts must be covered by records, and consecutive records must differ.
 *
 * Exit codes: 0 - green; 1 - a repeated attempt with an unchanged kit, or an attempt without a record;
 * 2 - a runtime error.
 * Module: require('./kit-diff-gate.cjs') -> { id, since, run, runBoard, selftest, kitHash, hashRecords, attemptsOf }
 * Part of the core: carries no project traces (prohibition 16). ASCII only (prohibition 19).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { cardFiles, zone, field } = require('../../dashboard/lib/card.cjs');
const { unitsOf, KIT_KEYS } = require('./kit-completeness-gate.cjs');

const LIVE = new Set(['in-progress', 'review']);

const HASH_RE = /kit-hash:\s*([0-9a-f]{8,64})/i;
const ATTEMPT_RE = /^\s*-\s*`[^`]+`,\s*\d{4}-\d{2}-\d{2}:\s*attempt,/i;
const quiet = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

/** The canonical six-unit body of a kit: whitespace normalized, units in the canonical order. */
function canonical(kitText) {
  const units = unitsOf(kitText);
  return KIT_KEYS.map((key) => quiet(units[key])).join('\u001f');
}

/** The kit's hash: 16 hex characters over the canonical six-unit body. */
function kitHash(kitText) {
  return crypto.createHash('sha256').update(canonical(kitText), 'utf8').digest('hex').slice(0, 16);
}

function historyLines(text) {
  const history = zone(text, 'history');
  if (!history) return [];
  return history.split(/\r?\n/).filter((l) => /^\s*-\s/.test(l));
}

/** The kit-hash records in History order. */
function hashRecords(text) {
  const out = [];
  for (const line of historyLines(text)) {
    const m = HASH_RE.exec(line);
    if (m) out.push(m[1].toLowerCase());
  }
  return out;
}

/** The number of attempt records in History. */
function attemptsOf(text) {
  return historyLines(text).filter((l) => ATTEMPT_RE.test(l)).length;
}

function codeOf(file) {
  return (path.basename(file).match(/card-\d+/) || [path.basename(file)])[0];
}

/** Board scan: a card with records is judged; consecutive equal records on a repeat attempt are RED. */
function runBoard({ root } = {}) {
  root = root || process.cwd();
  const lines = [];
  let red = 0;
  let cardsScanned = 0;
  let cardsJudged = 0;
  for (const file of cardFiles(root)) {
    let text;
    try { text = fs.readFileSync(file, 'utf8'); } catch { continue; }
    cardsScanned += 1;
    if (!LIVE.has(String(field(text, 'status') || ''))) continue;
    const records = hashRecords(text);
    if (!records.length) continue;
    const attempts = Math.max(attemptsOf(text), records.length);
    if (attempts <= 1) continue;
    cardsJudged += 1;
    const code = codeOf(file);
    if (records.length < attempts) {
      red += 1;
      lines.push({
        status: 'red',
        fact: `${code}: ${attempts} attempt(s) but ${records.length} kit-hash record(s); the change is unprovable`,
      });
      continue;
    }
    let equalAt = -1;
    for (let i = 1; i < records.length; i++) if (records[i] === records[i - 1]) { equalAt = i; break; }
    if (equalAt >= 0) {
      red += 1;
      lines.push({
        status: 'red',
        fact: `${code}: attempts ${equalAt} and ${equalAt + 1} carry the same kit hash ${records[equalAt]}; at least one of the six units must change`,
      });
    } else {
      lines.push({ status: 'green', fact: `${code}: ${records.length} kit hash(es), every repeat attempt changed the kit` });
    }
  }
  return { ready: red === 0, lines, cardsScanned, cardsJudged, red };
}

/** Registry form: red findings as strings, an empty list when clean. */
function run(ctx = {}) {
  const r = runBoard({ root: ctx.root });
  return r.lines.filter((l) => l.status === 'red').map((l) => 'kit-diff-gate: ' + l.fact);
}

// ---- --selftest -----------------------------------------------------------------------------------

function probeCard(name, kitBody, historyLinesIn) {
  return (
    '---\nid: "' + name + '"\nstatus: "in-progress"\nassignee: "Kit"\nepic: "probe"\n---\n# ' + name +
    '\n\n## Task\n902 | tooling | probe | 3 | probe\n\n## Kit\n' + kitBody +
    '\n\n## History\n' + (historyLinesIn || []).join('\n') + '\n\n## Result\n'
  );
}

const KIT_A = [
  'Role: `run-probe`',
  'Skill: no ready skill',
  'Tool: node',
  'Access: local files',
  'Data: the card',
  'Model: internal',
].join('\n');

const KIT_B = KIT_A.replace('Data: the card', 'Data: the card and the named constraint');

function writeProbe(dir, name, text) {
  const p = path.join(dir, '.devtool', 'features', name + '.md');
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, text);
}

function selftest() {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP) ? process.env.FORMA_TEST_TMP : os.tmpdir();
  const dir = fs.mkdtempSync(path.join(base, 'kit-diff-'));
  const today = new Date().toISOString().slice(0, 10);
  const results = [];
  const check = (name, cond) => results.push({ ok: !!cond, name });
  const name = (k, slug) => 'card-' + (900 + k) + '-' + slug;
  const attempt = '- `Run`, ' + today + ': attempt, 10 tokens (0 cache-read), 1 s, `id` - probe';
  const record = (h) => '- `Kit`, ' + today + ': kit-hash: ' + h + ' - the handoff record';
  const ha = kitHash(KIT_A);
  const hb = kitHash(KIT_B);
  try {
    writeProbe(dir, name(1, 'one-attempt'), probeCard(name(1, 'one-attempt'), KIT_A, [attempt, record(ha)]));
    writeProbe(dir, name(2, 'same-hash'), probeCard(name(2, 'same-hash'), KIT_A, [attempt, record(ha), attempt, record(ha)]));
    writeProbe(dir, name(3, 'changed-hash'), probeCard(name(3, 'changed-hash'), KIT_B, [attempt, record(ha), attempt, record(hb)]));
    writeProbe(dir, name(4, 'no-record'), probeCard(name(4, 'no-record'), KIT_A, [attempt, attempt]));
    writeProbe(dir, name(5, 'short-records'), probeCard(name(5, 'short-records'), KIT_A, [attempt, record(ha), attempt]));

    const r = runBoard({ root: dir });
    check('one attempt is not judged', r.lines.every((l) => !l.fact.includes('901')));
    check('two attempts with the same hash = RED', !r.ready && r.lines.some((l) => l.status === 'red' && l.fact.includes('902')));
    check('two attempts with changed units = GREEN', r.lines.some((l) => l.status === 'green' && l.fact.includes('903')));
    check('no record is not judged', r.lines.every((l) => !l.fact.includes('904')));
    check('an attempt without a record = RED', r.lines.some((l) => l.status === 'red' && l.fact.includes('905')));

    check('a changed unit changes the hash', ha !== hb);
    check('whitespace normalization keeps the hash', kitHash(KIT_A.replace(/ /g, '  ')) === ha);

    const failed = results.filter((x) => !x.ok);
    return {
      ok: failed.length === 0,
      note: failed.length ? 'mismatch: ' + failed.map((x) => x.name).join('; ') : 'selftest ok',
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// ---- CLI ------------------------------------------------------------------------------------------

function cli(argv) {
  const ri = argv.indexOf('--root');
  const root = ri >= 0 ? path.resolve(argv[ri + 1]) : process.cwd();
  if (argv.includes('--selftest')) {
    const st = selftest();
    console.log((st.ok ? 'PASS ' : 'FAIL ') + st.note);
    return st.ok ? 0 : 1;
  }
  if (argv.length && !argv.includes('--board')) {
    console.error('usage: node kit-diff-gate.cjs --board [--root <dir>] | --selftest');
    return 2;
  }
  const r = runBoard({ root });
  for (const l of r.lines) console.log((l.status === 'green' ? 'PASS ' : 'FAIL ') + l.fact);
  if (!r.lines.length) console.log(`no judged card on ${r.cardsScanned} card(s)`);
  console.log(r.ready ? 'kit-diff-gate: green' : `kit-diff-gate: ${r.red} finding(s)`);
  return r.ready ? 0 : 1;
}

module.exports = {
  id: 'kit-diff-gate', since: null, run, runBoard, selftest,
  kitHash, canonical, hashRecords, attemptsOf,
};

if (require.main === module) {
  try {
    process.exit(cli(process.argv.slice(2)));
  } catch (e) {
    console.error('kit-diff-gate: ' + e.message);
    process.exit(e.exitCode || 2);
  }
}
