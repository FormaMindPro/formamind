'use strict';

// Root hygiene check: catches stray runner/tool junk directories in repository root
// (scratch/, cards/, venv-*/, .cache/, .mypy_cache/, .ruff_cache/, .pytest_cache/, .pnpm-store/, tmp/, temp/)
// and parasitic nested .forma/**/.forma/ cache directories created by relative cwd bugs.
// Card scratch/work files belong in project/cards/card-NNN/work/; tool caches belong in their subproject.
// CLI: node .forma/board/checks/root-clean.cjs [--fix] [--root DIR] [--selftest]

const fs = require('fs');
const path = require('path');

const FORBIDDEN_ROOT_DIRS = [
  { re: /^cards$/i, hint: 'move materials into project/cards/card-NNN/', autoClean: false },
  { re: /^scratch$/i, hint: 'use project/cards/card-NNN/work/ per card', autoClean: true },
  { re: /^(?:\.?venv[-_].+|venv)$/i, hint: 'keep virtualenvs inside subproject (e.g. project/soft/.venv)', autoClean: true },
  { re: /^\.cache$/i, hint: 'keep build caches inside project/cards/card-NNN/work/ or subproject', autoClean: true },
  { re: /^\.(?:mypy_cache|ruff_cache|pytest_cache)$/i, hint: 'run Python linters inside project/soft/ instead of root', autoClean: true },
  { re: /^\.pnpm-store$/i, hint: 'keep pnpm store outside repo root or inside subproject', autoClean: true },
  { re: /^(?:tmp|temp)$/i, hint: 'use project/cards/card-NNN/work/ or OS temp dir', autoClean: true },
];

const NESTED_FORMA_SKIP_DIRS = new Set(['protocol', 'node_modules', '.git']);

function scanRoot(root) {
  const hits = [];
  let entries = [];
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch {
    return hits;
  }
  for (const e of entries) {
    if (!e.isDirectory()) continue;
    for (const rule of FORBIDDEN_ROOT_DIRS) {
      if (rule.re.test(e.name)) {
        hits.push({ name: e.name, hint: rule.hint, autoClean: rule.autoClean });
        break;
      }
    }
  }
  return hits;
}

function scanNestedForma(root) {
  const formaRoot = path.join(root, '.forma');
  const hits = [];
  if (!fs.existsSync(formaRoot)) return hits;

  function walk(dir) {
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (!e.isDirectory()) continue;
      if (e.name === '.forma') {
        const abs = path.join(dir, e.name);
        const rel = path.relative(root, abs).split(path.sep).join('/');
        hits.push({
          name: rel,
          abs,
          hint: 'remove parasitic nested .forma/ cache directory',
          autoClean: true,
        });
        // Do not descend into an already flagged parasitic .forma/ subtree.
        continue;
      }
      if (NESTED_FORMA_SKIP_DIRS.has(e.name)) continue;
      walk(path.join(dir, e.name));
    }
  }

  walk(formaRoot);
  hits.sort((a, b) => a.name.localeCompare(b.name));
  return hits;
}

function cleanNestedForma(root) {
  const hits = scanNestedForma(root);
  const cleaned = [];
  for (const h of hits) {
    try {
      fs.rmSync(h.abs, { recursive: true, force: true });
      cleaned.push(h.name);
    } catch {
      // leave to check failure reporting
    }
  }
  return cleaned;
}

function run({ root }) {
  const rootFindings = scanRoot(root).map((h) => `${h.name}/: stray root directory (${h.hint})`);
  const nestedFindings = scanNestedForma(root).map((h) => `${h.name}/: nested .forma directory (${h.hint})`);
  return [...rootFindings, ...nestedFindings];
}

function runSelftest() {
  const assert = require('assert');
  const os = require('os');
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
    ? process.env.FORMA_TEST_TMP
    : os.tmpdir();
  const tmpRoot = fs.mkdtempSync(path.join(base, 'root-clean-selftest-'));
  try {
    const parasitic = path.join(tmpRoot, '.forma', 'dashboard', '.forma', 'dashboard', '.cache');
    fs.mkdirSync(parasitic, { recursive: true });
    fs.writeFileSync(path.join(parasitic, 'usage.json'), '{}', 'utf8');
    // Protocol clone subtree must be ignored.
    const protoFixture = path.join(tmpRoot, '.forma', 'protocol', 'test', '.forma');
    fs.mkdirSync(protoFixture, { recursive: true });

    const found = scanNestedForma(tmpRoot);
    assert.strictEqual(found.length, 1, `expected 1 nested hit, got ${found.length}`);
    assert.strictEqual(found[0].name, '.forma/dashboard/.forma');

    const findingsBefore = run({ root: tmpRoot });
    assert.strictEqual(findingsBefore.length, 1);
    assert.ok(findingsBefore[0].includes('.forma/dashboard/.forma/'));

    const cleaned = cleanNestedForma(tmpRoot);
    assert.deepStrictEqual(cleaned, ['.forma/dashboard/.forma']);
    assert.strictEqual(fs.existsSync(path.join(tmpRoot, '.forma', 'dashboard', '.forma')), false);
    assert.strictEqual(fs.existsSync(protoFixture), true, 'protocol clone must stay untouched');
    assert.deepStrictEqual(run({ root: tmpRoot }), []);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
  console.log('root-clean selftest: ok');
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  if (argv.includes('--selftest')) {
    runSelftest();
    process.exit(0);
  }
  const fix = argv.includes('--fix');
  const rootIdx = argv.indexOf('--root');
  const root = rootIdx >= 0 && argv[rootIdx + 1] ? path.resolve(argv[rootIdx + 1]) : process.cwd();
  if (fix) {
    const hits = scanRoot(root);
    for (const h of hits) {
      if (!h.autoClean) {
        console.log(`SKIP (manual move needed): ${h.name}/ (${h.hint})`);
        continue;
      }
      fs.rmSync(path.join(root, h.name), { recursive: true, force: true });
      console.log(`CLEANED: ${h.name}/`);
    }
    const nested = scanNestedForma(root);
    for (const h of nested) {
      fs.rmSync(h.abs, { recursive: true, force: true });
      console.log(`CLEANED: ${h.name}/`);
    }
  }
  const remaining = run({ root });
  if (remaining.length) {
    for (const p of remaining) console.error('FAIL:', p);
    process.exit(1);
  }
  console.log('root-clean: 0 findings');
}

module.exports = { id: 'root-clean', since: null, run, scanRoot, scanNestedForma, cleanNestedForma };
