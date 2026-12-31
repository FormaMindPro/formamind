'use strict';

/**
 * OpenCode Harness adapter for the FormaMind core.
 * Implements ENGINE-CONTRACT.md with native node:sqlite spend reading
 * for OpenCode's opencode.db (v1 session/message and v2 session_v2/session_message).
 *
 * Pure ASCII (prohibition 19), zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ZONE = '.opencode';
const ROLES_DIR = '.opencode/agents';
const ON_DEMAND_DIR = '.opencode/agents/on-demand';
const RUN_ROLES_DIR = '.opencode/agents/run';
const RULES_FILE = '.opencode/rules/opencode-8.md';
const SKILLS_DIR = '.forma/skills';
const DEFAULT_MODEL = 'opencode-go/muse-ember-1.1';
const HOOK_ENTRY = 'plugins/forma-hooks.mjs';

function resolveModule(candidates) {
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

function asNumber(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function estimateTokens(text) {
  const s = String(text || '');
  const nonAscii = (s.match(/[^\x00-\x7f]/g) || []).length;
  const ascii = s.length - nonAscii;
  return Math.round(ascii / 3.8 + nonAscii / 1.9);
}

function weighFile(root, rel) {
  const abs = path.join(root, ...rel.split('/'));
  if (!fs.existsSync(abs)) return null;
  const text = fs.readFileSync(abs, 'utf8');
  return { file: rel, bytes: Buffer.byteLength(text, 'utf8'), tokens: estimateTokens(text) };
}

function resolveOpenCodeDbPath(root = process.cwd()) {
  const envDb = process.env.OPENCODE_DB_PATH;
  if (envDb && fs.existsSync(envDb)) return path.resolve(envDb);
  const localDb = path.join(root, ZONE, 'opencode.db');
  if (fs.existsSync(localDb)) return localDb;
  const xdgData = process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share');
  const globalDb = path.join(xdgData, 'opencode', 'opencode.db');
  if (fs.existsSync(globalDb)) return globalDb;
  return null;
}

function tryLoadSqlite() {
  try {
    return require('node:sqlite');
  } catch {
    return null;
  }
}

function querySessionFromDb(dbPath, sessionId) {
  const sqlite = tryLoadSqlite();
  if (!sqlite || !sqlite.DatabaseSync || !dbPath || !fs.existsSync(dbPath)) return null;
  let db = null;
  try {
    db = new sqlite.DatabaseSync(dbPath, { readOnly: true });
    for (const table of ['session_v2', 'session']) {
      try {
        const row = db.prepare(
          'SELECT id, parent_id, directory, agent, model, cost, tokens_input, tokens_output, tokens_reasoning, tokens_cache_read, tokens_cache_write, time_created, time_updated FROM '
          + table + ' WHERE id = ? LIMIT 1'
        ).get(sessionId);
        if (row) return { table, row };
      } catch {
        // Table absent in older schema; try next.
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    if (db) {
      try { db.close(); } catch { /* ignore */ }
    }
  }
}

function instructionWeight(root = process.cwd()) {
  const commonFiles = ['AGENTS.md', RULES_FILE];
  const common = commonFiles.map((f) => weighFile(root, f)).filter(Boolean);
  const commonTokens = common.reduce((sum, f) => sum + f.tokens, 0);
  const roleFiles = {
    Intent: ROLES_DIR + '/intent.md',
    Spec: ROLES_DIR + '/spec.md',
    Kit: ROLES_DIR + '/kit.md',
    Run: ROLES_DIR + '/run.md',
    Core: ROLES_DIR + '/core.md',
  };
  const byNode = {};
  for (const [node, rel] of Object.entries(roleFiles)) {
    const role = weighFile(root, rel);
    if (!role) continue;
    byNode[node] = {
      model: nodeModels[node].model,
      common: commonTokens,
      role: role.tokens,
      perStep: commonTokens + role.tokens,
      files: [...common.map((f) => f.file), role.file],
    };
  }
  return {
    estimate: true,
    model: DEFAULT_MODEL,
    note: 'Token weight estimate for OpenCode Harness.',
    common: { tokens: commonTokens, files: common },
    byNode,
  };
}

