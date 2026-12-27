'use strict';

/**
 * guard-triggers.cjs - constructive trigger & Plumb-Kit loop gates (v0.0.98).
 *
 * 1. Helper triggers (Broker, Describer, Archivist, Executor):
 *    allowed(helper) = exists(unacked, non-expired event in board-queue.jsonl
 *                             where event in triggers(helper)).
 *    Missing queue or missing trigger event -> fail-closed (warn in rollout mode,
 *    deny in enforce mode via FORMA_TRIGGERS_MODE=enforce or opts.mode='enforce').
 *    Uses existing guard-events.cjs for sanitized telemetry (no duplication).
 *
 * 2. Kit -> Plumb -> Run loop (AGENTS.md section 2, C2):
 *    When History contains `role created:` or `role extended:`, a subsequent
 *    `- \`Plumb\`, YYYY-MM-DD...: ...` reading is required after the last role delta
 *    before handing the card to Run. Consecutive below-threshold misses >= 2 stop.
 *
 * 3. Plumb stays a measurement (AGENTS.md section 1, C1): never a 6th node.
 *
 * Pure ASCII (prohibition 19). Clean zone: no project traces (prohibition 16).
 */

const fs = require('fs');
const path = require('path');

let boardQueue = null;
try {
  boardQueue = require('../scripts/board-queue.cjs');
} catch {
  boardQueue = null;
}

let guardEvents = null;
try {
  guardEvents = require('./guard-events.cjs');
} catch {
  guardEvents = null;
}

const HELPER_OWNERS = new Set(['Broker', 'Describer', 'Archivist', 'Executor']);

const DEFAULT_TRIGGERS = {
  Broker: ['project.start', 'human.invoke', 'model.failure', 'budget.anomaly', 'core.cycle_closed', 'harness.change', 'model.research'],
  Archivist: ['cycle.volume_reached', 'goal.closed'],
  Describer: ['assets.unindexed'],
  Executor: ['core.cycle_closed', 'hygiene.alert', 'template.export'],
};

const ROLE_DELTA_RE = /\brole\s+(?:created|extended)\s*:/i;
const ROLE_QUALITY_GATE_RE = /\brole_quality_gate\s*(?::|\s)\s*(?:pass|ok|green)\b/i;
const PLUMB_LINE_RE = /^\s*-\s*`Plumb`\s*,\s*\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2})?:/i;
const PLUMB_MISS_RE = /\b(?:below threshold|miss|returned|not fit|no fitting role)\b/i;

function loadBoardContracts(root) {
  const candidates = [];
  if (root) {
    candidates.push(path.join(root, '.forma', 'board', 'boards.json'));
    candidates.push(path.join(root, '.forma', 'protocol', 'skills', 'forma', 'core', 'board', 'boards.json'));
  }
  candidates.push(path.join(__dirname, '..', 'board', 'boards.json'));
  for (const file of candidates) {
    try {
      if (!fs.existsSync(file)) continue;
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      const list = Array.isArray(raw && raw.boards) ? raw.boards : [];
      if (list.length) return { contract_version: raw.contract_version || '2.0', boards: list };
    } catch { /* try next */ }
  }
  return { contract_version: '2.0', boards: [] };
}

function normalizeHelper(name) {
  const s = String(name || '').trim().toLowerCase();
  if (!s) return null;
  if (s.includes('broker')) return 'Broker';
  if (s.includes('describer')) return 'Describer';
  if (s.includes('archivist')) return 'Archivist';
  if (s.includes('executor') || s.includes('verifier') || s.includes('extractor')) return 'Executor';
  return null;
}

function loadTriggersMap(root) {
  const map = {
    Broker: [...DEFAULT_TRIGGERS.Broker],
    Archivist: [...DEFAULT_TRIGGERS.Archivist],
    Describer: [...DEFAULT_TRIGGERS.Describer],
    Executor: [...DEFAULT_TRIGGERS.Executor],
  };
  if (!root) return map;
  const candidates = [
    path.join(root, '.forma', 'board', 'boards.json'),
    path.join(__dirname, '..', 'board', 'boards.json'),
  ];
  for (const file of candidates) {
    try {
      if (!fs.existsSync(file)) continue;
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      const list = Array.isArray(raw && raw.boards) ? raw.boards : [];
      for (const b of list) {
        if (!b || !b.owner || !HELPER_OWNERS.has(String(b.owner))) continue;
        if (Array.isArray(b.triggers)) {
          map[String(b.owner)] = b.triggers.map((t) => String(t).trim()).filter(Boolean);
        }
      }
      break;
    } catch { /* fallback to defaults */ }
  }
  return map;
}

