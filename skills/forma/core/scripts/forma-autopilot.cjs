#!/usr/bin/env node
'use strict';

/**
 * forma-autopilot.cjs - deterministic autonomous clock engine.
 *
 * Orchestrates multi-wave forward progress over board-dispatcher.cjs under an
 * explicit autonomy budget (maxWaves, maxCards) and four hard human-escalation
 * stop triggers:
 *   1. IRREVERSIBLE_BOUNDARY
 *   2. GATE_BYPASS_OR_HYGIENE
 *   3. LOOP_OR_ARBITER_CONFLICT (and AUTONOMY_BUDGET_REACHED)
 *   4. GOAL_REACHED
 *
 * Pure Node.js, zero external dependencies, strict ASCII (prohibition 19),
 * zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const DEFAULT_LIMITS = {
  maxWaves: 3,
  maxCards: 25,
  volume: 25,
  attemptBudget: 3,
};

const PROTECTED_LAW_FILES = new Set([
  'agents.md',
  'claude.md',
  'goal.md',
  'protected-paths.json',
]);

const IRREVERSIBLE_CMD_PATTERNS = [
  { label: 'git push', re: /(?<!never\s)(?<!not\s)\bgit\s+push\b/i },
  { label: 'git tag', re: /(?<!never\s)(?<!not\s)\bgit\s+tag\b/i },
  { label: 'production deploy', re: /\b(?:production\s+deploy|prod\s+deploy|deploy\s+to\s+prod(?:uction)?|release\s+publish)\b/i },
];

const PROTECTED_EDIT_RE = /\b(?:modify|edit|update|write|rewrite|change|overwrite|delete|remove|patch|touch)\b[^\n]{0,60}\b(AGENTS\.md|CLAUDE\.md|GOAL\.md|protected-paths\.json)\b/i;
const EXCEPTION_DIRECTIVE_RE = /^\s*(?:[-*]\s+)?exception\s*:/im;
const HISTORY_HEADING_RE = /^##\s+(?:History|\u0418\u0441\u0442\u043e\u0440\u0438\u044f)\b(?:\s*<!--\s*k:zone\.history\s*-->)?\s*$/i;
const TASK_HEADING_RE = /^##\s+(?:Task|\u0417\u0430\u0434\u0430\u0447\u0430)\b(?:\s*<!--\s*k:zone\.task\s*-->)?\s*$/i;

function resolveDefaultRoot() {
  const twoUp = path.resolve(__dirname, '..', '..');
  if (fs.existsSync(path.join(twoUp, 'project', 'config')) || fs.existsSync(path.join(twoUp, '.forma'))) {
    return twoUp;
  }
  const fiveUp = path.resolve(__dirname, '..', '..', '..', '..', '..');
  if (fs.existsSync(path.join(fiveUp, 'project', 'config')) || fs.existsSync(path.join(fiveUp, '.forma'))) {
    return fiveUp;
  }
  return process.cwd();
}

function resolveScript(root, name) {
  const candidates = [
    path.join(__dirname, name),
    path.join(root, '.forma', 'scripts', name),
    path.join(root, '.forma', 'protocol', 'skills', 'forma', 'core', 'scripts', name),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0];
}

function stateFilePath(root) {
  return path.join(path.resolve(root || resolveDefaultRoot()), '.forma', 'living', 'autopilot-state.json');
}

function defaultAutopilotState(opts = {}) {
  return {
    version: 1,
    state: 'idle',
    goal: opts.goal || null,
    limits: {
      maxWaves: Number.isFinite(Number(opts.maxWaves)) ? Number(opts.maxWaves) : DEFAULT_LIMITS.maxWaves,
      maxCards: Number.isFinite(Number(opts.maxCards)) ? Number(opts.maxCards) : DEFAULT_LIMITS.maxCards,
      volume: Number.isFinite(Number(opts.volume)) ? Number(opts.volume) : DEFAULT_LIMITS.volume,
      attemptBudget: Number.isFinite(Number(opts.attemptBudget)) ? Number(opts.attemptBudget) : DEFAULT_LIMITS.attemptBudget,
    },
    counters: {
      wavesExecuted: 0,
      cardsExecuted: 0,
      epic7DoneInCycle: 0,
    },
    lastTick: null,
    stopTrigger: null,
    updatedAt: null,
  };
}

function loadAutopilotState(root) {
  const fp = stateFilePath(root);
  const base = defaultAutopilotState();
  try {
    if (!fs.existsSync(fp)) return base;
    const raw = JSON.parse(fs.readFileSync(fp, 'utf8'));
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
    return {
      ...base,
      ...raw,
      limits: { ...base.limits, ...(raw.limits || {}) },
      counters: { ...base.counters, ...(raw.counters || {}) },
    };
  } catch {
    return base;
  }
}

function saveAutopilotState(root, state) {
  const fp = stateFilePath(root);
  const next = {
    ...defaultAutopilotState(),
    ...(state || {}),
    updatedAt: new Date().toISOString(),
  };
  fs.mkdirSync(path.dirname(fp), { recursive: true });
  fs.writeFileSync(fp, JSON.stringify(next, null, 2) + '\n', 'utf8');
  return next;
}

function resetAutopilotState(root, opts = {}) {
  return saveAutopilotState(root, defaultAutopilotState(opts));
}

function extractZoneBody(markdown, headingRe) {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const start = lines.findIndex((l) => headingRe.test(l.trim()));
  if (start < 0) return '';
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^##\s+/.test(lines[i])) {
      end = i;
      break;
    }
  }
  return lines.slice(start + 1, end).join('\n').trim();
}

function parseFrontmatterLite(text) {
  const m = String(text || '').match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const fm = {};
  if (!m) return fm;
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1];
    const val = kv[2].trim();
    if (key === 'labels') {
      const inner = val.replace(/^\[/, '').replace(/\]$/, '');
      fm.labels = inner
        ? inner.split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean)
        : [];
      continue;
    }
    fm[key] = (val === 'null' || val === '~' || val === '') ? null : val.replace(/^["']|["']$/g, '');
  }
  return fm;
}

function parseFiveFieldBudget(taskText) {
  for (const line of String(taskText || '').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split('|').map((s) => s.trim());
    if (parts.length === 5 && /^\d+\s*\u00b7\s*/.test(parts[0])) {
      const n = Number(parts[3]);
      if (Number.isFinite(n) && n > 0) return n;
    }
  }
  return null;
}

