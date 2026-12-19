#!/usr/bin/env node
'use strict';

/**
 * names-context.cjs - Shared core reminder of human names beside protocol codes
 * (AGENTS.md section 1, prohibition 20).
 *
 * Scans the human's incoming prompt (or recent transcript user input when no direct
 * prompt field is supplied) via .forma/i18n/names.cjs and returns both plain text
 * (for Claude/Qoder UserPromptSubmit) and { injectSteps } (for Gemini PreInvocation).
 *
 * Fail-open by design: unreadable input, missing resolver, or any error returns empty.
 * ASCII only (prohibition 19). Zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');

const MAX_HITS = 8;

function findRoot(start) {
  const candidates = [start, process.cwd(), __dirname].filter(Boolean);
  for (const s of candidates) {
    let dir = path.resolve(String(s));
    for (;;) {
      if (fs.existsSync(path.join(dir, '.forma', 'i18n', 'names.cjs'))) return dir;
      if (fs.existsSync(path.join(dir, 'skills', 'forma', 'core', 'i18n', 'names.cjs'))) return dir;
      const up = path.dirname(dir);
      if (up === dir) break;
      dir = up;
    }
  }
  return path.resolve(start || process.cwd());
}

function loadI18n(root) {
  const dirs = [
    path.join(root, '.forma', 'i18n'),
    path.resolve(__dirname, '..', 'i18n'),
    path.join(root, 'skills', 'forma', 'core', 'i18n'),
  ];
  for (const dir of dirs) {
    if (fs.existsSync(path.join(dir, 'names.cjs')) && fs.existsSync(path.join(dir, 'index.cjs'))) {
      return {
        names: require(path.join(dir, 'names.cjs')),
        i18n: require(path.join(dir, 'index.cjs')),
      };
    }
  }
  return null;
}

function extractPromptText(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  let text = '';
  if (typeof p.prompt === 'string') text += p.prompt + ' ';
  if (typeof p.userPrompt === 'string') text += p.userPrompt + ' ';

  const tx = p.transcriptPath || p.transcript_path || '';
  if (!text.trim() && tx && fs.existsSync(tx)) {
    try {
      const lines = fs.readFileSync(tx, 'utf8').trim().split(/\r?\n/);
      for (const line of lines.slice(-5)) {
        try {
          const obj = JSON.parse(line);
          if (obj && (obj.source === 'USER_EXPLICIT' || obj.type === 'USER_INPUT')) {
            if (typeof obj.content === 'string') text += obj.content + ' ';
          }
        } catch { /* ignore malformed line */ }
      }
    } catch { /* fail-open */ }
  }
  return text.trim();
}

function formatReminder(hits, i18n, lang) {
  if (!Array.isArray(hits) || hits.length === 0) return '';
  const tag = i18n.message('names.tag', {}, lang);
  const header = i18n.message('names.header', {}, lang);
  const lines = hits.slice(0, MAX_HITS).map((h) => '- ' + h.render);
  return tag + ' ' + header + '\n' + lines.join('\n');
}

/**
 * Evaluate a UserPromptSubmit / PreInvocation payload.
 * Returns { hits, text, injectSteps }.
 */
function evaluate(payload, opts) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const options = opts && typeof opts === 'object' ? opts : {};
  try {
    const start = options.root
      || (Array.isArray(p.workspacePaths) && p.workspacePaths[0])
      || p.cwd
      || process.cwd();
    const root = findRoot(start);
    const textToCheck = extractPromptText(p);
    if (!textToCheck) return { hits: [], text: '', injectSteps: [] };
    const mod = loadI18n(root);
    if (!mod) return { hits: [], text: '', injectSteps: [] };
    const { names, i18n } = mod;
    const lang = i18n.projectLang(root);
    const hits = names.scan(root, textToCheck, lang);
    if (!Array.isArray(hits) || hits.length === 0) {
      return { hits: [], text: '', injectSteps: [] };
    }
    const block = formatReminder(hits, i18n, lang);
    return {
      hits,
      text: block,
      injectSteps: block ? [{ systemMessage: block }] : [],
    };
  } catch {
    return { hits: [], text: '', injectSteps: [] };
  }
}

function main() {
  const args = process.argv.slice(2);
  const engineIdx = args.indexOf('--engine');
  const engine = engineIdx >= 0 && args[engineIdx + 1] ? String(args[engineIdx + 1]).toLowerCase() : 'claude';

  let raw = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => { raw += chunk; });
  process.stdin.on('end', () => {
    let result = { hits: [], text: '', injectSteps: [] };
    try {
      if (raw.trim()) result = evaluate(JSON.parse(raw));
    } catch {
      result = { hits: [], text: '', injectSteps: [] };
    }
    if (engine === 'gemini') {
      process.stdout.write(JSON.stringify({ injectSteps: result.injectSteps || [] }) + '\n');
    } else if (result.text) {
      process.stdout.write(result.text + '\n');
    }
    process.exit(0);
  });
}

module.exports = {
  evaluate,
  extractPromptText,
  formatReminder,
  findRoot,
  loadI18n,
};

if (require.main === module) main();
