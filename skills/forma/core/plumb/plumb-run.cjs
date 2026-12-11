#!/usr/bin/env node
'use strict';
// The external executor's Plumb driver (plumb: jev, OpenRouter Decisions API). The model address is a
// project value: it comes only from project/config/PROJECT.md, the routes.plumb_model key.
// A scrubbed card + a roles catalog -> the bridge (external-model-bridge.cjs, Decisions API) ->
// strict JSON {choice, score, noul}. It does not call the local executor itself (the script has no Agent tool) -
// with a missing key, a bridge error or a scrub refusal it prints {fallback:"local", reason:...}
// and exits with code 0: the caller (the main session) then calls the plumb profile itself. An unreadable or
// address-less project/config/PROJECT.md is not that case: refusal, exit code 2, the file named on
// stderr, an empty stdout - no in-memory default. The roles catalog goes to the bridge compactly
// (name + short description, criterion capped - see CATALOG_CRITERION_MAX): the full role texts,
// duplicated into both the choice criteria and state.catalog, blew the Decisions token budget
// (max_tokens_exceeded). On a typesafe bridge error (or a token blowup) with SUBQ_API_KEY present
// the driver retries once on subq:subq-snap-1.3; every fallback - to subq or to local - carries a
// broker_alert field naming the problem, so the Broker trigger point fires with the reason attached.
//
// Usage:
//   node .forma/plumb/plumb-run.cjs <card.md> [--root DIR] [--engine ID | --roles-dir PATH]
//                                   [--site host[,host]] [--out FILE] [--write]
//
// --write: on a jev answer it appends one Plumb line to the end of the card's "## History / ## History" zone
// (role, confidence, gap, clarity, noul, executor, the verdict against the PROJECT.md thresholds, the spend in
// its own unit: tokens, ms, USD) and prints the same JSON. With {fallback:local} no line is written.
//
// Roles catalog: --roles-dir (the path as is) or the engine adapter's runRolesDir --engine
// (.forma/dashboard/lib/engines.cjs, sourcesOf; the ID is id, engine, spendTag or the adapter folder's name).
// Without arguments - the Claude catalog (.claude/agents/run).
//
// The output contract is the same as plumb.md's: {choice, score, noul}, plus meta (not part of the
// contract, only for the spend line): usage, cost_usd, duration_ms, id, model_served, roles_dir, roles.

const fs = require('fs');
const path = require('path');
const i18n = require('../i18n/index.cjs');

// The scrubber and the bridge sit next to the driver or in the Claude scripts.
function requireSibling(name) {
  for (const dir of [__dirname, path.join(__dirname, '..', '..', '.claude', 'scripts')]) {
    const file = path.join(dir, name);
    if (fs.existsSync(file)) return require(file);
  }
  throw new Error(`module not found: ${name}`);
}
const { extractTask, loadSecrets, scrub, residue } = requireSibling('plumb-scrub.cjs');
const { loadEnvKeyOptional, callDecisions, estimateCostUsd } = requireSibling('external-model-bridge.cjs');

// The model address is a project value, never the driver's: project/config/PROJECT.md, the first
// `provider/model` in the line with the routes.plumb_model key. No readable address - a throw naming the
// file, never an in-memory default.
const PROJECT_FILE = 'project/config/PROJECT.md';

// The compact catalog payload: name + short description only, and every role criterion capped at
// this many characters. The full role text (description + When to take + Takes/does not take) was
// sent twice - as the per-role criteria and again as state.catalog - and overflowed the budget.
const CATALOG_CRITERION_MAX = 280;

// The analogue fallback on the same /v1/systemone contract (registry service role "plumb"):
// retried once when the typesafe call errors or blows the token budget and its key is present.
const FALLBACK_PROVIDER = 'subq';
const FALLBACK_MODEL = 'subq-snap-1.3';
const FALLBACK_ENV_KEY = 'SUBQ_API_KEY';

