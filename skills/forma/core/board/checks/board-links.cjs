'use strict';

/**
 * board-links.cjs - labels-first card linkage check and #goal standard gates.
 *
 * Pure helpers exported for reuse by goal-status.cjs, resource-timeline.cjs, and tests:
 *   linksOf(text)         -> { from[], after[], goal, trigger|null, forGoals[], goalSlug|null }
 *   roleCardIndex(root)   -> Map<role, { created: cardId|null, extended: cardId[], dup_created: cardId[], legacy: boolean }>
 *   scanLinks(root, opts) -> [{ rule, card, detail }] (advisory L1..L6)
 *   scanGoalStandard(root, opts) -> [{ rule, card, detail }] (blocking #goal standard gates)
 *
 * Advisory rules (emitted to ctx.info; never breaks legacy cards before `since`):
 *   L1 spec_no_parent     - epic 6 card with numeric goal-NN lacks `from-card-N` in epic 9/9.x
 *   L2 run_no_parent      - epic 7 card lacks `from-card-N` in epic 6 or epic 9/9.x
 *   L3 dangling           - `from-card-N` or `after-card-N` points to a nonexistent card
 *   L4 cycle              - cycle in `from U after` graph (3-color DFS)
 *   L5 plumb_orphan       - plumb-events.jsonl schema:2 row whose card cannot resolve to epic 6, 7, 3, 8, or 9
 *   L6 helper_no_trigger  - epic 1/2/4/10 card created >= since without `trigger:` line in ## Task
 *
 * Blocking #goal standard gates (returned by run()):
 *   goal-has-children       - product goal (>= since) must have >= 1 linked child card
 *   child-has-goal          - new non-service card (>= since) must link to a product goal (supports exception:)
 *   goal-status-consistency - goal cannot be backlog with active children or done/reached with open children;
 *                             status "reached" requires explicit human confirmation in History (prohibition 8)
 *   goal-spend-parity       - declared aggregated spend on goal card matches children spend sum
 *   no-isGoalTag-all        - regression invariant: product-goal isGoalTag share <= 50% (excludes lanes)
 *
 * Pure ASCII (prohibition 19). Clean zone: no project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');
const { boardDir, cardFiles, labelsOf, field, zone, createdDay } = require('../../dashboard/lib/card.cjs');

const GOAL_SINCE_KEY = 'goal-standard'; // project activation date lives in .forma/living/checks.json (prohibition 16)
const FROM_RE = /^from-card-(\d+)$/i;
const AFTER_RE = /^after-card-(\d+)$/i;
const GOAL_RE = /^goal-(\d+|[a-z-]+)$/i;
const FOR_GOAL_RE = /^for-goal:([a-z0-9][a-z0-9_-]*)$/i;
const GOAL_COLON_RE = /^goal:([a-z0-9][a-z0-9_-]*)$/i;
const GOAL_NUM_RE = /^(goal-\d+(?:-[a-z0-9-]+)?)$/i;
const LANE_RE = /^lane-[a-z0-9-]+$/i;
const TRIGGER_LINE_RE = /^\s*trigger:\s*(.+?)\s*$/im;
const ROLE_DELTA_RE = /\brole\s+(created|extended):\s*`?([a-z0-9][a-z0-9_-]*(?:\.[a-z0-9_-]+)*)`?/i;
const TASK_KIND_RE = /^\s*\d+\s*(?:\u00b7|\|)\s*([a-z0-9_-]+)/i;

const HELPER_BOARDS = new Set([1, 2, 4, 10]);
const SERVICE_BOARDS = new Set([1, 2, 4, 5, 8, 10]);
const SERVICE_KINDS = new Set(['hygiene', 'service', 'audit', 'core', 'broker', 'archivist', 'describer', 'executor', 'template']);

const FALLBACK_EPIC_CODES = [
  'analytics',
  'structure',
  'protocol',
  'resources',
  'balance',
  'achievement',
  'discussion',
  'channels',
  'competencies',
  'segments',
  'results',
  'goals',
  'template',
];

const ATTEMPT_TOKENS_RE = /\battempt,\s*(\d[\d\s,]*)\s*(?:tokens|\u0442\u043e\u043a\u0435\u043d\u043e\u0432)\b/i;
const IN_OUT_TOKENS_RE = /\b(\d[\d\s,]*)\s*in\s*\/\s*(\d[\d\s,]*)\s*out\b/i;
const UNKNOWN_TOKENS_RE = /\battempt,\s*unknown\b/i;

const DECLARED_SPEND_PATTERNS = [
  /^\s*(?:goal_spend_tokens|goalSpendTokens|total_tokens)\s*:\s*["']?(\d[\d\s,_]*)["']?\s*$/im,
  /\b(?:goal-spend|aggregated\s+spend|goal\s+spend)\s*:\s*(\d[\d\s,_]*)\s*(?:tokens|\u0442\u043e\u043a\u0435\u043d\u043e\u0432)\b/i,
];

const HUMAN_HISTORY_ACTOR_RE = /^\s*-\s*`?(?:Human|\u0427\u0435\u043b\u043e\u0432\u0435\u043a)`?\s*,/im;
const HUMAN_CONFIRM_RE = new RegExp(
  [
    '\\bhuman\\s+(?:confirm(?:ed|s|ation)?|accept(?:ed|s|ance)?|approv(?:ed|al))\\b',
    '\\b(?:confirmed|accepted|approved)\\s+by\\s+human\\b',
    '\\u0447\\u0435\\u043b\\u043e\\u0432\\u0435\\u043a\\s+(?:\\u043f\\u043e\\u0434\\u0442\\u0432\\u0435\\u0440\\u0434\\u0438\\u043b|\\u043f\\u0440\\u0438\\u043d\\u044f\\u043b|\\u043e\\u0434\\u043e\\u0431\\u0440\\u0438\\u043b)',
    '(?:\\u043f\\u043e\\u0434\\u0442\\u0432\\u0435\\u0440\\u0436\\u0434\\u0435\\u043d[\\u0430\\u043e]?|\\u043f\\u0440\\u0438\\u043d\\u044f\\u0442[\\u0430\\u043e]?)\\s+\\u0447\\u0435\\u043b\\u043e\\u0432\\u0435\\u043a\\u043e\\u043c',
    '\\u043f\\u0440\\u0438[\\u0435\\u0451]\\u043c\\u043a\\u0430\\s+\\u0447\\u0435\\u043b\\u043e\\u0432\\u0435\\u043a\\u0430',
  ].join('|'),
  'i'
);

function shortCardId(nameOrId) {
  const s = String(nameOrId || '').trim();
  const m = s.match(/card-\d+/i);
  if (m) return m[0].toLowerCase();
  if (/^\d+$/.test(s)) return `card-${s}`;
  return null;
}

function cardNumOf(cid) {
  const m = String(cid || '').match(/(\d+)/);
  return m ? m[1] : null;
}

function boardNumberOf(epicText) {
  const m = String(epicText || '').trim().match(/^(\d+)\./);
  return m ? Number(m[1]) : null;
}

function padCard(numStr) {
  return 'card-' + String(numStr).padStart(3, '0');
}

function parseIntLoose(raw) {
  const cleaned = String(raw || '').replace(/[\s,_]+/g, '');
  if (!/^\d+$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function loadEpicLaneSet(root) {
  const set = new Set();
  for (const code of FALLBACK_EPIC_CODES) {
    set.add('goal-' + code);
    set.add('lane-' + code);
  }
  const base = root || process.cwd();
  const candidates = [
    path.join(base, 'project', 'config', 'boards.json'),
    path.join(base, '.forma', 'board', 'boards.json'),
    path.join(base, '.forma', 'protocol', 'boards.json'),
  ];
  for (const fp of candidates) {
    if (!fs.existsSync(fp)) continue;
    try {
      const cfg = JSON.parse(fs.readFileSync(fp, 'utf8'));
      if (cfg && Array.isArray(cfg.boards)) {
        for (const b of cfg.boards) {
          if (!b || !b.code) continue;
          const code = String(b.code).trim().toLowerCase();
          if (code) {
            set.add('goal-' + code);
            set.add('lane-' + code);
          }
        }
        break;
      }
    } catch { /* ignore invalid boards.json */ }
  }
  return set;
}

