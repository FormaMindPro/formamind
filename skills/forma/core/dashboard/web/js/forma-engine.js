// "Forma Engine" tab: 5-layer architecture map, flow diagram, engine filter, CSV/XLSX export, and complete file table.
'use strict';

let FE_DATA = null;
let FE_LAYER = 0;
let FE_ENGINE = '';
let FE_QUERY = '';

function feLang() {
  return (typeof i18nLang === 'function' ? i18nLang() : 'en') === 'ru' ? 'ru' : 'en';
}

function feLayerBlocks() {
  return [
    { id: 1, blocks: [
      { name: t('fe.b1_1'), files: 'skills/forma/core/AGENTS.md, SKILL.md, engines.json, .env.example' },
      { name: t('fe.b1_2'), files: 'core/rules/guard-core-cycle.cjs, guard-delete.cjs, protected-paths.json' },
      { name: t('fe.b1_3'), files: 'core/i18n/keys.json, index.cjs, names.cjs, messages/{en,ru}.json' }
    ]},
    { id: 2, blocks: [
      { name: t('fe.b2_1'), files: 'adapters/<engine>/agents/{intent,spec,kit,run,core,extractor}.md' },
      { name: t('fe.b2_2'), files: 'scripts/dispatch-{node,address,prompt}.cjs, external-model-bridge.cjs, model-catalog.cjs' },
      { name: t('fe.b2_3'), files: 'core/plumb/plumb-run.cjs, scripts/plumb-*.cjs, core/living/dictionary/*' }
    ]},
    { id: 3, blocks: [
      { name: t('fe.b3_1'), files: 'core/board/{new-card,setup-card,card-move,check-ready,check-board,cycle-report}.cjs, checks/*' },
      { name: t('fe.b3_2'), files: 'scripts/{ledger-recorder,card-session-spend,session-economy}.cjs, dashboard/economy.cjs' },
      { name: t('fe.b3_3'), files: 'core/dashboard/{serve.js,generate.js,schema-manifest.cjs,schema.cjs}, data/*, web/*' },
      { name: t('fe.b3_4'), files: 'core/skills/*, core/manual/*, scripts/build-*-graph*.cjs, graph-query.cjs' }
    ]},
    { id: 4, blocks: [
      { name: t('fe.b4_1'), files: 'adapters/{claude,gemini,codex,qoder,zcode,minimax}/*, core/extensions/*' },
      { name: t('fe.b4_2'), files: 'bin/forma.cjs, scripts/{scaffold-engine,engine-to-protocol,uninstall}.cjs, core/verify/*' },
      { name: t('fe.b4_3'), files: 'scripts/{check-release,forma-commit,test-runner}.cjs, test/*, docs/*, assets/*' }
    ]},
    { id: 5, blocks: [
      { name: t('fe.b5_1'), files: 'core/project/config/{PROJECT,CONFIG,ROUTE,SETUP}.md, models.json, RULES.md, VARS/*' },
      { name: t('fe.b5_2'), files: 'core/project/{brief,goals (9),cards,ops}/*' },
      { name: t('fe.b5_3'), files: 'core/project/{mockups,reference,adr,docs,experience}/*, _scaffold/{en,ru}/extensions/*' }
    ]}
  ];
}

function feFilteredFiles(m) {
  const lang = feLang();
  const q = FE_QUERY.trim().toLowerCase();
  const layerMap = {};
  for (const l of (m.layers || [])) layerMap[l.id] = l[lang] || l.en;

  const out = [];
  for (const f of (m.files || [])) {
    if (FE_LAYER && f.layer !== FE_LAYER) continue;
    if (FE_ENGINE === 'shared' && f.engine !== 'shared') continue;
    if (FE_ENGINE && FE_ENGINE !== 'shared' && f.engine !== 'shared' && f.engine !== FE_ENGINE) continue;
    const desc = (f.desc && (f.desc[lang] || f.desc.en)) || '';
    const engLabel = f.engine === 'shared' ? t('fe.sharedLabel') : f.engine;
    if (q) {
      const hay = (f.path + ' ' + desc + ' ' + engLabel + ' ' + (layerMap[f.layer] || '')).toLowerCase();
      if (!hay.includes(q)) continue;
    }
    out.push({ f, desc, engLabel, layerName: layerMap[f.layer] || ('Layer ' + f.layer) });
  }
  return out;
}

