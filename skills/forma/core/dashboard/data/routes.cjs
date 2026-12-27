'use strict';

/**
 * Pure v2.0 contours catalog and helpers derived from boards.json (contract_version 2.0).
 * Replaces legacy route-0..8 / over-1..4 parsing with the 10-epic stage:executor model:
 *   - 2 production contours: Intent (#9) and Run (#7)
 *   - 2 short gateways: Plumb (#8) and Kit (#3)
 *   - 6 trigger workshops: Broker (#1), Archivist (#2), Describer (#4), Core (#5), Spec (#6), Executor (#10)
 *
 * Strict ASCII (Prohibition 19), zero project traces (Prohibition 16).
 */

const path = require('path');
const { readJson } = require('../lib/fs.cjs');

const BOARDS_REL = '.forma/board/boards.json';

const DEFAULT_BOARDS_V2 = [
  { number: 1, code: 'analytics', owner: 'Broker', class: 'helper', lane_class: 'workshop', mono_function: 'only configures models, presets, and routing economics', stage_chain: ['spec:broker', 'kit:broker', 'run:broker', 'intent:intent', 'human:human', 'core:core'], approval_mode: 'human_required', exit_gate: 'model_registry_valid', triggers: ['project.start', 'human.invoke', 'model.failure', 'budget.anomaly', 'core.cycle_closed', 'harness.change', 'model.research'] },
  { number: 2, code: 'structure', owner: 'Archivist', class: 'helper', lane_class: 'workshop', mono_function: 'only collects and maintains project documentation', stage_chain: ['spec:archivist', 'kit:archivist', 'run:archivist', 'core:core'], approval_mode: 'core_auto_human_on_alert', exit_gate: 'archivist_auto_gate', triggers: ['cycle.volume_reached', 'goal.closed'] },
  { number: 3, code: 'protocol', owner: 'Kit', class: 'node', lane_class: 'gateway', mono_function: 'only creates and extends Run roles', stage_chain: ['spec:plumb', 'kit:kit', 'run:kit'], approval_mode: 'gateway_no_human', exit_gate: 'role_quality_gate', triggers: ['plumb.wave_misses', 'stack.new', 'card.return_kit'] },
  { number: 4, code: 'resources', owner: 'Describer', class: 'helper', lane_class: 'workshop', mono_function: 'only describes and indexes project assets', stage_chain: ['spec:cards', 'kit:describer', 'run:describer', 'core:core'], approval_mode: 'core_auto_human_on_alert', exit_gate: 'describer_auto_gate', triggers: ['assets.unindexed'] },
  { number: 5, code: 'balance', owner: 'Core', class: 'node', lane_class: 'workshop', mono_function: 'only audits cycle balance and systemic order', stage_chain: ['spec:core', 'kit:core', 'run:core', 'human:human', 'core:core'], approval_mode: 'human_on_verdict', exit_gate: 'core_cycle_verdict', triggers: ['cycle.volume_reached', 'cycle.accept', 'threshold.stop', 'repeat.diagnosis'] },
  { number: 6, code: 'discussion', owner: 'Spec', class: 'node', lane_class: 'workshop', mono_function: 'only slices goals into executable tasks and waves', stage_chain: ['intent:intent', 'spec:spec', 'kit:spec', 'run:spec', 'core:core'], approval_mode: 'core_only', exit_gate: 'spec_slice_ready', triggers: ['goal.opened', 'task.incoming', 'budget.exhausted'] },
  { number: 7, code: 'channels', owner: 'Run', class: 'node', lane_class: 'production', mono_function: 'only executes production work by card and kit', stage_chain: ['spec:spec/intent', 'kit:plumb/kit?', 'run:run', 'intent:intent', 'human:human', 'core:core'], approval_mode: 'human_on_accept', exit_gate: 'check_ready_green', triggers: ['plumb.matched', 'kit.role_ready'] },
  { number: 8, code: 'competencies', owner: 'Plumb', class: 'helper', lane_class: 'gateway', mono_function: 'only matches tasks to catalog roles', stage_chain: ['spec:spec/kit', 'kit:plumb', 'run:plumb'], approval_mode: 'gateway_no_human', exit_gate: 'plumb_reading_recorded', triggers: ['spec.sliced', 'intent.packaged', 'kit.role_created'] },
  { number: 9, code: 'results', owner: 'Intent', class: 'node', lane_class: 'production', mono_function: 'only runs solo production, umbrella checklists, and human decisions', stage_chain: ['intent:intent', 'spec:intent', 'kit:intent', 'run:intent', 'intent:intent', 'human:human', 'core:core'], approval_mode: 'human_required', exit_gate: 'human_confirmed', triggers: ['human.input', 'flag.needs_human', 'wave.ready_accept'] },
  { number: 10, code: 'template', owner: 'Executor', class: 'helper', lane_class: 'workshop', mono_function: 'only maintains project hygiene, config order, and template export', stage_chain: ['spec:core', 'kit:executor', 'run:executor', 'core:core'], approval_mode: 'core_only', exit_gate: 'hygiene_check_green', triggers: ['core.cycle_closed', 'hygiene.alert', 'template.export'] },
];

const CODE_TO_EPIC_NUM = {
  analytics: 1,
  structure: 2,
  protocol: 3,
  resources: 4,
  balance: 5,
  achievement: 5,
  discussion: 6,
  channels: 7,
  competencies: 8,
  segments: 8,
  results: 9,
  goals: 9,
  template: 10,
};

const CONTOUR_CLASS_ORDER = ['production_run', 'production_intent', 'gateway', 'workshop'];

