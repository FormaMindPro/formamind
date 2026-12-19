#!/usr/bin/env node
'use strict';

/**
 * Thin delegate to core/rules/names-context.cjs (Gemini zone, PreInvocation).
 * Fail-open: always outputs { injectSteps: [...] } and exits 0.
 * ASCII only (prohibition 19). Zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');

function loadCore() {
  const candidates = [
    path.resolve(__dirname, '../../.forma/rules/names-context.cjs'),
    path.resolve(__dirname, '../../../core/rules/names-context.cjs'),
    path.resolve(process.cwd(), '.forma/rules/names-context.cjs'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return require(p);
  }
  return null;
}

function evaluate(payload, opts) {
  const core = loadCore();
  if (!core) return { injectSteps: [] };
  const res = core.evaluate(payload, opts);
  return { injectSteps: (res && res.injectSteps) || [] };
}

function main() {
  let raw = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => { raw += chunk; });
  process.stdin.on('end', () => {
    let out = { injectSteps: [] };
    try {
      if (raw.trim()) out = evaluate(JSON.parse(raw));
    } catch {
      out = { injectSteps: [] };
    }
    process.stdout.write(JSON.stringify(out) + '\n');
    process.exit(0);
  });
}

module.exports = { evaluate, loadCore };

if (require.main === module) main();
