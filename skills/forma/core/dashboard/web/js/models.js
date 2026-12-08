// The "Models" tab: harnesses & onboard node models, API providers/keys,
// task profiles, competences, and per-1M token cost. Source: generate.js -> modelsCatalog.

const modelsFilterState = {
  q: '',
  readyOnly: false,
  transport: '',
  tier: '',
  sort: 'default',
  harness: 'all',
};

let latestModelsCatalog = null;

function modelsCostHtml(m) {
  if (m.rates && typeof m.rates === 'object') {
    const inp = Number(m.rates.input || 0);
    const out = Number(m.rates.output || 0);
    const cache = Number(m.rates.cache || 0);
    const parts = [
      `<span><b>$${inp}</b> ${t('models.cost.in')}</span>`,
      cache > 0 ? `<span class="dim">$${cache} ${t('models.cost.cache')}</span>` : '',
      `<span><b>$${out}</b> ${t('models.cost.out')}</span>`,
    ].filter(Boolean);
    return `<div class="mono" style="font-size:12px;line-height:1.4">${parts.join(' · ')}</div>`;
  }
  if (m.priceClass === 'subscription') {
    return `<span class="tag">${t('models.cost.sub')}</span>`;
  }
  return `<span class="dim">${esc(m.priceClass || 'unknown')}</span>`;
}

function modelsStrengthsHtml(s) {
  if (!s || s === 'unknown') return '<span class="dim">—</span>';
  return String(s).split(',').map(x => x.trim()).filter(Boolean)
    .map(x => `<span class="tag">${esc(x)}</span>`).join(' ');
}

