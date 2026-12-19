'use strict';

// D9: the guard matrix "engine x guard function".
//
// The matrix `.forma/rules/guard-matrix.json` declares, for every engine of the project and every
// guard function, whether the guard is held by the platform (a live hook or the host tool guard),
// is ready but not wired, rests on discipline, is absent, or belongs to a dormant engine. This check
// validates the shape, the evidence and the mandatory cells; adapter-conformance closes every
// engine's section 8 against the matrix through `engineProblems`.
//
// A matrix that silently skips an engine or a mandatory cell is the drift D9 was opened for, so a
// missing row, a mandatory cell that is not `platform`, a note-less remainder and a dead evidence
// path are all problems.

const fs = require('fs');
const os = require('os');
const path = require('path');

const FUNCTIONS = ['deletion', 'write-law', 'write-cards', 'run-boundaries', 'kit-scope', 'credentials', 'clean-zone'];
const ENGINES = ['claude', 'gemini', 'zcode', 'dsh', 'qoder', 'opencode'];
const ACTIVE = ['claude', 'gemini', 'zcode', 'dsh'];
const STATES = ['platform', 'ready', 'discipline', 'absent', 'dormant'];
const NOTE_STATES = ['ready', 'discipline', 'absent'];
const MANDATORY = {
  claude: ['deletion'],
  gemini: ['deletion'],
  zcode: ['deletion'],
  dsh: ['deletion', 'write-law'],
};
const MATRIX_REL = '.forma/rules/guard-matrix.json';
const ENGINES_REL = '.forma/engines.json';
// The engine's zone directory: a project installs one engine set or another, and the matrix ships with
// every row of the five adapters. Evidence is judged where the zone exists - an absent zone is an
// engine this project did not install, not a dead address.
const ZONES = { claude: '.claude', gemini: '.agents', zcode: '.zcode', dsh: '.dsh', qoder: '.qoder', opencode: '.opencode' };
const EVIDENCE_FIXTURE = 'evidence-fixture.txt';

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}

/**
 * The engines registry says which engines are dormant; their cells are declared dormant, not held.
 * The registry is `.forma/engines.json` with one row per engine (`{ id, zone, adapter, dormant }`):
 * the dormancy flag lives on the row (the registry no longer keeps a top-level `dormant` list), so a
 * row with `dormant: true` is the only source of a dormant engine here.
 */
function dormantList(root) {
  const data = readJson(path.join(root, ENGINES_REL));
  const rows = data && Array.isArray(data.engines) ? data.engines : [];
  const ids = [];
  for (const row of rows) {
    if (row && typeof row === 'object' && typeof row.id === 'string' && row.dormant === true) ids.push(row.id);
  }
  return ids;
}

