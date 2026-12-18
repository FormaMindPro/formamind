'use strict';

// Self-check of checks/support/clean-zone.cjs: a reserved example domain (RFC 2606, RFC 6761) is a
// test placeholder and must not be reported as a project trace, while a real address still is.
//   node --test .claude/scripts/checks/support/test-clean-zone.cjs

const test = require('node:test');
const assert = require('node:assert');
const { scanCleanFile, isReservedExample, inCleanZone } = require('./clean-zone.cjs');

// Assembled from parts: the test file itself lives in a clean zone.
const FOREIGN = 'desk' + String.fromCharCode(64) + 'real-project.ru';
const CARD = 'card' + '-' + '512';

test('the four RFC 2606 example domains are reserved', () => {
  for (const address of ['kit@example.com', 'team@example.org', 'a@example.net', 'nobody@example.invalid']) {
    assert.strictEqual(isReservedExample(address), true, address);
    assert.deepStrictEqual(scanCleanFile('AGENTS.md', 'mail ' + address), [], address);
  }
});

test('case and a subdomain of a reserved domain are reserved too', () => {
  assert.strictEqual(isReservedExample('Kit@Example.COM'), true);
  assert.deepStrictEqual(scanCleanFile('AGENTS.md', 'mail kit@docs.example.com'), []);
});

test('the mailto fixture of the documents test is not a trace', () => {
  const fixture = '[external](https://example.com/a) one and a [letter](mailto:kit@example.com).';
  assert.deepStrictEqual(scanCleanFile('.dsh/tests/test-docs.mjs', fixture), []);
});

test('a lookalike domain is not reserved', () => {
  const lookalike = 'kit@' + 'example.com.evil';
  assert.strictEqual(isReservedExample(lookalike), false);
  assert.strictEqual(scanCleanFile('AGENTS.md', 'mail ' + lookalike).length, 1);
});

test('a real address is still a project trace', () => {
  const problems = scanCleanFile('AGENTS.md', 'write to ' + FOREIGN + ' today');
  assert.strictEqual(problems.length, 1);
  assert.ok(problems[0].includes(FOREIGN), problems[0]);
});

test('other traces of the same line are still caught', () => {
  const problems = scanCleanFile('AGENTS.md', 'kit@example.com see ' + CARD);
  assert.strictEqual(problems.length, 1);
  assert.ok(problems[0].includes(CARD), problems[0]);
});

test('app plugin package trees are exempt from the trace scan', () => {
  const own = new Set();
  for (const rel of ['.dsh/plugins/forma-dashboard/tests/x.mjs', '.zcode/plugins/forma-dashboard/src/server/y.mjs', '.forma/protocol/skills/forma/adapters/dsh/plugins/forma-dashboard/tests/x.mjs']) {
    assert.strictEqual(inCleanZone(rel, own), false, rel);
  }
  assert.strictEqual(inCleanZone('.dsh/scripts/z.mjs', own), true);
});
