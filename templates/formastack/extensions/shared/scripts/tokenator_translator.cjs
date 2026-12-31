#!/usr/bin/env node
'use strict';
/**
 * tokenator_translator.cjs - Auto-translate .po files (en -> ru) through an
 * OpenAI-compatible API (Tokenator).
 *
 * Usage:
 *   node .claude/scripts/tokenator_translator.cjs [--dir <dir with new/ and completed/>] [--model ...] [--batch 50] [--dry-run]
 *
 * Reads *.po from <dir>/new, translates empty msgstr entries, saves after every batch,
 * and moves fully translated files to <dir>/completed. Translations whose placeholders
 * or HTML tags do not match the original are discarded and retried once.
 * Spend (tokens, time) is written to <dir>/usage.json.
 * Credentials from .env: TOKENATOR_API_KEY, TOKENATOR_ENDP.
 */
const fs = require('node:fs');
const path = require('node:path');

const KEEP = [
  'BetterDocs',
  'WordPress',
  'Fluent',
  'FluentCRM',
  'Novamira',
  'WooCommerce',
  'Elementor',
  'Gutenberg',
];

const PH_RE = /%(?:\d+\$)?[-+ 0#']*\d*(?:\.\d+)?[bcdeEfFgGosuxX%]|\{\{?\s*[\w.]+\s*\}?\}|\{\d+\}/g;
const TAG_RE = /<\/?[a-zA-Z][^>]*>/g;

function unescapePo(str) {
  let out = '';
  for (let i = 0; i < str.length; i += 1) {
    if (str[i] === '\\' && i + 1 < str.length) {
      const next = str[i + 1];
      if (next === 'n') out += '\n';
      else if (next === 't') out += '\t';
      else if (next === 'r') out += '\r';
      else if (next === '\\') out += '\\';
      else if (next === '"') out += '"';
      else out += '\\' + next;
      i += 1;
    } else {
      out += str[i];
    }
  }
  return out;
}

function escapePo(str) {
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t')
    .replace(/\n/g, '\\n');
}

function parseQuoted(line) {
  const m = line.match(/^"(.*)"$/);
  return m ? unescapePo(m[1]) : '';
}

function makeEmptyEntry(linenum) {
  return {
    linenum,
    translatorComments: [],
    extractedComments: [],
    occurrences: [],
    flags: [],
    obsolete: false,
    msgctxt: '',
    hasMsgctxt: false,
    msgid: '',
    msgid_plural: '',
    msgstr: '',
    msgstr_plural: {},
  };
}

function parseMetadata(headerStr) {
  const meta = {};
  if (!headerStr) return meta;
  for (const rawLine of headerStr.split('\n')) {
    const idx = rawLine.indexOf(':');
    if (idx === -1) continue;
    const key = rawLine.slice(0, idx).trim();
    const val = rawLine.slice(idx + 1).trim();
    if (key) meta[key] = val;
  }
  return meta;
}

function parsePo(text) {
  const lines = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const entries = [];
  let metadata = {};
  let current = null;
  let activeField = null;
  let activePluralIndex = null;
  let pendingComments = { translatorComments: [], extractedComments: [], occurrences: [], flags: [] };

  function finalizeCurrent() {
    if (!current) return;
    const hasContent = current.msgid !== '' || current.msgstr !== '' || Object.keys(current.msgstr_plural).length > 0;
    if (hasContent) {
      if (current.msgid === '' && !current.hasMsgctxt && !current.obsolete) {
        metadata = parseMetadata(current.msgstr);
      } else {
        entries.push(current);
      }
    }
    current = null;
    activeField = null;
    activePluralIndex = null;
  }

  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    const lineNo = i + 1;

    if (trimmed === '') {
      finalizeCurrent();
      pendingComments = { translatorComments: [], extractedComments: [], occurrences: [], flags: [] };
      continue;
    }

    let obsolete = false;
    let body = trimmed;
    if (body.startsWith('#~')) {
      obsolete = true;
      body = body.slice(2).trim();
    } else if (body.startsWith('#')) {
      if (!current) {
        if (body.startsWith('#.')) pendingComments.extractedComments.push(body.slice(2).trim());
        else if (body.startsWith('#:')) pendingComments.occurrences.push(body.slice(2).trim());
        else if (body.startsWith('#,')) {
          const flags = body.slice(2).split(',').map((s) => s.trim()).filter(Boolean);
          pendingComments.flags.push(...flags);
        } else if (!body.startsWith('#|')) {
          pendingComments.translatorComments.push(body.slice(1).trim());
        }
      }
      continue;
    }

    if (!current) {
      current = makeEmptyEntry(lineNo);
      current.obsolete = obsolete;
      current.translatorComments = pendingComments.translatorComments;
      current.extractedComments = pendingComments.extractedComments;
      current.occurrences = pendingComments.occurrences;
      current.flags = pendingComments.flags;
      pendingComments = { translatorComments: [], extractedComments: [], occurrences: [], flags: [] };
    } else if (obsolete) {
      current.obsolete = true;
    }

    let m;
    if ((m = body.match(/^msgctxt\s+(".*")$/))) {
      current.hasMsgctxt = true;
      current.msgctxt = parseQuoted(m[1]);
      activeField = 'msgctxt';
      activePluralIndex = null;
    } else if ((m = body.match(/^msgid_plural\s+(".*")$/))) {
      current.msgid_plural = parseQuoted(m[1]);
      activeField = 'msgid_plural';
      activePluralIndex = null;
    } else if ((m = body.match(/^msgid\s+(".*")$/))) {
      current.linenum = lineNo;
      current.msgid = parseQuoted(m[1]);
      activeField = 'msgid';
      activePluralIndex = null;
    } else if ((m = body.match(/^msgstr\[(\d+)\]\s+(".*")$/))) {
      const idx = Number(m[1]);
      current.msgstr_plural[idx] = parseQuoted(m[2]);
      activeField = 'msgstr_plural';
      activePluralIndex = idx;
    } else if ((m = body.match(/^msgstr\s+(".*")$/))) {
      current.msgstr = parseQuoted(m[1]);
      activeField = 'msgstr';
      activePluralIndex = null;
    } else if (body.startsWith('"') && body.endsWith('"') && activeField) {
      const piece = parseQuoted(body);
      if (activeField === 'msgstr_plural' && activePluralIndex !== null) {
        current.msgstr_plural[activePluralIndex] += piece;
      } else {
        current[activeField] += piece;
      }
    }
  }
  finalizeCurrent();
  return { metadata, entries };
}