/** The shape of the matrix: the function set, the engine rows, the cell states and their notes. */
function shapeProblems(matrix, dormant) {
  const problems = [];
  const functions = Array.isArray(matrix.functions) ? matrix.functions : null;
  const engines = matrix.engines && typeof matrix.engines === 'object' && !Array.isArray(matrix.engines) ? matrix.engines : null;
  if (!functions) {
    problems.push(MATRIX_REL + ': functions is not an array');
  } else {
    const ids = [];
    for (const entry of functions) {
      if (!entry || typeof entry !== 'object' || typeof entry.id !== 'string') {
        problems.push(MATRIX_REL + ': a functions entry has no string id');
        continue;
      }
      if (!FUNCTIONS.includes(entry.id)) problems.push(MATRIX_REL + ': function id outside the declared set: ' + entry.id);
      if (ids.includes(entry.id)) problems.push(MATRIX_REL + ': duplicate function id: ' + entry.id);
      ids.push(entry.id);
    }
    for (const id of FUNCTIONS) {
      if (!ids.includes(id)) problems.push(MATRIX_REL + ': function missing: ' + id);
    }
    const deletion = functions.find((entry) => entry && entry.id === 'deletion');
    if (!deletion || deletion.required !== true) {
      problems.push(MATRIX_REL + ': the deletion function must carry required: true (contract 6)');
    }
  }
  if (!engines) {
    problems.push(MATRIX_REL + ': engines is not an object');
    return problems;
  }
  const rows = Object.keys(engines);
  for (const engine of ENGINES) {
    if (!rows.includes(engine)) problems.push(MATRIX_REL + ': engine row missing: ' + engine);
  }
  for (const engine of rows) {
    if (!ENGINES.includes(engine)) {
      problems.push(MATRIX_REL + ': engine row outside the five adapters: ' + engine);
      continue;
    }
    const row = engines[engine];
    if (!row || typeof row !== 'object') {
      problems.push(MATRIX_REL + ': engine row is not an object: ' + engine);
      continue;
    }
    const isDormant = dormant.includes(engine);
    const wantState = isDormant ? 'dormant' : 'active';
    if (row.state !== wantState) {
      problems.push(MATRIX_REL + ': engine ' + engine + ': state must be "' + wantState + '" (the engines registry says ' + wantState + ')');
    }
    const cells = row.cells && typeof row.cells === 'object' && !Array.isArray(row.cells) ? row.cells : null;
    if (!cells) {
      problems.push(MATRIX_REL + ': engine ' + engine + ': cells missing');
      continue;
    }
    for (const id of FUNCTIONS) {
      const cell = cells[id];
      if (!cell || typeof cell !== 'object') {
        problems.push(MATRIX_REL + ': engine ' + engine + ' x ' + id + ': cell missing');
        continue;
      }
      if (!STATES.includes(cell.state)) {
        problems.push(MATRIX_REL + ': engine ' + engine + ' x ' + id + ': unknown state ' + JSON.stringify(cell.state));
        continue;
      }
      if (isDormant && cell.state !== 'dormant') {
        problems.push(MATRIX_REL + ': engine ' + engine + ' x ' + id + ': a dormant engine must declare state dormant');
      }
      if (!isDormant && cell.state === 'dormant') {
        problems.push(MATRIX_REL + ': engine ' + engine + ' x ' + id + ': dormant state on an active engine');
      }
      if (NOTE_STATES.includes(cell.state) && (typeof cell.note !== 'string' || !cell.note.trim())) {
        problems.push(MATRIX_REL + ': engine ' + engine + ' x ' + id + ': state ' + cell.state + ' needs a note naming the address (an undeclared drift is not a matrix, D9)');
      }
      if (!Array.isArray(cell.evidence) || !cell.evidence.length) {
        problems.push(MATRIX_REL + ': engine ' + engine + ' x ' + id + ': evidence must be a non-empty array of repo paths');
      }
    }
    for (const id of Object.keys(cells)) {
      if (!FUNCTIONS.includes(id)) problems.push(MATRIX_REL + ': engine ' + engine + ': cell outside the function set: ' + id);
    }
  }
  for (const engine of ACTIVE) {
    const cell = engines[engine] && engines[engine].cells ? engines[engine].cells.deletion : null;
    if (!cell || cell.state !== 'platform') {
      problems.push(MATRIX_REL + ': engine ' + engine + ' x deletion: must be "platform" (the deletion guard of contract 6)');
    }
  }
  const writeLaw = engines.dsh && engines.dsh.cells ? engines.dsh.cells['write-law'] : null;
  if (!writeLaw || writeLaw.state !== 'platform') {
    problems.push(MATRIX_REL + ': engine dsh x write-law: must be "platform" (D10: the write guard reads the registry)');
  }
  return problems;
}

/** Every evidence path is an address in this repo; a dead address is a claim without evidence. */
function evidenceProblems(root, matrix) {
  const problems = [];
  const engines = matrix && matrix.engines && typeof matrix.engines === 'object' ? matrix.engines : {};
  for (const engine of Object.keys(engines)) {
    // An engine whose zone directory is not on disk was not installed into this project: its evidence
    // paths are not dead, they are simply not this project's files (the matrix is the shared canon).
    const zone = ZONES[engine];
    if (zone && !fs.existsSync(path.join(root, zone))) continue;
    const cells = engines[engine] && engines[engine].cells && typeof engines[engine].cells === 'object' ? engines[engine].cells : {};
    for (const id of Object.keys(cells)) {
      const cell = cells[id];
      if (!cell || !Array.isArray(cell.evidence)) continue;
      for (const evidence of cell.evidence) {
        if (typeof evidence !== 'string' || !evidence.trim()) continue;
        if (!fs.existsSync(path.join(root, evidence))) {
          problems.push(MATRIX_REL + ': evidence path does not exist: ' + evidence + ' (' + engine + ' x ' + id + ')');
        }
      }
    }
  }
  return problems;
}

