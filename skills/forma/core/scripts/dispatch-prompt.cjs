#!/usr/bin/env node
'use strict';

// Dispatch prompt templates for the protocol's five nodes (AGENTS.md section 4, section 6) - the single
// auditable place where the dispatcher's call prompts are built. Each template carries: the
// position marker (first line of every handoff), the card address (the card is the whole
// instruction - the dispatch message never retells it), and the return format.
//
// Input scrubbing is done by a script, not a model (prohibition 17, applied to the *input*
// of our own nodes): free-text passed with --note (and the card content, when embedded)
// goes through the same scrub as the Plumb's external executor (plumb-scrub.cjs). Fail-closed:
// if a secret-like residue remains, no prompt is printed - exit 2.
//
// For node Run, --with-task embeds the whole clean card and kit with the `## History` zone cut
// (prohibition 7); the other nodes keep the Task zone only. The position marker of section 4 is
// verified on the first line of every built prompt.
//
// Usage:
//   node .forma/scripts/dispatch-prompt.cjs --node Kit --card .devtool/features/card-NNN-....md \
//        --marker <holding course|counting cost|assembling|preserving> [--engine <engine-id>] [--note "free text"] [--with-task]
//   node .forma/scripts/dispatch-prompt.cjs --self-test
//
// The marker is the sender's explicit position decision (law section 4) - there is no default: a build
// without an explicit --marker is rejected with a named problem, same as a marker outside the four.
// Exit: 0 prompt printed, 1 usage/validation error, 2 scrub refused (secret-like residue).

const fs = require('fs');
const path = require('path');
const { extractTask, loadSecrets, scrub, residue } = require('./plumb-scrub.cjs');
function getFormaTrace() {
  try { return require('./forma-trace.cjs'); } catch { return null; }
}
// The route gate and the clean-card rule (AGENTS.md section 2, section 4, prohibition 7): the installed
// layout (.forma/scripts -> .forma/rules) first, then the protocol source; the dual-path pattern of the core.
const ROUTE_GUARD = [
  path.resolve(__dirname, '../rules/guard-route-transition.cjs'),
  path.resolve(__dirname, '../../.forma/rules/guard-route-transition.cjs'),
  path.resolve(__dirname, '../../../core/rules/guard-route-transition.cjs'),
].find((p) => fs.existsSync(p));
const { checkPositionMarker, cleanCardForRun } = require(ROUTE_GUARD);

const MARKERS = ['holding course', 'counting cost', 'assembling', 'preserving'];
const NODES = ['Intent', 'Spec', 'Kit', 'Run', 'Core'];

// One template per node. The marker opens the prompt; the card path is the assignment;
// the return format closes it. Templates are neutral - no project traces (prohibition 16).
const TEMPLATES = {
  Intent: [
    '{marker}',
    'Goal address: {card}',
    'Read the card in full before acting. You speak with the human; the card is the whole instruction.',
    'Return: one line \u2014 marker, card address, what you decided and who you handed it to.'
  ].join('\n'),
  Spec: [
    '{marker}',
    'Card address: {card}',
    'Read the card in full. Slice by the card\'s criterion; name the attempt budget per card.',
    'Return: one line \u2014 marker, card address, the route label and the leading role you chose.'
  ].join('\n'),
  Kit: [
    '{marker}',
    'Card address: {card}',
    'Read the card in full. A below-threshold Plumb reading belongs to Kit: create or extend the role in the catalog, leave `role created: <role>` / `role extended: <role>` in ## History and re-test it with the same call. A below-threshold ## Kit written by Spec is a breach, not a kit.',
    'Fill the six kit units; check paths exist before handoff.',
    'Return: one line \u2014 marker, card address, the role delta and the board move you made.'
  ].join('\n'),
  Run: [
    '{marker}',
    'Card address: {card}',
    'Read ## Task and ## Kit of the card; execute only what they name. A missing kit unit is a stop, not improvisation.',
    'Return: one line \u2014 marker, card address, what was done against the readiness criterion.'
  ].join('\n'),
  Core: [
    '{marker}',
    'Card address: {card}',
    'Read the cycle\'s cards together before the verdict; the criterion is the card\'s, not yours.',
    'Return: one line \u2014 marker, card address, verdict (reached / not reached) and the reason.'
  ].join('\n')
};