function isLaneLabel(label, epicLaneSet) {
  const low = String(label || '').trim().toLowerCase();
  if (!low) return false;
  if (LANE_RE.test(low)) return true;
  return Boolean(epicLaneSet && epicLaneSet.has(low));
}

function isProductGoalLabel(label, epicLaneSet) {
  const low = String(label || '').trim().toLowerCase();
  if (!low) return false;
  if (isLaneLabel(low, epicLaneSet)) return false;
  if (low === 'goal' || low === '#goal') return true;
  if (GOAL_COLON_RE.test(low)) return true;
  if (GOAL_NUM_RE.test(low)) return true;
  return false;
}

function isExplicitGoalCardLabel(label, epicLaneSet) {
  const low = String(label || '').trim().toLowerCase();
  if (!low) return false;
  if (isLaneLabel(low, epicLaneSet)) return false;
  return low === 'goal' || low === '#goal' || GOAL_COLON_RE.test(low);
}

function extractGoalSlug(label) {
  const low = String(label || '').trim().toLowerCase();
  const mColon = GOAL_COLON_RE.exec(low);
  if (mColon) return mColon[1];
  const mNum = GOAL_NUM_RE.exec(low);
  if (mNum) return mNum[1];
  return null;
}

function extractForGoals(labels) {
  const out = new Set();
  for (const l of labels || []) {
    const m = FOR_GOAL_RE.exec(String(l).trim());
    if (m) out.add(m[1].toLowerCase());
  }
  return [...out].sort();
}

