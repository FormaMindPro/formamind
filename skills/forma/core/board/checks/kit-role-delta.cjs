#!/usr/bin/env node
'use strict';

/**
 * kit-role-delta - the law of AGENTS.md section 2 ("The Plumb") and section 6: a below-threshold kit belongs to
 * `Kit`, and every `Kit` call except a return and a `route-4` tooling card leaves the catalog a role. A `## Kit`
 * written below the threshold must carry a `role created: <role>` / `role extended: <role>` line in `## History`
 * and the profile `<role>.md` in the catalog; a `Role:` unit names a profile of the catalog.
 *
 *   node .forma/board/checks/kit-role-delta.cjs --board [--root <dir>]
 *   node .forma/board/checks/kit-role-delta.cjs --selftest
 *
 * The gate reads recorded evidence, not intent. A live card is judged when the board carries the evidence of a
 * below-threshold reading (a `Plumb` History line naming the threshold miss); cards without that evidence are
 * not judged - the law is younger than the board, and a card written before it has nothing to prove. `route-6`
 * (the fitting role: `Spec` writes the kit, `Kit` is not called) and a `route-4` tooling card are exempt from
 * the delta; on them only a `Role:` claim is judged - a backticked name in `Role:` must be a real profile.
 *
 * Exit codes: 0 - green; 1 - a below-threshold kit without a catalog delta, a marker without a profile, or a
 * `Role:` claim naming no profile; 2 - a runtime error.
 * Module: require('./kit-role-delta.cjs') -> { id, since, run, runBoard, selftest, roleNames }
 * Part of the core: carries no project traces (prohibition 16). ASCII only (prohibition 19).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { cardFiles, createdDay, zone, field, labelsOf } = require('../../dashboard/lib/card.cjs');
const engines = require('../../dashboard/lib/engines.cjs');

const LIVE = new Set(['in-progress', 'review']);

const ATTEMPT_RE = /^\s*-\s*`[^`]+`,\s*\d{4}-\d{2}-\d{2}:\s*attempt,/i;
const KIT_CALL_RE = /^\s*-\s*`Kit`,\s*\d{4}-\d{2}-\d{2}:/i;
const MARKER_RE = /^\s*-\s*`[^`]+`,\s*\d{4}-\d{2}-\d{2}:\s*role (created|extended):\s*(.+)$/i;
const BELOW_RE = /\u043d\u0438\u0436\u0435 \u043f\u043e\u0440\u043e\u0433|below (the )?threshold/i;
const ROLE_UNIT_RE = /^\s*Role:\s*(.+)$/mi;
const TICKED_RE = /`([^`]+)`/g;

const quiet = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

function historyLines(text) {
  const history = zone(text, 'history');
  if (!history) return [];
  return history.split(/\r?\n/).filter((l) => /^\s*-\s/.test(l));
}

/** The card's route label: `route-N`, or `null`. */
function routeOf(text) {
  for (const label of labelsOf(text)) if (/^route-\d+$/.test(label)) return label;
  return null;
}

/** Backticked names of a `Role:` line. A backticked name is a claim, and a claim is judged. */
function tickedOf(line) {
  const out = [];
  let m;
  TICKED_RE.lastIndex = 0;
  while ((m = TICKED_RE.exec(String(line || ''))) !== null) out.push(quiet(m[1]));
  return out;
}

/** The first word of a marker's role part: `run-protocol-law - project/...` -> `run-protocol-law`. */
function firstWord(s) {
  const m = /[A-Za-z0-9][A-Za-z0-9._-]*/.exec(String(s || ''));
  return m ? m[0] : '';
}

/** The role profiles of the catalog: every engine's `runRolesDir` plus `project/extensions/<...>/agents/run`. */
function roleNames(root) {
  const names = new Set();
  const addDir = (rel) => {
    let entries = [];
    try { entries = fs.readdirSync(path.resolve(root, rel), { withFileTypes: true }); } catch { return; } // no dir - no roles
    for (const e of entries) if (e.isFile() && e.name.endsWith('.md')) names.add(e.name.slice(0, -3));
  };
  let adapters = [];
  try { adapters = engines.loadAdapters(root); } catch { /* an unreadable adapter is not the gate's finding */ }
  for (const adapter of adapters) {
    try { addDir(engines.sourcesOf(adapter).runRolesDir); } catch { /* the same */ }
  }
  const ext = path.resolve(root, 'project', 'extensions');
  let level1 = [];
  try { level1 = fs.readdirSync(ext, { withFileTypes: true }); } catch { level1 = []; } // no extensions - no custom roles
  for (const d1 of level1) {
    if (!d1.isDirectory()) continue;
    addDir(path.join('project', 'extensions', d1.name, 'agents', 'run'));
    let level2 = [];
    try { level2 = fs.readdirSync(path.join(ext, d1.name), { withFileTypes: true }); } catch { level2 = []; }
    for (const d2 of level2) {
      if (d2.isDirectory()) addDir(path.join('project', 'extensions', d1.name, d2.name, 'agents', 'run'));
    }
  }
  return names;
}

