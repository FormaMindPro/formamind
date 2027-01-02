#!/usr/bin/env node
'use strict';

/**
 * board-dispatcher.cjs - deterministic 10-board dispatch planner (plan-only).
 *
 * Plan-only: computes a deterministic dispatch plan and records explicit
 * checkpoints (`--mark-done archivist|hygiene`). Does not spawn or invoke
 * agents automatically.
 *
 * Reads `boards.json` (with built-in 10-board fallback), `.devtool/features/`
 * cards, `project/config/PROJECT.md` thresholds, and `.forma/living/board-queue.jsonl`
 * to compute a deterministic dispatch plan respecting parallel slots, attempt
 * budgets, Kit wave batching, and Archivist/Hygiene interval counters.
 *
 * Pure Node.js, zero external dependencies, strict ASCII (prohibition 19),
 * zero project traces (prohibition 16).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

let boardQueue = null;
try {
  boardQueue = require('./board-queue.cjs');
} catch {
  boardQueue = null;
}

const DEFAULT_BOARDS = [
  {
    key: 'analytics', number: 1, owner: 'Broker', class: 'helper', epic: '1. Analytics',
    lane_class: 'workshop', approval_mode: 'human_required',
    stage_chain: ['spec:broker', 'kit:broker', 'run:broker', 'intent:intent', 'human:human', 'core:core'],
    conditional_stages: [], exit_gate: 'model_registry_valid', return_target: 1,
  },
  {
    key: 'structure', number: 2, owner: 'Archivist', class: 'helper', epic: '2. Structure',
    lane_class: 'workshop', approval_mode: 'core_auto_human_on_alert',
    stage_chain: ['spec:archivist', 'kit:archivist', 'run:archivist', 'core:core'],
    conditional_stages: [], exit_gate: 'archivist_auto_gate', return_target: 5,
  },
  {
    key: 'protocol', number: 3, owner: 'Kit', class: 'node', epic: '3. Protocol',
    lane_class: 'gateway', approval_mode: 'gateway_no_human',
    stage_chain: ['spec:plumb', 'kit:kit', 'run:kit'],
    conditional_stages: [], exit_gate: 'role_quality_gate', return_target: 8,
  },
  {
    key: 'resources', number: 4, owner: 'Describer', class: 'helper', epic: '4. Resources',
    lane_class: 'workshop', approval_mode: 'core_auto_human_on_alert',
    stage_chain: ['spec:cards', 'kit:describer', 'run:describer', 'core:core'],
    conditional_stages: [], exit_gate: 'describer_auto_gate', return_target: 5,
  },
  {
    key: 'balance', number: 5, owner: 'Core', class: 'node', epic: '5. Balance',
    lane_class: 'workshop', approval_mode: 'human_on_verdict',
    stage_chain: ['spec:core', 'kit:core', 'run:core', 'human:human', 'core:core'],
    conditional_stages: [], exit_gate: 'core_cycle_verdict', return_target: null,
  },
  {
    key: 'discussion', number: 6, owner: 'Spec', class: 'node', epic: '6. Discussion',
    lane_class: 'workshop', approval_mode: 'core_only',
    stage_chain: ['intent:intent', 'spec:spec', 'kit:spec', 'run:spec', 'core:core'],
    conditional_stages: [], exit_gate: 'spec_slice_ready', return_target: 9,
  },
  {
    key: 'channels', number: 7, owner: 'Run', class: 'node', epic: '7. Channels',
    lane_class: 'production', approval_mode: 'human_on_accept',
    stage_chain: ['spec:spec/intent', 'kit:plumb/kit?', 'run:run', 'intent:intent', 'human:human', 'core:core'],
    conditional_stages: ['kit'], exit_gate: 'check_ready_green', return_target: { role_defect: 8, slicing_or_budget: 6 },
  },
  {
    key: 'competencies', number: 8, owner: 'Plumb', class: 'helper', epic: '8. Competencies',
    lane_class: 'gateway', approval_mode: 'gateway_no_human',
    stage_chain: ['spec:spec/kit', 'kit:plumb', 'run:plumb'],
    conditional_stages: [], exit_gate: 'plumb_reading_recorded', return_target: { matched: 7, missing: 3, unclear: 6 },
  },
  {
    key: 'results', number: 9, owner: 'Intent', class: 'node', epic: '9. Results',
    lane_class: 'production', approval_mode: 'human_required',
    stage_chain: ['intent:intent', 'spec:intent', 'kit:intent', 'run:intent', 'intent:intent', 'human:human', 'core:core'],
    conditional_stages: [], exit_gate: 'human_confirmed', return_target: 6,
  },
  {
    key: 'template', number: 10, owner: 'Executor', class: 'helper', epic: '10. Template',
    lane_class: 'workshop', approval_mode: 'core_only',
    stage_chain: ['spec:core', 'kit:executor', 'run:executor', 'core:core'],
    conditional_stages: [], exit_gate: 'hygiene_check_green', return_target: 5,
  },
];

const OWNER_TO_BOARD = new Map(DEFAULT_BOARDS.map((b) => [b.owner.toLowerCase(), b.key]));

function normalizeBoardEntry(entry, idx) {
  const fallback = DEFAULT_BOARDS[idx] || DEFAULT_BOARDS[0];
  const key = String(entry.key || entry.id || entry.code || fallback.key).toLowerCase();
  const number = Number.isFinite(Number(entry.number || entry.epic_number)) ? Number(entry.number || entry.epic_number) : fallback.number;
  const owner = String(entry.owner || fallback.owner);
  const cls = String(entry.class || entry.kind || fallback.class);
  const epic = String(entry.epic || entry.name || entry.label || fallback.epic);
  const lane_class = String(entry.lane_class || fallback.lane_class || 'workshop');
  const approval_mode = String(entry.approval_mode || fallback.approval_mode || 'human_required');
  const stage_chain = Array.isArray(entry.stage_chain) && entry.stage_chain.length
    ? entry.stage_chain.map((s) => String(s))
    : [...(fallback.stage_chain || [])];
  const conditional_stages = Array.isArray(entry.conditional_stages)
    ? entry.conditional_stages.map((s) => String(s))
    : [...(fallback.conditional_stages || [])];
  const exit_gate = entry.exit_gate != null ? String(entry.exit_gate) : (fallback.exit_gate || null);
  const return_target = entry.return_target !== undefined ? entry.return_target : fallback.return_target;
  return {
    key, number, owner, class: cls, epic,
    lane_class, approval_mode, stage_chain, conditional_stages, exit_gate, return_target,
  };
}

function loadBoards(root) {
  const candidates = [
    path.join(root, '.forma', 'board', 'boards.json'),
    path.join(root, '.forma', 'protocol', 'skills', 'forma', 'core', 'board', 'boards.json'),
  ];
  for (const file of candidates) {
    try {
      if (!fs.existsSync(file)) continue;
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      const list = Array.isArray(raw) ? raw : (Array.isArray(raw && raw.boards) ? raw.boards : null);
      if (list && list.length > 0) {
        return {
          source: file,
          contract_version: (raw && raw.contract_version) ? String(raw.contract_version) : '2.0',
          stage_model: (raw && raw.stage_model) ? String(raw.stage_model) : 'stage:executor',
          defaults: (raw && raw.defaults && typeof raw.defaults === 'object') ? raw.defaults : null,
          boards: list.map((item, i) => normalizeBoardEntry(item, i)),
        };
      }
    } catch { /* fallback to next candidate */ }
  }
  return {
    source: 'builtin-default',
    contract_version: '2.0',
    stage_model: 'stage:executor',
    defaults: null,
    boards: DEFAULT_BOARDS.map((b) => ({
      ...b,
      stage_chain: [...b.stage_chain],
      conditional_stages: [...b.conditional_stages],
    })),
  };
}

