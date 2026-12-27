// The engine schema's manifest: blocks, link types, "file -> block" rules. Data only, no disk traversal.
// The block and link-type keys are English (the RU/EN captions live separately). A file belongs to exactly
// one block: the rules go in order, the first match wins. A file with no rule lands in the "unparsed" one.
// Links and composition are not drawn here - schema.cjs assembles them from the real files.
'use strict';

const LINK_TYPES = [
  { key: 'reads', ru: '\u0447\u0438\u0442\u0430\u0435\u0442', en: 'reads' },
  { key: 'writes', ru: '\u043f\u0438\u0448\u0435\u0442', en: 'writes' },
  { key: 'calls', ru: '\u0432\u044b\u0437\u044b\u0432\u0430\u0435\u0442', en: 'calls' },
  { key: 'registers', ru: '\u0440\u0435\u0433\u0438\u0441\u0442\u0440\u0438\u0440\u0443\u0435\u0442', en: 'registers' },
  { key: 'spawns', ru: '\u043f\u043e\u0440\u043e\u0436\u0434\u0430\u0435\u0442', en: 'spawns' },
];

const BLOCKS = [
  { key: 'rules', ru: '\u041f\u0440\u0430\u0432\u0438\u043b\u0430', en: 'Rules',
    descRu: '\u0417\u0430\u043a\u043e\u043d, \u0440\u0430\u0437\u0434\u0435\u043b \u0434\u0432\u0438\u0436\u043a\u0430, \u043f\u0440\u043e\u0444\u0438\u043b\u044c \u043f\u0440\u043e\u0435\u043a\u0442\u0430 \u0438 \u043f\u043e\u0440\u043e\u0433\u0438', descEn: 'The law, the engine section, the project profile and thresholds' },
  { key: 'nodes', ru: '\u0423\u0437\u043b\u044b \u0438 \u043c\u0430\u0440\u0448\u0440\u0443\u0442', en: 'Nodes and route',
    descRu: '\u0420\u043e\u043b\u0438 Intent, Spec, Kit, Run, Core, \u043f\u0440\u043e\u0444\u0438\u043b\u0438 Run, Plumb', descEn: 'Roles Intent, Spec, Kit, Run, Core, Run profiles, Plumb' },
  { key: 'board', ru: '\u0414\u043e\u0441\u043a\u0430', en: 'Board',
    descRu: '\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0438, \u043f\u0435\u0440\u0435\u0445\u043e\u0434\u044b, \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0438 \u0434\u043e\u0441\u043a\u0438', descEn: 'Cards, moves, board checks' },
  { key: 'economy', ru: '\u042d\u043a\u043e\u043d\u043e\u043c\u0438\u043a\u0430', en: 'Economy',
    descRu: '\u0416\u0443\u0440\u043d\u0430\u043b \u0432\u044b\u0437\u043e\u0432\u043e\u0432, \u0441\u0442\u0440\u043e\u043a\u0438 \u0440\u0430\u0441\u0445\u043e\u0434\u0430, \u0443\u0447\u0451\u0442 \u0438\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442\u043e\u0432', descEn: 'Call ledger, spend lines, tool log' },
  { key: 'checks', ru: '\u0421\u043a\u0440\u0438\u043f\u0442\u044b \u0438 \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0438', en: 'Scripts and checks',
    descRu: 'sync-engines, checks/, \u0432\u0435\u0441 \u0438\u043d\u0441\u0442\u0440\u0443\u043a\u0446\u0438\u0439', descEn: 'sync-engines, checks/, instruction weight' },
  { key: 'hooks', ru: '\u0425\u0443\u043a\u0438 \u0438 \u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043d\u0438\u044f', en: 'Hooks and permissions',
    descRu: 'settings.json, \u0445\u0443\u043a\u0438, \u0443\u0440\u043e\u0432\u043d\u0438 \u0434\u043e\u0441\u0442\u0443\u043f\u0430, \u0437\u0430\u0449\u0438\u0442\u0430 \u043e\u0442 \u0443\u0434\u0430\u043b\u0435\u043d\u0438\u044f', descEn: 'settings.json, hooks, access levels, delete-guard' },
  { key: 'knowledge', ru: '\u0417\u043d\u0430\u043d\u0438\u044f \u0438 \u0433\u0440\u0430\u0444\u044b', en: 'Knowledge and graphs',
    descRu: '\u0423\u043c\u0435\u043d\u0438\u044f, \u0440\u0443\u043a\u043e\u0432\u043e\u0434\u0441\u0442\u0432\u043e, \u0433\u0440\u0430\u0444\u044b, \u0440\u0435\u0441\u0443\u0440\u0441\u044b', descEn: 'Skills, manual, graphs, resources' },
  { key: 'dashboard', ru: '\u0414\u0430\u0448\u0431\u043e\u0440\u0434', en: 'Dashboard',
    descRu: '\u0421\u0431\u043e\u0440 \u0434\u0430\u043d\u043d\u044b\u0445, \u0441\u0442\u0440\u0430\u043d\u0438\u0446\u0430, \u043b\u043e\u043a\u0430\u043b\u0438', descEn: 'Data collection, page, locales' },
  { key: 'protocol', ru: '\u041f\u0440\u043e\u0442\u043e\u043a\u043e\u043b \u0438 \u0440\u0435\u043b\u0438\u0437', en: 'Protocol and release',
    descRu: '\u041a\u043b\u043e\u043d \u043f\u0440\u043e\u0442\u043e\u043a\u043e\u043b\u0430, \u043f\u0435\u0440\u0435\u043d\u043e\u0441, \u0430\u0434\u0430\u043f\u0442\u0435\u0440\u044b \u0434\u0432\u0438\u0436\u043a\u043e\u0432, \u0440\u0430\u0441\u0448\u0438\u0440\u0435\u043d\u0438\u044f, \u043b\u043e\u043a\u0430\u043b\u0438\u0437\u0430\u0446\u0438\u044f, \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0430 \u0443\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0438',
    descEn: 'Protocol clone, transfer, engine adapters, extensions, localization, install verification' },
  { key: 'outputs', ru: '\u0412\u044b\u0445\u043e\u0434\u044b', en: 'Outputs',
    descRu: '\u0427\u0442\u043e \u0434\u0432\u0438\u0436\u043e\u043a \u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0438\u0442: \u0436\u0443\u0440\u043d\u0430\u043b, \u0436\u0438\u0432\u044b\u0435 \u0437\u0430\u043f\u0438\u0441\u0438, \u0438\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442\u044b \u043f\u0440\u043e\u0434\u0443\u043a\u0442\u0430', descEn: 'What the engine produces: journal, living records, product tools' },
];

