'use strict';

/**
 * Unified 10-section project slice (01-analytics .. 10-template):
 * 1:1 link of num, kind, epic, goal_path, cards, active_wave,
 * docs (from archivist-queue.json / project/docs/),
 * and core (from core-precheck-*.json and verifier-runs.jsonl).
 * ASCII-only (prohibition 19); zero project traces (prohibition 16).
 */

const fs = require('fs');
const path = require('path');
const { cardFiles, parseFrontmatter } = require('../lib/card.cjs');
const { readJson, readIfExists, projectFile } = require('../lib/fs.cjs');
const i18n = require('../../i18n/index.cjs');
const { buildWaves } = require('./waves.cjs');
const { readJsonl } = require('./helpers.cjs');

const SECTION_SPECS = [
  { id: '01-analytics', num: '01', kind: 'analytics', goal: 'goal-analytics' },
  { id: '02-structure', num: '02', kind: 'structure', goal: 'goal-structure' },
  { id: '03-protocol', num: '03', kind: 'protocol', goal: 'goal-protocol' },
  { id: '04-resources', num: '04', kind: 'resources', goal: 'goal-resources' },
  { id: '05-balance', num: '05', kind: 'balance', goal: 'goal-balance' },
  { id: '06-discussion', num: '06', kind: 'discussion', goal: 'goal-discussion' },
  { id: '07-channels', num: '07', kind: 'channels', goal: 'goal-channels' },
  { id: '08-competencies', num: '08', kind: 'competencies', goal: 'goal-competencies' },
  { id: '09-results', num: '09', kind: 'results', goal: 'goal-results' },
  { id: '10-template', num: '10', kind: 'template', goal: 'goal-template' },
];

