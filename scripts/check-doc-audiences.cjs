#!/usr/bin/env node
// Validates .forma/protocol/docs-audiences.json classification, local Markdown links & #anchors,
// and agent-runtime always-loaded word budgets.
//   node scripts/check-doc-audiences.cjs [--json] [--self-test] [--help]
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { gitOut, gitRun } = require('./lib/git.cjs');

const REGISTRY_FILE = 'docs-audiences.json';

function globToRegex(pattern) {
  let out = '^';
  for (let i = 0; i < pattern.length; i += 1) {
    const ch = pattern[i];
    if (ch === '*') {
      if (pattern[i + 1] === '*' && pattern[i + 2] === '/') {
        out += '(?:.+/)?';
        i += 2;
      } else if (pattern[i + 1] === '*') {
        out += '.*';
        i += 1;
      } else {
        out += '[^/]*';
      }
    } else if (ch === '?') {
      out += '[^/]';
    } else if ('\\^$.|+()[]{}'.includes(ch)) {
      out += '\\' + ch;
    } else {
      out += ch;
    }
  }
  return new RegExp(out + '$');
}

function compilePatterns(patterns) {
  return (patterns || []).map((p) => globToRegex(p));
}

function matchesAny(relPath, regexList) {
  return regexList.some((re) => re.test(relPath));
}

function safeDecode(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    // Keep malformed percent sequences literal for accurate error reporting.
    return text;
  }
}

function githubHeadingSlug(heading, counts) {
  const plain = heading
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[*_~]/g, '')
    .trim()
    .toLowerCase();
  const base = plain.replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/ /g, '-');
  if (!counts) return base;
  const seen = counts.get(base) || 0;
  counts.set(base, seen + 1);
  return seen > 0 ? `${base}-${seen}` : base;
}

function extractHeadingSlugs(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const lines = raw.split(/\r?\n/);
  const slugs = new Set();
  const counts = new Map();
  let fenceChar = '';
  for (const line of lines) {
    const fm = line.match(/^\s*(`{3,}|~{3,})/);
    if (fm) {
      if (!fenceChar) fenceChar = fm[1][0];
      else if (fm[1][0] === fenceChar) fenceChar = '';
      continue;
    }
    if (fenceChar) continue;
    const hm = line.match(/^#{1,6}\s+(.+?)(?:\s+#+\s*)?$/);
    if (hm) slugs.add(githubHeadingSlug(hm[1], counts));
  }
  return slugs;
}

function stripInlineCode(line) {
  return line.replace(/(`+)[^`]*\1/g, '');
}

function collectLineLinks(line) {
  const links = [];
  const cleaned = stripInlineCode(line);
  const re = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  for (const m of cleaned.matchAll(re)) {
    const target = m[1];
    if (/^(?:https?:|mailto:|file:|data:|tel:)/i.test(target)) continue;
    if (/^<[^>]*>$/.test(target)) continue;
    links.push(target);
  }
  return links;
}

function checkFileLinks(protoDir, rel, slugCache, errors) {
  const abs = path.join(protoDir, rel);
  const lines = fs.readFileSync(abs, 'utf8').split(/\r?\n/);
  let fenceChar = '';
  for (let idx = 0; idx < lines.length; idx += 1) {
    const line = lines[idx];
    const fm = line.match(/^\s*(`{3,}|~{3,})/);
    if (fm) {
      if (!fenceChar) fenceChar = fm[1][0];
      else if (fm[1][0] === fenceChar) fenceChar = '';
      continue;
    }
    if (fenceChar) continue;
    for (const target of collectLineLinks(line)) {
      validateLinkTarget({ abs, rel, lineNum: idx + 1, target }, slugCache, errors);
    }
  }
}

