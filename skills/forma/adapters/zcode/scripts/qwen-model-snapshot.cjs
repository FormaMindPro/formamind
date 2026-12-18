#!/usr/bin/env node
'use strict';

/**
 * qwen-model-snapshot.cjs - the discovery adapter of the Qwen engine: reads what the engine itself
 * declares and writes the saved model list to project/config/model-snapshot-qwen.txt.
 *
 * Sources, in order:
 *   1. the engine's settings - <QWEN_HOME|~/.qwen>/settings.json:
 *        model.name                 the model the plan's engine is set to (the list entry)
 *        security.auth.selectedType the plan's auth kind (a fact, not a price class)
 *        model.reasoningEffort      the call effort
 *      <QWEN_HOME|~/.qwen>/model-registry.json is recorded as a fact only (a models.dev projection
 *      with a fetchedAt stamp) - it is a host catalogue, not the engine's selectable list, so its
 *      models are not enumerated;
 *   2. the CLI presence - .forma/scripts/engine-presence.cjs (fallback .claude/scripts/engine-presence.cjs) probes the
 *      qwen row of the presence map in project/config/models.json by its layers: the OS persistent
 *      PATH, the declared installation directories, the state directories. A bare name is never
 *      spawned and never looked up through the inherited shell: "the bare name does not resolve in
 *      the inherited shell" is not "not installed". The found absolute path, the answering layer and
 *      the version are written into the header; a missing engine stays a closed refusal with the
 *      list of probed paths, and a named fact with the date - not a guess and not zero.
 * Neither source answers - a closed refusal: the fact with the date is written into the snapshot
 * and the script exits 2, so the engine is marked unavailable instead of silently empty.
 *
 * Snapshot form (read by .claude/scripts/model-catalog.cjs, parser `lines`): `# source:` and
 * `# date:` comment lines, then one model per line - the model name is the first field up to a tab.
 * The CLI header is `# cli: <absolute path> -> <version>, source <layer>, probed <date>` (or
 * `# cli: closed refusal: <reason>, probed <date>` with `# cli probed: <path>` lines).
 *
 * Output contract:
 *   prints  qwen-model-snapshot: wrote <path> (source settings, models N, date <date>)
 *           qwen-model-snapshot: no source answered (<paths>) - closed refusal, the fact is in
 *           <path>; a human decision is needed
 *   exit    0 - the snapshot is written from a source
 *           1 - usage problem (unknown argument, bad --date)
 *           2 - closed refusal (the fact is written into the snapshot anyway)
 *
 * Project layer: this file names the project's own paths and the environment's engine settings
 * location; it is the adapter part of the frame, not a rule of the protocol source. No secrets are
 * read or written - the settings carry an auth kind, never a key.
 *
 * Usage: node .zcode/scripts/qwen-model-snapshot.cjs [--out <file>] [--date YYYY-MM-DD]
 *        [--qwen-home <dir>] [--root <dir>] [--registry <file>]
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

function usage(msg) {
  if (msg) console.error(msg);
  console.error('usage: node .zcode/scripts/qwen-model-snapshot.cjs [--out <file>] [--date YYYY-MM-DD] [--qwen-home <dir>] [--root <dir>] [--registry <file>]');
  process.exit(1);
}

function parseArgs(argv) {
  const a = { out: null, date: null, qwenHome: null, root: null, registry: null };
  for (let i = 0; i < argv.length; i += 1) {
    const v = argv[i];
    if (v === '--out') a.out = argv[++i];
    else if (v === '--date') a.date = argv[++i];
    else if (v === '--qwen-home') a.qwenHome = argv[++i];
    else if (v === '--root') a.root = argv[++i];
    else if (v === '--registry') a.registry = argv[++i];
    else if (v === '--help' || v === '-h') usage();
    else usage('unknown argument: ' + v);
  }
  if (a.date && !/^\d{4}-\d{2}-\d{2}$/.test(a.date)) usage('--date must be YYYY-MM-DD');
  return a;
}

/** The project root: the nearest ancestor of this file with a project/config directory. */
function projectRoot() {
  let dir = __dirname;
  for (let i = 0; i < 6; i += 1) {
    if (fs.existsSync(path.join(dir, 'project', 'config'))) return dir;
    dir = path.dirname(dir);
  }
  return process.cwd();
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * CLI presence, taken from the layered presence resolver by the qwen map of the registry. The resolver
 * is never asked to spawn a bare name: it walks its layers (OS persistent PATH, declared
 * directories, state directories) and names the answering layer. A resolver or registry that cannot
 * answer is itself a closed refusal with the reason - never a silent "not installed".
 */
function cliProbe(root, registryFile) {
  const formaResolver = path.join(root, '.forma', 'scripts', 'engine-presence.cjs');
  const claudeResolver = path.join(root, '.claude', 'scripts', 'engine-presence.cjs');
  const resolverFile = fs.existsSync(formaResolver) ? formaResolver : claudeResolver;
  if (!fs.existsSync(resolverFile)) return { ok: false, refusal: 'the presence resolver is absent: ' + resolverFile, probed: [] };
  const registry = readJson(registryFile);
  if (!registry) return { ok: false, refusal: 'the registry is unreadable: ' + registryFile, probed: [] };
  let probeEngine = null;
  try {
    probeEngine = require(resolverFile).probeEngine;
  } catch (error) {
    return { ok: false, refusal: 'the presence resolver did not load: ' + (error && error.message ? error.message : 'error'), probed: [] };
  }
  if (typeof probeEngine !== 'function') return { ok: false, refusal: 'the presence resolver exports no probeEngine: ' + resolverFile, probed: [] };
  let r;
  try {
    r = probeEngine('qwen', registry, { env: process.env });
  } catch (error) {
    return { ok: false, refusal: 'the presence probe failed: ' + (error && error.message ? error.message : 'error'), probed: [] };
  }
  if (r.found && r.path && r.version && !r.refusal) {
    return { ok: true, path: r.path, version: r.version, layer: r.layer };
  }
  return { ok: false, refusal: r.refusal || ('the resolver answered no version for ' + (r.path || 'no path')), probed: r.probed || [] };
}

function main() {
  const a = parseArgs(process.argv.slice(2));
  const root = a.root ? path.resolve(a.root) : projectRoot();
  const date = a.date || new Date().toISOString().slice(0, 10);
  const out = a.out ? path.resolve(a.out) : path.join(root, 'project', 'config', 'model-snapshot-qwen.txt');
  const home = a.qwenHome ? path.resolve(a.qwenHome) : (process.env.QWEN_HOME || path.join(os.homedir(), '.qwen'));
  const registryFile = a.registry ? path.resolve(a.registry) : path.join(root, 'project', 'config', 'models.json');
  const settingsFile = path.join(home, 'settings.json');
  const catalogFile = path.join(home, 'model-registry.json');

  const settings = readJson(settingsFile);
  const model = settings && settings.model && typeof settings.model.name === 'string' ? settings.model.name.trim() : '';
  const catalog = readJson(catalogFile);
  const catalogCount = catalog && catalog.models && typeof catalog.models === 'object' ? Object.keys(catalog.models).length : 0;
  const cli = cliProbe(root, registryFile);

  const lines = ['# qwen-settings: saved adapter output of the Qwen engine (discovery)'];
  lines.push('# source: ' + settingsFile + (fs.existsSync(settingsFile) ? '' : ' (absent)'));
  lines.push('# date: ' + date);
  if (cli.ok) {
    lines.push('# cli: ' + cli.path + ' -> ' + cli.version + ', source ' + cli.layer + ', probed ' + date);
  } else {
    lines.push('# cli: closed refusal: ' + cli.refusal + ', probed ' + date);
    for (const probed of cli.probed) lines.push('# cli probed: ' + probed);
  }
  if (fs.existsSync(catalogFile)) {
    lines.push('# catalog: ' + path.basename(catalogFile) + ' fetchedAt ' + String((catalog && catalog.fetchedAt) || 'unknown')
      + ', models ' + catalogCount + ' (models.dev projection - not the engine\'s selectable list, not enumerated)');
  }
  if (settings) {
    const auth = settings.security && settings.security.auth && settings.security.auth.selectedType;
    if (auth) lines.push('# plan: ' + auth + ' (security.auth.selectedType)');
    const effort = settings.model && settings.model.reasoningEffort;
    if (effort) lines.push('# effort: ' + effort + ' (model.reasoningEffort)');
    const baseUrl = settings.model && settings.model.baseUrl;
    if (baseUrl) lines.push('# base: ' + baseUrl);
  }
  lines.push('# note: a model of this engine stays unconfirmed until it is evaluated on the round;');
  lines.push('#       execution through this engine is not verified by this adapter - the CLI presence is the fact above.');
  if (model) {
    lines.push(model);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, lines.join('\n') + '\n');
    console.log('qwen-model-snapshot: wrote ' + out + ' (source settings, models 1, date ' + date + ')');
    return 0;
  }
  lines.push('# refusal: neither the engine settings nor the CLI answered - no model list, a human decision is needed');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, lines.join('\n') + '\n');
  console.error('qwen-model-snapshot: no source answered (' + settingsFile + ', engine-presence.cjs qwen probe) - closed refusal, the fact is in '
    + out + '; a human decision is needed');
  return 2;
}

const code = main();
process.exit(code);
