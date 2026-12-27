#!/usr/bin/env node
'use strict';

/**
 * role-quality-gate - constructive exit gate for Epic 3 Kit (`run:kit`) before returning to Epic 8 Plumb.
 *
 * Verifies that any role created or extended by Kit (`run-*.md`) satisfies:
 *   1. Valid YAML frontmatter with required non-empty fields: name, description, model, effort, tier, tools.
 *   2. Valid `run-*` role name matching the file stem (`<name>.md`).
 *   3. Non-empty English scope in the body and zero Cyrillic characters (clean-zone English rule).
 *   4. Zero project traces (no literal card-NNN numbers, absolute host paths, or secret tokens; prohibition 16).
 *   5. No duplicate role name across the catalog (canonical roles, project extensions, or within any engine dir).
 *
 * Usage:
 *   node .forma/board/checks/role-quality-gate.cjs --selftest
 *   node .forma/board/checks/role-quality-gate.cjs --role <path> [--root <dir>]
 *   node .forma/board/checks/role-quality-gate.cjs --board [--root <dir>]
 *
 * Exit codes: 0 green, 1 findings / selftest failure, 2 usage/runtime error.
 * Pure Node.js .cjs, zero external dependencies, strict ASCII (prohibition 19),
 * zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { cardFiles, zone, field } = require('../../dashboard/lib/card.cjs');
const engines = require('../../dashboard/lib/engines.cjs');

const REQUIRED_FRONTMATTER = ['name', 'description', 'model', 'effort', 'tier', 'tools'];
const ROLE_NAME_RE = /^run-[a-z0-9][a-z0-9-]*$/;
const CYRILLIC_RE = /[\u0400-\u04FF\u0500-\u052F\u2DE0-\u2DFF\uA640-\uA69F\u1C80-\u1C8F]/;
const LIVE_STATUSES = new Set(['todo', 'in-progress', 'review']);
const MARKER_RE = /^\s*-\s*`[^`]+`,\s*\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2})?:\s*role (created|extended):\s*(.+)$/i;

const TRACE_PATTERNS = [
  { name: 'literal-card-code', re: /\bcard-\d{3,}\b/i },
  { name: 'host-absolute-path', re: /(?:^|[\s(`"'])(?:[A-Za-z]:\\(?:Users|Project|Projects|Work|Documents|Desktop|secret)\\|\/Users\/|\/home\/)/i },
  { name: 'private-key-block', re: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/ },
  { name: 'openrouter-key', re: /\bsk-or-v1-[a-f0-9]{32,}\b/ },
  { name: 'api-sk-key', re: /\bsk-(?!\.\.\.)[A-Za-z0-9_-]{24,}\b/ },
  { name: 'github-pat', re: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/ },
  { name: 'gitlab-pat', re: /\bglpat-[A-Za-z0-9_-]{20,}\b/ },
  { name: 'google-api-key', re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
];

function quiet(s) {
  return String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
}

function firstWord(s) {
  const m = /[A-Za-z0-9][A-Za-z0-9._-]*/.exec(String(s || ''));
  return m ? m[0] : '';
}

/** Parse YAML frontmatter block and return `{ frontmatter, body }` or `{ frontmatter: null, body: content }`. */
function parseRoleDocument(content) {
  const src = String(content == null ? '' : content);
  const m = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(src);
  if (!m) return { frontmatter: null, body: src };
  const fm = {};
  const lines = m[1].split(/\r?\n/);
  let currentKey = null;
  for (const line of lines) {
    if (!line.trim() || /^\s*#/.test(line)) continue;
    const km = /^([A-Za-z_][\w-]*)\s*:\s*(.*)$/.exec(line);
    if (km) {
      currentKey = km[1];
      let val = km[2].trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1).trim();
      }
      fm[currentKey] = val;
    } else if (currentKey && /^\s+/.test(line)) {
      fm[currentKey] = (fm[currentKey] ? fm[currentKey] + ' ' : '') + line.trim();
    }
  }
  return { frontmatter: fm, body: src.slice(m[0].length) };
}

