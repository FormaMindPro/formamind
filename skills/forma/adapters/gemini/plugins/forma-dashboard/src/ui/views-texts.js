    // ---- interview / docs (texts are loaded on demand: the poll payload stays lean) ----
    function ensureText(kind) {
      if (textRequested[kind]) return;
      textRequested[kind] = true;
      postRpc("tools/call", { name: "read_text", arguments: { workspace: boundWorkspace || "", kind } });
    }

    function renderInterview(files) {
      const el = document.getElementById("view-interview");
      const savedScroll = el.scrollTop;
      if (!files || !files.length) {
        el.innerHTML = `<div class="empty">\u041c\u0430\u0442\u0435\u0440\u0438\u0430\u043b\u044b \u0438\u043d\u0442\u0435\u0440\u0432\u044c\u044e \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u044b</div>`;
        return;
      }
      const cached = textCache.interview;
      if (!cached) {
        el.innerHTML = `<div class="loading">\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430 \u043c\u0430\u0442\u0435\u0440\u0438\u0430\u043b\u043e\u0432 \u0438\u043d\u0442\u0435\u0440\u0432\u044c\u044e…</div>`;
        if (activeTab === "interview") ensureText("interview");
        return;
      }
      const byName = new Map(cached.map((f) => [f.name, f]));
      el.innerHTML = files.map((f) => {
        const full = byName.get(f.name) || f;
        return `
        <div class="file-panel">
          <div class="file-name">${esc(f.name)}</div>
          <div class="md">${mdToHtml(full.content || "")}</div>
        </div>`;
      }).join("");
      el.scrollTop = savedScroll;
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

