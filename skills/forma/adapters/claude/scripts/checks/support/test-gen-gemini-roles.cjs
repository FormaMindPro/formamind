#!/usr/bin/env node
'use strict';

// Self-check for gen-gemini-roles.cjs: run directly, no card, no project data.
//   node .claude/scripts/checks/support/test-gen-gemini-roles.cjs
// Exit 0 - pass, 1 - fail (prints which assertion).
//
// Checks against the real repo (read-only) and against a scratch copy (read-write), so the test
// never edits `.claude/agents/` or `.agents/plugins/forma/agents/` themselves.

const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOT = path.resolve(__dirname, '../../../..');
const gen = require('./gen-gemini-roles.cjs');

let failures = 0;
function assert(cond, label) {
  if (cond) { console.log(`OK   ${label}`); }
  else { failures++; console.log(`FAIL ${label}`); }
}

// 1) Repo is in sync today: every role/on-demand pair must render byte-identical to disk.
const planned = gen.checkAll(ROOT);
const drift = planned.filter((p) => p.res.status !== 'synced');
assert(drift.length === 0, `repo mirror fully reproduced (${planned.length} pairs, ${drift.length} drift)`);
for (const d of drift) console.log(`     \u2014 ${d.entry.relFile}: ${d.res.status}${d.res.detail ? ' (' + d.res.detail + ')' : ''}`);

// 1a) run-image-series.md: the global-skills note follows the sink engine's convention,
// never the source engine's global skills path.
const repoCtx = gen.ctxOf(ROOT);
const series = planned.find((p) => p.entry.relFile.split(path.sep).join('/') === 'run/run-image-series.md');
if (series && series.entry.gen.ok && repoCtx) {
  const content = series.entry.gen.content;
  assert(!content.includes(`~/${repoCtx.from.dir}/skills/`) && !content.includes(`\`${repoCtx.from.src.skillsDir}/\``),
    'run-image-series: no stale source-engine skills paths in the generated body');
  assert(content.includes(`(the host's global skills root, not \`${repoCtx.to.src.skillsDir}/\` of this project)`),
    'run-image-series: the sink convention for the global skills root');
}

// 2) Idempotency: applying twice on the real tree writes nothing the second time (dry-run, no writes either time).
const first = gen.applyAll(ROOT, { dryRun: true });
assert(first.written.length === 0 && first.problems.length === 0, 'dry-run on real tree: nothing to write, no problems');

// 3) Drift detection + fix, on a disposable scratch copy (never touches the real mirror).
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gen-gemini-roles-selfcheck-'));
try {
  // The mirror folders - from the real project's adapters; in the temp copy the adapters are stubs with the same sources.
  const ctx = gen.ctxOf(ROOT);
  const claudeDst = path.join(tmp, ctx.from.src.rolesDir);
  const geminiDst = path.join(tmp, ctx.to.src.rolesDir);
  copyDir(path.join(ROOT, ctx.from.src.rolesDir), claudeDst);
  copyDir(path.join(ROOT, ctx.to.src.rolesDir), geminiDst);
  for (const e of [ctx.from, ctx.to]) {
    const stub = `module.exports = ${JSON.stringify({ engine: e.id, id: e.id, sources: e.src })};
`;
    fs.mkdirSync(path.join(tmp, e.dir), { recursive: true });
    fs.writeFileSync(path.join(tmp, e.dir, 'forma-adapter.cjs'), stub);
  }

  const kitPath = path.join(geminiDst, 'kit.md');
  const before = fs.readFileSync(kitPath, 'utf8');
  fs.writeFileSync(kitPath, before.replace('kit-return.md', 'MUTATED-kit-return.md'));

  const checked = gen.checkAll(tmp);
  const kitEntry = checked.find((p) => p.entry.relFile === 'kit.md');
  assert(kitEntry && kitEntry.res.status === 'drift', 'mutated kit.md detected as drift');

  const applied = gen.applyAll(tmp, { dryRun: false });
  assert(applied.written.some((w) => w.relFile === 'kit.md'), 'apply writes the drifted file');

  const afterApply = fs.readFileSync(kitPath, 'utf8');
  assert(afterApply === before, 'apply restores exact original content');

  const secondApply = gen.applyAll(tmp, { dryRun: false });
  assert(secondApply.written.length === 0, 'second apply is a no-op (idempotent)');

  // 4) A role without a same-named pair in the mirror is a problem (the Plumb profile is `plumb.md` in both zones).
  const paired = path.join(claudeDst, 'kit.md');
  const orphan = path.join(claudeDst, 'orphan-no-pair.md');
  fs.copyFileSync(paired, orphan);
  const orphanRun = gen.applyAll(tmp, { dryRun: false });
  assert(orphanRun.problems.some((p) => JSON.stringify(p).includes('orphan-no-pair')), 'unpaired role is a problem');
  fs.rmSync(orphan);

  // 5) Project-layer roles (`layer: project`) never enter the mirror plan; a stale leftover mirror
  //    is removed on --apply and never reported as drift or problem. Fixtures: the two project-layer
  //    run profiles by name; synthesized when the source tree does not carry them, so the self-check
  //    runs in any install.
  for (const name of ['run-site-build.md', 'run-dsh-plugin.md']) {
    const rel = path.join('run', name);
    const relPosix = rel.split(path.sep).join('/');
    const srcAbs = path.join(claudeDst, rel);
    if (!fs.existsSync(srcAbs)) {
      fs.writeFileSync(srcAbs, `---\nname: ${name.slice(0, -3)}\nlayer: project\nmodel: fixture\ntier: light\neffort: low\ntools: Read\n---\n\n# fixture project role\n`);
    }
    assert(gen.isProjectRole(claudeDst, rel), `${name}: layer: project recognized`);
    assert(!gen.planAll(tmp).some((e) => e.relFile.split(path.sep).join('/') === relPosix), `${name}: skipped in the mirror plan`);
    const destRel = path.join(ctx.to.src.rolesDir, rel);
    const destRelPosix = destRel.split(path.sep).join('/');
    assert(gen.projectRoleDestRels(tmp).some((r) => r.split(path.sep).join('/') === destRelPosix), `${name}: listed for stale-mirror cleanup`);
    const destAbs = path.join(tmp, destRel);
    fs.writeFileSync(destAbs, fs.readFileSync(srcAbs, 'utf8'));
    assert(gen.checkAll(tmp).every((p) => p.res.status === 'synced'), `${name}: stale mirror raises no drift/problem in check`);
    const staleApply = gen.applyAll(tmp, { dryRun: false });
    assert(!fs.existsSync(destAbs), `${name}: stale mirror removed on apply`);
    assert(staleApply.removed.some((r) => r.split(path.sep).join('/') === destRelPosix), `${name}: removal recorded`);
    assert(staleApply.problems.length === 0, `${name}: apply reports no problems`);
    const again = gen.applyAll(tmp, { dryRun: false });
    assert(!again.removed.some((r) => r.split(path.sep).join('/') === destRelPosix), `${name}: second apply removes nothing (idempotent)`);
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log(failures ? `\n${failures} FAILURE(S)` : '\nAll checks passed.');
process.exit(failures ? 1 : 0);

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}
