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
  // Autonomous DSH zone: if no external canon (.forma/protocol or .claude/agents) exists,
  // verify the shipped .dsh/agents catalog is present and exit 0.
  const hasExternalCanon = [
    path.join(ROOT, '.forma', 'protocol', 'skills', 'forma', 'core', 'agents-canon'),
    path.join(ROOT, 'skills', 'forma', 'core', 'agents-canon'),
    path.join(ROOT, '.claude', 'agents'),
  ].some((d) => fs.existsSync(d));
  if (check && !printPaths && !hasExternalCanon && fs.existsSync(path.join(ROOT, '.dsh', 'agents', 'intent.md'))) {
    console.log('OK project/dsh: autonomous role catalog intact');
    return 0;
  }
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
