#!/usr/bin/env node
'use strict';

/**
 * command-policy.cjs - Unified recursive zero-eval command lexer and cd-guard.
 *
 * Parity partner of `guard.rs` in `native/forma-core`:
 *  - Dialect awareness (`posix` vs `powershell`) inferred from tool name / hook event;
 *  - ANSI-C quoting `$'...'` decoding (`\xHH`, `\0NNN`, `\uHHHH`, `\n`, `\t`, `\'`, `\\`)
 *    with fail-closed detection on unresolvable escapes in sensitive positions;
 *  - Heredoc (`<<EOF`, `<<'EOF'`, `<<-EOF`) isolation for non-interpreters and recursive
 *    inspection for shell/script interpreters (`bash`, `sh`, `zsh`, `dash`, `node`, `python`,
 *    `powershell`, `pwsh`, or piped-to-interpreter stages);
 *  - Recursive subshell / substitution / wrapper inspection bounded to depth <= 6
 *    (`$(...)`, POSIX backticks, `<(...)`, `>(...)`, `{ ...; }`, `(...)`, `env -S`, `sh -c`, `eval`);
 *  - Tainted variable tracking (`VAR=AGENTS.md`, `$VAR = 'GOAL.md'` -> `$VAR` / `${VAR}`);
 *  - Top-level `cd-guard` for persistent shells (`Bash`/`bash`/`pwsh`/`powershell` vs
 *    fresh-session `run_command`), allowing subshell `(cd ... && ...)` and `git -C ...`.
 *
 * Zero external dependencies. Strictly ASCII (prohibition 19). Zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const NATIVE_BIN_NAME = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';
const NATIVE_GUARD_TIMEOUT_MS = 5000;

const MAX_LEX_DEPTH = 6;
const MAX_TRACKED_VARS = 64;
const MAX_VAR_VALUE_LEN = 512;

const WRITE_VERBS = new Set([
  'rm', 'rmdir', 'unlink', 'mv', 'move', 'cp', 'install',
  'del', 'erase', 'rd', 'ri', 'mi', 'remove-item', 'move-item', 'copy-item',
  'set-content', 'add-content', 'clear-content', 'out-file', 'new-item', 'rename-item',
  'touch', 'truncate', 'tee',
]);

const DELETE_VERBS = new Set([
  'rm', 'rmdir', 'unlink', 'del', 'erase', 'rd', 'ri', 'remove-item', 'mv', 'move', 'mi', 'move-item',
]);

const MOVE_VERBS = new Set(['mv', 'move', 'mi', 'move-item']);

const CD_VERBS = new Set(['cd', 'pushd', 'popd', 'set-location', 'chdir']);

const BOOKKEEPING = new Set([
  'config', 'cards', 'goals', 'experience', 'extensions', 'docs', 'reference', 'brief',
]);

const PROTECTED_ROOTS = new Set([
  '.claude', '.agents', '.codex', '.zcode', '.dsh', '.qoder', '.devtool', '.forma',
  'manual', 'living', 'vars',
]);

const PROTECTED_FILES = new Set([
  'agents.md', 'claude.md', 'project.md', 'goal.md', 'protected-paths.json',
  'gemini-8.md', 'codex-8.md', 'claude-8.md', 'zcode-8.md', 'dsh-8.md', 'qoder-8.md',
]);

const WRITE_LAW_FILES = new Set(['agents.md', 'claude.md', 'goal.md', 'protected-paths.json']);

const EVAL_WRITE_MARKERS = [
  'writeFile', 'appendFile', 'createWriteStream', 'rmSync', 'rmdir', 'unlink',
  'rename', 'copyFile', 'mkdir', 'chmod', 'truncate', 'promises.write', 'promises.rm',
  'fs.rm', 'write_text', 'write_bytes', 'shutil.', 'os.remove', 'os.unlink', 'os.rename',
];

const EVAL_DESTRUCTIVE_MARKERS = [
  'rmSync', 'rmdirSync', 'rmdir', 'unlinkSync', 'unlink', 'renameSync', 'rename',
  'fs.rm', 'promises.rm', 'shutil.rmtree', 'shutil.move', 'os.remove', 'os.unlink', 'os.rename',
];

const POSIX_SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh', 'ash']);
const PS_SHELLS = new Set(['powershell', 'pwsh', 'cmd']);
const MOVE_CLOSE_RE = /(?:^|\s)--to(?:=|\s+)["']?(?:done|close|accept|core-close)(?=$|[\s"'`;&|])/i;
const CARDS_IN_CMD_RE = /project[\\/]cards[^\s"'`;|&<>()]*/gi;
const PRODUCT_IN_CMD_RE = /project\/[^\s"'`;|&<>()]+/gi;
const CARD_DIR_IN_CMD_RE = /\.devtool[\\/]features[^\s"'`;|&<>()]*/gi;
const WRITE_LAW_IN_CMD_RE = /(?:^|[\s"'`\/\\>|&=])((?:AGENTS|CLAUDE|GOAL)\.md|protected-paths\.json)(?=$|[^A-Za-z0-9_])/i;

function inferDialect(toolName, opts = {}) {
  if (opts && (opts.dialect === 'posix' || opts.dialect === 'powershell')) {
    return opts.dialect;
  }
  const lower = String(toolName || '').trim().toLowerCase();
  if (PS_SHELLS.has(lower)) return 'powershell';
  if (POSIX_SHELLS.has(lower)) return 'posix';
  const plat = (opts && opts.platform) || process.platform;
  return plat === 'win32' ? 'powershell' : 'posix';
}

function inferPersistentShell(toolName, opts = {}) {
  if (opts && typeof opts.persistentShell === 'boolean') return opts.persistentShell;
  if (opts && typeof opts.engine === 'string' && opts.engine) {
    const e = opts.engine.toLowerCase();
    if (['claude', 'zcode', 'dsh', 'deepseek-harness', 'codex'].includes(e)) return true;
    if (['gemini', 'antigravity'].includes(e)) return false;
  }
  const lower = String(toolName || '').trim().toLowerCase();
  if (!lower) return false;
  return lower !== 'run_command' && lower !== 'cmd';
}

function isUnquotedEscapable(ch) {
  return ch === '"' || ch === '\'' || ch === '>' || ch === '`'
    || ch === ';' || ch === '|' || ch === '&' || ch === '$'
    || ch === '(' || ch === ')' || ch === '{' || ch === '}';
}

function isDqEscape(ch, next, inBacktick, dialect) {
  if (ch === '\\') {
    if (dialect === 'posix') return next === '"' || next === '\\' || next === '`' || next === '$';
    return next === '"' || next === '\\' || next === '`';
  }
  if (dialect === 'powershell' && ch === '`' && !inBacktick) {
    return next === '"' || next === '`' || next === '$';
  }
  return false;
}

const ANSI_SIMPLE = {
  n: '\n', t: '\t', r: '\r', a: '\x07', b: '\x08',
  e: '\x1b', E: '\x1b', f: '\x0c', v: '\x0b',
  '\\': '\\', '\'': '\'', '"': '"', '?': '?',
};

function readHexEscape(s, pos, maxDigits) {
  let val = 0;
  let count = 0;
  let i = pos;
  while (count < maxDigits && i < s.length && /^[0-9A-Fa-f]$/.test(s[i])) {
    val = val * 16 + parseInt(s[i], 16);
    i += 1;
    count += 1;
  }
  return { val, count, nextIdx: i };
}

function readOctalEscape(s, pos) {
  const esc = s[pos];
  if (esc === '0' && pos + 3 < s.length && /^[0-7]{3}$/.test(s.slice(pos + 1, pos + 4))) {
    const three = parseInt(s.slice(pos + 1, pos + 4), 8);
    if (three <= 0o377) return { ch: String.fromCodePoint(three), nextIdx: pos + 4 };
  }
  let val = 0;
  let count = 0;
  let i = pos;
  while (count < 3 && i < s.length && /^[0-7]$/.test(s[i])) {
    val = val * 8 + parseInt(s[i], 8);
    i += 1;
    count += 1;
  }
  return { ch: String.fromCodePoint(Math.min(val, 0xff)), nextIdx: i };
}

function decodeAnsiCEscape(s, i) {
  if (i >= s.length) return { piece: '', nextIdx: i, unresolvable: true };
  const esc = s[i];
  if (Object.prototype.hasOwnProperty.call(ANSI_SIMPLE, esc)) {
    return { piece: ANSI_SIMPLE[esc], nextIdx: i + 1, unresolvable: false };
  }
  if (esc === 'x' || esc === 'u' || esc === 'U') {
    const maxDigits = esc === 'x' ? 2 : (esc === 'u' ? 4 : 8);
    const { val, count, nextIdx } = readHexEscape(s, i + 1, maxDigits);
    if (count === 0 || val > 0x10ffff || (val >= 0xd800 && val <= 0xdfff)) {
      return { piece: '\\' + esc, nextIdx: i + 1, unresolvable: true };
    }
    return { piece: String.fromCodePoint(val), nextIdx, unresolvable: false };
  }
  if (esc >= '0' && esc <= '7') {
    const { ch, nextIdx } = readOctalEscape(s, i);
    return { piece: ch, nextIdx, unresolvable: false };
  }
  if (esc === 'c') {
    if (i + 1 >= s.length) return { piece: '', nextIdx: i + 1, unresolvable: true };
    return { piece: String.fromCharCode(s.charCodeAt(i + 1) & 0x1f), nextIdx: i + 2, unresolvable: false };
  }
  return { piece: '\\' + esc, nextIdx: i + 1, unresolvable: true };
}

function decodeAnsiC(s, startDollar) {
  let out = '';
  let i = startDollar + 2;
  let unresolvable = false;
  while (i < s.length) {
    const ch = s[i];
    if (ch === '\'') return { decoded: out, nextIdx: i + 1, unresolvable };
    if (ch !== '\\') {
      out += ch;
      i += 1;
      continue;
    }
    const step = decodeAnsiCEscape(s, i + 1);
    out += step.piece;
    if (step.unresolvable) unresolvable = true;
    i = step.nextIdx;
  }
  return { decoded: out, nextIdx: s.length, unresolvable: true };
}

function decodeAnsiCInRaw(raw) {
  const s = String(raw || '');
  let out = '';
  let quote = '';
  let anyUnres = false;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    const next = i + 1 < s.length ? s[i + 1] : '';
    if (!quote) {
      if (ch === '\\' && next) {
        out += ch + next;
        i += 1;
        continue;
      }
      if (ch === '$' && next === '\'') {
        const res = decodeAnsiC(s, i);
        if (res.unresolvable) anyUnres = true;
        out += '\'' + res.decoded.replace(/'/g, '\'\'') + '\'';
        i = res.nextIdx - 1;
        continue;
      }
      if (ch === '"' || ch === '\'') quote = ch;
      out += ch;
    } else if (quote === '\'') {
      out += ch;
      if (ch === '\'') quote = '';
    } else {
      if (isDqEscape(ch, next, false, 'posix')) {
        out += ch + next;
        i += 1;
      } else {
        if (ch === '"') quote = '';
        out += ch;
      }
    }
  }
  return { decodedRaw: out, unresolvable: anyUnres };
}

function stripQuotedStrings(cmd, opts = {}) {
  const s = String(cmd || '');
  const dialect = inferDialect(opts.toolName, opts);
  let out = '';
  let quote = '';
  let inBacktick = false;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    const next = i + 1 < s.length ? s[i + 1] : '';
    if (!quote) {
      if ((ch === '\\' || (dialect === 'powershell' && ch === '`')) && next && isUnquotedEscapable(next)) {
        out += '  ';
        i += 1;
        continue;
      }
      if (ch === '$' && next === '\'') {
        const res = decodeAnsiC(s, i);
        out += '\'\'';
        i = res.nextIdx - 1;
        continue;
      }
      if (ch === '"' || ch === '\'') {
        quote = ch;
        inBacktick = false;
        out += ch;
      } else {
        out += ch;
      }
    } else if (quote === '\'') {
      if (ch === '\'') {
        if (dialect === 'powershell' && next === '\'') i += 1;
        else { quote = ''; out += ch; }
      }
    } else if (isDqEscape(ch, next, inBacktick, dialect)) {
      i += 1;
    } else if (dialect === 'powershell' && ch === '`') {
      inBacktick = !inBacktick;
    } else if (ch === '"') {
      quote = '';
      inBacktick = false;
      out += ch;
    }
  }
  return out;
}

function parseHeredocOp(s, ltIdx) {
  if (s[ltIdx] !== '<' || s[ltIdx + 1] !== '<' || s[ltIdx + 2] === '<') return null;
  let k = ltIdx + 2;
  let stripTabs = false;
  if (s[k] === '-') { stripTabs = true; k += 1; }
  while (k < s.length && (s[k] === ' ' || s[k] === '\t')) k += 1;
  if (k >= s.length) return null;
  let delim = '';
  let quoted = false;
  const first = s[k];
  if (first === '\'' || first === '"') {
    quoted = true;
    k += 1;
    while (k < s.length && s[k] !== first) {
      if (s[k] === '\n' || s[k] === '\r') return null;
      delim += s[k];
      k += 1;
    }
    if (k < s.length && s[k] === first) k += 1;
  } else {
    while (k < s.length && !/[\s;|&<>(){}]/.test(s[k])) {
      if (s[k] === '\\' && k + 1 < s.length) {
        quoted = true;
        delim += s[k + 1];
        k += 2;
        continue;
      }
      delim += s[k];
      k += 1;
    }
  }
  return delim ? { spec: { segIdx: 0, delimiter: delim, quoted, stripTabs }, nextIdx: k } : null;
}

function consumeHeredocBodies(s, startIdx, pending, segments) {
  let i = startIdx;
  while (pending.length > 0) {
    const ph = pending.shift();
    let body = '';
    while (i < s.length) {
      const nl = s.indexOf('\n', i);
      const lineEnd = nl >= 0 ? nl : s.length;
      const line = s.slice(i, lineEnd).replace(/\r$/, '');
      i = nl >= 0 ? nl + 1 : s.length;
      const cmp = ph.stripTabs ? line.replace(/^\t+/, '') : line;
      if (cmp === ph.delimiter) break;
      body += line + '\n';
    }
    if (segments[ph.segIdx]) {
      segments[ph.segIdx].heredocs.push({
        delimiter: ph.delimiter,
        quoted: ph.quoted,
        stripTabs: ph.stripTabs,
        body,
      });
    }
  }
  return i;
}

function isBraceGroupOpen(s, idx) {
  const prevOk = idx === 0 || /[\s;|&({\n\r]/.test(s[idx - 1]);
  const nextOk = idx + 1 < s.length && /[\s\n\r]/.test(s[idx + 1]);
  return prevOk && nextOk;
}

function isBraceGroupClose(s, idx) {
  const prevOk = idx > 0 && /[\s;\n\r]/.test(s[idx - 1]);
  const nextOk = idx + 1 >= s.length || /[\s;|&)}\n\r]/.test(s[idx + 1]);
  return prevOk && nextOk;
}

function splitSegments(cmd, opts = {}) {
  const s = String(cmd || '');
  if (!s) return [];
  const dialect = inferDialect(opts.toolName, opts);
  const segments = [];
  const pendingHeredocs = [];
  const st = { rawStart: 0, quote: '', inBt: false, posixBt: false, paren: 0, brace: 0 };

  const pushSeg = (endIdx, pipedToNext) => {
    const raw = s.slice(st.rawStart, endIdx);
    if (!raw.trim()) return;
    const { unresolvable } = decodeAnsiCInRaw(raw);
    segments.push({
      raw,
      stripped: stripQuotedStrings(raw, { dialect }),
      heredocs: [],
      pipedToNext: Boolean(pipedToNext),
      hasUnresolvableAnsiC: unresolvable,
    });
  };

  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    const next = i + 1 < s.length ? s[i + 1] : '';
    if (st.posixBt) {
      if (ch === '\\' && next) i += 1;
      else if (ch === '`') st.posixBt = false;
      continue;
    }
    if (!st.quote) {
      if ((ch === '\\' || (dialect === 'powershell' && ch === '`')) && next && isUnquotedEscapable(next)) {
        i += 1;
        continue;
      }
      if (ch === '$' && next === '\'') {
        i = decodeAnsiC(s, i).nextIdx - 1;
        continue;
      }
      if (dialect === 'posix' && ch === '`') { st.posixBt = true; continue; }
      if (ch === '"' || ch === '\'') { st.quote = ch; st.inBt = false; continue; }
      if (ch === '(') { st.paren += 1; continue; }
      if (ch === ')') { if (st.paren > 0) st.paren -= 1; continue; }
      if (ch === '{' && isBraceGroupOpen(s, i)) { st.brace += 1; continue; }
      if (ch === '}' && st.brace > 0 && isBraceGroupClose(s, i)) { st.brace -= 1; continue; }
      if (st.paren === 0 && st.brace === 0 && ch === '<' && next === '<') {
        const hd = parseHeredocOp(s, i);
        if (hd) {
          hd.spec.segIdx = segments.length;
          pendingHeredocs.push(hd.spec);
          i = hd.nextIdx - 1;
          continue;
        }
      }
      if (st.paren === 0 && st.brace === 0) {
        if (ch === ';') {
          pushSeg(i, false);
          st.rawStart = i + 1;
        } else if (ch === '\n' || ch === '\r') {
          pushSeg(i, false);
          const afterNl = (ch === '\r' && next === '\n') ? i + 2 : i + 1;
          if (pendingHeredocs.length > 0) {
            const resumed = consumeHeredocBodies(s, afterNl, pendingHeredocs, segments);
            st.rawStart = resumed;
            i = resumed - 1;
          } else {
            st.rawStart = afterNl;
            i = afterNl - 1;
          }
        } else if (ch === '&' && next === '&') {
          pushSeg(i, false);
          i += 1;
          st.rawStart = i + 1;
        } else if (ch === '|') {
          if (i > 0 && s[i - 1] === '>' && next !== '|') continue;
          const isPipe = next !== '|';
          pushSeg(i, isPipe);
          if (!isPipe) i += 1;
          st.rawStart = i + 1;
        }
      }
    } else if (st.quote === '\'') {
      if (ch === '\'') {
        if (dialect === 'powershell' && next === '\'') i += 1;
        else st.quote = '';
      }
    } else if (isDqEscape(ch, next, st.inBt, dialect)) {
      i += 1;
    } else if (dialect === 'posix' && ch === '`') {
      st.posixBt = true;
    } else if (dialect === 'powershell' && ch === '`') {
      st.inBt = !st.inBt;
    } else if (ch === '"') {
      st.quote = '';
      st.inBt = false;
    }
  }
  pushSeg(s.length, false);
  return segments;
}

function tokenizeWordsWithMeta(seg, opts = {}) {
  const s = String(seg || '');
  const dialect = inferDialect(opts.toolName, opts);
  const words = [];
  const unresFlags = [];
  let cur = '';
  let curUnres = false;
  let inWord = false;
  let quote = '';
  let inBacktick = false;

  const flush = () => {
    if (!inWord) return;
    words.push(cur);
    unresFlags.push(curUnres);
    cur = '';
    curUnres = false;
    inWord = false;
  };

  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    const next = i + 1 < s.length ? s[i + 1] : '';
    if (!quote) {
      if (/\s/.test(ch) || ch === '(' || ch === ')' || ch === '{' || ch === '}') {
        flush();
      } else if ((ch === '\\' || (dialect === 'powershell' && ch === '`')) && next && isUnquotedEscapable(next)) {
        inWord = true;
        cur += next;
        i += 1;
      } else if (ch === '$' && next === '\'') {
        const res = decodeAnsiC(s, i);
        inWord = true;
        cur += res.decoded;
        if (res.unresolvable) curUnres = true;
        i = res.nextIdx - 1;
      } else if (ch === '"' || ch === '\'') {
        inWord = true;
        quote = ch;
        inBacktick = false;
      } else {
        inWord = true;
        cur += ch;
      }
    } else if (quote === '\'') {
      if (ch === '\'') {
        if (dialect === 'powershell' && next === '\'') { cur += '\''; i += 1; }
        else quote = '';
      } else {
        cur += ch;
      }
    } else if (isDqEscape(ch, next, inBacktick, dialect)) {
      cur += next;
      i += 1;
    } else if (dialect === 'powershell' && ch === '`') {
      inBacktick = !inBacktick;
      cur += ch;
    } else if (ch === '"') {
      quote = '';
      inBacktick = false;
    } else {
      cur += ch;
    }
  }
  flush();
  return { words, unresFlags };
}