function readProjectConfig(root) {
  const defaults = {
    volume: 25,
    attempts: 3,
    parallel: 6,
    archivist_interval: null,
    hygiene_interval: 25,
    kit_batch_wave: true,
  };
  const candidates = [
    path.join(root, 'project', 'config', 'PROJECT.md'),
    path.join(root, 'PROJECT.md'),
  ];
  let md = '';
  for (const f of candidates) {
    try {
      if (fs.existsSync(f)) {
        md = fs.readFileSync(f, 'utf8');
        break;
      }
    } catch { /* ignore */ }
  }
  if (!md) {
    return { ...defaults, archivist_interval: defaults.volume };
  }

  const readNum = (key) => {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`<!--\\s*k:${escaped}\\s*-->[^|\\n]*\\|\\s*\`?(\\d+)\`?`, 'i');
    const m = md.match(re);
    return m ? Number(m[1]) : null;
  };
  const readBool = (key) => {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`<!--\\s*k:${escaped}\\s*-->[^|\\n]*\\|\\s*\`?(true|false)\`?`, 'i');
    const m = md.match(re);
    return m ? m[1].toLowerCase() === 'true' : null;
  };

  const volume = readNum('volume');
  const attempts = readNum('attempts');
  const parallel = readNum('routes.parallel');
  const archInterval = readNum('archivist_interval');
  const hygInterval = readNum('hygiene_interval');
  const kitBatch = readBool('kit_batch_wave');

  const resolvedVolume = volume !== null ? volume : defaults.volume;
  return {
    volume: resolvedVolume,
    attempts: attempts !== null ? attempts : defaults.attempts,
    parallel: parallel !== null ? parallel : defaults.parallel,
    archivist_interval: archInterval !== null ? archInterval : resolvedVolume,
    hygiene_interval: hygInterval !== null ? hygInterval : defaults.hygiene_interval,
    kit_batch_wave: kitBatch !== null ? kitBatch : defaults.kit_batch_wave,
  };
}

