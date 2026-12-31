#!/usr/bin/env node
'use strict';

// Deterministic zero-token generator for the 10-epic summary table from boards.json.
// Modes:
//   --apply [--root <dir>] [--boards <path>]     sync NAMES.md (en/ru) between gen markers
//   --check [--root <dir>] [--boards <path>]     verify NAMES.md (en/ru) byte-for-byte (exit 1 on drift)
//   --format docs-ru|docs-en|json [--boards <p>] print ready-to-publish table or JSON from boards.json

const fs = require('node:fs');
const path = require('node:path');

const START_MARKER = '<!-- gen:epics-table:start -->';
const END_MARKER = '<!-- gen:epics-table:end -->';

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

const RU_CLASS = {
  node: '\u0443\u0437\u0435\u043b',
  helper: '\u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a',
};

const RU_LANE = {
  production: '\u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u043e',
  gateway: '\u0448\u043b\u044e\u0437',
  workshop: '\u0446\u0435\u0445',
};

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
  if (format === 'json') return JSON.stringify(buildJsonExport(boardsData), null, 2);
  throw new Error(`Unsupported format "${format}". Expected: docs-ru | docs-en | json`);
}

function parseArgs(argv) {
  const out = { mode: null, format: null, root: null, boardsPath: null, help: false };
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
    throw new Error(`Unknown option: ${arg}`);
  }
  return out;
}

function printUsage() {
  console.log([
    'Usage: node gen-epics-table.cjs <mode> [options]',
    '  --apply [--root <dir>] [--boards <path>]     sync manual/{en,ru}/03-protocol/NAMES.md',
    '  --check [--root <dir>] [--boards <path>]     verify NAMES.md files match boards.json',
    '  --format docs-ru|docs-en|json [--boards <p>] print docs export to stdout',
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
  const root = opts.root ? path.resolve(opts.root) : defaultRoot();
  if (opts.mode === 'apply') {
    const res = syncNamesFiles(root, { boardsPath: opts.boardsPath, apply: true });
    for (const f of res.files) {
      console.log(`gen-epics-table: ${f.changed ? 'updated' : 'unchanged'} ${f.path}`);
    }
    return 0;
  }
  if (opts.mode === 'check') {
    const res = checkNamesFiles(root, { boardsPath: opts.boardsPath });
    if (res.ok) {
      console.log(`gen-epics-table: OK (${res.files.length} files synced with ${res.boardsPath})`);
      return 0;
    }
    for (const f of res.files) {
      if (!f.ok) console.error(`gen-epics-table: DRIFT (${f.reason}): ${f.path}`);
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
  resolveBoardsPath,
  resolveNamesFiles,
  loadBoards,
  renderEpicsTable,
  replaceMarkedBlock,
  syncNamesFiles,
  checkNamesFiles,
  renderDocsExport,
  main,
};
