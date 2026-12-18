'use strict';

/**
 * Helper telemetry aggregator for the 6 Forma helpers:
 * Archivist, Describer, Plumb, Broker, Extractor, Verifier.
 * Reads .forma/living/{archivist-queue.json, archivist-state.json, describer-queue.json,
 * broker-index.json, core-precheck-*.json, *-runs.jsonl, *-events.jsonl}.
 * ASCII-only (prohibition 19); zero project traces (prohibition 16).
 */

const fs = require('fs');
const path = require('path');
const { HELPER_ORDER, HELPER_OWNERS } = require('../lib/forma-roles.cjs');
const { readJson } = require('../lib/fs.cjs');

function readJsonl(filePath, limit = 100) {
  if (!fs.existsSync(filePath)) return [];
  try {
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/).filter((l) => l.trim().length > 0);
    const out = [];
    for (const line of lines.slice(-limit)) {
      try {
        const obj = JSON.parse(line);
        if (obj && typeof obj === 'object') out.push(obj);
      } catch { /* skip malformed line */ }
    }
    return out;
  } catch {
    return [];
  }
}

function readErrorLines(filePath, limit = 50) {
  if (!fs.existsSync(filePath)) return [];
  try {
    return fs.readFileSync(filePath, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(-limit);
  } catch {
    return [];
  }
}

function readCorePrechecks(livingDir) {
  if (!fs.existsSync(livingDir)) return [];
  const out = [];
  try {
    const files = fs.readdirSync(livingDir).filter((f) => /^core-precheck-.*\.json$/i.test(f)).sort();
    for (const f of files) {
      const doc = readJson(path.join(livingDir, f), null);
      if (doc && typeof doc === 'object') out.push(doc);
    }
  } catch { /* ignore */ }
  return out;
}

function maxTs(...values) {
  let best = null;
  for (const v of values) {
    if (!v) continue;
    const s = String(v);
    if (!best || s > best) best = s;
  }
  return best;
}

function buildArchivistTelemetry(livingDir) {
  const queue = readJson(path.join(livingDir, 'archivist-queue.json'), null);
  const state = readJson(path.join(livingDir, 'archivist-state.json'), null);
  const runs = readJsonl(path.join(livingDir, 'archivist-runs.jsonl'));
  const errLines = readErrorLines(path.join(livingDir, 'archivist-errors.log'));

  const queuePending = queue
    ? (Array.isArray(queue.queue) ? queue.queue.length : (Number(queue.pendingAcceptCount) || 0))
    : 0;
  const lastRun = runs.length ? runs[runs.length - 1] : null;
  const lastRunAt = maxTs(
    lastRun && lastRun.ts,
    state && state.lastRunAt,
    queue && queue.lastRunAt,
    queue && queue.updatedAt
  );
  const lastMode = (lastRun && lastRun.mode) || (state && state.lastMode) || (queue && queue.lastMode) || null;
  const lastModel = (lastRun && lastRun.model) || (state && state.lastModel) || (queue && queue.lastModel) || null;

  let okCount = 0;
  let failCount = 0;
  let lastError = null;
  if (runs.length) {
    for (const r of runs) {
      if (r.ok === false || r.error || (r.exit_code != null && r.exit_code !== 0)) {
        failCount += 1;
        lastError = r.error || r.reason || lastError;
      } else {
        okCount += 1;
      }
    }
  } else {
    const archivedCount = state && state.archived && typeof state.archived === 'object'
      ? Object.keys(state.archived).length
      : 0;
    okCount = archivedCount;
  }
  if (errLines.length) {
    failCount = Math.max(failCount, errLines.length);
    if (!lastError) lastError = errLines[errLines.length - 1];
  }

  let status = 'idle';
  if (lastRun && (lastRun.ok === false || lastRun.error)) status = 'error';
  else if (errLines.length > 0 && !lastRunAt) status = 'error';
  else if (queuePending > 0) status = 'pending';
  else if (lastRunAt || okCount > 0) status = 'ok';

  return {
    id: 'Archivist',
    owner_node: HELPER_OWNERS.Archivist,
    status,
    last_run_at: lastRunAt,
    last_mode: lastMode,
    last_model: lastModel,
    queue_pending: queuePending,
    recent_runs_ok: okCount,
    recent_runs_fail: failCount,
    last_error: lastError,
  };
}

function buildDescriberTelemetry(livingDir) {
  const queue = readJson(path.join(livingDir, 'describer-queue.json'), null);
  const runs = readJsonl(path.join(livingDir, 'describer-runs.jsonl'));
  const queuePending = queue
    ? (Number(queue.pendingCount) || (Array.isArray(queue.pending) ? queue.pending.length : 0))
    : 0;

  const lastRun = runs.length ? runs[runs.length - 1] : null;
  let okCount = 0;
  let failCount = 0;
  let lastError = null;
  for (const r of runs) {
    if (r.ok === false || r.error || (r.exit_code != null && r.exit_code !== 0)) {
      failCount += 1;
      lastError = r.error || r.reason || lastError;
    } else {
      okCount += 1;
    }
  }

  const lastRunAt = maxTs(lastRun && lastRun.ts, queue && queue.updatedAt);
  let status = 'idle';
  if (lastRun && (lastRun.ok === false || lastRun.error || (lastRun.exit_code != null && lastRun.exit_code !== 0))) {
    status = 'error';
  } else if (queuePending > 0) {
    status = 'pending';
  } else if (runs.length > 0 || lastRunAt) {
    status = 'ok';
  }

  return {
    id: 'Describer',
    owner_node: HELPER_OWNERS.Describer,
    status,
    last_run_at: lastRunAt,
    last_mode: (lastRun && (lastRun.mode || lastRun.stage)) || null,
    last_model: (lastRun && lastRun.model) || null,
    queue_pending: queuePending,
    recent_runs_ok: okCount,
    recent_runs_fail: failCount,
    last_error: lastError,
  };
}

function buildPlumbTelemetry(livingDir, prechecks) {
  const events = readJsonl(path.join(livingDir, 'plumb-events.jsonl'));
  const lastEv = events.length ? events[events.length - 1] : null;
  let okCount = 0;
  let failCount = 0;
  let lastError = null;
  let fallbackCount = 0;

  if (events.length) {
    for (const e of events) {
      if (e.fallback) fallbackCount += 1;
      if (e.ok === false || e.error) {
        failCount += 1;
        lastError = e.error || e.reason || lastError;
      } else {
        okCount += 1;
      }
    }
  } else {
    // Fallback to precheck telemetry aggregate if plumb-events.jsonl has not been written yet
    for (const p of prechecks) {
      const pt = p && p.trend && p.trend.plumbHealth && p.trend.plumbHealth.plumbTelemetry;
      if (!pt || !pt.totalCalls) continue;
      const fails = (Number(pt.scrubRefused) || 0) + (Number(pt.preflightSkips) || 0);
      okCount += Math.max(0, Number(pt.totalCalls) - fails);
      failCount += fails;
      fallbackCount += (Number(pt.subqFallbacks) || 0) + (Number(pt.localFallbacks) || 0);
    }
  }

  let precheckTs = null;
  for (const p of prechecks) precheckTs = maxTs(precheckTs, p && p.generatedAt);
  const lastRunAt = maxTs(lastEv && lastEv.ts, events.length ? null : precheckTs);
  const lastMode = lastEv
    ? (lastEv.mode || lastEv.executor || (lastEv.fallback ? 'fallback:' + lastEv.fallback : (lastEv.event || 'measure')))
    : null;
  const lastModel = lastEv
    ? (lastEv.model || (lastEv.broker_alert && lastEv.broker_alert.to) || null)
    : null;

  let status = 'idle';
  if (lastEv && lastEv.ok === false && !lastEv.fallback) status = 'error';
  else if (failCount > 0 || fallbackCount > 0) status = 'warn';
  else if (okCount > 0 || lastRunAt) status = 'ok';

  return {
    id: 'Plumb',
    owner_node: HELPER_OWNERS.Plumb,
    status,
    last_run_at: lastRunAt,
    last_mode: lastMode,
    last_model: lastModel,
    queue_pending: 0,
    recent_runs_ok: okCount,
    recent_runs_fail: failCount,
    last_error: lastError,
  };
}

function buildBrokerTelemetry(livingDir) {
  const idx = readJson(path.join(livingDir, 'broker-index.json'), null);
  const events = readJsonl(path.join(livingDir, 'broker-events.jsonl'));
  const lastEv = events.length ? events[events.length - 1] : null;

  let okCount = 0;
  let failCount = 0;
  let lastError = null;
  for (const e of events) {
    if (e.ok === false || e.error || e.event === 'fallback_failed') {
      failCount += 1;
      lastError = e.error || e.reason || lastError;
    } else {
      okCount += 1;
    }
  }

  const presetFindings = idx && idx.presetHealth && Number.isFinite(Number(idx.presetHealth.findingsCount))
    ? Number(idx.presetHealth.findingsCount)
    : 0;
  const idxIncidents = idx && Array.isArray(idx.incidents) ? idx.incidents.length : 0;
  const queuePending = idxIncidents || presetFindings;

  const lastRunAt = maxTs(lastEv && lastEv.ts, idx && idx.updatedAt);
  const lastMode = (lastEv && (lastEv.mode || lastEv.event)) || (idx ? 'sync' : null);
  const lastModel = (lastEv && (lastEv.model || lastEv.to || lastEv.from)) || null;

  let status = 'idle';
  if (lastEv && (lastEv.ok === false || lastEv.error)) status = 'error';
  else if (idx && idx.presetHealth && idx.presetHealth.verdict === 'fail') status = 'error';
  else if (failCount > 0 || queuePending > 0) status = 'warn';
  else if (lastRunAt || okCount > 0) status = 'ok';

  return {
    id: 'Broker',
    owner_node: HELPER_OWNERS.Broker,
    status,
    last_run_at: lastRunAt,
    last_mode: lastMode,
    last_model: lastModel,
    queue_pending: queuePending,
    recent_runs_ok: okCount,
    recent_runs_fail: failCount,
    last_error: lastError,
  };
}

function buildExtractorTelemetry(livingDir, prechecks) {
  const runs = readJsonl(path.join(livingDir, 'extractor-runs.jsonl'));
  const lastRun = runs.length ? runs[runs.length - 1] : null;
  let okCount = 0;
  let failCount = 0;
  let lastError = null;
  for (const r of runs) {
    if (r.ok === false || r.error || (r.exit_code != null && r.exit_code !== 0)) {
      failCount += 1;
      lastError = r.error || (Array.isArray(r.gaps) && r.gaps[0]) || lastError;
    } else {
      okCount += 1;
    }
  }

  let readyPrechecks = 0;
  let precheckTs = null;
  for (const p of prechecks) {
    if (p && p.readyForCore) readyPrechecks += 1;
    precheckTs = maxTs(precheckTs, p && p.generatedAt);
  }
  const lastRunAt = (lastRun && lastRun.ts) || null;
  const queuePending = (readyPrechecks > 0 && (!lastRunAt || (precheckTs && precheckTs > lastRunAt)))
    ? readyPrechecks
    : 0;

  let status = 'idle';
  if (lastRun && (lastRun.ok === false || lastRun.error || (lastRun.exit_code != null && lastRun.exit_code !== 0))) {
    status = 'error';
  } else if (queuePending > 0) {
    status = 'pending';
  } else if (runs.length > 0) {
    status = 'ok';
  }

  return {
    id: 'Extractor',
    owner_node: HELPER_OWNERS.Extractor,
    status,
    last_run_at: lastRunAt || precheckTs,
    last_mode: (lastRun && lastRun.mode) || (prechecks.length ? 'precheck' : null),
    last_model: (lastRun && lastRun.model) || null,
    queue_pending: queuePending,
    recent_runs_ok: okCount,
    recent_runs_fail: failCount,
    last_error: lastError,
  };
}

function buildVerifierTelemetry(livingDir, prechecks) {
  const runs = readJsonl(path.join(livingDir, 'verifier-runs.jsonl'));
  const lastRun = runs.length ? runs[runs.length - 1] : null;
  let okCount = 0;
  let failCount = 0;
  let lastError = null;
  for (const r of runs) {
    const failed = (r.exit_code != null && r.exit_code !== 0)
      || (Number(r.failed) || 0) > 0
      || r.suite_empty === true
      || r.ok === false
      || Boolean(r.error);
    if (failed) {
      failCount += 1;
      lastError = r.error
        || (Array.isArray(r.failing_addresses) && r.failing_addresses[0])
        || (r.stdout_tail ? String(r.stdout_tail).slice(0, 160) : null)
        || lastError;
    } else {
      okCount += 1;
    }
  }

  let precheckTs = null;
  for (const p of prechecks) precheckTs = maxTs(precheckTs, p && p.generatedAt);
  const lastRunAt = (lastRun && lastRun.ts) || precheckTs;
  const lastMode = (lastRun && (lastRun.suite || lastRun.mode || (lastRun.caller ? 'caller:' + lastRun.caller : null))) || null;
  const lastFailed = lastRun && (
    (lastRun.exit_code != null && lastRun.exit_code !== 0)
    || (Number(lastRun.failed) || 0) > 0
    || lastRun.suite_empty === true
    || lastRun.ok === false
    || Boolean(lastRun.error)
  );

  let status = 'idle';
  if (lastFailed) status = 'error';
  else if (failCount > 0 && okCount === 0) status = 'error';
  else if (runs.length > 0) status = 'ok';

  return {
    id: 'Verifier',
    owner_node: HELPER_OWNERS.Verifier,
    status,
    last_run_at: lastRunAt,
    last_mode: lastMode,
    last_model: (lastRun && lastRun.model) || null,
    queue_pending: 0,
    recent_runs_ok: okCount,
    recent_runs_fail: failCount,
    last_error: lastError,
  };
}

/**
 * Build the canonical 6-helper telemetry array in HELPER_ORDER.
 * @param {string} projectRoot
 */
function buildHelpers(projectRoot) {
  const livingDir = path.join(projectRoot, '.forma', 'living');
  const prechecks = readCorePrechecks(livingDir);
  const builders = {
    Archivist: () => buildArchivistTelemetry(livingDir),
    Describer: () => buildDescriberTelemetry(livingDir),
    Plumb: () => buildPlumbTelemetry(livingDir, prechecks),
    Broker: () => buildBrokerTelemetry(livingDir),
    Extractor: () => buildExtractorTelemetry(livingDir, prechecks),
    Verifier: () => buildVerifierTelemetry(livingDir, prechecks),
  };
  return HELPER_ORDER.map((id) => builders[id]());
}

module.exports = { buildHelpers, readJsonl };
