#!/usr/bin/env node
'use strict';

// Deterministic zero-token generator and gate for the 10-epic tables from boards.json v2.0.
// Modes:
//   --apply [--root <dir>] [--boards <path>] [--project <path>]  sync NAMES.md (en/ru) and scaffold PROJECT.md tables
//   --check [--root <dir>] [--boards <path>] [--project <path>]  verify NAMES.md and PROJECT.md tables (exit 1 on drift)
//   --format docs-ru|docs-en|project-ru|project-en|json [--boards <p>]  print table or JSON from boards.json

const fs = require('node:fs');
const path = require('node:path');

const START_MARKER = '<!-- gen:epics-table:start -->';
const END_MARKER = '<!-- gen:epics-table:end -->';
const PROJECT_EPICS_ANCHOR = '<!-- k:epics -->';

const HEADERS = {
  en: {
    compact: '| \u2116 | Code | Owner | Class | Lane class | Approval mode | Mono-function |',
    compactSep: '|---|---|---|---|---|---|---|',
    extended: '| \u2116 | Code | Owner | Class | Lane class | Stage chain | Approval mode | Exit gate | Mono-function |',
    extendedSep: '|---|---|---|---|---|---|---|---|---|',
  },
  ru: {
    compact: '| \u2116 | \u041a\u043e\u0434 | \u0425\u043e\u0437\u044f\u0438\u043d | \u041a\u043b\u0430\u0441\u0441 | \u0422\u0438\u043f \u043a\u043e\u043d\u0442\u0443\u0440\u0430 | \u0420\u0435\u0436\u0438\u043c \u0443\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043d\u0438\u044f | \u041c\u043e\u043d\u043e-\u0444\u0443\u043d\u043a\u0446\u0438\u044f |',
    compactSep: '|---|---|---|---|---|---|---|',
    extended: '| \u2116 | \u041a\u043e\u0434 | \u0425\u043e\u0437\u044f\u0438\u043d | \u041a\u043b\u0430\u0441\u0441 | \u0422\u0438\u043f \u043a\u043e\u043d\u0442\u0443\u0440\u0430 | \u0426\u0435\u043f\u043e\u0447\u043a\u0430 \u0441\u0442\u0430\u0434\u0438\u0439 | \u0420\u0435\u0436\u0438\u043c \u0443\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043d\u0438\u044f | \u0413\u0435\u0439\u0442 \u0432\u044b\u0445\u043e\u0434\u0430 | \u041c\u043e\u043d\u043e-\u0444\u0443\u043d\u043a\u0446\u0438\u044f |',
    extendedSep: '|---|---|---|---|---|---|---|---|---|',
  },
};

const PROJECT_HEADERS = {
  en: {
    header: '| Code | Epic in this project | Function | Curator |',
    sep: '|---|---|---|---|',
  },
  ru: {
    header: '| \u041a\u043e\u0434 | \u042d\u043f\u0438\u043a \u0432 \u044d\u0442\u043e\u043c \u043f\u0440\u043e\u0435\u043a\u0442\u0435 | \u041d\u0430\u0437\u043d\u0430\u0447\u0435\u043d\u0438\u0435 | \u041a\u0443\u0440\u0430\u0442\u043e\u0440 |',
    sep: '|---|---|---|---|',
  },
};

const RU_CLASS = {
  node: '\u0443\u0437\u0435\u043b',
  helper: '\u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a',
};

const RU_LANE = {
  production: '\u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u043e',
  gateway: '\u0448\u043b\u044e\u0437',
  workshop: '\u0446\u0435\u0445',
};

const EN_LANE_CAP = {
  production: 'Production',
  gateway: 'Gateway',
  workshop: 'Workshop',
};

const RU_LANE_CAP = {
  production: '\u041f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u043e',
  gateway: '\u0428\u043b\u044e\u0437',
  workshop: '\u0426\u0435\u0445',
};

