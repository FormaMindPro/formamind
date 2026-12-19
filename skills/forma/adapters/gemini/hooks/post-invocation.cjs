#!/usr/bin/env node
'use strict';

/**
 * PostInvocation hook for Antigravity:
 * Reads transcript.jsonl, identifies tool calls / subagent invocations,
 * and records raw entries into .agents/.ledger/calls.jsonl.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const BROKER_PRESET_TTL_MS = 6 * 3600 * 1000;
const NATIVE_BIN_NAME = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';
const NATIVE_INDEX_TIMEOUT_MS = 5000;

function findNativeBinary(root) {
  if (process.env.FORMA_DISABLE_NATIVE === '1' || !root) return null;
  const candidate = path.join(root, '.forma', 'bin', NATIVE_BIN_NAME);
  try {
    return fs.statSync(candidate).isFile() ? candidate : null;
  } catch {
    return null;
  }
}

function rootFromLedgerFile(ledgerFile) {
  // Expected: <root>/.agents/.ledger/calls.jsonl
  return path.resolve(path.dirname(ledgerFile), '..', '..');
}

function offsetStateFile(transcriptPath, ledgerFile) {
  const key = crypto.createHash('sha1').update(path.resolve(transcriptPath)).digest('hex').slice(0, 16);
  return path.join(path.dirname(ledgerFile), 'offsets', key + '.json');
}

function tryNativeIndexTranscript(transcriptPath, ledgerFile, root) {
  const baseRoot = root || rootFromLedgerFile(ledgerFile);
  const binPath = findNativeBinary(baseRoot);
  if (!binPath) return null;
  try {
    const stateFile = offsetStateFile(transcriptPath, ledgerFile);
    const r = spawnSync(binPath, ['index', 'transcript', transcriptPath, '--state', stateFile], {
      cwd: baseRoot,
      encoding: 'utf8',
      timeout: NATIVE_INDEX_TIMEOUT_MS,
      windowsHide: true,
    });
    if (!r || r.error || r.status !== 0 || !r.stdout) return null;
    const parsed = JSON.parse(String(r.stdout).trim());
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      Array.isArray(parsed) ||
      typeof parsed.subagents_found !== 'number'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function resolveScript(root, name) {
  const candidates = [
    path.join(root, '.forma', 'scripts', name),
    path.join(root, '.claude', 'scripts', name),
    path.join(root, '.agents', 'scripts', name),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function spawnBgScript(scriptPath, args, cwd) {
  if (!scriptPath) return false;
  try {
    require('child_process').spawn(process.execPath, [scriptPath, ...(args || [])], {
      cwd,
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    }).unref();
    return true;
  } catch {
    return false;
  }
}

function runBrokerPresetBg(root) {
  try {
    const brokerPreset = resolveScript(root, 'broker-preset.cjs');
    if (!brokerPreset) return false;
    const stateDir = path.join(root, '.agents', '.state');
    const stampPath = path.join(stateDir, 'broker-preset-check.stamp');
    if (fs.existsSync(stampPath)) {
      const age = Date.now() - fs.statSync(stampPath).mtimeMs;
      if (age >= 0 && age < BROKER_PRESET_TTL_MS) return false;
    }
    fs.mkdirSync(stateDir, { recursive: true });
    fs.writeFileSync(stampPath, new Date().toISOString() + '\n', 'utf8');
    return spawnBgScript(brokerPreset, ['--check', '--no-probe', '--json', '--root', root], root);
  } catch {
    return false;
  }
}

if (require.main === module) {
  let inputData = '';

  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    inputData += chunk;
  });

  process.stdin.on('end', () => {
    let root = process.cwd();

    try {
      if (inputData.trim()) {
        const payload = JSON.parse(inputData);
        if (payload.workspacePaths && payload.workspacePaths.length > 0) {
          root = payload.workspacePaths[0];
        }

        const ledgerDir = path.join(root, '.agents', '.ledger');
        fs.mkdirSync(ledgerDir, { recursive: true });
        const ledgerFile = path.join(ledgerDir, 'calls.jsonl');

        // With a transcriptPath given, scan the new steps
        if (payload.transcriptPath && fs.existsSync(payload.transcriptPath)) {
          recordFromTranscript(payload.transcriptPath, ledgerFile, payload.conversationId);
        }

        // Trigger debounced background Kit graph rebuild (no model, non-blocking).
        const autoGraphs = resolveScript(root, 'auto-graphs.cjs');
        if (autoGraphs) {
          spawnBgScript(autoGraphs, ['touch'], root);
        } else {
          const resourcesScript = resolveScript(root, 'resources.cjs');
          if (resourcesScript) spawnBgScript(resourcesScript, ['auto', '--no-vision'], root);
        }
        // Refresh Broker environment/catalog index in background when TTL (12h) expired (no model).
        const brokerSync = resolveScript(root, 'broker-sync.cjs');
        if (brokerSync) {
          spawnBgScript(brokerSync, ['--bg', '--ttl-hours', '12'], root);
        }
        // Refresh model-free Archivist 10-section queue in background when TTL (12h) expired.
        const archSync = resolveScript(root, 'archivist-sync.cjs');
        if (archSync) {
          spawnBgScript(archSync, ['--bg', '--event', 'idle'], root);
        }
        // Non-blocking TTL-gated preset sanity check.
        runBrokerPresetBg(root);
      }
    } catch (err) {
      process.stderr.write(`[post-invocation error] ${err.message}\n`);
    }

    // PostInvocation output contract
    process.stdout.write(JSON.stringify({ injectSteps: [] }) + '\n');
  });
}

/** A real non-empty string of the step or null; the protocol's §3 takes unknown as null, never as a guess. */
function textOf(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/** A real finite number of the step or null. */
function numberOf(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** First real value of the candidate keys; none - null. */
function firstOf(step, keys) {
  for (const key of keys) {
    const value = step[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return value;
  }
  return null;
}

/** The provider the step names; null when the transcript carries none. */
function providerOf(step) {
  return textOf(firstOf(step, ['provider', 'provider_id', 'model_provider']));
}

/** The model the step names; null when the transcript carries none. */
function modelOf(step) {
  const direct = textOf(firstOf(step, ['model', 'model_id', 'model_name']));
  if (direct) return direct;
  const response = step.response;
  return response && typeof response === 'object' ? textOf(response.model) : null;
}

/** The step's duration in seconds: its own duration_s, else its millisecond timing; null without real data. */
function durationOf(step) {
  const seconds = numberOf(step.duration_s);
  if (seconds != null) return seconds;
  for (const key of ['duration_ms', 'latency_ms', 'elapsed_ms']) {
    const ms = numberOf(step[key]);
    if (ms != null) return ms / 1000;
  }
  return null;
}

/** Extracts a canonical card-NNN from a subagent prompt (prefers explicit "Card: card-NNN").
 *  Returns null when zero or multiple ambiguous cards appear. */
function extractCardId(prompt) {
  if (typeof prompt !== 'string' || !prompt) return null;
  const explicit = /\bCard\s*:\s*card-(\d+)\b/i.exec(prompt);
  if (explicit) return 'card-' + explicit[1].padStart(3, '0');
  const seen = new Set();
  const re = /\bcard-(\d+)\b/gi;
  let m;
  while ((m = re.exec(prompt)) !== null) {
    seen.add('card-' + m[1].padStart(3, '0'));
  }
  return seen.size === 1 ? [...seen][0] : null;
}

function recordFromTranscript(transcriptPath, ledgerFile, conversationId, opts) {
  // Fast-path: incremental byte-offset scan via native forma-core index transcript.
  // Skips loading full transcript + ledger when no new invoke_subagent steps arrived.
  const root = (opts && opts.root) || rootFromLedgerFile(ledgerFile);
  const nativeSummary = tryNativeIndexTranscript(transcriptPath, ledgerFile, root);
  if (nativeSummary && nativeSummary.subagents_found === 0) {
    return { skipped: true, via: 'native', summary: nativeSummary };
  }

  const content = fs.readFileSync(transcriptPath, 'utf8');
  const lines = content.trim().split('\n').filter(Boolean);

  // Read the already recorded steps
  const seenKeys = new Set();
  if (fs.existsSync(ledgerFile)) {
    const existing = fs.readFileSync(ledgerFile, 'utf8').trim().split('\n').filter(Boolean);
    for (const line of existing) {
      try {
        const obj = JSON.parse(line);
        seenKeys.add(`${obj.conversationId || ''}:${obj.step_index}`);
      } catch {}
    }
  }

  const newRecords = [];

  for (let i = 0; i < lines.length; i++) {
    try {
      const step = JSON.parse(lines[i]);

      // Of interest: invoke_subagent calls, or model answers carrying token metrics
      let hasSubagent = false;
      let subagentCall = null;

      if (step.tool_calls && Array.isArray(step.tool_calls)) {
        for (const tc of step.tool_calls) {
          if (tc.name === 'invoke_subagent') {
            hasSubagent = true;
            subagentCall = tc;
            break;
          }
        }
      }

      if (hasSubagent) {
        let subConvId = null;
        for (let j = i + 1; j < Math.min(lines.length, i + 5); j++) {
          try {
            const nextStep = JSON.parse(lines[j]);
            if (nextStep.content && typeof nextStep.content === 'string') {
              const m = nextStep.content.match(/"conversationId":\s*"([a-f0-9-]+)"/);
              if (m) { subConvId = m[1]; break; }
            }
          } catch {}
        }
        if (!subConvId) continue; // no successfully spawned subagent - no record

        const key = `${subConvId}:${step.step_index}`;
        if (seenKeys.has(key)) continue;

        // Parent step metrics belong to the caller turn, not the subagent's full run;
        // leave token/duration counters null so ledger-parity.cjs reconciles against card-subagent-spend.cjs.
        const record = {
          timestamp: step.created_at || new Date().toISOString(),
          conversationId: subConvId,
          step_index: step.step_index,
          type: step.type,
          engine: 'gemini',
          card: extractCardId(subagentCall && subagentCall.args ? subagentCall.args.Prompt : null),
          input_tokens: null,
          cache_read_tokens: null,
          output_tokens: null,
          provider: providerOf(step),
          model: modelOf(step),
          duration_s: null,
          subagentCall: subagentCall ? {
            name: subagentCall.args?.TypeName || subagentCall.args?.Role,
            role: subagentCall.args?.Role,
            promptSnippet: (subagentCall.args?.Prompt || '').slice(0, 200),
          } : null,
        };

        newRecords.push(JSON.stringify(record));
        seenKeys.add(key);
      }
    } catch {}
  }

  if (newRecords.length > 0) {
    fs.appendFileSync(ledgerFile, newRecords.join('\n') + '\n', 'utf8');
  }
}

module.exports = { recordFromTranscript, extractCardId, findNativeBinary, tryNativeIndexTranscript };
