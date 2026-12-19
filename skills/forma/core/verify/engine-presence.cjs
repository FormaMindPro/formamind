#!/usr/bin/env node
'use strict';

/**
 * engine-presence.cjs - one rule finds an external CLI engine and records where it was found.
 *
 * The registry (project/config/models.json) carries a `presence` map on every engine row:
 *   binaries      the file names to look for, in preference order (`qwen.exe`, `opencode.cmd`);
 *   dirs          the standard installation directories, `%VAR%`, `~` and `*` allowed;
 *   state_dirs    the engine's state directories - proof that it has run at least once;
 *   version_args  the arguments that make the CLI print its version (`--version`);
 *   auth          the kind of authorization, never the value (prohibition 15).
 * A row without a map carries `presence: null` and a non-empty `presence_note` - an explicit
 * "no map", never a guess.
 *
 * The probe walks the layers in order and records the one that answered:
 *   1. the OS persistent PATH - the User and Machine values read through the absolute
 *      PowerShell path (%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe), never the
 *      PATH of the inherited shell; PowerShell absent - the layer is skipped softly;
 *   2. the declared installation directories (`presence.dirs`), with `%USERPROFILE%`,
 *      `%LOCALAPPDATA%`, `%APPDATA%`, `~` and `*` expansion (nvm versions);
 *   3. the declared state directories (`presence.state_dirs`) - evidence only: a state directory
 *      does not name a binary, so it never fakes a found engine;
 *   4. the version - run only on the absolute path that the layers found. A bare name is never
 *      spawned, never looked up through the shell.
 *
 * Usage:
 *   node .claude/scripts/engine-presence.cjs --engine <id> --registry <file> [--json]
 *   node .claude/scripts/engine-presence.cjs --registry <file> --write-mirror <file> [--date YYYY-MM-DD]
 *   node .claude/scripts/engine-presence.cjs --registry <file> --mirror <file> --check-mirror
 *   node .claude/scripts/engine-presence.cjs --selftest
 *
 * Exit codes:
 *   0 - found (path, version and layer named) or the mirror matches;
 *   2 - a named refusal: no engine row, `presence: null`, no binary found (the probed paths are
 *       printed), the version command answered nothing, the mirror disagrees with the map;
 *   1 - usage error.
 *
 * The mirror (project/config/ENGINES.md) is generated from the map and the live probe by
 * `--write-mirror`; `--check-mirror` compares it row by row and leaves the last-probe column out
 * of the comparison, so the file may age without failing the check.
 *
 * The self-test builds its fixtures in the project's resolved temp base and touches no real
 * engine path. Part of the core: no project traces (prohibition 16), code ASCII (prohibition 19).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const NL = String.fromCharCode(10);
const VERSION_RE = /\d+\.\d+(?:\.\d+)?(?:-[0-9A-Za-z][0-9A-Za-z.-]*)?/;
const MAP_KEYS = ['binaries', 'dirs', 'state_dirs', 'version_args', 'auth'];
const LAYER_OS_PATH = 'os-path';
const LAYER_DECLARED = 'declared-dir';
const LAYER_STATE = 'state-dir';
const PROBE_TIMEOUT = 20000;
const PATH_TIMEOUT = 15000;

// Human mirror labels - data literals of the project language, written as \u escapes (prohibition 19).
const LABEL_TITLE = '# \u0414\u0432\u0438\u0436\u043a\u0438 \u2014 \u043a\u0430\u0440\u0442\u0430 \u043f\u0440\u0438\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u044f (\u0447\u0435\u043b\u043e\u0432\u0435\u0447\u0435\u0441\u043a\u043e\u0435 \u0437\u0435\u0440\u043a\u0430\u043b\u043e)';
const LABEL_ABOUT1 = '> \u0421\u043e\u0431\u0440\u0430\u043d\u043e \u0438\u0437 `project/config/models.json` \u2014 \u043f\u043e\u043b\u0435 `presence` \u043a\u0430\u0436\u0434\u043e\u0439 \u0441\u0442\u0440\u043e\u043a\u0438 \u0434\u0432\u0438\u0436\u043a\u0430 \u2014 \u043a\u043e\u043c\u0430\u043d\u0434\u043e\u0439 `node .claude/scripts/engine-presence.cjs --registry <file> --write-mirror <file>`.';
const LABEL_ABOUT2 = '> \u041f\u0440\u0430\u0432\u043a\u0438 \u2014 \u0432 JSON, \u043d\u0435 \u0437\u0434\u0435\u0441\u044c. `--check-mirror` \u0441\u0432\u0435\u0440\u044f\u0435\u0442 \u043a\u0430\u0440\u0442\u0443 \u043f\u043e\u0441\u0442\u0440\u043e\u0447\u043d\u043e \u0438 \u043d\u0435 \u0441\u0440\u0430\u0432\u043d\u0438\u0432\u0430\u0435\u0442 \u043a\u043e\u043b\u043e\u043d\u043a\u0443 \u043f\u043e\u0441\u043b\u0435\u0434\u043d\u0435\u0439 \u043f\u0440\u043e\u0431\u044b.';
const LABEL_HEADER = '| \u0414\u0432\u0438\u0436\u043e\u043a | \u0411\u0438\u043d\u0430\u0440\u044c | \u041a\u0430\u0442\u0430\u043b\u043e\u0433\u0438 | State-\u043a\u0430\u0442\u0430\u043b\u043e\u0433\u0438 | \u041a\u043e\u043c\u0430\u043d\u0434\u0430 \u0432\u0435\u0440\u0441\u0438\u0438 | \u0410\u0432\u0442\u043e\u0440\u0438\u0437\u0430\u0446\u0438\u044f | \u041f\u0440\u0438\u043c\u0435\u0447\u0430\u043d\u0438\u0435 | \u041f\u043e\u0441\u043b\u0435\u0434\u043d\u044f\u044f \u043f\u0440\u043e\u0431\u0430 |';
const LABEL_SEPARATOR = '| --- | --- | --- | --- | --- | --- | --- | --- |';
const LABEL_LEGEND = '\u041e\u0431\u043e\u0437\u043d\u0430\u0447\u0435\u043d\u0438\u044f: \u0441\u043b\u043e\u0439 \u2014 os-path (\u043f\u043e\u0441\u0442\u043e\u044f\u043d\u043d\u044b\u0439 PATH \u041e\u0421), declared-dir (\u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d\u043d\u044b\u0439 \u043a\u0430\u0442\u0430\u043b\u043e\u0433), state-dir (\u0442\u043e\u043b\u044c\u043a\u043e state-\u043a\u0430\u0442\u0430\u043b\u043e\u0433: \u0431\u0438\u043d\u0430\u0440\u044c \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d). presence null \u2014 \u043a\u0430\u0440\u0442\u044b \u043d\u0435\u0442, \u043f\u0440\u0438\u0447\u0438\u043d\u0430 \u0432 \u043f\u0440\u0438\u043c\u0435\u0447\u0430\u043d\u0438\u0438.';
const LABEL_DASH = '\u2014';
const LABEL_NOT_PROBED = '\u043d\u0435 \u043f\u0440\u043e\u0431\u0438\u0442 (presence null)';
const LABEL_REFUSAL = '\u043e\u0442\u043a\u0430\u0437';
const LABEL_ENGINE_HEADER = '\u0414\u0432\u0438\u0436\u043e\u043a';

const USAGE = [
  'Usage:',
  '  node .claude/scripts/engine-presence.cjs --engine <id> --registry <file> [--json]',
  '  node .claude/scripts/engine-presence.cjs --registry <file> --write-mirror <file> [--date YYYY-MM-DD]',
  '  node .claude/scripts/engine-presence.cjs --registry <file> --mirror <file> --check-mirror',
  '  node .claude/scripts/engine-presence.cjs --discover [--root <dir>] [--init <file> [--force]] [--json]',
  '  node .claude/scripts/engine-presence.cjs --selftest',
  'Exit codes: 0 - found / mirrors / discovered; 2 - a named refusal (no map, binary not found - with the probed paths, or --init target exists without --force); 1 - usage error.',
].join(NL);

const KNOWN_ENGINES = [
  {
    id: 'opencode',
    plan: 'OpenCode Go',
    default_model: 'opencode-go-chat/deepseek-v4.1-flash',
    presence: {
      binaries: ['opencode.cmd', 'opencode.exe'],
      dirs: ['%APPDATA%\\npm', '%LOCALAPPDATA%\\pnpm', '%APPDATA%\\nvm\\v*', '%LOCALAPPDATA%\\nvm\\v*'],
      state_dirs: ['%USERPROFILE%\\.opencode', '%USERPROFILE%\\.local\\share\\opencode'],
      version_args: ['--version'],
      auth: 'account (~/.local/share/opencode/auth.json)',
    },
  },
  {
    id: 'antigravity',
    plan: 'unknown',
    default_model: 'antigravity/Gemini 4 Hydrogen',
    presence: {
      binaries: ['agy.exe', 'agy.cmd'],
      dirs: ['%LOCALAPPDATA%\\agy\\bin', '%LOCALAPPDATA%\\Programs\\Antigravity\\bin'],
      state_dirs: ['%USERPROFILE%\\.antigravity', '%USERPROFILE%\\.gemini\\antigravity'],
      version_args: ['--version'],
      auth: 'IDE / agy session',
    },
  },
  {
    id: 'claude',
    plan: 'unknown',
    default_model: 'claude/claude-haiku-5-5',
    presence: {
      binaries: ['claude.exe', 'claude.cmd'],
      dirs: ['%USERPROFILE%\\.local\\bin', '%APPDATA%\\npm'],
      state_dirs: ['%USERPROFILE%\\.claude'],
      version_args: ['--version'],
      auth: 'account / ANTHROPIC_API_KEY',
    },
  },
  {
    id: 'qwen',
    plan: 'Qwen subscription',
    default_model: 'qwen-subscription/qwen3.8-flash',
    presence: {
      binaries: ['qwen.exe', 'qwen.cmd'],
      dirs: ['%USERPROFILE%\\.qwen\\bin\\qwen', '%APPDATA%\\npm'],
      state_dirs: ['%USERPROFILE%\\.qwen'],
      version_args: ['--version'],
      auth: 'qwen-subscription (~/.qwen/settings.json)',
    },
  },
  {
    id: 'codex',
    plan: 'unknown',
    default_model: 'unknown',
    presence: {
      binaries: ['codex.exe', 'codex.cmd'],
      dirs: ['%APPDATA%\\npm', '%LOCALAPPDATA%\\pnpm'],
      state_dirs: ['%USERPROFILE%\\.codex'],
      version_args: ['--version'],
      auth: 'account / OPENAI_API_KEY',
    },
  },
];

/** The temp base: FORMA_TEST_TMP when it is a live directory, else the OS temp directory. */
function tempBase() {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
    ? process.env.FORMA_TEST_TMP
    : os.tmpdir();
  return fs.mkdtempSync(path.join(base, 'engine-presence-'));
}