function stepsFromCacheRead(cacheRead, perStep) {
  if (!cacheRead || !perStep) return null;
  return Number((cacheRead / perStep).toFixed(1));
}

function transcriptsDir(root = process.cwd()) {
  const localDir = path.join(root, ZONE, 'transcripts');
  if (fs.existsSync(localDir)) return localDir;
  const dbPath = resolveOpenCodeDbPath(root);
  if (dbPath) return path.dirname(dbPath);
  return null;
}

/**
 * Parse OpenCode token usage without double-counting cache.
 * Verified on opencode 1.19.6:
 *   tokens = { total, input, output, reasoning, cache: { read, write } }
 * where total === input + output + reasoning + cache.read + cache.write.
 * Missing counters remain null (honest unknown), never 0.
 */
function parseUsage(step) {
  const empty = { tokens_in: null, tokens_out: null, cache_read: null, cache_write: null };
  if (!step || typeof step !== 'object') return empty;

  const info = step.info && typeof step.info === 'object' ? step.info : null;
  const source = (step.tokens && typeof step.tokens === 'object' && step.tokens)
    || (info && info.tokens && typeof info.tokens === 'object' && info.tokens)
    || (step.message && step.message.tokens && typeof step.message.tokens === 'object' && step.message.tokens)
    || (step.message && step.message.usage && typeof step.message.usage === 'object' && step.message.usage)
    || (step.usage && typeof step.usage === 'object' && step.usage)
    || (info && info.usage && typeof info.usage === 'object' && info.usage)
    || step;

  if (!source || typeof source !== 'object') return empty;

  const pick = (obj, keys) => {
    if (!obj || typeof obj !== 'object') return null;
    for (const key of keys) {
      const n = asNumber(obj[key]);
      if (n != null) return n;
    }
    return null;
  };

  const cacheObj = source.cache && typeof source.cache === 'object' ? source.cache : null;
  let cacheRead = pick(cacheObj, ['read', 'cache_read', 'cacheRead']);
  if (cacheRead == null) {
    cacheRead = pick(source, [
      'tokens_cache_read',
      'cache_read',
      'cache_read_tokens',
      'cacheReadTokens',
      'cache_read_input_tokens',
      'cachedContentTokenCount',
    ]);
  }

  let cacheWrite = pick(cacheObj, ['write', 'cache_write', 'cacheWrite']);
  if (cacheWrite == null) {
    cacheWrite = pick(source, [
      'tokens_cache_write',
      'cache_write',
      'cache_write_tokens',
      'cacheWriteTokens',
      'cache_creation_input_tokens',
    ]);
  }

  let tokensIn = pick(source, ['tokens_input', 'tokens_in', 'input_tokens', 'inputTokens', 'input']);
  if (tokensIn == null) {
    const promptTotal = pick(source, ['promptTokenCount', 'prompt_token_count']);
    if (promptTotal != null) tokensIn = Math.max(0, promptTotal - (cacheRead || 0) - (cacheWrite || 0));
  }

  const tokensOut = pick(source, [
    'tokens_output',
    'tokens_out',
    'output_tokens',
    'outputTokens',
    'output',
    'completion_tokens',
    'candidatesTokenCount',
  ]);

  return {
    tokens_in: tokensIn,
    tokens_out: tokensOut,
    cache_read: cacheRead,
    cache_write: cacheWrite,
  };
}

function findSubagent(agentId, root = process.cwd()) {
  const raw = String(agentId || '').trim();
  if (!/^[A-Za-z0-9_.-]+$/.test(raw)) return null;

  const localDir = path.join(root, ZONE, 'transcripts');
  if (fs.existsSync(localDir)) {
    for (const ext of ['.jsonl', '.json']) {
      const candidate = path.join(localDir, raw + ext);
      try {
        const st = fs.statSync(candidate);
        if (st.isFile()) return { file: candidate, mtimeMs: st.mtimeMs, sessionId: raw };
      } catch { /* try next */ }
    }
  }

  const dbPath = resolveOpenCodeDbPath(root);
  if (dbPath) {
    const found = querySessionFromDb(dbPath, raw);
    if (found) {
      return {
        file: dbPath,
        mtimeMs: asNumber(found.row.time_updated) || asNumber(found.row.time_created) || 0,
        sessionId: found.row.id,
      };
    }
  }
  return null;
}

