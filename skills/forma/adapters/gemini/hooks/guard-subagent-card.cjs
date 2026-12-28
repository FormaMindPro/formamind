#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

/**
 * PreToolUse hook for Antigravity:
 * Intercepts invoke_subagent:
 *  1. Verifies that the call names a card (card-NNN) per AGENTS.md section 6.
 *  2. When the workspace has .devtool/features/, verifies that card-NNN exists as an
 *     active card (not missing and not already in done/, except when TypeName/Role is Core).
 *  3. When TypeName or Role is one of the 4 delegated nodes (Spec, Kit, Run, Core, or run-*),
 *     verifies that the first non-empty line of Prompt is one of the 4 lawful position markers
 *     (AGENTS.md section 4) via .forma/rules/guard-route-transition.cjs::checkPositionMarker.
 *  4. Warns on stderr if a Run role does not follow the catalog convention.
 *
 * Exports evaluate(payload) for in-process callers (e.g. forma-hook.cjs) and supports
 * CLI stdin -> stdout ({ decision: "deny" | "allow", reason?: string }).
 * Part of the core: carries no project traces (prohibition 16). ASCII only (prohibition 19).
 */

const DELEGATED_NODE_RE = /^(?:spec|kit|run|core)(?:[._-\s]|$)/i;
const CORE_NODE_RE = /^core(?:[._-\s]|$)/i;
const RUN_NODE_RE = /^run(?:[._-\s]|$)/i;
const FALLBACK_MARKERS = ['holding course', 'counting cost', 'assembling', 'preserving'];

/** Message from the core dictionary by its English key, fixed ru language; English fallback when absent. */
function msg(code, params, fallback) {
  try {
    return require('../../.forma/i18n/index.cjs').message(code, params, 'ru');
  } catch {
    return fallback;
  }
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function resolveRoot(payload) {
  if (payload && Array.isArray(payload.workspacePaths) && payload.workspacePaths.length > 0 && payload.workspacePaths[0]) {
    return path.resolve(String(payload.workspacePaths[0]));
  }
  return path.resolve(process.cwd());
}

/** Load checkPositionMarker and POSITION_MARKERS from guard-route-transition.cjs (with safe fallback). */
function loadRouteTransition(root) {
  const candidates = [
    root ? path.resolve(root, '.forma/rules/guard-route-transition.cjs') : null,
    root ? path.resolve(root, '.forma/protocol/skills/forma/core/rules/guard-route-transition.cjs') : null,
    path.resolve(__dirname, '../../.forma/rules/guard-route-transition.cjs'),
    path.resolve(__dirname, '../../.forma/protocol/skills/forma/core/rules/guard-route-transition.cjs'),
    path.resolve(__dirname, '../../../core/rules/guard-route-transition.cjs'),
    path.resolve(process.cwd(), '.forma/rules/guard-route-transition.cjs'),
    path.resolve(process.cwd(), '.forma/protocol/skills/forma/core/rules/guard-route-transition.cjs'),
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      try {
        const mod = require(candidate);
        if (mod && typeof mod.checkPositionMarker === 'function') return mod;
      } catch { /* try next candidate */ }
    }
  }

  return {
    POSITION_MARKERS: FALLBACK_MARKERS,
    checkPositionMarker(prompt) {
      const first = String(prompt || '').split('\n')[0].trim();
      if (FALLBACK_MARKERS.includes(first)) return { ok: true, marker: first };
      return {
        ok: false,
        reason: 'the first line is not a position marker: expected one of ' + FALLBACK_MARKERS.join('|'),
      };
    },
  };
}

/** Load guard-triggers.cjs from workspace or protocol clone (safe null fallback). */
function loadGuardTriggers(root) {
  const candidates = [
    root ? path.resolve(root, '.forma/rules/guard-triggers.cjs') : null,
    root ? path.resolve(root, '.forma/protocol/skills/forma/core/rules/guard-triggers.cjs') : null,
    path.resolve(__dirname, '../../.forma/rules/guard-triggers.cjs'),
    path.resolve(__dirname, '../../.forma/protocol/skills/forma/core/rules/guard-triggers.cjs'),
    path.resolve(__dirname, '../../../core/rules/guard-triggers.cjs'),
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      try {
        const mod = require(candidate);
        if (mod && typeof mod.evaluateHelperTrigger === 'function') return mod;
      } catch { /* try next candidate */ }
    }
  }
  return null;
}

