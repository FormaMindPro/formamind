'use strict';

// Sleeping engines: the `.forma/engines.json` registry of engine rows. A sleeping engine stays in
// the project as is, but is neither reconciled nor rebuilt; waking it - flip the row's flag and run
// the engine's reconcile-rebuild.
// No file, or an unreadable one - no sleeping engines.

const fs = require('fs');
const path = require('path');

function engineRows(root) {
  try {
    const doc = JSON.parse(fs.readFileSync(path.join(root, '.forma', 'engines.json'), 'utf8'));
    return Array.isArray(doc.engines) ? doc.engines : [];
  } catch { return []; }
}

function dormantEngines(root) {
  return engineRows(root)
    .filter((row) => row && row.dormant === true)
    .map((row) => String(row.id));
}

const isDormant = (root, id) => dormantEngines(root).includes(id);

module.exports = { engineRows, dormantEngines, isDormant };
