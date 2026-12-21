'use strict';

/**
 * The "Board", "Goals", "Skills" and "Law" tabs: whole cards (`board-card.cjs`), the links between them -
 * materials, mentions, ADRs, commits -, the goals' thresholds and end-images, the project's skills.
 */

const fs = require('fs');
const path = require('path');
const { execSync, execFileSync } = require('child_process');
const { readIfExists, projectFile } = require('../lib/fs.cjs');
const { boardDir } = require('../lib/card.cjs');
const i18n = require('../../i18n/index.cjs');
const engines = require('../lib/engines.cjs');
const { parseBoardCard } = require('./board-card.cjs');
const { buildLaw } = require('./law.cjs');

const NATIVE_BIN_NAME = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';
const CARD_REF_RE = /(?:card-(\d+)(?!\d)|[\u041a\u043a]\u0430\u0440\u0442\u043e\u0447\u043a\p{L}*\s+(\d+)(?!\d))/gu;

function findNativeBinary(projectRoot) {
  if (process.env.FORMA_DISABLE_NATIVE === '1' || !projectRoot) return null;
  const candidate = path.join(projectRoot, '.forma', 'bin', NATIVE_BIN_NAME);
  try {
    return fs.statSync(candidate).isFile() ? candidate : null;
  } catch {
    return null;
  }
}

/** Fast board summary via in-process forma-core.wasm (or legacy native binary) when available. */
function readFormaCoreStats(projectRoot) {
  try {
    let raw = null;
    const rtPath = path.resolve(__dirname, '..', '..', 'scripts', 'forma-core-runtime.cjs');
    const rt = fs.existsSync(rtPath) ? require(rtPath) : null;
    if (rt && rt.findCoreWasm(projectRoot)) {
      const r = rt.runFormaCore(projectRoot, ['board', '--root', projectRoot, '--json'], { cwd: projectRoot });
      if (r && !r.error && r.status === 0) raw = r.stdout;
    } else {
      const bin = findNativeBinary(projectRoot);
      if (!bin) return null;
      raw = execFileSync(bin, ['board', '--root', projectRoot, '--json'], {
        cwd: projectRoot,
        encoding: 'utf8',
        maxBuffer: 1 << 22,
        timeout: 5000,
        stdio: ['ignore', 'pipe', 'ignore'],
        windowsHide: true,
      });
    }
    if (!raw) return null;
    const j = JSON.parse(raw);
    if (!j || typeof j.cards !== 'number') return null;
    return {
      cards: j.cards,
      live: j.live,
      done: j.done,
      coreQueue: j.core_queue,
      findingsCount: Array.isArray(j.findings) ? j.findings.length : 0,
      elapsedMs: typeof j.elapsed_ms === 'number' ? j.elapsed_ms : null,
    };
  } catch {
    return null;
  }
}

/** Extract unique referenced card numbers from text in a single pass. */
function extractCardRefs(text) {
  const refs = new Set();
  if (!text) return refs;
  CARD_REF_RE.lastIndex = 0;
  let m;
  while ((m = CARD_REF_RE.exec(text)) !== null) {
    refs.add(m[1] || m[2]);
  }
  return refs;
}

/** The project's skills: name → description from the `SKILL.md` frontmatter. */
function readSkills(projectRoot) {
  const skills = {};
  const dir = engines.firstPath(projectRoot, 'skillsDir');
  if (!dir || !fs.existsSync(dir)) return skills;
  for (const d of fs.readdirSync(dir)) {
    const f = path.join(dir, d, 'SKILL.md');
    if (!fs.existsSync(f)) continue;
    const text = fs.readFileSync(f, 'utf8');
    skills[d] = ((text.match(/^description:\s*(.+)$/m) || [, ''])[1]).replace(/^["']|["']$/g, '');
  }
  return skills;
}

function readCards(dir, skillNames) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => /^card-\d+.*\.md$/.test(f))
    .map((f) => parseBoardCard(f, fs.readFileSync(path.join(dir, f), 'utf8'), skillNames));
}