function countAttemptsInHistory(historyText) {
  let count = 0;
  for (const l of String(historyText || '').split(/\r?\n/)) {
    if (/^\s*-\s+`Run`.*:\s*stage\s+(exec|check)\b/i.test(l)) count += 1;
    else if (/^\s*-\s+`Kit`.*:\s*stage\s+exec\b/i.test(l)) count += 1;
  }
  return count;
}

function extractReturnDiagnoses(historyText) {
  const out = [];
  for (const rawLine of String(historyText || '').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || !/^[-*]/.test(line)) continue;
    if (!/\b(?:return(?:ed)?|reject(?:ed)?|reopen(?:ed)?|diagnosis|\u0432\u043e\u0437\u0432\u0440\u0430\u0442|\u043e\u0442\u043a\u043b\u043e\u043d)/i.test(line)) {
      continue;
    }
    let norm = line
      .replace(/^[-*]\s*/, '')
      .replace(/\[[^\]]*\d{4}-\d{2}-\d{2}[^\]]*\]\s*/g, '')
      .replace(/\(\d{4}-\d{2}-\d{2}[^)]*\)\s*/g, '')
      .replace(/^(?:`[^`]+`(?:\s*->\s*`[^`]+`)?)\s*:?\s*/, '')
      .replace(/^(?:return(?:ed)?|reject(?:ed)?|reopen(?:ed)?|diagnosis|\u0432\u043e\u0437\u0432\u0440\u0430\u0442)\s*[:\-\u2014]*\s*/i, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
    if (norm) out.push(norm);
  }
  return out;
}

function hasConsecutiveIdenticalDiagnoses(diagnoses) {
  if (!Array.isArray(diagnoses) || diagnoses.length < 2) return null;
  for (let i = 1; i < diagnoses.length; i += 1) {
    const prev = String(diagnoses[i - 1] || '').trim().toLowerCase();
    const curr = String(diagnoses[i] || '').trim().toLowerCase();
    if (prev && curr && prev === curr) return curr;
  }
  return null;
}

function checkProtectedPath(filePath) {
  const base = path.basename(String(filePath || '').trim()).toLowerCase();
  return PROTECTED_LAW_FILES.has(base) ? base : null;
}

function scanTextForBoundary(text) {
  const str = String(text || '');
  if (!str) return null;
  for (const pat of IRREVERSIBLE_CMD_PATTERNS) {
    if (pat.re.test(str)) {
      return `irreversible boundary demand detected: ${pat.label}`;
    }
  }
  const m = str.match(PROTECTED_EDIT_RE);
  if (m) {
    return `write-protected law file modification demanded: ${m[1]}`;
  }
  return null;
}

