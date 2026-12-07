'use strict';
// node .claude/scripts/plumb-switch.test.cjs - fixtures are made up; the real PROJECT.md is never edited.
// The switch is the human's "connect Jev" action: the Plumb selector goes local -> jev, the local
// thresholds and the rest of the row stay untouched (they are not the switch's to change).
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.resolve(__dirname, '..', '..');
const script = path.join(__dirname, 'plumb-switch.cjs');
const realMd = fs.readFileSync(path.join(root, 'project', 'config', 'PROJECT.md'), 'utf8');
// The real routes table of PROJECT.md (the Plumb row and the four thresholds rows), normalized to local for the switch test.
const routes = realMd
  .split(/\r?\n/)
  .filter((l) => /<!-- k:(routes\.plumb|plumb\.(local|jev)\.)/.test(l))
  .map((l) => (/<!-- k:routes\.plumb -->/.test(l) ? l.replace(/(-->\s*\|\s*)`jev`/, '$1`local`') : l))
  .join('\n');

function fixture(withKey) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plumb-switch-'));
  fs.mkdirSync(path.join(dir, 'project', 'config'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'project', 'config', 'PROJECT.md'), '# PROJECT\n\n| Field | Value |\n|---|---|\n' + routes + '\n');
  if (withKey) fs.writeFileSync(path.join(dir, '.env'), 'OPENROUTER_API_KEY=test-key-not-real\n');
  return dir;
}
const run = (dir) => spawnSync(process.execPath, [script, '--root', dir], { encoding: 'utf8' });
const read = (dir) => fs.readFileSync(path.join(dir, 'project', 'config', 'PROJECT.md'), 'utf8');

// 0. The fixture really holds the local selector (otherwise the test proves nothing).
assert.ok(/`local`/.test(routes), 'fixture: the Plumb row carries the local selector');
const thresholdsBefore = routes.split('\n').filter((l) => /k:plumb\.(local|jev)\./.test(l)).join('\n');

// 1. With the key: the selector becomes jev, the thresholds and the row text are untouched.
let dir = fixture(true);
let r = run(dir);
assert.strictEqual(r.status, 0, r.stdout + r.stderr);
let after = read(dir);
const plumbRow = after.split(/\r?\n/).find((l) => /<!-- k:routes\.plumb -->/.test(l));
assert.ok(/-->\s*\|\s*`jev`/.test(plumbRow), 'selector is jev: ' + plumbRow);
assert.ok(/plumb: jev/.test(r.stdout), 'the human line names the written value');
const thresholdsAfter = after.split('\n').filter((l) => /k:plumb\.(local|jev)\./.test(l)).join('\n');
assert.strictEqual(thresholdsAfter, thresholdsBefore, 'threshold rows unchanged');

// 2. A second run finds no local selector: a stop, the file is unchanged.
const before2 = read(dir);
r = run(dir);
assert.notStrictEqual(r.status, 0, 'no local selector is not a switch');
assert.ok(/\u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u0430/.test(r.stderr), 'the stop names the missing row');
assert.strictEqual(read(dir), before2, 'unchanged on the stop');
fs.rmSync(dir, { recursive: true, force: true });

// 3. Without the key: a stop before any write (prohibition 15).
dir = fixture(false);
r = run(dir);
assert.strictEqual(r.status, 2, 'missing key is exit 2');
assert.strictEqual(read(dir), '# PROJECT\n\n| Field | Value |\n|---|---|\n' + routes + '\n', 'unchanged without the key');
fs.rmSync(dir, { recursive: true, force: true });

// 4. An old row whose selector is a model name is not the local selector: a stop, no write.
dir = fixture(true);
fs.writeFileSync(path.join(dir, 'project', 'config', 'PROJECT.md'), '# PROJECT\n\n| Field | Value |\n|---|---|\n| Plumb `plumb` (x) <!-- k:routes.plumb --> | `haiku` - old |\n');
r = run(dir);
assert.notStrictEqual(r.status, 0, 'an old selector is not switched');
assert.ok(/`haiku`/.test(read(dir)), 'old selector untouched');
fs.rmSync(dir, { recursive: true, force: true });

console.log('plumb-switch.test: ok');
