#!/usr/bin/env node
'use strict';

/**
 * helper-log.cjs - unified append-only JSONL logger with tail rotation (500 lines)
 * and secret scrubbing for Forma helpers and node transitions/stops.
 *
 * Streams under <root>/.forma/living/:
 *   - executor-runs.jsonl   (Executor; aliases: Verifier, Extractor)
 *   - plumb-events.jsonl    (Plumb)
 *   - broker-events.jsonl   (Broker)
 *   - describer-runs.jsonl  (Describer)
 *   - node-events.jsonl     (Intent / Spec / Kit / Run / Core events)
 *
 * CLI:
 *   node helper-log.cjs --log <helper> --json '<payload>' [--root <dir>]
 *   node helper-log.cjs --tail <helper> [--limit N] [--root <dir>]
 *   node helper-log.cjs --selftest
 *
 * ASCII-only (prohibition 19); zero project traces (prohibition 16).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('node:assert/strict');

const MAX_LINES = 500;
const MIN_SECRET_LEN = 4;
const TRIVIAL_SECRETS = new Set(['true', 'false', 'null', 'none', 'yes', 'no', 'on', 'off', 'unknown', '0', '1']);

const HELPER_FILES = {
  Executor: 'executor-runs.jsonl',
  Plumb: 'plumb-events.jsonl',
  Broker: 'broker-events.jsonl',
  Describer: 'describer-runs.jsonl',
  Archivist: 'archivist-runs.jsonl',
  Node: 'node-events.jsonl',
};

const HELPER_ALIASES = {
  executor: 'Executor',
  'executor-runs': 'Executor',
  verifier: 'Executor',
  'verifier-runs': 'Executor',
  extractor: 'Executor',
  'extractor-runs': 'Executor',
  'test-executor': 'Executor',
  plumb: 'Plumb',
  'plumb-events': 'Plumb',
  broker: 'Broker',
  'broker-events': 'Broker',
  describer: 'Describer',
  'asset-describer': 'Describer',
  'describer-runs': 'Describer',
  archivist: 'Archivist',
  'archivist-runs': 'Archivist',
  node: 'Node',
  nodes: 'Node',
  'node-events': 'Node',
};

const SECRET_KEY_RE = /^(?:.*_)?(?:api_?key|secret|password|passwd|private_key|access_token|refresh_token|auth_token|authorization)$/i;
const ENV_SECRET_NAME_RE = /(?:API_KEY|SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE_KEY)$/i;
const TOKEN_VALUE_PATTERNS = [
  /\bBearer\s+[A-Za-z0-9._~+/=-]{12,}/g,
  /\bsk-[A-Za-z0-9_-]{12,}/g,
  /\bgh[pousr]_[A-Za-z0-9_]{16,}/g,
  /\bAIza[A-Za-z0-9_-]{20,}/g,
  /\bxox[baprs]-[A-Za-z0-9-]{12,}/g,
];

function findRoot(startDir) {
  let d = path.resolve(startDir || __dirname);
  for (;;) {
    if (fs.existsSync(path.join(d, '.forma', 'living')) || fs.existsSync(path.join(d, '.devtool', 'features'))) {
      return d;
    }
    const parent = path.dirname(d);
    if (parent === d) break;
    d = parent;
  }
  return path.resolve(__dirname, '..', '..');
}

function resolveHelperFile(helperName) {
  const raw = String(helperName || '').trim();
  if (!raw) return null;
  if (HELPER_FILES[raw]) return { id: raw, file: HELPER_FILES[raw] };
  const key = raw.toLowerCase().replace(/\.jsonl$/i, '');
  const canonical = HELPER_ALIASES[key];
  if (!canonical) return null;
  return { id: canonical, file: HELPER_FILES[canonical] };
}

function collectSecrets(root) {
  const secrets = [];
  const seen = new Set();
  const add = (name, val) => {
    if (!name || /^FORMA_(?:RES|ALLOW)_/i.test(name)) return;
    const clean = String(val || '').trim().replace(/^["'`]|["'`]$/g, '');
    if (clean.length < MIN_SECRET_LEN || TRIVIAL_SECRETS.has(clean.toLowerCase())) return;
    if (seen.has(clean)) return;
    seen.add(clean);
    secrets.push({ name, value: clean });
  };
  if (root) {
    try {
      const envPath = path.join(root, '.env');
      if (fs.existsSync(envPath)) {
        const text = fs.readFileSync(envPath, 'utf8');
        for (const line of text.split(/\r?\n/)) {
          const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
          if (!m) continue;
          add(m[1], m[2]);
        }
      }
    } catch { /* ignore */ }
  }
  for (const [k, v] of Object.entries(process.env)) {
    if (!ENV_SECRET_NAME_RE.test(k)) continue;
    add(k, v);
  }
  secrets.sort((a, b) => b.value.length - a.value.length);
  return secrets;
}

