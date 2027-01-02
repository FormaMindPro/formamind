'use strict';

/**
 * guard-route-transition.cjs - the route gate of the handover and the cleanliness of the `Run` prompt.
 *
 * Aligned with the 10-epic `stage:executor` model (boards.json contract_version 2.0, AGENTS.md section 2):
 * 1. No direct return to `Run` bypassing `Kit` (AGENTS.md section 2; the route table and prohibition 12).
 *    Role defects return via Epic 8 (`Plumb`) -> Epic 3 (`Kit`); slicing/budget defects via Epic 6 (`Spec`).
 *    A move to `run` is legal from kitting (`Kit`), from direct `spec:intent` / conditional `kit:plumb/kit?`
 *    entry when `Plumb` matched (`hasKit` filled), or from execution (`in-progress` continuation exception).
 *    A card without frontmatter state is a legacy card - the gate stays neutral.
 *
 * 2. 10-epic stage/lane invariants:
 *    - Epic 5 (`Core` / `balance`): internal slots belong to `core` (`spec:core -> kit:core -> run:core ->
 *      human:human -> core:core`), never `intent`.
 *    - Epic 3 (`Kit` / `protocol`) & Epic 8 (`Plumb` / `competencies`): short gateways (`gateway_no_human`),
 *      no `intent`/`human`/`core` stages; Epic 3 exits to Epic 8 after `role_quality_gate`.
 *    - Epics 2 (`Archivist`), 4 (`Describer`), 10 (`Executor`): short service contours under `Core`
 *      (`core_auto_human_on_alert` / `core_only`), no `intent` stage and no routine `human` on Epic 10.
 *    - Clean 10-epic v2.0 contract: resolved strictly by `epic` and `boards.json` (`stage:executor`).
 *
 * 3. Dispatching the `Run` node follows the same rule: only a card in execution (`in-progress`) may be
 *    dispatched, otherwise `Kit` hands the reassembled card over first.
 *
 * 4. The position marker (AGENTS.md section 4): the first line of every handoff, one of the four, with
 *    no default. A prompt whose first line is not a marker is refused.
 *
 * 5. The clean card of `Run` (prohibition 7): the `## History` zone is cut before the card reaches the
 *    doer, so the history of past failures never travels with the task.
 *
 * Pure functions over card/prompt text: no file system, no engine paths, no network.
 */

const fs = require('fs');
const path = require('path');

const POSITION_MARKERS = ['holding course', 'counting cost', 'assembling', 'preserving'];
// The nodes that may hold an executing card (`in-progress`): Run, and Kit/Intent on the short routes.
const EXECUTORS = ['Run', 'Kit', 'Intent'];

