// The "Roles" tab: accumulated Run roles catalog with usage & route statistics.
// Source: generate.js -> rolesCatalog (.forma/dashboard/data/roles.cjs).

const rolesFilterState = {
  q: '',
  layer: 'all',
  usage: 'all',
  sort: 'uses',
};

let latestRolesCatalog = null;

function rolesLayerTag(layer) {
  if (layer === 'custom') return `<span class="tag" style="background:var(--accent-soft);color:var(--accent);font-weight:600">${t('roles.layer.custom')}</span>`;
  if (layer === 'template') return `<span class="tag" style="background:var(--ok-bg,#e6f4ea);color:var(--ok-fg,#137333);font-weight:600">${t('roles.layer.template')}</span>`;
  return `<span class="tag">${t('roles.layer.core')}</span>`;
}

function rolesFiltered(items) {
  const q = rolesFilterState.q.trim().toLowerCase();
  const out = items.filter((r) => {
    if (rolesFilterState.layer !== 'all' && r.layer !== rolesFilterState.layer) return false;
    if (rolesFilterState.usage === 'used' && r.usesTotal <= 0) return false;
    if (rolesFilterState.usage === 'unused' && r.usesTotal > 0) return false;
    if (q) {
      const hay = [
        r.name,
        r.description || '',
        r.model || '',
        r.tier || '',
        (r.skills || []).join(' '),
        (r.engines || []).join(' '),
      ].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  out.sort((a, b) => {
    if (rolesFilterState.sort === 'name') return a.name.localeCompare(b.name);
    if (rolesFilterState.sort === 'recent') {
      const da = a.lastUsed || '';
      const db = b.lastUsed || '';
      if (da !== db) return db.localeCompare(da);
      return (b.usesTotal - a.usesTotal) || a.name.localeCompare(b.name);
    }
    return (b.usesTotal - a.usesTotal) || (b.directCount - a.directCount) || a.name.localeCompare(b.name);
  });
  return out;
}

function rolesRowsHtml(items) {
  if (!items.length) {
    return `<tr><td colspan="5" class="dim" style="text-align:center;padding:24px">${t('roles.noMatches')}</td></tr>`;
  }
  return items.map((r) => {
    const desc = r.description ? `<div class="dim" style="font-size:12px;margin-top:3px;line-height:1.4">${esc(r.description)}</div>` : '';
    const engTags = (r.engines || []).map((e) => `<span class="tag" style="font-size:11px">${esc(e)}</span>`).join(' ');
    const skillsHtml = (r.skills && r.skills.length)
      ? `<div style="margin-top:4px">${r.skills.map((s) => `<span class="tag" style="font-size:11px">${esc(s)}</span>`).join(' ')}</div>`
      : '';
    const modelLine = r.model
      ? `<div class="mono" style="font-size:12px;font-weight:600">${esc(r.model)}</div>`
      : `<div class="dim" style="font-size:12px">—</div>`;
    const tierLine = [r.tier, r.effort].filter(Boolean).map((x) => `<span class="tag" style="font-size:11px">${esc(x)}</span>`).join(' ');

    const usesBadge = r.usesTotal > 0
      ? `<span class="mono" style="font-size:16px;font-weight:700">${r.usesTotal}</span>`
      : `<span class="mono dim" style="font-size:15px">0</span>`;
    const usesSub = r.usesTotal > 0
      ? `<div class="dim" style="font-size:11px;margin-top:2px">${t('roles.usesBreakdown', { done: r.usesDone, live: r.usesLive, attempts: r.attemptsCount })}</div>`
      : `<div class="dim" style="font-size:11px;margin-top:2px">${t('roles.neverUsed')}</div>`;

    const routeParts = [];
    if (r.directCount > 0) routeParts.push(`<span class="tag" style="background:var(--ok-bg,#e6f4ea);color:var(--ok-fg,#137333);font-weight:600">${t('roles.route.direct')}: ${r.directCount}</span>`);
    if (r.kitCount > 0) routeParts.push(`<span class="tag">${t('roles.route.kit')}: ${r.kitCount}</span>`);
    if (r.createdCount > 0) routeParts.push(`<span class="tag" style="background:var(--accent-soft);color:var(--accent)">${t('roles.delta.created')}: ${r.createdCount}</span>`);
    if (r.extendedCount > 0) routeParts.push(`<span class="tag">${t('roles.delta.extended')}: ${r.extendedCount}</span>`);
    const routeHtml = routeParts.length ? routeParts.join(' ') : '<span class="dim">—</span>';

    const lastHtml = r.lastUsed
      ? `<span class="mono" style="font-size:12px">${esc(r.lastUsed)}</span>`
      : '<span class="dim">—</span>';

    return `<tr>
      <td style="min-width:260px">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
          <span class="mono" style="font-weight:700;font-size:13px">${esc(r.name)}</span>
          ${rolesLayerTag(r.layer)}
          ${engTags}
        </div>
        ${desc}
      </td>
      <td style="min-width:170px">
        ${modelLine}
        <div style="margin-top:3px">${tierLine}</div>
        ${skillsHtml}
      </td>
      <td style="white-space:nowrap">${usesBadge}${usesSub}</td>
      <td style="min-width:180px"><div style="display:flex;flex-wrap:wrap;gap:4px">${routeHtml}</div></td>
      <td style="white-space:nowrap">${lastHtml}</td>
    </tr>`;
  }).join('');
}

function rolesHtml(cat) {
  latestRolesCatalog = cat;
  if (!cat || !Array.isArray(cat.roles)) {
    return `<div class="chain-clean">${t('roles.noData')}</div>`;
  }
  const s = cat.summary || {};
  const kpis = `<section class="tiles" style="margin-bottom:16px">
    <div class="tile"><div class="num">${s.totalRoles || 0}</div><div class="lbl">${t('roles.kpi.total')}</div></div>
    <div class="tile"><div class="num">${s.usedRoles || 0}</div><div class="lbl">${t('roles.kpi.used', { unused: s.unusedRoles || 0 })}</div></div>
    <div class="tile"><div class="num">${s.totalUses || 0}</div><div class="lbl">${t('roles.kpi.totalUses')}</div></div>
    <div class="tile"><div class="num">${s.directPct || 0}%</div><div class="lbl">${t('roles.kpi.directShare', { direct: s.directUses || 0, kit: s.kitUses || 0 })}</div></div>
  </section>`;

  const filtered = rolesFiltered(cat.roles);
  const filters = `<div class="tbl-tools" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
    <input type="search" id="roles-q" value="${esc(rolesFilterState.q)}" placeholder="${esc(t('roles.search.ph'))}">
    <select id="roles-layer">
      <option value="all"${rolesFilterState.layer === 'all' ? ' selected' : ''}>${t('roles.filter.layerAll')}</option>
      <option value="core"${rolesFilterState.layer === 'core' ? ' selected' : ''}>${t('roles.layer.core')}</option>
      <option value="template"${rolesFilterState.layer === 'template' ? ' selected' : ''}>${t('roles.layer.template')}</option>
      <option value="custom"${rolesFilterState.layer === 'custom' ? ' selected' : ''}>${t('roles.layer.custom')}</option>
    </select>
    <select id="roles-usage">
      <option value="all"${rolesFilterState.usage === 'all' ? ' selected' : ''}>${t('roles.filter.usageAll')}</option>
      <option value="used"${rolesFilterState.usage === 'used' ? ' selected' : ''}>${t('roles.filter.usedOnly')}</option>
      <option value="unused"${rolesFilterState.usage === 'unused' ? ' selected' : ''}>${t('roles.filter.unusedOnly')}</option>
    </select>
    <select id="roles-sort">
      <option value="uses"${rolesFilterState.sort === 'uses' ? ' selected' : ''}>${t('roles.sort.uses')}</option>
      <option value="name"${rolesFilterState.sort === 'name' ? ' selected' : ''}>${t('roles.sort.name')}</option>
      <option value="recent"${rolesFilterState.sort === 'recent' ? ' selected' : ''}>${t('roles.sort.recent')}</option>
    </select>
  </div>`;

  const table = `<section class="e-card">
    <div class="tbl-head">
      <div>
        <h3 style="margin:0">${t('roles.title')} (${filtered.length}/${cat.roles.length})</h3>
        <div class="dim" style="font-size:12px;margin-top:2px">${t('roles.lead')}</div>
      </div>
      ${filters}
    </div>
    <div style="overflow-x:auto;margin-top:12px">
      <table class="etable">
        <thead>
          <tr>
            <th>${t('roles.col.role')}</th>
            <th>${t('roles.col.model')}</th>
            <th>${t('roles.col.uses')}</th>
            <th>${t('roles.col.routes')}</th>
            <th>${t('roles.col.lastUsed')}</th>
          </tr>
        </thead>
        <tbody id="roles-tbody">${rolesRowsHtml(filtered)}</tbody>
      </table>
    </div>
  </section>`;

  return kpis + table;
}

function rolesRedrawRows() {
  const el = document.getElementById('roles');
  if (!el || !latestRolesCatalog) return;
  const focusId = document.activeElement && document.activeElement.id;
  const selStart = focusId === 'roles-q' ? document.activeElement.selectionStart : null;
  el.innerHTML = rolesHtml(latestRolesCatalog);
  rolesBind();
  if (focusId === 'roles-q') {
    const qEl = document.getElementById('roles-q');
    if (qEl) {
      qEl.focus();
      if (selStart !== null) qEl.setSelectionRange(selStart, selStart);
    }
  }
}

function rolesBind() {
  const qEl = document.getElementById('roles-q');
  const layerEl = document.getElementById('roles-layer');
  const usageEl = document.getElementById('roles-usage');
  const sortEl = document.getElementById('roles-sort');
  if (qEl) qEl.oninput = (e) => { rolesFilterState.q = e.target.value; rolesRedrawRows(); };
  if (layerEl) layerEl.onchange = (e) => { rolesFilterState.layer = e.target.value; rolesRedrawRows(); };
  if (usageEl) usageEl.onchange = (e) => { rolesFilterState.usage = e.target.value; rolesRedrawRows(); };
  if (sortEl) sortEl.onchange = (e) => { rolesFilterState.sort = e.target.value; rolesRedrawRows(); };
}
