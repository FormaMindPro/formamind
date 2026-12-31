#!/usr/bin/env node
'use strict';

/**
 * kit-completeness-gate - the completeness gate of a task kit (AGENTS.md section 6, contract v2.0):
 * the `## Kit` zone of a card carries all six units - Role, Skill, Tool, Access, Data, Model
 * (kit.md, "Task kitting"). A live card (`in-progress`, `review`) in Epic 7 (`channels`, owner `Run`)
 * with an empty `## Kit` is a finding unless `## History` carries an `exception:` entry naming
 * `kit-completeness`. Other epics with an empty kit are not judged; a started kit on any live card
 * missing a unit is a finding.
 *
 *   node .forma/board/checks/kit-completeness-gate.cjs --board [--root <dir>]
 *   node .forma/board/checks/kit-completeness-gate.cjs --selftest
 *
 * The unit key is read through the core dictionary (`.forma/i18n/keys.json`, `kit.role` ... `kit.model`), so
 * English and translated keys are both recognized. A unit's body runs from its key line to the next kit key
 * or to the next top-level field; the whole body is kept, so a continuation change is part of the unit.
 *
 * Exit codes: 0 - green; 1 - a started kit misses a unit; 2 - a runtime error.
 * Module: require('./kit-completeness-gate.cjs') -> { id, since, run, runBoard, selftest, unitsOf, missingUnits }
 * Part of the core: carries no project traces (prohibition 16). ASCII only (prohibition 19).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const i18n = require('../../i18n/index.cjs');
const { cardFiles, zone, field } = require('../../dashboard/lib/card.cjs');

const KIT_KEYS = ['kit.role', 'kit.skill', 'kit.tool', 'kit.access', 'kit.data', 'kit.model'];
// A kit is judged while the card is live: backlog/todo - not kitted yet (the zone may hold a Spec plan);
// done - closed, its form was already judged at the check (prohibition 5: the past is not rewritten).
const LIVE = new Set(['in-progress', 'review']);
const REQUIRE_KIT_EPICS = new Set([7]);
const KIT_EXC_RE = /exception:\s*[^\n]*\bkit-completeness(?:-gate)?\b/i;
const SHORT = {
  'kit.role': 'Role', 'kit.skill': 'Skill', 'kit.tool': 'Tool',
  'kit.access': 'Access', 'kit.data': 'Data', 'kit.model': 'Model',
};
const TOP_FIELD_RE = /^[A-Z][A-Za-z0-9 _-]{0,32}:\s/;

const quiet = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

/**
 * The six units of a kit zone as full blocks: `{ 'kit.role': body, ... }`. A line before the first unit,
 * a line of a non-six kit key (sources, steps, ...) and a top-level field end the current block.
 */
function unitsOf(kitText) {
  const blocks = {};
  let current = null;
  const rawLines = [];
  for (const r of String(kitText || '').split(/\r?\n/)) {
    for (const part of r.split(/\s+\u00b7\s+(?=[^:\n]{1,32}:)/)) rawLines.push(part);
  }
  for (const raw of rawLines) {
    const line = raw.replace(/\r$/, '');
    const trimmed = line.trim();
    if (!trimmed) {
      if (current) blocks[current] += '\n';
      continue;
    }
    const bare = trimmed.replace(/^[-*+]\s+/, '');
    const key = i18n.keyOf(bare, 'kit');
    if (key && KIT_KEYS.includes(key)) {
      current = key;
      if (!(key in blocks)) blocks[key] = '';
      blocks[key] += bare + '\n';
      continue;
    }
    if (key) {
      current = null;
      continue;
    }
    const top = line.length > 0 && line[0] !== ' ' && line[0] !== '\t';
    if (top && !/^[-*+]/.test(trimmed) && TOP_FIELD_RE.test(trimmed)) {
      current = null;
      continue;
    }
    if (current) blocks[current] += trimmed + '\n';
  }
  for (const k of Object.keys(blocks)) blocks[k] = blocks[k].trim();
  return blocks;
}

/** The units that are absent or have an empty body, in the canonical order. */
function missingUnits(kitText) {
  const units = unitsOf(kitText);
  return KIT_KEYS.filter((key) => !quiet(units[key]));
}

/**
 * Deterministic 0-token check for explicit backticked relative repo paths in `Data:`.
 * Ignores globs (*, ?, {), URLs, CLI commands, and card output paths (project/cards/...).
 * Returns an array of missing relative paths (empty when all verified or none found).
 */
