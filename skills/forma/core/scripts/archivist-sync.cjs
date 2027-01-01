#!/usr/bin/env node
'use strict';

/**
 * archivist-sync.cjs - model-free documentation queue builder, draft generator,
 * and cycle consolidation runner for Archivist.
 *
 * Keeps project documentation (project/docs/01..10 + nested _toc.json) and drafts
 * (.forma/living/archivist-drafts/) aligned with confirmed card outcomes,
 * experience notes, pipelines, and catalog structure without spending LLM tokens
 * on discovery or empty diffs.
 *
 * Flow:
 *   1) Model-free scan -> .forma/living/archivist-queue.json (0 tokens)
 *   2) --event accept -> refreshes queue; synthesizes drafts into .forma/living/archivist-drafts/
 *      (runs immediately on Tier 1 free model, or batches every N cards on metered fallback)
 *   3) --event close / --consolidate -> synthesizes confirmed delta into project/docs/01..10/
 *      and updates per-section _toc.json, strips internal board codes, runs docs-privacy.cjs
 *
 * Usage:
 *   node .forma/scripts/archivist-sync.cjs --scan [--card NNN] [--json] [--root <dir>]
 *   node .forma/scripts/archivist-sync.cjs --bg --event accept|close|idle [--card NNN] [--root <dir>]
 *   node .forma/scripts/archivist-sync.cjs --draft [--card NNN] [--dry-run] [--root <dir>]
 *   node .forma/scripts/archivist-sync.cjs --consolidate [--dry-run] [--root <dir>]
 *   node .forma/scripts/archivist-sync.cjs --baseline-archive [--before N] [--json] [--root <dir>]
 *   node .forma/scripts/archivist-sync.cjs --self-test
 *
 * ASCII-only executable script (prohibition 19); no project traces (prohibition 16).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { acquireLock, releaseLock, isPidAlive } = require('./lease-lock.cjs');

const ROOT = path.resolve(__dirname, '../..');
const STALE_LOCK_MS = 10 * 60 * 1000;
const IDLE_TTL_HOURS = 12;

const SECTIONS_SCHEMA = [
  {
    id: '01-analytics',
    num: '01',
    order: 1,
    title_en: '1. Value and resources of creation',
    title_ru: '1. \u0426\u0435\u043d\u043d\u043e\u0441\u0442\u044c \u0438 \u0440\u0435\u0441\u0443\u0440\u0441\u044b \u0441\u043e\u0437\u0434\u0430\u043d\u0438\u044f',
    keywords: /\b(econom|token|cost|price|spend|rate|model|broker|analytics|budget|go-cost|openrouter|opencode)\b/i,
    goals: ['goal-analytics'],
    subsections: [
      { id: 'overview', title_en: 'Overview', title_ru: '\u041e\u0431\u0437\u043e\u0440' },
      { id: 'model-economy', title_en: 'Model economy', title_ru: '\u042d\u043a\u043e\u043d\u043e\u043c\u0438\u043a\u0430 \u043c\u043e\u0434\u0435\u043b\u0435\u0439' },
      { id: 'token-metrics', title_en: 'Token & time metrics', title_ru: '\u041c\u0435\u0442\u0440\u0438\u043a\u0438 \u0442\u043e\u043a\u0435\u043d\u043e\u0432 \u0438 \u0432\u0440\u0435\u043c\u0435\u043d\u0438' },
      { id: 'value-analysis', title_en: 'Value & ROI analysis', title_ru: '\u0410\u043d\u0430\u043b\u0438\u0437 \u0446\u0435\u043d\u043d\u043e\u0441\u0442\u0438' },
    ],
  },
  {
    id: '02-structure',
    num: '02',
    order: 2,
    title_en: '2. Documentation and project structure',
    title_ru: '2. \u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f \u0438 \u0441\u0442\u0440\u0443\u043a\u0442\u0443\u0440\u0430 \u043f\u0440\u043e\u0435\u043a\u0442\u0430',
    keywords: /\b(structure|docs|roadmap|toc|_toc|manual|forma-dashboard|antigravity-app|documentation|archivist)\b/i,
    goals: ['goal-structure'],
    subsections: [
      { id: 'architecture', title_en: 'Architecture', title_ru: '\u0410\u0440\u0445\u0438\u0442\u0435\u043a\u0442\u0443\u0440\u0430' },
      { id: 'workspace-map', title_en: 'Directory & workspace map', title_ru: '\u041a\u0430\u0440\u0442\u0430 \u043a\u0430\u0442\u0430\u043b\u043e\u0433\u043e\u0432' },
      { id: 'docs-tree', title_en: 'Documentation tree & TOC', title_ru: '\u0414\u0435\u0440\u0435\u0432\u043e \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u0438' },
      { id: 'knowledge-graphs', title_en: 'Knowledge graphs', title_ru: '\u0413\u0440\u0430\u0444\u044b \u0437\u043d\u0430\u043d\u0438\u0439' },
    ],
  },
  {
    id: '03-protocol',
    num: '03',
    order: 3,
    title_en: '3. Task management',
    title_ru: '3. \u0423\u043f\u0440\u0430\u0432\u043b\u0435\u043d\u0438\u0435 \u0437\u0430\u0434\u0430\u0447\u0430\u043c\u0438',
    keywords: /\b(protocol|route|plumb|kit|spec|core|intent|board|card-move|hook|check-ready|sync-engines|skill|caveman)\b/i,
    goals: ['goal-protocol'],
    subsections: [
      { id: 'protocol-roles', title_en: 'Protocol roles', title_ru: '\u0420\u043e\u043b\u0438 \u043f\u0440\u043e\u0442\u043e\u043a\u043e\u043b\u0430' },
      { id: 'architecture', title_en: 'Architecture', title_ru: '\u0410\u0440\u0445\u0438\u0442\u0435\u043a\u0442\u0443\u0440\u0430' },
      { id: 'runbooks', title_en: 'Instructions & Runbooks', title_ru: '\u0418\u043d\u0441\u0442\u0440\u0443\u043a\u0446\u0438\u0438 \u0438 \u0440\u0430\u043d\u0431\u0443\u043a\u0438' },
      { id: 'experience-templates', title_en: 'Experience & Templates', title_ru: '\u041e\u043f\u044b\u0442 \u0438 \u0448\u0430\u0431\u043b\u043e\u043d\u044b' },
    ],
  },
  {
    id: '04-resources',
    num: '04',
    order: 4,
    title_en: '4. Project resources',
    title_ru: '4. \u0420\u0435\u0441\u0443\u0440\u0441\u044b \u043f\u0440\u043e\u0435\u043a\u0442\u0430',
    keywords: /\b(resource|asset|describer|media|image|video|audio|prompt|reference|vars|env|cli|scanner|magnific|s3)\b/i,
    goals: ['goal-resources'],
    subsections: [
      { id: 'resource-catalogs', title_en: 'Resource catalogs', title_ru: '\u041a\u0430\u0442\u0430\u043b\u043e\u0433\u0438 \u0440\u0435\u0441\u0443\u0440\u0441\u043e\u0432' },
      { id: 'media-assets', title_en: 'Media & assets', title_ru: '\u041c\u0435\u0434\u0438\u0430 \u0438 \u0430\u0441\u0441\u0435\u0442\u044b' },
      { id: 'integrations-env', title_en: 'Integrations & environments', title_ru: '\u0418\u043d\u0442\u0435\u0433\u0440\u0430\u0446\u0438\u0438 \u0438 \u043e\u043a\u0440\u0443\u0436\u0435\u043d\u0438\u044f' },
    ],
  },
  {
    id: '05-balance',
    num: '05',
    order: 5,
    title_en: '5. Balance',
    title_ru: '5. \u0411\u0430\u043b\u0430\u043d\u0441',
    keywords: /\b(balance|journal|threshold|limit|error|fix|bug|stop|guard|privacy|secret|credential|health)\b/i,
    goals: ['goal-balance'],
    subsections: [
      { id: 'balance-thresholds', title_en: 'Balance & Thresholds', title_ru: '\u0411\u0430\u043b\u0430\u043d\u0441 \u0438 \u043f\u043e\u0440\u043e\u0433\u0438' },
      { id: 'error-journal', title_en: 'Error log & root causes', title_ru: '\u0416\u0443\u0440\u043d\u0430\u043b \u043e\u0448\u0438\u0431\u043e\u043a \u0438 \u043f\u0440\u0438\u0447\u0438\u043d\u044b' },
      { id: 'guards-privacy', title_en: 'Guards & privacy', title_ru: '\u0417\u0430\u0449\u0438\u0442\u044b \u0438 \u043f\u0440\u0438\u0432\u0430\u0442\u043d\u043e\u0441\u0442\u044c' },
    ],
  },
  {
    id: '06-discussion',
    num: '06',
    order: 6,
    title_en: '6. Discussion of affairs',
    title_ru: '6. \u041e\u0431\u0441\u0443\u0436\u0434\u0435\u043d\u0438\u0435 \u0434\u0435\u043b',
    keywords: /\b(discussion|interview|decision|question|choice|brief|agree)\b/i,
    goals: ['goal-discussion'],
    subsections: [
      { id: 'decisions', title_en: 'Decisions & agreements', title_ru: '\u0420\u0435\u0448\u0435\u043d\u0438\u044f \u0438 \u0434\u043e\u0433\u043e\u0432\u043e\u0440\u0451\u043d\u043d\u043e\u0441\u0442\u0438' },
      { id: 'interviews-briefs', title_en: 'Interviews & briefs', title_ru: '\u0418\u043d\u0442\u0435\u0440\u0432\u044c\u044e \u0438 \u0431\u0440\u0438\u0444\u044b' },
      { id: 'open-questions', title_en: 'Open questions', title_ru: '\u041e\u0442\u043a\u0440\u044b\u0442\u044b\u0435 \u0432\u043e\u043f\u0440\u043e\u0441\u044b' },
    ],
  },
  {
    id: '07-channels',
    num: '07',
    order: 7,
    title_en: '7. Production process',
    title_ru: '7. \u041f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u0435\u043d\u043d\u044b\u0439 \u043f\u0440\u043e\u0446\u0435\u0441\u0441',
    keywords: /\b(channel|pipeline|deploy|build|release|site|astro|coolify|installer|plugin|ci|publish|workflow|sequence)\b/i,
    goals: ['goal-channels', 'goal-01'],
    subsections: [
      { id: 'pipelines-builds', title_en: 'Pipelines and builds', title_ru: '\u041a\u043e\u043d\u0432\u0435\u0439\u0435\u0440\u044b \u0438 \u0441\u0431\u043e\u0440\u043a\u0438' },
      { id: 'deploy-releases', title_en: 'Deploy & releases', title_ru: '\u0414\u0435\u043f\u043b\u043e\u0439 \u0438 \u0440\u0435\u043b\u0438\u0437\u044b' },
      { id: 'automation-hooks', title_en: 'Automation & hooks', title_ru: '\u0410\u0432\u0442\u043e\u043c\u0430\u0442\u0438\u0437\u0430\u0446\u0438\u044f \u0438 \u0445\u0443\u043a\u0438' },
    ],
  },
  {
    id: '08-competencies',
    num: '08',
    order: 8,
    title_en: '8. Competences and audience',
    title_ru: '8. \u041a\u043e\u043c\u043f\u0435\u0442\u0435\u043d\u0446\u0438\u0438 \u0438 \u0430\u0443\u0434\u0438\u0442\u043e\u0440\u0438\u044f',
    keywords: /\b(competenc|experience|role|agent|profile|run-|audience|training|extract)\b/i,
    goals: ['goal-competencies'],
    subsections: [
      { id: 'role-profiles', title_en: 'Role profiles', title_ru: '\u041f\u0440\u043e\u0444\u0438\u043b\u0438 \u0440\u043e\u043b\u0435\u0439' },
      { id: 'skills-tooling', title_en: 'Skills & tooling', title_ru: '\u0421\u043a\u0438\u043b\u043b\u044b \u0438 \u0438\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442\u044b' },
      { id: 'audience-training', title_en: 'Audience & training', title_ru: '\u0410\u0443\u0434\u0438\u0442\u043e\u0440\u0438\u044f \u0438 \u043e\u0431\u0443\u0447\u0435\u043d\u0438\u0435' },
    ],
  },
  {
    id: '09-results',
    num: '09',
    order: 9,
    title_en: '9. Goal achievement',
    title_ru: '9. \u0414\u043e\u0441\u0442\u0438\u0436\u0435\u043d\u0438\u0435 \u0446\u0435\u043b\u0435\u0439',
    keywords: /\b(result|product|feature|deliverable|ui|tab|api|dictation|transcri|asr|whisper|gigaam)\b/i,
    goals: ['goal-results'],
    subsections: [
      { id: 'checks-acceptance', title_en: 'Checks and acceptance', title_ru: '\u041f\u0440\u043e\u0432\u0435\u0440\u043a\u0438 \u0438 \u043f\u0440\u0438\u0451\u043c\u043a\u0430' },
      { id: 'architecture', title_en: 'Architecture', title_ru: '\u0410\u0440\u0445\u0438\u0442\u0435\u043a\u0442\u0443\u0440\u0430' },
      { id: 'pipelines-builds', title_en: 'Pipelines & Builds', title_ru: '\u041a\u043e\u043d\u0432\u0435\u0439\u0435\u0440\u044b \u0438 \u0441\u0431\u043e\u0440\u043a\u0438' },
      { id: 'runbooks', title_en: 'Instructions & Runbooks', title_ru: '\u0418\u043d\u0441\u0442\u0440\u0443\u043a\u0446\u0438\u0438 \u0438 \u0440\u0430\u043d\u0431\u0443\u043a\u0438' },
    ],
  },
  {
    id: '10-template',
    num: '10',
    order: 10,
    title_en: '10. Project template',
    title_ru: '10. \u0428\u0430\u0431\u043b\u043e\u043d \u043f\u0440\u043e\u0435\u043a\u0442\u0430',
    keywords: /\b(template|scaffold|reusable|portable|pattern|starter|playbook|guide|schema)\b/i,
    goals: ['goal-template'],
    subsections: [
      { id: 'experience-templates', title_en: 'Experience and templates', title_ru: '\u041e\u043f\u044b\u0442 \u0438 \u0448\u0430\u0431\u043b\u043e\u043d\u044b' },
      { id: 'reusable-patterns', title_en: 'Reusable patterns', title_ru: '\u041f\u0435\u0440\u0435\u043d\u043e\u0441\u0438\u043c\u044b\u0435 \u043f\u0430\u0442\u0442\u0435\u0440\u043d\u044b' },
      { id: 'starter-schemas', title_en: 'Starter schemas & playbooks', title_ru: '\u0421\u0445\u0435\u043c\u044b \u0438 \u043f\u043b\u0435\u0439\u0431\u0443\u043a\u0438' },
    ],
  },
];
const TEN_SECTIONS = SECTIONS_SCHEMA;

const EPIC_SECTION_MAP = [
  [/^\s*10\./, '10-template'],
  [/^\s*1\.(?!\d)/, '01-analytics'],
  [/^\s*2\./, '02-structure'],
  [/^\s*3\./, '03-protocol'],
  [/^\s*4\./, '04-resources'],
  [/^\s*5\./, '05-balance'],
  [/^\s*6\./, '06-discussion'],
  [/^\s*7\./, '07-channels'],
  [/^\s*8\./, '08-competencies'],
  [/^\s*9\./, '09-results']
];

function parseArgs(argv) {
  const o = {
    scan: false, bg: false, draft: false, consolidate: false, baselineArchive: false,
    syncGoals: false, checkGoals: false, goal: null,
    dryRun: false, json: false, selfTest: false, force: false,
    event: 'idle', card: null, batch: null, before: null, root: null
  };
  for (let i = 0; i < argv.length; i += 1) {
    const v = argv[i];
    if (v === '--scan') o.scan = true;
    else if (v === '--bg') o.bg = true;
    else if (v === '--draft') o.draft = true;
    else if (v === '--consolidate') o.consolidate = true;
    else if (v === '--baseline-archive') o.baselineArchive = true;
    else if (v === '--sync-goals') o.syncGoals = true;
    else if (v === '--check-goals') o.checkGoals = true;
    else if (v === '--goal') o.goal = String(argv[++i] || '');
    else if (v === '--dry-run') o.dryRun = true;
    else if (v === '--json') o.json = true;
    else if (v === '--self-test') o.selfTest = true;
    else if (v === '--force') o.force = true;
    else if (v === '--event') o.event = String(argv[++i] || 'idle');
    else if (v === '--card') o.card = String(argv[++i] || '');
    else if (v === '--batch') o.batch = Math.max(1, Number(argv[++i]) || 1);
    else if (v === '--before') o.before = Number(argv[++i]) || null;
    else if (v === '--root') o.root = String(argv[++i] || '');
    else { console.error('archivist-sync: unknown argument ' + v); process.exit(1); }
  }
  if (!o.scan && !o.bg && !o.draft && !o.consolidate && !o.baselineArchive && !o.syncGoals && !o.checkGoals && !o.selfTest) o.scan = true;
  return o;
}

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

function writeJson(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(obj, null, 2) + '\n', 'utf8');
}

function queuePathFor(root) { return path.join(root, '.forma', 'living', 'archivist-queue.json'); }
function statePathFor(root) { return path.join(root, '.forma', 'living', 'archivist-state.json'); }
function draftsDirFor(root) { return path.join(root, '.forma', 'living', 'archivist-drafts'); }
function lockPathFor(root) { return path.join(root, '.forma', 'dashboard', '.cache', 'archivist-sync.lock'); }
function pendingFlagPathFor(root) { return path.join(root, '.forma', 'living', 'archivist-pending.flag'); }
function errorsLogPathFor(root) { return path.join(root, '.forma', 'living', 'archivist-errors.log'); }

function isFresh(file, ttlHours) {
  if (!ttlHours || ttlHours <= 0) return false;
  try {
    return (Date.now() - fs.statSync(file).mtimeMs) < ttlHours * 3600 * 1000;
  } catch { return false; }
}

function parseCardMetadata(text, filePath) {
  const fm = {};
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (m) {
    for (const line of m[1].split(/\r?\n/)) {
      const kv = line.match(/^([A-Za-z0-9_]+)\s*:\s*(.+)$/);
      if (!kv) continue;
      let val = kv[2].trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      fm[kv[1]] = val;
    }
  }
  const h1 = (text.match(/^#\s+(.+)$/m) || [])[1] || path.basename(filePath, '.md');
  const titleClean = h1.replace(/^card-\d+\s*[\u00b7\-:]\s*/i, '').trim();
  const labels = [];
  if (fm.labels) {
    for (const item of fm.labels.replace(/^\[|\]$/g, '').split(',')) {
      const clean = item.trim().replace(/^["']|["']$/g, '');
      if (clean) labels.push(clean);
    }
  }
  const goalRefs = [];
  for (const l of labels) {
    if (l.startsWith('goal-') || l.startsWith('global-')) goalRefs.push(l);
    else if (l.startsWith('for-goal:')) goalRefs.push(l.slice('for-goal:'.length).trim());
    else if (/^from-card-\d+$/i.test(l)) goalRefs.push(l.slice('from-'.length).toLowerCase());
  }
  const goal = labels.find(l => l.startsWith('goal-')) || '';
  const taskMatch = text.match(/\r?\n##\s+Task\r?\n([\s\S]*?)(?=\r?\n##\s+|$)/i);
  const kitMatch = text.match(/\r?\n##\s+Kit\r?\n([\s\S]*?)(?=\r?\n##\s+|$)/i);
  const resultMatch = text.match(/\r?\n##\s+(?:Result|\u0420\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442)\r?\n([\s\S]*?)$/i);

  const taskLine = taskMatch ? taskMatch[1].trim().split(/\r?\n/)[0] || '' : '';
  const delivers = taskLine.includes('|') ? (taskLine.split('|')[1] || '').trim() : taskLine.slice(0, 300);
  const resultText = resultMatch ? resultMatch[1].trim() : '';
  const kitText = kitMatch ? kitMatch[1].trim() : '';

  const files = new Set();
  const combined = kitText + '\n' + resultText;
  for (const pm of combined.matchAll(/`([A-Za-z0-9_./\\-]+\.[a-zA-Z0-9]{1,8})`/g)) {
    const p = pm[1].replace(/\\/g, '/');
    if (!p.includes('*')) files.add(p);
  }
  const codeMatch = path.basename(filePath).match(/^(card-\d+)/i);
  const cardCode = codeMatch ? codeMatch[1].toLowerCase() : path.basename(filePath, '.md');
  const cardNum = cardCode.replace(/^card-/, '');
  const hash = crypto.createHash('sha1').update(cardCode + '\n' + (fm.status || '') + '\n' + resultText + '\n' + delivers).digest('hex').slice(0, 12);

  return {
    code: cardCode,
    num: cardNum,
    file: filePath,
    status: String(fm.status || ''),
    assignee: String(fm.assignee || ''),
    epic: String(fm.epic || ''),
    labels,
    goal,
    goalRefs: Array.from(new Set(goalRefs.filter(Boolean))),
    title: titleClean,
    delivers: delivers.slice(0, 320),
    result: resultText.slice(0, 1200),
    files: Array.from(files).slice(0, 20),
    modified: String(fm.modified || fm.completedAt || ''),
    hash
  };
}

function countKeywordHits(regex, blob) {
  if (!regex || !blob) return 0;
  const flags = regex.flags.indexOf('g') >= 0 ? regex.flags : (regex.flags + 'g');
  const gRe = new RegExp(regex.source, flags);
  const hits = new Set();
  let m;
  while ((m = gRe.exec(blob)) !== null) {
    hits.add(String(m[0]).toLowerCase());
    if (hits.size >= 8) break;
  }
  return hits.size;
}

function mapCardToSections(card) {
  let primary = null;
  for (const [re, sec] of EPIC_SECTION_MAP) {
    if (re.test(card.epic || '')) { primary = sec; break; }
  }
  const blob = [card.title, card.delivers, card.result, (card.files || []).join(' ')].join('\n');
  if (!primary && card.goal) {
    const byGoal = SECTIONS_SCHEMA.find(s => s.goals.includes(card.goal));
    if (byGoal) primary = byGoal.id;
  }
  if (!primary) {
    let bestHits = 0;
    for (const s of SECTIONS_SCHEMA) {
      const hits = countKeywordHits(s.keywords, blob);
      if (hits > bestHits) { bestHits = hits; primary = s.id; }
    }
  }
  if (!primary) primary = '09-results';

  let secondary = null;
  if (card.goal) {
    const goalSec = SECTIONS_SCHEMA.find(s => s.goals.includes(card.goal));
    if (goalSec && goalSec.id !== primary) secondary = goalSec.id;
  }
  if (!secondary && /\.(md|json)$/i.test((card.files || []).join(' ')) && /\b(template|scaffold|reusable|portable|playbook)\b/i.test(blob)) {
    if (primary !== '10-template') secondary = '10-template';
  }
  if (!secondary) {
    let bestSecHits = 2;
    for (const s of SECTIONS_SCHEMA) {
      if (s.id === primary) continue;
      const hits = countKeywordHits(s.keywords, blob);
      if (hits > bestSecHits) { bestSecHits = hits; secondary = s.id; }
    }
  }
  return secondary ? [primary, secondary] : [primary];
}

function collectEnvSecretValues(root) {
  const secrets = [];
  const envFile = path.join(root, '.env');
  if (!fs.existsSync(envFile)) return secrets;
  try {
    for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/);
      if (!m) continue;
      const name = m[1];
      // Do not mask non-secret resource/config flags
      if (/^FORMA_RES_/i.test(name) || name === 'FORMA_ALLOW_SYSTEM_SCAN') continue;
      const val = m[2].trim().replace(/^["']|["']$/g, '');
      if (val.length >= 12 && !/^(true|false|null|none|opencode|subscription)$/i.test(val)) {
        secrets.push({ name, val });
      }
    }
  } catch {}
  return secrets;
}

function scrubTextBasic(text, secrets) {
  let out = String(text || '');
  for (const s of secrets || []) {
    if (s.val) out = out.split(s.val).join('[[' + s.name + ']]');
  }
  out = out.replace(/\b(sk-[A-Za-z0-9_-]{16,}|sk-or-v1-[A-Za-z0-9_-]{16,}|ghp_[A-Za-z0-9]{20,})\b/g, '[[TOKEN]]');
  return out;
}

function stripInternalBoardWords(text) {
  return String(text || '')
    .replace(/\bcard-\d+\b/gi, '')
    .replace(/\broute-\d+\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function collectTocFolderTitles(items, map) {
  for (const item of Array.isArray(items) ? items : []) {
    if (!item || typeof item !== 'object') continue;
    const lbl = item.title && typeof item.title === 'object' ? (item.title.ru || item.title.en || '') : String(item.title || '');
    const findFirstPage = (node) => {
      if (!node || typeof node !== 'object') return '';
      if (typeof node.page === 'string' && node.page) return node.page;
      if (Array.isArray(node.items)) {
        for (const ch of node.items) {
          const p = findFirstPage(ch);
          if (p) return p;
        }
      }
      return '';
    };
    const firstPage = findFirstPage(item);
    const folder = String(firstPage).split('/')[0];
    if (folder && lbl && !map.has(folder)) map.set(folder, lbl);
  }
}

function countTocLeaves(items) {
  let n = 0;
  for (const item of Array.isArray(items) ? items : []) {
    if (!item || typeof item !== 'object') continue;
    if (typeof item.page === 'string' && item.page !== 'README.md') n += 1;
    if (Array.isArray(item.items)) n += countTocLeaves(item.items);
  }
  return n;
}

function scanDocsInventory(root) {
  const docsDir = path.join(root, 'project', 'docs');
  const rootToc = readJson(path.join(docsDir, '_toc.json'), { items: [] });
  const titleByPage = new Map();
  collectTocFolderTitles(rootToc.items, titleByPage);
  const draftsDir = draftsDirFor(root);
  const out = [];
  for (const sec of SECTIONS_SCHEMA) {
    const dir = path.join(docsDir, sec.id);
    let fileCount = 0;
    let articlesCount = 0;
    let hasReadme = false;
    let bytes = 0;
    let tocItems = 0;
    let updatedAt = null;
    let subToc = null;
    if (fs.existsSync(dir)) {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!e.isFile()) continue;
        const st = fs.statSync(path.join(dir, e.name));
        fileCount += 1;
        bytes += st.size;
        if (/\.md$/i.test(e.name)) {
          if (e.name.toLowerCase() === 'readme.md') {
            if (st.size > 0) hasReadme = true;
          } else {
            articlesCount += 1;
          }
        }
        const iso = st.mtime.toISOString();
        if (!updatedAt || iso > updatedAt) updatedAt = iso;
      }
      subToc = readJson(path.join(dir, '_toc.json'), null);
      if (subToc && Array.isArray(subToc.items)) tocItems = subToc.items.length;
    }
    const tocList = subToc && Array.isArray(subToc.items) ? subToc.items : [];
    const subsections = (sec.subsections || []).map((sub) => {
      const grp = tocList.find((x) => x && x.title && (x.title.ru === sub.title_ru || x.title.en === sub.title_en));
      const itemsCount = grp ? countTocLeaves(grp.items || []) : 0;
      return {
        id: sub.id,
        title_ru: sub.title_ru,
        title_en: sub.title_en,
        present: Boolean(grp),
        itemsCount,
      };
    });
    const draftFile = path.join(draftsDir, sec.id + '.md');
    const draftExists = fs.existsSync(draftFile);
    out.push({
      id: sec.id,
      num: sec.num,
      order: sec.order,
      title: titleByPage.get(sec.id) || sec.title_ru || sec.id,
      title_en: sec.title_en || sec.id,
      fileCount,
      articlesCount,
      hasReadme,
      bytes,
      tocItems,
      subsections,
      draftExists,
      updatedAt,
      pendingCards: 0,
      pendingDraftCards: 0,
      pendingCloseCards: 0,
      totalMappedCards: 0,
      archivedMappedCards: 0,
      completenessPct: 0,
      status: fileCount === 0 ? 'empty' : (tocItems > 0 ? 'structured' : 'readme_only')
    });
  }
  return out;
}

function collectCards(root, onlyCardArg) {
  const featuresDir = path.join(root, '.devtool', 'features');
  const secrets = collectEnvSecretValues(root);
  const cards = [];
  const normFilter = onlyCardArg ? String(onlyCardArg).toLowerCase().replace(/^card-/, '') : null;
  for (const [lane, dir] of [['active', featuresDir], ['done', path.join(featuresDir, 'done')]]) {
    if (!fs.existsSync(dir)) continue;
    let names = [];
    try { names = fs.readdirSync(dir).filter(f => f.startsWith('card-') && f.endsWith('.md')).sort(); } catch { continue; }
    for (const f of names) {
      const numMatch = f.match(/^card-(\d+)/i);
      const num = numMatch ? numMatch[1] : '';
      if (normFilter && num !== normFilter && !f.toLowerCase().includes(normFilter)) continue;
      const abs = path.join(dir, f);
      let raw;
      try { raw = fs.readFileSync(abs, 'utf8'); } catch { continue; }
      const meta = parseCardMetadata(raw, abs);
      meta.file = path.relative(root, abs).replace(/\\/g, '/');
      if (lane === 'active' && meta.status !== 'review' && meta.status !== 'done' && !normFilter) continue;
      meta.lane = lane;
      meta.delivers = scrubTextBasic(meta.delivers, secrets);
      meta.result = scrubTextBasic(meta.result, secrets);
      meta.sections = mapCardToSections(meta);
      meta.primarySection = meta.sections[0] || '09-results';
      meta.secondarySection = meta.sections[1] || null;
      cards.push(meta);
    }
  }
  cards.sort((a, b) => (Number(b.num) || 0) - (Number(a.num) || 0));
  return cards;
}

function scanQueue(root, opts) {
  const state = readJson(statePathFor(root), { version: 1, drafted: {}, archived: {}, lastRunAt: null });
  const cards = collectCards(root, null);
  const sections = scanDocsInventory(root);
  const secMap = new Map(sections.map(s => [s.id, s]));

  const queue = [];
  let pendingAcceptCount = 0;
  let pendingCloseCount = 0;

  for (const c of cards) {
    const isArchived = state.archived && state.archived[c.code] === c.hash;
    const isDrafted = state.drafted && state.drafted[c.code] === c.hash;
    for (const sid of c.sections) {
      const s = secMap.get(sid);
      if (s) {
        s.totalMappedCards += 1;
        if (isArchived) s.archivedMappedCards += 1;
      }
    }
    if (isArchived && !(opts && opts.force)) continue;

    const needsConsolidate = (c.status === 'done' || c.lane === 'done') && !isArchived;
    const needsDraft = !isDrafted && !isArchived;
    if (!needsConsolidate && !needsDraft && !(opts && opts.card)) continue;

    if (needsDraft) pendingAcceptCount += 1;
    if (needsConsolidate) pendingCloseCount += 1;
    for (const sid of c.sections) {
      const s = secMap.get(sid);
      if (s) {
        s.pendingCards += 1;
        if (needsDraft) s.pendingDraftCards += 1;
        if (needsConsolidate) s.pendingCloseCards += 1;
      }
    }
    queue.push({
      code: c.code,
      num: c.num,
      status: c.status,
      lane: c.lane,
      epic: c.epic,
      goal: c.goal,
      title: c.title,
      delivers: c.delivers,
      result: c.result,
      files: c.files,
      primarySection: c.primarySection,
      secondarySection: c.secondarySection,
      sections: c.sections,
      hash: c.hash,
      needsDraft,
      needsConsolidate
    });
  }

  for (const s of sections) {
    let pct = 0;
    if (s.hasReadme) pct += 20;
    if (s.tocItems > 0) pct += 20;
    const subTotal = Array.isArray(s.subsections) && s.subsections.length ? s.subsections.length : 1;
    const subCovered = (s.subsections || []).filter((x) => x.present && (x.itemsCount > 0 || x.id === 'overview')).length;
    pct += Math.round((30 * subCovered) / subTotal);
    if (s.totalMappedCards > 0) {
      pct += Math.round((30 * s.archivedMappedCards) / s.totalMappedCards);
    } else if (s.articlesCount > 0) {
      pct += 30;
    }
    s.completenessPct = Math.max(0, Math.min(100, pct));
    delete s.hasReadme;
    delete s.totalMappedCards;
    delete s.archivedMappedCards;
  }

  const overallCompletenessPct = Math.round(sections.reduce((acc, s) => acc + s.completenessPct, 0) / (sections.length || 1));
  const structuredSectionsCount = sections.filter((s) => s.status === 'structured').length;

  const draftsDir = draftsDirFor(root);
  const draftsCount = fs.existsSync(draftsDir)
    ? fs.readdirSync(draftsDir).filter(f => f.endsWith('.md')).length
    : 0;
  const expDir = path.join(root, 'project', 'experience');
  const expFiles = fs.existsSync(expDir)
    ? fs.readdirSync(expDir).filter(f => f.endsWith('.md') && !f.startsWith('_')).sort()
    : [];

  const prevQueue = readJson(queuePathFor(root), null);
  const doc = {
    version: 2,
    updatedAt: new Date().toISOString(),
    ttlHours: IDLE_TTL_HOURS,
    lastRunAt: state.lastRunAt || null,
    lastModel: state.lastModel || null,
    lastMode: state.lastMode || null,
    lastError: state.lastError || null,
    pendingAcceptCount,
    pendingCloseCount,
    queueTotal: queue.length,
    draftsCount,
    experienceCount: expFiles.length,
    overallCompletenessPct,
    structuredSectionsCount,
    sections,
    queue,
    goalPlaybooks: prevQueue && Array.isArray(prevQueue.goalPlaybooks) ? prevQueue.goalPlaybooks : []
  };
  writeJson(queuePathFor(root), doc);
  return { doc, state };
}

function resolveArchivistTargets(root) {
  const idx = readJson(path.join(root, '.forma', 'living', 'broker-index.json'), null);
  const reg = readJson(path.join(root, 'project', 'config', 'models.json'), null);
  const targets = { tier1: null, tier2: [], tier3: null };

  const hasOpencode = idx && Array.isArray(idx.cli)
    ? idx.cli.some(c => c.id === 'opencode' && !/error|offline/i.test(String(c.version || '')))
    : true;
  const keys = (idx && idx.env && idx.env.keys) || {};

  let freeOpencode = null;
  if (hasOpencode) {
    freeOpencode = 'opencode/subq-savant-1.4-free';
    if (idx && idx.tiers && idx.tiers.long_context && idx.tiers.long_context.tier2_online) {
      const freeSav = idx.tiers.long_context.tier2_online.find(m => m.free && /savant|deepseek|muse/i.test(m.address));
      if (freeSav) freeOpencode = freeSav.address;
    }
  }

  const orModel = (reg && Array.isArray(reg.models) && reg.models.find(m => m.address === 'openrouter:deepseek/deepseek-v4-flash'))
    ? 'openrouter:deepseek/deepseek-v4-flash'
    : 'openrouter:deepseek/deepseek-v4-flash';

  if (keys.SUBQ_API_KEY === true) {
    targets.tier1 = 'subq:subq-savant-1.4';
    if (freeOpencode) {
      targets.tier2.push({ provider: 'opencode-cli', model: freeOpencode, label: freeOpencode });
    }
  } else if (freeOpencode) {
    targets.tier1 = freeOpencode;
  }

  if (keys.OPENROUTER_API_KEY !== false) {
    targets.tier2.push({ provider: 'openrouter', model: orModel.replace(/^openrouter:/, ''), label: orModel });
  }
  if (idx && idx.tiers && idx.tiers.local && idx.tiers.local.tier3_local) {
    targets.tier3 = idx.tiers.local.tier3_local;
  }
  return targets;
}

function loadEnginesLib(root) {
  const candidates = [
    path.resolve(__dirname, '../dashboard/lib/engines.cjs'),
    root ? path.join(root, '.forma', 'dashboard', 'lib', 'engines.cjs') : null,
  ].filter(Boolean);
  for (const file of candidates) {
    try {
      if (fs.existsSync(file)) return require(file);
    } catch { /* fallback */ }
  }
  return null;
}

function resolveScript(root, name) {
  const candidates = [
    path.join(root, '.forma', 'scripts', name),
    path.join(__dirname, name),
  ];
  const enginesLib = loadEnginesLib(root);
  if (enginesLib && typeof enginesLib.loadAdapters === 'function' && typeof enginesLib.sourcesOf === 'function') {
    for (const adapter of enginesLib.loadAdapters(root)) {
      const src = enginesLib.sourcesOf(adapter);
      if (src && src.scriptsDir) {
        candidates.push(path.join(root, ...String(src.scriptsDir).split('/'), name));
      }
    }
  }
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function runScrubCheck(root, promptText) {
  const scrubPath = resolveScript(root, 'plumb-scrub.cjs');
  if (scrubPath) {
    const r = spawnSync(process.execPath, [scrubPath, '--root', root, '--stdin'], {
      cwd: root, input: promptText, encoding: 'utf8', timeout: 15000, windowsHide: true
    });
    if (r.status === 0 && r.stdout && r.stdout.trim()) return { ok: true, scrubbed: r.stdout };
    if (r.status === 2) return { ok: false, err: 'plumb-scrub refused secret residue' };
  }
  const secrets = collectEnvSecretValues(root);
  const cleaned = scrubTextBasic(promptText, secrets);
  return { ok: true, scrubbed: cleaned };
}

function flattenTocEntries(items, secDir, out) {
  const acc = out || [];
  for (const it of Array.isArray(items) ? items : []) {
    if (!it || typeof it !== 'object') continue;
    if (typeof it.page === 'string' && it.page) {
      const title = it.title && typeof it.title === 'object' ? (it.title.ru || it.title.en || it.page) : String(it.title || it.page);
      const slug = path.basename(it.page, '.md').toLowerCase();
      acc.push({ title, page: it.page, slug });
    }
    if (Array.isArray(it.items)) flattenTocEntries(it.items, secDir, acc);
  }
  return acc;
}

function topicTokens(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0430-\u044f\u0451_-]+/gi, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4);
}

function buildSynthesisPrompt(root, items, sections, mode, onlySections) {
  const targetIds = new Set();
  for (const it of items) for (const s of it.sections || []) {
    if (!onlySections || onlySections.includes(s)) targetIds.add(s);
  }
  const chunkTokens = new Set();
  for (const it of items) {
    for (const tok of topicTokens([it.title, it.delivers, (it.files || []).join(' ')].join(' '))) {
      chunkTokens.add(tok);
    }
  }
  const docsExcerpts = [];
  const goalsContext = [];
  const seenGoals = new Set();
  for (const sid of Array.from(targetIds).sort()) {
    const schema = SECTIONS_SCHEMA.find(s => s.id === sid);
    const secDir = path.join(root, 'project', 'docs', sid);
    const readme = path.join(secDir, 'README.md');
    const draft = path.join(draftsDirFor(root), sid + '.md');
    const toc = readJson(path.join(secDir, '_toc.json'), null);
    let body = '';
    try { body = fs.readFileSync(readme, 'utf8').slice(0, 1400); } catch {}
    let draftBody = '';
    try { draftBody = fs.readFileSync(draft, 'utf8').slice(0, 1200); } catch {}
    const existingArticles = toc ? flattenTocEntries(toc.items, secDir) : [];
    const matchedArticles = [];
    for (const art of existingArticles) {
      if (art.page === 'README.md') continue;
      const artToks = topicTokens(art.title + ' ' + art.slug);
      if (artToks.some(t => chunkTokens.has(t))) {
        const abs = path.join(secDir, art.page);
        let content = '';
        try { content = fs.readFileSync(abs, 'utf8').slice(0, 2000); } catch {}
        if (content) matchedArticles.push({ page: art.page, slug: art.slug, title: art.title, content });
        if (matchedArticles.length >= 3) break;
      }
    }
    if (schema) {
      for (const gid of schema.goals || []) {
        if (seenGoals.has(gid)) continue;
        seenGoals.add(gid);
        const goalFile = path.join(root, 'project', 'goals', gid, 'GOAL.md');
        if (fs.existsSync(goalFile)) {
          try { goalsContext.push({ goal: gid, excerpt: fs.readFileSync(goalFile, 'utf8').slice(0, 800) }); } catch {}
        }
      }
    }
    docsExcerpts.push({
      section: sid,
      allowedSubsections: schema ? schema.subsections.map(u => ({ title_ru: u.title_ru, title_en: u.title_en })) : [],
      existingToc: toc,
      existingArticles,
      matchedArticleBodies: matchedArticles,
      readmeHead: body,
      currentDraft: draftBody
    });
  }
  const sanitizedItems = items.slice(0, 40).map(it => ({
    topic: stripInternalBoardWords(it.title),
    epic: it.epic,
    delivers: stripInternalBoardWords(it.delivers),
    outcome: stripInternalBoardWords(it.result),
    files: it.files,
    sections: it.sections
  }));
  const rootToc = readJson(path.join(root, 'project', 'docs', '_toc.json'), null);
  const payload = JSON.stringify({ mode, rootToc, items: sanitizedItems, goalsContext, sectionsContext: docsExcerpts });
  return [
    'TASK: You are Archivist - Documentation System Architect. Organize confirmed engineering work into the canonical 10-section documentation tree (sections 01..10 -> canonical subsections -> ordered pages).',
    'STRICT RULES:',
    '1. NEVER include board card codes, route codes, node names (Intent/Spec/Kit/Run/Core), or any secret/API key/token values (Prohibitions 15 & 16).',
    '2. Write in clean Russian: put a blank line after EVERY heading line (#, ##, ###) and before EVERY list, table, or code block. Never put heading text and paragraph text on the same line, and NEVER insert blank lines between Markdown table rows.',
    '3. Refer ONLY to real archivist-sync.cjs flags (--scan, --draft, --consolidate, --baseline-archive, --bg --event idle|accept|close); never invent flags.',
    '4. Group updates strictly into these target section(s): ' + (onlySections && onlySections.length ? onlySections.join(', ') : '01-analytics..10-template') + '. For subsection_ru / subsection_en you MUST choose ONLY from allowedSubsections of that section in sectionsContext; NEVER invent arbitrary subsections.',
    '5. MERGE RULE: Inspect existingArticles and matchedArticleBodies in sectionsContext. If an existing article covers the same topic/component, reuse its exact `slug` and output a merged, updated article instead of creating a separate small note.',
    '6. FACTUAL GROUNDING CONTRACT: NEVER invent percentages, benchmarks, counts, timings, or metrics. Every numeric claim, flag, path, and behavior MUST be grounded strictly in `outcome` (Result), `goalsContext` (GOAL.md), or `files` in INPUT_JSON.',
    '7. Reply with STRICT JSON only (no markdown fences):',
    '{"articles":[{"section":"03-protocol","subsection_ru":"<from allowedSubsections>","subsection_en":"<from allowedSubsections>","slug":"<kebab-slug>","title_ru":"<page title>","title_en":"<en page title>","summary":"<1-2 lines>","markdown":"<well-formatted markdown with steps/mapping/instructions>"}]}',
    '',
    'INPUT_JSON:',
    payload
  ].join('\n');
}

function parseSynthesisResponse(raw) {
  const txt = String(raw || '').replace(/```(?:json)?/gi, '').trim();
  const s = txt.indexOf('{');
  const e = txt.lastIndexOf('}');
  if (s < 0 || e <= s) return null;
  try {
    const obj = JSON.parse(txt.slice(s, e + 1));
    if (!obj || !Array.isArray(obj.articles)) return null;
    const validSecs = new Set(TEN_SECTIONS.map(x => x.id));
    const articles = obj.articles.filter(a => a && validSecs.has(a.section) && typeof a.markdown === 'string' && a.markdown.trim());
    return { articles };
  } catch { return null; }
}

function invokeArchivistModel(root, prompt, targets, dryRun) {
  const scrub = runScrubCheck(root, prompt);
  if (!scrub.ok) return { ok: false, model: null, err: scrub.err };
  if (dryRun) {
    return { ok: true, model: targets.tier1 || (targets.tier2[0] && targets.tier2[0].label) || 'dry-run', dryRun: true, articles: [] };
  }
  const reasons = [];
  const bridge = resolveScript(root, 'external-model-bridge.cjs');
  const workDir = path.join(root, '.forma', 'dashboard', '.cache');
  const invokeOpencodeCli = (modelAddr) => {
    const r = spawnSync('opencode', ['run', '--pure', '-m', modelAddr], {
      cwd: root, input: scrub.scrubbed + '\n', encoding: 'utf8', shell: true, timeout: 180000, windowsHide: true
    });
    if (r.status === 0) {
      const parsed = parseSynthesisResponse(r.stdout);
      if (parsed) return { ok: true, model: modelAddr, articles: parsed.articles };
      reasons.push(modelAddr + ': non-JSON (' + String(r.stdout || '').trim().slice(0, 80) + ')');
    } else {
      reasons.push(modelAddr + ': exit ' + r.status + ' ' + String(r.stderr || '').trim().slice(0, 80));
    }
    return null;
  };
  const invokeBridgeTarget = (provider, model, label) => {
    if (!bridge) {
      reasons.push(label + ': bridge not found');
      return null;
    }
    fs.mkdirSync(workDir, { recursive: true });
    const promptFile = path.join(workDir, 'archivist-bridge-prompt.txt');
    fs.writeFileSync(promptFile, scrub.scrubbed, 'utf8');
    const outFile = path.join(workDir, 'archivist-bridge-out.json');
    const r = spawnSync(process.execPath, [
      bridge, '--prompt-file', promptFile, '--provider', provider, '--model', model,
      '--max-tokens', '8192', '--reasoning-effort', 'low', '--out', outFile
    ], { cwd: root, encoding: 'utf8', timeout: 180000, windowsHide: true });
    const rep = readJson(outFile, null);
    if (r.status === 0 && rep && rep.text) {
      const parsed = parseSynthesisResponse(rep.text);
      if (parsed) return { ok: true, model: label, articles: parsed.articles };
      reasons.push(label + ': non-JSON');
    } else {
      reasons.push(label + ': exit ' + r.status + ' ' + String(r.stderr || '').trim().slice(0, 80));
    }
    return null;
  };
  if (targets.tier1) {
    let hit = null;
    const colonIdx = targets.tier1.indexOf(':');
    if (colonIdx > 0) {
      const prov = targets.tier1.slice(0, colonIdx);
      const mdl = targets.tier1.slice(colonIdx + 1);
      hit = invokeBridgeTarget(prov, mdl, targets.tier1);
    } else {
      hit = invokeOpencodeCli(targets.tier1);
    }
    if (hit) return hit;
  }
  for (const t of targets.tier2 || []) {
    const hit = t.provider === 'opencode-cli'
      ? invokeOpencodeCli(t.model)
      : invokeBridgeTarget(t.provider, t.model, t.label);
    if (hit) return hit;
  }
  return { ok: false, model: targets.tier3 || null, err: 'all online models failed (' + reasons.join('; ') + ')' };
}

function isTableRowLine(line) {
  const t = String(line || '').trim();
  return t.startsWith('|') && t.endsWith('|') && t.length >= 2;
}

function normalizeMdSpacing(text) {
  let raw = String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/^\s*#\s+[^\n>]+\s*(?=>)/, '')
    .replace(/^\s*#\s+[^\n]+\n+/, '');
  // Split inline headings glued onto the end of preceding text
  const rawLines = raw.split('\n');
  const splitLines = [];
  let fence = false;
  for (const line of rawLines) {
    if (/^\s*```/.test(line)) {
      fence = !fence;
      splitLines.push(line);
      continue;
    }
    if (!fence) {
      const expanded = line.replace(/([^\n\s])\s+(#{2,4}\s+)/g, '$1\n\n$2');
      for (const part of expanded.split('\n')) splitLines.push(part);
    } else {
      splitLines.push(line);
    }
  }

  const out = [];
  fence = false;
  for (let i = 0; i < splitLines.length; i += 1) {
    const line = splitLines[i];
    if (/^\s*```/.test(line)) {
      if (!fence && out.length && out[out.length - 1].trim() !== '') out.push('');
      fence = !fence;
      out.push(line);
      continue;
    }
    if (fence) {
      out.push(line);
      continue;
    }
    const trimmed = line.trim();
    if (!trimmed) {
      if (out.length && out[out.length - 1].trim() !== '') out.push('');
      continue;
    }
    const isHeading = /^#{1,4}\s+/.test(trimmed);
    const isTable = isTableRowLine(trimmed);
    const isList = /^(?:[-*+]|\d+\.)\s+/.test(trimmed);

    if (isHeading) {
      if (out.length && out[out.length - 1].trim() !== '') out.push('');
      out.push(trimmed);
      out.push('');
      continue;
    }
    if (isTable) {
      // Remove blank line if previous non-blank line was ALSO a table row (keep table rows contiguous!)
      if (out.length >= 2 && out[out.length - 1].trim() === '' && isTableRowLine(out[out.length - 2])) {
        out.pop();
      } else if (out.length && out[out.length - 1].trim() !== '' && !isTableRowLine(out[out.length - 1])) {
        out.push('');
      }
      out.push(line.replace(/\s+$/, ''));
      continue;
    }
    if (isList && out.length && out[out.length - 1].trim() !== '' && !/^(?:[-*+]|\d+\.)\s+/.test(out[out.length - 1].trim())) {
      out.push('');
    }
    out.push(line.replace(/\s+$/, ''));
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function prefixSectionTocPages(items, secId) {
  return (Array.isArray(items) ? items : []).map(it => {
    if (!it || typeof it !== 'object') return it;
    const copy = { ...it };
    if (typeof copy.page === 'string' && !copy.page.startsWith(secId + '/')) {
      copy.page = secId + '/' + copy.page.replace(/^\/+/, '');
    }
    if (Array.isArray(copy.items)) copy.items = prefixSectionTocPages(copy.items, secId);
    return copy;
  });
}

function syncRootDocsToc(root) {
  const docsDir = path.join(root, 'project', 'docs');
  const rootTocFile = path.join(docsDir, '_toc.json');
  const rootToc = readJson(rootTocFile, { title: { en: 'Project documentation', ru: '\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f \u043f\u0440\u043e\u0435\u043a\u0442\u0430' }, items: [] });
  const existingBySec = new Map();
  for (const entry of Array.isArray(rootToc.items) ? rootToc.items : []) {
    if (!entry || typeof entry !== 'object') continue;
    const refPage = entry.page || (Array.isArray(entry.items) && entry.items[0] && entry.items[0].page) || '';
    const secId = String(refPage).split('/')[0];
    if (secId) existingBySec.set(secId, entry);
  }
  const orderedItems = [];
  for (const sec of SECTIONS_SCHEMA) {
    const secToc = readJson(path.join(docsDir, sec.id, '_toc.json'), null);
    const prevEntry = existingBySec.get(sec.id);
    const title = (prevEntry && prevEntry.title) || { en: sec.title_en, ru: sec.title_ru };
    if (secToc && Array.isArray(secToc.items) && secToc.items.length > 0) {
      const prefixed = prefixSectionTocPages(secToc.items, sec.id);
      const hasOverview = prefixed.some(x => x && x.page === sec.id + '/README.md');
      const items = hasOverview ? prefixed : [{ title: { en: 'Overview', ru: '\u041e\u0431\u0437\u043e\u0440' }, page: sec.id + '/README.md' }, ...prefixed];
      orderedItems.push({ title, items });
    } else if (prevEntry) {
      orderedItems.push(prevEntry);
    } else if (fs.existsSync(path.join(docsDir, sec.id, 'README.md'))) {
      orderedItems.push({ title, page: sec.id + '/README.md' });
    }
  }
  rootToc.items = orderedItems;
  writeJson(rootTocFile, rootToc);
}

function upsertSectionTocItem(toc, subRu, subEn, titleRu, titleEn, fileName) {
  if (!Array.isArray(toc.items)) toc.items = [];
  const leaf = { title: { en: titleEn, ru: titleRu }, page: fileName };
  const findPage = (arr) => (Array.isArray(arr) ? arr : []).some(x => x && (x.page === fileName || (Array.isArray(x.items) && findPage(x.items))));
  if (findPage(toc.items)) return;
  if (subRu) {
    let grp = toc.items.find(x => x && Array.isArray(x.items) && x.title && (x.title.ru === subRu || x.title.en === subEn));
    if (!grp) {
      grp = { title: { en: subEn || subRu, ru: subRu }, items: [] };
      toc.items.push(grp);
    }
    grp.items.push(leaf);
  } else {
    toc.items.push(leaf);
  }
}

function applyDraftArticles(root, articles) {
  const dir = draftsDirFor(root);
  fs.mkdirSync(dir, { recursive: true });
  const written = [];
  for (const a of articles) {
    const slug = String(a.slug || a.section).replace(/[^a-z0-9_-]/gi, '-').toLowerCase();
    const file = path.join(dir, a.section + '.md');
    const cleanBody = normalizeMdSpacing(stripInternalBoardWords(a.markdown));
    const block = `\n## ${a.title_ru || slug}\n\n${a.summary ? `> ${stripInternalBoardWords(a.summary)}\n\n` : ''}${cleanBody}\n`;
    const prev = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : `# Draft: ${a.section}\n`;
    if (!prev.includes(`## ${a.title_ru || slug}`)) {
      fs.writeFileSync(file, prev.trimEnd() + '\n' + block, 'utf8');
      written.push(path.relative(root, file).replace(/\\/g, '/'));
    }
  }
  return written;
}

function applyConsolidatedArticles(root, articles) {
  const docsDir = path.join(root, 'project', 'docs');
  const written = [];
  const secTitleMap = new Map(scanDocsInventory(root).map(s => [s.id, s.title]));
  for (const a of articles) {
    const secDir = path.join(docsDir, a.section);
    fs.mkdirSync(secDir, { recursive: true });
    const slug = String(a.slug || 'update').replace(/[^a-z0-9_-]/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'article';
    const fileName = slug.endsWith('.md') ? slug : slug + '.md';
    const targetFile = path.join(secDir, fileName);
    const cleanBody = normalizeMdSpacing(stripInternalBoardWords(a.markdown));
    const titleRu = stripInternalBoardWords(a.title_ru || slug);
    const titleEn = stripInternalBoardWords(a.title_en || titleRu);
    const subRu = stripInternalBoardWords(a.subsection_ru || '');
    const subEn = stripInternalBoardWords(a.subsection_en || subRu);
    fs.writeFileSync(targetFile, `# ${titleRu}\n\n${cleanBody}\n`, 'utf8');
    written.push(path.relative(root, targetFile).replace(/\\/g, '/'));

    const tocFile = path.join(secDir, '_toc.json');
    const toc = readJson(tocFile, {
      title: { en: a.section, ru: secTitleMap.get(a.section) || a.section },
      items: [{ title: { en: 'Overview', ru: '\u041e\u0431\u0437\u043e\u0440' }, page: 'README.md' }]
    });
    upsertSectionTocItem(toc, subRu, subEn, titleRu, titleEn, fileName);
    writeJson(tocFile, toc);
  }
  syncRootDocsToc(root);
  return written;
}

function retirePromotedDrafts(root, doc, state, targetSections) {
  const dir = draftsDirFor(root);
  if (!fs.existsSync(dir)) return [];
  const drafted = (state && state.drafted) || {};
  const archived = (state && state.archived) || {};
  const hasDrafted = Object.keys(drafted).length > 0;
  const targetSet = targetSections && targetSections.size ? targetSections : null;
  const retired = [];
  for (const name of fs.readdirSync(dir)) {
    if (!/\.md$/i.test(name)) continue;
    const secId = name.slice(0, -3);
    if (targetSet && !targetSet.has(secId)) continue;
    const secQueue = (doc && doc.queue ? doc.queue : []).filter(q => (q.sections || []).includes(secId));
    const hasPendingDraft = secQueue.some(q => drafted[q.code] && archived[q.code] !== q.hash);
    if (hasPendingDraft) continue;
    if (!targetSet && !hasDrafted && !secQueue.some(q => archived[q.code] === q.hash)) continue;
    try {
      fs.unlinkSync(path.join(dir, name));
      retired.push('.forma/living/archivist-drafts/' + name);
    } catch { /* ignore unlink error */ }
  }
  return retired;
}

function runDocsPrivacyCheck(root) {
  const check = path.join(root, '.forma', 'board', 'checks', 'docs-privacy.cjs');
  if (!fs.existsSync(check)) return { ok: true, skipped: true };
  const r = spawnSync(process.execPath, [check, '--root', root], { cwd: root, encoding: 'utf8', timeout: 20000, windowsHide: true });
  return { ok: r.status === 0, out: String(r.stdout || r.stderr || '').trim() };
}

function touchGraphs(root) {
  const script = resolveScript(root, 'auto-graphs.cjs');
  if (!script) return;
  try {
    require('child_process').spawn(process.execPath, [script, 'touch'], { cwd: root, detached: true, stdio: 'ignore', windowsHide: true }).unref();
  } catch {}
}

function appendArchivistErrorLog(root, entry) {
  const file = errorsLogPathFor(root);
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.appendFileSync(file, JSON.stringify(entry) + '\n', 'utf8');
  } catch { /* ignore log write error */ }
}

function runBaselineArchive(root, opts) {
  const { doc, state } = scanQueue(root, { force: true });
  state.archived = state.archived || {};
  let baselinedCount = 0;
  for (const c of doc.queue) {
    if (!(c.status === 'done' || c.lane === 'done')) continue;
    if (opts && opts.before && Number(c.num) >= Number(opts.before)) continue;
    if (state.archived[c.code] !== c.hash) {
      state.archived[c.code] = c.hash;
      baselinedCount += 1;
    }
  }
  state.lastRunAt = new Date().toISOString();
  state.lastMode = 'baseline-archive';
  writeJson(statePathFor(root), state);
  const after = scanQueue(root, {});
  return { ok: true, mode: 'baseline-archive', baselinedCount, queue: after.doc, written: [], model: null };
}

function resolveGoalSection(goal) {
  const g = typeof goal === 'string' ? { goalId: goal } : (goal || {});
  const id = String(g.goalId || g.id || '').trim().toLowerCase();
  const epic = String(g.epic || '').trim().toLowerCase();

  if (id === 'goal-analytics') return '01-analytics';
  if (id === 'goal-structure') return '02-structure';
  if (id === 'goal-protocol' || /^global-.*protocol/.test(id)) return '03-protocol';
  if (id === 'goal-resources') return '04-resources';
  if (id === 'goal-balance') return '05-balance';
  if (id === 'goal-discussion') return '06-discussion';
  if (id === 'goal-channels' || /^goal-\d+/.test(id) || epic === 'channels' || /^\s*7\./.test(epic)) return '07-channels';
  if (id === 'goal-competencies') return '08-competencies';
  if (id === 'goal-template') return '10-template';
  if (id === 'goal-results') return '09-results';

  const EPIC_NAMES = {
    analytics: '01-analytics',
    structure: '02-structure',
    protocol: '03-protocol',
    resources: '04-resources',
    balance: '05-balance',
    discussion: '06-discussion',
    channels: '07-channels',
    competencies: '08-competencies',
    results: '09-results',
    template: '10-template'
  };
  if (EPIC_NAMES[epic] && EPIC_NAMES[epic] !== '09-results') return EPIC_NAMES[epic];
  for (const [re, sec] of EPIC_SECTION_MAP) {
    if (re.test(epic) && sec !== '09-results') return sec;
  }
  if (epic === 'results' || /^\s*9\./.test(epic) || (Array.isArray(g.labels) && g.labels.includes('goal-results'))) {
    return '09-results';
  }

  const blob = [id, g.title || '', g.summary || ''].join(' ');
  let bestSec = null;
  let bestHits = 1;
  for (const s of SECTIONS_SCHEMA) {
    const hits = countKeywordHits(s.keywords, blob);
    if (hits > bestHits) { bestHits = hits; bestSec = s.id; }
  }
  if (bestSec) return bestSec;
  return '09-results';
}

function extractGoalMdInfo(raw, relPath, dirName) {
  const fm = {};
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (m) {
    for (const line of m[1].split(/\r?\n/)) {
      const kv = line.match(/^([A-Za-z0-9_]+)\s*:\s*(.+)$/);
      if (kv) fm[kv[1].trim()] = kv[2].trim().replace(/^["']|["']$/g, '');
    }
  }
  const body = m ? raw.slice(m[0].length) : raw;
  const h1 = (body.match(/^#\s+(.+)$/m) || [])[1] || dirName;
  const title = h1.replace(/[*`]/g, '').trim();
  const isDraft = String(fm.draft || '').toLowerCase() === 'true';

  let summary = '';
  const endImgRe = new RegExp('\\*\\*(?:\u041e\u0431\u0440\u0430\u0437 \u0432 \u044d\u0442\u043e\u043c \u043f\u0440\u043e\u0435\u043a\u0442\u0435|\u041e\u0431\u0440\u0430\u0437 \u043f\u043e \u0443\u043c\u043e\u043b\u0447\u0430\u043d\u0438\u044e|End[- ]image|Target)\\*\\*\\s*:\\s*(.+)', 'i');
  const em = body.match(endImgRe);
  if (em) {
    summary = em[1].trim();
  } else {
    for (const line of body.split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith('#') || t === '---' || t.startsWith('|') || t.startsWith('**')) continue;
      summary = t;
      break;
    }
  }
  const goalObj = {
    goalId: dirName,
    source: 'goal_md',
    sourcePath: relPath,
    title,
    summary: summary.slice(0, 320),
    epic: '',
    labels: [],
    isDraft
  };
  goalObj.sectionId = resolveGoalSection(goalObj);
  return goalObj;
}

function discoverGoals(root) {
  const goals = [];
  const seen = new Set();

  const goalsDir = path.join(root, 'project', 'goals');
  if (fs.existsSync(goalsDir)) {
    let entries = [];
    try { entries = fs.readdirSync(goalsDir, { withFileTypes: true }).filter(d => d.isDirectory()).sort((a, b) => a.name.localeCompare(b.name)); } catch { entries = []; }
    for (const d of entries) {
      const goalFile = path.join(goalsDir, d.name, 'GOAL.md');
      if (!fs.existsSync(goalFile)) continue;
      let raw = '';
      try { raw = fs.readFileSync(goalFile, 'utf8'); } catch { continue; }
      const rel = path.relative(root, goalFile).replace(/\\/g, '/');
      const g = extractGoalMdInfo(raw, rel, d.name);
      goals.push(g);
      seen.add(g.goalId);
    }
  }

  const featuresDir = path.join(root, '.devtool', 'features');
  if (fs.existsSync(featuresDir)) {
    let names = [];
    try { names = fs.readdirSync(featuresDir).filter(f => f.startsWith('card-') && f.endsWith('.md')).sort(); } catch { names = []; }
    for (const f of names) {
      const abs = path.join(featuresDir, f);
      let raw = '';
      try { raw = fs.readFileSync(abs, 'utf8'); } catch { continue; }
      const meta = parseCardMetadata(raw, abs);
      if (!meta.labels || !meta.labels.includes('goal')) continue;
      if (seen.has(meta.code)) continue;
      const g = {
        goalId: meta.code,
        source: 'goal_card',
        sourcePath: path.relative(root, abs).replace(/\\/g, '/'),
        title: stripInternalBoardWords(meta.title) || meta.code,
        summary: stripInternalBoardWords(meta.delivers),
        epic: meta.epic,
        labels: meta.labels,
        isDraft: false
      };
      g.sectionId = resolveGoalSection(g);
      goals.push(g);
      seen.add(g.goalId);
    }
  }

  return goals;
}

function detectProjectLang(root, goal) {
  if (goal && /[\u0400-\u04FF]/.test((goal.title || '') + ' ' + (goal.summary || ''))) return 'ru';
  for (const rel of ['project/config/PROJECT.md', 'project/docs/README.md']) {
    try {
      const txt = fs.readFileSync(path.join(root, rel), 'utf8').slice(0, 1000);
      if (/[\u0400-\u04FF]/.test(txt)) return 'ru';
    } catch {}
  }
  return 'en';
}

function buildPlaybookStub(goal, lang) {
  const isRu = lang === 'ru';
  const titlePrefix = isRu ? '\u041f\u043b\u0435\u0439\u0431\u0443\u043a' : 'Playbook';
  const h1 = `# ${titlePrefix}: ${goal.title || goal.goalId}`;
  const s1Title = isRu
    ? '## 1. \u0426\u0435\u043b\u0435\u0432\u043e\u0435 \u0437\u043d\u0430\u0447\u0435\u043d\u0438\u0435 \u0438 \u043a\u043e\u043d\u0442\u0435\u043a\u0441\u0442 <!-- k:playbook.target -->'
    : '## 1. Target & Context <!-- k:playbook.target -->';
  const s2Title = isRu
    ? '## 2. \u041c\u0435\u0442\u043e\u0434\u0438\u043a\u0430 \u0438 \u0432\u044b\u0431\u043e\u0440 \u0438\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442\u043e\u0432 <!-- k:playbook.methodology -->'
    : '## 2. Methodology & Tooling Choice <!-- k:playbook.methodology -->';
  const s3Title = isRu
    ? '## 3. \u0420\u0435\u0430\u043b\u044c\u043d\u0430\u044f \u043f\u0440\u0430\u043a\u0442\u0438\u043a\u0430 \u0438 \u044d\u0432\u043e\u043b\u044e\u0446\u0438\u044f <!-- k:playbook.reality -->'
    : '## 3. Verified Reality & Evolution <!-- k:playbook.reality -->';

  const lblSrc = isRu ? '\u0418\u0441\u0442\u043e\u0447\u043d\u0438\u043a' : 'Source';
  const lblGoal = isRu ? '\u0426\u0435\u043b\u044c' : 'Goal ID';
  const lblSum = isRu ? '\u041a\u0440\u0430\u0442\u043a\u043e\u0435 \u043e\u043f\u0438\u0441\u0430\u043d\u0438\u0435' : 'Summary';

  const subA = isRu
    ? '### (a) \u0420\u0430\u0441\u0441\u043c\u043e\u0442\u0440\u0435\u043d\u043d\u044b\u0435 \u0438\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442\u044b \u0438 \u043c\u0435\u0442\u043e\u0434\u0438\u043a\u0438'
    : '### (a) Candidate Tools & Methodologies';
  const subB = isRu
    ? '### (b) \u0412\u044b\u0431\u0440\u0430\u043d\u043d\u044b\u0439 \u0441\u0442\u0435\u043a \u0438 \u043e\u0431\u043e\u0441\u043d\u043e\u0432\u0430\u043d\u0438\u0435'
    : '### (b) Chosen Stack & Rationale';
  const subC = isRu
    ? '### (c) \u041e\u043f\u0435\u0440\u0430\u0446\u0438\u043e\u043d\u043d\u044b\u0439 \u0440\u0430\u043d\u0431\u0443\u043a'
    : '### (c) Operational Execution Runbook';
  const emptyReality = isRu
    ? '_\u041f\u043e\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0451\u043d\u043d\u044b\u0445 \u0437\u0430\u043f\u0438\u0441\u0435\u0439 \u0438\u0441\u043f\u043e\u043b\u043d\u0435\u043d\u0438\u044f \u043f\u043e\u043a\u0430 \u043d\u0435\u0442._'
    : '_No verified execution entries yet._';

  return [
    h1,
    '',
    s1Title,
    '',
    `- ${lblGoal}: \`${goal.goalId}\``,
    `- ${lblSrc}: \`${goal.sourcePath}\``,
    goal.summary ? `- ${lblSum}: ${goal.summary}` : `- ${lblSum}: TBD`,
    '',
    s2Title,
    '',
    '<!-- status: methodology-pending -->',
    '',
    subA,
    '',
    '- TBD: candidate tools and methodologies considered',
    '',
    subB,
    '',
    '- TBD: chosen stack and rationale for this goal',
    '',
    subC,
    '',
    '- TBD: Data instruction for Spec and Run',
    '',
    s3Title,
    '',
    emptyReality,
    ''
  ].join('\n');
}

function isMethodologyReady(playbookText) {
  if (!playbookText) return false;
  if (/<!--\s*status\s*:\s*methodology-pending\s*-->/i.test(playbookText)) return false;
  const secMatch = playbookText.match(/<!--\s*k:playbook\.methodology\s*-->([\s\S]*?)(?=##\s+\d+\.|\n<!--\s*k:playbook\.reality|$)/i);
  if (!secMatch) return false;
  const stripped = secMatch[1]
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/^#{1,6}\s+.*$/gm, '')
    .replace(/^[-*]\s+TBD:.*$/gim, '')
    .replace(/\s+/g, '');
  return stripped.length >= 20;
}

function syncGoalPlaybooks(root, opts) {
  const allGoals = discoverGoals(root);
  const filterId = opts && opts.goal ? String(opts.goal).trim().toLowerCase() : null;
  const targets = filterId ? allGoals.filter(g => g.goalId.toLowerCase() === filterId) : allGoals;
  const dryRun = Boolean(opts && opts.dryRun);
  const secTitleMap = new Map(scanDocsInventory(root).map(s => [s.id, s.title]));

  const created = [];
  const existing = [];
  const planned = [];
  const queueItems = [];
  let tocChanged = false;

  for (const g of targets) {
    const relPath = `project/docs/${g.sectionId}/goals/${g.goalId}/PLAYBOOK.md`;
    const absPath = path.join(root, 'project', 'docs', g.sectionId, 'goals', g.goalId, 'PLAYBOOK.md');
    const fileExists = fs.existsSync(absPath);
    let methodologyPending = true;

    if (fileExists) {
      const content = fs.readFileSync(absPath, 'utf8');
      methodologyPending = !isMethodologyReady(content);
      existing.push(relPath);
    } else {
      planned.push({ goalId: g.goalId, section: g.sectionId, path: relPath });
      if (!dryRun) {
        fs.mkdirSync(path.dirname(absPath), { recursive: true });
        const lang = detectProjectLang(root, g);
        fs.writeFileSync(absPath, buildPlaybookStub(g, lang), 'utf8');
        created.push(relPath);

        const secDir = path.join(root, 'project', 'docs', g.sectionId);
        const tocFile = path.join(secDir, '_toc.json');
        const toc = readJson(tocFile, {
          title: { en: g.sectionId, ru: secTitleMap.get(g.sectionId) || g.sectionId },
          items: [{ title: { en: 'Overview', ru: '\u041e\u0431\u0437\u043e\u0440' }, page: 'README.md' }]
        });
        const pageRel = `goals/${g.goalId}/PLAYBOOK.md`;
        const subRu = '\u0426\u0435\u043b\u0438 \u0438 \u043f\u043b\u0435\u0439\u0431\u0443\u043a\u0438';
        const subEn = 'Goals & Playbooks';
        const titleStr = g.title || g.goalId;
        const beforeLen = JSON.stringify(toc).length;
        upsertSectionTocItem(toc, subRu, subEn, titleStr, titleStr, pageRel);
        if (JSON.stringify(toc).length !== beforeLen || !fs.existsSync(tocFile)) {
          writeJson(tocFile, toc);
          tocChanged = true;
        }
      }
    }

    queueItems.push({
      kind: 'goal-playbook',
      goalId: g.goalId,
      section: g.sectionId,
      path: relPath,
      methodologyPending
    });
  }

  if (!dryRun) {
    if (tocChanged) syncRootDocsToc(root);
    const qFile = queuePathFor(root);
    const qDoc = readJson(qFile, null) || scanQueue(root, {}).doc;
    const prevList = Array.isArray(qDoc.goalPlaybooks) ? qDoc.goalPlaybooks : [];
    const byId = new Map(prevList.map(x => [x.goalId, x]));
    for (const qi of queueItems) byId.set(qi.goalId, qi);
    qDoc.goalPlaybooks = Array.from(byId.values());
    qDoc.updatedAt = new Date().toISOString();
    writeJson(qFile, qDoc);
  }

  return {
    ok: true,
    mode: 'sync-goals',
    dryRun,
    totalGoals: targets.length,
    created,
    existing,
    planned,
    written: created,
    queueItems
  };
}

function checkGoals(root, opts) {
  const allGoals = discoverGoals(root);
  const filterId = opts && opts.goal ? String(opts.goal).trim().toLowerCase() : null;
  const targets = filterId ? allGoals.filter(g => g.goalId.toLowerCase() === filterId) : allGoals;
  const goals = targets.map(g => {
    const relPath = `project/docs/${g.sectionId}/goals/${g.goalId}/PLAYBOOK.md`;
    const absPath = path.join(root, 'project', 'docs', g.sectionId, 'goals', g.goalId, 'PLAYBOOK.md');
    const exists = fs.existsSync(absPath);
    let methodologyReady = false;
    if (exists) {
      try { methodologyReady = isMethodologyReady(fs.readFileSync(absPath, 'utf8')); } catch { methodologyReady = false; }
    }
    return {
      goalId: g.goalId,
      source: g.source,
      section: g.sectionId,
      path: relPath,
      exists,
      methodologyReady
    };
  });
  return {
    ok: true,
    mode: 'check-goals',
    total: goals.length,
    existingCount: goals.filter(x => x.exists).length,
    readyCount: goals.filter(x => x.methodologyReady).length,
    goals
  };
}

function findExistingPlaybookForGoalId(root, goalId) {
  const goalsDir = path.join(root, 'project', 'docs');
  for (const sec of SECTIONS_SCHEMA) {
    const p = path.join(goalsDir, sec.id, 'goals', goalId, 'PLAYBOOK.md');
    if (fs.existsSync(p)) return { absPath: p, relPath: `project/docs/${sec.id}/goals/${goalId}/PLAYBOOK.md` };
  }
  return null;
}

function syncPlaybookReality(root, cards) {
  const updated = [];
  const updatedSet = new Set();
  for (const card of Array.isArray(cards) ? cards : []) {
    const resultText = String(card.result || '').trim();
    if (!resultText) continue;
    const refs = Array.isArray(card.goalRefs) ? card.goalRefs : (card.goal ? [card.goal] : []);
    if (!refs.length) continue;

    for (const refGoalId of refs) {
      const pb = findExistingPlaybookForGoalId(root, refGoalId);
      if (!pb) continue;
      let content = '';
      try { content = fs.readFileSync(pb.absPath, 'utf8'); } catch { continue; }
      const marker = '<!-- k:playbook.reality -->';
      const idx = content.indexOf(marker);
      if (idx < 0) continue;

      const sourceKey = crypto.createHash('sha1').update(String(card.code || card.title || '')).digest('hex').slice(0, 10);
      const sourceTag = `<!-- source: ${sourceKey} -->`;
      const cleanTitle = stripInternalBoardWords(card.title || card.delivers || 'Update');
      const cleanResult = normalizeMdSpacing(stripInternalBoardWords(resultText)).replace(/\n+/g, ' ').slice(0, 500);
      const entryBlock = `- **${cleanTitle}**: ${cleanResult} ${sourceTag}`;

      const entryRe = new RegExp(`^- .*<!--\\s*source:\\s*${sourceKey}\\s*-->.*$`, 'm');
      let nextContent = content;
      if (entryRe.test(content)) {
        nextContent = content.replace(entryRe, entryBlock);
      } else {
        const before = content.slice(0, idx + marker.length);
        let after = content.slice(idx + marker.length);
        after = after.replace(/\n*_(?:No verified execution entries yet\.|\u041f\u043e\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0451\u043d\u043d\u044b\u0445 \u0437\u0430\u043f\u0438\u0441\u0435\u0439 \u0438\u0441\u043f\u043e\u043b\u043d\u0435\u043d\u0438\u044f \u043f\u043e\u043a\u0430 \u043d\u0435\u0442\.)_\s*/g, '\n');
        nextContent = before + '\n\n' + entryBlock + (after.trim() ? '\n' + after.trimStart() : '\n');
      }
      if (nextContent !== content) {
        fs.writeFileSync(pb.absPath, nextContent, 'utf8');
        if (!updatedSet.has(pb.relPath)) {
          updatedSet.add(pb.relPath);
          updated.push(pb.relPath);
        }
      }
    }
  }
  return updated;
}

function runSyncWorkflow(root, opts) {
  if (opts && (opts.syncGoals || opts.event === 'goal')) {
    return syncGoalPlaybooks(root, opts);
  }
  if (opts && opts.checkGoals) {
    return checkGoals(root, opts);
  }
  if (opts && opts.baselineArchive) {
    return runBaselineArchive(root, opts);
  }
  const { doc, state } = scanQueue(root, opts);
  const mode = opts.consolidate || opts.event === 'close' ? 'consolidate'
    : (opts.draft || opts.event === 'accept' ? 'draft' : 'scan');

  if (mode === 'scan') {
    return { ok: true, mode, queue: doc, written: [], model: null };
  }

  let realitySynced = [];
  if (!opts.dryRun && (mode === 'consolidate' || opts.event === 'accept')) {
    const allCards = collectCards(root, opts.card || null);
    const eligible = mode === 'consolidate'
      ? allCards.filter(c => c.status === 'done' || c.lane === 'done')
      : allCards.filter(c => c.status === 'review' || c.status === 'done' || c.lane === 'done');
    realitySynced = syncPlaybookReality(root, eligible);
  }

  const targets = resolveArchivistTargets(root);
  const normFilter = opts.card ? String(opts.card).toLowerCase().replace(/^card-/, '') : null;
  let items = mode === 'consolidate'
    ? doc.queue.filter(q => q.needsConsolidate)
    : doc.queue.filter(q => q.needsDraft);
  if (normFilter) {
    items = items.filter(q => q.num === normFilter || q.code === 'card-' + normFilter);
  }

  if (!items.length) {
    if (mode === 'consolidate' && !opts.dryRun && !normFilter) {
      const retiredDrafts = retirePromotedDrafts(root, doc, state, null);
      if (retiredDrafts.length) {
        const after = scanQueue(root, {});
        return { ok: true, mode, skipped: 'empty_queue', retiredDrafts, realitySynced, queue: after.doc, written: realitySynced, model: null };
      }
    }
    return { ok: true, mode, skipped: 'empty_queue', realitySynced, queue: doc, written: realitySynced, model: null };
  }

  // Cost-control batching for accept drafts: free Tier 1 drafts immediately (batch=1);
  // if only metered Tier 2 is available and --batch wasn't forced, wait for >= 3 items.
  const batchThreshold = opts.batch || (opts.force || opts.card ? 1 : (targets.tier1 ? 1 : 3));
  if (mode === 'draft' && items.length < batchThreshold) {
    return { ok: true, mode, skipped: 'batched_until_' + batchThreshold, pending: items.length, queue: doc, written: [], model: null };
  }

  const secSet = new Set();
  for (const it of items) for (const s of it.sections || []) secSet.add(s);
  const allSecs = Array.from(secSet).sort();
  const chunks = [];
  const step = mode === 'consolidate' ? 2 : 8;
  for (let i = 0; i < allSecs.length; i += step) chunks.push(allSecs.slice(i, i + step));
  if (!chunks.length) chunks.push(null);

  if (opts.dryRun) {
    const res = invokeArchivistModel(root, buildSynthesisPrompt(root, items, doc.sections, mode, chunks[0]), targets, true);
    return { ok: true, mode, dryRun: true, model: res.model, itemsCount: items.length, queue: doc, written: [] };
  }

  const written = [];
  const errors = [];
  const processedSections = new Set();
  let usedModel = null;
  const invoker = typeof opts._mockInvoke === 'function' ? opts._mockInvoke : (prompt) => invokeArchivistModel(root, prompt, targets, false);

  for (const secChunk of chunks) {
    const allowed = secChunk ? new Set(secChunk) : null;
    const chunkItems = allowed
      ? items.filter(it => (it.sections || []).some(s => allowed.has(s)))
      : items;
    const prompt = buildSynthesisPrompt(root, chunkItems, doc.sections, mode, secChunk);
    const res = invoker(prompt, secChunk, chunkItems);
    if (!res || !res.ok) {
      const errMsg = (res && res.err) || 'chunk invocation failed';
      const errEntry = { at: new Date().toISOString(), mode, sections: secChunk, model: res && res.model ? res.model : null, err: errMsg };
      errors.push(errEntry);
      state.lastError = errEntry;
      appendArchivistErrorLog(root, errEntry);
      writeJson(statePathFor(root), state);
      continue;
    }
    usedModel = res.model || usedModel;
    const chunkArticles = (res.articles || []).filter(a => !allowed || allowed.has(a.section));

    if (mode === 'consolidate') {
      const chunkWritten = applyConsolidatedArticles(root, chunkArticles);
      written.push(...chunkWritten);
      const priv = runDocsPrivacyCheck(root);
      if (!priv.ok) {
        const errEntry = { at: new Date().toISOString(), mode, sections: secChunk, model: usedModel, err: 'docs-privacy failed: ' + priv.out };
        errors.push(errEntry);
        state.lastError = errEntry;
        appendArchivistErrorLog(root, errEntry);
        writeJson(statePathFor(root), state);
        continue;
      }
      state.archived = state.archived || {};
      for (const it of chunkItems) state.archived[it.code] = it.hash;
      for (const a of chunkArticles) processedSections.add(a.section);
    } else {
      const chunkWritten = applyDraftArticles(root, chunkArticles);
      written.push(...chunkWritten);
      state.drafted = state.drafted || {};
      for (const it of chunkItems) state.drafted[it.code] = it.hash;
    }

    // Persist progress immediately after every successful chunk
    state.lastRunAt = new Date().toISOString();
    state.lastModel = usedModel;
    state.lastMode = mode;
    writeJson(statePathFor(root), state);
  }

  let retiredDrafts = [];
  if (mode === 'consolidate' && processedSections.size > 0) {
    retiredDrafts = retirePromotedDrafts(root, doc, state, processedSections);
    if (!opts._mockInvoke) touchGraphs(root);
  }
  const after = scanQueue(root, {});
  return {
    ok: errors.length === 0,
    mode,
    model: usedModel,
    written,
    realitySynced,
    retiredDrafts,
    errors,
    err: errors.length ? errors.map(e => e.err).join('; ') : null,
    queue: after.doc
  };
}

function handleBg(root, opts) {
  const qFile = queuePathFor(root);
  if (opts.event === 'idle' && isFresh(qFile, IDLE_TTL_HOURS) && !opts.force) {
    return { skipped: 'fresh_ttl' };
  }
  const lockFile = lockPathFor(root);
  const pendingFlag = pendingFlagPathFor(root);
  const lockOpts = { actor: 'archivist-sync', pid: process.pid, minAgeMs: STALE_LOCK_MS };
  const lockRes = acquireLock(lockFile, lockOpts);
  if (!lockRes.acquired) {
    if (opts.event === 'accept' || opts.event === 'close' || opts.event !== 'idle') {
      writeJson(pendingFlag, { event: opts.event, card: opts.card || null, requestedAt: new Date().toISOString() });
      return { skipped: 'locked', pendingFlagged: true };
    }
    return { skipped: 'locked', pendingFlagged: false };
  }
  try {
    let result = runSyncWorkflow(root, opts);
    let drainRuns = 0;
    while (fs.existsSync(pendingFlag) && drainRuns < 2) {
      const pending = readJson(pendingFlag, { event: 'close' });
      try { fs.unlinkSync(pendingFlag); } catch { /* ignore */ }
      drainRuns += 1;
      acquireLock(lockFile, lockOpts);
      const drainOpts = { ...opts, event: (pending && pending.event) || 'close', card: null };
      result = runSyncWorkflow(root, drainOpts);
    }
    return result;
  } finally {
    releaseLock(lockFile, lockOpts);
  }
}

function tempBaseDir() {
  const env = process.env.FORMA_TEST_TMP;
  try {
    if (env && fs.statSync(env).isDirectory()) return env;
  } catch {}
  return os.tmpdir();
}

function runSelfTest() {
  const assert = require('assert');
  const tmp = fs.mkdtempSync(path.join(tempBaseDir(), 'archivist-sync-test-'));
  const c10Code = ['card', '10'].join('-');
  const c11Code = ['card', '11'].join('-');
  const routeTag = ['route', '4'].join('-');
  try {
    fs.mkdirSync(path.join(tmp, '.devtool', 'features', 'done'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'project', 'docs', '03-protocol'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'project', 'docs', '07-channels'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'project', 'experience'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'project', 'config'), { recursive: true });
    fs.mkdirSync(path.join(tmp, '.forma', 'living'), { recursive: true });

    const fakeSecret = ['sk', 'or', 'v1', 'testsecret987654321xyzabc'].join('-');
    fs.writeFileSync(path.join(tmp, '.env'), `OPENROUTER_API_KEY=${fakeSecret}\nFORMA_RES_OPENCODE=opencode-go-subscription\n`, 'utf8');
    fs.writeFileSync(path.join(tmp, 'project', 'docs', '_toc.json'), JSON.stringify({
      title: { en: 'Docs', ru: 'Docs' },
      items: [
        { title: { en: '7. Channels', ru: '7. Channels' }, page: '07-channels/README.md' },
        { title: { en: '3. Protocol', ru: '3. Protocol' }, page: '03-protocol/README.md' }
      ]
    }), 'utf8');
    fs.writeFileSync(path.join(tmp, 'project', 'docs', '03-protocol', 'README.md'), '# 03\n', 'utf8');
    fs.writeFileSync(path.join(tmp, 'project', 'docs', '07-channels', 'README.md'), '# 07\n', 'utf8');
    fs.writeFileSync(path.join(tmp, 'project', 'experience', 'deploy-notes.md'), '# Exp\n', 'utf8');

    fs.writeFileSync(path.join(tmp, '.devtool', 'features', `${c10Code}-site-deploy.md`), [
      '---',
      `id: "${c10Code}-site-deploy"`,
      'status: "review"',
      'assignee: "Intent"',
      'epic: "7. Channels"',
      `labels: ["goal-channels", "${routeTag}"]`,
      '---',
      `# ${c10Code} \u00b7 Site build and deploy pipeline`,
      '',
      '## Task',
      '10 \u00b7 work | Build Astro site and deploy via Coolify | check: ok | 2 | Intent',
      '',
      '## Kit',
      '- Files: `project/production/site/package.json`',
      '',
      '## Result',
      `Built pipeline cleanly on opencode-go-subscription, key=${fakeSecret}.`
    ].join('\n'), 'utf8');

    fs.writeFileSync(path.join(tmp, '.devtool', 'features', 'done', `${c11Code}-hooks.md`), [
      '---',
      `id: "${c11Code}-hooks"`,
      'status: "done"',
      'assignee: "Core"',
      'epic: "3. Protocol"',
      `labels: ["goal-protocol", "${routeTag}"]`,
      '---',
      `# ${c11Code} \u00b7 Hook runner automation`,
      '',
      '## Task',
      '11 \u00b7 tooling | Hook runner for card-move | check: ok | 2 | Core',
      '',
      '## Result',
      'Added hook in `.fixture/hooks/intent-start.sh`.'
    ].join('\n'), 'utf8');

    const { doc } = scanQueue(tmp, {});
    assert.strictEqual(doc.sections.length, 10, '10 sections always listed');
    assert.strictEqual(doc.sections[0].order, 1, 'SECTIONS_SCHEMA order 1..10');
    assert.strictEqual(doc.sections[9].order, 10, 'SECTIONS_SCHEMA order 10');
    assert(Array.isArray(doc.sections[0].subsections) && doc.sections[0].subsections.length >= 3, 'canonical subsections attached');
    assert(typeof doc.overallCompletenessPct === 'number' && typeof doc.structuredSectionsCount === 'number', 'dashboard maturity metrics present');
    assert.strictEqual(doc.queueTotal, doc.queue.length, 'queueTotal matches full queue without 60-card slice loss');
    assert.strictEqual(doc.pendingAcceptCount, 2, '2 pending accept cards detected');
    assert.strictEqual(doc.pendingCloseCount, 1, '1 closed card needs consolidation');
    assert.strictEqual(doc.experienceCount, 1, 'experience file counted');
    const qRaw = fs.readFileSync(queuePathFor(tmp), 'utf8');
    assert(!qRaw.includes(fakeSecret), 'secret never leaked into archivist-queue.json');
    assert(qRaw.includes('opencode-go-subscription') && !qRaw.includes('[[FORMA_RES_OPENCODE]]'), 'FORMA_RES_* not masked as secret');
    console.log('ok   model-free queue scans 10 sections, maturity metrics, and preserves FORMA_RES_*');

    const c10 = doc.queue.find(q => q.code === c10Code);
    assert(c10 && c10.primarySection === '07-channels' && c10.sections.length <= 2, 'c10 mapped to 1 primarySection + <=1 secondarySection');
    const c11 = doc.queue.find(q => q.code === c11Code);
    assert(c11 && c11.primarySection === '03-protocol' && c11.sections.length <= 2, 'c11 mapped to 1 primarySection + <=1 secondarySection');
    console.log('ok   deterministic section mapper assigns 1 primarySection + max 1 secondarySection');

    // Table integrity test for normalizeMdSpacing
    const mdSample = '## Section Heading\nIntro text before table.\n| Col A | Col B |\n| --- | --- |\n\n| Val 1 | Val 2 |\n| Val 3 | Val 4 |\n## Next Glued\n- item 1\n- item 2';
    const normMd = normalizeMdSpacing(mdSample);
    assert(normMd.includes('| Col A | Col B |\n| --- | --- |\n| Val 1 | Val 2 |\n| Val 3 | Val 4 |'), 'Markdown table rows kept contiguous without blank lines');
    assert(normMd.includes('## Section Heading\n\nIntro text'), 'Heading separated by blank line');
    assert(normMd.includes('## Next Glued\n\n- item 1'), 'Heading separated from list');
    console.log('ok   normalizeMdSpacing preserves contiguous Markdown tables and separates headings');

    const prompt = buildSynthesisPrompt(tmp, [c10], doc.sections, 'draft');
    assert(!new RegExp('\\b' + c10Code + '\\b', 'i').test(prompt), 'internal card code stripped from docs synthesis prompt');
    assert(prompt.includes('FACTUAL GROUNDING CONTRACT'), 'Factual Grounding Contract present');
    assert(prompt.includes('allowedSubsections') && prompt.includes('MERGE RULE'), 'allowedSubsections and merge rule in prompt');
    console.log('ok   prompt includes allowedSubsections, merge rule, and Factual Grounding Contract');

    const draftFiles = applyDraftArticles(tmp, [{
      section: '07-channels',
      slug: 'site-deploy-pipeline',
      title_ru: 'Site Deploy Sequence',
      summary: `Delivered build flow from ${c10Code}`,
      markdown: `1. Build site.\n2. Deploy container (via ${routeTag}).`
    }]);
    assert.strictEqual(draftFiles.length, 1);
    const dText = fs.readFileSync(path.join(tmp, draftFiles[0]), 'utf8');
    assert(!new RegExp('\\b' + c10Code + '\\b', 'i').test(dText) && !new RegExp('\\b' + routeTag + '\\b', 'i').test(dText), 'draft strips internal board words');
    console.log('ok   draft writer updates .forma/living/archivist-drafts/ cleanly');

    const docFiles = applyConsolidatedArticles(tmp, [{
      section: '03-protocol',
      slug: 'hook-automation',
      title_ru: 'Hook Automation',
      title_en: 'Hook Automation',
      markdown: 'Hooks trigger queue updates cleanly.'
    }]);
    assert.strictEqual(docFiles.length, 1);
    const toc = readJson(path.join(tmp, 'project', 'docs', '03-protocol', '_toc.json'), null);
    assert(toc && toc.items.some(i => i.page === 'hook-automation.md'), 'per-section _toc.json created/updated');
    const rootToc = readJson(path.join(tmp, 'project', 'docs', '_toc.json'), null);
    const idx3 = rootToc.items.findIndex(x => JSON.stringify(x).includes('03-protocol'));
    const idx7 = rootToc.items.findIndex(x => JSON.stringify(x).includes('07-channels'));
    assert(idx3 >= 0 && idx7 > idx3, 'root _toc.json reordered strictly 01..10');

    // Per-chunk progress & error logging test (3 sections -> 2 chunks in consolidate mode)
    const c12Code = ['card', '12'].join('-');
    fs.mkdirSync(path.join(tmp, 'project', 'docs', '01-analytics'), { recursive: true });
    fs.writeFileSync(path.join(tmp, '.devtool', 'features', 'done', `${c12Code}-budget.md`), [
      '---',
      `id: "${c12Code}-budget"`,
      'status: "done"',
      'assignee: "Core"',
      'epic: "1. Analytics"',
      'labels: ["goal-analytics"]',
      '---',
      `# ${c12Code} \u00b7 Token budget tracking`,
      '',
      '## Task',
      '12 \u00b7 work | Track token spend per cycle | check: ok | 2 | Core',
      '',
      '## Result',
      'Added token tracking.'
    ].join('\n'), 'utf8');
    fs.writeFileSync(path.join(tmp, '.devtool', 'features', 'done', `${c10Code}-site-deploy.md`),
      fs.readFileSync(path.join(tmp, '.devtool', 'features', `${c10Code}-site-deploy.md`), 'utf8').replace('status: "review"', 'status: "done"'),
      'utf8');
    fs.unlinkSync(path.join(tmp, '.devtool', 'features', `${c10Code}-site-deploy.md`));

    const chunkRun = runSyncWorkflow(tmp, {
      event: 'close',
      force: true,
      _mockInvoke: (pr, secChunk) => {
        if (secChunk && secChunk.includes('07-channels')) return { ok: false, model: 'mock', err: 'simulated chunk failure' };
        return {
          ok: true,
          model: 'mock',
          articles: [
            { section: '01-analytics', slug: 'token-budget', title_ru: 'Token Budget', markdown: 'Steps.' },
            { section: '03-protocol', slug: 'hooks-sync', title_ru: 'Hooks Sync', markdown: 'Steps.' }
          ]
        };
      }
    });
    assert(chunkRun.errors && chunkRun.errors.length === 1, 'chunk error captured without aborting whole batch');
    assert(fs.existsSync(errorsLogPathFor(tmp)), 'archivist-errors.log written');
    const savedState = readJson(statePathFor(tmp), {});
    assert(savedState.archived && savedState.archived[c11Code] === c11.hash && savedState.archived[c12Code],
      'successful chunk progress persisted to state.archived');
    console.log('ok   per-chunk progress persisted and errors logged');

    // Lock contention + archivist-pending.flag + PID-verified lease test
    const lockFile = lockPathFor(tmp);
    fs.mkdirSync(path.dirname(lockFile), { recursive: true });
    fs.writeFileSync(lockFile, '99999', 'utf8');
    const lockedRes = handleBg(tmp, { event: 'close', card: '11' });
    assert(lockedRes.skipped === 'locked' && lockedRes.pendingFlagged === true && fs.existsSync(pendingFlagPathFor(tmp)),
      'locked accept/close sets archivist-pending.flag');
    fs.unlinkSync(lockFile);
    try { fs.unlinkSync(pendingFlagPathFor(tmp)); } catch { /* ignore */ }

    fs.writeFileSync(lockFile, `other-actor\t${process.pid}\t1\t1\n`, 'utf8');
    const liveLocked = handleBg(tmp, { event: 'close', card: '11' });
    assert(liveLocked.skipped === 'locked', 'live PID lock is protected even when epoch is old');
    fs.unlinkSync(lockFile);
    try { fs.unlinkSync(pendingFlagPathFor(tmp)); } catch { /* ignore */ }

    let deadPid = 999999;
    while (isPidAlive(deadPid)) deadPid -= 1;
    const nowTs = Date.now();
    fs.writeFileSync(lockFile, `dead-actor\t${deadPid}\t${nowTs}\t${nowTs}\n`, 'utf8');
    const deadReclaimed = handleBg(tmp, { event: 'close', card: '11' });
    assert(deadReclaimed.ok === true && !fs.existsSync(lockFile), 'dead PID lock is reclaimed immediately and released');

    // Baseline archive test
    const baseRes = runSyncWorkflow(tmp, { baselineArchive: true });
    assert(baseRes.ok && baseRes.baselinedCount >= 1, 'baseline-archive marks done cards in state.archived');
    console.log('ok   pending flag, baseline-archive, and root _toc.json ordering verified');

    applyDraftArticles(tmp, [{ section: '03-protocol', slug: 'hook-draft', title_ru: 'Hook Draft', markdown: 'Draft note.' }]);
    const st = { drafted: { [c10Code]: c10.hash, [c11Code]: c11.hash }, archived: { [c11Code]: c11.hash } };
    const retired = retirePromotedDrafts(tmp, doc, st, new Set(['03-protocol', '07-channels']));
    assert.deepStrictEqual(retired, ['.forma/living/archivist-drafts/03-protocol.md'], 'consolidated section draft removed while unarchived draft stays');
    assert(fs.existsSync(path.join(draftsDirFor(tmp), '07-channels.md')), 'pending unarchived draft preserved');
    console.log('ok   consolidator updates project/docs/<sec>/_toc.json and retires promoted drafts');

    const tNoSubq = resolveArchivistTargets(tmp);
    assert(tNoSubq.tier1 === 'opencode/subq-savant-1.4-free', 'without SUBQ_API_KEY, tier1 falls back to opencode free');
    assert(tNoSubq.tier2.some(x => x.provider === 'openrouter'), 'tier2 openrouter fallback configured');
    writeJson(path.join(tmp, '.forma', 'living', 'broker-index.json'), {
      cli: [{ id: 'opencode', version: '1.0.0' }],
      env: { keys: { SUBQ_API_KEY: true, OPENROUTER_API_KEY: true } }
    });
    const tSubq = resolveArchivistTargets(tmp);
    assert(tSubq.tier1 === 'subq:subq-savant-1.4', 'with SUBQ_API_KEY, subq:subq-savant-1.4 is first-choice tier1');
    assert(tSubq.tier2.some(x => x.provider === 'opencode-cli' && x.model === 'opencode/subq-savant-1.4-free'), 'opencode free is tier2 fallback');
    assert(tSubq.tier2.some(x => x.provider === 'openrouter'), 'openrouter is tier2 fallback');
    console.log('ok   3-tier resolver prioritizes subq:subq-savant-1.4 then opencode free and openrouter');

    // Goal-Playbook Architecture self-tests (--sync-goals, --check-goals, reality-sync)
    const gDir = path.join(tmp, 'project', 'goals', 'goal-protocol');
    fs.mkdirSync(gDir, { recursive: true });
    const gFile = path.join(gDir, 'GOAL.md');
    const gContent = '---\ndraft: false\n---\n\n# Protocol Goal\n\n**\u041e\u0431\u0440\u0430\u0437 \u0432 \u044d\u0442\u043e\u043c \u043f\u0440\u043e\u0435\u043a\u0442\u0435**: Automated protocol checks.\n';
    fs.writeFileSync(gFile, gContent, 'utf8');
    const gStatBefore = fs.statSync(gFile);

    const cardGoalCode = ['card', '99'].join('-');
    fs.writeFileSync(path.join(tmp, '.devtool', 'features', `${cardGoalCode}-umbrella.md`), [
      '---',
      `id: "${cardGoalCode}-umbrella"`,
      'status: "in-progress"',
      'assignee: "Intent"',
      'epic: "results"',
      'labels: ["goal-results", "goal"]',
      '---',
      `# ${cardGoalCode} \u00b7 Umbrella Goal`,
      '',
      '## Task',
      '99 \u00b7 tooling | Umbrella goal summary | check: ok | 3 | Intent'
    ].join('\n'), 'utf8');

    const syncRes = syncGoalPlaybooks(tmp, {});
    assert.strictEqual(syncRes.ok, true);
    assert.strictEqual(syncRes.created.length, 2, '2 playbooks scaffolded (GOAL.md + #goal card)');
    assert.strictEqual(fs.readFileSync(gFile, 'utf8'), gContent, 'GOAL.md bytes untouched (Prohibition 8)');
    assert.strictEqual(fs.statSync(gFile).mtimeMs, gStatBefore.mtimeMs, 'GOAL.md mtime untouched (Prohibition 8)');

    const pbProto = path.join(tmp, 'project', 'docs', '03-protocol', 'goals', 'goal-protocol', 'PLAYBOOK.md');
    const pbCard = path.join(tmp, 'project', 'docs', '09-results', 'goals', cardGoalCode, 'PLAYBOOK.md');
    assert(fs.existsSync(pbProto), 'goal-protocol PLAYBOOK.md placed in 03-protocol');
    assert(fs.existsSync(pbCard), 'card #goal PLAYBOOK.md placed in 09-results');

    const chk1 = checkGoals(tmp, {});
    assert.strictEqual(chk1.existingCount, 2);
    assert.strictEqual(chk1.readyCount, 0, 'fresh stub has methodologyReady=false');

    const filledPb = fs.readFileSync(pbProto, 'utf8')
      .replace('<!-- status: methodology-pending -->', '')
      .replace('- TBD: candidate tools and methodologies considered', '- Node.js scripts and strict JSON gates');
    fs.writeFileSync(pbProto, filledPb, 'utf8');
    const chk2 = checkGoals(tmp, { goal: 'goal-protocol' });
    assert.strictEqual(chk2.goals[0].methodologyReady, true, 'filled playbook has methodologyReady=true');

    const cChildCode = ['card', '100'].join('-');
    fs.writeFileSync(path.join(tmp, '.devtool', 'features', 'done', `${cChildCode}-child.md`), [
      '---',
      `id: "${cChildCode}-child"`,
      'status: "done"',
      'assignee: "Core"',
      'epic: "protocol"',
      `labels: ["for-goal:goal-protocol", "from-${cardGoalCode}"]`,
      '---',
      `# ${cChildCode} \u00b7 Child deliverable`,
      '',
      '## Task',
      '100 \u00b7 work | Deliver reality item | check: ok | 2 | Core',
      '',
      '## Result',
      'Verified reality item in production.'
    ].join('\n'), 'utf8');

    const consRes1 = runSyncWorkflow(tmp, { consolidate: true });
    assert(consRes1.realitySynced.includes('project/docs/03-protocol/goals/goal-protocol/PLAYBOOK.md'), 'realitySynced updated goal-protocol playbook');
    assert(consRes1.realitySynced.includes(`project/docs/09-results/goals/${cardGoalCode}/PLAYBOOK.md`), 'realitySynced updated #goal card playbook');
    const pbAfter1 = fs.readFileSync(pbProto, 'utf8');
    const consRes2 = runSyncWorkflow(tmp, { consolidate: true });
    assert.strictEqual(consRes2.realitySynced.length, 0, 'second consolidate is idempotent (no duplicate reality entries)');
    assert.strictEqual(fs.readFileSync(pbProto, 'utf8'), pbAfter1, 'playbook unchanged on second consolidate');
    console.log('ok   goal-playbook sync, check-goals, and idempotent reality-sync verified');

    console.log('archivist-sync self-test: green');
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 }); } catch {}
  }
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.selfTest) {
    runSelfTest();
    return;
  }
  const root = opts.root ? path.resolve(opts.root) : ROOT;
  if (opts.bg) {
    const res = handleBg(root, opts);
    if (opts.json) process.stdout.write(JSON.stringify(res, null, 2) + '\n');
    return;
  }
  const res = runSyncWorkflow(root, opts);
  if (opts.json) {
    process.stdout.write(JSON.stringify(res, null, 2) + '\n');
  } else if (res.mode === 'sync-goals') {
    console.log(`archivist-sync: mode=sync-goals ok=${res.ok} total=${res.totalGoals} created=${res.created.length} existing=${res.existing.length}${res.dryRun ? ' (dry-run)' : ''}`);
  } else if (res.mode === 'check-goals') {
    console.log(`archivist-sync: mode=check-goals ok=${res.ok} total=${res.total} existing=${res.existingCount} ready=${res.readyCount}`);
  } else {
    const q = res.queue || {};
    console.log(`archivist-sync: mode=${res.mode} ok=${res.ok} pendingAccept=${q.pendingAcceptCount || 0} pendingClose=${q.pendingCloseCount || 0} drafts=${q.draftsCount || 0}${res.model ? ' model=' + res.model : ''}${res.skipped ? ' (' + res.skipped + ')' : ''}`);
    if (res.written && res.written.length) {
      console.log('  written: ' + res.written.join(', '));
    }
    if (res.retiredDrafts && res.retiredDrafts.length) {
      console.log('  retired drafts: ' + res.retiredDrafts.join(', '));
    }
    if (!res.ok && res.err) {
      console.error('  error: ' + res.err);
      process.exitCode = 1;
    }
  }
}

if (require.main === module) main();

module.exports = {
  SECTIONS_SCHEMA,
  scanQueue,
  mapCardToSections,
  normalizeMdSpacing,
  syncRootDocsToc,
  resolveArchivistTargets,
  buildSynthesisPrompt,
  parseSynthesisResponse,
  applyDraftArticles,
  applyConsolidatedArticles,
  retirePromotedDrafts,
  discoverGoals,
  resolveGoalSection,
  syncGoalPlaybooks,
  checkGoals,
  syncPlaybookReality,
  runSyncWorkflow,
  handleBg
};
