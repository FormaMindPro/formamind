'use strict';

// Route regression (AGENTS.md section 2) as a board check: it runs the sandbox .forma/board/route-regression.cjs
// (a Spec->Kit->Run imitation + tamper probes) in the common check-board / sync-engines --check pass.
// Renamed from checks/route-regression.cjs to avoid colliding with .forma/board/route-regression.cjs.

const i18n = require('../../i18n/index.cjs');
const { runTestFile } = require('../../dashboard/lib/checks.cjs');

const SCRIPT = '.forma/board/route-regression.cjs';

function run({ root }) {
  const failure = runTestFile(root, SCRIPT);
  return failure ? [failure + i18n.message('board.route-regression.suffix', null, 'ru')] : [];
}

module.exports = { id: 'route-regression-gate', since: null, run };
