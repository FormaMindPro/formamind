#!/usr/bin/env node
'use strict';

/**
 * forma-trace.cjs - Unified through-line auditor and permanent 10-role canary stand
 * (5 control nodes + 5 JSON helpers) with zero overhead when disabled.
 *
 * State & storage (relative to --root <dir>, default project root):
 *   .forma/living/trace-mode.json
 *   .forma/living/traces/trace-<traceId>.json
 *
 * Clean zone: strict 7-bit ASCII (prohibition 19), zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');

const CONTROL_NODES = ['Intent', 'Spec', 'Kit', 'Run', 'Core'];
const HELPER_NODES = ['Broker', 'Archivist', 'Describer', 'Plumb', 'Executor'];
const HELPER_ALIASES = {
  broker: 'Broker',
  archivist: 'Archivist',
  describer: 'Describer',
  'asset-describer': 'Describer',
  plumb: 'Plumb',
  executor: 'Executor',
  verifier: 'Executor',
  extractor: 'Executor',
  'test-executor': 'Executor',
};

const TRACE_MODE_REL = path.join('.forma', 'living', 'trace-mode.json');
const TRACES_DIR_REL = path.join('.forma', 'living', 'traces');

function defaultRoot() {
  if (path.basename(__dirname) === 'scripts' && path.basename(path.dirname(__dirname)) === '.forma') {
    return path.resolve(__dirname, '..', '..');
  }
  let dir = __dirname;
  for (;;) {
    if (fs.existsSync(path.join(dir, 'AGENTS.md')) || fs.existsSync(path.join(dir, '.forma'))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return process.cwd();
    dir = parent;
  }
}

function resolveCoreDir(root) {
  const candidates = [
    path.resolve(__dirname, '..'),
    root ? path.join(path.resolve(root), '.forma', 'protocol', 'skills', 'forma', 'core') : null,
    root ? path.join(path.resolve(root), '.forma') : null,
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(path.join(c, 'scripts')) || fs.existsSync(path.join(c, 'board'))) return c;
  }
  return path.resolve(__dirname, '..');
}

function resolveScriptPath(root, relFromCore, relFromForma) {
  const r = root ? path.resolve(root) : defaultRoot();
  const coreDir = resolveCoreDir(r);
  const candidates = [
    path.join(r, '.forma', relFromForma),
    path.join(coreDir, relFromCore),
    path.join(r, '.forma', 'protocol', 'skills', 'forma', 'core', relFromCore),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

function tempBase() {
  const env = process.env.FORMA_TEST_TMP;
  try {
    if (env && fs.statSync(env).isDirectory()) return env;
  } catch { /* fall through */ }
  return os.tmpdir();
}

function normalizeNodeName(node) {
  const raw = String(node || '').trim();
  if (!raw) return 'Run';
  const low = raw.toLowerCase();
  const ctrl = CONTROL_NODES.find((n) => n.toLowerCase() === low);
  if (ctrl) return ctrl;
  if (HELPER_ALIASES[low]) return HELPER_ALIASES[low];
  const h = HELPER_NODES.find((n) => n.toLowerCase() === low);
  if (h) return h;
  return raw;
}

function isHelperRole(node) {
  const norm = normalizeNodeName(node);
  return HELPER_NODES.includes(norm);
}

function extractCardCode(cardRef) {
  if (!cardRef) return null;
  const base = path.basename(String(cardRef).trim());
  const m = /^(card-\d+)/i.exec(base);
  if (m) return m[1].toLowerCase();
  const mNum = /^(\d{1,6})$/.exec(String(cardRef).trim());
  if (mNum) return 'card-' + mNum[1].padStart(3, '0');
  return null;
}

