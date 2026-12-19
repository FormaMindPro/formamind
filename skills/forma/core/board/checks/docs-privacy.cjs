#!/usr/bin/env node
'use strict';

// Technical privacy gate for documentation (Prohibitions 15 & 17):
// Scans project/docs/ and .forma/manual/ for leaked secrets from .env / project/VARS/credentials.md
// and common API key / private key patterns. Never prints secret values.
//
// Usage:
//   node .forma/board/checks/docs-privacy.cjs [--root DIR]

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { walk } = require('../../dashboard/lib/fs.cjs');

const NATIVE_BIN_NAME = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';
const NATIVE_SCRUB_TIMEOUT_MS = 5000;
const MAX_BATCH_BYTES = 12 * 1024 * 1024;

function findNativeBinary(root) {
  if (process.env.FORMA_DISABLE_NATIVE === '1' || !root) return null;
  const candidate = path.join(root, '.forma', 'bin', NATIVE_BIN_NAME);
  try {
    return fs.statSync(candidate).isFile() ? candidate : null;
  } catch {
    return null;
  }
}

function tryNativeScrubStdin(text, root) {
  const binPath = findNativeBinary(root);
  if (!binPath) return null;
  try {
    const r = spawnSync(binPath, ['scrub', '--mode', 'secrets', '--stdin', '--root', root], {
      input: String(text),
      cwd: root,
      encoding: 'utf8',
      timeout: NATIVE_SCRUB_TIMEOUT_MS,
      windowsHide: true,
    });
    if (!r || r.error || (r.status !== 0 && r.status !== 1) || !r.stdout) return null;
    const parsed = JSON.parse(String(r.stdout).trim());
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || typeof parsed.clean !== 'boolean') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function tryNativeScrubFile(fileAbs, root) {
  const binPath = findNativeBinary(root);
  if (!binPath) return null;
  try {
    const r = spawnSync(binPath, ['scrub', '--mode', 'secrets', '--file', fileAbs, '--root', root], {
      cwd: root,
      encoding: 'utf8',
      timeout: NATIVE_SCRUB_TIMEOUT_MS,
      windowsHide: true,
    });
    if (!r || r.error || (r.status !== 0 && r.status !== 1) || !r.stdout) return null;
    const parsed = JSON.parse(String(r.stdout).trim());
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || typeof parsed.clean !== 'boolean') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function loadScrubber(root) {
  const candidates = [
    path.join(__dirname, '..', '..', 'scripts', 'plumb-scrub.cjs'),
    path.join(root, '.forma', 'scripts', 'plumb-scrub.cjs'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return require(p);
  }
  return null;
}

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

function run({ root }) {
  const problems = [];
  const scrubber = loadScrubber(root);
  const secrets = scrubber ? scrubber.loadSecrets(root, new Set()) : [];
  const dirs = [
    { rel: 'project/docs', abs: path.join(root, 'project', 'docs') },
    { rel: '.forma/manual', abs: path.join(root, '.forma', 'manual') },
  ];

  const entries = [];
  let totalBytes = 0;
  for (const d of dirs) {
    if (!fs.existsSync(d.abs)) continue;
    const files = walk(d.abs, { ext: '.md', symlinks: true });
    for (const f of files) {
      const full = path.join(d.abs, f);
      const rel = `${d.rel}/${f}`.replace(/\\/g, '/');
      let text;
      try {
        text = fs.readFileSync(full, 'utf8');
      } catch {
        continue;
      }
      totalBytes += Buffer.byteLength(text, 'utf8') + 2;
      entries.push({ full, rel, text });
    }
  }

  // Fast-path: single native batch scan over all doc texts; pinpoint per-file only if not clean.
  let batchClean = false;
  if (entries.length > 0 && totalBytes < MAX_BATCH_BYTES && findNativeBinary(root)) {
    const combined = entries.map((e) => e.text).join('\n\n');
    const res = tryNativeScrubStdin(combined, root);
    if (res && res.clean === true) {
      batchClean = true;
    }
  }

  for (const { full, rel, text } of entries) {
    if (scrubber && secrets.length) {
      const leaked = scrubber.residue(text, secrets);
      if (leaked.length) {
        problems.push(`${rel}: secret residue detected (${leaked.length} item(s); values redacted)`);
      }
    }
    if (batchClean) continue;
    const nativeFile = findNativeBinary(root) ? tryNativeScrubFile(full, root) : null;
    if (nativeFile) {
      if (!nativeFile.clean && Array.isArray(nativeFile.findings)) {
        for (const f of nativeFile.findings) {
          problems.push(`${rel}: matched sensitive pattern "${f.kind || 'secret'}"`);
        }
      }
      continue;
    }
    for (const pat of KEY_PATTERNS) {
      if (pat.re.test(text)) {
        problems.push(`${rel}: matched sensitive pattern "${pat.name}"`);
      }
    }
  }
  return problems;
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  const idx = argv.indexOf('--root');
  const root = idx >= 0 ? path.resolve(argv[idx + 1]) : process.cwd();
  const problems = run({ root });
  if (problems.length) {
    for (const p of problems) console.error('FAIL:', p);
    console.error(`docs-privacy: ${problems.length} finding(s)`);
    process.exit(1);
  }
  console.log('docs-privacy: 0 findings (project/docs & .forma/manual clean)');
}

module.exports = { id: 'docs-privacy', since: null, run, findNativeBinary, tryNativeScrubStdin, tryNativeScrubFile };