function firstLine(text) {
  return String(text || '').trim().split(/\r?\n/)[0] || '';
}

function unique(items) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    const key = process.platform === 'win32' ? String(item).toLowerCase() : String(item);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function homeDir(env) {
  return env.USERPROFILE || env.HOME || os.homedir();
}

function escapeRegExp(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Expand one declared path: `%VAR%` from the environment, a leading `~`, and `*` inside a segment.
 * A pattern naming an unset variable is dead and yields nothing - it never turns into a literal.
 */
function expandPattern(pattern, env) {
  const e = env || process.env;
  let text = String(pattern);
  let dead = false;
  text = text.replace(/%([A-Za-z_][A-Za-z0-9_]*)%/g, (m, name) => {
    const value = e[name] !== undefined ? e[name] : (name.toUpperCase() === 'USERPROFILE' ? e.HOME : undefined);
    if (value === undefined || value === '') { dead = true; return m; }
    return String(value);
  });
  if (dead) return [];
  if (text === '~' || text.startsWith('~/') || text.startsWith('~\\')) text = homeDir(e) + text.slice(1);
  if (!path.isAbsolute(text)) text = path.resolve(text);
  const root = path.parse(text).root;
  const segments = text.slice(root.length).split(/[\\/]+/).filter(Boolean);
  let current = [root];
  for (const segment of segments) {
    const next = [];
    for (const base of current) {
      if (segment.indexOf('*') < 0) { next.push(path.join(base, segment)); continue; }
      const flags = process.platform === 'win32' ? 'i' : '';
      const re = new RegExp('^' + segment.split('*').map(escapeRegExp).join('.*') + '$', flags);
      let names = [];
      try { names = fs.readdirSync(base).sort(); } catch (error) { names = []; }
      for (const name of names) if (re.test(name)) next.push(path.join(base, name));
    }
    current = next;
    if (!current.length) break;
  }
  return current;
}

function expandPatterns(patterns, env) {
  const out = [];
  for (const pattern of patterns || []) out.push.apply(out, expandPattern(pattern, env));
  return unique(out);
}

/** The absolute PowerShell path - the persistent PATH is read without trusting the shell's PATH. */
function powershellPath(env) {
  return path.join(env.SystemRoot || env.windir || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
}

/**
 * The OS persistent PATH: the User and Machine values, read by the absolute PowerShell path.
 * PowerShell absent or answering nothing - the layer is skipped softly, never fatal.
 */
function readPersistentPath(env) {
  const e = env || process.env;
  const out = { ok: false, dirs: [], scopes: [], reason: null };
  if (process.platform !== 'win32') { out.reason = 'the persistent PATH layer is Windows-only'; return out; }
  const ps = powershellPath(e);
  if (!fs.existsSync(ps)) { out.reason = 'powershell.exe is not found at ' + ps + '; the layer is skipped'; return out; }
  for (const scope of ['User', 'Machine']) {
    const res = spawnSync(ps, ['-NoProfile', '-NonInteractive', '-Command',
      "[Environment]::GetEnvironmentVariable('Path','" + scope + "')"], {
      encoding: 'utf8', timeout: PATH_TIMEOUT, windowsHide: true, env: e,
    });
    const text = (res.stdout || '').trim();
    const dirs = res.status === 0 && text
      ? unique(text.split(';')
        .map((part) => part.trim().replace(/^"|"$/g, ''))
        .filter(Boolean)
        .map((part) => expandPattern(part, e)[0])
        .filter(Boolean))
      : [];
    out.scopes.push({
      scope,
      ok: res.status === 0 && dirs.length > 0,
      dirs,
      reason: res.status === 0 ? null : firstLine(res.stderr || res.error && res.error.message) || ('exit ' + res.status),
    });
    if (res.status === 0) out.ok = true;
  }
  out.dirs = unique([].concat.apply([], out.scopes.map((scope) => scope.dirs)));
  if (!out.ok) out.reason = 'powershell.exe answered nothing at ' + ps + '; the layer is skipped';
  return out;
}

/** The first existing file among the declared directory x binary names; every checked path is recorded. */
function findBinary(dirs, binaries, probed) {
  for (const dir of dirs) {
    for (const binary of binaries) {
      const candidate = path.join(dir, binary);
      if (probed.indexOf(candidate) < 0) probed.push(candidate);
      let stat = null;
      try { stat = fs.statSync(candidate); } catch (error) { continue; }
      if (stat.isFile()) return { path: candidate, binary };
    }
  }
  return null;
}

/** Run the version command on the found absolute path only - a bare name is never spawned. */
function probeVersion(absPath, versionArgs, env) {
  const e = env || process.env;
  const args = Array.isArray(versionArgs) ? versionArgs.slice() : [];
  let res;
  if (/\.(?:cmd|bat)$/i.test(absPath)) {
    const comspec = path.join(e.SystemRoot || e.windir || 'C:\\Windows', 'System32', 'cmd.exe');
    if (!fs.existsSync(comspec)) return { ok: false, version: null, reason: 'cmd.exe is not found at ' + comspec };
    res = spawnSync(comspec, ['/d', '/c', absPath].concat(args), {
      encoding: 'utf8', timeout: PROBE_TIMEOUT, windowsHide: true, env: e,
    });
  } else {
    res = spawnSync(absPath, args, {
      encoding: 'utf8', timeout: PROBE_TIMEOUT, windowsHide: true, env: e,
    });
  }
  if (res.error) return { ok: false, version: null, reason: 'the version command did not start: ' + (res.error.code || res.error.message) };
  const text = ((res.stdout || '') + NL + (res.stderr || '')).trim();
  const match = text.match(VERSION_RE);
  if (res.status !== 0) {
    return { ok: false, version: match ? match[0] : null, reason: 'exit ' + res.status + ': ' + firstLine(text) };
  }
  if (!match) return { ok: false, version: null, reason: 'no version in the answer: ' + firstLine(text) };
  return { ok: true, version: match[0] };
}

/**
 * Probe one engine row by the layers in order. `options.persistent` injects a read persistent PATH
 * (the self-test uses it); otherwise the OS persistent PATH is read.
 */
function probePresence(engineId, registry, options) {
  const opts = options || {};
  const env = opts.env || process.env;
  const rows = registry && Array.isArray(registry.engines) ? registry.engines : [];
  const row = rows.find((item) => String(item.id) === String(engineId));
  const result = {
    engine: engineId, found: false, path: null, version: null, layer: null,
    probed: [], state_dirs: [], state_found: [], layers: [], auth: null, refusal: null,
  };
  if (!row) { result.refusal = 'no engine row "' + engineId + '" in the registry'; return result; }
  const map = row.presence;
  if (map === null) {
    result.refusal = 'engine "' + engineId + '" declares no presence map'
      + (row.presence_note ? ': ' + row.presence_note : ' (presence_note is empty)');
    return result;
  }
  if (!map || typeof map !== 'object') {
    result.refusal = 'engine "' + engineId + '": presence is neither a map nor an explicit null';
    return result;
  }
  for (const key of MAP_KEYS) {
    if (map[key] === undefined) { result.refusal = 'engine "' + engineId + '": presence.' + key + ' is missing'; return result; }
  }
  const binaries = Array.isArray(map.binaries) ? map.binaries.filter(Boolean) : [];
  const versionArgs = Array.isArray(map.version_args) ? map.version_args : [];
  result.auth = typeof map.auth === 'string' ? map.auth : null;
  if (!binaries.length) { result.refusal = 'engine "' + engineId + '": presence.binaries is empty'; return result; }
  if (!versionArgs.length) { result.refusal = 'engine "' + engineId + '": presence.version_args is empty'; return result; }

  const persistent = opts.persistent || readPersistentPath(env);
  const osLayer = {
    layer: LAYER_OS_PATH,
    status: persistent.ok ? 'probed' : 'skipped',
    dirs: persistent.dirs.length,
    reason: persistent.reason || null,
  };
  result.layers.push(osLayer);
  let hit = persistent.ok ? findBinary(persistent.dirs, binaries, result.probed) : null;
  if (hit) osLayer.status = 'answered';

  const declaredDirs = expandPatterns(map.dirs, env);
  const declaredLayer = {
    layer: LAYER_DECLARED,
    status: hit ? 'not reached' : 'probed',
    dirs: declaredDirs.length,
    reason: null,
  };
  result.layers.push(declaredLayer);
  if (!hit) {
    hit = findBinary(declaredDirs, binaries, result.probed);
    if (hit) declaredLayer.status = 'answered';
  }

  result.state_dirs = expandPatterns(map.state_dirs, env);
  const stateFound = result.state_dirs.filter((dir) => fs.existsSync(dir));
  result.state_found = stateFound;
  result.layers.push({
    layer: LAYER_STATE,
    status: stateFound.length ? 'found' : 'not found',
    dirs: stateFound.length,
    reason: null,
  });

  if (!hit) {
    result.layer = stateFound.length ? LAYER_STATE : null;
    result.refusal = 'engine "' + engineId + '": no binary found among ' + result.probed.length + ' probed path(s)'
      + (stateFound.length
        ? '; state directories prove an earlier run: ' + stateFound.join(', ')
        : '; state directories are not found either');
    return result;
  }

  result.found = true;
  result.path = hit.path;
  result.binary = hit.binary;
  result.layer = osLayer.status === 'answered' ? LAYER_OS_PATH : LAYER_DECLARED;
  const version = probeVersion(hit.path, versionArgs, env);
  result.version = version.version || null;
  if (!version.ok) {
    result.refusal = 'engine "' + engineId + '": binary found at ' + hit.path
      + ' but "' + hit.binary + (versionArgs.length ? ' ' + versionArgs.join(' ') : '') + '" did not answer: ' + version.reason;
  }
  return result;
}

/**
 * The engine row of the one registry (`.forma/engines.json`): the zone a row names is the installed
 * fact on disk; the probe answers "available" on top of it.
 */
function engineZone(root, engineId) {
  try {
    const doc = JSON.parse(fs.readFileSync(path.join(root, '.forma', 'engines.json'), 'utf8'));
    const row = (Array.isArray(doc.engines) ? doc.engines : []).find((item) => item && String(item.id) === String(engineId));
    return row && typeof row.zone === 'string' && row.zone ? row.zone : null;
  } catch { return null; }
}

/**
 * Probe one engine row by the layers in order and answer the two facts of the registry:
 * installed - the row exists and its zone directory is on disk; available - installed and the probe
 * found the binary with a version. `options.persistent` injects a read persistent PATH (the self-test
 * uses it); otherwise the OS persistent PATH is read.
 */
function probeEngine(engineId, registry, options) {
  const result = probePresence(engineId, registry, options);
  const opts = options || {};
  const root = opts.root || process.cwd();
  const zone = engineZone(root, engineId);
  result.zone = zone;
  result.installed = Boolean(zone) && fs.existsSync(path.join(root, zone));
  result.available = Boolean(result.installed && result.found && result.version);
  return result;
}

// ---- the human mirror ----

function cell(value) {
  return String(value === undefined || value === null || value === '' ? LABEL_DASH : value)
    .replace(/\|/g, '/')
    .replace(/[\r\n]+/g, ' ')
    .trim();
}

function joinList(value) {
  return Array.isArray(value) && value.length ? value.join('; ') : LABEL_DASH;
}

function versionCommand(map) {
  if (!map || !Array.isArray(map.binaries) || !map.binaries.length) return LABEL_DASH;
  if (!Array.isArray(map.version_args) || !map.version_args.length) return LABEL_DASH;
  return map.binaries[0] + ' ' + map.version_args.join(' ');
}

/** The map-driven cells of one engine row, last probe excluded. */
function mirrorCells(row) {
  const map = row && row.presence;
  if (!map || typeof map !== 'object') {
    return [String(row.id), LABEL_DASH, LABEL_DASH, LABEL_DASH, LABEL_DASH, LABEL_DASH, cell(row.presence_note)];
  }
  return [
    String(row.id),
    joinList(map.binaries),
    joinList(map.dirs),
    joinList(map.state_dirs),
    versionCommand(map),
    cell(map.auth),
    LABEL_DASH,
  ];
}

function lastProbe(result, date) {
  if (result.found && result.version) return date + ': ' + result.path + ' -> ' + result.version + ' (' + result.layer + ')';
  if (result.found) return date + ': ' + result.path + ' - ' + LABEL_REFUSAL + ': ' + result.refusal;
  return date + ': ' + LABEL_REFUSAL + ': ' + result.refusal;
}

/** Build the human mirror from the map and a live probe of every mapped engine. */
function buildMirrorText(registry, options) {
  const opts = options || {};
  const env = opts.env || process.env;
  const date = opts.date || new Date().toISOString().slice(0, 10);
  const persistent = opts.persistent || readPersistentPath(env);
  const lines = [LABEL_TITLE, '', LABEL_ABOUT1, LABEL_ABOUT2, '', LABEL_HEADER, LABEL_SEPARATOR];
  let mapped = 0;
  let refused = 0;
  for (const row of registry.engines) {
    const cells = mirrorCells(row);
    let last = LABEL_DASH;
    if (row.presence && typeof row.presence === 'object') {
      mapped += 1;
      const probe = probeEngine(row.id, registry, { env, persistent });
      if (probe.refusal) refused += 1;
      last = lastProbe(probe, date);
    } else if (row.presence === null) {
      last = LABEL_NOT_PROBED;
    }
    lines.push('| ' + cells.concat([last]).map(cell).join(' | ') + ' |');
  }
  lines.push('', LABEL_LEGEND, '');
  return { text: lines.join(NL), mapped, refused };
}

function mirrorTableRows(text) {
  const rows = [];
  for (const line of String(text).split(/\r?\n/)) {
    if (!line.trim().startsWith('|')) continue;
    const cells = line.split('|').slice(1, -1).map((part) => part.trim());
    if (!cells.length) continue;
    if (cells.every((part) => /^-{3,}$/.test(part) || part === '')) continue;
    if (cells[0] === LABEL_ENGINE_HEADER) continue;
    rows.push(cells);
  }
  return rows;
}

/** Compare the mirror with the map row by row; the last-probe column is not compared. */
function checkMirrorText(registry, text) {
  const findings = [];
  const rows = mirrorTableRows(text);
  const byId = new Map();
  for (const cells of rows) {
    const id = cells[0];
    if (!registry.engines.some((row) => String(row.id) === id)) {
      findings.push('mirror row "' + id + '" is not an engine of the registry');
      continue;
    }
    if (byId.has(id)) { findings.push('mirror row "' + id + '" appears more than once'); continue; }
    byId.set(id, cells);
  }
  const columns = ['engine', 'binaries', 'dirs', 'state_dirs', 'version', 'auth', 'note'];
  for (const row of registry.engines) {
    const id = String(row.id);
    const expected = mirrorCells(row);
    const actual = byId.get(id);
    if (!actual) { findings.push('mirror row "' + id + '" is missing'); continue; }
    for (let i = 0; i < columns.length; i += 1) {
      const want = expected[i] || LABEL_DASH;
      const got = actual[i] || '';
      if (got !== want) {
        findings.push('mirror row "' + id + '" column "' + columns[i] + '" differs: expected "' + want + '"; actual "' + got + '"');
      }
    }
  }
  return findings;
}

// ---- the self-test: fixtures in the resolved temp base, no real engine path ----

function selftest(options) {
  const opts = options || {};
  const quiet = Boolean(opts.quiet);
  const dir = tempBase();
  const failures = [];
  let passed = 0;
  const ok = (name, cond, detail) => {
    if (cond) { passed += 1; if (!quiet) console.log('ok   ' + name); return; }
    failures.push(name + (detail ? ' -- ' + detail : ''));
    if (!quiet) console.log('FAIL ' + name + (detail ? ' -- ' + detail : ''));
  };
  const write = (file, body) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, body); };
  const binName = process.platform === 'win32' ? 'fixture-presence-engine.cmd' : 'fixture-presence-engine';
  const binBody = process.platform === 'win32' ? '@echo off\r\necho 9.9.9\r\n' : '#!/bin/sh\necho 9.9.9\n';
  const skipped = { ok: false, dirs: [], scopes: [], reason: 'fixture: the layer is skipped' };

  try {
    const declared = path.join(dir, 'declared');
    const pathLayer = path.join(dir, 'path-layer');
    const empty = path.join(dir, 'empty');
    const stateOne = path.join(dir, 'state-one');
    fs.mkdirSync(declared, { recursive: true });
    fs.mkdirSync(pathLayer, { recursive: true });
    fs.mkdirSync(empty, { recursive: true });
    fs.mkdirSync(stateOne, { recursive: true });
    fs.mkdirSync(path.join(dir, 'state-two'), { recursive: true });
    write(path.join(declared, binName), binBody);
    write(path.join(pathLayer, binName), binBody);
    if (process.platform !== 'win32') {
      fs.chmodSync(path.join(declared, binName), 0o755);
      fs.chmodSync(path.join(pathLayer, binName), 0o755);
    }

    const mapOf = (extra) => Object.assign({
      binaries: [binName],
      dirs: [declared],
      state_dirs: [path.join(dir, 'state-*')],
      version_args: ['--version'],
      auth: 'fixture auth',
    }, extra || {});
    const fixtures = { engines: [
      { id: 'fixture-declared', presence: mapOf({}) },
      { id: 'fixture-os-path', presence: mapOf({ dirs: [empty] }) },
      { id: 'fixture-state-only', presence: mapOf({ binaries: ['no-such-binary.exe'], dirs: [empty], state_dirs: [stateOne] }) },
      { id: 'fixture-null', presence: null, presence_note: 'fixture note: no CLI proven' },
    ] };

    // 1. the declared directory is the second layer; its answer carries the version and the layer
    const declaredProbe = probeEngine('fixture-declared', fixtures, { env: process.env, persistent: skipped });
    ok('declared directory: found with version and layer',
      declaredProbe.found && declaredProbe.version === '9.9.9' && declaredProbe.layer === LAYER_DECLARED,
      JSON.stringify({ found: declaredProbe.found, version: declaredProbe.version, layer: declaredProbe.layer, refusal: declaredProbe.refusal }));
    ok('declared dirs: the wildcard state dirs are evidence of a run',
      declaredProbe.state_found.length === 2, String(declaredProbe.state_found.length));

    // 2. the persistent PATH layer answers first when it holds the binary
    const osProbe = probeEngine('fixture-os-path', fixtures, {
      env: process.env,
      persistent: { ok: true, dirs: [pathLayer], scopes: [], reason: null },
    });
    ok('persistent PATH: the first layer answers', osProbe.found && osProbe.layer === LAYER_OS_PATH && osProbe.version === '9.9.9',
      osProbe.refusal || '');

    // 3. a state directory without a binary is evidence, never a found engine
    const stateProbe = probeEngine('fixture-state-only', fixtures, { env: process.env, persistent: skipped });
    ok('state only: refused, the state directory is named',
      !stateProbe.found && stateProbe.refusal && stateProbe.refusal.indexOf(stateOne) >= 0
      && stateProbe.refusal.indexOf('probed path') >= 0,
      stateProbe.refusal || '');

    // 4. an unknown engine and an explicit null are named refusals
    const ghost = probeEngine('fixture-ghost', fixtures, { env: process.env, persistent: skipped });
    ok('unknown engine: the refusal names the engine', !ghost.found && ghost.refusal.indexOf('fixture-ghost') >= 0, ghost.refusal || '');
    const nullProbe = probeEngine('fixture-null', fixtures, { env: process.env, persistent: skipped });
    ok('presence null: the note is the reason', !nullProbe.found && nullProbe.refusal.indexOf('fixture note') >= 0, nullProbe.refusal || '');

    // 5. expansion: %VAR%, ~ and a segment star
    const byVar = expandPattern('%PRESENCE_FIXTURE%/declared', { PRESENCE_FIXTURE: dir });
    ok('%VAR%: expanded from the environment', byVar.length === 1 && byVar[0] === declared, JSON.stringify(byVar));
    const homeExpect = process.platform === 'win32'
      ? path.win32.join('C:\\fixture-home', '.qwen')
      : path.posix.join('/fixture-home', '.qwen');
    const byHome = process.platform === 'win32'
      ? expandPattern('~/.qwen', { USERPROFILE: 'C:\\fixture-home' })
      : expandPattern('~/.qwen', { HOME: '/fixture-home' });
    ok('~: expanded to the home directory', byHome.length === 1 && byHome[0] === homeExpect, JSON.stringify({ got: byHome, want: homeExpect }));
    const byStar = expandPattern(path.join(dir, 'state-*'), process.env);
    ok('*: one path segment expands to every match', byStar.length === 2, JSON.stringify(byStar));

    // 6. powershell absent - the layer is skipped softly, the declared layers still find the binary
    const brokenPersistent = readPersistentPath(Object.assign({}, process.env, { SystemRoot: path.join(dir, 'no-such-root') }));
    ok('powershell absent: the layer is skipped, not fatal',
      brokenPersistent.ok === false && /powershell/i.test(String(brokenPersistent.reason)), brokenPersistent.reason || '');
    const softProbe = probeEngine('fixture-declared', fixtures, { env: process.env, persistent: brokenPersistent });
    ok('powershell absent: the declared directory still answers', softProbe.found && softProbe.layer === LAYER_DECLARED, softProbe.refusal || '');

    // 7. the mirror: generated from the map, the last-probe column is not compared
    const mirror = buildMirrorText(fixtures, { date: 'fixture-date', env: process.env, persistent: skipped });
    ok('mirror: every engine row and a live probe are written',
      mirror.text.indexOf(LABEL_TITLE) === 0 && mirror.text.indexOf('| fixture-declared |') >= 0
      && mirror.text.indexOf('fixture-date:') >= 0 && mirror.mapped === 3,
      JSON.stringify({ mapped: mirror.mapped, refused: mirror.refused }));
    ok('mirror: the map alone matches', checkMirrorText(fixtures, mirror.text).length === 0,
      JSON.stringify(checkMirrorText(fixtures, mirror.text)));
    const tamperedLast = mirror.text.replace(/(\| 9\.9\.9 \(declared-dir\)[^|]*)/, '| tampered probe');
    ok('mirror: the last-probe column is not compared', checkMirrorText(fixtures, tamperedLast).length === 0,
      JSON.stringify(checkMirrorText(fixtures, tamperedLast)));
    const tamperedAuth = mirror.text.replace('| fixture auth |', '| wrong auth |');
    const authFindings = checkMirrorText(fixtures, tamperedAuth);
    ok('mirror: a map cell is compared', authFindings.length === 1 && authFindings[0].indexOf('"auth"') >= 0,
      JSON.stringify(authFindings));

    // 8. the CLI: exit codes, the JSON shape, the empty-PATH run
    const registryFile = path.join(dir, 'registry.json');
    write(registryFile, JSON.stringify(fixtures, null, 2));
    const mirrorFile = path.join(dir, 'ENGINES.md');
    write(mirrorFile, mirror.text);
    const cli = (args, extraEnv) => spawnSync(process.execPath, [__filename].concat(args), {
      encoding: 'utf8', cwd: dir, env: Object.assign({}, process.env, extraEnv || {}),
    });
    let run = cli(['--engine', 'fixture-declared', '--registry', registryFile, '--json']);
    let parsed = null;
    try { parsed = JSON.parse(run.stdout); } catch (error) { parsed = null; }
    ok('cli: found, exit 0, JSON names path, version and layer',
      run.status === 0 && parsed && parsed.found === true && parsed.version === '9.9.9' && parsed.layer === LAYER_DECLARED,
      'status ' + run.status + ' ' + firstLine(run.stderr));
    run = cli(['--engine', 'fixture-ghost', '--registry', registryFile, '--json']);
    ok('cli: unknown engine, exit 2, the name in the JSON', run.status === 2 && run.stdout.indexOf('fixture-ghost') >= 0,
      'status ' + run.status);
    run = cli(['--engine', 'fixture-null', '--registry', registryFile]);
    ok('cli: presence null, exit 2, the note printed', run.status === 2 && run.stderr.indexOf('fixture note') >= 0,
      'status ' + run.status + ' ' + firstLine(run.stderr));
    run = cli(['--registry', registryFile, '--mirror', mirrorFile, '--check-mirror']);
    ok('cli: check-mirror matches, exit 0', run.status === 0, 'status ' + run.status + ' ' + firstLine(run.stdout));
    run = cli([]);
    ok('cli: no arguments is a usage error (1)', run.status === 1, 'status ' + run.status);
    run = cli(['--engine', 'fixture-declared']);
    ok('cli: --engine without --registry is a usage error (1)', run.status === 1, 'status ' + run.status);

    const emptyPathEnv = Object.assign({}, process.env);
    delete emptyPathEnv.Path;
    emptyPathEnv.PATH = '';
    run = cli(['--engine', 'fixture-declared', '--registry', registryFile, '--json'], emptyPathEnv);
    try { parsed = JSON.parse(run.stdout); } catch (error) { parsed = null; }
    ok('cli: an empty PATH still finds the declared directory',
      run.status === 0 && parsed && parsed.found === true && parsed.layer === LAYER_DECLARED,
      'status ' + run.status + ' ' + firstLine(run.stderr || run.stdout));

    // 9. discover: probes known engines, checks .env keys and zones, and --init writes starter models.json
    const discRoot = path.join(dir, 'disc-proj');
    fs.mkdirSync(path.join(discRoot, '.agents'), { recursive: true });
    write(path.join(discRoot, '.env'), 'OPENROUTER_API_KEY=stub-key\nDEEPSEEK_API_KEY=\n');
    const stubDisc = KNOWN_ENGINES.slice(0, 1).map((e) => Object.assign({}, e, {
      presence: {
        binaries: [binName],
        dirs: [declared],
        state_dirs: [],
        version_args: ['--version'],
        auth: 'test',
      },
    }));
    const disc = discoverEnvironment({ root: discRoot, knownEngines: stubDisc, env: emptyPathEnv });
    ok('discover: detects found engine, .env key presence, and active zone',
      disc.engines.length === 1 && disc.engines[0].found === true && disc.env_keys.OPENROUTER_API_KEY === true && disc.env_keys.DEEPSEEK_API_KEY === false && disc.zones.includes('.agents'),
      JSON.stringify(disc));
    const initFile = path.join(discRoot, 'project', 'config', 'models.json');
    const initRes = writeStarterRegistry(initFile, disc, { force: false, date: new Date().toISOString().slice(0, 10) });
    const initDoc = initRes.ok ? JSON.parse(fs.readFileSync(initFile, 'utf8')) : null;
    ok('discover --init: writes valid starter models.json with Gemini 4 Hydrogen defaults',
      initRes.ok && initDoc && Array.isArray(initDoc.engines) && Array.isArray(initDoc.models)
      && initDoc.role_bindings && initDoc.role_bindings.engines && initDoc.role_bindings.engines.agents
      && initDoc.role_bindings.engines.agents.run.default.effort === 'low'
      && initDoc.role_bindings.engines.agents.spec.default.effort === 'medium',
      JSON.stringify(initRes));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }

  if (!quiet) {
    console.log((failures.length ? 'selftest: red (' + passed + ' passed, ' + failures.length + ' failed)' : 'selftest: green (' + passed + ' checks)'));
  }
  return { ok: failures.length === 0, passed, failed: failures.length, failures };
}

