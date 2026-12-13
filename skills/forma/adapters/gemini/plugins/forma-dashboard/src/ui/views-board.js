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
            <div class="pulse-bar" title="${esc(progLbl)}: ${inProg} · ${esc(revLbl)}: ${inRev}">
              ${inProg ? `<span class="pulse-seg" style="width:${progPct.toFixed(1)}%;background:var(--st-progress)"></span>` : ""}
              ${inRev ? `<span class="pulse-seg" style="width:${revPct.toFixed(1)}%;background:var(--st-review)"></span>` : ""}
            </div>
            <div class="sub">${pulse ? `${esc(progLbl)} ${inProg} · ${esc(revLbl)} ${inRev}` : esc(dt("dash.kpi.pulseEmpty", "No active tasks"))}</div>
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
          <h3>${esc(dt("dash.pipeline.title", "Five-node pipeline · right now"))}</h3>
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
            <span class="ac-item-meta"><span class="code">${esc(c.code)}</span><span>${esc(st.label)}</span>${c.epic ? `<span>· ${esc(c.epic)}</span>` : ""}</span>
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
            <div><b>${esc(dt("dash.action.noBlockers", "No blockers"))}</b><span>${esc(dt("dash.action.allClear", "All contours are clear — no cards require urgent attention."))}</span></div>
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
      return `${dashLayer3ProjectMapHtml(data, stats, cards)}${dashLayer4RhythmHtml(data, stats)}`;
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

