'use strict';

// Root hygiene check: catches stray runner/tool junk directories in repository root
// (scratch/, cards/, venv-*/, .cache/, .mypy_cache/, .ruff_cache/, .pytest_cache/, .pnpm-store/, tmp/, temp/).
// Card scratch/work files belong in project/cards/card-NNN/work/; tool caches belong in their subproject.

const fs = require('fs');

const FORBIDDEN_ROOT_DIRS = [
  { re: /^cards$/i, hint: 'move materials into project/cards/card-NNN/' },
  { re: /^scratch$/i, hint: 'use project/cards/card-NNN/work/ per card' },
  { re: /^(?:\.?venv[-_].+|venv)$/i, hint: 'keep virtualenvs inside subproject (e.g. project/soft/.venv)' },
  { re: /^\.cache$/i, hint: 'keep build caches inside project/cards/card-NNN/work/ or subproject' },
  { re: /^\.(?:mypy_cache|ruff_cache|pytest_cache)$/i, hint: 'run Python linters inside project/soft/ instead of root' },
  { re: /^\.pnpm-store$/i, hint: 'keep pnpm store outside repo root or inside subproject' },
  { re: /^(?:tmp|temp)$/i, hint: 'use project/cards/card-NNN/work/ or OS temp dir' },
];

function run({ root }) {
  const problems = [];
  let entries = [];
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch {
    return problems;
  }
  for (const e of entries) {
    if (!e.isDirectory()) continue;
    for (const rule of FORBIDDEN_ROOT_DIRS) {
      if (rule.re.test(e.name)) {
        problems.push(`${e.name}/: stray root directory (${rule.hint})`);
        break;
      }
    }
  }
  return problems;
}

if (require.main === module) {
  const problems = run({ root: process.cwd() });
  if (problems.length) {
    for (const p of problems) console.error('FAIL:', p);
    process.exit(1);
  }
  console.log('root-clean: 0 findings');
}

module.exports = { id: 'root-clean', since: null, run };
