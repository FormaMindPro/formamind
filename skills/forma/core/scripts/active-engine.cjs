#!/usr/bin/env node
'use strict';

/**
 * active-engine.cjs - Shared active-harness state helper.
 *
 * Writes and resolves the active engine id for the current session:
 *   writeActiveEngine(projectRoot, engineId) -> .forma/living/active-engine.json
 *   readActiveEngine(projectRoot) priority:
 *     1) process.env.FORMA_ENGINE
 *     2) .forma/living/active-engine.json
 *     3) first non-dormant engine in .forma/engines.json
 *     4) 'gemini'
 *
 * CLI:
 *   node .forma/scripts/active-engine.cjs --set <engine>  (fail-open exit 0)
 *   node .forma/scripts/active-engine.cjs --get
 *
 * Clean zone: strictly ASCII (prohibition 19), zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_ENGINE = 'gemini';

function normalizeEngineId(value) {
  return String(value || '').trim().toLowerCase();
}

function activeEngineFilePath(projectRoot) {
  return path.resolve(projectRoot || process.cwd(), '.forma', 'living', 'active-engine.json');
}

function enginesManifestPath(projectRoot) {
  return path.resolve(projectRoot || process.cwd(), '.forma', 'engines.json');
}

function writeActiveEngine(projectRoot, engineId) {
  const engine = normalizeEngineId(engineId);
  if (!engine) return null;
  const target = activeEngineFilePath(projectRoot);
  const payload = {
    engine,
    updatedAt: new Date().toISOString(),
  };
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  return payload;
}

function readJsonSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function readActiveEngine(projectRoot) {
  const envEngine = normalizeEngineId(process.env.FORMA_ENGINE);
  if (envEngine) return envEngine;

  const root = projectRoot || process.cwd();
  const living = readJsonSafe(activeEngineFilePath(root));
  if (living && typeof living.engine === 'string') {
    const id = normalizeEngineId(living.engine);
    if (id) return id;
  }

  const manifest = readJsonSafe(enginesManifestPath(root));
  if (manifest && Array.isArray(manifest.engines)) {
    for (const entry of manifest.engines) {
      if (entry && entry.id && entry.dormant !== true) {
        const id = normalizeEngineId(entry.id);
        if (id) return id;
      }
    }
  }

  return DEFAULT_ENGINE;
}

function main() {
  const args = process.argv.slice(2);
  const setIdx = args.indexOf('--set');
  if (setIdx !== -1) {
    const engineId = args[setIdx + 1] || '';
    try {
      const root = process.cwd();
      writeActiveEngine(root, engineId);
    } catch {
      // Fail-open exit 0 for hook wiring.
    }
    process.exit(0);
  }

  if (args.includes('--get') || args.length === 0) {
    try {
      process.stdout.write(readActiveEngine(process.cwd()) + '\n');
    } catch {
      process.stdout.write(DEFAULT_ENGINE + '\n');
    }
    process.exit(0);
  }

  process.exit(0);
}

module.exports = {
  DEFAULT_ENGINE,
  writeActiveEngine,
  readActiveEngine,
  activeEngineFilePath,
};

if (require.main === module) {
  main();
}
