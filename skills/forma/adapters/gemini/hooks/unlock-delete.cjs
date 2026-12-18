#!/usr/bin/env node
'use strict';

/**
 * PreInvocation / UserPrompt hook for Antigravity:
 * Detects the human's code phrase (a Cyrillic literal, held as \u escapes below; named in AGENTS.md section 2)
 * from the newest user message only, and sets the single-use unlock marker (.forma/.delete-unlock).
 * Consumed turn keys are recorded in .agents/.state/unlock-ledger.json so the same turn never replays.
 *
 * Module: require('./unlock-delete.cjs') ->
 *   { evaluate, findLatestUserTurn, buildTurnKey, loadLedger, saveLedger, LEDGER_REL, UNLOCK_PHRASE_RE }
 * Part of the core: carries no project traces (prohibition 16). ASCII only (prohibition 19).
 */

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const UNLOCK_PHRASE_RE = /\u041e\u0442\u043a\u043b\u044e\u0447\u0438 \u0441\u0435\u043d\u0441\u043e\u0440\u0438\u043a\u0443/i;
const LEDGER_REL = path.join('.agents', '.state', 'unlock-ledger.json');
const MAX_LEDGER_ENTRIES = 500;

function resolveUnlockDeletion(root) {
  const candidates = [
    path.join(root, '.forma', 'rules', 'guard-delete.cjs'),
    path.resolve(__dirname, '../../.forma/rules/guard-delete.cjs'),
    path.resolve(__dirname, '../../../core/rules/guard-delete.cjs'),
    path.resolve(__dirname, '../../core/rules/guard-delete.cjs'),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        const mod = require(candidate);
        if (mod && typeof mod.unlockDeletion === 'function') return mod.unlockDeletion;
      }
    } catch { /* try next candidate */ }
  }
  throw new Error('guard-delete.cjs with unlockDeletion export not found');
}

function ledgerPath(root) {
  return path.join(root, LEDGER_REL);
}

function loadLedger(root) {
  const file = ledgerPath(root);
  try {
    if (!fs.existsSync(file)) return { consumed: {} };
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (parsed && typeof parsed === 'object' && parsed.consumed && typeof parsed.consumed === 'object' && !Array.isArray(parsed.consumed)) {
      return { consumed: parsed.consumed };
    }
  } catch { /* treat unreadable ledger as empty */ }
  return { consumed: {} };
}

function pruneLedger(consumed) {
  const entries = Object.entries(consumed);
  if (entries.length <= MAX_LEDGER_ENTRIES) return consumed;
  entries.sort((a, b) => String(a[1] || '').localeCompare(String(b[1] || '')));
  const kept = {};
  for (const [k, v] of entries.slice(entries.length - MAX_LEDGER_ENTRIES)) {
    kept[k] = v;
  }
  return kept;
}

function saveLedger(root, ledger) {
  const file = ledgerPath(root);
  const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true });
  const data = JSON.stringify({ consumed: pruneLedger(ledger.consumed || {}) }, null, 2) + '\n';
  const tmp = file + '.tmp.' + process.pid;
  try {
    fs.writeFileSync(tmp, data, 'utf8');
    fs.renameSync(tmp, file);
  } catch {
    try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch { /* ignore cleanup error */ }
    fs.writeFileSync(file, data, 'utf8');
  }
}

function buildTurnKey(obj, text, fallbackConversationId) {
  const rec = obj && typeof obj === 'object' ? obj : {};
  const convId = String(rec.conversationId || rec.conversation_id || fallbackConversationId || '').trim();
  const hasStep = rec.step_index != null || rec.stepIndex != null;
  const step = hasStep ? String(rec.step_index != null ? rec.step_index : rec.stepIndex) : '';
  if (convId && step !== '') {
    return convId + ':' + step;
  }
  const ts = String(rec.created_at || rec.timestamp || rec.time || '');
  const hash = crypto
    .createHash('sha256')
    .update(convId + '|' + step + '|' + ts + '|' + String(text || ''), 'utf8')
    .digest('hex');
  return 'sha256:' + hash;
}

/**
 * Return only the single newest USER_EXPLICIT / USER_INPUT entry in transcript.jsonl,
 * or null if none exists or the file cannot be read.
 */
function findLatestUserTurn(transcriptPath, fallbackConversationId) {
  if (!transcriptPath || !fs.existsSync(transcriptPath)) return null;
  let content = '';
  try {
    content = fs.readFileSync(transcriptPath, 'utf8');
  } catch {
    return null;
  }
  const lines = content.split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const line = lines[i].trim();
    if (!line) continue;
    let obj = null;
    try {
      obj = JSON.parse(line);
    } catch {
      continue;
    }
    if (!obj || typeof obj !== 'object') continue;
    if (obj.source === 'USER_EXPLICIT' || obj.type === 'USER_INPUT') {
      const text = typeof obj.content === 'string'
        ? obj.content
        : (typeof obj.text === 'string' ? obj.text : '');
      return {
        key: buildTurnKey(obj, text, fallbackConversationId),
        text,
      };
    }
  }
  return null;
}

function newestUserTurn(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const directParts = [];
  if (typeof p.prompt === 'string' && p.prompt.trim()) directParts.push(p.prompt);
  if (typeof p.userPrompt === 'string' && p.userPrompt.trim()) directParts.push(p.userPrompt);
  if (directParts.length > 0) {
    const text = directParts.join('\n');
    return { key: buildTurnKey(p, text, ''), text };
  }
  const convId = p.conversationId || p.conversation_id || '';
  if (typeof p.transcriptPath === 'string' && p.transcriptPath) {
    return findLatestUserTurn(p.transcriptPath, convId);
  }
  return null;
}

/**
 * Evaluate a PreInvocation payload in-process (callable from forma-hook.cjs or CLI main).
 * Never replays an already-consumed turn key. Always returns { injectSteps: [] }.
 */
function evaluate(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const root = Array.isArray(p.workspacePaths) && p.workspacePaths.length > 0 && p.workspacePaths[0]
    ? path.resolve(String(p.workspacePaths[0]))
    : process.cwd();

  const turn = newestUserTurn(p);
  if (!turn || !turn.text || !UNLOCK_PHRASE_RE.test(turn.text)) {
    return { injectSteps: [] };
  }

  const ledger = loadLedger(root);
  if (Object.prototype.hasOwnProperty.call(ledger.consumed, turn.key)) {
    return { injectSteps: [] };
  }

  ledger.consumed[turn.key] = new Date().toISOString();
  saveLedger(root, ledger);

  const unlockDeletion = resolveUnlockDeletion(root);
  unlockDeletion(root);
  return { injectSteps: [] };
}

function main() {
  let inputData = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    inputData += chunk;
  });

  process.stdin.on('end', () => {
    let result = { injectSteps: [] };
    try {
      if (inputData.trim()) {
        const payload = JSON.parse(inputData);
        result = evaluate(payload);
      }
    } catch (err) {
      process.stderr.write('[unlock-delete error] ' + err.message + '\n');
      result = { injectSteps: [] };
    }
    // PreInvocation expects JSON output, e.g. { injectSteps: [] }
    process.stdout.write(JSON.stringify(result) + '\n');
  });
}

module.exports = {
  evaluate,
  findLatestUserTurn,
  buildTurnKey,
  loadLedger,
  saveLedger,
  LEDGER_REL,
  UNLOCK_PHRASE_RE,
};

if (require.main === module) main();