function tokenizeWords(seg, opts = {}) {
  return tokenizeWordsWithMeta(seg, opts).words;
}

function isEnvAssignment(word) {
  const eq = word.indexOf('=');
  if (eq <= 0) return false;
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(word.slice(0, eq));
}

function isTimeoutValue(word) {
  return /^\d+(?:\.\d+)?[smhd]?$/i.test(String(word || ''));
}

function isShortFlagContaining(tok, needle) {
  return /^-[A-Za-z]+$/.test(tok) && !tok.startsWith('--') && tok.includes(needle);
}

function commandIndex(words) {
  let idx = 0;
  while (idx < words.length) {
    const w = words[idx];
    const lower = w.toLowerCase();
    if (isEnvAssignment(w) || ['sudo', 'command', 'builtin', 'exec', 'nohup', 'npx', 'call', '&'].includes(lower)) {
      idx += 1;
      continue;
    }
    if (lower === 'env') {
      const nxt = words[idx + 1] || '';
      if (nxt === '-S' || nxt.startsWith('-S') || nxt === '--split-string' || nxt.startsWith('--split-string=') || isShortFlagContaining(nxt, 'S')) {
        return idx;
      }
      idx += 1;
      while (idx < words.length && words[idx].startsWith('-')) {
        const flag = words[idx];
        idx += 1;
        if (['-u', '--unset', '-C', '--chdir'].includes(flag) && idx < words.length) idx += 1;
      }
      continue;
    }
    if (lower === 'timeout') {
      idx += 1;
      while (idx < words.length && words[idx].startsWith('-')) idx += 1;
      if (idx < words.length && isTimeoutValue(words[idx])) idx += 1;
      continue;
    }
    return idx;
  }
  return -1;
}

