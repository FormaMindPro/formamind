#!/usr/bin/env node
'use strict';

/**
 * Thin delegate to core/rules/unlock-delete.cjs (Qoder zone).
 * ASCII only (prohibition 19). Zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');

function loadCore() {
  const candidates = [
    path.resolve(__dirname, '../../../.forma/rules/unlock-delete.cjs'),
    path.resolve(__dirname, '../../../core/rules/unlock-delete.cjs'),
    path.resolve(process.cwd(), '.forma/rules/unlock-delete.cjs'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return require(p);
  }
  return null;
}

const core = loadCore();

function main() {
  if (process.argv.includes('--selftest')) {
    if (!core) { process.stderr.write('unlock-delete: core rule unavailable\n'); process.exit(1); }
    core.selftest();
    return;
  }
  let raw = '';
  try { raw = fs.readFileSync(0, 'utf8'); } catch { return; }
  if (!String(raw).trim()) return;
  let input = {};
  try { input = JSON.parse(raw); } catch { return; }
  if (!core) {
    process.stderr.write('[sled] unlock-delete: the rulebook is unavailable, nothing was lifted\n');
    return;
  }
  try {
    core.evaluate(input, { engine: 'qoder', root: input.cwd || process.cwd() });
  } catch (err) {
    process.stderr.write('[sled] unlock-delete: the rulebook is unavailable, nothing was lifted: ' + err.message + '\n');
  }
}

module.exports = {
  matchesPhrase: (text) => (core ? core.matchesPhrase(text) : false),
};

if (require.main === module) main();
