#!/usr/bin/env node
'use strict';

/**
 * Thin delegate to core/rules/stop-names.cjs (Claude zone, Stop event).
 * Falls back to direct .forma/i18n/names.cjs scan only when run inside an isolated
 * fixture directory where .forma/rules/stop-names.cjs has not been copied.
 * Fail-open. ASCII only (prohibition 19). Zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');

function loadCore() {
  const candidates = [
    path.resolve(__dirname, '../../.forma/rules/stop-names.cjs'),
    path.resolve(__dirname, '../../../core/rules/stop-names.cjs'),
    path.resolve(process.cwd(), '.forma/rules/stop-names.cjs'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return require(p);
  }
  return null;
}

function findRoot(start) {
  let dir = path.resolve(start || __dirname);
  for (;;) {
    if (fs.existsSync(path.join(dir, '.forma', 'i18n', 'names.cjs'))) return dir;
    const up = path.dirname(dir);
    if (up === dir) return path.resolve(start || __dirname);
    dir = up;
  }
}

function fallbackCleanScanLines(text) {
  const out = [];
  let fenceLen = 0;
  for (const raw of String(text || '').split(/\r?\n/)) {
    if (fenceLen > 0) {
      const m = raw.match(/^\s*(`{3,})\s*$/);
      if (m && m[1].length >= fenceLen) fenceLen = 0;
      continue;
    }
    const open = raw.match(/^\s*(`{3,})[^`]*$/);
    if (open) { fenceLen = open[1].length; continue; }
    const cleaned = raw.replace(/\]\((?:file|https?):\/\/[^)]*\)/gi, ']').replace(/file:\/\/[^\s)>\]["'`]+/gi, '');
    if (cleaned.trim()) out.push(cleaned);
  }
  return out;
}

function fallbackLastAssistantText(file) {
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    if (!lines[i].trim()) continue;
    let e;
    try { e = JSON.parse(lines[i]); } catch { continue; }
    const m = e && e.message;
    if (!m || m.role !== 'assistant') continue;
    if (typeof m.content === 'string') return m.content;
    if (Array.isArray(m.content)) {
      return m.content.filter((p) => p && p.type === 'text').map((p) => p.text).join('\n');
    }
  }
  return '';
}

function main() {
  let input;
  try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { return; }
  const core = loadCore();
  if (core) {
    core.evaluate(input, { engine: 'claude', root: findRoot(__dirname) });
    return;
  }
  const file = String(input.transcript_path || '');
  if (!file || !fs.existsSync(file)) return;
  const text = fallbackLastAssistantText(file);
  if (!text) return;
  const root = findRoot(__dirname);
  const names = require(path.join(root, '.forma', 'i18n', 'names.cjs'));
  const i18n = require(path.join(root, '.forma', 'i18n', 'index.cjs'));
  const lang = i18n.projectLang(root);
  const bare = [];
  const seen = new Set();
  for (const line of fallbackCleanScanLines(text)) {
    for (const hit of names.scan(root, line, lang)) {
      if (line.includes(hit.name) || seen.has(hit.code)) continue;
      seen.add(hit.code);
      bare.push(i18n.message('names.stop.line', { code: hit.code, render: hit.render }, lang));
    }
  }
  if (!bare.length) return;
  console.error(i18n.message('names.stop.header', { n: bare.length }, lang));
  for (const line of bare) console.error('  - ' + line);
}

const coreMod = loadCore();

module.exports = {
  cleanScanLines: coreMod ? coreMod.cleanScanLines : fallbackCleanScanLines,
  lastAssistantText: coreMod ? coreMod.lastAssistantText : fallbackLastAssistantText,
  findRoot: coreMod ? coreMod.findRoot : findRoot,
  main,
};

if (require.main === module) {
  try { main(); } catch { /* fail-open */ }
  process.exit(0);
}
