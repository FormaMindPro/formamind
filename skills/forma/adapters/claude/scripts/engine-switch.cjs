#!/usr/bin/env node
'use strict';

/**
 * Thin proxy to core/verify/engine-switch.cjs (.forma/verify/engine-switch.cjs).
 * Kept so legacy invocations of .claude/scripts/engine-switch.cjs keep working.
 * ASCII only (prohibition 19). Zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');

const target = [
  path.resolve(__dirname, '../../.forma/verify/engine-switch.cjs'),
  path.resolve(__dirname, '../../../core/verify/engine-switch.cjs'),
  path.resolve(process.cwd(), '.forma/verify/engine-switch.cjs'),
].find((p) => fs.existsSync(p));

if (!target) {
  process.stderr.write('engine-switch: core/verify/engine-switch.cjs not found\n');
  process.exit(1);
}

if (require.main === module) {
  const { spawnSync } = require('node:child_process');
  const r = spawnSync(process.execPath, [target, ...process.argv.slice(2)], { stdio: 'inherit', windowsHide: true });
  process.exit(typeof r.status === 'number' ? r.status : 1);
}

module.exports = require(target);
