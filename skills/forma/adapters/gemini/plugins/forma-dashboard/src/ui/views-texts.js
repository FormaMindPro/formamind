    // ---- interview / docs (texts are loaded on demand: the poll payload stays lean) ----
    function ensureText(kind) {
      if (textRequested[kind]) return;
      textRequested[kind] = true;
      postRpc("tools/call", { name: "read_text", arguments: { workspace: boundWorkspace || "", kind } });
    }

    function ensureProductionCard(code) {
      const c = String(code || "").trim();
      if (!c || textRequested.productionCards.has(c)) return;
      const prod = textCache.production;
      const existing = prod && Array.isArray(prod.stream)
        ? prod.stream.find((x) => x && x.code === c)
        : null;
      if (existing && existing.detailLoaded) return;
      textRequested.productionCards.add(c);
      postRpc("tools/call", { name: "read_text", arguments: { workspace: boundWorkspace || "", kind: "production_card", code: c } });
    }

    function ensureFormaEngine(engineId) {
      const eng = String(engineId || "").trim();
      if (!eng || textRequested.formaEngines.has(eng)) return;
      const forma = textCache.forma;
      const existing = forma && Array.isArray(forma.engines)
        ? forma.engines.find((e) => e && (e.engine === eng || e.dir === eng))
        : null;
      if (existing && existing.detailLoaded) return;
      textRequested.formaEngines.add(eng);
      postRpc("tools/call", { name: "read_text", arguments: { workspace: boundWorkspace || "", kind: "forma_engine", engine: eng } });
    }

    function ensureFormaLaw() {
      if (textRequested.formaLaw) return;
      if (textCache.forma && textCache.forma.extra && textCache.forma.extra.law) return;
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
              <div class="iv-card-meta">${metaParts.join(" · ")}</div>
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
      const warn = `<div class="banner" style="display:block;margin-bottom:10px">\u0421\u0435\u0440\u0432\u0435\u0440 \u043f\u043b\u0430\u0433\u0438\u043d\u0430 FormaMind \u0432 \u043f\u0430\u043c\u044f\u0442\u0438 \u0435\u0449\u0451 \u0441\u0442\u0430\u0440\u044b\u0439 — \u043f\u0435\u0440\u0435\u0437\u0430\u0433\u0440\u0443\u0437\u0438 Antigravity (\u0438\u043b\u0438 \u043f\u0435\u0440\u0435\u0437\u0430\u043f\u0443\u0441\u0442\u0438 MCP-\u0441\u0435\u0440\u0432\u0435\u0440 FormaMind), \u0447\u0442\u043e\u0431\u044b \u043f\u043e\u044f\u0432\u0438\u043b\u0438\u0441\u044c \u0432\u043a\u043b\u0430\u0434\u043a\u0438 «\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f \u043f\u0440\u043e\u0435\u043a\u0442\u0430» \u0438 «\u041c\u0430\u043d\u0443\u0430\u043b · \u0424\u043e\u0440\u043c\u0430».</div>`;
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
      const archBar = arch ? `<details class="panel" style="margin:6px 12px 0;padding:6px 10px"><summary style="cursor:pointer;font-size:12px">\u0410\u0440\u0445\u0438\u0432\u0430\u0440\u0438\u0443\u0441 · \u0432 \u043e\u0447\u0435\u0440\u0435\u0434\u0438 \u043f\u0440\u0438\u0451\u043c\u043a\u0438: <b>${fmt(arch.pendingAcceptCount)}</b> · \u043a \u0437\u0430\u043a\u0440\u044b\u0442\u0438\u044e: <b>${fmt(arch.pendingCloseCount)}</b> · \u0447\u0435\u0440\u043d\u043e\u0432\u0438\u043a\u043e\u0432: <b>${fmt(arch.draftsCount)}</b> · \u043e\u043f\u044b\u0442\u0430: <b>${fmt(arch.experienceCount)}</b>${arch.lastModel ? ` · ${esc(arch.lastModel)}` : ""}</summary><div class="chips" style="margin-top:8px">${
        (arch.sections || []).map((s) => `<span class="chip" style="border-color:${s.status === "structured" ? "var(--low)" : (s.pendingCards ? "var(--medium)" : "var(--border)")}" title="${esc(s.title)} · \u0444\u0430\u0439\u043b\u043e\u0432: ${fmt(s.fileCount)} · \u0441\u0442\u0430\u0442\u0435\u0439 _toc: ${fmt(s.tocItems)}">${esc(s.num || s.id)} (${fmt(s.fileCount)}${s.pendingCards ? ` +${fmt(s.pendingCards)}` : ""}${s.draftExists ? " · \u0447\u0435\u0440\u043d." : ""})</span>`).join("")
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
        ? `<div class="doc-crumbs">${currentMeta.breadcrumbs.map((b) => esc(docsTitleText(b, titleLang))).join(" › ")}</div>`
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