function formatField(prefix, keyword, value) {
  return prefix + keyword + ' "' + escapePo(value) + '"';
}

function formatPo(po) {
  const blocks = [];
  const metaEntries = Object.entries((po && po.metadata) || {});
  if (metaEntries.length > 0) {
    const headerLines = ['msgid ""', 'msgstr ""'];
    for (const [k, v] of metaEntries) {
      headerLines.push('"' + escapePo(k + ': ' + v + '\n') + '"');
    }
    blocks.push(headerLines.join('\n'));
  }

  for (const e of (po && po.entries) || []) {
    const lines = [];
    for (const c of e.translatorComments || []) lines.push('# ' + c);
    for (const c of e.extractedComments || []) lines.push('#. ' + c);
    for (const o of e.occurrences || []) lines.push('#: ' + o);
    if (e.flags && e.flags.length > 0) lines.push('#, ' + e.flags.join(', '));
    const prefix = e.obsolete ? '#~ ' : '';
    if (e.hasMsgctxt || e.msgctxt) lines.push(formatField(prefix, 'msgctxt', e.msgctxt || ''));
    lines.push(formatField(prefix, 'msgid', e.msgid || ''));
    if (e.msgid_plural) {
      lines.push(formatField(prefix, 'msgid_plural', e.msgid_plural));
      const keys = Object.keys(e.msgstr_plural || {}).map(Number).sort((a, b) => a - b);
      const count = keys.length > 0 ? Math.max(...keys) + 1 : 0;
      for (let i = 0; i < count; i += 1) {
        lines.push(formatField(prefix, 'msgstr[' + i + ']', (e.msgstr_plural && e.msgstr_plural[i]) || ''));
      }
    } else {
      lines.push(formatField(prefix, 'msgstr', e.msgstr || ''));
    }
    blocks.push(lines.join('\n'));
  }
  return blocks.join('\n\n') + '\n';
}

