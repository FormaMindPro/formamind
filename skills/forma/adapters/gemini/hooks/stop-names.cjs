#!/usr/bin/env node
'use strict';

/**
 * Thin delegate to core/rules/stop-names.cjs (Gemini zone, PostInvocation).
 * Fail-open: warns on stderr, outputs { injectSteps: [] }, always exits 0.
 * ASCII only (prohibition 19). Zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');

function loadCore() {
  const candidates = [
    path.resolve(__dirname, '../../.forma/rules/stop-names.cjs'),
    path.resolve(__dirname, '../../../core/rules/stop-names.cjs'),
    path.resolve(process.cwd(), '.forma/rules/stop-names.cjs'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return require(p);
  }
  throw new Error('core/rules/stop-names.cjs not found');
}

const core = loadCore();

function evaluate(payload) {
  const res = core.evaluate(payload, { engine: 'gemini' });
  return { injectSteps: (res && res.injectSteps) || [] };
}

function main() {
  let input = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (d) => { input += d; });
  process.stdin.on('end', () => {
    let out = { injectSteps: [] };
    try {
      out = evaluate(JSON.parse(input || '{}'));
    } catch {
      out = { injectSteps: [] };
    }
    process.stdout.write(JSON.stringify(out) + '\n');
    process.exit(0);
  });
}

module.exports = {
  evaluate,
  findBareCodes: core.findBareCodes,
  extractResponseText: core.extractResponseText,
};

if (require.main === module) main();