function parseFrontmatterLite(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const fm = {};
  if (!m) return fm;
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1];
    let val = kv[2].trim();
    if (key === 'labels') {
      const inner = val.replace(/^\[/, '').replace(/\]$/, '');
      fm.labels = inner
        ? inner.split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean)
        : [];
      continue;
    }
    if (val === 'null' || val === '~' || val === '') {
      fm[key] = null;
    } else {
      fm[key] = val.replace(/^["']|["']$/g, '');
    }
  }
  return fm;
}

function countAttempts(text) {
  const m = text.match(/\n##\s+History\b([\s\S]*?)(?:\n##\s+|$)/i);
  if (!m) return 0;
  const lines = m[1].split(/\r?\n/);
  let count = 0;
  for (const l of lines) {
    if (/^\s*-\s+`Run`.*:\s*stage\s+(exec|check)\b/i.test(l)) {
      count += 1;
    } else if (/^\s*-\s+`Kit`.*:\s*stage\s+exec\b/i.test(l)) {
      count += 1;
    }
  }
  return count;
}

function readCardsFromDir(dirPath, isDone) {
  const out = [];
  if (!fs.existsSync(dirPath)) return out;
  let entries = [];
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const ent of entries) {
    if (!ent.isFile() || !ent.name.endsWith('.md')) continue;
    if (!/^card-\d+/.test(ent.name)) continue;
    const full = path.join(dirPath, ent.name);
    let text = '';
    try {
      text = fs.readFileSync(full, 'utf8');
    } catch {
      continue;
    }
    const fm = parseFrontmatterLite(text);
    const shortMatch = ent.name.match(/^(card-\d+)/);
    out.push({
      id: fm.id || ent.name.replace(/\.md$/, ''),
      shortId: shortMatch ? shortMatch[1] : ent.name.replace(/\.md$/, ''),
      status: fm.status || (isDone ? 'done' : 'backlog'),
      assignee: fm.assignee || null,
      epic: fm.epic || '',
      labels: Array.isArray(fm.labels) ? fm.labels : [],
      completedAt: fm.completedAt || null,
      modified: fm.modified || null,
      done: isDone,
      attempts: isDone ? 0 : countAttempts(text),
    });
  }
  return out;
}

function matchBoardKeyForCard(card, boards) {
  const epicText = String(card.epic || '').trim();
  const numMatch = epicText.match(/^(\d+)\./);
  if (numMatch) {
    const n = Number(numMatch[1]);
    const byNum = boards.find((b) => b.number === n);
    if (byNum) return byNum.key;
  }
  const lowEpic = epicText.toLowerCase();
  for (const b of boards) {
    if (lowEpic && (lowEpic === b.epic.toLowerCase() || lowEpic.includes(b.key))) {
      return b.key;
    }
  }
  if (card.assignee) {
    const byOwner = OWNER_TO_BOARD.get(String(card.assignee).toLowerCase());
    if (byOwner) return byOwner;
  }
  return null;
}

const CHECKPOINT_TARGETS = {
  archivist: { event: 'archivist.done', board: 'structure', assignee: 'Archivist' },
  hygiene: { event: 'hygiene.done', board: 'template', assignee: 'Executor' },
};

const BOARD_CHECKPOINT_EVENT = {
  structure: 'archivist.done',
  template: 'hygiene.done',
};

function readAllQueueEvents(root) {
  if (boardQueue && typeof boardQueue.readEvents === 'function') {
    return boardQueue.readEvents(root, { unacked: false });
  }
  const qp = path.join(root, '.forma', 'living', 'board-queue.jsonl');
  if (!fs.existsSync(qp)) return [];
  const out = [];
  try {
    const raw = fs.readFileSync(qp, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) out.push(parsed);
      } catch { /* skip malformed line */ }
    }
  } catch { /* ignore unreadable queue */ }
  return out;
}

