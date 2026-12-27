// card-move.cjs: the card handover in one call (AGENTS.md §6-7) on the training fixture.
// Note texts the test writes into cards are data (unicode escapes); expected ru fragments of the script's
// own output are matched by the dictionary key, not by a pinned copy.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { makeFixture } = require('./helpers/fixture.cjs');
const { run } = require('./helpers/outputs.cjs');
const RU = require('../skills/forma/core/i18n/messages/ru.json');
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ruSrc = (code, parts = {}) => String(RU[code]).split(/\{(\w+)\}/)
  .map((s, i) => (i % 2) ? (parts[s] || '[\\s\\S]*?') : escRe(s)).join('');
const ruRe = (code, parts) => new RegExp(ruSrc(code, parts));
const DATA = {
  probe: '\u043f\u0440\u043e\u0431\u0430',
  humanAccepted: '\u0447\u0435\u043b\u043e\u0432\u0435\u043a \u043f\u0440\u0438\u043d\u044f\u043b',
  kitReady: '\u043a\u043e\u043c\u043f\u043b\u0435\u043a\u0442 \u0433\u043e\u0442\u043e\u0432',
  doneRu: '\u0433\u043e\u0442\u043e\u0432\u043e',
  created: '\u0421\u043e\u0437\u0434\u0430\u043d\u043e:',
  first: '\u041f\u0415\u0420\u0412\u042b\u0419',
  second: '\u0412\u0422\u041e\u0420\u041e\u0419',
  foreignZone: '\u0427\u0443\u0436\u0430\u044f \u0437\u043e\u043d\u0430'
};

let fx;
test.before(() => { fx = makeFixture(); });
test.after(() => { if (fx) fx.cleanup(); });

const MOVE = '.forma/board/card-move.cjs';
const live = (id) => path.join(fx.root, '.devtool', 'features', id + '.md');
const done = (id) => path.join(fx.root, '.devtool', 'features', 'done', id + '.md');
const ID = 'card-001-nastroit-sborku-primera';
// Fixture card-001 carries legacy route-4 (now Epic 10 Executor/template, a short Core contour without Intent).
// Tests that exercise the Intent stage switch card-001 to route-1 (Epic 9 Intent, which keeps the Intent stage).
const useIntentRoute = (f) => {
  const p = path.join(f.root, '.devtool', 'features', ID + '.md');
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace('"route-4"', '"route-1"').replace('route route-4', 'route route-1'), 'utf8');
};

test('card-move: the full circle - status, assignee, the stage line, the board check clean', () => {
  useIntentRoute(fx);
  const steps = [
    ['kit', 'todo', 'Kit', 'kit'], ['run', 'in-progress', 'Run', 'exec'], ['intent', 'review', 'Intent', 'check'],
    ['accept', 'review', 'Intent', 'accept'],
  ];
  for (const [to, status, assignee, stage] of steps) {
    const r = run(fx, [MOVE, '001', '--to', to, '--note', DATA.probe + ' ' + to]);
    assert.equal(r.status, 0, r.out);
    const text = fs.readFileSync(live(ID), 'utf8');
    assert.match(text, new RegExp(`^status: "${status}"$`, 'm'));
    assert.match(text, new RegExp(`^assignee: "${assignee}"$`, 'm'));
    assert.match(text, new RegExp(`^- \`\\w+\`, \\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}: stage ${stage} — ${DATA.probe} ${to}\\.$\\n\\n## Result`, 'm'));
  }
  assert.equal(run(fx, ['.forma/board/check-board.cjs']).status, 0);
});