function verifyKitPaths(kitText, root) {
  if (!root || !kitText) return [];
  const units = unitsOf(kitText);
  const dataBody = String(units['kit.data'] || '');
  if (!dataBody) return [];
  const missing = [];
  const seen = new Set();
  const re = /`([^`\r\n]+)`/g;
  let m;
  while ((m = re.exec(dataBody)) !== null) {
    const raw = m[1].trim().replace(/\\/g, '/').replace(/^\.\//, '');
    if (!raw || raw.includes(' ') || raw.includes('://') || raw.includes('*') || raw.includes('?') || raw.includes('{')) continue;
    if (raw.startsWith('-') || raw.startsWith('/')) continue;
    if (!raw.includes('/')) continue;
    if (!/\.[a-z0-9]{1,8}$/i.test(raw)) continue;
    if (/^project\/cards\//i.test(raw)) continue;
    if (seen.has(raw)) continue;
    seen.add(raw);
    if (!fs.existsSync(path.join(root, raw))) {
      missing.push(raw);
    }
  }
  return missing;
}

function codeOf(file) {
  return (path.basename(file).match(/card-\d+/) || [path.basename(file)])[0];
}

function epicNumOf(text) {
  const m = String(field(text, 'epic') || '').trim().match(/^(\d+)\./);
  return m ? Number(m[1]) : null;
}

function requiresKit(text) {
  const n = epicNumOf(text);
  return n !== null && REQUIRE_KIT_EPICS.has(n);
}

function hasKitException(text) {
  const history = zone(text, 'history');
  if (!history) return false;
  return history.split(/\r?\n/).some((l) => KIT_EXC_RE.test(l));
}

/** Board scan: empty `## Kit` on live Epic 7 (channels) cards (without exception) and any incomplete started kit are RED. */
function runBoard({ root } = {}) {
  root = root || process.cwd();
  const lines = [];
  let red = 0;
  let cardsScanned = 0;
  let kitsSeen = 0;
  for (const file of cardFiles(root)) {
    if (path.basename(path.dirname(file)) === 'done') continue;
    let text;
    try { text = fs.readFileSync(file, 'utf8'); } catch { continue; }
    cardsScanned += 1;
    if (!LIVE.has(String(field(text, 'status') || ''))) continue;
    const kit = zone(text, 'kit');
    const emptyKit = !kit.trim();
    if (emptyKit && !requiresKit(text)) continue;
    if (hasKitException(text)) continue;
    kitsSeen += 1;
    const code = codeOf(file);
    const missing = missingUnits(kit);
    if (missing.length) {
      red += 1;
      lines.push({
        status: 'red',
        fact: `${code}: the kit misses ${missing.map((k) => SHORT[k]).join(', ')} (${missing.length} of 6)`,
      });
    } else {
      lines.push({ status: 'green', fact: `${code}: six kit units present` });
    }
  }
  return { ready: red === 0, lines, cardsScanned, kitsSeen, red };
}

/** Registry form: red findings as strings, an empty list when clean. */
function run(ctx = {}) {
  const r = runBoard({ root: ctx.root });
  return r.lines.filter((l) => l.status === 'red').map((l) => 'kit-completeness-gate: ' + l.fact);
}

// ---- --selftest -----------------------------------------------------------------------------------

function probeCard(name, kitBody, opts = {}) {
  const status = opts.status || 'in-progress';
  const epic = opts.epic || 'probe';
  const labels = opts.labels ? 'labels: [' + opts.labels.map((l) => '"' + l + '"').join(', ') + ']\n' : '';
  const history = opts.history ? opts.history.join('\n') : '';
  return (
    '---\nid: "' + name + '"\nstatus: "' + status + '"\nassignee: "Run"\nepic: "' + epic + '"\n' + labels + '---\n# ' + name +
    '\n\n## Task\n901 | tooling | probe | 3 | probe\n\n## Kit\n' + kitBody + '\n\n## History\n' + history + '\n\n## Result\n'
  );
}

const FULL_EN = [
  'Role: `run-probe` - the probe role.',
  'Skill: no ready skill; the card itself.',
  'Tool: node without dependencies.',
  'Access: local files.',
  'Data: the card and the samples.',
  'Model: internal, standard.',
].join('\n');

const FULL_RU = [
  '\u0420\u043e\u043b\u044c: `run-probe` - the probe role.',
  '\u0421\u043a\u0438\u043b\u043b: no ready skill.',
  '\u0418\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442: node.',
  '\u0414\u043e\u0441\u0442\u0443\u043f: local files.',
  '\u0414\u0430\u043d\u043d\u044b\u0435: the card.',
  '\u041c\u043e\u0434\u0435\u043b\u044c: internal.',
].join('\n');

function writeProbe(dir, name, text, inDone) {
  const p = inDone
    ? path.join(dir, '.devtool', 'features', 'done', name + '.md')
    : path.join(dir, '.devtool', 'features', name + '.md');
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, text);
}