const ENGINE_ROWS = (() => {
  try {
    const doc = require('../engines.json');
    return Array.isArray(doc && doc.engines) ? doc.engines : [];
  } catch {
    return [];
  }
})();
const ENGINE_ZONES = ENGINE_ROWS.map((r) => r && r.zone).filter(Boolean);
const DORMANT_ZONES = ENGINE_ROWS.filter((r) => r && r.zone && r.dormant === true).map((r) => r.zone);

// The order matters: private rules on top, general ones below. glob: ** - any depth, * - within a name.
const RULES = [
  // rules
  { block: 'rules', glob: 'AGENTS.md', does: 'Law, sections 1-7' },
  { block: 'rules', glob: '.*/rules/**' },
  { block: 'rules', glob: '.*/*-8.md' },
  { block: 'rules', glob: '.*/engine/*-8.md' },
  { block: 'rules', glob: 'project/config/**' },
  { block: 'rules', glob: '.forma/templates/**' },
  // hooks and permissions (before the general rules over scripts and .forma/rules)
  { block: 'hooks', glob: '.*/settings.json', does: 'Engine settings: permissions and hook registration' },
  { block: 'hooks', glob: '.*/config.json', does: 'Engine workspace hooks configuration' },
  { block: 'hooks', glob: '.*/hooks/**' },
  { block: 'hooks', glob: '.*/engine/hooks/**' },
  { block: 'hooks', glob: '.*/permission-levels.json' },
  { block: 'hooks', glob: '.*/scripts/permissions-level*' },
  { block: 'hooks', glob: '.forma/rules/**' },
  { block: 'hooks', glob: '.*/hooks.json' },
  { block: 'hooks', glob: '.mcp.json' },
  // nodes and the route
  { block: 'nodes', glob: '.*/agents/**' },
  { block: 'nodes', glob: '.*/engine/agents/**' },
  { block: 'nodes', glob: '.forma/plumb/**' },
  { block: 'nodes', glob: '.forma/scripts/plumb-*' },
  { block: 'nodes', glob: '.forma/scripts/external-model-bridge*' },
  { block: 'nodes', glob: '.forma/scripts/dispatch-*' },
  { block: 'nodes', glob: '.forma/scripts/broker-*' },
  { block: 'nodes', glob: '.*/scripts/plumb-*' },
  { block: 'nodes', glob: '.*/scripts/external-model-bridge*' },
  { block: 'nodes', glob: '.*/scripts/dispatch-*' },
  { block: 'nodes', glob: '.*/scripts/broker-*' },
  { block: 'nodes', glob: '.*/roles/**' },
  // board
  { block: 'board', glob: '.forma/board/**' },
  { block: 'board', glob: '.forma/scripts/cycle-status*' },
  { block: 'board', glob: '.*/scripts/card-assets-sweep*' },
  { block: 'board', glob: '.*/scripts/cycle-status*' },
  // economy
  { block: 'economy', glob: '.forma/scripts/card-subagent-spend*' },
  { block: 'economy', glob: '.forma/scripts/subagent-spend*' },
  { block: 'economy', glob: '.*/scripts/*-economy*' },
  { block: 'economy', glob: '.*/scripts/session-economy*' },
  { block: 'economy', glob: '.*/scripts/card-session-spend*' },
  { block: 'economy', glob: '.*/scripts/card-subagent-spend*' },
  { block: 'economy', glob: '.*/scripts/subagent-spend*' },
  { block: 'economy', glob: '.*/scripts/ledger-recorder*' },
  { block: 'economy', glob: '.*/scripts/tool-usage*' },
  { block: 'economy', glob: '.*/scripts/spend*' },
  { block: 'economy', glob: '.forma/dashboard/economy*' },
  { block: 'economy', glob: '.forma/dashboard/tally.cjs' },
  { block: 'economy', glob: '.forma/dashboard/spend-line.cjs' },
  { block: 'economy', glob: '.forma/dashboard/tool-usage.log' },
  // checks
  { block: 'checks', glob: '.*/scripts/sync-engines*' },
  { block: 'checks', glob: '.*/scripts/checks/**' },
  { block: 'checks', glob: '.*/scripts/instruction-weight*' },
  { block: 'checks', glob: '.*/scripts/test-ledger-parity*' },
  { block: 'checks', glob: '.forma/living/checks.json' },
  { block: 'checks', glob: '.forma/dashboard/checks/**' },
  // knowledge and graphs
  { block: 'knowledge', glob: '.forma/scripts/build-kit-graphs*' },
  { block: 'knowledge', glob: '.forma/scripts/build-engine-graph*' },
  { block: 'knowledge', glob: '.forma/scripts/graph-query*' },
  { block: 'knowledge', glob: '.forma/scripts/graph-sanitize*' },
  { block: 'knowledge', glob: '.forma/scripts/auto-graphs*' },
  { block: 'knowledge', glob: '.forma/scripts/resources*' },
  { block: 'knowledge', glob: '.forma/scripts/resource-scanner*' },
  { block: 'knowledge', glob: '.forma/scripts/archivist-sync*' },
  { block: 'knowledge', glob: '.*/scripts/build-kit-graphs*' },
  { block: 'knowledge', glob: '.*/scripts/build-engine-graph*' },
  { block: 'knowledge', glob: '.*/scripts/build-graph-html*' },
  { block: 'knowledge', glob: '.*/scripts/build-tendons*' },
  { block: 'knowledge', glob: '.*/scripts/graph-query*' },
  { block: 'knowledge', glob: '.*/scripts/auto-graphs*' },
  { block: 'knowledge', glob: '.*/scripts/resources*' },
  { block: 'knowledge', glob: '.*/scripts/resource-scanner*' },
  { block: 'knowledge', glob: '.*/scripts/archivist-sync*' },
  { block: 'knowledge', glob: '.*/scripts/build-core-html-payload*' },
  { block: 'knowledge', glob: '.*/skills/graph-build/**' },
  { block: 'knowledge', glob: '.*/skills/graphify/**' },
  { block: 'knowledge', glob: '.*/skills/human-register/**' },
  { block: 'knowledge', glob: '.*/skills/skill-authoring/**' },
  { block: 'knowledge', glob: '.*/skills/grilling/**' },
  { block: 'knowledge', glob: '.*/skills/forma-grill-with-ui/**' },
  { block: 'knowledge', glob: '.*/skills/project-knowledge/**' },
  { block: 'knowledge', glob: '.*/skills/engine-switch/**' },
  { block: 'knowledge', glob: '.forma/skills/**' },
  { block: 'knowledge', glob: '.forma/manual/**' },
  { block: 'knowledge', glob: '.forma/dashboard/graphify*' },
  // dashboard
  { block: 'dashboard', glob: '.forma/dashboard/**' },
  { block: 'dashboard', glob: '.*/scripts/dashboard-view*' },
  // protocol and release
  { block: 'protocol', glob: '.forma/protocol/**' },
  { block: 'protocol', glob: '.forma/verify/**' },
  { block: 'protocol', glob: '.forma/i18n/**' },
  { block: 'protocol', glob: '.forma/extensions/**' },
  { block: 'protocol', glob: '.forma/scripts/**' },
  { block: 'protocol', glob: '.forma/engines.json' },
  { block: 'protocol', glob: '.forma/extensions-state.json' },
  { block: 'protocol', glob: '.forma/install-manifest.json' },
  { block: 'protocol', glob: '.*/forma-adapter.cjs' },
  { block: 'protocol', glob: '.*/verify-profile.cjs' },
  { block: 'protocol', glob: '.*/project-layer.txt' },
  { block: 'protocol', glob: '.*/mcp_config.json' },
  { block: 'protocol', glob: '.*/config.toml' },
  { block: 'protocol', glob: '.*/generated-skill-mirror.json' },
  { block: 'protocol', glob: '.*/tests/**' },
  { block: 'protocol', glob: '.*/scripts/engine-switch*' },
  { block: 'protocol', glob: '.*/scripts/forma-adapter*' },
  { block: 'protocol', glob: '.*/scripts/gen-*' },
  { block: 'protocol', glob: '.*/scripts/sync-*' },
  { block: 'protocol', glob: '.*/scripts/go-*' },
  { block: 'protocol', glob: '.*/scripts/hooks-*' },
  { block: 'protocol', glob: '.*/scripts/model-*' },
  { block: 'protocol', glob: '.*/scripts/run-catalog*' },
  { block: 'protocol', glob: '.*/scripts/engine-presence*' },
  { block: 'protocol', glob: '.*/scripts/check-node-defaults*' },
  { block: 'protocol', glob: '.*/scripts/lint-*' },
  { block: 'protocol', glob: '.*/scripts/test-*' },
  { block: 'protocol', glob: '.*/scripts/*.test.*' },
  { block: 'protocol', glob: '.*/engine/scripts/**' },
  // outputs
  { block: 'outputs', glob: '.forma/living/**' },
  { block: 'outputs', glob: 'project/ops/**' },
  { block: 'outputs', glob: '.*/skills/**', does: 'Product skill of the project' },
  { block: 'outputs', glob: '.*/scripts/**', does: 'Product-work script of the project (site, translation, pages, images)' },
];

