    let prodState = { mode: "stream", filter: "all", goal: "", q: "", selectedCode: "", lifeCode: "" };
    // ---- main render ----
    function render(data) {
      if (data?.unchanged) return;
      if (data?.locales) { applyLocales(data); buildTabs(); }
      const wsChanged = data?.workspace && boundWorkspace && data.workspace !== boundWorkspace;
      const sigChanged = !wsChanged && data?.signature && lastSignature && data.signature !== lastSignature;
      if (sigChanged) {
        textCache.production = null;
        textRequested.production = false;
        textRequested.productionCards.clear();
        textCache.forma = null;
        textRequested.forma = false;
        textRequested.formaEngines.clear();
        textRequested.formaLaw = false;
      }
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
        textRequested.formaEngines.clear();
        textRequested.formaLaw = false;
        textRequested.graphs = false;
        textRequested.graphData.clear();
        textRequested.goals = false;
        textRequested.goalPages.clear();
        textRequested.production = false;
        textRequested.productionCards.clear();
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
      if (sc.kind === "forma_engine") {
        const eng = sc.engine || (sc.detail && sc.detail.engine) || "";
        if (eng) textRequested.formaEngines.delete(eng);
        if (sc.detail && textCache.forma && Array.isArray(textCache.forma.engines)) {
          const idx = textCache.forma.engines.findIndex((e) => e && (e.engine === sc.detail.engine || e.dir === sc.detail.dir));
          if (idx >= 0) textCache.forma.engines[idx] = { ...textCache.forma.engines[idx], ...sc.detail, detailLoaded: true };
          else textCache.forma.engines.push({ ...sc.detail, detailLoaded: true });
        }
        renderForma();
        return;
      }
      if (sc.kind === "forma_law") {
        textRequested.formaLaw = false;
        if (textCache.forma) {
          if (!textCache.forma.extra) textCache.forma.extra = {};
          textCache.forma.extra.law = sc.law || null;
        }
        renderForma();
        return;
      }
      if (sc.kind === "production") {
        textCache.production = sc.production || null;
        textRequested.production = false;
        renderProduction(lastData);
        renderDashboard(lastData);
        return;
      }
      if (sc.kind === "production_card") {
        const code = sc.code || (sc.card && sc.card.code) || "";
        if (code) textRequested.productionCards.delete(code);
        if (sc.card && textCache.production && Array.isArray(textCache.production.stream)) {
          const idx = textCache.production.stream.findIndex((c) => c && c.code === sc.card.code);
          if (idx >= 0) textCache.production.stream[idx] = { ...textCache.production.stream[idx], ...sc.card, detailLoaded: true };
          if (textCache.production.cardsByCode) {
            textCache.production.cardsByCode[sc.card.code] = idx >= 0 ? textCache.production.stream[idx] : sc.card;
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
    let initReqId = 0;
    let firstPayloadSeen = false;
    let handshakeWatchdog = null;
    function clearHandshakeWatchdog() {
      if (handshakeWatchdog) {
        clearTimeout(handshakeWatchdog);
        handshakeWatchdog = null;
      }
    }

    window.addEventListener("message", (event) => {
      const msg = event.data;
      if (!msg || msg.jsonrpc !== "2.0") return;
      // Echo host-initiated ui/initialize request if host sends one
      if (msg.method === "ui/initialize" && msg.id !== undefined) {
        window.parent.postMessage({
          jsonrpc: "2.0",
          id: msg.id,
          result: {
            appInfo: { name: "FormaMind", version: "@@PLUGIN_VERSION@@" },
            appCapabilities: {},
            protocolVersion: ["2026", "01", "26"].join("-")
          }
        }, "*");
        return;
      }
      // Track poll_sync in-flight and drop stale poll responses
      if (msg.id !== undefined && pollReqIds.has(msg.id)) {
        pollReqIds.delete(msg.id);
        if (msg.id === lastPollReqId) pollInFlight = false;
        if (msg.id < lastAppliedPollId) return;
        lastAppliedPollId = msg.id;
      }
      if ((msg.id === initReqId || msg.id === 1) && msg.result) {
        openedAt = Date.now();
        postNotification("ui/notifications/initialized", {});
        postRpc("tools/call", { name: "open_kanban", arguments: {} });
        startPolling();
      }
      const sc = msg.method === "ui/notifications/tool-result" ? msg.params?.structuredContent : msg.result?.structuredContent;
      if (sc) {
        if (sc.workspace && !sc.needsMessage) {
          firstPayloadSeen = true;
          clearHandshakeWatchdog();
        }
        handlePayload(sc);
      }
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
      const kbBtn = e.target.closest("[data-kb]");
      if (kbBtn) {
        K.kbView = kbBtn.dataset.kb;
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
      if (chip) { formaEngineSel = chip.dataset.formaEngine; renderForma(); }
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
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (openCode || openRoleKey || openPresetKey) { closeModal(); return; }
      if (prodState.lifeCode) {
        prodState.lifeCode = "";
        renderProduction(lastData);
        return;
      }
      if (goalsState.modalGoal) {
        goalsState.modalGoal = null;
        renderGoals(lastData);
      }
    });

    document.documentElement.lang = currentLang;
    buildTabs();
    syncLangSelects();
    applyStaticTexts();
    setTab("dashboard");
    render({ cards: [], needsMessage: true });
    initReqId = postRpc("ui/initialize", {
      appInfo: { name: "FormaMind", version: "@@PLUGIN_VERSION@@" },
      appCapabilities: {},
      protocolVersion: ["2026", "01", "26"].join("-")
    });
    handshakeWatchdog = setTimeout(() => {
      if (!firstPayloadSeen) {
        postRpc("tools/call", { name: "open_kanban", arguments: {} });
        startPolling();
      }
    }, 4000);
