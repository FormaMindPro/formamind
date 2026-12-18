#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const a = path.resolve(__dirname, '..', '..', '.forma', 'scripts', 'build-engine-graph.cjs');
const b = path.resolve(__dirname, '..', '..', '..', 'core', 'scripts', 'build-engine-graph.cjs');
const target = fs.existsSync(a) ? a : b;
if (require.main === module) process.exit(spawnSync(process.execPath, [target, ...process.argv.slice(2)], { stdio: 'inherit' }).status ?? 1);
module.exports = require(target);
