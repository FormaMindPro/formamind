'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const TEMPLATE_PATH = path.resolve(__dirname, '../templates/HYGIENE.json');
const GUARD_RS_PATH = path.resolve(__dirname, '../../../../native/forma-core/src/guard.rs');

test('guard.rs covers every asset forbid_pattern from templates/HYGIENE.json', () => {
  const tpl = JSON.parse(fs.readFileSync(TEMPLATE_PATH, 'utf8'));
  const guardRs = fs.readFileSync(GUARD_RS_PATH, 'utf8');

  const patterns = tpl?.zones?.assets?.forbid_patterns;
  assert.ok(Array.isArray(patterns) && patterns.length > 0, 'expected non-empty zones.assets.forbid_patterns');

  const fnMatch = guardRs.match(/pub fn check_hygiene_write\([\s\S]*?\n\}/);
  assert.ok(fnMatch, 'expected check_hygiene_write function in guard.rs');
  const fnBody = fnMatch[0];

  for (const pat of patterns) {
    assert.equal(typeof pat, 'string', `pattern must be a string: ${pat}`);
    if (pat.startsWith('*.')) {
      const ext = pat.slice(1).toLowerCase();
      assert.ok(
        fnBody.includes(`ends_with("${ext}")`),
        `guard.rs check_hygiene_write is missing ends_with("${ext}") for template pattern ${pat}`,
      );
    } else if (pat.startsWith('*') && pat.endsWith('*') && pat.length > 2) {
      const sub = pat.slice(1, -1).toLowerCase();
      assert.ok(
        fnBody.includes(`contains("${sub}")`),
        `guard.rs check_hygiene_write is missing contains("${sub}") for template pattern ${pat}`,
      );
    } else {
      assert.ok(
        fnBody.includes(pat.toLowerCase()),
        `guard.rs check_hygiene_write is missing pattern ${pat}`,
      );
    }
  }
});

test('guard.rs supports dynamic HYGIENE.json exceptions and exempts work/', () => {
  const guardRs = fs.readFileSync(GUARD_RS_PATH, 'utf8');

  assert.ok(guardRs.includes('HYGIENE.json'), 'guard.rs must reference HYGIENE.json');
  assert.ok(guardRs.includes('"exceptions"'), 'guard.rs must read the "exceptions" array');
  assert.ok(
    guardRs.includes('pub fn check_hygiene_write_with_root'),
    'guard.rs must export check_hygiene_write_with_root',
  );
  assert.ok(
    guardRs.includes('check_hygiene_write_with_root(&rel, Some(root))'),
    'guard_payload_with_lab must call check_hygiene_write_with_root',
  );
  assert.ok(guardRs.includes('starts_with("work/")'), 'guard.rs must exempt work/');
  assert.ok(guardRs.includes('contains("/work/")'), 'guard.rs must exempt nested /work/');
});
