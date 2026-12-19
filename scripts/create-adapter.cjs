#!/usr/bin/env node
'use strict';

/**
 * create-adapter.cjs - Deterministic scaffolder for new FormaMind engine adapters.
 *
 * Generates a complete, clean-zone adapter skeleton under skills/forma/adapters/<id>/
 * (or --out <dir>):
 *   - forma-adapter.cjs       (conforms to core/dashboard/lib/engines.cjs SHAPE & ENGINE-CONTRACT.md)
 *   - verify-profile.cjs      (install verifier plugin for .forma/verify/verify-install.cjs)
 *   - rules/<id>-8.md         (clean section-8 skeleton importing @AGENTS.md)
 *   - hooks/forma-hook.cjs    (when hookMode === "hooks") OR
 *     plugins/forma-hooks.mjs (when hookMode === "plugin")
 *     delegating to core/scripts/forma-hook-core.cjs + native forma-core guard fast-path
 *   - agents/                 (generated via core/verify/gen-adapter-roles.cjs:
 *                              5 nodes, 5 helpers incl. executor.md, 33 on-demand/*.md, 25 run/*.md)
 *   - tests/test-<id>-adapter.cjs
 *
 * Prints the 7 exact registration snippets needed to wire the new engine into the protocol:
 *   1. skills/forma/core/engines.json
 *   2. skills/forma/core/rules/guard-matrix.json
 *   3. .forma/install-manifest.json (engine entry)
 *   4. bin/forma.cjs (+ scripts/installer/adapters.cjs note)
 *   5. .forma/verify/skill-delivery.json
 *   6. skills/forma/core/extensions/extensions.cjs
 *   7. docs-audiences.json
 *
 * CLI:
 *   node .forma/protocol/scripts/create-adapter.cjs <id> [--spec <path.json>] [--zone <dir>]
 *     [--label "<Name>"] [--hook-mode hooks|plugin] [--out <dir>] [--dry] [--json] [--selftest]
 *
 * Clean zone: strictly ASCII (prohibition 19), zero external deps, zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const PROTOCOL_ROOT = path.resolve(__dirname, '..');
const DEFAULT_CANON_DIR = path.join(PROTOCOL_ROOT, 'skills', 'forma', 'core', 'agents-canon');
const GEN_ROLES_PATH = path.join(PROTOCOL_ROOT, 'skills', 'forma', 'core', 'verify', 'gen-adapter-roles.cjs');
const ENGINES_LIB_PATH = path.join(PROTOCOL_ROOT, 'skills', 'forma', 'core', 'dashboard', 'lib', 'engines.cjs');

const ID_RE = /^[a-z][a-z0-9-]*$/;
const VALID_HOOK_MODES = new Set(['hooks', 'plugin']);
const NODE_ORDER = ['Intent', 'Spec', 'Kit', 'Run', 'Core'];
const HELPER_ORDER = ['plumb', 'broker', 'archivist', 'asset-describer', 'executor'];
const VALID_EFFORTS = new Set(['low', 'medium', 'high', 'max']);

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function titleCaseId(id) {
  return String(id || '')
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function normalizeZone(rawZone, id) {
  const value = String(rawZone == null || rawZone === '' ? ('.' + id) : rawZone).trim();
  const normalized = value.startsWith('.') ? value : ('.' + value);
  if (!/^\.[a-z][a-z0-9._-]*$/i.test(normalized) || normalized.includes('..')) {
    throw new Error('Invalid zone directory: ' + value + ' (expected single dot-folder like .opencode)');
  }
  return normalized;
}

function normalizeHookMode(rawMode) {
  const mode = String(rawMode == null || rawMode === '' ? 'hooks' : rawMode).trim().toLowerCase();
  if (!VALID_HOOK_MODES.has(mode)) {
    throw new Error('Invalid hookMode: ' + rawMode + ' (expected "hooks" or "plugin")');
  }
  return mode;
}

function normalizeModelEntry(entry, fallbackModel, fallbackEffort) {
  if (typeof entry === 'string' && entry.trim()) {
    return { model: entry.trim(), effort: fallbackEffort };
  }
  if (entry && typeof entry === 'object') {
    const model = typeof entry.model === 'string' && entry.model.trim() ? entry.model.trim() : fallbackModel;
    const rawEffort = typeof entry.effort === 'string' && entry.effort.trim() ? entry.effort.trim().toLowerCase() : fallbackEffort;
    const effort = VALID_EFFORTS.has(rawEffort) ? rawEffort : fallbackEffort;
    return { model, effort };
  }
  return { model: fallbackModel, effort: fallbackEffort };
}

function normalizeNodeModels(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const defaults = {
    Intent: { model: 'default-model', effort: 'medium' },
    Spec: { model: 'default-model', effort: 'high' },
    Kit: { model: 'default-model', effort: 'medium' },
    Run: { model: 'default-model', effort: 'low' },
    Core: { model: 'default-model', effort: 'high' },
  };
  const out = {};
  for (const node of NODE_ORDER) {
    const lower = node.toLowerCase();
    const candidate = src[node] !== undefined ? src[node] : src[lower];
    out[node] = normalizeModelEntry(candidate, defaults[node].model, defaults[node].effort);
  }
  return out;
}

function normalizeHelperModels(rawHelperModel, rawHelperModels, nodeModels) {
  const fallback = normalizeModelEntry(rawHelperModel, nodeModels.Run.model, 'low');
  const perHelper = rawHelperModels && typeof rawHelperModels === 'object' ? rawHelperModels : {};
  const out = {};
  for (const name of HELPER_ORDER) {
    out[name] = normalizeModelEntry(perHelper[name], fallback.model, fallback.effort);
  }
  return out;
}

function normalizeToolMap(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  for (const [key, val] of Object.entries(raw)) {
    const k = String(key || '').trim();
    if (!k) continue;
    if (typeof val !== 'string') {
      throw new Error('toolMap value for "' + k + '" must be a string');
    }
    out[k] = val.trim();
  }
  return out;
}

function compileToolTransforms(toolMap) {
  const transforms = [];
  for (const [key, replacement] of Object.entries(toolMap || {})) {
    if (key.startsWith('re:')) {
      transforms.push([new RegExp(key.slice(3), 'g'), replacement]);
    } else if (/^mcp__/.test(key) && key.endsWith('*')) {
      transforms.push([new RegExp(escapeRegExp(key.slice(0, -1)) + '[a-z0-9_-]+', 'gi'), replacement]);
    } else {
      transforms.push([new RegExp('^' + escapeRegExp(key) + '(?:\\([^)]*\\))?$'), replacement]);
    }
  }
  return transforms;
}

function buildSpec(rawSpec, cliOpts) {
  const merged = { ...(rawSpec && typeof rawSpec === 'object' ? rawSpec : {}) };
  if (cliOpts.id) merged.id = cliOpts.id;
  if (cliOpts.zone) merged.zone = cliOpts.zone;
  if (cliOpts.label) merged.label = cliOpts.label;
  if (cliOpts.hookMode) merged.hookMode = cliOpts.hookMode;

  const id = String(merged.id || '').trim().toLowerCase();
  if (!id) throw new Error('Adapter id is required (positional <id> or spec.id)');
  if (!ID_RE.test(id)) {
    throw new Error('Invalid adapter id: "' + id + '" (expected lowercase slug matching /^[a-z][a-z0-9-]*$/)');
  }

  const zone = normalizeZone(merged.zone, id);
  const label = String(merged.label || titleCaseId(id)).trim();
  if (!label) throw new Error('Adapter label must not be empty');
  const engineLabel = String(merged.engineLabel || (label + ' Engine')).trim();
  const hookMode = normalizeHookMode(merged.hookMode);
  const spendTag = String(merged.spendTag || id).trim();
  const engine = String(merged.engine || id).trim();
  const rolesRel = String(merged.rolesRel || (zone + '/agents')).replace(/\\/g, '/').replace(/\/+$/, '');
  const skillsRel = String(merged.skillsRel || '.forma/skills').replace(/\\/g, '/').replace(/\/+$/, '');
  const rulesName = String(merged.rulesName || (id + '-8.md')).trim();
  const rulesRel = String(merged.rulesRel || (zone + '/rules/' + rulesName)).replace(/\\/g, '/');

  const nodeModels = normalizeNodeModels(merged.nodeModels);
  const helperModels = normalizeHelperModels(merged.helperModel, merged.helperModels, nodeModels);
  const toolMap = normalizeToolMap(merged.toolMap);

  const rawCap = merged.capabilities && typeof merged.capabilities === 'object' ? merged.capabilities : {};
  const capabilities = {
    subagents: typeof rawCap.subagents === 'boolean' ? rawCap.subagents : true,
    sendMessage: typeof rawCap.sendMessage === 'boolean' ? rawCap.sendMessage : true,
    hooks: typeof rawCap.hooks === 'boolean' ? rawCap.hooks : (hookMode === 'hooks'),
    mcp: typeof rawCap.mcp === 'boolean' ? rawCap.mcp : true,
  };

  let isolation = null;
  if (merged.isolation && typeof merged.isolation === 'object') {
    isolation = {
      worktree: Boolean(merged.isolation.worktree),
      gap: String(merged.isolation.gap || 'unverified host worktree support'),
    };
  }

  const skillsKey = merged.skillsKey === 'uses' ? 'uses' : 'skills';
  const launchableSuffix = Boolean(merged.launchableSuffix);
  const onDemandFrontmatter = Boolean(merged.onDemandFrontmatter);
  const nodeHeaderSuffix = merged.nodeHeaderSuffix !== undefined ? Boolean(merged.nodeHeaderSuffix) : true;
  const helperHeaderSuffix = merged.helperHeaderSuffix !== undefined ? Boolean(merged.helperHeaderSuffix) : true;

  return {
    id,
    zone,
    label,
    engineLabel,
    engine,
    spendTag,
    hookMode,
    rolesRel,
    skillsRel,
    rulesName,
    rulesRel,
    nodeModels,
    helperModels,
    toolMap,
    capabilities,
    isolation,
    skillsKey,
    launchableSuffix,
    onDemandFrontmatter,
    nodeHeaderSuffix,
    helperHeaderSuffix,
  };
}

function toRoleGenSpec(spec) {
  const defaultNodeModels = {};
  for (const node of NODE_ORDER) {
    defaultNodeModels[node.toLowerCase()] = {
      model: spec.nodeModels[node].model,
      effort: spec.nodeModels[node].effort,
    };
  }
  const bodyTransforms = [
    [/\.claude\/agents\/on-demand\//g, 'agents/on-demand/'],
    [/\.claude\/agents\/run\//g, 'agents/run/'],
    [/\.claude\/agents\/\*\.md/g, 'agents/*.md'],
    [/\.claude\/agents\/(?=[,`\s)]|$)/g, 'agents/'],
    [/\.claude\/skills\//g, spec.skillsRel + '/'],
    [/\.claude\/rules\/claude-8\.md/g, spec.rulesRel],
    [/\bclaude-8\.md\b/g, spec.rulesName],
    [/\bCLAUDE\.md\b/g, 'AGENTS.md'],
    [/project\/extensions\/claude\//g, 'project/extensions/' + spec.id + '/'],
  ];
  return {
    id: spec.id,
    zone: spec.zone,
    extId: spec.id,
    rolesRel: spec.rolesRel,
    skillsRel: spec.skillsRel,
    rulesRel: spec.rulesRel,
    rulesName: spec.rulesName,
    engineLabel: spec.engineLabel,
    nodeHeaderSuffix: spec.nodeHeaderSuffix,
    helperHeaderSuffix: spec.helperHeaderSuffix,
    skillsKey: spec.skillsKey,
    spendTag: spec.spendTag,
    launchableSuffix: spec.launchableSuffix,
    onDemandFrontmatter: spec.onDemandFrontmatter,
    rolesDirWord: 'agents',
    defaultNodeModels,
    helperModels: spec.helperModels,
    toolTransforms: compileToolTransforms(spec.toolMap),
    nodeToolOverrides: {},
    nodeSkillsOverrides: {},
    bodyTransforms,
    fileRules: {
      'on-demand/route-choice.md': [[/claude-code:/g, spec.spendTag + ':']],
      'on-demand/spend-line.md': [[/claude-code:/g, spec.spendTag + ':']],
    },
  };
}

function renderFormaAdapter(spec) {
  const hookEntry = spec.hookMode === 'plugin' ? 'plugins/forma-hooks.mjs' : 'hooks/forma-hook.cjs';
  const nodeModelsJson = JSON.stringify(spec.nodeModels, null, 2)
    .split('\n')
    .map((line, idx) => (idx === 0 ? line : '  ' + line))
    .join('\n');
  const isolationLine = spec.isolation
    ? '  isolation: ' + JSON.stringify(spec.isolation) + ',\n'
    : '';
  const mcpConfigRel = spec.zone + '/mcp.json';
  const onDemandRel = spec.rolesRel + '/on-demand';
  const runRolesRel = spec.rolesRel + '/run';

  return `'use strict';

/**
 * ${spec.label} adapter for the FormaMind core.
 * Generated by scripts/create-adapter.cjs under ENGINE-CONTRACT.md.
 *
 * Host-specific work remaining after scaffolding:
 *   1. Confirm Phase 0 probes (R1-R6) per docs/ADAPTER.md.
 *   2. Wire transcriptsDir() and findSubagent() / stepOf() to the host transcript layout.
 *   3. Adjust engineSettings() to inspect the host's native config/hooks files.
 */

