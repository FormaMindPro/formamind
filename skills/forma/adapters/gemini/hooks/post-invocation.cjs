#!/usr/bin/env node
'use strict';

/**
 * PostInvocation hook for Antigravity:
 * Reads transcript.jsonl, identifies tool calls / subagent invocations,
 * and records raw entries into .agents/.ledger/calls.jsonl.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const BROKER_PRESET_TTL_MS = 6 * 3600 * 1000;
const RECONCILE_WINDOW_MS = 24 * 3600 * 1000;
const NATIVE_BIN_NAME = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';
const NATIVE_INDEX_TIMEOUT_MS = 5000;

function findNativeBinary(root) {
  if (process.env.FORMA_DISABLE_NATIVE === '1' || !root) return null;
  const candidate = path.join(root, '.forma', 'bin', NATIVE_BIN_NAME);
  try {
    return fs.statSync(candidate).isFile() ? candidate : null;
  } catch {
    return null;
  }
}

function rootFromLedgerFile(ledgerFile) {
  // Expected: <root>/.agents/.ledger/calls.jsonl
  return path.resolve(path.dirname(ledgerFile), '..', '..');
}

function offsetStateFile(transcriptPath, ledgerFile) {
  const key = crypto.createHash('sha1').update(path.resolve(transcriptPath)).digest('hex').slice(0, 16);
  return path.join(path.dirname(ledgerFile), 'offsets', key + '.json');
}

function tryNativeIndexTranscript(transcriptPath, ledgerFile, root) {
  const baseRoot = root || rootFromLedgerFile(ledgerFile);
  const binPath = findNativeBinary(baseRoot);
  if (!binPath) return null;
  try {
    const stateFile = offsetStateFile(transcriptPath, ledgerFile);
    const r = spawnSync(binPath, ['index', 'transcript', transcriptPath, '--state', stateFile], {
      cwd: baseRoot,
      encoding: 'utf8',
      timeout: NATIVE_INDEX_TIMEOUT_MS,
      windowsHide: true,
    });
    if (!r || r.error || r.status !== 0 || !r.stdout) return null;
    const parsed = JSON.parse(String(r.stdout).trim());
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      Array.isArray(parsed) ||
      typeof parsed.subagents_found !== 'number'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function resolveScript(root, name) {
  const candidates = [
    path.join(root, '.forma', 'scripts', name),
    path.join(root, '.claude', 'scripts', name),
    path.join(root, '.agents', 'scripts', name),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function spawnBgScript(scriptPath, args, cwd) {
  if (!scriptPath) return false;
  try {
    require('child_process').spawn(process.execPath, [scriptPath, ...(args || [])], {
      cwd,
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    }).unref();
    return true;
  } catch {
    return false;
  }
}

function runBrokerPresetBg(root) {
  try {
    const brokerPreset = resolveScript(root, 'broker-preset.cjs');
    if (!brokerPreset) return false;
    const stateDir = path.join(root, '.agents', '.state');
    const stampPath = path.join(stateDir, 'broker-preset-check.stamp');
    if (fs.existsSync(stampPath)) {
      const age = Date.now() - fs.statSync(stampPath).mtimeMs;
      if (age >= 0 && age < BROKER_PRESET_TTL_MS) return false;
    }
    fs.mkdirSync(stateDir, { recursive: true });
    fs.writeFileSync(stampPath, new Date().toISOString() + '\n', 'utf8');
    return spawnBgScript(brokerPreset, ['--check', '--no-probe', '--json', '--root', root], root);
  } catch {
    return false;
  }
}

if (require.main === module) {
  let inputData = '';

  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    inputData += chunk;
  });

  process.stdin.on('end', () => {
    let root = process.cwd();

    try {
      if (inputData.trim()) {
        const payload = JSON.parse(inputData);
        if (payload.workspacePaths && payload.workspacePaths.length > 0) {
          root = payload.workspacePaths[0];
        }

        const ledgerDir = path.join(root, '.agents', '.ledger');
        fs.mkdirSync(ledgerDir, { recursive: true });
        const ledgerFile = path.join(ledgerDir, 'calls.jsonl');

        // With a transcriptPath given, scan the new steps
        if (payload.transcriptPath && fs.existsSync(payload.transcriptPath)) {
          recordFromTranscript(payload.transcriptPath, ledgerFile, payload.conversationId);
        }

        // Trigger debounced background Kit graph rebuild (no model, non-blocking).
        const autoGraphs = resolveScript(root, 'auto-graphs.cjs');
        if (autoGraphs) {
          spawnBgScript(autoGraphs, ['touch'], root);
        } else {
          const resourcesScript = resolveScript(root, 'resources.cjs');
          if (resourcesScript) spawnBgScript(resourcesScript, ['auto', '--no-vision'], root);
        }
        // Refresh Broker environment/catalog index in background when TTL (12h) expired (no model).
        const brokerSync = resolveScript(root, 'broker-sync.cjs');
        if (brokerSync) {
          spawnBgScript(brokerSync, ['--bg', '--ttl-hours', '12'], root);
        }
        // Refresh model-free Archivist 10-section queue in background when TTL (12h) expired.
        const archSync = resolveScript(root, 'archivist-sync.cjs');
        if (archSync) {
          spawnBgScript(archSync, ['--bg', '--event', 'idle'], root);
        }
        // Non-blocking TTL-gated preset sanity check.
        runBrokerPresetBg(root);
      }
    } catch (err) {
      process.stderr.write(`[post-invocation error] ${err.message}\n`);
    }

    // PostInvocation output contract
    process.stdout.write(JSON.stringify({ injectSteps: [] }) + '\n');
  });
}

/** A real non-empty string of the step or null; the protocol's §3 takes unknown as null, never as a guess. */
function textOf(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/** A real finite number of the step or null. */
function numberOf(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** First real value of the candidate keys; none - null. */
function firstOf(step, keys) {
  for (const key of keys) {
    const value = step[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return value;
  }
  return null;
}

/** The provider the step names; null when the transcript carries none. */
function providerOf(step) {
  return textOf(firstOf(step, ['provider', 'provider_id', 'model_provider']));
}

/** The model the step names; null when the transcript carries none. */
function modelOf(step) {
  const direct = textOf(firstOf(step, ['model', 'model_id', 'model_name']));
  if (direct) return direct;
  const response = step.response;
  return response && typeof response === 'object' ? textOf(response.model) : null;
}

/** The step's duration in seconds: its own duration_s, else its millisecond timing; null without real data. */
function durationOf(step) {
  const seconds = numberOf(step.duration_s);
  if (seconds != null) return seconds;
  for (const key of ['duration_ms', 'latency_ms', 'elapsed_ms']) {
    const ms = numberOf(step[key]);
    if (ms != null) return ms / 1000;
  }
  return null;
}

/** Extracts a canonical card-NNN from a subagent prompt (prefers explicit "Card: card-NNN").
 *  Returns null when zero or multiple ambiguous cards appear. */
function extractCardId(prompt) {
  if (typeof prompt !== 'string' || !prompt) return null;
  const explicit = /\bCard\s*:\s*card-(\d+)\b/i.exec(prompt);
  if (explicit) return 'card-' + explicit[1].padStart(3, '0');
  const seen = new Set();
  const re = /\bcard-(\d+)\b/gi;
  let m;
  while ((m = re.exec(prompt)) !== null) {
    seen.add('card-' + m[1].padStart(3, '0'));
  }
  return seen.size === 1 ? [...seen][0] : null;
}

/** Loads the local Gemini adapter best-effort for transcript resolution. */
function loadGeminiAdapter(root) {
  const candidates = [
    path.resolve(__dirname, '..', 'forma-adapter.cjs'),
    root ? path.join(root, '.agents', 'forma-adapter.cjs') : null,
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      try { return require(p); } catch { /* ignore */ }
    }
  }
  return null;
}

/**
 * Reads a subagent's own transcript (when available on disk) and sums its factual
 * token counters and wall-clock span. Absent counters stay null (never 0).
 */
function readSubagentMetrics(subConvId, root) {
  if (!subConvId || typeof subConvId !== 'string') return null;
  const adapter = loadGeminiAdapter(root);
  if (!adapter || typeof adapter.findSubagent !== 'function' || typeof adapter.stepOf !== 'function') {
    return null;
  }
  const found = adapter.findSubagent(subConvId, root || process.cwd());
  if (!found || !found.file || !fs.existsSync(found.file)) return null;

  let raw = '';
  try { raw = fs.readFileSync(found.file, 'utf8'); } catch { return null; }
  if (!raw.trim()) return null;

  const byReq = new Map();
  let seq = 0;
  let firstTs = null;
  let lastTs = null;
  let lastModel = null;
  let lastTraceLine = null;

  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim()) continue;
    if (line.includes('[FORMA_TRACE]')) {
      const tm = /\[FORMA_TRACE\]\s*\{[^\r\n]*\}/.exec(line);
      if (tm) lastTraceLine = tm[0];
    }
    let obj;
    try { obj = JSON.parse(line); } catch { continue; }
    if (!lastTraceLine && typeof obj.content === 'string' && obj.content.includes('[FORMA_TRACE]')) {
      const tm = /\[FORMA_TRACE\]\s*\{[^\r\n]*\}/.exec(obj.content);
      if (tm) lastTraceLine = tm[0];
    }
    const ts = obj.created_at || obj.completedAt || obj.timestamp || null;
    if (typeof ts === 'string' && ts) {
      if (!firstTs || ts < firstTs) firstTs = ts;
      if (!lastTs || ts > lastTs) lastTs = ts;
    }
    const step = adapter.stepOf(obj);
    if (!step || !step.usage) continue;
    const reqKey = step.requestId != null ? String(step.requestId) : ('seq:' + (++seq));
    byReq.set(reqKey, step);
    if (step.model) lastModel = step.model;
  }

  if (byReq.size === 0) return null;

  let inSum = 0; let hasIn = false;
  let crSum = 0; let hasCr = false;
  let cwSum = 0; let hasCw = false;
  let outSum = 0; let hasOut = false;

  for (const step of byReq.values()) {
    const u = step.usage || {};
    const vIn = numberOf(u.input_tokens);
    const vCr = numberOf(u.cache_read_tokens);
    const vCw = numberOf(u.cache_write_tokens);
    const vOut = numberOf(u.output_tokens);
    if (vIn != null) { inSum += vIn; hasIn = true; }
    if (vCr != null) { crSum += vCr; hasCr = true; }
    if (vCw != null) { cwSum += vCw; hasCw = true; }
    if (vOut != null) { outSum += vOut; hasOut = true; }
  }

  if (!hasIn && !hasCr && !hasOut) return null;

  let durationS = null;
  if (firstTs && lastTs) {
    const a = Date.parse(firstTs);
    const b = Date.parse(lastTs);
    if (Number.isFinite(a) && Number.isFinite(b) && b >= a) {
      durationS = Math.round((b - a) / 1000);
    }
  }

  return {
    input_tokens: hasIn ? inSum : null,
    cache_read_tokens: hasCr ? crSum : null,
    cache_write_tokens: hasCw ? cwSum : null,
    output_tokens: hasOut ? outSum : null,
    duration_s: durationS,
    model: lastModel,
    steps: byReq.size,
    transcriptMtimeMs: Number.isFinite(found.mtimeMs) ? Math.trunc(found.mtimeMs) : null,
    reconciledFromTranscript: true,
    ...(lastTraceLine ? { traceLine: lastTraceLine } : {}),
  };
}