/** True when TypeName or Role identifies one of the 4 delegated nodes (Spec, Kit, Run, Core, or run-*). */
function isDelegatedNode(typeName, role) {
  const t = String(typeName || '').trim();
  const r = String(role || '').trim();
  return DELEGATED_NODE_RE.test(t) || DELEGATED_NODE_RE.test(r);
}

/** True when TypeName or Role identifies the Core node. */
function isCoreNode(typeName, role) {
  const t = String(typeName || '').trim();
  const r = String(role || '').trim();
  return CORE_NODE_RE.test(t) || CORE_NODE_RE.test(r);
}

/**
 * Inspect .devtool/features/ under root for cardCode (e.g. "card-12").
 * Returns:
 *   "no-board" when .devtool/features/ does not exist in root,
 *   "active"   when card-NNN*.md exists directly in .devtool/features/,
 *   "done"     when card-NNN*.md exists only in .devtool/features/done/,
 *   "missing"  when card-NNN*.md is not found in either place.
 */
function findCardStatus(root, cardCode) {
  const featuresDir = path.join(root, '.devtool', 'features');
  if (!fs.existsSync(featuresDir)) return 'no-board';

  const re = new RegExp('^' + escapeRegExp(cardCode) + '(?:-.*)?\\.md$', 'i');

  try {
    const entries = fs.readdirSync(featuresDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isFile() && re.test(entry.name)) return 'active';
    }
  } catch {
    return 'no-board';
  }

  const doneDir = path.join(featuresDir, 'done');
  try {
    if (fs.existsSync(doneDir)) {
      const doneEntries = fs.readdirSync(doneDir, { withFileTypes: true });
      for (const entry of doneEntries) {
        if (entry.isFile() && re.test(entry.name)) return 'done';
      }
    }
  } catch { /* ignore unreadable done dir */ }

  return 'missing';
}

/** Run role names read dynamically from the on-disk catalogs. */
function catalogRoleNames(rootOverride) {
  const dirs = [
    path.resolve(__dirname, '../plugins/forma/agents/run'),
    path.resolve(__dirname, '../agents/run'),
  ];
  let root = rootOverride ? path.resolve(rootOverride) : path.resolve(__dirname, '../..');
  if (!rootOverride) {
    let cursor = __dirname;
    for (let i = 0; i < 10; i += 1) {
      if (fs.existsSync(path.join(cursor, 'project', 'extensions'))) { root = cursor; break; }
      const parent = path.dirname(cursor);
      if (parent === cursor) break;
      cursor = parent;
    }
  }
  const extRoot = path.join(root, 'project', 'extensions');
  try {
    for (const first of fs.readdirSync(extRoot, { withFileTypes: true })) {
      if (!first.isDirectory()) continue;
      dirs.push(path.join(extRoot, first.name, 'agents', 'run'));
      try {
        for (const second of fs.readdirSync(path.join(extRoot, first.name), { withFileTypes: true })) {
          if (second.isDirectory()) dirs.push(path.join(extRoot, first.name, second.name, 'agents', 'run'));
        }
      } catch { /* an unreadable extensions bucket is skipped */ }
    }
  } catch { /* no extensions folder: the hook-relative catalogs still apply */ }
  const names = new Set();
  for (const dir of dirs) {
    try {
      for (const file of fs.readdirSync(dir)) {
        if (file.toLowerCase().endsWith('.md')) names.add(file.slice(0, -3).toLowerCase());
      }
    } catch { /* catalog absent: the run- prefix check in the caller still applies */ }
  }
  return [...names];
}

/** Extract toolName and toolArgs from either Antigravity or Claude hook payload shape. */
function normalizePayload(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const toolCall = p.toolCall && typeof p.toolCall === 'object' ? p.toolCall : {};
  const toolName = String(toolCall.name || p.tool_name || p.toolName || '');
  const toolArgs = toolCall.args && typeof toolCall.args === 'object'
    ? toolCall.args
    : (p.tool_input && typeof p.tool_input === 'object' ? p.tool_input : {});
  return { toolName, toolArgs };
}