const fs = require('node:fs');
const path = require('node:path');

const ZONE = ${JSON.stringify(spec.zone)};
const ROLES_DIR = ${JSON.stringify(spec.rolesRel)};
const ON_DEMAND_DIR = ${JSON.stringify(onDemandRel)};
const RUN_ROLES_DIR = ${JSON.stringify(runRolesRel)};
const RULES_FILE = ${JSON.stringify(spec.rulesRel)};
const SKILLS_DIR = ${JSON.stringify(spec.skillsRel)};
const DEFAULT_MODEL = ${JSON.stringify(spec.nodeModels.Run.model)};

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
  const nonAscii = (s.match(/[^\\x00-\\x7f]/g) || []).length;
  const ascii = s.length - nonAscii;
  return Math.round(ascii / 3.8 + nonAscii / 1.9);
}

function weighFile(root, rel) {
  const abs = path.join(root, ...rel.split('/'));
  if (!fs.existsSync(abs)) return null;
  const text = fs.readFileSync(abs, 'utf8');
  return { file: rel, bytes: Buffer.byteLength(text, 'utf8'), tokens: estimateTokens(text) };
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
    note: 'Token weight estimate for ${spec.label} (scaffolded baseline).',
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
  return fs.existsSync(localDir) ? localDir : null;
}

