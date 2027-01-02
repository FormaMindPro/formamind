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
const AUDIT_MODES = ['user', 'audit', 'dev'];
const DEFAULT_AUDIT_MODE = 'user';
const DEFAULT_ISSUES_URL = 'https://github.com/FormaMindPro/formamind/issues';
const DEFAULT_GITHUB_REPO = 'FormaMindPro/formamind';

const CORE_PATH_RE = /(?:^|[\s`'"])(?:\.forma\/|\.[a-z0-9-]+\/(?:agents|hooks|rules|scripts|roles|plugins)\/|skills\/forma\/|AGENTS\.md|bin\/forma|scripts\/|forma-trace|dispatch-prompt|dispatch-node|card-move|session-start-digest|plumb-scrub|broker-preset|hygiene-check|guard-[a-z0-9-]+|intent\.md|spec\.md|kit\.md|run\.md|core\.md|broker\.md|archivist\.md|plumb\.md|executor\.md|asset-describer\.md|boards\.json|v3-forma-project)/i;
const PROJECT_PATH_RE = /(?:^|[\s`'"])(?:project\/|goals\/|VARS\/|\.env\b|PROJECT\.md|RULES\.md|ROUTE\.md|GOAL\.md|ROADMAP\.md|BRIEF\.md|models\.json|HYGIENE\.json|card-\d+)/i;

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

function findProjectMdFile(root) {
  const r = root ? path.resolve(root) : defaultRoot();
  const candidates = [
    path.join(r, 'project', 'config', 'PROJECT.md'),
    path.join(r, 'config', 'PROJECT.md'),
    path.join(r, 'PROJECT.md'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0];
}

function parseGithubRepoFromUrl(url) {
  const m = /github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)(?:\/|$)/i.exec(String(url || ''));
  return m ? m[1].replace(/\.git$/i, '') : DEFAULT_GITHUB_REPO;
}

function readProjectAuditConfig(root) {
  const r = root ? path.resolve(root) : defaultRoot();
  const projectFile = findProjectMdFile(r);
  let mode = DEFAULT_AUDIT_MODE;
  let declared = false;
  let issuesUrl = DEFAULT_ISSUES_URL;
  if (fs.existsSync(projectFile)) {
    try {
      const txt = fs.readFileSync(projectFile, 'utf8');
      for (const line of txt.split(/\r?\n/)) {
        if (!line.startsWith('|')) continue;
        const cells = line.split('|');
        if (cells.length < 3) continue;
        const col1 = cells[1] || '';
        const col2 = (cells[2] || '').replace(/<!--[\s\S]*?-->/g, '').replace(/`/g, '').trim();
        const isModeRow = /<!--\s*k:audit\.mode\s*-->/i.test(col1)
          || /^\s*(?:Through-line audit mode|Audit mode|\u0420\u0435\u0436\u0438\u043c \u0441\u043a\u0432\u043e\u0437\u043d\u043e\u0433\u043e \u0430\u0443\u0434\u0438\u0442\u0430|\u0420\u0435\u0436\u0438\u043c \u0430\u0443\u0434\u0438\u0442\u0430)/i.test(col1.replace(/<!--[\s\S]*?-->/g, ''));
        if (isModeRow) {
          const tok = (col2.match(/\b(user|audit|dev)\b/i) || [])[1];
          if (tok) {
            mode = tok.toLowerCase();
            declared = true;
          }
        }
        const isUrlRow = /<!--\s*k:audit\.issues_url\s*-->/i.test(col1)
          || /^\s*(?:Core audit issues URL|Core issues URL|\u0410\u0434\u0440\u0435\u0441 \u0434\u043b\u044f \u043e\u0442\u0447[\u0435\u0451]\u0442\u043e\u0432 \u043f\u043e \u044f\u0434\u0440\u0443|\u0410\u0434\u0440\u0435\u0441 \u043e\u0442\u0447[\u0435\u0451]\u0442\u043e\u0432 \u044f\u0434\u0440\u0430)/i.test(col1.replace(/<!--[\s\S]*?-->/g, ''));
        if (isUrlRow) {
          const um = /(https?:\/\/[^\s|)`'"]+)/i.exec(col2);
          if (um) issuesUrl = um[1].trim();
        }
      }
    } catch { /* fallback to defaults */ }
  }
  return {
    mode,
    declared,
    issuesUrl,
    githubRepo: parseGithubRepoFromUrl(issuesUrl),
    projectFile: fs.existsSync(projectFile) ? projectFile : null,
  };
}

function setProjectAuditMode(root, nextMode, opts = {}) {
  const r = root ? path.resolve(root) : defaultRoot();
  const norm = String(nextMode || '').trim().toLowerCase();
  if (!AUDIT_MODES.includes(norm)) {
    throw new Error('Invalid audit mode: ' + nextMode + ' (expected: ' + AUDIT_MODES.join(', ') + ')');
  }
  const projectFile = findProjectMdFile(r);
  const issuesUrl = String(opts.issuesUrl || DEFAULT_ISSUES_URL).trim() || DEFAULT_ISSUES_URL;
  let updated = false;

  if (fs.existsSync(projectFile)) {
    const raw = fs.readFileSync(projectFile, 'utf8');
    const eol = raw.includes('\r\n') ? '\r\n' : '\n';
    const lines = raw.split(/\r?\n/);
    let modeIdx = -1;
    let urlIdx = -1;
    for (let i = 0; i < lines.length; i += 1) {
      if (!lines[i].startsWith('|')) continue;
      if (/<!--\s*k:audit\.mode\s*-->/i.test(lines[i])) modeIdx = i;
      if (/<!--\s*k:audit\.issues_url\s*-->/i.test(lines[i])) urlIdx = i;
    }
    if (modeIdx >= 0) {
      const cells = lines[modeIdx].split('|');
      if (cells.length >= 3) {
        cells[2] = ' `' + norm + '` ';
        lines[modeIdx] = cells.join('|');
        updated = true;
      }
    } else {
      const isRu = /<!--\s*k:language\s*-->[^\n]*\u0440\u0443\u0441/i.test(raw);
      const modeRow = isRu
        ? '| \u0420\u0435\u0436\u0438\u043c \u0441\u043a\u0432\u043e\u0437\u043d\u043e\u0433\u043e \u0430\u0443\u0434\u0438\u0442\u0430 <!-- k:audit.mode --> | `' + norm + '` |'
        : '| Through-line audit mode <!-- k:audit.mode --> | `' + norm + '` |';
      const urlRow = isRu
        ? '| \u0410\u0434\u0440\u0435\u0441 \u0434\u043b\u044f \u043e\u0442\u0447\u0451\u0442\u043e\u0432 \u043f\u043e \u044f\u0434\u0440\u0443 <!-- k:audit.issues_url --> | `' + issuesUrl + '` |'
        : '| Core audit issues URL <!-- k:audit.issues_url --> | `' + issuesUrl + '` |';
      let insertAt = -1;
      let inRoutes = false;
      for (let i = 0; i < lines.length; i += 1) {
        if (/<!--\s*k:routes\s*-->/i.test(lines[i]) || /^\*\*(\u041c\u0430\u0440\u0448\u0440\u0443\u0442\u044b|Routes)\*\*/i.test(lines[i])) {
          inRoutes = true;
          continue;
        }
        if (inRoutes && lines[i].startsWith('|')) {
          insertAt = i + 1;
        } else if (inRoutes && insertAt > 0 && !lines[i].startsWith('|')) {
          break;
        }
      }
      const toInsert = urlIdx >= 0 ? [modeRow] : [modeRow, urlRow];
      if (insertAt > 0) {
        lines.splice(insertAt, 0, ...toInsert);
      } else {
        lines.push('', '| Field | Value |', '| --- | --- |', ...toInsert);
      }
      updated = true;
    }
    if (updated) {
      fs.writeFileSync(projectFile, lines.join(eol), 'utf8');
    }
  }

  if (norm === 'audit' || norm === 'dev') {
    const prev = readTraceMode(r);
    writeTraceMode(r, {
      enabled: true,
      mode: norm,
      scope: 'all',
      runId: (prev && prev.enabled && prev.runId) ? prev.runId : defaultRunId(),
      engine: opts.engine || (prev && prev.engine) || null,
      updatedAt: new Date().toISOString(),
    });
  } else {
    const prev = readTraceMode(r);
    writeTraceMode(r, {
      enabled: false,
      mode: 'user',
      scope: (prev && prev.scope) || 'all',
      runId: (prev && prev.runId) || '',
      engine: (prev && prev.engine) || null,
      updatedAt: new Date().toISOString(),
    });
  }

  const cfg = readProjectAuditConfig(r);
  return { ok: true, mode: norm, issuesUrl: cfg.issuesUrl, githubRepo: cfg.githubRepo, projectFile: cfg.projectFile, updated };
}

function getTraceStatus(opts = {}) {
  const r = opts.root ? path.resolve(opts.root) : defaultRoot();
  const state = readTraceMode(r);
  const cfg = readProjectAuditConfig(r);
  const tracesDir = path.join(r, TRACES_DIR_REL);
  let traceFiles = [];
  try {
    traceFiles = fs.readdirSync(tracesDir)
      .filter((n) => /^trace-.*\.json$/i.test(n))
      .sort()
      .map((n) => path.join(TRACES_DIR_REL, n).replace(/\\/g, '/'));
  } catch { /* ignore */ }
  const permanent = cfg.mode === 'audit' || cfg.mode === 'dev';
  return {
    enabled: permanent || Boolean(state && state.enabled),
    auditMode: cfg.mode,
    auditModeDeclared: cfg.declared,
    issuesUrl: cfg.issuesUrl,
    githubRepo: cfg.githubRepo,
    permanent,
    scope: permanent ? 'all' : ((state && state.scope) || 'all'),
    runId: (state && state.runId) || null,
    engine: (state && state.engine) || null,
    updatedAt: (state && state.updatedAt) || null,
    tracesCount: traceFiles.length,
    traceFiles,
  };
}

function isTraceActive(root, opts = {}) {
  const cfg = readProjectAuditConfig(root);
  if (cfg.mode === 'audit' || cfg.mode === 'dev') return true;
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
  const tool_errors = toList(opts.tool_errors != null ? opts.tool_errors : opts.toolErrors, []);
  const return_reason = opts.return_reason != null ? String(opts.return_reason).trim()
    : (opts.returnReason != null ? String(opts.returnReason).trim() : '');
  const json_valid = typeof opts.json_valid === 'boolean' ? opts.json_valid
    : (typeof opts.jsonValid === 'boolean' ? opts.jsonValid : null);
  const fallback_used = typeof opts.fallback_used === 'boolean' ? opts.fallback_used
    : (typeof opts.fallbackUsed === 'boolean' ? opts.fallbackUsed : null);
  const fix_at = opts.fix_at != null ? String(opts.fix_at).trim()
    : (opts.fixAt != null ? String(opts.fixAt).trim() : extracted.fix_at);
  const dedupKey = opts.dedupKey ? String(opts.dedupKey).trim() : null;

  const { file, passport } = loadOrCreatePassport(r, traceId, scope);
  if (dedupKey && passport.entries.some((e) => e && e.dedupKey === dedupKey)) {
    return { ok: true, deduplicated: true, traceId, traceFile: file };
  }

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
    tool_errors,
    ...(return_reason ? { return_reason } : {}),
    ...(json_valid !== null ? { json_valid } : {}),
    ...(fallback_used !== null ? { fallback_used } : {}),
    ...(dedupKey ? { dedupKey } : {}),
    fix_at,
    objective,
  };

  passport.entries.push(entry);
  savePassport(file, passport);
  return { ok: true, traceId, traceFile: file, entry };
}

function recordHelperTelemetry(root, helperName, payload, opts = {}) {
  const r = root ? path.resolve(root) : defaultRoot();
  if (!opts.force && !isTraceActive(r, { card: payload && payload.card })) {
    return { ok: true, skipped: true };
  }
  const p = payload && typeof payload === 'object' ? payload : {};
  const normHelper = normalizeNodeName(helperName);
  const toolErrors = [];
  if (p.error) toolErrors.push(String(p.error).slice(0, 200));
  if (Array.isArray(p.errors)) {
    for (const err of p.errors) {
      if (err) toolErrors.push(String(err).slice(0, 200));
    }
  }
  if (Number.isFinite(Number(p.failed)) && Number(p.failed) > 0) {
    toolErrors.push(`failed=${Number(p.failed)}`);
  }
  if (Number.isFinite(Number(p.exit_code)) && Number(p.exit_code) !== 0) {
    toolErrors.push(`exit_code=${Number(p.exit_code)}`);
  }
  if (p.ok === false && !toolErrors.length) {
    toolErrors.push(String(p.detail || p.reason || 'helper returned ok=false').slice(0, 200));
  }
  const jsonValid = typeof p.json_valid === 'boolean'
    ? p.json_valid
    : (p.json_parse_fail ? false : true);
  if (jsonValid === false && !toolErrors.some((x) => /json/i.test(x))) {
    toolErrors.push('json_parse_fail');
  }
  const fallbackUsed = Boolean(
    p.fallback_used || p.fallback || p.event === 'fallback'
    || (typeof p.model === 'string' && p.model.includes('+'))
  );
  const clarity = !jsonValid ? 1 : (toolErrors.length > 0 ? 2 : (fallbackUsed ? 3 : 4));
  const fixAt = !jsonValid
    ? `helper:${normHelper.toLowerCase()} -> enforce valid JSON output / check model`
    : (toolErrors.length > 0 ? `helper:${normHelper.toLowerCase()} -> inspect ${toolErrors[0]}` : '');

  return recordNodeTrace({
    root: r,
    node: normHelper,
    card: p.card || opts.card || null,
    traceId: opts.traceId,
    engine: p.engine || opts.engine || null,
    model: p.model || opts.model || null,
    stage: p.mode || p.event || opts.stage || 'helper-run',
    clarity,
    tool_errors: toolErrors,
    json_valid: jsonValid,
    fallback_used: fallbackUsed,
    fix_at: fixAt,
    dedupKey: opts.dedupKey || (p.run_id ? `helper:${normHelper}:${p.run_id}` : null),
  });
}

function recordBoardTransition(opts = {}) {
  const r = opts.root ? path.resolve(opts.root) : defaultRoot();
  const mode = readTraceMode(r);
  const traceId = String(opts.traceId || (mode && mode.runId) || 'default').trim();
  const scope = String(opts.scope || (mode && mode.scope) || 'all').trim();
  const cardShort = extractCardCode(opts.card) || (opts.card ? String(opts.card) : null);
  const fromStatus = opts.fromStatus ? String(opts.fromStatus).trim() : null;
  const fromAssignee = opts.fromAssignee ? String(opts.fromAssignee).trim() : null;
  const toVal = opts.to ? String(opts.to).trim() : null;
  const noteStr = opts.note ? String(opts.note).slice(0, 200) : null;

  const isReturn = Boolean(
    opts.isReturn
    || ((fromStatus === 'review' || fromStatus === 'in-progress') && (toVal === 'kit' || toVal === 'spec' || toVal === 'backlog'))
    || (noteStr && /\b(?:return|rework|defect|mismatch|retry|\u0432\u043e\u0437\u0432\u0440\u0430\u0442|\u0434\u043e\u0440\u0430\u0431\u043e\u0442|\u0434\u0435\u0444\u0435\u043a\u0442)\b/i.test(noteStr))
  );
  const returnReason = opts.returnReason
    ? String(opts.returnReason).trim()
    : (isReturn ? (noteStr || `returned from ${fromStatus || '?'}/${fromAssignee || '?'} to ${toVal || '?'}`) : null);

  const { file, passport } = loadOrCreatePassport(r, traceId, scope);
  const transition = {
    ts: new Date().toISOString(),
    card: cardShort,
    ...(fromStatus ? { fromStatus } : {}),
    ...(fromAssignee ? { fromAssignee } : {}),
    to: toVal,
    stage: opts.stage || null,
    node: opts.node || null,
    note: noteStr,
    ...(isReturn ? { isReturn: true, return_reason: returnReason } : {}),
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

function classifyFinding(entry) {
  const e = entry || {};
  const blocks = e.objective && Number.isFinite(e.objective.guardBlocks) ? e.objective.guardBlocks : 0;
  const guardCodes = e.objective && Array.isArray(e.objective.guardCodes) ? e.objective.guardCodes : [];
  const guessed = Array.isArray(e.guessed) ? e.guessed : [];
  const mismatch = Array.isArray(e.mismatch) ? e.mismatch : [];
  const envGap = Array.isArray(e.env_gap) ? e.env_gap : [];
  const toolErrors = Array.isArray(e.tool_errors) ? e.tool_errors : [];
  const returnReason = String(e.return_reason || '').trim();
  const jsonInvalid = e.json_valid === false;
  const fallbackUsed = e.fallback_used === true;
  const fixAt = String(e.fix_at || '').trim();
  const lowClarity = e.clarity != null && Number.isFinite(Number(e.clarity)) && Number(e.clarity) <= 2;

  const hasFriction = lowClarity || guessed.length > 0 || mismatch.length > 0 || envGap.length > 0
    || toolErrors.length > 0 || Boolean(returnReason) || jsonInvalid || fallbackUsed
    || Boolean(fixAt) || blocks > 0;
  if (!hasFriction) return { hasFriction: false, layer: 'none', reason: '' };

  if (fixAt) {
    const fixProject = PROJECT_PATH_RE.test(fixAt);
    const fixCore = CORE_PATH_RE.test(fixAt);
    if (fixProject && !fixCore) return { hasFriction: true, layer: 'project', reason: 'project target in fix_at' };
    if (fixCore && !fixProject) return { hasFriction: true, layer: 'core', reason: 'core target in fix_at' };
  }

  const combined = []
    .concat(fixAt ? [fixAt] : [])
    .concat(mismatch)
    .concat(envGap)
    .concat(guessed)
    .concat(toolErrors)
    .concat(returnReason ? [returnReason] : [])
    .concat(guardCodes)
    .join(' ');
  const hitCore = CORE_PATH_RE.test(combined);
  const hitProject = PROJECT_PATH_RE.test(combined);

  if (hitCore && !hitProject) return { hasFriction: true, layer: 'core', reason: 'core path or guard signal' };
  if (hitProject && !hitCore) return { hasFriction: true, layer: 'project', reason: 'project config or card signal' };
  if (hitCore && hitProject) {
    return (mismatch.length > 0 || blocks > 0 || jsonInvalid)
      ? { hasFriction: true, layer: 'core', reason: 'protocol mismatch, guard block, or helper JSON failure' }
      : { hasFriction: true, layer: 'project', reason: 'project-side configuration gap' };
  }
  if (mismatch.length > 0 || blocks > 0 || jsonInvalid || toolErrors.length > 0) {
    return { hasFriction: true, layer: 'core', reason: 'instruction/script mismatch, guard block, or tool error' };
  }
  return { hasFriction: true, layer: 'project', reason: 'local task or environment gap' };
}

function readFormaVersion(root) {
  const r = root ? path.resolve(root) : defaultRoot();
  const candidates = [
    path.join(r, '.forma', 'install-manifest.json'),
    path.join(r, 'package.json'),
  ];
  for (const f of candidates) {
    if (!fs.existsSync(f)) continue;
    try {
      const j = JSON.parse(fs.readFileSync(f, 'utf8'));
      if (j && typeof j.version === 'string' && j.version.trim()) return j.version.trim();
      if (j && typeof j.formaVersion === 'string' && j.formaVersion.trim()) return j.formaVersion.trim();
    } catch { /* ignore */ }
  }
  return 'unknown';
}

function scrubExternalText(root, text) {
  const r = root ? path.resolve(root) : defaultRoot();
  const scrubPath = resolveScriptPath(r, path.join('scripts', 'plumb-scrub.cjs'), path.join('scripts', 'plumb-scrub.cjs'));
  let cleaned = String(text || '');
  // Mask local absolute Windows/POSIX user paths before external output
  cleaned = cleaned
    .replace(/[A-Za-z]:\\[^\s"'`<>|]+/g, '<local-path>')
    .replace(/[A-Za-z]:\/[^\s"'`<>|]+/g, '<local-path>')
    .replace(/\/(?:Users|home)\/[^\s"'`<>|]+/g, '<local-path>');
  if (scrubPath) {
    try {
      const ps = require(scrubPath);
      const secrets = ps.loadSecrets(r, new Set());
      const out = ps.scrub(cleaned, secrets, new Set());
      const res = ps.residue(out.text, secrets);
      return { ok: !res.length, text: out.text, refused: res };
    } catch { /* fall through */ }
  }
  return { ok: true, text: cleaned, refused: [] };
}

function checkGhAuth() {
  try {
    const res = spawnSync('gh', ['auth', 'status'], { encoding: 'utf8', windowsHide: true, timeout: 4000 });
    if (res.error) return { ghAvailable: false, ghAuthenticated: false };
    return { ghAvailable: true, ghAuthenticated: res.status === 0 };
  } catch {
    return { ghAvailable: false, ghAuthenticated: false };
  }
}

function collectReportData(root, opts = {}) {
  const cfg = readProjectAuditConfig(root);
  const mode = (opts.mode && AUDIT_MODES.includes(String(opts.mode).toLowerCase()))
    ? String(opts.mode).toLowerCase()
    : cfg.mode;
  const passports = loadTracePassports(root, opts);
  const rows = [];
  const fixes = [];
  const projectFindings = [];
  const coreFindings = [];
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
        .concat((e.env_gap || []).map((x) => 'env_gap: ' + x))
        .concat((e.tool_errors || []).map((x) => 'tool_error: ' + x))
        .concat(e.return_reason ? ['return: ' + e.return_reason] : [])
        .concat(e.json_valid === false ? ['json_valid=false'] : [])
        .concat(e.fallback_used === true ? ['fallback_used'] : []);
      const triage = classifyFinding(e);
      const row = {
        traceId: p.traceId,
        role: e.node || '-',
        engineModel: engModel,
        clarity: e.clarity != null ? String(e.clarity) : '-',
        guardBlocks: blocks,
        friction: friction.length ? friction.join('; ') : 'none',
        fixAt: e.fix_at || '-',
        layer: triage.layer,
        reason: triage.reason,
      };
      rows.push(row);
      if (e.fix_at) fixes.push(e.node + ': ' + e.fix_at);
      if (triage.layer === 'project') projectFindings.push(row);
      else if (triage.layer === 'core') coreFindings.push(row);
    }
  }

  return {
    cfg,
    mode,
    passports,
    rows,
    fixes,
    projectFindings,
    coreFindings,
    totalBlocks,
  };
}

function buildIssueDraft(opts = {}) {
  const r = opts.root ? path.resolve(opts.root) : defaultRoot();
  const data = collectReportData(r, opts);
  const version = readFormaVersion(r);
  const engines = Array.from(new Set(data.coreFindings.map((f) => f.engineModel).filter((x) => x && x !== '-')));
  const firstFix = data.coreFindings.find((f) => f.fixAt && f.fixAt !== '-');
  const rawTitle = firstFix
    ? `[through-line audit] Core friction in ${firstFix.role}: ${firstFix.fixAt.slice(0, 80)}`
    : `[through-line audit] Core friction detected (${data.coreFindings.length} finding(s))`;

  const bodyLines = [
    '## Summary',
    `Auto-generated scrubbed report from FormaMind through-line audit (\`audit\` mode).`,
    '',
    `- **FormaMind version:** \`${version}\``,
    `- **Engine / model:** ${engines.length ? engines.join(', ') : 'unknown'}`,
    `- **Core findings:** ${data.coreFindings.length}`,
    `- **Guard blocks:** ${data.totalBlocks}`,
    '',
    '## Findings (Core layer)',
    '| Role | Clarity | Guard Blocks | Friction | Suggested Fix |',
    '| --- | --- | --- | --- | --- |',
  ];
  for (const f of data.coreFindings) {
    const esc = (s) => String(s).replace(/\|/g, '\\|');
    bodyLines.push(`| ${esc(f.role)} | ${esc(f.clarity)} | ${f.guardBlocks} | ${esc(f.friction)} | ${esc(f.fixAt)} |`);
  }
  bodyLines.push('', '## Note', 'All project paths and secrets were scrubbed automatically before generating this draft.');

  const scrubTitle = scrubExternalText(r, rawTitle);
  const scrubBody = scrubExternalText(r, bodyLines.join('\n'));
  const refused = [].concat(scrubTitle.refused || [], scrubBody.refused || []);
  const gh = opts.checkGh ? checkGhAuth() : { ghAvailable: null, ghAuthenticated: null };

  return {
    ok: refused.length === 0,
    refused,
    issuesUrl: data.cfg.issuesUrl,
    githubRepo: data.cfg.githubRepo,
    coreFindingsCount: data.coreFindings.length,
    title: scrubTitle.text,
    body: scrubBody.text,
    ghAvailable: gh.ghAvailable,
    ghAuthenticated: gh.ghAuthenticated,
  };
}

function submitGithubIssue(opts = {}) {
  const draft = buildIssueDraft({ ...opts, checkGh: true });
  if (!draft.ok) {
    return { ok: false, error: 'Refused by scrubber (prohibition 17): ' + draft.refused.join('; '), draft };
  }
  if (draft.coreFindingsCount === 0) {
    return { ok: false, error: 'No core findings to report.', draft };
  }
  if (!draft.ghAvailable) {
    return { ok: false, error: 'gh CLI is not installed. Submit manually at ' + draft.issuesUrl, draft };
  }
  if (!draft.ghAuthenticated) {
    return { ok: false, error: 'gh CLI is not authenticated. Run `gh auth login` or submit manually at ' + draft.issuesUrl, draft };
  }
  const res = spawnSync(
    'gh',
    ['issue', 'create', '--repo', draft.githubRepo, '--title', draft.title, '--body', draft.body],
    { encoding: 'utf8', windowsHide: true }
  );
  if (res.status !== 0) {
    return { ok: false, error: (res.stderr || res.stdout || 'gh issue create failed').trim(), draft };
  }
  return { ok: true, url: (res.stdout || '').trim(), draft };
}

function buildTraceReport(opts = {}) {
  const r = opts.root ? path.resolve(opts.root) : defaultRoot();
  const format = String(opts.format || 'markdown').toLowerCase();
  const data = collectReportData(r, opts);
  const { cfg, mode, passports, rows, fixes, projectFindings, coreFindings, totalBlocks } = data;

  if (format === 'json') {
    return JSON.stringify({
      auditMode: mode,
      issuesUrl: cfg.issuesUrl,
      githubRepo: cfg.githubRepo,
      traces: passports.length,
      entries: rows.length,
      totalGuardBlocks: totalBlocks,
      rows,
      fixes,
      projectFindings,
      coreFindings,
    }, null, 2);
  }

  if (!rows.length) {
    return 'No trace entries found.';
  }

  if (format === 'text') {
    const lines = [`10-Role Through-Line Audit & Friction Report (mode=${mode})`];
    for (const row of rows) {
      lines.push(`- ${row.role} | ${row.engineModel} | clarity=${row.clarity} | blocks=${row.guardBlocks} | ${row.friction} | fix=${row.fixAt}`);
    }
    if (fixes.length) {
      lines.push('Top improvement targets:');
      for (const fx of fixes) lines.push('  * ' + fx);
    }
    if (mode === 'audit' && coreFindings.length) {
      lines.push('Core recommendations -> GitHub Issue: ' + cfg.issuesUrl);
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

  if (mode === 'audit') {
    md.push('', `### Audit Triage (mode: \`audit\`)`);
    if (projectFindings.length) {
      md.push('', '**Project configuration fixes (fix locally in this project):**');
      for (const f of projectFindings) {
        md.push(`- [${f.role}] ${f.friction} (target: ${f.fixAt})`);
      }
    }
    if (coreFindings.length) {
      md.push('', '**FormaMind Core recommendations (report to developer):**');
      for (const f of coreFindings) {
        md.push(`- [${f.role}] ${f.friction} (target: ${f.fixAt})`);
      }
      md.push(
        '',
        `> Recommendation: these findings belong to the FormaMind core engine rather than your project config.`,
        `> Open a scrubbed GitHub issue at: ${cfg.issuesUrl}`,
        `> Preview scrubbed draft: \`node .forma/scripts/forma-trace.cjs --issue-draft\``,
        `> If authenticated in GitHub CLI (\`gh\`), submit after review: \`node .forma/scripts/forma-trace.cjs --submit-issue\``
      );
    }
  } else if (mode === 'dev') {
    md.push('', `### Dev Triage (mode: \`dev\` - direct core edits, no external report)`);
    if (projectFindings.length) {
      md.push('', '**Project fixes:**');
      for (const f of projectFindings) {
        md.push(`- [${f.role}] ${f.friction} (target: ${f.fixAt})`);
      }
    }
    if (coreFindings.length) {
      md.push('', '**Core protocol source edits (apply directly in core source):**');
      for (const f of coreFindings) {
        md.push(`- [${f.role}] ${f.friction} -> ${f.fixAt}`);
      }
    }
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
    on: false, off: false, status: false, mode: false, setMode: null,
    issueDraft: false, submitIssue: false, promptBlock: false,
    record: false, canary: false, report: false, selfTest: false,
    helper: false, keep: false, json: false, latest: false, all: false,
    root: null, scope: null, runId: null, engine: null, node: null,
    card: null, traceId: null, trace: null, model: null, stage: null,
    response: null, responseFile: null, clarity: null, guessed: null,
    mismatch: null, envGap: null, fixAt: null, agentId: null, format: null,
    modeOverride: null, issuesUrl: null,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--on') out.on = true;
    else if (a === '--off') out.off = true;
    else if (a === '--status') out.status = true;
    else if (a === '--mode') out.mode = true;
    else if (a === '--set-mode' && i + 1 < argv.length) out.setMode = argv[++i];
    else if (a === '--issue-draft') out.issueDraft = true;
    else if (a === '--submit-issue') out.submitIssue = true;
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
    else if (a === '--audit-mode' && i + 1 < argv.length) out.modeOverride = argv[++i];
    else if (a === '--issues-url' && i + 1 < argv.length) out.issuesUrl = argv[++i];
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
  if (args.setMode) {
    const res = setProjectAuditMode(root, args.setMode, { engine: args.engine, issuesUrl: args.issuesUrl });
    console.log(args.json ? JSON.stringify(res, null, 2) : `audit-mode: ${res.mode} (project=${res.projectFile || 'none'}, issues=${res.issuesUrl})`);
    process.exit(0);
  }
  if (args.mode) {
    const st = getTraceStatus({ root });
    console.log(args.json ? JSON.stringify({
      auditMode: st.auditMode,
      declared: st.auditModeDeclared,
      permanent: st.permanent,
      enabled: st.enabled,
      issuesUrl: st.issuesUrl,
      githubRepo: st.githubRepo,
    }, null, 2) : `audit-mode: ${st.auditMode} | active=${st.enabled ? 'ON' : 'OFF'} | permanent=${st.permanent} | issues=${st.issuesUrl}`);
    process.exit(0);
  }
  if (args.issueDraft) {
    const draft = buildIssueDraft({ root, traceId: args.trace || args.traceId, latest: args.latest, all: args.all, checkGh: true });
    if (args.json) {
      console.log(JSON.stringify(draft, null, 2));
    } else if (!draft.ok) {
      console.error('Issue draft refused (prohibition 17): ' + draft.refused.join('; '));
      process.exit(2);
    } else {
      console.log(`Title: ${draft.title}\nRepo: ${draft.githubRepo}\nURL: ${draft.issuesUrl}\ngh CLI: ${draft.ghAvailable ? (draft.ghAuthenticated ? 'authenticated' : 'not authenticated') : 'not installed'}\n\n${draft.body}`);
    }
    process.exit(draft.ok ? 0 : 2);
  }
  if (args.submitIssue) {
    const res = submitGithubIssue({ root, traceId: args.trace || args.traceId, latest: args.latest, all: args.all });
    if (args.json) {
      console.log(JSON.stringify(res, null, 2));
    } else if (res.ok) {
      console.log('GitHub issue created: ' + res.url);
    } else {
      console.error(res.error);
    }
    process.exit(res.ok ? 0 : 1);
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
    console.log(args.json ? JSON.stringify(st, null, 2) : `trace-mode: ${st.enabled ? 'ON' : 'OFF'} | auditMode=${st.auditMode} | scope=${st.scope} | traces=${st.tracesCount}`);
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
      mode: args.modeOverride,
    });
    console.log(out);
    process.exit(0);
  }

  console.error('usage: node forma-trace.cjs --on|--off|--status|--mode|--set-mode <user|audit|dev>|--issue-draft|--submit-issue|--prompt-block|--record|--canary|--report|--self-test');
  process.exit(2);
}

module.exports = {
  CONTROL_NODES,
  HELPER_NODES,
  AUDIT_MODES,
  DEFAULT_AUDIT_MODE,
  DEFAULT_ISSUES_URL,
  DEFAULT_GITHUB_REPO,
  readTraceMode,
  writeTraceMode,
  readProjectAuditConfig,
  setProjectAuditMode,
  getTraceStatus,
  isTraceActive,
  classifyFinding,
  buildIssueDraft,
  submitGithubIssue,
  getTracePromptBlock,
  extractTracePayload,
  recordNodeTrace,
  recordHelperTelemetry,
  recordBoardTransition,
  runCanary,
  buildTraceReport,
  selfTest,
};

if (require.main === module) main();