function findCorePrechecks(root) {
  const dir = path.join(root || process.cwd(), '.forma', 'living');
  try {
    return fs.readdirSync(dir)
      .filter((n) => /^core-precheck-.*\.json$/i.test(n))
      .sort()
      .map((n) => '.forma/living/' + n);
  } catch {
    return [];
  }
}

function loadBoardsContract(root) {
  const base = root ? path.resolve(root) : process.cwd();
  const candidates = [
    path.join(base, '.forma', 'board', 'boards.json'),
    path.join(base, '.forma', 'protocol', 'skills', 'forma', 'core', 'board', 'boards.json'),
    path.resolve(__dirname, '../board/boards.json'),
  ];
  for (const file of candidates) {
    try {
      if (!fs.existsSync(file)) continue;
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (raw && Array.isArray(raw.boards) && raw.boards.length) {
        return {
          boards: raw.boards,
          legacy_route_map: (raw.legacy_route_map && typeof raw.legacy_route_map === 'object') ? raw.legacy_route_map : {},
        };
      }
    } catch { /* try next */ }
  }
  return null;
}

function resolveBoardForCard(cardPath, contract, explicitEpic) {
  if (!contract || !Array.isArray(contract.boards)) return null;
  const findByHint = (hint) => {
    if (hint == null) return null;
    const s = String(hint).trim();
    if (!s) return null;
    const numM = /^(\d+)(?:\b|\.)/.exec(s);
    if (numM) {
      const n = Number(numM[1]);
      return contract.boards.find((b) => Number(b.number) === n) || null;
    }
    const low = s.toLowerCase();
    return contract.boards.find((b) => String(b.code || '').toLowerCase() === low
      || String(b.owner || '').toLowerCase() === low) || null;
  };
  if (explicitEpic != null) {
    const byExplicit = findByHint(explicitEpic);
    if (byExplicit) return byExplicit;
  }
  if (!cardPath) return null;
  try {
    if (!fs.existsSync(cardPath)) return null;
    const md = fs.readFileSync(cardPath, 'utf8');
    const epM = /^\s*epic\s*:\s*"?([^"\n]*)"?\s*$/m.exec(md);
    if (epM) {
      const byEpic = findByHint(epM[1]);
      if (byEpic) return byEpic;
    }
    const lblM = /^\s*labels\s*:\s*\[([^\]\n]*)\]/m.exec(md);
    if (lblM && contract.legacy_route_map) {
      const labels = lblM[1].split(',').map((x) => x.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
      for (const l of labels) {
        const mapped = contract.legacy_route_map[l];
        if (mapped && mapped.epic != null) {
          const byRoute = findByHint(mapped.epic);
          if (byRoute) return byRoute;
        }
      }
    }
  } catch { /* ignore unreadable card */ }
  return null;
}