function readEnvKeyPresence(root) {
  const keys = {};
  for (const rel of ['.env.example', '.env']) {
    const file = path.join(root, rel);
    if (!fs.existsSync(file)) continue;
    try {
      const text = fs.readFileSync(file, 'utf8');
      for (const line of text.split(/\r?\n/)) {
        const m = line.match(/^\s*([A-Z0-9_]+)\s*=(.*)$/);
        if (!m) continue;
        const name = m[1];
        if (!name.endsWith('_API_KEY') && !name.endsWith('_TOKEN')) continue;
        if (rel === '.env.example') {
          if (!(name in keys)) keys[name] = false;
        } else {
          keys[name] = m[2].trim().length > 0;
        }
      }
    } catch { /* ignore */ }
  }
  return keys;
}

function detectZones(root) {
  const candidates = ['.agents', '.claude', '.zcode', '.dsh'];
  return candidates.filter((z) => fs.existsSync(path.join(root, z)));
}

function discoverEnvironment(opts) {
  const root = opts.root || process.cwd();
  const env = opts.env || process.env;
  const known = opts.knownEngines || KNOWN_ENGINES;
  const syntheticReg = { engines: known.map((k) => ({ id: k.id, presence: k.presence })) };
  const engines = known.map((k) => {
    const res = probeEngine(k.id, syntheticReg, { env });
    return {
      id: k.id,
      plan: k.plan || 'unknown',
      default_model: k.default_model || 'unknown',
      found: res.found,
      path: res.path || null,
      version: res.version || null,
      layer: res.layer || null,
      state_found: res.state_found || [],
      presence: k.presence,
      refusal: res.refusal || null,
    };
  });
  return {
    root,
    engines,
    env_keys: readEnvKeyPresence(root),
    zones: detectZones(root),
  };
}