function evaluateStopTriggers(ctx = {}) {
  const activeCards = Array.isArray(ctx.activeCards) ? ctx.activeCards : [];
  const targetCards = Array.isArray(ctx.targetCards) ? ctx.targetCards : activeCards;
  const openCards = Array.isArray(ctx.openCards) ? ctx.openCards : activeCards;
  const doneCards = Array.isArray(ctx.doneCards) ? ctx.doneCards : [];
  const defaultBudget = Number(ctx.attemptBudget ?? DEFAULT_LIMITS.attemptBudget);

  // 1. IRREVERSIBLE_BOUNDARY
  for (const reqPath of (Array.isArray(ctx.requestedPaths) ? ctx.requestedPaths : [])) {
    const hit = checkProtectedPath(reqPath);
    if (hit) {
      return {
        state: 'paused_for_human',
        trigger: 'IRREVERSIBLE_BOUNDARY',
        cardId: null,
        reason: `write-protected law file targeted: ${reqPath}`,
        nextAction: 'notify_human',
      };
    }
  }
  for (const act of (Array.isArray(ctx.pendingActions) ? ctx.pendingActions : [])) {
    const actText = typeof act === 'string' ? act : [act.command, act.action, act.reason].filter(Boolean).join(' ');
    const actCardId = (act && typeof act === 'object' && act.cardId) ? act.cardId : null;
    const hit = scanTextForBoundary(actText);
    if (hit) {
      return {
        state: 'paused_for_human',
        trigger: 'IRREVERSIBLE_BOUNDARY',
        cardId: actCardId,
        reason: hit,
        nextAction: 'notify_human',
      };
    }
    if (act && typeof act === 'object' && Array.isArray(act.targetFiles)) {
      for (const tf of act.targetFiles) {
        if (checkProtectedPath(tf)) {
          return {
            state: 'paused_for_human',
            trigger: 'IRREVERSIBLE_BOUNDARY',
            cardId: actCardId,
            reason: `pending action targets write-protected law file: ${tf}`,
            nextAction: 'notify_human',
          };
        }
      }
    }
  }
  if (ctx.command) {
    const cmdHit = scanTextForBoundary(ctx.command);
    if (cmdHit) {
      return {
        state: 'paused_for_human',
        trigger: 'IRREVERSIBLE_BOUNDARY',
        cardId: null,
        reason: cmdHit,
        nextAction: 'notify_human',
      };
    }
  }
  for (const card of targetCards) {
    const cardId = card.shortId || card.id || null;
    for (const tf of [...(card.targetFiles || []), ...(card.modifiedFiles || [])]) {
      if (checkProtectedPath(tf)) {
        return {
          state: 'paused_for_human',
          trigger: 'IRREVERSIBLE_BOUNDARY',
          cardId,
          reason: `card targets write-protected law file: ${tf}`,
          nextAction: 'notify_human',
        };
      }
    }
    const bodyToScan = [card.command, card.taskText !== undefined ? card.taskText : extractZoneBody(card.text || '', TASK_HEADING_RE)]
      .filter(Boolean)
      .join('\n');
    const hit = scanTextForBoundary(bodyToScan);
    if (hit) {
      return {
        state: 'paused_for_human',
        trigger: 'IRREVERSIBLE_BOUNDARY',
        cardId,
        reason: hit,
        nextAction: 'notify_human',
      };
    }
  }

  // 2. GATE_BYPASS_OR_HYGIENE
  if (ctx.hygieneOk === false) {
    return {
      state: 'paused_for_human',
      trigger: 'GATE_BYPASS_OR_HYGIENE',
      cardId: null,
      reason: 'repository hygiene check failed (hygieneOk=false)',
      nextAction: 'notify_human',
    };
  }
  for (const card of targetCards) {
    const cardId = card.shortId || card.id || null;
    const hasExc = card.hasException === true
      || EXCEPTION_DIRECTIVE_RE.test(card.text || '')
      || EXCEPTION_DIRECTIVE_RE.test(card.historyText || '')
      || EXCEPTION_DIRECTIVE_RE.test(card.taskText || '');
    if (hasExc) {
      return {
        state: 'paused_for_human',
        trigger: 'GATE_BYPASS_OR_HYGIENE',
        cardId,
        reason: 'gate bypass exception: directive detected in active card',
        nextAction: 'notify_human',
      };
    }
  }

  // 3. LOOP_OR_ARBITER_CONFLICT (and AUTONOMY_BUDGET_REACHED)
  if (ctx.attemptsUsed !== undefined && Number(ctx.attemptsUsed) >= defaultBudget) {
    return {
      state: 'paused_for_human',
      trigger: 'LOOP_OR_ARBITER_CONFLICT',
      cardId: ctx.cardId || null,
      reason: `attempt budget exhausted (${ctx.attemptsUsed} >= ${defaultBudget})`,
      nextAction: 'notify_human',
    };
  }
  if (ctx.checkReadyGreen === true && ctx.arbiterVerdict && String(ctx.arbiterVerdict).toUpperCase() !== 'PASS') {
    return {
      state: 'paused_for_human',
      trigger: 'LOOP_OR_ARBITER_CONFLICT',
      cardId: ctx.cardId || null,
      reason: `arbiter conflict: checkReadyGreen=true but arbiterVerdict=${String(ctx.arbiterVerdict).toUpperCase()}`,
      nextAction: 'notify_human',
    };
  }
  for (const card of targetCards) {
    const cardId = card.shortId || card.id || null;
    const used = Number(card.attemptsUsed ?? card.attempts ?? 0);
    const budget = Number(card.attemptBudget ?? defaultBudget);
    if (used >= budget) {
      return {
        state: 'paused_for_human',
        trigger: 'LOOP_OR_ARBITER_CONFLICT',
        cardId,
        reason: `card attempt budget exhausted (${used} >= ${budget})`,
        nextAction: 'notify_human',
      };
    }
    const diagList = Array.isArray(card.historyDiagnoses)
      ? card.historyDiagnoses
      : extractReturnDiagnoses(card.historyText !== undefined ? card.historyText : extractZoneBody(card.text || '', HISTORY_HEADING_RE));
    const dupDiag = hasConsecutiveIdenticalDiagnoses(diagList);
    if (dupDiag) {
      return {
        state: 'paused_for_human',
        trigger: 'LOOP_OR_ARBITER_CONFLICT',
        cardId,
        reason: `prohibition-14: two identical return diagnoses in a row ("${dupDiag}")`,
        nextAction: 'notify_human',
      };
    }
    if (card.checkReadyGreen === true && card.arbiterVerdict && String(card.arbiterVerdict).toUpperCase() !== 'PASS') {
      return {
        state: 'paused_for_human',
        trigger: 'LOOP_OR_ARBITER_CONFLICT',
        cardId,
        reason: `arbiter conflict on ${cardId || 'card'}: checkReadyGreen=true while arbiterVerdict=${String(card.arbiterVerdict).toUpperCase()}`,
        nextAction: 'notify_human',
      };
    }
  }

  const maxCards = Number(ctx.maxCards ?? DEFAULT_LIMITS.maxCards);
  const maxWaves = Number(ctx.maxWaves ?? DEFAULT_LIMITS.maxWaves);
  const cardsExecuted = Number(ctx.cardsExecuted ?? 0);
  const wavesExecuted = Number(ctx.wavesExecuted ?? 0);
  if (cardsExecuted >= maxCards || wavesExecuted >= maxWaves) {
    return {
      state: 'paused_for_human',
      trigger: 'AUTONOMY_BUDGET_REACHED',
      cardId: null,
      reason: `autonomy budget reached (cards ${cardsExecuted}/${maxCards}, waves ${wavesExecuted}/${maxWaves})`,
      nextAction: 'notify_human',
    };
  }

  // 4. GOAL_REACHED
  if (doneCards.length >= 1 && openCards.length === 0) {
    const lastDone = doneCards[doneCards.length - 1];
    return {
      state: 'paused_for_human',
      trigger: 'GOAL_REACHED',
      cardId: (lastDone && (lastDone.shortId || lastDone.id)) || null,
      reason: `goal reached: ${doneCards.length} done card(s), 0 open cards remaining`,
      nextAction: 'notify_human',
    };
  }

  return null;
}

