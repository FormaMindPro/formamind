#!/usr/bin/env node
'use strict';

/**
 * goal-status.cjs - 0-token goal progress, linkage orphan audit, and deduplicated cost summary.
 *
 * Walks the 9/9.x -> 6 -> 8 & 7 graph per goal label (`goal-NN` and legacy `goal-<code>`).
 * Cost is aggregated from resource-timeline.cjs by unique agent-id (never double-counted).
 *
 * Usage:
 *   node .forma/scripts/goal-status.cjs [--goal goal-NN|--all] [--root <dir>] [--json] [--gate]
 *
 * Exit codes: 0 clean, 1 blocker under --gate, 2 invalid usage.
 * Pure ASCII (prohibition 19). Clean zone: no project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');
const { cardFiles, field, zone } = require('../dashboard/lib/card.cjs');
const { linksOf, scanLinks, boardNumberOf, shortCardId } = require('../board/checks/board-links.cjs');
const { buildResourceTimeline } = require('./resource-timeline.cjs');

const NUMERIC_GOAL_RE = /^goal-\d+$/;

function computeGoalStatuses(root, opts = {}) {
  const base = path.resolve(root || process.cwd());
  const byGoal = new Map();
  const orphansNoGoal = [];
  const cardsAll = [];

  for (const f of cardFiles(base, /^card-\d+.*\.md$/)) {
    const cid = shortCardId(path.basename(f));
    if (!cid) continue;
    let text;
    try { text = fs.readFileSync(f, 'utf8'); } catch { continue; }
    const status = String(field(text, 'status') || 'backlog').trim().toLowerCase();
    const epic = String(field(text, 'epic') || '').trim();
    const board = boardNumberOf(epic);
    const links = linksOf(text);
    const taskBody = zone(text, 'task') || '';
    const card = { cid, file: path.basename(f), status, epic, board, links, taskBody };
    cardsAll.push(card);
    if (!links.goal) {
      orphansNoGoal.push(cid);
      continue;
    }
    if (!byGoal.has(links.goal)) byGoal.set(links.goal, []);
    byGoal.get(links.goal).push(card);
  }

  const doneSet = new Set(cardsAll.filter((c) => c.status === 'done').map((c) => c.cid));
  const linkFindings = scanLinks(base);

  const timeline = buildResourceTimeline(base, { write: false });
  const costByCard = new Map();
  for (const r of timeline.records) {
    if (!r.card) continue;
    if (!costByCard.has(r.card)) costByCard.set(r.card, []);
    costByCard.get(r.card).push(r);
  }

  const wantedGoal = opts.goal ? String(opts.goal).trim() : null;
  const goalKeys = wantedGoal ? [wantedGoal] : [...byGoal.keys()].sort();
  const results = [];

  for (const g of goalKeys) {
    const list = byGoal.get(g) || [];
    const prod = list.filter((c) => c.board === 7);
    const progress = { total: prod.length, done: 0, review: 0, in_progress: 0, blocked: 0, backlog: 0 };
    const blockers = [];

    for (const c of prod) {
      if (c.status === 'done') {
        progress.done += 1;
        continue;
      }
      blockers.push(c.cid);
      const isBlocked = c.links.after.some((a) => !doneSet.has(a));
      if (isBlocked) progress.blocked += 1;
      else if (c.status === 'review') progress.review += 1;
      else if (c.status === 'in-progress') progress.in_progress += 1;
      else progress.backlog += 1;
    }

    const cardSet = new Set(list.map((c) => c.cid));
    const orphans = linkFindings.filter((f) => cardSet.has(f.card));

    // Archivist (board 2) without ref to 7 or resources: line
    for (const c of list) {
      if (c.board === 2 && !c.links.from.length && !/\bresources\s*:/i.test(c.taskBody)) {
        orphans.push({ rule: 'archivist_no_ref', card: c.cid, detail: `${c.cid} (epic 2) has no from-card link or resources: line` });
      }
    }

    // Deduplicated cost across all cards of this goal
    const seenAgentIds = new Set();
    const cost = { tokens_in: 0, tokens_out: 0, tokens_cache: 0, duration_s: 0, calls: 0, unknown_n: 0 };
    for (const c of list) {
      for (const r of costByCard.get(c.cid) || []) {
        const key = r.agent_id || `${r.card}|${r.ts}|${r.node}|${r.tokens_in}`;
        if (seenAgentIds.has(key)) continue;
        seenAgentIds.add(key);
        cost.calls += 1;
        if (r.tokens_in != null) cost.tokens_in += r.tokens_in; else cost.unknown_n += 1;
        if (r.tokens_out != null) cost.tokens_out += r.tokens_out;
        if (r.tokens_cache != null) cost.tokens_cache += r.tokens_cache;
        if (r.duration_s != null) cost.duration_s += r.duration_s;
      }
    }
    cost.duration_s = Math.round(cost.duration_s * 100) / 100;

    const isNumeric = NUMERIC_GOAL_RE.test(g);
    const closable = isNumeric ? blockers.length === 0 : true;
    results.push({
      goal: g,
      is_numeric: isNumeric,
      cards_total: list.length,
      closable,
      progress,
      blockers: isNumeric ? blockers.sort() : [],
      orphans,
      cost,
    });
  }

  return { generated: new Date().toISOString(), orphans_no_goal: orphansNoGoal, goals: results };
}

function parseCli(argv) {
  const out = { root: null, goal: null, all: false, json: false, gate: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--root' && argv[i + 1]) out.root = argv[++i];
    else if (a === '--goal' && argv[i + 1]) out.goal = argv[++i];
    else if (a === '--all') out.all = true;
    else if (a === '--json') out.json = true;
    else if (a === '--gate') out.gate = true;
    else if (a === '--help' || a === '-h') out.help = true;
  }
  return out;
}

if (require.main === module) {
  const args = parseCli(process.argv.slice(2));
  if (args.help) {
    console.log('Usage: node .forma/scripts/goal-status.cjs [--goal goal-NN|--all] [--root <dir>] [--json] [--gate]');
    process.exit(0);
  }
  const root = args.root ? path.resolve(args.root) : path.resolve(__dirname, '..', '..');
  const report = computeGoalStatuses(root, { goal: args.goal || null });
  if (args.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    for (const g of report.goals) {
      const p = g.progress;
      const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;
      console.log(`${g.goal}: epic7 ${p.done}/${p.total} (${pct}%) [in-prog=${p.in_progress} review=${p.review} blocked=${p.blocked} backlog=${p.backlog}] closable=${g.closable} orphans=${g.orphans.length} calls=${g.cost.calls} tokens_in=${g.cost.tokens_in}`);
    }
    if (report.orphans_no_goal.length) {
      console.log(`orphans without goal label: ${report.orphans_no_goal.length}`);
    }
  }
  if (args.gate && report.goals.some((g) => !g.closable)) {
    process.exit(1);
  }
  process.exit(0);
}

module.exports = { computeGoalStatuses, NUMERIC_GOAL_RE };
