'use strict';

/**
 * board-links.cjs - labels-first card linkage check (v0.0.99, advisory).
 *
 * Pure helpers exported for reuse by goal-status.cjs and resource-timeline.cjs:
 *   linksOf(text)         -> { from[], after[], goal, route, trigger|null }
 *   roleCardIndex(root)   -> Map<role, { created: cardId|null, extended: cardId[], dup_created: cardId[], legacy: boolean }>
 *
 * Advisory rules (emitted to ctx.info; never breaks legacy cards before `since`):
 *   L1 spec_no_parent     - epic 6 card with numeric goal-NN lacks `from-card-N` in epic 9/9.x
 *   L2 run_no_parent      - epic 7 card lacks `from-card-N` in epic 6 (route-6/7/8) or 9/9.x (route-2/9)
 *   L3 dangling           - `from-card-N` or `after-card-N` points to a nonexistent card
 *   L4 cycle              - cycle in `from U after` graph (3-color DFS)
 *   L5 plumb_orphan       - plumb-events.jsonl schema:2 row whose card cannot resolve to epic 6 (or 9 on route-9)
 *   L6 helper_no_trigger  - epic 1/2/4/10 card created >= since without `trigger:` line in ## Task
 *
 * Pure ASCII (prohibition 19). Clean zone: no project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');
const { boardDir, cardFiles, labelsOf, field, zone, createdDay } = require('../../dashboard/lib/card.cjs');

const LINKS_SINCE = null; // project activation date lives in .forma/living/checks.json (prohibition 16)
const FROM_RE = /^from-card-(\d+)$/;
const AFTER_RE = /^after-card-(\d+)$/;
const GOAL_RE = /^goal-(\d+|[a-z-]+)$/;
const ROUTE_RE = /^route-(\d+)$/;
const TRIGGER_LINE_RE = /^\s*trigger:\s*(.+?)\s*$/im;
const ROLE_DELTA_RE = /\brole\s+(created|extended):\s*`?([a-z0-9][a-z0-9_-]*(?:\.[a-z0-9_-]+)*)`?/i;
const HELPER_BOARDS = new Set([1, 2, 4, 10]);

function shortCardId(nameOrId) {
  const m = String(nameOrId || '').match(/card-\d+/i);
  return m ? m[0].toLowerCase() : null;
}

function boardNumberOf(epicText) {
  const m = String(epicText || '').trim().match(/^(\d+)\./);
  return m ? Number(m[1]) : null;
}

function padCard(numStr) {
  return 'card-' + String(numStr).padStart(3, '0');
}

/** Extract canonical links from card markdown (labels-first, zero new frontmatter keys). */
function linksOf(text) {
  const labels = labelsOf(text);
  const from = [];
  const after = [];
  let goal = null;
  let route = null;
  for (const l of labels) {
    const fm = l.match(FROM_RE);
    if (fm) { from.push(padCard(fm[1])); continue; }
    const am = l.match(AFTER_RE);
    if (am) { after.push(padCard(am[1])); continue; }
    if (!goal && GOAL_RE.test(l)) { goal = l; continue; }
    if (!route && ROUTE_RE.test(l)) { route = l; }
  }
  const taskBody = zone(text, 'task') || '';
  const tm = taskBody.match(TRIGGER_LINE_RE);
  const trigger = tm ? tm[1].trim() : null;
  return { from: [...new Set(from)], after: [...new Set(after)], goal, route, trigger };
}