function loadEnv(envPath) {
  if (!envPath || !fs.existsSync(envPath)) return {};
  const loaded = {};
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key && !(key in process.env)) {
      process.env[key] = val;
      loaded[key] = val;
    }
  }
  return loaded;
}

function signature(text) {
  const s = String(text || '');
  const phRx = new RegExp(PH_RE.source, PH_RE.flags);
  const tagRx = new RegExp(TAG_RE.source, TAG_RE.flags);
  const placeholders = [];
  const tags = [];
  let m;
  while ((m = phRx.exec(s)) !== null) placeholders.push(m[0]);
  while ((m = tagRx.exec(s)) !== null) {
    tags.push(m[0].replace(/^[</]+|>+$/g, '').replace(/\s.*$/, '').toLowerCase());
  }
  placeholders.sort();
  tags.sort();
  return { placeholders, tags };
}

function sameArray(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function valid(src, dst) {
  if (!dst || !String(dst).trim()) return false;
  const s1 = signature(src);
  const s2 = signature(dst);
  return sameArray(s1.placeholders, s2.placeholders) && sameArray(s1.tags, s2.tags);
}

function needs(e, nplurals) {
  if (e.obsolete || !String(e.msgid || '').trim() || (e.flags || []).includes('fuzzy')) {
    return false;
  }
  if (e.msgid_plural) {
    for (let i = 0; i < nplurals; i += 1) {
      if (!e.msgstr_plural || !e.msgstr_plural[i]) return true;
    }
    return false;
  }
  return !e.msgstr;
}

function apply(e, res, nplurals) {
  if (e.msgid_plural) {
    const forms = (res && Array.isArray(res.translation_plural)) ? res.translation_plural : [];
    if (forms.length < nplurals) return false;
    for (let i = 0; i < nplurals; i += 1) {
      const candidate = String(forms[i]);
      if (!valid(e.msgid, candidate) && !valid(e.msgid_plural, candidate)) {
        return false;
      }
    }
    e.msgstr_plural = {};
    for (let i = 0; i < nplurals; i += 1) {
      e.msgstr_plural[i] = String(forms[i]);
    }
    return true;
  }
  const t = String((res && res.translation) || '');
  if (!valid(e.msgid, t)) return false;
  e.msgstr = t;
  return true;
}

function makeItem(i, e) {
  const it = { id: i, type: e.msgid_plural ? 'plural' : 'singular' };
  if (e.msgid_plural) {
    it.text_singular = e.msgid;
    it.text_plural = e.msgid_plural;
  } else {
    it.text = e.msgid;
  }
  if (e.msgctxt) it.context = e.msgctxt;
  if (e.translatorComments && e.translatorComments.length > 0) {
    it.note = e.translatorComments.join('\n');
  }
  return it;
}

function createClient({ apiKey, baseUrl }) {
  const url = String(baseUrl || '').replace(/\/+$/, '') + '/chat/completions';
  return async function chatComplete({ model, system, user }) {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + (apiKey || ''),
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error('HTTP ' + res.status + ': ' + errText.slice(0, 300));
    }
    return res.json();
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function ask(chatComplete, model, items, nplurals, usage, options = {}) {
  const sleepFn = options.sleep || sleep;
  const system =
    'You are a professional software UI translator, English to Russian. ' +
    'Preserve exactly every placeholder (%s, %1$d, %%, {name}, {{var}}) and every HTML tag with its attributes. ' +
    'Do not translate these names: ' + KEEP.join(', ') + '. ' +
    'Keep UI tone concise and neutral. Output ONLY valid JSON.';
  const user =
    "Translate the items to Russian. Items may carry 'context' (msgctxt) and 'note' (developer comment) - use them, do not translate them.\n" +
    'For \'singular\' items return {"id": <id>, "translation": "..."}.\n' +
    'For \'plural\' items return {"id": <id>, "translation_plural": [ ... ]} with EXACTLY ' + nplurals + ' strings by Russian plural rules: ' +
    '0 - ends in 1 except 11 (1 file), 1 - ends in 2-4 except 12-14 (2 files), 2 - the rest (5 files).\n' +
    'Respond with {"translations": [...]}, one object per input id.\n\n' +
    'Input:\n' + JSON.stringify(items);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const t0 = Date.now();
      const r = await chatComplete({ model, system, user });
      usage.seconds += (Date.now() - t0) / 1000;
      usage.requests += 1;
      if (r && r.usage) {
        usage.prompt_tokens += r.usage.prompt_tokens || 0;
        usage.completion_tokens += r.usage.completion_tokens || 0;
      }
      const raw = (r && r.choices && r.choices[0] && r.choices[0].message && r.choices[0].message.content) || '{}';
      const parsed = JSON.parse(raw);
      const out = Array.isArray(parsed.translations) ? parsed.translations : [];
      const map = {};
      for (const o of out) {
        if (o && typeof o === 'object' && 'id' in o) {
          map[o.id] = o;
        }
      }
      return map;
    } catch (e) {
      console.log('  API error (attempt ' + (attempt + 1) + '): ' + e.message);
      await sleepFn(2000 * (attempt + 1));
    }
  }
  return {};
}