function lastCheckpointTimestamp(queueEvents, eventName) {
  if (!eventName || !Array.isArray(queueEvents)) return 0;
  let latest = 0;
  for (const ev of queueEvents) {
    if (!ev || ev.event !== eventName) continue;
    const t = Date.parse(String(ev.ts || ''));
    if (Number.isFinite(t) && t > latest) latest = t;
  }
  return latest;
}

function closedSinceLast(doneCards, boardKey, boards, queueEvents) {
  let latestCardTs = 0;
  for (const c of doneCards) {
    const key = matchBoardKeyForCard(c, boards);
    if (key !== boardKey) continue;
    const t = Date.parse(String(c.completedAt || c.modified || ''));
    if (Number.isFinite(t) && t > latestCardTs) latestCardTs = t;
  }
  const cpEvent = BOARD_CHECKPOINT_EVENT[boardKey] || null;
  const latestCheckpointTs = lastCheckpointTimestamp(queueEvents, cpEvent);
  const latestTs = Math.max(latestCardTs, latestCheckpointTs);
  let count = 0;
  for (const c of doneCards) {
    const key = matchBoardKeyForCard(c, boards);
    if (key === boardKey) continue;
    const t = Date.parse(String(c.completedAt || c.modified || ''));
    if (latestTs === 0 || (Number.isFinite(t) && t > latestTs)) {
      count += 1;
    }
  }
  return count;
}

function markDone(root, target) {
  const key = String(target || '').toLowerCase();
  const spec = CHECKPOINT_TARGETS[key];
  if (!spec) {
    return { ok: false, error: `invalid --mark-done target: ${target} (expected archivist or hygiene)` };
  }
  if (!boardQueue || typeof boardQueue.appendEvent !== 'function') {
    return { ok: false, error: 'board-queue.cjs is not available' };
  }
  const payload = {
    event: spec.event,
    board: spec.board,
    assignee: spec.assignee,
    note: 'checkpoint',
  };
  const res = boardQueue.appendEvent(path.resolve(root), payload);
  if (!res.ok) return res;
  return { ok: true, target: key, ...payload, id: res.id, path: res.path };
}

