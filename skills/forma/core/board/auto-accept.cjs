#!/usr/bin/env node
'use strict';

/**
 * auto-accept - Triple Lock verifier for autonomous card acceptance (auto_verified_human_on_alert).
 *
 * Three mandatory barriers before a card can auto-accept without human sign-off:
 *   1. physicalCheck: >= 1 machine check: clause, 0 exception: bypasses, check-ready.cjs exit 0.
 *   2. frozenLock: .forma/living/task-clean/<cardCode>.check-lock.json matches current check: clauses
 *      and SHA-256 digests of all existing repo files referenced inside check: clauses.
 *   3. blindArbiter: cross-family blind arbiter JSON has verdict === "PASS", crossFamily === true,
 *      and confidence >= 0.8.
 *
 * CLI:
 *   node .forma/board/auto-accept.cjs --lock <cardCode> [--root <dir>] [--json]
 *   node .forma/board/auto-accept.cjs --evaluate <cardCode> [--root <dir>] [--arbiter-file <path>] [--skip-run-checks] [--json]
 *   node .forma/board/auto-accept.cjs --self-test
 *
 * Pure Node.js, strict 7-bit ASCII (prohibition 19), zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const INTERPRETERS = new Set([
  'node', 'npm', 'npx', 'pnpm', 'yarn', 'deno', 'bun',
  'python', 'python3', 'sh', 'bash', 'cmd', 'powershell', 'pwsh',
]);

const TASK_HEADING_RE = /^##[ \t]+(?:Task|\u0417\u0430\u0434\u0430\u0447\u0430)(?:[ \t]*<!--\s*k:zone\.task\s*-->)?[ \t]*$/i;
const HISTORY_HEADING_RE = /^##[ \t]+(?:History|\u0418\u0441\u0442\u043e\u0440\u0438\u044f)(?:[ \t]*<!--\s*k:zone\.history\s*-->)?[ \t]*$/i;

function normalizeCardCode(card) {
  const s = String(card || '').trim();
  if (!s) return null;
  const numOnly = /^(?:card-)?(\d+)$/i.exec(s);
  if (numOnly) return 'card-' + numOnly[1].padStart(3, '0');
  const slugged = /^(card-\d+)(?:-.+)?(?:\.md)?$/i.exec(s);
  if (slugged) {
    const digits = slugged[1].slice(5);
    return 'card-' + digits.padStart(3, '0');
  }
  return null;
}

function findActiveCard(root, cardCode) {
  const norm = normalizeCardCode(cardCode);
  if (!norm) return null;
  const dir = path.join(root, '.devtool', 'features');
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return null;
  }
  const matches = entries
    .filter((e) => e.isFile() && (e.name === norm + '.md' || (e.name.startsWith(norm + '-') && e.name.endsWith('.md'))))
    .map((e) => e.name)
    .sort();
  if (!matches.length) return null;
  const filePath = path.join(dir, matches[0]);
  let text = '';
  try {
    text = fs.readFileSync(filePath, 'utf8');
  } catch {
    return null;
  }
  return {
    cardCode: norm,
    fileName: matches[0],
    filePath,
    relPath: path.relative(root, filePath).replace(/\\/g, '/'),
    text,
  };
}

function extractZoneBody(text, headingRe) {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  const start = lines.findIndex((l) => headingRe.test(l) || (headingRe === TASK_HEADING_RE && /<!--\s*k:zone\.task\s*-->/.test(l)) || (headingRe === HISTORY_HEADING_RE && /<!--\s*k:zone\.history\s*-->/.test(l)));
  if (start < 0) return null;
  let end = lines.findIndex((l, idx) => idx > start && /^##\s+/.test(l));
  if (end < 0) end = lines.length;
  return lines.slice(start + 1, end).join('\n').trim();
}

function extractCriterion(input) {
  const raw = String(input || '').replace(/\r\n/g, '\n');
  const taskBody = extractZoneBody(raw, TASK_HEADING_RE);
  if (taskBody === null) return raw;
  for (const line of taskBody.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || !trimmed.includes('|')) continue;
    const parts = trimmed.split('|').map((s) => s.trim());
    if (parts.length === 5) return parts[2];
    if (parts.length === 6) return parts[3];
    if (parts.length >= 4) {
      const hit = parts.find((p) => /\bcheck:|\bverdict:/i.test(p));
      if (hit) return hit;
      return parts[2];
    }
  }
  return taskBody;
}

function splitUnquotedSemicolons(input) {
  const s = String(input || '');
  const parts = [];
  let cur = '';
  let quote = null;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quote) {
      if (ch === '\\' && i + 1 < s.length && (quote === '"' || s[i + 1] === "'" || s[i + 1] === '\\')) {
        cur += ch + s[++i];
        continue;
      }
      if (ch === quote) quote = null;
      cur += ch;
      continue;
    }
    if (ch === '\\' && i + 1 < s.length && (s[i + 1] === ';' || s[i + 1] === '"' || s[i + 1] === "'" || s[i + 1] === '\\')) {
      cur += ch + s[++i];
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === ';') {
      parts.push(cur);
      cur = '';
      continue;
    }
    cur += ch;
  }
  parts.push(cur);
  return parts;
}

function findUnquotedCheck(segment) {
  let quote = null;
  for (let i = 0; i < segment.length; i++) {
    const ch = segment[i];
    if (quote) {
      if (ch === '\\' && i + 1 < segment.length && (quote === '"' || segment[i + 1] === "'" || segment[i + 1] === '\\')) {
        i++;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '\\' && i + 1 < segment.length && (segment[i + 1] === '"' || segment[i + 1] === "'" || segment[i + 1] === '\\')) {
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if ((i === 0 || !/[A-Za-z0-9_-]/.test(segment[i - 1])) && segment.startsWith('check:', i)) return i;
  }
  return -1;
}

function extractCheckClauses(input) {
  const criterion = extractCriterion(input);
  const clauses = [];
  for (const line of String(criterion || '').split(/\r?\n/)) {
    for (const part of splitUnquotedSemicolons(line)) {
      const idx = findUnquotedCheck(part);
      if (idx < 0) continue;
      const cmd = part.slice(idx + 'check:'.length).trim().replace(/\s+/g, ' ');
      if (cmd) clauses.push(cmd);
    }
  }
  return clauses;
}

function tokenizeCommand(cmd) {
  const s = String(cmd || '');
  const tokens = [];
  let cur = '';
  let quote = null;
  let hasToken = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quote) {
      if (ch === '\\' && i + 1 < s.length && (quote === '"' || s[i + 1] === '\\')) {
        cur += s[++i];
        continue;
      }
      if (ch === quote) {
        quote = null;
        continue;
      }
      cur += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      hasToken = true;
      continue;
    }
    if (/\s/.test(ch)) {
      if (hasToken || cur.length > 0) {
        tokens.push(cur);
        cur = '';
        hasToken = false;
      }
      continue;
    }
    cur += ch;
    hasToken = true;
  }
  if (hasToken || cur.length > 0) tokens.push(cur);
  return tokens;
}

function extractReferencedTestFiles(clausesOrInput, root = process.cwd()) {
  const base = path.resolve(root || process.cwd());
  let clauses;
  if (Array.isArray(clausesOrInput)) {
    clauses = clausesOrInput.map((c) => String(c || '').trim()).filter(Boolean);
  } else {
    const extracted = extractCheckClauses(clausesOrInput);
    clauses = extracted.length > 0
      ? extracted
      : (String(clausesOrInput || '').trim() ? [String(clausesOrInput || '').trim()] : []);
  }
  const found = new Set();
  const tryCandidate = (raw) => {
    if (!raw) return;
    const clean = String(raw).trim().replace(/^["']|["']$/g, '').replace(/^[./\\]+(?=\.\.|[A-Za-z0-9_])/, '');
    if (!clean) return;
    const baseName = path.basename(clean).toLowerCase();
    if (INTERPRETERS.has(baseName)) return;
    const abs = path.resolve(base, clean);
    const rel = path.relative(base, abs);
    if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return;
    try {
      if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
        found.add(rel.replace(/\\/g, '/'));
      }
    } catch { /* ignore inaccessible candidates */ }
  };
  for (const clause of clauses) {
    for (const tok of tokenizeCommand(clause)) {
      if (!tok) continue;
      if (tok.startsWith('-')) {
        const eq = tok.indexOf('=');
        if (eq > 0) tryCandidate(tok.slice(eq + 1));
        continue;
      }
      tryCandidate(tok);
    }
  }
  return Array.from(found).sort();
}

