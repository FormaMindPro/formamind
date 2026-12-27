'use strict';

// `Run` executes on a light/standard model by default (kit.md, "Kit of the task"; route-choice.md).
// A stronger model (tier `heavy` or `pro` in the Model: unit or in project/config/models.json) is an override,
// and it must have a reason: a line in `## History` written before the card is handed to `Run`, with the word
// "override". Without it the `## Kit` entry silently raises the model, and `Core` cannot verify the choice by fact.

const fs = require('fs');
const path = require('path');
const { cardFiles, createdDay, field, zone } = require('../../dashboard/lib/card.cjs');
const i18n = require('../../i18n/index.cjs');

const HEAVY_TIERS = new Set(['heavy', 'pro']);
const TIER_OVERRIDE_RE = /\btier\s*:\s*(heavy|pro)\b/i;
const OVERRIDE_LINE_RE = new RegExp(i18n.alt('hist.override'), 'i');
// Contract v2.0: only Epic 7 (`channels`, owner `Run`) executes through `Run`.
// Other epics (`Intent` solo in Epic 9, `Kit` in Epic 3, `Executor` in Epic 10, etc.) use their own node model.
const RUN_EPIC_RE = /^7\./;

function escapeRe(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Load heavy/pro model identifiers from project/config/models.json (fail-open when absent). */
function loadStrongerModels(root) {
  const out = [];
  const seen = new Set();
  const add = (label, raw) => {
    const token = String(raw || '').trim();
    if (token.length < 5) return;
    const key = token.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ label: String(label || token), re: new RegExp('(?:^|[^a-z0-9_.-])' + escapeRe(token) + '(?=$|[^a-z0-9_.-])', 'i') });
  };
  const file = path.join(root, 'project', 'config', 'models.json');
  if (!fs.existsSync(file)) return out;
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    const models = Array.isArray(data.models) ? data.models : [];
    for (const m of models) {
      if (!m || typeof m !== 'object') continue;
      const tier = String(m.tier || '').toLowerCase();
      if (!HEAVY_TIERS.has(tier)) continue;
      const addr = String(m.address || '').trim();
      if (addr) {
        add(addr, addr);
        const tail = addr.split(/[/:]/).pop();
        if (tail && tail !== addr) add(addr, tail);
      }
    }
  } catch {
    return [];
  }
  return out;
}

/** Extract the Model: unit line from ## Kit so Data:/Access: mentions never trigger false positives. */
function modelUnitLine(kitZone) {
  const text = String(kitZone || '');
  const m = text.match(/^\s*-\s*\*\*Model:\*\*.*$/mi) || text.match(/^\s*Model:.*$/mi);
  return m ? m[0] : '';
}

/** Strip fallback clause(s) (e.g. "fallback: model", "fallback `model`") so only the primary model is checked. */
function stripFallback(line) {
  return String(line || '').replace(/(?:[;,(]\s*|\s+)fallback(?:\s*[:=]\s*|\s+)[^;)]*/gi, (m) => (m[0] === '(' ? '(' : ''));
}

function detectStrongerModel(kitZone, strongerModels) {
  const rawLine = modelUnitLine(kitZone);
  if (!rawLine) return null;
  const line = stripFallback(rawLine);
  const tm = line.match(TIER_OVERRIDE_RE);
  if (tm) return 'tier: ' + tm[1].toLowerCase();
  for (const entry of strongerModels || []) {
    if (entry.re.test(line)) return entry.label;
  }
  return null;
}

function cardProblem(f, text, strongerModels) {
  const epic = String(field(text, 'epic') || '').trim();
  if (!RUN_EPIC_RE.test(epic)) return null;
  const kitZone = zone(text, 'kit');
  const model = detectStrongerModel(kitZone, strongerModels);
  if (!model) return null;
  const historyZone = zone(text, 'history');
  if (OVERRIDE_LINE_RE.test(historyZone)) return null;
  return i18n.message('board.run-model-override.no_override', { f, model }, 'ru');
}

function run({ root, since }) {
  const problems = [];
  const strongerModels = loadStrongerModels(root);
  for (const file of cardFiles(root, /^card-\d+.*\.md$/)) {
    const text = fs.readFileSync(file, 'utf8');
    if (createdDay(text) < since) continue;
    const p = cardProblem(path.basename(file), text, strongerModels);
    if (p) problems.push(p);
  }
  return problems;
}

module.exports = { id: 'run-model-override', since: 'run-model-override', run, loadStrongerModels, detectStrongerModel, stripFallback, cardProblem };
