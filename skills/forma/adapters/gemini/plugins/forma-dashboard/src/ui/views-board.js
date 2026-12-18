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
      const addRow = (o) => {
        const rowEl = document.createElement("div");
        rowEl.className = "krow";
        bdChips(rowEl, o);
        fEl.appendChild(rowEl);
      };
      addRow({ label: t("board.f.epic"), key: "epic", getter: (c) => c.epic || "\u2014" });
      addRow({ label: t("board.f.node"), key: "assignee", getter: (c) => String(c.assignee), fmt: (x) => x === "null" ? t("board.closed") : x });
      addRow({ label: t("board.f.route"), key: "route", getter: (c) => c.route || "\u2014", fmt: bdLbl });
      addRow({ label: t("board.f.rdy"), key: "rdy", getter: (c) => isReady(c) ? "ready" : "notReady", fmt: (x) => t("board.rdy." + x) });
      const q = K.q.toLowerCase();
      const pool = bdApply((lastData?.cards || []).filter((c) => !q || (c.code + " " + c.title + " " + (c.criterion || "") + " " + (c.delivers || "")).toLowerCase().includes(q)), "goal");
      const ids = [...new Set([...Object.keys(boardExtras().goals), ...pool.map((c) => c.goal || "\u2014")])].sort();
      if (gEl) {
        gEl.innerHTML = bdKbToggle() + bdGoalPill("", t("board.allCap"), pool) + ids.map((id) =>
          bdGoalPill(id, id === "\u2014" ? t("board.noGoal") : (boardExtras().goals[id] || id).split("\u00b7").pop().trim(), pool.filter((c) => (c.goal || "\u2014") === id))).join("");
      }
      if (sEl) {
        const grpName = t("board.g." + K.group);
        const stName = K.state === "active" ? t("board.s.activeShort") : t("board.s." + K.state);
        const sum = [[t("board.slice"), grpName], [t("board.show"), stName], [t("board.f.epic"), K.epic || t("board.all")], [t("board.f.node"), K.assignee ? (K.assignee === "null" ? t("board.closed") : K.assignee) : t("board.all")],
          [t("board.f.route"), K.route ? bdLbl(K.route) : t("board.all")], [t("board.f.rdy"), K.rdy ? t("board.rdy." + K.rdy) : t("board.all")]];
        sEl.innerHTML = sum.map(([k, v]) => `<span class="sel-k">${esc(k)}</span><span class="fchip on">${esc(v)}</span>`).join("");
        sEl.title = sum.map(([k, v]) => k + ": " + v).join(" \u00b7 ");
      }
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
        const v = engines.length
          ? engines.map(([k, E]) => fmtC(E.tokens) + (engines.length > 1 ? " " + esc(k) : "")).join(" \u00b7 ")
          : fmtC(c.spend.tokens || 0);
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
      if (epicSel) {
        fillSelect(epicSel, epics, "\u042d\u043f\u0438\u043a: \u0432\u0441\u0435");
        if (K.epic && epics.includes(K.epic)) epicSel.value = K.epic;
        K.epic = epicSel.value;
      }
      if (assigneeSel) {
        fillSelect(assigneeSel, assignees, "\u0423\u0437\u0435\u043b: \u0432\u0441\u0435", (v) => (v === "null" ? "\u0437\u0430\u043a\u0440\u044b\u0442\u0430" : v));
        if (K.assignee && assignees.includes(K.assignee)) assigneeSel.value = K.assignee;
        K.assignee = assigneeSel.value;
      }
      if (prioSel) {
        fillSelect(prioSel, prios, "\u041f\u0440\u0438\u043e\u0440\u0438\u0442\u0435\u0442: \u0432\u0441\u0435");
        if (K.priority && prios.includes(K.priority)) prioSel.value = K.priority;
        K.priority = prioSel.value;
      }
      saveK();

      const filtered = bdApply(bdBase(cards));
      const filterActive = K.q.trim() || K.epic || K.assignee || K.priority || K.goal || K.route || K.rdy;
      const kFoundEl = document.getElementById("kFound");
      if (kFoundEl) kFoundEl.textContent = K.q.trim() ? t("board.found", { n: filtered.length }) : (filterActive ? `\u041d\u0430\u0439\u0434\u0435\u043d\u043e: ${filtered.length} \u0438\u0437 ${cards.length}` : "");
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
        ? `<div class="sub">${esc(dt("eco.l2.unknownSeg", "unknown (no number)"))}: ${fmt(unkAttempts)} · ${esc(dt("eco.l2.measuredShare", "{pct}% measured", { pct: measuredPct }))}</div>`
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
      return rows.map((r, i) => dashHBar(r.model, r.cards || 0, max, `${fmt(r.cards || 0)} · ${fmt(r.attempts || 0)}`, DASH_PALETTE[i % DASH_PALETTE.length])).join("");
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
          <div class="sub">${fmt((cat.items || []).length)} ${esc(dt("dash.widget.interviewFiles", "files"))} · ${cat.hasCustom ? esc(dt("dash.widget.hasCustom", "includes custom user files")) : esc(dt("dash.widget.noCustom", "no custom files"))}</div>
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
      return rows.map((g, i) => dashHBar(g.name, g.nodes || 0, max, `${fmt(g.nodes || 0)} · ${fmt(g.edges || 0)}`, DASH_PALETTE[i % DASH_PALETTE.length])).join("");
    }

    function dashGoalsWidgetHtml(data, stats) {
      const goals = Array.isArray(data?.project?.goals) ? data.project.goals : (Array.isArray(stats?.goals) ? stats.goals : []);
      if (!goals.length) return dashEmpty(dt("dash.widget.noGoals", "No goals data"));
      const rows = goals.slice().filter((g) => (g.cards || 0) > 0).sort((a, b) => (b.pct || 0) - (a.pct || 0));
      if (!rows.length) return dashEmpty(dt("dash.widget.noGoalCards", "Goals have no cards yet"));
      return rows.map((g) => {
        const pct = g.pct != null ? g.pct : (g.cards ? Math.round((g.done / g.cards) * 100) : 0);
        const st = STATUS_BY_KEY && STATUS_BY_KEY[g.status] ? STATUS_BY_KEY[g.status].label : (g.status || "open");
        return dashHBar(g.code || g.label, pct, 100, `${fmt(g.done || 0)}/${fmt(g.cards || 0)} · ${pct}% · ${esc(st)}`, pct >= 80 ? "var(--st-done)" : (pct >= 35 ? "#38bdf8" : "var(--st-progress)"));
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
          <div class="sub" style="margin-top:8px">${esc(dt("dash.widget.returns", "Returns"))}: ${fmt(s.totalReturns || 0)} · ${esc(dt("dash.widget.chains", "Chains"))}: ${fmt(s.chainCount || 0)}</div>
        </div>
        <div>
          <div class="sub">${esc(dt("dash.widget.stepsByNode", "History steps by node"))}</div>${nodeHtml}
          <div class="sub" style="margin-top:8px">${esc(dt("dash.widget.plumb", "Plumb fit"))}: ${fmt(plumbPass)}/${fmt(plumbTot)} · ${plumbPct}%</div>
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
        return `<div class="mat-row-x"><span>${esc(b.id)}</span><span class="sub">${fmt(toc)} ${esc(dt("dash.maturity.pages", "pages"))}${unl ? ` · ${fmt(unl)} ${esc(dt("dash.widget.unlisted", "unlisted"))}` : ""}${miss ? ` · ${fmt(miss)} ${esc(dt("dash.widget.missing", "Missing"))}` : ""}</span></div>`;
      }).join("");
      const archHtml = arch
        ? `<div class="sub" style="margin-top:8px">${esc(dt("dash.maturity.archivist", "Archivist"))}: ${esc(dt("dash.widget.queue", "queue"))} ${fmt(arch.queueLength != null ? arch.queueLength : (arch.pendingAcceptCount || 0))}${arch.declaredAcceptCount != null && arch.declaredAcceptCount !== arch.queueLength ? ` (${esc(dt("dash.widget.declared", "declared"))} ${fmt(arch.declaredAcceptCount)})` : ""} · ${esc(dt("dash.widget.drafts", "drafts"))} ${fmt(arch.draftsCount || 0)}</div>`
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
        row(dt("dash.widget.cycles", "Cycles in journal"), `${fmt(cyclesTotal)}${journal.numberedByEpic ? ` · ${esc(dt("dash.journal.numberedByEpic", "cycle numbers repeat per epic"))}` : ""}`),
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
      const topEl = document.getElementById("dashTop");
      if (!el || !topEl) return;
      const cards = data?.cards || [];
      const stats = statsFor(data, cards);
      lastStats = stats;
      const savedScroll = el.scrollTop;

      topEl.innerHTML = `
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
        c.completedAt ? `\u0437\u0430\u043a\u0440\u044b\u0442\u0430 ${esc(String(c.completedAt).slice(0, 16).replace("T", " "))}` : ""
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
      body.innerHTML = modalViewHtml(c || {});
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
      if (openCode || modalView) {
        document.getElementById("modalOverlay").hidden = false;
        if (openCode) ensureDetail(openCode);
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