const FALLBACK_PROJECT_EPIC_NAMES = {
  en: {
    analytics: '1. Project analytics',
    structure: '2. Project structure',
    protocol: '3. Project protocol',
    resources: '4. Project resources',
    balance: '5. Form balance',
    discussion: '6. Discussion of affairs',
    channels: '7. Production channels',
    competencies: '8. Competence segments',
    results: '9. Goal achievement',
    template: '10. Project template',
  },
  ru: {
    analytics: '1. \u0410\u043d\u0430\u043b\u0438\u0442\u0438\u043a\u0430 \u043f\u0440\u043e\u0435\u043a\u0442\u0430',
    structure: '2. \u0421\u0442\u0440\u0443\u043a\u0442\u0443\u0440\u0430 \u043f\u0440\u043e\u0435\u043a\u0442\u0430',
    protocol: '3. \u041f\u0440\u043e\u0442\u043e\u043a\u043e\u043b \u043f\u0440\u043e\u0435\u043a\u0442\u0430',
    resources: '4. \u0420\u0435\u0441\u0443\u0440\u0441\u044b \u043f\u0440\u043e\u0435\u043a\u0442\u0430',
    balance: '5. \u0411\u0430\u043b\u0430\u043d\u0441 \u0444\u043e\u0440\u043c\u044b',
    discussion: '6. \u0420\u0430\u0437\u0431\u043e\u0440 \u0434\u0435\u043b',
    channels: '7. \u041a\u0430\u043d\u0430\u043b\u044b \u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u0430',
    competencies: '8. \u0421\u0435\u0433\u043c\u0435\u043d\u0442\u044b \u043a\u043e\u043c\u043f\u0435\u0442\u0435\u043d\u0446\u0438\u0439',
    results: '9. \u0414\u043e\u0441\u0442\u0438\u0436\u0435\u043d\u0438\u0435 \u0446\u0435\u043b\u0435\u0439',
    template: '10. \u0428\u0430\u0431\u043b\u043e\u043d \u043f\u0440\u043e\u0435\u043a\u0442\u0430',
  },
};

function loadEpicNamesFromKeys() {
  const out = { en: { ...FALLBACK_PROJECT_EPIC_NAMES.en }, ru: { ...FALLBACK_PROJECT_EPIC_NAMES.ru } };
  const candidates = [
    path.resolve(__dirname, '..', 'i18n', 'keys.json'),
    path.resolve(__dirname, '..', '..', '.forma', 'i18n', 'keys.json'),
  ];
  for (const p of candidates) {
    if (!fs.existsSync(p)) continue;
    try {
      const keys = JSON.parse(fs.readFileSync(p, 'utf8'));
      const epicNames = keys && keys.epicNames;
      if (epicNames && typeof epicNames === 'object') {
        for (const entry of Object.values(epicNames)) {
          if (!entry || !entry.code) continue;
          if (entry.label_en) out.en[entry.code] = entry.label_en;
          if (entry.label_ru) out.ru[entry.code] = entry.label_ru;
        }
        return out;
      }
    } catch {}
  }
  return out;
}

const DEFAULT_PROJECT_EPIC_NAMES = loadEpicNamesFromKeys();

