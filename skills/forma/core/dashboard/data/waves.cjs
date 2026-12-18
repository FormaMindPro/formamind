'use strict';

/**
 * Deterministic wave aggregator across epics from .devtool/features/.
 * Reads wave-N, seg-N, and after-card-* labels; computes ready_cards, blocked_cards,
 * counts, and progress_pct; updates .forma/living/waves-state.json when .forma/living/
 * exists and the aggregated state changed.
 * ASCII-only (prohibition 19); zero project traces (prohibition 16).
 */

const fs = require('fs');
const path = require('path');
const { cardFiles, parseFrontmatter, cardTitle } = require('../lib/card.cjs');
const { readJson, writeJsonAtomic } = require('../lib/fs.cjs');

let bundledRunnerVitals = null;
try {
  bundledRunnerVitals = require('../../scripts/runner-vitals.cjs');
} catch {
  bundledRunnerVitals = null;
}

const EMPTY_VITALS_SUMMARY = {
  busy: 0,
  idle: 0,
  wedged: 0,
  launchPrompt: 0,
  dead: 0,
  unknown: 0,
};

function loadRunnerVitals(projectRoot) {
  if (bundledRunnerVitals) return bundledRunnerVitals;
  if (!projectRoot) return null;
  try {
    return require(path.join(projectRoot, '.forma', 'scripts', 'runner-vitals.cjs'));
  } catch {
    return null;
  }
}

function readRunnerVitals(projectRoot, opts) {
  const empty = {
    runnerVitals: { runners: [], summary: { ...EMPTY_VITALS_SUMMARY } },
    runnerByCard: new Map(),
  };
  const mod = loadRunnerVitals(projectRoot);
  if (!mod || typeof mod.scanRunners !== 'function') return empty;
  try {
    const scanOpts = opts && opts.vitalsOpts ? opts.vitalsOpts : {};
    const res = mod.scanRunners(projectRoot, scanOpts);
    const runners = Array.isArray(res && res.runners) ? res.runners : [];
    const summary = res && res.summary && typeof res.summary === 'object'
      ? { ...EMPTY_VITALS_SUMMARY, ...res.summary }
      : { ...EMPTY_VITALS_SUMMARY };
    const runnerByCard = new Map();
    for (const r of runners) {
      if (r && r.card) runnerByCard.set(String(r.card).toLowerCase(), r);
    }
    return { runnerVitals: { runners, summary }, runnerByCard };
  } catch {
    return empty;
  }
}

function cardNumOf(code) {
  const m = /(\d+)/.exec(String(code || ''));
  return m ? Number(m[1]) : 0;
}

function cmpStr(a, b) {
  const sa = String(a || '');
  const sb = String(b || '');
  return sa < sb ? -1 : sa > sb ? 1 : 0;
}

function cmpWave(a, b) {
  const na = a.wave_num;
  const nb = b.wave_num;
  if (na != null && nb != null && na !== nb) return na - nb;
  if (na != null && nb == null) return -1;
  if (na == null && nb != null) return 1;
  return cmpStr(a.wave, b.wave);
}

function readBoardCardsForWaves(projectRoot) {
  const files = cardFiles(projectRoot, (n) => /^card-\d+.*\.md$/.test(n));
  const cards = [];
  for (const file of files) {
    let raw;
    try { raw = fs.readFileSync(file, 'utf8'); } catch { continue; }
    const fm = parseFrontmatter(raw);
    const labels = Array.isArray(fm.labels) ? fm.labels : [];
    if (labels.includes('demo')) continue;
    const isDone = file.includes(`${path.sep}done${path.sep}`) || fm.status === 'done';
    const base = path.basename(file, '.md');
    const code = (base.match(/^card-\d+/) || [fm.id || base])[0].toLowerCase();
    const title = (cardTitle(raw) || code).replace(/^card-\d+\s*\u00b7\s*/, '');
    cards.push({
      code,
      num: cardNumOf(code),
      title,
      epic: fm.epic || '(no epic)',
      status: isDone ? 'done' : (fm.status || 'backlog'),
      assignee: fm.assignee ?? null,
      labels,
    });
  }
  return cards;
}

function formatCardRunner(r) {
  if (!r || typeof r !== 'object') return null;
  return {
    status: r.status || 'unknown',
    pid: r.pid ?? null,
    ageSec: r.ageSec ?? null,
    workActive: Boolean(r.workActive),
    deferredByMemoryPressure: Boolean(r.deferredByMemoryPressure),
  };
}

