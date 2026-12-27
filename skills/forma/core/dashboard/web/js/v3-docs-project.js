// Unified V3 Tabs: Documentation (10 sections + experience + ADR + local Markdown viewer)
// and Project (dark theme body.theme-project-dark + 6 subtabs + live /api/status polling).
// Strictly ASCII (Prohibition 19), zero project traces (Prohibition 16), zero secrets (Prohibition 15), zero CDN.
(function (root) {
  'use strict';

  var DICT_EN = {
    'v3.docs.archBadge': '2 \u00b7 Archivist',
    'v3.docs.archErrorBadge': 'Archivist error',
    'v3.docs.sectionsLabel': '10 sections',
    'v3.docs.docsUnit': 'docs',
    'v3.docs.expLabel': 'Experience',
    'v3.docs.adrLabel': 'ADR',
    'v3.docs.livingLabel': 'Living logs',
    'v3.docs.draftsLabel': 'Drafts',
    'v3.docs.queuedLabel': 'Queued',
    'v3.docs.coverageLabel': 'Template coverage',
    'v3.docs.coverageTitle': 'Confirmed experience coverage for portable template export',
    'v3.docs.title': 'Documentation',
    'v3.docs.searchPlaceholder': 'Live search across sections, experience, ADR and text...',
    'v3.docs.clearSearch': 'Clear search',
    'v3.docs.book.experience': 'Experience',
    'v3.docs.book.engine': 'Engine',
    'v3.docs.book.drafts': 'Drafts',
    'v3.docs.scope.project': 'Project documentation',
    'v3.docs.scope.engine': 'Engine documentation',
    'v3.docs.sub.all': 'All',
    'v3.docs.sub.adr': 'ADR \u00b7 Decisions',
    'v3.docs.badgeEngine': 'Engine manual',
    'v3.docs.badgeDraft': 'Draft',
    'v3.docs.engineLang': 'Manual language',
    'v3.docs.engineMeta': 'Protocol manuals (.forma/manual/)',
    'v3.docs.sec.drafts': 'Drafts (project/docs/_drafts/)',
    'v3.docs.softContrast': 'Soft reading contrast',
    'v3.docs.metaQueue': 'Queued for docs',
    'v3.docs.metaUpdated': 'Updated',
    'v3.docs.navSummaryDefault': '10 sections + experience + ADR',
    'v3.docs.navMatches': 'Matches: {count}',
    'v3.docs.navPages': '{count} pages',
    'v3.docs.expandAll': 'Expand',
    'v3.docs.collapseAll': 'Collapse',
    'v3.docs.tocTitle': 'On this page',
    'v3.docs.tocEmpty': 'No subheadings on this page',
    'v3.docs.tocPages': 'Pages',
    'v3.docs.searchFound': 'Search "{query}" \u2014 found {found} of {total}',
    'v3.docs.noResults': 'Nothing found. Try another query.',
    'v3.docs.noDocsTitle': 'No documents found',
    'v3.docs.noDocsDesc': 'Clear the search or select another documentation book.',
    'v3.docs.dividerExpAdr': 'Experience and architectural decisions',
    'v3.docs.badgeExp': 'Project experience',
    'v3.docs.badgeAdr': 'ADR \u00b7 decision',
    'v3.docs.wordsUnit': 'words',
    'v3.docs.minUnit': 'min',
    'v3.docs.prev': 'Previous',
    'v3.docs.next': 'Next',
    'v3.docs.copy': 'Copy',
    'v3.docs.copied': 'Copied',
    'v3.docs.anchorLabel': 'Anchor',
    'v3.docs.sec.experience': 'Project experience (project/experience/)',
    'v3.docs.sec.adr': 'ADR \u00b7 Architectural decisions',
    'v3.docs.sec.root': 'Documentation root',
    'v3.docs.metaSummaryTitle': 'Document metadata',
    'v3.docs.metaPath': 'Path',
    'v3.docs.metaSection': 'Section',
    'v3.docs.metaSize': 'Size',
    'v3.docs.metaOfflineNote': 'Rendered locally without external CDNs. Full Markdown body loads from the workspace when served live.',
    'v3.project.titlePrefix': 'Project',
    'v3.project.consoleSub': 'v{version} \u00b7 dark console',
    'v3.project.subtab.overview': 'Overview & Readiness',
    'v3.project.subtab.adapters': 'Adapters & Engines',
    'v3.project.subtab.hygiene': 'Hygiene & Clean Zone',
    'v3.project.subtab.releases': 'Releases & Journal',
    'v3.project.subtab.settings': 'Project Settings',
    'v3.project.subtab.topology': 'Topology (10)',
    'v3.project.ram.label': 'RAM',
    'v3.project.ram.polling': 'polling...',
    'v3.project.ram.mounted': 'MOUNTED',
    'v3.project.ram.unmounted': 'UNMOUNTED',
    'v3.project.ram.offline': 'OFFLINE',
    'v3.project.ram.offlineShort': 'offline (no /api/status)',
    'v3.project.ram.unmountedShort': 'unmounted',
    'v3.project.ram.monitorTitle': 'RAM Drive Monitor (live)',
    'v3.project.ram.monitorSub': 'Live GET /api/status polling every 5s \u00b7 temp / test-parallel / quarantine',
    'v3.project.ram.refresh': 'Refresh',
    'v3.project.ram.lastPoll': 'Last poll: {time}',
    'v3.project.ram.notPolled': 'Not polled yet',
    'v3.project.ram.usedSub': 'Used {pct}% \u00b7 drive {drive}',
    'v3.project.ram.offlineSub': 'Endpoint /api/status is unreachable (static file or server stopped). Auto-polls every 5s.',
    'v3.project.ram.waitingSub': 'Waiting for live server response from /api/status...',
    'v3.project.ram.notConfigured': 'Not configured',
    'v3.project.kpi.protocol': 'Protocol',
    'v3.project.kpi.boards': 'Boards / Epics',
    'v3.project.kpi.boardsSub': '5 nodes + 5 helpers \u00b7 boards.json',
    'v3.project.kpi.cards': 'Cards',
    'v3.project.kpi.cardsSub': '{done} done \u00b7 {active} active',
    'v3.project.kpi.thresholds': 'Cycle thresholds',
    'v3.project.kpi.thresholdsSub': 'attempts / volume \u00b7 up to {parallel} parallel',
    'v3.project.kpi.cleanZone': 'Clean zone',
    'v3.project.kpi.cleanZoneSub': '{guards} guards \u00b7 {events} events',
    'v3.project.kpi.ram': 'RAM Drive',
    'v3.project.cockpit.title': 'Startup Readiness Cockpit',
    'v3.project.cockpit.sub': '{score}/8 checks passed',
    'v3.project.cockpit.executors': 'Executors',
    'v3.project.cockpit.sessionCtx': 'Session context',
    'v3.project.cockpit.goals': 'Goals',
    'v3.project.cockpit.adapters': 'Adapters:',
    'v3.project.cockpit.openTopology': 'Open 10-board topology',
    'v3.project.mode.default': 'Standard route and role thresholds',
    'v3.project.mode.tier2': 'Low-cost / free online models',
    'v3.project.mode.tier3': 'Local fallback and offline runner',
    'v3.project.mode.custom': 'Custom node overrides in models.json',
    'v3.project.passport.title': 'Workspace Passport',
    'v3.project.passport.name': 'Project',
    'v3.project.passport.language': 'Language',
    'v3.project.passport.protocol': 'Protocol version',
    'v3.project.passport.models': 'Models / Providers',
    'v3.project.passport.ramDrive': 'RAM Drive',
    'v3.project.passport.quarantine': 'Quarantine dir',
    'v3.project.env.title': '.env Keys (names only \u00b7 Prohibition 15)',
    'v3.project.env.count': '{count} keys',
    'v3.project.env.empty': 'No environment keys declared in models.json.',
    'v3.project.env.note': 'Secret values are never read or rendered. Edit credentials only in .env or VARS/credentials.md.',
    'v3.project.adapters.title': 'Adapters & Engines ({count})',
    'v3.project.adapters.sub': 'Live slice from .forma/engines.json and project/config/models.json',
    'v3.project.adapters.empty': 'No engine adapters detected in workspace.',
    'v3.project.adapters.cards': 'Cards',
    'v3.project.adapters.attempts': 'Attempts',
    'v3.project.adapters.tokens': 'Tokens',
    'v3.project.adapters.matrixTitle': 'Engine Defaults & Status',
    'v3.project.hygiene.score': 'Hygiene Score',
    'v3.project.hygiene.clean': 'Core Cleanliness',
    'v3.project.hygiene.guards': 'Guard Events',
    'v3.project.hygiene.exemptions': 'Exemptions',
    'v3.project.hygiene.checksTitle': 'Hygiene & Clean Zone Checks',
    'v3.project.hygiene.guardsTitle': 'Guard Triggers (guard-events.jsonl)',
    'v3.project.hygiene.violationsTitle': 'Active Hygiene Violations',
    'v3.project.hygiene.noViolations': 'Zero hygiene violations detected.',
    'v3.project.hygiene.exemptionsTitle': 'Documented HYGIENE.json Exemptions',
    'v3.project.hygiene.noExemptions': 'No exemptions configured in HYGIENE.json.',
    'v3.project.releases.title': 'Protocol Release History',
    'v3.project.releases.showing': 'Showing {shown} of {total} releases',
    'v3.project.releases.searchPh': 'Filter by version or text...',
    'v3.project.releases.empty': 'No releases match the current filter.',
    'v3.project.releases.latest': 'LATEST',
    'v3.project.settings.thresholdsTitle': 'Thresholds & Intervals (PROJECT.md)',
    'v3.project.settings.attempts': 'Attempts per task (k:attempts)',
    'v3.project.settings.volume': 'Cycle volume per epic (k:volume)',
    'v3.project.settings.parallel': 'Parallel Run jobs',
    'v3.project.settings.kitCap': 'Kit batch cap',
    'v3.project.settings.archivistInt': 'Archivist interval',
    'v3.project.settings.hygieneInt': 'Hygiene interval',
    'v3.project.settings.boardsTitle': '10 Workshop Boards (boards.json)',
    'v3.project.topology.title': '10-Board Protocol Topology',
    'v3.project.topology.sub': '5 Wu-Xing nodes + 5 helper workshops \u00b7 stage chains and approval modes',
    'v3.project.tbl.check': 'Check',
    'v3.project.tbl.status': 'Status',
    'v3.project.tbl.details': 'Details',
    'v3.project.tbl.code': 'Code',
    'v3.project.tbl.epic': 'Epic',
    'v3.project.tbl.curator': 'Owner',
    'v3.project.tbl.mode': 'Approval mode',
    'v3.project.tbl.chain': 'Stage chain',
    'v3.project.tbl.engine': 'Engine',
    'v3.project.tbl.zone': 'Zone',
    'v3.project.tbl.model': 'Default model',
    'v3.project.tbl.plan': 'Plan',
    'v3.project.health.title': 'Telemetry Health & Live Gates',
    'v3.project.health.sub': 'Token / time / cache coverage, unknown share, log freshness, and red/yellow board gates',
    'v3.project.health.tokCov': 'Token coverage',
    'v3.project.health.timeCov': 'Time coverage',
    'v3.project.health.cacheCov': 'Cache coverage',
    'v3.project.health.unknownShare': 'Unknown share',
    'v3.project.health.logsTitle': 'Log freshness (/api/status)',
    'v3.project.health.gatesTitle': 'Live gates traffic light',
    'v3.project.health.redGates': 'Red gates',
    'v3.project.health.yellowGates': 'Yellow gates',
    'v3.project.health.findings': 'Board findings',
    'v3.project.health.failedRuns': 'Failed runs',
    'v3.project.health.blocks24h': 'Guard blocks (24h)',
    'v3.project.health.warnings': 'Board warnings',
    'v3.project.health.fresh': 'FRESH',
    'v3.project.health.stale': 'STALE',
    'v3.project.health.missing': 'MISSING',
    'v3.project.health.ok': 'HEALTHY',
    'v3.project.health.warn': 'ATTENTION',
    'v3.project.health.red': 'RED GATE'
  };

  var DICT_RU = {
    'v3.docs.archBadge': '2 \u00b7 Archivist',
    'v3.docs.archErrorBadge': '\u041e\u0448\u0438\u0431\u043a\u0430 Archivist',
    'v3.docs.sectionsLabel': '10 \u0440\u0430\u0437\u0434\u0435\u043b\u043e\u0432',
    'v3.docs.docsUnit': '\u0434\u043e\u043a.',
    'v3.docs.expLabel': '\u041e\u043f\u044b\u0442',
    'v3.docs.adrLabel': 'ADR',
    'v3.docs.livingLabel': '\u0416\u0443\u0440\u043d\u0430\u043b\u044b',
    'v3.docs.draftsLabel': '\u0427\u0435\u0440\u043d\u043e\u0432\u0438\u043a\u0438',
    'v3.docs.queuedLabel': '\u0412 \u043e\u0447\u0435\u0440\u0435\u0434\u0438',
    'v3.docs.coverageLabel': '\u041f\u043e\u043a\u0440\u044b\u0442\u0438\u0435 \u0434\u043b\u044f \u0448\u0430\u0431\u043b\u043e\u043d\u0430',
    'v3.docs.coverageTitle': '\u041f\u043e\u043a\u0440\u044b\u0442\u0438\u0435 \u043f\u043e\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0451\u043d\u043d\u043e\u0433\u043e \u043e\u043f\u044b\u0442\u0430 \u0434\u043b\u044f \u044d\u043a\u0441\u043f\u043e\u0440\u0442\u0430 \u043f\u0435\u0440\u0435\u043d\u043e\u0441\u0438\u043c\u043e\u0433\u043e \u0448\u0430\u0431\u043b\u043e\u043d\u0430',
    'v3.docs.title': '\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f',
    'v3.docs.searchPlaceholder': '\u0416\u0438\u0432\u043e\u0439 \u043f\u043e\u0438\u0441\u043a \u043f\u043e \u0440\u0430\u0437\u0434\u0435\u043b\u0430\u043c, \u043e\u043f\u044b\u0442\u0443, ADR \u0438 \u0442\u0435\u043a\u0441\u0442\u0443...',
    'v3.docs.clearSearch': '\u041e\u0447\u0438\u0441\u0442\u0438\u0442\u044c \u043f\u043e\u0438\u0441\u043a',
    'v3.docs.book.experience': '\u041e\u043f\u044b\u0442',
    'v3.docs.book.engine': '\u0414\u0432\u0438\u0436\u043e\u043a',
    'v3.docs.book.drafts': '\u0427\u0435\u0440\u043d\u043e\u0432\u0438\u043a\u0438',
    'v3.docs.scope.project': '\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f \u043f\u043e \u043f\u0440\u043e\u0435\u043a\u0442\u0443',
    'v3.docs.scope.engine': '\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f \u043f\u043e \u0434\u0432\u0438\u0436\u043a\u0443',
    'v3.docs.sub.all': '\u0412\u0441\u0435',
    'v3.docs.sub.adr': 'ADR \u00b7 \u0420\u0435\u0448\u0435\u043d\u0438\u044f',
    'v3.docs.badgeEngine': '\u041c\u0430\u043d\u0443\u0430\u043b \u0434\u0432\u0438\u0436\u043a\u0430',
    'v3.docs.badgeDraft': '\u0427\u0435\u0440\u043d\u043e\u0432\u0438\u043a',
    'v3.docs.engineLang': '\u042f\u0437\u044b\u043a \u043c\u0430\u043d\u0443\u0430\u043b\u0430',
    'v3.docs.engineMeta': '\u041c\u0430\u043d\u0443\u0430\u043b\u044b \u043f\u0440\u043e\u0442\u043e\u043a\u043e\u043b\u0430 (.forma/manual/)',
    'v3.docs.sec.drafts': '\u0427\u0435\u0440\u043d\u043e\u0432\u0438\u043a\u0438 (project/docs/_drafts/)',
    'v3.docs.softContrast': '\u041c\u044f\u0433\u043a\u0438\u0439 \u043a\u043e\u043d\u0442\u0440\u0430\u0441\u0442 \u0447\u0442\u0435\u043d\u0438\u044f',
    'v3.docs.metaQueue': '\u041e\u0447\u0435\u0440\u0435\u0434\u044c \u0434\u043e\u043a\u043e\u0432',
    'v3.docs.metaUpdated': '\u041e\u0431\u043d\u043e\u0432\u043b\u0435\u043d\u043e',
    'v3.docs.navSummaryDefault': '10 \u0440\u0430\u0437\u0434\u0435\u043b\u043e\u0432 + \u043e\u043f\u044b\u0442 + ADR',
    'v3.docs.navMatches': '\u0421\u043e\u0432\u043f\u0430\u0434\u0435\u043d\u0438\u0439: {count}',
    'v3.docs.navPages': '{count} \u0441\u0442\u0440.',
    'v3.docs.expandAll': '\u0420\u0430\u0437\u0432\u0435\u0440\u043d\u0443\u0442\u044c',
    'v3.docs.collapseAll': '\u0421\u0432\u0435\u0440\u043d\u0443\u0442\u044c',
    'v3.docs.tocTitle': '\u041d\u0430 \u044d\u0442\u043e\u0439 \u0441\u0442\u0440\u0430\u043d\u0438\u0446\u0435',
    'v3.docs.tocEmpty': '\u041d\u0430 \u044d\u0442\u043e\u0439 \u0441\u0442\u0440\u0430\u043d\u0438\u0446\u0435 \u043d\u0435\u0442 \u043f\u043e\u0434\u0437\u0430\u0433\u043e\u043b\u043e\u0432\u043a\u043e\u0432',
    'v3.docs.tocPages': '\u0421\u0442\u0440\u0430\u043d\u0438\u0446',
    'v3.docs.searchFound': '\u041f\u043e\u0438\u0441\u043a \u00ab{query}\u00bb \u2014 \u043d\u0430\u0439\u0434\u0435\u043d\u043e {found} \u0438\u0437 {total}',
    'v3.docs.noResults': '\u041d\u0438\u0447\u0435\u0433\u043e \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u043e. \u041f\u043e\u043f\u0440\u043e\u0431\u0443\u0439\u0442\u0435 \u0434\u0440\u0443\u0433\u043e\u0439 \u0437\u0430\u043f\u0440\u043e\u0441.',
    'v3.docs.noDocsTitle': '\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u044b \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u044b',
    'v3.docs.noDocsDesc': '\u041e\u0447\u0438\u0441\u0442\u0438\u0442\u0435 \u043f\u043e\u0438\u0441\u043a \u0438\u043b\u0438 \u0432\u044b\u0431\u0435\u0440\u0438\u0442\u0435 \u0434\u0440\u0443\u0433\u0443\u044e \u043a\u043d\u0438\u0433\u0443 \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u0438.',
    'v3.docs.dividerExpAdr': '\u041e\u043f\u044b\u0442 \u0438 \u0430\u0440\u0445\u0438\u0442\u0435\u043a\u0442\u0443\u0440\u043d\u044b\u0435 \u0440\u0435\u0448\u0435\u043d\u0438\u044f',
    'v3.docs.badgeExp': '\u041e\u043f\u044b\u0442 \u043f\u0440\u043e\u0435\u043a\u0442\u0430',
    'v3.docs.badgeAdr': 'ADR \u00b7 \u0440\u0435\u0448\u0435\u043d\u0438\u0435',
    'v3.docs.wordsUnit': '\u0441\u043b\u043e\u0432',
    'v3.docs.minUnit': '\u043c\u0438\u043d',
    'v3.docs.prev': '\u041d\u0430\u0437\u0430\u0434',
    'v3.docs.next': '\u0414\u0430\u043b\u0435\u0435',
    'v3.docs.copy': '\u041a\u043e\u043f\u0438\u0440\u043e\u0432\u0430\u0442\u044c',
    'v3.docs.copied': '\u0421\u043a\u043e\u043f\u0438\u0440\u043e\u0432\u0430\u043d\u043e',
    'v3.docs.anchorLabel': '\u042f\u043a\u043e\u0440\u044c',
    'v3.docs.sec.experience': '\u041e\u043f\u044b\u0442 \u043f\u0440\u043e\u0435\u043a\u0442\u0430 (project/experience/)',
    'v3.docs.sec.adr': 'ADR \u00b7 \u0410\u0440\u0445\u0438\u0442\u0435\u043a\u0442\u0443\u0440\u043d\u044b\u0435 \u0440\u0435\u0448\u0435\u043d\u0438\u044f',
    'v3.docs.sec.root': '\u041a\u043e\u0440\u0435\u043d\u044c \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u0438',
    'v3.docs.metaSummaryTitle': '\u041c\u0435\u0442\u0430\u0434\u0430\u043d\u043d\u044b\u0435 \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430',
    'v3.docs.metaPath': '\u041f\u0443\u0442\u044c',
    'v3.docs.metaSection': '\u0420\u0430\u0437\u0434\u0435\u043b',
    'v3.docs.metaSize': '\u0420\u0430\u0437\u043c\u0435\u0440',
    'v3.docs.metaOfflineNote': '\u041e\u0442\u043e\u0431\u0440\u0430\u0436\u0430\u0435\u0442\u0441\u044f \u043b\u043e\u043a\u0430\u043b\u044c\u043d\u043e \u0431\u0435\u0437 \u0432\u043d\u0435\u0448\u043d\u0438\u0445 CDN. \u041f\u043e\u043b\u043d\u044b\u0439 \u0442\u0435\u043a\u0441\u0442 Markdown \u0437\u0430\u0433\u0440\u0443\u0436\u0430\u0435\u0442\u0441\u044f \u0438\u0437 \u0440\u0430\u0431\u043e\u0447\u0435\u0439 \u0434\u0438\u0440\u0435\u043a\u0442\u043e\u0440\u0438\u0438 \u043f\u0440\u0438 \u0440\u0430\u0431\u043e\u0442\u0435 \u0441 \u0441\u0435\u0440\u0432\u0435\u0440\u043e\u043c.',
    'v3.project.titlePrefix': '\u041f\u0440\u043e\u0435\u043a\u0442',
    'v3.project.consoleSub': 'v{version} \u00b7 \u0442\u0451\u043c\u043d\u0430\u044f \u043a\u043e\u043d\u0441\u043e\u043b\u044c',
    'v3.project.subtab.overview': '\u041e\u0431\u0437\u043e\u0440 \u0438 \u0441\u043e\u0441\u0442\u043e\u044f\u043d\u0438\u0435',
    'v3.project.subtab.adapters': '\u0410\u0434\u0430\u043f\u0442\u0435\u0440\u044b \u0438 \u0434\u0432\u0438\u0436\u043a\u0438',
    'v3.project.subtab.hygiene': '\u0413\u0438\u0433\u0438\u0435\u043d\u0430 \u0438 \u0427\u0438\u0441\u0442\u043e\u0442\u0430',
    'v3.project.subtab.releases': '\u0420\u0435\u043b\u0438\u0437\u044b \u0438 \u0436\u0443\u0440\u043d\u0430\u043b',
    'v3.project.subtab.settings': '\u0423\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0438 \u043f\u0440\u043e\u0435\u043a\u0442\u0430',
    'v3.project.subtab.topology': '\u0422\u043e\u043f\u043e\u043b\u043e\u0433\u0438\u044f (10)',
    'v3.project.ram.label': 'RAM',
    'v3.project.ram.polling': '\u043e\u043f\u0440\u043e\u0441...',
    'v3.project.ram.mounted': '\u0421\u041c\u041e\u041d\u0422\u0418\u0420\u041e\u0412\u0410\u041d',
    'v3.project.ram.unmounted': '\u041d\u0415 \u0421\u041c\u041e\u041d\u0422\u0418\u0420\u041e\u0412\u0410\u041d',
    'v3.project.ram.offline': 'OFFLINE',
    'v3.project.ram.offlineShort': '\u043b\u043e\u043a\u0430\u043b\u044c\u043d\u043e (\u043d\u0435\u0442 /api/status)',
    'v3.project.ram.unmountedShort': '\u043d\u0435 \u0441\u043c\u043e\u043d\u0442\u0438\u0440\u043e\u0432\u0430\u043d',
    'v3.project.ram.monitorTitle': '\u041c\u043e\u043d\u0438\u0442\u043e\u0440\u0438\u043d\u0433 RAM-\u0434\u0438\u0441\u043a\u0430 (live)',
    'v3.project.ram.monitorSub': '\u0416\u0438\u0432\u043e\u0439 \u043e\u043f\u0440\u043e\u0441 GET /api/status \u043a\u0430\u0436\u0434\u044b\u0435 5 \u0441\u0435\u043a \u00b7 temp / test-parallel / quarantine',
    'v3.project.ram.refresh': '\u041e\u0431\u043d\u043e\u0432\u0438\u0442\u044c',
    'v3.project.ram.lastPoll': '\u041f\u043e\u0441\u043b\u0435\u0434\u043d\u0438\u0439 \u043e\u043f\u0440\u043e\u0441: {time}',
    'v3.project.ram.notPolled': '\u041e\u043f\u0440\u043e\u0441 \u0435\u0449\u0451 \u043d\u0435 \u0437\u0430\u0432\u0435\u0440\u0448\u0451\u043d',
    'v3.project.ram.usedSub': '\u0417\u0430\u043d\u044f\u0442\u043e {pct}% \u00b7 \u0434\u0438\u0441\u043a {drive}',
    'v3.project.ram.offlineSub': '\u042d\u043d\u0434\u043f\u043e\u0438\u043d\u0442 /api/status \u043d\u0435\u0434\u043e\u0441\u0442\u0443\u043f\u0435\u043d (\u0441\u0442\u0430\u0442\u0438\u0447\u0435\u0441\u043a\u0438\u0439 \u0444\u0430\u0439\u043b \u0438\u043b\u0438 \u0441\u0435\u0440\u0432\u0435\u0440 \u043e\u0441\u0442\u0430\u043d\u043e\u0432\u043b\u0435\u043d). \u0410\u0432\u0442\u043e\u043e\u043f\u0440\u043e\u0441 \u043a\u0430\u0436\u0434\u044b\u0435 5 \u0441\u0435\u043a.',
    'v3.project.ram.waitingSub': '\u041e\u0436\u0438\u0434\u0430\u043d\u0438\u0435 \u043e\u0442\u0432\u0435\u0442\u0430 \u043e\u0442 \u0436\u0438\u0432\u043e\u0433\u043e \u0441\u0435\u0440\u0432\u0435\u0440\u0430 /api/status...',
    'v3.project.ram.notConfigured': '\u041d\u0435 \u043d\u0430\u0441\u0442\u0440\u043e\u0435\u043d',
    'v3.project.kpi.protocol': '\u041f\u0440\u043e\u0442\u043e\u043a\u043e\u043b',
    'v3.project.kpi.boards': '\u0414\u043e\u0441\u043a\u0438 / \u042d\u043f\u0438\u043a\u0438',
    'v3.project.kpi.boardsSub': '5 \u0443\u0437\u043b\u043e\u0432 + 5 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432 \u00b7 boards.json',
    'v3.project.kpi.cards': '\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0438',
    'v3.project.kpi.cardsSub': '{done} \u0433\u043e\u0442\u043e\u0432\u043e \u00b7 {active} \u0430\u043a\u0442\u0438\u0432\u043d\u043e',
    'v3.project.kpi.thresholds': '\u041f\u043e\u0440\u043e\u0433\u0438 \u0446\u0438\u043a\u043b\u0430',
    'v3.project.kpi.thresholdsSub': '\u043f\u043e\u043f\u044b\u0442\u043a\u0438 / \u043e\u0431\u044a\u0451\u043c \u00b7 \u0434\u043e {parallel} \u043f\u0430\u0440\u0430\u043b\u043b\u0435\u043b\u044c\u043d\u043e',
    'v3.project.kpi.cleanZone': '\u0427\u0438\u0441\u0442\u0430\u044f \u0437\u043e\u043d\u0430',
    'v3.project.kpi.cleanZoneSub': '{guards} \u0441\u0442\u0440\u0430\u0436\u0435\u0439 \u00b7 {events} \u0441\u043e\u0431\u044b\u0442\u0438\u0439',
    'v3.project.kpi.ram': 'RAM-\u0434\u0438\u0441\u043a',
    'v3.project.cockpit.title': '\u0413\u043e\u0442\u043e\u0432\u043d\u043e\u0441\u0442\u044c \u043a \u0437\u0430\u043f\u0443\u0441\u043a\u0443 (Startup Readiness)',
    'v3.project.cockpit.sub': '\u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d\u043e {score}/8 \u043f\u0443\u043d\u043a\u0442\u043e\u0432',
    'v3.project.cockpit.executors': '\u0418\u0441\u043f\u043e\u043b\u043d\u0438\u0442\u0435\u043b\u0438',
    'v3.project.cockpit.sessionCtx': '\u041a\u043e\u043d\u0442\u0435\u043a\u0441\u0442 \u0441\u0435\u0441\u0441\u0438\u0438',
    'v3.project.cockpit.goals': '\u0426\u0435\u043b\u0438',
    'v3.project.cockpit.adapters': '\u0410\u0434\u0430\u043f\u0442\u0435\u0440\u044b:',
    'v3.project.cockpit.openTopology': '\u041e\u0442\u043a\u0440\u044b\u0442\u044c \u0442\u043e\u043f\u043e\u043b\u043e\u0433\u0438\u044e 10 \u0434\u043e\u0441\u043e\u043a',
    'v3.project.mode.default': '\u0421\u0442\u0430\u043d\u0434\u0430\u0440\u0442\u043d\u044b\u0439 \u043c\u0430\u0440\u0448\u0440\u0443\u0442 \u0438 \u043f\u043e\u0440\u043e\u0433\u0438 \u0440\u043e\u043b\u0435\u0439',
    'v3.project.mode.tier2': '\u0411\u0435\u0441\u043f\u043b\u0430\u0442\u043d\u044b\u0435 / \u044d\u043a\u043e\u043d\u043e\u043c\u0438\u0447\u043d\u044b\u0435 \u043e\u043d\u043b\u0430\u0439\u043d-\u043c\u043e\u0434\u0435\u043b\u0438',
    'v3.project.mode.tier3': '\u041b\u043e\u043a\u0430\u043b\u044c\u043d\u044b\u0439 fallback \u0438 offline-\u0440\u0430\u043d\u043d\u0435\u0440',
    'v3.project.mode.custom': '\u0420\u0443\u0447\u043d\u044b\u0435 \u043f\u0435\u0440\u0435\u043e\u043f\u0440\u0435\u0434\u0435\u043b\u0435\u043d\u0438\u044f \u0443\u0437\u043b\u043e\u0432 \u0432 models.json',
    'v3.project.passport.title': '\u041f\u0430\u0441\u043f\u043e\u0440\u0442 \u043f\u0440\u043e\u0435\u043a\u0442\u0430',
    'v3.project.passport.name': '\u041f\u0440\u043e\u0435\u043a\u0442',
    'v3.project.passport.language': '\u042f\u0437\u044b\u043a',
    'v3.project.passport.protocol': '\u0412\u0435\u0440\u0441\u0438\u044f \u043f\u0440\u043e\u0442\u043e\u043a\u043e\u043b\u0430',
    'v3.project.passport.models': '\u041c\u043e\u0434\u0435\u043b\u0438 / \u041f\u0440\u043e\u0432\u0430\u0439\u0434\u0435\u0440\u044b',
    'v3.project.passport.ramDrive': 'RAM-\u0434\u0438\u0441\u043a',
    'v3.project.passport.quarantine': '\u041a\u0430\u0442\u0430\u043b\u043e\u0433 \u043a\u0430\u0440\u0430\u043d\u0442\u0438\u043d\u0430',
    'v3.project.env.title': '\u041a\u043b\u044e\u0447\u0438 .env (\u0442\u043e\u043b\u044c\u043a\u043e \u0438\u043c\u0435\u043d\u0430 \u00b7 \u0417\u0430\u043f\u0440\u0435\u0442 15)',
    'v3.project.env.count': '{count} \u043a\u043b\u044e\u0447\u0435\u0439',
    'v3.project.env.empty': '\u0412 models.json \u043d\u0435 \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d\u044b \u043f\u0435\u0440\u0435\u043c\u0435\u043d\u043d\u044b\u0435 \u043e\u043a\u0440\u0443\u0436\u0435\u043d\u0438\u044f.',
    'v3.project.env.note': '\u0417\u043d\u0430\u0447\u0435\u043d\u0438\u044f \u0441\u0435\u043a\u0440\u0435\u0442\u043e\u0432 \u043d\u0438\u043a\u043e\u0433\u0434\u0430 \u043d\u0435 \u0447\u0438\u0442\u0430\u044e\u0442\u0441\u044f \u0438 \u043d\u0435 \u0432\u044b\u0432\u043e\u0434\u044f\u0442\u0441\u044f. \u041f\u0440\u0430\u0432\u043a\u0438 \u2014 \u0442\u043e\u043b\u044c\u043a\u043e \u0432 .env \u0438\u043b\u0438 VARS/credentials.md.',
    'v3.project.adapters.title': '\u0410\u0434\u0430\u043f\u0442\u0435\u0440\u044b \u0438 \u0434\u0432\u0438\u0436\u043a\u0438 ({count})',
    'v3.project.adapters.sub': '\u0416\u0438\u0432\u043e\u0439 \u0441\u0440\u0435\u0437 \u0438\u0437 .forma/engines.json \u0438 project/config/models.json',
    'v3.project.adapters.empty': '\u0412 \u0440\u0430\u0431\u043e\u0447\u0435\u043c \u043f\u0440\u043e\u0441\u0442\u0440\u0430\u043d\u0441\u0442\u0432\u0435 \u043d\u0435 \u043e\u0431\u043d\u0430\u0440\u0443\u0436\u0435\u043d\u043e \u0430\u0434\u0430\u043f\u0442\u0435\u0440\u043e\u0432 \u0434\u0432\u0438\u0436\u043a\u043e\u0432.',
    'v3.project.adapters.cards': '\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0438',
    'v3.project.adapters.attempts': '\u041f\u043e\u043f\u044b\u0442\u043a\u0438',
    'v3.project.adapters.tokens': '\u0422\u043e\u043a\u0435\u043d\u044b',
    'v3.project.adapters.matrixTitle': '\u0414\u0432\u0438\u0436\u043a\u0438 \u0438 \u043c\u043e\u0434\u0435\u043b\u0438 \u043f\u043e \u0443\u043c\u043e\u043b\u0447\u0430\u043d\u0438\u044e',
    'v3.project.hygiene.score': '\u0418\u043d\u0434\u0435\u043a\u0441 \u0433\u0438\u0433\u0438\u0435\u043d\u044b',
    'v3.project.hygiene.clean': '\u0427\u0438\u0441\u0442\u043e\u0442\u0430 \u044f\u0434\u0440\u0430',
    'v3.project.hygiene.guards': '\u0421\u0440\u0430\u0431\u0430\u0442\u044b\u0432\u0430\u043d\u0438\u044f \u0441\u0442\u0440\u0430\u0436\u0435\u0439',
    'v3.project.hygiene.exemptions': '\u0418\u0441\u043a\u043b\u044e\u0447\u0435\u043d\u0438\u044f',
    'v3.project.hygiene.checksTitle': '\u041f\u0440\u043e\u0432\u0435\u0440\u043a\u0438 \u0433\u0438\u0433\u0438\u0435\u043d\u044b \u0438 \u0447\u0438\u0441\u0442\u043e\u0439 \u0437\u043e\u043d\u044b',
    'v3.project.hygiene.guardsTitle': '\u0421\u0440\u0430\u0431\u0430\u0442\u044b\u0432\u0430\u043d\u0438\u044f \u0441\u0442\u0440\u0430\u0436\u0435\u0439 (guard-events.jsonl)',
    'v3.project.hygiene.violationsTitle': '\u0410\u043a\u0442\u0438\u0432\u043d\u044b\u0435 \u043d\u0430\u0440\u0443\u0448\u0435\u043d\u0438\u044f \u0433\u0438\u0433\u0438\u0435\u043d\u044b',
    'v3.project.hygiene.noViolations': '\u041d\u0430\u0440\u0443\u0448\u0435\u043d\u0438\u0439 \u0433\u0438\u0433\u0438\u0435\u043d\u044b \u043d\u0435 \u043e\u0431\u043d\u0430\u0440\u0443\u0436\u0435\u043d\u043e.',
    'v3.project.hygiene.exemptionsTitle': '\u0417\u0430\u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0438\u0440\u043e\u0432\u0430\u043d\u043d\u044b\u0435 \u0438\u0441\u043a\u043b\u044e\u0447\u0435\u043d\u0438\u044f HYGIENE.json',
    'v3.project.hygiene.noExemptions': '\u0418\u0441\u043a\u043b\u044e\u0447\u0435\u043d\u0438\u044f \u0432 HYGIENE.json \u043d\u0435 \u0437\u0430\u0434\u0430\u043d\u044b.',
    'v3.project.releases.title': '\u0418\u0441\u0442\u043e\u0440\u0438\u044f \u0440\u0435\u043b\u0438\u0437\u043e\u0432 \u043f\u0440\u043e\u0442\u043e\u043a\u043e\u043b\u0430',
    'v3.project.releases.showing': '\u041f\u043e\u043a\u0430\u0437\u0430\u043d\u043e {shown} \u0438\u0437 {total} \u0440\u0435\u043b\u0438\u0437\u043e\u0432',
    'v3.project.releases.searchPh': '\u0424\u0438\u043b\u044c\u0442\u0440 \u043f\u043e \u0432\u0435\u0440\u0441\u0438\u0438 \u0438\u043b\u0438 \u0442\u0435\u043a\u0441\u0442\u0443...',
    'v3.project.releases.empty': '\u0420\u0435\u043b\u0438\u0437\u044b \u043f\u043e \u0437\u0430\u043f\u0440\u043e\u0441\u0443 \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u044b.',
    'v3.project.releases.latest': '\u0410\u041a\u0422\u0423\u0410\u041b\u042c\u041d\u042b\u0419',
    'v3.project.settings.thresholdsTitle': '\u041f\u043e\u0440\u043e\u0433\u0438 \u0438 \u0438\u043d\u0442\u0435\u0440\u0432\u0430\u043b\u044b (PROJECT.md)',
    'v3.project.settings.attempts': '\u041f\u043e\u043f\u044b\u0442\u043e\u043a \u043d\u0430 \u0437\u0430\u0434\u0430\u0447\u0443 (k:attempts)',
    'v3.project.settings.volume': '\u041e\u0431\u044a\u0451\u043c \u043a\u0440\u0443\u0433\u0430 \u043d\u0430 \u044d\u043f\u0438\u043a (k:volume)',
    'v3.project.settings.parallel': '\u041f\u0430\u0440\u0430\u043b\u043b\u0435\u043b\u0438\u0437\u043c Run',
    'v3.project.settings.kitCap': '\u041f\u043e\u0442\u043e\u043b\u043e\u043a \u043f\u0430\u043a\u0435\u0442\u0430 Kit',
    'v3.project.settings.archivistInt': '\u0418\u043d\u0442\u0435\u0440\u0432\u0430\u043b Archivist',
    'v3.project.settings.hygieneInt': '\u0418\u043d\u0442\u0435\u0440\u0432\u0430\u043b \u0433\u0438\u0433\u0438\u0435\u043d\u044b',
    'v3.project.settings.boardsTitle': '10 \u0434\u043e\u0441\u043e\u043a-\u0446\u0435\u0445\u043e\u0432 (boards.json)',
    'v3.project.topology.title': '\u0422\u043e\u043f\u043e\u043b\u043e\u0433\u0438\u044f 10 \u0434\u043e\u0441\u043e\u043a \u043f\u0440\u043e\u0442\u043e\u043a\u043e\u043b\u0430',
    'v3.project.topology.sub': '5 \u0443\u0437\u043b\u043e\u0432 \u0423-\u0421\u0438\u043d + 5 \u0446\u0435\u0445\u043e\u0432-\u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432 \u00b7 \u0446\u0435\u043f\u043e\u0447\u043a\u0438 \u0441\u0442\u0430\u0434\u0438\u0439 \u0438 \u0440\u0435\u0436\u0438\u043c\u044b \u043e\u0434\u043e\u0431\u0440\u0435\u043d\u0438\u044f',
    'v3.project.tbl.check': '\u041f\u0440\u043e\u0432\u0435\u0440\u043a\u0430',
    'v3.project.tbl.status': '\u0421\u0442\u0430\u0442\u0443\u0441',
    'v3.project.tbl.details': '\u0414\u0435\u0442\u0430\u043b\u0438',
    'v3.project.tbl.code': '\u041a\u043e\u0434',
    'v3.project.tbl.epic': '\u042d\u043f\u0438\u043a',
    'v3.project.tbl.curator': '\u041a\u0443\u0440\u0430\u0442\u043e\u0440',
    'v3.project.tbl.mode': '\u0420\u0435\u0436\u0438\u043c \u043e\u0434\u043e\u0431\u0440\u0435\u043d\u0438\u044f',
    'v3.project.tbl.chain': '\u0426\u0435\u043f\u043e\u0447\u043a\u0430 \u0441\u0442\u0430\u0434\u0438\u0439',
    'v3.project.tbl.engine': '\u0414\u0432\u0438\u0436\u043e\u043a',
    'v3.project.tbl.zone': '\u0417\u043e\u043d\u0430',
    'v3.project.tbl.model': '\u041c\u043e\u0434\u0435\u043b\u044c \u043f\u043e \u0443\u043c\u043e\u043b\u0447\u0430\u043d\u0438\u044e',
    'v3.project.tbl.plan': '\u041f\u043b\u0430\u043d',
    'v3.project.health.title': '\u0417\u0434\u043e\u0440\u043e\u0432\u044c\u0435 \u0442\u0435\u043b\u0435\u043c\u0435\u0442\u0440\u0438\u0438 \u0438 \u0436\u0438\u0432\u044b\u0435 \u0433\u0435\u0439\u0442\u044b',
    'v3.project.health.sub': '\u041f\u043e\u043a\u0440\u044b\u0442\u0438\u0435 \u0442\u043e\u043a\u0435\u043d\u043e\u0432 / \u0432\u0440\u0435\u043c\u0435\u043d\u0438 / \u043a\u044d\u0448\u0430, \u0434\u043e\u043b\u044f unknown, \u0441\u0432\u0435\u0436\u0435\u0441\u0442\u044c \u0436\u0443\u0440\u043d\u0430\u043b\u043e\u0432 \u0438 \u0441\u0432\u0435\u0442\u043e\u0444\u043e\u0440 \u0433\u0435\u0439\u0442\u043e\u0432',
    'v3.project.health.tokCov': '\u041f\u043e\u043a\u0440\u044b\u0442\u0438\u0435 \u0442\u043e\u043a\u0435\u043d\u043e\u0432',
    'v3.project.health.timeCov': '\u041f\u043e\u043a\u0440\u044b\u0442\u0438\u0435 \u0432\u0440\u0435\u043c\u0435\u043d\u0438',
    'v3.project.health.cacheCov': '\u041f\u043e\u043a\u0440\u044b\u0442\u0438\u0435 \u043a\u044d\u0448\u0430',
    'v3.project.health.unknownShare': '\u0414\u043e\u043b\u044f unknown',
    'v3.project.health.logsTitle': '\u0421\u0432\u0435\u0436\u0435\u0441\u0442\u044c \u0436\u0443\u0440\u043d\u0430\u043b\u043e\u0432 (/api/status)',
    'v3.project.health.gatesTitle': '\u0421\u0432\u0435\u0442\u043e\u0444\u043e\u0440 \u0436\u0438\u0432\u044b\u0445 \u0433\u0435\u0439\u0442\u043e\u0432',
    'v3.project.health.redGates': '\u041a\u0440\u0430\u0441\u043d\u044b\u0435 \u0433\u0435\u0439\u0442\u044b',
    'v3.project.health.yellowGates': '\u0416\u0451\u043b\u0442\u044b\u0435 \u0433\u0435\u0439\u0442\u044b',
    'v3.project.health.findings': '\u041d\u0430\u0445\u043e\u0434\u043a\u0438 \u0434\u043e\u0441\u043a\u0438',
    'v3.project.health.failedRuns': '\u0421\u0431\u043e\u0438 \u0437\u0430\u043f\u0443\u0441\u043a\u043e\u0432',
    'v3.project.health.blocks24h': '\u0411\u043b\u043e\u043a\u0438 \u0441\u0442\u0440\u0430\u0436\u0435\u0439 (24\u0447)',
    'v3.project.health.warnings': '\u041f\u0440\u0435\u0434\u0443\u043f\u0440\u0435\u0436\u0434\u0435\u043d\u0438\u044f',
    'v3.project.health.fresh': '\u0421\u0412\u0415\u0416\u0418\u0419',
    'v3.project.health.stale': '\u0423\u0421\u0422\u0410\u0420\u0415\u041b',
    'v3.project.health.missing': '\u041d\u0415\u0422',
    'v3.project.health.ok': '\u041d\u041e\u0420\u041c\u0410',
    'v3.project.health.warn': '\u0412\u041d\u0418\u041c\u0410\u041d\u0418\u0415',
    'v3.project.health.red': '\u041a\u0420\u0410\u0421\u041d\u042b\u0419 \u0413\u0415\u0419\u0422'
  };

  if (root.FORMA_V3_SHELL && typeof root.FORMA_V3_SHELL.registerStrings === 'function') {
    root.FORMA_V3_SHELL.registerStrings('en', DICT_EN);
    root.FORMA_V3_SHELL.registerStrings('ru', DICT_RU);
  }

  var CANONICAL_SECTIONS = [
    { id: '01-analytics', titleEn: '1. Analytics & Value', titleRu: '1. \u0410\u043d\u0430\u043b\u0438\u0442\u0438\u043a\u0430 \u0438 \u0446\u0435\u043d\u043d\u043e\u0441\u0442\u044c' },
    { id: '02-structure', titleEn: '2. Structure & Documentation', titleRu: '2. \u0421\u0442\u0440\u0443\u043a\u0442\u0443\u0440\u0430 \u0438 \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f' },
    { id: '03-protocol', titleEn: '3. Protocol & Task Flow', titleRu: '3. \u041f\u0440\u043e\u0442\u043e\u043a\u043e\u043b \u0438 \u0437\u0430\u0434\u0430\u0447\u0438' },
    { id: '04-resources', titleEn: '4. Project Resources', titleRu: '4. \u0420\u0435\u0441\u0443\u0440\u0441\u044b \u043f\u0440\u043e\u0435\u043a\u0442\u0430' },
    { id: '05-balance', titleEn: '5. Form Balance', titleRu: '5. \u0411\u0430\u043b\u0430\u043d\u0441 \u0444\u043e\u0440\u043c\u044b' },
    { id: '06-discussion', titleEn: '6. Discussion & Slicing', titleRu: '6. \u0420\u0430\u0437\u0431\u043e\u0440 \u0434\u0435\u043b' },
    { id: '07-channels', titleEn: '7. Production Channels', titleRu: '7. \u041a\u0430\u043d\u0430\u043b\u044b \u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u0430' },
    { id: '08-competencies', titleEn: '8. Competency Segments', titleRu: '8. \u0421\u0435\u0433\u043c\u0435\u043d\u0442\u044b \u043a\u043e\u043c\u043f\u0435\u0442\u0435\u043d\u0446\u0438\u0439' },
    { id: '09-results', titleEn: '9. Goal Achievement', titleRu: '9. \u0414\u043e\u0441\u0442\u0438\u0436\u0435\u043d\u0438\u0435 \u0446\u0435\u043b\u0435\u0439' },
    { id: '10-template', titleEn: '10. Project Template', titleRu: '10. \u0428\u0430\u0431\u043b\u043e\u043d \u043f\u0440\u043e\u0435\u043a\u0442\u0430' }
  ];

  var CANONICAL_BOARDS = [
    { number: 1, code: 'analytics', owner: 'Broker', approvalMode: 'human_required', stageChain: ['spec:broker', 'kit:broker', 'run:broker', 'intent', 'human', 'core'] },
    { number: 2, code: 'structure', owner: 'Archivist', approvalMode: 'core_auto_human_on_alert', stageChain: ['spec:archivist', 'kit:archivist', 'run:archivist', 'core'] },
    { number: 3, code: 'protocol', owner: 'Kit', approvalMode: 'gateway_no_human', stageChain: ['spec:plumb', 'kit:kit', 'run:kit', 'role_quality_gate'] },
    { number: 4, code: 'resources', owner: 'Describer', approvalMode: 'core_auto_human_on_alert', stageChain: ['spec:cards', 'kit:describer', 'run:describer', 'core'] },
    { number: 5, code: 'balance', owner: 'Core', approvalMode: 'human_on_verdict', stageChain: ['spec:core', 'kit:core', 'run:core', 'human', 'core'] },
    { number: 6, code: 'discussion', owner: 'Spec', approvalMode: 'human_on_plan', stageChain: ['intent', 'spec', 'kit:spec', 'run:spec', 'intent', 'human', 'core'] },
    { number: 7, code: 'channels', owner: 'Run', approvalMode: 'human_on_accept', stageChain: ['spec:spec/intent', 'kit:plumb/kit?', 'run:run', 'intent', 'human', 'core'] },
    { number: 8, code: 'competencies', owner: 'Plumb', approvalMode: 'gateway_no_human', stageChain: ['spec:spec/kit', 'kit:plumb', 'run:plumb'] },
    { number: 9, code: 'results', owner: 'Intent', approvalMode: 'human_required', stageChain: ['intent', 'spec:intent', 'kit:intent', 'run:intent', 'intent', 'human', 'core'] },
    { number: 10, code: 'template', owner: 'Executor', approvalMode: 'core_only', stageChain: ['spec:core', 'kit:executor', 'run:executor', 'core'] }
  ];

  function tr(key, fallback, vars) {
    if (typeof root.v3t === 'function') {
      return root.v3t(key, fallback, vars);
    }
    var s = DICT_EN[key] || fallback || key;
    if (!vars) return String(s);
    return String(s).replace(/\{(\w+)\}/g, function (m, k) {
      return Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m;
    });
  }

  function esc(s) {
    return String(s == null ? '' : s)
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

  function getLang() {
    if (root.FORMA_V3_SHELL && typeof root.FORMA_V3_SHELL.getLang === 'function') {
      return root.FORMA_V3_SHELL.getLang();
    }
    return (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang === 'ru') ? 'ru' : 'en';
  }

  function readPref(key, fallback) {
    try {
      var v = localStorage.getItem(key);
      if (v !== null && v !== undefined && String(v).trim() !== '') return String(v);
    } catch (_e) { /* ignore */ }
    return fallback;
  }

  function writePref(key, val) {
    try {
      localStorage.setItem(key, String(val));
    } catch (_e) { /* ignore */ }
  }

  function slugify(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/[^a-z0-9\u0430-\u044f\u0451\-_\s]/gi, '')
      .trim()
      .replace(/\s+/g, '-') || 'sec';
  }

  function highlightText(text, query) {
    var safe = esc(text);
    var q = String(query || '').trim();
    if (!q || q.length < 2) return safe;
    var escQ = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    try {
      return safe.replace(new RegExp('(' + escQ + ')', 'gi'), '<mark class="v3-docs-mark">$1</mark>');
    } catch (_e) {
      return safe;
    }
  }

  function isSafeHref(url) {
    var u = String(url || '').trim();
    if (!u) return false;
    if (/^(?:javascript|data|vbscript):/i.test(u)) return false;
    return /^(?:https?:\/\/[^\s]+|#[^\s]*|\/[^\s]*|\.\.?\/[^\s]*|[a-z0-9._/-]+\.(?:md|html)(?:#[^\s]*)?)$/i.test(u);
  }

  function stripInlineMd(text) {
    return String(text || '')
      .replace(/`([^`\n]+)`/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/~~([^~]+)~~/g, '$1')
      .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:!?]|$)/g, '$1$2')
      .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .trim();
  }

  function inlineMd(text) {
    var s = esc(text);
    var codes = [];
    s = s.replace(/`([^`\n]+)`/g, function (_m, code) {
      codes.push('<code>' + code + '</code>');
      return '\u0000C' + (codes.length - 1) + '\u0000';
    });
    s = s.replace(/!\[([^\]]*)\]\(((?:[^()\s]+|\([^()\s]*\))+)\)/g, function (_m, alt, rawSrc) {
      if (!isSafeHref(rawSrc)) return alt;
      return '<img src="' + esc(rawSrc) + '" alt="' + alt + '" loading="lazy" style="max-width:100%;height:auto;border-radius:6px">';
    });
    s = s.replace(/\[([^\]]+)\]\(((?:[^()\s]+|\([^()\s]*\))+)\)/g, function (_m, label, rawUrl) {
      if (!isSafeHref(rawUrl)) return label;
      var ext = /^https?:\/\//i.test(rawUrl) ? ' target="_blank" rel="noopener noreferrer"' : '';
      return '<a href="' + esc(rawUrl) + '"' + ext + '>' + label + '</a>';
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    s = s.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>');
    s = s.replace(/\u0000C(\d+)\u0000/g, function (_m, idx) {
      return codes[Number(idx)] || '';
    });
    return s;
  }

  // Local XSS-safe Markdown renderer with TOC extraction (zero external CDN).
  function renderMarkdown(md) {
    var src = String(md || '').replace(/\r\n/g, '\n');
    var lines = src.split('\n');
    var out = [];
    var toc = [];
    var i = 0;

    function parseTableRow(line) {
      var raw = line.trim().replace(/^\|/, '').replace(/\|$/, '');
      var cells = [];
      var cur = '';
      var inCode = false;
      for (var ci = 0; ci < raw.length; ci += 1) {
        var ch = raw[ci];
        if (ch === '\\' && ci + 1 < raw.length && raw[ci + 1] === '|') {
          cur += '|';
          ci += 1;
        } else if (ch === '`') {
          inCode = !inCode;
          cur += ch;
        } else if (ch === '|' && !inCode) {
          cells.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      cells.push(cur.trim());
      return cells;
    }

    while (i < lines.length) {
      var line = lines[i];

      var fence = line.match(/^\s*```([a-z0-9_+-]*)\s*$/i);
      if (fence) {
        var lang = fence[1] || 'text';
        var buf = [];
        i += 1;
        while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) {
          buf.push(lines[i]);
          i += 1;
        }
        i += 1;
        var codeId = 'v3-code-' + out.length;
        out.push(
          '<div class="v3-docs-code-wrap">' +
            '<div class="v3-docs-code-head"><span>' + esc(lang) + '</span>' +
            '<button type="button" class="v3-docs-copy-btn" data-copy-target="' + codeId + '">' +
              esc(tr('v3.docs.copy', 'Copy')) +
            '</button></div>' +
            '<pre><code id="' + codeId + '">' + esc(buf.join('\n')) + '</code></pre>' +
          '</div>'
        );
        continue;
      }

      if (/^\s*<!--/.test(line)) {
        if (/-->\s*$/.test(line)) {
          i += 1;
          continue;
        }
        while (i < lines.length && !/-->/.test(lines[i])) {
          i += 1;
        }
        i += 1;
        continue;
      }

      if (!line.trim()) {
        i += 1;
        continue;
      }

      if (/^\s*(?:---+|___+|\*\*\*+)\s*$/.test(line)) {
        out.push('<hr>');
        i += 1;
        continue;
      }

      var h = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
      if (h) {
        var lvl = h[1].length;
        var txt = h[2].trim();
        var id = slugify(txt) + '-' + toc.length;
        if (lvl >= 2 && lvl <= 3) toc.push({ lvl: lvl, text: stripInlineMd(txt), id: id });
        out.push(
          '<h' + lvl + ' id="' + esc(id) + '">' + inlineMd(txt) +
          (lvl >= 2
            ? '<a class="anchor" href="#' + esc(id) + '" data-toc-jump="' + esc(id) + '" aria-label="' + esc(tr('v3.docs.anchorLabel', 'Anchor')) + '">#</a>'
            : '') +
          '</h' + lvl + '>'
        );
        i += 1;
        continue;
      }

      if (/^\s*>\s?/.test(line)) {
        var qBuf = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
          qBuf.push(lines[i].replace(/^\s*>\s?/, ''));
          i += 1;
        }
        out.push('<blockquote>' + qBuf.map(function (q) {
          return q.trim() ? '<p>' + inlineMd(q) + '</p>' : '';
        }).join('') + '</blockquote>');
        continue;
      }

      if (line.indexOf('|') !== -1 && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(lines[i + 1])) {
        var head = parseTableRow(line);
        i += 2;
        var rows = [];
        while (i < lines.length && lines[i].trim() && lines[i].indexOf('|') !== -1) {
          rows.push(parseTableRow(lines[i]));
          i += 1;
        }
        out.push(
          '<div class="v3-md-tbl"><table><thead><tr>' +
          head.map(function (c) { return '<th>' + inlineMd(c) + '</th>'; }).join('') +
          '</tr></thead><tbody>' +
          rows.map(function (r) {
            return '<tr>' + head.map(function (_c, ci) { return '<td>' + inlineMd(r[ci] || '') + '</td>'; }).join('') + '</tr>';
          }).join('') +
          '</tbody></table></div>'
        );
        continue;
      }

      if (/^\s*[-*+]\s+/.test(line)) {
        var uItems = [];
        while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
          var indentMatch = lines[i].match(/^(\s*)/);
          var indentLen = indentMatch ? indentMatch[1].replace(/\t/g, '  ').length : 0;
          var depth = Math.min(4, Math.floor(indentLen / 2));
          var rawItem = lines[i].replace(/^\s*[-*+]\s+/, '');
          var padStyle = depth > 0 ? ' style="margin-left:' + (depth * 18) + 'px"' : '';
          var cb = rawItem.match(/^\[([ xX])\]\s+(.+)$/);
          if (cb) {
            var chk = cb[1].toLowerCase() === 'x' ? ' checked' : '';
            uItems.push('<li class="v3-task"' + padStyle + '><input type="checkbox" disabled' + chk + '>' + inlineMd(cb[2]) + '</li>');
          } else {
            uItems.push('<li' + padStyle + '>' + inlineMd(rawItem) + '</li>');
          }
          i += 1;
        }
        out.push('<ul>' + uItems.join('') + '</ul>');
        continue;
      }

      if (/^\s*\d+\.\s+/.test(line)) {
        var oItems = [];
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          var oIndentMatch = lines[i].match(/^(\s*)/);
          var oIndentLen = oIndentMatch ? oIndentMatch[1].replace(/\t/g, '  ').length : 0;
          var oDepth = Math.min(4, Math.floor(oIndentLen / 2));
          var oPadStyle = oDepth > 0 ? ' style="margin-left:' + (oDepth * 18) + 'px"' : '';
          oItems.push('<li' + oPadStyle + '>' + inlineMd(lines[i].replace(/^\s*\d+\.\s+/, '')) + '</li>');
          i += 1;
        }
        out.push('<ol>' + oItems.join('') + '</ol>');
        continue;
      }

      var pBuf = [line];
      i += 1;
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^(#{1,6}\s|```|\s*<!--|\s*>\s?|\s*[-*+]\s+|\s*\d+\.\s+|\s*---+$)/.test(lines[i]) &&
        !(lines[i].indexOf('|') !== -1 && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}:?\s*\|/.test(lines[i + 1]))
      ) {
        pBuf.push(lines[i]);
        i += 1;
      }
      out.push('<p>' + inlineMd(pBuf.join(' ')) + '</p>');
    }

    return { html: out.join('\n'), toc: toc };
  }

  /* ==========================================================================
     PART 1: DOCUMENTATION TAB (#view-docs) - 2 . Archivist
     ========================================================================== */

  var DOCS_STYLE_ID = 'v3-docs-inline-style';

  function ensureDocsStyles() {
    if (typeof document === 'undefined' || document.getElementById(DOCS_STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = DOCS_STYLE_ID;
    style.textContent = [
      '.v3-docs-shell{grid-template-rows:auto auto auto auto minmax(600px,calc(100vh - 210px));}',
      '@media(max-width:820px){.v3-docs-shell{grid-template-rows:auto auto auto auto auto;}}',
      '.v3-docs-bar{display:grid;grid-template-columns:minmax(210px,1fr) minmax(240px,440px) auto;align-items:center;gap:10px 16px;}',
      '.v3-docs-bar .docs-title-box{display:flex;align-items:center;gap:10px;min-width:0;}',
      '.v3-docs-bar .docs-ico{width:32px;height:32px;border-radius:9px;background:var(--card,#fffdf8);border:1px solid var(--line,#d8ccb5);display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;color:var(--winter,#2b5f8c);font-size:15px;box-shadow:0 1px 2px rgba(36,32,25,.06);}',
      '.v3-docs-bar .docs-title-text{display:flex;flex-direction:column;gap:2px;min-width:0;}',
      '.v3-docs-bar .docs-title-text strong{font-size:14px;font-weight:700;color:var(--ink,#242019);line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.v3-docs-bar .docs-title-text span{font-size:11.5px;color:var(--muted,#6e6250);line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.v3-docs-search-wrap{position:relative;display:flex;align-items:center;width:100%;}',
      '.v3-docs-search-wrap .docs-search-ico{position:absolute;left:11px;top:50%;transform:translateY(-50%);pointer-events:none;color:var(--muted,#6e6250);font-size:13px;line-height:1;display:inline-flex;align-items:center;justify-content:center;}',
      '.v3-docs-search{width:100%;padding-left:32px !important;padding-right:32px !important;}',
      '.v3-docs-bar .docs-bar-right{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;}',
      '.v3dp-main-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 14px;padding:8px 14px;background:var(--paper,#f6f0e3);border-bottom:1px solid var(--line,#d8ccb5);}',
      '.v3dp-tabs{display:inline-flex;flex-wrap:wrap;align-items:center;gap:3px;background:#ece3d1;padding:3px;border-radius:10px;border:1px solid var(--line,#d8ccb5);}',
      '.v3dp-tab{appearance:none;border:0;background:transparent;color:var(--muted,#6e6250);font:600 12px var(--font-sans,sans-serif);padding:6px 12px;border-radius:7px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;white-space:nowrap;transition:background 140ms ease,color 140ms ease,box-shadow 140ms ease;}',
      '.v3dp-tab:hover{color:var(--ink,#242019);background:rgba(255,253,248,.72);}',
      '.v3dp-tab.active{color:var(--ink,#242019);background:var(--card,#fffdf8);box-shadow:0 1px 2px rgba(36,32,25,.12);}',
      '.v3dp-cnt{display:inline-flex;align-items:center;justify-content:center;min-width:18px;padding:1px 6px;border-radius:999px;font:600 10px var(--font-mono,monospace);background:#dfd3bd;color:var(--muted,#6e6250);}',
      '.v3dp-tab.active .v3dp-cnt{background:var(--winter-soft,#e3edf4);color:var(--winter,#2b5f8c);}',
      '.v3dp-tab.is-engine.active .v3dp-cnt{background:var(--spring-soft,#e6f0e6);color:var(--spring,#3b8252);}',
      '.v3dp-subtabs{display:inline-flex;flex-wrap:wrap;align-items:center;gap:5px;}',
      '.v3dp-subtab{appearance:none;border:1px solid var(--line,#d8ccb5);background:var(--card,#fffdf8);color:var(--muted,#6e6250);font:600 11px var(--font-sans,sans-serif);padding:4px 10px;border-radius:999px;cursor:pointer;display:inline-flex;align-items:center;gap:5px;white-space:nowrap;transition:background 140ms ease,color 140ms ease,border-color 140ms ease;}',
      '.v3dp-subtab:hover{color:var(--ink,#242019);background:#efe7d7;border-color:#b7a88e;}',
      '.v3dp-subtab.active{background:#2d261d;border-color:#2d261d;color:#f8f3e8;}',
      '.v3dp-subtab .v3dp-cnt{background:#ece3d1;color:var(--muted,#6e6250);font-size:9.5px;padding:0 5px;}',
      '.v3dp-subtab.active .v3dp-cnt{background:rgba(255,255,255,.18);color:#f8f3e8;}',
      '.v3dp-lang-label{font-size:11px;font-weight:600;color:var(--muted,#6e6250);margin-right:2px;}',
      '.v3dp-btn{appearance:none;border:1px solid var(--line,#d8ccb5);background:var(--card,#fffdf8);color:var(--ink,#242019);font:600 12px var(--font-sans,sans-serif);padding:6px 10px;border-radius:8px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;line-height:1;transition:background 140ms ease,border-color 140ms ease,color 140ms ease;}',
      '.v3dp-btn:hover{background:#efe7d7;border-color:#b7a88e;}',
      '.v3dp-btn.active{background:#2d261d;border-color:#2d261d;color:#f8f3e8;}',
      '.v3-docs-article .v3-docs-crumb{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:11.5px;color:var(--muted,#6e6250);margin-bottom:6px;}',
      '.v3-docs-article .v3-docs-crumb .sep{opacity:.55;}',
      '.v3-docs-article .docs-pills{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:10px 0 18px;}',
      '.v3dp-pill{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;font:600 11px var(--font-mono,monospace);background:#ece3d1;border:1px solid var(--line,#d8ccb5);color:var(--ink,#242019);line-height:1.3;white-space:nowrap;}',
      '.v3dp-pill.kind{background:var(--winter-soft,#e3edf4);border-color:#b4cad8;color:var(--winter,#2b5f8c);}',
      '.v3dp-pill.exp{background:var(--autumn-soft,#f6e9d7);border-color:#e0bfa0;color:#7a4214;}',
      '.v3dp-pill.adr{background:var(--spring-soft,#e6f0e6);border-color:#b5ceb5;color:var(--spring,#3b8252);}',
      '.v3dp-pill.engine{background:var(--spring-soft,#e6f0e6);border-color:#b5ceb5;color:var(--spring,#3b8252);}',
      '.v3dp-pill.draft{background:#fbe8dc;border-color:#dfa785;color:var(--accent,#b85a27);}',
      '.v3dp-pill.path{background:var(--card,#fffdf8);color:var(--muted,#6e6250);font-weight:500;max-width:100%;overflow:hidden;text-overflow:ellipsis;}',
      '.v3dp-pill.stat{background:var(--paper,#f6f0e3);color:var(--muted,#6e6250);font-weight:500;}',
      '.v3-docs-nav .docs-nav-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border-top:1px solid var(--line-soft,#e3d8c4);background:#ece3d1;font-size:10.5px;}',
      '.v3-docs-nav .docs-priv{color:var(--spring,#3b8252);font-weight:600;font-family:var(--font-mono,monospace);}',
      '.v3-docs-shell.is-soft .v3-docs-reader{background:#f3ecdd;}',
      '.v3-docs-shell.is-soft .v3-docs-article{color:#312b22;}',
      '@media(max-width:1140px){.v3-docs-bar{grid-template-columns:1fr;}.v3-docs-bar .docs-bar-right{justify-content:flex-start;}}'
    ].join('\n');
    document.head.appendChild(style);
  }

  var docsUiState = {
    scope: 'project',
    projectFilter: 'all',
    engineLang: null,
    query: '',
    activeId: null,
    soft: false,
    expanded: { '01-analytics': true, '03-protocol': true, experience: true, adr: true, _root: true },
    bodyCache: Object.create(null),
    boundContainer: null,
    books: {
      all: [],
      sections: [],
      experience: [],
      adr: [],
      drafts: [],
      engineByLang: { ru: [], en: [] },
      engineLangs: []
    },
    sectionTitles: {},
    engineSectionTitles: { ru: {}, en: {} },
    engineSectionOrder: { ru: [], en: [] },
    meta: {}
  };

  function buildFallbackBody(p, secName) {
    var lines = [
      '# ' + (p.title || p.name || 'Document'),
      '',
      '## ' + tr('v3.docs.metaSummaryTitle', 'Document metadata'),
      '',
      '- **' + tr('v3.docs.metaPath', 'Path') + ':** `' + (p.rel || p.path || p.name || '-') + '`',
      '- **' + tr('v3.docs.metaSection', 'Section') + ':** ' + secName
    ];
    if (p.sizeKb) lines.push('- **' + tr('v3.docs.metaSize', 'Size') + ':** ' + p.sizeKb + ' KB');
    if (p.updatedAt) lines.push('- **' + tr('v3.docs.metaUpdated', 'Updated') + ':** `' + p.updatedAt + '`');
    lines.push('');
    lines.push('> ' + tr('v3.docs.metaOfflineNote', 'Rendered locally without external CDNs.'));
    return lines.join('\n');
  }

  function normalizeDocsData(state) {
    var lang = getLang();
    var v3Docs = (state && state.docs && typeof state.docs === 'object') ? state.docs : {};
    var legacy = root.DOCS_DATA || root.FORMA_DOCS || null;

    var sectionTitles = {
      experience: tr('v3.docs.sec.experience', 'Project experience (project/experience/)'),
      adr: tr('v3.docs.sec.adr', 'ADR \u00b7 Architectural decisions'),
      drafts: tr('v3.docs.sec.drafts', 'Drafts (project/docs/_drafts/)'),
      _root: tr('v3.docs.sec.root', 'Documentation root')
    };
    CANONICAL_SECTIONS.forEach(function (s) {
      sectionTitles[s.id] = lang === 'ru' ? s.titleRu : s.titleEn;
    });
    if (legacy && legacy.sectionTitles) {
      Object.keys(legacy.sectionTitles).forEach(function (k) {
        sectionTitles[k] = legacy.sectionTitles[k];
      });
    }

    var projectDocs = [];
    var rawSections = Array.isArray(v3Docs.sections) ? v3Docs.sections : [];
    rawSections.forEach(function (sec, sIdx) {
      if (!sec || typeof sec !== 'object') return;
      var secId = sec.id || ('sec-' + (sIdx + 1));
      sectionTitles[secId] = (lang === 'en' && sec.titleEn) ? sec.titleEn : (sec.title || sectionTitles[secId] || secId);
      if (Array.isArray(sec.files) && sec.files.length) {
        sec.files.forEach(function (f, fIdx) {
          var rel = (f && (f.path || f.rel)) || ('project/docs/' + secId + '/item-' + (fIdx + 1) + '.md');
          var base = rel.split('/').pop();
          projectDocs.push({
            id: 'doc:' + rel,
            book: 'project',
            rel: rel,
            name: base,
            section: secId,
            title: (f && f.title) || base.replace(/\.md$/i, ''),
            body: (f && (f.body || f.content)) || docsUiState.bodyCache[rel] || ''
          });
        });
      } else if (typeof sec.files === 'number' && sec.files > 0) {
        // Demo mode summary entry
        var relDemo = 'project/docs/' + secId + '/README.md';
        projectDocs.push({
          id: 'doc:' + secId,
          book: 'project',
          rel: relDemo,
          name: 'README.md',
          section: secId,
          title: sectionTitles[secId],
          body: '# ' + sectionTitles[secId] + '\n\n## Overview\n\n- Files indexed: **' + sec.files + '**\n- Section: `' + secId + '`'
        });
      }
    });

    if (!projectDocs.length && legacy && legacy.books && Array.isArray(legacy.books.project)) {
      projectDocs = legacy.books.project.filter(function (p) { return p && p.section !== 'experience'; });
    }

    var expPages = [];
    if (Array.isArray(v3Docs.experienceFiles) && v3Docs.experienceFiles.length) {
      expPages = v3Docs.experienceFiles.map(function (f, idx) {
        if (typeof f === 'string') {
          var relS = 'project/experience/' + f;
          return {
            id: 'exp:' + f,
            book: 'experience',
            rel: relS,
            name: f,
            section: 'experience',
            title: f.replace(/\.md$/i, '').replace(/[-_]+/g, ' '),
            body: docsUiState.bodyCache[relS] || ''
          };
        }
        var relF = f.path || f.rel || ('project/experience/' + (f.name || ('exp-' + idx + '.md')));
        return {
          id: f.id || ('exp:' + (f.name || idx)),
          book: 'experience',
          rel: relF,
          name: f.name || relF.split('/').pop(),
          section: 'experience',
          title: f.title || (f.name || 'Experience').replace(/\.md$/i, ''),
          sizeKb: f.sizeKb || 0,
          updatedAt: f.updatedAt || '',
          body: f.body || f.content || docsUiState.bodyCache[relF] || ''
        };
      });
    } else if (legacy && legacy.books && Array.isArray(legacy.books.project)) {
      expPages = legacy.books.project.filter(function (p) { return p && p.section === 'experience'; });
    } else if (typeof v3Docs.experienceFiles === 'number' && v3Docs.experienceFiles > 0) {
      expPages = [{
        id: 'exp:README.md',
        book: 'experience',
        rel: 'project/experience/README.md',
        name: 'README.md',
        section: 'experience',
        title: tr('v3.docs.sec.experience', 'Project experience'),
        body: '# ' + tr('v3.docs.sec.experience', 'Project experience') + '\n\n## Summary\n\n- Experience files: **' + v3Docs.experienceFiles + '**'
      }];
    }

    var adrPages = [];
    if (Array.isArray(v3Docs.adrFiles) && v3Docs.adrFiles.length) {
      adrPages = v3Docs.adrFiles.map(function (f, idx) {
        if (typeof f === 'string') {
          var relA = 'project/adr/' + f;
          return {
            id: 'adr:' + f,
            book: 'adr',
            rel: relA,
            name: f,
            section: 'adr',
            title: f.replace(/\.md$/i, ''),
            body: docsUiState.bodyCache[relA] || ''
          };
        }
        var relAf = f.path || f.rel || ('project/adr/' + (f.name || ('adr-' + idx + '.md')));
        return {
          id: f.id || ('adr:' + (f.name || idx)),
          book: 'adr',
          rel: relAf,
          name: f.name || relAf.split('/').pop(),
          section: 'adr',
          title: f.title || (f.name || 'ADR').replace(/\.md$/i, ''),
          sizeKb: f.sizeKb || 0,
          updatedAt: f.updatedAt || '',
          status: f.status || '',
          body: f.body || f.content || docsUiState.bodyCache[relAf] || ''
        };
      });
    } else if (typeof v3Docs.adrFiles === 'number' && v3Docs.adrFiles > 0) {
      adrPages = [{
        id: 'adr:README.md',
        book: 'adr',
        rel: 'project/adr/README.md',
        name: 'README.md',
        section: 'adr',
        title: tr('v3.docs.sec.adr', 'ADR Registry'),
        body: '# ' + tr('v3.docs.sec.adr', 'ADR Registry') + '\n\n## Registry\n\n- Architectural decisions recorded: **' + v3Docs.adrFiles + '**'
      }];
    }

    var draftPages = [];
    if (Array.isArray(v3Docs.draftFiles) && v3Docs.draftFiles.length) {
      draftPages = v3Docs.draftFiles.map(function (f, idx) {
        var relD = (f && (f.path || f.rel)) || ('project/docs/_drafts/' + ((f && f.name) || ('draft-' + idx + '.md')));
        var nameD = (f && f.name) || relD.split('/').pop();
        return {
          id: 'draft:' + relD,
          book: 'drafts',
          rel: relD,
          name: nameD,
          section: 'drafts',
          title: (f && f.title) || nameD.replace(/\.md$/i, ''),
          sizeKb: (f && f.sizeKb) || 0,
          updatedAt: (f && f.updatedAt) || '',
          body: (f && (f.body || f.content)) || docsUiState.bodyCache[relD] || ''
        };
      });
    } else if (legacy && legacy.books && Array.isArray(legacy.books.drafts)) {
      draftPages = legacy.books.drafts.map(function (p) {
        return Object.assign({}, p, { section: p.section || 'drafts', book: 'drafts' });
      });
    }

    var engineByLang = { ru: [], en: [] };
    var engineSectionTitles = { ru: {}, en: {} };
    var engineSectionOrder = { ru: [], en: [] };
    var engineLangs = [];
    var rawEngine = v3Docs.engineDocs && typeof v3Docs.engineDocs === 'object' ? v3Docs.engineDocs : null;
    if (rawEngine && rawEngine.byLang) {
      ['ru', 'en'].forEach(function (lCode) {
        var tree = rawEngine.byLang[lCode];
        if (!tree || !Array.isArray(tree.sections)) return;
        tree.sections.forEach(function (sec) {
          if (!sec || typeof sec !== 'object') return;
          var secId = sec.id || '_root';
          engineSectionTitles[lCode][secId] = (lCode === 'en' && sec.titleEn) ? sec.titleEn : (sec.title || sec.titleEn || secId);
          engineSectionOrder[lCode].push(secId);
          var files = Array.isArray(sec.files) ? sec.files : [];
          files.forEach(function (f) {
            var relE = (f && (f.path || f.rel)) || '';
            if (!relE) return;
            var nameE = (f && f.name) || relE.split('/').pop();
            engineByLang[lCode].push({
              id: 'eng:' + lCode + ':' + relE,
              book: 'engine',
              lang: lCode,
              rel: relE,
              name: nameE,
              section: secId,
              title: (f && f.title) || nameE.replace(/\.md$/i, ''),
              sizeKb: (f && f.sizeKb) || 0,
              updatedAt: (f && f.updatedAt) || '',
              body: (f && (f.body || f.content)) || docsUiState.bodyCache[relE] || ''
            });
          });
        });
        if (engineByLang[lCode].length) engineLangs.push(lCode);
      });
    }
    if (!engineLangs.length && legacy && legacy.books && Array.isArray(legacy.books.engine) && legacy.books.engine.length) {
      engineByLang.en = legacy.books.engine;
      engineByLang.ru = legacy.books.engine;
      engineLangs = ['en'];
    }

    var allProjectBook = projectDocs.concat(expPages, adrPages, draftPages);

    var tenDocCount = v3Docs.totalDocFiles != null ? v3Docs.totalDocFiles : projectDocs.length;
    var expCount = Array.isArray(v3Docs.experienceFiles) ? v3Docs.experienceFiles.length : (typeof v3Docs.experienceFiles === 'number' ? v3Docs.experienceFiles : expPages.length);
    var adrCount = Array.isArray(v3Docs.adrFiles) ? v3Docs.adrFiles.length : (typeof v3Docs.adrFiles === 'number' ? v3Docs.adrFiles : adrPages.length);
    var livingCount = v3Docs.livingCount != null ? v3Docs.livingCount : 0;
    var queuedCount = v3Docs.queuedForDocs != null ? v3Docs.queuedForDocs : 0;
    var coveragePct = v3Docs.coveragePct != null ? Math.max(0, Math.min(100, Number(v3Docs.coveragePct))) : 0;
    var updatedAt = (state && state.generatedAt) ? String(state.generatedAt).slice(0, 10) : '-';
    var projectName = (state && state.project && state.project.name) || tr('v3.brand.fallback', 'Forma City');

    docsUiState.sectionTitles = sectionTitles;
    docsUiState.engineSectionTitles = engineSectionTitles;
    docsUiState.engineSectionOrder = engineSectionOrder;
    docsUiState.books = {
      all: allProjectBook,
      sections: projectDocs,
      experience: expPages,
      adr: adrPages,
      drafts: draftPages,
      engineByLang: engineByLang,
      engineLangs: engineLangs
    };
    var activeEngCount = (engineByLang[getActiveEngineLang()] || []).length;
    docsUiState.meta = {
      projectName: projectName,
      tenDocCount: tenDocCount,
      expCount: expCount,
      adrCount: adrCount,
      draftsCount: draftPages.length,
      engineCount: activeEngCount,
      livingCount: livingCount,
      queuedCount: queuedCount,
      archivistLastError: v3Docs.archivistLastError || null,
      coveragePct: coveragePct,
      updatedAt: updatedAt,
      privacyOk: legacy ? legacy.privacyOk !== false : true
    };
  }

  function getActiveEngineLang() {
    var byLang = docsUiState.books.engineByLang || {};
    var langs = docsUiState.books.engineLangs || [];
    if (docsUiState.engineLang && byLang[docsUiState.engineLang] && byLang[docsUiState.engineLang].length) {
      return docsUiState.engineLang;
    }
    var uiLang = getLang();
    if (byLang[uiLang] && byLang[uiLang].length) return uiLang;
    return langs[0] || uiLang || 'en';
  }

  function getDocsPages() {
    if (docsUiState.scope === 'engine') {
      var eLang = getActiveEngineLang();
      return (docsUiState.books.engineByLang && docsUiState.books.engineByLang[eLang]) || [];
    }
    return docsUiState.books[docsUiState.projectFilter] || docsUiState.books.all || [];
  }

  function getFilteredDocsPages() {
    var list = getDocsPages();
    var q = docsUiState.query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(function (p) {
      var hay = [p.title, p.name, p.rel, p.section, p.body].join(' ').toLowerCase();
      return hay.indexOf(q) !== -1;
    });
  }

  function groupDocsPages(list) {
    var isEngine = docsUiState.scope === 'engine';
    var eLang = getActiveEngineLang();
    var order = isEngine
      ? ((docsUiState.engineSectionOrder && docsUiState.engineSectionOrder[eLang]) || [])
      : [
        '_root',
        '01-analytics', '02-structure', '03-protocol', '04-resources', '05-balance',
        '06-discussion', '07-channels', '08-competencies', '09-results', '10-template',
        'experience', 'adr', 'drafts'
      ];
    var titlesMap = isEngine
      ? ((docsUiState.engineSectionTitles && docsUiState.engineSectionTitles[eLang]) || {})
      : docsUiState.sectionTitles;

    var map = Object.create(null);
    list.forEach(function (p) {
      var sec = p.section || '_root';
      if (!map[sec]) map[sec] = [];
      map[sec].push(p);
    });
    var keys = Object.keys(map).sort(function (a, b) {
      var ia = order.indexOf(a);
      var ib = order.indexOf(b);
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (ia >= 0) return -1;
      if (ib >= 0) return 1;
      return a.localeCompare(b);
    });
    return keys.map(function (k) {
      return { key: k, title: titlesMap[k] || k, items: map[k] };
    });
  }

  function makeDocsSnippet(p, needle) {
    var body = String(p.body || '').replace(/[#*`>|]/g, ' ').replace(/\s+/g, ' ').trim();
    var idx = body.toLowerCase().indexOf(needle);
    if (idx < 0) return '';
    var start = Math.max(0, idx - 32);
    var end = Math.min(body.length, idx + needle.length + 60);
    return (start > 0 ? '\u2026' : '') + body.slice(start, end) + (end < body.length ? '\u2026' : '');
  }

  function renderDocsSubControls(view) {
    var subHost = view.querySelector('#v3-docs-subcontrols');
    if (!subHost) return;
    var books = docsUiState.books;
    if (docsUiState.scope === 'engine') {
      var langs = books.engineLangs || [];
      var activeLang = getActiveEngineLang();
      if (langs.length > 1) {
        subHost.innerHTML =
          '<span class="v3dp-lang-label">' + esc(tr('v3.docs.engineLang', 'Manual language')) + ':</span>' +
          langs.map(function (lCode) {
            var cnt = (books.engineByLang[lCode] || []).length;
            var act = activeLang === lCode ? ' active' : '';
            return '<button type="button" class="v3dp-subtab' + act + '" data-v3-eng-lang="' + esc(lCode) + '">' +
              esc(lCode.toUpperCase()) + ' <span class="v3dp-cnt">' + fmtNum(cnt) + '</span></button>';
          }).join('');
      } else {
        subHost.innerHTML = '<span class="v3dp-pill engine">.forma/manual/' + esc(activeLang) + '/</span>';
      }
      return;
    }
    var filters = [
      { id: 'all', label: tr('v3.docs.sub.all', 'All'), cnt: (books.all || []).length },
      { id: 'sections', label: tr('v3.docs.sectionsLabel', '10 sections'), cnt: (books.sections || []).length },
      { id: 'experience', label: tr('v3.docs.book.experience', 'Experience'), cnt: (books.experience || []).length },
      { id: 'adr', label: tr('v3.docs.sub.adr', 'ADR \u00b7 Decisions'), cnt: (books.adr || []).length },
      { id: 'drafts', label: tr('v3.docs.book.drafts', 'Drafts'), cnt: (books.drafts || []).length }
    ];
    subHost.innerHTML = filters.map(function (f) {
      var act = docsUiState.projectFilter === f.id ? ' active' : '';
      return '<button type="button" class="v3dp-subtab' + act + '" data-v3-pfilter="' + esc(f.id) + '">' +
        esc(f.label) + ' <span class="v3dp-cnt">' + fmtNum(f.cnt) + '</span></button>';
    }).join('');
  }

  function renderDocsNav(view) {
    var navEl = view.querySelector('#v3-docs-nav-scroll');
    var subEl = view.querySelector('#v3-docs-sub');
    var totalEl = view.querySelector('#v3-docs-total');
    var foundEl = view.querySelector('#v3-docs-found');
    var navSummaryEl = view.querySelector('#v3-docs-nav-summary');
    var clearEl = view.querySelector('#v3-docs-search-clear');
    if (!navEl) return;

    var allInView = getDocsPages();
    var list = getFilteredDocsPages();
    var q = docsUiState.query.trim().toLowerCase();
    var isEngine = docsUiState.scope === 'engine';
    var scopeLabel = isEngine
      ? tr('v3.docs.scope.engine', 'Engine documentation')
      : tr('v3.docs.scope.project', 'Project documentation');

    if (subEl) subEl.textContent = scopeLabel + ' \u00b7 ' + fmtNum(allInView.length) + ' .md';
    if (totalEl) totalEl.textContent = fmtNum(list.length);
    if (clearEl) clearEl.hidden = !q;

    if (q) {
      if (foundEl) {
        foundEl.innerHTML = esc(tr('v3.docs.searchFound', 'Search "{query}" \u2014 found {found} of {total}', {
          query: docsUiState.query.trim(),
          found: fmtNum(list.length),
          total: fmtNum(allInView.length)
        }));
      }
      if (navSummaryEl) navSummaryEl.textContent = tr('v3.docs.navMatches', 'Matches: {count}', { count: fmtNum(list.length) });
    } else {
      if (foundEl) {
        if (isEngine) {
          foundEl.innerHTML = esc(tr('v3.docs.engineMeta', 'Protocol manuals (.forma/manual/)')) +
            ' \u00b7 <b class="mono">' + esc(getActiveEngineLang().toUpperCase()) + '</b>';
        } else {
          foundEl.innerHTML = esc(tr('v3.docs.metaQueue', 'Queued for docs')) + ': <b class="mono">' +
            fmtNum(docsUiState.meta.queuedCount || 0) + '</b> \u00b7 project/docs + project/experience + project/adr';
        }
      }
      if (navSummaryEl) {
        navSummaryEl.textContent = (!isEngine && docsUiState.projectFilter === 'all')
          ? tr('v3.docs.navSummaryDefault', '10 sections + experience + ADR')
          : tr('v3.docs.navPages', '{count} pages', { count: fmtNum(list.length) });
      }
    }

    if (!list.length) {
      navEl.innerHTML = '<div style="padding:14px 10px;font-size:12px;color:var(--muted)">' + esc(tr('v3.docs.noResults', 'Nothing found.')) + '</div>';
      return;
    }

    var groups = groupDocsPages(list);
    var html = '';
    var shownDivider = false;
    groups.forEach(function (g) {
      if (!isEngine && docsUiState.projectFilter === 'all' && !shownDivider && (g.key === 'experience' || g.key === 'adr' || g.key === 'drafts')) {
        html += '<div class="v3-docs-divider">' + esc(tr('v3.docs.dividerExpAdr', 'Experience and architectural decisions')) + '</div>';
        shownDivider = true;
      }
      var expKey = (isEngine ? 'eng:' : '') + g.key;
      var hasExp = Object.prototype.hasOwnProperty.call(docsUiState.expanded, expKey);
      var isOpen = Boolean(q) || (hasExp ? Boolean(docsUiState.expanded[expKey]) : (Boolean(docsUiState.expanded[g.key]) || (!docsUiState.collapsedAll && (g.key === '_root' || groups.length <= 2))));
      var dotCls = g.key === 'experience' ? ' is-exp' : ((g.key === 'adr' || isEngine) ? ' is-adr' : '');
      html += '<div class="v3-docs-sec-group' + (isOpen ? ' is-open' : '') + '">';
      html +=
        '<button type="button" class="v3-docs-sec-btn" data-v3-sec="' + esc(expKey) + '">' +
          '<span style="display:flex;align-items:flex-start;gap:6px;min-width:0">' +
            '<span class="caret">\u25b8</span>' +
            '<span class="s-dot' + dotCls + '"></span>' +
            '<span>' + esc(g.title) + '</span>' +
          '</span>' +
          '<span class="s-cnt">' + fmtNum(g.items.length) + '</span>' +
        '</button>';
      html += '<div class="v3-docs-sec-list"' + (isOpen ? '' : ' hidden') + '>';
      g.items.forEach(function (p) {
        var active = p.id === docsUiState.activeId ? ' active' : '';
        var snip = q ? makeDocsSnippet(p, q) : '';
        html +=
          '<button type="button" class="v3-docs-file' + active + '" data-v3-doc="' + esc(p.id) + '">' +
            '<span class="t">' + highlightText(p.title || p.name || '', q) + '</span>' +
            '<span class="f">' + highlightText(p.name || p.rel || '', q) + '</span>' +
            (snip ? '<span class="snip">' + highlightText(snip, q) + '</span>' : '') +
          '</button>';
      });
      html += '</div></div>';
    });
    navEl.innerHTML = html;
  }

  function renderDocsArticle(view) {
    var articleEl = view.querySelector('#v3-docs-article');
    var readerEl = view.querySelector('#v3-docs-reader');
    var tocEl = view.querySelector('#v3-docs-toc-scroll');
    if (!articleEl || !tocEl) return;

    var list = getFilteredDocsPages();
    if (!list.length) {
      articleEl.innerHTML = '<div style="padding:36px 10px;text-align:center;color:var(--muted)"><h3>' +
        esc(tr('v3.docs.noDocsTitle', 'No documents found')) + '</h3><p>' +
        esc(tr('v3.docs.noDocsDesc', 'Clear the search or select another book.')) + '</p></div>';
      tocEl.innerHTML = '<span class="muted" style="font-size:11px;padding:4px">' + esc(tr('v3.docs.tocEmpty', 'No subheadings')) + '</span>';
      return;
    }

    var idx = -1;
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].id === docsUiState.activeId) { idx = i; break; }
    }
    if (idx < 0) {
      docsUiState.activeId = list[0].id;
      idx = 0;
    }

    var p = list[idx];
    var isEngine = docsUiState.scope === 'engine' || p.book === 'engine';
    var eLang = p.lang || getActiveEngineLang();
    var titlesMap = isEngine
      ? ((docsUiState.engineSectionTitles && docsUiState.engineSectionTitles[eLang]) || {})
      : docsUiState.sectionTitles;
    var secName = titlesMap[p.section] || p.section || tr('v3.docs.title', 'Documentation');
    var scopeLabel = isEngine
      ? tr('v3.docs.scope.engine', 'Engine documentation')
      : tr('v3.docs.scope.project', 'Project documentation');

    var rawBody = p.body || docsUiState.bodyCache[p.rel] || buildFallbackBody(p, secName);
    var words = p.words || String(rawBody).split(/\s+/).filter(Boolean).length;
    var mins = p.minutes || Math.max(1, Math.round(words / 180));
    var rendered = renderMarkdown(rawBody);

    var prev = idx > 0 ? list[idx - 1] : null;
    var next = idx < list.length - 1 ? list[idx + 1] : null;
    var kindBadge = isEngine
      ? '<span class="v3dp-pill engine">' + esc(tr('v3.docs.badgeEngine', 'Engine manual')) + '</span>'
      : (p.section === 'experience'
        ? '<span class="v3dp-pill exp">' + esc(tr('v3.docs.badgeExp', 'Project experience')) + '</span>'
        : (p.section === 'adr'
          ? '<span class="v3dp-pill adr">' + esc(tr('v3.docs.badgeAdr', 'ADR \u00b7 decision')) + '</span>'
          : (p.section === 'drafts'
            ? '<span class="v3dp-pill draft">' + esc(tr('v3.docs.badgeDraft', 'Draft')) + '</span>'
            : '<span class="v3dp-pill kind">' + esc(secName) + '</span>')));

    articleEl.innerHTML =
      '<div class="v3-docs-crumb">' +
        '<span>' + esc(tr('v3.docs.title', 'Documentation')) + '</span><span class="sep">/</span>' +
        '<span>' + esc(scopeLabel) + '</span><span class="sep">/</span>' +
        '<span>' + esc(secName) + '</span><span class="sep">/</span>' +
        '<span class="mono">' + esc(p.name || p.rel || '') + '</span>' +
      '</div>' +
      '<h1 class="v3-docs-title">' + esc(p.title || p.name || '') + '</h1>' +
      '<div class="docs-pills">' +
        kindBadge +
        '<span class="v3dp-pill path">' + esc(p.rel || p.name || '') + '</span>' +
        '<span class="v3dp-pill stat">' + fmtNum(words) + ' ' + esc(tr('v3.docs.wordsUnit', 'words')) + '</span>' +
        '<span class="v3dp-pill stat">~ ' + fmtNum(mins) + ' ' + esc(tr('v3.docs.minUnit', 'min')) + '</span>' +
        (p.status ? '<span class="v3dp-pill">' + esc(p.status) + '</span>' : '') +
      '</div>' +
      '<div class="v3-docs-md">' + rendered.html + '</div>' +
      '<div class="v3-docs-pager">' +
        (prev
          ? '<button type="button" data-v3-doc="' + esc(prev.id) + '"><span class="lbl">\u2190 ' + esc(tr('v3.docs.prev', 'Previous')) + '</span><span class="ttl">' + esc(prev.title || prev.name || '') + '</span></button>'
          : '<div></div>') +
        (next
          ? '<button type="button" class="next" data-v3-doc="' + esc(next.id) + '"><span class="lbl">' + esc(tr('v3.docs.next', 'Next')) + ' \u2192</span><span class="ttl">' + esc(next.title || next.name || '') + '</span></button>'
          : '<div></div>') +
      '</div>';

    if (rendered.toc.length) {
      tocEl.innerHTML = rendered.toc.map(function (tItem, ti) {
        return '<button type="button" class="v3-docs-toc-link lvl-' + tItem.lvl + (ti === 0 ? ' active' : '') +
          '" data-toc-jump="' + esc(tItem.id) + '">' + esc(tItem.text) + '</button>';
      }).join('');
    } else {
      tocEl.innerHTML = '<span class="muted" style="font-size:11px;padding:4px">' + esc(tr('v3.docs.tocEmpty', 'No subheadings')) + '</span>';
    }

    if (p.section) docsUiState.expanded[(isEngine ? 'eng:' : '') + p.section] = true;
    docsUiState.activeRel = p.rel || '';
    if (p.rel && typeof history !== 'undefined' && typeof history.replaceState === 'function' && typeof location !== 'undefined') {
      try {
        var desiredHash = '#docs/' + encodeURIComponent(p.rel);
        if (location.hash && location.hash.indexOf('#docs') === 0 && location.hash !== desiredHash) {
          history.replaceState(null, '', desiredHash);
        }
      } catch (_e) { /* ignore */ }
    }
    if (readerEl) readerEl.scrollTop = 0;

    // Optional live Markdown body fetch if not cached and running over HTTP
    if (!p.body && p.rel && !docsUiState.bodyCache[p.rel] && typeof fetch === 'function' && typeof location !== 'undefined' && /^https?:/i.test(location.protocol)) {
      var targetId = p.id;
      var targetRel = p.rel;
      fetch('/api/doc?path=' + encodeURIComponent(targetRel), { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.text() : null; })
        .then(function (text) {
          if (text && text.trim() && !/^\s*<!doctype html/i.test(text)) {
            docsUiState.bodyCache[targetRel] = text;
            p.body = text;
            if (docsUiState.activeId === targetId) {
              renderDocsArticle(view);
            }
          }
        })
        .catch(function () { /* safe offline fallback */ });
    }
  }

  function bindDocsEventsOnce(view) {
    if (docsUiState.boundContainer === view) return;
    docsUiState.boundContainer = view;

    view.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;

      var scopeBtn = t.closest('[data-v3-scope]');
      if (scopeBtn) {
        var nextScope = scopeBtn.getAttribute('data-v3-scope');
        if (nextScope !== 'project' && nextScope !== 'engine') return;
        docsUiState.scope = nextScope;
        docsUiState.activeId = null;
        var sBtns = view.querySelectorAll('[data-v3-scope]');
        for (var i = 0; i < sBtns.length; i += 1) {
          var on = sBtns[i].getAttribute('data-v3-scope') === nextScope;
          sBtns[i].classList.toggle('active', on);
          sBtns[i].setAttribute('aria-selected', on ? 'true' : 'false');
        }
        renderDocsSubControls(view);
        renderDocsArticle(view);
        renderDocsNav(view);
        return;
      }

      var pfBtn = t.closest('[data-v3-pfilter]');
      if (pfBtn) {
        var nextPf = pfBtn.getAttribute('data-v3-pfilter');
        if (!docsUiState.books[nextPf]) return;
        docsUiState.scope = 'project';
        docsUiState.projectFilter = nextPf;
        docsUiState.activeId = null;
        renderDocsSubControls(view);
        renderDocsArticle(view);
        renderDocsNav(view);
        return;
      }

      var langBtn = t.closest('[data-v3-eng-lang]');
      if (langBtn) {
        var nextLang = langBtn.getAttribute('data-v3-eng-lang');
        if (nextLang !== 'ru' && nextLang !== 'en') return;
        docsUiState.scope = 'engine';
        docsUiState.engineLang = nextLang;
        docsUiState.activeId = null;
        var engCntEl = view.querySelector('#v3-docs-eng-cnt');
        if (engCntEl) {
          engCntEl.textContent = fmtNum(((docsUiState.books.engineByLang && docsUiState.books.engineByLang[nextLang]) || []).length);
        }
        renderDocsSubControls(view);
        renderDocsArticle(view);
        renderDocsNav(view);
        return;
      }

      var secBtn = t.closest('[data-v3-sec]');
      if (secBtn) {
        var k = secBtn.getAttribute('data-v3-sec');
        var rawK = k.indexOf('eng:') === 0 ? k.slice(4) : k;
        var cur = Boolean(docsUiState.expanded[k] || docsUiState.expanded[rawK]);
        docsUiState.expanded[k] = !cur;
        if (k !== rawK) docsUiState.expanded[rawK] = false;
        renderDocsNav(view);
        return;
      }

      var docBtn = t.closest('[data-v3-doc]');
      if (docBtn) {
        docsUiState.activeId = docBtn.getAttribute('data-v3-doc');
        renderDocsArticle(view);
        renderDocsNav(view);
        return;
      }

      var mdLink = t.closest('.v3-docs-md a[href]');
      if (mdLink) {
        var rawHref = mdLink.getAttribute('href') || '';
        if (!/^https?:\/\//i.test(rawHref) && !/^#/.test(rawHref) && /\.md(?:#.*)?$/i.test(rawHref)) {
          ev.preventDefault();
          var targetPath = rawHref.split('#')[0];
          var baseRel = docsUiState.activeRel || '';
          var baseParts = baseRel.split('/');
          baseParts.pop();
          var relParts = targetPath.replace(/\\/g, '/').split('/');
          var resolved = baseParts.slice();
          for (var rp = 0; rp < relParts.length; rp += 1) {
            var seg = relParts[rp];
            if (!seg || seg === '.') continue;
            if (seg === '..') { if (resolved.length) resolved.pop(); }
            else resolved.push(seg);
          }
          var normTarget = resolved.join('/').toLowerCase();
          var allCandidates = (docsUiState.books.all || [])
            .concat((docsUiState.books.engineByLang && docsUiState.books.engineByLang.ru) || [])
            .concat((docsUiState.books.engineByLang && docsUiState.books.engineByLang.en) || []);
          var found = null;
          for (var ci = 0; ci < allCandidates.length; ci += 1) {
            var c = allCandidates[ci];
            if (c && c.rel && c.rel.toLowerCase() === normTarget) { found = c; break; }
          }
          if (found) {
            if (found.book === 'engine') {
              docsUiState.scope = 'engine';
              if (found.lang) docsUiState.engineLang = found.lang;
            } else {
              docsUiState.scope = 'project';
              docsUiState.projectFilter = 'all';
            }
            docsUiState.activeId = found.id;
            renderDocsSubControls(view);
            renderDocsArticle(view);
            renderDocsNav(view);
            return;
          }
        }
      }

      var tocBtn = t.closest('[data-toc-jump]');
      if (tocBtn) {
        ev.preventDefault();
        var jumpId = tocBtn.getAttribute('data-toc-jump');
        var target = document.getElementById(jumpId);
        if (target && typeof target.scrollIntoView === 'function') {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        var links = view.querySelectorAll('.v3-docs-toc-link');
        for (var j = 0; j < links.length; j += 1) {
          links[j].classList.toggle('active', links[j] === tocBtn);
        }
        return;
      }

      var copyBtn = t.closest('[data-copy-target]');
      if (copyBtn) {
        var codeEl = document.getElementById(copyBtn.getAttribute('data-copy-target'));
        if (codeEl && navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(codeEl.textContent || '').then(function () {
            var old = copyBtn.textContent;
            copyBtn.textContent = tr('v3.docs.copied', 'Copied');
            setTimeout(function () { copyBtn.textContent = old; }, 1400);
          }).catch(function () { /* ignore */ });
        }
        return;
      }

      if (t.closest('#v3-docs-search-clear')) {
        docsUiState.query = '';
        var inp = view.querySelector('#v3-docs-search');
        if (inp) { inp.value = ''; inp.focus(); }
        renderDocsArticle(view);
        renderDocsNav(view);
        return;
      }

      if (t.closest('#v3-docs-soft-btn')) {
        docsUiState.soft = !docsUiState.soft;
        var sh = view.querySelector('#v3-docs-shell');
        var sb = view.querySelector('#v3-docs-soft-btn');
        if (sh) sh.classList.toggle('is-soft', docsUiState.soft);
        if (sb) {
          sb.classList.toggle('active', docsUiState.soft);
          sb.setAttribute('aria-pressed', docsUiState.soft ? 'true' : 'false');
        }
        return;
      }

      if (t.closest('#v3-docs-expand-all')) {
        docsUiState.collapsedAll = false;
        var pref = docsUiState.scope === 'engine' ? 'eng:' : '';
        groupDocsPages(getFilteredDocsPages()).forEach(function (g) {
          docsUiState.expanded[pref + g.key] = true;
        });
        renderDocsNav(view);
        return;
      }

      if (t.closest('#v3-docs-collapse-all')) {
        docsUiState.collapsedAll = true;
        docsUiState.expanded = {};
        renderDocsNav(view);
      }
    });

    view.addEventListener('input', function (ev) {
      if (ev.target && ev.target.id === 'v3-docs-search') {
        docsUiState.query = ev.target.value || '';
        renderDocsNav(view);
        renderDocsArticle(view);
      }
    });
  }

  function renderDocsTab(container, state) {
    var view = container || document.getElementById('view-docs');
    if (!view) return;

    ensureDocsStyles();
    normalizeDocsData(state || root.FORMA_V3_STATE || {});
    var m = docsUiState.meta;
    var books = docsUiState.books;
    var projTotal = (books.all || []).length;
    var engTotal = ((books.engineByLang && books.engineByLang[getActiveEngineLang()]) || []).length;

    view.innerHTML =
      '<div class="v3-docs-shell' + (docsUiState.soft ? ' is-soft' : '') + '" id="v3-docs-shell">' +
        '<div class="v3-arch-strip">' +
          '<div class="v3-arch-left">' +
            '<span class="v3-arch-badge">' + esc(tr('v3.docs.archBadge', '2 \u00b7 Archivist')) + '</span>' +
            '<div class="v3-arch-stats">' +
              '<span class="v3-arch-chip">' + esc(tr('v3.docs.sectionsLabel', '10 sections')) + ': <b>' + fmtNum(m.tenDocCount) + ' ' + esc(tr('v3.docs.docsUnit', 'docs')) + '</b></span>' +
              '<span class="v3-arch-chip is-exp">' + esc(tr('v3.docs.expLabel', 'Experience')) + ': <b>' + fmtNum(m.expCount) + '</b></span>' +
              '<span class="v3-arch-chip is-adr">' + esc(tr('v3.docs.adrLabel', 'ADR')) + ': <b>' + fmtNum(m.adrCount) + '</b></span>' +
              '<span class="v3-arch-chip">' + esc(tr('v3.docs.book.engine', 'Engine')) + ': <b>' + fmtNum(engTotal) + '</b></span>' +
              '<span class="v3-arch-chip">' + esc(tr('v3.docs.livingLabel', 'Living logs')) + ': <b>' + fmtNum(m.livingCount) + '</b></span>' +
              '<span class="v3-arch-chip">' + esc(tr('v3.docs.queuedLabel', 'Queued')) + ': <b>' + fmtNum(m.queuedCount) + '</b></span>' +
              (m.archivistLastError
                ? '<span class="v3-arch-chip is-error" title="' + esc(String(typeof m.archivistLastError === 'string' ? m.archivistLastError : (m.archivistLastError.message || m.archivistLastError.code || JSON.stringify(m.archivistLastError)))) + '">' +
                  esc(tr('v3.docs.archErrorBadge', 'Archivist error')) + '</span>'
                : '') +
            '</div>' +
          '</div>' +
          '<div class="v3-arch-cov" title="' + esc(tr('v3.docs.coverageTitle', 'Confirmed experience coverage')) + '">' +
            '<div class="v3-arch-cov-meta"><span>' + esc(tr('v3.docs.coverageLabel', 'Template coverage')) + '</span><b>' + fmtNum(m.coveragePct) + '%</b></div>' +
            '<div class="v3-arch-cov-bar"><div class="v3-arch-cov-fill" style="width:' + m.coveragePct + '%"></div></div>' +
          '</div>' +
        '</div>' +

        '<div class="v3-docs-bar">' +
          '<div class="docs-title-box">' +
            '<div class="docs-ico" aria-hidden="true">\u25a4</div>' +
            '<div class="docs-title-text"><strong>' + esc(tr('v3.docs.title', 'Documentation')) + ' \u00b7 ' + esc(m.projectName) + '</strong><span id="v3-docs-sub"></span></div>' +
          '</div>' +
          '<div class="v3-docs-search-wrap">' +
            '<span class="docs-search-ico" aria-hidden="true">\u2315</span>' +
            '<input type="search" class="v3-docs-search" id="v3-docs-search" value="' + esc(docsUiState.query) + '" placeholder="' + esc(tr('v3.docs.searchPlaceholder', 'Live search...')) + '">' +
            '<button type="button" class="v3-docs-search-clear" id="v3-docs-search-clear" title="' + esc(tr('v3.docs.clearSearch', 'Clear')) + '"' + (docsUiState.query ? '' : ' hidden') + '>\u00d7</button>' +
          '</div>' +
          '<div class="docs-bar-right">' +
            '<button type="button" class="v3dp-btn' + (docsUiState.soft ? ' active' : '') + '" id="v3-docs-soft-btn" aria-pressed="' + (docsUiState.soft ? 'true' : 'false') + '" title="' + esc(tr('v3.docs.softContrast', 'Soft reading contrast')) + '">\u25d0</button>' +
          '</div>' +
        '</div>' +

        '<div class="v3dp-main-bar">' +
          '<div class="v3dp-tabs" role="tablist">' +
            '<button type="button" role="tab" aria-selected="' + (docsUiState.scope === 'project' ? 'true' : 'false') + '" class="v3dp-tab' + (docsUiState.scope === 'project' ? ' active' : '') + '" data-v3-scope="project">' +
              esc(tr('v3.docs.scope.project', 'Project documentation')) + ' <span class="v3dp-cnt">' + fmtNum(projTotal) + '</span>' +
            '</button>' +
            '<button type="button" role="tab" aria-selected="' + (docsUiState.scope === 'engine' ? 'true' : 'false') + '" class="v3dp-tab is-engine' + (docsUiState.scope === 'engine' ? ' active' : '') + '" data-v3-scope="engine">' +
              esc(tr('v3.docs.scope.engine', 'Engine documentation')) + ' <span class="v3dp-cnt" id="v3-docs-eng-cnt">' + fmtNum(engTotal) + '</span>' +
            '</button>' +
          '</div>' +
          '<div class="v3dp-subtabs" id="v3-docs-subcontrols"></div>' +
        '</div>' +

        '<div class="v3-docs-meta-line">' +
          '<span id="v3-docs-found"></span>' +
          '<span>' + esc(tr('v3.docs.metaUpdated', 'Updated')) + ': <b class="mono">' + esc(m.updatedAt) + '</b></span>' +
        '</div>' +

        '<div class="v3-docs-grid">' +
          '<aside class="v3-docs-nav">' +
            '<div class="v3-docs-nav-tools">' +
              '<span id="v3-docs-nav-summary"></span>' +
              '<span style="display:inline-flex;gap:4px">' +
                '<button type="button" id="v3-docs-expand-all">' + esc(tr('v3.docs.expandAll', 'Expand')) + '</button>' +
                '<button type="button" id="v3-docs-collapse-all">' + esc(tr('v3.docs.collapseAll', 'Collapse')) + '</button>' +
              '</span>' +
            '</div>' +
            '<div class="v3-docs-nav-scroll" id="v3-docs-nav-scroll"></div>' +
            '<div class="docs-nav-foot">' +
              '<span class="docs-priv">' + (m.privacyOk ? 'docs-privacy \u2713' : 'docs-privacy !') + '</span>' +
              '<span class="muted mono" style="font-size:10px">' + esc(m.updatedAt) + '</span>' +
            '</div>' +
          '</aside>' +
          '<main class="v3-docs-reader" id="v3-docs-reader">' +
            '<article class="v3-docs-article" id="v3-docs-article"></article>' +
          '</main>' +
          '<aside class="v3-docs-toc">' +
            '<div class="v3-docs-toc-head">' + esc(tr('v3.docs.tocTitle', 'On this page')) + '</div>' +
            '<div class="v3-docs-toc-scroll" id="v3-docs-toc-scroll"></div>' +
            '<div class="v3-docs-toc-foot"><span>' + esc(tr('v3.docs.tocPages', 'Pages')) + '</span><strong class="mono" id="v3-docs-total">0</strong></div>' +
          '</aside>' +
        '</div>' +
      '</div>';

    bindDocsEventsOnce(view);
    renderDocsSubControls(view);
    renderDocsArticle(view);
    renderDocsNav(view);
  }

  /* ==========================================================================
     PART 2: PROJECT TAB (#view-project) - DARK THEME + 6 SUBTABS + /api/status
     ========================================================================== */

  var projUiState = {
    subtab: 'overview',
    releaseQuery: '',
    ram: {
      mounted: null,
      drive: '',
      usedGiB: 0,
      totalGiB: 0,
      pct: 0,
      state: 'pending',
      checkedAt: '',
      error: ''
    },
    telemetry: null,
    gates: null,
    state: null,
    existingTopology: null,
    boundContainer: null,
    pollTimer: null,
    themeListenersBound: false
  };

  function getStatusTone(s) {
    var x = String(s || '').toLowerCase();
    if (/^(ok|online|active|pass|healthy|done|ready|synced|clean|true)$/.test(x)) return 'ok';
    if (/^(warn|degraded|partial|pending|dormant|configured)$/.test(x)) return 'warn';
    if (/^(bad|error|fail|offline|false|block)$/.test(x)) return 'bad';
    return 'blue';
  }

  function getRamDriveLabel(state) {
    if (projUiState.ram && projUiState.ram.drive) return projUiState.ram.drive;
    var p = (state && state.project) || {};
    if (p.ramDrive) return String(p.ramDrive);
    return tr('v3.project.ram.label', 'RAM');
  }

  function renderProjectRamBadge(state) {
    var r = projUiState.ram;
    var drive = getRamDriveLabel(state);
    var dotCls = '';
    var text = drive + ' ' + tr('v3.project.ram.polling', 'polling...');
    if (r.state === 'mounted') {
      dotCls = r.pct >= 75 ? 'warn' : 'ok';
      text = drive + ' ' + r.usedGiB + '/' + r.totalGiB + ' GiB (' + r.pct + '%)';
    } else if (r.state === 'unmounted') {
      dotCls = 'bad';
      text = drive + ' ' + tr('v3.project.ram.unmountedShort', 'unmounted');
    } else if (r.state === 'offline') {
      dotCls = 'warn';
      text = drive + ' ' + tr('v3.project.ram.offlineShort', 'offline');
    }
    return '<span class="pj-dot ' + dotCls + '"></span><span>' + esc(text) + '</span>';
  }

  function buildRamMonitorCard(state) {
    var r = projUiState.ram;
    var drive = getRamDriveLabel(state);
    var cls = r.state === 'mounted'
      ? (r.pct >= 75 ? ' is-warn' : '')
      : ((r.state === 'unmounted' || r.state === 'offline') ? ' is-off' : '');
    var progCls = r.pct >= 75 ? ' warn' : (r.state === 'unmounted' ? ' bad' : '');
    var statusPill = r.state === 'mounted'
      ? '<span class="pj-pill ok">' + esc(tr('v3.project.ram.mounted', 'MOUNTED')) + '</span>'
      : (r.state === 'unmounted'
        ? '<span class="pj-pill bad">' + esc(tr('v3.project.ram.unmounted', 'UNMOUNTED')) + '</span>'
        : (r.state === 'offline'
          ? '<span class="pj-pill amber">' + esc(tr('v3.project.ram.offline', 'OFFLINE')) + '</span>'
          : '<span class="pj-pill blue">' + esc(tr('v3.project.ram.polling', 'polling...')) + '</span>'));

    var bigVal = r.state === 'mounted'
      ? (r.usedGiB + ' / ' + r.totalGiB + ' GiB')
      : (r.state === 'unmounted' ? 'OFF' : '\u2014');

    var subText = r.state === 'mounted'
      ? tr('v3.project.ram.usedSub', 'Used {pct}% \u00b7 drive {drive}', { pct: r.pct, drive: drive })
      : (r.state === 'offline'
        ? tr('v3.project.ram.offlineSub', 'Endpoint /api/status is unreachable. Auto-polls every 5s.')
        : tr('v3.project.ram.waitingSub', 'Waiting for /api/status...'));

    var checkedStr = r.checkedAt
      ? tr('v3.project.ram.lastPoll', 'Last poll: {time}', { time: r.checkedAt })
      : tr('v3.project.ram.notPolled', 'Not polled yet');

    return (
      '<div class="pj-ram-card' + cls + '" id="pj-ram-monitor">' +
        '<div class="pj-panel-head" style="border-bottom-color:rgba(255,255,255,.08)">' +
          '<div><h3>' + esc(tr('v3.project.ram.monitorTitle', 'RAM Drive Monitor (live)')) + ' \u00b7 ' + esc(drive) + '</h3>' +
          '<div class="pj-panel-sub">' + esc(tr('v3.project.ram.monitorSub', 'Live GET /api/status polling every 5s')) + '</div></div>' +
          '<div style="display:flex;gap:8px;align-items:center">' + statusPill +
            '<button type="button" class="pj-btn" id="pj-tel-refresh">\u21bb ' + esc(tr('v3.project.ram.refresh', 'Refresh')) + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="pj-ram-big">' +
          '<div class="pj-ram-num">' + esc(bigVal) + '</div>' +
          '<div class="pj-panel-sub mono">' + esc(checkedStr) + '</div>' +
        '</div>' +
        '<div class="pj-progress' + progCls + '"><span style="width:' + (r.state === 'mounted' ? Math.max(2, Math.min(100, r.pct)) : 0) + '%"></span></div>' +
        '<div class="pj-panel-sub">' + esc(subText) + '</div>' +
      '</div>'
    );
  }

  function fmtAgeHuman(info) {
    if (!info || !info.exists) return '\u2014';
    var s = Number(info.ageSec);
    if (!isFinite(s) || s < 0) return '\u2014';
    if (s < 60) return '< 1m';
    if (s < 3600) return Math.round(s / 60) + 'm';
    if (s < 86400) return Math.round(s / 3600) + 'h';
    return Math.round(s / 86400) + 'd';
  }

  function buildTelemetryHealthPanel(state) {
    var econ = (state && state.economy) || {};
    var totals = econ.totals || {};
    var cov = econ.coverage || {};
    var sum = (state && state.summary) || {};
    var attTotal = Number(totals.attemptsTotal || cov.attemptsTotal || sum.totalAttempts || 0);
    var attUnknown = Number(totals.attemptsUnknownTokens != null ? totals.attemptsUnknownTokens : (cov.attemptsTokensUnknown || 0));
    var tokCovPct = totals.covTokAttemptsPct != null
      ? Math.round(Number(totals.covTokAttemptsPct) * 10) / 10
      : (attTotal > 0 ? Math.round(((attTotal - attUnknown) / attTotal) * 1000) / 10 : Number(totals.covTokCardsPct || 0));
    var timeCovPct = totals.covTimeAttemptsPct != null
      ? Math.round(Number(totals.covTimeAttemptsPct) * 10) / 10
      : (attTotal > 0 ? Math.round((Number(cov.attemptsWithSeconds || 0) / attTotal) * 1000) / 10 : 0);
    var cachePct = Math.round(Number(totals.cacheSharePct != null ? totals.cacheSharePct : (sum.cacheSharePct || 0)) * 10) / 10;
    var unknownPct = attTotal > 0 ? Math.round((attUnknown / attTotal) * 1000) / 10 : 0;

    var tel = projUiState.telemetry || {};
    var gates = projUiState.gates || {};
    var warningsArr = Array.isArray(sum.warnings) ? sum.warnings : [];
    var redCount = Number(gates.redCount || 0);
    var blocks24h = Number(gates.guardBlocks24h || 0);
    var yellowCount = blocks24h + warningsArr.length;
    var anyStale = Boolean((tel.toolUsage && tel.toolUsage.stale) || (tel.plumbEvents && tel.plumbEvents.stale) || (tel.guardEvents && tel.guardEvents.stale));
    var overallStatus = gates.status || (redCount > 0 ? 'red' : ((yellowCount > 0 || anyStale) ? 'warn' : 'ok'));
    var pillCls = overallStatus === 'red' ? 'bad' : (overallStatus === 'warn' ? 'amber' : 'ok');
    var statusText = overallStatus === 'red'
      ? tr('v3.project.health.red', 'RED GATE')
      : (overallStatus === 'warn' ? tr('v3.project.health.warn', 'ATTENTION') : tr('v3.project.health.ok', 'HEALTHY'));

    var logRows = [
      { name: 'tool-usage.log', info: tel.toolUsage },
      { name: 'plumb-events.jsonl', info: tel.plumbEvents },
      { name: 'guard-events.jsonl', info: tel.guardEvents }
    ].map(function (item) {
      var inf = item.info;
      var stCls = !inf ? 'blue' : (!inf.exists ? 'bad' : (inf.stale ? 'amber' : 'ok'));
      var stLbl = !inf
        ? tr('v3.project.ram.polling', 'polling...')
        : (!inf.exists ? tr('v3.project.health.missing', 'MISSING') : (inf.stale ? tr('v3.project.health.stale', 'STALE') : tr('v3.project.health.fresh', 'FRESH')));
      var sizeStr = (inf && inf.exists) ? (inf.bytes >= 1024 ? (Math.round(inf.bytes / 102.4) / 10 + ' KB') : (inf.bytes + ' B')) : '\u2014';
      return '<li>' +
        '<span class="k mono">' + esc(item.name) + '</span>' +
        '<span class="v" style="display:inline-flex;align-items:center;gap:8px">' +
          '<span class="mono" style="opacity:.75">' + esc(sizeStr) + ' \u00b7 ' + esc(fmtAgeHuman(inf)) + '</span>' +
          '<span class="pj-pill ' + stCls + '">' + esc(stLbl) + '</span>' +
        '</span>' +
      '</li>';
    }).join('');

    return (
      '<section class="pj-panel" id="pj-telemetry-health">' +
        '<div class="pj-panel-head">' +
          '<div><h3>' + esc(tr('v3.project.health.title', 'Telemetry Health & Live Gates')) + '</h3>' +
          '<div class="pj-panel-sub">' + esc(tr('v3.project.health.sub', 'Token / time / cache coverage, unknown share, log freshness, and red/yellow board gates')) + '</div></div>' +
          '<div style="display:flex;align-items:center;gap:8px">' +
            '<span class="pj-pill ' + pillCls + '"><span class="pj-dot ' + (pillCls === 'amber' ? 'warn' : pillCls) + '"></span>' + esc(statusText) + '</span>' +
            '<button type="button" class="pj-btn" id="pj-tel-refresh">\u21bb ' + esc(tr('v3.project.ram.refresh', 'Refresh')) + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="pj-sp-grid">' +
          '<div class="pj-sp-tile"><div class="pj-sp-tile-lbl">' + esc(tr('v3.project.health.tokCov', 'Token coverage')) + '</div><div class="pj-sp-tile-val">' + tokCovPct + '%</div><div class="pj-sp-tile-sub">' + fmtNum(totals.covTokCardsPct || 0) + '% cards</div></div>' +
          '<div class="pj-sp-tile"><div class="pj-sp-tile-lbl">' + esc(tr('v3.project.health.timeCov', 'Time coverage')) + '</div><div class="pj-sp-tile-val">' + timeCovPct + '%</div><div class="pj-sp-tile-sub">' + fmtNum(cov.attemptsWithSeconds || 0) + '/' + fmtNum(attTotal) + ' att.</div></div>' +
          '<div class="pj-sp-tile"><div class="pj-sp-tile-lbl">' + esc(tr('v3.project.health.cacheCov', 'Cache coverage')) + '</div><div class="pj-sp-tile-val">' + cachePct + '%</div><div class="pj-sp-tile-sub">' + fmtNum(cov.attemptsWithCacheRead || 0) + ' cached att.</div></div>' +
          '<div class="pj-sp-tile"><div class="pj-sp-tile-lbl">' + esc(tr('v3.project.health.unknownShare', 'Unknown share')) + '</div><div class="pj-sp-tile-val" style="color:' + (unknownPct > 30 ? '#e6a552' : '#7ee787') + '">' + unknownPct + '%</div><div class="pj-sp-tile-sub">' + fmtNum(attUnknown) + ' att. \u00b7 ' + fmtNum(totals.blindSpots || cov.blindSpotCount || 0) + ' blind</div></div>' +
        '</div>' +
        '<div class="pj-grid-2" style="margin-top:10px">' +
          '<div>' +
            '<div class="pj-panel-sub" style="margin-bottom:6px;font-weight:600;color:#e6edf3">' + esc(tr('v3.project.health.logsTitle', 'Log freshness (/api/status)')) + '</div>' +
            '<ul class="pj-kv">' + logRows + '</ul>' +
          '</div>' +
          '<div>' +
            '<div class="pj-panel-sub" style="margin-bottom:6px;font-weight:600;color:#e6edf3">' + esc(tr('v3.project.health.gatesTitle', 'Live gates traffic light')) + '</div>' +
            '<ul class="pj-kv">' +
              '<li><span class="k">' + esc(tr('v3.project.health.redGates', 'Red gates')) + '</span><span class="v"><span class="pj-pill ' + (redCount > 0 ? 'bad' : 'ok') + '">' + fmtNum(redCount) + '</span></span></li>' +
              '<li><span class="k">' + esc(tr('v3.project.health.findings', 'Board findings')) + ' / ' + esc(tr('v3.project.health.failedRuns', 'Failed runs')) + '</span><span class="v mono">' + fmtNum(gates.findingsCount || 0) + ' / ' + fmtNum(gates.failedRuns || 0) + '</span></li>' +
              '<li><span class="k">' + esc(tr('v3.project.health.yellowGates', 'Yellow gates')) + ' (' + esc(tr('v3.project.health.blocks24h', 'Guard blocks (24h)')) + ')</span><span class="v"><span class="pj-pill ' + (yellowCount > 0 ? 'amber' : 'ok') + '">' + fmtNum(blocks24h) + '</span></span></li>' +
              '<li><span class="k">' + esc(tr('v3.project.health.warnings', 'Board warnings')) + '</span><span class="v mono">' + fmtNum(warningsArr.length) + '</span></li>' +
            '</ul>' +
          '</div>' +
        '</div>' +
      '</section>'
    );
  }

  function buildProjectOverview(state) {
    var p = (state && state.project) || {};
    var sum = (state && state.summary) || {};
    var forma = (state && state.forma) || {};
    var goals = (state && state.goals) || {};

    var protoVer = p.protocolVersion || '0.0.0';
    var boardsCount = Array.isArray(forma.boards) && forma.boards.length ? forma.boards.length : 10;
    var totalCards = sum.totalCards || 0;
    var doneCards = sum.doneCards || 0;
    var activeCards = sum.activeCards || 0;
    var attemptsCap = p.attemptBudget != null ? p.attemptBudget : 3;
    var cycleVol = p.cycleThreshold != null ? p.cycleThreshold : 25;
    var parallelJobs = p.parallelJobs != null ? p.parallelJobs : 6;
    var cleanZone = p.cleanZone || { ok: true, guardsCount: Array.isArray(forma.guards) ? forma.guards.length : 0, guardEventsTotal: 0 };
    var adapters = Array.isArray(p.adapters) ? p.adapters : [];
    var envKeys = Array.isArray(p.envKeys) ? p.envKeys : [];
    var goalsCount = Array.isArray(goals.targetTasks) ? goals.targetTasks.length : 0;
    var drive = getRamDriveLabel(state);

    var execCap = readPref('forma.sp.executors', String(parallelJobs));
    var ctxCap = readPref('forma.sp.context', '250K');
    var activePreset = (forma && forma.activePreset) || {};
    var activePresetKey = activePreset.presetKey || readPref('forma.sp.mode', 'tier2');
    var activeEngine = projUiState.presetEngine || activePreset.engine || (adapters[0] && adapters[0].id) || '';
    var modeVal = activePresetKey;
    var presetStatusHtml = projUiState.presetStatus
      ? '<div class="pj-panel-sub" style="margin-top:6px;color:' + (projUiState.presetError ? '#f85149' : '#7ee787') + '">' + esc(projUiState.presetStatus) + '</div>'
      : '';
    var engineOptsHtml = adapters.map(function (a) {
      return '<option value="' + esc(a.id) + '"' + (a.id === activeEngine ? ' selected' : '') + '>' + esc(a.id) + '</option>';
    }).join('');
    var rm = p.readinessMeta || null;
    var rmTpl = rm && rm.template ? ((rm.template.name || '-') + (rm.template.version ? ' v' + rm.template.version : '') + (rm.template.status ? ' (' + rm.template.status + ')' : '')) : '\u2014';

    var checks = [
      Boolean(p.name),
      projUiState.ram.state !== 'unmounted',
      attemptsCap > 0 && cycleVol > 0,
      cleanZone.ok !== false,
      adapters.length > 0,
      boardsCount >= 10,
      goalsCount > 0,
      Boolean(protoVer)
    ];
    var readyScore = checks.filter(Boolean).length;
    var readyPct = Math.round((readyScore / 8) * 100);

    var modes = [
      ['default', 'Default', tr('v3.project.mode.default', 'Standard route and role thresholds')],
      ['tier2', 'Tier 2', tr('v3.project.mode.tier2', 'Low-cost / free online models')],
      ['tier3', 'Tier 3', tr('v3.project.mode.tier3', 'Local fallback and offline runner')],
      ['custom', 'Custom', tr('v3.project.mode.custom', 'Custom node overrides in models.json')]
    ];

    var kpis =
      '<div class="pj-kpi-grid">' +
        '<div class="pj-kpi is-amber"><div class="pj-kpi-lbl">' + esc(tr('v3.project.kpi.protocol', 'Protocol')) + '</div><div class="pj-kpi-val">v' + esc(protoVer) + '</div><div class="pj-kpi-sub">FormaMind</div></div>' +
        '<div class="pj-kpi is-blue"><div class="pj-kpi-lbl">' + esc(tr('v3.project.kpi.boards', 'Boards / Epics')) + '</div><div class="pj-kpi-val">' + fmtNum(boardsCount) + '</div><div class="pj-kpi-sub">' + esc(tr('v3.project.kpi.boardsSub', '5 nodes + 5 helpers')) + '</div></div>' +
        '<div class="pj-kpi is-green"><div class="pj-kpi-lbl">' + esc(tr('v3.project.kpi.cards', 'Cards')) + '</div><div class="pj-kpi-val">' + fmtNum(totalCards) + '</div><div class="pj-kpi-sub">' + esc(tr('v3.project.kpi.cardsSub', '{done} done \u00b7 {active} active', { done: fmtNum(doneCards), active: fmtNum(activeCards) })) + '</div></div>' +
        '<div class="pj-kpi is-purple"><div class="pj-kpi-lbl">' + esc(tr('v3.project.kpi.thresholds', 'Cycle thresholds')) + '</div><div class="pj-kpi-val">' + fmtNum(attemptsCap) + ' / ' + fmtNum(cycleVol) + '</div><div class="pj-kpi-sub">' + esc(tr('v3.project.kpi.thresholdsSub', 'up to {parallel} parallel', { parallel: fmtNum(parallelJobs) })) + '</div></div>' +
        '<div class="pj-kpi ' + (cleanZone.ok ? 'is-green' : 'is-red') + '"><div class="pj-kpi-lbl">' + esc(tr('v3.project.kpi.cleanZone', 'Clean zone')) + '</div><div class="pj-kpi-val">' + (cleanZone.ok ? 'CLEAN' : 'ALERT') + '</div><div class="pj-kpi-sub">' + esc(tr('v3.project.kpi.cleanZoneSub', '{guards} guards \u00b7 {events} events', { guards: fmtNum(cleanZone.guardsCount || 0), events: fmtNum(cleanZone.guardEventsTotal || 0) })) + '</div></div>' +
        '<div class="pj-kpi is-amber"><div class="pj-kpi-lbl">' + esc(tr('v3.project.kpi.ram', 'RAM Drive')) + '</div><div class="pj-kpi-val" id="pj-kpi-ram-val">' + (projUiState.ram.state === 'mounted' ? projUiState.ram.pct + '%' : (projUiState.ram.state === 'unmounted' ? 'OFF' : '\u2014')) + '</div><div class="pj-kpi-sub" id="pj-kpi-ram-sub">' + esc(projUiState.ram.state === 'mounted' ? (projUiState.ram.usedGiB + '/' + projUiState.ram.totalGiB + ' GiB') : '/api/status') + '</div></div>' +
      '</div>';

    var cockpit =
      '<section class="pj-panel is-cockpit">' +
        '<div class="pj-panel-head">' +
          '<div><h3>' + esc(tr('v3.project.cockpit.title', 'Startup Readiness Cockpit')) + '</h3>' +
          '<div class="pj-panel-sub">' + esc(p.name || tr('v3.brand.fallback', 'Forma City')) + ' \u00b7 ' + esc(tr('v3.project.cockpit.sub', '{score}/8 checks passed', { score: readyScore })) + '</div></div>' +
          '<span class="pj-pill ok">' + readyPct + '%</span>' +
        '</div>' +
        '<div class="pj-progress"><span style="width:' + readyPct + '%"></span></div>' +
        '<div class="pj-sp-grid">' +
          '<div class="pj-sp-tile"><div class="pj-sp-tile-lbl">Protocol</div><div class="pj-sp-tile-val">v' + esc(protoVer) + '</div><div class="pj-sp-tile-sub">AGENTS.md &lt; 20 KB</div></div>' +
          '<div class="pj-sp-tile"><div class="pj-sp-tile-lbl">' + esc(tr('v3.project.kpi.ram', 'RAM Drive')) + '</div><div class="pj-sp-tile-val">' + esc(p.ramDrive || tr('v3.project.ram.notConfigured', 'Not configured')) + '</div><div class="pj-sp-tile-sub">GET /api/status</div></div>' +
          '<div class="pj-sp-tile"><div class="pj-sp-tile-lbl">' + esc(tr('v3.project.kpi.thresholds', 'Cycle thresholds')) + '</div><div class="pj-sp-tile-val">' + fmtNum(attemptsCap) + ' / ' + fmtNum(cycleVol) + '</div><div class="pj-sp-tile-sub">attempts / volume</div></div>' +
          '<div class="pj-sp-tile"><div class="pj-sp-tile-lbl">' + esc(tr('v3.project.cockpit.goals', 'Goals')) + '</div><div class="pj-sp-tile-val">' + fmtNum(goalsCount) + '</div><div class="pj-sp-tile-sub">project/goals/*/GOAL.md</div></div>' +
          '<div class="pj-sp-tile"><div class="pj-sp-tile-lbl">' + esc(tr('v3.project.cockpit.executors', 'Executors')) + ' <span class="pj-panel-sub">(' + esc(tr('v3.project.localPref', 'local')) + ')</span></div><div class="pj-seg">' +
            [['inf', '\u221e'], ['6', '6'], ['10', '10']].map(function (pair) {
              return '<button type="button" class="pj-seg-btn' + (execCap === pair[0] ? ' on' : '') + '" data-pj-exec="' + pair[0] + '">' + pair[1] + '</button>';
            }).join('') +
          '</div><div class="pj-sp-tile-sub">' + esc(tr('v3.project.localPrefHint', 'Browser pref \u00b7 max: ')) + (execCap === 'inf' ? '\u221e' : esc(execCap)) + '</div></div>' +
          '<div class="pj-sp-tile"><div class="pj-sp-tile-lbl">' + esc(tr('v3.project.cockpit.sessionCtx', 'Session context')) + ' <span class="pj-panel-sub">(' + esc(tr('v3.project.localPref', 'local')) + ')</span></div><div class="pj-seg">' +
            [['250K', '250K'], ['300K', '300K'], ['off', 'off']].map(function (pair) {
              return '<button type="button" class="pj-seg-btn' + (ctxCap === pair[0] ? ' on' : '') + '" data-pj-ctx="' + pair[0] + '">' + pair[1] + '</button>';
            }).join('') +
          '</div><div class="pj-sp-tile-sub">' + esc(tr('v3.project.localPrefHint', 'Browser pref \u00b7 limit: ')) + esc(ctxCap) + '</div></div>' +
        '</div>' +
        (engineOptsHtml
          ? '<div style="display:flex;align-items:center;gap:8px;margin-top:10px;flex-wrap:wrap">' +
              '<label class="pj-panel-sub" for="pj-preset-engine">' + esc(tr('v3.project.mode.engine', 'Preset engine:')) + '</label>' +
              '<select id="pj-preset-engine" class="pj-search" style="width:auto;min-width:120px">' + engineOptsHtml + '</select>' +
            '</div>'
          : '') +
        '<div class="pj-modes-grid">' +
          modes.map(function (m) {
            var on = modeVal === m[0];
            return '<label class="pj-mode-card' + (on ? ' on' : '') + '">' +
              '<input type="radio" name="pjMode" value="' + m[0] + '" data-pj-mode="' + m[0] + '"' + (on ? ' checked' : '') + '>' +
              '<span class="pj-mode-title">' + esc(m[1]) + '</span>' +
              '<span class="pj-mode-desc">' + esc(m[2]) + '</span>' +
            '</label>';
          }).join('') +
        '</div>' +
        presetStatusHtml +
        '<div class="pj-harness-row">' +
          '<strong style="color:#e6edf3">' + esc(tr('v3.project.cockpit.adapters', 'Adapters:')) + '</strong>' +
          adapters.slice(0, 6).map(function (a) {
            var t = getStatusTone(a.status);
            return '<span class="pj-pill ' + t + '"><span class="pj-dot ' + t + '"></span>' + esc(a.id) + '</span>';
          }).join('') +
          '<button type="button" class="pj-btn" style="margin-left:auto" data-pj-goto="topology">' + esc(tr('v3.project.cockpit.openTopology', 'Open 10-board topology')) + ' \u2192</button>' +
        '</div>' +
      '</section>';

    var envHtml = envKeys.length
      ? envKeys.map(function (k) {
        var name = typeof k === 'string' ? k : (k && k.name);
        var isSet = typeof k === 'object' && k ? Boolean(k.set) : false;
        return '<span class="pj-pill ' + (isSet ? 'ok' : '') + '"><span class="pj-dot ' + (isSet ? 'ok' : 'warn') + '"></span>' + esc(name) + '</span>';
      }).join('')
      : '<span class="pj-panel-sub">' + esc(tr('v3.project.env.empty', 'No environment keys declared.')) + '</span>';

    var metaGrid =
      '<div class="pj-grid-2">' +
        '<section class="pj-panel">' +
          '<div class="pj-panel-head"><h3>' + esc(tr('v3.project.passport.title', 'Workspace Passport')) + '</h3><span class="pj-pill amber">PROJECT.md</span></div>' +
          '<ul class="pj-kv">' +
            '<li><span class="k">' + esc(tr('v3.project.passport.name', 'Project')) + '</span><span class="v">' + esc(p.name || '-') + '</span></li>' +
            '<li><span class="k">' + esc(tr('v3.project.passport.language', 'Language')) + '</span><span class="v">' + esc(p.language || '-') + '</span></li>' +
            '<li><span class="k">' + esc(tr('v3.project.passport.protocol', 'Protocol version')) + '</span><span class="v">v' + esc(protoVer) + '</span></li>' +
            '<li><span class="k">' + esc(tr('v3.project.passport.models', 'Models / Providers')) + '</span><span class="v">' + fmtNum(p.modelsCount || 0) + ' / ' + fmtNum(p.providersCount || 0) + '</span></li>' +
            '<li><span class="k">' + esc(tr('v3.project.passport.ramDrive', 'RAM Drive')) + '</span><span class="v">' + esc(p.ramDrive || drive) + '</span></li>' +
            '<li><span class="k">' + esc(tr('v3.project.passport.quarantine', 'Quarantine dir')) + '</span><span class="v">' + esc((p.hygiene && p.hygiene.quarantineDir) || '-') + '</span></li>' +
            (rm ? '<li><span class="k">SETUP.md / ROUTE.md</span><span class="v">' + (rm.setupPresent ? 'OK' : '\u2014') + ' / ' + (rm.routePresent ? 'OK' : '\u2014') + '</span></li>' : '') +
            (rm && rm.template ? '<li><span class="k">TEMPLATE.json</span><span class="v">' + esc(rmTpl) + '</span></li>' : '') +
          '</ul>' +
        '</section>' +
        '<section class="pj-panel">' +
          '<div class="pj-panel-head"><h3>' + esc(tr('v3.project.env.title', '.env Keys (names only)')) + '</h3><span class="pj-pill ok">' + esc(tr('v3.project.env.count', '{count} keys', { count: fmtNum(envKeys.length) })) + '</span></div>' +
          '<div class="pj-chip-list">' + envHtml + '</div>' +
          '<div class="pj-panel-sub">' + esc(tr('v3.project.env.note', 'Secret values are never read or rendered.')) + '</div>' +
        '</section>' +
      '</div>';

    return kpis + buildTelemetryHealthPanel(state) + cockpit + metaGrid;
  }

  function buildProjectAdapters(state) {
    var p = (state && state.project) || {};
    var adapters = Array.isArray(p.adapters) ? p.adapters : [];

    if (!adapters.length) {
      return '<section class="pj-panel"><div class="pj-panel-head"><h3>' +
        esc(tr('v3.project.adapters.title', 'Adapters & Engines ({count})', { count: 0 })) +
        '</h3></div><div class="pj-panel-sub">' + esc(tr('v3.project.adapters.empty', 'No adapters detected.')) + '</div></section>';
    }

    var cardsHtml = adapters.map(function (a) {
      var tone = getStatusTone(a.status);
      var stLabel = String(a.status || 'active').toUpperCase();
      return (
        '<article class="pj-adapter-card">' +
          '<div class="pj-adapter-top">' +
            '<div class="pj-adapter-name"><span class="pj-dot ' + tone + '"></span>' + esc(a.name || a.id) + '</div>' +
            '<span class="pj-pill ' + tone + '">' + esc(stLabel) + '</span>' +
          '</div>' +
          '<div class="pj-panel-sub mono">' + esc(a.zone || '-') + ' \u00b7 ' + esc(a.plan || 'unknown') + ' \u00b7 ' + esc(a.defaultModel || 'unknown') + '</div>' +
          '<div class="pj-adapter-stats">' +
            '<div class="pj-mini-stat"><span class="l">' + esc(tr('v3.project.adapters.cards', 'Cards')) + '</span><span class="v">' + fmtNum(a.cards || 0) + '</span></div>' +
            '<div class="pj-mini-stat"><span class="l">' + esc(tr('v3.project.adapters.attempts', 'Attempts')) + '</span><span class="v">' + fmtNum(a.attempts || 0) + '</span></div>' +
            '<div class="pj-mini-stat"><span class="l">' + esc(tr('v3.project.adapters.tokens', 'Tokens')) + '</span><span class="v">' + esc(fmtTok(a.tokens || 0)) + '</span></div>' +
          '</div>' +
        '</article>'
      );
    }).join('');

    var rowsHtml = adapters.map(function (a) {
      var tone = getStatusTone(a.status);
      return '<tr>' +
        '<td><strong class="mono" style="color:#e6a552">' + esc(a.id) + '</strong></td>' +
        '<td class="mono">' + esc(a.zone || '-') + '</td>' +
        '<td><span class="pj-pill ' + tone + '">' + esc(String(a.status || 'active').toUpperCase()) + '</span></td>' +
        '<td class="mono">' + esc(a.defaultModel || 'unknown') + '</td>' +
        '<td class="mono">' + esc(a.plan || 'unknown') + '</td>' +
      '</tr>';
    }).join('');

    return (
      '<section class="pj-panel">' +
        '<div class="pj-panel-head"><div><h3>' + esc(tr('v3.project.adapters.title', 'Adapters & Engines ({count})', { count: fmtNum(adapters.length) })) + '</h3>' +
        '<div class="pj-panel-sub">' + esc(tr('v3.project.adapters.sub', 'Live slice from workspace')) + '</div></div><span class="pj-pill ok">sync-engines \u2713</span></div>' +
        '<div class="pj-adapter-grid">' + cardsHtml + '</div>' +
      '</section>' +
      '<section class="pj-panel">' +
        '<div class="pj-panel-head"><h3>' + esc(tr('v3.project.adapters.matrixTitle', 'Engine Defaults & Status')) + '</h3></div>' +
        '<div class="pj-tbl-wrap"><table class="pj-tbl">' +
          '<thead><tr><th>' + esc(tr('v3.project.tbl.engine', 'Engine')) + '</th><th>' + esc(tr('v3.project.tbl.zone', 'Zone')) + '</th><th>' + esc(tr('v3.project.tbl.status', 'Status')) + '</th><th>' + esc(tr('v3.project.tbl.model', 'Default model')) + '</th><th>' + esc(tr('v3.project.tbl.plan', 'Plan')) + '</th></tr></thead>' +
          '<tbody>' + rowsHtml + '</tbody>' +
        '</table></div>' +
      '</section>'
    );
  }

  function buildProjectHygiene(state) {
    var p = (state && state.project) || {};
    var hygiene = p.hygiene || { ok: true, score: 100, status: 'clean', checks: [], violations: [], exemptedPaths: [] };
    var cleanZone = p.cleanZone || { ok: hygiene.ok !== false, guardEventsTotal: 0, byGuard: {} };
    var score = hygiene.score != null ? Number(hygiene.score) : 100;
    var checks = Array.isArray(hygiene.checks) ? hygiene.checks : [];
    var violations = Array.isArray(hygiene.violations) ? hygiene.violations : [];
    var exemptedPaths = Array.isArray(hygiene.exemptedPaths) ? hygiene.exemptedPaths : [];
    var byGuard = cleanZone.byGuard || {};
    var guardEntries = Object.keys(byGuard).map(function (k) { return [k, byGuard[k]]; }).sort(function (a, b) { return (b[1] || 0) - (a[1] || 0); });
    var maxG = guardEntries.length ? Math.max(1, guardEntries[0][1] || 1) : 1;

    var checksHtml = checks.map(function (c) {
      var st = c.status || (c.ok === false ? 'warn' : 'ok');
      var tone = getStatusTone(st);
      var detail = c.note || c.detail || (c.count != null ? String(c.count) : '\u2014');
      return '<tr>' +
        '<td class="mono"><strong>' + esc(c.label || c.name || c.id || 'check') + '</strong></td>' +
        '<td><span class="pj-pill ' + tone + '">' + esc(String(st).toUpperCase()) + '</span></td>' +
        '<td class="pj-panel-sub">' + esc(detail) + '</td>' +
      '</tr>';
    }).join('');

    var barsHtml = guardEntries.length
      ? guardEntries.slice(0, 8).map(function (entry, idx) {
        var color = ['amber', 'red', 'blue', 'purple', 'green'][idx % 5];
        var w = Math.max(3, Math.round(((entry[1] || 0) / maxG) * 100));
        return '<div>' +
          '<div class="pj-bar-top"><span class="mono">' + esc(entry[0]) + '</span><span class="mono">' + fmtNum(entry[1]) + '</span></div>' +
          '<div class="pj-bar-track"><div class="pj-bar-fill ' + color + '" style="width:' + w + '%"></div></div>' +
        '</div>';
      }).join('')
      : '<div class="pj-panel-sub">0</div>';

    var violHtml = violations.length
      ? '<div class="pj-chip-list">' + violations.map(function (v) {
        return '<span class="pj-code-inline">' + esc(typeof v === 'string' ? v : (v.path || v.zone || JSON.stringify(v))) + '</span>';
      }).join('') + '</div>'
      : '<div class="pj-panel-sub">' + esc(tr('v3.project.hygiene.noViolations', 'Zero hygiene violations detected.')) + '</div>';

    var exHtml = exemptedPaths.length
      ? '<div class="pj-chip-list">' + exemptedPaths.map(function (e) { return '<span class="pj-code-inline">' + esc(e) + '</span>'; }).join('') + '</div>'
      : '<div class="pj-panel-sub">' + esc(tr('v3.project.hygiene.noExemptions', 'No exemptions configured.')) + '</div>';

    return (
      '<div class="pj-kpi-grid">' +
        '<div class="pj-kpi is-green"><div class="pj-kpi-lbl">' + esc(tr('v3.project.hygiene.score', 'Hygiene Score')) + '</div><div class="pj-kpi-val">' + fmtNum(score) + '%</div><div class="pj-kpi-sub">HYGIENE.json</div></div>' +
        '<div class="pj-kpi ' + (cleanZone.ok ? 'is-green' : 'is-red') + '"><div class="pj-kpi-lbl">' + esc(tr('v3.project.hygiene.clean', 'Core Cleanliness')) + '</div><div class="pj-kpi-val">' + (cleanZone.ok ? 'PASS' : 'WARN') + '</div><div class="pj-kpi-sub">' + esc(hygiene.status || 'clean') + '</div></div>' +
        '<div class="pj-kpi is-amber"><div class="pj-kpi-lbl">' + esc(tr('v3.project.hygiene.guards', 'Guard Events')) + '</div><div class="pj-kpi-val">' + fmtNum(cleanZone.guardEventsTotal || 0) + '</div><div class="pj-kpi-sub">guard-events.jsonl</div></div>' +
        '<div class="pj-kpi is-blue"><div class="pj-kpi-lbl">' + esc(tr('v3.project.hygiene.exemptions', 'Exemptions')) + '</div><div class="pj-kpi-val">' + fmtNum(hygiene.exempted || exemptedPaths.length) + '</div><div class="pj-kpi-sub">' + esc(hygiene.quarantineDir || '-') + '</div></div>' +
      '</div>' +
      '<section class="pj-panel">' +
        '<div class="pj-panel-head"><h3>' + esc(tr('v3.project.hygiene.checksTitle', 'Hygiene & Clean Zone Checks')) + '</h3><span class="pj-pill ok">' + fmtNum(score) + '/100</span></div>' +
        '<div class="pj-progress' + (score < 70 ? ' bad' : (score < 90 ? ' warn' : '')) + '"><span style="width:' + Math.max(0, Math.min(100, score)) + '%"></span></div>' +
        '<div class="pj-tbl-wrap"><table class="pj-tbl">' +
          '<thead><tr><th>' + esc(tr('v3.project.tbl.check', 'Check')) + '</th><th>' + esc(tr('v3.project.tbl.status', 'Status')) + '</th><th>' + esc(tr('v3.project.tbl.details', 'Details')) + '</th></tr></thead>' +
          '<tbody>' + checksHtml + '</tbody>' +
        '</table></div>' +
      '</section>' +
      '<div class="pj-grid-2">' +
        '<section class="pj-panel">' +
          '<div class="pj-panel-head"><h3>' + esc(tr('v3.project.hygiene.guardsTitle', 'Guard Triggers')) + '</h3><span class="pj-pill amber">forma-core</span></div>' +
          '<div class="pj-bars">' + barsHtml + '</div>' +
        '</section>' +
        '<section class="pj-panel">' +
          '<div class="pj-panel-head"><h3>' + esc(tr('v3.project.hygiene.violationsTitle', 'Active Hygiene Violations')) + '</h3><span class="pj-pill ' + (violations.length ? 'bad' : 'ok') + '">' + fmtNum(violations.length) + '</span></div>' +
          violHtml +
        '</section>' +
      '</div>' +
      '<section class="pj-panel">' +
        '<div class="pj-panel-head"><h3>' + esc(tr('v3.project.hygiene.exemptionsTitle', 'Documented HYGIENE.json Exemptions')) + '</h3><span class="pj-pill">' + fmtNum(exemptedPaths.length) + '</span></div>' +
        exHtml +
      '</section>'
    );
  }

  function filterProjectReleases(releases, query) {
    var q = String(query || '').trim().toLowerCase();
    if (!q) return releases;
    var qNoV = q.replace(/^v/, '');
    return releases.filter(function (r) {
      var ver = String(r.ver || r.version || '').replace(/^v/i, '');
      var hay = [ver, 'v' + ver, r.date, r.title, r.summary].join(' ').toLowerCase();
      return hay.indexOf(q) !== -1 || (qNoV && hay.indexOf(qNoV) !== -1);
    });
  }

  function buildReleasesTimelineHtml(filtered, q) {
    return filtered.length
      ? filtered.map(function (r, idx) {
        var ver = String(r.ver || r.version || '').replace(/^v/i, '');
        return '<article class="pj-rel-card' + (idx === 0 && !q ? ' is-latest' : '') + '">' +
          '<div class="pj-rel-head">' +
            '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
              '<span class="pj-rel-ver">v' + esc(ver) + '</span>' +
              (idx === 0 && !q ? '<span class="pj-pill amber">' + esc(tr('v3.project.releases.latest', 'LATEST')) + '</span>' : '') +
              (r.title ? '<span class="pj-rel-title">' + esc(r.title) + '</span>' : '') +
            '</div>' +
            (r.date ? '<span class="pj-pill">' + esc(r.date) + '</span>' : '') +
          '</div>' +
          '<div class="pj-rel-body">' + esc(r.summary || '') + '</div>' +
        '</article>';
      }).join('')
      : '<div class="pj-panel-sub" style="padding:14px">' + esc(tr('v3.project.releases.empty', 'No releases match.')) + '</div>';
  }

  function buildProjectReleases(state) {
    var p = (state && state.project) || {};
    var releases = Array.isArray(p.releases) ? p.releases : [];
    var q = projUiState.releaseQuery.trim().toLowerCase();
    var filtered = filterProjectReleases(releases, q);
    var timelineHtml = buildReleasesTimelineHtml(filtered, q);

    var cycleHtml = '';
    if (p.latestCycle && p.latestCycle.title) {
      cycleHtml =
        '<section class="pj-panel">' +
          '<div class="pj-panel-head"><h3>' + esc(tr('v3.project.journal.title', 'Latest Closed Cycle (JOURNAL.md)')) + '</h3>' +
            (p.latestCycle.date ? '<span class="pj-pill ok">' + esc(p.latestCycle.date) + '</span>' : '') +
          '</div>' +
          '<div class="pj-panel-sub">' + esc(p.latestCycle.title) + (p.latestCycle.cyclesCount ? ' \u00b7 ' + fmtNum(p.latestCycle.cyclesCount) + ' ' + esc(tr('v3.project.journal.cycles', 'cycles')) : '') + '</div>' +
        '</section>';
    }

    var execRuns = Array.isArray(p.executorRuns) ? p.executorRuns : [];
    var execHtml = '';
    if (execRuns.length) {
      var execRows = execRuns.map(function (r) {
        var stTone = getStatusTone(r.status === 'ok' ? 'active' : r.status);
        return '<tr>' +
          '<td class="mono">' + esc(r.ts ? String(r.ts).slice(0, 16).replace('T', ' ') : '\u2014') + '</td>' +
          '<td><span class="pj-pill ' + stTone + '">' + esc(String(r.status || 'unknown').toUpperCase()) + '</span></td>' +
          '<td class="mono">' + esc(r.epic || r.mode || '\u2014') + '</td>' +
          '<td class="pj-panel-sub">' + esc(r.summary || '\u2014') + '</td>' +
        '</tr>';
      }).join('');
      execHtml =
        '<section class="pj-panel">' +
          '<div class="pj-panel-head"><h3>' + esc(tr('v3.project.execRuns.title', 'Executor Runs (tail)')) + '</h3><span class="pj-pill">' + fmtNum(p.executorRunsCount || execRuns.length) + '</span></div>' +
          '<div class="pj-tbl-wrap"><table class="pj-tbl">' +
            '<thead><tr><th>Time</th><th>Status</th><th>Epic</th><th>Summary</th></tr></thead>' +
            '<tbody>' + execRows + '</tbody>' +
          '</table></div>' +
        '</section>';
    }

    return (
      '<section class="pj-panel">' +
        '<div class="pj-panel-head">' +
          '<div><h3>' + esc(tr('v3.project.releases.title', 'Protocol Release History')) + '</h3>' +
          '<div class="pj-panel-sub" id="pj-rel-count">' + esc(tr('v3.project.releases.showing', 'Showing {shown} of {total} releases', { shown: fmtNum(filtered.length), total: fmtNum(releases.length) })) + '</div></div>' +
          '<input type="search" class="pj-search" id="pj-rel-search" value="' + esc(projUiState.releaseQuery) + '" placeholder="' + esc(tr('v3.project.releases.searchPh', 'Filter by version or text...')) + '">' +
        '</div>' +
        '<div class="pj-timeline">' + timelineHtml + '</div>' +
      '</section>' +
      cycleHtml +
      execHtml
    );
  }

  function getBoardsList(state) {
    var forma = (state && state.forma) || {};
    if (Array.isArray(forma.boards) && forma.boards.length && forma.boards[0] && forma.boards[0].code) {
      return forma.boards;
    }
    return CANONICAL_BOARDS;
  }

  function buildProjectSettings(state) {
    var p = (state && state.project) || {};
    var boards = getBoardsList(state);

    var epicRows = boards.map(function (b) {
      var chain = Array.isArray(b.stageChain) ? b.stageChain.join(' \u2192 ') : '';
      return '<tr>' +
        '<td class="mono"><strong style="color:#e6a552">' + esc(b.number) + '</strong> \u00b7 ' + esc(b.code) + '</td>' +
        '<td><span class="pj-pill blue">' + esc(b.owner || '-') + '</span></td>' +
        '<td class="mono">' + esc(b.approvalMode || '-') + '</td>' +
        '<td class="mono pj-panel-sub">' + esc(chain) + '</td>' +
      '</tr>';
    }).join('');

    return (
      buildRamMonitorCard(state) +
      '<section class="pj-panel">' +
        '<div class="pj-panel-head"><h3>' + esc(tr('v3.project.settings.thresholdsTitle', 'Thresholds & Intervals (PROJECT.md)')) + '</h3><span class="pj-pill amber">v' + esc(p.protocolVersion || '0.0.0') + '</span></div>' +
        '<ul class="pj-kv">' +
          '<li><span class="k">' + esc(tr('v3.project.settings.attempts', 'Attempts per task')) + '</span><span class="v">' + fmtNum(p.attemptBudget != null ? p.attemptBudget : 3) + '</span></li>' +
          '<li><span class="k">' + esc(tr('v3.project.settings.volume', 'Cycle volume per epic')) + '</span><span class="v">' + fmtNum(p.cycleThreshold != null ? p.cycleThreshold : 25) + '</span></li>' +
          '<li><span class="k">' + esc(tr('v3.project.settings.parallel', 'Parallel Run jobs')) + '</span><span class="v">' + fmtNum(p.parallelJobs != null ? p.parallelJobs : 6) + '</span></li>' +
          '<li><span class="k">' + esc(tr('v3.project.settings.kitCap', 'Kit batch cap')) + '</span><span class="v">' + fmtNum(p.kitCap != null ? p.kitCap : 4) + '</span></li>' +
          '<li><span class="k">' + esc(tr('v3.project.settings.archivistInt', 'Archivist interval')) + '</span><span class="v">' + fmtNum(p.archivistInterval != null ? p.archivistInterval : 25) + '</span></li>' +
          '<li><span class="k">' + esc(tr('v3.project.settings.hygieneInt', 'Hygiene interval')) + '</span><span class="v">' + fmtNum(p.hygieneInterval != null ? p.hygieneInterval : 25) + '</span></li>' +
        '</ul>' +
      '</section>' +
      '<section class="pj-panel">' +
        '<div class="pj-panel-head"><h3>' + esc(tr('v3.project.settings.boardsTitle', '10 Workshop Boards (boards.json)')) + '</h3><span class="pj-pill purple">' + fmtNum(boards.length) + '</span></div>' +
        '<div class="pj-tbl-wrap"><table class="pj-tbl">' +
          '<thead><tr><th>' + esc(tr('v3.project.tbl.code', 'Code')) + '</th><th>' + esc(tr('v3.project.tbl.curator', 'Owner')) + '</th><th>' + esc(tr('v3.project.tbl.mode', 'Approval mode')) + '</th><th>' + esc(tr('v3.project.tbl.chain', 'Stage chain')) + '</th></tr></thead>' +
          '<tbody>' + epicRows + '</tbody>' +
        '</table></div>' +
      '</section>'
    );
  }

  function buildProjectTopology(state) {
    var boards = getBoardsList(state);
    var cards = boards.map(function (b) {
      var chain = Array.isArray(b.stageChain) ? b.stageChain.join(' \u2192 ') : '';
      var pct = b.pct != null ? b.pct : 0;
      return '<article class="pj-adapter-card">' +
        '<div class="pj-adapter-top">' +
          '<div class="pj-adapter-name"><strong class="mono" style="color:#e6a552">' + esc(b.number) + '.</strong> ' + esc(b.code) + '</div>' +
          '<span class="pj-pill blue">' + esc(b.owner || '-') + '</span>' +
        '</div>' +
        '<div class="pj-panel-sub mono">' + esc(b.approvalMode || '-') + '</div>' +
        '<div class="pj-panel-sub mono" style="margin-top:4px">' + esc(chain) + '</div>' +
        (b.total != null
          ? '<div class="pj-progress" style="margin-top:8px"><span style="width:' + Math.max(0, Math.min(100, pct)) + '%"></span></div>' +
            '<div class="pj-panel-sub mono">' + fmtNum(b.done || 0) + '/' + fmtNum(b.total || 0) + ' (' + fmtNum(pct) + '%)</div>'
          : '') +
      '</article>';
    }).join('');

    return (
      '<section class="pj-panel">' +
        '<div class="pj-panel-head">' +
          '<div><h3>' + esc(tr('v3.project.topology.title', '10-Board Protocol Topology')) + '</h3>' +
          '<div class="pj-panel-sub">' + esc(tr('v3.project.topology.sub', '5 Wu-Xing nodes + 5 helper workshops')) + '</div></div>' +
          '<span class="pj-pill purple">' + fmtNum(boards.length) + '</span>' +
        '</div>' +
        '<div class="pj-adapter-grid">' + cards + '</div>' +
      '</section>'
    );
  }

  function updateProjectRamUi(view) {
    var v = view || document.getElementById('view-project');
    if (!v) return;
    var ramMiniEl = v.querySelector('#pj-ram-mini');
    if (ramMiniEl) ramMiniEl.innerHTML = renderProjectRamBadge(projUiState.state);

    var kVal = v.querySelector('#pj-kpi-ram-val');
    var kSub = v.querySelector('#pj-kpi-ram-sub');
    var r = projUiState.ram;
    if (kVal) {
      kVal.textContent = r.state === 'mounted' ? (r.pct + '%') : (r.state === 'unmounted' ? 'OFF' : '\u2014');
    }
    if (kSub) {
      kSub.textContent = r.state === 'mounted'
        ? (r.usedGiB + '/' + r.totalGiB + ' GiB')
        : (r.state === 'offline' ? tr('v3.project.ram.offlineShort', 'offline') : tr('v3.project.ram.unmountedShort', 'unmounted'));
    }

    var mon = v.querySelector('#pj-ram-monitor');
    if (mon && projUiState.subtab === 'settings') {
      mon.outerHTML = buildRamMonitorCard(projUiState.state);
    }

    var telPanel = v.querySelector('#pj-telemetry-health');
    if (telPanel && projUiState.subtab === 'overview') {
      telPanel.outerHTML = buildTelemetryHealthPanel(projUiState.state);
    }
  }

  function pollRamStatus() {
    var d = new Date();
    var pad2 = function (n) { return n < 10 ? '0' + n : String(n); };
    var nowStr = pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
    if (typeof fetch !== 'function') {
      projUiState.ram = {
        mounted: false,
        drive: projUiState.ram.drive || '',
        usedGiB: 0,
        totalGiB: 0,
        pct: 0,
        state: 'offline',
        checkedAt: nowStr,
        error: ''
      };
      updateProjectRamUi();
      return Promise.resolve(projUiState.ram);
    }
    return fetch('/api/status', { cache: 'no-store' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        if (data && data.telemetry) projUiState.telemetry = data.telemetry;
        if (data && data.gates) projUiState.gates = data.gates;
        var r = data && data.ram;
        if (r && r.mounted) {
          projUiState.ram = {
            mounted: true,
            drive: r.drive || '',
            usedGiB: r.usedGiB != null ? r.usedGiB : 0,
            totalGiB: r.totalGiB != null ? r.totalGiB : 0,
            pct: Number(r.pct != null ? r.pct : 0),
            state: 'mounted',
            checkedAt: nowStr,
            error: ''
          };
        } else {
          projUiState.ram = {
            mounted: false,
            drive: (r && r.drive) || '',
            usedGiB: 0,
            totalGiB: 0,
            pct: 0,
            state: 'unmounted',
            checkedAt: nowStr,
            error: (r && r.error) || ''
          };
        }
        updateProjectRamUi();
        return projUiState.ram;
      })
      .catch(function (err) {
        projUiState.ram = {
          mounted: false,
          drive: projUiState.ram.drive || '',
          usedGiB: 0,
          totalGiB: 0,
          pct: 0,
          state: 'offline',
          checkedAt: nowStr,
          error: (err && err.message) ? err.message : ''
        };
        updateProjectRamUi();
        return projUiState.ram;
      });
  }

  function renderProjectSubtab(view) {
    var bodyEl = view.querySelector('#pj-body');
    var topoSlot = view.querySelector('#pj-topology-slot');
    if (!bodyEl) return;

    var tabs = view.querySelectorAll('[data-pj-tab]');
    for (var i = 0; i < tabs.length; i += 1) {
      var isAct = tabs[i].getAttribute('data-pj-tab') === projUiState.subtab;
      tabs[i].classList.toggle('active', isAct);
      tabs[i].setAttribute('aria-selected', isAct ? 'true' : 'false');
    }

    if (projUiState.subtab === 'topology' && projUiState.existingTopology && topoSlot) {
      bodyEl.hidden = true;
      topoSlot.hidden = false;
      return;
    }

    bodyEl.hidden = false;
    if (topoSlot) topoSlot.hidden = true;

    var st = projUiState.state || root.FORMA_V3_STATE || {};
    if (projUiState.subtab === 'overview') bodyEl.innerHTML = buildProjectOverview(st);
    else if (projUiState.subtab === 'adapters') bodyEl.innerHTML = buildProjectAdapters(st);
    else if (projUiState.subtab === 'hygiene') bodyEl.innerHTML = buildProjectHygiene(st);
    else if (projUiState.subtab === 'releases') bodyEl.innerHTML = buildProjectReleases(st);
    else if (projUiState.subtab === 'settings') bodyEl.innerHTML = buildProjectSettings(st);
    else if (projUiState.subtab === 'topology') bodyEl.innerHTML = buildProjectTopology(st);
  }

  function syncProjectDarkTheme(tabName, subName) {
    var view = document.getElementById('view-project');
    var isProject = tabName ? (tabName === 'project') : Boolean(view && !view.hidden);
    if (typeof document !== 'undefined' && document.body) {
      // Theme is controlled globally by user Light/Dark toggle in v3-shell.js
    }
    if (isProject && view) {
      if (subName && ['overview', 'adapters', 'hygiene', 'releases', 'settings', 'topology'].indexOf(subName) !== -1) {
        projUiState.subtab = subName;
      }
      renderProjectSubtab(view);
      pollRamStatus();
    }
  }

  function bindProjectEventsOnce(view) {
    if (!projUiState.themeListenersBound && typeof document !== 'undefined') {
      projUiState.themeListenersBound = true;
      document.addEventListener('forma:v3-tab-change', function (ev) {
        var d = (ev && ev.detail) || {};
        syncProjectDarkTheme(d.tab, d.subtab);
      });
      if (typeof root.addEventListener === 'function') {
        root.addEventListener('forma:tabchange', function (ev) {
          var d = (ev && ev.detail) || {};
          syncProjectDarkTheme(d.tab, d.sub);
        });
      }
      document.addEventListener('forma:status', function (ev) {
        var data = ev && ev.detail;
        if (!data || typeof data !== 'object') return;
        projUiState.externalStatusSeen = true;
        if (data.telemetry) projUiState.telemetry = data.telemetry;
        if (data.gates) projUiState.gates = data.gates;
        var r = data.ram;
        if (r && r.mounted) {
          projUiState.ram = {
            mounted: true,
            drive: r.drive || '',
            usedGiB: r.usedGiB != null ? r.usedGiB : 0,
            totalGiB: r.totalGiB != null ? r.totalGiB : 0,
            pct: Number(r.pct != null ? r.pct : 0),
            state: 'mounted',
            checkedAt: projUiState.ram.checkedAt || '',
            error: ''
          };
          updateProjectRamUi();
        }
      });
      if (!projUiState.pollTimer) {
        projUiState.pollTimer = setInterval(function () {
          if (projUiState.externalStatusSeen) return;
          var v = document.getElementById('view-project');
          if (v && !v.hidden) pollRamStatus();
        }, 5000);
      }
    }

    if (projUiState.boundContainer === view) return;
    projUiState.boundContainer = view;

    view.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;

      var tabBtn = t.closest('[data-pj-tab]');
      if (tabBtn) {
        projUiState.subtab = tabBtn.getAttribute('data-pj-tab');
        try {
          if (root.history && typeof root.history.replaceState === 'function') {
            root.history.replaceState(null, '', '#project-' + projUiState.subtab);
          }
        } catch (_e) { /* ignore */ }
        renderProjectSubtab(view);
        return;
      }

      var gotoBtn = t.closest('[data-pj-goto]');
      if (gotoBtn) {
        projUiState.subtab = gotoBtn.getAttribute('data-pj-goto');
        try {
          if (root.history && typeof root.history.replaceState === 'function') {
            root.history.replaceState(null, '', '#project-' + projUiState.subtab);
          }
        } catch (_e) { /* ignore */ }
        renderProjectSubtab(view);
        return;
      }

      var execBtn = t.closest('[data-pj-exec]');
      if (execBtn) {
        writePref('forma.sp.executors', execBtn.getAttribute('data-pj-exec'));
        renderProjectSubtab(view);
        return;
      }

      var ctxBtn = t.closest('[data-pj-ctx]');
      if (ctxBtn) {
        writePref('forma.sp.context', ctxBtn.getAttribute('data-pj-ctx'));
        renderProjectSubtab(view);
        return;
      }

      if (t.closest('#pj-ram-refresh') || t.closest('#pj-tel-refresh')) {
        pollRamStatus();
      }
    });

    view.addEventListener('change', function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;
      if (t.id === 'pj-preset-engine') {
        projUiState.presetEngine = t.value || '';
        return;
      }
      var modeInp = t.closest('[data-pj-mode]');
      if (modeInp) {
        var presetKey = modeInp.getAttribute('data-pj-mode') || modeInp.value;
        var st = projUiState.state || root.FORMA_V3_STATE || {};
        var forma = st.forma || {};
        var engSel = view.querySelector('#pj-preset-engine');
        var engine = (engSel && engSel.value) || projUiState.presetEngine || (forma.activePreset && forma.activePreset.engine) || '';
        writePref('forma.sp.mode', presetKey);
        if (typeof fetch === 'function' && engine) {
          projUiState.presetError = false;
          projUiState.presetStatus = tr('v3.project.mode.saving', 'Saving preset {preset} for {engine}...', { preset: presetKey, engine: engine });
          renderProjectSubtab(view);
          fetch('/api/v3/model-preset', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ engine: engine, presetKey: presetKey })
          })
            .then(function (res) {
              return res.json().catch(function () { return {}; }).then(function (body) {
                if (!res.ok) throw new Error(body.error || ('HTTP ' + res.status));
                return body;
              });
            })
            .then(function (body) {
              if (body && body.activePreset && st.forma) st.forma.activePreset = body.activePreset;
              projUiState.presetError = false;
              projUiState.presetStatus = tr('v3.project.mode.saved', 'Saved preset {preset} for {engine}.', { preset: presetKey, engine: engine });
              renderProjectSubtab(view);
            })
            .catch(function (err) {
              projUiState.presetError = true;
              projUiState.presetStatus = tr('v3.project.mode.error', 'Failed to save preset: {msg}', { msg: (err && err.message) || 'error' });
              renderProjectSubtab(view);
            });
        } else {
          renderProjectSubtab(view);
        }
      }
    });

    view.addEventListener('input', function (ev) {
      if (ev.target && ev.target.id === 'pj-rel-search') {
        projUiState.releaseQuery = ev.target.value || '';
        var st = projUiState.state || root.FORMA_V3_STATE || {};
        var p = st.project || {};
        var releases = Array.isArray(p.releases) ? p.releases : [];
        var q = projUiState.releaseQuery.trim().toLowerCase();
        var filtered = filterProjectReleases(releases, q);
        var tlEl = view.querySelector('.pj-timeline');
        var cntEl = view.querySelector('#pj-rel-count');
        if (tlEl) tlEl.innerHTML = buildReleasesTimelineHtml(filtered, q);
        if (cntEl) cntEl.textContent = tr('v3.project.releases.showing', 'Showing {shown} of {total} releases', { shown: fmtNum(filtered.length), total: fmtNum(releases.length) });
      }
    });
  }

  function renderProjectTab(container, state, ctx) {
    var view = container || document.getElementById('view-project');
    if (!view) return;

    if (!projUiState.existingTopology) {
      var existing = view.querySelector('.dark-side-shell');
      if (existing && existing.parentNode) {
        existing.parentNode.removeChild(existing);
        projUiState.existingTopology = existing;
      }
    }

    var st = state || root.FORMA_V3_STATE || {};
    projUiState.state = st;
    if (ctx && ctx.ram && ctx.ram.mounted != null && projUiState.ram.state === 'pending') {
      projUiState.ram.mounted = Boolean(ctx.ram.mounted);
      projUiState.ram.drive = ctx.ram.drive || '';
      projUiState.ram.usedGiB = ctx.ram.usedGiB || 0;
      projUiState.ram.totalGiB = ctx.ram.totalGiB || 0;
      projUiState.ram.pct = Number(ctx.ram.pct || 0);
      projUiState.ram.state = ctx.ram.mounted ? 'mounted' : 'unmounted';
    }
    if (ctx && ctx.subtab && ['overview', 'adapters', 'hygiene', 'releases', 'settings', 'topology'].indexOf(ctx.subtab) !== -1) {
      projUiState.subtab = ctx.subtab;
    }

    var p = st.project || {};
    var pName = p.name || tr('v3.brand.fallback', 'Forma City');
    var protoVer = p.protocolVersion || '0.0.0';
    var mark = String(pName).replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || 'FM';

    var subtabs = [
      ['overview', tr('v3.project.subtab.overview', 'Overview & Readiness')],
      ['adapters', tr('v3.project.subtab.adapters', 'Adapters & Engines')],
      ['hygiene', tr('v3.project.subtab.hygiene', 'Hygiene & Clean Zone')],
      ['releases', tr('v3.project.subtab.releases', 'Releases & Journal')],
      ['settings', tr('v3.project.subtab.settings', 'Project Settings')],
      ['topology', '\u25d0 ' + tr('v3.project.subtab.topology', 'Topology (10)')]
    ];

    view.innerHTML =
      '<div class="pj-shell">' +
        '<div class="pj-topbar">' +
          '<div class="pj-brand-row">' +
            '<div class="pj-logo">' + esc(mark) + '</div>' +
            '<div><h2>' + esc(tr('v3.project.titlePrefix', 'Project')) + ' \u00b7 ' + esc(pName) + '</h2>' +
            '<div class="pj-brand-sub">' + esc(tr('v3.project.consoleSub', 'v{version} \u00b7 dark console', { version: protoVer })) + '</div></div>' +
          '</div>' +
          '<div class="pj-subtabs" role="tablist">' +
            subtabs.map(function (stItem) {
              var act = projUiState.subtab === stItem[0] ? ' active' : '';
              return '<button type="button" role="tab" aria-selected="' + (act ? 'true' : 'false') + '" class="pj-subtab' + act + '" data-pj-tab="' + stItem[0] + '">' + esc(stItem[1]) + '</button>';
            }).join('') +
          '</div>' +
          '<div class="pj-ram-mini" id="pj-ram-mini">' + renderProjectRamBadge(st) + '</div>' +
        '</div>' +
        '<div id="pj-body"></div>' +
        '<div id="pj-topology-slot" hidden></div>' +
      '</div>';

    if (projUiState.existingTopology) {
      var slot = view.querySelector('#pj-topology-slot');
      if (slot) slot.appendChild(projUiState.existingTopology);
    }

    bindProjectEventsOnce(view);
    renderProjectSubtab(view);
    syncProjectDarkTheme('project', projUiState.subtab);
  }

  // Register both tabs onto window.FORMA_V3_TABS
  if (root.FORMA_V3_TABS && typeof root.FORMA_V3_TABS.register === 'function') {
    root.FORMA_V3_TABS.register('docs', renderDocsTab);
    root.FORMA_V3_TABS.register('project', renderProjectTab);
  } else {
    root.FORMA_V3_TABS = root.FORMA_V3_TABS || {};
    root.FORMA_V3_TABS.docs = renderDocsTab;
    root.FORMA_V3_TABS.project = renderProjectTab;
  }

  // Export testable pure helpers for contract verification
  root.FORMA_V3_DOCS_PROJECT = {
    renderMarkdown: renderMarkdown,
    renderDocsTab: renderDocsTab,
    renderProjectTab: renderProjectTab,
    pollRamStatus: pollRamStatus,
    syncProjectDarkTheme: syncProjectDarkTheme
  };
})(typeof window !== 'undefined' ? window : globalThis);