const RU_MONO = {
  analytics: '\u0442\u043e\u043b\u044c\u043a\u043e \u043d\u0430\u0441\u0442\u0440\u0430\u0438\u0432\u0430\u0435\u0442 \u043c\u043e\u0434\u0435\u043b\u0438, \u043f\u0440\u0435\u0441\u0435\u0442\u044b \u0438 \u044d\u043a\u043e\u043d\u043e\u043c\u0438\u043a\u0443 \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u0438\u0437\u0430\u0446\u0438\u0438',
  structure: '\u0442\u043e\u043b\u044c\u043a\u043e \u0441\u043e\u0431\u0438\u0440\u0430\u0435\u0442 \u0438 \u043f\u043e\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u0442 \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044e \u043f\u0440\u043e\u0435\u043a\u0442\u0430',
  protocol: '\u0442\u043e\u043b\u044c\u043a\u043e \u0441\u043e\u0437\u0434\u0430\u0451\u0442 \u0438 \u0440\u0430\u0441\u0448\u0438\u0440\u044f\u0435\u0442 \u0440\u043e\u043b\u0438 Run',
  resources: '\u0442\u043e\u043b\u044c\u043a\u043e \u043e\u043f\u0438\u0441\u044b\u0432\u0430\u0435\u0442 \u0438 \u0438\u043d\u0434\u0435\u043a\u0441\u0438\u0440\u0443\u0435\u0442 \u0440\u0435\u0441\u0443\u0440\u0441\u044b \u0438 \u0430\u043a\u0442\u0438\u0432\u044b \u043f\u0440\u043e\u0435\u043a\u0442\u0430',
  balance: '\u0442\u043e\u043b\u044c\u043a\u043e \u043f\u0440\u043e\u0432\u0435\u0440\u044f\u0435\u0442 \u0431\u0430\u043b\u0430\u043d\u0441 \u043a\u0440\u0443\u0433\u0430 \u0438 \u0441\u0438\u0441\u0442\u0435\u043c\u043d\u044b\u0439 \u043f\u043e\u0440\u044f\u0434\u043e\u043a',
  discussion: '\u0442\u043e\u043b\u044c\u043a\u043e \u043d\u0430\u0440\u0435\u0437\u0430\u0435\u0442 \u0446\u0435\u043b\u0438 \u043d\u0430 \u0438\u0441\u043f\u043e\u043b\u043d\u0438\u043c\u044b\u0435 \u0437\u0430\u0434\u0430\u0447\u0438 \u0438 \u0432\u043e\u043b\u043d\u044b',
  channels: '\u0442\u043e\u043b\u044c\u043a\u043e \u0438\u0441\u043f\u043e\u043b\u043d\u044f\u0435\u0442 \u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u0435\u043d\u043d\u0443\u044e \u0440\u0430\u0431\u043e\u0442\u0443 \u043f\u043e \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0435 \u0438 \u043a\u043e\u043c\u043f\u043b\u0435\u043a\u0442\u0443',
  competencies: '\u0442\u043e\u043b\u044c\u043a\u043e \u0441\u043e\u0433\u043b\u0430\u0441\u0443\u0435\u0442 \u0437\u0430\u0434\u0430\u0447\u0438 \u0441 \u0440\u043e\u043b\u044f\u043c\u0438 \u043a\u0430\u0442\u0430\u043b\u043e\u0433\u0430 \u0438 \u0432\u044b\u043f\u043e\u043b\u043d\u044f\u0435\u0442 \u0441\u0435\u0440\u0438\u0439\u043d\u044b\u0435 \u043e\u0446\u0435\u043d\u043a\u0438 \u0440\u043e\u043b\u0435\u0439 (\u043f\u0430\u043a\u0435\u0442\u043d\u044b\u0435 \u0437\u0430\u0434\u0430\u0447\u0438 \u0432\u0435\u0434\u0451\u0442 Kit)',
  results: '\u0442\u043e\u043b\u044c\u043a\u043e \u0432\u0435\u0434\u0451\u0442 \u0441\u043e\u043b\u044c\u043d\u043e\u0435 \u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u043e, \u0437\u043e\u043d\u0442\u0438\u0447\u043d\u044b\u0435 \u0447\u0435\u043a-\u043b\u0438\u0441\u0442\u044b \u0438 \u0440\u0435\u0448\u0435\u043d\u0438\u044f \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u0430',
  template: '\u0442\u043e\u043b\u044c\u043a\u043e \u043f\u043e\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u0442 \u0433\u0438\u0433\u0438\u0435\u043d\u0443 \u043f\u0440\u043e\u0435\u043a\u0442\u0430, \u043f\u043e\u0440\u044f\u0434\u043e\u043a \u043a\u043e\u043d\u0444\u0438\u0433\u0443\u0440\u0430\u0446\u0438\u0438 \u0438 \u044d\u043a\u0441\u043f\u043e\u0440\u0442 \u0448\u0430\u0431\u043b\u043e\u043d\u0430',
};

function defaultRoot() {
  if (path.basename(__dirname) === 'scripts' && path.basename(path.dirname(__dirname)) === '.forma') {
    return path.resolve(__dirname, '..', '..');
  }
  return path.resolve(__dirname, '..', '..', '..', '..');
}

function resolveBoardsPath(root, explicitPath) {
  if (explicitPath) return path.resolve(explicitPath);
  const base = root ? path.resolve(root) : defaultRoot();
  const candidates = [
    path.join(base, '.forma', 'board', 'boards.json'),
    path.join(base, 'skills', 'forma', 'core', 'board', 'boards.json'),
    path.resolve(__dirname, '..', 'board', 'boards.json'),
  ];
  for (const cand of candidates) {
    if (fs.existsSync(cand)) return cand;
  }
  return candidates[0];
}

function resolveNamesFiles(root) {
  const base = root ? path.resolve(root) : defaultRoot();
  const bases = [
    path.join(base, 'skills', 'forma', 'core', 'manual'),
    path.join(base, '.forma', 'manual'),
    path.join(base, 'manual'),
  ];
  for (const dir of bases) {
    const en = path.join(dir, 'en', '03-protocol', 'NAMES.md');
    const ru = path.join(dir, 'ru', '03-protocol', 'NAMES.md');
    if (fs.existsSync(en) || fs.existsSync(ru)) return { en, ru };
  }
  return {
    en: path.join(bases[0], 'en', '03-protocol', 'NAMES.md'),
    ru: path.join(bases[0], 'ru', '03-protocol', 'NAMES.md'),
  };
}

