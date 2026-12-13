/* FormaMind Production tab view (Wave 1). Self-contained UMD: globalThis.FormaProductionView + module.exports. No remote refs, no npm deps. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.FormaProductionView = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var FALLBACK_EN = {
    "production.title": "Production",
    "production.modeLabel": "View mode",
    "production.streamMode": "Task stream",
    "production.chainsMode": "Root chains",
    "production.filtersLabel": "Filters",
    "production.filterAll": "All",
    "production.filterChains": "Chains",
    "production.filterReturns": "Returns",
    "production.filterActive": "Active",
    "production.goal": "Goal",
    "production.goalAll": "All goals",
    "production.search": "Search code, title, goal\u2026",
    "production.statDone": "Accepted",
    "production.statProgressSub": "{pct}% \u00b7 {done}/{total} cards",
    "production.statActive": "In work",
    "production.statReturns": "Returns",
    "production.statReturnsSub": "{rate}% of attempts",
    "production.statPlumb": "Plumb pass",
    "production.statPlumbSub": "of traced steps",
    "production.statChains": "Chains",
    "production.statChainsSub": "{n} roots",
    "production.statHuman": "Waiting for human",
    "production.statHumanSub": "human decision flag",
    "production.statTokens": "Tokens",
    "production.statTokensSub": "{attempts} attempts",
    "production.byStatus": "By status",
    "production.empty": "No cards match the current filters.",
    "production.emptyChains": "No root chains found.",
    "production.passport": "Route Passport",
    "production.passportEmpty": "Select a card to see its route passport.",
    "production.noTrace": "No route trace recorded for this card yet.",
    "production.returnLoop": "Return loop",
    "production.returnTo": "Return to {target}",
    "production.facts": "Details",
    "production.attemptFact": "Attempt {attempt}",
    "production.plumbPass": "Plumb pass",
    "production.plumbFail": "Plumb fail",
    "production.roleDelta": "Role delta",
    "production.kitParts": "Kit parts",
    "production.links": "Links",
    "production.pred": "Predecessors",
    "production.succ": "Dependents",
    "production.similar": "Similar",
    "production.noCard": "No card selected",
    "production.attempts": "Attempts",
    "production.returns": "Returns",
    "production.human": "Human decision",
    "production.chainMeta": "{total} cards \u00b7 {done} done \u00b7 {active} active \u00b7 {returns} returns",
    "production.openCard": "Open card",
    "production.selected": "Selected"
  };

  var DEFAULT_STATE = { mode: "stream", filter: "all", goal: "", q: "", selectedCode: "" };
  var STATUS_ORDER = ["backlog", "todo", "in-progress", "review", "done"];
  var STATUS_VAR = {
    "backlog": "--st-backlog", "todo": "--st-todo", "in-progress": "--st-progress",
    "review": "--st-review", "done": "--st-done"
  };
  var NODE_VAR = {
    "intent": "--accent", "spec": "--st-review", "plumb": "--st-todo",
    "kit": "--st-progress", "run": "--st-done", "core": "--bad"
  };
  var ACTIVE_STATUSES = { "in-progress": true, "review": true };

  var STYLES = [
    ".prod-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-bottom:12px}",
    ".prod-toolbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px}",
    ".prod-modes,.prod-filters{display:flex;flex-wrap:wrap;gap:6px;align-items:center}",
    ".prod-filters{margin-left:auto}",
    ".prod-btn{background:var(--surface);border:1px solid var(--border);color:var(--text);border-radius:999px;padding:6px 12px;font-size:12px;cursor:pointer}",
    ".prod-btn:hover{border-color:var(--accent)}",
    ".prod-btn.on{background:var(--accent);border-color:var(--accent);color:#fff}",
    ".prod-btn:focus-visible,.prod-row:focus-visible,.prodv-linknode:focus-visible{outline:2px solid var(--accent);outline-offset:2px}",
    ".prod-goal{display:flex;gap:6px;align-items:center;font-size:12px;color:var(--muted)}",
    ".prod-goal select,.prod-search{background:var(--surface);border:1px solid var(--border);color:var(--text);border-radius:6px;padding:6px 8px;font-size:12px}",
    ".prod-search{min-width:180px}",
    ".prod-goal select:focus,.prod-search:focus{outline:none;border-color:var(--accent)}",
    ".prod-stream{list-style:none;display:flex;flex-direction:column;gap:8px;margin-bottom:12px}",
    ".prod-row{display:grid;grid-template-columns:minmax(120px,180px) 1fr auto;gap:12px;align-items:center;width:100%;text-align:left;background:var(--surface);border:1px solid var(--border);border-left:3px solid var(--sc,var(--accent));border-radius:8px;padding:10px 12px;color:var(--text);cursor:pointer;font:inherit}",
    ".prod-row:hover{border-color:var(--accent)}",
    ".prod-row--selected{border-color:var(--accent);background:rgba(99,102,241,0.10)}",
    ".prod-row-title{font-size:13px;font-weight:600;line-height:1.35}",
    ".prod-row-meta{font-size:11px;color:var(--muted);margin-top:3px;line-height:1.5}",
    ".prod-pips{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}",
    ".prod-track{display:flex;gap:4px;align-items:center;flex-wrap:wrap}",
    ".prod-dot{width:10px;height:10px;border-radius:50%;background:var(--muted);display:inline-block;flex:none}",
    ".prod-dot.is-return{background:var(--bad);box-shadow:0 0 0 2px rgba(229,103,90,0.25)}",
    ".prod-chain{margin-bottom:10px}",
    ".prod-chain>summary{cursor:pointer;display:flex;flex-wrap:wrap;gap:8px;align-items:baseline}",
    ".prod-tree{list-style:none;margin:8px 0 0 14px;border-left:1px solid var(--border);padding-left:12px;display:flex;flex-direction:column;gap:6px}",
    ".prod-node-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:var(--card);border:1px solid var(--border);border-radius:6px;padding:7px 10px;color:var(--text);cursor:pointer;font:inherit;text-align:left}",
    ".prod-node-row:hover{border-color:var(--accent)}",
    ".prod-node-row--selected{border-color:var(--accent)}",
    ".prod-passport{margin-bottom:12px}",
    ".prod-pass-head{display:flex;flex-wrap:wrap;gap:8px;align-items:baseline;margin-bottom:8px}",
    ".prod-pass-title{font-size:15px;font-weight:700}",
    ".prod-steps{list-style:none;display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}",
    ".prod-step{position:relative;background:var(--card);border:1px solid var(--border);border-radius:8px;padding:10px 12px;min-width:170px;max-width:280px;flex:1 1 200px}",
    ".prod-step--return{border-color:rgba(229,103,90,0.55)}",
    ".prod-step-head{display:flex;gap:8px;align-items:center;flex-wrap:wrap}",
    ".prod-step-node{font-weight:700;font-size:12px;text-transform:uppercase;letter-spacing:0.04em}",
    ".prod-step-meta{font-size:11px;color:var(--muted)}",
    ".prod-step-summary{font-size:12px;line-height:1.5;margin-top:6px}",
    ".prod-loop{display:block;width:30px;height:15px;border:2px solid var(--bad);border-bottom:none;border-radius:15px 15px 0 0;margin-top:8px}",
    ".prod-loop-badge{display:inline-block;margin-top:6px;font-size:11px;color:var(--bad);border:1px solid rgba(229,103,90,0.5);border-radius:999px;padding:2px 8px}",
    ".prod-facts{margin-top:8px;font-size:12px}",
    ".prod-facts summary{cursor:pointer;color:var(--muted)}",
    ".prod-facts ul{margin:6px 0 0 18px;line-height:1.6}",
    ".prod-kitparts{display:flex;flex-wrap:wrap;gap:4px;margin-top:8px}",
    ".prod-links{margin-top:12px}",
    ".prod-links h4{font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:0.04em;margin-bottom:8px}",
    ".prodv-linkgraph{width:100%;height:auto;display:block}",
    ".prodv-linknode{cursor:pointer}",
    ".prodv-linknode rect{fill:var(--card);stroke:var(--border)}",
    ".prodv-linknode.is-current rect{fill:rgba(99,102,241,0.16);stroke:var(--accent)}",
    ".prodv-linknode:hover rect,.prodv-linknode:focus-visible rect{stroke:var(--accent)}",
    ".prodv-graph-code{fill:var(--text);font-size:13px;font-weight:700}",
    ".prodv-graph-title{fill:var(--muted);font-size:11px}",
    ".prodv-graph-head{fill:var(--muted);font-size:11px;text-transform:uppercase;letter-spacing:0.04em}",
    ".prodv-edge{stroke:var(--muted);stroke-width:1.5}",
    ".prodv-edge--similar{stroke-dasharray:5 4}",
    ".prod-empty,.prodv-empty{color:var(--muted);font-size:13px;padding:12px 0}",
    ".prod-sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}",
    "@media (max-width:720px){.prod-row{grid-template-columns:1fr}.prod-filters{margin-left:0}}"
  ].join("\n");

  function isObj(v) { return !!v && typeof v === "object"; }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function str(v) { return v == null ? "" : String(v); }
  function num(v) { var n = Number(v); return Number.isFinite(n) ? n : 0; }

  var nf = (typeof Intl !== "undefined") ? new Intl.NumberFormat("ru-RU") : null;
  var nfC = (typeof Intl !== "undefined") ? new Intl.NumberFormat("ru-RU", { notation: "compact", maximumFractionDigits: 1 }) : null;
  function defFmt(n) { return nf ? nf.format(num(n)) : String(num(n)); }
  function defFmtC(n) { return nfC ? nfC.format(num(n)) : String(num(n)); }
  function defFmtSec(s) {
    var n = num(s);
    if (!n) return "-";
    if (n >= 3600) return Math.floor(n / 3600) + "h " + Math.round((n % 3600) / 60) + "min";
    return Math.max(1, Math.round(n / 60)) + " min";
  }
  function defEsc(s) {
    return str(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function applyParams(s, params) {
    var out = str(s);
    if (params) for (var k in params) if (Object.prototype.hasOwnProperty.call(params, k)) out = out.split("{" + k + "}").join(str(params[k]));
    return out;
  }
  function trWith(rawCtx, key, params) {
    var s = null;
    if (rawCtx && typeof rawCtx.t === "function") { try { s = rawCtx.t(key, params); } catch (e) { s = null; } }
    if (s == null || s === "" || s === key) s = FALLBACK_EN[key] != null ? FALLBACK_EN[key] : key;
    return applyParams(s, params);
  }

  function normCtx(ctx) {
    var raw = isObj(ctx) ? ctx : {};
    var production = raw.production || (isObj(raw.data) ? raw.data.production : null) || null;
    var state = {};
    var base = DEFAULT_STATE;
    for (var k in base) state[k] = base[k];
    if (isObj(raw.state)) for (var k2 in raw.state) state[k2] = raw.state[k2];
    return {
      raw: raw,
      data: isObj(raw.data) ? raw.data : null,
      production: isObj(production) ? production : null,
      state: state,
      t: function (key, params) { return trWith(raw, key, params); },
      esc: typeof raw.esc === "function" ? raw.esc : defEsc,
      fmt: typeof raw.fmt === "function" ? raw.fmt : defFmt,
      fmtC: typeof raw.fmtC === "function" ? raw.fmtC : defFmtC,
      fmtSec: typeof raw.fmtSec === "function" ? raw.fmtSec : defFmtSec,
      dayOf: typeof raw.dayOf === "function" ? raw.dayOf : function (iso) { return iso ? str(iso).slice(0, 10) : ""; },
      openCard: typeof raw.openCard === "function" ? raw.openCard : null,
      onStateChange: typeof raw.onStateChange === "function" ? raw.onStateChange : null,
      onSelectCard: typeof raw.onSelectCard === "function" ? raw.onSelectCard : null
    };
  }

  function getStream(C) {
    var p = C.production;
    if (p && Array.isArray(p.stream)) return p.stream;
    if (p && Array.isArray(p.cards)) return p.cards;
    if (C.data && Array.isArray(C.data.cards)) return C.data.cards;
    return [];
  }
  function mapFromExternal(mapIn, base) {
    var out = {};
    if (base) for (var k in base) out[k] = base[k];
    if (!mapIn) return out;
    if (typeof mapIn.forEach === "function" && typeof mapIn.get === "function") {
      mapIn.forEach(function (v, k) { if (v && v.code) out[v.code] = v; else if (k) out[str(k)] = isObj(v) ? v : { code: str(k) }; });
      return out;
    }
    if (isObj(mapIn)) for (var k2 in mapIn) {
      var v2 = mapIn[k2];
      if (isObj(v2) && v2.code) out[v2.code] = v2;
      else if (isObj(v2)) out[k2] = v2;
      else if (v2 != null) out[k2] = { code: k2 };
    }
    return out;
  }
  function getCardsByCode(C, mapIn) {
    var stream = getStream(C);
    var base = {};
    stream.forEach(function (c) { if (c && c.code) base[c.code] = c; });
    var fromProd = C.production && C.production.cardsByCode ? C.production.cardsByCode : null;
    base = mapFromExternal(fromProd, base);
    if (mapIn) base = mapFromExternal(mapIn, base);
    return base;
  }
  function resolveCard(code, map) {
    code = str(code);
    if (!code) return null;
    return map[code] || { code: code, title: code };
  }
  function extractCodes(v, out) {
    out = out || [];
    if (v == null || v === "") return out;
    if (typeof v === "string" || typeof v === "number") { out.push(str(v)); return out; }
    if (Array.isArray(v)) { v.forEach(function (x) { extractCodes(x, out); }); return out; }
    if (isObj(v)) {
      if (v.code) out.push(str(v.code));
      else if (isObj(v.card) && v.card.code) out.push(str(v.card.code));
      else if (v.num != null) out.push("card-" + v.num);
    }
    return out;
  }
  function uniqCodes(list, selfCode) {
    var seen = {}, out = [];
    list.forEach(function (c) {
      c = str(c);
      if (!c || c === selfCode || seen[c]) return;
      seen[c] = true; out.push(c);
    });
    return out;
  }
  function cardLinks(card) {
    var links = (isObj(card.links) ? card.links : (isObj(card.link) ? card.link : {}));
    var self = card.code || "";
    var preds = [];
    extractCodes(links.after, preds); extractCodes(links.predecessors, preds); extractCodes(links.predecessor, preds);
    extractCodes(links.dependsOn, preds); extractCodes(links.parentCode, preds); extractCodes(links.parent, preds);
    extractCodes(card.parentCode, preds); extractCodes(card.after, preds); extractCodes(card.predecessors, preds);
    var sucs = [];
    extractCodes(links.dependents, sucs); extractCodes(links.before, sucs); extractCodes(links.successors, sucs);
    extractCodes(links.children, sucs); extractCodes(links.childCodes, sucs); extractCodes(card.dependents, sucs);
    var sims = [];
    extractCodes(links.similar, sims); extractCodes(links.similars, sims); extractCodes(card.similar, sims); extractCodes(card.similars, sims);
    return { preds: uniqCodes(preds, self), sucs: uniqCodes(sucs, self), sims: uniqCodes(sims, self) };
  }
  function traceOf(card) { return isObj(card) && Array.isArray(card.routeTrace) ? card.routeTrace : []; }
  function returnCount(card) {
    if (card && typeof card.returns === "number") return card.returns;
    return traceOf(card).filter(function (s) { return !!(s && s.isReturn); }).length;
  }
  function hasReturn(card) { return returnCount(card) > 0 || !!(card && card.hasLoops); }
  function isChainMember(card, map) {
    if (!card) return false;
    if (card.isChainMember) return true;
    var l = cardLinks(card);
    if (l.preds.length || l.sucs.length) return true;
    if (map) {
      for (var code in map) {
        var other = map[code];
        if (other && other !== card && cardLinks(other).sucs.indexOf(card.code) >= 0) return true;
      }
    }
    return false;
  }
  function spendTokens(card) {
    if (!card) return null;
    var s = card.spend;
    if (isObj(s)) {
      if (s.tokens != null) return num(s.tokens);
      if (s.totalTokens != null) return num(s.totalTokens);
    }
    if (typeof s === "number") return s;
    if (card.tokens != null) return num(card.tokens);
    if (card.totalTokens != null) return num(card.totalTokens);
    return null;
  }
  function spendDuration(card) {
    var s = card && isObj(card.spend) ? card.spend : null;
    if (!s) return null;
    if (s.durationSec != null) return s.durationSec;
    if (s.duration != null) return s.duration;
    if (s.seconds != null) return s.seconds;
    return null;
  }
  function spendModel(card) {
    if (card && typeof card.model === "string" && card.model) return card.model;
    if (card && isObj(card.spend) && typeof card.spend.model === "string" && card.spend.model) return card.spend.model;
    return "";
  }
  function attemptsOf(card) {
    if (card && typeof card.attempts === "number") return card.attempts;
    var mx = 0;
    traceOf(card).forEach(function (s) { if (s && typeof s.attempt === "number" && s.attempt > mx) mx = s.attempt; });
    return mx;
  }
  function plumbVerdict(plumb) {
    if (plumb === true) return "pass";
    if (plumb === false) return "fail";
    if (typeof plumb === "string") {
      var v = plumb.toLowerCase();
      if (v.indexOf("pass") >= 0 || v.indexOf("ok") >= 0) return "pass";
      if (v.indexOf("fail") >= 0 || v.indexOf("below") >= 0) return "fail";
      return null;
    }
    if (isObj(plumb)) {
      if (plumb.pass === true || plumb.passed === true) return "pass";
      if (plumb.pass === false || plumb.passed === false) return "fail";
      var cand = plumb.verdict || plumb.result || plumb.outcome || plumb.status;
      if (cand != null) return plumbVerdict(str(cand));
    }
    return null;
  }
  function deriveChains(stream, map) {
    var inMap = function (code) { return !!map[code]; };
    function buildNode(card, visited) {
      visited[card.code] = true;
      var l = cardLinks(card);
      var children = [];
      l.sucs.forEach(function (code) {
        if (visited[code] || !inMap(code)) return;
        children.push(buildNode(map[code], visited));
      });
      return { code: card.code, children: children };
    }
    function flatten(node, out) {
      out.push(node.code);
      (node.children || []).forEach(function (ch) { flatten(ch, out); });
      return out;
    }
    var roots = stream.filter(function (c) {
      if (!c || !c.code) return false;
      return cardLinks(c).preds.filter(inMap).length === 0;
    });
    return roots.map(function (root) {
      var visited = {};
      var tree = buildNode(root, visited);
      var codes = flatten(tree, []);
      var done = 0, active = 0, rets = 0;
      codes.forEach(function (code) {
        var c = map[code]; if (!c) return;
        if (c.status === "done") done++;
        if (ACTIVE_STATUSES[c.status]) active++;
        rets += returnCount(c);
      });
      return { rootCode: root.code, card: root, totalCards: codes.length, doneCards: done, activeCards: active, returnCount: rets, nodes: tree.children || [] };
    });
  }
  function getChains(C, stream, map) {
    var p = C.production;
    if (p && Array.isArray(p.chains) && p.chains.length) return p.chains;
    return deriveChains(stream, map);
  }
  function deriveSummary(stream, chains) {
    var byStatus = {}, byRoute = {}, byGoal = {}, models = {};
    var done = 0, active = 0, totalReturns = 0, totalTokens = 0, totalAttempts = 0, human = 0;
    var plumbTotal = 0, plumbPass = 0;
    stream.forEach(function (c) {
      if (!c) return;
      if (c.status) byStatus[c.status] = (byStatus[c.status] || 0) + 1;
      if (c.route) byRoute[c.route] = (byRoute[c.route] || 0) + 1;
      if (c.goal) byGoal[c.goal] = (byGoal[c.goal] || 0) + 1;
      if (c.status === "done") done++;
      if (ACTIVE_STATUSES[c.status]) active++;
      totalReturns += returnCount(c);
      totalAttempts += attemptsOf(c);
      var tok = spendTokens(c); if (tok != null) totalTokens += tok;
      if (c.humanFlag) human++;
      var m = spendModel(c); if (m) models[m] = true;
      traceOf(c).forEach(function (s) {
        var v = s ? plumbVerdict(s.plumb) : null;
        if (v) { plumbTotal++; if (v === "pass") plumbPass++; }
      });
    });
    var total = stream.length;
    return {
      total: total, done: done, active: active,
      progressPct: total ? Math.round((done / total) * 100) : 0,
      totalReturns: totalReturns,
      returnRatePct: totalAttempts ? Math.round((totalReturns / totalAttempts) * 1000) / 10 : 0,
      plumbPassRatePct: plumbTotal ? Math.round((plumbPass / plumbTotal) * 100) : 0,
      chainCount: chains.length,
      humanWaitingCount: human,
      totalTokens: totalTokens, totalAttempts: totalAttempts,
      byStatus: byStatus, byRoute: byRoute, byGoal: byGoal,
      modelsUsed: Object.keys(models)
    };
  }
  function getSummary(C, stream, chains) {
    var derived = deriveSummary(stream, chains);
    var provided = C.production && isObj(C.production.summary) ? C.production.summary : {};
    var out = {};
    for (var k in derived) out[k] = derived[k];
    for (var k2 in provided) if (provided[k2] != null) out[k2] = provided[k2];
    return out;
  }

  function statusText(C, card) {
    if (!card || !card.status) return "";
    var s = C.t("status." + card.status);
    return s === "status." + card.status ? str(card.status) : s;
  }
  function slug(s) { return str(s).toLowerCase().replace(/[^a-z0-9]+/g, "-"); }
  function pip(C, text, cls, extraStyle) {
    if (!text) return "";
    return '<span class="pip ' + (cls || "") + '"' + (extraStyle ? ' style="' + C.esc(extraStyle) + '"' : "") + ">" + C.esc(text) + "</span>";
  }
  function cardPips(C, card) {
    var out = "";
    var st = statusText(C, card);
    if (st) out += pip(C, st, "", "color:var(" + (STATUS_VAR[card.status] || "--muted") + ")");
    if (card.route) out += pip(C, card.route);
    if (card.goal) out += pip(C, card.goal);
    var att = attemptsOf(card);
    out += pip(C, C.t("production.attempts") + ": " + C.fmt(att), "spend");
    var rets = returnCount(card);
    if (rets > 0) out += pip(C, C.t("production.returns") + ": " + C.fmt(rets), "no");
    if (card.humanFlag) out += pip(C, C.t("production.human"), "human");
    var tok = spendTokens(card);
    if (tok != null) out += pip(C, C.t("production.statTokens") + " " + C.fmtC(tok), "spend");
    if (card.assignee) out += pip(C, card.assignee);
    return out ? '<span class="pips prod-pips">' + out + "</span>" : "";
  }

  function statsHtml(C, summary) {
    var total = num(summary.total), done = num(summary.done);
    var humanN = summary.humanWaitingCount != null ? num(summary.humanWaitingCount) : 0;
    var tiles = [
      '<div class="tile hero"><div class="lbl">' + C.esc(C.t("production.statDone")) + '</div><div class="num">' + C.esc(C.fmt(done)) + "/" + C.esc(C.fmt(total)) + '</div><div class="sub">' + C.esc(C.t("production.statProgressSub", { pct: num(summary.progressPct), done: C.fmt(done), total: C.fmt(total) })) + "</div></div>",
      '<div class="tile"><div class="lbl">' + C.esc(C.t("production.statActive")) + '</div><div class="num">' + C.esc(C.fmt(num(summary.active))) + '</div><div class="sub">' + C.esc(C.t("production.byStatus")) + "</div></div>",
      '<div class="tile"><div class="lbl">' + C.esc(C.t("production.statReturns")) + '</div><div class="num">' + C.esc(C.fmt(num(summary.totalReturns))) + '</div><div class="sub">' + C.esc(C.t("production.statReturnsSub", { rate: num(summary.returnRatePct) })) + "</div></div>",
      '<div class="tile"><div class="lbl">' + C.esc(C.t("production.statPlumb")) + '</div><div class="num">' + C.esc(str(num(summary.plumbPassRatePct))) + '%</div><div class="sub">' + C.esc(C.t("production.statPlumbSub")) + "</div></div>",
      '<div class="tile"><div class="lbl">' + C.esc(C.t("production.statChains")) + '</div><div class="num">' + C.esc(C.fmt(num(summary.chainCount))) + '</div><div class="sub">' + C.esc(C.t("production.statChainsSub", { n: C.fmt(num(summary.chainCount)) })) + "</div></div>",
      '<div class="tile"><div class="lbl">' + C.esc(C.t("production.statHuman")) + '</div><div class="num"' + (humanN ? ' style="color:var(--bad)"' : "") + ">" + C.esc(C.fmt(humanN)) + '</div><div class="sub">' + C.esc(C.t("production.statHumanSub")) + "</div></div>",
      '<div class="tile"><div class="lbl">' + C.esc(C.t("production.statTokens")) + '</div><div class="num">' + C.esc(C.fmtC(num(summary.totalTokens))) + '</div><div class="sub">' + C.esc(C.t("production.statTokensSub", { attempts: C.fmt(num(summary.totalAttempts)) })) + "</div></div>"
    ].join("");
    var seg = "";
    var byStatus = isObj(summary.byStatus) ? summary.byStatus : {};
    if (total > 0) {
      var keys = STATUS_ORDER.filter(function (k) { return byStatus[k]; });
      Object.keys(byStatus).forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); });
      var spans = keys.map(function (k) {
        var pct = (num(byStatus[k]) / total) * 100;
        return '<span style="width:' + pct + "%;background:var(" + (STATUS_VAR[k] || "--muted") + ')" title="' + C.esc(k + ": " + byStatus[k]) + '"></span>';
      }).join("");
      if (spans) seg = '<div class="segbar" role="img" aria-label="' + C.esc(C.t("production.byStatus")) + '">' + spans + "</div>";
    }
    return '<section class="prod-stats" aria-label="' + C.esc(C.t("production.title")) + '"><div class="tiles prod-stats-grid" style="display:contents">' + tiles + "</div></section>" + seg;
  }

  function distinctGoals(stream) {
    var seen = {}, out = [];
    stream.forEach(function (c) { if (c && c.goal && !seen[c.goal]) { seen[c.goal] = true; out.push(c.goal); } });
    out.sort();
    return out;
  }
  function toolbarHtml(C, goals) {
    var state = C.state;
    var modeBtn = function (mode, key) {
      var on = state.mode === mode;
      return '<button type="button" class="prod-btn chip' + (on ? " on" : "") + '" data-prod-mode="' + C.esc(mode) + '" aria-pressed="' + (on ? "true" : "false") + '">' + C.esc(C.t(key)) + "</button>";
    };
    var html = '<div class="prod-toolbar"><div class="prod-modes" role="group" aria-label="' + C.esc(C.t("production.modeLabel")) + '">'
      + modeBtn("stream", "production.streamMode") + modeBtn("chains", "production.chainsMode") + "</div>";
    if (state.mode === "chains") return html + "</div>";
    var filterBtn = function (f, key) {
      var on = state.filter === f;
      return '<button type="button" class="prod-btn chip' + (on ? " on" : "") + '" data-prod-filter="' + C.esc(f) + '" aria-pressed="' + (on ? "true" : "false") + '">' + C.esc(C.t(key)) + "</button>";
    };
    var opts = '<option value="">' + C.esc(C.t("production.goalAll")) + "</option>" + goals.map(function (g) {
      return '<option value="' + C.esc(g) + '"' + (state.goal === g ? " selected" : "") + ">" + C.esc(g) + "</option>";
    }).join("");
    html += '<div class="prod-filters" role="group" aria-label="' + C.esc(C.t("production.filtersLabel")) + '">'
      + filterBtn("all", "production.filterAll") + filterBtn("chains", "production.filterChains")
      + filterBtn("returns", "production.filterReturns") + filterBtn("active", "production.filterActive")
      + '<label class="prod-goal"><span>' + C.esc(C.t("production.goal")) + '</span><select data-prod-goal aria-label="' + C.esc(C.t("production.goal")) + '">' + opts + "</select></label>"
      + '<input class="prod-search" data-prod-search type="search" value="' + C.esc(state.q || "") + '" placeholder="' + C.esc(C.t("production.search")) + '" aria-label="' + C.esc(C.t("production.search")) + '">'
      + "</div></div>";
    return html;
  }

  function matchesQ(card, q) {
    if (!q) return true;
    var needle = str(q).toLowerCase();
    var hay = [card.code, card.title, card.epic, card.goal, card.route, card.kind, card.assignee, card.status, card.num != null ? "card-" + card.num : ""].map(str).join(" ").toLowerCase();
    return hay.indexOf(needle) >= 0;
  }
  function filterCards(C, stream, map) {
    var state = C.state;
    return stream.filter(function (card) {
      if (!card) return false;
      if (state.filter === "chains" && !isChainMember(card, map)) return false;
      if (state.filter === "returns" && !hasReturn(card)) return false;
      if (state.filter === "active" && !ACTIVE_STATUSES[card.status]) return false;
      if (state.goal && card.goal !== state.goal) return false;
      if (!matchesQ(card, state.q)) return false;
      return true;
    });
  }

  function trackHtml(C, card) {
    var steps = traceOf(card).slice(0, 24);
    if (!steps.length) return '<span class="prod-track" aria-hidden="true"><span class="prod-dot"></span></span>';
    var dots = steps.map(function (s) {
      var node = (s && (s.node || s.stage || s.kind)) || "";
      var color = NODE_VAR[slug(node)] || "--muted";
      var cls = "prod-dot" + (s && s.isReturn ? " is-return" : "");
      var title = C.esc(node + " " + C.dayOf(s && s.date) + (s && s.time ? " " + s.time : ""));
      return '<span class="' + cls + '" title="' + title + '" data-prod-node="' + C.esc(node) + '" style="background:var(' + color + ')"></span>';
    }).join("");
    return '<span class="prod-track" aria-hidden="true">' + dots + "</span>";
  }

  function streamHtml(C, list, state) {
    if (!list.length) return '<div class="empty prod-empty" data-prod-empty="stream">' + C.esc(C.t("production.empty")) + "</div>";
    var rows = list.map(function (card) {
      var selected = card.code && state.selectedCode === card.code;
      var metaParts = [];
      if (card.epic) metaParts.push(card.epic);
      if (card.assignee) metaParts.push(card.assignee);
      var day = C.dayOf(card.created || card.modified);
      if (day) metaParts.push(day);
      if (card.wave) metaParts.push(str(card.wave));
      if (card.seg) metaParts.push(str(card.seg));
      var title = card.title || card.code || "";
      return '<li><button type="button" class="prod-row' + (selected ? " prod-row--selected" : "") + '" data-prod-select="' + C.esc(card.code || "") + '" data-prod-row="' + C.esc(card.code || "") + '"'
        + (selected ? ' aria-current="true"' : "")
        + ' style="--sc:var(' + (STATUS_VAR[card.status] || "--accent") + ')" title="' + C.esc(C.t("production.openCard") + " " + (card.code || "")) + '">'
        + '<span><span class="code">' + C.esc(card.code || "") + "</span>" + (selected ? '<span class="prod-sr-only">' + C.esc(C.t("production.selected")) + "</span>" : "") + "</span>"
        + '<span><span class="prod-row-title">' + C.esc(title) + "</span>"
        + (metaParts.length ? '<span class="prod-row-meta">' + C.esc(metaParts.join(" / ")) + "</span>" : "")
        + cardPips(C, card) + "</span>"
        + trackHtml(C, card)
        + "</button></li>";
    }).join("");
    return '<ol class="prod-stream">' + rows + "</ol>";
  }

  function chainCodesOf(chain, map) {
    var codes = [];
    arr(chain && chain.nodes).forEach(function (entry) {
      (function walk(e) {
        var cs = extractCodes(e);
        if (cs.length) codes.push(cs[0]);
        if (isObj(e) && Array.isArray(e.children)) e.children.forEach(walk);
        if (isObj(e) && Array.isArray(e.nodes)) e.nodes.forEach(walk);
      })(entry);
    });
    return uniqCodes(codes, "");
  }
  function chainNodeRow(C, code, map, state, visited) {
    visited[code] = true;
    var card = resolveCard(code, map);
    var selected = state.selectedCode === code;
    var label = card.title && card.title !== code ? code + " - " + card.title : code;
    return '<button type="button" class="prod-node-row' + (selected ? " prod-node-row--selected" : "") + '" data-prod-select="' + C.esc(code) + '" data-prod-row="' + C.esc(code) + '"'
      + (selected ? ' aria-current="true"' : "") + ">"
      + '<span class="code">' + C.esc(code) + "</span><span>" + C.esc(card.title || code) + "</span>"
      + (card.status ? '<span class="prod-step-meta">' + C.esc(statusText(C, card)) + "</span>" : "")
      + (returnCount(card) > 0 ? '<span class="pip no">' + C.esc(C.t("production.returns") + ": " + C.fmt(returnCount(card))) + "</span>" : "")
      + '<span class="prod-sr-only">' + C.esc(label) + "</span></button>";
  }
  function chainTreeHtml(C, entries, map, state, visited) {
    if (!entries.length) return "";
    var items = entries.map(function (entry) {
      var code = extractCodes(entry)[0];
      if (!code || visited[code]) return "";
      var row = chainNodeRow(C, code, map, state, visited);
      var children = isObj(entry) && Array.isArray(entry.children) ? entry.children : (isObj(entry) && Array.isArray(entry.nodes) ? entry.nodes : []);
      var inner = children.length ? chainTreeHtml(C, children, map, state, visited) : "";
      return "<li>" + row + inner + "</li>";
    }).join("");
    return items ? '<ul class="prod-tree">' + items + "</ul>" : "";
  }
  function chainsHtml(C, chains, map, state) {
    if (!chains.length) return '<div class="empty prod-empty" data-prod-empty="chains">' + C.esc(C.t("production.emptyChains")) + "</div>";
    var sections = chains.map(function (chain, idx) {
      var rootCode = str((chain && (chain.rootCode || (isObj(chain.card) && chain.card.code))) || "");
      var rootCard = (chain && isObj(chain.card)) ? chain.card : resolveCard(rootCode, map);
      if (!rootCode && rootCard && rootCard.code) rootCode = rootCard.code;
      var codes = chainCodesOf(chain, map);
      var total = chain && chain.totalCards != null ? num(chain.totalCards) : codes.length;
      var done = chain && chain.doneCards != null ? num(chain.doneCards) : codes.filter(function (c) { var x = map[c]; return x && x.status === "done"; }).length;
      var active = chain && chain.activeCards != null ? num(chain.activeCards) : codes.filter(function (c) { var x = map[c]; return x && ACTIVE_STATUSES[x.status]; }).length;
      var rets = chain && chain.returnCount != null ? num(chain.returnCount) : codes.reduce(function (a, c) { return a + returnCount(map[c]); }, 0);
      var meta = C.t("production.chainMeta", { total: C.fmt(total), done: C.fmt(done), active: C.fmt(active), returns: C.fmt(rets) });
      var visited = {};
      if (rootCode) visited[rootCode] = true;
      var open = idx === 0 || state.selectedCode === rootCode;
      var tree = chainTreeHtml(C, arr(chain && chain.nodes), map, state, visited);
      return '<section class="panel prod-chain"><details data-prod-chain="' + C.esc(rootCode) + '"' + (open ? " open" : "") + ">"
        + "<summary><span class=\"code\">" + C.esc(rootCode) + "</span><span>" + C.esc(rootCard.title || rootCode) + "</span>"
        + '<span class="prod-step-meta">' + C.esc(meta) + "</span></summary>"
        + tree + "</details></section>";
    }).join("");
    return '<div class="prod-chains">' + sections + "</div>";
  }

  function formatFactValue(v) {
    if (v == null) return null;
    if (typeof v === "string") return v || null;
    if (typeof v === "number" || typeof v === "boolean") return str(v);
    if (Array.isArray(v)) {
      var parts = v.map(function (x) { return formatFactValue(x); }).filter(Boolean);
      return parts.length ? parts.join(", ") : null;
    }
    if (isObj(v)) {
      var order = ["pass", "passed", "verdict", "result", "outcome", "status", "confidence", "gap", "clarity", "noul", "role", "roleDelta", "model", "attempt"];
      var parts2 = [];
      order.forEach(function (k) {
        if (v[k] != null && (typeof v[k] === "string" || typeof v[k] === "number" || typeof v[k] === "boolean")) parts2.push(k + ": " + v[k]);
      });
      if (!parts2.length) Object.keys(v).slice(0, 6).forEach(function (k) {
        var fv = formatFactValue(v[k]);
        if (fv) parts2.push(k + ": " + fv);
      });
      return parts2.length ? parts2.join(", ") : null;
    }
    return str(v);
  }
  function stepFacts(C, step, card) {
    var facts = [];
    if (step && step.plumb != null) {
      var verdict = plumbVerdict(step.plumb);
      if (verdict === "pass") facts.push(C.t("production.plumbPass"));
      else if (verdict === "fail") facts.push(C.t("production.plumbFail"));
      var pf = formatFactValue(step.plumb);
      if (pf && !(verdict && (pf === "true" || pf === "false"))) facts.push("Plumb: " + pf);
    }
    if (step && step.roleDelta != null) {
      var rd = formatFactValue(step.roleDelta);
      if (rd) facts.push(C.t("production.roleDelta") + ": " + rd);
    }
    if (step && step.attempt != null && step.attempt !== "") facts.push(C.t("production.attemptFact", { attempt: step.attempt }));
    if (step && step.isReturn && step.returnTarget) facts.push(C.t("production.returnTo", { target: step.returnTarget }));
    if (card && arr(card.kitParts).length && step && step.node && slug(step.node) === "kit") {
      var kp = arr(card.kitParts).map(function (x) { return formatFactValue(x); }).filter(Boolean).join(", ");
      if (kp) facts.push(C.t("production.kitParts") + ": " + kp);
    }
    if (!facts.length) return "";
    return '<details class="prodv-facts prod-facts"><summary>' + C.esc(C.t("production.facts")) + "</summary><ul>"
      + facts.map(function (f) { return "<li>" + C.esc(f) + "</li>"; }).join("") + "</ul></details>";
  }
  function sortedSteps(card) {
    var steps = traceOf(card).slice();
    return steps.map(function (s, i) { return { s: s, i: i }; }).sort(function (a, b) {
      var ai = a.s && typeof a.s.index === "number" ? a.s.index : a.i;
      var bi = b.s && typeof b.s.index === "number" ? b.s.index : b.i;
      return ai === bi ? a.i - b.i : ai - bi;
    }).map(function (x) { return x.s; });
  }
  function trunc(s, n) { s = str(s); return s.length > n ? s.slice(0, n - 1) + "..." : s; }

  function buildLinkGraphSvgInner(card, map, C) {
    var W = 720, nodeW = 190, rowH = 52, gap = 10, top = 34;
    var colX = [10, 265, 520];
    if (!card || (!(card.code) && !(card.title))) {
      return '<svg class="prodv-linkgraph" viewBox="0 0 720 90" role="img" aria-label="' + C.esc(C.t("production.noCard")) + '">'
        + '<text x="360" y="50" text-anchor="middle" class="prodv-graph-title">' + C.esc(C.t("production.noCard")) + "</text></svg>";
    }
    var links = cardLinks(card);
    var preds = links.preds.slice(0, 10), sucs = links.sucs.slice(0, 10), sims = links.sims.slice(0, 8);
    var rows = Math.max(preds.length, sucs.length, 1);
    var simTop = top + rows * (rowH + gap) + 16;
    var H = sims.length ? simTop + rowH + 14 : top + rows * (rowH + gap) + 8;
    function startY(len) { return top + ((rows - len) * (rowH + gap)) / 2; }
    function nodeY(len, i) { return startY(len) + i * (rowH + gap); }
    var centerY = top + ((rows - 1) * (rowH + gap)) / 2;
    var centerNodeY = nodeY(1, 0);
    var edges = "";
    preds.forEach(function (code, i) {
      var y = nodeY(preds.length, i) + rowH / 2;
      edges += '<line class="prodv-edge" x1="' + (colX[0] + nodeW) + '" y1="' + y + '" x2="' + colX[1] + '" y2="' + (centerNodeY + rowH / 2) + '"></line>';
    });
    sucs.forEach(function (code, i) {
      var y = nodeY(sucs.length, i) + rowH / 2;
      edges += '<line class="prodv-edge" x1="' + (colX[1] + nodeW) + '" y1="' + (centerNodeY + rowH / 2) + '" x2="' + colX[2] + '" y2="' + y + '"></line>';
    });
    sims.forEach(function (code, i) {
      var sx = Math.max(10, (W - sims.length * (nodeW + 10) + 10) / 2) + i * (nodeW + 10);
      edges += '<line class="prodv-edge prodv-edge--similar" stroke-dasharray="5 4" x1="360" y1="' + (centerNodeY + rowH) + '" x2="' + (sx + nodeW / 2) + '" y2="' + simTop + '"></line>';
    });
    function nodeGroup(code, x, y, current) {
      var c = resolveCard(code, map);
      var title = c.title || code;
      return '<g class="prodv-linknode' + (current ? " is-current" : "") + '" data-prod-select="' + C.esc(code) + '" tabindex="0" role="button"'
        + ' aria-label="' + C.esc(code + " " + title) + '"><title>' + C.esc(code + " - " + title) + "</title>"
        + '<rect x="' + x + '" y="' + y + '" width="' + nodeW + '" height="' + rowH + '" rx="8"></rect>'
        + '<text class="prodv-graph-code" x="' + (x + 12) + '" y="' + (y + 21) + '">' + C.esc(code) + "</text>"
        + '<text class="prodv-graph-title" x="' + (x + 12) + '" y="' + (y + 39) + '">' + C.esc(trunc(title, 28)) + "</text></g>";
    }
    var nodes = "";
    preds.forEach(function (code, i) { nodes += nodeGroup(code, colX[0], nodeY(preds.length, i), false); });
    if (card.code) nodes += nodeGroup(card.code, colX[1], centerNodeY, true);
    sucs.forEach(function (code, i) { nodes += nodeGroup(code, colX[2], nodeY(sucs.length, i), false); });
    sims.forEach(function (code, i) {
      var sx = Math.max(10, (W - sims.length * (nodeW + 10) + 10) / 2) + i * (nodeW + 10);
      nodes += nodeGroup(code, sx, simTop, false);
    });
    var heads = '<text class="prodv-graph-head" x="' + (colX[0] + 4) + '" y="20">' + C.esc(C.t("production.pred")) + "</text>"
      + '<text class="prodv-graph-head" x="' + (colX[1] + 4) + '" y="20">' + C.esc(card.code || "") + "</text>"
      + '<text class="prodv-graph-head" x="' + (colX[2] + 4) + '" y="20">' + C.esc(C.t("production.succ")) + "</text>"
      + (sims.length ? '<text class="prodv-graph-head" x="10" y="' + (simTop - 4) + '">' + C.esc(C.t("production.similar")) + "</text>" : "");
    return '<svg class="prodv-linkgraph" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + C.esc(C.t("production.links") + " " + (card.code || "")) + '">'
      + heads + edges + nodes + "</svg>";
  }
  function buildLinkGraphSvg(card, cardsByCode, ctx) {
    var C = normCtx(ctx);
    var map = getCardsByCode(C, cardsByCode);
    return buildLinkGraphSvgInner(card, map, C);
  }

  function passportHtmlInner(card, C, map) {
    if (!card || (!(card.code) && !(card.title))) {
      return '<section class="panel prod-passport prodv-passport" data-prod-passport><div class="empty prodv-empty">' + C.esc(C.t("production.passportEmpty")) + "</div></section>";
    }
    var steps = sortedSteps(card);
    var stepsHtml;
    if (!steps.length) {
      stepsHtml = '<div class="empty prodv-empty">' + C.esc(C.t("production.noTrace")) + "</div>";
    } else {
      stepsHtml = '<ol class="prod-steps">' + steps.map(function (step, i) {
        var node = (step && (step.node || step.stage || step.kind)) || "-";
        var nodeSlug = slug(node) || "step";
        var color = NODE_VAR[nodeSlug] || "--muted";
        var meta = [];
        var stage = step && (step.stage || step.kind);
        if (stage && stage !== node) meta.push(stage);
        var when = (step && C.dayOf(step.date)) || (step && step.date) || "";
        if (step && step.time) when = (when ? when + " " : "") + step.time;
        if (when) meta.push(when);
        var summary = (step && (step.summary || step.title || step.text)) || "";
        var loop = "";
        if (step && step.isReturn) {
          loop = '<span class="prod-loop" aria-hidden="true"></span><span class="prod-loop-badge" data-prod-loop="true" data-is-return="true">'
            + C.esc(step.returnTarget ? C.t("production.returnTo", { target: step.returnTarget }) : C.t("production.returnLoop")) + "</span>";
        }
        return '<li class="prod-step prodv-step' + (step && step.isReturn ? " prod-step--return is-return" : "") + '" data-prod-step="' + i + '"'
          + (step && step.isReturn ? ' data-is-return="true"' + (step.returnTarget ? ' data-return-target="' + C.esc(step.returnTarget) + '"' : "") : "") + ">"
          + '<div class="prod-step-head"><span class="prod-dot" style="background:var(' + color + ')"></span>'
          + '<span class="prod-step-node">' + C.esc(node) + "</span>"
          + (meta.length ? '<span class="prod-step-meta">' + C.esc(meta.join(" / ")) + "</span>" : "")
          + (step && step.attempt != null ? '<span class="pip spend">' + C.esc(C.t("production.attemptFact", { attempt: step.attempt })) + "</span>" : "")
          + "</div>"
          + (summary ? '<p class="prod-step-summary">' + C.esc(summary) + "</p>" : "")
          + loop + stepFacts(C, step, card) + "</li>";
      }).join("") + "</ol>";
    }
    var kitParts = arr(card.kitParts).map(function (x) { return formatFactValue(x); }).filter(Boolean);
    var kitHtml = kitParts.length ? '<div class="prod-kitparts"><span class="prod-step-meta">' + C.esc(C.t("production.kitParts")) + ":</span> "
      + kitParts.map(function (p) { return '<span class="pip">' + C.esc(p) + "</span>"; }).join("") + "</div>" : "";
    var dur = spendDuration(card);
    var durHtml = dur != null ? ' <span class="pip spend">' + C.esc(C.fmtSec(dur)) + "</span>" : "";
    var graph = buildLinkGraphSvgInner(card, map, C);
    return '<section class="panel prod-passport prodv-passport" data-prod-passport data-prod-passport-code="' + C.esc(card.code || "") + '">'
      + '<div class="prod-pass-head"><span class="code">' + C.esc(card.code || "") + '</span><span class="prod-pass-title">' + C.esc(card.title || card.code || "") + "</span></div>"
      + '<div class="prod-pips">' + cardPips(C, card) + durHtml + '<span class="pip">' + C.esc(C.t("production.passport")) + "</span></div>"
      + kitHtml + stepsHtml
      + '<div class="prod-links prodv-passport-links"><h4>' + C.esc(C.t("production.links")) + "</h4>" + graph + "</div>"
      + "</section>";
  }
  function buildPassportHtml(card, ctx) {
    var C = normCtx(ctx);
    var map = getCardsByCode(C, null);
    return passportHtmlInner(card, C, map);
  }

  function pageHtml(C) {
    var stream = getStream(C);
    var map = getCardsByCode(C, null);
    var chains = getChains(C, stream, map);
    var summary = getSummary(C, stream, chains);
    var state = C.state;
    if (state.mode !== "chains") state.mode = "stream";
    var goals = distinctGoals(stream);
    var selected = state.selectedCode ? map[state.selectedCode] : null;
    if (!selected) {
      var candidates = state.mode === "chains"
        ? chains.map(function (ch) { return resolveCard(ch.rootCode || (ch.card && ch.card.code) || "", map); }).filter(function (c) { return c && c.code; })
        : filterCards(C, stream, map);
      selected = candidates.length ? candidates[0] : null;
      if (selected) state.selectedCode = selected.code;
    }
    var body = state.mode === "chains" ? chainsHtml(C, chains, map, state) : streamHtml(C, filterCards(C, stream, map), state);
    return '<div class="prodv-wrap prod-wrap" data-prod-mode-active="' + C.esc(state.mode) + '">'
      + statsHtml(C, summary) + toolbarHtml(C, goals) + body + passportHtmlInner(selected, C, map) + "</div>";
  }

  function ensureStyles(container) {
    try {
      var doc = container && container.ownerDocument;
      if (!doc || typeof doc.getElementById !== "function" || typeof doc.createElement !== "function") return;
      if (doc.getElementById("prodv-styles")) return;
      var style = doc.createElement("style");
      style.id = "prodv-styles";
      style.textContent = STYLES;
      (doc.head || doc.body || doc.documentElement).appendChild(style);
    } catch (e) { /* SSR / fake DOM: styles are exported separately for Wave 2 to inject */ }
  }
  function isDomContainer(v) {
    return !!v && typeof v === "object" && "innerHTML" in v && typeof v.addEventListener === "function";
  }
  function renderProductionView(containerOrOpts, opts) {
    var container = null;
    var ctx = {};
    if (isDomContainer(containerOrOpts)) { container = containerOrOpts; ctx = isObj(opts) ? opts : {}; }
    else if (isObj(containerOrOpts)) {
      ctx = {};
      for (var k in containerOrOpts) ctx[k] = containerOrOpts[k];
      if (isObj(opts)) for (var k2 in opts) ctx[k2] = opts[k2];
      if (isDomContainer(ctx.container)) container = ctx.container;
    } else if (isObj(opts)) { ctx = opts; }
    var C = normCtx(ctx);
    var html = pageHtml(C);
    if (container) {
      try { container.__prodState = {}; for (var k3 in C.state) container.__prodState[k3] = C.state[k3]; } catch (e) {}
      ensureStyles(container);
      container.innerHTML = html;
      var bindCtx = {};
      for (var k4 in ctx) bindCtx[k4] = ctx[k4];
      bindCtx.state = C.state;
      bindProductionView(container, bindCtx);
    }
    return html;
  }

  function dataOf(el, key, camel) {
    if (!el) return null;
    if (el.dataset && el.dataset[camel] != null) return el.dataset[camel];
    if (typeof el.getAttribute === "function") { var v = el.getAttribute(key); if (v != null) return v; }
    return null;
  }
  function closestFrom(target, sel, boundary) {
    var el = target;
    var guard = 0;
    while (el && guard++ < 40) {
      if (typeof el.closest === "function") { try { return el.closest(sel); } catch (e) { return null; } }
      if (typeof el.matches === "function") { try { if (el.matches(sel)) return el; } catch (e) {} }
      if (el === boundary) break;
      el = el.parentElement || el.parentNode || null;
    }
    return null;
  }
  function bindProductionView(container, handlers) {
    if (!container || typeof container.addEventListener !== "function") return false;
    handlers = isObj(handlers) ? handlers : {};
    try { container.__prodHandlers = handlers; } catch (e) {}
    if (container.__prodBound) return true;
    try { container.__prodBound = true; } catch (e) {}
    function currentState() {
      var out = {};
      for (var k in DEFAULT_STATE) out[k] = DEFAULT_STATE[k];
      var hs = isObj(handlers.state) ? handlers.state : {};
      for (var k2 in hs) out[k2] = hs[k2];
      var cs = isObj(container.__prodState) ? container.__prodState : {};
      for (var k3 in cs) out[k3] = cs[k3];
      return out;
    }
    function setState(patch) {
      var next = currentState();
      for (var k in patch) next[k] = patch[k];
      try { container.__prodState = next; } catch (e) {}
      return next;
    }
    function emit(patch) {
      var next = setState(patch);
      if (typeof handlers.onStateChange === "function") { try { handlers.onStateChange(next, container); } catch (e) {} }
      return next;
    }
    function selectCode(code) {
      if (!code) return;
      var next = setState({ selectedCode: code });
      if (typeof handlers.onSelectCard === "function") { try { handlers.onSelectCard(code, next, container); } catch (e) {} return; }
      if (typeof handlers.onStateChange === "function") { try { handlers.onStateChange(next, container); } catch (e) {} return; }
      if (typeof handlers.openCard === "function") { try { handlers.openCard(code); } catch (e) {} }
    }
    function onClick(ev) {
      var target = ev && ev.target;
      var modeEl = closestFrom(target, "[data-prod-mode]", container);
      if (modeEl) { var m = dataOf(modeEl, "data-prod-mode", "prodMode"); if (m) emit({ mode: m }); return; }
      var filterEl = closestFrom(target, "[data-prod-filter]", container);
      if (filterEl) { var f = dataOf(filterEl, "data-prod-filter", "prodFilter"); if (f) emit({ filter: f }); return; }
      var selEl = closestFrom(target, "[data-prod-select]", container);
      if (selEl) { var code = dataOf(selEl, "data-prod-select", "prodSelect"); if (code) selectCode(code); }
    }
    function onInput(ev) {
      var target = ev && ev.target;
      var el = closestFrom(target, "[data-prod-search]", container);
      if (el) emit({ q: el.value != null ? str(el.value) : "" });
    }
    function onChange(ev) {
      var target = ev && ev.target;
      var el = closestFrom(target, "[data-prod-goal]", container);
      if (el) emit({ goal: el.value != null ? str(el.value) : "" });
    }
    function onKeydown(ev) {
      if (!ev || (ev.key !== "Enter" && ev.key !== " ")) return;
      var selEl = closestFrom(ev.target, "[data-prod-select]", container);
      if (!selEl) return;
      if (typeof ev.preventDefault === "function") ev.preventDefault();
      var code = dataOf(selEl, "data-prod-select", "prodSelect");
      if (code) selectCode(code);
    }
    container.addEventListener("click", onClick);
    container.addEventListener("input", onInput);
    container.addEventListener("change", onChange);
    container.addEventListener("keydown", onKeydown);
    return true;
  }

  return {
    STYLES: STYLES,
    renderProductionView: renderProductionView,
    bindProductionView: bindProductionView,
    buildPassportHtml: buildPassportHtml,
    buildLinkGraphSvg: buildLinkGraphSvg
  };
});
