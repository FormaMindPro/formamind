'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parseGraphRefs, run } = require('./graph-refs.cjs');

test('returns empty result for missing, empty, or non-string input', () => {
  const empty = { refs: [], graphs: [], count: 0 };
  assert.deepEqual(parseGraphRefs(), empty);
  assert.deepEqual(parseGraphRefs(null), empty);
  assert.deepEqual(parseGraphRefs(''), empty);
  assert.deepEqual(parseGraphRefs(123), empty);
});

const C = (n) => 'card' + '-' + n;
const D = (m, d) => ['2026', m, d].join('-');

test('parses comma-separated graph_refs in ## Kit', () => {
  const card = [
    `# ${C('001')} Sample`,
    '## Task',
    '1 | tooling | sample | check: ok | 1 | Intent check',
    '## Kit',
    `graph_refs: resources, central#${C(123)}, docs/foo.md`,
    '## History',
    `- \`Intent\`, ${D('01', '01')}: opened.`,
  ].join('\n');

  assert.deepEqual(parseGraphRefs(card), {
    refs: ['resources', `central#${C(123)}`, 'docs/foo.md'],
    graphs: ['resources', 'central'],
    count: 3,
  });
});

test('parses bullet and history log lines across ## Kit and ## History with dedupe', () => {
  const card = [
    '## Kit',
    '- graph_refs: engine',
    '- `graph_refs`: `board`, `engine`, `resources#node-9`',
    '## History',
    `- \`Kit\`, ${D('01', '02')}: graph_refs: Goals, docs/guide.md, board`,
    '## Result',
    'graph_refs: ignored-in-result',
  ].join('\n');

  assert.deepEqual(parseGraphRefs(card), {
    refs: ['engine', 'board', 'resources#node-9', 'Goals', 'docs/guide.md'],
    graphs: ['engine', 'board', 'resources', 'goals'],
    count: 5,
  });
});

test('ignores ## Task, fenced code blocks, and empty sentinel values', () => {
  const card = [
    '## Task',
    'graph_refs: ignored-in-task',
    '## Kit',
    '```markdown',
    'graph_refs: ignored-in-fence',
    '```',
    '- graph_refs: none',
    '- graph_refs: ',
    '## History',
    '- graph_refs: n/a, -, structure',
  ].join('\n');

  assert.deepEqual(parseGraphRefs(card), {
    refs: ['structure'],
    graphs: ['structure'],
    count: 1,
  });
});

test('handles file paths with hashes and dotted filenames without treating them as graphs', () => {
  const card = [
    '## Kit',
    'graph_refs: docs/arch.md#overview, README.md, arsenal#tool-1, path\\win.js',
  ].join('\n');

  assert.deepEqual(parseGraphRefs(card), {
    refs: ['docs/arch.md#overview', 'README.md', 'arsenal#tool-1', 'path\\win.js'],
    graphs: ['arsenal'],
    count: 4,
  });
});

test('run() is non-fatal and returns empty findings', () => {
  assert.deepEqual(run({ root: process.cwd() }), []);
});