function detectProjectLang(filePath, content) {
  const norm = String(filePath || '').replace(/\\/g, '/').toLowerCase();
  if (norm.includes('/_scaffold/ru/') || norm.includes('/ru/config/')) return 'ru';
  if (norm.includes('/_scaffold/en/') || norm.includes('/en/config/') || norm.includes('/core/project/config/')) return 'en';
  const text = content || (filePath && fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '');
  if (text.includes('\u042d\u043f\u0438\u043a\u0438 \u043f\u0440\u043e\u0435\u043a\u0442\u0430') || text.includes('\u0420\u0443\u0441\u0441\u043a\u0438\u0439')) {
    return 'ru';
  }
  return 'en';
}

function resolveProjectTargets(root, opts = {}) {
  if (opts.projectPath) {
    const resolved = path.resolve(opts.projectPath);
    return [{
      path: resolved,
      lang: opts.lang || detectProjectLang(resolved),
      strict: Boolean(opts.strict),
      kind: opts.strict ? 'scaffold' : 'project',
    }];
  }
  const base = root ? path.resolve(root) : defaultRoot();
  const candidates = [
    { path: path.join(base, 'skills', 'forma', 'core', 'project', 'config', 'PROJECT.md'), lang: 'en', strict: true, kind: 'scaffold' },
    { path: path.join(base, 'templates', '_scaffold', 'en', 'config', 'PROJECT.md'), lang: 'en', strict: true, kind: 'scaffold' },
    { path: path.join(base, 'templates', '_scaffold', 'ru', 'config', 'PROJECT.md'), lang: 'ru', strict: true, kind: 'scaffold' },
    { path: path.join(base, '.forma', 'protocol', 'skills', 'forma', 'core', 'project', 'config', 'PROJECT.md'), lang: 'en', strict: true, kind: 'scaffold' },
    { path: path.join(base, '.forma', 'protocol', 'templates', '_scaffold', 'en', 'config', 'PROJECT.md'), lang: 'en', strict: true, kind: 'scaffold' },
    { path: path.join(base, '.forma', 'protocol', 'templates', '_scaffold', 'ru', 'config', 'PROJECT.md'), lang: 'ru', strict: true, kind: 'scaffold' },
    { path: path.join(base, 'project', 'config', 'PROJECT.md'), lang: null, strict: false, kind: 'project' },
  ];
  if (!opts.explicitRoot && path.basename(base) === 'protocol' && path.basename(path.dirname(base)) === '.forma') {
    candidates.push({
      path: path.resolve(base, '..', '..', 'project', 'config', 'PROJECT.md'),
      lang: null,
      strict: false,
      kind: 'project',
    });
  }
  const seen = new Set();
  const targets = [];
  for (const cand of candidates) {
    const resolved = path.resolve(cand.path);
    const key = process.platform === 'win32' ? resolved.toLowerCase() : resolved;
    if (seen.has(key)) continue;
    if (!fs.existsSync(resolved)) continue;
    seen.add(key);
    targets.push({
      path: resolved,
      lang: cand.lang || detectProjectLang(resolved),
      strict: cand.strict,
      kind: cand.kind,
    });
  }
  return targets;
}

function loadBoards(boardsPath) {
  const raw = fs.readFileSync(boardsPath, 'utf8');
  const data = JSON.parse(raw);
  if (!data || !Array.isArray(data.boards)) {
    throw new Error(`Invalid boards.json (missing boards array): ${boardsPath}`);
  }
  return data;
}

function sortedBoards(boardsData) {
  return [...boardsData.boards].sort((a, b) => Number(a.number) - Number(b.number));
}

function escapeCell(value) {
  return String(value == null ? '' : value).replace(/\|/g, '\\|');
}

function formatRow(board, lang, extended) {
  const isRu = lang === 'ru';
  const cls = isRu ? (RU_CLASS[board.class] || board.class) : board.class;
  const lane = isRu ? (RU_LANE[board.lane_class] || board.lane_class) : board.lane_class;
  const mono = isRu ? (RU_MONO[board.code] || board.mono_function) : board.mono_function;
  const base = [
    String(board.number),
    `\`${board.code}\``,
    `\`${board.owner}\``,
    escapeCell(cls),
    escapeCell(lane),
  ];
  if (extended) {
    const chain = Array.isArray(board.stage_chain) ? board.stage_chain.join(' -> ') : '';
    base.push(`\`${chain}\``);
    base.push(`\`${board.approval_mode}\``);
    base.push(`\`${board.exit_gate || ''}\``);
  } else {
    base.push(`\`${board.approval_mode}\``);
  }
  base.push(escapeCell(mono));
  return `| ${base.join(' | ')} |`;
}

