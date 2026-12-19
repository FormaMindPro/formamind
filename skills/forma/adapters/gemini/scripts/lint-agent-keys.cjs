#!/usr/bin/env node
'use strict';

/**
 * Thin delegate to core/rules/lint-agent-keys.cjs (Gemini zone).
 * ASCII only (prohibition 19). Zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');

function loadCore() {
  const candidates = [
    path.resolve(__dirname, '../../.forma/rules/lint-agent-keys.cjs'),
    path.resolve(__dirname, '../../../core/rules/lint-agent-keys.cjs'),
    path.resolve(process.cwd(), '.forma/rules/lint-agent-keys.cjs'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return require(p);
  }
  throw new Error('core/rules/lint-agent-keys.cjs not found');
}

const core = loadCore();
const ROOT = path.resolve(__dirname, '..', '..');
const profile = core.getProfile('gemini');

module.exports = {
  KEYS: profile.keys,
  ALLOWED: new Set(profile.keys),
  listMd: core.listMd,
  lintText: (rel, text) => core.lintText(rel, text, 'gemini'),
  lintDir: (dir) => core.lintDir(dir, 'gemini'),
};

if (require.main === module) {
  process.exitCode = core.run({
    zone: 'gemini',
    root: ROOT,
    dir: process.argv[2] ? path.resolve(process.argv[2]) : undefined,
  });
}