function selftest() {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP) ? process.env.FORMA_TEST_TMP : os.tmpdir();
  const dir = fs.mkdtempSync(path.join(base, 'kit-completeness-'));
  const today = new Date().toISOString().slice(0, 10);
  const results = [];
  const check = (name, cond) => results.push({ ok: !!cond, name });
  const name = (k, slug) => 'card-' + (900 + k) + '-' + slug;
  try {
    writeProbe(dir, name(1, 'full-en'), probeCard(name(1, 'full-en'), FULL_EN, { epic: '7. Channels' }));
    writeProbe(dir, name(2, 'missing-model'), probeCard(name(2, 'missing-model'), FULL_EN.split('\n').filter((l) => !/^Model:/.test(l)).join('\n'), { epic: '7. Channels' }));
    writeProbe(dir, name(3, 'empty-kit'), probeCard(name(3, 'empty-kit'), '', { epic: '9. Results' }));
    writeProbe(dir, name(4, 'full-ru'), probeCard(name(4, 'full-ru'), FULL_RU, { epic: '7. Channels' }));
    writeProbe(dir, name(5, 'empty-epic7-ip'), probeCard(name(5, 'empty-epic7-ip'), '', { status: 'in-progress', epic: '7. Channels', labels: ['goal-channels'] }));
    writeProbe(dir, name(6, 'empty-epic7-rev'), probeCard(name(6, 'empty-epic7-rev'), '', { status: 'review', epic: '7. Channels', labels: ['goal-channels'] }));
    writeProbe(dir, name(7, 'empty-exc'), probeCard(name(7, 'empty-exc'), '', {
      status: 'review',
      epic: '7. Channels',
      labels: ['goal-channels'],
      history: ['- `Intent`, ' + today + ': exception: kit-completeness - approved in session'],
    }));
    writeProbe(dir, name(8, 'empty-epic10'), probeCard(name(8, 'empty-epic10'), '', { status: 'review', epic: '10. Template', labels: ['goal-template'] }));
    writeProbe(dir, name(9, 'empty-backlog'), probeCard(name(9, 'empty-backlog'), '', { status: 'backlog', epic: '7. Channels', labels: ['goal-channels'] }));
    writeProbe(dir, name(10, 'empty-done'), probeCard(name(10, 'empty-done'), '', { status: 'done', epic: '7. Channels', labels: ['goal-channels'] }), true);

    const r = runBoard({ root: dir });
    check('full English kit = GREEN', r.kitsSeen === 5 && r.lines.some((l) => l.status === 'green' && l.fact.includes('901')));
    check('missing Model = RED, named', !r.ready && r.lines.some((l) => l.status === 'red' && l.fact.includes('902') && l.fact.includes('Model')));
    check('empty kit on Epic 9 is not judged', r.lines.every((l) => !l.fact.includes('903')));
    check('translated keys are recognized', r.lines.some((l) => l.status === 'green' && l.fact.includes('904')));
    check('empty kit on live epic-7 = RED with 6 units', r.lines.some((l) => l.status === 'red' && l.fact.includes('905') && l.fact.includes('6 of 6')));
    check('empty kit on review epic-7 = RED', r.lines.some((l) => l.status === 'red' && l.fact.includes('906') && l.fact.includes('Role')));
    check('empty kit with exception: kit-completeness = GREEN', r.lines.every((l) => !l.fact.includes('907')));
    check('empty kit on Epic 10 is not judged', r.lines.every((l) => !l.fact.includes('908')));
    check('empty kit in backlog is not judged', r.lines.every((l) => !l.fact.includes('909')));
    check('empty kit in done is not judged', r.lines.every((l) => !l.fact.includes('910')));

    const missing = missingUnits('Role: a\nSkill: b\nTool: c\nAccess: d\nData: e');
    check('missingUnits names exactly Model', missing.length === 1 && missing[0] === 'kit.model');
    check('a continuation line belongs to the unit', quiet(unitsOf('Data: a\n  - b\nModel: m')['kit.data']).includes('b'));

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
    console.error('usage: node kit-completeness-gate.cjs --board [--root <dir>] | --selftest');
    return 2;
  }
  const r = runBoard({ root });
  for (const l of r.lines) console.log((l.status === 'green' ? 'PASS ' : 'FAIL ') + l.fact);
  if (!r.lines.length) console.log(`no started kit on ${r.cardsScanned} card(s)`);
  console.log(r.ready ? 'kit-completeness-gate: green' : `kit-completeness-gate: ${r.red} finding(s)`);
  return r.ready ? 0 : 1;
}

module.exports = { id: 'kit-completeness-gate', since: null, run, runBoard, selftest, unitsOf, missingUnits, verifyKitPaths, KIT_KEYS };

if (require.main === module) {
  try {
    process.exit(cli(process.argv.slice(2)));
  } catch (e) {
    console.error('kit-completeness-gate: ' + e.message);
    process.exit(e.exitCode || 2);
  }
}
