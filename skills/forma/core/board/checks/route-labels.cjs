'use strict';

// Board labels check (contract v2.0). Legacy route-* (route-0..8, route-intent-run) and over-* (over-1..4)
// labels are forbidden; cards route by numbered epic lane (1..10 from boards.json). wave-/seg- labels must
// carry natural numbers, and after-card-NNN must reference an existing card from an earlier wave.

const fs = require('fs');
const path = require('path');
const { cardFiles, boardDir, labelsOf, createdDay } = require('../../dashboard/lib/card.cjs');

const i18n = require('../../i18n/index.cjs');
const msg = (key, params) => i18n.message(key, params, 'ru');

const { loadBoards, matchBoard, DEFAULT_BOARDS } = require('./board-steward.cjs');

/** Board cards by number: `Map NNN -> { name, labels, text, created }`. */
function readCards(root) {
  const cards = new Map();
  for (const file of cardFiles(root, /^card-\d+.*\.md$/)) {
    const name = path.basename(file);
    const text = fs.readFileSync(file, 'utf8');
    const labels = labelsOf(text);
    cards.set(name.match(/^card-(\d+).*\.md$/)[1], { name, labels, text, created: createdDay(text) });
  }
  return cards;
}

const waveOf = (c) => {
  const w = c.labels.find((l) => /^wave-\d+$/.test(l));
  return w ? +w.slice(5) : null;
};

/** Label forms (v2.0): route-* and over-* are forbidden; wave-/seg- require natural numbers. */
function formProblems({ name, labels }) {
  const problems = [];
  for (const l of labels.filter((l) => /^route-/i.test(l))) {
    problems.push(`${name}: legacy route label "${l}" is forbidden in v2.0 (use epic lane instead)`);
  }
  for (const l of labels.filter((l) => /^over-/i.test(l))) {
    problems.push(`${name}: legacy overlay label "${l}" is forbidden in v2.0`);
  }
  for (const l of labels.filter((l) => /^(wave|seg)-/.test(l))) {
    if (!/^(wave|seg)-[1-9]\d*$/.test(l)) problems.push(msg('board.route-labels.bad_number', { name, l }));
  }
  return problems;
}

/** Contract v2.0 epic lane validation: card must belong to a numbered epic 1..10 from boards.json. */
function routeProblems(c, boards) {
  const epic = (c.text.match(/^epic:\s*"(.+?)"/m) || [])[1] || '';
  const list = Array.isArray(boards) && boards.length ? boards : DEFAULT_BOARDS;
  const board = matchBoard(epic, list);
  if (board && i18n.epicNumberOf(epic) !== null) {
    return [];
  }
  return [`${c.name}: missing or unknown v2.0 epic lane "${epic}" (expected numbered epic 1..10 from boards.json)`];
}

/** after-card-NNN: the label's form, the card's existence and an earlier wave. */
function afterProblems(c, cards) {
  const problems = [];
  const w = waveOf(c);
  for (const l of c.labels.filter((l) => /^after-/.test(l))) {
    const am = l.match(/^after-card-(\d{3,})$/);
    if (!am) { problems.push(msg('board.route-labels.expect_after', { name: c.name, l })); continue; }
    const dep = cards.get(am[1]);
    if (!dep) { problems.push(msg('board.route-labels.no_card', { name: c.name, l, num: am[1] })); continue; }
    const dw = waveOf(dep);
    if (w !== null && dw !== null && !(w > dw)) problems.push(msg('board.route-labels.wave_order', { name: c.name, l, dw, w }));
  }
  return problems;
}

function run({ root, since }) {
  if (!fs.existsSync(boardDir(root))) return [];
  const { boards } = loadBoards(root);
  const cards = readCards(root);
  const problems = [];
  for (const c of cards.values()) {
    if (c.created < since) continue;
    problems.push(...formProblems(c), ...routeProblems(c, boards), ...afterProblems(c, cards));
  }
  return problems;
}

module.exports = { id: 'route-labels', since: 'route-labels', run, routeProblems, formProblems, afterProblems, readCards };
