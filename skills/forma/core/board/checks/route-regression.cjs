'use strict';

// Backward-compatible re-export of route-regression-gate.cjs (renamed to avoid colliding with board/route-regression.cjs).
const target = require('./route-regression-gate.cjs');
module.exports = { since: target.since, run: target.run };