function buildDispatchPlan(root) {
  const resolvedRoot = path.resolve(root);
  const {
    source: boardsSource,
    contract_version: contractVersion,
    stage_model: stageModel,
    boards,
  } = loadBoards(resolvedRoot);
  const boardByKey = new Map(boards.map((b) => [b.key, b]));
  const config = readProjectConfig(resolvedRoot);
  const boardDir = path.join(resolvedRoot, '.devtool', 'features');
  const activeCards = readCardsFromDir(boardDir, false);
  const doneCards = readCardsFromDir(path.join(boardDir, 'done'), true);

  let pendingEvents = [];
  if (boardQueue && typeof boardQueue.readEvents === 'function') {
    pendingEvents = boardQueue.readEvents(resolvedRoot, { unacked: true });
  }
  const allQueueEvents = readAllQueueEvents(resolvedRoot);

  const byBoardActive = new Map();
  const byBoardDone = new Map();
  const byBoardEvents = new Map();

  for (const b of boards) {
    byBoardActive.set(b.key, []);
    byBoardDone.set(b.key, []);
    byBoardEvents.set(b.key, []);
  }

  const unmappedCards = [];
  for (const c of activeCards) {
    const key = matchBoardKeyForCard(c, boards);
    if (key && byBoardActive.has(key)) {
      byBoardActive.get(key).push(c);
    } else {
      unmappedCards.push({
        id: c.id,
        shortId: c.shortId,
        done: false,
        epic: c.epic || null,
        assignee: c.assignee || null,
        reason: (!c.epic && !c.assignee) ? 'no_epic_no_assignee' : 'epic_unknown',
      });
    }
  }
  for (const c of doneCards) {
    const key = matchBoardKeyForCard(c, boards);
    if (key && byBoardDone.has(key)) {
      byBoardDone.get(key).push(c);
    } else {
      unmappedCards.push({
        id: c.id,
        shortId: c.shortId,
        done: true,
        epic: c.epic || null,
        assignee: c.assignee || null,
        reason: (!c.epic && !c.assignee) ? 'no_epic_no_assignee' : 'epic_unknown',
      });
    }
  }
  for (const ev of pendingEvents) {
    const rawBoard = ev.board ? String(ev.board).toLowerCase() : '';
    const key = byBoardEvents.has(rawBoard)
      ? rawBoard
      : (OWNER_TO_BOARD.get(String(ev.assignee || '').toLowerCase()) || null);
    if (key && byBoardEvents.has(key)) byBoardEvents.get(key).push(ev);
  }

  const boardSummaries = boards.map((b) => ({
    key: b.key,
    number: b.number,
    owner: b.owner,
    class: b.class,
    lane_class: b.lane_class,
    approval_mode: b.approval_mode,
    stage_chain: b.stage_chain,
    epic: b.epic,
    active_cards: (byBoardActive.get(b.key) || []).length,
    done_cards: (byBoardDone.get(b.key) || []).length,
    pending_events: (byBoardEvents.get(b.key) || []).length,
  }));

  const archClosed = closedSinceLast(doneCards, 'structure', boards, allQueueEvents);
  const hygClosed = closedSinceLast(doneCards, 'template', boards, allQueueEvents);

  const kitPendingCards = activeCards
    .filter((c) => {
      const a = String(c.assignee || '').toLowerCase();
      const s = String(c.status || '').toLowerCase();
      return (a === 'kit' && (s === 'todo' || s === 'backlog' || s === 'waiting-kit'))
        || c.labels.includes('role-missing');
    })
    .map((c) => c.shortId);

  const counters = {
    archivist: {
      closed_since_last: archClosed,
      interval: config.archivist_interval,
      due: archClosed >= config.archivist_interval,
    },
    hygiene: {
      closed_since_last: hygClosed,
      interval: config.hygiene_interval,
      due: hygClosed >= config.hygiene_interval,
    },
    kit_wave_batch: {
      pending_cards: kitPendingCards,
      batch_wave: Boolean(config.kit_batch_wave),
      ready: kitPendingCards.length > 0,
    },
  };

  const actions = [];

  // 1. Plumb auto-check
  const plumbCards = activeCards
    .filter((c) => String(c.status || '').toLowerCase() === 'waiting-plumb'
      || String(c.assignee || '').toLowerCase() === 'plumb')
    .map((c) => c.shortId);
  const plumbEvents = byBoardEvents.get('competencies') || [];
  if (plumbCards.length > 0 || plumbEvents.length > 0) {
    actions.push({
      action: 'plumb.auto',
      board: 'competencies',
      owner: 'Plumb',
      cards: plumbCards,
      events: plumbEvents.length,
      reason: 'new cards or events awaiting role-fit measurement',
    });
  }

  // 2. Broker routine
  const brokerCards = (byBoardActive.get('analytics') || []).map((c) => c.shortId);
  const brokerEvents = byBoardEvents.get('analytics') || [];
  if (brokerCards.length > 0 || brokerEvents.length > 0) {
    actions.push({
      action: 'broker.routine',
      board: 'analytics',
      owner: 'Broker',
      cards: brokerCards,
      events: brokerEvents.length,
      reason: 'analytics cards or model/harness events pending',
    });
  }

  // 3. Describer scan
  const descCards = (byBoardActive.get('resources') || []).map((c) => c.shortId);
  const descEvents = byBoardEvents.get('resources') || [];
  if (descCards.length > 0 || descEvents.length > 0) {
    actions.push({
      action: 'describer.scan',
      board: 'resources',
      owner: 'Describer',
      cards: descCards,
      events: descEvents.length,
      reason: 'resource cards or asset events pending description',
    });
  }

  // 4. Executor hygiene
  const execCards = (byBoardActive.get('template') || []).map((c) => c.shortId);
  if (counters.hygiene.due || execCards.length > 0) {
    actions.push({
      action: 'executor.hygiene',
      board: 'template',
      owner: 'Executor',
      cards: execCards,
      due: counters.hygiene.due,
      reason: counters.hygiene.due
        ? `closed_since_last (${hygClosed}) >= interval (${config.hygiene_interval})`
        : 'active template/hygiene cards present',
    });
  }

  // 5. Kit wave batch (single grouped call)
  if (counters.kit_wave_batch.ready) {
    actions.push({
      action: 'kit.batch_wave',
      board: 'protocol',
      owner: 'Kit',
      cards: kitPendingCards,
      batch_wave: counters.kit_wave_batch.batch_wave,
      reason: `grouped ${kitPendingCards.length} pending card(s) into one Kit wave call`,
    });
  }

  // 6. Archivist cycle
  const archCards = (byBoardActive.get('structure') || []).map((c) => c.shortId);
  if (counters.archivist.due || archCards.length > 0) {
    actions.push({
      action: 'archivist.cycle',
      board: 'structure',
      owner: 'Archivist',
      cards: archCards,
      due: counters.archivist.due,
      reason: counters.archivist.due
        ? `closed_since_last (${archClosed}) >= interval (${config.archivist_interval})`
        : 'active documentation cards present',
    });
  }

  // 7. Run ready (capped by parallel limit and attempt budget)
  const inProgressRun = activeCards.filter(
    (c) => String(c.status || '').toLowerCase() === 'in-progress'
      && String(c.assignee || '').toLowerCase() === 'run'
  );
  const availableSlots = Math.max(0, config.parallel - inProgressRun.length);
  const todoRunAll = activeCards.filter(
    (c) => String(c.status || '').toLowerCase() === 'todo'
      && String(c.assignee || '').toLowerCase() === 'run'
  );
  const eligibleRun = [];
  const blockedBudget = [];
  for (const c of todoRunAll) {
    if (c.attempts >= config.attempts) {
      blockedBudget.push(c.shortId);
    } else {
      eligibleRun.push(c.shortId);
    }
  }
  const scheduledRun = eligibleRun.slice(0, availableSlots);
  if (scheduledRun.length > 0 || blockedBudget.length > 0) {
    actions.push({
      action: 'run.ready',
      board: 'channels',
      owner: 'Run',
      cards: scheduledRun,
      in_progress: inProgressRun.length,
      parallel_cap: config.parallel,
      available_slots: availableSlots,
      queued_overflow: Math.max(0, eligibleRun.length - scheduledRun.length),
      blocked_by_attempt_budget: blockedBudget,
      reason: `schedule ${scheduledRun.length}/${eligibleRun.length} eligible card(s) (cap ${config.parallel})`,
    });
  }

  const warnings = [];
  if (config.kit_batch_wave && kitPendingCards.length > 1) {
    warnings.push({
      code: 'kit_batch_wave',
      message: 'Multiple cards await Kit -- batch them into one Kit wave call instead of single-card runs',
      cards: kitPendingCards,
    });
  }

  const enrichAction = (act) => {
    const b = boardByKey.get(act.board);
    if (!b) return act;
    return {
      ...act,
      lane_class: b.lane_class,
      approval_mode: b.approval_mode,
      stage_chain: b.stage_chain,
    };
  };

  return {
    ts: new Date().toISOString(),
    root: resolvedRoot,
    boards_source: boardsSource,
    contract_version: contractVersion,
    stage_model: stageModel,
    boards: boardSummaries,
    counters,
    limits: {
      parallel: config.parallel,
      attempts: config.attempts,
      kit_batch_wave: config.kit_batch_wave,
    },
    summary: {
      active_total: activeCards.length,
      done_total: doneCards.length,
      unmapped_active: unmappedCards.filter((c) => !c.done).length,
      unmapped_done: unmappedCards.filter((c) => c.done).length,
      pending_events: pendingEvents.length,
      actions_count: actions.length,
    },
    unmapped_cards: unmappedCards,
    actions: actions.map(enrichAction),
    warnings,
  };
}

