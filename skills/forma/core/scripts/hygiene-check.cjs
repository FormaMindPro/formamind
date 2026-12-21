#!/usr/bin/env node
'use strict';

// Deterministic project hygiene scanner (zero external dependencies, pure ASCII).
// Reads project/config/HYGIENE.json when present; falls back to built-in defaults.
// Exit codes: 0 = clean (or --soft), 1 = violations found, 2 = usage error.

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const SKIP_DIRS = new Set(['.git', 'node_modules', 'work', '.forma-lab-home']);

const DEFAULT_CONFIG = {
  version: 1,
  zones: {
    root: {
      forbid_patterns: ['*.tmp', '*.bak', '*.backup', '*.orig', 'scratch-*', 'tmp-*'],
    },
    assets: {
      paths: ['assets', 'project/resources', 'project/cards/*/assets'],
      forbid_patterns: [
        '*.bak',
        '*.backup',
        '*_backup*',
        '*_old*',
        '*.orig',
        '*.tmp',
        '*.zip',
        '*.tar',
        '*.tar.gz',
        '*.7z',
        '*.rar',
      ],
    },
  },
  quarantine_dir: 'R:/forma-tmp/quarantine',
  exceptions: [],
};

function globToRegex(pattern) {
  const escaped = String(pattern)
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*')
    .replace(/\?/g, '.');
  return new RegExp('^' + escaped + '$', 'i');
}

function normalizePosix(p) {
  return String(p || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
}

function loadConfig(rootDir) {
  const configPath = path.join(rootDir, 'project', 'config', 'HYGIENE.json');
  if (!fs.existsSync(configPath)) {
    return { config: DEFAULT_CONFIG, configPath: null };
  }
  try {
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    const rootPatterns =
      raw && raw.zones && raw.zones.root && Array.isArray(raw.zones.root.forbid_patterns)
        ? raw.zones.root.forbid_patterns
        : DEFAULT_CONFIG.zones.root.forbid_patterns;
    const assetPaths =
      raw && raw.zones && raw.zones.assets && Array.isArray(raw.zones.assets.paths)
        ? raw.zones.assets.paths
        : DEFAULT_CONFIG.zones.assets.paths;
    const assetPatterns =
      raw && raw.zones && raw.zones.assets && Array.isArray(raw.zones.assets.forbid_patterns)
        ? raw.zones.assets.forbid_patterns
        : DEFAULT_CONFIG.zones.assets.forbid_patterns;
    const quarantineDir =
      raw && typeof raw.quarantine_dir === 'string' && raw.quarantine_dir.trim()
        ? raw.quarantine_dir.trim()
        : DEFAULT_CONFIG.quarantine_dir;
    const exceptions =
      raw && Array.isArray(raw.exceptions)
        ? raw.exceptions
            .filter((x) => typeof x === 'string' && x.trim().length > 0)
            .map((x) => normalizePosix(x.trim()))
        : DEFAULT_CONFIG.exceptions;

    return {
      config: {
        version: raw.version || 1,
        zones: {
          root: { forbid_patterns: rootPatterns },
          assets: { paths: assetPaths, forbid_patterns: assetPatterns },
        },
        quarantine_dir: quarantineDir,
        exceptions,
      },
      configPath: normalizePosix(path.relative(rootDir, configPath)),
    };
  } catch (err) {
    process.stderr.write('[hygiene-check] failed to parse HYGIENE.json: ' + err.message + '\n');
    return { config: DEFAULT_CONFIG, configPath: null };
  }
}

function expandAssetPathSpec(rootDir, spec) {
  const cleaned = normalizePosix(spec)
    .replace(/\/\*\*$/, '')
    .replace(/\/\*$/, '');
  if (!cleaned) return [];
  if (!cleaned.includes('*')) {
    const abs = path.join(rootDir, cleaned);
    return fs.existsSync(abs) ? [abs] : [];
  }

  const parts = cleaned.split('/');
  let current = [rootDir];
  for (const part of parts) {
    const next = [];
    if (!part.includes('*') && !part.includes('?')) {
      for (const dir of current) {
        const candidate = path.join(dir, part);
        try {
          if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
            next.push(candidate);
          }
        } catch (_err) {
          // Skip unreadable directory.
        }
      }
    } else {
      const re = globToRegex(part);
      for (const dir of current) {
        let entries = [];
        try {
          entries = fs.readdirSync(dir, { withFileTypes: true });
        } catch (_err) {
          continue;
        }
        for (const entry of entries) {
          if (!entry.isDirectory()) continue;
          if (SKIP_DIRS.has(entry.name)) continue;
          if (re.test(entry.name)) {
            next.push(path.join(dir, entry.name));
          }
        }
      }
    }
    current = next;
    if (current.length === 0) break;
  }
  return current;
}

