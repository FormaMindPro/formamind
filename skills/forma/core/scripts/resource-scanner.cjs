#!/usr/bin/env node
'use strict';

/**
 * resource-scanner.cjs - unified scanner for CLI engines, .env key presence (by name only,
 * prohibition 15), and model snapshots / subscription caches.
 *
 * Updates project/config/models.json (registry.updated and registry.resources summary) and
 * regenerates the human mirrors project/config/MODELS.md and project/config/ENGINES.md via
 * model-catalog.cjs --sync-view and engine-presence.cjs --write-mirror.
 *
 * Usage:
 *   node .forma/scripts/resource-scanner.cjs --scan [--write] [--json] [--root <dir>] [--registry <file>] [--date YYYY-MM-DD]
 *   node .forma/scripts/resource-scanner.cjs --self-test
 *
 * Exit codes:
 *   0 - scan (and optional write) succeeded
 *   1 - usage error or self-test failure
 *   2 - registry absent or unreadable
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const DEFAULT_ENV_KEYS = [
  'OPENROUTER_API_KEY',
  'JEV_API_KEY',
  'DEEPSEEK_API_KEY',
  'TYPESAFE_API_KEY',
  'SUBQ_API_KEY',
  'TOKENATOR_API_KEY',
  'OPENCODE_API_KEY',
];

function usage(msg) {
  if (msg) console.error(msg);
  console.error('usage: node .forma/scripts/resource-scanner.cjs --scan [--write] [--scan-system] [--json] [--root <dir>] [--registry <file>] [--date YYYY-MM-DD] | --self-test');
  process.exit(1);
}

function parseArgs(argv) {
  const a = {
    scan: false,
    write: false,
    scanSystem: false,
    json: false,
    selfTest: false,
    root: null,
    registry: null,
    date: null,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const v = argv[i];
    if (v === '--scan') a.scan = true;
    else if (v === '--write') a.write = true;
    else if (v === '--scan-system') a.scanSystem = true;
    else if (v === '--json') a.json = true;
    else if (v === '--self-test') a.selfTest = true;
    else if (v === '--root') a.root = argv[++i];
    else if (v === '--registry') a.registry = argv[++i];
    else if (v === '--date') a.date = argv[++i];
    else if (v === '--help' || v === '-h') usage();
    else usage('unknown argument: ' + v);
  }
  if (!a.selfTest && !a.scan && !a.write) a.scan = true;
  if (a.date && !/^\d{4}-\d{2}-\d{2}$/.test(a.date)) usage('--date must be YYYY-MM-DD');
  return a;
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function safeHostOnly(raw) {
  const s = String(raw || '').trim().replace(/^['"]|['"]$/g, '');
  if (!s) return null;
  if (/^https?:\/\//i.test(s)) {
    try { return new URL(s).hostname.toLowerCase() || null; } catch { return null; }
  }
  const m = s.match(/^([a-z0-9](?:[a-z0-9.-]*[a-z0-9])?)(?::\d+)?(?:\/.*)?$/i);
  return m && m[1].includes('.') ? m[1].toLowerCase() : null;
}

/**
 * Parse .env file for key presence and safe hostnames ONLY (prohibition 15).
 * Values are never returned, stored, or printed; only boolean non-empty presence per key name,
 * plan string for FORMA_RES_*, and sanitized hostname for *_URL / *_ENDPOINT / MCP_* variables.
 */
function scanEnvKeys(envFile, trackedKeys) {
  const presentSet = new Set();
  const extraApiKeys = [];
  const declaredResources = {};
  const apiEndpoints = {};
  let systemScanAllowed = false;
  if (fs.existsSync(envFile)) {
    const lines = fs.readFileSync(envFile, 'utf8').split(/\r?\n/);
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      const name = line.slice(0, eq).trim();
      const val = line.slice(eq + 1).trim();
      if (!name) continue;
      if (name === 'FORMA_ALLOW_SYSTEM_SCAN') {
        systemScanAllowed = /^(1|true|yes)$/i.test(val);
        continue;
      }
      if (name.startsWith('FORMA_RES_')) {
        const resId = name.slice('FORMA_RES_'.length).toLowerCase().replace(/_/g, '-');
        const active = val.length > 0 && !/^(0|false|off|disabled|no)$/i.test(val);
        declaredResources[resId] = { envVar: name, plan: active ? val : null, active };
        continue;
      }
      if (/(?:_URL|_ENDPOINT|_HOST)$/i.test(name) || /^MCP_/i.test(name)) {
        const host = safeHostOnly(val);
        if (host) apiEndpoints[name] = host;
        continue;
      }
      if (val.length > 0) {
        presentSet.add(name);
        if (/_API_KEY$/i.test(name) && !trackedKeys.includes(name)) extraApiKeys.push(name);
      }
    }
  }
  const result = {};
  for (const key of [...trackedKeys, ...extraApiKeys]) {
    result[key] = presentSet.has(key);
  }
  return { envKeys: result, declaredResources, apiEndpoints, systemScanAllowed };
}