function build({ node, card, marker, note, withTask, root, engine, epic, trace }) {
  const problems = [];
  if (!NODES.includes(node)) problems.push('node "' + node + '" is not one of ' + NODES.join('|'));
  if (!MARKERS.includes(marker)) problems.push('marker "' + marker + '" is not one of ' + MARKERS.join('|'));
  if (!card) problems.push('card path is required');
  if (problems.length) return { problems };

  const contract = loadBoardsContract(root);
  const board = resolveBoardForCard(card, contract, epic);
  if (board && Number(board.number) === 5 && node === 'Intent') {
    return {
      problems: [
        'Epic 5 (Core/balance) internal slots belong to Core, never Intent (stage_chain: '
        + (Array.isArray(board.stage_chain) ? board.stage_chain.join(' -> ') : 'spec:core -> kit:core -> run:core -> human:human -> core:core')
        + ')',
      ],
    };
  }

  const siteHosts = new Set();
  const secrets = loadSecrets(root, siteHosts);
  let pieces = [];
  if (note) {
    const s = scrub(note, secrets, siteHosts);
    pieces.push({ text: s.text, counts: s.counts, kind: 'note' });
  }
  if (withTask) {
    const md = fs.readFileSync(card, 'utf8');
    const task = extractTask(md);
    if (!task) return { problems: ['card has no ## Task zone (required with --with-task)'] };
    // `Run` gets the clean card and kit - the History zone is cut before the doer sees it (prohibition 7);
    // the other nodes keep the Task zone only.
    const isRun = node === 'Run';
    const body = isRun ? cleanCardForRun(md) : task;
    const s = scrub(body, secrets, siteHosts);
    pieces.push({ text: s.text, counts: s.counts, kind: isRun ? 'card' : 'task' });
  }

  let prompt = (TEMPLATES[node] || '')
    .replace('{marker}', marker)
    .replace('{card}', card);
  if (board) {
    const chain = Array.isArray(board.stage_chain) ? board.stage_chain.join(' -> ') : '';
    prompt += '\nEpic contract: #' + board.number + ' ' + board.code + '/' + board.owner
      + ' | lane=' + (board.lane_class || 'workshop')
      + ' | approval=' + (board.approval_mode || 'human_required')
      + (chain ? ' | chain=' + chain : '');
  }
  if (node === 'Spec' || node === 'Kit') {
    const activeEngine = String(engine || process.env.FORMA_ENGINE || '').trim();
    if (activeEngine) prompt += '\nActive engine: ' + activeEngine;
  }
  if (node === 'Core') {
    const prechecks = findCorePrechecks(root);
    if (prechecks.length) {
      prompt += '\nCheck .forma/living/core-precheck-*.json before the verdict: ' + prechecks.join(', ');
    } else {
      prompt += '\nIf .forma/living/core-precheck-*.json exists, check it before the verdict.';
    }
  }
  for (const p of pieces) {
    const why = residue(p.text, secrets);
    if (why.length) return { refused: why, kind: p.kind };
    const label = p.kind === 'note'
      ? 'Dispatch note (scrubbed): ' + p.text
      : p.kind === 'card'
        ? 'Card (scrubbed, History removed):\n' + p.text
        : 'Task zone (scrubbed):\n' + p.text;
    prompt += '\n\n' + label;
  }
  const ft = getFormaTrace();
  if (ft && typeof ft.getTracePromptBlock === 'function'
    && (trace === true || (trace !== false && ft.isTraceActive(root, { card })))) {
    prompt += ft.getTracePromptBlock(node, { isHelper: false });
  }
  // The position marker of section 4 opens the handoff: its absence or a foreign first line is a named problem.
  const markerCheck = checkPositionMarker(prompt);
  if (!markerCheck.ok) return { problems: [markerCheck.reason] };
  return { prompt };
}

