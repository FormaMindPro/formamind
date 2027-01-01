#!/usr/bin/env node
'use strict';

/**
 * sync-node-models.cjs - single-source-of-truth synchronizer and checker for
 * node default models across models.json, PROJECT.md, <zone>/forma-adapter.cjs,
 * <zone>/rules/<zone>-8.md, and <zone>/agents/{intent,spec,kit,run,core}.md.
 *
 * Usage:
 *   node .forma/scripts/sync-node-models.cjs --check [--root <dir>] [--engine <id>]
 *   node .forma/scripts/sync-node-models.cjs --apply [--root <dir>] [--engine <id>]
 *   node .forma/scripts/sync-node-models.cjs --resolve [--engine <id>] [--node <Node>] [--root <dir>]
 *   node .forma/scripts/sync-node-models.cjs --self-test
 *
 * Exit codes:
 *   0 - green / applied / resolved / self-test pass
 *   1 - drift detected or self-test failure
 *   2 - invalid CLI usage or unreadable models.json
 *
 * Clean zone: strict 7-bit ASCII (prohibition 19), zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');

const CANONICAL_NODES = ['Intent', 'Spec', 'Kit', 'Run', 'Core'];
const VALID_EFFORTS = new Set(['low', 'medium', 'high', 'max']);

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

function isPlainObject(v) {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

function norm(s) {
  return String(s == null ? '' : s).trim().replace(/^[`'"]+|[`'"]+$/g, '').replace(/\s+/g, ' ').toLowerCase();
}

function bareAddress(s) {
  return String(s == null ? '' : s).replace(/\$[A-Za-z]+$/, '').trim();
}

function isAdapterPointer(raw) {
  const s = String(raw == null ? '' : raw).trim();
  if (!s) return true;
  if (/^##/.test(s) || /->/.test(s) || /forma-adapter\.cjs/i.test(s)) return true;
  if (/^(?:\.\.?[\\/]|\/|\.[a-z0-9_-]+[\\/])/i.test(s)) return true;
  return false;
}

function isGeminiUiLabel(raw) {
  return /^gemini\s+/i.test(String(raw == null ? '' : raw).trim());
}

function isGeminiInternalId(raw) {
  return /^gemini-/i.test(String(raw == null ? '' : raw).trim());
}

/**
 * Parse a models.json node entry such as:
 *   "opencode-go/muse-ember-1.1 (high)" -> { model: "opencode-go/muse-ember-1.1", effort: "high", isUiLabel: false }
 *   "Gemini Helium (High)"             -> { model: "Gemini Helium", effort: "high", isUiLabel: true }
 *   "openrouter/qwen/qwen3.7-flash"    -> { model: "openrouter/qwen/qwen3.7-flash", effort: "", isUiLabel: false }
 */
function parsePresetNodeValue(raw) {
  const text = String(raw == null ? '' : raw).trim();
  if (!text || isAdapterPointer(text)) return null;
  let model = text;
  let effort = '';
  const m = /\((low|medium|high|max)\)\s*$/i.exec(text);
  if (m) {
    effort = m[1].toLowerCase();
    model = text.slice(0, m.index).trim();
  }
  return {
    raw: text,
    model,
    effort,
    isUiLabel: isGeminiUiLabel(model),
  };
}

/** Parse a PROJECT.md cell such as "`opencode-go/muse-ember-1.1`, effort high" or "`Gemini Helium (High)`". */
function parseProjectMdCell(cellText) {
  const raw = String(cellText == null ? '' : cellText).trim();
  if (!raw) return { model: '', effort: '', note: '' };
  const ticked = /`([^`]+)`/.exec(raw);
  const token = ticked ? ticked[1].trim() : raw;
  const parsedToken = parsePresetNodeValue(token);
  let model = parsedToken ? parsedToken.model : token;
  let effort = parsedToken ? parsedToken.effort : '';

  const afterTick = ticked ? raw.slice(ticked.index + ticked[0].length) : '';
  if (!effort) {
    const em = /\beffort\s+(low|medium|high|max)\b/i.exec(afterTick || raw);
    if (em) effort = em[1].toLowerCase();
  }
  let note = '';
  const noteMatch = /(\([^)]*\))\s*$/.exec(afterTick);
  if (noteMatch) note = noteMatch[1];

  return { model, effort, note };
}

function formatProjectMdCell(spec, existingNote) {
  if (spec.isUiLabel) {
    const capEffort = spec.effort ? spec.effort.charAt(0).toUpperCase() + spec.effort.slice(1) : '';
    const inner = capEffort ? `${spec.model} (${capEffort})` : spec.model;
    return `\`${inner}\``;
  }
  const base = spec.effort ? `\`${spec.model}\`, effort ${spec.effort}` : `\`${spec.model}\``;
  return existingNote ? `${base} ${existingNote}` : base;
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
  if (customMatch) return { engine: customMatch[1].toLowerCase(), columnCustom: true };
  return { engine: cleaned.toLowerCase(), columnCustom: false };
}

