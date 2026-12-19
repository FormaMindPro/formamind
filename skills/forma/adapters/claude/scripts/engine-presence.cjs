#!/usr/bin/env node
'use strict';

/**
 * Thin proxy to core/verify/engine-presence.cjs (.forma/verify/engine-presence.cjs).
 * Kept so legacy invocations of .claude/scripts/engine-presence.cjs keep working.
 * ASCII only (prohibition 19). Zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');

const target = [
  path.resolve(__dirname, '../../.forma/verify/engine-presence.cjs'),
  path.resolve(__dirname, '../../../core/verify/engine-presence.cjs'),
  path.resolve(process.cwd(), '.forma/verify/engine-presence.cjs'),
].find((p) => fs.existsSync(p));

if (!target) {
  process.stderr.write('engine-presence: core/verify/engine-presence.cjs not found\n');
  process.exit(2);
}

if (require.main === module) {
  const { spawnSync } = require('node:child_process');
  const r = spawnSync(process.execPath, [target, ...process.argv.slice(2)], { stdio: 'inherit', windowsHide: true });
  process.exit(typeof r.status === 'number' ? r.status : 1);
}

module.exports = require(target);