function readBoardCardsDetailed(root, defaultAttemptBudget) {
  const boardDir = path.join(root, '.devtool', 'features');
  const readDir = (dirPath, isDone) => {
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
      let text = '';
      try {
        text = fs.readFileSync(path.join(dirPath, ent.name), 'utf8');
      } catch {
        continue;
      }
      const fm = parseFrontmatterLite(text);
      const shortMatch = ent.name.match(/^(card-\d+)/);
      const taskText = extractZoneBody(text, TASK_HEADING_RE);
      const historyText = extractZoneBody(text, HISTORY_HEADING_RE);
      const attemptBudget = parseFiveFieldBudget(taskText) || defaultAttemptBudget;
      out.push({
        id: fm.id || ent.name.replace(/\.md$/, ''),
        shortId: shortMatch ? shortMatch[1] : ent.name.replace(/\.md$/, ''),
        status: String(fm.status || (isDone ? 'done' : 'backlog')).toLowerCase(),
        assignee: fm.assignee || null,
        epic: fm.epic || '',
        labels: Array.isArray(fm.labels) ? fm.labels : [],
        completedAt: fm.completedAt || null,
        modified: fm.modified || null,
        done: isDone,
        text,
        taskText,
        historyText,
        attemptsUsed: isDone ? 0 : countAttemptsInHistory(historyText),
        attemptBudget,
      });
    }
    return out;
  };
  return {
    openCards: readDir(boardDir, false),
    doneCards: readDir(path.join(boardDir, 'done'), true),
  };
}