// Canonical 10-epic `stage:executor` registry mirror (boards.json contract_version 2.0).
const EPIC_LANES = {
  1: {
    number: 1, code: 'analytics', owner: 'Broker', laneClass: 'workshop',
    approvalMode: 'human_required',
    stageChain: ['spec:broker', 'kit:broker', 'run:broker', 'intent:intent', 'human:human', 'core:core'],
    conditionalStages: [],
    returnTarget: 1,
  },
  2: {
    number: 2, code: 'structure', owner: 'Archivist', laneClass: 'workshop',
    approvalMode: 'core_auto_human_on_alert',
    stageChain: ['spec:archivist', 'kit:archivist', 'run:archivist', 'core:core'],
    conditionalStages: [],
    returnTarget: 5,
  },
  3: {
    number: 3, code: 'protocol', owner: 'Kit', laneClass: 'gateway',
    approvalMode: 'gateway_no_human',
    stageChain: ['spec:plumb', 'kit:kit', 'run:kit'],
    conditionalStages: [],
    returnTarget: 8,
  },
  4: {
    number: 4, code: 'resources', owner: 'Describer', laneClass: 'workshop',
    approvalMode: 'core_auto_human_on_alert',
    stageChain: ['spec:cards', 'kit:describer', 'run:describer', 'core:core'],
    conditionalStages: [],
    returnTarget: 5,
  },
  5: {
    number: 5, code: 'balance', owner: 'Core', laneClass: 'workshop',
    approvalMode: 'human_on_verdict',
    stageChain: ['spec:core', 'kit:core', 'run:core', 'human:human', 'core:core'],
    conditionalStages: [],
    returnTarget: null,
  },
  6: {
    number: 6, code: 'discussion', owner: 'Spec', laneClass: 'workshop',
    approvalMode: 'core_only',
    stageChain: ['intent:intent', 'spec:spec', 'kit:spec', 'run:spec', 'core:core'],
    conditionalStages: [],
    returnTarget: 9,
  },
  7: {
    number: 7, code: 'channels', owner: 'Run', laneClass: 'production',
    approvalMode: 'human_on_accept',
    stageChain: ['spec:spec/intent', 'kit:plumb/kit?', 'run:run', 'intent:intent', 'human:human', 'core:core'],
    conditionalStages: ['kit'],
    returnTarget: { role_defect: 8, slicing_or_budget: 6 },
  },
  8: {
    number: 8, code: 'competencies', owner: 'Plumb', laneClass: 'gateway',
    approvalMode: 'gateway_no_human',
    stageChain: ['spec:spec/kit', 'kit:plumb', 'run:plumb'],
    conditionalStages: [],
    returnTarget: { matched: 7, missing: 3, unclear: 6 },
  },
  9: {
    number: 9, code: 'results', owner: 'Intent', laneClass: 'production',
    approvalMode: 'human_required',
    stageChain: ['intent:intent', 'spec:intent', 'kit:intent', 'run:intent', 'intent:intent', 'human:human', 'core:core'],
    conditionalStages: [],
    returnTarget: 6,
  },
  10: {
    number: 10, code: 'template', owner: 'Executor', laneClass: 'workshop',
    approvalMode: 'core_only',
    stageChain: ['spec:core', 'kit:executor', 'run:executor', 'core:core'],
    conditionalStages: [],
    returnTarget: 5,
  },
};

const CODE_TO_EPIC = Object.values(EPIC_LANES).reduce((acc, lane) => {
  acc[lane.code] = lane.number;
  acc[lane.owner.toLowerCase()] = lane.number;
  return acc;
}, {});

const CORE_SERVICE_EPICS = [2, 4, 10];
const GATEWAY_EPICS = [3, 8];

/** Resolve a 10-epic lane object from an epic string or number (1..10, code, or owner). */
function resolveEpicLane(epic) {
  if (typeof epic === 'number' && EPIC_LANES[epic]) return EPIC_LANES[epic];
  const ep = normalize(epic);
  if (ep) {
    const numM = /^(\d+)(?:\b|\.)/.exec(ep);
    if (numM && EPIC_LANES[Number(numM[1])]) return EPIC_LANES[Number(numM[1])];
    const low = ep.toLowerCase();
    if (CODE_TO_EPIC[low]) return EPIC_LANES[CODE_TO_EPIC[low]];
    for (const key of Object.keys(CODE_TO_EPIC)) {
      if (low.includes(key)) return EPIC_LANES[CODE_TO_EPIC[key]];
    }
  }
  return null;
}

/** One frontmatter scalar by key, without quotes; null when the field is absent. */
function frontmatterField(md, key) {
  const re = new RegExp('^' + key + ':\\s*"?([^"\\n]*)"?\\s*$', 'm');
  const m = re.exec(String(md || ''));
  return m ? m[1].trim() : null;
}

/** The card state the route gate reads: `status` and `assignee` of the frontmatter. */
function readCardState(md) {
  return { status: frontmatterField(md, 'status'), assignee: frontmatterField(md, 'assignee') };
}

/** A blank, `null` and the literal "null" are the same absence. */
function normalize(value) {
  const s = String(value == null ? '' : value).trim();
  return s && s !== 'null' ? s : null;
}

