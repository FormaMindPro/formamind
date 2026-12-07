#!/usr/bin/env node
'use strict';
// Adapter shape conformance inside the template: a declared shape field is mandatory unless it is
// optional. `isolation` is a capability declaration - a zone that cannot promise a worktree per
// parallel agent leaves it out, and that must not read as "the shape is incomplete". The strict
// "the whole shape is declared" check lives in each adapter's own test file; this is its rule,
// exercised straight on the shape tables the installed dashboard hands to those tests.

const assert = require('assert');
const path = require('path');
const { test } = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const engines = require(path.join(ROOT, 'skills', 'forma', 'core', 'dashboard', 'lib', 'engines.cjs'));

// The rule the adapters' tests apply: every declared field is held unless it is a transcript field
// (owned by the engine's transcript reader) or one of the optional fields.
function missingFields(adapter) {
  return Object.keys(engines.SHAPE).filter((field) => !engines.TRANSCRIPT_FIELDS.includes(field)
    && !engines.OPTIONAL_FIELDS.includes(field) && adapter[field] == null);
}

// A fully declared adapter: every shape field carries a value of its declared type.
function declaredAdapter() {
  const adapter = {};
  const values = { string: 'x', array: [], object: {}, function: () => {} };
  for (const [field, type] of Object.entries(engines.SHAPE)) adapter[field] = values[type];
  return adapter;
}

test('a declared adapter passes the whole-shape check', () => {
  assert.deepStrictEqual(missingFields(declaredAdapter()), []);
});

test('an adapter without the optional isolation capability still conforms', () => {
  const adapter = declaredAdapter();
  delete adapter.isolation;
  assert.deepStrictEqual(missingFields(adapter), []);
});

test('an adapter without a mandatory field is red and names it', () => {
  const adapter = declaredAdapter();
  delete adapter.capabilities;
  assert.deepStrictEqual(missingFields(adapter), ['capabilities']);
});

test('the isolation field is declared, and declared optional', () => {
  assert.strictEqual(engines.SHAPE.isolation, 'object');
  assert.ok(engines.OPTIONAL_FIELDS.includes('isolation'));
  assert.ok(!engines.OPTIONAL_FIELDS.includes('capabilities'));
});
