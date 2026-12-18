// FormaMind client: lazy Cordis factory, right-pane tab 'formamind'.
// Mounts the copied shell markup and the UI scripts into the slot DOM node.
window.__ModuleLoader__.load({
  id: '@formamindpro/dsh-forma-mind',
  factory: function (require) {
    var __formamindReact = require('react');
    var __formamindShellHtml = "\n  <header>\n    <div class=\"tabs\" id=\"tabs\"></div>\n    <div class=\"meta\">\n      <span id=\"projectBadge\" class=\"proj-badge\"></span>\n      <span id=\"summary\">\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430...</span>\n      <select id=\"langSelect\" data-lang-select title=\"Language / \u042f\u0437\u044b\u043a\"></select>\n      <button id=\"refreshBtn\">\u041e\u0431\u043d\u043e\u0432\u0438\u0442\u044c</button>\n      <button id=\"resetCacheBtn\" title=\"\u0421\u0431\u0440\u043e\u0441\u0438\u0442\u044c \u043a\u044d\u0448 \u0434\u0430\u043d\u043d\u044b\u0445, \u0432\u043a\u043b\u0430\u0434\u043e\u043a \u0438 \u0430\u0434\u0430\u043f\u0442\u0435\u0440\u043e\u0432\">\u0421\u0431\u0440\u043e\u0441\u0438\u0442\u044c \u043a\u044d\u0448</button>\n    </div>\n  </header>\n  <div class=\"banner\" id=\"banner\">\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u0441\u043e\u043e\u0431\u0449\u0435\u043d\u0438\u0435 \u0432 \u0447\u0430\u0442\u0435 \u0441\u0435\u0441\u0441\u0438\u0438, \u0447\u0442\u043e\u0431\u044b \u043e\u0442\u043e\u0431\u0440\u0430\u0437\u0438\u0442\u044c \u0434\u043e\u0441\u043a\u0443 \u0442\u0435\u043a\u0443\u0449\u0435\u0433\u043e \u043f\u0440\u043e\u0435\u043a\u0442\u0430</div>\n\n  <section class=\"view\" id=\"view-dashboard\">\n    <div id=\"dashTop\"></div>\n  </section>\n\n  <section class=\"view\" id=\"view-kanban\">\n    <div class=\"kbar\" id=\"kbar\">\n      <div class=\"krow\">\n        <input type=\"search\" id=\"kq\" placeholder=\"\u041f\u043e\u0438\u0441\u043a: \u043d\u043e\u043c\u0435\u0440 (107), \u043a\u043e\u0434, \u0437\u0430\u0433\u043e\u043b\u043e\u0432\u043e\u043a\u2026\" />\n        <select id=\"kEpic\" title=\"\u0424\u0438\u043b\u044c\u0442\u0440 \u043f\u043e \u044d\u043f\u0438\u043a\u0443\"></select>\n        <select id=\"kAssignee\" title=\"\u0424\u0438\u043b\u044c\u0442\u0440 \u043f\u043e \u0443\u0437\u043b\u0443\"></select>\n        <select id=\"kPriority\" title=\"\u0424\u0438\u043b\u044c\u0442\u0440 \u043f\u043e \u043f\u0440\u0438\u043e\u0440\u0438\u0442\u0435\u0442\u0443\"></select>\n        <button id=\"kReset\">\u0421\u0431\u0440\u043e\u0441</button>\n        <span class=\"kfound\" id=\"kFound\"></span>\n      </div>\n      <div class=\"krow\" id=\"kFilters\"></div>\n      <div class=\"krow\" id=\"kGoals\"></div>\n      <div class=\"krow\" id=\"kSummary\"></div>\n    </div>\n    <main class=\"board-wrap\" id=\"boardWrap\">\n      <div class=\"board\" id=\"board\"></div>\n    </main>\n  </section>\n\n  <section class=\"view\" id=\"view-economy\"></section>\n  <section class=\"view\" id=\"view-interview\"></section>\n  <section class=\"view\" id=\"view-graphs\"></section>\n  <section class=\"view\" id=\"view-goals\"></section>\n  <section class=\"view\" id=\"view-forma\"></section>\n  <section class=\"view\" id=\"view-docs\"></section>\n  <section class=\"view\" id=\"view-production\">\n    <div id=\"prodFlowHost\"></div>\n    <div id=\"prodExtrasHost\"></div>\n  </section>\n  <section class=\"view\" id=\"view-template\"></section>\n\n  <div class=\"modal-overlay\" id=\"modalOverlay\" hidden>\n    <div class=\"modal\" role=\"dialog\" aria-modal=\"true\">\n      <div class=\"modal-head\">\n        <span class=\"code\" id=\"modalCode\"></span>\n        <button id=\"modalClose\">\u2715 \u0417\u0430\u043a\u0440\u044b\u0442\u044c</button>\n      </div>\n      <div class=\"modal-body\" id=\"modalBody\"></div>\n    </div>\n  </div>";

    function mountFormaMind(root) {
      root.innerHTML = __formamindShellHtml;
// ---- core.js ----
    const STATUSES = [
      { key: "backlog", label: "\u0411\u044d\u043a\u043b\u043e\u0433", color: "var(--st-backlog)" },
      { key: "todo", label: "\u041a \u0440\u0430\u0431\u043e\u0442\u0435", color: "var(--st-todo)" },
      { key: "in-progress", label: "\u0412 \u0440\u0430\u0431\u043e\u0442\u0435", color: "var(--st-progress)" },
      { key: "review", label: "\u041f\u0440\u043e\u0432\u0435\u0440\u043a\u0430", color: "var(--st-review)" },
      { key: "done", label: "\u0413\u043e\u0442\u043e\u0432\u043e", color: "var(--st-done)" }
    ];
    const STATUS_BY_KEY = Object.fromEntries(STATUSES.map((s) => [s.key, s]));
    const BOARD_ACTIVE = new Set(["todo", "in-progress", "review"]);
    const BOARD_ROUTE_DEF = {
      "route-0": ["route0", [["card", "Intent", "card"], ["approve", "@human", "approve5"], ["exec", "Intent", "execSelf"], ["check", "Intent", "checkFact"], ["accept", "@human", "accept"], ["close", "Core", "closeCycle"]]],
      "route-1": ["route1", [["card", "Intent", "card"], ["approve", "@human", "approve"], ["exec", "@copy", "exec"], ["check", "Intent", "check"], ["accept", "@human", "accept"], ["close", "Core", "closeCycle"]]],
      "route-2": ["route2", [["card", "Intent", "cardKit"], ["approve", "@human", "approve"], ["exec", "Run", "exec"], ["check", "Intent", "check"], ["accept", "@human", "accept"], ["close", "Core", "closeCycle"]]],
      "route-3": ["route3", [["card", "Intent", "question"], ["approve", "@human", "approve"], ["exec", "Kit", "gather"], ["check", "Intent", "sumDecision"], ["accept", "@human", "acceptDecision"], ["close", "Core", "closeCycle"]]],
      "route-4": ["route4", [["card", "Intent", "card"], ["approve", "@human", "approve"], ["exec", "Kit", "kitExec"], ["check", "Intent", "check"], ["accept", "@human", "accept"], ["close", "Core", "closeCycle"]]],
      "route-5": ["route5", [["card", "Intent", "card"], ["approve", "@human", "approve"], ["kit", "Kit", "kit"], ["exec", "Run", "exec"], ["check", "Intent", "check"], ["accept", "@human", "accept"], ["close", "Core", "closeCycle"]]],
      "route-6": ["route6", [["card", "Spec", "slice"], ["exec", "Run", "exec"], ["check", "Intent", "check"], ["accept", "@human", "accept"], ["close", "Core", "closeCycle"]]],
      "route-7": ["route7", [["card", "Spec", "slice"], ["kit", "Kit", "kit"], ["exec", "Run", "exec"], ["check", "Intent", "check"], ["accept", "@human", "accept"], ["close", "Core", "closeCycle"]]],
      "route-8": ["route8", [["card", "Spec", "sliceSeg"], ["kit", "Kit", "kitWave"], ["exec", "Run", "exec"], ["check", "Intent", "check"], ["accept", "@human", "accept"], ["close", "Core", "closeCycle"]]]
    };
    const ROUTE_NAMES = {
      "route-0": "\u043d\u0430 \u0445\u043e\u0434\u0443", "route-1": "\u0434\u0432\u043e\u0439\u043d\u0438\u043a", "route-2": "\u043f\u043e\u0440\u0443\u0447\u0435\u043d\u0438\u0435", "route-3": "\u0441\u043e\u0432\u0435\u0442",
      "route-4": "\u043c\u0430\u0441\u0442\u0435\u0440\u0441\u043a\u0430\u044f", "route-5": "\u043f\u043e\u0434 \u0437\u0430\u043a\u0430\u0437", "route-6": "\u043f\u043e \u043e\u0431\u0440\u0430\u0437\u0446\u0443", "route-7": "\u043f\u043e\u043b\u043d\u044b\u0439 \u0445\u043e\u0434",
      "route-8": "\u0441\u0442\u0440\u043e\u0439\u043a\u0430", "over-1": "\u0441\u043a\u043b\u0430\u0434", "over-2": "\u043f\u043e\u0434\u0440\u044f\u0434", "over-3": "\u0442\u0438\u0440\u0430\u0436", "over-4": "\u043f\u0430\u0440\u0442\u0438\u044f"
    };
    const KIT_LABELS = { role: "\u0420\u043e\u043b\u044c", skill: "\u0421\u043a\u0438\u043b\u043b", tool: "\u0418\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442", access: "\u0414\u043e\u0441\u0442\u0443\u043f", data: "\u0414\u0430\u043d\u043d\u044b\u0435", model: "\u041c\u043e\u0434\u0435\u043b\u044c" };
    const KIT_UNITS = ["role", "skill", "tool", "access", "data", "model"];
    const NODE_COLORS = { Intent: "#6366f1", Spec: "#7c879c", Kit: "#6e93f0", Run: "#e3a24e", Core: "#a084e6" };
    const PRIO_META = [
      { key: "high", label: "High", color: "var(--high)" },
      { key: "medium", label: "Medium", color: "var(--medium)" },
      { key: "low", label: "Low", color: "var(--low)" }
    ];
    const TABS = [
      { key: "dashboard", label: "\u0414\u0430\u0448\u0431\u043e\u0440\u0434", view: "view-dashboard" },
      { key: "economy", label: "\u042d\u043a\u043e\u043d\u043e\u043c\u0438\u043a\u0430", view: "view-economy" },
      { key: "interview", label: "\u0418\u043d\u0442\u0435\u0440\u0432\u044c\u044e", view: "view-interview" },
      { key: "graphs", label: "\u0413\u0440\u0430\u0444\u044b", view: "view-graphs" },
      { key: "goals", label: "\u0426\u0435\u043b\u0438", view: "view-goals" },
      { key: "forma", label: "\u0424\u043e\u0440\u043c\u0430", view: "view-forma" },
      { key: "kanban", label: "\u041a\u0430\u043d\u0431\u0430\u043d", view: "view-kanban" },
      { key: "production", label: "\u041f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u043e", view: "view-production" },
      { key: "docs", label: "\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f", view: "view-docs" },
      { key: "template", label: "\u0428\u0430\u0431\u043b\u043e\u043d \u043f\u0440\u043e\u0435\u043a\u0442\u0430", view: "view-template" }
    ];
    const DONE_LIMIT = 8;

    // ---- locales (server.mjs loads every locales/<lang>.json into the payload; en is the canonical default.
    // The built-ins below only cover the first paint before that first payload arrives - the payload wins.) ----
    const FALLBACK_EN = {
      "tab.economy": "Economy", "tab.interview": "Interview", "tab.graphs": "Graphs", "tab.goals": "Goals",
      "tab.dashboard": "Dashboard", "tab.forma": "Forma", "tab.kanban": "Kanban", "tab.docs": "Documentation",
      "tab.production": "Production", "tab.template": "Project",
      "forma.sub.main": "Models", "forma.sub.nodes": "Nodes", "forma.sub.roles": "Roles", "forma.sub.routes": "Routes",
      "forma.sub.laws": "Laws", "forma.sub.skills": "Skills", "forma.sub.mcp": "MCP Connectors", "forma.sub.settings": "Settings",
      "common.refresh": "Refresh", "common.resetCache": "Reset cache", "common.cacheCleared": "Cleared \u2713", "common.reset": "Reset", "common.close": "\u2715 Close", "common.loading": "Loading...",
      "common.waitingMessage": "Waiting for a message...",
      "common.banner": "Type a message in the session chat to show the board of the current project",
      "common.noBoard": "No board (.devtool/features)", "common.cardsSummary": "Cards: {total} \u00b7 done: {done} \u00b7 {pct}%",
      "common.language": "Language",
      "dashboard.cards": "Cards", "dashboard.search": "Search by code, title\u2026",
      "kanban.search": "Search: number (107), code, title\u2026",
      "status.backlog": "Backlog", "status.todo": "To work", "status.in-progress": "Working",
      "status.review": "Review", "status.done": "Done",
      "settings.title": "Project", "settings.epics": "Epics", "settings.waiting": "Settings \u2014 waiting for project data\u2026",
      "pairs.title": "Five pairs \u00b7 AGENTS.md \u00a71", "pairs.node": "Node", "pairs.judges": "Judges one cycle",
      "pairs.collapses": "Collapses into, if the pair breaks", "pairs.decides": "Decides the next cycle", "pairs.mood": "Mood",
      "pair.mood.Intent": "impeccability", "pair.mood.Spec": "flexibility", "pair.mood.Kit": "gentleness", "pair.mood.Run": "patience", "pair.mood.Core": "balance of the four",
      "pairs.feeling": "Mood", "pair.feeling.Intent": "fear", "pair.feeling.Spec": "sadness", "pair.feeling.Kit": "joy", "pair.feeling.Run": "disgust", "pair.feeling.Core": "anger",
      "pair.beautifully": "beautifully", "pair.justly": "justly", "pair.generalization": "generalization",
      "pair.simply": "simply", "pair.completely": "completely", "pair.omission": "omission",
      "pair.naturally": "naturally", "pair.lawfully": "lawfully", "pair.distortion": "distortion",
      "pair.honestly": "honestly", "pair.humanely": "humanely", "pair.substitution": "substitution",
      "pair.individually": "individually", "pair.true_path": "the true path",
      "pair.map_not_territory": "map isn't the territory",
      "docs.title.project": "Project documentation", "docs.title.manual": "Engine manual",
      "docs.search": "Search in book\u2026", "docs.notFound": "Nothing found",
      "docs.noData": "Documentation not found", "docs.emptyToc": "Select a section from the table of contents",
      "docs.unlisted": "Not in table of contents ({n})", "docs.loadingPage": "Loading page\u2026", "docs.buildError": "Error: {err}",
      "graphs.tab.goals": "Goals", "graphs.tab.arsenal": "Arsenal", "graphs.tab.structure": "Structure", "graphs.tab.resources": "Resources",
      "graphs.tab.board": "Board", "graphs.tab.manual": "Manual", "graphs.tab.project": "Project", "graphs.tab.central": "Central",
      "graphs.search": "Search nodes\u2026", "graphs.fit": "Fit", "graphs.stats": "Summary",
      "graphs.nodeInfo": "Node Info", "graphs.pickHint": "Click a node to inspect it",
      "graphs.type": "Type", "graphs.source": "Source", "graphs.degree": "Degree", "graphs.neighbors": "Neighbors",
      "graphs.groups": "Node types", "graphs.showAll": "Show all", "graphs.hideAll": "Hide all",
      "graphs.loadingData": "Loading interactive graph\u2026", "graphs.nodes": "nodes", "graphs.edges": "edges", "graphs.built": "built",
      "graphs.empty": "Graphs are not built (.forma/living/graphs)", "graphs.truncated": "Showing top {n} of {total} edges",
      "interview.empty": "Interview materials not found"
    };
    const FALLBACK_RU = {
      "tab.economy": "\u042d\u043a\u043e\u043d\u043e\u043c\u0438\u043a\u0430", "tab.interview": "\u0418\u043d\u0442\u0435\u0440\u0432\u044c\u044e", "tab.graphs": "\u0413\u0440\u0430\u0444\u044b", "tab.goals": "\u0426\u0435\u043b\u0438",
      "tab.dashboard": "\u0414\u0430\u0448\u0431\u043e\u0440\u0434", "tab.forma": "\u0424\u043e\u0440\u043c\u0430", "tab.kanban": "\u041a\u0430\u043d\u0431\u0430\u043d", "tab.docs": "\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f",
      "tab.production": "\u041f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u043e", "tab.template": "\u041f\u0440\u043e\u0435\u043a\u0442",
      "forma.sub.main": "\u041c\u043e\u0434\u0435\u043b\u0438", "forma.sub.nodes": "\u0423\u0437\u043b\u044b", "forma.sub.roles": "\u0420\u043e\u043b\u0438", "forma.sub.routes": "\u041c\u0430\u0440\u0448\u0440\u0443\u0442\u044b",
      "forma.sub.laws": "\u0417\u0430\u043a\u043e\u043d\u044b", "forma.sub.skills": "\u0421\u043a\u0438\u043b\u043b\u044b", "forma.sub.mcp": "MCP \u041a\u043e\u043d\u043d\u0435\u043a\u0442\u043e\u0440\u044b", "forma.sub.settings": "\u041d\u0430\u0441\u0442\u0440\u043e\u0439\u043a\u0438",
      "common.refresh": "\u041e\u0431\u043d\u043e\u0432\u0438\u0442\u044c", "common.resetCache": "\u0421\u0431\u0440\u043e\u0441\u0438\u0442\u044c \u043a\u044d\u0448", "common.cacheCleared": "\u0421\u0431\u0440\u043e\u0448\u0435\u043d\u043e \u2713", "common.reset": "\u0421\u0431\u0440\u043e\u0441", "common.close": "\u2715 \u0417\u0430\u043a\u0440\u044b\u0442\u044c", "common.loading": "\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430...",
      "common.waitingMessage": "\u041e\u0436\u0438\u0434\u0430\u043d\u0438\u0435 \u0441\u043e\u043e\u0431\u0449\u0435\u043d\u0438\u044f...",
      "common.banner": "\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u0441\u043e\u043e\u0431\u0449\u0435\u043d\u0438\u0435 \u0432 \u0447\u0430\u0442\u0435 \u0441\u0435\u0441\u0441\u0438\u0438, \u0447\u0442\u043e\u0431\u044b \u043e\u0442\u043e\u0431\u0440\u0430\u0437\u0438\u0442\u044c \u0434\u043e\u0441\u043a\u0443 \u0442\u0435\u043a\u0443\u0449\u0435\u0433\u043e \u043f\u0440\u043e\u0435\u043a\u0442\u0430",
      "common.noBoard": "\u041d\u0435\u0442 \u0434\u043e\u0441\u043a\u0438 (.devtool/features)", "common.cardsSummary": "\u041a\u0430\u0440\u0442\u043e\u0447\u0435\u043a: {total} \u00b7 \u0433\u043e\u0442\u043e\u0432\u043e: {done} \u00b7 {pct}%",
      "common.language": "\u042f\u0437\u044b\u043a",
      "dashboard.cards": "\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0438", "dashboard.search": "\u041f\u043e\u0438\u0441\u043a \u043f\u043e \u043a\u043e\u0434\u0443, \u0437\u0430\u0433\u043e\u043b\u043e\u0432\u043a\u0443\u2026",
      "kanban.search": "\u041f\u043e\u0438\u0441\u043a: \u043d\u043e\u043c\u0435\u0440 (107), \u043a\u043e\u0434, \u0437\u0430\u0433\u043e\u043b\u043e\u0432\u043e\u043a\u2026",
      "status.backlog": "\u0411\u044d\u043a\u043b\u043e\u0433", "status.todo": "\u041a \u0440\u0430\u0431\u043e\u0442\u0435", "status.in-progress": "\u0412 \u0440\u0430\u0431\u043e\u0442\u0435",
      "status.review": "\u041f\u0440\u043e\u0432\u0435\u0440\u043a\u0430", "status.done": "\u0413\u043e\u0442\u043e\u0432\u043e",
      "settings.title": "\u041f\u0440\u043e\u0435\u043a\u0442", "settings.epics": "\u042d\u043f\u0438\u043a\u0438", "settings.waiting": "\u041d\u0430\u0441\u0442\u0440\u043e\u0439\u043a\u0438 \u2014 \u043e\u0436\u0438\u0434\u0430\u043d\u0438\u0435 \u0434\u0430\u043d\u043d\u044b\u0445 \u043f\u0440\u043e\u0435\u043a\u0442\u0430\u2026",
      "pairs.title": "\u041f\u044f\u0442\u044c \u043f\u0430\u0440 \u00b7 AGENTS.md \u00a71", "pairs.node": "\u0423\u0437\u0435\u043b", "pairs.judges": "\u0421\u0443\u0434\u0438\u0442 (\u043f\u0440\u0438\u0432\u043b\u0435\u043a\u0430\u0435\u0442)",
      "pairs.collapses": "\u0421\u0445\u043b\u043e\u043f\u044b\u0432\u0430\u0435\u0442\u0441\u044f \u0432 (\u0434\u0435\u0433\u0440\u0430\u0434\u0430\u0446\u0438\u044f, \u0435\u0441\u043b\u0438 \u043f\u0430\u0440\u0430 \u043b\u043e\u043c\u0430\u0435\u0442\u0441\u044f)",
      "pairs.decides": "\u0412\u044b\u0440\u0430\u0432\u043d\u0438\u0432\u0430\u0435\u0442 (\u0440\u0435\u0448\u0430\u0435\u0442, \u0447\u0442\u043e \u0435\u0441\u0442\u044c \u0441\u043b\u0435\u0434\u0443\u044e\u0449\u0438\u0439 \u043a\u0440\u0443\u0433)", "pairs.mood": "\u041d\u0430\u0441\u0442\u0440\u043e\u0435\u043d\u0438\u0435",
      "pair.mood.Intent": "\u0431\u0435\u0437\u0443\u043f\u0440\u0435\u0447\u043d\u043e\u0441\u0442\u044c", "pair.mood.Spec": "\u0433\u0438\u0431\u043a\u043e\u0441\u0442\u044c", "pair.mood.Kit": "\u043c\u044f\u0433\u043a\u043e\u0441\u0442\u044c", "pair.mood.Run": "\u0442\u0435\u0440\u043f\u0435\u043d\u0438\u0435", "pair.mood.Core": "\u0431\u0430\u043b\u0430\u043d\u0441 \u0447\u0435\u0442\u044b\u0440\u0451\u0445",
      "pairs.feeling": "\u041d\u0430\u0441\u0442\u0440\u043e\u0435\u043d\u0438\u0435", "pair.feeling.Intent": "\u0441\u0442\u0440\u0430\u0445", "pair.feeling.Spec": "\u043f\u0435\u0447\u0430\u043b\u044c", "pair.feeling.Kit": "\u0440\u0430\u0434\u043e\u0441\u0442\u044c", "pair.feeling.Run": "\u043e\u0442\u0432\u0440\u0430\u0449\u0435\u043d\u0438\u0435", "pair.feeling.Core": "\u0433\u043d\u0435\u0432",
      "pair.beautifully": "\u043a\u0440\u0430\u0441\u0438\u0432\u043e", "pair.justly": "\u0441\u043f\u0440\u0430\u0432\u0435\u0434\u043b\u0438\u0432\u043e", "pair.generalization": "\u043e\u0431\u043e\u0431\u0449\u0435\u043d\u0438\u0435",
      "pair.simply": "\u043f\u0440\u043e\u0441\u0442\u043e", "pair.completely": "\u043f\u043e\u043b\u043d\u043e", "pair.omission": "\u0443\u043f\u0443\u0449\u0435\u043d\u0438\u0435",
      "pair.naturally": "\u0435\u0441\u0442\u0435\u0441\u0442\u0432\u0435\u043d\u043d\u043e", "pair.lawfully": "\u0437\u0430\u043a\u043e\u043d\u043d\u043e", "pair.distortion": "\u0438\u0441\u043a\u0430\u0436\u0435\u043d\u0438\u0435",
      "pair.honestly": "\u0447\u0435\u0441\u0442\u043d\u043e", "pair.humanely": "\u0447\u0435\u043b\u043e\u0432\u0435\u0447\u043d\u043e", "pair.substitution": "\u043f\u043e\u0434\u043c\u0435\u043d\u0430",
      "pair.individually": "\u0438\u043d\u0434\u0438\u0432\u0438\u0434\u0443\u0430\u043b\u044c\u043d\u043e", "pair.true_path": "\u0438\u0441\u0442\u0438\u043d\u043d\u044b\u0439 \u043f\u0443\u0442\u044c",
      "pair.map_not_territory": "\u043a\u0430\u0440\u0442\u0430 \u043d\u0435 \u0442\u0435\u0440\u0440\u0438\u0442\u043e\u0440\u0438\u044f",
      "docs.title.project": "\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f \u043f\u0440\u043e\u0435\u043a\u0442\u0430", "docs.title.manual": "\u041c\u0430\u043d\u0443\u0430\u043b \u0434\u0432\u0438\u0436\u043a\u0430",
      "docs.search": "\u0418\u0441\u043a\u0430\u0442\u044c \u0432 \u043a\u043d\u0438\u0433\u0435\u2026", "docs.notFound": "\u041d\u0438\u0447\u0435\u0433\u043e \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u043e",
      "docs.noData": "\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u0430", "docs.emptyToc": "\u0412\u044b\u0431\u0435\u0440\u0438\u0442\u0435 \u0440\u0430\u0437\u0434\u0435\u043b \u0432 \u043e\u0433\u043b\u0430\u0432\u043b\u0435\u043d\u0438\u0438",
      "docs.unlisted": "\u041d\u0435 \u0432\u043a\u043b\u044e\u0447\u0435\u043d\u044b \u0432 \u0441\u043e\u0434\u0435\u0440\u0436\u0430\u043d\u0438\u0435 ({n})", "docs.loadingPage": "\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430 \u0441\u0442\u0440\u0430\u043d\u0438\u0446\u044b\u2026", "docs.buildError": "\u041e\u0448\u0438\u0431\u043a\u0430: {err}",
      "graphs.tab.goals": "\u0426\u0435\u043b\u0438", "graphs.tab.arsenal": "\u0410\u0440\u0441\u0435\u043d\u0430\u043b", "graphs.tab.structure": "\u0421\u0442\u0440\u0443\u043a\u0442\u0443\u0440\u0430", "graphs.tab.resources": "\u0420\u0435\u0441\u0443\u0440\u0441\u044b",
      "graphs.tab.board": "\u0414\u043e\u0441\u043a\u0430", "graphs.tab.manual": "\u041c\u0430\u043d\u0443\u0430\u043b", "graphs.tab.project": "\u041f\u0440\u043e\u0435\u043a\u0442", "graphs.tab.central": "\u0426\u0435\u043d\u0442\u0440",
      "graphs.search": "\u041f\u043e\u0438\u0441\u043a \u0432\u0435\u0440\u0448\u0438\u043d\u2026", "graphs.fit": "\u0423\u043c\u0435\u0441\u0442\u0438\u0442\u044c", "graphs.stats": "\u0421\u0432\u043e\u0434\u043a\u0430",
      "graphs.nodeInfo": "\u0421\u0432\u043e\u0439\u0441\u0442\u0432\u0430 \u0432\u0435\u0440\u0448\u0438\u043d\u044b", "graphs.pickHint": "\u041d\u0430\u0436\u043c\u0438\u0442\u0435 \u043d\u0430 \u0432\u0435\u0440\u0448\u0438\u043d\u0443 \u0434\u043b\u044f \u043f\u0440\u043e\u0441\u043c\u043e\u0442\u0440\u0430 \u0441\u0432\u044f\u0437\u0435\u0439",
      "graphs.type": "\u0422\u0438\u043f", "graphs.source": "\u0418\u0441\u0442\u043e\u0447\u043d\u0438\u043a", "graphs.degree": "\u0421\u0432\u044f\u0437\u0435\u0439", "graphs.neighbors": "\u0421\u043e\u0441\u0435\u0434\u0438",
      "graphs.groups": "\u0422\u0438\u043f\u044b \u0432\u0435\u0440\u0448\u0438\u043d", "graphs.showAll": "\u0412\u0441\u0435", "graphs.hideAll": "\u0421\u043a\u0440\u044b\u0442\u044c",
      "graphs.loadingData": "\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430 \u0438\u043d\u0442\u0435\u0440\u0430\u043a\u0442\u0438\u0432\u043d\u043e\u0433\u043e \u0433\u0440\u0430\u0444\u0430\u2026", "graphs.nodes": "\u0432\u0435\u0440\u0448\u0438\u043d", "graphs.edges": "\u0440\u0451\u0431\u0435\u0440", "graphs.built": "\u043f\u043e\u0441\u0442\u0440\u043e\u0435\u043d",
      "graphs.empty": "\u0413\u0440\u0430\u0444\u044b \u043d\u0435 \u043f\u043e\u0441\u0442\u0440\u043e\u0435\u043d\u044b (.forma/living/graphs)", "graphs.truncated": "\u041f\u043e\u043a\u0430\u0437\u0430\u043d\u043e \u0442\u043e\u043f {n} \u0438\u0437 {total} \u0440\u0451\u0431\u0435\u0440",
      "interview.empty": "\u041c\u0430\u0442\u0435\u0440\u0438\u0430\u043b\u044b \u0438\u043d\u0442\u0435\u0440\u0432\u044c\u044e \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u044b"
    };
    let LOCALES = { en: { ...FALLBACK_EN }, ru: { ...FALLBACK_RU } };
    let localeList = ["en", "ru"];
    let defaultLocale = "en";
    // Manual language: localStorage stores the choice inside this host page.
    // No ext-apps widget-state channel exists in DSH.
    let hasManualLang = (() => { try { return !!localStorage.getItem("formamind-lang-manual"); } catch { return false; } })();
    let currentLang = (() => { try { return localStorage.getItem("formamind-lang-manual") || "en"; } catch { return "en"; } })();
    function persistLang(lang) {
      try { localStorage.setItem("formamind-lang-manual", lang); } catch {}
    }
    function setRootLang(lang) {
      try {
        const root = document.getElementById("formamindApp");
        if (root && root.setAttribute) root.setAttribute("lang", lang);
        else if (root) root.lang = lang;
      } catch {}
    }
    if (!LOCALES[currentLang]) currentLang = "en";

    function t(key, params) {
      const dict = LOCALES[currentLang] || {};
      const fb = LOCALES[defaultLocale] || {};
      let s = dict[key] != null ? dict[key] : (fb[key] != null ? fb[key] : key);
      if (params) for (const [k, v] of Object.entries(params)) s = String(s).split("{" + k + "}").join(String(v));
      return s;
    }
    // status chips everywhere read STATUSES[].label - route it through t() once, here
    STATUSES.forEach((s) => {
      const key = s.key, orig = s.label;
      Object.defineProperty(s, "label", { get: () => { const v = t("status." + key); return v === "status." + key ? orig : v; } });
    });

    function syncLangSelects() {
      document.querySelectorAll("[data-lang-select]").forEach((sel) => {
        sel.innerHTML = localeList.map((l) => `<option value="${esc(l)}">${esc(l.toUpperCase())}</option>`).join("");
        sel.value = LOCALES[currentLang] ? currentLang : defaultLocale;
        sel.title = t("common.language");
      });
    }
    function applyStaticTexts() {
      document.getElementById("refreshBtn").textContent = t("common.refresh");
      const rcb = document.getElementById("resetCacheBtn");
      if (rcb) rcb.textContent = t("common.resetCache");
      document.getElementById("banner").textContent = t("common.banner");
      const pq = document.getElementById("pq");
      if (pq) pq.placeholder = t("dashboard.search");
      document.getElementById("kq").placeholder = t("kanban.search");
      document.getElementById("kReset").textContent = t("common.reset");
      const pct = document.getElementById("prodCardsTitle");
      if (pct) pct.textContent = t("dashboard.cards");
      document.getElementById("modalClose").textContent = t("common.close");
    }
    function applyLocales(data) {
      if (!data || !data.locales || typeof data.locales !== "object") return;
      for (const [lang, dict] of Object.entries(data.locales)) {
        if (dict && typeof dict === "object") LOCALES[lang] = Object.assign({}, LOCALES[lang] || {}, dict);
      }
      if (data.defaultLocale && LOCALES[data.defaultLocale]) defaultLocale = data.defaultLocale;
      else if (LOCALES.en) defaultLocale = "en";
      localeList = (Array.isArray(data.localeList) && data.localeList.length ? data.localeList : Object.keys(LOCALES))
        .filter((l) => LOCALES[l])
        .sort((a, b) => (a === defaultLocale ? -1 : b === defaultLocale ? 1 : a.localeCompare(b)));
      if (!hasManualLang && LOCALES[defaultLocale]) currentLang = defaultLocale;
      else if (!LOCALES[currentLang]) currentLang = defaultLocale;
      setRootLang(currentLang);
      syncLangSelects();
      applyStaticTexts();
    }
    function setLang(lang) {
      if (!LOCALES[lang]) return;
      hasManualLang = true;
      currentLang = lang;
      persistLang(lang);
      setRootLang(lang);
      syncLangSelects();
      applyStaticTexts();
      buildTabs();
      if (lastData) render(lastData);
      else setTab(activeTab);
    }

    let reqId = 1;
    let boundWorkspace = "";
    let lastSignature = "";
    let openedAt = Date.now();
    let pollTimer = null;
    let activeTab = "dashboard";
    let lastData = null;
    let lastStats = null;
    const details = new Map();
    const textCache = { interview: null, interviewPages: new Map(), interviewCovers: new Map(), docs: null, docPages: new Map(), docSearch: new Map(), forma: null, formaEngines: new Map(), formaLaw: null, graphs: null, graphify: null, graphData: new Map(), goals: null, goalPages: new Map(), production: null, productionDetail: new Map(), template: null };
    const textRequested = { interview: false, interviewPages: new Set(), interviewCovers: new Set(), docs: false, docPages: new Set(), docSearch: new Set(), forma: false, formaEngines: new Set(), formaLaw: false, graphs: false, graphData: new Set(), goals: false, goalPages: new Set(), production: false, productionDetail: new Set(), template: false };
    let interviewState = { category: "all", status: "all", q: "", activePage: null };
    let goalsState = { filter: "all", q: "", expanded: {}, modalGoal: null, modalTab: "passport" };
    const docsState = { book: "project", lang: "", page: "", q: "", open: {} };
    const graphState = { selectedIdx: null, hoverIdx: null, q: "", hiddenTypes: new Set(), showStats: false, loadedName: "", transform: { x: 0, y: 0, k: 1 }, layoutCache: new Map() };
    let formaEngineSel = "";
    let formaMatrixEngineSel = "";
    let formaHarnessFilter = "all";
    let formaLawFilter = "all";
    let formaPresetSel = "";
    let formaSub = "main";
    let formaRoleIndex = [];
    let formaPresetIndex = {};
    let openRoleKey = null;
    let openPresetKey = null;
    let selectedGraph = "";
    let selectedGoal = "";
    let openCode = null;
    let modalView = null; // null = card; {kind:"deps"|"kit"|"spend"|"route"|"goal"|"epic", code?, goal?, epic?}
    const kanbanScrolls = {};
    let boardScrollLeft = 0;
    const K = { q: "", epic: "", assignee: "", priority: "", doneExpanded: false, group: "status", state: "all", goal: "", route: "", rdy: "", kbView: ".forma/board" };
    try {
      const savedK = JSON.parse(localStorage.getItem("formamind-kanban") || "{}");
      if (savedK && typeof savedK === "object") {
        for (const k of ["q", "epic", "assignee", "priority", "group", "state", "goal", "route", "rdy", "kbView"]) {
          if (typeof savedK[k] === "string" && savedK[k]) K[k] = savedK[k];
        }
        if (!["status", "goal", "epic", "assignee"].includes(K.group)) K.group = "status";
        if (!["all", "active", "open", "backlog", "done"].includes(K.state)) K.state = "all";
        if (!["", "ready", "notReady"].includes(K.rdy)) K.rdy = "";
      }
    } catch {}
    function saveK() {
      try {
        localStorage.setItem("formamind-kanban", JSON.stringify({
          q: K.q, epic: K.epic, assignee: K.assignee, priority: K.priority,
          group: K.group, state: K.state, goal: K.goal, route: K.route, rdy: K.rdy, kbView: K.kbView
        }));
      } catch {}
    }
    const D = { q: "", status: "", epic: "" };
    let ecoState = { breakdown: "epics", modelFilter: "used" };

    const nf = new Intl.NumberFormat("ru-RU");
    const nfCompact = new Intl.NumberFormat("ru-RU", { notation: "compact", maximumFractionDigits: 1 });
    const fmt = (n) => nf.format(n || 0);
    const fmtC = (n) => nfCompact.format(n || 0);
    const fmtSec = (s) => {
      if (!s) return "\u2014";
      if (s >= 3600) return Math.floor(s / 3600) + " \u0447 " + Math.round((s % 3600) / 60) + " \u043c\u0438\u043d";
      return Math.max(1, Math.round(s / 60)) + " \u043c\u0438\u043d";
    };
    const dayOf = (iso) => (iso ? String(iso).slice(0, 10) : "");
    const ageDays = (iso) => {
      const t = Date.parse(String(iso || "").slice(0, 10));
      return Number.isFinite(t) ? Math.max(0, Math.round((Date.now() - t) / 86400000)) : null;
    };
    const routeLabel = (r) => (r ? r + (ROUTE_NAMES[r] ? " \u00b7 " + ROUTE_NAMES[r] : "") : "");
    const assigneeLabel = (a) => (a == null || a === "null" ? "\u0437\u0430\u043a\u0440\u044b\u0442\u0430" : a);

    function esc(s) {
      return String(s ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    function stripInlineMdPlain(text) {
      return String(text || "")
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/[`*_~]/g, "")
        .replace(/\s+/g, " ")
        .trim();
    }

    function slugifyHeading(text, seen) {
      const base = String(text || "")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, "-")
        .replace(/^-+|-+$/g, "") || "section";
      if (!seen) return base;
      const count = seen.get(base) || 0;
      seen.set(base, count + 1);
      return count === 0 ? base : `${base}-${count + 1}`;
    }

    function mdToHtml(src) {
      const rawLines = String(src ?? "").split(/\r?\n/);
      const lines = esc(src).split(/\r?\n/);
      const inline = (t) => t
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/\*([^*]+)\*/g, "<em>$1</em>");
      let html = "";
      let inCode = false;
      let listTag = "";
      let tableRows = null;
      const seenOutline = new Map();
      const closeList = () => { if (listTag) { html += `</${listTag}>`; listTag = ""; } };
      const closeTable = () => {
        if (!tableRows || !tableRows.length) { tableRows = null; return; }
        const splitCells = (r) => r.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
        const isSep = (r) => splitCells(r).every((c) => /^:?-{3,}:?$/.test(c));
        let head = null;
        let bodyStart = 0;
        if (tableRows.length >= 2 && isSep(tableRows[1])) {
          head = splitCells(tableRows[0]);
          bodyStart = 2;
        }
        const th = head ? `<thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead>` : "";
        const tb = tableRows.slice(bodyStart).filter((r) => !isSep(r)).map((r) => `<tr>${splitCells(r).map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("");
        html += `<div class="matrix-wrap"><table class="matrix-table">${th}<tbody>${tb}</tbody></table></div>`;
        tableRows = null;
      };
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const rawLine = rawLines[i] || "";
        if (/^```/.test(line)) {
          closeList();
          closeTable();
          html += inCode ? "</code></pre>" : "<pre><code>";
          inCode = !inCode;
          continue;
        }
        if (inCode) { html += line + "\n"; continue; }
        if (/^\s*\|.*\|\s*$/.test(line)) {
          closeList();
          if (!tableRows) tableRows = [];
          tableRows.push(line);
          continue;
        }
        closeTable();
        const h = line.match(/^(#{1,6})\s+(.*)$/);
        if (h) {
          closeList();
          const lvl = h[1].length;
          let idAttr = "";
          if (lvl === 2 || lvl === 3) {
            const rawH = rawLine.match(/^#{2,3}\s+(.+?)\s*#*$/);
            const plain = stripInlineMdPlain(rawH ? rawH[1] : "");
            if (plain) idAttr = ` id="${esc(slugifyHeading(plain, seenOutline))}"`;
          }
          html += `<h${lvl}${idAttr}>${inline(h[2])}</h${lvl}>`;
          continue;
        }
        const bq = line.match(/^\s*&gt;\s?(.*)$/);
        if (bq) {
          closeList();
          html += `<blockquote>${inline(bq[1])}</blockquote>`;
          continue;
        }
        const ul = line.match(/^\s*[-*]\s+(.*)$/);
        if (ul) {
          if (listTag !== "ul") { closeList(); html += "<ul>"; listTag = "ul"; }
          html += `<li>${inline(ul[1])}</li>`;
          continue;
        }
        const ol = line.match(/^\s*\d+\.\s+(.*)$/);
        if (ol) {
          if (listTag !== "ol") { closeList(); html += "<ol>"; listTag = "ol"; }
          html += `<li>${inline(ol[1])}</li>`;
          continue;
        }
        closeList();
        if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) { html += "<hr>"; continue; }
        if (!line.trim()) continue;
        html += `<p>${inline(line)}</p>`;
      }
      closeList();
      closeTable();
      if (inCode) html += "</code></pre>";
      return html;
    }

    // ---- readiness (mirrors web board.js bdIsReady / bdBudgetOut) ----
    function budgetOut(c) {
      const r = c.ready || {};
      return ["backlog", "todo", "in-progress"].includes(c.status) && r.budgetLeft != null && r.budgetLeft <= 0;
    }
    function isReady(c) {
      const r = c.ready || {};
      return !!r.goal && !!r.task && !!r.kit && !!r.route &&
        r.approval !== false && r.access !== false && r.access !== "unknown" &&
        !(r.depsOpen || []).length && !budgetOut(c);
    }

    // ---- aggregates ----
    function computeAgg(cards) {
      const byStatus = {};
      const byPriority = { high: 0, medium: 0, low: 0 };
      const epics = {};
      const eco = {
        attempts: 0, unknown: 0, tokens: 0, cache: 0, tokensCached: 0, sec: 0, out: 0,
        byEngine: {}, returnsByNode: {}, returns: 0, routeLengthened: 0
      };
      let maxAttempts = 0, withAttempts = 0;
      for (const c of cards) {
        byStatus[c.status] = (byStatus[c.status] || 0) + 1;
        const p = PRIO_META.some((x) => x.key === c.priority) ? c.priority : "medium";
        byPriority[p]++;
        const ek = c.epic || "\u0411\u0435\u0437 \u044d\u043f\u0438\u043a\u0430";
        const e = epics[ek] || (epics[ek] = { epic: ek, count: 0, byStatus: {}, attempts: 0, tokens: 0, cache: 0 });
        e.count++;
        e.byStatus[c.status] = (e.byStatus[c.status] || 0) + 1;
        e.attempts += c.attempts || 0;
        const s = c.spend;
        if (s) {
          e.tokens += s.tokens || 0;
          e.cache += s.cache || 0;
          eco.attempts += s.lines || 0;
          eco.unknown += s.unknown || 0;
          eco.tokens += s.tokens || 0;
          eco.cache += s.cache || 0;
          eco.tokensCached += s.tokensCached || 0;
          eco.sec += s.sec || 0;
          eco.out += s.out || 0;
          for (const [k, E] of Object.entries(s.byEngine || {})) {
            const T = eco.byEngine[k] || (eco.byEngine[k] = { tokens: 0, cache: 0, lines: 0, unknown: 0 });
            T.tokens += E.tokens || 0;
            T.cache += E.cache || 0;
            T.lines += E.lines || 0;
            T.unknown += E.unknown || 0;
          }
        }
        for (const [n, k] of Object.entries(c.returnsByNode || {})) eco.returnsByNode[n] = (eco.returnsByNode[n] || 0) + k;
        eco.returns += c.returns || 0;
        eco.routeLengthened += c.routeLengthened || 0;
        if ((c.attempts || 0) > 0) { withAttempts++; maxAttempts = Math.max(maxAttempts, c.attempts); }
      }
      eco.avg = withAttempts ? Math.round((eco.attempts / withAttempts) * 100) / 100 : 0;
      eco.max = maxAttempts;
      eco.unknownShare = eco.attempts ? Math.round((eco.unknown / eco.attempts) * 100) : 0;
      eco.cacheShare = eco.tokensCached ? Math.round((eco.cache / eco.tokensCached) * 100) : null;
      const epicList = Object.values(epics).sort((a, b) => a.epic.localeCompare(b.epic, "ru"));
      const activeEpics = epicList.filter((e) => (e.byStatus.done || 0) < e.count).length;
      return { byStatus, byPriority, epics: epicList, eco, activeEpics, withAttempts };
    }

    // ---- data transport: same-origin fetch to /formamind/api/* ----
    // DSH has no ext-apps bridge. Views keep calling postRpc("tools/call", ...);
    // the old MCP tool names are translated to the route contract below.
    var formamindTransportState = { unsupported: [], errors: [] };
    var formamindRealtimeStop = null;

    function formamindValue(v) { return v == null ? "" : String(v); }

    function formamindQueryString(pairs) {
      var out = [];
      for (var i = 0; i < pairs.length; i++) {
        var key = pairs[i][0];
        var value = formamindValue(pairs[i][1]);
        if (value === "") continue;
        out.push(encodeURIComponent(key) + "=" + encodeURIComponent(value));
      }
      return out.length ? "?" + out.join("&") : "";
    }

    // Pure: old MCP tool call -> absolute route path. Returns null when the
    // call has no route in the DSH contract (the caller records a blocker).
    function formamindEndpointForToolCall(name, args) {
      var a = args || {};
      if (name === "open_kanban" || name === "poll_sync") return "/formamind/api/board";
      if (name === "card_detail") {
        var code = formamindValue(a.code);
        if (!code) return null;
        return "/formamind/api/card" + formamindQueryString([["code", code]]);
      }
      if (name !== "read_text") return null;
      var kind = formamindValue(a.kind);
      if (kind === "docs") {
        if (formamindValue(a.q) !== "") {
          return "/formamind/api/docs/search" + formamindQueryString([
            ["book", a.book || "project"],
            ["lang", a.lang],
            ["q", a.q],
          ]);
        }
        if (formamindValue(a.page) !== "") {
          return "/formamind/api/doc" + formamindQueryString([
            ["book", a.book || "project"],
            ["lang", a.lang],
            ["page", a.page],
          ]);
        }
        return "/formamind/api/docs" + formamindQueryString([
          ["book", a.book],
          ["lang", a.lang],
        ]);
      }
      if (kind === "graphs") {
        return "/formamind/api/graphs" + formamindQueryString([["name", a.name]]);
      }
      if (kind === "graph_data") {
        var gname = formamindValue(a.name);
        if (!gname) return null;
        return "/formamind/api/graphs" + formamindQueryString([["name", gname]]);
      }
      return null;
    }

    // Route payloads may carry the zcode kind field already; when they do not,
    // restore the kind the copied views dispatch on.
    function formamindNormalizeText(args, payload) {
      var a = args || {};
      if (payload && typeof payload === "object" && payload.kind) return payload;
      if (a.kind === "docs") {
        if (formamindValue(a.q) !== "") {
          return Object.assign({ kind: "docs_search", book: a.book || "project", lang: a.lang || "", q: a.q }, payload || {});
        }
        if (formamindValue(a.page) !== "") {
          return Object.assign({ kind: "docs_page", book: a.book || "project", lang: a.lang || "", page: a.page }, payload || {});
        }
        if (payload && typeof payload === "object" && !Array.isArray(payload) && payload.books) {
          return Object.assign({ kind: "docs" }, payload);
        }
        return { kind: "docs", books: payload };
      }
      if (a.kind === "graphs") {
        return {
          kind: "graphs",
          graphs: payload && payload.graphs ? payload.graphs : payload,
          graphify: payload && payload.graphify ? payload.graphify : null,
        };
      }
      if (a.kind === "graph_data") {
        return { kind: "graph_data", graph: payload && payload.graph ? payload.graph : payload };
      }
      return payload;
    }

    function formamindFetchJson(url) {
      var fn = null;
      try { if (typeof fetch === "function") fn = fetch; } catch {}
      if (!fn && typeof globalThis !== "undefined" && typeof globalThis.fetch === "function") fn = globalThis.fetch;
      if (!fn) return Promise.reject(new Error("fetch unavailable"));
      return fn(url, {
        method: "GET",
        headers: { "Accept": "application/json" },
        credentials: "same-origin",
      }).then(function (res) {
        if (res && res.ok === false) throw new Error("HTTP " + res.status);
        if (res && typeof res.json === "function") return res.json();
        return res;
      });
    }

    if (typeof globalThis !== "undefined") {
      globalThis.FormaMindTransport = {
        endpointForToolCall: formamindEndpointForToolCall,
        normalizeText: formamindNormalizeText,
        fetchJson: formamindFetchJson,
        state: formamindTransportState,
      };
    }

    function pollSyncNow() {
      postRpc("tools/call", { name: "poll_sync", arguments: { workspace: boundWorkspace, signature: lastSignature } });
    }
    function startPolling() {
      pollSyncNow();
    }
    function formamindStopRealtime() {
      if (formamindRealtimeStop) {
        formamindRealtimeStop();
        formamindRealtimeStop = null;
      }
    }
    function startRealtime() {
      if (formamindRealtimeStop) return;
      var onVisible = function () { if (!document.hidden) pollSyncNow(); };
      var onFocus = function () { pollSyncNow(); };
      if (document && document.addEventListener) document.addEventListener("visibilitychange", onVisible);
      if (window && window.addEventListener) window.addEventListener("focus", onFocus);
      formamindRealtimeStop = function () {
        if (document && document.removeEventListener) document.removeEventListener("visibilitychange", onVisible);
        if (window && window.removeEventListener) window.removeEventListener("focus", onFocus);
      };
    }

    function postRpc(method, params = {}) {
      reqId++;
      if (method !== "tools/call") return;
      var name = params && params.name;
      var args = (params && params.arguments) || {};
      var target = formamindEndpointForToolCall(name, args);
      if (!target) {
        formamindTransportState.unsupported.push({ name: name, arguments: args });
        try { if (typeof console !== "undefined" && console.warn) console.warn("formamind: unmapped tool call", name, args.kind || ""); } catch {}
        return;
      }
      return formamindFetchJson(target).then(function (payload) {
        if (name === "open_kanban" || name === "poll_sync") { handlePayload(payload); return; }
        if (name === "card_detail") {
          handlePayload(payload && payload.detail !== undefined ? payload : { detail: payload });
          return;
        }
        handlePayload(formamindNormalizeText(args, payload));
      }).catch(function (error) {
        formamindTransportState.errors.push({
          name: name,
          arguments: args,
          message: String(error && error.message ? error.message : error),
        });
        try { if (typeof console !== "undefined" && console.warn) console.warn("formamind: request failed", target, error); } catch {}
      });
    }

    function postNotification() {}

    // ---- tabs ----
    function buildTabs() {
      const tabsEl = document.getElementById("tabs");
      tabsEl.innerHTML = "";
      for (const tab of TABS) {
        const btn = document.createElement("button");
        btn.className = "tab" + (tab.key === activeTab ? " active" : "");
        btn.dataset.tab = tab.key;
        const lbl = t("tab." + tab.key);
        btn.textContent = lbl === "tab." + tab.key ? tab.label : lbl;
        btn.addEventListener("click", () => setTab(tab.key));
        tabsEl.appendChild(btn);
      }
    }

    function setTab(key) {
      activeTab = key;
      document.querySelectorAll(".tab").forEach((el) => {
        el.classList.toggle("active", el.dataset.tab === key);
      });
      for (const t of TABS) {
        document.getElementById(t.view).classList.toggle("active", t.key === key);
      }
      if (key === "kanban") applyKanbanScrolls();
      if (key === "forma") renderForma();
      if (key === "interview") renderInterview(lastData);
      if (key === "economy") renderEconomyTab(lastData);
      if (key === "docs") renderDocs(lastData?.docs);
      if (key === "goals") renderGoals(lastData);
      if (key === "production") renderProduction(lastData);
      if (key === "graphs") renderGraphs();
      if (key === "template") renderTemplate(lastData);
    }

    function applyKanbanScrolls() {
      const board = document.getElementById("board");
      board.querySelectorAll(".col[data-col]").forEach((el) => {
        const listEl = el.querySelector(".cards");
        if (listEl) listEl.scrollTop = kanbanScrolls[el.dataset.col] || 0;
      });
      board.scrollLeft = boardScrollLeft;
    }

// ---- views-board.js ----
    // ---- kanban (ported from the web board, .forma/dashboard/web/js/board.js) ----
    const boardByCode = () => Object.fromEntries((lastData?.cards || []).map((c) => [c.code, c]));
    const boardDependents = (cards) => {
      const deps = {};
      for (const c of cards || []) for (const d of (c.ready?.deps || [])) (deps[d] ||= []).push(c.code);
      return deps;
    };
    const boardExtras = () => lastData?.boardExtras || { skills: {}, goals: {}, goalInfo: {} };
    const boardThresholds = () => lastData?.stats?.thresholds || lastData?.project?.thresholds || {};
    const bdCl = (code) => String(code || "").replace(/^card-(\d+)$/, (_, n) => t("board.card", { n }));
    const bdGl = (g) => (g ? ((boardExtras().goals[g] || g).split("\u00b7").pop().trim()) : t("board.noGoal"));
    const bdGoalName = (g) => (g ? (boardExtras().goals[g] ? `${g} \u00b7 ${boardExtras().goals[g].split("\u00b7").pop().trim()}` : g) : t("board.noGoal"));
    const bdLbl = (l) => {
      if (!l) return "\u2014";
      const m = String(l).match(/^(route|over|seg|wave)-(\d+)$/);
      if (m) {
        const rn = t("board.rn." + m[1] + m[2]);
        return t("board." + m[1], { n: m[2] }) + (rn !== "board.rn." + m[1] + m[2] ? " \u00b7 " + rn : "");
      }
      if (l === "trial") return t("board.trial");
      if (l === "demo") return t("board.demo");
      return l;
    };
    const bdStageLine = (c) => {
      let k = null;
      for (const l of (c.history || [])) { const m = String(l).match(/:\s*stage\s+(\w+)/); if (m) k = m[1]; }
      return k;
    };
    const bdWhyCodes = (c) => (c.history || []).map((l) => String(l).match(/:\s*route (route-\d[^\u2014(]*)\(why:\s*(\w+)\)/)).filter(Boolean).map((m) => [m[1].trim(), m[2]]);
    const bdAccepted = (epic) => (lastData?.cards || []).filter((c) => c.epic === epic && c.status === "done" && c.assignee === "Core").length;
    function boardRoutes() {
      const actor = (a) => (a === "@human" ? t("board.actor.human") : a === "@copy" ? t("board.actor.copy") : a);
      return Object.fromEntries(Object.entries(BOARD_ROUTE_DEF).map(([k, [d, steps]]) => [k, [t("board.rt." + d), steps.map(([st, a, x]) => [st, actor(a), t("board.step." + x)])]]));
    }
    function bdStageNow(c) {
      const w = bdStageLine(c);
      if (w && t("board.stage." + w) !== "board.stage." + w) return w === "close" && c.assignee == null ? "closed" : w;
      const st = (boardRoutes()[c.route] || [])[1] || [];
      const has = (k) => st.some((s) => s[0] === k);
      const r = c.ready || {};
      if (c.status === "backlog") return r.approval === false ? "approve" : r.task ? (has("approve") ? (has("kit") ? "kit" : "exec") : has("kit") ? "kit" : "exec") : "card";
      if (c.status === "todo") return has("kit") ? "kit" : "exec";
      if (c.status === "in-progress") return "exec";
      if (c.status === "review") return "check";
      return c.assignee === "Core" ? "close" : "closed";
    }
    function bdWaiting(c) {
      const r = c.ready || {};
      const depsOpen = r.depsOpen || [];
      if (c.status === "done") {
        if (c.assignee !== "Core") return null;
        const vol = boardThresholds().volume;
        return ["flow", t("board.w.core", { acc: bdAccepted(c.epic), of: vol ? t("board.w.of", { v: vol }) : "" })];
      }
      if (c.humanFlag) return ["human", t("board.w.human")];
      if (!r.task) return ["blocked", t("board.w.task")];
      if (!r.goal) return ["human", t("board.w.goal")];
      if (!r.route) return ["blocked", t("board.w.route")];
      if (r.approval === false) return ["human", t("board.w.approve")];
      if (depsOpen.length) return ["blocked", t("board.w.deps", { list: depsOpen.join(", ") })];
      if (budgetOut(c)) return ["blocked", t("board.w.budget")];
      if (c.status === "review") return ["human", t("board.w.review")];
      if (r.access === false || r.access === "unknown") return ["blocked", t("board.w.access")];
      if (!r.kit && c.status !== "in-progress") return ["flow", t("board.w.kit", { k: (r.kitUnits || []).length })];
      if (c.status === "in-progress") return ["flow", t("board.w.inWork", { who: c.assignee || "\u2014" })];
      return ["flow", t(c.status === "todo" ? "board.w.readyKit" : "board.w.readyTake")];
    }
    const bdWaitHtml = (c) => { const w = bdWaiting(c); return w ? `<div class="wait ${w[0]}">\u23f3 ${esc(w[1])}</div>` : ""; };
    function bdBase(cards) {
      const q = K.q.trim().toLowerCase();
      const num = q.match(/^(?:card-)?(\d{1,3})$/);
      return cards.filter((c) =>
        (q || K.state === "all" || (K.state === "active" ? BOARD_ACTIVE.has(c.status) : K.state === "open" ? c.status !== "done" : c.status === K.state)) &&
        (!q || (num ? c.code === "card-" + num[1].padStart(3, "0") : (c.code + " " + c.title + " " + (c.criterion || "") + " " + (c.delivers || "")).toLowerCase().includes(q))));
    }
    function bdApply(list, skip) {
      if (K.q.trim()) return list;
      return list.filter((c) =>
        (skip === "goal" || !K.goal || (c.goal || "\u2014") === K.goal) &&
        (skip === "epic" || !K.epic || c.epic === K.epic) &&
        (skip === "assignee" || !K.assignee || String(c.assignee) === K.assignee) &&
        (skip === "route" || !K.route || (c.route || "\u2014") === K.route) &&
        (skip === "rdy" || !K.rdy || (isReady(c) ? "ready" : "notReady") === K.rdy) &&
        (skip === "priority" || !K.priority || c.priority === K.priority));
    }
    function bdChips(el, o) {
      const { label, key, getter, fmt: fmtFn = (x) => x } = o;
      const cards = lastData?.cards || [];
      const counts = {};
      bdApply(bdBase(cards), key).forEach((c) => { const v = getter(c); counts[v] = (counts[v] || 0) + 1; });
      const keys = Object.keys(counts).sort();
      el.innerHTML = `<span class="fchip-lbl">${esc(label)}</span>` + [`<span class="fchip ${!K[key] ? "on" : ""}" data-kchip="${key}" data-v="">${esc(t("board.all"))}</span>`, ...keys.map((k) =>
        `<span class="fchip ${K[key] === k ? "on" : ""}" data-kchip="${key}" data-v="${esc(k)}">${esc(fmtFn(k))}<span class="n">${counts[k]}</span></span>`)].join("");
    }
    function bdGoalPill(id, name, list) {
      const n = STATUSES.map((s) => list.filter((c) => c.status === s.key).length);
      const tot = list.length;
      return `<span class="gpill ${(id ? K.goal === id : !K.goal) ? "on" : ""} ${tot ? "" : "zero"}" data-kgpill="${esc(id)}" title="${esc(STATUSES.map((s, i) => s.label + ": " + n[i]).join(" \u00b7 "))}">` +
        `<span class="top"><span>${esc(name)}</span><b>${tot}</b></span>` +
        `<span class="gbar">${n.map((v, i) => v ? `<span style="width:${v / (tot || 1) * 100}%;background:${STATUSES[i].color}"></span>` : "").join("")}</span>` +
        `<span class="gnums">${n.map((v) => `<i class="${v ? "" : "z"}">${v}</i>`).join("")}</span></span>`;
    }
    function bdKbToggle() {
      return `<span class="kb-toggle" role="group" aria-label="${esc(t("board.kbAria"))}">` +
        `<button type="button" class="kb-opt ${K.kbView === ".forma/board" ? "on" : ""}" data-kb=".forma/board">${esc(t("board.kb"))}</button>` +
        `<button type="button" class="kb-opt ${K.kbView === "goals" ? "on" : ""}" data-kb="goals">${esc(t("board.goals"))}</button></span>`;
    }
    function renderKanbanFilters() {
      const fEl = document.getElementById("kFilters");
      const gEl = document.getElementById("kGoals");
      const sEl = document.getElementById("kSummary");
      if (!fEl) return;
      const grp = ["status", "goal", "epic", "assignee"].map((k) =>
        `<span class="fchip ${K.group === k ? "on" : ""}" data-kgroup="${k}">${esc(t("board.g." + k))}</span>`).join(" ");
      const st = `<span class="fchip-lbl">${esc(t("board.show"))}</span>` + ["all", "active", "open", "backlog", "done"].map((k) =>
        `<span class="fchip ${K.state === k ? "on" : ""}" data-kstate="${k}">${esc(t("board.s." + k))}</span>`).join("");
      fEl.innerHTML = grp + " " + st;
      const gWrap = document.createElement("div");
      gWrap.className = "krow";
      gWrap.id = "kChipRows";
      fEl.appendChild(gWrap);
      bdChips(gWrap, { label: t("board.f.epic"), key: "epic", getter: (c) => c.epic || "\u2014" });
      bdChips(gWrap, { label: t("board.f.node"), key: "assignee", getter: (c) => String(c.assignee), fmt: (x) => x === "null" ? t("board.closed") : x });
      bdChips(gWrap, { label: t("board.f.route"), key: "route", getter: (c) => c.route || "\u2014", fmt: bdLbl });
      bdChips(gWrap, { label: t("board.f.rdy"), key: "rdy", getter: (c) => isReady(c) ? "ready" : "notReady", fmt: (x) => t("board.rdy." + x) });
      const q = K.q.toLowerCase();
      const pool = bdApply((lastData?.cards || []).filter((c) => !q || (c.code + " " + c.title + " " + (c.criterion || "") + " " + (c.delivers || "")).toLowerCase().includes(q)), "goal");
      const ids = [...new Set([...Object.keys(boardExtras().goals), ...pool.map((c) => c.goal || "\u2014")])].sort();
      gEl.innerHTML = bdKbToggle() + bdGoalPill("", t("board.allCap"), pool) + ids.map((id) =>
        bdGoalPill(id, id === "\u2014" ? t("board.noGoal") : (boardExtras().goals[id] || id).split("\u00b7").pop().trim(), pool.filter((c) => (c.goal || "\u2014") === id))).join("");
      const grpName = t("board.g." + K.group);
      const stName = K.state === "active" ? t("board.s.activeShort") : t("board.s." + K.state);
      const sum = [[t("board.slice"), grpName], [t("board.show"), stName], [t("board.f.epic"), K.epic || t("board.all")], [t("board.f.node"), K.assignee ? (K.assignee === "null" ? t("board.closed") : K.assignee) : t("board.all")],
        [t("board.f.route"), K.route ? bdLbl(K.route) : t("board.all")], [t("board.f.rdy"), K.rdy ? t("board.rdy." + K.rdy) : t("board.all")]];
      sEl.innerHTML = sum.map(([k, v]) => `<span class="sel-k">${esc(k)}</span><span class="fchip on">${esc(v)}</span>`).join("");
      sEl.title = sum.map(([k, v]) => k + ": " + v).join(" \u00b7 ");
    }
    function bdPips(c, dependents) {
      const r = c.ready || {};
      const kUnits = r.kitUnits || [];
      const p = (ok, txt, title) => `<span class="pip ${ok}" title="${esc(title)}">${esc(txt)}</span>`;
      let out = `<div class="pips">${p(r.goal ? "ok" : "no", t("board.pip.goal"), t("board.pip.goalTip"))}${p(r.task ? "ok" : "no", t("board.pip.task"), t("board.pip.taskTip"))}` +
        `${p((kUnits.length === 6 ? "ok" : kUnits.length ? "half" : "no") + " click kitp", t("board.pip.kit", { k: kUnits.length }), t("board.pip.kitTip", { units: kUnits.map((u) => t("board.unit." + u)).join(", ") || t("board.none") }))}${p(r.route ? "ok" : "no", t("board.pip.route"), t("board.pip.routeTip"))}`;
      if (r.approval != null) out += p(r.approval ? "ok" : "no", t("board.pip.approval"), t("board.pip.approvalTip"));
      if (r.access != null) {
        out += p(r.access === true ? "ok" : r.access === "unknown" ? "half" : "no", r.access === "unknown" ? t("board.pip.accessUnk") : t("board.pip.access"),
          r.access === "unknown" ? t("board.pip.accessUnkTip") : t("board.pip.accessTip"));
      }
      if (r.budgetLeft != null) {
        out += p(budgetOut(c) ? "no" : "ok", r.budgetLeft < 0 ? t("board.pip.attemptsOver", { n: -r.budgetLeft }) : t("board.pip.attempts", { n: r.budgetLeft }),
          r.budgetLeft < 0 ? t("board.pip.overTip", { n: -r.budgetLeft }) : t("board.pip.leftTip"));
      }
      const deps = r.deps || [];
      const depsOpen = r.depsOpen || [];
      if (deps.length) {
        out += p((depsOpen.length ? "no" : "ok") + " click dep", t("board.pip.deps", { a: deps.length - depsOpen.length, b: deps.length }),
          (depsOpen.length ? t("board.pip.depsWait", { list: depsOpen.join(", ") }) : t("board.pip.depsOk")) + " \u2014 " + t("board.pip.schemeHint"));
      } else if (dependents && dependents[c.code]) {
        out += p("half click dep", t("board.pip.waiters", { n: dependents[c.code].length }), t("board.pip.waitersTip", { list: dependents[c.code].join(", ") }) + " \u2014 " + t("board.pip.schemeHint"));
      }
      if (c.spend && c.spend.lines) {
        const engines = Object.entries(c.spend.byEngine || {});
        const v = engines.map(([k, E]) => fmtC(E.tokens) + (engines.length > 1 ? " " + esc(k) : "")).join(" \u00b7 ");
        out += p("cost click spendp", t("board.pip.spend", { v }), t("board.pip.spendTip", { n: c.spend.lines }));
      }
      if (r.gate) out += p("ok", "check:", "\u041a\u0440\u0438\u0442\u0435\u0440\u0438\u0439 \u043d\u0435\u0441\u0451\u0442 \u043c\u0430\u0448\u0438\u043d\u043d\u044b\u0439 check:");
      return out + "</div>";
    }
    function cardHtml(c, dependents) {
      const prioClass = `prio-${PRIO_META.some((p) => p.key === c.priority) ? c.priority : "medium"}`;
      const tags = [
        `<span class="tag goal click goalt" title="${esc(c.goal || "")}">${esc(bdGl(c.goal))}</span>`,
        c.epic ? `<span class="tag click epict" title="${esc(c.epic)}">${esc(c.epic)}</span>` : "",
        c.route ? `<span class="tag route click routet" title="${esc(c.route)}">${esc(bdLbl(c.route))}</span>` : "",
        ...(c.labels || []).filter((l) => /^(over|seg|wave)-\d+$/.test(l) || l === "trial" || l === "demo").map((l) => `<span class="tag" title="${esc(l)}">${esc(bdLbl(l))}</span>`)
      ].filter(Boolean);
      return `
        <div class="card-top">
          <span class="code" title="${esc(c.code || c.id)}">${esc(bdCl(c.code || c.id))} \u00b7 ${esc(c.kind || "")} \u00b7 ${esc(c.assignee ?? "\u2014")}</span>
          <span class="prio ${prioClass}">${esc(c.priority)}</span>
        </div>
        <div class="card-title">${esc(c.title)}</div>
        <div class="tags">${tags.join("")}</div>
        ${c.done ? `<div class="pips"><span class="pip ok" title="${esc(t("board.rdy.ready"))}">${esc(t("board.rdy.ready"))}</span></div>` : bdPips(c, dependents)}
        ${bdWaitHtml(c)}
        <div class="card-foot">
          <span>${esc(assigneeLabel(c.assignee))}</span>
          <span>${esc(dayOf(c.modified) || "")}</span>
        </div>
      `;
    }
    function renderBoard(cards) {
      const board = document.getElementById("board");
      if (!board) return;
      const wrap = document.getElementById("boardWrap");
      const keepScrolls = {};
      board.querySelectorAll("[data-sk]").forEach((el) => { keepScrolls[el.dataset.sk] = el.scrollTop; });
      const keepWrapTop = wrap ? wrap.scrollTop : 0;
      const keepWrapLeft = wrap ? wrap.scrollLeft : 0;
      const keepBoardLeft = activeTab === "kanban" ? board.scrollLeft : boardScrollLeft;
      if (activeTab === "kanban") {
        board.querySelectorAll(".col[data-col]").forEach((el) => {
          const listEl = el.querySelector(".cards");
          if (listEl) kanbanScrolls[el.dataset.col] = listEl.scrollTop;
        });
        boardScrollLeft = board.scrollLeft;
      }
      const epicSel = document.getElementById("kEpic");
      const assigneeSel = document.getElementById("kAssignee");
      const prioSel = document.getElementById("kPriority");
      const epics = [...new Set(cards.map((c) => c.epic || "\u0411\u0435\u0437 \u044d\u043f\u0438\u043a\u0430"))].sort((a, b) => a.localeCompare(b, "ru"));
      if (K.epic && !epics.includes(K.epic)) epics.push(K.epic);
      const assignees = [...new Set(cards.map((c) => String(c.assignee ?? "null")))].sort();
      const prios = PRIO_META.map((p) => p.key).filter((p) => cards.some((c) => c.priority === p));
      fillSelect(epicSel, epics, "\u042d\u043f\u0438\u043a: \u0432\u0441\u0435");
      if (K.epic && epics.includes(K.epic)) epicSel.value = K.epic;
      fillSelect(assigneeSel, assignees, "\u0423\u0437\u0435\u043b: \u0432\u0441\u0435", (v) => (v === "null" ? "\u0437\u0430\u043a\u0440\u044b\u0442\u0430" : v));
      if (K.assignee && assignees.includes(K.assignee)) assigneeSel.value = K.assignee;
      fillSelect(prioSel, prios, "\u041f\u0440\u0438\u043e\u0440\u0438\u0442\u0435\u0442: \u0432\u0441\u0435");
      if (K.priority && prios.includes(K.priority)) prioSel.value = K.priority;
      K.epic = epicSel.value;
      K.assignee = assigneeSel.value;
      K.priority = prioSel.value;
      saveK();

      const filtered = bdApply(bdBase(cards));
      const filterActive = K.q.trim() || K.epic || K.assignee || K.priority || K.goal || K.route || K.rdy;
      document.getElementById("kFound").textContent = K.q.trim() ? t("board.found", { n: filtered.length }) : (filterActive ? `\u041d\u0430\u0439\u0434\u0435\u043d\u043e: ${filtered.length} \u0438\u0437 ${cards.length}` : "");
      renderKanbanFilters();

      const dependents = boardDependents(cards);
      const visibleStatuses = STATUSES.filter((s) => K.q.trim() ? true : K.state === "all" || K.state === "open" ? (K.state === "all" || s.key !== "done") : K.state === "active" ? BOARD_ACTIVE.has(s.key) : s.key === K.state);
      const colsHtml = (list, laneKey) =>
        `<div class="lane-cols" style="grid-template-columns:repeat(${visibleStatuses.length},minmax(200px,1fr))">` + visibleStatuses.map((st) => {
          let items = list.filter((c) => c.status === st.key);
          if (st.key === "done") {
            items = items.slice().sort((a, b) => String(b.completedAt || "").localeCompare(String(a.completedAt || "")) || (b.num || 0) - (a.num || 0));
          } else {
            items = items.slice().sort((a, b) => (a.num || 0) - (b.num || 0));
          }
          const total = items.length;
          const dk = laneKey + ":" + st.key;
          let hidden = 0;
          if (st.key === "done" && !K.doneExpanded && total > DONE_LIMIT) {
            hidden = total - DONE_LIMIT;
            items = items.slice(0, DONE_LIMIT);
          }
          return `<section class="col" data-col="${esc(st.key)}" data-sk="${esc(dk)}" style="--c:${st.color}">
            <div class="col-header"><span>${esc(st.label)}</span><span class="count">${total}</span></div>
            <div class="cards col-list" data-sk="${esc(dk)}">${items.map((c) => `<article class="card" data-code="${esc(c.code)}" style="--sc:${st.color}">${cardHtml(c, dependents)}</article>`).join("") || `<div class="empty">${esc(t("board.empty"))}</div>`}${hidden > 0 ? `<button type="button" class="more" data-dk="${esc(dk)}">${esc(t("board.more", { n: hidden }))}</button>` : ""}</div>
          </section>`;
        }).join("") + "</div>";

      if (K.group === "status") {
        board.innerHTML = `<div class="lane">${colsHtml(filtered, "all")}</div>`;
        board.style.gridTemplateColumns = "1fr";
      } else {
        const keyFn = { goal: (c) => c.goal || "\u2014", epic: (c) => c.epic || "\u2014", assignee: (c) => String(c.assignee) }[K.group];
        const lanes = {};
        filtered.forEach((c) => { (lanes[keyFn(c)] ||= []).push(c); });
        const names = Object.keys(lanes).sort();
        board.innerHTML = names.length
          ? names.map((n) => `<section class="lane"><h2>${esc(K.group === "goal" ? bdGoalName(n === "\u2014" ? "" : n) : n === "null" ? t("board.closed") : n)}<small>${lanes[n].length}</small></h2>${colsHtml(lanes[n], n)}</section>`).join("")
          : `<div class="empty">${esc(t("board.nothing"))}</div>`;
        board.style.gridTemplateColumns = "1fr";
      }
      board.querySelectorAll(".cards").forEach((cardsEl) => {
        cardsEl.addEventListener("scroll", () => {
          if (activeTab === "kanban") kanbanScrolls[cardsEl.closest(".col")?.dataset.col || ""] = cardsEl.scrollTop;
        });
      });
      if (activeTab === "kanban") {
        applyKanbanScrolls();
        if (wrap) { wrap.scrollTop = keepWrapTop; wrap.scrollLeft = keepWrapLeft; }
        board.querySelectorAll("[data-sk]").forEach((el) => { if (keepScrolls[el.dataset.sk]) el.scrollTop = keepScrolls[el.dataset.sk]; });
        board.scrollLeft = keepBoardLeft;
      }
    }

    function fillSelect(el, values, allLabel, labelFn) {
      const keys = values.join("|");
      if (el.dataset.keys !== keys) {
        el.dataset.keys = keys;
        const cur = el.value;
        el.innerHTML = `<option value="">${esc(allLabel)}</option>` +
          values.map((v) => `<option value="${esc(v)}">${esc(labelFn ? labelFn(v) : v)}</option>`).join("");
        el.value = values.includes(cur) ? cur : "";
      }
    }

    // ---- dashboard ----
    function dashFiltered(cards) {
      const q = D.q.trim().toLowerCase();
      const num = q.match(/^(?:card-)?(\d{1,4})$/);
      return cards.filter((c) =>
        (!D.status || c.status === D.status) &&
        (!D.epic || (c.epic || "\u0411\u0435\u0437 \u044d\u043f\u0438\u043a\u0430") === D.epic) &&
        (!q || (num ? c.code === "card-" + num[1].padStart(3, "0") : (c.code + " " + c.title + " " + (c.epic || "") + " " + (c.goal || "") + " " + (c.assignee || "")).toLowerCase().includes(q)))
      );
    }

    function statsFor(data, cards) {
      if (data?.stats) return data.stats;
      const agg = computeAgg(cards);
      const total = cards.length;
      const done = agg.byStatus.done || 0;
      return {
        total, done, active: total - done, progressPct: total ? Math.round((done / total) * 100) : 0,
        byStatus: agg.byStatus, byPriority: agg.byPriority, epics: agg.epics, eco: agg.eco,
        activeEpics: agg.activeEpics, epicCount: agg.epics.length,
        goals: data?.project?.goals || [], thresholds: data?.project?.thresholds || {}
      };
    }

    function kpiHtml(stats) {
      const eco = stats.eco || {};
      const engines = Object.keys(eco.byEngine || {})
        .filter((k) => (eco.byEngine[k].tokens || 0) > 0)
        .sort((a, b) => eco.byEngine[b].tokens - eco.byEngine[a].tokens);
      const engineSplit = engines.length > 1
        ? `<div class="sub">${engines.map((k) => esc(k) + " " + fmtC(eco.byEngine[k].tokens)).join(" \u00b7 ")}</div>`
        : "";
      const cacheSub = eco.cache ? `<div class="sub">\u0438\u0437 \u043d\u0438\u0445 cache-read ~${eco.cacheShare == null ? "\u2014" : eco.cacheShare + "%"}</div>` : "";
      const tiles = [
        { lbl: "\u043f\u0440\u043e\u0433\u0440\u0435\u0441\u0441", num: (stats.progressPct || 0) + "%", hero: true, sub: `<div class="sub">${fmt(stats.done)} \u0438\u0437 ${fmt(stats.total)} \u043f\u0440\u0438\u043d\u044f\u0442\u043e</div>` },
        { lbl: "\u043f\u0440\u0438\u043d\u044f\u0442\u043e/\u0432\u0441\u0435\u0433\u043e", num: (stats.done || 0) + "/" + (stats.total || 0) },
        { lbl: "\u0412 \u0440\u0430\u0431\u043e\u0442\u0435", num: (stats.byStatus || {})["in-progress"] || 0 },
        { lbl: "\u041f\u0440\u043e\u0432\u0435\u0440\u043a\u0430", num: (stats.byStatus || {}).review || 0 },
        { lbl: "\u044d\u043f\u0438\u043a\u043e\u0432 \u0432 \u0446\u0438\u043a\u043b\u0435", num: (stats.activeEpics || 0) + "/" + (stats.epicCount || 0) },
        { lbl: engines.length > 1 ? "\u0442\u043e\u043a\u0435\u043d\u043e\u0432 (\u0432\u0441\u0435 \u0434\u0432\u0438\u0436\u043a\u0438)" : engines.length ? "\u0442\u043e\u043a\u0435\u043d\u043e\u0432 (" + engines[0] + ")" : "\u0442\u043e\u043a\u0435\u043d\u044b", num: eco.tokens ? fmt(eco.tokens) : "\u2014", sub: engineSplit + cacheSub },
        { lbl: "\u043f\u043e\u043f\u044b\u0442\u043a\u0438", num: eco.attempts || 0, sub: `<div class="sub">\u0441\u0440\u0435\u0434\u043d. ${eco.avg || 0} \u00b7 \u043c\u0430\u043a\u0441. ${eco.maxAttempts || eco.max || 0}${eco.unknown ? " \u00b7 unknown " + eco.unknown : ""}</div>` }
      ];
      return `<div class="tiles">${tiles.map((x) =>
        `<div class="tile${x.hero ? " hero" : ""}"><div class="lbl">${esc(x.lbl)}</div><div class="num">${esc(x.num)}</div>${x.sub || ""}</div>`
      ).join("")}</div>`;
    }

    function segbarHtml(stats) {
      const total = stats.total || 1;
      return `<div class="segbar" title="${STATUSES.map((s) => s.label + ": " + ((stats.byStatus || {})[s.key] || 0)).join(" \u00b7 ")}">${
        STATUSES.map((s) => {
          const n = (stats.byStatus || {})[s.key] || 0;
          return n ? `<span style="width:${(n / total) * 100}%;background:${s.color}"></span>` : "";
        }).join("")
      }</div>`;
    }

    function epicBarsHtml(stats, project) {
      const known = new Map((stats.epics || []).map((e) => [e.epic || e.name, e]));
      for (const e of project?.epics || []) {
        const key = e.epic || e.name;
        if (key && !known.has(key)) known.set(key, { epic: key, count: e.count || 0, done: e.done || 0, attempts: e.attempts || 0, tokens: e.tokens || 0 });
      }
      const epics = [...known.values()].sort((a, b) => (a.epic || a.name || "").localeCompare(b.epic || b.name || "", "ru"));
      if (!epics.length) return `<div class="empty">\u041d\u0435\u0442 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a</div>`;
      return epics.map((e) => {
        const key = e.epic || e.name || "";
        const count = e.count || 0;
        const done = e.done != null ? e.done : ((e.byStatus || {}).done || 0);
        const pct = count ? Math.round((done / count) * 100) : 0;
        const off = D.epic && D.epic !== key ? " off" : "";
        const extra = [e.tokens ? fmtC(e.tokens) + " \u0442\u043e\u043a\u0435\u043d\u043e\u0432" : "", e.attempts ? e.attempts + " \u043f\u043e\u043f\u044b\u0442\u043e\u043a" : ""].filter(Boolean).join(" \u00b7 ");
        return `<div class="ebar-row${off}" data-epic="${esc(key)}" title="${esc(extra || "\u041d\u0430\u0436\u043c\u0438\u0442\u0435, \u0447\u0442\u043e\u0431\u044b \u043e\u0442\u0444\u0438\u043b\u044c\u0442\u0440\u043e\u0432\u0430\u0442\u044c \u0442\u0430\u0431\u043b\u0438\u0446\u0443 \u043f\u043e \u044d\u043f\u0438\u043a\u0443")}">
          <div class="ebar-top"><b>${esc(key)}</b><span class="mono">${done}/${count} \u00b7 ${pct}%</span></div>
          <div class="ebar-track"><div class="ebar-fill" style="width:${pct}%"></div></div>
        </div>`;
      }).join("");
    }

    function critHtml(cards) {
      const open = cards.filter((c) => c.status !== "done").sort((a, b) => (a.num || 0) - (b.num || 0)).slice(0, 16);
      if (!open.length) return `<div class="empty">\u0412\u0441\u0435 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438 \u0437\u0430\u043a\u0440\u044b\u0442\u044b</div>`;
      return `<ol class="crit">${open.map((c) => {
        const st = STATUS_BY_KEY[c.status] || STATUSES[0];
        return `<li style="--c:${st.color}" data-code="${esc(c.code)}">
          <span class="code">${esc(c.code)}</span>
          <div class="t">${esc(c.title)}</div>
          <div class="tags"><span class="tag">${esc(st.label)}</span>${c.epic ? `<span class="tag">${esc(c.epic)}</span>` : ""}${c.assignee ? `<span class="tag">${esc(c.assignee)}</span>` : ""}${c.humanFlag ? `<span class="tag human-mark">\u0436\u0434\u0451\u0442 \u0440\u0435\u0448\u0435\u043d\u0438\u044f</span>` : ""}</div>
        </li>`;
      }).join("")}</ol>`;
    }

    function statusPanelHtml(stats) {
      const total = stats.total || 1;
      return STATUSES.map((s) => {
        const n = (stats.byStatus || {})[s.key] || 0;
        return `<div class="metric-row">
          <span><span class="dot" style="background:${s.color}"></span>${s.label}</span>
          <span class="mini-track"><span class="mini-fill" style="width:${(n / total) * 100}%;background:${s.color}"></span></span>
          <span class="val">${n}</span>
        </div>`;
      }).join("");
    }

    function prioPanelHtml(stats) {
      const total = stats.total || 1;
      return PRIO_META.map((p) => {
        const n = (stats.byPriority || {})[p.key] || 0;
        return `<div class="metric-row">
          <span><span class="dot" style="background:${p.color}"></span>${p.label}</span>
          <span class="mini-track"><span class="mini-fill" style="width:${(n / total) * 100}%;background:${p.color}"></span></span>
          <span class="val">${n}</span>
        </div>`;
      }).join("");
    }

    function economyPanelHtml(stats) {
      const eco = stats.eco || {};
      if (!eco.attempts && !eco.attemptsRecorded) return `<div class="empty">\u0421\u0442\u0440\u043e\u043a \u0440\u0430\u0441\u0445\u043e\u0434\u0430 \u043d\u0435\u0442</div>`;
      const rows = [
        `<div class="metric-row"><span>\u041f\u043e\u043f\u044b\u0442\u043a\u0438 (\u0443\u043d\u0438\u043a\u0430\u043b\u044c\u043d\u044b\u0435)</span><span class="val">${fmt(eco.attempts)}${eco.attemptsRecorded && eco.attemptsRecorded !== eco.attempts ? ` <span class="sub">\u0438\u0437 ${fmt(eco.attemptsRecorded)} \u0437\u0430\u043f\u0438\u0441\u0430\u043d\u043d\u044b\u0445</span>` : ""}</span></div>`,
        `<div class="metric-row"><span>\u0422\u043e\u043a\u0435\u043d\u044b</span><span class="val">${fmt(eco.tokens)}</span></div>`,
        `<div class="metric-row"><span>Cache-read</span><span class="val">${fmt(eco.cache)}${eco.cacheShare != null ? ` <span class="sub">~${eco.cacheShare}%</span>` : ""}</span></div>`,
        eco.out ? `<div class="metric-row"><span>Output</span><span class="val">${fmt(eco.out)}</span></div>` : "",
        `<div class="metric-row"><span>\u0412\u0440\u0435\u043c\u044f</span><span class="val">${fmtSec(eco.sec)}</span></div>`,
        eco.usd ? `<div class="metric-row"><span>\u0414\u0435\u043d\u044c\u0433\u0438</span><span class="val">$${eco.usd.toFixed(5)}</span></div>` : "",
        `<div class="metric-row"><span>\u0414\u043e\u043b\u044f unknown</span><span class="val">${eco.unknownShare || 0}%${eco.unknown ? ` <span class="sub">(${eco.unknown})</span>` : ""}</span></div>`,
        `<div class="metric-row"><span>\u0412\u043e\u0437\u0432\u0440\u0430\u0442\u044b \u043d\u0430 \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0435</span><span class="val">${eco.returns || 0}</span></div>`
      ];
      const nodes = Object.entries(eco.returnsByNode || {}).sort((a, b) => b[1] - a[1]);
      if (nodes.length) rows.push(`<div class="metric-row"><span>\u0412\u043e\u0437\u0432\u0440\u0430\u0442\u044b \u043f\u043e \u0443\u0437\u043b\u0430\u043c</span><span class="val sub">${nodes.map(([n, k]) => esc(n) + ": " + k).join(" \u00b7 ")}</span></div>`);
      if (eco.routeLengthened) rows.push(`<div class="metric-row"><span>\u0423\u0434\u043b\u0438\u043d\u0435\u043d\u0438\u044f \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u0430</span><span class="val">${eco.routeLengthened}</span></div>`);
      const engines = Object.entries(eco.byEngine || {})
        .filter(([, E]) => E.lines)
        .sort((a, b) => b[1].tokens - a[1].tokens);
      for (const [k, E] of engines) {
        const extra = [E.cache ? "cache " + fmtC(E.cache) : "", E.unknown ? "unknown " + E.unknown : "", E.mixed ? "\u043a\u044d\u0448 \u0431\u043e\u043b\u044c\u0448\u0435 \u0441\u0443\u043c\u043c\u044b" : ""].filter(Boolean).join(" \u00b7 ");
        rows.push(`<div class="metric-row"><span><span class="dot" style="background:var(--accent)"></span>${esc(k)}</span><span class="val">${E.tokens ? fmt(E.tokens) : "\u2014"} <span class="sub">${E.lines} \u0441\u0442\u0440\u043e\u043a${extra ? " \u00b7 " + esc(extra) : ""}</span></span></div>`);
      }
      return rows.filter(Boolean).join("");
    }

    function projectPanelHtml(project, stats) {
      if (!project || (!project.file && !(project.goals || []).length)) return "";
      const t = stats?.thresholds || project.thresholds || {};
      const rows = [];
      if (t.attempts != null) rows.push(`<div class="metric-row"><span>\u041f\u043e\u0440\u043e\u0433: \u043f\u043e\u043f\u044b\u0442\u043e\u043a \u043d\u0430 \u0437\u0430\u0434\u0430\u0447\u0443</span><span class="val">${t.attempts}</span></div>`);
      if (t.volume != null) rows.push(`<div class="metric-row"><span>\u041f\u043e\u0440\u043e\u0433: \u043e\u0431\u044a\u0451\u043c \u043a\u0440\u0443\u0433\u0430 (\u043d\u0430 \u044d\u043f\u0438\u043a)</span><span class="val">${t.volume}</span></div>`);
      const goals = (project.goals || []).map((g) =>
        `<li><span class="code">${esc(g.label || g.code)}</span> \u2014 ${esc(g.title)} <span class="dim">${g.done || 0}/${g.cards || 0}</span>${g.cards ? `<div class="goal-bar"><span style="width:${g.pct || 0}%"></span></div>` : ""}</li>`).join("");
      return `<section class="panel">
        <h3>\u041f\u0440\u043e\u0435\u043a\u0442${project.file ? ` \u00b7 ${esc(project.file)}` : ""}</h3>
        ${rows.join("")}
        ${goals ? `<h4 style="font-size:11px;text-transform:uppercase;color:var(--muted);margin:10px 0 4px">\u0426\u0435\u043b\u0438</h4><ul class="goal-list">${goals}</ul>` : ""}
      </section>`;
    }

    function structurePanelHtml(structure) {
      if (!structure || !(structure.groups || []).length) return "";
      const roots = (list) => list.map((r) => {
        const cnt = r.exists === false
          ? `<span class="cnt miss">\u043d\u0435\u0442</span>`
          : `<span class="cnt">${r.dir === false ? fmt(r.size || 0) + " \u0411" : fmt(r.files || 0) + " \u0444\u0430\u0439\u043b\u043e\u0432" + (r.dirs ? " \u00b7 " + fmt(r.dirs) + " \u043f\u0430\u043f\u043e\u043a" : "")}</span>`;
        return `<li><span class="rel">${esc(r.rel)}</span>${cnt}</li>`;
      }).join("");
      const groups = (structure.groups || []).map((g) =>
        `<div class="struct-group"><div class="ghead"><b>${esc(g.title)}</b><span class="gnote">${esc(g.note || "")}</span></div><ul class="struct-list">${roots(g.roots || [])}</ul></div>`).join("");
      const kinds = (structure.projectKinds || []).map((k) =>
        `<div class="struct-group"><div class="ghead"><b>${esc(k.title)}</b><span class="gnote">${esc(k.note || "")}</span></div><ul class="struct-list">${
          (k.items || []).map((i) => `<li><span class="rel">${esc(i.rel)}</span>${i.exists === false ? "<span class=\"cnt miss\">\u043d\u0435\u0442</span>" : `<span class="cnt">${i.dir ? fmt(i.files || 0) + " \u0444\u0430\u0439\u043b\u043e\u0432" : "\u0444\u0430\u0439\u043b"}</span>`}${i.note ? `<span class="inote">${esc(i.note)}</span>` : ""}</li>`).join("")
        }</ul></div>`).join("");
      const settings = (structure.settingsFiles || []).filter((s) => s.exists)
        .map((s) => `<li><span class="rel">${esc(s.rel)}</span><span class="cnt">${fmt(s.size || 0)} \u0411</span></li>`).join("");
      return `<section class="panel" style="margin-bottom:12px"><h3>\u0421\u0442\u0440\u0443\u043a\u0442\u0443\u0440\u0430 \u043f\u0440\u043e\u0435\u043a\u0442\u0430</h3>${groups}${kinds}${settings ? `<div class="struct-group"><div class="ghead"><b>\u0424\u0430\u0439\u043b\u044b \u043d\u0430\u0441\u0442\u0440\u043e\u0435\u043a</b></div><ul class="struct-list">${settings}</ul></div>` : ""}</section>`;
    }

    function journalPanelHtml(journal) {
      if (!journal || !(journal.cycles || []).length) return "";
      return `<section class="panel">
        <h3>\u0416\u0443\u0440\u043d\u0430\u043b \u043a\u0440\u0443\u0433\u043e\u0432 \u00b7 ${journal.cycles.length} \u0438\u0437 ${journal.total || journal.cycles.length}</h3>
        <ul class="cycle-list">${journal.cycles.map((c) =>
          `<li><b>\u041a\u0440\u0443\u0433 ${esc(c.n)}</b>${c.date ? " \u00b7 " + esc(c.date) : ""}${c.epic ? " \u00b7 \u044d\u043f\u0438\u043a " + esc(c.epic) + (c.epicName ? " \u00ab" + esc(c.epicName) + "\u00bb" : "") : c.title ? " \u2014 " + esc(c.title) : ""}${c.result ? `<div class="res" title="${esc(c.result)}">${esc(c.result.slice(0, 200))}${c.result.length > 200 ? "\u2026" : ""}</div>` : ""}</li>`
        ).join("")}</ul>
      </section>`;
    }

    function dashChipsHtml(stats, cards) {
      const counts = stats.byStatus || {};
      const total = stats.total != null ? stats.total : cards.length;
      const chips = [`<span class="chip ${!D.status ? "on" : ""}" data-status="">\u0412\u0441\u0435<span class="n">${total}</span></span>`]
        .concat(STATUSES.map((s) =>
          `<span class="chip ${D.status === s.key ? "on" : ""}" data-status="${s.key}">${s.label}<span class="n">${counts[s.key] || 0}</span></span>`));
      if (D.epic) chips.push(`<span class="chip on" data-epic-clear="1" title="\u0421\u0431\u0440\u043e\u0441\u0438\u0442\u044c \u0444\u0438\u043b\u044c\u0442\u0440 \u043f\u043e \u044d\u043f\u0438\u043a\u0443">${esc(D.epic)} \u2715</span>`);
      return chips.join("");
    }

    function dashTableHtml(cards) {
      const rows = dashFiltered(cards);
      if (!rows.length) return `<div class="empty">\u041d\u0438\u0447\u0435\u0433\u043e \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u043e</div>`;
      const sorted = rows.slice().sort((a, b) => (a.num || 0) - (b.num || 0));
      return `<table class="dtable">
        <thead><tr><th>\u041a\u043e\u0434</th><th>\u0417\u0430\u0433\u043e\u043b\u043e\u0432\u043e\u043a</th><th>\u042d\u043f\u0438\u043a</th><th>\u0423\u0437\u0435\u043b</th><th>\u0421\u0442\u0430\u0442\u0443\u0441</th><th class="n">\u0412\u043e\u0437\u0440\u0430\u0441\u0442</th><th class="n">\u0422\u043e\u043a\u0435\u043d\u044b</th><th>\u0414\u0430\u043b\u044c\u0448\u0435</th></tr></thead>
        <tbody>${sorted.map((c) => {
          const st = STATUS_BY_KEY[c.status] || STATUSES[0];
          const age = ageDays(c.modified);
          const tok = c.spend && c.spend.tokens ? fmtC(c.spend.tokens) + (c.spend.cache ? ` <span class="dim">(${fmtC(c.spend.cache)})</span>` : "") : "\u2014";
          return `<tr data-code="${esc(c.code)}">
            <td class="code">${esc(c.code)}</td>
            <td title="${esc(c.title)}"><div class="clamp">${esc(c.title)}</div></td>
            <td>${esc(c.epic || "\u2014")}</td>
            <td>${esc(assigneeLabel(c.assignee))}</td>
            <td><span class="pill" style="background:${st.color}">${st.label}</span></td>
            <td class="n">${age == null ? "\u2014" : age + " \u0434\u043d"}</td>
            <td class="n">${tok}</td>
            <td title="${esc(c.next || "")}"><div class="clamp">${esc((c.next || "").slice(0, 160))}</div></td>
          </tr>`;
        }).join("")}</tbody>
      </table>`;
    }

    function prodThresholdsPanelHtml(project, stats, cards) {
      const th = stats?.thresholds || project?.thresholds || {};
      const rows = [
        `<div class="metric-row"><span>\u041f\u043e\u0440\u043e\u0433: \u043f\u043e\u043f\u044b\u0442\u043e\u043a \u043d\u0430 \u0437\u0430\u0434\u0430\u0447\u0443</span><span class="val">${th.attempts != null ? esc(th.attempts) : "\u2014"}</span></div>`,
        `<div class="metric-row"><span>\u041f\u043e\u0440\u043e\u0433: \u043e\u0431\u044a\u0451\u043c \u043a\u0440\u0443\u0433\u0430 (\u043d\u0430 \u044d\u043f\u0438\u043a)</span><span class="val">${th.volume != null ? esc(th.volume) : "\u2014"}</span></div>`
      ];
      const byEpic = new Map();
      for (const e of (project?.epics || stats?.epics || [])) {
        const key = e.epic || e.name;
        if (key && !byEpic.has(key)) byEpic.set(key, { epic: key, cycleDone: 0, open: 0 });
      }
      for (const c of (cards || [])) {
        const key = c.epic || "\u0411\u0435\u0437 \u044d\u043f\u0438\u043a\u0430";
        const cur = byEpic.get(key) || { epic: key, cycleDone: 0, open: 0 };
        if (c.status === "done" && c.assignee === "Core") cur.cycleDone++;
        if (c.status !== "done") cur.open++;
        byEpic.set(key, cur);
      }
      const epicList = [...byEpic.values()].filter((e) => e.cycleDone > 0 || e.open > 0);
      const epicHtml = epicList.length
        ? `<h4 style="font-size:11px;text-transform:uppercase;color:var(--muted);margin:10px 0 4px">\u041e\u0431\u044a\u0451\u043c \u043f\u043e \u044d\u043f\u0438\u043a\u0430\u043c (done/Core)</h4>`
          + epicList.map((e) => {
            const full = th.volume != null && e.cycleDone >= th.volume;
            return `<div class="metric-row"><span>${esc(e.epic)}</span><span class="val${full ? " miss" : ""}">${e.cycleDone}${th.volume != null ? "/" + th.volume : ""} <span class="sub">\u00b7 \u043e\u0442\u043a\u0440. ${e.open}</span></span></div>`;
          }).join("")
        : "";
      return `<section class="panel">
        <h3>\u041f\u043e\u0440\u043e\u0433\u0438 \u043f\u0440\u043e\u0435\u043a\u0442\u0430${project?.file ? ` \u00b7 ${esc(project.file)}` : ""}</h3>
        ${rows.join("")}
        ${epicHtml}
      </section>`;
    }

    function systemStatusHtml(data, stats, cards) {
      const idx = data?.broker?.index || null;
      const cli = Array.isArray(idx?.cli) ? idx.cli : [];
      const cliWarn = cli.filter((c) => /warning|could not connect|error|offline/i.test(String(c.version || "")));
      const cliOk = cli.length - cliWarn.length;
      const ph = idx?.presetHealth || null;
      const phOk = ph ? (ph.verdict === "complete" && !(ph.findingsCount > 0)) : false;
      const phCls = ph ? (phOk ? "ok" : ((ph.findingsCount || 0) > 0 ? "no" : "half")) : "";
      const phText = ph ? `${ph.engine || ""}/${ph.preset || ""}: ${ph.verdict || "unknown"}${ph.findingsCount ? ` (${ph.findingsCount})` : ""}` : "";
      const brokerVal = !idx
        ? `<span class="dim">\u043d\u0435 \u0441\u043e\u0431\u0440\u0430\u043d</span>`
        : `<span class="pips" style="justify-content:flex-end">`
          + (cli.length ? `<span class="pip ${cliWarn.length ? "half" : "ok"}" title="${esc(cli.map((c) => `${c.id}: ${c.version || "?"}`).join("; "))}">CLI ${cliOk}/${cli.length}</span>` : "")
          + (ph ? `<span class="pip ${phCls}" title="\u041f\u0440\u0435\u0441\u0435\u0442 \u0438\u0437 broker-index">${esc(phText)}</span>` : "")
          + `<span class="pip">free ${fmt(idx.freeCount || 0)}</span>`
          + (idx.updatedAt ? `<span class="sub">${esc(dayOf(idx.updatedAt))}</span>` : "")
          + `</span>`;

      const arch = data?.archivist || null;
      const archVal = !arch
        ? `<span class="dim">\u043d\u0435\u0442 \u0434\u0430\u043d\u043d\u044b\u0445</span>`
        : `<span class="pips" style="justify-content:flex-end">`
          + `<span class="pip ${arch.pendingAcceptCount ? "half" : "ok"}">\u043f\u0440\u0438\u0451\u043c\u043a\u0430 ${fmt(arch.pendingAcceptCount)}</span>`
          + `<span class="pip ${arch.pendingCloseCount ? "half" : ""}">\u0437\u0430\u043a\u0440\u044b\u0442\u0438\u0435 ${fmt(arch.pendingCloseCount)}</span>`
          + `<span class="pip ${arch.draftsCount ? "half" : ""}">\u0447\u0435\u0440\u043d\u043e\u0432\u0438\u043a\u0438 ${fmt(arch.draftsCount)}</span>`
          + `<span class="pip">\u043e\u043f\u044b\u0442 ${fmt(arch.experienceCount)}</span>`
          + `</span>`;

      const vol = stats?.thresholds?.volume ?? data?.project?.thresholds?.volume ?? null;
      const epicVol = new Map();
      for (const c of (cards || [])) {
        if (c.status === "done" && c.assignee === "Core" && c.epic) {
          epicVol.set(c.epic, (epicVol.get(c.epic) || 0) + 1);
        }
      }
      const fullEpics = (vol != null && vol > 0)
        ? [...epicVol.entries()].filter(([, n]) => n >= vol).sort((a, b) => b[1] - a[1])
        : [];
      const maxEpicVol = epicVol.size ? Math.max(...epicVol.values()) : 0;
      const volVal = vol == null
        ? `<span class="dim">\u043f\u043e\u0440\u043e\u0433 \u043d\u0435 \u0437\u0430\u0434\u0430\u043d</span>`
        : (fullEpics.length
          ? `<span class="pips" style="justify-content:flex-end">${fullEpics.map(([ep, n]) =>
              `<button type="button" class="pip no" style="cursor:pointer" data-epic="${esc(ep)}" title="\u041e\u0431\u044a\u0451\u043c \u043a\u0440\u0443\u0433\u0430 \u0434\u043e\u0441\u0442\u0438\u0433\u043d\u0443\u0442: ${n}/${vol}">${esc(ep)} (${n}/${vol})</button>`
            ).join("")}</span>`
          : `<span class="pips" style="justify-content:flex-end"><span class="pip ok">0 \u043d\u0430 \u043f\u043e\u0440\u043e\u0433\u0435</span>${maxEpicVol ? `<span class="sub">\u043c\u0430\u043a\u0441. ${maxEpicVol}/${vol}</span>` : ""}</span>`);

      const humanCards = (cards || [])
        .filter((c) => c.humanFlag && c.status !== "done")
        .sort((a, b) => (a.num || 0) - (b.num || 0));
      const humanVal = humanCards.length
        ? `<span class="pips" style="justify-content:flex-end">${humanCards.map((c) =>
            `<button type="button" class="pip human" style="cursor:pointer" data-code="${esc(c.code)}" title="${esc(c.title)}">${esc(c.code)}</button>`
          ).join("")}</span>`
        : `<span class="pip ok">0</span>`;

      const budgetCards = (cards || [])
        .filter((c) => !c.done && c.status !== "done" && c.ready && c.ready.budgetLeft != null && c.ready.budgetLeft <= 0)
        .sort((a, b) => (a.ready.budgetLeft - b.ready.budgetLeft) || ((a.num || 0) - (b.num || 0)));
      const budgetVal = budgetCards.length
        ? `<span class="pips" style="justify-content:flex-end">${budgetCards.map((c) =>
            `<button type="button" class="pip no" style="cursor:pointer" data-code="${esc(c.code)}" title="${esc(c.title)} (\u0437\u0430\u0445\u043e\u0434\u043e\u0432: ${c.attempts || 0})">${esc(c.code)}${c.ready.budgetLeft < 0 ? ` +${-c.ready.budgetLeft}` : " 0"}</button>`
          ).join("")}</span>`
        : `<span class="pip ok">0</span>`;

      const leftRows = [
        `<div class="metric-row"><span>\u0411\u0440\u043e\u043a\u0435\u0440 (\u0438\u043d\u0434\u0435\u043a\u0441)</span><span class="val">${brokerVal}</span></div>`,
        `<div class="metric-row"><span>\u0410\u0440\u0445\u0438\u0432\u0430\u0440\u0438\u0443\u0441</span><span class="val">${archVal}</span></div>`,
        `<div class="metric-row"><span>\u041e\u0431\u044a\u0451\u043c \u043a\u0440\u0443\u0433\u0430 (volume)</span><span class="val">${volVal}</span></div>`
      ].join("");
      const rightRows = [
        `<div class="metric-row"><span>\u0416\u0434\u0443\u0442 \u0440\u0435\u0448\u0435\u043d\u0438\u044f \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u0430</span><span class="val">${humanVal}</span></div>`,
        `<div class="metric-row"><span>\u041d\u0430 \u043f\u043e\u0440\u043e\u0433\u0435 / \u0441\u0432\u0435\u0440\u0445 \u0431\u044e\u0434\u0436\u0435\u0442\u0430 \u043f\u043e\u043f\u044b\u0442\u043e\u043a</span><span class="val">${budgetVal}</span></div>`
      ].join("");

      return `<section class="panel" style="margin-bottom:12px">
        <h3>\u041a\u043e\u043d\u0442\u0443\u0440\u044b \u0438 \u0442\u043e\u0447\u043a\u0438 \u0432\u043d\u0438\u043c\u0430\u043d\u0438\u044f</h3>
        <div class="grid2" style="margin-bottom:0">
          <div>${leftRows}</div>
          <div>${rightRows}</div>
        </div>
      </section>`;
    }

    function dt(key, fallback, params) {
      const v = t(key, params);
      if (v !== key) return v;
      let out = fallback;
      if (params) for (const [k, val] of Object.entries(params)) out = String(out).split("{" + k + "}").join(String(val));
      return out;
    }

    function dashLayer1KpiHtml(data, stats, cards) {
      const list = Array.isArray(cards) ? cards : [];
      const total = stats.total || 0;
      const done = stats.done || 0;
      const pct = total ? Math.round((done / total) * 100) : 0;
      const circ = 119.38;
      const offset = (circ * (1 - pct / 100)).toFixed(2);

      const bySt = stats.byStatus || {};
      const inProg = bySt["in-progress"] || 0;
      const inRev = bySt.review || 0;
      const pulse = inProg + inRev;
      const progPct = pulse ? (inProg / pulse) * 100 : 0;
      const revPct = pulse ? (inRev / pulse) * 100 : 0;
      const progLbl = STATUS_BY_KEY["in-progress"] ? STATUS_BY_KEY["in-progress"].label : "Working";
      const revLbl = STATUS_BY_KEY.review ? STATUS_BY_KEY.review.label : "Review";

      const humanList = list.filter((c) => c.status !== "done" && (c.humanFlag || (c.status === "review" && c.assignee === "Intent")));
      const humanCount = humanList.length;
      const humanStateCls = humanCount > 0 ? " is-warn" : " is-ok";

      const vol = stats?.thresholds?.volume ?? data?.project?.thresholds?.volume ?? null;
      const noEpicLbl = dt("dash.noEpic", "No epic");
      const coreByEpic = new Map();
      for (const c of list) {
        if (c.status === "done" && c.assignee === "Core") {
          const ep = c.epic || noEpicLbl;
          coreByEpic.set(ep, (coreByEpic.get(ep) || 0) + 1);
        }
      }
      let leadEpic = "";
      let maxCore = 0;
      for (const [ep, n] of coreByEpic.entries()) {
        if (n > maxCore) { maxCore = n; leadEpic = ep; }
      }
      const coreFull = vol != null && vol > 0 && maxCore >= vol;
      const corePct = vol != null && vol > 0 ? Math.min(100, Math.round((maxCore / vol) * 100)) : (maxCore > 0 ? 100 : 0);
      const coreNum = vol != null ? `${maxCore}/${vol}` : String(maxCore);
      const coreSub = maxCore > 0
        ? esc(leadEpic)
        : (vol != null ? dt("dash.kpi.coreEmpty", "No cards awaiting Core") : dt("dash.kpi.coreNoThreshold", "No volume threshold"));

      const idx = data?.broker?.index || null;
      const cli = Array.isArray(idx?.cli) ? idx.cli : [];
      const cliWarn = cli.filter((c) => /warning|could not connect|error|offline/i.test(String(c.version || "")));
      const ph = idx?.presetHealth || null;
      const phAlert = ph && (ph.findingsCount || 0) > 0;
      const phWarn = ph && ph.verdict && ph.verdict !== "complete";
      const brokerState = !idx ? "warn" : (phAlert ? "alert" : (cliWarn.length || phWarn ? "warn" : "ok"));

      const arch = data?.archivist || null;
      const archPending = arch ? ((arch.pendingAcceptCount || 0) + (arch.pendingCloseCount || 0) + (arch.draftsCount || 0)) : 0;
      const archState = !arch ? "warn" : (archPending > 0 ? "warn" : "ok");

      const budgetCards = list.filter((c) => !c.done && c.status !== "done" && c.ready && c.ready.budgetLeft != null && c.ready.budgetLeft <= 0);
      const budgetState = budgetCards.some((c) => c.ready.budgetLeft < 0) ? "alert" : (budgetCards.length ? "warn" : "ok");

      const healthState = [brokerState, archState, budgetState].includes("alert")
        ? "alert"
        : ([brokerState, archState, budgetState].includes("warn") ? "warn" : "ok");
      const healthText = healthState === "alert"
        ? dt("dash.health.alert", "Alert")
        : (healthState === "warn" ? dt("dash.health.warn", "Warn") : dt("dash.health.ok", "OK"));

      return `<div class="dash-l1-tiles">
        <div class="tile hero dash-l1-tile">
          <div class="lbl">${esc(dt("dash.kpi.progress", "Progress"))}</div>
          <div class="tile-ring-row">
            <svg viewBox="0 0 48 48" class="kpi-ring" aria-hidden="true">
              <circle cx="24" cy="24" r="19" fill="none" stroke="var(--card)" stroke-width="5"></circle>
              <circle cx="24" cy="24" r="19" fill="none" stroke="var(--st-done)" stroke-width="5" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${offset}" transform="rotate(-90 24 24)"></circle>
              <text x="24" y="24" text-anchor="middle" dominant-baseline="central" class="kpi-ring-txt">${pct}%</text>
            </svg>
            <div class="tile-ring-meta">
              <div class="num">${fmt(done)}/${fmt(total)}</div>
              <div class="sub">${esc(dt("dash.kpi.progressSub", "{done} of {total} accepted", { done: fmt(done), total: fmt(total) }))}</div>
            </div>
          </div>
        </div>

        <div class="tile dash-l1-tile">
          <div class="lbl">${esc(dt("dash.kpi.pulse", "Work pulse"))}</div>
          <div>
            <div class="num">${fmt(pulse)}</div>
            <div class="pulse-bar" title="${esc(progLbl)}: ${inProg} \u00b7 ${esc(revLbl)}: ${inRev}">
              ${inProg ? `<span class="pulse-seg" style="width:${progPct.toFixed(1)}%;background:var(--st-progress)"></span>` : ""}
              ${inRev ? `<span class="pulse-seg" style="width:${revPct.toFixed(1)}%;background:var(--st-review)"></span>` : ""}
            </div>
            <div class="sub">${pulse ? `${esc(progLbl)} ${inProg} \u00b7 ${esc(revLbl)} ${inRev}` : esc(dt("dash.kpi.pulseEmpty", "No active tasks"))}</div>
          </div>
        </div>

        <button type="button" class="tile dash-l1-tile tile-btn${humanStateCls}" data-dash-human="1" title="${esc(dt("dash.kpi.humanSub", "Human decision & Intent review"))}">
          <div class="lbl">${esc(dt("dash.kpi.human", "Waiting for me"))}</div>
          <div>
            <div class="num">${fmt(humanCount)}</div>
            <div class="sub">${esc(humanCount ? dt("dash.kpi.humanSub", "Human decision & Intent review") : dt("dash.kpi.humanNone", "Nothing pending"))}</div>
          </div>
        </button>

        <div class="tile dash-l1-tile${coreFull ? " is-alert" : ""}">
          <div class="lbl">${esc(dt("dash.kpi.coreQueue", "Core queue"))}</div>
          <div>
            <div class="num">${esc(coreNum)}</div>
            <div class="core-mini-track"><div class="core-mini-fill${coreFull ? " full" : ""}" style="width:${corePct}%"></div></div>
            <div class="sub" title="${coreSub}">${coreSub}</div>
          </div>
        </div>

        <div class="tile dash-l1-tile is-${healthState}">
          <div class="health-head">
            <div class="lbl">${esc(dt("dash.kpi.health", "Contour health"))}</div>
            <span class="health-badge ${healthState}"><span class="health-dot ${healthState}"></span>${esc(healthText)}</span>
          </div>
          <div class="health-dots">
            <span class="health-dot-item" title="${esc(dt("dash.health.broker", "Broker"))}"><span class="health-dot ${brokerState}"></span>${esc(dt("dash.health.broker", "Broker"))}</span>
            <span class="health-dot-item" title="${esc(dt("dash.health.archivist", "Archivist"))}${arch ? `: ${archPending}` : ""}"><span class="health-dot ${archState}"></span>${esc(dt("dash.health.archivist", "Archivist"))}${archPending ? ` (${archPending})` : ""}</span>
            <span class="health-dot-item" title="${esc(dt("dash.health.budget", "Budget"))}: ${budgetCards.length}"><span class="health-dot ${budgetState}"></span>${esc(dt("dash.health.budget", "Budget"))}${budgetCards.length ? ` (${budgetCards.length})` : ""}</span>
          </div>
        </div>
      </div>`;
    }

    function dashSegbarWithLegendHtml(stats) {
      const bySt = stats.byStatus || {};
      const leg = STATUSES.map((s) =>
        `<span class="segbar-leg-item"><span class="dot" style="background:${s.color}"></span><span>${esc(s.label)}</span><b>${fmt(bySt[s.key] || 0)}</b></span>`
      ).join("");
      return `<div class="segbar-wrap">${segbarHtml(stats)}<div class="segbar-legend">${leg}</div></div>`;
    }

    function dashLayer2PipelineHtml(cards) {
      const list = Array.isArray(cards) ? cards : [];
      const nodes = ["Intent", "Spec", "Kit", "Run", "Core"];
      const activeByNode = Object.fromEntries(nodes.map((n) => [n, 0]));
      let coreDoneQueue = 0;
      for (const c of list) {
        if (c.status === "done") {
          if (c.assignee === "Core") coreDoneQueue++;
          continue;
        }
        if (c.assignee && Object.prototype.hasOwnProperty.call(activeByNode, c.assignee)) {
          activeByNode[c.assignee]++;
        }
      }
      const arrowSvg = `<div class="pipe-arrow" aria-hidden="true"><svg viewBox="0 0 18 12" width="18" height="12"><path d="M1 6h14m0 0-4-4m4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></div>`;
      const items = nodes.map((n, idx) => {
        const cnt = activeByNode[n] || 0;
        const color = NODE_COLORS[n] || "var(--accent)";
        const coreBadge = n === "Core" && coreDoneQueue > 0
          ? `<span class="pipe-core-q" title="${esc(dt("dash.pipeline.coreQueue", "done/Core"))}">${coreDoneQueue} ${esc(dt("dash.pipeline.coreQueue", "done/Core"))}</span>`
          : "";
        const btn = `<button type="button" class="pipe-node" style="--nc:${color}" data-dash-node="${esc(n)}" title="${esc(n)}: ${cnt}">
          <div class="pipe-node-top"><span class="pipe-node-name">${esc(n)}</span><span class="pipe-node-dot"></span></div>
          <div class="pipe-node-cnt${cnt === 0 ? " dim" : ""}">${fmt(cnt)}</div>
          <div class="pipe-node-foot"><span>${esc(dt("dash.pipeline.active", "active"))}</span>${coreBadge}</div>
        </button>`;
        return idx < nodes.length - 1 ? btn + arrowSvg : btn;
      }).join("");

      return `<section class="panel pipe-panel">
        <div class="dash-panel-head">
          <h3>${esc(dt("dash.pipeline.title", "Five-node pipeline \u00b7 right now"))}</h3>
          <span class="dash-panel-hint">${esc(dt("dash.pipeline.hint", "Click a node to filter Kanban"))}</span>
        </div>
        <div class="pipe-row">${items}</div>
      </section>`;
    }

    function dashLayer2ActionCenterHtml(data, stats, cards) {
      const list = Array.isArray(cards) ? cards : [];
      const humanCards = list
        .filter((c) => c.status !== "done" && c.humanFlag)
        .sort((a, b) => (a.num || 0) - (b.num || 0));
      const humanCodes = new Set(humanCards.map((c) => c.code));

      const reviewCards = list
        .filter((c) => c.status === "review" && c.assignee === "Intent" && !humanCodes.has(c.code))
        .sort((a, b) => (a.num || 0) - (b.num || 0));

      const vol = stats?.thresholds?.volume ?? data?.project?.thresholds?.volume ?? null;
      const epicVol = new Map();
      for (const c of list) {
        if (c.status === "done" && c.assignee === "Core" && c.epic) {
          epicVol.set(c.epic, (epicVol.get(c.epic) || 0) + 1);
        }
      }
      const fullEpics = (vol != null && vol > 0)
        ? [...epicVol.entries()].filter(([, n]) => n >= vol).sort((a, b) => b[1] - a[1])
        : [];

      const budgetCards = list
        .filter((c) => !c.done && c.status !== "done" && c.ready && c.ready.budgetLeft != null && c.ready.budgetLeft <= 0)
        .sort((a, b) => (a.ready.budgetLeft - b.ready.budgetLeft) || ((a.num || 0) - (b.num || 0)));

      const cardRowHtml = (c, accent, extraTag) => {
        const st = STATUS_BY_KEY[c.status] || STATUSES[0];
        return `<li><button type="button" class="ac-item" style="--ac-c:${accent}" data-code="${esc(c.code)}">
          <div class="ac-item-main">
            <span class="ac-item-title" title="${esc(c.title)}">${esc(c.title)}</span>
            <span class="ac-item-meta"><span class="code">${esc(c.code)}</span><span>${esc(st.label)}</span>${c.epic ? `<span>\u00b7 ${esc(c.epic)}</span>` : ""}</span>
          </div>
          ${extraTag || ""}
        </button></li>`;
      };

      const groups = [];
      if (humanCards.length) {
        groups.push(`<div class="ac-group">
          <div class="ac-group-head"><span>${esc(dt("dash.action.human", "Waiting for human decision"))}</span><span class="ac-group-cnt">${humanCards.length}</span></div>
          <ul class="ac-list">${humanCards.map((c) => cardRowHtml(c, "var(--bad)", c.assignee ? `<span class="pip human">${esc(c.assignee)}</span>` : "")).join("")}</ul>
        </div>`);
      }
      if (reviewCards.length) {
        groups.push(`<div class="ac-group">
          <div class="ac-group-head"><span>${esc(dt("dash.action.review", "On review (Intent)"))}</span><span class="ac-group-cnt">${reviewCards.length}</span></div>
          <ul class="ac-list">${reviewCards.map((c) => cardRowHtml(c, "var(--st-review)", `<span class="pip">${esc(c.assignee || "Intent")}</span>`)).join("")}</ul>
        </div>`);
      }
      if (fullEpics.length) {
        groups.push(`<div class="ac-group">
          <div class="ac-group-head"><span>${esc(dt("dash.action.volume", "Epics at cycle threshold"))}</span><span class="ac-group-cnt">${fullEpics.length}</span></div>
          <ul class="ac-list">${fullEpics.map(([ep, n]) =>
            `<li><button type="button" class="ac-item" style="--ac-c:var(--st-review)" data-dash-epic="${esc(ep)}" title="${esc(dt("dash.action.openKanbanEpic", "Open epic in Kanban"))}">
              <div class="ac-item-main">
                <span class="ac-item-title">${esc(ep)}</span>
                <span class="ac-item-meta"><span>${esc(dt("dash.action.openKanbanEpic", "Open epic in Kanban"))}</span></span>
              </div>
              <span class="pip no">${n}/${vol}</span>
            </button></li>`
          ).join("")}</ul>
        </div>`);
      }
      if (budgetCards.length) {
        groups.push(`<div class="ac-group">
          <div class="ac-group-head"><span>${esc(dt("dash.action.budget", "Attempt budget exhausted"))}</span><span class="ac-group-cnt">${budgetCards.length}</span></div>
          <ul class="ac-list">${budgetCards.map((c) => {
            const left = c.ready.budgetLeft;
            const badge = left < 0
              ? dt("dash.action.overBudget", "+{n} over", { n: -left })
              : dt("dash.action.zeroBudget", "0 left");
            return cardRowHtml(c, "var(--medium)", `<span class="pip no">${esc(badge)}</span>`);
          }).join("")}</ul>
        </div>`);
      }

      const body = groups.length
        ? `<div class="ac-groups">${groups.join("")}</div>`
        : `<div class="ac-clear">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 12.5l2.6 2.6L16.5 9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <div><b>${esc(dt("dash.action.noBlockers", "No blockers"))}</b><span>${esc(dt("dash.action.allClear", "All contours are clear \u2014 no cards require urgent attention."))}</span></div>
          </div>`;

      return `<section class="panel ac-panel" id="dashActionCenter">
        <div class="dash-panel-head">
          <h3>${esc(dt("dash.action.title", "Action Center"))}</h3>
        </div>
        ${body}
      </section>`;
    }

    function dashMaturityItems(data, stats) {
      const goals = Array.isArray(data?.project?.goals) ? data.project.goals : (Array.isArray(stats?.goals) ? stats.goals : []);
      let goalsPct = 0;
      let goalsSub = dt("dash.maturity.noData", "No data");
      if (goals.length) {
        const withCards = goals.filter((g) => (g.cards || 0) > 0).length;
        const totalCards = goals.reduce((s, g) => s + (g.cards || 0), 0);
        const doneCards = goals.reduce((s, g) => s + (g.done || 0), 0);
        goalsPct = totalCards > 0
          ? Math.round((doneCards / totalCards) * 100)
          : Math.round((withCards / goals.length) * 100);
        goalsSub = `${withCards}/${goals.length} ${dt("dash.maturity.goalsActive", "active")} \u00b7 ${doneCards}/${totalCards} ${dt("dash.maturity.goalsDone", "done")}`;
      }

      const arch = data?.archivist || null;
      const archSections = Array.isArray(arch?.sections) ? arch.sections : [];
      const books = Array.isArray(data?.docs?.books) ? data.docs.books : [];
      let docsPct = 0;
      let docsSub = dt("dash.maturity.noData", "No data");
      if (archSections.length) {
        const structured = archSections.filter((s) => s.status === "structured").length;
        docsPct = Math.round((structured / archSections.length) * 100);
        docsSub = `${structured}/${archSections.length} ${dt("dash.maturity.structured", "structured")}`;
      } else if (books.length) {
        const projBook = books.find((b) => b.id === "project") || books[0];
        const pageKeys = Object.keys(projBook?.pages || {});
        const okPages = pageKeys.filter((k) => !projBook.pages[k]?.missing).length;
        const secCount = Array.isArray(projBook?.toc?.items) ? projBook.toc.items.length : 0;
        if (pageKeys.length) {
          docsPct = Math.round((okPages / pageKeys.length) * 100);
          docsSub = `${okPages}/${pageKeys.length} ${dt("dash.maturity.pages", "pages")}${secCount ? ` \u00b7 ${secCount} ${dt("dash.maturity.sections", "sections")}` : ""}`;
        }
      }

      let archPct = 0;
      let archSub = dt("dash.maturity.noData", "No data");
      if (arch) {
        const exp = arch.experienceCount || 0;
        const pending = (arch.pendingAcceptCount || 0) + (arch.pendingCloseCount || 0) + (arch.draftsCount || 0);
        if (archSections.length) {
          const populated = archSections.filter((s) => (s.fileCount || 0) > 0 || s.status === "structured").length;
          const covScore = (populated / archSections.length) * 70;
          const expScore = exp > 0 ? 20 : 0;
          const queueScore = pending === 0 ? 10 : Math.max(0, 10 - pending * 2);
          archPct = Math.max(0, Math.min(100, Math.round(covScore + expScore + queueScore)));
        } else {
          const expScore = exp > 0 ? 50 : 10;
          const queueScore = pending === 0 ? 50 : Math.max(0, 50 - pending * 10);
          archPct = Math.max(0, Math.min(100, Math.round(expScore + queueScore)));
        }
        archSub = `${dt("dash.maturity.exp", "experience")}: ${fmt(exp)} \u00b7 ${dt("dash.maturity.queue", "queue")}: ${fmt(pending)}`;
      }

      const idx = data?.broker?.index || null;
      let brokerPct = 0;
      let brokerSub = dt("dash.maturity.noData", "No data");
      if (idx) {
        const cli = Array.isArray(idx.cli) ? idx.cli : [];
        const cliWarn = cli.filter((c) => /warning|could not connect|error|offline/i.test(String(c.version || ""))).length;
        const cliOk = cli.length - cliWarn;
        const cliScore = cli.length ? (cliOk / cli.length) * 40 : 0;
        const envKeys = Object.values(idx.env?.keys || {}).filter(Boolean).length;
        const resActive = Object.values(idx.env?.declaredResources || {}).filter((r) => r && r.active).length;
        const activeAccess = envKeys + resActive;
        const envScore = activeAccess > 0 ? Math.min(30, activeAccess * 15) : 0;
        const ph = idx.presetHealth || null;
        const phOk = ph ? (ph.verdict === "complete" && !(ph.findingsCount > 0)) : false;
        const phScore = ph ? (phOk ? 30 : ((ph.findingsCount || 0) === 0 ? 15 : 0)) : 0;
        brokerPct = Math.max(0, Math.min(100, Math.round(cliScore + envScore + phScore)));
        brokerSub = `CLI ${cliOk}/${cli.length} \u00b7 ${dt("dash.maturity.activeEnv", "access")}: ${activeAccess}${ph ? ` \u00b7 ${ph.verdict || "unknown"}` : ""}`;
      }

      return [
        { key: "goals", label: dt("dash.maturity.goals", "Goals"), pct: goalsPct, sub: goalsSub },
        { key: "docs", label: dt("dash.maturity.docs", "Documentation"), pct: docsPct, sub: docsSub },
        { key: "archivist", label: dt("dash.maturity.archivist", "Archivist"), pct: archPct, sub: archSub },
        { key: "broker", label: dt("dash.maturity.broker", "Broker"), pct: brokerPct, sub: brokerSub }
      ];
    }

    function dashLayer3ProjectMapHtml(data, stats, cards) {
      const list = Array.isArray(cards) ? cards : [];
      const vol = stats?.thresholds?.volume ?? data?.project?.thresholds?.volume ?? null;
      const byCard = new Map();
      for (const c of list) {
        const key = c.epic || "";
        if (!key) continue;
        const cur = byCard.get(key) || { total: 0, done: 0, open: 0, coreQueue: 0 };
        cur.total++;
        if (c.status === "done") {
          cur.done++;
          if (c.assignee === "Core") cur.coreQueue++;
        } else {
          cur.open++;
        }
        byCard.set(key, cur);
      }

      const epicMap = new Map();
      const ensureEpic = (name, seed) => {
        if (!name || epicMap.has(name)) return;
        const fc = byCard.get(name);
        const sCount = seed?.count || 0;
        const sDone = seed?.done != null ? seed.done : ((seed?.byStatus || {}).done || 0);
        epicMap.set(name, {
          epic: name,
          total: fc ? fc.total : sCount,
          done: fc ? fc.done : sDone,
          open: fc ? fc.open : Math.max(0, sCount - sDone),
          coreQueue: fc ? fc.coreQueue : 0
        });
      };
      for (const e of (data?.project?.epics || [])) ensureEpic(e.epic || e.name, e);
      for (const e of (stats?.epics || [])) {
        const nm = e.epic || e.name;
        if (nm && nm !== "\u0411\u0435\u0437 \u044d\u043f\u0438\u043a\u0430") ensureEpic(nm, e);
      }
      for (const name of byCard.keys()) ensureEpic(name, null);

      const epicNum = (s) => {
        const m = String(s || "").match(/^(\d+)\./);
        return m ? Number(m[1]) : 9999;
      };
      const epicList = [...epicMap.values()].sort((a, b) => (epicNum(a.epic) - epicNum(b.epic)) || a.epic.localeCompare(b.epic, "ru"));

      const epicsGridHtml = epicList.length
        ? `<div class="epic-map-grid">${epicList.map((ep) => {
            const pct = ep.total ? Math.round((ep.done / ep.total) * 100) : 0;
            const mNum = ep.epic.match(/^(\d+)\.\s*(.+)$/);
            const epNum = mNum ? mNum[1] : "";
            const epShort = mNum ? mNum[2] : ep.epic;
            const coreFull = vol != null && vol > 0 && ep.coreQueue >= vol;
            const coreText = `${dt("dash.epics.coreQueue", "Core")} ${ep.coreQueue}${vol != null ? "/" + vol : ""}`;
            return `<button type="button" class="epic-tile${ep.open > 0 ? " is-active" : ""}${coreFull ? " is-core-full" : ""}" data-dash-epic="${esc(ep.epic)}" title="${esc(ep.epic)}">
              <div class="epic-tile-top">
                <span class="epic-tile-name">${epNum ? `<span class="epic-num">${esc(epNum)}</span>` : ""}<span class="epic-short">${esc(epShort)}</span></span>
                <span class="epic-active-dot${ep.open > 0 ? " on" : ""}" aria-hidden="true"></span>
              </div>
              <div class="epic-tile-mid">
                <div class="epic-bar-track"><div class="epic-bar-fill" style="width:${pct}%"></div></div>
                <div class="epic-tile-nums"><span>${ep.done}/${ep.total}</span><span>${pct}%</span></div>
              </div>
              <div class="epic-tile-foot">
                <span class="epic-core-q${coreFull ? " full" : ""}">${esc(coreText)}</span>
                ${ep.open > 0 ? `<span class="epic-open-cnt">${ep.open} ${esc(dt("dash.epics.open", "open"))}</span>` : ""}
              </div>
            </button>`;
          }).join("")}</div>`
        : `<div class="empty">${esc(dt("dash.epics.empty", "No epics data"))}</div>`;

      const maturity = dashMaturityItems(data, stats);
      const maturityHtml = `<div class="mat-list">${maturity.map((item) => {
        const cls = item.pct >= 70 ? "ok" : (item.pct >= 35 ? "mid" : "low");
        return `<div class="mat-row" data-maturity="${esc(item.key)}">
          <div class="mat-head">
            <span class="mat-lbl">${esc(item.label)}</span>
            <span class="mat-meta"><span class="mat-sub">${esc(item.sub)}</span><b class="mat-pct">${item.pct}%</b></span>
          </div>
          <div class="mat-track"><div class="mat-fill ${cls}" style="width:${item.pct}%"></div></div>
        </div>`;
      }).join("")}</div>`;

      return `<div class="dash-l3-wrap">
        <section class="panel dash-l3-epics" data-dash-layer="project-map">
          <div class="dash-panel-head">
            <h3>${esc(dt("dash.epics.title", "Project map \u00b7 epics"))}</h3>
            <span class="dash-panel-hint">${esc(dt("dash.epics.hint", "Click an epic to filter Kanban"))}</span>
          </div>
          ${epicsGridHtml}
        </section>
        <section class="panel dash-l3-maturity" data-dash-layer="maturity">
          <div class="dash-panel-head">
            <h3>${esc(dt("dash.maturity.title", "Project maturity"))}</h3>
          </div>
          ${maturityHtml}
        </section>
      </div>`;
    }

    function dashLayer4RhythmHtml(data, stats) {
      const cyclesRaw = Array.isArray(data?.journal?.cycles) ? data.journal.cycles : [];
      const totalCycles = data?.journal?.total || cyclesRaw.length;
      const ordered = cyclesRaw.slice(0, 12).slice().sort((a, b) => (a.n || 0) - (b.n || 0));

      let cyclesBody = `<div class="empty">${esc(dt("dash.rhythm.noCycles", "No journal cycles recorded"))}</div>`;
      if (ordered.length) {
        const svgW = 360;
        const svgH = 132;
        const padL = 10;
        const padR = 10;
        const padT = 18;
        const padB = 24;
        const plotW = svgW - padL - padR;
        const plotH = svgH - padT - padB;
        const baseY = padT + plotH;
        const maxCards = Math.max(1, ...ordered.map((c) => (c.cardsCount != null && c.cardsCount > 0 ? c.cardsCount : 1)));
        const slotW = plotW / ordered.length;
        const barW = Math.min(26, Math.max(10, slotW * 0.6));
        const outcomeFill = (o) => {
          if (o === "reached") return "var(--st-done)";
          if (o === "partial") return "var(--medium)";
          if (o === "not_reached") return "var(--bad)";
          return "var(--accent)";
        };
        const barsSvg = ordered.map((c, idx) => {
          const val = c.cardsCount != null && c.cardsCount > 0 ? c.cardsCount : 1;
          const barH = Math.max(6, Math.round((val / maxCards) * (plotH - 8)));
          const x = padL + idx * slotW + (slotW - barW) / 2;
          const y = baseY - barH;
          const cx = x + barW / 2;
          const ret = c.returnsCount || 0;
          const tip = `${dt("dash.rhythm.cycleLabel", "Cycle {n}", { n: c.n })}${c.date ? " \u00b7 " + c.date : ""}${c.epicName ? " \u00b7 " + c.epicName : ""} \u2014 ${dt("dash.rhythm.cardsCount", "Cards")}: ${c.cardsCount != null ? c.cardsCount : 1}, ${dt("dash.rhythm.returns", "Returns")}: ${ret}`;
          return `<g class="rhythm-bar-grp" data-cycle="${esc(c.n)}" data-outcome="${esc(c.outcome || "unknown")}">
            <title>${esc(tip)}</title>
            <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH}" rx="3" fill="${outcomeFill(c.outcome)}"></rect>
            <text x="${cx.toFixed(1)}" y="${(y - 4).toFixed(1)}" text-anchor="middle" class="rhythm-bar-val">${esc(c.cardsCount != null ? String(c.cardsCount) : "1")}</text>
            ${ret > 0 ? `<circle cx="${(x + barW - 1).toFixed(1)}" cy="${(y + 4).toFixed(1)}" r="3.5" fill="var(--bad)" stroke="var(--surface)" stroke-width="1.2" class="rhythm-return-dot" data-returns="${ret}"></circle>` : ""}
            <text x="${cx.toFixed(1)}" y="${baseY + 14}" text-anchor="middle" class="rhythm-bar-lbl">#${esc(c.n)}</text>
          </g>`;
        }).join("");

        cyclesBody = `<svg viewBox="0 0 ${svgW} ${svgH}" class="rhythm-bars-svg" role="img" aria-label="${esc(dt("dash.rhythm.cyclesTitle", "Cycle rhythm \u00b7 journal"))}">
          <line x1="${padL}" y1="${baseY}" x2="${svgW - padR}" y2="${baseY}" stroke="var(--border)" stroke-width="1"></line>
          ${barsSvg}
        </svg>
        <div class="rhythm-legend">
          <span><span class="dot" style="background:var(--st-done)"></span>${esc(dt("dash.rhythm.reached", "Reached"))}</span>
          <span><span class="dot" style="background:var(--medium)"></span>${esc(dt("dash.rhythm.partial", "Partial"))}</span>
          <span><span class="dot" style="background:var(--bad)"></span>${esc(dt("dash.rhythm.notReached", "Not reached"))}</span>
          <span><span class="dot rhythm-ret-leg"></span>${esc(dt("dash.rhythm.returns", "Returns"))}</span>
        </div>`;
      }

      const eco = stats?.eco || {};
      const byEngine = eco.byEngine || {};
      const engList = Object.entries(byEngine)
        .filter(([, E]) => E && (E.tokens || 0) > 0)
        .sort((a, b) => (b[1].tokens || 0) - (a[1].tokens || 0));
      const totalEngTokens = engList.reduce((s, [, E]) => s + (E.tokens || 0), 0);
      const totalTokens = eco.tokens || totalEngTokens;
      const cachePct = eco.cacheShare != null
        ? eco.cacheShare
        : (eco.tokensCached && eco.cache ? Math.round((eco.cache / eco.tokensCached) * 100) : null);

      const engPalette = ["#6366f1", "#4cc27e", "#f59e0b", "#38bdf8", "#a084e6", "#e5675a"];
      const r = 44;
      const circ = 2 * Math.PI * r;
      let acc = 0;
      const slicesSvg = totalEngTokens > 0
        ? engList.map(([name, E], idx) => {
            const share = (E.tokens || 0) / totalEngTokens;
            const segLen = share * circ;
            const dashOffset = -acc;
            acc += segLen;
            const color = engPalette[idx % engPalette.length];
            return `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${color}" stroke-width="14" stroke-dasharray="${segLen.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${dashOffset.toFixed(2)}" transform="rotate(-90 60 60)" data-engine="${esc(name)}"></circle>`;
          }).join("")
        : "";

      const centerTop = totalTokens ? fmtC(totalTokens) : "0";
      const centerSub = cachePct != null
        ? dt("dash.rhythm.cacheRead", "cache ~{pct}%", { pct: cachePct })
        : dt("dash.rhythm.noCache", "no cache");

      const engLegendHtml = engList.length
        ? `<div class="eco-donut-legend">${engList.map(([name, E], idx) => {
            const color = engPalette[idx % engPalette.length];
            const pct = totalEngTokens ? Math.round(((E.tokens || 0) / totalEngTokens) * 100) : 0;
            return `<div class="eco-leg-row">
              <span class="eco-leg-name"><span class="dot" style="background:${color}"></span>${esc(name)}</span>
              <span class="eco-leg-val">${esc(fmtC(E.tokens || 0))} <span class="dim">${pct}%</span></span>
            </div>`;
          }).join("")}</div>`
        : `<div class="empty">${esc(dt("dash.rhythm.noSpend", "No token spend recorded"))}</div>`;

      const cyclesSub = ordered.length
        ? dt("dash.rhythm.cyclesSub", "last {n} of {total}", { n: ordered.length, total: totalCycles })
        : "";

      return `<div class="grid2 dash-l4-grid">
        <section class="panel dash-l4-panel" data-dash-layer="rhythm-cycles">
          <div class="dash-panel-head">
            <h3>${esc(dt("dash.rhythm.cyclesTitle", "Cycle rhythm \u00b7 journal"))}</h3>
            ${cyclesSub ? `<span class="dash-panel-hint">${esc(cyclesSub)}</span>` : ""}
          </div>
          ${cyclesBody}
        </section>
        <button type="button" class="panel dash-l4-panel dash-eco-btn" data-dash-tab="economy" data-dash-layer="rhythm-economy" title="${esc(dt("dash.rhythm.ecoHint", "Open Economy tab"))}">
          <div class="dash-panel-head">
            <span class="dash-btn-title">${esc(dt("dash.rhythm.ecoTitle", "Spend by engine"))}</span>
            <span class="dash-panel-hint">${esc(dt("dash.rhythm.ecoHint", "Open Economy tab"))}</span>
          </div>
          <div class="eco-donut-wrap">
            <svg viewBox="0 0 120 120" class="eco-donut-svg" role="img" aria-label="${esc(dt("dash.rhythm.ecoTitle", "Spend by engine"))}">
              <circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--card)" stroke-width="14"></circle>
              ${slicesSvg}
              <text x="60" y="56" text-anchor="middle" class="eco-donut-total">${esc(centerTop)}</text>
              <text x="60" y="72" text-anchor="middle" class="eco-donut-cache">${esc(centerSub)}</text>
            </svg>
            ${engLegendHtml}
          </div>
        </button>
      </div>`;
    }

    function dashWave2Html(data, stats, cards) {
      return `${dashLayer3ProjectMapHtml(data, stats, cards)}${dashLayer4RhythmHtml(data, stats)}${dashLayer5PrototypeHtml(data, stats, cards)}`;
    }

    // ---- Layer 5: prototype widgets (summary rings and histograms) ----
    // Every number below comes from data the poll/read_text payloads already
    // carry; the only lazily loaded pieces are graph summaries and the
    // production summary, fetched once the dashboard tab is actually shown.
    const DASH_PALETTE = ["#6366f1", "#4cc27e", "#f59e0b", "#38bdf8", "#a084e6", "#e5675a", "#7c879c", "#6e93f0"];
    function dashHBar(label, value, max, valText, color) {
      const w = max > 0 && value > 0 ? Math.max(2, Math.round((value / max) * 100)) : 0;
      return `<div class="hrow" title="${esc(label)}">
        <span class="hlbl">${esc(label)}</span>
        <span class="track"><span class="fill" style="width:${w}%;background:${color || "var(--accent)"}"></span></span>
        <span class="val">${esc(valText)}</span>
      </div>`;
    }
    function dashPanel(layer, title, hint, body) {
      return `<section class="panel dash-l5-panel" data-dash-layer="${esc(layer)}">
        <div class="dash-panel-head"><h3>${esc(title)}</h3>${hint ? `<span class="dash-panel-hint">${esc(hint)}</span>` : ""}</div>
        ${body}
      </section>`;
    }
    function dashEmpty(msg) { return `<div class="empty">${esc(msg)}</div>`; }

    function dashTokenTotalsNoteHtml(data, stats) {
      const prod = (typeof textCache !== "undefined" && textCache.production && textCache.production.summary) || null;
      const prodTok = prod && prod.totalTokens;
      const ecoTok = (stats && stats.eco && stats.eco.tokens) || 0;
      if (!prodTok || !ecoTok || prodTok === ecoTok) return "";
      return `<div class="sub">${esc(dt("eco.kpi.tokensTotalNote", "Production counts {prod} (trace dedup); economy counts spend lines", { prod: fmt(prodTok) }))}</div>`;
    }

    function dashUnknownDonutHtml(data, stats) {
      const eco = stats?.eco || {};
      const byEngine = eco.byEngine || {};
      const engList = Object.entries(byEngine)
        .filter(([, E]) => E && (E.tokens || 0) > 0)
        .sort((a, b) => ((b[1].tokens || 0) - (a[1].tokens || 0)));
      if (!engList.length) return dashEmpty(dt("dash.widget.noSpend", "No token spend recorded"));
      const totalEng = engList.reduce((s, [, E]) => s + (E.tokens || 0), 0);
      const unkAttempts = eco.unknown || 0;
      const unkShare = eco.attempts ? unkAttempts / eco.attempts : 0;
      const measuredPct = eco.attempts ? Math.round(((eco.attempts - unkAttempts) / eco.attempts) * 100) : null;
      const r = 44, circ = 2 * Math.PI * r;
      let acc = 0;
      const slices = engList.map(([name, E], i) => {
        const seg = ((E.tokens || 0) / totalEng) * circ * (1 - unkShare);
        const off = -acc;
        acc += seg;
        return `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${DASH_PALETTE[i % DASH_PALETTE.length]}" stroke-width="14" stroke-dasharray="${seg.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}" transform="rotate(-90 60 60)" data-engine="${esc(name)}"></circle>`;
      }).join("");
      const unkSeg = unkShare > 0
        ? `<circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--border)" stroke-width="14" stroke-dasharray="${(unkShare * circ).toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}" transform="rotate(-90 60 60)" data-engine="unknown" opacity="0.55"></circle>`
        : "";
      const legend = engList.map(([name, E], i) => {
        const pct = totalEng ? Math.round(((E.tokens || 0) / totalEng) * 100) : 0;
        return `<div class="eco-leg-row"><span class="eco-leg-name"><span class="dot" style="background:${DASH_PALETTE[i % DASH_PALETTE.length]}"></span>${esc(name)}</span><span class="eco-leg-val">${esc(fmtC(E.tokens || 0))} <span class="dim">${pct}%</span></span></div>`;
      }).join("");
      const unkLine = unkShare > 0
        ? `<div class="sub">${esc(dt("eco.l2.unknownSeg", "unknown (no number)"))}: ${fmt(unkAttempts)} \u00b7 ${esc(dt("eco.l2.measuredShare", "{pct}% measured", { pct: measuredPct }))}</div>`
        : "";
      return `<div class="eco-donut-wrap">
        <svg viewBox="0 0 120 120" class="eco-donut-svg" role="img" aria-label="${esc(dt("dash.widget.engines", "Spend by engine"))}">
          <circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--card)" stroke-width="14"></circle>
          ${slices}${unkSeg}
          <text x="60" y="56" text-anchor="middle" class="eco-donut-total">${esc(fmtC(eco.tokens || totalEng))}</text>
          <text x="60" y="72" text-anchor="middle" class="eco-donut-cache">${esc(measuredPct != null && measuredPct < 100 ? dt("eco.l2.measuredShare", "{pct}% measured", { pct: measuredPct }) : dt("dash.rhythm.noCache", "no cache"))}</text>
        </svg>
        <div>${legend}${unkLine}</div>
      </div>`;
    }

    function dashModelsHtml(data) {
      const rows = (data?.broker?.rows || data?.stats?.brokerRows || [])
        .filter((r) => (r.cards || 0) > 0 || (r.attempts || 0) > 0)
        .slice()
        .sort((a, b) => ((b.cards || 0) - (a.cards || 0)) || ((b.attempts || 0) - (a.attempts || 0)))
        .slice(0, 7);
      if (!rows.length) return dashEmpty(dt("dash.widget.noModels", "No models used in cards yet"));
      const max = Math.max(1, ...rows.map((r) => r.cards || 0));
      return rows.map((r, i) => dashHBar(r.model, r.cards || 0, max, `${fmt(r.cards || 0)} \u00b7 ${fmt(r.attempts || 0)}`, DASH_PALETTE[i % DASH_PALETTE.length])).join("");
    }

    function dashInterviewHtml(data) {
      const cat = data?.interviewCatalog || null;
      if (!cat || !cat.coverage) return dashEmpty(dt("dash.widget.noInterview", "No interview data"));
      const filled = cat.coverage.filled || 0, total = cat.coverage.total || 0;
      const pct = total ? Math.round((filled / total) * 100) : 0;
      const r = 40, circ = 2 * Math.PI * r;
      const seg = (pct / 100) * circ;
      const missing = (cat.categories || []).filter((c) => c.system && !c.filled).map((c) => dt("interview.cat." + c.id) === "interview.cat." + c.id ? c.id : dt("interview.cat." + c.id));
      return `<div class="eco-donut-wrap">
        <svg viewBox="0 0 104 104" class="eco-donut-svg" role="img" aria-label="${esc(dt("dash.widget.interview", "Interview coverage"))}">
          <circle cx="52" cy="52" r="${r}" fill="none" stroke="var(--card)" stroke-width="13"></circle>
          <circle cx="52" cy="52" r="${r}" fill="none" stroke="var(--st-done)" stroke-width="13" stroke-dasharray="${seg.toFixed(2)} ${circ.toFixed(2)}" transform="rotate(-90 52 52)"></circle>
          <text x="52" y="50" text-anchor="middle" class="eco-donut-total">${filled}/${total}</text>
          <text x="52" y="68" text-anchor="middle" class="eco-donut-cache">${pct}%</text>
        </svg>
        <div>
          <div class="sub">${fmt((cat.items || []).length)} ${esc(dt("dash.widget.interviewFiles", "files"))} \u00b7 ${cat.hasCustom ? esc(dt("dash.widget.hasCustom", "includes custom user files")) : esc(dt("dash.widget.noCustom", "no custom files"))}</div>
          ${missing.length ? `<div class="sub" style="color:var(--bad)">${esc(dt("dash.widget.missing", "Missing"))}: ${esc(missing.join(", "))}</div>` : ""}
        </div>
      </div>`;
    }

    function dashGraphsWidgetHtml(data) {
      const list = (typeof textCache !== "undefined" && Array.isArray(textCache.graphs)) ? textCache.graphs : null;
      if (activeTab === "dashboard" && !list && typeof ensureText === "function") ensureText("graphs");
      if (!list || !list.length) return dashEmpty(dt("common.loading", "Loading\u2026"));
      const rows = list.slice().sort((a, b) => (b.nodes || 0) - (a.nodes || 0));
      const max = Math.max(1, ...rows.map((g) => g.nodes || 0));
      return rows.map((g, i) => dashHBar(g.name, g.nodes || 0, max, `${fmt(g.nodes || 0)} \u00b7 ${fmt(g.edges || 0)}`, DASH_PALETTE[i % DASH_PALETTE.length])).join("");
    }

    function dashGoalsWidgetHtml(data, stats) {
      const goals = Array.isArray(data?.project?.goals) ? data.project.goals : (Array.isArray(stats?.goals) ? stats.goals : []);
      if (!goals.length) return dashEmpty(dt("dash.widget.noGoals", "No goals data"));
      const rows = goals.slice().filter((g) => (g.cards || 0) > 0).sort((a, b) => (b.pct || 0) - (a.pct || 0));
      if (!rows.length) return dashEmpty(dt("dash.widget.noGoalCards", "Goals have no cards yet"));
      return rows.map((g) => {
        const pct = g.pct != null ? g.pct : (g.cards ? Math.round((g.done / g.cards) * 100) : 0);
        const st = STATUS_BY_KEY && STATUS_BY_KEY[g.status] ? STATUS_BY_KEY[g.status].label : (g.status || "open");
        return dashHBar(g.code || g.label, pct, 100, `${fmt(g.done || 0)}/${fmt(g.cards || 0)} \u00b7 ${pct}% \u00b7 ${esc(st)}`, pct >= 80 ? "var(--st-done)" : (pct >= 35 ? "#38bdf8" : "var(--st-progress)"));
      }).join("");
    }

    function dashRolesWidgetHtml(data) {
      const forma = (typeof textCache !== "undefined" && textCache.forma) || null;
      if (!forma && activeTab === "dashboard" && typeof ensureText === "function") ensureText("forma");
      const engines = forma && Array.isArray(forma.engines) ? forma.engines : [];
      const catRows = engines.map((e) => ({ id: e.engine || e.dir, n: e.runRoleCount || 0 })).filter((x) => x.id);
      const usage = data?.roleUsage || null;
      if (!catRows.length && !usage) return dashEmpty(dt("common.loading", "Loading\u2026"));
      const catMax = Math.max(1, ...catRows.map((x) => x.n));
      const catHtml = catRows.length
        ? catRows.map((x, i) => dashHBar(x.id, x.n, catMax, String(x.n), DASH_PALETTE[i % DASH_PALETTE.length])).join("")
        : "";
      let useHtml = "";
      if (usage && usage.byRole) {
        const top = Object.entries(usage.byRole).sort((a, b) => b[1] - a[1]).slice(0, 6);
        const umax = Math.max(1, ...top.map(([, n]) => n));
        useHtml = top.map(([role, n], i) => dashHBar(role, n, umax, String(n), DASH_PALETTE[i % DASH_PALETTE.length])).join("");
        if (usage.prose && Object.keys(usage.prose).length) {
          const proseN = Object.values(usage.prose).reduce((s, n) => s + n, 0);
          useHtml += `<div class="sub">${esc(dt("dash.widget.rolesProse", "prose rows (not catalog addresses)"))}: ${fmt(proseN)}</div>`;
        }
      }
      return `<div class="grid2">
        <div><div class="sub">${esc(dt("dash.widget.rolesCatalog", "In catalog (run roles)"))}</div>${catHtml || dashEmpty(dt("dash.widget.noRoles", "No roles in catalog"))}</div>
        <div><div class="sub">${esc(dt("dash.widget.rolesUsed", "Used in cards (## Kit)"))}</div>${useHtml || dashEmpty(dt("dash.widget.noUsage", "No usage recorded"))}</div>
      </div>`;
    }

    function dashAttemptsWidgetHtml(cards) {
      const list = Array.isArray(cards) ? cards : [];
      if (!list.length) return dashEmpty(dt("dash.widget.noCards", "No cards"));
      const hist = {};
      for (const c of list) {
        const a = c.attempts || 0;
        const bucket = a >= 4 ? "4+" : String(a);
        hist[bucket] = (hist[bucket] || 0) + 1;
      }
      const order = ["0", "1", "2", "3", "4+"];
      const max = Math.max(1, ...order.map((k) => hist[k] || 0));
      return order.map((k, i) => dashHBar(dt("dash.widget.attemptsBucket", "{n} attempts", { n: k }), hist[k] || 0, max, String(hist[k] || 0), k === "4+" ? "var(--bad)" : DASH_PALETTE[i % DASH_PALETTE.length])).join("");
    }

    function dashProductionWidgetHtml(data, stats) {
      const prod = (typeof textCache !== "undefined" && textCache.production) || null;
      if (!prod && activeTab === "dashboard" && typeof ensureText === "function") ensureText("production");
      const s = prod && prod.summary ? prod.summary : null;
      if (!s) return dashEmpty(dt("common.loading", "Loading\u2026"));
      const byRoute = s.byRoute || {};
      const routes = Object.entries(byRoute).sort((a, b) => b[1] - a[1]).slice(0, 6);
      const rmax = Math.max(1, ...routes.map(([, n]) => n));
      const routeHtml = routes.map(([k, n], i) => dashHBar(k, n, rmax, String(n), DASH_PALETTE[i % DASH_PALETTE.length])).join("");
      const byNode = s.byNode || {};
      const nodeOrder = ["Intent", "Spec", "Kit", "Plumb", "Run", "Core", "Broker"];
      const nodes = nodeOrder.filter((n) => byNode[n] != null);
      const nmax = Math.max(1, ...nodes.map((n) => byNode[n] || 0));
      const nodeColor = { Intent: "var(--n-intent,#6e93f0)", Spec: "#38bdf8", Kit: "#f28e2b", Plumb: "var(--n-plumb,#e3a24e)", Run: "#4cc27e", Core: "#a084e6", Broker: "#e5675a" };
      const nodeHtml = nodes.map((n) => dashHBar(n, byNode[n] || 0, nmax, String(byNode[n] || 0), nodeColor[n] || "var(--accent)")).join("");
      const plumbPass = s.plumbPassed || 0, plumbTot = s.plumbReadings || 0;
      const plumbPct = plumbTot ? Math.round((plumbPass / plumbTot) * 100) : 0;
      return `<div class="grid2">
        <div>
          <div class="sub">${esc(dt("dash.widget.routes", "Cards by route"))}</div>${routeHtml}
          <div class="sub" style="margin-top:8px">${esc(dt("dash.widget.returns", "Returns"))}: ${fmt(s.totalReturns || 0)} \u00b7 ${esc(dt("dash.widget.chains", "Chains"))}: ${fmt(s.chainCount || 0)}</div>
        </div>
        <div>
          <div class="sub">${esc(dt("dash.widget.stepsByNode", "History steps by node"))}</div>${nodeHtml}
          <div class="sub" style="margin-top:8px">${esc(dt("dash.widget.plumb", "Plumb fit"))}: ${fmt(plumbPass)}/${fmt(plumbTot)} \u00b7 ${plumbPct}%</div>
        </div>
      </div>`;
    }

    function dashDocsWidgetHtml(data) {
      const books = Array.isArray(data?.docs?.books) ? data.docs.books : [];
      const arch = data?.archivist || null;
      if (!books.length && !arch) return dashEmpty(dt("dash.widget.noDocs", "No documentation data"));
      const bookRows = books.map((b) => {
        const total = b.pagesTotal != null ? b.pagesTotal : (b.pages ? Object.keys(b.pages).length : 0);
        const toc = b.tocPages != null ? b.tocPages : total;
        const miss = b.missingPages != null ? b.missingPages : 0;
        const unl = b.unlistedPages != null ? b.unlistedPages : (Array.isArray(b.unlisted) ? b.unlisted.length : 0);
        return `<div class="mat-row-x"><span>${esc(b.id)}</span><span class="sub">${fmt(toc)} ${esc(dt("dash.maturity.pages", "pages"))}${unl ? ` \u00b7 ${fmt(unl)} ${esc(dt("dash.widget.unlisted", "unlisted"))}` : ""}${miss ? ` \u00b7 ${fmt(miss)} ${esc(dt("dash.widget.missing", "Missing"))}` : ""}</span></div>`;
      }).join("");
      const archHtml = arch
        ? `<div class="sub" style="margin-top:8px">${esc(dt("dash.maturity.archivist", "Archivist"))}: ${esc(dt("dash.widget.queue", "queue"))} ${fmt(arch.queueLength != null ? arch.queueLength : (arch.pendingAcceptCount || 0))}${arch.declaredAcceptCount != null && arch.declaredAcceptCount !== arch.queueLength ? ` (${esc(dt("dash.widget.declared", "declared"))} ${fmt(arch.declaredAcceptCount)})` : ""} \u00b7 ${esc(dt("dash.widget.drafts", "drafts"))} ${fmt(arch.draftsCount || 0)}</div>`
        : "";
      return bookRows + archHtml;
    }

    function dashProjectWidgetHtml(data, stats) {
      const thr = stats?.thresholds || data?.project?.thresholds || {};
      const journal = data?.journal || {};
      const cyclesTotal = journal.total || (journal.cycles || []).length;
      const idx = data?.broker?.index || null;
      const cliN = idx && Array.isArray(idx.cli) ? idx.cli.length : 0;
      const envKeys = idx && idx.env && idx.env.keys ? Object.values(idx.env.keys).filter(Boolean).length : 0;
      const envTotal = idx && idx.env && idx.env.keys ? Object.keys(idx.env.keys).length : 0;
      const srcTotal = idx && idx.sources
        ? Object.values(idx.sources).reduce((s, v) => s + ((v && v.count) || 0), 0)
        : 0;
      const worked = (data?.broker?.rows || data?.stats?.brokerRows || []).filter((r) => (r.cards || 0) > 0).length;
      const row = (lbl, val) => `<div class="mat-row-x"><span>${esc(lbl)}</span><b>${esc(val)}</b></div>`;
      return [
        row(dt("dash.widget.thrAttempts", "Attempt threshold"), thr.attempts != null ? String(thr.attempts) : "\u2014"),
        row(dt("dash.widget.thrVolume", "Volume threshold"), thr.volume != null ? String(thr.volume) : "\u2014"),
        row(dt("dash.widget.cycles", "Cycles in journal"), `${fmt(cyclesTotal)}${journal.numberedByEpic ? ` \u00b7 ${esc(dt("dash.journal.numberedByEpic", "cycle numbers repeat per epic"))}` : ""}`),
        row(dt("dash.widget.modelsAvailable", "Model addresses available"), srcTotal ? fmt(srcTotal) : "\u2014"),
        row(dt("dash.widget.modelsWorked", "Models with real work"), worked ? fmt(worked) : "\u2014"),
        row(dt("dash.widget.keys", "Env keys present"), envTotal ? `${envKeys}/${envTotal}` : "\u2014"),
        row(dt("dash.widget.cli", "CLI tools seen"), cliN ? String(cliN) : "\u2014")
      ].join("");
    }

    function dashLayer5PrototypeHtml(data, stats, cards) {
      const notes = dashTokenTotalsNoteHtml(data, stats);
      return `<div class="dash-l5-wrap">
        <div class="grid2">
          ${dashPanel("engines-unknown", dt("dash.widgetEngines.title", "Engines & unknown"), dt("eco.kpi.tokens", "Total tokens"), dashUnknownDonutHtml(data, stats))}
          ${dashPanel("models", dt("dash.widgetModels.title", "Models in real work"), dt("dash.widget.modelsHint", "Cards by model (Broker)"), dashModelsHtml(data))}
        </div>
        <div class="grid2">
          ${dashPanel("interview", dt("dash.widgetInterview.title", "Interview coverage"), "", dashInterviewHtml(data))}
          ${dashPanel("graphs", dt("dash.widgetGraphs.title", "Graphs"), "", dashGraphsWidgetHtml(data))}
        </div>
        <div class="grid2">
          ${dashPanel("goals", dt("dash.widgetGoals.title", "Goals"), dt("dash.maturity.goalsDone", "done"), dashGoalsWidgetHtml(data, stats))}
          ${dashPanel("roles", dt("dash.widgetRoles.title", "Roles: catalog vs used"), "", dashRolesWidgetHtml(data))}
        </div>
        <div class="grid2">
          ${dashPanel("attempts", dt("dash.widgetAttempts.title", "Attempt depth"), "", dashAttemptsWidgetHtml(cards))}
          ${dashPanel("production", dt("dash.widgetProduction.title", "Production flow"), "", dashProductionWidgetHtml(data, stats))}
        </div>
        <div class="grid2">
          ${dashPanel("docs", dt("dash.widgetDocs.title", "Documentation"), "", dashDocsWidgetHtml(data))}
          ${dashPanel("project", dt("dash.widgetProject.title", "Project & models"), "", dashProjectWidgetHtml(data, stats))}
        </div>
        ${notes ? `<div class="dash-l5-note">${notes}</div>` : ""}
      </div>`;
    }

    function renderDashboard(data) {
      const el = document.getElementById("view-dashboard");
      const cards = data?.cards || [];
      const stats = statsFor(data, cards);
      lastStats = stats;
      const savedScroll = el.scrollTop;

      document.getElementById("dashTop").innerHTML = `
        ${dashLayer1KpiHtml(data, stats, cards)}
        ${dashSegbarWithLegendHtml(stats)}
        ${dashLayer2PipelineHtml(cards)}
        ${dashLayer2ActionCenterHtml(data, stats, cards)}
        <div id="dashWave2">${typeof dashWave2Html === "function" ? dashWave2Html(data, stats, cards) : ""}</div>
      `;
      el.scrollTop = savedScroll;
    }

    // ---- card modal ----
    function readinessPipsHtml(c) {
      const r = c.ready || {};
      const p = (ok, txt, title) => `<span class="pip ${ok}" title="${esc(title)}">${esc(txt)}</span>`;
      const out = [
        p(r.goal ? "ok" : "no", t("board.pip.goal"), t("board.pip.goalTip")),
        p(r.task ? "ok" : "no", t("board.pip.task"), t("board.pip.taskTip")),
        p((r.kit ? "ok" : (r.kitUnits || []).length ? "half" : "no") + " click kitp", t("board.pip.kit", { k: (r.kitUnits || []).length }), t("board.pip.kitTip", { units: (r.kitUnits || []).map((u) => t("board.unit." + u)).join(", ") || t("board.none") })),
        p(r.route ? "ok" : "no", t("board.pip.route"), t("board.pip.routeTip"))
      ];
      if (r.approval != null) out.push(p(r.approval ? "ok" : "no", t("board.pip.approval"), t("board.pip.approvalTip")));
      if (r.access != null) out.push(p(r.access === true ? "ok" : r.access === "unknown" ? "half" : "no", r.access === "unknown" ? t("board.pip.accessUnk") : t("board.pip.access"), r.access === "unknown" ? t("board.pip.accessUnkTip") : t("board.pip.accessTip")));
      if (r.budgetLeft != null) out.push(p(budgetOut(c) ? "no" : "ok", r.budgetLeft < 0 ? t("board.pip.attemptsOver", { n: -r.budgetLeft }) : t("board.pip.attempts", { n: r.budgetLeft }), r.budgetLeft < 0 ? t("board.pip.overTip", { n: -r.budgetLeft }) : t("board.pip.leftTip")));
      const deps = r.deps || [];
      const depsOpen = r.depsOpen || [];
      const dependents = boardDependents(lastData?.cards || []);
      if (deps.length) out.push(p((depsOpen.length ? "no" : "ok") + " click dep", t("board.pip.deps", { a: deps.length - depsOpen.length, b: deps.length }), (depsOpen.length ? t("board.pip.depsWait", { list: depsOpen.join(", ") }) : t("board.pip.depsOk")) + " \u2014 " + t("board.pip.schemeHint")));
      else if (dependents[c.code]) out.push(p("half click dep", t("board.pip.waiters", { n: dependents[c.code].length }), t("board.pip.waitersTip", { list: dependents[c.code].join(", ") }) + " \u2014 " + t("board.pip.schemeHint")));
      if (r.gate) out.push(p("ok", "check:", "\u041a\u0440\u0438\u0442\u0435\u0440\u0438\u0439 \u043d\u0435\u0441\u0451\u0442 \u043c\u0430\u0448\u0438\u043d\u043d\u044b\u0439 check:"));
      return `<div class="pips">${out.join("")}</div>`;
    }

    function spendEngineRowsHtml(s) {
      return Object.entries(s.byEngine || {}).map(([k, E]) => `<tr><th>${esc(t("board.sp.tokens", { e: k }))}</th><td>${fmt(E.tokens)} <small class="dim">${esc(t("board.sp.attempts", { n: E.lines }))}${E.unknown ? esc(t("board.sp.noNumber", { n: E.unknown })) : ""}</small></td></tr>
        <tr><th>${esc(t("board.sp.cache", { e: k }))}</th><td>${fmt(E.cache)}${E.mixed ? "" : ` (${E.tokens ? Math.round(E.cache / E.tokens * 100) : 0}%)`} \u2014 ${esc(t("board.sp.cacheNote"))}</td></tr>
        ${E.mixed ? `<tr><th>${esc(t("board.sp.warn", { e: k }))}</th><td class="miss">${esc(t("board.sp.mixed"))}</td></tr>`
          : `<tr><th>${esc(t("board.sp.work", { e: k }))}</th><td>${fmt(Math.max(0, E.tokens - E.cache))}</td></tr>`}`).join("");
    }

    function spendBlockHtml(c) {
      const s = c.spend;
      if (!s || !s.lines) return `<p class="dim">\u0421\u0442\u0440\u043e\u043a \u0440\u0430\u0441\u0445\u043e\u0434\u0430 \u043d\u0435\u0442</p>`;
      const rows = [
        `<tr><th>${esc(t("board.sp.recorded"))}</th><td>${s.lines}${s.unknown ? esc(t("board.sp.ofUnnumbered", { n: s.unknown })) : ""}</td></tr>`,
        spendEngineRowsHtml(s),
        Object.keys(s.byEngine || {}).length > 1 ? `<tr><th>${esc(t("board.sp.engines"))}</th><td class="dim">${esc(t("board.sp.enginesNote"))}</td></tr>` : "",
        s.unknown ? `<tr><th>${esc(t("board.sp.unnumbered"))}</th><td class="miss">${esc(t("board.sp.unnumberedNote", { n: s.unknown }))}</td></tr>` : "",
        `<tr><th>${esc(t("board.sp.time"))}</th><td>${fmtSec(s.sec)}</td></tr>`
      ];
      return `<table class="kitt">${rows.join("")}</table>`;
    }

    function bdRouteHtml(c) {
      const R = boardRoutes()[c.route];
      if (!R) return `<p class="miss">${esc(t("board.routeNone"))}</p>`;
      const now = bdStageNow(c);
      const exact = !!bdStageLine(c);
      const idx = R[1].findIndex((s) => s[0] === now);
      const all = now === "closed";
      const dateOf = (k) => (c.routeDates && c.routeDates[k]) || "";
      const steps = R[1].map((s, i) => `${i ? '<span class="route-arrow">\u2192</span>' : ""}<div class="route-step ${all || i < idx ? "done" : i === idx ? "now" : ""}">${(all || i < idx) ? "\u2713 " : ""}${i === idx && !all ? `<span class="here">${esc(t("board.here"))}</span>` : ""}${esc(s[1])}<small>${esc(s[2])}${dateOf(s[0]) ? " \u00b7 " + esc(dateOf(s[0])) : ""}</small></div>`).join("");
      return `<div class="route-steps">${steps}</div>
        <p class="dim" style="font-size:12px">${esc(bdLbl(c.route))} <small>(${esc(c.route)})</small> \u2014 ${esc(R[0])}. ${esc(t("board.now"))} <b>${esc(t("board.stage." + now))}</b> ${exact ? `<small>${esc(t("board.nowRecorded"))}</small>` : `<small class="miss">${esc(t("board.nowGuess", { s: STATUS_BY_KEY[c.status]?.label || c.status }))}</small>`}</p>`;
    }
    function bdCardRow(x) {
      return `<li><a href="#" data-open="${esc(x.code)}" title="${esc(x.code)}">${esc(bdCl(x.code))}</a> ${esc(x.title)} <small>\u00b7 ${esc(STATUS_BY_KEY[x.status]?.label || x.status)} \u00b7 ${esc(x.assignee ?? t("board.closed"))}</small></li>`;
    }
    function bdCardLinksHtml(c) {
      const links = c.links || {};
      const byCode = boardByCode();
      const dependents = boardDependents(lastData?.cards || []);
      return [
        (links.mentions && links.mentions.length) ? `<dt>${esc(t("board.mentions"))}</dt><dd><ul class="rel card-link-row">${links.mentions.map((m) => byCode[m] ? bdCardRow(byCode[m]) : `<li>${esc(m)}</li>`).join("")}</ul></dd>` : "",
        dependents[c.code] ? `<dt>${esc(t("board.waiters"))}</dt><dd>${dependents[c.code].map((x) => `<a href="#" data-open="${esc(x)}">${esc(x)}</a>`).join(", ")}</dd>` : "",
        (links.adrs && links.adrs.length) ? `<dt>ADR</dt><dd>${links.adrs.map(esc).join(", ")}</dd>` : "",
        (links.commits && links.commits.length) ? `<dt>${esc(t("board.commits", { n: links.commits.length }))}</dt><dd><ul class="rel card-link-row">${links.commits.map(([h, d, s]) => `<li><code>${esc(h)}</code> ${esc(d)} <small>${esc(s)}</small></li>`).join("")}</ul></dd>` : "",
        (links.materials && links.materials.length) ? `<dt>${esc(t("board.materials", { code: c.code }))}</dt><dd>${links.materials.map(esc).join(", ")}</dd>` : ""
      ].join("");
    }
    function bdDepLevels(code) {
      const byCode = boardByCode();
      const dependents = boardDependents(lastData?.cards || []);
      const level = { [code]: 0 };
      const edges = [];
      const walk = (cur, dir, seen) => {
        const next = dir < 0 ? (byCode[cur]?.ready?.deps || []) : (dependents[cur] || []);
        next.forEach((n) => {
          edges.push(dir < 0 ? [n, cur] : [cur, n]);
          if (seen.has(n)) return;
          seen.add(n);
          level[n] = dir < 0 ? Math.min(level[n] ?? 0, level[cur] - 1) : Math.max(level[n] ?? 0, level[cur] + 1);
          walk(n, dir, seen);
        });
      };
      walk(code, -1, new Set([code]));
      walk(code, 1, new Set([code]));
      return { level, uniq: [...new Map(edges.map((e) => [e.join(">"), e])).values()] };
    }
    function bdDepLayout(level) {
      const cols = {};
      Object.entries(level).forEach(([k, l]) => { (cols[l] ||= []).push(k); });
      const lv = Object.keys(cols).map(Number).sort((a, b) => a - b);
      const W = 190, H = 58, GX = 60, GY = 14, pos = {};
      const maxRows = Math.max(...lv.map((l) => cols[l].length));
      lv.forEach((l, i) => cols[l].sort().forEach((k, j) => {
        const off = (maxRows - cols[l].length) * (H + GY) / 2;
        pos[k] = { x: 10 + i * (W + GX), y: 10 + off + j * (H + GY) };
      }));
      return { pos, W, H, w: 20 + lv.length * W + (lv.length - 1) * GX, h: 20 + maxRows * H + (maxRows - 1) * GY };
    }
    function bdDepGraphHtml(code) {
      const byCode = boardByCode();
      const { level, uniq } = bdDepLevels(code);
      const g = bdDepLayout(level);
      const { pos, W, H } = g;
      const lines = uniq.map(([a, b]) => {
        const A = pos[a], P = pos[b];
        if (!A || !P) return "";
        const x1 = A.x + W, y1 = A.y + H / 2, x2 = P.x, y2 = P.y + H / 2, mx = (x1 + x2) / 2;
        const done = byCode[a]?.status === "done";
        return `<path d="M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2 - 6},${y2}" fill="none" stroke="${done ? "var(--st-done)" : "var(--muted)"}" stroke-width="1.6" ${done ? "" : 'stroke-dasharray="4 3"'} marker-end="url(#arr)"/>`;
      }).join("");
      const nodes = Object.keys(pos).map((k) => {
        const c = byCode[k], P = pos[k], me = k === code;
        const title = c ? c.title : t("board.cardNotFound");
        const short = title.length > 48 ? title.slice(0, 46) + "\u2026" : title;
        return `<g class="gnode" data-code="${esc(k)}" transform="translate(${P.x},${P.y})">
          <rect width="${W}" height="${H}" rx="8" fill="var(--surface)" stroke="${me ? "var(--accent)" : "var(--border)"}" stroke-width="${me ? 2 : 1}"/>
          <rect width="4" height="${H}" rx="2" fill="${c ? (STATUS_BY_KEY[c.status]?.color || "var(--border)") : "var(--bad)"}"/>
          <text x="12" y="17" font-size="11" font-family="ui-monospace,monospace" fill="var(--muted)">${esc(k)} \u00b7 ${esc(c?.status || "?")}</text>
          <foreignObject x="10" y="21" width="${W - 16}" height="${H - 24}"><div xmlns="http://www.w3.org/1999/xhtml" style="font-size:11.5px;line-height:1.25;color:var(--text)">${esc(short)}</div></foreignObject>
        </g>`;
      }).join("");
      return `<svg viewBox="0 0 ${g.w} ${g.h}" width="${g.w}" style="max-width:100%;height:auto;display:block">
        <defs><marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--muted)"/></marker></defs>${lines}${nodes}</svg>`;
    }
    function modalViewHtml(c) {
      const byCode = boardByCode();
      const dependentsAll = boardDependents(lastData?.cards || []);
      const v = modalView;
      if (!v) return modalHtml(c);
      if (v.kind === "deps") {
        const code = v.code || c.code;
        const cur = byCode[code];
        if (!cur) return modalHtml(c);
        const deps = (cur.ready?.deps || []);
        const related = [...new Set([...deps, ...(dependentsAll[code] || [])])];
        const row = (k) => {
          const x = byCode[k];
          if (!x) return `<li>${esc(k)} \u2014 ${esc(t("board.notOnBoard"))}</li>`;
          const role = t(deps.includes(k) ? "board.waitingForIt" : "board.waitsForUs");
          return `<li><a href="#" data-open="${esc(k)}">${esc(k)}</a> \u00b7 <b>${esc(x.status)}</b> \u00b7 ${esc(role)} \u2014 ${esc(x.title)}<br><small>${esc((x.delivers || "").slice(0, 180))}</small></li>`;
        };
        return `<div class="code">${esc(t("board.dlg.deps"))} \u00b7 ${esc(bdCl(code))}</div><h2>${esc(cur.title)}</h2>
          <p class="dim" style="font-size:12px">${esc(t("board.depsMeta"))}</p>
          <div style="overflow-x:auto">${bdDepGraphHtml(code)}</div><ul class="dep-list">${related.map(row).join("")}</ul>`;
      }
      if (v.kind === "kit") {
        const skills = boardExtras().skills || {};
        const skillText = (c.kitParts?.skill || "");
        const kitSkills = Object.keys(skills).filter((n) => new RegExp("(^|[^\\w-])" + n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "([^\\w-]|$)").test(skillText));
        const rows = KIT_UNITS.map((u) => {
          const val = (c.kitParts || {})[u];
          let extra = "";
          if (u === "skill" && kitSkills.length) extra = '<ul class="dep-list">' + kitSkills.map((sk) => `<li><b>${esc(sk)}</b> \u2014 <small>${esc(skills[sk] || "")}</small></li>`).join("") + "</ul>";
          return `<tr><th>${esc(t("board.unit." + u))}<br><small>${esc(t("board.unit." + u + ".hint"))}</small></th><td>${val ? esc(val) : `<span class="miss">${esc(t("board.notSet"))}</span>`}${extra}</td></tr>`;
        }).join("");
        return `<div class="code">${esc(t("board.dlg.kit"))} \u00b7 ${esc(bdCl(c.code))}</div><h2>${esc(c.title)}</h2>
          <p class="dim" style="font-size:12px">${esc(t("board.kitMeta"))}</p>
          <table class="kitt">${rows}</table>
          ${c.kit && !(c.kitParts && Object.keys(c.kitParts).length) ? `<div class="md" style="margin-top:6px">${mdToHtml(c.kit)}</div>` : ""}`;
      }
      if (v.kind === "spend") {
        const s = c.spend || {};
        const lines = (c.historySpend || []).map((l) => `<li><small>${esc(l)}</small></li>`).join("");
        return `<div class="code">${esc(t("board.dlg.spend"))} \u00b7 ${esc(bdCl(c.code))}</div><h2>${esc(c.title)}</h2>
          <table class="kitt"><tr><th>${esc(t("board.sp.recorded"))}</th><td>${s.lines || 0}${s.unknown ? esc(t("board.sp.ofUnnumbered", { n: s.unknown })) : ""}</td></tr>
          ${spendEngineRowsHtml(s)}
          ${Object.keys(s.byEngine || {}).length > 1 ? `<tr><th>${esc(t("board.sp.engines"))}</th><td class="dim">${esc(t("board.sp.enginesNote"))}</td></tr>` : ""}
          ${s.unknown ? `<tr><th>${esc(t("board.sp.unnumbered"))}</th><td class="miss">${esc(t("board.sp.unnumberedNote", { n: s.unknown }))}</td></tr>` : ""}
          <tr><th>${esc(t("board.sp.time"))}</th><td>${fmtSec(s.sec)}</td></tr></table><ul class="dep-list">${lines}</ul>`;
      }
      if (v.kind === "route") {
        const w = bdWaiting(c);
        const why = c.routeLines || [];
        const over = (c.labels || []).filter((l) => /^over-\d$/.test(l));
        const whys = bdWhyCodes(c);
        return `<div class="code">${esc(t("board.dlg.route"))} \u00b7 ${esc(bdCl(c.code))}</div><h2>${esc(c.title)}</h2>${bdRouteHtml(c)}
          ${w ? `<div class="wait ${w[0]}">\u23f3 ${esc(w[1])}</div>` : ""}
          <dl class="kv">${over.length ? `<dt>${esc(t("board.overlays"))}</dt>` : ""}${over.length ? `<dd>${over.map(esc).join(", ")}</dd>` : ""}
          <dt>${esc(t("board.whyCode"))}</dt><dd>${whys.length ? whys.map(([r, k]) => `${esc(bdLbl(r.split(" ")[0]))}${r.includes("\u2192") ? " \u2192 " + esc(bdLbl(r.split("\u2192")[1].trim())) : ""}: <b>${esc(t("board.why." + k))}</b> <small>(${esc(k)})</small>`).join("<br>") : `<span class="miss">${esc(t("board.noWhy"))}</span>`}</dd>
          <dt>${esc(t("board.routeLines"))}</dt><dd>${why.length ? '<ul class="dep-list">' + why.map((l) => `<li><small>${esc(l)}</small></li>`).join("") + "</ul>" : `<span class="miss">${esc(t("board.whyMissing"))}</span>`}</dd></dl>`;
      }
      if (v.kind === "goal") {
        const g = v.goal || "";
        const gi = (boardExtras().goalInfo || {})[g] || {};
        const list = (lastData?.cards || []).filter((x) => (x.goal || "\u2014") === (g || "\u2014"));
        const n = STATUSES.map((s) => `${s.label} ${list.filter((x) => x.status === s.key).length}`).join(" \u00b7 ");
        return `<div class="code">${esc(t("board.dlg.goal"))} \u00b7 ${esc(g || t("board.noGoal"))}</div><h2>${esc(g ? bdGoalName(g) : t("board.noGoalCards"))}</h2>
          <dl class="kv"><dt>${esc(t("board.image"))}</dt><dd>${gi.image ? esc(gi.image) : "\u2014"}${gi.draft ? ` <span class="miss">${esc(t("board.draft"))}</span>` : ""}</dd>
          <dt>${esc(t("board.closer"))}</dt><dd>${esc(gi.closer || "\u2014")}</dd><dt>${esc(t("board.cardsN", { n: list.length }))}</dt><dd>${esc(n)}</dd></dl>
          <ul class="dep-list">${list.filter((x) => x.status !== "done").map(bdCardRow).join("") || `<li>${esc(t("board.noOpen"))}</li>`}</ul>`;
      }
      if (v.kind === "epic") {
        const e = v.epic || "";
        const list = (lastData?.cards || []).filter((x) => x.epic === e);
        const vol = boardThresholds().volume;
        const mix = (() => { const m = {}; list.forEach((x) => { const r = x.route || "\u2014"; m[r] = (m[r] || 0) + 1; }); return Object.keys(m).sort().map((r) => `${esc(r)} \u00d7 ${m[r]}`).join(" \u00b7 ") || "\u2014"; })();
        return `<div class="code">${esc(t("board.dlg.epic"))}</div><h2>${esc(e)}</h2>
          <dl class="kv"><dt>${esc(t("board.cycle"))}</dt><dd>${t("board.cycleText", { acc: bdAccepted(e), of: vol ? t("board.cycleOf", { v: vol }) : "", closed: list.filter((x) => x.status === "done" && x.assignee == null).length }).replace(/<\/?b>/g, "")}</dd>
          <dt>${esc(t("board.epicRoute"))}</dt><dd>${mix}</dd>
          <dt>${esc(t("board.byStatus"))}</dt><dd>${esc(STATUSES.map((s) => `${s.label} ${list.filter((x) => x.status === s.key).length}`).join(" \u00b7 "))}</dd></dl>
          <ul class="dep-list">${list.filter((x) => x.status !== "done").map(bdCardRow).join("") || `<li>${esc(t("board.noOpen"))}</li>`}</ul>`;
      }
      return modalHtml(c);
    }

    function modalHtml(c) {
      const st = STATUS_BY_KEY[c.status] || STATUSES[0];
      const prioClass = `prio-${PRIO_META.some((p) => p.key === c.priority) ? c.priority : "medium"}`;
      const badges = [
        `<span class="prio ${prioClass}">${esc(c.priority)}</span>`,
        `<span class="pill" style="background:${st.color}">${st.label}</span>`,
        c.kind ? `<span class="tag">${esc(c.kind)}</span>` : "",
        c.epic ? `<span class="tag click epict" data-epic-link="${esc(c.epic)}" title="${esc(c.epic)}">${esc(c.epic)}</span>` : "",
        c.goal ? `<span class="tag goal click goalt" data-goal-link="${esc(c.goal)}" title="${esc(c.goal)}">${esc(c.goal)}</span>` : "",
        c.route ? `<span class="tag route click routet" data-route-link="${esc(c.code)}" title="${esc(c.route)}">${esc(bdLbl(c.route))}</span>` : "",
        ...(c.labels || []).filter((l) => l !== c.goal && l !== c.route).map((l) => `<span class="tag">${esc(bdLbl(l))}</span>`)
      ].filter(Boolean);
      const r = c.ready || {};
      const loaded = !!c._detail;
      const vol = boardThresholds().attempts;
      const budgetText = `${esc(t("board.att.text", { b: esc(c.budget || ""), n: c.attempts }))}${r.budgetLeft == null ? "" : r.budgetLeft < 0 ? t("board.att.over", { n: -r.budgetLeft }) : t("board.att.left", { n: r.budgetLeft })}${vol ? esc(t("board.att.cap", { n: vol })) : ""}`;
      const w = bdWaiting(c);
      const kitRows = loaded
        ? KIT_UNITS.map((u) => {
            const v = (c.kitParts || {})[u];
            return `<tr><th>${esc(t("board.unit." + u))}<br><small>${esc(t("board.unit." + u + ".hint"))}</small></th><td>${v ? esc(v) : `<span class="miss">${esc(t("board.notSet"))}</span>`}</td></tr>`;
          }).join("")
        : `<tr><td colspan="2" class="dim">\u041f\u043e\u043b\u043d\u0430\u044f \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 \u0437\u0430\u0433\u0440\u0443\u0436\u0430\u0435\u0442\u0441\u044f\u2026</td></tr>`;
      const hist = loaded
        ? (c.history && c.history.length
          ? `<ul class="hist">${c.history.map((l) => {
              const node = (l.match(/^`(\w+)`,/) || [])[1] || "";
              return `<li style="--c:${NODE_COLORS[node] || "var(--border)"}">${esc(l)}</li>`;
            }).join("")}</ul>`
          : c.lastEvent
            ? `<ul class="hist"><li>${esc(c.lastEvent)}</li></ul>`
            : `<p class="dim">\u0418\u0441\u0442\u043e\u0440\u0438\u044f \u043f\u0443\u0441\u0442\u0430</p>`)
        : `<p class="loading">\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430 \u0438\u0441\u0442\u043e\u0440\u0438\u0438\u2026</p>`;
      const dates = [
        c.created ? `\u0441\u043e\u0437\u0434\u0430\u043d\u0430 ${esc(String(c.created).slice(0, 16).replace("T", " "))}` : "",
        c.modified ? `\u0438\u0437\u043c\u0435\u043d\u0435\u043d\u0430 ${esc(String(c.modified).slice(0, 16).replace("T", " "))}` : "",
        c.completedAt ? `\u0438\u0437\u043c\u0435\u043d\u0435\u043d\u0430 ${esc(String(c.completedAt).slice(0, 16).replace("T", " "))}` : ""
      ].filter(Boolean).join(" \u00b7 ");
      return `
        <h2>${esc(c.title)}</h2>
        <div class="tags" style="margin-bottom:8px">${badges.join("")}</div>
        ${w ? `<div class="wait ${w[0]}" style="margin-bottom:8px">\u23f3 ${esc(w[1])}</div>` : ""}
        ${c.done ? "" : readinessPipsHtml(c)}
        <dl><dt>${esc(t("board.dlg.route"))}</dt><dd>${bdRouteHtml(c)}</dd></dl>
        <h4>\u041f\u044f\u0442\u044c \u043f\u043e\u043b\u0435\u0439</h4>
        <dl class="kv">
          <dt>${esc(t("board.kind"))}</dt><dd>${esc(c.kind || "")}</dd>
          <dt>${esc(t("board.delivers"))}</dt><dd>${esc(c.delivers) || (loaded ? "\u2014" : "\u2026")}</dd>
          <dt>${esc(t("board.criterion"))}</dt><dd>${esc(c.criterion) || (loaded ? "\u2014" : "\u2026")}</dd>
          <dt>${esc(t("board.attempts"))}</dt><dd>${budgetText}</dd>
          <dt>${esc(t("board.next"))}</dt><dd>${esc(c.next) || (loaded ? "\u2014" : "\u2026")}</dd>
        </dl>
        <dl><dt>${esc(t("board.glm"))}</dt><dd><a href="#" data-goal-link="${esc(c.goal || "")}">${esc(bdGoalName(c.goal))}</a> \u00b7 <a href="#" data-epic-link="${esc(c.epic)}">${esc(c.epic)}</a> \u00b7 ${(c.labels || []).map(esc).join(", ")}</dd>
        ${bdCardLinksHtml(c)}</dl>
        <h4>${esc(t("board.dlg.kit"))}</h4>
        <table class="kitt">${kitRows}</table>
        ${c.kit && !(c.kitParts && Object.keys(c.kitParts).length) ? `<div class="md" style="margin-top:6px">${mdToHtml(c.kit)}</div>` : ""}
        <h4>${esc(t("board.dlg.spend"))}</h4>
        ${spendBlockHtml(c)}
        ${c.returns ? `<p style="font-size:12px;margin-top:6px">\u0412\u043e\u0437\u0432\u0440\u0430\u0442\u044b \u043d\u0430 \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0435: ${c.returns}${c.routeLengthened ? ` \u00b7 \u0443\u0434\u043b\u0438\u043d\u0435\u043d\u0438\u044f \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u0430: ${c.routeLengthened}` : ""}</p>` : ""}
        <h4>${esc(t("board.history", { n: c.history ? c.history.length : 0 }))}</h4>
        ${hist}
        ${c.result ? `<h4>\u0420\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442</h4><div class="md">${mdToHtml(c.result)}</div>` : ""}        ${dates ? `<p class="dim" style="font-size:11px;margin-top:12px">${dates}${c.done ? " \u00b7 \u0444\u0430\u0439\u043b \u0432 done/" : ""}</p>` : ""}
      `;
    }

    function renderModal(resetScroll) {
      if (!openCode && !modalView) return;
      const code = modalView?.code || openCode;
      const base = (lastData?.cards || []).find((x) => x.code === code);
      const full = code ? details.get(code) : null;
      const c = base ? (full ? { ...base, ...full, _detail: true } : base) : null;
      if (!c && !modalView) { closeModal(); return; }
      const body = document.getElementById("modalBody");
      const saved = resetScroll ? 0 : body.scrollTop;
      const st = STATUS_BY_KEY[c?.status] || STATUSES[0];
      document.getElementById("modalCode").textContent = `${c?.code || ""} \u00b7 ${st.label} \u00b7 ${assigneeLabel(c?.assignee)}`;
      body.innerHTML = c ? modalViewHtml(c) : "";
      body.scrollTop = saved;
    }

    function mergeDetail(card) {
      if (!card || !card.code) return;
      details.set(card.code, card);
      const base = (lastData?.cards || []).find((x) => x.code === card.code);
      if (base) Object.assign(base, card, { _detail: true });
      if (openCode === card.code || modalView?.code === card.code) renderModal(false);
    }

    function ensureDetail(code) {
      if (!code || details.has(code)) return;
      postRpc("tools/call", { name: "card_detail", arguments: { workspace: boundWorkspace || "", code } });
    }

    function openCardView(code, view) {
      openCode = code || openCode;
      modalView = view || null;
      renderModal(true);
      if (openCode) {
        document.getElementById("modalOverlay").hidden = false;
        ensureDetail(openCode);
      }
    }
    function openCard(code) {
      openCardView(code, null);
    }

    function closeModal() {
      openCode = null;
      modalView = null;
      openRoleKey = null;
      openPresetKey = null;
      document.getElementById("modalOverlay").hidden = true;
    }

// ---- views-texts.js ----
    // ---- interview / docs (texts are loaded on demand: the poll payload stays lean) ----
    function ensureText(kind) {
      if (textRequested[kind]) return;
      textRequested[kind] = true;
      postRpc("tools/call", { name: "read_text", arguments: { workspace: boundWorkspace || "", kind } });
    }

    // Production list payload is trace-free; the selected card's routeTrace
    // is loaded on demand so the passport/track can render it.
    function ensureProductionDetail(code) {
      if (!code) return;
      if (textCache.productionDetail.has(code) || textRequested.productionDetail.has(code)) return;
      textRequested.productionDetail.add(code);
      postRpc("tools/call", { name: "read_text", arguments: { workspace: boundWorkspace || "", kind: "production_card", code } });
    }

    // Forma list payload carries engine stubs only; full engine detail and
    // the law are loaded on demand when the user opens them.
    function ensureFormaEngine(engineId) {
      if (!engineId) return;
      if (textCache.formaEngines.has(engineId) || textRequested.formaEngines.has(engineId)) return;
      textRequested.formaEngines.add(engineId);
      postRpc("tools/call", { name: "read_text", arguments: { workspace: boundWorkspace || "", kind: "forma_engine", engine: engineId } });
    }

    function ensureFormaLaw() {
      if (textCache.formaLaw || textRequested.formaLaw) return;
      textRequested.formaLaw = true;
      postRpc("tools/call", { name: "read_text", arguments: { workspace: boundWorkspace || "", kind: "forma_law" } });
    }

    function ensureInterviewPage(pageRel) {
      if (!pageRel) return;
      if (textCache.interviewPages.has(pageRel) || textRequested.interviewPages.has(pageRel)) return;
      textRequested.interviewPages.add(pageRel);
      postRpc("tools/call", { name: "read_text", arguments: { workspace: boundWorkspace || "", kind: "interview", page: pageRel } });
    }

    function ensureInterviewCover(coverRel) {
      if (!coverRel) return;
      if (textCache.interviewCovers.has(coverRel) || textRequested.interviewCovers.has(coverRel)) return;
      textRequested.interviewCovers.add(coverRel);
      postRpc("tools/call", { name: "read_text", arguments: { workspace: boundWorkspace || "", kind: "interview", cover: coverRel } });
    }

    function ivCategoryTitle(cat) {
      if (!cat) return "";
      if (cat.title && typeof cat.title === "object") {
        return docsTitleText(cat.title, currentLang) || cat.id || "";
      }
      return cat.title ? String(cat.title) : String(cat.id || "");
    }

    function ivHashStr(s) {
      let h = 2166136261;
      const str = String(s || "");
      for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return h >>> 0;
    }

    const IV_PALETTES = {
      brief: ["#4f46e5", "#818cf8", "#17153b", "#312e81"],
      "core-interview": ["#d97706", "#fbbf24", "#261a0a", "#78350f"],
      vision: ["#059669", "#34d399", "#08241d", "#065f46"],
      product: ["#0284c7", "#38bdf8", "#0a2135", "#075985"],
      references: ["#db2777", "#f472b6", "#291020", "#831843"]
    };
    const IV_CUSTOM_PALETTES = [
      ["#7c3aed", "#a78bfa", "#1e1338", "#4c1d95"],
      ["#0d9488", "#2dd4bf", "#092524", "#115e59"],
      ["#ea580c", "#fb923c", "#2a1408", "#7c2d12"],
      ["#2563eb", "#60a5fa", "#0d1b38", "#1e40af"],
      ["#16a34a", "#4ade80", "#092414", "#166534"]
    ];

    function ivCoverSvg(item, idx) {
      const h = ivHashStr((item.rel || "") + "|" + (item.title || "") + "|" + idx);
      const pal = IV_PALETTES[item.category] || IV_CUSTOM_PALETTES[ivHashStr(item.category) % IV_CUSTOM_PALETTES.length];
      const [c1, c2, bg1, bg2] = pal;
      const gid = `ivg-${idx}-${h.toString(36)}`;
      const cx = 64 + (h % 192);
      const cy = 44 + ((h >>> 8) % 92);
      const r1 = 34 + ((h >>> 12) % 30);
      const r2 = r1 + 24;
      const bars = [];
      for (let b = 0; b < 7; b++) {
        const bh = 18 + (((h >>> (b * 3)) & 7) * 9);
        const bx = 26 + b * 14;
        const by = 148 - bh;
        bars.push(`<rect x="${bx}" y="${by}" width="7" height="${bh}" rx="3.5" fill="${b % 2 === 0 ? c2 : c1}" opacity="${b % 2 === 0 ? "0.45" : "0.75"}"/>`);
      }
      return `<svg class="iv-cover-svg" viewBox="0 0 320 180" aria-hidden="true">
        <defs>
          <linearGradient id="${gid}-bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${bg1}"/>
            <stop offset="100%" stop-color="${bg2}"/>
          </linearGradient>
          <radialGradient id="${gid}-gl" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="${c2}" stop-opacity="0.38"/>
            <stop offset="100%" stop-color="${c1}" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="320" height="180" fill="url(#${gid}-bg)"/>
        <circle cx="${cx}" cy="${cy}" r="88" fill="url(#${gid}-gl)"/>
        <path d="M0 144 Q 90 ${96 + (h % 36)} 180 132 T 320 112 L 320 180 L 0 180 Z" fill="${c1}" opacity="0.16"/>
        <circle cx="${240 + (h % 36)}" cy="${52 + ((h >>> 4) % 24)}" r="${r1}" fill="none" stroke="${c2}" stroke-opacity="0.32" stroke-width="1.5"/>
        <circle cx="${240 + (h % 36)}" cy="${52 + ((h >>> 4) % 24)}" r="${r2}" fill="none" stroke="${c1}" stroke-opacity="0.22" stroke-width="1" stroke-dasharray="4 4"/>
        ${bars.join("")}
      </svg>`;
    }

    function ivThumbHtml(item, catObj, idx) {
      const catLabel = ivCategoryTitle(catObj) || item.category || "";
      const sectionsCount = Array.isArray(item.outline) ? item.outline.length : 0;
      const durText = t("interview.durationSections", { min: item.readMin || 1, sec: sectionsCount });
      const statusText = item.isAnchor ? t("interview.statusAnchor") : t("interview.statusDraft");
      let mediaHtml = "";
      if (item.hasCover && item.coverRel) {
        const cachedCover = textCache.interviewCovers.get(item.coverRel);
        if (cachedCover && cachedCover.dataUrl) {
          mediaHtml = `<img class="iv-cover-img" src="${esc(cachedCover.dataUrl)}" alt="${esc(item.title || item.rel)}" />`;
        } else {
          if (activeTab === "interview") ensureInterviewCover(item.coverRel);
          mediaHtml = ivCoverSvg(item, idx);
        }
      } else {
        mediaHtml = ivCoverSvg(item, idx);
      }
      return `
        <div class="iv-thumb">
          ${mediaHtml}
          <span class="iv-cat-badge">${esc(catLabel)}</span>
          <span class="iv-status-badge ${item.isAnchor ? "is-anchor" : "is-draft"}">${esc(statusText)}</span>
          <span class="iv-dur-badge">${esc(durText)}</span>
        </div>
      `;
    }

    function ivOutputsHtml(outputs, limit = 3) {
      const list = Array.isArray(outputs) ? outputs.filter(Boolean) : [];
      if (!list.length) return "";
      const shown = list.slice(0, limit).map((o) => {
        const parts = String(o).split("/");
        const short = parts.length > 2 ? parts.slice(-2).join("/") : o;
        return `<span class="iv-out-badge" title="${esc(o)}">${esc(short)}</span>`;
      });
      if (list.length > limit) {
        shown.push(`<span class="iv-out-badge iv-out-more">+${list.length - limit}</span>`);
      }
      return `<div class="iv-outputs">${shown.join("")}</div>`;
    }

    function renderLegacyInterview(el, files) {
      const savedScroll = el.scrollTop;
      const warn = `<div class="banner" style="display:block;margin-bottom:10px">${esc(t("interview.legacyWarn"))}</div>`;
      if (!files || !files.length) {
        el.innerHTML = `<div class="empty">${esc(t("interview.empty"))}</div>`;
        return;
      }
      const cached = textCache.interview;
      if (!cached) {
        el.innerHTML = `${warn}<div class="loading">${esc(t("interview.loadingLegacy"))}</div>`;
        if (activeTab === "interview") ensureText("interview");
        return;
      }
      const byName = new Map(cached.map((f) => [f.name, f]));
      el.innerHTML = warn + files.map((f) => {
        const full = byName.get(f.name) || f;
        return `
        <div class="file-panel">
          <div class="file-name">${esc(f.name)}</div>
          <div class="md">${mdToHtml(full.content || "")}</div>
        </div>`;
      }).join("");
      el.scrollTop = savedScroll;
    }

    function renderInterviewCatalog(el, catalog) {
      const categories = Array.isArray(catalog.categories) ? catalog.categories : [];
      const items = Array.isArray(catalog.items) ? catalog.items : [];
      const catMap = new Map(categories.map((c) => [c.id, c]));
      if (interviewState.category !== "all" && !catMap.has(interviewState.category)) {
        interviewState.category = "all";
      }

      const sysCats = categories.filter((c) => c.system);
      const customCats = categories.filter((c) => !c.system);
      const filled = catalog.coverage && typeof catalog.coverage.filled === "number"
        ? catalog.coverage.filled
        : sysCats.filter((c) => c.filled).length;
      const totalSys = catalog.coverage && typeof catalog.coverage.total === "number"
        ? catalog.coverage.total
        : (sysCats.length || 5);
      const covPct = totalSys > 0 ? Math.min(100, Math.round((filled / totalSys) * 100)) : 0;

      const catBtnHtml = (c) => {
        const on = interviewState.category === c.id ? " active" : "";
        const dotCls = c.filled ? "is-filled" : "is-empty";
        return `<button type="button" class="iv-cat-btn${on}" data-iv-cat="${esc(c.id)}">
          <span class="iv-cat-left"><span class="iv-cat-dot ${dotCls}"></span><span class="iv-cat-name">${esc(ivCategoryTitle(c))}</span></span>
          <span class="iv-cat-cnt">${fmt(c.count || 0)}</span>
        </button>`;
      };

      const customBlock = (catalog.hasCustom || customCats.length > 0)
        ? `<div class="iv-side-group">
            <div class="iv-side-lbl">${esc(t("interview.customGroup"))}</div>
            ${customCats.map(catBtnHtml).join("")}
          </div>`
        : "";

      const needle = String(interviewState.q || "").trim().toLowerCase();
      const filtered = items.filter((item) => {
        if (interviewState.category !== "all" && item.category !== interviewState.category) return false;
        if (interviewState.status === "anchor" && !item.isAnchor && item.status !== "anchor") return false;
        if (interviewState.status === "draft" && (item.isAnchor || item.status === "anchor")) return false;
        if (needle) {
          const catTitle = ivCategoryTitle(catMap.get(item.category));
          const hay = [
            item.title,
            item.summary,
            item.rel,
            item.name,
            catTitle,
            (item.tags || []).join(" "),
            (item.outputs || []).join(" ")
          ].join(" ").toLowerCase();
          if (!hay.includes(needle)) return false;
        }
        return true;
      });

      const selectedCat = interviewState.category !== "all" ? catMap.get(interviewState.category) : null;
      let gridHtml = "";
      if (filtered.length > 0) {
        gridHtml = `<div class="iv-grid">${filtered.map((item, idx) => {
          const catObj = catMap.get(item.category);
          const metaParts = [];
          if (item.date) metaParts.push(esc(item.date));
          metaParts.push(esc(item.rel || item.name || ""));
          return `<button type="button" class="iv-card" data-iv-page="${esc(item.rel)}">
            ${ivThumbHtml(item, catObj, idx)}
            <div class="iv-card-body">
              <div class="iv-card-title">${esc(item.title || item.rel)}</div>
              ${item.summary ? `<div class="iv-card-summary">${esc(item.summary)}</div>` : ""}
              <div class="iv-card-meta">${metaParts.join(" \u00b7 ")}</div>
              ${ivOutputsHtml(item.outputs, 3)}
            </div>
          </button>`;
        }).join("")}</div>`;
      } else if (selectedCat && selectedCat.system && (selectedCat.count || 0) === 0 && !needle && interviewState.status === "all") {
        gridHtml = `<div class="iv-empty-card">
          <svg class="iv-empty-svg" viewBox="0 0 48 48" aria-hidden="true">
            <rect x="6" y="10" width="36" height="28" rx="6" fill="none" stroke="currentColor" stroke-width="2" opacity="0.45"/>
            <path d="M16 22h16M16 28h10" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity="0.65"/>
          </svg>
          <div class="iv-empty-title">${esc(t("interview.notConducted"))}</div>
          <div class="iv-empty-sub">${esc(t("interview.notConductedHint"))}</div>
        </div>`;
      } else if (!items.length && interviewState.category === "all" && !needle && interviewState.status === "all") {
        gridHtml = `<div class="iv-empty-card">
          <svg class="iv-empty-svg" viewBox="0 0 48 48" aria-hidden="true">
            <rect x="6" y="10" width="36" height="28" rx="6" fill="none" stroke="currentColor" stroke-width="2" opacity="0.45"/>
            <path d="M16 22h16M16 28h10" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity="0.65"/>
          </svg>
          <div class="iv-empty-title">${esc(t("interview.notConducted"))}</div>
          <div class="iv-empty-sub">${esc(t("interview.notConductedHint"))}</div>
        </div>`;
      } else {
        gridHtml = `<div class="iv-empty-card"><div class="iv-empty-title">${esc(t("interview.noMatches"))}</div></div>`;
      }

      const statusFilters = [
        ["all", t("interview.filterAll")],
        ["anchor", t("interview.filterAnchor")],
        ["draft", t("interview.filterDraft")]
      ];

      el.innerHTML = `
        <div class="iv-catalog-layout">
          <aside class="iv-side">
            <div class="iv-cov-box">
              <div class="iv-cov-head">
                <span>${esc(t("interview.coverage", { filled, total: totalSys }))}</span>
                <b>${covPct}%</b>
              </div>
              <div class="iv-cov-track"><div class="iv-cov-fill" style="width:${covPct}%"></div></div>
            </div>
            <div class="iv-side-group">
              <button type="button" class="iv-cat-btn${interviewState.category === "all" ? " active" : ""}" data-iv-cat="all">
                <span class="iv-cat-left"><span class="iv-cat-name">${esc(t("interview.all"))}</span></span>
                <span class="iv-cat-cnt">${fmt(items.length)}</span>
              </button>
            </div>
            <div class="iv-side-group">
              ${sysCats.map(catBtnHtml).join("")}
            </div>
            ${customBlock}
          </aside>
          <div class="iv-main">
            <div class="iv-toolbar">
              <input type="search" class="iv-search" data-iv-search placeholder="${esc(t("interview.search"))}" value="${esc(interviewState.q)}" />
              <div class="iv-status-chips">
                ${statusFilters.map(([k, lbl]) => `<button type="button" class="chip${interviewState.status === k ? " on" : ""}" data-iv-status="${k}">${esc(lbl)}</button>`).join("")}
              </div>
              <span class="iv-count">${esc(t("interview.shownCount", { n: filtered.length, total: items.length }))}</span>
            </div>
            ${gridHtml}
          </div>
        </div>
      `;
    }

    function renderInterviewReader(el, catalog) {
      const rel = interviewState.activePage;
      const categories = Array.isArray(catalog.categories) ? catalog.categories : [];
      const items = Array.isArray(catalog.items) ? catalog.items : [];
      const catMap = new Map(categories.map((c) => [c.id, c]));
      const itemMeta = items.find((i) => i.rel === rel) || null;
      const cachedPage = textCache.interviewPages.get(rel) || null;
      if (!cachedPage && activeTab === "interview") ensureInterviewPage(rel);

      const srcMeta = cachedPage && !cachedPage.error ? cachedPage : (itemMeta || {});
      const catId = srcMeta.category || itemMeta?.category || "";
      const catObj = catMap.get(catId);
      const catLabel = ivCategoryTitle(catObj) || catId;
      const title = srcMeta.title || itemMeta?.title || rel;
      const isAnchor = typeof srcMeta.isAnchor === "boolean" ? srcMeta.isAnchor : !!itemMeta?.isAnchor;
      const readMin = srcMeta.readMin || itemMeta?.readMin || 1;
      const outline = Array.isArray(srcMeta.outline) && srcMeta.outline.length ? srcMeta.outline : (itemMeta?.outline || []);
      const outputs = Array.isArray(srcMeta.outputs) && srcMeta.outputs.length ? srcMeta.outputs : (itemMeta?.outputs || []);
      const tags = Array.isArray(srcMeta.tags) && srcMeta.tags.length ? srcMeta.tags : (itemMeta?.tags || []);
      const date = srcMeta.date || itemMeta?.date || "";
      const summary = srcMeta.summary || itemMeta?.summary || "";
      const fullPath = srcMeta.name || itemMeta?.name || rel;

      const outlineHtml = outline.length
        ? `<div class="iv-outline-list">${outline.map((o) => `<button type="button" class="iv-outline-link lvl-${o.level === 3 ? 3 : 2}" data-iv-anchor="${esc(o.slug)}">${esc(o.text)}</button>`).join("")}</div>`
        : `<div class="iv-outline-empty">${esc(t("interview.noOutline"))}</div>`;

      let bodyHtml = "";
      if (!cachedPage) {
        bodyHtml = `<div class="loading">${esc(t("interview.loadingPage"))}</div>`;
      } else if (cachedPage.error) {
        bodyHtml = `<div class="empty">${esc(t("interview.loadError", { err: cachedPage.error }))}</div>`;
      } else {
        bodyHtml = `<article class="iv-article md">${mdToHtml(cachedPage.content || cachedPage.text || "")}</article>`;
      }

      const durText = t("interview.durationSections", { min: readMin, sec: outline.length });
      const statusText = isAnchor ? t("interview.statusAnchor") : t("interview.statusDraft");
      const tagsHtml = tags.length ? `<div class="iv-tags">${tags.map((tg) => `<span class="tag">${esc(tg)}</span>`).join("")}</div>` : "";

      el.innerHTML = `
        <div class="iv-reader-wrap">
          <div class="iv-reader-top">
            <button type="button" class="iv-back-btn" data-iv-back>\u2190 ${esc(t("interview.backToCatalog"))}</button>
            <div class="iv-crumbs">
              <span>${esc(t("tab.interview"))}</span>
              ${catLabel ? `<span>\u203a</span><span>${esc(catLabel)}</span>` : ""}
              <span>\u203a</span>
              <span class="iv-crumb-cur">${esc(title)}</span>
            </div>
          </div>
          <div class="iv-reader-head">
            <div class="iv-reader-pills">
              ${catLabel ? `<span class="iv-cat-badge iv-inline-badge">${esc(catLabel)}</span>` : ""}
              <span class="iv-status-badge iv-inline-badge ${isAnchor ? "is-anchor" : "is-draft"}">${esc(statusText)}</span>
              <span class="iv-dur-badge iv-inline-badge">${esc(durText)}</span>
              ${date ? `<span class="iv-meta-pill">${esc(date)}</span>` : ""}
              <span class="iv-meta-pill">${esc(fullPath)}</span>
            </div>
            <h2 class="iv-reader-title">${esc(title)}</h2>
            ${summary ? `<div class="iv-reader-summary">${esc(summary)}</div>` : ""}
            <div class="iv-reader-foot">
              ${ivOutputsHtml(outputs, 6)}
              ${tagsHtml}
            </div>
          </div>
          <div class="iv-reader-layout">
            <aside class="iv-outline-side">
              <div class="iv-outline-head">${esc(t("interview.outlineTitle"))}</div>
              ${outlineHtml}
            </aside>
            <div class="iv-reader-content">
              ${bodyHtml}
            </div>
          </div>
        </div>
      `;
    }

    function renderInterview(input) {
      const el = document.getElementById("view-interview");
      if (!el) return;
      const payload = input && !Array.isArray(input) && typeof input === "object" && ("interviewCatalog" in input || "interview" in input || "workspace" in input)
        ? input
        : lastData;
      const catalog = payload && payload.interviewCatalog ? payload.interviewCatalog : null;
      const legacyFiles = Array.isArray(input) ? input : (payload && Array.isArray(payload.interview) ? payload.interview : []);

      if (!catalog) {
        renderLegacyInterview(el, legacyFiles);
        return;
      }

      const wasReader = !!el.querySelector(".iv-reader-layout");
      const isReader = !!interviewState.activePage;
      const sameMode = wasReader === isReader;
      const savedViewScroll = sameMode ? el.scrollTop : 0;
      const prevSide = sameMode ? el.querySelector(".iv-side, .iv-outline-side") : null;
      const prevMain = sameMode ? el.querySelector(".iv-main, .iv-reader-content") : null;
      const savedSideScroll = prevSide ? prevSide.scrollTop : 0;
      const savedMainScroll = prevMain ? prevMain.scrollTop : 0;
      const ae = typeof document !== "undefined" ? document.activeElement : null;
      const activeSearch = !isReader && ae && ((ae.dataset && ae.dataset.ivSearch !== undefined) || (ae.classList && ae.classList.contains("iv-search")))
        ? { start: ae.selectionStart, end: ae.selectionEnd }
        : null;

      if (isReader) renderInterviewReader(el, catalog);
      else renderInterviewCatalog(el, catalog);

      el.scrollTop = savedViewScroll;
      const newSide = el.querySelector(".iv-side, .iv-outline-side");
      const newMain = el.querySelector(".iv-main, .iv-reader-content");
      if (newSide) newSide.scrollTop = savedSideScroll;
      if (newMain) newMain.scrollTop = savedMainScroll;
      if (activeSearch) {
        const inp = el.querySelector("[data-iv-search]");
        if (inp) {
          if (typeof inp.focus === "function") inp.focus();
          if (typeof inp.setSelectionRange === "function" && activeSearch.start != null) {
            try { inp.setSelectionRange(activeSearch.start, activeSearch.end); } catch {}
          }
        }
      }
    }

    function ensureDocPage(book, lang, page) {
      if (!page) return;
      const key = `${book}|${lang || ""}|${page}`;
      if (textCache.docPages.has(key) || textRequested.docPages.has(key)) return;
      textRequested.docPages.add(key);
      postRpc("tools/call", { name: "read_text", arguments: { workspace: boundWorkspace || "", kind: "docs", book, lang: lang || "", page } });
    }

    let docSearchTimer = null;
    function ensureDocSearch(book, lang, q) {
      const needle = String(q || "").trim();
      if (needle.length < 2) return;
      const key = `${book}|${lang || ""}|${needle.toLowerCase()}`;
      if (textCache.docSearch.has(key) || textRequested.docSearch.has(key)) return;
      clearTimeout(docSearchTimer);
      docSearchTimer = setTimeout(() => {
        if (textCache.docSearch.has(key) || textRequested.docSearch.has(key)) return;
        textRequested.docSearch.add(key);
        postRpc("tools/call", { name: "read_text", arguments: { workspace: boundWorkspace || "", kind: "docs", book, lang: lang || "", q: needle } });
      }, 160);
    }

    function docsTitleText(title, lang) {
      if (title && typeof title === "object") {
        return title.key ? t(title.key) : (title[lang] || title[currentLang] || title.ru || title.en || "");
      }
      return title == null ? "" : String(title);
    }

    function docsFirstPage(toc) {
      for (const item of (toc && toc.items) || []) {
        if (item.page) return item.page;
        if (item.items) {
          const p = docsFirstPage(item);
          if (p) return p;
        }
      }
      return "";
    }

    function docsHasPage(item, page) {
      return !!item.items && item.items.some((x) => x.page === page || docsHasPage(x, page));
    }

    function docsTocHtml(items, lang, current) {
      return `<ul class="doc-toc">${(items || []).map((item) => {
        const lbl = docsTitleText(item.title, lang);
        if (item.items) {
          const key = `${docsState.book}|${(item.title && (item.title.en || item.title.ru)) || lbl}`;
          const isOpen = key in docsState.open ? docsState.open[key] : docsHasPage(item, current);
          return `<li class="doc-toc-group"><details data-doc-toc="${esc(key)}"${isOpen ? " open" : ""}><summary>${esc(lbl)}</summary>${docsTocHtml(item.items, lang, current)}</details></li>`;
        }
        const on = item.page === current ? " active" : "";
        return `<li><button type="button" class="doc-link${on}" data-doc-page="${esc(item.page)}" title="${esc(item.page)}">${esc(lbl)}</button></li>`;
      }).join("")}</ul>`;
    }

    function renderLegacyDocs(docs) {
      const el = document.getElementById("view-docs");
      const warn = `<div class="banner" style="display:block;margin-bottom:10px">\u0421\u0435\u0440\u0432\u0435\u0440 \u043f\u043b\u0430\u0433\u0438\u043d\u0430 FormaMind \u0432 \u043f\u0430\u043c\u044f\u0442\u0438 \u0435\u0449\u0451 \u0441\u0442\u0430\u0440\u044b\u0439 \u2014 \u043f\u0435\u0440\u0435\u0437\u0430\u0433\u0440\u0443\u0437\u0438 Antigravity (\u0438\u043b\u0438 \u043f\u0435\u0440\u0435\u0437\u0430\u043f\u0443\u0441\u0442\u0438 MCP-\u0441\u0435\u0440\u0432\u0435\u0440 FormaMind), \u0447\u0442\u043e\u0431\u044b \u043f\u043e\u044f\u0432\u0438\u043b\u0438\u0441\u044c \u0432\u043a\u043b\u0430\u0434\u043a\u0438 \u00ab\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f \u043f\u0440\u043e\u0435\u043a\u0442\u0430\u00bb \u0438 \u00ab\u041c\u0430\u043d\u0443\u0430\u043b \u00b7 \u0424\u043e\u0440\u043c\u0430\u00bb.</div>`;
      if (!docs.length) {
        el.innerHTML = warn + `<div class="empty">${esc(t("docs.noData"))}</div>`;
        return;
      }
      if (!docs.some((d) => d.name === docsState.page)) docsState.page = docs[0].name;
      const cached = Array.isArray(textCache.docs) ? textCache.docs : null;
      const byName = cached ? new Map(cached.map((d) => [d.name, d])) : null;
      const current = byName ? (byName.get(docsState.page) || {}) : null;
      el.innerHTML = `
        ${warn}
        <div class="docs-layout">
          <div class="doc-side">${docs.map((d) => `<button type="button" class="doc-link${d.name === docsState.page ? " active" : ""}" data-doc-page="${esc(d.name)}">${esc(d.title || d.name)}</button>`).join("")}</div>
          <div class="doc-content md">${current ? mdToHtml(current.content || "") : `<div class="loading">${esc(t("docs.loadingPage"))}</div>`}</div>
        </div>
      `;
      if (!cached && activeTab === "docs" && !textRequested.docs) ensureText("docs");
    }

    function renderDocs(docsPayload) {
      const el = document.getElementById("view-docs");
      if (Array.isArray(docsPayload)) {
        renderLegacyDocs(docsPayload);
        return;
      }
      const docs = (docsPayload && Array.isArray(docsPayload.books) && docsPayload.books.length)
        ? docsPayload
        : (Array.isArray(textCache.docs) && textCache.docs.length && textCache.docs[0]?.id ? { books: textCache.docs } : null);
      if (!docs || !docs.books || !docs.books.length) {
        el.innerHTML = `<div class="empty">${esc(t("docs.noData"))}</div>`;
        if (!textRequested.docs && activeTab === "docs") ensureText("docs");
        return;
      }

      const prevSide = el.querySelector(".doc-side");
      const prevContent = el.querySelector(".doc-content");
      const savedSideScroll = prevSide ? prevSide.scrollTop : 0;
      const savedContentScroll = prevContent ? prevContent.scrollTop : 0;
      const activeSearch = document.activeElement && document.activeElement.classList && document.activeElement.classList.contains("doc-search")
        ? { start: document.activeElement.selectionStart, end: document.activeElement.selectionEnd }
        : null;

      if (!docs.books.some((b) => b.id === docsState.book)) docsState.book = docs.books[0].id;
      const book = docs.books.find((b) => b.id === docsState.book) || docs.books[0];
      const isManual = book.id === ".forma/manual";
      const langs = isManual ? (book.langs || Object.keys(book.pages || {})) : [];
      if (isManual && (!docsState.lang || !langs.includes(docsState.lang))) {
        docsState.lang = langs.includes(currentLang) ? currentLang : (langs.includes("ru") ? "ru" : (langs[0] || ""));
      }
      const lang = isManual ? docsState.lang : "";
      const titleLang = isManual ? lang : currentLang;

      const bookChips = docs.books.map((b) => {
        const lbl = docsTitleText(b.title, currentLang);
        return `<button type="button" class="chip${b.id === book.id ? " on" : ""}" data-doc-book="${esc(b.id)}">${esc(lbl)}</button>`;
      }).join("");
      const langChips = isManual && langs.length
        ? `<span class="doc-langs">${langs.map((code) => `<button type="button" class="chip${lang === code ? " on" : ""}" data-doc-lang="${esc(code)}">${esc(code.toUpperCase())}</button>`).join("")}</span>`
        : "";
      const switcher = `<div class="doc-books"><div class="chips" style="margin-bottom:0">${bookChips}</div>${langChips}</div>`;
      const arch = typeof lastData !== "undefined" && lastData && lastData.archivist ? lastData.archivist : null;
      const archBar = arch ? `<details class="panel" style="margin:6px 12px 0;padding:6px 10px"><summary style="cursor:pointer;font-size:12px">\u0410\u0440\u0445\u0438\u0432\u0430\u0440\u0438\u0443\u0441 \u00b7 \u0432 \u043e\u0447\u0435\u0440\u0435\u0434\u0438 \u043f\u0440\u0438\u0451\u043c\u043a\u0438: <b>${fmt(arch.pendingAcceptCount)}</b> \u00b7 \u043a \u0437\u0430\u043a\u0440\u044b\u0442\u0438\u044e: <b>${fmt(arch.pendingCloseCount)}</b> \u00b7 \u0447\u0435\u0440\u043d\u043e\u0432\u0438\u043a\u043e\u0432: <b>${fmt(arch.draftsCount)}</b> \u00b7 \u043e\u043f\u044b\u0442\u0430: <b>${fmt(arch.experienceCount)}</b>${arch.lastModel ? ` \u00b7 ${esc(arch.lastModel)}` : ""}</summary><div class="chips" style="margin-top:8px">${
        (arch.sections || []).map((s) => `<span class="chip" style="border-color:${s.status === "structured" ? "var(--low)" : (s.pendingCards ? "var(--medium)" : "var(--border)")}" title="${esc(s.title)} \u00b7 \u0444\u0430\u0439\u043b\u043e\u0432: ${fmt(s.fileCount)} \u00b7 \u0441\u0442\u0430\u0442\u0435\u0439 _toc: ${fmt(s.tocItems)}">${esc(s.num || s.id)} (${fmt(s.fileCount)}${s.pendingCards ? ` +${fmt(s.pendingCards)}` : ""}${s.draftExists ? " \u00b7 \u0447\u0435\u0440\u043d." : ""})</span>`).join("")
      }</div></details>` : "";

      if (book.error) {
        el.innerHTML = `${switcher}<div class="empty">${esc(t("docs.buildError", { err: book.error }))}</div>`;
        return;
      }

      const pages = isManual ? ((book.pages || {})[lang] || {}) : (book.pages || {});
      const unlisted = isManual ? ((book.unlisted || {})[lang] || []) : (book.unlisted || []);
      if (!docsState.page || !pages[docsState.page]) {
        docsState.page = docsFirstPage(book.toc) || Object.keys(pages)[0] || "";
      }

      const currentMeta = docsState.page ? pages[docsState.page] : null;
      const pageKey = `${book.id}|${lang}|${docsState.page}`;
      const cachedPage = textCache.docPages.get(pageKey);
      if (docsState.page && currentMeta && !currentMeta.missing && !cachedPage && activeTab === "docs") {
        ensureDocPage(book.id, lang, docsState.page);
      }

      const needle = docsState.q.trim().toLowerCase();
      let searchHtml = "";
      if (needle) {
        const merged = new Map();
        for (const p of Object.values(pages)) {
          const ttl = docsTitleText(p.title, titleLang);
          if (ttl.toLowerCase().includes(needle) || p.page.toLowerCase().includes(needle)) {
            merged.set(p.page, { page: p.page, title: p.title, snippet: "" });
          }
        }
        const sKey = `${book.id}|${lang}|${needle}`;
        const serverHits = textCache.docSearch.get(sKey) || [];
        for (const hit of serverHits) {
          const prev = merged.get(hit.page);
          merged.set(hit.page, { page: hit.page, title: hit.title || prev?.title, snippet: hit.snippet || prev?.snippet || "" });
        }
        if (needle.length >= 2 && !textCache.docSearch.has(sKey) && activeTab === "docs") {
          ensureDocSearch(book.id, lang, needle);
        }
        const hits = [...merged.values()].slice(0, 30);
        searchHtml = `<div class="doc-results">${hits.length
          ? hits.map((h) => `<button type="button" class="doc-link${h.page === docsState.page ? " active" : ""}" data-doc-page="${esc(h.page)}"><span>${esc(docsTitleText(h.title, titleLang) || h.page)}</span>${h.snippet ? `<span class="doc-snippet">${esc(h.snippet)}</span>` : ""}</button>`).join("")
          : `<div class="empty">${esc(t("docs.notFound"))}</div>`}</div>`;
      }

      const tocHtml = needle ? searchHtml : docsTocHtml((book.toc && book.toc.items) || [], titleLang, docsState.page);
      const unlistedHtml = unlisted.length
        ? `<details class="doc-unlisted"><summary>${esc(t("docs.unlisted", { n: unlisted.length }))}</summary><ul>${unlisted.map((p) => `<li><button type="button" class="doc-link${p === docsState.page ? " active" : ""}" data-doc-page="${esc(p)}">${esc(p)}</button></li>`).join("")}</ul></details>`
        : "";

      const crumbsHtml = currentMeta && currentMeta.breadcrumbs && currentMeta.breadcrumbs.length
        ? `<div class="doc-crumbs">${currentMeta.breadcrumbs.map((b) => esc(docsTitleText(b, titleLang))).join(" \u203a ")}</div>`
        : "";

      let bodyHtml = `<div class="empty">${esc(t("docs.emptyToc"))}</div>`;
      if (currentMeta) {
        if (currentMeta.missing) {
          bodyHtml = `${crumbsHtml}<div class="empty">${esc(t("docs.buildError", { err: currentMeta.page }))}</div>`;
        } else if (cachedPage) {
          bodyHtml = `${crumbsHtml}<article class="doc-article md">${mdToHtml(cachedPage.text || "")}</article>`;
        } else {
          bodyHtml = `${crumbsHtml}<div class="loading">${esc(t("docs.loadingPage"))}</div>`;
        }
      }

      el.innerHTML = `
        ${switcher}
        ${archBar}
        <div class="docs-layout">
          <aside class="doc-side">
            <input type="search" class="doc-search" placeholder="${esc(t("docs.search"))}" value="${esc(docsState.q)}" />
            ${tocHtml}
            ${unlistedHtml}
          </aside>
          <div class="doc-content">${bodyHtml}</div>
        </div>
      `;

      const newSide = el.querySelector(".doc-side");
      const newContent = el.querySelector(".doc-content");
      if (newSide) newSide.scrollTop = savedSideScroll;
      if (newContent) newContent.scrollTop = savedContentScroll;
      if (activeSearch) {
        const inp = el.querySelector(".doc-search");
        if (inp) {
          inp.focus();
          try { inp.setSelectionRange(activeSearch.start, activeSearch.end); } catch {}
        }
      }
    }


// ---- views-forma.js ----
    // ---- forma (engine catalog, loaded on demand via read_text kind=forma) ----
    function formaSkillsHtml(skills) {
      if (skills === null || skills === undefined) return `<span class="dim" title="\u041a\u043b\u044e\u0447 \u0441\u043a\u0438\u043b\u043b\u043e\u0432 \u043d\u0435 \u0437\u0430\u0434\u0430\u043d \u0432 \u0444\u0430\u0439\u043b\u0435 \u0440\u043e\u043b\u0438">\u0441\u043a\u0438\u043b\u043b\u044b \u043d\u0435 \u0443\u043a\u0430\u0437\u0430\u043d\u044b</span>`;
      if (!skills.length) return `<span class="dim">\u2014</span>`;
      return `<span class="tags">${skills.map((s) => `<span class="tag">${esc(s)}</span>`).join("")}</span>`;
    }
    function formaConnectorsHtml(connectors) {
      if (!connectors || !connectors.length) return `<span class="dim">\u2014</span>`;
      return `<span class="tags">${connectors.map((c) => c.level
        ? `<span class="tag" title="MCP-\u0441\u0435\u0440\u0432\u0435\u0440 \u043d\u0430\u0441\u0442\u0440\u043e\u0435\u043d (${esc(c.level)})">${esc(c.name)}</span>`
        : `<span class="tag" title="MCP-\u0441\u0435\u0440\u0432\u0435\u0440 \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d \u0432 \u043a\u043e\u043d\u0444\u0438\u0433\u0430\u0445">${esc(c.name)} ?</span>`).join("")}</span>`;
    }
    function formaRoleSpec(r) {
      const src = r.whenToTake || r.description || "";
      const first = String(src).split(/\r?\n/).map((s) => s.trim()).filter(Boolean)[0] || "";
      return first ? `<div class="role-spec">${esc(first.slice(0, 260))}</div>` : "";
    }
    function formaRoleCard(r, idx) {
      const clickable = idx != null;
      return `<div class="role-card${clickable ? " clickable" : ""}"${clickable ? ` data-role-idx="${idx}" title="\u041e\u0442\u043a\u0440\u044b\u0442\u044c \u0440\u0435\u0437\u044e\u043c\u0435 \u0440\u043e\u043b\u0438"` : ""}>
        <h4>${esc(r.name)}</h4>
        <dl class="kv" style="grid-template-columns:80px 1fr;margin:0">
          <dt>\u041c\u043e\u0434\u0435\u043b\u044c</dt><dd>${r.model ? esc(r.model) : `<span class="dim">\u043d\u0435 \u0437\u0430\u0434\u0430\u043d\u0430</span>`}</dd>
          <dt>Tier</dt><dd>${r.tier ? esc(r.tier) : `<span class="dim">\u2014</span>`}</dd>
          <dt>Effort</dt><dd>${r.effort ? esc(r.effort) : `<span class="dim">\u2014</span>`}</dd>
          <dt>\u0421\u043a\u0438\u043b\u043b\u044b</dt><dd>${formaSkillsHtml(r.skills)}</dd>
          <dt>MCP</dt><dd>${formaConnectorsHtml(r.connectors)}</dd>
        </dl>
        ${formaRoleSpec(r)}
        ${clickable ? `<div class="role-open-hint">\u0420\u0435\u0437\u044e\u043c\u0435 \u0440\u043e\u043b\u0438 \u2192</div>` : ""}
        <div class="dim2">${esc(r.file || "")} \u00b7 \u0438\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442\u043e\u0432: ${r.toolCount ?? (r.tools ? r.tools.length : 0)}</div>
      </div>`;
    }
    function formaRunNoteHtml(note) {
      if (!note) return "";
      if (typeof note === "object") {
        const dir = note.vars && note.vars.dir;
        const txt = dir ? `\u041a\u0430\u0442\u0430\u043b\u043e\u0433 \u0440\u043e\u043b\u0435\u0439 Run: ${dir}` : (note.key === "fm.runNote.single" ? "\u0423 \u044d\u0442\u043e\u0433\u043e \u0434\u0432\u0438\u0436\u043a\u0430 \u043d\u0435\u0442 \u043a\u0430\u0442\u0430\u043b\u043e\u0433\u0430 \u0440\u043e\u043b\u0435\u0439 Run \u2014 \u043e\u0434\u043d\u0430 \u0440\u043e\u043b\u044c run." : String(note.key || ""));
        return `<p class="dim" style="font-size:12px;margin:0 0 10px">${esc(txt)}</p>`;
      }
      return `<p class="dim" style="font-size:12px;margin:0 0 10px">${esc(note)}</p>`;
    }
    function formaPluginsHtml(plugins) {
      if (!plugins) return "";
      if (!plugins.ran) {
        return `<section class="panel" style="margin-bottom:12px"><h3>\u041f\u043b\u0430\u0433\u0438\u043d\u044b</h3><div class="empty">\u0421\u043f\u0438\u0441\u043e\u043a \u043f\u043b\u0430\u0433\u0438\u043d\u043e\u0432 \u043d\u0435 \u043f\u043e\u043b\u0443\u0447\u0435\u043d${plugins.reason ? ": " + esc(plugins.reason) : ""}</div></section>`;
      }
      const row = (p) => `<span class="tag" title="${p.enabled ? "\u0432\u043a\u043b\u044e\u0447\u0451\u043d" : "\u0432\u044b\u043a\u043b\u044e\u0447\u0435\u043d"}">${esc(p.id)}${p.enabled ? "" : " (\u0432\u044b\u043a\u043b.)"}</span>`;
      return `<section class="panel" style="margin-bottom:12px"><h3>\u041f\u043b\u0430\u0433\u0438\u043d\u044b</h3>
        <p style="font-size:12px;line-height:1.6"><b>\u041f\u0440\u043e\u0435\u043a\u0442:</b> ${plugins.project && plugins.project.length ? `<span class="tags">${plugins.project.map(row).join("")}</span>` : `<span class="dim">\u2014</span>`}</p>
        <p class="dim" style="font-size:12px">\u041f\u043e\u043b\u044c\u0437\u043e\u0432\u0430\u0442\u0435\u043b\u044c\u0441\u043a\u0438\u0435 \u043f\u043b\u0430\u0433\u0438\u043d\u044b \u043d\u0435 \u043f\u0435\u0440\u0435\u0447\u0438\u0441\u043b\u044f\u044e\u0442\u0441\u044f \u043f\u043e\u0438\u043c\u0435\u043d\u043d\u043e: ${plugins.user ? plugins.user.length : 0} \u0448\u0442.</p>
      </section>`;
    }
    const FORMA_NODES = ["Intent", "Spec", "Kit", "Run", "Core"];
    const FORMA_PRESET_ORDER = ["default", "tier2", "tier3", "custom"];
    const FORMA_PRESET_LABELS = { default: "\u0412\u0430\u0440\u0438\u0430\u043d\u0442 1 \u00b7 default", tier2: "\u0412\u0430\u0440\u0438\u0430\u043d\u0442 2 \u00b7 tier2", tier3: "\u0412\u0430\u0440\u0438\u0430\u043d\u0442 3 \u00b7 tier3", custom: "\u041a\u0430\u0441\u0442\u043e\u043c\u043d\u044b\u0439 \u00b7 custom" };
    function formaProvStatus(p) {
      if (p.envSet === true) return { cls: "ok", text: `\u043a\u043b\u044e\u0447 ${p.envKey || ""} \u0437\u0430\u0434\u0430\u043d` };
      if (p.envSet === false) return { cls: "no", text: `\u043a\u043b\u044e\u0447 ${p.envKey || ""} \u043d\u0435 \u0437\u0430\u0434\u0430\u043d` };
      if (p.status === "active") return { cls: "ok", text: "\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430 / \u0430\u043a\u043a\u0430\u0443\u043d\u0442 \u0430\u043a\u0442\u0438\u0432\u043d\u044b" };
      if (p.status === "unavailable" || p.status === "asleep") return { cls: "no", text: `\u0441\u0442\u0430\u0442\u0443\u0441 \u0434\u0432\u0438\u0436\u043a\u0430: ${p.status}` };
      return { cls: "mid", text: `\u0441\u0442\u0430\u0442\u0443\u0441: ${p.status || "unknown"}` };
    }
    function formaArsenalHtml(arsenal) {
      if (!arsenal) return "";
      const go = arsenal.goCost || {};
      const keySet = (arsenal.envKeys || []).filter((k) => k.set).length;
      const provSet = (arsenal.providers || []).filter((p) => p.envSet === true).length;
      const tiles = `
        <div class="tiles">
          <div class="tile hero"><div class="lbl">\u041c\u043e\u0434\u0435\u043b\u0435\u0439 \u0432 \u0440\u0435\u0435\u0441\u0442\u0440\u0435</div><div class="num">${fmt(arsenal.totalRows || 0)}</div><div class="sub">\u0441\u0442\u0440\u043e\u043a \u00b7 ${esc(arsenal.source || "")}${arsenal.updated ? " \u00b7 \u043e\u0431\u043d\u043e\u0432\u043b\u0451\u043d " + esc(arsenal.updated) : ""}</div></div>
          <div class="tile"><div class="lbl">\u0423\u043d\u0438\u043a\u0430\u043b\u044c\u043d\u044b\u0445 \u0430\u0434\u0440\u0435\u0441\u043e\u0432</div><div class="num">${fmt(arsenal.uniqueAddresses || 0)}</div><div class="sub">\u0434\u043e\u0441\u0442\u0443\u043f\u043d\u043e ${fmt(arsenal.available || 0)} \u00b7 \u043d\u0435\u0442 ${fmt(arsenal.absent || 0)}</div></div>
          <div class="tile"><div class="lbl">\u041f\u0440\u0430\u0439\u0441 OpenCode Go</div><div class="num">${fmt(go.entries || 0)}</div><div class="sub">\u043c\u043e\u0434\u0435\u043b\u0435\u0439${go.freeEntries ? ` \u00b7 \u0431\u0435\u0441\u043f\u043b\u0430\u0442\u043d\u043e ${fmt(go.freeEntries)}` : ""}${go.fetchedAt ? " \u00b7 " + esc(String(go.fetchedAt).slice(0, 10)) : ""}</div></div>
          <div class="tile"><div class="lbl">\u041a\u043b\u044e\u0447\u0435\u0439 \u0437\u0430\u0434\u0430\u043d\u043e</div><div class="num">${fmt(keySet)}<span style="font-size:14px;color:var(--muted)"> / ${fmt((arsenal.envKeys || []).length)}</span></div><div class="sub">\u043f\u043e \u0438\u043c\u0435\u043d\u0430\u043c \u0438\u0437 .env, \u0431\u0435\u0437 \u0437\u043d\u0430\u0447\u0435\u043d\u0438\u0439 \u00b7 \u043f\u0440\u043e\u0432\u0430\u0439\u0434\u0435\u0440\u043e\u0432 \u0441 \u043a\u043b\u044e\u0447\u043e\u043c: ${fmt(provSet)}</div></div>
        </div>`;
      const cards = (arsenal.providers || []).map((p) => {
        const st = formaProvStatus(p);
        const models = (p.models || []).map((m) => `<span class="code">${esc(m)}</span>`).join("<br>");
        const usable = (p.available || 0) > 0 && (p.envSet !== false) && p.status !== "unavailable" && p.status !== "asleep";
        return `<div class="prov-card">
          <h4>${esc(p.title || p.id)}</h4>
          <div class="prov-kind">${esc(p.kind || "")}${p.plan && p.plan !== "unknown" ? " \u00b7 " + esc(p.plan) : ""}${p.hostname ? " \u00b7 " + esc(p.hostname) : ""}${p.protocol ? " \u00b7 " + esc(p.protocol) : ""}</div>
          <span class="prov-status ${st.cls}">${esc(st.text)}</span>
          <div class="prov-models">
            <b>${fmt(p.unique || 0)}</b> \u043c\u043e\u0434\u0435\u043b\u0435\u0439 \u0432 \u0430\u0440\u0441\u0435\u043d\u0430\u043b\u0435 (${fmt(p.available || 0)} \u0434\u043e\u0441\u0442\u0443\u043f\u043d\u043e)${usable ? " \u00b7 \u043c\u043e\u0436\u043d\u043e \u0438\u0441\u043f\u043e\u043b\u044c\u0437\u043e\u0432\u0430\u0442\u044c" : ""}<br>
            ${p.defaultModel ? `\u0434\u0435\u0444\u043e\u043b\u0442: <span class="code">${esc(p.defaultModel)}</span><br>` : ""}
            ${models || `<span class="dim">${esc(p.note || "\u043c\u043e\u0434\u0435\u043b\u0435\u0439 \u0432 \u0440\u0435\u0435\u0441\u0442\u0440\u0435 \u043d\u0435\u0442")}</span>`}
            ${p.note && models ? `<br><span class="dim">${esc(p.note)}</span>` : ""}
          </div>
        </div>`;
      }).join("");
      return `
        <div class="sec-title" style="margin-top:0">\u0410\u0440\u0441\u0435\u043d\u0430\u043b \u00b7 \u043f\u0440\u043e\u0432\u0430\u0439\u0434\u0435\u0440\u044b \u0438 API</div>
        ${tiles}
        <div class="prov-grid">${cards}</div>`;
    }
    function formaPresetMatrixHtml(arsenal) {
      if (!arsenal) return "";
      formaPresetIndex = {};
      const presets = arsenal.harnessPresets || [];
      if (!presets.length) return `<section class="panel" style="margin-bottom:12px"><h3>\u0425\u0430\u0440\u043d\u0435\u0441\u044b \u0438 \u043c\u043e\u0434\u0435\u043b\u0438 \u0443\u0437\u043b\u043e\u0432 \u043f\u043e \u0434\u0432\u0438\u0436\u043a\u0430\u043c</h3><div class="empty">harness_presets \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d \u0432 models.json</div></section>`;
      const engMap = new Map((arsenal.engines || []).map((e) => [e.id, e]));
      const countText = (id) => {
        const e = engMap.get(id);
        return e ? ` (${fmt(e.available || 0)}/${fmt(e.unique || 0)})` : "";
      };
      const filterChips = [
        `<button class="chip${formaHarnessFilter === "all" ? " on" : ""}" data-forma-harness="all">\u0412\u0441\u0435 \u0445\u0430\u0440\u043d\u0435\u0441\u044b</button>`,
        ...presets.map((p) => `<button class="chip${formaHarnessFilter === p.engine ? " on" : ""}" data-forma-harness="${esc(p.engine)}">${esc(p.title)}${countText(p.engine)}</button>`)
      ].join("");
      const shown = formaHarnessFilter === "all" ? presets : presets.filter((p) => p.engine === formaHarnessFilter);
      const cards = shown.map((cur) => {
        const eng = engMap.get(cur.engine);
        const plan = eng && eng.plan && eng.plan !== "unknown" ? eng.plan : "";
        const cnt = eng ? `\u041c\u043e\u0434\u0435\u043b\u0435\u0439: ${fmt(eng.available || 0)}/${fmt(eng.unique || 0)} <span style="color:#4ade80;font-weight:700">\u0430\u043a\u0442\u0438\u0432\u0435\u043d</span>` : "";
        const cols = FORMA_PRESET_ORDER.filter((k) => (cur.variants || {})[k]);
        const HELPER_MATRIX = {
          Plumb: { default: "typesafe:jev-latest", tier2: "subq:subq-snap-1.3", tier3: "openrouter:typesafe/jev-1.14", custom: "PROJECT.md (routes.plumb_model)" },
          Extractor: { default: "gemini-flash-lite", tier2: "openrouter:deepseek/deepseek-v4-flash", tier3: "subq:subq-savant-1.4", custom: "task_profiles.extractor" },
          Describer: { default: "opencode/subq-savant-1.4-free", tier2: "opencode-go/hy4-flash", tier3: "gemini-flash-lite", custom: "task_profiles.asset-describer" },
          Broker: { default: "openrouter:deepseek/deepseek-v4-flash", tier2: "opencode-go/deepseek-v4.1-flash", tier3: "gemini-flash-lite", custom: "task_profiles.broker" },
          Archivist: { default: "opencode/subq-savant-1.4", tier2: "subq:subq-savant-1.4", tier3: "gemini-4-hydrogen", custom: "task_profiles.archivist" }
        };
        const MATRIX_ALL_NODES = [...FORMA_NODES, "Plumb", "Extractor", "Describer", "Broker", "Archivist"];
        const mergedNodesFor = (k) => {
          const base = Object.assign({}, (cur.variants[k] || {}).nodes || {});
          for (const hn of Object.keys(HELPER_MATRIX)) {
            if (!base[hn]) base[hn] = HELPER_MATRIX[hn][k] || HELPER_MATRIX[hn].default;
          }
          return base;
        };
        const head = cols.map((k) => {
          const isOn = cur.active === k;
          const key = cur.engine + "|" + k;
          const variant = (cur.variants || {})[k] || {};
          formaPresetIndex[key] = { engine: cur.engine, title: cur.title, enginePlan: plan || (eng && eng.plan) || "", active: isOn, variant: k, label: variant.label || "", nodes: mergedNodesFor(k), nodeDetails: variant.nodeDetails || null, modelDetails: arsenal.modelDetails || null, modelCatalog: arsenal.modelCatalog || null };
          return `<th class="${isOn ? "active-col" : ""}"><button type="button" class="preset-head-btn" data-forma-preset-detail="${esc(key)}" title="\u041f\u043e\u0434\u043f\u0438\u0441\u043a\u0430 \u0438 \u0440\u0435\u0441\u0443\u0440\u0441 \u043f\u043e \u0434\u0435\u0441\u044f\u0442\u0438 \u0443\u0437\u043b\u0430\u043c \u0438 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u0430\u043c">${esc(FORMA_PRESET_LABELS[k] || k)}${isOn ? ` <span class="on-badge">\u0410\u041a\u0422\u0418\u0412\u0415\u041d</span>` : ""}<br><span style="text-transform:none;letter-spacing:0;font-weight:400">${esc(variant.label || "")}</span><span class="preset-open-hint">\u043f\u043e\u0434\u0440\u043e\u0431\u043d\u0435\u0435 \u25b8</span></button></th>`;
        }).join("");
        const body = MATRIX_ALL_NODES.map((node, idx) => {
          const cells = cols.map((k) => {
            const key = cur.engine + "|" + k;
            const txt = (mergedNodesFor(k)[node] || "\u2014");
            return `<td class="${k === cur.active ? "active-col" : ""}"><button type="button" class="preset-cell-btn" data-forma-preset-detail="${esc(key)}" data-forma-preset-node="${esc(node)}" title="\u041f\u043e\u0434\u043f\u0438\u0441\u043a\u0430 \u0438 \u0440\u0435\u0441\u0443\u0440\u0441: ${esc(node)}">${esc(txt)}</button></td>`;
          }).join("");
          const isHelper = idx >= FORMA_NODES.length;
          return `<tr${isHelper ? ' style="opacity:0.92"' : ''}><td class="node">${esc(node)}${isHelper ? ' <span class="dim" style="font-size:10px;font-weight:400">(\u043f\u043e\u043c.)</span>' : ''}</td>${cells}</tr>`;
        }).join("");
        return `
          <section class="panel" style="margin-bottom:12px">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:8px">
              <div><b style="font-size:14px">${esc(cur.title)}</b>${plan ? ` <span class="dim" style="font-size:12px">${esc(plan)}</span>` : ""}</div>
              <div style="font-size:12px" class="dim">${cnt}</div>
            </div>
            <div class="matrix-wrap"><table class="matrix-table"><thead><tr><th>\u0423\u0437\u0435\u043b</th>${head}</tr></thead><tbody>${body}</tbody></table></div>
          </section>`;
      }).join("");
      return `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin:14px 0 10px">
          <div class="sec-title" style="margin:0">\u0425\u0430\u0440\u043d\u0435\u0441\u044b \u0438 \u043c\u043e\u0434\u0435\u043b\u0438 \u0443\u0437\u043b\u043e\u0432 \u043f\u043e \u0434\u0432\u0438\u0436\u043a\u0430\u043c</div>
          <div class="chips" style="margin:0">${filterChips}</div>
        </div>
        <p class="dim" style="font-size:12px;margin:0 0 10px">\u041a\u043b\u0438\u043a \u043f\u043e \u0437\u0430\u0433\u043e\u043b\u043e\u0432\u043a\u0443 \u0432\u0430\u0440\u0438\u0430\u043d\u0442\u0430 (1/2/3/4) \u0438\u043b\u0438 \u043f\u043e \u044f\u0447\u0435\u0439\u043a\u0435 \u0441 \u043c\u043e\u0434\u0435\u043b\u044c\u044e \u043e\u0442\u043a\u0440\u044b\u0432\u0430\u0435\u0442 \u0432\u0441\u043f\u043b\u044b\u0432\u0430\u044e\u0449\u0435\u0435 \u043e\u043a\u043d\u043e: \u0432\u0441\u0435 \u043f\u044f\u0442\u044c \u0443\u0437\u043b\u043e\u0432 \u0441 \u043c\u043e\u0434\u0435\u043b\u044c\u044e, effort, \u043f\u043e\u0434\u043f\u0438\u0441\u043a\u043e\u0439/\u043f\u043b\u0430\u043d\u043e\u043c, \u0440\u0435\u0441\u0443\u0440\u0441\u043e\u043c \u0438 caps.</p>
        ${cards}`;
    }
    function formaBareOf(address) {
      const slash = String(address || "").trim().split("/").pop() || "";
      return (slash.includes(":") ? slash.split(":").pop() : slash).toLowerCase().trim().replace(/\s+/g, "-");
    }
    function presetNodeFallback(item, node, raw) {
      // Client-side resolution for payloads without server nodeDetails (arsenal.modelDetails / modelCatalog).
      const md = item.modelDetails || {};
      const byAddress = md.byAddress || {};
      const byBare = md.byBare || {};
      const catalog = item.modelCatalog || Object.values(byAddress);
      const paren = String(raw || "").match(/^(.*?)\s*\(([^)]*)\)\s*$/);
      const modelPart = (paren ? paren[1] : String(raw || "")).trim();
      const inner = paren ? paren[2].split(",").map((s) => s.trim()).filter(Boolean) : [];
      const effortRe = /^(low|medium|high|max|xhigh|xxhigh|effort\b.*|\d+\s*\/\s*\d+)$/i;
      const effortHits = inner.filter((t) => effortRe.test(t));
      let d = byAddress[modelPart.toLowerCase()] || null;
      if (!d && byBare[formaBareOf(modelPart)]) d = byAddress[String(byBare[formaBareOf(modelPart)]).toLowerCase()] || null;
      if (!d) d = catalog.find((c) => String(c.address || "").toLowerCase() === modelPart.toLowerCase()) || catalog.find((c) => formaBareOf(c.address) === formaBareOf(modelPart)) || null;
      const plan = d ? (d.plan || d.subscription || "unknown") : "unknown";
      return {
        raw: String(raw || ""), model: modelPart, address: d ? d.address : modelPart,
        effort: effortHits.length ? effortHits[effortHits.length - 1] : "unknown",
        plan, subscription: plan,
        provider: d ? (d.provider || d.engine || "unknown") : "unknown",
        engine: d ? (d.engine || "unknown") : item.engine,
        resource: d ? (d.resource || plan) : "unknown",
        priceClass: d ? (d.priceClass || d.price_class || "unknown") : "unknown",
        caps: d ? (d.caps || "unknown") : "unknown",
        goCost: d ? (d.goCost || null) : null,
        note: ""
      };
    }
    function presetDetailHtml(item) {
      const ALL_NODES = [...FORMA_NODES, "Plumb", "Extractor", "Describer", "Broker", "Archivist"];
      const rows = ALL_NODES.map((node) => {
        const raw = ((item.nodes || {})[node] || "\u2014");
        const serverD = item.nodeDetails && item.nodeDetails[node] ? item.nodeDetails[node] : null;
        const d = serverD && (serverD.model || serverD.address || serverD.plan) ? serverD : presetNodeFallback(item, node, raw);
        const modelText = d.address || d.model || raw;
        const go = d.goCost;
        const goText = go ? `<br><span class="dim" style="font-size:11px">Go: \u0432\u0445\u043e\u0434 ${go.input == null ? "\u2014" : "$" + go.input} \u00b7 \u043a\u044d\u0448 ${go.cache == null ? "\u2014" : "$" + go.cache} \u00b7 \u0432\u044b\u0445\u043e\u0434 ${go.output == null ? "\u2014" : "$" + go.output} /1M</span>` : "";
        const providerText = [d.provider, d.engine && d.engine !== d.provider ? d.engine : ""].filter(Boolean).join(" \u00b7 ");
        return `<tr><td class="node">${esc(node)}</td><td><span class="code">${esc(modelText)}</span>${d.note ? `<br><span class="dim" style="font-size:11px">${esc(d.note)}</span>` : ""}${d.raw && d.raw !== modelText ? `<br><span class="dim" style="font-size:11px">${esc(d.raw)}</span>` : ""}</td><td>${esc(d.effort || "\u2014")}</td><td>${esc(d.plan || d.subscription || "unknown")}</td><td>${esc(d.resource || "unknown")}${providerText ? `<br><span class="dim" style="font-size:11px">${esc(providerText)}</span>` : ""}</td><td>${esc(d.priceClass || d.price_class || "unknown")}</td><td>${esc(d.caps || "unknown")}${goText}</td></tr>`;
      }).join("");
      const variantLabel = FORMA_PRESET_LABELS[item.variant] || item.variant;
      return `
        <h2>${esc(item.title)} \u00b7 ${esc(variantLabel)}${item.active ? ` <span style="display:inline-block;background:rgba(76,194,126,0.25);color:var(--st-done);font-size:10px;font-weight:700;border-radius:999px;padding:1px 7px;margin-left:6px;text-transform:none;letter-spacing:0">\u0410\u041a\u0422\u0418\u0412\u0415\u041d</span>` : ""}</h2>
        <p class="dim" style="font-size:12px;margin:0 0 10px">\u0414\u0432\u0438\u0436\u043e\u043a: ${esc(item.title)}${item.enginePlan ? ` \u00b7 \u043f\u043b\u0430\u043d \u0434\u0432\u0438\u0436\u043a\u0430: ${esc(item.enginePlan)}` : ""}${item.label ? ` \u00b7 ${esc(item.label)}` : ""}</p>
        <div class="matrix-wrap"><table class="matrix-table" style="min-width:760px"><thead><tr><th>\u0423\u0437\u0435\u043b</th><th>\u041c\u043e\u0434\u0435\u043b\u044c</th><th>Effort</th><th>\u041f\u043e\u0434\u043f\u0438\u0441\u043a\u0430 / \u043f\u043b\u0430\u043d</th><th>\u0420\u0435\u0441\u0443\u0440\u0441 / \u043f\u0440\u043e\u0432\u0430\u0439\u0434\u0435\u0440</th><th>\u041a\u043b\u0430\u0441\u0441 \u0446\u0435\u043d\u044b</th><th>Caps</th></tr></thead><tbody>${rows}</tbody></table></div>
        <p class="dim" style="font-size:11.5px">\u0418\u0441\u0442\u043e\u0447\u043d\u0438\u043a: project/config/models.json (models[] + engines[]) \u0438 .zcode/.state/go-cost-models.json. \u041a\u043b\u0430\u0441\u0441 \u0446\u0435\u043d\u044b \u2014 \u043f\u043e\u0440\u044f\u0434\u043a\u043e\u0432\u044b\u0439 (subscription | metered | external | unknown), \u043d\u0435 \u0434\u043e\u043b\u043b\u0430\u0440\u044b; caps \u2014 \u043c\u0435\u0441\u044f\u0447\u043d\u044b\u0435 \u043f\u043e\u0442\u043e\u043b\u043a\u0438 OpenCode Go, \u0433\u0434\u0435 \u0435\u0441\u0442\u044c \u0432 \u043f\u0440\u0430\u0439\u0441\u0435, \u0438\u043d\u0430\u0447\u0435 unknown.</p>`;
    }
    function openPresetDetail(key) {
      const item = formaPresetIndex[key];
      if (!item) return;
      openPresetKey = key;
      openCode = null;
      openRoleKey = null;
      document.getElementById("modalCode").textContent = `${item.title} \u00b7 ${FORMA_PRESET_LABELS[item.variant] || item.variant}`;
      document.getElementById("modalBody").innerHTML = presetDetailHtml(item);
      document.getElementById("modalBody").scrollTop = 0;
      document.getElementById("modalOverlay").hidden = false;
    }
    const FORMA_SUBS = [
      { key: "main", label: "\u041c\u043e\u0434\u0435\u043b\u0438" },
      { key: "nodes", label: "\u0423\u0437\u043b\u044b" },
      { key: "roles", label: "\u0420\u043e\u043b\u0438" },
      { key: "routes", label: "\u041c\u0430\u0440\u0448\u0440\u0443\u0442\u044b" },
      { key: "laws", label: "\u0417\u0430\u043a\u043e\u043d\u044b" },
      { key: "skills", label: "\u0421\u043a\u0438\u043b\u043b\u044b" },
      { key: "mcp", label: "MCP \u041a\u043e\u043d\u043d\u0435\u043a\u0442\u043e\u0440\u044b" },
      { key: "settings", label: "\u041d\u0430\u0441\u0442\u0440\u043e\u0439\u043a\u0438" }
    ];
    function formaSubChipsHtml() {
      return `<div class="chips">${FORMA_SUBS.map((s) => { const lbl = t("forma.sub." + s.key); return `<button class="chip${formaSub === s.key ? " on" : ""}" data-forma-sub="${esc(s.key)}">${esc(lbl === "forma.sub." + s.key ? s.label : lbl)}</button>`; }).join("")}</div>`;
    }
    function formaEngineChipsHtml(engines, cur) {
      return `<div class="chips">${engines.map((e) => `<button class="chip${e.engine === cur.engine ? " on" : ""}" data-forma-engine="${esc(e.engine)}">${esc(e.title)}</button>`).join("")}</div>`;
    }
    function formaCurEngine(engines) {
      if (!engines.length) return null;
      if (!engines.some((e) => e.engine === formaEngineSel)) formaEngineSel = engines[0].engine;
      return engines.find((e) => e.engine === formaEngineSel) || engines[0];
    }
    function formaModelModalities(m) {
      const kind = String((m && m.kind) || "").toLowerCase();
      const strengths = String((m && m.strengths) || "").toLowerCase();
      const parts = [];
      const add = (x) => { if (!parts.includes(x)) parts.push(x); };
      if (kind === "text" || kind === "code" || kind === "image" || kind === "multimodal") add("\u0442\u0435\u043a\u0441\u0442");
      if (kind === "code" || strengths.includes("code")) add("\u043a\u043e\u0434");
      if (kind === "image" || kind === "multimodal" || strengths.includes("vision") || strengths.includes("image-caption") || strengths.includes("multimodal")) add("\u0444\u043e\u0442\u043e/\u0438\u0437\u043e\u0431\u0440\u0430\u0436\u0435\u043d\u0438\u044f");
      if (kind === "video" || strengths.includes("video")) add("\u0432\u0438\u0434\u0435\u043e");
      if (kind === "embedding" || strengths.includes("embedding")) add("\u044d\u043c\u0431\u0435\u0434\u0434\u0438\u043d\u0433\u0438");
      return parts.length ? parts.join(", ") : "unknown";
    }
    function formaBrokerModels(arsenal) {
      const notQoder = (m) => m && m.address && m.engine !== "qoder" && !String(m.address).toLowerCase().startsWith("qoder/") && !String(m.address).toLowerCase().startsWith("qoder:");
      const raw = (Array.isArray(arsenal.brokerModels) && arsenal.brokerModels.length)
        ? arsenal.brokerModels.filter(notQoder)
        : (Array.isArray(arsenal.modelCatalog) ? arsenal.modelCatalog : []).filter((m) => notQoder(m) && m.status === "available");
      const envMap = new Map(((arsenal && arsenal.envKeys) || []).map((k) => [k.name, !!k.set]));
      const hasKey = (k) => !!envMap.get(k);
      const normalize = (m) => {
        const addr = String(m.address || "").toLowerCase();
        const eng = String(m.engine || "").toLowerCase();
        const planRaw = String(m.plan || m.subscription || "").trim();
        const planLow = planRaw.toLowerCase();
        let cls;
        if (planLow.includes("zai") || addr.includes("zai-")) {
          cls = { groupOrder: 1, subOrder: 0, groupLabel: "1. ZAI (\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430)", plan: planRaw && planLow !== "unknown" ? planRaw : "ZAI Coding Plan", priceClass: "subscription", verified: "\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430 ZAI \u00b7 \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d\u0430" };
        } else if (planLow.includes("opencode") || eng === "opencode" || eng === "dsh" || addr.startsWith("opencode-go") || addr.startsWith("opencode/")) {
          cls = { groupOrder: 2, subOrder: 0, groupLabel: "2. OpenCode (\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430)", plan: "OpenCode Go", priceClass: "subscription", verified: "\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430 OpenCode Go \u00b7 \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d\u0430" };
        } else if (eng === "antigravity" || eng === "agents" || eng === "gemini" || addr.startsWith("antigravity/") || addr.startsWith("agents/") || addr.startsWith("gemini-")) {
          cls = { groupOrder: 3, subOrder: 0, groupLabel: "3. Google (Antigravity)", plan: "Google (Antigravity)", priceClass: "subscription", verified: "\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430 Google \u00b7 \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d\u0430" };
        } else if (eng === "openrouter" || addr.startsWith("openrouter:")) {
          cls = { groupOrder: 4, subOrder: 0, groupLabel: "4. OpenRouter (API)", plan: "OpenRouter API", priceClass: "external", verified: hasKey("OPENROUTER_API_KEY") ? "OPENROUTER_API_KEY \u00b7 \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d" : "OPENROUTER_API_KEY \u00b7 \u043d\u0435 \u0437\u0430\u0434\u0430\u043d" };
        } else if (eng === "typesafe" || addr.startsWith("typesafe:")) {
          cls = { groupOrder: 5, subOrder: 1, groupLabel: "5. \u041f\u0440\u044f\u043c\u044b\u0435 API (.env)", plan: "TypeSafe API", priceClass: "external", verified: hasKey("TYPESAFE_API_KEY") ? "TYPESAFE_API_KEY \u00b7 \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d" : "TYPESAFE_API_KEY \u00b7 \u043d\u0435 \u0437\u0430\u0434\u0430\u043d" };
        } else if (eng === "subq" || addr.startsWith("subq:")) {
          cls = { groupOrder: 5, subOrder: 2, groupLabel: "5. \u041f\u0440\u044f\u043c\u044b\u0435 API (.env)", plan: "SubQ API", priceClass: "external", verified: hasKey("SUBQ_API_KEY") ? "SUBQ_API_KEY \u00b7 \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d" : "SUBQ_API_KEY \u00b7 \u043d\u0435 \u0437\u0430\u0434\u0430\u043d" };
        } else if (eng === "deepseek" || addr.startsWith("deepseek/")) {
          cls = { groupOrder: 5, subOrder: 3, groupLabel: "5. \u041f\u0440\u044f\u043c\u044b\u0435 API (.env)", plan: "DeepSeek API", priceClass: "metered", verified: hasKey("DEEPSEEK_API_KEY") ? "DEEPSEEK_API_KEY \u00b7 \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d" : "DEEPSEEK_API_KEY \u00b7 \u043d\u0435 \u0437\u0430\u0434\u0430\u043d" };
        } else if (eng === "tokenator" || addr.startsWith("tokenator:")) {
          cls = { groupOrder: 5, subOrder: 4, groupLabel: "5. \u041f\u0440\u044f\u043c\u044b\u0435 API (.env)", plan: "Tokenator API", priceClass: "metered", verified: hasKey("TOKENATOR_API_KEY") ? "TOKENATOR_API_KEY \u00b7 \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d" : "TOKENATOR_API_KEY \u00b7 \u043d\u0435 \u0437\u0430\u0434\u0430\u043d" };
        } else if (eng === "qwen" || addr.startsWith("qwen/") || addr.startsWith("qwen-subscription/")) {
          cls = { groupOrder: 5, subOrder: 5, groupLabel: "5. \u041f\u0440\u043e\u0447\u0438\u0435 \u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0438 / API", plan: "Qwen (\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430)", priceClass: "subscription", verified: "\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430 Qwen \u00b7 \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d\u0430" };
        } else {
          cls = { groupOrder: 5, subOrder: 9, groupLabel: "5. \u041f\u0440\u044f\u043c\u044b\u0435 API (.env)", plan: planRaw && planLow !== "unknown" ? planRaw : (m.engine || "API"), priceClass: m.priceClass && m.priceClass !== "unknown" ? m.priceClass : "external", verified: "\u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d\u043e \u0432 \u0440\u0435\u0435\u0441\u0442\u0440\u0435" };
        }
        return { ...m, ...cls, subscription: cls.plan, resource: cls.plan };
      };
      return raw.map(normalize).sort((a, b) => (a.groupOrder - b.groupOrder) || (a.subOrder - b.subOrder) || String(a.address || "").localeCompare(String(b.address || "")));
    }
    function renderFormaMain(forma) {
      const arsenal = forma.arsenal || null;
      if (!arsenal) return `<div class="empty">\u0410\u0440\u0441\u0435\u043d\u0430\u043b \u043d\u0435 \u043f\u043e\u043b\u0443\u0447\u0435\u043d: models.json \u043f\u0440\u043e\u0435\u043a\u0442\u0430 \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d</div>`;
      const rows = formaBrokerModels(arsenal);
      const priceLabel = (pc) => ({ subscription: "\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430", metered: "metered \u00b7 \u043f\u043e \u0442\u043e\u043a\u0435\u043d\u0430\u043c", external: "external \u00b7 \u0432\u043d\u0435\u0448\u043d\u0438\u0439 API", unknown: "unknown" }[String(pc || "unknown").toLowerCase()] || String(pc || "unknown"));
      const rowHtml = (m, i) => {
        const plan = String(m.plan || m.subscription || m.resource || "unknown");
        const priceClass = String(m.priceClass || m.price_class || "unknown");
        const resource = m.resource && String(m.resource) !== plan ? `<br><span class="dim" style="font-size:11px">${esc(m.resource)}</span>` : "";
        const providerBits = [m.provider, m.engine, m.transport].filter(Boolean).filter((v, idx, arr) => arr.indexOf(v) === idx).join(" \u00b7 ");
        const kindTxt = String(m.kind || "unknown");
        const tierTxt = String(m.tier || "unknown");
        const strengthsTxt = String(m.strengths || "").trim();
        const descFallback = `${kindTxt === "unknown" ? "\u041c\u043e\u0434\u0435\u043b\u044c" : "\u041c\u043e\u0434\u0435\u043b\u044c (" + kindTxt + ")"} \u00b7 tier ${tierTxt}${strengthsTxt && strengthsTxt !== "unknown" ? " \u00b7 \u0441\u0438\u043b\u044c\u043d\u044b\u0435 \u0441\u0442\u043e\u0440\u043e\u043d\u044b: " + strengthsTxt : ""} \u2014 \u0438\u0441\u043f\u043e\u043b\u044c\u0437\u0443\u0439\u0442\u0435 \u0434\u043b\u044f \u0437\u0430\u0434\u0430\u0447 \u0435\u0451 \u043f\u0440\u043e\u0444\u0438\u043b\u044f \u0438\u0437 \u043a\u043e\u043b\u043e\u043d\u043a\u0438 \u00ab\u0425\u0430\u0440\u0430\u043a\u0442\u0435\u0440\u0438\u0441\u0442\u0438\u043a\u0438\u00bb.`;
        const desc = String(m.description || "").trim() || descFallback;
        const rates = m.goCost || m.rates || null;
        const ratesTxt = rates ? `<br><span class="dim" style="font-size:11px">\u043f\u0440\u0430\u0439\u0441: \u0432\u0445\u043e\u0434 ${rates.input == null ? "\u2014" : "$" + rates.input} \u00b7 \u043a\u044d\u0448 ${rates.cache == null ? "\u2014" : "$" + rates.cache} \u00b7 \u0432\u044b\u0445\u043e\u0434 ${rates.output == null ? "\u2014" : "$" + rates.output} /1M</span>` : "";
        const capsTxt = m.caps && m.caps !== "unknown" ? `<br><span class="dim" style="font-size:11px">caps: ${esc(m.caps)}</span>` : "";
        const limitsTxt = String(m.limits || "").trim();
        const chars = [
          `<span class="dim">\u043c\u043e\u0434\u0430\u043b\u044c\u043d\u043e\u0441\u0442\u0438:</span> ${esc(formaModelModalities(m))} <span class="dim">(kind ${esc(kindTxt)}, tier ${esc(tierTxt)})</span>`,
          `<span class="dim">strengths:</span> ${esc(strengthsTxt || "unknown")}`,
          `<span class="dim">\u0443\u0441\u0438\u043b\u0438\u044f:</span> ${esc(String(m.levels || "").trim() || "unknown")}`,
          `<span class="dim">\u043b\u0438\u043c\u0438\u0442\u044b:</span> ${esc(limitsTxt || m.caps || "unknown")}${capsTxt}${ratesTxt}`
        ].join("<br>");
        const verTxt = m.verified ? `<br><span style="font-size:11px;color:#4ade80">${esc(m.verified)}</span>` : "";
        return `<tr><td class="node">${i + 1}</td><td><b>${esc(plan)}</b><br><span class="dim" style="font-size:11px">${esc(priceLabel(priceClass))}</span>${verTxt}${resource}</td><td><span class="code">${esc(m.address || "")}</span>${providerBits ? `<br><span class="dim" style="font-size:11px">${esc(providerBits)}</span>` : ""}</td><td>${esc(desc)}</td><td>${chars}</td></tr>`;
      };
      const tableHtml = rows.length ? `<div class="matrix-wrap"><table class="matrix-table" style="min-width:1080px"><thead><tr><th>\u2116</th><th>\u041f\u043e\u0434\u043f\u0438\u0441\u043a\u0430</th><th>\u041c\u043e\u0434\u0435\u043b\u044c</th><th>\u041e\u043f\u0438\u0441\u0430\u043d\u0438\u0435</th><th>\u0425\u0430\u0440\u0430\u043a\u0442\u0435\u0440\u0438\u0441\u0442\u0438\u043a\u0438</th></tr></thead><tbody>${rows.map(rowHtml).join("")}</tbody></table></div>` : `<div class="empty">\u0414\u043e\u0441\u0442\u0443\u043f\u043d\u044b\u0445 \u043c\u043e\u0434\u0435\u043b\u0435\u0439 \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u043e: models.json \u0431\u0435\u0437 \u0441\u0442\u0440\u043e\u043a \u0441\u043e \u0441\u0442\u0430\u0442\u0443\u0441\u043e\u043c \u00abavailable\u00bb (\u0431\u0435\u0437 qoder)</div>`;
      return `
        ${formaArsenalHtml(arsenal)}
        <div class="sec-title">\u041c\u043e\u0434\u0435\u043b\u0438 \u0411\u0440\u043e\u043a\u0435\u0440\u0430 \u00b7 ${rows.length}</div>
        <p class="dim" style="font-size:12.5px;margin:0 0 10px">\u0422\u0430\u0431\u043b\u0438\u0446\u0430 \u0411\u0440\u043e\u043a\u0435\u0440\u0430: \u0442\u043e\u043b\u044c\u043a\u043e \u0434\u043e\u0441\u0442\u0443\u043f\u043d\u044b\u0435/\u0438\u0441\u043f\u043e\u043b\u044c\u0437\u0443\u0435\u043c\u044b\u0435 \u043c\u043e\u0434\u0435\u043b\u0438 \u043f\u0440\u043e\u0435\u043a\u0442\u0430 \u2014 \u0441\u0442\u0440\u043e\u043a\u0438 \u00abavailable\u00bb \u0438\u0437 project/config/models.json (\u0432\u043a\u043b\u044e\u0447\u0430\u044f \u043f\u043e\u0434\u043f\u0438\u0441\u043d\u044b\u0435, \u0431\u0435\u0437 qoder), \u043f\u043b\u044e\u0441 \u0431\u0435\u0441\u043f\u043b\u0430\u0442\u043d\u044b\u0435 \u043c\u043e\u0434\u0435\u043b\u0438 OpenCode Go \u0438\u0437 .zcode/.state/go-cost-models.json (\u043d\u0430\u043f\u0440\u0438\u043c\u0435\u0440 opencode-go/muse-ember-1.1-free). \u041a\u043b\u0430\u0441\u0441 \u0446\u0435\u043d\u044b \u0432 \u043a\u043e\u043b\u043e\u043d\u043a\u0435 \u00ab\u041f\u043e\u0434\u043f\u0438\u0441\u043a\u0430\u00bb \u2014 \u043f\u043e\u0440\u044f\u0434\u043a\u043e\u0432\u044b\u0439 (\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430 / metered / external), \u043d\u0435 \u0434\u043e\u043b\u043b\u0430\u0440\u044b; \u0442\u043e\u0447\u043d\u044b\u0439 \u043f\u0440\u0430\u0439\u0441, strengths, \u0443\u0440\u043e\u0432\u043d\u0438 \u0443\u0441\u0438\u043b\u0438\u0439 \u0438 \u043b\u0438\u043c\u0438\u0442\u044b/\u043a\u043e\u043d\u0442\u0435\u043a\u0441\u0442 \u2014 \u0432 \u043a\u043e\u043b\u043e\u043d\u043a\u0435 \u00ab\u0425\u0430\u0440\u0430\u043a\u0442\u0435\u0440\u0438\u0441\u0442\u0438\u043a\u0438\u00bb, \u0433\u0434\u0435 \u043e\u043d\u0438 \u0438\u0437\u0432\u0435\u0441\u0442\u043d\u044b \u0438\u0437 \u0440\u0435\u0435\u0441\u0442\u0440\u0430.</p>
        ${tableHtml}
        <p class="dim" style="font-size:11.5px">\u0418\u0441\u0442\u043e\u0447\u043d\u0438\u043a: project/config/models.json (models[], status \u00abavailable\u00bb, \u0431\u0435\u0437 qoder) \u0438 .zcode/.state/go-cost-models.json (\u0431\u0435\u0441\u043f\u043b\u0430\u0442\u043d\u044b\u0435 \u043f\u043e\u0434\u043f\u0438\u0441\u043d\u044b\u0435 \u043c\u043e\u0434\u0435\u043b\u0438 Go). \u00abunknown\u00bb \u0437\u043d\u0430\u0447\u0438\u0442, \u0447\u0442\u043e \u0438\u0441\u0442\u043e\u0447\u043d\u0438\u043a \u044d\u0442\u043e\u0433\u043e \u043f\u043e\u043b\u044f \u043d\u0435 \u0434\u0430\u0451\u0442, \u2014 \u043d\u0435 \u0432\u044b\u0434\u0443\u043c\u043a\u0430.</p>`;
    }
    // AGENTS.md \u00a71 values arrive in English; the locale dictionary carries every one of them (all five nodes).
    const PAIR_VALUE_KEYS = {
      "beautifully": "pair.beautifully", "justly": "pair.justly", "generalization": "pair.generalization",
      "simply": "pair.simply", "completely": "pair.completely", "omission": "pair.omission",
      "naturally": "pair.naturally", "lawfully": "pair.lawfully", "distortion": "pair.distortion",
      "honestly": "pair.honestly", "humanely": "pair.humanely", "substitution": "pair.substitution",
      "individually": "pair.individually", "the true path": "pair.true_path",
      "map isn't the territory": "pair.map_not_territory"
    };
    function pairValue(v) {
      const raw = String(v ?? "").trim();
      const key = PAIR_VALUE_KEYS[raw.toLowerCase()];
      if (!key) return raw;
      const tr = t(key);
      return tr === key ? raw : tr;
    }
    // Column order (kit): Node \u2192 Judges \u2192 Collapses into (degradation) \u2192 Decides the next cycle.
    function pairsTableHtml(pairs) {
      if (!pairs || !pairs.length) return "";
      return `
        <div class="sec-title">${esc(t("pairs.title"))}</div>
        <div class="matrix-wrap"><table class="matrix-table"><thead><tr><th>${esc(t("pairs.node"))}</th><th>${esc(t("pairs.judges"))}</th><th>${esc(t("pairs.collapses"))}</th><th>${esc(t("pairs.decides"))}</th><th>${esc(t("pairs.mood"))}</th><th>${esc(t("pairs.feeling"))}</th></tr></thead><tbody>
        ${pairs.map((p) => `<tr><td class="node">${esc(p.node)}</td><td>${esc(pairValue(p.judges))}</td><td>${esc(pairValue(p.collapses))}</td><td>${esc(pairValue(p.decides))}</td><td>${esc(t("pair.mood." + p.node))}</td><td>${esc(t("pair.feeling." + p.node))}</td></tr>`).join("")}
        </tbody></table></div>`;
    }
    function renderFormaNodes(forma) {
      const engines = forma.engines || [];
      const arsenal = forma.arsenal || null;
      formaRoleIndex = [];
      const engineList = engines.slice();
      const hasEng = (id) => engineList.some((e) => e.engine === id || (id === "gemini" && e.engine === "agents"));
      for (const hp of ((arsenal && arsenal.harnessPresets) || [])) {
        if (!hasEng(hp.engine)) {
          engineList.push({
            engine: hp.engine,
            dir: hp.engine === "gemini" ? ".agents" : "." + hp.engine,
            title: hp.title || hp.engine,
            nodes: [],
            rolesMissing: false
          });
        }
      }
      const shownEngines = formaHarnessFilter === "all"
        ? engineList
        : engineList.filter((e) => e.engine === formaHarnessFilter || (formaHarnessFilter === "gemini" && e.engine === "agents"));
      const engineBlocks = shownEngines.map((eng) => {
        const nodes = (eng.nodes || []).slice();
        const engKey = eng.engine === "agents" ? "gemini" : eng.engine;
        const hp = ((arsenal && arsenal.harnessPresets) || []).find((p) => p.engine === engKey);
        const activeVar = hp && hp.variants ? (hp.variants[hp.active] || hp.variants.default) : null;
        for (const label of FORMA_NODES) {
          if (!nodes.some((n) => String(n.name || "").toLowerCase() === label.toLowerCase())) {
            const spec = activeVar && activeVar.nodes ? String(activeVar.nodes[label] || "") : "";
            const mEff = /\(([^)]+)\)\s*$/.exec(spec);
            nodes.push({
              name: label,
              file: `${eng.dir === ".agents" ? ".agents/plugins/forma/agents" : eng.dir + "/agents"}/${label.toLowerCase()}.md`,
              model: spec ? spec.replace(/\s*\([^)]+\)\s*$/, "").trim() : "unknown",
              tier: "standard",
              effort: mEff ? mEff[1].trim() : (label === "Run" ? "low" : "medium"),
              skills: ["caveman"],
              connectors: [],
              toolCount: 0,
              description: `${label} (${eng.title}) \u2014 ${spec || "\u0430\u043a\u0442\u0438\u0432\u043d\u044b\u0439 \u0443\u0437\u0435\u043b"}`
            });
          }
        }
        const HELPER_NODES = [
          { name: "Plumb", file: "plumb.md", model: "typesafe:jev-latest", tier: "light", effort: "low", skills: ["caveman"], description: "Plumb \u2014 role-fit and task-clarity scoring via /v1/systemone" },
          { name: "Extractor", file: "extractor.md", model: "gemini-flash-lite", tier: "light", effort: "low", skills: ["caveman"], description: "Extractor \u2014 draft text extraction, fact harvesting, and knowledge graphs" },
          { name: "Describer", file: "asset-describer.md", model: "opencode/subq-savant-1.4-free", tier: "light", effort: "low", skills: ["caveman"], description: "Describer \u2014 visual asset captioning and image descriptions" },
          { name: "Broker", file: "broker.md", model: "openrouter:deepseek/deepseek-v4-flash", tier: "light", effort: "low", skills: ["caveman"], description: "Broker \u2014 resource inventory, availability/latency checks, and price-vs-value" },
          { name: "Archivist", file: "archivist.md", model: "opencode/subq-savant-1.4", tier: "heavy", effort: "high", skills: ["caveman"], description: "Archivist \u2014 full-corpus documentation audit, deduplication, and structuring" }
        ];
        for (const h of HELPER_NODES) {
          if (!nodes.some((n) => String(n.name || "").toLowerCase() === h.name.toLowerCase())) {
            nodes.push({
              name: h.name,
              file: `${eng.dir === ".agents" ? ".agents/plugins/forma/agents" : eng.dir + "/agents"}/${h.file}`,
              model: h.model,
              tier: h.tier,
              effort: h.effort,
              skills: h.skills,
              connectors: [],
              toolCount: 0,
              description: h.description
            });
          }
        }
        const ALL_NODE_ORDER = [...FORMA_NODES, "Plumb", "Extractor", "Describer", "Broker", "Archivist"];
        const orderIdx = (n) => { const i = ALL_NODE_ORDER.indexOf(n.name); return i >= 0 ? i : 99; };
        nodes.sort((a, b) => orderIdx(a) - orderIdx(b));
        const cards = eng.rolesMissing
          ? `<div class="empty">\u041a\u0430\u0442\u0430\u043b\u043e\u0433 \u0440\u043e\u043b\u0435\u0439 \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d (${esc(eng.dir || "")})</div>`
          : `<div class="forma-grid">${nodes.map((r) => { const idx = formaRoleIndex.push({ engine: eng.title, row: r }) - 1; return formaRoleCard(r, idx); }).join("")}</div>`;
        return `<div class="sec-title">\u0423\u0437\u043b\u044b \u00b7 ${esc(eng.title)} (${nodes.length})</div>${cards}`;
      }).join("");
      return `
        <p class="dim" style="font-size:12.5px;margin:0 0 10px">\u0420\u0435\u0436\u0438\u043c\u044b \u0438 \u043c\u043e\u0434\u0435\u043b\u0438 \u0434\u0435\u0441\u044f\u0442\u0438 \u0443\u0437\u043b\u043e\u0432 \u0438 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432 \u043f\u043e \u0434\u0432\u0438\u0436\u043a\u0430\u043c \u2014 \u0442\u0440\u0438 \u043f\u0440\u0435\u0441\u0435\u0442\u0430 \u0438 \u043a\u0430\u0441\u0442\u043e\u043c\u043d\u044b\u0439 \u0432\u0430\u0440\u0438\u0430\u043d\u0442 \u0438\u0437 \u043d\u0430\u0441\u0442\u0440\u043e\u0435\u043a \u043f\u0440\u043e\u0435\u043a\u0442\u0430, \u0430 \u0442\u0430\u043a\u0436\u0435 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438 \u0443\u0437\u043b\u043e\u0432 \u0438 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432.</p>
        ${formaPresetMatrixHtml(arsenal)}
        ${engineBlocks || `<div class="empty">\u041d\u0435\u0442 \u0443\u0437\u043b\u043e\u0432 \u0434\u043b\u044f \u0432\u044b\u0431\u0440\u0430\u043d\u043d\u043e\u0433\u043e \u0434\u0432\u0438\u0436\u043a\u0430</div>`}`;
    }
    function renderFormaRoles(forma) {
      const engines = forma.engines || [];
      const cur = formaCurEngine(engines);
      if (!cur) return `<div class="empty">\u041a\u0430\u0442\u0430\u043b\u043e\u0433 \u0434\u0432\u0438\u0436\u043a\u043e\u0432 \u043f\u0443\u0441\u0442: \u043d\u0438 \u0443 \u043e\u0434\u043d\u043e\u0433\u043e \u0434\u0432\u0438\u0436\u043a\u0430 \u043f\u0440\u043e\u0435\u043a\u0442\u0430 \u043d\u0435\u0442 formaRoles</div>`;
      if (cur.rolesMissing) return `${formaEngineChipsHtml(engines, cur)}<div class="empty">\u041a\u0430\u0442\u0430\u043b\u043e\u0433 \u0440\u043e\u043b\u0435\u0439 \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d (${esc(cur.dir || "")})</div>`;
      formaRoleIndex = [];
      const cards = (cur.runRoles || []).map((r) => { const idx = formaRoleIndex.push({ engine: cur.title, row: r }) - 1; return formaRoleCard(r, idx); }).join("");
      return `
        <p class="dim" style="font-size:12.5px;margin:0 0 10px">\u041a\u0430\u0442\u0430\u043b\u043e\u0433 \u0440\u043e\u043b\u0435\u0439 Run \u0434\u0432\u0438\u0436\u043a\u0430 ${esc(cur.title)}: \u043c\u0438\u043d\u0438-\u0440\u0435\u0437\u044e\u043c\u0435 \u0441\u043e \u0441\u043f\u0435\u0446\u0438\u0430\u043b\u0438\u0437\u0430\u0446\u0438\u0435\u0439 \u00abWhen to take\u00bb \u0438 \u0441\u043a\u0438\u043b\u043b\u0430\u043c\u0438 \u0438\u0437 frontmatter \u0440\u043e\u043b\u0438. \u041a\u043b\u0438\u043a \u043f\u043e \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0435 \u043e\u0442\u043a\u0440\u044b\u0432\u0430\u0435\u0442 \u043f\u043e\u043b\u043d\u043e\u0435 \u0440\u0435\u0437\u044e\u043c\u0435 \u0440\u0430\u0431\u043e\u0442\u043d\u0438\u043a\u0430: \u0447\u0442\u043e \u0431\u0435\u0440\u0451\u0442, \u0447\u0442\u043e \u043d\u0435 \u0431\u0435\u0440\u0451\u0442, \u0438\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442\u044b, MCP, \u0433\u0440\u0430\u043d\u0438\u0446\u044b.</p>
        ${formaEngineChipsHtml(engines, cur)}
        ${formaRunNoteHtml(cur.runNote)}
        <div class="sec-title">\u0420\u043e\u043b\u0438 Run \u00b7 ${(cur.runRoles || []).length}</div>
        ${cards ? `<div class="role-grid">${cards}</div>` : `<div class="empty">\u0420\u043e\u043b\u0435\u0439 Run \u043d\u0435\u0442</div>`}`;
    }
    function renderFormaRoutes(forma) {
      const extra = forma.extra || null;
      const reg = (extra && extra.routes) || {};
      const routes = (reg.routes && reg.routes.length ? reg.routes : Object.keys(ROUTE_NAMES).filter((k) => k.startsWith("route-")).map((k) => ({ code: k, key: "", name: ROUTE_NAMES[k], desc: "" })));
      const overs = (reg.overs && reg.overs.length ? reg.overs : Object.keys(ROUTE_NAMES).filter((k) => k.startsWith("over-")).map((k) => ({ code: k, key: "", name: ROUTE_NAMES[k], desc: "" })));
      const row = (r) => `<tr><td class="node">${esc(r.code)}</td><td>${r.key ? `<span class="code">${esc(r.key)}</span>` : ""}</td><td><b>${esc(r.name || ROUTE_NAMES[r.code] || "")}</b></td><td>${esc(r.desc || "")}</td></tr>`;
      return `
        <p class="dim" style="font-size:12.5px;margin:0 0 10px">\u041c\u0430\u0440\u0448\u0440\u0443\u0442\u044b \u0438 \u043e\u0432\u0435\u0440\u043b\u0435\u0438 \u043f\u0440\u043e\u0442\u043e\u043a\u043e\u043b\u0430 \u2014 \u0440\u0435\u0435\u0441\u0442\u0440 NAMES.md (\u043a\u043e\u0434 \u00b7 \u043a\u043b\u044e\u0447 \u00b7 \u0438\u043c\u044f \u00b7 \u043a\u043e\u0433\u0434\u0430 \u0432\u044b\u0433\u043e\u0434\u0435\u043d). \u041f\u043e\u043b\u043d\u044b\u0439 \u0445\u043e\u0434 \u043a\u0440\u0443\u0433\u0430 \u2014 route-7; route-0\u2026route-5 \u043e\u0442\u043a\u0440\u044b\u0432\u0430\u044e\u0442\u0441\u044f \u043e\u0434\u043e\u0431\u0440\u0435\u043d\u0438\u0435\u043c \u043f\u044f\u0442\u0438 \u043f\u043e\u043b\u0435\u0439 \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u043e\u043c.</p>
        <div class="sec-title">\u041c\u0430\u0440\u0448\u0440\u0443\u0442\u044b route-0\u2026route-8</div>
        <div class="matrix-wrap"><table class="matrix-table"><thead><tr><th>\u041a\u043e\u0434</th><th>\u041a\u043b\u044e\u0447</th><th>\u0418\u043c\u044f</th><th>\u041a\u043e\u0433\u0434\u0430</th></tr></thead><tbody>${routes.map(row).join("")}</tbody></table></div>
        <div class="sec-title">\u041e\u0432\u0435\u0440\u043b\u0435\u0438 over-1\u2026over-4</div>
        <div class="matrix-wrap"><table class="matrix-table"><thead><tr><th>\u041a\u043e\u0434</th><th>\u041a\u043b\u044e\u0447</th><th>\u0418\u043c\u044f</th><th>\u0427\u0442\u043e \u0437\u0430\u043c\u0435\u043d\u044f\u0435\u0442 / \u043a\u043e\u0433\u0434\u0430 \u0432\u044b\u0433\u043e\u0434\u0435\u043d</th></tr></thead><tbody>${overs.map((r) => `<tr><td class="node">${esc(r.code)}</td><td>${r.key ? `<span class="code">${esc(r.key)}</span>` : ""}</td><td><b>${esc(r.name || ROUTE_NAMES[r.code] || "")}</b></td><td>${r.replaces ? `<span class="dim">${esc(r.replaces)} \u00b7 </span>` : ""}${esc(r.desc || "")}</td></tr>`).join("")}</tbody></table></div>`;
    }
    function renderNodeLawCard(item) {
      const badgeKind = item.kind === "helper" ? "\u041f\u043e\u043c\u043e\u0449\u043d\u0438\u043a" : "\u0423\u0437\u0435\u043b";
      const skills = (item.skills || []).length ? item.skills.map((s) => `<span class="tag">${esc(s)}</span>`).join("") : `<span class="dim">\u2014</span>`;
      const mirrors = (item.mirrors || []).length ? `<div class="dim" style="font-size:11px;margin-top:4px">\u0417\u0435\u0440\u043a\u0430\u043b\u0430: ${esc(item.mirrors.join(", "))}</div>` : "";
      const cList = (item.constructive || []);
      const dList = (item.disciplinary || []);
      const enfBox = (cList.length || dList.length) ? `
        <div class="grid2" style="margin:10px 0">
          <div style="background:rgba(16,185,129,0.06);border:1px solid rgba(16,185,129,0.28);border-radius:6px;padding:8px 10px">
            <div style="font-size:11px;font-weight:700;color:#4ade80;margin-bottom:4px">\u041a\u041e\u041d\u0421\u0422\u0420\u0423\u041a\u0422\u0418\u0412 (\u0421\u041a\u0420\u0418\u041f\u0422\u042b / \u0425\u0423\u041a\u0418 / \u0413\u0415\u0419\u0422\u042b)</div>
            ${cList.length ? `<ul style="margin:0 0 0 16px;font-size:11.5px">${cList.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : `<div class="dim" style="font-size:11.5px">\u041d\u0435\u0442 \u0436\u0451\u0441\u0442\u043a\u043e\u0433\u043e \u043a\u043e\u043d\u0441\u0442\u0440\u0443\u043a\u0442\u0438\u0432\u043d\u043e\u0433\u043e \u043a\u043e\u043d\u0442\u0440\u043e\u043b\u044f</div>`}
          </div>
          <div style="background:rgba(245,158,11,0.06);border:1px solid rgba(245,158,11,0.28);border-radius:6px;padding:8px 10px">
            <div style="font-size:11px;font-weight:700;color:#fbbf24;margin-bottom:4px">\u0414\u0418\u0421\u0426\u0418\u041f\u041b\u0418\u041d\u0410 (\u041f\u041e \u0418\u041d\u0421\u0422\u0420\u0423\u041a\u0426\u0418\u0418)</div>
            ${dList.length ? `<ul style="margin:0 0 0 16px;font-size:11.5px">${dList.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : `<div class="dim" style="font-size:11.5px">\u2014</div>`}
          </div>
        </div>` : "";
      const onDemand = (item.onDemand || []).length ? `
        <h4>\u0423\u043f\u0440\u0430\u0432\u043b\u044f\u044e\u0449\u0438\u0435 \u0444\u0430\u0439\u043b\u044b \u043f\u043e \u0441\u043e\u0431\u044b\u0442\u0438\u044e \u00b7 on-demand (${item.onDemand.length})</h4>
        ${item.onDemand.map((d) => d.body
          ? `<details class="law-acc"><summary><span><code>${esc(d.name)}</code>${d.heading ? ` \u2014 ${esc(d.heading)}` : ""}</span><span class="law-meta"><span class="code">${esc(d.file)}</span></span></summary><div class="law-acc-body md">${mdToHtml(d.body)}</div></details>`
          : `<div class="node-row-x"><code>${esc(d.file)}</code>${d.heading ? ` \u2014 ${esc(d.heading)}` : ""}</div>`).join("")}` : "";
      const secHtml = (item.sections || []).map((s) => `<h3>${esc(s.title)}</h3>${mdToHtml(s.body)}`).join("");
      const introHtml = item.intro ? mdToHtml(item.intro) : (item.description ? `<p>${esc(item.description)}</p>` : "");
      return `
        <details class="law-acc" open>
          <summary>
            <span>${esc(item.name)} <span class="law-badge">${esc(badgeKind)}</span>${item.omitClaudeMd ? ` <span class="law-badge iso">omitClaudeMd: true</span>` : ""}</span>
            <span class="law-meta">
              <span class="code">${esc(item.file || "")}</span>
              ${item.model && item.model !== "unknown" ? `<span>\u00b7 ${esc(item.model)}</span>` : ""}
              ${item.effort && item.effort !== "unknown" ? `<span>\u00b7 effort: ${esc(item.effort)}</span>` : ""}
            </span>
          </summary>
          <div class="law-acc-body md">
            ${item.description ? `<p class="dim" style="margin-top:0">${esc(item.description)}</p>` : ""}
            <div style="margin-bottom:8px;font-size:12px"><span class="dim">\u0421\u043a\u0438\u043b\u043b\u044b:</span> <span class="tags">${skills}</span>${mirrors}</div>
            ${enfBox}
            ${introHtml}
            ${secHtml}
            ${onDemand}
          </div>
        </details>`;
    }
    function renderEnforcementHtml(enf) {
      if (!enf) return "";
      const stateBadge = (st) => {
        const map = {
          platform: ["#4ade80", "rgba(16,185,129,0.14)", "\u043a\u043e\u043d\u0441\u0442\u0440\u0443\u043a\u0442\u0438\u0432 (\u0445\u0443\u043a)"],
          ready: ["#fbbf24", "rgba(245,158,11,0.14)", "\u0433\u043e\u0442\u043e\u0432, \u043d\u043e \u043d\u0435 \u043f\u043e\u0434\u043a\u043b\u044e\u0447\u0451\u043d"],
          discipline: ["#fb923c", "rgba(249,115,22,0.14)", "\u0442\u043e\u043b\u044c\u043a\u043e \u0434\u0438\u0441\u0446\u0438\u043f\u043b\u0438\u043d\u0430"],
          absent: ["#f87171", "rgba(239,68,68,0.14)", "\u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442"],
          dormant: ["#9ca3af", "rgba(156,163,175,0.12)", "dormant"]
        };
        const [fg, bg, lbl] = map[st] || ["#9ca3af", "rgba(156,163,175,0.12)", st || "unknown"];
        return `<span style="display:inline-block;padding:1px 7px;border-radius:999px;font-size:10.5px;font-weight:700;color:${fg};background:${bg}">${esc(lbl)}</span>`;
      };
      let matrixHtml = "";
      const gm = enf.guardMatrix;
      if (gm && gm.engines && gm.functions) {
        const engKeys = Object.keys(gm.engines).filter((k) => (gm.engines[k] || {}).state !== "dormant");
        const head = `<tr><th>\u0424\u0443\u043d\u043a\u0446\u0438\u044f \u0437\u0430\u0449\u0438\u0442\u044b</th>${engKeys.map((k) => `<th>${esc(k)}</th>`).join("")}</tr>`;
        const rows = gm.functions.map((f) => {
          const fid = f.id;
          const cells = engKeys.map((ek) => {
            const cell = ((gm.engines[ek] || {}).cells || {})[fid] || {};
            const ev = (cell.evidence || []).slice(0, 2).join(", ");
            const tip = cell.note ? `<div class="dim" style="font-size:10.5px;margin-top:3px">${esc(cell.note)}</div>` : "";
            const evHtml = ev ? `<div class="code" style="font-size:10.5px;margin-top:2px;color:var(--muted)">${esc(ev)}</div>` : "";
            return `<td>${stateBadge(cell.state)}${evHtml}${tip}</td>`;
          }).join("");
          return `<tr><td class="node">${esc(fid)}${f.required ? ` <span class="dim" style="font-size:10px">(\u043e\u0431\u044f\u0437.)</span>` : ""}</td>${cells}</tr>`;
        }).join("");
        matrixHtml = `
          <div class="sec-title">\u041c\u0430\u0442\u0440\u0438\u0446\u0430 \u043a\u043e\u043d\u0441\u0442\u0440\u0443\u043a\u0442\u0438\u0432\u0430 vs \u0434\u0438\u0441\u0446\u0438\u043f\u043b\u0438\u043d\u044b \u00b7 guard-matrix.json</div>
          <div class="matrix-wrap"><table class="matrix-table" style="min-width:860px"><thead>${head}</thead><tbody>${rows}</tbody></table></div>`;
      }
      const hooksHtml = (enf.wiredHooks || []).length ? `
        <div class="sec-title">\u041f\u043e\u0434\u043a\u043b\u044e\u0447\u0451\u043d\u043d\u044b\u0435 runtime-\u0445\u0443\u043a\u0438 \u043f\u043e \u0434\u0432\u0438\u0436\u043a\u0430\u043c</div>
        ${enf.wiredHooks.map((eh) => `
          <details class="law-acc" open>
            <summary><span>${esc(eh.engine)}</span><span class="law-meta">${(eh.items || []).length} \u0445\u0443\u043a\u043e\u0432</span></summary>
            <div class="law-acc-body"><div class="matrix-wrap"><table class="matrix-table"><thead><tr><th>\u0421\u043e\u0431\u044b\u0442\u0438\u0435</th><th>\u041c\u0430\u0442\u0447\u0435\u0440</th><th>\u041a\u043e\u043c\u0430\u043d\u0434\u0430 / \u0441\u043a\u0440\u0438\u043f\u0442</th></tr></thead><tbody>
              ${(eh.items || []).map((h) => `<tr><td class="node">${esc(h.event)}</td><td><span class="code">${esc(h.matcher)}</span></td><td><span class="code">${esc(h.command)}</span></td></tr>`).join("")}
            </tbody></table></div></div>
          </details>`).join("")}` : "";
      const hardHtml = (enf.hardGuards || []).length ? `
        <div class="sec-title">\u0416\u0451\u0441\u0442\u043a\u0438\u0435 \u0433\u0435\u0439\u0442\u044b \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u0430 \u0438 \u043f\u0440\u0430\u0432\u0438\u043b \u00b7 .forma/rules/ (${enf.hardGuards.length})</div>
        <section class="panel" style="margin-bottom:12px">${enf.hardGuards.map((g) => `<div class="node-row-x" style="align-items:flex-start"><span class="code" style="min-width:250px">${esc(g.file)}</span><span style="flex:1;font-size:12px">${esc(g.summary)}</span></div>`).join("")}</section>` : "";
      const checksHtml = (enf.boardChecks || []).length ? `
        <div class="sec-title">\u041f\u043e\u0441\u0442-\u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0438 \u0434\u043e\u0441\u043a\u0438 \u0438 \u043f\u0440\u043e\u0442\u043e\u043a\u043e\u043b\u0430 \u00b7 .forma/board/checks/ (${enf.boardChecks.length})</div>
        <details class="law-acc"><summary><span>\u0420\u0435\u0435\u0441\u0442\u0440 \u043f\u0440\u043e\u0432\u0435\u0440\u043e\u043a board/checks/index.cjs</span><span class="law-meta">${enf.boardChecks.length} \u043f\u0440\u043e\u0432\u0435\u0440\u043e\u043a</span></summary>
          <div class="law-acc-body">${enf.boardChecks.map((c) => `<div class="node-row-x" style="align-items:flex-start"><span class="code" style="min-width:210px">${esc(c.id)}</span><span style="flex:1;font-size:12px">${esc(c.summary)}</span></div>`).join("")}</div>
        </details>` : "";
      return matrixHtml + hooksHtml + hardHtml + checksHtml;
    }
    function renderOnDemandHtml(docs) {
      if (!docs || !docs.length) return "";
      return `
        <div class="sec-title">\u0412\u0441\u0435 \u0443\u043f\u0440\u0430\u0432\u043b\u044f\u044e\u0449\u0438\u0435 \u0444\u0430\u0439\u043b\u044b \u043f\u043e \u0441\u043e\u0431\u044b\u0442\u0438\u044e \u00b7 on-demand (${docs.length})</div>
        <p class="dim" style="font-size:12px;margin:0 0 8px">\u0424\u0430\u0439\u043b\u044b \u0432 .claude/agents/on-demand/ \u0438 .agents/plugins/forma/agents/on-demand/, \u043a\u043e\u0442\u043e\u0440\u044b\u0435 \u0443\u0437\u043b\u044b \u043e\u0431\u044f\u0437\u0430\u043d\u044b \u043e\u0442\u043a\u0440\u044b\u0432\u0430\u0442\u044c \u043f\u043e \u043a\u043e\u043d\u043a\u0440\u0435\u0442\u043d\u043e\u043c\u0443 \u0441\u043e\u0431\u044b\u0442\u0438\u044e.</p>
        ${docs.map((d) => `<details class="law-acc"><summary><span><code>${esc(d.name)}</code> \u00b7 ${esc(d.title)}</span><span class="law-meta"><span class="law-badge">${esc(d.owner)}</span> <span class="code">${esc(d.file)}</span></span></summary><div class="law-acc-body md">${mdToHtml(d.body)}</div></details>`).join("")}`;
    }
    function renderFormaLaws(forma) {
      const extra = forma.extra || null;
      // Law loads on demand (forma_law); the lite list payload has no extra.
      const law = textCache.formaLaw || (extra && extra.law) || { pairs: [], invariants: [], prohibitions: [], sections: [], nodeLaws: [], onDemandDocs: [], enforcement: null, engineRules: [] };
      const rules = (extra && extra.rules) || [];
      const filters = [
        { k: "all", label: "\u0412\u0441\u0451" },
        { k: "agents", label: "AGENTS.md (\u00a71\u2013\u00a77)" },
        { k: "nodes", label: "5 \u0443\u0437\u043b\u043e\u0432 + on-demand" },
        { k: "helpers", label: "5 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432" },
        { k: "constructive", label: "\u041a\u043e\u043d\u0441\u0442\u0440\u0443\u043a\u0442\u0438\u0432 \u0438 \u0425\u0443\u043a\u0438" },
        { k: "ondemand", label: "On-demand (\u0432\u0441\u0435)" },
        { k: "project", label: "RULES.md \u0438 \u00a78" }
      ];
      const filterChips = `<div class="chips">${filters.map((f) => `<button class="chip${formaLawFilter === f.k ? " on" : ""}" data-forma-law="${esc(f.k)}">${esc(f.label)}</button>`).join("")}</div>`;
      const show = (part) => formaLawFilter === "all" || formaLawFilter === part;

      const pairsHtml = pairsTableHtml(law.pairs);
      const invHtml = (law.invariants || []).length ? `
        <div class="sec-title">\u041f\u044f\u0442\u044c \u0438\u043d\u0432\u0430\u0440\u0438\u0430\u043d\u0442\u043e\u0432 Minimal Core</div>
        <section class="panel" style="margin-bottom:12px">${law.invariants.map((i) => `<div class="node-row-x"><span class="nid" style="flex:1">(${esc(i.n)}) ${esc(i.text)}</span></div>`).join("")}</section>` : "";

      const agentsSections = law.sections || [];
      const agentsSectionsHtml = agentsSections.length
        ? `<div class="sec-title">AGENTS.md \u00b7 \u0417\u0430\u043a\u043e\u043d \u043f\u0440\u043e\u0442\u043e\u043a\u043e\u043b\u0430 (\u00a71\u2013\u00a77)</div>
           ${law.intro ? `<section class="panel md" style="margin-bottom:10px">${mdToHtml(law.intro)}</section>` : ""}
           ${agentsSections.map((s) => `<details class="law-acc" open><summary><span>${esc(s.title)}</span><span class="law-meta">AGENTS.md</span></summary><div class="law-acc-body md">${mdToHtml(s.body)}</div></details>`).join("")}`
        : ((law.prohibitions || []).length ? `
          <div class="sec-title">\u0417\u0430\u043f\u0440\u0435\u0442\u044b 1\u201320 \u00b7 AGENTS.md \u00a75</div>
          <section class="panel" style="margin-bottom:12px">${law.prohibitions.map((p) => `<div class="node-row-x" style="align-items:flex-start"><span class="nid" style="width:26px;flex-shrink:0">${esc(p.n)}.</span><span style="flex:1;font-size:12px;line-height:1.5">${esc(p.text)}</span></div>`).join("")}</section>
          <p class="dim" style="font-size:12px">\u041f\u043e\u043b\u043d\u044b\u0435 \u0440\u0430\u0437\u0434\u0435\u043b\u044b AGENTS.md (\u00a71\u2013\u00a77), on-demand \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u044b, \u043c\u0430\u0442\u0440\u0438\u0446\u0430 \u043a\u043e\u043d\u0441\u0442\u0440\u0443\u043a\u0442\u0438\u0432\u0430/\u0434\u0438\u0441\u0446\u0438\u043f\u043b\u0438\u043d\u044b \u0438 \u0442\u0435\u043a\u0441\u0442\u044b 5 \u0443\u0437\u043b\u043e\u0432 \u0438 5 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432 \u043f\u043e\u044f\u0432\u044f\u0442\u0441\u044f \u043f\u043e\u0441\u043b\u0435 \u043f\u0435\u0440\u0435\u0437\u0430\u043f\u0443\u0441\u043a\u0430 MCP-\u0441\u0435\u0440\u0432\u0435\u0440\u0430 FormaMind (\u0438\u043b\u0438 \u0432\u044b\u043a\u043b/\u0432\u043a\u043b \u043f\u043b\u0430\u0433\u0438\u043d\u0430).</p>` : "");

      let nodeLaws = (law.nodeLaws || []).slice();
      if (!nodeLaws.length && Array.isArray(forma.engines) && forma.engines.length) {
        const seen = new Set();
        const HELPER_NAMES = new Set(["Plumb", "Extractor", "Describer", "Broker", "Archivist"]);
        for (const eng of forma.engines) {
          for (const n of (eng.nodes || [])) {
            if (seen.has(n.name)) continue;
            seen.add(n.name);
            const secs = [];
            if (n.whenToTake) secs.push({ title: "When to take", body: n.whenToTake });
            if (n.takes) secs.push({ title: "Takes / does not take", body: n.takes });
            if (n.boundary) secs.push({ title: "Boundary", body: n.boundary });
            nodeLaws.push({
              kind: HELPER_NAMES.has(n.name) ? "helper" : "node",
              name: n.name, file: n.file || "", mirrors: [],
              model: n.model || "", tier: n.tier || "", effort: n.effort || "",
              omitClaudeMd: HELPER_NAMES.has(n.name),
              skills: n.skills || [], description: n.description || "",
              intro: "", sections: secs, onDemand: [], constructive: [], disciplinary: []
            });
          }
        }
      }
      const mainNodes = nodeLaws.filter((x) => x.kind === "node");
      const helperNodes = nodeLaws.filter((x) => x.kind === "helper");
      const nodesHtml = mainNodes.length ? `
        <div class="sec-title">\u041f\u0440\u0430\u0432\u0438\u043b\u0430 \u0438 \u0437\u0430\u043a\u043e\u043d\u044b \u043f\u044f\u0442\u0438 \u0443\u0437\u043b\u043e\u0432 \u00b7 ${mainNodes.length}</div>
        ${mainNodes.map(renderNodeLawCard).join("")}` : "";
      const helpersHtml = helperNodes.length ? `
        <div class="sec-title">\u041f\u0440\u0430\u0432\u0438\u043b\u0430 \u0438 \u0437\u0430\u043a\u043e\u043d\u044b \u043f\u044f\u0442\u0438 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432 \u00b7 ${helperNodes.length}</div>
        ${helperNodes.map(renderNodeLawCard).join("")}` : "";
      const enfHtml = renderEnforcementHtml(law.enforcement);
      const odHtml = renderOnDemandHtml(law.onDemandDocs);

      const rulesHtml = rules.length ? `
        <div class="sec-title">\u041f\u0440\u043e\u0435\u043a\u0442\u043d\u044b\u0435 \u043f\u0440\u0430\u0432\u0438\u043b\u0430 \u00b7 project/config/RULES.md</div>
        ${rules.map((s) => `<section class="panel" style="margin-bottom:12px"><h3>${esc(s.title)}</h3>${(s.items || []).map((it) => `<div class="node-row-x" style="align-items:flex-start"><span style="flex:1;font-size:12px;line-height:1.5">${esc(it)}</span></div>`).join("")}</section>`).join("")}` : "";
      const engineRules = law.engineRules || [];
      const engineRulesHtml = engineRules.length ? `
        <div class="sec-title">\u041f\u0440\u0430\u0432\u0438\u043b\u0430 \u0434\u0432\u0438\u0436\u043a\u043e\u0432 (\u00a78) \u0438 \u043d\u0430\u043f\u043e\u043c\u0438\u043d\u0430\u043d\u0438\u044f \u00b7 ${engineRules.length}</div>
        ${engineRules.map((er) => `<details class="law-acc"><summary><span>${esc(er.title)}</span><span class="law-meta"><span class="code">${esc(er.file)}</span></span></summary><div class="law-acc-body md">${mdToHtml(er.body)}</div></details>`).join("")}` : "";

      const parts = [];
      if (show("agents")) parts.push(pairsHtml, invHtml, agentsSectionsHtml);
      if (show("nodes")) parts.push(nodesHtml);
      if (show("helpers")) parts.push(helpersHtml);
      if (show("constructive")) parts.push(enfHtml);
      if (show("ondemand")) parts.push(odHtml);
      if (show("project")) parts.push(rulesHtml, engineRulesHtml);
      const body = parts.filter(Boolean).join("");
      if (!body) return `${filterChips}<div class="empty">\u0417\u0430\u043a\u043e\u043d\u044b \u043d\u0435 \u043f\u043e\u043b\u0443\u0447\u0435\u043d\u044b: AGENTS.md \u0438 \u0443\u043f\u0440\u0430\u0432\u043b\u044f\u044e\u0449\u0438\u0435 \u0444\u0430\u0439\u043b\u044b \u043f\u0440\u043e\u0435\u043a\u0442\u0430 \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u044b</div>`;
      return `
        <p class="dim" style="font-size:12.5px;margin:0 0 10px">\u041f\u043e\u043b\u043d\u0430\u044f \u043a\u0430\u0440\u0442\u0430 \u0437\u0430\u043a\u043e\u043d\u0430 \u0431\u0435\u0437 \u0431\u0435\u043b\u044b\u0445 \u043f\u044f\u0442\u0435\u043d: AGENTS.md (\u00a71\u2013\u00a77, \u041f\u044f\u0442\u044c \u043f\u0430\u0440, Minimal Core, \u0417\u0430\u043f\u0440\u0435\u0442\u044b 1\u201320), \u0432\u0441\u0435 5 \u0443\u0437\u043b\u043e\u0432 \u0438 5 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432 (\u043a\u043e\u043d\u0441\u0442\u0440\u0443\u043a\u0442\u0438\u0432\u043d\u044b\u0435 \u0441\u043a\u0440\u0438\u043f\u0442\u044b/\u0445\u0443\u043a\u0438 vs \u0434\u0438\u0441\u0446\u0438\u043f\u043b\u0438\u043d\u0430\u0440\u043d\u044b\u0435 \u043f\u0440\u0430\u0432\u0438\u043b\u0430), \u0432\u0441\u0435 31 on-demand \u0444\u0430\u0439\u043b, \u043c\u0430\u0442\u0440\u0438\u0446\u0430 guard-matrix.json, \u043f\u043e\u0434\u043a\u043b\u044e\u0447\u0451\u043d\u043d\u044b\u0435 \u0445\u0443\u043a\u0438, 34 \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0438 \u0434\u043e\u0441\u043a\u0438, RULES.md \u0438 \u00a78.</p>
        ${filterChips}
        ${body}`;
    }
    function renderFormaSkills(forma) {
      const extra = forma.extra || null;
      const skills = (extra && extra.skills) || [];
      if (!skills.length) return `<div class="empty">\u0421\u043a\u0438\u043b\u043b\u044b \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u044b (.forma/skills/ \u0432 \u043f\u0430\u043f\u043a\u0435 \u043f\u0440\u043e\u0435\u043a\u0442\u0430)</div>`;
      return `
        <p class="dim" style="font-size:12.5px;margin:0 0 10px">\u0420\u0435\u0430\u043b\u044c\u043d\u044b\u0435 \u0441\u043a\u0438\u043b\u043b\u044b \u043f\u0440\u043e\u0435\u043a\u0442\u0430 \u0438\u0437 .forma/skills/ \u2014 \u043f\u043e \u043e\u0434\u043d\u043e\u043c\u0443 SKILL.md \u043d\u0430 \u043f\u0430\u043f\u043a\u0443, \u043e\u043f\u0438\u0441\u0430\u043d\u0438\u0435 \u0438\u0437 frontmatter.</p>
        <div class="sec-title">\u0421\u043a\u0438\u043b\u043b\u044b \u00b7 ${skills.length}</div>
        <div class="prov-grid">${skills.map((s) => `<div class="prov-card"><h4>${esc(s.name)}</h4><div class="prov-models">${s.description ? esc(s.description) : `<span class="dim">\u0431\u0435\u0437 \u043e\u043f\u0438\u0441\u0430\u043d\u0438\u044f</span>`}</div></div>`).join("")}</div>`;
    }
    function renderFormaMcp(forma) {
      const extra = forma.extra || null;
      const sources = ((extra && extra.mcp) || []).filter((s) => (s.servers || []).length);
      const srcHtml = sources.length ? sources.map((s) => `
        <section class="panel" style="margin-bottom:12px"><h3>${esc(s.label)}</h3>
          <p style="font-size:12px;line-height:1.7"><span class="tags">${s.servers.map((n) => `<span class="tag">${esc(n)}</span>`).join("")}</span></p>
          <p class="dim" style="font-size:11.5px;margin:0">${s.servers.length} \u0441\u0435\u0440\u0432\u0435\u0440\u043e\u0432 \u00b7 \u0442\u043e\u043b\u044c\u043a\u043e \u0438\u043c\u0435\u043d\u0430, \u0431\u0435\u0437 \u043a\u043e\u043c\u0430\u043d\u0434, \u0430\u0440\u0433\u0443\u043c\u0435\u043d\u0442\u043e\u0432 \u0438 \u043a\u043b\u044e\u0447\u0435\u0439</p>
        </section>`).join("") : `<div class="empty">\u041f\u043e\u0434\u043a\u043b\u044e\u0447\u0451\u043d\u043d\u044b\u0435 MCP-\u0441\u0435\u0440\u0432\u0435\u0440\u044b \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u044b \u0432 \u043a\u043e\u043d\u0444\u0438\u0433\u0430\u0445</div>`;
      const engines = forma.engines || [];
      const pluginsHtml = engines.map((e) => e.plugins ? `<div class="sec-title">\u041f\u043b\u0430\u0433\u0438\u043d\u044b \u00b7 ${esc(e.title)}</div>${formaPluginsHtml(e.plugins)}` : "").join("");
      return `
        <p class="dim" style="font-size:12.5px;margin:0 0 10px">\u041f\u043e\u0434\u043a\u043b\u044e\u0447\u0451\u043d\u043d\u044b\u0435 MCP-\u043a\u043e\u043d\u043d\u0435\u043a\u0442\u043e\u0440\u044b \u0438\u0437 \u043a\u043e\u043d\u0444\u0438\u0433\u043e\u0432 \u0440\u0430\u0431\u043e\u0447\u0435\u0439 \u043f\u0430\u043f\u043a\u0438 \u0438 \u043f\u043e\u043b\u044c\u0437\u043e\u0432\u0430\u0442\u0435\u043b\u044f. \u0421\u0435\u043a\u0440\u0435\u0442\u044b \u043d\u0435 \u043f\u043e\u043a\u0430\u0437\u044b\u0432\u0430\u044e\u0442\u0441\u044f: \u043f\u043b\u0430\u0433\u0438\u043d \u043e\u0442\u0434\u0430\u0451\u0442 \u0442\u043e\u043b\u044c\u043a\u043e \u0438\u043c\u0435\u043d\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u043e\u0432.</p>
        ${srcHtml}${pluginsHtml}`;
    }
    function renderForma() {
      const el = document.getElementById("view-forma");
      if (formaSub === "settings") {
        el.innerHTML = formaSubChipsHtml() + settingsHtml(lastData);
        syncLangSelects();
        return;
      }
      const forma = textCache.forma;
      if (!forma) {
        el.innerHTML = formaSubChipsHtml() + `<div class="loading">\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430 \u043a\u0430\u0442\u0430\u043b\u043e\u0433\u0430 \u00ab\u0424\u043e\u0440\u043c\u0430\u00bb\u2026</div>`;
        if (activeTab === "forma") ensureText("forma");
        return;
      }
      formaRoleIndex = [];
      formaPresetIndex = {};
      // Lite catalog: stubs only. Merge any loaded engine details over the
      // stubs and load the selected engine + law on demand.
      const engines = (forma.engines || []).map((e) => {
        const d = textCache.formaEngines.get(e.engine);
        return d ? { ...e, ...d } : e;
      });
      const merged = { ...forma, engines };
      if (formaEngineSel) ensureFormaEngine(formaEngineSel);
      if (formaSub === "laws") ensureFormaLaw();
      let body = "";
      if (formaSub === "nodes") body = renderFormaNodes(merged);
      else if (formaSub === "roles") body = renderFormaRoles(merged);
      else if (formaSub === "routes") body = renderFormaRoutes(merged);
      else if (formaSub === "laws") body = renderFormaLaws(merged);
      else if (formaSub === "skills") body = renderFormaSkills(merged);
      else if (formaSub === "mcp") body = renderFormaMcp(merged);
      else body = renderFormaMain(merged);
      el.innerHTML = formaSubChipsHtml() + body;
    }
    function roleResumeHtml(engineTitle, r) {
      const tools = r.tools && r.tools.length ? `<span class="tags">${r.tools.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</span>` : `<span class="dim">\u0438\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442\u044b \u043d\u0435 \u0443\u043a\u0430\u0437\u0430\u043d\u044b \u0432 frontmatter</span>`;
      const sec = (title, text) => text ? `<h4>${esc(title)}</h4><div class="md">${mdToHtml(text)}</div>` : "";
      return `
        <h2>${esc(r.name)}</h2>
        <p class="dim" style="font-size:12px;margin:0 0 10px">\u0414\u0432\u0438\u0436\u043e\u043a: ${esc(engineTitle)} \u00b7 \u0444\u0430\u0439\u043b: ${esc(r.file || "")}</p>
        ${r.description ? `<div class="md">${mdToHtml(r.description)}</div>` : ""}
        <h4>\u041e\u0441\u043d\u0430\u0449\u0435\u043d\u0438\u0435</h4>
        <dl class="kv">
          <dt>\u041c\u043e\u0434\u0435\u043b\u044c</dt><dd>${r.model ? esc(r.model) : `<span class="dim">\u043d\u0435 \u0437\u0430\u0434\u0430\u043d\u0430</span>`}</dd>
          <dt>Tier / Effort</dt><dd>${esc(r.tier || "\u2014")} / ${esc(r.effort || "\u2014")}</dd>
          <dt>\u0421\u043a\u0438\u043b\u043b\u044b</dt><dd>${formaSkillsHtml(r.skills)}</dd>
          <dt>MCP</dt><dd>${formaConnectorsHtml(r.connectors)}</dd>
          <dt>\u0418\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442\u044b (${esc(r.tools ? r.tools.length : r.toolCount ?? 0)})</dt><dd>${tools}</dd>
        </dl>
        ${sec("When to take \u2014 \u0441\u043f\u0435\u0446\u0438\u0430\u043b\u0438\u0437\u0430\u0446\u0438\u044f", r.whenToTake)}
        ${sec("Takes / does not take \u2014 \u0447\u0442\u043e \u0431\u0435\u0440\u0451\u0442 \u0438 \u0447\u0442\u043e \u043d\u0435 \u0431\u0435\u0440\u0451\u0442", r.takes)}
        ${sec("Boundary \u2014 \u0433\u0440\u0430\u043d\u0438\u0446\u044b", r.boundary)}`;
    }
    function openRoleResume(idx) {
      const item = formaRoleIndex[idx];
      if (!item) return;
      openRoleKey = item.row.name || "";
      document.getElementById("modalCode").textContent = `${item.engine} \u00b7 ${item.row.name || ""}`;
      document.getElementById("modalBody").innerHTML = roleResumeHtml(item.engine, item.row);
      document.getElementById("modalBody").scrollTop = 0;
      document.getElementById("modalOverlay").hidden = false;
    }


// ---- ../../production-view.js ----
/* FormaMind Production tab view (Wave 1). Self-contained UMD: globalThis.FormaProductionView + module.exports. No remote refs, no npm deps. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.FormaProductionView = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var FALLBACK_EN = {
    "production.title": "Production",
    "production.modeLabel": "View mode",
    "production.streamMode": "Task stream",
    "production.chainsMode": "Root chains",
    "production.filtersLabel": "Filters",
    "production.filterAll": "All",
    "production.filterChains": "Chains",
    "production.filterReturns": "Returns",
    "production.filterActive": "Active",
    "production.goal": "Goal",
    "production.goalAll": "All goals",
    "production.search": "Search code, title, goal\u2026",
    "production.statDone": "Accepted",
    "production.statProgressSub": "{pct}% \u00b7 {done}/{total} cards",
    "production.statActive": "In work",
    "production.statReturns": "Returns",
    "production.statReturnsSub": "{rate}% of attempts",
    "production.statPlumb": "Plumb pass",
    "production.statPlumbSub": "of traced steps",
    "production.statChains": "Chains",
    "production.statChainsSub": "{n} roots",
    "production.statHuman": "Waiting for human",
    "production.statHumanSub": "human decision flag",
    "production.statTokens": "Tokens",
    "production.statTokensSub": "{attempts} attempts",
    "production.byStatus": "By status",
    "production.empty": "No cards match the current filters.",
    "production.emptyChains": "No root chains found.",
    "production.passport": "Route Passport",
    "production.lifePath": "Card life path",
    "production.lifeCreated": "Created",
    "production.lifeOrigin": "Origin",
    "production.lifeSpec": "Spec slicing",
    "production.lifePlumb": "Plumb reading",
    "production.lifePlumbNone": "No Plumb reading recorded",
    "production.lifeRole": "Role",
    "production.lifeRoleNone": "No role recorded in the kit",
    "production.lifeKit": "Kit assembled",
    "production.lifeRun": "Runner attempts",
    "production.lifeContours": "Contours",
    "production.lifeArchivist": "Archivist collected the card data",
    "production.lifeArchivistPending": "Archivist queued the card; consolidation pending",
    "production.lifeArchivistNone": "No Archivist record for this card",
    "production.lifeDescriber": "Describer described assets",
    "production.lifeDescriberPending": "Assets exist; not all described yet",
    "production.lifeDescriberNone": "No assets registered for this card",
    "production.lifeBroker": "Broker worked on the card",
    "production.lifeBrokerNone": "No Broker step recorded",
    "production.lifeApprovals": "Approvals",
    "production.lifeNoApprovals": "No approval or acceptance recorded",
    "production.lifeClose": "Closed",
    "production.lifeOpen": "still open",
    "production.lifeCloseBtn": "Close",
    "production.lifeOpenFull": "Open full card",
    "production.lifeLoading": "Loading the full path\u2026",
    "production.passportEmpty": "Select a card to see its route passport.",
    "production.noTrace": "No route trace recorded for this card yet.",
    "production.returnLoop": "Return loop",
    "production.returnTo": "Return to {target}",
    "production.facts": "Details",
    "production.attemptFact": "Attempt {attempt}",
    "production.plumbPass": "Plumb pass",
    "production.plumbFail": "Plumb fail",
    "production.roleDelta": "Role delta",
    "production.kitParts": "Kit parts",
    "production.links": "Links",
    "production.pred": "Predecessors",
    "production.succ": "Dependents",
    "production.similar": "Similar",
    "production.noCard": "No card selected",
    "production.attempts": "Attempts",
    "production.returns": "Returns",
    "production.human": "Human decision",
    "production.chainMeta": "{total} cards \u00b7 {done} done \u00b7 {active} active \u00b7 {returns} returns",
    "production.openCard": "Open card",
    "production.selected": "Selected"
  };

  var DEFAULT_STATE = { mode: "stream", filter: "all", goal: "", q: "", selectedCode: "", lifeCode: "" };
  var STATUS_ORDER = ["backlog", "todo", "in-progress", "review", "done"];
  var STATUS_VAR = {
    "backlog": "--st-backlog", "todo": "--st-todo", "in-progress": "--st-progress",
    "review": "--st-review", "done": "--st-done"
  };
  var NODE_VAR = {
    "intent": "--accent", "spec": "--st-review", "plumb": "--st-todo",
    "kit": "--st-progress", "run": "--st-done", "core": "--bad",
    "broker": "--st-progress", "archivist": "--st-todo", "describer": "--accent", "human": "--bad"
  };
  var ACTIVE_STATUSES = { "in-progress": true, "review": true };

  var STYLES = [
    ".prod-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-bottom:12px}",
    ".prod-toolbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px}",
    ".prod-modes,.prod-filters{display:flex;flex-wrap:wrap;gap:6px;align-items:center}",
    ".prod-filters{margin-left:auto}",
    ".prod-btn{background:var(--surface);border:1px solid var(--border);color:var(--text);border-radius:999px;padding:6px 12px;font-size:12px;cursor:pointer}",
    ".prod-btn:hover{border-color:var(--accent)}",
    ".prod-btn.on{background:var(--accent);border-color:var(--accent);color:#fff}",
    ".prod-btn:focus-visible,.prod-row:focus-visible,.prodv-linknode:focus-visible{outline:2px solid var(--accent);outline-offset:2px}",
    ".prod-goal{display:flex;gap:6px;align-items:center;font-size:12px;color:var(--muted)}",
    ".prod-goal select,.prod-search{background:var(--surface);border:1px solid var(--border);color:var(--text);border-radius:6px;padding:6px 8px;font-size:12px}",
    ".prod-search{min-width:180px}",
    ".prod-goal select:focus,.prod-search:focus{outline:none;border-color:var(--accent)}",
    ".prod-stream{list-style:none;display:flex;flex-direction:column;gap:8px;margin-bottom:12px}",
    ".prod-row{display:grid;grid-template-columns:minmax(120px,180px) 1fr auto;gap:12px;align-items:center;width:100%;text-align:left;background:var(--surface);border:1px solid var(--border);border-left:3px solid var(--sc,var(--accent));border-radius:8px;padding:10px 12px;color:var(--text);cursor:pointer;font:inherit}",
    ".prod-row:hover{border-color:var(--accent)}",
    ".prod-row--selected{border-color:var(--accent);background:rgba(99,102,241,0.10)}",
    ".prod-row-title{font-size:13px;font-weight:600;line-height:1.35}",
    ".prod-row-meta{font-size:11px;color:var(--muted);margin-top:3px;line-height:1.5}",
    ".prod-pips{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}",
    ".prod-track{display:flex;gap:4px;align-items:center;flex-wrap:wrap}",
    ".prod-dot{width:10px;height:10px;border-radius:50%;background:var(--muted);display:inline-block;flex:none}",
    ".prod-dot.is-return{background:var(--bad);box-shadow:0 0 0 2px rgba(229,103,90,0.25)}",
    ".prod-chain{margin-bottom:10px}",
    ".prod-chain>summary{cursor:pointer;display:flex;flex-wrap:wrap;gap:8px;align-items:baseline}",
    ".prod-tree{list-style:none;margin:8px 0 0 14px;border-left:1px solid var(--border);padding-left:12px;display:flex;flex-direction:column;gap:6px}",
    ".prod-node-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:var(--card);border:1px solid var(--border);border-radius:6px;padding:7px 10px;color:var(--text);cursor:pointer;font:inherit;text-align:left}",
    ".prod-node-row:hover{border-color:var(--accent)}",
    ".prod-node-row--selected{border-color:var(--accent)}",
    ".prod-passport{margin-bottom:12px}",
    ".prod-pass-head{display:flex;flex-wrap:wrap;gap:8px;align-items:baseline;margin-bottom:8px}",
    ".prod-pass-title{font-size:15px;font-weight:700}",
    ".prod-steps{list-style:none;display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}",
    ".prod-step{position:relative;background:var(--card);border:1px solid var(--border);border-radius:8px;padding:10px 12px;min-width:170px;max-width:280px;flex:1 1 200px}",
    ".prod-step--return{border-color:rgba(229,103,90,0.55)}",
    ".prod-step-head{display:flex;gap:8px;align-items:center;flex-wrap:wrap}",
    ".prod-step-node{font-weight:700;font-size:12px;text-transform:uppercase;letter-spacing:0.04em}",
    ".prod-step-meta{font-size:11px;color:var(--muted)}",
    ".prod-step-summary{font-size:12px;line-height:1.5;margin-top:6px}",
    ".prod-loop{display:block;width:30px;height:15px;border:2px solid var(--bad);border-bottom:none;border-radius:15px 15px 0 0;margin-top:8px}",
    ".prod-loop-badge{display:inline-block;margin-top:6px;font-size:11px;color:var(--bad);border:1px solid rgba(229,103,90,0.5);border-radius:999px;padding:2px 8px}",
    ".prod-facts{margin-top:8px;font-size:12px}",
    ".prod-facts summary{cursor:pointer;color:var(--muted)}",
    ".prod-facts ul{margin:6px 0 0 18px;line-height:1.6}",
    ".prod-kitparts{display:flex;flex-wrap:wrap;gap:4px;margin-top:8px}",
    ".prod-links{margin-top:12px}",
    ".prod-links h4{font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:0.04em;margin-bottom:8px}",
    ".prodv-linkgraph{width:100%;height:auto;display:block}",
    ".prodv-linknode{cursor:pointer}",
    ".prodv-linknode rect{fill:var(--card);stroke:var(--border)}",
    ".prodv-linknode.is-current rect{fill:rgba(99,102,241,0.16);stroke:var(--accent)}",
    ".prodv-linknode:hover rect,.prodv-linknode:focus-visible rect{stroke:var(--accent)}",
    ".prodv-graph-code{fill:var(--text);font-size:13px;font-weight:700}",
    ".prodv-graph-title{fill:var(--muted);font-size:11px}",
    ".prodv-graph-head{fill:var(--muted);font-size:11px;text-transform:uppercase;letter-spacing:0.04em}",
    ".prodv-edge{stroke:var(--muted);stroke-width:1.5}",
    ".prodv-edge--similar{stroke-dasharray:5 4}",
    ".prod-life-overlay{position:fixed;inset:0;background:rgba(10,12,20,0.55);display:flex;align-items:flex-start;justify-content:center;padding:24px 12px;z-index:60;overflow-y:auto}",
    ".prod-life-modal{background:var(--card);border:1px solid var(--border);border-radius:12px;max-width:880px;width:100%;padding:16px 18px;color:var(--text)}",
    ".prod-life-head{display:flex;flex-wrap:wrap;gap:8px;align-items:baseline;justify-content:space-between;margin-bottom:4px}",
    ".prod-life-title{font-size:17px;font-weight:700}",
    ".prod-life-close{background:var(--surface);border:1px solid var(--border);color:var(--text);border-radius:999px;padding:4px 12px;font-size:12px;cursor:pointer}",
    ".prod-life-close:hover{border-color:var(--accent)}",
    ".prod-life-h{font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:0.05em;margin:16px 0 8px}",
    ".prod-life-route{display:flex;flex-wrap:wrap;gap:6px;align-items:center}",
    ".prod-life-node{border:1px solid var(--border);border-left:3px solid var(--lc,var(--muted));background:var(--surface);border-radius:8px;padding:6px 10px;font-size:12px}",
    ".prod-life-node b{font-size:12px}",
    ".prod-life-arrow{color:var(--muted);font-size:13px}",
    ".prod-life-list{list-style:none;display:flex;flex-direction:column;gap:6px;margin:0;padding:0}",
    ".prod-life-item{border:1px solid var(--border);border-left:3px solid var(--lc,var(--muted));background:var(--surface);border-radius:8px;padding:8px 10px;font-size:12px;line-height:1.5}",
    ".prod-life-item--miss{border-style:dashed;color:var(--muted)}",
    ".prod-life-when{color:var(--muted);font-size:11px}",
    ".prod-life-open{margin-top:14px}",
    ".prod-empty,.prodv-empty{color:var(--muted);font-size:13px;padding:12px 0}",
    ".prod-sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}",
    "@media (max-width:720px){.prod-row{grid-template-columns:1fr}.prod-filters{margin-left:0}}"
  ].join("\n");

  function isObj(v) { return !!v && typeof v === "object"; }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function str(v) { return v == null ? "" : String(v); }
  function num(v) { var n = Number(v); return Number.isFinite(n) ? n : 0; }

  var nf = (typeof Intl !== "undefined") ? new Intl.NumberFormat("ru-RU") : null;
  var nfC = (typeof Intl !== "undefined") ? new Intl.NumberFormat("ru-RU", { notation: "compact", maximumFractionDigits: 1 }) : null;
  function defFmt(n) { return nf ? nf.format(num(n)) : String(num(n)); }
  function defFmtC(n) { return nfC ? nfC.format(num(n)) : String(num(n)); }
  function defFmtSec(s) {
    var n = num(s);
    if (!n) return "-";
    if (n >= 3600) return Math.floor(n / 3600) + "h " + Math.round((n % 3600) / 60) + "min";
    return Math.max(1, Math.round(n / 60)) + " min";
  }
  function defEsc(s) {
    return str(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function applyParams(s, params) {
    var out = str(s);
    if (params) for (var k in params) if (Object.prototype.hasOwnProperty.call(params, k)) out = out.split("{" + k + "}").join(str(params[k]));
    return out;
  }
  function trWith(rawCtx, key, params) {
    var s = null;
    if (rawCtx && typeof rawCtx.t === "function") { try { s = rawCtx.t(key, params); } catch (e) { s = null; } }
    if (s == null || s === "" || s === key) s = FALLBACK_EN[key] != null ? FALLBACK_EN[key] : key;
    return applyParams(s, params);
  }

  function normCtx(ctx) {
    var raw = isObj(ctx) ? ctx : {};
    var production = raw.production || (isObj(raw.data) ? raw.data.production : null) || null;
    var state = {};
    var base = DEFAULT_STATE;
    for (var k in base) state[k] = base[k];
    if (isObj(raw.state)) for (var k2 in raw.state) state[k2] = raw.state[k2];
    return {
      raw: raw,
      data: isObj(raw.data) ? raw.data : null,
      production: isObj(production) ? production : null,
      state: state,
      t: function (key, params) { return trWith(raw, key, params); },
      esc: typeof raw.esc === "function" ? raw.esc : defEsc,
      fmt: typeof raw.fmt === "function" ? raw.fmt : defFmt,
      fmtC: typeof raw.fmtC === "function" ? raw.fmtC : defFmtC,
      fmtSec: typeof raw.fmtSec === "function" ? raw.fmtSec : defFmtSec,
      dayOf: typeof raw.dayOf === "function" ? raw.dayOf : function (iso) { return iso ? str(iso).slice(0, 10) : ""; },
      openCard: typeof raw.openCard === "function" ? raw.openCard : null,
      onStateChange: typeof raw.onStateChange === "function" ? raw.onStateChange : null,
      onSelectCard: typeof raw.onSelectCard === "function" ? raw.onSelectCard : null
    };
  }

  function getStream(C) {
    var p = C.production;
    if (p && Array.isArray(p.stream)) return p.stream;
    if (p && Array.isArray(p.cards)) return p.cards;
    if (C.data && Array.isArray(C.data.cards)) return C.data.cards;
    return [];
  }
  function mapFromExternal(mapIn, base) {
    var out = {};
    if (base) for (var k in base) out[k] = base[k];
    if (!mapIn) return out;
    if (typeof mapIn.forEach === "function" && typeof mapIn.get === "function") {
      mapIn.forEach(function (v, k) { if (v && v.code) out[v.code] = v; else if (k) out[str(k)] = isObj(v) ? v : { code: str(k) }; });
      return out;
    }
    if (isObj(mapIn)) for (var k2 in mapIn) {
      var v2 = mapIn[k2];
      if (isObj(v2) && v2.code) out[v2.code] = v2;
      else if (isObj(v2)) out[k2] = v2;
      else if (v2 != null) out[k2] = { code: k2 };
    }
    return out;
  }
  function getCardsByCode(C, mapIn) {
    var stream = getStream(C);
    var base = {};
    stream.forEach(function (c) { if (c && c.code) base[c.code] = c; });
    var fromProd = C.production && C.production.cardsByCode ? C.production.cardsByCode : null;
    base = mapFromExternal(fromProd, base);
    if (mapIn) base = mapFromExternal(mapIn, base);
    return base;
  }
  function resolveCard(code, map) {
    code = str(code);
    if (!code) return null;
    return map[code] || { code: code, title: code };
  }
  function extractCodes(v, out) {
    out = out || [];
    if (v == null || v === "") return out;
    if (typeof v === "string" || typeof v === "number") { out.push(str(v)); return out; }
    if (Array.isArray(v)) { v.forEach(function (x) { extractCodes(x, out); }); return out; }
    if (isObj(v)) {
      if (v.code) out.push(str(v.code));
      else if (isObj(v.card) && v.card.code) out.push(str(v.card.code));
      else if (v.num != null) out.push("card-" + v.num);
    }
    return out;
  }
  function uniqCodes(list, selfCode) {
    var seen = {}, out = [];
    list.forEach(function (c) {
      c = str(c);
      if (!c || c === selfCode || seen[c]) return;
      seen[c] = true; out.push(c);
    });
    return out;
  }
  function cardLinks(card) {
    var links = (isObj(card.links) ? card.links : (isObj(card.link) ? card.link : {}));
    var self = card.code || "";
    var preds = [];
    extractCodes(links.after, preds); extractCodes(links.predecessors, preds); extractCodes(links.predecessor, preds);
    extractCodes(links.dependsOn, preds); extractCodes(links.parentCode, preds); extractCodes(links.parent, preds);
    extractCodes(card.parentCode, preds); extractCodes(card.after, preds); extractCodes(card.predecessors, preds);
    var sucs = [];
    extractCodes(links.dependents, sucs); extractCodes(links.before, sucs); extractCodes(links.successors, sucs);
    extractCodes(links.children, sucs); extractCodes(links.childCodes, sucs); extractCodes(card.dependents, sucs);
    var sims = [];
    extractCodes(links.similar, sims); extractCodes(links.similars, sims); extractCodes(card.similar, sims); extractCodes(card.similars, sims);
    return { preds: uniqCodes(preds, self), sucs: uniqCodes(sucs, self), sims: uniqCodes(sims, self) };
  }
  function traceOf(card) { return isObj(card) && Array.isArray(card.routeTrace) ? card.routeTrace : []; }
  function returnCount(card) {
    if (card && typeof card.returns === "number") return card.returns;
    return traceOf(card).filter(function (s) { return !!(s && s.isReturn); }).length;
  }
  function hasReturn(card) { return returnCount(card) > 0 || !!(card && card.hasLoops); }
  function isChainMember(card, map) {
    if (!card) return false;
    if (card.isChainMember) return true;
    var l = cardLinks(card);
    if (l.preds.length || l.sucs.length) return true;
    if (map) {
      for (var code in map) {
        var other = map[code];
        if (other && other !== card && cardLinks(other).sucs.indexOf(card.code) >= 0) return true;
      }
    }
    return false;
  }
  function spendTokens(card) {
    if (!card) return null;
    var s = card.spend;
    if (isObj(s)) {
      if (s.tokens != null) return num(s.tokens);
      if (s.totalTokens != null) return num(s.totalTokens);
    }
    if (typeof s === "number") return s;
    if (card.tokens != null) return num(card.tokens);
    if (card.totalTokens != null) return num(card.totalTokens);
    return null;
  }
  function spendDuration(card) {
    var s = card && isObj(card.spend) ? card.spend : null;
    if (!s) return null;
    if (s.durationSec != null) return s.durationSec;
    if (s.duration != null) return s.duration;
    if (s.seconds != null) return s.seconds;
    return null;
  }
  function spendModel(card) {
    if (card && typeof card.model === "string" && card.model) return card.model;
    if (card && isObj(card.spend) && typeof card.spend.model === "string" && card.spend.model) return card.spend.model;
    return "";
  }
  function attemptsOf(card) {
    if (card && typeof card.attempts === "number") return card.attempts;
    var mx = 0;
    traceOf(card).forEach(function (s) { if (s && typeof s.attempt === "number" && s.attempt > mx) mx = s.attempt; });
    return mx;
  }
  function plumbVerdict(plumb) {
    if (plumb === true) return "pass";
    if (plumb === false) return "fail";
    if (typeof plumb === "string") {
      var v = plumb.toLowerCase();
      if (v.indexOf("pass") >= 0 || v.indexOf("ok") >= 0) return "pass";
      if (v.indexOf("fail") >= 0 || v.indexOf("below") >= 0) return "fail";
      return null;
    }
    if (isObj(plumb)) {
      if (plumb.pass === true || plumb.passed === true) return "pass";
      if (plumb.pass === false || plumb.passed === false) return "fail";
      var cand = plumb.verdict || plumb.result || plumb.outcome || plumb.status;
      if (cand != null) return plumbVerdict(str(cand));
    }
    return null;
  }
  function deriveChains(stream, map) {
    var inMap = function (code) { return !!map[code]; };
    function buildNode(card, visited) {
      visited[card.code] = true;
      var l = cardLinks(card);
      var children = [];
      l.sucs.forEach(function (code) {
        if (visited[code] || !inMap(code)) return;
        children.push(buildNode(map[code], visited));
      });
      return { code: card.code, children: children };
    }
    function flatten(node, out) {
      out.push(node.code);
      (node.children || []).forEach(function (ch) { flatten(ch, out); });
      return out;
    }
    var roots = stream.filter(function (c) {
      if (!c || !c.code) return false;
      return cardLinks(c).preds.filter(inMap).length === 0;
    });
    return roots.map(function (root) {
      var visited = {};
      var tree = buildNode(root, visited);
      var codes = flatten(tree, []);
      var done = 0, active = 0, rets = 0;
      codes.forEach(function (code) {
        var c = map[code]; if (!c) return;
        if (c.status === "done") done++;
        if (ACTIVE_STATUSES[c.status]) active++;
        rets += returnCount(c);
      });
      return { rootCode: root.code, card: root, totalCards: codes.length, doneCards: done, activeCards: active, returnCount: rets, nodes: tree.children || [] };
    });
  }
  function getChains(C, stream, map) {
    var p = C.production;
    if (p && Array.isArray(p.chains) && p.chains.length) return p.chains;
    return deriveChains(stream, map);
  }
  function deriveSummary(stream, chains) {
    var byStatus = {}, byRoute = {}, byGoal = {}, models = {};
    var done = 0, active = 0, totalReturns = 0, totalTokens = 0, totalAttempts = 0, human = 0;
    var plumbTotal = 0, plumbPass = 0;
    stream.forEach(function (c) {
      if (!c) return;
      if (c.status) byStatus[c.status] = (byStatus[c.status] || 0) + 1;
      if (c.route) byRoute[c.route] = (byRoute[c.route] || 0) + 1;
      if (c.goal) byGoal[c.goal] = (byGoal[c.goal] || 0) + 1;
      if (c.status === "done") done++;
      if (ACTIVE_STATUSES[c.status]) active++;
      totalReturns += returnCount(c);
      totalAttempts += attemptsOf(c);
      var tok = spendTokens(c); if (tok != null) totalTokens += tok;
      if (c.humanFlag) human++;
      var m = spendModel(c); if (m) models[m] = true;
      traceOf(c).forEach(function (s) {
        var v = s ? plumbVerdict(s.plumb) : null;
        if (v) { plumbTotal++; if (v === "pass") plumbPass++; }
      });
    });
    var total = stream.length;
    return {
      total: total, done: done, active: active,
      progressPct: total ? Math.round((done / total) * 100) : 0,
      totalReturns: totalReturns,
      returnRatePct: totalAttempts ? Math.round((totalReturns / totalAttempts) * 1000) / 10 : 0,
      plumbPassRatePct: plumbTotal ? Math.round((plumbPass / plumbTotal) * 100) : 0,
      chainCount: chains.length,
      humanWaitingCount: human,
      totalTokens: totalTokens, totalAttempts: totalAttempts,
      byStatus: byStatus, byRoute: byRoute, byGoal: byGoal,
      modelsUsed: Object.keys(models)
    };
  }
  function getSummary(C, stream, chains) {
    var derived = deriveSummary(stream, chains);
    var provided = C.production && isObj(C.production.summary) ? C.production.summary : {};
    var out = {};
    for (var k in derived) out[k] = derived[k];
    for (var k2 in provided) if (provided[k2] != null) out[k2] = provided[k2];
    return out;
  }

  function statusText(C, card) {
    if (!card || !card.status) return "";
    var s = C.t("status." + card.status);
    return s === "status." + card.status ? str(card.status) : s;
  }
  function slug(s) { return str(s).toLowerCase().replace(/[^a-z0-9]+/g, "-"); }
  function pip(C, text, cls, extraStyle) {
    if (!text) return "";
    return '<span class="pip ' + (cls || "") + '"' + (extraStyle ? ' style="' + C.esc(extraStyle) + '"' : "") + ">" + C.esc(text) + "</span>";
  }
  function cardPips(C, card) {
    var out = "";
    var st = statusText(C, card);
    if (st) out += pip(C, st, "", "color:var(" + (STATUS_VAR[card.status] || "--muted") + ")");
    if (card.route) out += pip(C, card.route);
    if (card.goal) out += pip(C, card.goal);
    var att = attemptsOf(card);
    out += pip(C, C.t("production.attempts") + ": " + C.fmt(att), "spend");
    var rets = returnCount(card);
    if (rets > 0) out += pip(C, C.t("production.returns") + ": " + C.fmt(rets), "no");
    if (card.humanFlag) out += pip(C, C.t("production.human"), "human");
    var tok = spendTokens(card);
    if (tok != null) out += pip(C, C.t("production.statTokens") + " " + C.fmtC(tok), "spend");
    if (card.assignee) out += pip(C, card.assignee);
    return out ? '<span class="pips prod-pips">' + out + "</span>" : "";
  }

  function statsHtml(C, summary) {
    var total = num(summary.total), done = num(summary.done);
    var humanN = summary.humanWaitingCount != null ? num(summary.humanWaitingCount) : 0;
    var tiles = [
      '<div class="tile hero"><div class="lbl">' + C.esc(C.t("production.statDone")) + '</div><div class="num">' + C.esc(C.fmt(done)) + "/" + C.esc(C.fmt(total)) + '</div><div class="sub">' + C.esc(C.t("production.statProgressSub", { pct: num(summary.progressPct), done: C.fmt(done), total: C.fmt(total) })) + "</div></div>",
      '<div class="tile"><div class="lbl">' + C.esc(C.t("production.statActive")) + '</div><div class="num">' + C.esc(C.fmt(num(summary.active))) + '</div><div class="sub">' + C.esc(C.t("production.byStatus")) + "</div></div>",
      '<div class="tile"><div class="lbl">' + C.esc(C.t("production.statReturns")) + '</div><div class="num">' + C.esc(C.fmt(num(summary.totalReturns))) + '</div><div class="sub">' + C.esc(C.t("production.statReturnsSub", { rate: num(summary.returnRatePct) })) + "</div></div>",
      '<div class="tile"><div class="lbl">' + C.esc(C.t("production.statPlumb")) + '</div><div class="num">' + C.esc(str(num(summary.plumbPassRatePct))) + '%</div><div class="sub">' + C.esc(C.t("production.statPlumbSub")) + "</div></div>",
      '<div class="tile"><div class="lbl">' + C.esc(C.t("production.statChains")) + '</div><div class="num">' + C.esc(C.fmt(num(summary.chainCount))) + '</div><div class="sub">' + C.esc(C.t("production.statChainsSub", { n: C.fmt(num(summary.chainCount)) })) + "</div></div>",
      '<div class="tile"><div class="lbl">' + C.esc(C.t("production.statHuman")) + '</div><div class="num"' + (humanN ? ' style="color:var(--bad)"' : "") + ">" + C.esc(C.fmt(humanN)) + '</div><div class="sub">' + C.esc(C.t("production.statHumanSub")) + "</div></div>",
      '<div class="tile"><div class="lbl">' + C.esc(C.t("production.statTokens")) + '</div><div class="num">' + C.esc(C.fmtC(num(summary.totalTokens))) + '</div><div class="sub">' + C.esc(C.t("production.statTokensSub", { attempts: C.fmt(num(summary.totalAttempts)) })) + "</div></div>"
    ].join("");
    var seg = "";
    var byStatus = isObj(summary.byStatus) ? summary.byStatus : {};
    if (total > 0) {
      var keys = STATUS_ORDER.filter(function (k) { return byStatus[k]; });
      Object.keys(byStatus).forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); });
      var spans = keys.map(function (k) {
        var pct = (num(byStatus[k]) / total) * 100;
        return '<span style="width:' + pct + "%;background:var(" + (STATUS_VAR[k] || "--muted") + ')" title="' + C.esc(k + ": " + byStatus[k]) + '"></span>';
      }).join("");
      if (spans) seg = '<div class="segbar" role="img" aria-label="' + C.esc(C.t("production.byStatus")) + '">' + spans + "</div>";
    }
    return '<section class="prod-stats" aria-label="' + C.esc(C.t("production.title")) + '"><div class="tiles prod-stats-grid" style="display:contents">' + tiles + "</div></section>" + seg;
  }

  function distinctGoals(stream) {
    var seen = {}, out = [];
    stream.forEach(function (c) { if (c && c.goal && !seen[c.goal]) { seen[c.goal] = true; out.push(c.goal); } });
    out.sort();
    return out;
  }
  function toolbarHtml(C, goals) {
    var state = C.state;
    var modeBtn = function (mode, key) {
      var on = state.mode === mode;
      return '<button type="button" class="prod-btn chip' + (on ? " on" : "") + '" data-prod-mode="' + C.esc(mode) + '" aria-pressed="' + (on ? "true" : "false") + '">' + C.esc(C.t(key)) + "</button>";
    };
    var html = '<div class="prod-toolbar"><div class="prod-modes" role="group" aria-label="' + C.esc(C.t("production.modeLabel")) + '">'
      + modeBtn("stream", "production.streamMode") + modeBtn("chains", "production.chainsMode") + "</div>";
    if (state.mode === "chains") return html + "</div>";
    var filterBtn = function (f, key) {
      var on = state.filter === f;
      return '<button type="button" class="prod-btn chip' + (on ? " on" : "") + '" data-prod-filter="' + C.esc(f) + '" aria-pressed="' + (on ? "true" : "false") + '">' + C.esc(C.t(key)) + "</button>";
    };
    var opts = '<option value="">' + C.esc(C.t("production.goalAll")) + "</option>" + goals.map(function (g) {
      return '<option value="' + C.esc(g) + '"' + (state.goal === g ? " selected" : "") + ">" + C.esc(g) + "</option>";
    }).join("");
    html += '<div class="prod-filters" role="group" aria-label="' + C.esc(C.t("production.filtersLabel")) + '">'
      + filterBtn("all", "production.filterAll") + filterBtn("chains", "production.filterChains")
      + filterBtn("returns", "production.filterReturns") + filterBtn("active", "production.filterActive")
      + '<label class="prod-goal"><span>' + C.esc(C.t("production.goal")) + '</span><select data-prod-goal aria-label="' + C.esc(C.t("production.goal")) + '">' + opts + "</select></label>"
      + '<input class="prod-search" data-prod-search type="search" value="' + C.esc(state.q || "") + '" placeholder="' + C.esc(C.t("production.search")) + '" aria-label="' + C.esc(C.t("production.search")) + '">'
      + "</div></div>";
    return html;
  }

  function matchesQ(card, q) {
    if (!q) return true;
    var needle = str(q).toLowerCase();
    var hay = [card.code, card.title, card.epic, card.goal, card.route, card.kind, card.assignee, card.status, card.num != null ? "card-" + card.num : ""].map(str).join(" ").toLowerCase();
    return hay.indexOf(needle) >= 0;
  }
  function filterCards(C, stream, map) {
    var state = C.state;
    return stream.filter(function (card) {
      if (!card) return false;
      if (state.filter === "chains" && !isChainMember(card, map)) return false;
      if (state.filter === "returns" && !hasReturn(card)) return false;
      if (state.filter === "active" && !ACTIVE_STATUSES[card.status]) return false;
      if (state.goal && card.goal !== state.goal) return false;
      if (!matchesQ(card, state.q)) return false;
      return true;
    });
  }

  function trackHtml(C, card) {
    var steps = traceOf(card).slice(0, 24);
    if (!steps.length) return '<span class="prod-track" aria-hidden="true"><span class="prod-dot"></span></span>';
    var dots = steps.map(function (s) {
      var node = (s && (s.node || s.stage || s.kind)) || "";
      var color = NODE_VAR[slug(node)] || "--muted";
      var cls = "prod-dot" + (s && s.isReturn ? " is-return" : "");
      var title = C.esc(node + " " + C.dayOf(s && s.date) + (s && s.time ? " " + s.time : ""));
      return '<span class="' + cls + '" title="' + title + '" data-prod-node="' + C.esc(node) + '" style="background:var(' + color + ')"></span>';
    }).join("");
    return '<span class="prod-track" aria-hidden="true">' + dots + "</span>";
  }

  function streamHtml(C, list, state) {
    if (!list.length) return '<div class="empty prod-empty" data-prod-empty="stream">' + C.esc(C.t("production.empty")) + "</div>";
    var rows = list.map(function (card) {
      var selected = card.code && state.selectedCode === card.code;
      var metaParts = [];
      if (card.epic) metaParts.push(card.epic);
      if (card.assignee) metaParts.push(card.assignee);
      var day = C.dayOf(card.created || card.modified);
      if (day) metaParts.push(day);
      if (card.wave) metaParts.push(str(card.wave));
      if (card.seg) metaParts.push(str(card.seg));
      var title = card.title || card.code || "";
      return '<li><button type="button" class="prod-row' + (selected ? " prod-row--selected" : "") + '" data-prod-select="' + C.esc(card.code || "") + '" data-prod-row="' + C.esc(card.code || "") + '"'
        + (selected ? ' aria-current="true"' : "")
        + ' style="--sc:var(' + (STATUS_VAR[card.status] || "--accent") + ')" title="' + C.esc(C.t("production.openCard") + " " + (card.code || "")) + '">'
        + '<span><span class="code">' + C.esc(card.code || "") + "</span>" + (selected ? '<span class="prod-sr-only">' + C.esc(C.t("production.selected")) + "</span>" : "") + "</span>"
        + '<span><span class="prod-row-title">' + C.esc(title) + "</span>"
        + (metaParts.length ? '<span class="prod-row-meta">' + C.esc(metaParts.join(" / ")) + "</span>" : "")
        + cardPips(C, card) + "</span>"
        + trackHtml(C, card)
        + "</button></li>";
    }).join("");
    return '<ol class="prod-stream">' + rows + "</ol>";
  }

  function chainCodesOf(chain, map) {
    var codes = [];
    arr(chain && chain.nodes).forEach(function (entry) {
      (function walk(e) {
        var cs = extractCodes(e);
        if (cs.length) codes.push(cs[0]);
        if (isObj(e) && Array.isArray(e.children)) e.children.forEach(walk);
        if (isObj(e) && Array.isArray(e.nodes)) e.nodes.forEach(walk);
      })(entry);
    });
    return uniqCodes(codes, "");
  }
  function chainNodeRow(C, code, map, state, visited) {
    visited[code] = true;
    var card = resolveCard(code, map);
    var selected = state.selectedCode === code;
    var label = card.title && card.title !== code ? code + " - " + card.title : code;
    return '<button type="button" class="prod-node-row' + (selected ? " prod-node-row--selected" : "") + '" data-prod-select="' + C.esc(code) + '" data-prod-row="' + C.esc(code) + '"'
      + (selected ? ' aria-current="true"' : "") + ">"
      + '<span class="code">' + C.esc(code) + "</span><span>" + C.esc(card.title || code) + "</span>"
      + (card.status ? '<span class="prod-step-meta">' + C.esc(statusText(C, card)) + "</span>" : "")
      + (returnCount(card) > 0 ? '<span class="pip no">' + C.esc(C.t("production.returns") + ": " + C.fmt(returnCount(card))) + "</span>" : "")
      + '<span class="prod-sr-only">' + C.esc(label) + "</span></button>";
  }
  function chainTreeHtml(C, entries, map, state, visited) {
    if (!entries.length) return "";
    var items = entries.map(function (entry) {
      var code = extractCodes(entry)[0];
      if (!code || visited[code]) return "";
      var row = chainNodeRow(C, code, map, state, visited);
      var children = isObj(entry) && Array.isArray(entry.children) ? entry.children : (isObj(entry) && Array.isArray(entry.nodes) ? entry.nodes : []);
      var inner = children.length ? chainTreeHtml(C, children, map, state, visited) : "";
      return "<li>" + row + inner + "</li>";
    }).join("");
    return items ? '<ul class="prod-tree">' + items + "</ul>" : "";
  }
  function chainsHtml(C, chains, map, state) {
    if (!chains.length) return '<div class="empty prod-empty" data-prod-empty="chains">' + C.esc(C.t("production.emptyChains")) + "</div>";
    var sections = chains.map(function (chain, idx) {
      var rootCode = str((chain && (chain.rootCode || (isObj(chain.card) && chain.card.code))) || "");
      var rootCard = (chain && isObj(chain.card)) ? chain.card : resolveCard(rootCode, map);
      if (!rootCode && rootCard && rootCard.code) rootCode = rootCard.code;
      var codes = chainCodesOf(chain, map);
      var total = chain && chain.totalCards != null ? num(chain.totalCards) : codes.length;
      var done = chain && chain.doneCards != null ? num(chain.doneCards) : codes.filter(function (c) { var x = map[c]; return x && x.status === "done"; }).length;
      var active = chain && chain.activeCards != null ? num(chain.activeCards) : codes.filter(function (c) { var x = map[c]; return x && ACTIVE_STATUSES[x.status]; }).length;
      var rets = chain && chain.returnCount != null ? num(chain.returnCount) : codes.reduce(function (a, c) { return a + returnCount(map[c]); }, 0);
      var meta = C.t("production.chainMeta", { total: C.fmt(total), done: C.fmt(done), active: C.fmt(active), returns: C.fmt(rets) });
      var visited = {};
      if (rootCode) visited[rootCode] = true;
      var open = idx === 0 || state.selectedCode === rootCode;
      var tree = chainTreeHtml(C, arr(chain && chain.nodes), map, state, visited);
      return '<section class="panel prod-chain"><details data-prod-chain="' + C.esc(rootCode) + '"' + (open ? " open" : "") + ">"
        + "<summary><span class=\"code\">" + C.esc(rootCode) + "</span><span>" + C.esc(rootCard.title || rootCode) + "</span>"
        + '<span class="prod-step-meta">' + C.esc(meta) + "</span></summary>"
        + tree + "</details></section>";
    }).join("");
    return '<div class="prod-chains">' + sections + "</div>";
  }

  function formatFactValue(v) {
    if (v == null) return null;
    if (typeof v === "string") return v || null;
    if (typeof v === "number" || typeof v === "boolean") return str(v);
    if (Array.isArray(v)) {
      var parts = v.map(function (x) { return formatFactValue(x); }).filter(Boolean);
      return parts.length ? parts.join(", ") : null;
    }
    if (isObj(v)) {
      var order = ["pass", "passed", "verdict", "result", "outcome", "status", "confidence", "gap", "clarity", "noul", "role", "roleDelta", "model", "attempt"];
      var parts2 = [];
      order.forEach(function (k) {
        if (v[k] != null && (typeof v[k] === "string" || typeof v[k] === "number" || typeof v[k] === "boolean")) parts2.push(k + ": " + v[k]);
      });
      if (!parts2.length) Object.keys(v).slice(0, 6).forEach(function (k) {
        var fv = formatFactValue(v[k]);
        if (fv) parts2.push(k + ": " + fv);
      });
      return parts2.length ? parts2.join(", ") : null;
    }
    return str(v);
  }
  function stepFacts(C, step, card) {
    var facts = [];
    if (step && step.plumb != null) {
      var verdict = plumbVerdict(step.plumb);
      if (verdict === "pass") facts.push(C.t("production.plumbPass"));
      else if (verdict === "fail") facts.push(C.t("production.plumbFail"));
      var pf = formatFactValue(step.plumb);
      if (pf && !(verdict && (pf === "true" || pf === "false"))) facts.push("Plumb: " + pf);
    }
    if (step && step.roleDelta != null) {
      var rd = formatFactValue(step.roleDelta);
      if (rd) facts.push(C.t("production.roleDelta") + ": " + rd);
    }
    if (step && step.attempt != null && step.attempt !== "") facts.push(C.t("production.attemptFact", { attempt: step.attempt }));
    if (step && step.isReturn && step.returnTarget) facts.push(C.t("production.returnTo", { target: step.returnTarget }));
    if (card && arr(card.kitParts).length && step && step.node && slug(step.node) === "kit") {
      var kp = arr(card.kitParts).map(function (x) { return formatFactValue(x); }).filter(Boolean).join(", ");
      if (kp) facts.push(C.t("production.kitParts") + ": " + kp);
    }
    if (!facts.length) return "";
    return '<details class="prodv-facts prod-facts"><summary>' + C.esc(C.t("production.facts")) + "</summary><ul>"
      + facts.map(function (f) { return "<li>" + C.esc(f) + "</li>"; }).join("") + "</ul></details>";
  }
  function sortedSteps(card) {
    var steps = traceOf(card).slice();
    return steps.map(function (s, i) { return { s: s, i: i }; }).sort(function (a, b) {
      var ai = a.s && typeof a.s.index === "number" ? a.s.index : a.i;
      var bi = b.s && typeof b.s.index === "number" ? b.s.index : b.i;
      return ai === bi ? a.i - b.i : ai - bi;
    }).map(function (x) { return x.s; });
  }
  function trunc(s, n) { s = str(s); return s.length > n ? s.slice(0, n - 1) + "..." : s; }

  function buildLinkGraphSvgInner(card, map, C) {
    var W = 720, nodeW = 190, rowH = 52, gap = 10, top = 34;
    var colX = [10, 265, 520];
    if (!card || (!(card.code) && !(card.title))) {
      return '<svg class="prodv-linkgraph" viewBox="0 0 720 90" role="img" aria-label="' + C.esc(C.t("production.noCard")) + '">'
        + '<text x="360" y="50" text-anchor="middle" class="prodv-graph-title">' + C.esc(C.t("production.noCard")) + "</text></svg>";
    }
    var links = cardLinks(card);
    var preds = links.preds.slice(0, 10), sucs = links.sucs.slice(0, 10), sims = links.sims.slice(0, 8);
    var rows = Math.max(preds.length, sucs.length, 1);
    var simTop = top + rows * (rowH + gap) + 16;
    var H = sims.length ? simTop + rowH + 14 : top + rows * (rowH + gap) + 8;
    function startY(len) { return top + ((rows - len) * (rowH + gap)) / 2; }
    function nodeY(len, i) { return startY(len) + i * (rowH + gap); }
    var centerY = top + ((rows - 1) * (rowH + gap)) / 2;
    var centerNodeY = nodeY(1, 0);
    var edges = "";
    preds.forEach(function (code, i) {
      var y = nodeY(preds.length, i) + rowH / 2;
      edges += '<line class="prodv-edge" x1="' + (colX[0] + nodeW) + '" y1="' + y + '" x2="' + colX[1] + '" y2="' + (centerNodeY + rowH / 2) + '"></line>';
    });
    sucs.forEach(function (code, i) {
      var y = nodeY(sucs.length, i) + rowH / 2;
      edges += '<line class="prodv-edge" x1="' + (colX[1] + nodeW) + '" y1="' + (centerNodeY + rowH / 2) + '" x2="' + colX[2] + '" y2="' + y + '"></line>';
    });
    sims.forEach(function (code, i) {
      var sx = Math.max(10, (W - sims.length * (nodeW + 10) + 10) / 2) + i * (nodeW + 10);
      edges += '<line class="prodv-edge prodv-edge--similar" stroke-dasharray="5 4" x1="360" y1="' + (centerNodeY + rowH) + '" x2="' + (sx + nodeW / 2) + '" y2="' + simTop + '"></line>';
    });
    function nodeGroup(code, x, y, current) {
      var c = resolveCard(code, map);
      var title = c.title || code;
      return '<g class="prodv-linknode' + (current ? " is-current" : "") + '" data-prod-select="' + C.esc(code) + '" tabindex="0" role="button"'
        + ' aria-label="' + C.esc(code + " " + title) + '"><title>' + C.esc(code + " - " + title) + "</title>"
        + '<rect x="' + x + '" y="' + y + '" width="' + nodeW + '" height="' + rowH + '" rx="8"></rect>'
        + '<text class="prodv-graph-code" x="' + (x + 12) + '" y="' + (y + 21) + '">' + C.esc(code) + "</text>"
        + '<text class="prodv-graph-title" x="' + (x + 12) + '" y="' + (y + 39) + '">' + C.esc(trunc(title, 28)) + "</text></g>";
    }
    var nodes = "";
    preds.forEach(function (code, i) { nodes += nodeGroup(code, colX[0], nodeY(preds.length, i), false); });
    if (card.code) nodes += nodeGroup(card.code, colX[1], centerNodeY, true);
    sucs.forEach(function (code, i) { nodes += nodeGroup(code, colX[2], nodeY(sucs.length, i), false); });
    sims.forEach(function (code, i) {
      var sx = Math.max(10, (W - sims.length * (nodeW + 10) + 10) / 2) + i * (nodeW + 10);
      nodes += nodeGroup(code, sx, simTop, false);
    });
    var heads = '<text class="prodv-graph-head" x="' + (colX[0] + 4) + '" y="20">' + C.esc(C.t("production.pred")) + "</text>"
      + '<text class="prodv-graph-head" x="' + (colX[1] + 4) + '" y="20">' + C.esc(card.code || "") + "</text>"
      + '<text class="prodv-graph-head" x="' + (colX[2] + 4) + '" y="20">' + C.esc(C.t("production.succ")) + "</text>"
      + (sims.length ? '<text class="prodv-graph-head" x="10" y="' + (simTop - 4) + '">' + C.esc(C.t("production.similar")) + "</text>" : "");
    return '<svg class="prodv-linkgraph" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + C.esc(C.t("production.links") + " " + (card.code || "")) + '">'
      + heads + edges + nodes + "</svg>";
  }
  function buildLinkGraphSvg(card, cardsByCode, ctx) {
    var C = normCtx(ctx);
    var map = getCardsByCode(C, cardsByCode);
    return buildLinkGraphSvgInner(card, map, C);
  }

  function passportHtmlInner(card, C, map) {
    if (!card || (!(card.code) && !(card.title))) {
      return '<section class="panel prod-passport prodv-passport" data-prod-passport><div class="empty prodv-empty">' + C.esc(C.t("production.passportEmpty")) + "</div></section>";
    }
    var steps = sortedSteps(card);
    var stepsHtml;
    if (!steps.length) {
      stepsHtml = '<div class="empty prodv-empty">' + C.esc(C.t("production.noTrace")) + "</div>";
    } else {
      stepsHtml = '<ol class="prod-steps">' + steps.map(function (step, i) {
        var node = (step && (step.node || step.stage || step.kind)) || "-";
        var nodeSlug = slug(node) || "step";
        var color = NODE_VAR[nodeSlug] || "--muted";
        var meta = [];
        var stage = step && (step.stage || step.kind);
        if (stage && stage !== node) meta.push(stage);
        var when = (step && C.dayOf(step.date)) || (step && step.date) || "";
        if (step && step.time) when = (when ? when + " " : "") + step.time;
        if (when) meta.push(when);
        var summary = (step && (step.summary || step.title || step.text)) || "";
        var loop = "";
        if (step && step.isReturn) {
          loop = '<span class="prod-loop" aria-hidden="true"></span><span class="prod-loop-badge" data-prod-loop="true" data-is-return="true">'
            + C.esc(step.returnTarget ? C.t("production.returnTo", { target: step.returnTarget }) : C.t("production.returnLoop")) + "</span>";
        }
        return '<li class="prod-step prodv-step' + (step && step.isReturn ? " prod-step--return is-return" : "") + '" data-prod-step="' + i + '"'
          + (step && step.isReturn ? ' data-is-return="true"' + (step.returnTarget ? ' data-return-target="' + C.esc(step.returnTarget) + '"' : "") : "") + ">"
          + '<div class="prod-step-head"><span class="prod-dot" style="background:var(' + color + ')"></span>'
          + '<span class="prod-step-node">' + C.esc(node) + "</span>"
          + (meta.length ? '<span class="prod-step-meta">' + C.esc(meta.join(" / ")) + "</span>" : "")
          + (step && step.attempt != null ? '<span class="pip spend">' + C.esc(C.t("production.attemptFact", { attempt: step.attempt })) + "</span>" : "")
          + "</div>"
          + (summary ? '<p class="prod-step-summary">' + C.esc(summary) + "</p>" : "")
          + loop + stepFacts(C, step, card) + "</li>";
      }).join("") + "</ol>";
    }
    var kitParts = arr(card.kitParts).map(function (x) { return formatFactValue(x); }).filter(Boolean);
    var kitHtml = kitParts.length ? '<div class="prod-kitparts"><span class="prod-step-meta">' + C.esc(C.t("production.kitParts")) + ":</span> "
      + kitParts.map(function (p) { return '<span class="pip">' + C.esc(p) + "</span>"; }).join("") + "</div>" : "";
    var dur = spendDuration(card);
    var durHtml = dur != null ? ' <span class="pip spend">' + C.esc(C.fmtSec(dur)) + "</span>" : "";
    var graph = buildLinkGraphSvgInner(card, map, C);
    return '<section class="panel prod-passport prodv-passport" data-prod-passport data-prod-passport-code="' + C.esc(card.code || "") + '">'
      + '<div class="prod-pass-head"><span class="code">' + C.esc(card.code || "") + '</span><span class="prod-pass-title">' + C.esc(card.title || card.code || "") + "</span></div>"
      + '<div class="prod-pips">' + cardPips(C, card) + durHtml + '<span class="pip">' + C.esc(C.t("production.passport")) + "</span></div>"
      + kitHtml + stepsHtml
      + '<div class="prod-links prodv-passport-links"><h4>' + C.esc(C.t("production.links")) + "</h4>" + graph + "</div>"
      + "</section>";
  }
  function buildPassportHtml(card, ctx) {
    var C = normCtx(ctx);
    var map = getCardsByCode(C, null);
    return passportHtmlInner(card, C, map);
  }

  function lifeStepWhen(C, step) {
    var when = C.dayOf(step && step.date) || (step && step.date) || "";
    if (step && step.time) when = (when ? when + " " : "") + step.time;
    return when;
  }
  function lifeNodeChip(C, label, nodeKey, when) {
    var color = NODE_VAR[slug(nodeKey || label)] || "--muted";
    return '<span class="prod-life-node" style="--lc:var(' + color + ')"><b>' + C.esc(label) + "</b>"
      + (when ? ' <span class="prod-life-when">' + C.esc(when) + "</span>" : "") + "</span>";
  }
  function lifeItem(C, nodeKey, labelHtml, when, miss) {
    var color = NODE_VAR[slug(nodeKey || "")] || "--muted";
    return '<li class="prod-life-item' + (miss ? " prod-life-item--miss" : "") + '" style="--lc:var(' + color + ')">'
      + labelHtml + (when ? ' <span class="prod-life-when">' + C.esc(when) + "</span>" : "") + "</li>";
  }
  function lifePathHtmlInner(card, C, map) {
    if (!card || (!(card.code) && !(card.title))) {
      return '<div class="prod-life-overlay" data-prod-life-overlay><div class="prod-life-modal" role="dialog" aria-modal="true" aria-label="'
        + C.esc(C.t("production.lifePath")) + '"><div class="prod-life-head"><span class="prod-life-title">'
        + C.esc(C.t("production.noCard")) + '</span><button type="button" class="prod-life-close" data-prod-life-close>'
        + C.esc(C.t("production.lifeCloseBtn")) + "</button></div></div></div>";
    }
    var lp = isObj(card.lifePath) ? card.lifePath : {};
    var steps = sortedSteps(card);
    var hasTrace = steps.length > 0;
    var createdWhen = C.dayOf(lp.created || card.created) || "";
    var completedWhen = C.dayOf(lp.completedAt || card.completedAt) || "";
    var firstByNode = {};
    steps.forEach(function (s) {
      var n = s && slug(s.node || "");
      if (n && !firstByNode[n]) firstByNode[n] = s;
    });
    var routeParts = [];
    var routeSeq = [["Intent", "production.lifeOrigin"], ["Spec", "production.lifeSpec"], ["Plumb", "production.lifePlumb"], ["Kit", "production.lifeKit"], ["Run", "production.lifeRun"], ["Core", "production.lifeClose"]];
    routeSeq.forEach(function (pair, idx) {
      var st = firstByNode[slug(pair[0])];
      if (st) {
        if (routeParts.length) routeParts.push('<span class="prod-life-arrow" aria-hidden="true">\u2192</span>');
        routeParts.push(lifeNodeChip(C, C.t(pair[1]) + " \u00b7 " + pair[0], pair[0], lifeStepWhen(C, st)));
      }
      void idx;
    });
    if (!routeParts.length) routeParts.push(lifeNodeChip(C, C.t("production.lifeCreated"), "Intent", createdWhen));
    var routeHtml = '<div class="prod-life-route">' + routeParts.join("") + "</div>";
    var items = [];
    items.push(lifeItem(C, "Intent", "<b>" + C.esc(C.t("production.lifeCreated")) + "</b> \u00b7 " + C.esc(card.code || "") + " \u00b7 " + C.esc(card.title || card.code || ""), createdWhen, false));
    var specStep = firstByNode["spec"];
    if (specStep) items.push(lifeItem(C, "Spec", "<b>" + C.esc(C.t("production.lifeSpec")) + "</b> \u00b7 " + C.esc(specStep.summary || ""), lifeStepWhen(C, specStep), false));
    var plumbSteps = steps.filter(function (s) { return s && (s.kind === "plumb" || slug(s.node || "") === "plumb"); });
    if (plumbSteps.length) {
      plumbSteps.forEach(function (s) {
        var verdict = s.plumb != null ? plumbVerdict(s.plumb) : null;
        var facts = [];
        if (s.plumb && isObj(s.plumb)) {
          if (s.plumb.role) facts.push(C.t("production.lifeRole") + ": " + s.plumb.role);
          if (s.plumb.confidence != null) facts.push("confidence: " + s.plumb.confidence);
          if (s.plumb.gap != null) facts.push("gap: " + s.plumb.gap);
          if (s.plumb.clarity != null) facts.push("clarity: " + s.plumb.clarity + (s.plumb.clarityMax != null ? "/" + s.plumb.clarityMax : ""));
          if (s.plumb.noul != null) facts.push("noul: " + s.plumb.noul);
          if (s.plumb.model) facts.push(s.plumb.model);
        }
        var label = "<b>" + C.esc(C.t("production.lifePlumb")) + "</b>";
        if (verdict === "pass") label += " \u00b7 " + C.esc(C.t("production.plumbPass"));
        else if (verdict === "fail") label += " \u00b7 " + C.esc(C.t("production.plumbFail"));
        if (facts.length) label += " \u00b7 " + C.esc(facts.join(" \u00b7 "));
        if (s.summary) label += " \u2014 " + C.esc(s.summary);
        items.push(lifeItem(C, "Plumb", label, lifeStepWhen(C, s), verdict === "fail"));
      });
    } else {
      items.push(lifeItem(C, "Plumb", "<b>" + C.esc(C.t("production.lifePlumb")) + "</b> \u00b7 " + C.esc(C.t("production.lifePlumbNone")), "", true));
    }
    var roleText = lp.role || "";
    if (!roleText && isObj(card.kitParts) && card.kitParts.role) roleText = str(card.kitParts.role).replace(/`/g, "");
    var kitStep = firstByNode["kit"] || steps.filter(function (s) { return s && s.roleDelta; })[0];
    if (roleText) {
      var roleLabel = "<b>" + C.esc(C.t("production.lifeRole")) + "</b> \u00b7 " + C.esc(roleText);
      if (lp.model) roleLabel += " \u00b7 " + C.esc(lp.model);
      if (kitStep && kitStep.summary) roleLabel += " \u2014 " + C.esc(kitStep.summary);
      items.push(lifeItem(C, "Kit", roleLabel, kitStep ? lifeStepWhen(C, kitStep) : "", false));
    } else {
      items.push(lifeItem(C, "Kit", "<b>" + C.esc(C.t("production.lifeRole")) + "</b> \u00b7 " + C.esc(C.t("production.lifeRoleNone")), "", true));
    }
    var runSteps = steps.filter(function (s) { return s && (slug(s.node || "") === "run" || s.kind === "attempt"); });
    if (runSteps.length) {
      var attText = C.t("production.lifeRun") + " \u00b7 " + C.t("production.attempts") + ": " + C.fmt(attemptsOf(card));
      var tok = spendTokens(card);
      if (tok != null) attText += " \u00b7 " + C.t("production.statTokens") + " " + C.fmtC(tok);
      var lastRun = runSteps[runSteps.length - 1];
      if (lastRun && lastRun.summary) attText += " \u2014 " + lastRun.summary;
      items.push(lifeItem(C, "Run", "<b>" + C.esc(attText) + "</b>", lifeStepWhen(C, lastRun), false));
    }
    var contourBlocks = [];
    var contourSteps = steps.filter(function (s) { return s && s.contour; });
    var archStep = contourSteps.filter(function (s) { return s.contour === "archivist"; })[0] || null;
    var arch = isObj(lp.archivist) ? lp.archivist : null;
    if (arch && arch.inQueue) {
      var archLabel = "<b>" + C.esc(C.t("production.lifeArchivist")) + "</b>";
      if (arch.needsConsolidate || arch.needsDraft) archLabel += " \u00b7 " + C.esc(C.t("production.lifeArchivistPending"));
      if (arch.sections && arch.sections.length) archLabel += " \u00b7 " + C.esc(arch.sections.join(", "));
      if (arch.lastModel) archLabel += " \u00b7 " + C.esc(arch.lastModel);
      var archWhen = archStep ? lifeStepWhen(C, archStep) : (arch.lastRunAt ? C.dayOf(arch.lastRunAt) : "");
      contourBlocks.push(lifeItem(C, "Archivist", archLabel + (archStep && archStep.summary ? " \u2014 " + C.esc(archStep.summary) : ""), archWhen, false));
    } else if (archStep) {
      contourBlocks.push(lifeItem(C, "Archivist", "<b>" + C.esc(C.t("production.lifeArchivist")) + "</b> \u2014 " + C.esc(archStep.summary || ""), lifeStepWhen(C, archStep), false));
    } else {
      contourBlocks.push(lifeItem(C, "Archivist", "<b>" + C.esc(C.t("production.lifeArchivist")) + "</b> \u00b7 " + C.esc(C.t("production.lifeArchivistNone")), "", true));
    }
    var assets = isObj(lp.assets) ? lp.assets : null;
    var descStep = contourSteps.filter(function (s) { return s.contour === "describer"; })[0] || null;
    if (assets && assets.total > 0) {
      var descLabel = "<b>" + C.esc(C.t("production.lifeDescriber")) + "</b> \u00b7 " + C.fmt(assets.described) + "/" + C.fmt(assets.total);
      if (assets.models && assets.models.length) descLabel += " \u00b7 " + C.esc(assets.models.join(", "));
      var descWhen = descStep ? lifeStepWhen(C, descStep) : (assets.lastDescribed || "");
      var missDesc = assets.described < assets.total;
      contourBlocks.push(lifeItem(C, "Describer", descLabel + (missDesc ? " \u00b7 " + C.esc(C.t("production.lifeDescriberPending")) : "") + (descStep && descStep.summary ? " \u2014 " + C.esc(descStep.summary) : ""), descWhen, missDesc));
    } else if (descStep) {
      contourBlocks.push(lifeItem(C, "Describer", "<b>" + C.esc(C.t("production.lifeDescriber")) + "</b> \u2014 " + C.esc(descStep.summary || ""), lifeStepWhen(C, descStep), false));
    } else {
      contourBlocks.push(lifeItem(C, "Describer", "<b>" + C.esc(C.t("production.lifeDescriber")) + "</b> \u00b7 " + C.esc(C.t("production.lifeDescriberNone")), "", true));
    }
    var brokerSteps = contourSteps.filter(function (s) { return s.contour === "broker"; });
    if (brokerSteps.length) {
      brokerSteps.forEach(function (s) {
        contourBlocks.push(lifeItem(C, "Broker", "<b>" + C.esc(C.t("production.lifeBroker")) + "</b> \u2014 " + C.esc(s.summary || ""), lifeStepWhen(C, s), false));
      });
    } else {
      contourBlocks.push(lifeItem(C, "Broker", "<b>" + C.esc(C.t("production.lifeBroker")) + "</b> \u00b7 " + C.esc(C.t("production.lifeBrokerNone")), "", true));
    }
    var approvals = arr(lp.approvals);
    if (!approvals.length) {
      steps.forEach(function (s) {
        if (s && (s.kind === "approval" || s.kind === "accept" || s.kind === "close")) {
          approvals.push({ node: s.node, when: lifeStepWhen(C, s), summary: s.summary || "" });
        }
      });
    }
    var apprItems = [];
    if (approvals.length) {
      approvals.forEach(function (a) {
        var label = "<b>" + C.esc(a.node || "") + "</b>";
        if (a.summary) label += " \u2014 " + C.esc(a.summary);
        apprItems.push(lifeItem(C, a.node || "Human", label, a.when || "", false));
      });
    } else {
      apprItems.push(lifeItem(C, "Human", "<b>" + C.esc(C.t("production.lifeApprovals")) + "</b> \u00b7 " + C.esc(C.t("production.lifeNoApprovals")), "", true));
    }
    var closeLabel = completedWhen
      ? "<b>" + C.esc(C.t("production.lifeClose")) + "</b> \u00b7 " + C.esc(statusText(C, card) || card.status || "")
      : "<b>" + C.esc(C.t("production.lifeClose")) + "</b> \u00b7 " + C.esc(C.t("production.lifeOpen"));
    var head = '<div class="prod-life-head"><span><span class="code">' + C.esc(card.code || "") + '</span> <span class="prod-life-title">'
      + C.esc(card.title || card.code || "") + "</span></span>"
      + '<button type="button" class="prod-life-close" data-prod-life-close>' + C.esc(C.t("production.lifeCloseBtn")) + "</button></div>"
      + '<div class="prod-life-when">' + C.esc(C.t("production.lifePath")) + " \u00b7 " + C.esc(card.route || "") + " \u00b7 " + C.esc(C.t("production.lifeCreated") + " " + createdWhen) + "</div>";
    var openFull = C.openCard ? '<div class="prod-life-open"><button type="button" class="prod-life-close" data-prod-life-open="' + C.esc(card.code || "") + '">' + C.esc(C.t("production.lifeOpenFull")) + "</button></div>" : "";
    var bodyInner = head
      + '<h4 class="prod-life-h">' + C.esc(C.t("production.lifeOrigin")) + " / " + C.esc(C.t("production.passport")) + "</h4>" + routeHtml
      + '<h4 class="prod-life-h">' + C.esc(C.t("production.lifePath")) + "</h4>"
      + '<ul class="prod-life-list">' + items.join("") + "</ul>"
      + (hasTrace ? "" : '<div class="empty prodv-empty">' + C.esc(C.t("production.noTrace")) + "</div>")
      + '<h4 class="prod-life-h">' + C.esc(C.t("production.lifeContours")) + "</h4>"
      + '<ul class="prod-life-list">' + contourBlocks.join("") + "</ul>"
      + '<h4 class="prod-life-h">' + C.esc(C.t("production.lifeApprovals")) + "</h4>"
      + '<ul class="prod-life-list">' + apprItems.join("") + lifeItem(C, "Core", closeLabel, completedWhen, !completedWhen) + "</ul>"
      + openFull;
    void map;
    return '<div class="prod-life-overlay" data-prod-life-overlay><div class="prod-life-modal" role="dialog" aria-modal="true" aria-label="'
      + C.esc(C.t("production.lifePath") + " " + (card.code || "")) + '">' + bodyInner + "</div></div>";
  }
  function buildLifePathHtml(card, ctx) {
    var C = normCtx(ctx);
    var map = getCardsByCode(C, null);
    return lifePathHtmlInner(card, C, map);
  }

  function pageHtml(C) {
    var stream = getStream(C);
    var map = getCardsByCode(C, null);
    var chains = getChains(C, stream, map);
    var summary = getSummary(C, stream, chains);
    var state = C.state;
    if (state.mode !== "chains") state.mode = "stream";
    var goals = distinctGoals(stream);
    var selected = state.selectedCode ? map[state.selectedCode] : null;
    if (!selected) {
      var candidates = state.mode === "chains"
        ? chains.map(function (ch) { return resolveCard(ch.rootCode || (ch.card && ch.card.code) || "", map); }).filter(function (c) { return c && c.code; })
        : filterCards(C, stream, map);
      selected = candidates.length ? candidates[0] : null;
      if (selected) state.selectedCode = selected.code;
    }
    var body = state.mode === "chains" ? chainsHtml(C, chains, map, state) : streamHtml(C, filterCards(C, stream, map), state);
    var lifeHtml = "";
    if (state.lifeCode) {
      var lifeCard = map[state.lifeCode] || null;
      lifeHtml = lifePathHtmlInner(lifeCard, C, map);
    }
    return '<div class="prodv-wrap prod-wrap" data-prod-mode-active="' + C.esc(state.mode) + '">'
      + statsHtml(C, summary) + toolbarHtml(C, goals) + body + passportHtmlInner(selected, C, map) + lifeHtml + "</div>";
  }

  function ensureStyles(container) {
    try {
      var doc = container && container.ownerDocument;
      if (!doc || typeof doc.getElementById !== "function" || typeof doc.createElement !== "function") return;
      if (doc.getElementById("prodv-styles")) return;
      var style = doc.createElement("style");
      style.id = "prodv-styles";
      style.textContent = STYLES;
      (doc.head || doc.body || doc.documentElement).appendChild(style);
    } catch (e) { /* SSR / fake DOM: styles are exported separately for Wave 2 to inject */ }
  }
  function isDomContainer(v) {
    return !!v && typeof v === "object" && "innerHTML" in v && typeof v.addEventListener === "function";
  }
  function renderProductionView(containerOrOpts, opts) {
    var container = null;
    var ctx = {};
    if (isDomContainer(containerOrOpts)) { container = containerOrOpts; ctx = isObj(opts) ? opts : {}; }
    else if (isObj(containerOrOpts)) {
      ctx = {};
      for (var k in containerOrOpts) ctx[k] = containerOrOpts[k];
      if (isObj(opts)) for (var k2 in opts) ctx[k2] = opts[k2];
      if (isDomContainer(ctx.container)) container = ctx.container;
    } else if (isObj(opts)) { ctx = opts; }
    var C = normCtx(ctx);
    var html = pageHtml(C);
    if (container) {
      try { container.__prodState = {}; for (var k3 in C.state) container.__prodState[k3] = C.state[k3]; } catch (e) {}
      ensureStyles(container);
      container.innerHTML = html;
      var bindCtx = {};
      for (var k4 in ctx) bindCtx[k4] = ctx[k4];
      bindCtx.state = C.state;
      bindProductionView(container, bindCtx);
    }
    return html;
  }

  function dataOf(el, key, camel) {
    if (!el) return null;
    if (el.dataset && el.dataset[camel] != null) return el.dataset[camel];
    if (typeof el.getAttribute === "function") { var v = el.getAttribute(key); if (v != null) return v; }
    return null;
  }
  function closestFrom(target, sel, boundary) {
    var el = target;
    var guard = 0;
    while (el && guard++ < 40) {
      if (typeof el.closest === "function") { try { return el.closest(sel); } catch (e) { return null; } }
      if (typeof el.matches === "function") { try { if (el.matches(sel)) return el; } catch (e) {} }
      if (el === boundary) break;
      el = el.parentElement || el.parentNode || null;
    }
    return null;
  }
  function bindProductionView(container, handlers) {
    if (!container || typeof container.addEventListener !== "function") return false;
    handlers = isObj(handlers) ? handlers : {};
    try { container.__prodHandlers = handlers; } catch (e) {}
    if (container.__prodBound) return true;
    try { container.__prodBound = true; } catch (e) {}
    function currentState() {
      var out = {};
      for (var k in DEFAULT_STATE) out[k] = DEFAULT_STATE[k];
      var hs = isObj(handlers.state) ? handlers.state : {};
      for (var k2 in hs) out[k2] = hs[k2];
      var cs = isObj(container.__prodState) ? container.__prodState : {};
      for (var k3 in cs) out[k3] = cs[k3];
      return out;
    }
    function setState(patch) {
      var next = currentState();
      for (var k in patch) next[k] = patch[k];
      try { container.__prodState = next; } catch (e) {}
      return next;
    }
    function emit(patch) {
      var next = setState(patch);
      if (typeof handlers.onStateChange === "function") { try { handlers.onStateChange(next, container); } catch (e) {} }
      return next;
    }
    function selectCode(code) {
      if (!code) return;
      var next = setState({ selectedCode: code, lifeCode: code });
      if (typeof handlers.onSelectCard === "function") { try { handlers.onSelectCard(code, next, container); } catch (e) {} return; }
      if (typeof handlers.onStateChange === "function") { try { handlers.onStateChange(next, container); } catch (e) {} return; }
      if (typeof handlers.openCard === "function") { try { handlers.openCard(code); } catch (e) {} }
    }
    function closeLife() { emit({ lifeCode: "" }); }
    function onClick(ev) {
      var target = ev && ev.target;
      var lifeCloseEl = closestFrom(target, "[data-prod-life-close]", container);
      if (lifeCloseEl) { closeLife(); return; }
      var lifeOpenEl = closestFrom(target, "[data-prod-life-open]", container);
      if (lifeOpenEl) {
        var openCode = dataOf(lifeOpenEl, "data-prod-life-open", "prodLifeOpen");
        // Clear the life window in the HOST state first (emit), otherwise the
        // next poll re-render would put the window back over the full card.
        emit({ lifeCode: "" });
        if (typeof handlers.openCard === "function" && openCode) { try { handlers.openCard(openCode); } catch (e) {} }
        return;
      }
      if (target && typeof target.getAttribute === "function" && target.getAttribute("data-prod-life-overlay") != null) { closeLife(); return; }
      var modeEl = closestFrom(target, "[data-prod-mode]", container);
      if (modeEl) { var m = dataOf(modeEl, "data-prod-mode", "prodMode"); if (m) emit({ mode: m }); return; }
      var filterEl = closestFrom(target, "[data-prod-filter]", container);
      if (filterEl) { var f = dataOf(filterEl, "data-prod-filter", "prodFilter"); if (f) emit({ filter: f }); return; }
      var selEl = closestFrom(target, "[data-prod-select]", container);
      if (selEl) { var code = dataOf(selEl, "data-prod-select", "prodSelect"); if (code) selectCode(code); }
    }
    function onInput(ev) {
      var target = ev && ev.target;
      var el = closestFrom(target, "[data-prod-search]", container);
      if (el) emit({ q: el.value != null ? str(el.value) : "" });
    }
    function onChange(ev) {
      var target = ev && ev.target;
      var el = closestFrom(target, "[data-prod-goal]", container);
      if (el) emit({ goal: el.value != null ? str(el.value) : "" });
    }
    function onKeydown(ev) {
      if (ev && ev.key === "Escape") { closeLife(); return; }
      if (!ev || (ev.key !== "Enter" && ev.key !== " ")) return;
      var selEl = closestFrom(ev.target, "[data-prod-select]", container);
      if (!selEl) return;
      if (typeof ev.preventDefault === "function") ev.preventDefault();
      var code = dataOf(selEl, "data-prod-select", "prodSelect");
      if (code) selectCode(code);
    }
    container.addEventListener("click", onClick);
    container.addEventListener("input", onInput);
    container.addEventListener("change", onChange);
    container.addEventListener("keydown", onKeydown);
    return true;
  }

  return {
    STYLES: STYLES,
    renderProductionView: renderProductionView,
    bindProductionView: bindProductionView,
    buildPassportHtml: buildPassportHtml,
    buildLifePathHtml: buildLifePathHtml,
    buildLinkGraphSvg: buildLinkGraphSvg
  };
});

// ---- views-extra.js ----
    // ---- economy tab (Wave 1 layers 1-2 + Wave 2 layers 3-4) ----
    function brokerPrice(v) { return v == null ? "unknown" : "$" + Number(v); }
    function brokerAvgSec(r) {
      if (r.avgSec == null) return "\u2014";
      return r.avgSec < 60 ? Math.round(r.avgSec) + " " + ecoT("eco.unit.sec", "s") : fmtSec(r.avgSec);
    }
    function ecoT(key, fallback, params) {
      if (typeof dt === "function") return dt(key, fallback, params);
      const v = t(key, params);
      if (v !== key) return v;
      let out = fallback;
      if (params) for (const [k, val] of Object.entries(params)) out = String(out).split("{" + k + "}").join(String(val));
      return out;
    }

    function ecoLayer1PulseHtml(data, stats, cards) {
      const eco = stats?.eco || {};
      const list = Array.isArray(cards) ? cards : [];

      const tokens = eco.tokens || 0;
      const cache = Math.min(tokens, eco.cache || 0);
      const freshInput = Math.max(0, tokens - cache);
      const output = eco.out || 0;
      const barTotal = cache + freshInput + output;
      const cacheSegPct = barTotal ? (cache / barTotal) * 100 : 0;
      const inputSegPct = barTotal ? (freshInput / barTotal) * 100 : 0;
      const outSegPct = barTotal ? (output / barTotal) * 100 : 0;

      const cacheShare = eco.cacheShare != null ? Math.max(0, Math.min(100, eco.cacheShare)) : null;
      const circ = 119.38;
      const cacheOffset = cacheShare != null ? (circ * (1 - cacheShare / 100)).toFixed(2) : circ.toFixed(2);

      const secCards = list.filter((c) => (c.spend && c.spend.sec > 0) || (c.attempts || 0) > 0);
      // Honest denominator: seconds are averaged over cards that actually
      // recorded attempts (the previous caption read as "per card" overall).
      const avgSec = secCards.length && (eco.sec || 0) > 0 ? Math.round(eco.sec / secCards.length) : 0;
      const avgSecStr = avgSec > 0 ? (avgSec < 60 ? avgSec + " " + ecoT("eco.unit.sec", "s") : fmtSec(avgSec)) : "\u2014";
      const usd = eco.usd || 0;
      const usdStr = usd > 0 ? "$" + (usd >= 0.1 ? usd.toFixed(2) : Number(usd.toFixed(5))) : "";

      const cardsWithAtt = list.filter((c) => (c.attempts || 0) > 0);
      const firstPassCnt = cardsWithAtt.filter((c) => (c.attempts || 0) === 1 && !(c.returns > 0)).length;
      const firstPassPct = cardsWithAtt.length ? Math.round((firstPassCnt / cardsWithAtt.length) * 100) : null;
      const avgAtt = eco.avg != null ? eco.avg : 0;
      const retCnt = eco.returns || 0;

      const recTotal = eco.attempts || 0;
      const unkCnt = eco.unknown || 0;
      const compPct = recTotal > 0 ? Math.max(0, Math.min(100, 100 - (eco.unknownShare || 0))) : null;
      const compCls = compPct == null ? "mid" : compPct >= 85 ? "ok" : compPct >= 60 ? "mid" : "low";

      return `<div class="dash-l1-tiles eco-l1-tiles" data-eco-layer="pulse">
        <div class="tile hero dash-l1-tile">
          <div class="lbl">${esc(ecoT("eco.kpi.tokens", "Total tokens"))}</div>
          <div>
            <div class="num eco-l1-num-sm">${fmt(tokens)}</div>
            <div class="pulse-bar eco-seg-bar" title="${esc(ecoT("eco.kpi.tokensBreakdown", "Cache {cache} \u00b7 Input {input}", { cache: fmtC(cache), input: fmtC(freshInput) }))} \u00b7 ${esc(ecoT("eco.kpi.outputLine", "Output: {out}", { out: fmt(output) }))}">
              ${cache ? `<span class="pulse-seg eco-seg-cache" style="width:${cacheSegPct.toFixed(1)}%"></span>` : ""}
              ${freshInput ? `<span class="pulse-seg eco-seg-input" style="width:${inputSegPct.toFixed(1)}%"></span>` : ""}
              ${output ? `<span class="pulse-seg eco-seg-out" style="width:${outSegPct.toFixed(1)}%"></span>` : ""}
            </div>
            <div class="eco-kpi-meta">
              <span>${esc(ecoT("eco.kpi.outputLine", "Output: {out}", { out: fmt(output) }))}</span>
              <span>${esc(ecoT("eco.kpi.tokensBreakdown", "Cache {cache} \u00b7 Input {input}", { cache: fmtC(cache), input: fmtC(freshInput) }))}</span>
              ${eco.unknown ? `<span>${esc(ecoT("eco.kpi.tokensNote", "measured tokens only; unknown attempts excluded"))} (${fmt(eco.unknown)} ${esc(ecoT("eco.l2.unknownSeg", "unknown (no number)"))})</span>` : ""}
            </div>
          </div>
        </div>

        <div class="tile dash-l1-tile">
          <div class="lbl">${esc(ecoT("eco.kpi.cache", "Cache efficiency"))}</div>
          <div class="tile-ring-row">
            <svg viewBox="0 0 48 48" class="kpi-ring" aria-hidden="true">
              <circle cx="24" cy="24" r="19" fill="none" stroke="var(--card)" stroke-width="5"></circle>
              <circle cx="24" cy="24" r="19" fill="none" stroke="var(--st-done)" stroke-width="5" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${cacheOffset}" transform="rotate(-90 24 24)"></circle>
              <text x="24" y="24" text-anchor="middle" dominant-baseline="central" class="kpi-ring-txt">${cacheShare != null ? cacheShare + "%" : "\u2014"}</text>
            </svg>
            <div class="tile-ring-meta">
              <div class="num">${cacheShare != null ? cacheShare + "%" : "\u2014"}</div>
              <div class="sub">${eco.cache ? esc(ecoT("eco.kpi.cacheSub", "cache-read: {vol}", { vol: fmtC(eco.cache) })) : esc(ecoT("eco.kpi.cacheNone", "No cached runs"))}</div>
            </div>
          </div>
        </div>

        <div class="tile dash-l1-tile">
          <div class="lbl">${esc(ecoT("eco.kpi.timeCost", "Time & direct cost"))}</div>
          <div>
            <div class="num eco-l1-num-sm">${esc(fmtSec(eco.sec || 0))}</div>
            <div class="eco-kpi-meta">
              <span>${avgSec > 0 ? esc(ecoT("eco.kpi.avgPerCard", "avg {avg} / card with attempts", { avg: avgSecStr })) : esc(ecoT("eco.kpi.noTime", "No duration recorded"))}</span>
              <span>${usd > 0 ? `<span class="eco-usd-val">${esc(ecoT("eco.kpi.directUsd", "direct: {usd}", { usd: usdStr }))}</span>` : esc(ecoT("eco.kpi.subZeroUsd", "subscription \u00b7 $0 direct"))}</span>
            </div>
          </div>
        </div>

        <div class="tile dash-l1-tile">
          <div class="lbl">${esc(ecoT("eco.kpi.quality", "Cost of quality"))}</div>
          <div>
            <div class="num eco-l1-num-sm">${esc(ecoT("eco.kpi.avgAttempts", "{avg} att/card", { avg: avgAtt }))}</div>
            <div class="core-mini-track">
              <div class="core-mini-fill" style="width:${firstPassPct != null ? firstPassPct : 0}%;background:var(--st-done)"></div>
            </div>
            <div class="eco-kpi-meta">
              <span>${firstPassPct != null ? esc(ecoT("eco.kpi.firstPass", "1st-pass: {pct}%", { pct: firstPassPct })) : esc(ecoT("eco.kpi.firstPassNone", "1st-pass: \u2014"))}</span>
              <span>${esc(ecoT("eco.kpi.returnsCnt", "returns: {n}", { n: fmt(retCnt) }))}</span>
            </div>
          </div>
        </div>

        <div class="tile dash-l1-tile">
          <div class="lbl">${esc(ecoT("eco.kpi.telemetry", "Telemetry completeness"))}</div>
          <div>
            <div class="num eco-l1-num-sm">${compPct != null ? compPct + "%" : "\u2014"}</div>
            <div class="mat-track" style="margin-top:8px">
              <div class="mat-fill ${compCls}" style="width:${compPct != null ? compPct : 0}%"></div>
            </div>
            <div class="sub">${recTotal > 0 ? (unkCnt > 0 ? esc(ecoT("eco.kpi.telemetrySub", "unknown: {unk} of {total}", { unk: fmt(unkCnt), total: fmt(recTotal) })) : esc(ecoT("eco.kpi.telemetryClear", "100% \u00b7 {total} records", { total: fmt(recTotal) }))) : esc(ecoT("eco.kpi.telemetryEmpty", "No spend records"))}</div>
          </div>
        </div>
      </div>`;
    }

    function ecoLayer2ResourcesHtml(data, stats, cards) {
      const eco = stats?.eco || {};
      const list = Array.isArray(cards) ? cards : [];

      const byEngine = eco.byEngine || {};
      const engList = Object.entries(byEngine)
        .filter(([, E]) => E && ((E.tokens || 0) > 0 || (E.lines || 0) > 0))
        .sort((a, b) => ((b[1].tokens || 0) - (a[1].tokens || 0)) || ((b[1].lines || 0) - (a[1].lines || 0)));
      const totalEngTokens = engList.reduce((s, [, E]) => s + (E.tokens || 0), 0);
      const totalTokens = eco.tokens || totalEngTokens;
      const cachePct = eco.cacheShare != null
        ? eco.cacheShare
        : (eco.tokensCached && eco.cache ? Math.round((eco.cache / eco.tokensCached) * 100) : null);

      const engPalette = ["#6366f1", "#4cc27e", "#f59e0b", "#38bdf8", "#a084e6", "#e5675a"];
      const r = 44;
      const circ = 2 * Math.PI * r;
      // Unknown attempts carry no token number, so they cannot take a fair
      // slice of the ring. Instead of silently dropping them, the ring gets a
      // hatched "unknown" segment sized by attempt share and the measured
      // share is labeled - the donut then reads as "share of measured", not
      // "share of everything".
      const unkAttempts = eco.unknown || 0;
      const measuredAttempts = Math.max(0, (eco.attempts || 0) - unkAttempts);
      const unkShare = (eco.attempts || 0) > 0 ? unkAttempts / eco.attempts : 0;
      const measuredPct = (eco.attempts || 0) > 0 ? Math.round((measuredAttempts / eco.attempts) * 100) : null;
      let acc = 0;
      const slicesSvg = totalEngTokens > 0
        ? engList.map(([name, E], idx) => {
            const tok = E.tokens || 0;
            if (!tok) return "";
            const segLen = (tok / totalEngTokens) * circ * (1 - unkShare);
            const dashOffset = -acc;
            acc += segLen;
            const color = engPalette[idx % engPalette.length];
            return `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${color}" stroke-width="14" stroke-dasharray="${segLen.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${dashOffset.toFixed(2)}" transform="rotate(-90 60 60)" data-engine="${esc(name)}"></circle>`;
          }).join("")
          + (unkShare > 0 ? `<circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--border)" stroke-width="14" stroke-dasharray="${(unkShare * circ).toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}" transform="rotate(-90 60 60)" data-engine="unknown" opacity="0.55"></circle>` : "")
        : "";

      const centerTop = totalTokens ? fmtC(totalTokens) : "0";
      const centerSub = measuredPct != null && measuredPct < 100
        ? ecoT("eco.l2.measuredShare", "{pct}% measured", { pct: measuredPct })
        : (cachePct != null
          ? ecoT("dash.rhythm.cacheRead", "cache ~{pct}%", { pct: cachePct })
          : ecoT("dash.rhythm.noCache", "no cache"));

      const engBarsHtml = engList.length
        ? `<div class="eco-eng-bars">${engList.map(([name, E], idx) => {
            const color = engPalette[idx % engPalette.length];
            const tok = E.tokens || 0;
            const pct = totalEngTokens ? Math.round((tok / totalEngTokens) * 100) : 0;
            const barW = totalEngTokens && tok > 0 ? Math.max(2, Math.round((tok / totalEngTokens) * 100)) : 0;
            return `<div class="eco-eng-row" data-eco-engine="${esc(name)}">
              <div class="eco-eng-top">
                <span class="eco-leg-name"><span class="dot" style="background:${color}"></span>${esc(name)}</span>
                <span class="eco-eng-vals">${tok ? fmt(tok) : "\u2014"} <b>${pct}%</b></span>
              </div>
              <div class="eco-bar-track"><div class="eco-bar-fill" style="width:${barW}%;background:${color}"></div></div>
              <div class="eco-eng-meta">
                <span>${esc(ecoT("eco.l2.cache", "cache"))}: ${E.cache ? fmtC(E.cache) : "0"}</span>
                <span>\u00b7 ${fmt(E.lines || 0)} ${esc(ecoT("eco.l2.runs", "runs"))}</span>
                ${E.unknown > 0 ? `<span class="eco-badge-warn">${esc(ecoT("eco.l2.unknown", "unknown"))} ${fmt(E.unknown)}</span>` : ""}
              </div>
            </div>`;
          }).join("")}</div>`
        : `<div class="empty">${esc(ecoT("eco.l2.noEngines", "No engine spend recorded"))}</div>`;

      const enginesWidgetHtml = `<section class="panel eco-l2-panel" data-eco-layer="engines">
        <div class="dash-panel-head">
          <h3>${esc(ecoT("eco.l2.enginesTitle", "Engines & spend structure"))}</h3>
          <span class="dash-panel-hint">${esc(ecoT("eco.l2.enginesHint", "Tokens, cache-read, runs"))}</span>
        </div>
        ${engList.length
          ? `<div class="eco-donut-wrap">
              <svg viewBox="0 0 120 120" class="eco-donut-svg" role="img" aria-label="${esc(ecoT("eco.l2.enginesTitle", "Engines & spend structure"))}">
                <circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--card)" stroke-width="14"></circle>
                ${slicesSvg}
                <text x="60" y="56" text-anchor="middle" class="eco-donut-total">${esc(centerTop)}</text>
                <text x="60" y="72" text-anchor="middle" class="eco-donut-cache">${esc(centerSub)}</text>
              </svg>
              ${engBarsHtml}
            </div>
            ${unkShare > 0 ? `<div class="sub">${esc(ecoT("eco.l2.unknownSeg", "unknown (no number)"))}: ${fmt(unkAttempts)} \u00b7 ${esc(ecoT("eco.l2.measuredShare", "{pct}% measured", { pct: measuredPct }))}</div>` : ""}`
          : engBarsHtml}
      </section>`;

      const rbn = eco.returnsByNode || {};
      const retTotal = eco.returns || 0;
      const lengthened = eco.routeLengthened || 0;
      const baseNodes = ["Spec", "Kit", "Run", "Intent", "Core"];
      const extraNodes = Object.keys(rbn).filter((n) => !baseNodes.includes(n) && (rbn[n] || 0) > 0).sort((a, b) => (rbn[b] || 0) - (rbn[a] || 0));
      const nodeList = [...baseNodes, ...extraNodes];
      const maxNodeRet = Math.max(0, ...nodeList.map((n) => rbn[n] || 0));
      const hotCards = list
        .filter((c) => (c.attempts || 0) > 1 || (c.returns || 0) > 0)
        .sort((a, b) => ((b.returns || 0) - (a.returns || 0)) || ((b.attempts || 0) - (a.attempts || 0)) || (((b.spend && b.spend.tokens) || 0) - ((a.spend && a.spend.tokens) || 0)))
        .slice(0, 5);

      const hasLossActivity = retTotal > 0 || lengthened > 0 || maxNodeRet > 0 || hotCards.length > 0;
      let lossesBody = "";
      if (!hasLossActivity) {
        lossesBody = `<div class="ac-clear">
          <div>
            <b>${esc(ecoT("eco.l2.noLosses", "No losses recorded"))}</b>
            <span>${esc(ecoT("eco.l2.noLossesSub", "All traced cards passed without returns or extra attempts."))}</span>
          </div>
        </div>`;
      } else {
        const rowH = 22;
        const svgH = nodeList.length * rowH + 6;
        const barsSvg = nodeList.map((n, i) => {
          const val = rbn[n] || 0;
          const y = 4 + i * rowH;
          const fillW = maxNodeRet > 0 && val > 0 ? Math.max(4, Math.round((val / maxNodeRet) * 218)) : 0;
          const col = (typeof NODE_COLORS === "object" && NODE_COLORS[n]) || "var(--accent)";
          return `<g>
            <text x="2" y="${y + 13}" class="eco-ret-lbl">${esc(n)}</text>
            <rect x="64" y="${y + 4}" width="218" height="10" rx="5" fill="var(--card)"></rect>
            ${fillW > 0 ? `<rect x="64" y="${y + 4}" width="${fillW}" height="10" rx="5" fill="${col}"></rect>` : ""}
            <text x="292" y="${y + 13}" class="eco-ret-val">${fmt(val)}</text>
          </g>`;
        }).join("");
        const hotHtml = hotCards.length
          ? `<div class="eco-hot-head">${esc(ecoT("eco.l2.hotCards", "Top cards by attempts & returns"))}</div>
            <div class="eco-hot-list">${hotCards.map((c) => `<button type="button" class="eco-hot-item" data-code="${esc(c.code)}">
              <span class="eco-hot-main">
                <span class="code">${esc(c.code)}</span>
                <span class="eco-hot-title" title="${esc(c.title || "")}">${esc(c.title || "")}</span>
              </span>
              <span class="eco-hot-badges">
                ${(c.attempts || 0) > 1 ? `<span class="pip spend">${esc(ecoT("eco.l2.attempts", "{n} att", { n: c.attempts }))}</span>` : ""}
                ${(c.returns || 0) > 0 ? `<span class="pip no">${esc(ecoT("eco.l2.returnsShort", "{n} ret", { n: c.returns }))}</span>` : ""}
              </span>
            </button>`).join("")}</div>`
          : "";
        lossesBody = `
          <svg viewBox="0 0 340 ${svgH}" class="eco-ret-svg" role="img" aria-label="${esc(ecoT("eco.l2.returnsByNode", "Returns by node"))}">${barsSvg}</svg>
          ${hotHtml}`;
      }

      const lossesWidgetHtml = `<section class="panel eco-l2-panel" data-eco-layer="losses">
        <div class="dash-panel-head">
          <h3>${esc(ecoT("eco.l2.lossesTitle", "Losses & returns"))}</h3>
          <div class="eco-loss-pills">
            <span class="eco-loss-pill${retTotal ? " is-warn" : ""}">${esc(ecoT("eco.l2.returns", "Returns"))}: <b>${fmt(retTotal)}</b></span>
            <span class="eco-loss-pill${lengthened ? " is-warn" : ""}">${esc(ecoT("eco.l2.lengthened", "Route lengthened"))}: <b>${fmt(lengthened)}</b></span>
          </div>
        </div>
        ${lossesBody}
      </section>`;

      return `<div class="grid2 eco-l2-grid">${enginesWidgetHtml}${lossesWidgetHtml}</div>`;
    }

    function ecoBreakdownEpicsHtml(stats) {
      const epics = (stats && Array.isArray(stats.epics) ? stats.epics : [])
        .slice()
        .sort((a, b) => ((b.tokens || 0) - (a.tokens || 0)) || ((b.attempts || 0) - (a.attempts || 0)));
      if (!epics.length) return `<div class="empty">${esc(ecoT("eco.l3.noEpics", "No epics data"))}</div>`;
      const totalTok = epics.reduce((s, e) => s + (e.tokens || 0), 0) || (stats && stats.eco && stats.eco.tokens) || 0;
      const maxTok = Math.max(0, ...epics.map((e) => e.tokens || 0));
      return `
        <div class="eco-l3-legend">
          <span class="eco-l3-leg-item"><span class="dot eco-seg-cache"></span>${esc(ecoT("eco.l3.legendCache", "Cache-read"))}</span>
          <span class="eco-l3-leg-item"><span class="dot eco-seg-input"></span>${esc(ecoT("eco.l3.legendNet", "Net tokens"))}</span>
        </div>
        <div class="dash-table"><table class="dtable eco-cost-table">
          <thead><tr>
            <th>${esc(ecoT("eco.l3.colEpic", "Epic"))}</th>
            <th>${esc(ecoT("eco.l3.legendCache", "Cache-read"))} / ${esc(ecoT("eco.l3.legendNet", "Net tokens"))}</th>
            <th class="n">${esc(ecoT("eco.l3.colShare", "Share"))}</th>
            <th class="n">${esc(ecoT("eco.l3.colTokens", "Tokens"))}</th>
            <th class="n">${esc(ecoT("eco.l3.colPerDone", "Tokens / done"))}</th>
          </tr></thead>
          <tbody>${epics.map((e) => {
            const name = e.epic || e.name || ecoT("dash.noEpic", "No epic");
            const count = e.count || 0;
            const done = e.done != null ? e.done : ((e.byStatus || {}).done || 0);
            const att = e.attempts || 0;
            const tok = e.tokens || 0;
            const cache = Math.min(tok, e.cache || 0);
            const net = Math.max(0, tok - cache);
            const sharePct = totalTok > 0 ? Math.round((tok / totalTok) * 100) : 0;
            const perDone = done > 0 ? Math.round(tok / done) : null;
            const cacheW = maxTok > 0 && cache > 0 ? (cache / maxTok) * 100 : 0;
            const netW = maxTok > 0 && net > 0 ? (net / maxTok) * 100 : 0;
            const barTitle = ecoT("eco.kpi.tokensBreakdown", "Cache {cache} \u00b7 Input {input}", { cache: fmtC(cache), input: fmtC(net) });
            return `<tr>
              <td><div class="eco-epic-name">${esc(name)}</div><div class="sub">${esc(ecoT("eco.l3.cardsMeta", "{done}/{total} done \u00b7 {att} att", { done: fmt(done), total: fmt(count), att: fmt(att) }))}</div></td>
              <td class="eco-bar-cell"><div class="pulse-bar eco-cost-bar" title="${esc(barTitle)}">${cache > 0 ? `<span class="pulse-seg eco-seg-cache" style="width:${cacheW.toFixed(1)}%"></span>` : ""}${net > 0 ? `<span class="pulse-seg eco-seg-input" style="width:${netW.toFixed(1)}%"></span>` : ""}</div></td>
              <td class="n"><b>${sharePct}%</b></td>
              <td class="n">${tok ? fmt(tok) : "\u2014"}${cache > 0 ? `<div class="sub">${esc(ecoT("eco.l3.cacheShort", "cache {vol}", { vol: fmtC(cache) }))}</div>` : ""}</td>
              <td class="n">${perDone != null ? fmt(perDone) : "\u2014"}</td>
            </tr>`;
          }).join("")}</tbody>
        </table></div>`;
    }

    function ecoBreakdownGoalsHtml(stats) {
      const goals = (stats && Array.isArray(stats.goals) ? stats.goals : [])
        .slice()
        .sort((a, b) => ((b.tokens || 0) - (a.tokens || 0)) || ((b.cards || 0) - (a.cards || 0)));
      if (!goals.length) return `<div class="empty">${esc(ecoT("eco.l3.noGoals", "No goals data"))}</div>`;
      const maxTok = Math.max(0, ...goals.map((g) => g.tokens || 0));
      return `<div class="dash-table"><table class="dtable eco-cost-table">
        <thead><tr>
          <th>${esc(ecoT("eco.l3.colGoal", "Goal"))}</th>
          <th>${esc(ecoT("eco.l3.colProgress", "Progress"))}</th>
          <th class="n">${esc(ecoT("eco.l3.colTokens", "Tokens"))}</th>
          <th class="n">${esc(ecoT("eco.l3.colAttempts", "Attempts"))}</th>
        </tr></thead>
        <tbody>${goals.map((g) => {
          const cardsCnt = g.cards || 0;
          const doneCnt = g.done || 0;
          const pct = g.pct != null ? Math.max(0, Math.min(100, Number(g.pct) || 0)) : (cardsCnt > 0 ? Math.round((doneCnt / cardsCnt) * 100) : 0);
          const tok = g.tokens || 0;
          const att = g.attempts || 0;
          const barW = maxTok > 0 && tok > 0 ? Math.max(3, Math.round((tok / maxTok) * 100)) : 0;
          const label = g.label || g.code || "";
          const title = g.title && g.title !== label ? g.title : "";
          return `<tr>
            <td><span class="code">${esc(label)}</span>${title ? ` <span class="eco-goal-title">${esc(title)}</span>` : ""}</td>
            <td class="eco-goal-prog-cell"><div class="eco-goal-prog"><div class="mat-track"><div class="mat-fill ok" style="width:${pct}%"></div></div><span class="sub">${esc(ecoT("eco.l3.goalMeta", "{done}/{total} done ({pct}%)", { done: fmt(doneCnt), total: fmt(cardsCnt), pct }))}</span></div></td>
            <td class="n">${tok ? `<div>${fmt(tok)}</div><div class="eco-bar-track eco-goal-tok-bar"><div class="eco-bar-fill" style="width:${barW}%;background:var(--accent)"></div></div>` : "\u2014"}</td>
            <td class="n">${fmt(att)}</td>
          </tr>`;
        }).join("")}</tbody>
      </table></div>`;
    }

    function ecoBreakdownCardsHtml(cards) {
      const top = (Array.isArray(cards) ? cards : [])
        .filter((c) => c && c.spend && c.spend.tokens > 0)
        .sort((a, b) => b.spend.tokens - a.spend.tokens)
        .slice(0, 15);
      if (!top.length) return `<div class="empty">${esc(ecoT("eco.l3.noCards", "No cards with recorded spend"))}</div>`;
      const maxTok = top[0].spend.tokens || 1;
      return `<div class="eco-top-list">${top.map((c) => {
        const tok = c.spend.tokens || 0;
        const cache = Math.min(tok, c.spend.cache || 0);
        const net = Math.max(0, tok - cache);
        const cacheW = (cache / maxTok) * 100;
        const netW = (net / maxTok) * 100;
        const att = c.attempts || 0;
        const lines = c.spend.lines || 0;
        return `<button type="button" class="eco-top-item" data-code="${esc(c.code)}">
          <span class="eco-top-main">
            <span class="code">${esc(c.code)}</span>
            <span class="eco-top-title" title="${esc(c.title || c.code || "")}">${esc(c.title || c.code || "")}</span>
          </span>
          <span class="eco-top-bar">
            <span class="pulse-bar eco-cost-bar">${cache > 0 ? `<span class="pulse-seg eco-seg-cache" style="width:${cacheW.toFixed(1)}%"></span>` : ""}${net > 0 ? `<span class="pulse-seg eco-seg-input" style="width:${netW.toFixed(1)}%"></span>` : ""}</span>
          </span>
          <span class="eco-top-meta">
            ${att > 0 ? `<span class="pip spend">${esc(ecoT("eco.l3.attBadge", "{n} att", { n: fmt(att) }))}</span>` : ""}
            ${lines > 0 ? `<span class="pip">${esc(ecoT("eco.l3.linesBadge", "{n} runs", { n: fmt(lines) }))}</span>` : ""}
            <span class="eco-top-tok">${fmt(tok)}${cache > 0 ? ` <span class="sub">(${esc(ecoT("eco.l3.cacheShort", "cache {vol}", { vol: fmtC(cache) }))})</span>` : ""}</span>
          </span>
        </button>`;
      }).join("")}</div>`;
    }

    function ecoLayer3CostHtml(data, stats, cards) {
      const mode = (typeof ecoState === "object" && ecoState && ["epics", "goals", "cards"].includes(ecoState.breakdown))
        ? ecoState.breakdown
        : "epics";
      const tabs = [
        ["epics", ecoT("eco.l3.tabEpics", "By epics")],
        ["goals", ecoT("eco.l3.tabGoals", "By goals")],
        ["cards", ecoT("eco.l3.tabCards", "Top-15 cards")]
      ];
      const body = mode === "goals"
        ? ecoBreakdownGoalsHtml(stats)
        : (mode === "cards" ? ecoBreakdownCardsHtml(cards) : ecoBreakdownEpicsHtml(stats));
      return `<section class="panel eco-l3-panel" data-eco-layer="cost">
        <div class="dash-panel-head eco-l3-head">
          <h3>${esc(ecoT("eco.l3.title", "Cost of results"))}</h3>
          <div class="eco-seg" role="group" aria-label="${esc(ecoT("eco.l3.title", "Cost of results"))}">${
            tabs.map(([id, lbl]) => `<button type="button" class="eco-seg-btn${mode === id ? " on" : ""}" data-eco-tab="${id}" aria-pressed="${mode === id}">${esc(lbl)}</button>`).join("")
          }</div>
        </div>
        ${body}
      </section>`;
    }

    function ecoLadderHtml(tiers) {
      const list = Object.values(tiers || {});
      if (!list.length) return "";
      return `<div class="eco-ladder-wrap" data-eco-broker="ladder">
        <div class="eco-ladder-head">
          <span class="eco-sub-label">${esc(ecoT("eco.l4.ladderTitle", "3-tier savings ladder"))}</span>
          <span class="sub">${esc(ecoT("eco.l4.tier1", "Tier 1 \u00b7 Subscription"))} \u2192 ${esc(ecoT("eco.l4.tier2", "Tier 2 \u00b7 Free / cheap"))} \u2192 ${esc(ecoT("eco.l4.tier3", "Tier 3 \u00b7 Local"))}</span>
        </div>
        <div class="eco-ladder-grid">${list.map((tr) => {
          const t2 = (Array.isArray(tr.tier2_online) ? tr.tier2_online : []).slice(0, 3);
          const t3 = tr.tier3_local ? String(tr.tier3_local).replace(/\t+/g, " \u00b7 ") : "\u2014";
          return `<div class="eco-ladder-card" data-spectrum="${esc(tr.spectrum || "")}">
            <div class="eco-ladder-spec"><span class="code">${esc(tr.spectrum || "")}</span></div>
            <div class="eco-tier-step eco-tier-1">
              <div class="eco-tier-lbl"><span class="eco-tier-tag">T1</span>${esc(ecoT("eco.l4.tier1", "Tier 1 \u00b7 Subscription"))}</div>
              <div class="code eco-tier-val" title="${esc(tr.tier1_preset || "")}">${esc(tr.tier1_preset || "\u2014")}</div>
            </div>
            <div class="eco-tier-step eco-tier-2">
              <div class="eco-tier-lbl"><span class="eco-tier-tag">T2</span>${esc(ecoT("eco.l4.tier2", "Tier 2 \u00b7 Free / cheap"))}</div>
              <div class="eco-tier2-list">${t2.length
                ? t2.map((m) => `<div class="eco-tier2-item"><span class="code eco-tier-val" title="${esc(m.address || "")}">${esc(m.address || "")}</span><span class="eco-price-pill${m.free ? " is-free" : ""}">${m.free ? esc(ecoT("eco.l4.freeBadge", "free")) : "$" + Number(m.priceIn1M || 0).toFixed(2)}</span></div>`).join("")
                : `<span class="dim">\u2014</span>`}</div>
            </div>
            <div class="eco-tier-step eco-tier-3">
              <div class="eco-tier-lbl"><span class="eco-tier-tag">T3</span>${esc(ecoT("eco.l4.tier3", "Tier 3 \u00b7 Local"))}</div>
              <div class="code eco-tier-val" title="${esc(t3)}">${esc(t3)}</div>
            </div>
          </div>`;
        }).join("")}</div>
      </div>`;
    }

    function ecoBrokerEnvHtml(data) {
      const idx = data && data.broker && data.broker.index;
      if (!idx) {
        return `<section class="panel eco-l4-panel" data-eco-broker="env">
          <div class="dash-panel-head"><h3>${esc(ecoT("eco.l4.envTitle", "Broker environment & savings ladder"))}</h3></div>
          <div class="empty">${esc(ecoT("eco.l4.noIndex", "Broker environment index not built yet (.forma/living/broker-index.json) \u2014 updates automatically in background"))}</div>
        </section>`;
      }
      const ph = idx.presetHealth;
      const phTone = ph
        ? (/^(ok|pass|healthy|valid)$/i.test(String(ph.verdict || "")) ? "is-ok" : (/warn/i.test(String(ph.verdict || "")) ? "is-warn" : "is-alert"))
        : "";
      const healthBadge = ph
        ? `<span class="eco-health-badge ${phTone}">${esc(ecoT("eco.l4.preset", "Preset"))} ${esc(ph.engine || "")}/${esc(ph.preset || "")}: <b>${esc(ph.verdict || "unknown")}</b> \u00b7 ${esc(ecoT("eco.l4.findings", "findings: {n}", { n: fmt(ph.findingsCount || 0) }))}</span>`
        : "";

      const src = idx.sources || {};
      const srcChips = [
        src.opencode ? `<span class="chip">OpenCode: <b>${fmt(src.opencode.count || 0)}</b></span>` : "",
        src.openrouter ? `<span class="chip">OpenRouter: <b>${fmt(src.openrouter.count || 0)}</b></span>` : "",
        src.antigravity ? `<span class="chip">Antigravity: <b>${fmt(src.antigravity.count || 0)}</b></span>` : "",
        src.goCost && src.goCost.present ? `<span class="chip">go-cost: <b>${fmt(src.goCost.models || 0)}</b></span>` : "",
        `<span class="chip eco-free-chip">${esc(ecoT("eco.l4.freeModels", "Free: {free} (vision: {vision})", { free: fmt(idx.freeCount || 0), vision: fmt(idx.visionFreeCount || 0) }))}</span>`
      ].filter(Boolean).join("");

      const cliBadges = (idx.cli || []).map((c) => {
        const ver = String(c.version || "");
        const offline = !ver || /warning|could not connect|error|not found|offline/i.test(ver);
        const stateLbl = offline ? ecoT("eco.l4.offline", "offline") : (ver.split(/\s+/)[0] || ecoT("eco.l4.online", "online"));
        return `<span class="eco-env-pill ${offline ? "is-off" : "is-on"}" title="${esc(ver)} (${esc(c.layer || "")})"><span class="dot"></span>${esc(c.id)}: <b>${esc(stateLbl)}</b></span>`;
      }).join("");

      const keyBadges = Object.entries((idx.env && idx.env.keys) || {}).map(([k, ok]) =>
        `<span class="eco-env-pill ${ok ? "is-on" : "is-off"}"><span class="dot"></span>${esc(k)}: <b>${ok ? "ON" : "OFF"}</b></span>`
      ).join("");
      const planBadges = Object.entries((idx.env && idx.env.declaredResources) || {}).map(([name, r]) => {
        const active = !!(r && r.active);
        return `<span class="eco-env-pill ${active ? "is-on" : "is-off"}"><span class="dot"></span>${esc(name)}: <b>${active ? esc(r.plan || "active") : esc(ecoT("eco.l4.absent", "absent"))}</b></span>`;
      }).join("");
      const endpointBadges = Object.entries((idx.env && idx.env.endpoints) || {}).map(([k, h]) =>
        `<span class="eco-env-pill">${esc(k)} \u2192 <b>${esc(h)}</b></span>`
      ).join("");

      const added = (idx.diff && Array.isArray(idx.diff.addedFree)) ? idx.diff.addedFree : [];
      const diffHtml = added.length
        ? `<div class="sub eco-env-diff">${esc(ecoT("eco.l4.addedFree", "New free models ({n})", { n: fmt(added.length) }))}: <span class="code">${added.slice(0, 6).map(esc).join(", ")}</span></div>`
        : "";
      const updatedStr = idx.updatedAt ? String(idx.updatedAt).replace("T", " ").slice(0, 19) : "";

      return `<section class="panel eco-l4-panel" data-eco-broker="env">
        <div class="dash-panel-head">
          <div>
            <h3>${esc(ecoT("eco.l4.envTitle", "Broker environment & savings ladder"))}</h3>
            ${updatedStr ? `<div class="sub">${esc(ecoT("eco.l4.updated", "Updated"))}: ${esc(updatedStr)}</div>` : ""}
          </div>
          ${healthBadge}
        </div>
        <div class="chips eco-src-chips">${srcChips}</div>
        <div class="eco-env-grid">
          <div class="eco-env-block">
            <div class="eco-sub-label">${esc(ecoT("eco.l4.cli", "CLI"))}</div>
            <div class="chips">${cliBadges || `<span class="dim">\u2014</span>`}</div>
          </div>
          <div class="eco-env-block">
            <div class="eco-sub-label">${esc(ecoT("eco.l4.keysPlans", ".env keys, subscriptions & API hosts"))}</div>
            <div class="chips">${keyBadges}${planBadges}${endpointBadges}</div>
          </div>
        </div>
        ${ecoLadderHtml(idx.tiers)}
        ${diffHtml}
      </section>`;
    }

    function ecoBrokerModelsHtml(data) {
      const rows = (data && data.broker && data.broker.rows) || (data && data.stats && data.stats.brokerRows) || [];
      const filter = (typeof ecoState === "object" && ecoState && ecoState.modelFilter === "all") ? "all" : "used";
      const usedRows = rows.filter((r) => (r.cards || 0) > 0 || (r.attempts || 0) > 0);
      const visible = filter === "all" ? rows : usedRows;

      let body = "";
      if (!rows.length) {
        body = `<div class="empty">${esc(ecoT("eco.l4.noModels", "Model registry not found (project/config/models.json) \u2014 Broker table is empty"))}</div>`;
      } else if (!visible.length) {
        body = `<div class="empty eco-empty-action"><span>${esc(ecoT("eco.l4.noUsedModels", "No models used in cards yet."))}</span> <button type="button" class="eco-seg-btn" data-eco-models="all">${esc(ecoT("eco.l4.showAllBtn", "Show all ({n})", { n: fmt(rows.length) }))}</button></div>`;
      } else {
        const maxSec = Math.max(0, ...visible.map((r) => r.avgSec || 0));
        body = `<div class="dash-table"><table class="dtable" style="min-width:760px"><thead><tr>
          <th>${esc(ecoT("eco.l4.colModel", "Model"))}</th>
          <th>${esc(ecoT("eco.l4.colProvider", "Provider / engine"))}</th>
          <th>${esc(ecoT("eco.l4.colContext", "Context"))}</th>
          <th class="n">${esc(ecoT("eco.l4.colPrice", "In / Out, $/1M"))}</th>
          <th>${esc(ecoT("eco.l4.colCaps", "Subscription cap"))}</th>
          <th class="n">${esc(ecoT("eco.l4.colCards", "Cards"))}</th>
          <th class="n">${esc(ecoT("eco.l4.colAttempts", "Attempts"))}</th>
          <th class="n">${esc(ecoT("eco.l4.colAvgSec", "Avg speed"))}</th>
        </tr></thead><tbody>${visible.map((r) => {
          const secW = maxSec > 0 && r.avgSec != null && r.avgSec > 0 ? Math.max(6, Math.round((r.avgSec / maxSec) * 100)) : 0;
          const speedCell = r.avgSec != null
            ? `<div class="eco-speed-cell"><span>${esc(brokerAvgSec(r))}</span><div class="eco-bar-track eco-speed-track"><div class="eco-bar-fill" style="width:${secW}%;background:${secW <= 45 ? "var(--st-done)" : (secW <= 75 ? "var(--accent)" : "var(--st-progress)")}"></div></div></div>`
            : "\u2014";
          return `<tr>
            <td class="code" title="${esc(r.model)}">${esc(r.model)}</td>
            <td>${esc(r.provider || "unknown")}${r.transport ? ` <span class="sub">(${esc(r.transport)})</span>` : ""}</td>
            <td>${esc(r.contextLimit || "unknown")}</td>
            <td class="n">${esc(brokerPrice(r.priceIn))} / ${esc(brokerPrice(r.priceOut))}</td>
            <td title="${esc(r.caps || "unknown")}">${esc(r.caps || "unknown")}</td>
            <td class="n">${fmt(r.cards || 0)}</td>
            <td class="n">${fmt(r.attempts || 0)}</td>
            <td class="n">${speedCell}</td>
          </tr>`;
        }).join("")}</tbody></table></div>`;
      }

      return `<section class="panel eco-l4-panel" data-eco-broker="models">
        <div class="dash-panel-head eco-l3-head">
          <h3>${esc(ecoT("eco.l4.modelsTitle", "Model efficiency"))}</h3>
          <div class="eco-seg" role="group" aria-label="${esc(ecoT("eco.l4.modelsTitle", "Model efficiency"))}">
            <button type="button" class="eco-seg-btn${filter === "used" ? " on" : ""}" data-eco-models="used" aria-pressed="${filter === "used"}">${esc(ecoT("eco.l4.filterUsed", "Used only"))} <span class="eco-seg-cnt">${fmt(usedRows.length)}</span></button>
            <button type="button" class="eco-seg-btn${filter === "all" ? " on" : ""}" data-eco-models="all" aria-pressed="${filter === "all"}">${esc(ecoT("eco.l4.filterAll", "All models"))} <span class="eco-seg-cnt">${fmt(rows.length)}</span></button>
          </div>
        </div>
        ${body}
      </section>`;
    }

    function ecoLayer4BrokerHtml(data) {
      return `<div class="eco-l4-wrap" data-eco-layer="broker">
        ${ecoBrokerEnvHtml(data)}
        ${ecoBrokerModelsHtml(data)}
      </div>`;
    }

    function ecoWave2Html(data, stats, cards) {
      return `${ecoLayer3CostHtml(data, stats, cards)}${ecoLayer4BrokerHtml(data)}`;
    }

    function renderEconomyTab(data) {
      const el = document.getElementById("view-economy");
      if (!el) return;
      if (!data) { el.innerHTML = `<div class="empty">${esc(ecoT("eco.waiting", "Economy \u2014 waiting for project data\u2026"))}</div>`; return; }
      const cards = data.cards || [];
      const stats = statsFor(data, cards);
      const savedScroll = el.scrollTop;
      el.innerHTML = `
        ${ecoLayer1PulseHtml(data, stats, cards)}
        ${ecoLayer2ResourcesHtml(data, stats, cards)}
        <div id="ecoWave2">${ecoWave2Html(data, stats, cards)}</div>`;
      el.scrollTop = savedScroll;
    }

    // ---- graphs tab (interactive canvas viewer + summaries via read_text kind=graphs / kind=graph_data) ----
    const GRAPH_COLORS = ["#4E79A7", "#F28E2B", "#E15759", "#76B7B2", "#59A14F", "#EDC948", "#B07AA1", "#FF9DA7", "#9C755F", "#BAB0AC"];
    const GRAPH_LABELS = {
      goals: "graphs.tab.goals",
      arsenal: "graphs.tab.arsenal",
      structure: "graphs.tab.structure",
      resources: "graphs.tab.resources",
      board: "graphs.tab.board",
      manual: "graphs.tab.manual",
      project: "graphs.tab.project",
      central: "graphs.tab.central"
    };
    function graphTabLabel(name) {
      const k = GRAPH_LABELS[name];
      if (!k) return name;
      const v = t(k);
      return v === k ? name : v;
    }
    function ensureGraphData(name) {
      if (!name || textCache.graphData.has(name) || textRequested.graphData.has(name)) return;
      textRequested.graphData.add(name);
      postRpc("tools/call", { name: "read_text", arguments: { workspace: boundWorkspace || "", kind: "graph_data", name } });
    }
    function computeGraphLayout(graph) {
      const key = `${graph.name}|${(graph.nodes || []).length}|${(graph.edges || []).length}|${graph.built || ""}`;
      const cached = graphState.layoutCache.get(key);
      if (cached) return cached;
      const nodes = graph.nodes || [];
      const edges = graph.edges || [];
      const n = nodes.length;
      const adj = Array.from({ length: n }, () => []);
      for (let i = 0; i < edges.length; i++) {
        const [s, tIdx, rIdx] = edges[i];
        if (s < n && tIdx < n) {
          adj[s].push([tIdx, rIdx]);
          adj[tIdx].push([s, rIdx]);
        }
      }
      const x = new Float64Array(n);
      const y = new Float64Array(n);
      const radius = new Float32Array(n);
      const typeBuckets = new Map();
      for (let i = 0; i < n; i++) {
        const deg = nodes[i][3] || adj[i].length;
        radius[i] = Math.max(3, Math.min(18, 2.8 + Math.sqrt(deg) * 1.15));
        const tIdx = nodes[i][2] || 0;
        if (!typeBuckets.has(tIdx)) typeBuckets.set(tIdx, []);
        typeBuckets.get(tIdx).push(i);
      }
      const bucketList = [...typeBuckets.entries()].sort((a, b) => b[1].length - a[1].length);
      const golden = Math.PI * (3 - Math.sqrt(5));
      const baseSpread = Math.max(220, Math.sqrt(n) * 32);
      // Group each type cluster around its own radial sector, placing higher-degree hubs toward cluster centers.
      for (let b = 0; b < bucketList.length; b++) {
        const [, idxs] = bucketList[b];
        idxs.sort((i, j) => (nodes[j][3] || 0) - (nodes[i][3] || 0));
        const angle = (b / Math.max(1, bucketList.length)) * Math.PI * 2 - Math.PI / 2;
        const ringR = bucketList.length === 1 ? 0 : baseSpread * (0.48 + 0.14 * (b % 3));
        const cx = Math.cos(angle) * ringR;
        const cy = Math.sin(angle) * ringR;
        const clusterScale = Math.max(45, Math.sqrt(idxs.length) * 18);
        for (let k = 0; k < idxs.length; k++) {
          const i = idxs[k];
          const r = k === 0 ? 0 : Math.sqrt((k + 0.5) / idxs.length) * clusterScale;
          const th = k * golden;
          x[i] = cx + Math.cos(th) * r;
          y[i] = cy + Math.sin(th) * r;
        }
      }
      // Pull neighbor nodes gently toward their connected centroids (fast O(E) iterations).
      const passes = n > 2000 ? 4 : n > 600 ? 8 : 14;
      for (let p = 0; p < passes; p++) {
        for (let i = 0; i < n; i++) {
          const nbrs = adj[i];
          if (!nbrs.length) continue;
          let sx = 0, sy = 0;
          const cap = Math.min(nbrs.length, 24);
          for (let j = 0; j < cap; j++) {
            const u = nbrs[j][0];
            sx += x[u];
            sy += y[u];
          }
          const pull = 0.24 / (1 + (nodes[i][3] || 0) * 0.12);
          x[i] = x[i] * (1 - pull) + (sx / cap) * pull;
          y[i] = y[i] * (1 - pull) + (sy / cap) * pull;
        }
      }
      const layout = { key, x, y, radius, adj };
      graphState.layoutCache.set(key, layout);
      return layout;
    }
    function fitGraphView(canvas, graph, layout) {
      if (!canvas || !graph || !(graph.nodes || []).length) return;
      const w = canvas.clientWidth || 640;
      const h = canvas.clientHeight || 460;
      const n = graph.nodes.length;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (let i = 0; i < n; i++) {
        if (graphState.hiddenTypes.has(graph.nodes[i][2])) continue;
        if (layout.x[i] < minX) minX = layout.x[i];
        if (layout.x[i] > maxX) maxX = layout.x[i];
        if (layout.y[i] < minY) minY = layout.y[i];
        if (layout.y[i] > maxY) maxY = layout.y[i];
      }
      if (!Number.isFinite(minX)) { minX = -100; maxX = 100; minY = -100; maxY = 100; }
      const gw = Math.max(40, maxX - minX);
      const gh = Math.max(40, maxY - minY);
      const k = Math.max(0.08, Math.min(2.5, Math.min((w - 56) / gw, (h - 56) / gh)));
      graphState.transform = {
        k,
        x: w / 2 - ((minX + maxX) / 2) * k,
        y: h / 2 - ((minY + maxY) / 2) * k
      };
    }
    function focusGraphNode(idx) {
      const graph = textCache.graphData.get(selectedGraph);
      if (!graph || idx == null || idx < 0 || idx >= (graph.nodes || []).length) return;
      const layout = computeGraphLayout(graph);
      graphState.selectedIdx = idx;
      const canvas = document.querySelector("#view-graphs canvas.gr-canvas");
      if (canvas) {
        const w = canvas.clientWidth || 640;
        const h = canvas.clientHeight || 460;
        const k = Math.max(graphState.transform.k || 1, 1.15);
        graphState.transform = { k, x: w / 2 - layout.x[idx] * k, y: h / 2 - layout.y[idx] * k };
        drawGraphCanvas(canvas, graph, layout);
      }
      updateGraphSidebarInfo(graph, layout);
    }
    function drawGraphCanvas(canvas, graph, layout) {
      if (!canvas || !graph || !layout) return;
      const w = canvas.clientWidth || 640;
      const h = canvas.clientHeight || 460;
      const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#0b0e17";
      ctx.fillRect(0, 0, w, h);

      const { x, y, radius, adj } = layout;
      const { x: tx, y: ty, k } = graphState.transform;
      const nodes = graph.nodes || [];
      const edges = graph.edges || [];
      const hidden = graphState.hiddenTypes;
      const sel = graphState.selectedIdx;
      const hov = graphState.hoverIdx;
      const activeIdx = sel != null ? sel : hov;
      let activeNbrSet = null;
      if (activeIdx != null && adj[activeIdx]) {
        activeNbrSet = new Set([activeIdx]);
        for (const [u] of adj[activeIdx]) activeNbrSet.add(u);
      }

      // Draw regular edges in a single path for speed
      ctx.lineWidth = Math.max(0.5, Math.min(1.3, 0.8 * Math.sqrt(k)));
      ctx.strokeStyle = activeNbrSet ? "rgba(148, 163, 184, 0.08)" : "rgba(148, 163, 184, 0.20)";
      ctx.beginPath();
      for (let i = 0; i < edges.length; i++) {
        const [s, tIdx] = edges[i];
        if (hidden.has(nodes[s][2]) || hidden.has(nodes[tIdx][2])) continue;
        if (activeNbrSet && (s === activeIdx || tIdx === activeIdx)) continue;
        const sx = x[s] * k + tx, sy = y[s] * k + ty;
        const ex = x[tIdx] * k + tx, ey = y[tIdx] * k + ty;
        if ((sx < -20 && ex < -20) || (sx > w + 20 && ex > w + 20) || (sy < -20 && ey < -20) || (sy > h + 20 && ey > h + 20)) continue;
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
      }
      ctx.stroke();

      // Highlight incident edges of selected/hovered node
      if (activeNbrSet && activeIdx != null && !hidden.has(nodes[activeIdx]?.[2])) {
        ctx.lineWidth = Math.max(1.2, Math.min(2.4, 1.5 * Math.sqrt(k)));
        ctx.strokeStyle = "rgba(129, 140, 248, 0.85)";
        ctx.beginPath();
        for (const [u] of adj[activeIdx]) {
          if (hidden.has(nodes[u][2])) continue;
          ctx.moveTo(x[activeIdx] * k + tx, y[activeIdx] * k + ty);
          ctx.lineTo(x[u] * k + tx, y[u] * k + ty);
        }
        ctx.stroke();
      }

      // Nodes
      const qNeedle = (graphState.q || "").trim().toLowerCase();
      const labelThreshold = k > 1.35 ? 0 : k > 0.85 ? 5 : k > 0.45 ? 15 : 40;
      const toLabel = [];
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (hidden.has(n[2])) continue;
        const sx = x[i] * k + tx;
        const sy = y[i] * k + ty;
        const r = Math.max(2, Math.min(24, radius[i] * Math.pow(k, 0.55)));
        if (sx < -r - 4 || sx > w + r + 4 || sy < -r - 4 || sy > h + r + 4) continue;
        const isSel = i === sel;
        const isHov = i === hov;
        const isNbr = !activeNbrSet || activeNbrSet.has(i);
        const isMatch = qNeedle && (String(n[1]).toLowerCase().includes(qNeedle) || String(n[0]).toLowerCase().includes(qNeedle));
        ctx.globalAlpha = isSel || isHov || isMatch ? 1 : (isNbr ? 0.92 : 0.18);
        ctx.fillStyle = isSel ? "#ffffff" : GRAPH_COLORS[n[2] % GRAPH_COLORS.length];
        ctx.beginPath();
        ctx.arc(sx, sy, isSel ? r + 2 : r, 0, Math.PI * 2);
        ctx.fill();
        if (isSel || isHov || isMatch) {
          ctx.lineWidth = isSel ? 2.5 : 1.6;
          ctx.strokeStyle = isMatch && !isSel ? "#fbbf24" : "#818cf8";
          ctx.stroke();
        }
        if (isSel || isHov || isMatch || (activeNbrSet && activeNbrSet.has(i) && adj[activeIdx].length <= 30) || (n[3] >= labelThreshold && toLabel.length < 70)) {
          toLabel.push([i, sx, sy, r, isSel || isHov || isMatch]);
        }
      }
      ctx.globalAlpha = 1;
      ctx.font = '11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (const [i, sx, sy, r, strong] of toLabel) {
        const lbl = String(nodes[i][1] || nodes[i][0]).slice(0, 42);
        ctx.fillStyle = strong ? "#f8fafc" : "rgba(226, 232, 240, 0.85)";
        ctx.fillText(lbl, sx, sy + r + 3);
      }
    }
    function graphNodeInfoHtml(graph, layout, idx) {
      if (idx == null || !graph.nodes || !graph.nodes[idx]) {
        return `<div class="muted">${esc(t("graphs.pickHint"))}</div>`;
      }
      const n = graph.nodes[idx];
      const typeName = graph.types[n[2]] || "other";
      const color = GRAPH_COLORS[n[2] % GRAPH_COLORS.length];
      const nbrs = (layout?.adj?.[idx] || []).slice(0, 60);
      const nbrHtml = nbrs.map(([u, rIdx]) => {
        const un = graph.nodes[u];
        const uc = GRAPH_COLORS[un[2] % GRAPH_COLORS.length];
        const rel = graph.relations[rIdx] || "";
        return `<button type="button" class="gr-nbr" data-gr-node="${u}" style="border-left-color:${uc}" title="${esc(un[1] || un[0])}">
          <span class="gr-nbr-lbl">${esc(un[1] || un[0])}</span>
          ${rel ? `<span class="gr-nbr-rel">${esc(rel)}</span>` : ""}
        </button>`;
      }).join("");
      return `
        <div class="kv"><b>${esc(n[1] || n[0])}</b></div>
        <div class="kv"><span class="muted">${esc(t("graphs.type"))}:</span> <span style="color:${color}">${esc(typeName)}</span> \u00b7 <span class="muted">${esc(t("graphs.degree"))}:</span> <b>${fmt(n[3] || 0)}</b></div>
        ${n[4] ? `<div class="kv"><span class="muted">${esc(t("graphs.source"))}:</span> <span class="code">${esc(n[4])}</span></div>` : ""}
        ${nbrs.length ? `<div class="kv" style="margin-top:6px"><span class="muted">${esc(t("graphs.neighbors"))} (${fmt((layout?.adj?.[idx] || []).length)}):</span></div><div class="gr-neighbors">${nbrHtml}</div>` : ""}`;
    }
    function graphSearchResultsHtml(graph, q) {
      const needle = String(q || "").trim().toLowerCase();
      if (!needle || !graph || !graph.nodes) return "";
      const hits = [];
      for (let i = 0; i < graph.nodes.length && hits.length < 30; i++) {
        const n = graph.nodes[i];
        if (String(n[1]).toLowerCase().includes(needle) || String(n[0]).toLowerCase().includes(needle)) hits.push(i);
      }
      if (!hits.length) return `<div class="muted" style="font-size:11px;margin-top:4px">${esc(t("docs.notFound"))}</div>`;
      return `<div class="gr-results">${hits.map((i) => `<button type="button" class="gr-res-item" data-gr-node="${i}">${esc(graph.nodes[i][1] || graph.nodes[i][0])}</button>`).join("")}</div>`;
    }
    function updateGraphSidebarInfo(graph, layout) {
      const infoEl = document.querySelector("#view-graphs .gr-info");
      if (infoEl) infoEl.innerHTML = graphNodeInfoHtml(graph, layout, graphState.selectedIdx);
    }
    function attachGraphCanvas(canvas, graph, layout) {
      if (!canvas || canvas.dataset.grBound === layout.key) return;
      canvas.dataset.grBound = layout.key;
      let dragMode = null;
      let dragNode = -1;
      let startX = 0, startY = 0, origTx = 0, origTy = 0, moved = false;
      const hitNode = (clientX, clientY) => {
        const rect = canvas.getBoundingClientRect();
        const mx = clientX - rect.left;
        const my = clientY - rect.top;
        const { x, y, radius } = layout;
        const { x: tx, y: ty, k } = graphState.transform;
        let best = -1, bestD = Infinity;
        for (let i = graph.nodes.length - 1; i >= 0; i--) {
          if (graphState.hiddenTypes.has(graph.nodes[i][2])) continue;
          const sx = x[i] * k + tx;
          const sy = y[i] * k + ty;
          const r = Math.max(6, Math.min(26, radius[i] * Math.pow(k, 0.55) + 4));
          const dx = mx - sx, dy = my - sy;
          const d2 = dx * dx + dy * dy;
          if (d2 <= r * r && d2 < bestD) { best = i; bestD = d2; }
        }
        return best;
      };
      canvas.addEventListener("pointerdown", (e) => {
        const hit = hitNode(e.clientX, e.clientY);
        startX = e.clientX;
        startY = e.clientY;
        origTx = graphState.transform.x;
        origTy = graphState.transform.y;
        moved = false;
        if (hit >= 0) { dragMode = "node"; dragNode = hit; }
        else { dragMode = "pan"; dragNode = -1; }
        canvas.classList.add("dragging");
        try { canvas.setPointerCapture(e.pointerId); } catch {}
      });
      canvas.addEventListener("pointermove", (e) => {
        if (dragMode === "pan") {
          const dx = e.clientX - startX, dy = e.clientY - startY;
          if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
          graphState.transform.x = origTx + dx;
          graphState.transform.y = origTy + dy;
          drawGraphCanvas(canvas, graph, layout);
          return;
        }
        if (dragMode === "node" && dragNode >= 0) {
          const dx = e.clientX - startX, dy = e.clientY - startY;
          if (Math.abs(dx) + Math.abs(dy) > 3) {
            moved = true;
            const rect = canvas.getBoundingClientRect();
            const k = graphState.transform.k || 1;
            layout.x[dragNode] = (e.clientX - rect.left - graphState.transform.x) / k;
            layout.y[dragNode] = (e.clientY - rect.top - graphState.transform.y) / k;
            drawGraphCanvas(canvas, graph, layout);
          }
          return;
        }
        const hit = hitNode(e.clientX, e.clientY);
        const nextHover = hit >= 0 ? hit : null;
        if (nextHover !== graphState.hoverIdx) {
          graphState.hoverIdx = nextHover;
          canvas.style.cursor = nextHover != null ? "pointer" : "grab";
          drawGraphCanvas(canvas, graph, layout);
        }
      });
      const endDrag = (e) => {
        if (!dragMode) return;
        const wasNode = dragMode === "node" ? dragNode : -1;
        dragMode = null;
        dragNode = -1;
        canvas.classList.remove("dragging");
        try { canvas.releasePointerCapture(e.pointerId); } catch {}
        if (!moved) {
          graphState.selectedIdx = wasNode >= 0 ? wasNode : null;
          drawGraphCanvas(canvas, graph, layout);
          updateGraphSidebarInfo(graph, layout);
        }
      };
      canvas.addEventListener("pointerup", endDrag);
      canvas.addEventListener("pointercancel", endDrag);
      canvas.addEventListener("wheel", (e) => {
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
        const oldK = graphState.transform.k;
        const nextK = Math.max(0.08, Math.min(12, oldK * factor));
        graphState.transform.x = mx - ((mx - graphState.transform.x) / oldK) * nextK;
        graphState.transform.y = my - ((my - graphState.transform.y) / oldK) * nextK;
        graphState.transform.k = nextK;
        drawGraphCanvas(canvas, graph, layout);
      }, { passive: false });
      canvas.addEventListener("dblclick", () => {
        fitGraphView(canvas, graph, layout);
        drawGraphCanvas(canvas, graph, layout);
      });
    }
    function graphBarRowsHtml(rows, labelOf, valueOf) {
      if (!rows.length) return `<div class="empty">\u041d\u0435\u0442 \u0434\u0430\u043d\u043d\u044b\u0445</div>`;
      const max = Math.max(1, ...rows.map((r) => valueOf(r) || 0));
      return rows.map((r) => `<div class="node-row-x" title="${esc(labelOf(r))}">
        <span class="nid" style="flex:1;min-width:0">${esc(labelOf(r))}</span>
        <span class="deg-track"><span class="deg-fill" style="width:${Math.max(2, Math.round(((valueOf(r) || 0) / max) * 100))}%"></span></span>
        <span class="ndeg">${fmt(valueOf(r) || 0)}</span>
      </div>`).join("");
    }
    function renderGraphs() {
      const el = document.getElementById("view-graphs");
      const graphs = textCache.graphs;
      if (!graphs) {
        el.innerHTML = `<div class="loading">${esc(t("common.loading"))}</div>`;
        if (activeTab === "graphs") ensureText("graphs");
        return;
      }
      const list = Array.isArray(graphs) ? graphs : [];
      if (!list.length) { el.innerHTML = `<div class="empty">${esc(t("graphs.empty"))}</div>`; return; }
      if (!list.some((g) => g.name === selectedGraph)) selectedGraph = list[0].name;
      if (graphState.loadedName !== selectedGraph) {
        graphState.loadedName = selectedGraph;
        graphState.selectedIdx = null;
        graphState.hoverIdx = null;
        graphState.q = "";
        graphState.hiddenTypes.clear();
        graphState.transform = { x: 0, y: 0, k: 1 };
      }
      const cur = list.find((g) => g.name === selectedGraph) || list[0];
      const gData = textCache.graphData.get(cur.name);
      if (!gData && activeTab === "graphs") ensureGraphData(cur.name);

      const chips = list.map((g) => `<button class="chip${g.name === cur.name ? " on" : ""}" data-graph="${esc(g.name)}">${esc(graphTabLabel(g.name))}<span class="n">${fmt(g.nodes || 0)}</span></button>`).join("");
      const builtStr = cur.built ? String(cur.built).slice(0, 16).replace("T", " ") : "\u2014";
      const statsHtml = graphState.showStats ? `
        <div class="gr-stats-drawer">
          <div class="tiles">
            <div class="tile"><div class="lbl">${esc(t("graphs.nodes"))}</div><div class="num">${fmt(cur.nodes || 0)}</div></div>
            <div class="tile"><div class="lbl">${esc(t("graphs.edges"))}</div><div class="num">${fmt(cur.edges || 0)}</div></div>
            <div class="tile"><div class="lbl">${esc(t("graphs.built"))}</div><div class="num" style="font-size:15px;padding-top:8px">${esc(builtStr)}</div>${cur.extractor ? `<div class="sub">${esc(cur.extractor)}</div>` : ""}</div>
            <div class="tile"><div class="lbl">graph.json</div><div class="num" style="font-size:15px;padding-top:8px">${cur.size ? fmt(Math.round(cur.size / 1024)) + " \u041a\u0411" : "\u2014"}</div><div class="sub">${cur.hasHtml ? "graph.html \u2713" : ""}</div></div>
          </div>
          <div class="grid2">
            <section class="panel"><h3>${esc(t("graphs.groups"))}</h3>${graphBarRowsHtml(cur.topTypes || [], (x) => x.type, (x) => x.count)}</section>
            <section class="panel"><h3>\u0422\u043e\u043f \u0432\u0435\u0440\u0448\u0438\u043d \u043f\u043e \u0441\u0432\u044f\u0437\u044f\u043c</h3>${graphBarRowsHtml(cur.topNodes || [], (n) => n.label || n.id, (n) => n.degree)}</section>
          </div>
        </div>` : "";

      let stageHtml = `<div class="loading">${esc(t("graphs.loadingData"))}</div>`;
      let layout = null;
      if (gData) {
        if (gData.error) {
          stageHtml = `<div class="empty">${esc(gData.error)}</div>`;
        } else {
          layout = computeGraphLayout(gData);
          const legItems = (gData.types || []).map((tp, idx) => {
            const dim = graphState.hiddenTypes.has(idx) ? " dim" : "";
            const col = GRAPH_COLORS[idx % GRAPH_COLORS.length];
            const cnt = (gData.typeCounts && gData.typeCounts[idx]) || 0;
            return `<button type="button" class="gr-leg-item${dim}" data-gr-type="${idx}">
              <span class="gr-dot" style="background:${col}"></span>
              <span class="gr-leg-name">${esc(tp)}</span>
              <span class="gr-leg-cnt">${fmt(cnt)}</span>
            </button>`;
          }).join("");
          const truncNote = gData.truncated ? ` \u00b7 ${t("graphs.truncated", { n: fmt((gData.edges || []).length), total: fmt(gData.totalEdges || 0) })}` : "";
          stageHtml = `
            <div class="gr-stage">
              <div class="gr-canvas-wrap">
                <canvas class="gr-canvas"></canvas>
                <div class="gr-overlay">${fmt(gData.totalNodes || 0)} ${esc(t("graphs.nodes"))} \u00b7 ${fmt(gData.totalEdges || 0)} ${esc(t("graphs.edges"))} \u00b7 ${esc(builtStr)}${esc(truncNote)}</div>
              </div>
              <aside class="gr-side">
                <div class="gr-side-box">
                  <input type="search" class="gr-search" value="${esc(graphState.q)}" placeholder="${esc(t("graphs.search"))}" />
                  <div class="gr-results-wrap">${graphSearchResultsHtml(gData, graphState.q)}</div>
                </div>
                <div class="gr-side-box">
                  <h4>${esc(t("graphs.nodeInfo"))}</h4>
                  <div class="gr-info">${graphNodeInfoHtml(gData, layout, graphState.selectedIdx)}</div>
                </div>
                <div class="gr-legend-wrap">
                  <div class="gr-legend-head">
                    <h4>${esc(t("graphs.groups"))}</h4>
                    <div class="gr-legend-btns">
                      <button type="button" data-gr-all="1">${esc(t("graphs.showAll"))}</button>
                      <button type="button" data-gr-none="1">${esc(t("graphs.hideAll"))}</button>
                    </div>
                  </div>
                  ${legItems}
                </div>
              </aside>
            </div>`;
        }
      }

      const prevSearchFocus = document.activeElement && document.activeElement.classList && document.activeElement.classList.contains("gr-search");
      el.innerHTML = `
        <div class="gr-bar">
          <div class="chips" style="margin-bottom:0">${chips}</div>
          <div class="gr-tools">
            <button type="button" data-gr-zoom="in">+</button>
            <button type="button" data-gr-zoom="out">\u2212</button>
            <button type="button" data-gr-fit="1">${esc(t("graphs.fit"))}</button>
            <button type="button" class="${graphState.showStats ? "on" : ""}" data-gr-stats="1">${esc(t("graphs.stats"))}</button>
          </div>
        </div>
        ${statsHtml}
        ${stageHtml}`;

      if (gData && layout) {
        const canvas = el.querySelector("canvas.gr-canvas");
        if (canvas) {
          if (graphState.transform.x === 0 && graphState.transform.y === 0 && graphState.transform.k === 1) {
            fitGraphView(canvas, gData, layout);
          }
          attachGraphCanvas(canvas, gData, layout);
          drawGraphCanvas(canvas, gData, layout);
        }
      }
      if (prevSearchFocus) {
        const inp = el.querySelector(".gr-search");
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      }
    }

    // ---- settings inside the Forma tab (project settings from the payload: thresholds, epics, goals, structure) ----
    function settingsHtml(data) {
      if (!data || !data.workspace) { return `<div class="empty">${esc(t("settings.waiting"))}</div>`; }
      const project = data.project || {};
      const stats = statsFor(data, data.cards || []);
      const th = stats.thresholds || project.thresholds || {};
      const epics = project.epics || stats.epics || [];
      const epicRows = epics.map((e) => `<tr><td class="code">${esc(e.code || "")}</td><td>${esc(e.epic || e.name || "")}</td><td>${esc(e.purpose || "")}</td><td class="n">${e.done != null ? e.done : ((e.byStatus || {}).done || 0)}/${e.count || 0}</td></tr>`).join("");
      const projPanel = projectPanelHtml(project, stats);
      return `
        <section class="panel" style="margin-bottom:12px"><h3>${esc(t("common.language"))}</h3>
          <div class="metric-row"><span>${esc(t("common.language"))}</span><span class="val"><select data-lang-select></select></span></div>
        </section>
        <section class="panel" style="margin-bottom:12px"><h3>${esc(t("settings.title"))}</h3>
          <div class="metric-row"><span>\u0420\u0430\u0431\u043e\u0447\u0438\u0439 \u043a\u0430\u0442\u0430\u043b\u043e\u0433</span><span class="val" style="font-size:11px;overflow-wrap:anywhere;text-align:right">${esc(data.workspace)}</span></div>
          <div class="metric-row"><span>\u0414\u043e\u0441\u043a\u0430</span><span class="val">${data.hasBoard === false ? "\u043d\u0435\u0442 (.devtool/features)" : "\u0435\u0441\u0442\u044c"}</span></div>
          ${project.file ? `<div class="metric-row"><span>\u041a\u043e\u043d\u0444\u0438\u0433 \u043f\u0440\u043e\u0435\u043a\u0442\u0430</span><span class="val">${esc(project.file)}</span></div>` : ""}
          ${th.attempts != null ? `<div class="metric-row"><span>\u041f\u043e\u0440\u043e\u0433: \u043f\u043e\u043f\u044b\u0442\u043e\u043a \u043d\u0430 \u0437\u0430\u0434\u0430\u0447\u0443</span><span class="val">${th.attempts}</span></div>` : ""}
          ${th.volume != null ? `<div class="metric-row"><span>\u041f\u043e\u0440\u043e\u0433: \u043e\u0431\u044a\u0451\u043c \u043a\u0440\u0443\u0433\u0430 (\u043d\u0430 \u044d\u043f\u0438\u043a)</span><span class="val">${th.volume}</span></div>` : ""}
          <div class="metric-row"><span>\u041e\u0431\u043d\u043e\u0432\u043b\u0435\u043d\u043e</span><span class="val">${esc(data.updatedAt ? String(data.updatedAt).replace("T", " ").slice(0, 19) : "\u2014")}</span></div>
        </section>
        ${projPanel ? `<div style="margin-bottom:12px">${projPanel}</div>` : ""}
        <section class="panel" style="margin-bottom:12px"><h3>${esc(t("settings.epics"))}</h3>${epics.length ? `<table class="set-table"><thead><tr><th>\u041a\u043e\u0434</th><th>\u042d\u043f\u0438\u043a</th><th>\u041d\u0430\u0437\u043d\u0430\u0447\u0435\u043d\u0438\u0435</th><th class="n">\u0413\u043e\u0442\u043e\u0432\u043e/\u0432\u0441\u0435\u0433\u043e</th></tr></thead><tbody>${epicRows}</tbody></table>` : `<div class="empty">\u042d\u043f\u0438\u043a\u0438 \u043d\u0435 \u0437\u0430\u0434\u0430\u043d\u044b</div>`}</section>`;
    }

    // ---- goals tab (10-goal portfolio tree from goalsTree + on-demand modal via read_text kind=goals page=code) ----
    function goalT(key, fallback, params) {
      const v = t(key, params);
      if (v !== key) return v;
      let out = fallback;
      if (params) for (const [k, val] of Object.entries(params)) out = String(out).split("{" + k + "}").join(String(val));
      return out;
    }

    function ensureGoalPage(code) {
      const key = String(code || "").trim();
      if (!key) return;
      if (textCache.goalPages.has(key) || textRequested.goalPages.has(key)) return;
      textRequested.goalPages.add(key);
      postRpc("tools/call", { name: "read_text", arguments: { workspace: boundWorkspace || "", kind: "goals", page: key } });
    }

    function goalStatusKey(raw) {
      const s = String(raw || "").trim().toLowerCase().replace(/\s+/g, "_");
      if (["open", "reached", "closed", "postponed", "not_started"].includes(s)) return s;
      return "open";
    }

    function goalStatusLabel(raw) {
      const k = goalStatusKey(raw);
      const fallbacks = { open: "Open", reached: "Reached", closed: "Closed", postponed: "Postponed", not_started: "Not started" };
      return goalT("goals.status." + k, fallbacks[k] || k);
    }

    function findGoalInTree(tree, key) {
      if (!tree || !key) return null;
      const k = String(key).toLowerCase();
      for (const m of (tree.main || [])) {
        if (String(m.code || "").toLowerCase() === k || String(m.label || "").toLowerCase() === k) {
          return { node: m, isMain: true, parentNode: null };
        }
        for (const s of (m.subgoals || [])) {
          if (String(s.code || "").toLowerCase() === k || String(s.label || "").toLowerCase() === k) {
            return { node: s, isMain: false, parentNode: m };
          }
        }
      }
      for (const s of (tree.orphanSubs || [])) {
        if (String(s.code || "").toLowerCase() === k || String(s.label || "").toLowerCase() === k) {
          return { node: s, isMain: false, parentNode: null };
        }
      }
      return null;
    }

    function renderLegacyGoals(el, data) {
      const goals = data.project?.goals || data.stats?.goals || [];
      const cached = textCache.goals;
      const warn = `<div class="banner" style="display:block;margin-bottom:10px">${esc(goalT("goals.legacyWarn", "FormaMind plugin server in memory is outdated \u2014 restart Antigravity to enable the 10-goal portfolio."))}</div>`;
      if (!goals.length && !(cached && cached.length)) {
        el.innerHTML = `${warn}<div class="empty">${esc(goalT("goals.empty", "No GOAL.md files found in project/goals"))}</div>`;
        if (activeTab === "goals") ensureText("goals");
        return;
      }
      const totalCards = goals.reduce((s, g) => s + (g.cards || 0), 0);
      const doneCards = goals.reduce((s, g) => s + (g.done || 0), 0);
      const tokens = goals.reduce((s, g) => s + (g.tokens || 0), 0);
      const drafts = goals.filter((g) => g.draft).length;
      const byCode = new Map((cached || []).map((f) => [f.code, f]));
      if (selectedGoal && !goals.some((g) => g.code === selectedGoal)) selectedGoal = goals[0]?.code || "";
      if (!selectedGoal && goals.length) selectedGoal = goals[0].code;
      const detail = byCode.get(selectedGoal) || null;
      const cards = goals.map((g) => `<div class="role-card" data-goal="${esc(g.code)}" title="${esc(g.title)}" style="cursor:pointer;${g.code === selectedGoal ? "border-color:var(--accent)" : ""}">
        <h4><span class="code">${esc(g.label || g.code)}</span> \u2014 ${esc(g.title)}</h4>
        <dl class="kv" style="grid-template-columns:80px 1fr;margin:0">
          <dt>${esc(goalT("goals.metric.progress", "Progress"))}</dt><dd>${g.done || 0}/${g.cards || 0} \u00b7 ${g.pct || 0}%${g.cards ? `<div class="goal-bar"><span style="width:${g.pct || 0}%"></span></div>` : ""}</dd>
          <dt>${esc(goalT("goals.metric.attempts", "Attempts"))}</dt><dd>${fmt(g.attempts || 0)}</dd>
          <dt>${esc(goalT("goals.metric.tokens", "Tokens"))}</dt><dd>${g.tokens ? fmt(g.tokens) : "\u2014"}</dd>
          ${g.draft ? `<dt>Status</dt><dd><span class="pip half">draft</span></dd>` : ""}
        </dl>
        ${g.image ? `<div class="dim2">${esc(g.image)}</div>` : ""}
        <div class="dim2">${esc(g.code)} \u00b7 project/goals/${esc(g.code)}/GOAL.md</div>
      </div>`).join("");
      el.innerHTML = `${warn}
        <div class="tiles">
          <div class="tile"><div class="lbl">${esc(t("tab.goals"))}</div><div class="num">${fmt(goals.length)}</div><div class="sub">draft: ${drafts}</div></div>
          <div class="tile hero"><div class="lbl">${esc(goalT("goals.metric.progress", "Progress"))}</div><div class="num">${fmt(doneCards)}/${fmt(totalCards)}</div></div>
          <div class="tile"><div class="lbl">${esc(goalT("goals.metric.tokens", "Tokens"))}</div><div class="num">${tokens ? fmt(tokens) : "\u2014"}</div></div>
        </div>
        <div class="role-grid">${cards}</div>
        ${detail ? `<div class="file-panel" style="margin-top:12px"><div class="file-name">${esc(detail.name)}</div><div class="md">${mdToHtml(detail.content || "")}</div></div>`
        : `<div class="loading">${esc(goalT("goals.modal.loading", "Loading goal passport\u2026"))}</div>`}`;
      if (!cached && activeTab === "goals") ensureText("goals");
    }

    function goalSubText(s) {
      return [s.code, s.label, s.title, s.image].filter(Boolean).join(" ").toLowerCase();
    }

    function goalMainMatches(m, filter, needle) {
      const sk = goalStatusKey(m.status);
      if (filter === "open" && sk !== "open") return false;
      if (filter === "reached" && sk !== "reached" && sk !== "closed") return false;
      if (filter === "with_subs" && !(m.subgoals && m.subgoals.length > 0)) return false;
      if (needle) {
        const hay = [
          m.code, m.label, m.kind, m.title, m.epicName, m.purpose, m.image,
          ...(m.subgoals || []).map(goalSubText)
        ].filter(Boolean).join(" ").toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    }

    function goalSubItemHtml(s) {
      const sk = goalStatusKey(s.status);
      return `<button type="button" class="gl-sub-item" data-goal-open="${esc(s.code)}" title="${esc(s.title || s.code)}">
        <span class="gl-sub-left">
          <span class="code">${esc(s.label || s.code)}</span>
          <span class="gl-sub-title">${esc(s.title || s.code)}</span>
        </span>
        <span class="gl-sub-right">
          <span class="gl-status is-${esc(sk)}" data-goal-status="${esc(sk)}">${esc(goalStatusLabel(s.status))}</span>
          <span class="gl-sub-cnt">${fmt(s.done || 0)}/${fmt(s.cards || 0)}</span>
        </span>
      </button>`;
    }

    function goalMainCardHtml(m, idx) {
      const numStr = String(m.num || idx + 1).padStart(2, "0");
      const sk = goalStatusKey(m.status);
      const tot = m.total || m.own || { cards: 0, done: 0, active: 0, pct: 0, attempts: 0, tokens: 0, cycles: m.cyclesCount || 0 };
      const subs = Array.isArray(m.subgoals) ? m.subgoals : [];
      const isExpanded = !!(goalsState.expanded && goalsState.expanded[m.code]);
      const visibleSubs = (subs.length > 3 && !isExpanded) ? subs.slice(0, 3) : subs;
      const pct = Math.max(0, Math.min(100, tot.pct || 0));
      const cycCount = tot.cycles != null ? tot.cycles : (m.cyclesCount || 0);

      let subsHtml = "";
      if (!subs.length) {
        subsHtml = `<div class="gl-subs-empty">${esc(goalT("goals.noSubgoals", "No subgoals"))}</div>`;
      } else {
        const rows = visibleSubs.map(goalSubItemHtml).join("");
        const moreBtn = subs.length > 3
          ? `<button type="button" class="gl-expand-btn" data-goal-expand="${esc(m.code)}" aria-expanded="${isExpanded}">${esc(isExpanded ? goalT("goals.hideSubgoals", "Collapse subgoals") : goalT("goals.moreSubgoals", "+ {n} more subgoals", { n: subs.length - 3 }))}</button>`
          : "";
        subsHtml = `<div class="gl-subs-list">${rows}</div>${moreBtn}`;
      }

      return `<article class="gl-card" data-goal-card="${esc(m.code)}">
        <button type="button" class="gl-card-main" data-goal-open="${esc(m.code)}">
          <div class="gl-card-top">
            <div class="gl-card-id">
              <span class="gl-num">${esc(numStr)}</span>
              <div class="gl-title-col">
                <div class="gl-title" title="${esc(m.title || m.code)}">${esc(m.title || m.code)}</div>
                <div class="gl-code-sub">${esc(m.label || m.code)}${m.epicName ? ` \u00b7 ${esc(m.epicName)}` : ""}</div>
              </div>
            </div>
            <span class="gl-status is-${esc(sk)}" data-goal-status="${esc(sk)}">${esc(goalStatusLabel(m.status))}</span>
          </div>
          <div class="gl-image${m.image ? "" : " is-empty"}">${esc(m.image || goalT("goals.noImage", "Image not described yet"))}</div>
          <div class="gl-prog-track"><div class="gl-prog-fill" style="width:${pct}%"></div></div>
          <div class="gl-metrics">
            <span><b>${fmt(tot.done || 0)}/${fmt(tot.cards || 0)}</b> \u00b7 ${pct}%</span>
            <span>${esc(goalT("goals.metric.active", "active {n}", { n: fmt(tot.active || 0) }))}</span>
            <span>${tot.tokens ? fmtC(tot.tokens) : "0"} \u00b7 ${esc(goalT("goals.metric.attemptsShort", "{n} att", { n: fmt(tot.attempts || 0) }))}</span>
            <span>${esc(goalT("goals.metric.cyclesShort", "{n} cyc", { n: fmt(cycCount) }))}</span>
          </div>
        </button>
        <div class="gl-subs">${subsHtml}</div>
      </article>`;
    }

    function goalCardsForModal(data, hit, modalKey) {
      const cards = Array.isArray(data?.cards) ? data.cards : [];
      const keys = new Set();
      if (modalKey) keys.add(String(modalKey).toLowerCase());
      if (hit && hit.node) {
        if (hit.node.code) keys.add(String(hit.node.code).toLowerCase());
        if (hit.node.label) keys.add(String(hit.node.label).toLowerCase());
        if (hit.isMain && Array.isArray(hit.node.subgoals)) {
          for (const s of hit.node.subgoals) {
            if (s.code) keys.add(String(s.code).toLowerCase());
            if (s.label) keys.add(String(s.label).toLowerCase());
          }
        }
      }
      return cards.filter((c) => {
        if (c.goal && keys.has(String(c.goal).toLowerCase())) return true;
        return Array.isArray(c.labels) && c.labels.some((l) => keys.has(String(l).toLowerCase()));
      }).sort((a, b) => {
        if ((a.status === "done") !== (b.status === "done")) return a.status === "done" ? 1 : -1;
        return (b.num || 0) - (a.num || 0);
      });
    }

    function goalModalHtml(tree, data) {
      const modalKey = goalsState.modalGoal;
      if (!modalKey) return "";
      const hit = findGoalInTree(tree, modalKey);
      const node = hit ? hit.node : null;
      const parentNode = hit ? hit.parentNode : null;
      const fetchCode = node ? node.code : modalKey;
      const cachedPage = textCache.goalPages.get(modalKey)
        || (node && textCache.goalPages.get(node.code))
        || (node && node.label && textCache.goalPages.get(node.label))
        || null;

      if (!cachedPage && activeTab === "goals" && (!node || node.hasFile !== false)) {
        ensureGoalPage(fetchCode);
      }

      const pageOk = cachedPage && !cachedPage.error ? cachedPage : null;
      const title = (pageOk && pageOk.title) || (node && node.title) || modalKey;
      const label = (pageOk && pageOk.label) || (node && node.label) || modalKey;
      const status = (pageOk && pageOk.status) || (node && node.status) || "open";
      const sk = goalStatusKey(status);
      const agg = (hit && hit.isMain ? node.total : node?.own) || node || {};
      const cycles = pageOk && Array.isArray(pageOk.cycles) ? pageOk.cycles : [];
      const cyclesCount = pageOk ? cycles.length : (agg.cycles != null ? agg.cycles : (node?.cyclesCount || 0));
      const matchedCards = goalCardsForModal(data, hit, modalKey);
      const tab = ["passport", "tasks", "cycles", "raw"].includes(goalsState.modalTab) ? goalsState.modalTab : "passport";

      let tabBody = "";
      if (tab === "passport") {
        const imgText = (pageOk && pageOk.image) || (node && node.image) || "";
        const segText = (pageOk && pageOk.segment) || "";
        const criteria = pageOk && Array.isArray(pageOk.arrivalCriteria) ? pageOk.arrivalCriteria : [];
        const outOfScope = pageOk && Array.isArray(pageOk.outOfScope) ? pageOk.outOfScope : [];
        const fog = pageOk && Array.isArray(pageOk.fog) ? pageOk.fog : [];
        const subs = node && Array.isArray(node.subgoals) ? node.subgoals : [];
        const matchSet = new Set([node?.code, node?.label, modalKey, ...subs.flatMap((s) => [s.code, s.label])].filter(Boolean).map((x) => String(x).toLowerCase()));
        const deps = (tree.deps || []).filter((d) => matchSet.has(String(d.goal || "").toLowerCase()) || matchSet.has(String(d.waits || "").toLowerCase()));

        let statusNote = "";
        if (node && node.hasFile === false && !pageOk) {
          statusNote = `<div class="gl-modal-note">${esc(goalT("goals.modal.noFile", "GOAL.md file is not created for this goal yet."))}</div>`;
        } else if (!cachedPage) {
          statusNote = `<div class="loading">${esc(goalT("goals.modal.loading", "Loading goal passport\u2026"))}</div>`;
        } else if (cachedPage.error) {
          statusNote = `<div class="gl-modal-note">${esc(goalT("goals.modal.loadError", "Load error: {err}", { err: cachedPage.error }))}</div>`;
        }

        const criteriaHtml = criteria.length
          ? `<ul class="gl-criteria-list">${criteria.map((c) => `<li class="gl-crit-item${c.done ? " is-done" : ""}"><span class="gl-crit-box">${c.done ? "\u2713" : ""}</span><span>${esc(c.text)}</span></li>`).join("")}</ul>`
          : (pageOk ? `<div class="dim">${esc(goalT("goals.modal.noCriteria", "No arrival criteria recorded"))}</div>` : "");

        tabBody = `
          ${statusNote}
          <div class="gl-modal-sec">
            <h4>${esc(goalT("goals.modal.imageTitle", "End-image & Segment"))}</h4>
            ${imgText ? `<p class="gl-modal-img">${esc(imgText)}</p>` : `<div class="dim">${esc(goalT("goals.noImage", "Image not described yet"))}</div>`}
            ${segText && segText !== imgText ? `<div class="md gl-modal-seg">${mdToHtml(segText)}</div>` : ""}
          </div>
          ${criteriaHtml ? `<div class="gl-modal-sec"><h4>${esc(goalT("goals.modal.criteriaTitle", "Arrival criterion"))}</h4>${criteriaHtml}</div>` : ""}
          ${subs.length ? `<div class="gl-modal-sec"><h4>${esc(goalT("goals.modal.subgoalsTitle", "Subgoals ({n})", { n: subs.length }))}</h4><div class="gl-subs-list">${subs.map(goalSubItemHtml).join("")}</div></div>` : ""}
          ${outOfScope.length ? `<div class="gl-modal-sec"><h4>${esc(goalT("goals.modal.outOfScopeTitle", "Out of scope"))}</h4><ul class="gl-bullets">${outOfScope.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
          ${fog.length ? `<div class="gl-modal-sec"><h4>${esc(goalT("goals.modal.fogTitle", "Not yet specified (fog)"))}</h4><ul class="gl-bullets">${fog.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
          ${deps.length ? `<div class="gl-modal-sec"><h4>${esc(goalT("goals.modal.depsTitle", "Dependencies"))}</h4><ul class="gl-bullets">${deps.map((d) => `<li><span class="code">${esc(d.goal)}</span> \u2192 <span class="code">${esc(d.waits)}</span>${d.detail ? ` \u2014 ${esc(d.detail)}` : ""}</li>`).join("")}</ul></div>` : ""}
        `;
      } else if (tab === "tasks") {
        if (!matchedCards.length) {
          tabBody = `<div class="empty">${esc(goalT("goals.modal.noTasks", "No board cards linked to this goal"))}</div>`;
        } else {
          tabBody = `<div class="dash-table"><table class="dtable" style="min-width:540px">
            <thead><tr>
              <th>Code</th>
              <th>Title</th>
              <th>Status</th>
              <th>Assignee</th>
              <th class="n">${esc(goalT("goals.metric.attempts", "Attempts"))}</th>
              <th class="n">${esc(goalT("goals.metric.tokens", "Tokens"))}</th>
            </tr></thead>
            <tbody>${matchedCards.map((c) => {
              const st = STATUS_BY_KEY[c.status] || STATUSES[0];
              const tok = c.spend?.tokens || 0;
              return `<tr data-code="${esc(c.code)}">
                <td class="code">${esc(c.code)}</td>
                <td>${esc(c.title || "")}${c.goal ? ` <span class="tag">${esc(c.goal)}</span>` : ""}</td>
                <td><span class="pill" style="background:${st.color}">${esc(st.label)}</span></td>
                <td>${esc(assigneeLabel(c.assignee))}</td>
                <td class="n">${fmt(c.attempts || 0)}</td>
                <td class="n">${tok ? fmtC(tok) : "\u2014"}</td>
              </tr>`;
            }).join("")}</tbody>
          </table></div>`;
        }
      } else if (tab === "cycles") {
        if (node && node.hasFile === false && !pageOk) {
          tabBody = `<div class="empty">${esc(goalT("goals.modal.noFile", "GOAL.md file is not created for this goal yet."))}</div>`;
        } else if (!cachedPage) {
          tabBody = `<div class="loading">${esc(goalT("goals.modal.loading", "Loading goal passport\u2026"))}</div>`;
        } else if (cachedPage.error) {
          tabBody = `<div class="empty">${esc(goalT("goals.modal.loadError", "Load error: {err}", { err: cachedPage.error }))}</div>`;
        } else if (!cycles.length) {
          tabBody = `<div class="empty">${esc(goalT("goals.modal.noCycles", "No cycles recorded in GOAL.md"))}</div>`;
        } else {
          tabBody = `<div class="gl-cycles-list">${cycles.slice().reverse().map((cy) => {
            const oc = cy.outcome || "unknown";
            const takenShort = String(cy.taken || "").slice(0, 140) + (String(cy.taken || "").length > 140 ? "\u2026" : "");
            return `<div class="gl-cycle-item">
              <div class="gl-cycle-top">
                <span class="gl-cycle-num">${esc(goalT("goals.modal.cycleNum", "Cycle {n}", { n: cy.num }))}</span>
                <span class="gl-cycle-outcome is-${esc(oc)}">${esc(oc)}</span>
                ${cy.date ? `<span class="dim">${esc(cy.date)}</span>` : ""}
              </div>
              ${takenShort ? `<div class="gl-cycle-taken">${esc(takenShort)}</div>` : ""}
              <details class="gl-cycle-details">
                <summary>${esc(goalT("goals.modal.cycleVerdict", "Verdict & details"))}</summary>
                <div class="gl-cycle-verdict">
                  ${cy.taken ? `<p><b>${esc(String(cy.taken))}</b></p>` : ""}
                  ${cy.state ? `<p>${esc(String(cy.state))}</p>` : ""}
                </div>
              </details>
            </div>`;
          }).join("")}</div>`;
        }
      } else {
        if (node && node.hasFile === false && !pageOk) {
          tabBody = `<div class="empty">${esc(goalT("goals.modal.noFile", "GOAL.md file is not created for this goal yet."))}</div>`;
        } else if (!cachedPage) {
          tabBody = `<div class="loading">${esc(goalT("goals.modal.loading", "Loading goal passport\u2026"))}</div>`;
        } else if (cachedPage.error) {
          tabBody = `<div class="empty">${esc(goalT("goals.modal.loadError", "Load error: {err}", { err: cachedPage.error }))}</div>`;
        } else if (!cachedPage.content) {
          tabBody = `<div class="empty">${esc(goalT("goals.modal.noRaw", "Markdown source is empty"))}</div>`;
        } else {
          tabBody = `<div class="file-panel"><div class="file-name">${esc(cachedPage.name || fetchCode)}</div><div class="md">${mdToHtml(cachedPage.content)}</div></div>`;
        }
      }

      const tabs = [
        ["passport", goalT("goals.modal.tab.passport", "Passport & Image")],
        ["tasks", goalT("goals.modal.tab.tasks", "Tasks ({n})", { n: fmt(matchedCards.length) })],
        ["cycles", goalT("goals.modal.tab.cycles", "Cycles ({n})", { n: fmt(cyclesCount) })],
        ["raw", goalT("goals.modal.tab.raw", "GOAL.md source")]
      ];

      return `<div class="gl-modal-overlay" id="goalModal" data-goal-modal-backdrop role="dialog" aria-modal="true" aria-labelledby="goalModalTitle">
        <div class="gl-modal">
          <div class="gl-modal-head">
            <div class="gl-modal-title-wrap">
              <div class="gl-modal-badges">
                <span class="code">${esc(label)}</span>
                <span class="gl-status is-${esc(sk)}" data-goal-status="${esc(sk)}">${esc(goalStatusLabel(status))}</span>
                ${parentNode ? `<button type="button" class="gl-parent-btn" data-goal-open="${esc(parentNode.code)}">${esc(goalT("goals.modal.parentLink", "Parent: {code}", { code: parentNode.code }))}</button>` : ""}
                ${node?.draft ? `<span class="pip half">${esc(goalT("goals.modal.draftBadge", "draft"))}</span>` : ""}
              </div>
              <h2 id="goalModalTitle">${esc(title)}</h2>
            </div>
            <button type="button" class="gl-modal-close" data-goal-modal-close>${esc(t("common.close"))}</button>
          </div>
          <div class="gl-modal-kpis">
            <div class="gl-kpi"><span class="gl-kpi-lbl">${esc(goalT("goals.metric.progress", "Progress"))}</span><span class="gl-kpi-val">${fmt(agg.done || 0)}/${fmt(agg.cards || 0)} \u00b7 ${agg.pct || 0}%</span></div>
            <div class="gl-kpi"><span class="gl-kpi-lbl">${esc(goalT("goals.metric.attempts", "Attempts"))}</span><span class="gl-kpi-val">${fmt(agg.attempts || 0)}</span></div>
            <div class="gl-kpi"><span class="gl-kpi-lbl">${esc(goalT("goals.metric.tokens", "Tokens"))}</span><span class="gl-kpi-val" title="${fmt(agg.tokens || 0)}">${agg.tokens ? fmtC(agg.tokens) : "0"}</span></div>
            <div class="gl-kpi"><span class="gl-kpi-lbl">${esc(goalT("goals.metric.cycles", "Cycles"))}</span><span class="gl-kpi-val">${fmt(cyclesCount)}</span></div>
          </div>
          <div class="gl-modal-tabs" role="tablist">
            ${tabs.map(([k, lbl]) => `<button type="button" class="gl-mtab${tab === k ? " on" : ""}" data-goal-mtab="${k}" role="tab" aria-selected="${tab === k}">${esc(lbl)}</button>`).join("")}
          </div>
          <div class="gl-modal-body">${tabBody}</div>
        </div>
      </div>`;
    }

    function renderGoals(data) {
      const el = document.getElementById("view-goals");
      if (!el) return;
      if (!data || !data.workspace) {
        el.innerHTML = `<div class="empty">${esc(goalT("goals.waiting", "Goals \u2014 waiting for project data\u2026"))}</div>`;
        return;
      }
      if (!data.goalsTree) {
        renderLegacyGoals(el, data);
        return;
      }

      const savedViewScroll = el.scrollTop;
      const prevModalBody = typeof el.querySelector === "function" ? el.querySelector(".gl-modal-body") : null;
      const savedModalScroll = prevModalBody ? prevModalBody.scrollTop : 0;
      const ae = typeof document !== "undefined" ? document.activeElement : null;
      const activeSearch = ae && ((ae.dataset && ae.dataset.goalSearch !== undefined) || (ae.classList && ae.classList.contains("gl-search")))
        ? { start: ae.selectionStart, end: ae.selectionEnd }
        : null;

      const tree = data.goalsTree;
      const mainList = Array.isArray(tree.main) ? tree.main : [];
      const orphans = Array.isArray(tree.orphanSubs) ? tree.orphanSubs : [];
      const filter = goalsState.filter || "all";
      const needle = String(goalsState.q || "").trim().toLowerCase();

      // 2x5 visual order:
      // Left:  analytics, discussion, resources, results, balance
      // Right: competencies, protocol, channels, structure, template
      const GOALS_GRID_ORDER = [
        "analytics", "competencies",
        "discussion", "protocol",
        "resources", "channels",
        "results", "structure",
        "balance", "template"
      ];
      const goalGridRank = (m) => {
        const k = String((m && m.kind) || "").toLowerCase();
        const i = GOALS_GRID_ORDER.indexOf(k);
        return i >= 0 ? i : 99;
      };
      const filteredMain = mainList
        .filter((m) => goalMainMatches(m, filter, needle))
        .slice()
        .sort((a, b) => goalGridRank(a) - goalGridRank(b));
      const filteredOrphans = orphans.filter((s) => {
        const sk = goalStatusKey(s.status);
        if (filter === "open" && sk !== "open") return false;
        if (filter === "reached" && sk !== "reached" && sk !== "closed") return false;
        if (filter === "with_subs") return false;
        if (needle && !goalSubText(s).includes(needle)) return false;
        return true;
      });

      const wholeText = tree.whole || goalT("goals.wholeFallback", "Portfolio of 10 global goals and project subgoals");
      const totalMain = tree.totalMain != null ? tree.totalMain : mainList.length;
      const totalSub = tree.totalSub != null ? tree.totalSub : (mainList.reduce((acc, m) => acc + (m.subgoals ? m.subgoals.length : 0), 0) + orphans.length);
      const filterDefs = [
        ["all", goalT("goals.filter.all", "All")],
        ["open", goalT("goals.filter.open", "Open")],
        ["reached", goalT("goals.filter.reached", "Reached")],
        ["with_subs", goalT("goals.filter.with_subs", "With subgoals")]
      ];

      const headHtml = `<div class="gl-head">
        <div class="gl-whole-wrap" title="${esc(wholeText)}">
          <span class="gl-whole-badge">${esc(goalT("goals.wholeLabel", "Whole"))}</span>
          <span class="gl-whole-text">${esc(wholeText)}</span>
        </div>
        <span class="gl-counter">${esc(goalT("goals.counter", "{main} main \u00b7 {sub} subgoals", { main: fmt(totalMain), sub: fmt(totalSub) }))}</span>
        <div class="gl-filters" role="group">
          ${filterDefs.map(([k, lbl]) => `<button type="button" class="chip${filter === k ? " on" : ""}" data-goal-filter="${k}" aria-pressed="${filter === k}">${esc(lbl)}</button>`).join("")}
        </div>
        <input type="search" class="gl-search" data-goal-search placeholder="${esc(goalT("goals.search", "Search goals, subgoals, image\u2026"))}" value="${esc(goalsState.q || "")}" />
      </div>`;

      const gridHtml = filteredMain.length
        ? `<div class="gl-grid">${filteredMain.map((m, idx) => goalMainCardHtml(m, idx)).join("")}</div>`
        : `<div class="empty">${esc(goalT("goals.noMatches", "No goals match the current filters."))}</div>`;

      const orphansHtml = filteredOrphans.length
        ? `<section class="panel gl-orphans"><h3>${esc(goalT("goals.orphanTitle", "Unlinked subgoals"))}</h3><div class="gl-orphan-list">${filteredOrphans.map(goalSubItemHtml).join("")}</div></section>`
        : "";

      el.innerHTML = `${headHtml}${gridHtml}${orphansHtml}${goalModalHtml(tree, data)}`;

      el.scrollTop = savedViewScroll;
      const newModalBody = typeof el.querySelector === "function" ? el.querySelector(".gl-modal-body") : null;
      if (newModalBody) newModalBody.scrollTop = savedModalScroll;
      if (activeSearch && typeof el.querySelector === "function") {
        const inp = el.querySelector("[data-goal-search]");
        if (inp) {
          if (typeof inp.focus === "function") inp.focus();
          if (typeof inp.setSelectionRange === "function" && activeSearch.start != null) {
            try { inp.setSelectionRange(activeSearch.start, activeSearch.end); } catch {}
          }
        }
      }
    }

    // ---- production tab (board flow from .devtool/features via read_text kind=production; payload fallback) ----
    function productionLineHtml(list, emptyText) {
      if (!list || !list.length) return `<div class="empty">${esc(emptyText)}</div>`;
      return `<ul class="cycle-list">${list.map((c) => `<li data-code="${esc(c.code)}" style="cursor:pointer" title="${esc(c.title)}">
        <span class="code">${esc(c.code)}</span> \u2014 ${esc(c.title)}
        <div class="res">${esc(c.epic || "\u2014")} \u00b7 ${esc(assigneeLabel(c.assignee))} \u00b7 ${esc(dayOf(c.modified) || "")} \u00b7 \u043f\u043e\u043f\u044b\u0442\u043e\u043a: ${c.attempts || 0}${c.goal ? " \u00b7 " + esc(c.goal) : ""}</div>
      </li>`).join("")}</ul>`;
    }
    function renderProductionExtras(data) {
      const extrasHost = document.getElementById("prodExtrasHost");
      if (!extrasHost) return;
      if (!data || !data.workspace) {
        extrasHost.innerHTML = "";
        return;
      }
      const cards = data.cards || [];
      const stats = statsFor(data, cards);
      const project = data.project || null;
      const journal = data.journal || null;
      const prevTbl = document.getElementById("prodTable");
      const tblScroll = prevTbl ? prevTbl.scrollTop : 0;
      const activePq = document.activeElement && document.activeElement.id === "pq"
        ? { start: document.activeElement.selectionStart, end: document.activeElement.selectionEnd }
        : null;
      const threshPanel = prodThresholdsPanelHtml(project, stats, cards);
      const journPanel = journalPanelHtml(journal);
      extrasHost.innerHTML = `
        ${threshPanel || journPanel ? `<div class="grid2">${threshPanel}${journPanel}</div>` : ""}
        <div class="panel dash-table-panel">
          <div class="tbl-head">
            <h3 id="prodCardsTitle">${esc(t("dashboard.cards"))}</h3>
            <input type="search" id="pq" placeholder="${esc(t("dashboard.search"))}" value="${esc(D.q)}" />
          </div>
          <div class="chips" id="prodChips">${dashChipsHtml(stats, cards)}</div>
          <div class="dash-table" id="prodTable">${dashTableHtml(cards)}</div>
        </div>`;
      const newTbl = document.getElementById("prodTable");
      if (newTbl) newTbl.scrollTop = tblScroll;
      if (activePq) {
        const inp = document.getElementById("pq");
        if (inp) {
          inp.focus();
          try { inp.setSelectionRange(activePq.start, activePq.end); } catch {}
        }
      }
    }
    function renderProduction(data) {
      const el = document.getElementById("view-production");
      if (!el) return;
      let flowHost = document.getElementById("prodFlowHost");
      let extrasHost = document.getElementById("prodExtrasHost");
      if (!flowHost || !extrasHost) {
        el.innerHTML = '<div id="prodFlowHost"></div><div id="prodExtrasHost"></div>';
        flowHost = document.getElementById("prodFlowHost");
        extrasHost = document.getElementById("prodExtrasHost");
      }
      if (!data || !data.workspace) {
        flowHost.innerHTML = `<div class="empty">${esc(t("common.waiting") || "\u041f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u043e \u2014 \u043e\u0436\u0438\u0434\u0430\u043d\u0438\u0435 \u0434\u0430\u043d\u043d\u044b\u0445 \u043f\u0440\u043e\u0435\u043a\u0442\u0430\u2026")}</div>`;
        extrasHost.innerHTML = "";
        return;
      }
      const prod = textCache.production;
      if (!prod && activeTab === "production") ensureText("production");
      const prodView = (typeof FormaProductionView !== "undefined"
        ? FormaProductionView
        : (typeof globalThis !== "undefined" && globalThis.FormaProductionView
          ? globalThis.FormaProductionView
          : (typeof window !== "undefined" ? window.FormaProductionView : null)));
      if (prodView && typeof prodView.renderProductionView === "function") {
        prodView.renderProductionView(flowHost, {
          data,
          production: prod,
          t,
          esc,
          fmt,
          fmtC,
          fmtSec,
          dayOf,
          openCard,
          state: prodState,
          onStateChange: (next) => {
            prodState = { ...prodState, ...next };
            // The list payload is trace-free; fetch the selected card's
            // routeTrace on demand (passport/track and life-path window
            // render from it).
            const code = prodState.lifeCode || prodState.selectedCode;
            if (code && textCache.production && !(textCache.productionDetail && textCache.productionDetail.has(code))) {
              ensureProductionDetail(code);
            }
            renderProduction(lastData);
          },
          onSelectCard: (code, next) => {
            prodState = { ...prodState, ...(next || {}), selectedCode: code, lifeCode: code };
            ensureProductionDetail(code);
            renderProduction(lastData);
          }
        });
      } else {
        flowHost.innerHTML = `<div class="empty">FormaProductionView \u043d\u0435 \u0437\u0430\u0433\u0440\u0443\u0436\u0435\u043d</div>`;
      }
      renderProductionExtras(data);
    }

    // ---- template tab (10th item: project template metadata, ROUTE.md, goal-template, experience, 10-template docs) ----
    function renderTemplate(data) {
      const el = document.getElementById("view-template");
      if (!el) return;
      if (!data || !data.workspace) {
        el.innerHTML = `<div class="empty">${esc(t("tab.template"))} \u2014 \u043e\u0436\u0438\u0434\u0430\u043d\u0438\u0435 \u0434\u0430\u043d\u043d\u044b\u0445 \u043f\u0440\u043e\u0435\u043a\u0442\u0430\u2026</div>`;
        return;
      }
      const cached = textCache.template;
      if (!cached && activeTab === "template") ensureText("template");
      const meta = (cached && cached.meta) || (data.project && data.project.template) || { name: "\u2014", source: "\u2014", status: "none", route: "project/config/ROUTE.md" };
      const goal = (cached && cached.goal) || ((data.project && data.project.goals) || []).find((g) => g.code === "goal-template" || g.kind === "template") || null;
      const exp = (cached && cached.experience) || [];
      const docs = (cached && cached.templateDocs) || [];
      const proto = (cached && cached.protocol) || {};
      const statusCls = meta.status === "verified ready" ? "ok" : (meta.status === "forming with the human" ? "mid" : "no");

      const tiles = `
        <div class="tiles">
          <div class="tile hero">
            <div class="lbl">${esc(t("tab.template"))}</div>
            <div class="num" style="font-size:18px;line-height:1.25">${esc(meta.name || "\u2014")}</div>
            <div class="sub">\u0441\u0442\u0430\u0442\u0443\u0441: <span class="code">${esc(meta.status || "none")}</span></div>
          </div>
          <div class="tile">
            <div class="lbl">\u0426\u0435\u043b\u044c \u044d\u043f\u0438\u043a\u0430 10</div>
            <div class="num" style="font-size:16px">${goal ? `${fmt(goal.done || 0)}/${fmt(goal.cards || 0)}` : "\u043d\u0435 \u0441\u043e\u0437\u0434\u0430\u043d\u0430"}</div>
            <div class="sub">${goal ? esc(goal.label || goal.code) : "project/goals/goal-template/GOAL.md"}</div>
          </div>
          <div class="tile">
            <div class="lbl">\u0411\u0430\u0437\u0430 \u043e\u043f\u044b\u0442\u0430</div>
            <div class="num">${cached ? fmt(exp.length) : "\u2026"}</div>
            <div class="sub">\u0444\u0430\u0439\u043b\u043e\u0432 \u0432 project/experience</div>
          </div>
          <div class="tile">
            <div class="lbl">\u0420\u0430\u0437\u0434\u0435\u043b 10-template</div>
            <div class="num">${cached ? fmt(docs.length) : "\u2026"}</div>
            <div class="sub">\u0441\u0442\u0440\u0430\u043d\u0438\u0446 \u0432 project/docs/10-template</div>
          </div>
        </div>`;

      const passportPanel = `
        <section class="panel" style="margin-bottom:12px">
          <h3>\u041f\u0430\u0441\u043f\u043e\u0440\u0442 \u0448\u0430\u0431\u043b\u043e\u043d\u0430 \u00b7 PROJECT.md (k:template)</h3>
          <dl class="kv">
            <dt>\u0418\u043c\u044f \u0448\u0430\u0431\u043b\u043e\u043d\u0430</dt><dd>${esc(meta.name || "\u2014")}</dd>
            <dt>\u0418\u0441\u0442\u043e\u0447\u043d\u0438\u043a</dt><dd>${esc(meta.source || "\u2014")}</dd>
            <dt>\u0421\u0442\u0430\u0442\u0443\u0441</dt><dd><span class="prov-status ${statusCls}">${esc(meta.status || "none")}</span></dd>
            <dt>\u042d\u0442\u0430\u043b\u043e\u043d \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u0430</dt><dd><span class="code">${esc(meta.route || "project/config/ROUTE.md")}</span>${cached && cached.routeExists ? " \u00b7 \u043d\u0430\u0439\u0434\u0435\u043d" : ""}</dd>
            <dt>\u0426\u0435\u043b\u044c \u044d\u043f\u0438\u043a\u0430 10</dt><dd>${goal
              ? `<button type="button" class="tag" style="cursor:pointer" data-tpl-goal="${esc(goal.code)}">${esc(goal.code)} \u2014 ${esc(goal.title || "")}</button>`
              : `<span class="dim">project/goals/goal-template/GOAL.md \u0435\u0449\u0451 \u043d\u0435 \u043e\u0442\u043a\u0440\u044b\u0442\u0430</span>`}</dd>
          </dl>
        </section>`;

      const docsList = docs.length
        ? `<div class="doc-results">${docs.map((d) => `<button type="button" class="gr-res-item" data-tpl-doc="${esc(d.page)}"><b>${esc(d.title)}</b> <span class="dim2">(${esc(d.page)})</span></button>`).join("")}</div>`
        : `<div class="empty">${cached ? "\u0421\u0442\u0440\u0430\u043d\u0438\u0446\u044b \u0440\u0430\u0437\u0434\u0435\u043b\u0430 10-template \u0435\u0449\u0451 \u043d\u0435 \u0441\u043e\u0437\u0434\u0430\u043d\u044b" : "\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430 \u043e\u0433\u043b\u0430\u0432\u043b\u0435\u043d\u0438\u044f 10-template\u2026"}</div>`;

      const expList = exp.length
        ? `<div class="tags">${exp.map((x) => `<span class="tag" title="${esc(x.file)}">${esc(x.name)}</span>`).join("")}</div>`
        : `<div class="empty">${cached ? "\u0424\u0430\u0439\u043b\u044b \u043e\u043f\u044b\u0442\u0430 \u0432 project/experience \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u044b" : "\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430 \u0441\u043f\u0438\u0441\u043a\u0430 \u043e\u043f\u044b\u0442\u0430\u2026"}</div>`;

      const protoPanel = `
        <section class="panel" style="margin-bottom:12px">
          <h3>\u041f\u0435\u0440\u0435\u043d\u043e\u0441 \u043f\u043b\u0430\u0433\u0438\u043d\u0430 \u0438 \u0448\u0430\u0431\u043b\u043e\u043d\u0430 \u0432 \u0434\u0440\u0443\u0433\u0438\u0435 \u043f\u0440\u043e\u0435\u043a\u0442\u044b</h3>
          <dl class="kv">
            <dt>\u0418\u0441\u0445\u043e\u0434\u043d\u0438\u043a \u043f\u0440\u043e\u0442\u043e\u043a\u043e\u043b\u0430</dt><dd>${proto.hasRepo ? `<span class="code">.forma/protocol</span>${proto.version ? ` \u00b7 v${esc(proto.version)}` : ""}` : `<span class="dim">.forma/protocol \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d</span>`}</dd>
            <dt>\u0416\u0438\u0432\u043e\u0439 \u043f\u043b\u0430\u0433\u0438\u043d Antigravity</dt><dd><span class="code">${esc(proto.pluginDir || "~/.gemini/config/plugins/forma-dashboard")}</span> (\u043f\u0435\u0440\u0435\u043a\u043b\u044e\u0447\u0430\u0435\u0442 \u043f\u0440\u043e\u0435\u043a\u0442\u044b \u0447\u0435\u0440\u0435\u0437 <span class="code">open_kanban / sync_workspace</span>)</dd>
            <dt>\u0417\u0435\u0440\u043a\u0430\u043b\u043e \u0432 \u0440\u0435\u043f\u043e\u0437\u0438\u0442\u043e\u0440\u0438\u0438</dt><dd>${proto.hasAntigravityMirror ? `<span class="code">project/antigravity-app/</span> (\u0441\u0438\u043d\u0445\u0440\u043e\u043d\u0438\u0437\u0438\u0440\u0443\u0435\u0442\u0441\u044f \u0447\u0435\u0440\u0435\u0437 <span class="code">build.mjs --sync-repo</span>)` : `<span class="dim">\u043d\u0435\u0442</span>`}</dd>
            <dt>\u0423\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0430 \u0432 \u043f\u0440\u043e\u0435\u043a\u0442</dt><dd><span class="code">npx formamind@latest init --engines gemini</span> (\u0438\u043b\u0438 \u043a\u043e\u043f\u0438\u0440\u043e\u0432\u0430\u043d\u0438\u0435 <span class="code">project/antigravity-app/</span> + \u0440\u0435\u0433\u0438\u0441\u0442\u0440\u0430\u0446\u0438\u044f <span class="code">server.mjs</span> \u0432 MCP)</dd>
          </dl>
        </section>`;

      const routePanel = cached && cached.routeExists
        ? `<div class="sec-title">\u042d\u0442\u0430\u043b\u043e\u043d \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u0430 \u00b7 ${esc(cached.routeFile || "project/config/ROUTE.md")}</div>
           <div class="file-panel"><div class="file-name">${esc(cached.routeFile || "project/config/ROUTE.md")}</div><div class="md">${mdToHtml(cached.routeContent || "")}</div></div>`
        : `<section class="panel"><div class="empty">${cached ? "\u0424\u0430\u0439\u043b project/config/ROUTE.md \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d" : "\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430 project/config/ROUTE.md\u2026"}</div></section>`;

      el.innerHTML = `
        ${tiles}
        <div class="grid2">
          ${passportPanel}
          ${protoPanel}
        </div>
        <div class="grid2">
          <section class="panel" style="margin-bottom:12px"><h3>\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f \u00b7 10-template</h3>${docsList}</section>
          <section class="panel" style="margin-bottom:12px"><h3>\u041f\u043e\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0451\u043d\u043d\u044b\u0439 \u043e\u043f\u044b\u0442 \u00b7 project/experience</h3>${expList}</section>
        </div>
        ${structurePanelHtml(data?.structure)}
        ${routePanel}`;
    }


// ---- init.js ----
    let prodState = { mode: "stream", filter: "all", goal: "", q: "", selectedCode: "", lifeCode: "" };
    // ---- main render ----
    function render(data) {
      if (data?.unchanged) return;
      if (data?.locales) { applyLocales(data); buildTabs(); }
      const wsChanged = data?.workspace && boundWorkspace && data.workspace !== boundWorkspace;
      if (wsChanged) {
        details.clear();
        textCache.interview = null;
        textCache.interviewPages.clear();
        textCache.interviewCovers.clear();
        textCache.docs = null;
        textCache.docPages.clear();
        textCache.docSearch.clear();
        textCache.forma = null;
        textCache.graphs = null;
        textCache.graphify = null;
        textCache.graphData.clear();
        textCache.goals = null;
        textCache.goalPages.clear();
        textCache.production = null;
        textCache.template = null;
        textRequested.interview = false;
        textRequested.interviewPages.clear();
        textRequested.interviewCovers.clear();
        textRequested.docs = false;
        textRequested.docPages.clear();
        textRequested.docSearch.clear();
        textRequested.forma = false;
        textRequested.graphs = false;
        textRequested.graphData.clear();
        textRequested.goals = false;
        textRequested.goalPages.clear();
        textRequested.production = false;
        textRequested.template = false;
        interviewState = { category: "all", status: "all", q: "", activePage: null };
        goalsState = { filter: "all", q: "", expanded: {}, modalGoal: null, modalTab: "passport" };
        graphState.selectedIdx = null;
        graphState.hoverIdx = null;
        graphState.q = "";
        graphState.hiddenTypes.clear();
        graphState.loadedName = "";
        graphState.layoutCache.clear();
        docsState.book = "project";
        docsState.lang = "";
        docsState.page = "";
        docsState.q = "";
        docsState.open = {};
        formaEngineSel = "";
        selectedGraph = "";
        selectedGoal = "";
        prodState = { mode: "stream", filter: "all", goal: "", q: "", selectedCode: "", lifeCode: "" };
        ecoState = { breakdown: "epics", modelFilter: "used" };
      }
      lastData = data;
      const cards = data?.cards || [];
      const stats = statsFor(data, cards);
      const badge = document.getElementById("projectBadge");
      const banner = document.getElementById("banner");

      if (data?.workspace && !data?.needsMessage) {
        boundWorkspace = data.workspace;
        lastSignature = data.signature || "";
        banner.style.display = "none";
        badge.textContent = data.workspace.split(/[\\/]/).pop();
        badge.title = data.workspace;
        badge.style.display = "inline-block";
        document.getElementById("summary").textContent = data.hasBoard === false
          ? t("common.noBoard")
          : t("common.cardsSummary", { total: fmt(stats.total), done: fmt(stats.done), pct: stats.progressPct || 0 });
      } else {
        badge.style.display = "none";
        banner.style.display = "block";
        document.getElementById("summary").textContent = t("common.waitingMessage");
      }
      renderBoard(cards);
      renderDashboard(data);
      renderInterview(data);
      renderDocs(data?.docs);
      renderForma();
      renderGraphs();
      renderEconomyTab(data);
      renderGoals(data);
      renderProduction(data);
      renderTemplate(data);
      if (openCode) renderModal(false);
    }

    function handlePayload(sc) {
      if (!sc || typeof sc !== "object") return;
      if (sc.kind === "interview") {
        textCache.interview = sc.files || [];
        textRequested.interview = false;
        if (lastData && sc.catalog) lastData.interviewCatalog = sc.catalog;
        renderInterview(lastData);
        return;
      }
      if (sc.kind === "interview_page") {
        const page = sc.page || sc.rel || "";
        if (page) {
          textRequested.interviewPages.delete(page);
          textCache.interviewPages.set(page, sc);
        }
        renderInterview(lastData);
        return;
      }
      if (sc.kind === "interview_cover") {
        const cover = sc.cover || "";
        if (cover) {
          textRequested.interviewCovers.delete(cover);
          textCache.interviewCovers.set(cover, sc);
        }
        renderInterview(lastData);
        return;
      }
      if (sc.kind === "docs") {
        textCache.docs = sc.books || sc.files || null;
        textRequested.docs = false;
        if (lastData && sc.books) lastData.docs = { books: sc.books };
        renderDocs(lastData?.docs);
        return;
      }
      if (sc.kind === "docs_page") {
        const key = `${sc.book || "project"}|${sc.lang || ""}|${sc.page || ""}`;
        textRequested.docPages.delete(key);
        textCache.docPages.set(key, sc);
        renderDocs(lastData?.docs);
        return;
      }
      if (sc.kind === "docs_search") {
        const key = `${sc.book || "project"}|${sc.lang || ""}|${String(sc.q || "").trim().toLowerCase()}`;
        textRequested.docSearch.delete(key);
        textCache.docSearch.set(key, sc.results || []);
        renderDocs(lastData?.docs);
        return;
      }
      if (sc.kind === "forma") {
        textCache.forma = sc.forma || null;
        textRequested.forma = false;
        renderForma();
        renderDashboard(lastData);
        return;
      }
      if (sc.kind === "forma_engine") {
        const d = sc.detail;
        if (d && d.engine) {
          textCache.formaEngines.set(d.engine, d);
          textRequested.formaEngines.delete(d.engine);
        }
        renderForma();
        return;
      }
      if (sc.kind === "forma_law") {
        textCache.formaLaw = sc.law || null;
        textRequested.formaLaw = false;
        renderForma();
        return;
      }
      if (sc.kind === "graphs") {
        textCache.graphs = sc.graphs || [];
        textCache.graphify = sc.graphify || null;
        textRequested.graphs = false;
        renderGraphs();
        renderDashboard(lastData);
        return;
      }
      if (sc.kind === "graph_data") {
        const g = sc.graph || {};
        if (g.name) {
          textRequested.graphData.delete(g.name);
          textCache.graphData.set(g.name, g);
        }
        renderGraphs();
        return;
      }
      if (sc.kind === "goals") {
        textCache.goals = sc.files || sc.goals || [];
        textRequested.goals = false;
        renderGoals(lastData);
        return;
      }
      if (sc.kind === "goal_page") {
        const keys = [sc.code, sc.label].filter(Boolean);
        for (const k of keys) {
          textRequested.goalPages.delete(k);
          textCache.goalPages.set(k, sc);
        }
        renderGoals(lastData);
        return;
      }
      if (sc.kind === "production") {
        textCache.production = sc.production || null;
        textRequested.production = false;
        textCache.productionDetail.clear();
        textRequested.productionDetail.clear();
        renderProduction(lastData);
        renderDashboard(lastData);
        return;
      }
      if (sc.kind === "production_card") {
        const d = sc.detail;
        if (d && d.code) {
          textCache.productionDetail.set(d.code, d);
          textRequested.productionDetail.delete(d.code);
          // Merge the trace into the list copy so passport/track render it.
          const prod = textCache.production;
          if (prod && Array.isArray(prod.stream)) {
            const idx = prod.stream.findIndex((c) => c.code === d.code);
            if (idx >= 0) prod.stream[idx] = { ...prod.stream[idx], ...d };
            else prod.stream.push(d);
            if (prod.cardsByCode) prod.cardsByCode[d.code] = prod.stream[idx >= 0 ? idx : prod.stream.length - 1];
          }
        }
        renderProduction(lastData);
        return;
      }
      if (sc.kind === "template") {
        textCache.template = sc.template || null;
        textRequested.template = false;
        renderTemplate(lastData);
        return;
      }
      if (Object.prototype.hasOwnProperty.call(sc, "detail")) {
        if (sc.detail) mergeDetail(sc.detail);
        return;
      }
      if (sc.unchanged) return;
      render(sc);
    }

    // ---- events ----
    // No ext-apps handshake: data arrives through same-origin fetch in core.js.

    document.getElementById("langSelect").addEventListener("change", (e) => setLang(e.target.value));

    document.getElementById("refreshBtn").addEventListener("click", () => {
      lastSignature = "";
      if (boundWorkspace) {
        postRpc("tools/call", { name: "open_kanban", arguments: { workspace: boundWorkspace } });
      } else {
        postRpc("tools/call", { name: "poll_sync", arguments: { since: openedAt } });
      }
    });

    document.getElementById("resetCacheBtn").addEventListener("click", () => {
      const btn = document.getElementById("resetCacheBtn");
      lastSignature = "";
      details.clear();
      for (const k of Object.keys(textCache)) {
        if (textCache[k] instanceof Map) textCache[k].clear();
        else textCache[k] = null;
      }
      for (const k of Object.keys(textRequested)) {
        if (textRequested[k] instanceof Set) textRequested[k].clear();
        else textRequested[k] = false;
      }
      interviewState = { category: "all", status: "all", q: "", activePage: null };
      goalsState = { filter: "all", q: "", expanded: {}, modalGoal: null, modalTab: "passport" };
      if (activeTab === "interview" && lastData) renderInterview(lastData);
      if (activeTab === "goals" && lastData) renderGoals(lastData);
      if (boundWorkspace) {
        postRpc("tools/call", { name: "poll_sync", arguments: { workspace: boundWorkspace, force: true } });
        if (activeTab && Object.prototype.hasOwnProperty.call(textCache, activeTab)) {
          if (!(activeTab === "goals" && lastData?.goalsTree) && !(activeTab === "interview" && lastData?.interviewCatalog)) {
            textRequested[activeTab] = true;
            postRpc("tools/call", { name: "read_text", arguments: { workspace: boundWorkspace, kind: activeTab } });
          }
        }
      } else {
        postRpc("tools/call", { name: "poll_sync", arguments: { since: 0, force: true } });
      }
      if (btn) {
        btn.textContent = t("common.cacheCleared");
        setTimeout(() => { btn.textContent = t("common.resetCache"); }, 1400);
      }
    });

    document.getElementById("board").addEventListener("scroll", () => {
      if (activeTab === "kanban") boardScrollLeft = document.getElementById("board").scrollLeft;
    });

    { const kb = document.getElementById("kbar"); if (kb) kb.addEventListener("click", (e) => {
      const kb = e.target.closest("[data-kb]");
      if (kb) {
        K.kbView = kb.dataset.kb;
        saveK();
        if (K.kbView === "goals") { setTab("goals"); } else { renderBoard(lastData?.cards || []); }
        return;
      }
      const gp = e.target.closest("[data-kgpill]");
      if (gp) { K.goal = gp.dataset.kgpill || ""; saveK(); renderBoard(lastData?.cards || []); return; }
      const grp = e.target.closest("[data-kgroup]");
      if (grp) { K.group = grp.dataset.kgroup; saveK(); renderBoard(lastData?.cards || []); return; }
      const st = e.target.closest("[data-kstate]");
      if (st) { K.state = st.dataset.kstate; saveK(); renderBoard(lastData?.cards || []); return; }
      const chip = e.target.closest("[data-kchip]");
      if (chip) { K[chip.dataset.kchip] = chip.dataset.v || ""; saveK(); renderBoard(lastData?.cards || []); return; }
    }); }
    document.getElementById("board").addEventListener("click", (e) => {
      const more = e.target.closest(".more");
      if (more) {
        K.doneExpanded = true;
        renderBoard(lastData?.cards || []);
        return;
      }
      const card = e.target.closest(".card");
      if (!card || !card.dataset.code) return;
      const code = card.dataset.code;
      if (e.target.closest(".dep")) { openCardView(code, { kind: "deps", code }); return; }
      if (e.target.closest(".kitp")) { openCardView(code, { kind: "kit", code }); return; }
      if (e.target.closest(".spendp")) { openCardView(code, { kind: "spend", code }); return; }
      if (e.target.closest(".routet")) { openCardView(code, { kind: "route", code }); return; }
      if (e.target.closest(".goalt")) {
        const cur = (lastData?.cards || []).find((x) => x.code === code);
        openCardView(code, { kind: "goal", goal: cur?.goal || "" });
        return;
      }
      if (e.target.closest(".epict")) {
        const cur = (lastData?.cards || []).find((x) => x.code === code);
        openCardView(code, { kind: "epic", epic: cur?.epic || "" });
        return;
      }
      openCard(code);
    });

    { const mb = document.getElementById("modalBody"); if (mb) mb.addEventListener("click", (e) => {
      const op = e.target.closest("[data-open], .gnode");
      if (op) {
        e.preventDefault();
        const code = op.dataset.open || op.dataset.code;
        if (code) openCard(code);
        return;
      }
      const dep = e.target.closest(".dep");
      if (dep) { e.preventDefault(); openCardView(openCode, { kind: "deps", code: openCode }); return; }
      const kitp = e.target.closest(".kitp");
      if (kitp) { e.preventDefault(); openCardView(openCode, { kind: "kit", code: openCode }); return; }
      const spendp = e.target.closest(".spendp");
      if (spendp) { e.preventDefault(); openCardView(openCode, { kind: "spend", code: openCode }); return; }
      const rt = e.target.closest("[data-route-link]");
      if (rt) { e.preventDefault(); openCardView(openCode, { kind: "route", code: openCode }); return; }
      const gl = e.target.closest("[data-goal-link]");
      if (gl) { e.preventDefault(); openCardView(openCode, { kind: "goal", goal: gl.dataset.goalLink || "" }); return; }
      const ep = e.target.closest("[data-epic-link]");
      if (ep) { e.preventDefault(); openCardView(openCode, { kind: "epic", epic: ep.dataset.epicLink || "" }); return; }
    }); }
    { const kqEl = document.getElementById("kq"); if (kqEl && K.q && !kqEl.value) kqEl.value = K.q; }
    // __kqInitDone
    document.getElementById("kq").addEventListener("input", (e) => {
      K.q = e.target.value;
      saveK();
      renderBoard(lastData?.cards || []);
    });
    document.getElementById("kq").addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      const v = e.target.value.trim().toLowerCase();
      const n = v.match(/^(?:card-)?(\d{1,3})$/);
      const cards = lastData?.cards || [];
      const hit = n ? cards.find((c) => c.code === "card-" + n[1].padStart(3, "0"))
        : cards.find((c) => (c.code + " " + c.title).toLowerCase().includes(v));
      if (hit) openCard(hit.code);
    });
    document.getElementById("kEpic").addEventListener("change", (e) => {
      K.epic = e.target.value;
      renderBoard(lastData?.cards || []);
    });
    document.getElementById("kAssignee").addEventListener("change", (e) => {
      K.assignee = e.target.value;
      renderBoard(lastData?.cards || []);
    });
    document.getElementById("kPriority").addEventListener("change", (e) => {
      K.priority = e.target.value;
      renderBoard(lastData?.cards || []);
    });
    document.getElementById("kReset").addEventListener("click", () => {
      K.q = ""; K.epic = ""; K.assignee = ""; K.priority = ""; K.goal = ""; K.route = ""; K.rdy = ""; K.group = "status"; K.state = "all"; K.doneExpanded = false;
      saveK();
      document.getElementById("kq").value = "";
      document.getElementById("kEpic").value = "";
      document.getElementById("kAssignee").value = "";
      document.getElementById("kPriority").value = "";
      renderBoard(lastData?.cards || []);
    });

    document.getElementById("view-dashboard").addEventListener("click", (e) => {
      const humanBtn = e.target.closest("[data-dash-human]");
      if (humanBtn) {
        const ac = document.getElementById("dashActionCenter");
        if (ac) {
          ac.scrollIntoView({ behavior: "smooth", block: "nearest" });
          ac.classList.remove("ac-flash");
          void ac.offsetWidth;
          ac.classList.add("ac-flash");
        }
        return;
      }
      const nodeBtn = e.target.closest("[data-dash-node]");
      if (nodeBtn) {
        const node = nodeBtn.dataset.dashNode || "";
        K.assignee = node;
        const assigneeSel = document.getElementById("kAssignee");
        if (assigneeSel) assigneeSel.value = node;
        renderBoard(lastData?.cards || []);
        setTab("kanban");
        return;
      }
      const dashEpicBtn = e.target.closest("[data-dash-epic]");
      if (dashEpicBtn) {
        const epic = dashEpicBtn.dataset.dashEpic || "";
        K.epic = epic;
        const epicSel = document.getElementById("kEpic");
        if (epicSel) epicSel.value = epic;
        renderBoard(lastData?.cards || []);
        setTab("kanban");
        return;
      }
      const dashTabBtn = e.target.closest("[data-dash-tab]");
      if (dashTabBtn) {
        const tab = dashTabBtn.dataset.dashTab || "";
        if (tab) setTab(tab);
        return;
      }
      const ebar = e.target.closest("[data-epic]");
      if (ebar) {
        D.epic = D.epic === ebar.dataset.epic ? "" : ebar.dataset.epic;
        renderDashboard(lastData);
        renderProductionExtras(lastData);
        return;
      }
      const row = e.target.closest("[data-code]");
      if (row) openCard(row.dataset.code);
    });

    document.getElementById("view-forma").addEventListener("change", (e) => {
      const sel = e.target.closest("[data-lang-select]");
      if (sel) setLang(sel.value);
    });

    document.getElementById("view-forma").addEventListener("click", (e) => {
      const roleEl = e.target.closest("[data-role-idx]");
      if (roleEl) { openRoleResume(Number(roleEl.dataset.roleIdx)); return; }
      const presetDetail = e.target.closest("[data-forma-preset-detail]");
      if (presetDetail) { openPresetDetail(presetDetail.dataset.formaPresetDetail); return; }
      const sub = e.target.closest("[data-forma-sub]");
      if (sub) { formaSub = sub.dataset.formaSub; renderForma(); return; }
      const lawf = e.target.closest("[data-forma-law]");
      if (lawf) { formaLawFilter = lawf.dataset.formaLaw; renderForma(); return; }
      const har = e.target.closest("[data-forma-harness]");
      if (har) { formaHarnessFilter = har.dataset.formaHarness; renderForma(); return; }
      const peng = e.target.closest("[data-forma-preset-engine]");
      if (peng) { formaMatrixEngineSel = peng.dataset.formaPresetEngine; formaPresetSel = ""; renderForma(); return; }
      const pv = e.target.closest("[data-forma-preset]");
      if (pv) { formaPresetSel = pv.dataset.formaPreset; renderForma(); return; }
      const chip = e.target.closest("[data-forma-engine]");
      if (chip) { formaEngineSel = chip.dataset.formaEngine; ensureFormaEngine(formaEngineSel); renderForma(); }
    });

    const goalsViewEl = document.getElementById("view-goals");
    goalsViewEl.addEventListener("click", (e) => {
      const legacyCard = e.target.closest("[data-goal]");
      if (legacyCard) { selectedGoal = legacyCard.dataset.goal; renderGoals(lastData); return; }
      const closeBtn = e.target.closest("[data-goal-modal-close]");
      if (closeBtn) { goalsState.modalGoal = null; renderGoals(lastData); return; }
      if (e.target && e.target.dataset && e.target.dataset.goalModalBackdrop !== undefined) {
        goalsState.modalGoal = null;
        renderGoals(lastData);
        return;
      }
      const mtab = e.target.closest("[data-goal-mtab]");
      if (mtab) {
        const nextTab = mtab.dataset.goalMtab;
        if (nextTab && goalsState.modalTab !== nextTab) {
          goalsState.modalTab = nextTab;
          renderGoals(lastData);
        }
        return;
      }
      const taskRow = e.target.closest("[data-code]");
      if (taskRow && taskRow.dataset.code) { openCard(taskRow.dataset.code); return; }
      const expBtn = e.target.closest("[data-goal-expand]");
      if (expBtn) {
        const code = expBtn.dataset.goalExpand;
        if (code) {
          goalsState.expanded[code] = !goalsState.expanded[code];
          renderGoals(lastData);
        }
        return;
      }
      const openBtn = e.target.closest("[data-goal-open]");
      if (openBtn) {
        const code = openBtn.dataset.goalOpen;
        if (code) {
          goalsState.modalGoal = code;
          goalsState.modalTab = "passport";
          selectedGoal = code;
          renderGoals(lastData);
        }
        return;
      }
      const fltBtn = e.target.closest("[data-goal-filter]");
      if (fltBtn) {
        const next = fltBtn.dataset.goalFilter || "all";
        if (goalsState.filter !== next) {
          goalsState.filter = next;
          renderGoals(lastData);
        }
      }
    });
    goalsViewEl.addEventListener("input", (e) => {
      if (e.target && ((e.target.dataset && e.target.dataset.goalSearch !== undefined) || (e.target.classList && e.target.classList.contains("gl-search")))) {
        goalsState.q = e.target.value;
        renderGoals(lastData);
      }
    });

    document.getElementById("view-template").addEventListener("click", (e) => {
      const docBtn = e.target.closest("[data-tpl-doc]");
      if (docBtn) {
        docsState.book = "project";
        docsState.page = docBtn.dataset.tplDoc;
        setTab("docs");
        return;
      }
      const goalBtn = e.target.closest("[data-tpl-goal]");
      if (goalBtn) {
        selectedGoal = goalBtn.dataset.tplGoal;
        goalsState.modalGoal = goalBtn.dataset.tplGoal;
        goalsState.modalTab = "passport";
        setTab("goals");
      }
    });

    // #prodFlowHost events are bound by FormaProductionView.bindProductionView
    const prodExtrasEl = document.getElementById("prodExtrasHost");
    if (prodExtrasEl) {
      prodExtrasEl.addEventListener("input", (e) => {
        if (e.target && e.target.id === "pq") {
          D.q = e.target.value;
          const tbl = document.getElementById("prodTable");
          if (tbl && lastData) {
            const tblScroll = tbl.scrollTop;
            tbl.innerHTML = dashTableHtml(lastData.cards || []);
            tbl.scrollTop = tblScroll;
          }
        }
      });
      prodExtrasEl.addEventListener("click", (e) => {
        const chip = e.target.closest("[data-status]");
        if (chip) {
          D.status = chip.dataset.status || "";
          renderProductionExtras(lastData);
          return;
        }
        const epicClear = e.target.closest("[data-epic-clear]");
        if (epicClear) {
          D.epic = "";
          renderProductionExtras(lastData);
          renderDashboard(lastData);
          return;
        }
        const row = e.target.closest("[data-code]");
        if (row) openCard(row.dataset.code);
      });
    }

    const graphsViewEl = document.getElementById("view-graphs");
    graphsViewEl.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-graph]");
      if (chip) { selectedGraph = chip.dataset.graph; renderGraphs(); return; }
      const nodeBtn = e.target.closest("[data-gr-node]");
      if (nodeBtn) { focusGraphNode(Number(nodeBtn.dataset.grNode)); return; }
      const typeBtn = e.target.closest("[data-gr-type]");
      if (typeBtn) {
        const tIdx = Number(typeBtn.dataset.grType);
        if (graphState.hiddenTypes.has(tIdx)) graphState.hiddenTypes.delete(tIdx);
        else graphState.hiddenTypes.add(tIdx);
        renderGraphs();
        return;
      }
      if (e.target.closest("[data-gr-all]")) { graphState.hiddenTypes.clear(); renderGraphs(); return; }
      if (e.target.closest("[data-gr-none]")) {
        const g = textCache.graphData.get(selectedGraph);
        if (g && g.types) g.types.forEach((_, i) => graphState.hiddenTypes.add(i));
        renderGraphs();
        return;
      }
      if (e.target.closest("[data-gr-stats]")) { graphState.showStats = !graphState.showStats; renderGraphs(); return; }
      const zoomBtn = e.target.closest("[data-gr-zoom]");
      if (zoomBtn || e.target.closest("[data-gr-fit]")) {
        const g = textCache.graphData.get(selectedGraph);
        if (!g) return;
        const layout = computeGraphLayout(g);
        const canvas = graphsViewEl.querySelector("canvas.gr-canvas");
        if (!canvas) return;
        if (zoomBtn) {
          const w = canvas.clientWidth || 640, h = canvas.clientHeight || 460;
          const factor = zoomBtn.dataset.grZoom === "in" ? 1.25 : 0.8;
          const oldK = graphState.transform.k;
          const nextK = Math.max(0.08, Math.min(12, oldK * factor));
          graphState.transform.x = (w / 2) - ((w / 2 - graphState.transform.x) / oldK) * nextK;
          graphState.transform.y = (h / 2) - ((h / 2 - graphState.transform.y) / oldK) * nextK;
          graphState.transform.k = nextK;
        } else {
          fitGraphView(canvas, g, layout);
        }
        drawGraphCanvas(canvas, g, layout);
      }
    });
    graphsViewEl.addEventListener("input", (e) => {
      if (e.target && e.target.classList && e.target.classList.contains("gr-search")) {
        graphState.q = e.target.value;
        const g = textCache.graphData.get(selectedGraph);
        if (!g) return;
        const wrap = graphsViewEl.querySelector(".gr-results-wrap");
        if (wrap) wrap.innerHTML = graphSearchResultsHtml(g, graphState.q);
        const canvas = graphsViewEl.querySelector("canvas.gr-canvas");
        if (canvas) drawGraphCanvas(canvas, g, computeGraphLayout(g));
      }
    });

    document.getElementById("view-economy").addEventListener("click", (e) => {
      const tabBtn = e.target.closest("[data-eco-tab]");
      if (tabBtn) {
        const next = tabBtn.dataset.ecoTab;
        if (next && ecoState.breakdown !== next) {
          ecoState.breakdown = next;
          renderEconomyTab(lastData);
        }
        return;
      }
      const modBtn = e.target.closest("[data-eco-models]");
      if (modBtn) {
        const next = modBtn.dataset.ecoModels;
        if (next && ecoState.modelFilter !== next) {
          ecoState.modelFilter = next;
          renderEconomyTab(lastData);
        }
        return;
      }
      const row = e.target.closest("[data-code]");
      if (row) openCard(row.dataset.code);
    });

    const ivViewEl = document.getElementById("view-interview");
    ivViewEl.addEventListener("click", (e) => {
      const backBtn = e.target.closest("[data-iv-back]");
      if (backBtn) {
        interviewState.activePage = null;
        renderInterview(lastData);
        return;
      }
      const catBtn = e.target.closest("[data-iv-cat]");
      if (catBtn) {
        interviewState.category = catBtn.dataset.ivCat || "all";
        interviewState.activePage = null;
        renderInterview(lastData);
        return;
      }
      const stBtn = e.target.closest("[data-iv-status]");
      if (stBtn) {
        interviewState.status = stBtn.dataset.ivStatus || "all";
        renderInterview(lastData);
        return;
      }
      const pageBtn = e.target.closest("[data-iv-page]");
      if (pageBtn) {
        interviewState.activePage = pageBtn.dataset.ivPage || null;
        renderInterview(lastData);
        return;
      }
      const anchorBtn = e.target.closest("[data-iv-anchor]");
      if (anchorBtn) {
        const slug = anchorBtn.dataset.ivAnchor;
        if (slug) {
          let target = null;
          if (typeof ivViewEl.querySelectorAll === "function") {
            for (const h of ivViewEl.querySelectorAll("h2[id], h3[id]")) {
              if (h.id === slug || (h.getAttribute && h.getAttribute("id") === slug)) { target = h; break; }
            }
          }
          if (!target && typeof document.getElementById === "function") {
            target = document.getElementById(slug);
          }
          if (target && typeof target.scrollIntoView === "function") {
            target.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }
      }
    });
    ivViewEl.addEventListener("input", (e) => {
      if (e.target && ((e.target.dataset && e.target.dataset.ivSearch !== undefined) || (e.target.classList && e.target.classList.contains("iv-search")))) {
        interviewState.q = e.target.value;
        renderInterview(lastData);
      }
    });

    const docsViewEl = document.getElementById("view-docs");
    docsViewEl.addEventListener("click", (e) => {
      const bookBtn = e.target.closest("[data-doc-book]");
      if (bookBtn) {
        docsState.book = bookBtn.dataset.docBook;
        docsState.page = "";
        docsState.q = "";
        renderDocs(lastData?.docs);
        return;
      }
      const langBtn = e.target.closest("[data-doc-lang]");
      if (langBtn) {
        docsState.lang = langBtn.dataset.docLang;
        renderDocs(lastData?.docs);
        return;
      }
      const pageBtn = e.target.closest("[data-doc-page]");
      if (pageBtn) {
        docsState.page = pageBtn.dataset.docPage;
        renderDocs(lastData?.docs);
      }
    });
    docsViewEl.addEventListener("toggle", (e) => {
      const det = e.target;
      if (det && det.dataset && det.dataset.docToc) docsState.open[det.dataset.docToc] = det.open;
    }, true);
    docsViewEl.addEventListener("input", (e) => {
      if (e.target && e.target.classList && e.target.classList.contains("doc-search")) {
        docsState.q = e.target.value;
        renderDocs(lastData?.docs);
      }
    });

    document.getElementById("modalClose").addEventListener("click", closeModal);
    document.getElementById("modalOverlay").addEventListener("click", (e) => {
      if (e.target === e.currentTarget) closeModal();
    });
    var formamindKeyTarget = document.getElementById("formamindApp");
    if (!formamindKeyTarget || !formamindKeyTarget.addEventListener) formamindKeyTarget = document;
    function formamindKeydown(e) {
      if (e.key !== "Escape") return;
      if (openCode || openRoleKey || openPresetKey) { closeModal(); return; }
      if (goalsState.modalGoal) {
        goalsState.modalGoal = null;
        renderGoals(lastData);
      }
    }
    formamindKeyTarget.addEventListener("keydown", formamindKeydown);

    setRootLang(currentLang);
    buildTabs();
    syncLangSelects();
    applyStaticTexts();
    setTab("dashboard");
    render({ cards: [], needsMessage: true });
    startRealtime();
    postRpc("tools/call", { name: "open_kanban", arguments: {} });

    function teardownFormaMind() {
      if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
      formamindStopRealtime();
      if (formamindKeyTarget && formamindKeyTarget.removeEventListener) {
        formamindKeyTarget.removeEventListener("keydown", formamindKeydown);
      }
    }
    if (typeof window !== "undefined") window.__formamindTeardown = teardownFormaMind;


      var __formamindOwnTeardown = (typeof teardownFormaMind === 'function') ? teardownFormaMind : null;
      return function () {
        if (__formamindOwnTeardown) {
          try { __formamindOwnTeardown(); } catch (e0) {}
        }
        try { root.innerHTML = ''; } catch (e1) {}
      };
    }

    function FormaMindPanel() {
      var ref = __formamindReact.useRef(null);
      __formamindReact.useEffect(function () {
        var root = ref.current;
        if (!root) return undefined;
        var stop = mountFormaMind(root);
        return function () { if (typeof stop === 'function') stop(); };
      }, []);
      return __formamindReact.createElement('div', {
        className: 'formamind-app formamind-slot-root',
        id: 'formamindApp',
        ref: ref
      });
    }

    return {
      inject: ['slots'],
      apply: function (ctx) {
        var tabsSeat = ctx.inject(['sidebarRightTabs'], function (injected) {
          var tabs = injected.get('sidebarRightTabs');
          if (!tabs || typeof tabs.register !== 'function') return undefined;
          return tabs.register({
            id: 'formamind',
            kind: 'formamind',
            priority: 'extension',
            keepMounted: true,
            title: function () { return 'FormaMind'; },
            guide: [{
              id: 'formamind',
              order: 90,
              title: function () { return 'FormaMind'; },
              description: function () { return 'FormaMind dashboard: board, graphs, economy and protocol docs.'; }
            }]
          });
        });
        ctx.effect(function () {
          return function () { tabsSeat.dispose(); };
        }, 'forma-mind: right tab');
        ctx.effect(function () {
          return ctx.slots.inject('sidebar.right.pane.tab', function () {
            return ctx.slots.register({ name: 'sidebar.right.pane.tab', key: 'formamind' }, FormaMindPanel);
          });
        }, 'forma-mind: right pane body');
      }
    };
  }
});