/** Read `card_stays_in_epic` policy from boards.json (defaults to true when contract_version === "2.0"). */
function readCardStaysInEpicPolicy(root) {
  const candidates = [];
  if (root) {
    candidates.push(path.join(root, '.forma', 'board', 'boards.json'));
    candidates.push(path.join(root, 'skills', 'forma', 'core', 'board', 'boards.json'));
  }
  candidates.push(path.resolve(__dirname, '../board/boards.json'));
  for (const file of candidates) {
    try {
      if (!fs.existsSync(file)) continue;
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (raw && typeof raw.card_stays_in_epic === 'boolean') return raw.card_stays_in_epic;
      if (raw && String(raw.contract_version || '') === '2.0') return true;
      return false;
    } catch { /* try next candidate */ }
  }
  return true;
}

/** Normalize an epic value to a comparable identity ({ number, code, key, raw }) or null when absent. */
function normalizeEpicId(epic) {
  const raw = normalize(epic);
  if (!raw) return null;
  const lane = resolveEpicLane(epic);
  if (lane) {
    return { number: lane.number, code: lane.code, key: String(lane.number), raw };
  }
  const numM = /^(\d+)(?:\b|\.)/.exec(raw);
  if (numM) {
    return { number: Number(numM[1]), code: null, key: String(Number(numM[1])), raw };
  }
  return { number: null, code: raw.toLowerCase(), key: raw.toLowerCase(), raw };
}

/**
 * Enforce `card_stays_in_epic` (boards.json contract_version 2.0):
 * an existing card cannot change its epic to a different epic.
 * New cards (no previous epic) and same-epic transitions are allowed.
 */
function checkCardStaysInEpic({ previousEpic, nextEpic, previousCard, nextCard, root, cardStaysInEpic } = {}) {
  const enforced = typeof cardStaysInEpic === 'boolean'
    ? cardStaysInEpic
    : readCardStaysInEpicPolicy(root);
  if (!enforced) return { allowed: true, enforced: false };

  const prevRaw = previousEpic !== undefined
    ? previousEpic
    : (previousCard != null ? frontmatterField(previousCard, 'epic') : null);
  const hasNextInput = nextEpic !== undefined || nextCard != null;
  const nextRaw = nextEpic !== undefined
    ? nextEpic
    : (nextCard != null ? frontmatterField(nextCard, 'epic') : null);

  const prev = normalizeEpicId(prevRaw);
  // New card creation or legacy card without a prior epic is allowed.
  if (!prev) return { allowed: true, enforced: true };
  if (!hasNextInput) return { allowed: true, enforced: true };

  const next = normalizeEpicId(nextRaw);
  if (!next) {
    return {
      allowed: false,
      enforced: true,
      code: 'epic_change_forbidden',
      rule: 'card_stays_in_epic',
      fromEpic: prev.raw,
      toEpic: null,
      reason: 'card_stays_in_epic (epic_change_forbidden): existing card epic "' + prev.raw
        + '" cannot be cleared; a card stays in its original epic (boards.json contract_version 2.0)',
    };
  }
  if (prev.key !== next.key) {
    return {
      allowed: false,
      enforced: true,
      code: 'epic_change_forbidden',
      rule: 'card_stays_in_epic',
      fromEpic: prev.raw,
      toEpic: next.raw,
      fromNumber: prev.number,
      toNumber: next.number,
      reason: 'card_stays_in_epic (epic_change_forbidden): cannot move existing card from epic "'
        + prev.raw + '" to "' + next.raw + '"; a card stays in its original epic (boards.json contract_version 2.0)',
    };
  }
  return {
    allowed: true,
    enforced: true,
    fromEpic: prev.raw,
    toEpic: next.raw,
  };
}

/**
 * Validate a card edit/write against `card_stays_in_epic`.
 * New card creation (`previousCard` empty/null) is allowed; changing `epic` on an existing card is blocked.
 */