function resolveAssetDirs(rootDir, specs) {
  const seen = new Set();
  const dirs = [];
  const allSpecs = new Set([
    ...DEFAULT_CONFIG.zones.assets.paths,
    ...(Array.isArray(specs) ? specs : []),
  ]);
  for (const spec of allSpecs) {
    for (const dir of expandAssetPathSpec(rootDir, spec)) {
      const key = path.resolve(dir).toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        dirs.push(dir);
      }
    }
  }
  return dirs;
}

function findMatchingPattern(filename, compiledPatterns) {
  for (const item of compiledPatterns) {
    if (item.regex.test(filename)) return item.pattern;
  }
  return null;
}

function scanRepository(rootDir) {
  const absRoot = path.resolve(rootDir);
  const { config, configPath } = loadConfig(absRoot);
  const violations = [];
  const exemptedPaths = [];
  let exempted = 0;
  let scanned = 0;

  const exceptionRegexes = (Array.isArray(config.exceptions) ? config.exceptions : []).map((p) =>
    globToRegex(normalizePosix(p)),
  );
  function isExempted(relPath) {
    const norm = normalizePosix(relPath);
    for (const re of exceptionRegexes) {
      if (re.test(norm)) return true;
    }
    return false;
  }

  // 1. Scan repository root (non-recursive).
  const rootPatterns = (config.zones.root.forbid_patterns || []).map((p) => ({
    pattern: p,
    regex: globToRegex(p),
  }));
  if (fs.existsSync(absRoot)) {
    let rootEntries = [];
    try {
      rootEntries = fs.readdirSync(absRoot, { withFileTypes: true });
    } catch (_err) {
      rootEntries = [];
    }
    for (const entry of rootEntries) {
      if (!entry.isFile()) continue;
      scanned += 1;
      const matched = findMatchingPattern(entry.name, rootPatterns);
      if (matched) {
        if (isExempted(entry.name)) {
          exempted += 1;
          exemptedPaths.push(entry.name);
        } else {
          violations.push({
            path: entry.name,
            zone: 'root',
            pattern: matched,
            hint: 'Move scratch/temp file to project/cards/<card>/work/ or R:/forma-tmp/.',
          });
        }
      }
    }
  }

  // 2. Scan asset directories recursively.
  const assetPatterns = (config.zones.assets.forbid_patterns || []).map((p) => ({
    pattern: p,
    regex: globToRegex(p),
  }));
  const assetDirs = resolveAssetDirs(absRoot, config.zones.assets.paths);
  const visitedFiles = new Set();

  function walkAssets(dir) {
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch (_err) {
      return;
    }
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name)) continue;
        walkAssets(fullPath);
        continue;
      }
      if (!entry.isFile()) continue;
      const key = path.resolve(fullPath).toLowerCase();
      if (visitedFiles.has(key)) continue;
      visitedFiles.add(key);
      scanned += 1;
      const matched = findMatchingPattern(entry.name, assetPatterns);
      if (matched) {
        const relPath = normalizePosix(path.relative(absRoot, fullPath));
        if (isExempted(relPath)) {
          exempted += 1;
          exemptedPaths.push(relPath);
        } else {
          violations.push({
            path: relPath,
            zone: 'assets',
            pattern: matched,
            hint: 'Backup/archive/temp files are forbidden in asset folders; move to project/cards/<card>/work/ or quarantine.',
          });
        }
      }
    }
  }

  for (const dir of assetDirs) {
    walkAssets(dir);
  }

  violations.sort((a, b) => a.path.localeCompare(b.path));
  exemptedPaths.sort((a, b) => a.localeCompare(b));

  return {
    ok: violations.length === 0,
    scanned,
    exempted,
    exempted_paths: exemptedPaths,
    violations,
    config_path: configPath,
    quarantine_dir: config.quarantine_dir,
  };
}

