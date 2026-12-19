    // ---- data transport: same-origin fetch to /formamind/api/* (DSH) ----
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