function feRenderTableRows(m) {
  const list = feFilteredFiles(m);
  const countEl = document.getElementById('fe-shown');
  if (countEl) countEl.textContent = t('fe.shown', { n: list.length });

  const rows = [];
  let lastLayer = 0;
  for (const { f, desc, engLabel, layerName } of list) {
    if (f.layer !== lastLayer) {
      lastLayer = f.layer;
      rows.push(`<tr class="fe-lsep"><td colspan="6"><strong>${esc(layerName)}</strong></td></tr>`);
    }
    rows.push(
      `<tr>` +
        `<td class="fe-num">${f.num}</td>` +
        `<td class="fe-ltag">L${f.layer}</td>` +
        `<td><span class="chip">${esc(engLabel)}</span></td>` +
        `<td><code>${esc(f.dir)}</code></td>` +
        `<td><code>${esc(f.name)}</code></td>` +
        `<td>${esc(desc)}</td>` +
      `</tr>`
    );
  }
  return rows.join('');
}

// --- Pure JS CSV & XLSX export (zero external dependencies) ---
function feDownloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function feExportCsv(m) {
  const list = feFilteredFiles(m);
  const headers = [t('fe.col.num'), t('fe.col.layer'), t('fe.col.engine'), t('fe.col.path'), t('fe.col.file'), t('fe.col.desc')];
  const csvEsc = (v) => '"' + String(v).replace(/"/g, '""') + '"';
  const lines = [headers.map(csvEsc).join(',')];
  for (const { f, desc, engLabel, layerName } of list) {
    lines.push([f.num, layerName, engLabel, f.dir, f.name, desc].map(csvEsc).join(','));
  }
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  feDownloadBlob(blob, 'forma-engine-map.csv');
}

function feCrc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c ^= bytes[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function feBuildZip(entries) {
  const enc = new TextEncoder();
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const e of entries) {
    const nameBytes = enc.encode(e.name);
    const data = enc.encode(e.content);
    const crc = feCrc32(data);
    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lh.set(nameBytes, 30);
    locals.push(lh, data);

    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);
    centrals.push(ch);
    offset += lh.length + data.length;
  }
  const cdSize = centrals.reduce((s, a) => s + a.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  return new Blob([...locals, ...centrals, eocd], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
}

function feExportXlsx(m) {
  const list = feFilteredFiles(m);
  const xmlEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
  const cell = (v) => typeof v === 'number'
    ? `<c t="n"><v>${v}</v></c>`
    : `<c t="inlineStr"><is><t>${xmlEsc(v)}</t></is></c>`;
  const headers = [t('fe.col.num'), t('fe.col.layer'), t('fe.col.engine'), t('fe.col.path'), t('fe.col.file'), t('fe.col.desc')];
  const rowsXml = [`<row>${headers.map(cell).join('')}</row>`];
  for (const { f, desc, engLabel, layerName } of list) {
    rowsXml.push(`<row>${[f.num, layerName, engLabel, f.dir, f.name, desc].map(cell).join('')}</row>`);
  }
  const sheetXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
    rowsXml.join('') + '</sheetData></worksheet>';
  const ctXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
    '</Types>';
  const relsXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    '</Relationships>';
  const wbXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<sheets><sheet name="Forma Engine" sheetId="1" r:id="rId1"/></sheets></workbook>';
  const wbRelsXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
    '</Relationships>';

  const blob = feBuildZip([
    { name: '[Content_Types].xml', content: ctXml },
    { name: '_rels/.rels', content: relsXml },
    { name: 'xl/workbook.xml', content: wbXml },
    { name: 'xl/_rels/workbook.xml.rels', content: wbRelsXml },
    { name: 'xl/worksheets/sheet1.xml', content: sheetXml }
  ]);
  feDownloadBlob(blob, 'forma-engine-map.xlsx');
}

function formaEngineHtml(m) {
  FE_DATA = m || null;
  if (!m || !m.totalFiles) {
    return `<section class="e-card"><h2>${t('fe.title')}</h2><p class="dim">${t('fe.empty')}</p></section>`;
  }
  const lang = feLang();
  const layers = m.layers || [];
  const engines = m.engines || [];
  const blockDefs = feLayerBlocks();
  const initialList = feFilteredFiles(m);

  const summaryChips = layers.map((l) =>
    `<span class="chip${FE_LAYER === l.id ? ' on' : ''}" style="cursor:pointer" data-fe-chip="${l.id}">${esc(l[lang] || l.en)}: <b>${l.count}</b></span>`
  ).join('');

  const engineChips = `<span class="chip${FE_ENGINE === 'shared' ? ' on' : ''}" style="cursor:pointer" data-fe-eng="shared">${t('fe.sharedLabel')}: <b>${m.sharedCount || 0}</b></span>` +
    engines.map((e) =>
      `<span class="chip${FE_ENGINE === e.id ? ' on' : ''}" style="cursor:pointer" data-fe-eng="${esc(e.id)}">${esc(e.id)}: <b>${e.ownCount}</b> <span class="dim">/ ${e.totalCount}</span></span>`
    ).join('');

  const layerCards = layers.map((l) => {
    const def = blockDefs.find((b) => b.id === l.id) || { blocks: [] };
    return `<section class="e-card" style="margin-bottom:12px">` +
      `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:8px">` +
        `<h3 style="margin:0">${esc(l[lang] || l.en)}</h3>` +
        `<span class="meta"><b>${l.count}</b></span>` +
      `</div>` +
      `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px">` +
        def.blocks.map((b) =>
          `<div style="padding:10px;border:1px solid var(--bd,#2a2f3a);border-radius:8px;background:rgba(128,128,128,0.04)">` +
            `<div style="font-weight:600;margin-bottom:4px">${esc(b.name)}</div>` +
            `<div class="meta" style="word-break:break-word"><code>${esc(b.files)}</code></div>` +
          `</div>`
        ).join('') +
      `</div>` +
    `</section>`;
  }).join('');

  const flowDiagram = `<section class="e-card" style="margin-bottom:12px">` +
    `<h3 style="margin-top:0">${t('fe.diagramTitle')}</h3>` +
    `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:13px">` +
      layers.map((l, idx) =>
        `<div style="padding:8px 12px;border:1px solid var(--bd,#2a2f3a);border-radius:8px;background:rgba(128,128,128,0.06)">` +
          `<strong>${esc(l[lang] || l.en)}</strong> <span class="meta">(${l.count})</span>` +
        `</div>` + (idx < layers.length - 1 ? `<span style="font-weight:700">→</span>` : '')
      ).join('') +
    `</div>` +
  `</section>`;

  const layerOpts = layers.map((l) =>
    `<option value="${l.id}"${FE_LAYER === l.id ? ' selected' : ''}>${esc(l[lang] || l.en)} (${l.count})</option>`
  ).join('');

  const engOpts = `<option value="shared"${FE_ENGINE === 'shared' ? ' selected' : ''}>${t('fe.sharedOnly')} (${m.sharedCount || 0})</option>` +
    engines.map((e) =>
      `<option value="${esc(e.id)}"${FE_ENGINE === e.id ? ' selected' : ''}>${esc(e.id)} (${e.totalCount}: ${m.sharedCount || 0} + ${e.ownCount})</option>`
    ).join('');

  return `<div class="e-card" style="margin-bottom:12px">` +
      `<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:8px">` +
        `<div><h2 style="margin:0 0 4px 0">${t('fe.title')}</h2><p class="dim" style="margin:0">${t('fe.lede')}</p></div>` +
        `<div style="font-size:15px"><span>${t('fe.totalFiles')}:</span> <strong>${m.totalFiles}</strong></div>` +
      `</div>` +
      `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px">${summaryChips}</div>` +
      `<div class="dim" style="font-size:12px;margin-top:10px">${t('fe.engineCounts')}:</div>` +
      `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px">${engineChips}</div>` +
    `</div>` +
    layerCards +
    flowDiagram +
    `<section class="e-card">` +
      `<div class="tbl-head" style="margin-bottom:10px">` +
        `<div><h3 style="margin:0">${t('fe.tableTitle')}</h3><span class="meta" id="fe-shown">${t('fe.shown', { n: initialList.length })}</span></div>` +
        `<div class="tbl-tools" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">` +
          `<input type="search" id="fe-q" value="${esc(FE_QUERY)}" placeholder="${esc(t('fe.searchPh'))}">` +
          `<select id="fe-layer"><option value="0">${t('fe.allLayers')} (${m.totalFiles})</option>${layerOpts}</select>` +
          `<select id="fe-engine"><option value="">${t('fe.allEngines')} (${m.totalFiles})</option>${engOpts}</select>` +
          `<button type="button" class="chip" id="fe-csv">${t('fe.exportCsv')}</button>` +
          `<button type="button" class="chip" id="fe-xlsx">${t('fe.exportXlsx')}</button>` +
        `</div>` +
      `</div>` +
      `<div style="overflow-x:auto">` +
        `<table class="fe-tbl" style="width:100%;border-collapse:collapse;font-size:13px">` +
          `<thead><tr>` +
            `<th style="text-align:left;padding:6px;border-bottom:1px solid var(--bd,#2a2f3a)">${t('fe.col.num')}</th>` +
            `<th style="text-align:left;padding:6px;border-bottom:1px solid var(--bd,#2a2f3a)">${t('fe.col.layer')}</th>` +
            `<th style="text-align:left;padding:6px;border-bottom:1px solid var(--bd,#2a2f3a)">${t('fe.col.engine')}</th>` +
            `<th style="text-align:left;padding:6px;border-bottom:1px solid var(--bd,#2a2f3a)">${t('fe.col.path')}</th>` +
            `<th style="text-align:left;padding:6px;border-bottom:1px solid var(--bd,#2a2f3a)">${t('fe.col.file')}</th>` +
            `<th style="text-align:left;padding:6px;border-bottom:1px solid var(--bd,#2a2f3a)">${t('fe.col.desc')}</th>` +
          `</tr></thead>` +
          `<tbody id="fe-tbody">${feRenderTableRows(m)}</tbody>` +
        `</table>` +
      `</div>` +
    `</section>`;
}

function formaEngineBind() {
  const qEl = document.getElementById('fe-q');
  const lEl = document.getElementById('fe-layer');
  const eEl = document.getElementById('fe-engine');
  const tbody = document.getElementById('fe-tbody');
  const refresh = () => {
    if (tbody && FE_DATA) tbody.innerHTML = feRenderTableRows(FE_DATA);
  };
  if (qEl) qEl.oninput = () => { FE_QUERY = qEl.value; refresh(); };
  if (lEl) lEl.onchange = () => { FE_LAYER = Number(lEl.value) || 0; refresh(); };
  if (eEl) eEl.onchange = () => { FE_ENGINE = eEl.value || ''; refresh(); };
  document.querySelectorAll('[data-fe-chip]').forEach((el) => {
    el.onclick = () => {
      const id = Number(el.dataset.feChip) || 0;
      FE_LAYER = FE_LAYER === id ? 0 : id;
      if (lEl) lEl.value = String(FE_LAYER);
      document.querySelectorAll('[data-fe-chip]').forEach((c) => c.classList.toggle('on', Number(c.dataset.feChip) === FE_LAYER));
      refresh();
    };
  });
  document.querySelectorAll('[data-fe-eng]').forEach((el) => {
    el.onclick = () => {
      const id = el.dataset.feEng || '';
      FE_ENGINE = FE_ENGINE === id ? '' : id;
      if (eEl) eEl.value = FE_ENGINE;
      document.querySelectorAll('[data-fe-eng]').forEach((c) => c.classList.toggle('on', c.dataset.feEng === FE_ENGINE));
      refresh();
    };
  });
  const csvBtn = document.getElementById('fe-csv');
  const xlsxBtn = document.getElementById('fe-xlsx');
  if (csvBtn && FE_DATA) csvBtn.onclick = () => feExportCsv(FE_DATA);
  if (xlsxBtn && FE_DATA) xlsxBtn.onclick = () => feExportXlsx(FE_DATA);
}