function moveFileSafely(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  try {
    fs.renameSync(src, dest);
  } catch (err) {
    if (err && err.code === 'EXDEV') {
      fs.copyFileSync(src, dest);
      fs.unlinkSync(src);
      return;
    }
    throw err;
  }
}

function runQuarantine(rootDir, result, apply) {
  const absRoot = path.resolve(rootDir);
  const qBase = path.resolve(result.quarantine_dir);
  const actions = [];
  for (const v of result.violations) {
    const src = path.join(absRoot, v.path);
    const dest = path.join(qBase, v.path);
    if (!apply) {
      actions.push({ from: v.path, to: normalizePosix(dest), applied: false });
      continue;
    }
    moveFileSafely(src, dest);
    actions.push({ from: v.path, to: normalizePosix(dest), applied: true });
  }
  return {
    dry_run: !apply,
    quarantine_dir: normalizePosix(qBase),
    count: actions.length,
    actions,
  };
}

function parseArgs(argv) {
  const opts = {
    root: process.cwd(),
    json: false,
    quarantine: false,
    apply: false,
    soft: false,
    selftest: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--root' && i + 1 < argv.length) {
      opts.root = argv[i + 1];
      i += 1;
    } else if (arg === '--json') {
      opts.json = true;
    } else if (arg === '--quarantine') {
      opts.quarantine = true;
    } else if (arg === '--apply') {
      opts.apply = true;
    } else if (arg === '--soft') {
      opts.soft = true;
    } else if (arg === '--selftest') {
      opts.selftest = true;
    } else if (arg === '--help' || arg === '-h') {
      process.stdout.write(
        'Usage: node hygiene-check.cjs [--root <dir>] [--json] [--quarantine [--apply]] [--soft] [--selftest]\n',
      );
      process.exit(0);
    } else {
      process.stderr.write('[hygiene-check] unknown flag: ' + arg + '\n');
      process.exit(2);
    }
  }
  return opts;
}

