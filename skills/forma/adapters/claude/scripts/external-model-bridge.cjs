#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const formaTarget = path.resolve(__dirname, '..', '..', '.forma', 'scripts', 'external-model-bridge.cjs');
const coreTarget = path.resolve(__dirname, '..', '..', '..', 'core', 'scripts', 'external-model-bridge.cjs');
const protoTarget = path.resolve(__dirname, '..', '..', '.forma', 'protocol', 'skills', 'forma', 'core', 'scripts', 'external-model-bridge.cjs');
const target = [formaTarget, coreTarget, protoTarget].find((p) => fs.existsSync(p)) || formaTarget;

if (require.main === module) {
  const res = spawnSync(process.execPath, [target, ...process.argv.slice(2)], { stdio: 'inherit' });
  process.exit(res.status == null ? 1 : res.status);
} else {
  module.exports = require(target);
}