function scanSnapshots(root) {
  const cfgDir = path.join(root, 'project', 'config');
  const out = [];
  if (!fs.existsSync(cfgDir)) return out;
  const files = fs.readdirSync(cfgDir)
    .filter((f) => /^model-snapshot.*\.txt$/i.test(f))
    .sort();
  for (const file of files) {
    const abs = path.join(cfgDir, file);
    const text = fs.readFileSync(abs, 'utf8');
    const lines = text.split(/\r?\n/);
    let date = null;
    let modelLines = 0;
    for (const line of lines) {
      const t = line.trim();
      if (!t) continue;
      if (t.startsWith('#')) {
        const m = /^#\s*date:\s*(\S+)/i.exec(t);
        if (m) date = m[1];
        continue;
      }
      modelLines += 1;
    }
    out.push({
      file: 'project/config/' + file,
      date: date || 'unknown',
      entries: modelLines,
    });
  }
  return out;
}

function loadEnginesLib(root) {
  const candidates = [
    path.resolve(root, '.forma', 'dashboard', 'lib', 'engines.cjs'),
    path.resolve(__dirname, '../dashboard/lib/engines.cjs'),
    path.resolve(__dirname, '../../.forma/dashboard/lib/engines.cjs'),
    path.resolve(__dirname, '../../../core/dashboard/lib/engines.cjs'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) {
      try { return require(c); } catch { /* ignore */ }
    }
  }
  return null;
}

function scanGoCost(root) {
  const seenDirs = new Set();
  const tryRead = (dirAbs) => {
    const cacheFile = path.join(dirAbs, '.state', 'go-cost-models.json');
    if (!fs.existsSync(cacheFile)) return null;
    const data = readJson(cacheFile);
    if (!data || typeof data !== 'object') return { present: true, fetchedAt: null, models: 0 };
    const count = data.models && typeof data.models === 'object' ? Object.keys(data.models).length : 0;
    return {
      present: true,
      fetchedAt: data.fetchedAt || null,
      models: count,
    };
  };
  const enginesLib = loadEnginesLib(root);
  if (enginesLib && typeof enginesLib.loadAdapters === 'function') {
    for (const adapter of enginesLib.loadAdapters(root)) {
      if (!adapter || !adapter.dir) continue;
      seenDirs.add(adapter.dir);
      const res = tryRead(path.join(root, adapter.dir));
      if (res) return res;
    }
  }
  let entries = [];
  try { entries = fs.readdirSync(root, { withFileTypes: true }); } catch { entries = []; }
  for (const e of entries) {
    if (!e.isDirectory() || !e.name.startsWith('.') || seenDirs.has(e.name)) continue;
    const res = tryRead(path.join(root, e.name));
    if (res) return res;
  }
  return { present: false, fetchedAt: null, models: 0 };
}