function parseCardKind(text) {
  const fmKind = field(text, 'kind');
  if (fmKind) return String(fmKind).trim().toLowerCase();
  const taskBody = zone(text, 'task') || '';
  const firstLine = taskBody.split(/\r?\n/).find((l) => l.trim());
  if (!firstLine) return '';
  const m = firstLine.match(TASK_KIND_RE);
  return m ? m[1].trim().toLowerCase() : '';
}

function isProductGoalCard(card, epicLaneSet) {
  if (!card) return false;
  if (card.kind === 'goal') return true;
  return (card.labels || []).some((l) => isExplicitGoalCardLabel(l, epicLaneSet));
}

function isGoalTagCard(card, epicLaneSet) {
  if (!card) return false;
  if (card.kind === 'goal') return true;
  return (card.labels || []).some((l) => isProductGoalLabel(l, epicLaneSet));
}

function isServiceCard(card) {
  if (!card) return false;
  if (SERVICE_BOARDS.has(card.board)) return true;
  if (card.kind && SERVICE_KINDS.has(card.kind)) return true;
  return false;
}

function hasRuleException(text, ruleName) {
  const hist = zone(text, 'history') || '';
  const task = zone(text, 'task') || '';
  const combined = hist + '\n' + task;
  const escaped = String(ruleName || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp('exception:\\s*[^\\n]*\\b(?:board-links|goal-standard|' + escaped + ')\\b', 'i');
  if (re.test(combined)) return true;
  if (ruleName === 'child-has-goal' && /exception:\s*[^\n]*\bservice\b/i.test(combined)) return true;
  return false;
}

function hasHumanReachedConfirmation(text) {
  const hist = zone(text, 'history') || '';
  if (!hist.trim()) return false;
  if (HUMAN_HISTORY_ACTOR_RE.test(hist)) return true;
  if (HUMAN_CONFIRM_RE.test(hist)) return true;
  return false;
}

function parseCardTokens(text) {
  const hist = zone(text, 'history') || '';
  let tokens = 0;
  let hasUnknown = false;
  for (const line of hist.split(/\r?\n/)) {
    const am = line.match(ATTEMPT_TOKENS_RE);
    if (am) {
      const n = parseIntLoose(am[1]);
      if (n !== null) tokens += n;
      continue;
    }
    if (UNKNOWN_TOKENS_RE.test(line)) {
      hasUnknown = true;
      continue;
    }
    const io = line.match(IN_OUT_TOKENS_RE);
    if (io) {
      const nIn = parseIntLoose(io[1]);
      const nOut = parseIntLoose(io[2]);
      if (nIn !== null && nOut !== null) tokens += nIn + nOut;
    }
  }
  return { tokens, hasUnknown };
}

function parseDeclaredGoalSpend(text) {
  for (const re of DECLARED_SPEND_PATTERNS) {
    const m = String(text || '').match(re);
    if (m) {
      const n = parseIntLoose(m[1]);
      if (n !== null) return n;
    }
  }
  return null;
}

/** Extract canonical links from card markdown (labels-first, zero new frontmatter keys). */
function linksOf(text) {
  const labels = labelsOf(text);
  const from = [];
  const after = [];
  const forGoals = [];
  let goal = null;
  let goalSlug = null;
  for (const l of labels) {
    const fm = l.match(FROM_RE);
    if (fm) { from.push(padCard(fm[1])); continue; }
    const am = l.match(AFTER_RE);
    if (am) { after.push(padCard(am[1])); continue; }
    const fgm = l.match(FOR_GOAL_RE);
    if (fgm) { forGoals.push(fgm[1].toLowerCase()); continue; }
    const gcm = l.match(GOAL_COLON_RE);
    if (gcm && !goalSlug) { goalSlug = gcm[1].toLowerCase(); }
    if (!goal && GOAL_RE.test(l)) { goal = l; continue; }
  }
  const taskBody = zone(text, 'task') || '';
  const tm = taskBody.match(TRIGGER_LINE_RE);
  const trigger = tm ? tm[1].trim() : null;
  return {
    from: [...new Set(from)],
    after: [...new Set(after)],
    forGoals: [...new Set(forGoals)],
    goal,
    goalSlug,
    trigger,
  };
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
  const since = opts.since || null;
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
    // L2: epic 7 (Run) parent link (from epic 6 Spec or epic 9/9.x Intent)
    if (c.board === 7) {
      const hasParent = c.links.from.some((r) => byId.get(r) && (byId.get(r).board === 6 || byId.get(r).board === 9));
      if (!hasParent) {
        findings.push({ rule: 'L2_run_no_parent', card: c.cid, detail: `${c.cid} (epic 7) has no from-card link to epic 6 or epic 9/9.x` });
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
        if (String(ev.card || '').trim().startsWith('--')) continue;
        const cid = shortCardId(ev.card);
        const card = cid ? byId.get(cid) : null;
        if (!card) {
          findings.push({ rule: 'L5_plumb_orphan', card: cid || 'unknown', detail: `plumb schema:2 references unknown card ${ev.card}` });
          continue;
        }
        const validPlumbBoard = (b) => b === 6 || b === 7 || b === 3 || b === 8 || b === 9;
        const okParent = validPlumbBoard(card.board)
          || card.links.from.some((r) => {
            const p = byId.get(r);
            return p && validPlumbBoard(p.board);
          });
        if (!okParent) {
          findings.push({ rule: 'L5_plumb_orphan', card: card.cid, detail: `plumb schema:2 card ${card.cid} does not resolve to epic 6, 7, 3, 8, or 9` });
        }
      }
    } catch { /* unreadable log is non-fatal */ }
  }

  return findings;
}

