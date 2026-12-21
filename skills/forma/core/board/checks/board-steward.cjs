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
  { number: 1, code: 'analytics', owner: 'Broker' },
  { number: 2, code: 'structure', owner: 'Archivist' },
  { number: 3, code: 'protocol', owner: 'Kit' },
  { number: 4, code: 'resources', owner: 'Describer' },
  { number: 5, code: 'balance', owner: 'Core' },
  { number: 6, code: 'discussion', owner: 'Spec' },
  { number: 7, code: 'channels', owner: 'Run' },
  { number: 8, code: 'competencies', owner: 'Plumb' },
  { number: 9, code: 'results', owner: 'Intent' },
  { number: 10, code: 'template', owner: 'Executor' },
];

const PIPELINE_NODES = new Set(['Intent', 'Spec', 'Kit', 'Run', 'Core']);
const PIPELINE_NODES_LOWER = new Set([...PIPELINE_NODES].map((n) => n.toLowerCase()));

function normalizeBoard(entry, idx) {
  const fallback = DEFAULT_BOARDS[idx] || DEFAULT_BOARDS[0];
  const number = Number.isFinite(Number(entry.number || entry.epic_number))
    ? Number(entry.number || entry.epic_number)
    : fallback.number;
  const code = String(entry.code || entry.key || entry.id || fallback.code).toLowerCase();
  const owner = String(entry.owner || fallback.owner);
  return { number, code, owner };
}

function loadBoards(root) {
  const candidates = [
    path.join(root, '.forma', 'board', 'boards.json'),
    path.join(__dirname, '..', 'boards.json'),
  ];
  for (const file of candidates) {
    try {
      if (!fs.existsSync(file)) continue;
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      const list = Array.isArray(raw) ? raw : (Array.isArray(raw && raw.boards) ? raw.boards : null);
      if (list && list.length > 0) {
        return { source: file, boards: list.map((item, i) => normalizeBoard(item, i)) };
      }
    } catch { /* fallback to next candidate */ }
  }
  return { source: 'builtin-default', boards: DEFAULT_BOARDS.map((b) => ({ ...b })) };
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
  matchBoard,
  DEFAULT_BOARDS,
  PIPELINE_NODES,
};