function scrubString(str, secrets) {
  let out = String(str);
  for (const s of secrets) {
    if (out.includes(s.value)) {
      out = out.split(s.value).join('[REDACTED]');
    }
  }
  for (const re of TOKEN_VALUE_PATTERNS) {
    out = out.replace(re, '[REDACTED]');
  }
  return out;
}

function sanitizePayload(value, root, _secrets, _seen) {
  const secrets = _secrets || collectSecrets(root);
  const seen = _seen || new WeakSet();
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return scrubString(value, secrets);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizePayload(item, root, secrets, seen));
  }
  if (typeof value === 'object') {
    if (seen.has(value)) return '[Circular]';
    seen.add(value);
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (SECRET_KEY_RE.test(k) && v != null && v !== '') {
        out[k] = '[REDACTED]';
      } else {
        out[k] = sanitizePayload(v, root, secrets, seen);
      }
    }
    return out;
  }
  return String(value);
}

function writeLinesAtomic(filePath, lines) {
  const body = lines.length ? lines.join('\n') + '\n' : '';
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  try {
    fs.writeFileSync(tmp, body, 'utf8');
    fs.renameSync(tmp, filePath);
  } catch {
    try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch { /* ignore */ }
    fs.writeFileSync(filePath, body, 'utf8');
  }
}

function appendJsonlRotated(filePath, record, maxLines = MAX_LINES) {
  const limit = Number.isFinite(maxLines) && maxLines > 0 ? Math.floor(maxLines) : MAX_LINES;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const serialized = JSON.stringify(record);
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, serialized + '\n', 'utf8');
    return { lines: 1, rotated: false };
  }
  let existing = [];
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    existing = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  } catch {
    existing = [];
  }
  if (existing.length < limit) {
    fs.appendFileSync(filePath, serialized + '\n', 'utf8');
    return { lines: existing.length + 1, rotated: false };
  }
  const kept = existing.slice(-(limit - 1));
  kept.push(serialized);
  writeLinesAtomic(filePath, kept);
  return { lines: kept.length, rotated: true };
}

/**
 * Append a helper telemetry record to .forma/living/<stream>.jsonl.
 * @param {string} root
 * @param {string} helperName
 * @param {object} payload
 * @param {object} [opts]
 */
function logHelperRun(root, helperName, payload, opts = {}) {
  const resolvedRoot = path.resolve(root || findRoot());
  const target = resolveHelperFile(helperName);
  if (!target) {
    throw new Error(`helper-log: unknown helper "${helperName}"`);
  }
  const base = payload && typeof payload === 'object' && !Array.isArray(payload)
    ? { ...payload }
    : { message: payload };
  if (!base.ts) base.ts = new Date().toISOString();
  if (target.id !== 'Node' && !base.helper) base.helper = target.id;
  const clean = sanitizePayload(base, resolvedRoot);
  const filePath = path.join(resolvedRoot, '.forma', 'living', target.file);
  const maxLines = opts.maxLines || MAX_LINES;
  const res = appendJsonlRotated(filePath, clean, maxLines);
  if (target.id !== 'Node' && opts.skipTrace !== true) {
    try {
      const tracePath = path.join(__dirname, 'forma-trace.cjs');
      if (fs.existsSync(tracePath)) {
        const ft = require(tracePath);
        if (ft && typeof ft.recordHelperTelemetry === 'function') {
          ft.recordHelperTelemetry(resolvedRoot, target.id, clean);
        }
      }
    } catch { /* fail-open if forma-trace unavailable */ }
  }
  return {
    ok: true,
    helper: target.id,
    file: target.file,
    path: filePath,
    lines: res.lines,
    rotated: res.rotated,
    entry: clean,
  };
}