function checkCardEdit({ previousCard, nextCard, root, cardStaysInEpic } = {}) {
  if (previousCard == null || String(previousCard).trim() === '') {
    return { allowed: true, isNewCard: true };
  }
  return checkCardStaysInEpic({ previousCard, nextCard, root, cardStaysInEpic });
}

/**
 * The route gate for a handover to execution (and 10-epic stage/lane invariants).
 *   checkTransition({ to: 'run', status: 'review', assignee: 'Intent', epic: '7. Channels' })
 *     -> { allowed: false, reason: '...' }
 *   to 'accept'|'close' from backlog/todo on Epic 7 (production)
 *     -> { allowed: false, reason: '...' }
 */
function checkTransition({
  to,
  status,
  assignee,
  hasKit,
  epic,
  previousEpic,
  nextEpic,
  previousCard,
  nextCard,
  root,
  cardStaysInEpic,
  plumbMatched,
  roleQualityGatePassed,
} = {}) {
  if (previousEpic !== undefined || nextEpic !== undefined || (previousCard != null && nextCard != null)) {
    const epicStay = checkCardStaysInEpic({
      previousEpic: previousEpic !== undefined
        ? previousEpic
        : (previousCard != null ? frontmatterField(previousCard, 'epic') : epic),
      nextEpic: nextEpic !== undefined
        ? nextEpic
        : (nextCard != null ? frontmatterField(nextCard, 'epic') : epic),
      root,
      cardStaysInEpic,
    });
    if (!epicStay.allowed) return epicStay;
  }

  const s = normalize(status);
  const a = normalize(assignee);
  const lane = resolveEpicLane(epic);

  // Epic 5 (Core / balance): internal slots belong to Core, never Intent.
  if (lane && lane.number === 5 && to === 'intent') {
    return {
      allowed: false,
      reason: 'Epic 5 (Core/balance) internal slots belong to Core, never Intent (stage_chain: '
        + lane.stageChain.join(' -> ') + '; AGENTS.md section 2)',
    };
  }

  // Short gateways (Epic 3 Kit, Epic 8 Plumb): no intent/human/accept stage.
  if (lane && GATEWAY_EPICS.includes(lane.number)) {
    if (to === 'intent' || to === 'human' || to === 'accept') {
      return {
        allowed: false,
        reason: 'Epic ' + lane.number + ' (' + lane.owner + '/' + lane.code
          + ') is a short gateway (approval_mode: gateway_no_human) without an ' + to
          + ' stage; Epic 3 (Kit) returns to Epic 8 (Plumb), Epic 8 routes to Epic 7/3/6 (AGENTS.md section 2)',
      };
    }
    if (lane.number === 3 && to === 'plumb' && roleQualityGatePassed === false) {
      return {
        allowed: false,
        reason: 'Epic 3 (Kit/protocol) requires role_quality_gate pass before returning to Epic 8 (Plumb) (AGENTS.md section 2)',
      };
    }
  }

  // Short service contours under Core (Epics 2 Archivist, 4 Describer, 10 Executor): no intent stage;
  // Epic 10 (core_only) also has no routine human stage.
  if (lane && CORE_SERVICE_EPICS.includes(lane.number)) {
    if (to === 'intent') {
      return {
        allowed: false,
        reason: 'Epic ' + lane.number + ' (' + lane.owner + '/' + lane.code
          + ') is a short service contour under Core without an Intent stage (stage_chain: '
          + lane.stageChain.join(' -> ') + ')',
      };
    }
    if (lane.number === 10 && to === 'human') {
      return {
        allowed: false,
        reason: 'Epic 10 (Executor/template) has approval_mode core_only without a routine human stage (AGENTS.md section 2)',
      };
    }
  }

  // Forbid jumping straight to accept/close from backlog/todo on production Epic 7.
  if ((to === 'accept' || to === 'close') && (s === 'backlog' || s === 'todo')) {
    if (lane && lane.number === 7) {
      return {
        allowed: false,
        reason: 'stage skip on Epic 7 (' + lane.code + '): cannot move directly to ' + to
          + ' from ' + s + '/' + (a || 'unknown')
          + '; complete execution and review first (AGENTS.md section 2)',
      };
    }
  }
  if (to !== 'run') return { allowed: true };
  // A legacy card without state: no route to judge, the gate stays neutral.
  if (!s && !a) return { allowed: true, legacy: true };
  // The kitting state: `Kit` holds the reassembled card and hands it to execution.
  if (a === 'Kit') return { allowed: true };
  // 10-epic Epic 7 conditional `kit:plumb/kit?`: Spec or Intent enters directly with filled Kit when Plumb matched.
  if (lane && lane.number === 7 && s === 'backlog'
    && (a === 'Spec' || a === 'Intent') && hasKit === true && plumbMatched !== false) {
    return { allowed: true, conditionalKitSkipped: true };
  }
  // Queued Epic 7 `direct-run` card (`todo/Run` placed by slice-batch.cjs while waiting on `after-*`):
  // wake cleanly to `in-progress/Run` once Kit is filled and Plumb matched.
  if (lane && lane.number === 7 && s === 'todo' && a === 'Run'
    && hasKit === true && plumbMatched !== false) {
    return { allowed: true, queuedDirectRun: true };
  }
  // 10-epic Epic 9 solo production: Intent owns spec/kit/run directly.
  if (lane && lane.number === 9 && (s === 'backlog' || s === 'todo') && a === 'Intent') {
    return { allowed: true, directRoute: true };
  }
  // Non-Epic-7 workshop/gateway lanes: the epic's own owner (or Core/Spec entry) may start execution directly.
  if (lane && lane.number !== 7 && (s === 'backlog' || s === 'todo')
    && (a === lane.owner || (lane.number === 10 && a === 'Core') || (lane.number === 8 && a === 'Spec'))) {
    return { allowed: true, directRoute: true };
  }
  // The execution state: the same live call continues (the written-correction exception).
  if (s === 'in-progress' && (EXECUTORS.includes(a) || (lane && a === lane.owner))) {
    return { allowed: true, continuation: a === 'Run' };
  }
  return {
    allowed: false,
    reason: 'direct return to Run bypassing Kit: card is ' + (s || 'unknown') + '/' + (a || 'unknown')
      + '; role defects return via Epic 8 (Plumb) -> Epic 3 (Kit), slicing/budget defects via Epic 6 (Spec)'
      + '; expected Kit (kitting) or in-progress holders ' + EXECUTORS.join('|')
      + ' - Kit reassembles the assignment first (AGENTS.md section 2)',
  };
}