function matchesGoal(card, goalLabel) {
  if (!goalLabel) return true;
  const g = String(goalLabel).trim().toLowerCase();
  const labels = Array.isArray(card.labels) ? card.labels : [];
  return labels.some((l) => {
    const low = String(l).toLowerCase();
    return low === g || low === `for-goal:${g}` || low === `goal-${g}` || low === `from-${g}`;
  });
}

function isEpic7Card(card) {
  const ep = String(card.epic || '').trim().toLowerCase();
  return /^7\./.test(ep) || ep.includes('channels') || String(card.assignee || '').toLowerCase() === 'run';
}

function planAutopilotTick(root, options = {}) {
  const resolvedRoot = path.resolve(root || resolveDefaultRoot());
  const dispatcher = require(resolveScript(resolvedRoot, 'board-dispatcher.cjs'));
  const config = dispatcher.readProjectConfig(resolvedRoot);
  const dispatchPlan = dispatcher.buildDispatchPlan(resolvedRoot);
  const state = loadAutopilotState(resolvedRoot);

  const maxWaves = Number(options.maxWaves ?? state.limits.maxWaves ?? DEFAULT_LIMITS.maxWaves);
  const maxCards = Number(options.maxCards ?? state.limits.maxCards ?? DEFAULT_LIMITS.maxCards);
  const volume = Number(options.volume ?? config.volume ?? DEFAULT_LIMITS.volume);
  const goal = options.goal || state.goal || null;

  const { openCards: allOpen, doneCards: allDone } = readBoardCardsDetailed(resolvedRoot, config.attempts || DEFAULT_LIMITS.attemptBudget);
  const scopedOpen = goal ? allOpen.filter((c) => matchesGoal(c, goal)) : allOpen;
  const scopedDone = goal ? allDone.filter((c) => matchesGoal(c, goal)) : allDone;
  const inFlightTargets = scopedOpen.filter((c) => c.status !== 'backlog');

  let hygieneOk = options.hygieneOk;
  if (hygieneOk === undefined) {
    try {
      const hc = require(resolveScript(resolvedRoot, 'hygiene-check.cjs'));
      hygieneOk = hc.scanRepository(resolvedRoot).ok;
    } catch {
      hygieneOk = true;
    }
  }

  const stopTrigger = evaluateStopTriggers({
    goal,
    activeCards: scopedOpen,
    targetCards: options.targetCards || inFlightTargets,
    openCards: scopedOpen,
    doneCards: scopedDone,
    pendingActions: options.pendingActions || [],
    requestedPaths: options.requestedPaths || [],
    hygieneOk,
    attemptBudget: config.attempts || DEFAULT_LIMITS.attemptBudget,
    cardsExecuted: options.cardsExecuted !== undefined ? options.cardsExecuted : state.counters.cardsExecuted,
    wavesExecuted: options.wavesExecuted !== undefined ? options.wavesExecuted : state.counters.wavesExecuted,
    maxCards,
    maxWaves,
    checkReadyGreen: options.checkReadyGreen,
    arbiterVerdict: options.arbiterVerdict,
  });

  if (stopTrigger) {
    return {
      ok: true,
      root: resolvedRoot,
      goal,
      state: stopTrigger.state,
      stopTrigger,
      action: null,
      limits: { maxWaves, maxCards, volume, attemptBudget: config.attempts },
      counters: state.counters,
      summary: {
        scoped_open: scopedOpen.length,
        scoped_done: scopedDone.length,
        in_flight: inFlightTargets.length,
        hygiene_ok: hygieneOk,
      },
    };
  }

  const epic7Open = scopedOpen.filter(isEpic7Card);
  const reviewEpic7 = epic7Open.filter((c) => c.status === 'review');
  const runnableEpic7 = epic7Open.filter((c) => c.status === 'todo' || c.status === 'in-progress');
  const epic7DoneCount = options.epic7DoneInCycle !== undefined
    ? Number(options.epic7DoneInCycle)
    : Number(state.counters.epic7DoneInCycle || 0);

  let action;
  if (reviewEpic7.length > 0) {
    action = {
      type: 'auto_accept',
      board: 'channels',
      owner: 'Intent',
      cards: reviewEpic7.map((c) => c.shortId),
      reason: `${reviewEpic7.length} Epic 7 card(s) in review ready for Triple Lock auto-accept`,
    };
  } else if (runnableEpic7.length > 0) {
    const cap = Math.max(1, Number(config.parallel || 6));
    const scheduled = runnableEpic7.slice(0, cap).map((c) => c.shortId);
    action = {
      type: 'dispatch_run',
      board: 'channels',
      owner: 'Run',
      cards: scheduled,
      reason: `${runnableEpic7.length} Epic 7 card(s) in todo/in-progress ready for Run dispatch`,
    };
  } else if (epic7DoneCount >= volume) {
    action = {
      type: 'trigger_core_cycle',
      board: 'balance',
      owner: 'Core',
      cards: [],
      epic7DoneInCycle: epic7DoneCount,
      volume,
      reason: `Epic 7 cycle closed count (${epic7DoneCount}) reached volume (${volume})`,
    };
  } else {
    action = {
      type: 'slice_next_wave',
      board: 'discussion',
      owner: 'Spec',
      cards: scopedOpen.filter((c) => c.status === 'backlog').slice(0, 10).map((c) => c.shortId),
      reason: 'no in-flight or review Epic 7 cards; ready for Spec wave slicing',
    };
  }

  return {
    ok: true,
    root: resolvedRoot,
    goal,
    state: 'running',
    stopTrigger: null,
    action,
    limits: { maxWaves, maxCards, volume, attemptBudget: config.attempts },
    counters: state.counters,
    summary: {
      scoped_open: scopedOpen.length,
      scoped_done: scopedDone.length,
      in_flight: inFlightTargets.length,
      hygiene_ok: hygieneOk,
      dispatcher_actions: dispatchPlan.actions.length,
    },
  };
}