function validateLinkTarget(ctx, slugCache, errors) {
  const hashIdx = ctx.target.indexOf('#');
  const filePart = hashIdx === -1 ? ctx.target : ctx.target.slice(0, hashIdx);
  const anchorPart = hashIdx === -1 ? '' : ctx.target.slice(hashIdx + 1);
  const targetAbs = filePart
    ? path.resolve(path.dirname(ctx.abs), safeDecode(filePart))
    : ctx.abs;
  if (!fs.existsSync(targetAbs)) {
    errors.push({ type: 'missing-file', file: ctx.rel, line: ctx.lineNum, target: ctx.target });
    return;
  }
  if (!anchorPart || !/\.md$/i.test(targetAbs) || !fs.statSync(targetAbs).isFile()) return;
  let slugs = slugCache.get(targetAbs);
  if (!slugs) {
    slugs = extractHeadingSlugs(targetAbs);
    slugCache.set(targetAbs, slugs);
  }
  const decodedAnchor = safeDecode(anchorPart).toLowerCase();
  if (!slugs.has(decodedAnchor)) {
    errors.push({
      type: 'missing-anchor',
      file: ctx.rel,
      line: ctx.lineNum,
      target: ctx.target,
      anchor: decodedAnchor,
    });
  }
}

function countWords(filePath) {
  const text = fs.readFileSync(filePath, 'utf8').trim();
  return text ? text.split(/\s+/).length : 0;
}

function checkWordBudgets(protoDir, registry, errors) {
  const cfg = registry.wordBudgetPerBundle;
  if (!cfg || !cfg.engines) return { limit: null, bundles: [], maxObserved: 0 };
  const limit = Number(cfg.maxAlwaysLoadedWords || 0);
  const lawAbs = path.join(protoDir, cfg.lawFile);
  const lawWords = fs.existsSync(lawAbs) ? countWords(lawAbs) : null;
  if (lawWords === null) {
    errors.push({ type: 'missing-budget-file', file: cfg.lawFile });
    return { limit, bundles: [], maxObserved: 0 };
  }
  const bundles = [];
  let maxObserved = 0;
  for (const [engine, entry] of Object.entries(cfg.engines)) {
    maxObserved = checkEngineBundles({ protoDir, engine, entry, cfg, lawWords, limit }, bundles, errors, maxObserved);
  }
  return { limit, maxObserved, bundles };
}

function checkEngineBundles(ctx, bundles, errors, maxObserved) {
  const eng8Abs = path.join(ctx.protoDir, ctx.entry.engine8);
  if (!fs.existsSync(eng8Abs)) {
    errors.push({ type: 'missing-budget-file', engine: ctx.engine, file: ctx.entry.engine8 });
    return maxObserved;
  }
  const eng8Words = countWords(eng8Abs);
  for (const node of ctx.cfg.baseNodes || []) {
    const roleRel = path.posix.join(ctx.entry.rolesDir, `${node}.md`);
    const roleAbs = path.join(ctx.protoDir, roleRel);
    if (!fs.existsSync(roleAbs)) {
      errors.push({ type: 'missing-budget-file', engine: ctx.engine, node, file: roleRel });
      continue;
    }
    const words = ctx.lawWords + eng8Words + countWords(roleAbs);
    if (words > maxObserved) maxObserved = words;
    bundles.push({ engine: ctx.engine, node, words, limit: ctx.limit, ok: words <= ctx.limit });
    if (words > ctx.limit) {
      errors.push({ type: 'word-budget-exceeded', engine: ctx.engine, node, words, limit: ctx.limit });
    }
  }
  return maxObserved;
}

function classifyFiles(files, audiences, errors) {
  const counts = {};
  const compiled = audiences.map((a) => {
    counts[a.id] = 0;
    return { id: a.id, inc: compilePatterns(a.include), exc: compilePatterns(a.exclude) };
  });
  for (const rel of files) {
    const matched = compiled
      .filter((a) => matchesAny(rel, a.inc) && !matchesAny(rel, a.exc))
      .map((a) => a.id);
    if (matched.length === 0) errors.push({ type: 'unclassified', file: rel });
    else if (matched.length > 1) errors.push({ type: 'ambiguous', file: rel, audiences: matched });
    else counts[matched[0]] += 1;
  }
  return counts;
}

function listTrackedMarkdown(protoDir) {
  return gitOut(protoDir, 'ls-files', '-z', '*.md')
    .split('\0')
    .map((f) => f.replace(/\\/g, '/'))
    .filter((f) => f && fs.existsSync(path.join(protoDir, f)));
}

