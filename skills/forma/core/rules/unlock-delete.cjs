#!/usr/bin/env node
'use strict';

/**
 * unlock-delete.cjs - Shared core rule for detecting the human's one-time unlock code phrase
 * (AGENTS.md section 2; Cyrillic literal held as \u escapes below).
 *
 * Combines:
 *   - Strict word-boundary phrase matcher (rejects prefixed look-alikes).
 *   - Replay-safe turn ledger keyed by conversationId:step_index (or SHA-256 fallback)
 *     so the same transcript turn never unlocks deletion twice.
 *   - Configurable per-engine marker and ledger paths.
 *
 * ASCII only (prohibition 19). Zero project traces (prohibition 16).
 */

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

// No Cyrillic or Latin letter may stand right before the verb: the look-alike does not fire.
const UNLOCK_PHRASE_RE = /(^|[^\u0410-\u044f\u0401\u0451A-Za-z])[\u041e\u043e]\u0442\u043a\u043b\u044e\u0447\u0438 \u0441\u0435\u043d\u0441\u043e\u0440\u0438\u043a\u0443/;
const DEFAULT_LEDGER_REL = path.join('.forma', '.state', 'unlock-ledger.json');
const MAX_LEDGER_ENTRIES = 500;

const ENGINE_DEFAULTS = {
  gemini: {
    markerRel: null,
    ledgerRel: path.join('.agents', '.state', 'unlock-ledger.json'),
  },
  zcode: {
    markerRel: path.join('.zcode', '.state', '.delete-unlock'),
    ledgerRel: path.join('.zcode', '.state', 'unlock-ledger.json'),
  },
  qoder: {
    markerRel: null,
    ledgerRel: path.join('.qoder', '.state', 'unlock-ledger.json'),
  },
  claude: {
    markerRel: path.join('.claude', 'hooks', '.delete-unlock'),
    ledgerRel: path.join('.claude', '.state', 'unlock-ledger.json'),
  },
  opencode: {
    markerRel: null,
    ledgerRel: path.join('.opencode', '.state', 'unlock-ledger.json'),
  },
};

function matchesPhrase(text) {
  return UNLOCK_PHRASE_RE.test(String(text || ''));
}

function resolveDefaults(engine) {
  const key = String(engine || '').toLowerCase().trim();
  return ENGINE_DEFAULTS[key] || { markerRel: null, ledgerRel: DEFAULT_LEDGER_REL };
}

