    // ---- forma (engine catalog, loaded on demand via read_text kind=forma) ----
    function formaSkillsHtml(skills) {
      if (skills === null || skills === undefined) return `<span class="dim" title="\u041a\u043b\u044e\u0447 \u0441\u043a\u0438\u043b\u043b\u043e\u0432 \u043d\u0435 \u0437\u0430\u0434\u0430\u043d \u0432 \u0444\u0430\u0439\u043b\u0435 \u0440\u043e\u043b\u0438">\u0441\u043a\u0438\u043b\u043b\u044b \u043d\u0435 \u0443\u043a\u0430\u0437\u0430\u043d\u044b</span>`;
      if (!skills.length) return `<span class="dim">—</span>`;
      return `<span class="tags">${skills.map((s) => `<span class="tag">${esc(s)}</span>`).join("")}</span>`;
    }
    function formaConnectorsHtml(connectors) {
      if (!connectors || !connectors.length) return `<span class="dim">—</span>`;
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
          <dt>Tier</dt><dd>${r.tier ? esc(r.tier) : `<span class="dim">—</span>`}</dd>
          <dt>Effort</dt><dd>${r.effort ? esc(r.effort) : `<span class="dim">—</span>`}</dd>
          <dt>\u0421\u043a\u0438\u043b\u043b\u044b</dt><dd>${formaSkillsHtml(r.skills)}</dd>
          <dt>MCP</dt><dd>${formaConnectorsHtml(r.connectors)}</dd>
        </dl>
        ${formaRoleSpec(r)}
        ${clickable ? `<div class="role-open-hint">\u0420\u0435\u0437\u044e\u043c\u0435 \u0440\u043e\u043b\u0438 →</div>` : ""}
        <div class="dim2">${esc(r.file || "")} · \u0438\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442\u043e\u0432: ${r.toolCount ?? (r.tools ? r.tools.length : 0)}</div>
      </div>`;
    }
    function formaRunNoteHtml(note) {
      if (!note) return "";
      if (typeof note === "object") {
        const dir = note.vars && note.vars.dir;
        const txt = dir ? `\u041a\u0430\u0442\u0430\u043b\u043e\u0433 \u0440\u043e\u043b\u0435\u0439 Run: ${dir}` : (note.key === "fm.runNote.single" ? "\u0423 \u044d\u0442\u043e\u0433\u043e \u0434\u0432\u0438\u0436\u043a\u0430 \u043d\u0435\u0442 \u043a\u0430\u0442\u0430\u043b\u043e\u0433\u0430 \u0440\u043e\u043b\u0435\u0439 Run — \u043e\u0434\u043d\u0430 \u0440\u043e\u043b\u044c run." : String(note.key || ""));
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
        <p style="font-size:12px;line-height:1.6"><b>\u041f\u0440\u043e\u0435\u043a\u0442:</b> ${plugins.project && plugins.project.length ? `<span class="tags">${plugins.project.map(row).join("")}</span>` : `<span class="dim">—</span>`}</p>
        <p class="dim" style="font-size:12px">\u041f\u043e\u043b\u044c\u0437\u043e\u0432\u0430\u0442\u0435\u043b\u044c\u0441\u043a\u0438\u0435 \u043f\u043b\u0430\u0433\u0438\u043d\u044b \u043d\u0435 \u043f\u0435\u0440\u0435\u0447\u0438\u0441\u043b\u044f\u044e\u0442\u0441\u044f \u043f\u043e\u0438\u043c\u0435\u043d\u043d\u043e: ${plugins.user ? plugins.user.length : 0} \u0448\u0442.</p>
      </section>`;
    }
    const FORMA_NODES = ["Intent", "Spec", "Kit", "Run", "Core"];
    const FORMA_PRESET_ORDER = ["default", "tier2", "tier3", "custom"];
    const FORMA_PRESET_LABELS = { default: "\u0412\u0430\u0440\u0438\u0430\u043d\u0442 1 · default", tier2: "\u0412\u0430\u0440\u0438\u0430\u043d\u0442 2 · tier2", tier3: "\u0412\u0430\u0440\u0438\u0430\u043d\u0442 3 · tier3", custom: "\u041a\u0430\u0441\u0442\u043e\u043c\u043d\u044b\u0439 · custom" };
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
          <div class="tile hero"><div class="lbl">\u041c\u043e\u0434\u0435\u043b\u0435\u0439 \u0432 \u0440\u0435\u0435\u0441\u0442\u0440\u0435</div><div class="num">${fmt(arsenal.totalRows || 0)}</div><div class="sub">\u0441\u0442\u0440\u043e\u043a · ${esc(arsenal.source || "")}${arsenal.updated ? " · \u043e\u0431\u043d\u043e\u0432\u043b\u0451\u043d " + esc(arsenal.updated) : ""}</div></div>
          <div class="tile"><div class="lbl">\u0423\u043d\u0438\u043a\u0430\u043b\u044c\u043d\u044b\u0445 \u0430\u0434\u0440\u0435\u0441\u043e\u0432</div><div class="num">${fmt(arsenal.uniqueAddresses || 0)}</div><div class="sub">\u0434\u043e\u0441\u0442\u0443\u043f\u043d\u043e ${fmt(arsenal.available || 0)} · \u043d\u0435\u0442 ${fmt(arsenal.absent || 0)}</div></div>
          <div class="tile"><div class="lbl">\u041f\u0440\u0430\u0439\u0441 OpenCode Go</div><div class="num">${fmt(go.entries || 0)}</div><div class="sub">\u043c\u043e\u0434\u0435\u043b\u0435\u0439${go.freeEntries ? ` · \u0431\u0435\u0441\u043f\u043b\u0430\u0442\u043d\u043e ${fmt(go.freeEntries)}` : ""}${go.fetchedAt ? " · " + esc(String(go.fetchedAt).slice(0, 10)) : ""}</div></div>
          <div class="tile"><div class="lbl">\u041a\u043b\u044e\u0447\u0435\u0439 \u0437\u0430\u0434\u0430\u043d\u043e</div><div class="num">${fmt(keySet)}<span style="font-size:14px;color:var(--muted)"> / ${fmt((arsenal.envKeys || []).length)}</span></div><div class="sub">\u043f\u043e \u0438\u043c\u0435\u043d\u0430\u043c \u0438\u0437 .env, \u0431\u0435\u0437 \u0437\u043d\u0430\u0447\u0435\u043d\u0438\u0439 · \u043f\u0440\u043e\u0432\u0430\u0439\u0434\u0435\u0440\u043e\u0432 \u0441 \u043a\u043b\u044e\u0447\u043e\u043c: ${fmt(provSet)}</div></div>
        </div>`;
      const cards = (arsenal.providers || []).map((p) => {
        const st = formaProvStatus(p);
        const models = (p.models || []).map((m) => `<span class="code">${esc(m)}</span>`).join("<br>");
        const usable = (p.available || 0) > 0 && (p.envSet !== false) && p.status !== "unavailable" && p.status !== "asleep";
        return `<div class="prov-card">
          <h4>${esc(p.title || p.id)}</h4>
          <div class="prov-kind">${esc(p.kind || "")}${p.plan && p.plan !== "unknown" ? " · " + esc(p.plan) : ""}${p.hostname ? " · " + esc(p.hostname) : ""}${p.protocol ? " · " + esc(p.protocol) : ""}</div>
          <span class="prov-status ${st.cls}">${esc(st.text)}</span>
          <div class="prov-models">
            <b>${fmt(p.unique || 0)}</b> \u043c\u043e\u0434\u0435\u043b\u0435\u0439 \u0432 \u0430\u0440\u0441\u0435\u043d\u0430\u043b\u0435 (${fmt(p.available || 0)} \u0434\u043e\u0441\u0442\u0443\u043f\u043d\u043e)${usable ? " · \u043c\u043e\u0436\u043d\u043e \u0438\u0441\u043f\u043e\u043b\u044c\u0437\u043e\u0432\u0430\u0442\u044c" : ""}<br>
            ${p.defaultModel ? `\u0434\u0435\u0444\u043e\u043b\u0442: <span class="code">${esc(p.defaultModel)}</span><br>` : ""}
            ${models || `<span class="dim">${esc(p.note || "\u043c\u043e\u0434\u0435\u043b\u0435\u0439 \u0432 \u0440\u0435\u0435\u0441\u0442\u0440\u0435 \u043d\u0435\u0442")}</span>`}
            ${p.note && models ? `<br><span class="dim">${esc(p.note)}</span>` : ""}
          </div>
        </div>`;
      }).join("");
      return `
        <div class="sec-title" style="margin-top:0">\u0410\u0440\u0441\u0435\u043d\u0430\u043b · \u043f\u0440\u043e\u0432\u0430\u0439\u0434\u0435\u0440\u044b \u0438 API</div>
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
          Executor: { default: "gemini-flash-lite", tier2: "openrouter:deepseek/deepseek-v4-flash", tier3: "subq:subq-savant-1.4", custom: "task_profiles.executor" },
          Describer: { default: "opencode/subq-savant-1.4-free", tier2: "opencode-go/hy4-flash", tier3: "gemini-flash-lite", custom: "task_profiles.asset-describer" },
          Broker: { default: "openrouter:deepseek/deepseek-v4-flash", tier2: "opencode-go/deepseek-v4.1-flash", tier3: "gemini-flash-lite", custom: "task_profiles.broker" },
          Archivist: { default: "opencode/subq-savant-1.4", tier2: "subq:subq-savant-1.4", tier3: "gemini-4-hydrogen", custom: "task_profiles.archivist" }
        };
        const MATRIX_ALL_NODES = [...FORMA_NODES, "Plumb", "Executor", "Describer", "Broker", "Archivist"];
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
          return `<th class="${isOn ? "active-col" : ""}"><button type="button" class="preset-head-btn" data-forma-preset-detail="${esc(key)}" title="\u041f\u043e\u0434\u043f\u0438\u0441\u043a\u0430 \u0438 \u0440\u0435\u0441\u0443\u0440\u0441 \u043f\u043e \u0434\u0435\u0441\u044f\u0442\u0438 \u0443\u0437\u043b\u0430\u043c \u0438 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u0430\u043c">${esc(FORMA_PRESET_LABELS[k] || k)}${isOn ? ` <span class="on-badge">\u0410\u041a\u0422\u0418\u0412\u0415\u041d</span>` : ""}<br><span style="text-transform:none;letter-spacing:0;font-weight:400">${esc(variant.label || "")}</span><span class="preset-open-hint">\u043f\u043e\u0434\u0440\u043e\u0431\u043d\u0435\u0435 ▸</span></button></th>`;
        }).join("");
        const body = MATRIX_ALL_NODES.map((node, idx) => {
          const cells = cols.map((k) => {
            const key = cur.engine + "|" + k;
            const txt = (mergedNodesFor(k)[node] || "—");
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
      const ALL_NODES = [...FORMA_NODES, "Plumb", "Executor", "Describer", "Broker", "Archivist"];
      const rows = ALL_NODES.map((node) => {
        const raw = ((item.nodes || {})[node] || "—");
        const serverD = item.nodeDetails && item.nodeDetails[node] ? item.nodeDetails[node] : null;
        const d = serverD && (serverD.model || serverD.address || serverD.plan) ? serverD : presetNodeFallback(item, node, raw);
        const modelText = d.address || d.model || raw;
        const go = d.goCost;
        const goText = go ? `<br><span class="dim" style="font-size:11px">Go: \u0432\u0445\u043e\u0434 ${go.input == null ? "—" : "$" + go.input} · \u043a\u044d\u0448 ${go.cache == null ? "—" : "$" + go.cache} · \u0432\u044b\u0445\u043e\u0434 ${go.output == null ? "—" : "$" + go.output} /1M</span>` : "";
        const providerText = [d.provider, d.engine && d.engine !== d.provider ? d.engine : ""].filter(Boolean).join(" · ");
        return `<tr><td class="node">${esc(node)}</td><td><span class="code">${esc(modelText)}</span>${d.note ? `<br><span class="dim" style="font-size:11px">${esc(d.note)}</span>` : ""}${d.raw && d.raw !== modelText ? `<br><span class="dim" style="font-size:11px">${esc(d.raw)}</span>` : ""}</td><td>${esc(d.effort || "—")}</td><td>${esc(d.plan || d.subscription || "unknown")}</td><td>${esc(d.resource || "unknown")}${providerText ? `<br><span class="dim" style="font-size:11px">${esc(providerText)}</span>` : ""}</td><td>${esc(d.priceClass || d.price_class || "unknown")}</td><td>${esc(d.caps || "unknown")}${goText}</td></tr>`;
      }).join("");
      const variantLabel = FORMA_PRESET_LABELS[item.variant] || item.variant;
      return `
        <h2>${esc(item.title)} · ${esc(variantLabel)}${item.active ? ` <span style="display:inline-block;background:rgba(76,194,126,0.25);color:var(--st-done);font-size:10px;font-weight:700;border-radius:999px;padding:1px 7px;margin-left:6px;text-transform:none;letter-spacing:0">\u0410\u041a\u0422\u0418\u0412\u0415\u041d</span>` : ""}</h2>
        <p class="dim" style="font-size:12px;margin:0 0 10px">\u0414\u0432\u0438\u0436\u043e\u043a: ${esc(item.title)}${item.enginePlan ? ` · \u043f\u043b\u0430\u043d \u0434\u0432\u0438\u0436\u043a\u0430: ${esc(item.enginePlan)}` : ""}${item.label ? ` · ${esc(item.label)}` : ""}</p>
        <div class="matrix-wrap"><table class="matrix-table" style="min-width:760px"><thead><tr><th>\u0423\u0437\u0435\u043b</th><th>\u041c\u043e\u0434\u0435\u043b\u044c</th><th>Effort</th><th>\u041f\u043e\u0434\u043f\u0438\u0441\u043a\u0430 / \u043f\u043b\u0430\u043d</th><th>\u0420\u0435\u0441\u0443\u0440\u0441 / \u043f\u0440\u043e\u0432\u0430\u0439\u0434\u0435\u0440</th><th>\u041a\u043b\u0430\u0441\u0441 \u0446\u0435\u043d\u044b</th><th>Caps</th></tr></thead><tbody>${rows}</tbody></table></div>
        <p class="dim" style="font-size:11.5px">\u0418\u0441\u0442\u043e\u0447\u043d\u0438\u043a: project/config/models.json (models[] + engines[]) \u0438 .zcode/.state/go-cost-models.json. \u041a\u043b\u0430\u0441\u0441 \u0446\u0435\u043d\u044b — \u043f\u043e\u0440\u044f\u0434\u043a\u043e\u0432\u044b\u0439 (subscription | metered | external | unknown), \u043d\u0435 \u0434\u043e\u043b\u043b\u0430\u0440\u044b; caps — \u043c\u0435\u0441\u044f\u0447\u043d\u044b\u0435 \u043f\u043e\u0442\u043e\u043b\u043a\u0438 OpenCode Go, \u0433\u0434\u0435 \u0435\u0441\u0442\u044c \u0432 \u043f\u0440\u0430\u0439\u0441\u0435, \u0438\u043d\u0430\u0447\u0435 unknown.</p>`;
    }
    function openPresetDetail(key) {
      const item = formaPresetIndex[key];
      if (!item) return;
      openPresetKey = key;
      openCode = null;
      openRoleKey = null;
      document.getElementById("modalCode").textContent = `${item.title} · ${FORMA_PRESET_LABELS[item.variant] || item.variant}`;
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
          cls = { groupOrder: 1, subOrder: 0, groupLabel: "1. ZAI (\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430)", plan: planRaw && planLow !== "unknown" ? planRaw : "ZAI Coding Plan", priceClass: "subscription", verified: "\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430 ZAI · \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d\u0430" };
        } else if (planLow.includes("opencode") || eng === "opencode" || eng === "dsh" || addr.startsWith("opencode-go") || addr.startsWith("opencode/")) {
          cls = { groupOrder: 2, subOrder: 0, groupLabel: "2. OpenCode (\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430)", plan: "OpenCode Go", priceClass: "subscription", verified: "\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430 OpenCode Go · \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d\u0430" };
        } else if (eng === "antigravity" || eng === "agents" || eng === "gemini" || addr.startsWith("antigravity/") || addr.startsWith("agents/") || addr.startsWith("gemini-")) {
          cls = { groupOrder: 3, subOrder: 0, groupLabel: "3. Google (Antigravity)", plan: "Google (Antigravity)", priceClass: "subscription", verified: "\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430 Google · \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d\u0430" };
        } else if (eng === "openrouter" || addr.startsWith("openrouter:")) {
          cls = { groupOrder: 4, subOrder: 0, groupLabel: "4. OpenRouter (API)", plan: "OpenRouter API", priceClass: "external", verified: hasKey("OPENROUTER_API_KEY") ? "OPENROUTER_API_KEY · \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d" : "OPENROUTER_API_KEY · \u043d\u0435 \u0437\u0430\u0434\u0430\u043d" };
        } else if (eng === "typesafe" || addr.startsWith("typesafe:")) {
          cls = { groupOrder: 5, subOrder: 1, groupLabel: "5. \u041f\u0440\u044f\u043c\u044b\u0435 API (.env)", plan: "TypeSafe API", priceClass: "external", verified: hasKey("TYPESAFE_API_KEY") ? "TYPESAFE_API_KEY · \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d" : "TYPESAFE_API_KEY · \u043d\u0435 \u0437\u0430\u0434\u0430\u043d" };
        } else if (eng === "subq" || addr.startsWith("subq:")) {
          cls = { groupOrder: 5, subOrder: 2, groupLabel: "5. \u041f\u0440\u044f\u043c\u044b\u0435 API (.env)", plan: "SubQ API", priceClass: "external", verified: hasKey("SUBQ_API_KEY") ? "SUBQ_API_KEY · \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d" : "SUBQ_API_KEY · \u043d\u0435 \u0437\u0430\u0434\u0430\u043d" };
        } else if (eng === "deepseek" || addr.startsWith("deepseek/")) {
          cls = { groupOrder: 5, subOrder: 3, groupLabel: "5. \u041f\u0440\u044f\u043c\u044b\u0435 API (.env)", plan: "DeepSeek API", priceClass: "metered", verified: hasKey("DEEPSEEK_API_KEY") ? "DEEPSEEK_API_KEY · \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d" : "DEEPSEEK_API_KEY · \u043d\u0435 \u0437\u0430\u0434\u0430\u043d" };
        } else if (eng === "tokenator" || addr.startsWith("tokenator:")) {
          cls = { groupOrder: 5, subOrder: 4, groupLabel: "5. \u041f\u0440\u044f\u043c\u044b\u0435 API (.env)", plan: "Tokenator API", priceClass: "metered", verified: hasKey("TOKENATOR_API_KEY") ? "TOKENATOR_API_KEY · \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d" : "TOKENATOR_API_KEY · \u043d\u0435 \u0437\u0430\u0434\u0430\u043d" };
        } else if (eng === "qwen" || addr.startsWith("qwen/") || addr.startsWith("qwen-subscription/")) {
          cls = { groupOrder: 5, subOrder: 5, groupLabel: "5. \u041f\u0440\u043e\u0447\u0438\u0435 \u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0438 / API", plan: "Qwen (\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430)", priceClass: "subscription", verified: "\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430 Qwen · \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d\u0430" };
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
      const priceLabel = (pc) => ({ subscription: "\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430", metered: "metered · \u043f\u043e \u0442\u043e\u043a\u0435\u043d\u0430\u043c", external: "external · \u0432\u043d\u0435\u0448\u043d\u0438\u0439 API", unknown: "unknown" }[String(pc || "unknown").toLowerCase()] || String(pc || "unknown"));
      const rowHtml = (m, i) => {
        const plan = String(m.plan || m.subscription || m.resource || "unknown");
        const priceClass = String(m.priceClass || m.price_class || "unknown");
        const resource = m.resource && String(m.resource) !== plan ? `<br><span class="dim" style="font-size:11px">${esc(m.resource)}</span>` : "";
        const providerBits = [m.provider, m.engine, m.transport].filter(Boolean).filter((v, idx, arr) => arr.indexOf(v) === idx).join(" · ");
        const kindTxt = String(m.kind || "unknown");
        const tierTxt = String(m.tier || "unknown");
        const strengthsTxt = String(m.strengths || "").trim();
        const descFallback = `${kindTxt === "unknown" ? "\u041c\u043e\u0434\u0435\u043b\u044c" : "\u041c\u043e\u0434\u0435\u043b\u044c (" + kindTxt + ")"} · tier ${tierTxt}${strengthsTxt && strengthsTxt !== "unknown" ? " · \u0441\u0438\u043b\u044c\u043d\u044b\u0435 \u0441\u0442\u043e\u0440\u043e\u043d\u044b: " + strengthsTxt : ""} — \u0438\u0441\u043f\u043e\u043b\u044c\u0437\u0443\u0439\u0442\u0435 \u0434\u043b\u044f \u0437\u0430\u0434\u0430\u0447 \u0435\u0451 \u043f\u0440\u043e\u0444\u0438\u043b\u044f \u0438\u0437 \u043a\u043e\u043b\u043e\u043d\u043a\u0438 «\u0425\u0430\u0440\u0430\u043a\u0442\u0435\u0440\u0438\u0441\u0442\u0438\u043a\u0438».`;
        const desc = String(m.description || "").trim() || descFallback;
        const rates = m.goCost || m.rates || null;
        const ratesTxt = rates ? `<br><span class="dim" style="font-size:11px">\u043f\u0440\u0430\u0439\u0441: \u0432\u0445\u043e\u0434 ${rates.input == null ? "—" : "$" + rates.input} · \u043a\u044d\u0448 ${rates.cache == null ? "—" : "$" + rates.cache} · \u0432\u044b\u0445\u043e\u0434 ${rates.output == null ? "—" : "$" + rates.output} /1M</span>` : "";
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
      const tableHtml = rows.length ? `<div class="matrix-wrap"><table class="matrix-table" style="min-width:1080px"><thead><tr><th>№</th><th>\u041f\u043e\u0434\u043f\u0438\u0441\u043a\u0430</th><th>\u041c\u043e\u0434\u0435\u043b\u044c</th><th>\u041e\u043f\u0438\u0441\u0430\u043d\u0438\u0435</th><th>\u0425\u0430\u0440\u0430\u043a\u0442\u0435\u0440\u0438\u0441\u0442\u0438\u043a\u0438</th></tr></thead><tbody>${rows.map(rowHtml).join("")}</tbody></table></div>` : `<div class="empty">\u0414\u043e\u0441\u0442\u0443\u043f\u043d\u044b\u0445 \u043c\u043e\u0434\u0435\u043b\u0435\u0439 \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u043e: models.json \u0431\u0435\u0437 \u0441\u0442\u0440\u043e\u043a \u0441\u043e \u0441\u0442\u0430\u0442\u0443\u0441\u043e\u043c «available» (\u0431\u0435\u0437 qoder)</div>`;
      return `
        ${formaArsenalHtml(arsenal)}
        <div class="sec-title">\u041c\u043e\u0434\u0435\u043b\u0438 \u0411\u0440\u043e\u043a\u0435\u0440\u0430 · ${rows.length}</div>
        <p class="dim" style="font-size:12.5px;margin:0 0 10px">\u0422\u0430\u0431\u043b\u0438\u0446\u0430 \u0411\u0440\u043e\u043a\u0435\u0440\u0430: \u0442\u043e\u043b\u044c\u043a\u043e \u0434\u043e\u0441\u0442\u0443\u043f\u043d\u044b\u0435/\u0438\u0441\u043f\u043e\u043b\u044c\u0437\u0443\u0435\u043c\u044b\u0435 \u043c\u043e\u0434\u0435\u043b\u0438 \u043f\u0440\u043e\u0435\u043a\u0442\u0430 — \u0441\u0442\u0440\u043e\u043a\u0438 «available» \u0438\u0437 project/config/models.json (\u0432\u043a\u043b\u044e\u0447\u0430\u044f \u043f\u043e\u0434\u043f\u0438\u0441\u043d\u044b\u0435, \u0431\u0435\u0437 qoder), \u043f\u043b\u044e\u0441 \u0431\u0435\u0441\u043f\u043b\u0430\u0442\u043d\u044b\u0435 \u043c\u043e\u0434\u0435\u043b\u0438 OpenCode Go \u0438\u0437 .zcode/.state/go-cost-models.json (\u043d\u0430\u043f\u0440\u0438\u043c\u0435\u0440 opencode-go/muse-ember-1.1-free). \u041a\u043b\u0430\u0441\u0441 \u0446\u0435\u043d\u044b \u0432 \u043a\u043e\u043b\u043e\u043d\u043a\u0435 «\u041f\u043e\u0434\u043f\u0438\u0441\u043a\u0430» — \u043f\u043e\u0440\u044f\u0434\u043a\u043e\u0432\u044b\u0439 (\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430 / metered / external), \u043d\u0435 \u0434\u043e\u043b\u043b\u0430\u0440\u044b; \u0442\u043e\u0447\u043d\u044b\u0439 \u043f\u0440\u0430\u0439\u0441, strengths, \u0443\u0440\u043e\u0432\u043d\u0438 \u0443\u0441\u0438\u043b\u0438\u0439 \u0438 \u043b\u0438\u043c\u0438\u0442\u044b/\u043a\u043e\u043d\u0442\u0435\u043a\u0441\u0442 — \u0432 \u043a\u043e\u043b\u043e\u043d\u043a\u0435 «\u0425\u0430\u0440\u0430\u043a\u0442\u0435\u0440\u0438\u0441\u0442\u0438\u043a\u0438», \u0433\u0434\u0435 \u043e\u043d\u0438 \u0438\u0437\u0432\u0435\u0441\u0442\u043d\u044b \u0438\u0437 \u0440\u0435\u0435\u0441\u0442\u0440\u0430.</p>
        ${tableHtml}
        <p class="dim" style="font-size:11.5px">\u0418\u0441\u0442\u043e\u0447\u043d\u0438\u043a: project/config/models.json (models[], status «available», \u0431\u0435\u0437 qoder) \u0438 .zcode/.state/go-cost-models.json (\u0431\u0435\u0441\u043f\u043b\u0430\u0442\u043d\u044b\u0435 \u043f\u043e\u0434\u043f\u0438\u0441\u043d\u044b\u0435 \u043c\u043e\u0434\u0435\u043b\u0438 Go). «unknown» \u0437\u043d\u0430\u0447\u0438\u0442, \u0447\u0442\u043e \u0438\u0441\u0442\u043e\u0447\u043d\u0438\u043a \u044d\u0442\u043e\u0433\u043e \u043f\u043e\u043b\u044f \u043d\u0435 \u0434\u0430\u0451\u0442, — \u043d\u0435 \u0432\u044b\u0434\u0443\u043c\u043a\u0430.</p>`;
    }
    // AGENTS.md §1 values arrive in English; the locale dictionary carries every one of them (all five nodes).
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
    // Column order (kit): Node → Judges → Collapses into (degradation) → Decides the next cycle.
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
              description: `${label} (${eng.title}) — ${spec || "\u0430\u043a\u0442\u0438\u0432\u043d\u044b\u0439 \u0443\u0437\u0435\u043b"}`
            });
          }
        }
        const HELPER_NODES = [
          { name: "Plumb", file: "plumb.md", model: "typesafe:jev-latest", tier: "light", effort: "low", skills: ["caveman"], description: "Plumb — role-fit and task-clarity scoring via /v1/systemone" },
          { name: "Executor", file: "executor.md", model: "gemini-flash-lite", tier: "light", effort: "low", skills: ["caveman"], description: "Executor — unified test/gate runner, Core dossiers, and knowledge graphs (suite | dossier | graph)" },
          { name: "Describer", file: "asset-describer.md", model: "opencode/subq-savant-1.4-free", tier: "light", effort: "low", skills: ["caveman"], description: "Describer — visual asset captioning and image descriptions" },
          { name: "Broker", file: "broker.md", model: "openrouter:deepseek/deepseek-v4-flash", tier: "light", effort: "low", skills: ["caveman"], description: "Broker — resource inventory, availability/latency checks, and price-vs-value" },
          { name: "Archivist", file: "archivist.md", model: "opencode/subq-savant-1.4", tier: "heavy", effort: "high", skills: ["caveman"], description: "Archivist — full-corpus documentation audit, deduplication, and structuring" }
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
        const ALL_NODE_ORDER = [...FORMA_NODES, "Plumb", "Executor", "Describer", "Broker", "Archivist"];
        const orderIdx = (n) => { const i = ALL_NODE_ORDER.indexOf(n.name); return i >= 0 ? i : 99; };
        nodes.sort((a, b) => orderIdx(a) - orderIdx(b));
        const cards = eng.rolesMissing
          ? `<div class="empty">\u041a\u0430\u0442\u0430\u043b\u043e\u0433 \u0440\u043e\u043b\u0435\u0439 \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d (${esc(eng.dir || "")})</div>`
          : `<div class="forma-grid">${nodes.map((r) => { const idx = formaRoleIndex.push({ engine: eng.title, row: r }) - 1; return formaRoleCard(r, idx); }).join("")}</div>`;
        return `<div class="sec-title">\u0423\u0437\u043b\u044b · ${esc(eng.title)} (${nodes.length})</div>${cards}`;
      }).join("");
      return `
        <p class="dim" style="font-size:12.5px;margin:0 0 10px">\u0420\u0435\u0436\u0438\u043c\u044b \u0438 \u043c\u043e\u0434\u0435\u043b\u0438 \u0434\u0435\u0441\u044f\u0442\u0438 \u0443\u0437\u043b\u043e\u0432 \u0438 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432 \u043f\u043e \u0434\u0432\u0438\u0436\u043a\u0430\u043c — \u0442\u0440\u0438 \u043f\u0440\u0435\u0441\u0435\u0442\u0430 \u0438 \u043a\u0430\u0441\u0442\u043e\u043c\u043d\u044b\u0439 \u0432\u0430\u0440\u0438\u0430\u043d\u0442 \u0438\u0437 \u043d\u0430\u0441\u0442\u0440\u043e\u0435\u043a \u043f\u0440\u043e\u0435\u043a\u0442\u0430, \u0430 \u0442\u0430\u043a\u0436\u0435 \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0438 \u0443\u0437\u043b\u043e\u0432 \u0438 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432.</p>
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
        <p class="dim" style="font-size:12.5px;margin:0 0 10px">\u041a\u0430\u0442\u0430\u043b\u043e\u0433 \u0440\u043e\u043b\u0435\u0439 Run \u0434\u0432\u0438\u0436\u043a\u0430 ${esc(cur.title)}: \u043c\u0438\u043d\u0438-\u0440\u0435\u0437\u044e\u043c\u0435 \u0441\u043e \u0441\u043f\u0435\u0446\u0438\u0430\u043b\u0438\u0437\u0430\u0446\u0438\u0435\u0439 «When to take» \u0438 \u0441\u043a\u0438\u043b\u043b\u0430\u043c\u0438 \u0438\u0437 frontmatter \u0440\u043e\u043b\u0438. \u041a\u043b\u0438\u043a \u043f\u043e \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0435 \u043e\u0442\u043a\u0440\u044b\u0432\u0430\u0435\u0442 \u043f\u043e\u043b\u043d\u043e\u0435 \u0440\u0435\u0437\u044e\u043c\u0435 \u0440\u0430\u0431\u043e\u0442\u043d\u0438\u043a\u0430: \u0447\u0442\u043e \u0431\u0435\u0440\u0451\u0442, \u0447\u0442\u043e \u043d\u0435 \u0431\u0435\u0440\u0451\u0442, \u0438\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442\u044b, MCP, \u0433\u0440\u0430\u043d\u0438\u0446\u044b.</p>
        ${formaEngineChipsHtml(engines, cur)}
        ${formaRunNoteHtml(cur.runNote)}
        <div class="sec-title">\u0420\u043e\u043b\u0438 Run · ${(cur.runRoles || []).length}</div>
        ${cards ? `<div class="role-grid">${cards}</div>` : `<div class="empty">\u0420\u043e\u043b\u0435\u0439 Run \u043d\u0435\u0442</div>`}`;
    }
    function renderFormaRoutes(forma) {
      const extra = forma.extra || null;
      const reg = (extra && extra.routes) || {};
      const routes = (reg.routes && reg.routes.length ? reg.routes : Object.keys(ROUTE_NAMES).filter((k) => k.startsWith("route-")).map((k) => ({ code: k, key: "", name: ROUTE_NAMES[k], desc: "" })));
      const overs = (reg.overs && reg.overs.length ? reg.overs : Object.keys(ROUTE_NAMES).filter((k) => k.startsWith("over-")).map((k) => ({ code: k, key: "", name: ROUTE_NAMES[k], desc: "" })));
      const row = (r) => `<tr><td class="node">${esc(r.code)}</td><td>${r.key ? `<span class="code">${esc(r.key)}</span>` : ""}</td><td><b>${esc(r.name || ROUTE_NAMES[r.code] || "")}</b></td><td>${esc(r.desc || "")}</td></tr>`;
      return `
        <p class="dim" style="font-size:12.5px;margin:0 0 10px">\u041c\u0430\u0440\u0448\u0440\u0443\u0442\u044b \u0438 \u043e\u0432\u0435\u0440\u043b\u0435\u0438 \u043f\u0440\u043e\u0442\u043e\u043a\u043e\u043b\u0430 — \u0440\u0435\u0435\u0441\u0442\u0440 NAMES.md (\u043a\u043e\u0434 · \u043a\u043b\u044e\u0447 · \u0438\u043c\u044f · \u043a\u043e\u0433\u0434\u0430 \u0432\u044b\u0433\u043e\u0434\u0435\u043d). \u041f\u043e\u043b\u043d\u044b\u0439 \u0445\u043e\u0434 \u043a\u0440\u0443\u0433\u0430 — route-7; route-0…route-5 \u043e\u0442\u043a\u0440\u044b\u0432\u0430\u044e\u0442\u0441\u044f \u043e\u0434\u043e\u0431\u0440\u0435\u043d\u0438\u0435\u043c \u043f\u044f\u0442\u0438 \u043f\u043e\u043b\u0435\u0439 \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u043e\u043c.</p>
        <div class="sec-title">\u041c\u0430\u0440\u0448\u0440\u0443\u0442\u044b route-0…route-8</div>
        <div class="matrix-wrap"><table class="matrix-table"><thead><tr><th>\u041a\u043e\u0434</th><th>\u041a\u043b\u044e\u0447</th><th>\u0418\u043c\u044f</th><th>\u041a\u043e\u0433\u0434\u0430</th></tr></thead><tbody>${routes.map(row).join("")}</tbody></table></div>
        <div class="sec-title">\u041e\u0432\u0435\u0440\u043b\u0435\u0438 over-1…over-4</div>
        <div class="matrix-wrap"><table class="matrix-table"><thead><tr><th>\u041a\u043e\u0434</th><th>\u041a\u043b\u044e\u0447</th><th>\u0418\u043c\u044f</th><th>\u0427\u0442\u043e \u0437\u0430\u043c\u0435\u043d\u044f\u0435\u0442 / \u043a\u043e\u0433\u0434\u0430 \u0432\u044b\u0433\u043e\u0434\u0435\u043d</th></tr></thead><tbody>${overs.map((r) => `<tr><td class="node">${esc(r.code)}</td><td>${r.key ? `<span class="code">${esc(r.key)}</span>` : ""}</td><td><b>${esc(r.name || ROUTE_NAMES[r.code] || "")}</b></td><td>${r.replaces ? `<span class="dim">${esc(r.replaces)} · </span>` : ""}${esc(r.desc || "")}</td></tr>`).join("")}</tbody></table></div>`;
    }
    function renderNodeLawCard(item) {
      const badgeKind = item.kind === "helper" ? "\u041f\u043e\u043c\u043e\u0449\u043d\u0438\u043a" : "\u0423\u0437\u0435\u043b";
      const skills = (item.skills || []).length ? item.skills.map((s) => `<span class="tag">${esc(s)}</span>`).join("") : `<span class="dim">—</span>`;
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
            ${dList.length ? `<ul style="margin:0 0 0 16px;font-size:11.5px">${dList.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : `<div class="dim" style="font-size:11.5px">—</div>`}
          </div>
        </div>` : "";
      const onDemand = (item.onDemand || []).length ? `
        <h4>\u0423\u043f\u0440\u0430\u0432\u043b\u044f\u044e\u0449\u0438\u0435 \u0444\u0430\u0439\u043b\u044b \u043f\u043e \u0441\u043e\u0431\u044b\u0442\u0438\u044e · on-demand (${item.onDemand.length})</h4>
        ${item.onDemand.map((d) => d.body
          ? `<details class="law-acc"><summary><span><code>${esc(d.name)}</code>${d.heading ? ` — ${esc(d.heading)}` : ""}</span><span class="law-meta"><span class="code">${esc(d.file)}</span></span></summary><div class="law-acc-body md">${mdToHtml(d.body)}</div></details>`
          : `<div class="node-row-x"><code>${esc(d.file)}</code>${d.heading ? ` — ${esc(d.heading)}` : ""}</div>`).join("")}` : "";
      const secHtml = (item.sections || []).map((s) => `<h3>${esc(s.title)}</h3>${mdToHtml(s.body)}`).join("");
      const introHtml = item.intro ? mdToHtml(item.intro) : (item.description ? `<p>${esc(item.description)}</p>` : "");
      return `
        <details class="law-acc" open>
          <summary>
            <span>${esc(item.name)} <span class="law-badge">${esc(badgeKind)}</span>${item.omitClaudeMd ? ` <span class="law-badge iso">omitClaudeMd: true</span>` : ""}</span>
            <span class="law-meta">
              <span class="code">${esc(item.file || "")}</span>
              ${item.model && item.model !== "unknown" ? `<span>· ${esc(item.model)}</span>` : ""}
              ${item.effort && item.effort !== "unknown" ? `<span>· effort: ${esc(item.effort)}</span>` : ""}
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
          <div class="sec-title">\u041c\u0430\u0442\u0440\u0438\u0446\u0430 \u043a\u043e\u043d\u0441\u0442\u0440\u0443\u043a\u0442\u0438\u0432\u0430 vs \u0434\u0438\u0441\u0446\u0438\u043f\u043b\u0438\u043d\u044b · guard-matrix.json</div>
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
        <div class="sec-title">\u0416\u0451\u0441\u0442\u043a\u0438\u0435 \u0433\u0435\u0439\u0442\u044b \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u0430 \u0438 \u043f\u0440\u0430\u0432\u0438\u043b · .forma/rules/ (${enf.hardGuards.length})</div>
        <section class="panel" style="margin-bottom:12px">${enf.hardGuards.map((g) => `<div class="node-row-x" style="align-items:flex-start"><span class="code" style="min-width:250px">${esc(g.file)}</span><span style="flex:1;font-size:12px">${esc(g.summary)}</span></div>`).join("")}</section>` : "";
      const checksHtml = (enf.boardChecks || []).length ? `
        <div class="sec-title">\u041f\u043e\u0441\u0442-\u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0438 \u0434\u043e\u0441\u043a\u0438 \u0438 \u043f\u0440\u043e\u0442\u043e\u043a\u043e\u043b\u0430 · .forma/board/checks/ (${enf.boardChecks.length})</div>
        <details class="law-acc"><summary><span>\u0420\u0435\u0435\u0441\u0442\u0440 \u043f\u0440\u043e\u0432\u0435\u0440\u043e\u043a board/checks/index.cjs</span><span class="law-meta">${enf.boardChecks.length} \u043f\u0440\u043e\u0432\u0435\u0440\u043e\u043a</span></summary>
          <div class="law-acc-body">${enf.boardChecks.map((c) => `<div class="node-row-x" style="align-items:flex-start"><span class="code" style="min-width:210px">${esc(c.id)}</span><span style="flex:1;font-size:12px">${esc(c.summary)}</span></div>`).join("")}</div>
        </details>` : "";
      return matrixHtml + hooksHtml + hardHtml + checksHtml;
    }
    function renderOnDemandHtml(docs) {
      if (!docs || !docs.length) return "";
      return `
        <div class="sec-title">\u0412\u0441\u0435 \u0443\u043f\u0440\u0430\u0432\u043b\u044f\u044e\u0449\u0438\u0435 \u0444\u0430\u0439\u043b\u044b \u043f\u043e \u0441\u043e\u0431\u044b\u0442\u0438\u044e · on-demand (${docs.length})</div>
        <p class="dim" style="font-size:12px;margin:0 0 8px">\u0424\u0430\u0439\u043b\u044b \u0432 .claude/agents/on-demand/ \u0438 .agents/plugins/forma/agents/on-demand/, \u043a\u043e\u0442\u043e\u0440\u044b\u0435 \u0443\u0437\u043b\u044b \u043e\u0431\u044f\u0437\u0430\u043d\u044b \u043e\u0442\u043a\u0440\u044b\u0432\u0430\u0442\u044c \u043f\u043e \u043a\u043e\u043d\u043a\u0440\u0435\u0442\u043d\u043e\u043c\u0443 \u0441\u043e\u0431\u044b\u0442\u0438\u044e.</p>
        ${docs.map((d) => `<details class="law-acc"><summary><span><code>${esc(d.name)}</code> · ${esc(d.title)}</span><span class="law-meta"><span class="law-badge">${esc(d.owner)}</span> <span class="code">${esc(d.file)}</span></span></summary><div class="law-acc-body md">${mdToHtml(d.body)}</div></details>`).join("")}`;
    }
    function renderFormaLaws(forma) {
      const extra = forma.extra || null;
      // Law loads on demand (forma_law); the lite list payload has no extra.
      const law = textCache.formaLaw || (extra && extra.law) || { pairs: [], invariants: [], prohibitions: [], sections: [], nodeLaws: [], onDemandDocs: [], enforcement: null, engineRules: [] };
      const rules = (extra && extra.rules) || [];
      const filters = [
        { k: "all", label: "\u0412\u0441\u0451" },
        { k: "agents", label: "AGENTS.md (§1–§7)" },
        { k: "nodes", label: "5 \u0443\u0437\u043b\u043e\u0432 + on-demand" },
        { k: "helpers", label: "5 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432" },
        { k: "constructive", label: "\u041a\u043e\u043d\u0441\u0442\u0440\u0443\u043a\u0442\u0438\u0432 \u0438 \u0425\u0443\u043a\u0438" },
        { k: "ondemand", label: "On-demand (\u0432\u0441\u0435)" },
        { k: "project", label: "RULES.md \u0438 §8" }
      ];
      const filterChips = `<div class="chips">${filters.map((f) => `<button class="chip${formaLawFilter === f.k ? " on" : ""}" data-forma-law="${esc(f.k)}">${esc(f.label)}</button>`).join("")}</div>`;
      const show = (part) => formaLawFilter === "all" || formaLawFilter === part;

      const pairsHtml = pairsTableHtml(law.pairs);
      const invHtml = (law.invariants || []).length ? `
        <div class="sec-title">\u041f\u044f\u0442\u044c \u0438\u043d\u0432\u0430\u0440\u0438\u0430\u043d\u0442\u043e\u0432 Minimal Core</div>
        <section class="panel" style="margin-bottom:12px">${law.invariants.map((i) => `<div class="node-row-x"><span class="nid" style="flex:1">(${esc(i.n)}) ${esc(i.text)}</span></div>`).join("")}</section>` : "";

      const agentsSections = law.sections || [];
      const agentsSectionsHtml = agentsSections.length
        ? `<div class="sec-title">AGENTS.md · \u0417\u0430\u043a\u043e\u043d \u043f\u0440\u043e\u0442\u043e\u043a\u043e\u043b\u0430 (§1–§7)</div>
           ${law.intro ? `<section class="panel md" style="margin-bottom:10px">${mdToHtml(law.intro)}</section>` : ""}
           ${agentsSections.map((s) => `<details class="law-acc" open><summary><span>${esc(s.title)}</span><span class="law-meta">AGENTS.md</span></summary><div class="law-acc-body md">${mdToHtml(s.body)}</div></details>`).join("")}`
        : ((law.prohibitions || []).length ? `
          <div class="sec-title">\u0417\u0430\u043f\u0440\u0435\u0442\u044b 1–20 · AGENTS.md §5</div>
          <section class="panel" style="margin-bottom:12px">${law.prohibitions.map((p) => `<div class="node-row-x" style="align-items:flex-start"><span class="nid" style="width:26px;flex-shrink:0">${esc(p.n)}.</span><span style="flex:1;font-size:12px;line-height:1.5">${esc(p.text)}</span></div>`).join("")}</section>
          <p class="dim" style="font-size:12px">\u041f\u043e\u043b\u043d\u044b\u0435 \u0440\u0430\u0437\u0434\u0435\u043b\u044b AGENTS.md (§1–§7), on-demand \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u044b, \u043c\u0430\u0442\u0440\u0438\u0446\u0430 \u043a\u043e\u043d\u0441\u0442\u0440\u0443\u043a\u0442\u0438\u0432\u0430/\u0434\u0438\u0441\u0446\u0438\u043f\u043b\u0438\u043d\u044b \u0438 \u0442\u0435\u043a\u0441\u0442\u044b 5 \u0443\u0437\u043b\u043e\u0432 \u0438 5 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432 \u043f\u043e\u044f\u0432\u044f\u0442\u0441\u044f \u043f\u043e\u0441\u043b\u0435 \u043f\u0435\u0440\u0435\u0437\u0430\u043f\u0443\u0441\u043a\u0430 MCP-\u0441\u0435\u0440\u0432\u0435\u0440\u0430 FormaMind (\u0438\u043b\u0438 \u0432\u044b\u043a\u043b/\u0432\u043a\u043b \u043f\u043b\u0430\u0433\u0438\u043d\u0430).</p>` : "");

      let nodeLaws = (law.nodeLaws || []).slice();
      if (!nodeLaws.length && Array.isArray(forma.engines) && forma.engines.length) {
        const seen = new Set();
        const HELPER_NAMES = new Set(["Plumb", "Executor", "Describer", "Broker", "Archivist"]);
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
        <div class="sec-title">\u041f\u0440\u0430\u0432\u0438\u043b\u0430 \u0438 \u0437\u0430\u043a\u043e\u043d\u044b \u043f\u044f\u0442\u0438 \u0443\u0437\u043b\u043e\u0432 · ${mainNodes.length}</div>
        ${mainNodes.map(renderNodeLawCard).join("")}` : "";
      const helpersHtml = helperNodes.length ? `
        <div class="sec-title">\u041f\u0440\u0430\u0432\u0438\u043b\u0430 \u0438 \u0437\u0430\u043a\u043e\u043d\u044b \u043f\u044f\u0442\u0438 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432 · ${helperNodes.length}</div>
        ${helperNodes.map(renderNodeLawCard).join("")}` : "";
      const enfHtml = renderEnforcementHtml(law.enforcement);
      const odHtml = renderOnDemandHtml(law.onDemandDocs);

      const rulesHtml = rules.length ? `
        <div class="sec-title">\u041f\u0440\u043e\u0435\u043a\u0442\u043d\u044b\u0435 \u043f\u0440\u0430\u0432\u0438\u043b\u0430 · project/config/RULES.md</div>
        ${rules.map((s) => `<section class="panel" style="margin-bottom:12px"><h3>${esc(s.title)}</h3>${(s.items || []).map((it) => `<div class="node-row-x" style="align-items:flex-start"><span style="flex:1;font-size:12px;line-height:1.5">${esc(it)}</span></div>`).join("")}</section>`).join("")}` : "";
      const engineRules = law.engineRules || [];
      const engineRulesHtml = engineRules.length ? `
        <div class="sec-title">\u041f\u0440\u0430\u0432\u0438\u043b\u0430 \u0434\u0432\u0438\u0436\u043a\u043e\u0432 (§8) \u0438 \u043d\u0430\u043f\u043e\u043c\u0438\u043d\u0430\u043d\u0438\u044f · ${engineRules.length}</div>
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
        <p class="dim" style="font-size:12.5px;margin:0 0 10px">\u041f\u043e\u043b\u043d\u0430\u044f \u043a\u0430\u0440\u0442\u0430 \u0437\u0430\u043a\u043e\u043d\u0430 \u0431\u0435\u0437 \u0431\u0435\u043b\u044b\u0445 \u043f\u044f\u0442\u0435\u043d: AGENTS.md (§1–§7, \u041f\u044f\u0442\u044c \u043f\u0430\u0440, Minimal Core, \u0417\u0430\u043f\u0440\u0435\u0442\u044b 1–20), \u0432\u0441\u0435 5 \u0443\u0437\u043b\u043e\u0432 \u0438 5 \u043f\u043e\u043c\u043e\u0449\u043d\u0438\u043a\u043e\u0432 (\u043a\u043e\u043d\u0441\u0442\u0440\u0443\u043a\u0442\u0438\u0432\u043d\u044b\u0435 \u0441\u043a\u0440\u0438\u043f\u0442\u044b/\u0445\u0443\u043a\u0438 vs \u0434\u0438\u0441\u0446\u0438\u043f\u043b\u0438\u043d\u0430\u0440\u043d\u044b\u0435 \u043f\u0440\u0430\u0432\u0438\u043b\u0430), \u0432\u0441\u0435 31 on-demand \u0444\u0430\u0439\u043b, \u043c\u0430\u0442\u0440\u0438\u0446\u0430 guard-matrix.json, \u043f\u043e\u0434\u043a\u043b\u044e\u0447\u0451\u043d\u043d\u044b\u0435 \u0445\u0443\u043a\u0438, 34 \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0438 \u0434\u043e\u0441\u043a\u0438, RULES.md \u0438 §8.</p>
        ${filterChips}
        ${body}`;
    }
    function renderFormaSkills(forma) {
      const extra = forma.extra || null;
      const skills = (extra && extra.skills) || [];
      if (!skills.length) return `<div class="empty">\u0421\u043a\u0438\u043b\u043b\u044b \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u044b (.forma/skills/ \u0432 \u043f\u0430\u043f\u043a\u0435 \u043f\u0440\u043e\u0435\u043a\u0442\u0430)</div>`;
      return `
        <p class="dim" style="font-size:12.5px;margin:0 0 10px">\u0420\u0435\u0430\u043b\u044c\u043d\u044b\u0435 \u0441\u043a\u0438\u043b\u043b\u044b \u043f\u0440\u043e\u0435\u043a\u0442\u0430 \u0438\u0437 .forma/skills/ — \u043f\u043e \u043e\u0434\u043d\u043e\u043c\u0443 SKILL.md \u043d\u0430 \u043f\u0430\u043f\u043a\u0443, \u043e\u043f\u0438\u0441\u0430\u043d\u0438\u0435 \u0438\u0437 frontmatter.</p>
        <div class="sec-title">\u0421\u043a\u0438\u043b\u043b\u044b · ${skills.length}</div>
        <div class="prov-grid">${skills.map((s) => `<div class="prov-card"><h4>${esc(s.name)}</h4><div class="prov-models">${s.description ? esc(s.description) : `<span class="dim">\u0431\u0435\u0437 \u043e\u043f\u0438\u0441\u0430\u043d\u0438\u044f</span>`}</div></div>`).join("")}</div>`;
    }
    function renderFormaMcp(forma) {
      const extra = forma.extra || null;
      const sources = ((extra && extra.mcp) || []).filter((s) => (s.servers || []).length);
      const srcHtml = sources.length ? sources.map((s) => `
        <section class="panel" style="margin-bottom:12px"><h3>${esc(s.label)}</h3>
          <p style="font-size:12px;line-height:1.7"><span class="tags">${s.servers.map((n) => `<span class="tag">${esc(n)}</span>`).join("")}</span></p>
          <p class="dim" style="font-size:11.5px;margin:0">${s.servers.length} \u0441\u0435\u0440\u0432\u0435\u0440\u043e\u0432 · \u0442\u043e\u043b\u044c\u043a\u043e \u0438\u043c\u0435\u043d\u0430, \u0431\u0435\u0437 \u043a\u043e\u043c\u0430\u043d\u0434, \u0430\u0440\u0433\u0443\u043c\u0435\u043d\u0442\u043e\u0432 \u0438 \u043a\u043b\u044e\u0447\u0435\u0439</p>
        </section>`).join("") : `<div class="empty">\u041f\u043e\u0434\u043a\u043b\u044e\u0447\u0451\u043d\u043d\u044b\u0435 MCP-\u0441\u0435\u0440\u0432\u0435\u0440\u044b \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u044b \u0432 \u043a\u043e\u043d\u0444\u0438\u0433\u0430\u0445</div>`;
      const engines = forma.engines || [];
      const pluginsHtml = engines.map((e) => e.plugins ? `<div class="sec-title">\u041f\u043b\u0430\u0433\u0438\u043d\u044b · ${esc(e.title)}</div>${formaPluginsHtml(e.plugins)}` : "").join("");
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
        el.innerHTML = formaSubChipsHtml() + `<div class="loading">\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430 \u043a\u0430\u0442\u0430\u043b\u043e\u0433\u0430 «\u0424\u043e\u0440\u043c\u0430»…</div>`;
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
        <p class="dim" style="font-size:12px;margin:0 0 10px">\u0414\u0432\u0438\u0436\u043e\u043a: ${esc(engineTitle)} · \u0444\u0430\u0439\u043b: ${esc(r.file || "")}</p>
        ${r.description ? `<div class="md">${mdToHtml(r.description)}</div>` : ""}
        <h4>\u041e\u0441\u043d\u0430\u0449\u0435\u043d\u0438\u0435</h4>
        <dl class="kv">
          <dt>\u041c\u043e\u0434\u0435\u043b\u044c</dt><dd>${r.model ? esc(r.model) : `<span class="dim">\u043d\u0435 \u0437\u0430\u0434\u0430\u043d\u0430</span>`}</dd>
          <dt>Tier / Effort</dt><dd>${esc(r.tier || "—")} / ${esc(r.effort || "—")}</dd>
          <dt>\u0421\u043a\u0438\u043b\u043b\u044b</dt><dd>${formaSkillsHtml(r.skills)}</dd>
          <dt>MCP</dt><dd>${formaConnectorsHtml(r.connectors)}</dd>
          <dt>\u0418\u043d\u0441\u0442\u0440\u0443\u043c\u0435\u043d\u0442\u044b (${esc(r.tools ? r.tools.length : r.toolCount ?? 0)})</dt><dd>${tools}</dd>
        </dl>
        ${sec("When to take — \u0441\u043f\u0435\u0446\u0438\u0430\u043b\u0438\u0437\u0430\u0446\u0438\u044f", r.whenToTake)}
        ${sec("Takes / does not take — \u0447\u0442\u043e \u0431\u0435\u0440\u0451\u0442 \u0438 \u0447\u0442\u043e \u043d\u0435 \u0431\u0435\u0440\u0451\u0442", r.takes)}
        ${sec("Boundary — \u0433\u0440\u0430\u043d\u0438\u0446\u044b", r.boundary)}`;
    }
    function openRoleResume(idx) {
      const item = formaRoleIndex[idx];
      if (!item) return;
      openRoleKey = item.row.name || "";
      document.getElementById("modalCode").textContent = `${item.engine} · ${item.row.name || ""}`;
      document.getElementById("modalBody").innerHTML = roleResumeHtml(item.engine, item.row);
      document.getElementById("modalBody").scrollTop = 0;
      document.getElementById("modalOverlay").hidden = false;
    }