/** The whole matrix against the repo root: shape, notes, evidence, mandatory cells. */
function matrixProblems(root, data) {
  const matrix = data === undefined ? readJson(path.join(root, MATRIX_REL)) : data;
  if (!matrix || typeof matrix !== 'object' || Array.isArray(matrix)) {
    return [MATRIX_REL + ': missing or not valid JSON'];
  }
  const problems = shapeProblems(matrix, dormantList(root));
  problems.push.apply(problems, evidenceProblems(root, matrix));
  return problems;
}

/**
 * The matrix side of an engine's conformance: a declared engine with its mandatory cells on the
 * platform. Dormant engines and engines outside the five adapters (the static Codex line) are quiet.
 */
function engineProblems(root, id) {
  if (!ENGINES.includes(id)) return [];
  const matrix = readJson(path.join(root, MATRIX_REL));
  if (!matrix || typeof matrix !== 'object' || !matrix.engines || typeof matrix.engines !== 'object') {
    return [MATRIX_REL + ': missing or not valid JSON - engine ' + id + ' is declared without a guard matrix (D9)'];
  }
  const row = matrix.engines[id];
  if (!row || typeof row !== 'object' || !row.cells || typeof row.cells !== 'object') {
    return [MATRIX_REL + ': engine ' + id + ' is not declared (D9: every adapter closes through the matrix)'];
  }
  if (dormantList(root).includes(id) || row.state === 'dormant') return [];
  const problems = [];
  for (const fn of MANDATORY[id] || []) {
    const cell = row.cells[fn];
    if (!cell || typeof cell !== 'object') {
      problems.push(MATRIX_REL + ': engine ' + id + ' x ' + fn + ': mandatory cell is missing');
    } else if (cell.state !== 'platform') {
      problems.push(MATRIX_REL + ': engine ' + id + ' x ' + fn + ': mandatory cell is ' + JSON.stringify(cell.state) + ', not platform (D9: the conformance closes through the platform)');
    }
  }
  return problems;
}

function run({ root }) {
  return matrixProblems(root);
}

// ---------------------------------------------------------------- self-test

/** A complete fixture matrix: every mandatory cell on the platform, every other active cell a note. */
function fixtureMatrix() {
  const engines = {};
  for (const engine of ENGINES) {
    const isDormant = !ACTIVE.includes(engine);
    const cells = {};
    for (const fn of FUNCTIONS) {
      if (isDormant) {
        cells[fn] = { state: 'dormant', evidence: [EVIDENCE_FIXTURE] };
      } else if ((MANDATORY[engine] || []).includes(fn)) {
        cells[fn] = { state: 'platform', evidence: [EVIDENCE_FIXTURE] };
      } else {
        cells[fn] = { state: 'discipline', note: 'fixture: held by awareness', evidence: [EVIDENCE_FIXTURE] };
      }
    }
    engines[engine] = { state: isDormant ? 'dormant' : 'active', cells: cells };
  }
  return { version: 1, functions: FUNCTIONS.map((id) => ({ id: id, required: id === 'deletion' })), engines: engines };
}