function getSafeActionSpecs(root) {
  return {
    'executor.hygiene': {
      script: 'hygiene-check.cjs',
      args: ['--root', root, '--json', '--soft'],
    },
    'broker.routine': {
      script: 'broker-sync.cjs',
      args: [],
    },
    'describer.scan': {
      script: 'resources.cjs',
      args: ['auto', '--n', '10'],
    },
  };
}

function runSafeActions(root, plan, opts = {}) {
  const resolvedRoot = path.resolve(root);
  const dry = Boolean(opts.dry);
  const specs = getSafeActionSpecs(resolvedRoot);
  const executed = [];
  const skipped = [];

  for (const act of (plan && Array.isArray(plan.actions) ? plan.actions : [])) {
    const spec = specs[act.action];
    if (!spec) continue;
    const scriptPath = path.join(resolvedRoot, '.forma', 'scripts', spec.script);
    if (!fs.existsSync(scriptPath)) {
      skipped.push({
        action: act.action,
        script: spec.script,
        reason: 'script_not_found',
      });
      continue;
    }
    if (dry) {
      executed.push({
        action: act.action,
        script: spec.script,
        dry: true,
        exit_code: null,
        ok: true,
      });
      continue;
    }
    const res = spawnSync(process.execPath, [scriptPath, ...spec.args], {
      cwd: resolvedRoot,
      encoding: 'utf8',
      windowsHide: true,
      timeout: 60000,
    });
    const code = typeof res.status === 'number' ? res.status : 1;
    executed.push({
      action: act.action,
      script: spec.script,
      exit_code: code,
      ok: code === 0,
    });
  }

  return { executed, skipped };
}

