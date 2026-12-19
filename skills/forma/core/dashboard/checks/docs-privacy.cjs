#!/usr/bin/env node
'use strict';

// Thin re-export of the canonical board docs-privacy check (Prohibitions 15 & 17).
// Usage: node .forma/dashboard/checks/docs-privacy.cjs [--root DIR]

const path = require('path');
const check = require('../../board/checks/docs-privacy.cjs');

if (require.main === module) {
  const argv = process.argv.slice(2);
  const idx = argv.indexOf('--root');
  const root = idx >= 0 ? path.resolve(argv[idx + 1]) : process.cwd();
  const problems = check.run({ root });
  if (problems.length) {
    for (const p of problems) console.error('FAIL:', p);
    console.error(`docs-privacy: ${problems.length} finding(s)`);
    process.exit(1);
  }
  console.log('docs-privacy: 0 findings (project/docs & .forma/manual clean)');
}

module.exports = { since: check.since, run: check.run };