/** Extract session/conversation ID from hook payload when provided by the host engine. */
function extractSessionId(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const raw = p.conversationId || p.conversation_id || p.sessionId || p.session_id || '';
  const safe = String(raw).trim().replace(/[^a-zA-Z0-9_-]/g, '');
  return safe ? safe.slice(0, 128) : '';
}

function sessionCardPath(root, sessionId) {
  return path.join(root, '.agents', '.state', 'session-' + sessionId + '.card');
}

/** Read a bound card-NNN for the given session when it is still active (or no board exists). */
function readSessionCard(root, sessionId) {
  if (!sessionId) return '';
  const file = sessionCardPath(root, sessionId);
  try {
    if (!fs.existsSync(file)) return '';
    const raw = fs.readFileSync(file, 'utf8').trim();
    if (!raw) return '';
    let candidate = raw;
    if (raw.startsWith('{')) {
      const parsed = JSON.parse(raw);
      candidate = parsed && parsed.card ? String(parsed.card) : '';
    }
    const m = candidate.match(/\b(card-\d{1,4})\b/i);
    if (!m) return '';
    const cardCode = m[1].toLowerCase();
    const status = findCardStatus(root, cardCode);
    if (status === 'active' || status === 'no-board') return cardCode;
    return '';
  } catch {
    return '';
  }
}