/** Collect all role files across canonical, project extensions, and active engine adapters. */
function collectCatalogRoles(root) {
  const entries = [];
  const seenFiles = new Set();
  const norm = (p) => (process.platform === 'win32' ? path.resolve(p).toLowerCase() : path.resolve(p));

  const scanDir = (dirAbs, bucket) => {
    let list = [];
    try { list = fs.readdirSync(dirAbs, { withFileTypes: true }); } catch { return; }
    for (const e of list) {
      if (!e.isFile() || !e.name.endsWith('.md')) continue;
      if (!e.name.startsWith('run-')) continue;
      const abs = path.join(dirAbs, e.name);
      const key = norm(abs);
      if (seenFiles.has(key)) continue;
      seenFiles.add(key);
      let fmName = e.name.slice(0, -3);
      try {
        const parsed = parseRoleDocument(fs.readFileSync(abs, 'utf8'));
        if (parsed.frontmatter && parsed.frontmatter.name) {
          fmName = quiet(parsed.frontmatter.name);
        }
      } catch { /* ignore unreadable */ }
      entries.push({
        bucket,
        file: abs,
        stem: e.name.slice(0, -3),
        name: fmName,
      });
    }
  };

  if (root) {
    scanDir(path.resolve(root, '.forma', 'protocol', 'skills', 'forma', 'core', 'agents-canon', 'run'), 'canonical');

    const extRoot = path.resolve(root, 'project', 'extensions');
    let l1 = [];
    try { l1 = fs.readdirSync(extRoot, { withFileTypes: true }); } catch { l1 = []; }
    for (const d1 of l1) {
      if (!d1.isDirectory()) continue;
      scanDir(path.join(extRoot, d1.name, 'agents', 'run'), 'ext:' + d1.name);
      let l2 = [];
      try { l2 = fs.readdirSync(path.join(extRoot, d1.name), { withFileTypes: true }); } catch { l2 = []; }
      for (const d2 of l2) {
        if (d2.isDirectory()) {
          scanDir(path.join(extRoot, d1.name, d2.name, 'agents', 'run'), 'ext:' + d1.name + '/' + d2.name);
        }
      }
    }

    let adapters = [];
    try { adapters = engines.loadAdapters(root); } catch { adapters = []; }
    for (const adapter of adapters) {
      try {
        const rdir = engines.sourcesOf(adapter).runRolesDir;
        if (rdir) scanDir(path.resolve(root, rdir), 'engine:' + (adapter.dir || adapter.id || 'unknown'));
      } catch { /* ignore */ }
    }
  }
  return entries;
}

/** Locate a role profile `<roleName>.md` in the catalog (canonical first, then extensions, then engines). */
function findRoleFileInCatalog(root, roleName) {
  const clean = quiet(roleName).replace(/\.md$/i, '');
  if (!clean) return null;
  const target = clean + '.md';
  const candidates = [
    path.resolve(root, '.forma', 'protocol', 'skills', 'forma', 'core', 'agents-canon', 'run', target),
  ];

  const extRoot = path.resolve(root, 'project', 'extensions');
  try {
    for (const d1 of fs.readdirSync(extRoot, { withFileTypes: true })) {
      if (!d1.isDirectory()) continue;
      candidates.push(path.join(extRoot, d1.name, 'agents', 'run', target));
      try {
        for (const d2 of fs.readdirSync(path.join(extRoot, d1.name), { withFileTypes: true })) {
          if (d2.isDirectory()) {
            candidates.push(path.join(extRoot, d1.name, d2.name, 'agents', 'run', target));
          }
        }
      } catch { /* ignore */ }
    }
  } catch { /* ignore */ }

  let adapters = [];
  try { adapters = engines.loadAdapters(root); } catch { adapters = []; }
  for (const adapter of adapters) {
    try {
      const rdir = engines.sourcesOf(adapter).runRolesDir;
      if (rdir) candidates.push(path.resolve(root, rdir, target));
    } catch { /* ignore */ }
  }

  for (const p of candidates) {
    try {
      if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
    } catch { /* ignore */ }
  }
  return null;
}

