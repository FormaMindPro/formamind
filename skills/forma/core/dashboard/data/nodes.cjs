'use strict';

/**
 * The five nodes and their rig per engine - model, effort (from the adapter's `nodeModels`), the tool count and access
 * to the external model (from the role file's frontmatter in the same adapter's role catalog). The row carries `engine`.
 * An engine without `nodeModels` yields one empty row (`empty: true`) - an empty group, not a fall.
 * No engine name is ever compared: the list of engines is the list of adapters (.forma/manual/en/03-protocol/SCHEME.md).
 *
 * Also provides `buildNodesState(projectRoot)` for live 5-node telemetry:
 * active_cards, last_activity_at, cycle_stats, health.
 * ASCII-only (prohibition 19); zero project traces (prohibition 16).
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { parseFrontmatter, cardFiles, cardTitle, zone } = require('../lib/card.cjs');
const engines = require('../lib/engines.cjs');
const { parseAttempts } = require('./attempts.cjs');

const NATIVE_BIN_NAME = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';
const HOST_HEALTH_TIMEOUT_MS = 300;

/**
 * Fast fail-open host RAM/swap snapshot via `<projectRoot>/.forma/bin/forma-core(.exe) health --json`.
 * Timeout 300 ms; returns `{ status: 'UNKNOWN' }` on any missing binary, spawn error, or parse failure.
 */