function renderEpicsTable(boardsData, lang, opts = {}) {
  const targetLang = lang === 'ru' ? 'ru' : 'en';
  const extended = Boolean(opts.extended);
  const hdr = HEADERS[targetLang];
  const lines = [
    extended ? hdr.extended : hdr.compact,
    extended ? hdr.extendedSep : hdr.compactSep,
  ];
  for (const board of sortedBoards(boardsData)) {
    lines.push(formatRow(board, targetLang, extended));
  }
  return lines.join('\n');
}

function formatProjectEpicFunctionPrefix(board, lang) {
  const isRu = lang === 'ru';
  const lane = isRu
    ? (RU_LANE_CAP[board.lane_class] || board.lane_class)
    : (EN_LANE_CAP[board.lane_class] || board.lane_class);
  const chain = Array.isArray(board.stage_chain) ? board.stage_chain.join(' -> ') : '';
  const mono = isRu ? (RU_MONO[board.code] || board.mono_function) : board.mono_function;
  return `**${escapeCell(lane)}** (\`${board.approval_mode}\`, \`${chain}\`): *${escapeCell(mono)}*`;
}

function renderProjectEpicsTable(boardsData, lang, existingNames = {}) {
  const targetLang = lang === 'ru' ? 'ru' : 'en';
  const hdr = PROJECT_HEADERS[targetLang];
  const defaults = DEFAULT_PROJECT_EPIC_NAMES[targetLang];
  const lines = [hdr.header, hdr.sep];
  for (const board of sortedBoards(boardsData)) {
    const epicName = existingNames[board.code] || defaults[board.code] || `${board.number}. ${board.code}`;
    const fn = formatProjectEpicFunctionPrefix(board, targetLang);
    lines.push(`| \`${board.code}\` | ${escapeCell(epicName)} | ${fn} | \`${board.owner}\` |`);
  }
  return lines.join('\n');
}

function extractProjectEpicsTable(content, filePath) {
  const eol = content.includes('\r\n') ? '\r\n' : '\n';
  const lines = content.split(/\r?\n/);
  const anchorIdx = lines.findIndex((l) => l.includes(PROJECT_EPICS_ANCHOR));
  if (anchorIdx === -1) {
    throw new Error(`Missing ${PROJECT_EPICS_ANCHOR} anchor in ${filePath}`);
  }
  let tableStart = -1;
  for (let i = anchorIdx + 1; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('|')) {
      tableStart = i;
      break;
    }
    break;
  }
  if (tableStart === -1) {
    throw new Error(`Missing markdown table after ${PROJECT_EPICS_ANCHOR} in ${filePath}`);
  }
  let tableEnd = tableStart;
  while (tableEnd < lines.length && lines[tableEnd].trim().startsWith('|')) {
    tableEnd += 1;
  }
  return {
    eol,
    lines,
    tableStart,
    tableEnd,
    tableLines: lines.slice(tableStart, tableEnd),
  };
}

function parseProjectEpicNames(tableLines) {
  const names = {};
  for (const line of tableLines.slice(2)) {
    const m = line.match(/^\|\s*`([a-z][a-z0-9-]*)`\s*\|\s*([^|]+)\|/i);
    if (m) names[m[1].trim().toLowerCase()] = m[2].trim();
  }
  return names;
}

function replaceProjectEpicsTable(content, tableText, filePath) {
  const extracted = extractProjectEpicsTable(content, filePath);
  const replacementLines = tableText.split(/\r?\n/);
  const nextLines = [
    ...extracted.lines.slice(0, extracted.tableStart),
    ...replacementLines,
    ...extracted.lines.slice(extracted.tableEnd),
  ];
  return nextLines.join(extracted.eol);
}

function splitMarkdownRow(line) {
  const trimmed = line.trim();
  if (!trimmed.startsWith('|') || !trimmed.endsWith('|')) return null;
  const inner = trimmed.slice(1, -1);
  const cells = [];
  let cur = '';
  for (let i = 0; i < inner.length; i += 1) {
    if (inner[i] === '\\' && inner[i + 1] === '|') {
      cur += '\\|';
      i += 1;
      continue;
    }
    if (inner[i] === '|') {
      cells.push(cur.trim());
      cur = '';
      continue;
    }
    cur += inner[i];
  }
  cells.push(cur.trim());
  return cells;
}

