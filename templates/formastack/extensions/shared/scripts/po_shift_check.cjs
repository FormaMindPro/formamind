#!/usr/bin/env node
'use strict';
/**
 * po_shift_check.cjs - Find shifted translations in .po files (a translation
 * placed on a different source string).
 *
 * Usage:
 *   node .claude/scripts/po_shift_check.cjs <file.po | dir> [--llm] [--model ...] [--batch 40]
 *
 * Two layers:
 *   1. Heuristic (free, no model): compare fingerprints (placeholders, HTML tags,
 *      numbers, URLs) and length ratio for each (msgid, msgstr) pair. A mismatch
 *      matching a neighboring entry (i +/- 1..3) signals a shift.
 *   2. --llm: query an OpenAI-compatible endpoint (TOKENATOR_ENDP / TOKENATOR_API_KEY)
 *      to judge whether each translation matches its source string.
 *
 * Report: <dir>/shift-report.json and a console summary. Input files are never modified.
 */
const fs = require('node:fs');
const path = require('node:path');

const PH_RE = /%(?:\d+\$)?[-+ 0#']*\d*(?:\.\d+)?[bcdeEfFgGosuxX]|\{\{?\s*[\w.]+\s*\}?\}|\{\d+\}/g;
const TAG_RE = /<\/?([a-zA-Z][\w-]*)/g;
const NUM_RE = /\d+/g;
const URL_RE = /https?:\/\/\S+|[\w.-]+@[\w.-]+/g;
const NEIGHBORS = 3;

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
    const raw = lines[i];
    const trimmed = raw.trim();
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

function matchAllSorted(re, str) {
  const rx = new RegExp(re.source, re.flags);
  const out = [];
  let m;
  while ((m = rx.exec(str)) !== null) {
    out.push(m[0]);
  }
  return out.sort();
}

function matchTagsSorted(str) {
  const rx = new RegExp(TAG_RE.source, TAG_RE.flags);
  const out = [];
  let m;
  while ((m = rx.exec(str)) !== null) {
    out.push(m[1].toLowerCase());
  }
  return out.sort();
}

function textOf(e) {
  if (e.msgid_plural) {
    const plural0 = e.msgstr_plural[0] || e.msgstr_plural['0'] || '';
    return [e.msgid, plural0];
  }
  return [e.msgid, e.msgstr || ''];
}

function fp(s) {
  const str = String(s || '');
  const stripped = str.replace(new RegExp(PH_RE.source, PH_RE.flags), '');
  return {
    placeholders: matchAllSorted(PH_RE, str),
    tags: matchTagsSorted(str),
    numbers: matchAllSorted(NUM_RE, stripped),
    urls: matchAllSorted(URL_RE, str),
  };
}

function sameArray(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function sameFp(a, b) {
  return (
    sameArray(a.placeholders, b.placeholders) &&
    sameArray(a.tags, b.tags) &&
    sameArray(a.numbers, b.numbers) &&
    sameArray(a.urls, b.urls)
  );
}

function informative(f) {
  return f.placeholders.length > 0 || f.tags.length > 0 || f.numbers.length > 0 || f.urls.length > 0;
}

function lengthOdd(src, dst) {
  const a = String(src || '').length;
  const b = String(dst || '').length;
  return a >= 12 && (b > a * 3.5 || b < a * 0.3);
}

function heuristic(entries) {
  const rows = [];
  const fps = entries.map((e) => fp(textOf(e)[0]));
  for (let i = 0; i < entries.length; i += 1) {
    const e = entries[i];
    const [src, dst] = textOf(e);
    const fSrc = fps[i];
    const fDst = fp(dst);
    const mism = !sameFp(fSrc, fDst) && (informative(fSrc) || informative(fDst));
    const odd = lengthOdd(src, dst);
    if (!mism && !odd) continue;

    let match = null;
    if (mism && informative(fDst)) {
      for (let d = 1; d <= NEIGHBORS; d += 1) {
        for (const j of [i - d, i + d]) {
          if (j >= 0 && j < entries.length && sameFp(fps[j], fDst) && !sameFp(fps[j], fSrc)) {
            match = j - i;
            break;
          }
        }
        if (match !== null) break;
      }
    }
    rows.push({
      i,
      line: e.linenum,
      msgid: src.slice(0, 120),
      msgstr: dst.slice(0, 120),
      reason: mism ? 'fingerprint' : 'length',
      neighbor_offset: match,
    });
  }
  return rows;
}

function runs(rows) {
  const sorted = rows
    .filter((r) => r.neighbor_offset)
    .slice()
    .sort((a, b) => a.i - b.i);
  const groups = [];
  let cur = [];
  for (const r of sorted) {
    if (cur.length > 0 && r.i - cur[cur.length - 1].i <= 2 && r.neighbor_offset === cur[cur.length - 1].neighbor_offset) {
      cur.push(r);
    } else {
      if (cur.length >= 2) groups.push(cur);
      cur = [r];
    }
  }
  if (cur.length >= 2) groups.push(cur);
  return groups.map((c) => ({
    from_line: c[0].line,
    to_line: c[c.length - 1].line,
    offset: c[0].neighbor_offset,
    count: c.length,
  }));
}

async function defaultChatComplete({ endpoint, apiKey, model, prompt }) {
  const url = endpoint.replace(/\/+$/, '') + '/chat/completions';
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + (apiKey || ''),
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error('HTTP ' + res.status + ': ' + errText.slice(0, 300));
  }
  return res.json();
}

async function llm(entries, model, batch, options = {}) {
  const root = path.resolve(__dirname, '..', '..');
  if (!options.chatComplete) {
    loadEnv(path.join(root, '.env'));
  }
  const endpoint = options.endpoint || process.env.TOKENATOR_ENDP;
  const apiKey = options.apiKey || process.env.TOKENATOR_API_KEY;
  if (!options.chatComplete && !endpoint) {
    throw new Error('No TOKENATOR_ENDP in .env');
  }
  const chatComplete = options.chatComplete || defaultChatComplete;
  const usage = [0, 0];
  const bad = [];

  for (let s = 0; s < entries.length; s += batch) {
    const chunk = entries.slice(s, s + batch);
    const items = chunk.map((e, k) => {
      const [en, ru] = textOf(e);
      return { id: s + k, en, ru };
    });
    const prompt =
      "Each item is an English UI string and its Russian translation, in file order. " +
      "Judge whether 'ru' translates 'en'. Loose wording is fine; wrong meaning is not. " +
      "If it does not, check whether it translates the 'en' of a nearby item (up to 3 before or after) and give that item's id.\n" +
      'Respond with JSON {"bad": [{"id": <id>, "translates_id": <id or null>}]} listing ONLY mismatched items.\n\n' +
      JSON.stringify(items);
    try {
      const r = await chatComplete({ endpoint, apiKey, model, prompt });
      if (r && r.usage) {
        usage[0] += r.usage.prompt_tokens || 0;
        usage[1] += r.usage.completion_tokens || 0;
      }
      const raw = (r && r.choices && r.choices[0] && r.choices[0].message && r.choices[0].message.content) || '';
      const m = raw.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(m ? m[0] : raw);
      const list = Array.isArray(parsed.bad) ? parsed.bad : [];
      for (const b of list) {
        const idx = b && b.id;
        if (Number.isInteger(idx) && idx >= 0 && idx < entries.length) {
          const t = b.translates_id;
          const [src, dst] = textOf(entries[idx]);
          bad.push({
            i: idx,
            line: entries[idx].linenum,
            msgid: src.slice(0, 120),
            msgstr: dst.slice(0, 120),
            reason: 'llm',
            neighbor_offset: Number.isInteger(t) && t !== idx ? t - idx : null,
          });
        }
      }
    } catch (ex) {
      console.log('  API error on batch ' + (Math.floor(s / batch) + 1) + ': ' + ex.message);
    }
  }
  return { bad, usage };
}

function hasTranslatedText(e) {
  if (e.msgstr) return true;
  if (!e.msgstr_plural) return false;
  return Object.values(e.msgstr_plural).some((v) => Boolean(v));
}

async function checkFile(filePath, args, options = {}) {
  const content = fs.readFileSync(filePath, 'utf8');
  const po = parsePo(content);
  const entries = po.entries.filter((e) => !e.obsolete && e.msgid && hasTranslatedText(e));
  const rows = heuristic(entries);
  let usage = null;
  if (args.llm) {
    const res = await llm(entries, args.model, args.batch, options);
    usage = res.usage;
    const byIndex = new Map(rows.map((r) => [r.i, r]));
    for (const b of res.bad) {
      if (byIndex.has(b.i)) {
        byIndex.get(b.i).reason += '+llm';
      } else {
        rows.push(b);
      }
    }
  }
  rows.sort((a, b) => a.i - b.i);
  const blocks = runs(rows);
  const shifted = rows.filter((r) => r.neighbor_offset).length;
  const tokenSuffix = usage ? ', tokens ' + usage[0] + '+' + usage[1] : '';
  console.log(
    path.basename(filePath) +
      ': translations ' + entries.length +
      ', suspicious ' + rows.length +
      ', shifted ' + shifted +
      ', blocks ' + blocks.length +
      tokenSuffix
  );
  for (const b of blocks) {
    const sign = b.offset >= 0 ? '+' + b.offset : String(b.offset);
    console.log('   block: lines ' + b.from_line + '\u2013' + b.to_line + ', offset ' + sign + ', pairs ' + b.count);
  }
  return {
    file: path.basename(filePath),
    translated: entries.length,
    suspicious: rows,
    blocks,
    tokens: usage,
  };
}

function parseArgs(argv) {
  const args = { target: null, llm: false, model: 'gemini-3.1-flash-lite', batch: 40 };
  for (let i = 0; i < argv.length; i += 1) {
    const v = argv[i];
    if (v === '--llm') args.llm = true;
    else if (v === '--model') args.model = argv[++i];
    else if (v === '--batch') args.batch = Number(argv[++i]);
    else if (!v.startsWith('--') && !args.target) args.target = v;
    else throw new Error('Unknown argument: ' + v);
  }
  if (!args.target) throw new Error('Usage: po_shift_check.cjs <file.po | dir> [--llm] [--model ...] [--batch 40]');
  return args;
}

async function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  const stat = fs.statSync(args.target);
  const files = stat.isFile()
    ? [args.target]
    : fs.readdirSync(args.target)
        .filter((f) => f.endsWith('.po'))
        .sort()
        .map((f) => path.join(args.target, f));

  const report = [];
  for (const f of files) {
    report.push(await checkFile(f, args));
  }

  const outDir = stat.isDirectory() ? args.target : path.dirname(path.resolve(args.target));
  const base = path.resolve(outDir);
  const reportPath = path.join(base, 'shift-report.json');
  const normParts = outDir.replace(/\\/g, '/').split('/');
  if (normParts.includes('..') || path.dirname(reportPath) !== base) {
    console.error('Refusing to write outside the chosen directory: ' + outDir);
    return 1;
  }
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf8');
  console.log('\nReport: ' + reportPath);
  return 0;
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
  PH_RE,
  TAG_RE,
  NUM_RE,
  URL_RE,
  NEIGHBORS,
  parsePo,
  loadEnv,
  textOf,
  fp,
  informative,
  lengthOdd,
  heuristic,
  runs,
  llm,
  checkFile,
  parseArgs,
  main,
};