// The traversal roots: what counts as the schema's files. Directories not listed here (.devtool, project/cards,
// the graphs) are the engine's outputs, not its composition; where links to them lead - in AREAS.
const ENGINE_SUBROOTS = [
  'agents', 'rules', 'scripts', 'hooks', 'skills', 'tests', 'roles', 'engine',
  'settings.json', 'config.json', 'hooks.json', 'permission-levels.json',
  'forma-adapter.cjs', 'verify-profile.cjs', 'project-layer.txt',
  'mcp_config.json', 'config.toml', 'generated-skill-mirror.json',
];
const ROOTS = [
  'AGENTS.md', '.mcp.json',
  ...DORMANT_ZONES,
  ...ENGINE_ZONES.flatMap((z) => ENGINE_SUBROOTS.map((s) => z + '/' + s)),
  '.forma/board', '.forma/dashboard', '.forma/plumb', '.forma/manual', '.forma/i18n', '.forma/extensions', '.forma/rules',
  '.forma/scripts', '.forma/verify', '.forma/skills', '.forma/templates', '.forma/living', '.forma/engines.json', '.forma/extensions-state.json',
  '.forma/install-manifest.json',
  '.forma/protocol',
  'project/config', 'project/ops',
];

// Not schema files: the service and the heavy (in the protocol clone - only the scripts and the root, the rest by one line in areas).
const SKIP_DIRS = ['node_modules', '.git', '.cache', '__pycache__', 'graphs', 'temp', '.ledger', '.state', '.mimosa', 'agents-plugin'];
const SKIP_GLOBS = [
  '.forma/protocol/skills/**', '.forma/protocol/templates/**', '.forma/protocol/test/**', '.forma/protocol/docs/**',
  '.forma/protocol/assets/**', '.forma/protocol/.github/**', '.forma/protocol/native/**',
  '.*/skills/*/references/**', '.*/skills/*/assets/**', '.*/skills/*/scripts/**',
  '.forma/dashboard/*.log', '.forma/living/dictionary/**', '.forma/living/migrations/**',
  '.*/plugins/**',
];