function buildStarterRegistry(discovery, date) {
  const today = date || new Date().toISOString().slice(0, 10);
  const engines = discovery.engines.map((e) => ({
    id: e.id,
    status: e.found ? 'active' : 'unavailable',
    adapter: 'engine-presence --discover',
    adapter_output: '-',
    plan: e.plan,
    default_model: e.default_model,
    checked: today,
    source: e.found ? (e.path + ' -> ' + e.version + ' (' + e.layer + ')') : 'not found on host',
    presence: e.presence,
  }));
  if (discovery.zones.includes('.agents')) {
    engines.push({
      id: 'agents',
      status: 'active',
      adapter: 'agents-zone (.agents/forma-adapter.cjs)',
      adapter_output: '-',
      plan: 'unknown',
      default_model: 'gemini-4-hydrogen',
      checked: today,
      source: '.agents/forma-adapter.cjs',
      presence: null,
      presence_note: 'workspace zone adapter, not a standalone CLI',
    });
  }
  const models = [];
  if (discovery.zones.includes('.agents')) {
    models.push({
      key: 'agents/gemini-4-hydrogen @ unknown',
      address: 'agents/gemini-4-hydrogen',
      engine: 'agents',
      plan: 'unknown',
      transport: 'harness',
      kind: 'text',
      tier: 'heavy',
      strengths: 'reasoning, architecture, code, audit',
      price_class: 'subscription',
      levels: 'unknown',
      limits: 'Spec/Kit/Core/Intent: medium, Run: low',
      status: 'available',
      status_date: today,
      source: '.agents/forma-adapter.cjs',
      candidate: true,
      reference: false,
    });
  }
  return {
    registry: {
      name: 'models',
      version: 1,
      round: today,
      updated: today,
      resources: { scanned: today, env_keys: discovery.env_keys },
    },
    api_providers: {
      deepseek: {
        id: 'deepseek',
        title: 'DeepSeek API',
        hostname: 'api.deepseek.com',
        path: '/chat/completions',
        protocol: 'openai-chat',
        env_key: 'DEEPSEEK_API_KEY',
        prefixes: ['deepseek/', 'deepseek:'],
        default_model: 'deepseek-chat',
      },
      openrouter: {
        id: 'openrouter',
        title: 'OpenRouter API',
        hostname: 'openrouter.ai',
        path: '/api/v1/chat/completions',
        decisions_path: '/api/alpha/decisions',
        protocol: 'openai-chat',
        env_key: 'OPENROUTER_API_KEY',
        prefixes: ['openrouter:', 'openrouter/'],
        default_model: 'deepseek/deepseek-v4-flash',
      },
    },
    engines,
    models,
    role_bindings: {
      policy: 'Spec selects only from Kit options',
      engines: {
        agents: {
          spec: { default: { model: 'agents/gemini-4-hydrogen', effort: 'medium', tier: 'heavy' }, options: [{ model: 'agents/gemini-4-hydrogen', effort: 'medium', tier: 'heavy', reason: 'default' }] },
          kit: { default: { model: 'agents/gemini-4-hydrogen', effort: 'medium', tier: 'heavy' }, options: [{ model: 'agents/gemini-4-hydrogen', effort: 'medium', tier: 'heavy', reason: 'default' }] },
          core: { default: { model: 'agents/gemini-4-hydrogen', effort: 'medium', tier: 'heavy' }, options: [{ model: 'agents/gemini-4-hydrogen', effort: 'medium', tier: 'heavy', reason: 'default' }] },
          run: { default: { model: 'agents/gemini-4-hydrogen', effort: 'low', tier: 'heavy' }, options: [{ model: 'agents/gemini-4-hydrogen', effort: 'low', tier: 'heavy', reason: 'default' }] },
        },
      },
    },
    task_profiles: [
      { id: 'draft', kind: 'text', tier: 'light', effort: 'low', candidates: {}, purpose: 'Drafts and mechanical edits' },
      { id: 'code', kind: 'code', tier: 'standard', effort: 'high', candidates: {}, purpose: 'Implementation, tests, scripts' },
      { id: 'audit', kind: 'text', tier: 'heavy', effort: 'high', candidates: {}, purpose: 'Architecture and deep review' },
    ],
  };
}

