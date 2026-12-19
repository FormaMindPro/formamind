#!/usr/bin/env node
'use strict';

/**
 * Thin proxy to core/verify/guard-matrix.cjs (.forma/verify/guard-matrix.cjs).
 * Kept so adapter-conformance.cjs and .claude/scripts/checks/index.cjs keep working.
 * ASCII only (prohibition 19). Zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');

const target = [
  path.resolve(__dirname, '../../../.forma/verify/guard-matrix.cjs'),
  path.resolve(__dirname, '../../../../core/verify/guard-matrix.cjs'),
  path.resolve(process.cwd(), '.forma/verify/guard-matrix.cjs'),
].find((p) => fs.existsSync(p));

if (!target) {
  process.stderr.write('guard-matrix: core/verify/guard-matrix.cjs not found\n');
  process.exit(1);
}

if (require.main === module) {
  const { spawnSync } = require('node:child_process');
  const r = spawnSync(process.execPath, [target, ...process.argv.slice(2)], { stdio: 'inherit', windowsHide: true });
  process.exit(typeof r.status === 'number' ? r.status : 1);
}

module.exports = require(target);