function readCardLabels(root, cardRef) {
  if (!cardRef) return [];
  const cand = [];
  if (fs.existsSync(String(cardRef))) cand.push(String(cardRef));
  const code = extractCardCode(cardRef);
  if (code && root) {
    for (const sub of ['', 'done']) {
      const dir = path.join(path.resolve(root), '.devtool', 'features', sub);
      try {
        for (const f of fs.readdirSync(dir)) {
          if (f.startsWith(code) && f.endsWith('.md')) cand.push(path.join(dir, f));
        }
      } catch { /* ignore */ }
    }
  }
  for (const p of cand) {
    try {
      const text = fs.readFileSync(p, 'utf8');
      const m = /^\s*labels\s*:\s*\[([^\]\n]*)\]/m.exec(text);
      if (m) {
        return m[1]
          .split(',')
          .map((x) => x.trim().replace(/^["']|["']$/g, ''))
          .filter(Boolean);
      }
    } catch { /* ignore */ }
  }
  return [];
}

function readTraceMode(root) {
  const r = root ? path.resolve(root) : defaultRoot();
  const file = path.join(r, TRACE_MODE_REL);
  if (!fs.existsSync(file)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeTraceMode(root, state) {
  const r = root ? path.resolve(root) : defaultRoot();
  const file = path.join(r, TRACE_MODE_REL);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(state, null, 2) + '\n', 'utf8');
  return file;
}

function defaultRunId() {
  return 'run-' + new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
}

function setTraceOn(opts = {}) {
  const r = opts.root ? path.resolve(opts.root) : defaultRoot();
  const prev = readTraceMode(r);
  const scope = String(opts.scope || (prev && prev.scope) || 'all').trim() || 'all';
  const runId = String(opts.runId || defaultRunId()).trim();
  const engine = opts.engine != null ? String(opts.engine).trim() || null : (prev ? prev.engine || null : null);
  const state = {
    enabled: true,
    scope,
    runId,
    engine,
    updatedAt: new Date().toISOString(),
  };
  const file = writeTraceMode(r, state);
  return { ok: true, file, state };
}

function setTraceOff(opts = {}) {
  const r = opts.root ? path.resolve(opts.root) : defaultRoot();
  const prev = readTraceMode(r);
  const state = {
    enabled: false,
    scope: (prev && prev.scope) || 'all',
    runId: (prev && prev.runId) || '',
    engine: (prev && prev.engine) || null,
    updatedAt: new Date().toISOString(),
  };
  const file = writeTraceMode(r, state);
  return { ok: true, file, state };
}

function getTraceStatus(opts = {}) {
  const r = opts.root ? path.resolve(opts.root) : defaultRoot();
  const state = readTraceMode(r);
  const tracesDir = path.join(r, TRACES_DIR_REL);
  let traceFiles = [];
  try {
    traceFiles = fs.readdirSync(tracesDir)
      .filter((n) => /^trace-.*\.json$/i.test(n))
      .sort()
      .map((n) => path.join(TRACES_DIR_REL, n).replace(/\\/g, '/'));
  } catch { /* ignore */ }
  return {
    enabled: Boolean(state && state.enabled),
    scope: (state && state.scope) || 'all',
    runId: (state && state.runId) || null,
    engine: (state && state.engine) || null,
    updatedAt: (state && state.updatedAt) || null,
    tracesCount: traceFiles.length,
    traceFiles,
  };
}

function isTraceActive(root, opts = {}) {
  const state = readTraceMode(root);
  if (!state || state.enabled !== true) return false;
  const scope = String(state.scope || 'all').trim();
  if (!scope || scope === 'all' || scope === 'cycle') return true;
  if (/^card-\d+$/i.test(scope)) {
    if (!opts || !opts.card) return false;
    const code = extractCardCode(opts.card);
    return Boolean(code && code.toLowerCase() === scope.toLowerCase());
  }
  if (/^wave-\d+$/i.test(scope)) {
    if (opts && opts.wave) {
      return String(opts.wave).trim().toLowerCase() === scope.toLowerCase();
    }
    if (opts && opts.card) {
      const labels = readCardLabels(root, opts.card).map((l) => l.toLowerCase());
      return labels.includes(scope.toLowerCase());
    }
    return false;
  }
  return true;
}

function getTracePromptBlock(node, opts = {}) {
  const helper = typeof opts.isHelper === 'boolean' ? opts.isHelper : isHelperRole(node);
  if (helper) {
    return '\n\nInclude an optional "_trace" key inside your single returned JSON object: "_trace":{"clarity":<1-4>,"guessed":[],"mismatch":[],"env_gap":[],"fix_at":""}';
  }
  return '\n\n[FORMA_TRACE_PROBE] After completing your task (never inside card ## Result), append one final line:\n'
    + '[FORMA_TRACE] {"clarity":<1-4>,"guessed":["<what you had to guess or search outside Data>"],"mismatch":["<instruction vs script/hook mismatch>"],"env_gap":["<missing path/tool/permission>"],"fix_at":"<file:section -> 1-line fix or empty>"}';
}

function normalizeTraceFields(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const toList = (v) => {
    if (Array.isArray(v)) return v.map((x) => String(x == null ? '' : x).trim()).filter(Boolean);
    if (typeof v === 'string') return v.split(';').map((x) => x.trim()).filter(Boolean);
    return [];
  };
  let clarity = null;
  if (raw.clarity != null && Number.isFinite(Number(raw.clarity))) {
    const n = Math.round(Number(raw.clarity));
    if (n >= 1 && n <= 4) clarity = n;
  }
  return {
    clarity,
    guessed: toList(raw.guessed),
    mismatch: toList(raw.mismatch),
    env_gap: toList(raw.env_gap),
    fix_at: raw.fix_at != null ? String(raw.fix_at).trim() : '',
  };
}

function extractTracePayload(responseText) {
  if (typeof responseText !== 'string' || !responseText.trim()) return null;
  const lines = responseText.split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const m = /\[FORMA_TRACE\]\s*(\{[\s\S]*\})\s*$/.exec(lines[i].trim());
    if (m) {
      try {
        const parsed = JSON.parse(m[1]);
        const norm = normalizeTraceFields(parsed);
        if (norm) return norm;
      } catch { /* try next */ }
    }
  }
  const trimmed = responseText.trim();
  const candidates = [trimmed];
  const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  if (fence) candidates.push(fence[1].trim());
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }
  for (const c of candidates) {
    try {
      const obj = JSON.parse(c);
      if (obj && typeof obj === 'object' && obj._trace && typeof obj._trace === 'object') {
        const norm = normalizeTraceFields(obj._trace);
        if (norm) return norm;
      }
    } catch { /* ignore */ }
  }
  return null;
}

function readTailLines(filePath, maxLines) {
  if (!fs.existsSync(filePath)) return [];
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const lines = raw.split(/\r?\n/).filter(Boolean);
    return lines.slice(-maxLines);
  } catch {
    return [];
  }
}

function findCardFile(root, cardRef) {
  if (!cardRef) return null;
  const direct = path.resolve(root, String(cardRef));
  if (fs.existsSync(direct) && fs.statSync(direct).isFile()) return direct;
  const code = extractCardCode(cardRef);
  if (!code) return null;
  for (const sub of ['', 'done']) {
    const dir = path.join(root, '.devtool', 'features', sub);
    try {
      for (const f of fs.readdirSync(dir)) {
        if (f.startsWith(code) && f.endsWith('.md')) return path.join(dir, f);
      }
    } catch { /* ignore */ }
  }
  return null;
}

function harvestObjectiveTelemetry(root, cardRef, agentId) {
  const r = root ? path.resolve(root) : defaultRoot();
  const cardCode = extractCardCode(cardRef);
  let guardBlocks = 0;
  const guardCodeSet = new Set();

  const guardLog = path.join(r, '.forma', 'living', 'guard-events.jsonl');
  for (const line of readTailLines(guardLog, 300)) {
    try {
      const ev = JSON.parse(line);
      if (!ev || typeof ev !== 'object') continue;
      const act = String(ev.action || '').toLowerCase();
      if (!/block|deny|refuse/.test(act)) continue;
      if (cardCode) {
        const evCard = extractCardCode(ev.card) || String(ev.card || '').toLowerCase();
        if (evCard !== cardCode) continue;
      }
      guardBlocks += 1;
      if (ev.guard_id) guardCodeSet.add(String(ev.guard_id));
    } catch { /* ignore */ }
  }

  let attempts = 0;
  let cardStatus = null;
  let cardAssignee = null;
  const cardFile = findCardFile(r, cardRef);
  if (cardFile) {
    try {
      const md = fs.readFileSync(cardFile, 'utf8');
      const stM = /^\s*status\s*:\s*"?([^"\r\n]*)"?/m.exec(md);
      const asM = /^\s*assignee\s*:\s*"?([^"\r\n]*)"?/m.exec(md);
      if (stM) cardStatus = stM[1].trim();
      if (asM) cardAssignee = asM[1].trim();
      const histIdx = md.search(/\r?\n## History\r?\n/);
      if (histIdx >= 0) {
        const rest = md.slice(histIdx);
        const resIdx = rest.search(/\r?\n## Result\r?\n/);
        const histBody = resIdx >= 0 ? rest.slice(0, resIdx) : rest;
        for (const hl of histBody.split(/\r?\n/)) {
          if (/^\s*-\s*`(?:Run|Kit|Intent|Spec|Core)`.*\b(?:attempt|exec|check)\b/i.test(hl)) {
            attempts += 1;
          }
        }
      }
    } catch { /* ignore */ }
  }

  let agentTelemetry = null;
  if (agentId) {
    const ledgerCandidates = [
      path.join(r, '.agents', '.ledger', 'calls.jsonl'),
      path.join(r, '.claude', '.ledger', 'calls.jsonl'),
    ];
    for (const lp of ledgerCandidates) {
      if (!fs.existsSync(lp)) continue;
      for (const line of readTailLines(lp, 500)) {
        try {
          const row = JSON.parse(line);
          if (row && String(row.conversationId || '') === String(agentId)) {
            agentTelemetry = {
              input_tokens: row.input_tokens != null ? row.input_tokens : null,
              output_tokens: row.output_tokens != null ? row.output_tokens : null,
              cache_read_tokens: row.cache_read_tokens != null ? row.cache_read_tokens : null,
              duration_s: row.duration_s != null ? row.duration_s : null,
              steps: row.steps != null ? row.steps : null,
            };
          }
        } catch { /* ignore */ }
      }
      if (agentTelemetry) break;
    }
  }

  return {
    guardBlocks,
    guardCodes: Array.from(guardCodeSet).sort(),
    attempts,
    ...(cardStatus ? { status: cardStatus } : {}),
    ...(cardAssignee ? { assignee: cardAssignee } : {}),
    ...(agentTelemetry ? { agent: agentTelemetry } : {}),
  };
}