function writeStarterRegistry(file, discovery, opts) {
  const target = path.resolve(file);
  if (fs.existsSync(target) && !(opts && opts.force)) {
    return { ok: false, reason: 'target already exists (pass --force to overwrite): ' + target };
  }
  const doc = buildStarterRegistry(discovery, opts && opts.date);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, JSON.stringify(doc, null, 2) + '\n', 'utf8');
  return { ok: true, file: target, engines: doc.engines.length, models: doc.models.length };
}

// ---- CLI ----

function usageError(message) {
  const error = new Error(message);
  error.usage = true;
  return error;
}

function parseArgs(argv) {
  const opts = { engine: null, registry: null, json: false, writeMirror: null, mirror: null, checkMirror: false, discover: false, root: process.cwd(), init: null, force: false, selftest: false, date: null, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const value = () => {
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) throw usageError(arg + ' needs a value');
      i += 1;
      return next;
    };
    if (arg === '--engine') opts.engine = value();
    else if (arg === '--registry') opts.registry = value();
    else if (arg === '--json') opts.json = true;
    else if (arg === '--write-mirror') opts.writeMirror = value();
    else if (arg === '--mirror') opts.mirror = value();
    else if (arg === '--check-mirror') opts.checkMirror = true;
    else if (arg === '--discover') opts.discover = true;
    else if (arg === '--root') opts.root = path.resolve(value());
    else if (arg === '--init') opts.init = value();
    else if (arg === '--force') opts.force = true;
    else if (arg === '--selftest') opts.selftest = true;
    else if (arg === '--date') opts.date = value();
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else throw usageError('unknown argument: ' + arg);
  }
  return opts;
}

