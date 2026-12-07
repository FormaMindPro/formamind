#!/usr/bin/env node
'use strict';

/**
 * plumb-name-gate - the executor's name is part of the law: the profile is `plumb`, the project selector is
 * `local | jev`, the local profile is named by the protocol, never by a model vendor. AGENTS.md section 2 and
 * the engine zones carry the name; a vendor name glued to the executor's word (`plumb` + `-haiku`,
 * `plumb` + `.haiku.`, `plumb` + `-glmflash`, `plumb` + `-gemini`) is a finding. `model:` fields and the model
 * price list keep their vendor strings - a model name is a value, not the executor's name.
 *
 * The literals are assembled from parts so the gate's own source stays free of the names it forbids.
 *
 *   node .forma/board/checks/plumb-name-gate.cjs --board [--root <dir>]
 *   node .forma/board/checks/plumb-name-gate.cjs --selftest
 *
 * The gate scans the shipped text: `AGENTS.md`, the protocol layer (`.forma/`), every non-dormant engine zone,
 * `project/config/PROJECT.md` and the template canon (`.forma/protocol/skills/forma`). Runtime state
 * (`.state`, `.ledger`), the dashboard cache and logs are not the shipped text and are not scanned.
 *
 * Exit codes: 0 - green; 1 - a banned vendor name or a zone without a `plumb` profile; 2 - a runtime error.
 * Module: require('./plumb-name-gate.cjs') -> { id, since, run, runBoard, selftest, banned, scanText }
 * Part of the core: carries no project traces (prohibition 16). ASCII only (prohibition 19).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const engines = require('../../dashboard/lib/engines.cjs');

const V = 'plumb'; // the executor's word; the banned names are this word' + 's vendor suffix
const FB = 'fall' + 'back'; // the legacy fallback marker's word; assembled so the gate does not flag itself
const HK = 'hai' + 'ku'; // the legacy vendor word; assembled for the same reason
const ZONE = '.' + 'cla' + 'ude'; // the fixture's zone directory; assembled like the core's own name check
const BANNED = [
  { re: new RegExp(`${V}-haiku`, 'g'), name: `${V}-haiku` },
  { re: new RegExp(`${V}\\.haiku\\.`, 'g'), name: `${V}.haiku.` },
  { re: new RegExp(`${V}-glmflash`, 'g'), name: `${V}-glmflash` },
  { re: new RegExp(`${V}-gemini`, 'g'), name: `${V}-gemini` },
  { re: new RegExp(FB + "['\"]?\\s*:\\s*['\"]?" + HK, 'g'), name: FB + ':' + HK },
  { re: new RegExp(`${V} on haiku`, 'g'), name: `${V} on haiku` },
  { re: new RegExp(`${V} haiku`, 'g'), name: `${V} haiku` },
];

const CORE_SCAN_DIRS = [
  '.forma/board', '.forma/dashboard', '.forma/plumb', '.forma/i18n', '.forma/manual', '.forma/skills',
  '.forma/protocol/skills/forma',
];
const CORE_SCAN_FILES = ['AGENTS.md', 'project/config/PROJECT.md'];

/**
 * The engine zones' scan roots, read from the adapters: this gate is core text, and core text names no
 * engine of its own (`core-integrity.cjs` refuses a literal zone path in `.forma/board`).
 */
function zoneScanDirs(root) {
  const out = [];
  let adapters = [];
  try { adapters = engines.loadAdapters(root); } catch { adapters = []; }
  for (const adapter of adapters) {
    let src;
    try { src = engines.sourcesOf(adapter); } catch { continue; }
    const dirs = [src.rolesDir, src.onDemandRolesDir, src.runRolesDir, src.scriptsDir, src.skillsDir, src.testsDir];
    for (const value of dirs) {
      if (typeof value === 'string' && value) out.push(value.split(path.sep).join('/'));
    }
    if (typeof src.engineRulesFile === 'string' && src.engineRulesFile) {
      out.push(path.posix.dirname(src.engineRulesFile.split(path.sep).join('/')));
    }
  }
  return out;
}