/** Check whether `roleName` has a duplicate declaration in the catalog relative to `filePath`. */
function findCatalogDuplicates(roleName, filePath, catalogEntries, opts = {}) {
  if (!roleName || !Array.isArray(catalogEntries) || !catalogEntries.length) return [];
  const norm = (p) => (process.platform === 'win32' ? path.resolve(p).toLowerCase() : path.resolve(p));
  const selfNorm = filePath ? norm(filePath) : null;
  const selfEntry = selfNorm ? catalogEntries.find((e) => norm(e.file) === selfNorm) : null;
  const selfBucket = selfEntry ? selfEntry.bucket : null;
  const strictNoShadow = Boolean(opts.strictNoShadow);
  const dupes = [];

  for (const entry of catalogEntries) {
    if (entry.name !== roleName) continue;
    if (selfNorm && norm(entry.file) === selfNorm) continue;
    // Engine and per-engine extension mirrors of the same filename stem are expected; flag:
    //   1. Two different files in the same catalog bucket/directory declaring the same role name.
    //   2. Any file with a different filename stem declaring the same role name.
    //   3. When strictNoShadow is set (e.g. brand-new role creation), shadowing an existing canonical/extension role.
    const sameBucket = selfBucket && entry.bucket === selfBucket;
    const differentStem = filePath && entry.stem !== path.basename(filePath, '.md');
    const crossShadow = strictNoShadow
      && ((selfBucket === 'canonical' && String(entry.bucket).startsWith('ext:'))
        || (String(selfBucket).startsWith('ext:') && entry.bucket === 'canonical'));
    if (sameBucket || differentStem || crossShadow) {
      dupes.push(entry.file);
    }
  }
  return dupes;
}

/** Validate a role profile's text against Epic 3 Kit exit criteria. */
function validateRoleContent(content, opts = {}) {
  const findings = [];
  const src = String(content == null ? '' : content);
  const { frontmatter, body } = parseRoleDocument(src);
  const filePath = opts.filePath || null;
  const fileStem = filePath ? path.basename(filePath, '.md') : null;

  if (!frontmatter) {
    findings.push('missing YAML frontmatter block (--- ... ---)');
    return { ok: false, roleName: fileStem || null, findings };
  }

  const missing = REQUIRED_FRONTMATTER.filter((k) => !frontmatter[k] || !quiet(frontmatter[k]));
  if (missing.length) {
    findings.push('missing required YAML frontmatter field(s): ' + missing.join(', '));
  }

  const roleName = quiet(frontmatter.name || '');
  if (roleName && !ROLE_NAME_RE.test(roleName)) {
    findings.push('invalid role name "' + roleName + '" (expected run-[a-z0-9-]+)');
  }
  if (fileStem && roleName && fileStem !== roleName) {
    findings.push('frontmatter name "' + roleName + '" does not match filename "' + fileStem + '.md"');
  }
  if (opts.expectedName && roleName && opts.expectedName !== roleName) {
    findings.push('frontmatter name "' + roleName + '" does not match expected role "' + opts.expectedName + '"');
  }

  const scopeText = body
    .split(/\r?\n/)
    .filter((l) => !/^\s*#+\s/.test(l))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (scopeText.length < 20) {
    findings.push('role body has empty or insufficient English scope (need >= 20 chars of non-heading prose)');
  }

  if (CYRILLIC_RE.test(src)) {
    findings.push('non-ASCII Cyrillic characters found (role profiles in clean zone must be English-only)');
  }

  for (const pat of TRACE_PATTERNS) {
    if (pat.re.test(src)) {
      findings.push('clean-zone violation (prohibition 16): matched ' + pat.name);
    }
  }

  if (Array.isArray(opts.projectTraces)) {
    for (const trace of opts.projectTraces) {
      const clean = quiet(trace);
      if (clean && src.toLowerCase().includes(clean.toLowerCase())) {
        findings.push('clean-zone violation (prohibition 16): contains project trace "' + clean + '"');
      }
    }
  }

  if (roleName && Array.isArray(opts.catalogEntries)) {
    const dupes = findCatalogDuplicates(roleName, filePath, opts.catalogEntries, {
      strictNoShadow: Boolean(opts.strictNoShadow),
    });
    if (dupes.length) {
      findings.push('duplicate role name "' + roleName + '" across catalog (' + dupes.length + ' conflicting file(s))');
    }
  }

  return { ok: findings.length === 0, roleName: roleName || fileStem || null, findings };
}