function stepOf(line) {
  if (!line || typeof line !== 'object') return null;
  const info = line.info && typeof line.info === 'object' ? line.info : null;
  const u = (line.tokens && typeof line.tokens === 'object' && line.tokens)
    || (info && info.tokens && typeof info.tokens === 'object' && info.tokens)
    || (line.message && line.message.usage)
    || line.usage
    || (info && info.usage);
  const hasSqlCols = line.tokens_input != null || line.tokens_output != null;
  if ((!u || typeof u !== 'object') && !hasSqlCols) return null;

  const modelVal = (typeof line.model === 'object' && line.model && line.model.id)
    ? (line.model.providerID ? line.model.providerID + '/' + line.model.id : line.model.id)
    : (line.modelID ? (line.providerID ? line.providerID + '/' + line.modelID : line.modelID) : null)
      || (info && info.modelID ? (info.providerID ? info.providerID + '/' + info.modelID : info.modelID) : null)
      || (typeof line.model === 'string' ? line.model : null);

  const timeObj = line.time && typeof line.time === 'object' ? line.time : (info && info.time ? info.time : null);
  const ts = (timeObj && (timeObj.completed || timeObj.created)) || line.timestamp || line.time_updated || line.time_created || null;

  return {
    usage: u || {
      tokens_input: line.tokens_input,
      tokens_output: line.tokens_output,
      tokens_cache_read: line.tokens_cache_read,
      tokens_cache_write: line.tokens_cache_write,
    },
    requestId: line.id || (info && info.id) || line.requestId || null,
    model: modelVal,
    timestamp: ts,
  };
}

function mcpConfigs(root = process.cwd()) {
  const out = [];
  for (const rel of ['opencode.json', ZONE + '/mcp.json']) {
    const file = path.join(root, ...rel.split('/'));
    if (fs.existsSync(file)) out.push({ rel, file, level: 'project' });
  }
  return out;
}

function readMcpServers(file) {
  try {
    const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (doc && doc.mcp && typeof doc.mcp === 'object') return Object.keys(doc.mcp).sort();
    if (doc && doc.mcpServers && typeof doc.mcpServers === 'object') return Object.keys(doc.mcpServers).sort();
    return [];
  } catch {
    return [];
  }
}