function formatPlanText(plan, isDry) {
  const lines = [];
  lines.push(`board-dispatcher${isDry ? ' (dry-run)' : ''}: ${plan.boards.length} boards (${plan.boards_source})`);
  lines.push(`cards: active=${plan.summary.active_total}, done=${plan.summary.done_total}, queue_unacked=${plan.summary.pending_events}`);
  lines.push(`counters: archivist=${plan.counters.archivist.closed_since_last}/${plan.counters.archivist.interval} (due=${plan.counters.archivist.due}), hygiene=${plan.counters.hygiene.closed_since_last}/${plan.counters.hygiene.interval} (due=${plan.counters.hygiene.due}), kit_batch=${plan.counters.kit_wave_batch.pending_cards.length}`);
  if (Array.isArray(plan.warnings) && plan.warnings.length > 0) {
    lines.push(`warnings (${plan.warnings.length}):`);
    for (const w of plan.warnings) {
      lines.push(`  - [${w.code}] ${w.message} (${(w.cards || []).join(', ')})`);
    }
  }
  if (plan.actions.length === 0) {
    lines.push('actions: none');
  } else {
    lines.push(`actions (${plan.actions.length}):`);
    for (const a of plan.actions) {
      const count = Array.isArray(a.cards) ? a.cards.length : 0;
      const prefix = isDry ? 'would run ' : '';
      lines.push(`  - ${prefix}${a.action} [${a.board}/${a.owner}] cards=${count} -- ${a.reason}`);
    }
  }
  return lines.join('\n');
}

