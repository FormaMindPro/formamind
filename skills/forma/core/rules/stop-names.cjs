#!/usr/bin/env node
'use strict';

/**
 * stop-names.cjs - Shared core Stop / PostInvocation reminder of bare protocol codes
 * (AGENTS.md section 1, prohibition 20).
 *
 * Scans the assistant's final response (from payload fields or transcript JSONL in
 * either `{ message: { role: 'assistant' } }` or `PLANNER_RESPONSE` format), ignoring fenced code blocks and link URL targets, line by line.
 *
 * Fail-open: never throws, always exits 0.
 * ASCII only (prohibition 19). Zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');

const CODE_RE = /\bcard-\d+\b|\broute-\d+\b|\bover-\d+\b|\bgoal-\d+\b|\bprohibition[- ]\d+\b|\u00a7\d+/gi;
const QUOTED_RE = /["\u201c\u00ab][^"\u201d\u00bb]{3,}["\u201d\u00bb]/;

function textOf(value) {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') {
    if (typeof value.content === 'string') return value.content;
    if (typeof value.text === 'string') return value.text;
    if (Array.isArray(value.content)) {
      return value.content
        .filter((p) => p && (p.type === 'text' || typeof p === 'string'))
        .map((p) => (typeof p === 'string' ? p : p.text || ''))
        .join('\n');
    }
  }
  return '';
}

function findRoot(start) {
  const starts = [start, process.cwd(), __dirname].filter(Boolean);
  for (const s of starts) {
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

function findI18nDir(start) {
  const starts = [start, __dirname, process.cwd()].filter(Boolean);
  for (const s of starts) {
    let dir = path.resolve(String(s));
    for (;;) {
      const direct = path.join(dir, '.forma', 'i18n');
      if (fs.existsSync(path.join(direct, 'names.cjs')) && fs.existsSync(path.join(direct, 'index.cjs'))) return direct;
      const sibling = path.join(dir, 'i18n');
      if (fs.existsSync(path.join(sibling, 'names.cjs')) && fs.existsSync(path.join(sibling, 'index.cjs'))) return sibling;
      const core = path.join(dir, 'skills', 'forma', 'core', 'i18n');
      if (fs.existsSync(path.join(core, 'names.cjs')) && fs.existsSync(path.join(core, 'index.cjs'))) return core;
      const up = path.dirname(dir);
      if (up === dir) break;
      dir = up;
    }
  }
  return null;
}

function loadResolver(root) {
  const dir = findI18nDir(root);
  if (!dir) return null;
  try {
    return {
      names: require(path.join(dir, 'names.cjs')),
      i18n: require(path.join(dir, 'index.cjs')),
    };
  } catch {
    return null;
  }
}

/** Last assistant message text from a transcript JSONL file. */
function lastAssistantText(file) {
  let lines = [];
  try {
    lines = fs.readFileSync(file, 'utf8').split('\n');
  } catch {
    return '';
  }
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    if (!lines[i].trim()) continue;
    let e;
    try { e = JSON.parse(lines[i]); } catch { continue; }
    if (!e || typeof e !== 'object') continue;
    const m = e.message;
    if (m && m.role === 'assistant') {
      const t = textOf(m.content) || textOf(m);
      if (t) return t;
    }
    if (e.type === 'PLANNER_RESPONSE' && typeof e.content === 'string' && e.content.trim()) return e.content;
    if (e.role === 'assistant' && typeof e.content === 'string' && e.content.trim()) return e.content;
  }
  return '';
}

function extractResponseText(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  for (const key of ['response', 'output', 'result', 'message', 'content', 'text']) {
    const t = textOf(p[key]);
    if (t && t.trim()) return t;
  }
  const file = String(p.transcriptPath || p.transcript_path || '');
  if (file && fs.existsSync(file)) return lastAssistantText(file);
  return '';
}

/**
 * Strip fenced code blocks, markdown link URL targets (keeping visible [label]),
 * and bare file:// URLs before line-by-line scanning.
 */