/** Build role -> { created, extended[], dup_created[], legacy } from History + optional ROLE-CARDS.json. */
function roleCardIndex(root) {
  const base = root || process.cwd();
  const created = new Map();
  const extended = new Map();

  for (const f of cardFiles(base, /^card-\d+.*\.md$/)) {
    const cid = shortCardId(path.basename(f));
    if (!cid) continue;
    let text;
    try { text = fs.readFileSync(f, 'utf8'); } catch { continue; }
    const hist = zone(text, 'history') || '';
    for (const line of hist.split(/\r?\n/)) {
      const m = line.match(ROLE_DELTA_RE);
      if (!m) continue;
      const kind = m[1].toLowerCase();
      const role = m[2];
      const target = kind === 'created' ? created : extended;
      if (!target.has(role)) target.set(role, []);
      if (!target.get(role).includes(cid)) target.get(role).push(cid);
    }
  }

  let legacyMap = {};
  try {
    const rcPath = path.join(base, 'project', 'config', 'ROLE-CARDS.json');
    if (fs.existsSync(rcPath)) legacyMap = JSON.parse(fs.readFileSync(rcPath, 'utf8')) || {};
  } catch { /* optional file */ }

  const allRoles = new Set([...created.keys(), ...extended.keys(), ...Object.keys(legacyMap)]);
  const index = new Map();
  for (const role of allRoles) {
    const crList = (created.get(role) || []).slice().sort();
    const exList = (extended.get(role) || []).slice().sort();
    const legEntry = legacyMap[role] && typeof legacyMap[role] === 'object' ? legacyMap[role] : null;
    const createdCard = crList.length ? crList[0] : (legEntry && legEntry.card ? String(legEntry.card) : null);
    const dupCreated = crList.length > 1 ? crList.slice(1) : [];
    const legacy = !createdCard && Boolean(legEntry && legEntry.legacy === true);
    index.set(role, {
      created: createdCard,
      extended: exList,
      dup_created: dupCreated,
      legacy,
    });
  }
  return index;
}

/** Detect cycles in a directed graph (Map<id, string[]>) via 3-color DFS. */
function findCycles(adj) {
  const WHITE = 0;
  const GRAY = 1;
  const BLACK = 2;
  const color = new Map();
  const cycles = [];

  function dfs(u, trail) {
    color.set(u, GRAY);
    for (const v of adj.get(u) || []) {
      const c = color.get(v) || WHITE;
      if (c === GRAY) {
        const at = trail.indexOf(v);
        cycles.push(at >= 0 ? trail.slice(at).concat(v) : [u, v]);
      } else if (c === WHITE && adj.has(v)) {
        dfs(v, trail.concat(v));
      }
    }
    color.set(u, BLACK);
  }

  for (const node of adj.keys()) {
    if ((color.get(node) || WHITE) === WHITE) dfs(node, [node]);
  }
  return cycles;
}

