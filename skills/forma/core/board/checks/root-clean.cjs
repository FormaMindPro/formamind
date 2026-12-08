'use strict';

// Root hygiene check: catches stray runner/tool junk directories in repository root
// (scratch/, cards/, venv-*/, .cache/, .mypy_cache/, .ruff_cache/, .pytest_cache/, .pnpm-store/, tmp/, temp/).
// Card scratch/work files belong in project/cards/card-NNN/work/; tool caches belong in their subproject.
// CLI: node .forma/board/checks/root-clean.cjs [--fix]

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

function run({ root }) {
  return scanRoot(root).map((h) => `${h.name}/: stray root directory (${h.hint})`);
}

if (require.main === module) {
  const fix = process.argv.includes('--fix');
  const root = process.cwd();
  const hits = scanRoot(root);
  if (fix) {
    for (const h of hits) {
      if (!h.autoClean) {
        console.log(`SKIP (manual move needed): ${h.name}/ (${h.hint})`);
        continue;
      }
      fs.rmSync(path.join(root, h.name), { recursive: true, force: true });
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

module.exports = { id: 'root-clean', since: null, run };
