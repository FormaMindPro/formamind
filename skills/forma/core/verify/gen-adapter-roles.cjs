#!/usr/bin/env node
'use strict';

/**
 * gen-adapter-roles.cjs - unified parameterized role mirror generator for all FormaMind adapters.
 *
 * Reads the single canonical role source (skills/forma/core/agents-canon/) and deterministically
 * generates or verifies role files across all 7 adapters (claude, gemini, zcode, dsh, qoder, opencode, codex)
 * in either the protocol source tree (`--target protocol`), the installed project zones
 * (`--target project`), or both (`--target both`).
 *
 * Transforms per adapter:
 *   - frontmatter `model` / `effort` (reads live `<zone>/forma-adapter.cjs` nodeModels when present)
 *   - frontmatter `tools:` (e.g. Bash / Bash(...) -> run_command for Gemini, mcp_browser for ZCode)
 *   - frontmatter `skills:` vs `uses:` (including per-adapter slim overrides, e.g. Gemini intent.md)
 *   - frontmatter `omitClaudeMd: true` preserved on all 5 helper roles
 *   - title header `# <role> (<Engine Label>)` (helpers across all adapters; nodes per spec)
 *   - zone-relative paths (`agents/`, skills dir, `<engine>-8.md`, `AGENTS.md`, `spendTag:`)
 *
 * Usage:
 *   node gen-adapter-roles.cjs [--check|--apply] [--adapter <id|all>] [--target <protocol|project|both>] [--active-only]
 *                              [--print-paths] [--root <dir>] [--canon <dir>] [--self-test]
 *
 * Exit codes: 0 - ok / in sync; 1 - drift / missing / stale (--check) or self-test failure; 2 - usage/IO error.
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const NODES = new Set(['intent', 'spec', 'kit', 'run', 'core']);
const HELPERS = new Set(['plumb', 'broker', 'archivist', 'asset-describer', 'executor']);
const ON_DEMAND_EXCLUDE = new Set(['intent-housekeeping.md']);

const ADAPTER_SPECS = {
  claude: {
    id: 'claude',
    zone: '.claude',
    extId: 'claude',
    rolesRel: '.claude/agents',
    skillsRel: '.claude/skills',
    rulesRel: '.claude/rules/claude-8.md',
    rulesName: 'claude-8.md',
    engineLabel: 'Claude Engine',
    nodeHeaderSuffix: false,
    helperHeaderSuffix: true,
    skillsKey: 'uses',
    spendTag: 'claude-code',
    launchableSuffix: false,
    rolesDirWord: '.claude/agents',
    defaultNodeModels: {
      intent: { model: 'claude-sonnet-5-5', effort: 'medium' },
      spec: { model: 'claude-sonnet-5-5', effort: 'medium' },
      kit: { model: 'claude-sonnet-5-5', effort: 'medium' },
      run: { model: 'claude-haiku-5-5', effort: 'medium' },
      core: { model: 'claude-sonnet-5-5', effort: 'medium' },
    },
    helperModels: {
      plumb: { model: 'claude-haiku-5-5', effort: 'low' },
      broker: { model: 'claude-haiku-5-5', effort: 'low' },
      archivist: { model: 'claude-haiku-5-5', effort: 'low' },
      'asset-describer': { model: 'claude-haiku-5-5', effort: 'low' },
      executor: { model: 'claude-haiku-5-5', effort: 'low' },
    },
    toolTransforms: [],
    nodeToolOverrides: {},
    nodeSkillsOverrides: {},
    bodyTransforms: [],
    fileRules: {},
  },
  gemini: {
    id: 'gemini',
    zone: '.agents',
    extId: 'agents',
    rolesRel: '.agents/plugins/forma/agents',
    skillsRel: '.forma/skills',
    rulesRel: '.agents/rules/gemini-8.md',
    rulesName: 'gemini-8.md',
    engineLabel: 'Gemini Engine',
    nodeHeaderSuffix: true,
    helperHeaderSuffix: true,
    skillsKey: 'skills',
    spendTag: 'gemini',
    launchableSuffix: false,
    rolesDirWord: 'agents',
    defaultNodeModels: {
      intent: { model: 'gemini-4-hydrogen', effort: 'medium' },
      spec: { model: 'gemini-4-hydrogen', effort: 'high' },
      kit: { model: 'gemini-4-hydrogen', effort: 'medium' },
      run: { model: 'gemini-4-hydrogen', effort: 'low' },
      core: { model: 'gemini-4-hydrogen', effort: 'high' },
    },
    helperModels: {
      plumb: { model: 'gemini-flash-lite', effort: 'low' },
      broker: { model: 'gemini-flash-lite', effort: 'low' },
      archivist: { model: 'gemini-flash-lite', effort: 'low' },
      'asset-describer': { model: 'gemini-flash-lite', effort: 'low' },
      executor: { model: 'gemini-flash-lite', effort: 'low' },
    },
    toolTransforms: [
      [/mcp__chrome-devtools__[a-z_]+/g, 'browser_subagent'],
      [/^Bash(?:\([^)]*\))?$/, 'run_command'],
    ],
    nodeToolOverrides: {
      'executor.md': 'read_file, write_file, edit_file, run_command',
    },
    nodeSkillsOverrides: {
      // Keep Gemini intent auto-loaded skills slim; heavy grill/acceptance skills load on demand.
      'intent.md': 'human-register, kinship, caveman',
    },
    bodyTransforms: [
      [/\.claude\/agents\/on-demand\//g, 'agents/on-demand/'],
      [/\.claude\/agents\/run\//g, 'agents/run/'],
      [/\.claude\/agents\/\*\.md/g, 'agents/*.md'],
      [/\.claude\/agents\/(?=[,`\s)]|$)/g, 'agents/'],
      [/\.claude\/skills\//g, '.forma/skills/'],
      [/\.claude\/rules\/claude-8\.md/g, '.agents/rules/gemini-8.md'],
      [/\bclaude-8\.md\b/g, 'gemini-8.md'],
      [/\bCLAUDE\.md\b/g, 'AGENTS.md'],
      [/project\/extensions\/claude\//g, 'project/extensions/agents/'],
    ],
    fileRules: {
      'on-demand/route-choice.md': [[/claude-code:/g, 'gemini:']],
      'on-demand/spend-line.md': [[/claude-code:/g, 'gemini:']],
    },
  },
  zcode: {
    id: 'zcode',
    zone: '.zcode',
    extId: 'zcode',
    rolesRel: '.zcode/agents',
    skillsRel: '.forma/skills',
    rulesRel: '.zcode/rules/zcode-8.md',
    rulesName: 'zcode-8.md',
    engineLabel: 'ZCode Engine',
    nodeHeaderSuffix: false,
    helperHeaderSuffix: true,
    skillsKey: 'uses',
    spendTag: 'zcode',
    launchableSuffix: false,
    onDemandFrontmatter: true,
    rolesDirWord: 'agents',
    defaultNodeModels: {
      intent: { model: 'GLM-5.3-Flash', effort: 'high' },
      spec: { model: 'GLM-5.3-Flash', effort: 'high' },
      kit: { model: 'GLM-5.3-Flash', effort: 'high' },
      run: { model: 'GLM-5.3-Flash', effort: 'high' },
      core: { model: 'GLM-5.3-Flash', effort: 'high' },
    },
    helperModels: {
      plumb: { model: 'glm-5.3-flash', effort: 'low' },
      broker: { model: 'glm-5.3-flash', effort: 'low' },
      archivist: { model: 'glm-5.3-flash', effort: 'low' },
      'asset-describer': { model: 'glm-5.3-flash', effort: 'low' },
      executor: { model: 'glm-5.3-flash', effort: 'low' },
    },
    toolTransforms: [
      [/mcp__chrome-devtools__[a-z_]+/g, 'mcp_browser'],
      [/\bKillShell\b/g, 'TaskStop'],
      [/mcp__site__mcp-adapter-[a-z-]+/g, ''],
      [/^Bash\(claude plugin \*\)$/, ''],
    ],
    nodeToolOverrides: {},
    nodeSkillsOverrides: {},
    bodyTransforms: [
      [/\.claude\/agents\/on-demand\//g, 'agents/on-demand/'],
      [/\.claude\/agents\/run\//g, 'agents/run/'],
      [/\.claude\/agents\/\*\.md/g, 'agents/*.md'],
      [/\.claude\/agents\/(?=[,`\s)]|$)/g, 'agents/'],
      [/\.claude\/skills\//g, '.forma/skills/'],
      [/\.claude\/rules\/claude-8\.md/g, '.zcode/rules/zcode-8.md'],
      [/\bclaude-8\.md\b/g, 'zcode-8.md'],
      [/\bCLAUDE\.md\b/g, 'AGENTS.md'],
      [/project\/extensions\/claude\//g, 'project/extensions/zcode/'],
      [/\.claude\/settings\.local\.json/g, '.zcode/settings.local.json'],
      [/puts it in `\.claude\/scripts\/`/g, 'puts it in `.zcode/scripts/`'],
      [/never to `\.claude\/scripts\/`/g, 'never to `.zcode/scripts/`'],
    ],
    fileRules: {
      'on-demand/route-choice.md': [[/claude-code:/g, 'zcode:']],
      'on-demand/spend-line.md': [[/claude-code:/g, 'zcode:']],
    },
  },
  dsh: {
    id: 'dsh',
    zone: '.dsh',
    extId: 'dsh',
    rolesRel: '.dsh/agents',
    skillsRel: '.dsh/skills',
    rulesRel: '.dsh/rules/dsh-8.md',
    rulesName: 'dsh-8.md',
    engineLabel: 'DSH Engine',
    nodeHeaderSuffix: false,
    helperHeaderSuffix: true,
    skillsKey: 'uses',
    spendTag: 'dsh',
    launchableSuffix: true,
    onDemandFrontmatter: true,
    rolesDirWord: 'agents',
    defaultNodeModels: {
      intent: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'max' },
      spec: { model: 'opencode-go/deepseek-v4-pro', effort: 'high' },
      kit: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'high' },
      run: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'high' },
      core: { model: 'opencode-go/deepseek-v4-pro', effort: 'high' },
    },
    helperModels: {
      plumb: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'low' },
      broker: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'low' },
      archivist: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'low' },
      'asset-describer': { model: 'opencode-go/deepseek-v4.1-flash', effort: 'low' },
      executor: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'low' },
    },
    toolTransforms: [
      [/^Bash\(claude plugin \*\)$/, ''],
    ],
    nodeToolOverrides: {},
    nodeSkillsOverrides: {},
    bodyTransforms: [
      [/\.claude\/agents\/on-demand\//g, 'agents/on-demand/'],
      [/\.claude\/agents\/run\//g, 'agents/run/'],
      [/\.claude\/agents\/\*\.md/g, 'agents/*.md'],
      [/\.claude\/agents\/(?=[,`\s)]|$)/g, 'agents/'],
      [/\.claude\/skills\//g, '.dsh/skills/'],
      [/\.claude\/rules\/claude-8\.md/g, '.dsh/rules/dsh-8.md'],
      [/\bclaude-8\.md\b/g, 'dsh-8.md'],
      [/\bCLAUDE\.md\b/g, 'AGENTS.md'],
      [/project\/extensions\/claude\//g, 'project/extensions/dsh/'],
    ],
    fileRules: {
      'on-demand/route-choice.md': [[/claude-code:/g, 'dsh:']],
      'on-demand/spend-line.md': [[/claude-code:/g, 'dsh:']],
    },
  },
  qoder: {
    id: 'qoder',
    zone: '.qoder',
    extId: 'qoder',
    rolesRel: '.qoder/engine/agents',
    skillsRel: '.qoder/skills',
    rulesRel: '.qoder/engine/rules/qoder-8.md',
    rulesName: 'qoder-8.md',
    engineLabel: 'Qoder Engine',
    nodeHeaderSuffix: false,
    helperHeaderSuffix: true,
    skillsKey: 'uses',
    spendTag: 'qoder',
    launchableSuffix: false,
    rolesDirWord: 'agents',
    defaultNodeModels: {
      intent: { model: 'deepseek', effort: 'max' },
      spec: { model: 'deepseek-flash', effort: 'medium' },
      kit: { model: 'deepseek-flash', effort: 'max' },
      run: { model: 'qwen-3.8-flash', effort: 'max' },
      core: { model: 'deepseek-flash', effort: 'max' },
    },
    helperModels: {
      plumb: { model: 'qwen-3.8-flash', effort: 'low' },
      broker: { model: 'qwen-3.8-flash', effort: 'low' },
      archivist: { model: 'qwen-3.8-flash', effort: 'low' },
      'asset-describer': { model: 'qwen-3.8-flash', effort: 'low' },
      executor: { model: 'qwen-3.8-flash', effort: 'low' },
    },
    toolTransforms: [
      [/^Bash\(claude plugin \*\)$/, ''],
      [/Bash\(node \.claude\/scripts\/graph-query\.cjs \*\)/g, 'Bash(node .forma/scripts/graph-query.cjs *)'],
    ],
    nodeToolOverrides: {},
    nodeSkillsOverrides: {},
    bodyTransforms: [
      [/\.claude\/agents\/on-demand\//g, 'agents/on-demand/'],
      [/\.claude\/agents\/run\//g, 'agents/run/'],
      [/\.claude\/agents\/\*\.md/g, 'agents/*.md'],
      [/\.claude\/agents\/(?=[,`\s)]|$)/g, 'agents/'],
      [/\.claude\/skills\//g, '.qoder/skills/'],
      [/\.claude\/rules\/claude-8\.md/g, '.qoder/engine/rules/qoder-8.md'],
      [/\bclaude-8\.md\b/g, 'qoder-8.md'],
      [/\bCLAUDE\.md\b/g, 'AGENTS.md'],
      [/project\/extensions\/claude\//g, 'project/extensions/qoder/'],
    ],
    fileRules: {
      'on-demand/route-choice.md': [[/claude-code:/g, 'qoder:']],
      'on-demand/spend-line.md': [[/claude-code:/g, 'qoder:']],
    },
  },
  opencode: {
    id: 'opencode',
    zone: '.opencode',
    extId: 'opencode',
    rolesRel: '.opencode/agents',
    skillsRel: '.forma/skills',
    rulesRel: '.opencode/rules/opencode-8.md',
    rulesName: 'opencode-8.md',
    engineLabel: 'OpenCode Engine',
    nodeHeaderSuffix: true,
    helperHeaderSuffix: true,
    skillsKey: 'skills',
    toolsObject: true,
    spendTag: 'opencode',
    launchableSuffix: false,
    onDemandFrontmatter: false,
    rolesDirWord: 'agents',
    defaultNodeModels: {
      intent: { model: 'opencode-go/muse-ember-1.1', effort: 'high' },
      spec: { model: 'opencode-go/muse-ember-1.1', effort: 'high' },
      kit: { model: 'opencode-go/muse-ember-1.1', effort: 'high' },
      run: { model: 'opencode-go/muse-ember-1.1', effort: 'medium' },
      core: { model: 'opencode-go/muse-ember-1.1', effort: 'high' },
    },
    helperModels: {
      plumb: { model: 'opencode-go/deepseek-v4.1-flash-fast', effort: 'low' },
      broker: { model: 'opencode-go/deepseek-v4.1-flash-fast', effort: 'low' },
      archivist: { model: 'opencode-go/deepseek-v4.1-flash-fast', effort: 'low' },
      'asset-describer': { model: 'opencode-go/deepseek-v4.1-flash-fast', effort: 'low' },
      executor: { model: 'opencode-go/deepseek-v4.1-flash-fast', effort: 'low' },
    },
    toolTransforms: [
      [/mcp__chrome-devtools__[a-z0-9_-]+/gi, 'chrome-devtools'],
      [/^AskUserQuestion(?:\([^)]*\))?$/, 'question'],
      [/^Bash(?:\([^)]*\))?$/, 'bash'],
      [/^Read(?:\([^)]*\))?$/, 'read'],
      [/^Write(?:\([^)]*\))?$/, 'write'],
      [/^Edit(?:\([^)]*\))?$/, 'edit'],
      [/^MultiEdit(?:\([^)]*\))?$/, 'edit'],
      [/^Glob(?:\([^)]*\))?$/, 'glob'],
      [/^Grep(?:\([^)]*\))?$/, 'grep'],
      [/^Task(?:\([^)]*\))?$/, 'task'],
      [/^Agent(?:\([^)]*\))?$/, 'task'],
      [/^WebFetch(?:\([^)]*\))?$/, 'webfetch'],
      [/^WebSearch(?:\([^)]*\))?$/, 'websearch'],
      [/^TodoWrite(?:\([^)]*\))?$/, 'todowrite'],
      [/^Skill(?:\([^)]*\))?$/, 'skill'],
    ],
    nodeToolOverrides: {},
    nodeSkillsOverrides: {},
    bodyTransforms: [
      [/\.claude\/agents\/on-demand\//g, 'agents/on-demand/'],
      [/\.claude\/agents\/run\//g, 'agents/run/'],
      [/\.claude\/agents\/\*\.md/g, 'agents/*.md'],
      [/\.claude\/agents\/(?=[,`\s)]|$)/g, 'agents/'],
      [/\.claude\/skills\//g, '.forma/skills/'],
      [/\.claude\/rules\/claude-8\.md/g, '.opencode/rules/opencode-8.md'],
      [/\bclaude-8\.md\b/g, 'opencode-8.md'],
      [/\bCLAUDE\.md\b/g, 'AGENTS.md'],
      [/\.claude\/scripts\/(build-kit-graphs|graph-query|resources)\.cjs/g, '.forma/scripts/$1.cjs'],
      [/project\/extensions\/claude\//g, 'project/extensions/opencode/'],
    ],
    fileRules: {
      'on-demand/route-choice.md': [[/claude-code:/g, 'opencode:']],
      'on-demand/spend-line.md': [[/claude-code:/g, 'opencode:']],
    },
  },
  codex: {
    id: 'codex',
    zone: '.codex',
    extId: 'codex',
    rolesRel: '.codex/roles',
    protocolRolesRel: '.codex/roles',
    skillsRel: '.agents/skills',
    rulesRel: '.codex/CODEX-8.md',
    rulesName: 'CODEX-8.md',
    engineLabel: 'Codex Engine',
    nodeHeaderSuffix: false,
    helperHeaderSuffix: true,
    skillsKey: 'skills',
    spendTag: 'codex',
    launchableSuffix: false,
    rolesDirWord: '.codex/roles',
    defaultNodeModels: {
      intent: { model: 'gpt-5.6-terra', effort: 'medium' },
      spec: { model: 'gpt-5.6-terra', effort: 'medium' },
      kit: { model: 'gpt-5.6-terra', effort: 'medium' },
      run: { model: 'gpt-5.6-luna', effort: 'low' },
      core: { model: 'gpt-5.6-terra', effort: 'medium' },
    },
    helperModels: {
      plumb: { model: 'gpt-5.6-luna', effort: 'low' },
      broker: { model: 'gpt-5.6-luna', effort: 'low' },
      archivist: { model: 'gpt-5.6-luna', effort: 'low' },
      'asset-describer': { model: 'gpt-5.6-luna', effort: 'low' },
      executor: { model: 'gpt-5.6-luna', effort: 'low' },
    },
    toolTransforms: [],
    nodeToolOverrides: {},
    nodeSkillsOverrides: {},
    bodyTransforms: [
      [/\.claude\/agents\/on-demand\//g, '.codex/roles/on-demand/'],
      [/\.claude\/agents\/run\//g, '.codex/roles/run/'],
      [/\.claude\/agents\/\*\.md/g, '.codex/roles/*.md'],
      [/\.claude\/agents\/(?=[,`\s)]|$)/g, '.codex/roles/'],
      [/\.claude\/skills\//g, '.agents/skills/'],
      [/\.claude\/rules\/claude-8\.md/g, '.codex/CODEX-8.md'],
      [/\bclaude-8\.md\b/g, 'CODEX-8.md'],
      [/\bCLAUDE\.md\b/g, 'AGENTS.md'],
      [/project\/extensions\/claude\//g, 'project/extensions/codex/'],
    ],
    fileRules: {
      'on-demand/route-choice.md': [[/claude-code:/g, 'codex:']],
      'on-demand/spend-line.md': [[/claude-code:/g, 'codex:']],
    },
  },
};

function findProjectRoot(start) {
  let dir = path.resolve(start || process.cwd());
  for (;;) {
    if (fs.existsSync(path.join(dir, 'AGENTS.md'))) return dir;
    const up = path.dirname(dir);
    if (up === dir) return path.resolve(start || process.cwd());
    dir = up;
  }
}

function defaultCanonDir(root) {
  const candidates = [
    path.resolve(__dirname, '..', 'agents-canon'),
    path.join(root, '.forma', 'protocol', 'skills', 'forma', 'core', 'agents-canon'),
    path.join(root, 'skills', 'forma', 'core', 'agents-canon'),
    path.join(root, '.claude', 'agents'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[1];
}

function splitFrontmatter(text) {
  const norm = text.replace(/\r\n/g, '\n');
  const m = norm.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) return { fmRaw: null, fmLines: [], body: norm };
  return { fmRaw: m[1], fmLines: m[1].split('\n'), body: norm.slice(m[0].length) };
}

function parseFrontmatterEntries(fmLines) {
  const entries = [];
  for (const line of fmLines) {
    const m = /^([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/.exec(line);
    if (!m) continue;
    entries.push({ key: m[1], value: m[2] });
  }
  return entries;
}

function isProjectRoleText(text) {
  const { fmRaw } = splitFrontmatter(text);
  return fmRaw != null && /^layer:\s*project\s*$/m.test(fmRaw);
}

function launchableModel(model, effort, useSuffix) {
  if (!useSuffix) return model;
  return model.includes('/') ? `${model}$${effort}` : model;
}

function loadNodeModelsForAdapter(root, spec) {
  const models = {};
  for (const [k, v] of Object.entries(spec.defaultNodeModels)) {
    models[k] = { model: v.model, effort: v.effort };
  }
  const adapterFile = path.join(root, spec.zone, 'forma-adapter.cjs');
  if (fs.existsSync(adapterFile)) {
    try {
      const adapter = require(adapterFile);
      if (adapter && adapter.nodeModels && typeof adapter.nodeModels === 'object') {
        for (const node of NODES) {
          const cap = node.charAt(0).toUpperCase() + node.slice(1);
          const row = adapter.nodeModels[cap] || adapter.nodeModels[node];
          if (row && typeof row.model === 'string' && row.model.trim() && typeof row.effort === 'string' && row.effort.trim()) {
            models[node] = { model: row.model.trim(), effort: row.effort.trim().toLowerCase() };
          }
        }
      }
    } catch {
      // Keep spec.defaultNodeModels when adapter cannot be required outside an installed project.
    }
  }
  return models;
}

function loadHelperModelsForAdapter(root, spec) {
  const models = {};
  for (const [k, v] of Object.entries(spec.helperModels)) {
    models[k] = { model: v.model, effort: v.effort };
  }
  const candidates = [
    path.join(root, spec.zone, 'forma-adapter.cjs'),
    path.join(root, 'skills', 'forma', 'adapters', spec.id, 'forma-adapter.cjs'),
  ];
  for (const adapterFile of candidates) {
    if (!fs.existsSync(adapterFile)) continue;
    try {
      const adapter = require(adapterFile);
      if (adapter && adapter.helperModels && typeof adapter.helperModels === 'object') {
        for (const helper of HELPERS) {
          const row = adapter.helperModels[helper];
          if (row && typeof row.model === 'string' && row.model.trim() && typeof row.effort === 'string' && row.effort.trim()) {
            models[helper] = { model: row.model.trim(), effort: row.effort.trim().toLowerCase() };
          }
        }
        break;
      }
    } catch {
      // Keep spec.helperModels when adapter cannot be required outside an installed project.
    }
  }
  return models;
}

function roleKeyOf(relPosix) {
  if (relPosix.startsWith('run/')) return { kind: 'run', key: 'run' };
  const base = path.posix.basename(relPosix, '.md');
  if (NODES.has(base)) return { kind: 'node', key: base };
  if (HELPERS.has(base)) return { kind: 'helper', key: base };
  return { kind: 'other', key: 'run' };
}

function splitToolList(value) {
  const items = [];
  let cur = '';
  let depth = 0;
  for (let i = 0; i < value.length; i += 1) {
    const ch = value[i];
    if (ch === '(') depth += 1;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) {
      if (cur.trim()) items.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) items.push(cur.trim());
  return items;
}

function mapToolsValue(value, spec, relPosix) {
  if (spec.nodeToolOverrides && Object.prototype.hasOwnProperty.call(spec.nodeToolOverrides, relPosix)) {
    return spec.nodeToolOverrides[relPosix];
  }
  if (!value) return value;
  const rawTools = splitToolList(value);
  const out = [];
  const seen = new Set();
  for (let token of rawTools) {
    for (const [re, replacement] of spec.toolTransforms || []) {
      token = token.replace(re, replacement).trim();
    }
    if (!token || seen.has(token)) continue;
    seen.add(token);
    out.push(token);
  }
  return out.join(', ');
}

function buildFrontmatter(fmLines, relPosix, spec, nodeModels, helperModels) {
  const entries = parseFrontmatterEntries(fmLines);
  const info = roleKeyOf(relPosix);
  const helpers = helperModels || spec.helperModels;
  const modelDecl = info.kind === 'helper'
    ? (helpers[info.key] || spec.helperModels[info.key])
    : (nodeModels[info.key] || nodeModels.run);

  const out = [];
  let placedModel = false;
  let placedEffort = false;
  let placedSkills = false;
  const hasEffortEntry = entries.some((e) => e.key === 'effort');
  const hasSkillsOverride = spec.nodeSkillsOverrides && Object.prototype.hasOwnProperty.call(spec.nodeSkillsOverrides, relPosix);

  for (const { key, value } of entries) {
    if (key === 'model') {
      out.push(`model: ${launchableModel(modelDecl.model, modelDecl.effort, spec.launchableSuffix)}`);
      placedModel = true;
      if (!hasEffortEntry) {
        out.push(`effort: ${modelDecl.effort}`);
        placedEffort = true;
      }
      continue;
    }
    if (key === 'effort') {
      if (!placedEffort) {
        out.push(`effort: ${modelDecl.effort}`);
        placedEffort = true;
      }
      continue;
    }
    if (key === 'tools') {
      const mapped = mapToolsValue(value, spec, relPosix);
      if (mapped) {
        if (spec.toolsObject) {
          out.push('tools:');
          for (const t of splitToolList(mapped)) out.push(`  ${t}: true`);
        } else out.push(`tools: ${mapped}`);
      }
      continue;
    }
    if (key === 'uses' || key === 'skills') {
      if (placedSkills) continue;
      const skillsVal = hasSkillsOverride ? spec.nodeSkillsOverrides[relPosix] : value;
      if (skillsVal) out.push(`${spec.skillsKey}: ${skillsVal}`);
      placedSkills = true;
      continue;
    }
    if (key === 'omitClaudeMd') {
      if (info.kind === 'helper' || info.kind === 'run' || info.key === 'run') out.push('omitClaudeMd: true');
      continue;
    }
    if (key === 'description' && spec.toolsObject) {
      let dv = value;
      for (const [re, replacement] of spec.bodyTransforms || []) dv = dv.replace(re, replacement);
      out.push(`description: ${dv}`);
      continue;
    }
    out.push(`${key}: ${value}`);
  }

  if (!placedModel) {
    out.push(`model: ${launchableModel(modelDecl.model, modelDecl.effort, spec.launchableSuffix)}`);
    out.push(`effort: ${modelDecl.effort}`);
  }
  if (!placedSkills && hasSkillsOverride && spec.nodeSkillsOverrides[relPosix]) {
    out.push(`${spec.skillsKey}: ${spec.nodeSkillsOverrides[relPosix]}`);
  }
  // Always enforce omitClaudeMd: true on helper and Run roles (Hypothesis A).
  if ((info.kind === 'helper' || info.kind === 'run' || info.key === 'run') && !out.some((l) => l.startsWith('omitClaudeMd:'))) {
    out.push('omitClaudeMd: true');
  }
  return '---\n' + out.join('\n') + '\n---\n';
}

function protectLiterals(body, literals) {
  const slots = [];
  let out = body;
  (literals || []).forEach((entry, i) => {
    const token = `\u0000PROT${i}\u0000`;
    const find = typeof entry === 'string' ? entry : entry.from;
    const keep = typeof entry === 'string' ? entry : entry.to;
    if (out.includes(find)) {
      out = out.split(find).join(token);
      slots.push([token, keep]);
    }
  });
  return { out, slots };
}

function restoreLiterals(body, slots) {
  let out = body;
  for (const [token, keep] of slots) out = out.split(token).join(keep);
  return out;
}

function protectedLiteralsFor(spec, relPosix) {
  if (spec.id === 'claude') return [];
  const map = {
    'core.md': ['`.claude/skills/*/SKILL.md`'],
    'spec.md': ['agents in `.claude/agents/`, skills in `.claude/skills/`'],
    'run/run-image-series.md': [{
      from: '(`~/.claude/skills/`, not `.claude/skills/` of this project)',
      to: `(the host's global skills root, not \`${spec.skillsRel}/\` of this project)`,
    }],
  };
  return map[relPosix] || [];
}