function autoRecordSubagentTrace(root, subConvId, info) {
  if (!root || !subConvId || !info || !info.traceLine) return false;
  try {
    const traceScript = resolveScript(root, 'forma-trace.cjs');
    if (!traceScript) return false;
    const ft = require(traceScript);
    if (!ft || typeof ft.isTraceActive !== 'function' || !ft.isTraceActive(root, { card: info.card })) return false;
    ft.recordNodeTrace({
      root,
      node: info.role || 'Run',
      card: info.card || null,
      engine: 'gemini',
      model: info.model || null,
      response: info.traceLine,
      agentId: subConvId,
      dedupKey: 'sub:' + subConvId,
    });
    return true;
  } catch {
    return false;
  }
}

/** Sum of known token counters on a ledger/metrics object, or null when all are absent. */
function totalTokensOf(obj) {
  if (!obj || typeof obj !== 'object') return null;
  const vals = [obj.input_tokens, obj.cache_read_tokens, obj.cache_write_tokens, obj.output_tokens];
  if (vals.every((v) => v == null)) return null;
  return vals.reduce((acc, v) => acc + (numberOf(v) || 0), 0);
}

/**
 * Reconciles null-token subagent entries and still-growing multi-turn subagent entries
 * (those stamped with transcriptMtimeMs/steps) in calls.jsonl when their transcripts
 * advance on disk. Returns count of updated records.
 */