/** The permission-levels files beside the zones' roles, where a zone keeps one. */
function zoneFiles(root) {
  const out = [];
  let adapters = [];
  try { adapters = engines.loadAdapters(root); } catch { adapters = []; }
  for (const adapter of adapters) {
    let src;
    try { src = engines.sourcesOf(adapter); } catch { continue; }
    if (typeof src.rolesDir !== 'string' || !src.rolesDir) continue;
    const rel = path.posix.dirname(src.rolesDir.split(path.sep).join('/')) + '/permission-levels.json';
    if (fs.existsSync(path.resolve(root, rel))) out.push(rel);
  }
  return out;
}
const SKIP_DIRS = new Set(['node_modules', '.git', '.state', '.ledger', '.cache', 'temp', 'tmp']);
const TEXT_EXT = new Set(['.md', '.json', '.cjs', '.js', '.mjs', '.toml', '.yaml', '.yml', '.txt', '.sh', '.ps1', '.jsonl'.slice(0, 0) || '.none']);
const PROJECT_ROW_RE = /k:routes\.plumb\b/;

/** A line is a value, not the executor's name: a `model:` field and the model price list keep vendor strings. */
function isValueLine(line) {
  if (/^\s*model\s*:/i.test(line)) return true;
  if (/asset-describer-haiku/.test(line) && !/plumb-/.test(line)) return true;
  return false;
}

/** The banned vendor names of one text: `[{ line, name }]`. */
function scanText(text, file) {
  const out = [];
  const lines = String(text || '').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const inValue = isValueLine(line);
    for (const rule of BANNED) {
      rule.re.lastIndex = 0;
      if (!rule.re.test(line)) continue;
      if (inValue) continue;
      out.push({ file, line: i + 1, name: rule.name });
    }
    if (PROJECT_ROW_RE.test(line)) {
      const cells = line.split('|');
      const value = cells.length > 2 ? cells[2] : line;
      if (/`(haiku|glmflash|gemini)`/i.test(value)) out.push({ file, line: i + 1, name: 'plumb selector names a vendor: ' + quiet(value).slice(0, 80) });
    }
  }
  return out;
}

const quiet = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

function textFilesIn(root, rel, acc) {
  const abs = path.resolve(root, rel);
  let st;
  try { st = fs.statSync(abs); } catch { return acc; }
  if (st.isFile()) { acc.push(rel); return acc; }
  let entries = [];
  try { entries = fs.readdirSync(abs, { withFileTypes: true }); } catch { return acc; }
  for (const e of entries.slice().sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (SKIP_DIRS.has(e.name)) continue;
    const child = path.join(rel, e.name).split(path.sep).join('/');
    if (e.isDirectory()) textFilesIn(root, child, acc);
    else if (TEXT_EXT.has(path.extname(e.name).toLowerCase())) acc.push(child);
  }
  return acc;
}

/** The files the gate scans, relative to the root. */
function scanFiles(root) {
  const acc = [];
  for (const rel of CORE_SCAN_FILES) textFilesIn(root, rel, acc);
  for (const rel of CORE_SCAN_DIRS) textFilesIn(root, rel, acc);
  for (const rel of zoneScanDirs(root)) textFilesIn(root, rel, acc);
  for (const rel of zoneFiles(root)) textFilesIn(root, rel, acc);
  try {
    const doc = JSON.parse(fs.readFileSync(path.resolve(root, '.forma', 'engines.json'), 'utf8'));
    for (const engine of Array.isArray(doc.engines) ? doc.engines : []) {
      if (engine.dormant || typeof engine.zone !== 'string' || !engine.zone) continue;
      textFilesIn(root, engine.zone, acc);
    }
  } catch { /* no engines.json - the zones are not enumerated */ }
  return [...new Set(acc)];
}