/** Validate a role profile file on disk against Epic 3 Kit exit criteria. */
function validateRoleFile(filePath, opts = {}) {
  const abs = path.resolve(filePath);
  if (!fs.existsSync(abs)) {
    return { ok: false, roleName: path.basename(abs, '.md'), findings: ['role profile not found: ' + abs] };
  }
  const content = fs.readFileSync(abs, 'utf8');
  const catalogEntries = opts.catalogEntries || (opts.root ? collectCatalogRoles(opts.root) : []);
  return validateRoleContent(content, {
    filePath: abs,
    expectedName: opts.expectedName,
    catalogEntries,
    projectTraces: opts.projectTraces,
    strictNoShadow: opts.strictNoShadow,
  });
}

/** Extract all `role created: <name>` / `role extended: <name>` markers from a card's History zone. */
function extractRoleDeltaMarkers(historyText) {
  const out = [];
  for (const line of String(historyText || '').split(/\r?\n/)) {
    const m = MARKER_RE.exec(line);
    if (!m) continue;
    const role = firstWord(m[2]);
    if (role) out.push({ action: m[1].toLowerCase(), role });
  }
  return out;
}

function codeOf(file) {
  return (path.basename(file).match(/card-\d+/) || [path.basename(file)])[0];
}

/** Board scan: live cards with `role created:` / `role extended:` markers pass role-quality-gate. */
function runBoard({ root } = {}) {
  const base = root || process.cwd();
  const catalogEntries = collectCatalogRoles(base);
  const lines = [];
  let red = 0;
  let cardsScanned = 0;
  let rolesChecked = 0;

  for (const file of cardFiles(base)) {
    let text;
    try { text = fs.readFileSync(file, 'utf8'); } catch { continue; }
    cardsScanned += 1;
    const status = quiet(field(text, 'status')).toLowerCase();
    if (!LIVE_STATUSES.has(status)) continue;
    const markers = extractRoleDeltaMarkers(zone(text, 'history'));
    if (!markers.length) continue;
    const code = codeOf(file);
    const seen = new Set();
    for (const mk of markers) {
      if (seen.has(mk.role)) continue;
      seen.add(mk.role);
      rolesChecked += 1;
      const roleFile = findRoleFileInCatalog(base, mk.role);
      if (!roleFile) {
        red += 1;
        lines.push({ status: 'red', fact: `${code}: role ${mk.action}: ${mk.role} -- profile ${mk.role}.md not found in catalog` });
        continue;
      }
      const verdict = validateRoleFile(roleFile, {
        root: base,
        expectedName: mk.role,
        catalogEntries,
        strictNoShadow: mk.action === 'created',
      });
      if (!verdict.ok) {
        for (const f of verdict.findings) {
          red += 1;
          lines.push({ status: 'red', fact: `${code}: role ${mk.action}: ${mk.role} -- ${f}` });
        }
      } else {
        lines.push({ status: 'green', fact: `${code}: role ${mk.action}: ${mk.role} -- quality gate green` });
      }
    }
  }
  return { ready: red === 0, lines, cardsScanned, rolesChecked, red };
}

/** Board check registry entry: returns red findings as strings, empty when clean. */
function run(ctx = {}) {
  const res = runBoard({ root: ctx.root });
  return res.lines.filter((l) => l.status === 'red').map((l) => 'role-quality-gate: ' + l.fact);
}

// ---- --selftest -----------------------------------------------------------------------------------

function sampleValidRole(name) {
  return [
    '---',
    'name: ' + name,
    'description: Run -- executes deterministic protocol board script updates and verification checks',
    'model: claude-sonnet-5-5',
    'effort: medium',
    'tier: standard',
    'tools: Read, Edit, Write, Grep, Glob',
    '---',
    '',
    '# `' + name + '`',
    '',
    '## When to take',
    'Take cards updating board scripts and deterministic gates in the core protocol layer.',
    '',
  ].join('\n');
}