function readModelTarget(root) {
  let md;
  try {
    md = fs.readFileSync(path.join(root, 'project', 'config', 'PROJECT.md'), 'utf8');
  } catch (e) {
    throw new Error(`no external executor address: ${PROJECT_FILE} is unreadable (${e.code || e.message})`);
  }
  const row = md.split(/\r?\n/).find((l) => l.includes('routes.plumb_model'));
  const cell = row ? row.split('-->').slice(1).join('-->') : '';
  const m = /`(?:([a-z0-9-]+):([\w.-]+(?:\/[\w.:-]+)?)|([\w.-]+\/[\w.:-]+))`/.exec(cell);
  if (!m) throw new Error(`no external executor address: ${PROJECT_FILE} has no readable routes.plumb_model key`);
  const provider = m[1] || 'openrouter';
  const model = m[2] || m[3];
  const envByProvider = {
    typesafe: 'TYPESAFE_API_KEY',
    subq: 'SUBQ_API_KEY',
    deepseek: 'DEEPSEEK_API_KEY',
    openrouter: 'OPENROUTER_API_KEY',
  };
  return {
    provider,
    model,
    address: m[1] ? `${m[1]}:${model}` : model,
    envKey: envByProvider[provider] || 'OPENROUTER_API_KEY',
  };
}

function readModel(root) {
  return readModelTarget(root).model;
}
const DEFAULT_ROLES_REL = '.claude/agents/run';

function parseArgs(argv) {
  const a = { card: null, root: process.cwd(), site: [], out: null, engine: null, rolesDir: null, write: false, dry: false };
  for (let i = 0; i < argv.length; i++) {
    const v = argv[i];
    if (v === '--root') a.root = path.resolve(argv[++i]);
    else if (v === '--engine') a.engine = argv[++i];
    else if (v === '--roles-dir') a.rolesDir = argv[++i];
    else if (v === '--site') a.site.push(...argv[++i].split(',').map((s) => s.trim().toLowerCase()).filter(Boolean));
    else if (v === '--out') a.out = argv[++i];
    else if (v === '--write') a.write = true;
    else if (v === '--dry') a.dry = true;
    else if (!a.card) a.card = v;
  }
  return a;
}

// Roles catalog: --roles-dir > the --engine adapter's runRolesDir > the Claude catalog.
function resolveRolesDir(a) {
  if (a.rolesDir) return path.resolve(a.root, a.rolesDir);
  if (a.engine) {
    const engines = require(path.join(a.root, '.forma', 'dashboard', 'lib', 'engines.cjs'));
    const adapter = engines.loadAdapters(a.root).find((x) =>
      [engines.idOf(x), x.engine, x.spendTag, x.dir && String(x.dir).replace(/^\./, '')].includes(a.engine));
    if (!adapter) throw new Error(`unknown engine: ${a.engine}`);
    return engines.resolveRel(a.root, engines.sourcesOf(adapter).runRolesDir);
  }
  return path.join(a.root, ...DEFAULT_ROLES_REL.split('/'));
}

// The short description of a role for the compact catalog: the frontmatter description (the role's
// own one-line pitch), whitespace collapsed, capped at CATALOG_CRITERION_MAX characters. No
// description - the first line of the When-to-take text stands in, still capped the same way.
function compactDesc(r) {
  let raw = String((r && (r.desc || '')) || '').replace(/\s+/g, ' ').trim();
  if (!raw) raw = String((r && (r.text || '')) || '').replace(/\s+/g, ' ').trim();
  return raw.length > CATALOG_CRITERION_MAX ? raw.slice(0, CATALOG_CRITERION_MAX).trim() : raw;
}