/** Pure advisory check returning [{ rule, card, detail }]. */
function scanLinks(root, opts = {}) {
  const base = root || process.cwd();
  const since = opts.since || LINKS_SINCE;
  const byId = new Map();
  const adj = new Map();
  const findings = [];

  for (const f of cardFiles(base, /^card-\d+.*\.md$/)) {
    const cid = shortCardId(path.basename(f));
    if (!cid) continue;
    let text;
    try { text = fs.readFileSync(f, 'utf8'); } catch { continue; }
    const epic = String(field(text, 'epic') || '').trim();
    const links = linksOf(text);
    const day = createdDay(text) || '';
    const hist = zone(text, 'history') || '';
    const exempt = /exception:\s*[^\n]*\bboard-links\b/i.test(hist);
    byId.set(cid, { cid, file: path.basename(f), epic, board: boardNumberOf(epic), day, links, exempt });
    adj.set(cid, [...links.from, ...links.after]);
  }

  // L3 dangling & L1/L2/L6
  for (const c of byId.values()) {
    if (c.exempt) continue;
    for (const ref of [...c.links.from, ...c.links.after]) {
      if (!byId.has(ref)) {
        findings.push({ rule: 'L3_dangling', card: c.cid, detail: `${c.cid} references missing card ${ref}` });
      }
    }
    const isNew = Boolean(since) && (!c.day || c.day >= since);
    if (!isNew) continue;

    // L1: epic 6 (Spec) with numeric goal-NN should link to epic 9/9.x
    if (c.board === 6 && c.links.goal && /^goal-\d+$/.test(c.links.goal)) {
      const hasE9 = c.links.from.some((r) => byId.get(r) && byId.get(r).board === 9);
      if (!hasE9) {
        findings.push({ rule: 'L1_spec_no_parent', card: c.cid, detail: `${c.cid} (epic 6, ${c.links.goal}) has no from-card link to epic 9/9.x` });
      }
    }
    // L2: epic 7 (Run) parent link by route
    if (c.board === 7) {
      if (c.links.route === 'route-6' || c.links.route === 'route-7' || c.links.route === 'route-8') {
        const hasE6 = c.links.from.some((r) => byId.get(r) && byId.get(r).board === 6);
        if (!hasE6) {
          findings.push({ rule: 'L2_run_no_parent', card: c.cid, detail: `${c.cid} (epic 7, ${c.links.route}) has no from-card link to epic 6` });
        }
      } else if (c.links.route === 'route-9') {
        const hasE9 = c.links.from.some((r) => byId.get(r) && byId.get(r).board === 9);
        if (!hasE9) {
          findings.push({ rule: 'L2_run_no_parent', card: c.cid, detail: `${c.cid} (epic 7, route-9) has no from-card link to epic 9/9.x` });
        }
      }
    }
    // L6: helper epics 1/2/4/10 should declare trigger: line in ## Task
    if (HELPER_BOARDS.has(c.board) && !c.links.trigger) {
      findings.push({ rule: 'L6_helper_no_trigger', card: c.cid, detail: `${c.cid} (epic ${c.board}) missing trigger: line in ## Task` });
    }
  }

  // L4 cycles
  for (const cyc of findCycles(adj)) {
    findings.push({ rule: 'L4_cycle', card: cyc[0], detail: 'cycle detected: ' + cyc.join(' -> ') });
  }

  // L5 plumb-events.jsonl schema:2 orphans (schema:1 skipped)
  const plumbPath = path.join(base, '.forma', 'living', 'plumb-events.jsonl');
  if (fs.existsSync(plumbPath)) {
    try {
      const lines = fs.readFileSync(plumbPath, 'utf8').split(/\r?\n/);
      for (const line of lines) {
        if (!line.trim()) continue;
        let ev;
        try { ev = JSON.parse(line); } catch { continue; }
        if (!ev || ev.schema !== 2) continue;
        const cid = shortCardId(ev.card);
        const card = cid ? byId.get(cid) : null;
        if (!card) {
          findings.push({ rule: 'L5_plumb_orphan', card: cid || 'unknown', detail: `plumb schema:2 references unknown card ${ev.card}` });
          continue;
        }
        const okParent = card.board === 6
          || (card.links.route === 'route-9' && card.board === 9)
          || card.links.from.some((r) => {
            const p = byId.get(r);
            return p && (p.board === 6 || (card.links.route === 'route-9' && p.board === 9));
          });
        if (!okParent) {
          findings.push({ rule: 'L5_plumb_orphan', card: card.cid, detail: `plumb schema:2 card ${card.cid} does not resolve to epic 6 (or epic 9 on route-9)` });
        }
      }
    } catch { /* unreadable log is non-fatal */ }
  }

  return findings;
}

function run({ root, info, since } = {}) {
  const base = root || process.cwd();
  if (!fs.existsSync(boardDir(base))) return [];
  const findings = scanLinks(base, { since: since || LINKS_SINCE });
  if (Array.isArray(info)) {
    for (const f of findings) {
      info.push(`board-links: ${f.rule}: ${f.detail}`);
    }
  }
  return []; // advisory only in Wave 1
}

module.exports = {
  id: 'board-links',
  since: LINKS_SINCE,
  linksOf,
  roleCardIndex,
  findCycles,
  scanLinks,
  boardNumberOf,
  shortCardId,
  run,
};
