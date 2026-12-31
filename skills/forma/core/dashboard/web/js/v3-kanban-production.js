// Unified v3 Dashboard Tabs: Management/Kanban (#view-kanban) & Production (#view-production)
// Strictly ASCII (Prohibition 19), zero project traces (Prohibition 16), zero external CDNs.
(function (root) {
  'use strict';

  var STYLE_ID = 'v3-kp-styles';
  var KANBAN_VIEW_ID = 'view-kanban';
  var PROD_VIEW_ID = 'view-production';
  var MODAL_ROOT_ID = 'v3kp-modal-root';

  var DONE_PAGE = 40;
  var ACTIVE_PAGE = 80;
  var TABLE_PAGE = 80;
  var PROD_CARDS_PAGE = 36;
  var PROD_STREAM_PAGE = 25;

  // Inline EN/RU dictionary for v3.kp.* keys (merged into locales/{en,ru}.json in Wave 5).
  var V3_KP_STRINGS = {
    en: {
      'v3.kp.kit.role': 'Role',
      'v3.kp.kit.roleHint': 'executor profile',
      'v3.kp.kit.skill': 'Skill',
      'v3.kp.kit.skillHint': 'methods / skills',
      'v3.kp.kit.tool': 'Tool',
      'v3.kp.kit.toolHint': 'CLI / MCP / scripts',
      'v3.kp.kit.access': 'Access',
      'v3.kp.kit.accessHint': 'keys / rights / zone',
      'v3.kp.kit.data': 'Data',
      'v3.kp.kit.dataHint': 'inputs / references',
      'v3.kp.kit.model': 'Model',
      'v3.kp.kit.modelHint': 'selected engine',
      'v3.kp.contour.production': 'Production',
      'v3.kp.contour.solo': 'Solo',
      'v3.kp.contour.gateway': 'Gateway',
      'v3.kp.contour.workshop': 'Workshop',
      'v3.kp.pr.noGoal': 'No goal',
      'v3.kp.pr.cardFilesTitle': 'Card files (project/cards/{code}/): {n}',
      'v3.kp.status.backlog': 'Backlog',
      'v3.kp.status.todo': 'Assigned',
      'v3.kp.status.inProgress': 'In Progress',
      'v3.kp.status.review': 'Review',
      'v3.kp.status.done': 'Done',
      'v3.kp.col.backlogDesc': 'Waiting for slicing / admission',
      'v3.kp.col.assignedDesc': 'Todo / ready to start',
      'v3.kp.col.inProgressDesc': 'In Progress and Review',
      'v3.kp.col.doneDesc': 'Closed and accepted',
      'v3.kp.kind.ui': 'UI / Dashboard',
      'v3.kp.kind.dashboard': 'Dashboard',
      'v3.kp.kind.app': 'Plugin / App',
      'v3.kp.kind.plugin': 'Plugin / App',
      'v3.kp.kind.code': 'Code / Script',
      'v3.kp.kind.script': 'Script',
      'v3.kp.kind.docs': 'Documentation',
      'v3.kp.kind.spec': 'Spec / Protocol',
      'v3.kp.kind.protocol': 'Protocol',
      'v3.kp.kind.site': 'Site / Build',
      'v3.kp.kind.config': 'Config / Infra',
      'v3.kp.kind.media': 'Media / Asset',
      'v3.kp.kind.asset': 'Asset / Graphics',
      'v3.kp.kind.data': 'Data / JSON',
      'v3.kp.kind.catalog': 'Catalog / Covers',
      'v3.kp.kind.header': 'Headers / Banners',
      'v3.kp.kind.cardAsset': 'Card Assets',
      'v3.kp.kind.card': 'Card / Track',
      'v3.kp.closed': 'Closed',
      'v3.kp.noEpic': 'No epic',
      'v3.kp.production': 'Production',
      'v3.kp.human': 'human',
      'v3.kp.of': 'of',
      'v3.kp.none': 'none',
      'v3.kp.notFilled': 'not filled',
      'v3.kp.close': 'Close',
      'v3.kp.reset': 'Reset',
      'v3.kp.source.live': 'Live API',
      'v3.kp.source.demo': 'Demo Sandbox',
      'v3.kp.source.fallback': 'Fallback',
      'v3.kp.kb.kpiTotal': 'Total Cards',
      'v3.kp.kb.kpiTotalSub': '.devtool/features \u00b7 {pct}% done',
      'v3.kp.kb.kpiBacklogSub': 'waiting for slicing',
      'v3.kp.kb.kpiAssignedSub': 'todo / ready to start',
      'v3.kp.kb.kpiInProgressSub': 'in-progress + review ({n})',
      'v3.kp.kb.kpiDoneSub': 'closed in done/',
      'v3.kp.kb.kpiLinks': 'Links / Waves',
      'v3.kp.kb.kpiLinksSub': '{waves} waves \u00b7 in waves: {inWaves}',
      'v3.kp.kb.allGoals': 'All goals',
      'v3.kp.kb.boardViewAria': 'Board view',
      'v3.kp.kb.viewColumns': 'Columns (Kanban)',
      'v3.kp.kb.viewTable': 'Links Table',
      'v3.kp.kb.viewGraph': 'Links Graph',
      'v3.kp.kb.searchPh': 'Search: card-12, 12, title, link...',
      'v3.kp.kb.allEpics': 'All epics',
      'v3.kp.kb.echelonAll': 'All echelons',
      'v3.kp.kb.echelonProd': '1. Production (9, 7)',
      'v3.kp.kb.echelonScale': '2. Scale & Balance (6, 5)',
      'v3.kp.kb.echelonGateways': '3. Gateways & Services (8, 3, 1, 2, 4, 10)',
      'v3.kp.kb.allNodes': 'All nodes',
      'v3.kp.kb.allWaves': 'All waves',
      'v3.kp.kb.onlyWaves': 'In waves only ({n})',
      'v3.kp.kb.onlySolo': 'Standalone only ({n})',
      'v3.kp.kb.allRoutes': 'All routes',
      'v3.kp.kb.linkedOnly': 'Linked only',
      'v3.kp.kb.orphansOnly': 'Orphans',
      'v3.kp.kb.orphanBadge': 'orphan',
      'v3.kp.kb.groupByGoal': 'Group by #goal',
      'v3.kp.kb.goalSelectAll': 'All product goals',
      'v3.kp.kb.unlinkedGroup': 'Orphans / unlinked',
      'v3.kp.kb.worksFor': 'for: {goal}',
      'v3.kp.kb.worksForTitle': 'Works for product goal: {goal}',
      'v3.kp.kb.blocksBadge': 'blocks {n}',
      'v3.kp.kb.blocksTitle': 'Blocks cards: {list}',
      'v3.kp.mk.waits': 'waits {n}',
      'v3.kp.mk.after': 'after {n}',
      'v3.kp.mk.unknown': 'unknown',
      'v3.kp.mk.unknownTitle': 'Telemetry not recorded (unknown)',
      'v3.kp.mk.telemetryTitle': 'Factual telemetry (tokens / run time)',
      'v3.kp.mk.retriesTitle': 'Retries / returns: {n}',
      'v3.kp.mk.goalTitle': 'Product goal: {goal}',
      'v3.kp.kb.emptyFiltered': 'No cards match current filters',
      'v3.kp.kb.showMore': 'Show {n} more ({rem} left)',
      'v3.kp.kb.showMoreRows': 'Show {n} more rows ({rem} left)',
      'v3.kp.kb.thCode': 'Code',
      'v3.kp.kb.thTask': 'Task / tags',
      'v3.kp.kb.thStatus': 'Status',
      'v3.kp.kb.thPriority': 'Priority',
      'v3.kp.kb.thAssignee': 'Assignee',
      'v3.kp.kb.thEpic': 'Epic',
      'v3.kp.kb.thRoute': 'Route',
      'v3.kp.kb.thFrom': 'From',
      'v3.kp.kb.thChildren': 'Children / deps',
      'v3.kp.kb.thChecklist': 'Checklist',
      'v3.kp.kb.thKit': 'Kit',
      'v3.kp.kb.thSpend': 'Attempts / spend',
      'v3.kp.kb.fromTitle': 'Spawned from: {target}',
      'v3.kp.kb.childrenTitle': 'Children: {list}',
      'v3.kp.kb.depsTitle': 'Depends on: {list}',
      'v3.kp.kb.checklistTitle': 'Checklist',
      'v3.kp.kb.kitTitle': 'Kit completeness: {list}',
      'v3.kp.kb.attemptsTitle': 'Attempts count',
      'v3.kp.kb.spendTitle': 'Factual spend',
      'v3.kp.kb.graphAll': 'All links',
      'v3.kp.kb.graphTree': 'from-card only',
      'v3.kp.kb.graphDeps': 'after-card only',
      'v3.kp.kb.graphEmpty': 'No linked cards (from-card / after-card) in current selection. Reset filters or switch link mode.',
      'v3.kp.kb.graphNodes': 'nodes: {n}',
      'v3.kp.kb.graphHint': 'click highlights full branch',
      'v3.kp.kb.graphBranch': 'branch: {n} cards',
      'v3.kp.kb.openCard': 'Open Card',
      'v3.kp.kb.lifePath': 'Life Path',
      'v3.kp.kb.clearSel': 'Clear selection',
      'v3.kp.pr.kpiTotal': 'Launched / Total',
      'v3.kp.pr.kpiTotalSub': '{pct}% completed',
      'v3.kp.pr.kpiDone': 'Done / Accepted',
      'v3.kp.pr.kpiDoneSub': 'artifacts: {done}/{total}',
      'v3.kp.pr.kpiInProgressNow': 'In Progress Now',
      'v3.kp.pr.kpiInProgressNowSub': 'Backlog: {n}',
      'v3.kp.pr.qfAria': 'Production situation filter',
      'v3.kp.pr.qfWorking': 'In work now',
      'v3.kp.pr.qfBacklog': 'Backlog',
      'v3.kp.pr.qfDone': 'Completed',
      'v3.kp.pr.qfAll': 'All',
      'v3.kp.pr.sortAria': 'Sort flow',
      'v3.kp.pr.sortSituation': 'By situation (active + newest)',
      'v3.kp.pr.sortNewest': 'By newest (number \u2193)',
      'v3.kp.pr.sortTokens': 'By spend (tokens \u2193)',
      'v3.kp.pr.sortTime': 'By time (Run \u2193)',
      'v3.kp.pr.secStart': 'Started from',
      'v3.kp.pr.secTimeline': 'Path & history events',
      'v3.kp.pr.secOutcome': 'Outcome & telemetry summary',
      'v3.kp.pr.startDate': 'Started',
      'v3.kp.pr.startNode': 'Initiator',
      'v3.kp.pr.startParent': 'Parent / Goal',
      'v3.kp.pr.noEvents': 'No history events recorded in this card yet.',
      'v3.kp.pr.outcomeDeliverable': 'Delivers',
      'v3.kp.pr.mUsd': 'USD (EST.)',
      'v3.kp.pr.evAttempt': 'attempt',
      'v3.kp.pr.evReturn': 'return',
      'v3.kp.pr.evClose': 'closed',
      'v3.kp.pr.evApproval': 'approval',
      'v3.kp.pr.kpiAssets': 'Production Files',
      'v3.kp.pr.kpiAssetsSub': 'with previews & labels',
      'v3.kp.pr.kpiFirstTry': '1st Try',
      'v3.kp.pr.kpiFirstTrySub': 'Plumb pass: {pct}%',
      'v3.kp.pr.kpiTokens': 'Tokens / Returns',
      'v3.kp.pr.kpiTokensSub': '{att} attempts \u00b7 returns: {ret}',
      'v3.kp.pr.modeAria': 'Production view',
      'v3.kp.pr.modeFlow': 'Flow (Processes)',
      'v3.kp.pr.modeVisual': 'Assets (Visual)',
      'v3.kp.pr.modeChains': 'Chains',
      'v3.kp.pr.allTypes': 'All types',
      'v3.kp.pr.allStatuses': 'All statuses',
      'v3.kp.pr.withReturns': 'With returns',
      'v3.kp.pr.searchPh': 'Search: file, card, wave, path...',
      'v3.kp.pr.emptyStream': 'No flow cards match selected filters',
      'v3.kp.pr.emptyAssets': 'No production artifacts match selected filters',
      'v3.kp.pr.showMoreStream': 'Show {n} more flow cards ({rem} left)',
      'v3.kp.pr.showMoreAssets': 'Show more artifacts ({rem} left)',
      'v3.kp.pr.approval': 'Approval',
      'v3.kp.pr.models': 'Models',
      'v3.kp.pr.events': 'Events',
      'v3.kp.pr.returns': 'Returns',
      'v3.kp.pr.tokens': 'TOKENS',
      'v3.kp.pr.runTime': 'RUN TIME',
      'v3.kp.pr.entries': '{n} entries',
      'v3.kp.pr.noSpend': 'spend not recorded',
      'v3.kp.pr.fromHistory': 'from history',
      'v3.kp.pr.noTime': 'time not recorded',
      'v3.kp.pr.cache': 'CACHE',
      'v3.kp.pr.out': 'OUT',
      'v3.kp.pr.evAtt': 'EV/ATT',
      'v3.kp.pr.nodes': 'NODES',
      'v3.kp.pr.nodesUnit': '{n} nod.',
      'v3.kp.pr.expandPath': 'Expand path',
      'v3.kp.pr.collapsePath': 'Collapse path',
      'v3.kp.pr.flowAria': 'Process chain',
      'v3.kp.pr.mTokens': 'TOKENS',
      'v3.kp.pr.mCacheRead': 'CACHE-READ',
      'v3.kp.pr.mOutput': 'OUTPUT',
      'v3.kp.pr.mTime': 'TIME',
      'v3.kp.pr.mAttempts': 'ATTEMPTS',
      'v3.kp.pr.mApproval': 'APPROVAL',
      'v3.kp.pr.miniProcTitle': 'Card process model: Intent -> Spec -> Plumb -> Kit -> Run -> Core',
      'v3.kp.pr.openLifePathTitle': 'Open full Life Path for {code}',
      'v3.kp.pr.chainTreePrefix': 'from-card tree',
      'v3.kp.pr.goalTreePrefix': 'Product goal (#goal)',
      'v3.kp.pr.orphansChainTitle': 'Orphan cards (no #goal)',
      'v3.kp.pr.standalone': 'Standalone',
      'v3.kp.pr.activeCount': 'active: {n}',
      'v3.kp.pr.chainEmpty': 'Root chain with no expanded child cards (open root Life Path).',
      'v3.kp.pr.toolsTitle': 'Workshop Tools (tool-usage.log)',
      'v3.kp.pr.guardsTitle': 'Quality Guards (guard-events)',
      'v3.kp.modal.fiveFields': '5 Task Fields (kind | delivers | readiness criterion | attempt budget | where next)',
      'v3.kp.modal.fKind': 'kind',
      'v3.kp.modal.fDelivers': 'delivers',
      'v3.kp.modal.fCriterion': 'readiness criterion',
      'v3.kp.modal.fBudget': 'attempt budget',
      'v3.kp.modal.fNext': 'where next',
      'v3.kp.modal.attemptsPrefix': 'attempts: {n}',
      'v3.kp.modal.links': 'Card Links',
      'v3.kp.modal.linksEmpty': 'No card links (from-card, children, linkedCards) recorded.',
      'v3.kp.modal.relParent': 'Parent (fromCard)',
      'v3.kp.modal.relChildren': 'Children (children)',
      'v3.kp.modal.relDeps': 'Depends on (after-card)',
      'v3.kp.modal.relDependents': 'Waiting for this card',
      'v3.kp.modal.relBlocks': 'Blocks (blocks)',
      'v3.kp.modal.relWorksFor': 'Works for goal (#goal)',
      'v3.kp.modal.relMentions': 'Mentioned (linkedCards)',
      'v3.kp.modal.lgFrom': 'From / dependencies',
      'v3.kp.modal.lgCard': 'Card',
      'v3.kp.modal.lgTo': 'Children / dependents',
      'v3.kp.modal.kitTitle': 'Kit Completeness (6/6)',
      'v3.kp.modal.kitUnknown': 'no Kit data',
      'v3.kp.modal.historyTitle': 'History & Telemetry',
      'v3.kp.modal.historyEntries': '{n} entries',
      'v3.kp.modal.noTelemetry': 'Spend telemetry is not recorded in this card yet.',
      'v3.kp.modal.usd': 'USD (est.)',
      'v3.kp.modal.engine': 'Engine',
      'v3.kp.modal.result': 'Result',
      'v3.kp.modal.passport': 'Passport & Labels',
      'v3.kp.modal.epicBoard': 'Epic / board',
      'v3.kp.modal.createdModified': 'Created / updated',
      'v3.kp.modal.closedAt': 'closed',
      'v3.kp.modal.labels': 'Labels',
      'v3.kp.modal.openLifePath': 'Open Life Path',
      'v3.kp.modal.processModel': 'Process Model',
      'v3.kp.modal.artifactDesc': 'Artifact Description',
      'v3.kp.modal.filePath': 'File Path',
      'v3.kp.modal.params': 'Parameters',
      'v3.kp.modal.type': 'Type',
      'v3.kp.modal.wave': 'Wave',
      'v3.kp.modal.card': 'Card',
      'v3.kp.modal.updated': 'Updated',
      'v3.kp.modal.openCardCode': 'Open card {code}',
      'v3.kp.modal.nodeChain': 'Node Chain',
      'v3.kp.modal.routeEvents': 'Route Events',
      'v3.kp.modal.cardLinkGraph': 'Card Link Graph',
      'v3.kp.modal.openInKanban': 'Open card',
      'v3.kp.modal.cardCreated': 'Card created',
      'v3.kp.modal.routeStandard': 'standard',
      'v3.kp.modal.closing': 'Closing',
      'v3.kp.modal.tabSummary': 'Summary',
      'v3.kp.modal.tabFullText': 'Full text (.md)',
      'v3.kp.modal.loadingFull': 'Loading full card file...',
      'v3.kp.modal.loadError': 'Could not load full card file.',
      'v3.kp.modal.sourceFile': 'Source file'
    },
    ru: {
      'v3.kp.kit.role': '\u0420\u043e\u043b\u044c',
      'v3.kp.kit.roleHint': '\u043f\u0440\u043e\u0444\u0438\u043b\u044c \u0438\u0441\u043f\u043e\u043b\u043d\u0438\u0442\u0435\u043b\u044f',
      'v3.kp.kit.skill': '\u041d\u0430\u0432\u044b\u043a',
      'v3.kp.kit.skillHint': '\u043c\u0435\u0442\u043e\u0434\u0438\u043a\u0438 / \u0441\u043a\u0438\u043b\u043b\u044b',
      'v3.kp.kit.tool': '\u0418\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442',
      'v3.kp.kit.toolHint': 'CLI / MCP / \u0441\u043a\u0440\u0438\u043f\u0442\u044b',
      'v3.kp.kit.access': '\u0414\u043e\u0441\u0442\u0443\u043f',
      'v3.kp.kit.accessHint': '\u043a\u043b\u044e\u0447\u0438 / \u043f\u0440\u0430\u0432\u0430 / \u0437\u043e\u043d\u0430',
      'v3.kp.kit.data': '\u0414\u0430\u043d\u043d\u044b\u0435',
      'v3.kp.kit.dataHint': '\u0432\u0445\u043e\u0434\u044b / \u0440\u0435\u0444\u0435\u0440\u0435\u043d\u0441\u044b',
      'v3.kp.kit.model': '\u041c\u043e\u0434\u0435\u043b\u044c',
      'v3.kp.kit.modelHint': '\u0432\u044b\u0431\u0440\u0430\u043d\u043d\u044b\u0439 \u0434\u0432\u0438\u0436\u043e\u043a',
      'v3.kp.contour.production': '\u041f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u043e',
      'v3.kp.contour.solo': '\u0421\u043e\u043b\u043e',
      'v3.kp.contour.gateway': '\u0428\u043b\u044e\u0437',
      'v3.kp.contour.workshop': '\u0426\u0435\u0445',
      'v3.kp.pr.noGoal': '\u0411\u0435\u0437 \u0446\u0435\u043b\u0438',
      'v3.kp.pr.cardFilesTitle': '\u0424\u0430\u0439\u043b\u044b \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438 (project/cards/{code}/): {n}',
      'v3.kp.status.backlog': '\u0411\u044d\u043a\u043b\u043e\u0433',
      'v3.kp.status.todo': '\u041d\u0430\u0437\u043d\u0430\u0447\u0435\u043d\u043e',
      'v3.kp.status.inProgress': '\u0412 \u0440\u0430\u0431\u043e\u0442\u0435',
      'v3.kp.status.review': '\u041f\u0440\u043e\u0432\u0435\u0440\u043a\u0430',
      'v3.kp.status.done': '\u0413\u043e\u0442\u043e\u0432\u043e',
      'v3.kp.col.backlogDesc': '\u041e\u0436\u0438\u0434\u0430\u044e\u0442 \u043d\u0430\u0440\u0435\u0437\u043a\u0438 / \u0434\u043e\u043f\u0443\u0441\u043a\u0430',
      'v3.kp.col.assignedDesc': 'Todo / \u0433\u043e\u0442\u043e\u0432\u044b \u043a \u0437\u0430\u043f\u0443\u0441\u043a\u0443',
      'v3.kp.col.inProgressDesc': 'In Progress \u0438 Review',
      'v3.kp.col.doneDesc': '\u0417\u0430\u043a\u0440\u044b\u0442\u043e \u0438 \u043f\u0440\u0438\u043d\u044f\u0442\u043e',
      'v3.kp.kind.ui': 'UI / \u0414\u0430\u0448\u0431\u043e\u0440\u0434',
      'v3.kp.kind.dashboard': '\u0414\u0430\u0448\u0431\u043e\u0440\u0434',
      'v3.kp.kind.app': '\u041f\u043b\u0430\u0433\u0438\u043d / App',
      'v3.kp.kind.plugin': '\u041f\u043b\u0430\u0433\u0438\u043d / App',
      'v3.kp.kind.code': '\u041a\u043e\u0434 / \u0421\u043a\u0440\u0438\u043f\u0442',
      'v3.kp.kind.script': '\u0421\u043a\u0440\u0438\u043f\u0442',
      'v3.kp.kind.docs': '\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f',
      'v3.kp.kind.spec': '\u0421\u043f\u0435\u043a\u0430 / \u041f\u0440\u043e\u0442\u043e\u043a\u043e\u043b',
      'v3.kp.kind.protocol': '\u041f\u0440\u043e\u0442\u043e\u043a\u043e\u043b',
      'v3.kp.kind.site': '\u0421\u0430\u0439\u0442 / \u0421\u0431\u043e\u0440\u043a\u0430',
      'v3.kp.kind.config': '\u041a\u043e\u043d\u0444\u0438\u0433 / \u0418\u043d\u0444\u0440\u0430',
      'v3.kp.kind.media': '\u041c\u0435\u0434\u0438\u0430 / \u0410\u0441\u0441\u0435\u0442',
      'v3.kp.kind.asset': '\u0410\u0441\u0441\u0435\u0442 / \u0413\u0440\u0430\u0444\u0438\u043a\u0430',
      'v3.kp.kind.data': '\u0414\u0430\u043d\u043d\u044b\u0435 / JSON',
      'v3.kp.kind.catalog': '\u041a\u0430\u0442\u0430\u043b\u043e\u0433 / \u041e\u0431\u043b\u043e\u0436\u043a\u0438',
      'v3.kp.kind.header': '\u0428\u0430\u043f\u043a\u0438 / \u0411\u0430\u043d\u043d\u0435\u0440\u044b',
      'v3.kp.kind.cardAsset': '\u0410\u0441\u0441\u0435\u0442\u044b \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a',
      'v3.kp.kind.card': '\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 / \u0422\u0440\u0435\u043a',
      'v3.kp.closed': '\u0417\u0430\u043a\u0440\u044b\u0442\u0430',
      'v3.kp.noEpic': '\u0411\u0435\u0437 \u044d\u043f\u0438\u043a\u0430',
      'v3.kp.production': '\u041f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u043e',
      'v3.kp.human': '\u0447\u0435\u043b\u043e\u0432\u0435\u043a',
      'v3.kp.of': '\u0438\u0437',
      'v3.kp.none': '\u043d\u0435\u0442',
      'v3.kp.notFilled': '\u043d\u0435 \u0437\u0430\u043f\u043e\u043b\u043d\u0435\u043d\u043e',
      'v3.kp.close': '\u0417\u0430\u043a\u0440\u044b\u0442\u044c',
      'v3.kp.reset': '\u0421\u0431\u0440\u043e\u0441\u0438\u0442\u044c',
      'v3.kp.source.live': '\u0416\u0438\u0432\u044b\u0435 \u0434\u0430\u043d\u043d\u044b\u0435',
      'v3.kp.source.demo': '\u0414\u0435\u043c\u043e-\u043f\u0435\u0441\u043e\u0447\u043d\u0438\u0446\u0430',
      'v3.kp.source.fallback': '\u0420\u0435\u0437\u0435\u0440\u0432\u043d\u044b\u0435 \u0434\u0430\u043d\u043d\u044b\u0435',
      'v3.kp.kb.kpiTotal': '\u0412\u0441\u0435\u0433\u043e \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a',
      'v3.kp.kb.kpiTotalSub': '.devtool/features \u00b7 {pct}% \u0433\u043e\u0442\u043e\u0432\u043e',
      'v3.kp.kb.kpiBacklogSub': '\u043e\u0436\u0438\u0434\u0430\u044e\u0442 \u043d\u0430\u0440\u0435\u0437\u043a\u0438',
      'v3.kp.kb.kpiAssignedSub': 'todo / \u0433\u043e\u0442\u043e\u0432\u044b \u043a \u0441\u0442\u0430\u0440\u0442\u0443',
      'v3.kp.kb.kpiInProgressSub': 'in-progress + review ({n})',
      'v3.kp.kb.kpiDoneSub': '\u0437\u0430\u043a\u0440\u044b\u0442\u043e \u0432 done/',
      'v3.kp.kb.kpiLinks': '\u0421\u0432\u044f\u0437\u0438 / \u0412\u043e\u043b\u043d\u044b',
      'v3.kp.kb.kpiLinksSub': '{waves} \u0432\u043e\u043b\u043d \u00b7 \u0432 \u0432\u043e\u043b\u043d\u0430\u0445: {inWaves}',
      'v3.kp.kb.allGoals': '\u0412\u0441\u0435 \u0446\u0435\u043b\u0438',
      'v3.kp.kb.boardViewAria': '\u0412\u0438\u0434 \u0434\u043e\u0441\u043a\u0438',
      'v3.kp.kb.viewColumns': '\u041a\u043e\u043b\u043e\u043d\u043a\u0438 (\u041a\u0430\u043d\u0431\u0430\u043d)',
      'v3.kp.kb.viewTable': '\u0422\u0430\u0431\u043b\u0438\u0446\u0430 \u0441\u043e \u0441\u0432\u044f\u0437\u044f\u043c\u0438',
      'v3.kp.kb.viewGraph': '\u0413\u0440\u0430\u0444 \u0441\u0432\u044f\u0437\u0435\u0439',
      'v3.kp.kb.searchPh': '\u041f\u043e\u0438\u0441\u043a: card-12, 12, \u043d\u0430\u0437\u0432\u0430\u043d\u0438\u0435, \u0441\u0432\u044f\u0437\u044c...',
      'v3.kp.kb.allEpics': '\u0412\u0441\u0435 \u044d\u043f\u0438\u043a\u0438',
      'v3.kp.kb.echelonAll': '\u0412\u0441\u0435 \u044d\u0448\u0435\u043b\u043e\u043d\u044b',
      'v3.kp.kb.echelonProd': '1. \u041f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u043e (9, 7)',
      'v3.kp.kb.echelonScale': '2. \u041c\u0430\u0441\u0448\u0442\u0430\u0431 \u0438 \u0431\u0430\u043b\u0430\u043d\u0441 (6, 5)',
      'v3.kp.kb.echelonGateways': '3. \u0428\u043b\u044e\u0437\u044b \u0438 \u0441\u0435\u0440\u0432\u0438\u0441\u044b (8, 3, 1, 2, 4, 10)',
      'v3.kp.kb.allNodes': '\u0412\u0441\u0435 \u0443\u0437\u043b\u044b',
      'v3.kp.kb.allWaves': '\u0412\u0441\u0435 \u0432\u043e\u043b\u043d\u044b',
      'v3.kp.kb.onlyWaves': '\u0422\u043e\u043b\u044c\u043a\u043e \u0432 \u0432\u043e\u043b\u043d\u0430\u0445 ({n})',
      'v3.kp.kb.onlySolo': '\u0422\u043e\u043b\u044c\u043a\u043e \u043e\u0434\u0438\u043d\u043e\u0447\u043d\u044b\u0435 ({n})',
      'v3.kp.kb.allRoutes': '\u0412\u0441\u0435 \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u044b',
      'v3.kp.kb.linkedOnly': '\u0421\u043e \u0441\u0432\u044f\u0437\u044f\u043c\u0438',
      'v3.kp.kb.orphansOnly': '\u0421\u0438\u0440\u043e\u0442\u044b',
      'v3.kp.kb.orphanBadge': '\u0441\u0438\u0440\u043e\u0442\u0430',
      'v3.kp.kb.groupByGoal': '\u0413\u0440\u0443\u043f\u043f\u0438\u0440\u043e\u0432\u043a\u0430 \u043f\u043e #goal',
      'v3.kp.kb.goalSelectAll': '\u0412\u0441\u0435 \u043f\u0440\u043e\u0434\u0443\u043a\u0442\u043e\u0432\u044b\u0435 \u0446\u0435\u043b\u0438',
      'v3.kp.kb.unlinkedGroup': '\u0421\u0438\u0440\u043e\u0442\u044b / \u0431\u0435\u0437 \u0446\u0435\u043b\u0438',
      'v3.kp.kb.worksFor': '\u043d\u0430: {goal}',
      'v3.kp.kb.worksForTitle': '\u0420\u0430\u0431\u043e\u0442\u0430\u0435\u0442 \u043d\u0430 \u043f\u0440\u043e\u0434\u0443\u043a\u0442\u043e\u0432\u0443\u044e \u0446\u0435\u043b\u044c: {goal}',
      'v3.kp.kb.blocksBadge': '\u0431\u043b\u043e\u043a\u0438\u0440. {n}',
      'v3.kp.kb.blocksTitle': '\u0411\u043b\u043e\u043a\u0438\u0440\u0443\u0435\u0442 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438: {list}',
      'v3.kp.mk.waits': '\u0436\u0434\u0451\u0442 {n}',
      'v3.kp.mk.after': '\u043f\u043e\u0441\u043b\u0435 {n}',
      'v3.kp.mk.unknown': 'unknown',
      'v3.kp.mk.unknownTitle': '\u0422\u0435\u043b\u0435\u043c\u0435\u0442\u0440\u0438\u044f \u043d\u0435 \u0437\u0430\u043f\u0438\u0441\u0430\u043d\u0430 (unknown)',
      'v3.kp.mk.telemetryTitle': '\u0424\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u0430\u044f \u0442\u0435\u043b\u0435\u043c\u0435\u0442\u0440\u0438\u044f (\u0442\u043e\u043a\u0435\u043d\u044b / \u0432\u0440\u0435\u043c\u044f)',
      'v3.kp.mk.retriesTitle': '\u041f\u043e\u0432\u0442\u043e\u0440\u044b / \u0432\u043e\u0437\u0432\u0440\u0430\u0442\u044b: {n}',
      'v3.kp.mk.goalTitle': '\u041f\u0440\u043e\u0434\u0443\u043a\u0442\u043e\u0432\u0430\u044f \u0446\u0435\u043b\u044c: {goal}',
      'v3.kp.kb.emptyFiltered': '\u041d\u0435\u0442 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a \u043f\u043e \u0442\u0435\u043a\u0443\u0449\u0438\u043c \u0444\u0438\u043b\u044c\u0442\u0440\u0430\u043c',
      'v3.kp.kb.showMore': '\u041f\u043e\u043a\u0430\u0437\u0430\u0442\u044c \u0435\u0449\u0451 {n} (\u043e\u0441\u0442\u0430\u043b\u043e\u0441\u044c {rem})',
      'v3.kp.kb.showMoreRows': '\u041f\u043e\u043a\u0430\u0437\u0430\u0442\u044c \u0435\u0449\u0451 {n} \u0441\u0442\u0440\u043e\u043a (\u043e\u0441\u0442\u0430\u043b\u043e\u0441\u044c {rem})',
      'v3.kp.kb.thCode': '\u041a\u043e\u0434',
      'v3.kp.kb.thTask': '\u0417\u0430\u0434\u0430\u0447\u0430 / \u0442\u0435\u0433\u0438',
      'v3.kp.kb.thStatus': '\u0421\u0442\u0430\u0442\u0443\u0441',
      'v3.kp.kb.thPriority': '\u041f\u0440\u0438\u043e\u0440\u0438\u0442\u0435\u0442',
      'v3.kp.kb.thAssignee': '\u0418\u0441\u043f\u043e\u043b\u043d\u0438\u0442\u0435\u043b\u044c',
      'v3.kp.kb.thEpic': '\u042d\u043f\u0438\u043a',
      'v3.kp.kb.thRoute': '\u041c\u0430\u0440\u0448\u0440\u0443\u0442',
      'v3.kp.kb.thFrom': '\u041e\u0442\u043a\u0443\u0434\u0430',
      'v3.kp.kb.thChildren': '\u0414\u043e\u0447\u0435\u0440\u043d\u0438\u0435 / \u0437\u0430\u0432\u0438\u0441\u0438\u043c\u043e\u0441\u0442\u0438',
      'v3.kp.kb.thChecklist': '\u0427\u0435\u043a-\u043b\u0438\u0441\u0442',
      'v3.kp.kb.thKit': 'Kit',
      'v3.kp.kb.thSpend': '\u041f\u043e\u043f\u044b\u0442\u043a\u0438 / \u0440\u0430\u0441\u0445\u043e\u0434',
      'v3.kp.kb.fromTitle': '\u041f\u043e\u0440\u043e\u0436\u0434\u0435\u043d\u0430 \u043e\u0442: {target}',
      'v3.kp.kb.childrenTitle': '\u0414\u043e\u0447\u0435\u0440\u043d\u0438\u0435: {list}',
      'v3.kp.kb.depsTitle': '\u0417\u0430\u0432\u0438\u0441\u0438\u0442 \u043e\u0442: {list}',
      'v3.kp.kb.checklistTitle': '\u0427\u0435\u043a-\u043b\u0438\u0441\u0442',
      'v3.kp.kb.kitTitle': '\u041a\u043e\u043c\u043f\u043b\u0435\u043a\u0442\u043d\u043e\u0441\u0442\u044c Kit: {list}',
      'v3.kp.kb.attemptsTitle': '\u041a\u043e\u043b\u0438\u0447\u0435\u0441\u0442\u0432\u043e \u043f\u043e\u043f\u044b\u0442\u043e\u043a',
      'v3.kp.kb.spendTitle': '\u0424\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u0438\u0439 \u0440\u0430\u0441\u0445\u043e\u0434',
      'v3.kp.kb.graphAll': '\u0412\u0441\u0435 \u0441\u0432\u044f\u0437\u0438',
      'v3.kp.kb.graphTree': '\u0422\u043e\u043b\u044c\u043a\u043e from-card',
      'v3.kp.kb.graphDeps': '\u0422\u043e\u043b\u044c\u043a\u043e after-card',
      'v3.kp.kb.graphEmpty': '\u0412 \u0442\u0435\u043a\u0443\u0449\u0435\u0439 \u0432\u044b\u0431\u043e\u0440\u043a\u0435 \u043d\u0435\u0442 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a \u0441\u043e \u0441\u0432\u044f\u0437\u044f\u043c\u0438 (from-card / after-card). \u0421\u0431\u0440\u043e\u0441\u044c\u0442\u0435 \u0444\u0438\u043b\u044c\u0442\u0440\u044b \u0438\u043b\u0438 \u043f\u0435\u0440\u0435\u043a\u043b\u044e\u0447\u0438\u0442\u0435 \u0440\u0435\u0436\u0438\u043c \u0441\u0432\u044f\u0437\u0435\u0439.',
      'v3.kp.kb.graphNodes': '\u0443\u0437\u043b\u043e\u0432: {n}',
      'v3.kp.kb.graphHint': '\u043a\u043b\u0438\u043a \u0432\u044b\u0434\u0435\u043b\u044f\u0435\u0442 \u0432\u0441\u044e \u0432\u0435\u0442\u043a\u0443',
      'v3.kp.kb.graphBranch': '\u0432\u0435\u0442\u043a\u0430: {n} \u043a\u0430\u0440\u0442.',
      'v3.kp.kb.openCard': '\u041e\u0442\u043a\u0440\u044b\u0442\u044c \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0443',
      'v3.kp.kb.lifePath': '\u0416\u0438\u0437\u043d\u0435\u043d\u043d\u044b\u0439 \u043f\u0443\u0442\u044c',
      'v3.kp.kb.clearSel': '\u0421\u043d\u044f\u0442\u044c \u0432\u044b\u0434\u0435\u043b\u0435\u043d\u0438\u0435',
      'v3.kp.pr.kpiTotal': '\u0417\u0430\u043f\u0443\u0449\u0435\u043d\u043e / \u0432\u0441\u0435\u0433\u043e',
      'v3.kp.pr.kpiTotalSub': '{pct}% \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043d\u043e',
      'v3.kp.pr.kpiDone': '\u0413\u043e\u0442\u043e\u0432\u043e / \u043f\u0440\u0438\u043d\u044f\u0442\u043e',
      'v3.kp.pr.kpiDoneSub': '\u0430\u0440\u0442\u0435\u0444\u0430\u043a\u0442\u044b: {done}/{total}',
      'v3.kp.pr.kpiInProgressNow': '\u0412 \u0440\u0430\u0431\u043e\u0442\u0435 \u0441\u0435\u0439\u0447\u0430\u0441',
      'v3.kp.pr.kpiInProgressNowSub': '\u0411\u044d\u043a\u043b\u043e\u0433: {n}',
      'v3.kp.pr.qfAria': '\u0424\u0438\u043b\u044c\u0442\u0440 \u043e\u0431\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0438 \u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u0430',
      'v3.kp.pr.qfWorking': '\u0421\u0435\u0439\u0447\u0430\u0441 \u0432 \u0440\u0430\u0431\u043e\u0442\u0435',
      'v3.kp.pr.qfBacklog': '\u0411\u044d\u043a\u043b\u043e\u0433',
      'v3.kp.pr.qfDone': '\u0417\u0430\u0432\u0435\u0440\u0448\u0451\u043d\u043d\u044b\u0435',
      'v3.kp.pr.qfAll': '\u0412\u0441\u0435',
      'v3.kp.pr.sortAria': '\u0421\u043e\u0440\u0442\u0438\u0440\u043e\u0432\u043a\u0430 \u043f\u043e\u0442\u043e\u043a\u0430',
      'v3.kp.pr.sortSituation': '\u041f\u043e \u043e\u0431\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0435 (\u0432 \u0440\u0430\u0431\u043e\u0442\u0435 + \u0441\u0432\u0435\u0436\u0438\u0435)',
      'v3.kp.pr.sortNewest': '\u041f\u043e \u043d\u043e\u0432\u0438\u0437\u043d\u0435 (\u043d\u043e\u043c\u0435\u0440 \u2193)',
      'v3.kp.pr.sortTokens': '\u041f\u043e \u0440\u0430\u0441\u0445\u043e\u0434\u0443 (\u0442\u043e\u043a\u0435\u043d\u044b \u2193)',
      'v3.kp.pr.sortTime': '\u041f\u043e \u0432\u0440\u0435\u043c\u0435\u043d\u0438 (Run \u2193)',
      'v3.kp.pr.secStart': '\u0421\u0442\u0430\u0440\u0442 \u0437\u0430\u0434\u0430\u0447\u0438',
      'v3.kp.pr.secTimeline': '\u041b\u0435\u043d\u0442\u0430 \u043f\u0443\u0442\u0438 \u0438 \u0442\u0435\u043b\u0435\u043c\u0435\u0442\u0440\u0438\u044f',
      'v3.kp.pr.secOutcome': '\u0418\u0442\u043e\u0433 \u0438 \u0441\u0432\u043e\u0434\u043a\u0430 \u0442\u0435\u043b\u0435\u043c\u0435\u0442\u0440\u0438\u0438',
      'v3.kp.pr.startDate': '\u0421\u0442\u0430\u0440\u0442',
      'v3.kp.pr.startNode': '\u0418\u043d\u0438\u0446\u0438\u0430\u0442\u043e\u0440',
      'v3.kp.pr.startParent': '\u0426\u0435\u043b\u044c / \u0440\u043e\u0434\u0438\u0442\u0435\u043b\u044c',
      'v3.kp.pr.noEvents': '\u0421\u043e\u0431\u044b\u0442\u0438\u044f \u0438\u0441\u0442\u043e\u0440\u0438\u0438 \u0432 \u044d\u0442\u043e\u0439 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0435 \u043f\u043e\u043a\u0430 \u043d\u0435 \u0437\u0430\u043f\u0438\u0441\u0430\u043d\u044b.',
      'v3.kp.pr.outcomeDeliverable': '\u0420\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442 / \u0446\u0435\u043b\u044c',
      'v3.kp.pr.mUsd': 'USD (\u041e\u0426\u0415\u041d\u041a\u0410)',
      'v3.kp.pr.evAttempt': '\u043f\u043e\u043f\u044b\u0442\u043a\u0430',
      'v3.kp.pr.evReturn': '\u0432\u043e\u0437\u0432\u0440\u0430\u0442',
      'v3.kp.pr.evClose': '\u0437\u0430\u043a\u0440\u044b\u0442\u0438\u0435',
      'v3.kp.pr.evApproval': '\u0441\u043e\u0433\u043b\u0430\u0441.',
      'v3.kp.pr.kpiAssets': '\u0424\u0430\u0439\u043b\u044b production/',
      'v3.kp.pr.kpiAssetsSub': '\u0441 \u043f\u0440\u0435\u0432\u044c\u044e \u0438 \u043b\u0435\u0439\u0431\u043b\u0430\u043c\u0438',
      'v3.kp.pr.kpiFirstTry': '1-\u044f \u043f\u043e\u043f\u044b\u0442\u043a\u0430',
      'v3.kp.pr.kpiFirstTrySub': 'Plumb pass: {pct}%',
      'v3.kp.pr.kpiTokens': '\u0422\u043e\u043a\u0435\u043d\u044b / \u0432\u043e\u0437\u0432\u0440\u0430\u0442\u044b',
      'v3.kp.pr.kpiTokensSub': '{att} \u043f\u043e\u043f\u044b\u0442. \u00b7 \u0432\u043e\u0437\u0432\u0440.: {ret}',
      'v3.kp.pr.modeAria': '\u0412\u0438\u0434 \u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u0430',
      'v3.kp.pr.modeFlow': '\u041f\u043e\u0442\u043e\u043a (\u043f\u0440\u043e\u0446\u0435\u0441\u0441\u044b)',
      'v3.kp.pr.modeVisual': '\u0410\u0441\u0441\u0435\u0442\u044b (\u0432\u0438\u0437\u0443\u0430\u043b)',
      'v3.kp.pr.modeChains': '\u0426\u0435\u043f\u043e\u0447\u043a\u0438',
      'v3.kp.pr.allTypes': '\u0412\u0441\u0435 \u0442\u0438\u043f\u044b',
      'v3.kp.pr.allStatuses': '\u0412\u0441\u0435 \u0441\u0442\u0430\u0442\u0443\u0441\u044b',
      'v3.kp.pr.withReturns': '\u0421 \u0432\u043e\u0437\u0432\u0440\u0430\u0442\u0430\u043c\u0438',
      'v3.kp.pr.searchPh': '\u041f\u043e\u0438\u0441\u043a: \u0444\u0430\u0439\u043b, \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430, \u0432\u043e\u043b\u043d\u0430, \u043f\u0443\u0442\u044c...',
      'v3.kp.pr.emptyStream': '\u041d\u0435\u0442 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a \u043f\u043e\u0442\u043e\u043a\u0430 \u043f\u043e \u0432\u044b\u0431\u0440\u0430\u043d\u043d\u044b\u043c \u0444\u0438\u043b\u044c\u0442\u0440\u0430\u043c',
      'v3.kp.pr.emptyAssets': '\u041d\u0435\u0442 \u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u0435\u043d\u043d\u044b\u0445 \u0430\u0440\u0442\u0435\u0444\u0430\u043a\u0442\u043e\u0432 \u043f\u043e \u0432\u044b\u0431\u0440\u0430\u043d\u043d\u044b\u043c \u0444\u0438\u043b\u044c\u0442\u0440\u0430\u043c',
      'v3.kp.pr.showMoreStream': '\u041f\u043e\u043a\u0430\u0437\u0430\u0442\u044c \u0435\u0449\u0451 {n} \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a \u043f\u043e\u0442\u043e\u043a\u0430 (\u043e\u0441\u0442\u0430\u043b\u043e\u0441\u044c {rem})',
      'v3.kp.pr.showMoreAssets': '\u041f\u043e\u043a\u0430\u0437\u0430\u0442\u044c \u0435\u0449\u0451 \u0430\u0440\u0442\u0435\u0444\u0430\u043a\u0442\u044b (\u043e\u0441\u0442\u0430\u043b\u043e\u0441\u044c {rem})',
      'v3.kp.pr.approval': '\u0421\u043e\u0433\u043b\u0430\u0441.',
      'v3.kp.pr.models': '\u041c\u043e\u0434\u0435\u043b\u0438',
      'v3.kp.pr.events': '\u0421\u043e\u0431\u044b\u0442\u0438\u0439',
      'v3.kp.pr.returns': '\u0412\u043e\u0437\u0432\u0440.',
      'v3.kp.pr.tokens': '\u0422\u041e\u041a\u0415\u041d\u042b',
      'v3.kp.pr.runTime': '\u0412\u0420\u0415\u041c\u042f RUN',
      'v3.kp.pr.entries': '{n} \u0437\u0430\u043f\u0438\u0441.',
      'v3.kp.pr.noSpend': '\u0440\u0430\u0441\u0445\u043e\u0434 \u043d\u0435 \u0437\u0430\u043f\u0438\u0441\u0430\u043d',
      'v3.kp.pr.fromHistory': '\u043f\u043e \u0438\u0441\u0442\u043e\u0440\u0438\u0438',
      'v3.kp.pr.noTime': '\u0432\u0440\u0435\u043c\u044f \u043d\u0435 \u0437\u0430\u043f\u0438\u0441\u0430\u043d\u043e',
      'v3.kp.pr.cache': '\u041a\u042d\u0428',
      'v3.kp.pr.out': 'OUT',
      'v3.kp.pr.evAtt': '\u0421\u041e\u0411/\u041f\u041e\u041f',
      'v3.kp.pr.nodes': '\u0423\u0417\u041b\u042b',
      'v3.kp.pr.nodesUnit': '{n} \u0443\u0437\u043b.',
      'v3.kp.pr.expandPath': '\u0420\u0430\u0441\u043a\u0440\u044b\u0442\u044c \u043f\u0443\u0442\u044c',
      'v3.kp.pr.collapsePath': '\u0421\u0432\u0435\u0440\u043d\u0443\u0442\u044c \u043f\u0443\u0442\u044c',
      'v3.kp.pr.flowAria': '\u041f\u0440\u043e\u0446\u0435\u0441\u0441\u043d\u0430\u044f \u0446\u0435\u043f\u043e\u0447\u043a\u0430',
      'v3.kp.pr.mTokens': '\u0422\u041e\u041a\u0415\u041d\u042b',
      'v3.kp.pr.mCacheRead': 'CACHE-READ',
      'v3.kp.pr.mOutput': '\u0412\u042b\u0425\u041e\u0414',
      'v3.kp.pr.mTime': '\u0412\u0420\u0415\u041c\u042f',
      'v3.kp.pr.mAttempts': '\u041f\u041e\u041f\u042b\u0422\u041a\u0418',
      'v3.kp.pr.mApproval': '\u0421\u041e\u0413\u041b\u0410\u0421.',
      'v3.kp.pr.miniProcTitle': '\u041f\u0440\u043e\u0446\u0435\u0441\u0441\u043d\u0430\u044f \u043c\u043e\u0434\u0435\u043b\u044c \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438: Intent -> Spec -> Plumb -> Kit -> Run -> Core',
      'v3.kp.pr.openLifePathTitle': '\u041e\u0442\u043a\u0440\u044b\u0442\u044c \u043f\u043e\u043b\u043d\u044b\u0439 \u0416\u0438\u0437\u043d\u0435\u043d\u043d\u044b\u0439 \u043f\u0443\u0442\u044c \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438 {code}',
      'v3.kp.pr.chainTreePrefix': '\u0414\u0435\u0440\u0435\u0432\u043e from-card',
      'v3.kp.pr.goalTreePrefix': '\u041f\u0440\u043e\u0434\u0443\u043a\u0442\u043e\u0432\u0430\u044f \u0446\u0435\u043b\u044c (#goal)',
      'v3.kp.pr.orphansChainTitle': '\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0438-\u0441\u0438\u0440\u043e\u0442\u044b (\u0431\u0435\u0437 #goal)',
      'v3.kp.pr.standalone': '\u041e\u0434\u0438\u043d\u043e\u0447\u043d\u044b\u0435',
      'v3.kp.pr.activeCount': '\u0430\u043a\u0442\u0438\u0432\u043d.: {n}',
      'v3.kp.pr.chainEmpty': '\u041a\u043e\u0440\u043d\u0435\u0432\u0430\u044f \u0446\u0435\u043f\u043e\u0447\u043a\u0430 \u0431\u0435\u0437 \u0440\u0430\u0441\u043a\u0440\u044b\u0442\u044b\u0445 \u0434\u043e\u0447\u0435\u0440\u043d\u0438\u0445 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a (\u043e\u0442\u043a\u0440\u043e\u0439\u0442\u0435 \u0416\u0438\u0437\u043d\u0435\u043d\u043d\u044b\u0439 \u043f\u0443\u0442\u044c \u043a\u043e\u0440\u043d\u044f).',
      'v3.kp.pr.toolsTitle': '\u0418\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442\u044b \u043c\u0430\u0441\u0442\u0435\u0440\u0441\u043a\u043e\u0439 (tool-usage.log)',
      'v3.kp.pr.guardsTitle': '\u0421\u0442\u0440\u0430\u0436\u0430 \u043a\u0430\u0447\u0435\u0441\u0442\u0432\u0430 (guard-events)',
      'v3.kp.modal.fiveFields': '5 \u043f\u043e\u043b\u0435\u0439 \u0437\u0430\u0434\u0430\u0447\u0438 (kind | delivers | readiness criterion | attempt budget | where next)',
      'v3.kp.modal.fKind': 'kind (\u0442\u0438\u043f)',
      'v3.kp.modal.fDelivers': 'delivers (\u0447\u0442\u043e \u0434\u0430\u0451\u0442)',
      'v3.kp.modal.fCriterion': 'readiness criterion',
      'v3.kp.modal.fBudget': 'attempt budget',
      'v3.kp.modal.fNext': 'where next',
      'v3.kp.modal.attemptsPrefix': '\u043f\u043e\u043f\u044b\u0442\u043e\u043a: {n}',
      'v3.kp.modal.links': '\u0421\u0432\u044f\u0437\u0438 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438',
      'v3.kp.modal.linksEmpty': '\u0421\u0432\u044f\u0437\u0438 (from-card, children, linkedCards) \u043d\u0435 \u0437\u0430\u0444\u0438\u043a\u0441\u0438\u0440\u043e\u0432\u0430\u043d\u044b.',
      'v3.kp.modal.relParent': '\u0420\u043e\u0434\u0438\u0442\u0435\u043b\u044c\u0441\u043a\u0430\u044f (fromCard)',
      'v3.kp.modal.relChildren': '\u0414\u043e\u0447\u0435\u0440\u043d\u0438\u0435 (children)',
      'v3.kp.modal.relDeps': '\u0417\u0430\u0432\u0438\u0441\u0438\u0442 \u043e\u0442 (after-card)',
      'v3.kp.modal.relDependents': '\u0416\u0434\u0443\u0442 \u044d\u0442\u0443 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0443',
      'v3.kp.modal.relBlocks': '\u0411\u043b\u043e\u043a\u0438\u0440\u0443\u0435\u0442 (blocks)',
      'v3.kp.modal.relWorksFor': '\u0420\u0430\u0431\u043e\u0442\u0430\u0435\u0442 \u043d\u0430 \u0446\u0435\u043b\u044c (#goal)',
      'v3.kp.modal.relMentions': '\u0423\u043f\u043e\u043c\u044f\u043d\u0443\u0442\u044b\u0435 (linkedCards)',
      'v3.kp.modal.lgFrom': '\u041e\u0442\u043a\u0443\u0434\u0430 / \u0437\u0430\u0432\u0438\u0441\u0438\u043c\u043e\u0441\u0442\u0438',
      'v3.kp.modal.lgCard': '\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0430',
      'v3.kp.modal.lgTo': '\u0414\u043e\u0447\u0435\u0440\u043d\u0438\u0435 / \u0437\u0430\u0432\u0438\u0441\u0438\u043c\u044b\u0435',
      'v3.kp.modal.kitTitle': '\u041a\u043e\u043c\u043f\u043b\u0435\u043a\u0442\u043d\u043e\u0441\u0442\u044c Kit (6/6)',
      'v3.kp.modal.kitUnknown': '\u043d\u0435\u0442 \u0434\u0430\u043d\u043d\u044b\u0445 \u043e Kit',
      'v3.kp.modal.historyTitle': '\u0418\u0441\u0442\u043e\u0440\u0438\u044f \u0438 \u0442\u0435\u043b\u0435\u043c\u0435\u0442\u0440\u0438\u044f',
      'v3.kp.modal.historyEntries': '{n} \u0437\u0430\u043f\u0438\u0441\u0435\u0439',
      'v3.kp.modal.noTelemetry': '\u0422\u0435\u043b\u0435\u043c\u0435\u0442\u0440\u0438\u044f \u0440\u0430\u0441\u0445\u043e\u0434\u0430 \u0435\u0449\u0451 \u043d\u0435 \u0437\u0430\u043f\u0438\u0441\u0430\u043d\u0430 \u0432 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0435.',
      'v3.kp.modal.usd': 'USD (\u0442\u0430\u0440\u0438\u0444)',
      'v3.kp.modal.engine': '\u0414\u0432\u0438\u0436\u043e\u043a',
      'v3.kp.modal.result': '\u0420\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442',
      'v3.kp.modal.passport': '\u041f\u0430\u0441\u043f\u043e\u0440\u0442 \u0438 \u043c\u0435\u0442\u043a\u0438',
      'v3.kp.modal.epicBoard': '\u042d\u043f\u0438\u043a / \u0434\u043e\u0441\u043a\u0430',
      'v3.kp.modal.createdModified': '\u0421\u043e\u0437\u0434\u0430\u043d\u0430 / \u043e\u0431\u043d\u043e\u0432\u043b.',
      'v3.kp.modal.closedAt': '\u0437\u0430\u043a\u0440\u044b\u0442\u0430',
      'v3.kp.modal.labels': '\u041c\u0435\u0442\u043a\u0438',
      'v3.kp.modal.openLifePath': '\u041e\u0442\u043a\u0440\u044b\u0442\u044c \u0416\u0438\u0437\u043d\u0435\u043d\u043d\u044b\u0439 \u043f\u0443\u0442\u044c',
      'v3.kp.modal.processModel': '\u041f\u0440\u043e\u0446\u0435\u0441\u0441\u043d\u0430\u044f \u043c\u043e\u0434\u0435\u043b\u044c',
      'v3.kp.modal.artifactDesc': '\u041e\u043f\u0438\u0441\u0430\u043d\u0438\u0435 \u0430\u0440\u0442\u0435\u0444\u0430\u043a\u0442\u0430',
      'v3.kp.modal.filePath': '\u041f\u0443\u0442\u044c \u043a \u0444\u0430\u0439\u043b\u0443',
      'v3.kp.modal.params': '\u041f\u0430\u0440\u0430\u043c\u0435\u0442\u0440\u044b',
      'v3.kp.modal.type': '\u0422\u0438\u043f',
      'v3.kp.modal.wave': '\u0412\u043e\u043b\u043d\u0430',
      'v3.kp.modal.card': '\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0430',
      'v3.kp.modal.updated': '\u041e\u0431\u043d\u043e\u0432\u043b\u0451\u043d',
      'v3.kp.modal.openCardCode': '\u041e\u0442\u043a\u0440\u044b\u0442\u044c \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0443 {code}',
      'v3.kp.modal.nodeChain': '\u0426\u0435\u043f\u043e\u0447\u043a\u0430 \u0443\u0437\u043b\u043e\u0432',
      'v3.kp.modal.routeEvents': '\u0421\u043e\u0431\u044b\u0442\u0438\u044f \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u0430',
      'v3.kp.modal.cardLinkGraph': '\u0413\u0440\u0430\u0444 \u0441\u0432\u044f\u0437\u0435\u0439 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438',
      'v3.kp.modal.openInKanban': '\u041e\u0442\u043a\u0440\u044b\u0442\u044c \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0443',
      'v3.kp.modal.cardCreated': '\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 \u0441\u043e\u0437\u0434\u0430\u043d\u0430',
      'v3.kp.modal.routeStandard': '\u0441\u0442\u0430\u043d\u0434\u0430\u0440\u0442\u043d\u044b\u0439',
      'v3.kp.modal.closing': '\u0417\u0430\u043a\u0440\u044b\u0442\u0438\u0435',
      'v3.kp.modal.tabSummary': '\u0421\u0432\u043e\u0434\u043a\u0430',
      'v3.kp.modal.tabFullText': '\u041f\u043e\u043b\u043d\u044b\u0439 \u0442\u0435\u043a\u0441\u0442 (.md)',
      'v3.kp.modal.loadingFull': '\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430 \u043f\u043e\u043b\u043d\u043e\u0433\u043e \u0444\u0430\u0439\u043b\u0430 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438...',
      'v3.kp.modal.loadError': '\u041d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u0437\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044c \u043f\u043e\u043b\u043d\u044b\u0439 \u0444\u0430\u0439\u043b \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438.',
      'v3.kp.modal.sourceFile': '\u0418\u0441\u0445\u043e\u0434\u043d\u044b\u0439 \u0444\u0430\u0439\u043b'
    }
  };

  if (root.FORMA_V3_SHELL && typeof root.FORMA_V3_SHELL.registerStrings === 'function') {
    root.FORMA_V3_SHELL.registerStrings('en', V3_KP_STRINGS.en);
    root.FORMA_V3_SHELL.registerStrings('ru', V3_KP_STRINGS.ru);
  }

  function tr(key, fallback, vars) {
    if (typeof root.v3t === 'function') {
      return root.v3t(key, fallback, vars);
    }
    var dict = V3_KP_STRINGS.en;
    var raw = Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : (fallback !== undefined ? fallback : key);
    if (!vars) return String(raw);
    return String(raw).replace(/\{(\w+)\}/g, function (m, k) {
      return Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m;
    });
  }

  function activeLang() {
    if (root.FORMA_V3_SHELL && typeof root.FORMA_V3_SHELL.getLang === 'function') {
      return root.FORMA_V3_SHELL.getLang();
    }
    return (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang === 'ru') ? 'ru' : 'en';
  }

  var KIT_UNITS = [
    { key: 'role', labelKey: 'v3.kp.kit.role', hintKey: 'v3.kp.kit.roleHint', fallback: 'Role', hintFallback: 'executor profile' },
    { key: 'skill', labelKey: 'v3.kp.kit.skill', hintKey: 'v3.kp.kit.skillHint', fallback: 'Skill', hintFallback: 'methods / skills' },
    { key: 'tool', labelKey: 'v3.kp.kit.tool', hintKey: 'v3.kp.kit.toolHint', fallback: 'Tool', hintFallback: 'CLI / MCP / scripts' },
    { key: 'access', labelKey: 'v3.kp.kit.access', hintKey: 'v3.kp.kit.accessHint', fallback: 'Access', hintFallback: 'keys / rights / zone' },
    { key: 'data', labelKey: 'v3.kp.kit.data', hintKey: 'v3.kp.kit.dataHint', fallback: 'Data', hintFallback: 'inputs / references' },
    { key: 'model', labelKey: 'v3.kp.kit.model', hintKey: 'v3.kp.kit.modelHint', fallback: 'Model', hintFallback: 'selected engine' }
  ];

  var STATUS_META = {
    backlog: { key: 'backlog', labelKey: 'v3.kp.status.backlog', fallback: 'Backlog', col: 'backlog', color: '#8a7f6c', soft: '#eee7d9' },
    todo: { key: 'todo', labelKey: 'v3.kp.status.todo', fallback: 'Assigned', col: 'assigned', color: '#30485c', soft: '#e4ebf0' },
    'in-progress': { key: 'in-progress', labelKey: 'v3.kp.status.inProgress', fallback: 'In Progress', col: 'inProgress', color: '#b85c2d', soft: '#f5e9dc' },
    review: { key: 'review', labelKey: 'v3.kp.status.review', fallback: 'Review', col: 'inProgress', color: '#9b7620', soft: '#f6efd9' },
    done: { key: 'done', labelKey: 'v3.kp.status.done', fallback: 'Done', col: 'done', color: '#315939', soft: '#e7f0e6' }
  };

  var KB_COLUMNS = [
    { key: 'backlog', labelKey: 'v3.kp.status.backlog', fallback: 'Backlog', descKey: 'v3.kp.col.backlogDesc', descFallback: 'Waiting for slicing / admission', color: '#8a7f6c' },
    { key: 'assigned', labelKey: 'v3.kp.status.todo', fallback: 'Assigned', descKey: 'v3.kp.col.assignedDesc', descFallback: 'Todo / ready to start', color: '#30485c' },
    { key: 'inProgress', labelKey: 'v3.kp.status.inProgress', fallback: 'In Progress', descKey: 'v3.kp.col.inProgressDesc', descFallback: 'In Progress and Review', color: '#b85c2d' },
    { key: 'done', labelKey: 'v3.kp.status.done', fallback: 'Done', descKey: 'v3.kp.col.doneDesc', descFallback: 'Closed and accepted', color: '#315939' }
  ];

  var NODE_COLORS = {
    intent: '#30485c',
    spec: '#6f4f85',
    plumb: '#2b6782',
    kit: '#b85c2d',
    run: '#315939',
    core: '#8f322a',
    human: '#82456e',
    broker: '#9b7620',
    archivist: '#4b6a7a',
    describer: '#8c5a2b',
    executor: '#5c6e46',
    verifier: '#315939'
  };

  var ENG_COLORS = {
    claude: '#b45309',
    gemini: '#1d4ed8',
    dsh: '#6d28d9',
    opencode: '#047857',
    zcode: '#0e7490',
    codex: '#475569',
    agy: '#1d4ed8'
  };

  var KIND_META = {
    ui: { labelKey: 'v3.kp.kind.ui', fallback: 'UI / Dashboard', badge: 'UI', fg: '#2a455a', bg: '#dde7ef', bg2: '#eef3f7', accent: '#b85c2d' },
    dashboard: { labelKey: 'v3.kp.kind.dashboard', fallback: 'Dashboard', badge: 'DASH', fg: '#2a455a', bg: '#dce7ef', bg2: '#eff4f8', accent: '#30485c' },
    app: { labelKey: 'v3.kp.kind.app', fallback: 'Plugin / App', badge: 'APP', fg: '#4a3360', bg: '#e8dff0', bg2: '#f4f0f8', accent: '#6f4f85' },
    plugin: { labelKey: 'v3.kp.kind.plugin', fallback: 'Plugin / App', badge: 'PLG', fg: '#4a3360', bg: '#e8dff0', bg2: '#f4f0f8', accent: '#6f4f85' },
    code: { labelKey: 'v3.kp.kind.code', fallback: 'Code / Script', badge: 'CODE', fg: '#284d30', bg: '#dceadf', bg2: '#eef5ef', accent: '#315939' },
    script: { labelKey: 'v3.kp.kind.script', fallback: 'Script', badge: 'JS', fg: '#284d30', bg: '#dceadf', bg2: '#eef5ef', accent: '#315939' },
    docs: { labelKey: 'v3.kp.kind.docs', fallback: 'Documentation', badge: 'DOC', fg: '#6e4e18', bg: '#f3e7c8', bg2: '#fbf4e3', accent: '#9b7620' },
    spec: { labelKey: 'v3.kp.kind.spec', fallback: 'Spec / Protocol', badge: 'SPEC', fg: '#753d1c', bg: '#f3dfd1', bg2: '#faf0e8', accent: '#b85c2d' },
    protocol: { labelKey: 'v3.kp.kind.protocol', fallback: 'Protocol', badge: 'LAW', fg: '#753d1c', bg: '#f3dfd1', bg2: '#faf0e8', accent: '#b85c2d' },
    site: { labelKey: 'v3.kp.kind.site', fallback: 'Site / Build', badge: 'WEB', fg: '#284d30', bg: '#dceadf', bg2: '#edf4ee', accent: '#3b6e4c' },
    config: { labelKey: 'v3.kp.kind.config', fallback: 'Config / Infra', badge: 'CFG', fg: '#4d463a', bg: '#e7e0d2', bg2: '#f4efe6', accent: '#6f5a42' },
    media: { labelKey: 'v3.kp.kind.media', fallback: 'Media / Asset', badge: 'IMG', fg: '#73303e', bg: '#f0dce0', bg2: '#f8eef0', accent: '#963c4f' },
    asset: { labelKey: 'v3.kp.kind.asset', fallback: 'Asset / Graphics', badge: 'ART', fg: '#73303e', bg: '#f0dce0', bg2: '#f8eef0', accent: '#963c4f' },
    'production-asset': { labelKey: 'v3.kp.kind.asset', fallback: 'Asset / Graphics', badge: 'ART', fg: '#73303e', bg: '#f0dce0', bg2: '#f8eef0', accent: '#963c4f' },
    data: { labelKey: 'v3.kp.kind.data', fallback: 'Data / JSON', badge: 'DATA', fg: '#2a455a', bg: '#dbe6ec', bg2: '#edf3f6', accent: '#3d6b80' },
    catalog: { labelKey: 'v3.kp.kind.catalog', fallback: 'Catalog / Covers', badge: 'CAT', fg: '#753d1c', bg: '#f3dfd1', bg2: '#faf0e8', accent: '#b85c2d' },
    header: { labelKey: 'v3.kp.kind.header', fallback: 'Headers / Banners', badge: 'HDR', fg: '#2a455a', bg: '#dde7ef', bg2: '#eff4f8', accent: '#30485c' },
    'card-asset': { labelKey: 'v3.kp.kind.cardAsset', fallback: 'Card Assets', badge: 'ART', fg: '#284d30', bg: '#dceadf', bg2: '#eef5ef', accent: '#315939' },
    card: { labelKey: 'v3.kp.kind.card', fallback: 'Card / Track', badge: 'TASK', fg: '#52493b', bg: '#e8e0cf', bg2: '#f5f0e6', accent: '#b85c2d' }
  };

  var FLOW_STAGES = [
    { key: 'entry', label: 'Entry' },
    { key: 'approval', label: 'Approval' },
    { key: 'spec', label: 'Spec' },
    { key: 'plumb', label: 'Plumb' },
    { key: 'kit', label: 'Kit' },
    { key: 'run', label: 'Run' },
    { key: 'intent', label: 'Intent' },
    { key: 'core', label: 'Core' },
    { key: 'done', label: 'Done' }
  ];

  var MINI_PROCESS_STAGES = [
    { key: 'intent', label: 'Intent' },
    { key: 'spec', label: 'Spec' },
    { key: 'plumb', label: 'Plumb' },
    { key: 'kit', label: 'Kit' },
    { key: 'run', label: 'Run' },
    { key: 'core', label: 'Core' }
  ];

  // Generic sandbox data used only when Demo mode is active and state.cards is empty.
  function buildDemoCardsAndItems() {
    var nowMs = Date.now();
    var pad2 = function (n) { return n < 10 ? '0' + n : String(n); };
    var demoDate = function (daysAgo, hh, mm) {
      var d = new Date(nowMs - daysAgo * 86400000);
      d.setUTCHours(hh || 0, mm || 0, 0, 0);
      return d;
    };
    var demoIso = function (daysAgo, hh, mm) { return demoDate(daysAgo, hh, mm).toISOString().replace(/\.\d{3}Z$/, 'Z'); };
    var demoDay = function (daysAgo) { return demoDate(daysAgo, 12, 0).toISOString().slice(0, 10); };
    var demoStamp = function (daysAgo, hh, mm) { return demoDay(daysAgo) + ' ' + pad2(hh) + ':' + pad2(mm); };

    var demoCards = [
      {
        id: 'card-10', num: 10, title: 'Workspace architecture specification', status: 'done',
        priority: 'high', assignee: 'Core', epic: '6. Discussion', epicNum: 6, contour: 'epic-6', contourClass: 'workshop', laneClass: 'workshop', contourOwner: 'Spec', route: 'epic-6', wave: 'wave-1',
        labels: ['goal-core', 'wave-1'], isGoalTag: true, goalLabel: 'goal-core',
        created: demoIso(6, 9, 0), modified: demoIso(4, 15, 0), completedAt: demoIso(4, 15, 0),
        fiveFields: { kind: 'spec', delivers: 'System module architecture and contracts', ready: 'Contract schema verified', budget: '3', next: 'Wave 2 implementation' },
        checklist: { done: 3, total: 3, items: [{ text: 'Define module boundaries', done: true }, { text: 'Verify API contract', done: true }, { text: 'Approve specification', done: true }] },
        kit: { known: true, count: 6, total: 6, present: ['role', 'skill', 'tool', 'access', 'data', 'model'], missing: [], parts: { role: 'spec-architect', skill: 'architecture', tool: 'read_file', access: 'docs/', data: 'SPEC.md', model: 'standard-tier' } },
        attempts: 1, returns: 0, tokens: 185000, cacheRead: 142000, outTokens: 12400, seconds: 210, estUsd: 0.14, engines: ['primary'],
        historyLines: ['Intent, ' + demoStamp(6, 9, 0) + ': opened card', 'Spec, ' + demoStamp(6, 10, 15) + ': sliced scope', 'Plumb, ' + demoStamp(5, 8, 30) + ': pass role match', 'Run, ' + demoStamp(5, 11, 0) + ': attempt, 185000 tokens, 12400 out', 'Core, ' + demoStamp(4, 15, 0) + ': stage close accepted']
      },
      {
        id: 'card-11', num: 11, title: 'Data collector module implementation', status: 'done',
        priority: 'high', assignee: 'Core', epic: '7. Channels', epicNum: 7, contour: 'epic-7', contourClass: 'production_run', laneClass: 'production', contourOwner: 'Run', route: 'epic-7', wave: 'wave-2',
        labels: ['goal-core', 'wave-2', 'from-card-10'], isGoalTag: true, goalLabel: 'goal-core',
        fromCard: 'card-10', after: [],
        created: demoIso(3, 9, 0), modified: demoIso(2, 16, 0), completedAt: demoIso(2, 16, 0),
        fiveFields: { kind: 'code', delivers: 'Dynamic workspace state collector', ready: 'Unit tests green', budget: '3', next: 'UI integration' },
        checklist: { done: 2, total: 2, items: [{ text: 'Implement collector', done: true }, { text: 'Run unit tests', done: true }] },
        kit: { known: true, count: 6, total: 6, present: ['role', 'skill', 'tool', 'access', 'data', 'model'], missing: [], parts: { role: 'run-engineer', skill: 'node-cjs', tool: 'run_command', access: 'data/', data: 'card-10', model: 'standard-tier' } },
        attempts: 1, returns: 0, tokens: 240000, cacheRead: 195000, outTokens: 18200, seconds: 320, estUsd: 0.21, engines: ['primary'],
        historyLines: ['Intent, ' + demoStamp(3, 9, 0) + ': opened card', 'Plumb, ' + demoStamp(3, 9, 20) + ': pass role match', 'Run, ' + demoStamp(3, 14, 0) + ': attempt, 240000 tokens, 18200 out', 'Core, ' + demoStamp(2, 16, 0) + ': stage close accepted']
      },
      {
        id: 'card-12', num: 12, title: 'Interactive board & process stream UI', status: 'in-progress',
        priority: 'high', assignee: 'Run', epic: '7. Channels', epicNum: 7, contour: 'epic-7', contourClass: 'production_run', laneClass: 'production', contourOwner: 'Run', route: 'epic-7', wave: 'wave-2',
        labels: ['goal-ui', 'wave-2', 'from-card-10', 'after-card-11'], isGoalTag: true, goalLabel: 'goal-ui',
        fromCard: 'card-10', after: ['card-11'],
        created: demoIso(1, 10, 0), modified: demoIso(0, 11, 30), completedAt: null,
        fiveFields: { kind: 'ui', delivers: 'Kanban 3 views and Production 3-column flow', ready: 'All views render cleanly', budget: '3', next: 'Contract tests' },
        checklist: { done: 2, total: 3, items: [{ text: 'Columns, Table, Graph views', done: true }, { text: 'Production 9-stage flow', done: true }, { text: 'Final visual check', done: false }] },
        kit: { known: true, count: 6, total: 6, present: ['role', 'skill', 'tool', 'access', 'data', 'model'], missing: [], parts: { role: 'run-dashboard', skill: 'web-ui', tool: 'edit_file', access: 'web/js/', data: 'card-11', model: 'standard-tier' } },
        attempts: 2, returns: 1, tokens: 310000, cacheRead: 255000, outTokens: 21500, seconds: 420, estUsd: 0.29, engines: ['secondary'],
        historyLines: ['Intent, ' + demoStamp(1, 10, 0) + ': opened card', 'Spec, ' + demoStamp(1, 10, 30) + ': prepared spec', 'Plumb, ' + demoStamp(1, 10, 45) + ': pass role match', 'Run, ' + demoStamp(1, 15, 0) + ': attempt, return for polish', 'Run, ' + demoStamp(0, 11, 30) + ': attempt, 310000 tokens, 21500 out']
      },
      {
        id: 'card-13', num: 13, title: 'Contract tests and locale parity', status: 'todo',
        priority: 'medium', assignee: 'Kit', epic: '5. Balance', epicNum: 5, contour: 'epic-5', contourClass: 'workshop', laneClass: 'workshop', contourOwner: 'Core', route: 'epic-5', wave: 'wave-3',
        labels: ['goal-ui', 'wave-3', 'from-card-10', 'after-card-12'], isGoalTag: true, goalLabel: 'goal-ui',
        fromCard: 'card-10', after: ['card-12'],
        created: demoIso(0, 12, 0), modified: demoIso(0, 12, 0), completedAt: null,
        fiveFields: { kind: 'test', delivers: 'Automated API and i18n parity suite', ready: 'Zero test failures', budget: '3', next: 'Cycle verdict' },
        checklist: { done: 0, total: 2, items: [{ text: 'Verify API state contract', done: false }, { text: 'Verify EN/RU parity', done: false }] },
        kit: { known: true, count: 4, total: 6, present: ['role', 'skill', 'tool', 'data'], missing: ['access', 'model'], parts: { role: 'run-qa', skill: 'testing', tool: 'run_command', data: 'card-12' } },
        attempts: 0, returns: 0, tokens: 0, cacheRead: 0, outTokens: 0, seconds: 0, estUsd: 0, engines: [],
        historyLines: ['Intent, ' + demoStamp(0, 12, 0) + ': opened card']
      },
      {
        id: 'card-14', num: 14, title: 'Documentation index update', status: 'backlog',
        priority: 'low', assignee: 'Spec', epic: '2. Structure', epicNum: 2, contour: 'epic-2', contourClass: 'workshop', laneClass: 'workshop', contourOwner: 'Archivist', route: 'epic-2', wave: null,
        labels: ['from-card-11'], isGoalTag: false, goalLabel: null,
        fromCard: 'card-11', after: [],
        created: demoIso(0, 13, 0), modified: demoIso(0, 13, 0), completedAt: null,
        fiveFields: { kind: 'docs', delivers: 'Updated workspace reference docs', ready: 'TOC links valid', budget: '2', next: 'Archive' },
        checklist: { done: 0, total: 0, items: [] },
        kit: { known: false, count: 0, total: 6, present: [], missing: ['role', 'skill', 'tool', 'access', 'data', 'model'], parts: {} },
        attempts: 0, returns: 0, tokens: 0, cacheRead: 0, outTokens: 0, seconds: 0, estUsd: 0, engines: [],
        historyLines: []
      }
    ];
    var demoItems = [
      { id: 'demo-art-1', code: 'card-10', title: 'Architecture Specification', kind: 'spec', status: 'done', epic: '6. Discussion', wave: 'wave-1', route: 'epic-6', path: 'docs/architecture-spec.md', badges: ['SPEC', 'wave-1'], updatedAt: demoDay(4), desc: 'Generic workspace specification document.' },
      { id: 'demo-art-2', code: 'card-11', title: 'Workspace State Collector', kind: 'code', status: 'done', epic: '7. Channels', wave: 'wave-2', route: 'epic-7', path: 'data/state-collector.cjs', badges: ['CODE', 'CJS'], updatedAt: demoDay(2), desc: 'Dynamic collector aggregating cards, waves, and economy.' },
      { id: 'demo-art-3', code: 'card-12', title: 'Board & Production UI Module', kind: 'dashboard', status: 'in-progress', epic: '7. Channels', wave: 'wave-2', route: 'epic-7', path: 'web/js/board-ui.js', badges: ['DASH', 'UI'], updatedAt: demoDay(0), desc: 'Interactive 3-view Kanban and 3-column Production stream.' },
      { id: 'demo-art-4', code: 'card-13', title: 'Contract Verification Suite', kind: 'script', status: 'todo', epic: '5. Balance', wave: 'wave-3', route: 'epic-5', path: 'tests/contract.test.cjs', badges: ['JS', 'QA'], updatedAt: demoDay(0), desc: 'Automated contract and parity verification tests.' }
    ];
    return { cards: demoCards, items: demoItems };
  }

  // ---- helpers ----
  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function asArr(v) { return Array.isArray(v) ? v : []; }
  function str(v) { return v == null ? '' : String(v); }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function esc(s) {
    return str(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  function fmt(n) {
    try { return new Intl.NumberFormat(activeLang() || 'en').format(num(n)); }
    catch (_e) { return String(num(n)); }
  }
  function fmtTok(n) {
    var v = num(n);
    if (!v) return '\u2014';
    if (v >= 1e9) return (v / 1e9).toFixed(2) + 'B';
    if (v >= 1e6) return (v / 1e6).toFixed(1) + 'M';
    if (v >= 1e3) return Math.round(v / 1e3) + 'K';
    return String(Math.round(v));
  }
  function fmtUsd(v) {
    var n = num(v);
    if (!(n > 0)) return '';
    if (n >= 10) return '$' + n.toFixed(1);
    if (n >= 0.1) return '$' + n.toFixed(2);
    if (n >= 0.01) return '$' + n.toFixed(3);
    return '$' + n.toFixed(4);
  }
  function fmtDur(sec) {
    var s = Math.max(0, Math.round(num(sec)));
    if (!s) return '\u2014';
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var r = s % 60;
    var isRu = activeLang() === 'ru';
    var uH = isRu ? '\u0447 ' : 'h ';
    var uM = isRu ? '\u043c' : 'm';
    var uS = isRu ? '\u0441' : 's';
    if (h > 0) return h + uH + (m < 10 ? '0' + m : m) + uM;
    if (m > 0) return m + uM + ' ' + (r < 10 ? '0' + r : r) + uS;
    return r + uS;
  }
  function fmtTokCompact(n) {
    var v = num(n);
    if (!v) return '\u2014';
    if (v >= 1e9) return '~' + (v / 1e9).toFixed(1) + 'B';
    if (v >= 1e6) return '~' + (v / 1e6).toFixed(1) + 'M';
    if (v >= 1e3) return '~' + Math.round(v / 1e3) + 'K';
    return String(Math.round(v));
  }
  function fmtDurShort(sec) {
    var v = Math.max(0, Math.round(num(sec)));
    if (!v) return '\u2014';
    var h = Math.floor(v / 3600);
    var m = Math.floor((v % 3600) / 60);
    var r = v % 60;
    var pad = r < 10 ? '0' + r : String(r);
    if (h > 0) return h + 'h ' + (m < 10 ? '0' + m : m) + 'm';
    if (m > 0) return m + 'm ' + pad + 's';
    return r + 's';
  }
  function parseHistoryTrace(lines) {
    var trace = [];
    var outSum = 0;
    asArr(lines).forEach(function (rawLine) {
      var ln = str(rawLine).trim().replace(/^-\s+/, '');
      if (!ln) return;
      var m = ln.match(/^`?([A-Za-z]+)`?,\s*(\d{4}-\d{2}-\d{2})(?:\s+(\d{2}:\d{2}))?:\s*(.*)$/);
      if (m) {
        var node = m[1];
        var nk = node.toLowerCase();
        var body = m[4] || '';
        var isRet = /return|\u0432\u043e\u0437\u0432\u0440\u0430\u0442|rework|defect/i.test(body);
        var kind = '';
        if (/attempt/i.test(body)) kind = 'attempt';
        else if (/stage close|\u043f\u0440\u0438\u043d\u044f\u0442\u043e \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u043e\u043c|accepted/i.test(body)) kind = 'close';
        else if (/approv|\u0441\u043e\u0433\u043b\u0430\u0441/i.test(body)) kind = 'approval';
        else if (nk === 'plumb') kind = 'plumb';
        var plumb = null;
        if (nk === 'plumb') {
          if (/pass|\bok\b|above|match/i.test(body)) plumb = { pass: true };
          else if (/fail|below/i.test(body)) plumb = { pass: false };
        }
        trace.push({ node: node, date: m[2], time: m[3] || '', summary: body, kind: kind, isReturn: isRet, plumb: plumb });
      }
      if (/attempt|tokens|\bin\s*\/\s*\d+/i.test(ln)) {
        var om = ln.match(/([\d][\d\s]*)\s*out\b/i);
        if (om) {
          var ov = parseInt(om[1].replace(/\s+/g, ''), 10);
          if (isFinite(ov) && ov > 0) outSum += ov;
        }
      }
    });
    return { trace: trace, outTokens: outSum };
  }
  function approvalLabel(card) {
    var lp = card && isObj(card.lifePath) ? card.lifePath : null;
    if (lp && Array.isArray(lp.approvals) && lp.approvals.length) return 'approved (' + lp.approvals.length + ')';
    if (card && card.status === 'done') return 'accepted';
    if (card && card.humanFlag) return 'waiting';
    return '\u2014';
  }
  var CONTOUR_V2_META = {
    1: { owner: 'Broker', lane: 'workshop', stageChain: ['spec', 'kit', 'run', 'intent', 'core'] },
    2: { owner: 'Archivist', lane: 'workshop', stageChain: ['spec', 'kit', 'run', 'core'] },
    3: { owner: 'Kit', lane: 'gateway', stageChain: ['plumb', 'kit'] },
    4: { owner: 'Describer', lane: 'workshop', stageChain: ['spec', 'kit', 'run', 'core'] },
    5: { owner: 'Core', lane: 'workshop', stageChain: ['spec', 'kit', 'run', 'core'] },
    6: { owner: 'Spec', lane: 'workshop', stageChain: ['intent', 'spec', 'kit', 'run', 'core'] },
    7: { owner: 'Run', lane: 'production', stageChain: ['spec', 'plumb', 'kit', 'run', 'intent', 'core'] },
    8: { owner: 'Plumb', lane: 'gateway', stageChain: ['spec', 'plumb'] },
    9: { owner: 'Intent', lane: 'production', stageChain: ['intent', 'spec', 'run', 'core'] },
    10: { owner: 'Executor', lane: 'workshop', stageChain: ['spec', 'kit', 'run', 'core'] }
  };

  function extractEpicNum(v) {
    if (typeof v === 'number' && v >= 1 && v <= 10) return v;
    var s = str(v).trim();
    if (!s) return 0;
    var m = s.match(/^epic-(\d+)$/i) || s.match(/^#?(\d+)(?:\.\d+)?(?:\.|\s|$)/);
    if (m) {
      var n = parseInt(m[1], 10);
      return (n >= 1 && n <= 10) ? n : 0;
    }
    return 0;
  }

  function isIntentAcceptEvent(s) {
    if (!s) return false;
    var sum = str(s.summary || s.text || '');
    if (/stage\s+(?:approve|card)|opened\s+card|\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430\s+\u0441\u043e\u0437\u0434\u0430\u043d\u0430/i.test(sum)) return false;
    if (s.kind === 'approval') return false;
    if (s.kind === 'accept' || s.kind === 'check') return true;
    return /stage\s+(?:check|accept|review)|\baccepted\b|\u043f\u0440\u0438\u043d\u044f\u0442|\u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0430\s+\u0437\u0430\u0434\u0430\u0447\u0438|\u043f\u0440\u0438\u0451\u043c\u043a/i.test(sum);
  }

  function flowStageState(card, stageKey, trace) {
    var asg = slug(card && card.assignee);
    var st = card ? normStatus(card.status) : 'backlog';
    var knownNodes = { spec: 1, plumb: 1, kit: 1, run: 1, intent: 1, core: 1 };

    if (st === 'in-progress') {
      if (knownNodes[asg]) {
        if (stageKey === asg) return 'active';
      } else if (stageKey === 'run') {
        return 'active';
      }
    } else if (st === 'review') {
      if (asg === 'core' && stageKey === 'core') return 'active';
      if (asg === 'intent' && stageKey === 'intent') return 'active';
      if (!asg && (stageKey === 'intent' || stageKey === 'core')) return 'active';
    }

    var hit = false;
    var hasRet = false;
    var list = asArr(trace);
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (!s) continue;
      var n = slug(s.node || s.stage || s.kind || '');
      var sum = str(s.summary || s.text || '');
      if (stageKey === 'entry') {
        if (i === 0 || (n === 'intent' && !isIntentAcceptEvent(s))) hit = true;
      } else if (stageKey === 'approval') {
        if (s.kind === 'approval' || n === 'human' || /stage\s+approve|approv|\u0441\u043e\u0433\u043b\u0430\u0441/i.test(sum)) hit = true;
      } else if (stageKey === 'intent') {
        if (n === 'intent' && isIntentAcceptEvent(s)) {
          hit = true;
          if (s.isReturn) hasRet = true;
        }
      } else if (stageKey === 'done') {
        if ((card && card.status === 'done') || s.kind === 'close') hit = true;
      } else if (n === stageKey) {
        hit = true;
        if (s.isReturn) hasRet = true;
      }
    }
    if (hasRet) return 'return';
    if (hit) return 'done';
    if (card && card.status === 'done') {
      if (list.length === 0 || stageKey === 'entry' || stageKey === 'done') return 'done';
      return 'pending';
    }
    if (stageKey === 'entry') return 'done';
    return 'pending';
  }
  function dayOf(iso) {
    var s = str(iso).trim();
    if (!s) return '';
    return s.slice(0, 10);
  }
  function normStatus(s) {
    var v = str(s).trim().toLowerCase();
    if (v === 'done' || v === 'closed' || v === 'completed' || v === 'accepted') return 'done';
    if (v === 'review' || v === 'in-review' || v === 'qa' || v === 'check') return 'review';
    if (v === 'in-progress' || v === 'inprogress' || v === 'in_progress' || v === 'active' || v === 'working') return 'in-progress';
    if (v === 'todo' || v === 'assigned' || v === 'ready' || v === 'queued') return 'todo';
    return 'backlog';
  }
  function statusMeta(s) {
    var m = STATUS_META[normStatus(s)] || STATUS_META.backlog;
    return {
      key: m.key,
      label: tr('v3.kp.status.' + String(m.labelKey).replace('v3.kp.status.', ''), m.fallback),
      col: m.col,
      color: m.color,
      soft: m.soft
    };
  }
  function contourLaneText(lane, epicNum) {
    if (epicNum === 9) return tr('v3.kp.contour.solo', 'Solo');
    if (lane === 'production') return tr('v3.kp.contour.production', 'Production');
    if (lane === 'gateway') return tr('v3.kp.contour.gateway', 'Gateway');
    return tr('v3.kp.contour.workshop', 'Workshop');
  }
  function routeLabel(r) {
    var epicNum = 0;
    var owner = '';
    var lane = '';
    if (isObj(r)) {
      epicNum = extractEpicNum(r.epicNum || r.contour || r.route || r.epic);
      owner = str(r.contourOwner || '');
      lane = str(r.laneClass || '');
    } else {
      var s = str(r).trim();
      if (!s || s.toLowerCase() === 'unassigned') return '';
      epicNum = extractEpicNum(s);
    }
    if (epicNum && CONTOUR_V2_META[epicNum]) {
      var m = CONTOUR_V2_META[epicNum];
      return '#' + epicNum + ' ' + (owner || m.owner) + ' \u00b7 ' + contourLaneText(lane || m.lane, epicNum);
    }
    return '';
  }
  function routeShort(r) {
    var epicNum = isObj(r) ? extractEpicNum(r.epicNum || r.contour || r.route || r.epic) : extractEpicNum(r);
    if (epicNum && CONTOUR_V2_META[epicNum]) {
      return '#' + epicNum + ' ' + CONTOUR_V2_META[epicNum].owner;
    }
    return '';
  }
  function normCode(v) {
    if (!v) return '';
    if (isObj(v)) return normCode(v.code || v.id || '');
    var s = str(v).trim();
    var m = s.match(/card-(\d+)/i);
    if (m) return 'card-' + m[1];
    return s.toLowerCase();
  }
  function uniqList(arr) {
    var seen = {};
    var out = [];
    asArr(arr).forEach(function (x) {
      var k = normCode(x);
      if (!k || seen[k]) return;
      seen[k] = true;
      out.push(k);
    });
    return out;
  }
  function extractNum(c) {
    if (c && typeof c.num === 'number' && isFinite(c.num)) return c.num;
    var m = str(c && (c.code || c.id)).match(/card-(\d+)/i);
    return m ? parseInt(m[1], 10) : 0;
  }
  function extractCode(c) {
    if (c && c.code) {
      var mc = str(c.code).match(/^(card-\d+)/i);
      if (mc) return mc[1].toLowerCase();
      return str(c.code).trim();
    }
    var m = str(c && c.id).match(/^(card-\d+)/i);
    if (m) return m[1].toLowerCase();
    return str(c && (c.id || c.code || 'card')).trim();
  }
  function extractWave(c) {
    if (c && c.wave && str(c.wave).toLowerCase() !== 'unassigned' && str(c.wave).toLowerCase() !== 'none') {
      return str(c.wave).trim();
    }
    var labels = asArr(c && c.labels);
    for (var i = 0; i < labels.length; i++) {
      var l = str(labels[i]).trim();
      if (/^wave[-_]/i.test(l)) return l;
    }
    return '';
  }
  function extractGoal(c) {
    if (c && c.goal) return str(c.goal).trim();
    if (c && c.goalLabel) return str(c.goalLabel).trim();
    var labels = asArr(c && c.labels);
    for (var i = 0; i < labels.length; i++) {
      var l = str(labels[i]).trim();
      if (/^#?goal/i.test(l)) return l;
    }
    return '';
  }
  function isGoalTagged(c) {
    if (c && typeof c.isGoalTag === 'boolean') return c.isGoalTag;
    var labels = asArr(c && c.labels);
    for (var i = 0; i < labels.length; i++) {
      var l = str(labels[i]).toLowerCase();
      if (l === '#goal' || l === 'goal') return true;
    }
    return false;
  }
  function uniqGoalIds(arr) {
    var seen = {};
    var out = [];
    asArr(arr).forEach(function (x) {
      var k = str(isObj(x) ? (x.id || x.code || '') : x).trim();
      if (!k) return;
      var low = k.toLowerCase();
      if (seen[low]) return;
      seen[low] = true;
      out.push(k);
    });
    return out;
  }
  function inferKind(item) {
    var k = str(item && (item.kind || item.type || '')).trim().toLowerCase();
    if (KIND_META[k]) return k;
    var p = str(item && item.path).toLowerCase();
    if (/\.(png|jpg|jpeg|webp|svg|gif|avif)$/.test(p)) return 'asset';
    if (/dashboard|hub\.html|city-square/.test(p)) return 'dashboard';
    if (/plugin|extension|mcp/.test(p)) return 'plugin';
    if (/\.html$/.test(p)) return 'ui';
    if (/\.(mjs|cjs|js|ts|tsx|py|sh|ps1)$/.test(p)) return 'code';
    if (/agents\.md|protocol|laws/.test(p)) return 'protocol';
    if (/spec|prd|plan|rfc/.test(p)) return 'spec';
    if (/\.md$/.test(p)) return 'docs';
    if (/caddy|env|toml|yaml|yml|config/.test(p)) return 'config';
    if (/\.json$/.test(p)) return 'data';
    if (/astro|public\/|site\//.test(p)) return 'site';
    if (k.indexOf('doc') >= 0) return 'docs';
    if (k.indexOf('spec') >= 0 || k.indexOf('proto') >= 0) return 'spec';
    if (k.indexOf('img') >= 0 || k.indexOf('media') >= 0 || k.indexOf('art') >= 0) return 'asset';
    if (k.indexOf('ui') >= 0 || k.indexOf('view') >= 0 || k.indexOf('map') >= 0) return 'ui';
    if (k.indexOf('plug') >= 0 || k.indexOf('app') >= 0) return 'plugin';
    if (k.indexOf('site') >= 0 || k.indexOf('web') >= 0) return 'site';
    if (k.indexOf('cfg') >= 0 || k.indexOf('conf') >= 0) return 'config';
    if (k.indexOf('script') >= 0 || k.indexOf('code') >= 0) return 'code';
    if (k.indexOf('dash') >= 0) return 'dashboard';
    if (k.indexOf('catalog') >= 0) return 'catalog';
    if (k.indexOf('header') >= 0) return 'header';
    if (k.indexOf('card-asset') >= 0) return 'card-asset';
    return 'card';
  }
  function kindMeta(k) {
    var m = KIND_META[inferKind({ kind: k })] || KIND_META.card;
    return {
      label: tr('v3.kp.kind.' + String(m.labelKey).replace('v3.kp.kind.', ''), m.fallback),
      badge: m.badge,
      fg: m.fg,
      bg: m.bg,
      bg2: m.bg2,
      accent: m.accent
    };
  }
  function trunc(s, n) {
    var v = str(s);
    return v.length > n ? v.slice(0, n - 1) + '\u2026' : v;
  }
  function slug(s) {
    return str(s).toLowerCase().replace(/[^a-z0-9]+/g, '-');
  }
  function resolvePreviewSrc(p) {
    var s = str(p).trim();
    if (!s) return '';
    if (/^(https?:|data:|\/|\.\.?\/)/i.test(s)) return s;
    if (/^project\//i.test(s)) return '/' + s.replace(/\\/g, '/');
    return '';
  }
  function isImagePath(p) {
    return /\.(png|jpe?g|webp|gif|svg|avif)(\?.*)?$/i.test(str(p));
  }

  function normChecklist(raw) {
    if (!raw) return { items: [], done: 0, total: 0 };
    var items = [];
    if (Array.isArray(raw)) {
      items = raw;
    } else if (isObj(raw)) {
      items = asArr(raw.items || raw.list);
    }
    var normItems = items.map(function (it) {
      if (typeof it === 'string') {
        var m = it.match(/^\s*(?:[-*]\s*)?\[([ xX\u2713vV])\]\s*(.*)$/);
        if (m) return { text: m[2].trim(), done: /[xX\u2713vV]/.test(m[1]) };
        return { text: it.trim(), done: false };
      }
      if (isObj(it)) {
        return {
          text: str(it.text || it.label || it.title || it.name || '').trim(),
          done: !!(it.done || it.checked || it.completed)
        };
      }
      return null;
    }).filter(function (x) { return x && x.text; });
    var done = normItems.length
      ? normItems.filter(function (x) { return x.done; }).length
      : (isObj(raw) ? num(raw.done) : 0);
    var total = normItems.length
      ? normItems.length
      : (isObj(raw) ? num(raw.total) : 0);
    return { items: normItems, done: done, total: total };
  }

  function normKit(rawKit, rawKitParts) {
    var parts = isObj(rawKitParts) ? rawKitParts : (isObj(rawKit) && isObj(rawKit.parts) ? rawKit.parts : {});
    var presentSet = {};
    var missingSet = {};
    var hasExplicit = false;

    if (isObj(rawKit)) {
      if (Array.isArray(rawKit.present)) {
        hasExplicit = true;
        rawKit.present.forEach(function (u) { presentSet[str(u).trim().toLowerCase()] = true; });
      }
      if (Array.isArray(rawKit.missing)) {
        hasExplicit = true;
        rawKit.missing.forEach(function (u) { missingSet[str(u).trim().toLowerCase()] = true; });
      }
      if (Array.isArray(rawKit.units)) {
        hasExplicit = true;
        rawKit.units.forEach(function (u) { presentSet[str(u).trim().toLowerCase()] = true; });
      }
    }

    var present = [];
    var missing = [];
    KIT_UNITS.forEach(function (u) {
      var val = parts[u.key];
      var inPart = val != null && str(val).trim() !== '';
      if (presentSet[u.key] || inPart) {
        present.push(u.key);
      } else {
        missing.push(u.key);
      }
    });

    var count = present.length;
    if (isObj(rawKit) && typeof rawKit.count === 'number' && !hasExplicit && !Object.keys(parts).length) {
      count = Math.max(0, Math.min(6, num(rawKit.count)));
    }
    var known = hasExplicit || Object.keys(parts).length > 0 || (isObj(rawKit) && (rawKit.known === true || rawKit.count != null || rawKit.present != null || rawKit.missing != null));
    return {
      known: known,
      count: count,
      total: 6,
      present: present,
      missing: missing,
      parts: parts,
      rawText: typeof rawKit === 'string' ? rawKit : (isObj(rawKit) && typeof rawKit.raw === 'string' ? rawKit.raw : '')
    };
  }

  function normHistoryLines(raw) {
    return asArr(raw).map(function (ln) {
      if (typeof ln === 'string') return ln.trim();
      if (isObj(ln)) return str(ln.raw || ln.text || ((ln.node ? '`' + ln.node + '`, ' : '') + (ln.date ? ln.date + ': ' : '') + (ln.summary || ''))).trim();
      return '';
    }).filter(Boolean);
  }

  function normFiveFields(c) {
    var ff = isObj(c.fiveFields) ? c.fiveFields : {};
    var budgetVal = ff.attemptBudget != null ? ff.attemptBudget
      : (ff.budget != null ? ff.budget
      : (c.attemptBudget != null ? c.attemptBudget : c.budget));
    return {
      kind: str(ff.kind || c.kind || '').trim(),
      delivers: str(ff.delivers || c.delivers || '').trim(),
      criterion: str(ff.criterion || ff.readinessCriterion || ff.ready || c.criterion || c.readinessCriterion || c.ready || '').trim(),
      budget: budgetVal != null ? str(budgetVal).trim() : '',
      next: str(ff.next || ff.whereNext || c.next || c.whereNext || '').trim()
    };
  }

  function prioRank(p) {
    var v = str(p).toLowerCase();
    if (v === 'critical' || v === 'urgent') return 0;
    if (v === 'high') return 1;
    if (v === 'medium') return 2;
    if (v === 'low') return 3;
    return 4;
  }

  // ---- data normalization from window.FORMA_V3_STATE / __FORMA_V3_STATE__ ----
  function resolveGlobalState(inputState) {
    if (isObj(inputState)) return inputState;
    if (isObj(root.FORMA_V3_STATE)) return root.FORMA_V3_STATE;
    if (isObj(root.__FORMA_V3_STATE__)) return root.__FORMA_V3_STATE__;
    if (typeof globalThis !== 'undefined' && globalThis !== root) {
      if (isObj(globalThis.FORMA_V3_STATE)) return globalThis.FORMA_V3_STATE;
      if (isObj(globalThis.__FORMA_V3_STATE__)) return globalThis.__FORMA_V3_STATE__;
    }
    if (isObj(root.FORMA_V3_REAL)) return root.FORMA_V3_REAL;
    if (isObj(root.FORMA_LIVE)) return root.FORMA_LIVE;
    if (isObj(root.FORMA_DATA)) return root.FORMA_DATA;
    return null;
  }

  function loadModel(inputState) {
    var state = resolveGlobalState(inputState);

    var isDemo = !!(state && state.isDemo);
    var econ = (state && isObj(state.economy)) ? state.economy : null;
    var rawCards = (state && asArr(state.cards).length) ? state.cards : [];
    var demoBundle = null;
    if (isDemo && !rawCards.length) {
      demoBundle = buildDemoCardsAndItems();
      rawCards = demoBundle.cards;
    }

    var stateGoalsObj = (state && isObj(state.goals)) ? state.goals : {};
    var productGoals = asArr(stateGoalsObj.targetTasks).filter(isObj);
    var orphansList = asArr(stateGoalsObj.orphans).map(normCode).filter(Boolean);
    var orphansSet = {};
    orphansList.forEach(function (o) { orphansSet[o] = true; });
    var goalById = {};
    var goalMembership = {};
    productGoals.forEach(function (g) {
      var gid = str(g.id || g.cardId || g.label || '').trim();
      if (!gid) return;
      goalById[gid] = g;
      goalById[gid.toLowerCase()] = g;
      if (g.cardId) goalById[normCode(g.cardId)] = g;
      if (g.label) goalById[str(g.label).toLowerCase()] = g;
      var mem = {};
      if (g.cardId) mem[normCode(g.cardId)] = true;
      if (normCode(gid).indexOf('card-') === 0) mem[normCode(gid)] = true;
      asArr(g.children).concat(asArr(g.descendants), asArr(g.cards)).forEach(function (cid) {
        var nc = normCode(cid);
        if (nc) mem[nc] = true;
      });
      goalMembership[gid] = mem;
    });

    var cards = rawCards.map(function (c) {
      if (!isObj(c)) return null;
      var code = extractCode(c);
      var labels = asArr(c.labels).map(str);
      var status = normStatus(c.status);
      var spendObj = isObj(c.spend) ? c.spend : null;
      var tokens = num((spendObj && (spendObj.tokens || spendObj.totalTokens)) || c.tokens);
      var cacheRead = num((spendObj && (spendObj.cacheRead || spendObj.cacheReadTokens || spendObj.cache)) || c.cacheRead);
      var sec = num((spendObj && (spendObj.seconds || spendObj.durationSec || spendObj.sec || (spendObj.durationMin > 0 ? spendObj.durationMin * 60 : 0))) || c.seconds);
      var outTok = num((spendObj && (spendObj.outTokens || spendObj.out || spendObj.outputTokens)) || c.outTokens);
      var estUsd = spendObj && (spendObj.estUsd != null || spendObj.usd != null)
        ? num(spendObj.estUsd != null ? spendObj.estUsd : spendObj.usd)
        : (c.estUsd != null ? num(c.estUsd) : (c.usd != null ? num(c.usd) : 0));
      var attempts = num(c.attempts);
      var returns = num(c.returns);
      var wave = extractWave(c);
      var goal = extractGoal(c);
      var epicNum = extractEpicNum(c.epicNum || c.contour || c.route || c.epic);
      var cMeta = epicNum ? CONTOUR_V2_META[epicNum] : null;
      var contour = epicNum ? ('epic-' + epicNum) : '';
      var route = contour;
      var trace = asArr(c.routeTrace);
      var enginesArr = asArr(c.engines).length ? asArr(c.engines).map(str)
        : (spendObj && asArr(spendObj.engines).length ? asArr(spendObj.engines).map(str)
        : (c.engine ? [str(c.engine)] : (spendObj && spendObj.engine ? [str(spendObj.engine)] : [])));
      var engine = enginesArr[0] || '';
      var ready = isObj(c.ready) ? c.ready : {};
      var linksObj = isObj(c.links) ? c.links : {};

      var fromCard = normCode(c.fromCard || linksObj.fromCard || linksObj.parent || linksObj.parentCode || '');
      if (!fromCard) {
        for (var li = 0; li < labels.length; li++) {
          var fm = labels[li].match(/^from-(card-\d+)$/i);
          if (fm) { fromCard = fm[1].toLowerCase(); break; }
        }
      }
      if (fromCard === code) fromCard = '';

      var depsRaw = [].concat(asArr(c.after), asArr(ready.deps), asArr(linksObj.after), asArr(linksObj.predecessors), asArr(c.deps));
      labels.forEach(function (lbl) {
        var am = lbl.match(/^after-(card-\d+)$/i);
        if (am) depsRaw.push(am[1].toLowerCase());
      });
      var deps = uniqList(depsRaw).filter(function (x) { return x !== code; });

      var childrenRaw = [].concat(asArr(c.children), asArr(linksObj.children));
      var children = uniqList(childrenRaw).filter(function (x) { return x !== code; });

      var linkedRaw = [].concat(
        asArr(c.linkedCards),
        asArr(linksObj.mentions),
        asArr(linksObj.similar),
        asArr(linksObj.linked)
      );
      var linkedCards = uniqList(linkedRaw).filter(function (x) { return x !== code; });

      var fiveFields = normFiveFields(c);
      var checklist = normChecklist(c.checklist);
      var kit = normKit(c.kit, c.kitParts);
      var historyLines = normHistoryLines(c.historyLines || c.history);
      var parsedHist = parseHistoryTrace(historyLines);
      if (!trace.length && parsedHist.trace.length) trace = parsedHist.trace;
      if (!outTok && parsedHist.outTokens > 0) outTok = parsedHist.outTokens;
      var resultPreview = str(c.resultPreview || c.result || '').trim();
      var assigneeLabel = c.assignee === null ? tr('v3.kp.closed', 'Closed') : str(c.assignee || '\u2014');

      return {
        id: str(c.id || code),
        code: code,
        num: extractNum(c),
        title: str(c.title || code),
        status: status,
        rawStatus: str(c.status || status),
        priority: str(c.priority || 'medium').toLowerCase(),
        assignee: assigneeLabel,
        epic: str(c.epic || tr('v3.kp.noEpic', 'No epic')),
        epicNum: epicNum,
        contour: contour,
        contourClass: str(c.contourClass || ''),
        laneClass: str(c.laneClass || (cMeta ? cMeta.lane : '')),
        contourOwner: str(c.contourOwner || (cMeta ? cMeta.owner : '')),
        contourLabel: str(c.contourLabel || (epicNum && cMeta ? ('#' + epicNum + ' ' + cMeta.owner) : '')),
        stageChain: asArr(c.stageChain),
        route: route,
        wave: wave,
        goal: goal,
        laneLabel: str(c.laneLabel || ''),
        isGoalTag: isGoalTagged(c),
        forGoals: uniqGoalIds(c.forGoals),
        goalOf: uniqGoalIds(c.goalOf),
        blocks: uniqList(c.blocks).filter(function (x) { return x !== code; }),
        descendants: uniqList(c.descendants).filter(function (x) { return x !== code; }),
        isOrphan: !!orphansSet[code],
        doneOutsideDir: !!c.doneOutsideDir,
        labels: labels,
        created: str(c.created || ''),
        modified: str(c.modified || c.updatedAt || ''),
        completedAt: str(c.completedAt || ''),
        kind: fiveFields.kind,
        delivers: fiveFields.delivers,
        criterion: fiveFields.criterion,
        budget: fiveFields.budget,
        next: fiveFields.next,
        fiveFields: fiveFields,
        humanFlag: !!(c.humanFlag || str(c.assignee || '').toLowerCase() === 'human'),
        model: str(c.model || (spendObj && spendObj.model) || (kit.parts && kit.parts.model) || ''),
        engine: engine,
        engines: enginesArr,
        attempts: attempts,
        returns: returns,
        tokens: tokens,
        cacheRead: cacheRead,
        outTokens: outTok,
        seconds: sec,
        estUsd: estUsd,
        routeTrace: trace,
        ready: ready,
        fromCard: fromCard,
        children: children,
        deps: deps,
        dependents: [],
        linkedCards: linkedCards,
        checklist: checklist,
        kit: kit,
        kitParts: kit.parts,
        historyLines: historyLines,
        resultPreview: resultPreview,
        links: linksObj,
        lifePath: isObj(c.lifePath) ? c.lifePath : null
      };
    }).filter(Boolean);

    var cardsByCode = {};
    cards.forEach(function (c) { cardsByCode[c.code] = c; });

    // Merge directed edges from state.cardLinks if present
    asArr(state && state.cardLinks).forEach(function (lk) {
      if (!isObj(lk)) return;
      var from = normCode(lk.from);
      var to = normCode(lk.to);
      if (!from || !to || from === to || !cardsByCode[from] || !cardsByCode[to]) return;
      if (lk.type === 'from-card') {
        if (!cardsByCode[to].fromCard) cardsByCode[to].fromCard = from;
        if (cardsByCode[from].children.indexOf(to) < 0) cardsByCode[from].children.push(to);
      } else if (lk.type === 'after') {
        if (cardsByCode[to].deps.indexOf(from) < 0) cardsByCode[to].deps.push(from);
      } else if (lk.type === 'ref') {
        if (cardsByCode[from].linkedCards.indexOf(to) < 0) cardsByCode[from].linkedCards.push(to);
      }
    });

    // Reverse indices for children and dependents
    cards.forEach(function (c) {
      if (c.fromCard && cardsByCode[c.fromCard]) {
        if (cardsByCode[c.fromCard].children.indexOf(c.code) < 0) {
          cardsByCode[c.fromCard].children.push(c.code);
        }
      }
      c.deps.forEach(function (d) {
        if (cardsByCode[d] && cardsByCode[d].dependents.indexOf(c.code) < 0) {
          cardsByCode[d].dependents.push(c.code);
        }
      });
    });

    var sortCodes = function (a, b) {
      var na = (cardsByCode[a] && cardsByCode[a].num) || parseInt(str(a).replace(/\D/g, ''), 10) || 0;
      var nb = (cardsByCode[b] && cardsByCode[b].num) || parseInt(str(b).replace(/\D/g, ''), 10) || 0;
      return na - nb;
    };
    var linkedTotal = 0;
    cards.forEach(function (c) {
      c.children.sort(sortCodes);
      c.deps.sort(sortCodes);
      c.dependents.sort(sortCodes);
      c.linkedCards.sort(sortCodes);
      c.hasAnyLink = !!(c.fromCard || c.children.length || c.deps.length || c.dependents.length || c.linkedCards.length || c.blocks.length || c.goalOf.length || c.forGoals.length);
      if (c.hasAnyLink) linkedTotal++;
      var workGoals = c.goalOf.concat(c.forGoals);
      workGoals.forEach(function (gid) {
        var gObj = goalById[gid] || goalById[gid.toLowerCase()];
        var key = gObj ? str(gObj.id || gObj.cardId || gObj.label) : gid;
        if (key && goalMembership[key]) goalMembership[key][c.code] = true;
      });
    });

    var byStatus = { backlog: 0, todo: 0, 'in-progress': 0, review: 0, done: 0 };
    var waveSet = {};
    var inWavesCount = 0;
    var standaloneCount = 0;
    cards.forEach(function (c) {
      byStatus[c.status] = (byStatus[c.status] || 0) + 1;
      if (c.wave) {
        waveSet[c.wave] = (waveSet[c.wave] || 0) + 1;
        inWavesCount++;
      } else {
        standaloneCount++;
      }
    });

    var stateSummary = (state && isObj(state.summary)) ? state.summary : {};
    var stateByStatus = isObj(stateSummary.byStatus) ? stateSummary.byStatus : {};
    var summary = {
      totalCards: cards.length || num(stateSummary.totalCards) || (econ && econ.totals ? num(econ.totals.cardsTotal) : 0),
      doneCards: byStatus.done || num(stateSummary.doneCards),
      activeCards: (cards.length - byStatus.done) || num(stateSummary.activeCards),
      backlog: byStatus.backlog,
      assigned: byStatus.todo,
      inProgress: byStatus['in-progress'] + byStatus.review,
      review: byStatus.review,
      done: byStatus.done,
      inWaves: inWavesCount || (isObj(stateSummary.inWaves) ? num(stateSummary.inWaves.total) : 0),
      standalone: standaloneCount || (isObj(stateSummary.standalone) ? num(stateSummary.standalone.total) : 0),
      wavesCount: Object.keys(waveSet).length || asArr(state && state.waves).length,
      linkedCards: linkedTotal,
      firstTryPct: stateSummary.firstTryPct != null ? num(stateSummary.firstTryPct) : 0,
      rawByStatus: stateByStatus
    };

    var wavesList = [];
    if (state && asArr(state.waves).length) {
      wavesList = state.waves.map(function (w) { return str(w.id || w.name || w.wave || w); }).filter(Boolean);
    }
    Object.keys(waveSet).forEach(function (w) {
      if (wavesList.indexOf(w) < 0) wavesList.push(w);
    });
    wavesList.sort();

    var stateProd = (state && isObj(state.production)) ? state.production : null;
    var rawProdItems = [];
    if (stateProd && asArr(stateProd.items).length) rawProdItems = stateProd.items;
    else if (stateProd && asArr(stateProd.stream).length) rawProdItems = stateProd.stream;
    else if (demoBundle) rawProdItems = demoBundle.items;

    var prodItems = rawProdItems.map(function (it, idx) {
      if (!isObj(it)) return null;
      var rawCode = str(it.code || (str(it.id).match(/card-\d+/i) ? str(it.id).match(/card-\d+/i)[0] : ''));
      var matched = rawCode ? cardsByCode[normCode(rawCode)] : null;
      var kind = inferKind(it);
      var badges = asArr(it.badges).map(str).filter(Boolean);
      if (!badges.length) {
        badges.push(kindMeta(kind).badge);
        if (it.route) badges.push(str(it.route));
        if (it.wave) badges.push(str(it.wave));
      }
      var preview = str(it.preview || it.visual || it.image || '');
      if (!preview && isImagePath(it.path)) preview = resolvePreviewSrc(it.path);
      else preview = resolvePreviewSrc(preview);
      return {
        id: str(it.id || rawCode || ('prod-' + idx)),
        code: rawCode ? normCode(rawCode) : (matched ? matched.code : ''),
        title: str(it.title || it.name || it.path || ('Artifact #' + (idx + 1))),
        kind: kind,
        status: normStatus(it.status || (matched ? matched.status : 'done')),
        assignee: matched ? matched.assignee : str(it.assignee || ''),
        epic: str(it.epic || (matched ? matched.epic : tr('v3.kp.production', 'Production'))),
        wave: str(it.wave || (matched ? matched.wave : '')),
        route: str(it.route || (matched ? matched.route : '')),
        preview: preview,
        badges: badges.slice(0, 5),
        path: str(it.path || ''),
        desc: str(it.desc || it.summary || it.description || ''),
        updatedAt: str(it.updatedAt || it.modified || (matched ? matched.modified : '')),
        tokens: num(it.tokens || (matched ? matched.tokens : 0)),
        attempts: num(it.attempts || (matched ? matched.attempts : 0)),
        returns: num(it.returns || (matched ? matched.returns : 0)),
        seconds: num(it.seconds || (matched ? matched.seconds : 0)),
        routeTrace: asArr(it.routeTrace).length ? it.routeTrace : (matched ? matched.routeTrace : [])
      };
    }).filter(Boolean);

    var prodStream = [];
    if (stateProd && asArr(stateProd.stream).length) {
      prodStream = stateProd.stream.map(function (c) {
        var code = extractCode(c);
        var base = cardsByCode[code] || {};
        var sp = isObj(c.spend) ? c.spend : {};
        var epicNumS = extractEpicNum(c.epicNum || c.contour || c.route || c.epic || base.epicNum || base.epic);
        var cMetaS = epicNumS ? CONTOUR_V2_META[epicNumS] : null;
        var contourS = epicNumS ? ('epic-' + epicNumS) : (base.contour || '');
        return {
          code: code,
          num: extractNum(c) || base.num || 0,
          title: str(c.title || base.title || code),
          status: normStatus(c.status || base.status),
          epic: str(c.epic || base.epic || tr('v3.kp.noEpic', 'No epic')),
          epicNum: epicNumS,
          contour: contourS,
          contourClass: str(c.contourClass || base.contourClass || ''),
          laneClass: str(c.laneClass || base.laneClass || (cMetaS ? cMetaS.lane : '')),
          contourOwner: str(c.contourOwner || base.contourOwner || (cMetaS ? cMetaS.owner : '')),
          contourLabel: str(c.contourLabel || base.contourLabel || ''),
          stageChain: asArr(c.stageChain).length ? asArr(c.stageChain) : (base.stageChain || []),
          wave: extractWave(c) || base.wave || '',
          route: contourS,
          goal: extractGoal(c) || base.goal || '',
          isGoalTag: typeof c.isGoalTag === 'boolean' ? c.isGoalTag : !!base.isGoalTag,
          goalOf: uniqGoalIds(c.goalOf && c.goalOf.length ? c.goalOf : base.goalOf),
          forGoals: uniqGoalIds(c.forGoals && c.forGoals.length ? c.forGoals : base.forGoals),
          blocks: uniqList(c.blocks && c.blocks.length ? c.blocks : base.blocks),
          isOrphan: !!orphansSet[code],
          assignee: str(c.assignee != null ? c.assignee : (base.assignee || '\u2014')),
          created: str(c.created || base.created || ''),
          modified: str(c.modified || base.modified || ''),
          completedAt: str(c.completedAt || base.completedAt || ''),
          humanFlag: !!(c.humanFlag || base.humanFlag),
          model: str(c.model || base.model || sp.model || ''),
          engine: str(c.engine || base.engine || sp.engine || ''),
          engines: asArr(c.engines).length ? asArr(c.engines).map(str) : (base.engines || []),
          tokens: num(sp.tokens || sp.totalTokens || c.tokens || base.tokens),
          cacheRead: num(sp.cacheRead || sp.cacheReadTokens || c.cacheRead || base.cacheRead),
          outTokens: num(sp.outTokens || sp.out || sp.outputTokens || c.outTokens || base.outTokens),
          seconds: num(sp.seconds || sp.durationSec || sp.sec || c.seconds || base.seconds),
          estUsd: num(sp.estUsd || sp.usd || c.estUsd || base.estUsd),
          attempts: num(c.attempts || base.attempts),
          returns: num(c.returns || base.returns),
          fromCard: base.fromCard || '',
          children: base.children || [],
          deps: uniqList([].concat(asArr(c.deps), asArr(c.after), asArr(base.deps))).filter(function (x) { return x !== code; }),
          dependents: base.dependents || [],
          routeTrace: asArr(c.routeTrace).length ? c.routeTrace : (base.routeTrace || []),
          historyLines: asArr(c.historyLines).length ? normHistoryLines(c.historyLines) : (base.historyLines || []),
          resultPreview: str(c.resultPreview || c.result || base.resultPreview || '').trim(),
          fiveFields: isObj(c.fiveFields) ? normFiveFields(c) : (base.fiveFields || null),
          delivers: str(c.delivers || base.delivers || '').trim(),
          kit: base.kit || normKit(c.kit, c.kitParts),
          kitParts: isObj(c.kitParts) ? c.kitParts : (base.kitParts || {}),
          links: isObj(c.links) ? c.links : (base.links || {}),
          lifePath: isObj(c.lifePath) ? c.lifePath : (base.lifePath || null)
        };
      });
    } else {
      prodStream = cards.slice();
    }

    var prodSummaryRaw = (stateProd && isObj(stateProd.summary)) ? stateProd.summary : {};
    var doneItems = prodItems.filter(function (i) { return i.status === 'done'; }).length;
    var activeItems = prodItems.filter(function (i) { return i.status === 'in-progress' || i.status === 'review' || i.status === 'todo'; }).length;
    var workingNowCount = cards.length
      ? (byStatus['in-progress'] + byStatus.review + byStatus.todo)
      : (num(prodSummaryRaw.inProgress) || activeItems);
    var backlogCount = cards.length ? byStatus.backlog : 0;
    var totalReturns = prodSummaryRaw.totalReturns != null
      ? num(prodSummaryRaw.totalReturns)
      : prodStream.reduce(function (s, c) { return s + num(c.returns); }, 0);
    var totalTokens = (econ && econ.totals && econ.totals.tokensTotal)
      ? num(econ.totals.tokensTotal)
      : prodStream.reduce(function (s, c) { return s + num(c.tokens); }, 0);
    var totalAttempts = (econ && econ.totals && econ.totals.attemptsTotal)
      ? num(econ.totals.attemptsTotal)
      : prodStream.reduce(function (s, c) { return s + num(c.attempts); }, 0);

    var prodSummary = {
      total: num(prodSummaryRaw.total) || summary.totalCards || prodItems.length,
      done: num(prodSummaryRaw.done) || summary.doneCards || doneItems,
      inProgress: workingNowCount,
      workingNow: workingNowCount,
      backlog: backlogCount,
      inProgressOnly: byStatus['in-progress'],
      reviewOnly: byStatus.review,
      assignedOnly: byStatus.todo,
      assetsCount: num(prodSummaryRaw.assetsCount) || prodItems.length,
      itemsTotal: prodItems.length,
      itemsDone: doneItems,
      firstTryPct: summary.firstTryPct || num(prodSummaryRaw.firstTryPct) || 0,
      totalReturns: totalReturns,
      totalTokens: totalTokens,
      totalAttempts: totalAttempts,
      plumbPassPct: num(prodSummaryRaw.plumbPassRatePct) || 0
    };

    var telemetry = (state && isObj(state.telemetry)) ? state.telemetry : {};
    var toolCounts = isObj(telemetry.toolCounts) ? telemetry.toolCounts : null;
    var toolTotal = num(telemetry.toolTotal);
    var guardCounts = isObj(telemetry.guardCounts) ? telemetry.guardCounts : null;
    var guardTotal = num(telemetry.guardTotal);

    var sourceLabel = isDemo
      ? tr('v3.kp.source.demo', 'Demo Sandbox')
      : (state ? tr('v3.kp.source.live', 'Live API') : tr('v3.kp.source.fallback', 'Fallback'));

    return {
      sourceLabel: sourceLabel,
      generatedAt: (state && state.generatedAt) || '',
      cards: cards,
      cardsByCode: cardsByCode,
      productGoals: productGoals,
      goalById: goalById,
      goalMembership: goalMembership,
      orphans: orphansList,
      orphansSet: orphansSet,
      summary: summary,
      waves: wavesList,
      prodItems: prodItems,
      prodStream: prodStream,
      prodSummary: prodSummary,
      chains: (stateProd && asArr(stateProd.chains)) || [],
      tools: toolCounts,
      toolTotal: toolTotal,
      guards: guardCounts,
      guardTotal: guardTotal
    };
  }

  // ---- UI state ----
  var KB_ECHELONS = {
    all: null,
    prod: [9, 7],
    scale: [6, 5],
    gateways: [8, 3, 1, 2, 4, 10]
  };

  function kbEpicNum(c) {
    var m = String((c && c.epic) || '').trim().match(/^(\d+)\./);
    if (m) return Number(m[1]);
    if (c && typeof c.epicNum === 'number' && !isNaN(c.epicNum)) return c.epicNum;
    return null;
  }

  function kbMatchesEchelon(c, ech) {
    if (!ech || ech === 'all') return true;
    var nums = KB_ECHELONS[ech];
    if (!nums) return true;
    var en = kbEpicNum(c);
    return en != null && nums.indexOf(en) !== -1;
  }

  var KB = {
    viewMode: 'kanban', // 'kanban' | 'table' | 'graph'
    graphMode: 'all', // 'all' | 'tree' | 'deps'
    graphSelected: '',
    graphZoom: 1,
    sortCol: '',
    sortDir: 'asc',
    q: '',
    echelon: 'all',
    epic: '',
    assignee: '',
    wave: '',
    route: '',
    goal: '',
    goalOnly: false,
    orphanOnly: false,
    groupByGoal: false,
    linkedOnly: false,
    tableLimit: TABLE_PAGE,
    limits: { backlog: ACTIVE_PAGE, assigned: ACTIVE_PAGE, inProgress: ACTIVE_PAGE, done: DONE_PAGE }
  };

  var PR = {
    mode: 'flow', // 'flow' | 'visual' | 'chains'
    quickFilter: 'all', // 'working' | 'backlog' | 'done' | 'all'
    sort: 'situation', // 'situation' | 'newest' | 'tokens' | 'time'
    kind: '',
    status: '',
    wave: '',
    goal: '',
    orphanOnly: false,
    q: '',
    expandedCode: '',
    selectedCode: '',
    streamLimit: PROD_STREAM_PAGE,
    itemsLimit: PROD_CARDS_PAGE
  };

  var MODAL = {
    type: '', // '' | 'card' | 'artifact' | 'lifepath'
    code: '',
    artifactId: '',
    history: []
  };

  var MODEL = null;

  // ---- CSS injection (scoped .v3kp-*, warm parchment, strictly ASCII) ----
  function injectStyles() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (document.getElementById(STYLE_ID)) return;
    var css = [
      '/* v3-kanban-production.js - scoped styles */',
      '.v3kp-stack{display:grid;gap:12px}',
      '.v3kp-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:9px}',
      '.v3kp-kpi{background:var(--paper,#f7f2e7);border:1px solid var(--line,#cfc3ab);border-radius:12px;padding:10px 13px;display:grid;gap:2px;position:relative;overflow:hidden}',
      '.v3kp-kpi.hero{background:linear-gradient(135deg,#fffdf8 0%,#efe6d4 100%);border-color:#b85c2d55}',
      '.v3kp-kpi.hero::before{content:"";position:absolute;left:0;top:0;bottom:0;width:3.5px;background:var(--accent,#b85c2d)}',
      '.v3kp-kpi .kl{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--muted,#655d4e)}',
      '.v3kp-kpi .kv{font-family:var(--font-mono,monospace);font-size:21px;font-weight:700;line-height:1.12;color:var(--ink,#242019);font-variant-numeric:tabular-nums}',
      '.v3kp-kpi .ks{font-size:10.5px;color:var(--muted,#655d4e);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.v3kp-kpi.green .kv{color:var(--spring,#315939)}',
      '.v3kp-kpi.rust .kv{color:var(--accent,#b85c2d)}',
      '.v3kp-kpi.blue .kv{color:var(--winter,#30485c)}',
      '.v3kp-kpi.gold .kv{color:var(--summer,#9b7620)}',

      '.v3kp-seg{display:flex;height:9px;border-radius:999px;overflow:hidden;background:#e3d8c4;border:1px solid var(--line,#cfc3ab);gap:1px}',
      '.v3kp-seg > span{display:block;height:100%;transition:width .2s ease}',

      '.v3kp-goals{display:flex;flex-wrap:wrap;gap:6px;align-items:center}',
      '.v3kp-gpill{appearance:none;border:1px solid var(--line,#cfc3ab);background:var(--card,#fffdf8);color:var(--ink,#242019);border-radius:10px;padding:5px 9px;cursor:pointer;display:grid;gap:3px;min-width:98px;text-align:left;transition:border-color .15s,box-shadow .15s}',
      '.v3kp-gpill:hover{border-color:var(--accent,#b85c2d)}',
      '.v3kp-gpill.on{border-color:var(--accent,#b85c2d);background:#fbf3ea;box-shadow:0 0 0 1px rgba(184,92,45,.25)}',
      '.v3kp-gpill .top{display:flex;justify-content:space-between;gap:8px;font-size:11px;font-weight:700}',
      '.v3kp-gpill .top b{font-family:var(--font-mono,monospace);color:var(--muted,#655d4e)}',
      '.v3kp-gpill .gbar{display:flex;height:4px;border-radius:999px;overflow:hidden;background:#e5dac5}',
      '.v3kp-gpill .gbar i{display:block;height:100%}',

      '.v3kp-toolbar{display:flex;flex-wrap:wrap;gap:7px;align-items:center;background:var(--paper,#f7f2e7);border:1px solid var(--line,#cfc3ab);border-radius:12px;padding:9px 11px}',
      '.v3kp-input,.v3kp-select{background:var(--card,#fffdf8);border:1px solid var(--line,#cfc3ab);border-radius:8px;padding:5.5px 9px;font:500 12px var(--font-sans,sans-serif);color:var(--ink,#242019);min-height:31px}',
      '.v3kp-input{min-width:200px;flex:1 1 200px;max-width:320px}',
      '.v3kp-input:focus,.v3kp-select:focus{outline:none;border-color:var(--accent,#b85c2d);box-shadow:0 0 0 2px rgba(184,92,45,.15)}',
      '.v3kp-chip{appearance:none;border:1px solid var(--line,#cfc3ab);background:var(--card,#fffdf8);color:var(--ink,#242019);border-radius:999px;padding:4.5px 10px;font:600 11.5px var(--font-sans,sans-serif);cursor:pointer;white-space:nowrap;transition:all .15s}',
      '.v3kp-chip:hover{border-color:var(--accent,#b85c2d)}',
      '.v3kp-chip.on{background:#2d261d;border-color:#2d261d;color:#f8f3e8}',
      '.v3kp-chip.on.warm{background:var(--accent,#b85c2d);border-color:var(--accent,#b85c2d);color:#fff}',
      '.v3kp-chip .n{font-family:var(--font-mono,monospace);opacity:.72;margin-left:4px;font-size:10.5px}',
      '.v3kp-reset{appearance:none;border:1px dashed var(--line,#cfc3ab);background:transparent;color:var(--muted,#655d4e);border-radius:999px;padding:4px 9px;font:600 11px var(--font-sans,sans-serif);cursor:pointer}',
      '.v3kp-reset:hover{color:var(--accent,#b85c2d);border-color:var(--accent,#b85c2d)}',
      '.v3kp-spacer{flex:1 1 auto}',
      '.v3kp-src-badge{font:600 10px var(--font-mono,monospace);padding:2px 7px;border-radius:999px;background:#efe7d7;border:1px solid var(--line,#cfc3ab);color:var(--muted,#655d4e)}',

      '.v3kp-modes{display:inline-flex;gap:3px;background:#ece3d1;padding:3px;border-radius:9px;border:1px solid var(--line,#cfc3ab);flex-wrap:wrap}',
      '.v3kp-mode{appearance:none;border:0;background:transparent;color:var(--muted,#655d4e);font:600 11.5px var(--font-sans,sans-serif);padding:5px 11px;border-radius:6px;cursor:pointer;white-space:nowrap;transition:all .12s}',
      '.v3kp-mode:hover{color:var(--ink,#242019)}',
      '.v3kp-mode.on{background:var(--card,#fffdf8);color:var(--ink,#242019);box-shadow:0 1px 3px rgba(36,32,25,.12)}',

      '.v3kp-board{display:grid;grid-template-columns:repeat(4,minmax(255px,1fr));gap:10px;overflow-x:auto;padding-bottom:6px;align-items:start}',
      '@media (max-width:1120px){.v3kp-board{grid-template-columns:repeat(2,minmax(240px,1fr))}}',
      '@media (max-width:640px){.v3kp-board{grid-template-columns:1fr}}',
      '.v3kp-col{background:var(--paper,#f7f2e7);border:1px solid var(--line,#cfc3ab);border-top:3px solid var(--cc,#8a7f6c);border-radius:12px;padding:9px;display:grid;gap:8px;min-width:0}',
      '.v3kp-col-head{display:flex;justify-content:space-between;align-items:center;gap:6px;padding-bottom:6px;border-bottom:1px solid var(--line,#cfc3ab)}',
      '.v3kp-col-head b{font-size:12.5px;display:flex;align-items:center;gap:6px}',
      '.v3kp-col-head .dot{width:8px;height:8px;border-radius:50%;background:var(--cc,#8a7f6c)}',
      '.v3kp-col-head small{display:block;font-size:10px;color:var(--muted,#655d4e);font-weight:400}',
      '.v3kp-col-list{display:grid;gap:7px;max-height:74vh;overflow-y:auto;padding-right:2px}',
      '.v3kp-card{background:var(--card,#fffdf8);border:1px solid #e2d7c2;border-left:3.5px solid var(--sc,var(--cc,#8a7f6c));border-radius:9px;padding:8px 9px;display:grid;gap:5px;cursor:pointer;text-align:left;width:100%;color:var(--ink,#242019);font-family:inherit;transition:transform .12s,border-color .15s,box-shadow .15s}',
      '.v3kp-card:hover{border-color:var(--accent,#b85c2d);box-shadow:0 3px 10px rgba(36,32,25,.08);transform:translateY(-1px)}',
      '.v3kp-card:focus-visible{outline:2px solid var(--accent,#b85c2d);outline-offset:1px}',
      '.v3kp-card-top{display:flex;justify-content:space-between;align-items:center;gap:5px;font:600 10px var(--font-mono,monospace);color:var(--muted,#655d4e)}',
      '.v3kp-card-top-l{display:flex;align-items:center;gap:5px;min-width:0;flex-wrap:wrap}',
      '.v3kp-card-code{color:var(--accent,#b85c2d);font-weight:700;font-size:10.5px}',
      '.v3kp-st-mini{padding:1px 5px;border-radius:999px;font:700 9px var(--font-mono,monospace);border:1px solid var(--sc,#8a7f6c);color:var(--sc,#8a7f6c);background:#fffdf8}',
      '.v3kp-prio{padding:1px 5px;border-radius:4px;font:700 9px var(--font-mono,monospace);text-transform:uppercase;background:#eee6d7;color:#5c5345}',
      '.v3kp-prio.high,.v3kp-prio.critical,.v3kp-prio.urgent{background:#f7e0dd;color:#8f2e2e}',
      '.v3kp-prio.low{background:#e7f0e6;color:#315939}',
      '.v3kp-card-title{font-size:12px;font-weight:600;line-height:1.32;color:var(--ink,#242019);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}',
      '.v3kp-card-tags{display:flex;flex-wrap:wrap;gap:3px}',
      '.v3kp-card-links{display:flex;flex-wrap:wrap;gap:3px;align-items:center;padding-top:2px}',
      '.v3kp-marker-strip{display:flex;flex-wrap:nowrap;align-items:center;gap:4px;min-width:0;overflow:hidden;white-space:nowrap}',
      '.v3kp-marker-strip .v3kp-pill{flex:0 1 auto;min-width:0;padding:1px 5px;font-size:9.5px;line-height:1.35}',
      '.v3kp-marker-strip .v3kp-mk-tel,.v3kp-marker-strip .v3kp-mk-unk,.v3kp-marker-strip .v3kp-mk-ret{flex:0 0 auto}',
      '.v3kp-mk-unk{background:#f3ede0;border-color:#d8ccb6;color:#7a705e;border-style:dashed}',
      '.v3kp-mk-dot{display:inline-block;width:5px;height:5px;border-radius:50%;background:#9b8f79;flex:none}',
      '.v3kp-pill{display:inline-flex;align-items:center;gap:3px;padding:1.5px 5.5px;border-radius:5px;font:600 9.5px var(--font-mono,monospace);background:#efe7d7;border:1px solid #ddd1ba;color:#4f4739;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}',
      '.v3kp-pill.goal{background:#f5e9dc;border-color:#dfb793;color:#8c3d15}',
      '.v3kp-pill.wave{background:#e4ebf0;border-color:#b4cad8;color:#30485c}',
      '.v3kp-pill.route{background:#f0e9f4;border-color:#cfc0da;color:#5a3b70}',
      '.v3kp-pill.review{background:#f6efd9;border-color:#dbc279;color:#7a5a10}',
      '.v3kp-pill.human{background:#f5dfdf;border-color:#d9a9a9;color:#8f2e2e}',
      '.v3kp-pill.ok{background:#e7f0e6;border-color:#b5ceb5;color:#315939}',
      '.v3kp-pill.warn{background:#f6efd9;border-color:#dbc279;color:#7a5a10}',
      '.v3kp-pill.bad{background:#f5dfdf;border-color:#d9a9a9;color:#8f2e2e}',
      '.v3kp-pill.spend{background:#ece3d1;border-color:#cfc3ab;color:#3b3428}',
      '.v3kp-pill.link{background:#eef3f7;border-color:#bfd0dc;color:#2b5169}',
      '.v3kp-pill.link.click{cursor:pointer;text-decoration:none}',
      '.v3kp-pill.link.click:hover{border-color:var(--accent,#b85c2d);color:var(--accent,#b85c2d);background:#fbf3ea}',
      '.v3kp-pill.dep{background:#f3eef6;border-color:#d3c6dc;color:#5a3b70}',
      '.v3kp-card-foot{display:flex;justify-content:space-between;align-items:center;gap:6px;font:500 10px var(--font-mono,monospace);color:var(--muted,#655d4e);padding-top:3px;border-top:1px dashed #e7ddca}',
      '.v3kp-more{appearance:none;border:1px dashed var(--line,#cfc3ab);background:#fbf6eb;color:var(--ink,#242019);border-radius:8px;padding:7px 10px;font:600 11.5px var(--font-sans,sans-serif);cursor:pointer;text-align:center;width:100%}',
      '.v3kp-more:hover{border-color:var(--accent,#b85c2d);color:var(--accent,#b85c2d)}',
      '.v3kp-empty{padding:18px 12px;text-align:center;color:var(--muted,#655d4e);font-size:12px;border:1px dashed var(--line,#cfc3ab);border-radius:10px;background:rgba(255,253,248,.5)}',

      '.v3kp-tbl-wrap{background:var(--card,#fffdf8);border:1px solid var(--line,#cfc3ab);border-radius:12px;overflow:auto;max-height:74vh}',
      '.v3kp-tbl{width:100%;border-collapse:collapse;font-size:11.5px;min-width:980px}',
      '.v3kp-tbl thead{position:sticky;top:0;z-index:2;background:#efe6d4;border-bottom:1.5px solid var(--line,#cfc3ab)}',
      '.v3kp-tbl th{text-align:left;padding:8px 9px;font:700 10px var(--font-mono,monospace);text-transform:uppercase;letter-spacing:.03em;color:#554c3d;white-space:nowrap}',
      '.v3kp-tbl td{padding:7px 9px;border-bottom:1px solid #ece3d2;vertical-align:top;color:var(--ink,#242019)}',
      '.v3kp-tbl tbody tr{cursor:pointer;transition:background .1s}',
      '.v3kp-tbl tbody tr:hover{background:#fbf5e9}',
      '.v3kp-tbl .t-title{font-weight:600;line-height:1.3;max-width:300px}',
      '.v3kp-tbl .t-sub{display:flex;flex-wrap:wrap;gap:3px;margin-top:3px}',
      '.v3kp-tbl .t-links{display:flex;flex-wrap:wrap;gap:3px;max-width:190px}',
      '.v3kp-tbl .mono-num{font-family:var(--font-mono,monospace);white-space:nowrap;font-variant-numeric:tabular-nums}',

      '.v3kp-graph-panel{background:var(--paper,#f7f2e7);border:1px solid var(--line,#cfc3ab);border-radius:12px;padding:10px;display:grid;gap:10px}',
      '.v3kp-graph-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}',
      '.v3kp-graph-inspector{background:var(--card,#fffdf8);border:1px solid #d9cbb2;border-left:3.5px solid var(--accent,#b85c2d);border-radius:10px;padding:9px 12px;display:grid;gap:6px}',
      '.v3kp-graph-inspector-top{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}',
      '.v3kp-graph-canvas{background:#fffdf8;border:1px solid #e2d7c2;border-radius:10px;overflow:auto;max-height:68vh;padding:6px}',
      '.v3kp-gsvg{display:block;min-width:100%}',
      '.v3kp-gedge{fill:none;stroke:#9a8e78;stroke-width:1.4;transition:opacity .18s,stroke .18s}',
      '.v3kp-gedge.tree{stroke:#30485c;stroke-width:1.8}',
      '.v3kp-gedge.dep{stroke:#8f5e9e;stroke-dasharray:5 3}',
      '.v3kp-gedge.hi{stroke:#b85c2d;stroke-width:2.6;opacity:1}',
      '.v3kp-gedge.dim{opacity:0.14}',
      '.v3kp-gnode{cursor:pointer;transition:opacity .18s}',
      '.v3kp-gnode rect.bg{fill:#fffdf8;stroke:#cfc3ab;stroke-width:1.2}',
      '.v3kp-gnode.hi rect.bg{fill:#fbf3ea;stroke:#b85c2d;stroke-width:2}',
      '.v3kp-gnode.sel rect.bg{fill:#f5e4d1;stroke:#9a3e14;stroke-width:2.6}',
      '.v3kp-gnode.dim{opacity:0.2}',
      '.v3kp-gnode:hover rect.bg{stroke:#b85c2d;stroke-width:2}',
      '.v3kp-gnode text.gc{font:700 10.5px var(--font-mono,monospace);fill:#242019}',
      '.v3kp-gnode text.gt{font:500 10px var(--font-sans,sans-serif);fill:#52493b}',
      '.v3kp-gnode text.gs{font:600 9px var(--font-mono,monospace);fill:#6e6556}',

      '.v3kp-art-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(285px,1fr));gap:12px}',
      '.v3kp-art{background:var(--card,#fffdf8);border:1px solid var(--line,#cfc3ab);border-radius:13px;overflow:hidden;display:flex;flex-direction:column;cursor:pointer;transition:transform .14s,border-color .15s,box-shadow .15s}',
      '.v3kp-art:hover{transform:translateY(-2px);border-color:var(--accent,#b85c2d);box-shadow:0 6px 18px rgba(36,32,25,.1)}',
      '.v3kp-art-visual{position:relative;height:130px;overflow:hidden;border-bottom:1px solid var(--line,#cfc3ab);display:flex;align-items:center;justify-content:center;background:#efe7d7}',
      '.v3kp-art-visual img{width:100%;height:100%;object-fit:cover;display:block}',
      '.v3kp-art-visual svg.motif{width:100%;height:100%;display:block}',
      '.v3kp-art-lbl{position:absolute;left:9px;top:9px;display:inline-flex;align-items:center;gap:5px;padding:3px 8px;border-radius:999px;font:700 10px var(--font-mono,monospace);letter-spacing:.03em;background:rgba(255,253,248,.94);border:1px solid rgba(36,32,25,.16);color:var(--ink,#242019);box-shadow:0 2px 6px rgba(36,32,25,.1);backdrop-filter:blur(4px)}',
      '.v3kp-art-st{position:absolute;right:9px;top:9px;display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:999px;font:700 9.5px var(--font-mono,monospace);text-transform:uppercase;background:rgba(255,253,248,.95);border:1px solid var(--sc,#8a7f6c);color:var(--sc,#8a7f6c);box-shadow:0 2px 6px rgba(36,32,25,.08)}',
      '.v3kp-art-st i{width:6px;height:6px;border-radius:50%;background:var(--sc,#8a7f6c)}',
      '.v3kp-art-caption{position:absolute;left:9px;right:9px;bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:6px}',
      '.v3kp-art-codechip{padding:2px 7px;border-radius:6px;font:700 10px var(--font-mono,monospace);background:rgba(36,32,25,.82);color:#fffdf8;letter-spacing:.02em}',
      '.v3kp-art-wavechip{padding:2px 7px;border-radius:6px;font:600 9.5px var(--font-mono,monospace);background:rgba(255,253,248,.9);border:1px solid rgba(36,32,25,.14);color:var(--winter,#30485c)}',
      '.v3kp-art-body{padding:10px 12px 11px;display:flex;flex-direction:column;gap:6px;flex:1}',
      '.v3kp-art-title{font-size:13px;font-weight:700;line-height:1.3;color:var(--ink,#242019)}',
      '.v3kp-art-desc{font-size:11.3px;color:var(--muted,#655d4e);line-height:1.38;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
      '.v3kp-art-badges{display:flex;flex-wrap:wrap;gap:4px}',
      '.v3kp-art-path{padding:5px 7px;border-radius:7px;background:#f3ede0;border:1px solid #e2d7c2;font:500 10px var(--font-mono,monospace);color:#4f4739;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.v3kp-mini-proc{display:flex;align-items:center;flex-wrap:wrap;gap:2px;padding:5px 6px;border-radius:8px;background:#f5efe3;border:1px solid #e3d8c4}',
      '.v3kp-mp-step{font:700 9px var(--font-mono,monospace);padding:1.5px 4.5px;border-radius:4px;border:1px solid #d5cab4;color:#8a7f6c;background:#fffdf8;white-space:nowrap}',
      '.v3kp-mp-step.done{border-color:#7ca482;color:#275231;background:#e6f1e7}',
      '.v3kp-mp-step.active{border-color:#c97642;color:#8c3d15;background:#f9eadc}',
      '.v3kp-mp-step.return{border-color:#c96e68;color:#8f2e2e;background:#f8e2e0}',
      '.v3kp-mp-step.skip{opacity:.48;border-style:dashed}',
      '.v3kp-mp-arr{font-size:9px;color:#9d917c;user-select:none}',
      '.v3kp-art-foot{margin-top:auto;display:flex;justify-content:space-between;align-items:center;gap:6px;font:600 10px var(--font-mono,monospace);color:var(--muted,#655d4e);padding-top:4px;border-top:1px dashed #e7ddca}',
      '.v3kp-art-life{appearance:none;border:1px solid #d3c2aa;background:#fbf4e8;color:var(--accent,#b85c2d);border-radius:999px;padding:2.5px 8px;font:700 10px var(--font-sans,sans-serif);cursor:pointer;white-space:nowrap}',
      '.v3kp-art-life:hover{background:var(--accent,#b85c2d);border-color:var(--accent,#b85c2d);color:#fff}',

      '.v3kp-stream{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}',
      '.v3kp-pp{background:var(--card,#fffdf8);border:1px solid var(--line,#cfc3ab);border-left:3.5px solid var(--sc,var(--accent,#b85c2d));border-radius:10px;overflow:hidden;transition:border-color .15s,box-shadow .15s}',
      '.v3kp-pp:hover{border-color:var(--accent,#b85c2d)}',
      '.v3kp-pp.is-selected{border-color:var(--accent,#b85c2d);box-shadow:0 0 0 1px rgba(184,92,45,.35)}',
      '.v3kp-pp-head{width:100%;box-sizing:border-box;display:grid;grid-template-columns:minmax(260px,320px) minmax(360px,1fr) 300px;gap:14px;padding:12px 14px;align-items:stretch;cursor:pointer;text-align:left;transition:background .12s}',
      '.v3kp-pp-head:hover{background:#fbf6ec}',
      '.v3kp-pp-head:focus-visible{outline:2px solid var(--accent,#b85c2d);outline-offset:-2px}',
      '@media (max-width:1160px){.v3kp-pp-head{grid-template-columns:1fr;gap:10px}}',
      '.v3kp-pp-id{display:flex;flex-direction:column;gap:4px;min-width:0;text-align:left}',
      '.v3kp-pp-top{display:flex;flex-wrap:wrap;gap:5px;align-items:center}',
      '.v3kp-pp-code{font:700 11.5px var(--font-mono,monospace);padding:2px 7px;border-radius:6px;background:#f5e9dc;border:1px solid #dfb793;color:#8c3d15;white-space:nowrap}',
      '.v3kp-pp-st{display:inline-flex;align-items:center;font:700 10.5px var(--font-sans,sans-serif);text-transform:uppercase;letter-spacing:.03em;padding:2px 8px;border-radius:999px;background:#efe7d7;border:1px solid var(--line,#cfc3ab);color:var(--sc,#655d4e);white-space:nowrap}',
      '.v3kp-pp-rt{display:inline-flex;align-items:center;font:700 10.5px var(--font-sans,sans-serif);padding:2px 8px;border-radius:999px;background:#f0e9f4;border:1px solid #cfc0da;color:#5a3b70;white-space:nowrap}',
      '.v3kp-pp-eng{display:inline-flex;align-items:center;gap:3px;font:700 10px var(--font-mono,monospace);padding:1px 7px;border-radius:999px;border:1px solid var(--line,#cfc3ab);color:var(--ec,#30485c);background:#fffdf8;white-space:nowrap}',
      '.v3kp-pp-title{margin:0;text-align:left;font:700 13.5px/1.35 var(--font-sans,sans-serif);color:var(--ink,#242019);width:100%;word-break:break-word}',
      '.v3kp-card-files{margin-top:8px;padding-top:8px;border-top:1px dashed #d8ccb5;display:grid;gap:6px}',
      '.v3kp-card-files-h{font:700 10.5px var(--font-mono,monospace);text-transform:uppercase;letter-spacing:.04em;color:var(--muted,#655d4e)}',
      '.v3kp-card-files-list{display:flex;flex-wrap:wrap;gap:6px}',
      '.v3kp-file-chip{appearance:none;display:inline-flex;align-items:center;gap:6px;padding:4px 8px;border-radius:7px;border:1px solid #d5c7ad;background:#fffdf8;color:var(--ink,#242019);font:500 11.5px var(--font-mono,monospace);cursor:pointer;transition:border-color .12s,background .12s}',
      '.v3kp-file-chip:hover{border-color:var(--accent,#b85c2d);background:#fbf3e6}',
      '.v3kp-file-ico{font:700 9px var(--font-mono,monospace);padding:1px 5px;border-radius:4px;letter-spacing:.04em}',
      '.v3kp-file-name{max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.v3kp-pp-head:hover .v3kp-pp-title{color:var(--accent,#b85c2d)}',
      '.v3kp-qf-bar{display:flex;flex-wrap:wrap;gap:5px;align-items:center}',
      '.v3kp-pp-sec{background:var(--card,#fffdf8);border:1px solid #e0d5bf;border-radius:9px;padding:9px 11px;display:grid;gap:7px;margin-top:9px}',
      '.v3kp-pp-sech{display:flex;justify-content:space-between;align-items:center;gap:8px;font:700 10px var(--font-mono,monospace);text-transform:uppercase;letter-spacing:.05em;color:var(--muted,#655d4e)}',
      '.v3kp-pp-start{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;font-size:11.5px;color:var(--ink,#242019)}',
      '.v3kp-pp-start .k{color:var(--muted,#655d4e);font-weight:600;margin-right:4px}',
      '.v3kp-pp-evlist{list-style:none;margin:0;padding:0;display:grid;gap:5px;max-height:280px;overflow-y:auto}',
      '.v3kp-pp-ev{background:#fbf7ee;border:1px solid #e6dcc7;border-left:3px solid var(--lc,#8a7f6c);border-radius:7px;padding:6px 9px;display:grid;gap:3px}',
      '.v3kp-pp-ev-top{display:flex;flex-wrap:wrap;align-items:center;gap:5px;font:600 10.5px var(--font-mono,monospace);color:var(--muted,#655d4e)}',
      '.v3kp-pp-ev-node{font-weight:700;color:var(--lc,#30485c)}',
      '.v3kp-pp-ev-tag{padding:1px 6px;border-radius:999px;font:600 9.5px var(--font-mono,monospace);background:#efe7d7;border:1px solid #ddd1ba;color:#4f4739;white-space:nowrap}',
      '.v3kp-pp-ev-tag.ret{background:#f8e2e0;border-color:#d4908a;color:#8f2e2e}',
      '.v3kp-pp-ev-tag.ok{background:#e7f0e6;border-color:#b5ceb5;color:#315939}',
      '.v3kp-pp-ev-tag.tok{background:#e8eff4;border-color:#bfd0dc;color:#2b5169}',
      '.v3kp-pp-ev-body{font:400 11.5px/1.4 var(--font-sans,sans-serif);color:var(--ink,#242019);word-break:break-word}',
      '.v3kp-pp-res{padding:7px 9px;border-radius:7px;background:#fbf7ee;border:1px solid #e2d7c2;font-size:11.8px;line-height:1.45;white-space:pre-wrap;word-break:break-word;max-height:160px;overflow-y:auto}',
      '.v3kp-pp-sub{font:500 10.5px var(--font-mono,monospace);color:var(--muted,#655d4e);margin-top:auto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.v3kp-pp-flow{display:flex;flex-direction:column;justify-content:center;gap:6px;min-width:0}',
      '.v3kp-chain{display:flex;flex-wrap:wrap;align-items:center;gap:4px}',
      '.v3kp-fbox{display:inline-flex;align-items:center;padding:3px 8px;border-radius:6px;font:700 11px var(--font-mono,monospace);color:var(--fc,#30485c);border:1px solid var(--fc,#cfc3ab);background:#fbf7ee;white-space:nowrap}',
      '.v3kp-fbox.is-dashed{border-style:dashed}',
      '.v3kp-farr{color:var(--muted,#655d4e);font-size:11px;user-select:none}',
      '.v3kp-pp-meta{display:flex;flex-wrap:wrap;gap:4px 10px;font-size:11px;color:var(--muted,#655d4e);line-height:1.35}',
      '.v3kp-pp-meta .ok{color:var(--spring,#315939);font-weight:700}',
      '.v3kp-pp-meta .bad{color:#8f322a;font-weight:700}',
      '.v3kp-pp-stats{display:flex;flex-direction:column;justify-content:space-between;gap:7px;padding:9px 11px;border-radius:10px;background:#f5efe3;border:1px solid #e0d5bf;min-width:0}',
      '.v3kp-hp{display:grid;grid-template-columns:1fr 1fr;gap:8px;align-items:baseline}',
      '.v3kp-hc{display:flex;flex-direction:column;gap:1px;min-width:0}',
      '.v3kp-hc.r{text-align:right}',
      '.v3kp-hc span.l{font:700 9px var(--font-mono,monospace);text-transform:uppercase;letter-spacing:.05em;color:var(--muted,#655d4e)}',
      '.v3kp-hc strong{font:800 19px/1.12 var(--font-mono,monospace);color:var(--ink,#242019);letter-spacing:-.02em;white-space:nowrap}',
      '.v3kp-hc strong.dur{color:var(--winter,#30485c)}',
      '.v3kp-hc strong.mut{color:var(--muted,#655d4e);font-size:13px;font-weight:700}',
      '.v3kp-hc small{font:500 9.5px var(--font-mono,monospace);color:var(--muted,#655d4e);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.v3kp-bar{position:relative;width:100%;height:6px;border-radius:999px;background:#dfd4be;overflow:hidden}',
      '.v3kp-bar > i{display:block;height:100%;border-radius:999px;background:var(--sc,var(--accent,#b85c2d))}',
      '.v3kp-bar > em{position:absolute;left:0;top:0;bottom:0;border-radius:999px;background:#10b981;opacity:.78}',
      '.v3kp-mg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}',
      '.v3kp-mb{background:var(--card,#fffdf8);border:1px solid #e0d5bf;border-radius:6px;padding:3px 5px;display:flex;flex-direction:column;align-items:center;text-align:center;min-width:0}',
      '.v3kp-mb b{font:700 11.5px/1.15 var(--font-mono,monospace);color:var(--ink,#242019);white-space:nowrap}',
      '.v3kp-mb span{font:600 8.5px var(--font-mono,monospace);text-transform:uppercase;letter-spacing:.03em;color:var(--muted,#655d4e)}',
      '.v3kp-pp-foot{display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;font:700 9.5px var(--font-mono,monospace);color:var(--muted,#655d4e)}',
      '.v3kp-pp-badges{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap}',
      '.v3kp-chev{appearance:none;display:inline-flex;align-items:center;gap:3px;border:1px solid var(--line,#cfc3ab);background:var(--card,#fffdf8);color:var(--winter,#30485c);border-radius:999px;padding:2px 8px;font:700 10.5px var(--font-mono,monospace);cursor:pointer;margin-left:auto;white-space:nowrap}',
      '.v3kp-chev:hover{border-color:var(--accent,#b85c2d);color:var(--accent,#b85c2d)}',
      '.v3kp-pp-body{display:none;border-top:1px solid var(--line,#cfc3ab);background:#f3ede0;padding:12px 14px}',
      '.v3kp-pp.is-open .v3kp-pp-body{display:block}',
      '.v3kp-flow9{display:flex;flex-wrap:nowrap;overflow-x:auto;align-items:center;gap:6px;margin-bottom:12px;padding-bottom:2px}',
      '.v3kp-fn{display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:999px;font:600 11px var(--font-sans,sans-serif);border:1px solid var(--line,#cfc3ab);background:var(--card,#fffdf8);color:var(--muted,#655d4e);white-space:nowrap;flex:none}',
      '.v3kp-fn::before{content:"";width:6px;height:6px;border-radius:50%;background:#b6a990;flex:none}',
      '.v3kp-fn.done{color:var(--ink,#242019);border-color:#10b981}.v3kp-fn.done::before{background:#10b981}',
      '.v3kp-fn.active{color:#7a4214;border-color:#d99a5e}.v3kp-fn.active::before{background:#b85c2d}',
      '.v3kp-fn.return{color:#8f322a;border-color:#d4908a}.v3kp-fn.return::before{background:#8f322a}',
      '.v3kp-fn.pending{opacity:.65}',
      '.v3kp-mini6{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px}',
      '@media (max-width:960px){.v3kp-mini6{grid-template-columns:repeat(3,minmax(0,1fr))}}',
      '@media (max-width:720px){.v3kp-mini6{grid-template-columns:repeat(2,minmax(0,1fr))}}',
      '.v3kp-m6{background:var(--card,#fffdf8);border:1px solid #e0d5bf;border-radius:8px;padding:8px 10px;display:flex;flex-direction:column;gap:2px;min-width:0}',
      '.v3kp-m6 span{font:600 10px var(--font-mono,monospace);text-transform:uppercase;letter-spacing:.05em;color:var(--muted,#655d4e)}',
      '.v3kp-m6 b{font:700 13px var(--font-mono,monospace);color:var(--ink,#242019);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.v3kp-pp-actions{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:10px}',
      '.v3kp-act{appearance:none;border:1px solid var(--line,#cfc3ab);background:var(--card,#fffdf8);color:var(--ink,#242019);border-radius:999px;padding:5px 12px;font:600 11.5px var(--font-sans,sans-serif);cursor:pointer}',
      '.v3kp-act:hover{border-color:var(--accent,#b85c2d);color:var(--accent,#b85c2d)}',
      '.v3kp-act.primary{background:var(--accent,#b85c2d);border-color:var(--accent,#b85c2d);color:#fff}',
      '.v3kp-act.primary:hover{background:#9f4c22;color:#fff}',

      '.v3kp-chain-box{background:var(--card,#fffdf8);border:1px solid var(--line,#cfc3ab);border-radius:11px;padding:10px 12px}',
      '.v3kp-chain-box summary{cursor:pointer;display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-weight:700;font-size:13px}',
      '.v3kp-tree{list-style:none;margin:8px 0 0 12px;padding-left:12px;border-left:1.5px solid var(--line,#cfc3ab);display:grid;gap:6px}',
      '.v3kp-tnode{appearance:none;border:1px solid #e2d7c2;background:#fbf7ee;border-radius:8px;padding:6px 10px;display:inline-flex;flex-wrap:wrap;gap:6px;align-items:center;cursor:pointer;text-align:left;font-family:inherit;color:var(--ink,#242019)}',
      '.v3kp-tnode:hover{border-color:var(--accent,#b85c2d)}',

      '.v3kp-linkgraph{width:100%;height:auto;display:block;background:#fbf7ee;border:1px solid #e2d7c2;border-radius:10px}',
      '.v3kp-lnode{cursor:pointer}',
      '.v3kp-lnode rect{fill:#fffdf8;stroke:#cfc3ab;stroke-width:1.2}',
      '.v3kp-lnode.cur rect{fill:#f5e9dc;stroke:#b85c2d;stroke-width:1.8}',
      '.v3kp-lnode:hover rect{stroke:#b85c2d}',
      '.v3kp-lg-code{fill:#242019;font:700 12px var(--font-mono,monospace)}',
      '.v3kp-lg-title{fill:#655d4e;font:500 10.5px var(--font-sans,sans-serif)}',
      '.v3kp-lg-head{fill:#655d4e;font:700 10px var(--font-mono,monospace);text-transform:uppercase}',
      '.v3kp-lg-edge{stroke:#a89b82;stroke-width:1.4}',

      '.v3kp-overlay{position:fixed;inset:0;background:rgba(28,23,17,.52);z-index:999;display:flex;justify-content:flex-end;align-items:stretch;backdrop-filter:blur(2px)}',
      '.v3kp-overlay.center{justify-content:center;align-items:center;padding:20px}',
      '.v3kp-drawer{background:var(--paper,#f7f2e7);color:var(--ink,#242019);border-left:1px solid var(--line,#cfc3ab);width:min(680px,100vw);height:100vh;overflow-y:auto;padding:18px 20px 28px;display:grid;gap:12px;align-content:start;box-shadow:-12px 0 36px rgba(24,20,14,.25)}',
      '.v3kp-overlay.center .v3kp-drawer{border:1px solid var(--line,#cfc3ab);border-radius:14px;width:min(860px,96vw);height:auto;max-height:90vh}',
      '.v3kp-dhead{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding-bottom:10px;border-bottom:1px solid var(--line,#cfc3ab)}',
      '.v3kp-dhead h3{margin:5px 0 0;font-size:17px;line-height:1.25}',
      '.v3kp-dhead-btns{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;flex:none}',
      '.v3kp-close{appearance:none;border:1px solid var(--line,#cfc3ab);background:var(--card,#fffdf8);color:var(--ink,#242019);border-radius:999px;padding:5px 12px;font:600 12px var(--font-sans,sans-serif);cursor:pointer;flex:none}',
      '.v3kp-close:hover{border-color:var(--accent,#b85c2d);color:var(--accent,#b85c2d)}',
      '.v3kp-dsec{background:var(--card,#fffdf8);border:1px solid #e2d7c2;border-radius:11px;padding:11px 13px;display:grid;gap:8px}',
      '.v3kp-dsec-head{display:flex;justify-content:space-between;align-items:center;gap:8px}',
      '.v3kp-dsec h4{margin:0;font:700 10.5px var(--font-mono,monospace);text-transform:uppercase;letter-spacing:.05em;color:var(--muted,#655d4e)}',
      '.v3kp-kv{display:grid;grid-template-columns:152px minmax(0,1fr);gap:6px 10px;font-size:12px;margin:0}',
      '@media (max-width:560px){.v3kp-kv{grid-template-columns:1fr}}',
      '.v3kp-kv dt{color:var(--muted,#655d4e);font-weight:600}',
      '.v3kp-kv dd{margin:0;font-family:var(--font-mono,monospace);word-break:break-word;line-height:1.4}',
      '.v3kp-kv dd.prose{font-family:var(--font-sans,sans-serif)}',
      '.v3kp-kv dd.miss{color:#9a8f7c;font-style:italic}',
      '.v3kp-rel-group{display:grid;gap:4px}',
      '.v3kp-rel-lbl{font:700 10px var(--font-mono,monospace);color:var(--muted,#655d4e);text-transform:uppercase}',
      '.v3kp-rel-chips{display:flex;flex-wrap:wrap;gap:5px}',
      '.v3kp-rel-chip{appearance:none;border:1px solid #c9d5df;background:#f0f5f8;color:#24445a;border-radius:7px;padding:4px 8px;font:600 11px var(--font-mono,monospace);cursor:pointer;display:inline-flex;align-items:center;gap:5px;max-width:100%;text-align:left}',
      '.v3kp-rel-chip:hover{border-color:var(--accent,#b85c2d);background:#fbf3ea;color:var(--accent,#b85c2d)}',
      '.v3kp-rel-chip .t{font-family:var(--font-sans,sans-serif);font-weight:500;color:#4f4739;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:210px}',
      '.v3kp-rel-chip.parent{background:#f5e9dc;border-color:#dfb793;color:#8c3d15}',
      '.v3kp-rel-chip.child{background:#e7f0e6;border-color:#b5ceb5;color:#315939}',
      '.v3kp-rel-chip.dep{background:#f0e9f4;border-color:#cfc0da;color:#5a3b70}',
      '.v3kp-checklist{list-style:none;margin:0;padding:0;display:grid;gap:5px}',
      '.v3kp-checklist li{display:flex;align-items:flex-start;gap:7px;font-size:12px;line-height:1.4;padding:4px 7px;border-radius:6px;background:#fbf7ee;border:1px solid #ece3d2}',
      '.v3kp-checklist li.done{color:#315939;background:#eef5ee;border-color:#cde0ce}',
      '.v3kp-checklist li.done span.txt{text-decoration:line-through;opacity:.85}',
      '.v3kp-kit-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}',
      '@media (max-width:560px){.v3kp-kit-grid{grid-template-columns:1fr}}',
      '.v3kp-kit-item{border-radius:8px;padding:7px 9px;border:1px solid #e2d7c2;background:#fbf7ee;display:grid;gap:2px}',
      '.v3kp-kit-item.present{background:#e8f2e8;border-color:#9dc09e}',
      '.v3kp-kit-item.missing{background:#f9e6e5;border-color:#e0a7a3}',
      '.v3kp-kit-top{display:flex;justify-content:space-between;align-items:center;font:700 11px var(--font-mono,monospace)}',
      '.v3kp-kit-item.present .v3kp-kit-top{color:#285230}',
      '.v3kp-kit-item.missing .v3kp-kit-top{color:#8f2e2e}',
      '.v3kp-kit-val{font:500 10.5px var(--font-sans,sans-serif);color:#4f4739;word-break:break-word}',
      '.v3kp-hist-list{list-style:none;margin:0;padding:0;display:grid;gap:4px;max-height:220px;overflow-y:auto}',
      '.v3kp-hist-list li{font:500 11px/1.4 var(--font-mono,monospace);padding:5px 8px;border-radius:6px;background:#fbf7ee;border:1px solid #ece3d2;border-left:3px solid var(--lc,#8a7f6c);word-break:break-word}',
      '.v3kp-result-box{padding:9px 11px;border-radius:8px;background:#f5efe3;border:1px solid #dfd3bd;font-size:12px;line-height:1.5;white-space:pre-wrap;word-break:break-word;max-height:240px;overflow-y:auto}',
      '.v3kp-life-list{list-style:none;margin:0;padding:0;display:grid;gap:6px}',
      '.v3kp-life-item{border:1px solid #e2d7c2;border-left:3.5px solid var(--lc,#8a7f6c);background:#fbf7ee;border-radius:8px;padding:7px 10px;font-size:12px;line-height:1.45}',
      '.v3kp-life-item.miss{border-style:dashed;color:var(--muted,#655d4e)}',
      '.v3kp-art-hero-prev{height:210px;border-radius:11px;overflow:hidden;border:1px solid var(--line,#cfc3ab);position:relative;background:#efe7d7}',
      '.v3kp-art-hero-prev img{width:100%;height:100%;object-fit:cover;display:block}',
      '.v3kp-art-hero-prev svg{width:100%;height:100%;display:block}',
      '.v3kp-path-box{padding:8px 10px;border-radius:8px;background:#efe7d7;border:1px solid var(--line,#cfc3ab);font:600 11.5px var(--font-mono,monospace);word-break:break-all;color:#3d3529}',
      '.v3kp-mini-bars{display:grid;gap:6px}',
      '.v3kp-btop{display:flex;justify-content:space-between;font-size:11.5px}',
      '.v3kp-btrk{height:7px;border-radius:999px;background:#e3d8c4;overflow:hidden}',
      '.v3kp-bfil{height:100%;border-radius:999px;background:var(--spring,#315939)}'
    ].join('\n');
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  // ---- SVG visual preview motifs for Production Artifact Cards ----
  var _svgMotifSeq = 0;
  function renderArtifactMotifSvg(item, large) {
    var m = kindMeta(item.kind);
    var seed = 0;
    var s = str(item.id + item.title);
    for (var i = 0; i < s.length; i++) seed = (seed * 31 + s.charCodeAt(i)) % 997;
    var uid = ++_svgMotifSeq;
    var bar1 = 38 + (seed % 46);
    var bar2 = 24 + ((seed * 3) % 58);
    var bar3 = 30 + ((seed * 7) % 50);
    var w = large ? 640 : 320;
    var h = large ? 220 : 132;
    var bg = '<defs><linearGradient id="g-' + uid + '" x1="0" y1="0" x2="1" y2="1">'
      + '<stop offset="0%" stop-color="' + m.bg2 + '"/><stop offset="100%" stop-color="' + m.bg + '"/>'
      + '</linearGradient><pattern id="p-' + uid + '" width="18" height="18" patternUnits="userSpaceOnUse">'
      + '<circle cx="2" cy="2" r="0.8" fill="' + m.fg + '" opacity="0.14"/></pattern></defs>'
      + '<rect width="' + w + '" height="' + h + '" fill="url(#g-' + uid + ')"/>'
      + '<rect width="' + w + '" height="' + h + '" fill="url(#p-' + uid + ')"/>';

    var inner = '';
    var sx = w / 320;
    var sy = h / 132;
    var k = inferKind(item);
    if (k === 'dashboard' || k === 'ui') {
      inner = '<g transform="scale(' + sx + ',' + sy + ')">'
        + '<rect x="34" y="28" width="252" height="82" rx="8" fill="#fffdf8" stroke="' + m.fg + '" stroke-opacity="0.28" stroke-width="1.2"/>'
        + '<rect x="44" y="37" width="46" height="16" rx="4" fill="' + m.accent + '" opacity="0.22"/>'
        + '<rect x="96" y="37" width="46" height="16" rx="4" fill="' + m.fg + '" opacity="0.14"/>'
        + '<rect x="148" y="37" width="46" height="16" rx="4" fill="#315939" opacity="0.2"/>'
        + '<rect x="200" y="37" width="74" height="16" rx="4" fill="' + m.fg + '" opacity="0.1"/>'
        + '<rect x="44" y="61" width="110" height="39" rx="5" fill="#f3ede0" stroke="' + m.fg + '" stroke-opacity="0.16"/>'
        + '<path d="M52 92 L72 79 L92 84 L112 70 L132 76 L146 66" fill="none" stroke="' + m.accent + '" stroke-width="2.4" stroke-linecap="round"/>'
        + '<rect x="162" y="61" width="112" height="9" rx="4" fill="#e5dac5"/><rect x="162" y="61" width="' + bar1 + '" height="9" rx="4" fill="' + m.fg + '" opacity="0.65"/>'
        + '<rect x="162" y="76" width="112" height="9" rx="4" fill="#e5dac5"/><rect x="162" y="76" width="' + bar2 + '" height="9" rx="4" fill="' + m.accent + '" opacity="0.72"/>'
        + '<rect x="162" y="91" width="112" height="9" rx="4" fill="#e5dac5"/><rect x="162" y="91" width="' + bar3 + '" height="9" rx="4" fill="#315939" opacity="0.68"/>'
        + '</g>';
    } else if (k === 'code' || k === 'script' || k === 'data') {
      inner = '<g transform="scale(' + sx + ',' + sy + ')">'
        + '<rect x="40" y="26" width="240" height="86" rx="9" fill="#26221c" opacity="0.93"/>'
        + '<circle cx="54" cy="38" r="3" fill="#d97757"/><circle cx="64" cy="38" r="3" fill="#e0b254"/><circle cx="74" cy="38" r="3" fill="#6aa876"/>'
        + '<rect x="52" y="51" width="44" height="5" rx="2.5" fill="#d97757" opacity="0.9"/>'
        + '<rect x="102" y="51" width="' + (bar1 + 35) + '" height="5" rx="2.5" fill="#efe7d7" opacity="0.7"/>'
        + '<rect x="64" y="63" width="36" height="5" rx="2.5" fill="#89b8d4" opacity="0.85"/>'
        + '<rect x="106" y="63" width="' + (bar2 + 40) + '" height="5" rx="2.5" fill="#a8d5ad" opacity="0.75"/>'
        + '<rect x="64" y="75" width="58" height="5" rx="2.5" fill="#e8c77a" opacity="0.8"/>'
        + '<rect x="128" y="75" width="' + bar3 + '" height="5" rx="2.5" fill="#efe7d7" opacity="0.45"/>'
        + '<rect x="52" y="87" width="84" height="5" rx="2.5" fill="#89b8d4" opacity="0.65"/>'
        + '<rect x="142" y="87" width="56" height="5" rx="2.5" fill="#d97757" opacity="0.6"/>'
        + '<rect x="52" y="99" width="26" height="5" rx="2.5" fill="#efe7d7" opacity="0.35"/>'
        + '</g>';
    } else if (k === 'docs' || k === 'spec' || k === 'protocol') {
      inner = '<g transform="scale(' + sx + ',' + sy + ')">'
        + '<rect x="86" y="20" width="152" height="96" rx="6" fill="#e3d6be" transform="rotate(-3 162 68)"/>'
        + '<rect x="82" y="18" width="156" height="96" rx="6" fill="#fffdf8" stroke="' + m.fg + '" stroke-opacity="0.3" stroke-width="1.2"/>'
        + '<rect x="96" y="32" width="68" height="8" rx="3" fill="' + m.accent + '" opacity="0.75"/>'
        + '<rect x="96" y="48" width="124" height="5" rx="2.5" fill="' + m.fg + '" opacity="0.22"/>'
        + '<rect x="96" y="59" width="110" height="5" rx="2.5" fill="' + m.fg + '" opacity="0.16"/>'
        + '<rect x="96" y="70" width="120" height="5" rx="2.5" fill="' + m.fg + '" opacity="0.2"/>'
        + '<rect x="96" y="82" width="90" height="5" rx="2.5" fill="' + m.fg + '" opacity="0.14"/>'
        + '<rect x="96" y="95" width="44" height="9" rx="4" fill="' + m.accent + '" opacity="0.2"/>'
        + '<rect x="148" y="95" width="44" height="9" rx="4" fill="#315939" opacity="0.2"/>'
        + '</g>';
    } else if (k === 'plugin' || k === 'app') {
      inner = '<g transform="scale(' + sx + ',' + sy + ')">'
        + '<circle cx="160" cy="68" r="36" fill="' + m.accent + '" opacity="0.12" stroke="' + m.accent + '" stroke-opacity="0.35" stroke-dasharray="4 4"/>'
        + '<rect x="74" y="54" width="50" height="28" rx="7" fill="#fffdf8" stroke="' + m.fg + '" stroke-opacity="0.45"/>'
        + '<rect x="135" y="48" width="50" height="40" rx="8" fill="' + m.accent + '" opacity="0.88"/>'
        + '<rect x="196" y="54" width="50" height="28" rx="7" fill="#fffdf8" stroke="#315939" stroke-opacity="0.55"/>'
        + '<line x1="124" y1="68" x2="135" y2="68" stroke="' + m.fg + '" stroke-width="2"/>'
        + '<line x1="185" y1="68" x2="196" y2="68" stroke="#315939" stroke-width="2"/>'
        + '<circle cx="160" cy="68" r="8" fill="#fffdf8"/>'
        + '<text x="99" y="72" text-anchor="middle" font-family="monospace" font-size="9" font-weight="700" fill="' + m.fg + '">MCP</text>'
        + '<text x="221" y="72" text-anchor="middle" font-family="monospace" font-size="9" font-weight="700" fill="#315939">UI</text>'
        + '</g>';
    } else if (k === 'site') {
      inner = '<g transform="scale(' + sx + ',' + sy + ')">'
        + '<rect x="38" y="24" width="244" height="88" rx="8" fill="#fffdf8" stroke="' + m.fg + '" stroke-opacity="0.3"/>'
        + '<rect x="38" y="24" width="244" height="16" rx="8" fill="' + m.fg + '" opacity="0.12"/>'
        + '<rect x="52" y="49" width="120" height="14" rx="4" fill="' + m.accent + '" opacity="0.35"/>'
        + '<rect x="52" y="69" width="102" height="6" rx="3" fill="' + m.fg + '" opacity="0.2"/>'
        + '<rect x="52" y="80" width="84" height="6" rx="3" fill="' + m.fg + '" opacity="0.15"/>'
        + '<rect x="52" y="92" width="56" height="11" rx="5.5" fill="' + m.accent + '" opacity="0.8"/>'
        + '<rect x="184" y="49" width="84" height="53" rx="6" fill="' + m.bg + '" stroke="' + m.fg + '" stroke-opacity="0.2"/>'
        + '<circle cx="226" cy="75" r="14" fill="#fffdf8" opacity="0.8"/>'
        + '<path d="M204 94 L220 78 L234 88 L254 68 L264 94 Z" fill="' + m.accent + '" opacity="0.45"/>'
        + '</g>';
    } else {
      inner = '<g transform="scale(' + sx + ',' + sy + ')">'
        + '<rect x="76" y="28" width="168" height="80" rx="10" fill="#fffdf8" stroke="' + m.fg + '" stroke-opacity="0.28"/>'
        + '<path d="M98 86 L132 54 L162 76 L192 48 L222 86 Z" fill="' + m.accent + '" opacity="0.32"/>'
        + '<circle cx="118" cy="50" r="10" fill="#9b7620" opacity="0.45"/>'
        + '<rect x="92" y="94" width="136" height="5" rx="2.5" fill="' + m.fg + '" opacity="0.18"/>'
        + '</g>';
    }
    return '<svg class="motif" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + bg + inner + '</svg>';
  }

  function renderArtifactVisualHtml(item, large) {
    if (item.preview && isImagePath(item.preview)) {
      return '<img src="' + esc(item.preview) + '" alt="' + esc(item.title) + '" loading="lazy" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'block\';">'
        + '<div style="display:none;width:100%;height:100%">' + renderArtifactMotifSvg(item, large) + '</div>';
    }
    return renderArtifactMotifSvg(item, large);
  }

  function computeMiniProcessStates(item) {
    var st = normStatus(item.status);
    var trace = asArr(item.routeTrace);
    var r = str(item.route || '');
    var asg = str(item.assignee || '').toLowerCase();

    var hasTraceNode = {};
    var returnNode = {};
    trace.forEach(function (ev) {
      var n = slug(ev && (ev.node || ev.stage || ev.kind));
      if (!n) return;
      hasTraceNode[n] = true;
      if (ev.isReturn) returnNode[n] = true;
    });

    var epNum = extractEpicNum(r || (item && (item.epicNum || item.epic)));
    var epMeta = epNum ? CONTOUR_V2_META[epNum] : null;
    var epChain = epMeta ? epMeta.stageChain : [];
    var routeUses = epChain.length ? {
      intent: epChain.indexOf('intent') >= 0 || epNum === 9 || epNum === 7,
      spec: epChain.indexOf('spec') >= 0,
      plumb: epChain.indexOf('plumb') >= 0,
      kit: epChain.indexOf('kit') >= 0,
      run: epChain.indexOf('run') >= 0,
      core: st === 'done' || epChain.indexOf('core') >= 0
    } : { intent: true, spec: true, plumb: true, kit: true, run: true, core: true };

    var activeIdx = 0;
    if (st === 'done') activeIdx = 6;
    else if (st === 'review') activeIdx = 5;
    else if (st === 'in-progress') activeIdx = 4;
    else if (st === 'todo') activeIdx = 3;
    else if (asg === 'core') activeIdx = 5;
    else if (asg === 'run') activeIdx = 4;
    else if (asg === 'kit') activeIdx = 3;
    else if (asg === 'plumb') activeIdx = 2;
    else if (asg === 'spec') activeIdx = 1;

    return MINI_PROCESS_STAGES.map(function (stage, idx) {
      var state = 'pending';
      if (trace.length) {
        if (returnNode[stage.key]) state = 'return';
        else if (hasTraceNode[stage.key]) state = 'done';
        else if (st === 'done') state = routeUses[stage.key] ? 'done' : 'skip';
        else if (idx === activeIdx) state = 'active';
        else if (idx < activeIdx && routeUses[stage.key]) state = 'done';
        else if (!routeUses[stage.key]) state = 'skip';
      } else {
        if (st === 'done') state = routeUses[stage.key] ? 'done' : 'skip';
        else if (item.returns > 0 && stage.key === 'run') state = 'return';
        else if (idx < activeIdx) state = routeUses[stage.key] ? 'done' : 'skip';
        else if (idx === activeIdx) state = 'active';
        else if (!routeUses[stage.key]) state = 'skip';
      }
      return { key: stage.key, label: stage.label, state: state };
    });
  }

  function renderMiniProcessRibbon(item) {
    var steps = computeMiniProcessStates(item);
    return '<div class="v3kp-mini-proc" title="' + esc(tr('v3.kp.pr.miniProcTitle', 'Card process model: Intent -> Spec -> Plumb -> Kit -> Run -> Core')) + '">'
      + steps.map(function (s, idx) {
        return (idx ? '<span class="v3kp-mp-arr">\u2192</span>' : '')
          + '<span class="v3kp-mp-step ' + s.state + '">' + esc(s.label) + '</span>';
      }).join('')
      + '</div>';
  }

  function cardMatchesGoal(c, goalKey) {
    if (!goalKey) return true;
    var gk = str(goalKey).trim();
    var gkLow = gk.toLowerCase();
    if (c.code === gkLow || str(c.id).toLowerCase() === gkLow) return true;
    var mem = MODEL && MODEL.goalMembership && MODEL.goalMembership[gk];
    if (mem && mem[c.code]) return true;
    var wg = asArr(c.goalOf).concat(asArr(c.forGoals));
    for (var i = 0; i < wg.length; i++) {
      if (str(wg[i]).toLowerCase() === gkLow) return true;
    }
    return false;
  }

  function goalDisplayName(gid) {
    var g = MODEL && MODEL.goalById && (MODEL.goalById[gid] || MODEL.goalById[str(gid).toLowerCase()]);
    if (g) return trunc(g.short || g.name || g.label || g.id, 22);
    return trunc(gid, 22);
  }

  function renderWorksForPills(c, clickable) {
    var wg = uniqGoalIds(asArr(c.goalOf).concat(asArr(c.forGoals)));
    if (!wg.length) return '';
    return wg.slice(0, 2).map(function (gid) {
      var lbl = goalDisplayName(gid);
      var tip = tr('v3.kp.kb.worksForTitle', 'Works for product goal: {goal}', { goal: lbl });
      var txt = tr('v3.kp.kb.worksFor', 'for: {goal}', { goal: lbl });
      if (clickable) {
        var isCard = !!(MODEL && MODEL.cardsByCode && MODEL.cardsByCode[normCode(gid)]);
        return isCard
          ? '<button type="button" class="v3kp-pill goal click" data-kb-open="' + esc(normCode(gid)) + '" title="' + esc(tip) + '">' + esc(txt) + '</button>'
          : '<button type="button" class="v3kp-pill goal click" data-kb-goal="' + esc(gid) + '" title="' + esc(tip) + '">' + esc(txt) + '</button>';
      }
      return '<span class="v3kp-pill goal" data-kb-jump-goal="' + esc(gid) + '" title="' + esc(tip) + '">' + esc(txt) + '</span>';
    }).join('');
  }

  // ---- TAB 1: KANBAN (#view-kanban) ----
  function kbFilterCards(cards) {
    var q = KB.q.trim().toLowerCase();
    var numMatch = q.match(/^(?:card-)?(\d{1,4})$/);
    return cards.filter(function (c) {
      if (KB.echelon && KB.echelon !== 'all' && !kbMatchesEchelon(c, KB.echelon)) return false;
      if (KB.epic && c.epic !== KB.epic) return false;
      if (KB.assignee && c.assignee !== KB.assignee) return false;
      if (KB.route && c.route !== KB.route) return false;
      if (KB.goalOnly && !c.isGoalTag) return false;
      if (KB.orphanOnly && !c.isOrphan) return false;
      if (KB.goal && !cardMatchesGoal(c, KB.goal)) return false;
      if (KB.linkedOnly && !c.hasAnyLink) return false;
      if (KB.wave === '__wave__' && !c.wave) return false;
      else if (KB.wave === '__solo__' && c.wave) return false;
      else if (KB.wave && KB.wave !== '__wave__' && KB.wave !== '__solo__' && c.wave !== KB.wave) return false;
      if (q) {
        if (numMatch) {
          var targetNum = parseInt(numMatch[1], 10);
          if (c.num !== targetNum && c.code.indexOf(numMatch[1]) < 0) return false;
        } else {
          var hay = (c.code + ' ' + c.id + ' ' + c.title + ' ' + c.epic + ' ' + c.assignee + ' ' + c.route + ' ' + routeLabel(c.route) + ' ' + c.wave + ' ' + c.goal + ' ' + c.fromCard + ' ' + c.labels.join(' ')).toLowerCase();
          if (hay.indexOf(q) < 0) return false;
        }
      }
      return true;
    });
  }

  function renderCardLinkPillsHtml(c, clickable) {
    var pills = [];
    var wfHtml = renderWorksForPills(c, clickable);
    if (wfHtml) pills.push(wfHtml);
    if (c.isOrphan) {
      pills.push('<span class="v3kp-pill bad">' + esc(tr('v3.kp.kb.orphanBadge', 'orphan')) + '</span>');
    }
    if (c.fromCard) {
      var pTitle = (MODEL && MODEL.cardsByCode[c.fromCard] && MODEL.cardsByCode[c.fromCard].title) || c.fromCard;
      var fromTip = tr('v3.kp.kb.fromTitle', 'Spawned from: {target}', { target: c.fromCard + ' \u2014 ' + pTitle });
      pills.push(clickable
        ? '<button type="button" class="v3kp-pill link click" data-kb-open="' + esc(c.fromCard) + '" title="' + esc(fromTip) + '">\u2190 ' + esc(c.fromCard) + '</button>'
        : '<span class="v3kp-pill link" title="' + esc(fromTip) + '">\u2190 ' + esc(c.fromCard) + '</span>');
    }
    if (c.children.length > 0) {
      pills.push('<span class="v3kp-pill ok" title="' + esc(tr('v3.kp.kb.childrenTitle', 'Children: {list}', { list: c.children.join(', ') })) + '">\u2192 ' + c.children.length + '</span>');
    }
    if (c.deps.length > 0) {
      pills.push('<span class="v3kp-pill dep" title="' + esc(tr('v3.kp.kb.depsTitle', 'Depends on: {list}', { list: c.deps.join(', ') })) + '">after ' + c.deps.length + '</span>');
    }
    if (c.blocks && c.blocks.length > 0) {
      pills.push('<span class="v3kp-pill bad" title="' + esc(tr('v3.kp.kb.blocksTitle', 'Blocks cards: {list}', { list: c.blocks.join(', ') })) + '">' + esc(tr('v3.kp.kb.blocksBadge', 'blocks {n}', { n: c.blocks.length })) + '</span>');
    }
    if (c.checklist && c.checklist.total > 0) {
      var ckOk = c.checklist.done >= c.checklist.total;
      pills.push('<span class="v3kp-pill ' + (ckOk ? 'ok' : 'warn') + '" title="' + esc(tr('v3.kp.kb.checklistTitle', 'Checklist')) + '">\u2713 ' + c.checklist.done + '/' + c.checklist.total + '</span>');
    }
    if (c.kit && c.kit.known) {
      var kCls = c.kit.count >= 6 ? 'ok' : (c.kit.count > 0 ? 'warn' : (c.status === 'backlog' ? '' : 'bad'));
      var kList = c.kit.present.join(', ') || tr('v3.kp.none', 'none');
      pills.push('<span class="v3kp-pill' + (kCls ? ' ' + kCls : '') + '" title="' + esc(tr('v3.kp.kb.kitTitle', 'Kit completeness: {list}', { list: kList })) + '">Kit ' + c.kit.count + '/6</span>');
    }
    if (c.attempts > 0) {
      pills.push('<span class="v3kp-pill spend" title="' + esc(tr('v3.kp.kb.attemptsTitle', 'Attempts count')) + '">att. ' + c.attempts + '</span>');
    }
    if (c.tokens > 0 || c.estUsd > 0) {
      var parts = [];
      if (c.tokens > 0) parts.push(fmtTok(c.tokens));
      if (c.estUsd > 0) parts.push(fmtUsd(c.estUsd));
      pills.push('<span class="v3kp-pill spend" title="' + esc(tr('v3.kp.kb.spendTitle', 'Factual spend')) + '">' + esc(parts.join(' \u00b7 ')) + '</span>');
    }
    return pills.join('');
  }

  function renderCompactMarkersHtml(c, mode) {
    var isProd = mode === 'production';
    var items = [];

    var wg = uniqGoalIds(asArr(c.goalOf).concat(asArr(c.forGoals)));
    if (c.isGoalTag) {
      items.push('<span class="v3kp-pill goal v3kp-mk-goal" data-mk-goal="1" title="' + esc(tr('v3.kp.mk.goalTitle', 'Product goal: {goal}', { goal: c.goal || '#goal' })) + '">#goal</span>');
    } else if (wg.length) {
      var gid = wg[0];
      var gName = goalDisplayName(gid);
      var gTip = tr('v3.kp.kb.worksForTitle', 'Works for product goal: {goal}', { goal: gName });
      items.push('<span class="v3kp-pill goal v3kp-mk-goal" data-mk-goal="1" data-kb-jump-goal="' + esc(gid) + '" title="' + esc(gTip) + '">#goal ' + esc(trunc(gName, 14)) + '</span>');
    } else if (c.goal) {
      items.push('<span class="v3kp-pill goal v3kp-mk-goal" data-mk-goal="1" title="' + esc(tr('v3.kp.mk.goalTitle', 'Product goal: {goal}', { goal: c.goal })) + '">' + esc(trunc(c.goal, 16)) + '</span>');
    } else if (c.isOrphan) {
      items.push('<span class="v3kp-pill bad">' + esc(tr('v3.kp.kb.orphanBadge', 'orphan')) + '</span>');
    }

    if (c.wave) {
      items.push('<span class="v3kp-pill wave v3kp-mk-wave" data-mk-wave="' + esc(c.wave) + '">' + esc(c.wave) + '</span>');
    }

    var blocksList = uniqList(asArr(c.blocks).concat(asArr(c.dependents)));
    if (blocksList.length > 0) {
      items.push('<span class="v3kp-pill bad v3kp-mk-blocks" data-mk-blocks="' + blocksList.length + '" title="' + esc(tr('v3.kp.kb.blocksTitle', 'Blocks cards: {list}', { list: blocksList.join(', ') })) + '">' + esc(tr('v3.kp.kb.blocksBadge', 'blocks {n}', { n: blocksList.length })) + '</span>');
    }

    var depsList = asArr(c.deps);
    if (depsList.length > 0) {
      var depLbl = isProd
        ? tr('v3.kp.mk.after', 'after {n}', { n: depsList.length })
        : tr('v3.kp.mk.waits', 'waits {n}', { n: depsList.length });
      items.push('<span class="v3kp-pill dep v3kp-mk-deps" data-mk-deps="' + depsList.length + '" title="' + esc(tr('v3.kp.kb.depsTitle', 'Depends on: {list}', { list: depsList.join(', ') })) + '">' + esc(depLbl) + '</span>');
    }

    if (c.tokens > 0 || c.seconds > 0) {
      var telParts = [];
      if (c.tokens > 0) telParts.push(fmtTokCompact(c.tokens));
      if (c.seconds > 0) telParts.push(fmtDurShort(c.seconds));
      items.push('<span class="v3kp-pill spend v3kp-mk-tel" data-mk-telemetry="known" title="' + esc(tr('v3.kp.mk.telemetryTitle', 'Factual telemetry (tokens / run time)')) + '">' + esc(telParts.join(' \u00b7 ')) + '</span>');
    } else {
      items.push('<span class="v3kp-pill v3kp-mk-unk" data-mk-telemetry="unknown" title="' + esc(tr('v3.kp.mk.unknownTitle', 'Telemetry not recorded (unknown)')) + '"><i class="v3kp-mk-dot"></i>' + esc(tr('v3.kp.mk.unknown', 'unknown')) + '</span>');
    }

    var retries = c.returns > 0 ? c.returns : (c.attempts > 1 ? c.attempts - 1 : 0);
    if (retries > 0) {
      items.push('<span class="v3kp-pill bad v3kp-mk-ret" data-mk-retries="' + retries + '" title="' + esc(tr('v3.kp.mk.retriesTitle', 'Retries / returns: {n}', { n: retries })) + '">\u21ba ' + retries + '</span>');
    }

    return '<div class="v3kp-marker-strip" data-marker-mode="' + esc(isProd ? 'production' : 'kanban') + '">' + items.join('') + '</div>';
  }

  function renderKanbanCardHtml(c) {
    var sm = statusMeta(c.status);
    var prioCls = 'v3kp-prio ' + esc(c.priority || 'medium');
    var topExtra = '';
    var contourTxt = routeLabel(c);
    if (contourTxt) {
      topExtra += '<span class="v3kp-pill route" title="' + esc(contourTxt) + '">' + esc(contourTxt) + '</span>';
    }
    if (c.humanFlag) {
      topExtra += '<span class="v3kp-pill human">' + esc(tr('v3.kp.human', 'human')) + '</span>';
    }

    var shell = root.FORMA_V3_SHELL;
    var modelBadge = (shell && typeof shell.resolveModelBadge === 'function')
      ? shell.resolveModelBadge(root.FORMA_V3_STATE, c.assignee || 'Run', c.model)
      : null;
    var overrideTag = (c.modelSource === 'override')
      ? ' <span class="v3-override-badge" title="' + esc(tr('v3.model.overrideTitle', 'Overrides active harness preset model')) + '">override</span>'
      : '';
    var modelPillHtml = modelBadge
      ? ' <span class="v3-model-pill" title="' + esc(modelBadge.title || '') + '">' + esc(modelBadge.label) + '</span>' + overrideTag
      : overrideTag;

    return '<button type="button" class="v3kp-card" data-kb-open="' + esc(c.code) + '" style="--sc:' + sm.color + '">'
      + '<div class="v3kp-card-top">'
        + '<span class="v3kp-card-top-l"><span class="v3kp-card-code">' + esc(c.code) + '</span><span class="v3kp-st-mini">' + esc(sm.label) + '</span>' + topExtra + '</span>'
        + '<span class="' + prioCls + '">' + esc(c.priority) + '</span>'
      + '</div>'
      + '<div class="v3kp-card-title">' + esc(c.title) + '</div>'
      + renderCompactMarkersHtml(c, 'kanban')
      + '<div class="v3kp-card-foot"><span title="' + esc(c.epic) + '">' + esc(trunc(c.epic, 22)) + '</span><span>' + esc(c.assignee) + modelPillHtml + (c.modified ? ' \u00b7 ' + esc(dayOf(c.modified).slice(5)) : '') + '</span></div>'
      + '</button>';
  }

  function renderKanbanTableHtml(filtered) {
    if (!filtered.length) return '<div class="v3kp-empty">' + esc(tr('v3.kp.kb.emptyFiltered', 'No cards match current filters')) + '</div>';
    var sorted = filtered.slice().sort(function (a, b) {
      if (KB.sortCol) {
        var dir = KB.sortDir === 'desc' ? -1 : 1;
        var cmp = 0;
        switch (KB.sortCol) {
          case 'code': cmp = (a.num || 0) - (b.num || 0); break;
          case 'title': cmp = str(a.title).localeCompare(str(b.title)); break;
          case 'status': {
            var sord = { 'in-progress': 0, review: 1, todo: 2, backlog: 3, done: 4 };
            cmp = (sord[a.status] !== undefined ? sord[a.status] : 5) - (sord[b.status] !== undefined ? sord[b.status] : 5);
            break;
          }
          case 'priority': cmp = prioRank(a.priority) - prioRank(b.priority); break;
          case 'assignee': cmp = str(a.assignee).localeCompare(str(b.assignee)); break;
          case 'epic': cmp = str(a.epic).localeCompare(str(b.epic)); break;
          case 'route': cmp = str(a.route).localeCompare(str(b.route)); break;
          case 'from': cmp = str(a.fromCard).localeCompare(str(b.fromCard)); break;
          case 'children': cmp = (a.children.length + a.deps.length) - (b.children.length + b.deps.length); break;
          case 'checklist': cmp = (a.checklist ? a.checklist.done : -1) - (b.checklist ? b.checklist.done : -1); break;
          case 'kit': cmp = (a.kit && a.kit.known ? a.kit.count : -1) - (b.kit && b.kit.known ? b.kit.count : -1); break;
          case 'spend': cmp = ((a.tokens || 0) - (b.tokens || 0)) || ((a.attempts || 0) - (b.attempts || 0)); break;
          default: cmp = 0;
        }
        if (cmp !== 0) return cmp * dir;
        return (b.num || 0) - (a.num || 0);
      }
      if (a.status !== b.status) {
        var ord = { 'in-progress': 0, review: 1, todo: 2, backlog: 3, done: 4 };
        var oa = ord[a.status] !== undefined ? ord[a.status] : 5;
        var ob = ord[b.status] !== undefined ? ord[b.status] : 5;
        return oa - ob;
      }
      var pr = prioRank(a.priority) - prioRank(b.priority);
      if (pr !== 0) return pr;
      return b.num - a.num;
    });
    var shown = sorted.slice(0, KB.tableLimit);
    var rem = sorted.length - shown.length;

    var rows = shown.map(function (c) {
      var sm = statusMeta(c.status);
      var fromCell = c.fromCard
        ? '<button type="button" class="v3kp-pill link click" data-kb-open="' + esc(c.fromCard) + '">\u2190 ' + esc(c.fromCard) + '</button>'
        : '<span class="muted">\u2014</span>';
      var kidChips = [];
      c.children.slice(0, 4).forEach(function (ch) {
        kidChips.push('<button type="button" class="v3kp-pill ok" style="cursor:pointer" data-kb-open="' + esc(ch) + '">\u2192 ' + esc(ch) + '</button>');
      });
      if (c.children.length > 4) kidChips.push('<span class="v3kp-pill ok">+' + (c.children.length - 4) + '</span>');
      c.deps.slice(0, 3).forEach(function (dp) {
        kidChips.push('<button type="button" class="v3kp-pill dep" style="cursor:pointer" data-kb-open="' + esc(dp) + '">after ' + esc(dp) + '</button>');
      });
      if (c.deps.length > 3) kidChips.push('<span class="v3kp-pill dep">+' + (c.deps.length - 3) + '</span>');

      var ckCell = c.checklist && c.checklist.total > 0
        ? '<span class="v3kp-pill ' + (c.checklist.done >= c.checklist.total ? 'ok' : 'warn') + '">\u2713 ' + c.checklist.done + '/' + c.checklist.total + '</span>'
        : '<span class="muted">\u2014</span>';
      var kitCell = c.kit && c.kit.known
        ? '<span class="v3kp-pill' + (c.kit.count >= 6 ? ' ok' : (c.kit.count > 0 ? ' warn' : (c.status === 'backlog' ? '' : ' bad'))) + '">Kit ' + c.kit.count + '/6</span>'
        : '<span class="muted">\u2014</span>';
      var spendParts = [];
      if (c.attempts > 0) spendParts.push('att. ' + c.attempts);
      if (c.tokens > 0) spendParts.push(fmtTok(c.tokens));
      if (c.estUsd > 0) spendParts.push(fmtUsd(c.estUsd));

      return '<tr data-kb-open="' + esc(c.code) + '">'
        + '<td class="mono-num"><span class="v3kp-card-code">' + esc(c.code) + '</span></td>'
        + '<td><div class="t-title">' + esc(c.title) + '</div><div class="t-sub">'
          + (c.isGoalTag ? '<span class="v3kp-pill goal">#goal</span>' : '')
          + renderWorksForPills(c, true)
          + (c.isOrphan ? '<span class="v3kp-pill bad">' + esc(tr('v3.kp.kb.orphanBadge', 'orphan')) + '</span>' : '')
          + (c.blocks && c.blocks.length ? '<span class="v3kp-pill bad">' + esc(tr('v3.kp.kb.blocksBadge', 'blocks {n}', { n: c.blocks.length })) + '</span>' : '')
          + (c.wave ? '<span class="v3kp-pill wave">' + esc(c.wave) + '</span>' : '')
          + (c.humanFlag ? '<span class="v3kp-pill human">' + esc(tr('v3.kp.human', 'human')) + '</span>' : '')
        + '</div></td>'
        + '<td><span class="v3kp-st-mini" style="--sc:' + sm.color + '">' + esc(sm.label) + '</span></td>'
        + '<td><span class="v3kp-prio ' + esc(c.priority) + '">' + esc(c.priority) + '</span></td>'
        + '<td>' + esc(c.assignee) + '</td>'
        + '<td>' + esc(trunc(c.epic, 24)) + '</td>'
        + '<td>' + (c.route ? '<span class="v3kp-pill route" title="' + esc(routeLabel(c.route)) + '">' + esc(routeLabel(c.route)) + '</span>' : '<span class="muted">\u2014</span>') + '</td>'
        + '<td>' + fromCell + '</td>'
        + '<td><div class="t-links">' + (kidChips.join('') || '<span class="muted">\u2014</span>') + '</div></td>'
        + '<td class="mono-num">' + ckCell + '</td>'
        + '<td class="mono-num">' + kitCell + '</td>'
        + '<td class="mono-num">' + (spendParts.length ? esc(spendParts.join(' \u00b7 ')) : '<span class="muted">\u2014</span>') + '</td>'
        + '</tr>';
    }).join('');

    var sortTh = function (col, label) {
      var active = KB.sortCol === col;
      var arrow = active ? (KB.sortDir === 'desc' ? ' \u25bc' : ' \u25b2') : '';
      return '<th class="v3kp-th-sort' + (active ? ' on' : '') + '"><button type="button" class="v3kp-sort-btn" data-kb-sort="' + esc(col) + '">' + esc(label) + arrow + '</button></th>';
    };

    return '<div class="v3kp-stack">'
      + '<div class="v3kp-tbl-wrap"><table class="v3kp-tbl">'
      + '<thead><tr>'
        + sortTh('code', tr('v3.kp.kb.thCode', 'Code'))
        + sortTh('title', tr('v3.kp.kb.thTask', 'Task / tags'))
        + sortTh('status', tr('v3.kp.kb.thStatus', 'Status'))
        + sortTh('priority', tr('v3.kp.kb.thPriority', 'Priority'))
        + sortTh('assignee', tr('v3.kp.kb.thAssignee', 'Assignee'))
        + sortTh('epic', tr('v3.kp.kb.thEpic', 'Epic'))
        + sortTh('route', tr('v3.kp.kb.thRoute', 'Route'))
        + sortTh('from', tr('v3.kp.kb.thFrom', 'From') + ' (\u2190)')
        + sortTh('children', tr('v3.kp.kb.thChildren', 'Children / deps'))
        + sortTh('checklist', tr('v3.kp.kb.thChecklist', 'Checklist'))
        + sortTh('kit', tr('v3.kp.kb.thKit', 'Kit'))
        + sortTh('spend', tr('v3.kp.kb.thSpend', 'Attempts / spend'))
      + '</tr></thead>'
      + '<tbody>' + rows + '</tbody></table></div>'
      + (rem > 0 ? '<button type="button" class="v3kp-more" data-kb-more-table="1">' + esc(tr('v3.kp.kb.showMoreRows', 'Show {n} more rows ({rem} left)', { n: fmt(Math.min(rem, 80)), rem: fmt(rem) })) + '</button>' : '')
      + '</div>';
  }

  function buildKanbanGraphEdges(cards, mode) {
    var byCode = MODEL.cardsByCode;
    var nodeSet = {};
    var edges = [];
    var edgeSeen = {};
    var addEdge = function (from, to, kind) {
      if (!from || !to || from === to) return;
      if (!byCode[from] || !byCode[to]) return;
      var k = from + '>' + to + ':' + kind;
      if (edgeSeen[k]) return;
      edgeSeen[k] = true;
      edges.push({ from: from, to: to, kind: kind });
      nodeSet[from] = true;
      nodeSet[to] = true;
    };

    var allowed = {};
    cards.forEach(function (c) { allowed[c.code] = true; });

    cards.forEach(function (c) {
      if (mode === 'all' || mode === 'tree') {
        if (c.fromCard && (allowed[c.fromCard] || byCode[c.fromCard])) {
          addEdge(c.fromCard, c.code, 'tree');
        }
        c.children.forEach(function (ch) {
          addEdge(c.code, ch, 'tree');
        });
      }
      if (mode === 'all' || mode === 'deps') {
        c.deps.forEach(function (d) {
          addEdge(d, c.code, 'dep');
        });
      }
    });

    return { nodeCodes: Object.keys(nodeSet), edges: edges };
  }

  function collectConnectedBranch(startCode, edges) {
    var adj = {};
    edges.forEach(function (e) {
      (adj[e.from] = adj[e.from] || []).push(e.to);
      (adj[e.to] = adj[e.to] || []).push(e.from);
    });
    var visited = {};
    var queue = [startCode];
    visited[startCode] = true;
    while (queue.length) {
      var cur = queue.shift();
      asArr(adj[cur]).forEach(function (nx) {
        if (!visited[nx]) {
          visited[nx] = true;
          queue.push(nx);
        }
      });
    }
    var branchEdges = {};
    edges.forEach(function (e) {
      if (visited[e.from] && visited[e.to]) branchEdges[e.from + '>' + e.to + ':' + e.kind] = true;
    });
    return { nodes: visited, edges: branchEdges, count: Object.keys(visited).length };
  }

  function renderKanbanGraphHtml(filtered) {
    var g = buildKanbanGraphEdges(filtered, KB.graphMode);
    var edges = g.edges;
    var codes = g.nodeCodes;

    if (!codes.length) {
      return '<div class="v3kp-graph-panel">'
        + '<div class="v3kp-graph-bar">'
          + '<div class="v3kp-modes">'
            + '<button type="button" class="v3kp-mode' + (KB.graphMode === 'all' ? ' on' : '') + '" data-kb-gmode="all">' + esc(tr('v3.kp.kb.graphAll', 'All links')) + '</button>'
            + '<button type="button" class="v3kp-mode' + (KB.graphMode === 'tree' ? ' on' : '') + '" data-kb-gmode="tree">' + esc(tr('v3.kp.kb.graphTree', 'from-card only')) + '</button>'
            + '<button type="button" class="v3kp-mode' + (KB.graphMode === 'deps' ? ' on' : '') + '" data-kb-gmode="deps">' + esc(tr('v3.kp.kb.graphDeps', 'after-card only')) + '</button>'
          + '</div>'
        + '</div>'
        + '<div class="v3kp-empty">' + esc(tr('v3.kp.kb.graphEmpty', 'No linked cards (from-card / after-card) in current selection. Reset filters or switch link mode.')) + '</div>'
        + '</div>';
    }

    var outMap = {};
    var inMap = {};
    codes.forEach(function (k) { outMap[k] = []; inMap[k] = []; });
    edges.forEach(function (e) {
      outMap[e.from].push(e.to);
      inMap[e.to].push(e.from);
    });

    var seenComp = {};
    var comps = [];
    codes.forEach(function (k) {
      if (seenComp[k]) return;
      var q = [k];
      var list = [];
      seenComp[k] = true;
      while (q.length) {
        var cur = q.shift();
        list.push(cur);
        outMap[cur].concat(inMap[cur]).forEach(function (nx) {
          if (!seenComp[nx]) { seenComp[nx] = true; q.push(nx); }
        });
      }
      comps.push(list);
    });
    comps.sort(function (a, b) { return b.length - a.length; });

    var MAX_NODES = 180;
    var renderedSet = {};
    var keptComps = [];
    var totalKept = 0;
    for (var ci = 0; ci < comps.length; ci++) {
      if (totalKept >= MAX_NODES && keptComps.length >= 1) break;
      var comp = comps[ci];
      keptComps.push(comp);
      comp.forEach(function (k) { renderedSet[k] = true; });
      totalKept += comp.length;
    }
    var keptEdges = edges.filter(function (e) { return renderedSet[e.from] && renderedSet[e.to]; });

    var NW = 188, NH = 56, GX = 58, GY = 14, COMP_GAP = 28, PAD = 18;
    var pos = {};
    var curY = PAD;
    var maxX = 400;

    keptComps.forEach(function (comp) {
      var depth = {};
      comp.forEach(function (k) { depth[k] = 0; });
      for (var pass = 0; pass < 10; pass++) {
        var changed = false;
        keptEdges.forEach(function (e) {
          if (depth[e.from] == null || depth[e.to] == null) return;
          var nd = depth[e.from] + 1;
          if (nd > depth[e.to] && nd < 14) { depth[e.to] = nd; changed = true; }
        });
        if (!changed) break;
      }
      var layers = {};
      var maxDepth = 0;
      comp.forEach(function (k) {
        var d = depth[k] || 0;
        if (d > maxDepth) maxDepth = d;
        (layers[d] = layers[d] || []).push(k);
      });
      var maxRows = 1;
      for (var d = 0; d <= maxDepth; d++) {
        var row = layers[d] || [];
        row.sort();
        if (row.length > maxRows) maxRows = row.length;
      }
      var compH = maxRows * NH + (maxRows - 1) * GY;
      for (var d2 = 0; d2 <= maxDepth; d2++) {
        var colNodes = layers[d2] || [];
        var colH = colNodes.length * NH + Math.max(0, colNodes.length - 1) * GY;
        var startY = curY + (compH - colH) / 2;
        colNodes.forEach(function (k, idx) {
          var x = PAD + d2 * (NW + GX);
          var y = startY + idx * (NH + GY);
          pos[k] = { x: x, y: y };
          if (x + NW + PAD > maxX) maxX = x + NW + PAD;
        });
      }
      curY += compH + COMP_GAP;
    });
    var svgW = Math.max(680, maxX);
    var svgH = Math.max(220, curY);

    var selCode = KB.graphSelected && renderedSet[KB.graphSelected] ? KB.graphSelected : '';
    var branch = selCode ? collectConnectedBranch(selCode, keptEdges) : null;

    var edgesSvg = keptEdges.map(function (e) {
      var A = pos[e.from];
      var B = pos[e.to];
      if (!A || !B) return '';
      var x1 = A.x + NW, y1 = A.y + NH / 2, x2 = B.x, y2 = B.y + NH / 2;
      var mx = (x1 + x2) / 2;
      var ek = e.from + '>' + e.to + ':' + e.kind;
      var hi = branch && branch.edges[ek];
      var dim = branch && !hi;
      var pathD = x2 >= x1
        ? 'M' + x1 + ',' + y1 + ' C' + mx + ',' + y1 + ' ' + mx + ',' + y2 + ' ' + (x2 - 5) + ',' + y2
        : 'M' + x1 + ',' + y1 + ' C' + (x1 + 36) + ',' + (y1 - 36) + ' ' + (x2 - 36) + ',' + (y2 - 36) + ' ' + (x2 - 5) + ',' + y2;
      return '<path class="v3kp-gedge ' + e.kind + (hi ? ' hi' : (dim ? ' dim' : '')) + '" d="' + pathD + '" marker-end="url(#v3kp-garr' + (hi ? '-hi' : '') + ')"/>';
    }).join('');

    var nodesSvg = Object.keys(pos).map(function (code) {
      var c = MODEL.cardsByCode[code];
      var P = pos[code];
      var sm = statusMeta(c.status);
      var isSel = selCode === code;
      var isHi = branch && branch.nodes[code];
      var isDim = branch && !isHi;
      var cls = 'v3kp-gnode' + (isSel ? ' sel' : (isHi ? ' hi' : (isDim ? ' dim' : '')));
      var meta = [sm.label, c.children.length ? '\u2192' + c.children.length : '', c.deps.length ? 'a:' + c.deps.length : ''].filter(Boolean).join(' \u00b7 ');
      return '<g class="' + cls + '" data-kb-gnode="' + esc(code) + '" transform="translate(' + P.x + ',' + P.y + ')">'
        + '<title>' + esc(code + ' \u2014 ' + c.title + ' (' + sm.label + ')') + '</title>'
        + '<rect class="bg" width="' + NW + '" height="' + NH + '" rx="8"/>'
        + '<rect width="4.5" height="' + NH + '" rx="2" fill="' + sm.color + '"/>'
        + '<text class="gc" x="11" y="16">' + esc(code) + '</text>'
        + '<text class="gs" x="' + (NW - 8) + '" y="16" text-anchor="end">' + esc(meta) + '</text>'
        + '<text class="gt" x="11" y="34">' + esc(trunc(c.title, 26)) + '</text>'
        + '<text class="gs" x="11" y="48">' + esc(trunc(c.epic, 24) + (c.route ? ' \u00b7 ' + c.route : '')) + '</text>'
        + '</g>';
    }).join('');

    var inspectorHtml = '';
    if (selCode && MODEL.cardsByCode[selCode]) {
      var sc = MODEL.cardsByCode[selCode];
      var branchList = Object.keys(branch.nodes).filter(function (k) { return k !== selCode; }).slice(0, 12);
      inspectorHtml = '<div class="v3kp-graph-inspector">'
        + '<div class="v3kp-graph-inspector-top">'
          + '<div><span class="v3kp-pp-code">' + esc(sc.code) + '</span> <b>' + esc(sc.title) + '</b> <span class="badge">' + esc(tr('v3.kp.kb.graphBranch', 'branch: {n} cards', { n: branch.count })) + '</span></div>'
          + '<div style="display:flex;gap:6px;flex-wrap:wrap">'
            + '<button type="button" class="v3kp-act primary" data-kb-open="' + esc(sc.code) + '">' + esc(tr('v3.kp.kb.openCard', 'Open Card')) + '</button>'
            + '<button type="button" class="v3kp-act" data-prod-life="' + esc(sc.code) + '">' + esc(tr('v3.kp.kb.lifePath', 'Life Path')) + '</button>'
            + '<button type="button" class="v3kp-reset" data-kb-gclear="1">' + esc(tr('v3.kp.kb.clearSel', 'Clear selection')) + '</button>'
          + '</div>'
        + '</div>'
        + (branchList.length ? '<div class="v3kp-rel-chips">' + branchList.map(function (bc) {
          var bObj = MODEL.cardsByCode[bc];
          return '<button type="button" class="v3kp-rel-chip" data-kb-open="' + esc(bc) + '">' + esc(bc) + '<span class="t">' + esc(bObj ? bObj.title : bc) + '</span></button>';
        }).join('') + (branch.count - 1 > 12 ? '<span class="v3kp-pill">+' + (branch.count - 13) + '</span>' : '') + '</div>' : '')
        + '</div>';
    }

    var allEdges = buildKanbanGraphEdges(filtered, 'all').edges;
    var allCount = allEdges.length;
    var treeCount = allEdges.filter(function (e) { return e.kind === 'tree'; }).length;
    var depCount = allEdges.filter(function (e) { return e.kind === 'dep'; }).length;
    var shownNodes = Object.keys(pos).length;
    var omittedNodes = Math.max(0, codes.length - shownNodes);
    var zoomPct = Math.round((KB.graphZoom || 1) * 100);
    var truncBanner = omittedNodes > 0
      ? '<div class="v3kp-graph-warn" role="status">'
        + esc(tr('v3.kp.kb.graphTruncated', 'Showing {shown} of {total} linked nodes ({omitted} omitted due to display limit). Narrow filters to view other components.', { shown: fmt(shownNodes), total: fmt(codes.length), omitted: fmt(omittedNodes) }))
        + '</div>'
      : '';

    return '<div class="v3kp-graph-panel">'
      + '<div class="v3kp-graph-bar">'
        + '<div class="v3kp-modes">'
          + '<button type="button" class="v3kp-mode' + (KB.graphMode === 'all' ? ' on' : '') + '" data-kb-gmode="all">' + esc(tr('v3.kp.kb.graphAll', 'All links')) + ' (' + allCount + ')</button>'
          + '<button type="button" class="v3kp-mode' + (KB.graphMode === 'tree' ? ' on' : '') + '" data-kb-gmode="tree">' + esc(tr('v3.kp.kb.graphTree', 'from-card only')) + ' (' + treeCount + ')</button>'
          + '<button type="button" class="v3kp-mode' + (KB.graphMode === 'deps' ? ' on' : '') + '" data-kb-gmode="deps">' + esc(tr('v3.kp.kb.graphDeps', 'after-card only')) + ' (' + depCount + ')</button>'
        + '</div>'
        + '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;font:600 11px var(--font-mono,monospace);color:var(--muted,#655d4e)">'
          + '<span class="v3kp-gzoom-grp" role="group" aria-label="' + esc(tr('v3.kp.kb.graphZoomAria', 'Graph zoom')) + '">'
            + '<button type="button" class="v3kp-gzoom-btn" data-kb-gzoom="out" title="Zoom out">\u2212</button>'
            + '<span class="v3kp-gzoom-val">' + zoomPct + '%</span>'
            + '<button type="button" class="v3kp-gzoom-btn" data-kb-gzoom="in" title="Zoom in">+</button>'
            + '<button type="button" class="v3kp-gzoom-btn" data-kb-gzoom="fit" title="Fit to width">' + esc(tr('v3.kp.kb.graphFit', 'Fit')) + '</button>'
            + '<button type="button" class="v3kp-gzoom-btn" data-kb-gzoom="reset" title="Reset zoom">100%</button>'
          + '</span>'
          + '<span><b style="color:#30485c">\u2501\u2501</b> from-card</span>'
          + '<span><b style="color:#8f5e9e">\u254c\u254c</b> after-card</span>'
          + '<span>' + esc(tr('v3.kp.kb.graphNodes', 'nodes: {n}', { n: shownNodes + (omittedNodes > 0 ? ' / ' + codes.length : '') })) + '</span>'
          + '<span class="muted">\u00b7 ' + esc(tr('v3.kp.kb.graphHint', 'click highlights full branch')) + '</span>'
        + '</div>'
      + '</div>'
      + truncBanner
      + inspectorHtml
      + '<div class="v3kp-graph-canvas" data-kb-gcanvas="1">'
        + '<svg class="v3kp-gsvg" width="' + Math.round(svgW * (KB.graphZoom || 1)) + '" height="' + Math.round(svgH * (KB.graphZoom || 1)) + '" viewBox="0 0 ' + svgW + ' ' + svgH + '">'
          + '<defs>'
            + '<marker id="v3kp-garr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,1 L9,5 L0,9 z" fill="#7d725e"/></marker>'
            + '<marker id="v3kp-garr-hi" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,1 L9,5 L0,9 z" fill="#b85c2d"/></marker>'
          + '</defs>'
          + edgesSvg + nodesSvg
        + '</svg>'
      + '</div>'
      + '</div>';
  }

  function renderKanban(container) {
    var rootEl = container || (typeof document !== 'undefined' && document.getElementById(KANBAN_VIEW_ID));
    if (!rootEl || !MODEL) return;

    var cards = MODEL.cards;
    var s = MODEL.summary;

    var activeEl = typeof document !== 'undefined' ? document.activeElement : null;
    var wasSearch = activeEl && activeEl.id === 'v3kp-kb-search';
    var selStart = wasSearch ? activeEl.selectionStart : null;
    var selEnd = wasSearch ? activeEl.selectionEnd : null;

    var epics = {}, assignees = {}, routes = {}, goals = {};
    cards.forEach(function (c) {
      epics[c.epic] = true;
      assignees[c.assignee] = true;
      if (c.route) routes[c.route] = true;
      if (c.goal) (goals[c.goal] = goals[c.goal] || { all: 0, done: 0, active: 0 }).all++;
      if (c.goal && c.status === 'done') goals[c.goal].done++;
      if (c.goal && c.status !== 'done') goals[c.goal].active++;
    });

    var filtered = kbFilterCards(cards);
    var donePct = s.totalCards ? Math.round((s.doneCards / s.totalCards) * 100) : 0;

    var kpis = ''
      + '<div class="v3kp-kpi hero"><div class="kl">' + esc(tr('v3.kp.kb.kpiTotal', 'Total Cards')) + '</div><div class="kv">' + fmt(s.totalCards) + '</div><div class="ks">' + esc(tr('v3.kp.kb.kpiTotalSub', '.devtool/features \u00b7 {pct}% done', { pct: donePct })) + '</div></div>'
      + '<div class="v3kp-kpi"><div class="kl">' + esc(tr('v3.kp.status.backlog', 'Backlog')) + '</div><div class="kv">' + fmt(s.backlog) + '</div><div class="ks">' + esc(tr('v3.kp.kb.kpiBacklogSub', 'waiting for slicing')) + '</div></div>'
      + '<div class="v3kp-kpi blue"><div class="kl">' + esc(tr('v3.kp.status.todo', 'Assigned')) + '</div><div class="kv">' + fmt(s.assigned) + '</div><div class="ks">' + esc(tr('v3.kp.kb.kpiAssignedSub', 'todo / ready to start')) + '</div></div>'
      + '<div class="v3kp-kpi rust"><div class="kl">' + esc(tr('v3.kp.status.inProgress', 'In Progress')) + '</div><div class="kv">' + fmt(s.inProgress) + '</div><div class="ks">' + esc(tr('v3.kp.kb.kpiInProgressSub', 'in-progress + review ({n})', { n: fmt(s.review) })) + '</div></div>'
      + '<div class="v3kp-kpi green"><div class="kl">' + esc(tr('v3.kp.status.done', 'Done')) + '</div><div class="kv">' + fmt(s.done) + '</div><div class="ks">' + esc(tr('v3.kp.kb.kpiDoneSub', 'closed in done/')) + '</div></div>'
      + '<div class="v3kp-kpi gold"><div class="kl">' + esc(tr('v3.kp.kb.kpiLinks', 'Links / Waves')) + '</div><div class="kv">' + fmt(s.linkedCards) + '</div><div class="ks">' + esc(tr('v3.kp.kb.kpiLinksSub', '{waves} waves \u00b7 in waves: {inWaves}', { waves: fmt(s.wavesCount), inWaves: fmt(s.inWaves) })) + '</div></div>';

    var segTotal = s.totalCards || 1;
    var segTip = tr('v3.kp.status.backlog', 'Backlog') + ': ' + s.backlog
      + ' \u00b7 ' + tr('v3.kp.status.todo', 'Assigned') + ': ' + s.assigned
      + ' \u00b7 ' + tr('v3.kp.status.inProgress', 'In Progress') + ': ' + s.inProgress
      + ' \u00b7 ' + tr('v3.kp.status.done', 'Done') + ': ' + s.done;
    var segHtml = '<div class="v3kp-seg" title="' + esc(segTip) + '">'
      + '<span style="width:' + (s.backlog / segTotal * 100) + '%;background:#8a7f6c"></span>'
      + '<span style="width:' + (s.assigned / segTotal * 100) + '%;background:#30485c"></span>'
      + '<span style="width:' + (s.inProgress / segTotal * 100) + '%;background:#b85c2d"></span>'
      + '<span style="width:' + (s.done / segTotal * 100) + '%;background:#315939"></span>'
      + '</div>';
    var doneOutsideCount = cards.filter(function (c) { return c.doneOutsideDir; }).length;
    if (doneOutsideCount > 0) {
      segHtml += '<div class="v3kp-hygiene-warn" role="status">'
        + esc(tr('v3.kp.kb.doneOutsideWarn', 'Hygiene warning: {n} done card(s) are still outside done/.', { n: fmt(doneOutsideCount) }))
        + '</div>';
    }

    var pGoals = MODEL.productGoals || [];
    var goalTagCount = cards.filter(function (c) { return c.isGoalTag; }).length;
    var orphanCount = (MODEL.orphans || []).length;
    var goalStrip = '';
    if (pGoals.length) {
      goalStrip = '<div class="v3kp-goals">'
        + '<button type="button" class="v3kp-gpill' + (!KB.goal && !KB.goalOnly && !KB.orphanOnly ? ' on' : '') + '" data-kb-goal=""><span class="top"><span>' + esc(tr('v3.kp.kb.allGoals', 'All goals')) + '</span><b>' + fmt(cards.length) + '</b></span><span class="gbar"><i style="width:' + donePct + '%;background:#315939"></i></span></button>'
        + pGoals.slice(0, 10).map(function (g) {
          var gid = str(g.id || g.cardId || g.label || '');
          var gDone = num(g.done);
          var gTot = num(g.total || asArr(g.cards).length);
          var pct = g.progressPct != null ? num(g.progressPct) : (gTot ? Math.round((gDone / gTot) * 100) : 0);
          return '<button type="button" class="v3kp-gpill' + (KB.goal === gid ? ' on' : '') + '" data-kb-goal="' + esc(gid) + '" title="' + esc(g.name || g.title || gid) + '"><span class="top"><span>' + esc(trunc(g.short || g.name || g.label || gid, 20)) + '</span><b>' + gDone + '/' + gTot + '</b></span><span class="gbar"><i style="width:' + pct + '%;background:#315939"></i><i style="width:' + (100 - pct) + '%;background:#b85c2d;opacity:.45"></i></span></button>';
        }).join('')
        + '</div>';
    }

    var opts = function (list, cur, labelAll, fmtFn) {
      return '<option value="">' + esc(labelAll) + '</option>' + list.map(function (v) {
        return '<option value="' + esc(v) + '"' + (cur === v ? ' selected' : '') + '>' + esc(fmtFn ? fmtFn(v) : v) + '</option>';
      }).join('');
    };

    var viewSwitcher = '<div class="v3kp-modes" role="tablist" aria-label="' + esc(tr('v3.kp.kb.boardViewAria', 'Board view')) + '">'
      + '<button type="button" class="v3kp-mode' + (KB.viewMode === 'kanban' ? ' on' : '') + '" data-kb-view="kanban">' + esc(tr('v3.kp.kb.viewColumns', 'Columns (Kanban)')) + '</button>'
      + '<button type="button" class="v3kp-mode' + (KB.viewMode === 'table' ? ' on' : '') + '" data-kb-view="table">' + esc(tr('v3.kp.kb.viewTable', 'Links Table')) + '</button>'
      + '<button type="button" class="v3kp-mode' + (KB.viewMode === 'graph' ? ' on' : '') + '" data-kb-view="graph">' + esc(tr('v3.kp.kb.viewGraph', 'Links Graph')) + '</button>'
      + '</div>';

    var hasFilter = !!(KB.q || (KB.echelon && KB.echelon !== 'all') || KB.epic || KB.assignee || KB.wave || KB.route || KB.goal || KB.goalOnly || KB.orphanOnly || KB.groupByGoal || KB.linkedOnly);
    var echStrip = '<div class="v3kp-toolbar" data-kb-echelons="1" style="padding:6px 10px;gap:6px;">'
      + [
          { id: 'all', lbl: tr('v3.kp.kb.echelonAll', 'All echelons') },
          { id: 'prod', lbl: tr('v3.kp.kb.echelonProd', '1. Production (9, 7)') },
          { id: 'scale', lbl: tr('v3.kp.kb.echelonScale', '2. Scale & Balance (6, 5)') },
          { id: 'gateways', lbl: tr('v3.kp.kb.echelonGateways', '3. Gateways & Services (8, 3, 1, 2, 4, 10)') }
        ].map(function (ec) {
          var cnt = cards.filter(function (c) { return kbMatchesEchelon(c, ec.id); }).length;
          return '<button type="button" class="v3kp-chip' + (KB.echelon === ec.id ? ' on' : '') + '" data-kb-echelon="' + esc(ec.id) + '">' + esc(ec.lbl) + '<span class="n">' + fmt(cnt) + '</span></button>';
        }).join('')
      + '</div>';
    var toolbar = '<div class="v3kp-toolbar">'
      + viewSwitcher
      + '<input type="search" class="v3kp-input" id="v3kp-kb-search" value="' + esc(KB.q) + '" placeholder="' + esc(tr('v3.kp.kb.searchPh', 'Search: card-12, 12, title, link...')) + '">'
      + (pGoals.length ? '<select class="v3kp-select" id="v3kp-kb-goal-sel"><option value="">' + esc(tr('v3.kp.kb.goalSelectAll', 'All product goals')) + '</option>'
        + pGoals.map(function (g) {
          var gid = str(g.id || g.cardId || g.label || '');
          return '<option value="' + esc(gid) + '"' + (KB.goal === gid ? ' selected' : '') + '>' + esc(trunc(g.short || g.name || gid, 36)) + '</option>';
        }).join('') + '</select>' : '')
      + '<select class="v3kp-select" id="v3kp-kb-epic">' + opts(Object.keys(epics).sort(), KB.epic, tr('v3.kp.kb.allEpics', 'All epics')) + '</select>'
      + '<select class="v3kp-select" id="v3kp-kb-assignee">' + opts(Object.keys(assignees).sort(), KB.assignee, tr('v3.kp.kb.allNodes', 'All nodes')) + '</select>'
      + '<select class="v3kp-select" id="v3kp-kb-wave">'
        + '<option value="">' + esc(tr('v3.kp.kb.allWaves', 'All waves')) + '</option>'
        + '<option value="__wave__"' + (KB.wave === '__wave__' ? ' selected' : '') + '>' + esc(tr('v3.kp.kb.onlyWaves', 'In waves only ({n})', { n: fmt(s.inWaves) })) + '</option>'
        + '<option value="__solo__"' + (KB.wave === '__solo__' ? ' selected' : '') + '>' + esc(tr('v3.kp.kb.onlySolo', 'Standalone only ({n})', { n: fmt(s.standalone) })) + '</option>'
        + MODEL.waves.map(function (w) { return '<option value="' + esc(w) + '"' + (KB.wave === w ? ' selected' : '') + '>' + esc(w) + '</option>'; }).join('')
      + '</select>'
      + '<select class="v3kp-select" id="v3kp-kb-route">' + opts(Object.keys(routes).sort(), KB.route, tr('v3.kp.kb.allRoutes', 'All routes'), routeLabel) + '</select>'
      + '<button type="button" class="v3kp-chip warm' + (KB.goalOnly ? ' on' : '') + '" id="v3kp-kb-goalonly">#goal<span class="n">' + fmt(goalTagCount) + '</span></button>'
      + '<button type="button" class="v3kp-chip' + (KB.orphanOnly ? ' on' : '') + '" id="v3kp-kb-orphanonly">' + esc(tr('v3.kp.kb.orphansOnly', 'Orphans')) + '<span class="n">' + fmt(orphanCount) + '</span></button>'
      + '<button type="button" class="v3kp-chip' + (KB.groupByGoal ? ' on' : '') + '" id="v3kp-kb-groupbygoal">' + esc(tr('v3.kp.kb.groupByGoal', 'Group by #goal')) + '</button>'
      + '<button type="button" class="v3kp-chip' + (KB.linkedOnly ? ' on' : '') + '" id="v3kp-kb-linkedonly">' + esc(tr('v3.kp.kb.linkedOnly', 'Linked only')) + '</button>'
      + (hasFilter ? '<button type="button" class="v3kp-reset" id="v3kp-kb-reset">' + esc(tr('v3.kp.reset', 'Reset')) + '</button>' : '')
      + '<span class="v3kp-spacer"></span>'
      + '<span class="badge">' + fmt(filtered.length) + ' ' + esc(tr('v3.kp.of', 'of')) + ' ' + fmt(cards.length) + '</span>'
      + '<span class="v3kp-src-badge">' + esc(MODEL.sourceLabel) + '</span>'
      + '</div>';

    var bodyHtml = '';
    if (KB.viewMode === 'table') {
      bodyHtml = renderKanbanTableHtml(filtered);
    } else if (KB.viewMode === 'graph') {
      bodyHtml = renderKanbanGraphHtml(filtered);
    } else if (KB.groupByGoal && pGoals.length) {
      var groupedSections = pGoals.map(function (g) {
        var gid = str(g.id || g.cardId || g.label || '');
        var gCards = filtered.filter(function (c) { return cardMatchesGoal(c, gid); });
        if (!gCards.length) return '';
        var gDone = gCards.filter(function (c) { return c.status === 'done'; }).length;
        return '<details class="v3kp-chain-box" open>'
          + '<summary><span class="v3kp-pill goal">#goal</span><span>' + esc(g.name || g.title || gid) + '</span><span class="badge green">' + fmt(gDone) + '/' + fmt(gCards.length) + '</span></summary>'
          + '<div class="v3kp-col-list" style="margin-top:8px;max-height:360px;grid-template-columns:repeat(auto-fill,minmax(250px,1fr))">'
            + gCards.slice(0, 40).map(renderKanbanCardHtml).join('')
          + '</div>'
          + '</details>';
      }).filter(Boolean);
      var unlinked = filtered.filter(function (c) {
        return !pGoals.some(function (g) { return cardMatchesGoal(c, str(g.id || g.cardId || g.label || '')); });
      });
      if (unlinked.length) {
        groupedSections.push('<details class="v3kp-chain-box">'
          + '<summary><span class="v3kp-pill bad">' + esc(tr('v3.kp.kb.orphanBadge', 'orphan')) + '</span><span>' + esc(tr('v3.kp.kb.unlinkedGroup', 'Orphans / unlinked')) + '</span><span class="badge">' + fmt(unlinked.length) + '</span></summary>'
          + '<div class="v3kp-col-list" style="margin-top:8px;max-height:360px;grid-template-columns:repeat(auto-fill,minmax(250px,1fr))">'
            + unlinked.slice(0, 40).map(renderKanbanCardHtml).join('')
          + '</div>'
          + '</details>');
      }
      bodyHtml = groupedSections.length ? '<div class="v3kp-stack">' + groupedSections.join('') + '</div>' : '<div class="v3kp-empty">' + esc(tr('v3.kp.kb.emptyFiltered', 'No cards match current filters')) + '</div>';
    } else {
      var colBuckets = { backlog: [], assigned: [], inProgress: [], done: [] };
      filtered.forEach(function (c) {
        var col = statusMeta(c.status).col;
        colBuckets[col].push(c);
      });
      colBuckets.backlog.sort(function (a, b) { return b.num - a.num; });
      colBuckets.assigned.sort(function (a, b) { return b.num - a.num; });
      colBuckets.inProgress.sort(function (a, b) { return (a.status === 'review' ? -1 : 1) - (b.status === 'review' ? -1 : 1) || (b.num - a.num); });
      colBuckets.done.sort(function (a, b) {
        var ca = str(b.completedAt || b.modified).localeCompare(str(a.completedAt || a.modified));
        return ca || (b.num - a.num);
      });

      bodyHtml = '<div class="v3kp-board">' + KB_COLUMNS.map(function (col) {
        var list = colBuckets[col.key] || [];
        var lim = KB.limits[col.key] || DONE_PAGE;
        var shown = list.slice(0, lim);
        var rem = list.length - shown.length;
        return '<div class="v3kp-col" style="--cc:' + col.color + '">'
          + '<div class="v3kp-col-head"><div><b><span class="dot"></span>' + esc(tr(col.labelKey, col.fallback)) + '</b><small>' + esc(tr('v3.kp.col.' + col.key + 'Desc', col.descFallback)) + '</small></div><span class="badge">' + fmt(list.length) + '</span></div>'
          + '<div class="v3kp-col-list">'
          + (shown.length ? shown.map(renderKanbanCardHtml).join('') : '<div class="v3kp-empty">' + esc(tr('v3.kp.kb.emptyFiltered', 'No cards match current filters')) + '</div>')
          + (rem > 0 ? '<button type="button" class="v3kp-more" data-kb-more="' + col.key + '">' + esc(tr('v3.kp.kb.showMore', 'Show {n} more ({rem} left)', { n: fmt(Math.min(rem, 60)), rem: fmt(rem) })) + '</button>' : '')
          + '</div></div>';
      }).join('') + '</div>';
    }

    rootEl.innerHTML = '<div class="v3kp-stack">'
      + '<div class="v3kp-kpis">' + kpis + '</div>'
      + segHtml
      + goalStrip
      + echStrip
      + toolbar
      + bodyHtml
      + '</div>';

    if (wasSearch) {
      var inp = document.getElementById('v3kp-kb-search');
      if (inp) {
        inp.focus();
        try { if (selStart != null) inp.setSelectionRange(selStart, selEnd); } catch (_e) {}
      }
    }
  }

  // ---- TAB 2: PRODUCTION (#view-production) ----
  function prodFilterItems(items) {
    var q = PR.q.trim().toLowerCase();
    return items.filter(function (it) {
      if (PR.kind && inferKind(it) !== PR.kind) return false;
      if (PR.status === 'active' && it.status !== 'in-progress' && it.status !== 'review') return false;
      else if (PR.status === 'returns' && it.returns <= 0) return false;
      else if (PR.status && PR.status !== 'active' && PR.status !== 'returns' && it.status !== PR.status) return false;
      if (PR.wave && it.wave !== PR.wave) return false;
      var cardObj = it.code && MODEL && MODEL.cardsByCode ? MODEL.cardsByCode[it.code] : null;
      if (PR.goal && (!cardObj || !cardMatchesGoal(cardObj, PR.goal))) return false;
      if (PR.orphanOnly && (!cardObj || !cardObj.isOrphan)) return false;
      if (q) {
        var hay = (it.id + ' ' + it.code + ' ' + it.title + ' ' + it.kind + ' ' + it.epic + ' ' + it.wave + ' ' + it.path + ' ' + it.badges.join(' ')).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }

  function isWorkingStatus(st) {
    return st === 'in-progress' || st === 'review' || st === 'todo';
  }

  function prodFilterStream(stream) {
    var q = PR.q.trim().toLowerCase();
    return stream.filter(function (c) {
      if (PR.quickFilter === 'working' && !isWorkingStatus(c.status)) return false;
      else if (PR.quickFilter === 'backlog' && c.status !== 'backlog') return false;
      else if (PR.quickFilter === 'done' && c.status !== 'done') return false;
      if (PR.status === 'active' && !isWorkingStatus(c.status)) return false;
      else if (PR.status === 'returns' && c.returns <= 0) return false;
      else if (PR.status && PR.status !== 'active' && PR.status !== 'returns' && c.status !== PR.status) return false;
      if (PR.wave && c.wave !== PR.wave) return false;
      if (PR.goal && !cardMatchesGoal(c, PR.goal)) return false;
      if (PR.orphanOnly && !c.isOrphan) return false;
      if (q) {
        var hay = (c.code + ' ' + c.title + ' ' + c.epic + ' ' + c.wave + ' ' + c.route + ' ' + c.assignee + ' ' + c.model).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }

  function prodFreshCmp(a, b) {
    if (b.num !== a.num) return b.num - a.num;
    var da = str(a.modified || a.created || '');
    var db = str(b.modified || b.created || '');
    return db.localeCompare(da);
  }

  function prodSortStream(list) {
    var mode = PR.sort || 'situation';
    var copy = list.slice();
    if (mode === 'newest') {
      copy.sort(prodFreshCmp);
      return copy;
    }
    if (mode === 'tokens') {
      copy.sort(function (a, b) { return (b.tokens - a.tokens) || prodFreshCmp(a, b); });
      return copy;
    }
    if (mode === 'time') {
      copy.sort(function (a, b) { return (b.seconds - a.seconds) || prodFreshCmp(a, b); });
      return copy;
    }
    var rankOf = function (st) {
      if (st === 'in-progress') return 0;
      if (st === 'review') return 1;
      if (st === 'todo') return 2;
      if (st === 'backlog') return 3;
      return 4;
    };
    copy.sort(function (a, b) {
      var ra = rankOf(a.status);
      var rb = rankOf(b.status);
      if (ra !== rb) return ra - rb;
      return prodFreshCmp(a, b);
    });
    return copy;
  }

  function renderVisualArtifactCard(item) {
    var km = kindMeta(item.kind);
    var sm = statusMeta(item.status);
    var badgeChips = item.badges.map(function (b) {
      return '<span class="v3kp-pill">' + esc(b) + '</span>';
    }).join('');
    if (item.tokens > 0) badgeChips += '<span class="v3kp-pill spend">' + esc(fmtTok(item.tokens)) + '</span>';
    if (item.returns > 0) badgeChips += '<span class="v3kp-pill human">\u21ba ' + item.returns + '</span>';
    var hasCard = !!(item.code && MODEL && (MODEL.cardsByCode[item.code] || MODEL.prodStream.some(function (x) { return x.code === item.code; })));

    return '<article class="v3kp-art" data-prod-art="' + esc(item.id) + '" role="button" tabindex="0">'
      + '<div class="v3kp-art-visual">'
        + renderArtifactVisualHtml(item, false)
        + '<span class="v3kp-art-lbl" style="color:' + km.fg + '">' + esc(km.label) + '</span>'
        + '<span class="v3kp-art-st" style="--sc:' + sm.color + '"><i></i>' + esc(sm.label) + '</span>'
        + '<div class="v3kp-art-caption">'
          + (item.code ? '<span class="v3kp-art-codechip">' + esc(item.code) + '</span>' : '<span></span>')
          + (item.wave ? '<span class="v3kp-art-wavechip">' + esc(item.wave) + '</span>' : '')
        + '</div>'
      + '</div>'
      + '<div class="v3kp-art-body">'
        + '<div class="v3kp-art-title">' + esc(item.title) + '</div>'
        + (item.desc ? '<div class="v3kp-art-desc">' + esc(item.desc) + '</div>' : '')
        + (hasCard
          ? renderMiniProcessRibbon(item)
          : '<div class="v3kp-mini-proc is-static" title="' + esc(tr('v3.kp.pr.staticAssetTip', 'Static production asset without a linked card')) + '"><span class="v3kp-pill">' + esc(tr('v3.kp.pr.staticAsset', 'Static asset \u00b7 no card')) + '</span></div>')
        + '<div class="v3kp-art-badges">' + badgeChips + '</div>'
        + (item.path ? '<div class="v3kp-art-path" title="' + esc(item.path) + '">' + esc(item.path) + '</div>' : '')
        + '<div class="v3kp-art-foot">'
          + '<span>' + esc(trunc(item.epic, 20)) + (item.updatedAt ? ' \u00b7 ' + esc(dayOf(item.updatedAt).slice(5)) : '') + '</span>'
          + (hasCard
            ? '<button type="button" class="v3kp-art-life" data-prod-life="' + esc(item.code) + '" title="' + esc(tr('v3.kp.pr.openLifePathTitle', 'Open full Life Path for {code}', { code: item.code })) + '">' + esc(tr('v3.kp.kb.lifePath', 'Life Path')) + ' \u2192</button>'
            : '<span>' + esc(dayOf(item.updatedAt) || '\u2014') + '</span>')
        + '</div>'
      + '</div>'
      + '</article>';
  }

  function ppNodeChain(card) {
    var trace = asArr(card.routeTrace);
    var seen = {};
    var nodes = [];
    for (var i = 0; i < trace.length; i++) {
      var raw = str(trace[i] && trace[i].node).trim();
      if (!raw) continue;
      var k = raw.toLowerCase();
      if (k === 'human' || k === 'user') continue;
      if (!seen[k]) {
        seen[k] = true;
        var lbl = raw.charAt(0).toUpperCase() + raw.slice(1);
        if (k === 'plumb' && trace[i].plumb && (trace[i].plumb === true || trace[i].plumb.pass === true)) lbl = 'Plumb \u2713';
        nodes.push({ key: k, label: lbl, dashed: k === 'plumb' });
      }
    }
    if (!nodes.length) {
      var epNum = extractEpicNum(card.epicNum || card.contour || card.route || card.epic);
      var epMeta = epNum ? CONTOUR_V2_META[epNum] : null;
      var chainKeys = epMeta && epMeta.stageChain ? epMeta.stageChain : ['intent', card.status === 'done' ? 'core' : 'run'];
      var NODE_LBL = { intent: 'Intent', spec: 'Spec', plumb: 'Plumb', kit: 'Kit', run: 'Run', core: 'Core' };
      nodes = chainKeys.map(function (k) {
        return { key: k, label: NODE_LBL[k] || (k.charAt(0).toUpperCase() + k.slice(1)), dashed: k === 'plumb' };
      });
    }
    var shellChain = root.FORMA_V3_SHELL;
    var html = nodes.map(function (nd, idx) {
      var col = NODE_COLORS[nd.key] || '#30485c';
      var mb = (shellChain && typeof shellChain.resolveModelBadge === 'function')
        ? shellChain.resolveModelBadge(root.FORMA_V3_STATE, nd.key, '')
        : null;
      var effTxt = mb && mb.effort ? (' \u00b7 ' + mb.effort) : '';
      var titleAttr = mb && mb.title ? (' title="' + esc(nd.label + ': ' + mb.title) + '"') : '';
      return (idx ? '<span class="v3kp-farr">\u2192</span>' : '')
        + '<span class="v3kp-fbox' + (nd.dashed ? ' is-dashed' : '') + '" style="--fc:' + col + '"' + titleAttr + '>' + esc(nd.label + effTxt) + '</span>';
    }).join('');
    return { html: '<div class="v3kp-chain">' + html + '</div>', count: nodes.length };
  }

  function flow9Html(card) {
    var trace = asArr(card.routeTrace);
    return '<div class="v3kp-flow9" role="list" aria-label="' + esc(tr('v3.kp.pr.flowAria', 'Process chain')) + '">' + FLOW_STAGES.map(function (st, idx) {
      var state = flowStageState(card, st.key, trace);
      return (idx ? '<span class="v3kp-farr" aria-hidden="true">\u2192</span>' : '')
        + '<span class="v3kp-fn ' + state + '">' + esc(st.label) + '</span>';
    }).join('') + '</div>';
  }

  function parseEventTelemetry(ev) {
    var summary = str(ev && (ev.summary || ev.text || '')).trim();
    var node = str(ev && (ev.node || ev.stage || 'Node')).trim();
    var date = str(ev && ev.date || '').trim();
    var time = str(ev && ev.time || '').trim();
    var kind = str(ev && ev.kind || '').trim();
    var isReturn = !!(ev && ev.isReturn) || /return|\u0432\u043e\u0437\u0432\u0440\u0430\u0442|rework|defect/i.test(summary);
    var tokens = num(ev && (ev.tokens || ev.totalTokens));
    var cacheRead = num(ev && (ev.cacheRead || ev.cacheReadTokens));
    var seconds = num(ev && (ev.seconds || ev.durationSec));
    var ms = num(ev && ev.ms);
    var usd = num(ev && (ev.usd || ev.estUsd));
    var model = str(ev && (ev.model || ev.engine || '')).trim();

    if (!tokens && summary) {
      var tm = summary.match(/([\d][\d\s]*)\s*tokens?\b/i);
      if (tm) tokens = parseInt(tm[1].replace(/\s+/g, ''), 10) || 0;
      else {
        var io = summary.match(/([\d][\d\s]*)\s*in\s*\/\s*([\d][\d\s]*)\s*out\b/i);
        if (io) tokens = (parseInt(io[1].replace(/\s+/g, ''), 10) || 0) + (parseInt(io[2].replace(/\s+/g, ''), 10) || 0);
      }
    }
    if (!cacheRead && summary) {
      var cm = summary.match(/([\d][\d\s]*)\s*(?:cache-read|cache\b)/i);
      if (cm) cacheRead = parseInt(cm[1].replace(/\s+/g, ''), 10) || 0;
    }
    if (!seconds && !ms && summary) {
      var msm = summary.match(/([\d]+)\s*(?:ms|\u043c\u0441)\b/i);
      if (msm) ms = parseInt(msm[1], 10) || 0;
      else {
        var sm2 = summary.match(/\b(\d+)\s*(?:s|\u0441|\u0441\u0435\u043a)\b/i);
        if (sm2) seconds = parseInt(sm2[1], 10) || 0;
      }
    }
    if (!usd && summary) {
      var um = summary.match(/\$(\d+(?:\.\d+)?)/);
      if (um) usd = parseFloat(um[1]) || 0;
    }
    if (!model && summary) {
      var mm = summary.match(/\(([a-z0-9_.:/-]+(?:\/[a-z0-9_.:-]+)?)(?:,| |\))/i);
      if (mm && !/^(?:why|id|pass|fail)$/i.test(mm[1])) model = mm[1];
    }

    var stageLbl = '';
    var stageCls = '';
    if (isReturn) { stageLbl = tr('v3.kp.pr.evReturn', 'return'); stageCls = 'ret'; }
    else if (kind === 'attempt' || /\battempt\b/i.test(summary)) { stageLbl = tr('v3.kp.pr.evAttempt', 'attempt'); stageCls = 'tok'; }
    else if (kind === 'close' || /stage close|accepted|\u043f\u0440\u0438\u043d\u044f\u0442/i.test(summary)) { stageLbl = tr('v3.kp.pr.evClose', 'closed'); stageCls = 'ok'; }
    else if (kind === 'approval' || /approv|\u0441\u043e\u0433\u043b\u0430\u0441/i.test(summary)) { stageLbl = tr('v3.kp.pr.evApproval', 'approval'); stageCls = 'ok'; }
    else if (ev && ev.stage) { stageLbl = str(ev.stage); }

    return {
      node: node,
      date: date,
      time: time,
      stageLbl: stageLbl,
      stageCls: stageCls,
      model: model,
      tokens: tokens,
      cacheRead: cacheRead,
      seconds: seconds,
      ms: ms,
      usd: usd,
      summary: summary
    };
  }

  function renderCardFilesBlock(card, compact) {
    if (!card || !card.code || !MODEL || !Array.isArray(MODEL.prodItems)) return '';
    var code = normCode(card.code);
    var files = MODEL.prodItems.filter(function (it) { return it && normCode(it.code) === code; });
    if (!files.length) return '';
    var chips = files.map(function (it) {
      var km = kindMeta(it.kind);
      var rawPath = str(it.path || '');
      var baseName = rawPath ? rawPath.split('/').pop() : str(it.title || it.id);
      var icon = (km && km.badge) ? km.badge : 'FILE';
      return '<button type="button" class="v3kp-file-chip" data-prod-art="' + esc(it.id) + '" title="' + esc(rawPath || it.title) + '">'
        + '<span class="v3kp-file-ico" style="background:' + esc(km.bg || '#e8e0cf') + ';color:' + esc(km.fg || '#52493b') + '">' + esc(icon) + '</span>'
        + '<span class="v3kp-file-name">' + esc(baseName) + '</span>'
        + '</button>';
    }).join('');
    var titleTxt = tr('v3.kp.pr.cardFilesTitle', 'Card files (project/cards/{code}/): {n}', { code: code, n: files.length });
    if (compact) {
      return '<div class="v3kp-card-files"><div class="v3kp-card-files-h">' + esc(titleTxt) + '</div><div class="v3kp-card-files-list">' + chips + '</div></div>';
    }
    return '<div class="v3kp-dsec v3kp-card-files-sec"><h4>' + esc(titleTxt) + '</h4><div class="v3kp-card-files-list">' + chips + '</div></div>';
  }

  function renderStreamExpandedBody(card, crPct, appr) {
    var sm = statusMeta(card.status);
    var trace = asArr(card.routeTrace);
    if (!trace.length && asArr(card.historyLines).length) {
      trace = parseHistoryTrace(card.historyLines).trace;
    }
    var firstEv = trace.length ? trace[0] : null;
    var startDate = dayOf(card.created) || (firstEv && firstEv.date) || dayOf(card.modified) || '\u2014';
    var initNode = (firstEv && firstEv.node) || 'Intent';
    var parentChips = [];
    if (card.fromCard) {
      parentChips.push('<button type="button" class="v3kp-pill link click" data-kb-open="' + esc(card.fromCard) + '">\u2190 ' + esc(card.fromCard) + '</button>');
    }
    var wfPills = renderWorksForPills(card, true);
    if (wfPills) parentChips.push(wfPills);
    if (card.wave) parentChips.push('<span class="v3kp-pill wave">' + esc(card.wave) + '</span>');

    var startHtml = '<div class="v3kp-pp-sec">'
      + '<div class="v3kp-pp-sech"><span>' + esc(tr('v3.kp.pr.secStart', 'Started from')) + '</span><span>' + esc(card.epic || '') + '</span></div>'
      + '<div class="v3kp-pp-start">'
        + '<span><span class="k">' + esc(tr('v3.kp.pr.startDate', 'Started')) + ':</span><b>' + esc(startDate) + '</b></span>'
        + '<span><span class="k">' + esc(tr('v3.kp.pr.startNode', 'Initiator')) + ':</span><b>' + esc(initNode) + '</b></span>'
        + '<span><span class="k">' + esc(tr('v3.kp.kb.thRoute', 'Route')) + ':</span><b>' + esc(routeLabel(card.route) || tr('v3.kp.modal.routeStandard', 'standard')) + '</b></span>'
        + (parentChips.length ? '<span><span class="k">' + esc(tr('v3.kp.pr.startParent', 'Parent / Goal')) + ':</span>' + parentChips.join(' ') + '</span>' : '')
      + '</div>'
      + '</div>';

    var timelineRows = '';
    if (trace.length) {
      timelineRows = '<ul class="v3kp-pp-evlist">' + trace.map(function (ev) {
        var p = parseEventTelemetry(ev);
        var lc = NODE_COLORS[slug(p.node)] || '#8a7f6c';
        var tags = [];
        if (p.stageLbl) tags.push('<span class="v3kp-pp-ev-tag ' + p.stageCls + '">' + esc(p.stageLbl) + '</span>');
        if (p.model) tags.push('<span class="v3kp-pp-ev-tag">' + esc(p.model) + '</span>');
        if (p.tokens > 0) tags.push('<span class="v3kp-pp-ev-tag tok">' + esc(fmtTokCompact(p.tokens)) + ' tok</span>');
        if (p.cacheRead > 0) tags.push('<span class="v3kp-pp-ev-tag">' + esc(tr('v3.kp.pr.cache', 'CACHE')) + ' ' + esc(fmtTokCompact(p.cacheRead)) + '</span>');
        if (p.seconds > 0) tags.push('<span class="v3kp-pp-ev-tag">' + esc(fmtDurShort(p.seconds)) + '</span>');
        else if (p.ms > 0) tags.push('<span class="v3kp-pp-ev-tag">' + esc(p.ms + 'ms') + '</span>');
        if (p.usd > 0) tags.push('<span class="v3kp-pp-ev-tag">' + esc(fmtUsd(p.usd)) + '</span>');
        return '<li class="v3kp-pp-ev" style="--lc:' + lc + '">'
          + '<div class="v3kp-pp-ev-top">'
            + '<span class="v3kp-pp-ev-node">' + esc(p.node) + '</span>'
            + (p.date ? '<span>' + esc(p.date + (p.time ? ' ' + p.time : '')) + '</span>' : '')
            + tags.join('')
          + '</div>'
          + (p.summary ? '<div class="v3kp-pp-ev-body">' + esc(p.summary) + '</div>' : '')
          + '</li>';
      }).join('') + '</ul>';
    } else if (asArr(card.historyLines).length) {
      timelineRows = '<ul class="v3kp-pp-evlist">' + card.historyLines.map(function (ln) {
        return '<li class="v3kp-pp-ev" style="--lc:#8a7f6c"><div class="v3kp-pp-ev-body">' + esc(ln) + '</div></li>';
      }).join('') + '</ul>';
    } else {
      timelineRows = '<div class="muted" style="font-size:11.5px">' + esc(tr('v3.kp.pr.noEvents', 'No history events recorded in this card yet.')) + '</div>';
    }

    var timelineHtml = '<div class="v3kp-pp-sec">'
      + '<div class="v3kp-pp-sech"><span>' + esc(tr('v3.kp.pr.secTimeline', 'Path & history events')) + '</span><span>' + esc(tr('v3.kp.modal.historyEntries', '{n} entries', { n: trace.length || asArr(card.historyLines).length })) + '</span></div>'
      + timelineRows
      + '</div>';

    var outcomeText = card.resultPreview || (card.fiveFields && card.fiveFields.delivers) || card.delivers || '';
    var outcomeLabel = card.resultPreview ? tr('v3.kp.modal.result', 'Result') : tr('v3.kp.pr.outcomeDeliverable', 'Delivers');
    var outcomeHtml = '<div class="v3kp-pp-sec">'
      + '<div class="v3kp-pp-sech"><span>' + esc(tr('v3.kp.pr.secOutcome', 'Outcome & telemetry summary')) + '</span><span>' + esc(sm.label) + (card.completedAt ? ' \u00b7 ' + esc(dayOf(card.completedAt)) : '') + '</span></div>'
      + '<div class="v3kp-mini6">'
        + '<div class="v3kp-m6"><span>' + esc(tr('v3.kp.pr.mTokens', 'TOKENS')) + '</span><b>' + esc(card.tokens > 0 ? fmtTokCompact(card.tokens) : '\u2014') + '</b></div>'
        + '<div class="v3kp-m6"><span>' + esc(tr('v3.kp.pr.mCacheRead', 'CACHE-READ')) + '</span><b>' + (crPct != null ? crPct + '%' : '\u2014') + '</b></div>'
        + '<div class="v3kp-m6"><span>' + esc(tr('v3.kp.pr.mTime', 'TIME')) + '</span><b>' + esc(card.seconds > 0 ? fmtDurShort(card.seconds) : '\u2014') + '</b></div>'
        + '<div class="v3kp-m6"><span>' + esc(tr('v3.kp.pr.mAttempts', 'ATTEMPTS')) + '</span><b>' + fmt(card.attempts) + (card.returns > 0 ? ' / \u21ba' + fmt(card.returns) : '') + '</b></div>'
        + '<div class="v3kp-m6"><span>' + esc(card.estUsd > 0 ? tr('v3.kp.pr.mUsd', 'USD (EST.)') : tr('v3.kp.pr.mOutput', 'OUTPUT')) + '</span><b>' + esc(card.estUsd > 0 ? fmtUsd(card.estUsd) : (card.outTokens > 0 ? fmtTokCompact(card.outTokens) : '\u2014')) + '</b></div>'
        + '<div class="v3kp-m6"><span>' + esc(tr('v3.kp.pr.mApproval', 'APPROVAL')) + '</span><b>' + esc(appr) + '</b></div>'
      + '</div>'
      + (outcomeText ? '<div class="v3kp-pp-res"><b>' + esc(outcomeLabel) + ':</b> ' + esc(trunc(outcomeText, 480)) + '</div>' : '')
      + renderCardFilesBlock(card, true)
      + '</div>';

    return flow9Html(card)
      + startHtml
      + timelineHtml
      + outcomeHtml
      + '<div class="v3kp-pp-actions">'
        + '<button type="button" class="v3kp-act" data-kb-open="' + esc(card.code) + '">' + esc(tr('v3.kp.kb.openCard', 'Open Card')) + '</button>'
        + '<button type="button" class="v3kp-act primary" data-prod-life="' + esc(card.code) + '">' + esc(tr('v3.kp.kb.lifePath', 'Life Path')) + '</button>'
      + '</div>';
  }

  function renderStreamPill(card, maxTok) {
    var sm = statusMeta(card.status);
    var open = PR.expandedCode === card.code;
    var selected = PR.selectedCode === card.code;
    var chain = ppNodeChain(card);
    var trace = asArr(card.routeTrace);
    var evCount = trace.length;
    var crPct = card.tokens > 0 && card.cacheRead > 0 ? Math.min(100, Math.round((card.cacheRead / card.tokens) * 100)) : null;
    var barPct = card.tokens > 0 ? Math.max(4, Math.min(100, Math.round((card.tokens / maxTok) * 100))) : 0;
    var cacheBar = crPct != null ? Math.min(barPct, Math.round((barPct * crPct) / 100)) : 0;
    var engChips = asArr(card.engines).slice(0, 3).map(function (en) {
      var ek = str(en).toLowerCase().replace(/^claude-code$/, 'claude').replace(/^antigravity$/, 'gemini');
      return '<span class="v3kp-pp-eng" style="--ec:' + (ENG_COLORS[ek] || '#30485c') + '">\u2699 ' + esc(ek) + '</span>';
    }).join('');
    var appr = approvalLabel(card);
    var apprOk = /accepted|approved|yes|ok/i.test(appr);
    var meta = [
      esc(tr('v3.kp.pr.approval', 'Approval')) + ': ' + (apprOk ? '<span class="ok">\u2713 ' + esc(appr) + '</span>' : esc(appr)),
      card.model ? esc(tr('v3.kp.pr.models', 'Models')) + ': <b>' + esc(card.model) + '</b>' : '',
      esc(tr('v3.kp.pr.events', 'Events')) + ': <b>' + fmt(evCount) + '</b>',
      card.returns > 0 ? '<span class="bad">' + esc(tr('v3.kp.pr.returns', 'Returns')) + ': ' + fmt(card.returns) + '</span>' : ''
    ].filter(Boolean).join(' &nbsp;\u00b7&nbsp; ');
    var subLine = [card.epic || '', dayOf(card.created || card.modified) || ''].filter(Boolean).join(' \u00b7 ');
    var badgesHtml = '';
    if (card.status === 'done') badgesHtml += '<span style="color:#315939">\u2713 hash</span>';
    if (card.returns > 0) badgesHtml += '<span style="color:#8f322a">\u21ba ' + fmt(card.returns) + '</span>';

    var cardContourLbl = routeLabel(card);
    return '<li class="v3kp-pp' + (open ? ' is-open' : '') + (selected ? ' is-selected' : '') + '" data-prod-pill="' + esc(card.code) + '" style="--sc:' + sm.color + '">'
      + '<div class="v3kp-pp-head" data-prod-toggle="' + esc(card.code) + '" tabindex="0" role="button" aria-expanded="' + (open ? 'true' : 'false') + '">'
        + '<div class="v3kp-pp-id">'
          + '<div class="v3kp-pp-top">'
            + '<span class="v3kp-pp-code">' + esc(card.code) + '</span>'
            + '<span class="v3kp-pp-st">' + esc(sm.label) + '</span>'
            + (cardContourLbl ? '<span class="v3kp-pp-rt">' + esc(cardContourLbl) + '</span>' : '')
            + engChips
          + '</div>'
          + '<div class="v3kp-pp-title">' + esc(card.title) + '</div>'
          + (subLine ? '<div class="v3kp-pp-sub">' + esc(subLine) + '</div>' : '')
        + '</div>'
        + '<div class="v3kp-pp-flow">' + chain.html + renderCompactMarkersHtml(card, 'production') + '<div class="v3kp-pp-meta">' + meta + '</div></div>'
        + '<div class="v3kp-pp-stats">'
          + '<div class="v3kp-hp">'
            + '<div class="v3kp-hc"><span class="l">' + esc(tr('v3.kp.pr.tokens', 'TOKENS')) + '</span><strong class="' + (card.tokens > 0 ? '' : 'mut') + '">' + (card.tokens > 0 ? esc(fmtTokCompact(card.tokens)) : '\u2014') + '</strong><small>' + esc(card.attempts > 0 ? tr('v3.kp.pr.entries', '{n} entries', { n: fmt(card.attempts) }) : tr('v3.kp.pr.noSpend', 'spend not recorded')) + '</small></div>'
            + '<div class="v3kp-hc r"><span class="l">' + esc(tr('v3.kp.pr.runTime', 'RUN TIME')) + '</span><strong class="dur' + (card.seconds > 0 ? '' : ' mut') + '">' + esc(card.seconds > 0 ? fmtDurShort(card.seconds) : '\u2014') + '</strong><small>' + esc(card.seconds > 0 ? tr('v3.kp.pr.fromHistory', 'from history') : tr('v3.kp.pr.noTime', 'time not recorded')) + '</small></div>'
          + '</div>'
          + '<div class="v3kp-bar"><i style="width:' + barPct + '%"></i>' + (cacheBar > 0 ? '<em style="width:' + cacheBar + '%"></em>' : '') + '</div>'
          + '<div class="v3kp-mg">'
            + '<div class="v3kp-mb" title="' + esc(tr('v3.kp.pr.cacheTip', 'Share of input tokens served from prompt cache')) + '"><b>' + (crPct != null ? crPct + '%' : '\u2014') + '</b><span>' + esc(tr('v3.kp.pr.cache', 'CACHE')) + '</span></div>'
            + '<div class="v3kp-mb" title="' + esc(tr('v3.kp.pr.outTip', 'Output (completion) tokens generated')) + '"><b>' + (card.outTokens > 0 ? esc(fmtTokCompact(card.outTokens)) : '\u2014') + '</b><span>' + esc(tr('v3.kp.pr.out', 'OUT')) + '</span></div>'
            + '<div class="v3kp-mb" title="' + esc(tr('v3.kp.pr.evAttTip', 'Recorded history events / execution attempts')) + '"><b>' + esc(evCount + '/' + (card.attempts > 0 ? card.attempts : '\u2014')) + '</b><span>' + esc(tr('v3.kp.pr.evAtt', 'EV/ATT')) + '</span></div>'
            + '<div class="v3kp-mb" title="' + esc(tr('v3.kp.pr.nodesTip', 'Distinct protocol nodes in this card chain')) + '"><b>' + esc(tr('v3.kp.pr.nodesUnit', '{n} nod.', { n: chain.count })) + '</b><span>' + esc(tr('v3.kp.pr.nodes', 'NODES')) + '</span></div>'
          + '</div>'
          + '<div class="v3kp-pp-foot">'
            + '<span class="v3kp-pp-badges">' + badgesHtml + '</span>'
            + '<button type="button" class="v3kp-chev" data-prod-toggle="' + esc(card.code) + '" aria-expanded="' + (open ? 'true' : 'false') + '">' + esc(open ? tr('v3.kp.pr.collapsePath', 'Collapse path') + ' \u25b4' : tr('v3.kp.pr.expandPath', 'Expand path') + ' \u25be') + '</button>'
          + '</div>'
        + '</div>'
      + '</div>'
      + '<div class="v3kp-pp-body">'
        + (open ? renderStreamExpandedBody(card, crPct, appr) : '')
      + '</div>'
      + '</li>';
  }

  function renderChainsHtml() {
    var chains = MODEL.chains.map(function (ch) {
      var rawCards = asArr(ch.cards);
      var resolved = rawCards.map(function (it) {
        if (typeof it === 'string') return MODEL.cardsByCode[it] || MODEL.cardsByCode[normCode(it)];
        return it;
      }).filter(Boolean);
      return Object.assign({}, ch, { cards: resolved });
    });
    var goalBlocks = asArr(MODEL.productGoals).map(function (g) {
      var gid = str(g.id || g.cardId || g.label || '');
      var descCodes = uniqList(asArr(g.descendants).concat(asArr(g.children), asArr(g.cards)));
      var kids = descCodes.map(function (code) { return MODEL.cardsByCode[code]; }).filter(Boolean);
      var done = kids.filter(function (c) { return c.status === 'done'; }).length;
      return {
        rootCode: g.cardId ? normCode(g.cardId) : gid,
        isGoalTree: true,
        title: tr('v3.kp.pr.goalTreePrefix', 'Product goal (#goal)') + ' \u00b7 ' + (g.name || g.title || gid),
        totalCards: Math.max(num(g.total), kids.length),
        doneCards: Math.max(num(g.done), done),
        activeCards: Math.max(0, Math.max(num(g.total), kids.length) - Math.max(num(g.done), done)),
        returnCount: kids.reduce(function (s, c) { return s + c.returns; }, 0),
        cards: kids
      };
    });
    var parentTrees = MODEL.cards.filter(function (c) { return c.children.length > 0 && !c.fromCard; })
      .sort(function (a, b) { return b.children.length - a.children.length; });
    var parentBlocks = parentTrees.map(function (rootCard) {
      var kids = rootCard.children.map(function (code) { return MODEL.cardsByCode[code]; }).filter(Boolean);
      var all = [rootCard].concat(kids);
      var done = all.filter(function (c) { return c.status === 'done'; }).length;
      return {
        rootCode: rootCard.code,
        title: tr('v3.kp.pr.chainTreePrefix', 'from-card tree') + ' \u00b7 ' + rootCard.title,
        totalCards: all.length,
        doneCards: done,
        activeCards: all.length - done,
        returnCount: all.reduce(function (s, c) { return s + c.returns; }, 0),
        cards: kids
      };
    });

    var seenRoot = {};
    var combined = [];
    goalBlocks.concat(parentBlocks, chains).forEach(function (blk) {
      if (!blk || !blk.rootCode) return;
      if (seenRoot[blk.rootCode]) return;
      seenRoot[blk.rootCode] = true;
      combined.push(blk);
    });
    chains = combined;

    var orphanCards = asArr(MODEL.orphans).map(function (code) { return MODEL.cardsByCode[code]; }).filter(Boolean);
    if (orphanCards.length) {
      var oDone = orphanCards.filter(function (c) { return c.status === 'done'; }).length;
      chains.push({
        rootCode: 'orphans',
        isOrphanGroup: true,
        title: tr('v3.kp.pr.orphansChainTitle', 'Orphan cards (no #goal)'),
        totalCards: orphanCards.length,
        doneCards: oDone,
        activeCards: orphanCards.length - oDone,
        returnCount: orphanCards.reduce(function (s, c) { return s + c.returns; }, 0),
        cards: orphanCards.slice(0, 40)
      });
    }

    if (!chains.length) {
      var groups = {};
      MODEL.cards.forEach(function (c) {
        var g = c.wave || c.epic || tr('v3.kp.pr.standalone', 'Standalone');
        (groups[g] = groups[g] || []).push(c);
      });
      var keys = Object.keys(groups).sort().slice(0, 14);
      chains = keys.map(function (k) {
        var list = groups[k];
        var done = list.filter(function (c) { return c.status === 'done'; }).length;
        var active = list.length - done;
        var rets = list.reduce(function (s, c) { return s + c.returns; }, 0);
        return { rootCode: k, title: k, totalCards: list.length, doneCards: done, activeCards: active, returnCount: rets, cards: list.slice(0, 20) };
      });
    }

    var qChain = PR.q.trim().toLowerCase();
    var cardMatchesChainFilters = function (c) {
      if (!c) return false;
      if (PR.status === 'active' && !isWorkingStatus(c.status)) return false;
      else if (PR.status === 'returns' && c.returns <= 0) return false;
      else if (PR.status && PR.status !== 'active' && PR.status !== 'returns' && c.status !== PR.status) return false;
      if (PR.wave && c.wave !== PR.wave) return false;
      if (PR.goal && !cardMatchesGoal(c, PR.goal)) return false;
      if (PR.orphanOnly && !c.isOrphan) return false;
      if (qChain) {
        var hay = (c.code + ' ' + c.title + ' ' + c.epic + ' ' + c.wave + ' ' + c.route + ' ' + c.assignee).toLowerCase();
        if (hay.indexOf(qChain) < 0) return false;
      }
      return true;
    };

    var hasChainFilter = !!(PR.status || PR.wave || PR.goal || PR.orphanOnly || qChain);
    if (hasChainFilter) {
      chains = chains.filter(function (ch) {
        var rootCard = ch.rootCode && MODEL.cardsByCode[ch.rootCode];
        if (rootCard && cardMatchesChainFilters(rootCard)) return true;
        if (qChain && (str(ch.rootCode) + ' ' + str(ch.title)).toLowerCase().indexOf(qChain) >= 0) return true;
        return asArr(ch.cards).some(cardMatchesChainFilters);
      });
    }

    if (!chains.length) {
      return '<div class="v3kp-empty">' + esc(tr('v3.kp.pr.emptyChains', 'No chains match selected filters')) + '</div>';
    }

    var renderChainNode = function (c, depth, visited) {
      if (!c || !c.code || visited[c.code] || depth > 5) return '';
      visited[c.code] = true;
      var sm = statusMeta(c.status);
      var subKids = asArr(c.children).map(function (code) { return MODEL.cardsByCode[code]; }).filter(Boolean);
      var subHtml = (subKids.length && depth < 5)
        ? '<ul class="v3kp-tree v3kp-tree-sub" style="margin-left:' + (14 + depth * 2) + 'px">'
          + subKids.map(function (sc) { return renderChainNode(sc, depth + 1, visited); }).join('')
          + '</ul>'
        : '';
      return '<li><button type="button" class="v3kp-tnode" data-prod-life="' + esc(c.code) + '">'
        + '<span class="v3kp-pp-code">' + esc(c.code) + '</span>'
        + '<span>' + esc(trunc(c.title, 70)) + '</span>'
        + '<span class="v3kp-pill" style="color:' + sm.color + ';border-color:' + sm.color + '">' + esc(sm.label) + '</span>'
        + (subKids.length ? '<span class="v3kp-pill ok">\u2192 ' + subKids.length + '</span>' : '')
        + '</button>' + subHtml + '</li>';
    };

    return '<div class="v3kp-stack">' + chains.map(function (ch, idx) {
      var list = asArr(ch.cards);
      var rootIsCard = !!(ch.rootCode && MODEL.cardsByCode[ch.rootCode]);
      var visited = {};
      return '<details class="v3kp-chain-box"' + (idx < 3 ? ' open' : '') + '>'
        + '<summary>'
        + (ch.isGoalTree ? '<span class="v3kp-pill goal">#goal</span>' : (ch.isOrphanGroup ? '<span class="v3kp-pill bad">' + esc(tr('v3.kp.kb.orphanBadge', 'orphan')) + '</span>' : ''))
        + '<span class="v3kp-pp-code">' + esc(ch.rootCode || ch.title) + '</span>'
        + '<span>' + esc(ch.title || ch.rootCode) + '</span>'
        + '<span class="badge green">' + fmt(ch.doneCards) + '/' + fmt(ch.totalCards) + '</span>'
        + (ch.activeCards ? '<span class="badge amber">' + esc(tr('v3.kp.pr.activeCount', 'active: {n}', { n: fmt(ch.activeCards) })) + '</span>' : '')
        + (ch.returnCount ? '<span class="v3kp-pill human">\u21ba ' + fmt(ch.returnCount) + '</span>' : '')
        + (rootIsCard ? '<button type="button" class="v3kp-art-life" data-prod-life="' + esc(ch.rootCode) + '">' + esc(tr('v3.kp.kb.lifePath', 'Life Path')) + ' \u2192</button>' : '')
        + '</summary>'
        + (list.length ? '<ul class="v3kp-tree">' + list.map(function (c) {
          return renderChainNode(c, 0, visited);
        }).join('') + '</ul>' : '<div class="muted" style="font-size:11.5px;margin-top:6px">' + esc(tr('v3.kp.pr.chainEmpty', 'Root chain with no expanded child cards (open root Life Path).')) + '</div>')
        + '</details>';
    }).join('') + '</div>';
  }

  function renderTelemetryStrip() {
    var tools = MODEL.tools ? Object.keys(MODEL.tools).map(function (k) { return [k, num(MODEL.tools[k])]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 6) : [];
    var guards = MODEL.guards ? Object.keys(MODEL.guards).map(function (k) { return [k, num(MODEL.guards[k])]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 5) : [];
    if (!tools.length && !guards.length) return '';
    var maxT = (tools[0] && tools[0][1]) || 1;
    var maxG = (guards[0] && guards[0][1]) || 1;
    var barRows = function (arr, max, color) {
      return '<div class="v3kp-mini-bars">' + arr.map(function (p) {
        return '<div><div class="v3kp-btop"><span>' + esc(p[0]) + '</span><b class="mono">' + fmt(p[1]) + '</b></div>'
          + '<div class="v3kp-btrk"><div class="v3kp-bfil" style="width:' + Math.round(p[1] / max * 100) + '%;background:' + color + '"></div></div></div>';
      }).join('') + '</div>';
    };
    return '<div class="grid-2">'
      + (tools.length ? '<div class="panel"><div class="panel-head"><h2>' + esc(tr('v3.kp.pr.toolsTitle', 'Workshop Tools (tool-usage.log)')) + '</h2><span class="badge amber">' + fmt(MODEL.toolTotal) + '</span></div>' + barRows(tools, maxT, '#c27d28') + '</div>' : '')
      + (guards.length ? '<div class="panel"><div class="panel-head"><h2>' + esc(tr('v3.kp.pr.guardsTitle', 'Quality Guards (guard-events)')) + '</h2><span class="badge blue">' + fmt(MODEL.guardTotal) + '</span></div>' + barRows(guards, maxG, '#b85c2d') + '</div>' : '')
      + '</div>';
  }

  function renderProduction(container) {
    var rootEl = container || (typeof document !== 'undefined' && document.getElementById(PROD_VIEW_ID));
    if (!rootEl || !MODEL) return;

    var activeEl = typeof document !== 'undefined' ? document.activeElement : null;
    var wasSearch = activeEl && activeEl.id === 'v3kp-pr-search';
    var selStart = wasSearch ? activeEl.selectionStart : null;
    var selEnd = wasSearch ? activeEl.selectionEnd : null;

    var ps = MODEL.prodSummary;
    var donePct = ps.total ? Math.round((ps.done / ps.total) * 100) : 0;
    var workTip = tr('v3.kp.status.inProgress', 'In Progress') + ': ' + fmt(ps.inProgressOnly || 0)
      + ' \u00b7 ' + tr('v3.kp.status.review', 'Review') + ': ' + fmt(ps.reviewOnly || 0)
      + ' \u00b7 ' + tr('v3.kp.status.todo', 'Assigned') + ': ' + fmt(ps.assignedOnly || 0)
      + ' \u00b7 ' + tr('v3.kp.status.backlog', 'Backlog') + ': ' + fmt(ps.backlog || 0);

    var kpis = ''
      + '<div class="v3kp-kpi hero"><div class="kl">' + esc(tr('v3.kp.pr.kpiTotal', 'Launched / Total')) + '</div><div class="kv">' + fmt(ps.total) + '</div><div class="ks">' + esc(tr('v3.kp.pr.kpiTotalSub', '{pct}% completed', { pct: donePct })) + '</div></div>'
      + '<div class="v3kp-kpi green"><div class="kl">' + esc(tr('v3.kp.pr.kpiDone', 'Done / Accepted')) + '</div><div class="kv">' + fmt(ps.done) + '</div><div class="ks">' + esc(tr('v3.kp.pr.kpiDoneSub', 'artifacts: {done}/{total}', { done: fmt(ps.itemsDone), total: fmt(ps.itemsTotal) })) + '</div></div>'
      + '<div class="v3kp-kpi rust" title="' + esc(workTip) + '"><div class="kl">' + esc(tr('v3.kp.pr.kpiInProgressNow', 'In Progress Now')) + '</div><div class="kv">' + fmt(ps.workingNow) + '</div><div class="ks">' + esc(tr('v3.kp.pr.kpiInProgressNowSub', 'Backlog: {n}', { n: fmt(ps.backlog) })) + '</div></div>'
      + '<div class="v3kp-kpi blue"><div class="kl">' + esc(tr('v3.kp.pr.kpiAssets', 'Production Files')) + '</div><div class="kv">' + fmt(ps.assetsCount) + '</div><div class="ks">' + esc(tr('v3.kp.pr.kpiAssetsSub', 'with previews & labels')) + '</div></div>'
      + '<div class="v3kp-kpi gold"><div class="kl">' + esc(tr('v3.kp.pr.kpiFirstTry', '1st Try')) + '</div><div class="kv">' + fmt(ps.firstTryPct) + '%</div><div class="ks">' + esc(tr('v3.kp.pr.kpiFirstTrySub', 'Plumb pass: {pct}%', { pct: fmt(ps.plumbPassPct) })) + '</div></div>'
      + '<div class="v3kp-kpi"><div class="kl">' + esc(tr('v3.kp.pr.kpiTokens', 'Tokens / Returns')) + '</div><div class="kv">' + esc(fmtTok(ps.totalTokens)) + '</div><div class="ks">' + esc(tr('v3.kp.pr.kpiTokensSub', '{att} attempts \u00b7 returns: {ret}', { att: fmt(ps.totalAttempts), ret: fmt(ps.totalReturns) })) + '</div></div>';

    var segTotal = ps.total || 1;
    var segHtml = '<div class="v3kp-seg">'
      + '<span style="width:' + (ps.done / segTotal * 100) + '%;background:#315939" title="' + esc(tr('v3.kp.status.done', 'Done') + ': ' + ps.done) + '"></span>'
      + '<span style="width:' + (ps.workingNow / segTotal * 100) + '%;background:#b85c2d" title="' + esc(tr('v3.kp.pr.kpiInProgressNow', 'In Progress Now') + ': ' + ps.workingNow) + '"></span>'
      + '<span style="width:' + (ps.backlog / segTotal * 100) + '%;background:#8a7f6c" title="' + esc(tr('v3.kp.status.backlog', 'Backlog') + ': ' + ps.backlog) + '"></span>'
      + '</div>';

    var kindCounts = {};
    MODEL.prodItems.forEach(function (it) { kindCounts[it.kind] = (kindCounts[it.kind] || 0) + 1; });
    var kindKeys = Object.keys(kindCounts).sort();

    var modeToggle = '<div class="v3kp-modes" role="tablist" aria-label="' + esc(tr('v3.kp.pr.modeAria', 'Production view')) + '">'
      + '<button type="button" class="v3kp-mode' + (PR.mode === 'flow' ? ' on' : '') + '" data-prod-mode="flow">' + esc(tr('v3.kp.pr.modeFlow', 'Flow (Processes)')) + '</button>'
      + '<button type="button" class="v3kp-mode' + (PR.mode === 'visual' ? ' on' : '') + '" data-prod-mode="visual">' + esc(tr('v3.kp.pr.modeVisual', 'Assets (Visual)')) + '</button>'
      + '<button type="button" class="v3kp-mode' + (PR.mode === 'chains' ? ' on' : '') + '" data-prod-mode="chains">' + esc(tr('v3.kp.pr.modeChains', 'Chains')) + '</button>'
      + '</div>';

    var qfWorkingCnt = 0, qfBacklogCnt = 0, qfDoneCnt = 0;
    MODEL.prodStream.forEach(function (c) {
      if (isWorkingStatus(c.status)) qfWorkingCnt++;
      else if (c.status === 'backlog') qfBacklogCnt++;
      else if (c.status === 'done') qfDoneCnt++;
    });
    var qfTotalCnt = MODEL.prodStream.length;
    var quickFiltersHtml = (PR.mode === 'flow' || PR.mode === 'stream')
      ? '<div class="v3kp-qf-bar" role="group" aria-label="' + esc(tr('v3.kp.pr.qfAria', 'Production situation filter')) + '">'
        + '<button type="button" class="v3kp-chip warm' + (PR.quickFilter === 'working' ? ' on' : '') + '" data-prod-qf="working">' + esc(tr('v3.kp.pr.qfWorking', 'In work now')) + '<span class="n">' + fmt(qfWorkingCnt) + '</span></button>'
        + '<button type="button" class="v3kp-chip' + (PR.quickFilter === 'backlog' ? ' on' : '') + '" data-prod-qf="backlog">' + esc(tr('v3.kp.pr.qfBacklog', 'Backlog')) + '<span class="n">' + fmt(qfBacklogCnt) + '</span></button>'
        + '<button type="button" class="v3kp-chip' + (PR.quickFilter === 'done' ? ' on' : '') + '" data-prod-qf="done">' + esc(tr('v3.kp.pr.qfDone', 'Completed')) + '<span class="n">' + fmt(qfDoneCnt) + '</span></button>'
        + '<button type="button" class="v3kp-chip' + (PR.quickFilter === 'all' ? ' on' : '') + '" data-prod-qf="all">' + esc(tr('v3.kp.pr.qfAll', 'All')) + '<span class="n">' + fmt(qfTotalCnt) + '</span></button>'
        + '</div>'
      : '';

    var sortSelectHtml = (PR.mode === 'flow' || PR.mode === 'stream')
      ? '<select class="v3kp-select" id="v3kp-pr-sort" aria-label="' + esc(tr('v3.kp.pr.sortAria', 'Sort flow')) + '">'
        + '<option value="situation"' + (PR.sort === 'situation' ? ' selected' : '') + '>' + esc(tr('v3.kp.pr.sortSituation', 'By situation (active + newest)')) + '</option>'
        + '<option value="newest"' + (PR.sort === 'newest' ? ' selected' : '') + '>' + esc(tr('v3.kp.pr.sortNewest', 'By newest (number \u2193)')) + '</option>'
        + '<option value="tokens"' + (PR.sort === 'tokens' ? ' selected' : '') + '>' + esc(tr('v3.kp.pr.sortTokens', 'By spend (tokens \u2193)')) + '</option>'
        + '<option value="time"' + (PR.sort === 'time' ? ' selected' : '') + '>' + esc(tr('v3.kp.pr.sortTime', 'By time (Run \u2193)')) + '</option>'
        + '</select>'
      : '';

    var kindChips = PR.mode === 'visual'
      ? '<button type="button" class="v3kp-chip' + (!PR.kind ? ' on' : '') + '" data-prod-kind="">' + esc(tr('v3.kp.pr.allTypes', 'All types')) + '<span class="n">' + MODEL.prodItems.length + '</span></button>'
        + kindKeys.map(function (k) {
          return '<button type="button" class="v3kp-chip' + (PR.kind === k ? ' on warm' : '') + '" data-prod-kind="' + esc(k) + '">' + esc(kindMeta(k).label) + '<span class="n">' + kindCounts[k] + '</span></button>';
        }).join('')
      : '';

    var waveSet = {};
    MODEL.prodItems.forEach(function (i) { if (i.wave) waveSet[i.wave] = true; });
    MODEL.waves.forEach(function (w) { waveSet[w] = true; });

    var prOrphanCnt = (MODEL.orphans || []).length;
    var orphanChipHtml = prOrphanCnt > 0
      ? '<button type="button" class="v3kp-chip' + (PR.orphanOnly ? ' on' : '') + '" id="v3kp-pr-orphanonly">' + esc(tr('v3.kp.pr.noGoal', 'No goal')) + '<span class="n">' + fmt(prOrphanCnt) + '</span></button>'
      : '';

    var tagsRowHtml = (quickFiltersHtml || orphanChipHtml)
      ? '<div style="flex-basis:100%;display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding-top:8px;margin-top:2px;border-top:1px dashed rgba(36,32,25,0.12)">'
        + quickFiltersHtml
        + orphanChipHtml
        + '</div>'
      : '';

    var toolbar = '<div class="v3kp-toolbar">'
      + modeToggle
      + sortSelectHtml
      + '<select class="v3kp-select" id="v3kp-pr-status">'
        + '<option value="">' + esc(tr('v3.kp.pr.allStatuses', 'All statuses')) + '</option>'
        + '<option value="active"' + (PR.status === 'active' ? ' selected' : '') + '>' + esc(tr('v3.kp.status.inProgress', 'In Progress')) + '</option>'
        + '<option value="done"' + (PR.status === 'done' ? ' selected' : '') + '>' + esc(tr('v3.kp.status.done', 'Done')) + '</option>'
        + '<option value="backlog"' + (PR.status === 'backlog' ? ' selected' : '') + '>' + esc(tr('v3.kp.status.backlog', 'Backlog')) + '</option>'
        + '<option value="returns"' + (PR.status === 'returns' ? ' selected' : '') + '>' + esc(tr('v3.kp.pr.withReturns', 'With returns')) + '</option>'
      + '</select>'
      + '<select class="v3kp-select" id="v3kp-pr-wave"><option value="">' + esc(tr('v3.kp.kb.allWaves', 'All waves')) + '</option>'
        + Object.keys(waveSet).sort().map(function (w) { return '<option value="' + esc(w) + '"' + (PR.wave === w ? ' selected' : '') + '>' + esc(w) + '</option>'; }).join('')
      + '</select>'
      + ((MODEL.productGoals && MODEL.productGoals.length)
        ? '<select class="v3kp-select" id="v3kp-pr-goal"><option value="">' + esc(tr('v3.kp.kb.goalSelectAll', 'All product goals')) + '</option>'
          + MODEL.productGoals.map(function (g) {
            var gid = str(g.id || g.cardId || g.label || '');
            return '<option value="' + esc(gid) + '"' + (PR.goal === gid ? ' selected' : '') + '>' + esc(trunc(g.short || g.name || gid, 36)) + '</option>';
          }).join('') + '</select>'
        : '')
      + '<input type="search" class="v3kp-input" id="v3kp-pr-search" value="' + esc(PR.q) + '" placeholder="' + esc(tr('v3.kp.pr.searchPh', 'Search: file, card, wave, path...')) + '">'
      + '<span class="v3kp-spacer"></span>'
      + '<span class="v3kp-src-badge">' + esc(MODEL.sourceLabel) + '</span>'
      + tagsRowHtml
      + '</div>';

    var bodyHtml = '';
    if (PR.mode === 'flow' || PR.mode === 'stream') {
      var sList = prodSortStream(prodFilterStream(MODEL.prodStream));
      var shownS = sList.slice(0, PR.streamLimit);
      var remS = sList.length - shownS.length;
      var maxTok = 1;
      shownS.forEach(function (c) { if (c.tokens > maxTok) maxTok = c.tokens; });
      bodyHtml = (shownS.length
        ? '<ul class="v3kp-stream">' + shownS.map(function (c) { return renderStreamPill(c, maxTok); }).join('') + '</ul>'
        : '<div class="v3kp-empty">' + esc(tr('v3.kp.pr.emptyStream', 'No flow cards match selected filters')) + '</div>')
        + (remS > 0 ? '<button type="button" class="v3kp-more" data-prod-more="stream">' + esc(tr('v3.kp.pr.showMoreStream', 'Show {n} more flow cards ({rem} left)', { n: fmt(Math.min(remS, 25)), rem: fmt(remS) })) + '</button>' : '');
    } else if (PR.mode === 'visual') {
      var visList = prodFilterItems(MODEL.prodItems);
      var shownVis = visList.slice(0, PR.itemsLimit);
      var remVis = visList.length - shownVis.length;
      bodyHtml = (kindChips ? '<div class="v3kp-goals">' + kindChips + '</div>' : '')
        + (shownVis.length
          ? '<div class="v3kp-art-grid">' + shownVis.map(renderVisualArtifactCard).join('') + '</div>'
          : '<div class="v3kp-empty">' + esc(tr('v3.kp.pr.emptyAssets', 'No production artifacts match selected filters')) + '</div>')
        + (remVis > 0 ? '<button type="button" class="v3kp-more" data-prod-more="items">' + esc(tr('v3.kp.pr.showMoreAssets', 'Show more artifacts ({rem} left)', { rem: fmt(remVis) })) + '</button>' : '');
    } else {
      bodyHtml = renderChainsHtml();
    }

    rootEl.innerHTML = '<div class="v3kp-stack">'
      + '<div class="v3kp-kpis">' + kpis + '</div>'
      + segHtml
      + toolbar
      + bodyHtml
      + renderTelemetryStrip()
      + '</div>';

    if (wasSearch) {
      var inp = document.getElementById('v3kp-pr-search');
      if (inp) {
        inp.focus();
        try { if (selStart != null) inp.setSelectionRange(selStart, selEnd); } catch (_e) {}
      }
    }
  }

  // ---- MODALS / DRAWERS ----
  function ensureModalRoot() {
    var r = document.getElementById(MODAL_ROOT_ID);
    if (!r) {
      r = document.createElement('div');
      r.id = MODAL_ROOT_ID;
      document.body.appendChild(r);
    }
    return r;
  }

  function closeModal() {
    MODAL.type = '';
    MODAL.code = '';
    MODAL.artifactId = '';
    MODAL.history = [];
    var r = typeof document !== 'undefined' ? document.getElementById(MODAL_ROOT_ID) : null;
    if (r) r.innerHTML = '';
  }

  function resolveCardCode(cardIdOrCode) {
    if (!cardIdOrCode || !MODEL) return '';
    var key = normCode(cardIdOrCode);
    if (key && MODEL.cardsByCode[key]) return key;
    var raw = isObj(cardIdOrCode) ? str(cardIdOrCode.code || cardIdOrCode.id || '').trim() : str(cardIdOrCode).trim();
    if (/^\d+$/.test(raw) && MODEL.cardsByCode['card-' + raw]) return 'card-' + raw;
    if (raw) {
      var low = raw.toLowerCase();
      for (var i = 0; i < MODEL.cards.length; i++) {
        var c = MODEL.cards[i];
        if (str(c.id).toLowerCase() === low || str(c.code).toLowerCase() === low) return c.code;
      }
    }
    return key;
  }

  function openCardModal(code, pushHistory) {
    var key = resolveCardCode(code);
    if (!key || !MODEL || !MODEL.cardsByCode[key]) return false;
    if (pushHistory && MODAL.type === 'card' && MODAL.code && MODAL.code !== key) {
      MODAL.history.push(MODAL.code);
      if (MODAL.history.length > 15) MODAL.history.shift();
    } else if (!pushHistory) {
      MODAL.history = [];
    }
    MODAL.type = 'card';
    MODAL.code = key;
    MODAL.view = 'summary';
    MODAL.artifactId = '';
    renderModal();
    return true;
  }

  var CARD_FULL_CACHE = Object.create(null);

  function fetchCardFullText(code) {
    var key = normCode(code);
    if (!key) return;
    var cur = CARD_FULL_CACHE[key];
    if (cur && (cur.status === 'loading' || cur.status === 'ready')) return;
    CARD_FULL_CACHE[key] = { status: 'loading', file: '', markdown: '', error: '' };
    if (typeof root.fetch !== 'function') {
      CARD_FULL_CACHE[key] = { status: 'error', file: '', markdown: '', error: 'fetch unavailable' };
      return;
    }
    root.fetch('/api/card?id=' + encodeURIComponent(key))
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        if (!res.ok || !res.data || !res.data.ok) {
          CARD_FULL_CACHE[key] = { status: 'error', file: '', markdown: '', error: (res.data && res.data.error) || 'not found' };
        } else {
          CARD_FULL_CACHE[key] = { status: 'ready', file: res.data.file || '', markdown: res.data.markdown || '', error: '' };
        }
        if (MODAL.type === 'card' && MODAL.code === key && MODAL.view === 'full') renderModal();
      })
      .catch(function (err) {
        CARD_FULL_CACHE[key] = { status: 'error', file: '', markdown: '', error: String((err && err.message) || err) };
        if (MODAL.type === 'card' && MODAL.code === key && MODAL.view === 'full') renderModal();
      });
  }

  function renderCardMarkdownHtml(md) {
    var text = String(md || '').replace(/\r\n/g, '\n');
    // Strip YAML frontmatter for clean reading (metadata is already in modal header/passport)
    var body = text.replace(/^---\n[\s\S]*?\n---\n?/, '').trim();
    var lines = body.split('\n');
    var out = [];
    var inList = false;
    var inCode = false;
    var codeBuf = [];
    var fmtInline = function (s) {
      return esc(s)
        .replace(/`([^`]+)`/g, '<code style="background:#efe7d7;padding:1px 4px;border-radius:4px;font-size:11.5px;">$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    };
    for (var i = 0; i < lines.length; i += 1) {
      var ln = lines[i];
      if (/^```/.test(ln.trim())) {
        if (!inCode) {
          if (inList) { out.push('</ul>'); inList = false; }
          inCode = true;
          codeBuf = [];
        } else {
          out.push('<pre style="background:#f3ecdc;border:1px solid #d8ccb5;border-radius:8px;padding:8px 10px;overflow:auto;font-size:11.5px;margin:4px 0;"><code>' + esc(codeBuf.join('\n')) + '</code></pre>');
          inCode = false;
        }
        continue;
      }
      if (inCode) { codeBuf.push(ln); continue; }
      var trimmed = ln.trim();
      if (!trimmed) {
        if (inList) { out.push('</ul>'); inList = false; }
        continue;
      }
      var hm = trimmed.match(/^(#{1,4})\s+(.*)$/);
      if (hm) {
        if (inList) { out.push('</ul>'); inList = false; }
        var lvl = hm[1].length;
        var fs = lvl === 1 ? '15px' : (lvl === 2 ? '13.5px' : '12.5px');
        out.push('<div style="font-weight:700;font-size:' + fs + ';margin:10px 0 4px;padding-bottom:3px;border-bottom:1px solid #e4dac7;color:var(--ink,#242019);">' + fmtInline(hm[2]) + '</div>');
        continue;
      }
      var lm = trimmed.match(/^[-*]\s+(.*)$/);
      if (lm) {
        if (!inList) { out.push('<ul style="margin:3px 0 6px;padding-left:18px;display:grid;gap:4px;">'); inList = true; }
        var item = lm[1]
          .replace(/^\[x\]\s+/i, '\u2611 ')
          .replace(/^\[\s\]\s+/, '\u2610 ');
        out.push('<li style="font-size:12.5px;line-height:1.45;">' + fmtInline(item) + '</li>');
        continue;
      }
      if (inList) { out.push('</ul>'); inList = false; }
      out.push('<p style="margin:4px 0;font-size:12.5px;line-height:1.5;color:var(--ink,#242019);word-break:break-word;">' + fmtInline(trimmed) + '</p>');
    }
    if (inList) out.push('</ul>');
    if (inCode) out.push('<pre style="background:#f3ecdc;border:1px solid #d8ccb5;border-radius:8px;padding:8px 10px;overflow:auto;font-size:11.5px;margin:4px 0;"><code>' + esc(codeBuf.join('\n')) + '</code></pre>');
    return out.join('');
  }

  function openGlobalCardModal(cardIdOrCode, stateOverride) {
    injectStyles();
    bindEvents();
    refresh(stateOverride);
    ensureModalRoot();
    return openCardModal(cardIdOrCode, false);
  }

  function buildLinkGraphSvg(card) {
    var preds = uniqList([].concat(card.fromCard ? [card.fromCard] : [], asArr(card.deps))).slice(0, 5);
    var sucs = uniqList([].concat(asArr(card.children), asArr(card.dependents))).slice(0, 5);
    var rows = Math.max(preds.length, sucs.length, 1);
    var W = 680, nw = 184, nh = 48, gap = 10, top = 30;
    var H = top + rows * (nh + gap) + 12;
    var colX = [10, 248, 486];
    var cy = top + ((rows - 1) * (nh + gap)) / 2;
    var edges = '';
    preds.forEach(function (_p, i) {
      var y = top + i * (nh + gap) + nh / 2;
      edges += '<line class="v3kp-lg-edge" x1="' + (colX[0] + nw) + '" y1="' + y + '" x2="' + colX[1] + '" y2="' + (cy + nh / 2) + '"/>';
    });
    sucs.forEach(function (_s, i) {
      var y = top + i * (nh + gap) + nh / 2;
      edges += '<line class="v3kp-lg-edge" x1="' + (colX[1] + nw) + '" y1="' + (cy + nh / 2) + '" x2="' + colX[2] + '" y2="' + y + '"/>';
    });
    var node = function (code, x, y, cur) {
      var c = MODEL.cardsByCode[normCode(code)] || { code: normCode(code), title: str(code) };
      return '<g class="v3kp-lnode' + (cur ? ' cur' : '') + '" data-kb-open="' + esc(c.code) + '">'
        + '<rect x="' + x + '" y="' + y + '" width="' + nw + '" height="' + nh + '" rx="8"/>'
        + '<text class="v3kp-lg-code" x="' + (x + 10) + '" y="' + (y + 19) + '">' + esc(c.code) + '</text>'
        + '<text class="v3kp-lg-title" x="' + (x + 10) + '" y="' + (y + 36) + '">' + esc(trunc(c.title, 25)) + '</text></g>';
    };
    var nodes = '';
    preds.forEach(function (cd, i) { nodes += node(cd, colX[0], top + i * (nh + gap), false); });
    nodes += node(card.code, colX[1], cy, true);
    sucs.forEach(function (cd, i) { nodes += node(cd, colX[2], top + i * (nh + gap), false); });
    return '<svg class="v3kp-linkgraph" viewBox="0 0 ' + W + ' ' + H + '">'
      + '<text class="v3kp-lg-head" x="12" y="18">' + esc(tr('v3.kp.modal.lgFrom', 'From / dependencies')) + '</text>'
      + '<text class="v3kp-lg-head" x="250" y="18">' + esc(tr('v3.kp.modal.lgCard', 'Card')) + '</text>'
      + '<text class="v3kp-lg-head" x="488" y="18">' + esc(tr('v3.kp.modal.lgTo', 'Children / dependents')) + '</text>'
      + edges + nodes + '</svg>';
  }

  function renderRelChipsGroup(label, codes, chipCls) {
    if (!codes || !codes.length) return '';
    return '<div class="v3kp-rel-group"><div class="v3kp-rel-lbl">' + esc(label) + ' (' + codes.length + ')</div>'
      + '<div class="v3kp-rel-chips">' + codes.map(function (cd) {
        var obj = MODEL.cardsByCode[normCode(cd)];
        var title = obj ? obj.title : cd;
        var st = obj ? ' \u00b7 ' + statusMeta(obj.status).label : '';
        return '<button type="button" class="v3kp-rel-chip ' + (chipCls || '') + '" data-kb-open="' + esc(normCode(cd)) + '" title="' + esc(cd + ' \u2014 ' + title + st) + '">'
          + '<b>' + esc(normCode(cd)) + '</b>'
          + (obj ? '<span class="t">' + esc(title) + '</span>' : '')
          + '</button>';
      }).join('') + '</div></div>';
  }

  function renderCardLinksSection(c) {
    var workGoals = uniqGoalIds(asArr(c.goalOf).concat(asArr(c.forGoals)));
    var workGoalsHtml = workGoals.length
      ? '<div class="v3kp-rel-group"><div class="v3kp-rel-lbl">' + esc(tr('v3.kp.modal.relWorksFor', 'Works for goal (#goal)')) + ' (' + workGoals.length + ')</div>'
        + '<div class="v3kp-rel-chips">' + workGoals.map(function (gid) {
          var isCard = !!(MODEL && MODEL.cardsByCode && MODEL.cardsByCode[normCode(gid)]);
          return isCard
            ? '<button type="button" class="v3kp-rel-chip parent" data-kb-open="' + esc(normCode(gid)) + '"><b>#goal</b><span class="t">' + esc(goalDisplayName(gid)) + '</span></button>'
            : '<button type="button" class="v3kp-rel-chip parent" data-kb-goal="' + esc(gid) + '" data-v3kp-close="1"><b>#goal</b><span class="t">' + esc(goalDisplayName(gid)) + '</span></button>';
        }).join('') + '</div></div>'
      : '';
    var groups = [
      workGoalsHtml,
      c.fromCard ? renderRelChipsGroup(tr('v3.kp.modal.relParent', 'Parent (fromCard)'), [c.fromCard], 'parent') : '',
      renderRelChipsGroup(tr('v3.kp.modal.relChildren', 'Children (children)'), c.children, 'child'),
      renderRelChipsGroup(tr('v3.kp.modal.relDeps', 'Depends on (after-card)'), c.deps, 'dep'),
      renderRelChipsGroup(tr('v3.kp.modal.relBlocks', 'Blocks (blocks)'), c.blocks, 'dep'),
      renderRelChipsGroup(tr('v3.kp.modal.relDependents', 'Waiting for this card'), c.dependents, 'dep'),
      renderRelChipsGroup(tr('v3.kp.modal.relMentions', 'Mentioned (linkedCards)'), c.linkedCards, '')
    ].filter(Boolean);

    if (!groups.length) {
      return '<div class="v3kp-dsec"><h4>' + esc(tr('v3.kp.modal.links', 'Card Links')) + '</h4><div class="muted" style="font-size:12px">' + esc(tr('v3.kp.modal.linksEmpty', 'No card links (from-card, children, linkedCards) recorded.')) + '</div></div>';
    }
    var showGraph = !!(c.fromCard || c.children.length || c.deps.length || c.dependents.length);
    return '<div class="v3kp-dsec"><h4>' + esc(tr('v3.kp.modal.links', 'Card Links')) + '</h4>'
      + groups.join('')
      + (showGraph ? buildLinkGraphSvg(c) : '')
      + '</div>';
  }

  function renderCardChecklistSection(c) {
    var ck = c.checklist;
    if (!ck || (!ck.items.length && !ck.total)) return '';
    var pct = ck.total ? Math.round((ck.done / ck.total) * 100) : 0;
    return '<div class="v3kp-dsec">'
      + '<div class="v3kp-dsec-head"><h4>' + esc(tr('v3.kp.kb.checklistTitle', 'Checklist')) + '</h4><span class="v3kp-pill ' + (ck.done >= ck.total && ck.total ? 'ok' : 'warn') + '">\u2713 ' + ck.done + '/' + ck.total + ' \u00b7 ' + pct + '%</span></div>'
      + '<div class="v3kp-btrk"><div class="v3kp-bfil" style="width:' + pct + '%;background:' + (pct >= 100 ? '#315939' : '#b85c2d') + '"></div></div>'
      + (ck.items.length
        ? '<ul class="v3kp-checklist">' + ck.items.map(function (it) {
          return '<li class="' + (it.done ? 'done' : '') + '"><span>' + (it.done ? '\u2611' : '\u2610') + '</span><span class="txt">' + esc(it.text) + '</span></li>';
        }).join('') + '</ul>'
        : '')
      + '</div>';
  }

  function renderCardKitSection(c) {
    var kit = c.kit;
    if (!kit) return '';
    var headerBadge = kit.known
      ? '<span class="v3kp-pill ' + (kit.count >= 6 ? 'ok' : (kit.count > 0 ? 'warn' : 'bad')) + '">Kit ' + kit.count + '/6</span>'
      : '<span class="v3kp-pill">' + esc(tr('v3.kp.modal.kitUnknown', 'no Kit data')) + '</span>';
    var tiles = KIT_UNITS.map(function (u) {
      var isPresent = kit.present.indexOf(u.key) >= 0;
      var val = kit.parts && kit.parts[u.key] ? str(kit.parts[u.key]).trim() : '';
      var cls = kit.known ? (isPresent ? 'present' : 'missing') : '';
      var icon = kit.known ? (isPresent ? '\u2713 ' : '\u2715 ') : '\u00b7 ';
      return '<div class="v3kp-kit-item ' + cls + '">'
        + '<div class="v3kp-kit-top"><span>' + icon + esc(tr('v3.kp.kit.' + u.key, u.fallback)) + ' (' + u.key + ')</span><span>' + (kit.known ? (isPresent ? 'present' : 'missing') : '\u2014') + '</span></div>'
        + '<div class="v3kp-kit-val">' + esc(val ? trunc(val, 95) : tr('v3.kp.kit.' + u.key + 'Hint', u.hintFallback)) + '</div>'
        + '</div>';
    }).join('');
    return '<div class="v3kp-dsec">'
      + '<div class="v3kp-dsec-head"><h4>' + esc(tr('v3.kp.modal.kitTitle', 'Kit Completeness (6/6)')) + '</h4>' + headerBadge + '</div>'
      + '<div class="v3kp-kit-grid">' + tiles + '</div>'
      + '</div>';
  }

  function renderCardHistorySection(c) {
    var crPct = c.tokens > 0 && c.cacheRead > 0 ? Math.min(100, Math.round((c.cacheRead / c.tokens) * 100)) : null;
    var hasTelemetry = c.tokens > 0 || c.attempts > 0 || c.returns > 0 || c.seconds > 0 || c.estUsd > 0 || c.model || c.engines.length;
    var telemetryHtml = hasTelemetry
      ? '<div class="v3kp-mini6">'
        + '<div class="v3kp-m6"><span>' + esc(tr('v3.kp.pr.mAttempts', 'ATTEMPTS')) + '</span><b>' + fmt(c.attempts) + (c.returns ? ' (\u21ba' + c.returns + ')' : '') + '</b></div>'
        + '<div class="v3kp-m6"><span>' + esc(tr('v3.kp.pr.mTokens', 'TOKENS')) + '</span><b>' + esc(fmtTok(c.tokens)) + '</b></div>'
        + '<div class="v3kp-m6"><span>' + esc(tr('v3.kp.pr.mCacheRead', 'CACHE-READ')) + '</span><b>' + (crPct != null ? crPct + '%' : '\u2014') + '</b></div>'
        + '<div class="v3kp-m6"><span>' + esc(tr('v3.kp.modal.usd', 'USD (est.)')) + '</span><b>' + esc(c.estUsd > 0 ? fmtUsd(c.estUsd) : '\u2014') + '</b></div>'
        + '<div class="v3kp-m6"><span>' + esc(tr('v3.kp.pr.mTime', 'TIME')) + '</span><b>' + esc(fmtDur(c.seconds)) + '</b></div>'
        + '<div class="v3kp-m6"><span>' + esc(tr('v3.kp.modal.engine', 'Engine')) + '</span><b>' + esc(c.engines.join(', ') || c.model || '\u2014') + '</b></div>'
        + '</div>'
      : '<div class="muted" style="font-size:11.5px">' + esc(tr('v3.kp.modal.noTelemetry', 'Spend telemetry is not recorded in this card yet.')) + '</div>';

    var histHtml = c.historyLines.length
      ? '<ul class="v3kp-hist-list">' + c.historyLines.map(function (ln) {
        var nm = ln.match(/^(?:-\s*)?`?([A-Za-z]+)`?[,:\s]/);
        var lc = nm && NODE_COLORS[nm[1].toLowerCase()] ? NODE_COLORS[nm[1].toLowerCase()] : '#8a7f6c';
        return '<li style="--lc:' + lc + '">' + esc(ln) + '</li>';
      }).join('') + '</ul>'
      : '';

    return '<div class="v3kp-dsec">'
      + '<div class="v3kp-dsec-head"><h4>' + esc(tr('v3.kp.modal.historyTitle', 'History & Telemetry')) + '</h4>' + (c.historyLines.length ? '<span class="v3kp-pill">' + esc(tr('v3.kp.modal.historyEntries', '{n} entries', { n: c.historyLines.length })) + '</span>' : '') + '</div>'
      + telemetryHtml
      + histHtml
      + '</div>';
  }

  function renderModal() {
    var rootEl = ensureModalRoot();
    if (!MODAL.type) { rootEl.innerHTML = ''; return; }

    var closeLbl = tr('v3.kp.close', 'Close') + ' \u2715';

    if (MODAL.type === 'card') {
      var c = MODEL.cardsByCode[MODAL.code];
      if (!c) { closeModal(); return; }
      var sm = statusMeta(c.status);
      var badges = '<span class="v3kp-pp-code">' + esc(c.code) + '</span>'
        + '<span class="v3kp-pp-st" style="--sc:' + sm.color + '">' + esc(sm.label) + '</span>'
        + (c.priority ? '<span class="v3kp-prio ' + esc(c.priority) + '">' + esc(c.priority) + '</span>' : '')
        + (c.isGoalTag ? '<span class="v3kp-pill goal">' + esc(c.goal || '#goal') + '</span>' : '')
        + (c.wave ? '<span class="v3kp-pill wave">' + esc(c.wave) + '</span>' : '')
        + (routeLabel(c) ? '<span class="v3kp-pill route">' + esc(routeLabel(c)) + '</span>' : '');
      var backBtn = MODAL.history.length
        ? '<button type="button" class="v3kp-close" data-kb-back="1">\u2190 ' + esc(MODAL.history[MODAL.history.length - 1]) + '</button>'
        : '';

      var ff = c.fiveFields || {};
      var ffVal = function (v, isProse) {
        return v ? '<dd class="' + (isProse ? 'prose' : '') + '">' + esc(v) + '</dd>' : '<dd class="miss">' + esc(tr('v3.kp.notFilled', 'not filled')) + '</dd>';
      };
      var modalView = MODAL.view === 'full' ? 'full' : 'summary';
      var tabSwitchHtml = '<div style="display:flex;gap:6px;align-items:center;border-bottom:1px solid #e0d5c1;padding-bottom:8px;">'
        + '<button type="button" class="v3kp-act' + (modalView === 'summary' ? ' primary' : '') + '" data-kb-mtab="summary">' + esc(tr('v3.kp.modal.tabSummary', 'Summary')) + '</button>'
        + '<button type="button" class="v3kp-act' + (modalView === 'full' ? ' primary' : '') + '" data-kb-mtab="full">' + esc(tr('v3.kp.modal.tabFullText', 'Full text (.md)')) + '</button>'
        + '</div>';

      var bodyHtml = '';
      if (modalView === 'full') {
        var cachedFull = CARD_FULL_CACHE[c.code];
        if (!cachedFull) {
          fetchCardFullText(c.code);
          cachedFull = CARD_FULL_CACHE[c.code];
        }
        if (!cachedFull || cachedFull.status === 'loading') {
          bodyHtml = '<div class="v3kp-dsec"><div class="muted" style="font-size:12.5px;">' + esc(tr('v3.kp.modal.loadingFull', 'Loading full card file...')) + '</div></div>';
        } else if (cachedFull.status === 'error') {
          bodyHtml = '<div class="v3kp-dsec"><div class="muted" style="font-size:12.5px;">' + esc(tr('v3.kp.modal.loadError', 'Could not load full card file.')) + ' (' + esc(cachedFull.error || '') + ')</div></div>';
        } else {
          bodyHtml = '<div class="v3kp-dsec">'
            + (cachedFull.file ? '<div style="font:500 11px var(--font-mono,monospace);color:#6e6250;margin-bottom:6px;">' + esc(tr('v3.kp.modal.sourceFile', 'Source file')) + ': <code>' + esc(cachedFull.file) + '</code></div>' : '')
            + '<div>' + renderCardMarkdownHtml(cachedFull.markdown) + '</div>'
            + '</div>';
        }
      } else {
        bodyHtml = '<div class="v3kp-dsec"><h4>' + esc(tr('v3.kp.modal.fiveFields', '5 Task Fields (kind | delivers | readiness criterion | attempt budget | where next)')) + '</h4><dl class="v3kp-kv">'
            + '<dt>' + esc(tr('v3.kp.modal.fKind', 'kind')) + '</dt>' + ffVal(ff.kind, false)
            + '<dt>' + esc(tr('v3.kp.modal.fDelivers', 'delivers')) + '</dt>' + ffVal(ff.delivers, true)
            + '<dt>' + esc(tr('v3.kp.modal.fCriterion', 'readiness criterion')) + '</dt>' + ffVal(ff.criterion, true)
            + '<dt>' + esc(tr('v3.kp.modal.fBudget', 'attempt budget')) + '</dt>' + ffVal(ff.budget || (c.attempts ? tr('v3.kp.modal.attemptsPrefix', 'attempts: {n}', { n: c.attempts }) : ''), false)
            + '<dt>' + esc(tr('v3.kp.modal.fNext', 'where next')) + '</dt>' + ffVal(ff.next, true)
          + '</dl></div>'

          + renderCardLinksSection(c)
          + renderCardChecklistSection(c)
          + renderCardKitSection(c)
          + renderCardHistorySection(c)

          + (c.resultPreview ? '<div class="v3kp-dsec"><h4>' + esc(tr('v3.kp.modal.result', 'Result')) + '</h4><div class="v3kp-result-box">' + esc(c.resultPreview) + '</div></div>' : '')
          + renderCardFilesBlock(c, false)

          + '<div class="v3kp-dsec"><h4>' + esc(tr('v3.kp.modal.passport', 'Passport & Labels')) + '</h4><dl class="v3kp-kv">'
            + '<dt>' + esc(tr('v3.kp.modal.epicBoard', 'Epic / board')) + '</dt><dd class="prose">' + esc(c.epic) + '</dd>'
            + '<dt>' + esc(tr('v3.kp.kb.thAssignee', 'Assignee')) + '</dt><dd>' + esc(c.assignee) + '</dd>'
            + (function () {
                var sh = root.FORMA_V3_SHELL;
                var mb = (sh && typeof sh.resolveModelBadge === 'function')
                  ? sh.resolveModelBadge(root.FORMA_V3_STATE, c.assignee || 'Run', c.model)
                  : null;
                if (!mb) return '';
                var overrideTag = (c.modelSource === 'override')
                  ? ' <span class="v3-override-badge" title="' + esc(tr('v3.model.overrideTitle', 'Overrides active harness preset model')) + '">override</span>'
                  : '';
                return '<dt>' + esc(tr('v3.kp.modal.model', 'Model / effort')) + '</dt><dd><span class="v3-model-pill" title="' + esc(mb.title || '') + '">' + esc(mb.title || mb.label) + '</span>' + overrideTag + '</dd>';
              })()
            + '<dt>' + esc(tr('v3.kp.modal.createdModified', 'Created / updated')) + '</dt><dd>' + esc((dayOf(c.created) || '\u2014') + ' / ' + (dayOf(c.modified) || '\u2014')) + (c.completedAt ? ' \u00b7 ' + esc(tr('v3.kp.modal.closedAt', 'closed')) + ' ' + esc(dayOf(c.completedAt)) : '') + '</dd>'
            + (c.labels.length ? '<dt>' + esc(tr('v3.kp.modal.labels', 'Labels')) + '</dt><dd><div class="v3kp-card-tags">' + c.labels.map(function (l) { return '<span class="v3kp-pill">' + esc(l) + '</span>'; }).join('') + '</div></dd>' : '')
          + '</dl></div>';
      }

      rootEl.innerHTML = '<div class="v3kp-overlay" data-v3kp-close="1"><div class="v3kp-drawer" role="dialog" aria-modal="true">'
        + '<div class="v3kp-dhead"><div><div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center">' + badges + '</div><h3>' + esc(c.title) + '</h3></div>'
        + '<div class="v3kp-dhead-btns">' + backBtn + '<button type="button" class="v3kp-close" data-v3kp-close="1">' + esc(closeLbl) + '</button></div></div>'
        + tabSwitchHtml
        + bodyHtml
        + '<div class="v3kp-pp-actions">'
          + '<button type="button" class="v3kp-act primary" data-prod-life="' + esc(c.code) + '">' + esc(tr('v3.kp.modal.openLifePath', 'Open Life Path')) + '</button>'
        + '</div>'
        + '</div></div>';
      return;
    }

    if (MODAL.type === 'artifact') {
      var it = MODEL.prodItems.find(function (x) { return x.id === MODAL.artifactId; });
      if (!it) { closeModal(); return; }
      var km = kindMeta(it.kind);
      var sm2 = statusMeta(it.status);
      var matchedCard = it.code && MODEL.cardsByCode[it.code];
      rootEl.innerHTML = '<div class="v3kp-overlay center" data-v3kp-close="1"><div class="v3kp-drawer" role="dialog" aria-modal="true">'
        + '<div class="v3kp-dhead"><div><div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center"><span class="v3kp-pp-code">' + esc(km.label) + '</span> <span class="v3kp-pp-st" style="--sc:' + sm2.color + '">' + esc(sm2.label) + '</span>' + (it.wave ? ' <span class="v3kp-pill wave">' + esc(it.wave) + '</span>' : '') + '</div><h3>' + esc(it.title) + '</h3></div><button type="button" class="v3kp-close" data-v3kp-close="1">' + esc(closeLbl) + '</button></div>'
        + '<div class="v3kp-art-hero-prev">' + renderArtifactVisualHtml(it, true) + '</div>'
        + '<div class="v3kp-dsec"><h4>' + esc(tr('v3.kp.modal.processModel', 'Process Model')) + '</h4>' + renderMiniProcessRibbon(it) + '</div>'
        + (it.desc ? '<div class="v3kp-dsec"><h4>' + esc(tr('v3.kp.modal.artifactDesc', 'Artifact Description')) + '</h4><div style="font-size:13px;line-height:1.5">' + esc(it.desc) + '</div></div>' : '')
        + '<div class="v3kp-dsec"><h4>' + esc(tr('v3.kp.modal.filePath', 'File Path')) + '</h4><div class="v3kp-path-box">' + esc(it.path || '\u2014') + '</div></div>'
        + '<div class="v3kp-dsec"><h4>' + esc(tr('v3.kp.modal.params', 'Parameters')) + '</h4><dl class="v3kp-kv">'
          + '<dt>' + esc(tr('v3.kp.modal.type', 'Type')) + '</dt><dd>' + esc(km.label) + ' (' + esc(it.kind) + ')</dd>'
          + '<dt>' + esc(tr('v3.kp.kb.thEpic', 'Epic')) + '</dt><dd class="prose">' + esc(it.epic) + '</dd>'
          + '<dt>' + esc(tr('v3.kp.modal.wave', 'Wave')) + '</dt><dd>' + esc(it.wave || '\u2014') + '</dd>'
          + '<dt>' + esc(tr('v3.kp.kb.thRoute', 'Route')) + '</dt><dd>' + esc(routeLabel(it.route) || '\u2014') + '</dd>'
          + '<dt>' + esc(tr('v3.kp.modal.card', 'Card')) + '</dt><dd>' + esc(it.code || '\u2014') + '</dd>'
          + '<dt>' + esc(tr('v3.kp.modal.updated', 'Updated')) + '</dt><dd>' + esc(dayOf(it.updatedAt) || '\u2014') + '</dd>'
        + '</dl></div>'
        + '<div class="v3kp-pp-actions">'
          + (matchedCard ? '<button type="button" class="v3kp-act" data-kb-open="' + esc(it.code) + '">' + esc(tr('v3.kp.modal.openCardCode', 'Open card {code}', { code: it.code })) + '</button>' : '')
          + (matchedCard ? '<button type="button" class="v3kp-act primary" data-prod-life="' + esc(it.code) + '">' + esc(tr('v3.kp.modal.openLifePath', 'Open Life Path')) + '</button>' : '')
        + '</div>'
        + '</div></div>';
      return;
    }

    if (MODAL.type === 'lifepath') {
      var lc = MODEL.cardsByCode[MODAL.code] || MODEL.prodStream.find(function (x) { return x.code === MODAL.code; });
      if (!lc) { closeModal(); return; }
      var lsm = statusMeta(lc.status);
      var lpSteps = asArr(lc.routeTrace);
      var lifeItems = '';
      if (lpSteps.length) {
        lifeItems = lpSteps.map(function (st) {
          var n = str(st.node || st.stage || 'Node');
          var col = NODE_COLORS[slug(n)] || '#8a7f6c';
          return '<li class="v3kp-life-item" style="--lc:' + col + '"><b>' + esc(n) + '</b>'
            + (st.date ? ' <span class="muted">\u00b7 ' + esc(st.date) + (st.time ? ' ' + esc(st.time) : '') + '</span>' : '')
            + (st.summary ? '<div style="margin-top:2px">' + esc(st.summary) + '</div>' : '') + '</li>';
        }).join('');
      } else {
        lifeItems = '<li class="v3kp-life-item" style="--lc:#30485c"><b>Intent</b> \u00b7 ' + esc(tr('v3.kp.modal.cardCreated', 'Card created')) + ' ' + esc(dayOf(lc.created) || '\u2014') + '</li>'
          + '<li class="v3kp-life-item" style="--lc:#b85c2d"><b>' + esc(tr('v3.kp.kb.thRoute', 'Route')) + '</b> \u00b7 ' + esc(routeLabel(lc.route) || tr('v3.kp.modal.routeStandard', 'standard')) + ' \u00b7 ' + esc(lc.epic) + '</li>'
          + '<li class="v3kp-life-item' + (lc.tokens ? '' : ' miss') + '" style="--lc:#315939"><b>Run</b> \u00b7 ' + esc(tr('v3.kp.modal.attemptsPrefix', 'attempts: {n}', { n: fmt(lc.attempts) })) + (lc.tokens ? ' \u00b7 ' + esc(fmtTok(lc.tokens)) : ' \u00b7 ' + esc(tr('v3.kp.pr.noSpend', 'spend not recorded'))) + (lc.estUsd > 0 ? ' \u00b7 ' + esc(fmtUsd(lc.estUsd)) : '') + '</li>'
          + '<li class="v3kp-life-item' + (lc.status === 'done' ? '' : ' miss') + '" style="--lc:' + lsm.color + '"><b>' + esc(tr('v3.kp.modal.closing', 'Closing')) + '</b> \u00b7 ' + esc(lsm.label) + (lc.completedAt ? ' (' + esc(dayOf(lc.completedAt)) + ')' : '') + '</li>';
      }
      rootEl.innerHTML = '<div class="v3kp-overlay center" data-v3kp-close="1"><div class="v3kp-drawer" role="dialog" aria-modal="true">'
        + '<div class="v3kp-dhead"><div><div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center"><span class="v3kp-pp-code">' + esc(lc.code) + '</span> <span class="v3kp-pp-st" style="--sc:' + lsm.color + '">' + esc(lsm.label) + '</span></div><h3>' + esc(tr('v3.kp.kb.lifePath', 'Life Path')) + ' \u00b7 ' + esc(lc.title) + '</h3></div><button type="button" class="v3kp-close" data-v3kp-close="1">' + esc(closeLbl) + '</button></div>'
        + '<div class="v3kp-dsec"><h4>' + esc(tr('v3.kp.modal.nodeChain', 'Node Chain')) + '</h4>' + ppNodeChain(lc).html + flow9Html(lc) + '</div>'
        + '<div class="v3kp-dsec"><h4>' + esc(tr('v3.kp.modal.routeEvents', 'Route Events')) + '</h4><ul class="v3kp-life-list">' + lifeItems + '</ul></div>'
        + '<div class="v3kp-dsec"><h4>' + esc(tr('v3.kp.modal.cardLinkGraph', 'Card Link Graph')) + '</h4>' + buildLinkGraphSvg(lc) + '</div>'
        + '<div class="v3kp-pp-actions"><button type="button" class="v3kp-act primary" data-kb-open="' + esc(lc.code) + '">' + esc(tr('v3.kp.modal.openInKanban', 'Open card')) + '</button></div>'
        + '</div></div>';
    }
  }

  // ---- Event Delegation ----
  function bindEvents() {
    if (typeof document === 'undefined' || root.__v3kpBound) return;
    root.__v3kpBound = true;

    document.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || typeof t.closest !== 'function') return;

      if (t.getAttribute && t.getAttribute('data-v3kp-close') === '1') {
        closeModal();
        return;
      }

      if (t.closest('[data-kb-back]')) {
        var prev = MODAL.history.pop();
        if (prev && MODEL && MODEL.cardsByCode[prev]) {
          MODAL.type = 'card';
          MODAL.code = prev;
          MODAL.view = 'summary';
          renderModal();
        }
        return;
      }

      var mTabBtn = t.closest('[data-kb-mtab]');
      if (mTabBtn) {
        var nextView = mTabBtn.getAttribute('data-kb-mtab') === 'full' ? 'full' : 'summary';
        if (MODAL.type === 'card' && MODAL.view !== nextView) {
          MODAL.view = nextView;
          if (nextView === 'full' && MODAL.code) fetchCardFullText(MODAL.code);
          renderModal();
        }
        return;
      }

      var pLife = t.closest('[data-prod-life]');
      if (pLife) {
        ev.stopPropagation();
        var lcode = normCode(pLife.getAttribute('data-prod-life'));
        if (lcode) {
          PR.selectedCode = lcode;
          MODAL.type = 'lifepath';
          MODAL.code = lcode;
          MODAL.artifactId = '';
          renderModal();
        }
        return;
      }

      var gNode = t.closest('[data-kb-gnode]');
      if (gNode) {
        var gCode = normCode(gNode.getAttribute('data-kb-gnode'));
        KB.graphSelected = KB.graphSelected === gCode ? '' : gCode;
        renderKanban();
        return;
      }

      if (t.closest('[data-kb-gclear]')) {
        KB.graphSelected = '';
        renderKanban();
        return;
      }

      var echBtn = t.closest('[data-kb-echelon]');
      if (echBtn) {
        KB.echelon = echBtn.getAttribute('data-kb-echelon') || 'all';
        renderKanban();
        return;
      }

      var gModeBtn = t.closest('[data-kb-gmode]');
      if (gModeBtn) {
        KB.graphMode = gModeBtn.getAttribute('data-kb-gmode') || 'all';
        KB.graphSelected = '';
        renderKanban();
        return;
      }

      var gZoomBtn = t.closest('[data-kb-gzoom]');
      if (gZoomBtn) {
        var zAct = gZoomBtn.getAttribute('data-kb-gzoom');
        if (zAct === 'in') KB.graphZoom = Math.min(2.5, Number(((KB.graphZoom || 1) + 0.25).toFixed(2)));
        else if (zAct === 'out') KB.graphZoom = Math.max(0.25, Number(((KB.graphZoom || 1) - 0.25).toFixed(2)));
        else if (zAct === 'fit') {
          var canvasEl = typeof document !== 'undefined' ? document.querySelector('.v3kp-graph-canvas') : null;
          var svgEl = canvasEl ? canvasEl.querySelector('svg.v3kp-gsvg') : null;
          var vb = svgEl ? (svgEl.getAttribute('viewBox') || '').split(/\s+/) : [];
          var vbW = vb.length === 4 ? Number(vb[2]) : 0;
          if (canvasEl && vbW > 0) {
            KB.graphZoom = Math.max(0.25, Math.min(1, Number(((canvasEl.clientWidth - 20) / vbW).toFixed(2))));
          } else {
            KB.graphZoom = 0.5;
          }
        } else {
          KB.graphZoom = 1;
        }
        renderKanban();
        return;
      }

      var sortBtn = t.closest('[data-kb-sort]');
      if (sortBtn) {
        var sc = sortBtn.getAttribute('data-kb-sort') || '';
        if (KB.sortCol === sc) KB.sortDir = KB.sortDir === 'asc' ? 'desc' : 'asc';
        else { KB.sortCol = sc; KB.sortDir = 'asc'; }
        renderKanban();
        return;
      }

      var kbViewBtn = t.closest('[data-kb-view]');
      if (kbViewBtn) {
        KB.viewMode = kbViewBtn.getAttribute('data-kb-view') || 'kanban';
        renderKanban();
        return;
      }

      var kbOpen = t.closest('[data-kb-open]');
      if (kbOpen) {
        ev.stopPropagation();
        openCardModal(kbOpen.getAttribute('data-kb-open'), MODAL.type === 'card');
        return;
      }

      var jumpGoal = t.closest('[data-kb-jump-goal]');
      if (jumpGoal) {
        ev.stopPropagation();
        var jg = jumpGoal.getAttribute('data-kb-jump-goal') || '';
        if (jg && MODEL && MODEL.cardsByCode && MODEL.cardsByCode[normCode(jg)]) {
          openCardModal(normCode(jg), MODAL.type === 'card');
        } else if (jg) {
          KB.goal = jg;
          KB.goalOnly = false;
          KB.orphanOnly = false;
          renderKanban();
        }
        return;
      }

      var gPill = t.closest('[data-kb-goal]');
      if (gPill) {
        KB.goal = gPill.getAttribute('data-kb-goal') || '';
        KB.goalOnly = false;
        KB.orphanOnly = false;
        renderKanban();
        return;
      }

      if (t.id === 'v3kp-kb-goalonly') {
        KB.goalOnly = !KB.goalOnly;
        if (KB.goalOnly) KB.orphanOnly = false;
        renderKanban();
        return;
      }

      if (t.id === 'v3kp-kb-orphanonly') {
        KB.orphanOnly = !KB.orphanOnly;
        if (KB.orphanOnly) { KB.goalOnly = false; KB.goal = ''; }
        renderKanban();
        return;
      }

      if (t.id === 'v3kp-kb-groupbygoal') {
        KB.groupByGoal = !KB.groupByGoal;
        renderKanban();
        return;
      }

      if (t.id === 'v3kp-pr-orphanonly') {
        PR.orphanOnly = !PR.orphanOnly;
        if (PR.orphanOnly) PR.goal = '';
        renderProduction();
        return;
      }

      if (t.id === 'v3kp-kb-linkedonly') {
        KB.linkedOnly = !KB.linkedOnly;
        renderKanban();
        return;
      }

      if (t.id === 'v3kp-kb-reset') {
        KB.q = ''; KB.echelon = 'all'; KB.epic = ''; KB.assignee = ''; KB.wave = ''; KB.route = ''; KB.goal = '';
        KB.goalOnly = false; KB.orphanOnly = false; KB.groupByGoal = false; KB.linkedOnly = false; KB.graphSelected = '';
        KB.sortCol = ''; KB.sortDir = 'asc'; KB.graphZoom = 1;
        KB.tableLimit = TABLE_PAGE;
        KB.limits = { backlog: ACTIVE_PAGE, assigned: ACTIVE_PAGE, inProgress: ACTIVE_PAGE, done: DONE_PAGE };
        renderKanban();
        return;
      }

      var kbMore = t.closest('[data-kb-more]');
      if (kbMore) {
        var colKey = kbMore.getAttribute('data-kb-more');
        KB.limits[colKey] = (KB.limits[colKey] || DONE_PAGE) + 60;
        renderKanban();
        return;
      }

      if (t.closest('[data-kb-more-table]')) {
        KB.tableLimit += 80;
        renderKanban();
        return;
      }

      var pMode = t.closest('[data-prod-mode]');
      if (pMode) {
        var nextMode = pMode.getAttribute('data-prod-mode') || 'flow';
        PR.mode = nextMode === 'stream' ? 'flow' : nextMode;
        renderProduction();
        return;
      }

      var pQf = t.closest('[data-prod-qf]');
      if (pQf) {
        PR.quickFilter = pQf.getAttribute('data-prod-qf') || 'all';
        PR.orphanOnly = false;
        if (PR.status && PR.status !== 'returns') PR.status = '';
        PR.streamLimit = PROD_STREAM_PAGE;
        renderProduction();
        return;
      }

      var pKind = t.closest('[data-prod-kind]');
      if (pKind) {
        PR.kind = pKind.getAttribute('data-prod-kind') || '';
        renderProduction();
        return;
      }

      var pArt = t.closest('[data-prod-art]');
      if (pArt) {
        MODAL.type = 'artifact';
        MODAL.code = '';
        MODAL.artifactId = pArt.getAttribute('data-prod-art');
        MODAL.history = [];
        renderModal();
        return;
      }

      var pTog = t.closest('[data-prod-toggle]');
      if (pTog) {
        var innerCtrl = t.closest('a, button:not([data-prod-toggle])');
        if (innerCtrl && pTog.contains(innerCtrl)) return;
        var tc = pTog.getAttribute('data-prod-toggle');
        PR.expandedCode = PR.expandedCode === tc ? '' : tc;
        renderProduction();
        return;
      }

      var pMore = t.closest('[data-prod-more]');
      if (pMore) {
        var which = pMore.getAttribute('data-prod-more');
        if (which === 'stream') PR.streamLimit += 25;
        else PR.itemsLimit += 24;
        renderProduction();
      }
    });

    document.addEventListener('input', function (ev) {
      var t = ev.target;
      if (!t) return;
      if (t.id === 'v3kp-kb-search') { KB.q = t.value; renderKanban(); }
      else if (t.id === 'v3kp-pr-search') { PR.q = t.value; renderProduction(); }
    });

    document.addEventListener('change', function (ev) {
      var t = ev.target;
      if (!t) return;
      if (t.id === 'v3kp-kb-epic') { KB.epic = t.value; renderKanban(); }
      else if (t.id === 'v3kp-kb-goal-sel') { KB.goal = t.value; if (KB.goal) { KB.goalOnly = false; KB.orphanOnly = false; } renderKanban(); }
      else if (t.id === 'v3kp-kb-assignee') { KB.assignee = t.value; renderKanban(); }
      else if (t.id === 'v3kp-kb-wave') { KB.wave = t.value; renderKanban(); }
      else if (t.id === 'v3kp-kb-route') { KB.route = t.value; renderKanban(); }
      else if (t.id === 'v3kp-pr-sort') { PR.sort = t.value || 'situation'; renderProduction(); }
      else if (t.id === 'v3kp-pr-status') {
        PR.status = t.value;
        PR.orphanOnly = false;
        if (PR.status === 'active') PR.quickFilter = 'working';
        else if (PR.status === 'backlog') PR.quickFilter = 'backlog';
        else if (PR.status === 'done') PR.quickFilter = 'done';
        else if (!PR.status) PR.quickFilter = 'all';
        PR.streamLimit = PROD_STREAM_PAGE;
        renderProduction();
      }
      else if (t.id === 'v3kp-pr-wave') { PR.wave = t.value; renderProduction(); }
      else if (t.id === 'v3kp-pr-goal') { PR.goal = t.value; if (PR.goal) PR.orphanOnly = false; renderProduction(); }
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && MODAL.type) {
        closeModal();
        return;
      }
      if ((ev.key === 'Enter' || ev.key === ' ') && ev.target && ev.target.closest) {
        if (ev.target.closest('[data-prod-life]') || ev.target.closest('button, a, input, select')) {
          return;
        }
        var art = ev.target.closest('[data-prod-art]');
        if (art) {
          ev.preventDefault();
          MODAL.type = 'artifact';
          MODAL.code = '';
          MODAL.artifactId = art.getAttribute('data-prod-art');
          MODAL.history = [];
          renderModal();
          return;
        }
        var tog = ev.target.closest('.v3kp-pp-head[data-prod-toggle]');
        if (tog && ev.target === tog) {
          ev.preventDefault();
          var tc = tog.getAttribute('data-prod-toggle');
          PR.expandedCode = PR.expandedCode === tc ? '' : tc;
          renderProduction();
        }
      }
    });

    document.addEventListener('forma:v3-state-update', function (ev) {
      refresh(ev && ev.detail ? ev.detail : root.FORMA_V3_STATE);
      if (MODAL.type) renderModal();
    });

    document.addEventListener('forma:v3-tab-change', function (ev) {
      var tab = ev && ev.detail && ev.detail.tab;
      if (tab === 'kanban') {
        var st = root.FORMA_V3_STATE;
        var key = st && st.generatedAt ? String(st.generatedAt) : null;
        if (!MODEL || !key || key !== MODEL_CACHE_KEY) refresh(st);
        renderKanban();
      } else if (tab === 'production') {
        var stP = root.FORMA_V3_STATE;
        var keyP = stP && stP.generatedAt ? String(stP.generatedAt) : null;
        if (!MODEL || !keyP || keyP !== MODEL_CACHE_KEY) refresh(stP);
        renderProduction();
      }
    });
  }

  var MODEL_CACHE_KEY = null;

  function refresh(state) {
    var resolved = resolveGlobalState(state);
    MODEL = loadModel(state);
    MODEL_CACHE_KEY = resolved && resolved.generatedAt ? String(resolved.generatedAt) : null;
  }

  function mountKanban(container, state) {
    injectStyles();
    bindEvents();
    refresh(state);
    renderKanban(container);
  }

  function mountProduction(container, state) {
    injectStyles();
    bindEvents();
    refresh(state);
    renderProduction(container);
  }

  // Register on unified v3 tab registry (window.FORMA_V3_TABS)
  if (root.FORMA_V3_TABS && typeof root.FORMA_V3_TABS.register === 'function') {
    root.FORMA_V3_TABS.register('kanban', mountKanban);
    root.FORMA_V3_TABS.register('production', mountProduction);
  } else {
    root.FORMA_V3_TABS = root.FORMA_V3_TABS || {};
    root.FORMA_V3_TABS.kanban = mountKanban;
    root.FORMA_V3_TABS.production = mountProduction;
  }

  root.FORMA_V3_OPEN_CARD_MODAL = openGlobalCardModal;
  if (typeof globalThis !== 'undefined') {
    globalThis.FORMA_V3_OPEN_CARD_MODAL = openGlobalCardModal;
  }

  root.FORMA_V3_KP = {
    refresh: function (state) { refresh(state); renderKanban(); renderProduction(); },
    setKanbanView: function (mode) { refresh(); KB.viewMode = mode || 'kanban'; renderKanban(); },
    setGraphSelected: function (code) { KB.graphSelected = normCode(code); KB.viewMode = 'graph'; renderKanban(); },
    setProductionMode: function (mode) { refresh(); var m = mode || 'flow'; PR.mode = m === 'stream' ? 'flow' : m; renderProduction(); },
    openCard: function (code) { return openGlobalCardModal(code); },
    openLifePath: function (code) { injectStyles(); bindEvents(); refresh(); ensureModalRoot(); MODAL.type = 'lifepath'; MODAL.code = resolveCardCode(code); MODAL.artifactId = ''; renderModal(); },
    closeModal: closeModal,
    flowStageState: flowStageState,
    routeLabel: routeLabel
  };
})(typeof window !== 'undefined' ? window : globalThis);
