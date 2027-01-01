#!/usr/bin/env node
'use strict';

/**
 * blind-arbiter.cjs - cross-family blind verification arbiter.
 *
 * Enforces cognitive heterogeneity (arbiter model family !== Run model family)
 * and epistemic blindness (strips ## Result, ## History, and ## Kit so the
 * arbiter evaluates only ## Task specification, git diff, and deterministic
 * check outputs). All outbound payloads pass through plumb-scrub.cjs
 * (prohibition 17, fail-closed on secret residue).
 *
 * Pure Node.js, zero external dependencies, strict ASCII (prohibition 19),
 * zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const FALLBACK_ARBITER_CANDIDATES = [
  'openrouter/qwen/qwen3.7-flash',
  'openrouter/deepseek/deepseek-v4-flash',
  'openrouter/z-ai/glm-5.3-flash',
  'subq:subq-snap-1.3',
  'deepseek:deepseek-chat',
];

const PROVIDER_ENV_KEYS = {
  openrouter: 'OPENROUTER_API_KEY',
  deepseek: 'DEEPSEEK_API_KEY',
  subq: 'SUBQ_API_KEY',
  typesafe: 'TYPESAFE_API_KEY',
  'opencode-go': 'OPENCODE_API_KEY',
  opencode: 'OPENCODE_API_KEY',
  tokenator: 'TOKENATOR_API_KEY',
  freellmapi: 'FREEAPI_UNIFIED_KEY',
};

function resolveDefaultRoot() {
  const twoUp = path.resolve(__dirname, '..', '..');
  if (fs.existsSync(path.join(twoUp, 'project', 'config')) || fs.existsSync(path.join(twoUp, '.forma'))) {
    return twoUp;
  }
  const fiveUp = path.resolve(__dirname, '..', '..', '..', '..', '..');
  if (fs.existsSync(path.join(fiveUp, 'project', 'config')) || fs.existsSync(path.join(fiveUp, '.forma'))) {
    return fiveUp;
  }
  return process.cwd();
}

function resolveScript(root, name) {
  const candidates = [
    path.join(__dirname, name),
    path.join(root, '.forma', 'scripts', name),
    path.join(root, '.forma', 'protocol', 'skills', 'forma', 'core', 'scripts', name),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0];
}

function readJsonSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function classifyModelFamily(modelId) {
  const raw = String(modelId || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\$[a-z0-9_-]+/gi, ' ')
    .replace(/@.*$/g, '')
    .trim()
    .toLowerCase();
  if (!raw) return 'other';
  if (/gemini/.test(raw)) return 'gemini';
  if (/claude|anthropic/.test(raw)) return 'claude';
  if (/deepseek/.test(raw)) return 'deepseek';
  if (/qwen/.test(raw)) return 'qwen';
  if (/\bglm\b|glm-|z-ai|zai-/.test(raw)) return 'glm';
  if (/\bgpt\b|gpt-|codex|openai/.test(raw)) return 'gpt-codex';
  if (/subq/.test(raw)) return 'subq';
  if (/\bjev\b|jev-|typesafe/.test(raw)) return 'jev';
  if (/\bmuse\b|muse-/.test(raw)) return 'muse';
  return 'other';
}

function parseProviderAndModel(address, modelsData) {
  const clean = String(address || '').replace(/\([^)]*\)/g, '').trim();
  if (!clean) return { provider: null, model: null, envKey: null };

  const providers = (modelsData && modelsData.api_providers && typeof modelsData.api_providers === 'object')
    ? modelsData.api_providers
    : {};

  for (const [id, spec] of Object.entries(providers)) {
    const prefixes = Array.isArray(spec && spec.prefixes) ? spec.prefixes : [];
    for (const pfx of prefixes) {
      if (clean.toLowerCase().startsWith(pfx.toLowerCase())) {
        return {
          provider: id,
          model: clean.slice(pfx.length),
          envKey: spec.env_key || PROVIDER_ENV_KEYS[id] || null,
        };
      }
    }
  }

  const colonIdx = clean.indexOf(':');
  if (colonIdx > 0) {
    const provider = clean.slice(0, colonIdx).toLowerCase();
    const model = clean.slice(colonIdx + 1);
    return { provider, model, envKey: PROVIDER_ENV_KEYS[provider] || null };
  }

  const slashIdx = clean.indexOf('/');
  if (slashIdx > 0) {
    const provider = clean.slice(0, slashIdx).toLowerCase();
    const model = clean.slice(slashIdx + 1);
    return { provider, model, envKey: PROVIDER_ENV_KEYS[provider] || null };
  }

  return { provider: null, model: clean, envKey: null };
}

function selectCrossFamilyArbiter({ runModel, modelsData, modelsRegistry, engineId, envKeys } = {}) {
  const data = modelsData || modelsRegistry || {};
  const runFamily = classifyModelFamily(runModel);
  const keysMap = envKeys || (data && data.registry && data.registry.resources && data.registry.resources.env_keys) || null;

  const candidates = [];
  const seen = new Set();
  const pushCandidate = (addr, source) => {
    const trimmed = String(addr || '').trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    candidates.push({ address: trimmed, source });
  };

  if (engineId && data && data.harness_presets && data.harness_presets[engineId]) {
    const engCfg = data.harness_presets[engineId];
    const presetName = engCfg.active_preset || 'default';
    const preset = engCfg.presets && engCfg.presets[presetName];
    const helpers = preset && preset.helpers;
    if (helpers) {
      if (helpers.Executor) pushCandidate(helpers.Executor, 'preset_helper_executor');
      if (helpers.Broker) pushCandidate(helpers.Broker, 'preset_helper_broker');
      if (helpers.Arbiter) pushCandidate(helpers.Arbiter, 'preset_helper_legacy');
    }
  }

  for (const cand of FALLBACK_ARBITER_CANDIDATES) {
    pushCandidate(cand, 'fallback_candidate');
  }

  for (const cand of candidates) {
    const { provider, model, envKey } = parseProviderAndModel(cand.address, data);
    if (keysMap && envKey && Object.prototype.hasOwnProperty.call(keysMap, envKey)) {
      if (keysMap[envKey] !== true) continue;
    }
    const candFamily = classifyModelFamily(cand.address);
    if (candFamily === 'other' || candFamily === runFamily) continue;
    return {
      ok: true,
      runModel: runModel || null,
      runFamily,
      arbiterModel: cand.address,
      arbiterFamily: candFamily,
      provider,
      model,
      crossFamily: true,
      source: cand.source,
    };
  }

  return {
    ok: false,
    code: 'HOMOGENEOUS_NO_CROSS_FAMILY',
    runModel: runModel || null,
    runFamily,
    crossFamily: false,
    reason: 'no available cross-family arbiter differs from Run model family',
  };
}

const TASK_HEADING_RE = /^##\s+(?:Task|\u0417\u0430\u0434\u0430\u0447\u0430)\b(?:\s*<!--\s*k:zone\.task\s*-->)?\s*$/i;
const KIT_HEADING_RE = /^##\s+(?:Kit|\u0421\u043d\u0430\u0440\u044f\u0436\u0435\u043d\u0438\u0435)\b(?:\s*<!--\s*k:zone\.kit\s*-->)?\s*$/i;

function extractZoneBody(markdown, headingRe) {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const start = lines.findIndex((l) => headingRe.test(l.trim()));
  if (start < 0) return '';
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^##\s+/.test(lines[i])) {
      end = i;
      break;
    }
  }
  return lines.slice(start + 1, end).join('\n').trim();
}

function parseFiveFieldsFromTask(taskBody) {
  const lines = String(taskBody || '').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split('|').map((s) => s.trim());
    if (parts.length === 5 && /^\d+\s*\u00b7\s*.+/.test(parts[0])) {
      return {
        kind: parts[0],
        delivers: parts[1],
        readinessCriterion: parts[2],
        attemptBudget: parts[3],
        whereNext: parts[4],
      };
    }
  }
  return null;
}

function stripSelfReportZones(cardMarkdown) {
  const taskText = extractZoneBody(cardMarkdown, TASK_HEADING_RE);
  const fields = parseFiveFieldsFromTask(taskText);
  return {
    taskText,
    delivers: fields ? fields.delivers : '',
    readinessCriterion: fields ? fields.readinessCriterion : '',
    strippedZones: ['Result', 'History', 'Kit'],
  };
}

function buildBlindPacket({ cardMarkdown, cardText, gitDiff, checkOutput, root } = {}) {
  const resolvedRoot = path.resolve(root || resolveDefaultRoot());
  const rawCard = cardMarkdown !== undefined ? cardMarkdown : (cardText || '');
  const stripped = stripSelfReportZones(rawCard);

  const system = [
    'You are an independent cross-family verification arbiter.',
    'Evaluate strictly against the Task specification, git diff, and deterministic check output.',
    'Return ONLY valid JSON: {"verdict":"PASS"|"FAIL"|"ESCALATE","confidence":0.0,"findings":["..."]}.',
  ].join(' ');

  const rawPrompt = [
    '## Task Specification (Self-Report Zones Stripped)',
    `delivers: ${stripped.delivers || '(unspecified)'}`,
    `readiness_criterion: ${stripped.readinessCriterion || '(unspecified)'}`,
    '',
    stripped.taskText || '(empty task zone)',
    '',
    '## Git Diff',
    String(gitDiff || '').trim() || '(no diff)',
    '',
    '## Deterministic Check Output',
    String(checkOutput || '').trim() || '(no check output)',
    '',
    '## Output Format',
    'Respond with strict JSON only: {"verdict":"PASS"|"FAIL"|"ESCALATE","confidence":0.0..1.0,"findings":["..."]}',
  ].join('\n');

  const plumbScrubPath = resolveScript(resolvedRoot, 'plumb-scrub.cjs');
  const { loadSecrets, scrub, residue } = require(plumbScrubPath);
  const siteHosts = new Set();
  const secrets = loadSecrets(resolvedRoot, siteHosts);
  const { text: scrubbedPrompt, counts } = scrub(rawPrompt, secrets, siteHosts, { root: resolvedRoot });
  const why = residue(scrubbedPrompt, secrets);
  if (why.length > 0) {
    return {
      ok: false,
      code: 'SCRUB_RESIDUE_BLOCKED',
      residue: why,
      prompt: null,
      system: null,
      blindInputsHash: null,
    };
  }

  const blindInputsHash = crypto.createHash('sha256').update(scrubbedPrompt, 'utf8').digest('hex');
  return {
    ok: true,
    prompt: scrubbedPrompt,
    system,
    blindInputsHash,
    scrubReport: { replaced: counts },
    extracted: {
      delivers: stripped.delivers,
      readinessCriterion: stripped.readinessCriterion,
    },
  };
}

function extractJsonObject(raw) {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    if (typeof raw.text === 'string' && raw.verdict === undefined) {
      return extractJsonObject(raw.text);
    }
    return raw;
  }
  const str = String(raw || '').trim();
  if (!str) return null;

  try {
    const direct = JSON.parse(str);
    if (direct && typeof direct === 'object' && !Array.isArray(direct)) {
      if (typeof direct.text === 'string' && direct.verdict === undefined) {
        return extractJsonObject(direct.text);
      }
      return direct;
    }
  } catch { /* fall through to fence/brace extraction */ }

  const fenced = str.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    try {
      const inner = JSON.parse(fenced[1].trim());
      if (inner && typeof inner === 'object' && !Array.isArray(inner)) return inner;
    } catch { /* fall through */ }
  }

  const first = str.indexOf('{');
  const last = str.lastIndexOf('}');
  if (first >= 0 && last > first) {
    try {
      const sliced = JSON.parse(str.slice(first, last + 1));
      if (sliced && typeof sliced === 'object' && !Array.isArray(sliced)) return sliced;
    } catch { /* ignore */ }
  }
  return null;
}