const CONTOUR_CLASSES = {
  production_run: {
    id: 'production_run',
    laneClass: 'production',
    epics: [7],
    owners: ['Run'],
    label: 'Run #7 (Production)',
  },
  production_intent: {
    id: 'production_intent',
    laneClass: 'production',
    epics: [9],
    owners: ['Intent'],
    label: 'Intent #9 (Solo / Goals)',
  },
  gateway: {
    id: 'gateway',
    laneClass: 'gateway',
    epics: [8, 3],
    owners: ['Plumb', 'Kit'],
    label: 'Plumb / Kit #8,#3 (Gateways)',
  },
  workshop: {
    id: 'workshop',
    laneClass: 'workshop',
    epics: [1, 2, 4, 5, 6, 10],
    owners: ['Broker', 'Archivist', 'Describer', 'Core', 'Spec', 'Executor'],
    label: 'Workshops #1,#2,#4,#5,#6,#10',
  },
};

function epicNumFromString(epicStr) {
  const s = String(epicStr || '').trim();
  if (!s) return null;
  const numM = s.match(/^(\d+)(?:\.\d+)?(?:\.|$|\s)/);
  if (numM) {
    const n = Number(numM[1]);
    return n >= 1 && n <= 10 ? n : null;
  }
  const low = s.toLowerCase().replace(/^(?:goal-|lane-|epic-)/, '');
  if (Object.prototype.hasOwnProperty.call(CODE_TO_EPIC_NUM, low)) {
    return CODE_TO_EPIC_NUM[low];
  }
  return null;
}

function contourClassOf(epicNum) {
  const n = Number(epicNum);
  if (n === 7) return 'production_run';
  if (n === 9) return 'production_intent';
  if (n === 3 || n === 8) return 'gateway';
  if (n === 1 || n === 2 || n === 4 || n === 5 || n === 6 || n === 10) return 'workshop';
  return 'unassigned';
}

function laneClassOf(epicNum, boardDef) {
  if (boardDef && boardDef.lane_class) return boardDef.lane_class;
  const cls = contourClassOf(epicNum);
  if (cls === 'production_run' || cls === 'production_intent') return 'production';
  if (cls === 'gateway' || cls === 'workshop') return cls;
  return 'unassigned';
}

function contourIdOf(epicNum) {
  const n = Number(epicNum);
  return Number.isFinite(n) && n >= 1 && n <= 10 ? ('epic-' + n) : 'unassigned';
}

function contourLabelOf(epicNum, boardDef) {
  const n = Number(epicNum);
  if (!Number.isFinite(n) || n < 1 || n > 10) return 'unassigned';
  const def = boardDef || DEFAULT_BOARDS_V2.find((b) => b.number === n);
  if (!def) return '#' + n;
  return '#' + n + ' ' + def.owner + ' \u00b7 ' + def.code;
}

function loadBoardsConfig(projectRoot) {
  const root = projectRoot ? path.resolve(projectRoot) : process.cwd();
  const candidates = [];
  if (process.env.DASH_ROUTES_FILE) candidates.push(process.env.DASH_ROUTES_FILE);
  candidates.push(
    path.join(root, 'project', 'config', 'boards.json'),
    path.join(root, '.forma', 'board', 'boards.json'),
    path.join(root, '.forma', 'protocol', 'boards.json')
  );
  for (const fp of candidates) {
    const cfg = readJson(fp, null);
    if (cfg && typeof cfg === 'object' && Array.isArray(cfg.boards) && cfg.boards.length) {
      return {
        contract_version: cfg.contract_version || '2.0',
        stage_model: cfg.stage_model || 'stage:executor',
        universal_stages: Array.isArray(cfg.universal_stages) ? cfg.universal_stages : [],
        boards: cfg.boards,
        vectors: Array.isArray(cfg.vectors) ? cfg.vectors : [],
        _source: fp,
      };
    }
  }
  return {
    contract_version: '2.0',
    stage_model: 'stage:executor',
    universal_stages: ['intent', 'spec', 'kit', 'run', 'intent', 'human', 'core'],
    boards: DEFAULT_BOARDS_V2,
    vectors: [],
    _source: null,
  };
}

function readRoutesCatalog(projectRoot) {
  const cfg = loadBoardsConfig(projectRoot);
  const contours = (cfg.boards || []).map((b) => {
    const contourClass = contourClassOf(b.number);
    const stageChain = Array.isArray(b.stage_chain) ? b.stage_chain : [];
    return {
      code: 'epic-' + b.number,
      epicNum: b.number,
      name: b.code,
      owner: b.owner,
      class: b.class || 'node',
      laneClass: b.lane_class || laneClassOf(b.number, b),
      contourClass,
      label: contourLabelOf(b.number, b),
      chain: stageChain.join(' -> '),
      stageChain,
      approvalMode: b.approval_mode || 'core_only',
      exitGate: b.exit_gate || '',
      monoFunction: b.mono_function || '',
      triggers: Array.isArray(b.triggers) ? b.triggers : [],
      risks: [],
      where: b.mono_function ? [{ label: 'Scope', text: b.mono_function }] : [],
    };
  });
  const contourClasses = CONTOUR_CLASS_ORDER.map((id) => ({ ...CONTOUR_CLASSES[id] }));
  return {
    source: cfg._source ? (process.env.DASH_ROUTES_FILE ? cfg._source : BOARDS_REL) : BOARDS_REL,
    contractVersion: cfg.contract_version || '2.0',
    stageModel: cfg.stage_model || 'stage:executor',
    contours,
    contourClasses,
    routes: contours,
    overlays: [],
  };
}

module.exports = {
  DEFAULT_BOARDS_V2,
  CONTOUR_CLASSES,
  CONTOUR_CLASS_ORDER,
  epicNumFromString,
  contourClassOf,
  laneClassOf,
  contourIdOf,
  contourLabelOf,
  loadBoardsConfig,
  readRoutesCatalog,
};
