#!/usr/bin/env node
'use strict';

/**
 * Thin delegate to core/rules/lint-agent-keys.cjs (DSH zone).
 * ASCII only (prohibition 19). Zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');

function loadCore() {
  const candidates = [
    path.resolve(__dirname, '../../.forma/rules/lint-agent-keys.cjs'),
    path.resolve(__dirname, '../../../core/rules/lint-agent-keys.cjs'),
    path.resolve(process.cwd(), '.forma/rules/lint-agent-keys.cjs'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return require(p);
  }
  throw new Error('core/rules/lint-agent-keys.cjs not found');
}

const core = loadCore();
const ROOT = path.resolve(__dirname, '..', '..');
const profile = core.getProfile('dsh');

function main(argv) {
  const args = Array.isArray(argv) ? argv : process.argv.slice(2);
  return core.run({
    zone: 'dsh',
    root: ROOT,
    dir: args[0] ? path.resolve(args[0]) : undefined,
  });
}

module.exports = { main, KEYS: profile.keys };

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}