function modelsHarnessCardHtml(h) {
  const isActive = h.status === 'active';
  const statusLabel = isActive ? t('models.harness.active') : (h.status === 'inactive' ? t('models.harness.inactive') : esc(h.status));
  const statusBadge = isActive
    ? `<span class="tag" style="background:var(--ok-bg,#e6f4ea);color:var(--ok-fg,#137333);font-weight:600">${statusLabel}</span>`
    : `<span class="tag" style="opacity:0.75">${statusLabel}</span>`;

  let bodyHtml = '';
  const nodesOrder = ['Intent', 'Spec', 'Kit', 'Run', 'Core'];
  if (h.presets && h.presets.presets) {
    const order = ['default', 'tier2', 'tier3', 'custom'];
    const activeKey = h.presets.active_preset || 'default';
    const thCols = order.map(k => {
      const p = h.presets.presets[k] || {};
      const isOn = activeKey === k;
      const badge = isOn ? ` <span class="tag" style="background:var(--ok-bg,#e6f4ea);color:var(--ok-fg,#137333);font-weight:600">${t('models.presets.active')}</span>` : '';
      const bg = isOn ? 'background:rgba(19,115,51,0.08);' : '';
      return `<th style="${bg}text-align:left;vertical-align:top">
        <div>${t('models.presets.' + k)}${badge}</div>
        <div class="dim" style="font-size:11px;font-weight:400">${esc(p.label || '')}</div>
      </th>`;
    }).join('');
    const rows = nodesOrder.map(n => {
      const cells = order.map(k => {
        const p = h.presets.presets[k] || {};
        const val = (p.nodes && p.nodes[n]) || (h.nodeModels && h.nodeModels[n] ? `${h.nodeModels[n].model} (${h.nodeModels[n].effort || '-'})` : '-');
        const isOn = activeKey === k;
        const bg = isOn ? 'background:rgba(19,115,51,0.06);font-weight:600;' : '';
        return `<td class="mono" style="font-size:12px;${bg}">${esc(val)}</td>`;
      }).join('');
      return `<tr><td style="width:72px"><b>${esc(n)}</b></td>${cells}</tr>`;
    }).join('');
    bodyHtml = `<div style="overflow-x:auto;margin-top:8px">
      <table class="tbl" style="width:100%">
        <thead><tr><th style="width:72px">${t('econ.th.node')}</th>${thCols}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
  } else if (h.nodeModels) {
    const rows = nodesOrder.filter(n => h.nodeModels[n]).map(n => {
      const nm = h.nodeModels[n];
      return `<tr>
        <td style="width:72px"><b>${esc(n)}</b></td>
        <td class="mono" style="font-size:12px">${esc(nm.model)}</td>
        <td style="width:80px"><span class="tag">${esc(nm.effort || '-')}</span></td>
      </tr>`;
    }).join('');
    bodyHtml = `<table class="tbl" style="width:100%;margin-top:8px"><tbody>${rows}</tbody></table>`;
  } else {
    bodyHtml = `<p class="dim" style="font-size:13px;margin-top:8px">${t('models.harness.externalNote')}</p>`;
  }

  return `<div class="e-card" style="padding:14px">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
      <div>
        <b style="font-size:15px">${esc(h.title)}</b>
        <span class="dim" style="font-size:12px;margin-left:6px">${esc(h.plan)}</span>
      </div>
      <div style="display:flex;align-items:center;gap:6px">
        <span class="tag">${t('models.harness.modelsCount')}: ${h.modelsReady}/${h.modelsTotal}</span>
        ${statusBadge}
      </div>
    </div>
    ${bodyHtml}
  </div>`;
}

function modelsHarnessesSectionHtml(cat) {
  const harnesses = cat.harnesses || [];
  if (!harnesses.length) return '';
  const tabs = [
    `<button type="button" class="side-tab${modelsFilterState.harness === 'all' ? ' on' : ''}" data-harness="all">${t('models.harness.all')}</button>`,
    ...harnesses.map(h => `<button type="button" class="side-tab${modelsFilterState.harness === h.id ? ' on' : ''}" data-harness="${esc(h.id)}">${esc(h.title)} (${h.modelsReady}/${h.modelsTotal})</button>`),
  ].join('');
  const shown = modelsFilterState.harness === 'all'
    ? harnesses
    : harnesses.filter(h => h.id === modelsFilterState.harness);
  const gridStyle = 'display:flex;flex-direction:column;gap:14px;margin-top:12px';
  return `<section class="e-card" style="margin-bottom:16px">
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
      <h3 style="margin:0">${t('models.harness.title')}</h3>
      <nav class="side-tabs" id="models-harness-tabs" style="margin:0">${tabs}</nav>
    </div>
    <div id="models-harness-cards" style="${gridStyle}">${shown.map(modelsHarnessCardHtml).join('')}</div>
  </section>`;
}

function modelsRowsHtml(items) {
  if (!items.length) {
    return `<tr><td colspan="6" class="dim" style="text-align:center;padding:24px">${t('models.noMatches')}</td></tr>`;
  }
  return items.map(m => {
    const desc = m.description ? `<div class="dim" style="font-size:12px;margin-top:4px">${esc(m.description)}</div>` : '';
    const limits = m.limits ? `<div class="dim" style="font-size:11px;margin-top:2px">${esc(m.limits)}</div>` : '';
    const keyBadge = m.envKey
      ? `<span class="tag" title="${esc(m.envKey)}">${esc(m.envKey)}: ${m.envReady ? t('models.key.ready') : t('models.key.missing')}</span>`
      : '';
    const statusBadge = m.ready
      ? `<span class="tag" style="background:var(--ok-bg,#e6f4ea);color:var(--ok-fg,#137333);font-weight:600">${t('models.status.ready')}</span>`
      : `<span class="tag" style="opacity:0.7">${t('models.status.off')} (${esc(m.status)})</span>`;
    return `<tr>
      <td>
        <div class="mono" style="font-weight:600;font-size:13px">${esc(m.address)}</div>
        <div class="dim" style="font-size:11px">${esc(m.plan)}</div>
        ${desc}${limits}
      </td>
      <td>
        <div><b>${esc(m.engine)}</b></div>
        <div><span class="tag">${esc(m.transport)}</span></div>
        ${keyBadge ? `<div style="margin-top:4px">${keyBadge}</div>` : ''}
      </td>
      <td>
        <div><b>${esc(m.tier)}</b></div>
        <div class="dim" style="font-size:12px">${esc(m.kind)}</div>
      </td>
      <td>${modelsStrengthsHtml(m.strengths)}</td>
      <td>${modelsCostHtml(m)}</td>
      <td>${statusBadge}</td>
    </tr>`;
  }).join('');
}

function modelsFilteredItems(cat) {
  const q = modelsFilterState.q.trim().toLowerCase();
  const activeHarness = modelsFilterState.harness !== 'all'
    ? (cat.harnesses || []).find(h => h.id === modelsFilterState.harness)
    : null;
  const allowedEngines = activeHarness ? activeHarness.engines : null;
  const list = (cat.models || []).filter(m => {
    if (allowedEngines && !allowedEngines.includes(m.engine)) return false;
    if (modelsFilterState.readyOnly && !m.ready) return false;
    if (modelsFilterState.transport && m.transport !== modelsFilterState.transport) return false;
    if (modelsFilterState.tier && m.tier !== modelsFilterState.tier) return false;
    if (q) {
      const hay = [m.address, m.engine, m.plan, m.strengths, m.description, m.kind, m.tier].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  if (modelsFilterState.sort === 'cheapestIn') {
    list.sort((a, b) => (a.rates ? a.rates.input : 1e9) - (b.rates ? b.rates.input : 1e9));
  } else if (modelsFilterState.sort === 'cheapestOut') {
    list.sort((a, b) => (a.rates ? a.rates.output : 1e9) - (b.rates ? b.rates.output : 1e9));
  }
  return list;
}

function modelsHtml(cat) {
  latestModelsCatalog = cat || null;
  if (!cat || !cat.present) {
    return `<section class="e-card"><p class="dim">${t('models.empty')}</p></section>`;
  }
  const all = cat.models || [];
  const readyCount = all.filter(m => m.ready).length;
  const bridgeCount = all.filter(m => m.transport === 'bridge').length;
  const providers = cat.apiProviders || [];
  const activeKeys = providers.filter(p => p.envReady).length;

  const kpiHtml = `<section class="tiles">
    <div class="tile"><div class="tile-n">${all.length}</div><div class="tile-l">${t('models.kpi.total')}</div></div>
    <div class="tile"><div class="tile-n">${readyCount}</div><div class="tile-l">${t('models.kpi.ready')}</div></div>
    <div class="tile"><div class="tile-n">${bridgeCount}</div><div class="tile-l">${t('models.kpi.bridge')}</div></div>
    <div class="tile"><div class="tile-n">${activeKeys} / ${providers.length}</div><div class="tile-l">${t('models.kpi.keys')}</div></div>
  </section>`;

  const policyHtml = `<section class="e-card" style="margin-bottom:16px;padding:12px 14px">
    <h3 style="margin:0 0 8px 0;font-size:14px">${t('models.policy.title')}</h3>
    <div style="display:flex;flex-direction:column;gap:4px;font-size:13px">
      <div>${t('models.policy.harness')}</div>
      <div>${t('models.policy.openrouter')}</div>
      <div><b>${t('models.policy.plumb')}</b></div>
    </div>
  </section>`;

  const providersHtml = providers.map(p => {
    const badge = p.envReady
      ? `<span class="tag" style="background:var(--ok-bg,#e6f4ea);color:var(--ok-fg,#137333)">${t('models.key.ready')}</span>`
      : `<span class="tag">${t('models.key.missing')}</span>`;
    return `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid var(--bd,rgba(128,128,128,0.15))">
      <div><b>${esc(p.title)}</b> <span class="mono dim" style="font-size:12px">${esc(p.hostname)}</span><div class="mono dim" style="font-size:11px">${esc(p.envKey)}</div></div>
      <div>${badge}</div>
    </div>`;
  }).join('');

  const profilesHtml = (cat.taskProfiles || []).map(tp => {
    return `<div style="padding:6px 0;border-bottom:1px solid var(--bd,rgba(128,128,128,0.15))">
      <div><b>${esc(tp.id)}</b> <span class="tag">${esc(tp.kind)}</span> <span class="tag">${esc(tp.tier)}</span> <span class="tag">${esc(tp.effort)}</span></div>
      <div class="dim" style="font-size:12px;margin-top:2px">${esc(tp.purpose || '')}</div>
    </div>`;
  }).join('');

  const filtered = modelsFilteredItems(cat);

  const serviceRoles = cat.serviceRoles || [];
  const serviceRolesHtml = serviceRoles.length
    ? `<section class="e-card" style="margin-bottom:16px">
        <h3 style="margin:0 0 8px 0">${t('models.service.title')}</h3>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px">
          ${serviceRoles.map(sr => {
            const parts = [
              `<div><span class="dim">${t('models.service.primary')}:</span> <code class="mono">${esc(sr.primary || '-')}</code></div>`,
              sr.analogue ? `<div><span class="dim">${t('models.service.analogue')}:</span> <code class="mono">${esc(sr.analogue)}</code></div>` : '',
              sr.fallback ? `<div><span class="dim">${t('models.service.fallback')}:</span> <code class="mono">${esc(sr.fallback)}</code></div>` : '',
            ].filter(Boolean).join('');
            return `<div class="e-card" style="padding:10px 12px">
              <div style="font-weight:600;margin-bottom:4px">${esc(sr.title || sr.id)}</div>
              <div style="font-size:12px;display:flex;flex-direction:column;gap:2px">${parts}</div>
              <div class="dim" style="font-size:12px;margin-top:6px">${esc(sr.purpose || '')}</div>
            </div>`;
          }).join('')}
        </div>
      </section>`
    : '';

  const declaredList = cat.declaredResources || [];
  const declaredRows = declaredList.length
    ? declaredList.map(dr => {
        const badge = dr.active
          ? `<span class="tag" style="background:var(--ok-bg,#e6f4ea);color:var(--ok-fg,#137333)">${t('models.declared.active')}${dr.plan ? ': ' + esc(dr.plan) : ''}</span>`
          : `<span class="tag">${t('models.declared.absent')}</span>`;
        return `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid var(--bd,rgba(128,128,128,0.15))">
          <div><b>${esc(dr.id)}</b><div class="mono dim" style="font-size:11px">${esc(dr.envVar)}</div></div>
          <div>${badge}</div>
        </div>`;
      }).join('')
    : `<p class="dim" style="font-size:13px">${t('models.declared.empty')}</p>`;
  const scanNote = `<div class="dim" style="font-size:12px;margin-top:8px">${t('models.declared.scanMode')}: <b>${cat.systemScanAllowed ? t('models.declared.scanAllowed') : t('models.declared.scanLocal')}</b></div>`;
  const declaredHtml = `<section class="e-card" style="margin-bottom:16px"><h3>${t('models.declared.title')}</h3>${declaredRows}${scanNote}</section>`;

  return `${kpiHtml}
  ${policyHtml}
  ${modelsHarnessesSectionHtml(cat)}
  ${serviceRolesHtml}
  ${declaredHtml}
  <div class="grid2" style="margin-bottom:16px">
    <section class="e-card"><h3>${t('models.providers.title')}</h3>${providersHtml}</section>
    <section class="e-card"><h3>${t('models.profiles.title')}</h3>${profilesHtml}</section>
  </div>
  <section class="e-card">
    <div class="tbl-head" style="flex-wrap:wrap;gap:8px;margin-bottom:12px">
      <div class="tbl-tools" style="display:flex;flex-wrap:wrap;gap:8px;width:100%">
        <input type="search" id="models-q" value="${esc(modelsFilterState.q)}" placeholder="${esc(t('models.filter.search'))}" style="min-width:220px;flex:1">
        <label style="display:inline-flex;align-items:center;gap:6px;font-size:13px;cursor:pointer">
          <input type="checkbox" id="models-ready" ${modelsFilterState.readyOnly ? 'checked' : ''}> ${t('models.filter.readyOnly')}
        </label>
        <select id="models-transport">
          <option value="">${t('models.filter.allTransports')}</option>
          <option value="harness" ${modelsFilterState.transport === 'harness' ? 'selected' : ''}>harness</option>
          <option value="cli" ${modelsFilterState.transport === 'cli' ? 'selected' : ''}>cli</option>
          <option value="bridge" ${modelsFilterState.transport === 'bridge' ? 'selected' : ''}>bridge</option>
          <option value="native" ${modelsFilterState.transport === 'native' ? 'selected' : ''}>native</option>
        </select>
        <select id="models-tier">
          <option value="">${t('models.filter.allTiers')}</option>
          <option value="light" ${modelsFilterState.tier === 'light' ? 'selected' : ''}>light</option>
          <option value="standard" ${modelsFilterState.tier === 'standard' ? 'selected' : ''}>standard</option>
          <option value="heavy" ${modelsFilterState.tier === 'heavy' ? 'selected' : ''}>heavy</option>
        </select>
        <select id="models-sort">
          <option value="default" ${modelsFilterState.sort === 'default' ? 'selected' : ''}>${t('models.sort.default')}</option>
          <option value="cheapestIn" ${modelsFilterState.sort === 'cheapestIn' ? 'selected' : ''}>${t('models.sort.cheapestIn')}</option>
          <option value="cheapestOut" ${modelsFilterState.sort === 'cheapestOut' ? 'selected' : ''}>${t('models.sort.cheapestOut')}</option>
        </select>
      </div>
    </div>
    <div style="overflow-x:auto">
      <table class="tbl" style="width:100%">
        <thead>
          <tr>
            <th>${t('models.col.model')}</th>
            <th>${t('models.col.channel')}</th>
            <th>${t('models.col.tier')}</th>
            <th>${t('models.col.strengths')}</th>
            <th>${t('models.col.cost')}</th>
            <th>${t('models.col.status')}</th>
          </tr>
        </thead>
        <tbody id="models-tbody">${modelsRowsHtml(filtered)}</tbody>
      </table>
    </div>
  </section>`;
}

function modelsRefreshRows() {
  if (!latestModelsCatalog) return;
  const tbody = document.getElementById('models-tbody');
  if (tbody) tbody.innerHTML = modelsRowsHtml(modelsFilteredItems(latestModelsCatalog));
}

function modelsBind() {
  const qEl = document.getElementById('models-q');
  const rEl = document.getElementById('models-ready');
  const trEl = document.getElementById('models-transport');
  const tiEl = document.getElementById('models-tier');
  const soEl = document.getElementById('models-sort');
  if (qEl) qEl.addEventListener('input', () => { modelsFilterState.q = qEl.value; modelsRefreshRows(); });
  if (rEl) rEl.addEventListener('change', () => { modelsFilterState.readyOnly = rEl.checked; modelsRefreshRows(); });
  if (trEl) trEl.addEventListener('change', () => { modelsFilterState.transport = trEl.value; modelsRefreshRows(); });
  if (tiEl) tiEl.addEventListener('change', () => { modelsFilterState.tier = tiEl.value; modelsRefreshRows(); });
  if (soEl) soEl.addEventListener('change', () => { modelsFilterState.sort = soEl.value; modelsRefreshRows(); });

  const hTabs = document.getElementById('models-harness-tabs');
  if (hTabs && latestModelsCatalog) {
    hTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-harness]');
      if (!btn) return;
      modelsFilterState.harness = btn.getAttribute('data-harness') || 'all';
      document.getElementById('models').innerHTML = modelsHtml(latestModelsCatalog);
      modelsBind();
    });
  }
}
