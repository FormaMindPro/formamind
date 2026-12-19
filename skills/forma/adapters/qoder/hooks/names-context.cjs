#!/usr/bin/env node
'use strict';

/**
 * Thin delegate to core/rules/names-context.cjs (Qoder zone, UserPromptSubmit).
 * Fail-open. ASCII only (prohibition 19). Zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');

function loadCore() {
  const candidates = [
    path.resolve(__dirname, '../../../.forma/rules/names-context.cjs'),
    path.resolve(__dirname, '../../../core/rules/names-context.cjs'),
    path.resolve(process.cwd(), '.forma/rules/names-context.cjs'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return require(p);
  }
  return null;
}

function main() {
  const core = loadCore();
  if (!core) return;
  let input;
  try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { return; }
  const res = core.evaluate(input);
  if (res && res.text) process.stdout.write(res.text + '\n');
}

if (require.main === module) {
  try { main(); } catch { /* fail-open */ }
  process.exit(0);
}

module.exports = { loadCore };