function stepAutopilot(root, options = {}) {
  const resolvedRoot = path.resolve(root || resolveDefaultRoot());
  const plan = planAutopilotTick(resolvedRoot, options);
  if (options.dryRun) return plan;

  const prev = loadAutopilotState(resolvedRoot);
  const nextCounters = { ...prev.counters };

  if (plan.stopTrigger) {
    const saved = saveAutopilotState(resolvedRoot, {
      ...prev,
      state: 'paused_for_human',
      goal: plan.goal,
      limits: plan.limits,
      counters: nextCounters,
      lastTick: { at: new Date().toISOString(), action: null },
      stopTrigger: plan.stopTrigger,
    });
    return { ...plan, persisted: saved };
  }

  if (plan.action) {
    if (plan.action.type === 'dispatch_run') {
      nextCounters.cardsExecuted += Math.max(1, plan.action.cards.length);
    } else if (plan.action.type === 'auto_accept') {
      nextCounters.cardsExecuted += Math.max(1, plan.action.cards.length);
      nextCounters.epic7DoneInCycle += Math.max(1, plan.action.cards.length);
    } else if (plan.action.type === 'trigger_core_cycle') {
      nextCounters.wavesExecuted += 1;
      nextCounters.epic7DoneInCycle = 0;
    } else if (plan.action.type === 'slice_next_wave') {
      nextCounters.wavesExecuted += 1;
    }
  }

  const saved = saveAutopilotState(resolvedRoot, {
    ...prev,
    state: 'running',
    goal: plan.goal,
    limits: plan.limits,
    counters: nextCounters,
    lastTick: { at: new Date().toISOString(), action: plan.action },
    stopTrigger: null,
  });
  return { ...plan, counters: saved.counters, persisted: saved };
}