function parseUsage(step) {
  if (!step || typeof step !== 'object') {
    return { tokens_in: null, tokens_out: null, cache_read: null, cache_write: null };
  }
  const source = (step.message && step.message.usage) || step.usage || step;
  if (!source || typeof source !== 'object') {
    return { tokens_in: null, tokens_out: null, cache_read: null, cache_write: null };
  }
  const pick = (keys) => {
    for (const key of keys) {
      const n = asNumber(source[key]);
      if (n != null) return n;
    }
    return null;
  };
  const cacheRead = pick(['cache_read', 'cache_read_tokens', 'cacheReadTokens', 'cache_read_input_tokens', 'cachedContentTokenCount']);
  const cacheWrite = pick(['cache_write', 'cache_write_tokens', 'cacheWriteTokens', 'cache_creation_input_tokens']);
  let tokensIn = pick(['tokens_in', 'input_tokens', 'inputTokens', 'input']);
  if (tokensIn == null) {
    const promptTotal = pick(['promptTokenCount', 'prompt_token_count']);
    if (promptTotal != null) tokensIn = Math.max(0, promptTotal - (cacheRead || 0) - (cacheWrite || 0));
  }
  const tokensOut = pick(['tokens_out', 'output_tokens', 'outputTokens', 'output', 'completion_tokens', 'candidatesTokenCount']);
  return {
    tokens_in: tokensIn,
    tokens_out: tokensOut,
    cache_read: cacheRead,
    cache_write: cacheWrite,
  };
}

function findSubagent(agentId, root = process.cwd()) {
  const dir = transcriptsDir(root);
  const raw = String(agentId || '');
  if (!dir || !/^[A-Za-z0-9_.-]+$/.test(raw)) return null;
  const candidate = path.join(dir, raw + '.jsonl');
  try {
    const st = fs.statSync(candidate);
    return st.isFile() ? { file: candidate, mtimeMs: st.mtimeMs, sessionId: raw } : null;
  } catch {
    return null;
  }
}

function stepOf(line) {
  if (!line || typeof line !== 'object') return null;
  const u = (line.message && line.message.usage) || line.usage;
  if (!u || typeof u !== 'object') return null;
  return {
    usage: u,
    requestId: line.requestId || line.id || null,
    model: line.model || null,
    timestamp: line.timestamp || line.created_at || null,
  };
}

function mcpConfigs(root = process.cwd()) {
  const rel = ${JSON.stringify(mcpConfigRel)};
  const file = path.join(root, ...rel.split('/'));
  if (!fs.existsSync(file)) return [];
  return [{ rel, file, level: 'project' }];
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
      const title = /^#\\s+(.+)$/m.exec(text);
      const fm = /^---\\r?\\n([\\s\\S]*?)\\r?\\n---/.exec(text);
      const model = fm ? /^model:[ \\t]*([^\\r\\n]+)/m.exec(fm[1]) : null;
      return {
        name: f.replace(/\\.md$/, ''),
        title: title ? title[1].trim() : f.replace(/\\.md$/, ''),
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
  const hookAbs = path.join(root, ZONE, ...${JSON.stringify(hookEntry)}.split('/'));
  const hooks = fs.existsSync(hookAbs)
    ? [{ name: 'forma-hook', event: ${JSON.stringify(spec.hookMode)}, matcher: '*', commands: [ZONE + '/' + ${JSON.stringify(hookEntry)}] }]
    : [];
  return {
    present: fs.existsSync(zoneDir),
    env: {},
    hooks,
    nodes: readNodes(root),
    skills,
    mcp: { project: mcpConfigs(root).map((c) => ({ file: c.rel, servers: [] })), user: [], userProject: [] },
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
    return { title: ${JSON.stringify(spec.label)}, nodes: readNodes(root), runRoles: [], runNote: '', rolesMissing: [], plugins: null };
  }
  const { readMdCatalog } = require(rolesModPath);
  const cat = readMdCatalog(root, {
    title: ${JSON.stringify(spec.label)},
    rolesDir: ROLES_DIR,
    mcpFiles: mcpConfigs(root).map((c) => ({ file: c.file, level: c.level })),
  });
  cat.plugins = null;
  return cat;
}

const nodeModels = ${nodeModelsJson};

module.exports = {
  engine: ${JSON.stringify(spec.engine)},
  id: ${JSON.stringify(spec.id)},
  spendTag: ${JSON.stringify(spec.spendTag)},

  sources: {
    rolesDir: ROLES_DIR,
    onDemandRolesDir: ON_DEMAND_DIR,
    runRolesDir: RUN_ROLES_DIR,
    scriptsDir: ZONE + '/scripts',
    skillsDir: SKILLS_DIR,
    testsDir: ZONE + '/tests',
    mcpConfigs: [${JSON.stringify(mcpConfigRel)}],
  },
  capabilities: ${JSON.stringify(spec.capabilities)},
${isolationLine}  nodeModels,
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
    key: ${JSON.stringify(spec.id)},
    title: ${JSON.stringify(spec.label)},
    note: '${spec.label} engine zone',
    roots: [ZONE],
    notes: {},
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
`;
}

function renderVerifyProfile(spec) {
  const hookEntry = spec.hookMode === 'plugin' ? 'plugins/forma-hooks.mjs' : 'hooks/forma-hook.cjs';
  return `'use strict';

/**
 * Install verify profile for ${spec.label} (${spec.id}).
 * Called by .forma/verify/verify-install.cjs via check(ctx).
 * Generated by scripts/create-adapter.cjs.
 */

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ZONE = ${JSON.stringify(spec.zone)};
const RULES_REL = ${JSON.stringify(spec.rulesRel)};
const ROLES_REL = ${JSON.stringify(spec.rolesRel)};
const HOOK_REL = ${JSON.stringify(spec.zone + '/' + hookEntry)};
const TEST_REL = ${JSON.stringify(spec.zone + '/tests/test-' + spec.id + '-adapter.cjs')};

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const abs = path.join(dir, entry.name);
    return entry.isDirectory() ? walkFiles(abs) : [abs];
  });
}

function checkWiring(ctx, out) {
  const { root, finding } = ctx;
  const rulesPath = path.join(root, ...RULES_REL.split('/'));
  if (!fs.existsSync(rulesPath)) out.push(finding(RULES_REL, '${spec.label} section 8 rules', 'file missing'));

  const adapterRel = ZONE + '/forma-adapter.cjs';
  const adapterPath = path.join(root, ...adapterRel.split('/'));
  if (!fs.existsSync(adapterPath)) out.push(finding(adapterRel, '${spec.label} adapter', 'file missing'));

  const hookPath = path.join(root, ...HOOK_REL.split('/'));
  if (!fs.existsSync(hookPath)) out.push(finding(HOOK_REL, '${spec.label} hook entrypoint', 'file missing'));
}