function traceFilePath(root, traceId) {
  const safeId = String(traceId || 'default').replace(/[^a-zA-Z0-9_.-]/g, '-');
  return path.join(path.resolve(root), TRACES_DIR_REL, 'trace-' + safeId + '.json');
}

function loadOrCreatePassport(root, traceId, scope) {
  const file = traceFilePath(root, traceId);
  if (fs.existsSync(file)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        if (!Array.isArray(parsed.transitions)) parsed.transitions = [];
        if (!Array.isArray(parsed.entries)) parsed.entries = [];
        return { file, passport: parsed };
      }
    } catch { /* recreate */ }
  }
  const now = new Date().toISOString();
  return {
    file,
    passport: {
      traceId: String(traceId || 'default'),
      scope: scope || 'all',
      createdAt: now,
      updatedAt: now,
      transitions: [],
      entries: [],
    },
  };
}

function savePassport(file, passport) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  passport.updatedAt = new Date().toISOString();
  fs.writeFileSync(file, JSON.stringify(passport, null, 2) + '\n', 'utf8');
}

function recordNodeTrace(opts = {}) {
  const r = opts.root ? path.resolve(opts.root) : defaultRoot();
  const mode = readTraceMode(r);
  const traceId = String(opts.traceId || (mode && mode.runId) || 'default').trim();
  const scope = String(opts.scope || (mode && mode.scope) || 'all').trim();
  const normNode = normalizeNodeName(opts.node);
  const roleClass = isHelperRole(normNode) ? 'helper' : 'node';
  const cardShort = extractCardCode(opts.card) || (opts.card ? String(opts.card) : null);

  let respText = typeof opts.response === 'string' ? opts.response : '';
  if (!respText && opts.responseFile && fs.existsSync(opts.responseFile)) {
    respText = fs.readFileSync(opts.responseFile, 'utf8');
  }
  const extracted = extractTracePayload(respText) || {
    clarity: null,
    guessed: [],
    mismatch: [],
    env_gap: [],
    fix_at: '',
  };

  const toList = (v, fallback) => {
    if (Array.isArray(v)) return v.map((x) => String(x || '').trim()).filter(Boolean);
    if (typeof v === 'string' && v.trim()) return v.split(';').map((x) => x.trim()).filter(Boolean);
    return fallback;
  };
  const clarity = opts.clarity != null && Number.isFinite(Number(opts.clarity))
    ? Math.max(1, Math.min(4, Math.round(Number(opts.clarity))))
    : extracted.clarity;
  const guessed = toList(opts.guessed, extracted.guessed);
  const mismatch = toList(opts.mismatch, extracted.mismatch);
  const env_gap = toList(opts.env_gap, extracted.env_gap);
  const fix_at = opts.fix_at != null ? String(opts.fix_at).trim()
    : (opts.fixAt != null ? String(opts.fixAt).trim() : extracted.fix_at);

  const objective = harvestObjectiveTelemetry(r, opts.card, opts.agentId);
  const entry = {
    ts: new Date().toISOString(),
    node: normNode,
    roleClass,
    card: cardShort,
    engine: opts.engine || (mode && mode.engine) || null,
    model: opts.model || null,
    stage: opts.stage || null,
    clarity,
    guessed,
    mismatch,
    env_gap,
    fix_at,
    objective,
  };

  const { file, passport } = loadOrCreatePassport(r, traceId, scope);
  passport.entries.push(entry);
  savePassport(file, passport);
  return { ok: true, traceId, traceFile: file, entry };
}

function recordBoardTransition(opts = {}) {
  const r = opts.root ? path.resolve(opts.root) : defaultRoot();
  const mode = readTraceMode(r);
  const traceId = String(opts.traceId || (mode && mode.runId) || 'default').trim();
  const scope = String(opts.scope || (mode && mode.scope) || 'all').trim();
  const cardShort = extractCardCode(opts.card) || (opts.card ? String(opts.card) : null);

  const { file, passport } = loadOrCreatePassport(r, traceId, scope);
  const transition = {
    ts: new Date().toISOString(),
    card: cardShort,
    to: opts.to || null,
    stage: opts.stage || null,
    node: opts.node || null,
    note: opts.note ? String(opts.note).slice(0, 200) : null,
  };
  passport.transitions.push(transition);
  savePassport(file, passport);
  return { ok: true, traceId, traceFile: file, transition };
}