function cleanScanLines(text) {
  const out = [];
  let fenceLen = 0;
  for (const raw of String(text || '').split(/\r?\n/)) {
    if (fenceLen > 0) {
      const closeMatch = raw.match(/^\s*(`{3,})\s*$/);
      if (closeMatch && closeMatch[1].length >= fenceLen) fenceLen = 0;
      continue;
    }
    const openMatch = raw.match(/^\s*(`{3,})[^`]*$/);
    if (openMatch) {
      fenceLen = openMatch[1].length;
      continue;
    }
    const cleaned = raw
      .replace(/\]\((?:file|https?):\/\/[^)]*\)/gi, ']')
      .replace(/file:\/\/[^\s)>\]["'`]+/gi, '');
    if (cleaned.trim()) out.push(cleaned);
  }
  return out;
}

/**
 * Find bare codes of one response text: [{ code, render }].
 * Uses the core i18n names resolver when available, otherwise falls back to regex + quoted-name window.
 */
function findBareCodes(text, root) {
  const body = String(text || '');
  if (!body.trim()) return [];
  const lines = cleanScanLines(body);
  if (!lines.length) return [];
  const resolvedRoot = root ? path.resolve(String(root)) : process.cwd();
  const mod = loadResolver(resolvedRoot);
  const bare = [];
  const seen = new Set();
  const push = (code, render) => {
    const key = String(code).toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    bare.push({ code, render: render || code });
  };

  if (mod && mod.names && typeof mod.names.scan === 'function') {
    let lang = 'en';
    try { lang = mod.i18n.projectLang(resolvedRoot); } catch { lang = 'en'; }
    for (const line of lines) {
      let hits = [];
      try { hits = mod.names.scan(resolvedRoot, line, lang) || []; } catch { hits = []; }
      for (const hit of hits) {
        if (hit && hit.name && line.includes(hit.name)) continue;
        if (hit && hit.code) push(hit.code, hit.render);
      }
    }
    return bare;
  }

  for (const line of lines) {
    CODE_RE.lastIndex = 0;
    let m;
    while ((m = CODE_RE.exec(line)) !== null) {
      const window = line.slice(Math.max(0, m.index - 60), m.index + m[0].length + 60);
      if (QUOTED_RE.test(window)) continue;
      push(m[0], m[0]);
    }
  }
  return bare;
}

function formatWarning(bare, root, engine) {
  if (!Array.isArray(bare) || bare.length === 0) return '';
  if (engine === 'gemini') {
    return '[stop-names] bare code without its human name (prohibition 20): '
      + bare.map((b) => b.render || b.code).join(', ');
  }
  const mod = loadResolver(root);
  if (mod && mod.i18n) {
    let lang = 'en';
    try { lang = mod.i18n.projectLang(root); } catch { lang = 'en'; }
    const lines = bare.map((b) => '  - ' + mod.i18n.message('names.stop.line', { code: b.code, render: b.render || b.code }, lang));
    return mod.i18n.message('names.stop.header', { n: bare.length }, lang) + '\n' + lines.join('\n');
  }
  return '[stop-names] bare code without its human name (prohibition 20): '
    + bare.map((b) => b.render || b.code).join(', ');
}

/**
 * Evaluate a Stop / PostInvocation payload.
 * Returns { bare, warning, injectSteps: [] }.
 */
function evaluate(payload, opts) {
  try {
    const p = payload && typeof payload === 'object' ? payload : {};
    const options = opts && typeof opts === 'object' ? opts : {};
    const engine = String(options.engine || 'gemini').toLowerCase();
    const root = options.root
      ? path.resolve(String(options.root))
      : (Array.isArray(p.workspacePaths) && p.workspacePaths[0]
        ? path.resolve(String(p.workspacePaths[0]))
        : findRoot(p.cwd || process.cwd()));
    const text = extractResponseText(p);
    const bare = text ? findBareCodes(text, root) : [];
    const warning = formatWarning(bare, root, engine);
    if (warning && !options.silent) {
      process.stderr.write(warning + '\n');
    }
    return { bare, warning, injectSteps: [] };
  } catch {
    return { bare: [], warning: '', injectSteps: [] };
  }
}

function main() {
  const args = process.argv.slice(2);
  const engineIdx = args.indexOf('--engine');
  const engine = engineIdx >= 0 && args[engineIdx + 1] ? String(args[engineIdx + 1]).toLowerCase() : 'claude';

  let input = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (d) => { input += d; });
  process.stdin.on('end', () => {
    try {
      const payload = JSON.parse(input || '{}');
      evaluate(payload, { engine });
    } catch {
      // fail-open
    }
    if (engine === 'gemini') {
      process.stdout.write(JSON.stringify({ injectSteps: [] }) + '\n');
    }
    process.exit(0);
  });
}

module.exports = {
  evaluate,
  findBareCodes,
  extractResponseText,
  lastAssistantText,
  cleanScanLines,
  formatWarning,
  findRoot,
  loadResolver,
};

if (require.main === module) main();