function checkRoles(ctx, out) {
  const { root, finding } = ctx;
  const dir = path.join(root, ...ROLES_REL.split('/'));
  for (const node of ['intent', 'spec', 'kit', 'run', 'core']) {
    if (!fs.existsSync(path.join(dir, node + '.md'))) {
      out.push(finding(ROLES_REL + '/' + node + '.md', 'node role', 'file missing'));
    }
  }
  const runDir = path.join(dir, 'run');
  const hasRun = fs.existsSync(runDir) && fs.readdirSync(runDir).some((f) => /^run.*\\.md$/.test(f));
  if (!hasRun) out.push(finding(ROLES_REL + '/run/*.md', 'at least one run profile', 'none'));

  for (const f of walkFiles(dir).filter((x) => x.endsWith('.md'))) {
    const text = fs.readFileSync(f, 'utf8');
    const fm = text.match(/^---\\r?\\n([\\s\\S]*?)\\r?\\n---/);
    const tools = fm && (fm[1].match(/^tools:.*$/m) || [''])[0];
    if (tools && /mcp__<[^>]*>/.test(tools)) {
      const rel = path.relative(root, f).split(path.sep).join('/');
      out.push(finding(rel + ' tools', 'no placeholder tool names', tools.match(/mcp__<[^>]*>[^,\\s]*/)[0]));
    }
  }
}

function checkBehavior(ctx, out) {
  const { root, finding } = ctx;
  const testFile = path.join(root, ...TEST_REL.split('/'));
  if (!fs.existsSync(testFile)) return;
  const r = spawnSync(process.execPath, [testFile], { cwd: root, encoding: 'utf8', windowsHide: true });
  if (r.error || r.status !== 0) {
    out.push(finding('node ' + TEST_REL, 'exit 0', r.error ? r.error.message : 'exit ' + r.status));
  }
}

function check(ctx) {
  const out = [];
  checkWiring(ctx, out);
  checkRoles(ctx, out);
  if (ctx.behavior) checkBehavior(ctx, out);
  return out;
}

module.exports = { id: ${JSON.stringify(spec.id)}, check };
`;
}

function renderRulesMd(spec) {
  const hookEntry = spec.hookMode === 'plugin' ? 'plugins/forma-hooks.mjs' : 'hooks/forma-hook.cjs';
  const rows = [
    ...NODE_ORDER.map((n) => `| \`${n}\` | \`${spec.nodeModels[n].model}\` | \`${spec.nodeModels[n].effort}\` |`),
    ...HELPER_ORDER.map((h) => `| \`${h}\` | \`${spec.helperModels[h].model}\` | \`${spec.helperModels[h].effort}\` |`),
  ].join('\n');

  return `@AGENTS.md

# 8. Engine architecture in ${spec.label}

The protocol is \`AGENTS.md\` (imported above, sections 1-7, single source of truth). This file adds only ${spec.label}-specific machinery under \`ENGINE-CONTRACT.md\` without overriding sections 1-7.

* **Zone:** \`${spec.zone}/\`
* **Roles:** \`${spec.rolesRel}/*.md\`, \`${spec.rolesRel}/on-demand/*.md\`, and \`${spec.rolesRel}/run/*.md\`. Role mirrors are generated from \`core/agents-canon/\` via \`gen-adapter-roles.cjs\`, never hand-edited.
* **Skills:** \`${spec.skillsRel}/\`
* **Hook mode:** \`${spec.hookMode}\` (\`${spec.zone}/${hookEntry}\` delegating to \`forma-hook-core.cjs\` and native \`forma-core\`).

### Execution Modes in ${spec.label} (Contract 2)

1. **Multi-Agent Mode:** verify \`subagents\` and \`sendMessage\` capabilities with live Phase 0 probes (R1-R6) before flipping \`capabilities.subagents = true\`.
2. **Parallel Isolation:** follow \`worktree-lane.cjs\` / git worktree isolation when running concurrent card waves; keep board, \`JOURNAL.md\`, and ledgers unified in project root.

### Continuation of the same \`Run\` (Contract 4)

* Plain-text constraint continuation only when the host supports messaging a live subagent; any change to tools, model, or role prompt forces reassembly (variant B).

### The Plumb (Contract 8)

* **Local executor:** helper \`plumb\` (\`${spec.rolesRel}/plumb.md\`, model \`${spec.helperModels.plumb.model}\`, read-only, JSON only, \`omitClaudeMd: true\`).
* **Scrubbing & fallback:** fail-closed via \`plumb-scrub.cjs\`. On scrub refusal, missing key, or external error, fall back to local \`plumb\` and record the reason in \`## History\`.
* **History line:** written with tag \`${spec.spendTag}:\`.

### The Broker (Contract 8 helper)

* **Profile:** \`${spec.rolesRel}/broker.md\` (\`${spec.helperModels.broker.model}\`, \`omitClaudeMd: true\`). Read-only resource inventory; never prints secret values (prohibition 15).

## Models per node

Defaults are declared in \`nodeModels\` of \`${spec.zone}/forma-adapter.cjs\`; this table is its declared view.

| Node | Model | Effort |
| --- | --- | --- |
${rows}

## Spend fields (Contract 5)

* **Line format (\`${spec.spendTag}:\` required):** \`Node, YYYY-MM-DD: attempt, N tokens (R cache-read), T s, <id> -- ${spec.spendTag}: <summary>.\`
* Absent counters stay \`unknown\`, never \`0\`.

## Hooks, guards & safety (Contracts 6, 10; prohibitions 15, 16)

Routed through \`${spec.zone}/${hookEntry}\` -> \`core/scripts/forma-hook-core.cjs\` with native \`forma-core guard PreToolUse\` fast-path (\`FORMA_DISABLE_NATIVE=1\` falls back to JS).

## Main session = \`Intent\` (Contract 3)

On startup, \`Intent\` reads \`AGENTS.md\`, \`${spec.rulesRel}\`, \`intent.md\`, and \`intent-session-start.md\`, then runs \`node .forma/i18n/cli.cjs gate\`.

## Preflight Verification (Contract 9)

Verify wiring with \`node .forma/verify/verify-install.cjs\`, \`node .forma/dashboard/lib/engines.cjs check ${spec.id}\`, and \`node ${spec.zone}/tests/test-${spec.id}-adapter.cjs\`.

## Credentials guard (prohibition 15)

Secret values live only in \`.env\` and \`project/VARS/credentials.md\`. Never print secret values in cards, logs, or hook output.
`;
}

