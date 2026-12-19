'use strict';

// Backward-compatible re-export of ready-selftest.cjs (renamed to avoid colliding with board/check-ready.cjs).
const target = require('./ready-selftest.cjs');
module.exports = { since: target.since, run: target.run };
