// V3 City 100vh HUD Screen (.forma/dashboard/web/js/v3-city.js)
// Strictly ASCII (Prohibition 19), zero project traces (Prohibition 16), zero external CDNs.
(function (root) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  var CITY_EN = {
    'v3.city.compass.south': 'SOUTH',
    'v3.city.compass.north': 'NORTH',
    'v3.city.compass.east': 'EAST',
    'v3.city.compass.west': 'WEST',
    'v3.city.quad.spring': 'SPRING \u00b7 Mountains',
    'v3.city.quad.autumn': 'AUTUMN \u00b7 River & Mill',
    'v3.city.quad.summer': 'SUMMER \u00b7 Plains',
    'v3.city.quad.winter': 'WINTER \u00b7 Forest',
    'v3.city.pin.1': 'Treasury',
    'v3.city.pin.2': 'Roads',
    'v3.city.pin.3': 'Residents',
    'v3.city.pin.4': 'Resources',
    'v3.city.pin.5': 'Balance',
    'v3.city.pin.6': 'Slicing',
    'v3.city.pin.7': 'Houses',
    'v3.city.pin.8': 'Work',
    'v3.city.pin.9': 'Goals',
    'v3.city.pin.10': 'Template',
    'v3.city.path.title': 'Path',
    'v3.city.path.goals': 'Goals',
    'v3.city.path.streams': 'Streams',
    'v3.city.path.models': 'Models',
    'v3.city.path.roles': 'Roles',
    'v3.city.path.tools': 'Tools',
    'v3.city.path.production': 'Production',
    'v3.city.path.routes': 'Routes',
    'v3.city.path.resource': 'Resource',
    'v3.city.path.result': 'Result',
    'v3.city.path.profit': 'Yield',
    'v3.city.ctx.standalone': 'Standalone',
    'v3.city.ctx.backlog': 'Backlog',
    'v3.city.ctx.assigned': 'Assigned',
    'v3.city.ctx.inProgress': 'In Progress',
    'v3.city.ctx.review': 'Review',
    'v3.city.ctx.done': 'Done',
    'v3.city.ctx.filterCurrent': 'Current',
    'v3.city.ctx.filterIncomplete': 'Incomplete',
    'v3.city.ctx.filterDone': 'Completed',
    'v3.city.ctx.filterAll': 'All',
    'v3.city.ctx.noWavesFilter': 'No waves in this filter',
    'v3.city.ctx.emptyDrawer': 'No cards in this group',
    'v3.city.ctx.openKanban': 'Open in Kanban',
    'v3.city.ctx.openCard': 'Open card details',
    'v3.city.mk.umbrellaGoal': 'Umbrella #goal',
    'v3.city.mk.unknown': 'unknown',
    'v3.city.mk.blocks': 'blocks {n}',
    'v3.city.mk.after': 'after {n}',
    'v3.city.mk.retriesTitle': 'Retries: {n}',
    'v3.city.health.title': 'Telemetry Health',
    'v3.city.health.tokCov': 'Tok',
    'v3.city.health.timeCov': 'Time',
    'v3.city.health.cacheCov': 'Cache',
    'v3.city.health.unknown': 'Unknown',
    'v3.city.health.gates': 'Gates',
    'v3.city.health.ok': 'OK',
    'v3.city.health.warn': 'WARN',
    'v3.city.health.red': 'RED',
    'v3.city.health.stale': 'stale',
    'v3.city.health.na': 'n/a',
    'v3.city.ctx.interview': 'Interview #1',
    'v3.city.ctx.goalTag': '#goal',
    'v3.city.ctx.orphans': 'Orphans',
    'v3.city.ctx.total': 'Total',
    'v3.city.ctx.close': 'Close',
    'v3.city.spring.title': 'SPRING \u00b7 Mountains',
    'v3.city.spring.sub': 'Treasury (tokens) & slicing streams',
    'v3.city.spring.kpiTokens': 'Treasury \u00b7 Tokens',
    'v3.city.spring.kpiTasks': 'Tasks \u00b7 Waves',
    'v3.city.spring.boxTitle': 'Engines \u00b7 Breakdown',
    'v3.city.spring.chartTitle': 'Wave load & spend',
    'v3.city.spring.share': 'Share',
    'v3.city.summer.title': 'SUMMER \u00b7 Plains',
    'v3.city.summer.sub': 'Active goals & live node load',
    'v3.city.summer.kpiGoals': 'Active Goals',
    'v3.city.summer.kpiNodes': 'Node Load',
    'v3.city.summer.kpiRes': 'Resources \u00b7 Graphs',
    'v3.city.summer.boxGoals': 'Active goals & umbrellas',
    'v3.city.summer.boxRes': 'Resources by category',
    'v3.city.summer.chartGoals': 'Goals: done / total',
    'v3.city.summer.chartNodes': 'Live node load (working + waiting)',
    'v3.city.summer.chartStatuses': 'Active tasks by status',
    'v3.city.summer.chartRes': 'Resources & graph corpora',
    'v3.city.summer.root': 'Root',
    'v3.city.summer.inWork': 'in work',
    'v3.city.summer.waiting': 'waiting',
    'v3.city.summer.open': 'open',
    'v3.city.summer.active': 'act.',
    'v3.city.summer.live': 'Live',
    'v3.city.summer.noActiveGoals': 'No active goals',
    'v3.city.summer.stWork': 'Work',
    'v3.city.summer.stRev': 'Rev',
    'v3.city.summer.stWait': 'Wait',
    'v3.city.summer.stBack': 'Back',
    'v3.city.autumn.title': 'AUTUMN \u00b7 River & Mill',
    'v3.city.autumn.sub': 'Roles, tools (Forma) & task stages',
    'v3.city.autumn.kpiRoles': 'Roles \u00b7 Tools',
    'v3.city.autumn.kpiStages': 'Tasks \u00b7 Stages',
    'v3.city.autumn.kpiSkills': 'Skills \u00b7 Lib',
    'v3.city.autumn.kpiConnectors': 'Connectors',
    'v3.city.autumn.boxRoles': 'Residents \u00b7 Roles x Tools',
    'v3.city.autumn.boxStages': 'Board stages breakdown',
    'v3.city.autumn.chartRoles': 'Forma composition',
    'v3.city.autumn.chartStages': 'Kanban stage flow',
    'v3.city.autumn.chartSkills': 'Skill layers (core / proj / harness)',
    'v3.city.autumn.chartConnectors': 'Transports (MCP \u2192 CLI \u2192 REST)',
    'v3.city.winter.title': 'WINTER \u00b7 Forest',
    'v3.city.winter.sub': 'Live lines \u00b7 Waves & Run',
    'v3.city.winter.kpiProd': 'Live Waves',
    'v3.city.winter.kpiRunners': 'Run & Roles',
    'v3.city.winter.kpiDocs': 'Docs \u00b7 Exp.',
    'v3.city.winter.boxProd': 'Production waves & standalone',
    'v3.city.winter.boxDocs': 'Documentation & experience',
    'v3.city.winter.chartProd': 'Active & newest waves',
    'v3.city.winter.chartRunners': 'Live workload by role / Run',
    'v3.city.winter.chartDocs': 'Docs sections coverage',
    'v3.city.winter.inWork': 'in work',
    'v3.city.winter.liveWaves': 'live',
    'v3.city.winter.waitShort': 'wait',
    'v3.city.winter.rolesShort': 'roles',
    'v3.city.winter.live': 'Running',
    'v3.city.winter.noActiveRunners': 'No active Run tasks',
    'v3.city.winter.openCardHint': 'Open card',
    'v3.city.hud.spendTitle': 'Spend \u00b7 Time & Treasury',
    'v3.city.hud.time': 'Time',
    'v3.city.hud.tokens': 'Tokens',
    'v3.city.hud.tariff': 'Tariff fact',
    'v3.city.hud.enginesSub': 'Engines & external',
    'v3.city.hud.outputTitle': 'Output \u00b7 Tasks & Experience',
    'v3.city.hud.readyPct': '{pct}% done',
    'v3.city.hud.tasks': 'Tasks',
    'v3.city.hud.roles': 'Residents',
    'v3.city.hud.docs': 'Docs & Exp',
    'v3.city.hud.toolsSub': 'Tools & guards',
    'v3.city.hud.skills': 'Skills',
    'v3.city.hud.scripts': 'Scripts',
    'v3.city.hud.guards': 'Guards',
    'v3.city.mon.goals': 'Goals',
    'v3.city.mon.economy': 'Economy',
    'v3.city.mon.processes': 'Processes',
    'v3.city.mon.resources': 'Resources',
    'v3.city.mon.forma': 'Forma',
    'v3.city.mon.kanban': 'Management',
    'v3.city.mon.prod': 'Production',
    'v3.city.mon.docs': 'Docs',
    'v3.city.mon.open': 'Open {tab}'
  };

  var CITY_RU = {
    'v3.city.compass.south': '\u042e\u0413',
    'v3.city.compass.north': '\u0421\u0415\u0412\u0415\u0420',
    'v3.city.compass.east': '\u0412\u041e\u0421\u0422\u041e\u041a',
    'v3.city.compass.west': '\u0417\u0410\u041f\u0410\u0414',
    'v3.city.quad.spring': '\u0412\u0415\u0421\u041d\u0410 \u00b7 \u0413\u043e\u0440\u044b',
    'v3.city.quad.autumn': '\u041e\u0421\u0415\u041d\u042c \u00b7 \u0420\u0435\u043a\u0430 \u0438 \u0446\u0435\u0445',
    'v3.city.quad.summer': '\u041b\u0415\u0422\u041e \u00b7 \u0420\u0430\u0432\u043d\u0438\u043d\u0430',
    'v3.city.quad.winter': '\u0417\u0418\u041c\u0410 \u00b7 \u041b\u0435\u0441 \u0438 \u0431\u043e\u043b\u043e\u0442\u0430',
    'v3.city.pin.1': '\u041a\u0430\u0437\u043d\u0430',
    'v3.city.pin.2': '\u0414\u043e\u0440\u043e\u0433\u0438',
    'v3.city.pin.3': '\u041b\u044e\u0434\u0438',
    'v3.city.pin.4': '\u0420\u0435\u0441\u0443\u0440\u0441\u044b',
    'v3.city.pin.5': '\u0411\u0430\u043b\u0430\u043d\u0441',
    'v3.city.pin.6': '\u041d\u0430\u0440\u0435\u0437\u043a\u0430',
    'v3.city.pin.7': '\u0414\u043e\u043c\u0430',
    'v3.city.pin.8': '\u0420\u0430\u0431\u043e\u0442\u0430',
    'v3.city.pin.9': '\u0426\u0435\u043b\u0438',
    'v3.city.pin.10': '\u0428\u0430\u0431\u043b\u043e\u043d',
    'v3.city.path.title': '\u041f\u0443\u0442\u044c',
    'v3.city.path.goals': '\u0426\u0435\u043b\u0438',
    'v3.city.path.streams': '\u041f\u043e\u0442\u043e\u043a\u0438',
    'v3.city.path.models': '\u041c\u043e\u0434\u0435\u043b\u0438',
    'v3.city.path.roles': '\u0420\u043e\u043b\u0438',
    'v3.city.path.tools': '\u0418\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442\u044b',
    'v3.city.path.production': '\u041f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u043e',
    'v3.city.path.routes': '\u041c\u0430\u0440\u0448\u0440\u0443\u0442\u044b',
    'v3.city.path.resource': '\u0420\u0435\u0441\u0443\u0440\u0441',
    'v3.city.path.result': '\u0420\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442',
    'v3.city.path.profit': '\u041f\u0440\u0438\u0431\u044b\u043b\u044c',
    'v3.city.ctx.standalone': '\u041e\u0434\u0438\u043d\u043e\u0447\u043d\u044b\u0435',
    'v3.city.ctx.backlog': '\u0411\u044d\u043a\u043b\u043e\u0433',
    'v3.city.ctx.assigned': '\u041d\u0430\u0437\u043d\u0430\u0447\u0435\u043d\u043e',
    'v3.city.ctx.inProgress': '\u0412 \u0440\u0430\u0431\u043e\u0442\u0435',
    'v3.city.ctx.review': '\u041d\u0430 \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0435',
    'v3.city.ctx.done': '\u0413\u043e\u0442\u043e\u0432\u043e',
    'v3.city.ctx.filterCurrent': '\u0422\u0435\u043a\u0443\u0449\u0438\u0435',
    'v3.city.ctx.filterIncomplete': '\u041d\u0435\u0437\u0430\u043a\u043e\u043d\u0447\u0435\u043d\u043d\u044b\u0435',
    'v3.city.ctx.filterDone': '\u0417\u0430\u0432\u0435\u0440\u0448\u0451\u043d\u043d\u044b\u0435',
    'v3.city.ctx.filterAll': '\u0412\u0441\u0435',
    'v3.city.ctx.noWavesFilter': '\u041d\u0435\u0442 \u0432\u043e\u043b\u043d \u0432 \u044d\u0442\u043e\u043c \u0444\u0438\u043b\u044c\u0442\u0440\u0435',
    'v3.city.ctx.emptyDrawer': '\u0412 \u044d\u0442\u043e\u0439 \u0433\u0440\u0443\u043f\u043f\u0435 \u043d\u0435\u0442 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a',
    'v3.city.ctx.openKanban': '\u041e\u0442\u043a\u0440\u044b\u0442\u044c \u0432 \u041a\u0430\u043d\u0431\u0430\u043d\u0435',
    'v3.city.ctx.openCard': '\u041e\u0442\u043a\u0440\u044b\u0442\u044c \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0443',
    'v3.city.mk.umbrellaGoal': '\u0417\u043e\u043d\u0442\u0438\u043a #goal',
    'v3.city.mk.unknown': 'unknown',
    'v3.city.mk.blocks': '\u0431\u043b\u043e\u043a. {n}',
    'v3.city.mk.after': '\u043f\u043e\u0441\u043b\u0435 {n}',
    'v3.city.mk.retriesTitle': '\u041f\u043e\u0432\u0442\u043e\u0440\u044b: {n}',
    'v3.city.health.title': '\u0417\u0434\u043e\u0440\u043e\u0432\u044c\u0435 \u0442\u0435\u043b\u0435\u043c\u0435\u0442\u0440\u0438\u0438',
    'v3.city.health.tokCov': '\u0422\u043e\u043a.',
    'v3.city.health.timeCov': '\u0412\u0440\u0435\u043c\u044f',
    'v3.city.health.cacheCov': '\u041a\u044d\u0448',
    'v3.city.health.unknown': 'Unknown',
    'v3.city.health.gates': '\u0413\u0435\u0439\u0442\u044b',
    'v3.city.health.ok': 'OK',
    'v3.city.health.warn': '\u0412\u041d\u0418\u041c.',
    'v3.city.health.red': '\u0421\u0422\u041e\u041f',
    'v3.city.health.stale': '\u0443\u0441\u0442\u0430\u0440.',
    'v3.city.health.na': '\u043d/\u0434',
    'v3.city.ctx.interview': '\u0418\u043d\u0442\u0435\u0440\u0432\u044c\u044e #1',
    'v3.city.ctx.goalTag': '#goal',
    'v3.city.ctx.orphans': '\u0421\u0438\u0440\u043e\u0442\u044b',
    'v3.city.ctx.total': '\u0412\u0441\u0435\u0433\u043e',
    'v3.city.ctx.close': '\u0417\u0430\u043a\u0440\u044b\u0442\u044c',
    'v3.city.spring.title': '\u0412\u0415\u0421\u041d\u0410 \u00b7 \u0413\u043e\u0440\u044b',
    'v3.city.spring.sub': '\u041a\u0430\u0437\u043d\u0430 (\u0442\u043e\u043a\u0435\u043d\u044b) \u0438 \u0442\u043e\u0440\u0433\u043e\u0432\u044b\u0435 \u0442\u043e\u0447\u043a\u0438',
    'v3.city.spring.kpiTokens': '\u041a\u0430\u0437\u043d\u0430 \u00b7 \u0422\u043e\u043a\u0435\u043d\u044b',
    'v3.city.spring.kpiTasks': '\u0417\u0430\u0434\u0430\u0447\u0438 \u00b7 \u0412\u043e\u043b\u043d\u044b',
    'v3.city.spring.boxTitle': '\u0414\u0432\u0438\u0436\u043a\u0438 \u00b7 \u0420\u0430\u0437\u0431\u0438\u0432\u043a\u0430',
    'v3.city.spring.chartTitle': '\u041d\u0430\u0433\u0440\u0443\u0437\u043a\u0430 \u0432\u043e\u043b\u043d \u0438 \u0440\u0430\u0441\u0445\u043e\u0434',
    'v3.city.spring.share': '\u0414\u043e\u043b\u044f',
    'v3.city.summer.title': '\u041b\u0415\u0422\u041e \u00b7 \u0420\u0430\u0432\u043d\u0438\u043d\u0430',
    'v3.city.summer.sub': '\u0410\u043a\u0442\u0438\u0432\u043d\u044b\u0435 \u0446\u0435\u043b\u0438 \u0438 \u043d\u0430\u0433\u0440\u0443\u0437\u043a\u0430 \u0443\u0437\u043b\u043e\u0432',
    'v3.city.summer.kpiGoals': '\u0410\u043a\u0442\u0438\u0432\u043d\u044b\u0435 \u0446\u0435\u043b\u0438',
    'v3.city.summer.kpiNodes': '\u041d\u0430\u0433\u0440\u0443\u0437\u043a\u0430 \u0443\u0437\u043b\u043e\u0432',
    'v3.city.summer.kpiRes': '\u0420\u0435\u0441\u0443\u0440\u0441\u044b \u00b7 \u0413\u0440\u0430\u0444\u044b',
    'v3.city.summer.boxGoals': '\u0413\u043b\u0430\u0432\u043d\u0430\u044f \u0446\u0435\u043b\u044c -> \u043f\u043e\u0434\u0446\u0435\u043b\u0438',
    'v3.city.summer.boxRes': '\u0420\u0435\u0441\u0443\u0440\u0441\u044b \u043f\u043e \u043a\u0430\u0442\u0435\u0433\u043e\u0440\u0438\u044f\u043c',
    'v3.city.summer.chartGoals': '\u0426\u0435\u043b\u0438: \u0437\u0430\u043a\u0440\u044b\u0442\u043e / \u0432\u0441\u0435\u0433\u043e',
    'v3.city.summer.chartNodes': '\u041d\u0430\u0433\u0440\u0443\u0437\u043a\u0430 \u0443\u0437\u043b\u043e\u0432 (\u0432 \u0440\u0430\u0431\u043e\u0442\u0435 + \u0436\u0434\u0443\u0442)',
    'v3.city.summer.chartStatuses': '\u0410\u043a\u0442\u0438\u0432\u043d\u044b\u0435 \u0437\u0430\u0434\u0430\u0447\u0438 \u043f\u043e \u0441\u0442\u0430\u0442\u0443\u0441\u0430\u043c',
    'v3.city.summer.chartRes': '\u0420\u0435\u0441\u0443\u0440\u0441\u044b \u0438 \u0433\u0440\u0430\u0444\u044b',
    'v3.city.summer.root': '\u041a\u043e\u0440\u0435\u043d\u044c',
    'v3.city.summer.inWork': '\u0432 \u0440\u0430\u0431\u043e\u0442\u0435',
    'v3.city.summer.waiting': '\u0436\u0434\u0443\u0442',
    'v3.city.summer.open': '\u043e\u0442\u043a\u0440.',
    'v3.city.summer.active': '\u0430\u043a\u0442.',
    'v3.city.summer.live': '\u0416\u0438\u0432\u044b\u0435',
    'v3.city.summer.noActiveGoals': '\u041d\u0435\u0442 \u0430\u043a\u0442\u0438\u0432\u043d\u044b\u0445 \u0446\u0435\u043b\u0435\u0439',
    'v3.city.summer.stWork': '\u0420\u0430\u0431.',
    'v3.city.summer.stRev': '\u041f\u0440\u043e\u0432.',
    'v3.city.summer.stWait': '\u0416\u0434\u0443\u0442',
    'v3.city.summer.stBack': '\u0411\u044d\u043a\u043b.',
    'v3.city.autumn.title': '\u041e\u0421\u0415\u041d\u042c \u00b7 \u0420\u0435\u043a\u0430 \u0438 \u0446\u0435\u0445',
    'v3.city.autumn.sub': '\u0420\u043e\u043b\u0438, \u0438\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442\u044b (\u0424\u043e\u0440\u043c\u0430) \u0438 \u044d\u0442\u0430\u043f\u044b \u0437\u0430\u0434\u0430\u0447',
    'v3.city.autumn.kpiRoles': '\u0420\u043e\u043b\u0438 \u00b7 \u0418\u043d\u0441\u0442\u0440\u0443\u043c.',
    'v3.city.autumn.kpiStages': '\u0417\u0430\u0434\u0430\u0447\u0438 \u00b7 \u042d\u0442\u0430\u043f\u044b',
    'v3.city.autumn.kpiSkills': '\u0421\u043a\u0438\u043b\u043b\u044b \u00b7 \u0411\u0438\u0431\u043b.',
    'v3.city.autumn.kpiConnectors': '\u041a\u043e\u043d\u043d\u0435\u043a\u0442\u043e\u0440\u044b',
    'v3.city.autumn.boxRoles': '\u0416\u0438\u0442\u0435\u043b\u0438 \u00b7 \u0420\u043e\u043b\u0438 x \u0418\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442\u044b',
    'v3.city.autumn.boxStages': '\u042d\u0442\u0430\u043f\u044b \u043a\u0430\u043d\u0431\u0430\u043d-\u0434\u043e\u0441\u043a\u0438',
    'v3.city.autumn.chartRoles': '\u0421\u043e\u0441\u0442\u0430\u0432 \u0424\u043e\u0440\u043c\u044b',
    'v3.city.autumn.chartStages': '\u041f\u043e\u0442\u043e\u043a \u044d\u0442\u0430\u043f\u043e\u0432 \u0437\u0430\u0434\u0430\u0447',
    'v3.city.autumn.chartSkills': '\u0421\u043b\u043e\u0438 \u0441\u043a\u0438\u043b\u043b\u043e\u0432 (core / proj / harness)',
    'v3.city.autumn.chartConnectors': '\u0422\u0440\u0430\u043d\u0441\u043f\u043e\u0440\u0442\u044b (MCP \u2192 CLI \u2192 REST)',
    'v3.city.winter.title': '\u0417\u0418\u041c\u0410 \u00b7 \u041b\u0435\u0441 \u0438 \u0431\u043e\u043b\u043e\u0442\u0430',
    'v3.city.winter.sub': '\u0416\u0438\u0432\u044b\u0435 \u043b\u0438\u043d\u0438\u0438 \u00b7 \u0412\u043e\u043b\u043d\u044b \u0438 Run',
    'v3.city.winter.kpiProd': '\u0416\u0438\u0432\u044b\u0435 \u0432\u043e\u043b\u043d\u044b',
    'v3.city.winter.kpiRunners': 'Run \u0438 \u0440\u043e\u043b\u0438',
    'v3.city.winter.kpiDocs': '\u0414\u043e\u043a\u0438 \u00b7 \u041e\u043f\u044b\u0442',
    'v3.city.winter.boxProd': '\u0412\u043e\u043b\u043d\u044b \u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u0430 \u0438 \u043e\u0434\u0438\u043d\u043e\u0447\u043d\u044b\u0435',
    'v3.city.winter.boxDocs': '\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f \u0438 \u043e\u043f\u044b\u0442',
    'v3.city.winter.chartProd': '\u0410\u043a\u0442\u0438\u0432\u043d\u044b\u0435 \u0438 \u0441\u0432\u0435\u0436\u0438\u0435 \u0432\u043e\u043b\u043d\u044b',
    'v3.city.winter.chartRunners': '\u041d\u0430\u0433\u0440\u0443\u0437\u043a\u0430 \u043f\u043e \u0440\u043e\u043b\u044f\u043c \u0438 Run',
    'v3.city.winter.chartDocs': '\u041f\u043e\u043a\u0440\u044b\u0442\u0438\u0435 \u0440\u0430\u0437\u0434\u0435\u043b\u043e\u0432 \u0434\u043e\u043a\u043e\u0432',
    'v3.city.winter.inWork': '\u0432 \u0440\u0430\u0431\u043e\u0442\u0435',
    'v3.city.winter.liveWaves': '\u0430\u043a\u0442.',
    'v3.city.winter.waitShort': '\u0436\u0434\u0443\u0442',
    'v3.city.winter.rolesShort': '\u0440\u043e\u043b.',
    'v3.city.winter.live': '\u0412 \u0440\u0430\u0431\u043e\u0442\u0435',
    'v3.city.winter.noActiveRunners': '\u041d\u0435\u0442 \u0437\u0430\u043f\u0443\u0449\u0435\u043d\u043d\u044b\u0445 \u0437\u0430\u0434\u0430\u0447 Run',
    'v3.city.winter.openCardHint': '\u041e\u0442\u043a\u0440\u044b\u0442\u044c \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0443',
    'v3.city.hud.spendTitle': '\u0417\u0430\u0442\u0440\u0430\u0442\u044b \u00b7 \u0412\u0440\u0435\u043c\u044f \u0438 \u041a\u0430\u0437\u043d\u0430',
    'v3.city.hud.time': '\u0412\u0440\u0435\u043c\u044f',
    'v3.city.hud.tokens': '\u0422\u043e\u043a\u0435\u043d\u044b',
    'v3.city.hud.tariff': '\u0422\u0430\u0440\u0438\u0444 \u0444\u0430\u043a\u0442',
    'v3.city.hud.enginesSub': '\u0414\u0432\u0438\u0436\u043a\u0438 \u0438 \u0432\u043d\u0435\u0448\u043d\u0438\u0435',
    'v3.city.hud.outputTitle': '\u0412\u044b\u043f\u0443\u0441\u043a \u00b7 \u0417\u0430\u0434\u0430\u0447\u0438 \u0438 \u041e\u043f\u044b\u0442',
    'v3.city.hud.readyPct': '{pct}% \u0433\u043e\u0442\u043e\u0432\u043e',
    'v3.city.hud.tasks': '\u0417\u0430\u0434\u0430\u0447\u0438',
    'v3.city.hud.roles': '\u0416\u0438\u0442\u0435\u043b\u0438',
    'v3.city.hud.docs': '\u0414\u043e\u043a\u0438 \u0438 \u043e\u043f\u044b\u0442',
    'v3.city.hud.toolsSub': '\u0418\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442\u044b \u0438 \u0441\u0442\u0440\u0430\u0436\u0438',
    'v3.city.hud.skills': '\u0421\u043a\u0438\u043b\u043b\u044b',
    'v3.city.hud.scripts': '\u0421\u043a\u0440\u0438\u043f\u0442\u044b',
    'v3.city.hud.guards': '\u0421\u0442\u0440\u0430\u0436\u0438',
    'v3.city.mon.goals': '\u0426\u0435\u043b\u0438',
    'v3.city.mon.economy': '\u042d\u043a\u043e\u043d\u043e\u043c\u0438\u043a\u0430',
    'v3.city.mon.processes': '\u041f\u0440\u043e\u0446\u0435\u0441\u0441\u044b',
    'v3.city.mon.resources': '\u0420\u0435\u0441\u0443\u0440\u0441\u044b',
    'v3.city.mon.forma': '\u0424\u043e\u0440\u043c\u0430',
    'v3.city.mon.kanban': '\u0423\u043f\u0440\u0430\u0432\u043b\u0435\u043d\u0438\u0435',
    'v3.city.mon.prod': '\u041f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u043e',
    'v3.city.mon.docs': '\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f',
    'v3.city.mon.open': '\u041e\u0442\u043a\u0440\u044b\u0442\u044c {tab}'
  };

  if (root.FORMA_V3_SHELL && typeof root.FORMA_V3_SHELL.registerStrings === 'function') {
    root.FORMA_V3_SHELL.registerStrings('en', CITY_EN);
    root.FORMA_V3_SHELL.registerStrings('ru', CITY_RU);
  }

  var EPICS_LAYOUT = [
    { id: 1, x: 165, y: 165, color: '#315939', tab: 'economy' },
    { id: 6, x: 385, y: 385, color: '#3d6b8e', tab: 'processes' },
    { id: 9, x: 165, y: 835, color: '#b85c2d', tab: 'goals' },
    { id: 4, x: 385, y: 615, color: '#7d6b24', tab: 'graphs' },
    { id: 3, x: 615, y: 385, color: '#7a528a', tab: 'forma' },
    { id: 8, x: 835, y: 165, color: '#9e5c24', tab: 'kanban' },
    { id: 7, x: 615, y: 615, color: '#2d7d57', tab: 'production' },
    { id: 2, x: 835, y: 835, color: '#30485c', tab: 'docs' },
    { id: 5, x: 500, y: 500, color: '#8c6b2d', tab: 'forma' },
    {
      id: 10, x: 804, y: 500, color: '#b8542a', tab: 'project',
      extra: [{ x: 196, y: 500 }, { x: 500, y: 196 }, { x: 500, y: 804 }]
    }
  ];

  var PATH_STEPS = [
    'goals', 'streams', 'models', 'roles', 'tools',
    'production', 'routes', 'resource', 'result', 'profit'
  ];

  var uiState = {
    selectedEpic: 9,
    activePath: 'streams',
    openDrawerKey: null,
    waveFilter: 'auto',
    springMetric: 'tokens',
    summerMetric: 'goals',
    autumnMetric: 'roles',
    winterMetric: 'prod',
    monitorTab: 'goals',
    statusData: null,
    statusFetchedAt: 0,
    statusFetching: false
  };

  function tr(key, fallback, vars) {
    if (typeof root.v3t === 'function') return root.v3t(key, fallback, vars);
    return fallback || key;
  }

  function esc(s) {
    return root.FORMA_V3_SHELL ? root.FORMA_V3_SHELL.escapeHtml(s) : String(s == null ? '' : s);
  }

  function fmtNum(n) {
    return root.FORMA_V3_SHELL ? root.FORMA_V3_SHELL.fmtNum(n) : String(n || 0);
  }

  function fmtTok(n) {
    return root.FORMA_V3_SHELL ? root.FORMA_V3_SHELL.fmtTok(n) : String(n || 0);
  }

  function fmtUsd(n) {
    return root.FORMA_V3_SHELL ? root.FORMA_V3_SHELL.fmtUsd(n) : '$0.00';
  }

  function arrLen(v) {
    return Array.isArray(v) ? v.length : 0;
  }

  function pctOf(a, b) {
    if (!b || b <= 0) return 0;
    return Math.max(0, Math.min(100, Math.round((a / b) * 100)));
  }

  function fmtAgeShort(info) {
    if (!info || !info.exists) return tr('v3.city.health.na', 'n/a');
    var s = Number(info.ageSec);
    if (!isFinite(s) || s < 0) return tr('v3.city.health.na', 'n/a');
    if (s < 60) return '<1m';
    if (s < 3600) return Math.round(s / 60) + 'm';
    if (s < 86400) return Math.round(s / 3600) + 'h';
    var d = Math.round(s / 86400);
    return info.stale ? (d + 'd ' + tr('v3.city.health.stale', 'stale')) : (d + 'd');
  }

  function fetchCityStatus(onDone) {
    if (typeof fetch !== 'function') return;
    var now = Date.now();
    if (uiState.statusFetching) return;
    if (uiState.statusData && (now - uiState.statusFetchedAt) < 15000) return;
    uiState.statusFetching = true;
    fetch('/api/status', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        uiState.statusFetching = false;
        uiState.statusFetchedAt = Date.now();
        if (data && typeof data === 'object') {
          uiState.statusData = data;
          if (typeof onDone === 'function') onDone();
        }
      })
      .catch(function () {
        uiState.statusFetching = false;
        uiState.statusFetchedAt = Date.now();
      });
  }

  function buildCardLookup(state) {
    var map = Object.create(null);
    var cards = Array.isArray(state.cards) ? state.cards : [];
    for (var i = 0; i < cards.length; i += 1) {
      var c = cards[i];
      if (!c) continue;
      if (c.id) map[String(c.id)] = c;
      if (c.code) map[String(c.code)] = c;
    }
    return map;
  }

  function normStageKey(card) {
    if (!card) return 'backlog';
    var s = String(card.status || '').toLowerCase().trim();
    if (card.isDone || s === 'done' || s === 'closed' || s === 'completed') return 'done';
    if (s === 'in-progress' || s === 'in_progress' || s === 'running') return 'inProgress';
    if (s === 'review' || s === 'in-review') return 'review';
    if (s === 'todo' || s === 'assigned' || s === 'ready') return 'assigned';
    return 'backlog';
  }

  function sortWaveCardsActiveFirst(cards) {
    var order = { inProgress: 0, review: 1, assigned: 2, backlog: 3, done: 4 };
    return (cards || []).slice().sort(function (a, b) {
      var oa = order[normStageKey(a)];
      var ob = order[normStageKey(b)];
      if (oa !== ob) return oa - ob;
      return Number(b.num || 0) - Number(a.num || 0);
    });
  }

  function computeStageBreakdown(cards) {
    var bd = { inProgress: 0, review: 0, assigned: 0, backlog: 0, done: 0, total: 0 };
    for (var i = 0; i < cards.length; i += 1) {
      var k = normStageKey(cards[i]);
      bd[k] += 1;
      bd.total += 1;
    }
    return bd;
  }

  function stageLabelText(stKey) {
    if (stKey === 'inProgress') return tr('v3.city.ctx.inProgress', 'In Progress');
    if (stKey === 'review') return tr('v3.city.ctx.review', 'Review');
    if (stKey === 'assigned') return tr('v3.city.ctx.assigned', 'Assigned');
    if (stKey === 'done') return tr('v3.city.ctx.done', 'Done');
    return tr('v3.city.ctx.backlog', 'Backlog');
  }

  function normCityCardCode(val) {
    var s = String(val || '').trim();
    var m = s.match(/card-(\d+)/i);
    return m ? ('card-' + m[1]) : s;
  }

  function uniqCityCodes(list, selfCode) {
    var out = [];
    var seen = Object.create(null);
    if (!Array.isArray(list)) return out;
    for (var i = 0; i < list.length; i += 1) {
      var code = normCityCardCode(list[i]);
      if (!code || code === selfCode || seen[code]) continue;
      seen[code] = true;
      out.push(code);
    }
    return out;
  }

  function buildCityDepsMap(cards, cardLinks) {
    var afterByCode = Object.create(null);
    var blocksByCode = Object.create(null);
    for (var i = 0; i < cards.length; i += 1) {
      var c = cards[i];
      if (!c) continue;
      var code = normCityCardCode(c.code || c.id);
      if (!code) continue;
      var rawAfter = [].concat(Array.isArray(c.deps) ? c.deps : [], Array.isArray(c.after) ? c.after : []);
      var labels = Array.isArray(c.labels) ? c.labels : [];
      for (var li = 0; li < labels.length; li += 1) {
        var am = String(labels[li] || '').match(/^after-(card-\d+)$/i);
        if (am) rawAfter.push(am[1]);
      }
      afterByCode[code] = uniqCityCodes(rawAfter, code);
      var rawBlocks = [].concat(Array.isArray(c.blocks) ? c.blocks : [], Array.isArray(c.dependents) ? c.dependents : []);
      blocksByCode[code] = uniqCityCodes(rawBlocks, code);
    }
    if (Array.isArray(cardLinks)) {
      for (var ki = 0; ki < cardLinks.length; ki += 1) {
        var lk = cardLinks[ki];
        if (!lk || lk.type !== 'after') continue;
        var from = normCityCardCode(lk.from);
        var to = normCityCardCode(lk.to);
        if (!from || !to || from === to) continue;
        if (!afterByCode[to]) afterByCode[to] = [];
        if (afterByCode[to].indexOf(from) < 0) afterByCode[to].push(from);
      }
    }
    var codes = Object.keys(afterByCode);
    for (var ci = 0; ci < codes.length; ci += 1) {
      var cur = codes[ci];
      var deps = afterByCode[cur] || [];
      for (var di = 0; di < deps.length; di += 1) {
        var dep = deps[di];
        if (!blocksByCode[dep]) blocksByCode[dep] = [];
        if (blocksByCode[dep].indexOf(cur) < 0) blocksByCode[dep].push(cur);
      }
    }
    return { afterByCode: afterByCode, blocksByCode: blocksByCode };
  }

  function fmtCityDurShort(sec) {
    var s = Math.round(Number(sec) || 0);
    if (s <= 0) return '';
    if (s >= 3600) return (s / 3600).toFixed(1) + 'h';
    if (s >= 60) {
      var m = Math.floor(s / 60);
      var rem = s % 60;
      return rem > 0 ? (m + 'm ' + rem + 's') : (m + 'm');
    }
    return s + 's';
  }

  function isCityUmbrellaGoal(c) {
    if (!c) return false;
    if (c.isGoalTag === true) return true;
    var labels = Array.isArray(c.labels) ? c.labels : [];
    for (var i = 0; i < labels.length; i += 1) {
      var s = String(labels[i] || '').toLowerCase().trim();
      if (s === '#goal' || s === 'goal-tag') return true;
    }
    return false;
  }

  function extractCityParentGoal(c) {
    if (!c) return '';
    if (Array.isArray(c.forGoals) && c.forGoals.length) return String(c.forGoals[0] || '').trim();
    if (Array.isArray(c.goalOf) && c.goalOf.length) return String(c.goalOf[0] || '').trim();
    var labels = Array.isArray(c.labels) ? c.labels : [];
    for (var i = 0; i < labels.length; i += 1) {
      var gm = String(labels[i] || '').match(/^for-goal:(.+)$/i);
      if (gm) return String(gm[1] || '').trim();
    }
    if (c.goal && String(c.goal).trim()) return String(c.goal).trim();
    return '';
  }

  function renderCityTaskMarkersHtml(c, depsMaps) {
    var pillBase = 'display:inline-flex;align-items:center;padding:0.5px 4.5px;border-radius:999px;font:600 9px IBM Plex Mono,monospace;line-height:1.2;flex-shrink:0;';
    var pills = [];
    if (isCityUmbrellaGoal(c)) {
      pills.push('<span class="wd-mk-pill umbrella" data-mk-umbrella="1" data-mk-goal="1" style="' + pillBase + 'background:#f7e4cf;border:1px solid #c97a3d;color:#7a3b12;font-weight:700">' + esc(tr('v3.city.mk.umbrellaGoal', 'Umbrella #goal')) + '</span>');
    } else {
      var pGoal = extractCityParentGoal(c);
      if (pGoal) {
        var gShort = /^card-\d+$/i.test(pGoal)
          ? ('#goal #' + pGoal.replace(/^card-/i, ''))
          : (pGoal.indexOf('#') === 0 ? pGoal : ('#goal ' + pGoal.slice(0, 12)));
        pills.push('<span class="wd-mk-pill goal" data-mk-goal="1" title="' + esc(pGoal) + '" style="' + pillBase + 'background:#e7f0e6;border:1px solid #b7ceb7;color:#244a2a">' + esc(gShort) + '</span>');
      }
    }

    var sp = (c && c.spend) || {};
    var tok = Number(c && c.tokens != null ? c.tokens : sp.tokens) || 0;
    var sec = Number(c && c.seconds != null ? c.seconds : (sp.seconds != null ? sp.seconds : sp.durationSec)) || 0;
    if (tok > 0 || sec > 0) {
      var telParts = [];
      if (tok > 0) telParts.push(fmtTok(tok));
      if (sec > 0) telParts.push(fmtCityDurShort(sec));
      pills.push('<span class="wd-mk-pill tel" data-mk-telemetry="known" style="' + pillBase + 'background:#efe7d7;border:1px solid #d7c7ad;color:#3a342a">' + esc(telParts.join(' \u00b7 ')) + '</span>');
    } else {
      pills.push('<span class="wd-mk-pill unk" data-mk-telemetry="unknown" style="' + pillBase + 'background:#f4efe4;border:1px solid #e0d6c2;color:#8a7f6c">' + esc(tr('v3.city.mk.unknown', 'unknown')) + '</span>');
    }

    var att = Number(c && c.attempts != null ? c.attempts : sp.attempts) || 0;
    var retries = Number(c && c.retries != null ? c.retries : (c && c.returns != null ? c.returns : (sp.retries != null ? sp.retries : (sp.returns != null ? sp.returns : (att > 1 ? att - 1 : 0))))) || 0;
    if (retries > 0) {
      pills.push('<span class="wd-mk-pill ret" data-mk-retries="' + retries + '" title="' + esc(tr('v3.city.mk.retriesTitle', 'Retries: {n}', { n: retries })) + '" style="' + pillBase + 'background:#fbe8e4;border:1px solid #dca59b;color:#8d2f24">\u21ba ' + retries + '</span>');
    }

    var code = normCityCardCode(c && (c.code || c.id));
    var blkCnt = (depsMaps && depsMaps.blocksByCode[code]) ? depsMaps.blocksByCode[code].length : 0;
    if (blkCnt > 0) {
      pills.push('<span class="wd-mk-pill blk" data-mk-blocks="' + blkCnt + '" style="' + pillBase + 'background:#fbe8e4;border:1px solid #dca59b;color:#8d2f24">' + esc(tr('v3.city.mk.blocks', 'blocks {n}', { n: blkCnt })) + '</span>');
    }
    var aftCnt = (depsMaps && depsMaps.afterByCode[code]) ? depsMaps.afterByCode[code].length : 0;
    if (aftCnt > 0) {
      pills.push('<span class="wd-mk-pill dep" data-mk-after="' + aftCnt + '" style="' + pillBase + 'background:#e6eef5;border:1px solid #b7cadb;color:#2b4a66">' + esc(tr('v3.city.mk.after', 'after {n}', { n: aftCnt })) + '</span>');
    }

    return '<div class="wd-task-mk" style="display:flex;align-items:center;gap:4px;flex-wrap:nowrap;overflow:hidden;white-space:nowrap;margin-top:2px">' + pills.join('') + '</div>';
  }

  function svgEl(tag, attrs) {
    var el = document.createElementNS(SVG_NS, tag);
    var keys = Object.keys(attrs || {});
    for (var i = 0; i < keys.length; i += 1) {
      el.setAttribute(keys[i], String(attrs[keys[i]]));
    }
    return el;
  }

  function buildEpicCounts(state) {
    var counts = {};
    var cards = Array.isArray(state.cards) ? state.cards : [];
    for (var i = 0; i < cards.length; i += 1) {
      var ep = Number(cards[i].epicNum || 0);
      if (ep >= 1 && ep <= 10) counts[ep] = (counts[ep] || 0) + 1;
    }
    var sum = state.summary || {};
    var forma = state.forma || {};
    var graphs = state.graphs || {};
    var docs = state.docs || {};
    return {
      1: fmtTok(sum.totalTokens || 0),
      2: fmtNum(docs.totalDocFiles || counts[2] || 0),
      3: fmtNum(arrLen(forma.roles) + arrLen(forma.nodes) + arrLen(forma.helpers)),
      4: fmtNum(graphs.totalResources || counts[4] || 0),
      5: fmtNum(arrLen(forma.guards) || forma.prohibitionsCount || 20),
      6: fmtNum(arrLen(state.waves) || counts[6] || 0),
      7: fmtNum(sum.doneCards || counts[7] || 0),
      8: fmtNum(sum.totalCards || counts[8] || 0),
      9: fmtNum(Array.isArray((state.goals || {}).targetTasks) ? state.goals.targetTasks.length : (counts[9] || 0)),
      10: fmtNum(arrLen(forma.boards) || 10)
    };
  }

  function renderCitySvgOverlay(state, onRedraw) {
    var compass = document.getElementById('city-compass-layer');
    var links = document.getElementById('city-links-layer');
    var pins = document.getElementById('city-pins-layer');
    if (!compass || !links || !pins) return;

    compass.innerHTML =
      '<rect x="438" y="14" width="124" height="28" rx="14" fill="rgba(36, 30, 22, 0.86)" stroke="#d9b26a" stroke-width="1.5"/>' +
      '<text x="500" y="33" text-anchor="middle" fill="#fbf3e0" font-size="13" font-weight="700" font-family="IBM Plex Mono, monospace">\u25b2 ' + esc(tr('v3.city.compass.north', 'NORTH')) + '</text>' +
      '<rect x="448" y="958" width="104" height="28" rx="14" fill="rgba(36, 30, 22, 0.86)" stroke="#d9b26a" stroke-width="1.5"/>' +
      '<text x="500" y="977" text-anchor="middle" fill="#fbf3e0" font-size="13" font-weight="700" font-family="IBM Plex Mono, monospace">\u25bc ' + esc(tr('v3.city.compass.south', 'SOUTH')) + '</text>' +
      '<rect x="14" y="486" width="94" height="28" rx="14" fill="rgba(36, 30, 22, 0.78)" stroke="#cfc3ab" stroke-width="1.2"/>' +
      '<text x="61" y="505" text-anchor="middle" fill="#f5efe2" font-size="11.5" font-weight="600" font-family="IBM Plex Mono, monospace">' + esc(tr('v3.city.compass.west', 'WEST')) + '</text>' +
      '<rect x="892" y="486" width="94" height="28" rx="14" fill="rgba(36, 30, 22, 0.78)" stroke="#cfc3ab" stroke-width="1.2"/>' +
      '<text x="939" y="505" text-anchor="middle" fill="#f5efe2" font-size="11.5" font-weight="600" font-family="IBM Plex Mono, monospace">' + esc(tr('v3.city.compass.east', 'EAST')) + '</text>' +
      '<rect x="20" y="20" width="170" height="32" rx="8" fill="rgba(49, 89, 57, 0.88)" stroke="#d8e6c9" stroke-width="1.2"/>' +
      '<text x="105" y="41" text-anchor="middle" fill="#f5faf0" font-size="12.5" font-weight="700" font-family="IBM Plex Sans, sans-serif">' + esc(tr('v3.city.quad.spring', 'SPRING')) + '</text>' +
      '<rect x="810" y="20" width="170" height="32" rx="8" fill="rgba(166, 98, 40, 0.9)" stroke="#f0d9b5" stroke-width="1.2"/>' +
      '<text x="895" y="41" text-anchor="middle" fill="#fff7e8" font-size="12.5" font-weight="700" font-family="IBM Plex Sans, sans-serif">' + esc(tr('v3.city.quad.autumn', 'AUTUMN')) + '</text>' +
      '<rect x="20" y="948" width="170" height="32" rx="8" fill="rgba(168, 128, 38, 0.9)" stroke="#f5e6b8" stroke-width="1.2"/>' +
      '<text x="105" y="969" text-anchor="middle" fill="#fffaf0" font-size="12.5" font-weight="700" font-family="IBM Plex Sans, sans-serif">' + esc(tr('v3.city.quad.summer', 'SUMMER')) + '</text>' +
      '<rect x="810" y="948" width="170" height="32" rx="8" fill="rgba(48, 72, 92, 0.9)" stroke="#cbdbe8" stroke-width="1.2"/>' +
      '<text x="895" y="969" text-anchor="middle" fill="#eef5fb" font-size="12.5" font-weight="700" font-family="IBM Plex Sans, sans-serif">' + esc(tr('v3.city.quad.winter', 'WINTER')) + '</text>';

    var byId = {};
    for (var i = 0; i < EPICS_LAYOUT.length; i += 1) byId[EPICS_LAYOUT[i].id] = EPICS_LAYOUT[i];

    links.innerHTML = '';
    var pairs = [[1, 6], [8, 3], [9, 4], [2, 7]];
    for (var p = 0; p < pairs.length; p += 1) {
      var o = byId[pairs[p][0]];
      var inn = byId[pairs[p][1]];
      links.appendChild(svgEl('line', {
        x1: o.x, y1: o.y, x2: inn.x, y2: inn.y,
        stroke: 'rgba(255, 248, 232, 0.9)', 'stroke-width': '2.6', 'stroke-dasharray': '8 6'
      }));
      links.appendChild(svgEl('line', {
        x1: inn.x, y1: inn.y, x2: 500, y2: 500,
        stroke: 'rgba(255, 248, 232, 0.72)', 'stroke-width': '2.2', 'stroke-dasharray': '6 6'
      }));
    }
    links.appendChild(svgEl('line', {
      x1: 196, y1: 500, x2: 804, y2: 500,
      stroke: 'rgba(255, 248, 232, 0.88)', 'stroke-width': '2.4', 'stroke-dasharray': '8 6'
    }));
    links.appendChild(svgEl('line', {
      x1: 500, y1: 196, x2: 500, y2: 804,
      stroke: 'rgba(255, 248, 232, 0.88)', 'stroke-width': '2.4', 'stroke-dasharray': '8 6'
    }));

    var counts = buildEpicCounts(state);
    pins.innerHTML = '';

    function addPin(ep, cx, cy) {
      var isBig = ep.id === 9 || ep.id === 5;
      var label = tr('v3.city.pin.' + ep.id, 'Epic ' + ep.id) + ' \u00b7 ' + (counts[ep.id] || '0');
      var g = svgEl('g', {
        class: 'epic-pin' + (uiState.selectedEpic === ep.id ? ' active' : ''),
        tabindex: '0',
        role: 'button',
        'data-id': String(ep.id),
        'aria-label': label
      });
      g.appendChild(svgEl('circle', {
        class: 'pin-ring',
        cx: cx, cy: cy, r: isBig ? 26 : 22,
        fill: '#fffdf8', stroke: ep.color, 'stroke-width': isBig ? 4 : 3.2
      }));
      var num = svgEl('text', {
        x: cx, y: cy + 5.5, 'text-anchor': 'middle', fill: ep.color,
        'font-size': isBig ? '18' : '15', 'font-weight': '700', 'font-family': 'IBM Plex Mono, monospace'
      });
      num.textContent = String(ep.id);
      g.appendChild(num);

      var lw = Math.max(98, label.length * 6.8 + 18);
      g.appendChild(svgEl('rect', {
        x: cx - lw / 2, y: cy + (isBig ? 30 : 26),
        width: lw, height: 22, rx: 6, fill: 'rgba(28, 24, 18, 0.88)'
      }));
      var txt = svgEl('text', {
        x: cx, y: cy + (isBig ? 44.5 : 40.5),
        'text-anchor': 'middle', fill: '#fbf6eb',
        'font-size': '11', 'font-weight': '600', 'font-family': 'IBM Plex Sans, sans-serif'
      });
      txt.textContent = label;
      g.appendChild(txt);

      function activate() {
        var epicToStep = {
          1: 'profit', 2: 'result', 3: 'roles', 4: 'resource', 5: 'tools',
          6: 'streams', 7: 'production', 8: 'routes', 9: 'goals', 10: 'models'
        };
        uiState.selectedEpic = ep.id;
        if (epicToStep[ep.id]) uiState.activePath = epicToStep[ep.id];
        onRedraw();
      }
      g.addEventListener('click', activate);
      g.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          activate();
        }
      });
      pins.appendChild(g);
    }

    for (var j = 0; j < EPICS_LAYOUT.length; j += 1) {
      var ep = EPICS_LAYOUT[j];
      addPin(ep, ep.x, ep.y);
      if (ep.extra) {
        for (var k = 0; k < ep.extra.length; k += 1) {
          addPin(ep, ep.extra[k].x, ep.extra[k].y);
        }
      }
    }
  }

  function computePathMetrics(state) {
    var sum = state.summary || {};
    var forma = state.forma || {};
    var graphs = state.graphs || {};
    var goals = state.goals || {};
    var docs = state.docs || {};
    var waves = Array.isArray(state.waves) ? state.waves : [];
    var donePct = pctOf(sum.doneCards || 0, sum.totalCards || 1);
    var wavesDone = waves.filter(function (w) { return w.status === 'done' || w.progressPct === 100; }).length;
    var toolsCount = arrLen(forma.skills) + arrLen(forma.connectors) + arrLen(forma.scripts) + arrLen(forma.hooks) + arrLen(forma.guards);
    var residentsCount = arrLen(forma.nodes) + arrLen(forma.helpers) + arrLen(forma.roles);
    var routesArr = Array.isArray(state.routes) ? state.routes : Object.keys(state.routes || {});

    var tTasksMeta = Array.isArray(goals.targetTasks) ? goals.targetTasks : [];
    var goalsDoneAvg = tTasksMeta.length
      ? Math.round(tTasksMeta.reduce(function (acc, g) { return acc + Number(g.progressPct != null ? g.progressPct : pctOf(g.done || 0, g.total || 1)); }, 0) / tTasksMeta.length)
      : donePct;
    return {
      goals: { val: fmtNum(tTasksMeta.length), pct: goalsDoneAvg },
      streams: { val: wavesDone + '/' + waves.length, pct: pctOf(wavesDone, Math.max(1, waves.length)), wip: wavesDone < waves.length },
      models: { val: fmtNum((state.project || {}).modelsCount || arrLen(forma.models)), pct: 100 },
      roles: { val: fmtNum(residentsCount), pct: 100 },
      tools: { val: fmtNum(toolsCount), pct: 100 },
      production: { val: (sum.firstTryPct || 0) + '%', pct: sum.firstTryPct || 0, wip: (sum.activeCards || 0) > 0 },
      routes: { val: fmtNum(routesArr.length || arrLen(forma.boards) || 10), pct: 100 },
      resource: { val: fmtNum(graphs.totalResources || 0), pct: 100 },
      result: { val: fmtNum(sum.doneCards || 0), pct: donePct },
      profit: { val: Math.round(sum.cacheSharePct || 0) + '%', pct: Math.round(sum.cacheSharePct || 0) }
    };
  }

  function renderPathRibbonHtml(state) {
    var metrics = computePathMetrics(state);
    var stepsHtml = PATH_STEPS.map(function (step, idx) {
      var m = metrics[step] || { val: '0', pct: 0 };
      var activeCls = uiState.activePath === step ? ' active' : '';
      var wipCls = m.wip ? ' wip' : '';
      return (idx > 0 ? '<span class="path-arrow" aria-hidden="true">\u2192</span>' : '') +
        '<button type="button" class="path-step' + activeCls + '" data-path-step="' + step + '">' +
          '<span class="ps-name">' + esc(tr('v3.city.path.' + step, step)) + '</span>' +
          '<span class="ps-right">' +
            '<span class="ps-val">' + esc(m.val) + '</span>' +
            '<span class="ps-mini-bar' + wipCls + '" aria-hidden="true"><i style="width:' + m.pct + '%"></i></span>' +
          '</span>' +
        '</button>';
    }).join('');

    return '<section class="path-ribbon" id="path-bar" aria-label="Path">' +
      '<span class="presets-title">' + esc(tr('v3.city.path.title', 'Path')) + '</span>' +
      '<div class="path-steps" id="stages-chain">' + stepsHtml + '</div>' +
    '</section>';
  }

  function renderContextBarHtml(state) {
    var step = uiState.activePath;
    var sum = state.summary || {};
    var bySt = sum.byStatus || {};
    var waves = Array.isArray(state.waves) ? state.waves : [];
    var forma = state.forma || {};
    var graphs = state.graphs || {};
    var goals = state.goals || {};
    var docs = state.docs || {};
    var econ = (state.economy || {}).totals || sum;

    var summaryHtml = '';
    var pillsHtml = '';
    var finishHtml = '';
    var drawerHtml = '';

    if (step === 'streams' || step === 'production') {
      var cardMap = buildCardLookup(state);
      var allCards = Array.isArray(state.cards) ? state.cards : [];
      var enrichedWaves = waves.map(function (w) {
        var resolved = [];
        var raw = Array.isArray(w.cards) ? w.cards : [];
        for (var ri = 0; ri < raw.length; ri += 1) {
          var item = raw[ri];
          if (typeof item === 'string') {
            if (cardMap[item]) resolved.push(cardMap[item]);
          } else if (item && typeof item === 'object') {
            resolved.push(cardMap[item.id || item.code] || item);
          }
        }
        if (!resolved.length && w.id) {
          for (var ci = 0; ci < allCards.length; ci += 1) {
            if (String(allCards[ci].wave || '').toLowerCase() === String(w.id).toLowerCase()) {
              resolved.push(allCards[ci]);
            }
          }
        }
        var bd = computeStageBreakdown(resolved);
        var tot = bd.total || Number(w.total || 0);
        var dn = bd.total ? bd.done : Number(w.done || 0);
        var act = bd.total ? (tot - dn) : Number(w.active || 0);
        var running = bd.inProgress + bd.review;
        return {
          raw: w,
          id: w.id,
          name: w.name || w.id,
          total: tot,
          done: dn,
          active: act,
          running: running,
          bd: bd,
          tokens: w.tokens || 0,
          resolvedCards: resolved
        };
      });

      var cntCurrent = enrichedWaves.filter(function (ew) { return ew.running > 0; }).length;
      var cntIncomplete = enrichedWaves.filter(function (ew) { return ew.done < ew.total; }).length;
      var cntDone = enrichedWaves.filter(function (ew) { return ew.total > 0 && ew.done >= ew.total; }).length;
      var cntAll = enrichedWaves.length;

      var activeWaveFilter = uiState.waveFilter;
      if (activeWaveFilter === 'auto') {
        activeWaveFilter = cntCurrent > 0 ? 'current' : (cntIncomplete > 0 ? 'incomplete' : 'all');
      }

      var visibleWaves = enrichedWaves.filter(function (ew) {
        if (activeWaveFilter === 'current') return ew.running > 0;
        if (activeWaveFilter === 'incomplete') return ew.done < ew.total;
        if (activeWaveFilter === 'done') return ew.total > 0 && ew.done >= ew.total;
        return true;
      });

      summaryHtml =
        '<span class="w-stat">' + esc(tr('v3.city.ctx.backlog', 'Backlog')) + ' <strong>' + fmtNum(bySt.backlog || 0) + '</strong></span>' +
        '<span class="w-stage-arrow">\u2192</span>' +
        '<span class="w-stat asgn">' + esc(tr('v3.city.ctx.assigned', 'Assigned')) + ' <strong>' + fmtNum(bySt.assigned || 0) + '</strong></span>' +
        '<span class="w-stage-arrow">\u2192</span>' +
        '<span class="w-stat run">' + esc(tr('v3.city.ctx.inProgress', 'In Progress')) + ' <strong>' + fmtNum((bySt.inProgress || 0) + (bySt.review || 0)) + '</strong></span>' +
        '<span class="w-stage-arrow">\u2192</span>' +
        '<span class="w-stat ok">' + esc(tr('v3.city.ctx.done', 'Done')) + ' <strong>' + fmtNum(bySt.done || sum.doneCards || 0) + '</strong></span>';

      var filterDefs = [
        { k: 'current', lbl: tr('v3.city.ctx.filterCurrent', 'Current'), n: cntCurrent },
        { k: 'incomplete', lbl: tr('v3.city.ctx.filterIncomplete', 'Incomplete'), n: cntIncomplete },
        { k: 'done', lbl: tr('v3.city.ctx.filterDone', 'Completed'), n: cntDone },
        { k: 'all', lbl: tr('v3.city.ctx.filterAll', 'All'), n: cntAll }
      ];
      var filterHtml = '<span class="waves-filter-group" style="display:inline-flex;gap:3px;align-items:center;margin-right:4px">' +
        filterDefs.map(function (f) {
          var isOn = activeWaveFilter === f.k;
          var isExp = uiState.openDrawerKey === 'filter:' + f.k;
          return '<button type="button" class="wave-pill' + (isOn ? ' is-run is-filter-active' : '') + '" data-wave-filter="' + f.k + '" aria-pressed="' + (isOn ? 'true' : 'false') + '" aria-expanded="' + (isExp ? 'true' : 'false') + '" style="padding:2px 7px;font-size:10px;border-width:1px;">' +
            '<span>' + esc(f.lbl) + '</span><span class="w-cnt">' + fmtNum(f.n) + '</span>' +
          '</button>';
        }).join('') +
      '</span>';

      var sa = sum.standalone || { total: 0, done: 0, active: 0 };
      var saPct = pctOf(sa.done, sa.total);
      pillsHtml = filterHtml +
        '<button type="button" class="wave-pill' + (sa.active > 0 ? ' is-run' : ' is-done') + '" data-drawer-key="standalone" aria-expanded="' + (uiState.openDrawerKey === 'standalone' ? 'true' : 'false') + '">' +
          '<span>' + esc(tr('v3.city.ctx.standalone', 'Standalone')) + '</span>' +
          '<span class="w-cnt">' + fmtNum(sa.done) + '/' + fmtNum(sa.total) + '</span>' +
          '<span class="w-fill"><i class="f-done" style="width:' + saPct + '%"></i></span>' +
        '</button>';

      if (visibleWaves.length) {
        for (var i = 0; i < visibleWaves.length; i += 1) {
          var ew = visibleWaves[i];
          var wKey = 'wave:' + ew.id;
          var wDonePct = pctOf(ew.done, ew.total || 1);
          var wRunPct = pctOf(ew.active, ew.total || 1);
          var cls = ew.done >= ew.total && ew.total > 0 ? ' is-done' : (ew.active > 0 ? ' is-run' : '');
          pillsHtml +=
            '<button type="button" class="wave-pill' + cls + '" data-drawer-key="' + esc(wKey) + '" aria-expanded="' + (uiState.openDrawerKey === wKey ? 'true' : 'false') + '">' +
              '<span>' + esc(ew.name) + '</span>' +
              '<span class="w-cnt">' + fmtNum(ew.done) + '/' + fmtNum(ew.total) + '</span>' +
              '<span class="w-fill"><i class="f-done" style="width:' + wDonePct + '%"></i><i class="f-run" style="width:' + wRunPct + '%"></i></span>' +
            '</button>';
        }
      } else {
        pillsHtml += '<span class="w-stat" style="opacity:.75">' + esc(tr('v3.city.ctx.noWavesFilter', 'No waves in this filter')) + '</span>';
      }

      finishHtml = '<span class="w-stat ok">' + esc(tr('v3.city.ctx.total', 'Total')) + ' <strong>' + pctOf(sum.doneCards || 0, sum.totalCards || 1) + '%</strong></span>';

      var drawerTitle = '';
      var drawerCards = [];
      var drawerBd = null;
      var drawerTok = 0;
      if (uiState.openDrawerKey === 'standalone') {
        drawerCards = allCards.filter(function (c) { return !c.wave; });
        drawerBd = computeStageBreakdown(drawerCards);
        drawerTitle = tr('v3.city.ctx.standalone', 'Standalone') + ' (' + fmtNum(drawerBd.done) + '/' + fmtNum(drawerBd.total) + ')';
      } else if (uiState.openDrawerKey && uiState.openDrawerKey.indexOf('filter:') === 0) {
        var fKey = uiState.openDrawerKey.slice(7);
        if (fKey === 'auto') fKey = activeWaveFilter;
        var fDef = filterDefs.filter(function (x) { return x.k === fKey; })[0];
        var matchedWaves = enrichedWaves.filter(function (ew) {
          if (fKey === 'current') return ew.running > 0;
          if (fKey === 'incomplete') return ew.done < ew.total;
          if (fKey === 'done') return ew.total > 0 && ew.done >= ew.total;
          return true;
        });
        var seenIds = {};
        for (var mi = 0; mi < matchedWaves.length; mi += 1) {
          drawerTok += Number(matchedWaves[mi].tokens || 0);
          var mCards = matchedWaves[mi].resolvedCards || [];
          for (var mc = 0; mc < mCards.length; mc += 1) {
            var cid = mCards[mc].id || mCards[mc].code || ('idx-' + mi + '-' + mc);
            if (!seenIds[cid]) {
              seenIds[cid] = true;
              drawerCards.push(mCards[mc]);
            }
          }
        }
        drawerBd = computeStageBreakdown(drawerCards);
        var fLabel = fDef ? fDef.lbl : fKey;
        drawerTitle = fLabel + ' (' + fmtNum(matchedWaves.length) + ' \u00b7 ' + fmtNum(drawerBd.done) + '/' + fmtNum(drawerBd.total) + ')';
      } else if (uiState.openDrawerKey && uiState.openDrawerKey.indexOf('wave:') === 0) {
        var targetId = uiState.openDrawerKey.slice(5);
        var found = enrichedWaves.filter(function (x) { return x.id === targetId; })[0];
        if (found) {
          drawerCards = found.resolvedCards;
          drawerBd = found.bd;
          drawerTok = found.tokens || 0;
          drawerTitle = found.name + ' (' + fmtNum(found.done) + '/' + fmtNum(found.total) + ')';
        }
      }

      if (drawerTitle && drawerBd) {
        var sortedCards = sortWaveCardsActiveFirst(drawerCards);
        var slotsCap = Math.min(drawerBd.total || 0, 40);
        var slotsHtml = '';
        if (slotsCap > 0) {
          var sTot = Math.max(1, drawerBd.total);
          var sDone = Math.round((drawerBd.done / sTot) * slotsCap);
          var sRun = Math.round(((drawerBd.inProgress + drawerBd.review) / sTot) * slotsCap);
          var sAsgn = Math.round((drawerBd.assigned / sTot) * slotsCap);
          var sBack = Math.max(0, slotsCap - sDone - sRun - sAsgn);
          for (var si = 0; si < sDone; si += 1) slotsHtml += '<i class="wd-slot done"></i>';
          for (var sr = 0; sr < sRun; sr += 1) slotsHtml += '<i class="wd-slot run"></i>';
          for (var sa2 = 0; sa2 < sAsgn; sa2 += 1) slotsHtml += '<i class="wd-slot asgn"></i>';
          for (var sb = 0; sb < sBack; sb += 1) slotsHtml += '<i class="wd-slot ready"></i>';
        }
        var bdChips =
          (drawerBd.inProgress ? '<span class="w-stat run">' + esc(tr('v3.city.ctx.inProgress', 'In Progress')) + ' <strong>' + fmtNum(drawerBd.inProgress) + '</strong></span>' : '') +
          (drawerBd.review ? '<span class="w-stat run">' + esc(tr('v3.city.ctx.review', 'Review')) + ' <strong>' + fmtNum(drawerBd.review) + '</strong></span>' : '') +
          (drawerBd.assigned ? '<span class="w-stat asgn">' + esc(tr('v3.city.ctx.assigned', 'Assigned')) + ' <strong>' + fmtNum(drawerBd.assigned) + '</strong></span>' : '') +
          (drawerBd.backlog ? '<span class="w-stat">' + esc(tr('v3.city.ctx.backlog', 'Backlog')) + ' <strong>' + fmtNum(drawerBd.backlog) + '</strong></span>' : '') +
          '<span class="w-stat ok">' + esc(tr('v3.city.ctx.done', 'Done')) + ' <strong>' + fmtNum(drawerBd.done) + '</strong></span>';

        var depsMaps = buildCityDepsMap(allCards, state.cardLinks);
        var cardsList = sortedCards.slice(0, 40).map(function (c) {
          var sk = normStageKey(c);
          var tagCls = sk === 'done' ? ' done' : ((sk === 'inProgress' || sk === 'review') ? ' run' : ' asgn');
          var codeStr = c.code || c.id || '';
          var titleStr = String(c.title || codeStr).replace(/^card-\d+\s*[\u00b7\-]\s*/i, '');
          var assigneeStr = c.assignee ? (' \u00b7 ' + c.assignee) : '';
          return '<button type="button" class="wd-task" data-open-card="' + esc(codeStr) + '" title="' + esc(tr('v3.city.ctx.openCard', 'Open card details')) + '" style="display:flex;flex-direction:column;align-items:stretch;gap:2px;text-align:left;cursor:pointer;width:100%">' +
            '<div class="wd-task-row" style="display:flex;justify-content:space-between;align-items:center;gap:6px;width:100%;min-width:0">' +
              '<div class="wd-task-main"><span class="wd-code">' + esc(codeStr) + '</span><span class="wd-name">' + esc(titleStr) + '</span></div>' +
              '<span class="wd-tag' + tagCls + '">' + esc(stageLabelText(sk) + assigneeStr) + '</span>' +
            '</div>' +
            renderCityTaskMarkersHtml(c, depsMaps) +
          '</button>';
        }).join('');

        drawerHtml = '<div class="waves-drawer open">' +
          '<div class="wd-head" style="flex-wrap:wrap;gap:6px">' +
            '<span class="wd-title">' + esc(drawerTitle) + '</span>' +
            '<span class="wd-meta" style="display:inline-flex;flex-wrap:wrap;align-items:center;gap:6px">' +
              bdChips +
              (drawerTok > 0 ? '<span class="w-stat">' + fmtTok(drawerTok) + '</span>' : '') +
              '<button type="button" class="wd-close" data-drawer-close="1" aria-label="' + esc(tr('v3.city.ctx.close', 'Close')) + '">\u00d7</button>' +
            '</span>' +
          '</div>' +
          (slotsHtml ? '<div class="wd-slots">' + slotsHtml + '</div>' : '') +
          (cardsList
            ? '<div class="wd-tasks" style="max-height:220px;overflow-y:auto">' + cardsList + '</div>'
            : '<div class="wd-tasks"><span class="w-stat">' + esc(tr('v3.city.ctx.emptyDrawer', 'No cards in this group')) + '</span></div>') +
        '</div>';
      }
    } else if (step === 'goals') {
      var ivCount = arrLen(goals.interviews);
      var tTasks = Array.isArray(goals.targetTasks) ? goals.targetTasks : [];
      var orphansCount = arrLen(goals.orphans);
      summaryHtml =
        '<span class="w-stat ok">' + esc(tr('v3.city.ctx.interview', 'Interview #1')) + ' <strong>' + fmtNum(ivCount || 1) + '</strong></span>' +
        '<span class="w-stat run">' + esc(tr('v3.city.ctx.goalTag', '#goal')) + ' <strong>' + fmtNum(tTasks.length) + '</strong></span>' +
        (orphansCount > 0 ? '<span class="w-stat">' + esc(tr('v3.city.ctx.orphans', 'Orphans')) + ' <strong>' + fmtNum(orphansCount) + '</strong></span>' : '');
      pillsHtml = tTasks.slice(0, 6).map(function (g) {
        var gDone = Number(g.done || g.cardsDone || 0);
        var gTot = Number(g.total || (Array.isArray(g.cards) ? g.cards.length : g.cards) || 0);
        var gPct = g.progressPct != null ? Number(g.progressPct) : pctOf(gDone, Math.max(1, gTot));
        return '<button type="button" class="wave-pill" data-nav-tab="goals">' +
          '<span>' + esc(g.short || g.name || g.title || g.id || 'Goal') + '</span>' +
          '<span class="w-cnt">' + fmtNum(gDone) + '/' + fmtNum(gTot) + '</span>' +
          '<span class="w-fill"><i class="f-done" style="width:' + gPct + '%"></i></span>' +
        '</button>';
      }).join('');
      finishHtml = '<span class="w-stat">' + fmtNum(tTasks.length) + ' #goal</span>';
    } else if (step === 'models') {
      var engines = Array.isArray((state.economy || {}).byEngine) ? state.economy.byEngine : [];
      summaryHtml = '<span class="w-stat ok">' + esc(tr('v3.city.path.models', 'Models')) + ' <strong>' + fmtNum((state.project || {}).modelsCount || arrLen(forma.models)) + '</strong></span>';
      pillsHtml = engines.slice(0, 6).map(function (eng) {
        return '<button type="button" class="wave-pill" data-nav-tab="economy"><span>' + esc(eng.name || eng.engine || 'engine') + '</span><span class="w-cnt">' + fmtTok(eng.tokens || 0) + '</span></button>';
      }).join('');
      finishHtml = '<span class="w-stat">' + fmtNum((state.project || {}).providersCount || 0) + ' prov.</span>';
    } else if (step === 'roles') {
      summaryHtml =
        '<span class="w-stat ok">Nodes <strong>' + fmtNum(arrLen(forma.nodes) || 5) + '</strong></span>' +
        '<span class="w-stat asgn">Helpers <strong>' + fmtNum(arrLen(forma.helpers) || 5) + '</strong></span>' +
        '<span class="w-stat">Roles <strong>' + fmtNum(arrLen(forma.roles)) + '</strong></span>';
      pillsHtml = (forma.nodes || []).slice(0, 5).map(function (n) {
        return '<button type="button" class="wave-pill" data-nav-tab="forma"><span>' + esc(n.name || n.id || '') + '</span></button>';
      }).join('');
      finishHtml = '<span class="w-stat ok">' + fmtNum(arrLen(forma.boards) || 10) + ' boards</span>';
    } else if (step === 'tools') {
      summaryHtml =
        '<span class="w-stat">' + esc(tr('v3.city.hud.skills', 'Skills')) + ' <strong>' + fmtNum(arrLen(forma.skills)) + '</strong></span>' +
        '<span class="w-stat">' + esc(tr('v3.city.hud.scripts', 'Scripts')) + ' <strong>' + fmtNum(arrLen(forma.scripts)) + '</strong></span>' +
        '<span class="w-stat ok">' + esc(tr('v3.city.hud.guards', 'Guards')) + ' <strong>' + fmtNum(arrLen(forma.guards)) + '</strong></span>';
      pillsHtml = '<button type="button" class="wave-pill" data-nav-tab="forma"><span>Connectors</span><span class="w-cnt">' + fmtNum(arrLen(forma.connectors)) + '</span></button>' +
        '<button type="button" class="wave-pill" data-nav-tab="forma"><span>Hooks</span><span class="w-cnt">' + fmtNum(arrLen(forma.hooks)) + '</span></button>';
      finishHtml = '<span class="w-stat">Laws <strong>' + fmtNum(forma.prohibitionsCount || 20) + '</strong></span>';
    } else if (step === 'routes') {
      var rList = Array.isArray(state.routes) ? state.routes : [];
      summaryHtml = '<span class="w-stat ok">' + esc(tr('v3.city.path.routes', 'Routes')) + ' <strong>' + fmtNum(rList.length || 10) + '</strong></span>';
      pillsHtml = rList.slice(0, 7).map(function (r) {
        var rName = r.route || r.id || r.name || 'route';
        return '<button type="button" class="wave-pill" data-nav-tab="processes"><span>' + esc(rName) + '</span><span class="w-cnt">' + fmtNum(r.count || r.total || 0) + '</span></button>';
      }).join('');
      finishHtml = '<span class="w-stat">1st try <strong>' + (sum.firstTryPct || 0) + '%</strong></span>';
    } else if (step === 'resource') {
      var byCls = graphs.byClass || {};
      summaryHtml = '<span class="w-stat ok">' + esc(tr('v3.city.path.resource', 'Resource')) + ' <strong>' + fmtNum(graphs.totalResources || 0) + '</strong></span>';
      pillsHtml = Object.keys(byCls).slice(0, 6).map(function (k) {
        return '<button type="button" class="wave-pill" data-nav-tab="graphs"><span>' + esc(k) + '</span><span class="w-cnt">' + fmtNum(byCls[k]) + '</span></button>';
      }).join('');
      finishHtml = '<span class="w-stat">Graphs <strong>' + fmtNum(graphs.graphsBuilt || 0) + '</strong></span>';
    } else if (step === 'result') {
      summaryHtml =
        '<span class="w-stat ok">' + esc(tr('v3.city.ctx.done', 'Done')) + ' <strong>' + fmtNum(sum.doneCards || 0) + '</strong></span>' +
        '<span class="w-stat">Docs <strong>' + fmtNum(docs.totalDocFiles || 0) + '</strong></span>' +
        '<span class="w-stat">Exp <strong>' + fmtNum(docs.experienceFiles || 0) + '</strong></span>';
      pillsHtml = '<button type="button" class="wave-pill" data-nav-tab="docs"><span>ADR</span><span class="w-cnt">' + fmtNum(docs.adrFiles || 0) + '</span></button>' +
        '<button type="button" class="wave-pill" data-nav-tab="docs"><span>Coverage</span><span class="w-cnt">' + fmtNum(docs.coveragePct || 0) + '%</span></button>';
      finishHtml = '<span class="w-stat ok">' + pctOf(sum.doneCards || 0, sum.totalCards || 1) + '%</span>';
    } else {
      // profit / yield
      summaryHtml =
        '<span class="w-stat ok">Cache <strong>' + Math.round(econ.cacheSharePct || sum.cacheSharePct || 0) + '%</strong></span>' +
        '<span class="w-stat">' + esc(tr('v3.city.hud.tokens', 'Tokens')) + ' <strong>' + fmtTok(econ.tokensTotal || sum.totalTokens || 0) + '</strong></span>' +
        '<span class="w-stat">' + esc(tr('v3.city.hud.tariff', 'Tariff fact')) + ' <strong>' + fmtUsd(econ.tariffUsdEst || sum.tariffUsdEst || 0) + '</strong></span>';
      pillsHtml = '<button type="button" class="wave-pill" data-nav-tab="economy"><span>' + esc(tr('v3.city.hud.time', 'Time')) + '</span><span class="w-cnt">' + Number(econ.hoursTotal || sum.hoursTotal || 0).toFixed(1) + 'h</span></button>';
      finishHtml = '<span class="w-stat ok">1st try <strong>' + (sum.firstTryPct || 0) + '%</strong></span>';
    }

    return '<section class="waves-bar" id="waves-bar" aria-label="Context">' +
      '<div class="waves-row">' +
        '<span class="presets-title">' + esc(tr('v3.city.path.' + step, step)) + '</span>' +
        '<div class="waves-summary">' + summaryHtml + '</div>' +
        (pillsHtml ? '<span class="waves-sep" aria-hidden="true"></span><div class="waves-pills">' + pillsHtml + '</div>' : '') +
        '<div class="waves-finish">' + finishHtml + '</div>' +
      '</div>' +
      drawerHtml +
    '</section>';
  }

  function renderMiniBarSvg(items, colorA, colorB) {
    var W = 300, H = 42, padB = 11, innerH = H - padB - 6;
    var list = (items || []).slice(0, 6);
    if (!list.length) return '<svg viewBox="0 0 300 42" style="width:100%;height:32px;display:block"></svg>';
    var maxV = 1;
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].v > maxV) maxV = list[i].v;
    }
    var step = (W - 12) / list.length;
    var bars = list.map(function (it, idx) {
      var bx = 6 + idx * step + step * 0.18;
      var bw = step * 0.64;
      var bh = it.v > 0 ? Math.max(4, (it.v / maxV) * innerH) : 2;
      var by = 6 + innerH - bh;
      var dh = (it.done != null && it.done > 0) ? Math.max(2, (Math.min(it.done, Math.max(1, it.v)) / maxV) * innerH) : 0;
      var dy = 6 + innerH - dh;
      return '<rect x="' + bx.toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="2.5" fill="' + colorA + '" fill-opacity="' + (it.done != null ? '0.32' : '0.86') + '"/>' +
        (dh > 0 ? '<rect x="' + bx.toFixed(1) + '" y="' + dy.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + dh.toFixed(1) + '" rx="2.5" fill="' + (colorB || colorA) + '" fill-opacity="0.92"/>' : '') +
        '<text x="' + (bx + bw / 2).toFixed(1) + '" y="' + (H - 1) + '" text-anchor="middle" fill="#655d4e" font-size="8" font-family="IBM Plex Mono, monospace">' + esc(String(it.lbl || '').slice(0, 6)) + '</text>';
    }).join('');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:34px;display:block" aria-hidden="true">' + bars + '</svg>';
  }

  function normNodeName(assignee) {
    var s = String(assignee || '').toLowerCase().trim();
    if (!s) return '';
    if (s.indexOf('intent') === 0 || s === 'intent') return 'Intent';
    if (s.indexOf('spec') === 0 || s === 'spec') return 'Spec';
    if (s.indexOf('kit') === 0 || s === 'kit' || s.indexOf('plumb') === 0) return 'Kit';
    if (s.indexOf('run') === 0 || s === 'run') return 'Run';
    if (s.indexOf('core') === 0 || s === 'core') return 'Core';
    return '';
  }

  function extractCardRole(c) {
    if (!c) return 'Run';
    var raw = (c.kit && c.kit.parts && c.kit.parts.role) ? String(c.kit.parts.role) : (c.role ? String(c.role) : '');
    if (raw) {
      var bt = raw.match(/`([^`]+)`/);
      if (bt && bt[1]) return bt[1].trim();
      var head = raw.split(/[\s(\[]/)[0].trim();
      if (head) return head;
    }
    return String(c.assignee || '').trim() || 'Run';
  }

  function shortRoleBarLabel(role) {
    var s = String(role || '').trim();
    if (!s) return 'Run';
    var cleaned = s.replace(/^run-protocol-/i, '').replace(/^run-/i, '');
    return (cleaned || s).slice(0, 6);
  }

  function compactGoalLabel(g) {
    var raw = String((g && (g.name || g.title || g.short || g.id)) || 'Goal').trim();
    var cleaned = raw
      .replace(/^(?:\u0413\u043b\u043e\u0431\u0430\u043b\u044c\u043d\u0430\u044f\s+\u0446\u0435\u043b\u044c|\u041f\u043e\u0434\u0446\u0435\u043b\u044c|\u0426\u0435\u043b\u044c|Global\s+goal|Sub-goal|Goal)\s+/i, '')
      .trim();
    var out = cleaned || raw;
    if (g && g.cardId) {
      var numM = String(g.cardId).match(/(\d+)/);
      if (numM && out.indexOf('#' + numM[1]) !== 0) {
        out = '#' + numM[1] + ' ' + out.replace(/^card-\d+\s*[\u00b7\-:]\s*/i, '');
      }
    }
    return out;
  }

  function enrichAndSortWavesLive(waves, allCards, cardMap) {
    var list = (waves || []).map(function (w) {
      var resolved = [];
      var raw = Array.isArray(w.cards) ? w.cards : [];
      for (var ri = 0; ri < raw.length; ri += 1) {
        var item = raw[ri];
        if (typeof item === 'string') {
          if (cardMap[item]) resolved.push(cardMap[item]);
        } else if (item && typeof item === 'object') {
          resolved.push(cardMap[item.id || item.code] || item);
        }
      }
      if (!resolved.length && w.id) {
        for (var ci = 0; ci < allCards.length; ci += 1) {
          if (String(allCards[ci].wave || '').toLowerCase() === String(w.id).toLowerCase()) {
            resolved.push(allCards[ci]);
          }
        }
      }
      var bd = computeStageBreakdown(resolved);
      var total = bd.total || Number(w.total || 0);
      var done = bd.total ? bd.done : Number(w.done || 0);
      var inProgress = bd.inProgress + bd.review;
      var waiting = bd.assigned;
      var open = bd.total ? Math.max(0, total - done) : Math.max(0, Number(w.active || (total - done)));
      var isIncomplete = total > 0 && done < total;
      var numM = String(w.id || w.name || '').match(/(\d+)/);
      var waveNum = Number(w.waveNum || (numM ? numM[1] : 0)) || 0;
      return {
        raw: w,
        id: w.id || w.name || '',
        name: w.name || w.id || 'Wave',
        waveNum: waveNum,
        total: total,
        done: done,
        inProgress: inProgress,
        waiting: waiting,
        open: open,
        isIncomplete: isIncomplete
      };
    });
    list.sort(function (a, b) {
      var aRun = a.inProgress > 0 ? 1 : 0;
      var bRun = b.inProgress > 0 ? 1 : 0;
      if (bRun !== aRun) return bRun - aRun;
      var aInc = a.isIncomplete ? 1 : 0;
      var bInc = b.isIncomplete ? 1 : 0;
      if (bInc !== aInc) return bInc - aInc;
      if (b.waveNum !== a.waveNum) return b.waveNum - a.waveNum;
      if (b.inProgress !== a.inProgress) return b.inProgress - a.inProgress;
      return String(b.id).localeCompare(String(a.id));
    });
    return list;
  }

  function renderSeasonCardsHtml(state) {
    var sum = state.summary || {};
    var bySt = sum.byStatus || {};
    var econ = (state.economy || {}).totals || sum;
    var engines = Array.isArray((state.economy || {}).byEngine) ? state.economy.byEngine : [];
    var waves = Array.isArray(state.waves) ? state.waves : [];
    var goals = state.goals || {};
    var graphs = state.graphs || {};
    var forma = state.forma || {};
    var docs = state.docs || {};

    // SPRING (Epics 1 & 6)
    var spItems = uiState.springMetric === 'tokens'
      ? engines.slice(0, 4).map(function (e) { return { name: e.name || e.engine || 'engine', cnt: fmtTok(e.tokens || 0), pct: pctOf(e.tokens || 0, econ.tokensTotal || 1) }; })
      : waves.slice(0, 4).map(function (w) { return { name: w.name || w.id, cnt: fmtNum(w.done) + '/' + fmtNum(w.total), pct: pctOf(w.done, w.total) }; });
    var spBars = waves.slice(0, 6).map(function (w) { return { lbl: w.id || w.name, v: Math.max(1, w.total || 1), done: w.done || 0 }; });

    var springHtml =
      '<section class="q-card spring" aria-label="Spring">' +
        '<div class="q-head">' +
          '<div class="q-title"><h2>' + esc(tr('v3.city.spring.title', 'SPRING')) + '</h2><span>' + esc(tr('v3.city.spring.sub', 'Treasury & slicing')) + '</span></div>' +
          '<span class="q-pill">1 \u00b7 6</span>' +
        '</div>' +
        '<div class="season-kpis">' +
          '<button type="button" class="ckpi' + (uiState.springMetric === 'tokens' ? ' active' : '') + '" data-season-toggle="spring:tokens">' +
            '<span class="ckpi-top"><span>' + esc(tr('v3.city.spring.kpiTokens', 'Treasury')) + '</span><span class="ckpi-dot" style="background:#315939"></span></span>' +
            '<span class="ckpi-val">' + esc(fmtTok(econ.tokensTotal || sum.totalTokens || 0)) + '</span>' +
            '<span class="ckpi-sub">' + esc(fmtUsd(econ.tariffUsdEst || sum.tariffUsdEst || 0)) + ' \u00b7 ' + fmtNum((state.project || {}).modelsCount || arrLen(forma.models)) + ' mod.</span>' +
          '</button>' +
          '<button type="button" class="ckpi' + (uiState.springMetric === 'tasks' ? ' active' : '') + '" data-season-toggle="spring:tasks">' +
            '<span class="ckpi-top"><span>' + esc(tr('v3.city.spring.kpiTasks', 'Tasks')) + '</span><span class="ckpi-dot" style="background:#5a7a42"></span></span>' +
            '<span class="ckpi-val">' + fmtNum(sum.doneCards || 0) + ' / ' + fmtNum(sum.totalCards || 0) + '</span>' +
            '<span class="ckpi-sub">' + fmtNum(waves.length) + ' waves \u00b7 ' + fmtNum(sum.activeCards || 0) + ' act.</span>' +
          '</button>' +
        '</div>' +
        '<div class="sp-box">' +
          '<div class="sum-grid">' + spItems.map(function (it) {
            return '<div class="sum-item"><div class="sum-item-top"><span class="sum-item-name">' + esc(it.name) + '</span><span class="sum-item-cnt">' + esc(it.cnt) + '</span></div><div class="sum-item-bar"><i style="width:' + it.pct + '%"></i></div></div>';
          }).join('') + '</div>' +
        '</div>' +
        '<div class="pop-chart">' +
          '<div class="pop-head"><strong>' + esc(tr('v3.city.spring.chartTitle', 'Wave load')) + '</strong><span class="mono" style="font-size:9px;color:var(--muted)">' + Math.round(econ.cacheSharePct || sum.cacheSharePct || 0) + '% cache</span></div>' +
          renderMiniBarSvg(spBars, '#5a7a42', '#315939') +
        '</div>' +
        '<div class="sp-foot-links">' +
          '<span class="mono" style="color:var(--muted)">' + esc(tr('v3.city.spring.share', 'Share')) + ': <strong>' + Math.round(econ.cacheSharePct || sum.cacheSharePct || 0) + '%</strong></span>' +
          '<span style="display:inline-flex;gap:5px"><a href="#economy" data-nav-tab="economy">' + esc(tr('v3.tab.economy', 'Economy')) + ' \u2192</a><a href="#processes" data-nav-tab="processes">' + esc(tr('v3.tab.processes', 'Processes')) + ' \u2192</a></span>' +
        '</div>' +
      '</section>';

    // SUMMER (Epics 9 & 4) - Live dynamics: active goals & live node load
    var allCards = Array.isArray(state.cards) ? state.cards : [];
    var cardMap = buildCardLookup(state);
    var tTasks = Array.isArray(goals.targetTasks) ? goals.targetTasks : [];

    var nodeOrderChart = ['Intent', 'Spec', 'Kit', 'Run', 'Core'];
    var nodeOrderGrid = ['Run', 'Intent', 'Spec', 'Kit', 'Core'];
    var nodeStats = Object.create(null);
    for (var ni = 0; ni < nodeOrderChart.length; ni += 1) {
      nodeStats[nodeOrderChart[ni]] = { name: nodeOrderChart[ni], working: 0, waiting: 0, backlog: 0, live: 0 };
    }

    var liveInProgress = 0;
    var liveReview = 0;
    var liveWaiting = 0;
    var liveBacklog = 0;
    var liveByGoalKey = Object.create(null);
    var workingByGoalKey = Object.create(null);

    for (var ci = 0; ci < allCards.length; ci += 1) {
      var c = allCards[ci];
      var sk = normStageKey(c);
      if (sk === 'done') continue;
      if (sk === 'inProgress') liveInProgress += 1;
      else if (sk === 'review') liveReview += 1;
      else if (sk === 'assigned') liveWaiting += 1;
      else liveBacklog += 1;

      var nName = normNodeName(c.assignee);
      if (nName && nodeStats[nName]) {
        if (sk === 'inProgress' || sk === 'review') {
          nodeStats[nName].working += 1;
          nodeStats[nName].live += 1;
        } else if (sk === 'assigned') {
          nodeStats[nName].waiting += 1;
          nodeStats[nName].live += 1;
        } else {
          nodeStats[nName].backlog += 1;
        }
      }

      if (sk === 'inProgress' || sk === 'review' || sk === 'assigned') {
        var gKeys = [];
        if (Array.isArray(c.forGoals)) gKeys = gKeys.concat(c.forGoals);
        if (Array.isArray(c.goalOf)) gKeys = gKeys.concat(c.goalOf);
        if (c.goalLabel) gKeys.push(c.goalLabel);
        if (c.goal) gKeys.push(c.goal);
        if (isCityUmbrellaGoal(c) && (c.id || c.code)) gKeys.push(c.id || c.code);
        var seenG = Object.create(null);
        for (var gi = 0; gi < gKeys.length; gi += 1) {
          var gk = String(gKeys[gi] || '').trim();
          if (!gk || seenG[gk]) continue;
          seenG[gk] = true;
          liveByGoalKey[gk] = (liveByGoalKey[gk] || 0) + 1;
          if (sk === 'inProgress' || sk === 'review') {
            workingByGoalKey[gk] = (workingByGoalKey[gk] || 0) + 1;
          }
        }
      }
    }

    var totalWorking = liveInProgress + liveReview;
    var totalLiveCards = totalWorking + liveWaiting;

    var enrichedGoals = tTasks.map(function (g) {
      var d = Number(g.done || g.cardsDone || 0);
      var tot = Number(g.total || (Array.isArray(g.cards) ? g.cards.length : g.cards) || 0);
      var isDoneGoal = (g.status === 'done' || g.status === 'reached') || (tot > 0 && d >= tot);
      var openCnt = Math.max(0, Number(g.active != null ? g.active : (tot - d)));
      var gWorking = 0;
      var gLive = 0;
      if (Array.isArray(g.cards) && g.cards.length) {
        for (var gci = 0; gci < g.cards.length; gci += 1) {
          var gcItem = g.cards[gci];
          var gc = typeof gcItem === 'string' ? cardMap[gcItem] : (gcItem && cardMap[gcItem.id || gcItem.code] || gcItem);
          if (!gc) continue;
          var gsk = normStageKey(gc);
          if (gsk === 'inProgress' || gsk === 'review') {
            gWorking += 1;
            gLive += 1;
          } else if (gsk === 'assigned') {
            gLive += 1;
          }
        }
      }
      if (!gLive) {
        var keys = [g.id, g.slug, g.label, g.cardId];
        for (var ki = 0; ki < keys.length; ki += 1) {
          var kv = keys[ki] ? String(keys[ki]).trim() : '';
          if (kv && liveByGoalKey[kv]) {
            gLive = Math.max(gLive, liveByGoalKey[kv]);
            gWorking = Math.max(gWorking, workingByGoalKey[kv] || 0);
          }
        }
      }
      var pct = g.progressPct != null ? Number(g.progressPct) : pctOf(d, Math.max(1, tot));
      return {
        raw: g,
        fullName: String(g.name || g.title || g.short || g.id || 'Goal'),
        shortName: compactGoalLabel(g),
        done: d,
        total: tot,
        open: openCnt,
        working: gWorking,
        live: gLive,
        isDone: isDoneGoal,
        pct: pct
      };
    });

    var liveGoalsList = enrichedGoals.filter(function (g) { return !g.isDone && g.live > 0; }).sort(function (a, b) {
      if (b.working !== a.working) return b.working - a.working;
      if (b.live !== a.live) return b.live - a.live;
      return b.open - a.open;
    });
    var openGoalsList = enrichedGoals.filter(function (g) { return !g.isDone; }).sort(function (a, b) {
      if (b.open !== a.open) return b.open - a.open;
      return b.total - a.total;
    });
    var displayedGoals = (liveGoalsList.length ? liveGoalsList : openGoalsList).slice(0, 4);

    var summerMode = uiState.summerMetric === 'nodes' ? 'nodes' : 'goals';
    var maxNodeLive = 1;
    for (var nmi = 0; nmi < nodeOrderGrid.length; nmi += 1) {
      if (nodeStats[nodeOrderGrid[nmi]].live > maxNodeLive) maxNodeLive = nodeStats[nodeOrderGrid[nmi]].live;
    }

    var sumItems = summerMode === 'nodes'
      ? nodeOrderGrid.map(function (nk) {
        var ns = nodeStats[nk];
        var tip = nk + ': ' + ns.working + ' ' + tr('v3.city.summer.inWork', 'in work') + ', ' + ns.waiting + ' ' + tr('v3.city.summer.waiting', 'waiting') + ', ' + ns.backlog + ' ' + tr('v3.city.ctx.backlog', 'Backlog');
        var cntStr = ns.live > 0 ? (fmtNum(ns.working) + ' / ' + fmtNum(ns.live)) : '0';
        return { name: nk, title: tip, cnt: cntStr, pct: ns.live > 0 ? pctOf(ns.live, maxNodeLive) : 0, wip: ns.working > 0 };
      })
      : (displayedGoals.length
        ? displayedGoals.map(function (g) {
          var tip = g.fullName + ' (' + g.done + '/' + g.total + (g.live > 0 ? (', ' + g.live + ' ' + tr('v3.city.summer.active', 'act.')) : '') + ')';
          return { name: g.shortName, title: tip, cnt: fmtNum(g.done) + '/' + fmtNum(g.total), pct: g.pct, wip: g.working > 0 };
        })
        : [{ name: tr('v3.city.summer.noActiveGoals', 'No active goals'), title: '', cnt: '0', pct: 0, wip: false }]);

    var sumBars = summerMode === 'nodes'
      ? [
        { lbl: tr('v3.city.summer.stWork', 'Work'), v: liveInProgress },
        { lbl: tr('v3.city.summer.stRev', 'Rev'), v: liveReview },
        { lbl: tr('v3.city.summer.stWait', 'Wait'), v: liveWaiting },
        { lbl: tr('v3.city.summer.stBack', 'Back'), v: liveBacklog }
      ]
      : nodeOrderChart.map(function (nk) {
        var ns = nodeStats[nk];
        return { lbl: nk, v: ns.live, done: ns.working };
      });

    var summerHtml =
      '<section class="q-card summer" aria-label="Summer">' +
        '<div class="q-head">' +
          '<div class="q-title"><h2>' + esc(tr('v3.city.summer.title', 'SUMMER')) + '</h2><span>' + esc(tr('v3.city.summer.sub', 'Active goals & live node load')) + '</span></div>' +
          '<span class="q-pill" title="' + esc(tr('v3.city.summer.root', 'Root') + ': 9 \u00b7 4') + '">9 \u00b7 4</span>' +
        '</div>' +
        '<div class="season-kpis">' +
          '<button type="button" class="ckpi' + (summerMode === 'goals' ? ' active' : '') + '" data-season-toggle="summer:goals">' +
            '<span class="ckpi-top"><span>' + esc(tr('v3.city.summer.kpiGoals', 'Active Goals')) + '</span><span class="ckpi-dot" style="background:#b85c2d"></span></span>' +
            '<span class="ckpi-val">' + fmtNum(liveGoalsList.length || openGoalsList.length) + ' / ' + fmtNum(tTasks.length) + '</span>' +
            '<span class="ckpi-sub">' + fmtNum(totalLiveCards) + ' ' + esc(tr('v3.city.summer.active', 'act.')) + ' \u00b7 ' + fmtNum(openGoalsList.length) + ' ' + esc(tr('v3.city.summer.open', 'open')) + '</span>' +
          '</button>' +
          '<button type="button" class="ckpi' + (summerMode === 'nodes' ? ' active' : '') + '" data-season-toggle="summer:nodes">' +
            '<span class="ckpi-top"><span>' + esc(tr('v3.city.summer.kpiNodes', 'Node Load')) + '</span><span class="ckpi-dot" style="background:#7d6b24"></span></span>' +
            '<span class="ckpi-val">' + fmtNum(totalWorking) + ' \u00b7 ' + fmtNum(liveWaiting) + '</span>' +
            '<span class="ckpi-sub">' + fmtNum(totalWorking) + ' ' + esc(tr('v3.city.summer.inWork', 'in work')) + ' \u00b7 ' + fmtNum(liveWaiting) + ' ' + esc(tr('v3.city.summer.waiting', 'waiting')) + '</span>' +
          '</button>' +
        '</div>' +
        '<div class="sp-box">' +
          '<div class="sum-grid">' + sumItems.map(function (it) {
            return '<div class="sum-item" title="' + esc(it.title || it.name) + '"><div class="sum-item-top"><span class="sum-item-name">' + esc(it.name) + '</span><span class="sum-item-cnt">' + esc(it.cnt) + '</span></div><div class="sum-item-bar' + (it.wip ? ' wip' : '') + '"><i style="width:' + it.pct + '%"></i></div></div>';
          }).join('') + '</div>' +
        '</div>' +
        '<div class="pop-chart">' +
          '<div class="pop-head"><strong>' + esc(summerMode === 'nodes' ? tr('v3.city.summer.chartStatuses', 'Active tasks by status') : tr('v3.city.summer.chartNodes', 'Live node load (working + waiting)')) + '</strong></div>' +
          renderMiniBarSvg(sumBars, '#c98628', '#b85c2d') +
        '</div>' +
        '<div class="sp-foot-links sum-foot-links">' +
          '<span class="mono" style="color:var(--muted)">' + esc(tr('v3.city.summer.live', 'Live')) + ': <strong>' + fmtNum(totalLiveCards) + '</strong></span>' +
          '<span style="display:inline-flex;gap:5px"><a href="#goals" data-nav-tab="goals" title="' + esc(tr('v3.city.summer.chartGoals', 'Goals: done / total')) + '">' + esc(tr('v3.tab.goals', 'Goals')) + ' \u2192</a><a href="#graphs" data-nav-tab="graphs" title="' + esc(tr('v3.city.summer.kpiRes', 'Resources \u00b7 Graphs') + ' \u2014 ' + tr('v3.city.summer.chartRes', 'Resources & graph corpora')) + '">' + esc(tr('v3.tab.graphs', 'Resources')) + ' \u2192</a></span>' +
        '</div>' +
      '</section>';

    // AUTUMN (Epics 3 & 8)
    var residentsCount = arrLen(forma.nodes) + arrLen(forma.helpers) + arrLen(forma.roles);
    var toolsCount = arrLen(forma.skills) + arrLen(forma.scripts) + arrLen(forma.guards) + arrLen(forma.connectors);
    var skillLib = forma.skillLibrary || { total: arrLen(forma.skills), core: arrLen(forma.skills), project: 0, harness: 0, protectedCount: 0, warningsCount: 0, categories: [] };
    var connLib = forma.connectorLibrary || { total: arrLen(forma.connectors), configured: 0, unconfigured: arrLen(forma.connectors), byTransport: { mcp: 0, cli: 0, rest: 0, unconfigured: arrLen(forma.connectors) }, categories: [] };
    var skillLibCats = Array.isArray(skillLib.categories) ? skillLib.categories : [];
    var connLibCats = Array.isArray(connLib.categories) ? connLib.categories : [];
    var autMetric = uiState.autumnMetric || 'roles';
    var autItems;
    var autBars;
    var autChartTitle;
    if (autMetric === 'skills') {
      var skillMax = Math.max(1, skillLib.core || 1);
      autItems = skillLibCats.slice(0, 5).map(function (c) {
        return { name: c.title || c.id, cnt: fmtNum(c.count || 0), pct: pctOf(c.count || 0, skillMax) };
      });
      if (!autItems.length) {
        autItems = [
          { name: 'Core', cnt: fmtNum(skillLib.core || 0), pct: pctOf(skillLib.core || 0, skillLib.total || 1) },
          { name: 'Project', cnt: fmtNum(skillLib.project || 0), pct: pctOf(skillLib.project || 0, skillLib.total || 1) },
          { name: 'Harness', cnt: fmtNum(skillLib.harness || 0), pct: pctOf(skillLib.harness || 0, skillLib.total || 1) }
        ];
      }
      autBars = [
        { lbl: 'Core', v: skillLib.core || 0 },
        { lbl: 'Proj', v: skillLib.project || 0 },
        { lbl: 'Harn', v: skillLib.harness || 0 },
        { lbl: 'Prot', v: skillLib.protectedCount || 0 },
        { lbl: 'Warn', v: skillLib.warningsCount || 0 }
      ];
      autChartTitle = tr('v3.city.autumn.chartSkills', 'Skill layers (core / proj / harness)');
    } else if (autMetric === 'connectors') {
      autItems = connLibCats.slice(0, 4).map(function (c) {
        return { name: c.title || c.id, cnt: fmtNum(c.configured || 0) + '/' + fmtNum(c.count || 0), pct: pctOf(c.configured || 0, c.count || 1) };
      });
      var bt = connLib.byTransport || {};
      autBars = [
        { lbl: 'MCP', v: bt.mcp || 0 },
        { lbl: 'CLI', v: bt.cli || 0 },
        { lbl: 'REST', v: bt.rest || 0 },
        { lbl: 'Off', v: bt.unconfigured || 0 }
      ];
      autChartTitle = tr('v3.city.autumn.chartConnectors', 'Transports (MCP \u2192 CLI \u2192 REST)');
    } else if (autMetric === 'stages') {
      autItems = [
        { name: tr('v3.city.ctx.backlog', 'Backlog'), cnt: fmtNum(bySt.backlog || 0), pct: pctOf(bySt.backlog || 0, sum.totalCards || 1) },
        { name: tr('v3.city.ctx.assigned', 'Assigned'), cnt: fmtNum(bySt.assigned || 0), pct: pctOf(bySt.assigned || 0, sum.totalCards || 1) },
        { name: tr('v3.city.ctx.inProgress', 'In Progress'), cnt: fmtNum(bySt.inProgress || 0), pct: pctOf(bySt.inProgress || 0, sum.totalCards || 1) },
        { name: tr('v3.city.ctx.done', 'Done'), cnt: fmtNum(bySt.done || sum.doneCards || 0), pct: pctOf(bySt.done || sum.doneCards || 0, sum.totalCards || 1) }
      ];
      autBars = [
        { lbl: 'Back', v: bySt.backlog || 0 },
        { lbl: 'Asgn', v: bySt.assigned || 0 },
        { lbl: 'Prog', v: bySt.inProgress || 0 },
        { lbl: 'Rev', v: bySt.review || 0 },
        { lbl: 'Done', v: bySt.done || sum.doneCards || 0 }
      ];
      autChartTitle = tr('v3.city.autumn.chartStages', 'Kanban stage flow');
    } else {
      autItems = [
        { name: 'Nodes', cnt: fmtNum(arrLen(forma.nodes) || 5), pct: 100 },
        { name: 'Helpers', cnt: fmtNum(arrLen(forma.helpers) || 5), pct: 100 },
        { name: 'Roles', cnt: fmtNum(arrLen(forma.roles)), pct: 85 },
        { name: 'Tools', cnt: fmtNum(toolsCount), pct: 90 }
      ];
      autBars = [
        { lbl: 'Nodes', v: arrLen(forma.nodes) || 5 },
        { lbl: 'Roles', v: arrLen(forma.roles) || 1 },
        { lbl: 'Skills', v: skillLib.core || arrLen(forma.skills) || 1 },
        { lbl: 'Conn', v: connLib.total || arrLen(forma.connectors) || 1 },
        { lbl: 'Guards', v: arrLen(forma.guards) || 1 }
      ];
      autChartTitle = tr('v3.city.autumn.chartRoles', 'Forma composition');
    }

    var autumnHtml =
      '<section class="q-card autumn" aria-label="Autumn">' +
        '<div class="q-head">' +
          '<div class="q-title"><h2>' + esc(tr('v3.city.autumn.title', 'AUTUMN')) + '</h2><span>' + esc(tr('v3.city.autumn.sub', 'Roles & stages')) + '</span></div>' +
          '<span class="q-pill">3 \u00b7 8</span>' +
        '</div>' +
        '<div class="season-kpis">' +
          '<button type="button" class="ckpi' + (autMetric === 'roles' ? ' active' : '') + '" data-season-toggle="autumn:roles">' +
            '<span class="ckpi-top"><span>' + esc(tr('v3.city.autumn.kpiRoles', 'Roles')) + '</span><span class="ckpi-dot" style="background:#7a528a"></span></span>' +
            '<span class="ckpi-val">' + fmtNum(residentsCount) + '</span>' +
            '<span class="ckpi-sub">' + fmtNum(toolsCount) + ' tools \u00b7 Forma</span>' +
          '</button>' +
          '<button type="button" class="ckpi' + (autMetric === 'stages' ? ' active' : '') + '" data-season-toggle="autumn:stages">' +
            '<span class="ckpi-top"><span>' + esc(tr('v3.city.autumn.kpiStages', 'Stages')) + '</span><span class="ckpi-dot" style="background:#9e5c24"></span></span>' +
            '<span class="ckpi-val">' + fmtNum(sum.totalCards || 0) + '</span>' +
            '<span class="ckpi-sub">' + fmtNum(sum.activeCards || 0) + ' act. \u00b7 4 stages</span>' +
          '</button>' +
          '<button type="button" class="ckpi' + (autMetric === 'skills' ? ' active' : '') + '" data-season-toggle="autumn:skills">' +
            '<span class="ckpi-top"><span>' + esc(tr('v3.city.autumn.kpiSkills', 'Skills \u00b7 Lib')) + '</span><span class="ckpi-dot" style="background:#2d7d57"></span></span>' +
            '<span class="ckpi-val">' + fmtNum(skillLib.total || 0) + '</span>' +
            '<span class="ckpi-sub">' + fmtNum(skillLib.core || 0) + ' core \u00b7 ' + fmtNum(skillLib.harness || 0) + ' harn.</span>' +
          '</button>' +
          '<button type="button" class="ckpi' + (autMetric === 'connectors' ? ' active' : '') + '" data-season-toggle="autumn:connectors">' +
            '<span class="ckpi-top"><span>' + esc(tr('v3.city.autumn.kpiConnectors', 'Connectors')) + '</span><span class="ckpi-dot" style="background:#2b5f8c"></span></span>' +
            '<span class="ckpi-val">' + fmtNum(connLib.configured || 0) + ' / ' + fmtNum(connLib.total || 0) + '</span>' +
            '<span class="ckpi-sub">' + fmtNum(connLibCats.length) + ' cat. \u00b7 MCP\u2192REST</span>' +
          '</button>' +
        '</div>' +
        '<div class="sp-box">' +
          '<div class="sum-grid">' + autItems.map(function (it) {
            return '<div class="sum-item"><div class="sum-item-top"><span class="sum-item-name">' + esc(it.name) + '</span><span class="sum-item-cnt">' + esc(it.cnt) + '</span></div><div class="sum-item-bar"><i style="width:' + it.pct + '%"></i></div></div>';
          }).join('') + '</div>' +
        '</div>' +
        '<div class="pop-chart">' +
          '<div class="pop-head"><strong>' + esc(autChartTitle) + '</strong></div>' +
          renderMiniBarSvg(autBars, '#9e5c24', '#7a528a') +
        '</div>' +
        '<div class="sp-foot-links sum-foot-links">' +
          '<span class="mono" style="color:var(--muted)">1st: <strong>' + (sum.firstTryPct || 0) + '%</strong></span>' +
          '<span style="display:inline-flex;gap:5px"><a href="#forma" data-nav-tab="forma">' + esc(tr('v3.tab.forma', 'Forma')) + ' \u2192</a><a href="#kanban" data-nav-tab="kanban">' + esc(tr('v3.tab.kanban', 'Management')) + ' \u2192</a></span>' +
        '</div>' +
      '</section>';

    // WINTER (Epics 7 & 2) - Live dynamics: active/newest waves & live runners/roles
    var sortedWaves = enrichAndSortWavesLive(waves, allCards, cardMap);
    var inProgressWavesCount = sortedWaves.filter(function (w) { return w.inProgress > 0; }).length;
    var activeWavesCount = sortedWaves.filter(function (w) { return w.inProgress > 0 || w.isIncomplete; }).length;

    var liveRunningCards = sortWaveCardsActiveFirst(allCards.filter(function (c) {
      var sk = normStageKey(c);
      return sk === 'inProgress' || sk === 'review';
    }));
    var liveWaitingCards = sortWaveCardsActiveFirst(allCards.filter(function (c) {
      return normStageKey(c) === 'assigned';
    }));
    var liveRunnerCards = liveRunningCards.concat(liveWaitingCards);

    var roleBuckets = Object.create(null);
    var roleSource = liveRunnerCards.length ? liveRunnerCards : allCards.filter(function (c) { return normStageKey(c) !== 'done'; });
    for (var rci = 0; rci < roleSource.length; rci += 1) {
      var rc = roleSource[rci];
      var rName = extractCardRole(rc);
      var rSk = normStageKey(rc);
      if (!roleBuckets[rName]) roleBuckets[rName] = { role: rName, total: 0, running: 0 };
      roleBuckets[rName].total += 1;
      if (rSk === 'inProgress' || rSk === 'review') roleBuckets[rName].running += 1;
    }
    var activeRoleNames = Object.keys(roleBuckets);
    activeRoleNames.sort(function (a, b) {
      if (roleBuckets[b].running !== roleBuckets[a].running) return roleBuckets[b].running - roleBuckets[a].running;
      if (roleBuckets[b].total !== roleBuckets[a].total) return roleBuckets[b].total - roleBuckets[a].total;
      return a.localeCompare(b);
    });
    var distinctActiveRoles = Object.keys(liveRunningCards.reduce(function (acc, c) {
      acc[extractCardRole(c)] = true;
      return acc;
    }, Object.create(null))).length || activeRoleNames.length;

    var winterMode = uiState.winterMetric === 'runners' ? 'runners' : 'prod';
    var winGridHtml = '';
    if (winterMode === 'runners') {
      if (liveRunnerCards.length) {
        winGridHtml = liveRunnerCards.slice(0, 4).map(function (c) {
          var codeStr = c.code || c.id || '';
          var rName = extractCardRole(c);
          var rSk = normStageKey(c);
          var tag = rSk === 'inProgress' ? '\u25b6' : (rSk === 'review' ? 'rev' : 'wait');
          var barPct = rSk === 'inProgress' ? 100 : (rSk === 'review' ? 70 : 35);
          var tip = codeStr + ' \u00b7 ' + rName + ' (' + stageLabelText(rSk) + ') \u2014 ' + String(c.title || '') + ' [' + tr('v3.city.winter.openCardHint', 'Open card') + ']';
          return '<button type="button" class="sum-item" data-open-card="' + esc(codeStr) + '" title="' + esc(tip) + '">' +
            '<div class="sum-item-top"><span class="sum-item-name">' + esc(codeStr + ' \u00b7 ' + rName) + '</span><span class="sum-item-cnt">' + esc(tag) + '</span></div>' +
            '<div class="sum-item-bar wip"><i style="width:' + barPct + '%"></i></div>' +
          '</button>';
        }).join('');
      } else {
        winGridHtml = '<div class="sum-item"><div class="sum-item-top"><span class="sum-item-name">' + esc(tr('v3.city.winter.noActiveRunners', 'No active Run tasks')) + '</span><span class="sum-item-cnt">0</span></div><div class="sum-item-bar"><i style="width:0%"></i></div></div>';
      }
    } else {
      winGridHtml = sortedWaves.slice(0, 4).map(function (w) {
        var cntStr = w.inProgress > 0
          ? (fmtNum(w.done) + '/' + fmtNum(w.total) + ' \u00b7 ' + fmtNum(w.inProgress) + '\u25b6')
          : (fmtNum(w.done) + '/' + fmtNum(w.total));
        var barPct = w.done > 0 ? pctOf(w.done, Math.max(1, w.total)) : (w.inProgress > 0 ? pctOf(w.inProgress, Math.max(1, w.total)) : 0);
        var tip = w.name + ': ' + w.done + '/' + w.total + ' ' + tr('v3.city.ctx.done', 'Done') + (w.inProgress > 0 ? (', ' + w.inProgress + ' ' + tr('v3.city.winter.inWork', 'in work')) : '');
        return '<div class="sum-item" title="' + esc(tip) + '">' +
          '<div class="sum-item-top"><span class="sum-item-name">' + esc(w.name) + '</span><span class="sum-item-cnt">' + esc(cntStr) + '</span></div>' +
          '<div class="sum-item-bar' + (w.inProgress > 0 ? ' wip' : '') + '"><i style="width:' + barPct + '%"></i></div>' +
        '</div>';
      }).join('');
    }

    var winBars = winterMode === 'runners'
      ? activeRoleNames.slice(0, 6).map(function (rn) {
        var rb = roleBuckets[rn];
        return { lbl: shortRoleBarLabel(rn), v: rb.total, done: rb.running };
      })
      : sortedWaves.slice(0, 6).map(function (w) {
        var wLbl = w.waveNum ? ('W' + w.waveNum) : String(w.id || w.name || '').slice(0, 6);
        return { lbl: wLbl, v: Math.max(1, w.total || 1), done: w.done || 0 };
      });

    var winterHtml =
      '<section class="q-card winter" aria-label="Winter">' +
        '<div class="q-head">' +
          '<div class="q-title"><h2>' + esc(tr('v3.city.winter.title', 'WINTER')) + '</h2><span>' + esc(tr('v3.city.winter.sub', 'Live lines \u00b7 Waves & Run')) + '</span></div>' +
          '<span class="q-pill">7 \u00b7 2</span>' +
        '</div>' +
        '<div class="season-kpis">' +
          '<button type="button" class="ckpi' + (winterMode === 'prod' ? ' active' : '') + '" data-season-toggle="winter:prod">' +
            '<span class="ckpi-top"><span>' + esc(tr('v3.city.winter.kpiProd', 'Live Waves')) + '</span><span class="ckpi-dot" style="background:#2d7d57"></span></span>' +
            '<span class="ckpi-val">' + fmtNum(activeWavesCount) + ' / ' + fmtNum(waves.length) + '</span>' +
            '<span class="ckpi-sub">' + fmtNum(liveRunningCards.length) + ' ' + esc(tr('v3.city.winter.inWork', 'in work')) + ' \u00b7 ' + fmtNum(inProgressWavesCount) + ' ' + esc(tr('v3.city.winter.liveWaves', 'live')) + '</span>' +
          '</button>' +
          '<button type="button" class="ckpi' + (winterMode === 'runners' ? ' active' : '') + '" data-season-toggle="winter:runners">' +
            '<span class="ckpi-top"><span>' + esc(tr('v3.city.winter.kpiRunners', 'Run & Roles')) + '</span><span class="ckpi-dot" style="background:#30485c"></span></span>' +
            '<span class="ckpi-val">' + fmtNum(liveRunningCards.length) + ' \u00b7 ' + fmtNum(liveWaitingCards.length) + '</span>' +
            '<span class="ckpi-sub">' + fmtNum(liveWaitingCards.length) + ' ' + esc(tr('v3.city.winter.waitShort', 'wait')) + ' \u00b7 ' + fmtNum(distinctActiveRoles) + ' ' + esc(tr('v3.city.winter.rolesShort', 'roles')) + '</span>' +
          '</button>' +
        '</div>' +
        '<div class="sp-box">' +
          '<div class="sum-grid">' + winGridHtml + '</div>' +
        '</div>' +
        '<div class="pop-chart">' +
          '<div class="pop-head"><strong>' + esc(winterMode === 'runners' ? tr('v3.city.winter.chartRunners', 'Live workload by role / Run') : tr('v3.city.winter.chartProd', 'Active & newest waves')) + '</strong></div>' +
          renderMiniBarSvg(winBars, '#4b6f8a', '#2d7d57') +
        '</div>' +
        '<div class="sp-foot-links sum-foot-links">' +
          '<span class="mono" style="color:var(--muted)">' + esc(tr('v3.city.winter.live', 'Running')) + ': <strong>' + fmtNum(liveRunningCards.length) + '</strong></span>' +
          '<span style="display:inline-flex;gap:5px"><a href="#production" data-nav-tab="production">' + esc(tr('v3.tab.production', 'Production')) + ' \u2192</a><a href="#docs" data-nav-tab="docs" title="' + esc(tr('v3.city.winter.kpiDocs', 'Docs \u00b7 Exp.') + ' \u2014 ' + tr('v3.city.winter.chartDocs', 'Docs sections coverage')) + '">' + esc(tr('v3.tab.docs', 'Docs')) + ' \u2192</a></span>' +
        '</div>' +
      '</section>';

    return '<div class="atlas-grid">' +
      '<div class="side-col-wrap"><div class="side-stack">' + springHtml + summerHtml + '</div></div>' +
      '<main class="center-col"></main>' +
      '<div class="side-col-wrap"><div class="side-stack">' + autumnHtml + winterHtml + '</div></div>' +
    '</div>';
  }

  function renderMonitorSvg(state) {
    var tab = uiState.monitorTab;
    var sum = state.summary || {};
    var bySt = sum.byStatus || {};
    var waves = Array.isArray(state.waves) ? state.waves : [];
    var engines = Array.isArray((state.economy || {}).byEngine) ? state.economy.byEngine : [];
    var graphs = state.graphs || {};
    var forma = state.forma || {};
    var docs = state.docs || {};
    var goals = state.goals || {};

    var bars = [];
    var mode = 'bar';
    var cA = '#4cc27b', cB = '#e6a662';

    if (tab === 'goals') {
      mode = 'stacked';
      bars = (goals.targetTasks || []).slice(0, 6).map(function (g) {
        var tot = Number(g.total || (Array.isArray(g.cards) ? g.cards.length : g.cards) || 1);
        return [String(g.label || g.id || g.short || g.name || 'G').slice(0, 8), Number(g.done || g.cardsDone || 0), Math.max(1, tot)];
      });
      if (!bars.length) bars = [['Done', sum.doneCards || 0, Math.max(1, sum.totalCards || 1)]];
    } else if (tab === 'economy') {
      mode = 'bar';
      cA = '#e6a662';
      bars = engines.slice(0, 6).map(function (e) { return [String(e.name || e.engine || 'eng').slice(0, 8), Math.max(1, Math.round((e.tokens || 0) / 1e6))]; });
      if (!bars.length) bars = [['Tokens', Math.max(1, Math.round((sum.totalTokens || 0) / 1e6))]];
    } else if (tab === 'processes' || tab === 'prod') {
      mode = 'stacked';
      bars = waves.slice(0, 8).map(function (w) { return [String(w.id || w.name).slice(0, 7), w.done || 0, Math.max(1, w.total || 1)]; });
      if (!bars.length) bars = [['All', sum.doneCards || 0, Math.max(1, sum.totalCards || 1)]];
    } else if (tab === 'resources') {
      mode = 'bar';
      cA = '#6ba3d6';
      var byCls = graphs.byClass || {};
      bars = Object.keys(byCls).slice(0, 6).map(function (k) { return [k.slice(0, 8), Number(byCls[k] || 0)]; });
      if (!bars.length) bars = [['Res', graphs.totalResources || 0]];
    } else if (tab === 'forma') {
      mode = 'bar';
      cA = '#c77d38';
      bars = [
        ['Nodes', arrLen(forma.nodes) || 5],
        ['Helpers', arrLen(forma.helpers) || 5],
        ['Roles', arrLen(forma.roles)],
        ['Skills', arrLen(forma.skills)],
        ['Scripts', arrLen(forma.scripts)],
        ['Guards', arrLen(forma.guards)]
      ];
    } else if (tab === 'kanban') {
      mode = 'bar';
      cA = '#d4762a';
      bars = [
        ['Backlog', bySt.backlog || 0],
        ['Asgn', bySt.assigned || 0],
        ['Prog', bySt.inProgress || 0],
        ['Review', bySt.review || 0],
        ['Done', bySt.done || sum.doneCards || 0]
      ];
    } else {
      mode = 'bar';
      cA = '#6ba3d6';
      bars = (docs.sections || []).slice(0, 6).map(function (s) {
        return [String(s.id || s.title || 'doc').slice(0, 8), Number(s.files || s.count || (Array.isArray(s.items) ? s.items.length : 1))];
      });
      if (!bars.length) bars = [['Docs', docs.totalDocFiles || 0], ['Exp', docs.experienceFiles || 0], ['ADR', docs.adrFiles || 0]];
    }

    var W = 480, H = 120, padT = 18, padB = 18, innerH = H - padT - padB;
    var grid = [0.25, 0.5, 0.75, 1].map(function (f) {
      var y = (padT + innerH * (1 - f)).toFixed(1);
      return '<line x1="8" y1="' + y + '" x2="' + (W - 8) + '" y2="' + y + '" stroke="#2b241c" stroke-dasharray="3 3"/>';
    }).join('') + '<line x1="8" y1="' + (padT + innerH) + '" x2="' + (W - 8) + '" y2="' + (padT + innerH) + '" stroke="#4a3f30"/>';

    var step = (W - 16) / Math.max(1, bars.length);
    var body = '';
    if (mode === 'stacked') {
      var maxS = 1;
      for (var i = 0; i < bars.length; i += 1) if (bars[i][2] > maxS) maxS = bars[i][2];
      body = bars.map(function (b, idx) {
        var bx = 8 + idx * step + step * 0.2;
        var bw = step * 0.6;
        var th = Math.max(5, (b[2] / maxS) * innerH);
        var dh = b[1] > 0 ? Math.max(3, (b[1] / maxS) * innerH) : 0;
        var yt = padT + innerH - th;
        var yd = padT + innerH - dh;
        return '<rect x="' + bx.toFixed(1) + '" y="' + yt.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + th.toFixed(1) + '" rx="3" fill="' + cB + '" fill-opacity="0.38"/>' +
          (dh > 0 ? '<rect x="' + bx.toFixed(1) + '" y="' + yd.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + dh.toFixed(1) + '" rx="3" fill="' + cA + '" fill-opacity="0.9"/>' : '') +
          '<text x="' + (bx + bw / 2).toFixed(1) + '" y="' + (yt - 3).toFixed(1) + '" text-anchor="middle" fill="#e8decb" font-size="8.5" font-family="IBM Plex Mono, monospace">' + b[1] + '/' + b[2] + '</text>' +
          '<text x="' + (bx + bw / 2).toFixed(1) + '" y="' + (H - 3) + '" text-anchor="middle" fill="#9c8f79" font-size="8.5" font-family="IBM Plex Mono, monospace">' + esc(b[0]) + '</text>';
      }).join('');
    } else {
      var maxB = 1;
      for (var j = 0; j < bars.length; j += 1) if (bars[j][1] > maxB) maxB = bars[j][1];
      body = bars.map(function (b, idx) {
        var bx = 8 + idx * step + step * 0.22;
        var bw = step * 0.56;
        var bh = Math.max(5, (b[1] / maxB) * innerH);
        var by = padT + innerH - bh;
        return '<rect x="' + bx.toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="3" fill="' + cA + '" fill-opacity="0.88"/>' +
          '<text x="' + (bx + bw / 2).toFixed(1) + '" y="' + (by - 3).toFixed(1) + '" text-anchor="middle" fill="#f7f0e2" font-size="8.5" font-family="IBM Plex Mono, monospace">' + b[1] + '</text>' +
          '<text x="' + (bx + bw / 2).toFixed(1) + '" y="' + (H - 3) + '" text-anchor="middle" fill="#9c8f79" font-size="8.5" font-family="IBM Plex Mono, monospace">' + esc(b[0]) + '</text>';
      }).join('');
    }
    return '<svg id="hud-mon-svg" viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:120px;display:block" aria-hidden="true">' + grid + body + '</svg>';
  }

  function renderTelemetryHealthStrip(state) {
    var econTotals = (state.economy && state.economy.totals) || {};
    var econCov = (state.economy && state.economy.coverage) || {};
    var sum = state.summary || {};
    var attTotal = Number(econTotals.attemptsTotal || econCov.attemptsTotal || sum.totalAttempts || 0);
    var attUnk = Number(econTotals.attemptsUnknownTokens != null ? econTotals.attemptsUnknownTokens : (econCov.attemptsTokensUnknown || 0));
    var tokCovPct = econTotals.covTokAttemptsPct != null
      ? Math.round(Number(econTotals.covTokAttemptsPct))
      : (attTotal > 0 ? pctOf(attTotal - attUnk, attTotal) : Math.round(Number(econTotals.covTokCardsPct || 0)));
    var timeCovPct = econTotals.covTimeAttemptsPct != null
      ? Math.round(Number(econTotals.covTimeAttemptsPct))
      : (attTotal > 0 ? pctOf(Number(econCov.attemptsWithSeconds || 0), attTotal) : 0);
    var cachePct = Math.round(Number(econTotals.cacheSharePct != null ? econTotals.cacheSharePct : (sum.cacheSharePct || 0)));
    var unkPct = attTotal > 0 ? Math.round((attUnk / attTotal) * 100) : 0;

    var st = uiState.statusData || {};
    var tel = st.telemetry || {};
    var gates = st.gates || {};
    var warnsCount = Array.isArray(sum.warnings) ? sum.warnings.length : 0;
    var redCount = Number(gates.redCount || 0);
    var warnCount = Number(gates.guardBlocks24h || 0) + warnsCount;
    var anyStale = Boolean((tel.toolUsage && tel.toolUsage.stale) || (tel.plumbEvents && tel.plumbEvents.stale) || (tel.guardEvents && tel.guardEvents.stale));
    var gateStatus = gates.status || (redCount > 0 ? 'red' : ((warnCount > 0 || anyStale) ? 'warn' : 'ok'));
    var dotColor = gateStatus === 'red' ? '#e5534b' : (gateStatus === 'warn' ? '#e0a43b' : '#4cc27b');
    var gateLabel = gateStatus === 'red'
      ? tr('v3.city.health.red', 'RED')
      : (gateStatus === 'warn' ? tr('v3.city.health.warn', 'WARN') : tr('v3.city.health.ok', 'OK'));

    var logDot = function (info) {
      if (!info || !info.exists) return '#8d8372';
      return info.stale ? '#e0a43b' : '#4cc27b';
    };

    return '<div class="hud-health-strip" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;padding:5px 8px;margin-top:4px;border-top:1px solid rgba(255,255,255,0.08);font-size:9.5px;font-family:IBM Plex Mono,monospace;color:#d8ceb8">' +
      '<button type="button" data-nav-tab="project" style="display:inline-flex;align-items:center;gap:5px;background:none;border:none;padding:0;color:inherit;cursor:pointer;font:inherit">' +
        '<span style="width:7px;height:7px;border-radius:50%;background:' + dotColor + ';display:inline-block;box-shadow:0 0 6px ' + dotColor + '"></span>' +
        '<strong style="color:#fbf3e0">' + esc(tr('v3.city.health.title', 'Telemetry Health')) + '</strong>' +
        '<span style="padding:1px 5px;border-radius:4px;background:rgba(255,255,255,0.08);color:' + dotColor + ';font-weight:700">' + esc(gateLabel) + '</span>' +
      '</button>' +
      '<span style="display:inline-flex;flex-wrap:wrap;gap:6px;align-items:center">' +
        '<span>' + esc(tr('v3.city.health.tokCov', 'Tok')) + ' <b style="color:#f7f0e2">' + tokCovPct + '%</b></span>' +
        '<span>' + esc(tr('v3.city.health.timeCov', 'Time')) + ' <b style="color:#f7f0e2">' + timeCovPct + '%</b></span>' +
        '<span>' + esc(tr('v3.city.health.cacheCov', 'Cache')) + ' <b style="color:#f7f0e2">' + cachePct + '%</b></span>' +
        '<span>' + esc(tr('v3.city.health.unknown', 'Unknown')) + ' <b style="color:' + (unkPct > 30 ? '#e0a43b' : '#f7f0e2') + '">' + unkPct + '%</b></span>' +
      '</span>' +
      '<span style="display:inline-flex;flex-wrap:wrap;gap:6px;align-items:center">' +
        '<span title="tool-usage.log"><i style="display:inline-block;width:5px;height:5px;border-radius:50%;background:' + logDot(tel.toolUsage) + ';margin-right:3px"></i>tool:' + esc(fmtAgeShort(tel.toolUsage)) + '</span>' +
        '<span title="plumb-events.jsonl"><i style="display:inline-block;width:5px;height:5px;border-radius:50%;background:' + logDot(tel.plumbEvents) + ';margin-right:3px"></i>plumb:' + esc(fmtAgeShort(tel.plumbEvents)) + '</span>' +
        '<span title="guard-events.jsonl"><i style="display:inline-block;width:5px;height:5px;border-radius:50%;background:' + logDot(tel.guardEvents) + ';margin-right:3px"></i>guard:' + esc(fmtAgeShort(tel.guardEvents)) + '</span>' +
        '<button type="button" data-nav-tab="processes" style="background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.12);border-radius:4px;padding:1px 5px;color:#fbf3e0;cursor:pointer;font:inherit">' +
          esc(tr('v3.city.health.gates', 'Gates')) + ': ' + redCount + 'R/' + warnCount + 'Y' +
        '</button>' +
      '</span>' +
    '</div>';
  }

  function renderBottomHudHtml(state, ctx) {
    var sum = state.summary || {};
    var econ = (state.economy || {}).totals || sum;
    var engines = Array.isArray((state.economy || {}).byEngine) ? state.economy.byEngine : [];
    var forma = state.forma || {};
    var docs = state.docs || {};
    var donePct = pctOf(sum.doneCards || 0, sum.totalCards || 1);
    var residentsCount = arrLen(forma.nodes) + arrLen(forma.helpers) + arrLen(forma.roles);
    var toolsTotal = arrLen(forma.skills) + arrLen(forma.scripts) + arrLen(forma.guards) + arrLen(forma.connectors);

    var engGrid = engines.slice(0, 3).map(function (e) {
      var share = pctOf(e.tokens || 0, econ.tokensTotal || sum.totalTokens || 1);
      return '<div class="hud-mini">' +
        '<div class="hud-mini-top"><span class="hud-mini-name">' + esc(e.name || e.engine || 'engine') + '</span><span class="hud-mini-val">' + esc(fmtTok(e.tokens || 0)) + '</span></div>' +
        '<div class="hud-mini-bar"><i style="width:' + share + '%;background:#315939"></i></div>' +
      '</div>';
    }).join('');

    var monTabs = ['goals', 'economy', 'processes', 'resources', 'forma', 'kanban', 'prod', 'docs'];
    var monTabsHtml = monTabs.map(function (tId) {
      var act = uiState.monitorTab === tId;
      return '<button type="button" class="mon-tab' + (act ? ' active' : '') + '" data-montab="' + tId + '" role="tab" aria-selected="' + (act ? 'true' : 'false') + '">' +
        esc(tr('v3.city.mon.' + tId, tId)) +
      '</button>';
    }).join('');

    return '<div class="bottom-strip" aria-label="Bottom HUD console">' +
      '<section class="b-card" id="hud-left">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px">' +
          '<h3>' + esc(tr('v3.city.hud.spendTitle', 'Spend')) + '</h3>' +
        '</div>' +
        '<div class="hud-kpis">' +
          '<div class="hud-kpi"><span class="hud-kpi-lbl">' + esc(tr('v3.city.hud.time', 'Time')) + '</span><span class="hud-kpi-val">' + Number(econ.hoursTotal || sum.hoursTotal || 0).toFixed(1) + 'h</span><span class="hud-kpi-sub">' + fmtNum(econ.attemptsTotal || sum.totalAttempts || 0) + ' att.</span></div>' +
          '<div class="hud-kpi"><span class="hud-kpi-lbl">' + esc(tr('v3.city.hud.tokens', 'Tokens')) + '</span><span class="hud-kpi-val">' + esc(fmtTok(econ.tokensTotal || sum.totalTokens || 0)) + '</span><span class="hud-kpi-sub">' + Math.round(econ.cacheSharePct || sum.cacheSharePct || 0) + '% cache</span></div>' +
          '<div class="hud-kpi"><span class="hud-kpi-lbl">' + esc(tr('v3.city.hud.tariff', 'Tariff fact')) + '</span><span class="hud-kpi-val">' + esc(fmtUsd(econ.tariffUsdEst || sum.tariffUsdEst || 0)) + '</span><span class="hud-kpi-sub">stat only</span></div>' +
        '</div>' +
        '<div class="hud-subhead"><span>' + esc(tr('v3.city.hud.enginesSub', 'Engines')) + '</span><span class="mono">' + esc(fmtTok(econ.tokensTotal || sum.totalTokens || 0)) + '</span></div>' +
        '<div class="hud-mini-grid">' + engGrid + '</div>' +
      '</section>' +

      '<section class="hud-monitor" id="hud-monitor" aria-label="Tactical analytics monitor">' +
        '<div class="mon-tabs" role="tablist">' + monTabsHtml + '</div>' +
        '<div class="mon-screen">' + renderMonitorSvg(state) + '</div>' +
        renderTelemetryHealthStrip(state) +
      '</section>' +

      '<section class="b-card" id="hud-right">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px">' +
          '<h3>' + esc(tr('v3.city.hud.outputTitle', 'Output')) + '</h3>' +
          '<span class="badge">' + esc(tr('v3.city.hud.readyPct', '{pct}% done', { pct: donePct })) + '</span>' +
        '</div>' +
        '<div class="hud-kpis">' +
          '<div class="hud-kpi"><span class="hud-kpi-lbl">' + esc(tr('v3.city.hud.tasks', 'Tasks')) + '</span><span class="hud-kpi-val">' + fmtNum(sum.doneCards || 0) + '/' + fmtNum(sum.totalCards || 0) + '</span><span class="hud-kpi-sub">' + (sum.firstTryPct || 0) + '% 1st</span></div>' +
          '<div class="hud-kpi"><span class="hud-kpi-lbl">' + esc(tr('v3.city.hud.roles', 'Residents')) + '</span><span class="hud-kpi-val">' + fmtNum(residentsCount) + '</span><span class="hud-kpi-sub">' + fmtNum(arrLen(forma.roles)) + ' roles</span></div>' +
          '<div class="hud-kpi"><span class="hud-kpi-lbl">' + esc(tr('v3.city.hud.docs', 'Docs & Exp')) + '</span><span class="hud-kpi-val">' + fmtNum(docs.totalDocFiles || 0) + ' \u00b7 ' + fmtNum(docs.experienceFiles || 0) + '</span><span class="hud-kpi-sub">' + fmtNum(docs.coveragePct || 0) + '% cov</span></div>' +
        '</div>' +
        '<div class="hud-subhead"><span>' + esc(tr('v3.city.hud.toolsSub', 'Tools & guards')) + '</span><span class="mono">' + fmtNum(toolsTotal) + '</span></div>' +
        '<div class="hud-mini-grid">' +
          '<div class="hud-mini"><div class="hud-mini-top"><span class="hud-mini-name">' + esc(tr('v3.city.hud.skills', 'Skills')) + '</span><span class="hud-mini-val">' + fmtNum(arrLen(forma.skills)) + '</span></div><div class="hud-mini-bar"><i style="width:78%;background:#315939"></i></div></div>' +
          '<div class="hud-mini"><div class="hud-mini-top"><span class="hud-mini-name">' + esc(tr('v3.city.hud.scripts', 'Scripts')) + '</span><span class="hud-mini-val">' + fmtNum(arrLen(forma.scripts)) + '</span></div><div class="hud-mini-bar"><i style="width:86%;background:#9e5c24"></i></div></div>' +
          '<div class="hud-mini"><div class="hud-mini-top"><span class="hud-mini-name">' + esc(tr('v3.city.hud.guards', 'Guards')) + '</span><span class="hud-mini-val">' + fmtNum(arrLen(forma.guards)) + '</span></div><div class="hud-mini-bar"><i style="width:92%;background:#30485c"></i></div></div>' +
        '</div>' +
      '</section>' +
    '</div>';
  }

  function renderCity(container, state, ctx) {
    if (!container) return;
    var safeState = state || {};

    function redraw() {
      renderCity(container, safeState, ctx);
    }

    fetchCityStatus(redraw);

    renderCitySvgOverlay(safeState, redraw);

    container.innerHTML =
      renderPathRibbonHtml(safeState) +
      renderContextBarHtml(safeState) +
      renderSeasonCardsHtml(safeState) +
      renderBottomHudHtml(safeState, ctx);

    container.onclick = function (ev) {
      var target = ev.target;
      if (!target || !target.closest) return;

      var pathBtn = target.closest('[data-path-step]');
      if (pathBtn) {
        var clickedStep = pathBtn.getAttribute('data-path-step');
        if (clickedStep === 'streams' || clickedStep === 'production') {
          var defaultFilterKey = 'filter:' + (uiState.waveFilter || 'auto');
          if (clickedStep === uiState.activePath) {
            uiState.openDrawerKey = uiState.openDrawerKey ? null : defaultFilterKey;
          } else {
            uiState.activePath = clickedStep;
            uiState.openDrawerKey = defaultFilterKey;
          }
          redraw();
          return;
        }
        uiState.activePath = clickedStep;
        uiState.openDrawerKey = null;
        redraw();
        return;
      }

      var wfBtn = target.closest('[data-wave-filter]');
      if (wfBtn) {
        var nextFilter = wfBtn.getAttribute('data-wave-filter') || 'all';
        var filterDrawerKey = 'filter:' + nextFilter;
        uiState.waveFilter = nextFilter;
        uiState.openDrawerKey = uiState.openDrawerKey === filterDrawerKey ? null : filterDrawerKey;
        redraw();
        return;
      }

      var drawerBtn = target.closest('[data-drawer-key]');
      if (drawerBtn) {
        var key = drawerBtn.getAttribute('data-drawer-key');
        uiState.openDrawerKey = uiState.openDrawerKey === key ? null : key;
        redraw();
        return;
      }

      if (target.closest('[data-drawer-close]')) {
        uiState.openDrawerKey = null;
        redraw();
        return;
      }

      var seasonBtn = target.closest('[data-season-toggle]');
      if (seasonBtn) {
        var parts = seasonBtn.getAttribute('data-season-toggle').split(':');
        if (parts[0] === 'spring') uiState.springMetric = parts[1];
        if (parts[0] === 'summer') uiState.summerMetric = parts[1];
        if (parts[0] === 'autumn') uiState.autumnMetric = parts[1];
        if (parts[0] === 'winter') uiState.winterMetric = parts[1];
        redraw();
        return;
      }

      var monBtn = target.closest('[data-montab]');
      if (monBtn) {
        uiState.monitorTab = monBtn.getAttribute('data-montab');
        redraw();
        return;
      }

      var openCardEl = target.closest('[data-open-card]');
      if (openCardEl) {
        if (typeof ev.preventDefault === 'function') ev.preventDefault();
        var openCardId = openCardEl.getAttribute('data-open-card');
        if (openCardId && typeof root.FORMA_V3_OPEN_CARD_MODAL === 'function') {
          root.FORMA_V3_OPEN_CARD_MODAL(openCardId);
        }
        return;
      }

      var navEl = target.closest('[data-nav-tab]');
      if (navEl && ctx && typeof ctx.navigate === 'function') {
        ev.preventDefault();
        ctx.navigate(navEl.getAttribute('data-nav-tab'));
      }
    };

    container.onkeydown = function (ev) {
      if (!ev || (ev.key !== 'Enter' && ev.key !== ' ')) return;
      var target = ev.target;
      if (!target || !target.closest) return;
      var openCardEl = target.closest('[data-open-card]');
      if (openCardEl) {
        if (typeof ev.preventDefault === 'function') ev.preventDefault();
        var openCardId = openCardEl.getAttribute('data-open-card');
        if (openCardId && typeof root.FORMA_V3_OPEN_CARD_MODAL === 'function') {
          root.FORMA_V3_OPEN_CARD_MODAL(openCardId);
        }
      }
    };
  }

  if (root.FORMA_V3_TABS && typeof root.FORMA_V3_TABS.register === 'function') {
    root.FORMA_V3_TABS.register('city', renderCity);
  }
})(typeof window !== 'undefined' ? window : globalThis);