function resolveScript(root, name) {
  const candidates = [
    path.join(root, '.forma', 'scripts', name),
    path.join(__dirname, name),
  ];
  const enginesLib = loadEnginesLib(root);
  if (enginesLib && typeof enginesLib.loadAdapters === 'function') {
    for (const adapter of enginesLib.loadAdapters(root)) {
      if (adapter && adapter.sources && adapter.sources.scriptsDir) {
        candidates.push(path.join(root, adapter.sources.scriptsDir, name));
      }
      if (adapter && adapter.dir) {
        candidates.push(path.join(root, adapter.dir, 'scripts', name));
      }
    }
  }
  const adaptersRoot = path.resolve(__dirname, '../../adapters');
  if (fs.existsSync(adaptersRoot)) {
    for (const e of fs.readdirSync(adaptersRoot, { withFileTypes: true })) {
      if (e.isDirectory()) candidates.push(path.join(adaptersRoot, e.name, 'scripts', name));
    }
  }
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function scanCliEngines(root, registry) {
  const presenceMod = resolveScript(root, 'engine-presence.cjs');
  if (!presenceMod) {
    return { error: 'engine-presence.cjs not found', engines: {} };
  }
  const { probeEngine } = require(presenceMod);
  const engines = {};
  for (const row of registry.engines || []) {
    if (!row || !row.id) continue;
    if (!row.presence) {
      engines[row.id] = {
        status: row.status || 'unknown',
        probed: false,
        note: 'presence null',
      };
      continue;
    }
    const r = probeEngine(row.id, registry, { env: process.env });
    engines[row.id] = {
      status: row.status || 'unknown',
      probed: true,
      found: Boolean(r.found),
      layer: r.layer || null,
      version: r.version || null,
      path: r.path || null,
    };
  }
  return { error: null, engines };
}

function runScript(scriptAbs, args, cwd) {
  const r = spawnSync(process.execPath, [scriptAbs, ...args], {
    cwd,
    encoding: 'utf8',
  });
  return {
    status: r.status,
    stdout: r.stdout || '',
    stderr: r.stderr || '',
  };
}

function scanAll(root, registryFile, dateStr, opts = {}) {
  const registry = readJson(registryFile);
  if (!registry || typeof registry !== 'object') {
    return { error: 'registry absent or unreadable: ' + registryFile, code: 2 };
  }
  const envData = scanEnvKeys(path.join(root, '.env'), DEFAULT_ENV_KEYS);
  const allowSystemScan = Boolean(opts.scanSystem) || envData.systemScanAllowed;
  const cli = allowSystemScan ? scanCliEngines(root, registry) : { error: null, engines: {}, skipped: true };
  const snapshots = scanSnapshots(root);
  const goCost = scanGoCost(root);
  return {
    error: null,
    code: 0,
    date: dateStr,
    registryFile,
    systemScanAllowed: allowSystemScan,
    cli: cli.engines,
    cliSkipped: Boolean(cli.skipped),
    envKeys: envData.envKeys,
    declaredResources: envData.declaredResources,
    apiEndpoints: envData.apiEndpoints,
    snapshots,
    goCost,
    registry,
  };
}

function writeUpdates(root, scanResult) {
  const { registry, registryFile, date, cli, envKeys, declaredResources, apiEndpoints, systemScanAllowed, snapshots, goCost } = scanResult;
  if (!registry.registry || typeof registry.registry !== 'object') registry.registry = {};
  registry.registry.updated = date;
  registry.registry.resources = {
    scanned: date,
    system_scan_allowed: Boolean(systemScanAllowed),
    env_keys: envKeys,
    declared_resources: declaredResources,
    api_endpoints: apiEndpoints || {},
    go_cost: goCost,
    snapshots: snapshots.map((s) => ({ file: s.file, date: s.date, entries: s.entries })),
    cli_found: Object.entries(cli)
      .filter(([, v]) => v && v.found)
      .map(([k, v]) => ({ id: k, version: v.version, layer: v.layer })),
  };
  fs.writeFileSync(registryFile, JSON.stringify(registry, null, 2) + '\n', 'utf8');

  const modelsView = path.join(root, 'project', 'config', 'MODELS.md');
  const enginesView = path.join(root, 'project', 'config', 'ENGINES.md');
  const catalogScript = resolveScript(root, 'model-catalog.cjs');
  const presenceScript = resolveScript(root, 'engine-presence.cjs');

  const res = { modelsSync: null, enginesSync: null };
  if (catalogScript) {
    res.modelsSync = runScript(
      catalogScript,
      ['--sync-view', '--registry', registryFile, '--view', modelsView],
      root
    );
  }
  if (presenceScript) {
    res.enginesSync = runScript(
      presenceScript,
      ['--registry', registryFile, '--write-mirror', enginesView, '--date', date],
      root
    );
  }
  return res;
}

function printHuman(scanResult, writeRes) {
  console.log(`resource-scanner: date ${scanResult.date} (systemScan=${scanResult.systemScanAllowed ? 'allowed' : 'project-local'})`);
  const cliEntries = Object.entries(scanResult.cli);
  if (scanResult.cliSkipped) {
    console.log('  cli: skipped (project-local safe mode; pass --scan-system or set FORMA_ALLOW_SYSTEM_SCAN=1 to probe OS PATH)');
  } else {
    const foundCount = cliEntries.filter(([, v]) => v.found).length;
    console.log(`  cli: ${foundCount}/${cliEntries.length} engines found`);
    for (const [id, info] of cliEntries) {
      if (info.probed) {
        console.log(`    ${id}: ${info.found ? `${info.version} (${info.layer})` : 'not found'}`);
      } else {
        console.log(`    ${id}: skipped (${info.note})`);
      }
    }
  }
  const envEntries = Object.entries(scanResult.envKeys);
  console.log('  env_keys (names only): ' + envEntries.map(([k, ok]) => `${k}=${ok ? 'present' : 'absent'}`).join(', '));
  const resEntries = Object.entries(scanResult.declaredResources || {});
  if (resEntries.length) {
    console.log('  declared_resources (.env FORMA_RES_*): ' + resEntries.map(([k, v]) => `${k}=${v.active ? v.plan : 'absent'}`).join(', '));
  }
  const epEntries = Object.entries(scanResult.apiEndpoints || {});
  if (epEntries.length) {
    console.log('  api_endpoints (hosts only): ' + epEntries.map(([k, v]) => `${k}=${v}`).join(', '));
  }
  console.log(`  snapshots: ${scanResult.snapshots.length} file(s)`);
  for (const s of scanResult.snapshots) {
    console.log(`    ${s.file}: date ${s.date}, entries ${s.entries}`);
  }
  console.log(`  go_cost: present=${scanResult.goCost.present}, models=${scanResult.goCost.models}, fetchedAt=${scanResult.goCost.fetchedAt || 'none'}`);
  if (writeRes) {
    const mCode = writeRes.modelsSync ? writeRes.modelsSync.status : 'skipped';
    const eCode = writeRes.enginesSync ? writeRes.enginesSync.status : 'skipped';
    console.log(`  updated: models.json, MODELS.md (exit ${mCode}), ENGINES.md (exit ${eCode})`);
  }
}

// --- self-test -------------------------------------------------------------------------------

function tempBase() {
  const env = process.env.FORMA_TEST_TMP;
  try {
    if (env && fs.statSync(env).isDirectory()) return env;
  } catch { /* fall through */ }
  return os.tmpdir();
}

function selfTest() {
  const dir = fs.mkdtempSync(path.join(tempBase(), 'forma-resource-scanner-'));
  const secretMarker = 'synth-secret-value-never-leak';
  let failures = 0;
  const check = (label, cond, detail) => {
    if (cond) {
      console.log(`ok   ${label}`);
    } else {
      failures += 1;
      console.log(`not ok  ${label}${detail ? ' - ' + detail : ''}`);
    }
  };
  try {
    fs.mkdirSync(path.join(dir, 'project', 'config'), { recursive: true });
    fs.mkdirSync(path.join(dir, '.synth', '.state'), { recursive: true });
    fs.mkdirSync(path.join(dir, '.forma', 'scripts'), { recursive: true });
    fs.writeFileSync(path.join(dir, '.synth', 'forma-adapter.cjs'), "module.exports = { id: 'synth' };\n", 'utf8');

    // Copy engine-presence.cjs and model-catalog.cjs into fixture so writeUpdates can run hermetically
    for (const name of ['engine-presence.cjs', 'model-catalog.cjs']) {
      const src = resolveScript(ROOT, name);
      if (src) fs.copyFileSync(src, path.join(dir, '.forma', 'scripts', name));
    }

    fs.writeFileSync(
      path.join(dir, '.env'),
      `OPENROUTER_API_KEY=${secretMarker}\nJEV_API_KEY=\nFORMA_RES_QWEN_CLI=qwen-subscription\nFORMA_RES_CLAUDE_CLI=\nMCP_SERVICE_URL=https://user:${secretMarker}@service.example.com/v1?token=${secretMarker}\n`,
      'utf8'
    );
    fs.writeFileSync(
      path.join(dir, 'project', 'config', 'model-snapshot-synth.txt'),
      '# source: synth\n# date: fixture-date\nsynth/model-1\n',
      'utf8'
    );
    fs.writeFileSync(
      path.join(dir, '.synth', '.state', 'go-cost-models.json'),
      JSON.stringify({ fetchedAt: 'fixture-ts', models: { 'm1': { input: 1 } } }),
      'utf8'
    );
    const regFile = path.join(dir, 'project', 'config', 'models.json');
    fs.writeFileSync(
      regFile,
      JSON.stringify({
        registry: { name: 'models', version: 1, round: 'fixture-date', updated: 'fixture-old' },
        engines: [
          { id: 'synth', status: 'active', adapter: 'synth', plan: 'unknown', default_model: 'synth/model-1', checked: 'fixture-date', source: 'fixture', presence: null, presence_note: 'fixture' },
        ],
        models: [],
        bindings: [],
        exclusions: [],
        gaps: [],
      }, null, 2),
      'utf8'
    );

    const scanRes = scanAll(dir, regFile, 'fixture-date');
    check('scan succeeds', scanRes.code === 0, scanRes.error);
    check('system scan disabled by default', scanRes.cliSkipped === true && scanRes.systemScanAllowed === false);
    check('env key present detected by name', scanRes.envKeys.OPENROUTER_API_KEY === true);
    check('empty env key detected as absent', scanRes.envKeys.JEV_API_KEY === false);
    check('declared resource active detected', scanRes.declaredResources['qwen-cli'] && scanRes.declaredResources['qwen-cli'].active === true);
    check('declared resource empty detected as absent', scanRes.declaredResources['claude-cli'] && scanRes.declaredResources['claude-cli'].active === false);
    check('endpoint host extracted without secret', scanRes.apiEndpoints && scanRes.apiEndpoints.MCP_SERVICE_URL === 'service.example.com');
    check('snapshot detected', scanRes.snapshots.length === 1 && scanRes.snapshots[0].entries === 1);
    check('go-cost cache detected', scanRes.goCost.present === true && scanRes.goCost.models === 1);

    const writeRes = writeUpdates(dir, scanRes);
    check('MODELS.md synced', writeRes.modelsSync && writeRes.modelsSync.status === 0);
    check('ENGINES.md synced', writeRes.enginesSync && writeRes.enginesSync.status === 0);

    const regText = fs.readFileSync(regFile, 'utf8');
    const modelsMd = fs.readFileSync(path.join(dir, 'project', 'config', 'MODELS.md'), 'utf8');
    const enginesMd = fs.readFileSync(path.join(dir, 'project', 'config', 'ENGINES.md'), 'utf8');
    check('secret value never leaked into outputs', !regText.includes(secretMarker) && !modelsMd.includes(secretMarker) && !enginesMd.includes(secretMarker));
    check('ENGINES.md contains synth row', enginesMd.includes('| synth |'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  if (failures) {
    console.log(`resource-scanner self-test: ${failures} failed`);
    process.exit(1);
  }
  console.log('resource-scanner self-test: green');
  process.exit(0);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.selfTest) return selfTest();
  const root = args.root ? path.resolve(args.root) : ROOT;
  const registryFile = args.registry
    ? path.resolve(args.registry)
    : path.join(root, 'project', 'config', 'models.json');
  const dateStr = args.date || todayIso();

  const scanRes = scanAll(root, registryFile, dateStr, { scanSystem: args.scanSystem });
  if (scanRes.error) {
    console.error(scanRes.error);
    process.exit(scanRes.code || 2);
  }
  let writeRes = null;
  if (args.write) {
    writeRes = writeUpdates(root, scanRes);
  }
  if (args.json) {
    const out = {
      date: scanRes.date,
      systemScanAllowed: scanRes.systemScanAllowed,
      cli: scanRes.cli,
      cliSkipped: scanRes.cliSkipped,
      envKeys: scanRes.envKeys,
      declaredResources: scanRes.declaredResources,
      apiEndpoints: scanRes.apiEndpoints,
      snapshots: scanRes.snapshots,
      goCost: scanRes.goCost,
      written: Boolean(args.write),
    };
    console.log(JSON.stringify(out, null, 2));
  } else {
    printHuman(scanRes, writeRes);
  }
  if (writeRes && ((writeRes.modelsSync && writeRes.modelsSync.status !== 0) || (writeRes.enginesSync && writeRes.enginesSync.status !== 0))) {
    process.exit(1);
  }
  process.exit(0);
}

if (require.main === module) main();

module.exports = { scanEnvKeys, scanSnapshots, scanGoCost, scanAll, writeUpdates };
