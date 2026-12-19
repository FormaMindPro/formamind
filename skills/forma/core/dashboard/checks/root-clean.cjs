'use strict';

// Thin re-export of the canonical board root-clean check.
// CLI: node .forma/dashboard/checks/root-clean.cjs

const check = require('../../board/checks/root-clean.cjs');

if (require.main === module) {
  const problems = check.run({ root: process.cwd() });
  if (problems.length) {
    for (const p of problems) console.error('FAIL:', p);
    process.exit(1);
  }
  console.log('root-clean: 0 findings');
}

module.exports = { since: check.since, run: check.run };
