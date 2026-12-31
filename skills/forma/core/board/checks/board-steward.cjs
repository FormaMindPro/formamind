'use strict';

// board-steward - non-breaking advisory check verifying open cards against boards.json stewards.
//
// Advisory only: findings are pushed to `ctx.info` and `run()` always returns []
// so legacy cards never break CI or existing boards.
//
// Rules:
//   1. For open (non-done) cards whose `epic` matches one of the 10 epics in boards.json:
//      if `assignee` is non-null and differs from BOTH the board's steward (`owner`)
//      AND standard execution pipeline nodes (`Intent`, `Spec`, `Kit`, `Run`, `Core`),
//      emit an advisory `ctx.info` line naming the expected steward.
//   2. When multiple open cards await `Kit`, emit an advisory `kit_wave_batch` line.

const fs = require('fs');
const path = require('path');
const { boardDir, cardFiles, field, labelsOf } = require('../../dashboard/lib/card.cjs');

const DEFAULT_BOARDS = [
  {
    number: 1, code: 'analytics', owner: 'Broker', lane_class: 'workshop',
    approval_mode: 'human_required', exit_gate: 'model_registry_valid',
    stage_chain: ['spec:broker', 'kit:broker', 'run:broker', 'intent:intent', 'human:human', 'core:core'],
    conditional_stages: [], side_helpers: ['executor'], return_target: 1,
  },
  {
    number: 2, code: 'structure', owner: 'Archivist', lane_class: 'workshop',
    approval_mode: 'core_auto_human_on_alert', exit_gate: 'archivist_auto_gate',
    stage_chain: ['spec:archivist', 'kit:archivist', 'run:archivist', 'core:core'],
    conditional_stages: [], side_helpers: ['executor'], return_target: 5,
  },
  {
    number: 3, code: 'protocol', owner: 'Kit', lane_class: 'gateway',
    approval_mode: 'gateway_no_human', exit_gate: 'role_quality_gate',
    stage_chain: ['spec:plumb', 'kit:kit', 'run:kit'],
    conditional_stages: [], side_helpers: [], return_target: 8,
  },
  {
    number: 4, code: 'resources', owner: 'Describer', lane_class: 'workshop',
    approval_mode: 'core_auto_human_on_alert', exit_gate: 'describer_auto_gate',
    stage_chain: ['spec:cards', 'kit:describer', 'run:describer', 'core:core'],
    conditional_stages: [], side_helpers: ['executor'], return_target: 5,
  },
  {
    number: 5, code: 'balance', owner: 'Core', lane_class: 'workshop',
    approval_mode: 'human_on_verdict', exit_gate: 'core_cycle_verdict',
    stage_chain: ['spec:core', 'kit:core', 'run:core', 'human:human', 'core:core'],
    conditional_stages: [], side_helpers: ['archivist', 'describer', 'executor'], return_target: null,
  },
  {
    number: 6, code: 'discussion', owner: 'Spec', lane_class: 'workshop',
    approval_mode: 'core_only', exit_gate: 'spec_slice_ready',
    stage_chain: ['intent:intent', 'spec:spec', 'kit:spec', 'run:spec', 'core:core'],
    conditional_stages: [], side_helpers: ['broker', 'plumb', 'archivist', 'describer', 'executor'], return_target: 9,
  },
  {
    number: 7, code: 'channels', owner: 'Run', lane_class: 'production',
    approval_mode: 'human_on_accept', exit_gate: 'check_ready_green',
    stage_chain: ['spec:spec/intent', 'kit:plumb/kit?', 'run:run', 'intent:intent', 'human:human', 'core:core'],
    conditional_stages: ['kit'], side_helpers: ['broker', 'plumb', 'archivist', 'describer', 'executor'],
    return_target: { role_defect: 8, slicing_or_budget: 6 },
  },
  {
    number: 8, code: 'competencies', owner: 'Plumb', lane_class: 'gateway',
    approval_mode: 'gateway_no_human', exit_gate: 'plumb_reading_recorded',
    stage_chain: ['spec:spec/kit', 'kit:plumb', 'run:plumb'],
    conditional_stages: [], side_helpers: [],
    return_target: { matched: 7, missing: 3, unclear: 6 },
  },
  {
    number: 9, code: 'results', owner: 'Intent', lane_class: 'production',
    approval_mode: 'human_required', exit_gate: 'human_confirmed',
    stage_chain: ['intent:intent', 'spec:intent', 'kit:intent', 'run:intent', 'intent:intent', 'human:human', 'core:core'],
    conditional_stages: [], side_helpers: ['archivist', 'describer', 'executor'], return_target: 6,
  },
  {
    number: 10, code: 'template', owner: 'Executor', lane_class: 'workshop',
    approval_mode: 'core_only', exit_gate: 'hygiene_check_green',
    stage_chain: ['spec:core', 'kit:executor', 'run:executor', 'core:core'],
    conditional_stages: [], side_helpers: [], return_target: 5,
  },
];

