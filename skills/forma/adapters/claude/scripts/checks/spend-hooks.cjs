'use strict';

// The spend wiring of the Claude Code engine: the SubagentStop hook writes the call ledger and the
// SessionEnd hook settles the card session spend. The focused test of both events (and of the script
// paths they name) runs through the shared temp-file runner - the same way the other adapter checks
// run their conformance tests.

const { runTestFile } = require('../../../.forma/dashboard/lib/checks.cjs');

const TEST_REL = '.claude/scripts/test-spend-hooks.cjs';

function run({ root }) {
  const bad = runTestFile(root, TEST_REL);
  return bad ? [TEST_REL + ': ' + bad] : [];
}

module.exports = { id: 'spend-hooks', since: null, run };