function checkDocAudiences(protoDir) {
  const regPath = path.join(protoDir, REGISTRY_FILE);
  const registry = JSON.parse(fs.readFileSync(regPath, 'utf8'));
  const errors = [];
  if (registry.schemaVersion !== 1 || !Array.isArray(registry.audiences) || registry.audiences.length !== 6) {
    errors.push({ type: 'invalid-registry', file: REGISTRY_FILE });
  }
  const files = listTrackedMarkdown(protoDir);
  const counts = classifyFiles(files, registry.audiences || [], errors);
  const slugCache = new Map();
  for (const rel of files) checkFileLinks(protoDir, rel, slugCache, errors);
  const wordBudget = checkWordBudgets(protoDir, registry, errors);
  return { ok: errors.length === 0, totalFiles: files.length, counts, wordBudget, errors };
}

function resolveTestTmpBase() {
  const cand = process.env.FORMA_TEST_TMP;
  if (cand) {
    try {
      const abs = path.resolve(cand);
      fs.mkdirSync(abs, { recursive: true });
      fs.accessSync(abs, fs.constants.W_OK);
      return abs;
    } catch {
      // Fall through to os.tmpdir() when FORMA_TEST_TMP is not writable.
    }
  }
  return os.tmpdir();
}

function makeFixtureRepo(baseDir, files) {
  const dir = fs.mkdtempSync(path.join(baseDir, 'doc-aud-'));
  const init = gitRun(dir, 'init', '-q');
  assert.equal(init.code, 0, init.out);
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(dir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, typeof content === 'string' ? content : JSON.stringify(content, null, 2), 'utf8');
  }
  const add = gitRun(dir, 'add', '-A');
  assert.equal(add.code, 0, add.out);
  return dir;
}

function baseTestRegistry(extra) {
  return {
    schemaVersion: 1,
    precedence: ['agent-runtime', 'operator-current', 'operator-example', 'maintainer-architecture', 'maintainer-verification', 'public-product'],
    audiences: [
      { id: 'agent-runtime', include: ['runtime/**/*.md'], exclude: [] },
      { id: 'operator-current', include: ['manual/**/*.md'], exclude: [] },
      { id: 'operator-example', include: ['examples/**/*.md'], exclude: [] },
      { id: 'maintainer-architecture', include: ['arch/**/*.md'], exclude: [] },
      { id: 'maintainer-verification', include: ['verify/**/*.md'], exclude: [] },
      { id: 'public-product', include: ['README.md'], exclude: [] },
    ],
    ...extra,
  };
}

function runSelfTest() {
  const tmpBase = resolveTestTmpBase();
  const created = [];
  const reg = baseTestRegistry();
  const cyrTitle = '\u041c\u0430\u0440\u0448\u0440\u0443\u0442 \u0438 \u0440\u043e\u043b\u0438';
  const cyrSlug = '\u043c\u0430\u0440\u0448\u0440\u0443\u0442-\u0438-\u0440\u043e\u043b\u0438';
  try {
    const unclass = makeFixtureRepo(tmpBase, { 'docs-audiences.json': reg, 'stray.md': '# Stray\n' });
    created.push(unclass);
    assert.deepEqual(checkDocAudiences(unclass).errors.map((e) => e.type), ['unclassified']);

    const badLink = makeFixtureRepo(tmpBase, { 'docs-audiences.json': reg, 'README.md': '# Hi\n[x](missing.md)\n' });
    created.push(badLink);
    assert.deepEqual(checkDocAudiences(badLink).errors.map((e) => e.type), ['missing-file']);

    const badAnchor = makeFixtureRepo(tmpBase, { 'docs-audiences.json': reg, 'README.md': '# Hi\n[x](#nope)\n' });
    created.push(badAnchor);
    assert.deepEqual(checkDocAudiences(badAnchor).errors.map((e) => e.type), ['missing-anchor']);

    const valid = makeFixtureRepo(tmpBase, {
      'docs-audiences.json': baseTestRegistry({
        wordBudgetPerBundle: {
          maxAlwaysLoadedWords: 20,
          lawFile: 'runtime/AGENTS.md',
          baseNodes: ['intent'],
          engines: { claude: { engine8: 'runtime/claude-8.md', rolesDir: 'runtime' } },
        },
      }),
      'README.md': `[ok](manual/guide.md#${cyrSlug}) [dup](manual/guide.md#${cyrSlug}-1) [skip](<placeholder>)\n`,
      'runtime/AGENTS.md': 'one two three\n',
      'runtime/claude-8.md': 'four five\n',
      'runtime/intent.md': 'six seven\n',
      'manual/guide.md': `## ${cyrTitle}\n\n## ${cyrTitle}\n`,
    });
    created.push(valid);
    const okRes = checkDocAudiences(valid);
    assert.equal(okRes.ok, true, JSON.stringify(okRes.errors));
    assert.equal(okRes.wordBudget.maxObserved, 7);

    const overBudget = makeFixtureRepo(tmpBase, {
      'docs-audiences.json': baseTestRegistry({
        wordBudgetPerBundle: {
          maxAlwaysLoadedWords: 4,
          lawFile: 'runtime/AGENTS.md',
          baseNodes: ['intent'],
          engines: { claude: { engine8: 'runtime/claude-8.md', rolesDir: 'runtime' } },
        },
      }),
      'runtime/AGENTS.md': 'one two three\n',
      'runtime/claude-8.md': 'four five\n',
      'runtime/intent.md': 'six seven\n',
    });
    created.push(overBudget);
    assert.deepEqual(checkDocAudiences(overBudget).errors.map((e) => e.type), ['word-budget-exceeded']);
  } finally {
    for (const dir of created) fs.rmSync(dir, { recursive: true, force: true });
  }
  console.log('doc-audiences self-test: PASS (5 cases)');
}