/**
 * Scan the board for #goal standard gates:
 *   1. goal-has-children
 *   2. child-has-goal
 *   3. goal-status-consistency (including prohibition 8 for status: reached)
 *   4. goal-spend-parity
 *   5. no-isGoalTag-all
 *
 * Returns [{ rule, card, detail }].
 */
function scanGoalStandard(root, opts = {}) {
  const base = root || process.cwd();
  const since = opts.since || null;
  const epicLaneSet = loadEpicLaneSet(base);
  const byId = new Map();
  const goalSlugToCard = new Map();
  const findings = [];

  for (const f of cardFiles(base, /^card-\d+.*\.md$/)) {
    const cid = shortCardId(path.basename(f));
    if (!cid) continue;
    let text;
    try { text = fs.readFileSync(f, 'utf8'); } catch { continue; }
    const epic = String(field(text, 'epic') || '').trim();
    const status = String(field(text, 'status') || '').trim().toLowerCase();
    const labels = labelsOf(text);
    const links = linksOf(text);
    const day = createdDay(text) || '';
    const kind = parseCardKind(text);
    const card = {
      cid,
      num: cardNumOf(cid),
      file: path.basename(f),
      text,
      epic,
      board: boardNumberOf(epic),
      status,
      labels,
      links,
      day,
      kind,
      isGoalCard: false,
      isGoalTag: false,
      isService: false,
    };
    card.isGoalCard = isProductGoalCard(card, epicLaneSet);
    card.isGoalTag = isGoalTagCard(card, epicLaneSet);
    card.isService = isServiceCard(card);
    byId.set(cid, card);

    if (card.isGoalCard) {
      if (links.goalSlug) goalSlugToCard.set(links.goalSlug, cid);
      for (const l of labels) {
        const sl = extractGoalSlug(l);
        if (sl && !isLaneLabel(l, epicLaneSet)) goalSlugToCard.set(sl, cid);
      }
    }
  }

  // Resolve transitive product-goal ancestors for every card
  function resolveGoalAncestors(cid) {
    const goals = new Set();
    const visited = new Set([cid]);
    const queue = [cid];
    while (queue.length) {
      const curId = queue.shift();
      const cur = byId.get(curId);
      if (!cur) continue;
      for (const fg of cur.links.forGoals) {
        const gCid = goalSlugToCard.get(fg) || (byId.has(fg) && byId.get(fg).isGoalCard ? fg : null);
        if (gCid && gCid !== cid) goals.add(gCid);
      }
      for (const parentId of cur.links.from) {
        if (visited.has(parentId)) continue;
        visited.add(parentId);
        const p = byId.get(parentId);
        if (!p) continue;
        if (p.isGoalCard && p.cid !== cid) goals.add(p.cid);
        queue.push(parentId);
      }
    }
    return [...goals];
  }

  // Build goalCid -> child cards[] map
  const childrenByGoal = new Map();
  const goalAncestorsByCard = new Map();
  for (const c of byId.values()) {
    if (c.isGoalCard) {
      if (!childrenByGoal.has(c.cid)) childrenByGoal.set(c.cid, []);
    }
  }
  for (const c of byId.values()) {
    const ancestors = resolveGoalAncestors(c.cid);
    goalAncestorsByCard.set(c.cid, ancestors);
    if (!c.isGoalCard) {
      for (const gCid of ancestors) {
        if (!childrenByGoal.has(gCid)) childrenByGoal.set(gCid, []);
        childrenByGoal.get(gCid).push(c);
      }
    }
  }

  // Rule 5: no-isGoalTag-all (board-wide regression invariant: <= 50%)
  const totalCards = byId.size;
  if (totalCards >= 2) {
    let goalTagCount = 0;
    for (const c of byId.values()) {
      if (c.isGoalTag) goalTagCount++;
    }
    if (goalTagCount > totalCards * 0.5) {
      const pct = ((goalTagCount / totalCards) * 100).toFixed(1);
      findings.push({
        rule: 'no-isGoalTag-all',
        card: 'board',
        detail: `isGoalTag share is ${pct}% (${goalTagCount}/${totalCards} cards) > 50% threshold (epic lanes goal-<epic>/lane-* must not be tagged as product goals)`,
      });
    }
  }

  // Per-card rules
  for (const c of byId.values()) {
    const isNew = Boolean(since) && (!c.day || c.day >= since);

    if (c.isGoalCard) {
      const children = childrenByGoal.get(c.cid) || [];

      // Rule 3a: Prohibition 8 - status "reached" requires human confirmation (always enforced)
      if (c.status === 'reached' && !hasHumanReachedConfirmation(c.text)) {
        findings.push({
          rule: 'goal-status-consistency',
          card: c.cid,
          detail: `${c.cid} has status "reached" without human confirmation in History (prohibition 8)`,
        });
      }

      if (!isNew) continue;

      // Rule 1: goal-has-children
      if (children.length === 0 && !hasRuleException(c.text, 'goal-has-children')) {
        findings.push({
          rule: 'goal-has-children',
          card: c.cid,
          detail: `${c.cid} has no linked child cards (link children via for-goal:<slug> or from-card-${c.num})`,
        });
      }

      // Rule 3b & 3c: goal-status-consistency (backlog with active children; done/reached with open children)
      if (children.length > 0 && !hasRuleException(c.text, 'goal-status-consistency')) {
        if (c.status === 'backlog') {
          const active = children.filter((ch) => ch.status !== 'backlog');
          if (active.length > 0) {
            const sample = active.slice(0, 3).map((ch) => ch.cid).join(', ');
            findings.push({
              rule: 'goal-status-consistency',
              card: c.cid,
              detail: `${c.cid} is backlog while ${active.length} child card(s) are active (${sample})`,
            });
          }
        } else if (c.status === 'done' || c.status === 'reached') {
          const open = children.filter((ch) => ch.status !== 'done' && ch.status !== 'reached');
          if (open.length > 0) {
            const sample = open.slice(0, 3).map((ch) => ch.cid).join(', ');
            findings.push({
              rule: 'goal-status-consistency',
              card: c.cid,
              detail: `${c.cid} is ${c.status} while ${open.length} child card(s) are still open (${sample})`,
            });
          }
        }
      }

      // Rule 4: goal-spend-parity (only when aggregated spend is explicitly declared on the goal card)
      if (!hasRuleException(c.text, 'goal-spend-parity')) {
        const declared = parseDeclaredGoalSpend(c.text);
        if (declared !== null) {
          let childrenTokens = 0;
          for (const ch of children) {
            childrenTokens += parseCardTokens(ch.text).tokens;
          }
          const selfTokens = parseCardTokens(c.text).tokens;
          const totalWithSelf = childrenTokens + selfTokens;
          const tolChildren = Math.max(100, Math.round(childrenTokens * 0.05));
          const tolTotal = Math.max(100, Math.round(totalWithSelf * 0.05));
          const matchesChildren = Math.abs(declared - childrenTokens) <= tolChildren;
          const matchesTotal = Math.abs(declared - totalWithSelf) <= tolTotal;
          if (!matchesChildren && !matchesTotal) {
            findings.push({
              rule: 'goal-spend-parity',
              card: c.cid,
              detail: `${c.cid} declared aggregated spend (${declared} tokens) does not match children sum (${childrenTokens} tokens, with self ${totalWithSelf} tokens)`,
            });
          }
        }
      }
    } else {
      // Rule 2: child-has-goal (for new non-service cards since cutoff, with exception: support)
      if (!isNew) continue;
      if (c.isService) continue;
      if (hasRuleException(c.text, 'child-has-goal')) continue;

      const hasForGoal = c.links.forGoals.length > 0;
      const hasGoalAncestor = (goalAncestorsByCard.get(c.cid) || []).length > 0;
      if (!hasForGoal && !hasGoalAncestor) {
        findings.push({
          rule: 'child-has-goal',
          card: c.cid,
          detail: `${c.cid} is not linked to any product goal (add for-goal:<slug>, from-card-<goal>, or exception: child-has-goal for service cards)`,
        });
      }
    }
  }

  return findings;
}

function run({ root, info, since } = {}) {
  const base = root || process.cwd();
  if (!fs.existsSync(boardDir(base))) return [];

  const advisory = scanLinks(base, { since: since || null });
  if (Array.isArray(info)) {
    for (const f of advisory) {
      info.push(`board-links: ${f.rule}: ${f.detail}`);
    }
  }

  const goalFindings = scanGoalStandard(base, { since: since || null });
  return goalFindings.map((f) => `board-links: ${f.rule}: ${f.detail}`);
}

module.exports = {
  id: 'board-links',
  since: GOAL_SINCE_KEY,
  linksOf,
  roleCardIndex,
  findCycles,
  scanLinks,
  scanGoalStandard,
  boardNumberOf,
  shortCardId,
  loadEpicLaneSet,
  isLaneLabel,
  isProductGoalLabel,
  isProductGoalCard,
  isGoalTagCard,
  extractGoalSlug,
  extractForGoals,
  parseCardKind,
  parseCardTokens,
  parseDeclaredGoalSpend,
  hasHumanReachedConfirmation,
  run,
};
