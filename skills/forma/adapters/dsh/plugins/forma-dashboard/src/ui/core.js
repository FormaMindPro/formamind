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
      "common.refresh": "Refresh", "common.resetCache": "Reset cache", "common.cacheCleared": "Cleared ✓", "common.reset": "Reset", "common.close": "✕ Close", "common.loading": "Loading...",
      "common.waitingMessage": "Waiting for a message...",
      "common.banner": "Type a message in the session chat to show the board of the current project",
      "common.noBoard": "No board (.devtool/features)", "common.cardsSummary": "Cards: {total} · done: {done} · {pct}%",
      "common.language": "Language",
      "dashboard.cards": "Cards", "dashboard.search": "Search by code, title…",
      "kanban.search": "Search: number (107), code, title…",
      "status.backlog": "Backlog", "status.todo": "To work", "status.in-progress": "Working",
      "status.review": "Review", "status.done": "Done",
      "settings.title": "Project", "settings.epics": "Epics", "settings.waiting": "Settings — waiting for project data…",
      "pairs.title": "Five pairs · AGENTS.md §1", "pairs.node": "Node", "pairs.judges": "Judges one cycle",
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
      "docs.search": "Search in book…", "docs.notFound": "Nothing found",
      "docs.noData": "Documentation not found", "docs.emptyToc": "Select a section from the table of contents",
      "docs.unlisted": "Not in table of contents ({n})", "docs.loadingPage": "Loading page…", "docs.buildError": "Error: {err}",
      "graphs.tab.goals": "Goals", "graphs.tab.arsenal": "Arsenal", "graphs.tab.structure": "Structure", "graphs.tab.resources": "Resources",
      "graphs.tab.board": "Board", "graphs.tab.manual": "Manual", "graphs.tab.project": "Project", "graphs.tab.central": "Central",
      "graphs.search": "Search nodes…", "graphs.fit": "Fit", "graphs.stats": "Summary",
      "graphs.nodeInfo": "Node Info", "graphs.pickHint": "Click a node to inspect it",
      "graphs.type": "Type", "graphs.source": "Source", "graphs.degree": "Degree", "graphs.neighbors": "Neighbors",
      "graphs.groups": "Node types", "graphs.showAll": "Show all", "graphs.hideAll": "Hide all",
      "graphs.loadingData": "Loading interactive graph…", "graphs.nodes": "nodes", "graphs.edges": "edges", "graphs.built": "built",
      "graphs.empty": "Graphs are not built (.forma/living/graphs)", "graphs.truncated": "Showing top {n} of {total} edges",
      "interview.empty": "Interview materials not found"
    };
    const FALLBACK_RU = {
      "tab.economy": "\u042d\u043a\u043e\u043d\u043e\u043c\u0438\u043a\u0430", "tab.interview": "\u0418\u043d\u0442\u0435\u0440\u0432\u044c\u044e", "tab.graphs": "\u0413\u0440\u0430\u0444\u044b", "tab.goals": "\u0426\u0435\u043b\u0438",
      "tab.dashboard": "\u0414\u0430\u0448\u0431\u043e\u0440\u0434", "tab.forma": "\u0424\u043e\u0440\u043c\u0430", "tab.kanban": "\u041a\u0430\u043d\u0431\u0430\u043d", "tab.docs": "\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f",
      "tab.production": "\u041f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u043e", "tab.template": "\u041f\u0440\u043e\u0435\u043a\u0442",
      "forma.sub.main": "\u041c\u043e\u0434\u0435\u043b\u0438", "forma.sub.nodes": "\u0423\u0437\u043b\u044b", "forma.sub.roles": "\u0420\u043e\u043b\u0438", "forma.sub.routes": "\u041c\u0430\u0440\u0448\u0440\u0443\u0442\u044b",
      "forma.sub.laws": "\u0417\u0430\u043a\u043e\u043d\u044b", "forma.sub.skills": "\u0421\u043a\u0438\u043b\u043b\u044b", "forma.sub.mcp": "MCP \u041a\u043e\u043d\u043d\u0435\u043a\u0442\u043e\u0440\u044b", "forma.sub.settings": "\u041d\u0430\u0441\u0442\u0440\u043e\u0439\u043a\u0438",
      "common.refresh": "\u041e\u0431\u043d\u043e\u0432\u0438\u0442\u044c", "common.resetCache": "\u0421\u0431\u0440\u043e\u0441\u0438\u0442\u044c \u043a\u044d\u0448", "common.cacheCleared": "\u0421\u0431\u0440\u043e\u0448\u0435\u043d\u043e ✓", "common.reset": "\u0421\u0431\u0440\u043e\u0441", "common.close": "✕ \u0417\u0430\u043a\u0440\u044b\u0442\u044c", "common.loading": "\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430...",
      "common.waitingMessage": "\u041e\u0436\u0438\u0434\u0430\u043d\u0438\u0435 \u0441\u043e\u043e\u0431\u0449\u0435\u043d\u0438\u044f...",
      "common.banner": "\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u0441\u043e\u043e\u0431\u0449\u0435\u043d\u0438\u0435 \u0432 \u0447\u0430\u0442\u0435 \u0441\u0435\u0441\u0441\u0438\u0438, \u0447\u0442\u043e\u0431\u044b \u043e\u0442\u043e\u0431\u0440\u0430\u0437\u0438\u0442\u044c \u0434\u043e\u0441\u043a\u0443 \u0442\u0435\u043a\u0443\u0449\u0435\u0433\u043e \u043f\u0440\u043e\u0435\u043a\u0442\u0430",
      "common.noBoard": "\u041d\u0435\u0442 \u0434\u043e\u0441\u043a\u0438 (.devtool/features)", "common.cardsSummary": "\u041a\u0430\u0440\u0442\u043e\u0447\u0435\u043a: {total} · \u0433\u043e\u0442\u043e\u0432\u043e: {done} · {pct}%",
      "common.language": "\u042f\u0437\u044b\u043a",
      "dashboard.cards": "\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0438", "dashboard.search": "\u041f\u043e\u0438\u0441\u043a \u043f\u043e \u043a\u043e\u0434\u0443, \u0437\u0430\u0433\u043e\u043b\u043e\u0432\u043a\u0443…",
      "kanban.search": "\u041f\u043e\u0438\u0441\u043a: \u043d\u043e\u043c\u0435\u0440 (107), \u043a\u043e\u0434, \u0437\u0430\u0433\u043e\u043b\u043e\u0432\u043e\u043a…",
      "status.backlog": "\u0411\u044d\u043a\u043b\u043e\u0433", "status.todo": "\u041a \u0440\u0430\u0431\u043e\u0442\u0435", "status.in-progress": "\u0412 \u0440\u0430\u0431\u043e\u0442\u0435",
      "status.review": "\u041f\u0440\u043e\u0432\u0435\u0440\u043a\u0430", "status.done": "\u0413\u043e\u0442\u043e\u0432\u043e",
      "settings.title": "\u041f\u0440\u043e\u0435\u043a\u0442", "settings.epics": "\u042d\u043f\u0438\u043a\u0438", "settings.waiting": "\u041d\u0430\u0441\u0442\u0440\u043e\u0439\u043a\u0438 — \u043e\u0436\u0438\u0434\u0430\u043d\u0438\u0435 \u0434\u0430\u043d\u043d\u044b\u0445 \u043f\u0440\u043e\u0435\u043a\u0442\u0430…",
      "pairs.title": "\u041f\u044f\u0442\u044c \u043f\u0430\u0440 · AGENTS.md §1", "pairs.node": "\u0423\u0437\u0435\u043b", "pairs.judges": "\u0421\u0443\u0434\u0438\u0442 (\u043f\u0440\u0438\u0432\u043b\u0435\u043a\u0430\u0435\u0442)",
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
      "docs.search": "\u0418\u0441\u043a\u0430\u0442\u044c \u0432 \u043a\u043d\u0438\u0433\u0435…", "docs.notFound": "\u041d\u0438\u0447\u0435\u0433\u043e \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u043e",
      "docs.noData": "\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u0430", "docs.emptyToc": "\u0412\u044b\u0431\u0435\u0440\u0438\u0442\u0435 \u0440\u0430\u0437\u0434\u0435\u043b \u0432 \u043e\u0433\u043b\u0430\u0432\u043b\u0435\u043d\u0438\u0438",
      "docs.unlisted": "\u041d\u0435 \u0432\u043a\u043b\u044e\u0447\u0435\u043d\u044b \u0432 \u0441\u043e\u0434\u0435\u0440\u0436\u0430\u043d\u0438\u0435 ({n})", "docs.loadingPage": "\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430 \u0441\u0442\u0440\u0430\u043d\u0438\u0446\u044b…", "docs.buildError": "\u041e\u0448\u0438\u0431\u043a\u0430: {err}",
      "graphs.tab.goals": "\u0426\u0435\u043b\u0438", "graphs.tab.arsenal": "\u0410\u0440\u0441\u0435\u043d\u0430\u043b", "graphs.tab.structure": "\u0421\u0442\u0440\u0443\u043a\u0442\u0443\u0440\u0430", "graphs.tab.resources": "\u0420\u0435\u0441\u0443\u0440\u0441\u044b",
      "graphs.tab.board": "\u0414\u043e\u0441\u043a\u0430", "graphs.tab.manual": "\u041c\u0430\u043d\u0443\u0430\u043b", "graphs.tab.project": "\u041f\u0440\u043e\u0435\u043a\u0442", "graphs.tab.central": "\u0426\u0435\u043d\u0442\u0440",
      "graphs.search": "\u041f\u043e\u0438\u0441\u043a \u0432\u0435\u0440\u0448\u0438\u043d…", "graphs.fit": "\u0423\u043c\u0435\u0441\u0442\u0438\u0442\u044c", "graphs.stats": "\u0421\u0432\u043e\u0434\u043a\u0430",
      "graphs.nodeInfo": "\u0421\u0432\u043e\u0439\u0441\u0442\u0432\u0430 \u0432\u0435\u0440\u0448\u0438\u043d\u044b", "graphs.pickHint": "\u041d\u0430\u0436\u043c\u0438\u0442\u0435 \u043d\u0430 \u0432\u0435\u0440\u0448\u0438\u043d\u0443 \u0434\u043b\u044f \u043f\u0440\u043e\u0441\u043c\u043e\u0442\u0440\u0430 \u0441\u0432\u044f\u0437\u0435\u0439",
      "graphs.type": "\u0422\u0438\u043f", "graphs.source": "\u0418\u0441\u0442\u043e\u0447\u043d\u0438\u043a", "graphs.degree": "\u0421\u0432\u044f\u0437\u0435\u0439", "graphs.neighbors": "\u0421\u043e\u0441\u0435\u0434\u0438",
      "graphs.groups": "\u0422\u0438\u043f\u044b \u0432\u0435\u0440\u0448\u0438\u043d", "graphs.showAll": "\u0412\u0441\u0435", "graphs.hideAll": "\u0421\u043a\u0440\u044b\u0442\u044c",
      "graphs.loadingData": "\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430 \u0438\u043d\u0442\u0435\u0440\u0430\u043a\u0442\u0438\u0432\u043d\u043e\u0433\u043e \u0433\u0440\u0430\u0444\u0430…", "graphs.nodes": "\u0432\u0435\u0440\u0448\u0438\u043d", "graphs.edges": "\u0440\u0451\u0431\u0435\u0440", "graphs.built": "\u043f\u043e\u0441\u0442\u0440\u043e\u0435\u043d",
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
      if (!s) return "—";
      if (s >= 3600) return Math.floor(s / 3600) + " \u0447 " + Math.round((s % 3600) / 60) + " \u043c\u0438\u043d";
      return Math.max(1, Math.round(s / 60)) + " \u043c\u0438\u043d";
    };
    const dayOf = (iso) => (iso ? String(iso).slice(0, 10) : "");
    const ageDays = (iso) => {
      const t = Date.parse(String(iso || "").slice(0, 10));
      return Number.isFinite(t) ? Math.max(0, Math.round((Date.now() - t) / 86400000)) : null;
    };
    const routeLabel = (r) => (r ? r + (ROUTE_NAMES[r] ? " · " + ROUTE_NAMES[r] : "") : "");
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
      // Remaining read_text kinds share the /read route, which mirrors the
      // MCP read_text payloads. Forward only the params each kind reads;
      // formamindQueryString drops the empty ones.
      if (
        kind === "goals" || kind === "interview" || kind === "forma" ||
        kind === "forma_engine" || kind === "forma_law" || kind === "production" ||
        kind === "production_card" || kind === "template"
      ) {
        return "/formamind/api/read" + formamindQueryString([
          ["kind", kind],
          ["page", a.page],
          ["cover", a.cover],
          ["engine", a.engine],
          ["code", a.code],
          ["name", a.name],
        ]);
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
