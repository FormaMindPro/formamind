#!/usr/bin/env node
'use strict';

/**
 * gen-roles.cjs - Qoder role catalog wrapper delegating to core/verify/gen-adapter-roles.cjs.
 *
 * Preserves CLI compatibility:
 *   node .qoder/engine/scripts/gen-roles.cjs [--check|--apply] [--print-paths]
 */

const fs = require('node:fs');
const path = require('node:path');

function findRoot(start) {
  let dir = path.resolve(start);
  for (;;) {
    if (fs.existsSync(path.join(dir, 'AGENTS.md'))) return dir;
    const up = path.dirname(dir);
    if (up === dir) return path.resolve(start);
    dir = up;
  }
}

function loadUnified(root) {
  const candidates = [
    path.join(root, '.forma', 'verify', 'gen-adapter-roles.cjs'),
    path.join(root, '.forma', 'protocol', 'skills', 'forma', 'core', 'verify', 'gen-adapter-roles.cjs'),
    path.resolve(__dirname, '..', '..', '..', 'core', 'verify', 'gen-adapter-roles.cjs'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return require(c);
  }
  throw new Error('gen-roles: missing unified generator gen-adapter-roles.cjs');
}

function main(argv) {
  const root = findRoot(process.cwd());
  const gen = loadUnified(root);
  const check = argv.includes('--check');
  const printPaths = argv.includes('--print-paths');
  const args = [
    check ? '--check' : '--apply',
    '--adapter', 'qoder',
    '--target', 'project',
    '--root', root,
  ];
  if (printPaths) args.push('--print-paths');
  return gen.main(args);
}

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}

module.exports = { main, loadUnified };
