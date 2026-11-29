#!/usr/bin/env node
// Updates skills/forma/core/dashboard/data/engine-map-snapshot.json from the current protocol tree.
// Reports added and removed files compared to the previous snapshot.
//   node scripts/update-engine-map.cjs [--check]
'use strict';
const fs = require('fs');
const path = require('path');

function updateEngineMapSnapshot(protoDir, opts) {
  const mapperPath = path.join(protoDir, 'skills/forma/core/dashboard/data/engine-map.cjs');
  if (!fs.existsSync(mapperPath)) return { ok: true, skipped: true };
  const { buildEngineMapFromDir } = require(mapperPath);
  const snapPath = path.join(protoDir, 'skills/forma/core/dashboard/data/engine-map-snapshot.json');

  let prevPaths = new Set();
  if (fs.existsSync(snapPath)) {
    try {
      const prev = JSON.parse(fs.readFileSync(snapPath, 'utf8'));
      for (const f of (prev.files || [])) prevPaths.add(f.path);
    } catch { /* ignore broken previous snapshot */ }
  }

  const next = buildEngineMapFromDir(protoDir, 'release-snapshot');
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(protoDir, 'package.json'), 'utf8'));
    if (pkg && pkg.version) next.version = pkg.version;
  } catch { /* ignore */ }

  const nextPaths = new Set(next.files.map((f) => f.path));
  const added = next.files.filter((f) => !prevPaths.has(f.path)).map((f) => f.path);
  const removed = [...prevPaths].filter((p) => !nextPaths.has(p));

  if (!(opts && opts.check)) {
    fs.writeFileSync(snapPath, JSON.stringify(next, null, 2) + '\n', 'utf8');
  }

  return {
    ok: true,
    totalFiles: next.totalFiles,
    added,
    removed,
    snapPath
  };
}

if (require.main === module) {
  const protoDir = path.resolve(__dirname, '..');
  const checkOnly = process.argv.includes('--check');
  const res = updateEngineMapSnapshot(protoDir, { check: checkOnly });
  console.log(`engine-map: ${res.totalFiles} file(s), +${res.added.length} added, -${res.removed.length} removed`);
  if (res.added.length) console.log('  added:', res.added.slice(0, 20).join(', ') + (res.added.length > 20 ? ' ...' : ''));
  if (res.removed.length) console.log('  removed:', res.removed.slice(0, 20).join(', ') + (res.removed.length > 20 ? ' ...' : ''));
}

module.exports = { updateEngineMapSnapshot };