function aggregateWavesFromCards(cards, opts = {}) {
  const doneCodes = new Set(cards.filter((c) => c.status === 'done').map((c) => c.code));
  const runnerByCard = opts && opts.runnerByCard instanceof Map ? opts.runnerByCard : null;
  const byEpic = new Map();

  for (const c of cards) {
    const labels = Array.isArray(c.labels) ? c.labels : [];
    const waveLabel = labels.find((l) => /^wave-\d+$/i.test(l)) || null;
    const segLabel = labels.find((l) => /^seg-\d+$/i.test(l)) || null;
    const deps = labels
      .filter((l) => /^after-card-\d+$/i.test(l))
      .map((l) => l.replace(/^after-/i, '').toLowerCase());

    if (!waveLabel && !segLabel && !(c.status !== 'done' && deps.length > 0)) continue;

    const waveKey = waveLabel ? waveLabel.toLowerCase() : (segLabel ? segLabel.toLowerCase() : 'unassigned');
    const numMatch = /(\d+)$/.exec(waveKey);
    const waveNum = numMatch ? Number(numMatch[1]) : null;
    const openDeps = c.status === 'done' ? [] : deps.filter((d) => !doneCodes.has(d));

    if (!byEpic.has(c.epic)) byEpic.set(c.epic, new Map());
    const wavesMap = byEpic.get(c.epic);
    if (!wavesMap.has(waveKey)) {
      wavesMap.set(waveKey, {
        wave: waveKey,
        wave_num: waveNum,
        status: 'empty',
        total: 0,
        counts: {
          done: 0,
          in_progress: 0,
          review: 0,
          backlog: 0,
          ready: 0,
          blocked: 0,
          other: 0,
        },
        progress_pct: 0,
        ready_cards: [],
        blocked_cards: [],
      });
    }

    const w = wavesMap.get(waveKey);
    w.total += 1;
    const st = String(c.status || 'backlog').toLowerCase();
    if (st === 'done') w.counts.done += 1;
    else if (st === 'in-progress' || st === 'in_progress') w.counts.in_progress += 1;
    else if (st === 'review') w.counts.review += 1;
    else if (st === 'backlog') w.counts.backlog += 1;
    else w.counts.other += 1;

    if (c.status !== 'done') {
      const route = labels.find((l) => /^route-\d+$/i.test(l)) || null;
      const runner = runnerByCard ? formatCardRunner(runnerByCard.get(String(c.code || '').toLowerCase())) : null;
      const summary = {
        code: c.code,
        title: c.title,
        status: c.status,
        assignee: c.assignee,
        seg: segLabel ? segLabel.toLowerCase() : null,
        route,
        ...(runner ? { runner } : {}),
      };
      if (openDeps.length > 0) {
        w.counts.blocked += 1;
        w.blocked_cards.push({ ...summary, open_deps: openDeps });
      } else {
        w.counts.ready += 1;
        w.ready_cards.push(summary);
      }
    }
  }

  const epics = [];
  for (const [epic, wavesMap] of byEpic.entries()) {
    const waves = [...wavesMap.values()].map((w) => {
      w.ready_cards.sort((a, b) => cardNumOf(a.code) - cardNumOf(b.code));
      w.blocked_cards.sort((a, b) => cardNumOf(a.code) - cardNumOf(b.code));
      w.progress_pct = w.total > 0 ? Math.round((w.counts.done / w.total) * 100) : 0;
      if (w.total > 0 && w.counts.done === w.total) {
        w.status = 'done';
      } else if (w.counts.in_progress > 0 || w.counts.review > 0 || (w.counts.done > 0 && w.counts.done < w.total)) {
        w.status = 'active';
      } else if (w.ready_cards.length === 0 && w.blocked_cards.length > 0) {
        w.status = 'blocked';
      } else if (w.ready_cards.length > 0) {
        w.status = 'ready';
      } else {
        w.status = 'empty';
      }
      return w;
    }).sort(cmpWave);
    epics.push({ epic, waves });
  }

  epics.sort((a, b) => cmpStr(a.epic, b.epic));
  return epics;
}

function persistWavesState(projectRoot, epics, runnerVitals) {
  const livingDir = path.join(projectRoot, '.forma', 'living');
  if (!fs.existsSync(livingDir)) return false;
  const outPath = path.join(livingDir, 'waves-state.json');
  const prev = readJson(outPath, null);
  const prevBody = prev && Array.isArray(prev.epics)
    ? JSON.stringify({ epics: prev.epics, runnerVitals: prev.runnerVitals || null })
    : null;
  const nextBody = JSON.stringify({ epics, runnerVitals });
  if (prevBody === nextBody) return false;
  writeJsonAtomic(outPath, {
    version: 1,
    updatedAt: new Date().toISOString(),
    epics,
    runnerVitals,
  });
  return true;
}

/**
 * Aggregate all waves per epic, attach live runner vitals, and persist .forma/living/waves-state.json if .forma/living/ exists.
 * @param {string} projectRoot
 * @param {object} [opts]
 */
function buildWaves(projectRoot, opts = {}) {
  const cards = Array.isArray(opts.cards) ? opts.cards : readBoardCardsForWaves(projectRoot);
  const { runnerVitals, runnerByCard } = readRunnerVitals(projectRoot, opts);
  const epics = aggregateWavesFromCards(cards, { runnerByCard });
  if (opts.persist !== false) {
    try { persistWavesState(projectRoot, epics, runnerVitals); } catch { /* read-only fallback */ }
  }
  return { epics, runnerVitals };
}

module.exports = { buildWaves, aggregateWavesFromCards };