function resolveUnlockDeletion(root) {
  const candidates = [
    path.join(__dirname, 'guard-delete.cjs'),
    path.join(root, '.forma', 'rules', 'guard-delete.cjs'),
    path.resolve(__dirname, '../../../core/rules/guard-delete.cjs'),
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

function ledgerPath(root, ledgerRel) {
  return path.join(root, ledgerRel || DEFAULT_LEDGER_REL);
}

function loadLedger(root, ledgerRel) {
  const file = ledgerPath(root, ledgerRel);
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

function saveLedger(root, ledger, ledgerRel) {
  const file = ledgerPath(root, ledgerRel);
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
  const convId = String(rec.conversationId || rec.conversation_id || rec.session_id || fallbackConversationId || '').trim();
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
  const convId = p.conversationId || p.conversation_id || p.session_id || '';
  const tx = p.transcriptPath || p.transcript_path || '';
  if (typeof tx === 'string' && tx) {
    return findLatestUserTurn(tx, convId);
  }
  return null;
}

/**
 * Evaluate a UserPromptSubmit / PreInvocation payload.
 * Never replays an already-consumed turn key. Returns { unlocked, markerPath?, injectSteps: [] }.
 */
function evaluate(payload, opts) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const options = opts && typeof opts === 'object' ? opts : {};
  const defaults = resolveDefaults(options.engine);

  const root = options.root
    ? path.resolve(String(options.root))
    : (Array.isArray(p.workspacePaths) && p.workspacePaths.length > 0 && p.workspacePaths[0]
      ? path.resolve(String(p.workspacePaths[0]))
      : (p.cwd ? path.resolve(String(p.cwd)) : process.cwd()));

  const markerRel = options.markerRel !== undefined ? options.markerRel : defaults.markerRel;
  const ledgerRel = options.ledgerRel !== undefined ? options.ledgerRel : defaults.ledgerRel;

  const turn = newestUserTurn(p);
  if (!turn || !turn.text || !matchesPhrase(turn.text)) {
    return { unlocked: false, injectSteps: [] };
  }

  // Only replay-guard when turn carries an explicit conversation/step identity or timestamp,
  // or when transcript-derived. Direct bare prompt without conversationId/step/timestamp
  // allows intentional repeated manual invocation across separate prompts.
  const useLedger = options.skipLedger !== true && (
    turn.key.includes(':') && !turn.key.startsWith('sha256:')
      ? true
      : Boolean(p.transcriptPath || p.transcript_path || p.created_at || p.timestamp || p.time)
  );

  if (useLedger) {
    const ledger = loadLedger(root, ledgerRel);
    if (Object.prototype.hasOwnProperty.call(ledger.consumed, turn.key)) {
      return { unlocked: false, replayed: true, injectSteps: [] };
    }
    ledger.consumed[turn.key] = new Date().toISOString();
    saveLedger(root, ledger, ledgerRel);
  }

  const unlockDeletion = resolveUnlockDeletion(root);
  const markerPath = unlockDeletion(root, markerRel || undefined);
  return { unlocked: true, markerPath, injectSteps: [] };
}

function selftest() {
  const cases = [
    ['the phrase alone', '\u041e\u0442\u043a\u043b\u044e\u0447\u0438 \u0441\u0435\u043d\u0441\u043e\u0440\u0438\u043a\u0443', true],
    ['the phrase after punctuation', 'ok. \u041e\u0442\u043a\u043b\u044e\u0447\u0438 \u0441\u0435\u043d\u0441\u043e\u0440\u0438\u043a\u0443', true],
    ['the phrase inside a sentence', '\u041f\u043e\u0436\u0430\u043b\u0443\u0439\u0441\u0442\u0430: \u041e\u0442\u043a\u043b\u044e\u0447\u0438 \u0441\u0435\u043d\u0441\u043e\u0440\u0438\u043a\u0443 \u0438 \u0443\u0434\u0430\u043b\u0438', true],
    ['the phrase lowercase', '\u043e\u0442\u043a\u043b\u044e\u0447\u0438 \u0441\u0435\u043d\u0441\u043e\u0440\u0438\u043a\u0443', true],
    ['the verb with a Cyrillic letter before it', '\u043d\u0435\u043e\u0442\u043a\u043b\u044e\u0447\u0438 \u0441\u0435\u043d\u0441\u043e\u0440\u0438\u043a\u0443', false],
    ['the noun alone', '\u043e\u0442\u043a\u043b\u044e\u0447\u0438 \u0441\u0435\u043d\u0441\u043e\u0440\u0438\u043a', false],
    ['the English words', 'disable sensory', false],
  ];
  let failed = 0;
  for (const [name, text, expected] of cases) {
    if (matchesPhrase(text) !== expected) {
      process.stderr.write('unlock-delete selftest: ' + name + ' expected ' + expected + '\n');
      failed += 1;
    }
  }
  const key = buildTurnKey({ conversationId: 'conv-1', step_index: 7 }, 'hi', '');
  if (key !== 'conv-1:7') {
    process.stderr.write('unlock-delete selftest: buildTurnKey mismatch: ' + key + '\n');
    failed += 1;
  }
  if (failed) process.exit(1);
  process.stdout.write('unlock-delete selftest: ok\n');
}

function parseArg(args, flag) {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : null;
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--selftest')) {
    selftest();
    return;
  }
  const engine = parseArg(args, '--engine') || '';
  const markerRel = parseArg(args, '--marker');
  const ledgerRel = parseArg(args, '--ledger');

  let inputData = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => { inputData += chunk; });
  process.stdin.on('end', () => {
    let result = { injectSteps: [] };
    try {
      if (inputData.trim()) {
        const payload = JSON.parse(inputData);
        const opts = { engine };
        if (markerRel) opts.markerRel = markerRel;
        if (ledgerRel) opts.ledgerRel = ledgerRel;
        result = evaluate(payload, opts);
      }
    } catch (err) {
      process.stderr.write('[unlock-delete error] ' + err.message + '\n');
      result = { injectSteps: [] };
    }
    if (engine === 'gemini') {
      process.stdout.write(JSON.stringify({ injectSteps: result.injectSteps || [] }) + '\n');
    }
  });
}

module.exports = {
  evaluate,
  matchesPhrase,
  findLatestUserTurn,
  buildTurnKey,
  loadLedger,
  saveLedger,
  pruneLedger,
  resolveDefaults,
  selftest,
  LEDGER_REL: DEFAULT_LEDGER_REL,
  UNLOCK_PHRASE_RE,
  ENGINE_DEFAULTS,
};

if (require.main === module) main();