function normalizeArrows(str) {
  return String(str || '').replace(/\s*\u2192\s*/g, ' -> ');
}

function checkProjectEpicsFile(filePath, boardsData, opts = {}) {
  if (!fs.existsSync(filePath)) {
    return { path: filePath, lang: opts.lang || 'en', kind: opts.kind || 'project', ok: false, reason: 'missing' };
  }
  const content = fs.readFileSync(filePath, 'utf8');
  const lang = opts.lang || detectProjectLang(filePath, content);
  let extracted;
  try {
    extracted = extractProjectEpicsTable(content, filePath);
  } catch (err) {
    return { path: filePath, lang, kind: opts.kind || 'project', ok: false, reason: err.message };
  }
  const expectedBoards = sortedBoards(boardsData);
  if (opts.strict) {
    const expectedTable = renderProjectEpicsTable(boardsData, lang, {});
    const actualTable = extracted.tableLines.join('\n');
    const ok = actualTable === expectedTable;
    return {
      path: filePath,
      lang,
      kind: opts.kind || 'scaffold',
      ok,
      reason: ok ? null : 'project-epics-drift',
    };
  }
  if (extracted.tableLines.length < 3) {
    return { path: filePath, lang, kind: opts.kind || 'project', ok: false, reason: 'empty epics table' };
  }
  const dataRows = extracted.tableLines.slice(2);
  if (dataRows.length !== expectedBoards.length) {
    return {
      path: filePath,
      lang,
      kind: opts.kind || 'project',
      ok: false,
      reason: `expected ${expectedBoards.length} epic rows, got ${dataRows.length}`,
    };
  }
  for (let i = 0; i < expectedBoards.length; i += 1) {
    const board = expectedBoards[i];
    const cells = splitMarkdownRow(dataRows[i]);
    if (!cells || cells.length !== 4) {
      return {
        path: filePath,
        lang,
        kind: opts.kind || 'project',
        ok: false,
        reason: `row ${i + 1} (${board.code}): expected 4 columns`,
      };
    }
    const expectedCode = `\`${board.code}\``;
    if (cells[0] !== expectedCode) {
      return {
        path: filePath,
        lang,
        kind: opts.kind || 'project',
        ok: false,
        reason: `row ${i + 1}: expected code ${expectedCode}, got ${cells[0]}`,
      };
    }
    if (!cells[1]) {
      return {
        path: filePath,
        lang,
        kind: opts.kind || 'project',
        ok: false,
        reason: `row ${i + 1} (${board.code}): empty epic name`,
      };
    }
    const expectedOwner = `\`${board.owner}\``;
    if (cells[3] !== expectedOwner) {
      return {
        path: filePath,
        lang,
        kind: opts.kind || 'project',
        ok: false,
        reason: `row ${i + 1} (${board.code}): expected curator ${expectedOwner}, got ${cells[3]}`,
      };
    }
    const expectedPrefix = formatProjectEpicFunctionPrefix(board, lang);
    const actualFn = normalizeArrows(cells[2]);
    if (!actualFn.startsWith(expectedPrefix)) {
      return {
        path: filePath,
        lang,
        kind: opts.kind || 'project',
        ok: false,
        reason: `row ${i + 1} (${board.code}): function prefix drift (expected "${expectedPrefix}")`,
      };
    }
  }
  return { path: filePath, lang, kind: opts.kind || 'project', ok: true, reason: null };
}

function syncProjectEpicsFiles(root, opts = {}) {
  const boardsPath = resolveBoardsPath(root, opts.boardsPath);
  const boardsData = loadBoards(boardsPath);
  const targets = resolveProjectTargets(root, opts);
  const results = [];
  let anyChanged = false;
  for (const target of targets) {
    if (!target.strict && !opts.projectPath) continue;
    const current = fs.readFileSync(target.path, 'utf8');
    const extracted = extractProjectEpicsTable(current, target.path);
    const existingNames = target.strict ? {} : parseProjectEpicNames(extracted.tableLines);
    const table = renderProjectEpicsTable(boardsData, target.lang, existingNames);
    const next = replaceProjectEpicsTable(current, table, target.path);
    const changed = next !== current;
    if (changed && opts.apply !== false) {
      fs.writeFileSync(target.path, next, 'utf8');
    }
    if (changed) anyChanged = true;
    results.push({ lang: target.lang, path: target.path, kind: target.kind, changed });
  }
  return { ok: true, boardsPath, changed: anyChanged, files: results };
}