function sha256Text(text) {
  return crypto.createHash('sha256').update(String(text), 'utf8').digest('hex');
}

function sha256File(absPath) {
  const buf = fs.readFileSync(absPath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function defaultLockPath(root, cardCode) {
  return path.join(path.resolve(root), '.forma', 'living', 'task-clean', cardCode + '.check-lock.json');
}

function computeCheckLock(opts = {}) {
  const root = path.resolve(opts.root || process.cwd());
  let norm = normalizeCardCode(opts.cardCode || opts.card);
  let text = opts.cardText;
  if (text === undefined) {
    const card = findActiveCard(root, norm);
    if (!card) {
      throw new Error('Active card not found in .devtool/features/: ' + String(opts.cardCode || opts.card || ''));
    }
    norm = card.cardCode;
    text = card.text;
  }
  if (!norm) {
    throw new Error('Invalid card code: ' + String(opts.cardCode || opts.card || ''));
  }
  const clauses = extractCheckClauses(text);
  const clausesSha256 = sha256Text(JSON.stringify(clauses));
  const refFiles = extractReferencedTestFiles(clauses, root);
  const files = {};
  for (const rel of refFiles) {
    files[rel] = sha256File(path.join(root, rel));
  }
  const lockSha256 = sha256Text(JSON.stringify({ clauses, files }));
  return {
    version: 1,
    cardCode: norm,
    clauses,
    clausesSha256,
    files,
    lockSha256,
    lockedAt: new Date().toISOString(),
  };
}

function writeCheckLock(opts = {}) {
  const root = path.resolve(opts.root || process.cwd());
  const lock = computeCheckLock(opts);
  const targetPath = opts.lockPath ? path.resolve(root, opts.lockPath) : defaultLockPath(root, lock.cardCode);
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, JSON.stringify(lock, null, 2) + '\n', 'utf8');
  return {
    ok: true,
    cardCode: lock.cardCode,
    lockPath: targetPath,
    lock,
  };
}

function verifyCheckLock(opts = {}) {
  const root = path.resolve(opts.root || process.cwd());
  const norm = normalizeCardCode(opts.cardCode || opts.card);
  if (!norm) {
    return { ok: false, code: 'CARD_NOT_FOUND', reason: 'Invalid card code' };
  }
  const targetPath = opts.lockPath ? path.resolve(root, opts.lockPath) : defaultLockPath(root, norm);
  if (!fs.existsSync(targetPath)) {
    return {
      ok: false,
      code: 'MISSING_CHECK_LOCK',
      cardCode: norm,
      lockPath: targetPath,
      reason: 'Missing check-lock snapshot: ' + path.relative(root, targetPath).replace(/\\/g, '/'),
    };
  }
  let lock;
  try {
    lock = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
  } catch (e) {
    return {
      ok: false,
      code: 'FROZEN_TEST_TAMPERED',
      cardCode: norm,
      lockPath: targetPath,
      reason: 'Unreadable check-lock JSON: ' + String(e && e.message || e),
    };
  }
  if (!lock || typeof lock !== 'object' || !Array.isArray(lock.clauses) || typeof lock.files !== 'object' || lock.files === null) {
    return {
      ok: false,
      code: 'FROZEN_TEST_TAMPERED',
      cardCode: norm,
      lockPath: targetPath,
      reason: 'Malformed check-lock structure',
    };
  }
  const expectedLockDigest = sha256Text(JSON.stringify({ clauses: lock.clauses, files: lock.files }));
  if (lock.lockSha256 && lock.lockSha256 !== expectedLockDigest) {
    return {
      ok: false,
      code: 'FROZEN_TEST_TAMPERED',
      cardCode: norm,
      lockPath: targetPath,
      reason: 'check-lock internal digest mismatch',
    };
  }
  const card = opts.cardText !== undefined
    ? { cardCode: norm, text: opts.cardText }
    : findActiveCard(root, norm);
  if (!card) {
    return {
      ok: false,
      code: 'CARD_NOT_FOUND',
      cardCode: norm,
      lockPath: targetPath,
      reason: 'Active card not found in .devtool/features/',
    };
  }
  const currentClauses = extractCheckClauses(card.text);
  const currentClausesSha = sha256Text(JSON.stringify(currentClauses));
  if (currentClausesSha !== lock.clausesSha256) {
    return {
      ok: false,
      code: 'FROZEN_TEST_TAMPERED',
      cardCode: norm,
      lockPath: targetPath,
      reason: 'Card check: clauses differ from frozen lock',
    };
  }
  for (const [rel, expectedHash] of Object.entries(lock.files)) {
    const abs = path.resolve(root, rel);
    const cleanRel = path.relative(root, abs);
    if (!cleanRel || cleanRel.startsWith('..') || path.isAbsolute(cleanRel) || !fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
      return {
        ok: false,
        code: 'FROZEN_TEST_TAMPERED',
        cardCode: norm,
        lockPath: targetPath,
        reason: 'Referenced test file missing: ' + rel,
      };
    }
    const actualHash = sha256File(abs);
    if (actualHash !== expectedHash) {
      return {
        ok: false,
        code: 'FROZEN_TEST_TAMPERED',
        cardCode: norm,
        lockPath: targetPath,
        reason: 'Referenced test file modified after lock: ' + rel,
      };
    }
  }
  const currentFiles = extractReferencedTestFiles(currentClauses, root);
  for (const rel of currentFiles) {
    if (!Object.prototype.hasOwnProperty.call(lock.files, rel)) {
      return {
        ok: false,
        code: 'FROZEN_TEST_TAMPERED',
        cardCode: norm,
        lockPath: targetPath,
        reason: 'New un-locked test file referenced: ' + rel,
      };
    }
  }
  return {
    ok: true,
    code: 'OK',
    cardCode: norm,
    lockPath: targetPath,
    clausesCount: currentClauses.length,
    filesChecked: Object.keys(lock.files).length,
  };
}

function findExceptionLines(cardText) {
  const hits = [];
  const history = extractZoneBody(cardText, HISTORY_HEADING_RE);
  if (history) {
    for (const line of history.split('\n')) {
      if (line.toLowerCase().includes('exception:')) {
        hits.push(line.trim());
      }
    }
  }
  const task = extractZoneBody(cardText, TASK_HEADING_RE);
  if (task) {
    for (const line of task.split('\n')) {
      if (/^\s*(?:[-*]\s*)?exception:/i.test(line)) {
        hits.push(line.trim());
        continue;
      }
      for (const seg of splitUnquotedSemicolons(line)) {
        if (/^\s*exception:/i.test(seg)) {
          hits.push(seg.trim());
        }
      }
    }
  }
  return hits;
}

function evaluatePhysicalCheck(root, card, opts) {
  const clauses = extractCheckClauses(card.text);
  const exceptions = findExceptionLines(card.text);
  if (clauses.length < 1) {
    return {
      ok: false,
      code: 'NO_PHYSICAL_CHECK',
      clausesCount: 0,
      exceptionCount: exceptions.length,
      reason: 'Card has 0 machine check: clauses (verdict-only cards cannot auto-accept)',
    };
  }
  if (exceptions.length > 0) {
    return {
      ok: false,
      code: 'EXCEPTION_BYPASS_FORBIDDEN',
      clausesCount: clauses.length,
      exceptionCount: exceptions.length,
      reason: 'Card contains exception: bypass directive(s) in Task or History',
    };
  }
  if (opts.skipRunChecks) {
    const exitCode = opts.checkReadyExit === undefined ? 1 : Number(opts.checkReadyExit);
    if (exitCode === 0) {
      return {
        ok: true,
        code: 'OK',
        clausesCount: clauses.length,
        exceptionCount: 0,
        skippedRun: true,
        checkReadyExit: 0,
      };
    }
    return {
      ok: false,
      code: 'CHECK_READY_RED',
      clausesCount: clauses.length,
      exceptionCount: 0,
      skippedRun: true,
      checkReadyExit: exitCode,
      reason: 'Pre-supplied checkReadyExit is non-zero (' + String(exitCode) + ')',
    };
  }
  const localCheckReady = path.join(root, '.forma', 'board', 'check-ready.cjs');
  const checkReadyPath = fs.existsSync(localCheckReady)
    ? localCheckReady
    : path.join(__dirname, 'check-ready.cjs');
  const res = spawnSync(process.execPath, [checkReadyPath, card.cardCode, '--root', root], {
    cwd: root,
    encoding: 'utf8',
    windowsHide: true,
  });
  const status = res.status == null ? -1 : res.status;
  if (status === 0 && !res.error) {
    return {
      ok: true,
      code: 'OK',
      clausesCount: clauses.length,
      exceptionCount: 0,
      checkReadyExit: 0,
    };
  }
  return {
    ok: false,
    code: 'CHECK_READY_RED',
    clausesCount: clauses.length,
    exceptionCount: 0,
    checkReadyExit: status,
    reason: 'check-ready.cjs exited with code ' + String(status),
  };
}

function evaluateBlindArbiter(root, opts) {
  let arbiter = opts.arbiterResult;
  if (!arbiter && opts.arbiterFile) {
    const abs = path.isAbsolute(opts.arbiterFile) ? opts.arbiterFile : path.resolve(root, opts.arbiterFile);
    if (!fs.existsSync(abs)) {
      return {
        ok: false,
        code: 'ARBITER_REJECTED',
        reason: 'Arbiter file not found: ' + opts.arbiterFile,
      };
    }
    try {
      arbiter = JSON.parse(fs.readFileSync(abs, 'utf8'));
    } catch (e) {
      return {
        ok: false,
        code: 'ARBITER_REJECTED',
        reason: 'Invalid arbiter JSON: ' + String(e && e.message || e),
      };
    }
  }
  if (!arbiter || typeof arbiter !== 'object') {
    return {
      ok: false,
      code: 'ARBITER_REJECTED',
      reason: 'Missing blind arbiter result',
    };
  }
  const verdict = String(arbiter.verdict || '').toUpperCase();
  const crossFamily = arbiter.crossFamily === true;
  const confidence = Number(arbiter.confidence);
  const issues = [];
  if (verdict !== 'PASS') issues.push('verdict=' + (verdict || 'missing'));
  if (!crossFamily) issues.push('crossFamily=' + String(arbiter.crossFamily));
  if (!Number.isFinite(confidence) || confidence < 0.8) {
    issues.push('confidence=' + String(arbiter.confidence));
  }
  if (issues.length > 0) {
    return {
      ok: false,
      code: 'ARBITER_REJECTED',
      verdict,
      crossFamily,
      confidence: Number.isFinite(confidence) ? confidence : null,
      reason: 'Blind arbiter rejected auto-accept (' + issues.join(', ') + ')',
    };
  }
  return {
    ok: true,
    code: 'OK',
    verdict,
    crossFamily: true,
    confidence,
  };
}

function evaluateTripleLock(opts = {}) {
  const root = path.resolve(opts.root || process.cwd());
  const rawCard = opts.cardCode || opts.card;
  const norm = normalizeCardCode(rawCard);
  const card = norm ? findActiveCard(root, norm) : null;
  if (!card) {
    const failed = { ok: false, code: 'CARD_NOT_FOUND', reason: 'Active card not found in .devtool/features/' };
    return {
      allow: false,
      code: 'CARD_NOT_FOUND',
      cardCode: norm || String(rawCard || ''),
      barriers: { physicalCheck: failed, frozenLock: failed, blindArbiter: failed },
      reasons: [failed.reason],
    };
  }
  const physicalCheck = evaluatePhysicalCheck(root, card, opts);
  const frozenLock = verifyCheckLock({ root, cardCode: card.cardCode, lockPath: opts.lockPath, cardText: card.text });
  const blindArbiter = evaluateBlindArbiter(root, opts);
  const barriers = { physicalCheck, frozenLock, blindArbiter };
  const reasons = [];
  if (!physicalCheck.ok && physicalCheck.reason) reasons.push(physicalCheck.reason);
  if (!frozenLock.ok && frozenLock.reason) reasons.push(frozenLock.reason);
  if (!blindArbiter.ok && blindArbiter.reason) reasons.push(blindArbiter.reason);
  const allow = Boolean(physicalCheck.ok && frozenLock.ok && blindArbiter.ok);
  const code = allow
    ? 'PASS'
    : (!physicalCheck.ok ? physicalCheck.code : (!frozenLock.ok ? frozenLock.code : blindArbiter.code));
  return {
    allow,
    code,
    cardCode: card.cardCode,
    barriers,
    reasons,
  };
}

// ---- --self-test ---------------------------------------------------------------------------

function runSelfTest() {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
    ? process.env.FORMA_TEST_TMP
    : os.tmpdir();
  fs.mkdirSync(base, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(base, 'auto-accept-selftest-'));
  const failures = [];
  const check = (name, cond) => { if (!cond) failures.push(name); };
  const mkCode = (n) => ['ca' + 'rd', String(n).padStart(3, '0')].join('-');
  const writeCard = (root, num, criterion, history = '') => {
    const code = mkCode(num);
    const featDir = path.join(root, '.devtool', 'features');
    fs.mkdirSync(featDir, { recursive: true });
    const body = [
      '---',
      'id: "' + code + '-probe"',
      'status: "in-progress"',
      'assignee: "Run"',
      'epic: "7. Channels"',
      '---',
      '',
      '# ' + code + ' \u00b7 Probe ' + num,
      '',
      '## Task',
      num + ' \u00b7 tooling | probe | ' + criterion + ' | 3 | next',
      '',
      '## Kit',
      '- Role: run-protocol-board',
      '',
      '## History',
      history,
      '',
      '## Result',
      '',
    ].join('\n');
    fs.writeFileSync(path.join(featDir, code + '-probe.md'), body, 'utf8');
    return code;
  };
  try {
    // (a) Green triple lock -> allow: true
    const rA = path.join(tmp, 'a');
    fs.mkdirSync(path.join(rA, 'tests'), { recursive: true });
    fs.writeFileSync(path.join(rA, 'tests', 'pass.test.cjs'), "const assert = require('node:assert/strict');\nassert.equal(1 + 1, 2);\n", 'utf8');
    const cA = writeCard(rA, 101, 'check: node tests/pass.test.cjs ; verdict: green');
    const lockA = writeCheckLock({ root: rA, cardCode: cA });
    const arbA = path.join(rA, 'arbiter-pass.json');
    fs.writeFileSync(arbA, JSON.stringify({ verdict: 'PASS', crossFamily: true, confidence: 0.95 }), 'utf8');
    const evA = evaluateTripleLock({ root: rA, cardCode: cA, arbiterFile: arbA });
    check('a: lock written', lockA.ok && fs.existsSync(lockA.lockPath) && lockA.lock.files['tests/pass.test.cjs']);
    check('a: green triple lock -> allow: true', evA.allow === true && evA.code === 'PASS');

    // (b) verdict:-only card -> NO_PHYSICAL_CHECK
    const rB = path.join(tmp, 'b');
    const cB = writeCard(rB, 102, 'verdict: manual judgment only');
    writeCheckLock({ root: rB, cardCode: cB });
    const evB = evaluateTripleLock({
      root: rB,
      cardCode: cB,
      arbiterResult: { verdict: 'PASS', crossFamily: true, confidence: 0.9 },
    });
    check('b: verdict-only card -> NO_PHYSICAL_CHECK', evB.allow === false && evB.code === 'NO_PHYSICAL_CHECK');

    // (c) exception: present -> EXCEPTION_BYPASS_FORBIDDEN
    const rC = path.join(tmp, 'c');
    fs.mkdirSync(path.join(rC, 'tests'), { recursive: true });
    fs.writeFileSync(path.join(rC, 'tests', 'pass.test.cjs'), 'process.exit(0);\n', 'utf8');
    const cC = writeCard(rC, 103, 'check: node tests/pass.test.cjs', 'exception: gate-1 -- temporary -- human');
    writeCheckLock({ root: rC, cardCode: cC });
    const evC = evaluateTripleLock({
      root: rC,
      cardCode: cC,
      arbiterResult: { verdict: 'PASS', crossFamily: true, confidence: 0.9 },
    });
    check('c: exception present -> EXCEPTION_BYPASS_FORBIDDEN', evC.allow === false && evC.code === 'EXCEPTION_BYPASS_FORBIDDEN');

    // (d) test file modified after --lock -> FROZEN_TEST_TAMPERED
    const rD = path.join(tmp, 'd');
    fs.mkdirSync(path.join(rD, 'tests'), { recursive: true });
    const testD = path.join(rD, 'tests', 'tamper.test.cjs');
    fs.writeFileSync(testD, 'if (2 + 2 !== 4) process.exit(1);\n', 'utf8');
    const cD = writeCard(rD, 104, 'check: node tests/tamper.test.cjs');
    writeCheckLock({ root: rD, cardCode: cD });
    fs.writeFileSync(testD, '// weakened by runner\nprocess.exit(0);\n', 'utf8');
    const evD = evaluateTripleLock({
      root: rD,
      cardCode: cD,
      arbiterResult: { verdict: 'PASS', crossFamily: true, confidence: 0.92 },
    });
    check('d: test file modified after lock -> FROZEN_TEST_TAMPERED', evD.allow === false && evD.code === 'FROZEN_TEST_TAMPERED');

    // (e) same-family or FAIL arbiter -> ARBITER_REJECTED
    const evE1 = evaluateTripleLock({
      root: rA,
      cardCode: cA,
      arbiterResult: { verdict: 'PASS', crossFamily: false, confidence: 0.95 },
    });
    const evE2 = evaluateTripleLock({
      root: rA,
      cardCode: cA,
      arbiterResult: { verdict: 'FAIL', crossFamily: true, confidence: 0.95 },
    });
    const evE3 = evaluateTripleLock({
      root: rA,
      cardCode: cA,
      arbiterResult: { verdict: 'PASS', crossFamily: true, confidence: 0.5 },
    });
    check('e1: same-family arbiter -> ARBITER_REJECTED', evE1.allow === false && evE1.code === 'ARBITER_REJECTED');
    check('e2: FAIL arbiter -> ARBITER_REJECTED', evE2.allow === false && evE2.code === 'ARBITER_REJECTED');
    check('e3: low-confidence arbiter -> ARBITER_REJECTED', evE3.allow === false && evE3.code === 'ARBITER_REJECTED');

    return { ok: failures.length === 0, failures };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

// ---- CLI -----------------------------------------------------------------------------------

function printUsage() {
  console.log([
    'Usage:',
    '  node .forma/board/auto-accept.cjs --lock <cardCode> [--root <dir>] [--json]',
    '  node .forma/board/auto-accept.cjs --evaluate <cardCode> [--root <dir>] [--arbiter-file <jsonPath>] [--skip-run-checks] [--json]',
    '  node .forma/board/auto-accept.cjs --self-test',
  ].join('\n'));
}

function main(argv) {
  const args = argv.slice(2);
  if (args.includes('--help') || args.length === 0) {
    printUsage();
    return args.includes('--help') ? 0 : 2;
  }
  if (args.includes('--self-test')) {
    const res = runSelfTest();
    if (res.ok) {
      console.log('auto-accept self-test: PASS');
      return 0;
    }
    console.error('auto-accept self-test: FAIL - ' + res.failures.join('; '));
    return 1;
  }
  let root = process.cwd();
  let lockCard = null;
  let evalCard = null;
  let arbiterFile = null;
  let skipRunChecks = false;
  let checkReadyExit;
  const json = args.includes('--json');

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--root') { root = args[++i]; continue; }
    if (a === '--lock') { lockCard = args[++i]; continue; }
    if (a === '--evaluate') { evalCard = args[++i]; continue; }
    if (a === '--arbiter-file') { arbiterFile = args[++i]; continue; }
    if (a === '--skip-run-checks') { skipRunChecks = true; continue; }
    if (a === '--check-ready-exit') { checkReadyExit = Number(args[++i]); continue; }
    if (a === '--run-checks' || a === '--json') continue;
    console.error('Unknown option: ' + a);
    return 2;
  }

  if (lockCard) {
    try {
      const res = writeCheckLock({ root, cardCode: lockCard });
      if (json) {
        console.log(JSON.stringify(res, null, 2));
      } else {
        console.log('LOCK ' + res.cardCode + ': ' + res.lock.clauses.length + ' clause(s), '
          + Object.keys(res.lock.files).length + ' file(s) -> ' + path.relative(path.resolve(root), res.lockPath).replace(/\\/g, '/'));
      }
      return 0;
    } catch (e) {
      if (json) console.log(JSON.stringify({ ok: false, error: String(e && e.message || e) }));
      else console.error(String(e && e.message || e));
      return 1;
    }
  }

  if (evalCard) {
    const res = evaluateTripleLock({
      root,
      cardCode: evalCard,
      arbiterFile,
      skipRunChecks,
      checkReadyExit,
    });
    if (json) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.log((res.allow ? 'ALLOW ' : 'DENY ') + res.cardCode + ' [' + res.code + ']'
        + (res.reasons.length ? ' -- ' + res.reasons.join('; ') : ''));
    }
    return res.allow ? 0 : 1;
  }

  printUsage();
  return 2;
}

if (require.main === module) {
  process.exit(main(process.argv));
}

module.exports = {
  extractCheckClauses,
  extractReferencedTestFiles,
  computeCheckLock,
  writeCheckLock,
  verifyCheckLock,
  evaluateTripleLock,
};
