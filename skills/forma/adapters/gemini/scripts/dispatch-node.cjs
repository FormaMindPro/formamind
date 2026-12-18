#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const formaTarget = path.resolve(__dirname, '..', '..', '.forma', 'scripts', 'dispatch-node.cjs');
const claudeTarget = path.resolve(__dirname, '..', '..', '.claude', 'scripts', 'dispatch-node.cjs');
const target = fs.existsSync(formaTarget) ? formaTarget : claudeTarget;
const argv = process.argv.slice(2);
const hasEngine = argv.includes('--engine') || argv.includes('--self-test');
const args = hasEngine ? argv : ['--engine', 'agents', ...argv];

const res = spawnSync(process.execPath, [target, ...args], { stdio: 'inherit' });
process.exit(res.status == null ? 1 : res.status);
