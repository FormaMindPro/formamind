    // ---- economy tab (Wave 1 layers 1-2 + Wave 2 layers 3-4) ----
    function brokerPrice(v) { return v == null ? "unknown" : "$" + Number(v); }
    function brokerAvgSec(r) {
      if (r.avgSec == null) return "\u2014";
      return r.avgSec < 60 ? Math.round(r.avgSec) + " " + ecoT("eco.unit.sec", "s") : fmtSec(r.avgSec);
    }
    function ecoT(key, fallback, params) {
      if (typeof dt === "function") return dt(key, fallback, params);
      const v = t(key, params);
      if (v !== key) return v;
      let out = fallback;
      if (params) for (const [k, val] of Object.entries(params)) out = String(out).split("{" + k + "}").join(String(val));
      return out;
    }

    function ecoLayer1PulseHtml(data, stats, cards) {
      const eco = stats?.eco || {};
      const list = Array.isArray(cards) ? cards : [];

      const tokens = eco.tokens || 0;
      const cache = Math.min(tokens, eco.cache || 0);
      const freshInput = Math.max(0, tokens - cache);
      const output = eco.out || 0;
      const barTotal = cache + freshInput + output;
      const cacheSegPct = barTotal ? (cache / barTotal) * 100 : 0;
      const inputSegPct = barTotal ? (freshInput / barTotal) * 100 : 0;
      const outSegPct = barTotal ? (output / barTotal) * 100 : 0;

      const cacheShare = eco.cacheShare != null ? Math.max(0, Math.min(100, eco.cacheShare)) : null;
      const circ = 119.38;
      const cacheOffset = cacheShare != null ? (circ * (1 - cacheShare / 100)).toFixed(2) : circ.toFixed(2);

      const secCards = list.filter((c) => (c.spend && c.spend.sec > 0) || (c.attempts || 0) > 0);
      // Honest denominator: seconds are averaged over cards that actually
      // recorded attempts (the previous caption read as "per card" overall).
      const avgSec = secCards.length && (eco.sec || 0) > 0 ? Math.round(eco.sec / secCards.length) : 0;
      const avgSecStr = avgSec > 0 ? (avgSec < 60 ? avgSec + " " + ecoT("eco.unit.sec", "s") : fmtSec(avgSec)) : "\u2014";
      const usd = eco.usd || 0;
      const usdStr = usd > 0 ? "$" + (usd >= 0.1 ? usd.toFixed(2) : Number(usd.toFixed(5))) : "";

      const cardsWithAtt = list.filter((c) => (c.attempts || 0) > 0);
      const firstPassCnt = cardsWithAtt.filter((c) => (c.attempts || 0) === 1 && !(c.returns > 0)).length;
      const firstPassPct = cardsWithAtt.length ? Math.round((firstPassCnt / cardsWithAtt.length) * 100) : null;
      const avgAtt = eco.avg != null ? eco.avg : 0;
      const retCnt = eco.returns || 0;

      const recTotal = eco.attempts || 0;
      const unkCnt = eco.unknown || 0;
      const compPct = recTotal > 0 ? Math.max(0, Math.min(100, 100 - (eco.unknownShare || 0))) : null;
      const compCls = compPct == null ? "mid" : compPct >= 85 ? "ok" : compPct >= 60 ? "mid" : "low";

      return `<div class="dash-l1-tiles eco-l1-tiles" data-eco-layer="pulse">
        <div class="tile hero dash-l1-tile">
          <div class="lbl">${esc(ecoT("eco.kpi.tokens", "Total tokens"))}</div>
          <div>
            <div class="num eco-l1-num-sm">${fmt(tokens)}</div>
            <div class="pulse-bar eco-seg-bar" title="${esc(ecoT("eco.kpi.tokensBreakdown", "Cache {cache} · Input {input}", { cache: fmtC(cache), input: fmtC(freshInput) }))} · ${esc(ecoT("eco.kpi.outputLine", "Output: {out}", { out: fmt(output) }))}">
              ${cache ? `<span class="pulse-seg eco-seg-cache" style="width:${cacheSegPct.toFixed(1)}%"></span>` : ""}
              ${freshInput ? `<span class="pulse-seg eco-seg-input" style="width:${inputSegPct.toFixed(1)}%"></span>` : ""}
              ${output ? `<span class="pulse-seg eco-seg-out" style="width:${outSegPct.toFixed(1)}%"></span>` : ""}
            </div>
            <div class="eco-kpi-meta">
              <span>${esc(ecoT("eco.kpi.outputLine", "Output: {out}", { out: fmt(output) }))}</span>
              <span>${esc(ecoT("eco.kpi.tokensBreakdown", "Cache {cache} · Input {input}", { cache: fmtC(cache), input: fmtC(freshInput) }))}</span>
              ${eco.unknown ? `<span>${esc(ecoT("eco.kpi.tokensNote", "measured tokens only; unknown attempts excluded"))} (${fmt(eco.unknown)} ${esc(ecoT("eco.l2.unknownSeg", "unknown (no number)"))})</span>` : ""}
            </div>
          </div>
        </div>

        <div class="tile dash-l1-tile">
          <div class="lbl">${esc(ecoT("eco.kpi.cache", "Cache efficiency"))}</div>
          <div class="tile-ring-row">
            <svg viewBox="0 0 48 48" class="kpi-ring" aria-hidden="true">
              <circle cx="24" cy="24" r="19" fill="none" stroke="var(--card)" stroke-width="5"></circle>
              <circle cx="24" cy="24" r="19" fill="none" stroke="var(--st-done)" stroke-width="5" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${cacheOffset}" transform="rotate(-90 24 24)"></circle>
              <text x="24" y="24" text-anchor="middle" dominant-baseline="central" class="kpi-ring-txt">${cacheShare != null ? cacheShare + "%" : "\u2014"}</text>
            </svg>
            <div class="tile-ring-meta">
              <div class="num">${cacheShare != null ? cacheShare + "%" : "\u2014"}</div>
              <div class="sub">${eco.cache ? esc(ecoT("eco.kpi.cacheSub", "cache-read: {vol}", { vol: fmtC(eco.cache) })) : esc(ecoT("eco.kpi.cacheNone", "No cached runs"))}</div>
            </div>
          </div>
        </div>

        <div class="tile dash-l1-tile">
          <div class="lbl">${esc(ecoT("eco.kpi.timeCost", "Time & direct cost"))}</div>
          <div>
            <div class="num eco-l1-num-sm">${esc(fmtSec(eco.sec || 0))}</div>
            <div class="eco-kpi-meta">
              <span>${avgSec > 0 ? esc(ecoT("eco.kpi.avgPerCard", "avg {avg} / card with attempts", { avg: avgSecStr })) : esc(ecoT("eco.kpi.noTime", "No duration recorded"))}</span>
              <span>${usd > 0 ? `<span class="eco-usd-val">${esc(ecoT("eco.kpi.directUsd", "direct: {usd}", { usd: usdStr }))}</span>` : esc(ecoT("eco.kpi.subZeroUsd", "subscription · $0 direct"))}</span>
            </div>
          </div>
        </div>

        <div class="tile dash-l1-tile">
          <div class="lbl">${esc(ecoT("eco.kpi.quality", "Cost of quality"))}</div>
          <div>
            <div class="num eco-l1-num-sm">${esc(ecoT("eco.kpi.avgAttempts", "{avg} att/card", { avg: avgAtt }))}</div>
            <div class="core-mini-track">
              <div class="core-mini-fill" style="width:${firstPassPct != null ? firstPassPct : 0}%;background:var(--st-done)"></div>
            </div>
            <div class="eco-kpi-meta">
              <span>${firstPassPct != null ? esc(ecoT("eco.kpi.firstPass", "1st-pass: {pct}%", { pct: firstPassPct })) : esc(ecoT("eco.kpi.firstPassNone", "1st-pass: \u2014"))}</span>
              <span>${esc(ecoT("eco.kpi.returnsCnt", "returns: {n}", { n: fmt(retCnt) }))}</span>
            </div>
          </div>
        </div>

        <div class="tile dash-l1-tile">
          <div class="lbl">${esc(ecoT("eco.kpi.telemetry", "Telemetry completeness"))}</div>
          <div>
            <div class="num eco-l1-num-sm">${compPct != null ? compPct + "%" : "\u2014"}</div>
            <div class="mat-track" style="margin-top:8px">
              <div class="mat-fill ${compCls}" style="width:${compPct != null ? compPct : 0}%"></div>
            </div>
            <div class="sub">${recTotal > 0 ? (unkCnt > 0 ? esc(ecoT("eco.kpi.telemetrySub", "unknown: {unk} of {total}", { unk: fmt(unkCnt), total: fmt(recTotal) })) : esc(ecoT("eco.kpi.telemetryClear", "100% · {total} records", { total: fmt(recTotal) }))) : esc(ecoT("eco.kpi.telemetryEmpty", "No spend records"))}</div>
          </div>
        </div>
      </div>`;
    }

    function ecoLayer2ResourcesHtml(data, stats, cards) {
      const eco = stats?.eco || {};
      const list = Array.isArray(cards) ? cards : [];

      const byEngine = eco.byEngine || {};
      const engList = Object.entries(byEngine)
        .filter(([, E]) => E && ((E.tokens || 0) > 0 || (E.lines || 0) > 0))
        .sort((a, b) => ((b[1].tokens || 0) - (a[1].tokens || 0)) || ((b[1].lines || 0) - (a[1].lines || 0)));
      const totalEngTokens = engList.reduce((s, [, E]) => s + (E.tokens || 0), 0);
      const totalTokens = eco.tokens || totalEngTokens;
      const cachePct = eco.cacheShare != null
        ? eco.cacheShare
        : (eco.tokensCached && eco.cache ? Math.round((eco.cache / eco.tokensCached) * 100) : null);

      const engPalette = ["#6366f1", "#4cc27e", "#f59e0b", "#38bdf8", "#a084e6", "#e5675a"];
      const r = 44;
      const circ = 2 * Math.PI * r;
      // Unknown attempts carry no token number, so they cannot take a fair
      // slice of the ring. Instead of silently dropping them, the ring gets a
      // hatched "unknown" segment sized by attempt share and the measured
      // share is labeled - the donut then reads as "share of measured", not
      // "share of everything".
      const unkAttempts = eco.unknown || 0;
      const measuredAttempts = Math.max(0, (eco.attempts || 0) - unkAttempts);
      const unkShare = (eco.attempts || 0) > 0 ? unkAttempts / eco.attempts : 0;
      const measuredPct = (eco.attempts || 0) > 0 ? Math.round((measuredAttempts / eco.attempts) * 100) : null;
      let acc = 0;
      const slicesSvg = totalEngTokens > 0
        ? engList.map(([name, E], idx) => {
            const tok = E.tokens || 0;
            if (!tok) return "";
            const segLen = (tok / totalEngTokens) * circ * (1 - unkShare);
            const dashOffset = -acc;
            acc += segLen;
            const color = engPalette[idx % engPalette.length];
            return `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${color}" stroke-width="14" stroke-dasharray="${segLen.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${dashOffset.toFixed(2)}" transform="rotate(-90 60 60)" data-engine="${esc(name)}"></circle>`;
          }).join("")
          + (unkShare > 0 ? `<circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--border)" stroke-width="14" stroke-dasharray="${(unkShare * circ).toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}" transform="rotate(-90 60 60)" data-engine="unknown" opacity="0.55"></circle>` : "")
        : "";

      const centerTop = totalTokens ? fmtC(totalTokens) : "0";
      const centerSub = measuredPct != null && measuredPct < 100
        ? ecoT("eco.l2.measuredShare", "{pct}% measured", { pct: measuredPct })
        : (cachePct != null
          ? ecoT("dash.rhythm.cacheRead", "cache ~{pct}%", { pct: cachePct })
          : ecoT("dash.rhythm.noCache", "no cache"));

      const engBarsHtml = engList.length
        ? `<div class="eco-eng-bars">${engList.map(([name, E], idx) => {
            const color = engPalette[idx % engPalette.length];
            const tok = E.tokens || 0;
            const pct = totalEngTokens ? Math.round((tok / totalEngTokens) * 100) : 0;
            const barW = totalEngTokens && tok > 0 ? Math.max(2, Math.round((tok / totalEngTokens) * 100)) : 0;
            return `<div class="eco-eng-row" data-eco-engine="${esc(name)}">
              <div class="eco-eng-top">
                <span class="eco-leg-name"><span class="dot" style="background:${color}"></span>${esc(name)}</span>
                <span class="eco-eng-vals">${tok ? fmt(tok) : "\u2014"} <b>${pct}%</b></span>
              </div>
              <div class="eco-bar-track"><div class="eco-bar-fill" style="width:${barW}%;background:${color}"></div></div>
              <div class="eco-eng-meta">
                <span>${esc(ecoT("eco.l2.cache", "cache"))}: ${E.cache ? fmtC(E.cache) : "0"}</span>
                <span>\u00b7 ${fmt(E.lines || 0)} ${esc(ecoT("eco.l2.runs", "runs"))}</span>
                ${E.unknown > 0 ? `<span class="eco-badge-warn">${esc(ecoT("eco.l2.unknown", "unknown"))} ${fmt(E.unknown)}</span>` : ""}
              </div>
            </div>`;
          }).join("")}</div>`
        : `<div class="empty">${esc(ecoT("eco.l2.noEngines", "No engine spend recorded"))}</div>`;

      const enginesWidgetHtml = `<section class="panel eco-l2-panel" data-eco-layer="engines">
        <div class="dash-panel-head">
          <h3>${esc(ecoT("eco.l2.enginesTitle", "Engines & spend structure"))}</h3>
          <span class="dash-panel-hint">${esc(ecoT("eco.l2.enginesHint", "Tokens, cache-read, runs"))}</span>
        </div>
        ${engList.length
          ? `<div class="eco-donut-wrap">
              <svg viewBox="0 0 120 120" class="eco-donut-svg" role="img" aria-label="${esc(ecoT("eco.l2.enginesTitle", "Engines & spend structure"))}">
                <circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--card)" stroke-width="14"></circle>
                ${slicesSvg}
                <text x="60" y="56" text-anchor="middle" class="eco-donut-total">${esc(centerTop)}</text>
                <text x="60" y="72" text-anchor="middle" class="eco-donut-cache">${esc(centerSub)}</text>
              </svg>
              ${engBarsHtml}
            </div>
            ${unkShare > 0 ? `<div class="sub">${esc(ecoT("eco.l2.unknownSeg", "unknown (no number)"))}: ${fmt(unkAttempts)} · ${esc(ecoT("eco.l2.measuredShare", "{pct}% measured", { pct: measuredPct }))}</div>` : ""}`
          : engBarsHtml}
      </section>`;

      const rbn = eco.returnsByNode || {};
      const retTotal = eco.returns || 0;
      const lengthened = eco.routeLengthened || 0;
      const baseNodes = ["Spec", "Kit", "Run", "Intent", "Core"];
      const extraNodes = Object.keys(rbn).filter((n) => !baseNodes.includes(n) && (rbn[n] || 0) > 0).sort((a, b) => (rbn[b] || 0) - (rbn[a] || 0));
      const nodeList = [...baseNodes, ...extraNodes];
      const maxNodeRet = Math.max(0, ...nodeList.map((n) => rbn[n] || 0));
      const hotCards = list
        .filter((c) => (c.attempts || 0) > 1 || (c.returns || 0) > 0)
        .sort((a, b) => ((b.returns || 0) - (a.returns || 0)) || ((b.attempts || 0) - (a.attempts || 0)) || (((b.spend && b.spend.tokens) || 0) - ((a.spend && a.spend.tokens) || 0)))
        .slice(0, 5);

      const hasLossActivity = retTotal > 0 || lengthened > 0 || maxNodeRet > 0 || hotCards.length > 0;
      let lossesBody = "";
      if (!hasLossActivity) {
        lossesBody = `<div class="ac-clear">
          <div>
            <b>${esc(ecoT("eco.l2.noLosses", "No losses recorded"))}</b>
            <span>${esc(ecoT("eco.l2.noLossesSub", "All traced cards passed without returns or extra attempts."))}</span>
          </div>
        </div>`;
      } else {
        const rowH = 22;
        const svgH = nodeList.length * rowH + 6;
        const barsSvg = nodeList.map((n, i) => {
          const val = rbn[n] || 0;
          const y = 4 + i * rowH;
          const fillW = maxNodeRet > 0 && val > 0 ? Math.max(4, Math.round((val / maxNodeRet) * 218)) : 0;
          const col = (typeof NODE_COLORS === "object" && NODE_COLORS[n]) || "var(--accent)";
          return `<g>
            <text x="2" y="${y + 13}" class="eco-ret-lbl">${esc(n)}</text>
            <rect x="64" y="${y + 4}" width="218" height="10" rx="5" fill="var(--card)"></rect>
            ${fillW > 0 ? `<rect x="64" y="${y + 4}" width="${fillW}" height="10" rx="5" fill="${col}"></rect>` : ""}
            <text x="292" y="${y + 13}" class="eco-ret-val">${fmt(val)}</text>
          </g>`;
        }).join("");
        const hotHtml = hotCards.length
          ? `<div class="eco-hot-head">${esc(ecoT("eco.l2.hotCards", "Top cards by attempts & returns"))}</div>
            <div class="eco-hot-list">${hotCards.map((c) => `<button type="button" class="eco-hot-item" data-code="${esc(c.code)}">
              <span class="eco-hot-main">
                <span class="code">${esc(c.code)}</span>
                <span class="eco-hot-title" title="${esc(c.title || "")}">${esc(c.title || "")}</span>
              </span>
              <span class="eco-hot-badges">
                ${(c.attempts || 0) > 1 ? `<span class="pip spend">${esc(ecoT("eco.l2.attempts", "{n} att", { n: c.attempts }))}</span>` : ""}
                ${(c.returns || 0) > 0 ? `<span class="pip no">${esc(ecoT("eco.l2.returnsShort", "{n} ret", { n: c.returns }))}</span>` : ""}
              </span>
            </button>`).join("")}</div>`
          : "";
        lossesBody = `
          <svg viewBox="0 0 340 ${svgH}" class="eco-ret-svg" role="img" aria-label="${esc(ecoT("eco.l2.returnsByNode", "Returns by node"))}">${barsSvg}</svg>
          ${hotHtml}`;
      }

      const lossesWidgetHtml = `<section class="panel eco-l2-panel" data-eco-layer="losses">
        <div class="dash-panel-head">
          <h3>${esc(ecoT("eco.l2.lossesTitle", "Losses & returns"))}</h3>
          <div class="eco-loss-pills">
            <span class="eco-loss-pill${retTotal ? " is-warn" : ""}">${esc(ecoT("eco.l2.returns", "Returns"))}: <b>${fmt(retTotal)}</b></span>
            <span class="eco-loss-pill${lengthened ? " is-warn" : ""}">${esc(ecoT("eco.l2.lengthened", "Route lengthened"))}: <b>${fmt(lengthened)}</b></span>
          </div>
        </div>
        ${lossesBody}
      </section>`;

      return `<div class="grid2 eco-l2-grid">${enginesWidgetHtml}${lossesWidgetHtml}</div>`;
    }

    function ecoBreakdownEpicsHtml(stats) {
      const epics = (stats && Array.isArray(stats.epics) ? stats.epics : [])
        .slice()
        .sort((a, b) => ((b.tokens || 0) - (a.tokens || 0)) || ((b.attempts || 0) - (a.attempts || 0)));
      if (!epics.length) return `<div class="empty">${esc(ecoT("eco.l3.noEpics", "No epics data"))}</div>`;
      const totalTok = epics.reduce((s, e) => s + (e.tokens || 0), 0) || (stats && stats.eco && stats.eco.tokens) || 0;
      const maxTok = Math.max(0, ...epics.map((e) => e.tokens || 0));
      return `
        <div class="eco-l3-legend">
          <span class="eco-l3-leg-item"><span class="dot eco-seg-cache"></span>${esc(ecoT("eco.l3.legendCache", "Cache-read"))}</span>
          <span class="eco-l3-leg-item"><span class="dot eco-seg-input"></span>${esc(ecoT("eco.l3.legendNet", "Net tokens"))}</span>
        </div>
        <div class="dash-table"><table class="dtable eco-cost-table">
          <thead><tr>
            <th>${esc(ecoT("eco.l3.colEpic", "Epic"))}</th>
            <th>${esc(ecoT("eco.l3.legendCache", "Cache-read"))} / ${esc(ecoT("eco.l3.legendNet", "Net tokens"))}</th>
            <th class="n">${esc(ecoT("eco.l3.colShare", "Share"))}</th>
            <th class="n">${esc(ecoT("eco.l3.colTokens", "Tokens"))}</th>
            <th class="n">${esc(ecoT("eco.l3.colPerDone", "Tokens / done"))}</th>
          </tr></thead>
          <tbody>${epics.map((e) => {
            const name = e.epic || e.name || ecoT("dash.noEpic", "No epic");
            const count = e.count || 0;
            const done = e.done != null ? e.done : ((e.byStatus || {}).done || 0);
            const att = e.attempts || 0;
            const tok = e.tokens || 0;
            const cache = Math.min(tok, e.cache || 0);
            const net = Math.max(0, tok - cache);
            const sharePct = totalTok > 0 ? Math.round((tok / totalTok) * 100) : 0;
            const perDone = done > 0 ? Math.round(tok / done) : null;
            const cacheW = maxTok > 0 && cache > 0 ? (cache / maxTok) * 100 : 0;
            const netW = maxTok > 0 && net > 0 ? (net / maxTok) * 100 : 0;
            const barTitle = ecoT("eco.kpi.tokensBreakdown", "Cache {cache} \u00b7 Input {input}", { cache: fmtC(cache), input: fmtC(net) });
            return `<tr>
              <td><div class="eco-epic-name">${esc(name)}</div><div class="sub">${esc(ecoT("eco.l3.cardsMeta", "{done}/{total} done \u00b7 {att} att", { done: fmt(done), total: fmt(count), att: fmt(att) }))}</div></td>
              <td class="eco-bar-cell"><div class="pulse-bar eco-cost-bar" title="${esc(barTitle)}">${cache > 0 ? `<span class="pulse-seg eco-seg-cache" style="width:${cacheW.toFixed(1)}%"></span>` : ""}${net > 0 ? `<span class="pulse-seg eco-seg-input" style="width:${netW.toFixed(1)}%"></span>` : ""}</div></td>
              <td class="n"><b>${sharePct}%</b></td>
              <td class="n">${tok ? fmt(tok) : "\u2014"}${cache > 0 ? `<div class="sub">${esc(ecoT("eco.l3.cacheShort", "cache {vol}", { vol: fmtC(cache) }))}</div>` : ""}</td>
              <td class="n">${perDone != null ? fmt(perDone) : "\u2014"}</td>
            </tr>`;
          }).join("")}</tbody>
        </table></div>`;
    }

    function ecoBreakdownGoalsHtml(stats) {
      const goals = (stats && Array.isArray(stats.goals) ? stats.goals : [])
        .slice()
        .sort((a, b) => ((b.tokens || 0) - (a.tokens || 0)) || ((b.cards || 0) - (a.cards || 0)));
      if (!goals.length) return `<div class="empty">${esc(ecoT("eco.l3.noGoals", "No goals data"))}</div>`;
      const maxTok = Math.max(0, ...goals.map((g) => g.tokens || 0));
      return `<div class="dash-table"><table class="dtable eco-cost-table">
        <thead><tr>
          <th>${esc(ecoT("eco.l3.colGoal", "Goal"))}</th>
          <th>${esc(ecoT("eco.l3.colProgress", "Progress"))}</th>
          <th class="n">${esc(ecoT("eco.l3.colTokens", "Tokens"))}</th>
          <th class="n">${esc(ecoT("eco.l3.colAttempts", "Attempts"))}</th>
        </tr></thead>
        <tbody>${goals.map((g) => {
          const cardsCnt = g.cards || 0;
          const doneCnt = g.done || 0;
          const pct = g.pct != null ? Math.max(0, Math.min(100, Number(g.pct) || 0)) : (cardsCnt > 0 ? Math.round((doneCnt / cardsCnt) * 100) : 0);
          const tok = g.tokens || 0;
          const att = g.attempts || 0;
          const barW = maxTok > 0 && tok > 0 ? Math.max(3, Math.round((tok / maxTok) * 100)) : 0;
          const label = g.label || g.code || "";
          const title = g.title && g.title !== label ? g.title : "";
          return `<tr>
            <td><span class="code">${esc(label)}</span>${title ? ` <span class="eco-goal-title">${esc(title)}</span>` : ""}</td>
            <td class="eco-goal-prog-cell"><div class="eco-goal-prog"><div class="mat-track"><div class="mat-fill ok" style="width:${pct}%"></div></div><span class="sub">${esc(ecoT("eco.l3.goalMeta", "{done}/{total} done ({pct}%)", { done: fmt(doneCnt), total: fmt(cardsCnt), pct }))}</span></div></td>
            <td class="n">${tok ? `<div>${fmt(tok)}</div><div class="eco-bar-track eco-goal-tok-bar"><div class="eco-bar-fill" style="width:${barW}%;background:var(--accent)"></div></div>` : "\u2014"}</td>
            <td class="n">${fmt(att)}</td>
          </tr>`;
        }).join("")}</tbody>
      </table></div>`;
    }

    function ecoBreakdownCardsHtml(cards) {
      const top = (Array.isArray(cards) ? cards : [])
        .filter((c) => c && c.spend && c.spend.tokens > 0)
        .sort((a, b) => b.spend.tokens - a.spend.tokens)
        .slice(0, 15);
      if (!top.length) return `<div class="empty">${esc(ecoT("eco.l3.noCards", "No cards with recorded spend"))}</div>`;
      const maxTok = top[0].spend.tokens || 1;
      return `<div class="eco-top-list">${top.map((c) => {
        const tok = c.spend.tokens || 0;
        const cache = Math.min(tok, c.spend.cache || 0);
        const net = Math.max(0, tok - cache);
        const cacheW = (cache / maxTok) * 100;
        const netW = (net / maxTok) * 100;
        const att = c.attempts || 0;
        const lines = c.spend.lines || 0;
        return `<button type="button" class="eco-top-item" data-code="${esc(c.code)}">
          <span class="eco-top-main">
            <span class="code">${esc(c.code)}</span>
            <span class="eco-top-title" title="${esc(c.title || c.code || "")}">${esc(c.title || c.code || "")}</span>
          </span>
          <span class="eco-top-bar">
            <span class="pulse-bar eco-cost-bar">${cache > 0 ? `<span class="pulse-seg eco-seg-cache" style="width:${cacheW.toFixed(1)}%"></span>` : ""}${net > 0 ? `<span class="pulse-seg eco-seg-input" style="width:${netW.toFixed(1)}%"></span>` : ""}</span>
          </span>
          <span class="eco-top-meta">
            ${att > 0 ? `<span class="pip spend">${esc(ecoT("eco.l3.attBadge", "{n} att", { n: fmt(att) }))}</span>` : ""}
            ${lines > 0 ? `<span class="pip">${esc(ecoT("eco.l3.linesBadge", "{n} runs", { n: fmt(lines) }))}</span>` : ""}
            <span class="eco-top-tok">${fmt(tok)}${cache > 0 ? ` <span class="sub">(${esc(ecoT("eco.l3.cacheShort", "cache {vol}", { vol: fmtC(cache) }))})</span>` : ""}</span>
          </span>
        </button>`;
      }).join("")}</div>`;
    }

    function ecoLayer3CostHtml(data, stats, cards) {
      const mode = (typeof ecoState === "object" && ecoState && ["epics", "goals", "cards"].includes(ecoState.breakdown))
        ? ecoState.breakdown
        : "epics";
      const tabs = [
        ["epics", ecoT("eco.l3.tabEpics", "By epics")],
        ["goals", ecoT("eco.l3.tabGoals", "By goals")],
        ["cards", ecoT("eco.l3.tabCards", "Top-15 cards")]
      ];
      const body = mode === "goals"
        ? ecoBreakdownGoalsHtml(stats)
        : (mode === "cards" ? ecoBreakdownCardsHtml(cards) : ecoBreakdownEpicsHtml(stats));
      return `<section class="panel eco-l3-panel" data-eco-layer="cost">
        <div class="dash-panel-head eco-l3-head">
          <h3>${esc(ecoT("eco.l3.title", "Cost of results"))}</h3>
          <div class="eco-seg" role="group" aria-label="${esc(ecoT("eco.l3.title", "Cost of results"))}">${
            tabs.map(([id, lbl]) => `<button type="button" class="eco-seg-btn${mode === id ? " on" : ""}" data-eco-tab="${id}" aria-pressed="${mode === id}">${esc(lbl)}</button>`).join("")
          }</div>
        </div>
        ${body}
      </section>`;
    }

    function ecoLadderHtml(tiers) {
      const list = Object.values(tiers || {});
      if (!list.length) return "";
      return `<div class="eco-ladder-wrap" data-eco-broker="ladder">
        <div class="eco-ladder-head">
          <span class="eco-sub-label">${esc(ecoT("eco.l4.ladderTitle", "3-tier savings ladder"))}</span>
          <span class="sub">${esc(ecoT("eco.l4.tier1", "Tier 1 \u00b7 Subscription"))} \u2192 ${esc(ecoT("eco.l4.tier2", "Tier 2 \u00b7 Free / cheap"))} \u2192 ${esc(ecoT("eco.l4.tier3", "Tier 3 \u00b7 Local"))}</span>
        </div>
        <div class="eco-ladder-grid">${list.map((tr) => {
          const t2 = (Array.isArray(tr.tier2_online) ? tr.tier2_online : []).slice(0, 3);
          const t3 = tr.tier3_local ? String(tr.tier3_local).replace(/\t+/g, " \u00b7 ") : "\u2014";
          return `<div class="eco-ladder-card" data-spectrum="${esc(tr.spectrum || "")}">
            <div class="eco-ladder-spec"><span class="code">${esc(tr.spectrum || "")}</span></div>
            <div class="eco-tier-step eco-tier-1">
              <div class="eco-tier-lbl"><span class="eco-tier-tag">T1</span>${esc(ecoT("eco.l4.tier1", "Tier 1 \u00b7 Subscription"))}</div>
              <div class="code eco-tier-val" title="${esc(tr.tier1_preset || "")}">${esc(tr.tier1_preset || "\u2014")}</div>
            </div>
            <div class="eco-tier-step eco-tier-2">
              <div class="eco-tier-lbl"><span class="eco-tier-tag">T2</span>${esc(ecoT("eco.l4.tier2", "Tier 2 \u00b7 Free / cheap"))}</div>
              <div class="eco-tier2-list">${t2.length
                ? t2.map((m) => `<div class="eco-tier2-item"><span class="code eco-tier-val" title="${esc(m.address || "")}">${esc(m.address || "")}</span><span class="eco-price-pill${m.free ? " is-free" : ""}">${m.free ? esc(ecoT("eco.l4.freeBadge", "free")) : "$" + Number(m.priceIn1M || 0).toFixed(2)}</span></div>`).join("")
                : `<span class="dim">\u2014</span>`}</div>
            </div>
            <div class="eco-tier-step eco-tier-3">
              <div class="eco-tier-lbl"><span class="eco-tier-tag">T3</span>${esc(ecoT("eco.l4.tier3", "Tier 3 \u00b7 Local"))}</div>
              <div class="code eco-tier-val" title="${esc(t3)}">${esc(t3)}</div>
            </div>
          </div>`;
        }).join("")}</div>
      </div>`;
    }

    function ecoBrokerEnvHtml(data) {
      const idx = data && data.broker && data.broker.index;
      if (!idx) {
        return `<section class="panel eco-l4-panel" data-eco-broker="env">
          <div class="dash-panel-head"><h3>${esc(ecoT("eco.l4.envTitle", "Broker environment & savings ladder"))}</h3></div>
          <div class="empty">${esc(ecoT("eco.l4.noIndex", "Broker environment index not built yet (.forma/living/broker-index.json) \u2014 updates automatically in background"))}</div>
        </section>`;
      }
      const ph = idx.presetHealth;
      const phTone = ph
        ? (/^(ok|pass|healthy|valid)$/i.test(String(ph.verdict || "")) ? "is-ok" : (/warn/i.test(String(ph.verdict || "")) ? "is-warn" : "is-alert"))
        : "";
      const healthBadge = ph
        ? `<span class="eco-health-badge ${phTone}">${esc(ecoT("eco.l4.preset", "Preset"))} ${esc(ph.engine || "")}/${esc(ph.preset || "")}: <b>${esc(ph.verdict || "unknown")}</b> \u00b7 ${esc(ecoT("eco.l4.findings", "findings: {n}", { n: fmt(ph.findingsCount || 0) }))}</span>`
        : "";

      const src = idx.sources || {};
      const srcChips = [
        src.opencode ? `<span class="chip">OpenCode: <b>${fmt(src.opencode.count || 0)}</b></span>` : "",
        src.openrouter ? `<span class="chip">OpenRouter: <b>${fmt(src.openrouter.count || 0)}</b></span>` : "",
        src.antigravity ? `<span class="chip">Antigravity: <b>${fmt(src.antigravity.count || 0)}</b></span>` : "",
        src.goCost && src.goCost.present ? `<span class="chip">go-cost: <b>${fmt(src.goCost.models || 0)}</b></span>` : "",
        `<span class="chip eco-free-chip">${esc(ecoT("eco.l4.freeModels", "Free: {free} (vision: {vision})", { free: fmt(idx.freeCount || 0), vision: fmt(idx.visionFreeCount || 0) }))}</span>`
      ].filter(Boolean).join("");

      const cliBadges = (idx.cli || []).map((c) => {
        const ver = String(c.version || "");
        const offline = !ver || /warning|could not connect|error|not found|offline/i.test(ver);
        const stateLbl = offline ? ecoT("eco.l4.offline", "offline") : (ver.split(/\s+/)[0] || ecoT("eco.l4.online", "online"));
        return `<span class="eco-env-pill ${offline ? "is-off" : "is-on"}" title="${esc(ver)} (${esc(c.layer || "")})"><span class="dot"></span>${esc(c.id)}: <b>${esc(stateLbl)}</b></span>`;
      }).join("");

      const keyBadges = Object.entries((idx.env && idx.env.keys) || {}).map(([k, ok]) =>
        `<span class="eco-env-pill ${ok ? "is-on" : "is-off"}"><span class="dot"></span>${esc(k)}: <b>${ok ? "ON" : "OFF"}</b></span>`
      ).join("");
      const planBadges = Object.entries((idx.env && idx.env.declaredResources) || {}).map(([name, r]) => {
        const active = !!(r && r.active);
        return `<span class="eco-env-pill ${active ? "is-on" : "is-off"}"><span class="dot"></span>${esc(name)}: <b>${active ? esc(r.plan || "active") : esc(ecoT("eco.l4.absent", "absent"))}</b></span>`;
      }).join("");
      const endpointBadges = Object.entries((idx.env && idx.env.endpoints) || {}).map(([k, h]) =>
        `<span class="eco-env-pill">${esc(k)} \u2192 <b>${esc(h)}</b></span>`
      ).join("");

      const added = (idx.diff && Array.isArray(idx.diff.addedFree)) ? idx.diff.addedFree : [];
      const diffHtml = added.length
        ? `<div class="sub eco-env-diff">${esc(ecoT("eco.l4.addedFree", "New free models ({n})", { n: fmt(added.length) }))}: <span class="code">${added.slice(0, 6).map(esc).join(", ")}</span></div>`
        : "";
      const updatedStr = idx.updatedAt ? String(idx.updatedAt).replace("T", " ").slice(0, 19) : "";

      return `<section class="panel eco-l4-panel" data-eco-broker="env">
        <div class="dash-panel-head">
          <div>
            <h3>${esc(ecoT("eco.l4.envTitle", "Broker environment & savings ladder"))}</h3>
            ${updatedStr ? `<div class="sub">${esc(ecoT("eco.l4.updated", "Updated"))}: ${esc(updatedStr)}</div>` : ""}
          </div>
          ${healthBadge}
        </div>
        <div class="chips eco-src-chips">${srcChips}</div>
        <div class="eco-env-grid">
          <div class="eco-env-block">
            <div class="eco-sub-label">${esc(ecoT("eco.l4.cli", "CLI"))}</div>
            <div class="chips">${cliBadges || `<span class="dim">\u2014</span>`}</div>
          </div>
          <div class="eco-env-block">
            <div class="eco-sub-label">${esc(ecoT("eco.l4.keysPlans", ".env keys, subscriptions & API hosts"))}</div>
            <div class="chips">${keyBadges}${planBadges}${endpointBadges}</div>
          </div>
        </div>
        ${ecoLadderHtml(idx.tiers)}
        ${diffHtml}
      </section>`;
    }

    function ecoBrokerModelsHtml(data) {
      const rows = (data && data.broker && data.broker.rows) || (data && data.stats && data.stats.brokerRows) || [];
      const filter = (typeof ecoState === "object" && ecoState && ecoState.modelFilter === "all") ? "all" : "used";
      const usedRows = rows.filter((r) => (r.cards || 0) > 0 || (r.attempts || 0) > 0);
      const visible = filter === "all" ? rows : usedRows;

      let body = "";
      if (!rows.length) {
        body = `<div class="empty">${esc(ecoT("eco.l4.noModels", "Model registry not found (project/config/models.json) \u2014 Broker table is empty"))}</div>`;
      } else if (!visible.length) {
        body = `<div class="empty eco-empty-action"><span>${esc(ecoT("eco.l4.noUsedModels", "No models used in cards yet."))}</span> <button type="button" class="eco-seg-btn" data-eco-models="all">${esc(ecoT("eco.l4.showAllBtn", "Show all ({n})", { n: fmt(rows.length) }))}</button></div>`;
      } else {
        const maxSec = Math.max(0, ...visible.map((r) => r.avgSec || 0));
        body = `<div class="dash-table"><table class="dtable" style="min-width:760px"><thead><tr>
          <th>${esc(ecoT("eco.l4.colModel", "Model"))}</th>
          <th>${esc(ecoT("eco.l4.colProvider", "Provider / engine"))}</th>
          <th>${esc(ecoT("eco.l4.colContext", "Context"))}</th>
          <th class="n">${esc(ecoT("eco.l4.colPrice", "In / Out, $/1M"))}</th>
          <th>${esc(ecoT("eco.l4.colCaps", "Subscription cap"))}</th>
          <th class="n">${esc(ecoT("eco.l4.colCards", "Cards"))}</th>
          <th class="n">${esc(ecoT("eco.l4.colAttempts", "Attempts"))}</th>
          <th class="n">${esc(ecoT("eco.l4.colAvgSec", "Avg speed"))}</th>
        </tr></thead><tbody>${visible.map((r) => {
          const secW = maxSec > 0 && r.avgSec != null && r.avgSec > 0 ? Math.max(6, Math.round((r.avgSec / maxSec) * 100)) : 0;
          const speedCell = r.avgSec != null
            ? `<div class="eco-speed-cell"><span>${esc(brokerAvgSec(r))}</span><div class="eco-bar-track eco-speed-track"><div class="eco-bar-fill" style="width:${secW}%;background:${secW <= 45 ? "var(--st-done)" : (secW <= 75 ? "var(--accent)" : "var(--st-progress)")}"></div></div></div>`
            : "\u2014";
          return `<tr>
            <td class="code" title="${esc(r.model)}">${esc(r.model)}</td>
            <td>${esc(r.provider || "unknown")}${r.transport ? ` <span class="sub">(${esc(r.transport)})</span>` : ""}</td>
            <td>${esc(r.contextLimit || "unknown")}</td>
            <td class="n">${esc(brokerPrice(r.priceIn))} / ${esc(brokerPrice(r.priceOut))}</td>
            <td title="${esc(r.caps || "unknown")}">${esc(r.caps || "unknown")}</td>
            <td class="n">${fmt(r.cards || 0)}</td>
            <td class="n">${fmt(r.attempts || 0)}</td>
            <td class="n">${speedCell}</td>
          </tr>`;
        }).join("")}</tbody></table></div>`;
      }

      return `<section class="panel eco-l4-panel" data-eco-broker="models">
        <div class="dash-panel-head eco-l3-head">
          <h3>${esc(ecoT("eco.l4.modelsTitle", "Model efficiency"))}</h3>
          <div class="eco-seg" role="group" aria-label="${esc(ecoT("eco.l4.modelsTitle", "Model efficiency"))}">
            <button type="button" class="eco-seg-btn${filter === "used" ? " on" : ""}" data-eco-models="used" aria-pressed="${filter === "used"}">${esc(ecoT("eco.l4.filterUsed", "Used only"))} <span class="eco-seg-cnt">${fmt(usedRows.length)}</span></button>
            <button type="button" class="eco-seg-btn${filter === "all" ? " on" : ""}" data-eco-models="all" aria-pressed="${filter === "all"}">${esc(ecoT("eco.l4.filterAll", "All models"))} <span class="eco-seg-cnt">${fmt(rows.length)}</span></button>
          </div>
        </div>
        ${body}
      </section>`;
    }

    function ecoLayer4BrokerHtml(data) {
      return `<div class="eco-l4-wrap" data-eco-layer="broker">
        ${ecoBrokerEnvHtml(data)}
        ${ecoBrokerModelsHtml(data)}
      </div>`;
    }

    function ecoWave2Html(data, stats, cards) {
      return `${ecoLayer3CostHtml(data, stats, cards)}${ecoLayer4BrokerHtml(data)}`;
    }

    function renderEconomyTab(data) {
      const el = document.getElementById("view-economy");
      if (!el) return;
      if (!data) { el.innerHTML = `<div class="empty">${esc(ecoT("eco.waiting", "Economy \u2014 waiting for project data\u2026"))}</div>`; return; }
      const cards = data.cards || [];
      const stats = statsFor(data, cards);
      const savedScroll = el.scrollTop;
      el.innerHTML = `
        ${ecoLayer1PulseHtml(data, stats, cards)}
        ${ecoLayer2ResourcesHtml(data, stats, cards)}
        <div id="ecoWave2">${ecoWave2Html(data, stats, cards)}</div>`;
      el.scrollTop = savedScroll;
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
        <section class="panel" style="margin-bottom:12px"><h3>${esc(t("settings.epics"))}</h3>${epics.length ? `<table class="set-table"><thead><tr><th>\u041a\u043e\u0434</th><th>\u042d\u043f\u0438\u043a</th><th>\u041d\u0430\u0437\u043d\u0430\u0447\u0435\u043d\u0438\u0435</th><th class="n">\u0413\u043e\u0442\u043e\u0432\u043e/\u0432\u0441\u0435\u0433\u043e</th></tr></thead><tbody>${epicRows}</tbody></table>` : `<div class="empty">\u042d\u043f\u0438\u043a\u0438 \u043d\u0435 \u0437\u0430\u0434\u0430\u043d\u044b</div>`}</section>`;
    }

    // ---- goals tab (10-goal portfolio tree from goalsTree + on-demand modal via read_text kind=goals page=code) ----
    function goalT(key, fallback, params) {
      const v = t(key, params);
      if (v !== key) return v;
      let out = fallback;
      if (params) for (const [k, val] of Object.entries(params)) out = String(out).split("{" + k + "}").join(String(val));
      return out;
    }

    function ensureGoalPage(code) {
      const key = String(code || "").trim();
      if (!key) return;
      if (textCache.goalPages.has(key) || textRequested.goalPages.has(key)) return;
      textRequested.goalPages.add(key);
      postRpc("tools/call", { name: "read_text", arguments: { workspace: boundWorkspace || "", kind: "goals", page: key } });
    }

    function goalStatusKey(raw) {
      const s = String(raw || "").trim().toLowerCase().replace(/\s+/g, "_");
      if (["open", "reached", "closed", "postponed", "not_started"].includes(s)) return s;
      return "open";
    }

    function goalStatusLabel(raw) {
      const k = goalStatusKey(raw);
      const fallbacks = { open: "Open", reached: "Reached", closed: "Closed", postponed: "Postponed", not_started: "Not started" };
      return goalT("goals.status." + k, fallbacks[k] || k);
    }

    function findGoalInTree(tree, key) {
      if (!tree || !key) return null;
      const k = String(key).toLowerCase();
      for (const m of (tree.main || [])) {
        if (String(m.code || "").toLowerCase() === k || String(m.label || "").toLowerCase() === k) {
          return { node: m, isMain: true, parentNode: null };
        }
        for (const s of (m.subgoals || [])) {
          if (String(s.code || "").toLowerCase() === k || String(s.label || "").toLowerCase() === k) {
            return { node: s, isMain: false, parentNode: m };
          }
        }
      }
      for (const s of (tree.orphanSubs || [])) {
        if (String(s.code || "").toLowerCase() === k || String(s.label || "").toLowerCase() === k) {
          return { node: s, isMain: false, parentNode: null };
        }
      }
      return null;
    }

    function renderLegacyGoals(el, data) {
      const goals = data.project?.goals || data.stats?.goals || [];
      const cached = textCache.goals;
      const warn = `<div class="banner" style="display:block;margin-bottom:10px">${esc(goalT("goals.legacyWarn", "FormaMind plugin server in memory is outdated \u2014 restart Antigravity to enable the 10-goal portfolio."))}</div>`;
      if (!goals.length && !(cached && cached.length)) {
        el.innerHTML = `${warn}<div class="empty">${esc(goalT("goals.empty", "No GOAL.md files found in project/goals"))}</div>`;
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
        <h4><span class="code">${esc(g.label || g.code)}</span> \u2014 ${esc(g.title)}</h4>
        <dl class="kv" style="grid-template-columns:80px 1fr;margin:0">
          <dt>${esc(goalT("goals.metric.progress", "Progress"))}</dt><dd>${g.done || 0}/${g.cards || 0} \u00b7 ${g.pct || 0}%${g.cards ? `<div class="goal-bar"><span style="width:${g.pct || 0}%"></span></div>` : ""}</dd>
          <dt>${esc(goalT("goals.metric.attempts", "Attempts"))}</dt><dd>${fmt(g.attempts || 0)}</dd>
          <dt>${esc(goalT("goals.metric.tokens", "Tokens"))}</dt><dd>${g.tokens ? fmt(g.tokens) : "\u2014"}</dd>
          ${g.draft ? `<dt>Status</dt><dd><span class="pip half">draft</span></dd>` : ""}
        </dl>
        ${g.image ? `<div class="dim2">${esc(g.image)}</div>` : ""}
        <div class="dim2">${esc(g.code)} \u00b7 project/goals/${esc(g.code)}/GOAL.md</div>
      </div>`).join("");
      el.innerHTML = `${warn}
        <div class="tiles">
          <div class="tile"><div class="lbl">${esc(t("tab.goals"))}</div><div class="num">${fmt(goals.length)}</div><div class="sub">draft: ${drafts}</div></div>
          <div class="tile hero"><div class="lbl">${esc(goalT("goals.metric.progress", "Progress"))}</div><div class="num">${fmt(doneCards)}/${fmt(totalCards)}</div></div>
          <div class="tile"><div class="lbl">${esc(goalT("goals.metric.tokens", "Tokens"))}</div><div class="num">${tokens ? fmt(tokens) : "\u2014"}</div></div>
        </div>
        <div class="role-grid">${cards}</div>
        ${detail ? `<div class="file-panel" style="margin-top:12px"><div class="file-name">${esc(detail.name)}</div><div class="md">${mdToHtml(detail.content || "")}</div></div>`
        : `<div class="loading">${esc(goalT("goals.modal.loading", "Loading goal passport…"))}</div>`}`;
      if (!cached && activeTab === "goals") ensureText("goals");
    }

    function goalSubText(s) {
      return [s.code, s.label, s.title, s.image].filter(Boolean).join(" ").toLowerCase();
    }

    function goalMainMatches(m, filter, needle) {
      const sk = goalStatusKey(m.status);
      if (filter === "open" && sk !== "open") return false;
      if (filter === "reached" && sk !== "reached" && sk !== "closed") return false;
      if (filter === "with_subs" && !(m.subgoals && m.subgoals.length > 0)) return false;
      if (needle) {
        const hay = [
          m.code, m.label, m.kind, m.title, m.epicName, m.purpose, m.image,
          ...(m.subgoals || []).map(goalSubText)
        ].filter(Boolean).join(" ").toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    }

    function goalSubItemHtml(s) {
      const sk = goalStatusKey(s.status);
      return `<button type="button" class="gl-sub-item" data-goal-open="${esc(s.code)}" title="${esc(s.title || s.code)}">
        <span class="gl-sub-left">
          <span class="code">${esc(s.label || s.code)}</span>
          <span class="gl-sub-title">${esc(s.title || s.code)}</span>
        </span>
        <span class="gl-sub-right">
          <span class="gl-status is-${esc(sk)}" data-goal-status="${esc(sk)}">${esc(goalStatusLabel(s.status))}</span>
          <span class="gl-sub-cnt">${fmt(s.done || 0)}/${fmt(s.cards || 0)}</span>
        </span>
      </button>`;
    }

    function goalMainCardHtml(m, idx) {
      const numStr = String(m.num || idx + 1).padStart(2, "0");
      const sk = goalStatusKey(m.status);
      const tot = m.total || m.own || { cards: 0, done: 0, active: 0, pct: 0, attempts: 0, tokens: 0, cycles: m.cyclesCount || 0 };
      const subs = Array.isArray(m.subgoals) ? m.subgoals : [];
      const isExpanded = !!(goalsState.expanded && goalsState.expanded[m.code]);
      const visibleSubs = (subs.length > 3 && !isExpanded) ? subs.slice(0, 3) : subs;
      const pct = Math.max(0, Math.min(100, tot.pct || 0));
      const cycCount = tot.cycles != null ? tot.cycles : (m.cyclesCount || 0);

      let subsHtml = "";
      if (!subs.length) {
        subsHtml = `<div class="gl-subs-empty">${esc(goalT("goals.noSubgoals", "No subgoals"))}</div>`;
      } else {
        const rows = visibleSubs.map(goalSubItemHtml).join("");
        const moreBtn = subs.length > 3
          ? `<button type="button" class="gl-expand-btn" data-goal-expand="${esc(m.code)}" aria-expanded="${isExpanded}">${esc(isExpanded ? goalT("goals.hideSubgoals", "Collapse subgoals") : goalT("goals.moreSubgoals", "+ {n} more subgoals", { n: subs.length - 3 }))}</button>`
          : "";
        subsHtml = `<div class="gl-subs-list">${rows}</div>${moreBtn}`;
      }

      return `<article class="gl-card" data-goal-card="${esc(m.code)}">
        <button type="button" class="gl-card-main" data-goal-open="${esc(m.code)}">
          <div class="gl-card-top">
            <div class="gl-card-id">
              <span class="gl-num">${esc(numStr)}</span>
              <div class="gl-title-col">
                <div class="gl-title" title="${esc(m.title || m.code)}">${esc(m.title || m.code)}</div>
                <div class="gl-code-sub">${esc(m.label || m.code)}${m.epicName ? ` \u00b7 ${esc(m.epicName)}` : ""}</div>
              </div>
            </div>
            <span class="gl-status is-${esc(sk)}" data-goal-status="${esc(sk)}">${esc(goalStatusLabel(m.status))}</span>
          </div>
          <div class="gl-image${m.image ? "" : " is-empty"}">${esc(m.image || goalT("goals.noImage", "Image not described yet"))}</div>
          <div class="gl-prog-track"><div class="gl-prog-fill" style="width:${pct}%"></div></div>
          <div class="gl-metrics">
            <span><b>${fmt(tot.done || 0)}/${fmt(tot.cards || 0)}</b> \u00b7 ${pct}%</span>
            <span>${esc(goalT("goals.metric.active", "active {n}", { n: fmt(tot.active || 0) }))}</span>
            <span>${tot.tokens ? fmtC(tot.tokens) : "0"} \u00b7 ${esc(goalT("goals.metric.attemptsShort", "{n} att", { n: fmt(tot.attempts || 0) }))}</span>
            <span>${esc(goalT("goals.metric.cyclesShort", "{n} cyc", { n: fmt(cycCount) }))}</span>
          </div>
        </button>
        <div class="gl-subs">${subsHtml}</div>
      </article>`;
    }

    function goalCardsForModal(data, hit, modalKey) {
      const cards = Array.isArray(data?.cards) ? data.cards : [];
      const keys = new Set();
      if (modalKey) keys.add(String(modalKey).toLowerCase());
      if (hit && hit.node) {
        if (hit.node.code) keys.add(String(hit.node.code).toLowerCase());
        if (hit.node.label) keys.add(String(hit.node.label).toLowerCase());
        if (hit.isMain && Array.isArray(hit.node.subgoals)) {
          for (const s of hit.node.subgoals) {
            if (s.code) keys.add(String(s.code).toLowerCase());
            if (s.label) keys.add(String(s.label).toLowerCase());
          }
        }
      }
      return cards.filter((c) => {
        if (c.goal && keys.has(String(c.goal).toLowerCase())) return true;
        return Array.isArray(c.labels) && c.labels.some((l) => keys.has(String(l).toLowerCase()));
      }).sort((a, b) => {
        if ((a.status === "done") !== (b.status === "done")) return a.status === "done" ? 1 : -1;
        return (b.num || 0) - (a.num || 0);
      });
    }

    function goalModalHtml(tree, data) {
      const modalKey = goalsState.modalGoal;
      if (!modalKey) return "";
      const hit = findGoalInTree(tree, modalKey);
      const node = hit ? hit.node : null;
      const parentNode = hit ? hit.parentNode : null;
      const fetchCode = node ? node.code : modalKey;
      const cachedPage = textCache.goalPages.get(modalKey)
        || (node && textCache.goalPages.get(node.code))
        || (node && node.label && textCache.goalPages.get(node.label))
        || null;

      if (!cachedPage && activeTab === "goals" && (!node || node.hasFile !== false)) {
        ensureGoalPage(fetchCode);
      }

      const pageOk = cachedPage && !cachedPage.error ? cachedPage : null;
      const title = (pageOk && pageOk.title) || (node && node.title) || modalKey;
      const label = (pageOk && pageOk.label) || (node && node.label) || modalKey;
      const status = (pageOk && pageOk.status) || (node && node.status) || "open";
      const sk = goalStatusKey(status);
      const agg = (hit && hit.isMain ? node.total : node?.own) || node || {};
      const cycles = pageOk && Array.isArray(pageOk.cycles) ? pageOk.cycles : [];
      const cyclesCount = pageOk ? cycles.length : (agg.cycles != null ? agg.cycles : (node?.cyclesCount || 0));
      const matchedCards = goalCardsForModal(data, hit, modalKey);
      const tab = ["passport", "tasks", "cycles", "raw"].includes(goalsState.modalTab) ? goalsState.modalTab : "passport";

      let tabBody = "";
      if (tab === "passport") {
        const imgText = (pageOk && pageOk.image) || (node && node.image) || "";
        const segText = (pageOk && pageOk.segment) || "";
        const criteria = pageOk && Array.isArray(pageOk.arrivalCriteria) ? pageOk.arrivalCriteria : [];
        const outOfScope = pageOk && Array.isArray(pageOk.outOfScope) ? pageOk.outOfScope : [];
        const fog = pageOk && Array.isArray(pageOk.fog) ? pageOk.fog : [];
        const subs = node && Array.isArray(node.subgoals) ? node.subgoals : [];
        const matchSet = new Set([node?.code, node?.label, modalKey, ...subs.flatMap((s) => [s.code, s.label])].filter(Boolean).map((x) => String(x).toLowerCase()));
        const deps = (tree.deps || []).filter((d) => matchSet.has(String(d.goal || "").toLowerCase()) || matchSet.has(String(d.waits || "").toLowerCase()));

        let statusNote = "";
        if (node && node.hasFile === false && !pageOk) {
          statusNote = `<div class="gl-modal-note">${esc(goalT("goals.modal.noFile", "GOAL.md file is not created for this goal yet."))}</div>`;
        } else if (!cachedPage) {
          statusNote = `<div class="loading">${esc(goalT("goals.modal.loading", "Loading goal passport\u2026"))}</div>`;
        } else if (cachedPage.error) {
          statusNote = `<div class="gl-modal-note">${esc(goalT("goals.modal.loadError", "Load error: {err}", { err: cachedPage.error }))}</div>`;
        }

        const criteriaHtml = criteria.length
          ? `<ul class="gl-criteria-list">${criteria.map((c) => `<li class="gl-crit-item${c.done ? " is-done" : ""}"><span class="gl-crit-box">${c.done ? "\u2713" : ""}</span><span>${esc(c.text)}</span></li>`).join("")}</ul>`
          : (pageOk ? `<div class="dim">${esc(goalT("goals.modal.noCriteria", "No arrival criteria recorded"))}</div>` : "");

        tabBody = `
          ${statusNote}
          <div class="gl-modal-sec">
            <h4>${esc(goalT("goals.modal.imageTitle", "End-image & Segment"))}</h4>
            ${imgText ? `<p class="gl-modal-img">${esc(imgText)}</p>` : `<div class="dim">${esc(goalT("goals.noImage", "Image not described yet"))}</div>`}
            ${segText && segText !== imgText ? `<div class="md gl-modal-seg">${mdToHtml(segText)}</div>` : ""}
          </div>
          ${criteriaHtml ? `<div class="gl-modal-sec"><h4>${esc(goalT("goals.modal.criteriaTitle", "Arrival criterion"))}</h4>${criteriaHtml}</div>` : ""}
          ${subs.length ? `<div class="gl-modal-sec"><h4>${esc(goalT("goals.modal.subgoalsTitle", "Subgoals ({n})", { n: subs.length }))}</h4><div class="gl-subs-list">${subs.map(goalSubItemHtml).join("")}</div></div>` : ""}
          ${outOfScope.length ? `<div class="gl-modal-sec"><h4>${esc(goalT("goals.modal.outOfScopeTitle", "Out of scope"))}</h4><ul class="gl-bullets">${outOfScope.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
          ${fog.length ? `<div class="gl-modal-sec"><h4>${esc(goalT("goals.modal.fogTitle", "Not yet specified (fog)"))}</h4><ul class="gl-bullets">${fog.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
          ${deps.length ? `<div class="gl-modal-sec"><h4>${esc(goalT("goals.modal.depsTitle", "Dependencies"))}</h4><ul class="gl-bullets">${deps.map((d) => `<li><span class="code">${esc(d.goal)}</span> \u2192 <span class="code">${esc(d.waits)}</span>${d.detail ? ` \u2014 ${esc(d.detail)}` : ""}</li>`).join("")}</ul></div>` : ""}
        `;
      } else if (tab === "tasks") {
        if (!matchedCards.length) {
          tabBody = `<div class="empty">${esc(goalT("goals.modal.noTasks", "No board cards linked to this goal"))}</div>`;
        } else {
          tabBody = `<div class="dash-table"><table class="dtable" style="min-width:540px">
            <thead><tr>
              <th>Code</th>
              <th>Title</th>
              <th>Status</th>
              <th>Assignee</th>
              <th class="n">${esc(goalT("goals.metric.attempts", "Attempts"))}</th>
              <th class="n">${esc(goalT("goals.metric.tokens", "Tokens"))}</th>
            </tr></thead>
            <tbody>${matchedCards.map((c) => {
              const st = STATUS_BY_KEY[c.status] || STATUSES[0];
              const tok = c.spend?.tokens || 0;
              return `<tr data-code="${esc(c.code)}">
                <td class="code">${esc(c.code)}</td>
                <td>${esc(c.title || "")}${c.goal ? ` <span class="tag">${esc(c.goal)}</span>` : ""}</td>
                <td><span class="pill" style="background:${st.color}">${esc(st.label)}</span></td>
                <td>${esc(assigneeLabel(c.assignee))}</td>
                <td class="n">${fmt(c.attempts || 0)}</td>
                <td class="n">${tok ? fmtC(tok) : "\u2014"}</td>
              </tr>`;
            }).join("")}</tbody>
          </table></div>`;
        }
      } else if (tab === "cycles") {
        if (node && node.hasFile === false && !pageOk) {
          tabBody = `<div class="empty">${esc(goalT("goals.modal.noFile", "GOAL.md file is not created for this goal yet."))}</div>`;
        } else if (!cachedPage) {
          tabBody = `<div class="loading">${esc(goalT("goals.modal.loading", "Loading goal passport\u2026"))}</div>`;
        } else if (cachedPage.error) {
          tabBody = `<div class="empty">${esc(goalT("goals.modal.loadError", "Load error: {err}", { err: cachedPage.error }))}</div>`;
        } else if (!cycles.length) {
          tabBody = `<div class="empty">${esc(goalT("goals.modal.noCycles", "No cycles recorded in GOAL.md"))}</div>`;
        } else {
          tabBody = `<div class="gl-cycles-list">${cycles.slice().reverse().map((cy) => {
            const oc = cy.outcome || "unknown";
            const takenShort = String(cy.taken || "").slice(0, 140) + (String(cy.taken || "").length > 140 ? "\u2026" : "");
            return `<div class="gl-cycle-item">
              <div class="gl-cycle-top">
                <span class="gl-cycle-num">${esc(goalT("goals.modal.cycleNum", "Cycle {n}", { n: cy.num }))}</span>
                <span class="gl-cycle-outcome is-${esc(oc)}">${esc(oc)}</span>
                ${cy.date ? `<span class="dim">${esc(cy.date)}</span>` : ""}
              </div>
              ${takenShort ? `<div class="gl-cycle-taken">${esc(takenShort)}</div>` : ""}
              <details class="gl-cycle-details">
                <summary>${esc(goalT("goals.modal.cycleVerdict", "Verdict & details"))}</summary>
                <div class="gl-cycle-verdict">
                  ${cy.taken ? `<p><b>${esc(String(cy.taken))}</b></p>` : ""}
                  ${cy.state ? `<p>${esc(String(cy.state))}</p>` : ""}
                </div>
              </details>
            </div>`;
          }).join("")}</div>`;
        }
      } else {
        if (node && node.hasFile === false && !pageOk) {
          tabBody = `<div class="empty">${esc(goalT("goals.modal.noFile", "GOAL.md file is not created for this goal yet."))}</div>`;
        } else if (!cachedPage) {
          tabBody = `<div class="loading">${esc(goalT("goals.modal.loading", "Loading goal passport\u2026"))}</div>`;
        } else if (cachedPage.error) {
          tabBody = `<div class="empty">${esc(goalT("goals.modal.loadError", "Load error: {err}", { err: cachedPage.error }))}</div>`;
        } else if (!cachedPage.content) {
          tabBody = `<div class="empty">${esc(goalT("goals.modal.noRaw", "Markdown source is empty"))}</div>`;
        } else {
          tabBody = `<div class="file-panel"><div class="file-name">${esc(cachedPage.name || fetchCode)}</div><div class="md">${mdToHtml(cachedPage.content)}</div></div>`;
        }
      }

      const tabs = [
        ["passport", goalT("goals.modal.tab.passport", "Passport & Image")],
        ["tasks", goalT("goals.modal.tab.tasks", "Tasks ({n})", { n: fmt(matchedCards.length) })],
        ["cycles", goalT("goals.modal.tab.cycles", "Cycles ({n})", { n: fmt(cyclesCount) })],
        ["raw", goalT("goals.modal.tab.raw", "GOAL.md source")]
      ];

      return `<div class="gl-modal-overlay" id="goalModal" data-goal-modal-backdrop role="dialog" aria-modal="true" aria-labelledby="goalModalTitle">
        <div class="gl-modal">
          <div class="gl-modal-head">
            <div class="gl-modal-title-wrap">
              <div class="gl-modal-badges">
                <span class="code">${esc(label)}</span>
                <span class="gl-status is-${esc(sk)}" data-goal-status="${esc(sk)}">${esc(goalStatusLabel(status))}</span>
                ${parentNode ? `<button type="button" class="gl-parent-btn" data-goal-open="${esc(parentNode.code)}">${esc(goalT("goals.modal.parentLink", "Parent: {code}", { code: parentNode.code }))}</button>` : ""}
                ${node?.draft ? `<span class="pip half">${esc(goalT("goals.modal.draftBadge", "draft"))}</span>` : ""}
              </div>
              <h2 id="goalModalTitle">${esc(title)}</h2>
            </div>
            <button type="button" class="gl-modal-close" data-goal-modal-close>${esc(t("common.close"))}</button>
          </div>
          <div class="gl-modal-kpis">
            <div class="gl-kpi"><span class="gl-kpi-lbl">${esc(goalT("goals.metric.progress", "Progress"))}</span><span class="gl-kpi-val">${fmt(agg.done || 0)}/${fmt(agg.cards || 0)} \u00b7 ${agg.pct || 0}%</span></div>
            <div class="gl-kpi"><span class="gl-kpi-lbl">${esc(goalT("goals.metric.attempts", "Attempts"))}</span><span class="gl-kpi-val">${fmt(agg.attempts || 0)}</span></div>
            <div class="gl-kpi"><span class="gl-kpi-lbl">${esc(goalT("goals.metric.tokens", "Tokens"))}</span><span class="gl-kpi-val" title="${fmt(agg.tokens || 0)}">${agg.tokens ? fmtC(agg.tokens) : "0"}</span></div>
            <div class="gl-kpi"><span class="gl-kpi-lbl">${esc(goalT("goals.metric.cycles", "Cycles"))}</span><span class="gl-kpi-val">${fmt(cyclesCount)}</span></div>
          </div>
          <div class="gl-modal-tabs" role="tablist">
            ${tabs.map(([k, lbl]) => `<button type="button" class="gl-mtab${tab === k ? " on" : ""}" data-goal-mtab="${k}" role="tab" aria-selected="${tab === k}">${esc(lbl)}</button>`).join("")}
          </div>
          <div class="gl-modal-body">${tabBody}</div>
        </div>
      </div>`;
    }

    function renderGoals(data) {
      const el = document.getElementById("view-goals");
      if (!el) return;
      if (!data || !data.workspace) {
        el.innerHTML = `<div class="empty">${esc(goalT("goals.waiting", "Goals \u2014 waiting for project data\u2026"))}</div>`;
        return;
      }
      if (!data.goalsTree) {
        renderLegacyGoals(el, data);
        return;
      }

      const savedViewScroll = el.scrollTop;
      const prevModalBody = typeof el.querySelector === "function" ? el.querySelector(".gl-modal-body") : null;
      const savedModalScroll = prevModalBody ? prevModalBody.scrollTop : 0;
      const ae = typeof document !== "undefined" ? document.activeElement : null;
      const activeSearch = ae && ((ae.dataset && ae.dataset.goalSearch !== undefined) || (ae.classList && ae.classList.contains("gl-search")))
        ? { start: ae.selectionStart, end: ae.selectionEnd }
        : null;

      const tree = data.goalsTree;
      const mainList = Array.isArray(tree.main) ? tree.main : [];
      const orphans = Array.isArray(tree.orphanSubs) ? tree.orphanSubs : [];
      const filter = goalsState.filter || "all";
      const needle = String(goalsState.q || "").trim().toLowerCase();

      // 2x5 visual order:
      // Left:  analytics, discussion, resources, results, balance
      // Right: competencies, protocol, channels, structure, template
      const GOALS_GRID_ORDER = [
        "analytics", "competencies",
        "discussion", "protocol",
        "resources", "channels",
        "results", "structure",
        "balance", "template"
      ];
      const goalGridRank = (m) => {
        const k = String((m && m.kind) || "").toLowerCase();
        const i = GOALS_GRID_ORDER.indexOf(k);
        return i >= 0 ? i : 99;
      };
      const filteredMain = mainList
        .filter((m) => goalMainMatches(m, filter, needle))
        .slice()
        .sort((a, b) => goalGridRank(a) - goalGridRank(b));
      const filteredOrphans = orphans.filter((s) => {
        const sk = goalStatusKey(s.status);
        if (filter === "open" && sk !== "open") return false;
        if (filter === "reached" && sk !== "reached" && sk !== "closed") return false;
        if (filter === "with_subs") return false;
        if (needle && !goalSubText(s).includes(needle)) return false;
        return true;
      });

      const wholeText = tree.whole || goalT("goals.wholeFallback", "Portfolio of 10 global goals and project subgoals");
      const totalMain = tree.totalMain != null ? tree.totalMain : mainList.length;
      const totalSub = tree.totalSub != null ? tree.totalSub : (mainList.reduce((acc, m) => acc + (m.subgoals ? m.subgoals.length : 0), 0) + orphans.length);
      const filterDefs = [
        ["all", goalT("goals.filter.all", "All")],
        ["open", goalT("goals.filter.open", "Open")],
        ["reached", goalT("goals.filter.reached", "Reached")],
        ["with_subs", goalT("goals.filter.with_subs", "With subgoals")]
      ];

      const headHtml = `<div class="gl-head">
        <div class="gl-whole-wrap" title="${esc(wholeText)}">
          <span class="gl-whole-badge">${esc(goalT("goals.wholeLabel", "Whole"))}</span>
          <span class="gl-whole-text">${esc(wholeText)}</span>
        </div>
        <span class="gl-counter">${esc(goalT("goals.counter", "{main} main \u00b7 {sub} subgoals", { main: fmt(totalMain), sub: fmt(totalSub) }))}</span>
        <div class="gl-filters" role="group">
          ${filterDefs.map(([k, lbl]) => `<button type="button" class="chip${filter === k ? " on" : ""}" data-goal-filter="${k}" aria-pressed="${filter === k}">${esc(lbl)}</button>`).join("")}
        </div>
        <input type="search" class="gl-search" data-goal-search placeholder="${esc(goalT("goals.search", "Search goals, subgoals, image\u2026"))}" value="${esc(goalsState.q || "")}" />
      </div>`;

      const gridHtml = filteredMain.length
        ? `<div class="gl-grid">${filteredMain.map((m, idx) => goalMainCardHtml(m, idx)).join("")}</div>`
        : `<div class="empty">${esc(goalT("goals.noMatches", "No goals match the current filters."))}</div>`;

      const orphansHtml = filteredOrphans.length
        ? `<section class="panel gl-orphans"><h3>${esc(goalT("goals.orphanTitle", "Unlinked subgoals"))}</h3><div class="gl-orphan-list">${filteredOrphans.map(goalSubItemHtml).join("")}</div></section>`
        : "";

      el.innerHTML = `${headHtml}${gridHtml}${orphansHtml}${goalModalHtml(tree, data)}`;

      el.scrollTop = savedViewScroll;
      const newModalBody = typeof el.querySelector === "function" ? el.querySelector(".gl-modal-body") : null;
      if (newModalBody) newModalBody.scrollTop = savedModalScroll;
      if (activeSearch && typeof el.querySelector === "function") {
        const inp = el.querySelector("[data-goal-search]");
        if (inp) {
          if (typeof inp.focus === "function") inp.focus();
          if (typeof inp.setSelectionRange === "function" && activeSearch.start != null) {
            try { inp.setSelectionRange(activeSearch.start, activeSearch.end); } catch {}
          }
        }
      }
    }

    // ---- production tab (board flow from .devtool/features via read_text kind=production; payload fallback) ----
    function productionLineHtml(list, emptyText) {
      if (!list || !list.length) return `<div class="empty">${esc(emptyText)}</div>`;
      return `<ul class="cycle-list">${list.map((c) => `<li data-code="${esc(c.code)}" style="cursor:pointer" title="${esc(c.title)}">
        <span class="code">${esc(c.code)}</span> — ${esc(c.title)}
        <div class="res">${esc(c.epic || "—")} · ${esc(assigneeLabel(c.assignee))} · ${esc(dayOf(c.modified) || "")} · \u043f\u043e\u043f\u044b\u0442\u043e\u043a: ${c.attempts || 0}${c.goal ? " · " + esc(c.goal) : ""}</div>
      </li>`).join("")}</ul>`;
    }
    function renderProductionExtras(data) {
      const extrasHost = document.getElementById("prodExtrasHost");
      if (!extrasHost) return;
      if (!data || !data.workspace) {
        extrasHost.innerHTML = "";
        return;
      }
      const cards = data.cards || [];
      const stats = statsFor(data, cards);
      const project = data.project || null;
      const journal = data.journal || null;
      const prevTbl = document.getElementById("prodTable");
      const tblScroll = prevTbl ? prevTbl.scrollTop : 0;
      const activePq = document.activeElement && document.activeElement.id === "pq"
        ? { start: document.activeElement.selectionStart, end: document.activeElement.selectionEnd }
        : null;
      const threshPanel = prodThresholdsPanelHtml(project, stats, cards);
      const journPanel = journalPanelHtml(journal);
      extrasHost.innerHTML = `
        ${threshPanel || journPanel ? `<div class="grid2">${threshPanel}${journPanel}</div>` : ""}
        <div class="panel dash-table-panel">
          <div class="tbl-head">
            <h3 id="prodCardsTitle">${esc(t("dashboard.cards"))}</h3>
            <input type="search" id="pq" placeholder="${esc(t("dashboard.search"))}" value="${esc(D.q)}" />
          </div>
          <div class="chips" id="prodChips">${dashChipsHtml(stats, cards)}</div>
          <div class="dash-table" id="prodTable">${dashTableHtml(cards)}</div>
        </div>`;
      const newTbl = document.getElementById("prodTable");
      if (newTbl) newTbl.scrollTop = tblScroll;
      if (activePq) {
        const inp = document.getElementById("pq");
        if (inp) {
          inp.focus();
          try { inp.setSelectionRange(activePq.start, activePq.end); } catch {}
        }
      }
    }
    function renderProduction(data) {
      const el = document.getElementById("view-production");
      if (!el) return;
      let flowHost = document.getElementById("prodFlowHost");
      let extrasHost = document.getElementById("prodExtrasHost");
      if (!flowHost || !extrasHost) {
        el.innerHTML = '<div id="prodFlowHost"></div><div id="prodExtrasHost"></div>';
        flowHost = document.getElementById("prodFlowHost");
        extrasHost = document.getElementById("prodExtrasHost");
      }
      if (!data || !data.workspace) {
        flowHost.innerHTML = `<div class="empty">${esc(t("common.waiting") || "\u041f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u043e \u2014 \u043e\u0436\u0438\u0434\u0430\u043d\u0438\u0435 \u0434\u0430\u043d\u043d\u044b\u0445 \u043f\u0440\u043e\u0435\u043a\u0442\u0430\u2026")}</div>`;
        extrasHost.innerHTML = "";
        return;
      }
      const prod = textCache.production;
      if (!prod && activeTab === "production") ensureText("production");
      const prodView = (typeof FormaProductionView !== "undefined"
        ? FormaProductionView
        : (typeof globalThis !== "undefined" && globalThis.FormaProductionView
          ? globalThis.FormaProductionView
          : (typeof window !== "undefined" ? window.FormaProductionView : null)));
      if (prodView && typeof prodView.renderProductionView === "function") {
        prodView.renderProductionView(flowHost, {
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
            // The list payload is trace-free; fetch the selected card's
            // routeTrace on demand (passport/track and life-path window
            // render from it).
            const code = prodState.lifeCode || prodState.selectedCode;
            if (code && textCache.production && !(textCache.productionDetail && textCache.productionDetail.has(code))) {
              ensureProductionDetail(code);
            }
            renderProduction(lastData);
          },
          onSelectCard: (code, next) => {
            prodState = { ...prodState, ...(next || {}), selectedCode: code, lifeCode: code };
            ensureProductionDetail(code);
            renderProduction(lastData);
          }
        });
      } else {
        flowHost.innerHTML = `<div class="empty">FormaProductionView \u043d\u0435 \u0437\u0430\u0433\u0440\u0443\u0436\u0435\u043d</div>`;
      }
      renderProductionExtras(data);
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
          <section class="panel" style="margin-bottom:12px"><h3>\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f \u00b7 10-template</h3>${docsList}</section>
          <section class="panel" style="margin-bottom:12px"><h3>\u041f\u043e\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0451\u043d\u043d\u044b\u0439 \u043e\u043f\u044b\u0442 \u00b7 project/experience</h3>${expList}</section>
        </div>
        ${structurePanelHtml(data?.structure)}
        ${routePanel}`;
    }