function checkProjectEpicsFiles(root, opts = {}) {
  const boardsPath = resolveBoardsPath(root, opts.boardsPath);
  const boardsData = loadBoards(boardsPath);
  const targets = resolveProjectTargets(root, opts);
  const drifted = [];
  const files = [];
  for (const target of targets) {
    const res = checkProjectEpicsFile(target.path, boardsData, target);
    if (!res.ok) drifted.push(target.path);
    files.push(res);
  }
  return { ok: drifted.length === 0, boardsPath, drifted, files };
}

function replaceMarkedBlock(content, tableText, filePath) {
  const startIdx = content.indexOf(START_MARKER);
  const endIdx = content.indexOf(END_MARKER);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    throw new Error(`Missing or malformed markers (${START_MARKER} ... ${END_MARKER}) in ${filePath}`);
  }
  const eol = content.includes('\r\n') ? '\r\n' : '\n';
  const normalized = tableText.replace(/\r?\n/g, eol);
  const before = content.slice(0, startIdx + START_MARKER.length);
  const after = content.slice(endIdx);
  return `${before}${eol}${normalized}${eol}${after}`;
}

function syncNamesFiles(root, opts = {}) {
  const boardsPath = resolveBoardsPath(root, opts.boardsPath);
  const boardsData = loadBoards(boardsPath);
  const filesMap = resolveNamesFiles(root);
  const results = [];
  let anyChanged = false;
  for (const lang of ['en', 'ru']) {
    const filePath = filesMap[lang];
    const current = fs.readFileSync(filePath, 'utf8');
    const table = renderEpicsTable(boardsData, lang, { extended: false });
    const next = replaceMarkedBlock(current, table, filePath);
    const changed = next !== current;
    if (changed && opts.apply !== false) {
      fs.writeFileSync(filePath, next, 'utf8');
    }
    if (changed) anyChanged = true;
    results.push({ lang, path: filePath, changed });
  }
  return { ok: true, boardsPath, changed: anyChanged, files: results };
}

function checkNamesFiles(root, opts = {}) {
  const boardsPath = resolveBoardsPath(root, opts.boardsPath);
  const boardsData = loadBoards(boardsPath);
  const filesMap = resolveNamesFiles(root);
  const drifted = [];
  const files = [];
  for (const lang of ['en', 'ru']) {
    const filePath = filesMap[lang];
    if (!fs.existsSync(filePath)) {
      drifted.push(filePath);
      files.push({ lang, path: filePath, ok: false, reason: 'missing' });
      continue;
    }
    const current = fs.readFileSync(filePath, 'utf8');
    const table = renderEpicsTable(boardsData, lang, { extended: false });
    try {
      const expected = replaceMarkedBlock(current, table, filePath);
      const ok = current === expected;
      if (!ok) drifted.push(filePath);
      files.push({ lang, path: filePath, ok, reason: ok ? null : 'drift' });
    } catch (err) {
      drifted.push(filePath);
      files.push({ lang, path: filePath, ok: false, reason: err.message });
    }
  }
  return { ok: drifted.length === 0, boardsPath, drifted, files };
}

function buildJsonExport(boardsData) {
  const epics = sortedBoards(boardsData).map((b) => ({
    number: b.number,
    code: b.code,
    owner: b.owner,
    class: b.class,
    lane_class: b.lane_class,
    approval_mode: b.approval_mode,
    exit_gate: b.exit_gate || null,
    stage_chain: Array.isArray(b.stage_chain) ? b.stage_chain : [],
    return_target: b.return_target === undefined ? null : b.return_target,
    mono_function: b.mono_function,
    mono_function_ru: RU_MONO[b.code] || b.mono_function,
  }));
  return {
    version: boardsData.version,
    contract_version: boardsData.contract_version,
    stage_model: boardsData.stage_model,
    card_stays_in_epic: Boolean(boardsData.card_stays_in_epic),
    universal_stages: Array.isArray(boardsData.universal_stages) ? boardsData.universal_stages : [],
    epics,
  };
}

function renderDocsExport(boardsData, format) {
  if (format === 'docs-en') return renderEpicsTable(boardsData, 'en', { extended: true });
  if (format === 'docs-ru') return renderEpicsTable(boardsData, 'ru', { extended: true });
  if (format === 'project-en') return renderProjectEpicsTable(boardsData, 'en', {});
  if (format === 'project-ru') return renderProjectEpicsTable(boardsData, 'ru', {});
  if (format === 'json') return JSON.stringify(buildJsonExport(boardsData), null, 2);
  throw new Error(`Unsupported format "${format}". Expected: docs-ru | docs-en | project-ru | project-en | json`);
}