/**
 * Append a node transition/stop event to .forma/living/node-events.jsonl.
 * @param {string} root
 * @param {object} event
 * @param {object} [opts]
 */
function logNodeEvent(root, event, opts = {}) {
  return logHelperRun(root, 'Node', event, opts);
}

/**
 * Read the last N valid JSONL records from a helper stream.
 * @param {string} root
 * @param {string} helperName
 * @param {object} [opts]
 */
function readHelperRuns(root, helperName, opts = {}) {
  const resolvedRoot = path.resolve(root || findRoot());
  const target = resolveHelperFile(helperName);
  if (!target) {
    throw new Error(`helper-log: unknown helper "${helperName}"`);
  }
  const filePath = path.join(resolvedRoot, '.forma', 'living', target.file);
  if (!fs.existsSync(filePath)) return [];
  let lines = [];
  try {
    lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/).filter((l) => l.trim().length > 0);
  } catch {
    return [];
  }
  const parsed = [];
  for (const line of lines) {
    try {
      const obj = JSON.parse(line);
      if (obj && typeof obj === 'object') parsed.push(obj);
    } catch { /* skip malformed line */ }
  }
  const limit = opts.limit === 0 || opts.limit === Infinity
    ? parsed.length
    : (Number.isFinite(Number(opts.limit)) && Number(opts.limit) > 0 ? Math.floor(Number(opts.limit)) : 50);
  const sliced = parsed.slice(-limit);
  return opts.reverse ? sliced.reverse() : sliced;
}