/**
 * Validate an explicit return transition between two epics under the 10-epic contract.
 *   checkReturnRoute({ fromEpic: 7, toEpic: 7 }) -> denied (no direct return to Run)
 *   checkReturnRoute({ fromEpic: 7, toEpic: 8, reasonKind: 'role_defect' }) -> allowed
 *   checkReturnRoute({ fromEpic: 7, toEpic: 6, reasonKind: 'slicing_or_budget' }) -> allowed
 */
function checkReturnRoute({ fromEpic, toEpic, reasonKind } = {}) {
  const from = resolveEpicLane(fromEpic);
  const to = resolveEpicLane(toEpic);
  if (!from || !to) {
    return { allowed: false, reason: 'unknown epic in return route check' };
  }
  if (from.number === 7) {
    if (to.number === 7) {
      return {
        allowed: false,
        reason: 'no direct return to Epic 7 (Run): route role_defect via Epic 8 (Plumb) -> Epic 3 (Kit), or slicing_or_budget via Epic 6 (Spec)',
      };
    }
    if (reasonKind === 'role_defect' && to.number !== 8) {
      return {
        allowed: false,
        reason: 'Epic 7 role_defect must return to Epic 8 (Plumb), not Epic ' + to.number,
      };
    }
    if (reasonKind === 'slicing_or_budget' && to.number !== 6) {
      return {
        allowed: false,
        reason: 'Epic 7 slicing_or_budget must return to Epic 6 (Spec), not Epic ' + to.number,
      };
    }
    if (to.number === 8 || to.number === 6) return { allowed: true };
    return {
      allowed: false,
      reason: 'Epic 7 (Run) returns only to Epic 8 (Plumb) or Epic 6 (Spec), not Epic ' + to.number,
    };
  }
  if (from.number === 3) {
    if (to.number !== 8) {
      return {
        allowed: false,
        reason: 'Epic 3 (Kit) gateway must return to Epic 8 (Plumb), not Epic ' + to.number,
      };
    }
    return { allowed: true };
  }
  if (from.number === 8) {
    if (![7, 3, 6].includes(to.number)) {
      return {
        allowed: false,
        reason: 'Epic 8 (Plumb) gateway routes only to Epic 7 (matched), Epic 3 (missing), or Epic 6 (unclear), not Epic ' + to.number,
      };
    }
    return { allowed: true };
  }
  if (CORE_SERVICE_EPICS.includes(from.number)) {
    if (to.number !== 5) {
      return {
        allowed: false,
        reason: 'Epic ' + from.number + ' (' + from.owner + ') service contour returns to Epic 5 (Core), not Epic ' + to.number,
      };
    }
    return { allowed: true };
  }
  return { allowed: true };
}