function parseArgs(argv) {
  const out = { mode: null, format: null, root: null, boardsPath: null, projectPath: null, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') { out.help = true; continue; }
    if (arg === '--apply') { out.mode = 'apply'; continue; }
    if (arg === '--check') { out.mode = 'check'; continue; }
    if (arg === '--format') {
      out.mode = 'format';
      out.format = argv[++i] || '';
      continue;
    }
    if (arg === '--root') { out.root = argv[++i] || ''; continue; }
    if (arg === '--boards') { out.boardsPath = argv[++i] || ''; continue; }
    if (arg === '--project') { out.projectPath = argv[++i] || ''; continue; }
    throw new Error(`Unknown option: ${arg}`);
  }
  return out;
}

function printUsage() {
  console.log([
    'Usage: node gen-epics-table.cjs <mode> [options]',
    '  --apply [--root <dir>] [--boards <path>] [--project <path>]  sync NAMES.md and scaffold PROJECT.md tables',
    '  --check [--root <dir>] [--boards <path>] [--project <path>]  verify NAMES.md and PROJECT.md match boards.json',
    '  --format docs-ru|docs-en|project-ru|project-en|json [--boards <p>]  print table or JSON to stdout',
  ].join('\n'));
}

function main(argv) {
  let opts;
  try { opts = parseArgs(argv); } catch (err) {
    console.error(`gen-epics-table: ${err.message}`);
    return 2;
  }
  if (opts.help || !opts.mode) {
    printUsage();
    return opts.help ? 0 : 2;
  }
  const explicitRoot = Boolean(opts.root);
  const root = opts.root ? path.resolve(opts.root) : defaultRoot();
  if (opts.mode === 'apply') {
    const allFiles = [];
    if (!opts.projectPath) {
      const namesRes = syncNamesFiles(root, { boardsPath: opts.boardsPath, apply: true });
      allFiles.push(...namesRes.files);
    }
    const projRes = syncProjectEpicsFiles(root, {
      boardsPath: opts.boardsPath,
      projectPath: opts.projectPath,
      explicitRoot,
      apply: true,
    });
    allFiles.push(...projRes.files);
    for (const f of allFiles) {
      console.log(`gen-epics-table: ${f.changed ? 'updated' : 'unchanged'} ${f.path}`);
    }
    return 0;
  }
  if (opts.mode === 'check') {
    const allFiles = [];
    let boardsPath = null;
    if (!opts.projectPath) {
      const namesRes = checkNamesFiles(root, { boardsPath: opts.boardsPath });
      boardsPath = namesRes.boardsPath;
      allFiles.push(...namesRes.files);
    }
    const projRes = checkProjectEpicsFiles(root, {
      boardsPath: opts.boardsPath,
      projectPath: opts.projectPath,
      explicitRoot,
    });
    boardsPath = boardsPath || projRes.boardsPath;
    allFiles.push(...projRes.files);
    const failed = allFiles.filter((f) => !f.ok);
    if (failed.length === 0) {
      console.log(`gen-epics-table: OK (${allFiles.length} files synced with ${boardsPath})`);
      return 0;
    }
    for (const f of failed) {
      console.error(`gen-epics-table: DRIFT (${f.reason}): ${f.path}`);
    }
    return 1;
  }
  if (opts.mode === 'format') {
    const boardsPath = resolveBoardsPath(root, opts.boardsPath);
    const boardsData = loadBoards(boardsPath);
    console.log(renderDocsExport(boardsData, opts.format));
    return 0;
  }
  return 2;
}

if (require.main === module) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (err) {
    console.error(`gen-epics-table: ${err.message}`);
    process.exitCode = 1;
  }
}

module.exports = {
  START_MARKER,
  END_MARKER,
  PROJECT_EPICS_ANCHOR,
  resolveBoardsPath,
  resolveNamesFiles,
  resolveProjectTargets,
  detectProjectLang,
  loadBoards,
  renderEpicsTable,
  formatProjectEpicFunctionPrefix,
  renderProjectEpicsTable,
  extractProjectEpicsTable,
  replaceProjectEpicsTable,
  replaceMarkedBlock,
  syncNamesFiles,
  checkNamesFiles,
  checkProjectEpicsFile,
  syncProjectEpicsFiles,
  checkProjectEpicsFiles,
  renderDocsExport,
  main,
};