/** Judge one card: `null` when not judged, otherwise `{ judged: true, red: [fact], green: [fact] }`. */
function judge(text, catalog, since) {
  if (!LIVE.has(quiet(field(text, 'status')))) return null;
  const kit = quiet(zone(text, 'kit'));
  if (!kit) return null; // an empty kit - nothing to demand of it
  const route = routeOf(text);
  if (!route) return null; // no route label - the route law is not the gate's finding
  const roleLine = (ROLE_UNIT_RE.exec(zone(text, 'kit') || '') || [])[1] || '';
  const ticked = tickedOf(roleLine);
  const history = historyLines(text);

  if (route === 'route-4' || route === 'route-6') {
    // `Kit` is not called: no marker is demanded; a `Role:` claim still has to name a real profile.
    const ghosts = ticked.filter((name) => !catalog.has(name));
    if (ghosts.length) {
      return { judged: true, red: [`${route}: Role claims ${ghosts.map((g) => '`' + g + '`').join(', ')}, which the catalog has no profile for`], green: [] };
    }
    return { judged: true, red: [], green: [`${route}: Role names a catalog profile`] };
  }

  if (history.some((l) => ATTEMPT_RE.test(l))) return { judged: true, red: [], green: ['a return may close without a catalog delta'] };
  const hasBelow = history.some((l) => BELOW_RE.test(l));
  const hasKitCall = (route === 'route-5' || route === 'route-7') && (!since || createdDay(text) >= since) && history.some((l) => KIT_CALL_RE.test(l));
  if (!hasBelow && !hasKitCall) return null; // no recorded below-threshold reading or post-since Kit call - not judged

  let marker = null;
  for (const line of history) {
    const m = MARKER_RE.exec(line);
    if (m) marker = m;
  }
  if (!marker) {
    return {
      judged: true,
      red: ['a below-threshold kit without a catalog delta: no `role created: <role>` / `role extended: <role>` line in History'],
      green: [],
    };
  }
  const kind = marker[1].toLowerCase();
  const role = firstWord(marker[2]);
  if (!role) return { judged: true, red: [`role ${kind}: a marker with no role name`], green: [] };
  if (!catalog.has(role)) return { judged: true, red: [`role ${kind}: ${role}, but the catalog has no ${role}.md`], green: [] };
  const names = ticked.length ? ticked.includes(role) : new RegExp(`(^|[^A-Za-z0-9_-])${role.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^A-Za-z0-9_-]|$)`).test(roleLine);
  if (!names) return { judged: true, red: [`role ${kind}: ${role}, but the Role unit does not name it`], green: [] };
  return { judged: true, red: [], green: [`role ${kind}: ${role} - the catalog carries the profile`] };
}

function codeOf(file) {
  return (path.basename(file).match(/card-\d+/) || [path.basename(file)])[0];
}

/** Board scan: live cards with a kit are judged by `judge`. */
function runBoard({ root, since } = {}) {
  root = root || process.cwd();
  const catalog = roleNames(root);
  const lines = [];
  let red = 0;
  let cardsScanned = 0;
  let cardsJudged = 0;
  for (const file of cardFiles(root)) {
    let text;
    try { text = fs.readFileSync(file, 'utf8'); } catch { continue; }
    cardsScanned += 1;
    const verdict = judge(text, catalog, since);
    if (!verdict) continue;
    cardsJudged += 1;
    const code = codeOf(file);
    for (const fact of verdict.red) {
      red += 1;
      lines.push({ status: 'red', fact: `${code}: ${fact}` });
    }
    for (const fact of verdict.green) lines.push({ status: 'green', fact: `${code}: ${fact}` });
  }
  return { ready: red === 0, lines, cardsScanned, cardsJudged, red };
}

/** Registry form: red findings as strings, an empty list when clean. */
function run(ctx = {}) {
  const r = runBoard({ root: ctx.root, since: ctx.since });
  return r.lines.filter((l) => l.status === 'red').map((l) => 'kit-role-delta: ' + l.fact);
}

// ---- --selftest -----------------------------------------------------------------------------------

const KIT = [
  'Role: `run-probe`',
  'Skill: no ready skill',
  'Tool: node',
  'Access: local files',
  'Data: the card',
  'Model: internal',
].join('\n');

const KIT_PROSE = KIT.replace('Role: `run-probe`', 'Role: Kit repairs the probe adapter and its tests.');

function probeCard(name, route, kitBody, historyLinesIn, created) {
  return (
    '---\nid: "' + name + '"\nstatus: "in-progress"\nassignee: "Spec"\nepic: "probe"\n' +
    (created ? 'created: "' + created + 'T00:00:00.000Z"\n' : '') +
    'labels: ["goal-probe", "' + route + '"]\n---\n# ' + name +
    '\n\n## Task\n902 | tooling | probe | 3 | probe\n\n## Kit\n' + kitBody +
    '\n\n## History\n' + (historyLinesIn || []).join('\n') + '\n\n## Result\n'
  );
}