function renderHooksEntry(spec) {
  return `#!/usr/bin/env node
'use strict';

/**
 * forma-hook.cjs - Unified hook multiplexer delegate for the ${spec.label} adapter.
 * Delegates all event routing to core/scripts/forma-hook-core.cjs (which uses
 * native forma-core guard PreToolUse when available, with JS fallback).
 *
 * CLI:
 *   node hooks/forma-hook.cjs <PreToolUse|PostToolUse|PreInvocation|UserPromptSubmit|PostInvocation|Stop|SessionStart> [--gate-only]
 *
 * Generated by scripts/create-adapter.cjs. Pure ASCII, zero project traces.
 */

const fs = require('node:fs');
const path = require('node:path');

const ADAPTER_ID = ${JSON.stringify(spec.id)};

function loadCore() {
  const candidates = [
    path.resolve(__dirname, '../../.forma/scripts/forma-hook-core.cjs'),
    path.resolve(__dirname, '../../../core/scripts/forma-hook-core.cjs'),
    path.resolve(process.cwd(), '.forma/scripts/forma-hook-core.cjs'),
    path.resolve(process.cwd(), '.forma/protocol/skills/forma/core/scripts/forma-hook-core.cjs'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return require(p);
  }
  throw new Error('core/scripts/forma-hook-core.cjs not found');
}

const core = loadCore();

function resolveDialect() {
  const requested = String(process.env.FORMA_HOOK_DIALECT || ADAPTER_ID).toLowerCase().trim();
  return core.SUPPORTED_DIALECTS.has(requested) ? requested : 'gemini';
}

function wrapResult(eventName, internal) {
  const dialect = resolveDialect();
  const formatted = core.formatOutput(dialect, eventName, internal);
  let output;
  try {
    output = formatted.stdout ? JSON.parse(formatted.stdout) : { decision: internal && internal.decision ? internal.decision : 'allow' };
  } catch {
    output = { injectSteps: [], text: String(formatted.stdout || '').trim() };
  }
  return { output, exitCode: formatted.exitCode || 0 };
}

function handlePreToolUse(payload, rawInput) {
  const dialect = resolveDialect();
  const internal = core.handlePreToolUse(payload, rawInput, { dialect, hooksDir: __dirname });
  return wrapResult('PreToolUse', internal);
}

function handlePostToolUse(payload, rawInput) {
  const dialect = resolveDialect();
  const internal = core.handlePostToolUse(payload, rawInput, { dialect, hooksDir: __dirname });
  return wrapResult('PostToolUse', internal);
}

function handlePreInvocation(payload, rawInput, opts) {
  const dialect = resolveDialect();
  const internal = core.handlePreInvocation(payload, rawInput, { ...(opts || {}), dialect, hooksDir: __dirname });
  return wrapResult('PreInvocation', internal);
}

function handlePostInvocation(payload, rawInput) {
  const dialect = resolveDialect();
  const internal = core.handlePostInvocation(payload, rawInput, { dialect, hooksDir: __dirname });
  return wrapResult('PostInvocation', internal);
}

function dispatch(eventName, rawInput, opts) {
  const dialect = resolveDialect();
  const res = core.dispatch(eventName, rawInput, { ...(opts || {}), dialect, hooksDir: __dirname });
  return { output: res.output, exitCode: res.exitCode || 0 };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--selftest')) { core.runSelftest(); return; }
  const eventName = args[0] || '';
  const gateOnly = args.includes('--gate-only');

  let inputData = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => { inputData += chunk; });
  process.stdin.on('end', () => {
    let result;
    try {
      result = dispatch(eventName, inputData, { gateOnly });
    } catch (err) {
      process.stderr.write('[forma-hook error] ' + err.message + '\\n');
      result = core.normalizeEvent(eventName) === 'PreToolUse'
        ? { output: { decision: 'allow' }, exitCode: 0 }
        : { output: { injectSteps: [] }, exitCode: 0 };
    }
    process.stdout.write(JSON.stringify(result.output) + '\\n');
    process.exit(result.exitCode || 0);
  });
}

module.exports = {
  dispatch,
  resolveDialect,
  findNativeBinary: core.findNativeBinary,
  invokeNativeGuard: core.invokeNativeGuard,
  handlePreToolUse,
  handlePostToolUse,
  handlePreInvocation,
  handlePostInvocation,
  runStartGate: core.runStartGate,
  normalizeCall: core.normalizeCall,
  resolveRoot: core.resolveRoot,
  FILE_TOOLS: core.FILE_TOOLS,
  READ_TOOLS: core.READ_TOOLS,
  SHELL_TOOLS: core.SHELL_TOOLS,
};

if (require.main === module) main();
`;
}

function renderPluginEntry(spec) {
  return `/**
 * forma-hooks.mjs - ESM plugin hook bridge for the ${spec.label} adapter.
 * Delegates tool and session events to core/scripts/forma-hook-core.cjs with
 * native forma-core guard PreToolUse fast-path.
 *
 * Generated by scripts/create-adapter.cjs. Pure ASCII, zero project traces.
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ADAPTER_ID = ${JSON.stringify(spec.id)};

function loadCore() {
  const candidates = [
    path.resolve(__dirname, '../../.forma/scripts/forma-hook-core.cjs'),
    path.resolve(__dirname, '../../../core/scripts/forma-hook-core.cjs'),
    path.resolve(process.cwd(), '.forma/scripts/forma-hook-core.cjs'),
    path.resolve(process.cwd(), '.forma/protocol/skills/forma/core/scripts/forma-hook-core.cjs'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return require(p);
  }
  throw new Error('core/scripts/forma-hook-core.cjs not found');
}

const core = loadCore();

export function resolveDialect() {
  const requested = String(process.env.FORMA_HOOK_DIALECT || ADAPTER_ID).toLowerCase().trim();
  return core.SUPPORTED_DIALECTS.has(requested) ? requested : 'opencode';
}

export function resolveRoot(payload, opts) {
  return core.resolveRoot(payload, opts);
}

export function findNativeBinary(root) {
  return core.findNativeBinary(root);
}

export function invokeNativeGuard(binPath, rawInput, root) {
  return core.invokeNativeGuard(binPath, rawInput, root);
}

export function dispatch(eventName, payload, opts = {}) {
  const rawInput = typeof payload === 'string' ? payload : JSON.stringify(payload || {});
  const dialect = resolveDialect();
  const root = core.resolveRoot(typeof payload === 'object' ? payload : {}, opts);
  const hooksDir = opts.hooksDir || path.resolve(__dirname, '../hooks');

  if (core.normalizeEvent(eventName) === 'PreToolUse') {
    const bin = core.findNativeBinary(root);
    if (bin) {
      const nativeDecision = core.invokeNativeGuard(bin, rawInput, root);
      if (nativeDecision && nativeDecision.decision === 'deny') {
        const formatted = core.formatOutput(dialect, 'PreToolUse', nativeDecision);
        return {
          output: JSON.parse(formatted.stdout),
          exitCode: formatted.exitCode || 0,
        };
      }
    }
  }
  return core.dispatch(eventName, rawInput, { ...opts, dialect, hooksDir });
}

export default function createFormaPlugin(ctx = {}) {
  const root = ctx.directory || ctx.cwd || process.cwd();
  return {
    'tool.execute.before': async (input) => {
      const res = dispatch('PreToolUse', { ...(input || {}), cwd: root }, { root });
      if (res.output && res.output.decision === 'deny') {
        throw new Error(res.output.reason || 'Blocked by FormaMind guard');
      }
      return res.output;
    },
    'tool.execute.after': async (input) => {
      const res = dispatch('PostToolUse', { ...(input || {}), cwd: root }, { root });
      return res.output;
    },
    'session.created': async (input) => {
      const res = dispatch('SessionStart', { ...(input || {}), cwd: root }, { root });
      return res.output;
    },
    'message.before': async (input) => {
      const res = dispatch('UserPromptSubmit', { ...(input || {}), cwd: root }, { root });
      return res.output;
    },
    'session.idle': async (input) => {
      const res = dispatch('Stop', { ...(input || {}), cwd: root }, { root });
      return res.output;
    },
  };
}
`;
}