function readRolesFromDir(dir, byName) {
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.md')).sort()) {
    const name = f.replace(/\.md$/, '');
    if (byName.has(name)) continue;
    const md = fs.readFileSync(path.join(dir, f), 'utf8');
    const desc = (/^description:\s*(.+)$/m.exec(md) || [])[1] || '';
    const take = (/## When to take\s+([\s\S]*?)\n## /.exec(md) || [])[1] || '';
    const tdn = (/## Takes \/ does not take\s+([\s\S]*?)\n## /.exec(md) || [])[1] || '';
    byName.set(name, { name, desc, text: `${desc}\n${take.trim()}\n${tdn.trim()}`.trim() });
  }
}

function extensionRunDirs(root) {
  const dirs = [];
  const ext = path.join(root, 'project', 'extensions');
  let level1 = [];
  try { level1 = fs.readdirSync(ext, { withFileTypes: true }); } catch { return dirs; }
  for (const d1 of level1) {
    if (!d1.isDirectory()) continue;
    const direct = path.join(ext, d1.name, 'agents', 'run');
    if (fs.existsSync(direct)) dirs.push(direct);
    let level2 = [];
    try { level2 = fs.readdirSync(path.join(ext, d1.name), { withFileTypes: true }); } catch { level2 = []; }
    for (const d2 of level2) {
      if (!d2.isDirectory()) continue;
      const nested = path.join(ext, d1.name, d2.name, 'agents', 'run');
      if (fs.existsSync(nested)) dirs.push(nested);
    }
  }
  return dirs.sort();
}

function buildCatalog(roleDir, extraDirs = []) {
  const byName = new Map();
  readRolesFromDir(roleDir, byName);
  for (const dir of extraDirs) {
    try { readRolesFromDir(dir, byName); } catch { /* ignore unreadable extension dir */ }
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// The thresholds from PROJECT.md (the "Plumb" table row), the executor's set: jev - the text after "jev:",
// local - before "jev:". The keys are English (leader, gap, noul, clarity); local words are aliases.
// leader/gap are percents, clarity is 0..4; noul may be written as a fraction 0..1 (0.75) or a percent
// (75) - the comparison normalizes it to a fraction. For local, noul and clarity may be null.
function readThresholds(root, executor) {
  try {
    const md = fs.readFileSync(path.join(root, 'project', 'config', 'PROJECT.md'), 'utf8');
    // The thresholds as separate table rows by the plumb.<executor>.<threshold> keys.
    const who = executor === 'local' ? 'local' : 'jev';
    const byRow = { leader: null, gap: null, noul: null, clarity: null };
    for (const f of Object.keys(byRow)) byRow[f] = i18n.rowNumber(md, `plumb.${who}.${f}`);
    const needed = who === 'jev' ? Object.values(byRow) : [byRow.leader, byRow.gap];
    const ok = (v) => v !== null && Number.isFinite(v); // NaN counts as unread, never as a pass
    if (needed.every(ok)) return who === 'jev' ? byRow : { ...byRow, noul: null, clarity: null };
    // The older shape: the thresholds inside the "Plumb" row as the text "leader >= 60 %".
    let row = md.split(/\r?\n/).find((l) => /plumb/i.test(l) && /≥/.test(l));
    if (!row) return null;
    const cut = row.search(/jev\s*:/i);
    const isJev = (executor || 'jev') === 'jev';
    if (cut >= 0) row = isJev ? row.slice(cut) : row.slice(0, cut);
    const num = (re) => { const m = re.exec(row); return m ? Number(m[1].replace(',', '.')) : null; };
    // The capture stops before a list comma: "0.75," is 0.75, not "0.75." - Number("0.75.") is NaN.
    const re = (key, between) => new RegExp(`(?:${i18n.alt(key)})${between}≥\\s*(\\d+(?:[.,]\\d+)?)`, 'i');
    const t = {
      leader: num(re('plumb.leader', '\\s*')),
      gap: num(re('plumb.gap', '[^≥]*')),
      noul: num(re('plumb.noul', '[^≥]*')),
      clarity: num(re('plumb.clarity', '[^≥]*')),
    };
    const required = isJev ? Object.values(t) : [t.leader, t.gap];
    return required.some((v) => v === null || !Number.isFinite(v)) ? null : t;
  } catch (e) {
    return null;
  }
}

// The Plumb line for the card's history.
function plumbLine(result, root) {
  const { choice, score, noul, meta } = result;
  const probs = Object.entries(choice.probabilities).sort((x, y) => y[1] - x[1]);
  const lead = probs[0] ? probs[0][1] : 0;
  const second = probs[1] ? probs[1][1] : 0;
  const gap = lead - second;
  const leadNoul = noul[choice.role];
  const t = readThresholds(root, meta.executor);
  let outcome;
  if (!t) outcome = i18n.message('plumb.thresholds_unread', null, 'ru');
  else {
    const miss = [];
    if (lead < t.leader) miss.push(i18n.message('plumb.miss_leader', { v: lead, t: t.leader }, 'ru'));
    if (gap < t.gap) miss.push(i18n.message('plumb.miss_gap', { v: gap, t: t.gap }, 'ru'));
    if (t.noul !== null) {
      // noul arrives as a fraction 0..1; the threshold may be a fraction (0.75) or a percent (75): the
      // threshold is normalized to a fraction, the comparison and the message stay in one unit.
      const tFrac = t.noul <= 1 ? t.noul : t.noul / 100;
      if (typeof leadNoul !== 'number') miss.push(i18n.message('plumb.miss_noul_missing', { t: tFrac }, 'ru'));
      else if (leadNoul < tFrac) miss.push(i18n.message('plumb.miss_noul', { v: leadNoul, t: tFrac }, 'ru'));
    }
    if (t.clarity !== null && score.clarity < t.clarity) miss.push(i18n.message('plumb.miss_clarity', { v: score.clarity, t: t.clarity }, 'ru'));
    outcome = miss.length ? i18n.message('plumb.below_threshold', { miss: miss.join('; ') }, 'ru') : i18n.message('plumb.thresholds_passed', null, 'ru');
  }
  const u = meta.usage || {};
  const d = new Date();
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const spend = i18n.message('plumb.spend_line', {
    model: meta.model_requested, id: meta.id || 'id unknown',
    tok_in: u.prompt_tokens ?? 'unknown', tok_out: u.completion_tokens ?? 'unknown',
    ms: meta.duration_ms, cost: meta.cost_usd === null ? 'cost unknown' : '$' + meta.cost_usd,
  }, 'ru');
  return i18n.message('plumb.history_line', {
    date, executor: meta.executor, spend, role: choice.role, lead, gap, clarity: score.clarity,
    noul: leadNoul ?? i18n.message('plumb.no_value', null, 'ru'),
    outcome,
  }, 'ru');
}

// Appends the line to the end of the "## History / ## History" zone; no zone - an error.
function appendHistory(cardFile, line) {
  const md = fs.readFileSync(cardFile, 'utf8');
  const nl = md.includes('\r\n') ? '\r\n' : '\n';
  const lines = md.split(/\r?\n/);
  const start = lines.findIndex((l) => i18n.headingRe('zone.history', '').test(l));
  if (start < 0) throw new Error(i18n.message('plumb.no_history_zone', null, 'ru'));
  let end = lines.findIndex((l, i) => i > start && /^##\s/.test(l));
  if (end < 0) end = lines.length;
  let at = end;
  while (at > start + 1 && lines[at - 1].trim() === '') at--;
  lines.splice(at, 0, line);
  fs.writeFileSync(cardFile, lines.join(nl));
}

function emit(obj, outFile) {
  const json = JSON.stringify(obj, null, 2);
  if (outFile) fs.writeFileSync(outFile, json);
  else console.log(json);
}

// The Broker alert carried by every fallback: what failed, from which address, to where the driver
// went instead - so the Broker trigger point (external bridge failure or fallback) fires with the
// problem description attached, never as a bare "local". `to` is null for the local profile.
function brokerAlert(trigger, problem, to, from) {
  return {
    trigger: String(trigger || 'fallback'),
    problem: String(problem || 'unknown'),
    from: from || null,
    to: to ? `${to.provider}:${to.model}` : 'local',
  };
}

function fallback(reason, extra, outFile, from) {
  const problem = (extra && extra.report && extra.report.message) || reason;
  emit({ fallback: 'local', reason, broker_alert: brokerAlert(reason, problem, null, from), ...(extra || {}) }, outFile);
  process.exit(0);
}

async function main() {
  const a = parseArgs(process.argv.slice(2));
  if (!a.card) {
    console.error('usage: plumb-run.cjs <card.md> [--root DIR] [--engine ID | --roles-dir PATH] [--site host] [--out FILE] [--write] [--dry]');
    process.exit(1);
  }

  let target;
  try {
    target = readModelTarget(a.root);
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
  const model = target.model;
  if (a.dry) {
    emit({ dry: true, model: target.model, provider: target.provider, address: target.address }, a.out);
    return;
  }

  let apiKey = loadEnvKeyOptional(target.envKey, a.root);
  let brokerAlertValue = null;
  // No typesafe key but the analogue's key is present: measure on subq:subq-snap-1.3 instead of
  // giving up to local sight unseen - the switch itself is the broker_alert's problem.
  if (!apiKey && target.provider === 'typesafe' && target.provider !== FALLBACK_PROVIDER) {
    const subqKey = loadEnvKeyOptional(FALLBACK_ENV_KEY, a.root);
    if (subqKey) {
      brokerAlertValue = brokerAlert('no-key', `missing ${target.envKey} for ${target.address}`,
        { provider: FALLBACK_PROVIDER, model: FALLBACK_MODEL }, target.address);
      target = {
        provider: FALLBACK_PROVIDER,
        model: FALLBACK_MODEL,
        address: `${FALLBACK_PROVIDER}:${FALLBACK_MODEL}`,
        envKey: FALLBACK_ENV_KEY,
      };
      apiKey = subqKey;
    }
  }
  if (!apiKey) return fallback('no-key', null, a.out, target.address);

  let md;
  try {
    md = fs.readFileSync(a.card, 'utf8');
  } catch (e) {
    console.error(`cannot read card: ${e.message}`);
    process.exit(1);
  }
  const task = extractTask(md);
  if (!task) {
    console.error(i18n.message('plumb.no_task_zone', null, 'ru'));
    process.exit(1);
  }

  let rolesDir;
  try {
    rolesDir = resolveRolesDir(a);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }

  const siteHosts = new Set(a.site);
  const secrets = loadSecrets(a.root, siteHosts);

  const { text: scrubbedTask, counts: taskCounts } = scrub(task, secrets, siteHosts);
  const taskResidue = residue(scrubbedTask, secrets);
  if (taskResidue.length) return fallback('scrub-refused', { report: { refused: taskResidue } }, a.out, target.address);

  let roles;
  try {
    roles = buildCatalog(rolesDir, a.rolesDir ? [] : extensionRunDirs(a.root));
  } catch (e) {
    console.error(`cannot read roles dir ${rolesDir}: ${e.message}`);
    process.exit(1);
  }
  // Compact catalog: name + short description per role - no full role texts in the payload.
  const catalogText = roles.map((r) => `### ${r.name}\n${compactDesc(r)}`).join('\n\n');
  const { text: scrubbedCatalog, counts: catalogCounts } = scrub(catalogText, secrets, siteHosts);
  const catalogResidue = residue(scrubbedCatalog, secrets);
  if (catalogResidue.length) return fallback('scrub-refused', { report: { refused: catalogResidue } }, a.out, target.address);

  // We split the scrubbed catalog back by roles (the order and boundaries are the same as when gluing) -
  // this way each role's noul criteria see its own text, already scrubbed, not the original one.
  const scrubbedSections = scrubbedCatalog.split(/\n(?=### )/);
  const byRole = {};
  for (const sec of scrubbedSections) {
    const m = /^### (\S+)\n([\s\S]*)$/.exec(sec);
    if (m) byRole[m[1]] = m[2].trim();
  }

  const roleCriteria = {};
  for (const r of roles) roleCriteria[r.name] = (byRole[r.name] || compactDesc(r)).slice(0, CATALOG_CRITERION_MAX);

  const questions = {
    role: {
      type: 'choice',
      instructions: 'Which catalog role fits this task best, judged only by its own criteria text?',
      criteria: roleCriteria,
    },
    clarity: {
      type: 'score',
      instructions: 'How clearly is the task stated — result, form and criterion unambiguous?',
      criteria: [
        'Cannot tell what is wanted',
        'Vague: goal guessable, form or criterion missing',
        'Goal clear, form or criterion still ambiguous',
        'Goal and form clear, criterion has one small gap',
        'Result, form and criterion unambiguous',
      ],
    },
  };
  for (const r of roles) {
    questions[`fit_${r.name}`] = {
      type: 'noul',
      instructions: `Does the role "${r.name}" (its criteria are in state.catalog) take this task as written?`,
      criteria: {
        true: 'The task matches this role\'s "takes" examples and stays inside its boundary.',
        false: 'The task matches this role\'s "does not take" examples or falls outside its boundary.',
      },
    };
  }

  const state = { task: scrubbedTask, catalog: scrubbedCatalog };

  const t0 = Date.now();
  let res;
  let effective = { provider: target.provider, model: target.model, address: target.address };
  try {
    res = await callDecisions({ provider: target.provider, apiKey, model: target.model, questions, state });
  } catch (e) {
    // Auto-fallback: a typesafe error (or a token blowup on any provider) retries once on the
    // analogue subq:subq-snap-1.3 when SUBQ_API_KEY is present. The retry's result carries the
    // broker_alert; if the retry also fails, the local fallback names both failures.
    const tokenBlowup = /max_tokens_exceeded|max[_ ]tokens|token budget|tokens?_exceeded/i.test(String(e.message || ''));
    const subqKey = (target.provider === 'typesafe' || tokenBlowup) && target.provider !== FALLBACK_PROVIDER
      ? loadEnvKeyOptional(FALLBACK_ENV_KEY, a.root)
      : null;
    if (!subqKey) return fallback('bridge-error', { report: { message: e.message } }, a.out, target.address);
    try {
      res = await callDecisions({ provider: FALLBACK_PROVIDER, apiKey: subqKey, model: FALLBACK_MODEL, questions, state });
      effective = { provider: FALLBACK_PROVIDER, model: FALLBACK_MODEL, address: `${FALLBACK_PROVIDER}:${FALLBACK_MODEL}` };
      if (!brokerAlertValue) {
        brokerAlertValue = brokerAlert('bridge-error', e.message,
          { provider: FALLBACK_PROVIDER, model: FALLBACK_MODEL }, target.address);
      }
    } catch (e2) {
      return fallback('bridge-error', {
        report: { message: `${e.message}; fallback ${FALLBACK_PROVIDER}:${FALLBACK_MODEL} failed: ${e2.message}` },
      }, a.out, target.address);
    }
  }
  const durationMs = Date.now() - t0;

  const answers = res.answers || {};
  if (!answers.role || typeof answers.role.choice !== 'string' || !answers.clarity) {
    return fallback('bad-response', { report: { message: 'missing role/clarity in answers' } }, a.out, effective.address);
  }

  const choice = {
    role: answers.role.choice,
    probabilities: Object.fromEntries(
      Object.entries(answers.role.probabilities || {}).map(([k, v]) => [k, Math.round(v * 100)])
    ),
    confidence: Math.round((answers.role.confidence || 0) * 100),
  };
  const score = {
    clarity: Math.max(0, Math.min(4, Math.round(answers.clarity.score ?? 0))),
    confidence: Math.round((answers.clarity.confidence || 0) * 100),
  };
  const topTwo = Object.entries(choice.probabilities)
    .sort((x, y) => y[1] - x[1])
    .slice(0, 2)
    .map(([k]) => k);
  const noul = {};
  for (const name of topTwo) {
    const ans = answers[`fit_${name}`];
    if (ans && typeof ans.noul === 'number') noul[name] = ans.noul;
  }

  const usage = res.usage || {};
  const costUsd =
    typeof usage.cost === 'number'
      ? usage.cost
      : estimateCostUsd(effective.provider, effective.model, { prompt_tokens: usage.input_tokens, completion_tokens: usage.output_tokens });

  const result = {
    choice,
    score,
    noul,
    ...(brokerAlertValue ? { broker_alert: brokerAlertValue } : {}),
    meta: {
      executor: 'jev',
      model_requested: effective.address,
      model_configured: target.address,
      ...(brokerAlertValue ? { broker_alert: brokerAlertValue } : {}),
      model_served: res.model || null,
      id: res.id || null,
      usage: { prompt_tokens: usage.input_tokens ?? null, completion_tokens: usage.output_tokens ?? null },
      cost_usd: costUsd === null ? null : Number(costUsd.toFixed(6)),
      duration_ms: durationMs,
      scrub_report: { task: taskCounts, catalog: catalogCounts },
      roles_dir: path.relative(a.root, rolesDir).split(path.sep).join('/'),
      roles: roles.map((r) => r.name),
    },
  };
  if (a.write) {
    try {
      appendHistory(a.card, plumbLine(result, a.root));
    } catch (e) {
      console.error(`--write failed: ${e.message}`);
      emit(result, a.out);
      process.exit(1);
    }
  }
  emit(result, a.out);
}

module.exports = {
  readThresholds, plumbLine, readModel, readModelTarget,
  buildCatalog, compactDesc, brokerAlert, CATALOG_CRITERION_MAX,
  FALLBACK_PROVIDER, FALLBACK_MODEL, FALLBACK_ENV_KEY,
};

if (require.main === module) {
  main().catch((e) => {
    console.error('plumb-run error:', e.message);
    fallback('error', { report: { message: e.message } });
  });
}