function writeProbe(dir, name, text) {
  const p = path.join(dir, '.devtool', 'features', name + '.md');
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, text);
}

function selftest() {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP) ? process.env.FORMA_TEST_TMP : os.tmpdir();
  const dir = fs.mkdtempSync(path.join(base, 'kit-role-'));
  const today = new Date().toISOString().slice(0, 10);
  const results = [];
  const check = (name, cond) => results.push({ ok: !!cond, name });
  const name = (k, slug) => 'card-' + (930 + k) + '-' + slug;
  const below = '- `Plumb`, ' + today + ': role probe, below the threshold (gap 20 < 40).';
  const attempt = '- `Run`, ' + today + ': attempt, 10 tokens (0 cache-read), 1 s, `id` - probe';
  const marker = (kind, role) => '- `Kit`, ' + today + ': role ' + kind + ': ' + role + ' - probe/profile.md';
  const roleFile = path.join(dir, 'project', 'extensions', 'custom', 'claude', 'agents', 'run', 'run-probe.md');
  try {
    fs.mkdirSync(path.dirname(roleFile), { recursive: true });
    fs.writeFileSync(roleFile, '# run-probe\n');

    writeProbe(dir, name(1, 'below-no-delta'), probeCard(name(1, 'below-no-delta'), 'route-7', KIT, [below]));
    writeProbe(dir, name(2, 'route-6-no-marker'), probeCard(name(2, 'route-6-no-marker'), 'route-6', KIT, [below]));
    writeProbe(dir, name(3, 'delta-ok'), probeCard(name(3, 'delta-ok'), 'route-7', KIT, [below, marker('created', 'run-probe')]));
    writeProbe(dir, name(4, 'delta-no-profile'), probeCard(name(4, 'delta-no-profile'), 'route-7', KIT, [below, marker('created', 'run-ghost')]));
    writeProbe(dir, name(5, 'route-4-tooling'), probeCard(name(5, 'route-4-tooling'), 'route-4', KIT_PROSE, []));
    writeProbe(dir, name(6, 'return'), probeCard(name(6, 'return'), 'route-7', KIT, [below, attempt]));
    writeProbe(dir, name(7, 'route-6-ghost'), probeCard(name(7, 'route-6-ghost'), 'route-6', KIT.replace('`run-probe`', '`run-ghost`'), []));
    writeProbe(dir, name(8, 'empty-kit'), probeCard(name(8, 'empty-kit'), 'route-7', '', [below]));
    writeProbe(dir, name(9, 'role-mismatch'), probeCard(name(9, 'role-mismatch'), 'route-7', KIT.replace('`run-probe`', '`run-other`'), [below, marker('extended', 'run-probe')]));
    writeProbe(dir, name(10, 'kit-call-no-delta'), probeCard(name(10, 'kit-call-no-delta'), 'route-7', KIT, ['- `Kit`, ' + today + ': stage kit - kitted without role delta'], today));

    const r = runBoard({ root: dir });
    const redOf = (n) => r.lines.some((l) => l.status === 'red' && l.fact.includes(String(930 + n)));
    check('below the threshold without a delta = RED', !r.ready && redOf(1));
    check('route-6 carries no marker demand', !redOf(2));
    check('a marker with a real profile = GREEN', !redOf(3) && r.lines.some((l) => l.status === 'green' && l.fact.includes('933')));
    check('a marker without a profile = RED', redOf(4));
    check('a route-4 tooling card is exempt', !redOf(5));
    check('a return may close without a delta', !redOf(6));
    check('a route-6 Role claim naming no profile = RED', redOf(7));
    check('an empty kit is not judged', !redOf(8));
    check('the Role unit must name the marker role = RED', redOf(9));
    check('post-since Kit call on route-7 without a delta = RED', redOf(10));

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
    console.error('usage: node kit-role-delta.cjs --board [--root <dir>] | --selftest');
    return 2;
  }
  const r = runBoard({ root });
  for (const l of r.lines) console.log((l.status === 'green' ? 'PASS ' : 'FAIL ') + l.fact);
  if (!r.lines.length) console.log(`no judged card on ${r.cardsScanned} card(s)`);
  console.log(r.ready ? 'kit-role-delta: green' : `kit-role-delta: ${r.red} finding(s)`);
  return r.ready ? 0 : 1;
}

module.exports = {
  id: 'kit-role-delta', since: null, run, runBoard, selftest,
  judge, roleNames, routeOf,
};

if (require.main === module) {
  try {
    process.exit(cli(process.argv.slice(2)));
  } catch (e) {
    console.error('kit-role-delta: ' + e.message);
    process.exit(e.exitCode || 2);
  }
}