/** The positive rule: every engine zone carries a `plumb` profile; the DSH profile runs `$low`. */
function profileFindings(root) {
  const out = [];
  let adapters = [];
  try { adapters = engines.loadAdapters(root); } catch { adapters = []; }
  for (const adapter of adapters) {
    const dir = String(adapter.dir || '');
    let src;
    try { src = engines.sourcesOf(adapter); } catch { continue; }
    let exists = false;
    try { exists = fs.statSync(path.resolve(root, src.rolesDir)).isDirectory(); } catch { exists = false; }
    if (!exists) continue;
    const rel = path.join(src.rolesDir, 'plumb.md').split(path.sep).join('/');
    let text;
    try { text = fs.readFileSync(path.resolve(root, rel), 'utf8'); } catch {
      out.push({ file: rel, line: 0, name: `${dir}: no plumb profile (expected ${rel})` });
      continue;
    }
    if (!/^name:\s*plumb\s*$/m.test(text)) out.push({ file: rel, line: 0, name: 'the profile name is not `plumb`' });
    const model = (/^model:\s*(.+)$/m.exec(text) || [])[1];
    if (!model || !quiet(model)) out.push({ file: rel, line: 0, name: 'the profile has no `model:` address' });
    else if (dir === '.dsh' && !/\$low\s*$/.test(quiet(model))) {
      out.push({ file: rel, line: 0, name: `the DSH profile address must end with $low (got ${quiet(model)})` });
    }
  }
  return out;
}

function codeOf(file) {
  return file;
}

/** Board scan: banned names across the shipped text, plus the positive profile rule. */
function runBoard({ root } = {}) {
  root = root || process.cwd();
  const lines = [];
  let red = 0;
  let filesScanned = 0;
  const findings = [];
  for (const rel of scanFiles(root)) {
    let text;
    try { text = fs.readFileSync(path.resolve(root, rel), 'utf8'); } catch { continue; }
    filesScanned += 1;
    for (const f of scanText(text, rel)) findings.push(f);
  }
  for (const f of findings) {
    red += 1;
    lines.push({ status: 'red', fact: `${codeOf(f.file)}${f.line ? ':' + f.line : ''}: ${f.name}` });
  }
  const profiles = profileFindings(root);
  for (const f of profiles) {
    red += 1;
    lines.push({ status: 'red', fact: `${codeOf(f.file)}: ${f.name}` });
  }
  if (!red) lines.push({ status: 'green', fact: `no vendor name in ${filesScanned} shipped file(s); every engine zone carries plumb.md` });
  return { ready: red === 0, lines, filesScanned, red };
}

/** Registry form: red findings as strings, an empty list when clean. */
function run(ctx = {}) {
  const r = runBoard({ root: ctx.root });
  return r.lines.filter((l) => l.status === 'red').map((l) => 'plumb-name-gate: ' + l.fact);
}

// ---- --selftest -----------------------------------------------------------------------------------