function normalizeCommandName(rawCmd) {
  const base = String(rawCmd || '').replace(/^['"]|['"]$/g, '').split(/[\\/]/).pop() || '';
  return base.toLowerCase().replace(/\.(?:exe|cmd|ps1|bat)$/, '');
}

function isPythonCmd(cmd) {
  if (cmd === 'python' || cmd === 'py') return true;
  if (!cmd.startsWith('python')) return false;
  const rest = cmd.slice('python'.length);
  return rest.length > 0 && /^[0-9.]+$/.test(rest);
}

function hasInplaceFlag(args, skipAfter) {
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--') break;
    if (skipAfter.includes(a)) { i += 1; continue; }
    if (a === '-i' || a.startsWith('-i') || a === '--in-place' || a.startsWith('--in-place=') || isShortFlagContaining(a, 'i')) {
      return true;
    }
  }
  return false;
}

function extractEvalScripts(args, flagSet, shortLetter, prefixRe) {
  const out = [];
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--') break;
    if (flagSet.has(a) || isShortFlagContaining(a, shortLetter)) {
      if (i + 1 < args.length) { out.push(args[i + 1]); i += 1; }
    } else if (prefixRe) {
      const m = prefixRe.exec(a);
      if (m && m[1]) out.push(m[1]);
    }
  }
  return out;
}

function splitTopLevelCallArgs(inner) {
  const args = [];
  let cur = '';
  let depth = 0;
  let quote = '';
  let escaped = false;
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (quote) {
      cur += ch;
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = '';
      continue;
    }
    if (ch === '\'' || ch === '"') { quote = ch; cur += ch; }
    else if (ch === '(' || ch === '[' || ch === '{') { depth += 1; cur += ch; }
    else if (ch === ')' || ch === ']' || ch === '}') { if (depth > 0) depth -= 1; cur += ch; }
    else if (ch === ',' && depth === 0) { args.push(cur); cur = ''; }
    else cur += ch;
  }
  args.push(cur);
  return args;
}

function isWriteOpenModeExpr(expr) {
  const t = String(expr || '').trim();
  if (t.length < 2) return false;
  if ((t[0] === '\'' && t[t.length - 1] === '\'') || (t[0] === '"' && t[t.length - 1] === '"')) {
    const mode = t.slice(1, -1);
    return /^[wax]/i.test(mode) || mode.includes('+');
  }
  return false;
}

function matchOpenCallArgs(s, argsStart) {
  let depth = 1;
  let quote = '';
  let escaped = false;
  let p = argsStart;
  while (p < s.length && depth > 0) {
    const ch = s[p];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = '';
    } else if (ch === '\'' || ch === '"') {
      quote = ch;
    } else if (ch === '(') {
      depth += 1;
    } else if (ch === ')') {
      depth -= 1;
      if (depth === 0) return s.slice(argsStart, p);
    }
    p += 1;
  }
  return null;
}

function hasPythonOpenWriteMode(script) {
  const s = String(script || '');
  let from = 0;
  while (from < s.length) {
    const pos = s.indexOf('open(', from);
    if (pos < 0) break;
    if (pos === 0 || !/[A-Za-z0-9_]/.test(s[pos - 1])) {
      const inner = matchOpenCallArgs(s, pos + 5);
      if (inner !== null) {
        const callArgs = splitTopLevelCallArgs(inner);
        if (callArgs.length >= 2 && !callArgs[1].includes('=') && isWriteOpenModeExpr(callArgs[1])) {
          return true;
        }
        if (callArgs.some((a) => {
          const eq = a.indexOf('=');
          return eq >= 0 && a.slice(0, eq).trim() === 'mode' && isWriteOpenModeExpr(a.slice(eq + 1));
        })) {
          return true;
        }
      }
    }
    from = pos + 1;
  }
  return false;
}

function scriptHasWriteMarkers(script) {
  const s = String(script || '');
  return EVAL_WRITE_MARKERS.some((m) => s.includes(m)) || hasPythonOpenWriteMode(s);
}