function getNplurals(po) {
  const pf = (po.metadata && po.metadata['Plural-Forms']) || '';
  const m = pf.match(/nplurals\s*=\s*(\d+)/);
  return m ? Number(m[1]) : 3;
}

function hasTranslatableLetters(msgid) {
  const stripped = String(msgid || '')
    .replace(new RegExp(PH_RE.source, PH_RE.flags), '')
    .replace(new RegExp(TAG_RE.source, TAG_RE.flags), '');
  return /[A-Za-z]{2,}/.test(stripped);
}

async function processFile(chatComplete, args, filePath, usage, options = {}) {
  const po = parsePo(fs.readFileSync(filePath, 'utf8'));
  const nplurals = getNplurals(po);
  let todo = po.entries.filter((e) => needs(e, nplurals));

  // Strings without letters (numbers, symbols, lone placeholders) are copied as-is.
  const remaining = [];
  for (const e of todo) {
    if (!e.msgid_plural && !hasTranslatableLetters(e.msgid)) {
      e.msgstr = e.msgid;
    } else {
      remaining.push(e);
    }
  }
  todo = remaining;

  console.log('\n== ' + path.basename(filePath) + ': to translate ' + todo.length);
  if (args.dryRun || todo.length === 0) {
    if (!args.dryRun) {
      fs.writeFileSync(filePath, formatPo(po), 'utf8');
    }
    return todo.length === 0;
  }

  for (let rnd = 0; rnd < 2; rnd += 1) {
    const pending = po.entries.filter((e) => needs(e, nplurals));
    if (pending.length === 0) break;
    for (let s = 0; s < pending.length; s += args.batch) {
      const chunk = pending.slice(s, s + args.batch);
      const items = chunk.map((e, i) => makeItem(i, e));
      const res = await ask(chatComplete, args.model, items, nplurals, usage, options);
      let ok = 0;
      for (let i = 0; i < chunk.length; i += 1) {
        if (Object.prototype.hasOwnProperty.call(res, i) && apply(chunk[i], res[i], nplurals)) {
          ok += 1;
        }
      }
      fs.writeFileSync(filePath, formatPo(po), 'utf8');
      console.log('  round ' + (rnd + 1) + ', batch ' + (Math.floor(s / args.batch) + 1) + ': accepted ' + ok + '/' + chunk.length);
    }
  }

  const left = po.entries.filter((e) => needs(e, nplurals)).length;
  if (left > 0) {
    console.log('  empty left: ' + left + ' - the file stays in new/');
  }
  return left === 0;
}