function renderAdapterTest(spec) {
  const hookEntry = spec.hookMode === 'plugin' ? 'plugins/forma-hooks.mjs' : 'hooks/forma-hook.cjs';
  return `#!/usr/bin/env node
'use strict';

/**
 * test-${spec.id}-adapter.cjs - smoke & contract test for the ${spec.label} adapter.
 * Generated by scripts/create-adapter.cjs.
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const adapterDir = path.resolve(__dirname, '..');
const adapter = require(path.join(adapterDir, 'forma-adapter.cjs'));

function resolveEnginesLib() {
  const candidates = [
    path.resolve(adapterDir, '../.forma/dashboard/lib/engines.cjs'),
    path.resolve(adapterDir, '../../core/dashboard/lib/engines.cjs'),
    path.resolve(process.cwd(), '.forma/dashboard/lib/engines.cjs'),
    path.resolve(process.cwd(), '.forma/protocol/skills/forma/core/dashboard/lib/engines.cjs'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return require(c);
  }
  return null;
}

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok  ' + name);
}

check('rules/${spec.rulesName} exists with section 8 header and spend tag', () => {
  const rulesPath = path.join(adapterDir, 'rules', ${JSON.stringify(spec.rulesName)});
  assert.ok(fs.existsSync(rulesPath), 'rules file must exist');
  const text = fs.readFileSync(rulesPath, 'utf8');
  assert.match(text, /^@AGENTS\\.md/m);
  assert.match(text, /#\\s*8\\.\\s*Engine architecture in /);
  assert.match(text, /###\\s*The Plumb/);
  assert.match(text, /plumb-scrub\\.cjs/);
  assert.ok(text.includes(${JSON.stringify(spec.spendTag + ':')}), 'spend tag must be documented');
});

check('forma-adapter.cjs conforms to engines.cjs SHAPE', () => {
  assert.equal(adapter.id, ${JSON.stringify(spec.id)});
  assert.equal(adapter.spendTag, ${JSON.stringify(spec.spendTag)});
  const engines = resolveEnginesLib();
  if (engines) {
    const problems = engines.validateAdapter({ ...adapter, dir: ${JSON.stringify(spec.zone)} });
    assert.deepEqual(problems, []);
    const missing = Object.keys(engines.SHAPE).filter(
      (f) => !engines.TRANSCRIPT_FIELDS.includes(f) && !engines.OPTIONAL_FIELDS.includes(f) && adapter[f] == null
    );
    assert.deepEqual(missing, []);
  }
});

check('parseUsage reads tokens_out probe and preserves null for absent fields', () => {
  assert.equal(adapter.parseUsage({ tokens_out: 7 }).tokens_out, 7);
  assert.equal(adapter.parseUsage({ usage: { output_tokens: 7 } }).tokens_out, 7);
  assert.deepEqual(adapter.parseUsage(null), {
    tokens_in: null,
    tokens_out: null,
    cache_read: null,
    cache_write: null,
  });
  const partial = adapter.parseUsage({ input_tokens: 42 });
  assert.equal(partial.tokens_in, 42);
  assert.equal(partial.tokens_out, null);
});

check('nodeModels match generated node role frontmatter', () => {
  for (const node of ['Intent', 'Spec', 'Kit', 'Run', 'Core']) {
    const row = adapter.nodeModels[node];
    assert.ok(row && row.model && row.effort, node + ' must declare model and effort');
    const rolePath = path.join(adapterDir, 'agents', node.toLowerCase() + '.md');
    assert.ok(fs.existsSync(rolePath), rolePath + ' must exist');
    const text = fs.readFileSync(rolePath, 'utf8');
    const fm = /^---\\r?\\n([\\s\\S]*?)\\r?\\n---/.exec(text);
    assert.ok(fm, node + ' frontmatter must exist');
    const model = (/^model:\\s*(.+)$/m.exec(fm[1]) || [])[1];
    const effort = (/^effort:\\s*(.+)$/m.exec(fm[1]) || [])[1];
    assert.ok(model && model.startsWith(row.model), node + ' model mismatch: ' + model);
    assert.equal(effort, row.effort, node + ' effort mismatch');
  }
});

check('generated roles have zero (Claude Engine) leaks', () => {
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : (e.name.endsWith('.md') ? [p] : []);
  });
  const files = walk(path.join(adapterDir, 'agents'));
  assert.ok(files.length > 0, 'agents directory must contain generated roles');
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8');
    assert.ok(!text.includes('(Claude Engine)'), 'leaked (Claude Engine) in ' + path.basename(f));
  }
});

check('hook entrypoint exists and passes syntax check', () => {
  const hookPath = path.join(adapterDir, ...${JSON.stringify(hookEntry)}.split('/'));
  assert.ok(fs.existsSync(hookPath), 'hook entrypoint must exist');
  const r = spawnSync(process.execPath, ['--check', hookPath], { encoding: 'utf8', windowsHide: true });
  assert.equal(r.status, 0, r.stderr || 'syntax check failed');
});

console.log('\\nAll ' + passed + ' ${spec.id} adapter checks passed.');
`;
}

