#!/usr/bin/env node
'use strict';

/**
 * check-model-heterogeneity.cjs - constructive gate for model heterogeneity and
 * PROJECT.md <-> models.json node-defaults synchronization.
 *
 * Usage:
 *   node .forma/scripts/check-model-heterogeneity.cjs --check [--engine <id|all>] [--require-cross-arbiter] [--all-presets] [--root <dir>] [--json]
 *   node .forma/scripts/check-model-heterogeneity.cjs --self-test
 *
 * Exit codes:
 *   0 - checks pass (or self-test passes)
 *   1 - heterogeneity violation, PROJECT.md drift, or self-test failure
 *   2 - invalid CLI usage or unreadable models.json
 *
 * Clean zone: strict 7-bit ASCII (prohibition 19), zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');

const CANONICAL_NODES = ['Intent', 'Spec', 'Kit', 'Run', 'Core'];
const VALID_FAMILIES = [
  'gemini',
  'claude',
  'deepseek',
  'qwen',
  'glm',
  'gpt-codex',
  'subq',
  'jev',
  'muse',
  'other',
];

function defaultRoot() {
  if (path.basename(__dirname) === 'scripts' && path.basename(path.dirname(__dirname)) === '.forma') {
    return path.resolve(__dirname, '..', '..');
  }
  let dir = __dirname;
  for (;;) {
    if (fs.existsSync(path.join(dir, 'project', 'config', 'models.json'))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return process.cwd();
    dir = parent;
  }
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isAdapterPointer(raw) {
  const s = String(raw == null ? '' : raw).trim();
  if (!s) return true;
  if (/^##/.test(s)) return true;
  if (/->/.test(s)) return true;
  if (/forma-adapter\.cjs/i.test(s)) return true;
  if (/^(?:\.\.?[\\/]|\/|\.[a-z0-9_-]+[\\/])/i.test(s)) return true;
  return false;
}

function stripEffort(raw) {
  let s = String(raw == null ? '' : raw).trim();
  s = s.replace(/\s*\((?:low|medium|high|max)\)\s*$/i, '');
  s = s.replace(/\$[a-z]+\s*$/i, '');
  s = s.replace(/,?\s*\beffort\s+[a-z]+\b.*$/i, '');
  return s.trim();
}

function classifyFamily(address) {
  if (isAdapterPointer(address)) return 'other';
  const s = stripEffort(address).toLowerCase();
  if (!s) return 'other';
  if (/\b(?:gemini|helium|neon|hydrogen|carbon)\b/.test(s) || /^google\/gemini/.test(s)) return 'gemini';
  if (/\b(?:claude|haiku|sonnet|opus)\b/.test(s)) return 'claude';
  if (/\bdeepseek\b/.test(s)) return 'deepseek';
  if (/\bqwen\b/.test(s)) return 'qwen';
  if (/\b(?:glm|z-ai|zai)\b/.test(s)) return 'glm';
  if (/\b(?:gpt|codex|oai)\b|\bo[134]-/.test(s)) return 'gpt-codex';
  if (/\bsubq\b/.test(s)) return 'subq';
  if (/\b(?:jev|typesafe)\b/.test(s)) return 'jev';
  if (/\bmuse\b/.test(s)) return 'muse';
  return 'other';
}

function extractBaseModel(raw) {
  if (isAdapterPointer(raw)) return '';
  let s = stripEffort(raw).toLowerCase();
  if (!s) return '';
  // Strip provider prefix (e.g. "openrouter/qwen/qwen3.7-flash" -> "qwen3.7-flash",
  // "opencode-go/deepseek-v4.1-flash" -> "deepseek-v4.1-flash", "subq:subq-snap-1.3" -> "subq-snap-1.3").
  if (s.includes('/')) {
    const parts = s.split('/').filter(Boolean);
    s = parts[parts.length - 1] || s;
  } else if (s.includes(':')) {
    const parts = s.split(':').filter(Boolean);
    s = parts[parts.length - 1] || s;
  }
  return s.replace(/\s+/g, ' ').trim();
}

function extractCellModel(cellText) {
  const raw = String(cellText == null ? '' : cellText).trim();
  if (!raw) return '';
  const ticked = /`([^`]+)`/.exec(raw);
  const token = ticked ? ticked[1].trim() : raw;
  return extractBaseModel(token);
}

function readJsonSafe(filePath) {
  let raw;
  try {
    raw = fs.readFileSync(filePath, 'utf8');
  } catch (err) {
    return { ok: false, error: 'unreadable file: ' + filePath + ' (' + (err && err.code ? err.code : 'ERR') + ')' };
  }
  try {
    return { ok: true, data: JSON.parse(raw) };
  } catch (err) {
    return { ok: false, error: 'invalid JSON in ' + filePath + ': ' + (err && err.message ? err.message : 'parse error') };
  }
}

function checkModelsHeterogeneity(options) {
  const opts = options || {};
  const root = opts.root ? path.resolve(opts.root) : defaultRoot();
  const modelsPath = opts.modelsPath
    ? path.resolve(opts.modelsPath)
    : path.join(root, 'project', 'config', 'models.json');
  const engineFilter = opts.engine && opts.engine !== 'all' ? String(opts.engine).trim().toLowerCase() : null;
  const requireCrossArbiter = Boolean(opts.requireCrossArbiter);
  const allPresets = Boolean(opts.allPresets);

  const parsed = readJsonSafe(modelsPath);
  if (!parsed.ok) {
    return {
      ok: false,
      error: parsed.error,
      modelsPath,
      requireCrossArbiter,
      engines: [],
      violations: [{ code: 'UNREADABLE_MODELS_JSON', message: parsed.error }],
    };
  }

  const harnessPresets = isPlainObject(parsed.data && parsed.data.harness_presets)
    ? parsed.data.harness_presets
    : null;
  if (!harnessPresets) {
    const msg = 'harness_presets missing in ' + modelsPath;
    return {
      ok: false,
      error: msg,
      modelsPath,
      requireCrossArbiter,
      engines: [],
      violations: [{ code: 'MISSING_HARNESS_PRESETS', message: msg }],
    };
  }

  const engineIds = Object.keys(harnessPresets);
  if (engineFilter && !Object.prototype.hasOwnProperty.call(harnessPresets, engineFilter)) {
    const msg = 'engine "' + engineFilter + '" not found in harness_presets';
    return {
      ok: false,
      error: msg,
      modelsPath,
      requireCrossArbiter,
      engines: [],
      violations: [{ code: 'UNKNOWN_ENGINE', engine: engineFilter, message: msg }],
    };
  }

  const targetEngines = engineFilter ? [engineFilter] : engineIds;
  const engines = [];
  const violations = [];

  for (const engId of targetEngines) {
    const block = harnessPresets[engId];
    if (!isPlainObject(block)) {
      violations.push({ code: 'INVALID_ENGINE_BLOCK', engine: engId, message: 'harness_presets.' + engId + ' is not an object' });
      continue;
    }
    const activePreset = typeof block.active_preset === 'string' && block.active_preset.trim()
      ? block.active_preset.trim()
      : 'default';
    const presetsMap = isPlainObject(block.presets) ? block.presets : {};
    const presetNames = allPresets ? Object.keys(presetsMap) : [activePreset];

    const presetReports = [];
    for (const presetName of presetNames) {
      const presetObj = presetsMap[presetName];
      if (!isPlainObject(presetObj)) {
        violations.push({
          code: 'MISSING_PRESET',
          engine: engId,
          preset: presetName,
          message: 'harness_presets.' + engId + '.presets.' + presetName + ' is missing',
        });
        continue;
      }

      const nodes = isPlainObject(presetObj.nodes) ? presetObj.nodes : {};
      const helpers = isPlainObject(presetObj.helpers) ? presetObj.helpers : {};
      const runModel = typeof nodes.Run === 'string' ? nodes.Run : null;
      const coreModel = typeof nodes.Core === 'string' ? nodes.Core : null;
      const arbiterModel = typeof helpers.Arbiter === 'string' ? helpers.Arbiter : null;

      const runFamily = classifyFamily(runModel);
      const coreFamily = classifyFamily(coreModel);
      const arbiterFamily = arbiterModel ? classifyFamily(arbiterModel) : null;

      const isCustomPointer = presetName === 'custom' || isAdapterPointer(runModel);
      const nodeHomogeneous = Boolean(runFamily !== 'other' && coreFamily !== 'other' && runFamily === coreFamily);
      const crossFamilyArbiter = Boolean(
        arbiterModel
        && arbiterFamily
        && arbiterFamily !== 'other'
        && (runFamily === 'other' || arbiterFamily !== runFamily)
      );
      const compensated = Boolean(nodeHomogeneous && crossFamilyArbiter);

      if (requireCrossArbiter) {
        if (!arbiterModel || !arbiterModel.trim() || arbiterFamily === 'other') {
          violations.push({
            code: 'MISSING_ARBITER',
            engine: engId,
            preset: presetName,
            runModel,
            runFamily,
            arbiterModel,
            arbiterFamily,
            message: engId + '.' + presetName + ': helpers.Arbiter is missing or unclassifiable',
          });
        } else if (runFamily !== 'other' && arbiterFamily === runFamily) {
          violations.push({
            code: 'SAME_FAMILY_ARBITER',
            engine: engId,
            preset: presetName,
            runModel,
            runFamily,
            arbiterModel,
            arbiterFamily,
            message: engId + '.' + presetName + ': helpers.Arbiter (' + arbiterModel + ', family=' + arbiterFamily
              + ') shares family with nodes.Run (' + runModel + ', family=' + runFamily + ')',
          });
        }
      }

      presetReports.push({
        preset: presetName,
        active: presetName === activePreset,
        isCustomPointer,
        runModel,
        runFamily,
        coreModel,
        coreFamily,
        arbiterModel,
        arbiterFamily,
        nodeHomogeneous,
        crossFamilyArbiter,
        compensated,
      });
    }

    const activeReport = presetReports.find((p) => p.active) || presetReports[0] || null;
    engines.push({
      engine: engId,
      activePreset,
      runModel: activeReport ? activeReport.runModel : null,
      runFamily: activeReport ? activeReport.runFamily : 'other',
      coreModel: activeReport ? activeReport.coreModel : null,
      coreFamily: activeReport ? activeReport.coreFamily : 'other',
      arbiterModel: activeReport ? activeReport.arbiterModel : null,
      arbiterFamily: activeReport ? activeReport.arbiterFamily : null,
      nodeHomogeneous: activeReport ? activeReport.nodeHomogeneous : false,
      crossFamilyArbiter: activeReport ? activeReport.crossFamilyArbiter : false,
      compensated: activeReport ? activeReport.compensated : false,
      presets: presetReports,
    });
  }

  return {
    ok: violations.length === 0,
    modelsPath,
    requireCrossArbiter,
    engines,
    violations,
  };
}

function splitMarkdownCells(line) {
  const parts = String(line || '').trim().split('|');
  if (parts.length && parts[0].trim() === '') parts.shift();
  if (parts.length && parts[parts.length - 1].trim() === '') parts.pop();
  return parts.map((c) => c.trim());
}

function parseColumnHeader(rawHeader) {
  const cleaned = String(rawHeader || '').replace(/[`*]/g, '').trim();
  const customMatch = /^([a-z0-9_-]+)\s*\(\s*custom\s*\)$/i.exec(cleaned);
  if (customMatch) {
    return { engine: customMatch[1].toLowerCase(), columnCustom: true };
  }
  return { engine: cleaned.toLowerCase(), columnCustom: false };
}

function parseProjectMdNodeDefaults(mdText) {
  const lines = String(mdText || '').split(/\r?\n/);
  const anchorIdx = lines.findIndex((l) => l.includes('<!--') && /k:\s*routes\.node_defaults\b/.test(l));
  if (anchorIdx < 0) return { found: false, columns: [], rows: {} };

  let endIdx = lines.findIndex((l, i) => i > anchorIdx && (/^#{1,6}\s/.test(l) || (/^\*\*/.test(l) && /<!--/.test(l))));
  if (endIdx < 0) endIdx = lines.length;

  let columns = null;
  let separatorSkipped = false;
  const rows = {};

  for (let i = anchorIdx + 1; i < endIdx; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed.startsWith('|')) continue;
    if (!columns) {
      const cells = splitMarkdownCells(trimmed);
      columns = cells.slice(1).map(parseColumnHeader);
      continue;
    }
    if (!separatorSkipped && /^\|\s*[-:|\s]+\|$/.test(trimmed)) {
      separatorSkipped = true;
      continue;
    }
    const cells = splitMarkdownCells(trimmed);
    const nodeName = String(cells[0] || '').replace(/[`*]/g, '').trim();
    if (!nodeName) continue;
    rows[nodeName] = {};
    for (let c = 0; c < columns.length; c++) {
      rows[nodeName][columns[c].engine] = cells[c + 1] !== undefined ? cells[c + 1] : '';
    }
  }

  return {
    found: Boolean(columns && columns.length),
    columns: columns || [],
    rows,
  };
}

function checkProjectMdNodeDefaultsSync(options) {
  const opts = options || {};
  const root = opts.root ? path.resolve(opts.root) : defaultRoot();
  const modelsPath = opts.modelsPath
    ? path.resolve(opts.modelsPath)
    : path.join(root, 'project', 'config', 'models.json');
  const projectMdPath = opts.projectMdPath
    ? path.resolve(opts.projectMdPath)
    : path.join(root, 'project', 'config', 'PROJECT.md');
  const engineFilter = opts.engine && opts.engine !== 'all' ? String(opts.engine).trim().toLowerCase() : null;

  if (!fs.existsSync(projectMdPath)) {
    return {
      ok: true,
      skipped: true,
      reason: 'PROJECT.md not found',
      projectMdPath,
      checkedEngines: [],
      drifts: [],
    };
  }

  const modelsRead = readJsonSafe(modelsPath);
  if (!modelsRead.ok) {
    return {
      ok: false,
      skipped: false,
      error: modelsRead.error,
      projectMdPath,
      checkedEngines: [],
      drifts: [{ code: 'UNREADABLE_MODELS_JSON', message: modelsRead.error }],
    };
  }

  const harnessPresets = isPlainObject(modelsRead.data && modelsRead.data.harness_presets)
    ? modelsRead.data.harness_presets
    : {};

  let mdText;
  try {
    mdText = fs.readFileSync(projectMdPath, 'utf8');
  } catch (err) {
    return {
      ok: false,
      skipped: false,
      error: 'unreadable PROJECT.md: ' + (err && err.message ? err.message : 'read error'),
      projectMdPath,
      checkedEngines: [],
      drifts: [{ code: 'UNREADABLE_PROJECT_MD', message: 'unreadable PROJECT.md' }],
    };
  }

  const table = parseProjectMdNodeDefaults(mdText);
  if (!table.found) {
    return {
      ok: true,
      skipped: true,
      reason: 'k:routes.node_defaults table not found',
      projectMdPath,
      checkedEngines: [],
      drifts: [],
    };
  }

  const checkedEngines = [];
  const drifts = [];

  for (const col of table.columns) {
    const engId = col.engine;
    if (engineFilter && engId !== engineFilter) continue;
    const block = harnessPresets[engId];
    if (!isPlainObject(block)) continue;

    const activePreset = typeof block.active_preset === 'string' && block.active_preset.trim()
      ? block.active_preset.trim()
      : 'default';

    if (activePreset === 'custom' || col.columnCustom) {
      checkedEngines.push({
        engine: engId,
        preset: activePreset,
        skipped: true,
        reason: col.columnCustom ? 'PROJECT.md column marked custom' : 'models.json active_preset is custom',
      });
      continue;
    }

    const presetObj = isPlainObject(block.presets) ? block.presets[activePreset] : null;
    const presetNodes = isPlainObject(presetObj && presetObj.nodes) ? presetObj.nodes : {};
    let comparedNodes = 0;

    for (const nodeName of CANONICAL_NODES) {
      const expectedRaw = typeof presetNodes[nodeName] === 'string' ? presetNodes[nodeName] : '';
      if (!expectedRaw || isAdapterPointer(expectedRaw)) continue;
      const expectedBase = extractBaseModel(expectedRaw);
      if (!expectedBase) continue;

      const row = table.rows[nodeName];
      const actualCell = row && typeof row[engId] === 'string' ? row[engId] : '';
      const actualBase = extractCellModel(actualCell);
      comparedNodes += 1;

      if (!actualBase) {
        drifts.push({
          code: 'MISSING_PROJECT_MD_CELL',
          engine: engId,
          preset: activePreset,
          node: nodeName,
          expectedModel: expectedBase,
          expectedRaw,
          actualModel: '',
          actualCell,
          message: engId + '.' + nodeName + ': missing model in PROJECT.md (expected ' + expectedBase + ')',
        });
      } else if (actualBase !== expectedBase) {
        drifts.push({
          code: 'PROJECT_MD_NODE_DEFAULT_DRIFT',
          engine: engId,
          preset: activePreset,
          node: nodeName,
          expectedModel: expectedBase,
          expectedRaw,
          actualModel: actualBase,
          actualCell,
          message: engId + '.' + nodeName + ': PROJECT.md "' + actualBase + '" != models.json "' + expectedBase + '"',
        });
      }
    }

    checkedEngines.push({
      engine: engId,
      preset: activePreset,
      skipped: false,
      comparedNodes,
    });
  }

  return {
    ok: drifts.length === 0,
    skipped: false,
    projectMdPath,
    modelsPath,
    checkedEngines,
    drifts,
  };
}

function parseArgs(argv) {
  const out = {
    check: false,
    selfTest: false,
    json: false,
    requireCrossArbiter: false,
    allPresets: false,
    engine: 'all',
    root: null,
    help: false,
    unknown: [],
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--check') out.check = true;
    else if (arg === '--self-test') out.selfTest = true;
    else if (arg === '--json') out.json = true;
    else if (arg === '--require-cross-arbiter') out.requireCrossArbiter = true;
    else if (arg === '--all-presets') out.allPresets = true;
    else if (arg === '--help' || arg === '-h') out.help = true;
    else if (arg === '--engine') {
      if (i + 1 >= argv.length) { out.unknown.push(arg); continue; }
      out.engine = argv[++i];
    } else if (arg === '--root') {
      if (i + 1 >= argv.length) { out.unknown.push(arg); continue; }
      out.root = argv[++i];
    } else {
      out.unknown.push(arg);
    }
  }
  return out;
}

function runCheck(opts) {
  const het = checkModelsHeterogeneity(opts);
  const sync = checkProjectMdNodeDefaultsSync(opts);
  const ok = Boolean(het.ok && sync.ok);
  return {
    ok,
    heterogeneity: het,
    projectMdSync: sync,
  };
}

function formatTextReport(result) {
  const lines = [];
  const het = result.heterogeneity;
  const sync = result.projectMdSync;

  for (const eng of het.engines) {
    lines.push(
      'engine=' + eng.engine
      + ' preset=' + eng.activePreset
      + ' run=' + eng.runFamily
      + ' core=' + eng.coreFamily
      + ' arbiter=' + (eng.arbiterFamily || 'none')
      + ' nodeHomogeneous=' + String(eng.nodeHomogeneous)
      + ' crossFamilyArbiter=' + String(eng.crossFamilyArbiter)
      + ' compensated=' + String(eng.compensated)
    );
  }
  for (const v of het.violations) {
    lines.push('VIOLATION [' + v.code + ']: ' + v.message);
  }
  if (sync.skipped) {
    lines.push('project-md-sync: skipped (' + sync.reason + ')');
  } else {
    lines.push('project-md-sync: checked=' + sync.checkedEngines.map((e) => e.engine).join(',') + ' drifts=' + sync.drifts.length);
  }
  for (const d of sync.drifts) {
    lines.push('DRIFT [' + d.code + ']: ' + d.message);
  }
  lines.push('check-model-heterogeneity: ' + (result.ok ? 'PASS' : 'FAIL'));
  return lines.join('\n') + '\n';
}

function writeFixtureProject(dir, modelsObj, projectMdText) {
  const cfgDir = path.join(dir, 'project', 'config');
  fs.mkdirSync(cfgDir, { recursive: true });
  fs.writeFileSync(path.join(cfgDir, 'models.json'), JSON.stringify(modelsObj, null, 2) + '\n', 'utf8');
  if (projectMdText !== null && projectMdText !== undefined) {
    fs.writeFileSync(path.join(cfgDir, 'PROJECT.md'), projectMdText, 'utf8');
  }
}

function runCliSelfTest(tmpDir, args) {
  return spawnSync(process.execPath, [__filename].concat(args), {
    cwd: tmpDir,
    encoding: 'utf8',
    windowsHide: true,
  });
}

function runSelfTest() {
  const tmpBase = process.env.FORMA_TEST_TMP || os.tmpdir();
  fs.mkdirSync(tmpBase, { recursive: true });
  const rootTmp = fs.mkdtempSync(path.join(tmpBase, 'forma-model-het-'));

  try {
    // (a) Green heterogeneous config + synced PROJECT.md
    const greenDir = path.join(rootTmp, 'green');
    const greenModels = {
      harness_presets: {
        gemini: {
          active_preset: 'default',
          presets: {
            default: {
              nodes: {
                Intent: 'Gemini Helium (High)',
                Spec: 'Gemini Helium (High)',
                Kit: 'Gemini Helium (Medium)',
                Run: 'Gemini Helium (Low)',
                Core: 'Gemini Helium (Medium)',
              },
              helpers: {
                Arbiter: 'openrouter/qwen/qwen3.7-flash',
              },
            },
          },
        },
        opencode: {
          active_preset: 'default',
          presets: {
            default: {
              nodes: {
                Intent: 'opencode-go/deepseek-v4.1-flash (high)',
                Spec: 'opencode-go/deepseek-v4.1-flash (max)',
                Kit: 'opencode-go/deepseek-v4.1-flash (high)',
                Run: 'opencode-go/deepseek-v4.1-flash (medium)',
                Core: 'opencode-go/deepseek-v4.1-flash (max)',
              },
              helpers: {
                Arbiter: 'openrouter/qwen/qwen3.7-flash',
              },
            },
          },
        },
        claude: {
          active_preset: 'custom',
          presets: {
            custom: {
              nodes: {
                Intent: '.synthetic-zone/forma-adapter.cjs',
                Spec: '## Kit -> - Model:',
                Kit: '.synthetic-zone/forma-adapter.cjs',
                Run: '## Kit -> - Model:',
                Core: '.synthetic-zone/forma-adapter.cjs',
              },
              helpers: {
                Arbiter: 'openrouter/deepseek/deepseek-v4-flash',
              },
            },
          },
        },
      },
    };
    const greenMd = [
      '# Project Config',
      '',
      '**Node defaults** <!-- k:routes.node_defaults -->:',
      '',
      '| Node | gemini | opencode | claude |',
      '|---|---|---|---|',
      '| Intent | `Gemini Helium (High)` | `opencode-go/deepseek-v4.1-flash`, effort high | `claude-sonnet-5-5`, effort medium |',
      '| Spec | `Gemini Helium (High)` | `opencode-go/deepseek-v4.1-flash`, effort max | `claude-sonnet-5-5`, effort medium |',
      '| Kit | `Gemini Helium (Medium)` | `opencode-go/deepseek-v4.1-flash`, effort high | `claude-sonnet-5-5`, effort medium |',
      '| Run | `Gemini Helium (Low)` | `opencode-go/deepseek-v4.1-flash`, effort medium | `claude-haiku-5-5`, effort medium |',
      '| Core | `Gemini Helium (Medium)` | `opencode-go/deepseek-v4.1-flash`, effort max | `claude-sonnet-5-5`, effort medium |',
      '',
    ].join('\n');
    writeFixtureProject(greenDir, greenModels, greenMd);

    const resGreen = runCliSelfTest(greenDir, ['--check', '--require-cross-arbiter', '--root', greenDir, '--json']);
    assert.equal(resGreen.status, 0, 'green fixture should exit 0: ' + resGreen.stderr + resGreen.stdout);
    const parsedGreen = JSON.parse(resGreen.stdout);
    assert.equal(parsedGreen.ok, true);
    assert.equal(parsedGreen.heterogeneity.engines[0].nodeHomogeneous, true);
    assert.equal(parsedGreen.heterogeneity.engines[0].crossFamilyArbiter, true);
    assert.equal(parsedGreen.heterogeneity.engines[0].compensated, true);

    // (b1) Missing Arbiter caught with --require-cross-arbiter
    const missingArbiterDir = path.join(rootTmp, 'missing-arbiter');
    const missingArbiterModels = JSON.parse(JSON.stringify(greenModels));
    delete missingArbiterModels.harness_presets.gemini.presets.default.helpers.Arbiter;
    writeFixtureProject(missingArbiterDir, missingArbiterModels, greenMd);
    const resMissing = runCliSelfTest(missingArbiterDir, ['--check', '--require-cross-arbiter', '--root', missingArbiterDir, '--json']);
    assert.equal(resMissing.status, 1, 'missing arbiter should exit 1');
    const parsedMissing = JSON.parse(resMissing.stdout);
    assert.equal(parsedMissing.ok, false);
    assert.ok(parsedMissing.heterogeneity.violations.some((v) => v.code === 'MISSING_ARBITER' && v.engine === 'gemini'));

    // (b2) Same-family Arbiter caught with --require-cross-arbiter
    const sameFamDir = path.join(rootTmp, 'same-family');
    const sameFamModels = JSON.parse(JSON.stringify(greenModels));
    sameFamModels.harness_presets.opencode.presets.default.helpers.Arbiter = 'openrouter/deepseek/deepseek-v4-flash';
    writeFixtureProject(sameFamDir, sameFamModels, greenMd);
    const resSame = runCliSelfTest(sameFamDir, ['--check', '--require-cross-arbiter', '--root', sameFamDir, '--json']);
    assert.equal(resSame.status, 1, 'same-family arbiter should exit 1');
    const parsedSame = JSON.parse(resSame.stdout);
    assert.equal(parsedSame.ok, false);
    assert.ok(parsedSame.heterogeneity.violations.some((v) => v.code === 'SAME_FAMILY_ARBITER' && v.engine === 'opencode'));

    // (c) PROJECT.md vs models.json drift caught with exit 1
    const driftDir = path.join(rootTmp, 'drift');
    const driftMd = greenMd.replace(/opencode-go\/deepseek-v4\.1-flash/g, 'opencode-go/muse-ember-1.1');
    writeFixtureProject(driftDir, greenModels, driftMd);
    const resDrift = runCliSelfTest(driftDir, ['--check', '--require-cross-arbiter', '--root', driftDir, '--json']);
    assert.equal(resDrift.status, 1, 'PROJECT.md drift should exit 1');
    const parsedDrift = JSON.parse(resDrift.stdout);
    assert.equal(parsedDrift.ok, false);
    assert.ok(parsedDrift.projectMdSync.drifts.some((d) => d.code === 'PROJECT_MD_NODE_DEFAULT_DRIFT' && d.engine === 'opencode'));

    // Family classifier sanity
    assert.equal(classifyFamily('Gemini Helium (Low)'), 'gemini');
    assert.equal(classifyFamily('claude-haiku-5-5 (medium)'), 'claude');
    assert.equal(classifyFamily('opencode-go/deepseek-v4.1-flash (medium)'), 'deepseek');
    assert.equal(classifyFamily('openrouter/qwen/qwen3.7-flash'), 'qwen');
    assert.equal(classifyFamily('opencode-go-chat/glm-5.3-flash (low)'), 'glm');
    assert.equal(classifyFamily('openai/gpt-5.3-codex'), 'gpt-codex');
    assert.equal(classifyFamily('subq:subq-savant-1.4'), 'subq');
    assert.equal(classifyFamily('typesafe:jev-latest'), 'jev');
    assert.equal(classifyFamily('opencode-go/muse-ember-1.1'), 'muse');
    assert.equal(classifyFamily('## Kit -> - Model:'), 'other');
    assert.equal(classifyFamily('.synthetic-zone/forma-adapter.cjs'), 'other');

    return { ok: true, cases: 5 };
  } finally {
    fs.rmSync(rootTmp, { recursive: true, force: true });
  }
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write(
      'Usage:\n'
      + '  node .forma/scripts/check-model-heterogeneity.cjs --check [--engine <id|all>] [--require-cross-arbiter] [--all-presets] [--root <dir>] [--json]\n'
      + '  node .forma/scripts/check-model-heterogeneity.cjs --self-test\n'
    );
    process.exit(0);
  }
  if (args.unknown.length > 0) {
    process.stderr.write('Unknown or incomplete argument(s): ' + args.unknown.join(', ') + '\n');
    process.exit(2);
  }
  if (args.selfTest) {
    try {
      const res = runSelfTest();
      process.stdout.write('check-model-heterogeneity --self-test: PASS (' + res.cases + ' cases)\n');
      process.exit(0);
    } catch (err) {
      process.stderr.write('check-model-heterogeneity --self-test: FAIL (' + (err && err.message ? err.message : String(err)) + ')\n');
      process.exit(1);
    }
  }
  if (!args.check && !args.requireCrossArbiter) {
    process.stderr.write('Specify --check or --self-test (or --help)\n');
    process.exit(2);
  }

  const root = args.root ? path.resolve(args.root) : defaultRoot();
  const result = runCheck({
    root,
    engine: args.engine,
    requireCrossArbiter: args.requireCrossArbiter,
    allPresets: args.allPresets,
  });

  if (args.json) {
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
  } else {
    process.stdout.write(formatTextReport(result));
  }

  if (result.heterogeneity.error) {
    process.exit(2);
  }
  process.exit(result.ok ? 0 : 1);
}

module.exports = {
  CANONICAL_NODES,
  VALID_FAMILIES,
  classifyFamily,
  extractBaseModel,
  parseProjectMdNodeDefaults,
  checkModelsHeterogeneity,
  checkProjectMdNodeDefaultsSync,
  runCheck,
  runSelfTest,
};

if (require.main === module) {
  main();
}