function readRegistry(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (error) {
    return { ok: false, reason: 'the registry is unreadable: ' + file + ' (' + (error.code || error.message) + ')' };
  }
  let data;
  try { data = JSON.parse(text); } catch (error) {
    return { ok: false, reason: 'the registry is not JSON: ' + file + ' (' + firstLine(error.message) + ')' };
  }
  if (!data || !Array.isArray(data.engines)) return { ok: false, reason: 'the registry has no engines array: ' + file };
  return { ok: true, data };
}

function printProbe(result) {
  if (!result.refusal) {
    console.log('engine: ' + result.engine);
    console.log('found: ' + result.path + ' -> ' + result.version + ' (layer ' + result.layer + ')');
    return;
  }
  console.error('engine: ' + result.engine + ' - ' + LABEL_REFUSAL + ': ' + result.refusal);
  if (!result.probed.length) {
    console.error('probed: none (no presence map declared)');
  } else {
    console.error('probed (' + result.probed.length + '):');
    for (const probed of result.probed) console.error('  ' + probed);
  }
  if (result.state_found.length) {
    console.error('state directories (the engine ran here):');
    for (const state of result.state_found) console.error('  ' + state);
  }
}

function main(argv) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (error) {
    process.stderr.write('engine-presence: ' + error.message + NL + USAGE + NL);
    return 1;
  }
  if (opts.help) { process.stdout.write(USAGE + NL); return 0; }
  if (opts.selftest) return selftest().ok ? 0 : 1;
  if (opts.discover) {
    const disc = discoverEnvironment({ root: opts.root, env: process.env });
    let initRes = null;
    if (opts.init) {
      initRes = writeStarterRegistry(opts.init, disc, { force: opts.force, date: opts.date });
      if (!initRes.ok) {
        if (opts.json) console.log(JSON.stringify({ discovery: disc, init: initRes }, null, 2));
        else process.stderr.write('engine-presence: ' + initRes.reason + NL);
        return 2;
      }
    }
    if (opts.json) {
      console.log(JSON.stringify(initRes ? { discovery: disc, init: initRes } : disc, null, 2));
    } else {
      for (const e of disc.engines) {
        console.log((e.found ? 'FOUND  ' : 'ABSENT ') + ' | ' + e.id + (e.found ? ' | ' + e.version + ' | ' + e.path + ' (' + e.layer + ')' : ''));
      }
      console.log('zones: ' + (disc.zones.join(', ') || 'none'));
      console.log('env_keys: ' + Object.entries(disc.env_keys).map(([k, v]) => k + '=' + (v ? 'set' : 'empty')).join(', '));
      if (initRes) console.log('init written: ' + initRes.file + ' (engines ' + initRes.engines + ', models ' + initRes.models + ')');
    }
    return 0;
  }
  if (opts.writeMirror && opts.checkMirror) {
    process.stderr.write('engine-presence: --write-mirror and --check-mirror are different modes' + NL + USAGE + NL);
    return 1;
  }
  if (!opts.registry) {
    process.stderr.write('engine-presence: --registry <file> is required' + NL + USAGE + NL);
    return 1;
  }
  const registry = readRegistry(opts.registry);
  if (!registry.ok) {
    if (opts.json && opts.engine) {
      console.log(JSON.stringify({ engine: opts.engine, found: false, refusal: registry.reason }, null, 2));
    } else {
      process.stderr.write('engine-presence: ' + registry.reason + NL);
    }
    return 2;
  }

  if (opts.writeMirror) {
    const built = buildMirrorText(registry.data, { date: opts.date, env: process.env });
    const target = path.resolve(opts.writeMirror);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, built.text);
    console.log('mirror written: ' + target + ' (engines ' + registry.data.engines.length
      + ', mapped ' + built.mapped + ', refused probes ' + built.refused + ')');
    return 0;
  }

  if (opts.checkMirror) {
    if (!opts.mirror) {
      process.stderr.write('engine-presence: --check-mirror needs --mirror <file>' + NL + USAGE + NL);
      return 1;
    }
    let text;
    try { text = fs.readFileSync(opts.mirror, 'utf8'); } catch (error) {
      process.stderr.write('engine-presence: the mirror is unreadable: ' + opts.mirror + ' (' + (error.code || error.message) + ')' + NL);
      return 2;
    }
    const findings = checkMirrorText(registry.data, text);
    if (!findings.length) {
      console.log('mirror matches: ' + path.resolve(opts.mirror) + ' (engines ' + registry.data.engines.length + ')');
      return 0;
    }
    console.log('mirror does not match: ' + findings.length + ' finding(s)');
    for (const finding of findings) console.log('  - ' + finding);
    return 2;
  }

  if (!opts.engine) {
    process.stderr.write('engine-presence: --engine <id> is required' + NL + USAGE + NL);
    return 1;
  }
  const result = probeEngine(opts.engine, registry.data, { env: process.env });
  if (opts.json) console.log(JSON.stringify(result, null, 2));
  else printProbe(result);
  return result.refusal ? 2 : 0;
}

module.exports = {
  selftest,
  probeEngine,
  discoverEnvironment,
  buildStarterRegistry,
  writeStarterRegistry,
  KNOWN_ENGINES,
  readPersistentPath,
  expandPattern,
  expandPatterns,
  buildMirrorText,
  checkMirrorText,
  mirrorCells,
  VERSION_RE,
  MAP_KEYS,
};

if (require.main === module) process.exit(main(process.argv.slice(2)));