function runSelftest() {
  const assert = require('assert');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-bd-'));
  try {
    const featDir = path.join(tmp, '.devtool', 'features');
    const doneDir = path.join(featDir, 'done');
    fs.mkdirSync(doneDir, { recursive: true });
    fs.mkdirSync(path.join(tmp, 'project', 'config'), { recursive: true });
    fs.writeFileSync(
      path.join(tmp, 'project', 'config', 'PROJECT.md'),
      [
        '| Threshold | Value |',
        '|---|---|',
        '| Attempts <!-- k:attempts --> | 3 |',
        '| Volume <!-- k:volume --> | 25 |',
        '| Archivist <!-- k:archivist_interval --> | 25 |',
        '| Hygiene <!-- k:hygiene_interval --> | 25 |',
        '| Parallel <!-- k:routes.parallel --> | 2 |',
        '| Kit batch <!-- k:kit_batch_wave --> | true |',
        '',
      ].join('\n'),
      'utf8'
    );

    const writeCard = (dir, num, fm, body) => {
      const cid = `card-${String(num).padStart(3, '0')}`;
      const fmLines = Object.entries(fm).map(([k, v]) => {
        if (Array.isArray(v)) return `${k}: [${v.map((x) => `"${x}"`).join(', ')}]`;
        if (v === null) return `${k}: null`;
        return `${k}: "${v}"`;
      });
      const content = `---\nid: "${cid}"\n${fmLines.join('\n')}\n---\n# ${cid}\n\n${body || ''}\n`;
      fs.writeFileSync(path.join(dir, `${cid}.md`), content, 'utf8');
    };

    const baseMs = Date.now() - 100000;
    for (let i = 1; i <= 25; i += 1) {
      writeCard(doneDir, i, {
        status: 'done',
        assignee: 'Core',
        epic: '7. Channels',
        completedAt: new Date(baseMs + i * 1000).toISOString(),
        labels: ['goal-channels'],
      });
    }
    // 2 Kit pending cards -> grouped in kit_wave_batch
    writeCard(featDir, 101, { status: 'todo', assignee: 'Kit', epic: '3. Protocol', labels: ['goal-protocol'] });
    writeCard(featDir, 102, { status: 'todo', assignee: 'Kit', epic: '3. Protocol', labels: ['goal-protocol'] });
    // 3 Run todo cards -> capped at parallel=2
    writeCard(featDir, 201, { status: 'todo', assignee: 'Run', epic: '7. Channels', labels: ['goal-channels'] });
    writeCard(featDir, 202, { status: 'todo', assignee: 'Run', epic: '7. Channels', labels: ['goal-channels'] });
    writeCard(featDir, 203, { status: 'todo', assignee: 'Run', epic: '7. Channels', labels: ['goal-channels'] });

    const plan = buildDispatchPlan(tmp);
    assert.strictEqual(plan.boards.length, 10, 'must report 10 boards');
    assert.strictEqual(plan.counters.archivist.closed_since_last, 25);
    assert.strictEqual(plan.counters.archivist.due, true, 'archivist must be due at 25');
    assert.strictEqual(plan.counters.hygiene.due, true, 'hygiene must be due at 25');
    assert.strictEqual(plan.counters.kit_wave_batch.pending_cards.length, 2, 'kit batch must group 2 cards');
    assert.strictEqual(plan.counters.kit_wave_batch.ready, true);

    const runAction = plan.actions.find((a) => a.action === 'run.ready');
    assert.ok(runAction, 'run.ready action must exist');
    assert.strictEqual(runAction.cards.length, 2, 'parallel cap must limit scheduled run cards to 2');
    assert.strictEqual(runAction.queued_overflow, 1, '1 card must remain in overflow');

    console.log('board-dispatcher selftest: ok');
    return 0;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function parseCli(argv) {
  const out = { root: null, status: false, json: false, plan: false, dry: false, runSafe: false, selftest: false, markDone: null, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--root' && argv[i + 1]) out.root = argv[++i];
    else if (a === '--mark-done' && argv[i + 1]) out.markDone = argv[++i];
    else if (a === '--status') out.status = true;
    else if (a === '--json') out.json = true;
    else if (a === '--plan') out.plan = true;
    else if (a === '--dry') out.dry = true;
    else if (a === '--run-safe') out.runSafe = true;
    else if (a === '--selftest') out.selftest = true;
    else if (a === '--help' || a === '-h') out.help = true;
  }
  return out;
}

function printHelp() {
  console.log([
    'board-dispatcher.cjs - deterministic 10-board dispatch planner (plan-only by default)',
    '',
    'Outputs a dispatch plan and records explicit checkpoints.',
    'With --run-safe, executes only deterministic 0-token scripts present under .forma/scripts/.',
    'Never spawns or invokes LLM agents.',
    '',
    'Usage:',
    '  node .forma/scripts/board-dispatcher.cjs --status --json [--root <dir>]',
    '  node .forma/scripts/board-dispatcher.cjs --plan [--root <dir>]',
    '  node .forma/scripts/board-dispatcher.cjs --dry [--root <dir>]',
    '  node .forma/scripts/board-dispatcher.cjs --run-safe [--dry] [--json] [--root <dir>]',
    '  node .forma/scripts/board-dispatcher.cjs --mark-done <archivist|hygiene> [--json] [--root <dir>]',
    '  node .forma/scripts/board-dispatcher.cjs --selftest',
  ].join('\n'));
}

if (require.main === module) {
  const args = parseCli(process.argv.slice(2));
  if (args.help) {
    printHelp();
    process.exit(0);
  }
  if (args.selftest) {
    process.exit(runSelftest());
  }
  const root = args.root ? path.resolve(args.root) : path.resolve(__dirname, '..', '..');
  if (args.markDone) {
    const res = markDone(root, args.markDone);
    if (args.json) {
      console.log(JSON.stringify(res, null, 2));
    } else if (res.ok) {
      console.log(`board-dispatcher checkpoint recorded: ${res.event} [${res.board}/${res.assignee}] id=${res.id}`);
    } else {
      console.error(`board-dispatcher: ${res.error}`);
    }
    process.exit(res.ok ? 0 : 1);
  }
  const plan = buildDispatchPlan(root);
  if (args.runSafe) {
    const safeRes = runSafeActions(root, plan, { dry: args.dry });
    const out = { ...plan, executed: safeRes.executed, skipped: safeRes.skipped };
    if (args.status || args.json) {
      console.log(JSON.stringify(out, null, 2));
    } else {
      const lines = [formatPlanText(plan, args.dry)];
      lines.push(`safe-run executed (${safeRes.executed.length}):`);
      for (const e of safeRes.executed) {
        lines.push(`  - ${e.dry ? 'would run ' : ''}${e.action} (${e.script}) exit=${e.exit_code} ok=${e.ok}`);
      }
      if (safeRes.skipped.length > 0) {
        lines.push(`safe-run skipped (${safeRes.skipped.length}):`);
        for (const s of safeRes.skipped) {
          lines.push(`  - ${s.action} (${s.script}): ${s.reason}`);
        }
      }
      console.log(lines.join('\n'));
    }
    process.exit(0);
  }
  if (args.status || args.json) {
    console.log(JSON.stringify(plan, null, 2));
    process.exit(0);
  }
  if (args.dry) {
    console.log(formatPlanText(plan, true));
    process.exit(0);
  }
  if (args.plan) {
    console.log(formatPlanText(plan, false));
    process.exit(0);
  }
  console.log(formatPlanText(plan, false));
  process.exit(0);
}

module.exports = {
  DEFAULT_BOARDS,
  loadBoards,
  readProjectConfig,
  closedSinceLast,
  markDone,
  buildDispatchPlan,
  runSafeActions,
  formatPlanText,
};