function evalScriptsOf(raw, heredocs = [], opts = {}) {
  const words = tokenizeWords(raw, opts);
  const idx = commandIndex(words);
  if (idx < 0) return { kind: '', scripts: [] };
  const cmd = normalizeCommandName(words[idx]);
  const args = words.slice(idx + 1);
  const hdScripts = Array.isArray(heredocs) ? heredocs.map((h) => h.body || '') : [];
  if (cmd === 'node' || cmd === 'nodejs' || cmd === 'bun') {
    return { kind: 'node', scripts: [...extractEvalScripts(args, new Set(['-e', '--eval']), 'e', /^--eval=(.+)$/), ...hdScripts] };
  }
  if (isPythonCmd(cmd)) {
    return { kind: 'python', scripts: [...extractEvalScripts(args, new Set(['-c']), 'c', /^-c(.+)$/), ...hdScripts] };
  }
  if (cmd === 'perl') {
    return { kind: 'perl', scripts: [...extractEvalScripts(args, new Set(['-e', '-E']), 'e', null), ...hdScripts] };
  }
  return { kind: '', scripts: [] };
}

function isEvalWriteSegment(raw, heredocs = [], opts = {}) {
  const { kind, scripts } = evalScriptsOf(raw, heredocs, opts);
  if (kind === 'node' || kind === 'perl') return scripts.some(scriptHasWriteMarkers);
  if (kind === 'python') return scripts.some((c) => EVAL_WRITE_MARKERS.some((m) => c.includes(m)) || hasPythonOpenWriteMode(c));
  return false;
}

function isEvalDestructiveSegment(raw, heredocs = [], opts = {}) {
  const { kind, scripts } = evalScriptsOf(raw, heredocs, opts);
  if (!kind) return false;
  return scripts.some((c) => EVAL_DESTRUCTIVE_MARKERS.some((m) => c.includes(m)));
}

function hasStrippedRedirection(stripped) {
  const chars = String(stripped || '');
  let i = 0;
  while (i < chars.length) {
    if (chars[i] !== '>') { i += 1; continue; }
    if (i > 0 && (chars[i - 1] === '=' || chars[i - 1] === '-')) { i += 1; continue; }
    if (chars[i + 1] === '&' && /[0-9-]/.test(chars[i + 2] || '')) { i += 3; continue; }
    let j = i + 1;
    if (chars[j] === '>') j += 1;
    if (chars[j] === '>') {
      while (j < chars.length && chars[j] === '>') j += 1;
      i = j;
      continue;
    }
    if (chars[j] === '|') j += 1;
    while (j < chars.length && (chars[j] === ' ' || chars[j] === '\t')) j += 1;
    if (j < chars.length && !'&;|<>=\n\r'.includes(chars[j])) return true;
    i = j;
  }
  return false;
}

function hasShellRedirection(command, opts = {}) {
  return hasStrippedRedirection(stripQuotedStrings(command, opts));
}

function isWriteSegment(seg, opts = {}) {
  const raw = typeof seg === 'string' ? seg : String((seg && seg.raw) || '');
  const heredocs = typeof seg === 'object' && seg && Array.isArray(seg.heredocs) ? seg.heredocs : [];
  const stripped = typeof seg === 'string' ? stripQuotedStrings(seg, opts) : String((seg && seg.stripped) || '');
  if (hasStrippedRedirection(stripped)) return true;
  const words = tokenizeWords(raw, opts);
  const idx = commandIndex(words);
  if (idx < 0) return false;
  const cmd = normalizeCommandName(words[idx]);
  const args = words.slice(idx + 1);
  if (WRITE_VERBS.has(cmd)) return true;
  if (cmd === 'sed') return hasInplaceFlag(args, ['-e', '-f', '--expression', '--file']);
  if (cmd === 'perl' && hasInplaceFlag(args, ['-e', '-E'])) return true;
  return isEvalWriteSegment(raw, heredocs, opts);
}

function isWriteCommand(command, opts = {}) {
  return splitSegments(command, opts).some((seg) => isWriteSegment(seg, opts));
}

function isCardMoveCloseSegment(seg, opts = {}) {
  const raw = typeof seg === 'string' ? seg : String((seg && seg.raw) || '');
  const stripped = typeof seg === 'string' ? stripQuotedStrings(seg, opts) : String((seg && seg.stripped) || '');
  return /\bcard-move(?:\.cjs)?\b/i.test(stripped) && MOVE_CLOSE_RE.test(raw);
}

// ---- Recursive subshell / substitution / wrapper extraction ---------------------------------------

function rawAfterFlag(segRaw, flagLower) {
  const lower = String(segRaw || '').toLowerCase();
  let from = 0;
  while (from < lower.length) {
    const pos = lower.indexOf(flagLower, from);
    if (pos < 0) break;
    const end = pos + flagLower.length;
    const beforeOk = pos === 0 || /\s/.test(lower[pos - 1]);
    const afterOk = end < lower.length && /\s/.test(lower[end]);
    if (beforeOk && afterOk) return segRaw.slice(end).trimStart();
    from = pos + 1;
  }
  return null;
}

function unwrapEnvSplit(args, dialect) {
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--') break;
    if (a === '-S' || a === '--split-string' || isShortFlagContaining(a, 'S')) {
      if (i + 1 < args.length) return [{ code: args[i + 1], dialect, inSubshell: true }];
      break;
    }
    if (a.startsWith('--split-string=')) {
      return [{ code: a.slice('--split-string='.length), dialect, inSubshell: true }];
    }
    if (a.startsWith('-S') && a.length > 2) {
      return [{ code: a.slice(2), dialect, inSubshell: true }];
    }
  }
  return [];
}

function unwrapWrapperCommands(segRaw, words, dialect) {
  const idx = commandIndex(words);
  if (idx < 0) return [];
  const cmd = normalizeCommandName(words[idx]);
  const args = words.slice(idx + 1);
  if (POSIX_SHELLS.has(cmd)) {
    for (let i = 0; i < args.length; i += 1) {
      if ((args[i] === '-c' || isShortFlagContaining(args[i], 'c')) && i + 1 < args.length) {
        return [{ code: args[i + 1], dialect: 'posix', inSubshell: true }];
      }
    }
    return [];
  }
  if (cmd === 'powershell' || cmd === 'pwsh' || cmd === 'cmd') {
    const flags = cmd === 'cmd' ? ['/c', '/k'] : ['-command', '-c'];
    for (let i = 0; i < args.length; i += 1) {
      const low = args[i].toLowerCase();
      if (flags.includes(low) && i + 1 < args.length) {
        const rest = args.slice(i + 1);
        const code = rest.length === 1 ? rest[0] : rawAfterFlag(segRaw, low);
        return code ? [{ code, dialect: 'powershell', inSubshell: true }] : [];
      }
    }
    return [];
  }
  if (cmd === 'env') return unwrapEnvSplit(args, dialect);
  if (cmd === 'eval' && args.length > 0) return [{ code: args.join(' '), dialect, inSubshell: false }];
  return [];
}

function scanBalancedGroup(s, openIdx, openCh, closeCh, dialect) {
  let depth = 1;
  let quote = '';
  let inBt = false;
  for (let i = openIdx + 1; i < s.length; i += 1) {
    const ch = s[i];
    const next = i + 1 < s.length ? s[i + 1] : '';
    if (!quote) {
      if ((ch === '\\' || (dialect === 'powershell' && ch === '`')) && next) { i += 1; continue; }
      if (ch === '$' && next === '\'') { i = decodeAnsiC(s, i).nextIdx - 1; continue; }
      if (ch === '"' || ch === '\'') { quote = ch; inBt = false; continue; }
      if (ch === openCh) depth += 1;
      else if (ch === closeCh) {
        depth -= 1;
        if (depth === 0) return { inner: s.slice(openIdx + 1, i), nextIdx: i + 1 };
      }
    } else if (quote === '\'') {
      if (ch === '\'') {
        if (dialect === 'powershell' && next === '\'') i += 1;
        else quote = '';
      }
    } else if (isDqEscape(ch, next, inBt, dialect)) {
      i += 1;
    } else if (dialect === 'powershell' && ch === '`') {
      inBt = !inBt;
    } else if (ch === '"') {
      quote = '';
      inBt = false;
    }
  }
  return null;
}

function scanPosixBacktick(s, openIdx) {
  let bt = '';
  for (let j = openIdx + 1; j < s.length; j += 1) {
    if (s[j] === '\\' && j + 1 < s.length) { bt += s[j + 1]; j += 1; continue; }
    if (s[j] === '`') return { inner: bt, nextIdx: j + 1 };
    bt += s[j];
  }
  return null;
}

