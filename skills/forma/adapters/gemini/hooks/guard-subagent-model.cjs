#!/usr/bin/env node
'use strict';

/**
 * guard-subagent-model.cjs - Constructive PreToolUse guard for invoke_subagent.
 *
 * Priority 1 (task override): if Prompt mentions a card ID (card-NNN) and the
 * card file in .devtool/features/card-NNN*.md explicitly declares a non-empty,
 * non-inherit model under "## Kit -> - Model:", allow only that exact model.
 *
 * Priority 2 (active_preset): if no card override is present, enforce
 * harness_presets.<activeEngine>.active_preset from project/config/models.json,
 * resolving <activeEngine> via .forma/scripts/active-engine.cjs (fail-open).
 *
 * Clean zone: strictly ASCII (prohibition 19), zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');

const EXEMPT_TYPES = new Set([
  'browser',
  'image-generator',
  'image_generator',
]);

const HELPER_TYPES = new Set([
  'plumb',
  'broker',
  'archivist',
  'asset-describer',
  'describer',
  'executor',
]);

function normalizeModel(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function mapTypeToNode(typeName) {
  const key = String(typeName || '').trim().toLowerCase();
  if (!key) return null;
  if (EXEMPT_TYPES.has(key)) return { kind: 'exempt', name: key };
  if (HELPER_TYPES.has(key)) return { kind: 'helper', name: key };
  if (key === 'spec' || key.startsWith('spec-') || key.startsWith('spec_')) {
    return { kind: 'node', name: 'Spec' };
  }
  if (key === 'kit' || key.startsWith('kit-') || key.startsWith('kit_')) {
    return { kind: 'node', name: 'Kit' };
  }
  if (key === 'core' || key.startsWith('core-') || key.startsWith('core_')) {
    return { kind: 'node', name: 'Core' };
  }
  if (key === 'run' || key.startsWith('run-') || key.startsWith('run_')) {
    return { kind: 'node', name: 'Run' };
  }
  return null;
}

function candidateRoots(payload) {
  const roots = [];
  if (payload && typeof payload === 'object') {
    if (payload.cwd) roots.push(payload.cwd);
    if (payload.workspaceRoot) roots.push(payload.workspaceRoot);
    if (payload.workspace_root) roots.push(payload.workspace_root);
  }
  roots.push(process.cwd());
  roots.push(path.resolve(__dirname, '../..'));
  return roots;
}

function resolveModelsPath(payload) {
  for (const root of candidateRoots(payload)) {
    const candidate = path.resolve(root, 'project', 'config', 'models.json');
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function resolveProjectRoot(payload, modelsPath) {
  if (modelsPath) {
    return path.resolve(path.dirname(modelsPath), '../..');
  }
  const roots = candidateRoots(payload);
  return roots[0] || process.cwd();
}

function resolveActiveEngine(projectRoot) {
  const candidates = [
    path.resolve(projectRoot, '.forma', 'scripts', 'active-engine.cjs'),
    path.resolve(__dirname, '../../.forma/scripts/active-engine.cjs'),
  ];
  for (const helperPath of candidates) {
    if (fs.existsSync(helperPath)) {
      try {
        const mod = require(helperPath);
        if (mod && typeof mod.readActiveEngine === 'function') {
          return mod.readActiveEngine(projectRoot);
        }
      } catch {
        // Fail-open to fallback.
      }
    }
  }
  return String(process.env.FORMA_ENGINE || 'gemini').trim().toLowerCase() || 'gemini';
}

function loadEnginePreset(modelsPath, engineId) {
  if (!modelsPath || !fs.existsSync(modelsPath)) return null;
  let data;
  try {
    data = JSON.parse(fs.readFileSync(modelsPath, 'utf8'));
  } catch {
    return null;
  }
  const presetsRoot = data && data.harness_presets;
  if (!presetsRoot || typeof presetsRoot !== 'object') return null;
  const engKey = String(engineId || 'gemini').trim().toLowerCase();
  const entry = presetsRoot[engKey] || presetsRoot.gemini;
  if (!entry || !entry.presets || typeof entry.presets !== 'object') return null;
  const activeKey = entry.active_preset || 'default';
  const preset = entry.presets[activeKey];
  if (!preset || typeof preset !== 'object') return null;
  return {
    engine: presetsRoot[engKey] ? engKey : 'gemini',
    activePreset: activeKey,
    label: preset.label || activeKey,
    nodes: preset.nodes || {},
    helpers: preset.helpers || {},
  };
}

function loadGeminiPreset(modelsPath) {
  return loadEnginePreset(modelsPath, 'gemini');
}

function extractCardIdFromPrompt(promptText) {
  const m = String(promptText || '').match(/\b(card-\d+)\b/i);
  return m ? m[1].toLowerCase() : null;
}

function readCardKitModel(projectRoot, cardId) {
  if (!projectRoot || !cardId) return null;
  const boardDir = path.resolve(projectRoot, '.devtool', 'features');
  if (!fs.existsSync(boardDir)) return null;
  let entries;
  try {
    entries = fs.readdirSync(boardDir);
  } catch {
    return null;
  }
  const prefix = cardId.toLowerCase();
  const fileName = entries.find((f) => {
    const lower = f.toLowerCase();
    return lower.endsWith('.md') && (lower === prefix + '.md' || lower.startsWith(prefix + '-'));
  });
  if (!fileName) return null;

  let text;
  try {
    text = fs.readFileSync(path.resolve(boardDir, fileName), 'utf8');
  } catch {
    return null;
  }

  const lines = text.split(/\r?\n/);
  let inKit = false;
  for (const line of lines) {
    if (/^##\s+Kit\b/i.test(line)) {
      inKit = true;
      continue;
    }
    if (inKit && /^##\s+/.test(line)) {
      break;
    }
    if (inKit) {
      const mm = line.match(/^\s*-\s*Model\s*:\s*(.+?)\s*$/i);
      if (mm) {
        const val = String(mm[1] || '').trim().replace(/^`|`$/g, '').trim();
        const norm = normalizeModel(val);
        if (!norm || norm === 'inherit') return null;
        return val;
      }
    }
  }
  return null;
}

function extractToolInfo(payload) {
  if (!payload || typeof payload !== 'object') {
    return { toolName: '', toolInput: {} };
  }
  const toolName = String(
    payload.toolName ||
    payload.tool_name ||
    payload.name ||
    (payload.tool && payload.tool.name) ||
    ''
  ).trim();
  const toolInput =
    payload.toolInput ||
    payload.tool_input ||
    payload.input ||
    payload.arguments ||
    payload.params ||
    (payload.tool && payload.tool.input) ||
    {};
  return { toolName, toolInput: toolInput && typeof toolInput === 'object' ? toolInput : {} };
}

function checkSubagentModel(payload, opts) {
  const options = opts || {};
  const { toolName, toolInput } = extractToolInfo(payload);

  if (toolName && toolName !== 'invoke_subagent') {
    return { decision: 'allow' };
  }

  const typeName = toolInput.TypeName || toolInput.typeName || toolInput.type_name || toolInput.subagent_type || '';
  const mapped = mapTypeToNode(typeName);
  if (!mapped || mapped.kind === 'exempt' || mapped.kind === 'helper') {
    return { decision: 'allow' };
  }

  const modelsPath = options.modelsPath !== undefined
    ? options.modelsPath
    : resolveModelsPath(payload);
  const projectRoot = options.projectRoot !== undefined
    ? options.projectRoot
    : resolveProjectRoot(payload, modelsPath);

  const rawModel = toolInput.Model !== undefined ? toolInput.Model : toolInput.model;
  const actual = String(rawModel || '').trim();
  const actualNorm = normalizeModel(actual);

  // Priority 1: explicit task override from ## Kit -> - Model: in mentioned card-NNN.
  const promptText = toolInput.Prompt || toolInput.prompt || '';
  const cardId = extractCardIdFromPrompt(promptText);
  if (cardId) {
    const overrideModel = readCardKitModel(projectRoot, cardId);
    if (overrideModel) {
      const overrideNorm = normalizeModel(overrideModel);
      if (!actualNorm || actualNorm === 'inherit') {
        return {
          decision: 'deny',
          reason:
            'Blocked invoke_subagent for ' + mapped.name +
            ': Model "' + (actual || '<empty>') + '" is not allowed. ' +
            'Task override in ' + cardId + ' requires "' + overrideModel + '".',
        };
      }
      if (actualNorm !== overrideNorm) {
        return {
          decision: 'deny',
          reason:
            'Blocked invoke_subagent for ' + mapped.name +
            ': Model "' + actual + '" does not match task override in ' +
            cardId + '. Required model: "' + overrideModel + '".',
        };
      }
      return { decision: 'allow' };
    }
  }

  // Priority 2: active_preset for active engine.
  const engineId = options.engineId !== undefined
    ? options.engineId
    : resolveActiveEngine(projectRoot);
  const preset = options.preset !== undefined
    ? options.preset
    : loadEnginePreset(modelsPath, engineId);

  if (!preset) {
    return { decision: 'allow' };
  }

  const expected = preset.nodes && preset.nodes[mapped.name];
  if (!expected || typeof expected !== 'string') {
    return { decision: 'allow' };
  }

  const expectedNorm = normalizeModel(expected);

  if (!actualNorm || actualNorm === 'inherit') {
    return {
      decision: 'deny',
      reason:
        'Blocked invoke_subagent for ' + mapped.name +
        ': Model "' + (actual || '<empty>') + '" is not allowed. ' +
        'Active preset "' + preset.activePreset + '" requires "' + expected + '".',
    };
  }

  if (actualNorm !== expectedNorm) {
    return {
      decision: 'deny',
      reason:
        'Blocked invoke_subagent for ' + mapped.name +
        ': Model "' + actual + '" does not match active preset "' +
        preset.activePreset + '". Required model: "' + expected + '".',
    };
  }

  return { decision: 'allow' };
}

function main() {
  let raw = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => { raw += chunk; });
  process.stdin.on('end', () => {
    let result = { decision: 'allow' };
    try {
      const payload = raw.trim() ? JSON.parse(raw) : {};
      result = checkSubagentModel(payload);
    } catch {
      result = { decision: 'allow' };
    }
    process.stdout.write(JSON.stringify(result) + '\n');
    process.exit(0);
  });
}

module.exports = {
  checkSubagentModel,
  mapTypeToNode,
  loadEnginePreset,
  loadGeminiPreset,
  extractCardIdFromPrompt,
  readCardKitModel,
  normalizeModel,
  resolveModelsPath,
  resolveActiveEngine,
};

if (require.main === module) {
  main();
}