/** Persist an active card-NNN binding for the given session. */
function writeSessionCard(root, sessionId, cardCode) {
  if (!sessionId || !cardCode) return false;
  const safe = String(sessionId).trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const m = String(cardCode).match(/\b(card-\d{1,4})\b/i);
  if (!safe || !m) return false;
  const code = m[1].toLowerCase();
  const dir = path.join(root, '.agents', '.state');
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      sessionCardPath(root, safe),
      JSON.stringify({ card: code, updatedAt: new Date().toISOString() }) + '\n',
      'utf8'
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Evaluate one PreToolUse payload.
 * Returns { decision: "allow" } or { decision: "deny", reason: string }.
 */
function evaluate(payload) {
  const { toolName, toolArgs } = normalizePayload(payload);
  if (toolName !== 'invoke_subagent') {
    return { decision: 'allow' };
  }

  const prompt = String(toolArgs.Prompt || '');
  const role = String(toolArgs.Role || '');
  const typeName = String(toolArgs.TypeName || '');
  const root = resolveRoot(payload);
  const sessionId = extractSessionId(payload);

  // 1. Use explicit card-NNN from Prompt/Role, or inherit the active card bound to this session.
  const cardMatch = (prompt + ' ' + role).match(/\b(card-\d{1,4})\b/i);
  let cardCode = cardMatch ? cardMatch[1].toLowerCase() : '';
  const fromSession = !cardCode && sessionId ? readSessionCard(root, sessionId) : '';
  if (fromSession) {
    cardCode = fromSession;
  }

  if (!cardCode) {
    return {
      decision: 'deny',
      reason: msg('hook.subagent_no_card', {},
        'Blocked invoke_subagent (AGENTS.md section 6): this new session has no active card bound yet. Immediately open an interactive dialog using the ask_question tool offering to create a task card (card-NNN) and confirm its title/route (e.g. Epic 9 Intent). After confirmation, create the card in .devtool/features/, bind it to the current session (node .agents/hooks/guard-subagent-card.cjs --bind <conversationId> card-NNN), report "Task created: Card-NNN Title" to the user, and retry invoke_subagent. Once bound, subsequent calls in this active session are allowed without blocking.'),
    };
  }

  const isCore = isCoreNode(typeName, role);

  // 2. When .devtool/features/ exists, verify card-NNN exists as an active card (Core may also read done/)
  const cardStatus = findCardStatus(root, cardCode);
  if (cardStatus === 'missing') {
    return {
      decision: 'deny',
      reason: 'Blocked invoke_subagent (AGENTS.md section 6): card "' + cardCode
        + '" does not exist in .devtool/features/. Open or verify the card before invoking a subagent.',
    };
  }
  if (cardStatus === 'done' && !isCore) {
    return {
      decision: 'deny',
      reason: 'Blocked invoke_subagent (AGENTS.md section 6): card "' + cardCode
        + '" is already closed in .devtool/features/done/. Only Core may reference a done card when closing a cycle.',
    };
  }

  // Bind valid explicit active card to this working session so subsequent calls are not blocked.
  if (cardMatch && sessionId && (cardStatus === 'active' || cardStatus === 'no-board')) {
    writeSessionCard(root, sessionId, cardCode);
  }

  // 3. Delegated nodes (Spec, Kit, Run, Core, or run-*) require a lawful position marker on the first non-empty line
  if (isDelegatedNode(typeName, role)) {
    const routeMod = loadRouteTransition(root);
    const firstNonEmpty = prompt.split(/\r?\n/).find((line) => line.trim() !== '') || '';
    const markerCheck = routeMod.checkPositionMarker(firstNonEmpty);
    if (!markerCheck || !markerCheck.ok) {
      const valid = (routeMod.POSITION_MARKERS || FALLBACK_MARKERS).join(', ');
      return {
        decision: 'deny',
        reason: 'Blocked invoke_subagent (AGENTS.md section 4): the first non-empty line of Prompt for delegated node "'
          + (typeName || role) + '" must be one of the 4 position markers: ' + valid + '.',
      };
    }
  }

  // 4. A Run role should follow the catalog convention (warning on stderr)
  if (RUN_NODE_RE.test(typeName.trim()) || RUN_NODE_RE.test(role.trim())) {
    const knownRunRoles = catalogRoleNames(root);
    const isCatalog = knownRunRoles.some((r) => role.toLowerCase().includes(r) || typeName.toLowerCase().includes(r));
    if (!isCatalog && !role.toLowerCase().startsWith('run-')) {
      process.stderr.write(msg('hook.subagent_role_uncataloged', { role },
        `[guard-subagent-card warning] Role "${role}" does not follow the catalog .agents/plugins/forma/agents/run/ (expected: run-site-php, run-image, etc.).`) + '\n');
    }
  }

  // 5. Helper trigger gate (v0.0.98): Broker, Describer, Archivist, Executor require an active trigger event.
  //    Rollout default is `warn` (stderr notice); FORMA_TRIGGERS_MODE=enforce denies without a trigger.
  const triggerMod = loadGuardTriggers(root);
  if (triggerMod) {
    const helper = triggerMod.normalizeHelper(typeName || role) || triggerMod.normalizeHelper(role);
    if (helper) {
      const trg = triggerMod.evaluateHelperTrigger({
        root,
        helper,
        card: cardCode,
        engine: 'gemini',
      });
      if (trg.decision === 'deny') {
        return {
          decision: 'deny',
          reason: 'Blocked invoke_subagent (guard-triggers): ' + trg.reason,
        };
      }
      if (trg.decision === 'warn') {
        process.stderr.write('[guard-triggers warn] ' + trg.reason + '\n');
      }
    }
  }

  return { decision: 'allow' };
}

function main() {
  const args = process.argv.slice(2);
  if (args[0] === '--bind') {
    const sessionId = args[1] || '';
    const cardCode = args[2] || '';
    const root = args[3] ? path.resolve(args[3]) : path.resolve(process.cwd());
    const ok = writeSessionCard(root, sessionId, cardCode);
    process.stdout.write(JSON.stringify({ ok, sessionId, card: String(cardCode).toLowerCase() }) + '\n');
    process.exit(ok ? 0 : 1);
  }
  let inputData = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    inputData += chunk;
  });
  process.stdin.on('end', () => {
    let decision = { decision: 'allow' };
    try {
      if (inputData.trim()) {
        const payload = JSON.parse(inputData);
        decision = evaluate(payload);
      }
    } catch (err) {
      process.stderr.write(`[guard-subagent-card error] ${err.message}\n`);
    }
    process.stdout.write(JSON.stringify(decision) + '\n');
  });
}

module.exports = {
  evaluate,
  isDelegatedNode,
  isCoreNode,
  findCardStatus,
  catalogRoleNames,
  extractSessionId,
  readSessionCard,
  writeSessionCard,
};

if (require.main === module) main();