function runSelftest() {
  const assert = require('node:assert/strict');
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-hygiene-selftest-'));
  const sampleCard = 'card-' + String(1).padStart(3, '0');
  try {
    // Clean fixture.
    const cleanDir = path.join(tmpRoot, 'clean');
    fs.mkdirSync(path.join(cleanDir, 'assets'), { recursive: true });
    fs.writeFileSync(path.join(cleanDir, 'assets', 'hero.png'), 'ok');
    fs.writeFileSync(path.join(cleanDir, 'README.md'), '# ok\n');
    const cleanRes = scanRepository(cleanDir);
    assert.equal(cleanRes.ok, true, 'clean fixture must pass');
    assert.equal(cleanRes.violations.length, 0, 'clean fixture must have 0 violations');

    // Dirty fixture.
    const dirtyDir = path.join(tmpRoot, 'dirty');
    fs.mkdirSync(path.join(dirtyDir, 'assets'), { recursive: true });
    fs.mkdirSync(path.join(dirtyDir, 'project', 'cards', sampleCard, 'assets'), {
      recursive: true,
    });
    fs.mkdirSync(path.join(dirtyDir, 'project', 'cards', sampleCard, 'work'), {
      recursive: true,
    });
    fs.writeFileSync(path.join(dirtyDir, 'assets', 'scene.bak'), 'bak');
    fs.writeFileSync(
      path.join(dirtyDir, 'project', 'cards', sampleCard, 'assets', 'dump_backup.zip'),
      'zip',
    );
    fs.writeFileSync(
      path.join(dirtyDir, 'project', 'cards', sampleCard, 'work', 'temp.bak'),
      'allowed',
    );

    const dirtyRes = scanRepository(dirtyDir);
    assert.equal(dirtyRes.ok, false, 'dirty fixture must fail');
    const hitPaths = dirtyRes.violations.map((v) => v.path);
    assert.ok(hitPaths.includes('assets/scene.bak'), 'must catch assets/scene.bak');
    assert.ok(
      hitPaths.includes('project/cards/' + sampleCard + '/assets/dump_backup.zip'),
      'must catch card assets dump_backup.zip',
    );
    assert.ok(
      !hitPaths.some((p) => p.includes('/work/')),
      'must ignore work/ scratch directory',
    );

    // Exceptions fixture.
    const exemptDir = path.join(tmpRoot, 'exempt');
    const exemptRel = 'project/cards/' + sampleCard + '/assets/legacy-release.zip';
    fs.mkdirSync(path.join(exemptDir, 'project', 'cards', sampleCard, 'assets'), {
      recursive: true,
    });
    fs.mkdirSync(path.join(exemptDir, 'project', 'config'), { recursive: true });
    fs.writeFileSync(path.join(exemptDir, exemptRel), 'zip');
    fs.writeFileSync(
      path.join(exemptDir, 'project', 'config', 'HYGIENE.json'),
      JSON.stringify({ version: 1, exceptions: [exemptRel] }),
    );
    const exemptRes = scanRepository(exemptDir);
    assert.equal(exemptRes.ok, true, 'exempted archive must pass');
    assert.equal(exemptRes.violations.length, 0, 'exempted archive must have 0 violations');
    assert.equal(exemptRes.exempted, 1, 'exempted count must be 1');

    process.stdout.write('[hygiene-check] selftest passed (clean + dirty + work/ ignore + exceptions)\n');
    return 0;
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.selftest) {
    process.exit(runSelftest());
  }

  const scan = scanRepository(opts.root);
  const output = {
    ok: scan.ok,
    scanned: scan.scanned,
    exempted: scan.exempted,
    exempted_paths: scan.exempted_paths,
    violations: scan.violations,
    config_path: scan.config_path,
  };

  if (opts.quarantine) {
    output.quarantine = runQuarantine(opts.root, scan, opts.apply);
  }

  if (opts.json) {
    process.stdout.write(JSON.stringify(output, null, 2) + '\n');
  } else {
    if (scan.ok) {
      const exNote = scan.exempted > 0 ? ', ' + scan.exempted + ' exempted' : '';
      process.stdout.write(
        '[hygiene-check] OK: scanned ' + scan.scanned + ' file(s), 0 violations' + exNote + '.\n',
      );
    } else {
      process.stdout.write(
        '[hygiene-check] VIOLATIONS: ' +
          scan.violations.length +
          ' found across ' +
          scan.scanned +
          ' file(s):\n',
      );
      for (const v of scan.violations) {
        process.stdout.write('  - [' + v.zone + '] ' + v.path + ' (matched ' + v.pattern + ')\n');
      }
      if (output.quarantine) {
        const mode = output.quarantine.dry_run ? 'dry-run' : 'applied';
        process.stdout.write(
          '[hygiene-check] quarantine (' +
            mode +
            '): ' +
            output.quarantine.count +
            ' file(s) -> ' +
            output.quarantine.quarantine_dir +
            '\n',
        );
      }
    }
  }

  if (opts.soft) {
    process.exit(0);
  }
  process.exit(scan.ok ? 0 : 1);
}

if (require.main === module) {
  main();
}

module.exports = {
  DEFAULT_CONFIG,
  globToRegex,
  loadConfig,
  scanRepository,
  runQuarantine,
};
