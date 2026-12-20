'use strict';

/**
 * guard-events.cjs - fail-safe append-only telemetry logger for guard decisions.
 * Logs ONLY sanitized metadata: { ts, engine, guard_id, action, card, reason_code }.
 * Never logs command bodies, file contents, env values, or tokens (prohibition 15).
 * ASCII only (prohibition 19). Clean zone: no project traces (prohibition 16).
 */

const fs = require('fs');
const path = require('path');

const EVENTS_REL = path.join('.forma', 'living', 'guard-events.jsonl');
const ROTATED_REL = path.join('.forma', 'living', 'guard-events.jsonl.1');
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_RECENT = 20;
const MAX_TOKEN_LEN = 48;

const ALLOWED_ACTIONS = new Set(['block', 'deny', 'warn', 'allow']);
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const SECRET_PREFIX_RX = /^(sk-|sk_|pk_|ghp_|gho_|ghs_|ghu_|github_pat_|aiza|akia|asia|xox[baprs]-|eyj|bearer)/i;
const HEX_BLOB_RX = /^[a-f0-9]{24,}$/i;

function resolveRoot(root) {
  if (root === undefined) return process.cwd();
  if (typeof root !== 'string' || !root.trim() || root.includes('\0')) return null;
  return root;
}

function isSecretLike(s) {
  return SECRET_PREFIX_RX.test(s) || HEX_BLOB_RX.test(s);
}

function sanitizeToken(value, fallback, maxLen = MAX_TOKEN_LEN, allowColon = false) {
  if (typeof value !== 'string') return fallback;
  const s = value.trim().toLowerCase();
  if (!s || s.length > maxLen) return fallback;
  const rx = allowColon ? /^[a-z0-9._:-]+$/ : /^[a-z0-9._-]+$/;
  if (!rx.test(s)) return fallback;
  if (UNSAFE_KEYS.has(s) || isSecretLike(s)) return fallback;
  return s;
}

function sanitizeAction(value) {
  if (typeof value !== 'string') return 'unknown';
  const s = value.trim().toLowerCase();
  return ALLOWED_ACTIONS.has(s) ? s : 'unknown';
}

function sanitizeCard(value) {
  if (typeof value !== 'string') return null;
  const s = value.trim();
  const m = /^card-(\d{1,8})$/i.exec(s);
  return m ? 'card-' + m[1] : null;
}

function sanitizeTimestamp(value) {
  if (typeof value !== 'string') return null;
  const s = value.trim();
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(s) ? s : null;
}

function rotateIfNeeded(eventsPath, rotatedPath) {
  try {
    const st = fs.statSync(eventsPath);
    if (st.size > MAX_FILE_BYTES) {
      try {
        fs.unlinkSync(rotatedPath);
      } catch {}
      fs.renameSync(eventsPath, rotatedPath);
    }
  } catch {}
}

/**
 * Best-effort append of one sanitized guard telemetry event.
 * Never throws. Returns true if appended, false otherwise.
 */
function logGuardEvent(opts) {
  try {
    if (!opts || typeof opts !== 'object') return false;
    const root = resolveRoot(opts.root);
    if (!root) return false;

    const event = {
      ts: new Date().toISOString(),
      engine: sanitizeToken(opts.engine, 'unknown', 32, false),
      guard_id: sanitizeToken(opts.guardId, 'unknown', MAX_TOKEN_LEN, false),
      action: sanitizeAction(opts.action),
      card: sanitizeCard(opts.card),
      reason_code: sanitizeToken(opts.reasonCode, null, MAX_TOKEN_LEN, true),
    };

    const eventsPath = path.join(root, EVENTS_REL);
    const rotatedPath = path.join(root, ROTATED_REL);
    fs.mkdirSync(path.dirname(eventsPath), { recursive: true });
    rotateIfNeeded(eventsPath, rotatedPath);
    fs.appendFileSync(eventsPath, JSON.stringify(event) + '\n', 'utf8');
    return true;
  } catch {
    return false;
  }
}

function inc(map, key) {
  const k = typeof key === 'string' && key && !UNSAFE_KEYS.has(key) ? key : 'unknown';
  map[k] = (map[k] || 0) + 1;
}

/**
 * Read and aggregate guard events from <root>/.forma/living/guard-events.jsonl.
 * Never throws. Returns { total, byGuard, byEngine, byAction, recent }.
 */
function readGuardSummary(root) {
  const empty = { total: 0, byGuard: {}, byEngine: {}, byAction: {}, recent: [] };
  try {
    const r = resolveRoot(root);
    if (!r) return empty;
    const eventsPath = path.join(r, EVENTS_REL);
    if (!fs.existsSync(eventsPath)) return empty;

    const raw = fs.readFileSync(eventsPath, 'utf8');
    const byGuard = {};
    const byEngine = {};
    const byAction = {};
    const recent = [];
    let total = 0;

    const lines = raw.split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i].trim();
      if (!line) continue;
      let parsed;
      try {
        parsed = JSON.parse(line);
      } catch {
        continue;
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) continue;

      const safe = {
        ts: sanitizeTimestamp(parsed.ts),
        engine: sanitizeToken(parsed.engine, 'unknown', 32, false),
        guard_id: sanitizeToken(parsed.guard_id, 'unknown', MAX_TOKEN_LEN, false),
        action: sanitizeAction(parsed.action),
        card: sanitizeCard(parsed.card),
        reason_code: sanitizeToken(parsed.reason_code, null, MAX_TOKEN_LEN, true),
      };

      total += 1;
      inc(byGuard, safe.guard_id);
      inc(byEngine, safe.engine);
      inc(byAction, safe.action);
      recent.push(safe);
      if (recent.length > MAX_RECENT) {
        recent.shift();
      }
    }

    return { total, byGuard, byEngine, byAction, recent };
  } catch {
    return empty;
  }
}

module.exports = {
  EVENTS_REL,
  MAX_FILE_BYTES,
  MAX_RECENT,
  logGuardEvent,
  readGuardSummary,
};