function parseProjectEpics(projectRoot) {
  const text = readIfExists(projectFile(projectRoot, 'PROJECT.md'));
  const byKind = {};
  if (!text) return byKind;
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => /<!--\s*k:epics\s*-->/.test(l));
  if (start < 0) return byKind;
  let inTable = false;
  for (let i = start + 1; i < lines.length; i += 1) {
    const l = lines[i];
    if (l.startsWith('|')) {
      inTable = true;
      const cells = l.split('|').map((s) => s.trim());
      if (cells.length >= 4) {
        const code = cells[1].replace(/`/g, '').toLowerCase();
        if (/^[a-z][a-z0-9-]*$/.test(code) && code !== 'code') {
          byKind[code] = { code, name: cells[2], purpose: cells[3] || '' };
        }
      }
    } else if (inTable || /^#/.test(l)) {
      break;
    }
  }
  return byKind;
}

function resolveGoalPath(projectRoot, spec) {
  for (const dirName of [spec.goal, spec.kind]) {
    const rel = `project/goals/${dirName}/GOAL.md`;
    if (fs.existsSync(path.join(projectRoot, rel))) return rel;
  }
  return null;
}

function countTocLeaves(items) {
  if (!Array.isArray(items)) return 0;
  let n = 0;
  for (const it of items) {
    if (!it || typeof it !== 'object') continue;
    if (Array.isArray(it.items)) n += countTocLeaves(it.items);
    else if (it.page) n += 1;
  }
  return n;
}

function readSectionDocsLive(projectRoot, livingDir, spec) {
  const secDir = path.join(projectRoot, 'project', 'docs', spec.id);
  let mdCount = 0;
  if (fs.existsSync(secDir)) {
    const stack = [secDir];
    while (stack.length) {
      const cur = stack.pop();
      let entries = [];
      try { entries = fs.readdirSync(cur, { withFileTypes: true }); } catch { continue; }
      for (const e of entries) {
        if (e.name.startsWith('.')) continue;
        const abs = path.join(cur, e.name);
        if (e.isDirectory()) stack.push(abs);
        else if (e.isFile() && e.name.endsWith('.md')) mdCount += 1;
      }
    }
  }
  const toc = readJson(path.join(secDir, '_toc.json'), null);
  const tocItems = toc ? countTocLeaves(toc.items) : 0;
  const draftExists = fs.existsSync(path.join(livingDir, 'archivist-drafts', `${spec.id}.md`));
  return { mdCount, tocItems, draftExists };
}

function readCorePrechecksBySlug(livingDir) {
  const map = new Map();
  if (!fs.existsSync(livingDir)) return map;
  try {
    for (const f of fs.readdirSync(livingDir).filter((x) => /^core-precheck-.*\.json$/i.test(x)).sort()) {
      const doc = readJson(path.join(livingDir, f), null);
      if (!doc || typeof doc !== 'object') continue;
      const slug = String(doc.epicSlug || f.replace(/^core-precheck-|\.json$/gi, '')).toLowerCase();
      map.set(slug, doc);
    }
  } catch { /* ignore */ }
  return map;
}

function matchesSectionEpic(epicText, spec, numPrefixRe) {
  const s = String(epicText || '').trim();
  if (!s) return false;
  if (numPrefixRe.test(s)) return true;
  if (s.toLowerCase() === spec.kind || s.toLowerCase() === spec.id) return true;
  return false;
}

function pickActiveWave(epicWaves) {
  if (!epicWaves || !Array.isArray(epicWaves.waves) || !epicWaves.waves.length) return null;
  const list = epicWaves.waves;
  const chosen = list.find((w) => w.status === 'active')
    || list.find((w) => w.status === 'ready')
    || list.find((w) => w.status === 'blocked')
    || list[list.length - 1];
  if (!chosen) return null;
  return {
    wave: chosen.wave,
    wave_num: chosen.wave_num,
    status: chosen.status,
    total: chosen.total,
    done: chosen.counts ? chosen.counts.done : 0,
    ready: chosen.ready_cards ? chosen.ready_cards.length : 0,
    blocked: chosen.blocked_cards ? chosen.blocked_cards.length : 0,
    progress_pct: chosen.progress_pct,
  };
}

function buildSections(projectRoot, opts = {}) {
  const livingDir = path.join(projectRoot, '.forma', 'living');
  const epicsMeta = parseProjectEpics(projectRoot);
  const archQueue = readJson(path.join(livingDir, 'archivist-queue.json'), null);
  const queueSections = new Map();
  if (archQueue && Array.isArray(archQueue.sections)) {
    for (const s of archQueue.sections) {
      if (!s) continue;
      if (s.id) queueSections.set(String(s.id), s);
      if (s.num) queueSections.set(String(s.num), s);
    }
  }

  const prechecks = readCorePrechecksBySlug(livingDir);
  const verifierRuns = readJsonl(path.join(livingDir, 'verifier-runs.jsonl'), 200);

  const cardRows = [];
  for (const file of cardFiles(projectRoot, (n) => /^card-\d+.*\.md$/.test(n))) {
    let raw;
    try { raw = fs.readFileSync(file, 'utf8'); } catch { continue; }
    const fm = parseFrontmatter(raw);
    const labels = Array.isArray(fm.labels) ? fm.labels : [];
    if (labels.includes('demo')) continue;
    const isDone = file.includes(`${path.sep}done${path.sep}`) || fm.status === 'done';
    const status = isDone ? 'done' : (fm.status || 'backlog');
    cardRows.push({
      epic: fm.epic || '',
      status,
      labels,
      humanFlag: !isDone && i18n.hasPhrase(raw, 'awaiting_decision'),
    });
  }

  const rawWaves = opts.waves !== undefined ? opts.waves : buildWaves(projectRoot, { persist: false });
  const wavesData = Array.isArray(rawWaves) ? rawWaves : (rawWaves && Array.isArray(rawWaves.epics) ? rawWaves.epics : []);

  return SECTION_SPECS.map((spec) => {
    const numInt = Number(spec.num);
    const numPrefixRe = new RegExp(`^\\s*${numInt}\\.(?!\\d)`);
    const meta = epicsMeta[spec.kind] || null;
    const epicName = (meta && meta.name) || null;
    const goalPath = resolveGoalPath(projectRoot, spec);

    const matchedCards = cardRows.filter((c) => (
      (epicName && c.epic === epicName)
      || matchesSectionEpic(c.epic, spec, numPrefixRe)
      || c.labels.includes(spec.goal)
    ));
    const cardsSummary = {
      total: matchedCards.length,
      done: 0,
      active: 0,
      backlog: 0,
      in_progress: 0,
      review: 0,
      awaiting_decision: 0,
    };
    for (const c of matchedCards) {
      if (c.status === 'done') {
        cardsSummary.done += 1;
      } else {
        cardsSummary.active += 1;
        if (c.status === 'backlog') cardsSummary.backlog += 1;
        else if (c.status === 'in-progress' || c.status === 'in_progress') cardsSummary.in_progress += 1;
        else if (c.status === 'review') cardsSummary.review += 1;
        if (c.humanFlag) cardsSummary.awaiting_decision += 1;
      }
    }

    const epicWaveEntry = wavesData.find((w) => (
      (epicName && w.epic === epicName) || matchesSectionEpic(w.epic, spec, numPrefixRe)
    ));
    const activeWave = pickActiveWave(epicWaveEntry);

    const qSec = queueSections.get(spec.id) || queueSections.get(spec.num) || null;
    const liveDocs = readSectionDocsLive(projectRoot, livingDir, spec);
    const fileCount = qSec && qSec.fileCount != null ? Number(qSec.fileCount) : liveDocs.mdCount;
    const tocItems = qSec && qSec.tocItems != null ? Number(qSec.tocItems) : liveDocs.tocItems;
    const docsStatus = (qSec && qSec.status) || (fileCount > 1 ? 'structured' : fileCount === 1 ? 'readme_only' : 'empty');

    const docs = {
      status: docsStatus,
      fileCount,
      tocItems,
      completenessPct: qSec && qSec.completenessPct != null ? Number(qSec.completenessPct) : null,
      articlesCount: qSec && qSec.articlesCount != null ? Number(qSec.articlesCount) : tocItems,
      subsections: qSec && Array.isArray(qSec.subsections) ? qSec.subsections : [],
      pendingDraftCards: qSec && qSec.pendingDraftCards != null ? Number(qSec.pendingDraftCards) : 0,
      pendingCloseCards: qSec && qSec.pendingCloseCards != null
        ? Number(qSec.pendingCloseCards)
        : (qSec && qSec.pendingCards != null ? Number(qSec.pendingCards) : 0),
      draftExists: qSec && qSec.draftExists != null ? Boolean(qSec.draftExists) : liveDocs.draftExists,
      updatedAt: (qSec && qSec.updatedAt) || null,
    };

    const precheck = prechecks.get(spec.kind) || prechecks.get(spec.id) || null;
    const secVerifierRuns = verifierRuns.filter((r) => (
      r && (
        String(r.epic || '').toLowerCase() === spec.kind
        || String(r.epic || '').toLowerCase() === spec.id
        || (epicName && r.epic === epicName)
        || matchesSectionEpic(r.epic, spec, numPrefixRe)
      )
    ));
    let verifierOkCount = 0;
    let verifierFailCount = 0;
    for (const r of secVerifierRuns) {
      const failed = (r.exit_code != null && r.exit_code !== 0)
        || (Number(r.failed) || 0) > 0
        || r.suite_empty === true
        || r.ok === false
        || Boolean(r.error);
      if (failed) verifierFailCount += 1;
      else verifierOkCount += 1;
    }
    const lastVer = secVerifierRuns.length ? secVerifierRuns[secVerifierRuns.length - 1] : null;

    const core = {
      precheckPresent: Boolean(precheck),
      generatedAt: (precheck && precheck.generatedAt) || null,
      readyForCore: precheck ? Boolean(precheck.readyForCore) : false,
      cardCount: precheck && precheck.cardCount != null ? Number(precheck.cardCount) : 0,
      volumeThreshold: precheck && precheck.volumeThreshold != null ? Number(precheck.volumeThreshold) : null,
      formFindingsCount: precheck && precheck.formFindings && precheck.formFindings.count != null
        ? Number(precheck.formFindings.count)
        : 0,
      gates: precheck && Array.isArray(precheck.gates) ? precheck.gates : [],
      lastVerifierRun: lastVer ? {
        run_id: lastVer.run_id || null,
        ts: lastVer.ts || null,
        suite: lastVer.suite || null,
        exit_code: lastVer.exit_code != null ? lastVer.exit_code : null,
        passed: lastVer.passed != null ? lastVer.passed : null,
        failed: lastVer.failed != null ? lastVer.failed : null,
      } : null,
      verifierOkCount,
      verifierFailCount,
    };

    return {
      id: spec.id,
      num: spec.num,
      kind: spec.kind,
      epic: epicName || (qSec && qSec.title) || (precheck && precheck.epic) || spec.id,
      goal: spec.goal,
      goal_path: goalPath,
      cards: cardsSummary,
      active_wave: activeWave,
      docs,
      core,
    };
  });
}

module.exports = { SECTION_SPECS, buildSections };
