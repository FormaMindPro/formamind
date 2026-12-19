#!/usr/bin/env node
'use strict';

/**
 * gen-roles.cjs - DSH role catalog wrapper delegating to core/verify/gen-adapter-roles.cjs.
 *
 * Preserves CLI compatibility:
 *   node .dsh/scripts/gen-roles.cjs [--check|--apply] [--print-paths] [--from-claude]
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');

function loadUnified() {
  const candidates = [
    path.join(ROOT, '.forma', 'verify', 'gen-adapter-roles.cjs'),
    path.join(ROOT, '.forma', 'protocol', 'skills', 'forma', 'core', 'verify', 'gen-adapter-roles.cjs'),
    path.resolve(__dirname, '..', '..', '..', 'core', 'verify', 'gen-adapter-roles.cjs'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return require(c);
  }
  throw new Error('gen-roles: missing unified generator gen-adapter-roles.cjs');
}

function main(argv) {
  const gen = loadUnified();
  const check = argv.includes('--check');
  const printPaths = argv.includes('--print-paths');
  const args = [
    check ? '--check' : '--apply',
    '--adapter', 'dsh',
    '--target', 'project',
    '--root', ROOT,
  ];
  if (printPaths) args.push('--print-paths');
  return gen.main(args);
}

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}

module.exports = { main, loadUnified };