function parseArgs(argv) {
  const args = { dir: process.cwd(), model: 'gemini-3.1-flash-lite', batch: 50, dryRun: false };
  for (let i = 0; i < argv.length; i += 1) {
    const v = argv[i];
    if (v === '--dir') args.dir = argv[++i];
    else if (v === '--model') args.model = argv[++i];
    else if (v === '--batch') args.batch = Number(argv[++i]);
    else if (v === '--dry-run') args.dryRun = true;
    else throw new Error('Unknown argument: ' + v);
  }
  return args;
}

async function main(argv = process.argv.slice(2), options = {}) {
  const args = parseArgs(argv);
  const root = path.resolve(__dirname, '..', '..');
  if (!options.chatComplete) {
    loadEnv(path.join(root, '.env'));
  }

  const apiKey = options.apiKey || process.env.TOKENATOR_API_KEY;
  const baseUrl = options.baseUrl || process.env.TOKENATOR_ENDP;
  if (!options.chatComplete && !args.dryRun) {
    if (!apiKey) {
      console.error('No TOKENATOR_API_KEY in .env');
      return 1;
    }
    if (!baseUrl) {
      console.error('No TOKENATOR_ENDP in .env');
      return 1;
    }
  }

  const base = path.resolve(args.dir);
  const newDir = path.join(base, 'new');
  const doneDir = path.join(base, 'completed');
  fs.mkdirSync(newDir, { recursive: true });
  fs.mkdirSync(doneDir, { recursive: true });

  const chatComplete = options.chatComplete || createClient({ apiKey, baseUrl });
  const usage = { prompt_tokens: 0, completion_tokens: 0, requests: 0, seconds: 0.0 };

  const files = fs.readdirSync(newDir).filter((f) => f.endsWith('.po')).sort();
  if (files.length === 0) {
    console.log('Directory ' + newDir + ' is empty.');
    return 0;
  }

  const incomplete = [];
  for (const f of files) {
    const p = path.join(newDir, f);
    if (await processFile(chatComplete, args, p, usage, options)) {
      if (!args.dryRun) {
        fs.renameSync(p, path.join(doneDir, f));
      }
    } else {
      incomplete.push(f);
    }
  }

  usage.seconds = Math.round(usage.seconds);
  usage.model = args.model;
  if (!args.dryRun) {
    const usagePath = path.join(base, 'usage.json');
    const normParts = args.dir.replace(/\\/g, '/').split('/');
    if (normParts.includes('..') || path.dirname(usagePath) !== base) {
      console.error('Refusing to write outside the chosen directory: ' + args.dir);
      return 1;
    }
    fs.writeFileSync(usagePath, JSON.stringify(usage, null, 2), 'utf8');
  }
  console.log('\nSpend: ' + JSON.stringify(usage));
  if (incomplete.length > 0) {
    console.log('Not finished: ' + incomplete.join(', '));
  }
  return incomplete.length > 0 ? 1 : 0;
}

if (require.main === module) {
  main().then(
    (code) => process.exit(code),
    (err) => {
      console.error(err.message || err);
      process.exit(1);
    }
  );
}

module.exports = {
  KEEP,
  PH_RE,
  TAG_RE,
  parsePo,
  formatPo,
  loadEnv,
  signature,
  valid,
  needs,
  apply,
  makeItem,
  getNplurals,
  hasTranslatableLetters,
  createClient,
  ask,
  processFile,
  parseArgs,
  main,
};