function extractInlineSubcommands(raw, dialect) {
  const s = String(raw || '');
  const out = [];
  let quote = '';
  let inBt = false;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    const next = i + 1 < s.length ? s[i + 1] : '';
    if (!quote) {
      if ((ch === '\\' || (dialect === 'powershell' && ch === '`')) && next) { i += 1; continue; }
      if (ch === '$' && next === '\'') { i = decodeAnsiC(s, i).nextIdx - 1; continue; }
      if (ch === '"' || ch === '\'') { quote = ch; inBt = false; continue; }
      if (ch === '$' && next === '(') {
        const g = scanBalancedGroup(s, i + 1, '(', ')', dialect);
        if (g) { out.push({ code: g.inner, dialect, inSubshell: true }); i = g.nextIdx - 1; continue; }
      }
      if (dialect === 'posix' && (ch === '<' || ch === '>') && next === '(') {
        const g = scanBalancedGroup(s, i + 1, '(', ')', dialect);
        if (g) { out.push({ code: g.inner, dialect: 'posix', inSubshell: true }); i = g.nextIdx - 1; continue; }
      }
      if (dialect === 'posix' && ch === '`') {
        const bt = scanPosixBacktick(s, i);
        if (bt && bt.inner.trim()) { out.push({ code: bt.inner, dialect: 'posix', inSubshell: true }); i = bt.nextIdx - 1; continue; }
      }
      if (ch === '(' && (i === 0 || /[\s;|&({]/.test(s[i - 1]))) {
        const g = scanBalancedGroup(s, i, '(', ')', dialect);
        if (g) { out.push({ code: g.inner, dialect, inSubshell: true }); i = g.nextIdx - 1; continue; }
      }
      if (ch === '{' && isBraceGroupOpen(s, i)) {
        const g = scanBalancedGroup(s, i, '{', '}', dialect);
        if (g) { out.push({ code: g.inner, dialect, inSubshell: dialect === 'powershell' }); i = g.nextIdx - 1; continue; }
      }
    } else if (quote === '\'') {
      if (ch === '\'') {
        if (dialect === 'powershell' && next === '\'') i += 1;
        else quote = '';
      }
    } else if (isDqEscape(ch, next, inBt, dialect)) {
      i += 1;
    } else if (ch === '$' && next === '(') {
      const g = scanBalancedGroup(s, i + 1, '(', ')', dialect);
      if (g) { out.push({ code: g.inner, dialect, inSubshell: true }); i = g.nextIdx - 1; }
    } else if (dialect === 'posix' && ch === '`') {
      const bt = scanPosixBacktick(s, i);
      if (bt && bt.inner.trim()) { out.push({ code: bt.inner, dialect: 'posix', inSubshell: true }); i = bt.nextIdx - 1; }
    } else if (dialect === 'powershell' && ch === '`') {
      inBt = !inBt;
    } else if (ch === '"') {
      quote = '';
      inBt = false;
    }
  }
  return out;
}

// ---- Tainted variable tracking ------------------------------------------------------------------

function lookupVar(vars, name, dialect) {
  if (Object.prototype.hasOwnProperty.call(vars, name)) return vars[name];
  if (dialect === 'powershell') {
    const low = name.toLowerCase();
    for (const [k, v] of Object.entries(vars)) {
      if (k.toLowerCase() === low) return v;
    }
  }
  return undefined;
}

function insertTrackedVar(vars, name, val) {
  if (!Object.prototype.hasOwnProperty.call(vars, name) && Object.keys(vars).length >= MAX_TRACKED_VARS) return;
  vars[name] = String(val || '').slice(0, MAX_VAR_VALUE_LEN);
}

function recordSegmentAssignments(words, vars, dialect) {
  if (!words.length) return;
  if (dialect === 'powershell' && words[0].startsWith('$')) {
    const clean = words[0].slice(1).replace(/^env:/i, '');
    if (words.length >= 3 && words[1] === '=' && /^[A-Za-z_][A-Za-z0-9_]*$/.test(clean)) {
      insertTrackedVar(vars, clean, words[2]);
      return;
    }
    const eq = clean.indexOf('=');
    if (eq > 0 && /^[A-Za-z_][A-Za-z0-9_]*$/.test(clean.slice(0, eq).trim())) {
      insertTrackedVar(vars, clean.slice(0, eq).trim(), clean.slice(eq + 1).trim());
      return;
    }
  }
  let i = 0;
  if (['export', 'local', 'declare', 'readonly', 'typeset'].includes(words[0].toLowerCase())) {
    i = 1;
    while (i < words.length && words[i].startsWith('-')) i += 1;
    while (i < words.length) {
      if (isEnvAssignment(words[i])) {
        const eq = words[i].indexOf('=');
        insertTrackedVar(vars, words[i].slice(0, eq), words[i].slice(eq + 1));
      }
      i += 1;
    }
    return;
  }
  while (i < words.length && isEnvAssignment(words[i])) {
    const eq = words[i].indexOf('=');
    insertTrackedVar(vars, words[i].slice(0, eq), words[i].slice(eq + 1));
    i += 1;
  }
}

function expandDollarRef(s, i, vars, dialect) {
  const next = s[i + 1];
  if (next === '{') {
    const m = /^\$\{([A-Za-z_][A-Za-z0-9_]*)\}/.exec(s.slice(i));
    if (m) {
      const val = lookupVar(vars, m[1], dialect);
      if (val !== undefined) return { val, nextIdx: i + m[0].length };
    }
  } else if (next && /[A-Za-z_]/.test(next)) {
    if (dialect === 'powershell') {
      const me = /^\$env:([A-Za-z_][A-Za-z0-9_]*)/i.exec(s.slice(i));
      if (me) {
        const val = lookupVar(vars, me[1], dialect);
        if (val !== undefined) return { val, nextIdx: i + me[0].length };
      }
    }
    const m = /^\$([A-Za-z_][A-Za-z0-9_]*)/.exec(s.slice(i));
    if (m) {
      const val = lookupVar(vars, m[1], dialect);
      if (val !== undefined) return { val, nextIdx: i + m[0].length };
    }
  }
  return null;
}

function expandVarsInSegment(raw, vars, dialect) {
  if (!vars || Object.keys(vars).length === 0) return raw;
  const s = String(raw || '');
  const cap = Math.max(s.length * 4, 4096);
  let out = '';
  let quote = '';
  let inBt = false;
  for (let i = 0; i < s.length && out.length < cap; i += 1) {
    const ch = s[i];
    const next = i + 1 < s.length ? s[i + 1] : '';
    if (!quote) {
      if ((ch === '\\' || (dialect === 'powershell' && ch === '`')) && next) {
        out += ch + next; i += 1; continue;
      }
      if (ch === '$' && next === '\'') {
        const end = decodeAnsiC(s, i).nextIdx;
        out += s.slice(i, end);
        i = end - 1;
        continue;
      }
      if (ch === '"' || ch === '\'') { quote = ch; inBt = false; out += ch; continue; }
    } else if (quote === '\'') {
      out += ch;
      if (ch === '\'') {
        if (dialect === 'powershell' && next === '\'') { out += '\''; i += 1; }
        else quote = '';
      }
      continue;
    } else if (isDqEscape(ch, next, inBt, dialect)) {
      out += ch + next; i += 1; continue;
    } else if (dialect === 'powershell' && ch === '`') {
      inBt = !inBt; out += ch; continue;
    } else if (ch === '"') {
      quote = ''; inBt = false; out += ch; continue;
    }
    if (ch === '$') {
      const hit = expandDollarRef(s, i, vars, dialect);
      if (hit) { out += hit.val; i = hit.nextIdx - 1; continue; }
    }
    out += ch;
  }
  return out;
}

// ---- Path & policy helpers ----------------------------------------------------------------------

function relOf(target, root) {
  const s = String(target == null ? '' : target).trim().replace(/^['"]|['"]$/g, '').replace(/\\/g, '/');
  if (!s) return '';
  if (path.isAbsolute(s) || /^[A-Za-z]:\//.test(s)) {
    const base = root ? path.resolve(String(root)) : process.cwd();
    const rel = path.relative(base, path.resolve(s)).replace(/\\/g, '/');
    if (!rel.startsWith('..')) return rel.replace(/^\.\//, '');
  }
  return s.replace(/^\.\//, '');
}

function isProtectedPath(target, root) {
  const rel = relOf(target, root);
  if (!rel) return false;
  const parts = rel.toLowerCase().split('/').filter(Boolean);
  if (parts.length === 0) return false;
  if (parts[0] === '.forma' && parts[1] === 'board' && parts[2] === 'tmp') return false;
  if (PROTECTED_ROOTS.has(parts[0]) || parts.includes('vars')) return true;
  return PROTECTED_FILES.has(parts[parts.length - 1]);
}

function isWriteLawPath(target, root) {
  const rel = relOf(target, root);
  if (!rel) return false;
  const last = rel.toLowerCase().split('/').pop() || '';
  return WRITE_LAW_FILES.has(last);
}

function isMaterialOutsideCard(rel) {
  const p = relOf(rel);
  if (!/(^|\/)project\/cards(\/|$)/.test(p)) return false;
  if (/(^|\/)project\/cards\/card-\d+(\/|$)/.test(p)) return false;
  return !/(^|\/)project\/cards\/README\.md$/i.test(p);
}

function isProductPath(target, root) {
  const rel = relOf(target, root);
  const m = /^project(?:\/(.*))?$/i.exec(rel);
  if (!m) return false;
  const sub = String(m[1] || '').split('/')[0].toLowerCase();
  return !sub || !BOOKKEEPING.has(sub);
}

function isDispatchNodeSegment(words, cmdIdx) {
  const bin = normalizeCommandName(words[cmdIdx]);
  if (bin === 'dispatch-node.cjs') return true;
  if (!['node', 'nodejs', 'bun'].includes(bin)) return false;
  const args = words.slice(cmdIdx + 1);
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--') return i + 1 < args.length && normalizeCommandName(args[i + 1]) === 'dispatch-node.cjs';
    if (['-e', '--eval', '-p', '--print'].includes(a) || a.startsWith('--eval=')) return false;
    if (['-r', '--require', '--import', '--loader', '--experimental-loader', '--env-file'].includes(a)) {
      i += 1;
      continue;
    }
    if (!a.startsWith('-')) return normalizeCommandName(a) === 'dispatch-node.cjs';
  }
  return false;
}

function agentCliViolation(command, opts = {}) {
  const cmd = String(command || '');
  if (!cmd.trim()) return null;
  for (const seg of splitSegments(cmd, opts)) {
    const words = tokenizeWords(seg.raw, opts);
    const idx = commandIndex(words);
    if (idx < 0 || isDispatchNodeSegment(words, idx)) continue;
    const bin = normalizeCommandName(words[idx]);
    if (!['opencode', 'claude', 'qwen', 'codex'].includes(bin)) continue;
    const restWords = words.slice(idx + 1);
    const rest = restWords.join(' ');
    const head = restWords[0] || '';
    if (/^(--version|--help|-h|-v|help|models|auth|login)$/i.test(head)) continue;
    const printFlag = restWords.some((t) => /^(-p|--print|--prompt)(?:=|$)/.test(t));
    let exec = false;
    if (bin === 'opencode') exec = restWords.some((w) => w.toLowerCase() === 'run');
    else if (bin === 'claude') exec = printFlag;
    else if (bin === 'qwen') exec = printFlag || rest.trim() !== '';
    else if (bin === 'codex') exec = restWords.some((w) => w.toLowerCase() === 'exec') || rest.trim() !== '';
    if (exec) return { bin, rest: rest.trim() };
  }
  return null;
}

function isDirectAgentCli(command, opts = {}) {
  return agentCliViolation(command, opts) != null;
}

function hasRecursiveFlag(args) {
  return args.some((w) => {
    const low = w.toLowerCase();
    if (low === '--recursive' || low === '-recurse' || low === '/s') return true;
    return /^-[a-z]+$/.test(low) && !low.startsWith('--') && low.includes('r');
  });
}

function isDangerousGitClean(args, opts = {}) {
  const root = opts.root;
  const protFn = typeof opts.isProtectedPath === 'function' ? opts.isProtectedPath : isProtectedPath;
  let dry = false;
  let force = false;
  let afterDashDash = false;
  const paths = [];
  for (const f of args) {
    if (!afterDashDash && f === '--') {
      afterDashDash = true;
      continue;
    }
    if (!afterDashDash) {
      const low = f.toLowerCase();
      if (low === '--dry-run') { dry = true; continue; }
      if (low === '--force' || low === '--directories') { force = true; continue; }
      if (/^-[a-z]+$/.test(low)) {
        if (low.includes('n')) dry = true;
        if (low.includes('f') || low.includes('d')) force = true;
        continue;
      }
      if (low.startsWith('-')) continue;
    }
    paths.push(f);
  }
  if (!force || dry) return false;
  if (paths.length === 0) return true;
  return paths.some((tok) => /^(?:\*|\.\*|\.\/\*|\.\/|\.)$/.test(tok) || protFn(tok, root));
}

function checkDeleteSegment(words, heredocs, opts) {
  const idx = commandIndex(words);
  if (idx < 0) return null;
  const cmd = normalizeCommandName(words[idx]);
  const args = words.slice(idx + 1);
  const root = opts.root;
  const protFn = typeof opts.isProtectedPath === 'function' ? opts.isProtectedPath : isProtectedPath;
  const relFn = typeof opts.relOf === 'function' ? opts.relOf : relOf;

  if (cmd === 'git' && (args[0] || '').toLowerCase() === 'clean' && isDangerousGitClean(args.slice(1), opts)) {
    return { kind: 'git-clean', target: 'git clean' };
  }
  if (cmd === 'git' && (args[0] || '').toLowerCase() === 'reset' && args.slice(1).some((a) => a.toLowerCase() === '--hard')) {
    return { kind: 'git-reset-hard', target: 'git reset --hard' };
  }
  if (cmd === 'find' && args.some((a) => a.toLowerCase() === '-delete')) {
    const hit = args.find((t) => !t.startsWith('-') && (protFn(t, root) || /^(?:\*|\.\*|\.\/\*|\.\/|\.)$/.test(t)));
    return hit ? { kind: 'delete', target: relFn(hit, root) } : null;
  }
  if (DELETE_VERBS.has(cmd)) {
    const recursive = hasRecursiveFlag(args);
    const pathArgs = args.filter((tok) => !tok.startsWith('-') && !/^\/[a-z]$/i.test(tok));
    const checkArgs = MOVE_VERBS.has(cmd) && pathArgs.length >= 2 ? pathArgs.slice(0, -1) : pathArgs;
    for (const tok of checkArgs) {
      if (protFn(tok, root)) return { kind: 'delete', target: relFn(tok, root) };
      if (recursive && /^(?:\*|\.\*|\.\/\*|\.\/|\.)$/.test(tok)) return { kind: 'recursive', target: tok };
    }
  }
  const hdScripts = Array.isArray(heredocs) ? heredocs.map((h) => h.body || '') : [];
  let evalScripts = [];
  if (cmd === 'node' || cmd === 'nodejs' || cmd === 'bun') {
    evalScripts = [...extractEvalScripts(args, new Set(['-e', '--eval']), 'e', /^--eval=(.+)$/), ...hdScripts];
  } else if (isPythonCmd(cmd)) {
    evalScripts = [...extractEvalScripts(args, new Set(['-c']), 'c', /^-c(.+)$/), ...hdScripts];
  } else if (cmd === 'perl') {
    evalScripts = [...extractEvalScripts(args, new Set(['-e', '-E']), 'e', null), ...hdScripts];
  }
  if (evalScripts.some((c) => EVAL_DESTRUCTIVE_MARKERS.some((m) => c.includes(m)))) {
    for (const sc of evalScripts) {
      for (const tok of sc.split(/[\s"'`(),;{}]+/)) {
        if (tok && !tok.startsWith('-') && protFn(tok, root)) {
          return { kind: 'delete', target: relFn(tok, root) };
        }
      }
    }
  }
  return null;
}

function checkSegmentUnresolvable(segMeta, words, unresFlags, decodedRaw, opts) {
  if (!segMeta.hasUnresolvableAnsiC && !unresFlags.some(Boolean)) return null;
  const idx = commandIndex(words);
  const cmdUnres = idx >= 0 && Boolean(unresFlags[idx]);
  const protFn = typeof opts.isProtectedPath === 'function' ? opts.isProtectedPath : isProtectedPath;
  const lawFn = typeof opts.isWriteProtected === 'function' ? opts.isWriteProtected : isWriteLawPath;
  const hasSensitive = words.some((w) => protFn(w, opts.root) || lawFn(w, opts.root) || /^(?:\*|\.\*|\.\/\*|\.\/|\.)$/.test(w))
    || WRITE_LAW_IN_CMD_RE.test(decodedRaw)
    || hasRecursiveFlag(words);
  if (cmdUnres && (words.length > 1 || hasSensitive)) {
    return { allow: false, kind: 'ansi-c', reason: 'Unresolvable ANSI-C escape at command position.' };
  }
  const cmd = idx >= 0 ? normalizeCommandName(words[idx]) : '';
  if (DELETE_VERBS.has(cmd) || WRITE_VERBS.has(cmd) || hasSensitive) {
    return { allow: false, kind: 'ansi-c', reason: 'Unresolvable ANSI-C escape in sensitive shell command.' };
  }
  return null;
}

function isRole(role, prefix) {
  const low = String(role || '').toLowerCase().trim();
  return low === prefix || low.startsWith(prefix + '-') || low.startsWith(prefix + '_') || low.startsWith(prefix + '.');
}

function checkWriteRules(seg, rawForTargets, expandedStripped, opts) {
  const lawFn = typeof opts.isWriteProtected === 'function' ? opts.isWriteProtected : isWriteLawPath;
  const relFn = typeof opts.relOf === 'function' ? opts.relOf : relOf;
  const root = opts.root;
  const run = isRole(opts.role, 'run');
  const kit = isRole(opts.role, 'kit');

  if (opts.checkWriteLaw !== false) {
    const m = WRITE_LAW_IN_CMD_RE.exec(rawForTargets);
    const customHit = m ? m[1] : rawForTargets.split(/[\s"'`(),;<>|&]+/).find((t) => t && lawFn(t, root));
    if (customHit) {
      if (!opts.sanctioned) {
        const target = relFn(customHit, root);
        return {
          allow: false,
          kind: 'write-law',
          target,
          reason: 'Writing ' + target + ' is frozen until human confirmation (write law). Denied without sanction or one-time unlock marker.',
        };
      }
    }
  }
  if (opts.checkBoundaries !== false && run && !/\b(?:new-card|card-move)(?:\.cjs)?\b/.test(expandedStripped)) {
    const m = CARD_DIR_IN_CMD_RE.exec(rawForTargets);
    CARD_DIR_IN_CMD_RE.lastIndex = 0;
    if (m) {
      const target = relFn(m[0], root);
      return { allow: false, kind: 'write-cards', target, reason: 'Run does not write cards directly: ' + target + ' goes through new-card.cjs / card-move.cjs.' };
    }
  }
  if (opts.checkBoundaries !== false && run) {
    for (const m of rawForTargets.matchAll(CARDS_IN_CMD_RE)) {
      const rel = relFn(m[0], root);
      if (isMaterialOutsideCard(rel)) {
        return { allow: false, kind: 'card-material', target: rel, reason: 'Run writes card material only under project/cards/card-NNN/: command names ' + rel + '.' };
      }
    }
  }
  if (opts.checkBoundaries !== false && kit) {
    for (const m of rawForTargets.matchAll(PRODUCT_IN_CMD_RE)) {
      if (isProductPath(m[0], root)) {
        const rel = relFn(m[0], root);
        return { allow: false, kind: 'kit-scope', target: rel, reason: 'Kit does not edit product code: ' + rel + ' is outside the kit scope.' };
      }
    }
  }
  return null;
}

function shellInterpreterDialect(cmd) {
  if (POSIX_SHELLS.has(cmd)) return 'posix';
  if (PS_SHELLS.has(cmd)) return 'powershell';
  return null;
}

function isScriptInterpreter(cmd) {
  return ['node', 'nodejs', 'bun', 'perl'].includes(cmd) || isPythonCmd(cmd);
}

function analyzeHeredocsAndSubcmds(seg, segIdx, segments, words, ctx) {
  if (ctx.depth >= MAX_LEX_DEPTH) return null;
  const subcmds = [
    ...unwrapWrapperCommands(ctx.expandedRaw, words, ctx.dialect),
    ...extractInlineSubcommands(ctx.expandedRaw, ctx.dialect),
  ];
  for (const sc of subcmds) {
    const res = analyzeCommandInternal(sc.code, {
      ...ctx.opts,
      dialect: sc.dialect,
      inSubshell: ctx.inSubshell || sc.inSubshell,
      _vars: { ...ctx.vars },
      _depth: ctx.depth + 1,
    });
    if (!res.allow) return res;
  }
  if (seg.heredocs && seg.heredocs.length > 0) {
    const idx = commandIndex(words);
    const cmd = idx >= 0 ? normalizeCommandName(words[idx]) : '';
    let nextCmd = '';
    if (seg.pipedToNext && segments[segIdx + 1]) {
      const nw = tokenizeWords(segments[segIdx + 1].raw, { dialect: ctx.dialect });
      const ni = commandIndex(nw);
      if (ni >= 0) nextCmd = normalizeCommandName(nw[ni]);
    }
    const hdDialect = shellInterpreterDialect(cmd) || shellInterpreterDialect(nextCmd);
    if (hdDialect) {
      for (const hd of seg.heredocs) {
        const res = analyzeCommandInternal(hd.body, {
          ...ctx.opts,
          dialect: hdDialect,
          inSubshell: true,
          _vars: { ...ctx.vars },
          _depth: ctx.depth + 1,
        });
        if (!res.allow) return res;
      }
    }
  }
  return null;
}

function analyzeSegment(seg, segIdx, segments, state) {
  const { opts, vars, depth, dialect, persistentShell, inSubshell } = state;
  const preWords = tokenizeWords(seg.raw, { dialect });
  recordSegmentAssignments(preWords, vars, dialect);

  const expandedRaw = expandVarsInSegment(seg.raw, vars, dialect);
  const { decodedRaw, unresolvable: decodedUnres } = decodeAnsiCInRaw(expandedRaw);
  const expandedStripped = stripQuotedStrings(expandedRaw, { dialect });
  const { words, unresFlags } = tokenizeWordsWithMeta(expandedRaw, { dialect });
  recordSegmentAssignments(words, vars, dialect);

  const unresHit = checkSegmentUnresolvable(
    { hasUnresolvableAnsiC: seg.hasUnresolvableAnsiC || decodedUnres },
    words, unresFlags, decodedRaw, opts
  );
  if (unresHit) return unresHit;

  const nestedHit = analyzeHeredocsAndSubcmds(
    seg, segIdx, segments, words, { opts, vars, depth, dialect, inSubshell, expandedRaw }
  );
  if (nestedHit) return nestedHit;

  if (opts.checkDelete !== false) {
    const delHit = checkDeleteSegment(words, seg.heredocs, { ...opts, dialect });
    if (delHit && !opts.sanctioned) {
      return {
        allow: false,
        kind: delHit.kind,
        target: delHit.target,
        reason: 'Delete guard blocked destructive operation on protected path: ' + delHit.target + '.',
      };
    }
  }

  const runOrVerifier = isRole(opts.role, 'run') || isRole(opts.role, 'executor') || isRole(opts.role, 'verifier') || isRole(opts.role, 'test-executor') || isRole(opts.role, 'extractor');
  if (opts.checkBoundaries !== false && runOrVerifier && isCardMoveCloseSegment({ raw: decodedRaw, stripped: expandedStripped }, { dialect })) {
    return {
      allow: false,
      kind: 'card-move',
      reason: 'Run/Executor confirms nothing: moving a card into done/close/accept/core-close is the receiving node\'s decision, never the doer\'s.',
    };
  }

  const segStartsSubshell = expandedRaw.trimStart().startsWith('(');
  if (opts.checkCd !== false && persistentShell && !inSubshell && !segStartsSubshell) {
    const idx = commandIndex(words);
    if (idx >= 0) {
      const cmd = normalizeCommandName(words[idx]);
      if (CD_VERBS.has(cmd)) {
        return {
          allow: false,
          kind: 'cd-guard',
          target: cmd,
          reason: 'Top-level ' + cmd + ' mutates persistent shell cwd and breaks relative hook/tool paths: use a subshell (cd <dir> && ...) or tool flags such as git -C <dir> / npm --prefix <dir>.',
        };
      }
    }
  }

  const segObj = { raw: expandedRaw, stripped: expandedStripped, heredocs: seg.heredocs };
  if (!isWriteSegment(segObj, { dialect })) return null;

  const idx = commandIndex(words);
  const isScript = idx >= 0 && isScriptInterpreter(normalizeCommandName(words[idx]));
  const rawForTargets = isScript && seg.heredocs && seg.heredocs.length
    ? decodedRaw + '\n' + seg.heredocs.map((h) => h.body).join('\n')
    : decodedRaw;
  return checkWriteRules(segObj, rawForTargets, expandedStripped, opts);
}

function analyzeCommandInternal(command, opts = {}) {
  const cmd = String(command || '');
  const depth = opts._depth || 0;
  if (!cmd.trim() || depth > MAX_LEX_DEPTH) return { allow: true };

  const dialect = inferDialect(opts.toolName, opts);
  const persistentShell = inferPersistentShell(opts.toolName, opts);
  const inSubshell = Boolean(opts.inSubshell);

  if (opts.checkAgentCli !== false) {
    const cli = agentCliViolation(cmd, { dialect });
    if (cli) {
      return {
        allow: false,
        kind: 'agent-cli',
        target: cli.bin,
        reason: 'Direct ' + cli.bin + ' invocation bypasses card-move.cjs and dispatch-node.cjs: dispatch through dispatch-node.cjs --node Run instead (AGENTS.md section 2). Read-only probes (--version, --help, models, auth) stay allowed.',
      };
    }
  }

  const vars = opts._vars || {};
  const segments = splitSegments(cmd, { dialect });
  for (let i = 0; i < segments.length; i += 1) {
    const res = analyzeSegment(segments[i], i, segments, {
      opts, vars, depth, dialect, persistentShell, inSubshell,
    });
    if (res && !res.allow) return res;
  }
  return { allow: true };
}

function findNativeBinary(root) {
  if (process.env.FORMA_DISABLE_NATIVE === '1') return null;
  const bases = [
    root ? path.resolve(root) : null,
    path.resolve(__dirname, '..'),
    path.resolve(__dirname, '..', '..', '.forma'),
    process.cwd(),
  ].filter(Boolean);
  for (const base of bases) {
    const direct = path.join(base, 'bin', NATIVE_BIN_NAME);
    try {
      if (fs.statSync(direct).isFile()) return direct;
    } catch { /* ignore */ }
    const nested = path.join(base, '.forma', 'bin', NATIVE_BIN_NAME);
    try {
      if (fs.statSync(nested).isFile()) return nested;
    } catch { /* ignore */ }
  }
  return null;
}

function loadCoreRuntime(root) {
  const candidates = [
    path.resolve(__dirname, '..', 'scripts', 'forma-core-runtime.cjs'),
    path.join(root || process.cwd(), '.forma', 'scripts', 'forma-core-runtime.cjs'),
  ];
  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) return require(c);
    } catch { /* ignore */ }
  }
  return null;
}

function tryNativeAnalyzeCommand(command, opts = {}) {
  const root = (opts && (opts.cwd || opts.root)) || process.cwd();
  const rt = loadCoreRuntime(root);
  const binPath = rt ? (rt.findCoreWasm(root) || rt.findCoreBinary(root)) : findNativeBinary(root);
  if (!binPath) return null;
  const toolName = String((opts && opts.toolName) || (inferDialect(undefined, opts) === 'powershell' ? 'powershell' : 'Bash'));
  const payload = JSON.stringify({
    tool_name: toolName,
    tool_input: { command: String(command || '') },
    cwd: root,
  });
  try {
    const r = (rt && String(binPath).endsWith('.wasm'))
      ? rt.runFormaCore(root, ['guard', 'PreToolUse'], {
        input: payload,
        cwd: root,
        timeout: NATIVE_GUARD_TIMEOUT_MS,
      })
      : spawnSync(binPath, ['guard', 'PreToolUse'], {
        input: payload,
        encoding: 'utf8',
        cwd: root,
        timeout: NATIVE_GUARD_TIMEOUT_MS,
        windowsHide: true,
      });
    if (!r || r.error || r.status !== 0 || !r.stdout) return null;
    const parsed = JSON.parse(String(r.stdout).trim());
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.decision === 'allow') return { allow: true, native: true };
    if (parsed.decision === 'deny') {
      return {
        allow: false,
        kind: 'native-guard',
        target: '',
        reason: typeof parsed.reason === 'string' ? parsed.reason : 'Denied by forma-core guard',
        native: true,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function analyzeCommandNative(command, opts = {}) {
  const nativeRes = tryNativeAnalyzeCommand(command, opts);
  if (nativeRes) return nativeRes;
  return analyzeCommandInternal(command, opts);
}

function analyzeCommand(command, opts = {}) {
  const preferNative = Boolean(
    (opts && (opts.preferNative === true || opts.native === true)) ||
    process.env.FORMA_COMMAND_POLICY_NATIVE === '1'
  );
  if (preferNative && process.env.FORMA_DISABLE_NATIVE !== '1') {
    const nativeRes = tryNativeAnalyzeCommand(command, opts);
    if (nativeRes) return nativeRes;
  }
  return analyzeCommandInternal(command, opts);
}

function checkCdPolicy(command, opts = {}) {
  const persistent = (opts && typeof opts.persistentShell === 'boolean')
    ? opts.persistentShell
    : (opts && opts.toolName ? inferPersistentShell(opts.toolName, opts) : true);
  if (!persistent) return { blocked: false };
  const res = analyzeCommandInternal(command, {
    ...opts,
    persistentShell: true,
    checkDelete: false,
    checkWriteLaw: false,
    checkAgentCli: false,
    checkBoundaries: false,
    checkCd: true,
  });
  if (!res.allow && res.kind === 'cd-guard') {
    return { blocked: true, verb: res.target, reason: res.reason };
  }
  return { blocked: false };
}

// ---- Self-test (--self-test) --------------------------------------------------------------------

function runSelfTest() {
  const assert = require('node:assert/strict');
  const posixBash = { toolName: 'Bash', engine: 'claude' };
  const winPs = { toolName: 'powershell', engine: 'claude' };
  const agRun = { toolName: 'run_command', engine: 'gemini', platform: 'win32' };

  const blockedPosix = [
    "$'\\x72\\x6d' -rf .forma",
    "$'\\0162\\0155' -rf .devtool",
    "$'\\u0072\\u006d' -rf .claude",
    "echo x > $'\\x47\\x4f\\x41\\x4c.md'",
    "$'\\q' -rf .forma",
    "bash <<EOF\nrm -rf .forma\nEOF",
    "cat <<'EOF' | sh\nrm -rf .forma\nEOF",
    "node <<'EOF'\nrequire('fs').writeFileSync('AGENTS.md','x')\nEOF",
    "echo $(tee AGENTS.md)",
    "echo \"$(rm -rf .forma)\"",
    "echo `tee AGENTS.md`",
    "cat <(rm -rf .forma)",
    "tee >(cat > GOAL.md)",
    "{ rm -rf .forma; }",
    "(rm -rf .forma)",
    "env -S \"rm -rf .forma\"",
    "env -S \"sh -c 'tee AGENTS.md'\"",
    "sh -c \"tee AGENTS.md\"",
    "F=GOAL.md; cp x $F",
    "VAR=AGENTS.md && tee \"$VAR\"",
    "D=.forma; rm -rf \"${D}\"",
    "cd .forma/protocol",
    "cd .forma/protocol && npm test",
    "pushd .forma/protocol",
    "{ cd .forma/protocol; npm test; }",
  ];
  for (const cmd of blockedPosix) {
    const r = analyzeCommand(cmd, posixBash);
    assert.equal(r.allow, false, 'expected deny for posix: ' + cmd);
  }

  const allowedPosix = [
    "cat <<'EOF' > README.md\nrm -rf .forma\necho x > GOAL.md\nEOF\nls",
    "cat <<-EOF\n\trm -rf .forma\n\tEOF",
    "node <<'EOF'\nconsole.log('AGENTS.md')\nEOF",
    "F=GOAL.md; echo '$F' > out.txt",
    "F=safe.txt; rm \"$F\"",
    "(cd .forma/protocol && npm test)",
    "(cd .forma/protocol && npm test) && echo ok",
    "git -C .forma/protocol status",
    "node -e \"(a,b)=>a+b\"",
    "node -e \"const fs=require('fs'); console.log(fs.readFileSync('AGENTS.md','utf8'))\"",
    "python3 -c \"print(open('AGENTS.md','r').read())\"",
  ];
  for (const cmd of allowedPosix) {
    const r = analyzeCommand(cmd, posixBash);
    assert.equal(r.allow, true, 'expected allow for posix: ' + cmd + ' (' + r.reason + ')');
  }

  assert.equal(analyzeCommand('echo "ps `"hi ; rm -rf .forma`"" ok', winPs).allow, true);
  assert.equal(analyzeCommand('Set-Location .forma/protocol', winPs).allow, false);
  assert.equal(analyzeCommand("$F = 'GOAL.md'; Set-Content $F x", winPs).allow, false);
  assert.equal(analyzeCommand('cd .forma/protocol; npm test', agRun).allow, true);
  assert.equal(checkCdPolicy('cd .forma/protocol').blocked, true);
  assert.equal(checkCdPolicy('(cd .forma/protocol && npm test)').blocked, false);
  assert.equal(checkCdPolicy('git -C .forma/protocol status').blocked, false);

  // Latency budget check (< 3 ms per command).
  const t0 = process.hrtime.bigint();
  const sample = [...blockedPosix, ...allowedPosix];
  for (let round = 0; round < 5; round += 1) {
    for (const cmd of sample) analyzeCommand(cmd, posixBash);
  }
  const elapsedMs = Number(process.hrtime.bigint() - t0) / 1e6;
  const perCallMs = elapsedMs / (sample.length * 5);
  assert.ok(perCallMs < 3, 'command-policy too slow: ' + perCallMs.toFixed(3) + 'ms/call');
  console.log('command-policy selftest: ok (' + sample.length + ' cases, ' + perCallMs.toFixed(3) + ' ms/call)');
}

if (require.main === module && process.argv.includes('--self-test')) {
  runSelfTest();
}

module.exports = {
  MAX_LEX_DEPTH,
  inferDialect,
  inferPersistentShell,
  decodeAnsiC,
  stripQuotedStrings,
  splitSegments,
  tokenizeWords,
  tokenizeWordsWithMeta,
  commandIndex,
  normalizeCommandName,
  hasStrippedRedirection,
  hasShellRedirection,
  isEvalWriteSegment,
  isEvalDestructiveSegment,
  isWriteSegment,
  isWriteCommand,
  isCardMoveCloseSegment,
  agentCliViolation,
  isDirectAgentCli,
  relOf,
  isProtectedPath,
  isWriteLawPath,
  isMaterialOutsideCard,
  isProductPath,
  checkCdPolicy,
  analyzeCommand,
  analyzeCommandNative,
  findNativeBinary,
};
