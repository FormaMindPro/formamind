#!/usr/bin/env node
'use strict';

/**
 * goal-status-header - verifies that every goal directory under `project/goals/`
 * declares a machine-readable status header.
 *
 *   node .forma/board/checks/goal-status-header.cjs --board [--root <dir>] [--strict]
 *   node .forma/board/checks/goal-status-header.cjs --selftest
 *
 * Part of the core: carries no project traces (prohibition 16). ASCII only (prohibition 19).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { opsFile } = require('../../dashboard/lib/fs.cjs');

const VALID_STATUS_RE = /\b(open|reached|closed|postponed|not started|draft)\b/i;
const ROADMAP_STATUS_RE = /\b(open|reached|closed|postponed|not started)\b/i;
const DRAFT_HEADER_RE = /^draft:\s*(?:true|false)\s*$/im;
const STATUS_HEADER_RE = /(?:^|\*\*|-\s*)(?:status|\u0441\u0442\u0430\u0442\u0443\u0441)\**\s*:\s*`?(open|reached|closed|postponed|not started|draft)`?/im;

function escapeRe(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function topLines(text, count) {
  return String(text || '').split(/\r?\n/).slice(0, count).join('\n');
}

function hasGoalHeader(text) {
  const head = topLines(text, 25);
  return DRAFT_HEADER_RE.test(head) || STATUS_HEADER_RE.test(head);
}

function roadmapStatusMap(root) {
  const out = new Map();
  let roadmap;
  try {
    roadmap = opsFile(root, 'ROADMAP.md');
  } catch {
    roadmap = path.join(root, 'project', 'ops', 'ROADMAP.md');
  }
  if (!roadmap || !fs.existsSync(roadmap)) return out;
  const text = fs.readFileSync(roadmap, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const isTree = line.includes('\u2500\u2500 ');
    const isTable = /^\s*\|/.test(line);
    if (!isTree && !isTable) continue;
    if (!ROADMAP_STATUS_RE.test(line)) continue;
    out.set(line, true);
  }
  return out;
}

function hasRoadmapStatus(dirName, roadmapLines) {
  const candidates = [dirName];
  const m = dirName.match(/^(goal-\d+)-/);
  if (m) candidates.push(m[1]);
  for (const line of roadmapLines.keys()) {
    for (const id of candidates) {
      const idRe = new RegExp('(?:^|[\\s`|/])' + escapeRe(id) + '(?:[\\s`|/]|$)');
      if (idRe.test(line)) return true;
    }
  }
  return false;
}

function runBoard({ root, strict = false } = {}) {
  root = root || process.cwd();
  const goalsDir = path.join(root, 'project', 'goals');
  if (!fs.existsSync(goalsDir)) return { ready: true, lines: [], scanned: 0, red: 0 };

  const roadmapLines = strict ? new Map() : roadmapStatusMap(root);
  const entries = fs.readdirSync(goalsDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  const lines = [];
  let scanned = 0;
  let red = 0;

  for (const e of entries) {
    if (!e.isDirectory()) continue;
    const goalMd = path.join(goalsDir, e.name, 'GOAL.md');
    if (!fs.existsSync(goalMd)) continue;
    scanned += 1;
    const text = fs.readFileSync(goalMd, 'utf8');
    const okHeader = hasGoalHeader(text);
    const okRoadmap = !strict && hasRoadmapStatus(e.name, roadmapLines);
    if (okHeader || okRoadmap) {
      lines.push({
        status: 'green',
        fact: 'project/goals/' + e.name + '/GOAL.md: ' + (okHeader ? 'status header ok' : 'status mapped in ROADMAP.md'),
      });
    } else {
      red += 1;
      lines.push({
        status: 'red',
        fact: 'project/goals/' + e.name + '/GOAL.md: missing machine status header (expected `draft: false` or `**Status**: `open`` in first 25 lines' + (strict ? '' : ' or status entry in project/ops/ROADMAP.md') + ')',
      });
    }
  }

  return { ready: red === 0, lines, scanned, red };
}

function run(ctx = {}) {
  const r = runBoard({ root: ctx.root, strict: !!ctx.strict });
  return r.lines.filter((l) => l.status === 'red').map((l) => 'goal-status-header: ' + l.fact);
}

function selftest() {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP) ? process.env.FORMA_TEST_TMP : os.tmpdir();
  const dir = fs.mkdtempSync(path.join(base, 'goal-status-'));
  const checks = [];
  const assert = (name, cond) => checks.push({ name, ok: !!cond });
  try {
    const g1 = path.join(dir, 'project', 'goals', 'goal-alpha');
    const g2 = path.join(dir, 'project', 'goals', 'goal-beta');
    const g3 = path.join(dir, 'project', 'goals', 'goal-01-legacy');
    fs.mkdirSync(g1, { recursive: true });
    fs.mkdirSync(g2, { recursive: true });
    fs.mkdirSync(g3, { recursive: true });
    fs.writeFileSync(path.join(g1, 'GOAL.md'), '---\ndraft: false\n---\n\n# Alpha\n');
    fs.writeFileSync(path.join(g2, 'GOAL.md'), '# Beta\n\n**Status**: `open`\n');
    fs.writeFileSync(path.join(g3, 'GOAL.md'), '# Legacy\n\nNo header here.\n');

    const r1 = runBoard({ root: dir });
    assert('missing header without roadmap is red', !r1.ready && r1.red === 1);

    const roadmap = path.join(dir, 'project', 'ops', 'ROADMAP.md');
    fs.mkdirSync(path.dirname(roadmap), { recursive: true });
    fs.writeFileSync(roadmap, '\u251c\u2500\u2500 goal-01 \u00b7 Legacy \u00b7 open\n');

    const r2 = runBoard({ root: dir });
    assert('legacy mapped in roadmap is green in default mode', r2.ready && r2.red === 0);

    const r3 = runBoard({ root: dir, strict: true });
    assert('legacy without header is red in strict mode', !r3.ready && r3.red === 1);

    const failed = checks.filter((c) => !c.ok);
    return { ok: failed.length === 0, note: failed.length ? 'mismatch: ' + failed.map((c) => c.name).join('; ') : 'selftest ok' };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function cli(argv) {
  const ri = argv.indexOf('--root');
  const root = ri >= 0 ? path.resolve(argv[ri + 1]) : process.cwd();
  const strict = argv.includes('--strict');
  if (argv.includes('--selftest')) {
    const st = selftest();
    console.log((st.ok ? 'PASS ' : 'FAIL ') + st.note);
    return st.ok ? 0 : 1;
  }
  const r = runBoard({ root, strict });
  for (const l of r.lines) console.log((l.status === 'green' ? 'PASS ' : 'FAIL ') + l.fact);
  console.log(r.ready ? 'goal-status-header: green (' + r.scanned + ' goal(s))' : 'goal-status-header: ' + r.red + ' finding(s)');
  return r.ready ? 0 : 1;
}

module.exports = { id: 'goal-status-header', since: null, run, runBoard, selftest, hasGoalHeader, VALID_STATUS_RE };

if (require.main === module) {
  try {
    process.exit(cli(process.argv.slice(2)));
  } catch (e) {
    console.error('goal-status-header: ' + e.message);
    process.exit(e.exitCode || 2);
  }
}