function formatError(err) {
  if (err.type === 'unclassified') return `unclassified: ${err.file}`;
  if (err.type === 'ambiguous') return `ambiguous: ${err.file} -> ${err.audiences.join(', ')}`;
  if (err.type === 'missing-file') return `${err.file}:${err.line} broken file link: ${err.target}`;
  if (err.type === 'missing-anchor') return `${err.file}:${err.line} broken anchor #${err.anchor} in ${err.target}`;
  if (err.type === 'word-budget-exceeded') return `word-budget: ${err.engine}/${err.node} = ${err.words} > ${err.limit}`;
  return JSON.stringify(err);
}

function printHuman(res) {
  const countsStr = Object.entries(res.counts).map(([k, v]) => `${k}=${v}`).join(', ');
  const wb = res.wordBudget;
  const wbStr = wb.limit ? `word-budget max ${wb.maxObserved}/${wb.limit}` : 'word-budget n/a';
  if (res.ok) {
    console.log(`doc-audiences: OK (${res.totalFiles} files: ${countsStr}; ${wbStr})`);
    return;
  }
  console.error(`doc-audiences: FAIL (${res.errors.length} issue(s))`);
  for (const err of res.errors.slice(0, 50)) console.error(`  ${formatError(err)}`);
}

function printHelp() {
  console.log('Usage: node scripts/check-doc-audiences.cjs [--json] [--self-test] [--root <dir>] [--help]');
}

function main() {
  const argv = process.argv.slice(2);
  const allowed = new Set(['--json', '--self-test', '--help', '-h', '--root']);
  for (let i = 0; i < argv.length; i += 1) {
    if (!allowed.has(argv[i])) {
      console.error(`Unknown option: ${argv[i]}`);
      process.exit(1);
    }
    if (argv[i] === '--root') i += 1;
  }
  if (argv.includes('--help') || argv.includes('-h')) {
    printHelp();
    return;
  }
  if (argv.includes('--self-test')) {
    runSelfTest();
    return;
  }
  const rootIdx = argv.indexOf('--root');
  const protoDir = rootIdx !== -1 && argv[rootIdx + 1]
    ? path.resolve(argv[rootIdx + 1])
    : path.resolve(__dirname, '..');
  const res = checkDocAudiences(protoDir);
  if (argv.includes('--json')) console.log(JSON.stringify(res, null, 2));
  else printHuman(res);
  if (!res.ok) process.exit(1);
}

if (require.main === module) main();
module.exports = { checkDocAudiences, githubHeadingSlug, extractHeadingSlugs, formatError };
