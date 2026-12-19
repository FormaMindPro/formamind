#!/usr/bin/env node
'use strict';

/**
 * Thin delegate to core/rules/unlock-delete.cjs (ZCode zone).
 * Marker stays in .zcode/.state/.delete-unlock with replay-safe turn ledger.
 * ASCII only (prohibition 19). Zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');

function loadCore(start) {
  const base = start ? path.resolve(String(start)) : process.cwd();
  const candidates = [
    path.join(base, '.forma', 'rules', 'unlock-delete.cjs'),
    path.resolve(__dirname, '../../.forma/rules/unlock-delete.cjs'),
    path.resolve(__dirname, '../../../core/rules/unlock-delete.cjs'),
    path.resolve(process.cwd(), '.forma/rules/unlock-delete.cjs'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return require(p);
  }
  return null;
}

const core = loadCore(__dirname);

function main() {
  if (process.argv.includes('--selftest')) {
    if (!core) { process.stderr.write('unlock-delete: core rule unavailable\n'); process.exit(1); }
    core.selftest();
    return;
  }
  let payload;
  try {
    payload = JSON.parse(fs.readFileSync(0, 'utf8'));
  } catch {
    return;
  }
  const start = payload.cwd
    || (Array.isArray(payload.workspacePaths) && payload.workspacePaths[0])
    || process.env.ZCODE_PROJECT_DIR
    || process.cwd();
  const rule = core || loadCore(start);
  if (!rule) {
    process.stderr.write('unlock-delete: the rulebook is unavailable, nothing was lifted\n');
    return;
  }
  try {
    rule.evaluate(payload, { engine: 'zcode', root: start });
  } catch (error) {
    process.stderr.write('unlock-delete: the rulebook is unavailable, nothing was lifted: ' + error.message + '\n');
  }
}

module.exports = {
  matchesPhrase: (text) => (core ? core.matchesPhrase(text) : false),
  evaluate: (payload, opts) => (core ? core.evaluate(payload, { engine: 'zcode', ...(opts || {}) }) : { unlocked: false, injectSteps: [] }),
};

if (require.main === module) main();
