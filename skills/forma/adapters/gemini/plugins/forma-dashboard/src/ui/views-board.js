    // ---- kanban ----
    function filterKanban(cards) {
      const q = K.q.trim().toLowerCase();
      const num = q.match(/^(?:card-)?(\d{1,4})$/);
      return cards.filter((c) => {
        if (K.epic && (c.epic || "\u0411\u0435\u0437 \u044d\u043f\u0438\u043a\u0430") !== K.epic) return false;
        if (K.assignee && String(c.assignee ?? "null") !== K.assignee) return false;
        if (K.priority && c.priority !== K.priority) return false;
        if (q) {
          if (num) return c.code === "card-" + num[1].padStart(3, "0");
          return (c.code + " " + c.title + " " + (c.epic || "") + " " + (c.goal || "") + " " + (c.route || "") + " " + (c.assignee || "")).toLowerCase().includes(q);
        }
        return true;
      });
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

    function cardHtml(c) {
      const st = STATUS_BY_KEY[c.status] || STATUSES[0];
      const r = c.ready || {};
      const ready = isReady(c);
      const prioClass = `prio-${PRIO_META.some((p) => p.key === c.priority) ? c.priority : "medium"}`;
      const tags = [];
      if (c.kind) tags.push(`<span class="tag">${esc(c.kind)}</span>`);
      if (c.epic) tags.push(`<span class="tag" title="${esc(c.epic)}">${esc(c.epic)}</span>`);
      if (c.goal) tags.push(`<span class="tag goal">${esc(c.goal)}</span>`);
      if (c.route) tags.push(`<span class="tag route" title="${esc(c.route)}">${esc(routeLabel(c.route))}</span>`);
      for (const l of c.labels || []) {
        if (/^(over|seg|wave)-\d+$/.test(l) || l === "trial" || l === "demo") {
          tags.push(`<span class="tag" title="${esc(l)}">${esc(routeLabel(l) || l)}</span>`);
        }
      }
      const pips = [];
      if (c.done) {
        pips.push(`<span class="pip ok" title="\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 \u043f\u0440\u0438\u043d\u044f\u0442\u0430 \u0438 \u043b\u0435\u0436\u0438\u0442 \u0432 done/">\u043f\u0440\u0438\u043d\u044f\u0442\u043e</span>`);
      } else {
        pips.push(`<span class="pip ${ready ? "ok" : "no"}" title="\u0413\u043e\u0442\u043e\u0432\u043d\u043e\u0441\u0442\u044c \u043a \u0437\u0430\u043f\u0443\u0441\u043a\u0443: \u0446\u0435\u043b\u044c, \u043f\u044f\u0442\u044c \u043f\u043e\u043b\u0435\u0439, \u0441\u043d\u0430\u0440\u044f\u0436\u0435\u043d\u0438\u0435 6/6, \u043c\u0430\u0440\u0448\u0440\u0443\u0442, \u043e\u0434\u043e\u0431\u0440\u0435\u043d\u0438\u0435, \u0434\u043e\u0441\u0442\u0443\u043f, \u0431\u044e\u0434\u0436\u0435\u0442, \u0437\u0430\u0432\u0438\u0441\u0438\u043c\u043e\u0441\u0442\u0438">${ready ? "\u0413\u043e\u0442\u043e\u0432" : "\u041d\u0435 \u0433\u043e\u0442\u043e\u0432"}</span>`);
        if (r.budgetLeft != null) {
          const over = r.budgetLeft < 0;
          pips.push(`<span class="pip ${budgetOut(c) ? "no" : "ok"}" title="\u0411\u044e\u0434\u0436\u0435\u0442 \u043f\u043e\u043f\u044b\u0442\u043e\u043a: ${esc(c.budget ?? "—")}, \u0437\u0430\u0445\u043e\u0434\u043e\u0432: ${c.attempts}">${over ? "\u041f\u043e\u043f\u044b\u0442\u043a\u0438 +" + (-r.budgetLeft) : "\u041f\u043e\u043f\u044b\u0442\u043a\u0438 " + r.budgetLeft}</span>`);
        }
        if (r.gate) pips.push(`<span class="pip ok" title="\u041a\u0440\u0438\u0442\u0435\u0440\u0438\u0439 \u043d\u0435\u0441\u0451\u0442 \u043c\u0430\u0448\u0438\u043d\u043d\u044b\u0439 check:">check</span>`);
      }
      if (c.spend && c.spend.tokens) pips.push(`<span class="pip spend" title="\u0417\u0430\u043f\u0438\u0441\u0430\u043d\u043d\u044b\u0439 \u0440\u0430\u0441\u0445\u043e\u0434: ${fmt(c.spend.tokens)} \u0442\u043e\u043a\u0435\u043d\u043e\u0432, ${c.spend.lines} \u0441\u0442\u0440\u043e\u043a">⚡ ${fmtC(c.spend.tokens)}</span>`);
      if (c.humanFlag) pips.push(`<span class="pip human" title="\u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 \u0436\u0434\u0451\u0442 \u0440\u0435\u0448\u0435\u043d\u0438\u044f \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u0430">\u0436\u0434\u0451\u0442 \u0440\u0435\u0448\u0435\u043d\u0438\u044f</span>`);
      return `
        <div class="card-top">
          <span class="code">${esc(c.code || c.id)}</span>
          <span class="prio ${prioClass}">${esc(c.priority)}</span>
        </div>
        <div class="card-title">${esc(c.title)}</div>
        ${tags.length ? `<div class="tags">${tags.join("")}</div>` : ""}
        <div class="pips">${pips.join("")}</div>
        <div class="card-foot">
          <span>${esc(assigneeLabel(c.assignee))}</span>
          <span>${esc(dayOf(c.modified) || "")}</span>
        </div>
      `;
    }

    function renderBoard(cards) {
      const board = document.getElementById("board");
      board.querySelectorAll(".col[data-col]").forEach((el) => {
        const listEl = el.querySelector(".cards");
        if (listEl && activeTab === "kanban") kanbanScrolls[el.dataset.col] = listEl.scrollTop;
      });
      if (activeTab === "kanban") boardScrollLeft = board.scrollLeft;

      const epicSel = document.getElementById("kEpic");
      const assigneeSel = document.getElementById("kAssignee");
      const prioSel = document.getElementById("kPriority");
      const epics = [...new Set(cards.map((c) => c.epic || "\u0411\u0435\u0437 \u044d\u043f\u0438\u043a\u0430"))].sort((a, b) => a.localeCompare(b, "ru"));
      const assignees = [...new Set(cards.map((c) => String(c.assignee ?? "null")))].sort();
      const prios = PRIO_META.map((p) => p.key).filter((p) => cards.some((c) => c.priority === p));
      fillSelect(epicSel, epics, "\u042d\u043f\u0438\u043a: \u0432\u0441\u0435");
      fillSelect(assigneeSel, assignees, "\u0423\u0437\u0435\u043b: \u0432\u0441\u0435", (v) => (v === "null" ? "\u0437\u0430\u043a\u0440\u044b\u0442\u0430" : v));
      fillSelect(prioSel, prios, "\u041f\u0440\u0438\u043e\u0440\u0438\u0442\u0435\u0442: \u0432\u0441\u0435");
      K.epic = epicSel.value;
      K.assignee = assigneeSel.value;
      K.priority = prioSel.value;

      const filtered = filterKanban(cards);
      const filterActive = K.q.trim() || K.epic || K.assignee || K.priority;
      document.getElementById("kFound").textContent = filterActive ? `\u041d\u0430\u0439\u0434\u0435\u043d\u043e: ${filtered.length} \u0438\u0437 ${cards.length}` : "";

      board.innerHTML = "";
      for (const st of STATUSES) {
        let list = filtered.filter((c) => c.status === st.key);
        if (st.key === "done") {
          list = list.slice().sort((a, b) => String(b.completedAt || "").localeCompare(String(a.completedAt || "")) || (b.num || 0) - (a.num || 0));
        } else {
          list = list.slice().sort((a, b) => (a.num || 0) - (b.num || 0));
        }
        const totalInCol = list.length;
        let hidden = 0;
        if (st.key === "done" && !K.doneExpanded && list.length > DONE_LIMIT) {
          hidden = list.length - DONE_LIMIT;
          list = list.slice(0, DONE_LIMIT);
        }
        const colEl = document.createElement("section");
        colEl.className = "col";
        colEl.dataset.col = st.key;
        colEl.style.setProperty("--c", st.color);
        colEl.innerHTML = `
          <div class="col-header">
            <span>${st.label}</span>
            <span class="count">${totalInCol}</span>
          </div>
          <div class="cards"></div>
        `;
        const cardsEl = colEl.querySelector(".cards");
        for (const c of list) {
          const cardEl = document.createElement("article");
          cardEl.className = "card";
          cardEl.dataset.code = c.code;
          cardEl.style.setProperty("--sc", st.color);
          cardEl.innerHTML = cardHtml(c);
          cardsEl.appendChild(cardEl);
        }
        if (!list.length) {
          cardsEl.innerHTML = `<div class="empty">\u041f\u0443\u0441\u0442\u043e</div>`;
        }
        if (hidden > 0) {
          const more = document.createElement("button");
          more.className = "more";
          more.textContent = `\u041f\u043e\u043a\u0430\u0437\u0430\u0442\u044c \u0435\u0449\u0451 ${hidden}`;
          cardsEl.appendChild(more);
        }
        cardsEl.addEventListener("scroll", () => {
          if (activeTab === "kanban") kanbanScrolls[st.key] = cardsEl.scrollTop;
        });
        board.appendChild(colEl);
      }
      if (activeTab === "kanban") applyKanbanScrolls();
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
        ? `<div class="sub">${engines.map((k) => esc(k) + " " + fmtC(eco.byEngine[k].tokens)).join(" · ")}</div>`
        : "";
      const cacheSub = eco.cache ? `<div class="sub">\u0438\u0437 \u043d\u0438\u0445 cache-read ~${eco.cacheShare == null ? "—" : eco.cacheShare + "%"}</div>` : "";
      const tiles = [
        { lbl: "\u043f\u0440\u043e\u0433\u0440\u0435\u0441\u0441", num: (stats.progressPct || 0) + "%", hero: true, sub: `<div class="sub">${fmt(stats.done)} \u0438\u0437 ${fmt(stats.total)} \u043f\u0440\u0438\u043d\u044f\u0442\u043e</div>` },
        { lbl: "\u043f\u0440\u0438\u043d\u044f\u0442\u043e/\u0432\u0441\u0435\u0433\u043e", num: (stats.done || 0) + "/" + (stats.total || 0) },
        { lbl: "\u0412 \u0440\u0430\u0431\u043e\u0442\u0435", num: (stats.byStatus || {})["in-progress"] || 0 },
        { lbl: "\u041f\u0440\u043e\u0432\u0435\u0440\u043a\u0430", num: (stats.byStatus || {}).review || 0 },
        { lbl: "\u044d\u043f\u0438\u043a\u043e\u0432 \u0432 \u0446\u0438\u043a\u043b\u0435", num: (stats.activeEpics || 0) + "/" + (stats.epicCount || 0) },
        { lbl: engines.length > 1 ? "\u0442\u043e\u043a\u0435\u043d\u043e\u0432 (\u0432\u0441\u0435 \u0434\u0432\u0438\u0436\u043a\u0438)" : engines.length ? "\u0442\u043e\u043a\u0435\u043d\u043e\u0432 (" + engines[0] + ")" : "\u0442\u043e\u043a\u0435\u043d\u044b", num: eco.tokens ? fmt(eco.tokens) : "—", sub: engineSplit + cacheSub },
        { lbl: "\u043f\u043e\u043f\u044b\u0442\u043a\u0438", num: eco.attempts || 0, sub: `<div class="sub">\u0441\u0440\u0435\u0434\u043d. ${eco.avg || 0} · \u043c\u0430\u043a\u0441. ${eco.maxAttempts || eco.max || 0}${eco.unknown ? " · unknown " + eco.unknown : ""}</div>` }
      ];
      return `<div class="tiles">${tiles.map((x) =>
        `<div class="tile${x.hero ? " hero" : ""}"><div class="lbl">${esc(x.lbl)}</div><div class="num">${esc(x.num)}</div>${x.sub || ""}</div>`
      ).join("")}</div>`;
    }

    function segbarHtml(stats) {
      const total = stats.total || 1;
      return `<div class="segbar" title="${STATUSES.map((s) => s.label + ": " + ((stats.byStatus || {})[s.key] || 0)).join(" · ")}">${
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
        const extra = [e.tokens ? fmtC(e.tokens) + " \u0442\u043e\u043a\u0435\u043d\u043e\u0432" : "", e.attempts ? e.attempts + " \u043f\u043e\u043f\u044b\u0442\u043e\u043a" : ""].filter(Boolean).join(" · ");
        return `<div class="ebar-row${off}" data-epic="${esc(key)}" title="${esc(extra || "\u041d\u0430\u0436\u043c\u0438\u0442\u0435, \u0447\u0442\u043e\u0431\u044b \u043e\u0442\u0444\u0438\u043b\u044c\u0442\u0440\u043e\u0432\u0430\u0442\u044c \u0442\u0430\u0431\u043b\u0438\u0446\u0443 \u043f\u043e \u044d\u043f\u0438\u043a\u0443")}">
          <div class="ebar-top"><b>${esc(key)}</b><span class="mono">${done}/${count} · ${pct}%</span></div>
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
      if (nodes.length) rows.push(`<div class="metric-row"><span>\u0412\u043e\u0437\u0432\u0440\u0430\u0442\u044b \u043f\u043e \u0443\u0437\u043b\u0430\u043c</span><span class="val sub">${nodes.map(([n, k]) => esc(n) + ": " + k).join(" · ")}</span></div>`);
      if (eco.routeLengthened) rows.push(`<div class="metric-row"><span>\u0423\u0434\u043b\u0438\u043d\u0435\u043d\u0438\u044f \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u0430</span><span class="val">${eco.routeLengthened}</span></div>`);
      const engines = Object.entries(eco.byEngine || {})
        .filter(([, E]) => E.lines)
        .sort((a, b) => b[1].tokens - a[1].tokens);
      for (const [k, E] of engines) {
        const extra = [E.cache ? "cache " + fmtC(E.cache) : "", E.unknown ? "unknown " + E.unknown : "", E.mixed ? "\u043a\u044d\u0448 \u0431\u043e\u043b\u044c\u0448\u0435 \u0441\u0443\u043c\u043c\u044b" : ""].filter(Boolean).join(" · ");
        rows.push(`<div class="metric-row"><span><span class="dot" style="background:var(--accent)"></span>${esc(k)}</span><span class="val">${E.tokens ? fmt(E.tokens) : "—"} <span class="sub">${E.lines} \u0441\u0442\u0440\u043e\u043a${extra ? " · " + esc(extra) : ""}</span></span></div>`);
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
        `<li><span class="code">${esc(g.label || g.code)}</span> — ${esc(g.title)} <span class="dim">${g.done || 0}/${g.cards || 0}</span>${g.cards ? `<div class="goal-bar"><span style="width:${g.pct || 0}%"></span></div>` : ""}</li>`).join("");
      return `<section class="panel">
        <h3>\u041f\u0440\u043e\u0435\u043a\u0442${project.file ? ` · ${esc(project.file)}` : ""}</h3>
        ${rows.join("")}
        ${goals ? `<h4 style="font-size:11px;text-transform:uppercase;color:var(--muted);margin:10px 0 4px">\u0426\u0435\u043b\u0438</h4><ul class="goal-list">${goals}</ul>` : ""}
      </section>`;
    }

    function structurePanelHtml(structure) {
      if (!structure || !(structure.groups || []).length) return "";
      const roots = (list) => list.map((r) => {
        const cnt = r.exists === false
          ? `<span class="cnt miss">\u043d\u0435\u0442</span>`
          : `<span class="cnt">${r.dir === false ? fmt(r.size || 0) + " \u0411" : fmt(r.files || 0) + " \u0444\u0430\u0439\u043b\u043e\u0432" + (r.dirs ? " · " + fmt(r.dirs) + " \u043f\u0430\u043f\u043e\u043a" : "")}</span>`;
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
        <h3>\u0416\u0443\u0440\u043d\u0430\u043b \u043a\u0440\u0443\u0433\u043e\u0432 · ${journal.cycles.length} \u0438\u0437 ${journal.total || journal.cycles.length}</h3>
        <ul class="cycle-list">${journal.cycles.map((c) =>
          `<li><b>\u041a\u0440\u0443\u0433 ${esc(c.n)}</b>${c.date ? " · " + esc(c.date) : ""}${c.epic ? " · \u044d\u043f\u0438\u043a " + esc(c.epic) + (c.epicName ? " «" + esc(c.epicName) + "»" : "") : c.title ? " — " + esc(c.title) : ""}${c.result ? `<div class="res" title="${esc(c.result)}">${esc(c.result.slice(0, 200))}${c.result.length > 200 ? "…" : ""}</div>` : ""}</li>`
        ).join("")}</ul>
      </section>`;
    }

    function dashChipsHtml(stats, cards) {
      const counts = stats.byStatus || {};
      const total = stats.total != null ? stats.total : cards.length;
      const chips = [`<span class="chip ${!D.status ? "on" : ""}" data-status="">\u0412\u0441\u0435<span class="n">${total}</span></span>`]
        .concat(STATUSES.map((s) =>
          `<span class="chip ${D.status === s.key ? "on" : ""}" data-status="${s.key}">${s.label}<span class="n">${counts[s.key] || 0}</span></span>`));
      if (D.epic) chips.push(`<span class="chip on" data-epic-clear="1" title="\u0421\u0431\u0440\u043e\u0441\u0438\u0442\u044c \u0444\u0438\u043b\u044c\u0442\u0440 \u043f\u043e \u044d\u043f\u0438\u043a\u0443">${esc(D.epic)} ✕</span>`);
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
          const tok = c.spend && c.spend.tokens ? fmtC(c.spend.tokens) + (c.spend.cache ? ` <span class="dim">(${fmtC(c.spend.cache)})</span>` : "") : "—";
          return `<tr data-code="${esc(c.code)}">
            <td class="code">${esc(c.code)}</td>
            <td title="${esc(c.title)}"><div class="clamp">${esc(c.title)}</div></td>
            <td>${esc(c.epic || "—")}</td>
            <td>${esc(assigneeLabel(c.assignee))}</td>
            <td><span class="pill" style="background:${st.color}">${st.label}</span></td>
            <td class="n">${age == null ? "—" : age + " \u0434\u043d"}</td>
            <td class="n">${tok}</td>
            <td title="${esc(c.next || "")}"><div class="clamp">${esc((c.next || "").slice(0, 160))}</div></td>
          </tr>`;
        }).join("")}</tbody>
      </table>`;
    }

    function renderDashboard(data) {
      const el = document.getElementById("view-dashboard");
      const cards = data?.cards || [];
      const stats = statsFor(data, cards);
      lastStats = stats;
      const project = data?.project || null;
      const journal = data?.journal || null;
      const savedScroll = el.scrollTop;
      const tbl = document.getElementById("dashTable");
      const tblScroll = tbl.scrollTop;

      const projPanel = projectPanelHtml(project, stats);
      const journPanel = journalPanelHtml(journal);
      const structPanel = structurePanelHtml(data?.structure);
      document.getElementById("dashTop").innerHTML = `
        ${kpiHtml(stats)}
        ${segbarHtml(stats)}
        <div class="grid2">
          <section class="panel"><h3>\u041f\u0440\u043e\u0433\u0440\u0435\u0441\u0441 \u043f\u043e \u044d\u043f\u0438\u043a\u0430\u043c</h3>${epicBarsHtml(stats, project)}</section>
          <section class="panel"><h3>\u041a\u0440\u0438\u0442\u0438\u0447\u0435\u0441\u043a\u0438\u0439 \u043f\u0443\u0442\u044c · \u043e\u0442\u043a\u0440\u044b\u0442\u044b\u0435</h3>${critHtml(cards)}</section>
        </div>
        <div class="grid3">
          <section class="panel"><h3>\u041f\u043e \u0441\u0442\u0430\u0442\u0443\u0441\u0430\u043c</h3>${statusPanelHtml(stats)}</section>
          <section class="panel"><h3>\u041f\u043e \u043f\u0440\u0438\u043e\u0440\u0438\u0442\u0435\u0442\u0430\u043c</h3>${prioPanelHtml(stats)}</section>
          <section class="panel"><h3>\u042d\u043a\u043e\u043d\u043e\u043c\u0438\u043a\u0430 · \u043f\u043e\u043f\u044b\u0442\u043a\u0438 \u0438 \u0440\u0430\u0441\u0445\u043e\u0434</h3>${economyPanelHtml(stats)}</section>
        </div>
        ${projPanel || journPanel ? `<div class="grid2">${projPanel}${journPanel}</div>` : ""}
        ${structPanel}
      `;
      document.getElementById("dashChips").innerHTML = dashChipsHtml(stats, cards);
      tbl.innerHTML = dashTableHtml(cards);
      tbl.scrollTop = tblScroll;
      el.scrollTop = savedScroll;
    }

    // ---- card modal ----
    function readinessPipsHtml(c) {
      const r = c.ready || {};
      const p = (ok, txt, title) => `<span class="pip ${ok}" title="${esc(title)}">${esc(txt)}</span>`;
      const out = [
        p(r.goal ? "ok" : "no", "\u0426\u0435\u043b\u044c", "\u0420\u043e\u0432\u043d\u043e \u043e\u0434\u043d\u0430 \u043c\u0435\u0442\u043a\u0430 goal-*"),
        p(r.task ? "ok" : "no", "\u0417\u0430\u0434\u0430\u0447\u0430", "\u041f\u044f\u0442\u044c \u043f\u043e\u043b\u0435\u0439 \u0437\u0430\u043f\u043e\u043b\u043d\u0435\u043d\u044b"),
        p((r.kit ? "ok" : (r.kitUnits || []).length ? "half" : "no"), `\u0421\u043d\u0430\u0440\u044f\u0436. ${(r.kitUnits || []).length}/6`, "\u0415\u0434\u0438\u043d\u0438\u0446 \u0441\u043d\u0430\u0440\u044f\u0436\u0435\u043d\u0438\u044f \u0438\u0437 \u0448\u0435\u0441\u0442\u0438"),
        p(r.route ? "ok" : "no", "\u041c\u0430\u0440\u0448\u0440\u0443\u0442", "\u041c\u0435\u0442\u043a\u0430 route-N")
      ];
      if (r.approval != null) out.push(p(r.approval ? "ok" : "no", "\u041e\u0434\u043e\u0431\u0440.", "route-0…5 \u043e\u0442\u043a\u0440\u044b\u0432\u0430\u0435\u0442\u0441\u044f \u043e\u0434\u043e\u0431\u0440\u0435\u043d\u0438\u0435\u043c \u043f\u044f\u0442\u0438 \u043f\u043e\u043b\u0435\u0439 \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u043e\u043c"));
      if (r.access != null) out.push(p(r.access === true ? "ok" : r.access === "unknown" ? "half" : "no", r.access === "unknown" ? "\u0414\u043e\u0441\u0442\u0443\u043f ?" : "\u0414\u043e\u0441\u0442\u0443\u043f", "\u0421\u0442\u0440\u043e\u043a\u0430 «\u0414\u043e\u0441\u0442\u0443\u043f» \u0432 \u0441\u043d\u0430\u0440\u044f\u0436\u0435\u043d\u0438\u0438"));
      if (r.budgetLeft != null) out.push(p(budgetOut(c) ? "no" : "ok", r.budgetLeft < 0 ? "\u041f\u043e\u043f\u044b\u0442\u043a\u0438 +" + (-r.budgetLeft) : "\u041f\u043e\u043f\u044b\u0442\u043a\u0438 " + r.budgetLeft, `\u0411\u044e\u0434\u0436\u0435\u0442 ${c.budget}, \u0437\u0430\u0445\u043e\u0434\u043e\u0432 ${c.attempts}`));
      if ((r.deps || []).length) out.push(p((r.depsOpen || []).length ? "no" : "ok", `\u0417\u0430\u0432. ${r.deps.length - (r.depsOpen || []).length}/${r.deps.length}`, (r.depsOpen || []).length ? "\u0416\u0434\u0451\u0442 \u043f\u0440\u0438\u0451\u043c\u043a\u0438: " + r.depsOpen.join(", ") : "\u0412\u0441\u0435 \u0437\u0430\u0432\u0438\u0441\u0438\u043c\u043e\u0441\u0442\u0438 \u043f\u0440\u0438\u043d\u044f\u0442\u044b"));
      if (r.gate) out.push(p("ok", "check:", "\u041a\u0440\u0438\u0442\u0435\u0440\u0438\u0439 \u043d\u0435\u0441\u0451\u0442 \u043c\u0430\u0448\u0438\u043d\u043d\u044b\u0439 check:"));
      return `<div class="pips">${out.join("")}</div>`;
    }

    function spendBlockHtml(c) {
      const s = c.spend;
      if (!s || !s.lines) return `<p class="dim">\u0421\u0442\u0440\u043e\u043a \u0440\u0430\u0441\u0445\u043e\u0434\u0430 \u043d\u0435\u0442</p>`;
      const rows = [
        `<tr><th>\u0417\u0430\u043f\u0438\u0441\u0430\u043d\u043e</th><td>${s.lines} \u0441\u0442\u0440\u043e\u043a${s.unknown ? `, \u0438\u0437 \u043d\u0438\u0445 unknown: ${s.unknown}` : ""}</td></tr>`,
        `<tr><th>\u0422\u043e\u043a\u0435\u043d\u044b</th><td>${fmt(s.tokens)}${s.cache ? ` (cache-read ${fmt(s.cache)}${s.tokensCached ? ", ~" + Math.round((s.cache / s.tokensCached) * 100) + "%" : ""})` : ""}</td></tr>`,
        s.out ? `<tr><th>Output</th><td>${fmt(s.out)}</td></tr>` : "",
        `<tr><th>\u0412\u0440\u0435\u043c\u044f</th><td>${fmtSec(s.sec)}</td></tr>`
      ];
      for (const [k, E] of Object.entries(s.byEngine || {})) {
        rows.push(`<tr><th>${esc(k)}</th><td>${fmt(E.tokens)} \u0442\u043e\u043a\u0435\u043d\u043e\u0432 · ${E.lines} \u0441\u0442\u0440\u043e\u043a${E.unknown ? ` · unknown ${E.unknown}` : ""}${E.cache ? ` · cache ${fmt(E.cache)}` : ""}${E.mixed ? ` <span class="miss">(\u043a\u044d\u0448 \u0431\u043e\u043b\u044c\u0448\u0435 \u0441\u0443\u043c\u043c\u044b — \u0441\u0442\u0440\u043e\u043a\u0430 \u043f\u0438\u0441\u0430\u043d\u0430 \u0431\u0435\u0437 \u043a\u044d\u0448\u0430 \u0432 \u0438\u0442\u043e\u0433\u0435)</span>` : ""}</td></tr>`);
      }
      return `<table class="kitt">${rows.join("")}</table>`;
    }

    function modalHtml(c) {
      const st = STATUS_BY_KEY[c.status] || STATUSES[0];
      const prioClass = `prio-${PRIO_META.some((p) => p.key === c.priority) ? c.priority : "medium"}`;
      const badges = [
        `<span class="prio ${prioClass}">${esc(c.priority)}</span>`,
        `<span class="pill" style="background:${st.color}">${st.label}</span>`,
        c.kind ? `<span class="tag">${esc(c.kind)}</span>` : "",
        c.epic ? `<span class="tag">${esc(c.epic)}</span>` : "",
        c.goal ? `<span class="tag goal">${esc(c.goal)}</span>` : "",
        c.route ? `<span class="tag route">${esc(routeLabel(c.route))}</span>` : "",
        ...(c.labels || []).filter((l) => l !== c.goal && l !== c.route).map((l) => `<span class="tag">${esc(routeLabel(l) || l)}</span>`)
      ].filter(Boolean);
      const r = c.ready || {};
      const loaded = !!c._detail;
      const budgetText = c.budget
        ? `${esc(c.budget)} · \u0437\u0430\u0445\u043e\u0434\u043e\u0432: ${c.attempts}${r.budgetLeft != null ? (r.budgetLeft < 0 ? ` · \u0441\u0432\u0435\u0440\u0445 \u0431\u044e\u0434\u0436\u0435\u0442\u0430: ${-r.budgetLeft}` : ` · \u043e\u0441\u0442\u0430\u043b\u043e\u0441\u044c: ${r.budgetLeft}`) : ""}`
        : (loaded ? "—" : "…");
      const kitRows = loaded
        ? KIT_UNITS.map((u) => {
            const v = (c.kitParts || {})[u];
            return `<tr><th>${KIT_LABELS[u]}</th><td>${v ? esc(v) : `<span class="miss">\u043d\u0435 \u0437\u0430\u0434\u0430\u043d\u043e</span>`}</td></tr>`;
          }).join("")
        : `<tr><td colspan="2" class="dim">\u041f\u043e\u043b\u043d\u0430\u044f \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 \u0437\u0430\u0433\u0440\u0443\u0436\u0430\u0435\u0442\u0441\u044f…</td></tr>`;
      const hist = loaded
        ? (c.history && c.history.length
          ? `<ul class="hist">${c.history.map((l) => {
              const node = (l.match(/^`(\w+)`,/) || [])[1] || "";
              return `<li style="--c:${NODE_COLORS[node] || "var(--border)"}">${esc(l)}</li>`;
            }).join("")}</ul>`
          : c.lastEvent
            ? `<ul class="hist"><li>${esc(c.lastEvent)}</li></ul>`
            : `<p class="dim">\u0418\u0441\u0442\u043e\u0440\u0438\u044f \u043f\u0443\u0441\u0442\u0430</p>`)
        : `<p class="loading">\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430 \u0438\u0441\u0442\u043e\u0440\u0438\u0438…</p>`;
      const dates = [
        c.created ? `\u0441\u043e\u0437\u0434\u0430\u043d\u0430 ${esc(String(c.created).slice(0, 16).replace("T", " "))}` : "",
        c.modified ? `\u0438\u0437\u043c\u0435\u043d\u0435\u043d\u0430 ${esc(String(c.modified).slice(0, 16).replace("T", " "))}` : "",
        c.completedAt ? `\u0437\u0430\u043a\u0440\u044b\u0442\u0430 ${esc(String(c.completedAt).slice(0, 16).replace("T", " "))}` : ""
      ].filter(Boolean).join(" · ");
      return `
        <h2>${esc(c.title)}</h2>
        <div class="tags" style="margin-bottom:8px">${badges.join("")}</div>
        ${c.done ? "" : readinessPipsHtml(c)}
        ${c.humanFlag ? `<p class="miss" style="font-size:12px;margin-top:8px">⏳ \u041a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 \u0436\u0434\u0451\u0442 \u0440\u0435\u0448\u0435\u043d\u0438\u044f \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u0430</p>` : ""}
        <h4>\u041f\u044f\u0442\u044c \u043f\u043e\u043b\u0435\u0439</h4>
        <dl class="kv">
          <dt>\u0427\u0442\u043e \u0434\u0435\u043b\u0430\u0435\u043c</dt><dd>${esc(c.delivers) || (loaded ? "—" : "…")}</dd>
          <dt>\u041a\u0440\u0438\u0442\u0435\u0440\u0438\u0439 \u0433\u043e\u0442\u043e\u0432\u043d\u043e\u0441\u0442\u0438</dt><dd>${esc(c.criterion) || (loaded ? "—" : "…")}</dd>
          <dt>\u0411\u044e\u0434\u0436\u0435\u0442 \u043f\u043e\u043f\u044b\u0442\u043e\u043a</dt><dd>${budgetText}</dd>
          <dt>\u041a\u0443\u0434\u0430 \u0434\u0430\u043b\u044c\u0448\u0435</dt><dd>${esc(c.next) || (loaded ? "—" : "…")}</dd>
        </dl>
        <h4>\u0421\u043d\u0430\u0440\u044f\u0436\u0435\u043d\u0438\u0435</h4>
        <table class="kitt">${kitRows}</table>
        ${c.kit && !(c.kitParts && Object.keys(c.kitParts).length) ? `<div class="md" style="margin-top:6px">${mdToHtml(c.kit)}</div>` : ""}
        <h4>\u0420\u0430\u0441\u0445\u043e\u0434</h4>
        ${spendBlockHtml(c)}
        ${c.returns ? `<p style="font-size:12px;margin-top:6px">\u0412\u043e\u0437\u0432\u0440\u0430\u0442\u044b \u043d\u0430 \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0435: ${c.returns}${c.routeLengthened ? ` · \u0443\u0434\u043b\u0438\u043d\u0435\u043d\u0438\u044f \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u0430: ${c.routeLengthened}` : ""}</p>` : ""}
        <h4>\u0418\u0441\u0442\u043e\u0440\u0438\u044f${c.history ? ` (${c.history.length})` : ""}</h4>
        ${hist}
        ${c.result ? `<h4>\u0420\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442</h4><div class="md">${mdToHtml(c.result)}</div>` : ""}        ${dates ? `<p class="dim" style="font-size:11px;margin-top:12px">${dates}${c.done ? " · \u0444\u0430\u0439\u043b \u0432 done/" : ""}</p>` : ""}
      `;
    }

    function renderModal(resetScroll) {
      if (!openCode) return;
      const base = (lastData?.cards || []).find((x) => x.code === openCode);
      const full = details.get(openCode);
      const c = base ? (full ? { ...base, ...full, _detail: true } : base) : null;
      if (!c) { closeModal(); return; }
      const body = document.getElementById("modalBody");
      const saved = resetScroll ? 0 : body.scrollTop;
      const st = STATUS_BY_KEY[c.status] || STATUSES[0];
      document.getElementById("modalCode").textContent = `${c.code} · ${st.label} · ${assigneeLabel(c.assignee)}`;
      body.innerHTML = modalHtml(c);
      body.scrollTop = saved;
    }

    function mergeDetail(card) {
      if (!card || !card.code) return;
      details.set(card.code, card);
      const base = (lastData?.cards || []).find((x) => x.code === card.code);
      if (base) Object.assign(base, card, { _detail: true });
      if (openCode === card.code) renderModal(false);
    }

    function ensureDetail(code) {
      if (!code || details.has(code)) return;
      postRpc("tools/call", { name: "card_detail", arguments: { workspace: boundWorkspace || "", code } });
    }

    function openCard(code) {
      openCode = code;
      renderModal(true);
      if (openCode) {
        document.getElementById("modalOverlay").hidden = false;
        ensureDetail(code);
      }
    }

    function closeModal() {
      openCode = null;
      openRoleKey = null;
      openPresetKey = null;
      document.getElementById("modalOverlay").hidden = true;
    }

