'use strict';

// Constructive board gate: verifies project/docs/forma-tree-board.html stays
// in sync with buildFormaTreeModel() whenever the generated HTML file exists.
// Fresh projects or isolated test fixtures without project/docs/forma-tree-board.html
// pass cleanly with [].

const fs = require('node:fs');
const path = require('node:path');

const TARGET_REL = 'project/docs/forma-tree-board.html';

function loadBuilder(root) {
  const candidates = [
    path.join(root, '.forma', 'scripts', 'build-forma-tree-html.cjs'),
    path.join(__dirname, '..', '..', 'scripts', 'build-forma-tree-html.cjs'),
    path.join(__dirname, '..', '..', '..', '..', '..', 'scripts', 'build-forma-tree-html.cjs')
  ];
  for (const cand of candidates) {
    if (fs.existsSync(cand)) {
      // eslint-disable-next-line global-require
      const mod = require(cand);
      if (mod && typeof mod.checkFormaTreeHtml === 'function') {
        return mod;
      }
    }
  }
  return null;
}

function run(ctx = {}) {
  const root = path.resolve(ctx.root || process.cwd());
  const htmlPath = path.join(root, 'project', 'docs', 'forma-tree-board.html');
  if (!fs.existsSync(htmlPath)) {
    return [];
  }
  const builder = loadBuilder(root);
  if (!builder) {
    return ['forma-tree-sync: cannot locate .forma/scripts/build-forma-tree-html.cjs'];
  }
  const res = builder.checkFormaTreeHtml(root);
  if (res.ok) return [];
  return [
    'forma-tree-sync: ' + TARGET_REL + ' is out of sync with forma-tree-model.cjs (run node .forma/scripts/build-forma-tree-html.cjs --write)'
  ];
}

module.exports = {
  id: 'forma-tree-sync',
  since: null,
  run
};
