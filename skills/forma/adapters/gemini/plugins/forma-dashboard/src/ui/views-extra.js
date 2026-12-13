    // ---- economy tab (expanded view over the same stats the dashboard panel shows) ----
    function economyEpicTableHtml(stats) {
      const epics = (stats.epics || []).slice().sort((a, b) => (b.tokens || 0) - (a.tokens || 0));
      if (!epics.length) return `<div class="empty">\u041d\u0435\u0442 \u044d\u043f\u0438\u043a\u043e\u0432</div>`;
      return `<table class="dtable" style="min-width:560px"><thead><tr><th>\u042d\u043f\u0438\u043a</th><th class="n">\u041a\u0430\u0440\u0442\u043e\u0447\u0435\u043a</th><th class="n">\u0413\u043e\u0442\u043e\u0432\u043e</th><th class="n">\u041f\u043e\u043f\u044b\u0442\u043e\u043a</th><th class="n">\u0422\u043e\u043a\u0435\u043d\u044b</th><th class="n">Cache-read</th></tr></thead><tbody>${
        epics.map((e) => `<tr><td>${esc(e.epic || e.name || "")}</td><td class="n">${e.count || 0}</td><td class="n">${e.done != null ? e.done : ((e.byStatus || {}).done || 0)}</td><td class="n">${e.attempts || 0}</td><td class="n">${e.tokens ? fmt(e.tokens) : "—"}</td><td class="n">${e.cache ? fmt(e.cache) : "—"}</td></tr>`).join("")
      }</tbody></table>`;
    }
    function economyGoalTableHtml(stats) {
      const goals = (stats.goals || []).slice().sort((a, b) => (b.tokens || 0) - (a.tokens || 0));
      if (!goals.length) return `<div class="empty">\u041d\u0435\u0442 \u0446\u0435\u043b\u0435\u0439</div>`;
      return `<table class="dtable" style="min-width:560px"><thead><tr><th>\u0426\u0435\u043b\u044c</th><th class="n">\u041a\u0430\u0440\u0442\u043e\u0447\u0435\u043a</th><th class="n">\u0413\u043e\u0442\u043e\u0432\u043e</th><th class="n">\u041f\u043e\u043f\u044b\u0442\u043e\u043a</th><th class="n">\u0422\u043e\u043a\u0435\u043d\u044b</th></tr></thead><tbody>${
        goals.map((g) => `<tr><td><span class="code">${esc(g.label || g.code || "")}</span> — ${esc(g.title || "")}</td><td class="n">${g.cards || 0}</td><td class="n">${g.done || 0}</td><td class="n">${g.attempts || 0}</td><td class="n">${g.tokens ? fmt(g.tokens) : "—"}</td></tr>`).join("")
      }</tbody></table>`;
    }
    function economyTopCardsHtml(cards) {
      const top = (cards || []).filter((c) => c.spend && c.spend.tokens).sort((a, b) => b.spend.tokens - a.spend.tokens).slice(0, 15);
      if (!top.length) return `<div class="empty">\u041a\u0430\u0440\u0442\u043e\u0447\u0435\u043a \u0441 \u0437\u0430\u043f\u0438\u0441\u0430\u043d\u043d\u044b\u043c \u0440\u0430\u0441\u0445\u043e\u0434\u043e\u043c \u043d\u0435\u0442</div>`;
      return `<table class="dtable" style="min-width:560px"><thead><tr><th>\u041a\u043e\u0434</th><th>\u0417\u0430\u0433\u043e\u043b\u043e\u0432\u043e\u043a</th><th class="n">\u0422\u043e\u043a\u0435\u043d\u044b</th><th class="n">Cache</th><th class="n">\u0421\u0442\u0440\u043e\u043a</th></tr></thead><tbody>${
        top.map((c) => `<tr data-code="${esc(c.code)}"><td class="code">${esc(c.code)}</td><td title="${esc(c.title)}"><div class="clamp">${esc(c.title)}</div></td><td class="n">${fmt(c.spend.tokens)}</td><td class="n">${c.spend.cache ? fmt(c.spend.cache) : "—"}</td><td class="n">${c.spend.lines}</td></tr>`).join("")
      }</tbody></table>`;
    }
    function brokerPrice(v) { return v == null ? "unknown" : "$" + Number(v); }
    function brokerAvgSec(r) {
      if (r.avgSec == null) return "—";
      return r.avgSec < 60 ? Math.round(r.avgSec) + " \u0441" : fmtSec(r.avgSec);
    }
    function brokerTableHtml(data) {
      const rows = (data && data.broker && data.broker.rows) || (data && data.stats && data.stats.brokerRows) || [];
      if (!rows.length) return `<div class="empty">\u0420\u0435\u0435\u0441\u0442\u0440 \u043c\u043e\u0434\u0435\u043b\u0435\u0439 \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d (project/config/models.json) — \u0442\u0430\u0431\u043b\u0438\u0446\u0430 \u0411\u0440\u043e\u043a\u0435\u0440\u0430 \u043f\u0443\u0441\u0442\u0430</div>`;
      return `<table class="dtable" style="min-width:760px"><thead><tr><th>\u041c\u043e\u0434\u0435\u043b\u044c</th><th>\u041f\u0440\u043e\u0432\u0430\u0439\u0434\u0435\u0440 / \u0434\u0432\u0438\u0436\u043e\u043a</th><th>\u041b\u0438\u043c\u0438\u0442 \u043a\u043e\u043d\u0442\u0435\u043a\u0441\u0442\u0430</th><th class="n">\u0426\u0435\u043d\u0430 \u0432\u0445\u043e\u0434 / \u0432\u044b\u0445\u043e\u0434, $/1M</th><th>\u041b\u0438\u043c\u0438\u0442 \u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0438 (caps)</th><th class="n">\u041a\u0430\u0440\u0442\u043e\u0447\u0435\u043a</th><th class="n">\u041f\u043e\u043f\u044b\u0442\u043e\u043a</th><th class="n">\u0421\u0440\u0435\u0434\u043d\u0435\u0435 \u0432\u0440\u0435\u043c\u044f</th></tr></thead><tbody>${
        rows.map((r) => `<tr><td class="code" title="${esc(r.model)}">${esc(r.model)}</td><td>${esc(r.provider || "unknown")}${r.transport ? ` <span class="sub">(${esc(r.transport)})</span>` : ""}</td><td>${esc(r.contextLimit || "unknown")}</td><td class="n">${brokerPrice(r.priceIn)} / ${brokerPrice(r.priceOut)}</td><td title="${esc(r.caps || "unknown")}">${esc(r.caps || "unknown")}</td><td class="n">${fmt(r.cards || 0)}</td><td class="n">${fmt(r.attempts || 0)}</td><td class="n">${brokerAvgSec(r)}</td></tr>`).join("")
      }</tbody></table>`;
    }
    function brokerIndexHtml(data) {
      const idx = data && data.broker && data.broker.index;
      if (!idx) return `<div class="empty">\u0418\u043d\u0434\u0435\u043a\u0441 \u0441\u0440\u0435\u0434\u044b \u0411\u0440\u043e\u043a\u0435\u0440\u0430 \u0435\u0449\u0451 \u043d\u0435 \u0441\u043e\u0431\u0440\u0430\u043d (.forma/living/broker-index.json) — \u043e\u0431\u043d\u043e\u0432\u0438\u0442\u0441\u044f \u0430\u0432\u0442\u043e\u043c\u0430\u0442\u0438\u0447\u0435\u0441\u043a\u0438 \u0432 \u0444\u043e\u043d\u0435</div>`;
      const cliBadges = (idx.cli || []).map((c) => {
        const ver = String(c.version || "");
        const warn = /warning|could not connect|error/i.test(ver);
        return `<span class="chip" title="${esc(ver)} (${esc(c.layer || "")})">${esc(c.id)}: ${warn ? "offline" : esc(ver.split(/\s+/)[0] || "ok")}</span>`;
      }).join("");
      const keys = Object.entries((idx.env && idx.env.keys) || {});
      const keyBadges = keys.map(([k, ok]) => `<span class="chip" style="border-color:${ok ? "var(--low)" : "var(--border)"}">${esc(k)}: ${ok ? "ON" : "OFF"}</span>`).join("");
      const plans = Object.entries((idx.env && idx.env.declaredResources) || {}).map(([name, r]) =>
        `<span class="chip">${esc(name)}: ${r && r.active ? esc(r.plan || "active") : "absent"}</span>`
      ).join("");
      const endpoints = Object.entries((idx.env && idx.env.endpoints) || {}).map(([k, h]) =>
        `<span class="chip">${esc(k)} -> ${esc(h)}</span>`
      ).join("");
      const src = idx.sources || {};
      const srcLine = [
        src.opencode ? `OpenCode: ${fmt(src.opencode.count || 0)}` : "",
        src.openrouter ? `OpenRouter: ${fmt(src.openrouter.count || 0)}` : "",
        src.antigravity ? `Antigravity: ${fmt(src.antigravity.count || 0)}` : "",
        src.goCost && src.goCost.present ? `go-cost: ${fmt(src.goCost.models || 0)}` : "",
        `Free: ${fmt(idx.freeCount || 0)} (vision: ${fmt(idx.visionFreeCount || 0)})`
      ].filter(Boolean).join(" · ");
      const tierRows = Object.values(idx.tiers || {}).map((tr) => {
        const t2 = (tr.tier2_online || []).slice(0, 3).map((m) => `${esc(m.address)} (${m.free ? "free" : "$" + Number(m.priceIn1M || 0).toFixed(2)})`).join(", ") || "—";
        return `<tr><td class="code">${esc(tr.spectrum || "")}</td><td class="code">${esc(tr.tier1_preset || "—")}</td><td class="code">${t2}</td><td class="code">${esc(tr.tier3_local || "—")}</td></tr>`;
      }).join("");
      const ph = idx.presetHealth;
      const healthHtml = ph ? `<div class="sub" style="margin-top:6px">\u041f\u0440\u0435\u0441\u0435\u0442 (${esc(ph.engine || "")}/${esc(ph.preset || "")}): <b>${esc(ph.verdict || "unknown")}</b> · \u0437\u0430\u043c\u0435\u0447\u0430\u043d\u0438\u0439: ${fmt(ph.findingsCount || 0)}</div>` : "";
      const added = (idx.diff && idx.diff.addedFree) || [];
      const diffHtml = added.length ? `<div class="sub" style="margin-top:6px">\u041d\u043e\u0432\u044b\u0435 \u0431\u0435\u0441\u043f\u043b\u0430\u0442\u043d\u044b\u0435 \u043c\u043e\u0434\u0435\u043b\u0438 (${fmt(added.length)}): <span class="code">${added.slice(0, 6).map(esc).join(", ")}</span></div>` : "";
      return `
        <div class="sub" style="margin-bottom:8px">\u041e\u0431\u043d\u043e\u0432\u043b\u0451\u043d: ${esc((idx.updatedAt || "").replace("T", " ").slice(0, 19))} · ${esc(srcLine)}</div>
        <div style="margin-bottom:8px"><div class="sub" style="margin-bottom:4px">\u0423\u0441\u0442\u0430\u043d\u043e\u0432\u043b\u0435\u043d\u043d\u044b\u0435 CLI</div><div class="chips">${cliBadges || "<span class=\"dim\">—</span>"}</div></div>
        <div style="margin-bottom:8px"><div class="sub" style="margin-bottom:4px">\u041a\u043b\u044e\u0447\u0438 (.env \u043f\u043e \u0438\u043c\u0435\u043d\u0438), \u043f\u043b\u0430\u043d\u044b \u0438 \u0445\u043e\u0441\u0442\u044b API</div><div class="chips">${keyBadges}${plans}${endpoints}</div></div>
        ${tierRows ? `<div class="dash-table" style="max-height:220px"><table class="dtable" style="min-width:680px"><thead><tr><th>\u0421\u043f\u0435\u043a\u0442\u0440</th><th>Tier 1 · \u041f\u0440\u0435\u0441\u0435\u0442/\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430</th><th>Tier 2 · \u0411\u0435\u0441\u043f\u043b\u0430\u0442\u043d\u044b\u0435 / \u0434\u0435\u0448\u0451\u0432\u044b\u0435</th><th>Tier 3 · \u041b\u043e\u043a\u0430\u043b\u044c\u043d\u043e</th></tr></thead><tbody>${tierRows}</tbody></table></div>` : ""}
        ${healthHtml}${diffHtml}`;
    }
    function renderEconomyTab(data) {
      const el = document.getElementById("view-economy");
      if (!data) { el.innerHTML = `<div class="empty">\u042d\u043a\u043e\u043d\u043e\u043c\u0438\u043a\u0430 — \u043e\u0436\u0438\u0434\u0430\u043d\u0438\u0435 \u0434\u0430\u043d\u043d\u044b\u0445 \u043f\u0440\u043e\u0435\u043a\u0442\u0430…</div>`; return; }
      const cards = data.cards || [];
      const stats = statsFor(data, cards);
      el.innerHTML = `
        ${kpiHtml(stats)}
        <div class="grid2">
          <section class="panel"><h3>\u042d\u043a\u043e\u043d\u043e\u043c\u0438\u043a\u0430 · \u043f\u043e\u043f\u044b\u0442\u043a\u0438 \u0438 \u0440\u0430\u0441\u0445\u043e\u0434</h3>${economyPanelHtml(stats)}</section>
          <section class="panel"><h3>\u041f\u043e \u0441\u0442\u0430\u0442\u0443\u0441\u0430\u043c</h3>${statusPanelHtml(stats)}</section>
        </div>
        <section class="panel" style="margin-bottom:12px"><h3>\u0411\u0440\u043e\u043a\u0435\u0440 · \u0430\u0432\u0442\u043e\u0441\u043a\u0430\u043d \u0441\u0440\u0435\u0434\u044b, CLI \u0438 3-\u0443\u0440\u043e\u0432\u043d\u0435\u0432\u0430\u044f \u043b\u0435\u0441\u0442\u043d\u0438\u0446\u0430</h3>${brokerIndexHtml(data)}</section>
        <section class="panel" style="margin-bottom:12px"><h3>\u0420\u0430\u0441\u0445\u043e\u0434 \u043f\u043e \u044d\u043f\u0438\u043a\u0430\u043c</h3><div class="dash-table">${economyEpicTableHtml(stats)}</div></section>
        <section class="panel" style="margin-bottom:12px"><h3>\u0420\u0430\u0441\u0445\u043e\u0434 \u043f\u043e \u0446\u0435\u043b\u044f\u043c</h3><div class="dash-table">${economyGoalTableHtml(stats)}</div></section>
        <section class="panel" style="margin-bottom:12px"><h3>\u0411\u0440\u043e\u043a\u0435\u0440 · \u043b\u0438\u043c\u0438\u0442\u044b \u0438 \u044d\u0444\u0444\u0435\u043a\u0442\u0438\u0432\u043d\u043e\u0441\u0442\u044c \u043c\u043e\u0434\u0435\u043b\u0435\u0439</h3><div class="dash-table">${brokerTableHtml(data)}</div></section>
        <section class="panel"><h3>\u0422\u043e\u043f \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a \u043f\u043e \u0442\u043e\u043a\u0435\u043d\u0430\u043c</h3><div class="dash-table">${economyTopCardsHtml(cards)}</div></section>`;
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
        <div class="kv"><span class="muted">${esc(t("graphs.type"))}:</span> <span style="color:${color}">${esc(typeName)}</span> · <span class="muted">${esc(t("graphs.degree"))}:</span> <b>${fmt(n[3] || 0)}</b></div>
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
      const builtStr = cur.built ? String(cur.built).slice(0, 16).replace("T", " ") : "—";
      const statsHtml = graphState.showStats ? `
        <div class="gr-stats-drawer">
          <div class="tiles">
            <div class="tile"><div class="lbl">${esc(t("graphs.nodes"))}</div><div class="num">${fmt(cur.nodes || 0)}</div></div>
            <div class="tile"><div class="lbl">${esc(t("graphs.edges"))}</div><div class="num">${fmt(cur.edges || 0)}</div></div>
            <div class="tile"><div class="lbl">${esc(t("graphs.built"))}</div><div class="num" style="font-size:15px;padding-top:8px">${esc(builtStr)}</div>${cur.extractor ? `<div class="sub">${esc(cur.extractor)}</div>` : ""}</div>
            <div class="tile"><div class="lbl">graph.json</div><div class="num" style="font-size:15px;padding-top:8px">${cur.size ? fmt(Math.round(cur.size / 1024)) + " \u041a\u0411" : "—"}</div><div class="sub">${cur.hasHtml ? "graph.html ✓" : ""}</div></div>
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
          const truncNote = gData.truncated ? ` · ${t("graphs.truncated", { n: fmt((gData.edges || []).length), total: fmt(gData.totalEdges || 0) })}` : "";
          stageHtml = `
            <div class="gr-stage">
              <div class="gr-canvas-wrap">
                <canvas class="gr-canvas"></canvas>
                <div class="gr-overlay">${fmt(gData.totalNodes || 0)} ${esc(t("graphs.nodes"))} · ${fmt(gData.totalEdges || 0)} ${esc(t("graphs.edges"))} · ${esc(builtStr)}${esc(truncNote)}</div>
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
            <button type="button" data-gr-zoom="out">−</button>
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
          <div class="metric-row"><span>\u041e\u0431\u043d\u043e\u0432\u043b\u0435\u043d\u043e</span><span class="val">${esc(data.updatedAt ? String(data.updatedAt).replace("T", " ").slice(0, 19) : "—")}</span></div>
        </section>
        ${projPanel ? `<div style="margin-bottom:12px">${projPanel}</div>` : ""}
        <section class="panel" style="margin-bottom:12px"><h3>${esc(t("settings.epics"))}</h3>${epics.length ? `<table class="set-table"><thead><tr><th>\u041a\u043e\u0434</th><th>\u042d\u043f\u0438\u043a</th><th>\u041d\u0430\u0437\u043d\u0430\u0447\u0435\u043d\u0438\u0435</th><th class="n">\u0413\u043e\u0442\u043e\u0432\u043e/\u0432\u0441\u0435\u0433\u043e</th></tr></thead><tbody>${epicRows}</tbody></table>` : `<div class="empty">\u042d\u043f\u0438\u043a\u0438 \u043d\u0435 \u0437\u0430\u0434\u0430\u043d\u044b</div>`}</section>
        ${structurePanelHtml(data.structure)}`;
    }

    // ---- goals tab (project/goals merged with board goalAgg in the payload; full GOAL.md texts via read_text kind=goals) ----
    function renderGoals(data) {
      const el = document.getElementById("view-goals");
      if (!data || !data.workspace) { el.innerHTML = `<div class="empty">\u0426\u0435\u043b\u0438 — \u043e\u0436\u0438\u0434\u0430\u043d\u0438\u0435 \u0434\u0430\u043d\u043d\u044b\u0445 \u043f\u0440\u043e\u0435\u043a\u0442\u0430…</div>`; return; }
      const goals = data.project?.goals || data.stats?.goals || [];
      const cached = textCache.goals;
      if (!goals.length && !(cached && cached.length)) {
        el.innerHTML = `<div class="empty">\u0424\u0430\u0439\u043b\u044b GOAL.md \u0432 project/goals \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u044b</div>`;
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
        <h4><span class="code">${esc(g.label || g.code)}</span> — ${esc(g.title)}</h4>
        <dl class="kv" style="grid-template-columns:80px 1fr;margin:0">
          <dt>\u041f\u0440\u043e\u0433\u0440\u0435\u0441\u0441</dt><dd>${g.done || 0}/${g.cards || 0} · ${g.pct || 0}%${g.cards ? `<div class="goal-bar"><span style="width:${g.pct || 0}%"></span></div>` : ""}</dd>
          <dt>\u041f\u043e\u043f\u044b\u0442\u043a\u0438</dt><dd>${fmt(g.attempts || 0)}</dd>
          <dt>\u0422\u043e\u043a\u0435\u043d\u044b</dt><dd>${g.tokens ? fmt(g.tokens) : "—"}</dd>
          ${g.kind ? `<dt>\u0412\u0438\u0434</dt><dd>${esc(g.kind)}</dd>` : ""}
          ${g.draft ? `<dt>\u0421\u0442\u0430\u0442\u0443\u0441</dt><dd><span class="pip half">draft</span></dd>` : ""}
        </dl>
        ${g.image ? `<div class="dim2">${esc(g.image)}</div>` : ""}
        <div class="dim2">${esc(g.code)} · project/goals/${esc(g.code)}/GOAL.md</div>
      </div>`).join("");
      el.innerHTML = `
        <div class="tiles">
          <div class="tile"><div class="lbl">\u0446\u0435\u043b\u0435\u0439</div><div class="num">${fmt(goals.length)}</div><div class="sub">${drafts ? "\u0438\u0437 \u043d\u0438\u0445 draft: " + drafts : "\u0431\u0435\u0437 \u0447\u0435\u0440\u043d\u043e\u0432\u0438\u043a\u043e\u0432"}</div></div>
          <div class="tile hero"><div class="lbl">\u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a \u043f\u043e \u0446\u0435\u043b\u044f\u043c</div><div class="num">${fmt(doneCards)}/${fmt(totalCards)}</div><div class="sub">\u043f\u0440\u0438\u043d\u044f\u0442\u043e \u0438\u0437 \u043e\u0442\u043d\u0435\u0441\u0451\u043d\u043d\u044b\u0445 \u043a \u0446\u0435\u043b\u044f\u043c</div></div>
          <div class="tile"><div class="lbl">\u0442\u043e\u043a\u0435\u043d\u043e\u0432</div><div class="num">${tokens ? fmt(tokens) : "—"}</div><div class="sub">\u0437\u0430\u043f\u0438\u0441\u0430\u043d\u043d\u044b\u0439 \u0440\u0430\u0441\u0445\u043e\u0434 \u043f\u043e \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430\u043c \u0446\u0435\u043b\u0435\u0439</div></div>
        </div>
        <div class="sec-title">\u0426\u0435\u043b\u0438 \u043f\u0440\u043e\u0435\u043a\u0442\u0430 · project/goals</div>
        <div class="role-grid">${cards}</div>
        ${detail ? `<div class="sec-title">\u041e\u0431\u0440\u0430\u0437 \u0446\u0435\u043b\u0438 · ${esc(detail.name)}</div>
        <div class="file-panel"><div class="file-name">${esc(detail.name)}</div><div class="md">${mdToHtml(detail.content || "")}</div></div>`
        : `<div class="loading">\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430 \u0442\u0435\u043a\u0441\u0442\u0430 \u0446\u0435\u043b\u0438…</div>`}`;
      if (!cached && activeTab === "goals") ensureText("goals");
    }

    // ---- production tab (board flow from .devtool/features via read_text kind=production; payload fallback) ----
    function productionLineHtml(list, emptyText) {
      if (!list || !list.length) return `<div class="empty">${esc(emptyText)}</div>`;
      return `<ul class="cycle-list">${list.map((c) => `<li data-code="${esc(c.code)}" style="cursor:pointer" title="${esc(c.title)}">
        <span class="code">${esc(c.code)}</span> — ${esc(c.title)}
        <div class="res">${esc(c.epic || "—")} · ${esc(assigneeLabel(c.assignee))} · ${esc(dayOf(c.modified) || "")} · \u043f\u043e\u043f\u044b\u0442\u043e\u043a: ${c.attempts || 0}${c.goal ? " · " + esc(c.goal) : ""}</div>
      </li>`).join("")}</ul>`;
    }
    function renderProduction(data) {
      const el = document.getElementById("view-production");
      if (!el) return;
      if (!data || !data.workspace) { el.innerHTML = `<div class="empty">${esc(t("common.waiting") || "\u041f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u043e — \u043e\u0436\u0438\u0434\u0430\u043d\u0438\u0435 \u0434\u0430\u043d\u043d\u044b\u0445 \u043f\u0440\u043e\u0435\u043a\u0442\u0430…")}</div>`; return; }
      const prod = textCache.production;
      if (!prod && activeTab === "production") ensureText("production");
      const prodView = (typeof FormaProductionView !== "undefined"
        ? FormaProductionView
        : (typeof globalThis !== "undefined" && globalThis.FormaProductionView
          ? globalThis.FormaProductionView
          : (typeof window !== "undefined" ? window.FormaProductionView : null)));
      if (prodView && typeof prodView.renderProductionView === "function") {
        prodView.renderProductionView(el, {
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
            renderProduction(lastData);
          }
        });
        return;
      }
      el.innerHTML = `<div class="empty">FormaProductionView \u043d\u0435 \u0437\u0430\u0433\u0440\u0443\u0436\u0435\u043d</div>`;
    }

    // ---- template tab (10th item: project template metadata, ROUTE.md, goal-template, experience, 10-template docs) ----
    function renderTemplate(data) {
      const el = document.getElementById("view-template");
      if (!el) return;
      if (!data || !data.workspace) {
        el.innerHTML = `<div class="empty">${esc(t("tab.template"))} — \u043e\u0436\u0438\u0434\u0430\u043d\u0438\u0435 \u0434\u0430\u043d\u043d\u044b\u0445 \u043f\u0440\u043e\u0435\u043a\u0442\u0430…</div>`;
        return;
      }
      const cached = textCache.template;
      if (!cached && activeTab === "template") ensureText("template");
      const meta = (cached && cached.meta) || (data.project && data.project.template) || { name: "—", source: "—", status: "none", route: "project/config/ROUTE.md" };
      const goal = (cached && cached.goal) || ((data.project && data.project.goals) || []).find((g) => g.code === "goal-template" || g.kind === "template") || null;
      const exp = (cached && cached.experience) || [];
      const docs = (cached && cached.templateDocs) || [];
      const proto = (cached && cached.protocol) || {};
      const statusCls = meta.status === "verified ready" ? "ok" : (meta.status === "forming with the human" ? "mid" : "no");

      const tiles = `
        <div class="tiles">
          <div class="tile hero">
            <div class="lbl">${esc(t("tab.template"))}</div>
            <div class="num" style="font-size:18px;line-height:1.25">${esc(meta.name || "—")}</div>
            <div class="sub">\u0441\u0442\u0430\u0442\u0443\u0441: <span class="code">${esc(meta.status || "none")}</span></div>
          </div>
          <div class="tile">
            <div class="lbl">\u0426\u0435\u043b\u044c \u044d\u043f\u0438\u043a\u0430 10</div>
            <div class="num" style="font-size:16px">${goal ? `${fmt(goal.done || 0)}/${fmt(goal.cards || 0)}` : "\u043d\u0435 \u0441\u043e\u0437\u0434\u0430\u043d\u0430"}</div>
            <div class="sub">${goal ? esc(goal.label || goal.code) : "project/goals/goal-template/GOAL.md"}</div>
          </div>
          <div class="tile">
            <div class="lbl">\u0411\u0430\u0437\u0430 \u043e\u043f\u044b\u0442\u0430</div>
            <div class="num">${cached ? fmt(exp.length) : "…"}</div>
            <div class="sub">\u0444\u0430\u0439\u043b\u043e\u0432 \u0432 project/experience</div>
          </div>
          <div class="tile">
            <div class="lbl">\u0420\u0430\u0437\u0434\u0435\u043b 10-template</div>
            <div class="num">${cached ? fmt(docs.length) : "…"}</div>
            <div class="sub">\u0441\u0442\u0440\u0430\u043d\u0438\u0446 \u0432 project/docs/10-template</div>
          </div>
        </div>`;

      const passportPanel = `
        <section class="panel" style="margin-bottom:12px">
          <h3>\u041f\u0430\u0441\u043f\u043e\u0440\u0442 \u0448\u0430\u0431\u043b\u043e\u043d\u0430 · PROJECT.md (k:template)</h3>
          <dl class="kv">
            <dt>\u0418\u043c\u044f \u0448\u0430\u0431\u043b\u043e\u043d\u0430</dt><dd>${esc(meta.name || "—")}</dd>
            <dt>\u0418\u0441\u0442\u043e\u0447\u043d\u0438\u043a</dt><dd>${esc(meta.source || "—")}</dd>
            <dt>\u0421\u0442\u0430\u0442\u0443\u0441</dt><dd><span class="prov-status ${statusCls}">${esc(meta.status || "none")}</span></dd>
            <dt>\u042d\u0442\u0430\u043b\u043e\u043d \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u0430</dt><dd><span class="code">${esc(meta.route || "project/config/ROUTE.md")}</span>${cached && cached.routeExists ? " · \u043d\u0430\u0439\u0434\u0435\u043d" : ""}</dd>
            <dt>\u0426\u0435\u043b\u044c \u044d\u043f\u0438\u043a\u0430 10</dt><dd>${goal
              ? `<button type="button" class="tag" style="cursor:pointer" data-tpl-goal="${esc(goal.code)}">${esc(goal.code)} — ${esc(goal.title || "")}</button>`
              : `<span class="dim">project/goals/goal-template/GOAL.md \u0435\u0449\u0451 \u043d\u0435 \u043e\u0442\u043a\u0440\u044b\u0442\u0430</span>`}</dd>
          </dl>
        </section>`;

      const docsList = docs.length
        ? `<div class="doc-results">${docs.map((d) => `<button type="button" class="gr-res-item" data-tpl-doc="${esc(d.page)}"><b>${esc(d.title)}</b> <span class="dim2">(${esc(d.page)})</span></button>`).join("")}</div>`
        : `<div class="empty">${cached ? "\u0421\u0442\u0440\u0430\u043d\u0438\u0446\u044b \u0440\u0430\u0437\u0434\u0435\u043b\u0430 10-template \u0435\u0449\u0451 \u043d\u0435 \u0441\u043e\u0437\u0434\u0430\u043d\u044b" : "\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430 \u043e\u0433\u043b\u0430\u0432\u043b\u0435\u043d\u0438\u044f 10-template…"}</div>`;

      const expList = exp.length
        ? `<div class="tags">${exp.map((x) => `<span class="tag" title="${esc(x.file)}">${esc(x.name)}</span>`).join("")}</div>`
        : `<div class="empty">${cached ? "\u0424\u0430\u0439\u043b\u044b \u043e\u043f\u044b\u0442\u0430 \u0432 project/experience \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u044b" : "\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430 \u0441\u043f\u0438\u0441\u043a\u0430 \u043e\u043f\u044b\u0442\u0430…"}</div>`;

      const protoPanel = `
        <section class="panel" style="margin-bottom:12px">
          <h3>\u041f\u0435\u0440\u0435\u043d\u043e\u0441 \u043f\u043b\u0430\u0433\u0438\u043d\u0430 \u0438 \u0448\u0430\u0431\u043b\u043e\u043d\u0430 \u0432 \u0434\u0440\u0443\u0433\u0438\u0435 \u043f\u0440\u043e\u0435\u043a\u0442\u044b</h3>
          <dl class="kv">
            <dt>\u0418\u0441\u0445\u043e\u0434\u043d\u0438\u043a \u043f\u0440\u043e\u0442\u043e\u043a\u043e\u043b\u0430</dt><dd>${proto.hasRepo ? `<span class="code">.forma/protocol</span>${proto.version ? ` · v${esc(proto.version)}` : ""}` : `<span class="dim">.forma/protocol \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d</span>`}</dd>
            <dt>\u0416\u0438\u0432\u043e\u0439 \u043f\u043b\u0430\u0433\u0438\u043d Antigravity</dt><dd><span class="code">${esc(proto.pluginDir || "~/.gemini/config/plugins/forma-dashboard")}</span> (\u043f\u0435\u0440\u0435\u043a\u043b\u044e\u0447\u0430\u0435\u0442 \u043f\u0440\u043e\u0435\u043a\u0442\u044b \u0447\u0435\u0440\u0435\u0437 <span class="code">open_kanban / sync_workspace</span>)</dd>
            <dt>\u0417\u0435\u0440\u043a\u0430\u043b\u043e \u0432 \u0440\u0435\u043f\u043e\u0437\u0438\u0442\u043e\u0440\u0438\u0438</dt><dd>${proto.hasAntigravityMirror ? `<span class="code">project/antigravity-app/</span> (\u0441\u0438\u043d\u0445\u0440\u043e\u043d\u0438\u0437\u0438\u0440\u0443\u0435\u0442\u0441\u044f \u0447\u0435\u0440\u0435\u0437 <span class="code">build.mjs --sync-repo</span>)` : `<span class="dim">\u043d\u0435\u0442</span>`}</dd>
            <dt>\u0423\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0430 \u0432 \u043f\u0440\u043e\u0435\u043a\u0442</dt><dd><span class="code">npx formamind@latest init --engines gemini</span> (\u0438\u043b\u0438 \u043a\u043e\u043f\u0438\u0440\u043e\u0432\u0430\u043d\u0438\u0435 <span class="code">project/antigravity-app/</span> + \u0440\u0435\u0433\u0438\u0441\u0442\u0440\u0430\u0446\u0438\u044f <span class="code">server.mjs</span> \u0432 MCP)</dd>
          </dl>
        </section>`;

      const routePanel = cached && cached.routeExists
        ? `<div class="sec-title">\u042d\u0442\u0430\u043b\u043e\u043d \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u0430 · ${esc(cached.routeFile || "project/config/ROUTE.md")}</div>
           <div class="file-panel"><div class="file-name">${esc(cached.routeFile || "project/config/ROUTE.md")}</div><div class="md">${mdToHtml(cached.routeContent || "")}</div></div>`
        : `<section class="panel"><div class="empty">${cached ? "\u0424\u0430\u0439\u043b project/config/ROUTE.md \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d" : "\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430 project/config/ROUTE.md…"}</div></section>`;

      el.innerHTML = `
        ${tiles}
        <div class="grid2">
          ${passportPanel}
          ${protoPanel}
        </div>
        <div class="grid2">
          <section class="panel" style="margin-bottom:12px"><h3>\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f · 10-template</h3>${docsList}</section>
          <section class="panel" style="margin-bottom:12px"><h3>\u041f\u043e\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0451\u043d\u043d\u044b\u0439 \u043e\u043f\u044b\u0442 · project/experience</h3>${expList}</section>
        </div>
        ${routePanel}`;
    }