function buildRegistrationSnippets(spec) {
  const hookEntry = spec.hookMode === 'plugin' ? 'plugins/forma-hooks.mjs' : 'hooks/forma-hook.cjs';
  const evidenceBase = [spec.zone + '/' + hookEntry, spec.rulesRel];

  return {
    enginesJson: {
      file: 'skills/forma/core/engines.json',
      snippet: JSON.stringify({
        id: spec.id,
        zone: spec.zone,
        adapter: spec.id,
        dormant: false,
        label: spec.label,
        producers: { installer: true, switch: true, dispatch: true, presence: true },
        dispatch: [spec.id],
      }, null, 2),
    },
    guardMatrixJson: {
      file: 'skills/forma/core/rules/guard-matrix.json',
      snippet: JSON.stringify({
        [spec.id]: {
          state: 'active',
          cells: {
            deletion: { state: 'ready', evidence: [...evidenceBase, '.forma/rules/guard-delete.cjs'] },
            'write-law': { state: 'ready', evidence: [...evidenceBase, '.forma/rules/protected-paths.json'] },
            'write-cards': { state: 'ready', evidence: evidenceBase },
            'run-boundaries': { state: 'ready', evidence: evidenceBase },
            'kit-scope': { state: 'ready', evidence: evidenceBase },
            credentials: { state: 'ready', evidence: [...evidenceBase, '.forma/board/checks/credentials-zone.cjs'] },
            'clean-zone': { state: 'ready', evidence: [spec.zone + '/tests/test-' + spec.id + '-adapter.cjs', spec.rulesRel] },
          },
        },
      }, null, 2),
    },
    installManifestJson: {
      file: '.forma/install-manifest.json',
      snippet: JSON.stringify({
        id: spec.id,
        dir: spec.zone,
        profile: spec.zone + '/verify-profile.cjs',
        expect: {
          files: [
            spec.zone + '/forma-adapter.cjs',
            spec.zone + '/verify-profile.cjs',
            spec.rulesRel,
            spec.zone + '/' + hookEntry,
            spec.zone + '/tests/test-' + spec.id + '-adapter.cjs',
          ],
          hooks: spec.hookMode === 'hooks',
        },
      }, null, 2),
    },
    binFormaCjs: {
      file: 'bin/forma.cjs (and scripts/installer/adapters.cjs)',
      snippet: [
        '// In scripts/installer/adapters.cjs, add installer branch for "' + spec.id + '":',
        'function install' + titleCaseId(spec.id).replace(/\s+/g, '') + '(root, state) {',
        '  // Copy adapters/' + spec.id + '/ into path.join(root, ' + JSON.stringify(spec.zone) + ')',
        '  // and wire hook registration for hookMode="' + spec.hookMode + '".',
        '}',
        '// Engine rows are read dynamically from core/engines.json inside scripts/installer/args.cjs.',
      ].join('\n'),
    },
    skillDeliveryJson: {
      file: '.forma/verify/skill-delivery.json',
      snippet: JSON.stringify({
        [spec.id]: {
          dir: spec.zone,
          installed: true,
          roles: spec.rolesRel,
          skillsDir: spec.skillsRel,
          source: '',
        },
      }, null, 2),
    },
    extensionsCjs: {
      file: 'skills/forma/core/extensions/extensions.cjs',
      snippet: [
        '// extensions.cjs resolves targets dynamically via engines.sourcesOf(adapter).',
        '// Confirm the generated adapter declares:',
        JSON.stringify({
          extensionLayer: 'project/extensions/custom/' + spec.id + '/',
          rolesDir: spec.rolesRel,
          onDemandRolesDir: spec.rolesRel + '/on-demand',
          runRolesDir: spec.rolesRel + '/run',
          skillsDir: spec.skillsRel,
          testsDir: spec.zone + '/tests',
        }, null, 2),
      ].join('\n'),
    },
    docsAudiencesJson: {
      file: 'docs-audiences.json',
      snippet: JSON.stringify({
        [spec.id]: {
          engine8: 'skills/forma/adapters/' + spec.id + '/rules/' + spec.rulesName,
          rolesDir: 'skills/forma/adapters/' + spec.id + '/agents',
        },
      }, null, 2),
    },
  };
}

function copyTree(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyTree(s, d);
    else if (entry.isFile()) fs.copyFileSync(s, d);
  }
}

function generateRolesInto(outAgentsDir, spec, canonDir) {
  const gen = require(GEN_ROLES_PATH);
  const roleSpec = toRoleGenSpec(spec);
  const tmpBase = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
    ? process.env.FORMA_TEST_TMP
    : os.tmpdir();
  const staging = fs.mkdtempSync(path.join(tmpBase, 'create-adapter-roles-'));
  const hadKey = Object.prototype.hasOwnProperty.call(gen.ADAPTER_SPECS, spec.id);
  const prevSpec = gen.ADAPTER_SPECS[spec.id];
  try {
    gen.ADAPTER_SPECS[spec.id] = roleSpec;
    const res = gen.generateForAdapter({
      root: staging,
      canonDir: canonDir || DEFAULT_CANON_DIR,
      adapterId: spec.id,
      targetKind: 'protocol',
      apply: true,
    });
    fs.rmSync(outAgentsDir, { recursive: true, force: true });
    copyTree(res.dstDir, outAgentsDir);
    return { count: res.count, written: res.written.length };
  } finally {
    if (hadKey) gen.ADAPTER_SPECS[spec.id] = prevSpec;
    else delete gen.ADAPTER_SPECS[spec.id];
    fs.rmSync(staging, { recursive: true, force: true });
  }
}

function scaffoldAdapter(spec, opts = {}) {
  const outDir = path.resolve(opts.outDir || path.join(PROTOCOL_ROOT, 'skills', 'forma', 'adapters', spec.id));
  const dry = Boolean(opts.dry);
  const canonDir = opts.canonDir || DEFAULT_CANON_DIR;
  const hookRel = spec.hookMode === 'plugin' ? 'plugins/forma-hooks.mjs' : 'hooks/forma-hook.cjs';

  const fileContents = [
    ['forma-adapter.cjs', renderFormaAdapter(spec)],
    ['verify-profile.cjs', renderVerifyProfile(spec)],
    ['rules/' + spec.rulesName, renderRulesMd(spec)],
    [hookRel, spec.hookMode === 'plugin' ? renderPluginEntry(spec) : renderHooksEntry(spec)],
    ['tests/test-' + spec.id + '-adapter.cjs', renderAdapterTest(spec)],
  ];

  const gen = require(GEN_ROLES_PATH);
  const roleFiles = gen.listCanonFiles(canonDir).map((rel) => 'agents/' + rel);
  const plannedFiles = [
    ...fileContents.map(([rel]) => rel),
    ...roleFiles,
  ].sort();

  const snippets = buildRegistrationSnippets(spec);

  if (dry) {
    return {
      ok: true,
      dry: true,
      spec,
      outDir,
      files: plannedFiles,
      roleCount: roleFiles.length,
      snippets,
    };
  }

  for (const [rel, content] of fileContents) {
    const abs = path.join(outDir, ...rel.split('/'));
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content, 'utf8');
  }
  fs.mkdirSync(path.join(outDir, 'scripts'), { recursive: true });

  const roleResult = generateRolesInto(path.join(outDir, 'agents'), spec, canonDir);

  return {
    ok: true,
    dry: false,
    spec,
    outDir,
    files: plannedFiles,
    roleCount: roleResult.count,
    snippets,
  };
}

function formatSnippetsText(snippets) {
  const ordered = [
    ['1. engines.json', snippets.enginesJson],
    ['2. guard-matrix.json', snippets.guardMatrixJson],
    ['3. install-manifest.json', snippets.installManifestJson],
    ['4. bin/forma.cjs', snippets.binFormaCjs],
    ['5. skill-delivery.json', snippets.skillDeliveryJson],
    ['6. extensions.cjs', snippets.extensionsCjs],
    ['7. docs-audiences.json', snippets.docsAudiencesJson],
  ];
  const lines = ['Registration snippets (7 points):'];
  for (const [title, entry] of ordered) {
    lines.push('');
    lines.push('--- ' + title + ' (' + entry.file + ') ---');
    lines.push(entry.snippet);
  }
  return lines.join('\n');
}