function selftest() {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
    ? process.env.FORMA_TEST_TMP
    : os.tmpdir();
  const dir = fs.mkdtempSync(path.join(base, 'role-quality-gate-'));
  const results = [];
  const check = (name, cond) => results.push({ ok: !!cond, name });
  const canonDir = path.join(dir, '.forma', 'protocol', 'skills', 'forma', 'core', 'agents-canon', 'run');
  const extDir = path.join(dir, 'project', 'extensions', 'custom', 'agents', 'run');
  const boardDir = path.join(dir, '.devtool', 'features');
  const today = new Date().toISOString().slice(0, 10);

  try {
    fs.mkdirSync(canonDir, { recursive: true });
    fs.mkdirSync(extDir, { recursive: true });
    fs.mkdirSync(boardDir, { recursive: true });

    // 1. Valid role passes
    const validFile = path.join(canonDir, 'run-probe-valid.md');
    fs.writeFileSync(validFile, sampleValidRole('run-probe-valid'), 'utf8');
    const rValid = validateRoleFile(validFile, { root: dir });
    check('valid role with all 6 fields, English scope, clean zone, unique name = PASS', rValid.ok === true);

    // 2. Missing frontmatter fields fail
    const missingFm = sampleValidRole('run-probe-missing').replace(/^tier:.*$/m, '').replace(/^tools:.*$/m, '');
    const rMissing = validateRoleContent(missingFm, { filePath: path.join(canonDir, 'run-probe-missing.md') });
    check('missing frontmatter fields (tier, tools) = FAIL', !rMissing.ok && rMissing.findings.some((f) => f.includes('tier') && f.includes('tools')));

    // 3. Mismatched filename / name fails
    const rMismatch = validateRoleContent(sampleValidRole('run-other-name'), { filePath: path.join(canonDir, 'run-probe-mismatch.md') });
    check('mismatched frontmatter name vs filename = FAIL', !rMismatch.ok && rMismatch.findings.some((f) => f.includes('does not match filename')));

    // 4. Empty scope and Cyrillic fail
    const emptyScope = sampleValidRole('run-probe-empty').split('# `')[0] + '# `run-probe-empty`\n';
    const rEmpty = validateRoleContent(emptyScope, { filePath: path.join(canonDir, 'run-probe-empty.md') });
    check('empty English scope = FAIL', !rEmpty.ok && rEmpty.findings.some((f) => f.includes('English scope')));

    const cyrWord = '\u0442\u0435\u0441\u0442';
    const rCyr = validateRoleContent(sampleValidRole('run-probe-cyr') + '\n' + cyrWord + '\n', { filePath: path.join(canonDir, 'run-probe-cyr.md') });
    check('Cyrillic characters in role file = FAIL', !rCyr.ok && rCyr.findings.some((f) => f.includes('Cyrillic')));

    // 5. Project traces fail (dynamic card code + host path)
    const dynCard = ['card', '901'].join('-');
    const rCardTrace = validateRoleContent(sampleValidRole('run-probe-trace') + '\nSee ' + dynCard + '.\n', { filePath: path.join(canonDir, 'run-probe-trace.md') });
    check('literal card number trace (prohibition 16) = FAIL', !rCardTrace.ok && rCardTrace.findings.some((f) => f.includes('literal-card-code')));

    const rPathTrace = validateRoleContent(sampleValidRole('run-probe-path') + '\nPath: C:\\secret\\repo\n', { filePath: path.join(canonDir, 'run-probe-path.md') });
    check('absolute host path trace = FAIL', !rPathTrace.ok && rPathTrace.findings.some((f) => f.includes('host-absolute-path')));

    // 6. Duplicate role name across catalog (same bucket different stem + extension shadowing canonical on create) fails
    const dupeAlias = path.join(canonDir, 'run-probe-alias.md');
    fs.writeFileSync(dupeAlias, sampleValidRole('run-probe-valid'), 'utf8');
    const rDupeAlias = validateRoleFile(validFile, { root: dir });
    check('duplicate role name in same catalog bucket = FAIL', !rDupeAlias.ok && rDupeAlias.findings.some((f) => f.includes('duplicate role name')));
    fs.unlinkSync(dupeAlias);

    const dupeFile = path.join(extDir, 'run-probe-valid.md');
    fs.writeFileSync(dupeFile, sampleValidRole('run-probe-valid'), 'utf8');
    const rDupe = validateRoleFile(dupeFile, { root: dir, strictNoShadow: true });
    check('duplicate role name shadowing canonical catalog on create = FAIL', !rDupe.ok && rDupe.findings.some((f) => f.includes('duplicate role name')));
    fs.unlinkSync(dupeFile);

    // 7. Board scan: card with valid role passes, card with broken role fails
    const brokenFile = path.join(canonDir, 'run-probe-broken.md');
    fs.writeFileSync(brokenFile, '---\nname: run-probe-broken\ndescription: Incomplete\n---\n# run-probe-broken\n', 'utf8');
    const cidOk = ['card', '941', 'valid-role'].join('-');
    const cidBad = ['card', '942', 'broken-role'].join('-');
    fs.writeFileSync(path.join(boardDir, cidOk + '.md'), [
      '---', 'id: "' + cidOk + '"', 'status: "in-progress"', 'assignee: "Kit"', 'epic: "3. Protocol"', '---',
      '# ' + cidOk, '', '## History', '- `Kit`, ' + today + ' 10:00: role created: run-probe-valid - agents-canon/run/run-probe-valid.md', '',
    ].join('\n'), 'utf8');
    fs.writeFileSync(path.join(boardDir, cidBad + '.md'), [
      '---', 'id: "' + cidBad + '"', 'status: "review"', 'assignee: "Intent"', 'epic: "3. Protocol"', '---',
      '# ' + cidBad, '', '## History', '- `Kit`, ' + today + ': role extended: run-probe-broken - agents-canon/run/run-probe-broken.md', '',
    ].join('\n'), 'utf8');

    const bRes = runBoard({ root: dir });
    const hasOkGreen = bRes.lines.some((l) => l.status === 'green' && l.fact.includes('941'));
    const hasBadRed = bRes.lines.some((l) => l.status === 'red' && l.fact.includes('942'));
    check('board scan: valid role marker = GREEN, invalid role marker = RED', !bRes.ready && hasOkGreen && hasBadRed);

    const failed = results.filter((r) => !r.ok);
    return {
      ok: failed.length === 0,
      note: failed.length
        ? 'mismatch: ' + failed.map((r) => r.name).join('; ')
        : 'selftest ok (' + results.length + ' probes)',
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
    console.log((st.ok ? 'PASS ' : 'FAIL ') + 'role-quality-gate: ' + st.note);
    return st.ok ? 0 : 1;
  }
  const roleIdx = argv.indexOf('--role');
  if (roleIdx >= 0) {
    const rolePath = argv[roleIdx + 1];
    if (!rolePath) {
      console.error('usage: node role-quality-gate.cjs --role <file> [--root <dir>]');
      return 2;
    }
    const verdict = validateRoleFile(rolePath, { root });
    if (verdict.ok) {
      console.log('PASS role-quality-gate: ' + (verdict.roleName || rolePath));
      return 0;
    }
    for (const f of verdict.findings) console.log('FAIL ' + (verdict.roleName || rolePath) + ': ' + f);
    return 1;
  }
  if (argv.length && !argv.includes('--board')) {
    console.error('usage: node role-quality-gate.cjs --selftest | --role <file> [--root <dir>] | --board [--root <dir>]');
    return 2;
  }
  const res = runBoard({ root });
  for (const l of res.lines) console.log((l.status === 'green' ? 'PASS ' : 'FAIL ') + l.fact);
  if (!res.lines.length) console.log(`no judged role markers on ${res.cardsScanned} card(s)`);
  console.log(res.ready ? 'role-quality-gate: green' : `role-quality-gate: ${res.red} finding(s)`);
  return res.ready ? 0 : 1;
}

module.exports = {
  id: 'role-quality-gate',
  since: null,
  run,
  runBoard,
  validateRoleFile,
  validateRoleContent,
  findRoleFileInCatalog,
  collectCatalogRoles,
  findCatalogDuplicates,
  extractRoleDeltaMarkers,
  parseRoleDocument,
  selftest,
  REQUIRED_FRONTMATTER,
};

if (require.main === module) {
  try {
    process.exit(cli(process.argv.slice(2)));
  } catch (e) {
    console.error('role-quality-gate: ' + e.message);
    process.exit(e.exitCode || 2);
  }
}