function findRoleDoc(root, coreDir, roleFileName, engineId) {
  const candidates = [
    path.join(root, '.agents', 'plugins', 'forma', 'agents', roleFileName),
    path.join(root, '.agents', 'plugins', 'forma', 'agents', 'run', roleFileName),
    engineId ? path.join(root, '.' + engineId, 'agents', roleFileName) : null,
    path.join(root, '.claude', 'agents', roleFileName),
    path.join(coreDir, 'agents-canon', roleFileName),
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

function copyIfExists(src, dst) {
  if (!fs.existsSync(src)) return false;
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
  return true;
}

function setupCanarySandbox(root, coreDir, engine) {
  const sandbox = fs.mkdtempSync(path.join(tempBase(), 'forma-canary-'));
  const write = (rel, content) => {
    const abs = path.join(sandbox, ...rel.split('/'));
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content, 'utf8');
  };

  // Minimal AGENTS.md
  if (!copyIfExists(path.join(root, 'AGENTS.md'), path.join(sandbox, 'AGENTS.md'))) {
    write('AGENTS.md', '# Common to all nodes\n\nDecision compass (Intent, main session)\n');
  }

  // Minimal models.json
  const srcModels = path.join(root, 'project', 'config', 'models.json');
  if (!copyIfExists(srcModels, path.join(sandbox, 'project', 'config', 'models.json'))) {
    const synthModels = {
      models: [
        {
          address: 'agents/gemini-hydrogen',
          engine,
          kind: 'text',
          tier: 'standard',
          price_class: 'subscription',
          status: 'available',
          candidate: true,
          transport: 'harness',
        },
      ],
      harness_presets: {
        [engine]: {
          active_preset: 'default',
          presets: {
            default: {
              nodes: {
                Intent: 'agents/gemini-hydrogen (high)',
                Spec: 'agents/gemini-hydrogen (high)',
                Kit: 'agents/gemini-hydrogen (medium)',
                Run: 'agents/gemini-hydrogen (low)',
                Core: 'agents/gemini-hydrogen (high)',
              },
            },
          },
        },
      },
    };
    write('project/config/models.json', JSON.stringify(synthModels, null, 2) + '\n');
  }

  // Minimal PROJECT.md, RULES.md, GOAL.md, .env
  write('project/config/PROJECT.md', '# Project\n\n- **attempts**: 3\n- **volume**: 25\n- **language**: en\n');
  write('project/config/RULES.md', '# Rules\n\n- Keep ASCII in scripts.\n');
  write('project/GOAL.md', '# Goal\n\n## goal-protocol\n- status: active\n\n## goal-canary\n- status: active\n');
  write('project/goals/goal-protocol/GOAL.md', '---\ndraft: false\n---\n\n# Protocol Goal\n');
  write('project/brief/BRIEF.md', '# Brief\n\nCanary fixture.\n');
  write('.env', 'CANARY_TOKEN=canary_secret_value\n');

  // Minimal boards.json and engines.json
  const srcBoards = path.join(coreDir, 'board', 'boards.json');
  if (fs.existsSync(srcBoards)) {
    copyIfExists(srcBoards, path.join(sandbox, '.forma', 'board', 'boards.json'));
  }
  const srcEngines = path.join(root, '.forma', 'engines.json');
  if (!copyIfExists(srcEngines, path.join(sandbox, '.forma', 'engines.json'))) {
    write('.forma/engines.json', JSON.stringify({ engines: [{ id: engine, dormant: false }] }, null, 2) + '\n');
  }

  // Zone adapter & roles inside sandbox
  write('.' + engine + '/forma-adapter.cjs', [
    "'use strict';",
    'module.exports = {',
    "  id: '" + engine + "',",
    "  engine: '" + engine + "',",
    '  nodeModels: {',
    "    Intent: { model: 'agents/gemini-hydrogen', effort: 'high' },",
    "    Spec: { model: 'agents/gemini-hydrogen', effort: 'high' },",
    "    Kit: { model: 'agents/gemini-hydrogen', effort: 'medium' },",
    "    Run: { model: 'agents/gemini-hydrogen', effort: 'low' },",
    "    Core: { model: 'agents/gemini-hydrogen', effort: 'high' },",
    '  },',
    "  rolesDir: '." + engine + "/agents',",
    '};',
    '',
  ].join('\n'));

  const canonRoles = ['intent', 'broker', 'spec', 'plumb', 'kit', 'asset-describer', 'run', 'archivist', 'executor', 'core'];
  for (const rName of canonRoles) {
    const src = findRoleDoc(root, coreDir, rName + '.md', engine);
    if (src) {
      copyIfExists(src, path.join(sandbox, '.' + engine, 'agents', rName + '.md'));
    } else {
      write('.' + engine + '/agents/' + rName + '.md', '---\nname: ' + rName + '\n---\n# ' + rName + '\n');
    }
  }
  write('.' + engine + '/agents/run/run-mechanical.md', '---\nname: run-mechanical\n---\n# run-mechanical\n');

  fs.mkdirSync(path.join(sandbox, '.devtool', 'features', 'done'), { recursive: true });
  return sandbox;
}

function runCanary(opts = {}) {
  const r = opts.root ? path.resolve(opts.root) : defaultRoot();
  const coreDir = resolveCoreDir(r);
  const engine = String(opts.engine || 'gemini').trim().toLowerCase() || 'gemini';
  const keep = Boolean(opts.keep);
  const sandbox = setupCanarySandbox(r, coreDir, engine);
  const checks = [];

  const pushCheck = (role, roleClass, epic, ok, detail, extra = {}) => {
    checks.push({
      role,
      roleClass,
      epic,
      ok: Boolean(ok),
      clarity: ok ? 4 : 1,
      detail: String(detail || ''),
      guessed: ok ? [] : [detail],
      mismatch: [],
      env_gap: [],
      fix_at: extra.fix_at || '',
    });
  };

  try {
    // 1. Intent (Epic 9 results)
    {
      const agentsMd = fs.existsSync(path.join(sandbox, 'AGENTS.md'))
        ? fs.readFileSync(path.join(sandbox, 'AGENTS.md'), 'utf8')
        : '';
      const hasCompass = /Decision compass/i.test(agentsMd);
      const intentDoc = findRoleDoc(r, coreDir, 'intent.md', engine);
      const digestScript = resolveScriptPath(r, path.join('scripts', 'session-start-digest.cjs'), path.join('scripts', 'session-start-digest.cjs'));
      let digestOk = false;
      let digestInfo = 'script missing';
      if (digestScript) {
        const res = spawnSync(process.execPath, [digestScript, '--no-probe', '--root', sandbox], { encoding: 'utf8', windowsHide: true });
        digestOk = res.status === 0;
        digestInfo = digestOk ? 'digest exit 0' : 'digest exit ' + res.status;
      }
      pushCheck('Intent', 'node', '9 results', hasCompass && Boolean(intentDoc) && digestOk,
        `compass=${hasCompass}, doc=${Boolean(intentDoc)}, ${digestInfo}`);
    }

    // 2. Broker (Epic 1 analytics)
    {
      const brokerDoc = findRoleDoc(r, coreDir, 'broker.md', engine);
      const brokerScript = resolveScriptPath(r, path.join('scripts', 'broker-preset.cjs'), path.join('scripts', 'broker-preset.cjs'));
      let resolvedOk = false;
      let info = 'script missing';
      if (brokerScript) {
        const res = spawnSync(process.execPath, [brokerScript, '--resolve', '--engine', engine, '--node', 'Run', '--root', sandbox, '--json'], { encoding: 'utf8', windowsHide: true });
        if (res.status === 0) {
          try {
            const parsed = JSON.parse(res.stdout);
            resolvedOk = Boolean(parsed && (parsed.ok || parsed.address || parsed.model));
            info = 'resolved=' + (parsed.address || parsed.model || 'ok');
          } catch {
            resolvedOk = true;
            info = 'exit 0';
          }
        } else {
          info = 'exit ' + res.status;
        }
      }
      pushCheck('Broker', 'helper', '1 analytics', Boolean(brokerDoc) && resolvedOk,
        `doc=${Boolean(brokerDoc)}, ${info}`);
    }

    // 3. Spec (Epic 6 discussion) - 2 demo cards
    const card1Path = path.join(sandbox, '.devtool', 'features', 'card-001-demo-standard.md');
    const card2Path = path.join(sandbox, '.devtool', 'features', 'card-002-demo-unmapped.md');
    {
      const specDoc = findRoleDoc(r, coreDir, 'spec.md', engine);
      const card1 = [
        '---',
        'id: "card-001-demo-standard"',
        'status: "in-progress"',
        'assignee: "Run"',
        'epic: "channels"',
        'labels: ["goal-canary", "wave-1"]',
        '---',
        '# card-001 Demo standard',
        '',
        '## Task',
        '001 \u00b7 work | Standard demo task | check: node -e "process.exit(0)" | 3 | card-002',
        '',
        '## Kit',
        '- Role: `run-mechanical` (.' + engine + '/agents/run/run-mechanical.md)',
        '- Skill: none',
        '- Tool: node',
        '- Access: sandbox',
        '- Data: project/GOAL.md',
        '- Model: agents/gemini-hydrogen',
        '',
        '## History',
        '- `Run`, ' + new Date().toISOString().slice(0, 10) + ': attempt, previous synthetic failure line',
        '',
        '## Result',
        '',
      ].join('\n');
      const card2 = [
        '---',
        'id: "card-002-demo-unmapped"',
        'status: "todo"',
        'assignee: "Kit"',
        'epic: "protocol"',
        'labels: ["goal-canary", "wave-1"]',
        '---',
        '# card-002 Demo unmapped',
        '',
        '## Task',
        '002 \u00b7 work | Unmapped role demo task | check: node -e "process.exit(0)" | 3 | done',
        '',
        '## Kit',
        '- Role: `run-mechanical` (.' + engine + '/agents/run/run-mechanical.md)',
        '- Skill: none',
        '- Tool: node',
        '- Access: sandbox',
        '- Data: project/GOAL.md',
        '- Model: agents/gemini-hydrogen',
        '',
        '## History',
        '- `Kit`, ' + new Date().toISOString().slice(0, 10) + ': role extended: run-mechanical',
        '',
        '## Result',
        '',
      ].join('\n');
      fs.writeFileSync(card1Path, card1, 'utf8');
      fs.writeFileSync(card2Path, card2, 'utf8');
      pushCheck('Spec', 'node', '6 discussion', Boolean(specDoc) && fs.existsSync(card1Path) && fs.existsSync(card2Path),
        `doc=${Boolean(specDoc)}, demoCards=2`);
    }

    // 4. Plumb (Epic 8 competencies)
    {
      const plumbDoc = findRoleDoc(r, coreDir, 'plumb.md', engine);
      const scrubScript = resolveScriptPath(r, path.join('scripts', 'plumb-scrub.cjs'), path.join('scripts', 'plumb-scrub.cjs'));
      let scrubOk = false;
      if (scrubScript) {
        const ps = require(scrubScript);
        const secrets = ps.loadSecrets(sandbox, new Set());
        const out = ps.scrub('password = canary_secret_value', secrets, new Set());
        const res = ps.residue(out.text, secrets);
        scrubOk = !out.text.includes('canary_secret_value') && Array.isArray(res);
      }
      pushCheck('Plumb', 'helper', '8 competencies', Boolean(plumbDoc) && scrubOk,
        `doc=${Boolean(plumbDoc)}, scrub=${scrubOk}`);
    }

    // 5. Kit (Epic 3 protocol)
    {
      const kitDoc = findRoleDoc(r, coreDir, 'kit.md', engine);
      const kcgPath = resolveScriptPath(r, path.join('board', 'checks', 'kit-completeness-gate.cjs'), path.join('board', 'checks', 'kit-completeness-gate.cjs'));
      const krdPath = resolveScriptPath(r, path.join('board', 'checks', 'kit-role-delta.cjs'), path.join('board', 'checks', 'kit-role-delta.cjs'));
      let kitOk = false;
      let detail = 'gate missing';
      if (kcgPath && krdPath) {
        const kcg = require(kcgPath);
        const krd = require(krdPath);
        const c2Text = fs.readFileSync(card2Path, 'utf8');
        const missing = kcg.missingUnits(c2Text);
        const deltaRaw = krd.judge(card2Path, c2Text);
        const deltaProbs = Array.isArray(deltaRaw) ? deltaRaw : (deltaRaw ? [deltaRaw] : []);
        kitOk = Array.isArray(missing) && missing.length === 0 && deltaProbs.length === 0;
        detail = `missingUnits=${missing.length}, roleDeltaProblems=${deltaProbs.length}`;
      }
      pushCheck('Kit', 'node', '3 protocol', Boolean(kitDoc) && kitOk,
        `doc=${Boolean(kitDoc)}, ${detail}`);
    }

    // 6. Describer (Epic 4 resources)
    {
      const descDoc = findRoleDoc(r, coreDir, 'asset-describer.md', engine);
      const dnPath = resolveScriptPath(r, path.join('scripts', 'dispatch-node.cjs'), path.join('scripts', 'dispatch-node.cjs'));
      let aliasOk = false;
      if (dnPath) {
        const dn = require(dnPath);
        const resolved = dn.resolveRoleFile('describer', sandbox);
        aliasOk = Boolean(resolved && path.basename(resolved) === 'asset-describer.md');
      }
      pushCheck('Describer', 'helper', '4 resources', Boolean(descDoc) && aliasOk,
        `doc=${Boolean(descDoc)}, aliasResolved=${aliasOk}`);
    }

    // 7. Run (Epic 7 channels)
    {
      const runDoc = findRoleDoc(r, coreDir, 'run.md', engine);
      const dpPath = resolveScriptPath(r, path.join('scripts', 'dispatch-prompt.cjs'), path.join('scripts', 'dispatch-prompt.cjs'));
      let runOk = false;
      let detail = 'dispatch-prompt missing';
      if (dpPath) {
        const dp = require(dpPath);
        const built = dp.build({
          node: 'Run',
          card: card1Path,
          marker: 'holding course',
          withTask: true,
          root: sandbox,
          engine,
          trace: true,
        });
        const p = built && built.prompt ? built.prompt : '';
        const historyStripped = !/## History/.test(p) && !/synthetic failure/.test(p);
        const hasProbe = /\[FORMA_TRACE\]/.test(p);
        runOk = Boolean(p) && historyStripped && hasProbe;
        detail = `historyStripped=${historyStripped}, traceProbe=${hasProbe}`;
      }
      pushCheck('Run', 'node', '7 channels', Boolean(runDoc) && runOk,
        `doc=${Boolean(runDoc)}, ${detail}`);
    }

    // 8. Archivist (Epic 2 structure)
    {
      const archDoc = findRoleDoc(r, coreDir, 'archivist.md', engine);
      const archSync = resolveScriptPath(r, path.join('scripts', 'archivist-sync.cjs'), path.join('scripts', 'archivist-sync.cjs'));
      const privPath = resolveScriptPath(r, path.join('board', 'checks', 'docs-privacy.cjs'), path.join('board', 'checks', 'docs-privacy.cjs'));
      let archOk = false;
      let detail = 'script missing';
      if (archSync) {
        const res = spawnSync(process.execPath, [archSync, '--sync-goals', '--root', sandbox], { encoding: 'utf8', windowsHide: true });
        const hasPlaybook = (dir) => {
          if (!fs.existsSync(dir)) return false;
          for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
            const p = path.join(dir, e.name);
            if (e.isDirectory() && hasPlaybook(p)) return true;
            if (e.isFile() && e.name === 'PLAYBOOK.md') return true;
          }
          return false;
        };
        const playbookExists = hasPlaybook(path.join(sandbox, 'project', 'docs'));
        let privOk = true;
        if (privPath) {
          const dp = require(privPath);
          const findings = dp.run({ root: sandbox });
          privOk = Array.isArray(findings) && findings.length === 0;
        }
        archOk = res.status === 0 && playbookExists && privOk;
        detail = `syncExit=${res.status}, playbook=${playbookExists}, privacy=${privOk}`;
      }
      pushCheck('Archivist', 'helper', '2 structure', Boolean(archDoc) && archOk,
        `doc=${Boolean(archDoc)}, ${detail}`);
    }

    // 9. Executor (Epic 10 template)
    {
      const execDoc = findRoleDoc(r, coreDir, 'executor.md', engine);
      const engCodePath = resolveScriptPath(r, path.join('board', 'checks', 'check-english-code.cjs'), path.join('board', 'checks', 'check-english-code.cjs'));
      let execOk = Boolean(engCodePath && fs.existsSync(engCodePath));
      if (execOk) {
        const src = fs.readFileSync(__filename, 'utf8');
        execOk = !/[^\x00-\x7F]/.test(src);
      }
      pushCheck('Executor', 'helper', '10 template', Boolean(execDoc) && execOk,
        `doc=${Boolean(execDoc)}, asciiContract=${execOk}`);
    }

    // 10. Core (Epic 5 balance)
    {
      const coreDoc = findRoleDoc(r, coreDir, 'core.md', engine);
      const passedCount = checks.filter((c) => c.ok).length;
      const coreOk = Boolean(coreDoc) && passedCount === 9;
      pushCheck('Core', 'node', '5 balance', coreOk,
        `doc=${Boolean(coreDoc)}, priorRoles=${passedCount}/9`);
    }

    const verifiedCount = checks.filter((c) => c.ok).length;
    const verdict = verifiedCount === 10 ? 'healthy' : 'friction_detected';
    const traceId = 'canary-' + engine;
    const now = new Date().toISOString();
    const passport = {
      traceId,
      scope: 'canary',
      engine,
      createdAt: now,
      updatedAt: now,
      verdict,
      verifiedRoles: verifiedCount,
      totalRoles: 10,
      transitions: [],
      entries: checks.map((c) => ({
        ts: now,
        node: c.role,
        roleClass: c.roleClass,
        epic: c.epic,
        card: null,
        engine,
        model: null,
        stage: c.ok ? 'pass' : 'fail',
        clarity: c.clarity,
        guessed: c.guessed,
        mismatch: c.mismatch,
        env_gap: c.env_gap,
        fix_at: c.fix_at,
        detail: c.detail,
        objective: { guardBlocks: 0, guardCodes: [], attempts: 0 },
      })),
    };

    let savedPath = null;
    if (fs.existsSync(path.join(r, '.forma'))) {
      savedPath = traceFilePath(r, traceId);
      savePassport(savedPath, passport);
    }

    return {
      ok: verifiedCount === 10,
      verdict,
      engine,
      verifiedRoles: verifiedCount,
      totalRoles: 10,
      traceId,
      traceFile: savedPath,
      sandbox: keep ? sandbox : null,
      checks,
    };
  } finally {
    if (!keep) {
      try { fs.rmSync(sandbox, { recursive: true, force: true }); } catch { /* ignore */ }
    }
  }
}