function parseCliArgs(argv) {
  const opts = {
    id: '',
    specPath: '',
    zone: '',
    label: '',
    hookMode: '',
    outDir: '',
    dry: false,
    json: false,
    selftest: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--dry' || a === '--dry-run') opts.dry = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--selftest') opts.selftest = true;
    else if (a === '--spec' && argv[i + 1]) opts.specPath = argv[++i];
    else if (a.startsWith('--spec=')) opts.specPath = a.slice(7);
    else if (a === '--zone' && argv[i + 1]) opts.zone = argv[++i];
    else if (a.startsWith('--zone=')) opts.zone = a.slice(7);
    else if (a === '--label' && argv[i + 1]) opts.label = argv[++i];
    else if (a.startsWith('--label=')) opts.label = a.slice(8);
    else if (a === '--hook-mode' && argv[i + 1]) opts.hookMode = argv[++i];
    else if (a.startsWith('--hook-mode=')) opts.hookMode = a.slice(12);
    else if (a === '--out' && argv[i + 1]) opts.outDir = argv[++i];
    else if (a.startsWith('--out=')) opts.outDir = a.slice(6);
    else if (a.startsWith('-')) throw new Error('Unknown flag: ' + a);
    else if (!opts.id) opts.id = a;
    else throw new Error('Unexpected positional argument: ' + a);
  }
  return opts;
}

const HELP_TEXT = [
  'Usage: node scripts/create-adapter.cjs <id> [flags]',
  '',
  'Flags:',
  '  --spec <path.json>        JSON manifest (id, zone, label, hookMode, nodeModels, helperModel, toolMap)',
  '  --zone <dir>              Engine dot-directory (default: .<id>)',
  '  --label "<Name>"          Human engine label (default: Title Case of <id>)',
  '  --hook-mode hooks|plugin  Hook entrypoint style (default: hooks)',
  '  --out <dir>               Target output folder (default: skills/forma/adapters/<id>)',
  '  --dry                     Print planned files and 7 registration snippets without writing',
  '  --json                    Emit structured JSON summary',
  '  --selftest                Run internal verification in temp storage',
  '  --help                    Show this help text',
].join('\n') + '\n';

function runSelftest() {
  const assert = require('node:assert/strict');
  const tmpBase = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
    ? process.env.FORMA_TEST_TMP
    : os.tmpdir();
  const tmp = fs.mkdtempSync(path.join(tmpBase, 'create-adapter-selftest-'));
  try {
    const engines = require(ENGINES_LIB_PATH);

    // 1. hooks mode dry run
    const drySpec = buildSpec({ id: 'sample-cli', label: 'Sample CLI', hookMode: 'hooks' }, {});
    const dryRes = scaffoldAdapter(drySpec, { outDir: path.join(tmp, 'dry-out'), dry: true });
    assert.equal(dryRes.dry, true);
    assert.equal(fs.existsSync(path.join(tmp, 'dry-out')), false);
    assert.ok(dryRes.files.includes('forma-adapter.cjs'));
    assert.ok(dryRes.files.includes('hooks/forma-hook.cjs'));
    assert.equal(Object.keys(dryRes.snippets).length, 7);

    // 2. plugin mode full generation
    const plugSpec = buildSpec({
      id: 'sample-plug',
      zone: '.sample-plug',
      label: 'Sample Plug',
      hookMode: 'plugin',
      nodeModels: {
        Intent: { model: 'plug-pro', effort: 'high' },
        Spec: { model: 'plug-pro', effort: 'high' },
        Kit: { model: 'plug-fast', effort: 'medium' },
        Run: { model: 'plug-fast', effort: 'low' },
        Core: { model: 'plug-pro', effort: 'high' },
      },
      helperModel: 'plug-mini',
      toolMap: { Bash: 'shell' },
    }, {});
    const plugOut = path.join(tmp, 'sample-plug');
    const plugRes = scaffoldAdapter(plugSpec, { outDir: plugOut });
    assert.equal(plugRes.dry, false);
    assert.equal(plugRes.roleCount, 68);
    assert.ok(fs.existsSync(path.join(plugOut, 'plugins', 'forma-hooks.mjs')));
    assert.ok(fs.existsSync(path.join(plugOut, 'agents', 'executor.md')));

    const loaded = require(path.join(plugOut, 'forma-adapter.cjs'));
    assert.deepEqual(engines.validateAdapter({ ...loaded, dir: '.sample-plug' }), []);
    assert.equal(loaded.parseUsage({ output_tokens: 7 }).tokens_out, 7);
    assert.equal(loaded.parseUsage(null).tokens_out, null);

    // 3. No (Claude Engine) leaks in generated roles
    const brokerMd = fs.readFileSync(path.join(plugOut, 'agents', 'broker.md'), 'utf8');
    assert.match(brokerMd, /^# `broker` \(Sample Plug Engine\)$/m);
    assert.match(brokerMd, /^model: plug-mini$/m);
    assert.match(brokerMd, /^tools: .*shell/m);
    assert.ok(!brokerMd.includes('(Claude Engine)'));

    process.stdout.write('create-adapter selftest: ok (dry + plugin + 68 roles + engines.validateAdapter)\n');
    return 0;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function main(argv) {
  let opts;
  try {
    opts = parseCliArgs(argv || []);
  } catch (err) {
    process.stderr.write('create-adapter: ' + err.message + '\n');
    return 2;
  }
  if (opts.help) {
    process.stdout.write(HELP_TEXT);
    return 0;
  }
  if (opts.selftest) {
    return runSelftest();
  }

  let rawSpec = {};
  if (opts.specPath) {
    const absSpec = path.resolve(opts.specPath);
    if (!fs.existsSync(absSpec)) {
      process.stderr.write('create-adapter: spec file not found: ' + absSpec + '\n');
      return 2;
    }
    try {
      rawSpec = JSON.parse(fs.readFileSync(absSpec, 'utf8'));
    } catch (err) {
      process.stderr.write('create-adapter: invalid spec JSON: ' + err.message + '\n');
      return 2;
    }
  }

  let spec;
  try {
    spec = buildSpec(rawSpec, opts);
  } catch (err) {
    process.stderr.write('create-adapter: ' + err.message + '\n');
    return 2;
  }

  let result;
  try {
    result = scaffoldAdapter(spec, { outDir: opts.outDir, dry: opts.dry });
  } catch (err) {
    process.stderr.write('create-adapter: ' + err.message + '\n');
    return 1;
  }

  if (opts.json) {
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
    return 0;
  }

  const header = result.dry
    ? '[dry] Planned adapter "' + spec.id + '" -> ' + result.outDir + ' (' + result.files.length + ' files, ' + result.roleCount + ' roles)'
    : 'Created adapter "' + spec.id + '" -> ' + result.outDir + ' (' + result.files.length + ' files, ' + result.roleCount + ' roles)';
  process.stdout.write(header + '\n');
  for (const rel of result.files.slice(0, 12)) {
    process.stdout.write('  - ' + rel + '\n');
  }
  if (result.files.length > 12) {
    process.stdout.write('  ... and ' + (result.files.length - 12) + ' more files\n');
  }
  process.stdout.write('\n' + formatSnippetsText(result.snippets) + '\n');
  return 0;
}

module.exports = {
  buildSpec,
  toRoleGenSpec,
  compileToolTransforms,
  scaffoldAdapter,
  buildRegistrationSnippets,
  formatSnippetsText,
  parseCliArgs,
  runSelftest,
  main,
};

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}
