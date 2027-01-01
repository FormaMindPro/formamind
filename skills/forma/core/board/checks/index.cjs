'use strict';

// Registry of the board checks - part of the core, one for all engines. One check - one file next door: `{ id, since, run(ctx) }`
// (the form - `.forma/dashboard/lib/checks.cjs`). A new check - a new file and one line here; the order of lines - the order of findings.
// Check helpers live in `support/`. The registry is run by `.forma/board/check-board.cjs`.

const fs = require('node:fs');
const path = require('node:path');
const briefFreeze = require('./guard-brief-freeze.cjs');

const guardBriefFreeze = {
  id: 'guard-brief-freeze',
  since: null,
  run(ctx = {}) {
    const root = ctx.root || process.cwd();
    if (!fs.existsSync(path.join(root, 'project', 'brief'))) return [];
    let staged = Array.isArray(ctx.staged) ? ctx.staged : null;
    if (!staged) {
      if (!fs.existsSync(path.join(root, '.git'))) return [];
      try { staged = briefFreeze.stagedFromGit(root); } catch { return []; }
    }
    const res = briefFreeze.runBriefFreeze({ root, staged });
    if (res.ready) return [];
    return res.lines.filter((l) => l.status === 'red').map((l) => 'guard-brief-freeze: ' + l.fact);
  },
};

const SELFTEST_CHECKS = new Set([
  'ready-selftest',
  'plumb-name-gate',
  'route-regression-gate',
  'law-external-exits',
]);

const CHECKS = [
  require('./epics.cjs'),
  require('./board-steward.cjs'),
  require('./board-links.cjs'),
  require('./route-labels.cjs'),
  require('./route0-clean-close.cjs'),
  require('./route-stage.cjs'),
  require('./route-executor.cjs'),
  require('./run-model-override.cjs'),
  require('./status-values.cjs'),
  require('./card-materials.cjs'),
  require('./spend-language.cjs'),
  require('./key-language.cjs'),
  require('./names.cjs'),
  require('./core-closing.cjs'),
  require('./queue-digest.cjs'),
  require('./attempt-parses.cjs'),
  require('./attempt-format.cjs'),
  require('./agent-id.cjs'),
  require('./engine-tag.cjs'),
  require('./ledger-parity.cjs'),
  require('./budget-stop.cjs'),
  require('./human-row-trace.cjs'),
  require('./route-regression-gate.cjs'),
  require('./ready-selftest.cjs'),
  require('./check-english-code.cjs'),
  require('./duplicate-number.cjs'),
  require('./changelog-sync.cjs'),
  require('./law-thresholds-declared.cjs'),
  require('./law-external-exits.cjs'),
  require('./law-push-verify-rule.cjs'),
  require('./check-register.cjs'),
  require('./kit-completeness-gate.cjs'),
  require('./kit-diff-gate.cjs'),
  require('./kit-role-delta.cjs'),
  require('./role-quality-gate.cjs'),
  require('./plumb-reading.cjs'),
  require('./plumb-name-gate.cjs'),
  require('./graph-refs.cjs'),
  guardBriefFreeze,
  require('./docs-privacy.cjs'),
  require('./root-clean.cjs'),
  require('./goal-status-header.cjs'),
  require('./forma-tree-sync.cjs'),
];

Object.defineProperty(CHECKS, 'SELFTEST_CHECKS', {
  value: SELFTEST_CHECKS,
  enumerable: false,
});

module.exports = CHECKS;