function selftest() {
  const tmpBase = process.env.FORMA_TEST_TMP || os.tmpdir();
  fs.mkdirSync(tmpBase, { recursive: true });
  const dir = fs.mkdtempSync(path.join(tmpBase, 'helper-log-test-'));
  try {
    const secretVal = 'sec_live_test_99887766';
    fs.writeFileSync(
      path.join(dir, '.env'),
      `OPENROUTER_API_KEY=${secretVal}\nFORMA_RES_OPENCODE=opencode-go\n`,
      'utf8'
    );

    // 1. Unified Executor stream (with Verifier/Extractor aliases) + Plumb/Broker/Describer/node-events
    const rVer = logHelperRun(dir, 'Verifier', {
      run_id: 'v-1',
      caller: 'Core',
      epic: 'protocol',
      suite: 'unit',
      exit_code: 0,
      passed: 12,
      failed: 0,
      duration_ms: 420,
      failing_addresses: [],
      stdout_tail: '12 passed',
    });
    assert.equal(rVer.helper, 'Executor');
    assert.equal(rVer.file, 'executor-runs.jsonl');

    const rExt = logHelperRun(dir, 'extractor', { mode: 'dossier', epic: 'protocol', cards_scanned: 4 });
    assert.equal(rExt.helper, 'Executor');
    assert.equal(rExt.file, 'executor-runs.jsonl');

    const rExec = logHelperRun(dir, 'Executor', { mode: 'graph', epic: 'protocol' });
    assert.equal(rExec.helper, 'Executor');
    assert.equal(rExec.file, 'executor-runs.jsonl');

    const rPlumb = logHelperRun(dir, 'Plumb', { ok: true, model: 'typesafe:jev-latest', payloadBytes: 1024 });
    assert.equal(rPlumb.file, 'plumb-events.jsonl');

    const rDesc = logHelperRun(dir, 'Describer', { mode: 'vision', model: 'gemini-flash', ok: true, count: 3 });
    assert.equal(rDesc.file, 'describer-runs.jsonl');

    const rNode = logNodeEvent(dir, { node: 'Kit', event: 'transition', card: 'card-001', to: 'Run' });
    assert.equal(rNode.file, 'node-events.jsonl');

    // 2. Secret scrubbing & preservation of token counters and FORMA_RES_*
    const rBroker = logHelperRun(dir, 'Broker', {
      event: 'fallback',
      ok: false,
      tokens_in: 120,
      tokens_out: 30,
      api_key: 'inline-key',
      detail: `Failed using ${secretVal} with opencode-go and sk-1234567890abcdef`,
    });
    assert.equal(rBroker.file, 'broker-events.jsonl');
    const brokerRaw = fs.readFileSync(rBroker.path, 'utf8');
    assert.ok(!brokerRaw.includes(secretVal), 'env secret must be redacted');
    assert.ok(!brokerRaw.includes('inline-key'), 'secret key field must be redacted');
    assert.ok(!brokerRaw.includes('sk-1234567890abcdef'), 'token pattern must be redacted');
    assert.ok(brokerRaw.includes('opencode-go'), 'FORMA_RES_* value must not be stripped');
    const brokerRead = readHelperRuns(dir, 'Broker');
    assert.equal(brokerRead[0].tokens_in, 120);
    assert.equal(brokerRead[0].tokens_out, 30);

    // 3. Tail rotation at MAX_LINES (500)
    for (let i = 0; i < 515; i += 1) {
      logHelperRun(dir, 'Plumb', { seq: i, ok: true });
    }
    const plumbAll = readHelperRuns(dir, 'Plumb', { limit: 0 });
    assert.equal(plumbAll.length, MAX_LINES);
    assert.equal(plumbAll[plumbAll.length - 1].seq, 514);
    assert.equal(plumbAll[0].seq, 15);

    // 4. Limit read
    const plumbTail5 = readHelperRuns(dir, 'Plumb', { limit: 5 });
    assert.equal(plumbTail5.length, 5);
    assert.equal(plumbTail5[0].seq, 510);

    return { ok: true, checks: 4 };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function parseCliArgs(argv) {
  const out = { root: null, log: null, tail: null, json: null, jsonFile: null, limit: 20, maxLines: MAX_LINES, selftest: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--selftest' || a === '--self-test') out.selftest = true;
    else if (a === '--root') out.root = argv[++i];
    else if (a === '--log') out.log = argv[++i];
    else if (a === '--tail') out.tail = argv[++i];
    else if (a === '--json') out.json = argv[++i];
    else if (a === '--json-file') out.jsonFile = argv[++i];
    else if (a === '--limit') out.limit = Number(argv[++i]);
    else if (a === '--max-lines') out.maxLines = Number(argv[++i]);
    else throw new Error(`helper-log: unknown argument "${a}"`);
  }
  return out;
}

function main() {
  let opts;
  try {
    opts = parseCliArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    process.exit(2);
  }
  if (opts.selftest) {
    const res = selftest();
    console.log(`PASS helper-log selftest (${res.checks} checks)`);
    return;
  }
  const root = opts.root ? path.resolve(opts.root) : findRoot();
  if (opts.log) {
    let payloadStr = opts.json;
    if (!payloadStr && opts.jsonFile) {
      payloadStr = fs.readFileSync(path.resolve(opts.jsonFile), 'utf8');
    }
    if (!payloadStr) {
      console.error('helper-log: --log requires --json <payload> or --json-file <path>');
      process.exit(2);
    }
    let payload;
    try {
      payload = JSON.parse(payloadStr);
    } catch (err) {
      console.error(`helper-log: invalid JSON payload: ${err.message}`);
      process.exit(2);
    }
    const res = logHelperRun(root, opts.log, payload, { maxLines: opts.maxLines });
    process.stdout.write(JSON.stringify(res) + '\n');
    return;
  }
  if (opts.tail) {
    const target = resolveHelperFile(opts.tail);
    if (!target) {
      console.error(`helper-log: unknown helper "${opts.tail}"`);
      process.exit(2);
    }
    const entries = readHelperRuns(root, target.id, { limit: opts.limit });
    process.stdout.write(JSON.stringify({ helper: target.id, file: target.file, count: entries.length, entries }, null, 2) + '\n');
    return;
  }
  console.error('usage: node helper-log.cjs (--log <helper> --json <payload> | --tail <helper> [--limit N] | --selftest) [--root <dir>]');
  process.exit(2);
}

if (require.main === module) main();

module.exports = {
  MAX_LINES,
  HELPER_FILES,
  resolveHelperFile,
  sanitizePayload,
  logHelperRun,
  logNodeEvent,
  readHelperRuns,
  selftest,
};
