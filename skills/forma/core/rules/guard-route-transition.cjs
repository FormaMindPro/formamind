'use strict';

/**
 * guard-route-transition.cjs - the route gate of the handover and the cleanliness of the `Run` prompt.
 *
 * 1. No direct return to `Run` bypassing `Kit` (AGENTS.md section 2; the route table and prohibition 12).
 *    A move to `run` is legal from the kitting state (the card held by `Kit`) and from the execution
 *    state (`in-progress` - the same live call, the continuation exception). A card that already left
 *    execution (`review`, `done`) or was never kitted (`backlog`) is a direct return: `Kit` reassembles
 *    the assignment first. A card without frontmatter state is a legacy card - the gate stays neutral.
 *
 * 2. Dispatching the `Run` node follows the same rule: only a card in execution (`in-progress`) may be
 *    dispatched, otherwise `Kit` hands the reassembled card over first.
 *
 * 3. The position marker (AGENTS.md section 4): the first line of every handoff, one of the four, with
 *    no default. A prompt whose first line is not a marker is refused.
 *
 * 4. The clean card of `Run` (prohibition 7): the `## History` zone is cut before the card reaches the
 *    doer, so the history of past failures never travels with the task.
 *
 * Pure functions over card/prompt text: no file system, no engine paths, no network.
 */

const POSITION_MARKERS = ['holding course', 'counting cost', 'assembling', 'preserving'];
// The nodes that may hold an executing card (`in-progress`): Run, and Kit/Intent on the short routes.
const EXECUTORS = ['Run', 'Kit', 'Intent'];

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

/**
 * The route gate for a handover to execution (and stage-skip prevention on production routes).
 *   checkTransition({ to: 'run', status: 'review', assignee: 'Intent' })
 *     -> { allowed: false, reason: '...' }
 *   to 'accept'|'close' from backlog/todo on production routes (route-2, route-5, route-6, route-7)
 *     -> { allowed: false, reason: '...' }
 */
const PROD_ROUTES = ['route-2', 'route-5', 'route-6', 'route-7', 'route-9'];

function checkTransition({ to, status, assignee, labels, hasKit } = {}) {
  const s = normalize(status);
  const a = normalize(assignee);
  const lbls = Array.isArray(labels) ? labels : [];
  // Forbid jumping straight to accept/close from backlog/todo on production routes.
  if ((to === 'accept' || to === 'close') && (s === 'backlog' || s === 'todo')) {
    const prod = lbls.find((l) => PROD_ROUTES.includes(l));
    if (prod) {
      return {
        allowed: false,
        reason: 'stage skip on ' + prod + ': cannot move directly to ' + to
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
  // route-0/route-1 (Intent executes) and route-2 (with a filled Kit) hand off straight from backlog without `Kit`.
  if (s === 'backlog'
    && (lbls.includes('route-0') || lbls.includes('route-1') || (lbls.includes('route-2') && hasKit === true))) {
    return { allowed: true, directRoute: true };
  }
  // route-6 ("by the pattern"): `Spec` or `Intent` wrote the kit and hands straight to `Run` without `Kit`.
  if (s === 'backlog' && (a === 'Spec' || a === 'Intent') && lbls.includes('route-6') && hasKit) {
    return { allowed: true, route6: true };
  }
  // route-9 (v0.0.98 direct pattern): `Intent` packs one task, `Plumb` measures it, straight to `Run` without `Spec`/`Kit`.
  if (s === 'backlog' && a === 'Intent' && lbls.includes('route-9') && hasKit) {
    return { allowed: true, route9: true };
  }
  // The execution state: the same live call continues (the written-correction exception).
  if (s === 'in-progress' && EXECUTORS.includes(a)) return { allowed: true, continuation: a === 'Run' };
  return {
    allowed: false,
    reason: 'direct return to Run bypassing Kit: card is ' + (s || 'unknown') + '/' + (a || 'unknown')
      + '; expected Kit (kitting) or in-progress holders ' + EXECUTORS.join('|')
      + ' - Kit reassembles the assignment first (AGENTS.md section 2)',
  };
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
  frontmatterField,
  readCardState,
  checkTransition,
  checkRunDispatch,
  checkPositionMarker,
  stripHistory,
  cleanCardForRun,
};
