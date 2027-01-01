// V3 Dashboard Tabs: Resources/Graphs (#view-graphs), Goals/Interviews (#view-goals),
// and Forma Wu-Xing 11 Subtabs (#view-forma).
// Strictly ASCII (Prohibition 19), zero project traces (Prohibition 16),
// zero secret values (Prohibition 15), zero external CDNs.
(function (root) {
  'use strict';

  var STYLE_ID = 'v3-ggf-styles';
  var MODAL_ID = 'v3ggf-modal-backdrop';

  // Inline EN/RU dictionaries (synced with locales/en.json and locales/ru.json).
  /* __V3_GGF_I18N_START__ */
  var V3_GGF_EN = {
    "v3.ggf.common.search": "Search...",
    "v3.ggf.common.all": "All",
    "v3.ggf.common.open": "Open",
    "v3.ggf.common.done": "Done",
    "v3.ggf.common.active": "Active",
    "v3.ggf.common.cards": "Cards",
    "v3.ggf.common.close": "Close",
    "v3.ggf.common.copy": "Copy",
    "v3.ggf.common.copied": "Copied",
    "v3.ggf.common.empty": "No items match the current filter.",
    "v3.ggf.common.viewCards": "Cards",
    "v3.ggf.common.viewTable": "Table",
    "v3.ggf.common.path": "Path",
    "v3.ggf.common.status": "Status",
    "v3.ggf.common.details": "Details",
    "v3.ggf.common.unknown": "unknown",
    "v3.graphs.eyebrow": "4 \u00b7 Describer \u00b7 Knowledge Graphs & Assets",
    "v3.graphs.title": "Resources & Graphs \u00b7 {project}",
    "v3.graphs.sub": "Dynamic catalog of workspace graphs (.forma/living/graphs) and asset registry",
    "v3.graphs.tab.overview": "All graphs",
    "v3.graphs.kpi.graphs": "Graphs",
    "v3.graphs.kpi.nodes": "Total nodes",
    "v3.graphs.kpi.edges": "Total edges",
    "v3.graphs.kpi.resources": "Registered assets",
    "v3.graphs.kpi.html": "HTML views built",
    "v3.graphs.chart.dist": "Nodes & edges by graph corpus",
    "v3.graphs.registry.title": "Resource registry breakdown",
    "v3.graphs.registry.byState": "By state",
    "v3.graphs.registry.byClass": "By class",
    "v3.graphs.links.title": "Typed card links & goal trees (no wave edges)",
    "v3.graphs.links.total": "Typed links",
    "v3.graphs.links.orphans": "Orphan cards",
    "v3.graphs.links.goalTrees": "Goal trees (#goal)",
    "v3.graphs.assets.title": "Asset classes (project/resources/_assets.json)",
    "v3.graphs.passports.title": "Graph catalog",
    "v3.graphs.openHtml": "Open HTML",
    "v3.graphs.nodesShort": "nodes",
    "v3.graphs.edgesShort": "edges",
    "v3.graphs.clustersShort": "clusters",
    "v3.graphs.built": "Built",
    "v3.graphs.stale": "Stale",
    "v3.graphs.notBuilt": "Not built",
    "v3.graphs.noHtml": "Interactive HTML graph is not built yet for this corpus.",
    "v3.graphs.frameTitle": "Interactive graph: {name}",
    "v3.graphs.tableToggle": "Node & asset table ({n})",
    "v3.graphs.filter.allTypes": "All types",
    "v3.graphs.col.name": "Node / Asset",
    "v3.graphs.col.type": "Type",
    "v3.graphs.col.path": "Path / Meta",
    "v3.graphs.col.status": "Status",
    "v3.graphs.emptyCatalog": "No graph corpora found in .forma/living/graphs/ yet.",
    "v3.goals.eyebrow": "9 \u00b7 Intent \u00b7 Interviews & Product Goals (#goal)",
    "v3.goals.flow.interviews": "1. Interview Catalog",
    "v3.goals.flow.goals": "2. Product Goals (#goal)",
    "v3.goals.subtab.goals": "Goals",
    "v3.goals.subtab.interviews": "Interviews",
    "v3.goals.globalTitle": "Global Goals",
    "v3.goals.umbrellasTitle": "Target Umbrella Tasks (#goal)",
    "v3.goals.umbrellasSub": "Scoped umbrella programs living inside global goals: each carries its waves and child tasks.",
    "v3.goals.innerUmbrellas": "Umbrellas inside",
    "v3.goals.parentGoalBadge": "in {code}",
    "v3.goals.hero.eyebrow": "Main Workspace Goal",
    "v3.goals.hero.note": "Unified flow: interviews shape the end-image, product goals (#goal) track wave execution and readiness.",
    "v3.goals.kpi.targets": "Target goals (#goal)",
    "v3.goals.kpi.reached": "Reached",
    "v3.goals.kpi.open": "In progress",
    "v3.goals.kpi.linkedCards": "Linked cards",
    "v3.goals.kpi.orphans": "Orphan cards",
    "v3.goals.chart.progress": "Goal readiness (#goal: done / total cards)",
    "v3.goals.filter.all": "All goals",
    "v3.goals.filter.open": "Open",
    "v3.goals.filter.done": "Reached",
    "v3.goals.emptyGoals": "No project/goals/*/GOAL.md files found in this workspace.",
    "v3.goals.reachedHint": "All child cards are done \u2014 ready for human confirmation (Prohibition 8, advisory only).",
    "v3.goals.orphanRisk": "Orphan risk",
    "v3.goals.spendLower": "Lower-bound",
    "v3.goals.spendUnknown": "{pct}% unknown ({u}/{t})",
    "v3.goals.telem.cache": "{pct}% cache",
    "v3.goals.telem.blockers": "{n} blockers",
    "v3.goals.sourceBrief": "Source interview",
    "v3.goals.wavesLabel": "Waves",
    "v3.goals.waveCards": "{wave} \u00b7 {done}/{total} cards",
    "v3.goals.blockersTitle": "Blockers ({n})",
    "v3.goals.blockedBy": "blocked by",
    "v3.goals.treeToggle": "Goal tree: {n} cards",
    "v3.goals.orphansTitle": "Orphan cards (not linked to any #goal)",
    "v3.goals.orphansEmpty": "No orphan cards found.",
    "v3.goals.iv.title": "Living interview catalog",
    "v3.goals.iv.sub": "Goal and project context, anchors, and coverage progress",
    "v3.goals.iv.all": "All rubrics",
    "v3.goals.iv.customGroup": "Custom rubrics",
    "v3.goals.iv.coverage": "Coverage: {filled}/{total}",
    "v3.goals.iv.scope.all": "All",
    "v3.goals.iv.scope.goal": "About goal",
    "v3.goals.iv.scope.project": "About project",
    "v3.goals.iv.badge.goal": "Goal",
    "v3.goals.iv.badge.project": "Project",
    "v3.goals.iv.filterAll": "All",
    "v3.goals.iv.filterAnchor": "Anchor",
    "v3.goals.iv.filterDraft": "Draft",
    "v3.goals.iv.statusAnchor": "Anchor",
    "v3.goals.iv.statusDraft": "Draft",
    "v3.goals.iv.durationSections": "{min} min \u00b7 {sec} sec.",
    "v3.goals.iv.searchPh": "Search interviews, tags, outputs...",
    "v3.goals.iv.shownCount": "{n} of {total}",
    "v3.goals.iv.notConducted": "Not conducted yet",
    "v3.goals.iv.notConductedHint": "Add a Markdown file in project/brief/ to populate this rubric.",
    "v3.goals.iv.noMatches": "No interviews match the current filter.",
    "v3.goals.iv.backToCatalog": "Back to catalog",
    "v3.goals.iv.outlineTitle": "Outline",
    "v3.goals.iv.noOutline": "No sections in this document.",
    "v3.goals.iv.loadingPage": "Loading interview document...",
    "v3.goals.iv.loadError": "Could not load document: {err}",
    "v3.goals.iv.noBrief": "No project/brief/ interview files found yet.",
    "v3.forma.eyebrow": "Forma Protocol \u00b7 Wu-Xing Architecture & Arsenal",
    "v3.forma.title": "Forma \u00b7 {project}",
    "v3.forma.sub": "Canonical Wu-Xing 5-element square, 5+5 nodes & helpers, roles, 10 boards, laws, models, skills, connectors, scripts & guards",
    "v3.forma.tab.overview": "Overview",
    "v3.forma.tab.tree": "Tree",
    "v3.forma.tab.processes": "Contours",
    "v3.forma.tab.nodes": "Nodes 5+5",
    "v3.forma.tab.cards": "Cards",
    "v3.forma.nodes.selectHint": "Select a node or service on the left to inspect its epic, stage:executor chain, card zones, and reporting rules.",
    "v3.forma.nodes.cardZones": "Card zones owned",
    "v3.forma.nodes.reporting": "Mandatory reporting",
    "v3.forma.nodes.stageChain": "Epic stage:executor chain",
    "v3.forma.nodes.exitGate": "Exit gate",
    "v3.forma.nodes.approval": "Approval",
    "v3.forma.nodes.triggers": "Triggers",
    "v3.forma.nodes.mono": "Mono-function",
    "v3.forma.cards.anatomyTitle": "Card anatomy: 4 zones, 5 fields, 6 Kit units",
    "v3.forma.cards.anatomySub": "Every task card follows one canonical structure; each zone has a strict owning node.",
    "v3.forma.cards.typesTitle": "5 Canonical Card Types (Excalidraw)",
    "v3.forma.cards.typesSub": "How cards travel from Intent through Spec, Plumb, Kit, Run, and Core.",
    "v3.forma.cards.matrixTitle": "10 Epics: Card Ownership & Reporting Matrix",
    "v3.forma.cards.matrixSub": "Live contract from boards.json: owner, stage:executor spine, card zones, and exit gate.",
    "v3.forma.cards.fltAll": "All (10)",
    "v3.forma.cards.fltProd": "Production (2)",
    "v3.forma.cards.fltGate": "Gateways (2)",
    "v3.forma.cards.fltWork": "Workshops (6)",
    "v3.forma.tab.roles": "Role City",
    "v3.forma.tab.boards": "10 Epics",
    "v3.forma.tab.laws": "Laws",
    "v3.forma.tab.phrases": "Operator Phrases",
    "v3.forma.tab.models": "Models",
    "v3.forma.tab.skills": "Skills",
    "v3.forma.tab.mcp": "Connectors",
    "v3.forma.tab.scripts": "Scripts & Hooks",
    "v3.forma.tab.guards": "Guards",
    "v3.forma.wuxing.title": "Canonical Wu-Xing 5-Element Square",
    "v3.forma.wuxing.sub": "Generating cycle (solid) & controlling balance (dashed). Click any node to open Nodes 5+5.",
    "v3.forma.wuxing.wood": "Wood",
    "v3.forma.wuxing.water": "Water",
    "v3.forma.wuxing.metal": "Metal",
    "v3.forma.wuxing.fire": "Fire",
    "v3.forma.wuxing.earth": "Earth",
    "v3.forma.wuxing.genTitle": "Generation cycle",
    "v3.forma.wuxing.genDesc": "Intent \u2192 Spec \u2192 Kit \u2192 Run \u2192 Core",
    "v3.forma.wuxing.ctrlTitle": "Control cycle",
    "v3.forma.wuxing.ctrlDesc": "Cross-checks & elemental balance",
    "v3.forma.wuxing.role.Spec": "Slicing",
    "v3.forma.wuxing.role.Kit": "Kitting",
    "v3.forma.wuxing.role.Core": "Balance",
    "v3.forma.wuxing.role.Intent": "Intent",
    "v3.forma.wuxing.role.Run": "Execution",
    "v3.forma.ov.sections": "Forma sections",
    "v3.forma.ov.desc.nodes": "5 core elemental nodes & 5 service helpers",
    "v3.forma.ov.desc.cards": "Task format: 5 fields, 4 zones & 10-epic rules",
    "v3.forma.ov.desc.roles": "Specialized executor roles and their bindings",
    "v3.forma.ov.desc.boards": "Epic workshops and flow stewards",
    "v3.forma.ov.desc.laws": "7 sections, 5 invariants, 20 prohibitions & \u00a78 engines",
    "v3.forma.ov.desc.phrases": "8 quick-copy commands for audit, models, safety & help",
    "v3.forma.phrases.title": "Operator Command Phrases",
    "v3.forma.phrases.sub": "Canonical trigger phrases for chat: copy in 1 click to run through-line audits, select models, or invoke overrides.",
    "v3.forma.phrases.searchPh": "Search phrase, action, or holder...",
    "v3.forma.phrases.cat.all": "All",
    "v3.forma.phrases.cat.audit": "Audit",
    "v3.forma.phrases.cat.models": "Models",
    "v3.forma.phrases.cat.safety": "Safety",
    "v3.forma.phrases.cat.help": "Help",
    "v3.forma.phrases.holder": "Holder",
    "v3.forma.phrases.empty": "No operator phrases match the current filter.",
    "v3.forma.ov.desc.models": "4 modes, 5 nodes & 5 helpers by harness",
    "v3.forma.ov.desc.skills": "3 skill layers: core, project & harness",
    "v3.forma.ov.desc.mcp": "MCP servers, API bridges & active plugins",
    "v3.forma.ov.desc.scripts": "Protocol, board & sync CLI utilities",
    "v3.forma.ov.desc.hooks": "Automatic event hooks per engine",
    "v3.forma.ov.desc.guards": "Constructive gates & board checks",
    "v3.forma.ov.desc.engines": "Installed adapters & their \u00a78 contracts",
    "v3.forma.ov.desc.core": ".forma subsystems: binaries, Plumb, templates, i18n",
    "v3.forma.ov.desc.processes": "2 production, 2 gateways & 6 trigger workshops",
    "v3.forma.proc.contours": "Contours (2+2+6)",
    "v3.forma.proc.contoursSub": "Single routing model (boards.json stage:executor): 2 production contours + 2 short gateways + 6 trigger workshops.",
    "v3.forma.proc.prodGroup": "2 Production contours (Intent #9, Run #7)",
    "v3.forma.proc.gwGroup": "2 Short gateways (Plumb #8, Kit #3)",
    "v3.forma.proc.wsGroup": "6 Trigger workshops (#1, #2, #4, #5, #6, #10)",
    "v3.forma.proc.lawSections": "AGENTS.md law sections",
    "v3.forma.proc.onDemand": "On-demand protocol docs",
    "v3.forma.proc.projectRules": "Project & engine rules",
    "v3.forma.nodes.coreTitle": "5 Core Nodes (Wu-Xing)",
    "v3.forma.nodes.helpersTitle": "5 Service Helpers",
    "v3.forma.nodes.judges": "Judges / decides",
    "v3.forma.nodes.collapses": "Collapses into",
    "v3.forma.nodes.boardBtn": "Board #{num} \u2192",
    "v3.forma.nodes.attempts": "attempts",
    "v3.forma.nodes.tokens": "tokens",
    "v3.forma.nodes.queue": "queue",
    "v3.forma.roles.kpiAll": "All roles",
    "v3.forma.roles.kpiNode": "Node / core",
    "v3.forma.roles.kpiRun": "Run specialists",
    "v3.forma.roles.kpiActive": "Used on cards",
    "v3.forma.roles.firstTry": "1st try",
    "v3.forma.roles.retries": "Retries",
    "v3.forma.roles.avgTok": "Avg tok",
    "v3.forma.roles.dossier": "Role Dossier",
    "v3.forma.roles.skills": "Skills",
    "v3.forma.roles.model": "Model / Tier",
    "v3.forma.boards.classAll": "All classes",
    "v3.forma.boards.classProd": "Production",
    "v3.forma.boards.classGate": "Gateways",
    "v3.forma.boards.classWork": "Workshops",
    "v3.forma.boards.owner": "Owner",
    "v3.forma.boards.approval": "Approval",
    "v3.forma.boards.exitGate": "Exit gate",
    "v3.forma.boards.chain": "Stage chain",
    "v3.forma.laws.invTitle": "5 Minimal Core Invariants",
    "v3.forma.laws.prohTitle": "20 Permanent Prohibitions",
    "v3.forma.laws.hitsTitle": "Guard triggers (guard-events.jsonl)",
    "v3.forma.models.kpiAll": "Total models",
    "v3.forma.models.kpiReady": "Ready / active",
    "v3.forma.models.kpiBridge": "API bridges",
    "v3.forma.models.kpiHarnesses": "Harnesses",
    "v3.forma.models.harnessesTitle": "Configured harnesses",
    "v3.forma.models.note": "Tariff rates are factual reference statistics only, never caps or budgets.",
    "v3.forma.models.ready": "Ready",
    "v3.forma.models.unavailable": "Standby",
    "v3.forma.models.barReady": "Readiness",
    "v3.forma.models.barTier": "Capability",
    "v3.forma.models.barValue": "Efficiency",
    "v3.forma.models.dossier": "Model Dossier",
    "v3.forma.skills.kpiAll": "All skills",
    "v3.forma.skills.kpiCore": "Core (.forma)",
    "v3.forma.skills.kpiHarness": "Harness (IDE)",
    "v3.forma.skills.kpiProject": "Project",
    "v3.forma.skills.roles": "roles",
    "v3.forma.skills.mirrors": "Mirrors",
    "v3.forma.skills.headings": "SKILL.md sections",
    "v3.forma.skills.excerpt": "SKILL.md excerpt",
    "v3.forma.skills.precedenceTitle": "Priority",
    "v3.forma.skills.precedenceChain": "Project (project/skills/) \u2192 Core (.forma/skills/) \u2192 Harness (global, read-only)",
    "v3.forma.skills.nodeRule": "Intent sees all 3 layers; service nodes use core by role; Run uses project + core via ## Kit.",
    "v3.forma.skills.collisions": "{n} overrides",
    "v3.forma.skills.consAll": "All consumers",
    "v3.forma.skills.consIntent": "Intent",
    "v3.forma.skills.consNodes": "Nodes",
    "v3.forma.skills.consRunners": "Runners (Run)",
    "v3.forma.skills.secCore": "Core (Engine \u00b7 .forma/skills/)",
    "v3.forma.skills.secProject": "Project (project/skills/)",
    "v3.forma.skills.secHarness": "Harness (global / IDE \u00b7 read-only)",
    "v3.forma.skills.badgeProtected": "protected",
    "v3.forma.skills.badgeReadOnly": "read-only",
    "v3.forma.skills.badgeAdapterOnly": "adapter-only",
    "v3.forma.skills.badgeOverrides": "overrides {layers}",
    "v3.forma.skills.badgeShadowedBy": "shadowed by {layer}",
    "v3.forma.skills.layerCore": "core",
    "v3.forma.skills.layerProject": "project",
    "v3.forma.skills.layerHarness": "harness",
    "v3.forma.skills.modalLayer": "Layer & priority",
    "v3.forma.skills.modalPolicy": "Policy",
    "v3.forma.skills.modalOrigin": "Harness origin",
    "v3.forma.skills.modalConsumers": "Consumers",
    "v3.forma.skills.modalRoles": "Bound roles",
    "v3.forma.skills.secEmpty": "No skills in this layer match the current filter.",
    "v3.forma.mcp.kpiAll": "All connectors",
    "v3.forma.mcp.kpiMcp": "MCP servers",
    "v3.forma.mcp.kpiApi": "API bridges",
    "v3.forma.mcp.kpiPlugin": "Plugins",
    "v3.forma.mcp.secretNotice": "Prohibition 15: secret values are never read or displayed \u2014 only env variable names and boolean SET/MISSING status.",
    "v3.forma.mcp.envSet": "SET",
    "v3.forma.mcp.envMissing": "MISSING",
    "v3.forma.mcp.howTo": "Connection",
    "v3.forma.mcp.usedBy": "Used by",
    "v3.forma.scripts.kpiAll": "All scripts & hooks",
    "v3.forma.scripts.kpiProtocol": "Protocol CLI",
    "v3.forma.scripts.kpiBoard": "Board & sync",
    "v3.forma.scripts.kpiHooks": "Engine hooks",
    "v3.forma.scripts.flags": "CLI flags",
    "v3.forma.scripts.preview": "Header preview",
    "v3.forma.guards.kpiTotal": "Guard rules",
    "v3.forma.guards.kpiHard": "Hard guards",
    "v3.forma.guards.kpiChecks": "Board checks",
    "v3.forma.guards.kpiEvents": "Logged events",
    "v3.forma.guards.hardTitle": "Hard guards (.forma/rules/guard-*.cjs)",
    "v3.forma.guards.checksTitle": "Board checks (.forma/board/checks/*.cjs)",
    "v3.forma.guards.events": "events",
    "v3.forma.guards.pass": "Pass",
    "v3.forma.guards.block": "Block",
    "v3.forma.guards.warn": "Warn",
    "v3.forma.guards.blockRate": "Block rate",
    "v3.forma.guards.matrixTitle": "Guard Matrix by Engine (guard-matrix.json)",
    "v3.forma.guards.matrixSub": "Platform hooks vs discipline rules across workspace engines.",
    "v3.forma.guards.activityTitle": "Guard Activity & Action Split",
    "v3.forma.guards.activitySub": "Live pass / block / warn counters and engine distribution from guard-events.jsonl.",
    "v3.forma.guards.byEngineTitle": "Events by engine",
    "v3.forma.guards.prohMapTitle": "Prohibition -> Guard -> Events",
    "v3.forma.guards.prohMapSub": "Direct binding from the 20 permanent prohibitions to enforcing guards and logged events.",
    "v3.forma.guards.colEngine": "Engine",
    "v3.forma.guards.colProh": "Prohibition",
    "v3.forma.guards.colGuards": "Guard / Check",
    "v3.forma.guards.colEvents": "Events",
    "v3.forma.guards.colStatus": "Status",
    "v3.forma.guards.disciplineOnly": "discipline",
    "v3.forma.tree.title": "Forma Tree",
    "v3.forma.tree.badge": "5+5 \u00b7 On-demand principle",
    "v3.forma.tree.versionDrift": "Version drift: protocol v{p} vs manifest v{m}",
    "v3.forma.tree.flt.all": "All tree",
    "v3.forma.tree.flt.startup": "Startup (~{n} lines)",
    "v3.forma.tree.flt.solo": "Solo (Epic 9)",
    "v3.forma.tree.flt.flow": "Complex task",
    "v3.forma.tree.flt.helpers": "5 Helpers (JSON)",
    "v3.forma.tree.flt.lazy": "0 tokens at rest",
    "v3.forma.tree.searchPh": "Search node, trigger, file...",
    "v3.forma.tree.fit": "Fit",
    "v3.forma.tree.zone.crown": "CROWN \u00b7 {n} ON-DEMAND LEAVES (EVENT-ONLY \u2014 0 TOKENS AT REST)",
    "v3.forma.tree.zone.nodes": "BRANCHES \u00b7 5 CONTROL NODES",
    "v3.forma.tree.zone.helpers": "ORBIT \u00b7 5 HELPERS (NO LAW \u00b7 STRICT JSON)",
    "v3.forma.tree.zone.lazy": "ON-DEMAND TOOLING (0 TOKENS AT REST)",
    "v3.forma.tree.zone.roots": "ROOTS \u00b7 WHAT FEEDS THE SYSTEM (AGENTS.MD \u00a71\u20137 + BOARDS.JSON + PROJECT.MD + RULES.MD)",
    "v3.forma.tree.pill.start": "START",
    "v3.forma.tree.pill.node": "NODE",
    "v3.forma.tree.pill.json": "JSON",
    "v3.forma.tree.pill.lazy": "0 TOK.",
    "v3.forma.tree.legend.trunk": "Trunk (AGENTS.md)",
    "v3.forma.tree.legend.root": "Roots (Law \u00a71\u20137, boards.json, PROJECT.md, RULES.md)",
    "v3.forma.tree.legend.node": "5 Nodes (control)",
    "v3.forma.tree.legend.helper": "5 Helpers (strict JSON)",
    "v3.forma.tree.legend.lazy": "On-demand tooling (0 tokens)",
    "v3.forma.tree.legend.leaf": "{n} On-demand leaves",
    "v3.forma.tree.insp.defaultTitle": "On-demand principle",
    "v3.forma.tree.insp.whyTitle": "Why the system stays light",
    "v3.forma.tree.insp.whyStart": "At startup, exactly {files} files (~{startup} lines) load: {f1} + {f2} + {f3}.",
    "v3.forma.tree.insp.whySolo": "A short task runs solo in Epic 9 (Intent -> card -> done -> closed) without Spec, Kit, Plumb, or waves.",
    "v3.forma.tree.insp.whyLazy": "Skills ({skills}), scripts ({scripts}), guards/gates ({hooks}), Run roles ({roles}), and on-demand leaves ({leaves}) sit on disk at 0 tokens and wake only on event.",
    "v3.forma.tree.insp.openTitle": "Explore any section",
    "v3.forma.tree.insp.openBody": "Click any node, helper, root, tool, or leaf on the tree. The inspector shows when it wakes up, its verified file path, a button to open its live dashboard tab, and a direct docs link.",
    "v3.forma.tree.insp.jump": "Open section: {label}",
    "v3.forma.tree.insp.docsLink": "Docs: {label}",
    "v3.forma.tree.insp.layer": "Layer",
    "v3.forma.tree.insp.size": "Size",
    "v3.forma.tree.insp.epic": "Epic / Zone",
    "v3.forma.tree.insp.readsLaw": "Reads AGENTS.md",
    "v3.forma.tree.insp.when": "When it activates (on-demand)",
    "v3.forma.tree.insp.desc": "Purpose",
    "v3.forma.tree.insp.path": "Path",
    "v3.forma.tree.insp.links": "Links ({n})",
    "v3.forma.tree.type.trunk": "Trunk (Law)",
    "v3.forma.tree.type.root": "Root",
    "v3.forma.tree.type.node": "Control node",
    "v3.forma.tree.type.helper": "Helper (JSON)",
    "v3.forma.tree.type.lazy": "On-demand tool",
    "v3.forma.tree.type.leaf": "On-demand leaf",
    "v3.forma.tree.unit.lines": "lines",
    "v3.forma.tree.unit.items": "items",
    "v3.forma.tree.fallbackNote": "Live treeModel unavailable; showing fallback summary.",
    "v3.forma.tree.engineLabel": "Engine:",
    "v3.forma.tree.run.readsLaw": "No (omitClaudeMd + Core Execution Law)"
  };
  var V3_GGF_RU = {
    "v3.ggf.common.search": "\u041f\u043e\u0438\u0441\u043a...",
    "v3.ggf.common.all": "\u0412\u0441\u0435",
    "v3.ggf.common.open": "\u041e\u0442\u043a\u0440\u044b\u0442\u044b\u0435",
    "v3.ggf.common.done": "\u0413\u043e\u0442\u043e\u0432\u043e",
    "v3.ggf.common.active": "\u0412 \u0440\u0430\u0431\u043e\u0442\u0435",
    "v3.ggf.common.cards": "\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0438",
    "v3.ggf.common.close": "\u0417\u0430\u043a\u0440\u044b\u0442\u044c",
    "v3.ggf.common.copy": "\u041a\u043e\u043f\u0438\u0440\u043e\u0432\u0430\u0442\u044c",
    "v3.ggf.common.copied": "\u0421\u043a\u043e\u043f\u0438\u0440\u043e\u0432\u0430\u043d\u043e",
    "v3.ggf.common.empty": "\u041f\u043e \u0442\u0435\u043a\u0443\u0449\u0435\u043c\u0443 \u0444\u0438\u043b\u044c\u0442\u0440\u0443 \u043d\u0438\u0447\u0435\u0433\u043e \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u043e.",
    "v3.ggf.common.viewCards": "\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0438",
    "v3.ggf.common.viewTable": "\u0422\u0430\u0431\u043b\u0438\u0446\u0430",
    "v3.ggf.common.path": "\u041f\u0443\u0442\u044c",
    "v3.ggf.common.status": "\u0421\u0442\u0430\u0442\u0443\u0441",
    "v3.ggf.common.details": "\u041f\u043e\u0434\u0440\u043e\u0431\u043d\u0435\u0435",
    "v3.ggf.common.unknown": "\u043d\u0435 \u0437\u0430\u0434\u0430\u043d\u043e",
    "v3.graphs.eyebrow": "4 \u00b7 Describer \u00b7 \u0413\u0440\u0430\u0444\u044b \u0437\u043d\u0430\u043d\u0438\u0439 \u0438 \u0430\u043a\u0442\u0438\u0432\u044b",
    "v3.graphs.title": "\u0420\u0435\u0441\u0443\u0440\u0441\u044b \u0438 \u0433\u0440\u0430\u0444\u044b \u00b7 {project}",
    "v3.graphs.sub": "\u0414\u0438\u043d\u0430\u043c\u0438\u0447\u0435\u0441\u043a\u0438\u0439 \u0441\u043f\u0440\u0430\u0432\u043e\u0447\u043d\u0438\u043a \u0433\u0440\u0430\u0444\u043e\u0432 (.forma/living/graphs) \u0438 \u0440\u0435\u0435\u0441\u0442\u0440 \u0430\u043a\u0442\u0438\u0432\u043e\u0432 \u043f\u0440\u043e\u0435\u043a\u0442\u0430",
    "v3.graphs.tab.overview": "\u0412\u0441\u0435 \u0433\u0440\u0430\u0444\u044b",
    "v3.graphs.kpi.graphs": "\u0413\u0440\u0430\u0444\u044b",
    "v3.graphs.kpi.nodes": "\u0412\u0441\u0435\u0433\u043e \u0443\u0437\u043b\u043e\u0432",
    "v3.graphs.kpi.edges": "\u0412\u0441\u0435\u0433\u043e \u0441\u0432\u044f\u0437\u0435\u0439",
    "v3.graphs.kpi.resources": "\u0410\u043a\u0442\u0438\u0432\u043e\u0432 \u0432 \u0440\u0435\u0435\u0441\u0442\u0440\u0435",
    "v3.graphs.kpi.html": "HTML-\u0433\u0440\u0430\u0444\u043e\u0432 \u0441\u043e\u0431\u0440\u0430\u043d\u043e",
    "v3.graphs.chart.dist": "\u0423\u0437\u043b\u044b \u0438 \u0441\u0432\u044f\u0437\u0438 \u043f\u043e \u043a\u043e\u0440\u043f\u0443\u0441\u0430\u043c \u0433\u0440\u0430\u0444\u043e\u0432",
    "v3.graphs.registry.title": "\u0420\u0430\u0441\u043f\u0440\u0435\u0434\u0435\u043b\u0435\u043d\u0438\u0435 \u0440\u0435\u0435\u0441\u0442\u0440\u0430 \u0440\u0435\u0441\u0443\u0440\u0441\u043e\u0432",
    "v3.graphs.registry.byState": "\u041f\u043e \u0441\u043e\u0441\u0442\u043e\u044f\u043d\u0438\u044e",
    "v3.graphs.registry.byClass": "\u041f\u043e \u043a\u043b\u0430\u0441\u0441\u0443",
    "v3.graphs.links.title": "\u0422\u0438\u043f\u0438\u0437\u0438\u0440\u043e\u0432\u0430\u043d\u043d\u044b\u0435 \u0441\u0432\u044f\u0437\u0438 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a \u0438 \u0434\u0435\u0440\u0435\u0432\u044c\u044f \u0446\u0435\u043b\u0435\u0439 (\u0431\u0435\u0437 wave-\u0440\u0451\u0431\u0435\u0440)",
    "v3.graphs.links.total": "\u0422\u0438\u043f\u0438\u0437\u0438\u0440. \u0441\u0432\u044f\u0437\u0435\u0439",
    "v3.graphs.links.orphans": "\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0438-\u0441\u0438\u0440\u043e\u0442\u044b",
    "v3.graphs.links.goalTrees": "\u0414\u0435\u0440\u0435\u0432\u044c\u044f \u0446\u0435\u043b\u0435\u0439 (#goal)",
    "v3.graphs.assets.title": "\u041a\u043b\u0430\u0441\u0441\u044b \u0430\u043a\u0442\u0438\u0432\u043e\u0432 (project/resources/_assets.json)",
    "v3.graphs.passports.title": "\u041f\u0430\u0441\u043f\u043e\u0440\u0442\u0430 \u0433\u0440\u0430\u0444\u043e\u0432",
    "v3.graphs.openHtml": "\u041e\u0442\u043a\u0440\u044b\u0442\u044c HTML",
    "v3.graphs.nodesShort": "\u0443\u0437\u043b.",
    "v3.graphs.edgesShort": "\u0441\u0432\u044f\u0437.",
    "v3.graphs.clustersShort": "\u043a\u043b\u0430\u0441\u0442.",
    "v3.graphs.built": "\u0421\u043e\u0431\u0440\u0430\u043d",
    "v3.graphs.stale": "\u0423\u0441\u0442\u0430\u0440\u0435\u043b",
    "v3.graphs.notBuilt": "\u041d\u0435 \u0441\u043e\u0431\u0440\u0430\u043d",
    "v3.graphs.noHtml": "\u0418\u043d\u0442\u0435\u0440\u0430\u043a\u0442\u0438\u0432\u043d\u044b\u0439 HTML-\u0433\u0440\u0430\u0444 \u0434\u043b\u044f \u044d\u0442\u043e\u0433\u043e \u043a\u043e\u0440\u043f\u0443\u0441\u0430 \u043f\u043e\u043a\u0430 \u043d\u0435 \u0441\u043e\u0431\u0440\u0430\u043d.",
    "v3.graphs.frameTitle": "\u0418\u043d\u0442\u0435\u0440\u0430\u043a\u0442\u0438\u0432\u043d\u044b\u0439 \u0433\u0440\u0430\u0444: {name}",
    "v3.graphs.tableToggle": "\u0422\u0430\u0431\u043b\u0438\u0446\u0430 \u0443\u0437\u043b\u043e\u0432 \u0438 \u0430\u043a\u0442\u0438\u0432\u043e\u0432 ({n})",
    "v3.graphs.filter.allTypes": "\u0412\u0441\u0435 \u0442\u0438\u043f\u044b",
    "v3.graphs.col.name": "\u0423\u0437\u0435\u043b / \u0410\u043a\u0442\u0438\u0432",
    "v3.graphs.col.type": "\u0422\u0438\u043f",
    "v3.graphs.col.path": "\u041f\u0443\u0442\u044c / \u041c\u0435\u0442\u0430",
    "v3.graphs.col.status": "\u0421\u0442\u0430\u0442\u0443\u0441",
    "v3.graphs.emptyCatalog": "\u0412 .forma/living/graphs/ \u043f\u043e\u043a\u0430 \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u043e \u0433\u0440\u0430\u0444\u043e\u0432.",
    "v3.goals.eyebrow": "9 \u00b7 Intent \u00b7 \u0418\u043d\u0442\u0435\u0440\u0432\u044c\u044e \u0438 \u043f\u0440\u043e\u0434\u0443\u043a\u0442\u043e\u0432\u044b\u0435 \u0446\u0435\u043b\u0438 (#goal)",
    "v3.goals.flow.interviews": "1. \u041a\u0430\u0442\u0430\u043b\u043e\u0433 \u0438\u043d\u0442\u0435\u0440\u0432\u044c\u044e",
    "v3.goals.flow.goals": "2. \u041f\u0440\u043e\u0434\u0443\u043a\u0442\u043e\u0432\u044b\u0435 \u0446\u0435\u043b\u0438 (#goal)",
    "v3.goals.subtab.goals": "\u0426\u0435\u043b\u0438",
    "v3.goals.subtab.interviews": "\u0418\u043d\u0442\u0435\u0440\u0432\u044c\u044e",
    "v3.goals.globalTitle": "\u0413\u043b\u043e\u0431\u0430\u043b\u044c\u043d\u044b\u0435 \u0446\u0435\u043b\u0438",
    "v3.goals.umbrellasTitle": "\u0426\u0435\u043b\u0435\u0432\u044b\u0435 \u0437\u0430\u0434\u0430\u0447\u0438-\u0437\u043e\u043d\u0442\u0438\u043a\u0438 (#goal)",
    "v3.goals.umbrellasSub": "\u041f\u0440\u043e\u0433\u0440\u0430\u043c\u043c\u044b-\u0437\u043e\u043d\u0442\u0438\u043a\u0438 \u0432\u043d\u0443\u0442\u0440\u0438 \u0433\u043b\u043e\u0431\u0430\u043b\u044c\u043d\u044b\u0445 \u0446\u0435\u043b\u0435\u0439: \u043a\u0430\u0436\u0434\u044b\u0439 \u0437\u043e\u043d\u0442\u0438\u043a \u043d\u0435\u0441\u0451\u0442 \u0441\u0432\u043e\u0438 \u0432\u043e\u043b\u043d\u044b \u0438 \u043f\u043e\u0434\u0437\u0430\u0434\u0430\u0447\u0438.",
    "v3.goals.innerUmbrellas": "\u0417\u043e\u043d\u0442\u0438\u043a\u0438 \u0432\u043d\u0443\u0442\u0440\u0438",
    "v3.goals.parentGoalBadge": "\u0432 {code}",
    "v3.goals.hero.eyebrow": "\u0413\u043b\u0430\u0432\u043d\u0430\u044f \u0446\u0435\u043b\u044c \u043f\u0440\u043e\u0435\u043a\u0442\u0430",
    "v3.goals.hero.note": "\u0415\u0434\u0438\u043d\u044b\u0439 \u043f\u043e\u0442\u043e\u043a: \u0438\u043d\u0442\u0435\u0440\u0432\u044c\u044e \u0444\u043e\u0440\u043c\u0438\u0440\u0443\u044e\u0442 \u043e\u0431\u0440\u0430\u0437, \u0430 \u043f\u0440\u043e\u0434\u0443\u043a\u0442\u043e\u0432\u044b\u0435 \u0446\u0435\u043b\u0438 (#goal) \u043e\u0442\u0441\u043b\u0435\u0436\u0438\u0432\u0430\u044e\u0442 \u0432\u043e\u043b\u043d\u044b \u0438 \u0433\u043e\u0442\u043e\u0432\u043d\u043e\u0441\u0442\u044c.",
    "v3.goals.kpi.targets": "\u0426\u0435\u043b\u0438 (#goal)",
    "v3.goals.kpi.reached": "\u0414\u043e\u0441\u0442\u0438\u0433\u043d\u0443\u0442\u043e",
    "v3.goals.kpi.open": "\u0412 \u0440\u0430\u0431\u043e\u0442\u0435",
    "v3.goals.kpi.linkedCards": "\u0421\u0432\u044f\u0437\u0430\u043d\u043d\u044b\u0445 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a",
    "v3.goals.kpi.orphans": "\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0438-\u0441\u0438\u0440\u043e\u0442\u044b",
    "v3.goals.chart.progress": "\u0413\u043e\u0442\u043e\u0432\u043d\u043e\u0441\u0442\u044c \u0446\u0435\u043b\u0435\u0439 (#goal: \u0437\u0430\u043a\u0440\u044b\u0442\u043e / \u0432\u0441\u0435\u0433\u043e \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a)",
    "v3.goals.filter.all": "\u0412\u0441\u0435 \u0446\u0435\u043b\u0438",
    "v3.goals.filter.open": "\u041e\u0442\u043a\u0440\u044b\u0442\u044b\u0435",
    "v3.goals.filter.done": "\u0414\u043e\u0441\u0442\u0438\u0433\u043d\u0443\u0442\u044b\u0435",
    "v3.goals.emptyGoals": "\u0412 \u043f\u0440\u043e\u0435\u043a\u0442\u0435 \u043f\u043e\u043a\u0430 \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u044b \u0444\u0430\u0439\u043b\u044b project/goals/*/GOAL.md.",
    "v3.goals.reachedHint": "\u0412\u0441\u0435 \u0434\u043e\u0447\u0435\u0440\u043d\u0438\u0435 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438 \u0433\u043e\u0442\u043e\u0432\u044b \u2014 \u043c\u043e\u0436\u043d\u043e \u043f\u043e\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u044c \u0446\u0435\u043b\u044c \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u0443 (\u0417\u0430\u043f\u0440\u0435\u0442 8, \u0442\u043e\u043b\u044c\u043a\u043e \u043f\u043e\u0434\u0441\u043a\u0430\u0437\u043a\u0430).",
    "v3.goals.orphanRisk": "\u0420\u0438\u0441\u043a \u0441\u0438\u0440\u043e\u0442",
    "v3.goals.spendLower": "\u041d\u0438\u0436\u043d. \u043e\u0446\u0435\u043d\u043a\u0430",
    "v3.goals.spendUnknown": "{pct}% unknown ({u}/{t})",
    "v3.goals.telem.cache": "{pct}% \u043a\u044d\u0448",
    "v3.goals.telem.blockers": "{n} \u0431\u043b\u043e\u043a.",
    "v3.goals.sourceBrief": "\u0418\u0441\u0442\u043e\u0447\u043d\u0438\u043a-\u0438\u043d\u0442\u0435\u0440\u0432\u044c\u044e",
    "v3.goals.wavesLabel": "\u0412\u043e\u043b\u043d\u044b",
    "v3.goals.waveCards": "{wave} \u00b7 {done}/{total} \u043a\u0430\u0440\u0442.",
    "v3.goals.blockersTitle": "\u0411\u043b\u043e\u043a\u0435\u0440\u044b ({n})",
    "v3.goals.blockedBy": "\u0436\u0434\u0451\u0442",
    "v3.goals.treeToggle": "\u0414\u0435\u0440\u0435\u0432\u043e \u0446\u0435\u043b\u0438: {n} \u043a\u0430\u0440\u0442.",
    "v3.goals.orphansTitle": "\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0438-\u0441\u0438\u0440\u043e\u0442\u044b (\u043d\u0435 \u0441\u0432\u044f\u0437\u0430\u043d\u044b \u043d\u0438 \u0441 \u043e\u0434\u043d\u043e\u0439 #goal)",
    "v3.goals.orphansEmpty": "\u041a\u0430\u0440\u0442\u043e\u0447\u0435\u043a-\u0441\u0438\u0440\u043e\u0442 \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u043e.",
    "v3.goals.iv.title": "\u0416\u0438\u0432\u043e\u0439 \u043a\u0430\u0442\u0430\u043b\u043e\u0433 \u0438\u043d\u0442\u0435\u0440\u0432\u044c\u044e",
    "v3.goals.iv.sub": "\u0426\u0435\u043b\u0435\u0432\u043e\u0439 \u0438 \u043f\u0440\u043e\u0435\u043a\u0442\u043d\u044b\u0439 \u043a\u043e\u043d\u0442\u0435\u043a\u0441\u0442, \u044f\u043a\u043e\u0440\u044f \u0438 \u043f\u0440\u043e\u0433\u0440\u0435\u0441\u0441 \u043f\u043e\u043a\u0440\u044b\u0442\u0438\u044f",
    "v3.goals.iv.all": "\u0412\u0441\u0435 \u0440\u0443\u0431\u0440\u0438\u043a\u0438",
    "v3.goals.iv.customGroup": "\u041f\u043e\u043b\u044c\u0437\u043e\u0432\u0430\u0442\u0435\u043b\u044c\u0441\u043a\u0438\u0435",
    "v3.goals.iv.coverage": "\u041f\u043e\u043a\u0440\u044b\u0442\u0438\u0435: {filled}/{total}",
    "v3.goals.iv.scope.all": "\u0412\u0441\u0435",
    "v3.goals.iv.scope.goal": "\u041e \u0446\u0435\u043b\u0438",
    "v3.goals.iv.scope.project": "\u041e \u043f\u0440\u043e\u0435\u043a\u0442\u0435",
    "v3.goals.iv.badge.goal": "\u0426\u0435\u043b\u0435\u0432\u043e\u0435",
    "v3.goals.iv.badge.project": "\u041f\u0440\u043e\u0435\u043a\u0442\u043d\u043e\u0435",
    "v3.goals.iv.filterAll": "\u0412\u0441\u0435",
    "v3.goals.iv.filterAnchor": "\u042f\u043a\u043e\u0440\u044c",
    "v3.goals.iv.filterDraft": "\u0427\u0435\u0440\u043d\u043e\u0432\u0438\u043a",
    "v3.goals.iv.statusAnchor": "\u042f\u043a\u043e\u0440\u044c",
    "v3.goals.iv.statusDraft": "\u0427\u0435\u0440\u043d\u043e\u0432\u0438\u043a",
    "v3.goals.iv.durationSections": "{min} \u043c\u0438\u043d \u00b7 {sec} \u0440\u0430\u0437\u0434.",
    "v3.goals.iv.searchPh": "\u041f\u043e\u0438\u0441\u043a \u043f\u043e \u0438\u043d\u0442\u0435\u0440\u0432\u044c\u044e, \u0442\u0435\u0433\u0430\u043c, \u0432\u044b\u0445\u043e\u0434\u0430\u043c...",
    "v3.goals.iv.shownCount": "{n} \u0438\u0437 {total}",
    "v3.goals.iv.notConducted": "\u0415\u0449\u0451 \u043d\u0435 \u043f\u0440\u043e\u0432\u043e\u0434\u0438\u043b\u043e\u0441\u044c",
    "v3.goals.iv.notConductedHint": "\u0414\u043e\u0431\u0430\u0432\u044c\u0442\u0435 Markdown-\u0444\u0430\u0439\u043b \u0432 project/brief/, \u0447\u0442\u043e\u0431\u044b \u0437\u0430\u043f\u043e\u043b\u043d\u0438\u0442\u044c \u0440\u0443\u0431\u0440\u0438\u043a\u0443.",
    "v3.goals.iv.noMatches": "\u041f\u043e \u0437\u0430\u0434\u0430\u043d\u043d\u043e\u043c\u0443 \u0444\u0438\u043b\u044c\u0442\u0440\u0443 \u0438\u043d\u0442\u0435\u0440\u0432\u044c\u044e \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u044b.",
    "v3.goals.iv.backToCatalog": "\u041d\u0430\u0437\u0430\u0434 \u043a \u043a\u0430\u0442\u0430\u043b\u043e\u0433\u0443",
    "v3.goals.iv.outlineTitle": "\u041e\u0433\u043b\u0430\u0432\u043b\u0435\u043d\u0438\u0435",
    "v3.goals.iv.noOutline": "\u0412 \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0435 \u043d\u0435\u0442 \u0440\u0430\u0437\u0434\u0435\u043b\u043e\u0432.",
    "v3.goals.iv.loadingPage": "\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430 \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430 \u0438\u043d\u0442\u0435\u0440\u0432\u044c\u044e...",
    "v3.goals.iv.loadError": "\u041d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u0437\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044c \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442: {err}",
    "v3.goals.iv.noBrief": "\u0424\u0430\u0439\u043b\u044b \u0438\u043d\u0442\u0435\u0440\u0432\u044c\u044e \u0432 project/brief/ \u043f\u043e\u043a\u0430 \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u044b.",
    "v3.forma.eyebrow": "\u041f\u0440\u043e\u0442\u043e\u043a\u043e\u043b \u0424\u043e\u0440\u043c\u0430 \u00b7 \u0410\u0440\u0445\u0438\u0442\u0435\u043a\u0442\u0443\u0440\u0430 Wu-Xing \u0438 \u0410\u0440\u0441\u0435\u043d\u0430\u043b",
    "v3.forma.title": "\u0424\u043e\u0440\u043c\u0430 \u00b7 {project}",
    "v3.forma.sub": "\u041a\u0430\u043d\u043e\u043d\u0438\u0447\u0435\u0441\u043a\u0438\u0439 \u043a\u0432\u0430\u0434\u0440\u0430\u0442 5 \u0441\u0442\u0438\u0445\u0438\u0439 Wu-Xing, \u0443\u0437\u043b\u044b 5+5, \u0433\u043e\u0440\u043e\u0434 \u0440\u043e\u043b\u0435\u0439, 10 \u0434\u043e\u0441\u043e\u043a, \u0437\u0430\u043a\u043e\u043d\u044b, \u043c\u043e\u0434\u0435\u043b\u0438, \u0441\u043a\u0438\u043b\u043b\u044b, \u043a\u043e\u043d\u043d\u0435\u043a\u0442\u043e\u0440\u044b, \u0441\u043a\u0440\u0438\u043f\u0442\u044b \u0438 \u0441\u0442\u0440\u0430\u0436\u0438",
    "v3.forma.tab.overview": "\u041e\u0431\u0449\u0430\u044f",
    "v3.forma.tab.tree": "\u0414\u0435\u0440\u0435\u0432\u043e",
    "v3.forma.tab.processes": "\u041a\u043e\u043d\u0442\u0443\u0440\u044b",
    "v3.forma.tab.nodes": "\u0423\u0437\u043b\u044b 5+5",
    "v3.forma.tab.cards": "\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0438",
    "v3.forma.nodes.selectHint": "\u0412\u044b\u0431\u0435\u0440\u0438\u0442\u0435 \u0443\u0437\u0435\u043b \u0438\u043b\u0438 \u0441\u043b\u0443\u0436\u0431\u0443 \u0441\u043b\u0435\u0432\u0430: \u0441\u043f\u0440\u0430\u0432\u0430 \u043e\u0442\u043a\u0440\u043e\u0435\u0442\u0441\u044f \u043f\u0430\u0441\u043f\u043e\u0440\u0442 \u044d\u043f\u0438\u043a\u0430, \u0446\u0435\u043f\u043e\u0447\u043a\u0430 stage:executor, \u0437\u043e\u043d\u044b \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438 \u0438 \u043e\u0442\u0447\u0451\u0442\u043d\u043e\u0441\u0442\u044c.",
    "v3.forma.nodes.cardZones": "\u0417\u043e\u043d\u044b \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438",
    "v3.forma.nodes.reporting": "\u041e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u0430\u044f \u043e\u0442\u0447\u0451\u0442\u043d\u043e\u0441\u0442\u044c",
    "v3.forma.nodes.stageChain": "\u0426\u0435\u043f\u043e\u0447\u043a\u0430 stage:executor \u044d\u043f\u0438\u043a\u0430",
    "v3.forma.nodes.exitGate": "\u0412\u044b\u0445\u043e\u0434\u043d\u043e\u0439 \u0433\u0435\u0439\u0442",
    "v3.forma.nodes.approval": "\u041f\u0440\u0438\u0451\u043c\u043a\u0430",
    "v3.forma.nodes.triggers": "\u0422\u0440\u0438\u0433\u0433\u0435\u0440\u044b",
    "v3.forma.nodes.mono": "\u041c\u043e\u043d\u043e-\u0444\u0443\u043d\u043a\u0446\u0438\u044f",
    "v3.forma.cards.anatomyTitle": "\u0410\u043d\u0430\u0442\u043e\u043c\u0438\u044f \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438: 4 \u0437\u043e\u043d\u044b, 5 \u043f\u043e\u043b\u0435\u0439, 6 \u0435\u0434\u0438\u043d\u0438\u0446 Kit",
    "v3.forma.cards.anatomySub": "\u041a\u0430\u0436\u0434\u0430\u044f \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 \u043f\u043e\u0441\u0442\u0440\u043e\u0435\u043d\u0430 \u043f\u043e \u0435\u0434\u0438\u043d\u043e\u0439 \u0444\u043e\u0440\u043c\u0435; \u0443 \u043a\u0430\u0436\u0434\u043e\u0439 \u0437\u043e\u043d\u044b \u0435\u0441\u0442\u044c \u0441\u0432\u043e\u0439 \u043e\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0435\u043d\u043d\u044b\u0439 \u0443\u0437\u0435\u043b.",
    "v3.forma.cards.typesTitle": "5 \u043a\u0430\u043d\u043e\u043d\u0438\u0447\u0435\u0441\u043a\u0438\u0445 \u0442\u0438\u043f\u043e\u0432 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a (Excalidraw)",
    "v3.forma.cards.typesSub": "\u041a\u0430\u043a \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438 \u043f\u0440\u043e\u0445\u043e\u0434\u044f\u0442 \u043e\u0442 Intent \u0447\u0435\u0440\u0435\u0437 Spec, Plumb, Kit, Run \u0438 Core.",
    "v3.forma.cards.matrixTitle": "10 \u044d\u043f\u0438\u043a\u043e\u0432: \u043c\u0430\u0442\u0440\u0438\u0446\u0430 \u043e\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0435\u043d\u043d\u043e\u0441\u0442\u0438 \u0438 \u043e\u0442\u0447\u0451\u0442\u043d\u043e\u0441\u0442\u0438",
    "v3.forma.cards.matrixSub": "\u0416\u0438\u0432\u043e\u0439 \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442 \u0438\u0437 boards.json: \u0432\u043b\u0430\u0434\u0435\u043b\u0435\u0446, \u0446\u0435\u043f\u043e\u0447\u043a\u0430 stage:executor, \u0437\u043e\u043d\u044b \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438 \u0438 \u0433\u0435\u0439\u0442 \u0432\u044b\u0445\u043e\u0434\u0430.",
    "v3.forma.cards.fltAll": "\u0412\u0441\u0435 (10)",
    "v3.forma.cards.fltProd": "\u041f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u043e (2)",
    "v3.forma.cards.fltGate": "\u0428\u043b\u044e\u0437\u044b (2)",
    "v3.forma.cards.fltWork": "\u0426\u0435\u0445\u0430 (6)",
    "v3.forma.tab.roles": "\u0420\u043e\u043b\u0438",
    "v3.forma.tab.boards": "10 \u042d\u043f\u0438\u043a\u043e\u0432",
    "v3.forma.tab.laws": "\u0417\u0430\u043a\u043e\u043d\u044b",
    "v3.forma.tab.phrases": "\u0414\u0435\u0436\u0443\u0440\u043d\u044b\u0435 \u0444\u0440\u0430\u0437\u044b",
    "v3.forma.tab.models": "\u041c\u043e\u0434\u0435\u043b\u0438",
    "v3.forma.tab.skills": "\u0421\u043a\u0438\u043b\u043b\u044b",
    "v3.forma.tab.mcp": "\u041a\u043e\u043d\u043d\u0435\u043a\u0442\u043e\u0440\u044b",
    "v3.forma.tab.scripts": "\u0421\u043a\u0440\u0438\u043f\u0442\u044b \u0438 \u0445\u0443\u043a\u0438",
    "v3.forma.tab.guards": "\u0421\u0442\u0440\u0430\u0436\u0438",
    "v3.forma.wuxing.title": "\u041a\u0430\u043d\u043e\u043d\u0438\u0447\u0435\u0441\u043a\u0438\u0439 \u043a\u0432\u0430\u0434\u0440\u0430\u0442 5 \u0441\u0442\u0438\u0445\u0438\u0439 Wu-Xing",
    "v3.forma.wuxing.sub": "\u0426\u0438\u043a\u043b \u043f\u043e\u0440\u043e\u0436\u0434\u0435\u043d\u0438\u044f (\u0441\u043f\u043b\u043e\u0448\u043d\u044b\u0435) \u0438 \u0446\u0438\u043a\u043b \u043a\u043e\u043d\u0442\u0440\u043e\u043b\u044f (\u043f\u0443\u043d\u043a\u0442\u0438\u0440). \u041d\u0430\u0436\u043c\u0438\u0442\u0435 \u043d\u0430 \u0443\u0437\u0435\u043b, \u0447\u0442\u043e\u0431\u044b \u043e\u0442\u043a\u0440\u044b\u0442\u044c \u00ab\u0423\u0437\u043b\u044b 5+5\u00bb.",
    "v3.forma.wuxing.wood": "\u0414\u0435\u0440\u0435\u0432\u043e",
    "v3.forma.wuxing.water": "\u0412\u043e\u0434\u0430",
    "v3.forma.wuxing.metal": "\u041c\u0435\u0442\u0430\u043b\u043b",
    "v3.forma.wuxing.fire": "\u041e\u0433\u043e\u043d\u044c",
    "v3.forma.wuxing.earth": "\u0417\u0435\u043c\u043b\u044f",
    "v3.forma.wuxing.genTitle": "\u0426\u0438\u043a\u043b \u043f\u043e\u0440\u043e\u0436\u0434\u0435\u043d\u0438\u044f",
    "v3.forma.wuxing.genDesc": "Intent \u2192 Spec \u2192 Kit \u2192 Run \u2192 Core",
    "v3.forma.wuxing.ctrlTitle": "\u0426\u0438\u043a\u043b \u043a\u043e\u043d\u0442\u0440\u043e\u043b\u044f",
    "v3.forma.wuxing.ctrlDesc": "\u041f\u0435\u0440\u0435\u043a\u0440\u0451\u0441\u0442\u043d\u044b\u0435 \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0438 \u0438 \u0431\u0430\u043b\u0430\u043d\u0441",
    "v3.forma.wuxing.role.Spec": "\u041d\u0430\u0440\u0435\u0437\u043a\u0430",
    "v3.forma.wuxing.role.Kit": "\u0421\u043d\u0430\u0440\u044f\u0436\u0435\u043d\u0438\u0435",
    "v3.forma.wuxing.role.Core": "\u0411\u0430\u043b\u0430\u043d\u0441",
    "v3.forma.wuxing.role.Intent": "\u0417\u0430\u043c\u044b\u0441\u0435\u043b",
    "v3.forma.wuxing.role.Run": "\u0418\u0441\u043f\u043e\u043b\u043d\u0435\u043d\u0438\u0435",
    "v3.forma.ov.sections": "\u0420\u0430\u0437\u0434\u0435\u043b\u044b \u0424\u043e\u0440\u043c\u044b",
    "v3.forma.ov.desc.nodes": "5 \u0433\u043b\u0430\u0432\u043d\u044b\u0445 \u0443\u0437\u043b\u043e\u0432 \u0441\u0442\u0438\u0445\u0438\u0439 \u0438 5 \u0441\u0435\u0440\u0432\u0438\u0441\u043d\u044b\u0445 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432",
    "v3.forma.ov.desc.cards": "\u0424\u043e\u0440\u043c\u0430\u0442 \u0437\u0430\u0434\u0430\u0447\u0438: 5 \u043f\u043e\u043b\u0435\u0439, 4 \u0437\u043e\u043d\u044b \u0438 \u043f\u0440\u0430\u0432\u0438\u043b\u0430 \u043f\u043e 10 \u044d\u043f\u0438\u043a\u0430\u043c",
    "v3.forma.ov.desc.roles": "\u0421\u043f\u0435\u0446\u0438\u0430\u043b\u0438\u0437\u0438\u0440\u043e\u0432\u0430\u043d\u043d\u044b\u0435 \u0440\u043e\u043b\u0438 \u0438\u0441\u043f\u043e\u043b\u043d\u0438\u0442\u0435\u043b\u0435\u0439 \u0438 \u0438\u0445 \u043f\u0440\u0438\u0432\u044f\u0437\u043a\u0430",
    "v3.forma.ov.desc.boards": "\u042d\u043f\u0438\u043a\u0438-\u0446\u0435\u0445\u0430 \u0438 \u043a\u0443\u0440\u0430\u0442\u043e\u0440\u044b \u043f\u043e\u0442\u043e\u043a\u043e\u0432 \u0437\u0430\u0434\u0430\u0447",
    "v3.forma.ov.desc.laws": "7 \u043f\u0430\u0440\u0430\u0433\u0440\u0430\u0444\u043e\u0432, 5 \u0438\u043d\u0432\u0430\u0440\u0438\u0430\u043d\u0442\u043e\u0432, 20 \u0437\u0430\u043f\u0440\u0435\u0442\u043e\u0432 \u0438 \u00a78 \u0434\u0432\u0438\u0436\u043a\u043e\u0432",
    "v3.forma.ov.desc.phrases": "8 \u043a\u043e\u043c\u0430\u043d\u0434 \u0432 1 \u043a\u043b\u0438\u043a: \u0430\u0443\u0434\u0438\u0442, \u043c\u043e\u0434\u0435\u043b\u0438, \u0437\u0430\u0449\u0438\u0442\u0430 \u0438 \u0441\u043f\u0440\u0430\u0432\u043a\u0430",
    "v3.forma.phrases.title": "\u0414\u0435\u0436\u0443\u0440\u043d\u044b\u0435 \u0444\u0440\u0430\u0437\u044b \u043e\u043f\u0435\u0440\u0430\u0442\u043e\u0440\u0430",
    "v3.forma.phrases.sub": "\u041a\u0430\u043d\u043e\u043d\u0438\u0447\u0435\u0441\u043a\u0438\u0435 \u0444\u0440\u0430\u0437\u044b \u0434\u043b\u044f \u0447\u0430\u0442\u0430: \u043a\u043e\u043f\u0438\u0440\u0443\u0439\u0442\u0435 \u0432 1 \u043a\u043b\u0438\u043a \u0434\u043b\u044f \u0437\u0430\u043f\u0443\u0441\u043a\u0430 \u0441\u043a\u0432\u043e\u0437\u043d\u043e\u0433\u043e \u0430\u0443\u0434\u0438\u0442\u0430, \u0432\u044b\u0431\u043e\u0440\u0430 \u043c\u043e\u0434\u0435\u043b\u0435\u0439 \u0438\u043b\u0438 \u0441\u043d\u044f\u0442\u0438\u044f \u0437\u0430\u0449\u0438\u0442\u044b.",
    "v3.forma.phrases.searchPh": "\u041f\u043e\u0438\u0441\u043a \u043f\u043e \u0444\u0440\u0430\u0437\u0435, \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u044e \u0438\u043b\u0438 \u0434\u0435\u0440\u0436\u0430\u0442\u0435\u043b\u044e...",
    "v3.forma.phrases.cat.all": "\u0412\u0441\u0435",
    "v3.forma.phrases.cat.audit": "\u0410\u0443\u0434\u0438\u0442",
    "v3.forma.phrases.cat.models": "\u041c\u043e\u0434\u0435\u043b\u0438",
    "v3.forma.phrases.cat.safety": "\u0417\u0430\u0449\u0438\u0442\u0430",
    "v3.forma.phrases.cat.help": "\u0421\u043f\u0440\u0430\u0432\u043a\u0430",
    "v3.forma.phrases.holder": "\u0414\u0435\u0440\u0436\u0430\u0442\u0435\u043b\u044c",
    "v3.forma.phrases.empty": "\u041f\u043e \u0442\u0435\u043a\u0443\u0449\u0435\u043c\u0443 \u0444\u0438\u043b\u044c\u0442\u0440\u0443 \u0444\u0440\u0430\u0437\u044b \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u044b.",
    "v3.forma.ov.desc.models": "4 \u0440\u0435\u0436\u0438\u043c\u0430, 5 \u0443\u0437\u043b\u043e\u0432 \u0438 5 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432 \u043f\u043e \u0445\u0430\u0440\u043d\u0435\u0441\u0441\u0430\u043c",
    "v3.forma.ov.desc.skills": "3 \u0441\u043b\u043e\u044f \u043d\u0430\u0432\u044b\u043a\u043e\u0432: \u044f\u0434\u0440\u043e, \u043f\u0440\u043e\u0435\u043a\u0442 \u0438 \u0445\u0430\u0440\u043d\u0435\u0441\u0441",
    "v3.forma.ov.desc.mcp": "MCP-\u0441\u0435\u0440\u0432\u0435\u0440\u044b, API-\u043c\u043e\u0441\u0442\u044b \u0438 \u043f\u043e\u0434\u043a\u043b\u044e\u0447\u0451\u043d\u043d\u044b\u0435 \u043f\u043b\u0430\u0433\u0438\u043d\u044b",
    "v3.forma.ov.desc.scripts": "CLI-\u0443\u0442\u0438\u043b\u0438\u0442\u044b \u043f\u0440\u043e\u0442\u043e\u043a\u043e\u043b\u0430, \u0434\u043e\u0441\u043a\u0438 \u0438 \u0441\u0438\u043d\u0445\u0440\u043e\u043d\u0438\u0437\u0430\u0446\u0438\u0438",
    "v3.forma.ov.desc.hooks": "\u0410\u0432\u0442\u043e\u043c\u0430\u0442\u0438\u0447\u0435\u0441\u043a\u0438\u0435 \u043f\u0435\u0440\u0435\u0445\u0432\u0430\u0442\u0447\u0438\u043a\u0438 \u0441\u043e\u0431\u044b\u0442\u0438\u0439 \u043f\u043e \u0434\u0432\u0438\u0436\u043a\u0430\u043c",
    "v3.forma.ov.desc.guards": "\u041a\u043e\u043d\u0441\u0442\u0440\u0443\u043a\u0442\u0438\u0432\u043d\u044b\u0435 \u0433\u0435\u0439\u0442\u044b \u0438 \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0438 \u0434\u043e\u0441\u043a\u0438",
    "v3.forma.ov.desc.engines": "\u0423\u0441\u0442\u0430\u043d\u043e\u0432\u043b\u0435\u043d\u043d\u044b\u0435 \u0430\u0434\u0430\u043f\u0442\u0435\u0440\u044b \u0438 \u0438\u0445 \u00a78 \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u044b",
    "v3.forma.ov.desc.core": "\u041f\u043e\u0434\u0441\u0438\u0441\u0442\u0435\u043c\u044b .forma: \u0431\u0438\u043d\u0430\u0440\u043d\u0438\u043a\u0438, Plumb, \u0448\u0430\u0431\u043b\u043e\u043d\u044b, i18n",
    "v3.forma.ov.desc.processes": "2 \u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u0435\u043d\u043d\u044b\u0445, 2 \u0448\u043b\u044e\u0437\u0430 \u0438 6 \u0442\u0440\u0438\u0433\u0433\u0435\u0440\u043d\u044b\u0445 \u0446\u0435\u0445\u043e\u0432",
    "v3.forma.proc.contours": "\u041a\u043e\u043d\u0442\u0443\u0440\u044b (2+2+6)",
    "v3.forma.proc.contoursSub": "\u0415\u0434\u0438\u043d\u0430\u044f \u043c\u043e\u0434\u0435\u043b\u044c \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u0438\u0437\u0430\u0446\u0438\u0438 (boards.json stage:executor): 2 \u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u0435\u043d\u043d\u044b\u0445 \u043a\u043e\u043d\u0442\u0443\u0440\u0430 + 2 \u043a\u043e\u0440\u043e\u0442\u043a\u0438\u0445 \u0448\u043b\u044e\u0437\u0430 + 6 \u0442\u0440\u0438\u0433\u0433\u0435\u0440\u043d\u044b\u0445 \u0446\u0435\u0445\u043e\u0432.",
    "v3.forma.proc.prodGroup": "2 \u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u0435\u043d\u043d\u044b\u0445 \u043a\u043e\u043d\u0442\u0443\u0440\u0430 (Intent #9, Run #7)",
    "v3.forma.proc.gwGroup": "2 \u043a\u043e\u0440\u043e\u0442\u043a\u0438\u0445 \u0448\u043b\u044e\u0437\u0430 (Plumb #8, Kit #3)",
    "v3.forma.proc.wsGroup": "6 \u0442\u0440\u0438\u0433\u0433\u0435\u0440\u043d\u044b\u0445 \u0446\u0435\u0445\u043e\u0432 (#1, #2, #4, #5, #6, #10)",
    "v3.forma.proc.lawSections": "\u0420\u0430\u0437\u0434\u0435\u043b\u044b \u0437\u0430\u043a\u043e\u043d\u0430 AGENTS.md",
    "v3.forma.proc.onDemand": "\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u044b \u043f\u0440\u043e\u0442\u043e\u043a\u043e\u043b\u0430 \u043f\u043e \u0442\u0440\u0435\u0431\u043e\u0432\u0430\u043d\u0438\u044e",
    "v3.forma.proc.projectRules": "\u041f\u0440\u0430\u0432\u0438\u043b\u0430 \u043f\u0440\u043e\u0435\u043a\u0442\u0430 \u0438 \u0434\u0432\u0438\u0436\u043a\u043e\u0432",
    "v3.forma.nodes.coreTitle": "5 \u0433\u043b\u0430\u0432\u043d\u044b\u0445 \u0443\u0437\u043b\u043e\u0432 (Wu-Xing)",
    "v3.forma.nodes.helpersTitle": "5 \u0441\u0435\u0440\u0432\u0438\u0441\u043d\u044b\u0445 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432",
    "v3.forma.nodes.judges": "\u0421\u0443\u0434\u0438\u0442 / \u0440\u0435\u0448\u0430\u0435\u0442",
    "v3.forma.nodes.collapses": "\u0412\u044b\u0440\u043e\u0436\u0434\u0430\u0435\u0442\u0441\u044f \u0432",
    "v3.forma.nodes.boardBtn": "\u0414\u043e\u0441\u043a\u0430 \u2116{num} \u2192",
    "v3.forma.nodes.attempts": "\u043f\u043e\u043f\u044b\u0442\u043e\u043a",
    "v3.forma.nodes.tokens": "\u0442\u043e\u043a\u0435\u043d\u043e\u0432",
    "v3.forma.nodes.queue": "\u043e\u0447\u0435\u0440\u0435\u0434\u044c",
    "v3.forma.roles.kpiAll": "\u0412\u0441\u0435 \u0440\u043e\u043b\u0438",
    "v3.forma.roles.kpiNode": "\u0423\u0437\u043b\u043e\u0432\u044b\u0435 / \u044f\u0434\u0440\u043e",
    "v3.forma.roles.kpiRun": "\u0418\u0441\u043f\u043e\u043b\u043d\u0438\u0442\u0435\u043b\u0438 Run",
    "v3.forma.roles.kpiActive": "\u0420\u0430\u0431\u043e\u0442\u0430\u043b\u0438 \u043d\u0430 \u0434\u043e\u0441\u043a\u0435",
    "v3.forma.roles.firstTry": "1-\u044f \u043f\u043e\u043f.",
    "v3.forma.roles.retries": "\u0412\u043e\u0437\u0432\u0440\u0430\u0442\u044b",
    "v3.forma.roles.avgTok": "\u0421\u0440. \u0442\u043e\u043a.",
    "v3.forma.roles.dossier": "\u0414\u043e\u0441\u044c\u0435 \u0440\u043e\u043b\u0438",
    "v3.forma.roles.skills": "\u0421\u043a\u0438\u043b\u043b\u044b",
    "v3.forma.roles.model": "\u041c\u043e\u0434\u0435\u043b\u044c / \u0442\u0438\u0440",
    "v3.forma.boards.classAll": "\u0412\u0441\u0435 \u043a\u043b\u0430\u0441\u0441\u044b",
    "v3.forma.boards.classProd": "\u041f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u043e",
    "v3.forma.boards.classGate": "\u0428\u043b\u044e\u0437\u044b",
    "v3.forma.boards.classWork": "\u041c\u0430\u0441\u0442\u0435\u0440\u0441\u043a\u0438\u0435",
    "v3.forma.boards.owner": "\u0412\u043b\u0430\u0434\u0435\u043b\u0435\u0446",
    "v3.forma.boards.approval": "\u041f\u0440\u0438\u0451\u043c\u043a\u0430",
    "v3.forma.boards.exitGate": "\u0412\u044b\u0445\u043e\u0434\u043d\u043e\u0439 \u0433\u0435\u0439\u0442",
    "v3.forma.boards.chain": "\u0426\u0435\u043f\u043e\u0447\u043a\u0430 \u0441\u0442\u0430\u0434\u0438\u0439",
    "v3.forma.laws.invTitle": "5 \u0438\u043d\u0432\u0430\u0440\u0438\u0430\u043d\u0442\u043e\u0432 \u041c\u0438\u043d\u0438\u043c\u0430\u043b\u044c\u043d\u043e\u0433\u043e \u044f\u0434\u0440\u0430",
    "v3.forma.laws.prohTitle": "20 \u043f\u043e\u0441\u0442\u043e\u044f\u043d\u043d\u044b\u0445 \u0437\u0430\u043f\u0440\u0435\u0442\u043e\u0432",
    "v3.forma.laws.hitsTitle": "\u0421\u0440\u0430\u0431\u0430\u0442\u044b\u0432\u0430\u043d\u0438\u044f \u0441\u0442\u0440\u0430\u0436\u0435\u0439 (guard-events.jsonl)",
    "v3.forma.models.kpiAll": "\u0412\u0441\u0435\u0433\u043e \u043c\u043e\u0434\u0435\u043b\u0435\u0439",
    "v3.forma.models.kpiReady": "\u0413\u043e\u0442\u043e\u0432\u044b \u043a \u0440\u0430\u0431\u043e\u0442\u0435",
    "v3.forma.models.kpiBridge": "API-\u043c\u043e\u0441\u0442\u044b",
    "v3.forma.models.kpiHarnesses": "\u0425\u0430\u0440\u043d\u0435\u0441\u0441\u044b",
    "v3.forma.models.harnessesTitle": "\u041f\u043e\u0434\u043a\u043b\u044e\u0447\u0451\u043d\u043d\u044b\u0435 \u0445\u0430\u0440\u043d\u0435\u0441\u0441\u044b",
    "v3.forma.models.note": "\u0422\u0430\u0440\u0438\u0444\u043d\u044b\u0435 \u0441\u0442\u0430\u0432\u043a\u0438 \u2014 \u0441\u0442\u0440\u043e\u0433\u043e \u0441\u043f\u0440\u0430\u0432\u043e\u0447\u043d\u0430\u044f \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043a\u0430 \u043f\u043e \u0444\u0430\u043a\u0442\u0443, \u043d\u0438\u043a\u043e\u0433\u0434\u0430 \u043d\u0435 \u043b\u0438\u043c\u0438\u0442\u044b \u0438 \u043d\u0435 \u0431\u044e\u0434\u0436\u0435\u0442.",
    "v3.forma.models.ready": "\u0413\u043e\u0442\u043e\u0432\u0430",
    "v3.forma.models.unavailable": "\u0420\u0435\u0437\u0435\u0440\u0432",
    "v3.forma.models.barReady": "\u0413\u043e\u0442\u043e\u0432\u043d\u043e\u0441\u0442\u044c",
    "v3.forma.models.barTier": "\u041a\u043b\u0430\u0441\u0441",
    "v3.forma.models.barValue": "\u042d\u043a\u043e\u043d\u043e\u043c\u0438\u0447\u043d.",
    "v3.forma.models.dossier": "\u0414\u043e\u0441\u044c\u0435 \u043c\u043e\u0434\u0435\u043b\u0438",
    "v3.forma.skills.kpiAll": "\u0412\u0441\u0435 \u0441\u043a\u0438\u043b\u043b\u044b",
    "v3.forma.skills.kpiCore": "\u042f\u0434\u0440\u043e (.forma)",
    "v3.forma.skills.kpiHarness": "\u0425\u0430\u0440\u043d\u0435\u0441\u0441 (IDE)",
    "v3.forma.skills.kpiProject": "\u041f\u0440\u043e\u0435\u043a\u0442",
    "v3.forma.skills.roles": "\u0440\u043e\u043b\u0435\u0439",
    "v3.forma.skills.mirrors": "\u0417\u0435\u0440\u043a\u0430\u043b\u0430",
    "v3.forma.skills.headings": "\u0420\u0430\u0437\u0434\u0435\u043b\u044b SKILL.md",
    "v3.forma.skills.excerpt": "\u0424\u0440\u0430\u0433\u043c\u0435\u043d\u0442 SKILL.md",
    "v3.forma.skills.precedenceTitle": "\u041f\u0440\u0438\u043e\u0440\u0438\u0442\u0435\u0442",
    "v3.forma.skills.precedenceChain": "\u041f\u0440\u043e\u0435\u043a\u0442 (project/skills/) \u2192 \u0414\u0432\u0438\u0436\u043e\u043a (.forma/skills/) \u2192 \u0425\u0430\u0440\u043d\u0435\u0441\u0441 (\u0433\u043b\u043e\u0431\u0430\u043b\u044c\u043d\u044b\u0435, read-only)",
    "v3.forma.skills.nodeRule": "Intent \u0432\u0438\u0434\u0438\u0442 \u0432\u0441\u0435 3 \u0441\u043b\u043e\u044f; \u0441\u043b\u0443\u0436\u0435\u0431\u043d\u044b\u0435 \u0443\u0437\u043b\u044b \u2014 \u0442\u043e\u043b\u044c\u043a\u043e \u044f\u0434\u0440\u043e \u043f\u043e \u0440\u043e\u043b\u044f\u043c; Run \u2014 \u043f\u0440\u043e\u0435\u043a\u0442 + \u044f\u0434\u0440\u043e \u0447\u0435\u0440\u0435\u0437 ## Kit.",
    "v3.forma.skills.collisions": "{n} \u043f\u0435\u0440\u0435\u043a\u0440\u044b\u0442.",
    "v3.forma.skills.consAll": "\u0412\u0441\u0435 \u043f\u043e\u0442\u0440\u0435\u0431\u0438\u0442\u0435\u043b\u0438",
    "v3.forma.skills.consIntent": "Intent",
    "v3.forma.skills.consNodes": "\u0423\u0437\u043b\u044b",
    "v3.forma.skills.consRunners": "\u0420\u0430\u043d\u043d\u0435\u0440\u044b (Run)",
    "v3.forma.skills.secCore": "\u0414\u0432\u0438\u0436\u043a\u043e\u0432\u044b\u0435 (\u042f\u0434\u0440\u043e \u00b7 .forma/skills/)",
    "v3.forma.skills.secProject": "\u041f\u0440\u043e\u0435\u043a\u0442\u043d\u044b\u0435 (project/skills/)",
    "v3.forma.skills.secHarness": "\u0425\u0430\u0440\u043d\u0435\u0441\u0441 (\u0433\u043b\u043e\u0431\u0430\u043b\u044c\u043d\u044b\u0435 / IDE \u00b7 read-only)",
    "v3.forma.skills.badgeProtected": "\u0437\u0430\u0449\u0438\u0449\u0451\u043d",
    "v3.forma.skills.badgeReadOnly": "read-only",
    "v3.forma.skills.badgeAdapterOnly": "\u0442\u043e\u043b\u044c\u043a\u043e \u0430\u0434\u0430\u043f\u0442\u0435\u0440",
    "v3.forma.skills.badgeOverrides": "\u043f\u0435\u0440\u0435\u043a\u0440\u044b\u0432\u0430\u0435\u0442 {layers}",
    "v3.forma.skills.badgeShadowedBy": "\u043f\u0435\u0440\u0435\u043a\u0440\u044b\u0442: {layer}",
    "v3.forma.skills.layerCore": "\u044f\u0434\u0440\u043e",
    "v3.forma.skills.layerProject": "\u043f\u0440\u043e\u0435\u043a\u0442",
    "v3.forma.skills.layerHarness": "\u0445\u0430\u0440\u043d\u0435\u0441\u0441",
    "v3.forma.skills.modalLayer": "\u0421\u043b\u043e\u0439 \u0438 \u043f\u0440\u0438\u043e\u0440\u0438\u0442\u0435\u0442",
    "v3.forma.skills.modalPolicy": "\u041f\u043e\u043b\u0438\u0442\u0438\u043a\u0430",
    "v3.forma.skills.modalOrigin": "\u0418\u0441\u0442\u043e\u0447\u043d\u0438\u043a \u0445\u0430\u0440\u043d\u0435\u0441\u0441\u0430",
    "v3.forma.skills.modalConsumers": "\u041f\u043e\u0442\u0440\u0435\u0431\u0438\u0442\u0435\u043b\u0438",
    "v3.forma.skills.modalRoles": "\u041f\u0440\u0438\u0432\u044f\u0437\u0430\u043d\u043d\u044b\u0435 \u0440\u043e\u043b\u0438",
    "v3.forma.skills.secEmpty": "\u0412 \u044d\u0442\u043e\u043c \u0441\u043b\u043e\u0435 \u043d\u0435\u0442 \u0441\u043a\u0438\u043b\u043b\u043e\u0432 \u043f\u043e \u0442\u0435\u043a\u0443\u0449\u0435\u043c\u0443 \u0444\u0438\u043b\u044c\u0442\u0440\u0443.",
    "v3.forma.mcp.kpiAll": "\u0412\u0441\u0435 \u043a\u043e\u043d\u043d\u0435\u043a\u0442\u043e\u0440\u044b",
    "v3.forma.mcp.kpiMcp": "MCP-\u0441\u0435\u0440\u0432\u0435\u0440\u044b",
    "v3.forma.mcp.kpiApi": "API-\u043c\u043e\u0441\u0442\u044b",
    "v3.forma.mcp.kpiPlugin": "\u041f\u043b\u0430\u0433\u0438\u043d\u044b",
    "v3.forma.mcp.secretNotice": "\u0417\u0430\u043f\u0440\u0435\u0442 15: \u0437\u043d\u0430\u0447\u0435\u043d\u0438\u044f \u0441\u0435\u043a\u0440\u0435\u0442\u043e\u0432 \u043d\u0438\u043a\u043e\u0433\u0434\u0430 \u043d\u0435 \u0447\u0438\u0442\u0430\u044e\u0442\u0441\u044f \u0438 \u043d\u0435 \u043f\u043e\u043a\u0430\u0437\u044b\u0432\u0430\u044e\u0442\u0441\u044f \u2014 \u0442\u043e\u043b\u044c\u043a\u043e \u0438\u043c\u0435\u043d\u0430 \u043f\u0435\u0440\u0435\u043c\u0435\u043d\u043d\u044b\u0445 .env \u0438 \u0441\u0442\u0430\u0442\u0443\u0441 SET/MISSING.",
    "v3.forma.mcp.envSet": "\u0417\u0410\u0414\u0410\u041d",
    "v3.forma.mcp.envMissing": "\u041d\u0415\u0422",
    "v3.forma.mcp.howTo": "\u041f\u043e\u0434\u043a\u043b\u044e\u0447\u0435\u043d\u0438\u0435",
    "v3.forma.mcp.usedBy": "\u0418\u0441\u043f\u043e\u043b\u044c\u0437\u0443\u044e\u0442",
    "v3.forma.scripts.kpiAll": "\u0421\u043a\u0440\u0438\u043f\u0442\u044b \u0438 \u0445\u0443\u043a\u0438",
    "v3.forma.scripts.kpiProtocol": "CLI \u043f\u0440\u043e\u0442\u043e\u043a\u043e\u043b\u0430",
    "v3.forma.scripts.kpiBoard": "\u0414\u043e\u0441\u043a\u0430 \u0438 \u0441\u0438\u043d\u0445\u0440.",
    "v3.forma.scripts.kpiHooks": "\u0425\u0443\u043a\u0438 \u0434\u0432\u0438\u0436\u043a\u043e\u0432",
    "v3.forma.scripts.flags": "\u0424\u043b\u0430\u0433\u0438 CLI",
    "v3.forma.scripts.preview": "\u0417\u0430\u0433\u043e\u043b\u043e\u0432\u043e\u043a \u0444\u0430\u0439\u043b\u0430",
    "v3.forma.guards.kpiTotal": "\u041f\u0440\u0430\u0432\u0438\u043b \u0441\u0442\u0440\u0430\u0436\u0435\u0439",
    "v3.forma.guards.kpiHard": "\u0416\u0451\u0441\u0442\u043a\u0438\u0435 \u0441\u0442\u0440\u0430\u0436\u0438",
    "v3.forma.guards.kpiChecks": "\u041f\u0440\u043e\u0432\u0435\u0440\u043a\u0438 \u0434\u043e\u0441\u043a\u0438",
    "v3.forma.guards.kpiEvents": "\u0421\u043e\u0431\u044b\u0442\u0438\u0439 \u0432 \u0436\u0443\u0440\u043d\u0430\u043b\u0435",
    "v3.forma.guards.hardTitle": "\u0416\u0451\u0441\u0442\u043a\u0438\u0435 \u0441\u0442\u0440\u0430\u0436\u0438 (.forma/rules/guard-*.cjs)",
    "v3.forma.guards.checksTitle": "\u041f\u0440\u043e\u0432\u0435\u0440\u043a\u0438 \u0434\u043e\u0441\u043a\u0438 (.forma/board/checks/*.cjs)",
    "v3.forma.guards.events": "\u0441\u043e\u0431\u044b\u0442\u0438\u0439",
    "v3.forma.guards.pass": "Pass",
    "v3.forma.guards.block": "Block",
    "v3.forma.guards.warn": "Warn",
    "v3.forma.guards.blockRate": "\u0414\u043e\u043b\u044f \u0431\u043b\u043e\u043a\u043e\u0432",
    "v3.forma.guards.matrixTitle": "\u041c\u0430\u0442\u0440\u0438\u0446\u0430 \u0441\u0442\u0440\u0430\u0436\u0435\u0439 \u043f\u043e \u0434\u0432\u0438\u0436\u043a\u0430\u043c (guard-matrix.json)",
    "v3.forma.guards.matrixSub": "\u041f\u043b\u0430\u0442\u0444\u043e\u0440\u043c\u0435\u043d\u043d\u044b\u0435 \u0445\u0443\u043a\u0438 \u0438 \u0434\u0438\u0441\u0446\u0438\u043f\u043b\u0438\u043d\u0430\u0440\u043d\u044b\u0435 \u043f\u0440\u0430\u0432\u0438\u043b\u0430 \u043f\u043e \u0434\u0432\u0438\u0436\u043a\u0430\u043c \u043f\u0440\u043e\u0435\u043a\u0442\u0430.",
    "v3.forma.guards.activityTitle": "\u0410\u043a\u0442\u0438\u0432\u043d\u043e\u0441\u0442\u044c \u0441\u0442\u0440\u0430\u0436\u0435\u0439 \u0438 \u0441\u0440\u0430\u0431\u0430\u0442\u044b\u0432\u0430\u043d\u0438\u044f",
    "v3.forma.guards.activitySub": "\u0421\u0447\u0451\u0442\u0447\u0438\u043a\u0438 pass / block / warn \u0438 \u0440\u0430\u0441\u043f\u0440\u0435\u0434\u0435\u043b\u0435\u043d\u0438\u0435 \u043f\u043e \u0434\u0432\u0438\u0436\u043a\u0430\u043c \u0438\u0437 guard-events.jsonl.",
    "v3.forma.guards.byEngineTitle": "\u0421\u043e\u0431\u044b\u0442\u0438\u044f \u043f\u043e \u0434\u0432\u0438\u0436\u043a\u0430\u043c",
    "v3.forma.guards.prohMapTitle": "\u0417\u0430\u043f\u0440\u0435\u0442 -> \u0421\u0442\u0440\u0430\u0436 -> \u0421\u043e\u0431\u044b\u0442\u0438\u044f",
    "v3.forma.guards.prohMapSub": "\u041f\u0440\u044f\u043c\u0430\u044f \u0441\u0432\u044f\u0437\u043a\u0430 20 \u043f\u043e\u0441\u0442\u043e\u044f\u043d\u043d\u044b\u0445 \u0437\u0430\u043f\u0440\u0435\u0442\u043e\u0432 \u0441\u043e \u0441\u0442\u0440\u0430\u0436\u0430\u043c\u0438 \u0438 \u0441\u043e\u0431\u044b\u0442\u0438\u044f\u043c\u0438 \u0436\u0443\u0440\u043d\u0430\u043b\u0430.",
    "v3.forma.guards.colEngine": "\u0414\u0432\u0438\u0436\u043e\u043a",
    "v3.forma.guards.colProh": "\u0417\u0430\u043f\u0440\u0435\u0442",
    "v3.forma.guards.colGuards": "\u0421\u0442\u0440\u0430\u0436 / \u041f\u0440\u043e\u0432\u0435\u0440\u043a\u0430",
    "v3.forma.guards.colEvents": "\u0421\u043e\u0431\u044b\u0442\u0438\u044f",
    "v3.forma.guards.colStatus": "\u0421\u0442\u0430\u0442\u0443\u0441",
    "v3.forma.guards.disciplineOnly": "\u0434\u0438\u0441\u0446\u0438\u043f\u043b\u0438\u043d\u0430",
    "v3.forma.tree.title": "\u0414\u0435\u0440\u0435\u0432\u043e Forma",
    "v3.forma.tree.badge": "5+5 \u00b7 \u041f\u0440\u0438\u043d\u0446\u0438\u043f \u0432\u043e\u0441\u0442\u0440\u0435\u0431\u043e\u0432\u0430\u043d\u043d\u043e\u0441\u0442\u0438",
    "v3.forma.tree.versionDrift": "\u0414\u0440\u0435\u0439\u0444 \u0432\u0435\u0440\u0441\u0438\u0439: \u043f\u0440\u043e\u0442\u043e\u043a\u043e\u043b v{p} != \u043c\u0430\u043d\u0438\u0444\u0435\u0441\u0442 v{m}",
    "v3.forma.tree.flt.all": "\u0412\u0441\u0451 \u0434\u0435\u0440\u0435\u0432\u043e",
    "v3.forma.tree.flt.startup": "\u0421\u0442\u0430\u0440\u0442 (~{n} \u0441\u0442\u0440\u043e\u043a)",
    "v3.forma.tree.flt.solo": "\u0421\u043e\u043b\u043e (\u042d\u043f\u0438\u043a 9)",
    "v3.forma.tree.flt.flow": "\u0421\u043b\u043e\u0436\u043d\u0430\u044f \u0437\u0430\u0434\u0430\u0447\u0430",
    "v3.forma.tree.flt.helpers": "5 \u041f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432 (JSON)",
    "v3.forma.tree.flt.lazy": "0 \u0442\u043e\u043a\u0435\u043d\u043e\u0432 \u0432 \u043f\u0440\u043e\u0441\u0442\u043e\u0435",
    "v3.forma.tree.searchPh": "\u041f\u043e\u0438\u0441\u043a \u0443\u0437\u043b\u0430, \u0442\u0440\u0438\u0433\u0433\u0435\u0440\u0430, \u0444\u0430\u0439\u043b\u0430...",
    "v3.forma.tree.fit": "\u0412\u043f\u0438\u0441\u0430\u0442\u044c",
    "v3.forma.tree.zone.crown": "\u041a\u0420\u041e\u041d\u0410 \u00b7 {n} ON-DEMAND \u041b\u0418\u0421\u0422\u041e\u0412 (\u0422\u041e\u041b\u042c\u041a\u041e \u041f\u041e \u0421\u041e\u0411\u042b\u0422\u0418\u042e \u2014 0 \u0422\u041e\u041a\u0415\u041d\u041e\u0412 \u0412 \u041f\u0420\u041e\u0421\u0422\u041e\u0415)",
    "v3.forma.tree.zone.nodes": "\u0412\u0415\u0422\u0412\u0418 \u00b7 5 \u0423\u041f\u0420\u0410\u0412\u041b\u042f\u042e\u0429\u0418\u0425 \u0423\u0417\u041b\u041e\u0412",
    "v3.forma.tree.zone.helpers": "\u041e\u0420\u0411\u0418\u0422\u0410 \u00b7 5 \u041f\u041e\u041c\u041e\u0429\u041d\u0418\u041a\u041e\u0412 (\u041d\u0415 \u0427\u0418\u0422\u0410\u042e\u0422 \u0417\u0410\u041a\u041e\u041d \u00b7 \u0421\u0422\u0420\u041e\u0413\u0418\u0419 JSON)",
    "v3.forma.tree.zone.lazy": "\u0418\u041d\u0421\u0422\u0420\u0423\u041c\u0415\u041d\u0422\u042b \u041f\u041e \u0412\u041e\u0421\u0422\u0420\u0415\u0411\u041e\u0412\u0410\u041d\u041d\u041e\u0421\u0422\u0418 (0 \u0422\u041e\u041a\u0415\u041d\u041e\u0412 \u0412 \u041f\u0420\u041e\u0421\u0422\u041e\u0415)",
    "v3.forma.tree.zone.roots": "\u041a\u041e\u0420\u041d\u0418 \u00b7 \u0422\u041e, \u0427\u0422\u041e \u041f\u0418\u0422\u0410\u0415\u0422 \u0421\u0418\u0421\u0422\u0415\u041c\u0423 (AGENTS.MD \u00a71\u20137 + BOARDS.JSON + PROJECT.MD + RULES.MD)",
    "v3.forma.tree.pill.start": "\u0421\u0422\u0410\u0420\u0422",
    "v3.forma.tree.pill.node": "\u0423\u0417\u0415\u041b",
    "v3.forma.tree.pill.json": "JSON",
    "v3.forma.tree.pill.lazy": "0 \u0422\u041e\u041a.",
    "v3.forma.tree.legend.trunk": "\u0421\u0442\u0432\u043e\u043b (AGENTS.md)",
    "v3.forma.tree.legend.root": "\u041a\u043e\u0440\u043d\u0438 (\u0417\u0430\u043a\u043e\u043d \u00a71\u20137, boards.json, PROJECT.md, RULES.md)",
    "v3.forma.tree.legend.node": "5 \u0423\u0437\u043b\u043e\u0432 (\u0443\u043f\u0440\u0430\u0432\u043b\u0435\u043d\u0438\u0435)",
    "v3.forma.tree.legend.helper": "5 \u041f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432 (\u0441\u0442\u0440\u043e\u0433\u0438\u0439 JSON)",
    "v3.forma.tree.legend.lazy": "\u0418\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442\u044b \u043f\u043e \u0432\u043e\u0441\u0442\u0440\u0435\u0431\u043e\u0432\u0430\u043d\u043d\u043e\u0441\u0442\u0438 (0 \u0442\u043e\u043a\u0435\u043d\u043e\u0432)",
    "v3.forma.tree.legend.leaf": "{n} On-demand \u043b\u0438\u0441\u0442\u043e\u0432",
    "v3.forma.tree.insp.defaultTitle": "\u041f\u0440\u0438\u043d\u0446\u0438\u043f \u0432\u043e\u0441\u0442\u0440\u0435\u0431\u043e\u0432\u0430\u043d\u043d\u043e\u0441\u0442\u0438",
    "v3.forma.tree.insp.whyTitle": "\u041f\u043e\u0447\u0435\u043c\u0443 \u0441\u0438\u0441\u0442\u0435\u043c\u0430 \u043b\u0451\u0433\u043a\u0430\u044f, \u0430 \u043d\u0435 \u0442\u044f\u0436\u0451\u043b\u0430\u044f",
    "v3.forma.tree.insp.whyStart": "\u041d\u0430 \u0441\u0442\u0430\u0440\u0442\u0435 \u0433\u0440\u0443\u0437\u044f\u0442\u0441\u044f \u0440\u043e\u0432\u043d\u043e {files} \u0444\u0430\u0439\u043b\u0430 (~{startup} \u0441\u0442\u0440\u043e\u043a): {f1} + {f2} + {f3}.",
    "v3.forma.tree.insp.whySolo": "\u041a\u043e\u0440\u043e\u0442\u043a\u0430\u044f \u0437\u0430\u0434\u0430\u0447\u0430 \u0438\u0434\u0451\u0442 \u0441\u043e\u043b\u043e \u0432 \u042d\u043f\u0438\u043a\u0435 9 (Intent -> \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 -> \u0441\u0434\u0435\u043b\u0430\u043b -> \u0437\u0430\u043a\u0440\u044b\u043b) \u2014 \u0431\u0435\u0437 Spec, Kit, Plumb \u0438 \u0432\u043e\u043b\u043d.",
    "v3.forma.tree.insp.whyLazy": "\u0421\u043a\u0438\u043b\u043b\u044b ({skills}), \u0441\u043a\u0440\u0438\u043f\u0442\u044b ({scripts}), \u0445\u0443\u043a\u0438 \u0438 \u0433\u0435\u0439\u0442\u044b ({hooks}), \u0440\u043e\u043b\u0438 Run ({roles}) \u0438 on-demand ({leaves}) \u043b\u0435\u0436\u0430\u0442 \u043d\u0430 \u0434\u0438\u0441\u043a\u0435 \u0441 0 \u0440\u0430\u0441\u0445\u043e\u0434\u043e\u043c \u0442\u043e\u043a\u0435\u043d\u043e\u0432 \u0438 \u0432\u043a\u043b\u044e\u0447\u0430\u044e\u0442\u0441\u044f \u0442\u043e\u043b\u044c\u043a\u043e \u043f\u043e \u0441\u043e\u0431\u044b\u0442\u0438\u044e.",
    "v3.forma.tree.insp.openTitle": "\u041f\u0435\u0440\u0435\u0445\u043e\u0434 \u0432 \u0440\u0430\u0437\u0434\u0435\u043b\u044b \u0438 \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044e",
    "v3.forma.tree.insp.openBody": "\u041d\u0430\u0436\u043c\u0438\u0442\u0435 \u043d\u0430 \u043b\u044e\u0431\u043e\u0439 \u0443\u0437\u0435\u043b, \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a, \u043a\u043e\u0440\u0435\u043d\u044c, \u0438\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442 \u0438\u043b\u0438 \u043b\u0438\u0441\u0442 \u0434\u0435\u0440\u0435\u0432\u0430 \u2014 \u0432 \u0438\u043d\u0441\u043f\u0435\u043a\u0442\u043e\u0440\u0435 \u043f\u043e\u044f\u0432\u044f\u0442\u0441\u044f \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d\u043d\u044b\u0439 \u043f\u0443\u0442\u044c, \u043a\u043d\u043e\u043f\u043a\u0430 \u043e\u0442\u043a\u0440\u044b\u0442\u0438\u044f \u0440\u0430\u0437\u0434\u0435\u043b\u0430 \u0434\u0430\u0448\u0431\u043e\u0440\u0434\u0430 \u0438 \u0441\u0441\u044b\u043b\u043a\u0430 \u043d\u0430 \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044e.",
    "v3.forma.tree.insp.jump": "\u041e\u0442\u043a\u0440\u044b\u0442\u044c \u0440\u0430\u0437\u0434\u0435\u043b: {label}",
    "v3.forma.tree.insp.docsLink": "\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f: {label}",
    "v3.forma.tree.insp.layer": "\u0421\u043b\u043e\u0439",
    "v3.forma.tree.insp.size": "\u041e\u0431\u044a\u0451\u043c",
    "v3.forma.tree.insp.epic": "\u042d\u043f\u0438\u043a / \u0417\u043e\u043d\u0430",
    "v3.forma.tree.insp.readsLaw": "\u0427\u0438\u0442\u0430\u0435\u0442 AGENTS.md",
    "v3.forma.tree.insp.when": "\u041a\u043e\u0433\u0434\u0430 \u0432\u043a\u043b\u044e\u0447\u0430\u0435\u0442\u0441\u044f (\u0432\u043e\u0441\u0442\u0440\u0435\u0431\u043e\u0432\u0430\u043d\u043d\u043e\u0441\u0442\u044c)",
    "v3.forma.tree.insp.desc": "\u041d\u0430\u0437\u043d\u0430\u0447\u0435\u043d\u0438\u0435",
    "v3.forma.tree.insp.path": "\u041f\u0443\u0442\u044c",
    "v3.forma.tree.insp.links": "\u0421\u0432\u044f\u0437\u0438 ({n})",
    "v3.forma.tree.type.trunk": "\u0421\u0442\u0432\u043e\u043b (\u0417\u0430\u043a\u043e\u043d)",
    "v3.forma.tree.type.root": "\u041a\u043e\u0440\u0435\u043d\u044c",
    "v3.forma.tree.type.node": "\u0423\u043f\u0440\u0430\u0432\u043b\u044f\u044e\u0449\u0438\u0439 \u0443\u0437\u0435\u043b",
    "v3.forma.tree.type.helper": "\u041f\u043e\u043c\u043e\u0449\u043d\u0438\u043a (JSON)",
    "v3.forma.tree.type.lazy": "\u0418\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442 \u043f\u043e \u0432\u043e\u0441\u0442\u0440\u0435\u0431\u043e\u0432\u0430\u043d\u043d\u043e\u0441\u0442\u0438",
    "v3.forma.tree.type.leaf": "On-demand \u043b\u0438\u0441\u0442",
    "v3.forma.tree.unit.lines": "\u0441\u0442\u0440\u043e\u043a",
    "v3.forma.tree.unit.items": "\u0448\u0442.",
    "v3.forma.tree.fallbackNote": "\u0416\u0438\u0432\u043e\u0439 treeModel \u043d\u0435\u0434\u043e\u0441\u0442\u0443\u043f\u0435\u043d; \u043f\u043e\u043a\u0430\u0437\u0430\u043d\u0430 \u0440\u0435\u0437\u0435\u0440\u0432\u043d\u0430\u044f \u0441\u0432\u043e\u0434\u043a\u0430.",
    "v3.forma.tree.engineLabel": "\u0414\u0432\u0438\u0436\u043e\u043a:",
    "v3.forma.tree.run.readsLaw": "\u041d\u0435\u0442 (omitClaudeMd + Core Execution Law)"
  };
  /* __V3_GGF_I18N_END__ */

  if (root.FORMA_V3_SHELL && typeof root.FORMA_V3_SHELL.registerStrings === 'function') {
    root.FORMA_V3_SHELL.registerStrings('en', V3_GGF_EN);
    root.FORMA_V3_SHELL.registerStrings('ru', V3_GGF_RU);
  }

  function getUiLang(ctx) {
    if (ctx && (ctx.lang === 'ru' || ctx.lang === 'en')) return ctx.lang;
    if (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) {
      var l = String(document.documentElement.lang).toLowerCase();
      if (l.indexOf('ru') === 0) return 'ru';
      if (l.indexOf('en') === 0) return 'en';
    }
    return 'en';
  }

  function tr(key, fallback, vars) {
    if (typeof root.v3t === 'function') return root.v3t(key, fallback, vars);
    var lang = getUiLang();
    var dict = lang === 'ru' ? V3_GGF_RU : V3_GGF_EN;
    var s = Object.prototype.hasOwnProperty.call(dict, key)
      ? dict[key]
      : (fallback !== undefined ? String(fallback) : String(key));
    if (vars) {
      s = s.replace(/\{(\w+)\}/g, function (m, k) {
        return Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m;
      });
    }
    return s;
  }

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtNum(n) {
    var v = Number(n || 0);
    if (!isFinite(v)) return '0';
    return Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  function fmtTok(n) {
    var v = Number(n || 0);
    if (!isFinite(v) || v <= 0) return '0';
    if (v >= 1e9) return (v / 1e9).toFixed(2) + 'B';
    if (v >= 1e6) return (v / 1e6).toFixed(1) + 'M';
    if (v >= 1e3) return (v / 1e3).toFixed(1) + 'K';
    return String(Math.round(v));
  }

  function fmtUsd(n) {
    var v = Number(n || 0);
    if (!isFinite(v) || v <= 0) return '$0.00';
    return '$' + (v < 0.01 ? v.toFixed(4) : v.toFixed(2));
  }

  function fmtDur(sec) {
    var s = Math.round(Number(sec || 0));
    if (!isFinite(s) || s <= 0) return '0s';
    if (s < 60) return s + 's';
    var m = Math.floor(s / 60);
    if (m < 60) return m + 'm';
    var h = Math.floor(m / 60);
    var rm = m % 60;
    return rm > 0 ? (h + 'h ' + rm + 'm') : (h + 'h');
  }

  function pct(done, total) {
    var t = Number(total) || 0;
    if (t <= 0) return 0;
    return Math.max(0, Math.min(100, Math.round(((Number(done) || 0) / t) * 100)));
  }

  function trimText(s, maxLen) {
    var out = String(s || '').replace(/\s+/g, ' ').trim();
    if (!maxLen || out.length <= maxLen) return out;
    return out.slice(0, maxLen - 1).trim() + '\u2026';
  }

  function initials(str) {
    var clean = String(str || 'FM').replace(/^run-/, '').replace(/[^A-Za-z0-9\s_-]/g, ' ').trim();
    var parts = clean.split(/[\s_-]+/).filter(Boolean);
    if (!parts.length) return 'FM';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  function getState(passed) {
    return passed || root.FORMA_V3_STATE || {};
  }

  function getProjectName(state) {
    return (state && state.project && state.project.name) || tr('v3.brand.fallback', 'Forma City');
  }

  function copyText(text, btnEl) {
    var doneLabel = tr('v3.ggf.common.copied', 'Copied');
    var origLabel = btnEl ? btnEl.textContent : '';
    var markDone = function () {
      if (!btnEl) return;
      btnEl.textContent = doneLabel;
      btnEl.classList.add('primary');
      setTimeout(function () {
        btnEl.textContent = origLabel;
        btnEl.classList.remove('primary');
      }, 1300);
    };
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(String(text || '')).then(markDone).catch(function () {
        fallbackCopy(text);
        markDone();
      });
    } else {
      fallbackCopy(text);
      markDone();
    }
  }

  function fallbackCopy(val) {
    try {
      var ta = document.createElement('textarea');
      ta.value = String(val || '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    } catch (_e) { /* ignore */ }
  }

  // ---- Scoped CSS (warm parchment v3 theme) ----------------------------------------------------

  function injectStyles() {
    if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      '.v3ggf-stack{display:grid;gap:12px;}',
      '.v3ggf-bar{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;background:var(--paper,#f6f0e3);border:1px solid var(--line,#d8ccb5);border-radius:12px;padding:10px 13px;}',
      '.v3ggf-title-wrap{display:grid;gap:2px;}',
      '.v3ggf-eyebrow{font:700 10px var(--font-mono,monospace);letter-spacing:.06em;text-transform:uppercase;color:var(--muted,#6e6250);}',
      '.v3ggf-title{margin:0;font-size:16px;font-weight:700;color:var(--ink,#242019);}',
      '.v3ggf-sub{font-size:11.5px;color:var(--muted,#6e6250);}',
      '.v3ggf-tabs{display:inline-flex;flex-wrap:wrap;gap:3px;background:#ece3d1;padding:3px;border-radius:9px;border:1px solid var(--line,#d8ccb5);}',
      '.v3ggf-tab{appearance:none;border:0;background:transparent;color:var(--muted,#6e6250);font:600 11.5px var(--font-sans,sans-serif);padding:5px 10px;border-radius:6px;cursor:pointer;white-space:nowrap;transition:background .15s,color .15s;}',
      '.v3ggf-tab:hover{color:var(--ink,#242019);background:rgba(255,253,248,.7);}',
      '.v3ggf-tab.active{color:var(--ink,#242019);background:var(--card,#fffdf8);box-shadow:0 1px 2px rgba(36,32,25,.12);}',
      '.v3ggf-cnt{display:inline-block;margin-left:4px;padding:0 5px;border-radius:999px;font:600 9.5px var(--font-mono,monospace);background:#e7ddca;color:var(--muted,#6e6250);}',
      '.v3ggf-tab.active .v3ggf-cnt{background:var(--winter-soft,#e3edf4);color:var(--winter,#2b5f8c);}',
      '.v3ggf-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:10px;}',
      '.v3ggf-kpi{background:var(--paper,#f6f0e3);border:1px solid var(--line,#d8ccb5);border-radius:12px;padding:11px 13px;display:grid;gap:3px;}',
      '.v3ggf-kpi.clickable{appearance:none;text-align:left;cursor:pointer;font:inherit;color:inherit;transition:border-color .15s,transform .12s;}',
      '.v3ggf-kpi.clickable:hover{border-color:var(--accent,#b85a27);transform:translateY(-1px);}',
      '.v3ggf-kpi.clickable.on{border-color:var(--accent,#b85a27);box-shadow:0 0 0 2px rgba(184,90,39,.16);background:var(--card,#fffdf8);}',
      '.v3ggf-kpi-l{font-size:10.5px;color:var(--muted,#6e6250);font-weight:600;}',
      '.v3ggf-kpi-v{font:700 22px/1.1 var(--font-mono,monospace);color:var(--ink,#242019);font-variant-numeric:tabular-nums;}',
      '.v3ggf-kpi-s{font-size:10.5px;color:var(--muted,#6e6250);}',
      '.v3ggf-kpi.green{background:linear-gradient(180deg,var(--spring-soft,#e6f0e6),var(--paper,#f6f0e3));border-color:#b5ceb5;}',
      '.v3ggf-kpi.green .v3ggf-kpi-v{color:var(--spring,#3b8252);}',
      '.v3ggf-kpi.amber{background:linear-gradient(180deg,var(--autumn-soft,#f6e9d7),var(--paper,#f6f0e3));border-color:#e0bfa0;}',
      '.v3ggf-kpi.amber .v3ggf-kpi-v{color:var(--autumn,#b47d28);}',
      '.v3ggf-kpi.blue{background:linear-gradient(180deg,var(--winter-soft,#e3edf4),var(--paper,#f6f0e3));border-color:#b4cad8;}',
      '.v3ggf-kpi.blue .v3ggf-kpi-v{color:var(--winter,#2b5f8c);}',
      '.v3ggf-kpi.accent{background:linear-gradient(180deg,#f8e9df,var(--paper,#f6f0e3));border-color:#dfb49b;}',
      '.v3ggf-kpi.accent .v3ggf-kpi-v{color:var(--accent,#b85a27);}',
      '.v3ggf-pill{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;font:600 10.5px var(--font-mono,monospace);background:#e7ddca;border:1px solid var(--line,#d8ccb5);color:var(--ink,#242019);white-space:nowrap;}',
      '.v3ggf-pill.green{background:var(--spring-soft,#e6f0e6);border-color:#b5ceb5;color:var(--spring,#3b8252);}',
      '.v3ggf-pill.amber{background:var(--autumn-soft,#f6e9d7);border-color:#e0bfa0;color:#7a4214;}',
      '.v3ggf-pill.blue{background:var(--winter-soft,#e3edf4);border-color:#b4cad8;color:var(--winter,#2b5f8c);}',
      '.v3ggf-pill.accent{background:#fbe8dc;border-color:#dfa785;color:var(--accent,#b85a27);}',
      '.v3ggf-pill.bad{background:#fee2e2;border-color:#f2b5b5;color:#b91c1c;}',
      '.v3ggf-btn{appearance:none;border:1px solid var(--line,#d8ccb5);background:var(--card,#fffdf8);color:var(--ink,#242019);font:600 11.5px var(--font-sans,sans-serif);padding:5px 11px;border-radius:8px;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:5px;}',
      '.v3ggf-btn:hover{background:#efe7d7;border-color:#b7a88e;}',
      '.v3ggf-btn.primary{background:var(--accent,#b85a27);border-color:var(--accent,#b85a27);color:#fff;}',
      '.v3ggf-btn.active{background:#2d261d;border-color:#2d261d;color:#f8f3e8;}',
      '.v3ggf-filters{display:flex;flex-wrap:wrap;gap:7px;align-items:center;}',
      '.v3ggf-input,.v3ggf-select{background:var(--card,#fffdf8);border:1px solid var(--line,#d8ccb5);border-radius:8px;padding:5.5px 10px;font:500 12px var(--font-sans,sans-serif);color:var(--ink,#242019);outline:none;}',
      '.v3ggf-input:focus,.v3ggf-select:focus{border-color:var(--accent,#b85a27);}',
      '.v3ggf-input{min-width:190px;flex:1 1 200px;}',
      '.v3ggf-progress{height:7px;border-radius:999px;background:#e3d8c4;overflow:hidden;}',
      '.v3ggf-progress>span{display:block;height:100%;border-radius:999px;background:var(--spring,#3b8252);}',
      '.v3ggf-progress.amber>span{background:var(--autumn,#b47d28);}',
      '.v3ggf-progress.blue>span{background:var(--winter,#2b5f8c);}',
      '.v3ggf-panel{background:var(--paper,#f6f0e3);border:1px solid var(--line,#d8ccb5);border-radius:12px;padding:12px 14px;display:grid;gap:10px;align-content:start;}',
      '.v3ggf-panel-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;}',
      '.v3ggf-panel-head h3{margin:0;font-size:14px;font-weight:700;color:var(--ink,#242019);}',
      '.v3ggf-svg-wrap{background:var(--card,#fffdf8);border:1px solid var(--line,#d8ccb5);border-radius:11px;padding:10px;overflow:hidden;}',
      '.v3ggf-svg-wrap svg{display:block;width:100%;height:auto;}',
      '.v3ggf-grid-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start;}',
      '@media(max-width:960px){.v3ggf-grid-2{grid-template-columns:1fr;}}',
      '.v3ggf-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:10px;}',
      '.v3ggf-card{background:var(--card,#fffdf8);border:1px solid var(--line,#d8ccb5);border-radius:12px;padding:12px;display:grid;gap:8px;align-content:start;min-width:0;overflow:hidden;}',
      '.v3ggf-card .v3ggf-panel-head{flex-wrap:wrap;min-width:0;}',
      '.v3ggf-card .v3ggf-panel-head strong{min-width:0;overflow-wrap:anywhere;}',
      '.v3ggf-card .v3ggf-panel-head .v3ggf-pill{flex-shrink:0;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis;}',
      '.v3ggf-card .v3ggf-panel-head .v3ggf-btn{flex-shrink:0;}',
      '.v3ggf-card.clickable{cursor:pointer;text-align:left;font:inherit;color:inherit;transition:transform .12s,border-color .15s,box-shadow .15s;}',
      '.v3ggf-card.clickable:hover{transform:translateY(-1px);border-color:var(--accent,#b85a27);box-shadow:0 4px 12px rgba(36,32,25,.08);}',
      '.v3ggf-table-wrap{overflow:auto;max-height:480px;border:1px solid var(--line,#d8ccb5);border-radius:10px;background:var(--card,#fffdf8);}',
      '.v3ggf-table{width:100%;border-collapse:collapse;font-size:12px;}',
      '.v3ggf-table th,.v3ggf-table td{padding:7px 9px;border-bottom:1px solid #e6dbc5;text-align:left;vertical-align:top;}',
      '.v3ggf-table thead th{background:#f3ece0;font-size:10.5px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted,#6e6250);position:sticky;top:0;z-index:2;}',
      '.v3ggf-table tbody tr.clickable{cursor:pointer;}',
      '.v3ggf-table tbody tr.clickable:hover td{background:#f6efe1;}',
      '.v3ggf-empty{padding:20px;text-align:center;color:var(--muted,#6e6250);font-size:12.5px;background:var(--card,#fffdf8);border:1px dashed var(--line,#d8ccb5);border-radius:10px;}',
      '.v3ggf-note{font-size:11.5px;color:var(--muted,#6e6250);background:#f6f0e3;border:1px solid #e4d8c2;border-radius:8px;padding:8px 10px;line-height:1.4;}',
      '.v3ggf-stage{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(260px,0.85fr);gap:12px;align-items:start;}',
      '@media(max-width:980px){.v3ggf-stage{grid-template-columns:1fr;}}',
      '.v3ggf-node-g{cursor:pointer;}',
      '.v3ggf-node-g:hover circle,.v3ggf-node-g:hover rect{stroke:var(--accent,#b85a27);stroke-width:2.4;}',
      '.v3ggf-node-g.selected circle,.v3ggf-node-g.selected rect{stroke:var(--accent,#b85a27);stroke-width:2.8;}',
      '.v3ggf-hero{background:linear-gradient(135deg,#f8f2e4 0%,#efe6d2 100%);border:1px solid var(--line,#d8ccb5);border-radius:14px;padding:15px 16px;display:grid;gap:10px;}',
      '.v3ggf-hero h2{margin:0;font-size:19px;font-weight:700;color:var(--ink,#242019);}',
      '.v3ggf-chips{display:flex;flex-wrap:wrap;gap:4px;}',
      '.v3ggf-chip{font:600 10px var(--font-mono,monospace);padding:2px 6px;border-radius:5px;background:#efe7d7;border:1px solid #ddd1ba;color:var(--ink,#242019);}',
      '.v3ggf-avatar{width:40px;height:40px;border-radius:50%;flex-shrink:0;display:grid;place-items:center;font:700 12px var(--font-mono,monospace);color:#fff;}',
      '.v3ggf-metrics4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;padding-top:7px;border-top:1px solid #e6dbc5;}',
      '.v3ggf-m-val{font:700 12px var(--font-mono,monospace);color:var(--ink,#242019);}',
      '.v3ggf-m-lbl{font-size:9.5px;color:var(--muted,#6e6250);}',
      '.v3ggf-chain{display:flex;flex-wrap:wrap;align-items:center;gap:4px;}',
      '.v3ggf-step{font:600 10px var(--font-mono,monospace);padding:2px 6px;border-radius:5px;background:#efe7d7;border:1px solid #d9ccb4;color:var(--ink,#242019);}',
      '.v3ggf-step.human{background:#fbe8dc;border-color:#dfa785;color:var(--accent,#b85a27);}',
      '.v3ggf-step.core{background:var(--winter-soft,#e3edf4);border-color:#b4cad8;color:var(--winter,#2b5f8c);}',
      '.v3ggf-cmd{font:500 11px var(--font-mono,monospace);background:#242019;color:#f4ebd9;border-radius:7px;padding:6px 9px;display:flex;justify-content:space-between;align-items:center;gap:8px;min-width:0;max-width:100%;overflow:hidden;}',
      '.v3ggf-cmd code{min-width:0;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.v3ggf-cmd .v3ggf-btn{flex-shrink:0;}',
      '.v3ggf-pre{font:500 11px/1.45 var(--font-mono,monospace);background:#242019;color:#f4ebd9;border-radius:8px;padding:10px 12px;overflow:auto;max-height:260px;margin:0;white-space:pre-wrap;}',
      '.v3ggf-bar-row{display:grid;grid-template-columns:86px minmax(0,1fr) 30px;align-items:center;gap:6px;font-size:11px;}',
      '.v3ggf-bar-track{height:6px;border-radius:999px;background:#e6dcc8;overflow:hidden;}',
      '.v3ggf-bar-fill{display:block;height:100%;border-radius:999px;}',
      '.v3ggf-tree-node{background:var(--card,#fffdf8);border:1px solid #e4d8c2;border-radius:8px;padding:7px 10px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:6px;}',
      '.ft2-wrap{--ft-bg:#f7f3ec;--ft-panel:#fffdf8;--ft-panel-2:#f1eadf;--ft-border:#dfd3c0;--ft-border-strong:#bfa98e;--ft-text:#242019;--ft-text-2:#4f463a;--ft-muted:#756858;--ft-trunk:#c95616;--ft-trunk-2:#9e3f0d;--ft-root:#6d28d9;--ft-node:#1d4ed8;--ft-helper:#047857;--ft-leaf:#756858;--ft-lazy:#2563eb;--ft-warn:#be123c;--ft-start:#047857;--ft-card-shadow:0 4px 14px rgba(36,32,25,.08);display:flex;flex-direction:column;border:1px solid var(--ft-border);border-radius:12px;overflow:hidden;background:var(--ft-bg);color:var(--ft-text);}',
      'body.theme-dark .ft2-wrap{--ft-bg:#0b0a09;--ft-panel:#141210;--ft-panel-2:#1d1a17;--ft-border:#2f2a25;--ft-border-strong:#4d443b;--ft-text:#f4ede5;--ft-text-2:#c6baae;--ft-muted:#9e9183;--ft-trunk:#ff6a1a;--ft-trunk-2:#ffa05a;--ft-root:#a78bfa;--ft-node:#86b4ff;--ft-helper:#72d49e;--ft-leaf:#9e9183;--ft-lazy:#60a5fa;--ft-warn:#fb7185;--ft-start:#72d49e;--ft-card-shadow:0 6px 20px rgba(0,0,0,.45);}',
      '.ft2-header{display:flex;align-items:center;gap:8px;padding:10px 14px;background:var(--ft-panel);border-bottom:1px solid var(--ft-border);flex-wrap:wrap;z-index:20;}',
      '.ft2-brand{font-weight:600;font-size:14.5px;display:flex;align-items:center;gap:8px;color:var(--ft-text);white-space:nowrap;}',
      '.ft2-badge{font-family:var(--font-mono,ui-monospace,Consolas,monospace);font-size:10.5px;font-weight:500;background:rgba(255,106,26,.14);color:var(--ft-trunk-2);border:1px solid rgba(255,106,26,.38);padding:2px 8px;border-radius:999px;white-space:nowrap;}',
      '.ft2-badge.ver{background:rgba(114,212,158,.14);color:var(--ft-start);border-color:rgba(114,212,158,.38);}',
      '.ft2-badge.drift{background:rgba(251,113,133,.18);color:var(--ft-warn);border-color:rgba(251,113,133,.5);font-weight:600;}',
      '.ft2-engine-wrap{display:inline-flex;align-items:center;gap:5px;font-family:var(--font-mono,ui-monospace,Consolas,monospace);font-size:11px;color:var(--ft-muted);white-space:nowrap;}',
      '.ft2-engine-select{appearance:auto;background:var(--ft-panel-2);color:var(--ft-text);border:1px solid var(--ft-border);border-radius:8px;padding:4px 8px;font-family:var(--font-mono,ui-monospace,Consolas,monospace);font-size:11px;font-weight:600;cursor:pointer;outline:none;transition:border-color .14s ease;}',
      '.ft2-engine-select:hover,.ft2-engine-select:focus{border-color:var(--ft-trunk);}',
      '.ft2-controls{display:flex;gap:5px;flex-wrap:wrap;align-items:center;}',
      '.ft2-chip{appearance:none;background:var(--ft-panel-2);color:var(--ft-text-2);border:1px solid var(--ft-border);border-radius:8px;padding:4.5px 9px;font-family:var(--font-mono,ui-monospace,Consolas,monospace);font-size:11px;cursor:pointer;transition:all .14s ease;white-space:nowrap;}',
      '.ft2-chip:hover{border-color:var(--ft-border-strong);color:var(--ft-text);}',
      '.ft2-chip.active{background:rgba(255,106,26,.18);border-color:var(--ft-trunk);color:var(--ft-text);font-weight:600;}',
      'body.theme-dark .ft2-chip.active{color:#fff;}',
      '.ft2-chip.start.active{background:rgba(114,212,158,.18);border-color:var(--ft-start);color:var(--ft-text);}',
      'body.theme-dark .ft2-chip.start.active{color:#fff;}',
      '.ft2-search{margin-left:auto;display:flex;gap:5px;align-items:center;flex-wrap:nowrap;}',
      '.ft2-search input{background:var(--ft-bg);color:var(--ft-text);border:1px solid var(--ft-border);border-radius:8px;padding:4.5px 10px;font-family:var(--font-mono,ui-monospace,Consolas,monospace);font-size:11.5px;width:205px;outline:none;}',
      '.ft2-search input:focus{border-color:var(--ft-trunk);}',
      '.ft2-main{display:flex;position:relative;overflow:hidden;height:70vh;min-height:580px;}',
      '@media(max-width:980px){.ft2-main{flex-direction:column;height:auto;}.ft2-stage{min-height:500px;}.ft2-inspector{width:100%!important;border-left:0!important;border-top:1px solid var(--ft-border);max-height:380px;}.ft2-search{margin-left:0;width:100%;}.ft2-search input{flex:1;}}',
      '.ft2-stage{flex:1;position:relative;overflow:hidden;cursor:grab;background:radial-gradient(circle at 44% 58%,rgba(255,106,26,.06),transparent 46%),radial-gradient(circle at 24% 25%,rgba(134,180,255,.05),transparent 42%),radial-gradient(circle at 80% 35%,rgba(114,212,158,.05),transparent 42%),linear-gradient(rgba(128,116,100,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(128,116,100,.06) 1px,transparent 1px);background-size:100% 100%,100% 100%,100% 100%,36px 36px,36px 36px;}',
      'body.theme-dark .ft2-stage{background:radial-gradient(circle at 44% 58%,rgba(255,106,26,.07),transparent 46%),radial-gradient(circle at 24% 25%,rgba(134,180,255,.05),transparent 42%),radial-gradient(circle at 80% 35%,rgba(114,212,158,.05),transparent 42%),linear-gradient(rgba(244,237,229,.025) 1px,transparent 1px),linear-gradient(90deg,rgba(244,237,229,.025) 1px,transparent 1px);background-size:100% 100%,100% 100%,100% 100%,36px 36px,36px 36px;}',
      '.ft2-stage:active{cursor:grabbing;}',
      '.ft2-world{position:absolute;top:0;left:0;width:2400px;height:1520px;transform-origin:0 0;}',
      '.ft2-edges{position:absolute;top:0;left:0;width:2400px;height:1520px;pointer-events:none;overflow:visible;}',
      '.ft2-zone{position:absolute;font-family:var(--font-mono,ui-monospace,Consolas,monospace);font-size:11px;font-weight:600;letter-spacing:1.2px;text-transform:uppercase;color:var(--ft-muted);opacity:.82;pointer-events:none;white-space:nowrap;}',
      '.ft2-card{position:absolute;transform:translate(-50%,-50%);background:var(--ft-panel);border:1.5px solid var(--ft-border);border-radius:12px;padding:9px 12px;min-width:154px;max-width:236px;cursor:pointer;transition:transform .14s ease,box-shadow .14s ease,opacity .2s ease;box-shadow:var(--ft-card-shadow);user-select:none;text-align:left;}',
      '.ft2-card:hover{transform:translate(-50%,-52%) scale(1.03);z-index:15;}',
      '.ft2-card.selected{box-shadow:0 0 0 2.5px var(--ft-trunk-2),0 10px 26px rgba(0,0,0,.35);z-index:18;}',
      '.ft2-card.dimmed{opacity:.14;}',
      '.ft2-card.trunk{border-color:var(--ft-trunk);background:linear-gradient(135deg,#fff3e8,#fffdf8);min-width:260px;max-width:290px;padding:14px 18px;box-shadow:0 0 28px rgba(201,86,22,.16);}',
      'body.theme-dark .ft2-card.trunk{background:linear-gradient(135deg,#27170d,#17120e);box-shadow:0 0 36px rgba(255,106,26,.22);}',
      '.ft2-card.root{border-color:rgba(109,40,217,.45);background:linear-gradient(135deg,#f5f0ff,#fffdf8);min-width:158px;max-width:210px;}',
      'body.theme-dark .ft2-card.root{border-color:rgba(167,139,250,.55);background:linear-gradient(135deg,#1b1724,#141218);}',
      '.ft2-card.node{border-color:rgba(29,78,216,.55);background:linear-gradient(135deg,#eef4ff,#fffdf8);min-width:196px;}',
      'body.theme-dark .ft2-card.node{border-color:rgba(134,180,255,.7);background:linear-gradient(135deg,#141d29,#12151a);}',
      '.ft2-card.helper{border-color:rgba(4,120,87,.58);border-style:dashed;background:linear-gradient(135deg,#edf9f3,#fffdf8);min-width:198px;}',
      'body.theme-dark .ft2-card.helper{border-color:rgba(114,212,158,.7);background:linear-gradient(135deg,#112119,#121714);}',
      '.ft2-card.lazy{border-color:rgba(37,99,235,.48);border-style:dotted;background:linear-gradient(135deg,#eff5ff,#fffdf8);min-width:215px;}',
      'body.theme-dark .ft2-card.lazy{border-color:rgba(96,165,250,.5);background:linear-gradient(135deg,#151923,#121317);}',
      '.ft2-card.leaf{border-color:rgba(117,104,88,.34);background:var(--ft-panel);padding:6px 10px;min-width:170px;max-width:216px;border-radius:9px;}',
      'body.theme-dark .ft2-card.leaf{border-color:rgba(158,145,131,.32);background:#141210;}',
      '.ft2-card-top{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:3px;}',
      '.ft2-card-title{font-size:12.5px;font-weight:600;color:var(--ft-text);}',
      '.ft2-card.leaf .ft2-card-title{font-size:10.8px;font-weight:500;font-family:var(--font-mono,ui-monospace,Consolas,monospace);}',
      '.ft2-card.trunk .ft2-card-title{font-size:16px;color:var(--ft-trunk-2);}',
      '.ft2-pill{font-family:var(--font-mono,ui-monospace,Consolas,monospace);font-size:9.5px;font-weight:600;padding:1px 6px;border-radius:999px;white-space:nowrap;flex-shrink:0;}',
      '.ft2-pill.node{background:rgba(29,78,216,.12);color:var(--ft-node);}',
      'body.theme-dark .ft2-pill.node{background:rgba(134,180,255,.16);}',
      '.ft2-pill.helper{background:rgba(4,120,87,.12);color:var(--ft-helper);}',
      'body.theme-dark .ft2-pill.helper{background:rgba(114,212,158,.16);}',
      '.ft2-pill.lazy{background:rgba(37,99,235,.12);color:var(--ft-lazy);}',
      'body.theme-dark .ft2-pill.lazy{background:rgba(96,165,250,.16);color:#93c5fd;}',
      '.ft2-pill.start{background:rgba(4,120,87,.14);color:var(--ft-start);}',
      'body.theme-dark .ft2-pill.start{background:rgba(114,212,158,.2);}',
      '.ft2-card-sub{font-size:10.8px;color:var(--ft-muted);line-height:1.3;}',
      '.ft2-card.leaf .ft2-card-sub{font-size:9.8px;}',
      '.ft2-inspector{width:340px;flex-shrink:0;background:var(--ft-panel);border-left:1px solid var(--ft-border);padding:15px;overflow-y:auto;display:flex;flex-direction:column;gap:11px;z-index:15;}',
      '.ft2-inspector h2{font-size:16.5px;color:var(--ft-text);font-weight:600;margin:0;}',
      '.ft2-meta-grid{display:grid;grid-template-columns:1fr 1fr;gap:7px;}',
      '.ft2-meta-box{background:var(--ft-panel-2);border:1px solid var(--ft-border);border-radius:8px;padding:7px 8px;}',
      '.ft2-meta-box .k{font-family:var(--font-mono,ui-monospace,Consolas,monospace);font-size:9.5px;color:var(--ft-muted);text-transform:uppercase;letter-spacing:.5px;}',
      '.ft2-meta-box .v{font-size:12px;font-weight:500;margin-top:2px;color:var(--ft-text);word-break:break-word;}',
      '.ft2-sec{background:var(--ft-panel-2);border:1px solid var(--ft-border);border-radius:10px;padding:10px 12px;font-size:12px;line-height:1.5;color:var(--ft-text-2);}',
      '.ft2-sec h3{font-family:var(--font-mono,ui-monospace,Consolas,monospace);font-size:10px;text-transform:uppercase;letter-spacing:.75px;color:var(--ft-muted);margin:0 0 6px;}',
      '.ft2-sec b{color:var(--ft-text);}',
      '.ft2-when-box{border-color:rgba(4,120,87,.38);background:rgba(4,120,87,.06);}',
      'body.theme-dark .ft2-when-box{border-color:rgba(114,212,158,.45);background:rgba(114,212,158,.06);}',
      '.ft2-path{display:block;background:var(--ft-bg);border:1px solid var(--ft-border);border-radius:6px;padding:6px 8px;font-size:10.8px;color:var(--ft-node);word-break:break-all;font-family:var(--font-mono,ui-monospace,Consolas,monospace);}',
      '.ft2-cta{appearance:none;border:0;width:100%;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 13px;border-radius:10px;background:var(--ft-trunk);color:#fff;font-family:var(--font-mono,ui-monospace,Consolas,monospace);font-size:11.5px;font-weight:600;cursor:pointer;text-align:left;transition:background .15s ease;}',
      'body.theme-dark .ft2-cta{color:#0b0a09;}',
      '.ft2-cta:hover{background:var(--ft-trunk-2);}',
      '.ft2-cta small{display:block;font-size:9.8px;opacity:.82;font-weight:500;}',
      '.ft2-doc-link{display:inline-flex;align-items:center;gap:5px;font-family:var(--font-mono,ui-monospace,Consolas,monospace);font-size:10.8px;color:var(--ft-text-2);text-decoration:none;border:1px solid var(--ft-border);background:var(--ft-panel-2);padding:5px 9px;border-radius:7px;}',
      '.ft2-doc-link:hover{border-color:var(--ft-trunk);color:var(--ft-text);}',
      '.ft2-rel-list{display:flex;flex-wrap:wrap;gap:5px;margin-top:4px;}',
      '.ft2-rel-tag{appearance:none;font-family:var(--font-mono,ui-monospace,Consolas,monospace);font-size:10.5px;padding:3px 7px;border-radius:6px;background:var(--ft-bg);border:1px solid var(--ft-border);cursor:pointer;color:var(--ft-text-2);}',
      '.ft2-rel-tag:hover{border-color:var(--ft-trunk);color:var(--ft-text);}',
      '.ft2-legend{display:flex;gap:12px;flex-wrap:wrap;font-family:var(--font-mono,ui-monospace,Consolas,monospace);font-size:10.5px;color:var(--ft-muted);padding:8px 14px;background:var(--ft-panel);border-top:1px solid var(--ft-border);}',
      '.ft2-legend span{display:inline-flex;align-items:center;gap:6px;}',
      '.ft2-dot{width:9px;height:9px;border-radius:50%;display:inline-block;}',
      '.v3ggf-graph-frame{width:100%;height:max(620px,calc(100vh - 280px));min-height:620px;border:1px solid var(--line,#d8ccb5);border-radius:10px;background:var(--card,#fffdf8);display:block;}',
      '.v3ggf-stat-bars{display:grid;gap:7px;}',
      '.v3ggf-stat-row{display:grid;grid-template-columns:minmax(96px,138px) minmax(0,1fr) 58px;align-items:center;gap:8px;font-size:11.5px;}',
      '.v3ggf-advisory{padding:6px 9px;border-radius:8px;background:#e6f0e6;border:1px solid #9dc09e;color:#275231;font-size:11.5px;font-weight:600;line-height:1.35;}',
      '.v3ggf-blocker-box{display:grid;gap:4px;padding:7px 9px;border-radius:8px;background:#fdf2f2;border:1px solid #f0b8b8;font-size:11px;color:#7f1d1d;}',
      '.v3ggf-goal-spend{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font:600 10.5px var(--font-mono,monospace);color:var(--muted,#6e6250);padding:6px 8px;border-radius:8px;background:#f4ede0;border:1px solid #e4d8c2;}',
      '.v3ggf-goal-tree{display:grid;gap:5px;max-height:220px;overflow:auto;padding-top:6px;}',
      '.v3ggf-details summary{cursor:pointer;font:600 11.5px var(--font-mono,monospace);color:var(--winter,#2b5f8c);user-select:none;}',
      '.v3ggf-modal-bg{position:fixed;inset:0;z-index:9999;background:rgba(28,23,17,.58);backdrop-filter:blur(4px);display:none;place-items:center;padding:18px;}',
      '.v3ggf-modal-bg.open{display:grid;}',
      '.v3ggf-modal{width:min(760px,100%);max-height:86vh;overflow:auto;background:var(--card,#fffdf8);border:1px solid var(--line,#d8ccb5);border-radius:14px;box-shadow:0 20px 50px rgba(20,16,11,.35);display:grid;gap:0;}',
      '.v3ggf-modal-head{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:13px 16px;background:#f4ede0;border-bottom:1px solid var(--line,#d8ccb5);position:sticky;top:0;z-index:2;}',
      '.v3ggf-modal-body{padding:15px 16px;display:grid;gap:11px;font-size:12.5px;color:var(--ink,#242019);}',
      '.v3iv-flow-pills{display:flex;flex-wrap:wrap;align-items:center;gap:6px;}',
      '.v3iv-layout{display:grid;grid-template-columns:228px minmax(0,1fr);gap:12px;align-items:start;}',
      '@media(max-width:920px){.v3iv-layout{grid-template-columns:1fr;}}',
      '.v3iv-side{background:var(--paper,#f6f0e3);border:1px solid var(--line,#d8ccb5);border-radius:12px;padding:10px;display:grid;gap:8px;}',
      '.v3iv-cov-box{background:var(--card,#fffdf8);border:1px solid #e4d8c2;border-radius:9px;padding:8px 10px;display:grid;gap:6px;}',
      '.v3iv-cov-head{display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--muted,#6e6250);}',
      '.v3iv-side-group{display:grid;gap:3px;}',
      '.v3iv-side-lbl{font:700 9.5px var(--font-mono,monospace);text-transform:uppercase;letter-spacing:.05em;color:var(--muted,#6e6250);padding:2px 6px;}',
      '.v3iv-cat-btn{appearance:none;border:1px solid transparent;background:transparent;color:var(--ink,#242019);font:600 11.5px var(--font-sans,sans-serif);padding:6px 8px;border-radius:8px;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:6px;text-align:left;width:100%;}',
      '.v3iv-cat-btn:hover{background:rgba(255,253,248,.85);border-color:#dfd3bc;}',
      '.v3iv-cat-btn.active{background:var(--card,#fffdf8);border-color:var(--accent,#b85a27);box-shadow:0 1px 2px rgba(36,32,25,.08);}',
      '.v3iv-cat-left{display:flex;align-items:center;gap:7px;min-width:0;}',
      '.v3iv-cat-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.v3iv-cat-dot{width:7px;height:7px;border-radius:50%;flex-shrink:0;}',
      '.v3iv-cat-dot.is-filled{background:var(--spring,#3b8252);}',
      '.v3iv-cat-dot.is-empty{background:#cfc2aa;}',
      '.v3iv-cat-cnt{font:600 10px var(--font-mono,monospace);color:var(--muted,#6e6250);padding:1px 6px;border-radius:999px;background:#ece3d1;}',
      '.v3iv-main{display:grid;gap:10px;min-width:0;}',
      '.v3iv-toolbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:var(--paper,#f6f0e3);border:1px solid var(--line,#d8ccb5);border-radius:11px;padding:8px 10px;}',
      '.v3iv-scope-tabs{display:inline-flex;gap:3px;background:#ece3d1;padding:3px;border-radius:8px;border:1px solid var(--line,#d8ccb5);}',
      '.v3iv-scope-btn{appearance:none;border:0;background:transparent;color:var(--muted,#6e6250);font:600 11px var(--font-sans,sans-serif);padding:4px 8px;border-radius:6px;cursor:pointer;display:inline-flex;align-items:center;gap:5px;white-space:nowrap;}',
      '.v3iv-scope-btn.active{background:var(--card,#fffdf8);color:var(--ink,#242019);box-shadow:0 1px 2px rgba(36,32,25,.1);}',
      '.v3iv-scope-cnt{font:600 9.5px var(--font-mono,monospace);color:var(--muted,#6e6250);}',
      '.v3iv-status-chips{display:inline-flex;gap:4px;}',
      '.v3iv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(236px,1fr));gap:10px;}',
      '.v3iv-card{appearance:none;border:1px solid var(--line,#d8ccb5);background:var(--card,#fffdf8);border-radius:12px;overflow:hidden;padding:0;text-align:left;cursor:pointer;display:grid;align-content:start;font:inherit;color:var(--ink,#242019);transition:transform .12s,border-color .15s,box-shadow .15s;}',
      '.v3iv-card:hover{transform:translateY(-1px);border-color:var(--accent,#b85a27);box-shadow:0 4px 12px rgba(36,32,25,.1);}',
      '.v3iv-thumb{position:relative;aspect-ratio:16/9;width:100%;overflow:hidden;background:#1e1a16;}',
      '.iv-cover-svg,.iv-cover-img{display:block;width:100%;height:100%;object-fit:cover;}',
      '.v3iv-cat-badge,.v3iv-scope-badge,.v3iv-status-badge,.v3iv-dur-badge{position:absolute;font:600 9.5px var(--font-mono,monospace);padding:2px 6px;border-radius:999px;backdrop-filter:blur(4px);line-height:1.3;}',
      '.v3iv-cat-badge{top:7px;left:7px;background:rgba(20,17,14,.74);color:#f8f3e8;max-width:58%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.v3iv-scope-badge{top:7px;right:7px;background:rgba(43,95,140,.85);color:#fff;}',
      '.v3iv-scope-badge.is-goal{background:rgba(59,130,82,.88);color:#fff;}',
      '.v3iv-status-badge{bottom:7px;left:7px;background:rgba(184,90,39,.88);color:#fff;}',
      '.v3iv-status-badge.is-draft{background:rgba(110,98,80,.82);color:#f8f3e8;}',
      '.v3iv-dur-badge{bottom:7px;right:7px;background:rgba(20,17,14,.74);color:#f8f3e8;}',
      '.v3iv-inline-badge{position:static;backdrop-filter:none;}',
      '.v3iv-card-body{padding:10px 11px;display:grid;gap:5px;}',
      '.v3iv-card-title{font-size:13px;font-weight:700;color:var(--ink,#242019);line-height:1.3;}',
      '.v3iv-card-summary{font-size:11.5px;color:var(--muted,#6e6250);line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}',
      '.v3iv-card-meta{font:500 10px var(--font-mono,monospace);color:var(--muted,#6e6250);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.v3iv-outputs{display:flex;flex-wrap:wrap;gap:4px;margin-top:2px;}',
      '.v3iv-out-badge{font:600 9.5px var(--font-mono,monospace);padding:1px 6px;border-radius:5px;background:#efe7d7;border:1px solid #dfd3bc;color:var(--ink,#242019);}',
      '.v3iv-reader{display:grid;gap:10px;}',
      '.v3iv-reader-top{display:flex;flex-wrap:wrap;align-items:center;gap:8px;justify-content:space-between;}',
      '.v3iv-crumbs{display:flex;flex-wrap:wrap;align-items:center;gap:5px;font-size:11.5px;color:var(--muted,#6e6250);}',
      '.v3iv-reader-head{background:var(--card,#fffdf8);border:1px solid var(--line,#d8ccb5);border-radius:12px;padding:12px 14px;display:grid;gap:6px;}',
      '.v3iv-reader-pills{display:flex;flex-wrap:wrap;align-items:center;gap:6px;}',
      '.v3iv-reader-title{margin:0;font-size:18px;font-weight:700;color:var(--ink,#242019);}',
      '.v3iv-reader-layout{display:grid;grid-template-columns:220px minmax(0,1fr);gap:12px;align-items:start;}',
      '@media(max-width:920px){.v3iv-reader-layout{grid-template-columns:1fr;}}',
      '.v3iv-outline-side{background:var(--paper,#f6f0e3);border:1px solid var(--line,#d8ccb5);border-radius:11px;padding:10px;display:grid;gap:6px;position:sticky;top:10px;max-height:70vh;overflow:auto;}',
      '.v3iv-outline-head{font:700 10px var(--font-mono,monospace);text-transform:uppercase;letter-spacing:.05em;color:var(--muted,#6e6250);}',
      '.v3iv-outline-list{display:grid;gap:2px;}',
      '.v3iv-outline-link{appearance:none;border:0;background:transparent;text-align:left;cursor:pointer;font:500 11.5px var(--font-sans,sans-serif);color:var(--ink,#242019);padding:4px 6px;border-radius:6px;}',
      '.v3iv-outline-link:hover{background:var(--card,#fffdf8);color:var(--accent,#b85a27);}',
      '.v3iv-outline-link.lvl-3{padding-left:16px;font-size:11px;color:var(--muted,#6e6250);}',
      '.v3iv-reader-body{background:var(--card,#fffdf8);border:1px solid var(--line,#d8ccb5);border-radius:11px;padding:14px 16px;min-width:0;max-height:72vh;overflow:auto;}',
      '.v3iv-md{font-size:13px;line-height:1.6;color:var(--ink,#242019);display:grid;gap:8px;}',
      '.v3iv-md h1,.v3iv-md h2,.v3iv-md h3,.v3iv-md h4{margin:6px 0 2px;color:var(--ink,#242019);line-height:1.3;}',
      '.v3fn-layout{display:grid;grid-template-columns:300px minmax(0,1fr);gap:12px;align-items:start;}',
      '@media(max-width:960px){.v3fn-layout{grid-template-columns:1fr;}}',
      '.v3fn-side{display:grid;gap:10px;}',
      '.v3fn-mini-svg{max-width:260px;margin:0 auto;}',
      '.v3fn-mini-svg svg{width:100%;height:auto;display:block;}',
      '.v3fn-list{display:grid;gap:4px;}',
      '.v3fn-item{appearance:none;border:1px solid var(--line,#d8ccb5);background:var(--card,#fffdf8);border-radius:8px;padding:7px 9px;display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;font:inherit;color:var(--ink,#242019);text-align:left;transition:border-color .12s,background .12s;}',
      '.v3fn-item:hover{border-color:var(--accent,#b85a27);}',
      '.v3fn-item.active{background:#f3e8d6;border-color:var(--accent,#b85a27);box-shadow:inset 3px 0 0 var(--accent,#b85a27);}',
      '.v3fn-detail{display:grid;gap:10px;}',
      '.v3fn-chain{display:flex;flex-wrap:wrap;align-items:center;gap:5px;}',
      '.v3fn-step{font:600 10.5px var(--font-mono,monospace);padding:3px 8px;border-radius:7px;background:#f0e7d6;border:1px solid #d8ccb5;color:var(--ink,#242019);}',
      '.v3fn-step.is-own{background:var(--ink,#242019);border-color:var(--ink,#242019);color:#f8f3e8;}',
      '.v3fn-step-arr{font-size:11px;color:var(--muted,#6e6250);}',
      '.v3fc-zones{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;}',
      '.v3fc-zone{background:var(--card,#fffdf8);border:1px solid var(--line,#d8ccb5);border-radius:10px;padding:10px 12px;display:grid;gap:6px;align-content:start;}',
      '.v3fc-types{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px;}',
      '.v3fc-type{background:var(--card,#fffdf8);border:1px solid var(--line,#d8ccb5);border-radius:10px;padding:10px 12px;display:grid;gap:6px;align-content:start;}',
      '.v3fc-epics-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:12px;}',
      '.v3fc-epic-card{background:var(--card,#fffdf8);border:1px solid var(--line,#d8ccb5);border-radius:12px;padding:11px 12px;display:grid;gap:8px;align-content:space-between;}',
      '.v3fc-spine{display:grid;gap:4px;}',
      '.v3fc-row{display:grid;grid-template-columns:minmax(118px,1fr) 14px minmax(112px,1fr);align-items:center;gap:4px;}',
      '.v3fc-row.no-side{grid-template-columns:minmax(118px,1fr);}',
      '.v3fc-stage{font:600 10.5px var(--font-mono,monospace);padding:4px 8px;border-radius:7px;background:#f5efe2;border:1px solid #d8ccb5;color:var(--ink,#242019);text-align:center;}',
      '.v3fc-stage.is-own{background:#fff8eb;border-color:var(--accent,#b85a27);box-shadow:inset 3px 0 0 var(--accent,#b85a27);}',
      '.v3fc-stage.is-human{background:#eef3f8;border-color:#9bb6ce;color:#1f486c;}',
      '.v3fc-arr{text-align:center;font-size:11px;color:var(--muted,#6e6250);}',
      '.v3fc-side{font:600 10.5px var(--font-sans,sans-serif);padding:4px 8px;border-radius:7px;border:1px solid #d8ccb5;background:#f8f4ea;color:var(--ink,#242019);text-align:center;line-height:1.25;}',
      '.v3fc-side.is-skill{background:#e4f3e8;border-color:#8ec49c;color:#1e5630;}',
      '.v3fc-side.is-action{background:#e3f0fa;border-color:#8bb9de;color:#1c4b73;}',
      '.v3fc-side.is-helper{background:#f2ece0;border-color:#cfc2aa;color:#4f4639;}',
      '.v3fc-mono-foot{border-top:1px dashed #d8ccb5;padding-top:6px;display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11.5px;font-weight:600;color:var(--ink,#242019);}',
      '.v3gl-bars{display:grid;gap:6px;padding:2px 4px;}',
      '.v3gl-bar-row{display:grid;grid-template-columns:minmax(220px,380px) minmax(120px,1fr) 96px;align-items:center;gap:10px;font-size:12px;line-height:1.25;}',
      '@media(max-width:760px){.v3gl-bar-row{grid-template-columns:1fr 80px;}.v3gl-bar-track{grid-column:1 / -1;}}',
      '.v3gl-bar-lbl{display:flex;align-items:center;gap:6px;min-width:0;color:var(--ink,#242019);}',
      '.v3gl-bar-code{flex:none;font:700 10.5px var(--font-mono,monospace);padding:1px 6px;border-radius:6px;background:#efe7d7;border:1px solid #d8ccb5;color:var(--ink,#242019);}',
      '.v3gl-bar-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500;}',
      '.v3gl-bar-track{height:9px;border-radius:999px;background:#e6dcc8;overflow:hidden;}',
      '.v3gl-bar-fill{display:block;height:100%;border-radius:999px;}',
      '.v3gl-bar-pct{font:600 11px var(--font-mono,monospace);color:var(--muted,#6e6250);text-align:right;white-space:nowrap;}',
      '.v3wx-wrap{display:grid;gap:10px;}',
      '.v3wx-canvas{position:relative;width:100%;aspect-ratio:4/3;border-radius:14px;border:1px solid #d5c5a7;background:#efe6d2 var(--asset-wuxing-map, url("/web/assets/forma-wuxing-map.jpg")) center/cover no-repeat;box-shadow:inset 0 0 28px rgba(72,54,28,.16),0 4px 16px rgba(36,32,25,.08);overflow:hidden;}',
      '.v3wx-node{appearance:none;position:absolute;transform:translate(-50%,-50%);width:128px;max-width:30%;padding:7px 9px;border-radius:11px;border:1px solid rgba(182,162,126,.65);background:rgba(255,252,244,.86);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);color:var(--ink,#242019);cursor:pointer;text-align:center;display:grid;gap:2px;box-shadow:0 4px 14px rgba(36,32,25,.14);transition:transform .16s ease,box-shadow .16s ease,background .16s ease;}',
      '.v3wx-node:hover{transform:translate(-50%,calc(-50% - 3px));background:rgba(255,253,248,.96);box-shadow:0 8px 20px rgba(36,32,25,.2);}',
      '.v3wx-node-top{display:flex;align-items:center;justify-content:center;gap:5px;font:700 12.5px var(--font-sans,sans-serif);line-height:1.15;}',
      '.v3wx-node-el{font:700 9.5px var(--font-mono,monospace);letter-spacing:.03em;text-transform:uppercase;}',
      '.v3wx-node-role{font:500 10.5px var(--font-sans,sans-serif);color:#5c503e;line-height:1.15;}',
      '.v3wx-node-meta{font:600 9.5px var(--font-mono,monospace);color:var(--muted,#6e6250);margin-top:1px;}',
      '.v3wx-legend{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px;padding:8px 10px;border-radius:10px;background:#f7f1e3;border:1px solid #dfd2b9;}',
      '.v3wx-leg-item{display:flex;align-items:center;gap:8px;min-width:0;}',
      '.v3wx-leg-line{flex:none;width:24px;height:0;border-top:2.5px solid #3b8252;}',
      '.v3wx-leg-line.is-ctrl{border-top:2px dashed #a89678;}',
      '.v3wx-leg-txt{display:grid;gap:1px;min-width:0;}',
      '.v3wx-leg-t{font:700 10.5px var(--font-sans,sans-serif);color:var(--ink,#242019);}',
      '.v3wx-leg-d{font:500 10px var(--font-mono,monospace);color:var(--muted,#6e6250);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.v3fo-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:9px;}',
      '.v3fo-card{appearance:none;border:1px solid var(--line,#d8ccb5);background:var(--card,#fffdf8);border-radius:11px;padding:10px 11px;cursor:pointer;text-align:left;font:inherit;color:var(--ink,#242019);display:grid;gap:6px;align-content:start;transition:transform .14s ease,border-color .14s ease,box-shadow .14s ease;}',
      '.v3fo-card:hover{transform:translateY(-2px);border-color:var(--accent,#b85a27);box-shadow:0 6px 14px rgba(36,32,25,.1);}',
      '.v3fo-head{display:flex;align-items:center;gap:8px;min-width:0;}',
      '.v3fo-ico{flex:none;width:30px;height:30px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;}',
      '.v3fo-title{flex:1;min-width:0;font:700 12.5px var(--font-sans,sans-serif);color:var(--ink,#242019);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.v3fo-pill{flex:none;font:700 10.5px var(--font-mono,monospace);padding:2px 7px;border-radius:999px;background:#efe7d7;border:1px solid #d8ccb5;color:var(--ink,#242019);white-space:nowrap;}',
      '.v3fo-desc{font:400 11px var(--font-sans,sans-serif);line-height:1.35;color:var(--muted,#6e6250);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}',
      '.v3iv-md h2{font-size:15.5px;border-bottom:1px solid #e6dbc5;padding-bottom:3px;}',
      '.v3iv-md h3{font-size:13.5px;}',
      '.v3iv-md p{margin:0;}',
      '.v3iv-md ul,.v3iv-md ol{margin:0;padding-left:20px;display:grid;gap:3px;}',
      '.v3iv-md blockquote{margin:0;padding:6px 10px;border-left:3px solid var(--accent,#b85a27);background:#f6f0e3;border-radius:0 6px 6px 0;color:var(--muted,#6e6250);}',
      '.v3iv-md pre{margin:0;padding:9px 11px;border-radius:8px;background:#242019;color:#f4ebd9;overflow:auto;font:500 11.5px/1.45 var(--font-mono,monospace);}',
      '.v3iv-md code{font:500 11.5px var(--font-mono,monospace);background:#efe7d7;padding:1px 4px;border-radius:4px;}',
      '.v3iv-md pre code{background:transparent;padding:0;}',
      '.v3gl-source-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:11px;color:var(--muted,#6e6250);}',
      '.v3gl-source-btn{appearance:none;border:1px solid #b4cad8;background:var(--winter-soft,#e3edf4);color:var(--winter,#2b5f8c);font:600 10.5px var(--font-mono,monospace);padding:2px 8px;border-radius:999px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;}',
      '.v3gl-source-btn:hover{border-color:var(--accent,#b85a27);color:var(--accent,#b85a27);}',
      '.v3gl-waves{display:flex;flex-wrap:wrap;align-items:center;gap:4px;}',
      '.v3gl-wave-btn{appearance:none;border:1px solid var(--line,#d8ccb5);background:#f4ede0;color:var(--ink,#242019);font:600 10.5px var(--font-mono,monospace);padding:3px 7px;border-radius:7px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;white-space:nowrap;}',
      '.v3gl-wave-btn:hover{border-color:var(--accent,#b85a27);}',
      '.v3gl-wave-btn.is-done{background:var(--spring-soft,#e6f0e6);border-color:#b5ceb5;color:var(--spring,#3b8252);}',
      '.v3gl-wave-btn.is-active{background:var(--autumn-soft,#f6e9d7);border-color:#e0bfa0;color:#7a4214;}',
      '.v3gl-wave-btn.is-open{box-shadow:0 0 0 2px rgba(184,90,39,.25);border-color:var(--accent,#b85a27);}',
      '.v3gl-wave-arrow{font:600 10px var(--font-mono,monospace);color:var(--muted,#6e6250);}',
      '.v3gl-wave-drawer{display:grid;gap:5px;padding:7px 9px;border-radius:8px;background:#f8f3e8;border:1px solid #e0d3bc;}',
      '.v3gl-telem{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font:600 10.5px var(--font-mono,monospace);color:var(--muted,#6e6250);padding:5px 8px;border-radius:8px;background:#f4ede0;border:1px solid #e4d8c2;}',
      '.v3sk-policy{display:grid;gap:4px;background:linear-gradient(135deg,rgba(255,253,248,.92),rgba(246,240,227,.88));border:1px solid var(--line,#d8ccb5);border-radius:11px;padding:9px 12px;}',
      '.v3sk-policy-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;}',
      '.v3sk-policy-chain{font:700 11.5px var(--font-mono,monospace);color:var(--ink,#242019);}',
      '.v3sk-policy-rule{font-size:11.5px;color:var(--muted,#6e6250);line-height:1.4;}',
      '.v3sk-toolbar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;background:var(--paper,#f6f0e3);border:1px solid var(--line,#d8ccb5);border-radius:11px;padding:8px 10px;}',
      '.v3sk-cons-pills{display:inline-flex;flex-wrap:wrap;gap:4px;}',
      '.v3sk-section{display:grid;gap:10px;}',
      '.v3sk-section-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;}',
      '.v3sk-section-title{display:flex;flex-wrap:wrap;align-items:center;gap:7px;}',
      '.v3sk-card.is-shadowed{opacity:.66;border-style:dashed;background:#f5efe2;}',
      '.v3sk-card.is-shadowed:hover{opacity:.92;}',
      '.v3sk-badges{display:flex;flex-wrap:wrap;gap:4px;align-items:center;}',
      '.v3sk-chip-cons{background:#e3edf4;border-color:#b4cad8;color:var(--winter,#2b5f8c);}',
      '.v3sk-chip-mir{background:#f3ece0;border-color:#d8ccb5;color:var(--muted,#6e6250);}',
      '.v3sk-modal-meta{display:grid;gap:6px;padding:9px 11px;border-radius:9px;background:#f6f0e3;border:1px solid #e4d8c2;font-size:12px;}'
    ].join('\n');
    document.head.appendChild(style);
  }

  // ---- Shared Modal ----------------------------------------------------------------------------

  function ensureModal() {
    var bg = document.getElementById(MODAL_ID);
    if (bg) return bg;
    bg = document.createElement('div');
    bg.id = MODAL_ID;
    bg.className = 'v3ggf-modal-bg';
    bg.innerHTML =
      '<div class="v3ggf-modal" role="dialog" aria-modal="true">' +
        '<div class="v3ggf-modal-head">' +
          '<div id="v3ggf-modal-title"></div>' +
          '<button type="button" class="v3ggf-btn" data-v3ggf-close="1">' + esc(tr('v3.ggf.common.close', 'Close')) + '</button>' +
        '</div>' +
        '<div class="v3ggf-modal-body" id="v3ggf-modal-body"></div>' +
      '</div>';
    bg.addEventListener('click', function (ev) {
      if (ev.target === bg || (ev.target.closest && ev.target.closest('[data-v3ggf-close]'))) {
        bg.classList.remove('open');
      }
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && bg.classList.contains('open')) bg.classList.remove('open');
    });
    document.body.appendChild(bg);
    return bg;
  }

  function openModal(headHtml, bodyHtml) {
    var bg = ensureModal();
    var t = document.getElementById('v3ggf-modal-title');
    var b = document.getElementById('v3ggf-modal-body');
    if (t) t.innerHTML = headHtml;
    if (b) b.innerHTML = bodyHtml;
    bg.classList.add('open');
    if (b) {
      b.querySelectorAll('[data-copy-cmd]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          copyText(btn.getAttribute('data-copy-cmd') || '', btn);
        });
      });
    }
  }

  // ---- Canonical Protocol Reference (Wu-Xing 5+5, 5 Invariants, 20 Prohibitions) ---------------

  var WUXING_CANON = [
    { id: 'Spec', elementKey: 'v3.forma.wuxing.wood', elementFallback: 'Wood', color: '#3b8252', pos: 'tl', x: 110, y: 78, epic: 6 },
    { id: 'Kit', elementKey: 'v3.forma.wuxing.water', elementFallback: 'Water', color: '#2b5f8c', pos: 'tr', x: 410, y: 78, epic: 3 },
    { id: 'Core', elementKey: 'v3.forma.wuxing.metal', elementFallback: 'Metal', color: '#5c6b7a', pos: 'c', x: 260, y: 168, epic: 5 },
    { id: 'Intent', elementKey: 'v3.forma.wuxing.fire', elementFallback: 'Fire', color: '#c45136', pos: 'bl', x: 110, y: 258, epic: 9 },
    { id: 'Run', elementKey: 'v3.forma.wuxing.earth', elementFallback: 'Earth', color: '#b47d28', pos: 'br', x: 410, y: 258, epic: 7 }
  ];

  var CANON_INVARIANTS = [
    { n: 1, text: 'Independent confirmation: only the receiving node confirms work.' },
    { n: 2, text: 'Readiness criterion written before execution.' },
    { n: 3, text: 'Attempt budget per card; each node stops at its own threshold.' },
    { n: 4, text: 'No direct return to Run: defects route through Plumb -> Kit or Spec.' },
    { n: 5, text: 'Whole-cycle verdict belongs to Core on the cycle cards together.' }
  ];

  var CANON_PROHIBITIONS = [
    { n: 1, text: 'Only the receiving node confirms work.' },
    { n: 2, text: 'Name gaps precisely by address and expected value.' },
    { n: 3, text: 'Budget changes only via stop, report, and recorded new value.' },
    { n: 4, text: 'Every node stops at its own threshold.' },
    { n: 5, text: 'Failures remain in JOURNAL.md; never rewritten.' },
    { n: 6, text: 'Only readiness criterion and spec define requirements.' },
    { n: 7, text: 'Doer receives a clean card without past failure history.' },
    { n: 8, text: 'GOAL.md stays locked until human confirms the goal.' },
    { n: 9, text: 'Cycle cache carries only the unchanging.' },
    { n: 10, text: 'Returning a task changes at least one of six kit units.' },
    { n: 11, text: 'Human instruction outside route is recorded as a change.' },
    { n: 12, text: 'Do not fix defects outside your own node.' },
    { n: 13, text: 'Every discrepancy names address and expected value.' },
    { n: 14, text: 'A second identical diagnosis in a row is a stop.' },
    { n: 15, text: 'Credentials live in .env / VARS; cards carry status only.' },
    { n: 16, text: 'Clean protocol zones carry zero project-specific traces.' },
    { n: 17, text: 'Only scrubbed data leaves the model family.' },
    { n: 18, text: 'Protocol-repo commits are English only.' },
    { n: 19, text: 'Executable code is strictly ASCII; localized strings use escapes.' },
    { n: 20, text: 'Every code travels with its human name.' }
  ];

  // ==============================================================================================
  // TAB 1: RESOURCES & GRAPHS (#view-graphs)
  // ==============================================================================================

  var graphsUi = {
    subtab: 'all',
    search: '',
    typeFilter: 'all',
    selectedNodeId: null
  };

  function getGraphsCatalog(state) {
    var g = (state && state.graphs) || {};
    var built = g.graphsBuilt || {};
    var list = Array.isArray(g.catalog) ? g.catalog.filter(Boolean) : [];
    return list.filter(function (item) {
      if (String(item.id || '').toLowerCase() === 'site') {
        return Boolean(built.site || item.htmlExists);
      }
      return true;
    });
  }

  function renderGraphDistributionSvg(catalog) {
    if (!catalog.length) return '<div class="v3ggf-empty">' + esc(tr('v3.graphs.emptyCatalog', 'No graphs found.')) + '</div>';
    var top = catalog.slice(0, 10);
    var maxV = Math.max(1, Math.max.apply(null, top.map(function (g) { return Math.max(Number(g.count || 0), Number(g.edgesCount || 0)); })));
    var logMax = Math.log1p(maxV) || 1;
    var rowH = 26;
    var h = top.length * rowH + 22;
    var rows = top.map(function (g, idx) {
      var y = 10 + idx * rowH;
      var cnt = Number(g.count || 0);
      var ecnt = Number(g.edgesCount || 0);
      var w = cnt > 0 ? Math.max(6, Math.round((Math.log1p(cnt) / logMax) * 290)) : 2;
      var ew = ecnt > 0 ? Math.max(4, Math.round((Math.log1p(ecnt) / logMax) * 290)) : 2;
      var labelTxt = (g.code || g.id) + ' ' + (g.title || g.id) + ': ' + fmtNum(cnt) + ' nodes, ' + fmtNum(ecnt) + ' edges';
      return (
        '<g class="v3ggf-node-g" data-open-graph="' + esc(g.id) + '" role="button" tabindex="0" aria-label="' + esc(labelTxt) + '">' +
          '<text x="6" y="' + (y + 14) + '" font-size="11" font-family="var(--font-mono,monospace)" fill="var(--ink,#242019)">' + esc((g.code || g.id).slice(0, 6)) + ' ' + esc(trimText(g.title || g.id, 16)) + '</text>' +
          '<rect x="166" y="' + (y + 3) + '" width="' + w + '" height="9" rx="3" fill="var(--winter,#2b5f8c)"/>' +
          '<rect x="166" y="' + (y + 14) + '" width="' + ew + '" height="5" rx="2" fill="var(--autumn,#b47d28)" opacity="0.8"/>' +
          '<text x="464" y="' + (y + 13) + '" font-size="10.5" font-family="var(--font-mono,monospace)" fill="var(--muted,#6e6250)">' + esc(fmtNum(cnt)) + ' / ' + esc(fmtNum(ecnt)) + '</text>' +
        '</g>'
      );
    }).join('');
    return '<svg viewBox="0 0 540 ' + h + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + esc(tr('v3.graphs.chart.dist', 'Nodes & edges (log scale)')) + '">' + rows + '</svg>';
  }

  function renderStatBarsHtml(mapObj, color) {
    var keys = Object.keys(mapObj || {}).filter(function (k) { return Number(mapObj[k] || 0) > 0; });
    if (!keys.length) return '<div class="v3ggf-sub">-</div>';
    keys.sort(function (a, b) { return Number(mapObj[b] || 0) - Number(mapObj[a] || 0); });
    var total = keys.reduce(function (s, k) { return s + Number(mapObj[k] || 0); }, 0) || 1;
    var maxV = Math.max(1, Number(mapObj[keys[0]] || 1));
    return '<div class="v3ggf-stat-bars">' + keys.slice(0, 8).map(function (k) {
      var val = Number(mapObj[k] || 0);
      var w = Math.max(4, Math.round((val / maxV) * 100));
      var share = Math.round((val / total) * 100);
      return (
        '<div class="v3ggf-stat-row">' +
          '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="' + esc(k) + '">' + esc(k) + '</span>' +
          '<span class="v3ggf-bar-track"><span class="v3ggf-bar-fill" style="width:' + w + '%;background:' + color + ';"></span></span>' +
          '<span class="mono" style="text-align:right;font-size:10.5px;color:var(--muted,#6e6250);">' + esc(fmtNum(val)) + ' (' + share + '%)</span>' +
        '</div>'
      );
    }).join('') + '</div>';
  }

  function renderGraphifyMetaPills(graphObj, graphifyByCorpus) {
    var entry = graphifyByCorpus && graphObj && graphifyByCorpus[graphObj.id];
    var pills = [];
    if (graphObj && graphObj.htmlExists) {
      pills.push('<span class="v3ggf-pill green">' + esc(tr('v3.graphs.built', 'Built')) + '</span>');
      if (graphObj.htmlStale) {
        pills.push('<span class="v3ggf-pill amber">' + esc(tr('v3.graphs.htmlStale', 'HTML outdated')) + '</span>');
      }
    } else {
      pills.push('<span class="v3ggf-pill">' + esc(tr('v3.graphs.notBuilt', 'Not built')) + '</span>');
    }
    if (entry) {
      if (entry.stale) {
        pills.push('<span class="v3ggf-pill amber">' + esc(tr('v3.graphs.stale', 'Stale')) + '</span>');
      }
      if (entry.lastRun && entry.lastRun.communities != null) {
        pills.push('<span class="v3ggf-pill">' + esc(fmtNum(entry.lastRun.communities)) + ' ' + esc(tr('v3.graphs.clustersShort', 'clusters')) + '</span>');
      }
    }
    return pills.join('');
  }

  function renderGraphsTab(container, state, ctx) {
    injectStyles();
    var host = container || document.getElementById('view-graphs');
    if (!host) return;
    var st = getState(state);
    var gState = st.graphs || {};
    var graphifyByCorpus = gState.graphifyByCorpus || {};
    var catalog = getGraphsCatalog(st);
    var totalNodes = catalog.reduce(function (s, g) { return s + Number(g.count || 0); }, 0);
    var totalEdges = catalog.reduce(function (s, g) { return s + Number(g.edgesCount || 0); }, 0);
    var htmlCount = catalog.filter(function (g) { return g.htmlExists; }).length;
    var totalRes = Number(gState.totalResources || 0);

    var rawLinks = Array.isArray(st.cardLinks) ? st.cardLinks : [];
    var linkCounts = { 'from-card': 0, after: 0, ref: 0 };
    rawLinks.forEach(function (lk) {
      var t = String((lk && lk.type) || '');
      if (Object.prototype.hasOwnProperty.call(linkCounts, t)) linkCounts[t] += 1;
    });
    var typedLinksTotal = linkCounts['from-card'] + linkCounts.after + linkCounts.ref;
    var goalTargets = Array.isArray((st.goals || {}).targetTasks) ? st.goals.targetTasks : [];
    var orphansList = Array.isArray((st.goals || {}).orphans) ? st.goals.orphans : [];

    if (graphsUi.subtab !== 'all' && !catalog.some(function (g) { return g.id === graphsUi.subtab; })) {
      graphsUi.subtab = 'all';
    }

    var tabButtons =
      '<button type="button" class="v3ggf-tab' + (graphsUi.subtab === 'all' ? ' active' : '') + '" data-gsub="all">' +
        esc(tr('v3.graphs.tab.overview', 'All graphs')) + '<span class="v3ggf-cnt">' + esc(catalog.length) + '</span>' +
      '</button>' +
      catalog.map(function (g) {
        return '<button type="button" class="v3ggf-tab' + (graphsUi.subtab === g.id ? ' active' : '') + '" data-gsub="' + esc(g.id) + '">' +
          esc(g.code || g.id) + ' ' + esc(trimText(g.title || g.id, 14)) +
          '<span class="v3ggf-cnt">' + esc(fmtNum(g.count || 0)) + '</span>' +
        '</button>';
      }).join('');

    var bodyHtml = '';
    if (graphsUi.subtab === 'all') {
      var byState = gState.byState || {};
      var byClass = gState.byClass || gState.byKind || {};
      var classPills = Object.keys(byClass).sort().map(function (k) {
        return '<span class="v3ggf-pill blue">' + esc(k) + ': ' + esc(fmtNum(byClass[k])) + '</span>';
      }).join('');

      var passports = catalog.length
        ? '<div class="v3ggf-cards">' + catalog.map(function (g) {
          var gHref = g.htmlPath || ('/graphs/' + encodeURIComponent(g.id) + '/graph.html');
          return (
            '<div class="v3ggf-card clickable" data-open-graph="' + esc(g.id) + '">' +
              '<div class="v3ggf-panel-head">' +
                '<span class="v3ggf-pill accent">' + esc(g.code || g.id) + '</span>' +
                '<div class="v3ggf-filters">' +
                  renderGraphifyMetaPills(g, graphifyByCorpus) +
                  '<span class="v3ggf-pill">' + esc(g.node || 'Describer') + '</span>' +
                '</div>' +
              '</div>' +
              '<strong>' + esc(g.title || g.id) + '</strong>' +
              '<div class="v3ggf-sub">' + esc(g.desc || g.path || '') + '</div>' +
              '<div class="v3ggf-filters">' +
                '<span class="v3ggf-pill blue">' + esc(fmtNum(g.count || 0)) + ' ' + esc(tr('v3.graphs.nodesShort', 'nodes')) + '</span>' +
                '<span class="v3ggf-pill amber">' + esc(fmtNum(g.edgesCount || 0)) + ' ' + esc(tr('v3.graphs.edgesShort', 'edges')) + '</span>' +
                (g.htmlExists ? '<a class="v3ggf-btn" href="' + esc(gHref) + '" target="_blank" rel="noopener" data-stop-prop="1">' + esc(tr('v3.graphs.openHtml', 'Open HTML')) + '</a>' : '') +
              '</div>' +
            '</div>'
          );
        }).join('') + '</div>'
        : '<div class="v3ggf-empty">' + esc(tr('v3.graphs.emptyCatalog', 'No graphs found.')) + '</div>';

      bodyHtml =
        '<div class="v3ggf-grid-2">' +
          '<div class="v3ggf-panel">' +
            '<div class="v3ggf-panel-head"><h3>' + esc(tr('v3.graphs.chart.dist', 'Nodes & edges')) + '</h3></div>' +
            '<div class="v3ggf-svg-wrap">' + renderGraphDistributionSvg(catalog) + '</div>' +
          '</div>' +
          '<div class="v3ggf-panel">' +
            '<div class="v3ggf-panel-head"><h3>' + esc(tr('v3.graphs.registry.title', 'Resource registry breakdown')) + '</h3><span class="v3ggf-pill accent">' + esc(fmtNum(totalRes)) + '</span></div>' +
            '<div class="v3ggf-grid-2">' +
              '<div><div class="v3ggf-eyebrow" style="margin-bottom:6px;">' + esc(tr('v3.graphs.registry.byState', 'By state')) + '</div>' + renderStatBarsHtml(byState, 'var(--spring,#3b8252)') + '</div>' +
              '<div><div class="v3ggf-eyebrow" style="margin-bottom:6px;">' + esc(tr('v3.graphs.registry.byClass', 'By class')) + '</div>' + renderStatBarsHtml(byClass, 'var(--winter,#2b5f8c)') + '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="v3ggf-panel">' +
          '<div class="v3ggf-panel-head">' +
            '<h3>' + esc(tr('v3.graphs.links.title', 'Typed card links & goal trees (no wave edges)')) + '</h3>' +
            '<div class="v3ggf-filters">' +
              '<span class="v3ggf-pill blue">from-card: ' + esc(fmtNum(linkCounts['from-card'])) + '</span>' +
              '<span class="v3ggf-pill amber">after: ' + esc(fmtNum(linkCounts.after)) + '</span>' +
              '<span class="v3ggf-pill">ref: ' + esc(fmtNum(linkCounts.ref)) + '</span>' +
              '<span class="v3ggf-pill green">' + esc(tr('v3.graphs.links.goalTrees', 'Goal trees (#goal)')) + ': ' + esc(fmtNum(goalTargets.length)) + '</span>' +
              '<span class="v3ggf-pill ' + (orphansList.length ? 'bad' : 'green') + '">' + esc(tr('v3.graphs.links.orphans', 'Orphan cards')) + ': ' + esc(fmtNum(orphansList.length)) + '</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
        (classPills ? '<div class="v3ggf-panel"><div class="v3ggf-panel-head"><h3>' + esc(tr('v3.graphs.assets.title', 'Asset classes')) + '</h3></div><div class="v3ggf-filters">' + classPills + '</div></div>' : '') +
        '<div class="v3ggf-panel"><div class="v3ggf-panel-head"><h3>' + esc(tr('v3.graphs.passports.title', 'Graph catalog')) + '</h3></div>' + passports + '</div>';
    } else {
      var cur = catalog.find(function (g) { return g.id === graphsUi.subtab; }) || catalog[0];
      var items = Array.isArray(cur && cur.items) ? cur.items : [];
      var types = [];
      items.forEach(function (it) {
        var t = String(it.type || it.group || 'node');
        if (types.indexOf(t) === -1) types.push(t);
      });
      var q = graphsUi.search.trim().toLowerCase();
      var filtered = items.filter(function (it) {
        if (graphsUi.typeFilter !== 'all' && String(it.type || it.group || 'node') !== graphsUi.typeFilter) return false;
        if (!q) return true;
        return (String(it.label || it.name || '') + ' ' + String(it.path || it.meta || '') + ' ' + String(it.type || '')).toLowerCase().indexOf(q) !== -1;
      });
      var frameSrc = '/graphs/' + encodeURIComponent(cur.id) + '/graph.html';
      var frameHtml = cur.htmlExists
        ? '<iframe class="v3ggf-graph-frame" src="' + esc(frameSrc) + '" title="' + esc(tr('v3.graphs.frameTitle', 'Interactive graph: {name}', { name: cur.title || cur.id })) + '" loading="lazy"></iframe>'
        : '<div class="v3ggf-empty">' + esc(tr('v3.graphs.noHtml', 'Interactive HTML graph is not built yet for this corpus.')) + '</div>';

      var tableDetailsHtml = items.length
        ? '<details class="v3ggf-panel v3ggf-details">' +
            '<summary>' + esc(tr('v3.graphs.tableToggle', 'Node & asset table ({n})', { n: fmtNum(items.length) })) + '</summary>' +
            '<div class="v3ggf-filters" style="margin-top:8px;">' +
              '<input type="search" class="v3ggf-input" id="v3g-search" placeholder="' + esc(tr('v3.ggf.common.search', 'Search...')) + '" value="' + esc(graphsUi.search) + '"/>' +
              '<select class="v3ggf-select" id="v3g-type">' +
                '<option value="all">' + esc(tr('v3.graphs.filter.allTypes', 'All types')) + '</option>' +
                types.map(function (t) { return '<option value="' + esc(t) + '"' + (graphsUi.typeFilter === t ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') +
              '</select>' +
            '</div>' +
            '<div class="v3ggf-table-wrap" style="margin-top:8px;"><table class="v3ggf-table">' +
              '<thead><tr><th>' + esc(tr('v3.graphs.col.name', 'Node / Asset')) + '</th><th>' + esc(tr('v3.graphs.col.type', 'Type')) + '</th><th>' + esc(tr('v3.graphs.col.path', 'Path')) + '</th><th>' + esc(tr('v3.graphs.col.status', 'Status')) + '</th></tr></thead>' +
              '<tbody>' + (filtered.length ? filtered.map(function (it) {
                return '<tr><td><strong>' + esc(it.label || it.name || it.id) + '</strong></td><td><span class="v3ggf-pill">' + esc(it.type || it.group || 'node') + '</span></td><td><code>' + esc(it.path || it.meta || '-') + '</code></td><td>' + esc(it.status || '-') + '</td></tr>';
              }).join('') : '<tr><td colspan="4" class="v3ggf-empty">' + esc(tr('v3.ggf.common.empty', 'No items.')) + '</td></tr>') + '</tbody>' +
            '</table></div>' +
          '</details>'
        : '';

      bodyHtml =
        '<div class="v3ggf-panel">' +
          '<div class="v3ggf-panel-head">' +
            '<h3>' + esc((cur.code || cur.id) + ' \u00b7 ' + (cur.title || cur.id)) + '</h3>' +
            '<div class="v3ggf-filters">' +
              '<span class="v3ggf-pill blue">' + esc(fmtNum(cur.count || 0)) + ' ' + esc(tr('v3.graphs.nodesShort', 'nodes')) + '</span>' +
              '<span class="v3ggf-pill amber">' + esc(fmtNum(cur.edgesCount || 0)) + ' ' + esc(tr('v3.graphs.edgesShort', 'edges')) + '</span>' +
              renderGraphifyMetaPills(cur, graphifyByCorpus) +
              (cur.htmlExists ? '<a class="v3ggf-btn primary" href="' + esc(frameSrc) + '" target="_blank" rel="noopener">' + esc(tr('v3.graphs.openHtml', 'Open HTML')) + '</a>' : '') +
            '</div>' +
          '</div>' +
          frameHtml +
        '</div>' +
        tableDetailsHtml;
    }

    host.innerHTML =
      '<div class="v3ggf-stack">' +
        '<div class="v3ggf-bar">' +
          '<div class="v3ggf-title-wrap">' +
            '<span class="v3ggf-eyebrow">' + esc(tr('v3.graphs.eyebrow', '4 \u00b7 Describer \u00b7 Graphs')) + '</span>' +
            '<h2 class="v3ggf-title">' + esc(tr('v3.graphs.title', 'Resources & Graphs \u00b7 {project}', { project: getProjectName(st) })) + '</h2>' +
            '<span class="v3ggf-sub">' + esc(tr('v3.graphs.sub', 'Dynamic catalog of workspace graphs')) + '</span>' +
          '</div>' +
          '<div class="v3ggf-tabs">' + tabButtons + '</div>' +
        '</div>' +
        '<div class="v3ggf-kpis">' +
          '<div class="v3ggf-kpi blue"><span class="v3ggf-kpi-l">' + esc(tr('v3.graphs.kpi.graphs', 'Graphs')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(catalog.length)) + '</span></div>' +
          '<div class="v3ggf-kpi green"><span class="v3ggf-kpi-l">' + esc(tr('v3.graphs.kpi.nodes', 'Total nodes')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(totalNodes)) + '</span></div>' +
          '<div class="v3ggf-kpi amber"><span class="v3ggf-kpi-l">' + esc(tr('v3.graphs.kpi.edges', 'Total edges')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(totalEdges)) + '</span></div>' +
          '<div class="v3ggf-kpi accent"><span class="v3ggf-kpi-l">' + esc(tr('v3.graphs.kpi.resources', 'Assets')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(totalRes)) + '</span></div>' +
          '<div class="v3ggf-kpi"><span class="v3ggf-kpi-l">' + esc(tr('v3.graphs.kpi.html', 'HTML built')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(htmlCount)) + '</span></div>' +
          '<div class="v3ggf-kpi blue"><span class="v3ggf-kpi-l">' + esc(tr('v3.graphs.links.total', 'Typed links')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(typedLinksTotal)) + '</span></div>' +
        '</div>' +
        bodyHtml +
      '</div>';

    host.querySelectorAll('[data-gsub]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        graphsUi.subtab = btn.getAttribute('data-gsub') || 'all';
        graphsUi.search = '';
        graphsUi.typeFilter = 'all';
        graphsUi.selectedNodeId = null;
        renderGraphsTab(host, st, ctx);
      });
    });
    host.querySelectorAll('[data-open-graph]').forEach(function (el) {
      el.addEventListener('click', function (ev) {
        if (ev.target && ev.target.closest && ev.target.closest('[data-stop-prop]')) return;
        graphsUi.subtab = el.getAttribute('data-open-graph') || 'all';
        graphsUi.selectedNodeId = null;
        renderGraphsTab(host, st, ctx);
      });
    });
    var sInput = host.querySelector('#v3g-search');
    if (sInput) {
      sInput.addEventListener('input', function () {
        graphsUi.search = sInput.value;
        if (graphsUi._searchTimer) clearTimeout(graphsUi._searchTimer);
        var prevWrap = host.querySelector('.v3ggf-table-wrap');
        var prevScroll = prevWrap ? prevWrap.scrollTop : 0;
        graphsUi._searchTimer = setTimeout(function () {
          graphsUi._searchTimer = null;
          renderGraphsTab(host, st, ctx);
          var nf = host.querySelector('#v3g-search');
          if (nf) { nf.focus(); nf.selectionStart = nf.selectionEnd = nf.value.length; }
          var nw = host.querySelector('.v3ggf-table-wrap');
          if (nw && prevScroll) nw.scrollTop = prevScroll;
        }, 180);
      });
    }
    var tSel = host.querySelector('#v3g-type');
    if (tSel) {
      tSel.addEventListener('change', function () {
        graphsUi.typeFilter = tSel.value;
        renderGraphsTab(host, st, ctx);
      });
    }
  }

  // ==============================================================================================
  // TAB 2: UNIFIED INTERVIEW CATALOG -> PRODUCT GOALS (#goal) (#view-goals)
  // ==============================================================================================

  var IV_PALETTES = {
    brief: ['#4f46e5', '#818cf8', '#17153b', '#312e81'],
    'core-interview': ['#d97706', '#fbbf24', '#261a0a', '#78350f'],
    vision: ['#059669', '#34d399', '#08241d', '#065f46'],
    product: ['#0284c7', '#38bdf8', '#0a2135', '#075985'],
    other: ['#db2777', '#f472b6', '#291020', '#831843'],
    references: ['#db2777', '#f472b6', '#291020', '#831843']
  };
  var IV_CUSTOM_PALETTES = [
    ['#7c3aed', '#a78bfa', '#1e1338', '#4c1d95'],
    ['#0d9488', '#2dd4bf', '#092524', '#115e59'],
    ['#ea580c', '#fb923c', '#2a1408', '#7c2d12'],
    ['#2563eb', '#60a5fa', '#0d1b38', '#1e40af'],
    ['#16a34a', '#4ade80', '#092414', '#166534']
  ];
  var IV_GOAL_FILES = { 'idea.md': true, 'readme.md': true, 'interview.md': true, 'picture.md': true };
  var IV_GOAL_CATS = { brief: true, 'core-interview': true, vision: true };

  var goalsUi = {
    subtab: 'goals',
    ivCategory: 'all',
    ivScope: 'all',
    ivStatus: 'all',
    ivSearch: '',
    activePageRel: null,
    activePagePath: null,
    statusFilter: 'all',
    search: '',
    expandedWaves: {}
  };

  var ivDocCache = {};

  function ivHashStr(s) {
    var h = 2166136261;
    var str = String(s || '');
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function ivCategoryTitle(cat, lang) {
    if (!cat) return '';
    if (cat.title && typeof cat.title === 'object') {
      return String(cat.title[lang] || cat.title.en || cat.title.ru || cat.id || '');
    }
    return cat.title ? String(cat.title) : String(cat.id || '');
  }

  function ivScopeOf(item) {
    if (!item) return 'project';
    if (item.scope === 'goal' || item.scope === 'project') return item.scope;
    var rel = String(item.rel || item.name || '').replace(/\\/g, '/').toLowerCase();
    if (rel.indexOf('/') === -1 && IV_GOAL_FILES[rel]) return 'goal';
    if (item.category && IV_GOAL_CATS[String(item.category).toLowerCase()]) return 'goal';
    return 'project';
  }

  function ivCoverSvg(item, idx) {
    var h = ivHashStr((item.rel || '') + '|' + (item.title || '') + '|' + idx);
    var pal = IV_PALETTES[item.category] || IV_CUSTOM_PALETTES[ivHashStr(item.category) % IV_CUSTOM_PALETTES.length];
    var c1 = pal[0];
    var c2 = pal[1];
    var bg1 = pal[2];
    var bg2 = pal[3];
    var gid = 'ivg-' + idx + '-' + h.toString(36);
    var cx = 64 + (h % 192);
    var cy = 44 + ((h >>> 8) % 92);
    var r1 = 34 + ((h >>> 12) % 30);
    var r2 = r1 + 24;
    var bars = [];
    for (var b = 0; b < 7; b++) {
      var bh = 18 + (((h >>> (b * 3)) & 7) * 9);
      var bx = 26 + b * 14;
      var by = 148 - bh;
      bars.push(
        '<rect x="' + bx + '" y="' + by + '" width="7" height="' + bh + '" rx="3.5" fill="' +
        (b % 2 === 0 ? c2 : c1) + '" opacity="' + (b % 2 === 0 ? '0.45' : '0.75') + '"/>'
      );
    }
    return (
      '<svg class="iv-cover-svg" viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="' + gid + '-bg" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0%" stop-color="' + bg1 + '"/>' +
            '<stop offset="100%" stop-color="' + bg2 + '"/>' +
          '</linearGradient>' +
          '<radialGradient id="' + gid + '-gl" cx="50%" cy="50%" r="50%">' +
            '<stop offset="0%" stop-color="' + c2 + '" stop-opacity="0.38"/>' +
            '<stop offset="100%" stop-color="' + c1 + '" stop-opacity="0"/>' +
          '</radialGradient>' +
        '</defs>' +
        '<rect width="320" height="180" fill="url(#' + gid + '-bg)"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="88" fill="url(#' + gid + '-gl)"/>' +
        '<path d="M0 144 Q 90 ' + (96 + (h % 36)) + ' 180 132 T 320 112 L 320 180 L 0 180 Z" fill="' + c1 + '" opacity="0.16"/>' +
        '<circle cx="' + (240 + (h % 36)) + '" cy="' + (52 + ((h >>> 4) % 24)) + '" r="' + r1 + '" fill="none" stroke="' + c2 + '" stroke-opacity="0.32" stroke-width="1.5"/>' +
        '<circle cx="' + (240 + (h % 36)) + '" cy="' + (52 + ((h >>> 4) % 24)) + '" r="' + r2 + '" fill="none" stroke="' + c1 + '" stroke-opacity="0.22" stroke-width="1" stroke-dasharray="4 4"/>' +
        bars.join('') +
      '</svg>'
    );
  }

  function ivThumbHtml(item, catObj, idx, lang) {
    var catLabel = ivCategoryTitle(catObj, lang) || item.category || '';
    var sectionsCount = Array.isArray(item.outline) ? item.outline.length : 0;
    var durText = tr('v3.goals.iv.durationSections', '{min} min \u00b7 {sec} sec.', {
      min: item.readMin || 1,
      sec: sectionsCount
    });
    var isAnchor = Boolean(item.isAnchor || item.status === 'anchor');
    var statusText = isAnchor
      ? tr('v3.goals.iv.statusAnchor', 'Anchor')
      : tr('v3.goals.iv.statusDraft', 'Draft');
    var scope = ivScopeOf(item);
    var scopeText = scope === 'goal'
      ? tr('v3.goals.iv.badge.goal', 'Goal')
      : tr('v3.goals.iv.badge.project', 'Project');
    var coverSrc = item.coverDataUrl || item.coverUrl || (item.hasCover && item.coverRel ? item.coverRel : '');
    var mediaHtml = coverSrc
      ? '<img class="iv-cover-img" src="' + esc(coverSrc) + '" alt="' + esc(item.title || item.rel || '') + '"/>'
      : ivCoverSvg(item, idx);

    return (
      '<div class="v3iv-thumb">' +
        mediaHtml +
        '<span class="v3iv-cat-badge">' + esc(catLabel) + '</span>' +
        '<span class="v3iv-scope-badge is-' + esc(scope) + '">' + esc(scopeText) + '</span>' +
        '<span class="v3iv-status-badge ' + (isAnchor ? 'is-anchor' : 'is-draft') + '">' + esc(statusText) + '</span>' +
        '<span class="v3iv-dur-badge">' + esc(durText) + '</span>' +
      '</div>'
    );
  }

  function ivOutputsHtml(outputs, limit) {
    var list = Array.isArray(outputs) ? outputs.filter(Boolean) : [];
    if (!list.length) return '';
    var max = limit || 3;
    var shown = list.slice(0, max).map(function (o) {
      var parts = String(o).split('/');
      var shortVal = parts.length > 2 ? parts.slice(-2).join('/') : o;
      return '<span class="v3iv-out-badge" title="' + esc(o) + '">' + esc(shortVal) + '</span>';
    });
    if (list.length > max) {
      shown.push('<span class="v3iv-out-badge">+' + (list.length - max) + '</span>');
    }
    return '<div class="v3iv-outputs">' + shown.join('') + '</div>';
  }

  function ivSlugifyHeading(text, seen) {
    var clean = String(text || '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, '') || 'section';
    var count = seen[clean] || 0;
    seen[clean] = count + 1;
    return count === 0 ? clean : (clean + '-' + (count + 1));
  }

  function ivInlineMd(raw) {
    var s = esc(raw);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    return s;
  }

  function ivRenderMarkdown(mdText) {
    var src = String(mdText || '').replace(/^\uFEFF/, '');
    src = src.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '');
    var lines = src.split(/\r?\n/);
    var out = [];
    var seen = {};
    var inFence = false;
    var fenceBuf = [];
    var inList = null;

    var closeList = function () {
      if (inList) {
        out.push('</' + inList + '>');
        inList = null;
      }
    };

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (/^\s*(?:```|~~~)/.test(line)) {
        closeList();
        if (!inFence) {
          inFence = true;
          fenceBuf = [];
        } else {
          out.push('<pre><code>' + esc(fenceBuf.join('\n')) + '</code></pre>');
          inFence = false;
          fenceBuf = [];
        }
        continue;
      }
      if (inFence) {
        fenceBuf.push(line);
        continue;
      }
      var trimmed = line.trim();
      if (!trimmed) {
        closeList();
        continue;
      }
      var hm = /^(#{1,4})\s+(.+?)\s*#*$/.exec(trimmed);
      if (hm) {
        closeList();
        var lvl = hm[1].length;
        var hText = hm[2].replace(/[`*_~]/g, '').trim();
        var anchorAttr = '';
        if (lvl === 2 || lvl === 3) {
          anchorAttr = ' id="iv-h-' + esc(ivSlugifyHeading(hText, seen)) + '"';
        }
        out.push('<h' + lvl + anchorAttr + '>' + ivInlineMd(hm[2]) + '</h' + lvl + '>');
        continue;
      }
      if (/^[-*_]{3,}$/.test(trimmed)) {
        closeList();
        out.push('<hr/>');
        continue;
      }
      if (/^>\s?/.test(trimmed)) {
        closeList();
        out.push('<blockquote>' + ivInlineMd(trimmed.replace(/^>\s?/, '')) + '</blockquote>');
        continue;
      }
      var ulm = /^[-*+]\s+(.*)$/.exec(trimmed);
      if (ulm) {
        if (inList !== 'ul') {
          closeList();
          inList = 'ul';
          out.push('<ul>');
        }
        out.push('<li>' + ivInlineMd(ulm[1]) + '</li>');
        continue;
      }
      var olm = /^\d+\.\s+(.*)$/.exec(trimmed);
      if (olm) {
        if (inList !== 'ol') {
          closeList();
          inList = 'ol';
          out.push('<ol>');
        }
        out.push('<li>' + ivInlineMd(olm[1]) + '</li>');
        continue;
      }
      closeList();
      out.push('<p>' + ivInlineMd(trimmed) + '</p>');
    }
    closeList();
    if (inFence && fenceBuf.length) {
      out.push('<pre><code>' + esc(fenceBuf.join('\n')) + '</code></pre>');
    }
    return out.join('\n');
  }

  function fetchInterviewDoc(docPath, onUpdate) {
    if (!docPath) return;
    var existing = ivDocCache[docPath];
    if (existing && (existing.status === 'loading' || existing.status === 'ok')) return;
    ivDocCache[docPath] = { status: 'loading', text: '', error: '' };
    var fetcher = typeof root.fetch === 'function' ? root.fetch : (typeof fetch === 'function' ? fetch : null);
    if (!fetcher) {
      ivDocCache[docPath] = { status: 'error', text: '', error: 'fetch unavailable' };
      if (onUpdate) onUpdate();
      return;
    }
    fetcher('/api/doc?path=' + encodeURIComponent(docPath))
      .then(function (resp) {
        if (!resp || !resp.ok) {
          var code = resp ? resp.status : 'error';
          throw new Error('HTTP ' + code);
        }
        return resp.text();
      })
      .then(function (txt) {
        ivDocCache[docPath] = { status: 'ok', text: String(txt || ''), error: '' };
        if (onUpdate) onUpdate();
      })
      .catch(function (err) {
        ivDocCache[docPath] = {
          status: 'error',
          text: '',
          error: (err && err.message) ? err.message : String(err || 'load failed')
        };
        if (onUpdate) onUpdate();
      });
  }

  function openCardInPlace(cardId, cardsMap) {
    var cid = String(cardId || '').trim();
    if (!cid) return;
    if (typeof root.FORMA_V3_OPEN_CARD_MODAL === 'function') {
      root.FORMA_V3_OPEN_CARD_MODAL(cid);
      return;
    }
    if (root.FORMA_V3_KP && typeof root.FORMA_V3_KP.openCard === 'function') {
      root.FORMA_V3_KP.openCard(cid);
      return;
    }
    var cObj = cardsMap && cardsMap[cid.toLowerCase()];
    openModal(
      '<strong>' + esc(cid) + '</strong>' + (cObj && cObj.status ? ' <span class="v3ggf-pill">' + esc(cObj.status) + '</span>' : ''),
      '<div class="v3ggf-note">' + esc((cObj && cObj.title) || cid) + '</div>'
    );
  }

  function splitGoalCodeAndName(g) {
    var raw = String((g && (g.name || g.title || g.short || g.id)) || '').trim();
    var code = '';
    var title = raw;
    // Global goal prefix (e.g. "Global goal G3 - ...")
    var mGlobal = raw.match(/^(?:\u0413\u043b\u043e\u0431\u0430\u043b\u044c\u043d\u0430\u044f\s+\u0446\u0435\u043b\u044c|Global\s+goal)\s+`?(G\d+)`?\s*[\u00b7\-:\u2014]?\s*(.*)$/i);
    if (mGlobal) {
      code = mGlobal[1].toUpperCase();
      title = mGlobal[2] || raw;
    } else {
      // Subgoal prefix (e.g. "Subgoal 01 - ...")
      var mSub = raw.match(/^(?:\u041f\u043e\u0434\u0446\u0435\u043b\u044c|Subgoal)\s+`?(\d+)`?\s*[\u00b7\-:\u2014]?\s*(.*)$/i);
      if (mSub) {
        code = '0' + Number(mSub[1]);
        if (mSub[1].length >= 2) code = mSub[1];
        title = mSub[2] || raw;
      } else {
        // Card goal prefix -> code "#NNN"
        var idStr = String((g && (g.cardId || g.id)) || '');
        var mCard = idStr.match(/^card-(\d+)$/i);
        if (mCard) code = '#' + mCard[1];
        title = raw.replace(/^(?:\u0426\u0435\u043b\u044c|Goal)\s*(?:\(#?goal\))?\s*[:\u00b7\-]\s*/i, '');
      }
    }
    if (!code && g && g.id) {
      code = String(g.id).replace(/^goal-/, '').slice(0, 10);
    }
    return { code: code, title: title.trim() || raw };
  }

  function renderGoalsProgressSvg(goals) {
    if (!goals.length) return '';
    var rows = goals.map(function (g) {
      var p = g.progressPct != null ? Number(g.progressPct) : (g.pct != null ? Number(g.pct) : pct(g.done, g.total));
      var col = p >= 100 ? 'var(--spring,#3b8252)' : (p >= 50 ? 'var(--winter,#2b5f8c)' : 'var(--autumn,#b47d28)');
      var parts = splitGoalCodeAndName(g);
      return (
        '<div class="v3gl-bar-row" title="' + esc(g.name || g.title || g.id || '') + '">' +
          '<div class="v3gl-bar-lbl">' +
            (parts.code ? '<span class="v3gl-bar-code">' + esc(parts.code) + '</span>' : '') +
            '<span class="v3gl-bar-name">' + esc(parts.title) + '</span>' +
          '</div>' +
          '<div class="v3gl-bar-track"><span class="v3gl-bar-fill" style="width:' + Math.max(2, Math.min(100, p)) + '%;background:' + col + ';"></span></div>' +
          '<div class="v3gl-bar-pct">' + esc((g.done || 0) + '/' + (g.total || 0) + ' (' + p + '%)') + '</div>' +
        '</div>'
      );
    }).join('');
    return '<div class="v3gl-bars">' + rows + '</div>';
  }

  function renderInterviewReaderSection(catalog, lang, onFetchDone) {
    var categories = Array.isArray(catalog.categories) ? catalog.categories : [];
    var items = Array.isArray(catalog.items) ? catalog.items : [];
    var catMap = {};
    categories.forEach(function (c) { if (c && c.id) catMap[c.id] = c; });

    var rel = goalsUi.activePageRel || '';
    var docPath = goalsUi.activePagePath || (rel ? ('project/brief/' + rel) : '');
    var itemMeta = items.find(function (i) {
      return (rel && i.rel === rel) || (docPath && i.path === docPath);
    }) || null;

    if (!docPath && itemMeta) docPath = itemMeta.path || ('project/brief/' + itemMeta.rel);
    if (!rel && itemMeta) rel = itemMeta.rel || '';

    var cached = ivDocCache[docPath] || null;
    if (!cached && docPath) {
      fetchInterviewDoc(docPath, onFetchDone);
      cached = ivDocCache[docPath] || { status: 'loading', text: '', error: '' };
    }

    var catId = (itemMeta && itemMeta.category) || '';
    var catObj = catMap[catId] || null;
    var catLabel = ivCategoryTitle(catObj, lang) || catId;
    var title = (itemMeta && itemMeta.title) || rel || docPath;
    var isAnchor = Boolean(itemMeta && (itemMeta.isAnchor || itemMeta.status === 'anchor'));
    var readMin = (itemMeta && itemMeta.readMin) || 1;
    var outline = (itemMeta && Array.isArray(itemMeta.outline)) ? itemMeta.outline : [];
    var outputs = (itemMeta && Array.isArray(itemMeta.outputs)) ? itemMeta.outputs : [];
    var tags = (itemMeta && Array.isArray(itemMeta.tags)) ? itemMeta.tags : [];
    var date = (itemMeta && itemMeta.date) || '';
    var summary = (itemMeta && itemMeta.summary) || '';
    var scope = ivScopeOf(itemMeta || { rel: rel });
    var scopeText = scope === 'goal'
      ? tr('v3.goals.iv.badge.goal', 'Goal')
      : tr('v3.goals.iv.badge.project', 'Project');
    var durText = tr('v3.goals.iv.durationSections', '{min} min \u00b7 {sec} sec.', {
      min: readMin,
      sec: outline.length
    });
    var statusText = isAnchor
      ? tr('v3.goals.iv.statusAnchor', 'Anchor')
      : tr('v3.goals.iv.statusDraft', 'Draft');

    var outlineHtml = outline.length
      ? '<div class="v3iv-outline-list">' + outline.map(function (o) {
        return '<button type="button" class="v3iv-outline-link lvl-' + (o.level === 3 ? 3 : 2) + '" data-iv-anchor="' + esc(o.slug) + '">' + esc(o.text) + '</button>';
      }).join('') + '</div>'
      : '<div class="v3ggf-sub">' + esc(tr('v3.goals.iv.noOutline', 'No sections in this document.')) + '</div>';

    var bodyHtml = '';
    if (!cached || cached.status === 'loading') {
      bodyHtml = '<div class="v3ggf-empty">' + esc(tr('v3.goals.iv.loadingPage', 'Loading interview document...')) + '</div>';
    } else if (cached.status === 'error') {
      bodyHtml = '<div class="v3ggf-empty">' + esc(tr('v3.goals.iv.loadError', 'Could not load document: {err}', { err: cached.error })) + '</div>';
    } else {
      bodyHtml = '<article class="v3iv-md">' + ivRenderMarkdown(cached.text) + '</article>';
    }

    var tagsHtml = tags.length
      ? '<div class="v3ggf-chips">' + tags.map(function (tg) { return '<span class="v3ggf-chip">' + esc(tg) + '</span>'; }).join('') + '</div>'
      : '';

    return (
      '<section class="v3ggf-panel v3iv-reader" id="v3gl-iv-section">' +
        '<div class="v3iv-reader-top">' +
          '<button type="button" class="v3ggf-btn" data-iv-back="1">\u2190 ' + esc(tr('v3.goals.iv.backToCatalog', 'Back to catalog')) + '</button>' +
          '<div class="v3iv-crumbs">' +
            '<span>' + esc(tr('v3.goals.flow.interviews', '1. Interview Catalog')) + '</span>' +
            (catLabel ? '<span>\u203a</span><span>' + esc(catLabel) + '</span>' : '') +
            '<span>\u203a</span>' +
            '<strong>' + esc(title) + '</strong>' +
          '</div>' +
        '</div>' +
        '<div class="v3iv-reader-head">' +
          '<div class="v3iv-reader-pills">' +
            (catLabel ? '<span class="v3iv-cat-badge v3iv-inline-badge">' + esc(catLabel) + '</span>' : '') +
            '<span class="v3iv-scope-badge v3iv-inline-badge is-' + esc(scope) + '">' + esc(scopeText) + '</span>' +
            '<span class="v3iv-status-badge v3iv-inline-badge ' + (isAnchor ? 'is-anchor' : 'is-draft') + '">' + esc(statusText) + '</span>' +
            '<span class="v3iv-dur-badge v3iv-inline-badge">' + esc(durText) + '</span>' +
            (date ? '<span class="v3ggf-pill">' + esc(date) + '</span>' : '') +
            '<span class="v3ggf-pill"><code>' + esc(docPath) + '</code></span>' +
          '</div>' +
          '<h3 class="v3iv-reader-title">' + esc(title) + '</h3>' +
          (summary ? '<div class="v3ggf-sub">' + esc(summary) + '</div>' : '') +
          ivOutputsHtml(outputs, 6) +
          tagsHtml +
        '</div>' +
        '<div class="v3iv-reader-layout">' +
          '<aside class="v3iv-outline-side">' +
            '<div class="v3iv-outline-head">' + esc(tr('v3.goals.iv.outlineTitle', 'Outline')) + '</div>' +
            outlineHtml +
          '</aside>' +
          '<div class="v3iv-reader-body">' + bodyHtml + '</div>' +
        '</div>' +
      '</section>'
    );
  }

  function renderInterviewCatalogSection(catalog, lang) {
    var categories = Array.isArray(catalog.categories) ? catalog.categories : [];
    var items = Array.isArray(catalog.items) ? catalog.items : [];
    var catMap = {};
    categories.forEach(function (c) { if (c && c.id) catMap[c.id] = c; });

    if (goalsUi.ivCategory !== 'all' && !catMap[goalsUi.ivCategory]) {
      goalsUi.ivCategory = 'all';
    }

    var goalCount = 0;
    var projectCount = 0;
    items.forEach(function (it) {
      if (ivScopeOf(it) === 'goal') goalCount += 1;
      else projectCount += 1;
    });

    var sysCats = categories.filter(function (c) { return c.system; });
    var customCats = categories.filter(function (c) { return !c.system; });
    var filled = (catalog.coverage && typeof catalog.coverage.filled === 'number')
      ? catalog.coverage.filled
      : sysCats.filter(function (c) { return c.filled; }).length;
    var totalSys = (catalog.coverage && typeof catalog.coverage.total === 'number')
      ? catalog.coverage.total
      : (sysCats.length || 5);
    var covPct = totalSys > 0 ? Math.min(100, Math.round((filled / totalSys) * 100)) : 0;

    var catBtnHtml = function (c) {
      var on = goalsUi.ivCategory === c.id ? ' active' : '';
      var dotCls = c.filled ? 'is-filled' : 'is-empty';
      return (
        '<button type="button" class="v3iv-cat-btn' + on + '" data-iv-cat="' + esc(c.id) + '">' +
          '<span class="v3iv-cat-left"><span class="v3iv-cat-dot ' + dotCls + '"></span><span class="v3iv-cat-name">' + esc(ivCategoryTitle(c, lang)) + '</span></span>' +
          '<span class="v3iv-cat-cnt">' + esc(fmtNum(c.count || 0)) + '</span>' +
        '</button>'
      );
    };

    var customBlock = (catalog.hasCustom || customCats.length > 0)
      ? '<div class="v3iv-side-group">' +
          '<div class="v3iv-side-lbl">' + esc(tr('v3.goals.iv.customGroup', 'Custom rubrics')) + '</div>' +
          customCats.map(catBtnHtml).join('') +
        '</div>'
      : '';

    var needle = String(goalsUi.ivSearch || '').trim().toLowerCase();
    var filtered = items.filter(function (item) {
      if (goalsUi.ivScope !== 'all' && ivScopeOf(item) !== goalsUi.ivScope) return false;
      if (goalsUi.ivCategory !== 'all' && item.category !== goalsUi.ivCategory) return false;
      var isAnc = Boolean(item.isAnchor || item.status === 'anchor');
      if (goalsUi.ivStatus === 'anchor' && !isAnc) return false;
      if (goalsUi.ivStatus === 'draft' && isAnc) return false;
      if (needle) {
        var catTitle = ivCategoryTitle(catMap[item.category], lang);
        var hay = [
          item.title,
          item.summary,
          item.rel,
          item.name,
          catTitle,
          (item.tags || []).join(' '),
          (item.outputs || []).join(' ')
        ].join(' ').toLowerCase();
        if (hay.indexOf(needle) === -1) return false;
      }
      return true;
    });

    var selectedCat = goalsUi.ivCategory !== 'all' ? catMap[goalsUi.ivCategory] : null;
    var gridHtml = '';
    if (filtered.length > 0) {
      gridHtml = '<div class="v3iv-grid">' + filtered.map(function (item, idx) {
        var catObj = catMap[item.category] || null;
        var metaParts = [];
        if (item.date) metaParts.push(esc(item.date));
        metaParts.push(esc(item.rel || item.name || ''));
        var itemPath = item.path || ('project/brief/' + (item.rel || item.name || ''));
        return (
          '<button type="button" class="v3iv-card" data-iv-open-rel="' + esc(item.rel || '') + '" data-iv-open-path="' + esc(itemPath) + '">' +
            ivThumbHtml(item, catObj, idx, lang) +
            '<div class="v3iv-card-body">' +
              '<div class="v3iv-card-title">' + esc(item.title || item.rel || item.name) + '</div>' +
              (item.summary ? '<div class="v3iv-card-summary">' + esc(item.summary) + '</div>' : '') +
              '<div class="v3iv-card-meta">' + metaParts.join(' \u00b7 ') + '</div>' +
              ivOutputsHtml(item.outputs, 3) +
            '</div>' +
          '</button>'
        );
      }).join('') + '</div>';
    } else if ((selectedCat && selectedCat.system && (selectedCat.count || 0) === 0 && !needle && goalsUi.ivStatus === 'all') || (!items.length && goalsUi.ivCategory === 'all' && !needle && goalsUi.ivStatus === 'all')) {
      gridHtml =
        '<div class="v3ggf-empty">' +
          '<strong>' + esc(tr('v3.goals.iv.notConducted', 'Not conducted yet')) + '</strong>' +
          '<div class="v3ggf-sub" style="margin-top:4px;">' + esc(tr('v3.goals.iv.notConductedHint', 'Add a Markdown file in project/brief/ to populate this rubric.')) + '</div>' +
        '</div>';
    } else {
      gridHtml = '<div class="v3ggf-empty">' + esc(tr('v3.goals.iv.noMatches', 'No interviews match the current filter.')) + '</div>';
    }

    var scopeFilters = [
      ['all', tr('v3.goals.iv.scope.all', 'All'), items.length],
      ['goal', tr('v3.goals.iv.scope.goal', 'About goal'), goalCount],
      ['project', tr('v3.goals.iv.scope.project', 'About project'), projectCount]
    ];
    var statusFilters = [
      ['all', tr('v3.goals.iv.filterAll', 'All')],
      ['anchor', tr('v3.goals.iv.filterAnchor', 'Anchor')],
      ['draft', tr('v3.goals.iv.filterDraft', 'Draft')]
    ];

    return (
      '<section class="v3ggf-panel" id="v3gl-iv-section">' +
        '<div class="v3ggf-panel-head">' +
          '<div>' +
            '<span class="v3ggf-eyebrow">' + esc(tr('v3.goals.flow.interviews', '1. Interview Catalog')) + '</span>' +
            '<h3>' + esc(tr('v3.goals.iv.title', 'Living interview catalog')) + '</h3>' +
            '<div class="v3ggf-sub">' + esc(tr('v3.goals.iv.sub', 'Goal and project context, anchors, and coverage progress')) + '</div>' +
          '</div>' +
          '<div class="v3ggf-filters">' +
            '<span class="v3ggf-pill accent">' + esc(tr('v3.goals.iv.coverage', 'Coverage: {filled}/{total}', { filled: filled, total: totalSys })) + ' (' + covPct + '%)</span>' +
            '<span class="v3ggf-pill green">' + esc(tr('v3.goals.iv.scope.goal', 'About goal')) + ': ' + esc(fmtNum(goalCount)) + '</span>' +
            '<span class="v3ggf-pill blue">' + esc(tr('v3.goals.iv.scope.project', 'About project')) + ': ' + esc(fmtNum(projectCount)) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="v3iv-layout">' +
          '<aside class="v3iv-side">' +
            '<div class="v3iv-cov-box">' +
              '<div class="v3iv-cov-head">' +
                '<span>' + esc(tr('v3.goals.iv.coverage', 'Coverage: {filled}/{total}', { filled: filled, total: totalSys })) + '</span>' +
                '<strong>' + covPct + '%</strong>' +
              '</div>' +
              '<div class="v3ggf-progress"><span style="width:' + covPct + '%;"></span></div>' +
            '</div>' +
            '<div class="v3iv-side-group">' +
              '<button type="button" class="v3iv-cat-btn' + (goalsUi.ivCategory === 'all' ? ' active' : '') + '" data-iv-cat="all">' +
                '<span class="v3iv-cat-left"><span class="v3iv-cat-name">' + esc(tr('v3.goals.iv.all', 'All rubrics')) + '</span></span>' +
                '<span class="v3iv-cat-cnt">' + esc(fmtNum(items.length)) + '</span>' +
              '</button>' +
            '</div>' +
            '<div class="v3iv-side-group">' + sysCats.map(catBtnHtml).join('') + '</div>' +
            customBlock +
          '</aside>' +
          '<div class="v3iv-main">' +
            '<div class="v3iv-toolbar">' +
              '<div class="v3iv-scope-tabs" role="tablist">' +
                scopeFilters.map(function (sf) {
                  return '<button type="button" class="v3iv-scope-btn' + (goalsUi.ivScope === sf[0] ? ' active' : '') + '" data-iv-scope="' + esc(sf[0]) + '"><span>' + esc(sf[1]) + '</span><span class="v3iv-scope-cnt">' + esc(fmtNum(sf[2])) + '</span></button>';
                }).join('') +
              '</div>' +
              '<input type="search" class="v3ggf-input" id="v3iv-search" placeholder="' + esc(tr('v3.goals.iv.searchPh', 'Search interviews...')) + '" value="' + esc(goalsUi.ivSearch) + '"/>' +
              '<div class="v3iv-status-chips">' +
                statusFilters.map(function (stf) {
                  return '<button type="button" class="v3ggf-btn' + (goalsUi.ivStatus === stf[0] ? ' active' : '') + '" data-iv-status="' + esc(stf[0]) + '">' + esc(stf[1]) + '</button>';
                }).join('') +
              '</div>' +
              '<span class="v3ggf-sub">' + esc(tr('v3.goals.iv.shownCount', '{n} of {total}', { n: filtered.length, total: items.length })) + '</span>' +
            '</div>' +
            gridHtml +
          '</div>' +
        '</div>' +
      '</section>'
    );
  }

  function renderGoalTelemetryLine(g) {
    var sp = g.spend || null;
    var blockers = Array.isArray(g.blockers) ? g.blockers : [];
    if (!sp && !blockers.length) return '';
    var parts = [];
    if (sp) {
      var tok = Number(sp.tokens || 0);
      var cr = Number(sp.cacheRead || 0);
      var cachePct = tok > 0 ? Math.min(100, Math.round((cr / tok) * 100)) : 0;
      parts.push('<span>' + esc(fmtTok(tok)) + ' tok</span>');
      if (tok > 0) {
        parts.push('<span>' + esc(tr('v3.goals.telem.cache', '{pct}% cache', { pct: cachePct })) + '</span>');
      }
      parts.push('<strong>~' + esc(fmtUsd(sp.tariffUsdEst || 0)) + '</strong>');
      if (Number(sp.seconds || 0) > 0) {
        parts.push('<span>' + esc(fmtDur(sp.seconds)) + '</span>');
      }
      if (Number(sp.cardsTotal || 0) > 0) {
        parts.push('<span>' + esc(tr('v3.goals.spendUnknown', '{pct}% unknown ({u}/{t})', {
          pct: Number(sp.unknownSharePct || 0),
          u: Number(sp.unknownCards || 0),
          t: Number(sp.cardsTotal || 0)
        })) + '</span>');
      }
    }
    if (blockers.length > 0) {
      parts.push('<span class="v3ggf-pill bad">' + esc(tr('v3.goals.telem.blockers', '{n} blockers', { n: blockers.length })) + '</span>');
    }
    return '<div class="v3gl-telem">' + parts.join('<span>\u00b7</span>') + '</div>';
  }

  function renderGoalWavesMiniLadder(g, cardsMap) {
    var waves = Array.isArray(g.waves) ? g.waves.filter(Boolean) : [];
    if (!waves.length) return '';
    var goalKey = String(g.id || g.label || '');
    var openWaveId = goalsUi.expandedWaves[goalKey] || null;
    var activeWaveObj = null;

    var stepsHtml = waves.map(function (w, idx) {
      var isDone = Number(w.total || 0) > 0 && Number(w.done || 0) >= Number(w.total || 0);
      var isActive = !isDone && (Number(w.running || 0) > 0 || Number(w.active || 0) > 0);
      var isOpen = openWaveId === w.id;
      if (isOpen) activeWaveObj = w;
      var icon = isDone ? '\u2713' : (isActive ? '\u25b6' : '');
      var cls = 'v3gl-wave-btn' + (isDone ? ' is-done' : (isActive ? ' is-active' : '')) + (isOpen ? ' is-open' : '');
      var arrow = idx < waves.length - 1 ? '<span class="v3gl-wave-arrow">\u2192</span>' : '';
      return (
        '<button type="button" class="' + cls + '" data-goal-wave="' + esc(goalKey + '::' + w.id) + '">' +
          '<span>' + esc(w.label || w.id) + '</span>' +
          '<span>' + esc((w.done || 0) + '/' + (w.total || 0)) + (icon ? ' ' + icon : '') + '</span>' +
        '</button>' +
        arrow
      );
    }).join('');

    var drawerHtml = '';
    if (activeWaveObj) {
      var wCards = Array.isArray(activeWaveObj.cards) ? activeWaveObj.cards : [];
      drawerHtml =
        '<div class="v3gl-wave-drawer">' +
          '<div class="v3ggf-panel-head">' +
            '<span class="v3ggf-eyebrow">' + esc(tr('v3.goals.waveCards', '{wave} \u00b7 {done}/{total} cards', {
              wave: activeWaveObj.label || activeWaveObj.id,
              done: activeWaveObj.done || 0,
              total: activeWaveObj.total || 0
            })) + '</span>' +
          '</div>' +
          wCards.map(function (cid) {
            var cObj = cardsMap[String(cid).toLowerCase()];
            var stVal = cObj ? String(cObj.status || '') : '';
            var pillCls = stVal === 'done' ? 'green' : (stVal === 'in-progress' || stVal === 'review' ? 'amber' : '');
            return (
              '<div class="v3ggf-tree-node">' +
                '<button type="button" class="v3ggf-btn" style="padding:2px 7px;font-size:10.5px;" data-open-card="' + esc(cid) + '">' + esc(cid) + '</button>' +
                '<span style="flex:1;min-width:110px;font-size:11px;">' + esc(trimText((cObj && cObj.title) || cid, 54)) + '</span>' +
                (stVal ? '<span class="v3ggf-pill ' + pillCls + '">' + esc(stVal) + '</span>' : '') +
              '</div>'
            );
          }).join('') +
        '</div>';
    }

    return '<div class="v3gl-waves">' + stepsHtml + '</div>' + drawerHtml;
  }

  function renderGoalsTab(container, state, ctx) {
    injectStyles();
    var host = container || document.getElementById('view-goals');
    if (!host) return;
    var st = getState(state);
    var lang = getUiLang(ctx);
    var gData = st.goals || {};
    var rawMain = gData.mainGoal;
    var mainGoalText = typeof rawMain === 'string'
      ? rawMain
      : ((rawMain && (rawMain.title || rawMain.summary)) || getProjectName(st));
    var targets = Array.isArray(gData.targetTasks) ? gData.targetTasks.filter(Boolean) : [];
    var orphans = Array.isArray(gData.orphans) ? gData.orphans.filter(Boolean) : [];
    var catalog = (gData.interviewCatalog && typeof gData.interviewCatalog === 'object')
      ? gData.interviewCatalog
      : { categories: [], items: [], coverage: { filled: 0, total: 5 }, hasCustom: false, totalFiles: 0 };
    var briefItems = Array.isArray(catalog.items) ? catalog.items : [];

    var cardsMap = {};
    (Array.isArray(st.cards) ? st.cards : []).forEach(function (c) {
      if (!c) return;
      if (c.id) cardsMap[String(c.id).toLowerCase()] = c;
      if (c.code) cardsMap[String(c.code).toLowerCase()] = c;
    });

    var rerender = function () {
      renderGoalsTab(host, st, ctx);
    };

    // Part 1: Interview Catalog or Split Reader
    var part1Html = (goalsUi.activePageRel || goalsUi.activePagePath)
      ? renderInterviewReaderSection(catalog, lang, rerender)
      : renderInterviewCatalogSection(catalog, lang);

    // Part 2: Split into Global Goals (G1..G8) and Target Umbrella Tasks (#goal) living inside them
    var globalGoals = [];
    var umbrellaGoals = [];
    targets.forEach(function (g) {
      var isUmb = g.tier === 'umbrella' || Boolean(g.parentGoal) || g.source === 'card';
      if (isUmb) umbrellaGoals.push(g);
      else globalGoals.push(g);
    });
    var hasSplit = globalGoals.length > 0 && umbrellaGoals.length > 0;
    var primaryGoals = hasSplit ? globalGoals : targets;

    var codeByGoalId = {};
    targets.forEach(function (g) {
      var parts = splitGoalCodeAndName(g);
      if (g.id) codeByGoalId[g.id] = parts.code || g.id;
    });
    var umbrellasByParent = {};
    umbrellaGoals.forEach(function (u) {
      if (!u.parentGoal) return;
      if (!umbrellasByParent[u.parentGoal]) umbrellasByParent[u.parentGoal] = [];
      umbrellasByParent[u.parentGoal].push(u);
    });

    // Unique card counts across primary goals (no double counting of child umbrellas)
    var uniqueCardSet = {};
    var uniqueDoneSet = {};
    primaryGoals.forEach(function (g) {
      var list = Array.isArray(g.descendants) && g.descendants.length
        ? g.descendants
        : (Array.isArray(g.cards) ? g.cards : []);
      if (list.length) {
        list.forEach(function (cid) {
          var k = String(cid).toLowerCase();
          uniqueCardSet[k] = true;
          var co = cardsMap[k];
          if (co && (co.isDone || co.status === 'done')) uniqueDoneSet[k] = true;
        });
      }
    });
    var totalCards = Object.keys(uniqueCardSet).length || primaryGoals.reduce(function (s, g) { return s + Number(g.total || 0); }, 0);
    var doneCards = Object.keys(uniqueCardSet).length ? Object.keys(uniqueDoneSet).length : primaryGoals.reduce(function (s, g) { return s + Number(g.done || 0); }, 0);
    var reachedCnt = primaryGoals.filter(function (g) {
      return String(g.status || '').toLowerCase() === 'reached' || String(g.status || '').toLowerCase() === 'done';
    }).length;
    var overallPct = pct(doneCards, totalCards);

    var q = goalsUi.search.trim().toLowerCase();
    var matchesGoalFilter = function (g) {
      var isReached = String(g.status || '').toLowerCase() === 'reached' || String(g.status || '').toLowerCase() === 'done';
      if (goalsUi.statusFilter === 'done' && !isReached) return false;
      if (goalsUi.statusFilter === 'open' && isReached) return false;
      if (!q) return true;
      return (String(g.name || g.title || '') + ' ' + String(g.label || '') + ' ' + String(g.req || '')).toLowerCase().indexOf(q) !== -1;
    };

    var renderGoalCardItem = function (g, isUmbrellaCard) {
      var p = g.progressPct != null ? Number(g.progressPct) : (g.pct != null ? Number(g.pct) : pct(g.done, g.total));
      var isDone = p >= 100 && Number(g.total || 0) > 0;
      var totalNum = Number(g.total || 0);
      var progressBadgeText = totalNum === 0
        ? tr('v3.goals.noLinkedCards', 'No linked cards')
        : ((g.done || 0) + '/' + totalNum + ' \u00b7 ' + p + '%');
      var statusRaw = String(g.status || 'open');
      var sb = g.sourceBrief && typeof g.sourceBrief === 'object' ? g.sourceBrief : null;
      var sourceBriefHtml = sb
        ? '<div class="v3gl-source-row">' +
            '<span>' + esc(tr('v3.goals.sourceBrief', 'Source interview')) + ':</span>' +
            '<button type="button" class="v3gl-source-btn" data-iv-open-rel="' + esc(sb.rel || '') + '" data-iv-open-path="' + esc(sb.path || '') + '">' + esc(sb.title || sb.rel || sb.path) + '</button>' +
          '</div>'
        : '';
      // Prohibition 8: advisory suggestion only, never mutates or auto-locks status to 'reached'
      var advisoryHtml = g.reachedSuggestion
        ? '<div class="v3ggf-advisory" data-reached-advisory="1">' + esc(tr('v3.goals.reachedHint', 'All child cards are done \u2014 ready for human confirmation (Prohibition 8, advisory only).')) + '</div>'
        : '';
      var wavesHtml = renderGoalWavesMiniLadder(g, cardsMap);
      var telemHtml = renderGoalTelemetryLine(g);
      var blockers = Array.isArray(g.blockers) ? g.blockers : [];
      var blockersHtml = blockers.length
        ? '<div class="v3ggf-blocker-box">' +
            '<strong>' + esc(tr('v3.goals.blockersTitle', 'Blockers ({n})', { n: blockers.length })) + '</strong>' +
            blockers.slice(0, 5).map(function (b) {
              var by = Array.isArray(b.blockedBy) ? b.blockedBy.join(', ') : '';
              return '<div><code>' + esc(b.card || '') + '</code> ' + esc(tr('v3.goals.blockedBy', 'blocked by')) + ' <code>' + esc(by) + '</code></div>';
            }).join('') +
          '</div>'
        : '';
      var childUmbs = (!isUmbrellaCard && g.id && umbrellasByParent[g.id]) ? umbrellasByParent[g.id] : [];
      var innerUmbsHtml = childUmbs.length
        ? '<div class="v3ggf-filters" style="align-items:center;">' +
            '<span class="v3ggf-eyebrow">' + esc(tr('v3.goals.innerUmbrellas', 'Umbrellas inside')) + ':</span>' +
            childUmbs.map(function (u) {
              var up = splitGoalCodeAndName(u);
              var uDone = Number(u.progressPct || 0) >= 100 && Number(u.total || 0) > 0;
              var openAttr = u.cardId ? (' data-open-card="' + esc(u.cardId) + '"') : '';
              return '<button type="button" class="v3ggf-btn" style="padding:2px 7px;font-size:10.5px;"' + openAttr + '>' +
                esc((up.code ? (up.code + ' \u00b7 ') : '') + trimText(up.title, 26) + ' (' + (u.done || 0) + '/' + (u.total || 0) + ')') +
                (uDone ? ' \u2713' : '') +
              '</button>';
            }).join('') +
          '</div>'
        : '';
      var parentBadgeHtml = (isUmbrellaCard && g.parentGoal)
        ? '<span class="v3ggf-pill blue">' + esc(tr('v3.goals.parentGoalBadge', 'in {code}', { code: codeByGoalId[g.parentGoal] || g.parentGoal })) + '</span>'
        : '';
      var treeIds = Array.isArray(g.descendants) && g.descendants.length
        ? g.descendants
        : (Array.isArray(g.children) && g.children.length ? g.children : (Array.isArray(g.cards) ? g.cards : []));
      var treeHtml = treeIds.length
        ? '<details class="v3ggf-details">' +
            '<summary>' + esc(tr('v3.goals.treeToggle', 'Goal tree: {n} cards', { n: treeIds.length })) + '</summary>' +
            '<div class="v3ggf-goal-tree">' + treeIds.slice(0, 30).map(function (cid) {
              var cObj = cardsMap[String(cid).toLowerCase()];
              var stVal = cObj ? String(cObj.status || '') : '';
              var pillCls = stVal === 'done' ? 'green' : (stVal === 'in-progress' || stVal === 'review' ? 'amber' : '');
              return '<div class="v3ggf-tree-node">' +
                '<button type="button" class="v3ggf-btn" style="padding:2px 7px;font-size:10.5px;" data-open-card="' + esc(cid) + '">' + esc(cid) + '</button>' +
                '<span style="flex:1;min-width:120px;font-size:11px;">' + esc(trimText((cObj && cObj.title) || cid, 58)) + '</span>' +
                (stVal ? '<span class="v3ggf-pill ' + pillCls + '">' + esc(stVal) + '</span>' : '') +
              '</div>';
            }).join('') + '</div>' +
          '</details>'
        : '';
      var parts = splitGoalCodeAndName(g);
      return (
        '<div class="v3ggf-card" data-goal-id="' + esc(g.id || '') + '" style="border-top:3px solid ' + (isDone ? 'var(--spring,#3b8252)' : (isUmbrellaCard ? 'var(--winter,#2b5f8c)' : 'var(--accent,#b85a27)')) + ';">' +
          '<div class="v3ggf-panel-head">' +
            '<div class="v3ggf-filters">' +
              '<span class="v3ggf-pill ' + (isUmbrellaCard ? 'blue' : 'accent') + '">' + esc(parts.code || g.label || g.id) + '</span>' +
              parentBadgeHtml +
              '<span class="v3ggf-pill" data-goal-status="' + esc(statusRaw) + '">' + esc(statusRaw) + '</span>' +
              (g.orphanRisk ? '<span class="v3ggf-pill bad">' + esc(tr('v3.goals.orphanRisk', 'Orphan risk')) + '</span>' : '') +
            '</div>' +
            '<span class="v3ggf-pill ' + (isDone ? 'green' : (totalNum === 0 ? '' : 'amber')) + '">' + esc(progressBadgeText) + '</span>' +
          '</div>' +
          '<strong>' + esc(parts.title || g.name || g.id) + '</strong>' +
          innerUmbsHtml +
          sourceBriefHtml +
          '<div class="v3ggf-progress"><span style="width:' + p + '%;"></span></div>' +
          advisoryHtml +
          wavesHtml +
          telemHtml +
          blockersHtml +
          (g.req ? '<div class="v3ggf-note">' + esc(g.req) + '</div>' : '') +
          treeHtml +
        '</div>'
      );
    };

    var filteredPrimary = primaryGoals.filter(matchesGoalFilter);
    var goalCardsHtml = filteredPrimary.length
      ? '<div class="v3ggf-cards">' + filteredPrimary.map(function (g) { return renderGoalCardItem(g, false); }).join('') + '</div>'
      : '<div class="v3ggf-empty">' + esc(tr('v3.goals.emptyGoals', 'No goal files found.')) + '</div>';

    var umbrellasPanelHtml = '';
    if (hasSplit) {
      var filteredUmbs = umbrellaGoals.filter(matchesGoalFilter);
      var umbDoneCards = umbrellaGoals.reduce(function (s, u) { return s + Number(u.done || 0); }, 0);
      var umbTotalCards = umbrellaGoals.reduce(function (s, u) { return s + Number(u.total || 0); }, 0);
      var umbPct = pct(umbDoneCards, umbTotalCards);
      umbrellasPanelHtml =
        '<div class="v3ggf-panel" id="v3gl-umbrellas-section">' +
          '<div class="v3ggf-panel-head">' +
            '<div>' +
              '<span class="v3ggf-eyebrow">' + esc(tr('v3.goals.umbrellasTitle', 'Target Umbrella Tasks (#goal)')) + '</span>' +
              '<h3>' + esc(tr('v3.goals.umbrellasTitle', 'Target Umbrella Tasks (#goal)')) + ' (' + esc(fmtNum(umbrellaGoals.length)) + ')</h3>' +
              '<div class="v3ggf-sub">' + esc(tr('v3.goals.umbrellasSub', 'Scoped umbrella programs living inside global goals: each carries its waves and child tasks.')) + '</div>' +
            '</div>' +
            '<span class="v3ggf-pill green">' + esc(umbPct + '% \u00b7 ' + umbDoneCards + '/' + umbTotalCards) + '</span>' +
          '</div>' +
          '<div class="v3ggf-svg-wrap">' + renderGoalsProgressSvg(umbrellaGoals) + '</div>' +
          (filteredUmbs.length
            ? '<div class="v3ggf-cards">' + filteredUmbs.map(function (u) { return renderGoalCardItem(u, true); }).join('') + '</div>'
            : '<div class="v3ggf-empty">' + esc(tr('v3.goals.emptyGoals', 'No goal files found.')) + '</div>') +
        '</div>';
    }

    var orphansHtml = orphans.length
      ? '<div class="v3ggf-panel">' +
          '<div class="v3ggf-panel-head"><h3>' + esc(tr('v3.goals.orphansTitle', 'Orphan cards (not linked to any #goal)')) + '</h3><span class="v3ggf-pill bad">' + esc(fmtNum(orphans.length)) + '</span></div>' +
          '<div class="v3ggf-table-wrap" style="max-height:280px;"><table class="v3ggf-table">' +
            '<thead><tr><th>ID</th><th>' + esc(tr('v3.graphs.col.name', 'Node / Asset')) + '</th><th>' + esc(tr('v3.ggf.common.status', 'Status')) + '</th><th>Lane</th></tr></thead>' +
            '<tbody>' + orphans.slice(0, 60).map(function (oid) {
              var cObj = cardsMap[String(oid).toLowerCase()];
              var stVal = cObj ? String(cObj.status || '-') : '-';
              var pillCls = stVal === 'done' ? 'green' : (stVal === 'in-progress' || stVal === 'review' ? 'amber' : '');
              return '<tr class="clickable" data-open-card="' + esc(oid) + '"><td><code>' + esc(oid) + '</code></td><td>' + esc((cObj && cObj.title) || oid) + '</td><td><span class="v3ggf-pill ' + pillCls + '">' + esc(stVal) + '</span></td><td>' + esc((cObj && (cObj.laneLabel || cObj.epic)) || '-') + '</td></tr>';
            }).join('') + '</tbody>' +
          '</table></div>' +
        '</div>'
      : '<div class="v3ggf-panel"><div class="v3ggf-panel-head"><h3>' + esc(tr('v3.goals.orphansTitle', 'Orphan cards (not linked to any #goal)')) + '</h3><span class="v3ggf-pill green">0</span></div><div class="v3ggf-sub">' + esc(tr('v3.goals.orphansEmpty', 'No orphan cards found.')) + '</div></div>';

    var part2Html =
      '<section class="v3ggf-stack" id="v3gl-goals-section">' +
        '<div class="v3ggf-panel">' +
          '<div class="v3ggf-panel-head">' +
            '<div>' +
              '<span class="v3ggf-eyebrow">' + esc(hasSplit ? tr('v3.goals.globalTitle', 'Global Goals') : tr('v3.goals.flow.goals', '2. Product Goals (#goal)')) + '</span>' +
              '<h3>' + esc(hasSplit ? tr('v3.goals.globalTitle', 'Global Goals') : tr('v3.goals.kpi.targets', 'Target goals (#goal)')) + '</h3>' +
              '<div class="v3ggf-sub">' + esc(tr('v3.goals.hero.note', 'Unified flow: interviews shape the end-image, product goals (#goal) track wave execution and readiness.')) + '</div>' +
            '</div>' +
            '<span class="v3ggf-pill green">' + esc(overallPct + '% \u00b7 ' + doneCards + '/' + totalCards) + '</span>' +
          '</div>' +
          '<div class="v3ggf-kpis">' +
            '<div class="v3ggf-kpi accent"><span class="v3ggf-kpi-l">' + esc(hasSplit ? tr('v3.goals.globalTitle', 'Global Goals') : tr('v3.goals.kpi.targets', 'Target goals')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(primaryGoals.length)) + '</span></div>' +
            '<div class="v3ggf-kpi green"><span class="v3ggf-kpi-l">' + esc(tr('v3.goals.kpi.reached', 'Reached')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(reachedCnt)) + '</span></div>' +
            '<div class="v3ggf-kpi amber"><span class="v3ggf-kpi-l">' + esc(tr('v3.goals.kpi.open', 'In progress')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(Math.max(0, primaryGoals.length - reachedCnt))) + '</span></div>' +
            '<div class="v3ggf-kpi blue"><span class="v3ggf-kpi-l">' + esc(tr('v3.goals.kpi.linkedCards', 'Linked cards')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(totalCards)) + '</span></div>' +
            '<div class="v3ggf-kpi ' + (orphans.length ? 'accent' : 'green') + '"><span class="v3ggf-kpi-l">' + esc(tr('v3.goals.kpi.orphans', 'Orphan cards')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(orphans.length)) + '</span></div>' +
          '</div>' +
          (primaryGoals.length ? '<div class="v3ggf-svg-wrap">' + renderGoalsProgressSvg(primaryGoals) + '</div>' : '') +
          '<div class="v3ggf-filters">' +
            '<input type="search" class="v3ggf-input" id="v3gl-search" placeholder="' + esc(tr('v3.ggf.common.search', 'Search...')) + '" value="' + esc(goalsUi.search) + '"/>' +
            '<button type="button" class="v3ggf-btn' + (goalsUi.statusFilter === 'all' ? ' active' : '') + '" data-gl-flt="all">' + esc(tr('v3.goals.filter.all', 'All')) + '</button>' +
            '<button type="button" class="v3ggf-btn' + (goalsUi.statusFilter === 'open' ? ' active' : '') + '" data-gl-flt="open">' + esc(tr('v3.goals.filter.open', 'Open')) + '</button>' +
            '<button type="button" class="v3ggf-btn' + (goalsUi.statusFilter === 'done' ? ' active' : '') + '" data-gl-flt="done">' + esc(tr('v3.goals.filter.done', 'Reached')) + '</button>' +
          '</div>' +
          goalCardsHtml +
        '</div>' +
        umbrellasPanelHtml +
        orphansHtml +
      '</section>';

    var activeSubtab = goalsUi.subtab === 'interviews' ? 'interviews' : 'goals';
    var bf = gData.briefFreeze && typeof gData.briefFreeze === 'object' ? gData.briefFreeze : null;
    var mi = gData.marketInterview && typeof gData.marketInterview === 'object' ? gData.marketInterview : null;
    var protocolBadgesHtml = '';
    if (bf && bf.frozen) {
      protocolBadgesHtml += '<span class="v3ggf-pill" title="' + esc(tr('v3.goals.briefFreezeHint', 'Unlock requires "human approved" in card History (guard-brief-freeze)')) + '">' + esc(tr('v3.goals.briefFrozen', 'Brief frozen')) + ' (' + esc(bf.guard || 'guard-brief-freeze') + ')</span>';
    }
    if (mi) {
      var miStatus = String(mi.status || 'absent').toLowerCase();
      var miCls = miStatus === 'active' ? 'green' : (miStatus === 'skipped' ? 'amber' : '');
      protocolBadgesHtml += '<span class="v3ggf-pill ' + miCls + '" title="' + esc(mi.path || 'project/ops/MARKET.md') + '">' + esc(tr('v3.goals.marketInterview', 'Market interview')) + ': ' + esc(miStatus) + '</span>';
    }

    host.innerHTML =
      '<div class="v3ggf-stack">' +
        '<div class="v3ggf-bar" style="justify-content:flex-start;gap:16px;">' +
          '<div class="v3ggf-title-wrap">' +
            '<span class="v3ggf-eyebrow">' + esc(tr('v3.goals.eyebrow', '9 \u00b7 Intent \u00b7 Interviews & Product Goals (#goal)')) + '</span>' +
            '<h2 class="v3ggf-title">' + esc(mainGoalText) + '</h2>' +
          '</div>' +
          '<div class="v3ggf-filters" role="tablist">' +
            '<button type="button" role="tab" aria-selected="' + (activeSubtab === 'goals' ? 'true' : 'false') + '" class="v3ggf-btn' + (activeSubtab === 'goals' ? ' active' : '') + '" data-gl-subtab="goals">' + esc(tr('v3.goals.subtab.goals', 'Goals')) + ' (' + esc(fmtNum(targets.length)) + ')</button>' +
            '<button type="button" role="tab" aria-selected="' + (activeSubtab === 'interviews' ? 'true' : 'false') + '" class="v3ggf-btn' + (activeSubtab === 'interviews' ? ' active' : '') + '" data-gl-subtab="interviews">' + esc(tr('v3.goals.subtab.interviews', 'Interviews')) + ' (' + esc(fmtNum(briefItems.length)) + ')</button>' +
            protocolBadgesHtml +
          '</div>' +
        '</div>' +
        (activeSubtab === 'interviews' ? part1Html : part2Html) +
      '</div>';

    // Goals / Interviews subtab switch
    host.querySelectorAll('[data-gl-subtab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = btn.getAttribute('data-gl-subtab');
        if (next === 'goals' || next === 'interviews') {
          goalsUi.subtab = next;
          rerender();
        }
      });
    });

    // Interview Catalog & Reader bindings
    host.querySelectorAll('[data-iv-cat]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        goalsUi.ivCategory = btn.getAttribute('data-iv-cat') || 'all';
        rerender();
      });
    });
    host.querySelectorAll('[data-iv-scope]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = btn.getAttribute('data-iv-scope') || 'all';
        if (next === 'all' || next === 'goal' || next === 'project') {
          goalsUi.ivScope = next;
          rerender();
        }
      });
    });
    host.querySelectorAll('[data-iv-status]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        goalsUi.ivStatus = btn.getAttribute('data-iv-status') || 'all';
        rerender();
      });
    });
    var ivSearchEl = host.querySelector('#v3iv-search');
    if (ivSearchEl) {
      ivSearchEl.addEventListener('input', function () {
        goalsUi.ivSearch = ivSearchEl.value;
        rerender();
        var nf = host.querySelector('#v3iv-search');
        if (nf && typeof nf.focus === 'function') {
          nf.focus();
          if (typeof nf.setSelectionRange === 'function') {
            try { nf.setSelectionRange(nf.value.length, nf.value.length); } catch (_e) { /* ignore */ }
          }
        }
      });
    }
    host.querySelectorAll('[data-iv-open-path], [data-iv-open-rel]').forEach(function (el) {
      el.addEventListener('click', function () {
        var rel = el.getAttribute('data-iv-open-rel') || '';
        var pth = el.getAttribute('data-iv-open-path') || (rel ? ('project/brief/' + rel) : '');
        if (!pth && !rel) return;
        goalsUi.subtab = 'interviews';
        goalsUi.activePageRel = rel || null;
        goalsUi.activePagePath = pth || null;
        rerender();
        var sec = host.querySelector('#v3gl-iv-section');
        if (sec && typeof sec.scrollIntoView === 'function') {
          try { sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (_e) { /* ignore */ }
        }
      });
    });
    host.querySelectorAll('[data-iv-back]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        goalsUi.activePageRel = null;
        goalsUi.activePagePath = null;
        rerender();
      });
    });
    host.querySelectorAll('[data-iv-anchor]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var slug = btn.getAttribute('data-iv-anchor') || '';
        if (!slug) return;
        var target = host.querySelector('#iv-h-' + slug);
        if (target && typeof target.scrollIntoView === 'function') {
          try { target.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (_e) { /* ignore */ }
        }
      });
    });

    // Product Goals bindings
    host.querySelectorAll('[data-gl-flt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        goalsUi.statusFilter = btn.getAttribute('data-gl-flt') || 'all';
        rerender();
      });
    });
    var bindCardAndWaveButtons = function (scopeEl) {
      if (!scopeEl) return;
      scopeEl.querySelectorAll('[data-goal-wave]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var raw = btn.getAttribute('data-goal-wave') || '';
          var idx = raw.indexOf('::');
          if (idx === -1) return;
          var gKey = raw.slice(0, idx);
          var wId = raw.slice(idx + 2);
          goalsUi.expandedWaves[gKey] = goalsUi.expandedWaves[gKey] === wId ? null : wId;
          rerender();
        });
      });
      scopeEl.querySelectorAll('[data-open-card]').forEach(function (el) {
        el.addEventListener('click', function () {
          var cid = el.getAttribute('data-open-card');
          if (cid) openCardInPlace(cid, cardsMap);
        });
      });
    };
    var gs = host.querySelector('#v3gl-search');
    if (gs) {
      gs.addEventListener('input', function () {
        goalsUi.search = gs.value;
        q = goalsUi.search.trim().toLowerCase();
        var primaryBox = host.querySelector('#v3gl-goals-section .v3ggf-panel > .v3ggf-cards, #v3gl-goals-section .v3ggf-panel > .v3ggf-empty');
        if (primaryBox) {
          var nextPrimary = primaryGoals.filter(matchesGoalFilter);
          var pWrap = document.createElement('div');
          pWrap.innerHTML = nextPrimary.length
            ? '<div class="v3ggf-cards">' + nextPrimary.map(function (g) { return renderGoalCardItem(g, false); }).join('') + '</div>'
            : '<div class="v3ggf-empty">' + esc(tr('v3.goals.emptyGoals', 'No goal files found.')) + '</div>';
          var pNode = pWrap.firstElementChild;
          if (pNode) {
            primaryBox.replaceWith(pNode);
            bindCardAndWaveButtons(pNode);
          }
        }
        var umbBox = host.querySelector('#v3gl-umbrellas-section > .v3ggf-cards, #v3gl-umbrellas-section > .v3ggf-empty');
        if (umbBox && hasSplit) {
          var nextUmbs = umbrellaGoals.filter(matchesGoalFilter);
          var uWrap = document.createElement('div');
          uWrap.innerHTML = nextUmbs.length
            ? '<div class="v3ggf-cards">' + nextUmbs.map(function (u) { return renderGoalCardItem(u, true); }).join('') + '</div>'
            : '<div class="v3ggf-empty">' + esc(tr('v3.goals.emptyGoals', 'No goal files found.')) + '</div>';
          var uNode = uWrap.firstElementChild;
          if (uNode) {
            umbBox.replaceWith(uNode);
            bindCardAndWaveButtons(uNode);
          }
        }
      });
    }
    host.querySelectorAll('[data-goal-wave]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var raw = btn.getAttribute('data-goal-wave') || '';
        var idx = raw.indexOf('::');
        if (idx === -1) return;
        var gKey = raw.slice(0, idx);
        var wId = raw.slice(idx + 2);
        goalsUi.expandedWaves[gKey] = goalsUi.expandedWaves[gKey] === wId ? null : wId;
        rerender();
      });
    });
    host.querySelectorAll('[data-open-card]').forEach(function (el) {
      el.addEventListener('click', function () {
        var cid = el.getAttribute('data-open-card');
        if (cid) openCardInPlace(cid, cardsMap);
      });
    });
  }

  // ==============================================================================================
  // TAB 3: FORMA \u2014 WU-XING SQUARE + ALL 11 SUBTABS (#view-forma)
  // ==============================================================================================

  var FORMA_SUBTABS = [
    { id: 'overview', key: 'v3.forma.tab.overview', fb: 'Overview' },
    { id: 'tree', key: 'v3.forma.tab.tree', fb: 'Tree' },
    { id: 'processes', key: 'v3.forma.tab.processes', fb: 'Processes' },
    { id: 'nodes', key: 'v3.forma.tab.nodes', fb: 'Nodes 5+5' },
    { id: 'cards', key: 'v3.forma.tab.cards', fb: 'Cards' },
    { id: 'roles', key: 'v3.forma.tab.roles', fb: 'Role City' },
    { id: 'boards', key: 'v3.forma.tab.boards', fb: '10 Boards' },
    { id: 'laws', key: 'v3.forma.tab.laws', fb: 'Laws 5+20' },
    { id: 'phrases', key: 'v3.forma.tab.phrases', fb: 'Operator Phrases' },
    { id: 'models', key: 'v3.forma.tab.models', fb: 'Models' },
    { id: 'skills', key: 'v3.forma.tab.skills', fb: 'Skills' },
    { id: 'mcp', key: 'v3.forma.tab.mcp', fb: 'Connectors' },
    { id: 'scripts', key: 'v3.forma.tab.scripts', fb: 'Scripts' },
    { id: 'hooks', key: 'v3.forma.tab.hooks', fb: 'Hooks' },
    { id: 'guards', key: 'v3.forma.tab.guards', fb: 'Guards' },
    { id: 'engines', key: 'v3.forma.tab.engines', fb: 'Engines' },
    { id: 'core', key: 'v3.forma.tab.core', fb: 'Core & Arsenal' }
  ];

  var formaUi = {
    subtab: 'overview',
    treeFilter: 'all',
    treeSearch: '',
    treeSelected: null,
    treeEngine: '',
    treeScale: 0.56,
    treeTx: 20,
    treeTy: 10,
    selectedNodeId: 'Intent',
    cardsLaneFilter: 'all',
    roleFilter: 'all',
    roleSearch: '',
    roleView: 'cards',
    boardClass: 'all',
    lawSearch: '',
    phraseFilter: 'all',
    phraseSearch: '',
    modelFilter: 'all',
    modelProvider: 'all',
    modelSearch: '',
    modelView: 'cards',
    skillFilter: 'all',
    skillConsumer: 'all',
    skillSearch: '',
    mcpFilter: 'all',
    mcpSearch: '',
    scriptFilter: 'all',
    scriptSearch: '',
    hookFilter: 'all',
    hookSearch: ''
  };

  function getFormaNodes(forma) {
    var src = Array.isArray(forma.nodes) ? forma.nodes.filter(Boolean) : [];
    var byId = {};
    src.forEach(function (n) { byId[n.id || n.name] = n; });
    var pairsById = {};
    (Array.isArray(forma.nodePairs) ? forma.nodePairs : []).forEach(function (p) {
      if (p && p.node) pairsById[p.node] = p;
    });
    return WUXING_CANON.map(function (c) {
      var live = byId[c.id] || {};
      var pair = pairsById[c.id] || {};
      return {
        id: c.id,
        name: live.name || c.id,
        ru: live.ru || c.id,
        element: tr('v3.forma.wuxing.' + String(c.elementKey).replace('v3.forma.wuxing.', ''), c.elementFallback),
        color: live.color || c.color,
        x: c.x,
        y: c.y,
        epic: live.epic || c.epic,
        vector: live.vector || (pair.judges ? (pair.judges + ' / ' + (pair.decides || '')) : ''),
        collapse: live.collapse || pair.collapses || '',
        cards: Number(live.cards || pair.cards || 0),
        attempts: Number(live.attempts || pair.attempts || 0),
        tokens: Number(live.tokens || pair.tokens || 0),
        active: Number(live.active || 0),
        done: Number(live.done || 0),
        engines: Array.isArray(live.engines) ? live.engines : []
      };
    });
  }

  function getFormaModelsBundle(forma) {
    var m = forma.models;
    if (m && typeof m === 'object' && !Array.isArray(m)) {
      return {
        models: Array.isArray(m.models) ? m.models.filter(Boolean) : [],
        harnesses: Array.isArray(m.harnesses) ? m.harnesses.filter(Boolean) : [],
        apiProviders: Array.isArray(m.apiProviders) ? m.apiProviders.filter(Boolean) : []
      };
    }
    return {
      models: Array.isArray(m) ? m.filter(Boolean) : [],
      harnesses: [],
      apiProviders: []
    };
  }

  // Canonical Wu-Xing Square SVG: Spec=Wood (TL), Kit=Water (TR), Core=Metal (Center), Intent=Fire (BL), Run=Earth (BR)
  function renderWuXingSquareSvg(nodes) {
    var byId = {};
    nodes.forEach(function (n) { byId[n.id] = n; });
    var genPairs = [
      ['Spec', 'Intent'],   // Wood -> Fire
      ['Intent', 'Run'],    // Fire -> Earth
      ['Run', 'Core'],      // Earth -> Metal
      ['Core', 'Kit'],      // Metal -> Water
      ['Kit', 'Spec']       // Water -> Wood
    ];
    var ctrlPairs = [
      ['Spec', 'Run'],      // Wood controls Earth
      ['Kit', 'Intent'],    // Water controls Fire
      ['Core', 'Spec'],     // Metal controls Wood
      ['Intent', 'Core'],   // Fire controls Metal
      ['Run', 'Kit']        // Earth controls Water
    ];

    var lines = '';
    ctrlPairs.forEach(function (pair) {
      var a = byId[pair[0]];
      var b = byId[pair[1]];
      if (a && b) {
        lines += '<line x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '" stroke="#c7b89c" stroke-width="1.3" stroke-dasharray="4 4"/>';
      }
    });
    genPairs.forEach(function (pair) {
      var a = byId[pair[0]];
      var b = byId[pair[1]];
      if (a && b) {
        lines += '<line x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '" stroke="' + a.color + '" stroke-width="2.2" opacity="0.72" marker-end="url(#wx-arr)"/>';
      }
    });

    var boxes = nodes.map(function (n) {
      return (
        '<g class="v3ggf-node-g" data-fsub="nodes">' +
          '<rect x="' + (n.x - 74) + '" y="' + (n.y - 34) + '" width="148" height="68" rx="12" fill="var(--card,#fffdf8)" stroke="' + n.color + '" stroke-width="2.5"/>' +
          '<text x="' + n.x + '" y="' + (n.y - 10) + '" text-anchor="middle" font-size="13" font-weight="700" font-family="var(--font-sans,sans-serif)" fill="var(--ink,#242019)">' + esc(n.id) + '</text>' +
          '<text x="' + n.x + '" y="' + (n.y + 7) + '" text-anchor="middle" font-size="10.5" font-weight="700" font-family="var(--font-mono,monospace)" fill="' + n.color + '">' + esc(n.element) + '</text>' +
          '<text x="' + n.x + '" y="' + (n.y + 23) + '" text-anchor="middle" font-size="9.5" font-family="var(--font-mono,monospace)" fill="var(--muted,#6e6250)">' + esc(fmtNum(n.cards) + ' \u00b7 #' + n.epic) + '</text>' +
        '</g>'
      );
    }).join('');

    return (
      '<svg viewBox="0 0 520 336" xmlns="http://www.w3.org/2000/svg">' +
        '<defs><marker id="wx-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#7c6f5b"/></marker></defs>' +
        '<rect x="20" y="20" width="480" height="296" rx="16" fill="#faf5ea" stroke="#dfd3bc" stroke-width="1"/>' +
        lines +
        boxes +
      '</svg>'
    );
  }

  function renderGuardHitsSvg(guards) {
    var top = (guards || []).filter(function (g) { return Number(g.events || 0) > 0; }).slice(0, 10);
    if (!top.length) return '<div class="v3ggf-empty">' + esc(tr('v3.ggf.common.empty', 'No guard events recorded yet.')) + '</div>';
    var maxV = Math.max(1, Math.max.apply(null, top.map(function (g) { return Number(g.events || 0); })));
    var rowH = 24;
    var h = top.length * rowH + 16;
    var rows = top.map(function (g, i) {
      var y = 8 + i * rowH;
      var w = Math.max(4, Math.round((Number(g.events || 0) / maxV) * 290));
      return (
        '<text x="6" y="' + (y + 14) + '" font-size="10.5" font-family="var(--font-mono,monospace)" fill="var(--ink,#242019)">' + esc(trimText(g.id || g.name, 22)) + '</text>' +
        '<rect x="176" y="' + (y + 4) + '" width="' + w + '" height="11" rx="4" fill="var(--accent,#b85a27)"/>' +
        '<text x="474" y="' + (y + 14) + '" font-size="10.5" font-family="var(--font-mono,monospace)" fill="var(--muted,#6e6250)">' + esc(fmtNum(g.events || 0)) + '</text>'
      );
    }).join('');
    return '<svg viewBox="0 0 540 ' + h + '" xmlns="http://www.w3.org/2000/svg">' + rows + '</svg>';
  }

  function wxElemGlyph(id, color) {
    var paths = {
      Spec: '<path d="M12 3c-2.5 3-5 6-5 9a5 5 0 0 0 10 0c0-3-2.5-6-5-9z" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 12v8" stroke="' + color + '" stroke-width="1.6" stroke-linecap="round"/>',
      Kit: '<path d="M12 3.5C12 3.5 6.5 9.5 6.5 13.5a5.5 5.5 0 0 0 11 0C17.5 9.5 12 3.5 12 3.5z" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linejoin="round"/>',
      Core: '<polygon points="12,3 20,12 12,21 4,12" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.2" fill="' + color + '"/>',
      Intent: '<path d="M12 3c1.8 2.8 5 4.6 5 9a5 5 0 0 1-10 0c0-2.4 1.3-4.6 2.8-6.2.1 1.4.8 2.4 1.7 2.8C11.2 6.8 11.4 4.8 12 3z" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linejoin="round"/>',
      Run: '<polygon points="12,4 20,19 4,19" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linejoin="round"/><line x1="8" y1="15" x2="16" y2="15" stroke="' + color + '" stroke-width="1.5"/>'
    };
    return '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">' + (paths[id] || paths.Core) + '</svg>';
  }

  function renderWuXingSquare(nodes) {
    var coords = {
      Spec: { left: '33%', top: '29%' },
      Kit: { left: '67%', top: '29%' },
      Core: { left: '50%', top: '50%' },
      Intent: { left: '33%', top: '71%' },
      Run: { left: '67%', top: '71%' }
    };
    var roleFallbacks = {
      Spec: 'Slicing',
      Kit: 'Kitting',
      Core: 'Balance',
      Intent: 'Intent',
      Run: 'Execution'
    };
    var cards = (nodes || []).map(function (n) {
      var pos = coords[n.id] || { left: '50%', top: '50%' };
      var roleTxt = tr('v3.forma.wuxing.role.' + n.id, roleFallbacks[n.id] || n.id);
      return (
        '<button type="button" class="v3wx-node" data-open-wuxing="' + esc(n.id) + '" style="left:' + pos.left + ';top:' + pos.top + ';border-top:3px solid ' + n.color + ';">' +
          '<span class="v3wx-node-top">' + wxElemGlyph(n.id, n.color) + '<span>' + esc(n.id) + '</span></span>' +
          '<span class="v3wx-node-el" style="color:' + n.color + ';">' + esc(n.element) + '</span>' +
          '<span class="v3wx-node-role">' + esc(roleTxt) + '</span>' +
          '<span class="v3wx-node-meta">#' + esc(n.epic) + ' \u00b7 ' + esc(fmtNum(n.cards)) + '</span>' +
        '</button>'
      );
    }).join('');

    return (
      '<div class="v3wx-wrap">' +
        '<div class="v3wx-canvas">' + cards + '</div>' +
        '<div class="v3wx-legend">' +
          '<div class="v3wx-leg-item">' +
            '<span class="v3wx-leg-line"></span>' +
            '<span class="v3wx-leg-txt">' +
              '<span class="v3wx-leg-t">' + esc(tr('v3.forma.wuxing.genTitle', 'Generation cycle')) + '</span>' +
              '<span class="v3wx-leg-d">' + esc(tr('v3.forma.wuxing.genDesc', 'Intent \u2192 Spec \u2192 Kit \u2192 Run \u2192 Core')) + '</span>' +
            '</span>' +
          '</div>' +
          '<div class="v3wx-leg-item">' +
            '<span class="v3wx-leg-line is-ctrl"></span>' +
            '<span class="v3wx-leg-txt">' +
              '<span class="v3wx-leg-t">' + esc(tr('v3.forma.wuxing.ctrlTitle', 'Control cycle')) + '</span>' +
              '<span class="v3wx-leg-d">' + esc(tr('v3.forma.wuxing.ctrlDesc', 'Cross-checks & elemental balance')) + '</span>' +
            '</span>' +
          '</div>' +
          '<div class="v3wx-leg-item">' +
            '<span class="v3wx-leg-txt">' +
              '<span class="v3wx-leg-t">' + esc(tr('v3.forma.wuxing.seasonTitle', 'Element \u2194 Season layout')) + '</span>' +
              '<span class="v3wx-leg-d">' + esc(tr('v3.forma.wuxing.seasonDesc', 'Spec: Wood \u00b7 Kit: Water (Autumn) \u00b7 Intent: Fire \u00b7 Run: Earth (Winter) \u00b7 Core: Metal (Center)')) + '</span>' +
            '</span>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function formaSectionIcon(id, color) {
    var svgs = {
      processes: '<path d="M4 12h5l3-6 4 12 3-6h1" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
      cards: '<rect x="4" y="5" width="16" height="14" rx="2.5" fill="none" stroke="' + color + '" stroke-width="1.8"/><line x1="8" y1="9.5" x2="16" y2="9.5" stroke="' + color + '" stroke-width="1.6"/><line x1="8" y1="13.5" x2="13" y2="13.5" stroke="' + color + '" stroke-width="1.6"/>',
      nodes: '<circle cx="12" cy="5.5" r="2.2" fill="none" stroke="' + color + '" stroke-width="1.7"/><circle cx="6" cy="17.5" r="2.2" fill="none" stroke="' + color + '" stroke-width="1.7"/><circle cx="18" cy="17.5" r="2.2" fill="none" stroke="' + color + '" stroke-width="1.7"/><path d="M10.8 7.5 7.2 15.5M13.2 7.5l3.6 8M8.3 17.5h7.4" stroke="' + color + '" stroke-width="1.5"/>',
      roles: '<circle cx="9.5" cy="8.5" r="3" fill="none" stroke="' + color + '" stroke-width="1.7"/><path d="M4.5 18.5c0-2.8 2.2-5 5-5s5 2.2 5 5" fill="none" stroke="' + color + '" stroke-width="1.7" stroke-linecap="round"/><circle cx="16.5" cy="9.5" r="2" fill="none" stroke="' + color + '" stroke-width="1.6"/><path d="M16.5 14c1.8 0 3.2 1.4 3.5 3.8" fill="none" stroke="' + color + '" stroke-width="1.6" stroke-linecap="round"/>',
      boards: '<rect x="3.5" y="4.5" width="5" height="15" rx="1.5" fill="none" stroke="' + color + '" stroke-width="1.7"/><rect x="9.5" y="4.5" width="5" height="10" rx="1.5" fill="none" stroke="' + color + '" stroke-width="1.7"/><rect x="15.5" y="4.5" width="5" height="13" rx="1.5" fill="none" stroke="' + color + '" stroke-width="1.7"/>',
      laws: '<path d="M12 4v16M7 8h10M6 8l-2 5h4l-2-5zM18 8l-2 5h4l-2-5zM8.5 20h7" fill="none" stroke="' + color + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
      phrases: '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7A2.5 2.5 0 0 1 17.5 16H9l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5v-7z" fill="none" stroke="' + color + '" stroke-width="1.7" stroke-linejoin="round"/><path d="M8 9.5h8M8 12.5h5" stroke="' + color + '" stroke-width="1.6" stroke-linecap="round"/>',
      models: '<polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" fill="none" stroke="' + color + '" stroke-width="1.7" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.5" fill="none" stroke="' + color + '" stroke-width="1.6"/>',
      skills: '<path d="M12 3.5 14.4 9l5.6.6-4.2 3.8 1.2 5.6L12 16l-5 3 1.2-5.6L4 9.6 9.6 9 12 3.5z" fill="none" stroke="' + color + '" stroke-width="1.7" stroke-linejoin="round"/>',
      mcp: '<circle cx="6.5" cy="12" r="2.5" fill="none" stroke="' + color + '" stroke-width="1.7"/><circle cx="17.5" cy="7" r="2.5" fill="none" stroke="' + color + '" stroke-width="1.7"/><circle cx="17.5" cy="17" r="2.5" fill="none" stroke="' + color + '" stroke-width="1.7"/><path d="M8.8 11l6.4-3M8.8 13l6.4 3" stroke="' + color + '" stroke-width="1.6"/>',
      scripts: '<polyline points="7,8 3.5,12 7,16" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><polyline points="17,8 20.5,12 17,16" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><line x1="14" y1="6" x2="10" y2="18" stroke="' + color + '" stroke-width="1.7" stroke-linecap="round"/>',
      hooks: '<path d="M14 5a3 3 0 0 1 3 3c0 2-1.5 3-3 4v3a4 4 0 0 1-8 0v-1.5" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linecap="round"/>',
      guards: '<path d="M12 3.5 19 6.5v5.5c0 4.2-2.9 7.6-7 8.8-4.1-1.2-7-4.6-7-8.8V6.5l7-3z" fill="none" stroke="' + color + '" stroke-width="1.7" stroke-linejoin="round"/><polyline points="9,12 11.2,14.2 15.2,10" fill="none" stroke="' + color + '" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
      engines: '<circle cx="12" cy="12" r="3.2" fill="none" stroke="' + color + '" stroke-width="1.7"/><path d="M12 3.5v2.5M12 18v2.5M3.5 12H6M18 12h2.5M6 6l1.8 1.8M16.2 16.2 18 18M18 6l-1.8 1.8M7.8 16.2 6 18" stroke="' + color + '" stroke-width="1.7" stroke-linecap="round"/>',
      core: '<path d="M12 3.5 20 8v8l-8 4.5L4 16V8l8-4.5z" fill="none" stroke="' + color + '" stroke-width="1.7" stroke-linejoin="round"/><path d="M4 8l8 4.5L20 8M12 12.5v8" fill="none" stroke="' + color + '" stroke-width="1.5"/>'
    };
    return '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">' + (svgs[id] || svgs.core) + '</svg>';
  }

  function renderFormaOverview(forma, nodes) {
    var helpers = Array.isArray(forma.helpers) ? forma.helpers.filter(Boolean) : [];
    var roles = Array.isArray(forma.roles) ? forma.roles.filter(Boolean) : [];
    var boards = Array.isArray(forma.boards) ? forma.boards.filter(Boolean) : [];
    var mBundle = getFormaModelsBundle(forma);
    var skills = Array.isArray(forma.skills) ? forma.skills.filter(Boolean) : [];
    var conns = Array.isArray(forma.connectors) ? forma.connectors.filter(Boolean) : [];
    var scripts = Array.isArray(forma.scripts) ? forma.scripts.filter(Boolean) : [];
    var hooks = Array.isArray(forma.hooks) ? forma.hooks.filter(Boolean) : [];
    var guards = Array.isArray(forma.guards) ? forma.guards.filter(Boolean) : [];
    var engineLaws = Array.isArray(forma.engineLaws) ? forma.engineLaws.filter(Boolean) : [];
    var coreArsenal = forma.coreArsenal && typeof forma.coreArsenal === 'object' ? forma.coreArsenal : {};
    var contours = forma.contours && typeof forma.contours === 'object' ? forma.contours : null;
    var cCounts = contours && contours.counts ? contours.counts : { production: 2, gateways: 2, workshops: 6 };
    var contoursTotal = (cCounts.production || 2) + (cCounts.gateways || 2) + (cCounts.workshops || 6);

    var tiles = [
      { sub: 'processes', lbl: tr('v3.forma.tab.processes', 'Contours'), val: String(contoursTotal), col: '#5c6b7a', desc: tr('v3.forma.ov.desc.processes', '2 production, 2 gateways & 6 trigger workshops') },
      { sub: 'cards', lbl: tr('v3.forma.tab.cards', 'Cards'), val: '5 \u00b7 ' + (boards.length || 10), col: '#b85a27', desc: tr('v3.forma.ov.desc.cards', 'Task format: 5 fields, 4 zones & 10-epic rules') },
      { sub: 'nodes', lbl: tr('v3.forma.tab.nodes', 'Nodes 5+5'), val: nodes.length + '+' + helpers.length, col: '#3b8252', desc: tr('v3.forma.ov.desc.nodes', '5 core elemental nodes & 5 service helpers') },
      { sub: 'roles', lbl: tr('v3.forma.tab.roles', 'Role City'), val: fmtNum(roles.length), col: '#2b5f8c', desc: tr('v3.forma.ov.desc.roles', 'Specialized executor roles and their bindings') },
      { sub: 'boards', lbl: tr('v3.forma.tab.boards', '10 Boards'), val: String(boards.length || 10), col: '#b47d28', desc: tr('v3.forma.ov.desc.boards', 'Epic workshops and flow stewards') },
      { sub: 'laws', lbl: tr('v3.forma.tab.laws', 'Laws 5+20'), val: '7 \u00a7 \u00b7 ' + (forma.prohibitionsCount || 20), col: '#c45136', desc: tr('v3.forma.ov.desc.laws', '7 sections, 5 invariants, 20 prohibitions & \u00a78 engines') },
      { sub: 'phrases', lbl: tr('v3.forma.tab.phrases', 'Operator Phrases'), val: fmtNum(Array.isArray(forma.operatorPhrases) ? forma.operatorPhrases.length : 8), col: '#2b5f8c', desc: tr('v3.forma.ov.desc.phrases', '8 quick-copy commands for audit, models, safety & help') },
      { sub: 'models', lbl: tr('v3.forma.tab.models', 'Models'), val: fmtNum(mBundle.models.length), col: '#5c6b7a', desc: tr('v3.forma.ov.desc.models', '4 modes, 5 nodes & 5 helpers by harness') },
      { sub: 'skills', lbl: tr('v3.forma.tab.skills', 'Skills'), val: fmtNum(skills.length), col: '#3b8252', desc: tr('v3.forma.ov.desc.skills', '3 skill layers: core, project & harness') },
      { sub: 'mcp', lbl: tr('v3.forma.tab.mcp', 'Connectors'), val: fmtNum(conns.length), col: '#2b5f8c', desc: tr('v3.forma.ov.desc.mcp', 'MCP servers, API bridges & active plugins') },
      { sub: 'scripts', lbl: tr('v3.forma.tab.scripts', 'Scripts'), val: fmtNum(scripts.length), col: '#b47d28', desc: tr('v3.forma.ov.desc.scripts', 'Protocol, board & sync CLI utilities') },
      { sub: 'hooks', lbl: tr('v3.forma.tab.hooks', 'Hooks'), val: fmtNum(hooks.length), col: '#b85a27', desc: tr('v3.forma.ov.desc.hooks', 'Automatic event hooks per engine') },
      { sub: 'guards', lbl: tr('v3.forma.tab.guards', 'Guards'), val: fmtNum(guards.length), col: '#c45136', desc: tr('v3.forma.ov.desc.guards', 'Constructive gates & board checks') },
      { sub: 'engines', lbl: tr('v3.forma.tab.engines', 'Engines'), val: fmtNum(engineLaws.length), col: '#2b5f8c', desc: tr('v3.forma.ov.desc.engines', 'Installed adapters & their \u00a78 contracts') },
      { sub: 'core', lbl: tr('v3.forma.tab.core', 'Core & Arsenal'), val: fmtNum(Number(coreArsenal.totalItems || 0)), col: '#3b8252', desc: tr('v3.forma.ov.desc.core', '.forma subsystems: binaries, Plumb, templates, i18n') }
    ];

    return (
      '<div class="v3ggf-grid-2">' +
        '<div class="v3ggf-panel">' +
          '<div class="v3ggf-panel-head"><h3>' + esc(tr('v3.forma.wuxing.title', 'Canonical Wu-Xing Square')) + '</h3></div>' +
          '<div class="v3ggf-sub">' + esc(tr('v3.forma.wuxing.sub', 'Generating cycle & controlling balance.')) + '</div>' +
          renderWuXingSquare(nodes) +
        '</div>' +
        '<div class="v3ggf-panel">' +
          '<div class="v3ggf-panel-head"><h3>' + esc(tr('v3.forma.ov.sections', 'Forma sections')) + '</h3></div>' +
          '<div class="v3fo-grid">' +
            tiles.map(function (t) {
              return '<button type="button" class="v3fo-card" style="border-left:3px solid ' + t.col + ';" data-fsub="' + esc(t.sub) + '">' +
                '<div class="v3fo-head">' +
                  '<span class="v3fo-ico" style="background:' + t.col + '18;">' + formaSectionIcon(t.sub, t.col) + '</span>' +
                  '<span class="v3fo-title">' + esc(t.lbl) + '</span>' +
                  '<span class="v3fo-pill">' + esc(t.val) + '</span>' +
                '</div>' +
                '<div class="v3fo-desc">' + esc(t.desc) + '</div>' +
              '</button>';
            }).join('') +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderFormaProcesses(forma) {
    var contoursObj = forma.contours && typeof forma.contours === 'object' ? forma.contours : null;
    var allItems = (contoursObj && Array.isArray(contoursObj.items) && contoursObj.items.length)
      ? contoursObj.items.filter(Boolean)
      : (Array.isArray(forma.routesCatalog) ? forma.routesCatalog.filter(Boolean) : []);
    var groups = contoursObj && contoursObj.groups ? contoursObj.groups : {
      production: allItems.filter(function (it) { return it.laneClass === 'production' || it.epicNum === 7 || it.epicNum === 9; }),
      gateways: allItems.filter(function (it) { return it.laneClass === 'gateway' || it.epicNum === 3 || it.epicNum === 8; }),
      workshops: allItems.filter(function (it) { return it.laneClass === 'workshop' || (it.epicNum && [1, 2, 4, 5, 6, 10].indexOf(it.epicNum) >= 0); })
    };
    var law = forma.law || {};
    var sections = Array.isArray(law.sections) ? law.sections : [];
    var onDemand = Array.isArray(law.onDemandDocs) ? law.onDemandDocs : [];
    var projRules = Array.isArray(law.projectRules) ? law.projectRules : [];

    var renderContourCard = function (c, accentCol) {
      var chain = Array.isArray(c.stageChain) && c.stageChain.length
        ? c.stageChain.map(function (st) { return '<span class="v3ggf-chip">' + esc(st) + '</span>'; }).join('<span style="color:var(--muted,#6e6250);font-size:10px">\u2192</span>')
        : (c.chain ? '<span class="v3ggf-chip">' + esc(c.chain) + '</span>' : '');
      var trigs = Array.isArray(c.triggers) && c.triggers.length
        ? '<div class="v3ggf-sub" style="margin-top:4px;font-family:var(--font-mono,monospace);font-size:10px;">' + esc(c.triggers.slice(0, 4).join(' \u00b7 ')) + '</div>'
        : '';
      return '<div class="v3ggf-card" style="border-left:3px solid ' + accentCol + ';">'
        + '<div class="v3ggf-panel-head">'
          + '<span class="v3ggf-pill blue">#' + esc(c.epicNum || c.code || '') + ' ' + esc(c.owner || c.name || '') + '</span>'
          + '<span class="v3ggf-pill">' + esc(fmtNum(c.cards || 0)) + ' ' + esc(tr('v3.ggf.common.cards', 'Cards')) + '</span>'
        + '</div>'
        + '<strong>' + esc(c.label || (c.owner + ' (' + c.name + ')')) + '</strong>'
        + '<div class="v3ggf-sub">' + esc(c.monoFunction || c.desc || '') + '</div>'
        + (chain ? '<div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin-top:6px;">' + chain + '</div>' : '')
        + (c.exitGate || c.approvalMode ? '<div class="v3ggf-sub" style="margin-top:4px;">' + esc([c.approvalMode, c.exitGate].filter(Boolean).join(' \u00b7 ')) + '</div>' : '')
        + trigs
        + '</div>';
    };

    var renderGroupPanel = function (titleTxt, list, accentCol) {
      return '<div class="v3ggf-panel">'
        + '<div class="v3ggf-panel-head"><h3>' + esc(titleTxt) + '</h3><span class="v3ggf-pill">' + esc(list.length) + '</span></div>'
        + (list.length ? '<div class="v3ggf-cards">' + list.map(function (c) { return renderContourCard(c, accentCol); }).join('') + '</div>' : '<div class="v3ggf-empty">-</div>')
        + '</div>';
    };

    return (
      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-panel-head"><h3>' + esc(tr('v3.forma.proc.contours', 'Contours (2+2+6)')) + '</h3><span class="v3ggf-pill blue">' + esc((groups.production.length || 2) + '+' + (groups.gateways.length || 2) + '+' + (groups.workshops.length || 6)) + '</span></div>' +
        '<div class="v3ggf-sub">' + esc(tr('v3.forma.proc.contoursSub', 'Single routing model (boards.json stage:executor): 2 production contours + 2 short gateways + 6 trigger workshops.')) + '</div>' +
      '</div>' +
      renderGroupPanel(tr('v3.forma.proc.prodGroup', '2 Production contours (Intent #9, Run #7)'), groups.production || [], '#2d7d57') +
      renderGroupPanel(tr('v3.forma.proc.gwGroup', '2 Short gateways (Plumb #8, Kit #3)'), groups.gateways || [], '#2b5f8c') +
      renderGroupPanel(tr('v3.forma.proc.wsGroup', '6 Trigger workshops (#1, #2, #4, #5, #6, #10)'), groups.workshops || [], '#b47d28') +
      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-panel-head"><h3>' + esc(tr('v3.forma.proc.posMarkers', 'Position markers (AGENTS.md \u00a74)')) + '</h3><span class="v3ggf-pill">4</span></div>' +
        '<div class="v3ggf-sub">' + esc(tr('v3.forma.proc.posMarkersSub', 'First line of every handoff, outside the card. Receiver asks its loss question before starting.')) + '</div>' +
        '<div class="v3ggf-cards" style="margin-top:8px;">' +
          '<div class="v3ggf-card"><strong>holding course</strong><div class="v3ggf-sub">' + esc(tr('v3.forma.proc.pm.holding', 'Direction fixed, everything else negotiable.')) + '</div></div>' +
          '<div class="v3ggf-card"><strong>counting cost</strong><div class="v3ggf-sub">' + esc(tr('v3.forma.proc.pm.cost', 'Price negotiable, deadline fixed.')) + '</div></div>' +
          '<div class="v3ggf-card"><strong>assembling</strong><div class="v3ggf-sub">' + esc(tr('v3.forma.proc.pm.assembling', 'Who takes it and how equipped matters most.')) + '</div></div>' +
          '<div class="v3ggf-card"><strong>preserving</strong><div class="v3ggf-sub">' + esc(tr('v3.forma.proc.pm.preserving', 'Spending forbidden, deferring allowed.')) + '</div></div>' +
        '</div>' +
      '</div>' +
      '<div class="v3ggf-grid-2">' +
        '<div class="v3ggf-panel"><div class="v3ggf-panel-head"><h3>' + esc(tr('v3.forma.proc.lawSections', 'AGENTS.md sections')) + '</h3></div>' +
          (sections.length ? '<div class="v3ggf-stack">' + sections.map(function (s) {
            return '<div class="v3ggf-card"><strong>' + esc(s.title) + '</strong><div class="v3ggf-sub">' + esc(s.summary || '') + '</div></div>';
          }).join('') + '</div>' : '<div class="v3ggf-empty">-</div>') +
        '</div>' +
        '<div class="v3ggf-panel"><div class="v3ggf-panel-head"><h3>' + esc(tr('v3.forma.proc.onDemand', 'On-demand docs')) + '</h3><span class="v3ggf-pill">' + esc(onDemand.length) + '</span></div>' +
          (onDemand.length ? '<div class="v3ggf-stack">' + onDemand.slice(0, 12).map(function (d) {
            return '<div class="v3ggf-tree-node"><div><strong>' + esc(d.name) + '</strong><div class="v3ggf-sub">' + esc(d.title || d.file) + '</div></div><span class="v3ggf-chip">' + esc(d.owner || 'core') + '</span></div>';
          }).join('') + '</div>' : '<div class="v3ggf-empty">-</div>') +
          (projRules.length ? '<div class="v3ggf-panel-head" style="margin-top:6px;"><h3>' + esc(tr('v3.forma.proc.projectRules', 'Project rules')) + '</h3></div>' + projRules.map(function (pr) {
            return '<div class="v3ggf-note"><strong>' + esc(pr.title) + '</strong> (' + esc((pr.items || []).length) + ')</div>';
          }).join('') : '') +
        '</div>' +
      '</div>'
    );
  }

  var NODE_CARD_RULES = {
    Intent: {
      epic: 9,
      zones: ['## Task (5 fields + end-image)', '## History (route, approve, accept, close)', '## Result (solo / umbrella checklist)'],
      zonesRu: ['## Task (5 \u043f\u043e\u043b\u0435\u0439 \u0438 \u043e\u0431\u0440\u0430\u0437 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442\u0430)', '## History (route, approve, accept, close)', '## Result (\u0441\u043e\u043b\u043e / \u0447\u0435\u043a-\u043b\u0438\u0441\u0442 \u0437\u043e\u043d\u0442\u0438\u043a\u0430)'],
      report: 'Records route choice, human approval (Prohibition 8), acceptance check, and spend lines for every subagent call.',
      reportRu: '\u0424\u0438\u043a\u0441\u0438\u0440\u0443\u0435\u0442 \u043c\u0430\u0440\u0448\u0440\u0443\u0442, \u043e\u0434\u043e\u0431\u0440\u0435\u043d\u0438\u0435 \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u0430 (\u0417\u0430\u043f\u0440\u0435\u0442 8), \u043f\u0440\u0438\u0451\u043c\u043a\u0443 \u0438 \u0441\u0442\u0440\u043e\u043a\u0438 \u0440\u0430\u0441\u0445\u043e\u0434\u0430 \u043f\u043e\u0441\u043b\u0435 \u043a\u0430\u0436\u0434\u043e\u0433\u043e \u0441\u0443\u0431\u0430\u0433\u0435\u043d\u0442\u0430.'
    },
    Spec: {
      epic: 6,
      zones: ['## Task (child cards, readiness check:, budget)', '## Kit (when Plumb >= threshold)', '## History (wave-plan & slice record)'],
      zonesRu: ['## Task (\u0434\u043e\u0447\u0435\u0440\u043d\u0438\u0435 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438, check:, \u0431\u044e\u0434\u0436\u0435\u0442)', '## Kit (\u0435\u0441\u043b\u0438 Plumb >= \u043f\u043e\u0440\u043e\u0433\u0430)', '## History (\u043f\u043b\u0430\u043d \u0432\u043e\u043b\u043d \u0438 \u043d\u0430\u0440\u0435\u0437\u043a\u0430)'],
      report: 'Saves wave-plan.md, creates sequential waves (wave-12+), links from-card-NNN & for-goal:<slug>, leaves ## Kit empty below Plumb threshold.',
      reportRu: '\u0421\u043e\u0445\u0440\u0430\u043d\u044f\u0435\u0442 wave-plan.md, \u043d\u0430\u0440\u0435\u0437\u0430\u0435\u0442 \u0441\u043a\u0432\u043e\u0437\u043d\u044b\u0435 \u0432\u043e\u043b\u043d\u044b (wave-12+), \u0441\u0442\u0430\u0432\u0438\u0442 from-card-NNN \u0438 for-goal:<slug>, \u043e\u0441\u0442\u0430\u0432\u043b\u044f\u0435\u0442 ## Kit \u043f\u0443\u0441\u0442\u044b\u043c \u043d\u0438\u0436\u0435 \u043f\u043e\u0440\u043e\u0433\u0430 Plumb.'
    },
    Kit: {
      epic: 3,
      zones: ['## Kit (all 6 units: Role, Skill, Tool, Access, Data, Model)', '## History (role created: / role extended:)'],
      zonesRu: ['## Kit (\u0432\u0441\u0435 6 \u0435\u0434\u0438\u043d\u0438\u0446: Role, Skill, Tool, Access, Data, Model)', '## History (role created: / role extended:)'],
      report: 'Must leave role created:/extended: in History, pass constructive role-quality gate, and change >=1 Kit unit on any return (Prohibition 10).',
      reportRu: '\u041e\u0431\u044f\u0437\u0430\u043d \u0437\u0430\u043f\u0438\u0441\u0430\u0442\u044c role created:/extended: \u0432 History, \u043f\u0440\u043e\u0439\u0442\u0438 \u0433\u0435\u0439\u0442 \u043a\u0430\u0447\u0435\u0441\u0442\u0432\u0430 \u0440\u043e\u043b\u0438 \u0438 \u0438\u0437\u043c\u0435\u043d\u0438\u0442\u044c >=1 \u0435\u0434\u0438\u043d\u0438\u0446\u0443 Kit \u043f\u0440\u0438 \u0432\u043e\u0437\u0432\u0440\u0430\u0442\u0435 (\u0417\u0430\u043f\u0440\u0435\u0442 10).'
    },
    Run: {
      epic: 7,
      zones: ['## Result (deliverables, paths, check: outputs)', '## History (stage check + factual spend line)'],
      zonesRu: ['## Result (\u0430\u0440\u0442\u0435\u0444\u0430\u043a\u0442\u044b, \u043f\u0443\u0442\u0438, \u0432\u044b\u0432\u043e\u0434 check:)', '## History (stage check + \u0444\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u0438\u0439 \u0440\u0430\u0441\u0445\u043e\u0434)'],
      report: 'Never confirms own work (Prohibition 1), writes outputs only to project/cards/card-NNN/ or target files, never speaks to human directly.',
      reportRu: '\u041d\u0438\u043a\u043e\u0433\u0434\u0430 \u043d\u0435 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u0441\u0432\u043e\u044e \u0440\u0430\u0431\u043e\u0442\u0443 (\u0417\u0430\u043f\u0440\u0435\u0442 1), \u043f\u0438\u0448\u0435\u0442 \u043c\u0430\u0442\u0435\u0440\u0438\u0430\u043b\u044b \u0432 project/cards/card-NNN/, \u043d\u0435 \u043e\u0431\u0449\u0430\u0435\u0442\u0441\u044f \u0441 \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u043e\u043c \u043d\u0430\u043f\u0440\u044f\u043c\u0443\u044e.'
    },
    Core: {
      epic: 5,
      zones: ['project/ops/JOURNAL.md (cycle verdict + What was missing)', '## History (core-close across cycle cards)'],
      zonesRu: ['project/ops/JOURNAL.md (\u0432\u0435\u0440\u0434\u0438\u043a\u0442 \u043a\u0440\u0443\u0433\u0430 \u0438 \u00ab\u0427\u0435\u0433\u043e \u043d\u0435 \u0445\u0432\u0430\u0442\u0438\u043b\u043e\u00bb)', '## History (core-close \u043f\u043e \u0432\u0441\u0435\u043c \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430\u043c \u043a\u0440\u0443\u0433\u0430)'],
      report: 'Judges the whole cycle together, never rewrites past JOURNAL failures (Prohibition 5), stops on 2nd repeat diagnosis (Prohibition 14).',
      reportRu: '\u0421\u0443\u0434\u0438\u0442 \u0432\u0435\u0441\u044c \u043a\u0440\u0443\u0433 \u0446\u0435\u043b\u0438\u043a\u043e\u043c, \u043d\u0435 \u043f\u0435\u0440\u0435\u043f\u0438\u0441\u044b\u0432\u0430\u0435\u0442 \u043f\u0440\u043e\u0448\u043b\u044b\u0435 \u0441\u0431\u043e\u0438 \u0432 JOURNAL (\u0417\u0430\u043f\u0440\u0435\u0442 5), \u043e\u0441\u0442\u0430\u043d\u0430\u0432\u043b\u0438\u0432\u0430\u0435\u0442 \u043d\u0430 2-\u043c \u043f\u043e\u0432\u0442\u043e\u0440\u043d\u043e\u043c \u0434\u0438\u0430\u0433\u043d\u043e\u0437\u0435 (\u0417\u0430\u043f\u0440\u0435\u0442 14).'
    },
    Broker: {
      epic: 1,
      zones: ['## Task (trigger: line)', 'Model registry & routing presets', '## Result (economics comparison)'],
      zonesRu: ['## Task (\u0441\u0442\u0440\u043e\u043a\u0430 trigger:)', '\u0420\u0435\u0435\u0441\u0442\u0440 \u043c\u043e\u0434\u0435\u043b\u0435\u0439 \u0438 \u043f\u0440\u0435\u0441\u0435\u0442\u044b', '## Result (\u0441\u0440\u0430\u0432\u043d\u0435\u043d\u0438\u0435 \u044d\u043a\u043e\u043d\u043e\u043c\u0438\u043a\u0438)'],
      report: 'Only configures models, presets, and routing economics; requires human approval before changing active defaults.',
      reportRu: '\u0422\u043e\u043b\u044c\u043a\u043e \u043d\u0430\u0441\u0442\u0440\u0430\u0438\u0432\u0430\u0435\u0442 \u043c\u043e\u0434\u0435\u043b\u0438, \u043f\u0440\u0435\u0441\u0435\u0442\u044b \u0438 \u044d\u043a\u043e\u043d\u043e\u043c\u0438\u043a\u0443 \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u0438\u0437\u0430\u0446\u0438\u0438; \u0442\u0440\u0435\u0431\u0443\u0435\u0442 \u043e\u0434\u043e\u0431\u0440\u0435\u043d\u0438\u044f \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u0430.'
    },
    Archivist: {
      epic: 2,
      zones: ['## Task (trigger: line)', '10-section docs & project/experience/', '## Result (coverage & ADR updates)'],
      zonesRu: ['## Task (\u0441\u0442\u0440\u043e\u043a\u0430 trigger:)', '10-\u0440\u0430\u0437\u0434\u0435\u043b\u044c\u043d\u0430\u044f \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f \u0438 experience/', '## Result (\u043f\u043e\u043a\u0440\u044b\u0442\u0438\u0435 \u0438 ADR)'],
      report: 'Maintains project docs and experience logs under Core auto-gate; escalates to human only on alert/exception.',
      reportRu: '\u041f\u043e\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u0442 \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044e \u0438 \u043e\u043f\u044b\u0442 \u043f\u043e\u0434 \u0430\u0432\u0442\u043e-\u0433\u0435\u0439\u0442\u043e\u043c Core; \u0432\u044b\u0445\u043e\u0434\u0438\u0442 \u043a \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u0443 \u0442\u043e\u043b\u044c\u043a\u043e \u043f\u0440\u0438 \u0442\u0440\u0435\u0432\u043e\u0433\u0435.'
    },
    Describer: {
      epic: 4,
      zones: ['## Task (trigger: line)', '.forma/living/graphs/ & asset registry', '## Result (indexed assets count)'],
      zonesRu: ['## Task (\u0441\u0442\u0440\u043e\u043a\u0430 trigger:)', '.forma/living/graphs/ \u0438 \u0440\u0435\u0435\u0441\u0442\u0440 \u0430\u043a\u0442\u0438\u0432\u043e\u0432', '## Result (\u043f\u043e\u043a\u0440\u044b\u0442\u0438\u0435 \u0440\u0435\u0441\u0443\u0440\u0441\u043e\u0432)'],
      report: 'Indexes project assets and rebuilds knowledge graphs so Run reads structured graphs with zero orphan resources.',
      reportRu: '\u0418\u043d\u0434\u0435\u043a\u0441\u0438\u0440\u0443\u0435\u0442 \u0430\u043a\u0442\u0438\u0432\u044b \u0438 \u043f\u0435\u0440\u0435\u0441\u043e\u0431\u0438\u0440\u0430\u0435\u0442 \u0433\u0440\u0430\u0444\u044b \u0437\u043d\u0430\u043d\u0438\u0439, \u0447\u0442\u043e\u0431\u044b Run \u0447\u0438\u0442\u0430\u043b \u0440\u0435\u0441\u0443\u0440\u0441\u044b \u0431\u0435\u0437 \u0441\u0438\u0440\u043e\u0442.'
    },
    Plumb: {
      epic: 8,
      zones: ['## History (Plumb reading: jev/noul score & role)', '.forma/living/plumb-events.jsonl'],
      zonesRu: ['## History (\u0437\u0430\u043c\u0435\u0440 Plumb: jev/noul \u0438 \u0440\u043e\u043b\u044c)', '.forma/living/plumb-events.jsonl'],
      report: 'Pure measurement gateway: matches role fit, confirms nothing; routes match -> Epic 7 Run, miss -> Epic 3 Kit, unclear -> Epic 6 Spec.',
      reportRu: '\u0427\u0438\u0441\u0442\u044b\u0439 \u0448\u043b\u044e\u0437-\u0438\u0437\u043c\u0435\u0440\u0438\u0442\u0435\u043b\u044c: \u043f\u043e\u0434\u0431\u0438\u0440\u0430\u0435\u0442 \u0440\u043e\u043b\u044c, \u043d\u0438\u0447\u0435\u0433\u043e \u043d\u0435 \u043f\u043e\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0430\u0435\u0442; \u043c\u0430\u0442\u0447 -> \u042d\u043f\u0438\u043a 7, \u043f\u0440\u043e\u043c\u0430\u0445 -> \u042d\u043f\u0438\u043a 3, \u043d\u0435\u044f\u0441\u043d\u043e -> \u042d\u043f\u0438\u043a 6.'
    },
    Executor: {
      epic: 10,
      zones: ['## Task (trigger: line)', 'HYGIENE.json, clean-zone & template export', '## Result (hygiene-check green)'],
      zonesRu: ['## Task (\u0441\u0442\u0440\u043e\u043a\u0430 trigger:)', 'HYGIENE.json, \u0447\u0438\u0441\u0442\u0430\u044f \u0437\u043e\u043d\u0430 \u0438 \u044d\u043a\u0441\u043f\u043e\u0440\u0442 \u0448\u0430\u0431\u043b\u043e\u043d\u0430', '## Result (hygiene-check \u0437\u0435\u043b\u0451\u043d\u044b\u0439)'],
      report: 'Maintains project hygiene, config order, and template pack gate under Core without human overhead.',
      reportRu: '\u041f\u043e\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u0442 \u0433\u0438\u0433\u0438\u0435\u043d\u0443 \u043f\u0440\u043e\u0435\u043a\u0442\u0430, \u043f\u043e\u0440\u044f\u0434\u043e\u043a \u043a\u043e\u043d\u0444\u0438\u0433\u043e\u0432 \u0438 \u0433\u0435\u0439\u0442 \u0448\u0430\u0431\u043b\u043e\u043d\u0430 \u043f\u043e\u0434 Core.'
    }
  };

  function renderStageChainPills(chain, ownerName) {
    var arr = Array.isArray(chain) ? chain : [];
    if (!arr.length) return '<span class="v3ggf-sub">-</span>';
    var ownLow = String(ownerName || '').toLowerCase();
    return '<div class="v3fn-chain">' + arr.map(function (st, idx) {
      var isOwn = ownLow && String(st).toLowerCase().indexOf(':' + ownLow) !== -1;
      return (idx > 0 ? '<span class="v3fn-step-arr">\u2192</span>' : '') +
        '<span class="v3fn-step' + (isOwn ? ' is-own' : '') + '">' + esc(st) + '</span>';
    }).join('') + '</div>';
  }

  function renderFormaNodes(forma, nodes) {
    var helpers = Array.isArray(forma.helpers) ? forma.helpers.filter(Boolean) : [];
    var boards = Array.isArray(forma.boards) ? forma.boards.filter(Boolean) : [];
    var isRu = getUiLang() === 'ru';

    var boardByOwner = {};
    var boardByNum = {};
    boards.forEach(function (b) {
      if (b.owner) boardByOwner[String(b.owner).toLowerCase()] = b;
      if (b.number != null) boardByNum[b.number] = b;
    });

    var allEntries = [];
    nodes.forEach(function (n) {
      allEntries.push({
        id: n.id,
        name: n.id,
        kind: 'node',
        badge: n.element || 'node',
        color: n.color || '#3b8252',
        epic: n.epic,
        vector: n.vector || '',
        collapse: n.collapse || '',
        desc: '',
        cards: n.cards || 0,
        attempts: n.attempts || 0,
        tokens: n.tokens || 0,
        queuePending: 0
      });
    });
    helpers.forEach(function (h) {
      var hid = h.name || h.id;
      allEntries.push({
        id: hid,
        name: hid,
        kind: 'helper',
        badge: h.status || 'helper',
        color: '#2b5f8c',
        epic: h.epic || (NODE_CARD_RULES[hid] ? NODE_CARD_RULES[hid].epic : null),
        vector: '',
        collapse: '',
        desc: h.desc || '',
        cards: h.cards || 0,
        attempts: 0,
        tokens: 0,
        queuePending: h.queuePending || 0
      });
    });

    var sel = allEntries.find(function (e) { return e.id === formaUi.selectedNodeId; }) || allEntries[0];
    if (sel) formaUi.selectedNodeId = sel.id;
    var selBoard = sel ? (boardByOwner[String(sel.id).toLowerCase()] || (sel.epic ? boardByNum[sel.epic] : null)) : null;
    var selRule = sel ? (NODE_CARD_RULES[sel.id] || null) : null;

    var leftListHtml =
      '<div class="v3fn-side">' +
        '<div class="v3ggf-panel" style="padding:10px;">' +
          '<div class="v3ggf-panel-head" style="margin-bottom:4px;"><strong>' + esc(tr('v3.forma.wuxing.title', 'Wu-Xing Square')) + '</strong></div>' +
          '<div class="v3fn-mini-svg">' + renderWuXingSquareSvg(nodes) + '</div>' +
        '</div>' +
        '<div class="v3ggf-panel" style="padding:10px;gap:6px;">' +
          '<span class="v3ggf-eyebrow">' + esc(tr('v3.forma.nodes.coreTitle', '5 Core Nodes')) + '</span>' +
          '<div class="v3fn-list">' + allEntries.filter(function (e) { return e.kind === 'node'; }).map(function (e) {
            return '<button type="button" class="v3fn-item' + (sel && sel.id === e.id ? ' active' : '') + '" data-select-node="' + esc(e.id) + '">' +
              '<span style="display:flex;align-items:center;gap:7px;"><span style="width:8px;height:8px;border-radius:50%;background:' + esc(e.color) + ';display:inline-block;"></span><strong>' + esc(e.name) + '</strong></span>' +
              '<span class="v3ggf-pill">E' + esc(e.epic || '-') + ' \u00b7 ' + esc(fmtNum(e.cards)) + '</span>' +
            '</button>';
          }).join('') + '</div>' +
          '<span class="v3ggf-eyebrow" style="margin-top:4px;">' + esc(tr('v3.forma.nodes.helpersTitle', '5 Service Helpers')) + '</span>' +
          '<div class="v3fn-list">' + allEntries.filter(function (e) { return e.kind === 'helper'; }).map(function (e) {
            return '<button type="button" class="v3fn-item' + (sel && sel.id === e.id ? ' active' : '') + '" data-select-node="' + esc(e.id) + '">' +
              '<span style="display:flex;align-items:center;gap:7px;"><span style="width:8px;height:8px;border-radius:50%;background:#2b5f8c;display:inline-block;"></span><strong>' + esc(e.name) + '</strong></span>' +
              '<span class="v3ggf-pill blue">E' + esc(e.epic || '-') + ' \u00b7 ' + esc(fmtNum(e.cards)) + '</span>' +
            '</button>';
          }).join('') + '</div>' +
        '</div>' +
      '</div>';

    var rightDetailHtml = '';
    if (sel) {
      var zonesArr = selRule ? (isRu ? selRule.zonesRu : selRule.zones) : [];
      var reportTxt = selRule ? (isRu ? selRule.reportRu : selRule.report) : '';
      rightDetailHtml =
        '<div class="v3fn-detail">' +
          '<div class="v3ggf-panel" style="border-top:4px solid ' + esc(sel.color) + ';">' +
            '<div class="v3ggf-panel-head">' +
              '<div>' +
                '<span class="v3ggf-eyebrow">' + esc(sel.kind === 'node' ? tr('v3.forma.nodes.coreTitle', '5 Core Nodes') : tr('v3.forma.nodes.helpersTitle', '5 Service Helpers')) + ' \u00b7 ' + esc(selBoard ? ('#' + selBoard.number + ' ' + selBoard.code) : ('E' + (sel.epic || '-'))) + '</span>' +
                '<h3 style="margin:2px 0 0;">' + esc(sel.name) + '</h3>' +
              '</div>' +
              '<div class="v3ggf-filters">' +
                '<span class="v3ggf-pill" style="border-color:' + esc(sel.color) + ';color:' + esc(sel.color) + ';">' + esc(sel.badge) + '</span>' +
                (selBoard && selBoard.laneClass ? '<span class="v3ggf-pill blue">' + esc(selBoard.laneClass) + '</span>' : '') +
                '<button type="button" class="v3ggf-btn" data-jump-board="' + esc(sel.epic || '') + '">' + esc(tr('v3.forma.nodes.boardBtn', 'Board #{num} ->', { num: sel.epic || '-' })) + '</button>' +
              '</div>' +
            '</div>' +
            '<div class="v3ggf-sub">' + esc(tr('v3.forma.nodes.selectHint', 'Select a node or service on the left to inspect its epic, stage:executor chain, card zones, and reporting rules.')) + '</div>' +
            '<div class="v3ggf-kpis">' +
              '<div class="v3ggf-kpi blue"><span class="v3ggf-kpi-l">' + esc(tr('v3.ggf.common.cards', 'Cards')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(selBoard ? selBoard.total : sel.cards)) + '</span></div>' +
              '<div class="v3ggf-kpi green"><span class="v3ggf-kpi-l">' + esc(tr('v3.ggf.common.done', 'Done')) + '</span><span class="v3ggf-kpi-v">' + esc(selBoard ? (fmtNum(selBoard.done) + ' (' + selBoard.pct + '%)') : fmtNum(sel.attempts)) + '</span></div>' +
              '<div class="v3ggf-kpi amber"><span class="v3ggf-kpi-l">' + esc(sel.kind === 'node' ? tr('v3.forma.nodes.tokens', 'tokens') : tr('v3.forma.nodes.queue', 'queue')) + '</span><span class="v3ggf-kpi-v">' + esc(sel.kind === 'node' ? fmtTok(sel.tokens) : fmtNum(sel.queuePending)) + '</span></div>' +
            '</div>' +
            (selBoard && selBoard.monoFunction ? '<div class="v3ggf-note"><strong>' + esc(tr('v3.forma.nodes.mono', 'Mono-function')) + ':</strong> ' + esc(selBoard.monoFunction) + '</div>' : '') +
            (sel.vector ? '<div class="v3ggf-note"><strong>' + esc(tr('v3.forma.nodes.judges', 'Judges')) + ':</strong> ' + esc(sel.vector) + (sel.collapse ? (' \u00b7 <strong>' + esc(tr('v3.forma.nodes.collapses', 'Collapses')) + ':</strong> ' + esc(sel.collapse)) : '') + '</div>' : '') +
            (sel.desc ? '<div class="v3ggf-sub">' + esc(sel.desc) + '</div>' : '') +
          '</div>' +
          '<div class="v3ggf-panel">' +
            '<h4>' + esc(tr('v3.forma.nodes.stageChain', 'Epic stage:executor chain')) + '</h4>' +
            renderStageChainPills(selBoard ? selBoard.stageChain : [], sel.name) +
            '<div class="v3ggf-filters" style="margin-top:4px;">' +
              (selBoard && selBoard.exitGate ? '<span class="v3ggf-pill green">' + esc(tr('v3.forma.nodes.exitGate', 'Exit gate')) + ': <code>' + esc(selBoard.exitGate) + '</code></span>' : '') +
              (selBoard && selBoard.approvalMode ? '<span class="v3ggf-pill amber">' + esc(tr('v3.forma.nodes.approval', 'Approval')) + ': <code>' + esc(selBoard.approvalMode) + '</code></span>' : '') +
            '</div>' +
            (selBoard && Array.isArray(selBoard.triggers) && selBoard.triggers.length
              ? '<div class="v3ggf-sub"><strong>' + esc(tr('v3.forma.nodes.triggers', 'Triggers')) + ':</strong> ' + selBoard.triggers.map(function (t) { return '<code>' + esc(t) + '</code>'; }).join(' \u00b7 ') + '</div>'
              : '') +
          '</div>' +
          '<div class="v3ggf-panel">' +
            '<h4>' + esc(tr('v3.forma.nodes.cardZones', 'Card zones owned')) + ' &amp; ' + esc(tr('v3.forma.nodes.reporting', 'Mandatory reporting')) + '</h4>' +
            (zonesArr.length ? '<div class="v3ggf-chips">' + zonesArr.map(function (z) { return '<span class="v3ggf-chip">' + esc(z) + '</span>'; }).join('') + '</div>' : '') +
            (reportTxt ? '<div class="v3ggf-note">' + esc(reportTxt) + '</div>' : '') +
          '</div>' +
        '</div>';
    }

    return '<div class="v3fn-layout">' + leftListHtml + rightDetailHtml + '</div>';
  }

  function renderFormaCards(forma) {
    var boards = Array.isArray(forma.boards) ? forma.boards.filter(Boolean) : [];
    var isRu = getUiLang() === 'ru';

    var zones = [
      {
        title: '1. ## Task',
        owner: 'Intent / Spec',
        color: '#b85a27',
        body: isRu
          ? '5 \u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u044b\u0445 \u043f\u043e\u043b\u0435\u0439: \u0432\u0438\u0434 | \u0434\u0430\u0451\u0442 | \u043a\u0440\u0438\u0442\u0435\u0440\u0438\u0439 \u0433\u043e\u0442\u043e\u0432\u043d\u043e\u0441\u0442\u0438 (check:) | \u0431\u044e\u0434\u0436\u0435\u0442 \u043f\u043e\u043f\u044b\u0442\u043e\u043a | \u043a\u0443\u0434\u0430 \u0434\u0430\u043b\u044c\u0448\u0435.'
          : '5 mandatory fields: kind | delivers | readiness criterion (check:) | attempt budget | where next.'
      },
      {
        title: '2. ## Kit',
        owner: 'Spec / Plumb / Kit',
        color: '#2b5f8c',
        body: isRu
          ? '6 \u0435\u0434\u0438\u043d\u0438\u0446 \u043e\u0441\u043d\u0430\u0441\u0442\u043a\u0438: Role, Skill, Tool, Access, Data, Model. \u041d\u0438\u0436\u0435 \u043f\u043e\u0440\u043e\u0433\u0430 Plumb \u0437\u0430\u043f\u043e\u043b\u043d\u044f\u0435\u0442 \u0442\u043e\u043b\u044c\u043a\u043e Kit.'
          : '6 kit units: Role, Skill, Tool, Access, Data, Model. Below Plumb threshold only Kit populates it.'
      },
      {
        title: '3. ## History',
        owner: 'All nodes + Plumb + Core',
        color: '#3b8252',
        body: isRu
          ? '\u041b\u0435\u043d\u0442\u0430 \u043f\u0435\u0440\u0435\u0445\u043e\u0434\u043e\u0432 (route, stage), \u0437\u0430\u043c\u0435\u0440\u044b Plumb, role created:/extended:, \u0441\u0442\u0440\u043e\u043a\u0438 \u0444\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u043e\u0433\u043e \u0440\u0430\u0441\u0445\u043e\u0434\u0430 \u0438 \u0432\u043e\u0437\u0432\u0440\u0430\u0442\u044b.'
          : 'Stage transitions (route, stage), Plumb readings, role created:/extended:, factual spend lines, and returns.'
      },
      {
        title: '4. ## Result',
        owner: 'Run / Intent -> Human',
        color: '#b47d28',
        body: isRu
          ? '\u0421\u043f\u0438\u0441\u043e\u043a \u0433\u043e\u0442\u043e\u0432\u044b\u0445 \u0430\u0440\u0442\u0435\u0444\u0430\u043a\u0442\u043e\u0432, \u043f\u0443\u0442\u0438 \u0432 project/cards/card-NNN/, \u0437\u0435\u043b\u0451\u043d\u044b\u0435 \u0433\u0435\u0439\u0442\u044b check: \u0438 \u043f\u043e\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043d\u0438\u0435 \u043f\u0440\u0438\u0451\u043c\u043a\u0438.'
          : 'Delivered artifacts, paths in project/cards/card-NNN/, green check: gates, and acceptance confirmation.'
      }
    ];

    var cardTypes = [
      {
        num: '1',
        title: isRu ? '\u0421\u043e\u043b\u043e Intent' : 'Solo Intent',
        tag: 'Epic 9 \u00b7 Intent solo / human_required',
        chain: ['intent:intent', 'spec:intent', 'run:intent', 'human:human', 'core:core'],
        desc: isRu ? '\u041c\u0438\u043a\u0440\u043e-\u043f\u0440\u0430\u0432\u043a\u0438 (\u0434\u043e 3 \u0444\u0430\u0439\u043b\u043e\u0432), \u0440\u0435\u0448\u0435\u043d\u0438\u044f \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u0430 \u0438 \u0437\u043e\u043d\u0442\u0438\u0447\u043d\u044b\u0435 \u0447\u0435\u043a-\u043b\u0438\u0441\u0442\u044b.' : 'Micro-edits (<=3 files), human decisions, and umbrella checklists.'
      },
      {
        num: '2',
        title: isRu ? '\u041f\u0440\u044f\u043c\u0430\u044f \u0432 Run' : 'Direct to Run',
        tag: 'Epic 7 \u00b7 spec:intent -> Run',
        chain: ['spec:intent', 'kit:plumb/kit?', 'run:run', 'intent:intent', 'human:human', 'core:core'],
        desc: isRu ? 'Intent \u043f\u0438\u0448\u0435\u0442 5 \u043f\u043e\u043b\u0435\u0439 \u0438 \u043e\u0442\u043f\u0440\u0430\u0432\u043b\u044f\u0435\u0442 \u0447\u0435\u0440\u0435\u0437 Plumb/(Kit) \u043d\u0430\u043f\u0440\u044f\u043c\u0443\u044e \u0432 Run.' : 'Intent writes 5 fields and sends via Plumb/(Kit) straight into Run.'
      },
      {
        num: '3',
        title: isRu ? '\u041f\u043e\u043b\u043d\u0430\u044f \u043e\u0434\u0438\u043d\u043e\u0447\u043d\u0430\u044f' : 'Full Single',
        tag: 'Epic 6 -> 8 -> (3) -> 7 \u00b7 spec:spec -> Run',
        chain: ['spec:spec', 'kit:plumb/kit?', 'run:run', 'intent:intent', 'human:human', 'core:core'],
        desc: isRu ? 'Spec \u0444\u043e\u0440\u043c\u0438\u0440\u0443\u0435\u0442 \u043a\u0440\u0438\u0442\u0435\u0440\u0438\u0439, Plumb \u043f\u0440\u043e\u0432\u0435\u0440\u044f\u0435\u0442 \u0440\u043e\u043b\u044c (Kit \u043f\u0440\u0438 \u043f\u0440\u043e\u043c\u0430\u0445\u0435), Run \u0438\u0441\u043f\u043e\u043b\u043d\u044f\u0435\u0442.' : 'Spec writes readiness criterion, Plumb matches role (Kit on miss), Run executes.'
      },
      {
        num: '4',
        title: isRu ? '\u0417\u043e\u043d\u0442\u0438\u0447\u043d\u0430\u044f #goal + \u0412\u043e\u043b\u043d\u044b' : 'Umbrella #goal + Waves',
        tag: 'Epic 9 + 6 + 7 \u00b7 wave-12+',
        chain: ['intent:#goal', 'spec:wave-plan', 'plumb/kit', 'run:wave-N', 'intent:accept', 'human:confirm'],
        desc: isRu ? '\u0413\u043b\u0430\u0432\u043d\u0430\u044f \u0446\u0435\u043b\u0435\u0432\u0430\u044f \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 \u0441 \u0447\u0435\u043a-\u043b\u0438\u0441\u0442\u043e\u043c + \u0434\u043e\u0447\u0435\u0440\u043d\u0438\u0435 for-goal:<slug> \u0441\u043a\u0432\u043e\u0437\u043d\u044b\u043c\u0438 \u0432\u043e\u043b\u043d\u0430\u043c\u0438.' : 'Umbrella goal card with checklist + child for-goal:<slug> cards in sequential waves.'
      },
      {
        num: '5',
        title: isRu ? '\u0421\u043b\u0443\u0436\u0435\u0431\u043d\u0430\u044f (\u0446\u0435\u0445\u0430 1, 2, 4, 5, 10)' : 'Service (Epics 1, 2, 4, 5, 10)',
        tag: 'trigger: line \u00b7 Core contour',
        chain: ['spec:service', 'kit:service', 'run:service', 'core:core'],
        desc: isRu ? 'Broker, Archivist, Describer, Executor \u0438 Core: \u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u0430\u044f \u0441\u0442\u0440\u043e\u043a\u0430 trigger: \u0438 \u0437\u0430\u043a\u0440\u044b\u0442\u0438\u0435 \u043f\u043e\u0434 Core.' : 'Broker, Archivist, Describer, Executor, and Core: mandatory trigger: line under Core.'
      }
    ];

    var filteredBoards = boards.filter(function (b) {
      if (formaUi.cardsLaneFilter === 'all') return true;
      return String(b.laneClass || '').toLowerCase() === formaUi.cardsLaneFilter;
    }).sort(function (a, b) { return (a.number || 0) - (b.number || 0); });

    var EPIC_DIAGRAM_META = {
      1: {
        monoRu: '\u0442\u043e\u043b\u044c\u043a\u043e \u043d\u0430\u0441\u0442\u0440\u0430\u0438\u0432\u0430\u0435\u0442 \u043c\u043e\u0434\u0435\u043b\u0438',
        monoEn: 'only configures models & presets',
        sides: {
          'kit:broker': { kind: 'skill', ru: '\u0441\u0432\u043e\u0439 \u0441\u043a\u0438\u043b', en: 'own skill' },
          'run:broker': { kind: 'action', ru: '\u0432\u044b\u0431\u043e\u0440 \u043c\u043e\u0434\u0435\u043b\u0435\u0439', en: 'model selection' },
          'core:core': { kind: 'helper', ru: 'executor', en: 'executor' }
        }
      },
      2: {
        monoRu: '\u0442\u043e\u043b\u044c\u043a\u043e \u0432\u0435\u0434\u0451\u0442 \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044e',
        monoEn: 'only maintains documentation',
        sides: {
          'kit:archivist': { kind: 'skill', ru: '\u0441\u0432\u043e\u0439 \u0441\u043a\u0438\u043b', en: 'own skill' },
          'run:archivist': { kind: 'action', ru: '10 \u0440\u0430\u0437\u0434\u0435\u043b\u043e\u0432 \u0438 \u043e\u043f\u044b\u0442', en: '10-section docs' },
          'core:core': { kind: 'helper', ru: 'executor', en: 'executor' }
        }
      },
      3: {
        monoRu: '\u0442\u043e\u043b\u044c\u043a\u043e \u0441\u043e\u0437\u0434\u0430\u0451\u0442 \u0440\u043e\u043b\u0438',
        monoEn: 'only creates & extends roles',
        sides: {
          'kit:kit': { kind: 'skill', ru: '\u0441\u0432\u043e\u0439 \u0441\u043a\u0438\u043b', en: 'own skill' },
          'run:kit': { kind: 'action', ru: '\u0441\u043e\u0437\u0434\u0430\u043d\u0438\u0435 \u0440\u043e\u043b\u0438 -> Plumb', en: 'create role -> Plumb' }
        }
      },
      4: {
        monoRu: '\u0442\u043e\u043b\u044c\u043a\u043e \u043e\u043f\u0438\u0441\u044b\u0432\u0430\u0435\u0442 \u0430\u043a\u0442\u0438\u0432\u044b',
        monoEn: 'only describes & indexes assets',
        sides: {
          'kit:describer': { kind: 'skill', ru: '\u0441\u0432\u043e\u0439 \u0441\u043a\u0438\u043b', en: 'own skill' },
          'run:describer': { kind: 'action', ru: '\u043e\u043f\u0438\u0441\u0430\u043d\u0438\u0435 \u0430\u043a\u0442\u0438\u0432\u043e\u0432 \u0438 \u0433\u0440\u0430\u0444\u044b', en: 'assets & graphs' },
          'core:core': { kind: 'helper', ru: 'executor', en: 'executor' }
        }
      },
      5: {
        monoRu: '\u0442\u043e\u043b\u044c\u043a\u043e \u0441\u043c\u043e\u0442\u0440\u0438\u0442 \u0437\u0430 \u043f\u043e\u0440\u044f\u0434\u043a\u043e\u043c',
        monoEn: 'only audits cycle balance',
        sides: {
          'kit:core': { kind: 'skill', ru: '\u0441\u0432\u043e\u0438 \u0441\u043a\u0438\u043b\u044b', en: 'own skills' },
          'run:core': { kind: 'action', ru: '\u0432\u0435\u0440\u0434\u0438\u043a\u0442 \u043a\u0440\u0443\u0433\u0430 + JOURNAL', en: 'cycle verdict + JOURNAL' },
          'core:core': { kind: 'helper', ru: 'archivist / describer / executor', en: 'archivist / describer / executor' }
        }
      },
      6: {
        monoRu: '\u0442\u043e\u043b\u044c\u043a\u043e \u043d\u0430\u0440\u0435\u0437\u0430\u0435\u0442 \u0437\u0430\u0434\u0430\u0447\u0438',
        monoEn: 'only slices goals into waves',
        sides: {
          'kit:spec': { kind: 'skill', ru: '\u0441\u0432\u043e\u0438 \u0441\u043a\u0438\u043b\u044b', en: 'own skills' },
          'run:spec': { kind: 'action', ru: '\u043d\u0430\u0440\u0435\u0437\u043a\u0430 \u0432\u043e\u043b\u043d + archivist', en: 'wave slicing + archivist' },
          'core:core': { kind: 'helper', ru: 'plumb / describer / executor', en: 'plumb / describer / executor' }
        }
      },
      7: {
        monoRu: '\u0442\u043e\u043b\u044c\u043a\u043e \u0432\u044b\u043f\u043e\u043b\u043d\u044f\u0435\u0442 \u0437\u0430\u0434\u0430\u0447\u0438',
        monoEn: 'only executes production tasks',
        sides: {
          'spec:spec/intent': { kind: 'helper', ru: 'broker', en: 'broker' },
          'kit:plumb/kit?': { kind: 'helper', ru: 'plumb / kit', en: 'plumb / kit' },
          'run:run': { kind: 'action', ru: '\u0438\u0441\u043f\u043e\u043b\u043d\u0435\u043d\u0438\u0435 + archivist', en: 'execution + archivist' },
          'intent:intent': { kind: 'helper', ru: 'describer', en: 'describer' },
          'core:core': { kind: 'helper', ru: 'executor', en: 'executor' }
        }
      },
      8: {
        monoRu: '\u0442\u043e\u043b\u044c\u043a\u043e \u043f\u043e\u0434\u0431\u0438\u0440\u0430\u0435\u0442 \u0440\u043e\u043b\u0438',
        monoEn: 'only matches roles',
        sides: {
          'spec:spec/kit': { kind: 'action', ru: '\u0442\u0440\u0435\u0431\u043e\u0432\u0430\u043d\u0438\u0435 \u043a \u0440\u043e\u043b\u0438', en: 'role requirement' },
          'kit:plumb': { kind: 'skill', ru: '\u0441\u0432\u043e\u0439 \u0441\u043a\u0438\u043b', en: 'own skill' },
          'run:plumb': { kind: 'action', ru: '\u0432\u044b\u0431\u043e\u0440 \u0440\u043e\u043b\u0438 / \u0432\u044b\u0437\u043e\u0432 Kit', en: 'match role / call Kit' }
        }
      },
      9: {
        monoRu: '\u0441\u043e\u043b\u043e, \u0437\u043e\u043d\u0442\u0438\u043a\u0438 \u0438 \u0440\u0435\u0448\u0435\u043d\u0438\u044f \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u0430',
        monoEn: 'solo, umbrellas & human decisions',
        sides: {
          'kit:intent': { kind: 'skill', ru: '\u0441\u0432\u043e\u0438 \u0441\u043a\u0438\u043b\u044b', en: 'own skills' },
          'run:intent': { kind: 'helper', ru: 'archivist', en: 'archivist' },
          'intent:intent': { kind: 'helper', ru: 'describer', en: 'describer' },
          'core:core': { kind: 'helper', ru: 'executor', en: 'executor' }
        }
      },
      10: {
        monoRu: '\u0442\u043e\u043b\u044c\u043a\u043e \u043f\u0440\u0438\u0432\u043e\u0434\u0438\u0442 \u0432 \u043f\u043e\u0440\u044f\u0434\u043e\u043a \u043f\u0440\u043e\u0435\u043a\u0442',
        monoEn: 'only maintains project hygiene',
        sides: {
          'kit:executor': { kind: 'skill', ru: '\u0441\u0432\u043e\u0439 \u0441\u043a\u0438\u043b', en: 'own skill' },
          'run:executor': { kind: 'action', ru: '\u043f\u043e\u0440\u044f\u0434\u043e\u043a \u043f\u0440\u043e\u0435\u043a\u0442\u0430 \u0438 \u0448\u0430\u0431\u043b\u043e\u043d', en: 'hygiene & template' }
        }
      }
    };

    var renderVerticalEpicSpine = function (b) {
      var meta = EPIC_DIAGRAM_META[b.number] || { sides: {} };
      var chain = Array.isArray(b.stageChain) ? b.stageChain : [];
      var ownLow = String(b.owner || '').toLowerCase();
      var seenStep = {};
      return '<div class="v3fc-spine">' + chain.map(function (st) {
        var key = String(st).toLowerCase();
        var isHuman = key === 'human:human' || key === 'human';
        var isOwn = !isHuman && ownLow && key.indexOf(':' + ownLow) !== -1;
        // Avoid duplicating side box when intent:intent appears twice in Epic 9
        var sideObj = (!seenStep[key] && meta.sides && meta.sides[key]) ? meta.sides[key] : null;
        seenStep[key] = true;
        var stLabel = isHuman ? (isRu ? '\u0447\u0435\u043b\u043e\u0432\u0435\u043a' : 'human') : st.replace(':', ' \u00b7 ');
        var stCls = 'v3fc-stage' + (isHuman ? ' is-human' : (isOwn ? ' is-own' : ''));
        if (!sideObj) {
          return '<div class="v3fc-row no-side"><div class="' + stCls + '">' + esc(stLabel) + '</div></div>';
        }
        var sideText = isRu ? sideObj.ru : sideObj.en;
        return '<div class="v3fc-row">' +
          '<div class="' + stCls + '">' + esc(stLabel) + '</div>' +
          '<div class="v3fc-arr">\u2192</div>' +
          '<div class="v3fc-side is-' + esc(sideObj.kind) + '">' + esc(sideText) + '</div>' +
        '</div>';
      }).join('') + '</div>';
    };

    return (
      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-panel-head">' +
          '<div><h3>' + esc(tr('v3.forma.cards.anatomyTitle', 'Card anatomy: 4 zones, 5 fields, 6 Kit units')) + '</h3><div class="v3ggf-sub">' + esc(tr('v3.forma.cards.anatomySub', 'Every task card follows one canonical structure; each zone has a strict owning node.')) + '</div></div>' +
        '</div>' +
        '<div class="v3fc-zones">' + zones.map(function (z) {
          return '<div class="v3fc-zone" style="border-top:3px solid ' + z.color + ';">' +
            '<div class="v3ggf-panel-head"><strong>' + esc(z.title) + '</strong><span class="v3ggf-pill">' + esc(z.owner) + '</span></div>' +
            '<div class="v3ggf-sub">' + esc(z.body) + '</div>' +
          '</div>';
        }).join('') + '</div>' +
      '</div>' +
      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-panel-head">' +
          '<div><h3>' + esc(tr('v3.forma.cards.typesTitle', '5 Canonical Card Types (Excalidraw)')) + '</h3><div class="v3ggf-sub">' + esc(tr('v3.forma.cards.typesSub', 'How cards travel from Intent through Spec, Plumb, Kit, Run, and Core.')) + '</div></div>' +
        '</div>' +
        '<div class="v3fc-types">' + cardTypes.map(function (ct) {
          return '<div class="v3fc-type">' +
            '<div class="v3ggf-panel-head"><strong>' + esc((isRu ? '\u0422\u0438\u043f ' : 'Type ') + ct.num + ' \u00b7 ' + ct.title) + '</strong><span class="v3ggf-pill blue">' + esc(ct.tag) + '</span></div>' +
            '<div class="v3fc-spine">' + ct.chain.map(function (step) {
              return '<div class="v3fc-row no-side"><div class="v3fc-stage">' + esc(step.replace(':', ' \u00b7 ')) + '</div></div>';
            }).join('') + '</div>' +
            '<div class="v3ggf-sub">' + esc(ct.desc) + '</div>' +
          '</div>';
        }).join('') + '</div>' +
      '</div>' +
      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-panel-head">' +
          '<div><h3>' + esc(tr('v3.forma.cards.matrixTitle', '10 Epics: Card Ownership & Reporting Matrix')) + '</h3><div class="v3ggf-sub">' + esc(tr('v3.forma.cards.matrixSub', 'Live contract from boards.json: owner, stage:executor spine, card zones, and exit gate.')) + '</div></div>' +
          '<div class="v3ggf-filters">' +
            '<button type="button" class="v3ggf-btn' + (formaUi.cardsLaneFilter === 'all' ? ' active' : '') + '" data-cards-lane="all">' + esc(tr('v3.forma.cards.fltAll', 'All (10)')) + '</button>' +
            '<button type="button" class="v3ggf-btn' + (formaUi.cardsLaneFilter === 'production' ? ' active' : '') + '" data-cards-lane="production">' + esc(tr('v3.forma.cards.fltProd', 'Production (2)')) + '</button>' +
            '<button type="button" class="v3ggf-btn' + (formaUi.cardsLaneFilter === 'gateway' ? ' active' : '') + '" data-cards-lane="gateway">' + esc(tr('v3.forma.cards.fltGate', 'Gateways (2)')) + '</button>' +
            '<button type="button" class="v3ggf-btn' + (formaUi.cardsLaneFilter === 'workshop' ? ' active' : '') + '" data-cards-lane="workshop">' + esc(tr('v3.forma.cards.fltWork', 'Workshops (6)')) + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="v3fc-epics-grid">' + filteredBoards.map(function (b) {
          var meta = EPIC_DIAGRAM_META[b.number] || {};
          var topCol = b.laneClass === 'production' ? '#3b8252' : (b.laneClass === 'gateway' ? '#b47d28' : '#2b5f8c');
          var monoTxt = isRu ? (meta.monoRu || b.monoFunction || '') : (meta.monoEn || b.monoFunction || '');
          return '<div class="v3fc-epic-card" style="border-top:3px solid ' + topCol + ';">' +
            '<div class="v3ggf-panel-head">' +
              '<strong>' + esc((isRu ? '\u042d\u043f\u0438\u043a ' : 'Epic ') + b.number + ' \u00b7 ' + b.owner) + '</strong>' +
              '<span class="v3ggf-pill ' + (b.laneClass === 'production' ? 'green' : (b.laneClass === 'gateway' ? 'amber' : 'blue')) + '">' + esc(b.done || 0) + '/' + esc(b.total || 0) + '</span>' +
            '</div>' +
            renderVerticalEpicSpine(b) +
            '<div class="v3fc-mono-foot">' +
              '<span>' + esc(monoTxt) + '</span>' +
              (b.exitGate ? '<span class="v3ggf-pill green"><code>' + esc(b.exitGate) + '</code></span>' : '') +
            '</div>' +
          '</div>';
        }).join('') + '</div>' +
      '</div>'
    );
  }

  function renderFormaRoles(forma) {
    var all = Array.isArray(forma.roles) ? forma.roles.filter(Boolean) : [];
    var nodeCnt = all.filter(function (r) { return r.layer === 'node' || r.layer === 'core'; }).length;
    var runCnt = all.filter(function (r) { return r.layer === 'run' || /^run-/.test(String(r.id || r.name || '')); }).length;
    var usedCnt = all.filter(function (r) { return Number(r.cards || 0) > 0; }).length;
    var q = formaUi.roleSearch.trim().toLowerCase();

    var filtered = all.filter(function (r) {
      if (formaUi.roleFilter === 'node' && r.layer !== 'node' && r.layer !== 'core') return false;
      if (formaUi.roleFilter === 'run' && r.layer !== 'run' && !/^run-/.test(String(r.id || r.name || ''))) return false;
      if (formaUi.roleFilter === 'active' && Number(r.cards || 0) <= 0) return false;
      if (!q) return true;
      var hay = (String(r.name || r.id || '') + ' ' + String(r.description || '') + ' ' + String(r.model || '') + ' ' + (Array.isArray(r.skills) ? r.skills.join(' ') : '')).toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    var palette = ['#2b5f8c', '#3b8252', '#b47d28', '#c45136', '#5c6b7a', '#7c3aed'];
    var listHtml = '';
    if (!filtered.length) {
      listHtml = '<div class="v3ggf-empty">' + esc(tr('v3.ggf.common.empty', 'No roles match.')) + '</div>';
    } else if (formaUi.roleView === 'table') {
      listHtml = '<div class="v3ggf-table-wrap"><table class="v3ggf-table">' +
        '<thead><tr><th>Role</th><th>Layer</th><th>' + esc(tr('v3.forma.roles.skills', 'Skills')) + '</th><th>' + esc(tr('v3.ggf.common.cards', 'Cards')) + '</th><th>' + esc(tr('v3.forma.roles.firstTry', '1st try')) + '</th><th>' + esc(tr('v3.forma.roles.avgTok', 'Avg tok')) + '</th></tr></thead>' +
        '<tbody>' + filtered.map(function (r) {
          var skCnt = Array.isArray(r.skills) ? r.skills.length : 0;
          return '<tr class="clickable" data-open-role="' + esc(r.id || r.name) + '"><td><strong>' + esc(r.name || r.id) + '</strong></td><td><span class="v3ggf-pill">' + esc(r.layer || 'run') + '</span></td><td>' + (skCnt ? '<span class="v3ggf-pill blue">' + esc(skCnt) + '</span>' : '-') + '</td><td>' + esc(fmtNum(r.cards || 0)) + '</td><td>' + esc(r.okRatePct != null ? (r.okRatePct + '%') : '-') + '</td><td>' + esc(r.avgTokens != null ? fmtTok(r.avgTokens) : '-') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    } else {
      listHtml = '<div class="v3ggf-cards">' + filtered.map(function (r, idx) {
        var col = palette[idx % palette.length];
        var descText = (r.description && r.description !== '-') ? r.description : (r.file || '');
        var hasSkills = Array.isArray(r.skills) && r.skills.length > 0;
        var avReg = window.FORMA_THEME_PACKS;
        var avTheme = (document.body && document.body.classList.contains('theme-dark')) ? 'dark' : 'light';
        var avSheet = (avReg && typeof avReg.citizensSheet === 'function') ? avReg.citizensSheet(avTheme) : null;
        var avCols = (avSheet && avSheet.cols > 0) ? avSheet.cols : 8;
        var avRows = (avSheet && avSheet.rows > 0) ? avSheet.rows : 8;
        var avTotal = avCols * avRows;
        var avKey = String(r.id || r.name || idx);
        var avHash = 2166136261;
        for (var hi = 0; hi < avKey.length; hi += 1) {
          avHash ^= avKey.charCodeAt(hi);
          avHash = Math.imul(avHash, 16777619);
        }
        var avIdx = (avHash >>> 0) % avTotal;
        var avCol = avIdx % avCols;
        var avRow = Math.floor(avIdx / avCols);
        var avPosX = ((avCol / Math.max(1, avCols - 1)) * 100).toFixed(4) + '%';
        var avPosY = ((avRow / Math.max(1, avRows - 1)) * 100).toFixed(4) + '%';
        return (
          '<button type="button" class="v3ggf-card clickable" data-open-role="' + esc(r.id || r.name) + '">' +
            '<div style="display:flex;align-items:center;gap:10px;">' +
              '<div class="v3ggf-avatar is-citizen" style="--av-col:' + avCol + ';--av-row:' + avRow + ';background-color:' + col + ';background-position:' + avPosX + ' ' + avPosY + ';" title="' + esc(r.name || r.id) + '"><span class="v3ggf-avatar-fb">' + esc(initials(r.name || r.id)) + '</span></div>' +
              '<div style="min-width:0;"><strong>' + esc(r.name || r.id) + '</strong><div class="v3ggf-sub">' + esc(r.layer || 'run') + (r.tier ? ' \u00b7 ' + esc(r.tier) : '') + '</div></div>' +
            '</div>' +
            '<div class="v3ggf-sub">' + esc(trimText(descText, 110)) + '</div>' +
            (hasSkills ? '<div class="v3ggf-filters"><span class="v3ggf-pill blue">' + esc(r.skills.length) + ' ' + esc(tr('v3.forma.roles.skills', 'Skills')) + '</span></div>' : '') +
            '<div class="v3ggf-metrics4">' +
              '<div><div class="v3ggf-m-val">' + esc(fmtNum(r.cards || 0)) + '</div><div class="v3ggf-m-lbl">' + esc(tr('v3.ggf.common.cards', 'Cards')) + '</div></div>' +
              '<div><div class="v3ggf-m-val">' + esc(r.okRatePct != null ? (r.okRatePct + '%') : '-') + '</div><div class="v3ggf-m-lbl">' + esc(tr('v3.forma.roles.firstTry', '1st try')) + '</div></div>' +
              '<div><div class="v3ggf-m-val">' + esc(fmtNum(r.retries || 0)) + '</div><div class="v3ggf-m-lbl">' + esc(tr('v3.forma.roles.retries', 'Retries')) + '</div></div>' +
              '<div><div class="v3ggf-m-val">' + esc(r.avgTokens != null ? fmtTok(r.avgTokens) : '-') + '</div><div class="v3ggf-m-lbl">' + esc(tr('v3.forma.roles.avgTok', 'Avg tok')) + '</div></div>' +
            '</div>' +
          '</button>'
        );
      }).join('') + '</div>';
    }

    return (
      '<div class="v3ggf-kpis">' +
        '<button type="button" class="v3ggf-kpi clickable' + (formaUi.roleFilter === 'all' ? ' on' : '') + '" data-role-flt="all"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.roles.kpiAll', 'All roles')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(all.length)) + '</span></button>' +
        '<button type="button" class="v3ggf-kpi clickable blue' + (formaUi.roleFilter === 'node' ? ' on' : '') + '" data-role-flt="node"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.roles.kpiNode', 'Node / core')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(nodeCnt)) + '</span></button>' +
        '<button type="button" class="v3ggf-kpi clickable green' + (formaUi.roleFilter === 'run' ? ' on' : '') + '" data-role-flt="run"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.roles.kpiRun', 'Run specialists')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(runCnt)) + '</span></button>' +
        '<button type="button" class="v3ggf-kpi clickable accent' + (formaUi.roleFilter === 'active' ? ' on' : '') + '" data-role-flt="active"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.roles.kpiActive', 'Used on cards')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(usedCnt)) + '</span></button>' +
      '</div>' +
      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-filters">' +
          '<input type="search" class="v3ggf-input" id="v3f-role-search" placeholder="' + esc(tr('v3.ggf.common.search', 'Search...')) + '" value="' + esc(formaUi.roleSearch) + '"/>' +
          '<button type="button" class="v3ggf-btn' + (formaUi.roleView === 'cards' ? ' active' : '') + '" data-role-view="cards">' + esc(tr('v3.ggf.common.viewCards', 'Cards')) + '</button>' +
          '<button type="button" class="v3ggf-btn' + (formaUi.roleView === 'table' ? ' active' : '') + '" data-role-view="table">' + esc(tr('v3.ggf.common.viewTable', 'Table')) + '</button>' +
        '</div>' +
        listHtml +
      '</div>'
    );
  }

  function renderFormaBoards(forma) {
    var boards = Array.isArray(forma.boards) ? forma.boards.filter(Boolean) : [];
    var isRu = (root.FORMA_V3_SHELL && typeof root.FORMA_V3_SHELL.getLang === 'function') ? root.FORMA_V3_SHELL.getLang() === 'ru' : false;
    var clsOf = function (b) { return String(b.contourClass || b.laneClass || '').toLowerCase(); };
    var prodCnt = boards.filter(function (b) { return clsOf(b).indexOf('prod') !== -1; }).length;
    var gateCnt = boards.filter(function (b) { return clsOf(b).indexOf('gate') !== -1; }).length;
    var workCnt = boards.filter(function (b) { return clsOf(b).indexOf('work') !== -1; }).length;

    var filtered = boards.filter(function (b) {
      if (formaUi.boardClass === 'all') return true;
      return clsOf(b).indexOf(formaUi.boardClass) !== -1;
    });

    var humanClass = function (raw) {
      var s = String(raw || '').toLowerCase();
      if (s.indexOf('prod') !== -1) return { lbl: tr('v3.forma.boards.classProd', 'Production'), cls: 'green', border: 'var(--spring,#3b8252)' };
      if (s.indexOf('gate') !== -1) return { lbl: tr('v3.forma.boards.classGate', 'Gateways'), cls: 'amber', border: 'var(--autumn,#b47d28)' };
      return { lbl: tr('v3.forma.boards.classWork', 'Workshops'), cls: 'blue', border: 'var(--winter,#2b5f8c)' };
    };

    var humanApproval = function (mode) {
      var m = String(mode || '').toLowerCase();
      if (m === 'human_required') return isRu ? '\u041e\u0434\u043e\u0431\u0440\u0435\u043d\u0438\u0435 \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u0430' : 'Human approval';
      if (m === 'core_auto_human_on_alert') return isRu ? '\u0410\u0432\u0442\u043e Core (\u0447\u0435\u043b\u043e\u0432\u0435\u043a \u043f\u0440\u0438 \u0441\u0431\u043e\u0435)' : 'Auto Core (human on alert)';
      if (m === 'gateway_no_human') return isRu ? '\u0428\u043b\u044e\u0437 (\u0431\u0435\u0437 \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u0430)' : 'Gateway (no human)';
      if (m === 'core_only') return isRu ? '\u0422\u043e\u043b\u044c\u043a\u043e Core' : 'Core only';
      if (m === 'intent_accept_human_goal') return isRu ? '\u041f\u0440\u0438\u0451\u043c\u043a\u0430 Intent / \u0447\u0435\u043b\u043e\u0432\u0435\u043a' : 'Intent / human accept';
      return mode || '-';
    };

    var noteText = isRu
      ? '10 \u044d\u043f\u0438\u043a\u043e\u0432 \u2014 \u044d\u0442\u043e 10 \u0448\u0442\u0430\u0442\u043d\u044b\u0445 \u043f\u043e\u0442\u043e\u043a\u043e\u0432 \u0440\u0430\u0431\u043e\u0442\u044b (boards.json): 2 \u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u0435\u043d\u043d\u044b\u0445 (\u042d\u043f\u0438\u043a 9 Intent \u0438 \u042d\u043f\u0438\u043a 7 Run), 2 \u043a\u043e\u0440\u043e\u0442\u043a\u0438\u0445 \u0448\u043b\u044e\u0437\u0430 (\u042d\u043f\u0438\u043a 8 Plumb \u0438 \u042d\u043f\u0438\u043a 3 Kit) \u0438 6 \u0442\u0440\u0438\u0433\u0433\u0435\u0440\u043d\u044b\u0445 \u0446\u0435\u0445\u043e\u0432 (1, 2, 4, 5, 6, 10).'
      : '10 Epics are the 10 canonical workflow lanes (boards.json): 2 production lanes (Epic 9 Intent & Epic 7 Run), 2 short gateways (Epic 8 Plumb & Epic 3 Kit), and 6 trigger workshops (Epics 1, 2, 4, 5, 6, 10).';

    return (
      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-note">' + esc(noteText) + '</div>' +
        '<div class="v3ggf-filters">' +
          '<button type="button" class="v3ggf-btn' + (formaUi.boardClass === 'all' ? ' active' : '') + '" data-bcls="all">' + esc(tr('v3.forma.boards.classAll', 'All classes')) + ' (' + esc(boards.length) + ')</button>' +
          '<button type="button" class="v3ggf-btn' + (formaUi.boardClass === 'prod' ? ' active' : '') + '" data-bcls="prod">' + esc(tr('v3.forma.boards.classProd', 'Production')) + ' (' + esc(prodCnt) + ')</button>' +
          '<button type="button" class="v3ggf-btn' + (formaUi.boardClass === 'gate' ? ' active' : '') + '" data-bcls="gate">' + esc(tr('v3.forma.boards.classGate', 'Gateways')) + ' (' + esc(gateCnt) + ')</button>' +
          '<button type="button" class="v3ggf-btn' + (formaUi.boardClass === 'work' ? ' active' : '') + '" data-bcls="work">' + esc(tr('v3.forma.boards.classWork', 'Workshops')) + ' (' + esc(workCnt) + ')</button>' +
        '</div>' +
        (filtered.length ? '<div class="v3ggf-cards">' + filtered.map(function (b) {
          var chain = Array.isArray(b.stageChain) ? b.stageChain : [];
          var trigs = Array.isArray(b.triggers) ? b.triggers : [];
          var p = b.pct != null ? Number(b.pct) : pct(b.done, b.total);
          var hc = humanClass(b.contourClass || b.laneClass);
          return (
            '<div class="v3ggf-card" style="border-left:4px solid ' + hc.border + ';">' +
              '<div class="v3ggf-panel-head">' +
                '<strong>' + (isRu ? '\u042d\u043f\u0438\u043a ' : 'Epic ') + esc(b.number) + ' \u00b7 ' + esc(b.owner || b.code) + '</strong>' +
                '<span class="v3ggf-pill ' + hc.cls + '">' + esc(hc.lbl) + '</span>' +
              '</div>' +
              '<div class="v3ggf-sub">' + esc(b.monoFunction || b.code || '') + '</div>' +
              '<div class="v3ggf-chain">' + chain.map(function (st, idx) {
                var cls = /human/i.test(st) ? ' human' : (/core/i.test(st) ? ' core' : '');
                return (idx > 0 ? '<span class="v3ggf-sub">\u2192</span>' : '') + '<span class="v3ggf-step' + cls + '">' + esc(st) + '</span>';
              }).join('') + '</div>' +
              (trigs.length ? '<div class="v3ggf-chips">' + trigs.slice(0, 4).map(function (tg) {
                return '<span class="v3ggf-chip">' + esc(tg) + '</span>';
              }).join('') + (trigs.length > 4 ? '<span class="v3ggf-chip">+' + esc(trigs.length - 4) + '</span>' : '') + '</div>' : '') +
              '<div class="v3ggf-progress"><span style="width:' + p + '%;"></span></div>' +
              '<div class="v3ggf-panel-head">' +
                '<span class="v3ggf-sub">' + esc(tr('v3.forma.boards.approval', 'Approval')) + ': <strong>' + esc(humanApproval(b.approvalMode)) + '</strong>' + (b.exitGate ? ' \u00b7 <code>' + esc(b.exitGate) + '</code>' : '') + '</span>' +
                '<span class="v3ggf-pill green">' + esc((b.done || 0) + '/' + (b.total || 0)) + '</span>' +
              '</div>' +
            '</div>'
          );
        }).join('') + '</div>' : '<div class="v3ggf-empty">' + esc(tr('v3.ggf.common.empty', 'No epics.')) + '</div>') +
      '</div>'
    );
  }

  function renderFormaLaws(forma) {
    var law = forma.law || {};
    var invs = (Array.isArray(law.invariants) && law.invariants.length) ? law.invariants : CANON_INVARIANTS;
    var prohs = (Array.isArray(law.prohibitions) && law.prohibitions.length) ? law.prohibitions : CANON_PROHIBITIONS;
    var q = formaUi.lawSearch.trim().toLowerCase();
    var sections = [1, 2, 3, 4, 5, 6, 7].map(function (n) {
      return {
        n: n,
        title: tr('v3.forma.law.sec.' + n + '.title', '\u00a7' + n),
        body: tr('v3.forma.law.sec.' + n + '.body', '')
      };
    });
    var locInvs = invs.map(function (iv) {
      return { n: iv.n, text: tr('v3.forma.law.inv.' + iv.n, iv.text || '') };
    });
    var locProhs = prohs.map(function (p) {
      return { n: p.n, text: tr('v3.forma.law.proh.' + p.n, p.text || '') };
    });
    var filtered = locProhs.filter(function (p) {
      if (!q) return true;
      return (String(p.n) + ' ' + String(p.text || '')).toLowerCase().indexOf(q) !== -1;
    });
    var guards = Array.isArray(forma.guards) ? forma.guards.filter(Boolean) : [];
    var engineLaws = Array.isArray(forma.engineLaws) ? forma.engineLaws.filter(Boolean) : [];
    var invBadgePrefix = tr('v3.forma.law.invBadge', '\u00a71 \u00b7 Invariant ');
    var prohBadgePrefix = tr('v3.forma.law.prohBadge', '\u00a75 \u00b7 Prohibition ');

    var sec8CardsHtml = engineLaws.length
      ? '<div class="v3ggf-cards">' + engineLaws.map(function (eng) {
          var isDormant = Boolean(eng.dormant);
          var statusCls = isDormant ? 'amber' : 'green';
          var statusLbl = isDormant
            ? tr('v3.forma.laws.sec8Dormant', 'dormant')
            : tr('v3.forma.laws.sec8Active', 'active');
          var linesBadge = eng.sec8Exists
            ? '<span class="v3ggf-pill">' + esc(tr('v3.forma.laws.sec8Lines', '{n} lines', { n: eng.lines || 0 })) + '</span>'
            : '<span class="v3ggf-pill bad">' + esc(tr('v3.forma.laws.sec8Missing', '\u00a78 missing')) + '</span>';
          var openBtn = eng.sec8Exists && eng.content
            ? '<button type="button" class="v3ggf-btn" data-open-sec8="' + esc(eng.id || eng.zone) + '">' + esc(tr('v3.ggf.common.details', 'Details')) + '</button>'
            : '';
          return '<div class="v3ggf-card" style="border-top:3px solid ' + (isDormant ? 'var(--autumn,#b47d28)' : 'var(--spring,#3b8252)') + ';">' +
            '<div class="v3ggf-panel-head">' +
              '<span class="v3ggf-pill blue">\u00a78 \u00b7 ' + esc(eng.label || eng.id) + '</span>' +
              '<span class="v3ggf-pill ' + statusCls + '">' + esc(statusLbl) + '</span>' +
            '</div>' +
            '<div class="v3ggf-sub"><code>' + esc(eng.sec8Path || '-') + '</code></div>' +
            '<div class="v3ggf-sub" style="color:var(--ink,#242019);">' + esc(eng.summary || '-') + '</div>' +
            '<div class="v3ggf-panel-head" style="margin-top:auto;">' + linesBadge + openBtn + '</div>' +
          '</div>';
        }).join('') + '</div>'
      : '<div class="v3ggf-empty">' + esc(tr('v3.forma.laws.sec8Empty', 'No installed engine \u00a78 files found in this workspace.')) + '</div>';

    return (
      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-panel-head">' +
          '<div><h3>' + esc(tr('v3.forma.laws.sectionsTitle', '7 Law Paragraphs (AGENTS.md, \u00a71\u2013\u00a77)')) + '</h3><div class="v3ggf-sub">' + esc(tr('v3.forma.laws.sectionsSub', 'Structure of the canonical law: what each paragraph defines and enforces.')) + '</div></div>' +
          '<span class="v3ggf-pill blue">7</span>' +
        '</div>' +
        '<div class="v3ggf-cards">' + sections.map(function (s) {
          return '<div class="v3ggf-card" style="border-top:3px solid var(--winter,#2b5f8c);">' +
            '<div class="v3ggf-panel-head"><span class="v3ggf-pill blue">\u00a7' + esc(s.n) + '</span><strong>' + esc(s.title) + '</strong></div>' +
            '<div class="v3ggf-sub" style="color:var(--ink,#242019);">' + esc(s.body) + '</div>' +
          '</div>';
        }).join('') + '</div>' +
      '</div>' +
      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-panel-head">' +
          '<div><h3>' + esc(tr('v3.forma.laws.sec8Title', '\u00a78 \u00b7 Installed Engine Architecture ({n})', { n: engineLaws.length })) + '</h3><div class="v3ggf-sub">' + esc(tr('v3.forma.laws.sec8Sub', 'Dynamic per-engine architecture rules: only engines actually installed in this workspace are shown.')) + '</div></div>' +
          '<span class="v3ggf-pill green">' + esc(engineLaws.length) + '</span>' +
        '</div>' +
        sec8CardsHtml +
      '</div>' +
      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-panel-head"><h3>' + esc(tr('v3.forma.laws.invTitle', '5 Minimal Core Invariants')) + '</h3><span class="v3ggf-pill accent">' + esc(locInvs.length) + '</span></div>' +
        '<div class="v3ggf-cards">' + locInvs.map(function (iv) {
          return '<div class="v3ggf-card"><span class="v3ggf-pill accent">' + esc(invBadgePrefix + iv.n) + '</span><div>' + esc(iv.text) + '</div></div>';
        }).join('') + '</div>' +
      '</div>' +
      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-panel-head"><h3>' + esc(tr('v3.forma.laws.prohTitle', '20 Permanent Prohibitions')) + '</h3><input type="search" class="v3ggf-input" id="v3f-law-search" style="max-width:260px;" placeholder="' + esc(tr('v3.ggf.common.search', 'Search...')) + '" value="' + esc(formaUi.lawSearch) + '"/></div>' +
        '<div class="v3ggf-cards">' + filtered.map(function (p) {
          return '<div class="v3ggf-card"><div class="v3ggf-panel-head"><span class="v3ggf-pill blue">' + esc(prohBadgePrefix + p.n) + '</span></div><div class="v3ggf-sub" style="color:var(--ink,#242019);">' + esc(p.text) + '</div></div>';
        }).join('') + '</div>' +
      '</div>'
    );
  }

  // ---- Unified Vector Brand & Engine Icon Registry (strictly ASCII, zero external URLs) ----
  var BRAND_ICONS = {
    openai: {
      key: 'openai',
      label: 'OpenAI',
      color: '#10a37f',
      colorDark: '#6ee7b7',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.2l2.6 1.5v3l-2.6 1.5L9.4 7.7v-3L12 3.2z"/><path d="M18.6 7l.1 3-2.6 1.5-2.6-1.5V7l2.6-1.5L18.6 7z"/><path d="M18.6 14l-2.6 1.5-2.6-1.5v-3l2.6-1.5 2.6 1.5V14z"/><path d="M12 20.8l-2.6-1.5v-3l2.6-1.5 2.6 1.5v3L12 20.8z"/><path d="M5.4 17l-.1-3 2.6-1.5 2.6 1.5v3l-2.6 1.5L5.4 17z"/><path d="M5.4 10l2.6-1.5 2.6 1.5v3l-2.6 1.5-2.6-1.5V10z"/></svg>'
    },
    anthropic: {
      key: 'anthropic',
      label: 'Anthropic',
      color: '#d97757',
      colorDark: '#f0a384',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="3" x2="12" y2="21"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="5.6" y1="5.6" x2="18.4" y2="18.4"/><line x1="18.4" y1="5.6" x2="5.6" y2="18.4"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/></svg>'
    },
    gemini: {
      key: 'gemini',
      label: 'Google Gemini',
      color: '#4285f4',
      colorDark: '#7bb3ff',
      svg: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5C12.9 7.8 16.2 11.1 21.5 12c-5.3.9-8.6 4.2-9.5 9.5-.9-5.3-4.2-8.6-9.5-9.5 5.3-.9 8.6-4.2 9.5-9.5z"/></svg>'
    },
    deepseek: {
      key: 'deepseek',
      label: 'DeepSeek',
      color: '#2563eb',
      colorDark: '#5cc2ff',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 13.5c2.2-3.6 6-6 10.2-6 3.1 0 5.5 1.3 7.8 3.5-2.1 4.2-6.1 6.5-10.6 6.5-2.8 0-5.4-1.1-7.4-4z"/><path d="M16 10.5l3.5-3.2M17.5 12.2l3-.8"/><circle cx="9.2" cy="11.2" r="1.1" fill="currentColor" stroke="none"/></svg>'
    },
    qwen: {
      key: 'qwen',
      label: 'Qwen',
      color: '#7c3aed',
      colorDark: '#c084fc',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><polygon points="12,3 20,9.5 12,21 4,9.5"/><polyline points="4,9.5 12,12 20,9.5"/><line x1="12" y1="3" x2="12" y2="21"/></svg>'
    },
    glm: {
      key: 'glm',
      label: 'Z.AI GLM',
      color: '#0d9488',
      colorDark: '#4fd1c5',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><polygon points="12,2.8 20,7.4 20,16.6 12,21.2 4,16.6 4,7.4"/><polyline points="4,7.4 12,12 20,7.4"/><line x1="12" y1="12" x2="12" y2="21.2"/></svg>'
    },
    zcode: {
      key: 'zcode',
      label: 'ZCode',
      color: '#16a34a',
      colorDark: '#52d681',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12,2.8 20,7.4 20,16.6 12,21.2 4,16.6 4,7.4"/><polyline points="8.5,9 15.5,9 8.5,15 15.5,15"/></svg>'
    },
    qoder: {
      key: 'qoder',
      label: 'Qoder',
      color: '#8b5cf6',
      colorDark: '#b794f4',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="11.5" cy="11.5" r="7"/><line x1="15.2" y1="15.2" x2="20" y2="20"/><line x1="11.5" y1="8.5" x2="11.5" y2="14.5"/></svg>'
    },
    opencode: {
      key: 'opencode',
      label: 'OpenCode',
      color: '#d97706',
      colorDark: '#fbbf24',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12,2.8 20,7.4 20,16.6 12,21.2 4,16.6 4,7.4"/><polyline points="9.8,9.5 7.4,12 9.8,14.5"/><polyline points="14.2,9.5 16.6,12 14.2,14.5"/></svg>'
    },
    codex: {
      key: 'codex',
      label: 'Codex',
      color: '#10b981',
      colorDark: '#6ee7b7',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><polyline points="8,9.5 11,12 8,14.5"/><line x1="13" y1="14.5" x2="16.5" y2="14.5"/></svg>'
    },
    openrouter: {
      key: 'openrouter',
      label: 'OpenRouter',
      color: '#ea580c',
      colorDark: '#fb923c',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5.5" cy="12" r="2.2"/><circle cx="18.5" cy="6.5" r="2.2"/><circle cx="18.5" cy="17.5" r="2.2"/><path d="M7.7 12h3.3l5.3-4.6M11 12l5.3 4.6"/></svg>'
    },
    typesafe: {
      key: 'typesafe',
      label: 'TypeSafe',
      color: '#db2777',
      colorDark: '#f472b6',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7.5 3.2v5.4c0 4.6-3.2 8.2-7.5 9.4-4.3-1.2-7.5-4.8-7.5-9.4V6.2L12 3z"/><polyline points="9.8,10.2 8,12 9.8,13.8"/><polyline points="14.2,10.2 16,12 14.2,13.8"/></svg>'
    },
    subq: {
      key: 'subq',
      label: 'SubQ',
      color: '#4f46e5',
      colorDark: '#818cf8',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="7.5"/><polygon points="12,6.5 16.5,12 12,17.5 7.5,12"/></svg>'
    },
    muse: {
      key: 'muse',
      label: 'Muse',
      color: '#e11d48',
      colorDark: '#fb7185',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c2.4 3.2 6 5.4 6 10a6 6 0 1 1-12 0c0-3 1.8-5.8 3.6-7.6.2 1.8 1.1 3 2.4 3.4-.3-2.2-.3-4.1 0-5.8z"/></svg>'
    },
    'default': {
      key: 'default',
      label: 'Model',
      color: '#64748b',
      colorDark: '#94a3b8',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><line x1="12" y1="3" x2="12" y2="8.8"/><line x1="12" y1="15.2" x2="12" y2="21"/><line x1="3" y1="12" x2="8.8" y2="12"/><line x1="15.2" y1="12" x2="21" y2="12"/></svg>'
    }
  };
  root.FORMA_BRAND_ICONS = BRAND_ICONS;

  function resolveModelBrand(model) {
    if (!model) return BRAND_ICONS['default'];
    var idText = [
      model.id || '',
      model.key || '',
      model.address || '',
      model.name || ''
    ].join(' ').toLowerCase();
    var metaText = [
      model.provider || '',
      model.engine || '',
      model.harness || ''
    ].join(' ').toLowerCase();
    var matchFamily = function (s) {
      if (!s) return null;
      if (/\bdeepseek|\bdsh\b/.test(s)) return BRAND_ICONS.deepseek;
      if (/\bqwen|\balibaba\b/.test(s)) return BRAND_ICONS.qwen;
      if (/\bglm|\bz-ai\b|\bzai\b|\bzhipu\b/.test(s)) return BRAND_ICONS.glm;
      if (/\bjev|\btypesafe\b/.test(s)) return BRAND_ICONS.typesafe;
      if (/\bmuse|\bember/.test(s)) return BRAND_ICONS.muse;
      if (/\bsubq/.test(s)) return BRAND_ICONS.subq;
      if (/\bcodex/.test(s)) return BRAND_ICONS.codex;
      if (/\bopenai\b|\bgpt|\bo1[-_ ]|\bo3[-_ ]|\bo4[-_ ]|\bo1\b|\bo3\b|\bo4\b/.test(s)) return BRAND_ICONS.openai;
      if (/\bclaude|\banthropic\b/.test(s)) return BRAND_ICONS.anthropic;
      if (/\bgemini/.test(s)) return BRAND_ICONS.gemini;
      return null;
    };
    var fam = matchFamily(idText);
    if (fam) return fam;
    fam = matchFamily(metaText);
    if (fam) return fam;
    var all = idText + ' ' + metaText;
    if (/\bgoogle\b|\bantigravity\b/.test(all)) return BRAND_ICONS.gemini;
    if (/\bopenrouter\b/.test(all)) return BRAND_ICONS.openrouter;
    if (/\bzcode\b/.test(all)) return BRAND_ICONS.zcode;
    if (/\bqoder\b/.test(all)) return BRAND_ICONS.qoder;
    if (/\bopencode\b/.test(all)) return BRAND_ICONS.opencode;
    return BRAND_ICONS['default'];
  }

  function resolveEngineBrand(engineId) {
    var s = String(engineId || '').toLowerCase();
    if (!s) return BRAND_ICONS['default'];
    if (s.indexOf('codex') !== -1) return BRAND_ICONS.codex;
    if (s.indexOf('claude') !== -1 || s.indexOf('anthropic') !== -1) return BRAND_ICONS.anthropic;
    if (s.indexOf('gemini') !== -1 || s.indexOf('antigravity') !== -1 || s.indexOf('google') !== -1) return BRAND_ICONS.gemini;
    if (s.indexOf('deepseek') !== -1 || s === 'dsh' || s.indexOf('dsh-') === 0) return BRAND_ICONS.deepseek;
    if (s.indexOf('qwen') !== -1) return BRAND_ICONS.qwen;
    if (s.indexOf('glm') !== -1 || s.indexOf('zai') !== -1 || s.indexOf('z-ai') !== -1) return BRAND_ICONS.glm;
    if (s.indexOf('zcode') !== -1) return BRAND_ICONS.zcode;
    if (s.indexOf('qoder') !== -1) return BRAND_ICONS.qoder;
    if (s.indexOf('opencode') !== -1) return BRAND_ICONS.opencode;
    if (s.indexOf('openrouter') !== -1) return BRAND_ICONS.openrouter;
    if (s.indexOf('typesafe') !== -1 || s.indexOf('jev') !== -1) return BRAND_ICONS.typesafe;
    if (s.indexOf('subq') !== -1) return BRAND_ICONS.subq;
    return BRAND_ICONS['default'];
  }

  function brandStyleVars(brand) {
    var b = brand || BRAND_ICONS['default'];
    return '--br-col:' + b.color + ';--br-dark:' + b.colorDark + ';';
  }

  var BRAND_SHEET_POS = {
    qwen: '0% 0%',
    glm: '33.3333% 0%',
    zcode: '66.6667% 0%',
    qoder: '100% 0%',
    openai: '0% 50%',
    anthropic: '33.3333% 50%',
    gemini: '66.6667% 50%',
    deepseek: '100% 50%',
    opencode: '0% 100%',
    codex: '33.3333% 100%',
    openrouter: '66.6667% 100%',
    typesafe: '100% 100%',
    subq: '100% 0%',
    muse: '33.3333% 50%',
    'default': '100% 100%'
  };

  function brandIconHtml(brand, sizeCls) {
    var b = brand || BRAND_ICONS['default'];
    var k = b.key || b.id || 'default';
    var pos = BRAND_SHEET_POS[k] || BRAND_SHEET_POS['default'];
    var cls = 'v3br-ico is-sprite' + (sizeCls ? ' ' + sizeCls : '');
    return '<span class="' + cls + '" style="' + brandStyleVars(b) + ';background-position:' + pos + ';" title="' + esc(b.label) + '"></span>';
  }

  function renderFormaPhrases(forma) {
    var list = Array.isArray(forma && forma.operatorPhrases) ? forma.operatorPhrases.filter(Boolean) : [];
    var lang = (root.FORMA_I18N && root.FORMA_I18N.lang && String(root.FORMA_I18N.lang).toLowerCase().indexOf('ru') === 0)
      ? 'ru'
      : getUiLang();
    var flt = formaUi.phraseFilter || 'all';
    var q = String(formaUi.phraseSearch || '').trim().toLowerCase();
    var cats = [
      { id: 'all', key: 'v3.forma.phrases.cat.all', fb: 'All' },
      { id: 'audit', key: 'v3.forma.phrases.cat.audit', fb: 'Audit' },
      { id: 'models', key: 'v3.forma.phrases.cat.models', fb: 'Models' },
      { id: 'safety', key: 'v3.forma.phrases.cat.safety', fb: 'Safety' },
      { id: 'help', key: 'v3.forma.phrases.cat.help', fb: 'Help' }
    ];
    var catCounts = { all: list.length, audit: 0, models: 0, safety: 0, help: 0 };
    list.forEach(function (p) {
      var c = String(p.category || 'help');
      if (Object.prototype.hasOwnProperty.call(catCounts, c)) catCounts[c] += 1;
    });
    var filtered = list.filter(function (p) {
      if (flt !== 'all' && String(p.category || '') !== flt) return false;
      if (!q) return true;
      var hay = [p.id, p.category, p.phraseEn, p.phraseRu, p.actionEn, p.actionRu, p.holder].join(' ').toLowerCase();
      return hay.indexOf(q) !== -1;
    });
    var pillCls = function (cat) {
      if (cat === 'audit') return 'blue';
      if (cat === 'models') return 'green';
      if (cat === 'safety') return 'amber';
      return '';
    };
    var chipsHtml = cats.map(function (c) {
      return '<button type="button" class="v3ggf-chip' + (flt === c.id ? ' active' : '') + '" data-phrase-flt="' + esc(c.id) + '">' +
        esc(tr(c.key, c.fb)) + ' (' + fmtNum(catCounts[c.id] || 0) + ')</button>';
    }).join('');
    var cardsHtml = filtered.length
      ? '<div class="v3ggf-cards">' + filtered.map(function (p) {
          var cat = String(p.category || 'help');
          var catLabel = tr('v3.forma.phrases.cat.' + cat, cat);
          var phrase = lang === 'ru' ? (p.phraseRu || p.phraseEn || '') : (p.phraseEn || p.phraseRu || '');
          var action = lang === 'ru' ? (p.actionRu || p.actionEn || '') : (p.actionEn || p.actionRu || '');
          return '<div class="v3ggf-card" data-phrase-id="' + esc(p.id || '') + '">' +
            '<div class="v3ggf-panel-head">' +
              '<span class="v3ggf-pill ' + pillCls(cat) + '">' + esc(catLabel) + '</span>' +
              '<span class="v3ggf-sub"><code>' + esc(p.id || '') + '</code></span>' +
            '</div>' +
            '<div class="v3ggf-cmd">' +
              '<code>' + esc(phrase) + '</code>' +
              '<button type="button" class="v3ggf-btn" data-copy-phrase="' + esc(phrase) + '">' + esc(tr('v3.ggf.common.copy', 'Copy')) + '</button>' +
            '</div>' +
            '<div class="v3ggf-sub" style="color:var(--ink,#242019);">' + esc(action) + '</div>' +
            '<div class="v3ggf-sub" style="margin-top:auto;">' + esc(tr('v3.forma.phrases.holder', 'Holder')) + ': <code>' + esc(p.holder || '-') + '</code></div>' +
          '</div>';
        }).join('') + '</div>'
      : '<div class="v3ggf-empty">' + esc(tr('v3.forma.phrases.empty', 'No operator phrases match the current filter.')) + '</div>';

    return (
      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-panel-head">' +
          '<div><h3>' + esc(tr('v3.forma.phrases.title', 'Operator Command Phrases')) + '</h3>' +
          '<div class="v3ggf-sub">' + esc(tr('v3.forma.phrases.sub', 'Canonical trigger phrases for chat: copy in 1 click to run through-line audits, select models, or invoke overrides.')) + '</div></div>' +
          '<span class="v3ggf-pill blue">' + fmtNum(filtered.length) + '/' + fmtNum(list.length) + '</span>' +
        '</div>' +
        '<div class="v3ggf-controls">' +
          '<div class="v3ggf-chips">' + chipsHtml + '</div>' +
          '<input id="v3f-phrase-search" class="v3ggf-search" type="search" value="' + esc(formaUi.phraseSearch || '') + '" placeholder="' + esc(tr('v3.forma.phrases.searchPh', 'Search phrase, action, or holder...')) + '">' +
        '</div>' +
        cardsHtml +
      '</div>'
    );
  }

  function renderFormaModels(forma) {
    var bundle = getFormaModelsBundle(forma);
    var all = bundle.models;
    var harnesses = bundle.harnesses;
    var readyCnt = all.filter(function (m) { return m.ready; }).length;
    var bridgeCnt = all.filter(function (m) { return m.transport === 'bridge'; }).length;

    var providers = [];
    all.forEach(function (m) {
      var eng = String(m.engine || 'unknown');
      if (providers.indexOf(eng) === -1) providers.push(eng);
    });
    providers.sort();

    var q = formaUi.modelSearch.trim().toLowerCase();
    var filtered = all.filter(function (m) {
      if (formaUi.modelFilter === 'ready' && !m.ready) return false;
      if (formaUi.modelFilter === 'bridge' && m.transport !== 'bridge') return false;
      if (formaUi.modelProvider !== 'all' && String(m.engine || 'unknown') !== formaUi.modelProvider) return false;
      if (!q) return true;
      var hay = (String(m.key || '') + ' ' + String(m.address || '') + ' ' + String(m.engine || '') + ' ' + String(m.tier || '') + ' ' + String(m.strengths || '')).toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    var tierScore = function (t) {
      var s = String(t || '').toLowerCase();
      if (s.indexOf('flagship') !== -1 || s.indexOf('pro') !== -1 || s.indexOf('heavy') !== -1) return 92;
      if (s.indexOf('standard') !== -1 || s.indexOf('mid') !== -1) return 74;
      if (s.indexOf('fast') !== -1 || s.indexOf('mini') !== -1 || s.indexOf('light') !== -1) return 58;
      return 65;
    };

    var bodyList = '';
    if (!filtered.length) {
      bodyList = '<div class="v3ggf-empty">' + esc(tr('v3.ggf.common.empty', 'No models match.')) + '</div>';
    } else if (formaUi.modelView === 'table') {
      bodyList = '<div class="v3ggf-table-wrap"><table class="v3ggf-table">' +
        '<thead><tr><th>Model</th><th>Engine</th><th>Tier</th><th>Transport</th><th>Plan</th><th>' + esc(tr('v3.ggf.common.status', 'Status')) + '</th></tr></thead>' +
        '<tbody>' + filtered.map(function (m) {
          var br = resolveModelBrand(m);
          return '<tr class="clickable" data-open-model="' + esc(m.key || m.address) + '"><td><span class="v3br-row-name">' + brandIconHtml(br, 'v3br-ico-sm') + '<strong>' + esc(m.key || m.address) + '</strong></span></td><td>' + esc(m.engine || '-') + '</td><td><span class="v3ggf-pill">' + esc(m.tier || '-') + '</span></td><td>' + esc(m.transport || '-') + '</td><td>' + esc(m.plan || '-') + '</td><td><span class="v3ggf-pill ' + (m.ready ? 'green' : '') + '">' + esc(m.ready ? tr('v3.forma.models.ready', 'Ready') : tr('v3.forma.models.unavailable', 'Standby')) + '</span></td></tr>';
        }).join('') + '</tbody></table></div>';
    } else {
      bodyList = '<div class="v3ggf-cards">' + filtered.map(function (m) {
        var rPct = m.ready ? 100 : 35;
        var cPct = tierScore(m.tier);
        var ePct = /free|sub|cheap|low/i.test(String(m.priceClass || m.plan || '')) ? 92 : 64;
        var br = resolveModelBrand(m);
        return (
          '<button type="button" class="v3ggf-card clickable v3br-card" style="' + brandStyleVars(br) + '" data-open-model="' + esc(m.key || m.address) + '">' +
            '<div class="v3ggf-panel-head">' +
              '<span class="v3ggf-pill blue">' + esc(m.engine || 'engine') + '</span>' +
              '<span class="v3ggf-pill ' + (m.ready ? 'green' : '') + '">' + esc(m.ready ? tr('v3.forma.models.ready', 'Ready') : tr('v3.forma.models.unavailable', 'Standby')) + '</span>' +
            '</div>' +
            '<div class="v3br-head">' +
              brandIconHtml(br) +
              '<div class="v3br-title-col">' +
                '<strong>' + esc(m.key || m.address) + '</strong>' +
                '<span class="v3br-fam">' + esc(br.label) + '</span>' +
              '</div>' +
            '</div>' +
            '<div class="v3ggf-sub"><code>' + esc(m.address || '') + '</code></div>' +
            '<div class="v3ggf-filters">' +
              '<span class="v3ggf-chip">' + esc(m.tier || 'standard') + '</span>' +
              '<span class="v3ggf-chip">' + esc(m.transport || 'harness') + '</span>' +
              '<span class="v3ggf-chip">' + esc(m.plan || 'unknown') + '</span>' +
            '</div>' +
            '<div style="display:grid;gap:4px;">' +
              '<div class="v3ggf-bar-row"><span>' + esc(tr('v3.forma.models.barReady', 'Readiness')) + '</span><span class="v3ggf-bar-track"><span class="v3ggf-bar-fill" style="width:' + rPct + '%;background:var(--spring,#3b8252);"></span></span><span>' + rPct + '</span></div>' +
              '<div class="v3ggf-bar-row"><span>' + esc(tr('v3.forma.models.barTier', 'Capability')) + '</span><span class="v3ggf-bar-track"><span class="v3ggf-bar-fill" style="width:' + cPct + '%;background:var(--winter,#2b5f8c);"></span></span><span>' + cPct + '</span></div>' +
              '<div class="v3ggf-bar-row"><span>' + esc(tr('v3.forma.models.barValue', 'Efficiency')) + '</span><span class="v3ggf-bar-track"><span class="v3ggf-bar-fill" style="width:' + ePct + '%;background:var(--autumn,#b47d28);"></span></span><span>' + ePct + '</span></div>' +
            '</div>' +
          '</button>'
        );
      }).join('') + '</div>';
    }

    var activePresetHtml = '';
    var ap = forma && forma.activePreset;
    var sh = root.FORMA_V3_SHELL;
    var isRuLang = (sh && typeof sh.getLang === 'function' ? sh.getLang() : (root.i18nLang && root.i18nLang())) === 'ru';
    if (ap && (Array.isArray(ap.presets) || Array.isArray(ap.nodes))) {
      var curState = getState();
      var curEng = (sh && typeof sh.getSelectedHarness === 'function') ? sh.getSelectedHarness(curState) : (ap.engine || 'gemini');
      var engData = (sh && typeof sh.getEnginePreset === 'function') ? (sh.getEnginePreset(curState, curEng) || ap) : ap;
      var availEngines = Array.isArray(ap.availableEngines) && ap.availableEngines.length
        ? ap.availableEngines
        : [{ id: curEng, label: curEng, activePresetKey: engData.presetKey || 'default' }];
      var curPresetKey = engData.presetKey || ap.presetKey || 'default';
      var presetsList = Array.isArray(engData.presets) && engData.presets.length ? engData.presets : (Array.isArray(ap.presets) && ap.presets.length ? ap.presets : [{
        key: curPresetKey,
        label: engData.presetLabel || curPresetKey,
        active: true,
        nodes: engData.nodes || ap.nodes || [],
        helpers: engData.helpers || ap.helpers || []
      }]);

      var harnessPillsHtml = '<div class="forma-harness-pills" id="v3f-harness-pills">' +
        availEngines.map(function (eng) {
          var isSel = eng.id === curEng;
          return '<button type="button" class="forma-harness-pill' + (isSel ? ' is-active' : '') + '" data-forma-harness="' + esc(eng.id) + '">' +
            esc(eng.label || eng.id) +
          '</button>';
        }).join('') +
      '</div>';

      var NODE_COLS = ['Intent', 'Spec', 'Kit', 'Run', 'Core'];
      var HELPER_IDS = ['Plumb', 'Broker', 'Archivist', 'Describer', 'Executor'];
      var customPresetObj = presetsList.find(function (p) { return p.key === 'custom'; }) || null;
      var customNodesMap = {};
      var customHelpersMap = {};
      if (customPresetObj) {
        (Array.isArray(customPresetObj.nodes) ? customPresetObj.nodes : []).forEach(function (n) {
          if (n && n.id) customNodesMap[n.id] = n.model || n.shortModel || '';
        });
        (Array.isArray(customPresetObj.helpers) ? customPresetObj.helpers : []).forEach(function (h) {
          if (h && h.id) customHelpersMap[h.id] = h.model || h.primary || '';
        });
      }

      var helpersList = Array.isArray(engData.helpers) ? engData.helpers : (Array.isArray(ap.helpers) ? ap.helpers : []);
      var helperMetaById = {};
      helpersList.forEach(function (h) {
        if (h && h.id) helperMetaById[h.id] = h;
      });

      var shortHelperModel = function (raw) {
        var s = String(raw || '').trim();
        if (!s) return '-';
        s = s.replace(/\s*\([^)]*\)\s*$/, '').trim();
        var slash = s.lastIndexOf('/');
        if (slash !== -1 && slash < s.length - 1) s = s.slice(slash + 1);
        var colon = s.indexOf(':');
        if (colon !== -1 && colon < s.length - 1) s = s.slice(colon + 1);
        return s.length > 18 ? (s.slice(0, 17) + '\u2026') : s;
      };

      var presetRows = presetsList.map(function (p) {
        var byId = {};
        (Array.isArray(p.nodes) ? p.nodes : []).forEach(function (n) {
          if (n && n.id) byId[n.id] = n;
        });
        var hById = {};
        (Array.isArray(p.helpers) ? p.helpers : []).forEach(function (h) {
          if (h && h.id) hById[h.id] = h;
        });
        var isAct = Boolean(p.key === curPresetKey);
        var nodeCells = NODE_COLS.map(function (col) {
          var n = byId[col] || {};
          var eff = n.effort || '';
          var shortEff = eff.toLowerCase() === 'medium' ? 'Med' : eff;
          var label = (n.shortModel || n.model || '-') + (shortEff ? ' \u00b7 ' + shortEff : '');
          return '<td title="' + esc(n.model || '') + '"><span class="v3-model-pill">' + esc(label) + '</span></td>';
        }).join('');
        var helperCells = HELPER_IDS.map(function (hid, idx) {
          var h = hById[hid] || helperMetaById[hid] || {};
          var fullModel = h.model || h.primary || '-';
          var desc = isRuLang ? (h.descriptionRu || h.description || '') : (h.description || h.descriptionRu || '');
          var tip = hid + ': ' + fullModel + (desc ? (' \u2014 ' + desc) : '');
          var sepStyle = idx === 0 ? ' style="border-left:2px solid var(--line,#d8ccb5);"' : '';
          return '<td' + sepStyle + ' title="' + esc(tip) + '"><span class="v3-model-pill" style="background:var(--winter-soft,#e3edf4);border-color:#b4cad8;color:var(--winter,#2b5f8c);">' + esc(shortHelperModel(fullModel)) + '</span></td>';
        }).join('');
        var actBtns = '';
        if (!isAct) {
          actBtns += '<button type="button" class="v3ggf-btn" style="padding:2px 8px;font-size:10px;" data-preset-select="' + esc(p.key) + '">' + esc(tr('v3.forma.models.btnSelect', 'Select')) + '</button>';
        }
        if (p.key === 'custom') {
          actBtns += ' <button type="button" class="v3ggf-btn' + (formaUi.customEditorOpen ? ' active' : '') + '" style="padding:2px 8px;font-size:10px;" data-preset-customize="1">' + esc(tr('v3.forma.models.btnCustomize', 'Customize')) + '</button>';
        }
        return '<tr' + (isAct ? ' style="background:rgba(196,138,44,0.12);font-weight:600;"' : '') + '>' +
          '<td><strong>' + esc(p.label || p.key) + '</strong>' + (isAct ? ' <span class="v3ggf-pill green">' + esc(tr('v3.forma.models.activePreset', 'active')) + '</span>' : '') + '<div class="v3ggf-sub"><code>' + esc(p.key || '') + '</code> ' + actBtns + '</div></td>' +
          nodeCells +
          helperCells +
        '</tr>';
      }).join('');

      var customEditorHtml = formaUi.customEditorOpen ? (
        '<div class="forma-custom-editor" id="v3f-custom-editor">' +
          '<strong>' + esc(tr('v3.forma.models.customTitle', 'Custom preset editor')) + ' (' + esc(curEng) + ')</strong>' +
          '<div class="forma-custom-grid">' +
            NODE_COLS.map(function (nid) {
              var val = customNodesMap[nid] || '';
              return '<label class="forma-custom-field"><span><strong>' + esc(nid) + '</strong></span>' +
                '<input type="text" data-custom-node="' + esc(nid) + '" value="' + esc(val) + '" placeholder="model name (Effort)"/></label>';
            }).join('') +
          '</div>' +
          '<div class="forma-custom-grid">' +
            HELPER_IDS.map(function (hid) {
              var val = customHelpersMap[hid] || '';
              return '<label class="forma-custom-field"><span>' + esc(hid) + '</span>' +
                '<input type="text" data-custom-helper="' + esc(hid) + '" value="' + esc(val) + '" placeholder="helper model"/></label>';
            }).join('') +
          '</div>' +
          '<div style="display:flex;gap:8px;align-items:center;margin-top:6px;">' +
            '<button type="button" class="v3ggf-btn active" id="v3f-custom-save">' + esc(tr('v3.forma.models.btnSave', 'Save')) + '</button>' +
            '<button type="button" class="v3ggf-btn" id="v3f-custom-cancel">' + esc(tr('v3.forma.models.btnCancel', 'Cancel')) + '</button>' +
          '</div>' +
        '</div>'
      ) : '';

      var helperRows = helpersList.map(function (h) {
        var desc = isRuLang ? (h.descriptionRu || h.description || '-') : (h.description || h.descriptionRu || '-');
        return '<tr>' +
          '<td><strong>' + esc(h.id || '-') + '</strong></td>' +
          '<td>' + esc(desc) + '</td>' +
          '<td><code>' + esc(h.model || h.primary || '-') + '</code></td>' +
          '<td><code>' + esc(h.analogue || '-') + '</code></td>' +
          '<td><code>' + esc(h.fallback || '-') + '</code></td>' +
        '</tr>';
      }).join('');

      var helperHeaders = HELPER_IDS.map(function (hid, idx) {
        var h = helperMetaById[hid] || {};
        var desc = isRuLang ? (h.descriptionRu || h.description || '') : (h.description || h.descriptionRu || '');
        var sepStyle = idx === 0 ? ' style="border-left:2px solid var(--line,#d8ccb5);"' : '';
        return '<th' + sepStyle + ' title="' + esc(desc) + '">' + esc(hid) + '</th>';
      }).join('');

      activePresetHtml =
        '<div class="v3ggf-panel">' +
          '<div class="v3ggf-panel-head">' +
            '<h3>' + esc(tr('v3.forma.models.presetsTitle', 'Active modes (5 separate nodes)')) + ' + ' + esc(tr('v3.forma.models.helpersTitle', 'Helpers (5 service roles)')) + '</h3>' +
            '<span class="v3ggf-pill blue">' + esc(curEng + ' \u00b7 ' + curPresetKey) + '</span>' +
          '</div>' +
          harnessPillsHtml +
          '<div class="v3ggf-table-wrap"><table class="v3ggf-table">' +
            '<thead><tr>' +
              '<th>' + esc(tr('v3.forma.models.colMode', 'Mode')) + '</th>' +
              '<th>Intent</th><th>Spec</th><th>Kit</th><th>Run</th><th>Core</th>' +
              helperHeaders +
            '</tr></thead>' +
            '<tbody>' + presetRows + '</tbody>' +
          '</table></div>' +
          customEditorHtml +
          (helpersList.length ? (
            '<details class="v3ggf-details" style="margin-top:4px;">' +
              '<summary>' + esc(tr('v3.forma.models.helpersTitle', 'Helpers (5 service roles)')) + ' \u00b7 ' + esc(tr('v3.forma.models.colDescription', 'Description')) + ' / ' + esc(tr('v3.forma.models.colAnalogue', 'Analogue')) + ' / ' + esc(tr('v3.forma.models.colFallback', 'Fallback')) + '</summary>' +
              '<div class="v3ggf-table-wrap" style="margin-top:6px;"><table class="v3ggf-table">' +
                '<thead><tr>' +
                  '<th>' + esc(tr('v3.forma.models.colHelper', 'Helper')) + '</th>' +
                  '<th>' + esc(tr('v3.forma.models.colDescription', 'Description')) + '</th>' +
                  '<th>' + esc(tr('v3.forma.models.colPrimary', 'Primary')) + '</th>' +
                  '<th>' + esc(tr('v3.forma.models.colAnalogue', 'Analogue')) + '</th>' +
                  '<th>' + esc(tr('v3.forma.models.colFallback', 'Fallback')) + '</th>' +
                '</tr></thead>' +
                '<tbody>' + helperRows + '</tbody>' +
              '</table></div>' +
            '</details>'
          ) : '') +
        '</div>';
    }

    return (
      '<div class="v3ggf-kpis">' +
        '<button type="button" class="v3ggf-kpi clickable' + (formaUi.modelFilter === 'all' ? ' on' : '') + '" data-mod-flt="all"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.models.kpiAll', 'Total models')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(all.length)) + '</span></button>' +
        '<button type="button" class="v3ggf-kpi clickable green' + (formaUi.modelFilter === 'ready' ? ' on' : '') + '" data-mod-flt="ready"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.models.kpiReady', 'Ready')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(readyCnt)) + '</span></button>' +
        '<button type="button" class="v3ggf-kpi clickable blue' + (formaUi.modelFilter === 'bridge' ? ' on' : '') + '" data-mod-flt="bridge"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.models.kpiBridge', 'API bridges')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(bridgeCnt)) + '</span></button>' +
        '<div class="v3ggf-kpi amber"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.models.kpiHarnesses', 'Harnesses')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(harnesses.length)) + '</span></div>' +
      '</div>' +
      '<div class="v3ggf-note">' + esc(tr('v3.forma.models.note', 'Tariff rates are factual statistics only, never caps or budgets.')) + '</div>' +
      activePresetHtml +
      (harnesses.length ? '<div class="v3ggf-panel"><div class="v3ggf-panel-head"><h3>' + esc(tr('v3.forma.models.harnessesTitle', 'Configured harnesses')) + '</h3></div><div class="v3ggf-cards">' + harnesses.map(function (h) {
        var hbr = resolveEngineBrand(h.id || h.title);
        return '<div class="v3ggf-card v3br-card" style="' + brandStyleVars(hbr) + '"><div class="v3ggf-panel-head"><span class="v3br-row-name">' + brandIconHtml(hbr, 'v3br-ico-md') + '<strong>' + esc(h.title || h.id) + '</strong></span><span class="v3ggf-pill ' + (h.status === 'active' ? 'green' : '') + '">' + esc(h.status || 'unknown') + '</span></div><div class="v3ggf-sub">' + esc(h.plan || '-') + ' \u00b7 ' + esc((h.modelsReady || 0) + '/' + (h.modelsTotal || 0)) + '</div></div>';
      }).join('') + '</div></div>' : '') +
      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-filters">' +
          '<input type="search" class="v3ggf-input" id="v3f-mod-search" placeholder="' + esc(tr('v3.ggf.common.search', 'Search...')) + '" value="' + esc(formaUi.modelSearch) + '"/>' +
          '<select class="v3ggf-select" id="v3f-mod-prov"><option value="all">' + esc(tr('v3.ggf.common.all', 'All')) + '</option>' + providers.map(function (p) { return '<option value="' + esc(p) + '"' + (formaUi.modelProvider === p ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('') + '</select>' +
          '<button type="button" class="v3ggf-btn' + (formaUi.modelView === 'cards' ? ' active' : '') + '" data-mod-view="cards">' + esc(tr('v3.ggf.common.viewCards', 'Cards')) + '</button>' +
          '<button type="button" class="v3ggf-btn' + (formaUi.modelView === 'table' ? ' active' : '') + '" data-mod-view="table">' + esc(tr('v3.ggf.common.viewTable', 'Table')) + '</button>' +
        '</div>' +
        bodyList +
      '</div>'
    );
  }

  function skillLayerLabel(layer) {
    if (layer === 'project') return tr('v3.forma.skills.layerProject', 'project');
    if (layer === 'harness') return tr('v3.forma.skills.layerHarness', 'harness');
    return tr('v3.forma.skills.layerCore', 'core');
  }

  function skillConsumerLabel(cons) {
    if (cons === 'intent') return tr('v3.forma.skills.consIntent', 'Intent');
    if (cons === 'nodes') return tr('v3.forma.skills.consNodes', 'Nodes');
    if (cons === 'runners') return tr('v3.forma.skills.consRunners', 'Runners (Run)');
    return String(cons || '');
  }

  function renderSkillCard(s) {
    var src = s.source || 'core';
    var pillCls = src === 'core' ? 'green' : (src === 'project' ? 'amber' : 'blue');
    var isShadowed = Boolean(s.shadowedBy);
    var overrides = Array.isArray(s.overrides) ? s.overrides.filter(Boolean) : [];
    var mirrors = Array.isArray(s.mirrors) ? s.mirrors.filter(Boolean) : [];
    var consumers = Array.isArray(s.consumers) ? s.consumers.filter(Boolean) : [];
    var roles = Array.isArray(s.roles) ? s.roles.filter(Boolean) : [];
    var runRolesCnt = roles.filter(function (r) { return r === 'run' || String(r).indexOf('run-') === 0; }).length;

    var headLeft = src === 'harness' && s.harnessOrigin
      ? '<span class="v3ggf-pill blue" title="' + esc(s.harnessOrigin) + '">' + esc(s.harnessOrigin) + '</span>'
      : '<span class="v3ggf-pill ' + pillCls + '">' + esc(skillLayerLabel(src)) + '</span>';

    var rolePillTxt = src === 'project' && runRolesCnt > 0
      ? (fmtNum(runRolesCnt) + ' run / ' + fmtNum(s.rolesCount || roles.length) + ' ' + tr('v3.forma.skills.roles', 'roles'))
      : (fmtNum(s.rolesCount || roles.length) + ' ' + tr('v3.forma.skills.roles', 'roles'));

    var badges = [];
    if (s.protected) {
      badges.push('<span class="v3ggf-pill green">' + esc(tr('v3.forma.skills.badgeProtected', 'protected')) + '</span>');
    }
    if (overrides.length) {
      var ovNames = overrides.map(skillLayerLabel).join(', ');
      badges.push('<span class="v3ggf-pill accent">' + esc(tr('v3.forma.skills.badgeOverrides', 'overrides {layers}', { layers: ovNames })) + '</span>');
    }
    if (s.adapterOnly) {
      badges.push('<span class="v3ggf-pill bad">' + esc(tr('v3.forma.skills.badgeAdapterOnly', 'adapter-only')) + '</span>');
    }
    if (isShadowed) {
      badges.push('<span class="v3ggf-pill amber">' + esc(tr('v3.forma.skills.badgeShadowedBy', 'shadowed by {layer}', { layer: skillLayerLabel(s.shadowedBy) })) + '</span>');
    }
    if (s.readOnly && src === 'harness') {
      badges.push('<span class="v3ggf-pill">' + esc(tr('v3.forma.skills.badgeReadOnly', 'read-only')) + '</span>');
    }

    var consHtml = consumers.length
      ? consumers.map(function (c) { return '<span class="v3ggf-chip v3sk-chip-cons">' + esc(skillConsumerLabel(c)) + '</span>'; }).join('')
      : '';
    var mirHtml = mirrors.length
      ? mirrors.map(function (m) { return '<span class="v3ggf-chip v3sk-chip-mir">' + esc(m) + '</span>'; }).join('')
      : '';

    return (
      '<button type="button" class="v3ggf-card v3sk-card clickable' + (isShadowed ? ' is-shadowed' : '') + '" data-open-skill="' + esc(s.id || s.name) + '" data-open-skill-src="' + esc(src) + '">' +
        '<div class="v3ggf-panel-head">' + headLeft + '<span class="v3ggf-pill">' + esc(rolePillTxt) + '</span></div>' +
        '<strong>' + esc(s.name || s.id) + '</strong>' +
        (badges.length ? '<div class="v3sk-badges">' + badges.join('') + '</div>' : '') +
        '<div class="v3ggf-sub">' + esc(trimText(s.description || s.path || '-', 120)) + '</div>' +
        ((consHtml || mirHtml) ? '<div class="v3ggf-chips">' + consHtml + mirHtml + '</div>' : '') +
        '<div class="v3ggf-sub"><code>' + esc(s.path || '') + '</code></div>' +
      '</button>'
    );
  }

  function renderFormaSkills(forma) {
    var all = Array.isArray(forma && forma.skills) ? forma.skills.filter(Boolean) : [];
    var policy = (forma && forma.skillsPolicy && typeof forma.skillsPolicy === 'object') ? forma.skillsPolicy : null;
    var coreAll = all.filter(function (s) { return s.source === 'core'; });
    var projAll = all.filter(function (s) { return s.source === 'project'; });
    var harAll = all.filter(function (s) { return s.source === 'harness'; });
    var coreCnt = policy && policy.layers && policy.layers.core && typeof policy.layers.core.count === 'number' ? policy.layers.core.count : coreAll.length;
    var projCnt = policy && policy.layers && policy.layers.project && typeof policy.layers.project.count === 'number' ? policy.layers.project.count : projAll.length;
    var harCnt = policy && policy.layers && policy.layers.harness && typeof policy.layers.harness.count === 'number' ? policy.layers.harness.count : harAll.length;
    var collisionsCnt = policy && typeof policy.overriddenCount === 'number'
      ? policy.overriddenCount
      : all.filter(function (s) { return Boolean(s.shadowedBy); }).length;

    var q = String(formaUi.skillSearch || '').trim().toLowerCase();
    var consFilter = formaUi.skillConsumer || 'all';
    var layerFilter = formaUi.skillFilter || 'all';

    var matchesFilters = function (s) {
      if (consFilter !== 'all') {
        var cList = Array.isArray(s.consumers) ? s.consumers : [];
        if (cList.indexOf(consFilter) === -1) return false;
      }
      if (!q) return true;
      var hay = (
        String(s.name || s.id || '') + ' ' +
        String(s.description || '') + ' ' +
        String(s.path || '') + ' ' +
        String(s.harnessOrigin || '') + ' ' +
        (Array.isArray(s.roles) ? s.roles.join(' ') : '') + ' ' +
        (Array.isArray(s.mirrors) ? s.mirrors.join(' ') : '') + ' ' +
        (Array.isArray(s.consumers) ? s.consumers.join(' ') : '')
      ).toLowerCase();
      return hay.indexOf(q) !== -1;
    };

    var sectionsSpec = [
      {
        id: 'core',
        title: tr('v3.forma.skills.secCore', 'Core (Engine \u00b7 .forma/skills/)'),
        pillCls: 'green',
        items: coreAll.filter(matchesFilters)
      },
      {
        id: 'project',
        title: tr('v3.forma.skills.secProject', 'Project (project/skills/)'),
        pillCls: 'amber',
        items: projAll.filter(matchesFilters)
      },
      {
        id: 'harness',
        title: tr('v3.forma.skills.secHarness', 'Harness (global / IDE \u00b7 read-only)'),
        pillCls: 'blue',
        items: harAll.filter(matchesFilters)
      }
    ];

    var visibleSections = layerFilter === 'all'
      ? sectionsSpec
      : sectionsSpec.filter(function (sec) { return sec.id === layerFilter; });

    var sectionsHtml = visibleSections.map(function (sec) {
      var body = sec.items.length
        ? '<div class="v3ggf-cards">' + sec.items.map(renderSkillCard).join('') + '</div>'
        : '<div class="v3ggf-empty">' + esc(tr('v3.forma.skills.secEmpty', 'No skills in this layer match the current filter.')) + '</div>';
      return (
        '<div class="v3ggf-panel v3sk-section" data-sk-section="' + esc(sec.id) + '">' +
          '<div class="v3sk-section-head">' +
            '<div class="v3sk-section-title"><h3>' + esc(sec.title) + '</h3><span class="v3ggf-pill ' + sec.pillCls + '">' + esc(fmtNum(sec.items.length)) + '</span></div>' +
          '</div>' +
          body +
        '</div>'
      );
    }).join('');

    var consumerButtons = [
      { id: 'all', label: tr('v3.forma.skills.consAll', 'All consumers') },
      { id: 'intent', label: tr('v3.forma.skills.consIntent', 'Intent') },
      { id: 'nodes', label: tr('v3.forma.skills.consNodes', 'Nodes') },
      { id: 'runners', label: tr('v3.forma.skills.consRunners', 'Runners (Run)') }
    ].map(function (cb) {
      return '<button type="button" class="v3ggf-btn' + (consFilter === cb.id ? ' active' : '') + '" data-sk-cons="' + esc(cb.id) + '">' + esc(cb.label) + '</button>';
    }).join('');

    return (
      '<div class="v3sk-policy" data-sk-policy="1">' +
        '<div class="v3sk-policy-top">' +
          '<div class="v3sk-policy-chain"><span>' + esc(tr('v3.forma.skills.precedenceTitle', 'Priority')) + ':</span> ' + esc(tr('v3.forma.skills.precedenceChain', 'Project (project/skills/) \u2192 Core (.forma/skills/) \u2192 Harness (global, read-only)')) + '</div>' +
          (collisionsCnt > 0 ? '<span class="v3ggf-pill amber">' + esc(tr('v3.forma.skills.collisions', '{n} overrides', { n: collisionsCnt })) + '</span>' : '') +
        '</div>' +
        '<div class="v3sk-policy-rule">' + esc(tr('v3.forma.skills.nodeRule', 'Intent sees all 3 layers; service nodes use core by role; Run uses project + core via ## Kit.')) + '</div>' +
      '</div>' +
      '<div class="v3ggf-kpis">' +
        '<button type="button" class="v3ggf-kpi clickable' + (layerFilter === 'all' ? ' on' : '') + '" data-sk-flt="all"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.skills.kpiAll', 'All skills')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(all.length)) + '</span></button>' +
        '<button type="button" class="v3ggf-kpi clickable green' + (layerFilter === 'core' ? ' on' : '') + '" data-sk-flt="core"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.skills.kpiCore', 'Core (.forma)')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(coreCnt)) + '</span></button>' +
        '<button type="button" class="v3ggf-kpi clickable amber' + (layerFilter === 'project' ? ' on' : '') + '" data-sk-flt="project"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.skills.kpiProject', 'Project')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(projCnt)) + '</span></button>' +
        '<button type="button" class="v3ggf-kpi clickable blue' + (layerFilter === 'harness' ? ' on' : '') + '" data-sk-flt="harness"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.skills.kpiHarness', 'Harness (IDE)')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(harCnt)) + '</span></button>' +
      '</div>' +
      '<div class="v3sk-toolbar">' +
        '<div class="v3sk-cons-pills">' + consumerButtons + '</div>' +
        '<input type="search" class="v3ggf-input" id="v3f-sk-search" placeholder="' + esc(tr('v3.ggf.common.search', 'Search...')) + '" value="' + esc(formaUi.skillSearch) + '"/>' +
      '</div>' +
      sectionsHtml
    );
  }

  function buildSkillModalParts(sk, policy) {
    var src = sk.source || 'core';
    var pillCls = src === 'core' ? 'green' : (src === 'project' ? 'amber' : 'blue');
    var overrides = Array.isArray(sk.overrides) ? sk.overrides.filter(Boolean) : [];
    var mirrors = Array.isArray(sk.mirrors) ? sk.mirrors.filter(Boolean) : [];
    var consumers = Array.isArray(sk.consumers) ? sk.consumers.filter(Boolean) : [];
    var roles = Array.isArray(sk.roles) ? sk.roles.filter(Boolean) : [];
    var headings = Array.isArray(sk.headings) ? sk.headings.filter(Boolean) : [];
    var prec = policy && Array.isArray(policy.precedence) && policy.precedence.length
      ? policy.precedence.map(skillLayerLabel).join(' > ')
      : [skillLayerLabel('project'), skillLayerLabel('core'), skillLayerLabel('harness')].join(' > ');
    var shadowPolicy = policy && policy.shadowingPolicy ? String(policy.shadowingPolicy) : 'warn_and_protect_core';

    var headHtml =
      '<strong>' + esc(sk.name || sk.id) + '</strong> ' +
      '<span class="v3ggf-pill ' + pillCls + '">' + esc(skillLayerLabel(src)) + '</span>' +
      (sk.protected ? ' <span class="v3ggf-pill green">' + esc(tr('v3.forma.skills.badgeProtected', 'protected')) + '</span>' : '') +
      (sk.readOnly ? ' <span class="v3ggf-pill">' + esc(tr('v3.forma.skills.badgeReadOnly', 'read-only')) + '</span>' : '');

    var statusBadges = [];
    if (overrides.length) {
      statusBadges.push('<span class="v3ggf-pill accent">' + esc(tr('v3.forma.skills.badgeOverrides', 'overrides {layers}', { layers: overrides.map(skillLayerLabel).join(', ') })) + '</span>');
    }
    if (sk.shadowedBy) {
      statusBadges.push('<span class="v3ggf-pill amber">' + esc(tr('v3.forma.skills.badgeShadowedBy', 'shadowed by {layer}', { layer: skillLayerLabel(sk.shadowedBy) })) + '</span>');
    }
    if (sk.adapterOnly) {
      statusBadges.push('<span class="v3ggf-pill bad">' + esc(tr('v3.forma.skills.badgeAdapterOnly', 'adapter-only')) + '</span>');
    }

    var bodyHtml =
      '<div class="v3sk-modal-meta">' +
        '<div><strong>' + esc(tr('v3.forma.skills.modalLayer', 'Layer & priority')) + ':</strong> ' + esc(skillLayerLabel(src)) + ' &middot; <code>' + esc(prec) + '</code></div>' +
        '<div><strong>' + esc(tr('v3.forma.skills.modalPolicy', 'Policy')) + ':</strong> <code>' + esc(shadowPolicy) + '</code></div>' +
        '<div><strong>' + esc(tr('v3.ggf.common.path', 'Path')) + ':</strong> <code>' + esc(sk.path || '-') + '</code></div>' +
        (sk.harnessOrigin ? '<div><strong>' + esc(tr('v3.forma.skills.modalOrigin', 'Harness origin')) + ':</strong> <code>' + esc(sk.harnessOrigin) + '</code></div>' : '') +
        (statusBadges.length ? '<div class="v3sk-badges">' + statusBadges.join('') + '</div>' : '') +
      '</div>' +
      '<div class="v3ggf-note">' + esc(sk.description || '-') + '</div>' +
      (consumers.length ? '<div><strong>' + esc(tr('v3.forma.skills.modalConsumers', 'Consumers')) + ':</strong> <div class="v3ggf-chips">' + consumers.map(function (c) { return '<span class="v3ggf-chip v3sk-chip-cons">' + esc(skillConsumerLabel(c)) + '</span>'; }).join('') + '</div></div>' : '') +
      (mirrors.length ? '<div><strong>' + esc(tr('v3.forma.skills.mirrors', 'Mirrors')) + ':</strong> <div class="v3ggf-chips">' + mirrors.map(function (m) { return '<span class="v3ggf-chip v3sk-chip-mir">' + esc(m) + '</span>'; }).join('') + '</div></div>' : '') +
      (roles.length ? '<div><strong>' + esc(tr('v3.forma.skills.modalRoles', 'Bound roles')) + ':</strong> <div class="v3ggf-chips">' + roles.map(function (r) { return '<span class="v3ggf-chip">' + esc(r) + '</span>'; }).join('') + '</div></div>' : '') +
      (headings.length ? '<div><strong>' + esc(tr('v3.forma.skills.headings', 'Sections')) + ':</strong> <div class="v3ggf-chips">' + headings.map(function (h) { return '<span class="v3ggf-chip">' + esc(h) + '</span>'; }).join('') + '</div></div>' : '') +
      (sk.excerpt ? '<div><strong>' + esc(tr('v3.forma.skills.excerpt', 'Excerpt')) + ':</strong><pre class="v3ggf-pre">' + esc(sk.excerpt) + '</pre></div>' : '');

    return { headHtml: headHtml, bodyHtml: bodyHtml };
  }

  function openSkillModal(sk, policy) {
    if (!sk) return;
    var parts = buildSkillModalParts(sk, policy);
    openModal(parts.headHtml, parts.bodyHtml);
  }

  function renderFormaConnectors(forma) {
    var all = Array.isArray(forma.connectors) ? forma.connectors.filter(Boolean) : [];
    var mcpCnt = all.filter(function (c) { return c.kind === 'mcp'; }).length;
    var apiCnt = all.filter(function (c) { return c.kind === 'api'; }).length;
    var plgCnt = all.filter(function (c) { return c.kind === 'plugin'; }).length;
    var q = formaUi.mcpSearch.trim().toLowerCase();

    var filtered = all.filter(function (c) {
      if (formaUi.mcpFilter !== 'all' && c.kind !== formaUi.mcpFilter) return false;
      if (!q) return true;
      var hay = (String(c.name || '') + ' ' + String(c.protocol || '') + ' ' + String(c.description || '') + ' ' + String(c.path || '')).toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    return (
      '<div class="v3ggf-note">' + esc(tr('v3.forma.mcp.secretNotice', 'Prohibition 15: secret values are never read or displayed.')) + '</div>' +
      '<div class="v3ggf-kpis">' +
        '<button type="button" class="v3ggf-kpi clickable' + (formaUi.mcpFilter === 'all' ? ' on' : '') + '" data-mcp-flt="all"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.mcp.kpiAll', 'All connectors')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(all.length)) + '</span></button>' +
        '<button type="button" class="v3ggf-kpi clickable blue' + (formaUi.mcpFilter === 'mcp' ? ' on' : '') + '" data-mcp-flt="mcp"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.mcp.kpiMcp', 'MCP servers')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(mcpCnt)) + '</span></button>' +
        '<button type="button" class="v3ggf-kpi clickable amber' + (formaUi.mcpFilter === 'api' ? ' on' : '') + '" data-mcp-flt="api"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.mcp.kpiApi', 'API bridges')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(apiCnt)) + '</span></button>' +
        '<button type="button" class="v3ggf-kpi clickable green' + (formaUi.mcpFilter === 'plugin' ? ' on' : '') + '" data-mcp-flt="plugin"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.mcp.kpiPlugin', 'Plugins')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(plgCnt)) + '</span></button>' +
      '</div>' +
      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-filters"><input type="search" class="v3ggf-input" id="v3f-mcp-search" placeholder="' + esc(tr('v3.ggf.common.search', 'Search...')) + '" value="' + esc(formaUi.mcpSearch) + '"/></div>' +
        (filtered.length ? '<div class="v3ggf-cards">' + filtered.map(function (c) {
          var envPills = (Array.isArray(c.envKeys) ? c.envKeys : []).map(function (ek) {
            var nm = typeof ek === 'string' ? ek : ek.name;
            var isSet = typeof ek === 'object' ? Boolean(ek.set) : false;
            return '<span class="v3ggf-pill ' + (isSet ? 'green' : 'bad') + '">' + esc(nm) + ': ' + esc(isSet ? tr('v3.forma.mcp.envSet', 'SET') : tr('v3.forma.mcp.envMissing', 'MISSING')) + '</span>';
          }).join('');
          return (
            '<button type="button" class="v3ggf-card clickable" data-open-conn="' + esc(c.id) + '">' +
              '<div class="v3ggf-panel-head"><span class="v3ggf-pill blue">' + esc((c.kind || 'mcp').toUpperCase()) + '</span><span class="v3ggf-pill ' + (c.status === 'active' ? 'green' : '') + '">' + esc(c.status || 'configured') + '</span></div>' +
              '<strong>' + esc(c.name || c.id) + '</strong>' +
              '<div class="v3ggf-sub">' + esc(trimText(c.description || '-', 120)) + '</div>' +
              (envPills ? '<div class="v3ggf-filters">' + envPills + '</div>' : '') +
              '<div class="v3ggf-sub"><code>' + esc(c.path || '') + '</code></div>' +
            '</button>'
          );
        }).join('') + '</div>' : '<div class="v3ggf-empty">' + esc(tr('v3.ggf.common.empty', 'No connectors match.')) + '</div>') +
      '</div>'
    );
  }

  function renderFormaScripts(forma) {
    var scripts = Array.isArray(forma.scripts) ? forma.scripts.filter(Boolean) : [];
    var protoCnt = scripts.filter(function (s) { return s.kind === 'protocol'; }).length;
    var boardCnt = scripts.filter(function (s) { return s.kind === 'board' || s.kind === 'sync'; }).length;
    var q = formaUi.scriptSearch.trim().toLowerCase();

    var filtered = scripts.filter(function (it) {
      if (formaUi.scriptFilter === 'protocol' && it.kind !== 'protocol') return false;
      if (formaUi.scriptFilter === 'board' && it.kind !== 'board' && it.kind !== 'sync') return false;
      if (!q) return true;
      var hay = (String(it.name || '') + ' ' + String(it.command || '') + ' ' + String(it.trigger || '') + ' ' + String(it.description || '') + ' ' + String(it.path || '')).toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    return (
      '<div class="v3ggf-kpis">' +
        '<button type="button" class="v3ggf-kpi clickable' + (formaUi.scriptFilter === 'all' ? ' on' : '') + '" data-sc-flt="all"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.scripts.kpiAll', 'All scripts')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(scripts.length)) + '</span></button>' +
        '<button type="button" class="v3ggf-kpi clickable blue' + (formaUi.scriptFilter === 'protocol' ? ' on' : '') + '" data-sc-flt="protocol"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.scripts.kpiProtocol', 'Protocol CLI')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(protoCnt)) + '</span></button>' +
        '<button type="button" class="v3ggf-kpi clickable green' + (formaUi.scriptFilter === 'board' ? ' on' : '') + '" data-sc-flt="board"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.scripts.kpiBoard', 'Board & sync')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(boardCnt)) + '</span></button>' +
      '</div>' +
      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-filters"><input type="search" class="v3ggf-input" id="v3f-sc-search" placeholder="' + esc(tr('v3.ggf.common.search', 'Search...')) + '" value="' + esc(formaUi.scriptSearch) + '"/></div>' +
        (filtered.length ? '<div class="v3ggf-cards">' + filtered.map(function (it) {
          var cmd = it.command || ('node ' + (it.path || it.name));
          return (
            '<div class="v3ggf-card">' +
              '<div class="v3ggf-panel-head"><span class="v3ggf-pill blue" title="' + esc(it.trigger || it.kind || 'CLI') + '">' + esc(it.trigger || it.kind || 'CLI') + '</span><button type="button" class="v3ggf-btn" data-open-script="' + esc(it.id) + '">' + esc(tr('v3.ggf.common.details', 'Details')) + '</button></div>' +
              '<strong>' + esc(it.name || it.id) + '</strong>' +
              '<div class="v3ggf-sub">' + esc(trimText(it.description || it.path || '-', 110)) + '</div>' +
              '<div class="v3ggf-cmd"><code>' + esc(cmd) + '</code><button type="button" class="v3ggf-btn" data-copy-cmd="' + esc(cmd) + '">' + esc(tr('v3.ggf.common.copy', 'Copy')) + '</button></div>' +
            '</div>'
          );
        }).join('') + '</div>' : '<div class="v3ggf-empty">' + esc(tr('v3.ggf.common.empty', 'No scripts match.')) + '</div>') +
      '</div>'
    );
  }

  function renderFormaHooks(forma) {
    var hooks = Array.isArray(forma.hooks) ? forma.hooks.filter(Boolean) : [];
    var wiredCnt = hooks.filter(function (h) { return !!h.wired; }).length;
    var engMap = {};
    hooks.forEach(function (h) {
      var e = String(h.engine || 'protocol');
      engMap[e] = (engMap[e] || 0) + 1;
    });
    var engines = Object.keys(engMap).sort(function (a, b) { return engMap[b] - engMap[a]; });
    var q = formaUi.hookSearch.trim().toLowerCase();

    var filtered = hooks.filter(function (it) {
      if (formaUi.hookFilter === 'wired' && !it.wired) return false;
      if (formaUi.hookFilter !== 'all' && formaUi.hookFilter !== 'wired' && String(it.engine || 'protocol') !== formaUi.hookFilter) return false;
      if (!q) return true;
      var hay = (String(it.name || '') + ' ' + String(it.engine || '') + ' ' + String(it.trigger || '') + ' ' + String(it.description || '') + ' ' + String(it.path || '')).toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    return (
      '<div class="v3ggf-kpis">' +
        '<button type="button" class="v3ggf-kpi clickable' + (formaUi.hookFilter === 'all' ? ' on' : '') + '" data-hk-flt="all"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.hooks.kpiAll', 'All hooks')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(hooks.length)) + '</span></button>' +
        '<button type="button" class="v3ggf-kpi clickable green' + (formaUi.hookFilter === 'wired' ? ' on' : '') + '" data-hk-flt="wired"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.hooks.kpiWired', 'Active (wired)')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(wiredCnt)) + '</span></button>' +
        engines.slice(0, 4).map(function (e) {
          return '<button type="button" class="v3ggf-kpi clickable amber' + (formaUi.hookFilter === e ? ' on' : '') + '" data-hk-flt="' + esc(e) + '"><span class="v3ggf-kpi-l">' + esc(e) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(engMap[e])) + '</span></button>';
        }).join('') +
      '</div>' +
      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-filters"><input type="search" class="v3ggf-input" id="v3f-hk-search" placeholder="' + esc(tr('v3.ggf.common.search', 'Search...')) + '" value="' + esc(formaUi.hookSearch) + '"/></div>' +
        (filtered.length ? '<div class="v3ggf-cards">' + filtered.map(function (it) {
          return (
            '<div class="v3ggf-card">' +
              '<div class="v3ggf-panel-head"><span class="v3ggf-pill amber" title="' + esc(it.trigger || 'hook') + '">' + esc(it.trigger || 'hook') + '</span><button type="button" class="v3ggf-btn" data-open-script="' + esc(it.id) + '">' + esc(tr('v3.ggf.common.details', 'Details')) + '</button></div>' +
              '<strong>' + esc(it.name || it.id) + '</strong>' +
              '<div class="v3ggf-sub">' + esc(trimText(it.description || it.path || '-', 120)) + '</div>' +
              '<div class="v3ggf-chips">' +
                '<span class="v3ggf-chip">' + esc(it.engine || 'protocol') + '</span>' +
                (it.wired ? '<span class="v3ggf-pill green">wired</span>' : '') +
                '<span class="v3ggf-chip" title="' + esc(it.path || '') + '">' + esc(trimText(it.path || '-', 34)) + '</span>' +
              '</div>' +
            '</div>'
          );
        }).join('') + '</div>' : '<div class="v3ggf-empty">' + esc(tr('v3.forma.hooks.empty', 'No hooks match.')) + '</div>') +
      '</div>'
    );
  }

  var GUARD_MATRIX_FUNCS = [
    { id: 'deletion', match: /delete|destructive/i },
    { id: 'write-law', match: /write-bound|write-law|run-bound|forma-hook/i },
    { id: 'write-cards', match: /cards|subagent-card|write-bound|forma-hook/i },
    { id: 'run-boundaries', match: /run-bound|subagent|route-transition|core-cycle|forma-hook/i },
    { id: 'kit-scope', match: /kit-scope|write-bound|triggers|forma-hook/i },
    { id: 'credentials', match: /credential|write-safety|forma-hook/i },
    { id: 'clean-zone', match: /clean-zone|write-safety|sync-engines|forma-hook/i }
  ];

  function buildGuardMatrixRows(forma, st) {
    if (forma.guardMatrix && forma.guardMatrix.engines && typeof forma.guardMatrix.engines === 'object') {
      var fnList = Array.isArray(forma.guardMatrix.functions) && forma.guardMatrix.functions.length
        ? forma.guardMatrix.functions.map(function (f) { return f.id; })
        : GUARD_MATRIX_FUNCS.map(function (f) { return f.id; });
      return {
        funcs: fnList,
        rows: Object.keys(forma.guardMatrix.engines).map(function (eng) {
          var eObj = forma.guardMatrix.engines[eng] || {};
          var cells = {};
          for (var i = 0; i < fnList.length; i += 1) {
            var fid = fnList[i];
            var cell = eObj.cells && eObj.cells[fid];
            cells[fid] = {
              state: (cell && cell.state) || (eObj.state === 'dormant' ? 'dormant' : 'absent'),
              evidence: (cell && Array.isArray(cell.evidence)) ? cell.evidence.join(', ') : ''
            };
          }
          return { engine: eng, state: eObj.state || 'active', cells: cells };
        })
      };
    }

    var hooks = Array.isArray(forma.hooks) ? forma.hooks : [];
    var adapters = (st && st.project && Array.isArray(st.project.adapters)) ? st.project.adapters : [];
    var rules = (forma.law && Array.isArray(forma.law.engineRules)) ? forma.law.engineRules : [];
    var hooksByEng = Object.create(null);
    for (var hi = 0; hi < hooks.length; hi += 1) {
      var h = hooks[hi];
      if (!h || !h.engine) continue;
      var ek = String(h.engine).toLowerCase();
      if (!hooksByEng[ek]) hooksByEng[ek] = [];
      hooksByEng[ek].push(h);
    }

    var engOrder = [];
    var seen = Object.create(null);
    var engMeta = Object.create(null);
    for (var ai = 0; ai < adapters.length; ai += 1) {
      var a = adapters[ai];
      if (!a || !a.id) continue;
      var ak = String(a.id).toLowerCase();
      if (!seen[ak]) { seen[ak] = true; engOrder.push(ak); }
      engMeta[ak] = { status: String(a.status || 'active').toLowerCase(), zone: a.zone || '' };
    }
    Object.keys(hooksByEng).forEach(function (ek) {
      if (!seen[ek]) { seen[ek] = true; engOrder.push(ek); engMeta[ek] = { status: 'active', zone: '' }; }
    });

    var rows = engOrder.map(function (ek) {
      var meta = engMeta[ek] || { status: 'active' };
      var isDormant = meta.status === 'dormant';
      var engHooks = hooksByEng[ek] || [];
      var hasRule = rules.some(function (r) { return String(r.file || '').toLowerCase().indexOf(ek) !== -1; });
      var cells = {};
      for (var fi = 0; fi < GUARD_MATRIX_FUNCS.length; fi += 1) {
        var fn = GUARD_MATRIX_FUNCS[fi];
        var matched = engHooks.filter(function (h) {
          return fn.match.test(String(h.name || '') + ' ' + String(h.path || ''));
        });
        if (matched.length) {
          cells[fn.id] = {
            state: 'platform',
            evidence: matched.map(function (x) { return x.path || x.name; }).join(', ')
          };
        } else if (isDormant) {
          cells[fn.id] = { state: 'dormant', evidence: '' };
        } else if (hasRule) {
          cells[fn.id] = { state: 'discipline', evidence: 'engine-8.md' };
        } else {
          cells[fn.id] = { state: 'absent', evidence: '' };
        }
      }
      return { engine: ek, state: meta.status, cells: cells };
    });

    return {
      funcs: GUARD_MATRIX_FUNCS.map(function (f) { return f.id; }),
      rows: rows
    };
  }

  function renderFormaGuards(forma, st) {
    var guards = Array.isArray(forma.guards) ? forma.guards.filter(Boolean) : [];
    var law = forma.law || {};
    var hard = Array.isArray(law.hardGuards) ? law.hardGuards : [];
    var checks = Array.isArray(law.boardChecks) ? law.boardChecks : [];
    var ge = forma.guardEvents || {};
    var evTotal = Number(ge.total || 0);
    var passCnt = Number(ge.passCount != null ? ge.passCount : ((ge.byAction && ge.byAction.pass) || 0));
    var blockCnt = Number(ge.blockCount != null ? ge.blockCount : ((ge.byAction && ge.byAction.block) || 0));
    var warnCnt = Number(ge.warnCount != null ? ge.warnCount : ((ge.byAction && ge.byAction.warn) || 0));
    var blockRate = ge.blockRatePct != null
      ? Number(ge.blockRatePct)
      : (evTotal > 0 ? Math.round((blockCnt / evTotal) * 1000) / 10 : 0);
    var passPct = evTotal > 0 ? Math.round((passCnt / evTotal) * 100) : 0;
    var blockPct = evTotal > 0 ? Math.round((blockCnt / evTotal) * 100) : 0;
    var warnPct = Math.max(0, 100 - passPct - blockPct);

    // 1. Guard Matrix by Engine
    var matrix = buildGuardMatrixRows(forma, st);
    var cellPill = function (stVal, evTitle) {
      var cls = stVal === 'platform' ? 'green' : (stVal === 'ready' ? 'blue' : (stVal === 'discipline' ? 'amber' : ''));
      return '<span class="v3ggf-pill ' + cls + '" title="' + esc(evTitle || stVal) + '">' + esc(stVal) + '</span>';
    };
    var matrixHtml = matrix.rows.length
      ? '<div style="overflow-x:auto"><table class="v3ggf-tbl" style="width:100%;border-collapse:collapse;font-size:12px">' +
          '<thead><tr><th style="text-align:left;padding:6px 8px">' + esc(tr('v3.forma.guards.colEngine', 'Engine')) + '</th>' +
          matrix.funcs.map(function (f) { return '<th style="text-align:center;padding:6px 6px">' + esc(f) + '</th>'; }).join('') +
          '</tr></thead><tbody>' +
          matrix.rows.map(function (row) {
            return '<tr style="border-top:1px solid rgba(36,32,25,0.1)">' +
              '<td style="padding:6px 8px"><strong>' + esc(row.engine) + '</strong> <span class="v3ggf-sub">(' + esc(row.state) + ')</span></td>' +
              matrix.funcs.map(function (f) {
                var c = row.cells[f] || { state: 'absent', evidence: '' };
                return '<td style="text-align:center;padding:6px 6px">' + cellPill(c.state, c.evidence) + '</td>';
              }).join('') +
            '</tr>';
          }).join('') +
        '</tbody></table></div>'
      : '<div class="v3ggf-empty">-</div>';

    // 2. Guard activity: action split bar + byEngine breakdown
    var byEng = ge.byEngine || {};
    var engEntries = Object.keys(byEng).map(function (k) { return [k, Number(byEng[k] || 0)]; }).sort(function (a, b) { return b[1] - a[1]; });
    var maxEng = engEntries.length ? Math.max(1, engEntries[0][1]) : 1;
    var engBarsHtml = engEntries.length
      ? engEntries.map(function (e) {
        var w = Math.max(4, Math.round((e[1] / maxEng) * 100));
        return '<div style="margin-bottom:6px">' +
          '<div style="display:flex;justify-content:space-between;font-size:12px"><strong>' + esc(e[0]) + '</strong><span class="mono">' + esc(fmtNum(e[1])) + '</span></div>' +
          '<div style="height:8px;border-radius:4px;background:#ece3d1;overflow:hidden"><i style="display:block;height:100%;width:' + w + '%;background:#30485c"></i></div>' +
        '</div>';
      }).join('')
      : '<div class="v3ggf-empty">-</div>';

    // 3. Prohibition N -> Guard -> Events mapping
    var prohList = Array.isArray(law.prohibitions) && law.prohibitions.length ? law.prohibitions : CANON_PROHIBITIONS;
    var byGuardMap = ge.byGuard || {};
    var guardEventsLookup = Object.create(null);
    Object.keys(byGuardMap).forEach(function (gk) { guardEventsLookup[gk.toLowerCase()] = Number(byGuardMap[gk] || 0); });
    guards.forEach(function (g) {
      if (g && g.id) guardEventsLookup[String(g.id).toLowerCase()] = Math.max(guardEventsLookup[String(g.id).toLowerCase()] || 0, Number(g.events || 0));
    });

    var prohRowsHtml = prohList.map(function (p) {
      var pNum = p.n != null ? p.n : p.num;
      var pText = String(p.text || p.title || '');
      var matches = [];
      var re = /`([a-z0-9._-]+\.(?:cjs|sh|js))`/gi;
      var m;
      while ((m = re.exec(pText)) !== null) {
        if (matches.indexOf(m[1]) === -1) matches.push(m[1]);
      }
      var evSum = 0;
      matches.forEach(function (fn) {
        var stem = fn.replace(/\.(?:cjs|sh|js)$/i, '').toLowerCase();
        if (guardEventsLookup[stem]) evSum += guardEventsLookup[stem];
      });
      var guardsCell = matches.length
        ? matches.map(function (fn) { return '<code>' + esc(fn) + '</code>'; }).join(' ')
        : '<span class="v3ggf-pill">' + esc(tr('v3.forma.guards.disciplineOnly', 'discipline')) + '</span>';
      var stPill = evSum > 0
        ? '<span class="v3ggf-pill amber">' + esc(fmtNum(evSum)) + ' ' + esc(tr('v3.forma.guards.events', 'events')) + '</span>'
        : (matches.length ? '<span class="v3ggf-pill green">wired</span>' : '<span class="v3ggf-pill">' + esc(tr('v3.forma.guards.disciplineOnly', 'discipline')) + '</span>');
      return '<tr style="border-top:1px solid rgba(36,32,25,0.08)">' +
        '<td style="padding:6px 8px;white-space:nowrap"><strong>#' + esc(pNum) + '</strong></td>' +
        '<td style="padding:6px 8px">' + esc(trimText(pText.replace(/`[^`]+`/g, '').replace(/\(\s*\)/g, '').trim(), 110)) + '</td>' +
        '<td style="padding:6px 8px">' + guardsCell + '</td>' +
        '<td style="padding:6px 8px;text-align:right;font-family:IBM Plex Mono,monospace">' + esc(fmtNum(evSum)) + '</td>' +
        '<td style="padding:6px 8px;text-align:center">' + stPill + '</td>' +
      '</tr>';
    }).join('');

    return (
      '<div class="v3ggf-kpis">' +
        '<div class="v3ggf-kpi blue"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.guards.kpiTotal', 'Guard rules')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(guards.length)) + '</span></div>' +
        '<div class="v3ggf-kpi accent"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.guards.kpiHard', 'Hard guards')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(hard.length)) + '</span></div>' +
        '<div class="v3ggf-kpi green"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.guards.pass', 'Pass')) + '</span><span class="v3ggf-kpi-v">' + esc(fmtNum(passCnt)) + '</span></div>' +
        '<div class="v3ggf-kpi amber"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.guards.block', 'Block')) + ' (' + blockRate + '%)</span><span class="v3ggf-kpi-v">' + esc(fmtNum(blockCnt)) + '</span></div>' +
      '</div>' +

      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-panel-head"><div><h3>' + esc(tr('v3.forma.guards.matrixTitle', 'Guard Matrix by Engine')) + '</h3><div class="v3ggf-sub">' + esc(tr('v3.forma.guards.matrixSub', 'Platform hooks vs discipline rules across workspace engines.')) + '</div></div><span class="v3ggf-pill blue">' + esc(fmtNum(matrix.rows.length)) + ' \u00d7 ' + esc(fmtNum(matrix.funcs.length)) + '</span></div>' +
        matrixHtml +
      '</div>' +

      '<div class="v3ggf-grid-2">' +
        '<div class="v3ggf-panel">' +
          '<div class="v3ggf-panel-head"><div><h3>' + esc(tr('v3.forma.guards.activityTitle', 'Guard Activity & Action Split')) + '</h3><div class="v3ggf-sub">' + esc(tr('v3.forma.guards.activitySub', 'Live pass / block / warn counters and engine distribution.')) + '</div></div><span class="v3ggf-pill amber">' + esc(tr('v3.forma.guards.blockRate', 'Block rate')) + ': ' + blockRate + '%</span></div>' +
          '<div style="display:flex;height:14px;border-radius:7px;overflow:hidden;background:#ece3d1;margin:8px 0">' +
            (passPct > 0 ? '<i style="width:' + passPct + '%;background:#2f8f54" title="pass ' + passCnt + '"></i>' : '') +
            (blockPct > 0 ? '<i style="width:' + blockPct + '%;background:#c93c37" title="block ' + blockCnt + '"></i>' : '') +
            (warnPct > 0 ? '<i style="width:' + warnPct + '%;background:#d4762a" title="warn ' + warnCnt + '"></i>' : '') +
          '</div>' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap;font-size:12px;margin-bottom:10px">' +
            '<span class="v3ggf-pill green">' + esc(tr('v3.forma.guards.pass', 'Pass')) + ': ' + esc(fmtNum(passCnt)) + '</span>' +
            '<span class="v3ggf-pill amber">' + esc(tr('v3.forma.guards.block', 'Block')) + ': ' + esc(fmtNum(blockCnt)) + '</span>' +
            '<span class="v3ggf-pill">' + esc(tr('v3.forma.guards.warn', 'Warn')) + ': ' + esc(fmtNum(warnCnt)) + '</span>' +
          '</div>' +
          '<div class="v3ggf-sub" style="margin-bottom:6px;font-weight:600">' + esc(tr('v3.forma.guards.byEngineTitle', 'Events by engine')) + '</div>' +
          engBarsHtml +
        '</div>' +
        '<div class="v3ggf-panel">' +
          '<div class="v3ggf-panel-head"><h3>' + esc(tr('v3.forma.laws.hitsTitle', 'Guard triggers')) + '</h3><span class="v3ggf-pill">' + esc(fmtNum(evTotal)) + ' ' + esc(tr('v3.forma.guards.events', 'events')) + '</span></div>' +
          '<div class="v3ggf-svg-wrap">' + renderGuardHitsSvg(guards) + '</div>' +
        '</div>' +
      '</div>' +

      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-panel-head"><div><h3>' + esc(tr('v3.forma.guards.prohMapTitle', 'Prohibition -> Guard -> Events')) + '</h3><div class="v3ggf-sub">' + esc(tr('v3.forma.guards.prohMapSub', 'Direct binding from the 20 permanent prohibitions to enforcing guards and logged events.')) + '</div></div><span class="v3ggf-pill green">' + esc(fmtNum(prohList.length)) + '</span></div>' +
        '<div style="overflow-x:auto"><table class="v3ggf-tbl" style="width:100%;border-collapse:collapse;font-size:12px">' +
          '<thead><tr><th style="text-align:left;padding:6px 8px">#</th><th style="text-align:left;padding:6px 8px">' + esc(tr('v3.forma.guards.colProh', 'Prohibition')) + '</th><th style="text-align:left;padding:6px 8px">' + esc(tr('v3.forma.guards.colGuards', 'Guard / Check')) + '</th><th style="text-align:right;padding:6px 8px">' + esc(tr('v3.forma.guards.colEvents', 'Events')) + '</th><th style="text-align:center;padding:6px 8px">' + esc(tr('v3.forma.guards.colStatus', 'Status')) + '</th></tr></thead>' +
          '<tbody>' + prohRowsHtml + '</tbody>' +
        '</table></div>' +
      '</div>' +

      '<div class="v3ggf-grid-2">' +
        '<div class="v3ggf-panel"><div class="v3ggf-panel-head"><h3>' + esc(tr('v3.forma.guards.hardTitle', 'Hard guards')) + '</h3></div>' +
          (hard.length ? '<div class="v3ggf-stack">' + hard.map(function (h) {
            return '<div class="v3ggf-tree-node"><div><code>' + esc(h.file) + '</code><div class="v3ggf-sub">' + esc(h.summary || '') + '</div></div></div>';
          }).join('') + '</div>' : '<div class="v3ggf-empty">-</div>') +
        '</div>' +
        '<div class="v3ggf-panel"><div class="v3ggf-panel-head"><h3>' + esc(tr('v3.forma.guards.checksTitle', 'Board checks')) + '</h3></div>' +
          (checks.length ? '<div class="v3ggf-stack">' + checks.map(function (c) {
            return '<div class="v3ggf-tree-node"><div><strong>' + esc(c.id) + '</strong><div class="v3ggf-sub">' + esc(c.summary || c.file) + '</div></div></div>';
          }).join('') + '</div>' : '<div class="v3ggf-empty">-</div>') +
        '</div>' +
      '</div>'
    );
  }

  function renderFormaEngines(forma) {
    var list = Array.isArray(forma.engineLaws) ? forma.engineLaws.filter(Boolean) : [];
    var activeCnt = list.filter(function (e) { return !e.dormant; }).length;
    var dormantCnt = list.filter(function (e) { return Boolean(e.dormant); }).length;
    var sec8Cnt = list.filter(function (e) { return Boolean(e.sec8Exists); }).length;
    var presentLbl = tr('v3.forma.engines.present', 'present');
    var absentLbl = tr('v3.forma.engines.absent', 'absent');

    var cardsHtml = list.length
      ? '<div class="v3ggf-cards">' + list.map(function (eng) {
          var isDormant = Boolean(eng.dormant);
          var statusCls = isDormant ? 'amber' : 'green';
          var statusLbl = isDormant
            ? tr('v3.forma.laws.sec8Dormant', 'dormant')
            : tr('v3.forma.laws.sec8Active', 'active');
          var sec8Text = eng.sec8Exists
            ? tr('v3.forma.laws.sec8Lines', '{n} lines', { n: eng.lines || 0 })
            : absentLbl;
          var hooksText = String(Number(eng.wiredHooksCount || 0)) + ' / ' + String(Number(eng.hooksCount || 0));
          var ebr = resolveEngineBrand(eng.id || eng.label);
          return '<div class="v3ggf-card v3br-card" style="' + brandStyleVars(ebr) + '">' +
            '<div class="v3ggf-panel-head">' +
              '<div class="v3br-head">' +
                brandIconHtml(ebr, 'v3br-ico-lg') +
                '<div class="v3br-title-col"><strong>' + esc(eng.label || eng.id) + '</strong><span class="v3br-fam">' + esc(eng.id || '-') + '</span></div>' +
              '</div>' +
              '<span class="v3ggf-pill ' + statusCls + '">' + esc(statusLbl) + '</span>' +
            '</div>' +
            '<div class="v3ggf-sub">' + esc(tr('v3.forma.engines.zone', 'Zone')) + ': <code>' + esc(eng.zone || '-') + '</code></div>' +
            '<div class="v3ggf-chips">' +
              '<span class="v3ggf-pill ' + (eng.hasAdapter ? 'green' : 'bad') + '">' + esc(tr('v3.forma.engines.adapter', 'Adapter')) + ': ' + esc(eng.hasAdapter ? presentLbl : absentLbl) + '</span>' +
              '<span class="v3ggf-pill ' + (eng.sec8Exists ? 'blue' : 'bad') + '">' + esc(tr('v3.forma.engines.sec8', '\u00a78 law')) + ': ' + esc(sec8Text) + '</span>' +
              '<span class="v3ggf-pill">' + esc(tr('v3.forma.engines.nodeModels', 'Node models')) + ': ' + esc(Number(eng.nodeModelsCount || 0)) + '</span>' +
              '<span class="v3ggf-pill">' + esc(tr('v3.forma.engines.hooks', 'Hooks (wired/total)')) + ': ' + esc(hooksText) + '</span>' +
              '<span class="v3ggf-pill ' + (eng.hasVerifyProfile ? 'green' : '') + '">' + esc(tr('v3.forma.engines.verifyProfile', 'Verify profile')) + ': ' + esc(eng.hasVerifyProfile ? presentLbl : absentLbl) + '</span>' +
            '</div>' +
            (eng.sec8Path ? '<div class="v3ggf-sub"><code>' + esc(eng.sec8Path) + '</code></div>' : '') +
            '<div class="v3ggf-sub" style="color:var(--ink,#242019);">' + esc(eng.summary || '-') + '</div>' +
            (eng.sec8Exists && eng.content
              ? '<div class="v3ggf-panel-head" style="margin-top:auto;"><span></span><button type="button" class="v3ggf-btn" data-open-sec8="' + esc(eng.id || eng.zone) + '">' + esc(tr('v3.forma.engines.viewSec8', 'View \u00a78')) + '</button></div>'
              : '') +
          '</div>';
        }).join('') + '</div>'
      : '<div class="v3ggf-empty">' + esc(tr('v3.forma.laws.sec8Empty', 'No installed engine \u00a78 files found in this workspace.')) + '</div>';

    return (
      '<div class="v3ggf-kpis">' +
        '<div class="v3ggf-kpi"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.engines.kpiTotal', 'Installed engines')) + '</span><span class="v3ggf-kpi-v">' + esc(list.length) + '</span></div>' +
        '<div class="v3ggf-kpi"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.engines.kpiActive', 'Active')) + '</span><span class="v3ggf-kpi-v">' + esc(activeCnt) + '</span></div>' +
        '<div class="v3ggf-kpi"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.engines.kpiDormant', 'Dormant')) + '</span><span class="v3ggf-kpi-v">' + esc(dormantCnt) + '</span></div>' +
        '<div class="v3ggf-kpi"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.engines.kpiSec8', 'With \u00a78 law')) + '</span><span class="v3ggf-kpi-v">' + esc(sec8Cnt) + '</span></div>' +
      '</div>' +
      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-panel-head">' +
          '<div><h3>' + esc(tr('v3.forma.engines.title', 'Installed Engine Adapters')) + '</h3><div class="v3ggf-sub">' + esc(tr('v3.forma.engines.sub', 'Live passport of each installed engine zone: adapter, \u00a78 law, node models, hooks, and verify profile.')) + '</div></div>' +
          '<span class="v3ggf-pill blue">' + esc(list.length) + '</span>' +
        '</div>' +
        cardsHtml +
      '</div>'
    );
  }

  function renderFormaCore(forma) {
    var core = forma.coreArsenal && typeof forma.coreArsenal === 'object' ? forma.coreArsenal : {};
    var nativeBin = core.nativeBin && typeof core.nativeBin === 'object' ? core.nativeBin : { files: [], count: 0, status: 'absent', disabledByEnv: false };
    var plumb = core.plumb && typeof core.plumb === 'object' ? core.plumb : { scripts: [], count: 0, mode: 'local', thresholds: {} };
    var verify = core.verify && typeof core.verify === 'object' ? core.verify : { scripts: [], count: 0, manifest: { present: false } };
    var exts = core.extensions && typeof core.extensions === 'object' ? core.extensions : { system: [], project: [], count: 0 };
    var tpls = core.templates && typeof core.templates === 'object' ? core.templates : { items: [], count: 0 };
    var i18n = core.i18n && typeof core.i18n === 'object' ? core.i18n : { modules: [], count: 0, keysJson: { present: false, sections: [] } };

    var binFiles = Array.isArray(nativeBin.files) ? nativeBin.files : [];
    var plumbScripts = Array.isArray(plumb.scripts) ? plumb.scripts : [];
    var verifyScripts = Array.isArray(verify.scripts) ? verify.scripts : [];
    var manifest = verify.manifest && typeof verify.manifest === 'object' ? verify.manifest : { present: false };
    var sysExts = Array.isArray(exts.system) ? exts.system : [];
    var projExts = Array.isArray(exts.project) ? exts.project : [];
    var tplItems = Array.isArray(tpls.items) ? tpls.items : [];
    var i18nMods = Array.isArray(i18n.modules) ? i18n.modules : [];
    var keysJson = i18n.keysJson && typeof i18n.keysJson === 'object' ? i18n.keysJson : { present: false, sections: [] };
    var keysSections = Array.isArray(keysJson.sections) ? keysJson.sections : [];

    var nativeStatusCls = nativeBin.status === 'active' ? 'green' : (nativeBin.status === 'disabled' ? 'amber' : 'bad');
    var threshPairs = [];
    if (plumb.thresholds && typeof plumb.thresholds === 'object') {
      Object.keys(plumb.thresholds).forEach(function (k) {
        if (plumb.thresholds[k] != null) threshPairs.push(k + ': ' + plumb.thresholds[k]);
      });
    }

    var shelf1 =
      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-panel-head">' +
          '<div><h3>' + esc(tr('v3.forma.core.shelf1Title', '1. Native Core (.forma/bin/)')) + '</h3><div class="v3ggf-sub">' + esc(tr('v3.forma.core.shelf1Sub', 'Compiled native binaries and FORMA_DISABLE_NATIVE runtime flag.')) + '</div></div>' +
          '<div class="v3ggf-chips">' +
            '<span class="v3ggf-pill ' + nativeStatusCls + '">' + esc(nativeBin.status || 'absent') + '</span>' +
            '<span class="v3ggf-pill ' + (nativeBin.disabledByEnv ? 'amber' : '') + '">' + esc(nativeBin.disabledByEnv ? tr('v3.forma.core.nativeDisabled', 'FORMA_DISABLE_NATIVE=1 (disabled)') : tr('v3.forma.core.nativeEnabled', 'FORMA_DISABLE_NATIVE: off')) + '</span>' +
          '</div>' +
        '</div>' +
        (binFiles.length
          ? '<div class="v3ggf-cards">' + binFiles.map(function (bf) {
              return '<div class="v3ggf-card">' +
                '<div class="v3ggf-panel-head"><strong>' + esc(bf.name) + '</strong><span class="v3ggf-pill blue">' + esc(fmtNum(bf.sizeKb || 0) + ' KB') + '</span></div>' +
                '<div class="v3ggf-sub"><code>' + esc(bf.path || '-') + '</code></div>' +
              '</div>';
            }).join('') + '</div>'
          : '<div class="v3ggf-empty">' + esc(tr('v3.ggf.common.empty', 'No items.')) + '</div>') +
      '</div>';

    var shelf2 =
      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-panel-head">' +
          '<div><h3>' + esc(tr('v3.forma.core.shelf2Title', '2. Plumb Subsystem (.forma/plumb/)')) + '</h3><div class="v3ggf-sub">' + esc(tr('v3.forma.core.shelf2Sub', 'Role matching scripts, active mode (local | jev), and PROJECT.md thresholds.')) + '</div></div>' +
          '<span class="v3ggf-pill blue">' + esc(plumb.mode || 'local') + ' \u00b7 ' + esc(plumbScripts.length) + '</span>' +
        '</div>' +
        (threshPairs.length
          ? '<div class="v3ggf-chips" style="margin-bottom:8px;"><span class="v3ggf-sub">' + esc(tr('v3.forma.core.thresholds', 'Thresholds')) + ':</span>' + threshPairs.map(function (p) { return '<span class="v3ggf-chip">' + esc(p) + '</span>'; }).join('') + '</div>'
          : '') +
        (plumbScripts.length
          ? '<div class="v3ggf-cards">' + plumbScripts.map(function (sc) {
              return '<div class="v3ggf-card">' +
                '<div class="v3ggf-panel-head"><strong>' + esc(sc.name) + '</strong><span class="v3ggf-pill">' + esc(fmtNum(sc.sizeKb || 0) + ' KB') + '</span></div>' +
                '<div class="v3ggf-sub"><code>' + esc(sc.path || '-') + '</code></div>' +
                '<div class="v3ggf-sub" style="color:var(--ink,#242019);">' + esc(sc.description || '-') + '</div>' +
              '</div>';
            }).join('') + '</div>'
          : '<div class="v3ggf-empty">' + esc(tr('v3.ggf.common.empty', 'No items.')) + '</div>') +
      '</div>';

    var manifestBox = manifest.present
      ? '<div class="v3ggf-note" style="margin-bottom:8px;"><strong>' + esc(tr('v3.forma.core.manifest', 'Install manifest')) + '</strong> (<code>' + esc(manifest.path || '.forma/install-manifest.json') + '</code>): ' +
        'v' + esc(manifest.version || '-') +
        (manifest.lang ? ' \u00b7 lang=' + esc(manifest.lang) : '') +
        (manifest.template ? ' \u00b7 template=' + esc(manifest.template) : '') +
        ' \u00b7 engines=' + esc(manifest.enginesCount || 0) +
        ' \u00b7 files=' + esc(manifest.filesCount || 0) +
        (manifest.updatedAt ? ' \u00b7 ' + esc(String(manifest.updatedAt).slice(0, 10)) : '') +
        '</div>'
      : '';

    var shelf3 =
      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-panel-head">' +
          '<div><h3>' + esc(tr('v3.forma.core.shelf3Title', '3. Verification & Manifest (.forma/verify/)')) + '</h3><div class="v3ggf-sub">' + esc(tr('v3.forma.core.shelf3Sub', 'Integrity checks and install-manifest.json metadata.')) + '</div></div>' +
          '<span class="v3ggf-pill blue">' + esc(verify.count || verifyScripts.length) + '</span>' +
        '</div>' +
        manifestBox +
        (verifyScripts.length
          ? '<div class="v3ggf-cards">' + verifyScripts.map(function (sc) {
              return '<div class="v3ggf-card">' +
                '<div class="v3ggf-panel-head"><strong>' + esc(sc.name) + '</strong><span class="v3ggf-pill">' + esc(sc.kind || 'script') + '</span></div>' +
                '<div class="v3ggf-sub"><code>' + esc(sc.path || '-') + '</code></div>' +
                '<div class="v3ggf-sub" style="color:var(--ink,#242019);">' + esc(sc.description || '-') + '</div>' +
              '</div>';
            }).join('') + '</div>'
          : '<div class="v3ggf-empty">' + esc(tr('v3.ggf.common.empty', 'No items.')) + '</div>') +
      '</div>';

    var shelf4 =
      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-panel-head">' +
          '<div><h3>' + esc(tr('v3.forma.core.shelf4Title', '4. Extensions (.forma/extensions/ & project/extensions/)')) + '</h3><div class="v3ggf-sub">' + esc(tr('v3.forma.core.shelf4Sub', 'System extension modules and workspace custom/template layers.')) + '</div></div>' +
          '<span class="v3ggf-pill blue">' + esc(exts.count || (sysExts.length + projExts.length)) + '</span>' +
        '</div>' +
        '<div class="v3ggf-grid-2">' +
          '<div><div class="v3ggf-sub" style="margin-bottom:6px;"><strong>' + esc(tr('v3.forma.core.sysExt', 'System modules')) + '</strong> (' + esc(sysExts.length) + ')</div>' +
          (sysExts.length
            ? '<div class="v3ggf-tree">' + sysExts.map(function (e) {
                return '<div class="v3ggf-tree-node"><div><strong>' + esc(e.name) + '</strong><div class="v3ggf-sub"><code>' + esc(e.path) + '</code> \u2014 ' + esc(e.description || '-') + '</div></div></div>';
              }).join('') + '</div>'
            : '<div class="v3ggf-empty">-</div>') +
          '</div>' +
          '<div><div class="v3ggf-sub" style="margin-bottom:6px;"><strong>' + esc(tr('v3.forma.core.projExt', 'Project extensions')) + '</strong> (' + esc(projExts.length) + ')</div>' +
          (projExts.length
            ? '<div class="v3ggf-tree">' + projExts.map(function (e) {
                return '<div class="v3ggf-tree-node"><div><strong>' + esc(e.name) + '</strong> <span class="v3ggf-pill">' + esc(e.layer || 'custom') + '</span><div class="v3ggf-sub"><code>' + esc(e.path) + '</code> \u00b7 ' + esc(tr('v3.forma.core.filesCount', '{n} files', { n: e.filesCount || 0 })) + '</div></div></div>';
              }).join('') + '</div>'
            : '<div class="v3ggf-empty">-</div>') +
          '</div>' +
        '</div>' +
      '</div>';

    var shelf5 =
      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-panel-head">' +
          '<div><h3>' + esc(tr('v3.forma.core.shelf5Title', '5. Templates (.forma/templates/)')) + '</h3><div class="v3ggf-sub">' + esc(tr('v3.forma.core.shelf5Sub', 'Card, brief, and project scaffolding templates.')) + '</div></div>' +
          '<span class="v3ggf-pill blue">' + esc(tplItems.length) + '</span>' +
        '</div>' +
        (tplItems.length
          ? '<div class="v3ggf-cards">' + tplItems.map(function (tp) {
              var meta = tp.kind === 'dir'
                ? tr('v3.forma.core.filesCount', '{n} files', { n: tp.filesCount || 0 })
                : (fmtNum(tp.sizeKb || 0) + ' KB');
              return '<div class="v3ggf-card">' +
                '<div class="v3ggf-panel-head"><strong>' + esc(tp.name) + '</strong><span class="v3ggf-pill">' + esc(tp.kind || 'file') + ' \u00b7 ' + esc(meta) + '</span></div>' +
                '<div class="v3ggf-sub"><code>' + esc(tp.path || '-') + '</code></div>' +
              '</div>';
            }).join('') + '</div>'
          : '<div class="v3ggf-empty">' + esc(tr('v3.ggf.common.empty', 'No items.')) + '</div>') +
      '</div>';

    var shelf6 =
      '<div class="v3ggf-panel">' +
        '<div class="v3ggf-panel-head">' +
          '<div><h3>' + esc(tr('v3.forma.core.shelf6Title', '6. i18n Key Dictionary (.forma/i18n/)')) + '</h3><div class="v3ggf-sub">' + esc(tr('v3.forma.core.shelf6Sub', 'Canonical keys.json sections, names.cjs, and cli.cjs localization modules.')) + '</div></div>' +
          '<div class="v3ggf-chips">' +
            '<span class="v3ggf-pill ' + (keysJson.present ? 'green' : 'bad') + '">keys.json</span>' +
            '<span class="v3ggf-pill ' + (i18n.hasNamesCjs ? 'green' : '') + '">names.cjs</span>' +
            '<span class="v3ggf-pill ' + (i18n.hasCliCjs ? 'green' : '') + '">cli.cjs</span>' +
          '</div>' +
        '</div>' +
        (keysJson.present
          ? '<div class="v3ggf-note" style="margin-bottom:8px;">' + esc(tr('v3.forma.core.keysSummary', '{keys} keys in {sections} sections', { keys: keysJson.keysCount || 0, sections: keysJson.sectionsCount || 0 })) + '</div>' +
            (keysSections.length ? '<div class="v3ggf-chips" style="margin-bottom:8px;">' + keysSections.map(function (s) { return '<span class="v3ggf-chip">' + esc(s.name + ' (' + s.count + ')') + '</span>'; }).join('') + '</div>' : '')
          : '') +
        (i18nMods.length
          ? '<div class="v3ggf-cards">' + i18nMods.map(function (m) {
              return '<div class="v3ggf-card">' +
                '<div class="v3ggf-panel-head"><strong>' + esc(m.name) + '</strong><span class="v3ggf-pill">' + esc(m.kind || 'module') + '</span></div>' +
                '<div class="v3ggf-sub"><code>' + esc(m.path || '-') + '</code></div>' +
                '<div class="v3ggf-sub" style="color:var(--ink,#242019);">' + esc(m.description || '-') + '</div>' +
              '</div>';
            }).join('') + '</div>'
          : '<div class="v3ggf-empty">' + esc(tr('v3.ggf.common.empty', 'No items.')) + '</div>') +
      '</div>';

    return (
      '<div class="v3ggf-kpis">' +
        '<div class="v3ggf-kpi"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.core.kpiSubsystems', 'Subsystems')) + '</span><span class="v3ggf-kpi-v">' + esc(core.subsystemsCount || 6) + '</span></div>' +
        '<div class="v3ggf-kpi"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.core.kpiItems', 'Indexed items')) + '</span><span class="v3ggf-kpi-v">' + esc(core.totalItems || 0) + '</span></div>' +
        '<div class="v3ggf-kpi"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.core.kpiNative', 'Native core')) + '</span><span class="v3ggf-kpi-v">' + esc(nativeBin.status || 'absent') + '</span></div>' +
        '<div class="v3ggf-kpi"><span class="v3ggf-kpi-l">' + esc(tr('v3.forma.core.kpiPlumb', 'Plumb mode')) + '</span><span class="v3ggf-kpi-v">' + esc(plumb.mode || 'local') + '</span></div>' +
      '</div>' +
      shelf1 + shelf2 + shelf3 + shelf4 + shelf5 + shelf6
    );
  }

  // ---- Forma -> Tree (Organic 2D Pan/Zoom Architecture Map) ------------------------------------

  function ftIsRu() {
    if (root.FORMA_I18N && root.FORMA_I18N.lang) {
      return String(root.FORMA_I18N.lang).toLowerCase().indexOf('ru') === 0;
    }
    if (typeof root.FORMA_LANG === 'string' && root.FORMA_LANG) {
      return root.FORMA_LANG.toLowerCase().indexOf('ru') === 0;
    }
    return getUiLang() === 'ru';
  }

  function ftPick(en, ru) {
    return ftIsRu() ? ru : en;
  }

  var FT_DOCS = {
    e01: { url: 'https://formamind.pro/docs-category/analytics/', en: '01 \u00b7 Analytics', ru: '01 \u00b7 \u0410\u043d\u0430\u043b\u0438\u0442\u0438\u043a\u0430 \u043f\u0440\u043e\u0435\u043a\u0442\u0430' },
    e02: { url: 'https://formamind.pro/docs-category/structure/', en: '02 \u00b7 Structure', ru: '02 \u00b7 \u0421\u0442\u0440\u0443\u043a\u0442\u0443\u0440\u0430 \u043f\u0440\u043e\u0435\u043a\u0442\u0430' },
    e03: { url: 'https://formamind.pro/docs-category/protocol/', en: '03 \u00b7 Protocol', ru: '03 \u00b7 \u041f\u0440\u043e\u0442\u043e\u043a\u043e\u043b \u043f\u0440\u043e\u0435\u043a\u0442\u0430' },
    e04: { url: 'https://formamind.pro/docs-category/resources/', en: '04 \u00b7 Resources', ru: '04 \u00b7 \u0420\u0435\u0441\u0443\u0440\u0441\u044b \u043f\u0440\u043e\u0435\u043a\u0442\u0430' },
    e05: { url: 'https://formamind.pro/docs-category/balance/', en: '05 \u00b7 Balance', ru: '05 \u00b7 \u0411\u0430\u043b\u0430\u043d\u0441 \u0444\u043e\u0440\u043c\u044b' },
    e06: { url: 'https://formamind.pro/docs-category/discussion/', en: '06 \u00b7 Discussion', ru: '06 \u00b7 \u041e\u0431\u0441\u0443\u0436\u0434\u0435\u043d\u0438\u0435 \u0434\u0435\u043b' },
    e07: { url: 'https://formamind.pro/docs-category/channels/', en: '07 \u00b7 Channels', ru: '07 \u00b7 \u041a\u0430\u043d\u0430\u043b\u044b \u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u0430' },
    e08: { url: 'https://formamind.pro/docs-category/competencies/', en: '08 \u00b7 Competencies', ru: '08 \u00b7 \u0421\u0435\u0433\u043c\u0435\u043d\u0442\u044b \u043a\u043e\u043c\u043f\u0435\u0442\u0435\u043d\u0446\u0438\u0439' },
    e09: { url: 'https://formamind.pro/docs-category/results/', en: '09 \u00b7 Results', ru: '09 \u00b7 \u0414\u043e\u0441\u0442\u0438\u0436\u0435\u043d\u0438\u0435 \u0446\u0435\u043b\u0435\u0439' },
    e10: { url: 'https://formamind.pro/docs-category/project-templates/', en: '10 \u00b7 Templates', ru: '10 \u00b7 \u0428\u0430\u0431\u043b\u043e\u043d\u044b \u043f\u0440\u043e\u0435\u043a\u0442\u043e\u0432' },
    e11: { url: 'https://formamind.pro/docs-category/ai-models/', en: '11 \u00b7 AI Models', ru: '11 \u00b7 \u041c\u043e\u0434\u0435\u043b\u0438 \u0418\u0418' },
    e12: { url: 'https://formamind.pro/docs-category/plugin-setup-dev/', en: '12 \u00b7 Setup & Dev', ru: '12 \u00b7 \u0423\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0430 \u0438 \u0440\u0430\u0437\u0440\u0430\u0431\u043e\u0442\u043a\u0430' }
  };

  var FT_LEAF_META = {
    'intent-session-start.md': {
      x: 165, y: 120, owner: 'n-intent', doc: FT_DOCS.e09,
      subEn: 'Session start (once)', subRu: '\u0421\u0442\u0430\u0440\u0442 \u0441\u0435\u0441\u0441\u0438\u0438 (1 \u0440\u0430\u0437)',
      whenEn: 'Read once when opening a new session.', whenRu: '\u0427\u0438\u0442\u0430\u0435\u0442\u0441\u044f 1 \u0440\u0430\u0437 \u043f\u0440\u0438 \u043e\u0442\u043a\u0440\u044b\u0442\u0438\u0438 \u0441\u0435\u0441\u0441\u0438\u0438.',
      descEn: 'Dashboard check, board preflight, startup gates, defaults, and demo cycle rules.', descRu: '\u0414\u0430\u0448\u0431\u043e\u0440\u0434, \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0430 \u0434\u043e\u0441\u043a\u0438, \u0432\u043e\u0440\u043e\u0442\u0430 \u0441\u0442\u0430\u0440\u0442\u0430, \u0434\u0435\u0444\u043e\u043b\u0442\u044b \u0438 \u0434\u0435\u043c\u043e-\u0446\u0438\u043a\u043b.'
    },
    'intent-goal-opening.md': {
      x: 165, y: 198, owner: 'n-intent', doc: FT_DOCS.e09,
      subEn: 'Goal opening', subRu: '\u041e\u0442\u043a\u0440\u044b\u0442\u0438\u0435 \u0446\u0435\u043b\u0438',
      whenEn: 'Only when opening a new goal or interview.', whenRu: '\u0422\u043e\u043b\u044c\u043a\u043e \u043f\u0440\u0438 \u043e\u0442\u043a\u0440\u044b\u0442\u0438\u0438 \u043d\u043e\u0432\u043e\u0439 \u0446\u0435\u043b\u0438 \u0438\u043b\u0438 \u0438\u043d\u0442\u0435\u0440\u0432\u044c\u044e.',
      descEn: 'Interview procedure and goal framing before locking GOAL.md.', descRu: '\u041f\u0440\u043e\u0446\u0435\u0434\u0443\u0440\u0430 \u0438\u043d\u0442\u0435\u0440\u0432\u044c\u044e \u0438 \u043e\u0442\u043a\u0440\u044b\u0442\u0438\u044f \u043d\u043e\u0432\u043e\u0439 \u0446\u0435\u043b\u0438 \u043f\u0440\u043e\u0435\u043a\u0442\u0430.'
    },
    'intent-housekeeping.md': {
      x: 165, y: 276, owner: 'n-intent', doc: FT_DOCS.e09,
      subEn: 'Housekeeping & solo', subRu: '\u041e\u0431\u0441\u043b\u0443\u0436\u0438\u0432\u0430\u043d\u0438\u0435 \u0438 \u0441\u043e\u043b\u043e',
      whenEn: 'Only on rare ops: delete, push, permissions, solo micro-edits.', whenRu: '\u0422\u043e\u043b\u044c\u043a\u043e \u043f\u0440\u0438 \u0440\u0435\u0434\u043a\u0438\u0445 \u043e\u043f\u0435\u0440\u0430\u0446\u0438\u044f\u0445 (\u0443\u0434\u0430\u043b\u0435\u043d\u0438\u0435, \u043f\u0443\u0448, \u043f\u0440\u0430\u0432\u0430, \u0441\u043e\u043b\u043e).',
      descEn: 'Safe housekeeping, one-time override phrase, and Level 1 micro-edit rules.', descRu: '\u0411\u0435\u0437\u043e\u043f\u0430\u0441\u043d\u043e\u0435 \u043e\u0431\u0441\u043b\u0443\u0436\u0438\u0432\u0430\u043d\u0438\u0435, \u0440\u0430\u0437\u043e\u0432\u043e\u0435 \u0441\u043d\u044f\u0442\u0438\u0435 \u0431\u043b\u043e\u043a\u0438\u0440\u043e\u0432\u043a\u0438 \u0438 \u0441\u043e\u043b\u043e-\u0438\u0441\u043a\u043b\u044e\u0447\u0435\u043d\u0438\u0435.'
    },
    'intent-cycle-closing.md': {
      x: 165, y: 354, owner: 'n-intent', doc: FT_DOCS.e09,
      subEn: 'Cycle closing', subRu: '\u0417\u0430\u043a\u0440\u044b\u0442\u0438\u0435 \u043a\u0440\u0443\u0433\u0430',
      whenEn: 'Only when handing a closed cycle to Core.', whenRu: '\u0422\u043e\u043b\u044c\u043a\u043e \u043f\u0440\u0438 \u043f\u0435\u0440\u0435\u0434\u0430\u0447\u0435 \u043a\u0440\u0443\u0433\u0430 \u0432 Core.',
      descEn: 'Order of handing completed cycle cards to Core and processing its verdict.', descRu: '\u041f\u043e\u0440\u044f\u0434\u043e\u043a \u043f\u0435\u0440\u0435\u0434\u0430\u0447\u0438 \u0437\u0430\u043a\u0440\u044b\u0442\u044b\u0445 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a \u043a\u0440\u0443\u0433\u0430 \u0432 Core \u0438 \u043e\u0431\u0440\u0430\u0431\u043e\u0442\u043a\u0438 \u0432\u0435\u0440\u0434\u0438\u043a\u0442\u0430.'
    },
    'intent-demo.md': {
      x: 410, y: 120, owner: 'n-intent', doc: FT_DOCS.e09,
      subEn: 'Demo cycle', subRu: '\u0414\u0435\u043c\u043e-\u0446\u0438\u043a\u043b',
      whenEn: 'Only if the user asks for a quick demo run.', whenRu: '\u0422\u043e\u043b\u044c\u043a\u043e \u0435\u0441\u043b\u0438 \u0447\u0435\u043b\u043e\u0432\u0435\u043a \u0441\u043e\u0433\u043b\u0430\u0441\u0438\u043b\u0441\u044f \u043d\u0430 \u0434\u0435\u043c\u043e \u043d\u043e\u0432\u043e\u0433\u043e \u043f\u0440\u043e\u0435\u043a\u0442\u0430.',
      descEn: 'Illustrative 2-card dry run without affecting project statistics.', descRu: '\u041f\u043e\u043a\u0430\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u044b\u0439 \u043f\u0440\u043e\u0433\u043e\u043d 2 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a \u0431\u0435\u0437 \u0432\u043b\u0438\u044f\u043d\u0438\u044f \u043d\u0430 \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043a\u0443.'
    },
    'intent-documentation.md': {
      x: 410, y: 198, owner: 'n-intent', doc: FT_DOCS.e02,
      subEn: 'Docs escalation', subRu: '\u042d\u0441\u043a\u0430\u043b\u0430\u0446\u0438\u044f \u0434\u043e\u043a\u043e\u0432',
      whenEn: 'Only on an alert or escalation from Epic 2 Archivist.', whenRu: '\u0422\u043e\u043b\u044c\u043a\u043e \u043f\u0440\u0438 \u0430\u043b\u0435\u0440\u0442\u0435 \u0438\u043b\u0438 \u044d\u0441\u043a\u0430\u043b\u0430\u0446\u0438\u0438 \u0438\u0437 \u042d\u043f\u0438\u043a\u0430 2.',
      descEn: 'Rules for reviewing documentation when Epic 2 escalates to the user.', descRu: '\u041f\u0440\u0430\u0432\u0438\u043b\u0430 \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0438 \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u0438, \u043a\u043e\u0433\u0434\u0430 \u042d\u043f\u0438\u043a 2 \u044d\u0441\u043a\u0430\u043b\u0438\u0440\u0443\u0435\u0442\u0441\u044f \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u0443.'
    },
    'intent-visual-check.md': {
      x: 410, y: 276, owner: 'n-intent', doc: FT_DOCS.e09,
      subEn: 'Visual verification', subRu: '\u0412\u0438\u0437\u0443\u0430\u043b\u044c\u043d\u0430\u044f \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0430',
      whenEn: 'Only when verifying visible UI or login flows.', whenRu: '\u0422\u043e\u043b\u044c\u043a\u043e \u043a\u043e\u0433\u0434\u0430 \u043f\u0440\u043e\u0432\u0435\u0440\u044f\u0435\u0442\u0441\u044f \u0432\u0438\u0434\u0438\u043c\u044b\u0439 UI \u0438\u043b\u0438 \u043b\u043e\u0433\u0438\u043d.',
      descEn: 'Checklist for live visual acceptance before closing UI tasks.', descRu: '\u041f\u0440\u0430\u0432\u0438\u043b\u0430 \u0436\u0438\u0432\u043e\u0439 \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0438 \u0432\u0438\u0434\u0438\u043c\u043e\u0433\u043e \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442\u0430.'
    },
    'route-choice.md': {
      x: 410, y: 354, owner: 'n-intent', doc: FT_DOCS.e03,
      subEn: 'Epic routing guide', subRu: '\u0412\u044b\u0431\u043e\u0440 \u044d\u043f\u0438\u043a\u0430',
      whenEn: 'Before picking the first node on a new task.', whenRu: '\u041f\u0435\u0440\u0435\u0434 \u043f\u0435\u0440\u0432\u044b\u043c \u0437\u0430\u043f\u0443\u0441\u043a\u043e\u043c \u0443\u0437\u043b\u0430 \u043d\u0430 \u043d\u043e\u0432\u043e\u0439 \u0437\u0430\u0434\u0430\u0447\u0435.',
      descEn: 'Detailed 10-epic routing map aligned with boards.json.', descRu: '\u0414\u0435\u0442\u0430\u043b\u044c\u043d\u0430\u044f \u043a\u0430\u0440\u0442\u0430 \u0432\u044b\u0431\u043e\u0440\u0430 \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u0430 \u043f\u043e 10 \u044d\u043f\u0438\u043a\u0430\u043c boards.json.'
    },
    'card-and-board.md': {
      x: 660, y: 120, owner: 'n-spec', doc: FT_DOCS.e03,
      subEn: 'Card & board spec', subRu: '\u0424\u043e\u0440\u043c\u0430\u0442 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a',
      whenEn: 'When creating cards or handling non-standard moves.', whenRu: '\u041f\u0440\u0438 \u0441\u043e\u0437\u0434\u0430\u043d\u0438\u0438 \u0438\u043b\u0438 \u043d\u0435\u0441\u0442\u0430\u043d\u0434\u0430\u0440\u0442\u043d\u043e\u043c \u0434\u0432\u0438\u0436\u0435\u043d\u0438\u0438 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438.',
      descEn: 'Spec for 5 fields, 4 zones, 6 Kit units, and card-move.cjs transitions.', descRu: '\u0421\u043f\u0435\u0446\u0438\u0444\u0438\u043a\u0430\u0446\u0438\u044f 5 \u043f\u043e\u043b\u0435\u0439, 4 \u0437\u043e\u043d, 6 \u0435\u0434\u0438\u043d\u0438\u0446 Kit \u0438 \u043f\u0435\u0440\u0435\u0445\u043e\u0434\u043e\u0432 card-move.cjs.'
    },
    'spec-slicing-details.md': {
      x: 660, y: 198, owner: 'n-spec', doc: FT_DOCS.e06,
      subEn: 'Slicing details', subRu: '\u0422\u043e\u043d\u043a\u043e\u0441\u0442\u0438 \u043d\u0430\u0440\u0435\u0437\u043a\u0438',
      whenEn: 'When slicing docs, content, or rework waves.', whenRu: '\u041f\u0440\u0438 \u043d\u0430\u0440\u0435\u0437\u043a\u0435 \u0434\u043e\u043a\u043e\u0432, \u043a\u043e\u043d\u0442\u0435\u043d\u0442\u0430 \u0438 \u043f\u0435\u0440\u0435\u0434\u0435\u043b\u043e\u043a.',
      descEn: 'Domain slicing patterns and edge-case rules for Spec.', descRu: '\u041d\u0430\u0440\u0435\u0437\u043a\u0430 \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u0438, \u043a\u043e\u043d\u0442\u0435\u043d\u0442\u0430 \u0438 \u043f\u0435\u0440\u0435\u0434\u0435\u043b\u043e\u043a.'
    },
    'spec-waves-and-pilots.md': {
      x: 660, y: 276, owner: 'n-spec', doc: FT_DOCS.e06,
      subEn: 'Waves & pilots', subRu: '\u0412\u043e\u043b\u043d\u044b \u0438 \u043f\u0438\u043b\u043e\u0442\u044b',
      whenEn: 'When slicing synthesis waves, pilots, or cycle boundaries.', whenRu: '\u041f\u0440\u0438 \u043d\u0430\u0440\u0435\u0437\u043a\u0435 \u0432\u043e\u043b\u043d, \u043f\u0438\u043b\u043e\u0442\u043e\u0432 \u0438 \u0433\u0440\u0430\u043d\u0438\u0446 \u043a\u0440\u0443\u0433\u0430.',
      descEn: 'Consolidated wave synthesis, pilot card rules, cycle boundaries, and statistics.', descRu: '\u041e\u0431\u044a\u0435\u0434\u0438\u043d\u0451\u043d\u043d\u044b\u0435 \u043f\u0440\u0430\u0432\u0438\u043b\u0430 \u0432\u043e\u043b\u043d, \u043f\u0438\u043b\u043e\u0442\u043d\u044b\u0445 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a, \u0433\u0440\u0430\u043d\u0438\u0446 \u043a\u0440\u0443\u0433\u0430 \u0438 \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043a\u0438.'
    },
    'spend-line.md': {
      x: 1020, y: 120, owner: 'n-kit', doc: FT_DOCS.e01,
      subEn: 'Spend recording', subRu: '\u0421\u0442\u0440\u043e\u043a\u0430 \u0440\u0430\u0441\u0445\u043e\u0434\u0430',
      whenEn: 'Only when logging factual spend after a node returns.', whenRu: '\u0422\u043e\u043b\u044c\u043a\u043e \u043f\u0440\u0438 \u0437\u0430\u043f\u0438\u0441\u0438 \u0444\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u043e\u0433\u043e \u0440\u0430\u0441\u0445\u043e\u0434\u0430 \u043f\u043e\u0441\u043b\u0435 \u0432\u043e\u0437\u0432\u0440\u0430\u0442\u0430 \u0443\u0437\u043b\u0430.',
      descEn: 'Format for factual token/cost entries in card ## History.', descRu: '\u041a\u0430\u043a \u0437\u0430\u043f\u0438\u0441\u044b\u0432\u0430\u0442\u044c \u0444\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u0438\u0439 \u0440\u0430\u0441\u0445\u043e\u0434 \u0442\u043e\u043a\u0435\u043d\u043e\u0432 \u0432 ## History.'
    },
    'kit-return.md': {
      x: 1020, y: 198, owner: 'n-kit', doc: FT_DOCS.e03,
      subEn: 'Return triage', subRu: '\u0420\u0430\u0437\u0431\u043e\u0440 \u0432\u043e\u0437\u0432\u0440\u0430\u0442\u043e\u0432',
      whenEn: 'Only when a card returns to Kit.', whenRu: '\u0422\u043e\u043b\u044c\u043a\u043e \u043f\u0440\u0438 \u0432\u043e\u0437\u0432\u0440\u0430\u0442\u0435 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438 \u0432 Kit.',
      descEn: 'Classifies returns (slip, kit, card, approach) and checks attempt budget.', descRu: '\u041a\u043b\u0430\u0441\u0441\u0438\u0444\u0438\u043a\u0430\u0446\u0438\u044f \u0432\u043e\u0437\u0432\u0440\u0430\u0442\u0430 (slip/kit/card/approach) \u0438 \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0430 \u0431\u044e\u0434\u0436\u0435\u0442\u0430.'
    },
    'kit-role-gateway.md': {
      x: 1020, y: 276, owner: 'n-kit', doc: FT_DOCS.e08,
      subEn: 'Role gateway rules', subRu: '\u0428\u043b\u044e\u0437 \u0440\u043e\u043b\u0435\u0439 Run',
      whenEn: 'When creating or extending Run roles after a Plumb miss.', whenRu: '\u041f\u0440\u0438 \u0441\u043e\u0437\u0434\u0430\u043d\u0438\u0438 \u0438\u043b\u0438 \u0440\u0430\u0441\u0448\u0438\u0440\u0435\u043d\u0438\u0438 \u0440\u043e\u043b\u0438 Run \u043f\u043e\u0441\u043b\u0435 \u043f\u0440\u043e\u043c\u0430\u0445\u0430 Plumb.',
      descEn: 'Deduplication, quality gate, and experience reuse for new Run roles.', descRu: '\u041f\u0440\u043e\u0432\u0435\u0440\u043a\u0430 \u043d\u0430 \u0434\u0443\u0431\u043b\u0438, \u0433\u0435\u0439\u0442 \u043a\u0430\u0447\u0435\u0441\u0442\u0432\u0430 \u0440\u043e\u043b\u0438 \u0438 \u0440\u043e\u0441\u0442 \u043a\u0430\u0442\u0430\u043b\u043e\u0433\u0430 Run.'
    },
    'kit-arsenal-and-graphs.md': {
      x: 1020, y: 354, owner: 'n-kit', doc: FT_DOCS.e04,
      subEn: 'Arsenal & graphs', subRu: '\u0410\u0440\u0441\u0435\u043d\u0430\u043b \u0438 \u0433\u0440\u0430\u0444\u044b',
      whenEn: 'On cycle opening, tool audit, or graph rebuilds.', whenRu: '\u041f\u0440\u0438 \u043e\u0442\u043a\u0440\u044b\u0442\u0438\u0438 \u043a\u0440\u0443\u0433\u0430, \u0430\u0443\u0434\u0438\u0442\u0435 \u0438\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442\u043e\u0432 \u0438\u043b\u0438 \u0441\u0431\u043e\u0440\u043a\u0435 \u0433\u0440\u0430\u0444\u043e\u0432.',
      descEn: 'Consolidated arsenal checks, kit limits, recon, and graph queries.', descRu: '\u041e\u0431\u044a\u0435\u0434\u0438\u043d\u0451\u043d\u043d\u044b\u0435 \u043f\u0440\u0430\u0432\u0438\u043b\u0430 \u0430\u0440\u0441\u0435\u043d\u0430\u043b\u0430, \u043b\u0438\u043c\u0438\u0442\u043e\u0432, \u0440\u0430\u0437\u0432\u0435\u0434\u043a\u0438 \u0438 \u0433\u0440\u0430\u0444\u043e\u0432.'
    },
    'core-verdict-and-balance.md': {
      x: 1675, y: 198, owner: 'n-core', doc: FT_DOCS.e05,
      subEn: 'Verdict & balance', subRu: '\u0412\u0435\u0440\u0434\u0438\u043a\u0442 \u0438 \u0431\u0430\u043b\u0430\u043d\u0441',
      whenEn: 'Only when closing a cycle or diagnosing a failure in Core.', whenRu: '\u0422\u043e\u043b\u044c\u043a\u043e \u043f\u0440\u0438 \u0437\u0430\u043a\u0440\u044b\u0442\u0438\u0438 \u043a\u0440\u0443\u0433\u0430 \u0438\u043b\u0438 \u0434\u0438\u0430\u0433\u043d\u043e\u0441\u0442\u0438\u043a\u0435 \u0432 Core.',
      descEn: '8 balance numbers, defect signatures, verdict table, and human-facing citation.', descRu: '8 \u0447\u0438\u0441\u0435\u043b \u0431\u0430\u043b\u0430\u043d\u0441\u0430, \u0441\u0438\u0433\u043d\u0430\u0442\u0443\u0440\u044b \u0434\u0435\u0444\u0435\u043a\u0442\u043e\u0432 \u0438 \u0442\u0430\u0431\u043b\u0438\u0446\u0430 \u0432\u0435\u0440\u0434\u0438\u043a\u0442\u043e\u0432.'
    }
  };

  var FT_ENGINE_TITLES = {
    gemini: 'Gemini (Antigravity)',
    claude: 'Claude Code',
    zcode: 'ZCode',
    opencode: 'OpenCode Harness',
    dsh: 'DeepSeek Harness',
    qoder: 'Qoder',
    codex: 'Codex'
  };

  var ftSkipFitOnce = false;

  function ftRuHooksWord(n) {
    var mod100 = Math.abs(Number(n || 0)) % 100;
    var mod10 = mod100 % 10;
    if (mod100 >= 11 && mod100 <= 14) return '\u0445\u0443\u043a\u043e\u0432';
    if (mod10 === 1) return '\u0445\u0443\u043a';
    if (mod10 >= 2 && mod10 <= 4) return '\u0445\u0443\u043a\u0430';
    return '\u0445\u0443\u043a\u043e\u0432';
  }

  function ftBaseName(p) {
    var s = String(p || '').replace(/\\/g, '/');
    var idx = s.lastIndexOf('/');
    return idx >= 0 ? s.slice(idx + 1) : s;
  }

  function ftAgentsDirFromIntent(intentPath) {
    var s = String(intentPath || '').replace(/\\/g, '/');
    if (/\/intent\.md$/i.test(s)) return s.replace(/\/intent\.md$/i, '');
    return '';
  }

  function ftListTreeEngines(model) {
    var m = model || {};
    var meta = m.meta || {};
    var startupMap = (meta.installedStartupByEngine && typeof meta.installedStartupByEngine === 'object') ? meta.installedStartupByEngine : {};
    var items = Array.isArray(m.items) ? m.items : [];
    var ge = items.find(function (it) { return it && it.id === 'g-engines'; }) || {};
    var children = Array.isArray(ge.children) ? ge.children : [];
    var byEngId = {};
    var order = [];

    children.forEach(function (ch) {
      if (!ch || ch.switchOnly) return;
      var eid = String(ch.engineId || ch.id || '').replace(/^eng-/, '').toLowerCase();
      if (!eid) return;
      var stInfo = startupMap[eid] || null;
      byEngId[eid] = {
        id: eid,
        title: ch.title || FT_ENGINE_TITLES[eid] || eid,
        dormant: Boolean(ch.dormant),
        hasZone: Boolean(ch.hasZone),
        zone: ch.zone || '',
        wiredHooks: typeof ch.wiredHooks === 'number' ? ch.wiredHooks : 0,
        totalHookFiles: typeof ch.totalHookFiles === 'number' ? ch.totalHookFiles : 0,
        rule8Lines: (stInfo && typeof stInfo.rule8Lines === 'number') ? stInfo.rule8Lines : (typeof ch.rule8Lines === 'number' ? ch.rule8Lines : 0),
        rule8Path: (stInfo && stInfo.rule8Path) || '',
        intentPath: (stInfo && stInfo.intentPath) || '',
        agentsMdLines: (stInfo && typeof stInfo.agentsMdLines === 'number') ? stInfo.agentsMdLines : 0,
        intentLines: (stInfo && typeof stInfo.intentLines === 'number') ? stInfo.intentLines : 0,
        totalLines: (stInfo && typeof stInfo.totalLines === 'number') ? stInfo.totalLines : 0
      };
      order.push(eid);
    });

    Object.keys(startupMap).forEach(function (k) {
      var eid = String(k || '').toLowerCase();
      if (!eid || byEngId[eid]) return;
      var stInfo = startupMap[k] || {};
      byEngId[eid] = {
        id: eid,
        title: FT_ENGINE_TITLES[eid] || eid,
        dormant: false,
        hasZone: false,
        zone: '',
        wiredHooks: 0,
        totalHookFiles: 0,
        rule8Lines: typeof stInfo.rule8Lines === 'number' ? stInfo.rule8Lines : 0,
        rule8Path: stInfo.rule8Path || '',
        intentPath: stInfo.intentPath || '',
        agentsMdLines: typeof stInfo.agentsMdLines === 'number' ? stInfo.agentsMdLines : 0,
        intentLines: typeof stInfo.intentLines === 'number' ? stInfo.intentLines : 0,
        totalLines: typeof stInfo.totalLines === 'number' ? stInfo.totalLines : 0
      };
      order.push(eid);
    });

    return order.map(function (eid) { return byEngId[eid]; });
  }

  function ftResolveTreeEngine(model, engIdOverride) {
    var list = ftListTreeEngines(model);
    if (!list.length) return { id: '', engine: null, list: [] };
    var byId = {};
    list.forEach(function (e) { byId[e.id] = e; });

    var req = String(engIdOverride || formaUi.treeEngine || '').toLowerCase();
    if (req && byId[req]) return { id: req, engine: byId[req], list: list };

    var items = (model && Array.isArray(model.items)) ? model.items : [];
    var r8 = items.find(function (it) { return it && it.id === 'r-engine8'; }) || {};
    var r8Path = (r8.path || (Array.isArray(r8.paths) && r8.paths[0]) || '').replace(/\\/g, '/');
    var r8Title = String(r8.title || '');
    for (var i = 0; i < list.length; i++) {
      var cand = list[i];
      if (r8Path && cand.rule8Path && cand.rule8Path.replace(/\\/g, '/') === r8Path) {
        return { id: cand.id, engine: cand, list: list };
      }
      if (r8Title && cand.rule8Path && ftBaseName(cand.rule8Path).toLowerCase() === r8Title.toLowerCase()) {
        return { id: cand.id, engine: cand, list: list };
      }
    }
    return { id: list[0].id, engine: list[0], list: list };
  }

  function ftFormatCounts(model, engIdOverride) {
    var items = model.items || [];
    var byId = {};
    items.forEach(function (it) { byId[it.id] = it; });
    var meta = model.meta || {};
    var od = byId['g-ondemand'] || {};
    var skills = byId['g-skills'] || {};
    var scripts = byId['g-scripts'] || {};
    var defense = byId['g-defense'] || {};
    var checks = byId['g-checks'] || {};
    var fc = byId['g-forma-core'] || {};
    var roles = byId['g-runroles'] || {};

    var scriptsMatch = String(scripts.sub || '').match(/(\d+)\s*scripts\s*\|\s*(\d+)\s*board\s*\|\s*(\d+)/i);
    var sCnt = scriptsMatch ? Number(scriptsMatch[1]) : 0;
    var bCnt = scriptsMatch ? Number(scriptsMatch[2]) : 0;
    var tCnt = scriptsMatch ? Number(scriptsMatch[3]) : 0;
    var scriptsTotal = scripts.count != null ? scripts.count : (sCnt + bCnt);
    var scriptsLabel = scriptsMatch ? (sCnt + ' + ' + bCnt + ' + ' + tCnt) : String(scriptsTotal);

    var rulesMatch = String(defense.sub || '').match(/(\d+)\s*rules/i);
    var rulesCnt = rulesMatch ? Number(rulesMatch[1]) : (defense.count != null ? defense.count : 0);
    var checksCnt = checks.count != null ? checks.count : 0;
    var wasmMatch = String(fc.sub || '').match(/(\d+\s*KB)\s*wasm/i);
    var wasmKb = wasmMatch ? wasmMatch[1] : '';

    var skMatch = String(skills.sub || '').match(/(\d+)\s*core\s*\+\s*(\d+)\s*project/i);
    var skCore = skMatch ? Number(skMatch[1]) : 0;
    var skProj = skMatch ? Number(skMatch[2]) : 0;
    var skTotal = skills.count != null ? skills.count : (skCore + skProj);

    var rlMatch = String(roles.sub || '').match(/(\d+)\s*base\s*\+\s*(\d+)\s*custom/i);
    var rlBase = rlMatch ? Number(rlMatch[1]) : 0;
    var rlCustom = rlMatch ? Number(rlMatch[2]) : 0;
    var rlTotal = roles.count != null ? roles.count : (rlBase + rlCustom);

    var resolved = ftResolveTreeEngine(model, engIdOverride);
    var selEng = resolved.engine;
    var eng8 = byId['r-engine8'] || {};
    var eng8Path = (selEng && selEng.rule8Path) || (eng8.path || (Array.isArray(eng8.paths) && eng8.paths[0]) || '.agents/rules/gemini-8.md');
    var eng8Title = (selEng && selEng.rule8Path) ? ftBaseName(selEng.rule8Path) : (eng8.title || 'engine-8.md');
    var eng8Lines = (selEng && selEng.rule8Lines) ? selEng.rule8Lines : (eng8.lines || 0);
    var agentsLines = (selEng && selEng.agentsMdLines) ? selEng.agentsMdLines : (meta.agentsMdLines || (byId.agents ? byId.agents.lines : 0));
    var intentLines = (selEng && selEng.intentLines) ? selEng.intentLines : (meta.intentLines || (byId['n-intent'] ? byId['n-intent'].lines : 0));
    var intentPath = (selEng && selEng.intentPath) || '.forma/protocol/skills/forma/core/agents-canon/intent.md';
    var agentsDir = ftAgentsDirFromIntent(intentPath);
    var startupLines = (selEng && selEng.totalLines) ? selEng.totalLines : (meta.startupMin || (agentsLines + intentLines + eng8Lines));
    var engineHooks = selEng ? selEng.wiredHooks : null;

    return {
      byId: byId,
      meta: meta,
      engineId: resolved.id,
      engine: selEng,
      enginesList: resolved.list,
      agentsLines: agentsLines,
      intentLines: intentLines,
      intentPath: intentPath,
      agentsDir: agentsDir,
      eng8Title: eng8Title,
      eng8Lines: eng8Lines,
      eng8Path: eng8Path,
      startupLines: startupLines,
      engineHooks: engineHooks,
      enginesCount: meta.enginesCount || 0,
      adaptersCount: meta.adaptersCount || 0,
      projectMdLines: meta.projectMdLines || (byId['r-project'] ? byId['r-project'].lines : 0),
      rulesMdLines: meta.projectRulesLines || (byId['r-rules'] ? byId['r-rules'].lines : 0),
      leavesCount: Array.isArray(od.children) ? od.children.length : (od.count || 0),
      leaves: Array.isArray(od.children) ? od.children : [],
      skCore: skCore, skProj: skProj, skTotal: skTotal,
      sCnt: sCnt, bCnt: bCnt, tCnt: tCnt, scriptsTotal: scriptsTotal, scriptsLabel: scriptsLabel,
      rulesCnt: rulesCnt, checksCnt: checksCnt, wasmKb: wasmKb,
      rlBase: rlBase, rlCustom: rlCustom, rlTotal: rlTotal
    };
  }

  function ftSectionLines(meta, key, fallback) {
    var list = (meta && Array.isArray(meta.agentsSections)) ? meta.agentsSections : [];
    var hit = list.find(function (s) { return s.key === key; });
    return hit && hit.lines ? hit.lines : fallback;
  }

  function ftBuildOrganicGraph(forma, nodes, engIdOverride) {
    var model = normalizeTreeModel(forma, nodes);
    var c = ftFormatCounts(model, engIdOverride);
    var byId = c.byId;
    var meta = c.meta;
    var agentsDir = c.agentsDir;
    var selEng = c.engine;

    function itemLines(id, fb) {
      return (byId[id] && byId[id].lines) ? byId[id].lines : fb;
    }
    function itemPath(id, fb) {
      var it = byId[id];
      return (it && Array.isArray(it.paths) && it.paths.length) ? it.paths.join(', ') : fb;
    }
    function agentPath(fileName, fb) {
      return agentsDir ? (agentsDir + '/' + fileName) : fb;
    }

    var hooksSuffixEn = c.engineHooks !== null ? (' + ' + c.engineHooks + ' hooks') : '';
    var hooksSuffixRu = c.engineHooks !== null ? (' + ' + c.engineHooks + ' ' + ftRuHooksWord(c.engineHooks)) : '';
    var hooksPathBase = '.forma/rules, .forma/board/checks, .forma/bin/forma-core.wasm';
    var hooksPath = (selEng && selEng.hasZone && selEng.zone) ? (selEng.zone + ', ' + hooksPathBase) : hooksPathBase;

    var cards = [
      // TRUNK
      {
        id: 'agents', type: 'trunk', title: 'AGENTS.md',
        sub: ftPick('Single law \u00b7 ' + c.agentsLines + ' lines', '\u0415\u0434\u0438\u043d\u044b\u0439 \u0437\u0430\u043a\u043e\u043d \u00b7 ' + c.agentsLines + ' \u0441\u0442\u0440\u043e\u043a'),
        x: 1040, y: 835, startup: true, solo: true, flow: true,
        epic: ftPick('Law core', '\u042f\u0434\u0440\u043e \u0437\u0430\u043a\u043e\u043d\u0430'),
        readsLaw: ftPick('Is the law', '\u0421\u0430\u043c \u0437\u0430\u043a\u043e\u043d'),
        lines: c.agentsLines, unit: 'lines',
        path: itemPath('agents', 'AGENTS.md'),
        jumpTab: 'laws', jumpLabel: ftPick('Laws', '\u0417\u0430\u043a\u043e\u043d\u044b'), doc: FT_DOCS.e03,
        when: ftPick('Always loaded on startup (1 of 3 startup files).', '\u0412\u0441\u0435\u0433\u0434\u0430 \u0437\u0430\u0433\u0440\u0443\u0436\u0435\u043d \u043d\u0430 \u0441\u0442\u0430\u0440\u0442\u0435 (1 \u0438\u0437 3 \u0441\u0442\u0430\u0440\u0442\u043e\u0432\u044b\u0445 \u0444\u0430\u0439\u043b\u043e\u0432).'),
        desc: ftPick('Trunk of the whole system: 5+5 orientation, Scale Ladder, 5 invariants, 10-epic routes, thresholds, 20 prohibitions, and board rules.', '\u0421\u0442\u0432\u043e\u043b \u0432\u0441\u0435\u0439 \u0441\u0438\u0441\u0442\u0435\u043c\u044b: \u043e\u0440\u0438\u0435\u043d\u0442\u0430\u0446\u0438\u044f 5+5, \u043b\u0435\u0441\u0442\u043d\u0438\u0446\u0430 \u043c\u0430\u0441\u0448\u0442\u0430\u0431\u0430, 5 \u0438\u043d\u0432\u0430\u0440\u0438\u0430\u043d\u0442\u043e\u0432, \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u044b 10 \u044d\u043f\u0438\u043a\u043e\u0432, \u043f\u043e\u0440\u043e\u0433\u0438, 20 \u0437\u0430\u043f\u0440\u0435\u0442\u043e\u0432 \u0438 \u043f\u0440\u0430\u0432\u0438\u043b\u0430 \u0434\u043e\u0441\u043a\u0438.')
      },
      // ENGINE §8
      {
        id: 'r-engine8', type: 'root', title: c.eng8Title,
        sub: c.eng8Lines + ' ' + ftPick('lines', '\u0441\u0442\u0440\u043e\u043a') + ' \u00b7 ' + c.enginesCount + ' ' + ftPick('engines / ' + c.adaptersCount + ' adapters', '\u0434\u0432\u0438\u0436\u043a\u043e\u0432 / ' + c.adaptersCount + ' \u0430\u0434\u0430\u043f\u0442\u0435\u0440\u043e\u0432'),
        x: 1040, y: 1015, startup: true, solo: true,
        epic: ftPick('Active adapter \u00a78', '\u0410\u043a\u0442\u0438\u0432\u043d\u044b\u0439 \u0430\u0434\u0430\u043f\u0442\u0435\u0440 \u00a78'),
        lines: c.eng8Lines, unit: 'lines',
        path: c.eng8Path,
        jumpTab: 'engines', jumpLabel: ftPick('Engines', '\u0414\u0432\u0438\u0436\u043a\u0438'), doc: FT_DOCS.e11,
        when: ftPick('Only the single active engine \u00a78 file loads on startup; the other adapters stay on disk.', '\u0413\u0440\u0443\u0437\u0438\u0442\u0441\u044f \u0422\u041e\u041b\u042c\u041a\u041e 1 \u0444\u0430\u0439\u043b \u00a78 \u0430\u043a\u0442\u0438\u0432\u043d\u043e\u0433\u043e \u0434\u0432\u0438\u0436\u043a\u0430; \u043e\u0441\u0442\u0430\u043b\u044c\u043d\u044b\u0435 \u0430\u0434\u0430\u043f\u0442\u0435\u0440\u044b \u043b\u0435\u0436\u0430\u0442 \u043d\u0430 \u0434\u0438\u0441\u043a\u0435.'),
        desc: ftPick('Binds hooks, spend accounting, Plumb driver, and fallback models for the current engine.', '\u041f\u0440\u0438\u0432\u044f\u0437\u043a\u0430 \u0445\u0443\u043a\u043e\u0432, \u0443\u0447\u0451\u0442\u0430 \u0440\u0430\u0441\u0445\u043e\u0434\u0430, \u0434\u0440\u0430\u0439\u0432\u0435\u0440\u0430 Plumb \u0438 \u043c\u043e\u0434\u0435\u043b\u0435\u0439 \u0434\u043b\u044f \u0442\u0435\u043a\u0443\u0449\u0435\u0433\u043e \u0434\u0432\u0438\u0436\u043a\u0430.')
      },
      // ROOTS ARC
      {
        id: 'r-orient', type: 'root', title: ftPick('Orientation 5+5', '\u041e\u0440\u0438\u0435\u043d\u0442\u0430\u0446\u0438\u044f 5+5'),
        sub: ftPick('Scale Ladder 0\u20133 \u00b7 solo to waves', '\u041b\u0435\u0441\u0442\u043d\u0438\u0446\u0430 0\u20133 \u00b7 \u0441\u043e\u043b\u043e \u2192 \u0432\u043e\u043b\u043d\u044b'),
        x: 175, y: 1225, epic: 'AGENTS.md', lines: ftSectionLines(meta, 'orientation', 17), unit: 'lines',
        path: 'AGENTS.md', jumpTab: 'laws', jumpLabel: ftPick('Laws', '\u0417\u0430\u043a\u043e\u043d\u044b'), doc: FT_DOCS.e03,
        when: ftPick('Read once inside AGENTS.md.', '\u0427\u0438\u0442\u0430\u0435\u0442\u0441\u044f \u043e\u0434\u0438\u043d \u0440\u0430\u0437 \u0432 \u0441\u043e\u0441\u0442\u0430\u0432\u0435 AGENTS.md.'),
        desc: ftPick('Sets the right mental model: 5 nodes + 5 helpers, solo-first Epic 9, and scaling only when needed.', '\u0417\u0430\u0434\u0430\u0451\u0442 \u043a\u0430\u0440\u0442\u0438\u043d\u0443: 5 \u0443\u0437\u043b\u043e\u0432 + 5 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432, \u0441\u043e\u043b\u043e-\u043f\u0443\u0442\u044c \u0432 \u042d\u043f\u0438\u043a\u0435 9 \u0438 \u043c\u0430\u0441\u0448\u0442\u0430\u0431\u0438\u0440\u043e\u0432\u0430\u043d\u0438\u0435 \u043f\u043e \u0437\u0430\u0434\u0430\u0447\u0435.')
      },
      {
        id: 'r-s1', type: 'root', title: ftPick('\u00a71 Five pairs + 5 invariants', '\u00a71 \u041f\u044f\u0442\u044c \u043f\u0430\u0440 + 5 \u0438\u043d\u0432\u0430\u0440\u0438\u0430\u043d\u0442\u043e\u0432'),
        sub: ftPick('Who speaks \u00b7 Minimal Core', '\u041a\u0442\u043e \u0433\u043e\u0432\u043e\u0440\u0438\u0442 \u00b7 Minimal Core'),
        x: 415, y: 1290, epic: 'AGENTS.md \u00a71', lines: ftSectionLines(meta, 's1', 20), unit: 'lines',
        path: 'AGENTS.md', jumpTab: 'laws', jumpLabel: ftPick('Laws', '\u0417\u0430\u043a\u043e\u043d\u044b'), doc: FT_DOCS.e03,
        when: ftPick('Unchanging core beneath every epic.', '\u041d\u0435\u0438\u0437\u043c\u0435\u043d\u043d\u043e\u0435 \u044f\u0434\u0440\u043e \u043f\u043e\u0434 \u043b\u044e\u0431\u044b\u043c \u044d\u043f\u0438\u043a\u043e\u043c.'),
        desc: ftPick('5 node criteria, 5 Minimal Core invariants (receiver confirms, readiness gate, attempt budget, no direct return to Run, Core verdict).', '5 \u043a\u0440\u0438\u0442\u0435\u0440\u0438\u0435\u0432 \u0443\u0437\u043b\u043e\u0432 \u0438 5 \u0438\u043d\u0432\u0430\u0440\u0438\u0430\u043d\u0442\u043e\u0432 \u044f\u0434\u0440\u0430: \u043d\u0435\u0437\u0430\u0432\u0438\u0441\u0438\u043c\u043e\u0435 \u043f\u043e\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043d\u0438\u0435, \u043a\u0440\u0438\u0442\u0435\u0440\u0438\u0439 \u0434\u043e \u0440\u0430\u0431\u043e\u0442\u044b, \u0431\u044e\u0434\u0436\u0435\u0442, \u043d\u0435\u0442 \u043f\u0440\u044f\u043c\u043e\u0433\u043e \u0432\u043e\u0437\u0432\u0440\u0430\u0442\u0430 \u0432 Run, \u0432\u0435\u0440\u0434\u0438\u043a\u0442 Core.')
      },
      {
        id: 'r-s2', type: 'root', title: ftPick('\u00a72 Route (10 epics)', '\u00a72 \u041c\u0430\u0440\u0448\u0440\u0443\u0442 (10 \u044d\u043f\u0438\u043a\u043e\u0432)'),
        sub: 'stage:executor \u00b7 card_stays_in_epic',
        x: 665, y: 1340, epic: 'AGENTS.md \u00a72', lines: ftSectionLines(meta, 's2', 34), unit: 'lines',
        path: 'AGENTS.md', jumpTab: 'boards', jumpLabel: ftPick('10 Epics', '10 \u042d\u043f\u0438\u043a\u043e\u0432'), doc: FT_DOCS.e03,
        when: ftPick('When picking a route or returning a defect.', '\u041f\u0440\u0438 \u0432\u044b\u0431\u043e\u0440\u0435 \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u0430 \u0438\u043b\u0438 \u0432\u043e\u0437\u0432\u0440\u0430\u0442\u0435 \u0434\u0435\u0444\u0435\u043a\u0442\u0430.'),
        desc: ftPick('Single 3-echelon routing model: Echelon 1 production (9, 7), Echelon 2 cycle workshops (6, 5), Echelon 3 gateways & services (8, 3, 1, 2, 4, 10).', '\u0415\u0434\u0438\u043d\u0430\u044f 3-\u044d\u0448\u0435\u043b\u043e\u043d\u043d\u0430\u044f \u043c\u043e\u0434\u0435\u043b\u044c: \u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u043e (9, 7), \u0432\u043e\u043b\u043d\u044b \u0438 \u0430\u0443\u0434\u0438\u0442 (6, 5), \u0448\u043b\u044e\u0437\u044b \u0438 \u0441\u0435\u0440\u0432\u0438\u0441\u044b (8, 3, 1, 2, 4, 10).')
      },
      {
        id: 'r-s34', type: 'root', title: ftPick('\u00a73 Thresholds & \u00a74 Marker', '\u00a73 \u041f\u043e\u0440\u043e\u0433\u0438 \u0438 \u00a74 \u041c\u0430\u0440\u043a\u0435\u0440'),
        sub: ftPick('attempts \u00b7 volume \u00b7 factual spend', 'attempts \u00b7 volume \u00b7 spend \u043f\u043e \u0444\u0430\u043a\u0442\u0443'),
        x: 920, y: 1370, epic: 'AGENTS.md \u00a73\u20134', lines: ftSectionLines(meta, 's3_4', 27), unit: 'lines',
        path: 'AGENTS.md', jumpTab: 'models', jumpLabel: ftPick('Models', '\u041c\u043e\u0434\u0435\u043b\u0438'), doc: FT_DOCS.e01,
        when: ftPick('On handoff between nodes and cycle counting.', '\u041f\u0440\u0438 \u043f\u0435\u0440\u0435\u0434\u0430\u0447\u0435 \u043c\u0435\u0436\u0434\u0443 \u0443\u0437\u043b\u0430\u043c\u0438 \u0438 \u043f\u043e\u0434\u0441\u0447\u0451\u0442\u0435 \u043a\u0440\u0443\u0433\u0430.'),
        desc: ftPick('Two preset thresholds, factual spend tracking with no dollar caps, and 4 position markers.', '\u0414\u0432\u0430 \u043f\u043e\u0440\u043e\u0433\u0430, \u0444\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u0438\u0439 \u0443\u0447\u0451\u0442 \u0440\u0430\u0441\u0445\u043e\u0434\u0430 \u0431\u0435\u0437 \u0434\u043e\u043b\u043b\u0430\u0440\u043e\u0432\u044b\u0445 \u043a\u0430\u043f\u043e\u0432 \u0438 4 \u043c\u0430\u0440\u043a\u0435\u0440\u0430 \u043f\u043e\u0437\u0438\u0446\u0438\u0438.')
      },
      {
        id: 'r-s5', type: 'root', title: ftPick('\u00a75 Twenty prohibitions', '\u00a75 \u0414\u0432\u0430\u0434\u0446\u0430\u0442\u044c \u0437\u0430\u043f\u0440\u0435\u0442\u043e\u0432'),
        sub: ftPick('[Judgment] / [Hook-enforced] 1\u201320', '[Judgment] / [Hook-enforced] 1\u201320'),
        x: 1175, y: 1370, epic: 'AGENTS.md \u00a75', lines: ftSectionLines(meta, 's5', 29), unit: 'lines',
        path: 'AGENTS.md', jumpTab: 'guards', jumpLabel: ftPick('Guards', '\u0421\u0442\u0440\u0430\u0436\u0438'), doc: FT_DOCS.e03,
        when: ftPick('Hook-enforced prohibitions run automatically in the background.', '\u041f\u0440\u043e\u0432\u0435\u0440\u044f\u044e\u0442\u0441\u044f \u0445\u0443\u043a\u0430\u043c\u0438 \u0430\u0432\u0442\u043e\u043c\u0430\u0442\u0438\u0447\u0435\u0441\u043a\u0438 \u0432 \u0444\u043e\u043d\u0435.'),
        desc: ftPick('Permanent numbered invariants for safety, clean zones (16), scrubbing (17), ASCII code (19), and named codes (20).', '\u041f\u043e\u0441\u0442\u043e\u044f\u043d\u043d\u044b\u0435 \u043d\u043e\u043c\u0435\u0440\u0430 \u0437\u0430\u043f\u0440\u0435\u0442\u043e\u0432 \u0431\u0435\u0437\u043e\u043f\u0430\u0441\u043d\u043e\u0441\u0442\u0438, \u0447\u0438\u0441\u0442\u043e\u0442\u044b \u0437\u043e\u043d (16), \u0441\u043a\u0440\u0430\u0431\u0431\u0438\u043d\u0433\u0430 (17), ASCII-\u043a\u043e\u0434\u0430 (19) \u0438 \u0438\u043c\u0451\u043d (20).')
      },
      {
        id: 'r-s67', type: 'root', title: ftPick('\u00a76 Card & \u00a77 Board', '\u00a76 \u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 \u0438 \u00a77 \u0414\u043e\u0441\u043a\u0430'),
        sub: ftPick('5 fields \u00b7 6 Kit units \u00b7 Core close', '5 \u043f\u043e\u043b\u0435\u0439 \u00b7 6 \u0435\u0434. Kit \u00b7 \u0437\u0430\u043a\u0440\u044b\u0442\u0438\u0435 Core'),
        x: 1430, y: 1340, epic: 'AGENTS.md \u00a76\u20137', lines: ftSectionLines(meta, 's6_7', 16), unit: 'lines',
        path: 'AGENTS.md', jumpTab: 'cards', jumpLabel: ftPick('Cards', '\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0438'), doc: FT_DOCS.e03,
        when: ftPick('When creating, checking, or closing cards.', '\u041f\u0440\u0438 \u0441\u043e\u0437\u0434\u0430\u043d\u0438\u0438, \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0435 \u0438 \u0437\u0430\u043a\u0440\u044b\u0442\u0438\u0438 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438.'),
        desc: ftPick('Card format, 4 zones, generated mirrors (no hand edits), and batch closing by Core.', '\u0424\u043e\u0440\u043c\u0430\u0442 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438, 4 \u0437\u043e\u043d\u044b, \u0433\u0435\u043d\u0435\u0440\u0430\u0446\u0438\u044f \u0437\u0435\u0440\u043a\u0430\u043b \u0431\u0435\u0437 \u0440\u0443\u0447\u043d\u044b\u0445 \u043f\u0440\u0430\u0432\u043e\u043a \u0438 \u043f\u0430\u043a\u0435\u0442\u043d\u043e\u0435 \u0437\u0430\u043a\u0440\u044b\u0442\u0438\u0435 \u043a\u0440\u0443\u0433\u0430 \u0443\u0437\u043b\u043e\u043c Core.')
      },
      {
        id: 'r-boards', type: 'root', title: 'boards.json (v' + (meta.contractVersion || '2.0') + ')',
        sub: ftPick('10-epic machine contract', '\u041a\u043e\u043d\u0442\u0440\u0430\u043a\u0442 10 \u044d\u043f\u0438\u043a\u043e\u0432'),
        x: 1675, y: 1290, epic: ftPick('Machine contract', '\u041c\u0430\u0448\u0438\u043d\u043d\u044b\u0439 \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442'),
        lines: itemLines('r-boards', 362), unit: 'lines',
        path: itemPath('r-boards', '.forma/board/boards.json'),
        jumpTab: 'boards', jumpLabel: ftPick('10 Epics', '10 \u042d\u043f\u0438\u043a\u043e\u0432'), doc: FT_DOCS.e03,
        when: ftPick('Read by board scripts and hooks (0 LLM tokens).', '\u0427\u0438\u0442\u0430\u0435\u0442\u0441\u044f \u0441\u043a\u0440\u0438\u043f\u0442\u0430\u043c\u0438 \u0434\u043e\u0441\u043a\u0438 \u0438 \u0445\u0443\u043a\u0430\u043c\u0438 (0 \u0442\u043e\u043a\u0435\u043d\u043e\u0432).'),
        desc: ftPick('Single machine source of truth: 5 nodes + 5 helpers, stage chains, approval modes, triggers, and defaults.', '\u0415\u0434\u0438\u043d\u0441\u0442\u0432\u0435\u043d\u043d\u044b\u0439 \u043c\u0430\u0448\u0438\u043d\u043d\u044b\u0439 \u0438\u0441\u0442\u043e\u0447\u043d\u0438\u043a \u043f\u0440\u0430\u0432\u0434\u044b: 5 \u0443\u0437\u043b\u043e\u0432 + 5 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432, stage_chain, approval_mode, \u0442\u0440\u0438\u0433\u0433\u0435\u0440\u044b \u0438 \u0434\u0435\u0444\u043e\u043b\u0442\u044b.')
      },
      {
        id: 'r-project', type: 'root', title: 'PROJECT.md',
        sub: c.projectMdLines + ' ' + ftPick('lines \u00b7 editable defaults', '\u0441\u0442\u0440\u043e\u043a \u00b7 \u0438\u0437\u043c\u0435\u043d\u044f\u0435\u043c\u044b\u0435 \u0434\u0435\u0444\u043e\u043b\u0442\u044b'),
        x: 1915, y: 1225, epic: ftPick('Project config', '\u041a\u043e\u043d\u0444\u0438\u0433 \u043f\u0440\u043e\u0435\u043a\u0442\u0430'),
        lines: c.projectMdLines, unit: 'lines',
        path: itemPath('r-project', 'project/config/PROJECT.md'),
        jumpTab: 'core', jumpLabel: ftPick('Core & Arsenal', '\u042f\u0434\u0440\u043e \u0438 \u0430\u0440\u0441\u0435\u043d\u0430\u043b'), doc: FT_DOCS.e10,
        when: ftPick('Read at cycle start and when changing settings.', '\u0427\u0438\u0442\u0430\u0435\u0442\u0441\u044f \u043f\u0440\u0438 \u0441\u0442\u0430\u0440\u0442\u0435 \u0446\u0438\u043a\u043b\u0430 \u0438 \u0441\u043c\u0435\u043d\u0435 \u043d\u0430\u0441\u0442\u0440\u043e\u0435\u043a.'),
        desc: ftPick('Editable project defaults: thresholds, 10-epic table, Plumb thresholds, and per-engine model settings.', '\u0418\u0437\u043c\u0435\u043d\u044f\u0435\u043c\u044b\u0435 \u0434\u0435\u0444\u043e\u043b\u0442\u044b \u043f\u0440\u043e\u0435\u043a\u0442\u0430, \u0442\u0430\u0431\u043b\u0438\u0446\u0430 10 \u044d\u043f\u0438\u043a\u043e\u0432, \u043f\u043e\u0440\u043e\u0433\u0438 Plumb \u0438 \u043c\u043e\u0434\u0435\u043b\u0438 \u043f\u043e \u0434\u0432\u0438\u0436\u043a\u0430\u043c.')
      },
      {
        id: 'r-rules', type: 'root', title: 'RULES.md',
        sub: c.rulesMdLines + ' ' + ftPick('lines \u00b7 project rules', '\u0441\u0442\u0440\u043e\u043a \u00b7 \u043f\u0440\u0430\u0432\u0438\u043b\u0430 \u043f\u0440\u043e\u0435\u043a\u0442\u0430'),
        x: 2150, y: 1175, epic: ftPick('Project rules', '\u041f\u0440\u0430\u0432\u0438\u043b\u0430 \u043f\u0440\u043e\u0435\u043a\u0442\u0430'),
        lines: c.rulesMdLines, unit: 'lines',
        path: itemPath('r-rules', 'project/config/RULES.md'),
        jumpTab: 'laws', jumpLabel: ftPick('Laws', '\u0417\u0430\u043a\u043e\u043d\u044b'), doc: FT_DOCS.e10,
        when: ftPick('Read before work by nodes when present in the project.', '\u0427\u0438\u0442\u0430\u0435\u0442\u0441\u044f \u0443\u0437\u043b\u0430\u043c\u0438 \u043f\u0435\u0440\u0435\u0434 \u0440\u0430\u0431\u043e\u0442\u043e\u0439, \u0435\u0441\u043b\u0438 \u043f\u0440\u0438\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u0432 \u043f\u0440\u043e\u0435\u043a\u0442\u0435.'),
        desc: ftPick('Operational rules, allowed tools, prohibitions, and escalation rules specific to this project.', '\u041e\u043f\u0435\u0440\u0430\u0446\u0438\u043e\u043d\u043d\u044b\u0435 \u043f\u0440\u0430\u0432\u0438\u043b\u0430, \u0440\u0430\u0437\u0440\u0435\u0448\u0451\u043d\u043d\u044b\u0435 \u0438\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442\u044b, \u0437\u0430\u043f\u0440\u0435\u0442\u044b \u0438 \u044d\u0441\u043a\u0430\u043b\u0430\u0446\u0438\u044f \u043a\u043e\u043d\u043a\u0440\u0435\u0442\u043d\u043e\u0433\u043e \u043f\u0440\u043e\u0435\u043a\u0442\u0430.')
      },
      // 4 ZERO-TOKEN TOOLING CARDS
      {
        id: 'lz-skills', type: 'lazy',
        title: ftPick('Skills (' + c.skTotal + ')', '\u0421\u043a\u0438\u043b\u043b\u044b (' + c.skTotal + ')'),
        sub: c.skCore + ' core + ' + c.skProj + ' ' + ftPick('project', '\u043f\u0440\u043e\u0435\u043a\u0442'),
        x: 220, y: 810, lazy: true,
        epic: ftPick('On-demand', '\u041f\u043e \u0432\u043e\u0441\u0442\u0440\u0435\u0431\u043e\u0432\u0430\u043d\u043d\u043e\u0441\u0442\u0438'),
        readsLaw: ftPick('No', '\u041d\u0435\u0442'),
        lines: c.skTotal, unit: 'items',
        path: itemPath('g-skills', '.forma/skills, project/skills'),
        jumpTab: 'skills', jumpLabel: ftPick('Skills', '\u0421\u043a\u0438\u043b\u043b\u044b'), doc: FT_DOCS.e12,
        when: ftPick('ONLY when a node or Kit explicitly loads a skill. At rest = 0 tokens.', '\u0422\u041e\u041b\u042c\u041a\u041e \u043a\u043e\u0433\u0434\u0430 \u0443\u0437\u0435\u043b \u0438\u043b\u0438 Kit \u044f\u0432\u043d\u043e \u043f\u043e\u0434\u043a\u043b\u044e\u0447\u0430\u0435\u0442 \u043d\u0430\u0432\u044b\u043a. \u0412 \u043f\u0440\u043e\u0441\u0442\u043e\u0435 = 0 \u0442\u043e\u043a\u0435\u043d\u043e\u0432.'),
        desc: ftPick('Modular task skills across core (.forma/skills) and project (project/skills).', '\u041c\u043e\u0434\u0443\u043b\u044c\u043d\u044b\u0435 \u043d\u0430\u0432\u044b\u043a\u0438 \u0434\u043b\u044f \u043f\u0440\u0435\u0434\u043c\u0435\u0442\u043d\u044b\u0445 \u0437\u0430\u0434\u0430\u0447 \u0432 \u044f\u0434\u0440\u0435 (.forma/skills) \u0438 \u043f\u0440\u043e\u0435\u043a\u0442\u0435 (project/skills).')
      },
      {
        id: 'lz-scripts', type: 'lazy',
        title: ftPick('Scripts & board (' + c.scriptsLabel + ')', '\u0421\u043a\u0440\u0438\u043f\u0442\u044b \u0438 \u0434\u043e\u0441\u043a\u0430 (' + c.scriptsLabel + ')'),
        sub: ftPick('Deterministic \u00b7 0 LLM tokens', '\u0414\u0435\u0442\u0435\u0440\u043c\u0438\u043d\u0438\u0441\u0442\u0438\u043a\u0430 \u00b7 0 LLM-\u0442\u043e\u043a\u0435\u043d\u043e\u0432'),
        x: 495, y: 810, lazy: true, solo: true,
        epic: ftPick('On-demand', '\u041f\u043e \u0432\u043e\u0441\u0442\u0440\u0435\u0431\u043e\u0432\u0430\u043d\u043d\u043e\u0441\u0442\u0438'),
        readsLaw: ftPick('No (Node.js)', '\u041d\u0435\u0442 (Node.js)'),
        lines: c.scriptsTotal, unit: 'items',
        path: '.forma/scripts, .forma/board, .forma/verify',
        jumpTab: 'scripts', jumpLabel: ftPick('Scripts', '\u0421\u043a\u0440\u0438\u043f\u0442\u044b'), doc: FT_DOCS.e10,
        when: ftPick('Called on action: card-move, new-card, solo-edit, check-ready, slice-batch, preflight.', '\u0412\u044b\u0437\u044b\u0432\u0430\u044e\u0442\u0441\u044f \u043f\u043e \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u044e: card-move, new-card, solo-edit, check-ready, slice-batch, preflight.'),
        desc: ftPick('All routine board moves, model lookup, readiness checks, and tests run as zero-token code.', '\u0412\u0441\u044f \u0440\u0443\u0442\u0438\u043d\u0430 (\u0434\u0432\u0438\u0436\u0435\u043d\u0438\u0435 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a, \u043f\u043e\u0434\u0431\u043e\u0440 \u043c\u043e\u0434\u0435\u043b\u0438, \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0430 \u0433\u043e\u0442\u043e\u0432\u043d\u043e\u0441\u0442\u0438, \u0442\u0435\u0441\u0442\u044b) \u0432\u044b\u043d\u0435\u0441\u0435\u043d\u0430 \u0432 \u0431\u0435\u0441\u043f\u043b\u0430\u0442\u043d\u044b\u0439 \u043a\u043e\u0434.')
      },
      {
        id: 'lz-hooks', type: 'lazy',
        title: ftPick('Guards (' + c.rulesCnt + ' + ' + c.checksCnt + ' gates' + hooksSuffixEn + (c.wasmKb ? ' + WASM' : '') + ')', '\u0425\u0443\u043a\u0438-\u0441\u0442\u0440\u0430\u0436\u0438 (' + c.rulesCnt + ' + ' + c.checksCnt + ' \u0433\u0435\u0439\u0442\u043e\u0432' + hooksSuffixRu + (c.wasmKb ? ' + WASM' : '') + ')'),
        sub: ftPick('Background protection \u00b7 ' + (c.wasmKb ? c.wasmKb + ' wasm' : '0 tokens'), '\u0424\u043e\u043d\u043e\u0432\u0430\u044f \u0437\u0430\u0449\u0438\u0442\u0430 \u00b7 ' + (c.wasmKb ? c.wasmKb + ' wasm' : '0 \u0442\u043e\u043a\u0435\u043d\u043e\u0432')),
        x: 220, y: 945, lazy: true,
        epic: ftPick('On-demand', '\u041f\u043e \u0432\u043e\u0441\u0442\u0440\u0435\u0431\u043e\u0432\u0430\u043d\u043d\u043e\u0441\u0442\u0438'),
        readsLaw: ftPick('No (Rust/JS)', '\u041d\u0435\u0442 (Rust/JS)'),
        lines: c.rulesCnt + c.checksCnt + (c.engineHooks || 0), unit: 'items',
        path: hooksPath,
        jumpTab: 'guards', jumpLabel: ftPick('Guards', '\u0421\u0442\u0440\u0430\u0436\u0438'), doc: FT_DOCS.e03,
        when: ftPick('Silent while everything is valid. Fires ONLY on a prohibition violation.', '\u041c\u043e\u043b\u0447\u0430\u0442, \u043f\u043e\u043a\u0430 \u0432\u0441\u0451 \u0438\u0434\u0451\u0442 \u043f\u0440\u0430\u0432\u0438\u043b\u044c\u043d\u043e. \u0421\u0440\u0430\u0431\u0430\u0442\u044b\u0432\u0430\u044e\u0442 \u0422\u041e\u041b\u042c\u041a\u041e \u043f\u0440\u0438 \u043f\u043e\u043f\u044b\u0442\u043a\u0435 \u043d\u0430\u0440\u0443\u0448\u0438\u0442\u044c \u0437\u0430\u043f\u0440\u0435\u0442.'),
        desc: ftPick('Invisible background safety net powered by JS rules, board checks, and forma-core.wasm.', '\u041d\u0435\u0432\u0438\u0434\u0438\u043c\u0430\u044f \u0441\u0442\u0440\u0430\u0445\u043e\u0432\u043a\u0430 \u0432 \u0444\u043e\u043d\u0435: \u043f\u0440\u0430\u0432\u0438\u043b\u0430 JS, \u0433\u0435\u0439\u0442\u044b \u0434\u043e\u0441\u043a\u0438 \u0438 forma-core.wasm.')
      },
      {
        id: 'lz-runroles', type: 'lazy',
        title: ftPick('Run role catalog (' + c.rlTotal + ')', '\u041a\u0430\u0442\u0430\u043b\u043e\u0433 \u0440\u043e\u043b\u0435\u0439 Run (' + c.rlTotal + ')'),
        sub: c.rlBase + ' base + ' + c.rlCustom + ' custom \u00b7 1 card = 1 role',
        x: 495, y: 945, lazy: true, flow: true,
        epic: ftPick('On-demand', '\u041f\u043e \u0432\u043e\u0441\u0442\u0440\u0435\u0431\u043e\u0432\u0430\u043d\u043d\u043e\u0441\u0442\u0438'),
        readsLaw: ftPick('No (Core Execution Law)', '\u041d\u0435\u0442 (Core Execution Law)'),
        lines: c.rlTotal, unit: 'items',
        path: agentPath('run', '.forma/protocol/skills/forma/core/agents-canon/run'),
        jumpTab: 'roles', jumpLabel: ftPick('Roles', '\u0420\u043e\u043b\u0438'), doc: FT_DOCS.e08,
        when: ftPick('Sit on disk. Plumb picks ONE exact role per Epic 7 card; the rest never enter context.', '\u041b\u0435\u0436\u0430\u0442 \u043d\u0430 \u0434\u0438\u0441\u043a\u0435. Plumb \u0432\u044b\u0431\u0438\u0440\u0430\u0435\u0442 \u041e\u0414\u041d\u0423 \u0442\u043e\u0447\u043d\u0443\u044e \u0440\u043e\u043b\u044c \u2014 \u043e\u0441\u0442\u0430\u043b\u044c\u043d\u044b\u0435 \u0432 \u043a\u043e\u043d\u0442\u0435\u043a\u0441\u0442 \u043d\u0435 \u043f\u043e\u043f\u0430\u0434\u0430\u044e\u0442.'),
        desc: ftPick('Narrow executor profiles (code, tests, adapters, docs, media) grown on demand via Kit.', '\u0423\u0437\u043a\u0438\u0435 \u043f\u0440\u043e\u0444\u0438\u043b\u0438 \u0438\u0441\u043f\u043e\u043b\u043d\u0438\u0442\u0435\u043b\u0435\u0439 (\u043a\u043e\u0434, \u0442\u0435\u0441\u0442\u044b, \u0430\u0434\u0430\u043f\u0442\u0435\u0440\u044b, \u0434\u043e\u043a\u0438, \u043c\u0435\u0434\u0438\u0430). \u0420\u0430\u0441\u0442\u0443\u0442 \u0447\u0435\u0440\u0435\u0437 Kit.')
      },
      // 5 CONTROL NODES
      {
        id: 'n-intent', type: 'node', title: 'Intent',
        sub: ftPick('Epic 9 (results) \u00b7 Vision & solo', '\u042d\u043f\u0438\u043a 9 (results) \u00b7 \u041e\u0431\u0440\u0430\u0437 \u0438 \u0441\u043e\u043b\u043e'),
        x: 255, y: 540, startup: true, solo: true, flow: true,
        epic: 'Epic 9 results', readsLaw: ftPick('Yes (main session)', '\u0414\u0430 (\u0433\u043b\u0430\u0432\u043d\u0430\u044f \u0441\u0435\u0441\u0441\u0438\u044f)'),
        lines: itemLines('n-intent', 102), unit: 'lines',
        path: agentPath('intent.md', itemPath('n-intent', '.forma/protocol/skills/forma/core/agents-canon/intent.md')),
        jumpTab: 'nodes', jumpLabel: ftPick('Nodes 5+5', '\u0423\u0437\u043b\u044b 5+5'), doc: FT_DOCS.e09,
        when: ftPick('Always active as the main session. Handles short tasks solo; reads intent-session-start.md once.', '\u0412\u0441\u0435\u0433\u0434\u0430 \u0430\u043a\u0442\u0438\u0432\u0435\u043d \u043a\u0430\u043a \u0433\u043b\u0430\u0432\u043d\u0430\u044f \u0441\u0435\u0441\u0441\u0438\u044f. \u041a\u043e\u0440\u043e\u0442\u043a\u0438\u0435 \u0437\u0430\u0434\u0430\u0447\u0438 \u0434\u0435\u043b\u0430\u0435\u0442 \u0441\u043e\u043b\u043e; \u043d\u0430 \u0441\u0442\u0430\u0440\u0442\u0435 1 \u0440\u0430\u0437 \u0447\u0438\u0442\u0430\u0435\u0442 intent-session-start.md.'),
        desc: ftPick('Holds the end-image, runs simple tasks solo in Epic 9, accepts completed cards, and speaks to the human.', '\u0414\u0435\u0440\u0436\u0438\u0442 \u043e\u0431\u0440\u0430\u0437 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442\u0430, \u0432\u044b\u043f\u043e\u043b\u043d\u044f\u0435\u0442 \u043f\u0440\u043e\u0441\u0442\u044b\u0435 \u0437\u0430\u0434\u0430\u0447\u0438 \u0441\u043e\u043b\u043e \u0432 \u042d\u043f\u0438\u043a\u0435 9, \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u0433\u043e\u0442\u043e\u0432\u044b\u0435 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438 \u0438 \u043e\u0431\u0449\u0430\u0435\u0442\u0441\u044f \u0441 \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u043e\u043c.')
      },
      {
        id: 'n-spec', type: 'node', title: 'Spec',
        sub: ftPick('Epic 6 (discussion) \u00b7 Slicing & waves', '\u042d\u043f\u0438\u043a 6 (discussion) \u00b7 \u041d\u0430\u0440\u0435\u0437\u043a\u0430 \u0438 \u0432\u043e\u043b\u043d\u044b'),
        x: 615, y: 505, flow: true,
        epic: 'Epic 6 discussion (core_only)', readsLaw: ftPick('Yes', '\u0414\u0430'),
        lines: itemLines('n-spec', 108), unit: 'lines',
        path: agentPath('spec.md', itemPath('n-spec', '.forma/protocol/skills/forma/core/agents-canon/spec.md')),
        jumpTab: 'nodes', jumpLabel: ftPick('Nodes 5+5', '\u0423\u0437\u043b\u044b 5+5'), doc: FT_DOCS.e06,
        when: ftPick('Wakes ONLY when a task is large and needs wave slicing. Never called for solo edits.', '\u041f\u0440\u043e\u0441\u044b\u043f\u0430\u0435\u0442\u0441\u044f \u0422\u041e\u041b\u042c\u041a\u041e \u043d\u0430 \u043a\u0440\u0443\u043f\u043d\u044b\u0445 \u0437\u0430\u0434\u0430\u0447\u0430\u0445 \u0434\u043b\u044f \u043d\u0430\u0440\u0435\u0437\u043a\u0438 \u043d\u0430 \u0432\u043e\u043b\u043d\u044b. \u0414\u043b\u044f \u0441\u043e\u043b\u043e-\u0437\u0430\u0434\u0430\u0447 \u043d\u0435 \u0432\u044b\u0437\u044b\u0432\u0430\u0435\u0442\u0441\u044f.'),
        desc: ftPick('Slices goals into executable cards and waves for Epic 7 via slice-batch.cjs. Silent to the human.', '\u041d\u0430\u0440\u0435\u0437\u0430\u0435\u0442 \u0446\u0435\u043b\u0438 \u043d\u0430 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438 \u0438 \u0432\u043e\u043b\u043d\u044b \u0434\u043b\u044f \u042d\u043f\u0438\u043a\u0430 7. \u0421 \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u043e\u043c \u043d\u0435 \u0433\u043e\u0432\u043e\u0440\u0438\u0442.')
      },
      {
        id: 'n-kit', type: 'node', title: 'Kit',
        sub: ftPick('Epic 3 (protocol) \u00b7 Run roles gateway', '\u042d\u043f\u0438\u043a 3 (protocol) \u00b7 \u0428\u043b\u044e\u0437 \u0440\u043e\u043b\u0435\u0439 Run'),
        x: 975, y: 485, flow: true,
        epic: 'Epic 3 protocol (gateway)', readsLaw: ftPick('Yes', '\u0414\u0430'),
        lines: itemLines('n-kit', 97), unit: 'lines',
        path: agentPath('kit.md', itemPath('n-kit', '.forma/protocol/skills/forma/core/agents-canon/kit.md')),
        jumpTab: 'nodes', jumpLabel: ftPick('Nodes 5+5', '\u0423\u0437\u043b\u044b 5+5'), doc: FT_DOCS.e03,
        when: ftPick('Wakes ONLY on a Plumb miss or role/kit defect. Skipped completely when a role matches!', '\u041f\u0440\u043e\u0441\u044b\u043f\u0430\u0435\u0442\u0441\u044f \u0422\u041e\u041b\u042c\u041a\u041e \u043f\u0440\u0438 \u043f\u0440\u043e\u043c\u0430\u0445\u0435 Plumb \u0438\u043b\u0438 \u0434\u0435\u0444\u0435\u043a\u0442\u0435 \u0440\u043e\u043b\u0438/\u043a\u043e\u043c\u043f\u043b\u0435\u043a\u0442\u0430. \u0415\u0441\u043b\u0438 \u0440\u043e\u043b\u044c \u0441\u043e\u0432\u043f\u0430\u043b\u0430 \u2014 \u043f\u0440\u043e\u043f\u0443\u0441\u043a\u0430\u0435\u0442\u0441\u044f!'),
        desc: ftPick('Short gateway: creates and extends Run roles and clears the role quality gate back to Plumb.', '\u041a\u043e\u0440\u043e\u0442\u043a\u0438\u0439 \u0448\u043b\u044e\u0437: \u0441\u043e\u0437\u0434\u0430\u0451\u0442 \u0438 \u0440\u0430\u0441\u0448\u0438\u0440\u044f\u0435\u0442 \u0440\u043e\u043b\u0438 Run \u0438 \u043f\u0440\u043e\u0445\u043e\u0434\u0438\u0442 \u0433\u0435\u0439\u0442 \u043a\u0430\u0447\u0435\u0441\u0442\u0432\u0430 \u043e\u0431\u0440\u0430\u0442\u043d\u043e \u0432 Plumb.')
      },
      {
        id: 'n-run', type: 'node', title: 'Run',
        sub: ftPick('Epic 7 (channels) \u00b7 Production', '\u042d\u043f\u0438\u043a 7 (channels) \u00b7 \u041f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u043e'),
        x: 1335, y: 505, flow: true,
        epic: 'Epic 7 channels (human_on_accept)',
        readsLaw: tr('v3.forma.tree.run.readsLaw', 'No (omitClaudeMd + Core Execution Law)'),
        lines: itemLines('n-run', 84), unit: 'lines',
        path: agentPath('run.md', itemPath('n-run', '.forma/protocol/skills/forma/core/agents-canon/run.md')),
        jumpTab: 'nodes', jumpLabel: ftPick('Nodes 5+5', '\u0423\u0437\u043b\u044b 5+5'), doc: FT_DOCS.e07,
        when: ftPick('Wakes ONLY on Epic 7 production cards with one exact role profile from the catalog.', '\u041f\u0440\u043e\u0441\u044b\u043f\u0430\u0435\u0442\u0441\u044f \u0422\u041e\u041b\u042c\u041a\u041e \u043d\u0430 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430\u0445 \u042d\u043f\u0438\u043a\u0430 7 \u0441 1 \u043a\u043e\u043d\u043a\u0440\u0435\u0442\u043d\u043e\u0439 \u0440\u043e\u043b\u044c\u044e \u0438\u0437 \u043a\u0430\u0442\u0430\u043b\u043e\u0433\u0430.'),
        desc: ftPick('Lightweight isolated production executor: runs strictly by card + kit using inline Core Execution Law. No direct return to Run.', '\u041b\u0451\u0433\u043a\u0438\u0439 \u0438\u0437\u043e\u043b\u0438\u0440\u043e\u0432\u0430\u043d\u043d\u044b\u0439 \u0438\u0441\u043f\u043e\u043b\u043d\u0438\u0442\u0435\u043b\u044c: \u0440\u0430\u0431\u043e\u0442\u0430\u0435\u0442 \u0441\u0442\u0440\u043e\u0433\u043e \u043f\u043e \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0435 \u0438 Core Execution Law. \u041f\u0440\u044f\u043c\u043e\u0433\u043e \u0432\u043e\u0437\u0432\u0440\u0430\u0442\u0430 \u0432 Run \u043d\u0435\u0442.')
      },
      {
        id: 'n-core', type: 'node', title: 'Core',
        sub: ftPick('Epic 5 (balance) \u00b7 Cycle judge', '\u042d\u043f\u0438\u043a 5 (balance) \u00b7 \u0421\u0443\u0434\u044c\u044f \u043a\u0440\u0443\u0433\u0430'),
        x: 1675, y: 540, flow: true,
        epic: 'Epic 5 balance (human_on_verdict)', readsLaw: ftPick('Yes', '\u0414\u0430'),
        lines: itemLines('n-core', 75), unit: 'lines',
        path: agentPath('core.md', itemPath('n-core', '.forma/protocol/skills/forma/core/agents-canon/core.md')),
        jumpTab: 'nodes', jumpLabel: ftPick('Nodes 5+5', '\u0423\u0437\u043b\u044b 5+5'), doc: FT_DOCS.e05,
        when: ftPick('Wakes ONLY at cycle close, threshold breach, or service-contour alert.', '\u041f\u0440\u043e\u0441\u044b\u043f\u0430\u0435\u0442\u0441\u044f \u0422\u041e\u041b\u042c\u041a\u041e \u043f\u0440\u0438 \u0437\u0430\u043a\u0440\u044b\u0442\u0438\u0438 \u043a\u0440\u0443\u0433\u0430, \u0441\u0440\u0430\u0431\u0430\u0442\u044b\u0432\u0430\u043d\u0438\u0438 \u043f\u043e\u0440\u043e\u0433\u0430 \u0438\u043b\u0438 \u0430\u043b\u0435\u0440\u0442\u0435 \u0441\u0435\u0440\u0432\u0438\u0441\u0430.'),
        desc: ftPick('Audits the whole cycle against GOAL.md, closes cards in batch, and oversees Archivist, Describer, and Executor.', '\u0410\u0443\u0434\u0438\u0440\u0443\u0435\u0442 \u0431\u0430\u043b\u0430\u043d\u0441 \u043a\u0440\u0443\u0433\u0430 \u0446\u0435\u043b\u0438\u043a\u043e\u043c, \u0437\u0430\u043a\u0440\u044b\u0432\u0430\u0435\u0442 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438 \u043a\u0440\u0443\u0433\u0430 \u0438 \u043a\u0443\u0440\u0438\u0440\u0443\u0435\u0442 Archivist, Describer \u0438 Executor.')
      },
      // 5 WORKSHOP HELPERS
      {
        id: 'h-broker', type: 'helper', title: 'Broker',
        sub: ftPick('Epic 1 (analytics) \u00b7 Models', '\u042d\u043f\u0438\u043a 1 (analytics) \u00b7 \u041c\u043e\u0434\u0435\u043b\u0438'),
        x: 2095, y: 490, flow: true,
        epic: 'Epic 1 analytics (human_required)', readsLaw: ftPick('No (omitClaudeMd)', '\u041d\u0435\u0442 (omitClaudeMd)'),
        lines: itemLines('h-broker', 51), unit: 'lines',
        path: agentPath('broker.md', itemPath('h-broker', '.forma/protocol/skills/forma/core/agents-canon/broker.md')),
        jumpTab: 'models', jumpLabel: ftPick('Models', '\u041c\u043e\u0434\u0435\u043b\u0438'), doc: FT_DOCS.e01,
        when: ftPick('Routine runs at 0 tokens; LLM wakes only on missing key, model failure, or anomaly.', '\u0420\u0443\u0442\u0438\u043d\u0430 \u0438\u0434\u0451\u0442 \u0437\u0430 0 \u0442\u043e\u043a\u0435\u043d\u043e\u0432; LLM-\u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a \u043f\u0440\u043e\u0441\u044b\u043f\u0430\u0435\u0442\u0441\u044f \u0442\u043e\u043b\u044c\u043a\u043e \u043f\u0440\u0438 \u0430\u043d\u043e\u043c\u0430\u043b\u0438\u0438.'),
        desc: ftPick('Manages model presets and economy index. Feeds Spec and Run.', '\u041d\u0430\u0441\u0442\u0440\u0430\u0438\u0432\u0430\u0435\u0442 \u043c\u043e\u0434\u0435\u043b\u0438, \u043f\u0440\u0435\u0441\u0435\u0442\u044b \u0438 \u044d\u043a\u043e\u043d\u043e\u043c\u0438\u043a\u0443. \u041f\u0438\u0442\u0430\u0435\u0442 Spec \u0438 Run.')
      },
      {
        id: 'h-plumb', type: 'helper', title: 'Plumb',
        sub: ftPick('Epic 8 (competencies) \u00b7 Role match', '\u042d\u043f\u0438\u043a 8 (competencies) \u00b7 \u041f\u043e\u0434\u0431\u043e\u0440 \u0440\u043e\u043b\u0438'),
        x: 2095, y: 615, flow: true,
        epic: 'Epic 8 competencies (gateway)', readsLaw: ftPick('No (omitClaudeMd)', '\u041d\u0435\u0442 (omitClaudeMd)'),
        lines: itemLines('h-plumb', 48), unit: 'lines',
        path: agentPath('plumb.md', itemPath('h-plumb', '.forma/protocol/skills/forma/core/agents-canon/plumb.md')),
        jumpTab: 'roles', jumpLabel: ftPick('Roles', '\u0420\u043e\u043b\u0438'), doc: FT_DOCS.e08,
        when: ftPick('Wakes when sending a card to Epic 7 to pick the best-matching role in one light call.', '\u041f\u0440\u043e\u0441\u044b\u043f\u0430\u0435\u0442\u0441\u044f \u043f\u0440\u0438 \u043e\u0442\u043f\u0440\u0430\u0432\u043a\u0435 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438 \u0432 \u042d\u043f\u0438\u043a 7: \u043f\u0440\u043e\u0432\u0435\u0440\u044f\u0435\u0442 \u0441\u043e\u0432\u043f\u0430\u0434\u0435\u043d\u0438\u0435 \u0440\u043e\u043b\u0438.'),
        desc: ftPick('Short gateway helper: match -> Run (skips Kit), miss -> Kit, unclear -> Spec.', '\u041a\u043e\u0440\u043e\u0442\u043a\u0438\u0439 \u0448\u043b\u044e\u0437-\u0438\u0437\u043c\u0435\u0440\u0438\u0442\u0435\u043b\u044c: \u0441\u043e\u0432\u043f\u0430\u043b\u043e -> Run (\u043c\u0438\u043d\u0443\u044f Kit), \u043f\u0440\u043e\u043c\u0430\u0445 -> Kit, \u043d\u0435\u044f\u0441\u043d\u043e\u0441\u0442\u044c -> Spec.')
      },
      {
        id: 'h-archivist', type: 'helper', title: 'Archivist',
        sub: ftPick('Epic 2 (structure) \u00b7 Docs', '\u042d\u043f\u0438\u043a 2 (structure) \u00b7 \u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f'),
        x: 2095, y: 740,
        epic: 'Epic 2 structure (under Core)', readsLaw: ftPick('No (omitClaudeMd)', '\u041d\u0435\u0442 (omitClaudeMd)'),
        lines: itemLines('h-archivist', 42), unit: 'lines',
        path: agentPath('archivist.md', itemPath('h-archivist', '.forma/protocol/skills/forma/core/agents-canon/archivist.md')),
        jumpTab: 'processes', jumpLabel: ftPick('Contours', '\u041a\u043e\u043d\u0442\u0443\u0440\u044b'), doc: FT_DOCS.e02,
        when: ftPick('Wakes on cycle interval or goal close. Never interrupts daily work.', '\u041f\u0440\u043e\u0441\u044b\u043f\u0430\u0435\u0442\u0441\u044f \u043f\u043e \u0438\u043d\u0442\u0435\u0440\u0432\u0430\u043b\u0443 \u0438\u043b\u0438 \u043f\u0440\u0438 \u0437\u0430\u043a\u0440\u044b\u0442\u0438\u0438 \u0446\u0435\u043b\u0438.'),
        desc: ftPick('Consolidates project docs from closed cards. Alert-only under Core.', '\u0421\u043e\u0431\u0438\u0440\u0430\u0435\u0442 \u0438 \u043a\u043e\u043d\u0441\u043e\u043b\u0438\u0434\u0438\u0440\u0443\u0435\u0442 \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044e \u043f\u043e \u0437\u0430\u043a\u0440\u044b\u0442\u044b\u043c \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430\u043c. \u041f\u043e\u0434 Core.')
      },
      {
        id: 'h-describer', type: 'helper', title: 'Describer',
        sub: ftPick('Epic 4 (resources) \u00b7 Asset index', '\u042d\u043f\u0438\u043a 4 (resources) \u00b7 \u0418\u043d\u0434\u0435\u043a\u0441 \u0430\u043a\u0442\u0438\u0432\u043e\u0432'),
        x: 2095, y: 865,
        epic: 'Epic 4 resources (under Core)', readsLaw: ftPick('No (omitClaudeMd)', '\u041d\u0435\u0442 (omitClaudeMd)'),
        lines: itemLines('h-describer', 60), unit: 'lines',
        path: agentPath('asset-describer.md', itemPath('h-describer', '.forma/protocol/skills/forma/core/agents-canon/asset-describer.md')),
        jumpTab: 'processes', jumpLabel: ftPick('Contours', '\u041a\u043e\u043d\u0442\u0443\u0440\u044b'), doc: FT_DOCS.e04,
        when: ftPick('Wakes ONLY when unindexed assets appear (assets.unindexed).', '\u041f\u0440\u043e\u0441\u044b\u043f\u0430\u0435\u0442\u0441\u044f \u0422\u041e\u041b\u042c\u041a\u041e \u043f\u0440\u0438 \u043f\u043e\u044f\u0432\u043b\u0435\u043d\u0438\u0438 \u043d\u0435\u0438\u043d\u0434\u0435\u043a\u0441\u0438\u0440\u043e\u0432\u0430\u043d\u043d\u044b\u0445 \u0430\u043a\u0442\u0438\u0432\u043e\u0432.'),
        desc: ftPick('Describes and indexes assets into resource graphs on a lightweight model.', '\u041e\u043f\u0438\u0441\u044b\u0432\u0430\u0435\u0442 \u0438 \u0438\u043d\u0434\u0435\u043a\u0441\u0438\u0440\u0443\u0435\u0442 \u0430\u043a\u0442\u0438\u0432\u044b \u0432 \u0433\u0440\u0430\u0444\u044b \u0440\u0435\u0441\u0443\u0440\u0441\u043e\u0432 \u043d\u0430 \u043b\u0451\u0433\u043a\u043e\u0439 \u043c\u043e\u0434\u0435\u043b\u0438.')
      },
      {
        id: 'h-executor', type: 'helper', title: 'Executor',
        sub: ftPick('Epic 10 (template) \u00b7 Hygiene & gates', '\u042d\u043f\u0438\u043a 10 (template) \u00b7 \u0413\u0438\u0433\u0438\u0435\u043d\u0430 \u0438 \u0433\u0435\u0439\u0442\u044b'),
        x: 2095, y: 990,
        epic: 'Epic 10 template (core_only)', readsLaw: ftPick('No (omitClaudeMd)', '\u041d\u0435\u0442 (omitClaudeMd)'),
        lines: itemLines('h-executor', 111), unit: 'lines',
        path: agentPath('executor.md', itemPath('h-executor', '.forma/protocol/skills/forma/core/agents-canon/executor.md')),
        jumpTab: 'guards', jumpLabel: ftPick('Guards', '\u0421\u0442\u0440\u0430\u0436\u0438'), doc: FT_DOCS.e10,
        when: ftPick('Scripts run at 0 tokens; LLM wakes on failing tests, hygiene checks, or template export.', '\u0421\u043a\u0440\u0438\u043f\u0442\u044b \u0438\u0434\u0443\u0442 \u0437\u0430 0 \u0442\u043e\u043a\u0435\u043d\u043e\u0432; LLM \u043f\u0440\u043e\u0441\u044b\u043f\u0430\u0435\u0442\u0441\u044f \u043d\u0430 \u0440\u0430\u0437\u0431\u043e\u0440\u0435 \u043f\u0430\u0434\u0435\u043d\u0438\u0439, \u0433\u0438\u0433\u0438\u0435\u043d\u0435 \u0438\u043b\u0438 \u044d\u043a\u0441\u043f\u043e\u0440\u0442\u0435 \u0448\u0430\u0431\u043b\u043e\u043d\u0430.'),
        desc: ftPick('Project hygiene, config checks, test suites, and template export under Core.', '\u0413\u0438\u0433\u0438\u0435\u043d\u0430 \u043f\u0440\u043e\u0435\u043a\u0442\u0430, \u043f\u043e\u0440\u044f\u0434\u043e\u043a \u043a\u043e\u043d\u0444\u0438\u0433\u043e\u0432, \u0441\u044c\u044e\u0442\u044b \u0438 \u044d\u043a\u0441\u043f\u043e\u0440\u0442 \u0448\u0430\u0431\u043b\u043e\u043d\u0430 \u043f\u043e\u0434 Core.')
      }
    ];

    var edges = [
      ['r-orient', 'agents', 'root'], ['r-s1', 'agents', 'root'], ['r-s2', 'agents', 'root'],
      ['r-s34', 'agents', 'root'], ['r-s5', 'agents', 'root'], ['r-s67', 'agents', 'root'],
      ['r-boards', 'agents', 'root'], ['r-project', 'agents', 'root'], ['r-rules', 'agents', 'root'],
      ['r-engine8', 'agents', 'startup'],
      ['agents', 'n-intent', 'node'], ['agents', 'n-spec', 'node'], ['agents', 'n-kit', 'node'],
      ['agents', 'n-run', 'node'], ['agents', 'n-core', 'node'],
      ['n-intent', 'n-spec', 'flow'], ['n-spec', 'h-plumb', 'flow'],
      ['h-plumb', 'n-run', 'flow'], ['h-plumb', 'n-kit', 'flow'], ['n-kit', 'h-plumb', 'flow'],
      ['n-run', 'n-intent', 'flow'], ['n-intent', 'n-core', 'flow'],
      ['r-boards', 'h-broker', 'helper'], ['h-broker', 'n-spec', 'helper'], ['h-broker', 'n-run', 'helper'],
      ['n-core', 'h-archivist', 'helper'], ['n-core', 'h-describer', 'helper'], ['n-core', 'h-executor', 'helper'],
      ['h-describer', 'n-run', 'helper'],
      ['lz-skills', 'n-intent', 'lazy'], ['lz-skills', 'n-kit', 'lazy'],
      ['lz-scripts', 'n-intent', 'lazy'], ['lz-scripts', 'h-executor', 'lazy'],
      ['lz-hooks', 'agents', 'lazy'], ['lz-runroles', 'n-run', 'lazy'], ['lz-runroles', 'h-plumb', 'lazy']
    ];

    // Dynamically populate live on-demand leaves (16 in v0.1.7)
    var extraIdx = 0;
    c.leaves.forEach(function (lf) {
      var name = String(lf.title || '');
      var lm = FT_LEAF_META[name] || null;
      var owners = Array.isArray(lf.owners) ? lf.owners : [];
      var ownerId = lm ? lm.owner : (owners.indexOf('n-core') !== -1 ? 'n-core' : owners.indexOf('n-kit') !== -1 ? 'n-kit' : owners.indexOf('n-spec') !== -1 ? 'n-spec' : 'n-intent');
      var lx = lm ? lm.x : (1360 + (extraIdx % 2) * 235);
      var ly = lm ? lm.y : (120 + Math.floor(extraIdx / 2) * 78);
      if (!lm) extraIdx += 1;
      var id = lf.id || ('od-' + name.replace(/[^a-z0-9]/gi, '-'));
      var linesNum = lf.lines || 0;
      cards.push({
        id: id, type: 'leaf', title: name,
        sub: (lm ? ftPick(lm.subEn, lm.subRu) : ftPick('On-demand', '\u041f\u043e \u0441\u043e\u0431\u044b\u0442\u0438\u044e')) + (linesNum ? ' \u00b7 ' + linesNum + ' ' + ftPick('L', '\u0441\u0442\u0440.') : ''),
        x: lx, y: ly, lines: linesNum, unit: 'lines',
        epic: ftPick('On-demand leaf', 'On-demand \u043b\u0438\u0441\u0442'),
        path: agentsDir ? (agentsDir + '/on-demand/' + name) : (lf.path || ('.forma/protocol/skills/forma/core/agents-canon/on-demand/' + name)),
        jumpTab: 'laws', jumpLabel: ftPick('Laws', '\u0417\u0430\u043a\u043e\u043d\u044b'),
        doc: lm ? lm.doc : FT_DOCS.e03,
        when: lm ? ftPick(lm.whenEn, lm.whenRu) : ftPick('Loaded only when its owning node triggers it (0 tokens at rest).', '\u0417\u0430\u0433\u0440\u0443\u0436\u0430\u0435\u0442\u0441\u044f \u0442\u043e\u043b\u044c\u043a\u043e \u043f\u043e \u0441\u043e\u0431\u044b\u0442\u0438\u044e \u0443\u0437\u043b\u0430-\u0432\u043b\u0430\u0434\u0435\u043b\u044c\u0446\u0430 (0 \u0442\u043e\u043a\u0435\u043d\u043e\u0432 \u0432 \u043f\u0440\u043e\u0441\u0442\u043e\u0435).'),
        desc: lm ? ftPick(lm.descEn, lm.descRu) : ftPick('On-demand protocol procedure loaded only when needed.', '\u041f\u0440\u043e\u0446\u0435\u0434\u0443\u0440\u0430 \u043f\u0440\u043e\u0442\u043e\u043a\u043e\u043b\u0430 \u043f\u043e \u0432\u043e\u0441\u0442\u0440\u0435\u0431\u043e\u0432\u0430\u043d\u043d\u043e\u0441\u0442\u0438.')
      });
      edges.push([ownerId, id, 'leaf']);
    });

    var cardById = {};
    cards.forEach(function (it) { cardById[it.id] = it; });
    return { model: model, counts: c, cards: cards, byId: cardById, edges: edges };
  }

  function ftMatchFilter(it, mode) {
    if (mode === 'all') return true;
    if (mode === 'startup') return !!it.startup;
    if (mode === 'solo') return !!it.solo;
    if (mode === 'flow') return !!it.flow;
    if (mode === 'helpers') return it.type === 'helper' || it.id === 'r-boards' || it.id === 'n-core';
    if (mode === 'lazy') return !!it.lazy || it.type === 'leaf' || it.id === 'agents';
    return true;
  }

  function ftMatchSearch(it, q) {
    if (!q) return true;
    var hay = (it.title + ' ' + it.sub + ' ' + (it.epic || '') + ' ' + (it.when || '') + ' ' + (it.desc || '') + ' ' + (it.path || '')).toLowerCase();
    return hay.indexOf(q) !== -1;
  }

  function ftBuildInspectorHtml(graph, selectedId) {
    var c = graph.counts;
    var it = selectedId ? graph.byId[selectedId] : null;
    if (!it) {
      var whyStart = tr('v3.forma.tree.insp.whyStart', 'At startup, exactly {files} files (~{startup} lines) load: {f1} + {f2} + {f3}.', {
        files: 3, startup: c.startupLines, f1: '<code>AGENTS.md</code>', f2: '<code>' + esc(c.eng8Title) + '</code>', f3: '<code>' + esc(c.intentPath) + '</code>'
      });
      var whySolo = esc(tr('v3.forma.tree.insp.whySolo', 'A short task runs solo in Epic 9 without Spec, Kit, Plumb, or waves.'));
      var whyLazy = esc(tr('v3.forma.tree.insp.whyLazy', 'Skills ({skills}), scripts ({scripts}), guards/gates ({hooks}), Run roles ({roles}), and on-demand leaves ({leaves}) sit on disk at 0 tokens.', {
        skills: c.skTotal, scripts: c.scriptsLabel, hooks: c.rulesCnt + '+' + c.checksCnt, roles: c.rlTotal, leaves: c.leavesCount
      }));
      return '<h2>' + esc(tr('v3.forma.tree.insp.defaultTitle', 'On-demand principle')) + '</h2>' +
        '<div class="ft2-sec ft2-when-box"><h3>' + esc(tr('v3.forma.tree.insp.whyTitle', 'Why the system stays light')) + '</h3>' +
          '\u2022 ' + whyStart.replace(/&lt;(\/?code)&gt;/g, '<$1>') + '<br>' +
          '\u2022 ' + whySolo + '<br>' +
          '\u2022 ' + whyLazy +
        '</div>' +
        '<div class="ft2-sec"><h3>' + esc(tr('v3.forma.tree.insp.openTitle', 'Explore any section')) + '</h3>' +
          esc(tr('v3.forma.tree.insp.openBody', 'Click any node on the tree to see when it activates, its verified path, a dashboard tab button, and a docs link.')) +
        '</div>';
    }

    var relIds = [];
    var seen = {};
    graph.edges.forEach(function (e) {
      if (e[0] === it.id && !seen[e[1]] && graph.byId[e[1]]) { seen[e[1]] = true; relIds.push(e[1]); }
      else if (e[1] === it.id && !seen[e[0]] && graph.byId[e[0]]) { seen[e[0]] = true; relIds.push(e[0]); }
    });
    var typeLbl = tr('v3.forma.tree.type.' + it.type, it.type);
    var unitLbl = it.unit === 'items' ? tr('v3.forma.tree.unit.items', 'items') : tr('v3.forma.tree.unit.lines', 'lines');
    var docLbl = it.doc ? (ftIsRu() ? it.doc.ru : it.doc.en) : '';

    return '<h2>' + esc(it.title) + '</h2>' +
      (it.jumpTab ? '<button type="button" class="ft2-cta" data-forma-jump="' + esc(it.jumpTab) + '"><span>' + esc(tr('v3.forma.tree.insp.jump', 'Open section: {label}', { label: it.jumpLabel || it.jumpTab })) + '</span><span>\u2192</span></button>' : '') +
      (it.doc ? '<a class="ft2-doc-link" href="' + esc(it.doc.url) + '" target="_blank" rel="noopener">' + esc(tr('v3.forma.tree.insp.docsLink', 'Docs: {label}', { label: docLbl })) + ' \u2197</a>' : '') +
      '<div class="ft2-meta-grid">' +
        '<div class="ft2-meta-box"><div class="k">' + esc(tr('v3.forma.tree.insp.layer', 'Layer')) + '</div><div class="v">' + esc(typeLbl) + '</div></div>' +
        '<div class="ft2-meta-box"><div class="k">' + esc(tr('v3.forma.tree.insp.size', 'Size')) + '</div><div class="v">' + esc(String(it.lines || 0) + ' ' + unitLbl) + '</div></div>' +
        (it.epic ? '<div class="ft2-meta-box"><div class="k">' + esc(tr('v3.forma.tree.insp.epic', 'Epic / Zone')) + '</div><div class="v">' + esc(it.epic) + '</div></div>' : '') +
        (it.readsLaw ? '<div class="ft2-meta-box"><div class="k">' + esc(tr('v3.forma.tree.insp.readsLaw', 'Reads AGENTS.md')) + '</div><div class="v">' + esc(it.readsLaw) + '</div></div>' : '') +
      '</div>' +
      (it.when ? '<div class="ft2-sec ft2-when-box"><h3>' + esc(tr('v3.forma.tree.insp.when', 'When it activates (on-demand)')) + '</h3>' + esc(it.when) + '</div>' : '') +
      '<div class="ft2-sec"><h3>' + esc(tr('v3.forma.tree.insp.desc', 'Purpose')) + '</h3>' + esc(it.desc) + '</div>' +
      '<div class="ft2-sec"><h3>' + esc(tr('v3.forma.tree.insp.path', 'Path')) + '</h3><code class="ft2-path">' + esc(it.path) + '</code></div>' +
      '<div class="ft2-sec"><h3>' + esc(tr('v3.forma.tree.insp.links', 'Links ({n})', { n: relIds.length })) + '</h3>' +
        '<div class="ft2-rel-list">' + relIds.map(function (rid) {
          return '<button type="button" class="ft2-rel-tag" data-ft-sel="' + esc(rid) + '">' + esc(graph.byId[rid].title) + '</button>';
        }).join('') + '</div>' +
      '</div>';
  }

  function ftEdgePathD(a, b) {
    var mx = (a.x + b.x) / 2;
    var my = (a.y + b.y) / 2;
    return 'M ' + a.x + ' ' + a.y + ' Q ' + a.x + ' ' + my + ', ' + mx + ' ' + my + ' T ' + b.x + ' ' + b.y;
  }

  function renderFormaTree(forma, nodes) {
    var graph = ftBuildOrganicGraph(forma, nodes);
    var c = graph.counts;
    var meta = c.meta || {};
    var drift = meta.versionDrift === true;
    var flt = formaUi.treeFilter || 'all';
    var q = String(formaUi.treeSearch || '').trim().toLowerCase();
    var selId = (formaUi.treeSelected && graph.byId[formaUi.treeSelected]) ? formaUi.treeSelected : null;

    var relSet = {};
    if (selId) {
      relSet[selId] = true;
      graph.edges.forEach(function (e) {
        if (e[0] === selId || e[1] === selId) { relSet[e[0]] = true; relSet[e[1]] = true; }
      });
    }

    var edgeColors = { root: '#a78bfa', startup: '#72d49e', node: '#86b4ff', flow: '#ff6a1a', helper: '#72d49e', lazy: '#60a5fa', leaf: '#7d7266' };
    var edgesSvg = graph.edges.map(function (e) {
      var a = graph.byId[e[0]], b = graph.byId[e[1]], kind = e[2];
      if (!a || !b) return '';
      var op = kind === 'leaf' || kind === 'lazy' ? '0.26' : '0.56';
      var sw = (kind === 'node' || kind === 'startup' || kind === 'flow') ? '2.4' : kind === 'helper' ? '1.8' : '1.3';
      if (selId) {
        var hit = e[0] === selId || e[1] === selId;
        op = hit ? '0.95' : '0.08';
        sw = hit ? '3' : '1.2';
      } else if (flt !== 'all') {
        var ok = ftMatchFilter(a, flt) && ftMatchFilter(b, flt);
        op = ok ? (kind === 'leaf' ? '0.32' : '0.78') : '0.06';
        sw = ok && (kind === 'flow' || kind === 'startup') ? '3' : '1.5';
      }
      var dash = kind === 'helper' ? ' stroke-dasharray="6 5"' : kind === 'lazy' ? ' stroke-dasharray="3 5"' : '';
      return '<path data-ft-ea="' + esc(e[0]) + '" data-ft-eb="' + esc(e[1]) + '" data-ft-ek="' + esc(kind) + '" d="' + ftEdgePathD(a, b) + '" fill="none" stroke="' + (edgeColors[kind] || '#756858') + '" stroke-width="' + sw + '" stroke-opacity="' + op + '"' + dash + '/>';
    }).join('');

    var cardsHtml = graph.cards.map(function (it) {
      var badge = it.startup
        ? '<span class="ft2-pill start">' + esc(tr('v3.forma.tree.pill.start', 'START')) + '</span>'
        : it.type === 'node'
          ? '<span class="ft2-pill node">' + esc(tr('v3.forma.tree.pill.node', 'NODE')) + '</span>'
          : it.type === 'helper'
            ? '<span class="ft2-pill helper">' + esc(tr('v3.forma.tree.pill.json', 'JSON')) + '</span>'
            : it.type === 'lazy'
              ? '<span class="ft2-pill lazy">' + esc(tr('v3.forma.tree.pill.lazy', '0 TOK.')) + '</span>'
              : '';
      var isSel = selId === it.id;
      var dim = false;
      if (q) dim = !ftMatchSearch(it, q);
      else if (selId) dim = !relSet[it.id];
      else if (flt !== 'all') dim = !ftMatchFilter(it, flt);

      return '<button type="button" class="ft2-card ' + esc(it.type) + (isSel ? ' selected' : '') + (dim ? ' dimmed' : '') + '" data-ft-card="' + esc(it.id) + '" style="left:' + it.x + 'px;top:' + it.y + 'px;">' +
        '<div class="ft2-card-top"><div class="ft2-card-title">' + esc(it.title) + '</div>' + badge + '</div>' +
        '<div class="ft2-card-sub">' + esc(it.sub) + '</div>' +
      '</button>';
    }).join('');

    var filters = [
      { id: 'all', lbl: tr('v3.forma.tree.flt.all', 'All tree'), cls: '' },
      { id: 'startup', lbl: tr('v3.forma.tree.flt.startup', 'Startup (~{n} lines)', { n: c.startupLines }), cls: ' start' },
      { id: 'solo', lbl: tr('v3.forma.tree.flt.solo', 'Solo (Epic 9)'), cls: ' start' },
      { id: 'flow', lbl: tr('v3.forma.tree.flt.flow', 'Complex task'), cls: '' },
      { id: 'helpers', lbl: tr('v3.forma.tree.flt.helpers', '5 Helpers (JSON)'), cls: '' },
      { id: 'lazy', lbl: tr('v3.forma.tree.flt.lazy', '0 tokens at rest'), cls: '' }
    ];
    var filterBtns = filters.map(function (f) {
      return '<button type="button" class="ft2-chip' + f.cls + (flt === f.id ? ' active' : '') + '" data-ft-filter="' + esc(f.id) + '">' + esc(f.lbl) + '</button>';
    }).join('');

    var verBadge = meta.protocolVersion
      ? '<span class="ft2-badge ver">v' + esc(meta.protocolVersion) + '</span>'
      : '';
    var driftBadge = drift
      ? '<span class="ft2-badge drift" data-ftree-drift="1">' + esc(tr('v3.forma.tree.versionDrift', 'Version drift: protocol v{p} vs manifest v{m}', { p: meta.protocolVersion || '?', m: meta.manifestVersion || '?' })) + '</span>'
      : '';

    var engineSelectHtml = '';
    if (Array.isArray(c.enginesList) && c.enginesList.length) {
      engineSelectHtml = '<label class="ft2-engine-wrap">' +
        '<span>' + esc(tr('v3.forma.tree.engineLabel', 'Engine:')) + '</span>' +
        '<select class="ft2-engine-select" data-ft2-engine="1">' +
          c.enginesList.map(function (eng) {
            var lbl = eng.title + (eng.dormant ? ' (dormant)' : '');
            return '<option value="' + esc(eng.id) + '"' + (eng.id === c.engineId ? ' selected' : '') + '>' + esc(lbl) + '</option>';
          }).join('') +
        '</select>' +
      '</label>';
    }

    var tx = typeof formaUi.treeTx === 'number' ? formaUi.treeTx : 20;
    var ty = typeof formaUi.treeTy === 'number' ? formaUi.treeTy : 10;
    var sc = typeof formaUi.treeScale === 'number' ? formaUi.treeScale : 0.56;

    return '<div class="ft2-wrap" id="v3ft-root" data-ft2-root="1">' +
      '<div class="ft2-header">' +
        '<div class="ft2-brand">' +
          '<span>' + esc(tr('v3.forma.tree.title', 'Forma Tree')) + '</span>' +
          '<span class="ft2-badge">' + esc(tr('v3.forma.tree.badge', '5+5 \u00b7 On-demand principle')) + '</span>' +
          verBadge + driftBadge +
        '</div>' +
        engineSelectHtml +
        '<div class="ft2-controls">' + filterBtns + '</div>' +
        '<div class="ft2-search">' +
          '<input id="v3ft-search" type="search" value="' + esc(formaUi.treeSearch || '') + '" placeholder="' + esc(tr('v3.forma.tree.searchPh', 'Search node, trigger, file...')) + '">' +
          '<button type="button" class="ft2-chip" id="v3ft-fit">' + esc(tr('v3.forma.tree.fit', 'Fit')) + '</button>' +
          '<button type="button" class="ft2-chip" id="v3ft-zin">+</button>' +
          '<button type="button" class="ft2-chip" id="v3ft-zout">\u2212</button>' +
        '</div>' +
      '</div>' +
      (graph.model.isFallback ? '<div class="v3ggf-note" style="margin:8px 12px 0;">' + esc(tr('v3.forma.tree.fallbackNote', 'Live treeModel unavailable; showing fallback summary.')) + '</div>' : '') +
      '<div class="ft2-main">' +
        '<div class="ft2-stage" id="v3ft-stage">' +
          '<div class="ft2-world" id="v3ft-world" style="transform:translate(' + tx + 'px,' + ty + 'px) scale(' + sc + ');">' +
            '<svg class="ft2-edges" id="v3ft-edges" viewBox="0 0 2400 1520">' + edgesSvg + '</svg>' +
            '<div class="ft2-zone" style="left:60px;top:46px;">' + esc(tr('v3.forma.tree.zone.crown', 'CROWN \u00b7 {n} ON-DEMAND LEAVES (EVENT-ONLY \u2014 0 TOKENS AT REST)', { n: c.leavesCount })) + '</div>' +
            '<div class="ft2-zone" style="left:60px;top:425px;">' + esc(tr('v3.forma.tree.zone.nodes', 'BRANCHES \u00b7 5 CONTROL NODES')) + '</div>' +
            '<div class="ft2-zone" style="left:1920px;top:425px;">' + esc(tr('v3.forma.tree.zone.helpers', 'ORBIT \u00b7 5 HELPERS (NO LAW \u00b7 STRICT JSON)')) + '</div>' +
            '<div class="ft2-zone" style="left:90px;top:735px;">' + esc(tr('v3.forma.tree.zone.lazy', 'ON-DEMAND TOOLING (0 TOKENS AT REST)')) + '</div>' +
            '<div class="ft2-zone" style="left:60px;top:1115px;">' + esc(tr('v3.forma.tree.zone.roots', 'ROOTS \u00b7 WHAT FEEDS THE SYSTEM (AGENTS.MD \u00a71\u20137 + BOARDS.JSON + PROJECT.MD + RULES.MD)')) + '</div>' +
            cardsHtml +
          '</div>' +
        '</div>' +
        '<aside class="ft2-inspector" id="v3ft-inspector">' + ftBuildInspectorHtml(graph, selId) + '</aside>' +
      '</div>' +
      '<div class="ft2-legend">' +
        '<span><i class="ft2-dot" style="background:var(--ft-trunk)"></i> ' + esc(tr('v3.forma.tree.legend.trunk', 'Trunk (AGENTS.md)')) + '</span>' +
        '<span><i class="ft2-dot" style="background:var(--ft-root)"></i> ' + esc(tr('v3.forma.tree.legend.root', 'Roots')) + '</span>' +
        '<span><i class="ft2-dot" style="background:var(--ft-node)"></i> ' + esc(tr('v3.forma.tree.legend.node', '5 Nodes')) + '</span>' +
        '<span><i class="ft2-dot" style="background:var(--ft-helper)"></i> ' + esc(tr('v3.forma.tree.legend.helper', '5 Helpers')) + '</span>' +
        '<span><i class="ft2-dot" style="background:var(--ft-lazy)"></i> ' + esc(tr('v3.forma.tree.legend.lazy', 'On-demand tooling (0 tokens)')) + '</span>' +
        '<span><i class="ft2-dot" style="background:var(--ft-leaf)"></i> ' + esc(tr('v3.forma.tree.legend.leaf', '{n} On-demand leaves', { n: c.leavesCount })) + '</span>' +
      '</div>' +
    '</div>';
  }

  function wireFormaTree(host, forma, nodes, st) {
    var rootEl = host && host.querySelector('#v3ft-root');
    if (!rootEl) return;
    var graph = ftBuildOrganicGraph(forma, nodes);
    var stage = rootEl.querySelector('#v3ft-stage');
    var world = rootEl.querySelector('#v3ft-world');
    var inspector = rootEl.querySelector('#v3ft-inspector');
    var searchInput = rootEl.querySelector('#v3ft-search');
    var edgeEls = Array.prototype.slice.call(rootEl.querySelectorAll('[data-ft-ea]'));
    var cardEls = Array.prototype.slice.call(rootEl.querySelectorAll('[data-ft-card]'));
    var filterBtns = Array.prototype.slice.call(rootEl.querySelectorAll('[data-ft-filter]'));

    function applyTransform() {
      if (world) world.style.transform = 'translate(' + formaUi.treeTx + 'px,' + formaUi.treeTy + 'px) scale(' + formaUi.treeScale + ')';
    }

    function fitView() {
      if (!stage) return;
      var r = stage.getBoundingClientRect();
      if (!r || !r.width || !r.height) return;
      var nextScale = Math.min(r.width / 2360, r.height / 1480) * 0.94;
      formaUi.treeScale = Math.max(0.28, Math.min(1.6, nextScale));
      formaUi.treeTx = (r.width - 2340 * formaUi.treeScale) / 2;
      formaUi.treeTy = (r.height - 1440 * formaUi.treeScale) / 2;
      applyTransform();
    }

    function updateSelectionVisuals() {
      var selId = (formaUi.treeSelected && graph.byId[formaUi.treeSelected]) ? formaUi.treeSelected : null;
      var flt = formaUi.treeFilter || 'all';
      var q = String(formaUi.treeSearch || '').trim().toLowerCase();
      var rel = {};
      if (selId) {
        rel[selId] = true;
        graph.edges.forEach(function (e) {
          if (e[0] === selId || e[1] === selId) { rel[e[0]] = true; rel[e[1]] = true; }
        });
      }
      cardEls.forEach(function (el) {
        var cid = el.getAttribute('data-ft-card');
        var it = graph.byId[cid];
        el.classList.toggle('selected', selId === cid);
        var dim = false;
        if (q) dim = !it || !ftMatchSearch(it, q);
        else if (selId) dim = !rel[cid];
        else if (flt !== 'all') dim = !it || !ftMatchFilter(it, flt);
        el.classList.toggle('dimmed', dim);
      });
      edgeEls.forEach(function (el) {
        var ea = el.getAttribute('data-ft-ea');
        var eb = el.getAttribute('data-ft-eb');
        var ek = el.getAttribute('data-ft-ek');
        if (selId) {
          var hit = ea === selId || eb === selId;
          el.setAttribute('stroke-opacity', hit ? '0.95' : '0.08');
          el.setAttribute('stroke-width', hit ? '3' : '1.2');
        } else if (flt !== 'all') {
          var ok = graph.byId[ea] && graph.byId[eb] && ftMatchFilter(graph.byId[ea], flt) && ftMatchFilter(graph.byId[eb], flt);
          el.setAttribute('stroke-opacity', ok ? (ek === 'leaf' ? '0.32' : '0.78') : '0.06');
          el.setAttribute('stroke-width', ok && (ek === 'flow' || ek === 'startup') ? '3' : '1.5');
        } else {
          el.setAttribute('stroke-opacity', (ek === 'leaf' || ek === 'lazy') ? '0.26' : '0.56');
          el.setAttribute('stroke-width', (ek === 'node' || ek === 'startup' || ek === 'flow') ? '2.4' : ek === 'helper' ? '1.8' : '1.3');
        }
      });
    }

    function bindInspectorEvents() {
      if (!inspector) return;
      inspector.querySelectorAll('[data-ft-sel]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          selectItem(btn.getAttribute('data-ft-sel'));
        });
      });
      inspector.querySelectorAll('[data-forma-jump]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var targetTab = btn.getAttribute('data-forma-jump');
          if (targetTab && FORMA_SUBTABS.some(function (s) { return s.id === targetTab; })) {
            formaUi.subtab = targetTab;
            renderFormaTab(host, st, { subtab: null });
          }
        });
      });
    }

    function selectItem(id) {
      formaUi.treeSelected = (id && graph.byId[id]) ? id : null;
      if (inspector) {
        inspector.innerHTML = ftBuildInspectorHtml(graph, formaUi.treeSelected);
        bindInspectorEvents();
      }
      updateSelectionVisuals();
    }

    cardEls.forEach(function (el) {
      el.addEventListener('click', function (ev) {
        ev.stopPropagation();
        selectItem(el.getAttribute('data-ft-card'));
      });
    });

    filterBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        formaUi.treeFilter = btn.getAttribute('data-ft-filter') || 'all';
        formaUi.treeSelected = null;
        filterBtns.forEach(function (b) { b.classList.toggle('active', b === btn); });
        if (inspector) {
          inspector.innerHTML = ftBuildInspectorHtml(graph, null);
          bindInspectorEvents();
        }
        updateSelectionVisuals();
      });
    });

    if (searchInput) {
      searchInput.addEventListener('input', function () {
        formaUi.treeSearch = searchInput.value;
        formaUi.treeSelected = null;
        updateSelectionVisuals();
      });
    }

    var dragging = false, sx = 0, sy = 0, moved = false;
    if (stage) {
      stage.addEventListener('mousedown', function (e) {
        if (e.target && e.target.closest && e.target.closest('.ft2-card')) return;
        dragging = true;
        moved = false;
        sx = e.clientX - formaUi.treeTx;
        sy = e.clientY - formaUi.treeTy;
      });
      stage.addEventListener('click', function () {
        if (!moved && formaUi.treeSelected) selectItem(null);
      });
      stage.addEventListener('wheel', function (e) {
        e.preventDefault();
        var rect = stage.getBoundingClientRect();
        var mx = e.clientX - rect.left;
        var my = e.clientY - rect.top;
        var factor = e.deltaY < 0 ? 1.12 : 0.89;
        var next = Math.max(0.25, Math.min(1.8, formaUi.treeScale * factor));
        formaUi.treeTx = mx - (mx - formaUi.treeTx) * (next / formaUi.treeScale);
        formaUi.treeTy = my - (my - formaUi.treeTy) * (next / formaUi.treeScale);
        formaUi.treeScale = next;
        applyTransform();
      }, { passive: false });
    }
    var onMove = function (e) {
      if (!dragging) return;
      moved = true;
      formaUi.treeTx = e.clientX - sx;
      formaUi.treeTy = e.clientY - sy;
      applyTransform();
    };
    var onUp = function () { dragging = false; };
    if (root.addEventListener) {
      root.addEventListener('mousemove', onMove);
      root.addEventListener('mouseup', onUp);
      root.addEventListener('resize', fitView);
    }

    var engineSel = rootEl.querySelector('[data-ft2-engine="1"]');
    if (engineSel) {
      engineSel.addEventListener('change', function () {
        formaUi.treeEngine = String(engineSel.value || '').toLowerCase();
        ftSkipFitOnce = true;
        var parent = rootEl.parentNode;
        if (parent) {
          var tmp = document.createElement('div');
          tmp.innerHTML = renderFormaTree(forma, nodes);
          var nextRoot = tmp.firstElementChild;
          if (nextRoot) {
            parent.replaceChild(nextRoot, rootEl);
            wireFormaTree(host, forma, nodes, st);
            return;
          }
        }
        renderFormaTab(host, st, { subtab: null });
      });
    }

    var fitBtn = rootEl.querySelector('#v3ft-fit');
    var zinBtn = rootEl.querySelector('#v3ft-zin');
    var zoutBtn = rootEl.querySelector('#v3ft-zout');
    if (fitBtn) fitBtn.addEventListener('click', fitView);
    if (zinBtn) zinBtn.addEventListener('click', function () { formaUi.treeScale = Math.min(1.8, formaUi.treeScale * 1.18); applyTransform(); });
    if (zoutBtn) zoutBtn.addEventListener('click', function () { formaUi.treeScale = Math.max(0.25, formaUi.treeScale * 0.85); applyTransform(); });

    bindInspectorEvents();
    if (ftSkipFitOnce) {
      ftSkipFitOnce = false;
      applyTransform();
    } else if (typeof root.requestAnimationFrame === 'function') {
      root.requestAnimationFrame(fitView);
    } else {
      fitView();
    }
  }

  function normalizeTreeModel(forma, nodes) {
    var live = forma && forma.treeModel;
    if (live && Array.isArray(live.items) && live.items.length) return live;
    var items = [
      { id: 'agents', type: 'trunk', group: 'trunk', title: 'AGENTS.md', sub: 'Fallback summary', lines: 0, paths: ['AGENTS.md'], children: [] }
    ];
    (nodes || []).forEach(function (n, idx) {
      items.push({
        id: 'n-' + String(n.id || n.name || idx).toLowerCase(),
        type: 'node', group: 'node', title: n.name || n.id || 'Node',
        sub: n.model || '', lines: 0, paths: [], children: []
      });
    });
    return { meta: { schemaVersion: 1, protocolVersion: '', manifestVersion: '', versionDrift: false }, stats: {}, items: items, edges: [], groups: [], isFallback: true };
  }

  function renderFormaTab(container, state, ctx) {
    injectStyles();
    var host = container || document.getElementById('view-forma');
    if (!host) return;
    var st = getState(state);
    var forma = st.forma || {};

    if (ctx && ctx.subtab && FORMA_SUBTABS.some(function (s) { return s.id === ctx.subtab; })) {
      formaUi.subtab = ctx.subtab;
    }

    var nodes = getFormaNodes(forma);
    var tabButtons = FORMA_SUBTABS.map(function (s) {
      return '<button type="button" class="v3ggf-tab' + (formaUi.subtab === s.id ? ' active' : '') + '" data-fsub="' + esc(s.id) + '">' + esc(tr(s.key, s.fb)) + '</button>';
    }).join('');

    var bodyHtml = '';
    if (formaUi.subtab === 'overview') bodyHtml = renderFormaOverview(forma, nodes);
    else if (formaUi.subtab === 'tree') bodyHtml = renderFormaTree(forma, nodes);
    else if (formaUi.subtab === 'processes') bodyHtml = renderFormaProcesses(forma);
    else if (formaUi.subtab === 'nodes') bodyHtml = renderFormaNodes(forma, nodes);
    else if (formaUi.subtab === 'cards') bodyHtml = renderFormaCards(forma);
    else if (formaUi.subtab === 'roles') bodyHtml = renderFormaRoles(forma);
    else if (formaUi.subtab === 'boards') bodyHtml = renderFormaBoards(forma);
    else if (formaUi.subtab === 'laws') bodyHtml = renderFormaLaws(forma);
    else if (formaUi.subtab === 'phrases') bodyHtml = renderFormaPhrases(forma);
    else if (formaUi.subtab === 'models') bodyHtml = renderFormaModels(forma);
    else if (formaUi.subtab === 'skills') bodyHtml = renderFormaSkills(forma);
    else if (formaUi.subtab === 'mcp') bodyHtml = renderFormaConnectors(forma);
    else if (formaUi.subtab === 'scripts') bodyHtml = renderFormaScripts(forma);
    else if (formaUi.subtab === 'hooks') bodyHtml = renderFormaHooks(forma);
    else if (formaUi.subtab === 'guards') bodyHtml = renderFormaGuards(forma, st);
    else if (formaUi.subtab === 'engines') bodyHtml = renderFormaEngines(forma);
    else if (formaUi.subtab === 'core') bodyHtml = renderFormaCore(forma);
    else bodyHtml = renderFormaOverview(forma, nodes);

    host.innerHTML =
      '<div class="v3ggf-stack">' +
        '<div class="v3ggf-bar">' +
          '<div class="v3ggf-title-wrap">' +
            '<span class="v3ggf-eyebrow">' + esc(tr('v3.forma.eyebrow', 'Forma Protocol')) + '</span>' +
            '<h2 class="v3ggf-title">' + esc(tr('v3.forma.title', 'Forma \u00b7 {project}', { project: getProjectName(st) })) + '</h2>' +
            '<span class="v3ggf-sub">' + esc(tr('v3.forma.sub', 'Canonical Wu-Xing 5-element square & 11 subtabs')) + '</span>' +
          '</div>' +
          '<div class="v3ggf-tabs">' + tabButtons + '</div>' +
        '</div>' +
        bodyHtml +
      '</div>';

    // Bind subtab switcher
    host.querySelectorAll('[data-fsub]').forEach(function (el) {
      el.addEventListener('click', function () {
        formaUi.subtab = el.getAttribute('data-fsub') || 'overview';
        renderFormaTab(host, st, { subtab: null });
      });
    });

    // Bind Forma Tree organic 2D pan/zoom map
    if (formaUi.subtab === 'tree') {
      wireFormaTree(host, forma, nodes, st);
    }

    // Bind Wu-Xing parchment map nodes -> open Nodes 5+5 with selected node
    host.querySelectorAll('[data-open-wuxing]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        formaUi.selectedNodeId = btn.getAttribute('data-open-wuxing') || 'Intent';
        formaUi.subtab = 'nodes';
        renderFormaTab(host, st, { subtab: null });
      });
    });

    // Nodes 5+5 selector & Cards lane filter
    host.querySelectorAll('[data-select-node]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        formaUi.selectedNodeId = btn.getAttribute('data-select-node') || 'Intent';
        renderFormaTab(host, st, { subtab: null });
      });
    });
    host.querySelectorAll('[data-cards-lane]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        formaUi.cardsLaneFilter = btn.getAttribute('data-cards-lane') || 'all';
        renderFormaTab(host, st, { subtab: null });
      });
    });

    // Jump to board
    host.querySelectorAll('[data-jump-board]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        formaUi.subtab = 'boards';
        renderFormaTab(host, st, { subtab: null });
      });
    });

    // Role filters, view, search, dossier modal
    host.querySelectorAll('[data-role-flt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        formaUi.roleFilter = btn.getAttribute('data-role-flt') || 'all';
        renderFormaTab(host, st, { subtab: null });
      });
    });
    host.querySelectorAll('[data-role-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        formaUi.roleView = btn.getAttribute('data-role-view') || 'cards';
        renderFormaTab(host, st, { subtab: null });
      });
    });
    var rs = host.querySelector('#v3f-role-search');
    if (rs) {
      rs.addEventListener('input', function () {
        formaUi.roleSearch = rs.value;
        renderFormaTab(host, st, { subtab: null });
        var nf = host.querySelector('#v3f-role-search');
        if (nf) { nf.focus(); nf.selectionStart = nf.selectionEnd = nf.value.length; }
      });
    }
    host.querySelectorAll('[data-open-role]').forEach(function (el) {
      el.addEventListener('click', function () {
        var rid = el.getAttribute('data-open-role');
        var role = (forma.roles || []).find(function (r) { return r && (r.id === rid || r.name === rid); });
        if (!role) return;
        var mAvReg = window.FORMA_THEME_PACKS;
        var mAvTheme = (document.body && document.body.classList.contains('theme-dark')) ? 'dark' : 'light';
        var mAvSheet = (mAvReg && typeof mAvReg.citizensSheet === 'function') ? mAvReg.citizensSheet(mAvTheme) : null;
        var mAvCols = (mAvSheet && mAvSheet.cols > 0) ? mAvSheet.cols : 8;
        var mAvRows = (mAvSheet && mAvSheet.rows > 0) ? mAvSheet.rows : 8;
        var mAvTotal = mAvCols * mAvRows;
        var mAvKey = String(role.id || role.name || '');
        var mAvHash = 2166136261;
        for (var mhi = 0; mhi < mAvKey.length; mhi += 1) {
          mAvHash ^= mAvKey.charCodeAt(mhi);
          mAvHash = Math.imul(mAvHash, 16777619);
        }
        var mAvIdx = (mAvHash >>> 0) % mAvTotal;
        var mAvCol = mAvIdx % mAvCols;
        var mAvRow = Math.floor(mAvIdx / mAvCols);
        var mAvPosX = ((mAvCol / Math.max(1, mAvCols - 1)) * 100).toFixed(4) + '%';
        var mAvPosY = ((mAvRow / Math.max(1, mAvRows - 1)) * 100).toFixed(4) + '%';
        var mAvHtml = '<span class="v3ggf-avatar is-citizen" style="width:36px;height:36px;--av-col:' + mAvCol + ';--av-row:' + mAvRow + ';background-position:' + mAvPosX + ' ' + mAvPosY + ';"><span class="v3ggf-avatar-fb">' + esc(initials(role.name || role.id)) + '</span></span>';
        openModal(
          '<div style="display:flex;align-items:center;gap:10px;">' + mAvHtml + '<strong>' + esc(role.name || role.id) + '</strong> <span class="v3ggf-pill blue">' + esc(role.layer || 'run') + '</span></div>',
          '<div class="v3ggf-note">' + esc(role.description || '-') + '</div>' +
          '<div class="v3ggf-sub">' + esc(tr('v3.ggf.common.path', 'Path')) + ': <code>' + esc(role.file || '-') + '</code></div>' +
          '<div class="v3ggf-sub">' + esc(tr('v3.forma.roles.model', 'Model')) + ': <code>' + esc(role.model || role.tier || '-') + '</code></div>' +
          (Array.isArray(role.skills) && role.skills.length ? '<div class="v3ggf-chips">' + role.skills.map(function (sk) { return '<span class="v3ggf-chip">' + esc(sk) + '</span>'; }).join('') + '</div>' : '')
        );
      });
    });

    // Boards filter
    host.querySelectorAll('[data-bcls]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        formaUi.boardClass = btn.getAttribute('data-bcls') || 'all';
        renderFormaTab(host, st, { subtab: null });
      });
    });

    // Laws search & dynamic sec8 modal
    var ls = host.querySelector('#v3f-law-search');
    if (ls) {
      ls.addEventListener('input', function () {
        formaUi.lawSearch = ls.value;
        renderFormaTab(host, st, { subtab: null });
        var nf = host.querySelector('#v3f-law-search');
        if (nf) { nf.focus(); nf.selectionStart = nf.selectionEnd = nf.value.length; }
      });
    }
    host.querySelectorAll('[data-open-sec8]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var eid = btn.getAttribute('data-open-sec8');
        var item = (forma.engineLaws || []).find(function (e) { return e && (e.id === eid || e.zone === eid); });
        if (!item) return;
        var isDormant = Boolean(item.dormant);
        var statusCls = isDormant ? 'amber' : 'green';
        var statusLbl = isDormant
          ? tr('v3.forma.laws.sec8Dormant', 'dormant')
          : tr('v3.forma.laws.sec8Active', 'active');
        openModal(
          '<strong>\u00a78 \u00b7 ' + esc(item.label || item.id) + '</strong> <span class="v3ggf-pill ' + statusCls + '">' + esc(statusLbl) + '</span>',
          '<div class="v3ggf-sub">' + esc(tr('v3.ggf.common.path', 'Path')) + ': <code>' + esc(item.sec8Path || '-') + '</code> \u00b7 ' + esc(tr('v3.forma.laws.sec8Lines', '{n} lines', { n: item.lines || 0 })) + '</div>' +
          '<pre class="v3ggf-pre">' + esc(item.content || '') + '</pre>'
        );
      });
    });

    // Models filters, search, dossier modal
    host.querySelectorAll('[data-forma-harness]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var engId = btn.getAttribute('data-forma-harness') || '';
        formaUi.customEditorOpen = false;
        if (root.FORMA_V3_SHELL && typeof root.FORMA_V3_SHELL.setSelectedHarness === 'function') {
          root.FORMA_V3_SHELL.setSelectedHarness(engId);
        } else {
          renderFormaTab(host, st, { subtab: null });
        }
      });
    });
    host.querySelectorAll('[data-preset-select]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-preset-select') || 'default';
        var sh = root.FORMA_V3_SHELL;
        var curEng = (sh && typeof sh.getSelectedHarness === 'function') ? sh.getSelectedHarness(st) : ((st.forma && st.forma.activePreset && st.forma.activePreset.engine) || 'gemini');
        btn.disabled = true;
        if (sh && typeof sh.applyModelPreset === 'function') {
          sh.applyModelPreset({ engine: curEng, presetKey: key })
            .catch(function (err) {
              if (typeof console !== 'undefined' && console.warn) {
                console.warn('[v3-forma] model-preset select failed:', err);
              }
            })
            .finally(function () { btn.disabled = false; });
        }
      });
    });
    host.querySelectorAll('[data-preset-customize]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        formaUi.customEditorOpen = !formaUi.customEditorOpen;
        renderFormaTab(host, st, { subtab: null });
      });
    });
    var customCancel = host.querySelector('#v3f-custom-cancel');
    if (customCancel) {
      customCancel.addEventListener('click', function () {
        formaUi.customEditorOpen = false;
        renderFormaTab(host, st, { subtab: null });
      });
    }
    var customSave = host.querySelector('#v3f-custom-save');
    if (customSave) {
      customSave.addEventListener('click', function () {
        var sh = root.FORMA_V3_SHELL;
        var curEng = (sh && typeof sh.getSelectedHarness === 'function') ? sh.getSelectedHarness(st) : ((st.forma && st.forma.activePreset && st.forma.activePreset.engine) || 'gemini');
        var nodesPayload = {};
        var helpersPayload = {};
        host.querySelectorAll('[data-custom-node]').forEach(function (inp) {
          var nid = inp.getAttribute('data-custom-node');
          var val = String(inp.value || '').trim();
          if (nid && val) nodesPayload[nid] = val;
        });
        host.querySelectorAll('[data-custom-helper]').forEach(function (inp) {
          var hid = inp.getAttribute('data-custom-helper');
          var val = String(inp.value || '').trim();
          if (hid && val) helpersPayload[hid] = val;
        });
        customSave.disabled = true;
        if (sh && typeof sh.applyModelPreset === 'function') {
          sh.applyModelPreset({ engine: curEng, presetKey: 'custom', nodes: nodesPayload, helpers: helpersPayload })
            .then(function () {
              formaUi.customEditorOpen = false;
            })
            .catch(function (err) {
              if (typeof console !== 'undefined' && console.warn) {
                console.warn('[v3-forma] model-preset custom save failed:', err);
              }
            })
            .finally(function () { customSave.disabled = false; });
        }
      });
    }
    host.querySelectorAll('[data-mod-flt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        formaUi.modelFilter = btn.getAttribute('data-mod-flt') || 'all';
        renderFormaTab(host, st, { subtab: null });
      });
    });
    host.querySelectorAll('[data-mod-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        formaUi.modelView = btn.getAttribute('data-mod-view') || 'cards';
        renderFormaTab(host, st, { subtab: null });
      });
    });
    var mp = host.querySelector('#v3f-mod-prov');
    if (mp) {
      mp.addEventListener('change', function () {
        formaUi.modelProvider = mp.value;
        renderFormaTab(host, st, { subtab: null });
      });
    }
    var ms = host.querySelector('#v3f-mod-search');
    if (ms) {
      ms.addEventListener('input', function () {
        formaUi.modelSearch = ms.value;
        renderFormaTab(host, st, { subtab: null });
        var nf = host.querySelector('#v3f-mod-search');
        if (nf) { nf.focus(); nf.selectionStart = nf.selectionEnd = nf.value.length; }
      });
    }
    host.querySelectorAll('[data-open-model]').forEach(function (el) {
      el.addEventListener('click', function () {
        var mid = el.getAttribute('data-open-model');
        var mod = getFormaModelsBundle(forma).models.find(function (m) { return m.key === mid || m.address === mid; });
        if (!mod) return;
        openModal(
          '<strong>' + esc(mod.key || mod.address) + '</strong> <span class="v3ggf-pill blue">' + esc(mod.engine || '-') + '</span>',
          '<div class="v3ggf-sub"><code>' + esc(mod.address || '-') + '</code></div>' +
          '<div class="v3ggf-note">' + esc(mod.description || mod.strengths || tr('v3.forma.models.note', 'Factual registry entry.')) + '</div>' +
          '<div class="v3ggf-filters"><span class="v3ggf-pill">' + esc(mod.tier || '-') + '</span><span class="v3ggf-pill">' + esc(mod.transport || '-') + '</span><span class="v3ggf-pill">' + esc(mod.plan || '-') + '</span>' + (mod.envKey ? '<span class="v3ggf-pill ' + (mod.envReady ? 'green' : 'bad') + '">' + esc(mod.envKey) + ': ' + esc(mod.envReady ? 'SET' : 'MISSING') + '</span>' : '') + '</div>'
        );
      });
    });

    // Skills filter, consumer filter, search, SKILL.md modal
    host.querySelectorAll('[data-sk-flt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        formaUi.skillFilter = btn.getAttribute('data-sk-flt') || 'all';
        renderFormaTab(host, st, { subtab: null });
      });
    });
    host.querySelectorAll('[data-sk-cons]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        formaUi.skillConsumer = btn.getAttribute('data-sk-cons') || 'all';
        renderFormaTab(host, st, { subtab: null });
      });
    });
    var sks = host.querySelector('#v3f-sk-search');
    if (sks) {
      sks.addEventListener('input', function () {
        formaUi.skillSearch = sks.value;
        renderFormaTab(host, st, { subtab: null });
        var nf = host.querySelector('#v3f-sk-search');
        if (nf) { nf.focus(); nf.selectionStart = nf.selectionEnd = nf.value.length; }
      });
    }
    host.querySelectorAll('[data-open-skill]').forEach(function (el) {
      el.addEventListener('click', function () {
        var sid = el.getAttribute('data-open-skill');
        var src = el.getAttribute('data-open-skill-src');
        var list = Array.isArray(forma.skills) ? forma.skills : [];
        var sk = list.find(function (x) {
          return x && (x.id === sid || x.name === sid) && (!src || x.source === src);
        }) || list.find(function (x) {
          return x && (x.id === sid || x.name === sid);
        });
        if (!sk) return;
        openSkillModal(sk, forma.skillsPolicy);
      });
    });

    // Connectors filter, search, modal (Prohibition 15: zero secret values)
    host.querySelectorAll('[data-mcp-flt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        formaUi.mcpFilter = btn.getAttribute('data-mcp-flt') || 'all';
        renderFormaTab(host, st, { subtab: null });
      });
    });
    var mcps = host.querySelector('#v3f-mcp-search');
    if (mcps) {
      mcps.addEventListener('input', function () {
        formaUi.mcpSearch = mcps.value;
        renderFormaTab(host, st, { subtab: null });
        var nf = host.querySelector('#v3f-mcp-search');
        if (nf) { nf.focus(); nf.selectionStart = nf.selectionEnd = nf.value.length; }
      });
    }
    host.querySelectorAll('[data-open-conn]').forEach(function (el) {
      el.addEventListener('click', function () {
        var cid = el.getAttribute('data-open-conn');
        var conn = (forma.connectors || []).find(function (x) { return x && x.id === cid; });
        if (!conn) return;
        var envHtml = (Array.isArray(conn.envKeys) ? conn.envKeys : []).map(function (ek) {
          var nm = typeof ek === 'string' ? ek : ek.name;
          var isSet = typeof ek === 'object' ? Boolean(ek.set) : false;
          return '<span class="v3ggf-pill ' + (isSet ? 'green' : 'bad') + '">' + esc(nm) + ': ' + esc(isSet ? tr('v3.forma.mcp.envSet', 'SET') : tr('v3.forma.mcp.envMissing', 'MISSING')) + '</span>';
        }).join('');
        openModal(
          '<strong>' + esc(conn.name || conn.id) + '</strong> <span class="v3ggf-pill blue">' + esc((conn.kind || 'mcp').toUpperCase()) + '</span>',
          '<div class="v3ggf-note">' + esc(conn.description || '-') + '</div>' +
          '<div class="v3ggf-sub"><strong>' + esc(tr('v3.forma.mcp.howTo', 'Connection')) + ':</strong> ' + esc(conn.howToConnect || '-') + '</div>' +
          (envHtml ? '<div class="v3ggf-filters">' + envHtml + '</div>' : '') +
          '<div class="v3ggf-sub">' + esc(tr('v3.ggf.common.path', 'Path')) + ': <code>' + esc(conn.path || '-') + '</code></div>'
        );
      });
    });

    // Scripts & Hooks filter, search, copy command, modal
    host.querySelectorAll('[data-sc-flt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        formaUi.scriptFilter = btn.getAttribute('data-sc-flt') || 'all';
        renderFormaTab(host, st, { subtab: null });
      });
    });
    var scs = host.querySelector('#v3f-sc-search');
    if (scs) {
      scs.addEventListener('input', function () {
        formaUi.scriptSearch = scs.value;
        renderFormaTab(host, st, { subtab: null });
        var nf = host.querySelector('#v3f-sc-search');
        if (nf) { nf.focus(); nf.selectionStart = nf.selectionEnd = nf.value.length; }
      });
    }
    host.querySelectorAll('[data-hk-flt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        formaUi.hookFilter = btn.getAttribute('data-hk-flt') || 'all';
        renderFormaTab(host, st, { subtab: null });
      });
    });
    var hks = host.querySelector('#v3f-hk-search');
    if (hks) {
      hks.addEventListener('input', function () {
        formaUi.hookSearch = hks.value;
        renderFormaTab(host, st, { subtab: null });
        var nf = host.querySelector('#v3f-hk-search');
        if (nf) { nf.focus(); nf.selectionStart = nf.selectionEnd = nf.value.length; }
      });
    }
    host.querySelectorAll('[data-copy-cmd]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        copyText(btn.getAttribute('data-copy-cmd') || '', btn);
      });
    });

    // Operator Phrases filter, search, 1-click copy
    host.querySelectorAll('[data-phrase-flt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        formaUi.phraseFilter = btn.getAttribute('data-phrase-flt') || 'all';
        renderFormaTab(host, st, { subtab: null });
      });
    });
    var pSearch = host.querySelector('#v3f-phrase-search');
    if (pSearch) {
      pSearch.addEventListener('input', function () {
        formaUi.phraseSearch = pSearch.value;
        renderFormaTab(host, st, { subtab: null });
        var nf = host.querySelector('#v3f-phrase-search');
        if (nf) { nf.focus(); nf.selectionStart = nf.selectionEnd = nf.value.length; }
      });
    }
    host.querySelectorAll('[data-copy-phrase]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        copyText(btn.getAttribute('data-copy-phrase') || '', btn);
      });
    });
    host.querySelectorAll('[data-open-script]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var sid = btn.getAttribute('data-open-script');
        var all = (forma.scripts || []).concat(forma.hooks || []);
        var item = all.find(function (x) { return x && x.id === sid; });
        if (!item) return;
        var isHook = item.kind === 'hook';
        var cmd = item.command || ('node ' + (item.path || item.name));
        openModal(
          '<strong>' + esc(item.name || item.id) + '</strong> <span class="v3ggf-pill ' + (isHook ? 'amber' : 'blue') + '">' + esc(item.trigger || item.kind || 'CLI') + '</span>',
          '<div class="v3ggf-sub">' + esc(tr('v3.ggf.common.path', 'Path')) + ': <code>' + esc(item.path || '-') + '</code></div>' +
          (isHook ? '<div class="v3ggf-chips"><span class="v3ggf-chip">' + esc(tr('v3.forma.hooks.engine', 'Engine')) + ': ' + esc(item.engine || 'protocol') + '</span>' + (item.wired ? '<span class="v3ggf-pill green">wired</span>' : '') + '</div>' : '') +
          '<div class="v3ggf-note">' + esc(item.description || '-') + '</div>' +
          (isHook ? '' : '<div class="v3ggf-cmd"><code>' + esc(cmd) + '</code><button type="button" class="v3ggf-btn" data-copy-cmd="' + esc(cmd) + '">' + esc(tr('v3.ggf.common.copy', 'Copy')) + '</button></div>') +
          (Array.isArray(item.flags) && item.flags.length ? '<div><strong>' + esc(tr('v3.forma.scripts.flags', 'CLI flags')) + ':</strong> <div class="v3ggf-chips">' + item.flags.map(function (f) { return '<span class="v3ggf-chip">' + esc(f) + '</span>'; }).join('') + '</div></div>' : '') +
          (item.preview ? '<div><strong>' + esc(tr('v3.forma.scripts.preview', 'Header preview')) + ':</strong><pre class="v3ggf-pre">' + esc(item.preview) + '</pre></div>' : '')
        );
      });
    });
  }

  // ---- Register with window.FORMA_V3_TABS ------------------------------------------------------

  if (root.FORMA_V3_TABS && typeof root.FORMA_V3_TABS.register === 'function') {
    root.FORMA_V3_TABS.register('graphs', renderGraphsTab);
    root.FORMA_V3_TABS.register('goals', renderGoalsTab);
    root.FORMA_V3_TABS.register('forma', renderFormaTab);
  }
  root.FORMA_V3_SKILLS_UI = {
    renderFormaSkills: renderFormaSkills,
    renderFormaPhrases: renderFormaPhrases,
    buildSkillModalParts: buildSkillModalParts,
    openSkillModal: openSkillModal,
    getUiState: function () { return formaUi; },
    setUiState: function (patch) {
      if (patch && typeof patch === 'object') {
        Object.keys(patch).forEach(function (k) { formaUi[k] = patch[k]; });
      }
    }
  };
  root.FORMA_V3_TREE_UI = {
    renderFormaTree: renderFormaTree,
    wireFormaTree: wireFormaTree,
    buildOrganicGraph: ftBuildOrganicGraph,
    listTreeEngines: ftListTreeEngines,
    getUiState: function () { return formaUi; },
    setUiState: function (patch) {
      if (patch && typeof patch === 'object') {
        Object.keys(patch).forEach(function (k) { formaUi[k] = patch[k]; });
      }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
