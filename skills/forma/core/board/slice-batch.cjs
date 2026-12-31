#!/usr/bin/env node
'use strict';

/**
 * slice-batch.cjs - Spec batch wave slicer (boards.json v2.0: direct Run vs Kit split).
 *
 * Reads a wave specification JSON (`{ epic, goal, wave, engine, cards }`), creates each
 * card via new-card.cjs in `backlog/Spec`, runs Plumb + Broker, and routes each card:
 *   - above threshold (leader >= 80, gap >= 40, noul >= 0.75, clarity >= 3) with a valid
 *     catalog role: fills all 6 canonical ## Kit units + Constraints + Verification,
 *     skips conditional Kit, and hands off via card-move.cjs --to run --node Spec (or sets
 *     todo/Run when an `after` dependency is still pending).
 *   - below threshold (or fallback / missing role profile): leaves ## Kit empty and moves
 *     --to kit --node Spec (todo/Kit).
 *
 * Usage:
 *   node slice-batch.cjs --spec <wave.json> [--root <dir>] [--engine gemini] [--dry] [--self-test] [--help]
 *
 * Pure Node.js .cjs, zero external dependencies, strict ASCII (prohibition-19),
 * zero project traces (prohibition-16).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const { loadBoardContract } = require('./checks/board-steward.cjs');

const NL = String.fromCharCode(10);
const DEFAULT_THRESHOLDS = { leader: 80, gap: 40, noul: 0.75, clarity: 3 };

const HELP = [
  'slice-batch.cjs - batch wave slicer for Spec (v2.0 direct Run vs Kit split).',
  '',
  'Usage:',
  '  node slice-batch.cjs --spec <wave.json> [--root <dir>] [--engine gemini] [--dry] [--self-test] [--help]',
  '',
  'Flags:',
  '  --spec <file>   Wave JSON specification { epic, goal, wave, engine, cards }.',
  '  --root <dir>    Target project root (defaults to parent of .forma or cwd).',
  '  --engine <id>   Engine id for Plumb and Broker (default: spec.engine or "gemini").',
  '  --dry           Simulate creation and routing without mutating board files.',
  '  --self-test     Run isolated self-test in temp dir and exit 0 on PASS.',
  '  --help          Print this usage reference.',
].join(NL);

function die(msg, code = 1) {
  console.error('slice-batch: ' + msg);
  process.exit(code);
}

function parseArgs(argv) {
  const opts = { spec: null, root: null, engine: null, dry: false, selfTest: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    const nextVal = () => {
      const v = argv[i + 1];
      if (v === undefined || String(v).startsWith('--')) die(a + ' requires a value', 2);
      i += 1;
      return v;
    };
    if (a === '--spec') opts.spec = nextVal();
    else if (a === '--root') opts.root = path.resolve(nextVal());
    else if (a === '--engine') opts.engine = nextVal();
    else if (a === '--dry') opts.dry = true;
    else if (a === '--self-test' || a === '--selftest') opts.selfTest = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else die('unknown flag: ' + a, 2);
  }
  return opts;
}

function defaultRoot() {
  const cand = path.resolve(__dirname, '..', '..');
  if (fs.existsSync(path.join(cand, 'project', 'config', 'PROJECT.md'))) return cand;
  return process.cwd();
}

function resolveCorePaths(root) {
  const pick = (installedRel, fallbackRel) => {
    const inst = path.join(root, installedRel);
    if (fs.existsSync(inst)) return inst;
    return path.resolve(__dirname, fallbackRel);
  };
  return {
    newCard: pick(path.join('.forma', 'board', 'new-card.cjs'), 'new-card.cjs'),
    cardMove: pick(path.join('.forma', 'board', 'card-move.cjs'), 'card-move.cjs'),
    checkBoard: pick(path.join('.forma', 'board', 'check-board.cjs'), 'check-board.cjs'),
    plumbRun: pick(path.join('.forma', 'plumb', 'plumb-run.cjs'), '../plumb/plumb-run.cjs'),
    brokerPreset: pick(path.join('.forma', 'scripts', 'broker-preset.cjs'), '../scripts/broker-preset.cjs'),
    guardRunRole: pick(path.join('.forma', 'rules', 'guard-run-role.cjs'), '../rules/guard-run-role.cjs'),
    cardLib: pick(path.join('.forma', 'dashboard', 'lib', 'card.cjs'), '../dashboard/lib/card.cjs'),
  };
}

function readEpicLanes(root) {
  const projectMdPath = path.join(root, 'project', 'config', 'PROJECT.md');
  if (!fs.existsSync(projectMdPath)) throw new Error('missing PROJECT.md at ' + projectMdPath);
  const md = fs.readFileSync(projectMdPath, 'utf8');
  const lanes = new Map();
  for (const m of md.matchAll(/^\|\s*`([a-z-]+)`\s*\|\s*([^|]+?)\s*\|/gm)) {
    lanes.set(m[1], m[2].trim());
  }
  return lanes;
}

function resolveKindAndType(spec, card, lanes, boards = []) {
  const cardTypes = new Set(['work', 'tooling', 'decision']);
  let kind = null;
  let type = card.type && cardTypes.has(card.type) ? card.type : null;
  if (card.kind && lanes.has(card.kind)) kind = card.kind;
  else if (card.kind && cardTypes.has(card.kind)) type = type || card.kind;
  if (!kind && spec.epic != null) {
    const epicKey = String(spec.epic).trim();
    if (lanes.has(epicKey)) kind = epicKey;
    else if (/^\d+$/.test(epicKey) && Array.isArray(boards)) {
      const byNum = boards.find((b) => b.number === Number(epicKey));
      if (byNum && lanes.has(byNum.code)) kind = byNum.code;
    }
    if (!kind) {
      for (const [k, v] of lanes.entries()) {
        if (v === epicKey) { kind = k; break; }
      }
    }
  }
  if (!kind && spec.goal && String(spec.goal).startsWith('goal-')) {
    const g = String(spec.goal).slice(5);
    if (lanes.has(g)) kind = g;
  }
  if (!kind) throw new Error('cannot resolve epic kind from wave spec or card');
  return { kind, type };
}

function normalizeAfterList(afterRaw) {
  if (!afterRaw) return [];
  const list = Array.isArray(afterRaw) ? afterRaw : [afterRaw];
  return list
    .map((x) => String(x || '').trim().replace(/^after-/, '').replace(/^card-/, ''))
    .filter((x) => /^\d+$/.test(x))
    .map((x) => x.padStart(3, '0'));
}

function runNodeScript(scriptPath, args, opts = {}) {
  const r = spawnSync(process.execPath, [scriptPath, ...args], {
    cwd: opts.cwd || process.cwd(),
    encoding: 'utf8',
    windowsHide: true,
    input: opts.input,
  });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

function buildNewCardArgs(ctx) {
  const { root, spec, card, kind, type, dry } = ctx;
  const args = [
    '--root', root,
    '--kind', kind,
    '--title', String(card.title || '').trim(),
    '--status', 'backlog',
    '--assignee', 'Spec',
    '--node', 'Spec',
    '--stage', 'card',
    '--priority', String(card.priority || spec.priority || 'medium'),
    '--no-graph',
  ];
  if (type) args.push('--type', type);
  const goal = card.goal || spec.goal;
  if (goal) args.push('--goal', String(goal));
  const wave = card.wave || spec.wave;
  if (wave != null) args.push('--wave', String(wave));
  for (const dep of normalizeAfterList(card.after)) args.push('--after', dep);
  const fromList = card.from != null ? (Array.isArray(card.from) ? card.from : [card.from]) : (spec.from != null ? (Array.isArray(spec.from) ? spec.from : [spec.from]) : []);
  for (const f of fromList) {
    const val = String(f || '').trim();
    if (val) args.push('--from', val);
  }
  if (card.delivers) args.push('--delivers', String(card.delivers));
  if (card.criterion) args.push('--criterion', String(card.criterion));
  args.push('--budget', String(card.budget != null ? card.budget : 3));
  if (card.next) args.push('--next', String(card.next));
  if (dry) args.push('--dry');
  return args;
}

function parseCreatedCardRel(stdout) {
  const lines = String(stdout || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const l of lines) {
    if (l.endsWith('.md') && l.includes('.devtool/features/')) return l;
  }
  return null;
}

function extractCardCode(relPath) {
  const base = path.basename(relPath, '.md');
  const m = base.match(/^(card-(\d+))/);
  return { id: base, shortId: m ? m[1] : base, num: m ? m[2] : '' };
}

function defaultPlumbRunner(paths) {
  return ({ cardFile, root, engine }) => {
    const r = runNodeScript(paths.plumbRun, [cardFile, '--root', root, '--engine', engine, '--write'], { cwd: root });
    const raw = (r.stdout || '').trim();
    if (!raw) return { fallback: 'local', reason: 'empty plumb output (exit ' + r.status + ')' };
    try {
      return JSON.parse(raw);
    } catch {
      return { fallback: 'local', reason: 'unparseable plumb output' };
    }
  };
}

function defaultBrokerRunner(paths) {
  return ({ root, engine, profile }) => {
    const prof = profile || 'code-implementation';
    const r = runNodeScript(
      paths.brokerPreset,
      ['--resolve', '--engine', engine, '--node', 'Run', '--profile', prof, '--json', '--root', root],
      { cwd: root }
    );
    const raw = (r.stdout || '').trim();
    try {
      return JSON.parse(raw);
    } catch {
      return { ok: false, reason: 'broker parse failed (exit ' + r.status + ')' };
    }
  };
}

function evaluatePlumbResult(plumbMod, res, root) {
  if (!res || res.fallback || !res.choice || !res.score) {
    return { passed: false, reason: (res && res.reason) || 'plumb fallback', lead: 0, gap: 0, noul: null, clarity: null };
  }
  const t = (typeof plumbMod.readThresholds === 'function' && plumbMod.readThresholds(root, 'jev')) || DEFAULT_THRESHOLDS;
  const probs = Object.entries(res.choice.probabilities || {}).sort((a, b) => b[1] - a[1]);
  const lead = probs[0] ? Number(probs[0][1]) : Number(res.choice.confidence || 0);
  const second = probs[1] ? Number(probs[1][1]) : 0;
  const gap = lead - second;
  const leadNoul = res.noul && typeof res.noul[res.choice.role] === 'number' ? res.noul[res.choice.role] : null;
  const clarity = typeof res.score.clarity === 'number' ? res.score.clarity : null;
  const noulMin = t.noul <= 1 ? t.noul : t.noul / 100;
  const misses = [];
  if (lead < t.leader) misses.push('leader ' + lead + ' < ' + t.leader);
  if (gap < t.gap) misses.push('gap ' + gap + ' < ' + t.gap);
  if (leadNoul === null || leadNoul < noulMin) misses.push('noul ' + leadNoul + ' < ' + noulMin);
  if (clarity === null || clarity < t.clarity) misses.push('clarity ' + clarity + ' < ' + t.clarity);
  return { passed: misses.length === 0, reason: misses.join('; '), lead, gap, noul: leadNoul, clarity };
}

function appendHistoryLine(cardFile, line) {
  const md = fs.readFileSync(cardFile, 'utf8');
  const nl = md.includes('\r\n') ? '\r\n' : '\n';
  const lines = md.split(/\r?\n/);
  const histIdx = lines.findIndex((l) => /^##\s+(?:History|\u0418\u0441\u0442\u043e\u0440\u0438\u044f)\b/i.test(l));
  if (histIdx < 0) throw new Error('missing ## History zone in ' + cardFile);
  let end = lines.findIndex((l, idx) => idx > histIdx && /^##\s/.test(l));
  if (end < 0) end = lines.length;
  let at = end;
  while (at > histIdx + 1 && lines[at - 1].trim() === '') at -= 1;
  lines.splice(at, 0, line);
  fs.writeFileSync(cardFile, lines.join(nl), 'utf8');
}

function ensurePlumbHistory({ cardFile, plumbMod, plumbRes, evalRes, root }) {
  const md = fs.readFileSync(cardFile, 'utf8');
  if (/^\s*-\s*`Plumb`\s*,/m.test(md)) return;
  const day = new Date().toISOString().slice(0, 10);
  if (plumbRes && !plumbRes.fallback && plumbRes.choice && plumbRes.score && typeof plumbMod.plumbLine === 'function') {
    const safeRes = {
      ...plumbRes,
      meta: {
        executor: 'jev',
        model_requested: 'stub:plumb',
        usage: { prompt_tokens: 0, completion_tokens: 0 },
        cost_usd: 0,
        duration_ms: 0,
        ...(plumbRes.meta || {}),
      },
    };
    const line = plumbMod.plumbLine(safeRes, root);
    if (line && !/thresholds unread/i.test(line)) {
      appendHistoryLine(cardFile, line);
      return;
    }
  }
  const role = plumbRes && plumbRes.choice && plumbRes.choice.role ? plumbRes.choice.role : 'none';
  const verdict = evalRes.passed ? 'passed' : ('below threshold: ' + evalRes.reason);
  appendHistoryLine(
    cardFile,
    '- `Plumb`, ' + day + ': jev - role `' + role + '`, leader ' + evalRes.lead + ', gap ' + evalRes.gap + ', clarity ' + evalRes.clarity + ', noul ' + evalRes.noul + ' (' + verdict + ').'
  );
}

function cleanLine(val) {
  return String(val || '').replace(/[\r\n]+/g, ' ').trim();
}

function buildKitBody(opts) {
  const { card, role, rolePath, brokerRes, engine, root } = opts;
  const relRole = rolePath ? path.relative(root, rolePath).replace(/\\/g, '/') : '';
  const profile = card.profile || 'code-implementation';
  const modelText = brokerRes && brokerRes.ok && brokerRes.address
    ? '`' + brokerRes.address + '` (effort: ' + (brokerRes.effort || 'standard') + ', transport: '
      + (brokerRes.transport || 'cli') + ', ' + (brokerRes.price_class || 'unknown')
      + ', models.json; resolved via broker-preset.cjs --resolve --engine ' + engine + ' --node Run --profile ' + profile + ')'
    : 'internal, standard (broker fallback: ' + cleanLine((brokerRes && brokerRes.reason) || 'unavailable') + ')';
  return [
    'Role: `' + role + '`' + (relRole ? ' - ' + relRole : ''),
    'Skill: ' + cleanLine(card.skill || 'none'),
    'Tool: ' + cleanLine(card.tool || 'Read, Edit, Write, Grep, Glob, run_command'),
    'Access: ' + cleanLine(card.access || 'local repo'),
    'Data: ' + cleanLine(card.data || card.delivers || card.title),
    'Model: ' + modelText,
    'Constraints: ' + cleanLine(card.constraints || 'prohibition-16, prohibition-19 (ASCII only), do not move to done'),
    'Verification: ' + cleanLine(card.verification || card.criterion || 'check-board.cjs'),
  ].join('\n');
}

function hasPendingAfter(root, cardLib, afterNums) {
  if (!afterNums.length) return false;
  const doneDir = path.join(root, '.devtool', 'features', 'done');
  const doneNames = fs.existsSync(doneDir) ? fs.readdirSync(doneDir) : [];
  for (const num of afterNums) {
    const prefix = 'card-' + num;
    const isDone = doneNames.some((n) => n === prefix + '.md' || (n.startsWith(prefix + '-') && n.endsWith('.md')));
    if (!isDone) return true;
  }
  return false;
}

function setCardZone(src, headingRe, body) {
  const lines = src.split(/\r?\n/);
  const idx = lines.findIndex((l) => headingRe.test(l));
  if (idx < 0) throw new Error('missing zone heading');
  let end = lines.findIndex((l, k) => k > idx && /^##\s/.test(l));
  if (end < 0) end = lines.length;
  const bodyLines = body ? body.split('\n') : [];
  return lines.slice(0, idx + 1).concat(['', ...bodyLines, ''], lines.slice(end)).join('\n');
}

function stageTodoRunPending(ctx) {
  const { cardFile, cardId, kitBody, afterNums, paths, root } = ctx;
  const now = new Date().toISOString();
  const stamp = now.slice(0, 10) + ' ' + now.slice(11, 16);
  let md = fs.readFileSync(cardFile, 'utf8');
  md = md.replace(/^status:.*$/m, 'status: "todo"');
  md = md.replace(/^assignee:.*$/m, 'assignee: "Run"');
  md = md.replace(/^modified:.*$/m, 'modified: "' + now + '"');
  md = setCardZone(md, /^##\s+(?:Kit|\u0421\u043d\u0430\u0440\u044f\u0436\u0435\u043d\u0438\u0435)\b/i, kitBody);
  fs.writeFileSync(cardFile, md, 'utf8');
  const note = 'queued for Run (pending ' + afterNums.map((n) => 'after-card-' + n).join(', ') + ')';
  appendHistoryLine(cardFile, '- `Spec`, ' + stamp + ': stage kit \u2014 ' + note + '.');
  const chk = runNodeScript(paths.checkBoard, ['--root', root, cardId], { cwd: root });
  if (chk.status !== 0) throw new Error('board check failed for todo/Run: ' + (chk.stdout + chk.stderr).trim());
}

function prepareForKit(cardFile) {
  const day = new Date().toISOString().slice(0, 10);
  let md = fs.readFileSync(cardFile, 'utf8');
  md = setCardZone(md, /^##\s+(?:Kit|\u0421\u043d\u0430\u0440\u044f\u0436\u0435\u043d\u0438\u0435)\b/i, '');
  fs.writeFileSync(cardFile, md, 'utf8');
  appendHistoryLine(cardFile, '- `Spec`, ' + day + ': below Plumb threshold \u2014 routed to Kit.');
}

function processSingleCard(ctx) {
  const { root, spec, card, lanes, boards, paths, engine, plumbRunner, brokerRunner, plumbMod, guardRole, cardLib } = ctx;
  const { kind, type } = resolveKindAndType(spec, card, lanes, boards);
  const newRes = runNodeScript(paths.newCard, buildNewCardArgs({ root, spec, card, kind, type, dry: false }), { cwd: root });
  if (newRes.status !== 0) {
    throw new Error('new-card failed: ' + (newRes.stderr || newRes.stdout).trim());
  }
  const rel = parseCreatedCardRel(newRes.stdout);
  if (!rel) throw new Error('new-card did not print created card path: ' + newRes.stdout);
  const cardFile = path.resolve(root, rel);
  const code = extractCardCode(rel);
  const plumbRes = plumbRunner({ cardFile, cardId: code.id, card, root, engine });
  const evalRes = evaluatePlumbResult(plumbMod, plumbRes, root);
  ensurePlumbHistory({ cardFile, plumbMod, plumbRes, evalRes, root });
  const roleName = plumbRes && plumbRes.choice ? plumbRes.choice.role : null;
  const roleFile = roleName ? guardRole.findRoleFile(roleName, guardRole.defaultRoleDirs(root)) : null;
  const brokerRes = brokerRunner({ root, engine, profile: card.profile || 'code-implementation' });
  const passesAll = evalRes.passed && Boolean(roleFile);
  if (passesAll) {
    const kitBody = buildKitBody({ card, role: roleName, rolePath: roleFile, brokerRes, engine, root });
    const afterNums = normalizeAfterList(card.after);
    const pendingAfter = hasPendingAfter(root, cardLib, afterNums);
    if (pendingAfter) {
      stageTodoRunPending({ cardFile, cardId: code.id, kitBody, afterNums, paths, root });
      return {
        lane: 'direct-run', status: 'todo', assignee: 'Run', pendingAfter: true,
        id: code.id, num: code.num, file: rel, title: card.title, role: roleName, model: brokerRes && brokerRes.address || null,
      };
    }
    const mv = runNodeScript(
      paths.cardMove,
      [code.id, '--to', 'run', '--node', 'Spec', '--note', 'Spec direct to Run (plumb passed)', '--kit', '-'],
      { cwd: root, input: kitBody }
    );
    if (mv.status !== 0) throw new Error('card-move --to run failed: ' + (mv.stderr || mv.stdout).trim());
    return {
      lane: 'direct-run', status: 'in-progress', assignee: 'Run', pendingAfter: false,
      id: code.id, num: code.num, file: rel, title: card.title, role: roleName, model: brokerRes && brokerRes.address || null,
    };
  }
  const kitReason = evalRes.passed ? ('role profile missing: ' + roleName) : evalRes.reason;
  prepareForKit(cardFile);
  const mvKit = runNodeScript(
    paths.cardMove,
    [code.id, '--to', 'kit', '--node', 'Spec', '--note', 'below Plumb threshold (routed to Kit)'],
    { cwd: root }
  );
  if (mvKit.status !== 0) throw new Error('card-move --to kit failed: ' + (mvKit.stderr || mvKit.stdout).trim());
  return {
    lane: 'kit', status: 'todo', assignee: 'Kit', pendingAfter: false,
    id: code.id, num: code.num, file: rel, title: card.title, reason: kitReason,
  };
}

function dryRunBatch(spec, lanes, boards, root, paths) {
  const created = [];
  const errors = [];
  const orderedCards = spec.cards.slice();
  if (spec.preserveOrder !== true && orderedCards.length > 1) {
    const hasDeps = orderedCards.some((c) => normalizeAfterList(c && c.after).length > 0);
    if (!hasDeps) {
      const cacheKey = (c) => [
        String((c && (c.role || c.profile)) || ''),
        String((c && c.skill) || ''),
        String((c && c.tool) || ''),
      ].join('|').toLowerCase();
      orderedCards.sort((a, b) => cacheKey(a).localeCompare(cacheKey(b)));
    }
  }
  for (let i = 0; i < orderedCards.length; i += 1) {
    const card = orderedCards[i];
    try {
      const { kind, type } = resolveKindAndType(spec, card, lanes, boards);
      const r = runNodeScript(paths.newCard, buildNewCardArgs({ root, spec, card, kind, type, dry: true }), { cwd: root });
      if (r.status !== 0) throw new Error((r.stderr || r.stdout).trim());
      created.push({ title: card.title, lane: 'direct-run', status: 'backlog', assignee: 'Spec', dry: true });
    } catch (e) {
      errors.push({ index: i, title: card.title || '', error: e.message });
    }
  }
  return { dry: true, created, directRun: [], toKit: [], errors };
}

function sliceBatch(spec, opts = {}) {
  if (!spec || !Array.isArray(spec.cards)) throw new Error('invalid wave spec: missing cards array');
  const root = path.resolve(opts.root || defaultRoot());
  const engine = opts.engine || spec.engine || 'gemini';
  const paths = resolveCorePaths(root);
  const lanes = readEpicLanes(root);
  const { boards } = loadBoardContract(root);
  if (opts.dry) return dryRunBatch(spec, lanes, boards, root, paths);
  const plumbMod = require(paths.plumbRun);
  const guardRole = require(paths.guardRunRole);
  const cardLib = require(paths.cardLib);
  const plumbRunner = opts.plumbRunner || defaultPlumbRunner(paths);
  const brokerRunner = opts.brokerRunner || defaultBrokerRunner(paths);
  const created = [];
  const directRun = [];
  const toKit = [];
  const errors = [];
  const orderedCards = spec.cards.slice();
  if (spec.preserveOrder !== true && orderedCards.length > 1) {
    const hasDeps = orderedCards.some((c) => normalizeAfterList(c && c.after).length > 0);
    if (!hasDeps) {
      const cacheKey = (c) => [
        String((c && (c.role || c.profile)) || ''),
        String((c && c.skill) || ''),
        String((c && c.tool) || ''),
      ].join('|').toLowerCase();
      orderedCards.sort((a, b) => cacheKey(a).localeCompare(cacheKey(b)));
    }
  }
  for (let i = 0; i < orderedCards.length; i += 1) {
    const card = orderedCards[i];
    try {
      const res = processSingleCard({ root, spec, card, lanes, boards, paths, engine, plumbRunner, brokerRunner, plumbMod, guardRole, cardLib });
      created.push({ id: res.id, num: res.num, file: res.file, title: res.title, lane: res.lane, status: res.status, assignee: res.assignee });
      if (res.lane === 'direct-run') directRun.push(res);
      else toKit.push(res);
    } catch (e) {
      errors.push({ index: i, title: card && card.title ? card.title : '', error: e.message });
    }
  }
  return { created, directRun, toKit, errors };
}

// ---- --self-test ----------------------------------------------------------------------------------

function copyDirSync(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (e.name === '.cache' || e.name === 'node_modules') continue;
    const s = path.join(src, e.name);
    const d = path.join(dst, e.name);
    if (e.isDirectory()) copyDirSync(s, d);
    else fs.copyFileSync(s, d);
  }
}

function setupSelfTestProject(root) {
  const coreBase = path.resolve(__dirname, '..');
  for (const sub of ['board', 'dashboard', 'i18n', 'rules', 'scripts', 'plumb', 'verify']) {
    const src = path.join(coreBase, sub);
    if (fs.existsSync(src)) copyDirSync(src, path.join(root, '.forma', sub));
  }
  fs.writeFileSync(path.join(root, '.forma', 'engines.json'), JSON.stringify({
    schema: 'forma-engines@1',
    engines: [{ id: 'gemini', zone: '.gemini', adapter: 'gemini', dormant: false, dispatch: ['gemini'] }],
  }, null, 2), 'utf8');
  fs.mkdirSync(path.join(root, '.gemini', 'agents', 'run'), { recursive: true });
  fs.mkdirSync(path.join(root, '.gemini', '.state'), { recursive: true });
  fs.writeFileSync(path.join(root, '.gemini', '.state', 'capabilities.json'), JSON.stringify({
    isolation: { available: true },
  }, null, 2), 'utf8');
  fs.writeFileSync(path.join(root, '.gemini', 'forma-adapter.cjs'),
    "module.exports = { id: 'gemini', engine: 'gemini', spendTag: 'gemini', capabilities: { subagents: true, sendMessage: true } };\n", 'utf8');
  fs.writeFileSync(path.join(root, '.gemini', 'agents', 'run', 'run-protocol-script.md'),
    '---\nname: run-protocol-script\ndescription: Protocol script executor\n---\n# run-protocol-script\n', 'utf8');
  fs.mkdirSync(path.join(root, 'project', 'goals', 'goal-channels'), { recursive: true });
  fs.writeFileSync(path.join(root, 'project', 'goals', 'goal-channels', 'GOAL.md'), '# Goal Channels\n', 'utf8');
  fs.mkdirSync(path.join(root, 'project', 'config'), { recursive: true });
  fs.writeFileSync(path.join(root, 'project', 'config', 'PROJECT.md'), [
    '# Fixture Project', '',
    '| Kind | Epic | Purpose |', '| --- | --- | --- |', '| `channels` | 7. Production channels | Channels |', '',
    '| Parameter | Value |', '| --- | --- |',
    '| Language <!-- k:language --> | en |',
    '| Attempts per task <!-- k:attempts --> | 3 |',
    '| Cycle volume <!-- k:volume --> | 25 |',
    '| Plumb jev leader <!-- k:plumb.jev.leader --> | 80 |',
    '| Plumb jev gap <!-- k:plumb.jev.gap --> | 40 |',
    '| Plumb jev noul <!-- k:plumb.jev.noul --> | 0.75 |',
    '| Plumb jev clarity <!-- k:plumb.jev.clarity --> | 3 |',
    '| Plumb model <!-- k:routes.plumb_model --> | `openrouter:stub/plumb` |', '',
  ].join('\n'), 'utf8');
  fs.writeFileSync(path.join(root, 'project', 'config', 'models.json'), JSON.stringify({
    registry: { name: 'models', version: 1 },
    engines: [{ id: 'gemini', status: 'active' }],
    models: [{ address: 'antigravity/flash', engine: 'gemini', kind: 'code', tier: 'standard', strengths: 'code, protocol', price_class: 'subscription', status: 'available', transport: 'cli' }],
    harness_presets: { gemini: { active_preset: 'std', presets: { std: { Run: 'antigravity/flash' } } } },
  }, null, 2), 'utf8');
}

function assertSelfTest(cond, msg) {
  if (!cond) throw new Error('assertion failed: ' + msg);
}

function selfTest() {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP) ? process.env.FORMA_TEST_TMP : os.tmpdir();
  const dir = fs.mkdtempSync(path.join(base, 'slice-batch-test-'));
  const root = path.join(dir, 'proj');
  try {
    setupSelfTestProject(root);
    const spec = {
      epic: 'channels',
      goal: 'goal-channels',
      wave: 2,
      engine: 'gemini',
      cards: [
        { kind: 'channels', type: 'tooling', title: 'High confidence direct card', delivers: 'tool A', criterion: 'check: true ; verdict: ok', budget: 3, next: 'Intent check', priority: 'high' },
        { kind: 'channels', type: 'tooling', title: 'Low confidence kit card', delivers: 'tool B', criterion: 'check: true ; verdict: ok', budget: 3, next: 'Intent check', priority: 'medium' },
      ],
    };
    const stubPlumb = ({ card }) => {
      if (card.title.includes('High confidence')) {
        return {
          choice: { role: 'run-protocol-script', probabilities: { 'run-protocol-script': 92, 'run-other': 8 }, confidence: 92 },
          score: { clarity: 4, confidence: 90 },
          noul: { 'run-protocol-script': 0.9 },
          meta: { executor: 'jev', model_requested: 'stub:plumb', usage: { prompt_tokens: 10, completion_tokens: 5 }, cost_usd: 0, duration_ms: 5 },
        };
      }
      return {
        choice: { role: 'run-protocol-script', probabilities: { 'run-protocol-script': 55, 'run-other': 45 }, confidence: 55 },
        score: { clarity: 2, confidence: 60 },
        noul: { 'run-protocol-script': 0.4 },
        meta: { executor: 'jev', model_requested: 'stub:plumb', usage: { prompt_tokens: 10, completion_tokens: 5 }, cost_usd: 0, duration_ms: 5 },
      };
    };
    const summary = sliceBatch(spec, { root, engine: 'gemini', plumbRunner: stubPlumb });
    assertSelfTest(summary.errors.length === 0, 'errors: ' + JSON.stringify(summary.errors));
    assertSelfTest(summary.created.length === 2, 'expected 2 created cards');
    assertSelfTest(summary.directRun.length === 1, 'expected 1 direct-run card');
    assertSelfTest(summary.toKit.length === 1, 'expected 1 to-kit card');
    const cDirect = fs.readFileSync(path.join(root, summary.directRun[0].file), 'utf8');
    const cKit = fs.readFileSync(path.join(root, summary.toKit[0].file), 'utf8');
    const { zone } = require(path.join(root, '.forma', 'dashboard', 'lib', 'card.cjs'));
    const { missingUnits } = require(path.join(root, '.forma', 'board', 'checks', 'kit-completeness-gate.cjs'));
    assertSelfTest(/^status:\s*"in-progress"/m.test(cDirect) && /^assignee:\s*"Run"/m.test(cDirect), 'direct card must be in-progress/Run');
    assertSelfTest(!/route-\d+/.test(cDirect), 'direct card carries no legacy route label');
    assertSelfTest(missingUnits(zone(cDirect, 'kit')).length === 0, 'direct card Kit has all 6 units');
    assertSelfTest(/^status:\s*"todo"/m.test(cKit) && /^assignee:\s*"Kit"/m.test(cKit), 'kit card must be todo/Kit');
    assertSelfTest(!/route-\d+/.test(cKit) && cKit.includes('below Plumb threshold'), 'kit card carries no legacy route label and records Plumb miss');
    assertSelfTest(zone(cKit, 'kit').trim() === '', 'kit card Kit must remain empty');
    console.log('PASS: slice-batch self-test');
    return 0;
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); } catch { /* ignore transient win32 handle */ }
  }
}

function main(argv) {
  const opts = parseArgs(argv);
  if (opts.help) { console.log(HELP); return 0; }
  if (opts.selfTest) return selfTest();
  if (!opts.spec) die('missing --spec <wave.json> (or pass --self-test)', 2);
  let spec;
  try {
    spec = JSON.parse(fs.readFileSync(path.resolve(opts.spec), 'utf8'));
  } catch (e) {
    die('cannot read spec ' + opts.spec + ': ' + e.message, 2);
  }
  const summary = sliceBatch(spec, { root: opts.root, engine: opts.engine, dry: opts.dry });
  console.log(JSON.stringify(summary, null, 2));
  return summary.errors.length ? 1 : 0;
}

module.exports = { sliceBatch, evaluatePlumbResult, buildKitBody, resolveKindAndType, selfTest };

if (require.main === module) {
  try {
    process.exit(main(process.argv.slice(2)));
  } catch (e) {
    console.error('slice-batch: ' + e.message);
    process.exit(1);
  }
}