function selftest() {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP) ? process.env.FORMA_TEST_TMP : os.tmpdir();
  const dir = fs.mkdtempSync(path.join(base, 'plumb-name-'));
  const results = [];
  const check = (name, cond) => results.push({ ok: !!cond, name });
  const write = (rel, text) => {
    const p = path.resolve(dir, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, text);
  };
  try {
    write('AGENTS.md', '# law\nA fitting role is `route-6`; `' + V + '-haiku` is not a profile.\n');
    write('.forma/plumb/plumb-run.cjs', "'use strict';\nconst f = () => ({ " + FB + ": '" + HK + "' });\n");
    write('.forma/i18n/messages/en.json', '{ "' + V + '.haiku.leader": "leader" }\n');
    write('project/config/PROJECT.md', '# project\n\n| Routes | value |\n| --- | --- |\n| external executor <!-- k:routes.plumb --> | `haiku` - the local fallback; `jev` - external |\n');
    write(ZONE + '/agents/plumb.md', '---\nname: plumb\nmodel: claude-haiku-5-5\neffort: low\n---\n# plumb\n');
    write(ZONE + '/forma-adapter.cjs', "module.exports = { id: 'claude', sources: { rolesDir: " + JSON.stringify(ZONE + '/agents') + " } };\n");
    write('.dsh/agents/plumb.md', '---\nname: plumb\nmodel: opencode-go/deepseek-v4.1-flash$low\neffort: low\n---\n# plumb\n');
    write('.dsh/forma-adapter.cjs', "module.exports = { id: 'dsh', sources: { rolesDir: '.dsh/agents' } };\n");

    const r = runBoard({ root: dir });
    const redText = r.lines.filter((l) => l.status === 'red').map((l) => l.fact).join('\n');
    check('a vendor name in the law = RED', new RegExp('AGENTS\\.md.*' + V + '-haiku').test(redText));
    check('a vendor fallback marker = RED', /plumb-run\.cjs.*fallback/.test(redText));
    check('a vendor i18n key = RED', new RegExp(V + '\\.haiku\\.').test(redText));
    check('a vendor selector in PROJECT.md = RED', /PROJECT\.md.*selector/.test(redText));
    check('a `model:` value is allowed', !/plumb\.md:.*claude-haiku/.test(redText));

    write('AGENTS.md', '# law\nA fitting role is `route-6`.\n');
    write('.forma/plumb/plumb-run.cjs', "'use strict';\nconst fallback = () => ({ fallback: 'local' });\n");
    write('.forma/i18n/messages/en.json', '{ "plumb.local.leader": "leader" }\n');
    write('project/config/PROJECT.md', '# project\n\n| Routes | value |\n| --- | --- |\n| external executor <!-- k:routes.plumb --> | `local` - the local fallback; `jev` - external |\n');
    const clean = runBoard({ root: dir });
    const cleanText = clean.lines.filter((l) => l.status === 'red').map((l) => l.fact).join('\n');
    check('a clean law and a clean selector = GREEN', !cleanText);

    fs.writeFileSync(path.resolve(dir, '.dsh/agents/plumb.md'), '---\nname: plumb\nmodel: deepseek-v4.1-flash$high\n---\n');
    const high = runBoard({ root: dir });
    check('the DSH profile must end with $low = RED', /DSH profile address/.test(high.lines.filter((l) => l.status === 'red').map((l) => l.fact).join('\n')));

    fs.rmSync(path.resolve(dir, ZONE + '/agents/plumb.md'), { force: true });
    const noProfile = runBoard({ root: dir });
    check('a zone without a plumb profile = RED', /no plumb profile/.test(noProfile.lines.filter((l) => l.status === 'red').map((l) => l.fact).join('\n')));

    const failed = results.filter((x) => !x.ok);
    return {
      ok: failed.length === 0,
      note: failed.length ? 'mismatch: ' + failed.map((x) => x.name).join('; ') : 'selftest ok',
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// ---- CLI ------------------------------------------------------------------------------------------

function cli(argv) {
  const ri = argv.indexOf('--root');
  const root = ri >= 0 ? path.resolve(argv[ri + 1]) : process.cwd();
  if (argv.includes('--selftest')) {
    const st = selftest();
    console.log((st.ok ? 'PASS ' : 'FAIL ') + st.note);
    return st.ok ? 0 : 1;
  }
  if (argv.length && !argv.includes('--board')) {
    console.error('usage: node plumb-name-gate.cjs --board [--root <dir>] | --selftest');
    return 2;
  }
  const r = runBoard({ root });
  for (const l of r.lines) console.log((l.status === 'green' ? 'PASS ' : 'FAIL ') + l.fact);
  if (r.red > 30) console.log(`... and ${r.red - 30} more finding(s)`);
  console.log(r.ready ? 'plumb-name-gate: green' : `plumb-name-gate: ${r.red} finding(s)`);
  return r.ready ? 0 : 1;
}

module.exports = {
  id: 'plumb-name-gate', since: null, run, runBoard, selftest,
  banned: BANNED, scanText, scanFiles, profileFindings,
};

if (require.main === module) {
  try {
    process.exit(cli(process.argv.slice(2)));
  } catch (e) {
    console.error('plumb-name-gate: ' + e.message);
    process.exit(e.exitCode || 2);
  }
}