function resolveMode(opts) {
  const raw = (opts && opts.mode) || process.env.FORMA_TRIGGERS_MODE || 'warn';
  return String(raw).trim().toLowerCase() === 'enforce' ? 'enforce' : 'warn';
}

function hasUnlockMarker(root) {
  if (!root) return false;
  try {
    return fs.existsSync(path.join(root, '.forma', '.delete-unlock'));
  } catch {
    return false;
  }
}

function logDecision(root, engine, action, card, reasonCode) {
  if (!guardEvents || typeof guardEvents.logGuardEvent !== 'function') return;
  guardEvents.logGuardEvent({
    root,
    engine: engine || 'unknown',
    guardId: 'guard-triggers',
    action,
    card: card || null,
    reasonCode,
  });
}

/**
 * Evaluate whether a trigger-gated helper (Broker, Describer, Archivist, Executor)
 * has an active unacked, non-expired event in board-queue.jsonl.
 *
 * Returns: { decision: 'allow'|'warn'|'deny', helper, reasonCode, matchedEvent, triggers, reason }
 */
function evaluateHelperTrigger(opts = {}) {
  const helper = normalizeHelper(opts.helper);
  if (!helper) {
    return { decision: 'allow', helper: null, reasonCode: 'not_gated', matchedEvent: null, triggers: [], reason: '' };
  }
  const root = opts.root ? path.resolve(String(opts.root)) : process.cwd();
  const mode = resolveMode(opts);
  const engine = opts.engine || 'unknown';
  const card = opts.card || null;
  const nowMs = Number.isFinite(opts.nowMs) ? opts.nowMs : Date.now();
  const triggersMap = loadTriggersMap(root);
  const triggers = triggersMap[helper] || [];

  if (opts.override === true || hasUnlockMarker(root)) {
    logDecision(root, engine, 'allow', card, 'override:' + helper.toLowerCase());
    return {
      decision: 'allow',
      helper,
      reasonCode: 'override',
      matchedEvent: null,
      triggers,
      reason: 'human override active',
    };
  }

  let matched = null;
  if (Array.isArray(opts.events)) {
    matched = findMatchingEvent(opts.events, triggers, nowMs);
  } else if (boardQueue && typeof boardQueue.readEvents === 'function') {
    const events = boardQueue.readEvents(root, { unacked: true, nowMs });
    matched = findMatchingEvent(events, triggers, nowMs);
  }

  if (matched) {
    logDecision(root, engine, 'allow', card, 'trigger:' + (matched.event || 'ok'));
    return {
      decision: 'allow',
      helper,
      reasonCode: 'trigger_matched',
      matchedEvent: matched,
      triggers,
      reason: 'matched event ' + matched.event + ' (' + (matched.id || 'no-id') + ')',
    };
  }

  const reason = 'no active trigger event in board-queue.jsonl for ' + helper
    + ' (expected one of: ' + triggers.join(', ') + ')';
  const action = mode === 'enforce' ? 'deny' : 'warn';
  logDecision(root, engine, action, card, 'missing_trigger:' + helper.toLowerCase());
  return {
    decision: action,
    helper,
    reasonCode: 'missing_trigger',
    matchedEvent: null,
    triggers,
    reason,
  };
}

function findMatchingEvent(events, triggers, nowMs) {
  const wanted = new Set((triggers || []).map((t) => String(t).toLowerCase()));
  for (const ev of events || []) {
    if (!ev || typeof ev !== 'object') continue;
    const type = String(ev.event || ev.type || '').toLowerCase();
    if (!wanted.has(type)) continue;
    if (ev.ack && ev.ack.ts) continue;
    if (ev.ttl_s != null && Number.isFinite(Number(ev.ttl_s)) && ev.ts) {
      const tsMs = Date.parse(String(ev.ts));
      if (Number.isFinite(tsMs) && tsMs + Number(ev.ttl_s) * 1000 < nowMs) continue;
    }
    return ev;
  }
  return null;
}

