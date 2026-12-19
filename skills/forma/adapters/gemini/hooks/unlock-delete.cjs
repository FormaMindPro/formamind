#!/usr/bin/env node
'use strict';

/**
 * Thin delegate to core/rules/unlock-delete.cjs (Gemini zone).
 * Keeps legacy module exports for existing tests and forma-hook callers.
 * ASCII only (prohibition 19). Zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');

function loadCore() {
  const candidates = [
    path.resolve(__dirname, '../../.forma/rules/unlock-delete.cjs'),
    path.resolve(__dirname, '../../../core/rules/unlock-delete.cjs'),
    path.resolve(process.cwd(), '.forma/rules/unlock-delete.cjs'),
    path.resolve(process.cwd(), '.forma/protocol/skills/forma/core/rules/unlock-delete.cjs'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return require(p);
  }
  throw new Error('core/rules/unlock-delete.cjs not found');
}

const core = loadCore();
const LEDGER_REL = core.ENGINE_DEFAULTS.gemini.ledgerRel;

function evaluate(payload) {
  const res = core.evaluate(payload, { engine: 'gemini' });
  return { injectSteps: res.injectSteps || [] };
}

function loadLedger(root) { return core.loadLedger(root, LEDGER_REL); }
function saveLedger(root, ledger) { return core.saveLedger(root, ledger, LEDGER_REL); }

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--selftest')) { core.selftest(); return; }
  let inputData = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => { inputData += chunk; });
  process.stdin.on('end', () => {
    let result = { injectSteps: [] };
    try {
      if (inputData.trim()) result = evaluate(JSON.parse(inputData));
    } catch (err) {
      process.stderr.write('[unlock-delete error] ' + err.message + '\n');
    }
    process.stdout.write(JSON.stringify(result) + '\n');
  });
}

module.exports = {
  evaluate,
  findLatestUserTurn: core.findLatestUserTurn,
  buildTurnKey: core.buildTurnKey,
  loadLedger,
  saveLedger,
  LEDGER_REL,
  UNLOCK_PHRASE_RE: core.UNLOCK_PHRASE_RE,
  matchesPhrase: core.matchesPhrase,
};

if (require.main === module) main();