/** Goals: code → title from `GOAL.md`. */
function readGoals(projectRoot) {
  const dir = path.join(projectRoot, 'project', 'goals');
  if (!fs.existsSync(dir)) return {};
  const out = {};
  for (const d of fs.readdirSync(dir)) {
    const f = path.join(dir, d, 'GOAL.md');
    if (!fs.existsSync(f)) continue;
    out[d] = (fs.readFileSync(f, 'utf8').match(/^# (.+)$/m) || [, d])[1];
  }
  return out;
}

/** The end-image, the draft and "who closes" of each goal. */
function readGoalInfo(projectRoot) {
  const dir = path.join(projectRoot, 'project', 'goals');
  const info = {};
  if (!fs.existsSync(dir)) return info;
  for (const d of fs.readdirSync(dir)) {
    const f = path.join(dir, d, 'GOAL.md');
    if (!fs.existsSync(f)) continue;
    const t = fs.readFileSync(f, 'utf8');
    const bold = (key) => new RegExp('\\*\\*(?:' + i18n.alt(key) + ')\\*\\*:\\s*(.+)');
  const img = (t.match(bold('project.image')) || t.match(bold('project.image_default')) || [, ''])[1];
    info[d] = {
      image: img.trim().slice(0, 600),
      draft: /^draft:\s*true/m.test(t),
      closer: ((t.match(bold('project.closer')) || [, ''])[1]).trim(),
    };
  }
  return info;
}

/** The "attempts per task" and "cycle volume" thresholds from `PROJECT.md`; no number - `null`. */
function readThresholds(projectRoot) {
  const table = i18n.reader(readIfExists(projectFile(projectRoot, 'PROJECT.md'))).table('thresholds');
  const number = (key) => +((String(i18n.rowValue(table, key) || '').match(/^\d+/) || [])[0]) || null;
  return { attempts: number('attempts'), volume: number('volume') };
}

function readAdrs(projectRoot) {
  const dir = path.join(projectRoot, 'project', 'adr');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => /^\d{4}-.*\.md$/.test(f)).map((f) => ({ f, t: fs.readFileSync(path.join(dir, f), 'utf8') }));
}

/** Git history: `[hash, date, subject]`; no git or history - empty, the cards stay without commit dates. */
function readCommits(projectRoot) {
  if (!fs.existsSync(path.join(projectRoot, '.git'))) return [];
  try {
    // stderr is suppressed: in a repository with no commits git writes a fatal
    // to the parent's stderr on every call, while the documented result here is
    // "empty" - the noise must not reach the console of card-move.
    return execSync('git log --pretty=format:%h%x09%ad%x09%s --date=short', { cwd: projectRoot, encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true })
      .split('\n').map((l) => l.split('\t'));
  } catch {
    return [];
  }
}

/** After-dependencies: `after-card-NNN` stays open until that card is in `done`. */
function markOpenDeps(cards) {
  const doneCodes = new Set(cards.filter((c) => c.status === 'done').map((c) => c.code));
  cards.forEach((c) => { c.ready.depsOpen = c.ready.deps.filter((d) => !doneCodes.has(d)); });
}

/** A card's links: materials, mentions in other cards, ADRs, commits, the "awaits a human decision" flag. */
function linkCards(cards, { projectRoot, adrs, commits }) {
  const cardsDir = path.join(projectRoot, 'project', 'cards');
  let materialDirs = null;
  try {
    materialDirs = new Set(fs.readdirSync(cardsDir));
  } catch {
    materialDirs = new Set();
  }

  // Build inverted indices in a single O(N) pass instead of O(N^2) regex scans.
  const mentionsByNum = new Map();
  for (const o of cards) {
    const refs = extractCardRefs(o.text);
    for (const ref of refs) {
      let list = mentionsByNum.get(ref);
      if (!list) { list = []; mentionsByNum.set(ref, list); }
      list.push(o.code);
    }
  }

  const adrsByNum = new Map();
  for (const a of adrs) {
    const refs = extractCardRefs(a.t);
    for (const ref of refs) {
      let list = adrsByNum.get(ref);
      if (!list) { list = []; adrsByNum.set(ref, list); }
      list.push(a.f);
    }
  }

  const commitsByNum = new Map();
  for (const row of commits) {
    const s = row[2] || '';
    if (!s) continue;
    const refs = extractCardRefs(s);
    for (const ref of refs) {
      let list = commitsByNum.get(ref);
      if (!list) { list = []; commitsByNum.set(ref, list); }
      if (list.length < 15) list.push(row);
    }
  }

  for (const c of cards) {
    const n = c.code.replace('card-', '');
    if (materialDirs.has(c.code)) {
      const md = path.join(cardsDir, c.code);
      try {
        c.materials = fs.readdirSync(md, { recursive: true }).map(String).filter((f) => {
          try { return fs.statSync(path.join(md, f)).isFile(); } catch { return false; }
        });
      } catch {
        c.materials = [];
      }
    } else {
      c.materials = [];
    }
    const mList = mentionsByNum.get(n);
    c.mentions = mList ? mList.filter((code) => code !== c.code) : [];
    c.adrs = adrsByNum.get(n) || [];
    c.commits = commitsByNum.get(n) || [];
    c.humanFlag = i18n.hasPhrase(c.text, 'awaiting_decision') && c.status !== 'done';
  }
}

function buildBoard(projectRoot) {
  const skills = readSkills(projectRoot);
  const names = Object.keys(skills);
  const dir = boardDir(projectRoot);
  const cards = [...readCards(dir, names), ...readCards(path.join(dir, 'done'), names)]
    .sort((a, b) => String(b.modified).localeCompare(String(a.modified)));
  markOpenDeps(cards);
  linkCards(cards, { projectRoot, adrs: readAdrs(projectRoot), commits: readCommits(projectRoot) });
  cards.forEach((c) => { delete c.text; }); // text is needed only for link search
  const formaCore = readFormaCoreStats(projectRoot);
  return {
    law: buildLaw(projectRoot),
    thresholds: readThresholds(projectRoot),
    goalInfo: readGoalInfo(projectRoot),
    project: path.basename(projectRoot),
    skills,
    generated: new Date().toISOString(),
    goals: readGoals(projectRoot),
    cards,
    ...(formaCore ? { formaCore } : {}),
  };
}

module.exports = { buildBoard };