test('card-move: close - done/Core, completedAt, the file moves to done/', () => {
  const r = run(fx, [MOVE, 'card-001', '--to', 'close', '--note', DATA.humanAccepted]);
  assert.equal(r.status, 0, r.out);
  assert.ok(!fs.existsSync(live(ID)) && fs.existsSync(done(ID)));
  const text = fs.readFileSync(done(ID), 'utf8');
  assert.match(text, /^status: "done"$/m);
  assert.match(text, /^assignee: "Core"$/m);
  assert.match(text, /^completedAt: "\d{4}-/m);
  assert.equal(run(fx, [MOVE, '001', '--to', 'kit', '--note', 'x']).status, 2, 'a closed card is not handed over');
});

test('card-move: input errors - code 2, the file untouched', () => {
  assert.equal(run(fx, [MOVE, '001', '--to', 'nowhere', '--note', 'x']).status, 2);
  assert.equal(run(fx, [MOVE, '001', '--to', 'kit']).status, 2, 'no --note');
  assert.equal(run(fx, [MOVE, '999', '--to', 'kit', '--note', 'x']).status, 2, 'no card');
});

test('card-move: spend - the attempt line before the stage line, tally reads it', () => {
  const f = makeFixture();
  try {
    useIntentRoute(f);
    const p = path.join(f.root, '.devtool', 'features', ID + '.md');
    const opened = run(f, [MOVE, '001', '--to', 'kit', '--note', DATA.kitReady]);
    assert.equal(opened.status, 0, opened.out);
    const ok = run(f, [MOVE, '001', '--to', 'run', '--note', DATA.kitReady, '--tokens', '52339', '--duration-ms', '41500',
      '--agent-id', 'a1b2c3d4e5f60718', '--cache-read', '40100', '--turns', '7']);
    assert.equal(ok.status, 0, ok.out);
    const text = fs.readFileSync(p, 'utf8');
    assert.match(text, new RegExp('^- `Kit`, \\d{4}-\\d{2}-\\d{2}: attempt, 52 339 tokens \\(40 100 cache-read\\), out unknown, 42 s, 7 turns, `a1b2c3d4e5f60718` — claude-code: ' + DATA.kitReady + '\\.\\n- `Kit`, \\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}: stage exec — ' + DATA.kitReady + '\\.\\n\\n## Result', 'm'));
    const noR = run(f, [MOVE, '001', '--to', 'intent', '--note', DATA.doneRu, '--tokens', '900', '--duration-ms', '3000', '--agent-id', 'c3d4e5f6a7b80912']);
    assert.equal(noR.status, 0, noR.out);
    assert.match(fs.readFileSync(p, 'utf8'),
      new RegExp('attempt, 900 tokens \\(cache-read unknown\\), out unknown, 3 s, `c3d4e5f6a7b80912` — claude-code: ' + DATA.doneRu + '\\.' + ruSrc('board.card-move.cache_read_unknown')));
    assert.equal(run(f, ['.forma/board/check-board.cjs']).status, 0);
    assert.equal(run(f, [MOVE, '001', '--to', 'accept', '--note', 'x', '--tokens', '5']).status, 2, 'not all spend fields');
    assert.equal(run(f, [MOVE, '001', '--to', 'accept', '--note', 'x', '--tokens', 'abc', '--duration-ms', '1', '--agent-id', 'z']).status, 2);
  } finally { f.cleanup(); }
});

// --kit / --result: the zone body is written by the same call as the handover (no separate card edit).
const { spawnSync } = require('node:child_process');
const withFx = (fn) => { const f = makeFixture(); try { fn(f); } finally { f.cleanup(); } };
const move = (f, args, input) => spawnSync(process.execPath, [MOVE, ...args], { cwd: f.root, encoding: 'utf8', env: f.env, input });
const cardText = (f) => fs.readFileSync(path.join(f.root, '.devtool', 'features', ID + '.md'), 'utf8');
const zoneOf = (text, head) => text.split(/\n## /).find((z) => z.startsWith(head)) || '';

test('card-move: --kit from stdin and --result as a string - the zones filled, the board check clean', () => withFx((f) => {
  useIntentRoute(f);
  assert.equal(move(f, ['001', '--to', 'kit', '--note', 'opened']).status, 0);
  const kitBody = '- Role: run-text\n- Skill: none\n- Tool: node\n- Access: local\n- Data: card\n- Model: text, sonnet, medium\n- Channel: internal\n';
  const r1 = move(f, ['001', '--to', 'run', '--note', DATA.kitReady, '--kit', '-'], kitBody);
  assert.equal(r1.status, 0, r1.stdout + r1.stderr);
  let text = cardText(f);
  assert.match(zoneOf(text, 'Kit'), /- Role: run-text[\s\S]*- Channel: internal/);
  assert.match(text, /^status: "in-progress"$/m);
  const r2 = move(f, ['001', '--to', 'intent', '--note', DATA.doneRu, '--result', DATA.created + ' https://example.test/n/1']);
  assert.equal(r2.status, 0, r2.stdout + r2.stderr);
  text = cardText(f);
  assert.match(zoneOf(text, 'Result'), new RegExp(escRe(DATA.created) + ' https:\\/\\/example\\.test\\/n\\/1'));
  assert.match(text, /^status: "review"$/m);
  assert.equal(spawnSync(process.execPath, ['.forma/board/check-board.cjs'], { cwd: f.root, encoding: 'utf8', env: f.env }).status, 0);
}));

test('card-move: --kit replaces the zone body, does not append', () => withFx((f) => {
  useIntentRoute(f);
  move(f, ['001', '--to', 'kit', '--note', 'a']);
  const kitUnits = 'Role: run-text\nSkill: none\nTool: node\nAccess: local\nData: card\nModel: text, sonnet, medium\n';
  const r1 = move(f, ['001', '--to', 'run', '--note', 'b', '--kit', kitUnits + DATA.first]);
  assert.equal(r1.status, 0, r1.stdout + r1.stderr);
  const r2 = move(f, ['001', '--to', 'run', '--note', 'c', '--kit', kitUnits + DATA.second]);
  assert.equal(r2.status, 0, r2.stdout + r2.stderr);
  const kit = zoneOf(cardText(f), 'Kit');
  assert.match(kit, new RegExp(escRe(DATA.second)));
  assert.doesNotMatch(kit, new RegExp(escRe(DATA.first)));
}));

test('card-move: --kit/--result - only on their own handovers, no emptiness, no "## " line; the file untouched', () => withFx((f) => {
  const before = cardText(f);
  const bad = [
    [['001', '--to', 'accept', '--note', 'x', '--kit', 'z'], ruRe('board.card-move.kit_only_run')],
    [['001', '--to', 'run', '--note', 'x', '--result', 'z'], ruRe('board.card-move.result_only_intent')],
    [['001', '--to', 'run', '--note', 'x', '--kit', ''], ruRe('board.card-move.empty_value')],
    [['001', '--to', 'run', '--note', 'x', '--kit', 'a\n## ' + DATA.foreignZone + '\nb'], ruRe('board.card-move.heading_line')],
  ];
  for (const [args, re] of bad) {
    const r = move(f, args);
    assert.equal(r.status, 2, args.join(' '));
    assert.match(r.stderr, re);
  }
  assert.equal(move(f, ['001', '--to', 'run', '--note', 'x', '--kit', '-'], '  \n').status, 2, 'empty stdin');
  assert.equal(cardText(f), before);
}));

// --stage: the stage line by the same call (§6). Without --to - the line only, the status and the assignee
// do not change; the key is a closed list of seven; the text after the dash is mandatory; with --to the key
// must match the target's stage (one call - one stage line). The stage keys the test writes are status-consistent
// (the fixture card starts review/Intent): the route-stage check would flag a contradiction.
test('card-move: --stage without --to - the line only, the status and the assignee untouched', () => withFx((f) => {
  const before = cardText(f);
  const r = move(f, ['001', '--stage', 'check', '--node', 'Intent', '--note', DATA.probe]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const text = cardText(f);
  assert.match(text, new RegExp(`^- \`Intent\`, \\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}: stage check — ${DATA.probe}\\.$\\n\\n## Result`, 'm'));
  assert.equal(text.match(/^status: ".*"$/m)[0], before.match(/^status: ".*"$/m)[0], 'the status is unchanged');
  assert.equal(text.match(/^assignee: ".*"$/m)[0], before.match(/^assignee: ".*"$/m)[0], 'the assignee is unchanged');
  assert.doesNotMatch(text, /^modified: "2031-/m, 'modified is rewritten');
  assert.equal(run(f, ['.forma/board/check-board.cjs']).status, 0);
}));

test('card-move: --stage - the closed list of seven, unknown key stops before any write', () => withFx((f) => {
  const before = cardText(f);
  const r = move(f, ['001', '--stage', 'nope', '--node', 'Spec', '--note', 'x']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, ruRe('board.card-move.bad_stage', { stage: 'nope' }));
  const r2 = move(f, ['001', '--stage', 'nope', '--to', 'run', '--note', 'x']);
  assert.equal(r2.status, 2, 'the unknown key stops with --to too');
  const r3 = move(f, ['001', '--stage', '--node', 'Spec', '--note', 'x']);
  assert.equal(r3.status, 2);
  assert.match(r3.stderr, ruRe('board.card-move.stage_need_key'));
  assert.equal(cardText(f), before, 'nothing is written');
}));

test('card-move: --stage without --to - --node and the text are mandatory, spend and section flags are not accepted', () => withFx((f) => {
  const before = cardText(f);
  assert.equal(move(f, ['001', '--stage', 'check', '--note', 'x']).status, 2, 'no --node');
  assert.equal(move(f, ['001', '--stage', 'check', '--node', '9x', '--note', 'x']).status, 2, 'a bad node name');
  const noNote = move(f, ['001', '--stage', 'check', '--node', 'Intent']);
  assert.equal(noNote.status, 2, 'no text after the dash');
  assert.match(noNote.stderr, ruRe('board.card-move.need_note'));
  const withSpend = move(f, ['001', '--stage', 'check', '--node', 'Intent', '--note', 'x', '--tokens', '5', '--duration-ms', '1', '--agent-id', 'z1']);
  assert.equal(withSpend.status, 2);
  assert.match(withSpend.stderr, ruRe('board.card-move.stage_no_other_flags'));
  assert.equal(move(f, ['001', '--stage', 'check', '--node', 'Intent', '--note', 'x', '--kit', 'z']).status, 2, 'no --kit');
  assert.equal(move(f, ['003', '--stage', 'check', '--node', 'Intent', '--note', 'x']).status, 2, 'a done card is not written to');
  assert.equal(cardText(f), before);
}));

test('card-move: --stage with --to - a mismatch stops, a match writes exactly one stage line', () => withFx((f) => {
  useIntentRoute(f);
  const before = cardText(f);
  const bad = move(f, ['001', '--to', 'run', '--stage', 'check', '--note', 'x']);
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, ruRe('board.card-move.stage_to_mismatch', { stage: 'check', to: 'run' }));
  assert.equal(cardText(f), before, 'the mismatch writes nothing');
  const ok = move(f, ['001', '--to', 'intent', '--stage', 'check', '--note', DATA.doneRu]);
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  const hist = zoneOf(cardText(f), 'History');
  // the fixture card already holds one "stage check" line, so the call's own line is counted by its note:
  // exactly one line with this note (one call writes one stage line), two lines with the key in total.
  assert.equal((hist.match(new RegExp(escRe('stage check — ' + DATA.doneRu), 'g')) || []).length, 1, 'one call writes one stage line');
  assert.equal((hist.match(/stage check —/g) || []).length, 2, 'the fixture line stays, the call adds exactly one');
  assert.match(cardText(f), /^status: "review"$/m);
}));

test('card-move: core-close does not take --stage', () => withFx((f) => {
  const r = move(f, ['--to', 'core-close', '003', '--note', 'x', '--stage', 'close']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, ruRe('board.card-move.coreclose_no_other_flags'));
  const rm = move(f, ['--to', 'core-close', '003', '--note', 'x', '--model', 'sonnet']);
  assert.equal(rm.status, 2);
  assert.match(rm.stderr, ruRe('board.card-move.coreclose_no_other_flags'));
  const rr = move(f, ['--to', 'core-close', '003', '--note', 'x', '--role', 'run-code']);
  assert.equal(rr.status, 2);
  assert.match(rr.stderr, ruRe('board.card-move.coreclose_no_other_flags'));
}));

test('card-move: --model and --role on --to run (with and without --agent-id) and on --stage without --to', () => withFx((f) => {
  useIntentRoute(f);
  assert.equal(move(f, ['001', '--to', 'kit', '--note', DATA.probe]).status, 0);
  const rRunNoSpend = move(f, ['001', '--to', 'run', '--note', DATA.kitReady, '--model', 'provider/model-1:v2@main$fast', '--role', 'run-code_1.0']);
  assert.equal(rRunNoSpend.status, 0, rRunNoSpend.stdout + rRunNoSpend.stderr);
  assert.match(cardText(f), new RegExp('^- `Kit`, \\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}: stage exec \u2014 ' + DATA.kitReady + ' \\(model: provider\\/model-1:v2@main\\$fast, role: run-code_1\\.0\\)\\.$', 'm'));

  const rRunSpend = move(f, ['001', '--to', 'run', '--note', DATA.kitReady, '--model', 'sonnet', '--role', 'run-text',
    '--tokens', '1200', '--duration-ms', '4000', '--cache-read', '300', '--agent-id', 'd4e5f6a7b8c90123']);
  assert.equal(rRunSpend.status, 0, rRunSpend.stdout + rRunSpend.stderr);
  const txt = cardText(f);
  assert.match(txt, new RegExp('^- `Kit`, \\d{4}-\\d{2}-\\d{2}: attempt, 1 200 tokens \\(300 cache-read\\), out unknown, 4 s, `d4e5f6a7b8c90123` \u2014 claude-code: ' + DATA.kitReady + ' \\(model: sonnet, role: run-text\\)\\.$', 'm'));
  assert.match(txt, new RegExp('^- `Kit`, \\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}: stage exec \u2014 ' + DATA.kitReady + ' \\(model: sonnet, role: run-text\\)\\.$', 'm'));

  assert.equal(move(f, ['001', '--to', 'intent', '--note', DATA.doneRu]).status, 0);
  const rStage = move(f, ['001', '--stage', 'check', '--node', 'Intent', '--note', DATA.probe, '--model', 'opus']);
  assert.equal(rStage.status, 0, rStage.stdout + rStage.stderr);
  assert.match(cardText(f), new RegExp('^- `Intent`, \\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}: stage check \u2014 ' + DATA.probe + ' \\(model: opus\\)\\.$', 'm'));
  const rStageRole = move(f, ['001', '--stage', 'check', '--node', 'Intent', '--note', DATA.probe, '--role', 'run-check']);
  assert.equal(rStageRole.status, 0, rStageRole.stdout + rStageRole.stderr);
  assert.match(cardText(f), new RegExp('^- `Intent`, \\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}: stage check \u2014 ' + DATA.probe + ' \\(role: run-check\\)\\.$', 'm'));
  assert.equal(run(f, ['.forma/board/check-board.cjs', '001']).status, 0);
}));

test('card-move: --engine writes engine tag in stage lines and maintains unique engines list in frontmatter', () => withFx((f) => {
  assert.equal(move(f, ['001', '--to', 'kit', '--note', DATA.probe, '--engine', 'gemini']).status, 0);
  let txt = cardText(f);
  assert.match(txt, /^engines: \["gemini"\]$/m);
  assert.match(txt, new RegExp('^- `Intent`, \\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}: stage kit \u2014 ' + DATA.probe + ' \\(engine: gemini\\)\\.$', 'm'));

  const rRun = move(f, ['001', '--to', 'run', '--note', DATA.kitReady, '--engine', 'zcode', '--model', 'glm-5.3-flash', '--role', 'run-protocol-board']);
  assert.equal(rRun.status, 0, rRun.stdout + rRun.stderr);
  txt = cardText(f);
  assert.match(txt, /^engines: \["gemini", "zcode"\]$/m);
  assert.match(txt, new RegExp('^- `Kit`, \\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}: stage exec \u2014 ' + DATA.kitReady + ' \\(engine: zcode, model: glm-5\\.3-flash, role: run-protocol-board\\)\\.$', 'm'));

  const rStage = move(f, ['001', '--stage', 'exec', '--node', 'Run', '--note', DATA.probe, '--engine', 'gemini']);
  assert.equal(rStage.status, 0, rStage.stdout + rStage.stderr);
  txt = cardText(f);
  assert.match(txt, /^engines: \["gemini", "zcode"\]$/m, 'duplicate engine is not appended');
  assert.match(txt, new RegExp('^- `Run`, \\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}: stage exec \u2014 ' + DATA.probe + ' \\(engine: gemini\\)\\.$', 'm'));

  const badEng = move(f, ['001', '--stage', 'exec', '--node', 'Run', '--note', 'x', '--engine', 'BAD ENGINE']);
  assert.equal(badEng.status, 2);
  assert.equal(cardText(f), txt, 'invalid --engine leaves card untouched');
  assert.equal(run(f, ['.forma/board/check-board.cjs', '001']).status, 0);
}));

test('card-move: invalid or empty --model/--role values exit 2 leaving card untouched', () => withFx((f) => {
  const before = cardText(f);
  const badArgs = [
    ['001', '--to', 'kit', '--note', 'x', '--model'],
    ['001', '--to', 'kit', '--note', 'x', '--model', ''],
    ['001', '--to', 'kit', '--note', 'x', '--model', '   '],
    ['001', '--to', 'kit', '--note', 'x', '--model', 'bad model'],
    ['001', '--to', 'kit', '--note', 'x', '--model', 'bad`model'],
    ['001', '--to', 'kit', '--note', 'x', '--model', 'bad\u2014model'],
    ['001', '--to', 'kit', '--note', 'x', '--model', 'bad\nmodel'],
    ['001', '--to', 'kit', '--note', 'x', '--role'],
    ['001', '--to', 'kit', '--note', 'x', '--role', ''],
    ['001', '--to', 'kit', '--note', 'x', '--role', '   '],
    ['001', '--to', 'kit', '--note', 'x', '--role', 'bad/role'],
    ['001', '--to', 'kit', '--note', 'x', '--role', 'bad role'],
    ['001', '--to', 'kit', '--note', 'x', '--role', 'bad`role'],
    ['001', '--to', 'kit', '--note', 'x', '--role', 'bad\u2014role'],
    ['001', '--stage', 'check', '--node', 'Intent', '--note', 'x', '--model', 'invalid space'],
  ];
  for (const args of badArgs) {
    const r = move(f, args);
    assert.equal(r.status, 2, 'expected exit 2 for: ' + args.join(' '));
  }
  assert.equal(cardText(f), before, 'card must stay untouched on invalid --model/--role');
}));

test('card-move: per-card lease-lock blocks live PID (code 6) and reclaims dead PID', () => withFx((f) => {
  const before = cardText(f);
  const lockDir = path.join(f.root, '.forma', 'dashboard', '.cache', 'locks');
  const lockFile = path.join(lockDir, ID + '.lock');
  fs.mkdirSync(lockDir, { recursive: true });
  fs.writeFileSync(lockFile, `other-actor\t${process.pid}\t1\t1\n`, 'utf8');
  const busy = move(f, ['001', '--to', 'kit', '--note', DATA.probe]);
  assert.equal(busy.status, 6, busy.stdout + busy.stderr);
  assert.equal(cardText(f), before, 'card untouched when locked by live PID');
  fs.unlinkSync(lockFile);

  const { isPidAlive } = require('../skills/forma/core/scripts/lease-lock.cjs');
  let deadPid = 999999;
  while (isPidAlive(deadPid)) deadPid -= 1;
  const nowTs = Date.now();
  fs.writeFileSync(lockFile, `dead-actor\t${deadPid}\t${nowTs}\t${nowTs}\n`, 'utf8');
  const ok = move(f, ['001', '--to', 'kit', '--note', DATA.probe]);
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.equal(fs.existsSync(lockFile), false, 'lock released after move');
}));

test('card-move: --to intent auto-populates empty/placeholder Result from --note and refuses placeholder note', () => withFx((f) => {
  useIntentRoute(f);
  const p = path.join(f.root, '.devtool', 'features', ID + '.md');
  const orig = fs.readFileSync(p, 'utf8');
  const withPlaceholder = orig.replace(/## Result[\s\S]*$/, '## Result\n<!-- pending -->\n\u2014\n');
  fs.writeFileSync(p, withPlaceholder, 'utf8');

  const badNote = move(f, ['001', '--to', 'intent', '--note', 'TBD']);
  assert.equal(badNote.status, 2);
  assert.match(badNote.stderr, ruRe('board.card-move.result_empty_on_intent'));
  assert.equal(fs.readFileSync(p, 'utf8'), withPlaceholder, 'placeholder note leaves card untouched');

  const badRes = move(f, ['001', '--to', 'intent', '--result', '\u2014', '--note', DATA.doneRu]);
  assert.equal(badRes.status, 2);
  assert.match(badRes.stderr, ruRe('board.card-move.result_empty_on_intent'));
  assert.equal(fs.readFileSync(p, 'utf8'), withPlaceholder, 'placeholder --result leaves card untouched');

  const ok = move(f, ['001', '--to', 'intent', '--note', DATA.doneRu]);
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  const resZone = zoneOf(cardText(f), 'Result');
  assert.match(resZone, new RegExp('^- ' + escRe(DATA.doneRu) + '$', 'm'));
  assert.equal(run(f, ['.forma/board/check-board.cjs', '001']).status, 0);
}));

test('card-move: --to kit blocks exhausted attempt budget unless --force-budget is passed', () => withFx((f) => {
  const p = path.join(f.root, '.devtool', 'features', ID + '.md');
  const orig = fs.readFileSync(p, 'utf8');
  const secondAttempt = '- `Run`, 2031-01-02: attempt, 5000 tokens (1000 cache-read), 10 s, `b2c3d4e5f6071829` \u2014 claude-code: second pass.';
  const atLimit = orig.replace('\n\n## Result', '\n' + secondAttempt + '\n\n## Result');
  fs.writeFileSync(p, atLimit, 'utf8');

  const blocked = move(f, ['001', '--to', 'kit', '--note', DATA.probe]);
  assert.equal(blocked.status, 2);
  assert.match(blocked.stderr, ruRe('board.card-move.budget_exhausted', { id: ID, budget: '2', attempts: '2', executor: 'Run' }));
  assert.equal(fs.readFileSync(p, 'utf8'), atLimit, 'exhausted budget leaves card untouched');

  const forced = move(f, ['001', '--to', 'kit', '--note', DATA.probe, '--force-budget']);
  assert.equal(forced.status, 0, forced.stdout + forced.stderr);
  const updated = fs.readFileSync(p, 'utf8');
  assert.match(updated, /^status: "todo"$/m);
  assert.match(updated, /^assignee: "Kit"$/m);
  assert.match(updated, /budget override/);
}));

test('card-move: --to intent on route-7 auto-hydrates Run spend via card-subagent-spend.cjs', () => withFx((f) => {
  const p = path.join(f.root, '.devtool', 'features', ID + '.md');
  const orig = fs.readFileSync(p, 'utf8');
  const route7Card = orig
    .replace('status: "review"', 'status: "in-progress"')
    .replace('assignee: "Intent"', 'assignee: "Run"')
    .replace('"route-4"', '"route-7"')
    .replace(/Role: Kit .*$/m, 'Role: run-text\nSkill: none\nTool: node\nAccess: local\nData: card\nModel: text, haiku, light')
    .replace(/- `Kit`, 2031-01-02: attempt[^\n]*\n/, '- `Plumb`, 2031-01-01: role run-text fits.\n')
    .replace(/- `Intent`, 2031-01-02: stage check[^\n]*\n/, '')
    .replace(/## Result[\s\S]*$/, '## Result\n');
  fs.writeFileSync(p, route7Card, 'utf8');

  const spendScript = path.join(f.root, '.forma', 'scripts', 'card-subagent-spend.cjs');
  fs.mkdirSync(path.dirname(spendScript), { recursive: true });
  fs.writeFileSync(spendScript, [
    'const fs = require("fs");',
    'const card = process.argv[2];',
    'const id = process.argv[3] || "agent_auto01";',
    'const txt = fs.readFileSync(card, "utf8");',
    'const line = "- `Run`, 2031-01-02: attempt, 1500 tokens (300 cache-read), 12 out, 4 s, `" + id + "` \\u2014 claude-code: hydrated.";',
    'fs.writeFileSync(card, txt.replace("\\n\\n## Result", "\\n" + line + "\\n\\n## Result"), "utf8");',
  ].join('\n'), 'utf8');

  const res = move(f, ['001', '--to', 'intent', '--note', DATA.doneRu, '--agent-id', 'agent_hydrate01']);
  assert.equal(res.status, 0, res.stdout + res.stderr);
  const updated = fs.readFileSync(p, 'utf8');
  assert.match(updated, /^status: "review"$/m);
  assert.match(updated, /^- `Run`, \d{4}-\d{2}-\d{2}: attempt, .*`agent_hydrate01`/m);
  assert.match(zoneOf(updated, 'Result'), new RegExp('^- ' + escRe(DATA.doneRu) + '$', 'm'));
  assert.equal(run(f, ['.forma/board/check-board.cjs', '001']).status, 0);
}));

test('card-move: Epic 10 (Executor/template) blocks --to intent as short Core contour', () => withFx((f) => {
  const p = path.join(f.root, '.devtool/features/card-001-nastroit-sborku-primera.md');
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/^epic: ".*"$/m, 'epic: "10. Project template"'));
  const before = cardText(f);
  const r = move(f, ['001', '--to', 'intent', '--note', DATA.doneRu]);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /Epic 10 \(Executor\/template\).*without an Intent stage/);
  assert.equal(cardText(f), before, 'blocked transition leaves card untouched');
}));