function loadTracePassports(root, opts = {}) {
  const r = root ? path.resolve(root) : defaultRoot();
  const dir = path.join(r, TRACES_DIR_REL);
  if (!fs.existsSync(dir)) return [];
  let files = [];
  try {
    files = fs.readdirSync(dir)
      .filter((n) => /^trace-.*\.json$/i.test(n))
      .map((n) => {
        const full = path.join(dir, n);
        const st = fs.statSync(full);
        return { name: n, full, mtimeMs: st.mtimeMs };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs);
  } catch {
    return [];
  }

  let selected = files;
  if (opts.traceId) {
    const targetName = 'trace-' + String(opts.traceId).replace(/[^a-zA-Z0-9_.-]/g, '-') + '.json';
    selected = files.filter((f) => f.name === targetName || f.name.includes(opts.traceId));
  } else if (!opts.all) {
    selected = files.slice(0, 1);
  }

  const out = [];
  for (const f of selected) {
    try {
      const parsed = JSON.parse(fs.readFileSync(f.full, 'utf8'));
      if (parsed && typeof parsed === 'object') out.push(parsed);
    } catch { /* ignore */ }
  }
  return out;
}

function buildTraceReport(opts = {}) {
  const r = opts.root ? path.resolve(opts.root) : defaultRoot();
  const format = String(opts.format || 'markdown').toLowerCase();
  const passports = loadTracePassports(r, opts);
  const rows = [];
  const fixes = [];
  let totalBlocks = 0;

  for (const p of passports) {
    const entries = Array.isArray(p.entries) ? p.entries : [];
    for (const e of entries) {
      const blocks = e.objective && Number.isFinite(e.objective.guardBlocks) ? e.objective.guardBlocks : 0;
      totalBlocks += blocks;
      const engModel = [e.engine, e.model].filter(Boolean).join(' / ') || '-';
      const friction = []
        .concat((e.guessed || []).map((x) => 'guessed: ' + x))
        .concat((e.mismatch || []).map((x) => 'mismatch: ' + x))
        .concat((e.env_gap || []).map((x) => 'env_gap: ' + x));
      rows.push({
        traceId: p.traceId,
        role: e.node || '-',
        engineModel: engModel,
        clarity: e.clarity != null ? String(e.clarity) : '-',
        guardBlocks: blocks,
        friction: friction.length ? friction.join('; ') : 'none',
        fixAt: e.fix_at || '-',
      });
      if (e.fix_at) fixes.push(e.node + ': ' + e.fix_at);
    }
  }

  if (format === 'json') {
    return JSON.stringify({
      traces: passports.length,
      entries: rows.length,
      totalGuardBlocks: totalBlocks,
      rows,
      fixes,
    }, null, 2);
  }

  if (!rows.length) {
    return 'No trace entries found.';
  }

  if (format === 'text') {
    const lines = ['10-Role Through-Line Audit & Friction Report'];
    for (const row of rows) {
      lines.push(`- ${row.role} | ${row.engineModel} | clarity=${row.clarity} | blocks=${row.guardBlocks} | ${row.friction} | fix=${row.fixAt}`);
    }
    if (fixes.length) {
      lines.push('Top improvement targets:');
      for (const fx of fixes) lines.push('  * ' + fx);
    }
    return lines.join('\n');
  }

  const md = [
    '| Role | Engine/Model | Clarity | Guard Blocks | Guessed / Mismatches / Env Gaps | Suggested Fix |',
    '| --- | --- | --- | --- | --- | --- |',
  ];
  for (const row of rows) {
    const esc = (s) => String(s).replace(/\|/g, '\\|');
    md.push(`| ${esc(row.role)} | ${esc(row.engineModel)} | ${esc(row.clarity)} | ${row.guardBlocks} | ${esc(row.friction)} | ${esc(row.fixAt)} |`);
  }
  if (fixes.length) {
    md.push('', 'Top improvement targets:');
    for (const fx of fixes) md.push('- ' + fx);
  }
  return md.join('\n');
}

function selfTest() {
  const dir = fs.mkdtempSync(path.join(tempBase(), 'forma-trace-st-'));
  try {
    // 1. Toggle lifecycle & scope matching
    const onAll = setTraceOn({ root: dir, scope: 'all', runId: 'st-1', engine: 'gemini' });
    assert.equal(onAll.state.enabled, true);
    assert.equal(isTraceActive(dir, { card: 'card-001' }), true);
    assert.equal(getTraceStatus({ root: dir }).enabled, true);

    setTraceOn({ root: dir, scope: 'card-002', runId: 'st-2' });
    assert.equal(isTraceActive(dir, { card: 'card-002' }), true);
    assert.equal(isTraceActive(dir, { card: 'card-001' }), false);

    setTraceOn({ root: dir, scope: 'wave-2', runId: 'st-3' });
    const wCard = path.join(dir, '.devtool', 'features', 'card-003-test.md');
    fs.mkdirSync(path.dirname(wCard), { recursive: true });
    fs.writeFileSync(wCard, '---\nid: "card-003"\nlabels: ["wave-2"]\n---\n# c3\n', 'utf8');
    assert.equal(isTraceActive(dir, { card: wCard }), true);
    assert.equal(isTraceActive(dir, { wave: 'wave-1' }), false);

    setTraceOff({ root: dir });
    assert.equal(isTraceActive(dir, { card: 'card-001' }), false);

    // 2. Payload extraction (node + helper)
    const nExt = extractTracePayload('Done.\n[FORMA_TRACE] {"clarity":3,"guessed":["path"],"mismatch":[],"env_gap":[],"fix_at":"run.md:sec1"}');
    assert.equal(nExt.clarity, 3);
    assert.deepEqual(nExt.guessed, ['path']);
    assert.equal(nExt.fix_at, 'run.md:sec1');

    const hExt = extractTracePayload(JSON.stringify({ ok: true, _trace: { clarity: 4, guessed: [], mismatch: ['m1'], env_gap: [], fix_at: '' } }));
    assert.equal(hExt.clarity, 4);
    assert.deepEqual(hExt.mismatch, ['m1']);

    // 3. Record + objective guard-events + report
    fs.mkdirSync(path.join(dir, '.forma', 'living'), { recursive: true });
    fs.writeFileSync(path.join(dir, '.forma', 'living', 'guard-events.jsonl'),
      JSON.stringify({ ts: new Date().toISOString(), guard_id: 'guard-delete', action: 'block', card: 'card-003' }) + '\n', 'utf8');
    const rec = recordNodeTrace({
      root: dir,
      node: 'Run',
      card: wCard,
      traceId: 'st-rec',
      engine: 'gemini',
      model: 'agents/gemini-hydrogen',
      response: 'ok\n[FORMA_TRACE] {"clarity":2,"guessed":["x"],"mismatch":[],"env_gap":["missing"],"fix_at":"kit.md:1"}',
    });
    assert.equal(rec.ok, true);
    assert.equal(rec.entry.objective.guardBlocks, 1);
    assert.deepEqual(rec.entry.objective.guardCodes, ['guard-delete']);

    const md = buildTraceReport({ root: dir, traceId: 'st-rec', format: 'markdown' });
    assert.ok(md.includes('| Role | Engine/Model |'));
    assert.ok(md.includes('kit.md:1'));

    // 4. Canary circuit (10/10)
    const canary = runCanary({ root: defaultRoot(), engine: 'gemini' });
    assert.equal(canary.verifiedRoles, 10, 'expected 10/10 canary roles: ' + JSON.stringify(canary.checks));
    assert.equal(canary.verdict, 'healthy');

    console.log('forma-trace self-test: PASS');
    return 0;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function parseArgs(argv) {
  const out = {
    on: false, off: false, status: false, promptBlock: false,
    record: false, canary: false, report: false, selfTest: false,
    helper: false, keep: false, json: false, latest: false, all: false,
    root: null, scope: null, runId: null, engine: null, node: null,
    card: null, traceId: null, trace: null, model: null, stage: null,
    response: null, responseFile: null, clarity: null, guessed: null,
    mismatch: null, envGap: null, fixAt: null, agentId: null, format: null,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--on') out.on = true;
    else if (a === '--off') out.off = true;
    else if (a === '--status') out.status = true;
    else if (a === '--prompt-block') out.promptBlock = true;
    else if (a === '--record') out.record = true;
    else if (a === '--canary') out.canary = true;
    else if (a === '--report') out.report = true;
    else if (a === '--self-test') out.selfTest = true;
    else if (a === '--helper') out.helper = true;
    else if (a === '--keep') out.keep = true;
    else if (a === '--json') out.json = true;
    else if (a === '--latest') out.latest = true;
    else if (a === '--all') out.all = true;
    else if (a === '--root' && i + 1 < argv.length) out.root = argv[++i];
    else if (a === '--scope' && i + 1 < argv.length) out.scope = argv[++i];
    else if (a === '--run-id' && i + 1 < argv.length) out.runId = argv[++i];
    else if (a === '--engine' && i + 1 < argv.length) out.engine = argv[++i];
    else if (a === '--node' && i + 1 < argv.length) out.node = argv[++i];
    else if (a === '--card' && i + 1 < argv.length) out.card = argv[++i];
    else if (a === '--trace-id' && i + 1 < argv.length) out.traceId = argv[++i];
    else if (a === '--trace' && i + 1 < argv.length) out.trace = argv[++i];
    else if (a === '--model' && i + 1 < argv.length) out.model = argv[++i];
    else if (a === '--stage' && i + 1 < argv.length) out.stage = argv[++i];
    else if (a === '--response' && i + 1 < argv.length) out.response = argv[++i];
    else if (a === '--response-file' && i + 1 < argv.length) out.responseFile = argv[++i];
    else if (a === '--clarity' && i + 1 < argv.length) out.clarity = argv[++i];
    else if (a === '--guessed' && i + 1 < argv.length) out.guessed = argv[++i];
    else if (a === '--mismatch' && i + 1 < argv.length) out.mismatch = argv[++i];
    else if (a === '--env-gap' && i + 1 < argv.length) out.envGap = argv[++i];
    else if (a === '--fix-at' && i + 1 < argv.length) out.fixAt = argv[++i];
    else if (a === '--agent-id' && i + 1 < argv.length) out.agentId = argv[++i];
    else if (a === '--format' && i + 1 < argv.length) out.format = argv[++i];
    else {
      console.error('Unknown argument: ' + a);
      process.exit(2);
    }
  }
  return out;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const root = args.root ? path.resolve(args.root) : defaultRoot();

  if (args.selfTest) {
    process.exit(selfTest());
  }
  if (args.on) {
    const res = setTraceOn({ root, scope: args.scope, runId: args.runId, engine: args.engine });
    console.log(args.json ? JSON.stringify(res.state, null, 2) : `trace-mode: ON (scope=${res.state.scope}, runId=${res.state.runId})`);
    process.exit(0);
  }
  if (args.off) {
    const res = setTraceOff({ root });
    console.log(args.json ? JSON.stringify(res.state, null, 2) : 'trace-mode: OFF');
    process.exit(0);
  }
  if (args.status) {
    const st = getTraceStatus({ root });
    console.log(args.json ? JSON.stringify(st, null, 2) : `trace-mode: ${st.enabled ? 'ON' : 'OFF'} | scope=${st.scope} | traces=${st.tracesCount}`);
    process.exit(0);
  }
  if (args.promptBlock) {
    if (!args.node) {
      console.error('--node is required for --prompt-block');
      process.exit(2);
    }
    const block = getTracePromptBlock(args.node, { isHelper: args.helper ? true : undefined });
    if (args.json) console.log(JSON.stringify({ node: args.node, isHelper: args.helper || isHelperRole(args.node), block }));
    else process.stdout.write(block.replace(/^\n+/, '') + '\n');
    process.exit(0);
  }
  if (args.record) {
    if (!args.node) {
      console.error('--node is required for --record');
      process.exit(2);
    }
    const res = recordNodeTrace({
      root,
      node: args.node,
      card: args.card,
      traceId: args.traceId,
      engine: args.engine,
      model: args.model,
      stage: args.stage,
      response: args.response,
      responseFile: args.responseFile,
      clarity: args.clarity,
      guessed: args.guessed,
      mismatch: args.mismatch,
      env_gap: args.envGap,
      fix_at: args.fixAt,
      agentId: args.agentId,
    });
    console.log(args.json ? JSON.stringify(res, null, 2) : `recorded ${res.entry.node} -> ${res.traceFile}`);
    process.exit(0);
  }
  if (args.canary) {
    const res = runCanary({ root, engine: args.engine, keep: args.keep });
    if (args.json) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.log(`canary (${res.engine}): ${res.verdict} (${res.verifiedRoles}/${res.totalRoles} roles verified)`);
      for (const c of res.checks) {
        console.log(`  [${c.ok ? 'OK' : 'FAIL'}] ${c.role} (${c.epic}): ${c.detail}`);
      }
    }
    process.exit(res.ok ? 0 : 1);
  }
  if (args.report) {
    const out = buildTraceReport({
      root,
      traceId: args.trace || args.traceId,
      latest: args.latest,
      all: args.all,
      format: args.format || 'markdown',
    });
    console.log(out);
    process.exit(0);
  }

  console.error('usage: node forma-trace.cjs --on|--off|--status|--prompt-block|--record|--canary|--report|--self-test');
  process.exit(2);
}

module.exports = {
  CONTROL_NODES,
  HELPER_NODES,
  readTraceMode,
  writeTraceMode,
  isTraceActive,
  getTracePromptBlock,
  extractTracePayload,
  recordNodeTrace,
  recordBoardTransition,
  runCanary,
  buildTraceReport,
  selfTest,
};

if (require.main === module) main();