function readJsonSafe(filePath) {
  let raw;
  try {
    raw = fs.readFileSync(filePath, 'utf8');
  } catch (err) {
    return { ok: false, error: `unreadable file: ${filePath} (${err && err.code ? err.code : 'ERR'})` };
  }
  try {
    return { ok: true, data: JSON.parse(raw) };
  } catch (err) {
    return { ok: false, error: `invalid JSON in ${filePath}: ${err && err.message ? err.message : 'parse error'}` };
  }
}

/** Discover installed dot-directory adapters under `root`, using engines.cjs when available or direct scan. */
function discoverAdapters(root) {
  const out = [];
  const entries = fs.readdirSync(root, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1));
  for (const e of entries) {
    if (!e.isDirectory() || !e.name.startsWith('.')) continue;
    const adapterAbs = path.join(root, e.name, 'forma-adapter.cjs');
    if (!fs.existsSync(adapterAbs)) continue;
    let mod;
    try {
      delete require.cache[require.resolve(adapterAbs)];
      mod = require(adapterAbs);
    } catch {
      continue;
    }
    if (!mod || typeof mod !== 'object') continue;
    const id = String(mod.id || e.name.slice(1)).toLowerCase();
    const rulesRel = typeof mod.engineRulesFile === 'string' ? mod.engineRulesFile : null;
    const rolesRel = typeof mod.rolesDir === 'string'
      ? mod.rolesDir
      : (mod.sources && typeof mod.sources.rolesDir === 'string' ? mod.sources.rolesDir : null);
    out.push({
      id,
      dir: e.name,
      adapterRel: `${e.name}/forma-adapter.cjs`,
      adapterAbs,
      rulesRel,
      rulesAbs: rulesRel ? path.join(root, ...rulesRel.split('/')) : null,
      rolesRel,
      rolesAbs: rolesRel ? path.join(root, ...rolesRel.split('/')) : null,
      nodeModels: isPlainObject(mod.nodeModels) ? mod.nodeModels : null,
    });
  }
  return out;
}

function firstTicked(cell) {
  const m = /`([^`]+)`/.exec(String(cell || ''));
  return m ? m[1].trim() : String(cell || '').replace(/^[`'"]+|[`'"]+$/g, '').trim();
}

function readRulesTable(fileAbs, marker) {
  if (!fileAbs || !fs.existsSync(fileAbs)) return { found: false, markerLine: null, tableLine: null, rows: [] };
  const lines = fs.readFileSync(fileAbs, 'utf8').replace(/\r\n/g, '\n').split('\n');
  const at = lines.findIndex((l) => l.includes(marker));
  if (at < 0) return { found: false, markerLine: null, tableLine: null, rows: [] };
  let head = null;
  for (let i = at + 1; i < lines.length; i += 1) {
    if (/^\s*\|/.test(lines[i])) { head = i; break; }
    if (/^#{1,6}\s/.test(lines[i])) break;
  }
  if (head == null) return { found: false, markerLine: at + 1, tableLine: null, rows: [] };
  const rows = [];
  let i = head + 1;
  if (i < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i])) i += 1;
  for (; i < lines.length && /^\s*\|/.test(lines[i]); i += 1) {
    const c = splitMarkdownCells(lines[i]);
    if (c.length < 2) continue;
    const node = String(c[0]).replace(/`/g, '').trim();
    const model = firstTicked(c[1]);
    let effort = c.length > 2 ? firstTicked(c[2]) : '';
    if (!effort) {
      const note = /\(effort\s+([^)]+)\)/i.exec(c[1]);
      if (note) effort = note[1].trim();
    }
    rows.push({ line: i + 1, idx: i, node, model, effort, rawCells: c });
  }
  return { found: true, markerLine: at + 1, tableLine: head + 1, rows };
}

function readRoleFrontmatter(fileAbs) {
  const lines = fs.readFileSync(fileAbs, 'utf8').replace(/\r\n/g, '\n').split('\n');
  const out = { model: { value: null, line: 1, raw: null }, effort: { value: null, line: 1 } };
  if (String(lines[0]).trim() !== '---') return out;
  let end = -1;
  for (let i = 1; i < lines.length; i += 1) {
    if (lines[i].trim() === '---') { end = i; break; }
  }
  if (end < 0) return out;
  for (let i = 1; i < end; i += 1) {
    for (const key of ['model', 'effort']) {
      const m = new RegExp(`^${key}:\\s*(.+)$`).exec(lines[i]);
      if (m) {
        const rawVal = m[1].trim().replace(/^[`'"]+|[`'"]+$/g, '');
        out[key] = { value: rawVal, line: i + 1, raw: m[1].trim() };
      }
    }
  }
  return out;
}