function readHostHealth(projectRoot, opts = {}) {
  try {
    if (process.env.FORMA_DISABLE_NATIVE === '1' && !(opts && opts._spawnSync)) {
      return { status: 'UNKNOWN' };
    }
    const binPath = opts && opts.formaCoreBin
      ? opts.formaCoreBin
      : (projectRoot ? path.join(projectRoot, '.forma', 'bin', NATIVE_BIN_NAME) : null);
    const runFn = (opts && opts._spawnSync) || spawnSync;
    if (!binPath && !(opts && opts._spawnSync)) return { status: 'UNKNOWN' };
    if (binPath && !(opts && opts._spawnSync)) {
      try {
        if (!fs.statSync(binPath).isFile()) return { status: 'UNKNOWN' };
      } catch {
        return { status: 'UNKNOWN' };
      }
    }
    const timeoutMs = Number.isFinite(Number(opts && opts.timeoutMs))
      ? Number(opts.timeoutMs)
      : HOST_HEALTH_TIMEOUT_MS;
    const res = runFn(binPath || NATIVE_BIN_NAME, ['health', '--json'], {
      encoding: 'utf8',
      timeout: timeoutMs,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    if (!res || res.error || res.status !== 0 || !res.stdout) return { status: 'UNKNOWN' };
    const parsed = JSON.parse(String(res.stdout).trim());
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { status: 'UNKNOWN' };
    const st = typeof parsed.status === 'string' ? parsed.status.toUpperCase() : '';
    if (!['OK', 'WARNING', 'CRITICAL', 'UNKNOWN'].includes(st)) return { status: 'UNKNOWN' };
    return Object.assign({}, parsed, { status: st });
  } catch {
    return { status: 'UNKNOWN' };
  }
}

/** The order of nodes in the tables. */
const NODE_ORDER = ['Intent', 'Spec', 'Kit', 'Run', 'Core'];

/** A role's tools: `{ toolCount, externalModel }`; no catalog or file - 0 and false. */
function toolsOf(rolesDir, label) {
  const file = rolesDir ? path.join(rolesDir, `${label.toLowerCase()}.md`) : null;
  if (!file || !fs.existsSync(file)) return { toolCount: 0, externalModel: false };
  const fm = parseFrontmatter(fs.readFileSync(file, 'utf8'));
  const tools = (fm.tools || '').split(',').map((s) => s.trim()).filter(Boolean);
  return { toolCount: tools.length, externalModel: tools.some((t) => /external-model-bridge/i.test(t)) };
}

const emptyRow = (engine) => ({ engine, node: null, model: null, effort: null, toolCount: 0, externalModel: false, empty: true });

/** The rig of the five nodes across all adapters; no adapters - empty. */
function readNodeConfig(projectRoot) {
  const tables = engines.nodeModelTables(projectRoot);
  const rows = [];
  for (const t of tables) {
    const rolesDir = t.rolesDir ? engines.resolveRel(projectRoot, t.rolesDir) : null;
    for (const label of NODE_ORDER) {
      const m = t.nodeModels[label];
      if (!m) continue;
      rows.push({ engine: t.tag, node: label, model: m.model || null, effort: m.effort || null, ...toolsOf(rolesDir, label) });
    }
  }
  for (const e of engines.engineTags(projectRoot)) {
    if (!tables.some((t) => e.aliases.includes(t.tag))) rows.push(emptyRow(e.tag));
  }
  return rows;
}

function normalizeNodeName(raw) {
  const low = String(raw || '').trim().toLowerCase();
  return NODE_ORDER.find((n) => n.toLowerCase() === low) || null;
}

function readNodeEvents(projectRoot, limit = 500) {
  const file = path.join(projectRoot, '.forma', 'living', 'node-events.jsonl');
  if (!fs.existsSync(file)) return [];
  try {
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l.trim().length > 0);
    const out = [];
    for (const line of lines.slice(-limit)) {
      try {
        const obj = JSON.parse(line);
        if (obj && typeof obj === 'object') out.push(obj);
      } catch { /* skip malformed */ }
    }
    return out;
  } catch {
    return [];
  }
}

function maxTimestamp(a, b) {
  if (!a) return b || null;
  if (!b) return a;
  return String(a) >= String(b) ? a : b;
}

/**
 * Aggregated live telemetry for all 5 nodes (`Intent`, `Spec`, `Kit`, `Run`, `Core`).
 * @param {string} projectRoot
 */
function buildNodesState(projectRoot) {
  const configRows = readNodeConfig(projectRoot);
  const events = readNodeEvents(projectRoot);
  const byNode = {};
  for (const label of NODE_ORDER) {
    byNode[label] = {
      node: label,
      active_cards: [],
      active_cards_count: 0,
      last_activity_at: null,
      cycle_stats: {
        attempts: 0,
        cards_touched: 0,
        tokens: 0,
        done_cards: 0,
        returns_from: 0,
        stops: 0,
      },
      health: 'idle',
      engines: configRows.filter((r) => r.node === label),
      _cardIds: new Set(),
      _lastEvent: null,
    };
  }

  for (const ev of events) {
    const node = normalizeNodeName(ev.node || ev.from || ev.to);
    if (!node) continue;
    const acc = byNode[node];
    if (ev.ts) acc.last_activity_at = maxTimestamp(acc.last_activity_at, String(ev.ts));
    const kind = String(ev.event || ev.type || '').toLowerCase();
    if (kind === 'stop' || ev.stop === true || ev.ok === false) acc.cycle_stats.stops += 1;
    if (kind === 'return') acc.cycle_stats.returns_from += 1;
    acc._lastEvent = ev;
  }

  const files = cardFiles(projectRoot, (n) => /^card-\d+.*\.md$/.test(n));
  const seenAttempts = new Set();
  for (const file of files) {
    let raw;
    try { raw = fs.readFileSync(file, 'utf8'); } catch { continue; }
    const fm = parseFrontmatter(raw);
    const isDone = file.includes(`${path.sep}done${path.sep}`) || fm.status === 'done';
    const labels = Array.isArray(fm.labels) ? fm.labels : [];
    if (labels.includes('demo')) continue;
    const code = (path.basename(file).match(/^card-\d+/) || [fm.id || path.basename(file, '.md')])[0];
    const title = (cardTitle(raw) || code).replace(/^card-\d+\s*\u00b7\s*/, '');
    const assigneeNode = normalizeNodeName(fm.assignee);
    const modified = fm.modified || fm.created || null;
    const route = labels.find((l) => /^route-\d+$/.test(l)) || null;

    if (assigneeNode) {
      const acc = byNode[assigneeNode];
      if (!isDone) {
        acc.active_cards.push({
          code,
          title,
          status: fm.status || 'backlog',
          epic: fm.epic || '',
          route,
          modified,
        });
      } else {
        acc.cycle_stats.done_cards += 1;
      }
      if (modified) acc.last_activity_at = maxTimestamp(acc.last_activity_at, String(modified));
    }

    const attempts = parseAttempts(raw, file);
    for (const z of attempts) {
      if (z.dedupKey && seenAttempts.has(z.dedupKey)) continue;
      if (z.dedupKey) seenAttempts.add(z.dedupKey);
      const node = normalizeNodeName(z.node);
      if (!node) continue;
      const acc = byNode[node];
      acc.cycle_stats.attempts += 1;
      if (!z.tokensUnknown && Number.isFinite(z.tokens)) acc.cycle_stats.tokens += z.tokens;
      acc._cardIds.add(code);
      if (z.date) acc.last_activity_at = maxTimestamp(acc.last_activity_at, String(z.date));
    }

    const hist = zone(raw, 'history');
    if (hist) {
      for (const line of hist.split(/\r?\n/)) {
        const hm = line.match(/^\s*-\s*`([^`]+)`\s*,\s*(\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2})?)/);
        if (!hm) continue;
        const hNode = normalizeNodeName(hm[1]);
        if (hNode) {
          byNode[hNode].last_activity_at = maxTimestamp(byNode[hNode].last_activity_at, hm[2]);
        }
      }
    }
  }

  const nodes = NODE_ORDER.map((label) => {
    const acc = byNode[label];
    acc.active_cards.sort((a, b) => String(b.modified || '').localeCompare(String(a.modified || '')));
    acc.active_cards_count = acc.active_cards.length;
    acc.cycle_stats.cards_touched = acc._cardIds.size;
    const lastEv = acc._lastEvent;
    const lastKind = lastEv ? String(lastEv.event || lastEv.type || '').toLowerCase() : '';
    if (lastEv && (lastKind === 'stop' || lastEv.stop === true || lastEv.ok === false)) {
      acc.health = 'stop';
    } else if (acc.cycle_stats.stops > 0 || acc.cycle_stats.returns_from > 0) {
      acc.health = 'warn';
    } else if (acc.active_cards_count > 0 || acc.cycle_stats.attempts > 0 || acc.last_activity_at) {
      acc.health = 'ok';
    } else {
      acc.health = 'idle';
    }
    delete acc._cardIds;
    delete acc._lastEvent;
    return acc;
  });

  return {
    generatedAt: new Date().toISOString(),
    hostHealth: readHostHealth(projectRoot),
    nodes,
  };
}

module.exports = { NODE_ORDER, readNodeConfig, buildNodesState, readHostHealth };