const PIPELINE_NODES = new Set(['Intent', 'Spec', 'Kit', 'Run', 'Core']);
const PIPELINE_NODES_LOWER = new Set([...PIPELINE_NODES].map((n) => n.toLowerCase()));

function parseStageSlot(slot) {
  const raw = String(slot || '').trim();
  const optional = raw.endsWith('?');
  const clean = optional ? raw.slice(0, -1) : raw;
  const idx = clean.indexOf(':');
  if (idx < 0) return { stage: clean.toLowerCase(), executors: [], optional };
  const stage = clean.slice(0, idx).trim().toLowerCase();
  const executors = clean.slice(idx + 1).split('/').map((s) => s.trim().toLowerCase()).filter(Boolean);
  return { stage, executors, optional };
}

const SUPPORTED_APPROVAL_MODES = new Set([
  'human_required',
  'human_on_accept',
  'human_on_verdict',
  'gateway_no_human',
  'core_only',
  'core_auto_human_on_alert',
  'auto_verified_human_on_alert',
]);

function isSupportedApprovalMode(mode) {
  return SUPPORTED_APPROVAL_MODES.has(String(mode || '').trim());
}

function isGatewayBoard(board) {
  return Boolean(board && (board.lane_class === 'gateway' || board.approval_mode === 'gateway_no_human'));
}

function isCoreContourBoard(board) {
  return Boolean(board && (board.approval_mode === 'core_auto_human_on_alert' || board.approval_mode === 'core_only'));
}

function isAutoVerifiedBoard(board) {
  return Boolean(board && board.approval_mode === 'auto_verified_human_on_alert');
}

function isServiceContourBoard(board) {
  return isCoreContourBoard(board) || isAutoVerifiedBoard(board);
}

function allowedExecutorsForBoard(board) {
  const out = new Set();
  if (!board) return out;
  if (board.owner) out.add(String(board.owner).toLowerCase());
  for (const slot of (Array.isArray(board.stage_chain) ? board.stage_chain : [])) {
    for (const ex of parseStageSlot(slot).executors) out.add(ex);
  }
  for (const helper of (Array.isArray(board.side_helpers) ? board.side_helpers : [])) {
    out.add(String(helper).toLowerCase());
  }
  return out;
}

function normalizeBoard(entry, idx) {
  const fallback = DEFAULT_BOARDS[idx] || DEFAULT_BOARDS[0];
  const number = Number.isFinite(Number(entry.number || entry.epic_number))
    ? Number(entry.number || entry.epic_number)
    : fallback.number;
  const code = String(entry.code || entry.key || entry.id || fallback.code).toLowerCase();
  const owner = String(entry.owner || fallback.owner);
  return {
    number,
    code,
    owner,
    lane_class: entry.lane_class || fallback.lane_class || 'workshop',
    approval_mode: entry.approval_mode || fallback.approval_mode || 'human_required',
    exit_gate: entry.exit_gate || fallback.exit_gate || null,
    stage_chain: Array.isArray(entry.stage_chain) ? entry.stage_chain.slice() : (fallback.stage_chain || []).slice(),
    conditional_stages: Array.isArray(entry.conditional_stages) ? entry.conditional_stages.slice() : (fallback.conditional_stages || []).slice(),
    side_helpers: Array.isArray(entry.side_helpers) ? entry.side_helpers.slice() : (fallback.side_helpers || []).slice(),
    return_target: entry.return_target !== undefined ? entry.return_target : fallback.return_target,
    mono_function: entry.mono_function || fallback.mono_function || '',
  };
}