function selfTest() {
  let failed = 0;
  const ok = (name, cond) => { console.log((cond ? 'ok  ' : 'FAIL') + ' ' + name); if (!cond) failed = 1; };

  const good = build({ node: 'Kit', card: '.devtool/features/x.md', marker: 'assembling', note: 'see file C:/Users/me/secret.txt', root: process.cwd() });
  ok('valid build produces a prompt', !!good.prompt);
  ok('prompt opens with the marker', good.prompt && good.prompt.startsWith('assembling'));
  ok('prompt carries the card address', good.prompt && good.prompt.includes('.devtool/features/x.md'));
  ok('path in note is scrubbed', good.prompt && !/C:\/Users/.test(good.prompt));

  const badMarker = build({ node: 'Kit', card: 'x.md', marker: 'just do it', root: process.cwd() });
  ok('unknown marker is rejected with a named problem', (badMarker.problems || []).some(p => p.includes('marker')));

  const noMarker = build({ node: 'Kit', card: 'x.md', root: process.cwd() });
  ok('missing --marker is rejected with a named problem', (noMarker.problems || []).some(p => p.includes('marker')));

  const badNode = build({ node: 'Writer', card: 'x.md', marker: 'assembling', root: process.cwd() });
  ok('unknown node is rejected with a named problem', (badNode.problems || []).some(p => p.includes('node')));

  const secret = build({ node: 'Run', card: 'x.md', marker: 'preserving', note: 'password = hunter2secret', root: process.cwd() });
  ok('credential assignment is refused fail-closed', Array.isArray(secret.refused) && secret.refused.length > 0);

  const os = require('os');
  const tmpBase = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
    ? process.env.FORMA_TEST_TMP
    : os.tmpdir();
  const tmp = fs.mkdtempSync(path.join(tmpBase, 'dispatch-prompt-'));
  try {
    const probe = path.join(tmp, 'probe-card.md');
    const day = new Date().toISOString().slice(0, 10);
    fs.writeFileSync(probe, ['---', 'id: "probe"', 'status: "in-progress"', 'assignee: "Run"', '---',
      '# probe', '', '## Task', 'do the probe', '', '## Kit', '- Role: fixture', '',
      '## History', '- `Run`, ' + day + ': attempt, a past failure', '', '## Result', ''].join('\n'));
    const runCard = build({ node: 'Run', card: probe, marker: 'holding course', withTask: true, root: tmp });
    ok('Run prompt embeds the clean card and kit', runCard.prompt
      && /do the probe/.test(runCard.prompt) && /Role: fixture/.test(runCard.prompt));
    ok('Run prompt cuts the History zone (prohibition 7)', runCard.prompt
      && !/## History/.test(runCard.prompt) && !/past failure/.test(runCard.prompt));
    const kitCard = build({ node: 'Kit', card: probe, marker: 'assembling', withTask: true, root: tmp });
    ok('another node keeps the Task zone only', kitCard.prompt
      && /do the probe/.test(kitCard.prompt) && !/Role: fixture/.test(kitCard.prompt));

    const specEng = build({ node: 'Spec', card: probe, marker: 'holding course', root: tmp, engine: 'sample-eng' });
    ok('Spec prompt carries Active engine when engine given', specEng.prompt && specEng.prompt.includes('Active engine: sample-eng'));
    const prevEnvEng = process.env.FORMA_ENGINE;
    process.env.FORMA_ENGINE = 'env-eng';
    try {
      const kitEnv = build({ node: 'Kit', card: probe, marker: 'assembling', root: tmp });
      ok('Kit prompt carries Active engine from FORMA_ENGINE', kitEnv.prompt && kitEnv.prompt.includes('Active engine: env-eng'));
    } finally {
      if (prevEnvEng === undefined) delete process.env.FORMA_ENGINE;
      else process.env.FORMA_ENGINE = prevEnvEng;
    }

    const coreNoPre = build({ node: 'Core', card: probe, marker: 'holding course', root: tmp });
    ok('Core prompt mentions .forma/living/core-precheck-*.json hint', coreNoPre.prompt
      && coreNoPre.prompt.includes('.forma/living/core-precheck-*.json'));
    const livingDir = path.join(tmp, '.forma', 'living');
    fs.mkdirSync(livingDir, { recursive: true });
    fs.writeFileSync(path.join(livingDir, 'core-precheck-epic1.json'), '{}', 'utf8');
    const coreWithPre = build({ node: 'Core', card: probe, marker: 'holding course', root: tmp });
    ok('Core prompt lists existing core-precheck-*.json files', coreWithPre.prompt
      && coreWithPre.prompt.includes('.forma/living/core-precheck-epic1.json'));

    const epic7 = build({ node: 'Run', card: probe, marker: 'holding course', root: tmp, epic: 7 });
    ok('Epic 7 prompt carries stage_chain, approval_mode, and lane_class from boards.json', epic7.prompt
      && epic7.prompt.includes('lane=production')
      && epic7.prompt.includes('approval=human_on_accept')
      && epic7.prompt.includes('kit:plumb/kit?'));

    const epic5Intent = build({ node: 'Intent', card: probe, marker: 'holding course', root: tmp, epic: 5 });
    ok('Epic 5 rejects Intent node (Core internal slots only)', (epic5Intent.problems || []).some((p) => p.includes('Epic 5')));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  process.exit(failed);
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('--self-test')) selfTest();
  const a = { node: null, card: null, marker: null, note: null, withTask: false, root: process.cwd(), engine: null, epic: null, trace: undefined };
  for (let i = 0; i < argv.length; i++) {
    const v = argv[i];
    if (v === '--node') a.node = argv[++i];
    else if (v === '--card') a.card = argv[++i];
    else if (v === '--marker') a.marker = argv[++i];
    else if (v === '--note') a.note = argv[++i];
    else if (v === '--with-task') a.withTask = true;
    else if (v === '--root') a.root = path.resolve(argv[++i]);
    else if (v === '--engine') a.engine = argv[++i];
    else if (v === '--epic') a.epic = argv[++i];
    else if (v === '--trace') a.trace = true;
    else { console.error('unknown argument: ' + v); process.exit(1); }
  }
  const r = build(a);
  if (r.problems) { for (const p of r.problems) console.error(p); process.exit(1); }
  if (r.refused) { console.error('refused: ' + r.kind + ' not included \u2014 ' + r.refused.join('; ')); process.exit(2); }
  console.log(r.prompt);
}

if (require.main === module) main();
module.exports = { MARKERS, NODES, TEMPLATES, loadBoardsContract, resolveBoardForCard, build };