function transformBody(body, spec, relPosix, isTopRole) {
  let out = body.replace(/\r\n/g, '\n');
  const { out: shielded, slots } = protectLiterals(out, protectedLiteralsFor(spec, relPosix));
  out = shielded;

  for (const [re, replacement] of spec.bodyTransforms || []) {
    out = out.replace(re, replacement);
  }
  const fileRules = (spec.fileRules && spec.fileRules[relPosix]) || [];
  for (const [re, replacement] of fileRules) {
    out = out.replace(re, replacement);
  }
  out = restoreLiterals(out, slots);

  if (isTopRole) {
    const info = roleKeyOf(relPosix);
    const shouldSuffix = (info.kind === 'helper' && spec.helperHeaderSuffix)
      || (info.kind === 'node' && spec.nodeHeaderSuffix);
    // Strip any existing engine suffix first to stay idempotent.
    out = out.replace(/^(# `[^`]+`) \((?:Claude|Gemini|ZCode|DSH|Qoder|OpenCode) Engine\)(\n)/m, '$1$2');
    if (shouldSuffix) {
      out = out.replace(/^(\s*\n)*(# `[^`]+`)(\n)/, (m0, lead, title, nl) => `${lead || ''}${title} (${spec.engineLabel})${nl}`);
    }
  }
  return out;
}

function walkMd(dir, base = dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) walkMd(abs, base, out);
    else if (entry.isFile() && entry.name.endsWith('.md')) {
      out.push(path.relative(base, abs).split(path.sep).join('/'));
    }
  }
  return out;
}

function listCanonFiles(canonDir) {
  return walkMd(canonDir).filter((rel) => {
    const txt = fs.readFileSync(path.join(canonDir, rel), 'utf8');
    return !isProjectRoleText(txt);
  });
}

function renderFile(canonDir, relPosix, spec, nodeModels, helperModels) {
  const raw = fs.readFileSync(path.join(canonDir, relPosix), 'utf8').replace(/\r\n/g, '\n');
  if (relPosix.startsWith('on-demand/')) {
    const base = path.posix.basename(relPosix);
    let out = raw;
    if (!ON_DEMAND_EXCLUDE.has(base) && spec.id !== 'claude') {
      const onDemandTransforms = [[/\.claude\/agents\/on-demand\//g, 'agents/on-demand/']];
      const fileRules = (spec.fileRules && spec.fileRules[relPosix]) || [];
      for (const [re, replacement] of onDemandTransforms) out = out.replace(re, replacement);
      for (const [re, replacement] of fileRules) out = out.replace(re, replacement);
    }
    if (spec.onDemandFrontmatter) {
      const runDecl = nodeModels.run || spec.defaultNodeModels.run;
      const modelVal = launchableModel(runDecl.model, runDecl.effort, spec.launchableSuffix);
      out = `---\nmodel: ${modelVal}\neffort: ${runDecl.effort}\n---\n` + out;
    }
    return out;
  }
  const { fmLines, body } = splitFrontmatter(raw);
  const isTopRole = !relPosix.includes('/');
  const fm = buildFrontmatter(fmLines, relPosix, spec, nodeModels, helperModels);
  const renderedBody = transformBody(body, spec, relPosix, isTopRole);
  return fm + renderedBody;
}

function targetDirFor(root, spec, targetKind) {
  if (targetKind === 'protocol') {
    const subParts = spec.protocolRolesRel ? spec.protocolRolesRel.split('/') : ['agents'];
    const sub = path.join('skills', 'forma', 'adapters', spec.id, ...subParts);
    if (fs.existsSync(path.join(root, '.forma', 'protocol', 'skills'))) {
      return path.join(root, '.forma', 'protocol', sub);
    }
    return path.join(root, sub);
  }
  return path.join(root, ...spec.rolesRel.split('/'));
}

function isOwnedByExtension(root, spec, relPosix) {
  const candidates = [
    path.join(root, 'project', 'extensions', 'template', spec.extId, 'agents', ...relPosix.split('/')),
    path.join(root, 'project', 'extensions', 'custom', spec.extId, 'agents', ...relPosix.split('/')),
    path.join(root, 'project', 'extensions', spec.extId, 'agents', ...relPosix.split('/')),
    path.join(root, 'project', 'extensions', 'custom', spec.extId, 'engine', 'agents', ...relPosix.split('/')),
    path.join(root, 'project', 'extensions', 'custom', 'claude', 'agents', ...relPosix.split('/')),
  ];
  return candidates.some((p) => fs.existsSync(p));
}

function generateForAdapter({ root, canonDir, adapterId, targetKind = 'protocol', check = false, apply = false, printPaths = false }) {
  const spec = ADAPTER_SPECS[adapterId];
  if (!spec) throw new Error(`Unknown adapter: ${adapterId}`);
  const nodeModels = loadNodeModelsForAdapter(root, spec);
  const helperModels = loadHelperModelsForAdapter(root, spec);
  const canonFiles = listCanonFiles(canonDir);
  const dstDir = targetDirFor(root, spec, targetKind);

  if (printPaths) {
    return { adapterId, targetKind, dstDir, paths: canonFiles.slice().sort(), written: [], removed: [], drift: [], missing: [], stale: [] };
  }

  const expected = new Set(canonFiles);
  const written = [];
  const removed = [];
  const drift = [];
  const missing = [];
  const stale = [];

  for (const rel of canonFiles) {
    const content = renderFile(canonDir, rel, spec, nodeModels, helperModels);
    const dst = path.join(dstDir, ...rel.split('/'));
    if (!fs.existsSync(dst)) {
      missing.push(rel);
      if (apply && !check) {
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        fs.writeFileSync(dst, content, 'utf8');
        written.push(rel);
      }
      continue;
    }
    const existing = fs.readFileSync(dst, 'utf8').replace(/\r\n/g, '\n');
    if (existing !== content) {
      drift.push(rel);
      if (apply && !check) {
        fs.writeFileSync(dst, content, 'utf8');
        written.push(rel);
      }
    }
  }

  // Only prune leaked/stale files in protocol source trees.
  // In installed project zones, preserve project-extension and layer:project roles.
  if (fs.existsSync(dstDir)) {
    for (const rel of walkMd(dstDir)) {
      if (expected.has(rel)) continue;
      if (targetKind === 'project') {
        const abs = path.join(dstDir, ...rel.split('/'));
        const txt = fs.readFileSync(abs, 'utf8');
        if (isProjectRoleText(txt) || isOwnedByExtension(root, spec, rel)) continue;
        // Never silently delete custom run/ profiles in installed project zones.
        if (rel.startsWith('run/')) continue;
      }
      stale.push(rel);
      if (apply && !check) {
        fs.rmSync(path.join(dstDir, ...rel.split('/')), { force: true });
        removed.push(rel);
      }
    }
  }

  return { adapterId, targetKind, dstDir, count: canonFiles.length, written, removed, drift, missing, stale };
}

function findCustomCanonCollisions(root, canonDir) {
  const canonSet = new Set(listCanonFiles(canonDir));
  const customRoot = path.join(root, 'project', 'extensions', 'custom');
  if (!fs.existsSync(customRoot)) return [];
  const hits = [];
  let extDirs = [];
  try { extDirs = fs.readdirSync(customRoot, { withFileTypes: true }); } catch { return []; }
  for (const entry of extDirs) {
    if (!entry.isDirectory()) continue;
    for (const sub of ['agents', path.join('engine', 'agents')]) {
      const agentsDir = path.join(customRoot, entry.name, sub);
      if (!fs.existsSync(agentsDir)) continue;
      for (const rel of walkMd(agentsDir)) {
        if (canonSet.has(rel)) {
          hits.push({
            ext: entry.name,
            rel,
            file: path.relative(root, path.join(agentsDir, ...rel.split('/'))).split(path.sep).join('/'),
          });
        }
      }
    }
  }
  return hits.sort((a, b) => a.file.localeCompare(b.file));
}

function resolveActiveEngine(root) {
  const candidates = [
    path.join(root, '.forma', 'scripts', 'active-engine.cjs'),
    path.resolve(__dirname, '..', 'scripts', 'active-engine.cjs'),
    path.join(root, '.forma', 'protocol', 'skills', 'forma', 'core', 'scripts', 'active-engine.cjs'),
  ];
  for (const candidate of candidates) {
    if (!fs.existsSync(candidate)) continue;
    try {
      const mod = require(candidate);
      if (mod && typeof mod.readActiveEngine === 'function') {
        const resolved = String(mod.readActiveEngine(root) || '').trim().toLowerCase();
        if (resolved) return resolved;
      }
    } catch {
      // Fall through to next candidate or env fallback.
    }
  }
  return String(process.env.FORMA_ENGINE || 'claude').trim().toLowerCase() || 'claude';
}

function parseArgs(argv) {
  const opts = {
    mode: 'check',
    adapter: 'all',
    adapterExplicit: false,
    target: null,
    targetExplicit: false,
    activeOnly: false,
    root: null,
    canon: null,
    printPaths: false,
    checkCustom: false,
    selfTest: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--check') opts.mode = 'check';
    else if (a === '--apply') opts.mode = 'apply';
    else if (a === '--active-only') opts.activeOnly = true;
    else if (a === '--print-paths') opts.printPaths = true;
    else if (a === '--check-custom') opts.checkCustom = true;
    else if (a === '--self-test') opts.selfTest = true;
    else if (a === '--adapter' && argv[i + 1]) { opts.adapter = argv[++i]; opts.adapterExplicit = true; }
    else if (a === '--target' && argv[i + 1]) { opts.target = argv[++i]; opts.targetExplicit = true; }
    else if (a === '--root' && argv[i + 1]) opts.root = path.resolve(argv[++i]);
    else if (a === '--canon' && argv[i + 1]) opts.canon = path.resolve(argv[++i]);
    else if (a === '--help' || a === '-h') opts.help = true;
    else throw new Error(`Unknown argument: ${a}`);
  }
  return opts;
}

function runSelfTest() {
  const assert = require('node:assert/strict');
  const tmpBase = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
    ? process.env.FORMA_TEST_TMP
    : os.tmpdir();
  const tmp = fs.mkdtempSync(path.join(tmpBase, 'gen-adapter-roles-'));
  try {
    const canon = path.join(tmp, 'canon');
    fs.mkdirSync(path.join(canon, 'on-demand'), { recursive: true });
    fs.mkdirSync(path.join(canon, 'run'), { recursive: true });

    fs.writeFileSync(path.join(canon, 'broker.md'), [
      '---',
      'name: broker',
      'description: Broker helper',
      'model: claude-haiku-5-5',
      'effort: low',
      'tools: Read, Bash',
      'omitClaudeMd: true',
      'uses: caveman',
      '---',
      '',
      '# `broker`',
      '',
      '5. **Present key, dead service** — fixture trigger preserved.',
      '<!-- moved-from-law: marker -->',
      '',
    ].join('\n'));
    fs.writeFileSync(path.join(canon, 'intent.md'), [
      '---',
      'name: intent',
      'description: Intent node',
      'model: claude-sonnet-5-5',
      'effort: medium',
      'tools: Read, mcp__chrome-devtools__new_page, Bash(node .forma/board/new-card.cjs *)',
      'uses: forma-grill-with-ui, human-register, kinship, caveman',
      '---',
      '',
      '# `Intent`',
      '',
      'See `.claude/agents/on-demand/route-choice.md`.',
      'A push is reported by the remote\'s verdict.',
      '',
    ].join('\n'));
    fs.writeFileSync(path.join(canon, 'on-demand', 'route-choice.md'), 'Tag: `claude-code:`\n');
    fs.writeFileSync(path.join(canon, 'run', 'run-script.md'), [
      '---',
      'name: run-script',
      'description: Runs scripts',
      'model: claude-haiku-5-5',
      'effort: low',
      'tools: Read, Bash',
      'uses: caveman',
      '---',
      '',
      '# `run-script`',
      '',
    ].join('\n'));

    const proj = path.join(tmp, 'proj');
    fs.mkdirSync(path.join(proj, '.forma', 'protocol', 'skills', 'forma', 'adapters', 'gemini', 'agents', 'run'), { recursive: true });
    // Seed a leaked product profile to verify protocol pruning.
    fs.writeFileSync(path.join(proj, '.forma', 'protocol', 'skills', 'forma', 'adapters', 'gemini', 'agents', 'run', 'run-product-leak.md'), '---\nname: run-product-leak\n---\n');

    const res = generateForAdapter({ root: proj, canonDir: canon, adapterId: 'gemini', targetKind: 'protocol', apply: true });
    assert.equal(res.missing.length, 4);
    assert.equal(res.stale.includes('run/run-product-leak.md'), true);
    assert.equal(res.removed.includes('run/run-product-leak.md'), true);

    const gBroker = fs.readFileSync(path.join(res.dstDir, 'broker.md'), 'utf8');
    assert.match(gBroker, /^model: gemini-flash-lite$/m);
    assert.match(gBroker, /^tools: Read, run_command$/m);
    assert.match(gBroker, /^omitClaudeMd: true$/m);
    assert.match(gBroker, /^skills: caveman$/m);
    assert.match(gBroker, /^# `broker` \(Gemini Engine\)$/m);
    assert.match(gBroker, /Present key, dead service/);

    const gIntent = fs.readFileSync(path.join(res.dstDir, 'intent.md'), 'utf8');
    assert.match(gIntent, /^tools: Read, browser_subagent, run_command$/m);
    assert.match(gIntent, /^skills: human-register, kinship, caveman$/m);
    assert.match(gIntent, /^# `Intent` \(Gemini Engine\)$/m);
    assert.match(gIntent, /`agents\/on-demand\/route-choice\.md`/);

    const gRoute = fs.readFileSync(path.join(res.dstDir, 'on-demand', 'route-choice.md'), 'utf8');
    assert.match(gRoute, /gemini:/);

    // Idempotent check after apply.
    const chk = generateForAdapter({ root: proj, canonDir: canon, adapterId: 'gemini', targetKind: 'protocol', check: true });
    assert.equal(chk.drift.length, 0);
    assert.equal(chk.missing.length, 0);
    assert.equal(chk.stale.length, 0);

    // DSH launchable suffix + ZCode tool map checks.
    const dshRes = generateForAdapter({ root: proj, canonDir: canon, adapterId: 'dsh', targetKind: 'protocol', apply: true });
    const dBroker = fs.readFileSync(path.join(dshRes.dstDir, 'broker.md'), 'utf8');
    assert.match(dBroker, /^model: opencode-go\/deepseek-v4\.1-flash\$low$/m);
    assert.match(dBroker, /^# `broker` \(DSH Engine\)$/m);

    const zRes = generateForAdapter({ root: proj, canonDir: canon, adapterId: 'zcode', targetKind: 'protocol', apply: true });
    const zIntent = fs.readFileSync(path.join(zRes.dstDir, 'intent.md'), 'utf8');
    assert.match(zIntent, /^tools: Read, mcp_browser, Bash\(node \.forma\/board\/new-card\.cjs \*\)$/m);

    // OpenCode host schema: tools must be an object map, not a string.
    const oRes = generateForAdapter({ root: proj, canonDir: canon, adapterId: 'opencode', targetKind: 'protocol', apply: true });
    const oIntent = fs.readFileSync(path.join(oRes.dstDir, 'intent.md'), 'utf8');
    assert.match(oIntent, /^tools:\n  read: true\n  chrome-devtools: true\n  bash: true$/m);
    assert.doesNotMatch(oIntent, /^tools: \S/m);

    // Drift detection.
    fs.writeFileSync(path.join(res.dstDir, 'broker.md'), gBroker.replace('fixture trigger', 'MUTATED'));
    const chkDrift = generateForAdapter({ root: proj, canonDir: canon, adapterId: 'gemini', targetKind: 'protocol', check: true });
    assert.deepEqual(chkDrift.drift, ['broker.md']);

    // Custom vs canon filename collision detection.
    assert.equal(findCustomCanonCollisions(proj, canon).length, 0);
    const colDir = path.join(proj, 'project', 'extensions', 'custom', 'claude', 'agents', 'run');
    fs.mkdirSync(colDir, { recursive: true });
    fs.writeFileSync(path.join(colDir, 'run-script.md'), '---\nname: run-script\n---\n');
    const cols = findCustomCanonCollisions(proj, canon);
    assert.equal(cols.length, 1);
    assert.equal(cols[0].rel, 'run/run-script.md');

    // --active-only: FORMA_ENGINE=gemini writes only .agents/plugins/forma/agents/ in project root.
    const prevEngine = process.env.FORMA_ENGINE;
    try {
      const lazyGemini = path.join(tmp, 'lazy-gemini');
      fs.mkdirSync(lazyGemini, { recursive: true });
      fs.writeFileSync(path.join(lazyGemini, 'AGENTS.md'), '# test\n');
      process.env.FORMA_ENGINE = 'gemini';
      const rcGem = run({ mode: 'apply', activeOnly: true, root: lazyGemini, canon });
      assert.equal(rcGem, 0);
      assert.equal(fs.existsSync(path.join(lazyGemini, '.agents', 'plugins', 'forma', 'agents', 'intent.md')), true);
      for (const nonActive of ['.claude', '.zcode', '.dsh', '.qoder', '.opencode', '.codex']) {
        assert.equal(fs.existsSync(path.join(lazyGemini, nonActive)), false, `${nonActive} must not be created`);
      }

      // --active-only: non-ADAPTER_SPECS engine (kimi) skips cleanly with exit 0 and 0 files written.
      for (const skipEngine of ['kimi']) {
        const lazySkip = path.join(tmp, `lazy-${skipEngine}`);
        fs.mkdirSync(lazySkip, { recursive: true });
        fs.writeFileSync(path.join(lazySkip, 'AGENTS.md'), '# test\n');
        process.env.FORMA_ENGINE = skipEngine;
        const rcSkip = run({ mode: 'apply', activeOnly: true, root: lazySkip, canon });
        assert.equal(rcSkip, 0);
        assert.deepEqual(fs.readdirSync(lazySkip), ['AGENTS.md']);
      }
    } finally {
      if (prevEngine === undefined) delete process.env.FORMA_ENGINE;
      else process.env.FORMA_ENGINE = prevEngine;
    }

    console.log('gen-adapter-roles --self-test: OK (all assertions passed)');
    return 0;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function run(rawOpts = {}) {
  const opts = {
    mode: 'check',
    adapter: 'all',
    adapterExplicit: false,
    target: null,
    targetExplicit: false,
    activeOnly: false,
    root: null,
    canon: null,
    printPaths: false,
    checkCustom: false,
    selfTest: false,
    help: false,
    ...rawOpts,
  };
  if (opts.help) {
    console.log('Usage: node gen-adapter-roles.cjs [--check|--apply|--check-custom] [--adapter <id|all>] [--target <protocol|project|both>] [--active-only] [--print-paths] [--root <dir>] [--canon <dir>] [--self-test]');
    return 0;
  }
  if (opts.selfTest) {
    return runSelfTest();
  }
  const root = opts.root || findProjectRoot(process.cwd());
  const canonDir = opts.canon || defaultCanonDir(root);
  if (!fs.existsSync(canonDir)) {
    console.error('gen-adapter-roles: missing canon dir:', canonDir);
    return 2;
  }
  if (opts.checkCustom) {
    const cols = findCustomCanonCollisions(root, canonDir);
    if (cols.length) {
      console.error(`FAIL custom-canon-collisions: ${cols.length} file(s) shadow agents-canon`);
      for (const c of cols) console.error(`  collision: ${c.file} (shadows ${c.rel})`);
      return 1;
    }
    console.log('OK   custom-canon-collisions: 0 collision(s)');
    return 0;
  }
  let adapterIds;
  if (opts.activeOnly && (!opts.adapter || opts.adapter === 'all')) {
    const activeEngineId = resolveActiveEngine(root);
    if (!ADAPTER_SPECS[activeEngineId]) {
      console.log(`gen-adapter-roles: active-only: engine "${activeEngineId}" uses no generated role zone (skipped)`);
      return 0;
    }
    adapterIds = [activeEngineId];
  } else {
    adapterIds = opts.adapter === 'all'
      ? Object.keys(ADAPTER_SPECS)
      : String(opts.adapter).split(',').map((s) => s.trim()).filter(Boolean);
  }
  for (const id of adapterIds) {
    if (!ADAPTER_SPECS[id]) {
      console.error('gen-adapter-roles: unknown adapter:', id);
      return 2;
    }
  }
  const targetSetting = opts.target || (opts.activeOnly ? 'project' : 'protocol');
  const targets = targetSetting === 'both' ? ['protocol', 'project'] : [targetSetting];
  if (targets.some((t) => t !== 'protocol' && t !== 'project')) {
    console.error('gen-adapter-roles: invalid --target:', targetSetting);
    return 2;
  }

  let problems = 0;
  for (const targetKind of targets) {
    for (const adapterId of adapterIds) {
      const res = generateForAdapter({
        root,
        canonDir,
        adapterId,
        targetKind,
        check: opts.mode === 'check' && !opts.printPaths,
        apply: opts.mode === 'apply' && !opts.printPaths,
        printPaths: opts.printPaths,
      });
      if (opts.printPaths) {
        for (const p of res.paths) console.log(p);
        continue;
      }
      const issues = res.missing.length + res.drift.length + res.stale.length;
      if (opts.mode === 'check') {
        if (issues > 0) {
          problems += issues;
          console.error(`FAIL ${targetKind}/${adapterId}: ${res.missing.length} missing, ${res.drift.length} drift, ${res.stale.length} stale`);
          for (const m of res.missing) console.error(`  missing: ${m}`);
          for (const d of res.drift) console.error(`  drift:   ${d}`);
          for (const s of res.stale) console.error(`  stale:   ${s}`);
        } else {
          console.log(`OK   ${targetKind}/${adapterId}: ${res.count} file(s) synced`);
        }
      } else {
        console.log(`APPLY ${targetKind}/${adapterId}: ${res.written.length} written, ${res.removed.length} removed (${res.count} canon files)`);
      }
    }
  }
  return problems > 0 ? 1 : 0;
}

function main(argv) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (e) {
    console.error('gen-adapter-roles:', e.message);
    return 2;
  }
  return run(opts);
}

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}

module.exports = {
  ADAPTER_SPECS,
  NODES,
  HELPERS,
  ON_DEMAND_EXCLUDE,
  findProjectRoot,
  defaultCanonDir,
  resolveActiveEngine,
  parseArgs,
  splitFrontmatter,
  listCanonFiles,
  renderFile,
  generateForAdapter,
  findCustomCanonCollisions,
  loadNodeModelsForAdapter,
  loadHelperModelsForAdapter,
  mapToolsValue,
  transformBody,
  isProjectRoleText,
  run,
  main,
};
