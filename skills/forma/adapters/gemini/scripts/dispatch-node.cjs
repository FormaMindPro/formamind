#!/usr/bin/env node
'use strict';

const path = require('path');
const { spawnSync } = require('child_process');

const target = path.resolve(__dirname, '..', '..', '.claude', 'scripts', 'dispatch-node.cjs');
const argv = process.argv.slice(2);
const hasEngine = argv.includes('--engine') || argv.includes('--self-test');
const args = hasEngine ? argv : ['--engine', 'agents', ...argv];

const res = spawnSync(process.execPath, [target, ...args], { stdio: 'inherit' });
process.exit(res.status == null ? 1 : res.status);