/**
 * Check the Kit -> Plumb -> Run closed loop on a card's History text (AGENTS.md section 2, C2).
 *
 * Returns:
 *   { allowed: boolean, reason: string, needsRetest: boolean, consecutiveMisses: number, stop: boolean }
 */
function checkKitPlumbLoop(historyText, opts = {}) {
  const lines = String(historyText || '').split(/\r?\n/);
  let lastDeltaIdx = -1;
  let lastPlumbIdx = -1;
  let lastQualityGateIdx = -1;
  let consecutiveMisses = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (ROLE_DELTA_RE.test(line)) {
      lastDeltaIdx = i;
    } else if (ROLE_QUALITY_GATE_RE.test(line)) {
      lastQualityGateIdx = i;
    } else if (PLUMB_LINE_RE.test(line)) {
      lastPlumbIdx = i;
      if (PLUMB_MISS_RE.test(line)) {
        consecutiveMisses += 1;
      } else {
        consecutiveMisses = 0;
      }
    }
  }

  if (opts && opts.requireRoleQualityGate === true && lastDeltaIdx >= 0
    && opts.roleQualityGatePassed !== true && lastQualityGateIdx < lastDeltaIdx) {
    return {
      allowed: false,
      needsRetest: true,
      consecutiveMisses,
      stop: false,
      reason: 'Epic 3 (Kit) exit gate required: History records "role created/extended" without a passing role_quality_gate before returning to Epic 8 (Plumb)',
    };
  }

  if (lastDeltaIdx >= 0 && lastPlumbIdx < lastDeltaIdx) {
    return {
      allowed: false,
      needsRetest: true,
      consecutiveMisses,
      stop: false,
      reason: 'Kit -> Plumb loop required: History records "role created/extended" without a subsequent Plumb re-measurement before Run (AGENTS.md section 2)',
    };
  }

  if (consecutiveMisses >= 2) {
    return {
      allowed: false,
      needsRetest: false,
      consecutiveMisses,
      stop: true,
      reason: 'Plumb <-> Kit repeat-miss stop: ' + consecutiveMisses + ' consecutive below-threshold Plumb readings; escalate to Intent/Core instead of looping',
    };
  }

  return {
    allowed: true,
    needsRetest: false,
    consecutiveMisses,
    stop: false,
    reason: '',
  };
}

/**
 * Validate gateway transitions between Epic 8 (Plumb) and Epic 3 (Kit) (boards.json contract_version 2.0).
 *   - Epic 3 (Kit) returns ONLY to Epic 8 (Plumb) after role_quality_gate; never directly to Epic 7 (Run).
 *   - Epic 8 (Plumb) routes ONLY to Epic 7 (matched), Epic 3 (missing), or Epic 6 (unclear).
 */
function checkGatewayReturn({ fromEpic, toEpic, historyText, roleQualityGatePassed } = {}) {
  const from = Number(fromEpic);
  const to = Number(toEpic);
  if (from === 3) {
    if (to !== 8) {
      return {
        allowed: false,
        reason: 'Epic 3 (Kit/protocol) gateway must return to Epic 8 (Plumb), never directly to Epic ' + to,
      };
    }
    if (roleQualityGatePassed === false) {
      return {
        allowed: false,
        reason: 'Epic 3 (Kit/protocol) exit requires role_quality_gate pass before returning to Epic 8 (Plumb)',
      };
    }
    if (historyText && !ROLE_DELTA_RE.test(String(historyText)) && roleQualityGatePassed !== true) {
      return {
        allowed: false,
        reason: 'Epic 3 (Kit/protocol) return to Epic 8 (Plumb) requires a recorded "role created:" or "role extended:" delta',
      };
    }
    return { allowed: true, reason: '' };
  }
  if (from === 8) {
    if (![7, 3, 6].includes(to)) {
      return {
        allowed: false,
        reason: 'Epic 8 (Plumb/competencies) gateway routes only to Epic 7 (matched), Epic 3 (missing), or Epic 6 (unclear), not Epic ' + to,
      };
    }
    return { allowed: true, reason: '' };
  }
  return { allowed: true, reason: '' };
}

module.exports = {
  HELPER_OWNERS,
  DEFAULT_TRIGGERS,
  normalizeHelper,
  loadBoardContracts,
  loadTriggersMap,
  evaluateHelperTrigger,
  checkKitPlumbLoop,
  checkGatewayReturn,
  findMatchingEvent,
};