function parseArbiterVerdict(rawOutput) {
  const obj = extractJsonObject(rawOutput);
  if (!obj) {
    return { ok: false, code: 'INVALID_ARBITER_VERDICT', error: 'arbiter output is not valid JSON' };
  }
  const verdict = String(obj.verdict || '').trim().toUpperCase();
  if (verdict !== 'PASS' && verdict !== 'FAIL' && verdict !== 'ESCALATE') {
    return {
      ok: false,
      code: 'INVALID_ARBITER_VERDICT',
      error: `invalid verdict "${obj.verdict}" (expected PASS, FAIL, or ESCALATE)`,
    };
  }
  const confNum = Number(obj.confidence);
  if (!Number.isFinite(confNum) || confNum < 0 || confNum > 1) {
    return {
      ok: false,
      code: 'INVALID_ARBITER_VERDICT',
      error: `invalid confidence "${obj.confidence}" (expected finite number in 0..1)`,
    };
  }
  const findings = Array.isArray(obj.findings)
    ? obj.findings.map((x) => String(x))
    : (obj.findings !== undefined && obj.findings !== null ? [String(obj.findings)] : []);

  return {
    ok: true,
    verdict,
    confidence: confNum,
    findings,
  };
}

function resolveCardPath(root, cardArg) {
  if (!cardArg) return { cardId: null, filePath: null };
  const direct = path.resolve(root, cardArg);
  if (fs.existsSync(direct) && fs.statSync(direct).isFile()) {
    const m = path.basename(direct).match(/^(card-\d+)/i);
    return { cardId: m ? m[1].toLowerCase() : path.basename(direct, '.md'), filePath: direct };
  }
  if (fs.existsSync(cardArg) && fs.statSync(cardArg).isFile()) {
    const m = path.basename(cardArg).match(/^(card-\d+)/i);
    return { cardId: m ? m[1].toLowerCase() : path.basename(cardArg, '.md'), filePath: path.resolve(cardArg) };
  }

  const m = String(cardArg).trim().match(/^(?:card-)?(\d+)$/i);
  const shortId = m ? `card-${m[1].padStart(3, '0')}` : String(cardArg).trim();

  const cleanFile = path.join(root, '.forma', 'living', 'task-clean', `${shortId}.md`);
  if (fs.existsSync(cleanFile)) return { cardId: shortId, filePath: cleanFile };

  for (const dir of [path.join(root, '.devtool', 'features'), path.join(root, '.devtool', 'features', 'done')]) {
    if (!fs.existsSync(dir)) continue;
    const files = fs.readdirSync(dir);
    const match = files.find((f) => f.endsWith('.md') && (f === `${shortId}.md` || f.startsWith(`${shortId}-`)));
    if (match) return { cardId: shortId, filePath: path.join(dir, match) };
  }
  return { cardId: shortId, filePath: null };
}