function readNodes(root) {
  const dir = path.join(root, ...ROLES_DIR.split('/'));
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => {
      const abs = path.join(dir, f);
      const text = fs.readFileSync(abs, 'utf8');
      const title = /^#\s+(.+)$/m.exec(text);
      const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
      const model = fm ? /^model:[ \t]*([^\r\n]+)/m.exec(fm[1]) : null;
      return {
        name: f.replace(/\.md$/, ''),
        title: title ? title[1].trim() : f.replace(/\.md$/, ''),
        file: ROLES_DIR + '/' + f,
        model: model ? model[1].trim().replace(/^['"]|['"]$/g, '') : null,
      };
    });
}

function engineSettings(root = process.cwd()) {
  const zoneDir = path.join(root, ZONE);
  const skillsAbs = path.join(root, ...SKILLS_DIR.split('/'));
  const skills = fs.existsSync(skillsAbs)
    ? fs.readdirSync(skillsAbs).filter((f) => {
      try { return fs.statSync(path.join(skillsAbs, f)).isDirectory(); } catch { return false; }
    }).sort()
    : [];
  const hookAbs = path.join(root, ZONE, ...HOOK_ENTRY.split('/'));
  const hooks = fs.existsSync(hookAbs)
    ? [{ name: 'forma-hooks', event: 'plugin', matcher: '*', commands: [ZONE + '/' + HOOK_ENTRY] }]
    : [];
  const mcp = mcpConfigs(root).map((c) => ({ file: c.rel, servers: readMcpServers(c.file) }));
  return {
    present: fs.existsSync(zoneDir),
    env: {},
    hooks,
    nodes: readNodes(root),
    skills,
    mcp: { project: mcp, user: [], userProject: [] },
    check: { ran: true, ok: true },
  };
}

function formaRoles(root = process.cwd()) {
  const rolesModPath = resolveModule([
    path.resolve(__dirname, '../.forma/dashboard/lib/forma-roles.cjs'),
    path.resolve(__dirname, '../../.forma/dashboard/lib/forma-roles.cjs'),
    path.resolve(__dirname, '../../core/dashboard/lib/forma-roles.cjs'),
    path.resolve(process.cwd(), '.forma/dashboard/lib/forma-roles.cjs'),
  ]);
  if (!rolesModPath) {
    return { title: 'OpenCode Harness', nodes: readNodes(root), runRoles: [], runNote: '', rolesMissing: [], plugins: null };
  }
  const { readMdCatalog } = require(rolesModPath);
  const cat = readMdCatalog(root, {
    title: 'OpenCode Harness',
    rolesDir: ROLES_DIR,
    mcpFiles: mcpConfigs(root).map((c) => ({ file: c.file, level: c.level })),
  });
  cat.plugins = null;
  return cat;
}

const nodeModels = {
  Intent: { model: 'opencode-go/muse-ember-1.1', effort: 'high' },
  Spec: { model: 'opencode-go/muse-ember-1.1', effort: 'high' },
  Kit: { model: 'opencode-go/muse-ember-1.1', effort: 'high' },
  Run: { model: 'opencode-go/muse-ember-1.1', effort: 'medium' },
  Core: { model: 'opencode-go/muse-ember-1.1', effort: 'high' },
};

const helperModels = {
  plumb: { model: 'opencode-go/deepseek-v4.1-flash-fast', effort: 'low' },
  broker: { model: 'opencode-go/deepseek-v4.1-flash-fast', effort: 'low' },
  archivist: { model: 'opencode-go/deepseek-v4.1-flash-fast', effort: 'low' },
  'asset-describer': { model: 'opencode-go/deepseek-v4.1-flash-fast', effort: 'low' },
  executor: { model: 'opencode-go/deepseek-v4.1-flash-fast', effort: 'low' },
};

module.exports = {
  engine: 'opencode',
  id: 'opencode',
  spendTag: 'opencode',

  sources: {
    rolesDir: ROLES_DIR,
    onDemandRolesDir: ON_DEMAND_DIR,
    runRolesDir: RUN_ROLES_DIR,
    scriptsDir: ZONE + '/scripts',
    skillsDir: SKILLS_DIR,
    testsDir: ZONE + '/tests',
    mcpConfigs: ['opencode.json', '.opencode/mcp.json'],
  },
  capabilities: { subagents: true, sendMessage: false, hooks: true, mcp: true },
  isolation: {
    worktree: true,
    gap: 'OpenCode DB tracks git worktree strategy; live parallel-wave execution still requires dispatch-node.cjs verification.',
  },
  nodeModels,
  helperModels,
  writeZones: [ZONE, '.devtool/features'],
  rolesDir: ROLES_DIR,
  onDemandRolesDir: ON_DEMAND_DIR,
  engineRulesFile: RULES_FILE,
  skillsDir: SKILLS_DIR,
  templateSkills: [],
  syncScript: '.claude/scripts/sync-engines.cjs',
  usageRefresh: [],
  toolUsage: {
    source: null,
    readDeclared: () => [],
    readLog: () => [],
    baseName: (decl) => String(decl || ''),
  },
  structure: {
    key: 'opencode',
    title: 'OpenCode Harness',
    note: 'OpenCode Harness hybrid plugin engine zone',
    roots: [ZONE],
    notes: {
      '.opencode/plugins': 'Hybrid ESM plugin hooks bridging forma-hook-core.cjs and native forma-core',
      '.opencode/agents': 'Generated canonical role catalog (5 nodes, 5 helpers, 33 on-demand, 25 run)',
      '.opencode/scripts': 'gen-roles.cjs wrapper and SQLite opencode db spend reader',
    },
  },

  instructionWeight,
  stepsFromCacheRead,
  transcriptsDir,
  parseUsage,
  findSubagent,
  stepOf,
  mcpConfigs,
  engineSettings,
  formaRoles,
};