function parseProjectMdTable(projectMdAbs) {
  if (!fs.existsSync(projectMdAbs)) return { found: false, columns: [], rows: {}, lines: [] };
  const raw = fs.readFileSync(projectMdAbs, 'utf8');
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const lines = raw.split(/\r?\n/);
  const anchorIdx = lines.findIndex((l) => l.includes('<!--') && /k:\s*routes\.node_defaults\b/.test(l));
  if (anchorIdx < 0) return { found: false, columns: [], rows: {}, lines, eol };
  let endIdx = lines.findIndex((l, i) => i > anchorIdx && (/^#{1,6}\s/.test(l) || (/^\*\*/.test(l) && /<!--/.test(l))));
  if (endIdx < 0) endIdx = lines.length;

  let columns = null;
  let separatorSkipped = false;
  const rows = {};

  for (let i = anchorIdx + 1; i < endIdx; i += 1) {
    const trimmed = lines[i].trim();
    if (!trimmed.startsWith('|')) continue;
    if (!columns) {
      const c = splitMarkdownCells(trimmed);
      columns = c.slice(1).map(parseColumnHeader);
      continue;
    }
    if (!separatorSkipped && /^\|\s*[-:|\s]+\|$/.test(trimmed)) {
      separatorSkipped = true;
      continue;
    }
    const c = splitMarkdownCells(trimmed);
    const nodeName = String(c[0] || '').replace(/[`*]/g, '').trim();
    if (!nodeName) continue;
    rows[nodeName] = { line: i + 1, idx: i, cells: c };
  }
  return { found: Boolean(columns && columns.length), columns: columns || [], rows, lines, eol };
}

function loadActivePresets(modelsJsonAbs, engineFilter) {
  const read = readJsonSafe(modelsJsonAbs);
  if (!read.ok) return { ok: false, error: read.error, presets: {} };
  const hp = isPlainObject(read.data && read.data.harness_presets) ? read.data.harness_presets : null;
  if (!hp) return { ok: false, error: `harness_presets missing in ${modelsJsonAbs}`, presets: {} };
  const presets = {};
  for (const [engId, block] of Object.entries(hp)) {
    const id = engId.toLowerCase();
    if (engineFilter && id !== engineFilter) continue;
    if (!isPlainObject(block)) continue;
    const activePreset = typeof block.active_preset === 'string' && block.active_preset.trim()
      ? block.active_preset.trim()
      : 'default';
    const presetObj = isPlainObject(block.presets) ? block.presets[activePreset] : null;
    const rawNodes = isPlainObject(presetObj && presetObj.nodes) ? presetObj.nodes : {};
    const nodes = {};
    let uiLabelEngine = false;
    for (const node of CANONICAL_NODES) {
      const parsed = parsePresetNodeValue(rawNodes[node]);
      if (parsed) {
        nodes[node] = parsed;
        if (parsed.isUiLabel) uiLabelEngine = true;
      }
    }
    presets[id] = {
      engine: id,
      active_preset: activePreset,
      isCustom: activePreset === 'custom',
      uiLabelEngine,
      nodes,
    };
  }
  return { ok: true, presets };
}

function checkProject(options) {
  const opts = options || {};
  const root = opts.root ? path.resolve(opts.root) : defaultRoot();
  const engineFilter = opts.engine && opts.engine !== 'all' ? String(opts.engine).trim().toLowerCase() : null;
  const modelsPath = path.join(root, 'project', 'config', 'models.json');
  const projectMdRel = 'project/config/PROJECT.md';
  const projectMdAbs = path.join(root, 'project', 'config', 'PROJECT.md');

  const loaded = loadActivePresets(modelsPath, engineFilter);
  if (!loaded.ok) {
    return { ok: false, fatal: true, error: loaded.error, drifts: [], checked: [] };
  }

  const drifts = [];
  const checked = [];
  const pushDrift = (engine, node, layer, expected, got) => {
    drifts.push({
      engine,
      node,
      layer,
      expected,
      got,
      line: `${engine} / ${node} / ${layer} / expected ${expected}, got ${got}`,
    });
  };

  // 1) Check models.json <-> PROJECT.md
  const pm = parseProjectMdTable(projectMdAbs);
  if (pm.found) {
    for (let cIdx = 0; cIdx < pm.columns.length; cIdx += 1) {
      const col = pm.columns[cIdx];
      if (engineFilter && col.engine !== engineFilter) continue;
      const preset = loaded.presets[col.engine];
      if (!preset || preset.isCustom || col.columnCustom) continue;
      checked.push(`${col.engine}:PROJECT.md`);
      for (const node of CANONICAL_NODES) {
        const exp = preset.nodes[node];
        if (!exp) continue;
        const row = pm.rows[node];
        const cell = row ? (row.cells[cIdx + 1] || '') : '';
        const actual = parseProjectMdCell(cell);
        const lineNo = row ? row.line : 1;
        const expStr = exp.effort ? `${exp.model} ${exp.effort}` : exp.model;
        const gotStr = actual.model ? (actual.effort ? `${actual.model} ${actual.effort}` : actual.model) : 'none';
        if (norm(actual.model) !== norm(exp.model) || (exp.effort && norm(actual.effort) !== norm(exp.effort))) {
          pushDrift(col.engine, node, `${projectMdRel}:${lineNo}`, expStr, gotStr);
        }
      }
    }
  }

  // 2) Check installed adapters <-> models.json <-> *-8.md <-> agents/*.md
  const adapters = discoverAdapters(root);
  for (const ad of adapters) {
    if (engineFilter && ad.id !== engineFilter) continue;
    if (!ad.nodeModels) continue;
    const preset = loaded.presets[ad.id];
    const hasPreset = Boolean(preset && !preset.isCustom && Object.keys(preset.nodes).length > 0);
    const isUiAliasEngine = Boolean(hasPreset && preset.uiLabelEngine);
    checked.push(`${ad.id}:zone`);

    // 2a) models.json <-> forma-adapter.cjs
    if (hasPreset) {
      for (const node of CANONICAL_NODES) {
        const exp = preset.nodes[node];
        if (!exp) continue;
        const decl = ad.nodeModels[node];
        const gotModel = decl && decl.model ? String(decl.model).trim() : '';
        const gotEffort = decl && decl.effort ? String(decl.effort).trim() : '';
        const expStr = exp.effort ? `${exp.model} ${exp.effort}` : exp.model;
        const gotStr = gotModel ? (gotEffort ? `${gotModel} ${gotEffort}` : gotModel) : 'none';
        if (isUiAliasEngine) {
          if (!isGeminiInternalId(gotModel) || !norm(gotEffort)) {
            pushDrift(ad.id, node, `${ad.adapterRel}:1`, 'gemini-* <effort>', gotStr);
          }
        } else if (norm(gotModel) !== norm(exp.model) || (exp.effort && norm(gotEffort) !== norm(exp.effort))) {
          pushDrift(ad.id, node, `${ad.adapterRel}:1`, expStr, gotStr);
        }
      }
    }

    // 2b) *-8.md table against expected (models.json for CLI engines, adapter nodeModels for UI-alias / non-preset zones)
    if (ad.rulesAbs && fs.existsSync(ad.rulesAbs)) {
      const table = readRulesTable(ad.rulesAbs, `k:${ad.id}.node_defaults`);
      if (!table.found) {
        pushDrift(ad.id, '-', `${ad.rulesRel}:1`, `table k:${ad.id}.node_defaults`, 'none');
      } else {
        for (const node of CANONICAL_NODES) {
          const exp = (!isUiAliasEngine && hasPreset && preset.nodes[node])
            ? preset.nodes[node]
            : (ad.nodeModels[node] ? { model: ad.nodeModels[node].model, effort: ad.nodeModels[node].effort } : null);
          if (!exp || !exp.model) continue;
          const row = table.rows.find((r) => norm(r.node) === norm(node));
          const expStr = exp.effort ? `${exp.model} ${exp.effort}` : exp.model;
          if (!row) {
            pushDrift(ad.id, node, `${ad.rulesRel}:${table.tableLine}`, expStr, 'none');
          } else if (norm(row.model) !== norm(exp.model) || (exp.effort && norm(row.effort) !== norm(exp.effort))) {
            pushDrift(ad.id, node, `${ad.rulesRel}:${row.line}`, expStr, `${row.model || 'none'} ${row.effort || 'none'}`);
          }
        }
      }
    }

    // 2c) agents/{intent,spec,kit,run,core}.md frontmatter against expected
    if (ad.rolesAbs && fs.existsSync(ad.rolesAbs)) {
      for (const node of CANONICAL_NODES) {
        const exp = (!isUiAliasEngine && hasPreset && preset.nodes[node])
          ? preset.nodes[node]
          : (ad.nodeModels[node] ? { model: ad.nodeModels[node].model, effort: ad.nodeModels[node].effort } : null);
        if (!exp || !exp.model) continue;
        const roleRel = `${ad.rolesRel}/${node.toLowerCase()}.md`;
        const roleAbs = path.join(root, ...roleRel.split('/'));
        const expStr = exp.effort ? `${exp.model} ${exp.effort}` : exp.model;
        if (!fs.existsSync(roleAbs)) {
          pushDrift(ad.id, node, `${roleRel}:1`, expStr, 'none');
          continue;
        }
        const fm = readRoleFrontmatter(roleAbs);
        const actualModel = bareAddress(fm.model.value);
        const actualEffort = fm.effort.value || '';
        if (norm(actualModel) !== norm(exp.model) || (exp.effort && norm(actualEffort) !== norm(exp.effort))) {
          const line = norm(actualModel) !== norm(exp.model) ? fm.model.line : fm.effort.line;
          pushDrift(ad.id, node, `${roleRel}:${line}`, expStr, `${fm.model.value || 'none'} ${actualEffort || 'none'}`);
        }
      }
    }
  }

  return {
    ok: drifts.length === 0,
    fatal: false,
    drifts,
    checked,
  };
}

function updateAdapterNodeModels(adapterAbs, nodesMap) {
  const raw = fs.readFileSync(adapterAbs, 'utf8');
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const lines = raw.split(/\r?\n/);
  const startIdx = lines.findIndex((l) => /^\s*(?:const\s+|let\s+|var\s+)?nodeModels\b\s*[:=]\s*\{/.test(l));
  if (startIdx < 0) return false;
  let endIdx = -1;
  let depth = 0;
  let sawOpen = false;
  for (let i = startIdx; i < lines.length; i += 1) {
    for (const ch of lines[i]) {
      if (ch === '{') { depth += 1; sawOpen = true; }
      else if (ch === '}') depth -= 1;
    }
    if (sawOpen && depth <= 0) { endIdx = i; break; }
  }
  if (endIdx < 0) return false;

  let changed = false;
  for (let i = startIdx + 1; i < endIdx; i += 1) {
    const m = /^(\s*)(Intent|Spec|Kit|Run|Core)\s*:\s*\{(.*)$/.exec(lines[i]);
    if (!m) continue;
    const indent = m[1];
    const node = m[2];
    const spec = nodesMap[node];
    if (!spec) continue;
    const effort = spec.effort || 'medium';
    const nextLine = `${indent}${node}: { model: '${spec.model}', effort: '${effort}' },`;
    if (lines[i] !== nextLine) {
      lines[i] = nextLine;
      changed = true;
    }
  }
  if (changed) fs.writeFileSync(adapterAbs, lines.join(eol), 'utf8');
  return changed;
}

function updateRulesTable(rulesAbs, marker, nodesMap) {
  if (!rulesAbs || !fs.existsSync(rulesAbs)) return false;
  const raw = fs.readFileSync(rulesAbs, 'utf8');
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const lines = raw.split(/\r?\n/);
  const table = readRulesTable(rulesAbs, marker);
  if (!table.found) return false;

  let changed = false;
  for (const row of table.rows) {
    const matchedNode = CANONICAL_NODES.find((n) => norm(n) === norm(row.node));
    if (!matchedNode || !nodesMap[matchedNode]) continue;
    const spec = nodesMap[matchedNode];
    const effort = spec.effort || row.effort || 'medium';
    const nodeTicked = /^`/.test(row.rawCells[0]);
    const effortTicked = row.rawCells.length > 2 && /^`/.test(row.rawCells[2]);
    const col0 = nodeTicked ? `\`${matchedNode}\`` : matchedNode;
    const col1 = `\`${spec.model}\``;
    const col2 = effortTicked ? `\`${effort}\`` : effort;
    const nextLine = `| ${col0} | ${col1} | ${col2} |`;
    if (lines[row.idx] !== nextLine) {
      lines[row.idx] = nextLine;
      changed = true;
    }
  }
  if (changed) fs.writeFileSync(rulesAbs, lines.join(eol), 'utf8');
  return changed;
}

function updateRoleFrontmatter(roleAbs, spec, useDollarSuffix) {
  if (!fs.existsSync(roleAbs)) return false;
  const raw = fs.readFileSync(roleAbs, 'utf8');
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const lines = raw.split(/\r?\n/);
  if (String(lines[0]).trim() !== '---') return false;
  let end = -1;
  for (let i = 1; i < lines.length; i += 1) {
    if (lines[i].trim() === '---') { end = i; break; }
  }
  if (end < 0) return false;

  const targetEffort = spec.effort || 'medium';
  const targetModel = (useDollarSuffix && spec.model.includes('/'))
    ? `${spec.model}$${targetEffort}`
    : spec.model;

  let changed = false;
  let sawModel = false;
  let sawEffort = false;
  for (let i = 1; i < end; i += 1) {
    if (/^model:\s*/.test(lines[i])) {
      sawModel = true;
      const next = `model: ${targetModel}`;
      if (lines[i] !== next) { lines[i] = next; changed = true; }
    } else if (/^effort:\s*/.test(lines[i])) {
      sawEffort = true;
      const next = `effort: ${targetEffort}`;
      if (lines[i] !== next) { lines[i] = next; changed = true; }
    }
  }
  if (!sawModel) { lines.splice(end, 0, `model: ${targetModel}`); end += 1; changed = true; }
  if (!sawEffort) { lines.splice(end, 0, `effort: ${targetEffort}`); changed = true; }
  if (changed) fs.writeFileSync(roleAbs, lines.join(eol), 'utf8');
  return changed;
}

function applyProject(options) {
  const opts = options || {};
  const root = opts.root ? path.resolve(opts.root) : defaultRoot();
  const engineFilter = opts.engine && opts.engine !== 'all' ? String(opts.engine).trim().toLowerCase() : null;
  const modelsPath = path.join(root, 'project', 'config', 'models.json');
  const projectMdAbs = path.join(root, 'project', 'config', 'PROJECT.md');

  const loaded = loadActivePresets(modelsPath, engineFilter);
  if (!loaded.ok) return { ok: false, error: loaded.error, updated: [] };

  const updated = [];

  // 1) Update PROJECT.md
  const pm = parseProjectMdTable(projectMdAbs);
  if (pm.found) {
    let pmChanged = false;
    for (const node of CANONICAL_NODES) {
      const row = pm.rows[node];
      if (!row) continue;
      const newCells = row.cells.slice();
      for (let cIdx = 0; cIdx < pm.columns.length; cIdx += 1) {
        const col = pm.columns[cIdx];
        if (engineFilter && col.engine !== engineFilter) continue;
        const preset = loaded.presets[col.engine];
        if (!preset || preset.isCustom || col.columnCustom) continue;
        const spec = preset.nodes[node];
        if (!spec) continue;
        const existing = parseProjectMdCell(newCells[cIdx + 1] || '');
        const formatted = formatProjectMdCell(spec, existing.note);
        if (newCells[cIdx + 1] !== formatted) {
          newCells[cIdx + 1] = formatted;
          pmChanged = true;
        }
      }
      const nextLine = `| ${newCells.join(' | ')} |`;
      if (pm.lines[row.idx] !== nextLine) {
        pm.lines[row.idx] = nextLine;
        pmChanged = true;
      }
    }
    if (pmChanged) {
      fs.writeFileSync(projectMdAbs, pm.lines.join(pm.eol), 'utf8');
      updated.push('project/config/PROJECT.md');
    }
  }

  // 2) Update installed adapters, *-8.md, and agents/*.md
  const adapters = discoverAdapters(root);
  const managedZones = new Set();
  for (const ad of adapters) {
    if (engineFilter && ad.id !== engineFilter) continue;
    const preset = loaded.presets[ad.id];
    if (!preset || preset.isCustom || !Object.keys(preset.nodes).length) continue;
    if (preset.uiLabelEngine) continue;

    managedZones.add(ad.dir);
    if (updateAdapterNodeModels(ad.adapterAbs, preset.nodes)) {
      updated.push(ad.adapterRel);
    }
    if (updateRulesTable(ad.rulesAbs, `k:${ad.id}.node_defaults`, preset.nodes)) {
      updated.push(ad.rulesRel);
    }
  }

  // 2b) Regenerate all <zone>/agents/**/*.md from updated <zone>/forma-adapter.cjs when gen-adapter-roles.cjs exists
  const genRolesPath = path.join(root, '.forma', 'verify', 'gen-adapter-roles.cjs');
  if (fs.existsSync(genRolesPath)) {
    spawnSync(process.execPath, [genRolesPath, '--apply', '--adapter', 'all', '--target', 'project', '--root', root], {
      encoding: 'utf8',
      windowsHide: true,
    });
  }

  // 2c) Ensure the 5 node frontmatters {intent,spec,kit,run,core}.md match (works in synthetic fixtures too)
  for (const ad of adapters) {
    if (engineFilter && ad.id !== engineFilter) continue;
    const preset = loaded.presets[ad.id];
    if (!preset || preset.isCustom || !Object.keys(preset.nodes).length) continue;
    if (preset.uiLabelEngine) continue;
    if (ad.rolesAbs && fs.existsSync(ad.rolesAbs)) {
      const rulesText = ad.rulesAbs && fs.existsSync(ad.rulesAbs) ? fs.readFileSync(ad.rulesAbs, 'utf8') : '';
      const rulesUsesDollar = /\$<effort>|\$<level>/.test(rulesText);
      for (const node of CANONICAL_NODES) {
        const spec = preset.nodes[node];
        if (!spec) continue;
        const roleRel = `${ad.rolesRel}/${node.toLowerCase()}.md`;
        const roleAbs = path.join(root, ...roleRel.split('/'));
        if (!fs.existsSync(roleAbs)) continue;
        const fm = readRoleFrontmatter(roleAbs);
        const existingDollar = /\$[A-Za-z]+$/.test(String(fm.model.value || ''));
        const useDollar = existingDollar || rulesUsesDollar || ad.id === 'dsh';
        if (updateRoleFrontmatter(roleAbs, spec, useDollar)) {
          updated.push(roleRel);
        }
      }
    }
  }

  // 3) Refresh sha256 hashes in .forma/install-manifest.json for all zone files and core sync/trace scripts
  let manifestRefreshed = 0;
  const manifestAbs = path.join(root, '.forma', 'install-manifest.json');
  if (fs.existsSync(manifestAbs)) {
    try {
      const manifest = JSON.parse(fs.readFileSync(manifestAbs, 'utf8'));
      if (manifest && manifest.files && typeof manifest.files === 'object') {
        const normSha = (fileAbs) => {
          const buf = fs.readFileSync(fileAbs);
          const normBuf = buf.includes(13) ? Buffer.from(buf.toString('latin1').replace(/\r\n/g, '\n'), 'latin1') : buf;
          return crypto.createHash('sha256').update(normBuf).digest('hex');
        };
        const zonePrefixes = adapters.map((ad) => ad.dir.replace(/\\/g, '/') + '/');
        const coreTracked = new Set([
          '.forma/scripts/sync-node-models.cjs',
          '.forma/scripts/forma-trace.cjs',
          '.forma/scripts/dispatch-prompt.cjs',
          '.forma/scripts/dispatch-node.cjs',
          '.forma/board/card-move.cjs',
        ]);
        for (const relPath of Object.keys(manifest.files)) {
          const normRel = relPath.replace(/\\/g, '/');
          const isManaged = coreTracked.has(normRel)
            || zonePrefixes.some((p) => normRel.startsWith(p))
            || updated.includes(normRel);
          if (!isManaged) continue;
          const absPath = path.join(root, ...normRel.split('/'));
          if (!fs.existsSync(absPath)) continue;
          const got = normSha(absPath);
          if (manifest.files[relPath] !== got) {
            manifest.files[relPath] = got;
            manifestRefreshed += 1;
          }
        }
        if (manifestRefreshed > 0) {
          manifest.files = Object.fromEntries(Object.entries(manifest.files).sort(([a], [b]) => a.localeCompare(b)));
          fs.writeFileSync(manifestAbs, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
        }
      }
    } catch { /* ignore unreadable manifest */ }
  }

  return { ok: true, updated, manifestRefreshed };
}

function resolveProject(options) {
  const opts = options || {};
  const root = opts.root ? path.resolve(opts.root) : defaultRoot();
  const engineFilter = opts.engine && opts.engine !== 'all' ? String(opts.engine).trim().toLowerCase() : null;
  const nodeFilter = opts.node ? CANONICAL_NODES.find((n) => norm(n) === norm(opts.node)) || null : null;
  if (opts.node && !nodeFilter) {
    return { ok: false, error: `unknown node: ${opts.node}` };
  }

  const modelsPath = path.join(root, 'project', 'config', 'models.json');
  const loaded = fs.existsSync(modelsPath) ? loadActivePresets(modelsPath, engineFilter) : { ok: false, presets: {} };
  const adapters = discoverAdapters(root);
  const byId = {};
  for (const ad of adapters) byId[ad.id] = ad;

  const engineIds = new Set([...Object.keys(loaded.presets || {}), ...Object.keys(byId)]);
  const result = {};

  for (const engId of Array.from(engineIds).sort()) {
    if (engineFilter && engId !== engineFilter) continue;
    const preset = (loaded.presets || {})[engId];
    const ad = byId[engId];
    const nodesOut = {};
    for (const node of CANONICAL_NODES) {
      const pNode = preset && !preset.isCustom ? preset.nodes[node] : null;
      const aNode = ad && ad.nodeModels ? ad.nodeModels[node] : null;
      if (pNode) {
        nodesOut[node] = { model: pNode.model, effort: pNode.effort || (aNode && aNode.effort) || '', source: 'models.json' };
      } else if (aNode) {
        nodesOut[node] = { model: aNode.model || '', effort: aNode.effort || '', source: ad.adapterRel };
      }
    }
    if (Object.keys(nodesOut).length > 0) {
      result[engId] = {
        engine: engId,
        active_preset: preset ? preset.active_preset : 'adapter',
        nodes: nodesOut,
      };
    }
  }

  if (engineFilter && !result[engineFilter]) {
    return { ok: false, error: `engine "${engineFilter}" not found` };
  }

  if (engineFilter && nodeFilter) {
    const entry = result[engineFilter];
    const n = entry.nodes[nodeFilter];
    if (!n) return { ok: false, error: `node "${nodeFilter}" not found for engine "${engineFilter}"` };
    return {
      ok: true,
      payload: {
        engine: engineFilter,
        active_preset: entry.active_preset,
        node: nodeFilter,
        model: n.model,
        effort: n.effort,
        source: n.source,
      },
    };
  }
  if (engineFilter) {
    return { ok: true, payload: result[engineFilter] };
  }
  return { ok: true, payload: { engines: result } };
}

// --- self-test -------------------------------------------------------------------------------

function tempBase() {
  const env = process.env.FORMA_TEST_TMP;
  try {
    if (env && fs.statSync(env).isDirectory()) return env;
  } catch { /* fall through */ }
  return os.tmpdir();
}

function writeFixture(dir) {
  const write = (rel, text) => {
    const abs = path.join(dir, ...rel.split('/'));
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, text, 'utf8');
  };
  const models = {
    harness_presets: {
      synth: {
        active_preset: 'default',
        presets: {
          default: {
            nodes: {
              Intent: 'synth-go/model-alpha (high)',
              Spec: 'synth-go/model-alpha (high)',
              Kit: 'synth-go/model-alpha (medium)',
              Run: 'synth-go/model-alpha (low)',
              Core: 'synth-go/model-alpha (high)',
            },
          },
        },
      },
    },
  };
  write('project/config/models.json', JSON.stringify(models, null, 2) + '\n');
  write('project/config/PROJECT.md', [
    '# Project',
    '',
    '**Node defaults** <!-- k:routes.node_defaults -->:',
    '',
    '| Node | synth |',
    '|---|---|',
    '| Intent | `synth-go/model-alpha`, effort high |',
    '| Spec | `synth-go/model-alpha`, effort high |',
    '| Kit | `synth-go/model-alpha`, effort medium |',
    '| Run | `synth-go/model-alpha`, effort low |',
    '| Core | `synth-go/model-alpha`, effort high |',
    '',
  ].join('\n'));
  write('.synth/forma-adapter.cjs', [
    "'use strict';",
    'module.exports = {',
    "  engine: 'synth',",
    "  id: 'synth',",
    '  nodeModels: {',
    "    Intent: { model: 'synth-go/model-alpha', effort: 'high' },",
    "    Spec: { model: 'synth-go/model-alpha', effort: 'high' },",
    "    Kit: { model: 'synth-go/model-alpha', effort: 'medium' },",
    "    Run: { model: 'synth-go/model-alpha', effort: 'low' },",
    "    Core: { model: 'synth-go/model-alpha', effort: 'high' },",
    '  },',
    "  engineRulesFile: '.synth/rules/synth-8.md',",
    "  rolesDir: '.synth/agents',",
    '};',
    '',
  ].join('\n'));
  write('.synth/rules/synth-8.md', [
    '# 8. Synth',
    '',
    '<!-- k:synth.node_defaults -->',
    '',
    '| Node | Model | Effort |',
    '| --- | --- | --- |',
    '| `Intent` | `synth-go/model-alpha` | `high` |',
    '| `Spec` | `synth-go/model-alpha` | `high` |',
    '| `Kit` | `synth-go/model-alpha` | `medium` |',
    '| `Run` | `synth-go/model-alpha` | `low` |',
    '| `Core` | `synth-go/model-alpha` | `high` |',
    '',
  ].join('\n'));
  const efforts = { Intent: 'high', Spec: 'high', Kit: 'medium', Run: 'low', Core: 'high' };
  for (const node of CANONICAL_NODES) {
    write(`.synth/agents/${node.toLowerCase()}.md`, [
      '---',
      `name: ${node.toLowerCase()}`,
      'model: synth-go/model-alpha',
      `effort: ${efforts[node]}`,
      '---',
      '',
    ].join('\n'));
  }
}

function selfTest() {
  const dir = fs.mkdtempSync(path.join(tempBase(), 'forma-sync-node-models-'));
  const run = (args) => spawnSync(process.execPath, [__filename].concat(args), { encoding: 'utf8', windowsHide: true });
  try {
    writeFixture(dir);
    const r0 = run(['--check', '--root', dir]);
    assert.equal(r0.status, 0, 'baseline --check should exit 0: ' + r0.stdout + r0.stderr);

    const modelsPath = path.join(dir, 'project', 'config', 'models.json');
    const mutated = JSON.parse(fs.readFileSync(modelsPath, 'utf8'));
    mutated.harness_presets.synth.presets.default.nodes.Run = 'synth-go/model-beta (medium)';
    fs.writeFileSync(modelsPath, JSON.stringify(mutated, null, 2) + '\n', 'utf8');

    const r1 = run(['--check', '--root', dir]);
    assert.equal(r1.status, 1, 'mutated models.json should cause --check exit 1');
    assert.ok(r1.stdout.includes('synth / Run /'), 'drift output should name engine and node');

    const r2 = run(['--apply', '--root', dir]);
    assert.equal(r2.status, 0, '--apply should exit 0: ' + r2.stdout + r2.stderr);

    const r3 = run(['--check', '--root', dir]);
    assert.equal(r3.status, 0, 'post-apply --check should exit 0: ' + r3.stdout + r3.stderr);

    assert.ok(fs.readFileSync(path.join(dir, 'project', 'config', 'PROJECT.md'), 'utf8').includes('`synth-go/model-beta`, effort medium'));
    assert.ok(fs.readFileSync(path.join(dir, '.synth', 'forma-adapter.cjs'), 'utf8').includes("model: 'synth-go/model-beta', effort: 'medium'"));
    assert.ok(fs.readFileSync(path.join(dir, '.synth', 'rules', 'synth-8.md'), 'utf8').includes('| `Run` | `synth-go/model-beta` | `medium` |'));
    assert.ok(fs.readFileSync(path.join(dir, '.synth', 'agents', 'run.md'), 'utf8').includes('model: synth-go/model-beta'));

    const r4 = run(['--resolve', '--engine', 'synth', '--node', 'Run', '--root', dir]);
    assert.equal(r4.status, 0, '--resolve should exit 0');
    const resolved = JSON.parse(r4.stdout);
    assert.equal(resolved.model, 'synth-go/model-beta');
    assert.equal(resolved.effort, 'medium');

    console.log('sync-node-models self-test: PASS');
    return 0;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function parseArgs(argv) {
  const out = { check: false, apply: false, resolve: false, selfTest: false, root: null, engine: null, node: null, unknown: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--check') out.check = true;
    else if (a === '--apply') out.apply = true;
    else if (a === '--resolve') out.resolve = true;
    else if (a === '--self-test') out.selfTest = true;
    else if (a === '--root' && i + 1 < argv.length) { out.root = argv[++i]; }
    else if (a === '--engine' && i + 1 < argv.length) { out.engine = argv[++i]; }
    else if (a === '--node' && i + 1 < argv.length) { out.node = argv[++i]; }
    else out.unknown.push(a);
  }
  return out;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.unknown.length) {
    console.error('Unknown argument(s): ' + args.unknown.join(', '));
    process.exit(2);
  }
  if (args.selfTest) {
    process.exit(selfTest());
  }
  if (args.resolve) {
    const res = resolveProject({ root: args.root, engine: args.engine, node: args.node });
    if (!res.ok) {
      console.error('error: ' + res.error);
      process.exit(2);
    }
    console.log(JSON.stringify(res.payload, null, 2));
    process.exit(0);
  }
  if (args.apply) {
    const res = applyProject({ root: args.root, engine: args.engine });
    if (!res.ok) {
      console.error('error: ' + res.error);
      process.exit(2);
    }
    console.log('sync-node-models --apply: updated ' + res.updated.length + ' file(s)');
    for (const f of res.updated) console.log('  ' + f);
    process.exit(0);
  }
  if (args.check || process.argv.length === 2) {
    const res = checkProject({ root: args.root, engine: args.engine });
    if (res.fatal) {
      console.error('error: ' + res.error);
      process.exit(2);
    }
    for (const d of res.drifts) console.log(d.line);
    console.log(`sync-node-models: ${res.checked.length} scope(s) - ${res.ok ? 'green: 0' : 'red: ' + res.drifts.length}`);
    process.exit(res.ok ? 0 : 1);
  }
  console.error('usage: node sync-node-models.cjs --check|--apply|--resolve|--self-test');
  process.exit(2);
}

if (require.main === module) main();

module.exports = {
  CANONICAL_NODES,
  VALID_EFFORTS,
  parsePresetNodeValue,
  parseProjectMdCell,
  checkProject,
  applyProject,
  resolveProject,
  selfTest,
};
