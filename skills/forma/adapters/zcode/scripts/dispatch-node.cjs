#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.resolve(__dirname, '..', '..');
const candidates = [
  path.join(root, '.forma', 'scripts', 'dispatch-node.cjs'),
  path.join(root, '.claude', 'scripts', 'dispatch-node.cjs'),
];
const target = candidates.find((p) => fs.existsSync(p)) || candidates[0];
const argv = process.argv.slice(2);
const hasEngine = argv.includes('--engine') || argv.includes('--self-test');
const args = hasEngine ? argv : ['--engine', 'zcode', ...argv];

const res = spawnSync(process.execPath, [target, ...args], { stdio: 'inherit' });
process.exit(res.status == null ? 1 : res.status);