/**
 * The gate of a `Run` dispatch: the card must be in execution. A legacy card without frontmatter
 * state is allowed (the gate cannot judge it); every other non-executing state is refused.
 */
function checkRunDispatch(md) {
  const { status, assignee } = readCardState(md);
  const s = normalize(status);
  const a = normalize(assignee);
  if (!s && !a) return { allowed: true, legacy: true };
  if (s === 'in-progress') return { allowed: true };
  return {
    allowed: false,
    reason: 'Run is dispatched only on a card in execution (in-progress), got '
      + (s || 'unknown') + '/' + (a || 'unknown')
      + ' - Kit hands the reassembled card over first (AGENTS.md section 2)',
  };
}

/**
 * The position marker (AGENTS.md section 4): the first line of the handoff, one of the four.
 */
function checkPositionMarker(prompt) {
  const first = String(prompt || '').split('\n')[0].trim();
  if (POSITION_MARKERS.includes(first)) return { ok: true, marker: first };
  return {
    ok: false,
    reason: 'the first line is not a position marker: expected one of ' + POSITION_MARKERS.join('|'),
  };
}

/**
 * The card without its `## History` zone (prohibition 7). Everything after the next `## ` heading
 * (the `Result` zone and beyond) stays; no History heading - the card is returned unchanged.
 */
function stripHistory(md) {
  const src = String(md || '');
  const lines = src.split('\n');
  const at = lines.findIndex((l) => /^##\s+History\s*$/.test(l.replace(/\r$/, '')));
  if (at < 0) return src;
  let end = lines.findIndex((l, i) => i > at && l.startsWith('## '));
  if (end < 0) end = lines.length;
  return lines.slice(0, at).concat(lines.slice(end)).join('\n');
}

/** The clean card for `Run`: the History zone cut, blank runs collapsed, one trailing newline. */
function cleanCardForRun(md) {
  return stripHistory(md).replace(/\n{3,}/g, '\n\n').replace(/\s+$/, '') + '\n';
}

module.exports = {
  POSITION_MARKERS,
  EXECUTORS,
  EPIC_LANES,
  CORE_SERVICE_EPICS,
  GATEWAY_EPICS,
  resolveEpicLane,
  frontmatterField,
  readCardState,
  readCardStaysInEpicPolicy,
  normalizeEpicId,
  checkCardStaysInEpic,
  checkCardEdit,
  checkTransition,
  checkReturnRoute,
  checkRunDispatch,
  checkPositionMarker,
  stripHistory,
  cleanCardForRun,
};
