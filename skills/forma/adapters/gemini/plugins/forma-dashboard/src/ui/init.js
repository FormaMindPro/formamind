    let prodState = { mode: "stream", filter: "all", goal: "", q: "", selectedCode: "" };
    // ---- main render ----
    function render(data) {
      if (data?.unchanged) return;
      if (data?.locales) { applyLocales(data); buildTabs(); }
      const wsChanged = data?.workspace && boundWorkspace && data.workspace !== boundWorkspace;
      if (wsChanged) {
        details.clear();
        textCache.interview = null;
        textCache.docs = null;
        textCache.docPages.clear();
        textCache.docSearch.clear();
        textCache.forma = null;
        textCache.graphs = null;
        textCache.graphify = null;
        textCache.graphData.clear();
        textCache.goals = null;
        textCache.production = null;
        textCache.template = null;
        textRequested.interview = false;
        textRequested.docs = false;
        textRequested.docPages.clear();
        textRequested.docSearch.clear();
        textRequested.forma = false;
        textRequested.graphs = false;
        textRequested.graphData.clear();
        textRequested.goals = false;
        textRequested.production = false;
        textRequested.template = false;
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
        prodState = { mode: "stream", filter: "all", goal: "", q: "", selectedCode: "" };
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
      renderInterview(data?.interview);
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
        renderInterview(lastData?.interview);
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
        return;
      }
      if (sc.kind === "graphs") {
        textCache.graphs = sc.graphs || [];
        textCache.graphify = sc.graphify || null;
        textRequested.graphs = false;
        renderGraphs();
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
      if (sc.kind === "production") {
        textCache.production = sc.production || null;
        textRequested.production = false;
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
    window.addEventListener("message", (event) => {
      const msg = event.data;
      if (!msg || msg.jsonrpc !== "2.0") return;
      if (msg.id === 1 && msg.result) {
        openedAt = Date.now();
        postNotification("ui/notifications/initialized", {});
        postRpc("tools/call", { name: "open_kanban", arguments: {} });
        startPolling();
      }
      const sc = msg.method === "ui/notifications/tool-result" ? msg.params?.structuredContent : msg.result?.structuredContent;
      if (sc) handlePayload(sc);
    });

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
      if (boundWorkspace) {
        postRpc("tools/call", { name: "poll_sync", arguments: { workspace: boundWorkspace, force: true } });
        if (activeTab && Object.prototype.hasOwnProperty.call(textCache, activeTab)) {
          textRequested[activeTab] = true;
          postRpc("tools/call", { name: "read_text", arguments: { workspace: boundWorkspace, kind: activeTab } });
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

    document.getElementById("board").addEventListener("click", (e) => {
      const more = e.target.closest(".more");
      if (more) {
        K.doneExpanded = true;
        renderBoard(lastData?.cards || []);
        return;
      }
      const card = e.target.closest(".card");
      if (card && card.dataset.code) openCard(card.dataset.code);
    });

    document.getElementById("kq").addEventListener("input", (e) => {
      K.q = e.target.value;
      renderBoard(lastData?.cards || []);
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
      K.q = ""; K.epic = ""; K.assignee = ""; K.priority = ""; K.doneExpanded = false;
      document.getElementById("kq").value = "";
      document.getElementById("kEpic").value = "";
      document.getElementById("kAssignee").value = "";
      document.getElementById("kPriority").value = "";
      renderBoard(lastData?.cards || []);
    });

    document.getElementById("dq").addEventListener("input", (e) => {
      D.q = e.target.value;
      renderDashboard(lastData);
    });

    document.getElementById("view-dashboard").addEventListener("click", (e) => {
      const chip = e.target.closest("[data-status]");
      if (chip) {
        D.status = chip.dataset.status || "";
        renderDashboard(lastData);
        return;
      }
      const epicClear = e.target.closest("[data-epic-clear]");
      if (epicClear) {
        D.epic = "";
        renderDashboard(lastData);
        return;
      }
      const ebar = e.target.closest("[data-epic]");
      if (ebar) {
        D.epic = D.epic === ebar.dataset.epic ? "" : ebar.dataset.epic;
        renderDashboard(lastData);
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
      if (chip) { formaEngineSel = chip.dataset.formaEngine; renderForma(); }
    });

    document.getElementById("view-goals").addEventListener("click", (e) => {
      const card = e.target.closest("[data-goal]");
      if (card) { selectedGoal = card.dataset.goal; renderGoals(lastData); }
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
        setTab("goals");
      }
    });

    // #view-production events are bound by FormaProductionView.bindProductionView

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
      const row = e.target.closest("[data-code]");
      if (row) openCard(row.dataset.code);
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
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && (openCode || openRoleKey || openPresetKey)) closeModal();
    });

    document.documentElement.lang = currentLang;
    buildTabs();
    syncLangSelects();
    applyStaticTexts();
    setTab("dashboard");
    render({ cards: [], needsMessage: true });
    postRpc("ui/initialize", {
      appInfo: { name: "FormaMind", version: "0.1.0" },
      appCapabilities: {},
      protocolVersion: ["2026", "01", "26"].join("-")
    });