// Where a link leads when the target is not a schema file but a directory/file outside the composition: prefix -> block.
const AREAS = [
  { prefix: '.devtool/features', block: 'board' },
  { prefix: '.devtool', block: 'board' },
  ...ENGINE_ZONES.map((z) => ({ prefix: z + '/.ledger', block: 'economy' })),
  { prefix: '.forma/living/graphs', block: 'knowledge' },
  { prefix: 'project/cards', block: 'outputs' },
  { prefix: 'project/goals', block: 'outputs' },
  { prefix: 'project/experience', block: 'knowledge' },
  { prefix: 'project/VARS', block: 'rules' },
  { prefix: 'project/brief', block: 'outputs' },
  { prefix: '.env', block: 'rules' },
];

// Entrypoints invoked not by a file but by the engine itself or the human: who invokes - from this entry, not from a link.
const ENTRYPOINTS = [
  { glob: 'AGENTS.md', ru: '\u0427\u0438\u0442\u0430\u0435\u0442 \u0434\u0432\u0438\u0436\u043e\u043a \u043f\u0440\u0438 \u0441\u0442\u0430\u0440\u0442\u0435', en: 'Read natively by the engine at start' },
  { glob: '.*/rules/**', ru: '\u0427\u0438\u0442\u0430\u0435\u0442 \u0434\u0432\u0438\u0436\u043e\u043a \u043f\u0440\u0438 \u0441\u0442\u0430\u0440\u0442\u0435', en: 'Read by the engine at start' },
  { glob: '.*/agents/*.md', ru: '\u0410\u0433\u0435\u043d\u0442: \u0432\u044b\u0437\u044b\u0432\u0430\u0435\u0442 \u0433\u043b\u0430\u0432\u043d\u0430\u044f \u0441\u0435\u0441\u0441\u0438\u044f \u0447\u0435\u0440\u0435\u0437 Agent', en: 'Agent: invoked by the main session via Agent' },
  { glob: '.*/agents/run/*.md', ru: '\u041f\u0440\u043e\u0444\u0438\u043b\u044c Run: \u0432\u044b\u0431\u0438\u0440\u0430\u0435\u0442 Kit', en: 'Run profile: picked by Kit' },
  { glob: '.*/agents/on-demand/*.md', ru: '\u0427\u0438\u0442\u0430\u0435\u0442 \u0443\u0437\u0435\u043b \u043f\u043e \u0441\u043e\u0431\u044b\u0442\u0438\u044e', en: 'Read by a node at the event' },
  { glob: '.*/skills/*/SKILL.md', ru: '\u0423\u043c\u0435\u043d\u0438\u0435: \u0432\u044b\u0437\u044b\u0432\u0430\u0435\u0442 \u0443\u0437\u0435\u043b \u0438\u043b\u0438 \u0447\u0435\u043b\u043e\u0432\u0435\u043a', en: 'Skill: invoked by a node or the human' },
  { glob: '.forma/skills/*/SKILL.md', ru: '\u0423\u043c\u0435\u043d\u0438\u0435 \u044f\u0434\u0440\u0430: \u0432\u044b\u0437\u044b\u0432\u0430\u0435\u0442 \u0443\u0437\u0435\u043b \u0438\u043b\u0438 \u0447\u0435\u043b\u043e\u0432\u0435\u043a', en: 'Core skill: invoked by a node or the human' },
  { glob: '**/*.test.cjs', ru: 'node --test', en: 'node --test' },
  { glob: '**/test-*.cjs', ru: '\u0417\u0430\u043f\u0443\u0441\u043a\u0430\u0435\u0442 \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0430 \u0438\u043b\u0438 node --test', en: 'Run by a check or node --test' },
  { glob: '.forma/dashboard/web/**', ru: '\u0421\u0442\u0440\u0430\u043d\u0438\u0446\u0430 \u0434\u0430\u0448\u0431\u043e\u0440\u0434\u0430 \u0432 \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0435', en: 'Dashboard page in the browser' },
  { glob: '.forma/dashboard/index.html', ru: '\u0421\u0442\u0440\u0430\u043d\u0438\u0446\u0430 \u0434\u0430\u0448\u0431\u043e\u0440\u0434\u0430 \u0432 \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0435', en: 'Dashboard page in the browser' },
  { glob: '.forma/manual/**', ru: '\u0427\u0438\u0442\u0430\u0435\u0442 \u0447\u0435\u043b\u043e\u0432\u0435\u043a', en: 'Read by the human' },
];

module.exports = { LINK_TYPES, BLOCKS, RULES, ROOTS, SKIP_DIRS, SKIP_GLOBS, AREAS, ENTRYPOINTS };
