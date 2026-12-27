// V3 Tabs: Economy (#view-economy) & Processes (#view-processes)
// Strictly ASCII (Prohibition 19), zero project traces (Prohibition 16), zero external CDNs.
// Tariff USD figures are API-equivalent factual statistics only, never a cap or budget (AGENTS.md sec. 3).
(function (root) {
  'use strict';

  var EP_EN = {
    "v3.ep.disclaimer.lead": "Factual spend telemetry",
    "v3.ep.disclaimer.snapshot": "snapshot",
    "v3.ep.disclaimer.body": "USD figures are API-tariff estimates strictly as factual statistics, NEVER a spending cap or budget (AGENTS.md sec. 3).",
    "v3.ep.disclaimer.slice": "slice",
    "v3.ep.slice.all": "Entire project",
    "v3.ep.slice.period": "Period {key}",
    "v3.ep.slice.node": "Node {name}",
    "v3.ep.slice.harness": "Engine {name}",
    "v3.ep.metric.tokens": "Tokens",
    "v3.ep.metric.usd": "Tariff fact ($)",
    "v3.ep.metric.cards": "Tasks",
    "v3.ep.metric.seconds": "Time",
    "v3.ep.unit.pcs": "pcs",
    "v3.ep.unit.att": "att.",
    "v3.ep.unit.hrs": "h",
    "v3.ep.unit.min": "m",
    "v3.ep.unit.sec": "s",
    "v3.ep.unit.bn": "B",
    "v3.ep.unit.cardsShort": "t.",
    "v3.ep.unit.withFact": "w/ data",
    "v3.ep.unit.avg": "avg",
    "v3.ep.unit.cycles": "cyc.",
    "v3.ep.class.subscription": "Subscription",
    "v3.ep.class.metered": "Metered",
    "v3.ep.class.free": "Free",
    "v3.ep.class.external": "External API",
    "v3.ep.class.unknown": "No plan",
    "v3.ep.wave.soloShort": "Standalone",
    "v3.ep.wave.soloHuman": "Standalone (outside waves)",
    "v3.ep.wave.human": "Wave {num} (W{num})",
    "v3.ep.node.coreGroup": "5 core nodes",
    "v3.ep.node.helperGroup": "5 helpers",
    "v3.ep.node.other": "Other",
    "v3.ep.role.node": "node",
    "v3.ep.role.runner": "runner",
    "v3.ep.noDataFilter": "No data for the selected filter",
    "v3.ep.noData": "No data",
    "v3.ep.none": "none",
    "v3.ep.noMatches": "No matching rows",
    "v3.ep.kpi.totalTokens": "Total tokens",
    "v3.ep.kpi.cache": "cache {pct}% (of cache-tracked)",
    "v3.ep.kpi.telemetryCov": "Telemetry coverage: {pct}% cards \u00b7 {calls} calls",
    "v3.ep.kpi.tariffFact": "Tariff fact (est.)",
    "v3.ep.kpi.notCap": "NOT a cap",
    "v3.ep.kpi.recordedLedger": "Recorded: {rec} \u00b7 ledger: {led}",
    "v3.ep.kpi.totalTasks": "Total tasks",
    "v3.ep.kpi.closedPct": "{pct}% done",
    "v3.ep.kpi.doneTelemetryTime": "Done: {done} \u00b7 w/ telemetry: {spent} \u00b7 time {dur}",
    "v3.ep.kpi.avgPerTask": "Avg per task",
    "v3.ep.kpi.perAttempt": "/att.",
    "v3.ep.kpi.avgPerTaskSub": "Fact: {usd} / task \u00b7 avg {tok} / attempt",
    "v3.ep.kpi.shortRoutes": "Production Run #7",
    "v3.ep.kpi.shortRoutesSub": "{short} of {total} cards \u00b7 token share: {pct}%",
    "v3.ep.kpi.peakWave": "Peak wave",
    "v3.ep.kpi.peakWaveSub": "{usd} \u00b7 {cards} cards \u00b7 {att} att.",
    "v3.ep.filter.region": "Economy filters",
    "v3.ep.filter.metric": "Metric",
    "v3.ep.filter.harness": "Engine",
    "v3.ep.filter.allHarnesses": "All engines",
    "v3.ep.filter.node": "Node",
    "v3.ep.filter.allNodes": "All 5+5 nodes",
    "v3.ep.filter.wave": "Wave",
    "v3.ep.filter.allWaves": "All waves",
    "v3.ep.filter.period": "Period",
    "v3.ep.filter.allPeriods": "All time",
    "v3.ep.filter.month": "Month {key}",
    "v3.ep.filter.week": "Week {key}",
    "v3.ep.filter.reset": "Reset",
    "v3.ep.drivers.title": "Where spend goes (drivers \u00b7 {metric})",
    "v3.ep.drivers.sub": "Click an engine, node, or wave to highlight that slice in KPIs and charts.",
    "v3.ep.drivers.badge": "6 slices \u00b7 {models} mod. / {providers} prov.",
    "v3.ep.drivers.byModel": "By models",
    "v3.ep.drivers.byHarness": "By engines / plans",
    "v3.ep.drivers.byHarnessSub": "discovered adapters",
    "v3.ep.drivers.byNode": "By 5+5 nodes",
    "v3.ep.drivers.byNodeSub": "5 core \u00b7 5 helpers",
    "v3.ep.drivers.byRole": "By top roles",
    "v3.ep.drivers.rolesCount": "{n} roles",
    "v3.ep.drivers.byWave": "By waves",
    "v3.ep.drivers.byWaveSub": "W1..WN",
    "v3.ep.drivers.byRouteLen": "By contour class",
    "v3.ep.contourClass.production_run": "Production Run #7",
    "v3.ep.contourClass.production_intent": "Solo / Goals Intent #9",
    "v3.ep.contourClass.gateway": "Gateways Plumb / Kit #8,#3",
    "v3.ep.contourClass.workshop": "Workshops #1,#2,#4,#5,#6,#10",
    "v3.ep.chart.trendTitle": "1. Spend trend ({mode})",
    "v3.ep.chart.trendModeWaves": "by waves",
    "v3.ep.chart.trendModeWeeks": "by weeks",
    "v3.ep.chart.trendModeMonths": "by months",
    "v3.ep.chart.trendSub": "Dashed line marks the mean across shown intervals.",
    "v3.ep.chart.trendWaves": "Waves",
    "v3.ep.chart.trendWeeks": "Weeks",
    "v3.ep.chart.trendMonths": "Months",
    "v3.ep.chart.trendAria": "Spend trend chart",
    "v3.ep.chart.cumTitle": "2. Cumulative spend",
    "v3.ep.chart.cumSubWeeks": "Running total by weeks \u00b7 factual statistics.",
    "v3.ep.chart.cumSubWaves": "Running total by waves \u00b7 factual statistics.",
    "v3.ep.chart.cumBadge": "total {val}",
    "v3.ep.chart.cumAria": "Cumulative spend chart",
    "v3.ep.chart.mpTitle": "3. Breakdown by engines and models",
    "v3.ep.chart.mpSub": "Share in selected metric ({metric}).",
    "v3.ep.chart.mpHarnesses": "Engines",
    "v3.ep.chart.mpModels": "Models",
    "v3.ep.chart.mpPlans": "Plans",
    "v3.ep.chart.mpCenterHarnesses": "by engines",
    "v3.ep.chart.mpCenterModels": "by models",
    "v3.ep.chart.mpCenterPlans": "by plans",
    "v3.ep.chart.unitTitle": "4. Cost per 1 task (highest to lowest)",
    "v3.ep.chart.unitSubUsd": "* Marks one-off tariff outliers.",
    "v3.ep.chart.unitSubOther": "Average spend per card with telemetry.",
    "v3.ep.chart.unitRoutes": "Contours",
    "v3.ep.chart.unitWaves": "Waves",
    "v3.ep.chart.unitWeeks": "Weeks",
    "v3.ep.chart.unitAria": "Cost per task descending",
    "v3.ep.chart.nodesTitle": "5. Spend by 5+5 nodes",
    "v3.ep.chart.nodesSub": "5 core nodes (Intent, Spec, Kit, Run, Core) \u00b7 5 helpers",
    "v3.ep.chart.nodesAria": "Spend by 5+5 nodes",
    "v3.ep.chart.rolesTitle": "5b. Spend by top-10 roles",
    "v3.ep.chart.rolesSub": "Green: runners \u00b7 terracotta: node roles",
    "v3.ep.chart.rolesAria": "Spend by top roles",
    "v3.ep.chart.paretoTitle": "6. Pareto top-10 highest-spend cards",
    "v3.ep.chart.paretoSub": "Top 10% cards ({count} pcs) account for {pct}% of total token spend.",
    "v3.ep.chart.paretoBadge": "retries: {retries} ({pct}% tok)",
    "v3.ep.chart.paretoAria": "Pareto top-10 cards",
    "v3.ep.tbl.title": "Details",
    "v3.ep.tbl.tabModels": "Models ({n})",
    "v3.ep.tbl.tabEngines": "Engines ({n})",
    "v3.ep.tbl.tabRoles": "Roles ({n})",
    "v3.ep.tbl.tabNodes": "Nodes ({n})",
    "v3.ep.tbl.tabTopCards": "Top cards ({n})",
    "v3.ep.tbl.searchPh": "Search table...",
    "v3.ep.tbl.searchAria": "Search in table",
    "v3.ep.col.model": "Model",
    "v3.ep.col.engine": "Engine",
    "v3.ep.col.provider": "Provider",
    "v3.ep.col.class": "Class",
    "v3.ep.col.calls": "Calls",
    "v3.ep.col.tokens": "Tokens",
    "v3.ep.col.cachePct": "Cache %",
    "v3.ep.col.tariffUsd": "Tariff ($)",
    "v3.ep.col.plan": "Plan / tier",
    "v3.ep.col.tasks": "Tasks",
    "v3.ep.col.attempts": "Attempts",
    "v3.ep.col.avgTime": "Avg time",
    "v3.ep.col.role": "Role",
    "v3.ep.col.type": "Type",
    "v3.ep.col.firstTryPct": "1st try %",
    "v3.ep.col.retries": "Retries",
    "v3.ep.col.avgPerTask": "Avg / task",
    "v3.ep.col.node": "Node",
    "v3.ep.col.group": "Group",
    "v3.ep.col.card": "Card",
    "v3.ep.col.title": "Title",
    "v3.ep.col.wave": "Wave",
    "v3.ep.col.route": "Contour",
    "v3.ep.col.attShort": "Att.",
    "v3.ep.col.retShort": "Ret.",
    "v3.ep.col.time": "Time",
    "v3.ep.tip.tokens": "Tokens: {val}",
    "v3.ep.tip.factUsd": "Fact ($): {val}",
    "v3.ep.tip.tasks": "Tasks: {val}",
    "v3.ep.tip.attempts": "Attempts: {val}",
    "v3.ep.tip.retries": "retries: {val}",
    "v3.ep.tip.cache": "Cache: {val}%",
    "v3.ep.tip.firstTry": "1st try: {val}%",
    "v3.ep.tip.calls": "Calls: {val}",
    "v3.ep.tip.provider": "Provider: {val}",
    "v3.ep.tip.plan": "Plan: {val}",
    "v3.ep.tip.avgTaskTok": "Avg / task (tok): {val}",
    "v3.ep.tip.avgTaskUsd": "Avg / task ($): {val}",
    "v3.ep.tip.outlier": " (tariff outlier)",
    "v3.ep.tip.cumTotal": "Cumulative ({label})",
    "v3.ep.tip.periodVal": "Period: {val}",
    "v3.ep.tip.avgDur": "Avg time: {val}",
    "v3.ep.tip.cardsTotal": "Total cards: {val}",
    "v3.ep.tip.done": "Done: {done}/{total}",
    "v3.ep.tip.activeBreakdown": "Active: {active} (backlog {b} / asgn {a} / run {r})",
    "v3.ep.tip.laneClass": "Group: {group} \u00b7 lane: {lane}",
    "v3.ep.board.1": "1. Analytics (Broker)",
    "v3.ep.board.2": "2. Structure (Archivist)",
    "v3.ep.board.3": "3. Protocol (Kit)",
    "v3.ep.board.4": "4. Resources (Describer)",
    "v3.ep.board.5": "5. Balance (Core)",
    "v3.ep.board.6": "6. Discussion (Spec)",
    "v3.ep.board.7": "7. Channels (Run)",
    "v3.ep.board.8": "8. Competencies (Plumb)",
    "v3.ep.board.9": "9. Results (Intent)",
    "v3.ep.board.10": "10. Template (Executor)",
    "v3.ep.lane.workshop": "workshop",
    "v3.ep.lane.gateway": "gateway",
    "v3.ep.lane.production": "prod.",
    "v3.ep.proc.pathAria": "Path synced with City",
    "v3.ep.proc.pathTitle": "Path ->",
    "v3.ep.proc.step.goals": "Goals",
    "v3.ep.proc.step.tasks": "Tasks",
    "v3.ep.proc.step.models": "Models",
    "v3.ep.proc.step.roles": "Roles",
    "v3.ep.proc.step.tools": "Tools",
    "v3.ep.proc.step.prod": "Prod.",
    "v3.ep.proc.step.routes": "Routes",
    "v3.ep.proc.step.resource": "Resource",
    "v3.ep.proc.step.result": "Result",
    "v3.ep.proc.step.yield": "Yield",
    "v3.ep.proc.activeBadge": "{n} act.",
    "v3.ep.proc.boardsBadge": "10 boards",
    "v3.ep.proc.kpi.total": "Total tasks",
    "v3.ep.proc.kpi.stagesSub": "Backlog: {b} \u00b7 asgn: {a} \u00b7 run: {r}",
    "v3.ep.proc.kpi.doneActive": "Done / Active",
    "v3.ep.proc.kpi.stages4": "4 stages",
    "v3.ep.proc.kpi.inWorkNow": "In progress now: {r} \u00b7 queued: {q}",
    "v3.ep.proc.kpi.waves": "Waves",
    "v3.ep.proc.kpi.allDone": "all done",
    "v3.ep.proc.kpi.wavesSub": "Closed: {closed} \u00b7 active: {active}",
    "v3.ep.proc.kpi.standalone": "Standalone tasks",
    "v3.ep.proc.kpi.outsideWaves": "outside waves",
    "v3.ep.proc.kpi.standaloneSub": "Done: {done} \u00b7 active: {active}",
    "v3.ep.proc.kpi.firstTry": "First-try pass",
    "v3.ep.proc.kpi.cityBadge": "City",
    "v3.ep.proc.kpi.firstTrySub": "By attempts (no retry): {pct}% ({ok}/{total})",
    "v3.ep.proc.kpi.avgAtt": "Avg attempts / task",
    "v3.ep.proc.kpi.budgetBadge": "budget {n}",
    "v3.ep.proc.kpi.avgAttSub": "Total attempts: {att} \u00b7 retries: {ret}",
    "v3.ep.proc.flowsAria": "Task flows and waves",
    "v3.ep.proc.flowsTitle": "Flows",
    "v3.ep.proc.stage.backlog": "backlog",
    "v3.ep.proc.stage.assigned": "assigned",
    "v3.ep.proc.stage.run": "in progress",
    "v3.ep.proc.stage.done": "done",
    "v3.ep.proc.filterAll": "All ({n})",
    "v3.ep.proc.filterActive": "Active ({n})",
    "v3.ep.proc.filterDone": "Closed ({n})",
    "v3.ep.proc.drawerAria": "Selected wave cards",
    "v3.ep.proc.drawerClose": "Collapse",
    "v3.ep.proc.slotsTitle": "Slots bar (green: done, amber: in progress, blue: assigned, gray: backlog)",
    "v3.ep.proc.shownFirst60": "Showing first 60 cards",
    "v3.ep.proc.shownSample": "Representative cards ({shown} of {total})",
    "v3.ep.proc.shownTotal": "Cards in group: {n}",
    "v3.ep.proc.noTasksStatus": "No cards with the selected status in this group.",
    "v3.ep.proc.chart1Title": "1. Stage funnel",
    "v3.ep.proc.chart1Sub": "Task flow from backlog to Done ({pct}% complete).",
    "v3.ep.proc.chart1Aria": "Task stage funnel",
    "v3.ep.proc.funnel.total": "Total tasks",
    "v3.ep.proc.funnel.totalTip": "Total cards on the board",
    "v3.ep.proc.funnel.done": "Done",
    "v3.ep.proc.funnel.doneTip": "Closed and accepted cards",
    "v3.ep.proc.funnel.run": "In Progress (Run)",
    "v3.ep.proc.funnel.runTip": "Cards currently in execution",
    "v3.ep.proc.funnel.asgn": "Assigned",
    "v3.ep.proc.funnel.asgnTip": "Assigned to a node/runner, awaiting start",
    "v3.ep.proc.funnel.backlog": "Backlog (Queue)",
    "v3.ep.proc.funnel.backlogTip": "Awaiting slicing or assignment",
    "v3.ep.proc.funnel.ofAll": "Cards: {count} ({pct}% of total)",
    "v3.ep.proc.chart2Title": "2. Output by waves and standalone",
    "v3.ep.proc.chart2Sub": "Click a bar to open that wave drawer above.",
    "v3.ep.proc.chart2Aria": "Output by waves",
    "v3.ep.proc.legendDone": "done",
    "v3.ep.proc.legendActive": "active",
    "v3.ep.proc.chart3Title": "3. Distribution by contours",
    "v3.ep.proc.chart3SubClasses": "4 contour classes (2+2+6)",
    "v3.ep.proc.chart3SubV2": "10 contours (boards.json)",
    "v3.ep.proc.chart3BtnClasses": "4 classes",
    "v3.ep.proc.chart3BtnV2": "10 contours",
    "v3.ep.proc.chart3Aria": "Distribution by contours",
    "v3.ep.proc.chart4Title": "4. First-try dynamics",
    "v3.ep.proc.chart4Sub": "Share of non-retry attempts by week vs City benchmark ({pct}%).",
    "v3.ep.proc.chart4Badge": "benchmark {pct}%",
    "v3.ep.proc.chart4Ref": "City benchmark {pct}%",
    "v3.ep.proc.chart4Aria": "First-try dynamics",
    "v3.ep.proc.rolesTitle": "Active roles (first-try slice)",
    "v3.ep.proc.rolesSub": "Top-12 profiles by task volume. Green dot = >= 75% first-try pass.",
    "v3.ep.proc.noRoles": "No role telemetry yet",
    "v3.ep.lowerBound": "lower-bound USD",
    "v3.ep.unknownShare": "unknown: {pct}%",
    "v3.ep.separationTitle": "Separation rule (no double-counting)",
    "v3.ep.separationDefault": "Card-level spend (tally/attempts) and per-call engine ledgers (calls.jsonl) are kept separate and never summed.",
    "v3.ep.goalsSpend.title": "7. Spend by product goals (#goal)",
    "v3.ep.goalsSpend.sub": "Aggregated factual tokens, lower-bound USD, and unknown card share per product goal.",
    "v3.ep.goalsSpend.empty": "No product goals with spend telemetry yet.",
    "v3.ep.retry.title": "8. Retry cost",
    "v3.ep.retry.sub": "Tokens and lower-bound USD spent on repeated attempts (returns).",
    "v3.ep.retry.estUsd": "Est. retry USD",
    "v3.ep.retry.tokens": "Retry tokens",
    "v3.ep.plumb.title": "9. Plumb routing & pass rate",
    "v3.ep.plumb.sub": "Role matching telemetry from plumb-events.jsonl (match vs miss).",
    "v3.ep.plumb.passRate": "Pass rate",
    "v3.ep.plumb.calls": "Total calls",
    "v3.ep.plumb.tokens": "Plumb tokens",
    "v3.ep.plumb.breakdown": "Match: {m} \u00b7 miss: {x} \u00b7 unlabelled: {u} \u00b7 errors: {e}",
    "v3.ep.covTrend.title": "10. Weekly token coverage trend",
    "v3.ep.covTrend.sub": "Share of attempts with known token telemetry per week (%).",
    "v3.ep.proc.gatesTitle": "Live Gates",
    "v3.ep.proc.gatesOk": "All green",
    "v3.ep.proc.gatesWarn": "Warnings active",
    "v3.ep.proc.gatesRed": "Red gate active",
    "v3.ep.proc.gatesRedCnt": "Red: {n}",
    "v3.ep.proc.gatesBlocks": "Blocks (24h): {n}",
    "v3.ep.proc.gatesWarns": "Warnings: {n}",
    "v3.ep.proc.nowTitle": "Now Running \u00b7 Current Wave",
    "v3.ep.proc.nowIdle": "No wave currently in progress; showing next incomplete wave.",
    "v3.ep.proc.nowNone": "All program waves are completed.",
    "v3.ep.proc.stage.review": "review",
    "v3.ep.proc.filterCurrent": "Current ({n})",
    "v3.ep.proc.filterIncomplete": "Incomplete ({n})",
    "v3.ep.proc.legacyProgram": "No goal / historical waves",
    "v3.ep.proc.waveNoGoal": "No goal",
    "v3.ep.proc.waveGoalPrefix": "Goal #{id}",
    "v3.ep.proc.openCardTitle": "Open card details",
    "v3.ep.mk.umbrellaGoal": "Umbrella #goal",
    "v3.ep.mk.unknown": "unknown",
    "v3.ep.mk.blocks": "blocks {n}",
    "v3.ep.mk.after": "after {n}",
    "v3.ep.mk.retriesTitle": "Retries: {n}",
    "v3.ep.proc.noProgramsFilter": "No waves match the selected filter."
  };

  var EP_RU = {
    "v3.ep.disclaimer.lead": "\u0424\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u0430\u044f \u0442\u0435\u043b\u0435\u043c\u0435\u0442\u0440\u0438\u044f \u0440\u0430\u0441\u0445\u043e\u0434\u0430",
    "v3.ep.disclaimer.snapshot": "\u0441\u0440\u0435\u0437",
    "v3.ep.disclaimer.body": "\u0441\u0443\u043c\u043c\u044b \u0432 $ \u0440\u0430\u0441\u0441\u0447\u0438\u0442\u0430\u043d\u044b \u043f\u043e \u043e\u0442\u043a\u0440\u044b\u0442\u044b\u043c \u0442\u0430\u0440\u0438\u0444\u0430\u043c \u0441\u0442\u0440\u043e\u0433\u043e \u043a\u0430\u043a \u0444\u0430\u043a\u0442-\u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043a\u0430, \u041d\u0415 \u043b\u0438\u043c\u0438\u0442 \u0438 \u041d\u0415 \u0431\u044e\u0434\u0436\u0435\u0442 (AGENTS.md \u00a73).",
    "v3.ep.disclaimer.slice": "\u0441\u0440\u0435\u0437",
    "v3.ep.slice.all": "\u0412\u0435\u0441\u044c \u043f\u0440\u043e\u0435\u043a\u0442",
    "v3.ep.slice.period": "\u041f\u0435\u0440\u0438\u043e\u0434 {key}",
    "v3.ep.slice.node": "\u0423\u0437\u0435\u043b {name}",
    "v3.ep.slice.harness": "\u0414\u0432\u0438\u0436\u043e\u043a {name}",
    "v3.ep.metric.tokens": "\u0422\u043e\u043a\u0435\u043d\u044b",
    "v3.ep.metric.usd": "\u0424\u0430\u043a\u0442 \u043f\u043e \u0442\u0430\u0440\u0438\u0444\u0430\u043c ($)",
    "v3.ep.metric.cards": "\u0417\u0430\u0434\u0430\u0447\u0438",
    "v3.ep.metric.seconds": "\u0412\u0440\u0435\u043c\u044f",
    "v3.ep.unit.pcs": "\u0448\u0442.",
    "v3.ep.unit.att": "\u043f.",
    "v3.ep.unit.hrs": "\u0447",
    "v3.ep.unit.min": "\u043c\u0438\u043d",
    "v3.ep.unit.sec": "\u0441",
    "v3.ep.unit.bn": "\u043c\u043b\u0440\u0434",
    "v3.ep.unit.cardsShort": "\u0437.",
    "v3.ep.unit.withFact": "\u0441 \u0444.",
    "v3.ep.unit.avg": "\u0441\u0440.",
    "v3.ep.unit.cycles": "\u0446.",
    "v3.ep.class.subscription": "\u041f\u043e\u0434\u043f\u0438\u0441\u043a\u0430",
    "v3.ep.class.metered": "\u041f\u043e \u0442\u043e\u043a\u0435\u043d\u0430\u043c",
    "v3.ep.class.free": "Free",
    "v3.ep.class.external": "\u0412\u043d\u0435\u0448\u043d\u0438\u0439 API",
    "v3.ep.class.unknown": "\u0411\u0435\u0437 \u043f\u043b\u0430\u043d\u0430",
    "v3.ep.wave.soloShort": "\u041e\u0434\u0438\u043d\u043e\u0447\u043d\u044b\u0435",
    "v3.ep.wave.soloHuman": "\u041e\u0434\u0438\u043d\u043e\u0447\u043d\u044b\u0435 (\u0432\u043d\u0435 \u0432\u043e\u043b\u043d)",
    "v3.ep.wave.human": "\u0412\u043e\u043b\u043d\u0430 {num} (W{num})",
    "v3.ep.node.coreGroup": "5 \u0443\u0437\u043b\u043e\u0432",
    "v3.ep.node.helperGroup": "5 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432",
    "v3.ep.node.other": "\u041f\u0440\u043e\u0447\u0435\u0435",
    "v3.ep.role.node": "\u0443\u0437\u0435\u043b",
    "v3.ep.role.runner": "\u0440\u0430\u043d\u043d\u0435\u0440",
    "v3.ep.noDataFilter": "\u041d\u0435\u0442 \u0434\u0430\u043d\u043d\u044b\u0445 \u0434\u043b\u044f \u0432\u044b\u0431\u0440\u0430\u043d\u043d\u043e\u0433\u043e \u0444\u0438\u043b\u044c\u0442\u0440\u0430",
    "v3.ep.noData": "\u041d\u0435\u0442 \u0434\u0430\u043d\u043d\u044b\u0445",
    "v3.ep.none": "\u043d\u0435\u0442",
    "v3.ep.noMatches": "\u0421\u043e\u0432\u043f\u0430\u0434\u0435\u043d\u0438\u0439 \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u043e",
    "v3.ep.kpi.totalTokens": "\u0412\u0441\u0435\u0433\u043e \u0442\u043e\u043a\u0435\u043d\u043e\u0432",
    "v3.ep.kpi.cache": "\u043a\u0435\u0448 {pct}%",
    "v3.ep.kpi.telemetryCov": "\u041f\u043e\u043a\u0440\u044b\u0442\u0438\u0435 \u0442\u0435\u043b\u0435\u043c\u0435\u0442\u0440\u0438\u0438: {pct}% \u043a\u0430\u0440\u0442. \u00b7 {calls} \u0432\u044b\u0437.",
    "v3.ep.kpi.tariffFact": "\u0424\u0430\u043a\u0442 \u043f\u043e \u0442\u0430\u0440\u0438\u0444\u0430\u043c",
    "v3.ep.kpi.notCap": "\u041d\u0415 \u043b\u0438\u043c\u0438\u0442",
    "v3.ep.kpi.recordedLedger": "\u0417\u0430\u043f\u0438\u0441\u0430\u043d\u043e: {rec} \u00b7 ledger: {led}",
    "v3.ep.kpi.totalTasks": "\u0412\u0441\u0435\u0433\u043e \u0437\u0430\u0434\u0430\u0447",
    "v3.ep.kpi.closedPct": "{pct}% \u0437\u0430\u043a\u0440.",
    "v3.ep.kpi.doneTelemetryTime": "\u0413\u043e\u0442\u043e\u0432\u043e: {done} \u00b7 \u0441 \u0442\u0435\u043b\u0435\u043c\u0435\u0442\u0440\u0438\u0435\u0439: {spent} \u00b7 \u0432\u0440\u0435\u043c\u044f {dur}",
    "v3.ep.kpi.avgPerTask": "\u0421\u0440\u0435\u0434\u043d\u0435\u0435 \u043d\u0430 \u0437\u0430\u0434\u0430\u0447\u0443",
    "v3.ep.kpi.perAttempt": "/\u043f.",
    "v3.ep.kpi.avgPerTaskSub": "\u0424\u0430\u043a\u0442: {usd} / \u0437\u0430\u0434. \u00b7 \u0441\u0440. {tok} / \u043f\u043e\u043f\u044b\u0442\u043a\u0443",
    "v3.ep.kpi.shortRoutes": "\u041f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u043e Run #7",
    "v3.ep.kpi.shortRoutesSub": "{short} \u0438\u0437 {total} \u043a\u0430\u0440\u0442. \u00b7 \u0434\u043e\u043b\u044f \u0442\u043e\u043a\u0435\u043d\u043e\u0432: {pct}%",
    "v3.ep.kpi.peakWave": "\u041f\u0438\u043a\u043e\u0432\u0430\u044f \u0432\u043e\u043b\u043d\u0430",
    "v3.ep.kpi.peakWaveSub": "{usd} \u00b7 {cards} \u043a\u0430\u0440\u0442. \u00b7 {att} \u043f\u043e\u043f.",
    "v3.ep.filter.region": "\u0424\u0438\u043b\u044c\u0442\u0440\u044b \u044d\u043a\u043e\u043d\u043e\u043c\u0438\u043a\u0438",
    "v3.ep.filter.metric": "\u041c\u0435\u0442\u0440\u0438\u043a\u0430",
    "v3.ep.filter.harness": "\u0414\u0432\u0438\u0436\u043e\u043a",
    "v3.ep.filter.allHarnesses": "\u0412\u0441\u0435 \u0434\u0432\u0438\u0436\u043a\u0438",
    "v3.ep.filter.node": "\u0423\u0437\u0435\u043b",
    "v3.ep.filter.allNodes": "\u0412\u0441\u0435 5+5 \u0443\u0437\u043b\u043e\u0432",
    "v3.ep.filter.wave": "\u0412\u043e\u043b\u043d\u0430",
    "v3.ep.filter.allWaves": "\u0412\u0441\u0435 \u0432\u043e\u043b\u043d\u044b",
    "v3.ep.filter.period": "\u041f\u0435\u0440\u0438\u043e\u0434",
    "v3.ep.filter.allPeriods": "\u0412\u0435\u0441\u044c \u043f\u0435\u0440\u0438\u043e\u0434",
    "v3.ep.filter.month": "\u041c\u0435\u0441\u044f\u0446 {key}",
    "v3.ep.filter.week": "\u041d\u0435\u0434. {key}",
    "v3.ep.filter.reset": "\u0421\u0431\u0440\u043e\u0441\u0438\u0442\u044c",
    "v3.ep.drivers.title": "\u041d\u0430 \u0447\u0442\u043e \u0443\u0445\u043e\u0434\u0438\u0442 \u0440\u0430\u0441\u0445\u043e\u0434 (\u0434\u0440\u0430\u0439\u0432\u0435\u0440\u044b \u00b7 {metric})",
    "v3.ep.drivers.sub": "\u041a\u043b\u0438\u043a \u043f\u043e \u0434\u0432\u0438\u0436\u043a\u0443, \u0443\u0437\u043b\u0443 \u0438\u043b\u0438 \u0432\u043e\u043b\u043d\u0435 \u043f\u043e\u0434\u0441\u0432\u0435\u0447\u0438\u0432\u0430\u0435\u0442 \u0441\u043e\u043e\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0443\u044e\u0449\u0438\u0439 \u0441\u0440\u0435\u0437 \u0432 KPI \u0438 \u0433\u0440\u0430\u0444\u0438\u043a\u0430\u0445.",
    "v3.ep.drivers.badge": "6 \u0441\u0440\u0435\u0437\u043e\u0432 \u00b7 {models} \u043c\u043e\u0434. / {providers} \u043f\u0440\u043e\u0432.",
    "v3.ep.drivers.byModel": "\u041f\u043e \u043c\u043e\u0434\u0435\u043b\u044f\u043c",
    "v3.ep.drivers.byHarness": "\u041f\u043e \u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430\u043c / \u0434\u0432\u0438\u0436\u043a\u0430\u043c",
    "v3.ep.drivers.byHarnessSub": "\u043f\u043e\u0434\u043a\u043b\u044e\u0447\u0451\u043d\u043d\u044b\u0435 \u0430\u0434\u0430\u043f\u0442\u0435\u0440\u044b",
    "v3.ep.drivers.byNode": "\u041f\u043e 5+5 \u0443\u0437\u043b\u0430\u043c",
    "v3.ep.drivers.byNodeSub": "5 \u0443\u0437\u043b. \u00b7 5 \u043f\u043e\u043c.",
    "v3.ep.drivers.byRole": "\u041f\u043e \u0442\u043e\u043f-\u0440\u043e\u043b\u044f\u043c",
    "v3.ep.drivers.rolesCount": "{n} \u0440\u043e\u043b\u0435\u0439",
    "v3.ep.drivers.byWave": "\u041f\u043e \u0432\u043e\u043b\u043d\u0430\u043c",
    "v3.ep.drivers.byWaveSub": "W1..WN",
    "v3.ep.drivers.byRouteLen": "\u041f\u043e \u043a\u043b\u0430\u0441\u0441\u0430\u043c \u043a\u043e\u043d\u0442\u0443\u0440\u043e\u0432",
    "v3.ep.contourClass.production_run": "\u041f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u043e Run #7",
    "v3.ep.contourClass.production_intent": "\u0421\u043e\u043b\u043e/\u0426\u0435\u043b\u0438 Intent #9",
    "v3.ep.contourClass.gateway": "\u0428\u043b\u044e\u0437\u044b Plumb/Kit #8,#3",
    "v3.ep.contourClass.workshop": "\u0426\u0435\u0445\u0438 #1,#2,#4,#5,#6,#10",
    "v3.ep.chart.trendTitle": "1. \u0422\u0440\u0435\u043d\u0434 \u0440\u0430\u0441\u0445\u043e\u0434\u0430 ({mode})",
    "v3.ep.chart.trendModeWaves": "\u043f\u043e \u0432\u043e\u043b\u043d\u0430\u043c",
    "v3.ep.chart.trendModeWeeks": "\u043f\u043e \u043d\u0435\u0434\u0435\u043b\u044f\u043c",
    "v3.ep.chart.trendModeMonths": "\u043f\u043e \u043c\u0435\u0441\u044f\u0446\u0430\u043c",
    "v3.ep.chart.trendSub": "\u041f\u0443\u043d\u043a\u0442\u0438\u0440 \u2014 \u0441\u0440\u0435\u0434\u043d\u0435\u0435 \u0437\u043d\u0430\u0447\u0435\u043d\u0438\u0435 \u043f\u043e \u043f\u043e\u043a\u0430\u0437\u0430\u043d\u043d\u044b\u043c \u0438\u043d\u0442\u0435\u0440\u0432\u0430\u043b\u0430\u043c.",
    "v3.ep.chart.trendWaves": "\u0412\u043e\u043b\u043d\u044b",
    "v3.ep.chart.trendWeeks": "\u041d\u0435\u0434\u0435\u043b\u0438",
    "v3.ep.chart.trendMonths": "\u041c\u0435\u0441\u044f\u0446\u044b",
    "v3.ep.chart.trendAria": "\u0422\u0440\u0435\u043d\u0434 \u0440\u0430\u0441\u0445\u043e\u0434\u0430",
    "v3.ep.chart.cumTitle": "2. \u041d\u0430\u043a\u043e\u043f\u043b\u0435\u043d\u043d\u044b\u0439 \u0440\u0430\u0441\u0445\u043e\u0434 (\u043a\u0443\u043c\u0443\u043b\u044f\u0442\u0438\u0432)",
    "v3.ep.chart.cumSubWeeks": "\u0421\u0443\u043c\u043c\u0430\u0440\u043d\u0430\u044f \u043a\u0440\u0438\u0432\u0430\u044f \u043f\u043e \u043d\u0435\u0434\u0435\u043b\u044f\u043c \u00b7 \u0444\u0430\u043a\u0442-\u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043a\u0430.",
    "v3.ep.chart.cumSubWaves": "\u0421\u0443\u043c\u043c\u0430\u0440\u043d\u0430\u044f \u043a\u0440\u0438\u0432\u0430\u044f \u043f\u043e \u0432\u043e\u043b\u043d\u0430\u043c \u00b7 \u0444\u0430\u043a\u0442-\u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043a\u0430.",
    "v3.ep.chart.cumBadge": "\u0438\u0442\u043e\u0433\u043e {val}",
    "v3.ep.chart.cumAria": "\u041d\u0430\u043a\u043e\u043f\u043b\u0435\u043d\u043d\u044b\u0439 \u0440\u0430\u0441\u0445\u043e\u0434",
    "v3.ep.chart.mpTitle": "3. \u0420\u0430\u0437\u0431\u0438\u0432\u043a\u0430 \u043f\u043e \u0434\u0432\u0438\u0436\u043a\u0430\u043c \u0438 \u043c\u043e\u0434\u0435\u043b\u044f\u043c",
    "v3.ep.chart.mpSub": "\u0414\u043e\u043b\u044f \u0432 \u0432\u044b\u0431\u0440\u0430\u043d\u043d\u043e\u0439 \u043c\u0435\u0442\u0440\u0438\u043a\u0435 ({metric}).",
    "v3.ep.chart.mpHarnesses": "\u0414\u0432\u0438\u0436\u043a\u0438",
    "v3.ep.chart.mpModels": "\u041c\u043e\u0434\u0435\u043b\u0438",
    "v3.ep.chart.mpPlans": "\u041f\u043b\u0430\u043d\u044b",
    "v3.ep.chart.mpCenterHarnesses": "\u043f\u043e \u0434\u0432\u0438\u0436\u043a\u0430\u043c",
    "v3.ep.chart.mpCenterModels": "\u043f\u043e \u043c\u043e\u0434\u0435\u043b\u044f\u043c",
    "v3.ep.chart.mpCenterPlans": "\u043f\u043e \u043f\u043b\u0430\u043d\u0430\u043c",
    "v3.ep.chart.unitTitle": "5. \u0421\u0442\u043e\u0438\u043c\u043e\u0441\u0442\u044c 1 \u0437\u0430\u0434\u0430\u0447\u0438 (\u043e\u0442 \u0434\u043e\u0440\u043e\u0433\u0438\u0445 \u043a \u0434\u0435\u0448\u0451\u0432\u044b\u043c)",
    "v3.ep.chart.unitSubUsd": "* \u041f\u043e\u043c\u0435\u0447\u0435\u043d\u044b \u0440\u0430\u0437\u043e\u0432\u044b\u0435 \u0442\u0430\u0440\u0438\u0444\u043d\u044b\u0435 \u0432\u044b\u0431\u0440\u043e\u0441\u044b.",
    "v3.ep.chart.unitSubOther": "\u0421\u0440\u0435\u0434\u043d\u0438\u0439 \u0440\u0430\u0441\u0445\u043e\u0434 \u043d\u0430 1 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0443 \u0441 \u0442\u0435\u043b\u0435\u043c\u0435\u0442\u0440\u0438\u0435\u0439.",
    "v3.ep.chart.unitRoutes": "\u041a\u043e\u043d\u0442\u0443\u0440\u044b",
    "v3.ep.chart.unitWaves": "\u0412\u043e\u043b\u043d\u044b",
    "v3.ep.chart.unitWeeks": "\u041d\u0435\u0434\u0435\u043b\u0438",
    "v3.ep.chart.unitAria": "\u0421\u0442\u043e\u0438\u043c\u043e\u0441\u0442\u044c 1 \u0437\u0430\u0434\u0430\u0447\u0438 \u043f\u043e \u0443\u0431\u044b\u0432\u0430\u043d\u0438\u044e",
    "v3.ep.chart.nodesTitle": "4. \u0420\u0430\u0441\u0445\u043e\u0434 \u043f\u043e 5+5 \u0443\u0437\u043b\u0430\u043c",
    "v3.ep.chart.nodesSub": "5 \u0433\u043b\u0430\u0432\u043d\u044b\u0445 \u0443\u0437\u043b\u043e\u0432 (Intent, Spec, Kit, Run, Core) \u00b7 5 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432",
    "v3.ep.chart.nodesAria": "\u0420\u0430\u0441\u0445\u043e\u0434 \u043f\u043e 5+5 \u0443\u0437\u043b\u0430\u043c",
    "v3.ep.chart.rolesTitle": "4b. \u0420\u0430\u0441\u0445\u043e\u0434 \u043f\u043e \u0442\u043e\u043f-10 \u0440\u043e\u043b\u044f\u043c",
    "v3.ep.chart.rolesSub": "\u0417\u0435\u043b\u0451\u043d\u044b\u0439 \u2014 \u0440\u0430\u043d\u043d\u0435\u0440\u044b \u00b7 \u0442\u0435\u0440\u0440\u0430\u043a\u043e\u0442\u0430 \u2014 \u0440\u043e\u043b\u0438 \u0443\u0437\u043b\u043e\u0432",
    "v3.ep.chart.rolesAria": "\u0420\u0430\u0441\u0445\u043e\u0434 \u043f\u043e \u0442\u043e\u043f-\u0440\u043e\u043b\u044f\u043c",
    "v3.ep.chart.paretoTitle": "6. \u041f\u0430\u0440\u0435\u0442\u043e \u0442\u043e\u043f-10 \u0441\u0430\u043c\u044b\u0445 \u0437\u0430\u0442\u0440\u0430\u0442\u043d\u044b\u0445 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a",
    "v3.ep.chart.paretoSub": "\u0422\u043e\u043f-10% \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a ({count} \u0448\u0442.) \u0444\u043e\u0440\u043c\u0438\u0440\u0443\u044e\u0442 {pct}% \u0432\u0441\u0435\u0433\u043e \u0440\u0430\u0441\u0445\u043e\u0434\u0430 \u0442\u043e\u043a\u0435\u043d\u043e\u0432.",
    "v3.ep.chart.paretoBadge": "\u0432\u043e\u0437\u0432\u0440\u0430\u0442\u044b: {retries} ({pct}% \u0442\u043a\u043d)",
    "v3.ep.chart.paretoAria": "\u0422\u043e\u043f-10 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a \u041f\u0430\u0440\u0435\u0442\u043e",
    "v3.ep.tbl.title": "\u0414\u0435\u0442\u0430\u043b\u0438\u0437\u0430\u0446\u0438\u044f",
    "v3.ep.tbl.tabModels": "\u041c\u043e\u0434\u0435\u043b\u0438 ({n})",
    "v3.ep.tbl.tabEngines": "\u0414\u0432\u0438\u0436\u043a\u0438 ({n})",
    "v3.ep.tbl.tabRoles": "\u0420\u043e\u043b\u0438 ({n})",
    "v3.ep.tbl.tabNodes": "\u0423\u0437\u043b\u044b ({n})",
    "v3.ep.tbl.tabTopCards": "\u0422\u043e\u043f-\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438 ({n})",
    "v3.ep.tbl.searchPh": "\u041f\u043e\u0438\u0441\u043a \u043f\u043e \u0442\u0430\u0431\u043b\u0438\u0446\u0435...",
    "v3.ep.tbl.searchAria": "\u041f\u043e\u0438\u0441\u043a \u0432 \u0442\u0430\u0431\u043b\u0438\u0446\u0435",
    "v3.ep.col.model": "\u041c\u043e\u0434\u0435\u043b\u044c",
    "v3.ep.col.engine": "\u0414\u0432\u0438\u0436\u043e\u043a",
    "v3.ep.col.provider": "\u041f\u0440\u043e\u0432\u0430\u0439\u0434\u0435\u0440",
    "v3.ep.col.class": "\u041a\u043b\u0430\u0441\u0441",
    "v3.ep.col.calls": "\u0412\u044b\u0437\u043e\u0432\u043e\u0432",
    "v3.ep.col.tokens": "\u0422\u043e\u043a\u0435\u043d\u044b",
    "v3.ep.col.cachePct": "\u041a\u0435\u0448 %",
    "v3.ep.col.tariffUsd": "\u0422\u0430\u0440\u0438\u0444 ($)",
    "v3.ep.col.plan": "\u041f\u043e\u0434\u043f\u0438\u0441\u043a\u0430 / \u043f\u043b\u0430\u043d",
    "v3.ep.col.tasks": "\u0417\u0430\u0434\u0430\u0447",
    "v3.ep.col.attempts": "\u041f\u043e\u043f\u044b\u0442\u043e\u043a",
    "v3.ep.col.avgTime": "\u0421\u0440. \u0432\u0440\u0435\u043c\u044f",
    "v3.ep.col.role": "\u0420\u043e\u043b\u044c",
    "v3.ep.col.type": "\u0422\u0438\u043f",
    "v3.ep.col.firstTryPct": "1-\u044f \u043f\u043e\u043f. %",
    "v3.ep.col.retries": "\u0412\u043e\u0437\u0432\u0440.",
    "v3.ep.col.avgPerTask": "\u0421\u0440. / \u0437\u0430\u0434.",
    "v3.ep.col.node": "\u0423\u0437\u0435\u043b",
    "v3.ep.col.group": "\u0413\u0440\u0443\u043f\u043f\u0430",
    "v3.ep.col.card": "\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0430",
    "v3.ep.col.title": "\u041d\u0430\u0437\u0432\u0430\u043d\u0438\u0435",
    "v3.ep.col.wave": "\u0412\u043e\u043b\u043d\u0430",
    "v3.ep.col.route": "\u041a\u043e\u043d\u0442\u0443\u0440",
    "v3.ep.col.attShort": "\u041f\u043e\u043f.",
    "v3.ep.col.retShort": "\u0412\u043e\u0437\u0432\u0440.",
    "v3.ep.col.time": "\u0412\u0440\u0435\u043c\u044f",
    "v3.ep.tip.tokens": "\u0422\u043e\u043a\u0435\u043d\u044b: {val}",
    "v3.ep.tip.factUsd": "\u0424\u0430\u043a\u0442 ($): {val}",
    "v3.ep.tip.tasks": "\u0417\u0430\u0434\u0430\u0447: {val}",
    "v3.ep.tip.attempts": "\u041f\u043e\u043f\u044b\u0442\u043e\u043a: {val}",
    "v3.ep.tip.retries": "\u0432\u043e\u0437\u0432\u0440.: {val}",
    "v3.ep.tip.cache": "\u041a\u0435\u0448: {val}%",
    "v3.ep.tip.firstTry": "1-\u044f \u043f\u043e\u043f\u044b\u0442\u043a\u0430: {val}%",
    "v3.ep.tip.calls": "\u0412\u044b\u0437\u043e\u0432\u043e\u0432: {val}",
    "v3.ep.tip.provider": "\u041f\u0440\u043e\u0432\u0430\u0439\u0434\u0435\u0440: {val}",
    "v3.ep.tip.plan": "\u041f\u043b\u0430\u043d: {val}",
    "v3.ep.tip.avgTaskTok": "\u0421\u0440. \u043d\u0430 \u0437\u0430\u0434\u0430\u0447\u0443 (\u0442\u043e\u043a.): {val}",
    "v3.ep.tip.avgTaskUsd": "\u0421\u0440. \u043d\u0430 \u0437\u0430\u0434\u0430\u0447\u0443 ($): {val}",
    "v3.ep.tip.outlier": " (\u0440\u0430\u0437\u043e\u0432\u044b\u0439 \u0432\u044b\u0431\u0440\u043e\u0441 \u0442\u0430\u0440\u0438\u0444\u0430)",
    "v3.ep.tip.cumTotal": "\u041d\u0430\u043a\u043e\u043f\u043b\u0435\u043d\u043d\u044b\u0439 \u0438\u0442\u043e\u0433 ({label})",
    "v3.ep.tip.periodVal": "\u0417\u0430 \u043f\u0435\u0440\u0438\u043e\u0434: {val}",
    "v3.ep.tip.avgDur": "\u0421\u0440. \u0432\u0440\u0435\u043c\u044f: {val}",
    "v3.ep.tip.cardsTotal": "\u041a\u0430\u0440\u0442\u043e\u0447\u0435\u043a \u0432\u0441\u0435\u0433\u043e: {val}",
    "v3.ep.tip.done": "\u0413\u043e\u0442\u043e\u0432\u043e: {done}/{total}",
    "v3.ep.tip.activeBreakdown": "\u0410\u043a\u0442\u0438\u0432\u043d\u044b\u0445: {active} (\u0431\u044d\u043a {b} / \u043d\u0430\u0437\u043d {a} / \u0432 \u0440\u0430\u0431 {r})",
    "v3.ep.tip.laneClass": "\u041a\u043b\u0430\u0441\u0441: {group} \u00b7 \u0442\u0438\u043f: {lane}",
    "v3.ep.board.1": "1. \u0410\u043d\u0430\u043b\u0438\u0442\u0438\u043a\u0430 (Broker)",
    "v3.ep.board.2": "2. \u0421\u0442\u0440\u0443\u043a\u0442\u0443\u0440\u0430 (Archivist)",
    "v3.ep.board.3": "3. \u041f\u0440\u043e\u0442\u043e\u043a\u043e\u043b (Kit)",
    "v3.ep.board.4": "4. \u0420\u0435\u0441\u0443\u0440\u0441\u044b (Describer)",
    "v3.ep.board.5": "5. \u0411\u0430\u043b\u0430\u043d\u0441 (Core)",
    "v3.ep.board.6": "6. \u0420\u0430\u0437\u0431\u043e\u0440 \u0434\u0435\u043b (Spec)",
    "v3.ep.board.7": "7. \u041a\u0430\u043d\u0430\u043b\u044b (Run)",
    "v3.ep.board.8": "8. \u041a\u043e\u043c\u043f\u0435\u0442\u0435\u043d\u0446\u0438\u0438 (Plumb)",
    "v3.ep.board.9": "9. \u0414\u043e\u0441\u0442\u0438\u0436\u0435\u043d\u0438\u0435 (Intent)",
    "v3.ep.board.10": "10. \u0428\u0430\u0431\u043b\u043e\u043d (Executor)",
    "v3.ep.lane.workshop": "\u0446\u0435\u0445",
    "v3.ep.lane.gateway": "\u0448\u043b\u044e\u0437",
    "v3.ep.lane.production": "\u043f\u0440\u043e\u0438\u0437\u0432.",
    "v3.ep.proc.pathAria": "\u041f\u0443\u0442\u044c \u2014 \u0441\u043e\u0433\u043b\u0430\u0441\u043e\u0432\u0430\u043d\u0438\u0435 \u0441 \u0413\u043e\u0440\u043e\u0434\u043e\u043c",
    "v3.ep.proc.pathTitle": "\u041f\u0443\u0442\u044c ->",
    "v3.ep.proc.step.goals": "\u0426\u0435\u043b\u0438",
    "v3.ep.proc.step.tasks": "\u0417\u0430\u0434\u0430\u0447\u0438",
    "v3.ep.proc.step.models": "\u041c\u043e\u0434\u0435\u043b\u0438",
    "v3.ep.proc.step.roles": "\u0420\u043e\u043b\u0438",
    "v3.ep.proc.step.tools": "\u0418\u043d\u0441\u0442\u0440\u0443\u043c.",
    "v3.ep.proc.step.prod": "\u041f\u0440\u043e\u0438\u0437\u0432.",
    "v3.ep.proc.step.routes": "\u041c\u0430\u0440\u0448\u0440\u0443\u0442\u044b",
    "v3.ep.proc.step.resource": "\u0420\u0435\u0441\u0443\u0440\u0441",
    "v3.ep.proc.step.result": "\u0420\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442",
    "v3.ep.proc.step.yield": "\u041f\u0440\u0438\u0431\u044b\u0442\u043e\u043a",
    "v3.ep.proc.activeBadge": "{n} \u0430\u043a\u0442.",
    "v3.ep.proc.boardsBadge": "10 \u0446\u0435\u0445.",
    "v3.ep.proc.kpi.total": "\u0412\u0441\u0435\u0433\u043e \u0437\u0430\u0434\u0430\u0447",
    "v3.ep.proc.kpi.stagesSub": "\u0411\u044d\u043a\u043b\u043e\u0433: {b} \u00b7 \u043d\u0430\u0437\u043d.: {a} \u00b7 \u0432 \u0440\u0430\u0431.: {r}",
    "v3.ep.proc.kpi.doneActive": "\u0417\u0430\u043a\u0440\u044b\u0442\u043e / \u0410\u043a\u0442\u0438\u0432\u043d\u044b\u0445",
    "v3.ep.proc.kpi.stages4": "4 \u044d\u0442\u0430\u043f\u0430",
    "v3.ep.proc.kpi.inWorkNow": "\u0412 \u0440\u0430\u0431\u043e\u0442\u0435 \u0441\u0435\u0439\u0447\u0430\u0441: {r} \u00b7 \u0436\u0434\u0443\u0442 \u0441\u0442\u0430\u0440\u0442\u0430: {q}",
    "v3.ep.proc.kpi.waves": "\u0412\u043e\u043b\u043d\u044b",
    "v3.ep.proc.kpi.allDone": "\u0432\u0441\u0435 \u0433\u043e\u0442\u043e\u0432\u044b",
    "v3.ep.proc.kpi.wavesSub": "\u0417\u0430\u043a\u0440\u044b\u0442\u044b\u0435: {closed} \u00b7 \u0430\u043a\u0442\u0438\u0432\u043d\u044b\u0435: {active}",
    "v3.ep.proc.kpi.standalone": "\u041e\u0434\u0438\u043d\u043e\u0447\u043d\u044b\u0435 \u0437\u0430\u0434\u0430\u0447\u0438",
    "v3.ep.proc.kpi.outsideWaves": "\u0432\u043d\u0435 \u0432\u043e\u043b\u043d",
    "v3.ep.proc.kpi.standaloneSub": "\u0417\u0430\u043a\u0440\u044b\u0442\u043e: {done} \u00b7 \u0430\u043a\u0442\u0438\u0432\u043d\u044b\u0445: {active}",
    "v3.ep.proc.kpi.firstTry": "\u0421 1-\u0439 \u043f\u043e\u043f\u044b\u0442\u043a\u0438",
    "v3.ep.proc.kpi.cityBadge": "\u0413\u043e\u0440\u043e\u0434",
    "v3.ep.proc.kpi.firstTrySub": "\u041f\u043e \u043f\u043e\u043f\u044b\u0442\u043a\u0430\u043c (\u0431\u0435\u0437 \u0432\u043e\u0437\u0432\u0440.): {pct}% ({ok}/{total})",
    "v3.ep.proc.kpi.avgAtt": "\u0421\u0440. \u043f\u043e\u043f\u044b\u0442\u043e\u043a / \u0437\u0430\u0434\u0430\u0447\u0443",
    "v3.ep.proc.kpi.budgetBadge": "\u0431\u044e\u0434\u0436\u0435\u0442 {n}",
    "v3.ep.proc.kpi.avgAttSub": "\u0412\u0441\u0435\u0433\u043e \u043f\u043e\u043f\u044b\u0442\u043e\u043a: {att} \u00b7 \u0432\u043e\u0437\u0432\u0440\u0430\u0442\u043e\u0432: {ret}",
    "v3.ep.proc.flowsAria": "\u041f\u043e\u0442\u043e\u043a\u0438 \u0438 \u0432\u043e\u043b\u043d\u044b \u0437\u0430\u0434\u0430\u0447",
    "v3.ep.proc.flowsTitle": "\u041f\u043e\u0442\u043e\u043a\u0438",
    "v3.ep.proc.stage.backlog": "\u0431\u044d\u043a\u043b\u043e\u0433",
    "v3.ep.proc.stage.assigned": "\u043d\u0430\u0437\u043d.",
    "v3.ep.proc.stage.run": "\u0432 \u0440\u0430\u0431\u043e\u0442\u0435",
    "v3.ep.proc.stage.done": "\u0433\u043e\u0442\u043e\u0432\u043e",
    "v3.ep.proc.filterAll": "\u0412\u0441\u0435 ({n})",
    "v3.ep.proc.filterActive": "\u0410\u043a\u0442\u0438\u0432\u043d\u044b\u0435 ({n})",
    "v3.ep.proc.filterDone": "\u0417\u0430\u043a\u0440\u044b\u0442\u044b\u0435 ({n})",
    "v3.ep.proc.drawerAria": "\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0438 \u0432\u044b\u0431\u0440\u0430\u043d\u043d\u043e\u0439 \u0432\u043e\u043b\u043d\u044b",
    "v3.ep.proc.drawerClose": "\u0421\u0432\u0435\u0440\u043d\u0443\u0442\u044c",
    "v3.ep.proc.slotsTitle": "\u0428\u043a\u0430\u043b\u0430 \u0441\u043b\u043e\u0442\u043e\u0432 (\u0437\u0435\u043b\u0451\u043d\u044b\u0439 \u2014 \u0433\u043e\u0442\u043e\u0432\u043e, \u044f\u043d\u0442\u0430\u0440\u043d\u044b\u0439 \u2014 \u0432 \u0440\u0430\u0431\u043e\u0442\u0435, \u0441\u0438\u043d\u0438\u0439 \u2014 \u043d\u0430\u0437\u043d\u0430\u0447\u0435\u043d\u043e, \u0441\u0435\u0440\u044b\u0439 \u2014 \u0431\u044d\u043a\u043b\u043e\u0433)",
    "v3.ep.proc.shownFirst60": "\u041f\u043e\u043a\u0430\u0437\u0430\u043d\u044b \u043f\u0435\u0440\u0432\u044b\u0435 60 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a",
    "v3.ep.proc.shownSample": "\u041f\u0440\u0435\u0434\u0441\u0442\u0430\u0432\u0438\u0442\u0435\u043b\u044c\u043d\u044b\u0435 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438 ({shown} \u0438\u0437 {total})",
    "v3.ep.proc.shownTotal": "\u0412\u0441\u0435\u0433\u043e \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a \u0432 \u0433\u0440\u0443\u043f\u043f\u0435: {n}",
    "v3.ep.proc.noTasksStatus": "\u041d\u0435\u0442 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a \u0441 \u0432\u044b\u0431\u0440\u0430\u043d\u043d\u044b\u043c \u0441\u0442\u0430\u0442\u0443\u0441\u043e\u043c \u0432 \u044d\u0442\u043e\u0439 \u0433\u0440\u0443\u043f\u043f\u0435.",
    "v3.ep.proc.chart1Title": "1. \u0412\u043e\u0440\u043e\u043d\u043a\u0430 \u044d\u0442\u0430\u043f\u043e\u0432",
    "v3.ep.proc.chart1Sub": "\u041f\u0435\u0440\u0435\u0442\u0435\u043a\u0430\u043d\u0438\u0435 \u0437\u0430\u0434\u0430\u0447 \u0438\u0437 \u0431\u044d\u043a\u043b\u043e\u0433\u0430 \u0432 \u00ab\u0413\u043e\u0442\u043e\u0432\u043e\u00bb ({pct}% \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043d\u043e).",
    "v3.ep.proc.chart1Aria": "\u0412\u043e\u0440\u043e\u043d\u043a\u0430 \u044d\u0442\u0430\u043f\u043e\u0432 \u0437\u0430\u0434\u0430\u0447",
    "v3.ep.proc.funnel.total": "\u0412\u0441\u0435\u0433\u043e \u0437\u0430\u0434\u0430\u0447",
    "v3.ep.proc.funnel.totalTip": "\u041e\u0431\u0449\u0438\u0439 \u043e\u0431\u044a\u0451\u043c \u0437\u0430\u0434\u0430\u0447 \u043d\u0430 \u0434\u043e\u0441\u043a\u0435",
    "v3.ep.proc.funnel.done": "\u0413\u043e\u0442\u043e\u0432\u043e (Done)",
    "v3.ep.proc.funnel.doneTip": "\u0417\u0430\u043a\u0440\u044b\u0442\u044b\u0435 \u0438 \u043f\u0440\u0438\u043d\u044f\u0442\u044b\u0435 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438",
    "v3.ep.proc.funnel.run": "\u0412 \u0440\u0430\u0431\u043e\u0442\u0435 (Run)",
    "v3.ep.proc.funnel.runTip": "\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0438, \u0432\u044b\u043f\u043e\u043b\u043d\u044f\u0435\u043c\u044b\u0435 \u0441\u0435\u0439\u0447\u0430\u0441",
    "v3.ep.proc.funnel.asgn": "\u041d\u0430\u0437\u043d\u0430\u0447\u0435\u043d\u043e (Asgn)",
    "v3.ep.proc.funnel.asgnTip": "\u041f\u0435\u0440\u0435\u0434\u0430\u043d\u043d\u044b\u0435 \u0443\u0437\u043b\u0443/\u0440\u0430\u043d\u043d\u0435\u0440\u0443, \u0436\u0434\u0443\u0442 \u0441\u0442\u0430\u0440\u0442\u0430",
    "v3.ep.proc.funnel.backlog": "\u0411\u044d\u043a\u043b\u043e\u0433 (Queue)",
    "v3.ep.proc.funnel.backlogTip": "\u041e\u0436\u0438\u0434\u0430\u044e\u0442 \u043d\u0430\u0440\u0435\u0437\u043a\u0438 \u0438\u043b\u0438 \u043d\u0430\u0437\u043d\u0430\u0447\u0435\u043d\u0438\u044f",
    "v3.ep.proc.funnel.ofAll": "\u041a\u0430\u0440\u0442\u043e\u0447\u0435\u043a: {count} ({pct}% \u043e\u0442 \u0432\u0441\u0435\u0445)",
    "v3.ep.proc.chart2Title": "2. \u0412\u044b\u043f\u0443\u0441\u043a \u043f\u043e \u0432\u043e\u043b\u043d\u0430\u043c \u0438 \u043e\u0434\u0438\u043d\u043e\u0447\u043d\u044b\u043c",
    "v3.ep.proc.chart2Sub": "\u041a\u043b\u0438\u043a \u043f\u043e \u043f\u043e\u043b\u043e\u0441\u0435 \u043e\u0442\u043a\u0440\u044b\u0432\u0430\u0435\u0442 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0443 \u0432\u043e\u043b\u043d\u044b \u0432\u044b\u0448\u0435.",
    "v3.ep.proc.chart2Aria": "\u0412\u044b\u043f\u0443\u0441\u043a \u043f\u043e \u0432\u043e\u043b\u043d\u0430\u043c",
    "v3.ep.proc.legendDone": "\u0433\u043e\u0442\u043e\u0432\u043e",
    "v3.ep.proc.legendActive": "\u0430\u043a\u0442.",
    "v3.ep.proc.chart3Title": "3. \u0420\u0430\u0441\u043f\u0440\u0435\u0434\u0435\u043b\u0435\u043d\u0438\u0435 \u043f\u043e \u043a\u043e\u043d\u0442\u0443\u0440\u0430\u043c",
    "v3.ep.proc.chart3SubClasses": "4 \u043a\u043b\u0430\u0441\u0441\u0430 \u043a\u043e\u043d\u0442\u0443\u0440\u043e\u0432 (2+2+6)",
    "v3.ep.proc.chart3SubV2": "10 \u043a\u043e\u043d\u0442\u0443\u0440\u043e\u0432 (boards.json)",
    "v3.ep.proc.chart3BtnClasses": "4 \u043a\u043b\u0430\u0441\u0441\u0430",
    "v3.ep.proc.chart3BtnV2": "10 \u043a\u043e\u043d\u0442\u0443\u0440\u043e\u0432",
    "v3.ep.proc.chart3Aria": "\u0420\u0430\u0441\u043f\u0440\u0435\u0434\u0435\u043b\u0435\u043d\u0438\u0435 \u043f\u043e \u043a\u043e\u043d\u0442\u0443\u0440\u0430\u043c",
    "v3.ep.proc.chart4Title": "4. \u0414\u0438\u043d\u0430\u043c\u0438\u043a\u0430 1-\u0439 \u043f\u043e\u043f\u044b\u0442\u043a\u0438",
    "v3.ep.proc.chart4Sub": "\u0414\u043e\u043b\u044f \u043f\u043e\u043f\u044b\u0442\u043e\u043a \u0431\u0435\u0437 \u0432\u043e\u0437\u0432\u0440\u0430\u0442\u0430 \u043f\u043e \u043d\u0435\u0434\u0435\u043b\u044f\u043c vs \u043e\u0440\u0438\u0435\u043d\u0442\u0438\u0440 \u0413\u043e\u0440\u043e\u0434\u0430 ({pct}%).",
    "v3.ep.proc.chart4Badge": "\u043e\u0440\u0438\u0435\u043d\u0442\u0438\u0440 {pct}%",
    "v3.ep.proc.chart4Ref": "\u043e\u0440\u0438\u0435\u043d\u0442\u0438\u0440 \u0413\u043e\u0440\u043e\u0434\u0430 {pct}%",
    "v3.ep.proc.chart4Aria": "\u0414\u0438\u043d\u0430\u043c\u0438\u043a\u0430 1-\u0439 \u043f\u043e\u043f\u044b\u0442\u043a\u0438",
    "v3.ep.proc.rolesTitle": "\u0417\u0430\u0434\u0435\u0439\u0441\u0442\u0432\u043e\u0432\u0430\u043d\u043d\u044b\u0435 \u0440\u043e\u043b\u0438 (\u0441\u0440\u0435\u0437 1-\u0439 \u043f\u043e\u043f\u044b\u0442\u043a\u0438)",
    "v3.ep.proc.rolesSub": "\u0422\u043e\u043f-12 \u043f\u0440\u043e\u0444\u0438\u043b\u0435\u0439 \u043f\u043e \u043e\u0431\u044a\u0451\u043c\u0443 \u0437\u0430\u0434\u0430\u0447. \u0417\u0435\u043b\u0451\u043d\u0430\u044f \u0442\u043e\u0447\u043a\u0430 \u2014 >= 75% \u0441 1-\u0439 \u043f\u043e\u043f\u044b\u0442\u043a\u0438.",
    "v3.ep.proc.noRoles": "\u041d\u0435\u0442 \u0434\u0430\u043d\u043d\u044b\u0445 \u0440\u043e\u043b\u0435\u0439",
    "v3.ep.lowerBound": "\u043e\u0446\u0435\u043d\u043a\u0430 \u0441\u043d\u0438\u0437\u0443 USD",
    "v3.ep.unknownShare": "unknown: {pct}%",
    "v3.ep.separationTitle": "\u041f\u0440\u0430\u0432\u0438\u043b\u043e \u0440\u0430\u0437\u0434\u0435\u043b\u0435\u043d\u0438\u044f (\u0431\u0435\u0437 \u0434\u0432\u043e\u0439\u043d\u043e\u0433\u043e \u0441\u0447\u0451\u0442\u0430)",
    "v3.ep.separationDefault": "\u041a\u0430\u0440\u0442\u043e\u0447\u043d\u044b\u0439 \u0440\u0430\u0441\u0445\u043e\u0434 (tally/\u043f\u043e\u043f\u044b\u0442\u043a\u0438) \u0438 \u0436\u0443\u0440\u043d\u0430\u043b\u044b \u0432\u044b\u0437\u043e\u0432\u043e\u0432 \u0434\u0432\u0438\u0436\u043a\u043e\u0432 (calls.jsonl) \u0445\u0440\u0430\u043d\u044f\u0442\u0441\u044f \u0440\u0430\u0437\u0434\u0435\u043b\u044c\u043d\u043e \u0438 \u043d\u0438\u043a\u043e\u0433\u0434\u0430 \u043d\u0435 \u0441\u0443\u043c\u043c\u0438\u0440\u0443\u044e\u0442\u0441\u044f.",
    "v3.ep.goalsSpend.title": "7. \u0420\u0430\u0441\u0445\u043e\u0434 \u043f\u043e \u043f\u0440\u043e\u0434\u0443\u043a\u0442\u043e\u0432\u044b\u043c \u0446\u0435\u043b\u044f\u043c (#goal)",
    "v3.ep.goalsSpend.sub": "\u0421\u0443\u043c\u043c\u0430\u0440\u043d\u044b\u0435 \u0442\u043e\u043a\u0435\u043d\u044b, \u043e\u0446\u0435\u043d\u043a\u0430 \u0441\u043d\u0438\u0437\u0443 USD \u0438 \u0434\u043e\u043b\u044f unknown \u043f\u043e \u043a\u0430\u0436\u0434\u043e\u0439 \u043f\u0440\u043e\u0434\u0443\u043a\u0442\u043e\u0432\u043e\u0439 \u0446\u0435\u043b\u0438.",
    "v3.ep.goalsSpend.empty": "\u041f\u043e\u043a\u0430 \u043d\u0435\u0442 \u043f\u0440\u043e\u0434\u0443\u043a\u0442\u043e\u0432\u044b\u0445 \u0446\u0435\u043b\u0435\u0439 \u0441 \u0442\u0435\u043b\u0435\u043c\u0435\u0442\u0440\u0438\u0435\u0439 \u0440\u0430\u0441\u0445\u043e\u0434\u0430.",
    "v3.ep.retry.title": "8. \u0421\u0442\u043e\u0438\u043c\u043e\u0441\u0442\u044c \u043f\u043e\u0432\u0442\u043e\u0440\u043e\u0432",
    "v3.ep.retry.sub": "\u0422\u043e\u043a\u0435\u043d\u044b \u0438 \u043e\u0446\u0435\u043d\u043a\u0430 \u0441\u043d\u0438\u0437\u0443 USD, \u0443\u0448\u0435\u0434\u0448\u0438\u0435 \u043d\u0430 \u043f\u043e\u0432\u0442\u043e\u0440\u043d\u044b\u0435 \u043f\u043e\u043f\u044b\u0442\u043a\u0438 (\u0432\u043e\u0437\u0432\u0440\u0430\u0442\u044b).",
    "v3.ep.retry.estUsd": "\u041e\u0446\u0435\u043d\u043a\u0430 \u043f\u043e\u0432\u0442\u043e\u0440\u043e\u0432 USD",
    "v3.ep.retry.tokens": "\u0422\u043e\u043a\u0435\u043d\u044b \u043f\u043e\u0432\u0442\u043e\u0440\u043e\u0432",
    "v3.ep.plumb.title": "9. \u041c\u0430\u0440\u0448\u0440\u0443\u0442\u0438\u0437\u0430\u0446\u0438\u044f Plumb \u0438 pass rate",
    "v3.ep.plumb.sub": "\u0422\u0435\u043b\u0435\u043c\u0435\u0442\u0440\u0438\u044f \u043f\u043e\u0434\u0431\u043e\u0440\u0430 \u0440\u043e\u043b\u0435\u0439 \u0438\u0437 plumb-events.jsonl (match vs miss).",
    "v3.ep.plumb.passRate": "Pass rate",
    "v3.ep.plumb.calls": "\u0412\u0441\u0435\u0433\u043e \u0432\u044b\u0437\u043e\u0432\u043e\u0432",
    "v3.ep.plumb.tokens": "\u0422\u043e\u043a\u0435\u043d\u044b Plumb",
    "v3.ep.plumb.breakdown": "Match: {m} \u00b7 miss: {x} \u00b7 \u0431\u0435\u0437 \u043c\u0435\u0442\u043a\u0438: {u} \u00b7 \u043e\u0448\u0438\u0431\u043a\u0438: {e}",
    "v3.ep.covTrend.title": "10. \u041d\u0435\u0434\u0435\u043b\u044c\u043d\u044b\u0439 \u0442\u0440\u0435\u043d\u0434 \u043f\u043e\u043a\u0440\u044b\u0442\u0438\u044f \u0442\u043e\u043a\u0435\u043d\u0430\u043c\u0438",
    "v3.ep.covTrend.sub": "\u0414\u043e\u043b\u044f \u043f\u043e\u043f\u044b\u0442\u043e\u043a \u0441 \u0438\u0437\u0432\u0435\u0441\u0442\u043d\u043e\u0439 \u0442\u0435\u043b\u0435\u043c\u0435\u0442\u0440\u0438\u0435\u0439 \u0442\u043e\u043a\u0435\u043d\u043e\u0432 \u043f\u043e \u043d\u0435\u0434\u0435\u043b\u044f\u043c (%).",
    "v3.ep.proc.gatesTitle": "\u0416\u0438\u0432\u044b\u0435 \u0433\u0435\u0439\u0442\u044b",
    "v3.ep.proc.gatesOk": "\u0412\u0441\u0435 \u0437\u0435\u043b\u0451\u043d\u044b\u0435",
    "v3.ep.proc.gatesWarn": "\u0415\u0441\u0442\u044c \u043f\u0440\u0435\u0434\u0443\u043f\u0440\u0435\u0436\u0434\u0435\u043d\u0438\u044f",
    "v3.ep.proc.gatesRed": "\u0415\u0441\u0442\u044c \u043a\u0440\u0430\u0441\u043d\u044b\u0439 \u0433\u0435\u0439\u0442",
    "v3.ep.proc.gatesRedCnt": "\u041a\u0440\u0430\u0441\u043d\u044b\u0445: {n}",
    "v3.ep.proc.gatesBlocks": "\u0411\u043b\u043e\u043a\u043e\u0432 (24\u0447): {n}",
    "v3.ep.proc.gatesWarns": "\u041f\u0440\u0435\u0434\u0443\u043f\u0440.: {n}",
    "v3.ep.proc.nowTitle": "\u0421\u0435\u0439\u0447\u0430\u0441 \u0432 \u0440\u0430\u0431\u043e\u0442\u0435 \u00b7 \u0422\u0435\u043a\u0443\u0449\u0430\u044f \u0432\u043e\u043b\u043d\u0430",
    "v3.ep.proc.nowIdle": "\u0412 \u0430\u043a\u0442\u0438\u0432\u043d\u043e\u043c \u0432\u044b\u043f\u043e\u043b\u043d\u0435\u043d\u0438\u0438 \u0432\u043e\u043b\u043d \u043d\u0435\u0442; \u043f\u043e\u043a\u0430\u0437\u0430\u043d\u0430 \u0431\u043b\u0438\u0436\u0430\u0439\u0448\u0430\u044f \u043d\u0435\u0437\u0430\u043a\u043e\u043d\u0447\u0435\u043d\u043d\u0430\u044f \u0432\u043e\u043b\u043d\u0430.",
    "v3.ep.proc.nowNone": "\u0412\u0441\u0435 \u043f\u0440\u043e\u0433\u0440\u0430\u043c\u043c\u043d\u044b\u0435 \u0432\u043e\u043b\u043d\u044b \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043d\u044b.",
    "v3.ep.proc.stage.review": "\u043d\u0430 \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0435",
    "v3.ep.proc.filterCurrent": "\u0422\u0435\u043a\u0443\u0449\u0438\u0435 ({n})",
    "v3.ep.proc.filterIncomplete": "\u041d\u0435\u0437\u0430\u043a\u043e\u043d\u0447\u0435\u043d\u043d\u044b\u0435 ({n})",
    "v3.ep.proc.legacyProgram": "\u0411\u0435\u0437 \u0446\u0435\u043b\u0438 / \u0438\u0441\u0442\u043e\u0440\u0438\u0447\u0435\u0441\u043a\u0438\u0435",
    "v3.ep.proc.waveNoGoal": "\u0411\u0435\u0437 \u0446\u0435\u043b\u0438",
    "v3.ep.proc.waveGoalPrefix": "\u0426\u0435\u043b\u044c #{id}",
    "v3.ep.proc.openCardTitle": "\u041e\u0442\u043a\u0440\u044b\u0442\u044c \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0443",
    "v3.ep.mk.umbrellaGoal": "\u0417\u043e\u043d\u0442\u0438\u043a #goal",
    "v3.ep.mk.unknown": "unknown",
    "v3.ep.mk.blocks": "\u0431\u043b\u043e\u043a. {n}",
    "v3.ep.mk.after": "\u043f\u043e\u0441\u043b\u0435 {n}",
    "v3.ep.mk.retriesTitle": "\u041f\u043e\u0432\u0442\u043e\u0440\u044b: {n}",
    "v3.ep.proc.noProgramsFilter": "\u041d\u0435\u0442 \u0432\u043e\u043b\u043d \u043f\u043e \u0432\u044b\u0431\u0440\u0430\u043d\u043d\u043e\u043c\u0443 \u0444\u0438\u043b\u044c\u0442\u0440\u0443."
  };

  if (root.FORMA_V3_SHELL && typeof root.FORMA_V3_SHELL.registerStrings === 'function') {
    root.FORMA_V3_SHELL.registerStrings('en', EP_EN);
    root.FORMA_V3_SHELL.registerStrings('ru', EP_RU);
  }

  function tr(key, fallback, vars) {
    if (typeof root.v3t === 'function') return root.v3t(key, fallback, vars);
    var text = fallback !== undefined ? fallback : key;
    if (vars && typeof vars === 'object') {
      text = String(text).replace(/\{(\w+)\}/g, function (m, k) {
        return Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m;
      });
    }
    return text;
  }

  function currentLang() {
    if (root.FORMA_V3_SHELL && typeof root.FORMA_V3_SHELL.getLang === 'function') {
      return root.FORMA_V3_SHELL.getLang();
    }
    return (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang === 'ru') ? 'ru' : 'en';
  }

  // Canonical 10 contours (boards.json)
  var BOARDS_V2 = [
    { num: 1, code: 'analytics', owner: 'Broker', nameKey: 'v3.ep.board.1', laneKey: 'v3.ep.lane.workshop', contourClass: 'workshop', group: 'Helper', color: '#9b7620' },
    { num: 2, code: 'structure', owner: 'Archivist', nameKey: 'v3.ep.board.2', laneKey: 'v3.ep.lane.workshop', contourClass: 'workshop', group: 'Helper', color: '#30485c' },
    { num: 3, code: 'protocol', owner: 'Kit', nameKey: 'v3.ep.board.3', laneKey: 'v3.ep.lane.gateway', contourClass: 'gateway', group: 'Node', color: '#9e5c24' },
    { num: 4, code: 'resources', owner: 'Describer', nameKey: 'v3.ep.board.4', laneKey: 'v3.ep.lane.workshop', contourClass: 'workshop', group: 'Helper', color: '#8d6e3f' },
    { num: 5, code: 'balance', owner: 'Core', nameKey: 'v3.ep.board.5', laneKey: 'v3.ep.lane.workshop', contourClass: 'workshop', group: 'Node', color: '#5f5242' },
    { num: 6, code: 'discussion', owner: 'Spec', nameKey: 'v3.ep.board.6', laneKey: 'v3.ep.lane.workshop', contourClass: 'workshop', group: 'Node', color: '#315939' },
    { num: 7, code: 'channels', owner: 'Run', nameKey: 'v3.ep.board.7', laneKey: 'v3.ep.lane.production', contourClass: 'production_run', group: 'Node', color: '#2d7d57' },
    { num: 8, code: 'competencies', owner: 'Plumb', nameKey: 'v3.ep.board.8', laneKey: 'v3.ep.lane.gateway', contourClass: 'gateway', group: 'Helper', color: '#3b6d96' },
    { num: 9, code: 'results', owner: 'Intent', nameKey: 'v3.ep.board.9', laneKey: 'v3.ep.lane.production', contourClass: 'production_intent', group: 'Node', color: '#b85c2d' },
    { num: 10, code: 'template', owner: 'Executor', nameKey: 'v3.ep.board.10', laneKey: 'v3.ep.lane.workshop', contourClass: 'workshop', group: 'Helper', color: '#6e7366' }
  ];

  var CONTOUR_CLASSES_V2 = [
    { id: 'production_run', key: 'v3.ep.contourClass.production_run', fallback: 'Production Run #7', color: '#2d7d57', epics: [7] },
    { id: 'production_intent', key: 'v3.ep.contourClass.production_intent', fallback: 'Solo / Goals Intent #9', color: '#b85c2d', epics: [9] },
    { id: 'gateway', key: 'v3.ep.contourClass.gateway', fallback: 'Gateways Plumb / Kit #8,#3', color: '#3b6d96', epics: [8, 3] },
    { id: 'workshop', key: 'v3.ep.contourClass.workshop', fallback: 'Workshops #1,#2,#4,#5,#6,#10', color: '#9b7620', epics: [1, 2, 4, 5, 6, 10] }
  ];

  var CORE_NODES = ['Intent', 'Spec', 'Kit', 'Run', 'Core'];
  var HELPER_NODES = ['Broker', 'Describer', 'Plumb', 'Archivist', 'Executor'];
  var ALL_NODES = CORE_NODES.concat(HELPER_NODES);
  var PALETTE = ['#315939', '#30587a', '#9e5c24', '#7a528a', '#9b7620', '#b85c2d', '#5e7a6d', '#8a8172'];

  // ---- Utilities ----
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function num(v) {
    var n = Number(v);
    return isFinite(n) ? n : 0;
  }

  function fmtInt(n) {
    var v = Math.round(num(n));
    return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  function fmtTok(n) {
    if (n == null || !isFinite(Number(n))) return '\u2014';
    var v = Number(n);
    if (v >= 1e9) return (v / 1e9).toFixed(2) + ' ' + tr('v3.ep.unit.bn', 'B');
    if (v >= 1e6) return (v / 1e6).toFixed(v >= 1e7 ? 1 : 2) + 'M';
    if (v >= 1e3) return (v / 1e3).toFixed(0) + 'K';
    return String(Math.round(v));
  }

  function fmtUsd(n) {
    if (n == null || !isFinite(Number(n))) return '\u2014';
    var v = Number(n);
    if (v >= 100) return '$' + v.toFixed(0);
    if (v >= 10) return '$' + v.toFixed(2);
    if (v >= 0.01) return '$' + v.toFixed(3);
    return v > 0 ? '$' + v.toFixed(4) : '$0';
  }

  function fmtUsdExact(n) {
    if (n == null || !isFinite(Number(n))) return '\u2014';
    var v = Number(n);
    if (v >= 1) return '$' + v.toFixed(2);
    if (v >= 0.01) return '$' + v.toFixed(3);
    return v > 0 ? '$' + v.toFixed(4) : '$0';
  }

  function fmtDur(s) {
    if (s == null || !isFinite(Number(s)) || Number(s) <= 0) return '\u2014';
    var v = Number(s);
    if (v >= 3600) return (v / 3600).toFixed(1) + ' ' + tr('v3.ep.unit.hrs', 'h');
    if (v >= 60) return Math.round(v / 60) + ' ' + tr('v3.ep.unit.min', 'm');
    return Math.round(v) + ' ' + tr('v3.ep.unit.sec', 's');
  }

  function fmtMetric(val, metric) {
    if (metric === 'usd') return fmtUsdExact(val);
    if (metric === 'cards') return Math.round(num(val)) + ' ' + tr('v3.ep.unit.pcs', 'pcs');
    if (metric === 'seconds') return fmtDur(val);
    return fmtTok(val);
  }

  function metricName(metric) {
    if (metric === 'usd') return tr('v3.ep.metric.usd', 'Tariff fact ($)');
    if (metric === 'cards') return tr('v3.ep.metric.cards', 'Tasks');
    if (metric === 'seconds') return tr('v3.ep.metric.seconds', 'Time');
    return tr('v3.ep.metric.tokens', 'Tokens');
  }

  function metricVal(obj, metric, cardKey) {
    if (!obj) return 0;
    if (metric === 'usd') return num(obj.estUsd != null ? obj.estUsd : obj.usd);
    if (metric === 'cards') {
      var k = cardKey || 'cardsTotal';
      return num(obj[k] != null ? obj[k] : (obj.cards != null ? obj.cards : obj.total));
    }
    if (metric === 'seconds') return num(obj.seconds != null ? obj.seconds : obj.avgDurationS);
    return num(obj.tokens != null ? obj.tokens : obj.totalTokens);
  }

  function classLabel(c) {
    var map = {
      subscription: tr('v3.ep.class.subscription', 'Subscription'),
      metered: tr('v3.ep.class.metered', 'Metered'),
      free: tr('v3.ep.class.free', 'Free'),
      external: tr('v3.ep.class.external', 'External API'),
      unknown: tr('v3.ep.class.unknown', 'No plan')
    };
    return map[c] || tr('v3.ep.class.unknown', 'No plan');
  }

  function classPillCls(c) {
    if (c === 'subscription') return 'sub';
    if (c === 'metered') return 'met';
    if (c === 'free') return 'free';
    if (c === 'unknown') return 'warn';
    return '';
  }

  function waveSortNum(w) {
    if (!w || w === 'unassigned' || w === 'solo') return 9999;
    var m = String(w).match(/(\d+)/);
    return m ? Number(m[1]) : 999;
  }

  function waveShort(w) {
    if (!w || w === 'unassigned' || w === 'solo') return tr('v3.ep.wave.soloShort', 'Standalone');
    var m = String(w).match(/(\d+)/);
    return m ? 'W' + m[1] : String(w);
  }

  function waveHuman(w) {
    if (!w || w === 'unassigned' || w === 'solo') return tr('v3.ep.wave.soloHuman', 'Standalone (outside waves)');
    var m = String(w).match(/(\d+)/);
    return m ? tr('v3.ep.wave.human', 'Wave {num} (W{num})', { num: m[1] }) : String(w);
  }

  function contourMetaByKey(key) {
    var s = String(key || '').trim();
    var m = s.match(/^epic-(\d+)$/i) || s.match(/^#?(\d+)(?:\.|\s|$)/);
    var n = m ? Number(m[1]) : 0;
    for (var i = 0; i < BOARDS_V2.length; i += 1) {
      if (BOARDS_V2[i].num === n || BOARDS_V2[i].code === s.toLowerCase()) return BOARDS_V2[i];
    }
    return null;
  }

  function contourClassName(clsId) {
    for (var i = 0; i < CONTOUR_CLASSES_V2.length; i += 1) {
      if (CONTOUR_CLASSES_V2[i].id === clsId) {
        return tr(CONTOUR_CLASSES_V2[i].key, CONTOUR_CLASSES_V2[i].fallback);
      }
    }
    return String(clsId || '\u2014');
  }

  function routeName(key) {
    var b = contourMetaByKey(key);
    if (b) return '#' + b.num + ' ' + b.owner + ' \u00b7 ' + tr('v3.ep.lane.' + String(b.laneKey).replace('v3.ep.lane.', ''), b.laneKey);
    return String(key || '\u2014');
  }

  function routeShortLabel(key) {
    var b = contourMetaByKey(key);
    if (b) return '#' + b.num + ' ' + b.owner;
    return String(key || '\u2014');
  }

  function normNodeName(n) {
    var s = String(n || '').trim().toLowerCase();
    for (var i = 0; i < ALL_NODES.length; i += 1) {
      if (ALL_NODES[i].toLowerCase() === s) return ALL_NODES[i];
    }
    if (s === 'runner' || s === 'exec' || s === 'workers') return 'Run';
    if (s === 'cards') return 'Spec';
    return n || tr('v3.ep.node.other', 'Other');
  }

  function normalizeCardState(status) {
    var s = String(status || '').toLowerCase();
    if (/done|closed|accept|archive/.test(s)) return 'done';
    if (/run|progress|review|work|active|in-progress/.test(s)) return 'run';
    if (/assign|ready|kit|todo/.test(s)) return 'asgn';
    return 'backlog';
  }

  function extractEpicNum(val) {
    if (typeof val === 'number' && val >= 1 && val <= 10) return val;
    var s = String(val || '');
    var m = s.match(/(?:epic[-_\s]*|^)(\d{1,2})\b/i);
    if (m) {
      var n = Number(m[1]);
      if (n >= 1 && n <= 10) return n;
    }
    var low = s.toLowerCase();
    for (var i = 0; i < BOARDS_V2.length; i += 1) {
      var b = BOARDS_V2[i];
      if (low.indexOf(b.code) !== -1 || low.indexOf(b.owner.toLowerCase()) !== -1) return b.num;
    }
    return null;
  }

  // ---- Scoped stylesheet (warm parchment v3 aesthetic, strictly ASCII) ----
  function injectStyles() {
    if (typeof document === 'undefined' || document.getElementById('v3-ep-style')) return;
    var css = [
      '.ep-shell { display: grid; gap: 12px; }',
      '.ep-disclaimer {',
      '  background: #f2ead9; border: 1px dashed #b9ab90; border-radius: 11px;',
      '  padding: 8px 12px; font-size: 11.5px; color: var(--muted, #655d4e);',
      '  display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 6px 14px;',
      '}',
      '.ep-disclaimer strong { color: var(--ink, #242019); }',
      '.ep-tag-fact {',
      '  display: inline-flex; align-items: center; gap: 5px;',
      '  padding: 2px 8px; border-radius: 999px; font: 700 10.5px var(--font-mono, monospace);',
      '  background: #e7f0e6; border: 1px solid #a9c4a8; color: #244a2a; white-space: nowrap;',
      '}',
      '.ep-toolbar {',
      '  background: var(--paper, #f7f2e7); border: 1px solid var(--line, #cfc3ab); border-radius: 12px;',
      '  padding: 9px 12px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 10px;',
      '}',
      '.ep-ctrl-group { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; }',
      '.ep-lbl { font: 700 10px var(--font-mono, monospace); text-transform: uppercase; letter-spacing: .04em; color: var(--muted, #655d4e); }',
      '.ep-seg {',
      '  display: inline-flex; flex-wrap: wrap; gap: 2px; background: #ece3d1; padding: 3px;',
      '  border-radius: 8px; border: 1px solid var(--line, #cfc3ab);',
      '}',
      '.ep-seg button {',
      '  appearance: none; border: 0; background: transparent; color: var(--muted, #655d4e);',
      '  font: 600 11px var(--font-sans, sans-serif); padding: 4px 8.5px; border-radius: 6px; cursor: pointer; white-space: nowrap;',
      '}',
      '.ep-seg button:hover { color: var(--ink, #242019); background: rgba(255,253,248,.65); }',
      '.ep-seg button[aria-pressed="true"], .ep-seg button.active {',
      '  background: var(--card, #fffdf8); color: var(--ink, #242019); box-shadow: 0 1px 2px rgba(0,0,0,.09);',
      '}',
      '.ep-select, .ep-input {',
      '  background: var(--card, #fffdf8); border: 1px solid var(--line, #cfc3ab); border-radius: 8px;',
      '  padding: 4.5px 9px; font: 500 11.5px var(--font-sans, sans-serif); color: var(--ink, #242019);',
      '}',
      '.ep-select { cursor: pointer; }',
      '.ep-btn {',
      '  appearance: none; background: var(--card, #fffdf8); border: 1px solid var(--line, #cfc3ab); border-radius: 8px;',
      '  padding: 4.5px 10px; font: 600 11.5px var(--font-sans, sans-serif); color: var(--ink, #242019); cursor: pointer;',
      '}',
      '.ep-btn:hover { background: #efe7d7; border-color: var(--wall, #6f5a42); }',
      '.ep-kpis { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 9px; }',
      '@media (max-width: 1280px) { .ep-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }',
      '@media (max-width: 640px)  { .ep-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }',
      '.ep-kpi {',
      '  background: var(--paper, #f7f2e7); border: 1px solid var(--line, #cfc3ab); border-radius: 12px;',
      '  padding: 10px 12px; display: grid; gap: 3px; border-top: 3px solid var(--wall, #6f5a42); min-width: 0;',
      '}',
      '.ep-kpi.spring { border-top-color: var(--spring, #315939); }',
      '.ep-kpi.amber  { border-top-color: #c27d28; }',
      '.ep-kpi.rust   { border-top-color: var(--accent, #b85c2d); }',
      '.ep-kpi.winter { border-top-color: var(--winter, #30485c); }',
      '.ep-kpi.summer { border-top-color: var(--summer, #9b7620); }',
      '.ep-kpi-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; }',
      '.ep-kl { font-size: 10.5px; font-weight: 700; color: var(--muted, #655d4e); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      '.ep-kp {',
      '  font: 600 9.5px var(--font-mono, monospace); padding: 1px 6px; border-radius: 999px;',
      '  background: #ece3d1; color: var(--ink, #242019); white-space: nowrap; flex-shrink: 0;',
      '}',
      '.ep-kv { font: 700 20px/1.15 var(--font-mono, monospace); color: var(--ink, #242019); font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      '.ep-ks { font-size: 10.5px; color: var(--muted, #655d4e); line-height: 1.3; }',
      '.ep-mini-bar { height: 5px; border-radius: 999px; background: #e3d8c4; overflow: hidden; margin-top: 2px; }',
      '.ep-mini-bar > i { display: block; height: 100%; border-radius: 999px; background: var(--spring, #315939); }',
      '.ep-panel {',
      '  background: var(--paper, #f7f2e7); border: 1px solid var(--line, #cfc3ab); border-radius: 13px;',
      '  padding: 12px 14px; display: grid; gap: 10px; min-width: 0; align-content: start;',
      '}',
      '.ep-phead {',
      '  display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px;',
      '  padding-bottom: 6px; border-bottom: 1px solid var(--line, #cfc3ab);',
      '}',
      '.ep-phead h2, .ep-phead h3 { margin: 0; font-size: 14px; font-weight: 700; color: var(--ink, #242019); }',
      '.ep-phead-sub { font-size: 11px; color: var(--muted, #655d4e); }',
      '.ep-badge {',
      '  display: inline-flex; align-items: center; gap: 4px;',
      '  font: 600 10.5px var(--font-mono, monospace); padding: 2px 7px; border-radius: 999px;',
      '  background: #ece3d1; border: 1px solid var(--line, #cfc3ab); color: var(--ink, #242019); white-space: nowrap;',
      '}',
      '.ep-badge.green { background: #e7f0e6; border-color: #aac5a9; color: #244a2a; }',
      '.ep-badge.amber { background: #f9ecdc; border-color: #dfbe98; color: #7a4217; }',
      '.ep-badge.blue  { background: #e4ebf0; border-color: #b4cad8; color: #2b4a66; }',
      '.ep-badge.rust  { background: #f5e6d8; border-color: #cfa07e; color: #7a3e19; }',
      '.ep-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }',
      '.ep-grid-2-wide { display: grid; grid-template-columns: minmax(0, 1.38fr) minmax(0, 1fr); gap: 12px; }',
      '.ep-grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }',
      '@media (max-width: 1160px) { .ep-grid-3 { grid-template-columns: repeat(2, minmax(0, 1fr)); } .ep-grid-2-wide { grid-template-columns: 1fr; } }',
      '@media (max-width: 820px)  { .ep-grid-2, .ep-grid-3 { grid-template-columns: 1fr; } }',
      '.ep-driver-card {',
      '  background: var(--card, #fffdf8); border: 1px solid #e2d7c2; border-radius: 10px;',
      '  padding: 10px 11px; display: grid; gap: 7px; align-content: start;',
      '}',
      '.ep-driver-head { display: flex; justify-content: space-between; align-items: baseline; gap: 6px; border-bottom: 1px dashed #e2d7c2; padding-bottom: 4px; }',
      '.ep-driver-head strong { font-size: 12px; color: var(--ink, #242019); }',
      '.ep-driver-head span { font: 600 10px var(--font-mono, monospace); color: var(--muted, #655d4e); }',
      '.ep-dr-row { display: grid; gap: 2px; font-size: 11.5px; cursor: pointer; padding: 2px 4px; border-radius: 6px; }',
      '.ep-dr-row:hover { background: #f4ecdc; }',
      '.ep-dr-row.active { background: #f5e6d8; outline: 1px solid #c98b55; }',
      '.ep-dr-top { display: flex; justify-content: space-between; align-items: baseline; gap: 6px; }',
      '.ep-dr-name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--ink, #242019); font-weight: 500; }',
      '.ep-dr-val { font: 600 10.5px var(--font-mono, monospace); color: var(--muted, #655d4e); white-space: nowrap; flex-shrink: 0; }',
      '.ep-track { height: 6px; border-radius: 999px; background: #e8decb; overflow: hidden; }',
      '.ep-track > i { display: block; height: 100%; border-radius: 999px; }',
      '.ep-chart-box {',
      '  background: var(--card, #fffdf8); border: 1px solid #e2d7c2; border-radius: 10px;',
      '  padding: 10px 10px 6px; overflow: hidden; min-width: 0;',
      '}',
      '.ep-chart-box svg { width: 100%; height: auto; display: block; }',
      '.ep-chart-legend { display: flex; flex-wrap: wrap; gap: 8px 13px; font-size: 11px; color: var(--muted, #655d4e); padding-top: 4px; }',
      '.ep-chart-legend span { display: inline-flex; align-items: center; gap: 5px; }',
      '.ep-dot { width: 8px; height: 8px; border-radius: 2px; display: inline-block; flex-shrink: 0; }',
      '.ep-dot.round { border-radius: 50%; }',
      '.ep-svg-hit { cursor: pointer; transition: opacity .12s; }',
      '.ep-svg-hit:hover { opacity: .82; }',
      '.ep-donut-split { display: grid; grid-template-columns: 162px minmax(0, 1fr); gap: 12px; align-items: center; }',
      '@media (max-width: 560px) { .ep-donut-split { grid-template-columns: 1fr; justify-items: center; } }',
      '.ep-donut-list { display: grid; gap: 4px; width: 100%; }',
      '.ep-donut-item {',
      '  display: grid; grid-template-columns: 10px minmax(0, 1fr) auto; gap: 7px; align-items: center;',
      '  font-size: 11.5px; padding: 3px 6px; border-radius: 6px; border: 1px solid transparent; cursor: pointer;',
      '}',
      '.ep-donut-item:hover { background: #f4ecdc; border-color: #e2d7c2; }',
      '.ep-donut-item .nm { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      '.ep-donut-item .vl { font: 600 11px var(--font-mono, monospace); color: var(--ink, #242019); white-space: nowrap; }',
      '.ep-tbl-wrap {',
      '  overflow: auto; max-inline-size: 100%; max-block-size: min(460px, 64vh);',
      '  border: 1px solid var(--line, #cfc3ab); border-radius: 10px; background: var(--card, #fffdf8);',
      '}',
      '.ep-tbl { width: 100%; min-width: 680px; border-collapse: separate; border-spacing: 0; font-size: 11.5px; }',
      '.ep-tbl thead { position: sticky; top: 0; z-index: 2; }',
      '.ep-tbl thead th {',
      '  background: #efe7d7; color: var(--muted, #655d4e); border-bottom: 1px solid var(--line, #cfc3ab);',
      '  font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: .03em;',
      '  padding: 0; text-align: left; white-space: nowrap;',
      '}',
      '.ep-tbl thead th.num { text-align: right; }',
      '.ep-tbl thead th > button {',
      '  appearance: none; border: 0; background: transparent; color: inherit; font: inherit;',
      '  text-transform: inherit; letter-spacing: inherit; cursor: pointer; width: 100%;',
      '  padding: 7px 9px; display: flex; align-items: center; gap: 4px;',
      '}',
      '.ep-tbl thead th.num > button { justify-content: flex-end; }',
      '.ep-tbl thead th > button:hover { background: #e5d8c0; color: var(--ink, #242019); }',
      '.ep-tbl th[aria-sort="ascending"] .ep-sico::before { content: "\\25b2"; color: var(--accent, #b85c2d); }',
      '.ep-tbl th[aria-sort="descending"] .ep-sico::before { content: "\\25bc"; color: var(--accent, #b85c2d); }',
      '.ep-tbl th:not([aria-sort]) .ep-sico::before { content: "\\2195"; opacity: .35; }',
      '.ep-tbl tbody td, .ep-tbl tbody th { padding: 6.5px 9px; border-bottom: 1px solid #ece3d1; vertical-align: middle; text-align: left; }',
      '.ep-tbl tbody td.num { text-align: right; font-family: var(--font-mono, monospace); white-space: nowrap; }',
      '.ep-tbl tbody tr { cursor: pointer; }',
      '.ep-tbl tbody tr:hover td, .ep-tbl tbody tr:hover th { background: #f8f2e6; }',
      '.ep-tbl tbody tr.hl td, .ep-tbl tbody tr.hl th { background: #f5e6d8; }',
      '.ep-tbl tbody tr:last-child td, .ep-tbl tbody tr:last-child th { border-bottom: 0; }',
      '.ep-pill {',
      '  display: inline-block; padding: 1px 6px; border-radius: 999px; font: 600 9.5px var(--font-mono, monospace);',
      '  background: #efe7d7; border: 1px solid #ddd1ba; color: var(--ink, #242019); white-space: nowrap;',
      '}',
      '.ep-pill.sub { background: #e7f0e6; border-color: #b5ceb5; color: #244a2a; }',
      '.ep-pill.met { background: #f5e9dc; border-color: #e0bfa0; color: #7a4214; }',
      '.ep-pill.free { background: #e4ebf0; border-color: #b4cad8; color: #2b4a66; }',
      '.ep-pill.warn { background: #fbeae5; border-color: #e4b5a7; color: #9a3721; }',
      '.ep-tip {',
      '  position: fixed; z-index: 9999; pointer-events: none;',
      '  background: #242019; color: #f7f2e7; border: 1px solid #6f5a42;',
      '  border-radius: 8px; padding: 7px 10px; font-size: 11px; line-height: 1.38;',
      '  box-shadow: 0 8px 24px rgba(0,0,0,.3); max-width: 280px;',
      '}',
      '.ep-tip strong { display: block; font-family: var(--font-mono, monospace); color: #f4d28b; margin-bottom: 2px; }',
      '.ep-path-bar {',
      '  background: var(--paper, #f7f2e7); border: 1px solid var(--line, #cfc3ab); border-radius: 11px;',
      '  padding: 6px 10px; display: flex; align-items: center; gap: 6px; overflow-x: auto; scrollbar-width: thin;',
      '}',
      '.ep-bar-title {',
      '  font: 700 10px var(--font-mono, monospace); text-transform: uppercase; letter-spacing: .06em;',
      '  color: var(--muted, #655d4e); padding-right: 4px; flex-shrink: 0;',
      '}',
      '.ep-path-step {',
      '  display: inline-flex; align-items: center; gap: 5px; padding: 3px 7px; border-radius: 7px;',
      '  border: 1px solid #e1d5bf; background: var(--card, #fffdf8); font-size: 10.5px; color: var(--muted, #655d4e);',
      '  white-space: nowrap; flex-shrink: 0;',
      '}',
      '.ep-path-step strong { font-family: var(--font-mono, monospace); color: var(--ink, #242019); }',
      '.ep-path-step.active { background: #f5e6d8; border-color: #c98b55; color: #7a3e19; font-weight: 700; }',
      '.ep-path-arrow { color: var(--muted, #655d4e); font-size: 10px; opacity: .65; flex-shrink: 0; }',
      '.ep-waves-box {',
      '  background: var(--paper, #f7f2e7); border: 1px solid var(--line, #cfc3ab); border-radius: 12px;',
      '  padding: 10px 12px; display: grid; gap: 9px;',
      '}',
      '.ep-waves-head { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; justify-content: space-between; }',
      '.ep-stage-strip { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 5px; }',
      '.ep-wstat {',
      '  display: inline-flex; align-items: center; gap: 4px; padding: 2.5px 8px; border-radius: 999px;',
      '  background: #efe7d7; border: 1px solid var(--line, #cfc3ab); font-size: 11px; color: var(--muted, #655d4e); white-space: nowrap;',
      '}',
      '.ep-wstat strong { font-family: var(--font-mono, monospace); color: var(--ink, #242019); }',
      '.ep-wstat.asgn { background: #e6eef5; border-color: #b7cadb; color: #2b4a66; }',
      '.ep-wstat.run  { background: #f9ecdc; border-color: #dfbe98; color: #7a4217; }',
      '.ep-wstat.ok   { background: #e7f0e6; border-color: #b7ceb7; color: #244a2a; }',
      '.ep-wdot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; background: #9b927f; display: inline-block; }',
      '.ep-wdot.done { background: #2f8f54; }',
      '.ep-wdot.run  { background: #c96a22; box-shadow: 0 0 0 2px rgba(201,106,34,.22); animation: epPulse 1.8s ease-in-out infinite; }',
      '.ep-wdot.asgn { background: #3b6d96; }',
      '.ep-wdot.queue { background: #9b927f; }',
      '@keyframes epPulse {',
      '  0%, 100% { box-shadow: 0 0 0 2px rgba(201,106,34,.24); }',
      '  50% { box-shadow: 0 0 0 4px rgba(201,106,34,.08); }',
      '}',
      '.ep-waves-pills { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }',
      '.ep-wpill {',
      '  appearance: none; display: inline-flex; align-items: center; gap: 6px;',
      '  padding: 4.5px 9px; border-radius: 9px; border: 1px solid var(--line, #cfc3ab);',
      '  background: var(--card, #fffdf8); color: var(--ink, #242019);',
      '  font: 600 11px var(--font-sans, sans-serif); cursor: pointer; white-space: nowrap;',
      '  transition: border-color .12s, background .12s;',
      '}',
      '.ep-wpill:hover { border-color: var(--wall, #6f5a42); background: #fff9ee; }',
      '.ep-wpill.is-run { border-color: #c98b55; }',
      '.ep-wpill.is-done { opacity: .9; }',
      '.ep-wpill[aria-expanded="true"] { border-color: var(--accent, #b85c2d); background: #f5e6d8; box-shadow: 0 1px 0 rgba(184,92,45,.2); opacity: 1; }',
      '.ep-wcnt { font: 600 10px var(--font-mono, monospace); color: var(--muted, #655d4e); }',
      '.ep-wfill { display: inline-flex; width: 52px; height: 6px; border-radius: 999px; background: #e5dac6; overflow: hidden; flex-shrink: 0; }',
      '.ep-wfill > i { display: block; height: 100%; }',
      '.ep-wfill > i.f-done { background: #2f8f54; }',
      '.ep-wfill > i.f-run  { background: #d4762a; }',
      '.ep-wfill > i.f-asgn { background: #3b6d96; }',
      '.ep-drawer {',
      '  background: var(--card, #fffdf8); border: 1px solid #d7c7ad; border-radius: 10px;',
      '  padding: 11px 12px; display: grid; gap: 9px;',
      '}',
      '.ep-drawer-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; }',
      '.ep-drawer-title { font-size: 13px; font-weight: 700; color: var(--ink, #242019); }',
      '.ep-slots { display: flex; flex-wrap: wrap; gap: 3px; align-items: center; }',
      '.ep-slot { width: 12px; height: 9px; border-radius: 2px; background: #dcd2be; }',
      '.ep-slot.done { background: #2f8f54; }',
      '.ep-slot.run  { background: #d4762a; }',
      '.ep-slot.asgn { background: #3b6d96; }',
      '.ep-tasks-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 6px; max-height: 310px; overflow-y: auto; padding-right: 2px; }',
      '.ep-task {',
      '  background: #faf5ea; border: 1px solid #e5dac5; border-radius: 8px;',
      '  padding: 5px 8px; display: flex; flex-direction: column; gap: 3px; font-size: 11.5px;',
      '  transition: border-color .12s, background .12s;',
      '}',
      '.ep-task[data-open-card] { cursor: pointer; }',
      '.ep-task[data-open-card]:hover, .ep-task[data-open-card]:focus-visible { border-color: var(--accent, #b85c2d); background: #fff9ee; outline: none; }',
      '.ep-task-row { display: flex; justify-content: space-between; align-items: center; gap: 6px; width: 100%; min-width: 0; }',
      '.ep-task-main { display: flex; align-items: center; gap: 6px; min-width: 0; }',
      '.ep-task-code { font: 600 10.5px var(--font-mono, monospace); color: var(--ink, #242019); white-space: nowrap; }',
      '.ep-task-name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--muted, #655d4e); }',
      '.ep-task-mk { display: flex; align-items: center; gap: 4px; flex-wrap: nowrap; overflow: hidden; white-space: nowrap; font: 600 9.5px var(--font-mono, monospace); line-height: 1.2; }',
      '.ep-mk-pill { display: inline-flex; align-items: center; padding: 0.5px 4.5px; border-radius: 999px; border: 1px solid #dfd3bd; background: #f3ecde; color: #5b5243; flex-shrink: 0; }',
      '.ep-mk-pill.umbrella { background: #f7e4cf; border-color: #c97a3d; color: #7a3b12; font-weight: 700; }',
      '.ep-mk-pill.goal { background: #e7f0e6; border-color: #b7ceb7; color: #244a2a; }',
      '.ep-mk-pill.tel { background: #efe7d7; border-color: #d7c7ad; color: #3a342a; }',
      '.ep-mk-pill.unk { background: #f4efe4; border-color: #e0d6c2; color: #8a7f6c; }',
      '.ep-mk-pill.ret { background: #fbe8e4; border-color: #dca59b; color: #8d2f24; }',
      '.ep-mk-pill.dep { background: #e6eef5; border-color: #b7cadb; color: #2b4a66; }',
      '.ep-mk-pill.blk { background: #fbe8e4; border-color: #dca59b; color: #8d2f24; }',
      '.ep-wtag {',
      '  font: 600 10px var(--font-mono, monospace); padding: 1.5px 6px; border-radius: 999px;',
      '  border: 1px solid #ddd1ba; background: #efe7d7; color: var(--muted, #655d4e); white-space: nowrap; flex-shrink: 0;',
      '}',
      '.ep-wtag.done { background: #e7f0e6; border-color: #b7ceb7; color: #244a2a; }',
      '.ep-wtag.run  { background: #f9ecdc; border-color: #dfbe98; color: #7a4217; }',
      '.ep-wtag.asgn { background: #e6eef5; border-color: #b7cadb; color: #2b4a66; }',
      '.ep-roles-chips { display: flex; flex-wrap: wrap; gap: 6px; }',
      '.ep-rchip {',
      '  display: inline-flex; align-items: center; gap: 5px;',
      '  padding: 3.5px 8px; border-radius: 8px; background: var(--card, #fffdf8);',
      '  border: 1px solid #e2d7c2; font-size: 11px; color: var(--ink, #242019);',
      '}',
      '.ep-rchip .mono { color: var(--muted, #655d4e); font-size: 10px; }'
    ].join('\n');
    var style = document.createElement('style');
    style.id = 'v3-ep-style';
    style.textContent = css;
    document.head.appendChild(style);
  }

  // ---- Shared tooltip ----
  var tipEl = null;
  function ensureTip() {
    if (!tipEl && typeof document !== 'undefined') {
      tipEl = document.getElementById('ep-tip');
      if (!tipEl) {
        tipEl = document.createElement('div');
        tipEl.id = 'ep-tip';
        tipEl.className = 'ep-tip';
        tipEl.hidden = true;
        document.body.appendChild(tipEl);
      }
    }
    return tipEl;
  }

  function bindTips(container) {
    if (!container) return;
    var tip = ensureTip();
    if (!tip) return;
    var els = container.querySelectorAll('[data-ep-tip]');
    for (var i = 0; i < els.length; i += 1) {
      (function (el) {
        el.addEventListener('pointermove', function (ev) {
          var raw = el.getAttribute('data-ep-tip');
          if (!raw) return;
          var parts = raw.split('|');
          tip.innerHTML = '<strong>' + esc(parts[0]) + '</strong>' + parts.slice(1).map(function (l) {
            return '<div>' + esc(l) + '</div>';
          }).join('');
          tip.hidden = false;
          var tw = tip.offsetWidth || 220;
          var th = tip.offsetHeight || 60;
          tip.style.left = Math.min((root.innerWidth || 1280) - tw - 12, ev.clientX + 14) + 'px';
          tip.style.top = Math.max(12, ev.clientY - th - 12) + 'px';
        });
        el.addEventListener('pointerleave', function () { tip.hidden = true; });
        el.addEventListener('blur', function () { tip.hidden = true; });
      })(els[i]);
    }
  }

  // ---- State adapters (strictly dynamic from window.FORMA_V3_STATE) ----
  function resolveState(stateArg) {
    return (stateArg && typeof stateArg === 'object')
      ? stateArg
      : ((root.FORMA_V3_STATE && typeof root.FORMA_V3_STATE === 'object') ? root.FORMA_V3_STATE : {});
  }

  function getEconomyData(state) {
    var S = resolveState(state);
    var E = (S.economy && typeof S.economy === 'object') ? S.economy : {};
    var sum = (S.summary && typeof S.summary === 'object') ? S.summary : {};
    var proj = (S.project && typeof S.project === 'object') ? S.project : {};
    var T = (E.totals && typeof E.totals === 'object') ? E.totals : {};

    var cardsTotal = num(T.cardsTotal != null ? T.cardsTotal : sum.totalCards);
    var cardsDone = num(T.cardsDone != null ? T.cardsDone : sum.doneCards);
    var cardsActive = num(T.cardsActive != null ? T.cardsActive : (sum.activeCards != null ? sum.activeCards : Math.max(0, cardsTotal - cardsDone)));
    var tokensTotal = num(T.tokensTotal != null ? T.tokensTotal : sum.totalTokens);
    var cacheReadTokens = num(T.cacheReadTokens != null ? T.cacheReadTokens : sum.totalCacheRead);
    var cacheSharePct = num(T.cacheSharePct != null ? T.cacheSharePct : sum.cacheSharePct);
    var tariffUsdEst = num(T.tariffUsdEst != null ? T.tariffUsdEst : sum.tariffUsdEst);
    var hoursTotal = num(T.hoursTotal != null ? T.hoursTotal : sum.hoursTotal);
    var secondsTotal = num(T.secondsTotal != null ? T.secondsTotal : Math.round(hoursTotal * 3600));
    var attemptsTotal = num(T.attemptsTotal != null ? T.attemptsTotal : sum.totalAttempts);
    var cardsWithSpend = num(T.cardsWithSpend != null ? T.cardsWithSpend : (tokensTotal > 0 ? cardsTotal : 0));

    var byEngine = Array.isArray(E.byEngine) ? E.byEngine.map(function (e) {
      return {
        engine: e.engine || e.name || 'unknown',
        plan: e.plan || 'unknown',
        priceClass: e.priceClass || 'unknown',
        cards: num(e.cards),
        attempts: num(e.attempts),
        tokens: num(e.tokens),
        cacheRead: num(e.cacheRead),
        cacheSharePct: e.cacheSharePct != null ? num(e.cacheSharePct) : null,
        seconds: num(e.seconds),
        avgSeconds: e.avgSeconds != null ? num(e.avgSeconds) : null,
        recordedUsd: num(e.recordedUsd),
        estUsd: num(e.estUsd != null ? e.estUsd : e.usd)
      };
    }) : [];

    var byWave = Array.isArray(E.byWave) && E.byWave.length ? E.byWave.slice() : (Array.isArray(S.waves) ? S.waves.map(function (w) {
      var tot = num(w.total);
      var dn = num(w.done);
      return {
        wave: w.id || w.name || 'unassigned',
        cardsTotal: tot,
        cardsDone: dn,
        cardsActive: w.active != null ? num(w.active) : Math.max(0, tot - dn),
        cardsWithSpend: num(w.tokens) > 0 ? tot : 0,
        attempts: num(w.attempts),
        retries: num(w.retries),
        tokens: num(w.tokens),
        cacheRead: num(w.cacheRead),
        seconds: num(w.seconds),
        estUsd: num(w.estUsd),
        avgTokensPerCard: tot ? Math.round(num(w.tokens) / tot) : 0,
        avgUsdPerCard: tot ? num(w.estUsd) / tot : 0,
        cacheSharePct: w.cacheSharePct != null ? num(w.cacheSharePct) : null,
        topEpic: w.topEpic || ''
      };
    }) : []);

    var byContourSrc = Array.isArray(E.byContour) && E.byContour.length
      ? E.byContour.slice()
      : (Array.isArray(E.byRoute) && E.byRoute.length ? E.byRoute.slice() : null);
    var byRoute = byContourSrc || (Array.isArray(S.routes) ? S.routes.map(function (r) {
      var tot = num(r.total != null ? r.total : r.count);
      var dn = num(r.done != null ? r.done : tot);
      var key = r.contour || r.route || r.id || (r.epicNum ? ('epic-' + r.epicNum) : 'unassigned');
      var bm = contourMetaByKey(key);
      return {
        contour: key,
        route: key,
        epicNum: r.epicNum || (bm ? bm.num : null),
        contourClass: r.contourClass || (bm ? bm.contourClass : 'unassigned'),
        label: r.label || routeShortLabel(key),
        cardsTotal: tot,
        cardsDone: dn,
        cardsWithSpend: num(r.tokens) > 0 ? tot : 0,
        attempts: num(r.attempts),
        returns: num(r.returns),
        tokens: num(r.tokens),
        seconds: num(r.seconds),
        estUsd: num(r.estUsd),
        avgTokensPerCard: r.avgTokensPerCard != null ? num(r.avgTokensPerCard) : (tot ? Math.round(num(r.tokens) / tot) : 0),
        avgUsdPerCard: tot ? num(r.estUsd) / tot : 0,
        avgAttemptsPerCard: tot ? num(r.attempts) / tot : 0,
        returnRatePct: num(r.returnRatePct)
      };
    }) : []);

    var byContourClass = Array.isArray(E.byContourClass) && E.byContourClass.length
      ? E.byContourClass.slice()
      : CONTOUR_CLASSES_V2.map(function (cls) {
        var rows = byRoute.filter(function (r) {
          var bm = contourMetaByKey(r.contour || r.route);
          var rc = r.contourClass || (bm ? bm.contourClass : '');
          return rc === cls.id;
        });
        var crd = rows.reduce(function (a, r) { return a + num(r.cardsTotal); }, 0);
        var dn = rows.reduce(function (a, r) { return a + num(r.cardsDone); }, 0);
        var tok = rows.reduce(function (a, r) { return a + num(r.tokens); }, 0);
        var usd = rows.reduce(function (a, r) { return a + num(r.estUsd); }, 0);
        var sec = rows.reduce(function (a, r) { return a + num(r.seconds); }, 0);
        return {
          contourClass: cls.id,
          cardsTotal: crd,
          cardsDone: dn,
          cardsActive: Math.max(0, crd - dn),
          tokens: tok,
          estUsd: usd,
          seconds: sec
        };
      });

    return {
      generatedAt: E.generatedAt || (S.generatedAt ? String(S.generatedAt).slice(0, 16).replace('T', ' ') : '\u2014'),
      totals: {
        cardsTotal: cardsTotal,
        cardsDone: cardsDone,
        cardsActive: cardsActive,
        cardsWorked: num(T.cardsWorked != null ? T.cardsWorked : cardsTotal),
        cardsWithSpend: cardsWithSpend,
        attemptsTotal: attemptsTotal,
        tokensTotal: tokensTotal,
        cacheReadTokens: cacheReadTokens,
        workTokens: num(T.workTokens),
        cacheSharePct: cacheSharePct,
        tariffUsdEst: tariffUsdEst,
        recordedUsd: num(T.recordedUsd),
        secondsTotal: secondsTotal,
        hoursTotal: hoursTotal,
        avgTokensPerCard: num(T.avgTokensPerCard != null ? T.avgTokensPerCard : (cardsWithSpend ? Math.round(tokensTotal / cardsWithSpend) : 0)),
        avgUsdPerCard: num(T.avgUsdPerCard != null ? T.avgUsdPerCard : (cardsWithSpend ? tariffUsdEst / cardsWithSpend : 0)),
        avgTokensPerAttempt: num(T.avgTokensPerAttempt != null ? T.avgTokensPerAttempt : (attemptsTotal ? Math.round(tokensTotal / attemptsTotal) : 0)),
        avgSecondsPerAttempt: num(T.avgSecondsPerAttempt != null ? T.avgSecondsPerAttempt : (attemptsTotal ? Math.round(secondsTotal / attemptsTotal) : 0)),
        covTokCardsPct: num(T.covTokCardsPct),
        covTokAttemptsPct: T.covTokAttemptsPct != null ? num(T.covTokAttemptsPct) : null,
        covTimeAttemptsPct: T.covTimeAttemptsPct != null ? num(T.covTimeAttemptsPct) : null,
        attemptsKnownTokens: num(T.attemptsKnownTokens),
        attemptsUnknownTokens: num(T.attemptsUnknownTokens != null ? T.attemptsUnknownTokens : (E.coverage && E.coverage.attemptsTokensUnknown)),
        blindSpots: num(T.blindSpots != null ? T.blindSpots : (E.coverage && E.coverage.blindSpotCount)),
        retriesTotal: num(T.retriesTotal),
        retryTokens: num(T.retryTokens),
        retrySharePct: num(T.retrySharePct),
        paretoTop10PctShare: num(T.paretoTop10PctShare != null ? T.paretoTop10PctShare : sum.paretoTop10PctShare),
        paretoTop10Count: num(T.paretoTop10Count),
        modelsInRegistry: num(T.modelsInRegistry != null ? T.modelsInRegistry : proj.modelsCount),
        providersInRegistry: num(T.providersInRegistry != null ? T.providersInRegistry : proj.providersCount),
        ledgerCalls: num(T.ledgerCalls),
        ledgerUsdEst: num(T.ledgerUsdEst)
      },
      notes: (E.notes && typeof E.notes === 'object') ? E.notes : {},
      coverage: (E.coverage && typeof E.coverage === 'object') ? E.coverage : {},
      byWave: byWave,
      byEpic: Array.isArray(E.byEpic) ? E.byEpic : [],
      byNode: Array.isArray(E.byNode) ? E.byNode : [],
      byEngine: byEngine,
      byPlan: Array.isArray(E.byPlan) ? E.byPlan : [],
      byContourClass: byContourClass,
      byRoute: byRoute,
      byRole: Array.isArray(E.byRole) ? E.byRole : [],
      ledgerModels: Array.isArray(E.ledgerModels) ? E.ledgerModels : [],
      byWeek: Array.isArray(E.byWeek) ? E.byWeek : [],
      byMonth: Array.isArray(E.byMonth) ? E.byMonth : [],
      topCards: Array.isArray(E.topCards) ? E.topCards : []
    };
  }

  function buildWavesModel(state, Econ) {
    var S = resolveState(state);
    var cards = Array.isArray(S.cards) ? S.cards : [];
    var cardsByWave = {};
    for (var i = 0; i < cards.length; i += 1) {
      var c = cards[i];
      var w = String(c.wave || '').toLowerCase().trim();
      if (!w || w === 'none' || w === 'null' || w === 'undefined') w = 'unassigned';
      if (!cardsByWave[w]) cardsByWave[w] = [];
      cardsByWave[w].push(c);
    }

    var waveMap = {};
    function ensure(id) {
      var k = String(id || 'unassigned').toLowerCase();
      if (!waveMap[k]) {
        waveMap[k] = {
          id: k,
          label: waveShort(k),
          title: waveHuman(k),
          kind: (k === 'unassigned' || k === 'solo') ? 'solo' : 'wave',
          total: 0, done: 0, run: 0, assigned: 0, backlog: 0,
          tokens: 0, estUsd: 0, attempts: 0, retries: 0, topEpic: '',
          tasks: []
        };
      }
      return waveMap[k];
    }

    // 1. Seed from state.waves
    if (Array.isArray(S.waves)) {
      for (var j = 0; j < S.waves.length; j += 1) {
        var rw = S.waves[j];
        var wId = String(rw.id || rw.name || 'unassigned').toLowerCase();
        var obj = ensure(wId);
        obj.title = rw.name && !/^wave-\d+$/i.test(rw.name) ? rw.name : waveHuman(wId);
        obj.total = num(rw.total || (Array.isArray(rw.cards) ? rw.cards.length : 0));
        obj.done = num(rw.done);
        obj.run = rw.active != null ? num(rw.active) : Math.max(0, obj.total - obj.done);
        obj.tokens = num(rw.tokens);
        obj.estUsd = num(rw.estUsd);
        obj.attempts = num(rw.attempts);
        obj.retries = num(rw.retries);
        obj.topEpic = rw.topEpic || obj.topEpic;
      }
    }

    // 2. Enrich from Econ.byWave
    if (Econ && Array.isArray(Econ.byWave)) {
      for (var k = 0; k < Econ.byWave.length; k += 1) {
        var ew = Econ.byWave[k];
        var wObj = ensure(ew.wave);
        if (!wObj.total) {
          wObj.total = num(ew.cardsTotal);
          wObj.done = num(ew.cardsDone);
          wObj.run = num(ew.cardsActive);
        }
        wObj.tokens = num(ew.tokens);
        wObj.estUsd = num(ew.estUsd);
        wObj.attempts = num(ew.attempts);
        wObj.retries = num(ew.retries);
        wObj.topEpic = ew.topEpic || wObj.topEpic;
      }
    }

    // 3. Reconcile exact 4-stage counts and tasks from state.cards
    var waveKeys = Object.keys(cardsByWave);
    for (var m = 0; m < waveKeys.length; m += 1) {
      var wk = waveKeys[m];
      var list = cardsByWave[wk];
      if (!list.length) continue;
      var target = ensure(wk);
      var d = 0, r = 0, a = 0, b = 0;
      var mapped = list.map(function (card) {
        var st = normalizeCardState(card.status);
        if (st === 'done') d += 1;
        else if (st === 'run') r += 1;
        else if (st === 'asgn') a += 1;
        else b += 1;
        var epN = extractEpicNum(card.epic);
        return {
          code: card.code || card.id || 'card',
          title: card.title || card.id || '',
          state: st,
          who: card.assignee || (epN ? ('E' + epN) : '')
        };
      });
      target.total = mapped.length;
      target.done = d;
      target.run = r;
      target.assigned = a;
      target.backlog = b;
      var ord = { run: 0, asgn: 1, backlog: 2, done: 3 };
      mapped.sort(function (x, y) {
        var ox = ord[x.state] != null ? ord[x.state] : 9;
        var oy = ord[y.state] != null ? ord[y.state] : 9;
        return ox - oy;
      });
      target.tasks = mapped;
    }

    // 4. Add standalone summary bucket if present in summary.standalone and not in waveMap
    if (S.summary && S.summary.standalone && num(S.summary.standalone.total) > 0 && !waveMap.unassigned) {
      var solo = ensure('unassigned');
      solo.total = num(S.summary.standalone.total);
      solo.done = num(S.summary.standalone.done);
      solo.run = num(S.summary.standalone.active);
    }

    // 5. Enrich empty wave drawers from topCards if cards[] was omitted (e.g. compact snapshot)
    if (Econ && Array.isArray(Econ.topCards)) {
      for (var t = 0; t < Econ.topCards.length; t += 1) {
        var tc = Econ.topCards[t];
        var tk = String(tc.wave || 'unassigned').toLowerCase();
        if (waveMap[tk] && waveMap[tk].tasks.length < 12) {
          var exists = waveMap[tk].tasks.some(function (x) { return x.code === tc.code; });
          if (!exists) {
            waveMap[tk].tasks.push({
              code: tc.code,
              title: String(tc.title || tc.code).replace(/^card-\d+\s*[\u00b7\-]\s*/i, ''),
              state: waveMap[tk].run > 0 ? 'run' : 'done',
              who: tc.route || ''
            });
          }
        }
      }
    }

    var waves = Object.keys(waveMap).map(function (key) {
      var w = waveMap[key];
      w.active = w.backlog + w.assigned + w.run;
      w.status = w.run > 0 ? 'run' : (w.assigned > 0 ? 'asgn' : (w.backlog > 0 ? 'backlog' : 'done'));
      w.completionPct = w.total ? Math.round((w.done / w.total) * 100) : 100;
      return w;
    });
    waves.sort(function (a, b) {
      if (a.kind === 'solo' && b.kind !== 'solo') return -1;
      if (b.kind === 'solo' && a.kind !== 'solo') return 1;
      return waveSortNum(a.id) - waveSortNum(b.id);
    });

    var stages = { backlog: 0, assigned: 0, run: 0, done: 0 };
    if (S.summary && S.summary.byStatus) {
      var bs = S.summary.byStatus;
      stages = {
        backlog: num(bs.backlog),
        assigned: num(bs.assigned),
        run: num(bs.inProgress != null ? bs.inProgress : bs.run) + num(bs.review),
        done: num(bs.done)
      };
    } else {
      for (var wi = 0; wi < waves.length; wi += 1) {
        stages.backlog += waves[wi].backlog;
        stages.assigned += waves[wi].assigned;
        stages.run += waves[wi].run;
        stages.done += waves[wi].done;
      }
    }

    return { waves: waves, stages: stages };
  }

  // ---- SVG Chart Builders ----
  function niceMax(v) {
    if (!isFinite(v) || v <= 0) return 10;
    var p = Math.pow(10, Math.floor(Math.log(v) / Math.LN10));
    var f = v / p;
    if (f <= 1.2) return 1.2 * p;
    if (f <= 1.5) return 1.5 * p;
    if (f <= 2) return 2 * p;
    if (f <= 3) return 3 * p;
    if (f <= 5) return 5 * p;
    if (f <= 8) return 8 * p;
    return 10 * p;
  }

  function buildBarChartSvg(items, opts) {
    var W = opts.width || 620;
    var H = opts.height || 215;
    var ml = opts.ml || 56;
    var mr = opts.mr || 16;
    var mt = opts.mt || 18;
    var mb = opts.mb || 40;
    var pw = W - ml - mr;
    var ph = H - mt - mb;
    if (!items.length) {
      return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img"><text x="' + (W / 2) + '" y="' + (H / 2) + '" text-anchor="middle" fill="#655d4e" font-size="12">' + esc(tr('v3.ep.noDataFilter', 'No data for the selected filter')) + '</text></svg>';
    }
    var maxRaw = 0;
    for (var i = 0; i < items.length; i += 1) {
      if (num(items[i].value) > maxRaw) maxRaw = num(items[i].value);
    }
    var maxV = niceMax(maxRaw || 1);
    var step = pw / items.length;
    var bw = Math.max(8, Math.min(44, step * 0.62));
    var yOf = function (v) { return mt + ph - (Math.max(0, num(v)) / maxV) * ph; };
    var fmt = opts.fmt || fmtTok;

    var g = '';
    for (var gi = 0; gi <= 4; gi += 1) {
      var val = (maxV / 4) * gi;
      var gy = yOf(val);
      g += '<line x1="' + ml + '" y1="' + gy.toFixed(1) + '" x2="' + (W - mr) + '" y2="' + gy.toFixed(1) + '" stroke="#e6dcc8" stroke-width="1"/>';
      g += '<text x="' + (ml - 7) + '" y="' + (gy + 3.5).toFixed(1) + '" text-anchor="end" fill="#655d4e" font-size="9.5" font-family="IBM Plex Mono, monospace">' + esc(fmt(val)) + '</text>';
    }

    if (opts.avgLine != null && opts.avgLine > 0 && opts.avgLine <= maxV) {
      var ay = yOf(opts.avgLine);
      g += '<line x1="' + ml + '" y1="' + ay.toFixed(1) + '" x2="' + (W - mr) + '" y2="' + ay.toFixed(1) + '" stroke="#b85c2d" stroke-width="1.2" stroke-dasharray="4 3"/>';
      g += '<text x="' + (W - mr - 2) + '" y="' + (ay - 4).toFixed(1) + '" text-anchor="end" fill="#b85c2d" font-size="9" font-family="IBM Plex Mono, monospace">' + esc(tr('v3.ep.unit.avg', 'avg') + ' ' + fmt(opts.avgLine)) + '</text>';
    }

    for (var bi = 0; bi < items.length; bi += 1) {
      var d = items[bi];
      var cx = ml + step * bi + step / 2;
      var x = cx - bw / 2;
      var y = yOf(d.value);
      var h = Math.max(d.value > 0 ? 3 : 0, mt + ph - y);
      var fill = d.color || '#315939';
      var op = d.dim ? 0.32 : 1;
      var stroke = d.active ? ' stroke="#242019" stroke-width="1.8"' : '';
      g += '<rect class="ep-svg-hit" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="3.5" fill="' + fill + '" opacity="' + op + '"' + stroke + ' data-ep-tip="' + esc(d.tip || '') + '"' + (d.actionAttr ? (' ' + d.actionAttr) : '') + '/>';
      if (d.topLabel) {
        g += '<text x="' + cx.toFixed(1) + '" y="' + Math.max(11, y - 4).toFixed(1) + '" text-anchor="middle" fill="#242019" font-size="8.5" font-weight="600" font-family="IBM Plex Mono, monospace">' + esc(d.topLabel) + '</text>';
      }
      g += '<text x="' + cx.toFixed(1) + '" y="' + (H - mb + 14).toFixed(1) + '" text-anchor="middle" fill="' + (d.active ? '#242019' : '#655d4e') + '" font-size="9.5" font-weight="' + (d.active ? 700 : 500) + '" font-family="IBM Plex Mono, monospace">' + esc(d.label) + '</text>';
      if (d.subLabel) {
        g += '<text x="' + cx.toFixed(1) + '" y="' + (H - mb + 26).toFixed(1) + '" text-anchor="middle" fill="#8d8372" font-size="8.3" font-family="IBM Plex Mono, monospace">' + esc(d.subLabel) + '</text>';
      }
    }

    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opts.aria || 'Chart') + '">' + g + '</svg>';
  }

  function buildLineAreaSvg(items, opts) {
    var W = opts.width || 560;
    var H = opts.height || 215;
    var ml = opts.ml || 56;
    var mr = opts.mr || 18;
    var mt = opts.mt || 20;
    var mb = opts.mb || 34;
    var pw = W - ml - mr;
    var ph = H - mt - mb;
    if (!items.length) {
      return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img"><text x="' + (W / 2) + '" y="' + (H / 2) + '" text-anchor="middle" fill="#655d4e" font-size="12">' + esc(tr('v3.ep.noData', 'No data')) + '</text></svg>';
    }
    var maxItem = 1;
    for (var i = 0; i < items.length; i += 1) {
      if (num(items[i].value) > maxItem) maxItem = num(items[i].value);
    }
    var maxV = opts.maxFixed != null ? opts.maxFixed : niceMax(maxItem);
    var minV = opts.minFixed != null ? opts.minFixed : 0;
    var range = Math.max(1e-6, maxV - minV);
    var xOf = function (idx) { return items.length === 1 ? ml + pw / 2 : ml + (pw / (items.length - 1)) * idx; };
    var yOf = function (v) { return mt + ph - ((num(v) - minV) / range) * ph; };
    var fmt = opts.fmt || fmtTok;
    var color = opts.color || '#315939';
    var fillCol = opts.fill || 'rgba(49,89,57,0.14)';

    var g = '';
    for (var gi = 0; gi <= 4; gi += 1) {
      var val = minV + (range / 4) * gi;
      var gy = yOf(val);
      g += '<line x1="' + ml + '" y1="' + gy.toFixed(1) + '" x2="' + (W - mr) + '" y2="' + gy.toFixed(1) + '" stroke="#e6dcc8" stroke-width="1"/>';
      g += '<text x="' + (ml - 7) + '" y="' + (gy + 3.5).toFixed(1) + '" text-anchor="end" fill="#655d4e" font-size="9.5" font-family="IBM Plex Mono, monospace">' + esc(fmt(val)) + '</text>';
    }

    if (opts.refLine != null) {
      var ry = yOf(opts.refLine);
      g += '<line x1="' + ml + '" y1="' + ry.toFixed(1) + '" x2="' + (W - mr) + '" y2="' + ry.toFixed(1) + '" stroke="#b85c2d" stroke-width="1.2" stroke-dasharray="4 3"/>';
      g += '<text x="' + (W - mr - 2) + '" y="' + (ry - 4).toFixed(1) + '" text-anchor="end" fill="#b85c2d" font-size="9" font-family="IBM Plex Mono, monospace">' + esc(opts.refLabel || fmt(opts.refLine)) + '</text>';
    }

    var pts = items.map(function (d, idx) { return xOf(idx).toFixed(1) + ',' + yOf(d.value).toFixed(1); });
    var areaD = 'M ' + xOf(0).toFixed(1) + ',' + (mt + ph).toFixed(1) + ' L ' + pts.join(' L ') + ' L ' + xOf(items.length - 1).toFixed(1) + ',' + (mt + ph).toFixed(1) + ' Z';
    g += '<path d="' + areaD + '" fill="' + fillCol + '"/>';
    g += '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + color + '" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"/>';

    for (var pi = 0; pi < items.length; pi += 1) {
      var d = items[pi];
      var cx = xOf(pi);
      var cy = yOf(d.value);
      g += '<circle class="ep-svg-hit" cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="4.5" fill="#fffdf8" stroke="' + color + '" stroke-width="2" data-ep-tip="' + esc(d.tip || '') + '"/>';
      if (d.topLabel) {
        g += '<text x="' + cx.toFixed(1) + '" y="' + Math.max(12, cy - 8).toFixed(1) + '" text-anchor="middle" fill="#242019" font-size="8.7" font-weight="600" font-family="IBM Plex Mono, monospace">' + esc(d.topLabel) + '</text>';
      }
      g += '<text x="' + cx.toFixed(1) + '" y="' + (H - mb + 15).toFixed(1) + '" text-anchor="middle" fill="#655d4e" font-size="9.2" font-family="IBM Plex Mono, monospace">' + esc(d.label) + '</text>';
    }

    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opts.aria || 'Line chart') + '">' + g + '</svg>';
  }

  function buildDonutSvg(slices, centerTop, centerBot) {
    var S = 156, cx = 78, cy = 78, r = 56, sw = 22;
    var total = 0;
    for (var i = 0; i < slices.length; i += 1) total += Math.max(0, num(slices[i].value));
    if (!total) {
      return '<svg viewBox="0 0 ' + S + ' ' + S + '" width="' + S + '" height="' + S + '"><circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="#e5dac6" stroke-width="' + sw + '"/><text x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle" font-size="11" fill="#655d4e">' + esc(tr('v3.ep.none', 'none')) + '</text></svg>';
    }
    var circ = 2 * Math.PI * r;
    var offset = 0;
    var body = '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="#ebe2cf" stroke-width="' + sw + '"/>';
    for (var si = 0; si < slices.length; si += 1) {
      var s = slices[si];
      var v = Math.max(0, num(s.value));
      if (!v) continue;
      var len = (v / total) * circ;
      body += '<circle class="ep-svg-hit" cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + s.color + '" stroke-width="' + sw + '" stroke-dasharray="' + len.toFixed(2) + ' ' + circ.toFixed(2) + '" stroke-dashoffset="' + (-offset).toFixed(2) + '" transform="rotate(-90 ' + cx + ' ' + cy + ')" data-ep-tip="' + esc(s.tip || '') + '"/>';
      offset += len;
    }
    body += '<text x="' + cx + '" y="' + (cy - 3) + '" text-anchor="middle" font-size="14" font-weight="700" font-family="IBM Plex Mono, monospace" fill="#242019">' + esc(centerTop) + '</text>';
    body += '<text x="' + cx + '" y="' + (cy + 13) + '" text-anchor="middle" font-size="9.5" fill="#655d4e">' + esc(centerBot) + '</text>';
    return '<svg viewBox="0 0 ' + S + ' ' + S + '" width="' + S + '" height="' + S + '" role="img">' + body + '</svg>';
  }

  function buildHorizBarSvg(items, opts) {
    var W = opts.width || 560;
    var rowH = opts.rowH || 24;
    var ml = opts.ml || 148;
    var mr = opts.mr || 78;
    var mt = 10;
    var H = Math.max(80, mt + items.length * rowH + 10);
    if (!items.length) {
      return '<svg viewBox="0 0 ' + W + ' 80"><text x="' + (W / 2) + '" y="44" text-anchor="middle" fill="#655d4e" font-size="12">' + esc(tr('v3.ep.noData', 'No data')) + '</text></svg>';
    }
    var maxV = 1e-6;
    for (var i = 0; i < items.length; i += 1) {
      if (num(items[i].value) > maxV) maxV = num(items[i].value);
    }
    var pw = W - ml - mr;
    var g = '';
    for (var ri = 0; ri < items.length; ri += 1) {
      var d = items[ri];
      var y = mt + ri * rowH;
      var barW = Math.max(d.value > 0 ? 3 : 0, (num(d.value) / maxV) * pw);
      var op = d.dim ? 0.32 : 1;
      var lbl = String(d.label || '');
      if (lbl.length > 23) lbl = lbl.slice(0, 22) + '\u2026';
      g += '<g class="ep-svg-hit" data-ep-tip="' + esc(d.tip || '') + '"' + (d.actionAttr ? (' ' + d.actionAttr) : '') + '>';
      g += '<text x="' + (ml - 8) + '" y="' + (y + 14.5) + '" text-anchor="end" font-size="10.2" font-weight="' + (d.active ? 700 : 500) + '" fill="' + (d.active ? '#b85c2d' : '#242019') + '">' + esc(lbl) + '</text>';
      g += '<rect x="' + ml + '" y="' + (y + 4) + '" width="' + pw + '" height="13" rx="4" fill="#ece3d1"/>';
      g += '<rect x="' + ml + '" y="' + (y + 4) + '" width="' + barW.toFixed(1) + '" height="13" rx="4" fill="' + (d.color || '#315939') + '" opacity="' + op + '"/>';
      if (d.value2 > 0) {
        var b2 = Math.max(2, (num(d.value2) / maxV) * pw);
        g += '<rect x="' + ml + '" y="' + (y + 4) + '" width="' + b2.toFixed(1) + '" height="13" rx="4" fill="' + (d.color2 || '#2f8f54') + '" opacity="' + op + '"/>';
      }
      g += '<text x="' + (ml + pw + 7) + '" y="' + (y + 14.5) + '" font-size="10" font-weight="600" font-family="IBM Plex Mono, monospace" fill="#242019">' + esc(d.rightLabel || '') + '</text>';
      g += '</g>';
    }
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opts.aria || 'Horizontal bar chart') + '">' + g + '</svg>';
  }

  // =========================================================================
  // 1. ECONOMY TAB (#view-economy)
  // =========================================================================
  var econState = {
    metric: 'tokens',
    harness: 'all',
    node: 'all',
    wave: 'all',
    period: 'all',
    trendMode: 'waves',
    mpMode: 'harnesses',
    unitMode: 'routes',
    tblTab: 'models',
    tblSearch: '',
    sortCol: 'totalTokens',
    sortDir: 'desc',
    hlKey: null
  };

  function getMergedNodesList(E) {
    var map = {};
    for (var i = 0; i < ALL_NODES.length; i += 1) {
      var nm = ALL_NODES[i];
      map[nm] = {
        node: nm,
        isCore: CORE_NODES.indexOf(nm) !== -1,
        group: CORE_NODES.indexOf(nm) !== -1 ? tr('v3.ep.node.coreGroup', '5 core nodes') : tr('v3.ep.node.helperGroup', '5 helpers'),
        cards: 0, attempts: 0, tokens: 0, cacheRead: 0, cacheSharePct: null,
        seconds: 0, avgSeconds: 0, estUsd: 0, avgTokensPerCard: 0, avgUsdPerCard: 0, covTokPct: 0
      };
    }
    var src = E.byNode || [];
    for (var j = 0; j < src.length; j += 1) {
      var n = src[j];
      var k = normNodeName(n.node);
      if (!map[k]) {
        map[k] = {
          node: k, isCore: false, group: tr('v3.ep.node.other', 'Other'),
          cards: 0, attempts: 0, tokens: 0, cacheRead: 0, cacheSharePct: null,
          seconds: 0, avgSeconds: 0, estUsd: 0, avgTokensPerCard: 0, avgUsdPerCard: 0, covTokPct: 0
        };
      }
      map[k].cards += num(n.cards);
      map[k].attempts += num(n.attempts);
      map[k].tokens += num(n.tokens);
      map[k].cacheRead += num(n.cacheRead);
      map[k].seconds += num(n.seconds);
      map[k].estUsd += num(n.estUsd);
      if (n.cacheSharePct != null) map[k].cacheSharePct = num(n.cacheSharePct);
      map[k].covTokPct = Math.max(map[k].covTokPct, num(n.covTokPct));
    }
    return Object.keys(map).map(function (key) {
      var x = map[key];
      x.avgSeconds = x.attempts ? Math.round(x.seconds / x.attempts) : 0;
      x.avgTokensPerCard = x.cards ? Math.round(x.tokens / x.cards) : 0;
      x.avgUsdPerCard = x.cards ? x.estUsd / x.cards : 0;
      return x;
    });
  }

  function buildDynamicHarnesses(byEngine) {
    return (byEngine || []).map(function (e, idx) {
      return {
        id: e.engine,
        label: e.engine,
        color: PALETTE[idx % PALETTE.length],
        engines: [e.engine],
        cards: num(e.cards),
        attempts: num(e.attempts),
        tokens: num(e.tokens),
        cacheRead: num(e.cacheRead),
        seconds: num(e.seconds),
        estUsd: num(e.estUsd)
      };
    });
  }

  function buildEconTable(E, nodesList) {
    var tab = econState.tblTab;
    var q = econState.tblSearch.trim().toLowerCase();
    var cols = [];
    var rows = [];

    if (tab === 'models') {
      cols = [
        { k: 'model', l: tr('v3.ep.col.model', 'Model') },
        { k: 'engine', l: tr('v3.ep.col.engine', 'Engine') },
        { k: 'provider', l: tr('v3.ep.col.provider', 'Provider') },
        { k: 'priceClass', l: tr('v3.ep.col.class', 'Class') },
        { k: 'calls', l: tr('v3.ep.col.calls', 'Calls'), num: true },
        { k: 'totalTokens', l: tr('v3.ep.col.tokens', 'Tokens'), num: true },
        { k: 'cacheSharePct', l: tr('v3.ep.col.cachePct', 'Cache %'), num: true },
        { k: 'estUsd', l: tr('v3.ep.col.tariffUsd', 'Tariff ($)'), num: true }
      ];
      rows = (E.ledgerModels || []).map(function (x) {
        return Object.assign({ _id: x.model + ':' + x.provider }, x);
      });
    } else if (tab === 'engines') {
      cols = [
        { k: 'engine', l: tr('v3.ep.col.engine', 'Engine') },
        { k: 'plan', l: tr('v3.ep.col.plan', 'Plan / tier') },
        { k: 'priceClass', l: tr('v3.ep.col.class', 'Class') },
        { k: 'cards', l: tr('v3.ep.col.tasks', 'Tasks'), num: true },
        { k: 'attempts', l: tr('v3.ep.col.attempts', 'Attempts'), num: true },
        { k: 'tokens', l: tr('v3.ep.col.tokens', 'Tokens'), num: true },
        { k: 'cacheSharePct', l: tr('v3.ep.col.cachePct', 'Cache %'), num: true },
        { k: 'avgSeconds', l: tr('v3.ep.col.avgTime', 'Avg time'), num: true },
        { k: 'estUsd', l: tr('v3.ep.col.tariffUsd', 'Tariff ($)'), num: true }
      ];
      rows = (E.byEngine || []).map(function (x) {
        return Object.assign({ _id: x.engine }, x);
      });
    } else if (tab === 'roles') {
      cols = [
        { k: 'role', l: tr('v3.ep.col.role', 'Role') },
        { k: 'isNode', l: tr('v3.ep.col.type', 'Type') },
        { k: 'cards', l: tr('v3.ep.col.tasks', 'Tasks'), num: true },
        { k: 'okRatePct', l: tr('v3.ep.col.firstTryPct', '1st try %'), num: true },
        { k: 'retries', l: tr('v3.ep.col.retries', 'Retries'), num: true },
        { k: 'tokens', l: tr('v3.ep.col.tokens', 'Tokens'), num: true },
        { k: 'avgTokens', l: tr('v3.ep.col.avgPerTask', 'Avg / task'), num: true },
        { k: 'avgDurationS', l: tr('v3.ep.col.avgTime', 'Avg time'), num: true },
        { k: 'estUsd', l: tr('v3.ep.col.tariffUsd', 'Tariff ($)'), num: true }
      ];
      rows = (E.byRole || []).map(function (x) {
        return Object.assign({ _id: x.role }, x);
      });
    } else if (tab === 'nodes') {
      cols = [
        { k: 'node', l: tr('v3.ep.col.node', 'Node') },
        { k: 'group', l: tr('v3.ep.col.group', 'Group') },
        { k: 'cards', l: tr('v3.ep.col.tasks', 'Tasks'), num: true },
        { k: 'attempts', l: tr('v3.ep.col.attempts', 'Attempts'), num: true },
        { k: 'tokens', l: tr('v3.ep.col.tokens', 'Tokens'), num: true },
        { k: 'cacheSharePct', l: tr('v3.ep.col.cachePct', 'Cache %'), num: true },
        { k: 'avgSeconds', l: tr('v3.ep.col.avgTime', 'Avg time'), num: true },
        { k: 'estUsd', l: tr('v3.ep.col.tariffUsd', 'Tariff ($)'), num: true }
      ];
      rows = nodesList.map(function (x) {
        return Object.assign({ _id: x.node }, x);
      });
    } else {
      cols = [
        { k: 'code', l: tr('v3.ep.col.card', 'Card') },
        { k: 'title', l: tr('v3.ep.col.title', 'Title') },
        { k: 'wave', l: tr('v3.ep.col.wave', 'Wave') },
        { k: 'route', l: tr('v3.ep.col.route', 'Route') },
        { k: 'attempts', l: tr('v3.ep.col.attShort', 'Att.'), num: true },
        { k: 'returns', l: tr('v3.ep.col.retShort', 'Ret.'), num: true },
        { k: 'tokens', l: tr('v3.ep.col.tokens', 'Tokens'), num: true },
        { k: 'seconds', l: tr('v3.ep.col.time', 'Time'), num: true },
        { k: 'estUsd', l: tr('v3.ep.col.tariffUsd', 'Tariff ($)'), num: true }
      ];
      rows = (E.topCards || []).map(function (x) {
        return Object.assign({ _id: x.code }, x);
      });
    }

    if (q) {
      rows = rows.filter(function (r) {
        return Object.keys(r).some(function (k) {
          return String(r[k] == null ? '' : r[k]).toLowerCase().indexOf(q) !== -1;
        });
      });
    }

    var hasSortCol = cols.some(function (c) { return c.k === econState.sortCol; });
    var defaultCol = cols.find(function (c) { return c.k === 'tokens' || c.k === 'totalTokens' || c.k === 'estUsd'; }) || cols[0];
    var sc = hasSortCol ? econState.sortCol : defaultCol.k;
    var dir = econState.sortDir === 'asc' ? 1 : -1;
    var lang = currentLang();
    rows.sort(function (a, b) {
      var va = a[sc], vb = b[sc];
      if (typeof va === 'number' || typeof vb === 'number') return (num(va) - num(vb)) * dir;
      return String(va || '').localeCompare(String(vb || ''), lang) * dir;
    });

    var thead = '<thead><tr>' + cols.map(function (c) {
      var srt = sc === c.k ? (dir === 1 ? 'ascending' : 'descending') : '';
      return '<th class="' + (c.num ? 'num' : '') + '"' + (srt ? (' aria-sort="' + srt + '"') : '') + '><button type="button" data-sort="' + c.k + '">' + esc(c.l) + ' <span class="ep-sico"></span></button></th>';
    }).join('') + '</tr></thead>';

    function fmtCell(r, c) {
      var v = r[c.k];
      if (c.k === 'priceClass') return '<span class="ep-pill ' + classPillCls(v) + '">' + esc(classLabel(v)) + '</span>';
      if (c.k === 'isNode') return '<span class="ep-pill ' + (v ? 'met' : 'sub') + '">' + esc(v ? tr('v3.ep.role.node', 'node') : tr('v3.ep.role.runner', 'runner')) + '</span>';
      if (c.k === 'group') return '<span class="ep-pill ' + (r.isCore ? 'sub' : 'free') + '">' + esc(v) + '</span>';
      if (c.k === 'tokens' || c.k === 'totalTokens' || c.k === 'avgTokens') return fmtTok(v);
      if (c.k === 'estUsd') return fmtUsdExact(v);
      if (c.k === 'seconds' || c.k === 'avgSeconds' || c.k === 'avgDurationS') return fmtDur(v);
      if (c.k === 'cacheSharePct' || c.k === 'okRatePct') return v == null ? '\u2014' : (v + '%');
      if (c.k === 'wave') return esc(waveShort(v));
      if (c.k === 'title') return esc(String(v || '').replace(/^card-\d+\s*[\u00b7\-]\s*/i, '').slice(0, 54));
      return (v == null || v === '') ? '\u2014' : esc(v);
    }

    var tbody = rows.length
      ? '<tbody>' + rows.map(function (r) {
        return '<tr data-row-id="' + esc(r._id) + '" class="' + (econState.hlKey === r._id ? 'hl' : '') + '">' + cols.map(function (c) {
          return '<td class="' + (c.num ? 'num' : '') + '">' + fmtCell(r, c) + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody>'
      : '<tbody><tr><td colspan="' + cols.length + '" style="text-align:center;padding:18px;color:#655d4e">' + esc(tr('v3.ep.noMatches', 'No matching rows')) + '</td></tr></tbody>';

    return '<table class="ep-tbl">' + thead + tbody + '</table>';
  }

  function renderEconomyTab(containerArg, stateArg) {
    injectStyles();
    var container = containerArg || (typeof document !== 'undefined' ? document.getElementById('view-economy') : null);
    if (!container) return;

    var state = resolveState(stateArg);
    var E = getEconomyData(state);
    var T = E.totals || {};
    var m = econState.metric;

    var byWave = (E.byWave || []).slice().sort(function (a, b) { return waveSortNum(a.wave) - waveSortNum(b.wave); });
    var wavesOnly = byWave.filter(function (w) { return w.wave !== 'unassigned'; });
    var byWeek = (E.byWeek || []).slice();
    var byMonth = (E.byMonth || []).slice();
    var byEngine = (E.byEngine || []).slice();
    var byPlan = (E.byPlan || []).slice();
    var byRoute = (E.byRoute || []).slice();
    var byRole = (E.byRole || []).slice();
    var ledgerModels = (E.ledgerModels || []).slice();
    var topCards = (E.topCards || []).slice();
    var nodesList = getMergedNodesList(E);
    var harnessAgg = buildDynamicHarnesses(byEngine);

    // Active slice context
    var sliceLabel = tr('v3.ep.slice.all', 'Entire project');
    var kTok = num(T.tokensTotal), kUsd = num(T.tariffUsdEst), kCards = num(T.cardsTotal), kDone = num(T.cardsDone);
    var kSpendCards = num(T.cardsWithSpend) || kCards, kSec = num(T.secondsTotal), kCache = num(T.cacheSharePct);
    var activeFilters = [];

    if (econState.wave !== 'all') {
      var wMatch = byWave.find(function (x) { return x.wave === econState.wave; });
      if (wMatch) {
        sliceLabel = waveHuman(wMatch.wave);
        kTok = num(wMatch.tokens); kUsd = num(wMatch.estUsd); kCards = num(wMatch.cardsTotal); kDone = num(wMatch.cardsDone);
        kSpendCards = num(wMatch.cardsWithSpend) || kCards; kSec = num(wMatch.seconds); kCache = num(wMatch.cacheSharePct);
      }
      activeFilters.push(tr('v3.ep.filter.wave', 'Wave') + ': ' + waveShort(econState.wave));
    } else if (econState.period !== 'all') {
      var pMatch = byMonth.find(function (x) { return x.key === econState.period; }) || byWeek.find(function (x) { return x.key === econState.period; });
      if (pMatch) {
        sliceLabel = tr('v3.ep.slice.period', 'Period {key}', { key: pMatch.key });
        kTok = num(pMatch.tokens); kUsd = num(pMatch.estUsd); kCards = num(pMatch.cards); kDone = num(pMatch.doneCards);
        kSpendCards = num(pMatch.cardsWithSpend) || kCards; kSec = num(pMatch.seconds); kCache = num(pMatch.cacheSharePct);
      }
      activeFilters.push(tr('v3.ep.filter.period', 'Period') + ': ' + econState.period);
    } else if (econState.node !== 'all') {
      var nMatch = nodesList.find(function (x) { return x.node === econState.node; });
      if (nMatch) {
        sliceLabel = tr('v3.ep.slice.node', 'Node {name}', { name: nMatch.node });
        kTok = num(nMatch.tokens); kUsd = num(nMatch.estUsd); kCards = num(nMatch.cards); kDone = nMatch.doneCards != null ? num(nMatch.doneCards) : null;
        kSpendCards = kCards; kSec = num(nMatch.seconds); kCache = num(nMatch.cacheSharePct);
      }
      activeFilters.push(tr('v3.ep.filter.node', 'Node') + ': ' + econState.node);
    } else if (econState.harness !== 'all') {
      var hMatch = harnessAgg.find(function (x) { return x.id === econState.harness; });
      if (hMatch) {
        sliceLabel = tr('v3.ep.slice.harness', 'Engine {name}', { name: hMatch.label });
        kTok = num(hMatch.tokens); kUsd = num(hMatch.estUsd); kCards = num(hMatch.cards); kDone = hMatch.doneCards != null ? num(hMatch.doneCards) : null;
        kSpendCards = kCards; kSec = num(hMatch.seconds);
        kCache = hMatch.tokens > 0 ? Math.round((hMatch.cacheRead / hMatch.tokens) * 1000) / 10 : 0;
      }
      activeFilters.push(tr('v3.ep.filter.harness', 'Engine') + ': ' + (hMatch ? hMatch.label : econState.harness));
    }

    var avgTokCard = kSpendCards > 0 ? kTok / kSpendCards : num(T.avgTokensPerCard);
    var avgUsdCard = kSpendCards > 0 ? kUsd / kSpendCards : num(T.avgUsdPerCard);

    var byContourClass = (E.byContourClass || []).slice();
    var prodRunRow = byContourClass.filter(function (c) { return c.contourClass === 'production_run'; })[0] || { cardsTotal: 0, tokens: 0 };
    var totalRouteCards = byContourClass.reduce(function (a, r) { return a + num(r.cardsTotal); }, 0) || byRoute.reduce(function (a, r) { return a + num(r.cardsTotal); }, 0) || 1;
    var shortCards = num(prodRunRow.cardsTotal);
    var shortPct = Math.round((shortCards / totalRouteCards) * 100);
    var shortTok = num(prodRunRow.tokens);
    var totalRouteTok = byContourClass.reduce(function (a, r) { return a + num(r.tokens); }, 0) || byRoute.reduce(function (a, r) { return a + num(r.tokens); }, 0) || 1;
    var shortTokPct = Math.round((shortTok / totalRouteTok) * 100);

    var peakWave = wavesOnly.reduce(function (best, w) {
      return (!best || num(w.tokens) > num(best.tokens)) ? w : best;
    }, null) || byWave[0] || null;

    // ---- 7 SVG Charts ----
    // Chart 1: Trend
    var trendItems = [];
    if (econState.trendMode === 'waves') {
      trendItems = wavesOnly.map(function (w) {
        var mv = metricVal(w, m);
        return {
          label: waveShort(w.wave),
          subLabel: w.cardsTotal + ' ' + tr('v3.ep.unit.cardsShort', 't.'),
          value: mv,
          color: w.cardsActive > 0 ? '#c96a22' : '#315939',
          active: econState.wave === w.wave,
          dim: econState.wave !== 'all' && econState.wave !== w.wave,
          actionAttr: 'data-pick-wave="' + esc(w.wave) + '"',
          topLabel: num(mv) >= (m === 'usd' ? 1 : m === 'tokens' ? 1e7 : 10) ? (m === 'usd' ? fmtUsd(w.estUsd) : m === 'tokens' ? fmtTok(w.tokens) : String(Math.round(mv))) : '',
          tip: [
            waveHuman(w.wave),
            tr('v3.ep.tip.tokens', 'Tokens: {val}', { val: fmtTok(w.tokens) }),
            tr('v3.ep.tip.factUsd', 'Fact ($): {val}', { val: fmtUsdExact(w.estUsd) }),
            tr('v3.ep.tip.done', 'Done: {done}/{total}', { done: w.cardsDone, total: w.cardsTotal }),
            tr('v3.ep.tip.attempts', 'Attempts: {val}', { val: w.attempts }) + ' (' + tr('v3.ep.tip.retries', 'retries: {val}', { val: w.retries }) + ')',
            tr('v3.ep.tip.cache', 'Cache: {val}%', { val: w.cacheSharePct != null ? w.cacheSharePct : '\u2014' })
          ].join('|')
        };
      });
    } else if (econState.trendMode === 'weeks') {
      trendItems = byWeek.map(function (w) {
        var mv = metricVal(w, m, 'cards');
        return {
          label: String(w.key || '').slice(5),
          subLabel: w.cards + ' ' + tr('v3.ep.unit.cardsShort', 't.'),
          value: mv,
          color: (m === 'usd' && w.estUsd > 80) ? '#b85c2d' : '#30485c',
          active: econState.period === w.key,
          dim: econState.period !== 'all' && econState.period !== w.key,
          actionAttr: 'data-pick-period="' + esc(w.key) + '"',
          topLabel: m === 'usd' ? fmtUsd(w.estUsd) : m === 'tokens' ? fmtTok(w.tokens) : String(Math.round(mv)),
          tip: [
            tr('v3.ep.filter.week', 'Week {key}', { key: w.key }),
            tr('v3.ep.tip.tokens', 'Tokens: {val}', { val: fmtTok(w.tokens) }),
            tr('v3.ep.tip.factUsd', 'Fact ($): {val}', { val: fmtUsdExact(w.estUsd) }),
            tr('v3.ep.tip.tasks', 'Tasks: {val}', { val: w.cards }) + ' \u00b7 ' + tr('v3.ep.tip.attempts', 'Attempts: {val}', { val: w.attempts }),
            tr('v3.ep.tip.firstTry', '1st try: {val}%', { val: w.firstTryPct != null ? w.firstTryPct : '\u2014' })
          ].join('|')
        };
      });
    } else {
      trendItems = byMonth.map(function (mo) {
        var mv = metricVal(mo, m, 'cards');
        return {
          label: mo.key,
          subLabel: mo.cards + ' ' + tr('v3.ep.unit.cardsShort', 't.'),
          value: mv,
          color: '#9e5c24',
          active: econState.period === mo.key,
          dim: econState.period !== 'all' && econState.period !== mo.key,
          actionAttr: 'data-pick-period="' + esc(mo.key) + '"',
          topLabel: m === 'usd' ? fmtUsd(mo.estUsd) : m === 'tokens' ? fmtTok(mo.tokens) : String(Math.round(mv)),
          tip: [
            tr('v3.ep.filter.month', 'Month {key}', { key: mo.key }),
            tr('v3.ep.tip.tokens', 'Tokens: {val}', { val: fmtTok(mo.tokens) }),
            tr('v3.ep.tip.factUsd', 'Fact ($): {val}', { val: fmtUsdExact(mo.estUsd) }),
            tr('v3.ep.tip.tasks', 'Tasks: {val}', { val: mo.cards }) + ' \u00b7 ' + tr('v3.ep.tip.attempts', 'Attempts: {val}', { val: mo.attempts })
          ].join('|')
        };
      });
    }
    var trendAvg = trendItems.length ? trendItems.reduce(function (a, x) { return a + x.value; }, 0) / trendItems.length : 0;
    var chartTrendSvg = buildBarChartSvg(trendItems, {
      width: 640, height: 220, avgLine: trendAvg,
      fmt: function (v) { return fmtMetric(v, m); },
      aria: tr('v3.ep.chart.trendAria', 'Spend trend chart')
    });

    // Chart 2: Cumulative
    var cumSrc = byWeek.length ? byWeek : wavesOnly;
    var cumAcc = 0;
    var cumItems = cumSrc.map(function (x) {
      var v = metricVal(x, m, x.cards != null ? 'cards' : 'cardsTotal');
      cumAcc += v;
      var lbl = x.key ? String(x.key).slice(5) : waveShort(x.wave);
      return {
        label: lbl,
        value: cumAcc,
        topLabel: m === 'usd' ? fmtUsd(cumAcc) : m === 'tokens' ? fmtTok(cumAcc) : String(Math.round(cumAcc)),
        tip: [
          tr('v3.ep.tip.cumTotal', 'Cumulative ({label})', { label: x.key || waveHuman(x.wave) }),
          tr('v3.ep.chart.cumBadge', 'total {val}', { val: fmtMetric(cumAcc, m) }),
          tr('v3.ep.tip.periodVal', 'Period: {val}', { val: fmtMetric(v, m) })
        ].join('|')
      };
    });
    var chartCumSvg = buildLineAreaSvg(cumItems, {
      width: 560, height: 220,
      color: '#9e5c24', fill: 'rgba(158,92,36,0.14)',
      fmt: function (v) { return fmtMetric(v, m); },
      aria: tr('v3.ep.chart.cumAria', 'Cumulative spend chart')
    });

    // Chart 3: Donut (Harnesses / Models / Plans)
    var mpSlices = [];
    if (econState.mpMode === 'harnesses') {
      mpSlices = harnessAgg.filter(function (h) { return metricVal(h, m, 'cards') > 0; }).sort(function (a, b) {
        return metricVal(b, m, 'cards') - metricVal(a, m, 'cards');
      }).map(function (h) {
        return {
          key: h.id, label: h.label, value: metricVal(h, m, 'cards'), color: h.color,
          tip: [
            h.label,
            tr('v3.ep.tip.tokens', 'Tokens: {val}', { val: fmtTok(h.tokens) }),
            tr('v3.ep.tip.factUsd', 'Fact ($): {val}', { val: fmtUsdExact(h.estUsd) }),
            tr('v3.ep.tip.tasks', 'Tasks: {val}', { val: h.cards }) + ' \u00b7 ' + tr('v3.ep.tip.attempts', 'Attempts: {val}', { val: h.attempts })
          ].join('|')
        };
      });
    } else if (econState.mpMode === 'models') {
      mpSlices = ledgerModels.slice().sort(function (a, b) {
        return metricVal(b, m, 'calls') - metricVal(a, m, 'calls');
      }).slice(0, 7).map(function (lm, idx) {
        return {
          key: lm.model, label: lm.model, value: metricVal(lm, m, 'calls'), color: PALETTE[idx % PALETTE.length],
          tip: [
            lm.model + ' (' + lm.provider + ')',
            tr('v3.ep.tip.plan', 'Plan: {val}', { val: lm.plan }),
            tr('v3.ep.tip.tokens', 'Tokens: {val}', { val: fmtTok(lm.totalTokens) }),
            tr('v3.ep.tip.factUsd', 'Fact ($): {val}', { val: fmtUsdExact(lm.estUsd) }),
            tr('v3.ep.tip.calls', 'Calls: {val}', { val: lm.calls }) + ' \u00b7 ' + tr('v3.ep.tip.cache', 'Cache: {val}%', { val: lm.cacheSharePct != null ? lm.cacheSharePct : '\u2014' })
          ].join('|')
        };
      });
    } else {
      mpSlices = byPlan.slice().sort(function (a, b) {
        return metricVal(b, m, 'cards') - metricVal(a, m, 'cards');
      }).slice(0, 7).map(function (pl, idx) {
        return {
          key: pl.plan, label: pl.plan, value: metricVal(pl, m, 'cards'), color: PALETTE[idx % PALETTE.length],
          tip: [
            pl.plan + ' (' + classLabel(pl.priceClass) + ')',
            tr('v3.ep.tip.tokens', 'Tokens: {val}', { val: fmtTok(pl.tokens) }),
            tr('v3.ep.tip.factUsd', 'Fact ($): {val}', { val: fmtUsdExact(pl.estUsd) }),
            tr('v3.ep.tip.tasks', 'Tasks: {val}', { val: pl.cards })
          ].join('|')
        };
      });
    }
    var mpTotal = mpSlices.reduce(function (a, s) { return a + s.value; }, 0) || 1;
    var mpCenterLbl = econState.mpMode === 'harnesses'
      ? tr('v3.ep.chart.mpCenterHarnesses', 'by engines')
      : (econState.mpMode === 'models' ? tr('v3.ep.chart.mpCenterModels', 'by models') : tr('v3.ep.chart.mpCenterPlans', 'by plans'));
    var chartDonutSvg = buildDonutSvg(mpSlices, fmtMetric(mpTotal, m), mpCenterLbl);

    // Chart 4: Nodes 5+5
    var nodeBars = nodesList.slice().sort(function (a, b) {
      return metricVal(b, m, 'cards') - metricVal(a, m, 'cards');
    }).map(function (n) {
      var val = metricVal(n, m, 'cards');
      return {
        label: (n.isCore ? '\u25cf ' : '\u25cb ') + n.node,
        value: val,
        color: n.isCore ? '#315939' : '#3b6d96',
        active: econState.node === n.node,
        dim: econState.node !== 'all' && econState.node !== n.node,
        actionAttr: 'data-pick-node="' + esc(n.node) + '"',
        rightLabel: fmtMetric(val, m),
        tip: [
          n.node + ' (' + n.group + ')',
          tr('v3.ep.tip.tokens', 'Tokens: {val}', { val: fmtTok(n.tokens) }),
          tr('v3.ep.tip.factUsd', 'Fact ($): {val}', { val: fmtUsdExact(n.estUsd) }),
          tr('v3.ep.tip.tasks', 'Tasks: {val}', { val: n.cards }) + ' \u00b7 ' + tr('v3.ep.tip.attempts', 'Attempts: {val}', { val: n.attempts }),
          tr('v3.ep.tip.cache', 'Cache: {val}%', { val: n.cacheSharePct != null ? n.cacheSharePct : '\u2014' }) + ' \u00b7 ' + tr('v3.ep.tip.avgDur', 'Avg time: {val}', { val: fmtDur(n.avgSeconds) })
        ].join('|')
      };
    });
    var chartNodesSvg = buildHorizBarSvg(nodeBars, { width: 540, ml: 112, mr: 78, rowH: 23, aria: tr('v3.ep.chart.nodesAria', 'Spend by 5+5 nodes') });

    // Chart 5: Top-10 Roles
    var topRoles = byRole.slice().sort(function (a, b) {
      return metricVal(b, m, 'cards') - metricVal(a, m, 'cards');
    }).slice(0, 10).map(function (r) {
      var val = metricVal(r, m, 'cards');
      return {
        label: r.role,
        value: val,
        color: r.isNode ? '#9e5c24' : '#2d7d57',
        rightLabel: fmtMetric(val, m),
        tip: [
          r.role + ' (' + (r.isNode ? tr('v3.ep.role.node', 'node') : tr('v3.ep.role.runner', 'runner')) + ')',
          tr('v3.ep.tip.tokens', 'Tokens: {val}', { val: fmtTok(r.tokens) }),
          tr('v3.ep.tip.factUsd', 'Fact ($): {val}', { val: fmtUsdExact(r.estUsd) }),
          tr('v3.ep.tip.tasks', 'Tasks: {val}', { val: r.cards }) + ' \u00b7 ' + tr('v3.ep.tip.firstTry', '1st try: {val}%', { val: r.okRatePct != null ? r.okRatePct : '\u2014' }),
          tr('v3.ep.tip.avgDur', 'Avg time: {val}', { val: fmtDur(r.avgDurationS) })
        ].join('|')
      };
    });
    var chartRolesSvg = buildHorizBarSvg(topRoles, { width: 540, ml: 158, mr: 78, rowH: 23, aria: tr('v3.ep.chart.rolesAria', 'Spend by top roles') });

    // Chart 6: Cost per 1 task descending
    var unitItems = [];
    if (econState.unitMode === 'routes') {
      unitItems = byRoute.filter(function (r) { return num(r.cardsWithSpend) > 0; }).map(function (r) {
        var isOutlier = m === 'usd' && num(r.avgUsdPerCard) > 5;
        var val = m === 'usd' ? num(r.avgUsdPerCard)
          : (m === 'seconds' ? (r.cardsWithSpend ? num(r.seconds) / r.cardsWithSpend : 0)
            : (m === 'cards' ? num(r.avgAttemptsPerCard) : num(r.avgTokensPerCard)));
        var key = r.contour || r.route;
        var bm = contourMetaByKey(key);
        return {
          label: routeShortLabel(key) + (isOutlier ? '*' : ''),
          subLabel: r.cardsWithSpend + ' ' + tr('v3.ep.unit.withFact', 'w/ data'),
          value: val,
          color: isOutlier ? '#b85c2d' : (bm ? bm.color : '#315939'),
          topLabel: m === 'usd' ? fmtUsd(val) : (m === 'cards' ? val.toFixed(1) : fmtMetric(val, m)),
          tip: [
            routeName(key),
            tr('v3.ep.tip.avgTaskTok', 'Avg / task (tok): {val}', { val: fmtTok(r.avgTokensPerCard) }),
            tr('v3.ep.tip.avgTaskUsd', 'Avg / task ($): {val}', { val: fmtUsdExact(r.avgUsdPerCard) }) + (isOutlier ? tr('v3.ep.tip.outlier', ' (tariff outlier)') : ''),
            tr('v3.ep.tip.cardsTotal', 'Total cards: {val}', { val: r.cardsTotal })
          ].join('|')
        };
      });
    } else if (econState.unitMode === 'waves') {
      unitItems = wavesOnly.filter(function (w) { return num(w.cardsWithSpend) > 0; }).map(function (w) {
        var val = m === 'usd' ? num(w.avgUsdPerCard)
          : (m === 'seconds' ? (w.cardsWithSpend ? num(w.seconds) / w.cardsWithSpend : 0)
            : (m === 'cards' ? (w.cardsTotal ? w.attempts / w.cardsTotal : 0) : num(w.avgTokensPerCard)));
        return {
          label: waveShort(w.wave),
          subLabel: w.cardsTotal + ' ' + tr('v3.ep.unit.cardsShort', 't.'),
          value: val,
          color: '#30485c',
          topLabel: m === 'usd' ? fmtUsd(val) : (m === 'cards' ? val.toFixed(1) : fmtMetric(val, m)),
          tip: [
            waveHuman(w.wave),
            tr('v3.ep.tip.avgTaskTok', 'Avg / task (tok): {val}', { val: fmtTok(w.avgTokensPerCard) }),
            tr('v3.ep.tip.avgTaskUsd', 'Avg / task ($): {val}', { val: fmtUsdExact(w.avgUsdPerCard) }),
            tr('v3.ep.tip.attempts', 'Attempts: {val}', { val: w.attempts })
          ].join('|')
        };
      });
    } else {
      unitItems = byWeek.map(function (w) {
        var val = m === 'usd' ? num(w.avgUsdPerCard)
          : (m === 'seconds' ? num(w.avgSecondsPerAttempt)
            : (m === 'cards' ? (w.cards ? w.attempts / w.cards : 0) : num(w.avgTokensPerCard)));
        var isOut = m === 'usd' && val > 2;
        return {
          label: String(w.key || '').slice(5) + (isOut ? '*' : ''),
          value: val,
          color: isOut ? '#b85c2d' : '#9b7620',
          topLabel: m === 'usd' ? fmtUsd(val) : (m === 'cards' ? val.toFixed(1) : fmtMetric(val, m)),
          tip: [
            tr('v3.ep.filter.week', 'Week {key}', { key: w.key }),
            tr('v3.ep.tip.avgTaskTok', 'Avg / task (tok): {val}', { val: fmtTok(w.avgTokensPerCard) }),
            tr('v3.ep.tip.avgTaskUsd', 'Avg / task ($): {val}', { val: fmtUsdExact(w.avgUsdPerCard) }) + (isOut ? tr('v3.ep.tip.outlier', ' (tariff outlier)') : '')
          ].join('|')
        };
      });
    }
    unitItems.sort(function (a, b) { return b.value - a.value; });
    var chartUnitSvg = buildBarChartSvg(unitItems, {
      width: 620, height: 220,
      fmt: function (v) { return m === 'cards' ? (v.toFixed(1) + ' ' + tr('v3.ep.unit.att', 'att.')) : fmtMetric(v, m); },
      aria: tr('v3.ep.chart.unitAria', 'Cost per task descending')
    });

    // Chart 7: Pareto top-10 cards
    var paretoBars = topCards.slice(0, 10).map(function (tc) {
      var val = metricVal(tc, m, 'attempts');
      return {
        label: tc.code,
        value: val,
        color: num(tc.returns) >= 3 ? '#b85c2d' : '#6f5a42',
        rightLabel: m === 'usd' ? fmtUsdExact(tc.estUsd) : (m === 'tokens' ? fmtTok(tc.tokens) : fmtMetric(val, m)),
        tip: [
          tc.title || tc.code,
          tr('v3.ep.tip.tokens', 'Tokens: {val}', { val: fmtTok(tc.tokens) }),
          tr('v3.ep.tip.factUsd', 'Fact ($): {val}', { val: fmtUsdExact(tc.estUsd) }),
          tr('v3.ep.tip.attempts', 'Attempts: {val}', { val: tc.attempts }) + ' \u00b7 ' + tr('v3.ep.tip.retries', 'retries: {val}', { val: tc.returns }),
          waveHuman(tc.wave) + ' \u00b7 ' + (tc.route || '\u2014')
        ].join('|')
      };
    });
    var chartParetoSvg = buildHorizBarSvg(paretoBars, { width: 520, ml: 76, mr: 78, rowH: 22, aria: tr('v3.ep.chart.paretoAria', 'Pareto top-10 cards') });

    // ---- 6 Spend Drivers ----
    function driverList(items) {
      var max = 1e-6;
      for (var i = 0; i < items.length; i += 1) {
        if (items[i].val > max) max = items[i].val;
      }
      if (!items.length) return '<div class="ep-phead-sub">' + esc(tr('v3.ep.noData', 'No data')) + '</div>';
      return items.map(function (it) {
        var pct = Math.max(it.val > 0 ? 4 : 0, Math.round((it.val / max) * 100));
        return '<div class="ep-dr-row' + (it.active ? ' active' : '') + '" ' + (it.actionAttr || '') + ' data-ep-tip="' + esc(it.tip || '') + '">' +
          '<div class="ep-dr-top"><span class="ep-dr-name">' + esc(it.name) + '</span><span class="ep-dr-val">' + esc(it.valTxt) + '</span></div>' +
          '<div class="ep-track"><i style="width:' + pct + '%;background:' + (it.color || '#315939') + '"></i></div>' +
        '</div>';
      }).join('');
    }

    var drvModels = ledgerModels.slice().sort(function (a, b) {
      return metricVal(b, m, 'calls') - metricVal(a, m, 'calls');
    }).slice(0, 6).map(function (lm, idx) {
      var v = metricVal(lm, m, 'calls');
      return {
        name: lm.model, val: v, valTxt: fmtMetric(v, m), color: PALETTE[idx % PALETTE.length],
        tip: [lm.model, tr('v3.ep.tip.provider', 'Provider: {val}', { val: lm.provider }), tr('v3.ep.tip.plan', 'Plan: {val}', { val: lm.plan }), tr('v3.ep.tip.tokens', 'Tokens: {val}', { val: fmtTok(lm.totalTokens) })].join('|')
      };
    });

    var drvHarness = harnessAgg.slice().sort(function (a, b) {
      return metricVal(b, m, 'cards') - metricVal(a, m, 'cards');
    }).slice(0, 6).map(function (h) {
      var v = metricVal(h, m, 'cards');
      return {
        name: h.label, val: v, valTxt: fmtMetric(v, m) + ' \u00b7 ' + h.cards + tr('v3.ep.unit.cardsShort', 't.'),
        color: h.color, active: econState.harness === h.id,
        actionAttr: 'data-pick-harness="' + esc(h.id) + '"',
        tip: [h.label, tr('v3.ep.tip.tokens', 'Tokens: {val}', { val: fmtTok(h.tokens) }), tr('v3.ep.tip.factUsd', 'Fact ($): {val}', { val: fmtUsdExact(h.estUsd) }), tr('v3.ep.tip.tasks', 'Tasks: {val}', { val: h.cards })].join('|')
      };
    });

    var drvNodes = nodesList.slice().sort(function (a, b) {
      return metricVal(b, m, 'cards') - metricVal(a, m, 'cards');
    }).slice(0, 6).map(function (n) {
      var v = metricVal(n, m, 'cards');
      return {
        name: (n.isCore ? '\u25cf ' : '\u25cb ') + n.node, val: v, valTxt: fmtMetric(v, m),
        color: n.isCore ? '#315939' : '#3b6d96', active: econState.node === n.node,
        actionAttr: 'data-pick-node="' + esc(n.node) + '"',
        tip: [n.node + ' (' + n.group + ')', tr('v3.ep.tip.tokens', 'Tokens: {val}', { val: fmtTok(n.tokens) }), tr('v3.ep.tip.factUsd', 'Fact ($): {val}', { val: fmtUsdExact(n.estUsd) })].join('|')
      };
    });

    var drvRoles = byRole.slice().sort(function (a, b) {
      return metricVal(b, m, 'cards') - metricVal(a, m, 'cards');
    }).slice(0, 6).map(function (r) {
      var v = metricVal(r, m, 'cards');
      return {
        name: r.role, val: v, valTxt: fmtMetric(v, m) + ' \u00b7 ' + (r.okRatePct != null ? (r.okRatePct + '%') : '\u2014'),
        color: r.isNode ? '#9e5c24' : '#2d7d57',
        tip: [r.role, tr('v3.ep.tip.tokens', 'Tokens: {val}', { val: fmtTok(r.tokens) }), tr('v3.ep.tip.firstTry', '1st try: {val}%', { val: r.okRatePct != null ? r.okRatePct : '\u2014' })].join('|')
      };
    });

    var drvWaves = wavesOnly.slice().sort(function (a, b) {
      return metricVal(b, m) - metricVal(a, m);
    }).slice(0, 6).map(function (w) {
      var v = metricVal(w, m);
      return {
        name: waveHuman(w.wave), val: v, valTxt: fmtMetric(v, m),
        color: w.cardsActive > 0 ? '#c96a22' : '#315939', active: econState.wave === w.wave,
        actionAttr: 'data-pick-wave="' + esc(w.wave) + '"',
        tip: [waveHuman(w.wave), tr('v3.ep.tip.tokens', 'Tokens: {val}', { val: fmtTok(w.tokens) }), tr('v3.ep.tip.done', 'Done: {done}/{total}', { done: w.cardsDone, total: w.cardsTotal })].join('|')
      };
    });

    var routeLenBuckets = CONTOUR_CLASSES_V2.map(function (cls) {
      var match = byContourClass.filter(function (c) { return c.contourClass === cls.id; })[0] || {};
      var tok = num(match.tokens);
      var usd = num(match.estUsd);
      var crd = num(match.cardsTotal);
      var sec = num(match.seconds);
      var name = tr(cls.key, cls.fallback);
      var v = m === 'usd' ? usd : (m === 'cards' ? crd : (m === 'seconds' ? sec : tok));
      return {
        name: name, val: v, valTxt: fmtMetric(v, m) + ' \u00b7 ' + crd + tr('v3.ep.unit.cardsShort', 't.'), color: cls.color,
        tip: [name, tr('v3.ep.tip.tokens', 'Tokens: {val}', { val: fmtTok(tok) }), tr('v3.ep.tip.factUsd', 'Fact ($): {val}', { val: fmtUsdExact(usd) }), tr('v3.ep.tip.cardsTotal', 'Total cards: {val}', { val: crd })].join('|')
      };
    });

    var trendModeLbl = econState.trendMode === 'waves'
      ? tr('v3.ep.chart.trendModeWaves', 'by waves')
      : (econState.trendMode === 'weeks' ? tr('v3.ep.chart.trendModeWeeks', 'by weeks') : tr('v3.ep.chart.trendModeMonths', 'by months'));

    var tblDef = buildEconTable(E, nodesList);
    var closedPct = kCards ? Math.round((kDone / kCards) * 100) : 0;

    var attTotAll = num(T.attemptsTotal);
    var attUnkAll = num(T.attemptsUnknownTokens);
    var unknownSharePct = attTotAll > 0 ? Math.round((attUnkAll / attTotAll) * 100) : 0;
    var separationText = (E.notes && E.notes.separationRule) || tr('v3.ep.separationDefault', 'Card-level spend (tally/attempts) and per-call engine ledgers (calls.jsonl) are kept separate and never summed.');

    // Product goals spend (#goal)
    var targetGoals = (state.goals && Array.isArray(state.goals.targetTasks)) ? state.goals.targetTasks : [];
    var goalSpendRows = targetGoals.map(function (g) {
      var sp = g.spend || {};
      return {
        id: g.id || g.label || 'goal',
        name: g.short || g.name || g.id || 'Goal',
        progressPct: num(g.progressPct),
        tokens: num(sp.tokens),
        estUsd: num(sp.tariffUsdEst),
        seconds: num(sp.seconds),
        cardsTotal: num(sp.cardsTotal || (Array.isArray(g.children) ? g.children.length : 0)),
        cardsWithSpend: num(sp.cardsWithSpend),
        unknownPct: num(sp.unknownSharePct)
      };
    }).sort(function (a, b) { return b.tokens - a.tokens; });
    var goalBars = goalSpendRows.filter(function (g) { return g.tokens > 0 || g.estUsd > 0; }).slice(0, 10).map(function (g) {
      var v = m === 'usd' ? g.estUsd : (m === 'seconds' ? g.seconds : (m === 'cards' ? g.cardsTotal : g.tokens));
      return {
        label: g.name,
        value: v,
        color: '#315939',
        rightLabel: fmtMetric(v, m),
        tip: [
          g.name,
          tr('v3.ep.tip.tokens', 'Tokens: {val}', { val: fmtTok(g.tokens) }),
          tr('v3.ep.tip.factUsd', 'Fact ($): {val}', { val: fmtUsdExact(g.estUsd) }),
          tr('v3.ep.unknownShare', 'unknown: {pct}%', { pct: g.unknownPct }) + ' \u00b7 ' + g.cardsWithSpend + '/' + g.cardsTotal
        ].join('|')
      };
    });
    var chartGoalsSpendSvg = goalBars.length
      ? buildHorizBarSvg(goalBars, { width: 560, ml: 175, mr: 78, rowH: 23, aria: tr('v3.ep.goalsSpend.title', 'Spend by product goals') })
      : '';

    // Retry cost + Plumb telemetry
    var retryTokens = num(T.retryTokens);
    var retrySharePct = num(T.retrySharePct);
    var retryEstUsd = num(T.tariffUsdEst) * (retrySharePct / 100);
    var prodSum = (state.production && state.production.summary) || {};
    var plumbStats = prodSum.plumbStats || {};
    var plumbPassPct = num(prodSum.plumbPassRatePct);

    // Weekly token coverage trend
    var covTrendItems = byWeek.map(function (w) {
      var pct = w.covTokPct != null ? num(w.covTokPct) : (w.attempts ? Math.round((num(w.tokensKnownAttempts) / w.attempts) * 1000) / 10 : 0);
      return {
        label: String(w.key || '').slice(5),
        value: pct,
        topLabel: Math.round(pct) + '%',
        tip: [
          tr('v3.ep.filter.week', 'Week {key}', { key: w.key }),
          pct + '% (' + num(w.tokensKnownAttempts) + '/' + num(w.attempts) + ')',
          tr('v3.ep.unknownShare', 'unknown: {pct}%', { pct: Math.max(0, Math.round(100 - pct)) })
        ].join('|')
      };
    });
    var chartCovTrendSvg = buildLineAreaSvg(covTrendItems, {
      width: 560, height: 210, minFixed: 0, maxFixed: 100,
      color: '#30587a', fill: 'rgba(48,88,122,0.14)',
      fmt: function (v) { return Math.round(v) + '%'; },
      aria: tr('v3.ep.covTrend.title', 'Weekly token coverage trend')
    });

    var bms = (E && E.byModelSource) || { preset: { cards: 0, tokens: 0, usd: 0 }, override: { cards: 0, tokens: 0, usd: 0 }, unknown: { cards: 0 } };
    var modelSourceHtml =
      '<div class="eco-model-source-strip" id="eco-model-source-strip">' +
        '<strong>' + esc(tr('v3.eco.modelSource.title', 'Preset vs Task Override')) + ':</strong>' +
        '<span class="eco-ms-item">' +
          '<span class="ep-badge green">' + esc(tr('v3.eco.modelSource.preset', 'preset')) + '</span> ' +
          esc(fmtInt((bms.preset && bms.preset.cards) || 0)) + ' ' + esc(tr('v3.ep.unit.cardsShort', 't.')) +
          ' \u00b7 ' + esc(fmtTok((bms.preset && bms.preset.tokens) || 0)) +
          ' \u00b7 ' + esc(fmtUsdExact((bms.preset && bms.preset.usd) || 0)) +
        '</span>' +
        '<span class="eco-ms-item is-override">' +
          '<span class="v3-override-badge">' + esc(tr('v3.eco.modelSource.override', 'override')) + '</span> ' +
          esc(fmtInt((bms.override && bms.override.cards) || 0)) + ' ' + esc(tr('v3.ep.unit.cardsShort', 't.')) +
          ' \u00b7 ' + esc(fmtTok((bms.override && bms.override.tokens) || 0)) +
          ' \u00b7 ' + esc(fmtUsdExact((bms.override && bms.override.usd) || 0)) +
        '</span>' +
        '<span class="eco-ms-item">' +
          '<span class="ep-badge">' + esc(tr('v3.eco.modelSource.unknown', 'unknown')) + '</span> ' +
          esc(fmtInt((bms.unknown && bms.unknown.cards) || 0)) + ' ' + esc(tr('v3.ep.unit.cardsShort', 't.')) +
        '</span>' +
      '</div>';

    container.innerHTML =
      '<div class="ep-shell">' +
        '<div class="ep-disclaimer" style="flex-direction:column;align-items:stretch;gap:6px">' +
          '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px">' +
            '<div><strong>' + esc(tr('v3.ep.disclaimer.lead', 'Factual spend telemetry')) + '</strong> (' + esc(tr('v3.ep.disclaimer.snapshot', 'snapshot')) + ' <span class="mono">' + esc(E.generatedAt) + '</span>) \u2014 ' + esc(tr('v3.ep.disclaimer.body', 'USD figures are API-tariff estimates strictly as factual statistics, NEVER a spending cap or budget (AGENTS.md sec. 3).')) + '</div>' +
            '<div style="display:inline-flex;flex-wrap:wrap;gap:6px;align-items:center">' +
              '<span class="ep-badge amber">' + esc(tr('v3.ep.lowerBound', 'lower-bound USD')) + '</span>' +
              '<span class="ep-badge rust">' + esc(tr('v3.ep.unknownShare', 'unknown: {pct}%', { pct: unknownSharePct })) + '</span>' +
              '<span class="ep-tag-fact">\u25cf ' + esc(tr('v3.ep.disclaimer.slice', 'slice')) + ': ' + esc(sliceLabel) + '</span>' +
            '</div>' +
          '</div>' +
          '<div style="font-size:11.5px;color:#524a3d;padding-top:4px;border-top:1px dashed rgba(36,32,25,0.12)"><strong>' + esc(tr('v3.ep.separationTitle', 'Separation rule')) + ':</strong> ' + esc(separationText) + '</div>' +
        '</div>' +
        modelSourceHtml +

        '<div class="ep-kpis">' +
          '<article class="ep-kpi spring">' +
            '<div class="ep-kpi-top"><span class="ep-kl">' + esc(tr('v3.ep.kpi.totalTokens', 'Total tokens')) + '</span><span class="ep-kp">' + esc(tr('v3.ep.kpi.cache', 'cache {pct}% (of cache-tracked)', { pct: kCache != null ? kCache : '\u2014' })) + '</span></div>' +
            '<div class="ep-kv">' + esc(fmtTok(kTok)) + '</div>' +
            '<div class="ep-ks">' + esc(tr('v3.ep.kpi.telemetryCov', 'Telemetry coverage: {pct}% cards \u00b7 {calls} calls', { pct: num(T.covTokCardsPct), calls: fmtInt(T.ledgerCalls) })) + ' \u00b7 ' + esc(tr('v3.ep.unknownShare', 'unknown: {pct}%', { pct: unknownSharePct })) + '</div>' +
            '<div class="ep-mini-bar"><i style="width:' + Math.min(100, Math.max(5, kCache || 0)) + '%"></i></div>' +
          '</article>' +
          '<article class="ep-kpi rust">' +
            '<div class="ep-kpi-top"><span class="ep-kl">' + esc(tr('v3.ep.kpi.tariffFact', 'Tariff fact (est.)')) + '</span><span class="ep-kp">' + esc(tr('v3.ep.lowerBound', 'lower-bound USD')) + ' \u00b7 ' + esc(tr('v3.ep.kpi.notCap', 'NOT a cap')) + '</span></div>' +
            '<div class="ep-kv">' + esc(fmtUsdExact(kUsd)) + '</div>' +
            '<div class="ep-ks">' + esc(tr('v3.ep.kpi.recordedLedger', 'Recorded: {rec} \u00b7 ledger: {led}', { rec: fmtUsdExact(T.recordedUsd), led: fmtUsdExact(T.ledgerUsdEst) })) + '</div>' +
          '</article>' +
          '<article class="ep-kpi winter">' +
            '<div class="ep-kpi-top"><span class="ep-kl">' + esc(tr('v3.ep.kpi.totalTasks', 'Total tasks')) + '</span><span class="ep-kp">' + esc(tr('v3.ep.kpi.closedPct', '{pct}% done', { pct: closedPct })) + '</span></div>' +
            '<div class="ep-kv">' + esc(fmtInt(kCards)) + '</div>' +
            '<div class="ep-ks">' + esc(tr('v3.ep.kpi.doneTelemetryTime', 'Done: {done} \u00b7 w/ telemetry: {spent} \u00b7 time {dur}', { done: kDone != null ? kDone : '\u2014', spent: kSpendCards, dur: fmtDur(kSec) })) + '</div>' +
            '<div class="ep-mini-bar"><i style="width:' + closedPct + '%;background:#30485c"></i></div>' +
          '</article>' +
          '<article class="ep-kpi amber">' +
            '<div class="ep-kpi-top"><span class="ep-kl">' + esc(tr('v3.ep.kpi.avgPerTask', 'Avg per task')) + '</span><span class="ep-kp">' + esc(fmtDur(T.avgSecondsPerAttempt) + tr('v3.ep.kpi.perAttempt', '/att.')) + '</span></div>' +
            '<div class="ep-kv">' + esc(fmtTok(avgTokCard)) + '</div>' +
            '<div class="ep-ks">' + esc(tr('v3.ep.kpi.avgPerTaskSub', 'Fact: {usd} / task \u00b7 avg {tok} / attempt', { usd: fmtUsdExact(avgUsdCard), tok: fmtTok(T.avgTokensPerAttempt) })) + '</div>' +
          '</article>' +
          '<article class="ep-kpi spring">' +
            '<div class="ep-kpi-top"><span class="ep-kl">' + esc(tr('v3.ep.kpi.shortRoutes', 'Production Run #7')) + '</span><span class="ep-kp">v2.0</span></div>' +
            '<div class="ep-kv">' + shortPct + '%</div>' +
            '<div class="ep-ks">' + esc(tr('v3.ep.kpi.shortRoutesSub', '{short} of {total} cards \u00b7 token share: {pct}%', { short: shortCards, total: totalRouteCards, pct: shortTokPct })) + '</div>' +
            '<div class="ep-mini-bar"><i style="width:' + shortPct + '%"></i></div>' +
          '</article>' +
          '<article class="ep-kpi summer">' +
            '<div class="ep-kpi-top"><span class="ep-kl">' + esc(tr('v3.ep.kpi.peakWave', 'Peak wave')) + '</span><span class="ep-kp">' + esc(peakWave ? waveShort(peakWave.wave) : '\u2014') + '</span></div>' +
            '<div class="ep-kv">' + esc(peakWave ? fmtTok(peakWave.tokens) : '\u2014') + '</div>' +
            '<div class="ep-ks">' + esc(peakWave ? tr('v3.ep.kpi.peakWaveSub', '{usd} \u00b7 {cards} cards \u00b7 {att} att.', { usd: fmtUsdExact(peakWave.estUsd), cards: peakWave.cardsTotal, att: peakWave.attempts }) : tr('v3.ep.noData', 'No data')) + '</div>' +
          '</article>' +
        '</div>' +

        '<div class="ep-toolbar" role="region" aria-label="' + esc(tr('v3.ep.filter.region', 'Economy filters')) + '">' +
          '<div class="ep-ctrl-group">' +
            '<span class="ep-lbl">' + esc(tr('v3.ep.filter.metric', 'Metric')) + '</span>' +
            '<div class="ep-seg" data-econ-metric>' +
              ['tokens', 'usd', 'cards', 'seconds'].map(function (k) {
                return '<button type="button" data-val="' + k + '" aria-pressed="' + (m === k) + '">' + esc(metricName(k)) + '</button>';
              }).join('') +
            '</div>' +
            '<span class="ep-lbl">' + esc(tr('v3.ep.filter.harness', 'Engine')) + '</span>' +
            '<select class="ep-select" id="ep-f-harness">' +
              '<option value="all"' + (econState.harness === 'all' ? ' selected' : '') + '>' + esc(tr('v3.ep.filter.allHarnesses', 'All engines')) + '</option>' +
              harnessAgg.map(function (g) {
                return '<option value="' + esc(g.id) + '"' + (econState.harness === g.id ? ' selected' : '') + '>' + esc(g.label) + '</option>';
              }).join('') +
            '</select>' +
            '<span class="ep-lbl">' + esc(tr('v3.ep.filter.node', 'Node')) + '</span>' +
            '<select class="ep-select" id="ep-f-node">' +
              '<option value="all"' + (econState.node === 'all' ? ' selected' : '') + '>' + esc(tr('v3.ep.filter.allNodes', 'All 5+5 nodes')) + '</option>' +
              ALL_NODES.map(function (n) {
                return '<option value="' + esc(n) + '"' + (econState.node === n ? ' selected' : '') + '>' + (CORE_NODES.indexOf(n) !== -1 ? '\u25cf ' : '\u25cb ') + esc(n) + '</option>';
              }).join('') +
            '</select>' +
            '<span class="ep-lbl">' + esc(tr('v3.ep.filter.wave', 'Wave')) + '</span>' +
            '<select class="ep-select" id="ep-f-wave">' +
              '<option value="all"' + (econState.wave === 'all' ? ' selected' : '') + '>' + esc(tr('v3.ep.filter.allWaves', 'All waves')) + '</option>' +
              byWave.map(function (w) {
                return '<option value="' + esc(w.wave) + '"' + (econState.wave === w.wave ? ' selected' : '') + '>' + esc(waveHuman(w.wave)) + ' (' + w.cardsTotal + ')</option>';
              }).join('') +
            '</select>' +
            '<span class="ep-lbl">' + esc(tr('v3.ep.filter.period', 'Period')) + '</span>' +
            '<select class="ep-select" id="ep-f-period">' +
              '<option value="all"' + (econState.period === 'all' ? ' selected' : '') + '>' + esc(tr('v3.ep.filter.allPeriods', 'All time')) + '</option>' +
              byMonth.map(function (mo) {
                return '<option value="' + esc(mo.key) + '"' + (econState.period === mo.key ? ' selected' : '') + '>' + esc(tr('v3.ep.filter.month', 'Month {key}', { key: mo.key })) + '</option>';
              }).join('') +
              byWeek.map(function (wk) {
                return '<option value="' + esc(wk.key) + '"' + (econState.period === wk.key ? ' selected' : '') + '>' + esc(tr('v3.ep.filter.week', 'Week {key}', { key: wk.key })) + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
          '<div class="ep-ctrl-group">' +
            (activeFilters.length ? '<span class="ep-badge amber">' + esc(activeFilters.join(' \u00b7 ')) + '</span>' : '') +
            '<button type="button" class="ep-btn" id="ep-f-reset">' + esc(tr('v3.ep.filter.reset', 'Reset')) + '</button>' +
          '</div>' +
        '</div>' +

        '<section class="ep-panel">' +
          '<div class="ep-phead">' +
            '<div><h2>' + esc(tr('v3.ep.drivers.title', 'Where spend goes (drivers \u00b7 {metric})', { metric: metricName(m) })) + '</h2><div class="ep-phead-sub">' + esc(tr('v3.ep.drivers.sub', 'Click an engine, node, or wave to highlight that slice in KPIs and charts.')) + '</div></div>' +
            '<span class="ep-badge">' + esc(tr('v3.ep.drivers.badge', '6 slices \u00b7 {models} mod. / {providers} prov.', { models: T.modelsInRegistry || 0, providers: T.providersInRegistry || 0 })) + '</span>' +
          '</div>' +
          '<div class="ep-grid-3">' +
            '<div class="ep-driver-card"><div class="ep-driver-head"><strong>' + esc(tr('v3.ep.drivers.byModel', 'By models')) + '</strong><span>ledger</span></div>' + driverList(drvModels) + '</div>' +
            '<div class="ep-driver-card"><div class="ep-driver-head"><strong>' + esc(tr('v3.ep.drivers.byHarness', 'By engines / plans')) + '</strong><span>' + esc(tr('v3.ep.drivers.byHarnessSub', 'discovered adapters')) + '</span></div>' + driverList(drvHarness) + '</div>' +
            '<div class="ep-driver-card"><div class="ep-driver-head"><strong>' + esc(tr('v3.ep.drivers.byNode', 'By 5+5 nodes')) + '</strong><span>' + esc(tr('v3.ep.drivers.byNodeSub', '5 core \u00b7 5 helpers')) + '</span></div>' + driverList(drvNodes) + '</div>' +
            '<div class="ep-driver-card"><div class="ep-driver-head"><strong>' + esc(tr('v3.ep.drivers.byRole', 'By top roles')) + '</strong><span>' + esc(tr('v3.ep.drivers.rolesCount', '{n} roles', { n: byRole.length })) + '</span></div>' + driverList(drvRoles) + '</div>' +
            '<div class="ep-driver-card"><div class="ep-driver-head"><strong>' + esc(tr('v3.ep.drivers.byWave', 'By waves')) + '</strong><span>' + esc(tr('v3.ep.drivers.byWaveSub', 'W1..WN')) + '</span></div>' + driverList(drvWaves) + '</div>' +
            '<div class="ep-driver-card"><div class="ep-driver-head"><strong>' + esc(tr('v3.ep.drivers.byRouteLen', 'By contour class')) + '</strong><span>2+2+6</span></div>' + driverList(routeLenBuckets) + '</div>' +
          '</div>' +
        '</section>' +

        '<div class="ep-grid-2-wide">' +
          '<section class="ep-panel">' +
            '<div class="ep-phead">' +
              '<div><h3>' + esc(tr('v3.ep.chart.trendTitle', '1. Spend trend ({mode})', { mode: trendModeLbl })) + '</h3><div class="ep-phead-sub">' + esc(tr('v3.ep.chart.trendSub', 'Dashed line marks the mean across shown intervals.')) + '</div></div>' +
              '<div class="ep-seg" data-econ-trend>' +
                '<button type="button" data-val="waves" aria-pressed="' + (econState.trendMode === 'waves') + '">' + esc(tr('v3.ep.chart.trendWaves', 'Waves')) + '</button>' +
                '<button type="button" data-val="weeks" aria-pressed="' + (econState.trendMode === 'weeks') + '">' + esc(tr('v3.ep.chart.trendWeeks', 'Weeks')) + '</button>' +
                '<button type="button" data-val="months" aria-pressed="' + (econState.trendMode === 'months') + '">' + esc(tr('v3.ep.chart.trendMonths', 'Months')) + '</button>' +
              '</div>' +
            '</div>' +
            '<div class="ep-chart-box">' + chartTrendSvg + '</div>' +
          '</section>' +
          '<section class="ep-panel">' +
            '<div class="ep-phead">' +
              '<div><h3>' + esc(tr('v3.ep.chart.cumTitle', '2. Cumulative spend')) + '</h3><div class="ep-phead-sub">' + esc(byWeek.length ? tr('v3.ep.chart.cumSubWeeks', 'Running total by weeks \u00b7 factual statistics.') : tr('v3.ep.chart.cumSubWaves', 'Running total by waves \u00b7 factual statistics.')) + '</div></div>' +
              '<span class="ep-badge green">' + esc(tr('v3.ep.chart.cumBadge', 'total {val}', { val: fmtMetric(cumAcc, m) })) + '</span>' +
            '</div>' +
            '<div class="ep-chart-box">' + chartCumSvg + '</div>' +
          '</section>' +
        '</div>' +

        '<div class="ep-grid-2">' +
          '<section class="ep-panel">' +
            '<div class="ep-phead">' +
              '<div><h3>' + esc(tr('v3.ep.chart.mpTitle', '3. Breakdown by engines and models')) + '</h3><div class="ep-phead-sub">' + esc(tr('v3.ep.chart.mpSub', 'Share in selected metric ({metric}).', { metric: metricName(m) })) + '</div></div>' +
              '<div class="ep-seg" data-econ-mp>' +
                '<button type="button" data-val="harnesses" aria-pressed="' + (econState.mpMode === 'harnesses') + '">' + esc(tr('v3.ep.chart.mpHarnesses', 'Engines')) + '</button>' +
                '<button type="button" data-val="models" aria-pressed="' + (econState.mpMode === 'models') + '">' + esc(tr('v3.ep.chart.mpModels', 'Models')) + '</button>' +
                '<button type="button" data-val="plans" aria-pressed="' + (econState.mpMode === 'plans') + '">' + esc(tr('v3.ep.chart.mpPlans', 'Plans')) + '</button>' +
              '</div>' +
            '</div>' +
            '<div class="ep-chart-box"><div class="ep-donut-split">' + chartDonutSvg + '<div class="ep-donut-list">' +
              mpSlices.map(function (s) {
                return '<div class="ep-donut-item" data-ep-tip="' + esc(s.tip) + '"><span class="ep-dot round" style="background:' + s.color + '"></span><span class="nm">' + esc(s.label) + '</span><span class="vl">' + esc(fmtMetric(s.value, m)) + ' \u00b7 ' + Math.round((s.value / mpTotal) * 100) + '%</span></div>';
              }).join('') +
            '</div></div></div>' +
          '</section>' +
          '<section class="ep-panel">' +
            '<div class="ep-phead">' +
              '<div><h3>' + esc(tr('v3.ep.chart.unitTitle', '4. Cost per 1 task (highest to lowest)')) + '</h3><div class="ep-phead-sub">' + esc(m === 'usd' ? tr('v3.ep.chart.unitSubUsd', '* Marks one-off tariff outliers.') : tr('v3.ep.chart.unitSubOther', 'Average spend per card with telemetry.')) + '</div></div>' +
              '<div class="ep-seg" data-econ-unit>' +
                '<button type="button" data-val="routes" aria-pressed="' + (econState.unitMode === 'routes') + '">' + esc(tr('v3.ep.chart.unitRoutes', 'Routes')) + '</button>' +
                '<button type="button" data-val="waves" aria-pressed="' + (econState.unitMode === 'waves') + '">' + esc(tr('v3.ep.chart.unitWaves', 'Waves')) + '</button>' +
                '<button type="button" data-val="weeks" aria-pressed="' + (econState.unitMode === 'weeks') + '">' + esc(tr('v3.ep.chart.unitWeeks', 'Weeks')) + '</button>' +
              '</div>' +
            '</div>' +
            '<div class="ep-chart-box">' + chartUnitSvg + '</div>' +
          '</section>' +
        '</div>' +

        '<div class="ep-grid-2">' +
          '<section class="ep-panel">' +
            '<div class="ep-phead"><div><h3>' + esc(tr('v3.ep.chart.nodesTitle', '5. Spend by 5+5 nodes')) + '</h3><div class="ep-phead-sub">' + esc(tr('v3.ep.chart.nodesSub', '5 core nodes (Intent, Spec, Kit, Run, Core) \u00b7 5 helpers')) + '</div></div><span class="ep-badge blue">5 + 5</span></div>' +
            '<div class="ep-chart-box">' + chartNodesSvg + '</div>' +
          '</section>' +
          '<section class="ep-panel">' +
            '<div class="ep-phead"><div><h3>' + esc(tr('v3.ep.chart.rolesTitle', '5b. Spend by top-10 roles')) + '</h3><div class="ep-phead-sub">' + esc(tr('v3.ep.chart.rolesSub', 'Green: runners \u00b7 terracotta: node roles')) + '</div></div><span class="ep-badge amber">' + esc(tr('v3.ep.drivers.rolesCount', '{n} roles', { n: byRole.length })) + '</span></div>' +
            '<div class="ep-chart-box">' + chartRolesSvg + '</div>' +
          '</section>' +
        '</div>' +

        '<section class="ep-panel">' +
          '<div class="ep-phead">' +
            '<div><h3>' + esc(tr('v3.ep.chart.paretoTitle', '6. Pareto top-10 highest-spend cards')) + '</h3><div class="ep-phead-sub">' + esc(tr('v3.ep.chart.paretoSub', 'Top 10% cards ({count} pcs) account for {pct}% of total token spend.', { count: num(T.paretoTop10Count), pct: num(T.paretoTop10PctShare) })) + '</div></div>' +
            '<span class="ep-badge rust">' + esc(tr('v3.ep.chart.paretoBadge', 'retries: {retries} ({pct}% tok)', { retries: num(T.retriesTotal), pct: num(T.retrySharePct) })) + '</span>' +
          '</div>' +
          '<div class="ep-chart-box">' + chartParetoSvg + '</div>' +
        '</section>' +

        '<div class="ep-grid-2">' +
          '<section class="ep-panel">' +
            '<div class="ep-phead"><div><h3>' + esc(tr('v3.ep.goalsSpend.title', '7. Spend by product goals (#goal)')) + '</h3><div class="ep-phead-sub">' + esc(tr('v3.ep.goalsSpend.sub', 'Aggregated factual tokens, lower-bound USD, and unknown card share per product goal.')) + '</div></div><span class="ep-badge green">' + goalSpendRows.length + ' #goal</span></div>' +
            (chartGoalsSpendSvg
              ? '<div class="ep-chart-box">' + chartGoalsSpendSvg + '</div>'
              : '<div class="ep-phead-sub" style="padding:12px">' + esc(tr('v3.ep.goalsSpend.empty', 'No product goals with spend telemetry yet.')) + '</div>') +
          '</section>' +
          '<section class="ep-panel">' +
            '<div class="ep-phead"><div><h3>' + esc(tr('v3.ep.covTrend.title', '10. Weekly token coverage trend')) + '</h3><div class="ep-phead-sub">' + esc(tr('v3.ep.covTrend.sub', 'Share of attempts with known token telemetry per week (%).')) + '</div></div><span class="ep-badge blue">' + esc(tr('v3.ep.unknownShare', 'unknown: {pct}%', { pct: unknownSharePct })) + '</span></div>' +
            '<div class="ep-chart-box">' + chartCovTrendSvg + '</div>' +
          '</section>' +
        '</div>' +

        '<div class="ep-grid-2">' +
          '<section class="ep-panel">' +
            '<div class="ep-phead"><div><h3>' + esc(tr('v3.ep.retry.title', '8. Retry cost')) + '</h3><div class="ep-phead-sub">' + esc(tr('v3.ep.retry.sub', 'Tokens and lower-bound USD spent on repeated attempts (returns).')) + '</div></div><span class="ep-badge rust">' + retrySharePct + '%</span></div>' +
            '<div class="ep-kpis" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-top:6px">' +
              '<div class="ep-kpi rust"><div class="ep-kpi-top"><span class="ep-kl">' + esc(tr('v3.ep.col.retries', 'Retries')) + '</span></div><div class="ep-kv">' + fmtInt(T.retriesTotal) + '</div></div>' +
              '<div class="ep-kpi amber"><div class="ep-kpi-top"><span class="ep-kl">' + esc(tr('v3.ep.retry.tokens', 'Retry tokens')) + '</span></div><div class="ep-kv">' + esc(fmtTok(retryTokens)) + '</div></div>' +
              '<div class="ep-kpi rust"><div class="ep-kpi-top"><span class="ep-kl">' + esc(tr('v3.ep.retry.estUsd', 'Est. retry USD')) + '</span></div><div class="ep-kv">' + esc(fmtUsdExact(retryEstUsd)) + '</div></div>' +
            '</div>' +
          '</section>' +
          '<section class="ep-panel">' +
            '<div class="ep-phead"><div><h3>' + esc(tr('v3.ep.plumb.title', '9. Plumb routing & pass rate')) + '</h3><div class="ep-phead-sub">' + esc(tr('v3.ep.plumb.sub', 'Role matching telemetry from plumb-events.jsonl (match vs miss).')) + '</div></div><span class="ep-badge ' + (plumbPassPct >= 70 ? 'green' : 'amber') + '">' + plumbPassPct + '%</span></div>' +
            '<div class="ep-kpis" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-top:6px">' +
              '<div class="ep-kpi spring"><div class="ep-kpi-top"><span class="ep-kl">' + esc(tr('v3.ep.plumb.passRate', 'Pass rate')) + '</span></div><div class="ep-kv">' + plumbPassPct + '%</div></div>' +
              '<div class="ep-kpi winter"><div class="ep-kpi-top"><span class="ep-kl">' + esc(tr('v3.ep.plumb.calls', 'Total calls')) + '</span></div><div class="ep-kv">' + fmtInt(plumbStats.total || 0) + '</div></div>' +
              '<div class="ep-kpi amber"><div class="ep-kpi-top"><span class="ep-kl">' + esc(tr('v3.ep.plumb.tokens', 'Plumb tokens')) + '</span></div><div class="ep-kv">' + esc(fmtTok(plumbStats.tokens || 0)) + '</div></div>' +
            '</div>' +
            '<div class="ep-phead-sub" style="margin-top:8px">' + esc(tr('v3.ep.plumb.breakdown', 'Match: {m} \u00b7 miss: {x} \u00b7 unlabelled: {u} \u00b7 errors: {e}', { m: num(plumbStats.match), x: num(plumbStats.miss), u: num(plumbStats.unlabelled), e: num(plumbStats.errors) })) + '</div>' +
          '</section>' +
        '</div>' +

        '<section class="ep-panel">' +
          '<div class="ep-phead">' +
            '<div class="ep-ctrl-group">' +
              '<h3>' + esc(tr('v3.ep.tbl.title', 'Details')) + '</h3>' +
              '<div class="ep-seg" data-econ-tbl>' +
                '<button type="button" data-val="models" aria-pressed="' + (econState.tblTab === 'models') + '">' + esc(tr('v3.ep.tbl.tabModels', 'Models ({n})', { n: ledgerModels.length })) + '</button>' +
                '<button type="button" data-val="engines" aria-pressed="' + (econState.tblTab === 'engines') + '">' + esc(tr('v3.ep.tbl.tabEngines', 'Engines ({n})', { n: byEngine.length })) + '</button>' +
                '<button type="button" data-val="roles" aria-pressed="' + (econState.tblTab === 'roles') + '">' + esc(tr('v3.ep.tbl.tabRoles', 'Roles ({n})', { n: byRole.length })) + '</button>' +
                '<button type="button" data-val="nodes" aria-pressed="' + (econState.tblTab === 'nodes') + '">' + esc(tr('v3.ep.tbl.tabNodes', 'Nodes ({n})', { n: nodesList.length })) + '</button>' +
                '<button type="button" data-val="topcards" aria-pressed="' + (econState.tblTab === 'topcards') + '">' + esc(tr('v3.ep.tbl.tabTopCards', 'Top cards ({n})', { n: topCards.length })) + '</button>' +
              '</div>' +
            '</div>' +
            '<input type="search" class="ep-input" id="ep-tbl-search" placeholder="' + esc(tr('v3.ep.tbl.searchPh', 'Search table...')) + '" value="' + esc(econState.tblSearch) + '" aria-label="' + esc(tr('v3.ep.tbl.searchAria', 'Search in table')) + '">' +
          '</div>' +
          '<div class="ep-tbl-wrap">' + tblDef + '</div>' +
        '</section>' +
      '</div>';

    bindTips(container);
    bindEconomyEvents(container, state);
  }

  function bindTableInner(container, wrap, state) {
    var sortBtns = wrap.querySelectorAll('[data-sort]');
    for (var i = 0; i < sortBtns.length; i += 1) {
      (function (b) {
        b.onclick = function () {
          var col = b.getAttribute('data-sort');
          if (econState.sortCol === col) econState.sortDir = econState.sortDir === 'desc' ? 'asc' : 'desc';
          else { econState.sortCol = col; econState.sortDir = 'desc'; }
          var E = getEconomyData(state);
          wrap.innerHTML = buildEconTable(E, getMergedNodesList(E));
          bindTableInner(container, wrap, state);
        };
      })(sortBtns[i]);
    }
    var rows = wrap.querySelectorAll('tbody tr[data-row-id]');
    for (var j = 0; j < rows.length; j += 1) {
      (function (trEl) {
        trEl.onclick = function () {
          var id = trEl.getAttribute('data-row-id');
          econState.hlKey = econState.hlKey === id ? null : id;
          var allRows = wrap.querySelectorAll('tbody tr');
          for (var k = 0; k < allRows.length; k += 1) {
            allRows[k].classList.toggle('hl', allRows[k].getAttribute('data-row-id') === econState.hlKey);
          }
        };
      })(rows[j]);
    }
  }

  function bindEconomyEvents(container, state) {
    function redraw() { renderEconomyTab(container, state); }

    container.querySelectorAll('[data-econ-metric] button').forEach(function (b) {
      b.onclick = function () { econState.metric = b.getAttribute('data-val'); redraw(); };
    });
    container.querySelectorAll('[data-econ-trend] button').forEach(function (b) {
      b.onclick = function () { econState.trendMode = b.getAttribute('data-val'); redraw(); };
    });
    container.querySelectorAll('[data-econ-mp] button').forEach(function (b) {
      b.onclick = function () { econState.mpMode = b.getAttribute('data-val'); redraw(); };
    });
    container.querySelectorAll('[data-econ-unit] button').forEach(function (b) {
      b.onclick = function () { econState.unitMode = b.getAttribute('data-val'); redraw(); };
    });
    container.querySelectorAll('[data-econ-tbl] button').forEach(function (b) {
      b.onclick = function () {
        var v = b.getAttribute('data-val');
        econState.tblTab = v;
        econState.sortCol = v === 'models' ? 'totalTokens' : 'tokens';
        econState.sortDir = 'desc';
        redraw();
      };
    });

    var fH = container.querySelector('#ep-f-harness');
    if (fH) fH.onchange = function () { econState.harness = fH.value; econState.node = 'all'; econState.wave = 'all'; econState.period = 'all'; redraw(); };
    var fN = container.querySelector('#ep-f-node');
    if (fN) fN.onchange = function () { econState.node = fN.value; econState.harness = 'all'; econState.wave = 'all'; econState.period = 'all'; redraw(); };
    var fW = container.querySelector('#ep-f-wave');
    if (fW) fW.onchange = function () { econState.wave = fW.value; econState.harness = 'all'; econState.node = 'all'; econState.period = 'all'; redraw(); };
    var fP = container.querySelector('#ep-f-period');
    if (fP) fP.onchange = function () { econState.period = fP.value; econState.harness = 'all'; econState.node = 'all'; econState.wave = 'all'; redraw(); };
    var fR = container.querySelector('#ep-f-reset');
    if (fR) fR.onclick = function () {
      econState.harness = 'all'; econState.node = 'all'; econState.wave = 'all'; econState.period = 'all'; econState.tblSearch = ''; econState.hlKey = null;
      redraw();
    };

    container.querySelectorAll('[data-pick-wave]').forEach(function (el) {
      el.addEventListener('click', function () {
        var w = el.getAttribute('data-pick-wave');
        econState.wave = econState.wave === w ? 'all' : w;
        econState.harness = 'all'; econState.node = 'all'; econState.period = 'all';
        redraw();
      });
    });
    container.querySelectorAll('[data-pick-period]').forEach(function (el) {
      el.addEventListener('click', function () {
        var p = el.getAttribute('data-pick-period');
        econState.period = econState.period === p ? 'all' : p;
        econState.harness = 'all'; econState.node = 'all'; econState.wave = 'all';
        redraw();
      });
    });
    container.querySelectorAll('[data-pick-node]').forEach(function (el) {
      el.addEventListener('click', function () {
        var n = el.getAttribute('data-pick-node');
        econState.node = econState.node === n ? 'all' : n;
        econState.harness = 'all'; econState.wave = 'all'; econState.period = 'all';
        redraw();
      });
    });
    container.querySelectorAll('[data-pick-harness]').forEach(function (el) {
      el.addEventListener('click', function () {
        var h = el.getAttribute('data-pick-harness');
        econState.harness = econState.harness === h ? 'all' : h;
        econState.node = 'all'; econState.wave = 'all'; econState.period = 'all';
        redraw();
      });
    });

    var srch = container.querySelector('#ep-tbl-search');
    var wrap = container.querySelector('.ep-tbl-wrap');
    if (srch && wrap) {
      srch.oninput = function () {
        econState.tblSearch = srch.value;
        var E = getEconomyData(state);
        wrap.innerHTML = buildEconTable(E, getMergedNodesList(E));
        bindTableInner(container, wrap, state);
      };
    }
    if (wrap) bindTableInner(container, wrap, state);
  }

  // =========================================================================
  // 2. PROCESSES TAB (#view-processes)
  // =========================================================================
  var procState = {
    openWaveId: null,
    waveFilter: 'auto',
    routeMode: 'classes',
    taskFilter: 'all',
    taskSearch: '',
    taskLimit: 60,
    statusData: null,
    statusFetchedAt: 0,
    statusFetching: false
  };

  function fetchProcStatus(onDone) {
    if (typeof fetch !== 'function') return;
    var now = Date.now();
    if (procState.statusFetching) return;
    if (procState.statusData && (now - procState.statusFetchedAt) < 15000) return;
    procState.statusFetching = true;
    fetch('/api/status', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        procState.statusFetching = false;
        procState.statusFetchedAt = Date.now();
        if (data && typeof data === 'object') {
          procState.statusData = data;
          if (typeof onDone === 'function') onDone();
        }
      })
      .catch(function () {
        procState.statusFetching = false;
        procState.statusFetchedAt = Date.now();
      });
  }

  function normStage5(card) {
    var s = String((card && card.status) || '').toLowerCase().trim();
    if ((card && card.isDone) || s === 'done' || s === 'closed' || s === 'completed') return 'done';
    if (s === 'in-progress' || s === 'in_progress' || s === 'running') return 'run';
    if (s === 'review' || s === 'in-review') return 'review';
    if (s === 'todo' || s === 'assigned' || s === 'ready') return 'asgn';
    return 'backlog';
  }

  function normCardCodeEp(val) {
    var s = String(val || '').trim();
    var m = s.match(/card-(\d+)/i);
    return m ? ('card-' + m[1]) : s;
  }

  function uniqCodesEp(list, selfCode) {
    var out = [];
    var seen = Object.create(null);
    if (!Array.isArray(list)) return out;
    for (var i = 0; i < list.length; i += 1) {
      var code = normCardCodeEp(list[i]);
      if (!code || code === selfCode || seen[code]) continue;
      seen[code] = true;
      out.push(code);
    }
    return out;
  }

  function fmtDurShortEp(sec) {
    var s = Math.round(num(sec));
    if (s <= 0) return '';
    if (s >= 3600) return (s / 3600).toFixed(1) + tr('v3.ep.unit.hrs', 'h');
    if (s >= 60) {
      var m = Math.floor(s / 60);
      var rem = s % 60;
      return rem > 0 ? (m + tr('v3.ep.unit.min', 'm') + ' ' + rem + tr('v3.ep.unit.sec', 's')) : (m + tr('v3.ep.unit.min', 'm'));
    }
    return s + tr('v3.ep.unit.sec', 's');
  }

  function extractCardDepsMap(cards, cardLinks) {
    var afterByCode = Object.create(null);
    var blocksByCode = Object.create(null);
    for (var i = 0; i < cards.length; i += 1) {
      var c = cards[i];
      if (!c) continue;
      var code = normCardCodeEp(c.code || c.id);
      if (!code) continue;
      var rawAfter = [].concat(Array.isArray(c.deps) ? c.deps : [], Array.isArray(c.after) ? c.after : []);
      var labels = Array.isArray(c.labels) ? c.labels : [];
      for (var li = 0; li < labels.length; li += 1) {
        var am = String(labels[li] || '').match(/^after-(card-\d+)$/i);
        if (am) rawAfter.push(am[1]);
      }
      var afterList = uniqCodesEp(rawAfter, code);
      afterByCode[code] = afterList;
      var rawBlocks = [].concat(Array.isArray(c.blocks) ? c.blocks : [], Array.isArray(c.dependents) ? c.dependents : []);
      blocksByCode[code] = uniqCodesEp(rawBlocks, code);
    }
    if (Array.isArray(cardLinks)) {
      for (var ki = 0; ki < cardLinks.length; ki += 1) {
        var lk = cardLinks[ki];
        if (!lk || lk.type !== 'after') continue;
        var from = normCardCodeEp(lk.from);
        var to = normCardCodeEp(lk.to);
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

  function extractParentGoalRef(c) {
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

  function isUmbrellaGoalCard(c) {
    if (!c) return false;
    if (c.isGoalTag === true) return true;
    var labels = Array.isArray(c.labels) ? c.labels : [];
    for (var i = 0; i < labels.length; i += 1) {
      var s = String(labels[i] || '').toLowerCase().trim();
      if (s === '#goal' || s === 'goal-tag') return true;
    }
    return false;
  }

  function renderProcTaskMarkersHtml(t) {
    var pills = [];
    if (t.isGoalTag) {
      pills.push('<span class="ep-mk-pill umbrella" data-mk-umbrella="1" data-mk-goal="1">' + esc(tr('v3.ep.mk.umbrellaGoal', 'Umbrella #goal')) + '</span>');
    } else if (t.parentGoal) {
      var gShort = /^card-\d+$/i.test(t.parentGoal)
        ? ('#goal #' + t.parentGoal.replace(/^card-/i, ''))
        : (t.parentGoal.indexOf('#') === 0 ? t.parentGoal : ('#goal ' + t.parentGoal.slice(0, 12)));
      pills.push('<span class="ep-mk-pill goal" data-mk-goal="1" title="' + esc(t.parentGoal) + '">' + esc(gShort) + '</span>');
    }

    var tok = num(t.tokens);
    var sec = num(t.seconds);
    if (tok > 0 || sec > 0) {
      var telParts = [];
      if (tok > 0) telParts.push(fmtTok(tok));
      if (sec > 0) telParts.push(fmtDurShortEp(sec));
      pills.push('<span class="ep-mk-pill tel" data-mk-telemetry="known">' + esc(telParts.join(' \u00b7 ')) + '</span>');
    } else {
      pills.push('<span class="ep-mk-pill unk" data-mk-telemetry="unknown">' + esc(tr('v3.ep.mk.unknown', 'unknown')) + '</span>');
    }

    var retries = num(t.retries);
    if (retries > 0) {
      pills.push('<span class="ep-mk-pill ret" data-mk-retries="' + retries + '" title="' + esc(tr('v3.ep.mk.retriesTitle', 'Retries: {n}', { n: retries })) + '">\u21ba ' + retries + '</span>');
    }

    var blk = num(t.blocksCount);
    if (blk > 0) {
      pills.push('<span class="ep-mk-pill blk" data-mk-blocks="' + blk + '">' + esc(tr('v3.ep.mk.blocks', 'blocks {n}', { n: blk })) + '</span>');
    }

    var aft = num(t.afterCount);
    if (aft > 0) {
      pills.push('<span class="ep-mk-pill dep" data-mk-after="' + aft + '">' + esc(tr('v3.ep.mk.after', 'after {n}', { n: aft })) + '</span>');
    }

    return '<div class="ep-task-mk">' + pills.join('') + '</div>';
  }

  function renderProcTaskCardHtml(t, stateLbl) {
    var dotCls = t.state === 'backlog' ? 'queue' : (t.state === 'review' ? 'run' : t.state);
    var tagCls = t.state === 'backlog' ? '' : (t.state === 'review' ? 'run' : t.state);
    var openId = t.code || t.id || '';
    var shell = root.FORMA_V3_SHELL;
    var modelBadge = (shell && typeof shell.resolveModelBadge === 'function')
      ? shell.resolveModelBadge(root.FORMA_V3_STATE, t.who || 'Run', t.model)
      : null;
    var overrideTag = (t.modelSource === 'override')
      ? '<span class="v3-override-badge" title="' + esc(tr('v3.model.overrideTitle', 'Overrides active harness preset model')) + '">override</span>'
      : '';
    var modelHtml = modelBadge
      ? '<span class="v3-model-pill" title="' + esc(modelBadge.title || '') + '">' + esc(modelBadge.label) + '</span>' + overrideTag
      : overrideTag;
    return '<div class="ep-task" data-open-card="' + esc(openId) + '" role="button" tabindex="0" title="' + esc(tr('v3.ep.proc.openCardTitle', 'Open card details')) + '">' +
      '<div class="ep-task-row">' +
        '<span class="ep-task-main">' +
          '<span class="ep-wdot ' + dotCls + '"></span>' +
          '<span class="ep-task-code">' + esc(t.code) + '</span>' +
          '<span class="ep-task-name" title="' + esc(t.title) + '">' + esc(t.title) + '</span>' +
        '</span>' +
        modelHtml +
        '<span class="ep-wtag ' + tagCls + '">' + esc(stateLbl[t.state] || t.state) + (t.who ? (' \u00b7 ' + esc(t.who)) : '') + '</span>' +
      '</div>' +
      renderProcTaskMarkersHtml(t) +
    '</div>';
  }

  function formatWavePillLabel(w) {
    return String((w && w.label) || 'W?');
  }

  function buildProgramWavesModel(state) {
    var S = resolveState(state);
    var cards = Array.isArray(S.cards) ? S.cards : [];
    var targetTasks = (S.goals && Array.isArray(S.goals.targetTasks)) ? S.goals.targetTasks : [];
    var depsMaps = extractCardDepsMap(cards, S.cardLinks);

    var titleById = Object.create(null);
    for (var ti = 0; ti < targetTasks.length; ti += 1) {
      var g = targetTasks[ti];
      if (!g) continue;
      if (g.id) titleById[g.id] = g.short || g.name || g.id;
      if (g.cardId) titleById[g.cardId] = g.short || g.name || g.cardId;
    }
    for (var ci = 0; ci < cards.length; ci += 1) {
      var card = cards[ci];
      if (card && card.id && !titleById[card.id]) {
        titleById[card.id] = String(card.title || card.id).replace(/^card-\d+\s*[\u00b7\-]\s*/i, '');
      }
    }

    var flatWaveMap = Object.create(null);
    var soloTasks = [];
    var soloCounts = { done: 0, run: 0, review: 0, asgn: 0, backlog: 0, tokens: 0, estUsd: 0 };

    var ord5 = { run: 0, review: 1, asgn: 2, backlog: 3, done: 4 };

    for (var i = 0; i < cards.length; i += 1) {
      var c = cards[i];
      var wRaw = String(c.wave || '').toLowerCase().trim();
      var st5 = normStage5(c);
      var sp = c.spend || {};
      var cTok = num(c.tokens != null ? c.tokens : sp.tokens);
      var cSec = num(c.seconds != null ? c.seconds : (sp.seconds != null ? sp.seconds : sp.durationSec));
      var cAtt = num(c.attempts != null ? c.attempts : sp.attempts);
      var cRet = num(c.retries != null ? c.retries : (c.returns != null ? c.returns : (sp.retries != null ? sp.retries : (sp.returns != null ? sp.returns : (cAtt > 1 ? cAtt - 1 : 0)))));
      var cUsd = num(sp.estUsd);
      var cCode = normCardCodeEp(c.code || c.id || 'card');
      var taskItem = {
        id: c.id || cCode,
        code: c.code || c.id || 'card',
        num: num(c.num),
        title: String(c.title || c.id || '').replace(/^card-\d+\s*[\u00b7\-]\s*/i, ''),
        state: st5,
        who: c.assignee || (c.epicNum ? ('E' + c.epicNum) : ''),
        isGoalTag: isUmbrellaGoalCard(c),
        parentGoal: extractParentGoalRef(c),
        tokens: cTok,
        seconds: cSec,
        retries: cRet,
        blocksCount: (depsMaps.blocksByCode[cCode] || []).length,
        afterCount: (depsMaps.afterByCode[cCode] || []).length
      };

      if (!wRaw || wRaw === 'none' || wRaw === 'null' || wRaw === 'undefined') {
        soloTasks.push(taskItem);
        soloCounts[st5] += 1;
        soloCounts.tokens += cTok;
        soloCounts.estUsd += cUsd;
        continue;
      }

      if (!flatWaveMap[wRaw]) {
        flatWaveMap[wRaw] = {
          id: wRaw,
          progId: wRaw,
          progTitle: waveHuman(wRaw),
          waveId: wRaw,
          label: waveShort(wRaw),
          title: waveHuman(wRaw),
          kind: 'wave',
          goalSet: Object.create(null),
          total: 0, done: 0, run: 0, review: 0, assigned: 0, backlog: 0,
          running: 0, active: 0, tokens: 0, estUsd: 0, tasks: []
        };
      }
      var pw = flatWaveMap[wRaw];
      var gRef = taskItem.parentGoal || ((Array.isArray(c.forGoals) && c.forGoals[0]) ? String(c.forGoals[0]).trim() : ((Array.isArray(c.goalOf) && c.goalOf[0]) ? String(c.goalOf[0]).trim() : ''));
      if (gRef) pw.goalSet[gRef] = true;
      pw.total += 1;
      if (st5 === 'done') pw.done += 1;
      else if (st5 === 'run') pw.run += 1;
      else if (st5 === 'review') pw.review += 1;
      else if (st5 === 'asgn') pw.assigned += 1;
      else pw.backlog += 1;
      pw.tokens += cTok;
      pw.estUsd += cUsd;
      pw.tasks.push(taskItem);
    }

    var allProgramWaves = Object.keys(flatWaveMap).map(function (wk) {
      var w = flatWaveMap[wk];
      w.running = w.run + w.review;
      w.active = w.total - w.done;
      var apiWave = Array.isArray(S.waves) ? S.waves.filter(function (aw) { return aw && (aw.id === w.waveId || aw.waveId === w.waveId); })[0] : null;
      w.readyCount = (apiWave && apiWave.readyCount != null)
        ? num(apiWave.readyCount)
        : w.tasks.filter(function (t) { return t.state !== 'done' && t.afterCount === 0; }).length;
      w.blockedCount = (apiWave && apiWave.blockedCount != null)
        ? num(apiWave.blockedCount)
        : w.tasks.filter(function (t) { return t.state !== 'done' && t.afterCount > 0; }).length;
      w.status = w.running > 0 ? 'run' : (w.assigned > 0 ? 'asgn' : (w.backlog > 0 ? 'backlog' : 'done'));
      w.completionPct = w.total ? Math.round((w.done / w.total) * 100) : 100;
      var gKeys = Object.keys(w.goalSet);
      if (gKeys.length === 1 && titleById[gKeys[0]]) {
        w.title = waveHuman(w.waveId) + ' \u00b7 ' + String(titleById[gKeys[0]]).slice(0, 64);
      }
      w.tasks.sort(function (a, b) {
        if (ord5[a.state] !== ord5[b.state]) return ord5[a.state] - ord5[b.state];
        return b.num - a.num;
      });
      return w;
    }).sort(function (a, b) {
      return waveSortNum(a.waveId) - waveSortNum(b.waveId);
    });

    var programs = [];

    soloTasks.sort(function (a, b) {
      if (ord5[a.state] !== ord5[b.state]) return ord5[a.state] - ord5[b.state];
      return b.num - a.num;
    });
    var soloTotal = soloTasks.length;
    var soloGroup = {
      id: 'standalone',
      progId: 'standalone',
      progTitle: tr('v3.ep.wave.soloHuman', 'Standalone (outside waves)'),
      waveId: 'unassigned',
      label: tr('v3.ep.wave.soloShort', 'Standalone'),
      title: tr('v3.ep.wave.soloHuman', 'Standalone (outside waves)'),
      kind: 'solo',
      total: soloTotal,
      done: soloCounts.done,
      run: soloCounts.run,
      review: soloCounts.review,
      assigned: soloCounts.asgn,
      backlog: soloCounts.backlog,
      running: soloCounts.run + soloCounts.review,
      active: soloTotal - soloCounts.done,
      status: (soloCounts.run + soloCounts.review) > 0 ? 'run' : (soloCounts.asgn > 0 ? 'asgn' : (soloCounts.backlog > 0 ? 'backlog' : 'done')),
      completionPct: soloTotal ? Math.round((soloCounts.done / soloTotal) * 100) : 100,
      tokens: soloCounts.tokens,
      estUsd: soloCounts.estUsd,
      tasks: soloTasks
    };

    return { programs: programs, programWaves: allProgramWaves, solo: soloGroup };
  }

  function buildFunnelSvg(stages) {
    var revCnt = num(stages.review);
    var totalCnt = num(stages.backlog) + num(stages.assigned) + num(stages.run) + revCnt + num(stages.done);
    var W = 540, H = 256;
    var rows = [
      { label: tr('v3.ep.proc.funnel.total', 'Total tasks'), count: totalCnt, color: '#6f5a42', tip: tr('v3.ep.proc.funnel.totalTip', 'Total cards on the board') },
      { label: tr('v3.ep.proc.funnel.backlog', 'Backlog (Queue)'), count: num(stages.backlog), color: '#9b927f', tip: tr('v3.ep.proc.funnel.backlogTip', 'Awaiting slicing or assignment') },
      { label: tr('v3.ep.proc.funnel.asgn', 'Assigned'), count: num(stages.assigned), color: '#3b6d96', tip: tr('v3.ep.proc.funnel.asgnTip', 'Assigned to a node/runner, awaiting start') },
      { label: tr('v3.ep.proc.funnel.run', 'In Progress (Run)'), count: num(stages.run), color: '#d4762a', tip: tr('v3.ep.proc.funnel.runTip', 'Cards currently in execution') },
      { label: tr('v3.ep.proc.funnel.review', 'Review'), count: revCnt, color: '#a8602c', tip: tr('v3.ep.proc.funnel.reviewTip', 'Cards awaiting review or acceptance') },
      { label: tr('v3.ep.proc.funnel.done', 'Done'), count: num(stages.done), color: '#2f8f54', tip: tr('v3.ep.proc.funnel.doneTip', 'Closed and accepted cards') }
    ];
    var maxC = Math.max(rows[0].count, 1);
    var ml = 128, mr = 86, pw = W - ml - mr;
    var g = '';
    for (var i = 0; i < rows.length; i += 1) {
      var r = rows[i];
      var y = 14 + i * 39;
      var bw = Math.max(r.count > 0 ? 12 : 4, (r.count / maxC) * pw);
      var x = ml + (pw - bw) / 2;
      var pct = Math.round((r.count / maxC) * 100);
      var tip = [r.label, tr('v3.ep.proc.funnel.ofAll', 'Cards: {count} ({pct}% of total)', { count: r.count, pct: pct }), r.tip].join(' \u00b7 ');
      g += '<g class="ep-svg-hit" data-ep-tip="' + esc(tip) + '">';
      g += '<text x="' + (ml - 10) + '" y="' + (y + 18) + '" text-anchor="end" font-size="11" font-weight="600" fill="var(--ink, #242019)">' + esc(r.label) + '</text>';
      g += '<rect x="' + ml + '" y="' + (y + 4) + '" width="' + pw + '" height="22" rx="6" fill="var(--paper-2, #efe7d7)"/>';
      g += '<rect x="' + x.toFixed(1) + '" y="' + (y + 4) + '" width="' + bw.toFixed(1) + '" height="22" rx="6" fill="' + r.color + '"/>';
      g += '<text x="' + (W - mr + 8) + '" y="' + (y + 19) + '" font-size="10.5" font-weight="700" font-family="IBM Plex Mono, monospace" fill="var(--ink, #242019)">' + r.count + ' \u00b7 ' + pct + '%</text>';
      g += '</g>';
    }
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(tr('v3.ep.proc.chart1Aria', 'Task stage funnel')) + '">' + g + '</svg>';
  }

  function renderProcessesTab(containerArg, stateArg) {
    injectStyles();
    var container = containerArg || (typeof document !== 'undefined' ? document.getElementById('view-processes') : null);
    if (!container) return;

    var S = resolveState(stateArg);
    fetchProcStatus(function () { renderProcessesTab(container, S); });
    var Econ = getEconomyData(S);
    var model = buildWavesModel(S, Econ);
    var waves = model.waves;
    var stages = model.stages;
    var progModel = buildProgramWavesModel(S);
    var programs = progModel.programs;
    var programWaves = progModel.programWaves;
    var soloProg = progModel.solo;

    var reviewCount = num(stages.review);
    var totalCards = stages.backlog + stages.assigned + stages.run + reviewCount + stages.done;
    var activeCards = stages.backlog + stages.assigned + stages.run + reviewCount;
    var donePct = totalCards ? Math.round((stages.done / totalCards) * 100) : 0;

    var waveGroups = programWaves;
    var closedWaves = waveGroups.filter(function (w) { return w.done >= w.total && w.total > 0; });
    var activeWaves = waveGroups.filter(function (w) { return w.done < w.total; });
    var runningWaves = waveGroups.filter(function (w) { return w.running > 0; });
    var soloGroup = soloProg.total > 0 ? soloProg : (waves.find(function (w) { return w.kind === 'solo'; }) || soloProg);

    var firstTryPct = (S.summary && S.summary.firstTryPct != null) ? num(S.summary.firstTryPct) : 0;
    var attTotal = num(Econ.totals && Econ.totals.attemptsTotal);
    var cardsWorked = num(Econ.totals && Econ.totals.cardsWorked);
    var retriesTotal = num(Econ.totals && Econ.totals.retriesTotal);
    var attemptFirstTryPct = attTotal > 0 ? Math.round(((attTotal - retriesTotal) / attTotal) * 1000) / 10 : 0;
    var avgAttempts = (Econ.totals && Econ.totals.cardsWithSpend)
      ? Math.round((attTotal / Math.max(1, Econ.totals.cardsWithSpend)) * 100) / 100
      : (cardsWorked ? Math.round((attTotal / cardsWorked) * 10) / 10 : 0);
    var attBudget = num(S.project && S.project.attemptBudget) || 3;

    var allSelectableWaves = programWaves.concat([soloGroup]);
    if (procState.openWaveId && !allSelectableWaves.some(function (w) { return w.id === procState.openWaveId; })) {
      procState.openWaveId = null;
    }

    var activeFilter = procState.waveFilter;
    if (activeFilter === 'auto') {
      activeFilter = runningWaves.length > 0 ? 'current' : (activeWaves.length > 0 ? 'incomplete' : 'all');
    }

    function matchesWaveFilter(w) {
      if (activeFilter === 'current') return w.running > 0;
      if (activeFilter === 'incomplete') return w.done < w.total;
      if (activeFilter === 'done') return w.total > 0 && w.done >= w.total;
      return true;
    }

    // Live red/yellow gates banner
    var stGates = (procState.statusData && procState.statusData.gates) || {};
    var sumWarns = (S.summary && Array.isArray(S.summary.warnings)) ? S.summary.warnings : [];
    var doneOutsideCnt = (S.summary && num(S.summary.doneOutsideDirCount)) || 0;
    var redGatesCnt = num(stGates.redCount);
    var blocks24hCnt = num(stGates.guardBlocks24h);
    var yellowGatesCnt = blocks24hCnt + sumWarns.length + (doneOutsideCnt > 0 ? 1 : 0);
    var gStatus = stGates.status || (redGatesCnt > 0 ? 'red' : (yellowGatesCnt > 0 ? 'warn' : 'ok'));
    var gBadgeCls = gStatus === 'red' ? 'rust' : (gStatus === 'warn' ? 'amber' : 'green');
    var gStatusLbl = gStatus === 'red'
      ? tr('v3.ep.proc.gatesRed', 'Red gate active')
      : (gStatus === 'warn' ? tr('v3.ep.proc.gatesWarn', 'Warnings active') : tr('v3.ep.proc.gatesOk', 'All green'));
    var gDotColor = gStatus === 'red' ? '#c93c37' : (gStatus === 'warn' ? '#d4762a' : '#2f8f54');

    var gatesBannerHtml =
      '<div class="ep-disclaimer" style="margin-bottom:10px">' +
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
          '<span style="width:9px;height:9px;border-radius:50%;background:' + gDotColor + ';display:inline-block"></span>' +
          '<strong>' + esc(tr('v3.ep.proc.gatesTitle', 'Live Gates')) + ':</strong>' +
          '<span class="ep-badge ' + gBadgeCls + '">' + esc(gStatusLbl) + '</span>' +
          '<span class="ep-badge ' + (redGatesCnt > 0 ? 'rust' : 'green') + '">' + esc(tr('v3.ep.proc.gatesRedCnt', 'Red: {n}', { n: redGatesCnt })) + '</span>' +
          '<span class="ep-badge ' + (blocks24hCnt > 0 ? 'amber' : '') + '">' + esc(tr('v3.ep.proc.gatesBlocks', 'Blocks (24h): {n}', { n: blocks24hCnt })) + '</span>' +
          '<span class="ep-badge ' + (sumWarns.length > 0 ? 'amber' : '') + '">' + esc(tr('v3.ep.proc.gatesWarns', 'Warnings: {n}', { n: sumWarns.length })) + '</span>' +
          (doneOutsideCnt > 0 ? '<span class="ep-badge amber">' + esc(tr('v3.ep.proc.doneOutsideDir', 'Done outside done/: {n}', { n: doneOutsideCnt })) + '</span>' : '') +
        '</div>' +
      '</div>';

    // Now Running / Current Wave spotlight
    var stateLbl = {
      done: tr('v3.ep.proc.stage.done', 'done'),
      run: tr('v3.ep.proc.stage.run', 'in progress'),
      review: tr('v3.ep.proc.stage.review', 'review'),
      asgn: tr('v3.ep.proc.stage.assigned', 'assigned'),
      backlog: tr('v3.ep.proc.stage.backlog', 'backlog')
    };

    var spotlightWaves = runningWaves.length ? runningWaves : activeWaves.slice(0, 2);
    var spotlightBody = '';
    if (spotlightWaves.length) {
      spotlightBody = spotlightWaves.slice(0, 3).map(function (sw) {
        var liveTasks = (sw.tasks || []).filter(function (t) { return t.state !== 'done'; }).slice(0, 8);
        return '<div style="padding:10px 12px;border:1px solid #e2d8c3;border-radius:10px;background:#fffdf8;margin-top:8px">' +
          '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px">' +
            '<button type="button" data-open-wave="' + esc(sw.id) + '" style="background:none;border:none;padding:0;font:inherit;cursor:pointer;text-align:left;font-weight:700;color:#242019">' +
              esc(sw.progTitle) + ' \u00b7 <span style="color:#b85c2d">' + esc(sw.label) + '</span>' +
            '</button>' +
            '<div style="display:inline-flex;flex-wrap:wrap;gap:5px;align-items:center">' +
              (sw.run ? '<span class="ep-wtag run">' + esc(stateLbl.run) + ': ' + sw.run + '</span>' : '') +
              (sw.review ? '<span class="ep-wtag run">' + esc(stateLbl.review) + ': ' + sw.review + '</span>' : '') +
              (sw.assigned ? '<span class="ep-wtag asgn">' + esc(stateLbl.asgn) + ': ' + sw.assigned + '</span>' : '') +
              (sw.backlog ? '<span class="ep-wtag">' + esc(stateLbl.backlog) + ': ' + sw.backlog + '</span>' : '') +
              '<span class="ep-wtag done">' + esc(stateLbl.done) + ': ' + sw.done + '/' + sw.total + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="ep-tasks-grid">' +
            liveTasks.map(function (t) {
              return renderProcTaskCardHtml(t, stateLbl);
            }).join('') +
          '</div>' +
        '</div>';
      }).join('');
    } else {
      spotlightBody = '<div class="ep-phead-sub" style="padding:8px 0">' + esc(tr('v3.ep.proc.nowNone', 'All program waves are completed.')) + '</div>';
    }

    var spotlightHtml =
      '<section class="ep-panel" style="border-left:4px solid #c96a22">' +
        '<div class="ep-phead">' +
          '<div><h3>' + esc(tr('v3.ep.proc.nowTitle', 'Now Running \u00b7 Current Wave')) + '</h3>' +
          (!runningWaves.length && activeWaves.length ? '<div class="ep-phead-sub">' + esc(tr('v3.ep.proc.nowIdle', 'No wave currently in progress; showing next incomplete wave.')) + '</div>' : '') +
          '</div>' +
          '<span class="ep-badge ' + (runningWaves.length ? 'amber' : 'green') + '">' + esc(runningWaves.length ? tr('v3.ep.proc.activeBadge', '{n} act.', { n: runningWaves.length }) : tr('v3.ep.proc.kpi.allDone', 'all done')) + '</span>' +
        '</div>' +
        spotlightBody +
      '</section>';

    // Wave drawer for selected program::wave or standalone
    var curWave = allSelectableWaves.find(function (w) { return w.id === procState.openWaveId; });
    var drawerHtml = '';
    if (curWave) {
      var slotsCap = Math.min(Math.max(curWave.total, 1), 40);
      var sDone = Math.round((curWave.done / Math.max(1, curWave.total)) * slotsCap);
      var sRun = Math.round((curWave.running / Math.max(1, curWave.total)) * slotsCap);
      var sAsgn = Math.round((curWave.assigned / Math.max(1, curWave.total)) * slotsCap);
      var sBack = Math.max(0, slotsCap - sDone - sRun - sAsgn);
      var repeat = function (str, n) { var out = ''; for (var ri = 0; ri < n; ri += 1) out += str; return out; };
      var slotsHtml = repeat('<i class="ep-slot done"></i>', sDone)
        + repeat('<i class="ep-slot run"></i>', sRun)
        + repeat('<i class="ep-slot asgn"></i>', sAsgn)
        + repeat('<i class="ep-slot"></i>', sBack);

      var allTasks = curWave.tasks || [];
      var q = String(procState.taskSearch || '').toLowerCase().trim();
      var filteredTasks = allTasks.filter(function (t) {
        if (procState.taskFilter !== 'all' && t.state !== procState.taskFilter) return false;
        if (!q) return true;
        return String(t.code || '').toLowerCase().indexOf(q) >= 0 ||
          String(t.title || '').toLowerCase().indexOf(q) >= 0 ||
          String(t.who || '').toLowerCase().indexOf(q) >= 0;
      });
      var limit = Math.max(20, num(procState.taskLimit) || 60);
      var shownTasks = filteredTasks.slice(0, limit);
      var remaining = Math.max(0, filteredTasks.length - shownTasks.length);
      var econMeta = curWave.tokens > 0 ? '<span class="ep-badge">' + esc(fmtTok(curWave.tokens)) + ' \u00b7 ' + esc(fmtUsdExact(curWave.estUsd)) + '</span>' : '';
      var countSub = filteredTasks.length > shownTasks.length
        ? tr('v3.ep.proc.shownRange', 'Showing {shown} of {total} cards', { shown: shownTasks.length, total: filteredTasks.length })
        : tr('v3.ep.proc.shownTotal', 'Cards in group: {n}', { n: filteredTasks.length });
      var moreBtnHtml = remaining > 0
        ? '<div class="ep-wd-more-wrap"><button type="button" class="ep-btn ep-wd-more" id="ep-wd-more">' + esc(tr('v3.ep.proc.showMore', 'Show more ({n} remaining)', { n: remaining })) + '</button></div>'
        : '';

      drawerHtml =
        '<div class="ep-drawer" role="region" aria-label="' + esc(tr('v3.ep.proc.drawerAria', 'Selected wave cards')) + '">' +
          '<div class="ep-drawer-head">' +
            '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px">' +
              '<span class="ep-drawer-title">' + esc(curWave.title) + '</span>' +
              econMeta +
              (curWave.readyCount > 0 ? '<span class="ep-badge green">' + esc(tr('v3.ep.proc.waveReady', 'ready: {n}', { n: curWave.readyCount })) + '</span>' : '') +
              (curWave.blockedCount > 0 ? '<span class="ep-badge amber">' + esc(tr('v3.ep.proc.waveBlocked', 'blocked: {n}', { n: curWave.blockedCount })) + '</span>' : '') +
            '</div>' +
            '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:5px">' +
              (curWave.run ? '<span class="ep-wtag run">' + esc(stateLbl.run) + ': ' + curWave.run + '</span>' : '') +
              (curWave.review ? '<span class="ep-wtag run">' + esc(stateLbl.review) + ': ' + curWave.review + '</span>' : '') +
              (curWave.assigned ? '<span class="ep-wtag asgn">' + esc(stateLbl.asgn) + ': ' + curWave.assigned + '</span>' : '') +
              (curWave.backlog ? '<span class="ep-wtag">' + esc(stateLbl.backlog) + ': ' + curWave.backlog + '</span>' : '') +
              '<span class="ep-wtag done">' + esc(stateLbl.done) + ': ' + curWave.done + '/' + curWave.total + ' (' + curWave.completionPct + '%)</span>' +
              '<button type="button" class="ep-btn" id="ep-wd-close" aria-label="' + esc(tr('v3.ep.proc.drawerClose', 'Collapse')) + '">\u00d7</button>' +
            '</div>' +
          '</div>' +
          '<div class="ep-slots" title="' + esc(tr('v3.ep.proc.slotsTitle', 'Slots bar')) + '">' + slotsHtml + '</div>' +
          '<div class="ep-wd-controls">' +
            '<div class="ep-seg" data-proc-tfilter>' +
              ['all', 'run', 'review', 'asgn', 'backlog', 'done'].map(function (st) {
                var lbl = st === 'all' ? tr('v3.ep.proc.filterAll', 'All ({n})', { n: allTasks.length }) : stateLbl[st];
                return '<button type="button" data-val="' + st + '" aria-pressed="' + (procState.taskFilter === st) + '">' + esc(lbl) + '</button>';
              }).join('') +
            '</div>' +
            '<input type="search" id="ep-wd-search" class="ep-wd-search" value="' + esc(procState.taskSearch || '') + '" placeholder="' + esc(tr('v3.ep.proc.searchPlaceholder', 'Search cards...')) + '" aria-label="' + esc(tr('v3.ep.proc.searchPlaceholder', 'Search cards...')) + '" />' +
            '<span class="ep-phead-sub">' + esc(countSub) + '</span>' +
          '</div>' +
          '<div class="ep-tasks-grid">' +
            (shownTasks.length ? shownTasks.map(function (t) {
              return renderProcTaskCardHtml(t, stateLbl);
            }).join('') : '<div class="ep-phead-sub" style="padding:8px">' + esc(tr('v3.ep.proc.noTasksStatus', 'No cards with the selected status in this group.')) + '</div>') +
          '</div>' +
          moreBtnHtml +
        '</div>';
    }

    // Compact flat wave pills (no giant multi-row program blocks)
    var visibleWavePills = programWaves.filter(matchesWaveFilter).map(function (w) {
      var pD = (w.done / Math.max(1, w.total)) * 100;
      var pR = (w.running / Math.max(1, w.total)) * 100;
      var pA = (w.assigned / Math.max(1, w.total)) * 100;
      var dot = w.running > 0 ? 'run' : (w.done >= w.total ? 'done' : (w.assigned > 0 ? 'asgn' : 'queue'));
      var open = procState.openWaveId === w.id;
      var pillLabel = formatWavePillLabel(w);
      return '<button type="button" class="ep-wpill' + (w.running > 0 ? ' is-run' : (w.done >= w.total ? ' is-done' : '')) + '" data-open-wave="' + esc(w.id) + '" aria-expanded="' + open + '" title="' + esc(w.title) + '">' +
        '<span class="ep-wdot ' + dot + '"></span>' +
        '<span>' + esc(pillLabel) + '</span>' +
        '<span class="ep-wcnt">' + w.done + '/' + w.total + '</span>' +
        '<span class="ep-wfill" aria-hidden="true">' +
          (pD > 0 ? '<i class="f-done" style="width:' + pD.toFixed(1) + '%"></i>' : '') +
          (pR > 0 ? '<i class="f-run" style="width:' + pR.toFixed(1) + '%"></i>' : '') +
          (pA > 0 ? '<i class="f-asgn" style="width:' + pA.toFixed(1) + '%"></i>' : '') +
        '</span>' +
      '</button>';
    }).join('');

    var showSoloInIncomplete = soloGroup.total > 0 && soloGroup.active > 0;
    var showSoloInDone = soloGroup.total > 0 && soloGroup.active === 0;
    var showSoloInAll = soloGroup.total > 0;
    var currentCount = runningWaves.length;
    var incompleteCount = activeWaves.length + (showSoloInIncomplete ? 1 : 0);
    var closedCount = closedWaves.length + (showSoloInDone ? 1 : 0);
    var allCount = programWaves.length + (showSoloInAll ? 1 : 0);

    var soloPillBtn = ((activeFilter === 'all' && showSoloInAll) || (activeFilter === 'incomplete' && showSoloInIncomplete) || (activeFilter === 'done' && showSoloInDone))
      ? '<button type="button" class="ep-wpill' + (soloGroup.running > 0 ? ' is-run' : (soloGroup.active === 0 ? ' is-done' : '')) + '" data-open-wave="standalone" aria-expanded="' + (procState.openWaveId === 'standalone') + '">' +
          '<span class="ep-wdot ' + (soloGroup.running > 0 ? 'run' : (soloGroup.active === 0 ? 'done' : 'asgn')) + '"></span>' +
          '<span>' + esc(tr('v3.ep.wave.soloShort', 'Standalone')) + '</span>' +
          '<span class="ep-wcnt">' + soloGroup.done + '/' + soloGroup.total + '</span>' +
        '</button>'
      : '';

    var compactWavesRowHtml = (soloPillBtn || visibleWavePills)
      ? '<div class="ep-waves-pills" role="tablist">' + soloPillBtn + visibleWavePills + '</div>'
      : '<div class="ep-phead-sub" style="padding:8px 0">' + esc(tr('v3.ep.proc.noProgramsFilter', 'No waves match the selected filter.')) + '</div>';

    // ---- 4 SVG Charts ----
    var funnelSvg = buildFunnelSvg(stages);

    var waveBars = waves.map(function (w) {
      return {
        label: w.kind === 'solo' ? tr('v3.ep.wave.soloShort', 'Standalone') : w.label,
        value: w.total,
        value2: w.done,
        color: '#d4762a',
        color2: '#2f8f54',
        active: procState.openWaveId === w.id,
        actionAttr: 'data-open-wave="' + esc(w.id) + '"',
        rightLabel: w.completionPct + '%',
        tip: [
          w.title,
          tr('v3.ep.tip.done', 'Done: {done}/{total}', { done: w.done, total: w.total }) + ' (' + w.completionPct + '%)',
          tr('v3.ep.tip.activeBreakdown', 'Active: {active} (backlog {b} / asgn {a} / run {r})', { active: w.active, b: w.backlog, a: w.assigned, r: w.run }),
          tr('v3.ep.tip.tokens', 'Tokens: {val}', { val: fmtTok(w.tokens) }) + ' \u00b7 ' + fmtUsdExact(w.estUsd)
        ].join('|')
      };
    });
    var chartWavesSvg = buildHorizBarSvg(waveBars, { width: 560, ml: 84, mr: 54, rowH: 22, aria: tr('v3.ep.proc.chart2Aria', 'Output by waves') });

    var routeItems = [];
    if (procState.routeMode === 'classes') {
      var clsSrc = Array.isArray(Econ.byContourClass) && Econ.byContourClass.length ? Econ.byContourClass : [];
      routeItems = CONTOUR_CLASSES_V2.map(function (cls) {
        var row = clsSrc.filter(function (c) { return c.contourClass === cls.id; })[0] || {};
        var tot = num(row.cardsTotal);
        var dn = num(row.cardsDone);
        var lbl = tr(cls.key, cls.fallback);
        return {
          label: lbl,
          value: tot,
          value2: dn,
          color: '#d4762a',
          color2: cls.color,
          rightLabel: tot ? (dn + '/' + tot) : '0',
          tip: [
            lbl,
            tr('v3.ep.tip.done', 'Done: {done}/{total}', { done: dn, total: tot }),
            tr('v3.ep.tip.tokens', 'Tokens: {val}', { val: fmtTok(row.tokens) })
          ].join('|')
        };
      });
    } else {
      var epicCounts = {};
      for (var bi = 0; bi < BOARDS_V2.length; bi += 1) epicCounts[BOARDS_V2[bi].num] = { total: 0, done: 0 };
      var epicRoutes = Array.isArray(S.routes) ? S.routes.filter(function (r) { return (r.kind === 'contour' || r.kind === 'epic') && r.epicNum; }) : [];
      if (epicRoutes.length) {
        for (var er = 0; er < epicRoutes.length; er += 1) {
          var epR = epicRoutes[er];
          if (epicCounts[epR.epicNum]) {
            epicCounts[epR.epicNum].total += num(epR.total);
            epicCounts[epR.epicNum].done += num(epR.done);
          }
        }
      } else if (Array.isArray(S.cards) && S.cards.length) {
        for (var ci = 0; ci < S.cards.length; ci += 1) {
          var en = extractEpicNum(S.cards[ci].epic);
          if (en && epicCounts[en]) {
            epicCounts[en].total += 1;
            if (normalizeCardState(S.cards[ci].status) === 'done') epicCounts[en].done += 1;
          }
        }
      } else if (Econ.byEpic && Econ.byEpic.length) {
        for (var ei = 0; ei < Econ.byEpic.length; ei += 1) {
          var en2 = extractEpicNum(Econ.byEpic[ei].epic);
          if (en2 && epicCounts[en2]) {
            epicCounts[en2].total += num(Econ.byEpic[ei].cardsTotal);
            epicCounts[en2].done += num(Econ.byEpic[ei].cardsDone);
          }
        }
      }
      routeItems = BOARDS_V2.map(function (b) {
        var cnt = epicCounts[b.num];
        var laneLbl = tr('v3.ep.lane.' + String(b.laneKey).replace('v3.ep.lane.', ''), b.laneKey);
        var metaR = epicRoutes.filter(function (r) { return r.epicNum === b.num; })[0] || {};
        var tipParts = [
          tr('v3.ep.board.' + b.num, b.num + '. ' + b.owner),
          tr('v3.ep.tip.laneClass', 'Group: {group} \u00b7 lane: {lane}', { group: b.group, lane: laneLbl }),
          tr('v3.ep.tip.done', 'Done: {done}/{total}', { done: cnt.done, total: cnt.total })
        ];
        if (metaR.approvalMode) tipParts.push(tr('v3.ep.tip.approval', 'Approval: {val}', { val: metaR.approvalMode }));
        if (metaR.exitGate) tipParts.push(tr('v3.ep.tip.exitGate', 'Exit gate: {val}', { val: metaR.exitGate }));
        if (metaR.returnTarget) tipParts.push(tr('v3.ep.tip.returnTarget', 'Return: {val}', { val: metaR.returnTarget }));
        return {
          label: b.num + '. ' + b.owner + ' (' + laneLbl + ')',
          value: cnt.total,
          value2: cnt.done,
          color: '#d4762a',
          color2: b.color,
          rightLabel: cnt.total ? (cnt.done + '/' + cnt.total) : '0',
          tip: tipParts.join('|')
        };
      });
    }
    var chartRoutesSvg = buildHorizBarSvg(routeItems, { width: 580, ml: 175, mr: 64, rowH: 23, aria: tr('v3.ep.proc.chart3Aria', 'Distribution by routes') });

    var ftItems = (Econ.byWeek || []).map(function (w) {
      return {
        label: String(w.key || '').slice(5),
        value: num(w.firstTryPct),
        topLabel: num(w.firstTryPct).toFixed(0) + '%',
        tip: [
          tr('v3.ep.filter.week', 'Week {key}', { key: w.key }),
          tr('v3.ep.tip.firstTry', '1st try: {val}%', { val: w.firstTryPct }),
          tr('v3.ep.tip.attempts', 'Attempts: {val}', { val: w.attempts }) + ' \u00b7 ' + tr('v3.ep.tip.retries', 'retries: {val}', { val: w.retries }),
          tr('v3.ep.tip.done', 'Done: {done}/{total}', { done: w.doneCards, total: w.cards })
        ].join('|')
      };
    });
    var chartFirstTrySvg = buildLineAreaSvg(ftItems, {
      width: 540, height: 220, minFixed: 50, maxFixed: 100,
      color: '#2f8f54', fill: 'rgba(47,143,84,0.14)',
      refLine: firstTryPct > 0 ? firstTryPct : null,
      refLabel: tr('v3.ep.proc.chart4Ref', 'City benchmark {pct}%', { pct: firstTryPct }),
      fmt: function (v) { return Math.round(v) + '%'; },
      aria: tr('v3.ep.proc.chart4Aria', 'First-try dynamics')
    });

    var roleChips = (Econ.byRole || []).slice(0, 12).map(function (r) {
      var hasRate = r.okRatePct != null && r.okRatePct !== '';
      var rateVal = hasRate ? num(r.okRatePct) : null;
      var dotCls = !hasRate ? 'queue' : (rateVal >= 75 ? 'done' : 'run');
      var rateLbl = hasRate ? (rateVal + '%') : tr('v3.ep.proc.noData', 'no data');
      var tip = [
        r.role,
        tr('v3.ep.tip.tasks', 'Tasks: {val}', { val: r.cards }) + ' \u00b7 ' + tr('v3.ep.tip.firstTry', '1st try: {val}', { val: rateLbl }),
        tr('v3.ep.tip.retries', 'retries: {val}', { val: r.retries }) + ' \u00b7 ' + tr('v3.ep.tip.tokens', 'Tokens: {val}', { val: fmtTok(r.tokens) })
      ].join('|');
      return '<span class="ep-rchip" data-ep-tip="' + esc(tip) + '">' +
        '<span class="ep-wdot ' + dotCls + '"></span>' +
        '<span>' + esc(r.role) + '</span>' +
        '<span class="mono">' + r.cards + tr('v3.ep.unit.cardsShort', 't.') + ' \u00b7 ' + esc(rateLbl) + '</span>' +
      '</span>';
    }).join('');

    var closedListLbl = closedWaves.length ? String(closedWaves.length) : '0';
    var activeListLbl = activeWaves.length ? activeWaves.map(function (w) { return w.label; }).join(', ') : tr('v3.ep.none', 'none');

    container.innerHTML =
      '<div class="ep-shell">' +
        gatesBannerHtml +

        '<div class="ep-kpis">' +
          '<article class="ep-kpi winter">' +
            '<div class="ep-kpi-top"><span class="ep-kl">' + esc(tr('v3.ep.proc.kpi.total', 'Total tasks')) + '</span><span class="ep-kp">' + esc(tr('v3.ep.kpi.closedPct', '{pct}% done', { pct: donePct })) + '</span></div>' +
            '<div class="ep-kv">' + esc(fmtInt(totalCards)) + '</div>' +
            '<div class="ep-ks">' + esc(tr('v3.ep.proc.kpi.stagesSub', 'Backlog: {b} \u00b7 asgn: {a} \u00b7 run: {r}', { b: stages.backlog, a: stages.assigned, r: stages.run })) + '</div>' +
            '<div class="ep-mini-bar"><i style="width:' + donePct + '%;background:#30485c"></i></div>' +
          '</article>' +
          '<article class="ep-kpi spring">' +
            '<div class="ep-kpi-top"><span class="ep-kl">' + esc(tr('v3.ep.proc.kpi.doneActive', 'Done / Active')) + '</span><span class="ep-kp">' + esc(tr('v3.ep.proc.kpi.stages4', '4 stages')) + '</span></div>' +
            '<div class="ep-kv">' + stages.done + ' / ' + activeCards + '</div>' +
            '<div class="ep-ks">' + esc(tr('v3.ep.proc.kpi.inWorkNow', 'In progress now: {r} \u00b7 queued: {q}', { r: stages.run, q: stages.backlog + stages.assigned })) + '</div>' +
          '</article>' +
          '<article class="ep-kpi amber">' +
            '<div class="ep-kpi-top"><span class="ep-kl">' + esc(tr('v3.ep.proc.kpi.waves', 'Waves')) + '</span><span class="ep-kp">' + esc(activeWaves.length ? tr('v3.ep.proc.activeBadge', '{n} act.', { n: activeWaves.length }) : tr('v3.ep.proc.kpi.allDone', 'all done')) + '</span></div>' +
            '<div class="ep-kv">' + closedWaves.length + ' / ' + waveGroups.length + '</div>' +
            '<div class="ep-ks">' + esc(tr('v3.ep.proc.kpi.wavesSub', 'Closed: {closed} \u00b7 active: {active}', { closed: closedListLbl, active: activeListLbl })) + '</div>' +
            '<div class="ep-mini-bar"><i style="width:' + (waveGroups.length ? Math.round((closedWaves.length / waveGroups.length) * 100) : 0) + '%;background:#c27d28"></i></div>' +
          '</article>' +
          '<article class="ep-kpi rust">' +
            '<div class="ep-kpi-top"><span class="ep-kl">' + esc(tr('v3.ep.proc.kpi.standalone', 'Standalone tasks')) + '</span><span class="ep-kp">' + esc(fmtInt(soloGroup.total) + ' \u00b7 ' + tr('v3.ep.proc.kpi.outsideWaves', 'outside waves')) + '</span></div>' +
            '<div class="ep-kv">' + soloGroup.done + ' / ' + soloGroup.active + '</div>' +
            '<div class="ep-ks">' + esc(tr('v3.ep.proc.kpi.standaloneSub', 'Done: {done} \u00b7 active: {active}', { done: soloGroup.done, active: soloGroup.active }) + ' \u00b7 ' + (soloGroup.total ? Math.round((soloGroup.done / soloGroup.total) * 100) : 0) + '%') + '</div>' +
            '<div class="ep-mini-bar"><i style="width:' + (soloGroup.total ? Math.round((soloGroup.done / soloGroup.total) * 100) : 0) + '%;background:#b85a27"></i></div>' +
          '</article>' +
          '<article class="ep-kpi spring">' +
            '<div class="ep-kpi-top"><span class="ep-kl">' + esc(tr('v3.ep.proc.kpi.firstTry', 'First-try pass')) + '</span><span class="ep-kp">' + esc(tr('v3.ep.proc.kpi.cityBadge', 'City')) + '</span></div>' +
            '<div class="ep-kv">' + firstTryPct + '%</div>' +
            '<div class="ep-ks">' + esc(tr('v3.ep.proc.kpi.firstTrySub', 'By attempts (no retry): {pct}% ({ok}/{total})', { pct: attemptFirstTryPct, ok: Math.max(0, attTotal - retriesTotal), total: attTotal })) + '</div>' +
            '<div class="ep-mini-bar"><i style="width:' + firstTryPct + '%;background:#2f8f54"></i></div>' +
          '</article>' +
          '<article class="ep-kpi summer">' +
            '<div class="ep-kpi-top"><span class="ep-kl">' + esc(tr('v3.ep.proc.kpi.avgAtt', 'Avg attempts / task')) + '</span><span class="ep-kp">' + esc(tr('v3.ep.proc.kpi.budgetBadge', 'budget {n}', { n: attBudget })) + '</span></div>' +
            '<div class="ep-kv">' + avgAttempts + '</div>' +
            '<div class="ep-ks">' + esc(tr('v3.ep.proc.kpi.avgAttSub', 'Total attempts: {att} \u00b7 retries: {ret}', { att: attTotal, ret: retriesTotal })) + '</div>' +
          '</article>' +
        '</div>' +

        '<section class="ep-waves-box" aria-label="' + esc(tr('v3.ep.proc.flowsAria', 'Task flows and waves')) + '">' +
          '<div class="ep-waves-head">' +
            '<div class="ep-stage-strip">' +
              '<span class="ep-bar-title">' + esc(tr('v3.ep.proc.flowsTitle', 'Flows')) + '</span>' +
              '<span class="ep-wstat"><span class="ep-wdot queue"></span>' + esc(tr('v3.ep.proc.stage.backlog', 'backlog')) + ' <strong>' + stages.backlog + '</strong></span>' +
              '<span class="ep-path-arrow">\u2192</span>' +
              '<span class="ep-wstat asgn"><span class="ep-wdot asgn"></span>' + esc(tr('v3.ep.proc.stage.assigned', 'assigned')) + ' <strong>' + stages.assigned + '</strong></span>' +
              '<span class="ep-path-arrow">\u2192</span>' +
              '<span class="ep-wstat run"><span class="ep-wdot run"></span>' + esc(tr('v3.ep.proc.stage.run', 'in progress')) + ' <strong>' + stages.run + '</strong></span>' +
              '<span class="ep-path-arrow">\u2192</span>' +
              '<span class="ep-wstat run"><span class="ep-wdot run"></span>' + esc(tr('v3.ep.proc.stage.review', 'review')) + ' <strong>' + reviewCount + '</strong></span>' +
              '<span class="ep-path-arrow">\u2192</span>' +
              '<span class="ep-wstat ok"><span class="ep-wdot done"></span>' + esc(tr('v3.ep.proc.stage.done', 'done')) + ' <strong>' + stages.done + '/' + totalCards + '</strong> \u00b7 ' + donePct + '%</span>' +
            '</div>' +
            '<div class="ep-seg" data-proc-wfilter>' +
              '<button type="button" data-val="current" aria-pressed="' + (activeFilter === 'current') + '">' + esc(tr('v3.ep.proc.filterCurrent', 'Current ({n})', { n: currentCount })) + '</button>' +
              '<button type="button" data-val="incomplete" aria-pressed="' + (activeFilter === 'incomplete') + '">' + esc(tr('v3.ep.proc.filterIncomplete', 'Incomplete ({n})', { n: incompleteCount })) + '</button>' +
              '<button type="button" data-val="done" aria-pressed="' + (activeFilter === 'done') + '">' + esc(tr('v3.ep.proc.filterDone', 'Closed ({n})', { n: closedCount })) + '</button>' +
              '<button type="button" data-val="all" aria-pressed="' + (activeFilter === 'all') + '">' + esc(tr('v3.ep.proc.filterAll', 'All ({n})', { n: allCount })) + '</button>' +
            '</div>' +
          '</div>' +
          compactWavesRowHtml +
          drawerHtml +
        '</section>' +

        '<div class="ep-grid-2">' +
          '<section class="ep-panel">' +
            '<div class="ep-phead"><div><h3>' + esc(tr('v3.ep.proc.chart1Title', '1. Stage funnel')) + '</h3><div class="ep-phead-sub">' + esc(tr('v3.ep.proc.chart1Sub', 'Task flow from backlog to Done ({pct}% complete).', { pct: donePct })) + '</div></div><span class="ep-badge green">' + stages.done + ' / ' + totalCards + '</span></div>' +
            '<div class="ep-chart-box">' + funnelSvg + '</div>' +
          '</section>' +
          '<section class="ep-panel">' +
            '<div class="ep-phead"><div><h3>' + esc(tr('v3.ep.proc.chart2Title', '2. Output by waves and standalone')) + '</h3><div class="ep-phead-sub">' + esc(tr('v3.ep.proc.chart2Sub', 'Click a bar to open that wave drawer above.')) + '</div></div>' +
              '<div class="ep-chart-legend" style="padding:0"><span><i class="ep-dot" style="background:#2f8f54"></i>' + esc(tr('v3.ep.proc.legendDone', 'done')) + '</span><span><i class="ep-dot" style="background:#d4762a"></i>' + esc(tr('v3.ep.proc.legendActive', 'active')) + '</span></div>' +
            '</div>' +
            '<div class="ep-chart-box ep-chart-scroll-waves">' + chartWavesSvg + '</div>' +
          '</section>' +
        '</div>' +

        '<div class="ep-grid-2">' +
          '<section class="ep-panel">' +
            '<div class="ep-phead">' +
              '<div><h3>' + esc(tr('v3.ep.proc.chart3Title', '3. Distribution by contours')) + '</h3><div class="ep-phead-sub">' + esc(procState.routeMode === 'classes' ? tr('v3.ep.proc.chart3SubClasses', '4 contour classes (2+2+6)') : tr('v3.ep.proc.chart3SubV2', '10 contours (boards.json)')) + '</div></div>' +
              '<div class="ep-seg" data-proc-rmode>' +
                '<button type="button" data-val="classes" aria-pressed="' + (procState.routeMode === 'classes') + '">' + esc(tr('v3.ep.proc.chart3BtnClasses', '4 classes')) + '</button>' +
                '<button type="button" data-val="v2" aria-pressed="' + (procState.routeMode === 'v2') + '">' + esc(tr('v3.ep.proc.chart3BtnV2', '10 contours')) + '</button>' +
              '</div>' +
            '</div>' +
            '<div class="ep-chart-box">' + chartRoutesSvg + '</div>' +
          '</section>' +
          '<section class="ep-panel">' +
            '<div class="ep-phead"><div><h3>' + esc(tr('v3.ep.proc.chart4Title', '4. First-try dynamics')) + '</h3><div class="ep-phead-sub">' + esc(tr('v3.ep.proc.chart4Sub', 'Share of non-retry attempts by week vs City benchmark ({pct}%).', { pct: firstTryPct })) + '</div></div><span class="ep-badge green">' + esc(tr('v3.ep.proc.chart4Badge', 'benchmark {pct}%', { pct: firstTryPct })) + '</span></div>' +
            '<div class="ep-chart-box">' + chartFirstTrySvg + '</div>' +
          '</section>' +
        '</div>' +

        '<section class="ep-panel">' +
          '<div class="ep-phead"><div><h3>' + esc(tr('v3.ep.proc.rolesTitle', 'Active roles (first-try slice)')) + '</h3><div class="ep-phead-sub">' + esc(tr('v3.ep.proc.rolesSub', 'Top-12 profiles by task volume. Green dot = >= 75% first-try pass.')) + '</div></div><span class="ep-badge blue">' + esc(tr('v3.ep.drivers.rolesCount', '{n} roles', { n: (Econ.byRole || []).length })) + '</span></div>' +
          '<div class="ep-roles-chips">' + (roleChips || '<span class="ep-phead-sub">' + esc(tr('v3.ep.proc.noRoles', 'No role telemetry yet')) + '</span>') + '</div>' +
        '</section>' +
      '</div>';

    bindTips(container);
    bindProcessesEvents(container, S);
  }

  function openCardModalInPlace(cardId) {
    if (!cardId) return;
    if (typeof root.FORMA_V3_OPEN_CARD_MODAL === 'function') {
      root.FORMA_V3_OPEN_CARD_MODAL(cardId);
    }
  }

  function bindProcessesEvents(container, state) {
    function redraw() { renderProcessesTab(container, state); }

    container.querySelectorAll('[data-open-card]').forEach(function (el) {
      el.addEventListener('click', function (ev) {
        if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
        var cid = el.getAttribute('data-open-card');
        openCardModalInPlace(cid);
      });
      el.addEventListener('keydown', function (ev) {
        if (ev && (ev.key === 'Enter' || ev.key === ' ')) {
          if (typeof ev.preventDefault === 'function') ev.preventDefault();
          var cid = el.getAttribute('data-open-card');
          openCardModalInPlace(cid);
        }
      });
    });

    container.querySelectorAll('[data-open-wave]').forEach(function (el) {
      el.addEventListener('click', function () {
        var id = el.getAttribute('data-open-wave');
        if (procState.openWaveId === id) {
          procState.openWaveId = null;
          container._epClosedOnce = true;
        } else {
          procState.openWaveId = id;
        }
        procState.taskFilter = 'all';
        procState.taskSearch = '';
        procState.taskLimit = 60;
        redraw();
      });
    });

    var closeBtn = container.querySelector('#ep-wd-close');
    if (closeBtn) {
      closeBtn.onclick = function () {
        procState.openWaveId = null;
        container._epClosedOnce = true;
        redraw();
      };
    }

    var searchInput = container.querySelector('#ep-wd-search');
    if (searchInput) {
      searchInput.oninput = function () {
        procState.taskSearch = searchInput.value || '';
        procState.taskLimit = 60;
        redraw();
      };
    }

    var moreBtn = container.querySelector('#ep-wd-more');
    if (moreBtn) {
      moreBtn.onclick = function () {
        procState.taskLimit = (num(procState.taskLimit) || 60) + 60;
        redraw();
      };
    }

    container.querySelectorAll('[data-proc-wfilter] button').forEach(function (b) {
      b.onclick = function () { procState.waveFilter = b.getAttribute('data-val'); redraw(); };
    });
    container.querySelectorAll('[data-proc-rmode] button').forEach(function (b) {
      b.onclick = function () { procState.routeMode = b.getAttribute('data-val'); redraw(); };
    });
    container.querySelectorAll('[data-proc-tfilter] button').forEach(function (b) {
      b.onclick = function () { procState.taskFilter = b.getAttribute('data-val'); procState.taskLimit = 60; redraw(); };
    });
  }

  // ---- Registration on window.FORMA_V3_TABS ----
  if (root.FORMA_V3_TABS && typeof root.FORMA_V3_TABS.register === 'function') {
    root.FORMA_V3_TABS.register('economy', renderEconomyTab);
    root.FORMA_V3_TABS.register('processes', renderProcessesTab);
  }

  root.FormaV3EP = {
    renderEconomy: renderEconomyTab,
    renderProcesses: renderProcessesTab
  };
})(typeof window !== 'undefined' ? window : globalThis);