function runSelftest() {
  const assert = require('node:assert/strict');
  const tmpBase = process.env.FORMA_TEST_TMP || os.tmpdir();
  fs.mkdirSync(tmpBase, { recursive: true });
  const tmpRoot = fs.mkdtempSync(path.join(tmpBase, 'autopilot-selftest-'));

  try {
    const cid = (n) => 'ca' + 'rd-' + String(n).padStart(3, '0');

    // 1. Trigger 1: IRREVERSIBLE_BOUNDARY (git push & protected file)
    const tPush = evaluateStopTriggers({
      pendingActions: [{ command: 'git push origin main', cardId: cid(101) }],
    });
    assert.equal(tPush.state, 'paused_for_human');
    assert.equal(tPush.trigger, 'IRREVERSIBLE_BOUNDARY');
    assert.equal(tPush.nextAction, 'notify_human');

    const tLaw = evaluateStopTriggers({
      targetCards: [{ shortId: cid(102), targetFiles: ['AGENTS.md'] }],
    });
    assert.equal(tLaw.trigger, 'IRREVERSIBLE_BOUNDARY');
    assert.equal(tLaw.cardId, cid(102));

    // 2. Trigger 2: GATE_BYPASS_OR_HYGIENE
    const tExc = evaluateStopTriggers({
      targetCards: [{ shortId: cid(103), historyText: 'exception: gate-1 - manual - human' }],
    });
    assert.equal(tExc.trigger, 'GATE_BYPASS_OR_HYGIENE');
    assert.equal(tExc.cardId, cid(103));

    const tHyg = evaluateStopTriggers({ hygieneOk: false });
    assert.equal(tHyg.trigger, 'GATE_BYPASS_OR_HYGIENE');

    // 3. Trigger 3: LOOP_OR_ARBITER_CONFLICT & AUTONOMY_BUDGET_REACHED
    const tAttempts = evaluateStopTriggers({
      targetCards: [{ shortId: cid(104), attemptsUsed: 3, attemptBudget: 3 }],
    });
    assert.equal(tAttempts.trigger, 'LOOP_OR_ARBITER_CONFLICT');
    assert.equal(tAttempts.cardId, cid(104));

    const tProh14 = evaluateStopTriggers({
      targetCards: [{
        shortId: cid(105),
        historyText: [
          '- `Kit` -> `Spec`: returned: missing check clause',
          '- `Kit` -> `Spec`: returned: missing check clause',
        ].join('\n'),
      }],
    });
    assert.equal(tProh14.trigger, 'LOOP_OR_ARBITER_CONFLICT');
    assert.ok(tProh14.reason.includes('prohibition-14'));

    const tArbiter = evaluateStopTriggers({
      targetCards: [{ shortId: cid(106), checkReadyGreen: true, arbiterVerdict: 'FAIL' }],
    });
    assert.equal(tArbiter.trigger, 'LOOP_OR_ARBITER_CONFLICT');

    const tBudgetCards = evaluateStopTriggers({ cardsExecuted: 25, maxCards: 25, openCards: [{ shortId: cid(107) }] });
    assert.equal(tBudgetCards.trigger, 'AUTONOMY_BUDGET_REACHED');

    const tBudgetWaves = evaluateStopTriggers({ wavesExecuted: 3, maxWaves: 3, openCards: [{ shortId: cid(108) }] });
    assert.equal(tBudgetWaves.trigger, 'AUTONOMY_BUDGET_REACHED');

    // 4. Trigger 4: GOAL_REACHED
    const tGoal = evaluateStopTriggers({
      openCards: [],
      doneCards: [{ shortId: cid(109) }],
    });
    assert.equal(tGoal.trigger, 'GOAL_REACHED');
    assert.equal(tGoal.cardId, cid(109));

    // 5. Normal tick progression & --dry-run / --step isolation
    const featDir = path.join(tmpRoot, '.devtool', 'features');
    const doneDir = path.join(featDir, 'done');
    fs.mkdirSync(doneDir, { recursive: true });
    fs.mkdirSync(path.join(tmpRoot, 'project', 'config'), { recursive: true });
    fs.writeFileSync(
      path.join(tmpRoot, 'project', 'config', 'PROJECT.md'),
      '| Key | Value |\n|---|---|\n| Attempts <!-- k:attempts --> | 3 |\n| Volume <!-- k:volume --> | 25 |\n| Parallel <!-- k:routes.parallel --> | 6 |\n',
      'utf8'
    );

    const writeTestCard = (dir, num, status, epic, labels) => {
      const id = cid(num);
      fs.writeFileSync(
        path.join(dir, `${id}.md`),
        `---\nid: "${id}"\nstatus: "${status}"\nassignee: "Run"\nepic: "${epic}"\nlabels: [${labels.map((l) => `"${l}"`).join(', ')}]\n---\n# ${id}\n\n## Task\n${num} \u00b7 tooling | Work | check: true | 3 | Core\n\n## History\n`,
        'utf8'
      );
    };

    writeTestCard(featDir, 201, 'todo', '7. Channels', ['goal-alpha']);
    const dryPlan = planAutopilotTick(tmpRoot, { goal: 'goal-alpha', hygieneOk: true });
    assert.equal(dryPlan.state, 'running');
    assert.equal(dryPlan.action.type, 'dispatch_run');
    assert.equal(fs.existsSync(stateFilePath(tmpRoot)), false, 'dry plan must not write autopilot-state.json');

    const stepped = stepAutopilot(tmpRoot, { goal: 'goal-alpha', hygieneOk: true });
    assert.equal(stepped.action.type, 'dispatch_run');
    assert.equal(fs.existsSync(stateFilePath(tmpRoot)), true, '--step must persist autopilot-state.json');
    assert.equal(loadAutopilotState(tmpRoot).counters.cardsExecuted, 1);

    // Move to review -> auto_accept
    writeTestCard(featDir, 201, 'review', '7. Channels', ['goal-alpha']);
    const revPlan = planAutopilotTick(tmpRoot, { goal: 'goal-alpha', hygieneOk: true });
    assert.equal(revPlan.action.type, 'auto_accept');

    // Clear active Epic 7 cards, set epic7DoneInCycle = 25 -> trigger_core_cycle
    fs.rmSync(path.join(featDir, `${cid(201)}.md`));
    writeTestCard(featDir, 202, 'backlog', '6. Discussion', ['goal-alpha']);
    const corePlan = planAutopilotTick(tmpRoot, { goal: 'goal-alpha', hygieneOk: true, epic7DoneInCycle: 25 });
    assert.equal(corePlan.action.type, 'trigger_core_cycle');

    // Below volume with backlog -> slice_next_wave
    const slicePlan = planAutopilotTick(tmpRoot, { goal: 'goal-alpha', hygieneOk: true, epic7DoneInCycle: 0 });
    assert.equal(slicePlan.action.type, 'slice_next_wave');

    // Reset state
    const resetRes = resetAutopilotState(tmpRoot, { goal: 'goal-alpha' });
    assert.equal(resetRes.state, 'idle');
    assert.equal(resetRes.counters.cardsExecuted, 0);

    console.log('forma-autopilot selftest: ok');
    return 0;
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

function parseCli(argv) {
  const out = {
    goal: null,
    maxWaves: null,
    maxCards: null,
    mode: 'plan',
    dryRun: false,
    root: null,
    json: false,
    selftest: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--goal' && argv[i + 1]) out.goal = argv[++i];
    else if (a === '--max-waves' && argv[i + 1]) out.maxWaves = parseInt(argv[++i], 10);
    else if (a === '--max-cards' && argv[i + 1]) out.maxCards = parseInt(argv[++i], 10);
    else if (a === '--root' && argv[i + 1]) out.root = argv[++i];
    else if (a === '--plan') out.mode = 'plan';
    else if (a === '--step') out.mode = 'step';
    else if (a === '--status') out.mode = 'status';
    else if (a === '--reset') out.mode = 'reset';
    else if (a === '--dry-run' || a === '--dry') out.dryRun = true;
    else if (a === '--json') out.json = true;
    else if (a === '--self-test' || a === '--selftest') out.selftest = true;
    else if (a === '--help' || a === '-h') out.help = true;
  }
  return out;
}

function printHelp() {
  console.log([
    'forma-autopilot.cjs - autonomous multi-wave clock engine',
    '',
    'Usage:',
    '  node .forma/scripts/forma-autopilot.cjs [--goal <label>] [--max-waves <N>] [--max-cards <M>]',
    '    [--plan | --step | --status | --reset] [--dry-run] [--root <dir>] [--json]',
    '  node .forma/scripts/forma-autopilot.cjs --self-test',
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
  const root = path.resolve(args.root || resolveDefaultRoot());
  let out;
  if (args.mode === 'status') {
    out = loadAutopilotState(root);
  } else if (args.mode === 'reset') {
    out = resetAutopilotState(root, {
      goal: args.goal,
      maxWaves: args.maxWaves !== null ? args.maxWaves : undefined,
      maxCards: args.maxCards !== null ? args.maxCards : undefined,
    });
  } else if (args.mode === 'step' && !args.dryRun) {
    out = stepAutopilot(root, {
      goal: args.goal,
      maxWaves: args.maxWaves !== null ? args.maxWaves : undefined,
      maxCards: args.maxCards !== null ? args.maxCards : undefined,
      dryRun: args.dryRun,
    });
  } else {
    out = planAutopilotTick(root, {
      goal: args.goal,
      maxWaves: args.maxWaves !== null ? args.maxWaves : undefined,
      maxCards: args.maxCards !== null ? args.maxCards : undefined,
    });
  }

  if (args.json) {
    console.log(JSON.stringify(out, null, 2));
  } else if (out.stopTrigger) {
    console.log(`forma-autopilot: ${out.state} [${out.stopTrigger.trigger}] card=${out.stopTrigger.cardId || '-'} -- ${out.stopTrigger.reason}`);
  } else if (out.action) {
    console.log(`forma-autopilot: ${out.state} -> ${out.action.type} [${out.action.board}/${out.action.owner}] cards=${out.action.cards.length} -- ${out.action.reason}`);
  } else {
    console.log(JSON.stringify(out, null, 2));
  }
  process.exit(0);
}

module.exports = {
  DEFAULT_LIMITS,
  evaluateStopTriggers,
  planAutopilotTick,
  stepAutopilot,
  loadAutopilotState,
  saveAutopilotState,
  resetAutopilotState,
};