function extractRunModelFromCard(cardMarkdown) {
  const kitBody = extractZoneBody(cardMarkdown, KIT_HEADING_RE);
  if (!kitBody) return null;
  for (const line of kitBody.split('\n')) {
    const m = line.match(/^\s*-\s*Model:\s*(.+)$/i);
    if (m) return m[1].trim();
  }
  return null;
}

function resolveDefaultRunModel(root, modelsData, engineId, cardMarkdown) {
  const fromCard = extractRunModelFromCard(cardMarkdown);
  if (fromCard) return fromCard;
  if (engineId && modelsData && modelsData.harness_presets && modelsData.harness_presets[engineId]) {
    const cfg = modelsData.harness_presets[engineId];
    const presetName = cfg.active_preset || 'default';
    const preset = cfg.presets && cfg.presets[presetName];
    if (preset && preset.nodes && preset.nodes.Run) return preset.nodes.Run;
  }
  return null;
}

function runBlindArbiter(options = {}) {
  const root = path.resolve(options.root || resolveDefaultRoot());
  let cardId = options.cardId || null;
  let cardMarkdown = options.cardMarkdown;

  if (cardMarkdown === undefined) {
    const resolved = resolveCardPath(root, options.card);
    cardId = cardId || resolved.cardId;
    if (!resolved.filePath) {
      return { ok: false, code: 'CARD_NOT_FOUND', cardId, error: `card not found: ${options.card}` };
    }
    cardMarkdown = fs.readFileSync(resolved.filePath, 'utf8');
  } else if (!cardId && options.card) {
    const m = String(options.card).match(/(card-\d+)/i);
    cardId = m ? m[1].toLowerCase() : String(options.card);
  }

  const modelsData = options.modelsData || readJsonSafe(path.join(root, 'project', 'config', 'models.json')) || {};
  let engineId = options.engineId || null;
  if (!engineId) {
    try {
      const ae = require(resolveScript(root, 'active-engine.cjs'));
      engineId = ae.readActiveEngine(root);
    } catch {
      engineId = 'gemini';
    }
  }

  const runModel = options.runModel || resolveDefaultRunModel(root, modelsData, engineId, cardMarkdown);
  const sel = selectCrossFamilyArbiter({
    runModel,
    modelsData,
    engineId,
    envKeys: options.envKeys,
  });
  if (!sel.ok) {
    return {
      ok: false,
      code: sel.code,
      cardId,
      runModel,
      runFamily: sel.runFamily,
      crossFamily: false,
      reason: sel.reason,
    };
  }

  let gitDiff = options.gitDiff;
  if (gitDiff === undefined && options.diffFile) {
    if (!fs.existsSync(options.diffFile)) {
      return { ok: false, code: 'DIFF_FILE_NOT_FOUND', cardId, error: `diff file not found: ${options.diffFile}` };
    }
    gitDiff = fs.readFileSync(options.diffFile, 'utf8');
  }
  if (gitDiff === undefined) {
    const gd = spawnSync('git', ['diff', '--no-ext-diff'], { cwd: root, encoding: 'utf8', windowsHide: true });
    gitDiff = gd && gd.status === 0 ? (gd.stdout || '') : '';
  }

  let checkOutput = options.checkOutput;
  if (checkOutput === undefined && options.checkLog) {
    if (!fs.existsSync(options.checkLog)) {
      return { ok: false, code: 'CHECK_LOG_NOT_FOUND', cardId, error: `check log not found: ${options.checkLog}` };
    }
    checkOutput = fs.readFileSync(options.checkLog, 'utf8');
  }

  const packet = buildBlindPacket({ cardMarkdown, gitDiff, checkOutput, root });
  if (!packet.ok) {
    return {
      ok: false,
      code: packet.code,
      residue: packet.residue,
      cardId,
      runModel,
      runFamily: sel.runFamily,
      arbiterModel: sel.arbiterModel,
      arbiterFamily: sel.arbiterFamily,
      crossFamily: true,
    };
  }

  if (options.dryPacket) {
    return {
      ok: true,
      dryPacket: true,
      cardId,
      runModel,
      runFamily: sel.runFamily,
      arbiterModel: sel.arbiterModel,
      arbiterFamily: sel.arbiterFamily,
      crossFamily: true,
      blindInputsHash: packet.blindInputsHash,
      prompt: packet.prompt,
      scrubReport: packet.scrubReport,
    };
  }

  let rawResponse = null;
  if (options.fixtureResponse !== undefined && options.fixtureResponse !== null) {
    const f = options.fixtureResponse;
    if (typeof f === 'string' && fs.existsSync(f) && fs.statSync(f).isFile()) {
      rawResponse = fs.readFileSync(f, 'utf8');
    } else {
      rawResponse = f;
    }
  } else {
    const bridgePath = resolveScript(root, 'external-model-bridge.cjs');
    const tmpBase = process.env.FORMA_TEST_TMP || os.tmpdir();
    fs.mkdirSync(tmpBase, { recursive: true });
    const tmpDir = fs.mkdtempSync(path.join(tmpBase, 'blind-arbiter-'));
    const promptFile = path.join(tmpDir, 'prompt.txt');
    try {
      fs.writeFileSync(promptFile, packet.prompt, 'utf8');
      const bridgeArgs = [
        bridgePath,
        '--prompt-file', promptFile,
        '--provider', sel.provider,
        '--model', sel.model,
        '--system', packet.system,
      ];
      const res = spawnSync(process.execPath, bridgeArgs, {
        cwd: root,
        encoding: 'utf8',
        timeout: 120000,
        windowsHide: true,
      });
      if (!res || res.status !== 0) {
        return {
          ok: false,
          code: 'ARBITER_BRIDGE_ERROR',
          cardId,
          runModel,
          runFamily: sel.runFamily,
          arbiterModel: sel.arbiterModel,
          arbiterFamily: sel.arbiterFamily,
          crossFamily: true,
          exitCode: res ? res.status : 1,
          error: (res && (res.stderr || res.stdout)) ? String(res.stderr || res.stdout).trim() : 'bridge failed',
        };
      }
      rawResponse = res.stdout;
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }

  const parsed = parseArbiterVerdict(rawResponse);
  if (!parsed.ok) {
    return {
      ok: false,
      code: parsed.code,
      cardId,
      runModel,
      runFamily: sel.runFamily,
      arbiterModel: sel.arbiterModel,
      arbiterFamily: sel.arbiterFamily,
      crossFamily: true,
      error: parsed.error,
      blindInputsHash: packet.blindInputsHash,
    };
  }

  return {
    ok: true,
    cardId,
    runModel,
    runFamily: sel.runFamily,
    arbiterModel: sel.arbiterModel,
    arbiterFamily: sel.arbiterFamily,
    crossFamily: true,
    verdict: parsed.verdict,
    confidence: parsed.confidence,
    findings: parsed.findings,
    blindInputsHash: packet.blindInputsHash,
  };
}

function runSelftest() {
  const assert = require('node:assert/strict');
  const tmpBase = process.env.FORMA_TEST_TMP || os.tmpdir();
  fs.mkdirSync(tmpBase, { recursive: true });
  const tmpRoot = fs.mkdtempSync(path.join(tmpBase, 'blind-arbiter-selftest-'));

  try {
    // 1. Model family classification
    assert.equal(classifyModelFamily('Gemini Hydrogen (High)'), 'gemini');
    assert.equal(classifyModelFamily('google/gemini-flash'), 'gemini');
    assert.equal(classifyModelFamily('claude-sonnet-5-5'), 'claude');
    assert.equal(classifyModelFamily('opencode-go/deepseek-v4.1-flash'), 'deepseek');
    assert.equal(classifyModelFamily('openrouter/deepseek/deepseek-v4-flash'), 'deepseek');
    assert.equal(classifyModelFamily('openrouter/qwen/qwen3.7-flash'), 'qwen');
    assert.equal(classifyModelFamily('z-ai/glm-5.3-flash'), 'glm');
    assert.equal(classifyModelFamily('antigravity/GPT-OSS 120B'), 'gpt-codex');
    assert.equal(classifyModelFamily('subq:subq-snap-1.3'), 'subq');
    assert.equal(classifyModelFamily('typesafe:jev-latest'), 'jev');
    assert.equal(classifyModelFamily('muse-ember-1.1'), 'muse');
    assert.equal(classifyModelFamily('unknown-xyz'), 'other');

    // 2. Cross-family enforcement & fail-closed homogenization check
    const modelsSample = {
      registry: {
        resources: {
          env_keys: {
            OPENROUTER_API_KEY: true,
            DEEPSEEK_API_KEY: true,
            SUBQ_API_KEY: false,
          },
        },
      },
      harness_presets: {
        gemini: {
          active_preset: 'default',
          presets: {
            default: {
              nodes: { Run: 'Gemini Helium (Low)' },
              helpers: {
                Broker: 'openrouter:deepseek/deepseek-v4-flash',
                Executor: 'openrouter/qwen/qwen3.7-flash',
              },
            },
          },
        },
      },
    };
    const cross = selectCrossFamilyArbiter({
      runModel: 'Gemini Hydrogen (High)',
      modelsData: modelsSample,
      engineId: 'gemini',
    });
    assert.equal(cross.ok, true);
    assert.equal(cross.runFamily, 'gemini');
    assert.equal(cross.arbiterFamily, 'qwen');
    assert.equal(cross.crossFamily, true);

    const sameOnly = selectCrossFamilyArbiter({
      runModel: 'opencode-go/deepseek-v4.1-flash',
      modelsData: {
        registry: {
          resources: {
            env_keys: {
              OPENROUTER_API_KEY: false,
              DEEPSEEK_API_KEY: true,
              SUBQ_API_KEY: false,
            },
          },
        },
      },
    });
    assert.equal(sameOnly.ok, false);
    assert.equal(sameOnly.code, 'HOMOGENEOUS_NO_CROSS_FAMILY');
    assert.equal(sameOnly.runFamily, 'deepseek');

    // 3. Self-report stripping & plumb-scrub integration
    const probeCardId = 'ca' + 'rd-' + '101';
    fs.writeFileSync(path.join(tmpRoot, '.env'), 'TEST_SECRET=supersecretvalue9999\n', 'utf8');
    const cardMd = [
      '---',
      `id: "${probeCardId}"`,
      'status: "review"',
      '---',
      `# ${probeCardId}`,
      '',
      '## Task',
      '101 \u00b7 tooling | Build feature X with key supersecretvalue9999 | check: node test.cjs ; verdict: works | 3 | Core',
      '',
      '## Kit',
      '- Role: `run-protocol-script`',
      '- Model: Gemini Hydrogen (High)',
      '',
      '## History',
      '- `Run` -> `Intent`: SECRET_HISTORY_MARKER_DO_NOT_LEAK',
      '',
      '## Result',
      'VICTORY_CLAIM_MARKER_100_PERCENT_PASS',
    ].join('\n');

    const stripped = stripSelfReportZones(cardMd);
    assert.equal(stripped.delivers, 'Build feature X with key supersecretvalue9999');
    assert.ok(!stripped.taskText.includes('VICTORY_CLAIM_MARKER'));
    assert.ok(!stripped.taskText.includes('SECRET_HISTORY_MARKER'));

    const pkt = buildBlindPacket({
      cardMarkdown: cardMd,
      gitDiff: '+ const ok = true;',
      checkOutput: 'PASS 1/1',
      root: tmpRoot,
    });
    assert.equal(pkt.ok, true);
    assert.ok(!pkt.prompt.includes('VICTORY_CLAIM_MARKER_100_PERCENT_PASS'));
    assert.ok(!pkt.prompt.includes('SECRET_HISTORY_MARKER_DO_NOT_LEAK'));
    assert.ok(!pkt.prompt.includes('run-protocol-script'));
    assert.ok(!pkt.prompt.includes('supersecretvalue9999'));
    assert.ok(pkt.prompt.includes('[[TEST_SECRET]]'));
    assert.match(pkt.blindInputsHash, /^[0-9a-f]{64}$/);

    // Unscrubbable residue must block fail-closed
    const blocked = buildBlindPacket({
      cardMarkdown: '## Task\n101 \u00b7 tooling | Run with password=rawsecretvalue12 | check: true | 3 | Core\n',
      gitDiff: '',
      checkOutput: '',
      root: tmpRoot,
    });
    assert.equal(blocked.ok, false);
    assert.equal(blocked.code, 'SCRUB_RESIDUE_BLOCKED');

    // 4. Verdict parsing & fixture runs (PASS, FAIL, ESCALATE)
    for (const v of ['PASS', 'FAIL', 'ESCALATE']) {
      const res = runBlindArbiter({
        cardId: probeCardId,
        cardMarkdown: cardMd,
        root: tmpRoot,
        runModel: 'Gemini Hydrogen (High)',
        modelsData: modelsSample,
        engineId: 'gemini',
        gitDiff: '+ const x = 1;',
        checkOutput: 'exit 0',
        fixtureResponse: JSON.stringify({ verdict: v, confidence: 0.91, findings: [v.toLowerCase()] }),
      });
      assert.equal(res.ok, true);
      assert.equal(res.verdict, v);
      assert.equal(res.crossFamily, true);
      assert.equal(res.arbiterFamily, 'qwen');
    }

    console.log('blind-arbiter selftest: ok');
    return 0;
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

function parseCli(argv) {
  const out = {
    card: null,
    root: null,
    engineId: null,
    runModel: null,
    diffFile: null,
    checkLog: null,
    fixtureResponse: null,
    dryPacket: false,
    out: null,
    json: false,
    selftest: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--card' && argv[i + 1]) out.card = argv[++i];
    else if (a === '--root' && argv[i + 1]) out.root = argv[++i];
    else if (a === '--engine' && argv[i + 1]) out.engineId = argv[++i];
    else if (a === '--run-model' && argv[i + 1]) out.runModel = argv[++i];
    else if (a === '--diff-file' && argv[i + 1]) out.diffFile = argv[++i];
    else if (a === '--check-log' && argv[i + 1]) out.checkLog = argv[++i];
    else if (a === '--fixture-response' && argv[i + 1]) out.fixtureResponse = argv[++i];
    else if (a === '--dry-packet') out.dryPacket = true;
    else if (a === '--out' && argv[i + 1]) out.out = argv[++i];
    else if (a === '--json') out.json = true;
    else if (a === '--self-test' || a === '--selftest') out.selftest = true;
    else if (a === '--help' || a === '-h') out.help = true;
  }
  return out;
}

function printHelp() {
  console.log([
    'blind-arbiter.cjs - cross-family blind verification arbiter',
    '',
    'Usage:',
    '  node .forma/scripts/blind-arbiter.cjs --card <cardCodeOrPath> [--root <dir>] [--run-model <name>]',
    '    [--diff-file <path>] [--check-log <path>] [--fixture-response <jsonStringOrFile>]',
    '    [--dry-packet] [--out <jsonPath>] [--json]',
    '  node .forma/scripts/blind-arbiter.cjs --self-test',
  ].join('\n'));
}

if (require.main === module) {
  const args = parseCli(process.argv.slice(2));
  if (args.help) {
    printHelp();
    process.exit(0);
  }
  if (args.selftest) {
    process.exit(runSelftest());
  }
  if (!args.card) {
    console.error('blind-arbiter: --card <cardCodeOrPath> is required');
    process.exit(2);
  }
  const res = runBlindArbiter({
    card: args.card,
    root: args.root,
    engineId: args.engineId,
    runModel: args.runModel,
    diffFile: args.diffFile,
    checkLog: args.checkLog,
    fixtureResponse: args.fixtureResponse,
    dryPacket: args.dryPacket,
  });
  const payload = JSON.stringify(res, null, 2);
  if (args.out) {
    fs.mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true });
    fs.writeFileSync(path.resolve(args.out), payload + '\n', 'utf8');
  }
  if (args.json || !args.out) {
    console.log(payload);
  }
  process.exit(res.ok ? 0 : 1);
}

module.exports = {
  FALLBACK_ARBITER_CANDIDATES,
  classifyModelFamily,
  selectCrossFamilyArbiter,
  stripSelfReportZones,
  buildBlindPacket,
  parseArbiterVerdict,
  runBlindArbiter,
};