function reconcileNullLedgerEntries(ledgerFile, root) {
  if (!ledgerFile || !fs.existsSync(ledgerFile)) return 0;
  let raw = '';
  try { raw = fs.readFileSync(ledgerFile, 'utf8'); } catch { return 0; }
  const lines = raw.split(/\r?\n/).filter(Boolean);
  if (lines.length === 0) return 0;

  const adapter = loadGeminiAdapter(root);
  const nowMs = Date.now();
  let updated = 0;
  const outLines = [];
  for (const line of lines) {
    let obj;
    try { obj = JSON.parse(line); } catch { outLines.push(line); continue; }
    if (obj && typeof obj === 'object' && obj.conversationId) {
      const isNull = obj.input_tokens == null && obj.output_tokens == null;
      const isTrackable = obj.transcriptMtimeMs != null || obj.steps != null;
      let shouldCheck = isNull;
      if (!isNull && isTrackable) {
        const tsMs = obj.timestamp ? Date.parse(obj.timestamp) : NaN;
        const recent = !Number.isFinite(tsMs) || (nowMs - tsMs) <= RECONCILE_WINDOW_MS;
        if (recent && adapter && typeof adapter.findSubagent === 'function') {
          const found = adapter.findSubagent(obj.conversationId, root || process.cwd());
          const diskMtime = found && Number.isFinite(found.mtimeMs) ? Math.trunc(found.mtimeMs) : null;
          if (found && (obj.transcriptMtimeMs == null || diskMtime == null || diskMtime !== obj.transcriptMtimeMs)) {
            shouldCheck = true;
          }
        }
      }
      if (shouldCheck) {
        const m = readSubagentMetrics(obj.conversationId, root);
        const oldTotal = totalTokensOf(obj);
        const newTotal = totalTokensOf(m);
        const grew = isNull
          || (m && m.steps != null && m.steps > (obj.steps || 0))
          || (newTotal != null && (oldTotal == null || newTotal > oldTotal));
        if (m && m.traceLine) {
          autoRecordSubagentTrace(root, obj.conversationId, {
            traceLine: m.traceLine,
            card: obj.card || null,
            role: (obj.subagentCall && (obj.subagentCall.role || obj.subagentCall.name)) || 'Run',
            model: obj.model || m.model || null,
          });
        }
        if (m && grew) {
          obj.input_tokens = m.input_tokens;
          obj.cache_read_tokens = m.cache_read_tokens;
          if (m.cache_write_tokens != null) obj.cache_write_tokens = m.cache_write_tokens;
          obj.output_tokens = m.output_tokens;
          if (m.duration_s != null && (obj.duration_s == null || m.duration_s > obj.duration_s)) {
            obj.duration_s = m.duration_s;
          }
          if (!obj.model && m.model) obj.model = m.model;
          if (m.steps != null) obj.steps = m.steps;
          if (m.transcriptMtimeMs != null) obj.transcriptMtimeMs = m.transcriptMtimeMs;
          obj.reconciledFromTranscript = true;
          updated += 1;
          outLines.push(JSON.stringify(obj));
          continue;
        }
      }
    }
    outLines.push(line);
  }

  if (updated > 0) {
    const tmp = ledgerFile + '.tmp.' + process.pid + '.' + Date.now();
    fs.writeFileSync(tmp, outLines.join('\n') + '\n', 'utf8');
    fs.renameSync(tmp, ledgerFile);
  }
  return updated;
}

