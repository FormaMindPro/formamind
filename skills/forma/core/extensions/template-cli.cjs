#!/usr/bin/env node
'use strict';

// Project template manager: manifest validation, readiness/privacy check, portable packing, and multi-engine apply.
// Core module: engine-neutral (discovers engines via engines.cjs::loadAdapters), ASCII-only, no external deps.
// CLI:
//   forma template list [--root <dir>] [--json]
//   forma template check [--root <dir>] [--dir <templateDir>] [--json]
//   forma template pack --name <name> [--root <dir>] [--out <dir>] [--version <ver>] [--description <text>] [--allow-dirty "<reason>"] [--json]
//   forma template apply <name-or-path> [--root <dir>] [--yes] [--consent <fact>] [--json]

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const extensions = require('./extensions.cjs');
const i18n = require('../i18n/index.cjs');
const fsLib = require('../dashboard/lib/fs.cjs');
const { loadAdapters } = require('../dashboard/lib/engines.cjs');
const plumbScrub = require('../scripts/plumb-scrub.cjs');

const SCHEMA = 'forma-template@1';
const ALLOWED_CONSENTS = ['hooks', 'mcp', 'scripts', 'network'];
const ALLOWED_CONSENTS_SET = new Set(ALLOWED_CONSENTS);
const SKIP_DIRS = new Set(['.git', 'node_modules', '.sessions']);
const TEXT_EXT = /\.(md|txt|json|cjs|js|mjs|sh|ps1|py|yml|yaml|toml|html|css|svg)$/i;
const KEY_PATTERNS = [
  { name: 'private-key-block', re: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/ },
  { name: 'openrouter-key', re: /\bsk-or-v1-[a-f0-9]{32,}\b/ },
  { name: 'api-sk-key', re: /\bsk-(?!\.\.\.)[A-Za-z0-9_-]{24,}\b/ },
  { name: 'github-pat', re: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/ },
  { name: 'gitlab-pat', re: /\bglpat-[A-Za-z0-9_-]{20,}\b/ },
  { name: 'google-api-key', re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: 'typesafe-key', re: /\bjv_live_(?!\.\.\.)[A-Za-z0-9_-]{16,}\b/ },
  { name: 'subq-key', re: /\bsubq_(?!\.\.\.)[A-Za-z0-9_-]{16,}\b/ },
];