function loadBoardContract(root) {
  const candidates = [
    path.join(root || process.cwd(), '.forma', 'board', 'boards.json'),
    path.join(__dirname, '..', 'boards.json'),
  ];
  for (const file of candidates) {
    try {
      if (!fs.existsSync(file)) continue;
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      const list = Array.isArray(raw) ? raw : (Array.isArray(raw && raw.boards) ? raw.boards : null);
      if (list && list.length > 0) {
        const contract = {
          source: file,
          contractVersion: (raw && raw.contract_version) || '2.0',
          stageModel: (raw && raw.stage_model) || 'stage:executor',
          boards: list.map((item, i) => normalizeBoard(item, i)),
        };
        if (raw && raw.autopilot && typeof raw.autopilot === 'object') {
          contract.autopilot = raw.autopilot;
        }
        return contract;
      }
    } catch { /* fallback to next candidate */ }
  }
  return {
    source: 'builtin-default',
    contractVersion: '2.0',
    stageModel: 'stage:executor',
    boards: DEFAULT_BOARDS.map((b) => ({ ...b })),
  };
}

function loadBoards(root) {
  const c = loadBoardContract(root);
  return { source: c.source, boards: c.boards };
}

function matchBoard(epic, boards) {
  const epicText = String(epic || '').trim();
  if (!epicText) return null;
  const numMatch = epicText.match(/^(\d+)\./);
  if (numMatch) {
    const n = Number(numMatch[1]);
    const byNum = boards.find((b) => b.number === n);
    if (byNum) return byNum;
  }
  const low = epicText.toLowerCase();
  for (const b of boards) {
    if (b.code && low.includes(b.code)) return b;
  }
  return null;
}

function run({ root, info } = {}) {
  const base = root || process.cwd();
  if (!fs.existsSync(boardDir(base))) return [];
  if (!Array.isArray(info)) return [];

  const { boards } = loadBoards(base);
  const kitPending = [];

  for (const file of cardFiles(base, /^card-\d+.*\.md$/)) {
    let text;
    try { text = fs.readFileSync(file, 'utf8'); } catch { continue; }
    const name = path.basename(file);
    const status = String(field(text, 'status') || '').trim().toLowerCase();
    if (status === 'done') continue;

    const assigneeRaw = field(text, 'assignee');
    const assignee = assigneeRaw && String(assigneeRaw).trim() !== 'null'
      ? String(assigneeRaw).trim()
      : '';
    const epic = String(field(text, 'epic') || '').trim();
    const labels = labelsOf(text);

    const isKitPending = (assignee.toLowerCase() === 'kit'
      && (status === 'todo' || status === 'backlog' || status === 'waiting-kit'))
      || labels.includes('role-missing');
    if (isKitPending) {
      const m = name.match(/^(card-\d+)/);
      kitPending.push(m ? m[1] : name.replace(/\.md$/, ''));
    }

    if (!assignee) continue;
    const board = matchBoard(epic, boards);
    if (!board) continue;

    const aLow = assignee.toLowerCase();
    if (aLow !== board.owner.toLowerCase() && !PIPELINE_NODES_LOWER.has(aLow)) {
      info.push(
        `board-steward: warn: ${name} -- epic "${epic}" steward is "${board.owner}", but assignee is "${assignee}"`
      );
    }
    if (isGatewayBoard(board) && status === 'review') {
      info.push(
        `board-steward: warn: ${name} -- gateway epic "${epic}" (${board.owner}, ${board.approval_mode}) has no review/intent/human/core stage`
      );
    } else if (isCoreContourBoard(board) && aLow === 'intent' && status !== 'backlog') {
      info.push(
        `board-steward: warn: ${name} -- service contour epic "${epic}" (${board.owner}, ${board.approval_mode}) runs under Core, not Intent`
      );
    } else if (board.number === 5 && aLow === 'intent' && status !== 'backlog') {
      info.push(
        `board-steward: warn: ${name} -- epic 5 "${epic}" internal slots belong to Core (spec:core -> kit:core -> run:core), not Intent`
      );
    }
  }

  if (kitPending.length > 1) {
    info.push(
      `board-steward: info: kit_wave_batch -- ${kitPending.length} open cards await Kit (${kitPending.join(', ')}); batch into one Kit wave call`
    );
  }

  return [];
}

module.exports = {
  id: 'board-steward',
  since: null,
  run,
  loadBoards,
  loadBoardContract,
  matchBoard,
  parseStageSlot,
  allowedExecutorsForBoard,
  isGatewayBoard,
  isCoreContourBoard,
  isAutoVerifiedBoard,
  isServiceContourBoard,
  isSupportedApprovalMode,
  SUPPORTED_APPROVAL_MODES,
  DEFAULT_BOARDS,
  PIPELINE_NODES,
};
