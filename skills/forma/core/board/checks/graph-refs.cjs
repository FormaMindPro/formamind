'use strict';

// Pure, non-fatal parser for optional `graph_refs:` entries inside a card's
// `## Kit` and `## History` sections.
//
// Supported forms (inside ## Kit or ## History):
//   graph_refs: resources, central#card-NNN, docs/foo.md
//   - graph_refs: engine
//   - `graph_refs`: `board`, `structure`
//   - `Kit`, YYYY-MM-DD: graph_refs: goals, arsenal
//
// Returns `{ refs, graphs, count }`:
//   - refs:   deduplicated normalized reference strings in first-seen order
//   - graphs: deduplicated lowercase graph corpus names (prefix before `#` when it
//             is a bare identifier without path separators or file extensions)
//   - count:  refs.length

const SECTION_HEADING_RE = /^##\s+(Kit|History)\b.*$/i;
const ANY_H2_RE = /^##\s+/;
const FENCE_RE = /^```/;
const GRAPH_REFS_RE = /(?:^|[\s:;-])`?graph_refs`?\s*:\s*(.*)$/i;
const GRAPH_NAME_RE = /^[a-z][a-z0-9_-]*$/i;
const EMPTY_SENTINELS = new Set(['', '-', 'none', 'n/a', 'null']);

function extractTargetLines(cardText) {
  const lines = String(cardText).split(/\r?\n/);
  const collected = [];
  let inTarget = false;
  let inFence = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (FENCE_RE.test(trimmed)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    if (ANY_H2_RE.test(trimmed)) {
      inTarget = SECTION_HEADING_RE.test(trimmed);
      continue;
    }
    if (inTarget) collected.push(line);
  }
  return collected;
}

function normalizeRef(raw) {
  let token = String(raw || '').trim();
  while (
    token.length >= 2 &&
    ((token.startsWith('`') && token.endsWith('`')) ||
      (token.startsWith('"') && token.endsWith('"')) ||
      (token.startsWith("'") && token.endsWith("'")))
  ) {
    token = token.slice(1, -1).trim();
  }
  if (EMPTY_SENTINELS.has(token.toLowerCase())) return '';
  return token;
}

function graphNameOf(ref) {
  const hashIdx = ref.indexOf('#');
  const base = hashIdx === -1 ? ref : ref.slice(0, hashIdx);
  if (!base || base.includes('/') || base.includes('\\') || base.includes('.')) return null;
  if (!GRAPH_NAME_RE.test(base)) return null;
  return base.toLowerCase();
}

function parseGraphRefs(cardText) {
  if (typeof cardText !== 'string' || !cardText) {
    return { refs: [], graphs: [], count: 0 };
  }

  const refs = [];
  const seenRefs = new Set();
  const graphs = [];
  const seenGraphs = new Set();

  for (const line of extractTargetLines(cardText)) {
    const match = GRAPH_REFS_RE.exec(line);
    if (!match) continue;
    const rawList = match[1].trim();
    if (!rawList) continue;

    for (const part of rawList.split(',')) {
      const ref = normalizeRef(part);
      if (!ref || seenRefs.has(ref)) continue;
      seenRefs.add(ref);
      refs.push(ref);

      const g = graphNameOf(ref);
      if (g && !seenGraphs.has(g)) {
        seenGraphs.add(g);
        graphs.push(g);
      }
    }
  }

  return { refs, graphs, count: refs.length };
}

function run() {
  return [];
}

module.exports = {
  id: 'graph-refs',
  since: null,
  parseGraphRefs,
  normalizeRef,
  graphNameOf,
  run,
};
