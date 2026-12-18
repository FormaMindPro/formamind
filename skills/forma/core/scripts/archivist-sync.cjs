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
 *   node .claude/scripts/archivist-sync.cjs --scan [--card NNN] [--json] [--root <dir>]
 *   node .claude/scripts/archivist-sync.cjs --bg --event accept|close|idle [--card NNN] [--root <dir>]
 *   node .claude/scripts/archivist-sync.cjs --draft [--card NNN] [--dry-run] [--root <dir>]
 *   node .claude/scripts/archivist-sync.cjs --consolidate [--dry-run] [--root <dir>]
 *   node .claude/scripts/archivist-sync.cjs --self-test
 *
 * ASCII-only executable script (prohibition 19); no project traces (prohibition 16).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const STALE_LOCK_MS = 10 * 60 * 1000;
const IDLE_TTL_HOURS = 12;

const TEN_SECTIONS = [
  { id: '01-analytics', num: '01', keywords: /\b(econom|token|cost|price|spend|rate|model|broker|analytics|budget|go-cost|openrouter|opencode)\b/i, goals: ['goal-analytics'] },
  { id: '02-structure', num: '02', keywords: /\b(structure|docs|roadmap|toc|_toc|manual|forma-dashboard|antigravity-app|documentation|archivist)\b/i, goals: ['goal-structure'] },
  { id: '03-protocol', num: '03', keywords: /\b(protocol|route|plumb|kit|spec|core|intent|board|card-move|hook|check-ready|sync-engines|skill|caveman)\b/i, goals: ['goal-protocol'] },
  { id: '04-resources', num: '04', keywords: /\b(resource|asset|describer|media|image|video|audio|prompt|reference|vars|env|cli|scanner|magnific|s3)\b/i, goals: ['goal-resources'] },
  { id: '05-balance', num: '05', keywords: /\b(balance|journal|threshold|limit|error|fix|bug|stop|guard|privacy|secret|credential|health)\b/i, goals: ['goal-balance'] },
  { id: '06-discussion', num: '06', keywords: /\b(discussion|interview|decision|question|choice|brief|agree)\b/i, goals: ['goal-discussion'] },
  { id: '07-channels', num: '07', keywords: /\b(channel|pipeline|deploy|build|release|site|astro|coolify|installer|plugin|ci|publish|workflow|sequence)\b/i, goals: ['goal-channels', 'goal-01'] },
  { id: '08-competencies', num: '08', keywords: /\b(competenc|experience|role|agent|profile|run-|audience|training|extract)\b/i, goals: ['goal-competencies'] },
  { id: '09-results', num: '09', keywords: /\b(result|product|feature|deliverable|ui|tab|api|dictation|transcri|asr|whisper|gigaam)\b/i, goals: ['goal-results'] },
  { id: '10-template', num: '10', keywords: /\b(template|scaffold|reusable|portable|pattern|starter|playbook|guide|schema)\b/i, goals: ['goal-template'] }
];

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
    scan: false, bg: false, draft: false, consolidate: false,
    dryRun: false, json: false, selfTest: false, force: false,
    event: 'idle', card: null, batch: null, root: null
  };
  for (let i = 0; i < argv.length; i += 1) {
    const v = argv[i];
    if (v === '--scan') o.scan = true;
    else if (v === '--bg') o.bg = true;
    else if (v === '--draft') o.draft = true;
    else if (v === '--consolidate') o.consolidate = true;
    else if (v === '--dry-run') o.dryRun = true;
    else if (v === '--json') o.json = true;
    else if (v === '--self-test') o.selfTest = true;
    else if (v === '--force') o.force = true;
    else if (v === '--event') o.event = String(argv[++i] || 'idle');
    else if (v === '--card') o.card = String(argv[++i] || '');
    else if (v === '--batch') o.batch = Math.max(1, Number(argv[++i]) || 1);
    else if (v === '--root') o.root = String(argv[++i] || '');
    else { console.error('archivist-sync: unknown argument ' + v); process.exit(1); }
  }
  if (!o.scan && !o.bg && !o.draft && !o.consolidate && !o.selfTest) o.scan = true;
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
  const titleClean = h1.replace(/^card-\d+\s*[·\-:]\s*/i, '').trim();
  const labels = [];
  if (fm.labels) {
    for (const item of fm.labels.replace(/^\[|\]$/g, '').split(',')) {
      const clean = item.trim().replace(/^["']|["']$/g, '');
      if (clean) labels.push(clean);
    }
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
    file: path.relative(ROOT, filePath).replace(/\\/g, '/'),
    status: String(fm.status || ''),
    assignee: String(fm.assignee || ''),
    epic: String(fm.epic || ''),
    goal,
    title: titleClean,
    delivers: delivers.slice(0, 320),
    result: resultText.slice(0, 1200),
    files: Array.from(files).slice(0, 20),
    modified: String(fm.modified || fm.completedAt || ''),
    hash
  };
}

function mapCardToSections(card) {
  const out = new Set();
  for (const [re, sec] of EPIC_SECTION_MAP) {
    if (re.test(card.epic || '')) { out.add(sec); break; }
  }
  const blob = [card.title, card.delivers, card.result, card.files.join(' ')].join('\n');
  for (const s of TEN_SECTIONS) {
    if (card.goal && s.goals.includes(card.goal)) out.add(s.id);
    if (s.keywords.test(blob)) out.add(s.id);
  }
  if (/\.(md|json)$/i.test(card.files.join(' ')) && /(skill|profile|pipeline|deploy|build|template|scaffold)/i.test(blob)) {
    out.add('10-template');
  }
  if (!out.size) out.add('09-results');
  return Array.from(out).sort();
}

function collectEnvSecretValues(root) {
  const secrets = [];
  const envFile = path.join(root, '.env');
  if (!fs.existsSync(envFile)) return secrets;
  try {
    for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/);
      if (!m) continue;
      const val = m[2].trim().replace(/^["']|["']$/g, '');
      if (val.length >= 12 && !/^(true|false|null|none|opencode|subscription)$/i.test(val)) {
        secrets.push({ name: m[1], val });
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

function scanDocsInventory(root) {
  const docsDir = path.join(root, 'project', 'docs');
  const rootToc = readJson(path.join(docsDir, '_toc.json'), { items: [] });
  const titleByPage = new Map();
  for (const item of Array.isArray(rootToc.items) ? rootToc.items : []) {
    if (!item || !item.page) continue;
    const folder = String(item.page).split('/')[0];
    const lbl = item.title && typeof item.title === 'object' ? (item.title.ru || item.title.en || folder) : String(item.title || folder);
    titleByPage.set(folder, lbl);
  }
  const draftsDir = draftsDirFor(root);
  const out = [];
  for (const sec of TEN_SECTIONS) {
    const dir = path.join(docsDir, sec.id);
    let fileCount = 0;
    let bytes = 0;
    let tocItems = 0;
    let updatedAt = null;
    if (fs.existsSync(dir)) {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!e.isFile()) continue;
        const st = fs.statSync(path.join(dir, e.name));
        fileCount += 1;
        bytes += st.size;
        const iso = st.mtime.toISOString();
        if (!updatedAt || iso > updatedAt) updatedAt = iso;
      }
      const subToc = readJson(path.join(dir, '_toc.json'), null);
      if (subToc && Array.isArray(subToc.items)) tocItems = subToc.items.length;
    }
    const draftFile = path.join(draftsDir, sec.id + '.md');
    const draftExists = fs.existsSync(draftFile);
    out.push({
      id: sec.id,
      num: sec.num,
      title: titleByPage.get(sec.id) || sec.id,
      fileCount,
      bytes,
      tocItems,
      draftExists,
      updatedAt,
      pendingCards: 0,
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
      if (lane === 'active' && meta.status !== 'review' && meta.status !== 'done' && !normFilter) continue;
      meta.lane = lane;
      meta.delivers = scrubTextBasic(meta.delivers, secrets);
      meta.result = scrubTextBasic(meta.result, secrets);
      meta.sections = mapCardToSections(meta);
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
    if (isArchived && !(opts && opts.force)) continue;

    const needsConsolidate = (c.status === 'done' || c.lane === 'done') && !isArchived;
    const needsDraft = !isDrafted && !isArchived;
    if (!needsConsolidate && !needsDraft && !(opts && opts.card)) continue;

    if (needsDraft) pendingAcceptCount += 1;
    if (needsConsolidate) pendingCloseCount += 1;
    for (const sid of c.sections) {
      const s = secMap.get(sid);
      if (s) s.pendingCards += 1;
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
      sections: c.sections,
      hash: c.hash,
      needsDraft,
      needsConsolidate
    });
  }

  const draftsDir = draftsDirFor(root);
  const draftsCount = fs.existsSync(draftsDir)
    ? fs.readdirSync(draftsDir).filter(f => f.endsWith('.md')).length
    : 0;
  const expDir = path.join(root, 'project', 'experience');
  const expFiles = fs.existsSync(expDir)
    ? fs.readdirSync(expDir).filter(f => f.endsWith('.md') && !f.startsWith('_')).sort()
    : [];

  const doc = {
    version: 1,
    updatedAt: new Date().toISOString(),
    ttlHours: IDLE_TTL_HOURS,
    lastRunAt: state.lastRunAt || null,
    lastModel: state.lastModel || null,
    lastMode: state.lastMode || null,
    pendingAcceptCount,
    pendingCloseCount,
    draftsCount,
    experienceCount: expFiles.length,
    sections,
    queue: queue.slice(0, 60)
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
  if (hasOpencode) {
    targets.tier1 = 'opencode/subq-savant-1.4-free';
    if (idx && idx.tiers && idx.tiers.long_context && idx.tiers.long_context.tier2_online) {
      const freeSav = idx.tiers.long_context.tier2_online.find(m => m.free && /savant|deepseek|muse/i.test(m.address));
      if (freeSav) targets.tier1 = freeSav.address;
    }
  }
  const keys = (idx && idx.env && idx.env.keys) || {};
  const orModel = (reg && Array.isArray(reg.models) && reg.models.find(m => m.address === 'openrouter:deepseek/deepseek-v4-flash'))
    ? 'openrouter:deepseek/deepseek-v4-flash'
    : 'openrouter:deepseek/deepseek-v4-flash';
  if (keys.OPENROUTER_API_KEY !== false) {
    targets.tier2.push({ provider: 'openrouter', model: orModel.replace(/^openrouter:/, ''), label: orModel });
  }
  if (keys.SUBQ_API_KEY) {
    targets.tier2.push({ provider: 'subq', model: 'subq-savant-1.4', label: 'subq:subq-savant-1.4' });
  }
  if (idx && idx.tiers && idx.tiers.local && idx.tiers.local.tier3_local) {
    targets.tier3 = idx.tiers.local.tier3_local;
  }
  return targets;
}

function resolveScript(root, name) {
  const candidates = [
    path.join(root, '.forma', 'scripts', name),
    path.join(__dirname, name),
    path.join(root, '.claude', 'scripts', name),
  ];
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

function buildSynthesisPrompt(root, items, sections, mode, onlySections) {
  const targetIds = new Set();
  for (const it of items) for (const s of it.sections || []) {
    if (!onlySections || onlySections.includes(s)) targetIds.add(s);
  }
  const docsExcerpts = [];
  for (const sid of Array.from(targetIds).sort()) {
    const secDir = path.join(root, 'project', 'docs', sid);
    const readme = path.join(secDir, 'README.md');
    const draft = path.join(draftsDirFor(root), sid + '.md');
    const toc = readJson(path.join(secDir, '_toc.json'), null);
    let body = '';
    try { body = fs.readFileSync(readme, 'utf8').slice(0, 1600); } catch {}
    let draftBody = '';
    try { draftBody = fs.readFileSync(draft, 'utf8').slice(0, 1200); } catch {}
    docsExcerpts.push({
      section: sid,
      existingToc: toc,
      readmeHead: body,
      currentDraft: draftBody
    });
  }
  const sanitizedItems = items.slice(0, 25).map(it => ({
    topic: stripInternalBoardWords(it.title),
    epic: it.epic,
    delivers: stripInternalBoardWords(it.delivers),
    outcome: stripInternalBoardWords(it.result),
    files: it.files,
    sections: it.sections
  }));
  const rootToc = readJson(path.join(root, 'project', 'docs', '_toc.json'), null);
  const payload = JSON.stringify({ mode, rootToc, items: sanitizedItems, sectionsContext: docsExcerpts });
  return [
    'TASK: You are Archivist - Documentation System Architect. Organize confirmed engineering work into a 10-section multi-level documentation tree (sections 01..10 aligned 1:1 with the 10 project epics -> logical subsections -> ordered pages, step-by-step build/deploy sequences, mappings, and reusable instructions).',
    'STRICT RULES:',
    '1. NEVER include card codes (card-NNN), route codes (route-N), node names (Intent/Spec/Kit/Run/Core), or any secret/API key/token values (Prohibitions 15 & 16).',
    '2. Write in clean Russian: put a blank line after EVERY heading line (#, ##, ###) and before EVERY list, table, or code block. Never put heading text and paragraph text on the same line.',
    '3. Refer ONLY to real archivist-sync.cjs flags (--scan, --draft, --consolidate, --bg --event idle|accept|close); never invent --to accept or --to close.',
    '4. Group updates strictly into these target section(s): ' + (onlySections && onlySections.length ? onlySections.join(', ') : '01-analytics..10-template') + ' and organize them into logical subsections (Architecture, Pipelines & Builds, Instructions & Runbooks, Experience & Templates) so readers understand how everything is built and ordered.',
    '5. Reuse or refine existing pages/subsections from existingToc instead of creating duplicates.',
    '6. Reply with STRICT JSON only (no markdown fences):',
    '{"articles":[{"section":"03-protocol","subsection_ru":"<subsection name or empty>","subsection_en":"<en subsection>","slug":"<kebab-slug>","title_ru":"<page title>","title_en":"<en page title>","summary":"<1-2 lines>","markdown":"<well-formatted markdown with steps/mapping/instructions>"}]}',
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
  if (targets.tier1) {
    const r = spawnSync('opencode', ['run', '--pure', '-m', targets.tier1], {
      cwd: root, input: scrub.scrubbed + '\n', encoding: 'utf8', shell: true, timeout: 180000, windowsHide: true
    });
    if (r.status === 0) {
      const parsed = parseSynthesisResponse(r.stdout);
      if (parsed) return { ok: true, model: targets.tier1, articles: parsed.articles };
      reasons.push(targets.tier1 + ': non-JSON (' + String(r.stdout || '').trim().slice(0, 80) + ')');
    } else {
      reasons.push(targets.tier1 + ': exit ' + r.status + ' ' + String(r.stderr || '').trim().slice(0, 80));
    }
  }
  const bridge = resolveScript(root, 'external-model-bridge.cjs');
  if (bridge) {
    const workDir = path.join(root, '.forma', 'dashboard', '.cache');
    fs.mkdirSync(workDir, { recursive: true });
    const promptFile = path.join(workDir, 'archivist-bridge-prompt.txt');
    fs.writeFileSync(promptFile, scrub.scrubbed, 'utf8');
    for (const t of targets.tier2 || []) {
      const outFile = path.join(workDir, 'archivist-bridge-out.json');
      const r = spawnSync(process.execPath, [
        bridge, '--prompt-file', promptFile, '--provider', t.provider, '--model', t.model,
        '--max-tokens', '8192', '--reasoning-effort', 'low', '--out', outFile
      ], { cwd: root, encoding: 'utf8', timeout: 180000, windowsHide: true });
      const rep = readJson(outFile, null);
      if (r.status === 0 && rep && rep.text) {
        const parsed = parseSynthesisResponse(rep.text);
        if (parsed) return { ok: true, model: t.label, articles: parsed.articles };
        reasons.push(t.label + ': non-JSON');
      } else {
        reasons.push(t.label + ': exit ' + r.status + ' ' + String(r.stderr || '').trim().slice(0, 80));
      }
    }
  }
  return { ok: false, model: targets.tier3 || null, err: 'all online models failed (' + reasons.join('; ') + ')' };
}

function normalizeMdSpacing(text) {
  let out = String(text || '')
    .replace(/^\s*#\s+[^\n>]+\s*(?=>)/, '')
    .replace(/([^\n])\s+(#{2,4}\s+)/g, '$1\n\n$2')
    .replace(/([^\n])\s+(\|[^\n]*\|)/g, '$1\n\n$2')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  out = out.replace(/^\s*#\s+[^\n]+\n+/, '');
  return out.trim();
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
  const rootToc = readJson(rootTocFile, { title: { en: 'Project documentation', ru: 'Documentation' }, items: [] });
  if (!Array.isArray(rootToc.items)) rootToc.items = [];
  rootToc.items = rootToc.items.map(entry => {
    if (!entry || typeof entry !== 'object') return entry;
    const refPage = entry.page || (Array.isArray(entry.items) && entry.items[0] && entry.items[0].page) || '';
    const secId = String(refPage).split('/')[0];
    if (!secId) return entry;
    const secToc = readJson(path.join(docsDir, secId, '_toc.json'), null);
    if (!secToc || !Array.isArray(secToc.items) || secToc.items.length === 0) return entry;
    const prefixed = prefixSectionTocPages(secToc.items, secId);
    const hasOverview = prefixed.some(x => x && x.page === secId + '/README.md');
    const items = hasOverview ? prefixed : [{ title: { en: 'Overview', ru: '\u041e\u0431\u0437\u043e\u0440' }, page: secId + '/README.md' }, ...prefixed];
    return { title: entry.title || secToc.title || secId, items };
  });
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

function runSyncWorkflow(root, opts) {
  const { doc, state } = scanQueue(root, opts);
  const mode = opts.consolidate || opts.event === 'close' ? 'consolidate'
    : (opts.draft || opts.event === 'accept' ? 'draft' : 'scan');

  if (mode === 'scan') {
    return { ok: true, mode, queue: doc, written: [], model: null };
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
        return { ok: true, mode, skipped: 'empty_queue', retiredDrafts, queue: after.doc, written: [], model: null };
      }
    }
    return { ok: true, mode, skipped: 'empty_queue', queue: doc, written: [], model: null };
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

  const allArticles = [];
  let usedModel = null;
  for (const secChunk of chunks) {
    const prompt = buildSynthesisPrompt(root, items, doc.sections, mode, secChunk);
    const res = invokeArchivistModel(root, prompt, targets, false);
    if (!res.ok) {
      return { ok: false, mode, err: res.err, model: res.model, queue: doc, written: [] };
    }
    usedModel = res.model;
    const allowed = secChunk ? new Set(secChunk) : null;
    for (const a of res.articles) {
      if (!allowed || allowed.has(a.section)) allArticles.push(a);
    }
  }
  const res = { ok: true, model: usedModel, articles: allArticles };

  let written = [];
  let retiredDrafts = [];
  if (mode === 'consolidate') {
    written = applyConsolidatedArticles(root, res.articles);
    const priv = runDocsPrivacyCheck(root);
    if (!priv.ok) {
      return { ok: false, mode, err: 'docs-privacy failed: ' + priv.out, model: res.model, queue: doc, written };
    }
    state.archived = state.archived || {};
    for (const it of items) state.archived[it.code] = it.hash;
    retiredDrafts = retirePromotedDrafts(root, doc, state, new Set(res.articles.map(a => a.section)));
    touchGraphs(root);
  } else {
    written = applyDraftArticles(root, res.articles);
    state.drafted = state.drafted || {};
    for (const it of items) state.drafted[it.code] = it.hash;
  }

  state.lastRunAt = new Date().toISOString();
  state.lastModel = res.model;
  state.lastMode = mode;
  writeJson(statePathFor(root), state);
  const after = scanQueue(root, {});
  return { ok: true, mode, model: res.model, written, retiredDrafts, queue: after.doc };
}

function handleBg(root, opts) {
  const qFile = queuePathFor(root);
  if (opts.event === 'idle' && isFresh(qFile, IDLE_TTL_HOURS) && !opts.force) {
    return { skipped: 'fresh_ttl' };
  }
  const lockFile = lockPathFor(root);
  if (fs.existsSync(lockFile)) {
    try {
      const age = Date.now() - fs.statSync(lockFile).mtimeMs;
      if (age < STALE_LOCK_MS) return { skipped: 'locked' };
    } catch {}
  }
  fs.mkdirSync(path.dirname(lockFile), { recursive: true });
  fs.writeFileSync(lockFile, String(process.pid), 'utf8');
  try {
    return runSyncWorkflow(root, opts);
  } finally {
    try { fs.unlinkSync(lockFile); } catch {}
  }
}

function runSelfTest() {
  const assert = require('assert');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'archivist-sync-test-'));
  try {
    fs.mkdirSync(path.join(tmp, '.devtool', 'features', 'done'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'project', 'docs', '03-protocol'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'project', 'docs', '07-channels'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'project', 'experience'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'project', 'config'), { recursive: true });
    fs.mkdirSync(path.join(tmp, '.forma', 'living'), { recursive: true });

    const fakeSecret = 'sk-or-v1-testsecret987654321xyzabc';
    fs.writeFileSync(path.join(tmp, '.env'), `OPENROUTER_API_KEY=${fakeSecret}\n`, 'utf8');
    fs.writeFileSync(path.join(tmp, 'project', 'docs', '_toc.json'), JSON.stringify({
      title: { en: 'Docs', ru: 'Docs' },
      items: [
        { title: { en: '3. Protocol', ru: '3. Protocol' }, page: '03-protocol/README.md' },
        { title: { en: '7. Channels', ru: '7. Channels' }, page: '07-channels/README.md' }
      ]
    }), 'utf8');
    fs.writeFileSync(path.join(tmp, 'project', 'docs', '03-protocol', 'README.md'), '# 03\n', 'utf8');
    fs.writeFileSync(path.join(tmp, 'project', 'docs', '07-channels', 'README.md'), '# 07\n', 'utf8');
    fs.writeFileSync(path.join(tmp, 'project', 'experience', 'deploy-notes.md'), '# Exp\n', 'utf8');

    fs.writeFileSync(path.join(tmp, '.devtool', 'features', 'card-10-site-deploy.md'), [
      '---',
      'id: "card-10-site-deploy"',
      'status: "review"',
      'assignee: "Intent"',
      'epic: "7. Channels"',
      'labels: ["goal-channels", "route-4"]',
      '---',
      '# card-10 · Site build and deploy pipeline',
      '',
      '## Task',
      '10 · work | Build Astro site and deploy via Coolify | check: ok | 2 | Intent',
      '',
      '## Kit',
      '- Files: `project/production/site/package.json`',
      '',
      '## Result',
      `Built pipeline cleanly, key=${fakeSecret}.`
    ].join('\n'), 'utf8');

    fs.writeFileSync(path.join(tmp, '.devtool', 'features', 'done', 'card-11-hooks.md'), [
      '---',
      'id: "card-11-hooks"',
      'status: "done"',
      'assignee: "Core"',
      'epic: "3. Protocol"',
      'labels: ["goal-protocol", "route-4"]',
      '---',
      '# card-11 · Hook runner automation',
      '',
      '## Task',
      '11 · tooling | Hook runner for card-move | check: ok | 2 | Core',
      '',
      '## Result',
      'Added hook in `.claude/hooks/intent-start.sh`.'
    ].join('\n'), 'utf8');

    const { doc } = scanQueue(tmp, {});
    assert.strictEqual(doc.sections.length, 10, '10 sections always listed');
    assert.strictEqual(doc.pendingAcceptCount, 2, '2 pending accept cards detected');
    assert.strictEqual(doc.pendingCloseCount, 1, '1 closed card needs consolidation');
    assert.strictEqual(doc.experienceCount, 1, 'experience file counted');
    const qRaw = fs.readFileSync(queuePathFor(tmp), 'utf8');
    assert(!qRaw.includes(fakeSecret), 'secret never leaked into archivist-queue.json');
    console.log('ok   model-free queue scans 10 sections and scrubs secrets');

    const c10 = doc.queue.find(q => q.code === 'card-10');
    assert(c10 && c10.sections.includes('07-channels'), 'card-10 mapped to 07-channels');
    const c11 = doc.queue.find(q => q.code === 'card-11');
    assert(c11 && c11.sections.includes('03-protocol'), 'card-11 mapped to 03-protocol');
    console.log('ok   deterministic section mapper routes cards accurately');

    const prompt = buildSynthesisPrompt(tmp, [c10], doc.sections, 'draft');
    assert(!/\bcard-10\b/i.test(prompt), 'internal card code stripped from docs synthesis prompt');
    console.log('ok   prompt strips internal card codes before model call');

    const draftFiles = applyDraftArticles(tmp, [{
      section: '07-channels',
      slug: 'site-deploy-pipeline',
      title_ru: 'Site Deploy Sequence',
      summary: 'Delivered build flow from card-10',
      markdown: '1. Build site.\n2. Deploy container (via route-4).'
    }]);
    assert.strictEqual(draftFiles.length, 1);
    const dText = fs.readFileSync(path.join(tmp, draftFiles[0]), 'utf8');
    assert(!/\bcard-10\b/i.test(dText) && !/\broute-4\b/i.test(dText), 'draft strips internal board words');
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
    applyDraftArticles(tmp, [{ section: '03-protocol', slug: 'hook-draft', title_ru: 'Hook Draft', markdown: 'Draft note.' }]);
    const st = { drafted: { 'card-10': c10.hash, 'card-11': c11.hash }, archived: { 'card-11': c11.hash } };
    const retired = retirePromotedDrafts(tmp, doc, st, new Set(['03-protocol', '07-channels']));
    assert.deepStrictEqual(retired, ['.forma/living/archivist-drafts/03-protocol.md'], 'consolidated section draft removed while unarchived draft stays');
    assert(fs.existsSync(path.join(draftsDirFor(tmp), '07-channels.md')), 'pending unarchived draft preserved');
    console.log('ok   consolidator updates project/docs/<sec>/_toc.json and retires promoted drafts');

    const t = resolveArchivistTargets(tmp);
    assert(t.tier1 === 'opencode/subq-savant-1.4-free', 'tier1 free target selected');
    assert(t.tier2.some(x => x.provider === 'openrouter'), 'tier2 openrouter fallback configured');
    console.log('ok   3-tier resolver prioritizes free tier1 then metered tier2');

    console.log('archivist-sync self-test: green');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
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
  scanQueue,
  mapCardToSections,
  resolveArchivistTargets,
  buildSynthesisPrompt,
  parseSynthesisResponse,
  applyDraftArticles,
  applyConsolidatedArticles,
  retirePromotedDrafts,
  runSyncWorkflow
};