function selftest() {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-matrix-selftest-'));
  const checks = [];
  const failures = [];
  const expect = (label, verdict, wanted) => {
    checks.push(label);
    const text = Array.isArray(verdict) ? verdict.join(' | ') : String(verdict);
    if (!text.includes(wanted)) failures.push(label + ': expected "' + wanted + '", got "' + text.slice(0, 160) + '"');
  };
  const clean = (label, verdict) => {
    checks.push(label);
    if (!Array.isArray(verdict) || verdict.length) failures.push(label + ': expected no problem, got "' + (verdict || []).join(' | ').slice(0, 160) + '"');
  };
  const copy = () => JSON.parse(JSON.stringify(fixtureMatrix()));
  const write = (data) => fs.writeFileSync(path.join(sandbox, MATRIX_REL), JSON.stringify(data));
  try {
    fs.mkdirSync(path.join(sandbox, '.forma', 'rules'), { recursive: true });
    // Every engine zone is an installed one: the evidence rigs below need a zone to judge against.
    for (const zone of Object.values(ZONES)) fs.mkdirSync(path.join(sandbox, zone), { recursive: true });
    fs.writeFileSync(path.join(sandbox, EVIDENCE_FIXTURE), 'fixture\n');
    fs.writeFileSync(path.join(sandbox, ENGINES_REL), JSON.stringify({
      schema: 'forma-engines@1',
      engines: ENGINES.map((id) => ({ id: id, dormant: !ACTIVE.includes(id) })),
    }));

    const good = copy();
    write(good);
    clean('a complete matrix passes', matrixProblems(sandbox, good));

    let bad = copy();
    delete bad.engines.dsh;
    expect('a missing engine row is a problem', matrixProblems(sandbox, bad), 'engine row missing: dsh');

    bad = copy();
    bad.engines.claude.cells.deletion = { state: 'discipline', note: 'fixture: unwired', evidence: [EVIDENCE_FIXTURE] };
    expect('a deletion cell off the platform is a problem', matrixProblems(sandbox, bad), 'must be "platform"');

    bad = copy();
    bad.engines.qoder.cells.deletion = { state: 'platform', evidence: [EVIDENCE_FIXTURE] };
    expect('a dormant engine with a live cell is a problem', matrixProblems(sandbox, bad), 'must declare state dormant');

    bad = copy();
    delete bad.engines.claude.cells['kit-scope'].note;
    expect('a remainder without a note is a problem', matrixProblems(sandbox, bad), 'needs a note');

    bad = copy();
    bad.engines.dsh.cells.deletion.evidence = ['no-such-evidence.txt'];
    expect('a dead evidence path is a problem', matrixProblems(sandbox, bad), 'evidence path does not exist');

    // An engine the project did not install has no zone on disk: its shipped evidence is not judged.
    fs.rmSync(path.join(sandbox, ZONES.dsh), { recursive: true, force: true });
    clean('an uninstalled zone is not a dead evidence address', matrixProblems(sandbox, bad));
    fs.mkdirSync(path.join(sandbox, ZONES.dsh), { recursive: true });

    bad = copy();
    bad.functions = bad.functions.filter((entry) => entry.id !== 'clean-zone');
    expect('a missing function is a problem', matrixProblems(sandbox, bad), 'function missing: clean-zone');

    write(good);
    clean('engineProblems is quiet for a declared active engine', engineProblems(sandbox, 'claude'));
    clean('engineProblems is quiet for a dormant engine', engineProblems(sandbox, 'qoder'));
    clean('engineProblems is quiet outside the five adapters', engineProblems(sandbox, 'codex'));

    bad = copy();
    bad.engines.claude.cells.deletion = { state: 'ready', note: 'fixture: unwired', evidence: [EVIDENCE_FIXTURE] };
    write(bad);
    expect('engineProblems refuses a non-platform mandatory cell', engineProblems(sandbox, 'claude'), 'not platform');

    bad = copy();
    delete bad.engines.zcode;
    write(bad);
    expect('engineProblems refuses an undeclared engine', engineProblems(sandbox, 'zcode'), 'is not declared');

    write(good);
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
  const note = failures.length ? failures[0] : checks.length + ' matrix rig(s)';
  return { ok: failures.length === 0, note: note };
}

/** Resolve project root from either `.forma/verify/guard-matrix.cjs` or `core/verify/guard-matrix.cjs`. */
const ROOT = (() => {
  const candidates = [
    path.resolve(__dirname, '..', '..'),
    path.resolve(__dirname, '..', '..', '..'),
    path.resolve(__dirname, '..', '..', '..', '..', '..'),
    process.cwd(),
  ];
  return candidates.find((c) => fs.existsSync(path.join(c, MATRIX_REL))) || process.cwd();
})();

/** CLI: `--selftest` runs the fixtures, no argument runs the check against this repo. */
function main(argv) {
  const args = Array.isArray(argv) ? argv : [];
  if (args.includes('--selftest')) {
    const verdict = selftest();
    console.log('guard-matrix selftest: ' + (verdict.ok ? 'ok' : 'FAILED') + ' - ' + verdict.note);
    return verdict.ok ? 0 : 1;
  }
  const problems = matrixProblems(ROOT);
  if (!problems.length) {
    console.log('guard-matrix: OK');
    return 0;
  }
  console.log('guard-matrix: ' + problems.length + ' problem(s)');
  for (const line of problems) console.log('  - ' + line);
  return 1;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = {
  id: 'guard-matrix',
  since: null,
  run: run,
  selftest: selftest,
  FUNCTIONS: FUNCTIONS,
  ENGINES: ENGINES,
  matrixProblems: matrixProblems,
  engineProblems: engineProblems,
};
