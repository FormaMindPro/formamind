'use strict';

/**
 * V3 Dashboard State Aggregator (.forma/dashboard/data/v3-state.cjs).
 *
 * Composes live workspace state on top of:
 *   - data/v3-board-economy.cjs (cards, cardLinks, summary, waves, routes, economy)
 *   - data/v3-content.cjs       (graphs, goals, production, docs)
 *   - data/v3-forma-project.cjs (project, forma)
 *
 * Provides per-workspace in-memory caching with explicit invalidation for serve.js rebuilds.
 * Pure dependency-free Node.js CJS, strict ASCII (Prohibition 19),
 * zero project-specific traces (Prohibition 16), zero .env value reads (Prohibition 15).
 */

const path = require('path');
const { collectBoardEconomy } = require('./v3-board-economy.cjs');
const { collectContent } = require('./v3-content.cjs');
const { collectFormaAndProject } = require('./v3-forma-project.cjs');
const themePacks = require('../lib/theme-packs.cjs');

const DASHBOARD_ROOT = path.resolve(__dirname, '..');

const stateCache = new Map();

function resolveRoot(projectRoot) {
  return path.resolve(projectRoot || process.cwd());
}

/**
 * Return cached V3 state snapshot for a workspace root, or null if not cached.
 * @param {string} [projectRoot]
 * @returns {object|null}
 */
function getCachedV3State(projectRoot) {
  const entry = stateCache.get(resolveRoot(projectRoot));
  return entry ? entry.state : null;
}

/**
 * Invalidate cached V3 state for one workspace root, or all roots if omitted.
 * @param {string} [projectRoot]
 */
function invalidateV3State(projectRoot) {
  if (projectRoot) {
    stateCache.delete(resolveRoot(projectRoot));
  } else {
    stateCache.clear();
  }
}

/**
 * Build (or return cached) full V3 dashboard state snapshot for any Forma workspace.
 *
 * @param {string} [projectRoot]
 * @param {object} [opts] Optional `{ force?: boolean, fresh?: boolean, maxAgeMs?: number }`
 * @returns {object}
 */
function buildV3State(projectRoot, opts) {
  const root = resolveRoot(projectRoot);
  const options = opts && typeof opts === 'object' ? opts : {};
  const force = Boolean(options.force || options.fresh);
  const maxAgeMs = typeof options.maxAgeMs === 'number' ? options.maxAgeMs : null;

  if (!force) {
    const cached = stateCache.get(root);
    if (cached && (maxAgeMs === null || (Date.now() - cached.builtAt) <= maxAgeMs)) {
      return cached.state;
    }
  }

  const boardEconomy = collectBoardEconomy(root);
  const content = collectContent(root, {
    cards: boardEconomy.cards,
    summary: boardEconomy.summary,
  });
  const formaProject = collectFormaAndProject(root, {
    cards: boardEconomy.cards,
    economy: boardEconomy.economy,
  });

  const activeRunModel = String(
    (formaProject.forma && formaProject.forma.activePreset && formaProject.forma.activePreset.nodeMap
      && formaProject.forma.activePreset.nodeMap.Run && formaProject.forma.activePreset.nodeMap.Run.model)
      || ''
  ).trim().toLowerCase();

  const normRun = (s) => String(s || '')
    .replace(/`/g, '')
    .toLowerCase()
    .replace(/^account:[^/]+\//, '')
    .replace(/^[a-z0-9._-]+\//, '')
    .replace(/\s*\(.*?\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const activeRunNorm = normRun(activeRunModel);

  const byModelSource = {
    preset: { cards: 0, tokens: 0, usd: 0 },
    override: { cards: 0, tokens: 0, usd: 0 },
    unknown: { cards: 0 },
  };
  for (const card of Array.isArray(boardEconomy.cards) ? boardEconomy.cards : []) {
    const kitModel = card.kit && card.kit.parts && card.kit.parts.model ? String(card.kit.parts.model) : '';
    const spendModel = card.spend && card.spend.model ? String(card.spend.model) : '';
    const rawModel = String(card.kitModel || card.model || card.lastModel || kitModel || spendModel || '').trim();
    if (!rawModel || !activeRunModel) {
      card.modelSource = 'unknown';
      byModelSource.unknown.cards += 1;
      continue;
    }
    const cardNorm = normRun(rawModel);
    const matchesPreset = rawModel.toLowerCase() === activeRunModel || (cardNorm && activeRunNorm && cardNorm === activeRunNorm);
    const src = matchesPreset ? 'preset' : 'override';
    card.modelSource = src;
    byModelSource[src].cards += 1;
    byModelSource[src].tokens += Number(card.tokens || 0);
    byModelSource[src].usd += Number(card.estUsd || 0);
  }
  byModelSource.preset.usd = Number(byModelSource.preset.usd.toFixed(4));
  byModelSource.override.usd = Number(byModelSource.override.usd.toFixed(4));
  if (boardEconomy.economy && typeof boardEconomy.economy === 'object') {
    boardEconomy.economy.byModelSource = byModelSource;
  }

  const state = {
    generatedAt: new Date().toISOString(),
    project: formaProject.project,
    cards: boardEconomy.cards,
    cardLinks: boardEconomy.cardLinks,
    summary: boardEconomy.summary,
    waves: boardEconomy.waves,
    routes: boardEconomy.routes,
    contours: boardEconomy.contours,
    economy: boardEconomy.economy,
    graphs: content.graphs,
    goals: content.goals,
    forma: formaProject.forma,
    production: content.production,
    docs: content.docs,
    themes: themePacks.loadThemePacks(DASHBOARD_ROOT, root),
  };

  stateCache.set(root, { state, builtAt: Date.now() });
  return state;
}

module.exports = {
  buildV3State,
  invalidateV3State,
  getCachedV3State,
};
