#!/usr/bin/env node
'use strict';

/**
 * stop-names.cjs - PostInvocation bare-code reminder for Antigravity (parity with the
 * Claude adapter stop-names.cjs, AGENTS.md section 1, prohibition 20): the assistant's
 * final response is scanned for protocol codes (card-N, route-N, over-N, goal-N, section N,
 * prohibition-N) carried without their human name beside them on the same line. Bare codes
 * are warned about on stderr; stdout keeps the host contract { injectSteps: [] } and the
 * process always exits 0. Antigravity has no Stop event; PostInvocation is its analog -
 * a reminder of the outbound scan, not a check.
 *
 * Response text sources, first hit wins: payload.response / output / text / message /
 * content / result (string, or an object carrying content/text), then the last assistant
 * line of payload.transcriptPath (Claude-shaped { message: { role: 'assistant' } } entries
 * and Antigravity PLANNER_RESPONSE content alike). Fail-open: unreadable input, a missing
 * transcript or a missing names resolver never breaks the session - without the resolver a
 * regex fallback judges a code bare unless a quoted name stands beside it on the line.
 *
 * Module: require('./stop-names.cjs') -> { evaluate, findBareCodes, extractResponseText }
 * Part of the core: carries no project traces (prohibition 16). ASCII only (prohibition 19).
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
      return value.content.filter((p) => p && (p.type === 'text' || typeof p === 'string'))
        .map((p) => (typeof p === 'string' ? p : p.text || '')).join('\n');
    }
  }
  return '';
}

/** The last assistant text of a transcript file (both host shapes), or '' when none. */
function lastAssistantText(file) {
  let lines = [];
  try {
    lines = fs.readFileSync(file, 'utf8').split('\n');
  } catch {
    return '';
  }
  for (let i = lines.length - 1; i >= 0; i--) {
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

/** The assistant response text of a PostInvocation payload, or '' when the payload carries none. */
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

/** The directory holding .forma/i18n/names.cjs (or its protocol-layout core copy), walked up from start. */
function findI18nDir(start) {
  const starts = [start, __dirname].filter(Boolean);
  for (const s of starts) {
    let dir = path.resolve(s);
    for (;;) {
      const direct = path.join(dir, '.forma', 'i18n');
      if (fs.existsSync(path.join(direct, 'names.cjs')) && fs.existsSync(path.join(direct, 'index.cjs'))) return direct;
      const core = path.join(dir, 'skills', 'forma', 'core', 'i18n');
      if (fs.existsSync(path.join(core, 'names.cjs')) && fs.existsSync(path.join(core, 'index.cjs'))) return core;
      const sibling = path.resolve(dir, '../../../core/i18n');
      if (fs.existsSync(path.join(sibling, 'names.cjs')) && fs.existsSync(path.join(sibling, 'index.cjs'))) return sibling;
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

/**
 * Strip fenced code blocks (lines between triple backticks), markdown link URL targets
 * (keeping visible [label] intact), and inline bare file:// URLs before line scanning.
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
 * Bare codes of one response text: [{ code, render }] - a code whose human name is not on
 * the same line. With the core resolver the name is the registry name (the Claude rule);
 * without it, a code is bare unless a quoted name stands within the line's neighborhood.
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

// ---- PostInvocation hook ----------------------------------------------------------------------------

/**
 * Evaluate one PostInvocation payload in-process (for forma-hook.cjs).
 * Warns on stderr for bare protocol codes and always returns { injectSteps: [] }.
 */
function evaluate(payload) {
  try {
    const p = payload && typeof payload === 'object' ? payload : {};
    const root = Array.isArray(p.workspacePaths) && p.workspacePaths[0]
      ? path.resolve(String(p.workspacePaths[0]))
      : path.resolve(process.cwd());
    const text = extractResponseText(p);
    const bare = text ? findBareCodes(text, root) : [];
    if (bare.length) {
      process.stderr.write('[stop-names] bare code without its human name (prohibition 20): '
        + bare.map((b) => b.render || b.code).join(', ') + '\n');
    }
  } catch {
    // Fail-open: a broken reminder never breaks the session.
  }
  return { injectSteps: [] };
}

function main() {
  let input = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (d) => { input += d; });
  process.stdin.on('end', () => {
    let out = { injectSteps: [] };
    try {
      const payload = JSON.parse(input || '{}');
      out = evaluate(payload);
    } catch {
      // Fail-open: a broken reminder never breaks the session.
      out = { injectSteps: [] };
    }
    process.stdout.write(JSON.stringify(out) + '\n');
    process.exit(0);
  });
}

module.exports = { evaluate, findBareCodes, extractResponseText };

if (require.main === module) main();