function recordFromTranscript(transcriptPath, ledgerFile, conversationId, opts) {
  // Fast-path: incremental byte-offset scan via native forma-core index transcript.
  // Skips loading full transcript + ledger when no new invoke_subagent steps arrived.
  const root = (opts && opts.root) || rootFromLedgerFile(ledgerFile);
  const nativeSummary = tryNativeIndexTranscript(transcriptPath, ledgerFile, root);
  if (nativeSummary && nativeSummary.subagents_found === 0) {
    const reconciled = reconcileNullLedgerEntries(ledgerFile, root);
    return { skipped: true, via: 'native', summary: nativeSummary, reconciled };
  }

  const content = fs.readFileSync(transcriptPath, 'utf8');
  const lines = content.trim().split('\n').filter(Boolean);

  // Read the already recorded steps
  const seenKeys = new Set();
  if (fs.existsSync(ledgerFile)) {
    const existing = fs.readFileSync(ledgerFile, 'utf8').trim().split('\n').filter(Boolean);
    for (const line of existing) {
      try {
        const obj = JSON.parse(line);
        seenKeys.add(`${obj.conversationId || ''}:${obj.step_index}`);
      } catch {}
    }
  }

  const newRecords = [];

  for (let i = 0; i < lines.length; i++) {
    try {
      const step = JSON.parse(lines[i]);

      // Of interest: invoke_subagent calls (including parallel spawns in one turn)
      const subagentCalls = [];
      if (step.tool_calls && Array.isArray(step.tool_calls)) {
        for (const tc of step.tool_calls) {
          if (tc && tc.name === 'invoke_subagent') {
            subagentCalls.push(tc);
          }
        }
      }

      if (subagentCalls.length > 0) {
        const subConvIds = [];
        const lookahead = Math.min(lines.length, i + 1 + subagentCalls.length * 4);
        for (let j = i + 1; j < lookahead && subConvIds.length < subagentCalls.length; j++) {
          try {
            const nextStep = JSON.parse(lines[j]);
            if (nextStep.content && typeof nextStep.content === 'string') {
              const m = nextStep.content.match(/"conversationId":\s*"([a-f0-9-]+)"/);
              if (m && !subConvIds.includes(m[1])) {
                subConvIds.push(m[1]);
              }
            }
          } catch {}
        }
        for (let idx = 0; idx < subConvIds.length; idx++) {
          const subConvId = subConvIds[idx];
          const subagentCall = subagentCalls[idx] || subagentCalls[0];
          const key = `${subConvId}:${step.step_index}`;
          if (seenKeys.has(key)) continue;

          // Populate real subagent metrics from its own transcript when available;
          // otherwise keep null (honest unknown, never 0) until reconciled on a later turn.
          const subMetrics = readSubagentMetrics(subConvId, root);
          const record = {
            timestamp: step.created_at || new Date().toISOString(),
            conversationId: subConvId,
            step_index: step.step_index,
            type: step.type,
            engine: 'gemini',
            card: extractCardId(subagentCall && subagentCall.args ? subagentCall.args.Prompt : null),
            input_tokens: subMetrics ? subMetrics.input_tokens : null,
            cache_read_tokens: subMetrics ? subMetrics.cache_read_tokens : null,
            output_tokens: subMetrics ? subMetrics.output_tokens : null,
            provider: providerOf(step),
            model: (subMetrics && subMetrics.model) || modelOf(step),
            duration_s: subMetrics ? subMetrics.duration_s : null,
            subagentCall: subagentCall ? {
              name: subagentCall.args?.TypeName || subagentCall.args?.Role,
              role: subagentCall.args?.Role,
              promptSnippet: (subagentCall.args?.Prompt || '').slice(0, 200),
            } : null,
          };
          if (subMetrics && subMetrics.steps != null) record.steps = subMetrics.steps;
          if (subMetrics && subMetrics.transcriptMtimeMs != null) record.transcriptMtimeMs = subMetrics.transcriptMtimeMs;
          if (subMetrics && subMetrics.reconciledFromTranscript) {
            record.reconciledFromTranscript = true;
          }

          if (subMetrics && subMetrics.traceLine) {
            autoRecordSubagentTrace(root, subConvId, {
              traceLine: subMetrics.traceLine,
              card: record.card,
              role: (record.subagentCall && (record.subagentCall.role || record.subagentCall.name)) || 'Run',
              model: record.model,
            });
          }

          newRecords.push(JSON.stringify(record));
          seenKeys.add(key);
        }
      }
    } catch {}
  }

  if (newRecords.length > 0) {
    fs.appendFileSync(ledgerFile, newRecords.join('\n') + '\n', 'utf8');
  }
  reconcileNullLedgerEntries(ledgerFile, root);
}

module.exports = {
  recordFromTranscript,
  extractCardId,
  findNativeBinary,
  tryNativeIndexTranscript,
  readSubagentMetrics,
  reconcileNullLedgerEntries,
};