const posix = (p) => String(p).split(path.sep).join('/');
const escRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hostOf = (u) => {
  const m = /^[a-z][a-z0-9+.-]*:\/\/([^/\s:?#]+)/i.exec(String(u || ''));
  return m ? m[1].toLowerCase() : null;
};

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function isSymlinkPath(filePath) {
  try {
    return fs.lstatSync(filePath).isSymbolicLink();
  } catch {
    return false;
  }
}

function assertNotSymlink(filePath, relLabel) {
  const st = fs.lstatSync(filePath);
  if (st.isSymbolicLink()) {
    throw new Error(`symlink not allowed in template: ${relLabel}`);
  }
  return st;
}

function scanTree(dir, opts = {}) {
  const base = opts.base || dir;
  const files = opts.files || [];
  const symlinks = opts.symlinks || [];
  const throwOnSymlink = opts.throwOnSymlink !== false;
  if (!fs.existsSync(dir)) return { files, symlinks };
  const rootSt = fs.lstatSync(dir);
  if (rootSt.isSymbolicLink()) {
    const rel = posix(path.relative(base, dir)) || '.';
    if (throwOnSymlink) throw new Error(`symlink not allowed in template: ${rel}`);
    symlinks.push(rel);
    return { files, symlinks };
  }
  if (!rootSt.isDirectory()) return { files, symlinks };
  const entries = fs.readdirSync(dir).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  for (const name of entries) {
    if (SKIP_DIRS.has(name)) continue;
    const full = path.join(dir, name);
    const rel = posix(path.relative(base, full));
    const st = fs.lstatSync(full);
    if (st.isSymbolicLink()) {
      if (throwOnSymlink) throw new Error(`symlink not allowed in template: ${rel}`);
      symlinks.push(rel);
      continue;
    }
    if (st.isDirectory()) scanTree(full, { base, files, symlinks, throwOnSymlink });
    else if (st.isFile()) files.push(rel);
  }
  return { files, symlinks };
}

function walkFiles(dir, base = dir) {
  return scanTree(dir, { base, throwOnSymlink: true }).files;
}

function normalizeDigestBytes(buf) {
  if (buf.includes(0)) return buf;
  const text = buf.toString('utf8');
  if (!Buffer.from(text, 'utf8').equals(buf)) return buf;
  if (!text.includes('\r\n')) return buf;
  return Buffer.from(text.replace(/\r\n/g, '\n'), 'utf8');
}

const NATIVE_BIN_NAME = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';
const NATIVE_DIGEST_TIMEOUT_MS = 10000;
const ORIG_LSTAT_SYNC = fs.lstatSync;

function findNativeBinary(startDir) {
  if (process.env.FORMA_DISABLE_NATIVE === '1') return null;
  const bases = [
    path.resolve(__dirname, '..'),
    path.resolve(__dirname, '..', '..', '.forma'),
    startDir ? path.resolve(startDir) : null,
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

function tryNativeTreeDigest(absDir) {
  const binPath = findNativeBinary(absDir);
  if (!binPath) return null;
  try {
    const r = spawnSync(binPath, ['digest', absDir, '--json'], {
      encoding: 'utf8',
      timeout: NATIVE_DIGEST_TIMEOUT_MS,
      windowsHide: true,
    });
    if (!r || r.error) return null;
    if (r.status !== 0) {
      const errText = String(r.stderr || '').trim();
      const symIdx = errText.indexOf('symlink not allowed in template:');
      if (symIdx >= 0) throw new Error(errText.slice(symIdx));
      return null;
    }
    if (!r.stdout) return null;
    const parsed = JSON.parse(String(r.stdout).trim());
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.treeDigest !== 'string' ||
      !/^sha256:[a-f0-9]{64}$/.test(parsed.treeDigest)
    ) {
      return null;
    }
    return parsed.treeDigest;
  } catch (e) {
    if (e && typeof e.message === 'string' && e.message.startsWith('symlink not allowed in template:')) {
      throw e;
    }
    return null;
  }
}

function computeTreeDigest(dir) {
  const absDir = path.resolve(dir);
  if (fs.lstatSync === ORIG_LSTAT_SYNC) {
    const nativeDigest = tryNativeTreeDigest(absDir);
    if (nativeDigest) return nativeDigest;
  }
  const { files } = scanTree(absDir, { throwOnSymlink: true });
  const included = files
    .filter((rel) => rel !== 'template.json')
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const hash = crypto.createHash('sha256');
  for (const rel of included) {
    const raw = fs.readFileSync(path.join(absDir, ...rel.split('/')));
    const norm = normalizeDigestBytes(raw);
    hash.update(`file:${rel}\n`, 'utf8');
    hash.update(norm);
    hash.update('\n', 'utf8');
  }
  return `sha256:${hash.digest('hex')}`;
}

function isHookPath(rel) {
  return /(?:^|\/)hooks\//i.test(rel) || /(?:^|\/)[^/]+\.hook\.[^/]+$/i.test(rel);
}

function isMcpPath(rel) {
  return /(?:^|\/)(?:\.mcp|mcp[^/]*|template-mcp)\.json$/i.test(rel);
}

function isScriptPath(rel) {
  if (isHookPath(rel)) return false;
  return /(?:^|\/)scripts\//i.test(rel) || /\.(?:cjs|mjs|sh|ps1)$/i.test(rel);
}

function detectRequiredConsents(files, opts = {}) {
  const found = new Set();
  for (const rel of files || []) {
    const p = posix(rel);
    if (isHookPath(p)) found.add('hooks');
    if (isMcpPath(p)) found.add('mcp');
    if (isScriptPath(p)) found.add('scripts');
  }
  if (Array.isArray(opts.mcpServers) && opts.mcpServers.length > 0) found.add('mcp');
  const manifest = opts.manifest;
  if (manifest && manifest.mcp && Array.isArray(manifest.mcp.servers) && manifest.mcp.servers.length > 0) {
    found.add('mcp');
  }
  for (const src of [opts.projectMeta, manifest]) {
    if (!src || typeof src !== 'object') continue;
    if (src.network === true) found.add('network');
    if (Array.isArray(src.requiredConsents)) {
      for (const c of src.requiredConsents) {
        if (ALLOWED_CONSENTS_SET.has(c)) found.add(c);
      }
    }
  }
  return ALLOWED_CONSENTS.filter((c) => found.has(c));
}

function normalizeConsents(input) {
  const out = new Set();
  const items = input instanceof Set ? [...input] : (Array.isArray(input) ? input : (input ? [input] : []));
  for (const item of items) {
    if (item === undefined || item === null) continue;
    for (const part of String(item).split(',')) {
      const s = part.trim();
      if (s) out.add(s);
    }
  }
  return out;
}

function skeletonOf(text) {
  let fence = false;
  let h1 = 0;
  let h2 = 0;
  for (const line of String(text || '').split(/\r?\n/)) {
    if (/^(```|~~~)/.test(line)) { fence = !fence; continue; }
    if (fence) continue;
    if (/^# /.test(line)) h1++;
    else if (/^## /.test(line)) h2++;
  }
  return { h1, h2 };
}

function validateManifest(manifest) {
  const errors = [];
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    return ['manifest must be a JSON object'];
  }
  if (manifest.schema !== SCHEMA) {
    errors.push(`schema must be "${SCHEMA}", got "${String(manifest.schema || '')}"`);
  }
  if (typeof manifest.name !== 'string' || !/^[a-z0-9][a-z0-9._-]*$/i.test(manifest.name.trim())) {
    errors.push('name must be a non-empty alphanumeric/hyphen/dot identifier');
  }
  if (typeof manifest.version !== 'string' || !/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(manifest.version.trim())) {
    errors.push('version must be a valid semver string (e.g. 0.1.0)');
  }
  if (manifest.description !== undefined && typeof manifest.description !== 'string') {
    errors.push('description must be a string');
  }
  if (manifest.route !== undefined && (typeof manifest.route !== 'string' || !manifest.route.trim())) {
    errors.push('route must be a non-empty path string');
  }
  if (manifest.extensionsLayer !== undefined && manifest.extensionsLayer !== 'template') {
    errors.push('extensionsLayer must be "template"');
  }
  if (manifest.configStubs !== undefined && !Array.isArray(manifest.configStubs) && typeof manifest.configStubs !== 'object') {
    errors.push('configStubs must be an array or object');
  }
  if (manifest.mcp !== undefined && (typeof manifest.mcp !== 'object' || manifest.mcp === null)) {
    errors.push('mcp must be an object');
  }
  if (manifest.anonymize !== undefined && typeof manifest.anonymize !== 'object' && typeof manifest.anonymize !== 'boolean') {
    errors.push('anonymize must be an object or boolean');
  }
  if (manifest.treeDigest !== undefined) {
    if (typeof manifest.treeDigest !== 'string' || !/^sha256:[a-f0-9]{64}$/.test(manifest.treeDigest)) {
      errors.push('treeDigest must be a sha256:<64 hex> string');
    }
  }
  if (manifest.requiredConsents !== undefined) {
    const valid = Array.isArray(manifest.requiredConsents)
      && manifest.requiredConsents.every((c) => typeof c === 'string' && ALLOWED_CONSENTS_SET.has(c));
    if (!valid) {
      errors.push(`requiredConsents must be an array of values from [${ALLOWED_CONSENTS.join(', ')}]`);
    }
  }
  return errors;
}

function readLegacyVersion(tplDir) {
  try {
    for (const e of fs.readdirSync(tplDir, { withFileTypes: true })) {
      if (!e.isDirectory() || !e.name.endsWith('-plugin')) continue;
      const pj = path.join(tplDir, e.name, 'plugin.json');
      if (fs.existsSync(pj)) {
        const doc = readJson(pj);
        if (doc && doc.version) return String(doc.version);
      }
    }
  } catch { /* ignore */ }
  return null;
}

function readTemplateMeta(tplDir, name) {
  const mf = path.join(tplDir, 'template.json');
  if (fs.existsSync(mf)) {
    try {
      const doc = readJson(mf);
      return {
        name: doc.name || name,
        version: doc.version || null,
        description: doc.description || '',
        kind: 'manifest',
        schema: doc.schema || null,
        dir: tplDir,
      };
    } catch { /* fall through */ }
  }
  let title = '';
  const readme = path.join(tplDir, 'README.md');
  if (fs.existsSync(readme)) {
    const line = fs.readFileSync(readme, 'utf8').split(/\r?\n/).find((l) => l.trim() && !l.startsWith('#'));
    if (line) title = line.trim().slice(0, 120);
  }
  return {
    name,
    version: readLegacyVersion(tplDir),
    description: title,
    kind: fs.existsSync(path.join(tplDir, 'skills', name, 'template')) ? 'plugin' : 'directory',
    schema: null,
    dir: tplDir,
  };
}

function templateSearchDirs(root, opts = {}) {
  const dirs = [];
  const add = (d, scope) => {
    if (!d) return;
    const abs = path.resolve(d);
    if (!dirs.some((x) => x.dir === abs)) dirs.push({ dir: abs, scope });
  };
  if (opts.templatesDir) add(opts.templatesDir, 'builtin');
  add(path.join(root, 'project', 'templates'), 'local');
  add(path.join(root, '.forma', 'protocol', 'templates'), 'builtin');
  add(path.join(root, '.forma', 'templates'), 'builtin');
  add(path.resolve(__dirname, '..', '..', '..', '..', 'templates'), 'builtin');
  return dirs;
}

function readCurrentTemplate(root) {
  const p = i18n.projectMdPath(root);
  if (!p) return { name: null, source: null, status: null, present: false };
  const raw = fs.readFileSync(p, 'utf8');
  const tbl = i18n.reader(raw).table('template');
  const clean = (v) => {
    const s = v ? String(v).trim() : '';
    if (!s || s === '-' || s === '\u2014' || s === 'none' || s === '\u043d\u0435\u0442') return null;
    return s;
  };
  const statusRaw = tbl ? i18n.rowValue(tbl, 'status') : null;
  return {
    name: tbl ? clean(i18n.rowValue(tbl, 'name')) : null,
    source: tbl ? clean(i18n.rowValue(tbl, 'source')) : null,
    status: statusRaw ? String(statusRaw).trim() : null,
    present: true,
    path: posix(path.relative(root, p)),
  };
}

function listTemplates(opts = {}) {
  const root = path.resolve(opts.root || opts.dir || process.cwd());
  const current = readCurrentTemplate(root);
  const seen = new Set();
  const templates = [];
  for (const { dir, scope } of templateSearchDirs(root, opts)) {
    if (!fs.existsSync(dir)) continue;
    for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!e.isDirectory() || e.name.startsWith('_') || e.name.startsWith('.')) continue;
      if (seen.has(e.name)) continue;
      const full = path.join(dir, e.name);
      const hasContent = fs.existsSync(path.join(full, 'template.json'))
        || fs.existsSync(path.join(full, 'ROUTE.md'))
        || fs.existsSync(path.join(full, 'project', 'config', 'ROUTE.md'))
        || fs.existsSync(path.join(full, 'skills', e.name, 'template'));
      if (!hasContent) continue;
      seen.add(e.name);
      templates.push({ ...readTemplateMeta(full, e.name), scope });
    }
  }
  return { ok: true, root, current, templates };
}

function parseExternalTemplateSpec(target, root = process.cwd()) {
  if (!target) return null;
  const raw = String(target).trim();
  if (!raw || raw === 'none' || raw === 'default') return null;

  // 1. github:<owner>/<repo>[#ref][//subdir]
  const ghMatch = /^github:([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?(?:#([^/\s#]+))?(?:\/\/(.+))?$/.exec(raw);
  if (ghMatch) {
    const owner = ghMatch[1];
    const repo = ghMatch[2];
    const ref = ghMatch[3] || null;
    const subdir = ghMatch[4] ? ghMatch[4].replace(/^\/+|\/+$/g, '') : null;
    return {
      kind: 'git',
      url: `https://github.com/${owner}/${repo}.git`,
      ref,
      subdir,
      display: raw,
      defaultName: subdir ? path.basename(subdir) : repo,
    };
  }

  // 2. https://... / http://... / git@... (optional #ref and //subdir)
  if (/^(?:https?:\/\/|git@)/i.test(raw)) {
    let base = raw;
    let subdir = null;
    const protoEnd = raw.indexOf('://');
    const searchFrom = protoEnd >= 0 ? protoEnd + 3 : 0;
    const subIdx = raw.indexOf('//', searchFrom);
    if (subIdx >= 0) {
      subdir = raw.slice(subIdx + 2).replace(/^\/+|\/+$/g, '') || null;
      base = raw.slice(0, subIdx);
    }
    let ref = null;
    const hashIdx = base.indexOf('#');
    if (hashIdx >= 0) {
      ref = base.slice(hashIdx + 1).trim() || null;
      base = base.slice(0, hashIdx);
    }
    const cleanName = path.basename(base.replace(/\.git$/i, '').replace(/\/+$/, '')) || 'custom-template';
    return {
      kind: 'git',
      url: base,
      ref,
      subdir,
      display: raw,
      defaultName: subdir ? path.basename(subdir) : cleanName,
    };
  }

  // 3. Explicit relative/absolute local path or existing directory
  const looksLikePath = path.isAbsolute(raw) || raw.startsWith('./') || raw.startsWith('../') || raw.startsWith('.\\') || raw.startsWith('..\\');
  const asPath = path.isAbsolute(raw) ? raw : path.resolve(root, raw);
  if (looksLikePath || (fs.existsSync(asPath) && fs.statSync(asPath).isDirectory())) {
    return {
      kind: 'path',
      dir: asPath,
      display: raw,
      defaultName: path.basename(asPath),
    };
  }

  return null;
}

function isExternalTemplateSpec(target, root = process.cwd()) {
  return parseExternalTemplateSpec(target, root) !== null;
}

function fetchExternalTemplate(spec) {
  if (!spec) return null;
  if (spec.kind === 'path') {
    if (!fs.existsSync(spec.dir) || !fs.statSync(spec.dir).isDirectory()) {
      throw new Error(`external template directory not found: ${spec.display}`);
    }
    return {
      dir: spec.dir,
      name: spec.defaultName,
      source: spec.display,
      resolvedBy: 'path',
      cleanup: () => {},
    };
  }
  if (spec.kind === 'git') {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-tpl-'));
    const args = ['clone', '--depth', '1'];
    if (spec.ref) args.push('--branch', spec.ref);
    args.push(spec.url, tmpDir);
    const res = spawnSync('git', args, {
      encoding: 'utf8',
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
      timeout: 120000,
    });
    if (res.status !== 0) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
      const detail = (res.stderr || res.stdout || (res.error && res.error.message) || 'git clone failed').trim();
      throw new Error(`failed to fetch external template "${spec.display}": ${detail}`);
    }
    let targetDir = tmpDir;
    if (spec.subdir) {
      const candidate = path.resolve(tmpDir, spec.subdir);
      const rel = path.relative(tmpDir, candidate);
      if (rel.startsWith('..') || path.isAbsolute(rel) || !fs.existsSync(candidate) || !fs.statSync(candidate).isDirectory()) {
        fs.rmSync(tmpDir, { recursive: true, force: true });
        throw new Error(`subdir "${spec.subdir}" not found in external template "${spec.display}"`);
      }
      targetDir = candidate;
    }
    return {
      dir: targetDir,
      name: spec.defaultName,
      source: spec.display,
      resolvedBy: 'git',
      cleanup: () => fs.rmSync(tmpDir, { recursive: true, force: true }),
    };
  }
  return null;
}

function resolveTemplateDir(target, root, opts = {}) {
  if (!target) return null;
  const raw = String(target).trim();
  const extSpec = parseExternalTemplateSpec(raw, root);
  if (extSpec && extSpec.kind === 'path' && fs.existsSync(extSpec.dir) && fs.statSync(extSpec.dir).isDirectory()) {
    return { dir: extSpec.dir, name: extSpec.defaultName, source: extSpec.display, resolvedBy: 'path', cleanup: () => {} };
  }
  if (extSpec && extSpec.kind === 'git') {
    return fetchExternalTemplate(extSpec);
  }
  for (const { dir } of templateSearchDirs(root, opts)) {
    const cand = path.join(dir, raw);
    if (fs.existsSync(cand) && fs.statSync(cand).isDirectory()) {
      return { dir: cand, name: raw, source: null, resolvedBy: 'name', cleanup: () => {} };
    }
  }
  return null;
}

function findRouteFile(root, tplDir) {
  if (tplDir) {
    const name = path.basename(tplDir);
    const cands = [
      path.join(tplDir, 'ROUTE.md'),
      path.join(tplDir, 'project', 'config', 'ROUTE.md'),
      path.join(tplDir, 'skills', name, 'template', 'project', 'config', 'ROUTE.md'),
    ];
    return cands.find((c) => fs.existsSync(c)) || null;
  }
  const f = fsLib.projectFile(root, 'ROUTE.md');
  return fs.existsSync(f) ? f : null;
}

const CODE_EXT = /\.(cjs|js|mjs|sh|ps1|py)$/i;
const CRED_LITERAL_RE = /\b(?:password|passwd|pwd|token|secret|api[_-]?key|\u043f\u0430\u0440\u043e\u043b\u044c|\u043a\u043b\u044e\u0447)\w*\s*[:=]\s*["'](?!\[\[)[^"'\s]{4,}["']/i;

function checkResidue(text, rel, secrets) {
  if (!CODE_EXT.test(rel)) return plumbScrub.residue(text, secrets);
  const why = [];
  for (const value of secrets.keys()) {
    if (text.includes(value)) { why.push('secret value remains'); break; }
  }
  if (/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/.test(text)) why.push('e-mail remains');
  if (CRED_LITERAL_RE.test(text)) why.push('credential assignment remains');
  for (const m of text.matchAll(/\b[A-Za-z0-9]{24,}\b/g)) {
    if (/\d/.test(m[0]) && /[A-Za-z]/.test(m[0])) { why.push('long token-like string remains'); break; }
  }
  return why;
}

function scanPrivacy(text, rel, secrets, siteHosts) {
  const findings = [];
  const reasons = checkResidue(text, rel, secrets);
  for (const r of reasons) {
    findings.push({ address: rel, expected: 'no secret or PII residue', found: r });
  }
  for (const h of siteHosts) {
    if (new RegExp(`\\b${escRe(h)}\\b`, 'i').test(text)) {
      findings.push({ address: rel, expected: 'site host anonymized (<site-host>)', found: 'project host literal remains' });
      break;
    }
  }
  for (const pat of KEY_PATTERNS) {
    if (pat.re.test(text)) {
      findings.push({ address: rel, expected: 'no credential pattern', found: pat.name });
    }
  }
  if (/\/(?:home|Users)\/[^\s,;)"'`]+/.test(text) || /\b[A-Za-z]:\\Users\\[^\s,;)"'`]+/i.test(text)) {
    findings.push({ address: rel, expected: 'no local home directory path', found: 'local home path remains' });
  }
  return findings;
}

function checkMcpFile(file, rel, findings) {
  let doc;
  try { doc = readJson(file); } catch (e) {
    findings.push({ address: rel, expected: 'valid JSON', found: e.message });
    return;
  }
  const servers = (doc && (doc.servers || doc.mcpServers)) || {};
  for (const [sname, srv] of Object.entries(servers)) {
    if (!srv || typeof srv !== 'object') continue;
    if (srv.env && typeof srv.env === 'object' && Object.keys(srv.env).length) {
      findings.push({ address: `${rel}#${sname}.env`, expected: 'envNames array without secret values', found: 'inline env object present' });
    }
    if (srv.headers && typeof srv.headers === 'object' && Object.keys(srv.headers).length) {
      findings.push({ address: `${rel}#${sname}.headers`, expected: 'headerNames array without token values', found: 'inline headers object present' });
    }
  }
}

function checkManifestAndDigest({ tplDir, root, manifestPath, hasSymlinks, findings, allowProjectMetaOnly = false }) {
  if (!manifestPath) return null;
  const relMf = posix(path.relative(tplDir || root, manifestPath));
  if (isSymlinkPath(manifestPath)) {
    findings.push({ address: relMf, expected: 'regular file (no symlinks)', found: 'symbolic link' });
    return null;
  }
  let manifest = null;
  try {
    manifest = readJson(manifestPath);
    const isPartialProjectMeta = allowProjectMetaOnly && !tplDir && manifest && typeof manifest === 'object' && manifest.schema === undefined;
    if (!isPartialProjectMeta) {
      for (const err of validateManifest(manifest)) {
        findings.push({ address: relMf, expected: 'valid template.json manifest', found: err });
      }
    }
  } catch (e) {
    findings.push({ address: relMf, expected: 'valid JSON', found: e.message });
    return null;
  }
  if (tplDir && manifest && manifest.treeDigest !== undefined && !hasSymlinks) {
    const actual = computeTreeDigest(tplDir);
    if (actual !== manifest.treeDigest) {
      findings.push({ address: 'template.json#treeDigest', expected: String(manifest.treeDigest), found: actual });
    }
  }
  return manifest;
}

function collectCheckScanFiles({ tplDir, root, routeFile, routeRel, manifestPath, findings }) {
  const scanFiles = [];
  if (tplDir) {
    const tree = scanTree(tplDir, { throwOnSymlink: false });
    for (const sym of tree.symlinks) {
      findings.push({ address: sym, expected: 'regular file or directory (no symlinks)', found: 'symbolic link' });
    }
    for (const rel of tree.files) {
      if (TEXT_EXT.test(rel)) scanFiles.push({ abs: path.join(tplDir, rel), rel });
    }
    return scanFiles;
  }
  const extTplDir = path.join(root, extensions.ROOT_DIR, 'template');
  const extTree = scanTree(extTplDir, { throwOnSymlink: false });
  for (const sym of extTree.symlinks) {
    findings.push({ address: posix(path.join(extensions.ROOT_DIR, 'template', sym)), expected: 'regular file or directory (no symlinks)', found: 'symbolic link' });
  }
  for (const rel of extTree.files) {
    if (TEXT_EXT.test(rel)) scanFiles.push({ abs: path.join(extTplDir, rel), rel: posix(path.join(extensions.ROOT_DIR, 'template', rel)) });
  }
  if (routeFile && !isSymlinkPath(routeFile)) scanFiles.push({ abs: routeFile, rel: routeRel });
  if (manifestPath && !isSymlinkPath(manifestPath)) scanFiles.push({ abs: manifestPath, rel: posix(path.relative(root, manifestPath)) });
  const tplMcp = path.join(root, 'project', 'config', 'template-mcp.json');
  if (fs.existsSync(tplMcp)) {
    if (isSymlinkPath(tplMcp)) findings.push({ address: 'project/config/template-mcp.json', expected: 'regular file (no symlinks)', found: 'symbolic link' });
    else scanFiles.push({ abs: tplMcp, rel: 'project/config/template-mcp.json' });
  }
  return scanFiles;
}

function checkTemplate(opts = {}) {
  const root = path.resolve(opts.root || process.cwd());
  const tplDir = opts.dir || opts.templateDir ? path.resolve(opts.dir || opts.templateDir) : null;
  const findings = [];
  const target = tplDir ? posix(tplDir) : posix(root);

  if (tplDir && !fs.existsSync(tplDir) && !isSymlinkPath(tplDir)) {
    findings.push({ address: target, expected: 'existing template directory', found: 'directory missing' });
    return { ok: false, target, route: null, manifest: null, scannedFiles: 0, findings };
  }

  let manifestPath = null;
  if (tplDir) {
    const p = path.join(tplDir, 'template.json');
    if (fs.existsSync(p) || isSymlinkPath(p)) manifestPath = p;
  } else {
    const cands = [path.join(root, 'project', 'config', 'TEMPLATE.json'), path.join(root, 'template.json')];
    manifestPath = cands.find((c) => fs.existsSync(c) || isSymlinkPath(c)) || null;
  }

  const routeFile = findRouteFile(root, tplDir);
  let routeRel = null;
  if (!routeFile) {
    findings.push({
      address: tplDir ? 'ROUTE.md' : 'project/config/ROUTE.md',
      expected: 'template ROUTE.md file',
      found: 'file missing',
    });
  } else {
    routeRel = posix(path.relative(tplDir || root, routeFile));
    if (isSymlinkPath(routeFile)) {
      findings.push({ address: routeRel, expected: 'regular file (no symlinks)', found: 'symbolic link' });
    } else {
      const routeText = fs.readFileSync(routeFile, 'utf8');
      const sk = skeletonOf(routeText);
      if (!routeText.trim()) findings.push({ address: routeRel, expected: 'non-empty ROUTE.md', found: 'empty file' });
      else {
        if (sk.h1 < 1) findings.push({ address: routeRel, expected: 'at least one # heading', found: `${sk.h1} heading(s)` });
        if (sk.h2 < 1) findings.push({ address: routeRel, expected: 'at least one ## section (Steps/Passed/Choice points)', found: `${sk.h2} section(s)` });
      }
    }
  }

  const scanFiles = collectCheckScanFiles({ tplDir, root, routeFile, routeRel, manifestPath, findings });
  const hasSymlinks = findings.some((f) => f.found === 'symbolic link');
  const manifest = checkManifestAndDigest({ tplDir, root, manifestPath, hasSymlinks, findings, allowProjectMetaOnly: !!opts.allowProjectMetaOnly });

  const siteHosts = new Set();
  const secrets = plumbScrub.loadSecrets(root, siteHosts);
  for (const item of scanFiles) {
    let text = fs.readFileSync(item.abs, 'utf8');
    if (path.basename(item.abs) === 'template.json' || path.basename(item.abs) === 'TEMPLATE.json') {
      text = text.replace(/"treeDigest"\s*:\s*"sha256:[a-f0-9]{64}"/g, '"treeDigest": "sha256:<digest>"');
    }
    findings.push(...scanPrivacy(text, item.rel, secrets, siteHosts));
    if (path.basename(item.abs) === 'mcp.json' || path.basename(item.abs) === 'template-mcp.json') {
      checkMcpFile(item.abs, item.rel, findings);
    }
  }

  return {
    ok: findings.length === 0,
    target,
    route: routeRel,
    manifest: manifest ? { name: manifest.name, version: manifest.version, schema: manifest.schema, treeDigest: manifest.treeDigest || null, requiredConsents: manifest.requiredConsents || [] } : null,
    scannedFiles: scanFiles.length,
    findings,
  };
}

function anonymizeContent(text, rel, secrets, siteHosts, root, totals) {
  let out = String(text || '');
  // Replace site hosts cleanly with <site-host> before full scrub so URLs keep readable host template
  for (const h of siteHosts) {
    out = out.replace(new RegExp(`\\b${escRe(h)}\\b`, 'gi'), () => {
      totals.site = (totals.site || 0) + 1;
      return '<site-host>';
    });
  }
  const scrubbed = plumbScrub.scrub(out, secrets, siteHosts, { root });
  for (const [k, v] of Object.entries(scrubbed.counts || {})) {
    totals[k] = (totals[k] || 0) + Number(v || 0);
  }
  const rem = checkResidue(scrubbed.text, rel, secrets);
  if (rem.length) {
    throw new Error(`refused to pack ${rel}: secret residue remains (${rem.join(', ')})`);
  }
  for (const pat of KEY_PATTERNS) {
    if (pat.re.test(scrubbed.text)) {
      throw new Error(`refused to pack ${rel}: sensitive pattern remains (${pat.name})`);
    }
  }
  return scrubbed.text;
}

function collectMcpSanitized(root, secrets, siteHosts, totals) {
  const rawFiles = [path.join(root, '.mcp.json')];
  for (const a of loadAdapters(root)) {
    const list = a && a.sources && Array.isArray(a.sources.mcpConfigs) ? a.sources.mcpConfigs : [];
    for (const rel of list) rawFiles.push(path.join(root, rel));
  }
  const tplMcp = path.join(root, 'project', 'config', 'template-mcp.json');
  if (fs.existsSync(tplMcp)) rawFiles.push(tplMcp);

  const servers = {};
  const seen = new Set();
  for (const file of rawFiles) {
    const abs = path.resolve(file);
    if (seen.has(abs) || !fs.existsSync(abs)) continue;
    seen.add(abs);
    let doc;
    try { doc = readJson(abs); } catch { continue; }
    const map = (doc && (doc.mcpServers || doc.servers)) || {};
    for (const [name, srv] of Object.entries(map)) {
      if (!srv || typeof srv !== 'object') continue;
      const entry = { type: srv.type || (srv.url || srv.urlTemplate ? 'http' : 'stdio') };
      if (srv.urlTemplate) {
        entry.urlTemplate = anonymizeContent(srv.urlTemplate, `mcp:${name}`, secrets, siteHosts, root, totals);
      } else if (srv.url) {
        const h = hostOf(srv.url);
        const templated = h ? srv.url.replace(new RegExp(escRe(h), 'gi'), '<site-host>') : srv.url;
        entry.urlTemplate = anonymizeContent(templated, `mcp:${name}`, secrets, siteHosts, root, totals);
      }
      if (srv.command) entry.command = String(srv.command);
      if (Array.isArray(srv.args)) {
        entry.args = srv.args.map((x) => anonymizeContent(String(x), `mcp:${name}`, secrets, siteHosts, root, totals));
      }
      const envNames = Array.isArray(srv.envNames)
        ? srv.envNames
        : (srv.env && typeof srv.env === 'object' ? Object.keys(srv.env) : []);
      if (envNames.length) entry.envNames = [...new Set(envNames)];
      const headerNames = Array.isArray(srv.headerNames)
        ? srv.headerNames
        : (srv.headers && typeof srv.headers === 'object' ? Object.keys(srv.headers) : []);
      if (headerNames.length) entry.headerNames = [...new Set(headerNames)];
      servers[name] = entry;
    }
  }
  return {
    note: 'Connector manifest: names, types, URL templates and variable names only. Values live in project .env.',
    servers,
  };
}

function loadOptionalMod(candidates) {
  for (const cand of candidates) {
    try {
      if (fs.existsSync(cand)) return require(cand);
    } catch { /* ignore */ }
  }
  return null;
}

function loadHygieneChecker(root) {
  const mod = loadOptionalMod([
    path.resolve(__dirname, '..', 'scripts', 'hygiene-check.cjs'),
    path.join(root, '.forma', 'scripts', 'hygiene-check.cjs'),
  ]);
  return mod && typeof mod.scanRepository === 'function' ? mod : null;
}

function loadDocsPrivacyChecker(root) {
  const mod = loadOptionalMod([
    path.resolve(__dirname, '..', 'board', 'checks', 'docs-privacy.cjs'),
    path.join(root, '.forma', 'board', 'checks', 'docs-privacy.cjs'),
  ]);
  return mod && typeof mod.run === 'function' ? mod : null;
}

function loadBoardLinks(root) {
  const mod = loadOptionalMod([
    path.resolve(__dirname, '..', 'board', 'checks', 'board-links.cjs'),
    path.join(root, '.forma', 'board', 'checks', 'board-links.cjs'),
  ]);
  return mod && typeof mod.roleCardIndex === 'function' ? mod : null;
}

function collectRoleFilesUnder(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    if (SKIP_DIRS.has(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === 'run' && path.basename(dir) === 'agents') {
        try {
          for (const rf of fs.readdirSync(full)) {
            if (/\.md$/i.test(rf)) out.push({ name: rf.slice(0, -3), file: path.join(full, rf) });
          }
        } catch { /* ignore */ }
      } else {
        collectRoleFilesUnder(full, out);
      }
    }
  }
  return out;
}

/**
 * Evaluate the 5 Executor export-readiness predicates (v0.0.99, non-fail-fast).
 * Order: P2_structure -> P1_hygiene -> P3_privacy -> P4_experience -> P5_gate.
 * `--allow-dirty` never flips `template_export_ready` to true.
 */
function evaluateExport(opts = {}) {
  const root = path.resolve(opts.root || process.cwd());
  const tplDir = opts.dir || opts.templateDir ? path.resolve(opts.dir || opts.templateDir) : null;
  const tplCheck = checkTemplate({ root, dir: tplDir, allowProjectMetaOnly: !!opts.allowProjectMetaOnly });

  // P2_structure: docs _toc.json + STRUCTURE.md paths + TEMPLATE.json manifest/digest
  const p2Findings = [];
  const docsDir = path.join(root, 'project', 'docs');
  if (!tplDir && fs.existsSync(docsDir)) {
    for (const e of fs.readdirSync(docsDir, { withFileTypes: true })) {
      if (!e.isDirectory() || !/^\d+-/.test(e.name)) continue;
      const tocPath = path.join(docsDir, e.name, '_toc.json');
      if (!fs.existsSync(tocPath)) {
        p2Findings.push({
          address: `project/docs/${e.name}/_toc.json`,
          expected: '_toc.json present in numbered docs section',
          found: 'file missing',
        });
        continue;
      }
      try {
        const toc = readJson(tocPath);
        const items = Array.isArray(toc) ? toc : (toc.items || toc.pages || []);
        for (const it of items) {
          const pg = typeof it === 'string' ? it : (it && (it.page || it.file || it.path));
          if (!pg) continue;
          const pgAbs = path.join(docsDir, e.name, pg);
          if (!fs.existsSync(pgAbs)) {
            p2Findings.push({
              address: `project/docs/${e.name}/${pg}`,
              expected: 'page referenced by _toc.json exists',
              found: 'file missing',
            });
          }
        }
      } catch (err) {
        p2Findings.push({
          address: `project/docs/${e.name}/_toc.json`,
          expected: 'valid JSON',
          found: err.message,
        });
      }
    }
  }
  const structurePath = path.join(root, 'project', 'config', 'STRUCTURE.md');
  if (!tplDir && fs.existsSync(structurePath)) {
    const structText = fs.readFileSync(structurePath, 'utf8');
    const seen = new Set();
    for (const m of structText.matchAll(/`(project\/[^`*{}]+)`/g)) {
      const pRel = m[1].trim();
      if (seen.has(pRel) || /NNN|NN|YYYY/.test(pRel)) continue;
      seen.add(pRel);
      if (!fs.existsSync(path.join(root, ...pRel.split('/')))) {
        p2Findings.push({
          address: pRel,
          expected: 'path declared in project/config/STRUCTURE.md exists',
          found: 'missing on disk',
        });
      }
    }
  }
  for (const f of tplCheck.findings) {
    if (f.address.includes('TEMPLATE.json') || f.address.includes('template.json') || f.address.endsWith('ROUTE.md')) {
      p2Findings.push(f);
    }
  }
  const P2 = { id: 'P2_structure', ok: p2Findings.length === 0, findings: p2Findings };

  // P1_hygiene: repository hygiene check (ignores --allow-dirty)
  const p1Findings = [];
  const hygiene = loadHygieneChecker(root);
  if (hygiene) {
    const scan = hygiene.scanRepository(root);
    const violations = scan && Array.isArray(scan.violations) ? scan.violations : [];
    for (const v of violations) {
      p1Findings.push({
        address: posix(v.path || v.address || 'repository'),
        expected: 'no hygiene violation',
        found: v.reason || v.rule || 'violation',
      });
    }
  }
  const P1 = { id: 'P1_hygiene', ok: p1Findings.length === 0, findings: p1Findings };

  // P3_privacy: secret/PII/MCP checks + docs-privacy + experience privacy
  const p3Findings = tplCheck.findings.filter((f) => !f.address.includes('TEMPLATE.json') && !f.address.includes('template.json') && !f.address.endsWith('ROUTE.md'));
  const docsPriv = loadDocsPrivacyChecker(root);
  if (!tplDir && docsPriv) {
    for (const msgText of docsPriv.run({ root })) {
      p3Findings.push({
        address: String(msgText).split(':')[0] || 'docs',
        expected: 'no secret or sensitive pattern',
        found: String(msgText),
      });
    }
  }
  const expDir = path.join(root, 'project', 'experience');
  if (!tplDir && fs.existsSync(expDir)) {
    const siteHosts = new Set();
    const secrets = plumbScrub.loadSecrets(root, siteHosts);
    for (const rel of walkFiles(expDir)) {
      if (!TEXT_EXT.test(rel)) continue;
      const text = fs.readFileSync(path.join(expDir, rel), 'utf8');
      p3Findings.push(...scanPrivacy(text, `project/experience/${rel}`, secrets, siteHosts));
    }
  }
  const P3 = { id: 'P3_privacy', ok: p3Findings.length === 0, findings: p3Findings };

  // P4_experience: role_card or legacy:true for staged roles; produced_by.role valid
  const p4Findings = [];
  const extTplDir = path.join(root, extensions.ROOT_DIR, 'template');
  const stagedRoles = collectRoleFilesUnder(extTplDir);
  const allKnownRoles = new Set([
    ...stagedRoles.map((r) => r.name),
    ...collectRoleFilesUnder(path.join(root, extensions.ROOT_DIR, 'custom')).map((r) => r.name),
  ]);
  for (const ad of loadAdapters(root)) {
    const rd = ad && ad.sources && ad.sources.runRolesDir;
    if (!rd) continue;
    const absRd = path.join(root, ...String(rd).split('/'));
    if (!fs.existsSync(absRd)) continue;
    try {
      for (const rf of fs.readdirSync(absRd)) {
        if (/\.md$/i.test(rf)) allKnownRoles.add(rf.slice(0, -3));
      }
    } catch { /* ignore */ }
  }
  let rcMap = {};
  const rcFile = path.join(root, 'project', 'config', 'ROLE-CARDS.json');
  if (fs.existsSync(rcFile)) {
    try { rcMap = readJson(rcFile) || {}; } catch { rcMap = {}; }
  }
  for (const k of Object.keys(rcMap)) allKnownRoles.add(k);

  const bl = loadBoardLinks(root);
  const roleIdx = bl ? bl.roleCardIndex(root) : new Map();
  for (const sr of stagedRoles) {
    const info = roleIdx.get(sr.name);
    const rcEntry = rcMap[sr.name];
    const hasCard = Boolean((info && info.created) || (rcEntry && rcEntry.card));
    const isLegacy = Boolean((info && info.legacy) || (rcEntry && rcEntry.legacy === true));
    if (!hasCard && !isLegacy) {
      p4Findings.push({
        address: `role:${sr.name}`,
        expected: 'role created card in History or legacy:true in project/config/ROLE-CARDS.json',
        found: 'missing role_card and legacy marker',
      });
    }
  }
  const assetsFile = path.join(root, 'project', 'resources', '_assets.json');
  if (!tplDir && fs.existsSync(assetsFile)) {
    try {
      const reg = readJson(assetsFile);
      for (const e of Object.values((reg && reg.entries) || {})) {
        if (!e || !e.produced_by || !Object.prototype.hasOwnProperty.call(e.produced_by, 'role')) continue;
        const rName = typeof e.produced_by.role === 'string' ? e.produced_by.role.trim() : '';
        if (!rName || (allKnownRoles.size > 0 && !allKnownRoles.has(rName))) {
          p4Findings.push({
            address: e.path || 'project/resources/_assets.json',
            expected: 'produced_by.role references an existing role',
            found: rName ? `unknown role "${rName}"` : 'empty produced_by.role',
          });
        }
      }
    } catch (err) {
      p4Findings.push({
        address: 'project/resources/_assets.json',
        expected: 'valid JSON',
        found: err.message,
      });
    }
  }
  const P4 = { id: 'P4_experience', ok: p4Findings.length === 0, findings: p4Findings };

  const ready = P1.ok && P2.ok && P3.ok && P4.ok && tplCheck.ok;
  const P5 = {
    id: 'P5_gate',
    ok: ready,
    findings: ready ? [] : [{
      address: 'template_export_ready',
      expected: 'P1 && P2 && P3 && P4 && checkTemplate.ok',
      found: [P1, P2, P3, P4].filter((p) => !p.ok).map((p) => p.id).join(', ') || 'checkTemplate failed',
    }],
  };

  const result = {
    ok: ready,
    template_export_ready: ready,
    predicates: [P2, P1, P3, P4, P5],
    target: tplCheck.target,
    route: tplCheck.route,
    manifest: tplCheck.manifest,
    scannedFiles: tplCheck.scannedFiles,
    findings: [...P2.findings, ...P1.findings, ...P3.findings, ...P4.findings],
    checkedAt: new Date().toISOString(),
    cycle: opts.cycle || null,
  };

  if (opts.record !== false && fs.existsSync(path.join(root, '.forma'))) {
    try {
      const logDir = path.join(root, '.forma', 'living');
      ensureDir(logDir);
      fs.appendFileSync(path.join(logDir, 'executor-runs.jsonl'), JSON.stringify({
        ts: result.checkedAt,
        kind: 'export_check',
        cycle: result.cycle,
        template_export_ready: ready,
        failed: result.predicates.filter((p) => !p.ok).map((p) => p.id),
      }) + '\n', 'utf8');
    } catch { /* telemetry must not break check */ }
  }
  return result;
}

function packTemplate(opts = {}) {
  const root = path.resolve(opts.root || process.cwd());
  const current = readCurrentTemplate(root);
  const name = String(opts.name || current.name || '').trim();
  if (!name || name === 'none') {
    throw new Error('template name is required (--name <name>)');
  }
  if (!/^[a-z0-9][a-z0-9._-]*$/i.test(name)) {
    throw new Error(`invalid template name: ${name}`);
  }
  const routeSrc = fsLib.projectFile(root, 'ROUTE.md');
  if (!fs.existsSync(routeSrc)) {
    throw new Error('project/config/ROUTE.md not found; cannot pack template without a route');
  }

  const hasAllowDirty = opts.allowDirty !== undefined;
  const allowDirtyReason = hasAllowDirty ? String(opts.allowDirty || '').trim() : '';
  if (hasAllowDirty && !allowDirtyReason) {
    throw new Error('--allow-dirty requires a non-empty reason (e.g. --allow-dirty "legacy artifact")');
  }

  let hygieneOverride = null;
  const exportEval = evaluateExport({ root, cycle: opts.cycle || null, record: opts.record !== false, allowProjectMetaOnly: true });
  if (!exportEval.template_export_ready) {
    if (!allowDirtyReason) {
      const nonGateFailed = exportEval.predicates.filter((p) => p.id !== 'P5_gate' && !p.ok);
      if (nonGateFailed.length === 1 && nonGateFailed[0].id === 'P1_hygiene') {
        const hv = nonGateFailed[0].findings;
        const sample = hv.slice(0, 5).map((v) => v.address).join(', ');
        const more = hv.length > 5 ? ` (+${hv.length - 5} more)` : '';
        throw new Error(
          `hygiene check failed: ${hv.length} violation(s) found [${sample}${more}]. ` +
          'Fix or exempt them in project/config/HYGIENE.json, or pass --allow-dirty "<reason>"'
        );
      }
      const failedIds = exportEval.predicates.filter((p) => !p.ok).map((p) => p.id).join(', ');
      const sample = exportEval.findings.slice(0, 5).map((f) => `${f.address}: ${f.found}`).join('; ');
      const more = exportEval.findings.length > 5 ? ` (+${exportEval.findings.length - 5} more)` : '';
      throw new Error(
        `export gate failed [${failedIds}]: ${exportEval.findings.length} finding(s) [${sample}${more}]. ` +
        'Fix them or pass --allow-dirty "<reason>" to pack a draft (template_export_ready stays false)'
      );
    }
    hygieneOverride = allowDirtyReason;
  }

  const outDir = opts.out ? path.resolve(opts.out) : path.join(root, 'project', 'templates', name);
  const siteHosts = new Set();
  const secrets = plumbScrub.loadSecrets(root, siteHosts);
  const totals = {};
  const written = [];

  // Read optional project/config/TEMPLATE.json for metadata defaults
  let projectMeta = {};
  const projTplJson = path.join(root, 'project', 'config', 'TEMPLATE.json');
  if (fs.existsSync(projTplJson)) {
    try { projectMeta = readJson(projTplJson) || {}; } catch { projectMeta = {}; }
  }

  const version = String(opts.version || projectMeta.version || '0.1.0');
  const description = String(opts.description || projectMeta.description || '');

  // Prepare clean staging dir first so fail-closed errors leave outDir untouched
  const stageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-pack-'));
  try {
    const putText = (rel, text) => {
      const dst = path.join(stageDir, ...rel.split('/'));
      ensureDir(path.dirname(dst));
      fs.writeFileSync(dst, text, 'utf8');
      written.push(rel);
    };
    const putFile = (src, rel) => {
      const dst = path.join(stageDir, ...rel.split('/'));
      ensureDir(path.dirname(dst));
      if (TEXT_EXT.test(src)) {
        const clean = anonymizeContent(fs.readFileSync(src, 'utf8'), rel, secrets, siteHosts, root, totals);
        fs.writeFileSync(dst, clean, 'utf8');
      } else {
        fs.copyFileSync(src, dst);
      }
      written.push(rel);
    };

    // 1. ROUTE.md
    assertNotSymlink(routeSrc, 'project/config/ROUTE.md');
    const routeText = anonymizeContent(fs.readFileSync(routeSrc, 'utf8'), 'ROUTE.md', secrets, siteHosts, root, totals);
    putText('ROUTE.md', routeText);

    // 2. goals/
    const goalsDir = path.join(root, 'project', 'goals');
    for (const rel of walkFiles(goalsDir)) {
      if (!/\.md$/i.test(rel)) continue;
      putFile(path.join(goalsDir, rel), posix(path.join('goals', rel)));
    }

    // 3. project/extensions/template/
    const extTplDir = path.join(root, extensions.ROOT_DIR, 'template');
    for (const rel of walkFiles(extTplDir)) {
      putFile(path.join(extTplDir, rel), posix(path.join('extensions', rel)));
    }

    // 4. configStubs (if declared in project/config/TEMPLATE.json)
    const configStubs = [];
    if (Array.isArray(projectMeta.configStubs)) {
      for (const stubRel of projectMeta.configStubs) {
        const relNorm = posix(String(stubRel));
        const absStub = path.join(root, ...relNorm.split('/'));
        if (!fs.existsSync(absStub)) continue;
        const stStub = assertNotSymlink(absStub, relNorm);
        if (!stStub.isFile()) continue;
        const base = path.basename(relNorm);
        putFile(absStub, posix(path.join('config', base)));
        configStubs.push(relNorm);
      }
    }

    // 5. mcp.json
    const mcpDoc = collectMcpSanitized(root, secrets, siteHosts, totals);
    const serverNames = Object.keys(mcpDoc.servers);
    if (serverNames.length) {
      putText('mcp.json', JSON.stringify(mcpDoc, null, 2) + '\n');
    }

    // 6. template.json (treeDigest computed over staged files excluding template.json)
    const requiredConsents = detectRequiredConsents(written, { mcpServers: serverNames, projectMeta });
    const treeDigest = computeTreeDigest(stageDir);
    const manifest = {
      schema: SCHEMA,
      name,
      version,
      description,
      route: 'project/config/ROUTE.md',
      extensionsLayer: 'template',
      configStubs,
      mcp: serverNames.length ? { file: 'mcp.json', servers: serverNames } : { servers: [] },
      requiredConsents,
      treeDigest,
      template_export_ready: exportEval.template_export_ready,
      ...(hygieneOverride ? { status: 'draft', hygiene_override: hygieneOverride } : {}),
      anonymize: { scrubber: 'plumb-scrub', counts: totals },
    };
    const errs = validateManifest(manifest);
    if (errs.length) throw new Error(`invalid template manifest: ${errs.join('; ')}`);
    putText('template.json', JSON.stringify(manifest, null, 2) + '\n');

    ensureDir(outDir);
    for (const rel of written) {
      const s = path.join(stageDir, ...rel.split('/'));
      const d = path.join(outDir, ...rel.split('/'));
      ensureDir(path.dirname(d));
      fs.copyFileSync(s, d);
    }

    const result = { ok: true, template_export_ready: exportEval.template_export_ready, outDir: posix(outDir), manifest, files: written.sort(), scrubCounts: totals };
    if (hygieneOverride) result.hygiene_override = hygieneOverride;
    return result;
  } finally {
    fs.rmSync(stageDir, { recursive: true, force: true });
  }
}

function updateProjectTemplateBlock(root, { name, source, status }) {
  const f = i18n.projectMdPath(root);
  if (!f) return false;
  let text = fs.readFileSync(f, 'utf8');
  const current = readCurrentTemplate(root);
  const nextStatus = current.status && /verified ready/i.test(current.status) ? current.status : `\`${status}\``;
  text = i18n.setRow(text, 'name', `\`${name}\``);
  text = i18n.setRow(text, 'source', source);
  text = i18n.setRow(text, 'status', nextStatus);
  fs.writeFileSync(f, text, 'utf8');
  return true;
}

function findPrimaryRoleEngine(root) {
  const adapters = loadAdapters(root);
  if (adapters.length) {
    const primary = adapters.find((a) => {
      const src = a.sources || {};
      const scriptsDir = src.scriptsDir || posix(path.join(a.dir, 'scripts'));
      const hasGen = fs.existsSync(path.join(root, ...scriptsDir.split('/'), 'gen-roles.cjs'));
      return !hasGen && src.runRolesDir === posix(path.join(a.dir, 'agents', 'run'));
    });
    if (primary) return [String(primary.dir).replace(/^\./, '')];
    return adapters.map((a) => String(a.dir).replace(/^\./, ''));
  }
  return Object.keys(extensions.engineDirs(root));
}

function verifyTemplateBeforeApply({ tplDir, manifest, consent }) {
  const tree = scanTree(tplDir, { throwOnSymlink: true });
  if (manifest && manifest.treeDigest !== undefined) {
    const actualDigest = computeTreeDigest(tplDir);
    if (actualDigest !== manifest.treeDigest) {
      throw new Error(`template treeDigest mismatch: expected ${manifest.treeDigest}, got ${actualDigest}`);
    }
  }
  const requiredConsents = (manifest && Array.isArray(manifest.requiredConsents))
    ? manifest.requiredConsents
    : detectRequiredConsents(tree.files, { manifest });
  const granted = normalizeConsents(consent);
  const missing = requiredConsents.filter((c) => !granted.has(c));
  if (missing.length) {
    const tplName = (manifest && manifest.name) || path.basename(tplDir);
    throw new Error(
      `template "${tplName}" requires explicit consent for: ${missing.join(', ')} (pass --consent ${missing.join(',')})`
    );
  }
  return { tree, requiredConsents };
}

function applyTemplate(target, opts = {}) {
  const root = path.resolve(opts.root || process.cwd());
  const yes = !!opts.yes;
  const resolved = resolveTemplateDir(target, root, opts);
  if (!resolved) {
    throw new Error(`template not found: ${target}`);
  }
  try {
    return applyTemplateResolved(resolved, root, opts, yes);
  } finally {
    if (resolved && typeof resolved.cleanup === 'function') {
      try { resolved.cleanup(); } catch { /* ignore cleanup error */ }
    }
  }
}

function applyTemplateResolved(resolved, root, opts, yes) {
  const tplDir = resolved.dir;
  scanTree(tplDir, { throwOnSymlink: true });
  const mfPath = path.join(tplDir, 'template.json');
  let manifest = null;
  if (fs.existsSync(mfPath)) {
    manifest = readJson(mfPath);
    const errs = validateManifest(manifest);
    if (errs.length) throw new Error(`invalid template.json in ${tplDir}: ${errs.join('; ')}`);
  }
  verifyTemplateBeforeApply({ tplDir, manifest, consent: opts.consent });

  const name = (manifest && manifest.name) || resolved.name;
  const version = (manifest && manifest.version) || readLegacyVersion(tplDir);
  const written = [];
  const kept = [];

  const copyEntry = (src, relDst, overwrite) => {
    const dst = path.join(root, ...relDst.split('/'));
    if (fs.existsSync(dst) && !overwrite) {
      kept.push(relDst);
      return false;
    }
    ensureDir(path.dirname(dst));
    fs.copyFileSync(src, dst);
    written.push(relDst);
    return true;
  };

  const legacyBase = path.join(tplDir, 'skills', name, 'template');
  if (manifest || fs.existsSync(path.join(tplDir, 'ROUTE.md')) || fs.existsSync(path.join(tplDir, 'extensions'))) {
    // 1. ROUTE.md
    const routeSrc = [path.join(tplDir, 'ROUTE.md'), path.join(tplDir, 'project', 'config', 'ROUTE.md')].find((p) => fs.existsSync(p));
    if (routeSrc) copyEntry(routeSrc, 'project/config/ROUTE.md', yes);

    // 2. goals/
    const goalsSrc = path.join(tplDir, 'goals');
    for (const rel of walkFiles(goalsSrc)) {
      copyEntry(path.join(goalsSrc, rel), posix(path.join('project', 'goals', rel)), yes);
    }

    // 3. config/ stubs (never overwrite PROJECT.md)
    const cfgSrc = path.join(tplDir, 'config');
    for (const rel of walkFiles(cfgSrc)) {
      if (rel === 'PROJECT.md') continue;
      copyEntry(path.join(cfgSrc, rel), posix(path.join('project', 'config', rel)), yes);
    }

    // 4. extensions/ -> project/extensions/template/
    const extSrc = path.join(tplDir, 'extensions');
    for (const rel of walkFiles(extSrc)) {
      copyEntry(path.join(extSrc, rel), posix(path.join(extensions.ROOT_DIR, 'template', rel)), yes);
    }

    // 5. mcp.json -> project/config/template-mcp.json
    const mcpSrc = path.join(tplDir, 'mcp.json');
    if (fs.existsSync(mcpSrc)) {
      copyEntry(mcpSrc, 'project/config/template-mcp.json', yes);
    }
  } else if (fs.existsSync(legacyBase)) {
    // Legacy plugin template layout -> project/extensions/template/ + project/
    const projSrc = path.join(legacyBase, 'project');
    for (const rel of walkFiles(projSrc)) {
      if (rel === 'config/PROJECT.md' || rel === 'PROJECT.md') continue;
      copyEntry(path.join(projSrc, rel), posix(path.join('project', rel)), yes);
    }
    const scriptsSrc = path.join(legacyBase, 'scripts');
    for (const rel of walkFiles(scriptsSrc)) {
      copyEntry(path.join(scriptsSrc, rel), posix(path.join(extensions.ROOT_DIR, 'template', 'shared', 'scripts', rel)), yes);
    }
    const ownSkill = path.join(tplDir, 'skills', name, 'SKILL.md');
    if (fs.existsSync(ownSkill)) {
      copyEntry(ownSkill, posix(path.join(extensions.ROOT_DIR, 'template', 'shared', 'skills', name, 'SKILL.md')), yes);
    }
    const ownMcp = path.join(legacyBase, 'mcp.json');
    if (fs.existsSync(ownMcp)) {
      copyEntry(ownMcp, posix(path.join(extensions.ROOT_DIR, 'template', 'shared', 'skills', name, 'mcp.json')), yes);
    }
    const skillsDir = path.join(tplDir, 'skills');
    if (fs.existsSync(skillsDir)) {
      for (const e of fs.readdirSync(skillsDir, { withFileTypes: true })) {
        if (!e.isDirectory() || e.name === name) continue;
        const sub = path.join(skillsDir, e.name);
        for (const rel of walkFiles(sub)) {
          copyEntry(path.join(sub, rel), posix(path.join(extensions.ROOT_DIR, 'template', 'shared', 'skills', e.name, rel)), yes);
        }
      }
    }
    const runSrc = path.join(legacyBase, 'agents', 'run');
    if (fs.existsSync(runSrc)) {
      const targetEngines = findPrimaryRoleEngine(root);
      for (const rel of walkFiles(runSrc)) {
        if (!/\.md$/i.test(rel)) continue;
        for (const eng of targetEngines) {
          copyEntry(path.join(runSrc, rel), posix(path.join(extensions.ROOT_DIR, 'template', eng, 'agents', 'run', rel)), yes);
        }
      }
    }
  } else {
    throw new Error(`unrecognized template layout at ${tplDir}`);
  }

  const syncResult = extensions.sync(root);
  const sourceStr = version ? `\`${name}@${version}\`` : `forma template, \`${name}\``;
  const projectUpdated = updateProjectTemplateBlock(root, { name, source: sourceStr, status: 'forming with the human' });

  return {
    ok: true,
    name,
    version,
    source: sourceStr,
    templateDir: posix(tplDir),
    written,
    kept,
    syncResult,
    projectUpdated,
  };
}

function parseCliArgs(argv) {
  const opts = {};
  const rest = [];
  const flags = new Set(['json', 'yes', 'help', 'selftest', 'export']);
  const multi = new Set(['consent']);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h') { opts.help = true; continue; }
    const m = /^--([^=]+)(?:=(.*))?$/.exec(a);
    if (!m) { rest.push(a); continue; }
    if (flags.has(m[1])) {
      opts[m[1]] = true;
    } else if (multi.has(m[1])) {
      const val = m[2] !== undefined ? m[2] : argv[++i];
      if (!Array.isArray(opts[m[1]])) opts[m[1]] = [];
      if (val !== undefined) opts[m[1]].push(val);
    } else if (m[1] === 'allow-dirty') {
      if (m[2] !== undefined) {
        opts[m[1]] = m[2];
      } else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
        opts[m[1]] = argv[++i];
      } else {
        opts[m[1]] = '';
      }
    } else {
      opts[m[1]] = m[2] !== undefined ? m[2] : argv[++i];
    }
  }
  return { cmd: rest[0] || null, rest: rest.slice(1), opts };
}

const HELP = [
  'forma template — manage portable project templates (Epic 10)',
  '',
  'Usage:',
  '  forma template list [--root <dir>] [--json]',
  '  forma template check [--root <dir>] [--dir <templateDir>] [--json]',
  '  forma template pack --name <name> [--root <dir>] [--out <dir>] [--version <ver>] [--description <text>] [--allow-dirty "<reason>"] [--json]',
  '  forma template apply <name-or-path> [--root <dir>] [--yes] [--consent <fact>] [--json]',
  '  forma template --selftest',
  '',
].join('\n');

function printResult(res, json) {
  if (json) {
    process.stdout.write(JSON.stringify(res, null, 2) + '\n');
    return;
  }
  if (res.templates) {
    const cur = res.current || {};
    console.log(`Current project template: ${cur.name || 'none'} (source: ${cur.source || '-'}, status: ${cur.status || '-'})`);
    if (!res.templates.length) {
      console.log('Available templates: none');
      return;
    }
    console.log('Available templates:');
    for (const t of res.templates) {
      console.log(`  - ${t.name}${t.version ? '@' + t.version : ''} [${t.kind}/${t.scope}]${t.description ? ' — ' + t.description : ''}`);
    }
    return;
  }
  if (Array.isArray(res.findings)) {
    console.log(`template check (${res.target}): ${res.ok ? 'PASS' : 'FAIL'} (${res.scannedFiles} file(s) scanned, ${res.findings.length} finding(s))`);
    for (const f of res.findings) {
      console.log(`  - ${f.address} — expected: ${f.expected} — found: ${f.found}`);
    }
    return;
  }
  if (res.outDir) {
    if (res.hygiene_override) {
      console.error(`template pack: WARNING: hygiene override active (reason: ${res.hygiene_override})`);
    }
    console.log(`template pack: ${res.manifest.name}@${res.manifest.version} -> ${res.outDir} (${res.files.length} file(s))`);
    return;
  }
  if (res.syncResult) {
    console.log(`template apply: ${res.name}${res.version ? '@' + res.version : ''} (written ${res.written.length}, kept ${res.kept.length}, synced ${res.syncResult.written.length})`);
  }
}

function selftest() {
  const base = process.env.FORMA_TEST_TMP || os.tmpdir();
  ensureDir(base);
  const tmp = fs.mkdtempSync(path.join(base, 'forma-tpl-cli-'));
  const failures = [];
  const expect = (cond, msg) => { if (!cond) failures.push(msg); };
  try {
    const srcRoot = path.join(tmp, 'src');
    const dstRoot = path.join(tmp, 'dst');
    const packDir = path.join(tmp, 'packed', 'demo-tpl');

    const setupAdapters = (rootDir) => {
      for (const eng of ['eng-a', 'eng-b']) {
        const dir = path.join(rootDir, '.' + eng);
        ensureDir(dir);
        fs.writeFileSync(path.join(dir, 'forma-adapter.cjs'), [
          `'use strict';`,
          `module.exports = {`,
          `  engine: '${eng}',`,
          `  sources: { skillsDir: '.${eng}/skills', scriptsDir: '.${eng}/scripts', runRolesDir: '.${eng}/agents/run' }`,
          `};`,
        ].join('\n'));
      }
    };

    setupAdapters(srcRoot);
    ensureDir(path.join(srcRoot, 'project', 'config'));
    ensureDir(path.join(srcRoot, 'project', 'goals', 'goal-01'));
    ensureDir(path.join(srcRoot, 'project', 'extensions', 'template', 'shared', 'skills', 'demo-skill'));
    ensureDir(path.join(srcRoot, 'project', 'extensions', 'template', 'shared', 'scripts'));
    fs.writeFileSync(path.join(srcRoot, '.env'), 'DEMO_SECRET=SuperSecretTokenValue99\nSITE_URL=https://client-shop.example.org/app\n');
    fs.writeFileSync(path.join(srcRoot, '.mcp.json'), JSON.stringify({
      mcpServers: {
        site: { type: 'http', url: 'https://client-shop.example.org/mcp', headers: { Authorization: 'Bearer SuperSecretTokenValue99' } },
      },
    }));
    fs.writeFileSync(path.join(srcRoot, 'project', 'config', 'PROJECT.md'), [
      '# Project configuration',
      '**Project template** <!-- k:template -->:',
      '| Field | Value |',
      '|---|---|',
      '| Name <!-- k:name --> | — |',
      '| Source <!-- k:source --> | — |',
      '| Status <!-- k:status --> | `none` |',
    ].join('\n'));
    fs.writeFileSync(path.join(srcRoot, 'project', 'config', 'ROUTE.md'), '# Route\n\n## Steps\n\n| N | Step |\n|---|---|\n| 1 | Build |\n');
    fs.writeFileSync(path.join(srcRoot, 'project', 'goals', 'goal-01', 'GOAL.md'), '# Goal 01\n\nConnect https://client-shop.example.org/app with SuperSecretTokenValue99.\n');
    fs.writeFileSync(path.join(srcRoot, 'project', 'extensions', 'template', 'shared', 'skills', 'demo-skill', 'SKILL.md'), '---\nname: demo-skill\n---\n# Demo\n');
    fs.writeFileSync(path.join(srcRoot, 'project', 'extensions', 'template', 'shared', 'scripts', 'helper.cjs'), `'use strict';\nconst x = 1;\n`);

    const l1 = listTemplates({ root: srcRoot });
    expect(l1.ok && l1.current.present, 'listTemplates reads PROJECT.md');

    const cClean = checkTemplate({ root: srcRoot });
    expect(cClean.ok, 'clean project template passes check: ' + JSON.stringify(cClean.findings));

    const dirtyFile = path.join(srcRoot, 'project', 'extensions', 'template', 'shared', 'scripts', 'dirty.cjs');
    fs.writeFileSync(dirtyFile, `const tok = "SuperSecretTokenValue99"; // mail dev@client.example.org\n`);
    const cDirty = checkTemplate({ root: srcRoot });
    expect(!cDirty.ok && cDirty.findings.length >= 2, 'dirty extension file fails check');
    fs.rmSync(dirtyFile);

    const packed = packTemplate({ root: srcRoot, name: 'demo-tpl', out: packDir, version: '1.2.0', description: 'Demo template' });
    expect(packed.ok, 'packTemplate succeeds');
    expect(/^sha256:[a-f0-9]{64}$/.test(packed.manifest.treeDigest || ''), 'packTemplate writes sha256 treeDigest');
    expect(
      JSON.stringify(packed.manifest.requiredConsents) === JSON.stringify(['mcp', 'scripts']),
      'packTemplate detects requiredConsents'
    );
    expect(fs.existsSync(path.join(packDir, 'template.json')), 'template.json created');
    expect(fs.existsSync(path.join(packDir, 'ROUTE.md')), 'ROUTE.md packed');
    expect(fs.existsSync(path.join(packDir, 'mcp.json')), 'mcp.json packed');
    const packedGoal = fs.readFileSync(path.join(packDir, 'goals', 'goal-01', 'GOAL.md'), 'utf8');
    expect(!packedGoal.includes('SuperSecretTokenValue99') && !packedGoal.includes('client-shop.example.org'), 'packed goal anonymized');
    const packedMcp = fs.readFileSync(path.join(packDir, 'mcp.json'), 'utf8');
    expect(!packedMcp.includes('SuperSecretTokenValue99') && packedMcp.includes('headerNames'), 'packed mcp has headerNames without secret');

    const cPacked = checkTemplate({ root: srcRoot, dir: packDir });
    expect(cPacked.ok, 'packed template directory passes checkTemplate: ' + JSON.stringify(cPacked.findings));

    // Apply to a fresh multi-engine destination project
    setupAdapters(dstRoot);
    ensureDir(path.join(dstRoot, 'project', 'config'));
    fs.writeFileSync(path.join(dstRoot, 'project', 'config', 'PROJECT.md'), fs.readFileSync(path.join(srcRoot, 'project', 'config', 'PROJECT.md'), 'utf8'));

    let deniedWithoutConsent = false;
    try {
      applyTemplate(packDir, { root: dstRoot, yes: true });
    } catch (e) {
      deniedWithoutConsent = /consent/i.test(e.message);
    }
    expect(deniedWithoutConsent, 'applyTemplate refuses without --consent when requiredConsents non-empty');

    const applied = applyTemplate(packDir, { root: dstRoot, yes: true, consent: ['mcp', 'scripts'] });
    expect(applied.ok, 'applyTemplate succeeds');
    expect(fs.existsSync(path.join(dstRoot, 'project', 'config', 'ROUTE.md')), 'ROUTE.md applied');
    expect(fs.existsSync(path.join(dstRoot, 'project', 'extensions', 'template', 'shared', 'skills', 'demo-skill', 'SKILL.md')), 'template extension laid');
    expect(fs.existsSync(path.join(dstRoot, '.eng-a', 'skills', 'demo-skill', 'SKILL.md')), 'synced to engine A skills');
    expect(fs.existsSync(path.join(dstRoot, '.eng-b', 'skills', 'demo-skill', 'SKILL.md')), 'synced to engine B skills');
    expect(fs.existsSync(path.join(dstRoot, '.eng-a', 'scripts', 'helper.cjs')), 'synced to engine A scripts');
    expect(fs.existsSync(path.join(dstRoot, '.eng-b', 'scripts', 'helper.cjs')), 'synced to engine B scripts');
    const curAfter = readCurrentTemplate(dstRoot);
    expect(curAfter.name === 'demo-tpl' && /1\.2\.0/.test(curAfter.source || ''), 'PROJECT.md k:template updated');
  } catch (e) {
    failures.push('unexpected error: ' + (e && e.stack ? e.stack : String(e)));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  if (failures.length) {
    console.error(`template-cli selftest: FAIL (${failures.length})`);
    for (const f of failures) console.error('  - ' + f);
    return 1;
  }
  console.log('template-cli selftest: PASS');
  return 0;
}

function main(argv, envOpts = {}) {
  const { cmd, rest, opts } = parseCliArgs(argv);
  if (opts.selftest) return selftest();
  if (opts.help || cmd === 'help' || !cmd) {
    process.stdout.write(HELP);
    return cmd || opts.help ? 0 : 2;
  }
  try {
    if (cmd === 'list') {
      const res = listTemplates({ root: opts.root || opts.dir, templatesDir: envOpts.templatesDir });
      printResult(res, !!opts.json);
      return 0;
    }
    if (cmd === 'check') {
      const res = opts.export
        ? evaluateExport({ root: opts.root, dir: opts.dir, cycle: opts.cycle || null })
        : checkTemplate({ root: opts.root, dir: opts.dir });
      printResult(res, !!opts.json);
      return res.ok ? 0 : 1;
    }
    if (cmd === 'pack') {
      const hasAllowDirty = Object.prototype.hasOwnProperty.call(opts, 'allow-dirty');
      const res = packTemplate({
        root: opts.root || opts.dir,
        name: opts.name || rest[0],
        out: opts.out,
        version: opts.version,
        description: opts.description,
        allowDirty: hasAllowDirty ? opts['allow-dirty'] : undefined,
      });
      if (opts.json && res.hygiene_override) {
        console.error(`template pack: WARNING: hygiene override active (reason: ${res.hygiene_override})`);
      }
      printResult(res, !!opts.json);
      return 0;
    }
    if (cmd === 'apply') {
      const target = rest[0] || opts.name;
      if (!target) throw new Error('usage: forma template apply <name-or-path> [--root <dir>] [--yes] [--consent <fact>]');
      const res = applyTemplate(target, {
        root: opts.root || opts.dir,
        yes: !!opts.yes,
        consent: opts.consent,
        templatesDir: envOpts.templatesDir,
      });
      printResult(res, !!opts.json);
      return 0;
    }
    console.error(`Unknown template subcommand: ${cmd}\n\n${HELP}`);
    return 2;
  } catch (e) {
    if (opts.json) {
      process.stdout.write(JSON.stringify({ ok: false, error: e.message || String(e) }, null, 2) + '\n');
    } else {
      console.error(`template ${cmd}: ${e.message || String(e)}`);
    }
    return 1;
  }
}

module.exports = {
  SCHEMA,
  ALLOWED_CONSENTS,
  validateManifest,
  computeTreeDigest,
  findNativeBinary,
  tryNativeTreeDigest,
  detectRequiredConsents,
  normalizeConsents,
  parseExternalTemplateSpec,
  isExternalTemplateSpec,
  fetchExternalTemplate,
  resolveTemplateDir,
  listTemplates,
  checkTemplate,
  evaluateExport,
  packTemplate,
  applyTemplate,
  selftest,
  main,
};

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}
