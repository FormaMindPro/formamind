'use strict';

// Deterministic 0-token FormaMind architecture graph model builder.
// Reads protocol contracts, rules, engines, and live filesystem census
// from projectRoot and emits a single JSON structure consumed by both
// the live dashboard (renderFormaTree) and the standalone HTML builder.

const fs = require('fs');
const path = require('path');

function toPosix(p) {
  return String(p || '').replace(/\\/g, '/');
}

function existsRel(root, rel) {
  if (!rel || typeof rel !== 'string') return false;
  try {
    return fs.existsSync(path.join(root, rel));
  } catch (_) {
    return false;
  }
}

function filterExistingPaths(root, list) {
  const seen = new Set();
  const out = [];
  for (const item of list || []) {
    const rel = toPosix(item).trim();
    if (!rel || seen.has(rel)) continue;
    if (existsRel(root, rel)) {
      seen.add(rel);
      out.push(rel);
    }
  }
  return out;
}

function safeReadText(root, rel) {
  const full = path.join(root, rel);
  try {
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) return null;
    return fs.readFileSync(full, 'utf8');
  } catch (_) {
    return null;
  }
}

function safeReadJson(root, rel) {
  const txt = safeReadText(root, rel);
  if (txt == null) return null;
  try {
    return JSON.parse(txt);
  } catch (_) {
    return null;
  }
}

function countFileLines(root, rel) {
  const txt = safeReadText(root, rel);
  if (txt == null) return null;
  const norm = txt.replace(/\r\n/g, '\n');
  const trimmed = norm.endsWith('\n') ? norm.slice(0, -1) : norm;
  if (trimmed.length === 0) return 0;
  return trimmed.split('\n').length;
}

function listDir(root, rel) {
  const full = path.join(root, rel);
  try {
    if (!fs.existsSync(full) || !fs.statSync(full).isDirectory()) return [];
    return fs.readdirSync(full, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  } catch (_) {
    return [];
  }
}

function walkFiles(root, rel, opts) {
  const maxDepth = (opts && typeof opts.maxDepth === 'number') ? opts.maxDepth : 12;
  const out = [];
  function rec(cur, depth) {
    if (depth > maxDepth) return;
    const entries = listDir(root, cur);
    for (const e of entries) {
      if (e.name === 'node_modules' || e.name === '.git' || e.name === 'target') continue;
      const next = cur ? toPosix(path.join(cur, e.name)) : e.name;
      if (e.isDirectory()) rec(next, depth + 1);
      else if (e.isFile()) out.push(next);
    }
  }
  rec(toPosix(rel), 0);
  return out;
}

function firstExisting(root, candidates) {
  for (const rel of candidates) {
    if (existsRel(root, rel)) return toPosix(rel);
  }
  return null;
}

function isTestFile(name) {
  return /\.test\.(cjs|js|mjs|ts)$/i.test(name) || /^test-.*\.(cjs|js|mjs)$/i.test(name);
}

function parseAgentsSections(root) {
  const agentsPath = firstExisting(root, [
    'AGENTS.md',
    '.forma/protocol/skills/forma/core/AGENTS.md'
  ]);
  if (!agentsPath) {
    return { path: null, totalLines: 0, sections: [] };
  }
  const raw = safeReadText(root, agentsPath) || '';
  const norm = raw.replace(/\r\n/g, '\n');
  const trimmed = norm.endsWith('\n') ? norm.slice(0, -1) : norm;
  const lines = trimmed.length === 0 ? [] : trimmed.split('\n');
  const totalLines = lines.length;

  const headingIdx = [];
  for (let i = 0; i < lines.length; i++) {
    const m = /^(#{1,2})\s+(.+?)\s*$/.exec(lines[i]);
    if (m) headingIdx.push({ line: i + 1, level: m[1].length, text: m[2] });
  }

  function findHeadingLine(re) {
    const hit = headingIdx.find((h) => re.test(h.text));
    return hit ? hit.line : null;
  }

  const orientStart = findHeadingLine(/^Orientation/i);
  const s1Start = findHeadingLine(/^1\.\s/);
  const s2Start = findHeadingLine(/^2\.\s/);
  const s3Start = findHeadingLine(/^3\.\s/);
  const s5Start = findHeadingLine(/^5\.\s/);
  const s6Start = findHeadingLine(/^6\.\s/);

  const rawDefs = [];
  if (totalLines > 0) {
    const boundaries = [
      { id: 'r-preamble', key: 'preamble', title: 'Preamble', start: 1, end: orientStart ? orientStart - 1 : totalLines },
      orientStart ? { id: 'r-orient', key: 'orientation', title: 'Orientation: 5 nodes + 5 helpers', start: orientStart, end: s1Start ? s1Start - 1 : totalLines } : null,
      s1Start ? { id: 'r-s1', key: 's1', title: '1. Five pairs + invariants', start: s1Start, end: s2Start ? s2Start - 1 : totalLines } : null,
      s2Start ? { id: 'r-s2', key: 's2', title: '2. Route (10 epics)', start: s2Start, end: s3Start ? s3Start - 1 : totalLines } : null,
      s3Start ? { id: 'r-s34', key: 's3_4', title: '3. Thresholds & 4. Position marker', start: s3Start, end: s5Start ? s5Start - 1 : totalLines } : null,
      s5Start ? { id: 'r-s5', key: 's5', title: '5. Prohibitions (1-20)', start: s5Start, end: s6Start ? s6Start - 1 : totalLines } : null,
      s6Start ? { id: 'r-s67', key: 's6_7', title: '6. Card & 7. Board', start: s6Start, end: totalLines } : null
    ].filter(Boolean);

    for (const b of boundaries) {
      if (b.start <= b.end && b.start >= 1) {
        rawDefs.push({
          id: b.id,
          key: b.key,
          title: b.title,
          start: b.start,
          end: b.end,
          lines: b.end - b.start + 1,
          path: agentsPath
        });
      }
    }
  }

  return { path: agentsPath, totalLines, sections: rawDefs };
}

function parseProjectEpics(root) {
  const projectMdPath = firstExisting(root, ['project/config/PROJECT.md']);
  const txt = projectMdPath ? safeReadText(root, projectMdPath) : null;
  const map = {};
  if (!txt) return { path: projectMdPath, lines: 0, epics: map, activeHarnessCount: 0, activeHarnesses: [] };

  const lines = txt.replace(/\r\n/g, '\n');
  const trimmed = lines.endsWith('\n') ? lines.slice(0, -1) : lines;
  const lineArr = trimmed.length === 0 ? [] : trimmed.split('\n');

  let inDefaultsTable = false;
  let activeHarnesses = [];
  for (const line of lineArr) {
    const em = /^\|\s*`([a-z]+)`\s*\|\s*([^|]+?)\s*\|/.exec(line);
    if (em && !map[em[1]]) {
      const code = em[1];
      const name = em[2].trim();
      if (/^\d+\.\s/.test(name)) {
        map[code] = name;
      }
    }
    if (/k:routes\.node_defaults/.test(line)) {
      inDefaultsTable = true;
      continue;
    }
    if (inDefaultsTable && /^\|/.test(line)) {
      const cols = line.split('|').slice(1, -1).map((c) => c.trim());
      if (cols.length >= 2 && !/^[-:\s]+$/.test(cols[0])) {
        activeHarnesses = cols.slice(1).map((h) => h.replace(/\s*\(.*?\)\s*/g, '').replace(/`/g, '').trim()).filter(Boolean);
        inDefaultsTable = false;
      }
    }
  }

  return {
    path: projectMdPath,
    lines: lineArr.length,
    epics: map,
    activeHarnessCount: activeHarnesses.length,
    activeHarnesses
  };
}

function parseModelsConfig(root) {
  const modelsPath = firstExisting(root, ['project/config/models.json']);
  const raw = modelsPath ? safeReadJson(root, modelsPath) : null;
  const nodeModels = {};
  if (!raw || typeof raw !== 'object') return { path: modelsPath, nodeModels };

  const presets = raw.harness_presets || raw.presets || {};
  const activeEngineJson = safeReadJson(root, '.forma/living/active-engine.json');
  const preferredEngine = (activeEngineJson && activeEngineJson.engine) || null;
  const presetOrder = preferredEngine && presets[preferredEngine]
    ? [preferredEngine, ...Object.keys(presets).filter((k) => k !== preferredEngine)]
    : Object.keys(presets);

  for (const engId of presetOrder) {
    const entry = presets[engId];
    if (!entry || typeof entry !== 'object') continue;
    const activeName = entry.active || entry.default;
    const map = (entry.presets && activeName && entry.presets[activeName]) || entry.nodes || entry.node_defaults;
    if (map && typeof map === 'object') {
      for (const [role, val] of Object.entries(map)) {
        const key = role.toLowerCase();
        if (!nodeModels[key]) {
          nodeModels[key] = typeof val === 'string'
            ? val
            : (val && (val.model || val.id || val.label || null));
        }
      }
      if (Object.keys(nodeModels).length >= 5) break;
    }
  }

  return { path: modelsPath, nodeModels };
}

function extractRoleSummary(root, rel) {
  const txt = safeReadText(root, rel);
  if (!txt) return '';
  const fm = /^---\s*\n([\s\S]*?)\n---/.exec(txt.replace(/\r\n/g, '\n'));
  if (!fm) return '';
  const desc = /^description:\s*(.+)$/m.exec(fm[1]);
  if (!desc) return '';
  return desc[1].trim().replace(/^["']|["']$/g, '').slice(0, 140);
}

function parseVersions(root) {
  const pkgJson = safeReadJson(root, '.forma/protocol/package.json');
  const pluginJson = safeReadJson(root, '.forma/protocol/.claude-plugin/plugin.json');
  const manifestJson = safeReadJson(root, '.forma/install-manifest.json');
  const protocolVersion = (pkgJson && pkgJson.version) || (pluginJson && pluginJson.version) || null;
  const manifestVersion = (manifestJson && manifestJson.version) || null;
  const versionDrift = Boolean(protocolVersion && manifestVersion && protocolVersion !== manifestVersion);
  return { protocolVersion, manifestVersion, versionDrift };
}

function buildProhibitions(root) {
  const specs = [
    { num: 1, key: 'independent_confirm', nodes: ['n-intent', 'n-spec', 'n-kit', 'n-run', 'n-core'], runtime: ['.claude/hooks/guard-run-boundaries.cjs', '.forma/bin/forma-core.wasm'], checks: ['.forma/rules/guard-route-transition.cjs', '.forma/board/card-move.cjs'] },
    { num: 2, key: 'exact_gap_address', nodes: ['n-intent', 'n-spec', 'n-kit', 'n-run', 'n-core'], runtime: ['.forma/bin/forma-core.wasm'], checks: [] },
    { num: 3, key: 'budget_change_via_stop', nodes: ['n-intent', 'n-spec', 'n-kit', 'n-run', 'n-core'], runtime: ['.forma/rules/guard-cycle-volume.cjs', '.forma/rules/guard-core-cycle.cjs'], checks: ['.forma/board/card-move.cjs', '.forma/board/checks/thresholds-declared.cjs'] },
    { num: 4, key: 'self_stop_at_threshold', nodes: ['n-intent', 'n-spec', 'n-kit', 'n-run', 'n-core'], runtime: ['.forma/rules/guard-cycle-volume.cjs', '.forma/rules/guard-core-cycle.cjs'], checks: ['.forma/board/card-move.cjs'] },
    { num: 5, key: 'journal_failures_immutable', nodes: ['n-core'], runtime: [], checks: ['.forma/board/checks/core-closing.cjs', '.forma/board/core-close-cycle.cjs'] },
    { num: 6, key: 'criterion_over_example', nodes: ['n-spec', 'n-run'], runtime: [], checks: [] },
    { num: 7, key: 'clean_card_for_run', nodes: ['n-spec', 'n-kit', 'n-run'], runtime: [], checks: ['.forma/board/card-move.cjs', '.forma/scripts/dispatch-prompt.cjs'] },
    { num: 8, key: 'goal_and_brief_locked', nodes: ['n-intent', 'n-spec', 'n-run', 'n-core'], runtime: ['.claude/hooks/guard-run-boundaries.cjs', '.forma/bin/forma-core.wasm'], checks: ['.forma/board/checks/guard-brief-freeze.cjs'] },
    { num: 9, key: 'cache_unchanging_only', nodes: ['n-spec', 'n-kit'], runtime: [], checks: [] },
    { num: 10, key: 'return_changes_kit_unit', nodes: ['n-kit', 'n-spec'], runtime: [], checks: ['.forma/board/checks/kit-diff-gate.cjs', '.forma/board/checks/kit-completeness-gate.cjs'] },
    { num: 11, key: 'record_off_route_instruction', nodes: ['n-intent', 'n-core'], runtime: [], checks: [] },
    { num: 12, key: 'no_on_spot_foreign_fix', nodes: ['n-spec', 'n-kit', 'n-run'], runtime: ['.claude/hooks/guard-kit-scope.cjs'], checks: ['.forma/rules/guard-route-transition.cjs', '.forma/board/checks/kit-role-delta.cjs'] },
    { num: 13, key: 'discrepancy_address_expected', nodes: ['n-intent', 'n-core'], runtime: [], checks: [] },
    { num: 14, key: 'repeat_diagnosis_stop', nodes: ['n-core'], runtime: ['.forma/rules/core-repeat-diagnosis.cjs'], checks: ['.forma/board/core-close-cycle.cjs'] },
    { num: 15, key: 'credentials_single_zone', nodes: ['n-intent', 'n-spec', 'n-kit', 'n-run', 'n-core'], runtime: ['.claude/hooks/check-credentials.sh', '.forma/bin/forma-core.wasm'], checks: ['.forma/board/checks/credentials-zone.cjs', '.forma/board/checks/docs-privacy.cjs'] },
    { num: 16, key: 'clean_zone_no_project_traces', nodes: ['n-kit', 'n-run', 'n-core'], runtime: ['.claude/hooks/check-clean-zone.sh'], checks: ['.claude/scripts/sync-engines.cjs', '.forma/verify/check-project-values.cjs'] },
    { num: 17, key: 'scrub_external_family', nodes: ['h-plumb', 'n-spec', 'n-run'], runtime: ['.forma/bin/forma-core.wasm'], checks: ['.forma/scripts/plumb-scrub.cjs'] },
    { num: 18, key: 'protocol_commits_english', nodes: ['n-run', 'n-core'], runtime: [], checks: ['.forma/protocol/scripts/forma-commit.cjs'] },
    { num: 19, key: 'executable_code_ascii', nodes: ['n-run', 'n-kit', 'n-core'], runtime: [], checks: ['.forma/board/checks/check-english-code.cjs'] },
    { num: 20, key: 'code_with_human_name', nodes: ['n-intent', 'n-core'], runtime: ['.forma/rules/names-context.cjs', '.forma/rules/stop-names.cjs'], checks: ['.forma/board/checks/check-register.cjs'] }
  ];

  return specs.map((s) => {
    const runtimeGuards = filterExistingPaths(root, s.runtime);
    const boardChecks = filterExistingPaths(root, s.checks);
    return {
      num: s.num,
      key: s.key,
      label: 'Prohibition ' + s.num,
      nodes: s.nodes,
      runtimeGuards,
      boardChecks,
      enforcedByHook: runtimeGuards.length > 0
    };
  });
}

function buildFormaTreeModel(projectRoot, opts) {
  const root = path.resolve(projectRoot || process.cwd());
  void opts;

  const versions = parseVersions(root);
  const boardsData = safeReadJson(root, '.forma/board/boards.json') || { version: 1, contract_version: '2.0', boards: [], vectors: [] };
  const enginesData = safeReadJson(root, '.forma/engines.json') || { engines: [] };
  const agentsInfo = parseAgentsSections(root);
  const projectInfo = parseProjectEpics(root);
  const modelsInfo = parseModelsConfig(root);
  const rulesPath = firstExisting(root, ['project/config/RULES.md']);
  const rulesLines = rulesPath ? (countFileLines(root, rulesPath) || 0) : 0;

  const canonDir = firstExisting(root, [
    '.forma/protocol/skills/forma/core/agents-canon',
    '.forma/agents-canon'
  ]) || '.forma/protocol/skills/forma/core/agents-canon';

  const boardsByOwner = {};
  for (const b of boardsData.boards || []) {
    if (b && b.owner) boardsByOwner[String(b.owner).toLowerCase()] = b;
  }

  const prohibitions = buildProhibitions(root);
  const prohibitionsByNode = {};
  for (const p of prohibitions) {
    for (const nid of p.nodes) {
      if (!prohibitionsByNode[nid]) prohibitionsByNode[nid] = [];
      prohibitionsByNode[nid].push(p.num);
    }
  }

  // Startup budget calculation across canon + all adapters + installed zones
  const intentCanonPath = firstExisting(root, [
    canonDir + '/intent.md',
    '.claude/agents/intent.md',
    '.agents/plugins/forma/agents/intent.md'
  ]);
  const intentCanonLines = intentCanonPath ? (countFileLines(root, intentCanonPath) || 0) : 0;

  const sessionStartRel = firstExisting(root, [
    canonDir + '/on-demand/intent-session-start.md',
    '.claude/agents/on-demand/intent-session-start.md'
  ]);
  const sessionStartDocLines = sessionStartRel ? (countFileLines(root, sessionStartRel) || 0) : 0;

  const adapterBase = '.forma/protocol/skills/forma/adapters';
  const adapterDirs = listDir(root, adapterBase).filter((e) => e.isDirectory()).map((e) => e.name);
  const adapterInfoMap = {};
  for (const ad of adapterDirs) {
    const adRoot = toPosix(path.join(adapterBase, ad));
    const files = walkFiles(root, adRoot);
    const rule8File = files.find((f) => /-8\.md$/i.test(path.basename(f))) || null;
    const rule8Lines = rule8File ? (countFileLines(root, rule8File) || 0) : null;
    const hasAdapterModule = files.some((f) => path.basename(f) === 'forma-adapter.cjs');
    adapterInfoMap[ad] = {
      id: ad,
      path: adRoot,
      fileCount: files.length,
      rule8File,
      rule8Lines,
      hasAdapterModule
    };
  }

  const engineDefs = Array.isArray(enginesData.engines) ? enginesData.engines : [];
  const installedStartupByEngine = {};
  const startupTotals = [];
  const engineChildren = [];

  for (const eng of engineDefs) {
    const ad = eng.adapter ? adapterInfoMap[eng.adapter] : null;
    const zonePath = eng.zone && existsRel(root, eng.zone) ? toPosix(eng.zone) : null;
    const zoneRule8 = zonePath
      ? firstExisting(root, [
          zonePath + '/rules/' + eng.id + '-8.md',
          zonePath + '/engine/' + eng.id + '-8.md',
          zonePath + '/' + eng.id.toUpperCase() + '-8.md'
        ])
      : null;
    const zoneIntent = zonePath
      ? firstExisting(root, [
          zonePath + '/agents/intent.md',
          zonePath + '/engine/agents/intent.md',
          zonePath + '/plugins/forma/agents/intent.md'
        ])
      : null;
    const rule8Lines = (zoneRule8 ? countFileLines(root, zoneRule8) : null)
      ?? (ad ? ad.rule8Lines : null);
    const intentLinesForEng = (zoneIntent ? countFileLines(root, zoneIntent) : null) ?? intentCanonLines;

    if (typeof rule8Lines === 'number' && agentsInfo.totalLines > 0) {
      const adapterStartup = agentsInfo.totalLines + intentCanonLines + rule8Lines;
      startupTotals.push(adapterStartup);
      installedStartupByEngine[eng.id] = {
        agentsMdLines: agentsInfo.totalLines,
        intentLines: intentLinesForEng,
        rule8Lines,
        totalLines: agentsInfo.totalLines + intentLinesForEng + rule8Lines,
        adapterTotalLines: adapterStartup,
        rule8Path: zoneRule8 || (ad ? ad.rule8File : null),
        intentPath: zoneIntent || intentCanonPath
      };
    }

    // Hook counts inside engine zone
    let wiredHooks = 0;
    let totalHookFiles = 0;
    if (zonePath) {
      const hookCandidates = [
        zonePath + '/hooks',
        zonePath + '/engine/hooks',
        zonePath + '/plugins'
      ];
      for (const hc of hookCandidates) {
        if (!existsRel(root, hc)) continue;
        const hFiles = walkFiles(root, hc).filter((f) => /\.(cjs|js|mjs|sh|ps1)$/i.test(f));
        if (hc.endsWith('/plugins')) {
          const pluginHooks = hFiles.filter((f) => /forma-hooks\.mjs$/i.test(f));
          totalHookFiles += pluginHooks.length;
          wiredHooks += pluginHooks.length;
        } else {
          totalHookFiles += hFiles.length;
          wiredHooks += hFiles.filter((f) => !isTestFile(path.basename(f))).length;
        }
      }
    }

    const engPaths = filterExistingPaths(root, [
      zonePath,
      ad ? ad.path : null,
      zoneRule8 || (ad ? ad.rule8File : null),
      '.forma/engines.json'
    ]);

    engineChildren.push({
      id: 'eng-' + eng.id,
      parent: 'g-engines',
      title: eng.label || eng.id,
      sub: (eng.dormant ? 'dormant' : (eng.zone ? 'active' : 'switch-only'))
        + (typeof rule8Lines === 'number' ? ' | ' + rule8Lines + ' lines' : ''),
      engineId: eng.id,
      zone: eng.zone || null,
      hasZone: Boolean(zonePath),
      hasAdapterDir: Boolean(ad),
      hasAdapterModule: Boolean(ad && ad.hasAdapterModule),
      dormant: Boolean(eng.dormant),
      switchOnly: !eng.zone && !eng.adapter,
      rule8Lines,
      adapterFileCount: ad ? ad.fileCount : 0,
      wiredHooks,
      totalHookFiles,
      lines: rule8Lines || 0,
      path: engPaths[0] || '.forma/engines.json',
      paths: engPaths,
      pathLabel: engPaths.join(', ')
    });
  }

  const startupMin = startupTotals.length > 0 ? Math.min(...startupTotals) : agentsInfo.totalLines + intentCanonLines;
  const startupMax = startupTotals.length > 0 ? Math.max(...startupTotals) : agentsInfo.totalLines + intentCanonLines;
  const firstSessionMin = startupMin + sessionStartDocLines;
  const firstSessionMax = startupMax + sessionStartDocLines;

  // Dynamic active engine rule8 pointer
  const activeEngJson = safeReadJson(root, '.forma/living/active-engine.json');
  const activeEngId = (activeEngJson && activeEngJson.engine) || 'claude';
  const activeEngEntry = installedStartupByEngine[activeEngId] || Object.values(installedStartupByEngine)[0] || null;
  const activeRule8Path = (activeEngEntry && activeEngEntry.rule8Path) || firstExisting(root, [
    '.claude/rules/claude-8.md',
    '.opencode/rules/opencode-8.md',
    '.agents/rules/gemini-8.md'
  ]);
  const activeRule8Lines = activeRule8Path ? (countFileLines(root, activeRule8Path) || 0) : 0;

  // Scan on-demand leaves + referencing owners dynamically
  const onDemandDir = firstExisting(root, [
    canonDir + '/on-demand',
    '.claude/agents/on-demand'
  ]);
  const sourceTexts = {};
  const ownerSources = {
    agents: agentsInfo.path,
    'n-intent': firstExisting(root, [canonDir + '/intent.md']),
    'n-spec': firstExisting(root, [canonDir + '/spec.md']),
    'n-kit': firstExisting(root, [canonDir + '/kit.md']),
    'n-run': firstExisting(root, [canonDir + '/run.md']),
    'n-core': firstExisting(root, [canonDir + '/core.md']),
    'h-broker': firstExisting(root, [canonDir + '/broker.md']),
    'h-archivist': firstExisting(root, [canonDir + '/archivist.md']),
    'h-describer': firstExisting(root, [canonDir + '/asset-describer.md']),
    'h-plumb': firstExisting(root, [canonDir + '/plumb.md']),
    'h-executor': firstExisting(root, [canonDir + '/executor.md'])
  };
  for (const [ownerId, rel] of Object.entries(ownerSources)) {
    if (rel) {
      const t = safeReadText(root, rel);
      if (t) sourceTexts[ownerId] = t;
    }
  }

  const onDemandChildren = [];
  const onDemandEdgeSpecs = [];
  let sharedOnDemandCount = 0;
  let renameCandidateCount = 0;

  if (onDemandDir) {
    const mdFiles = listDir(root, onDemandDir)
      .filter((e) => e.isFile() && e.name.endsWith('.md'))
      .map((e) => e.name);

    for (const fname of mdFiles) {
      const rel = toPosix(path.join(onDemandDir, fname));
      const lines = countFileLines(root, rel) || 0;
      const owners = [];
      for (const [ownerId, txt] of Object.entries(sourceTexts)) {
        if (txt.includes(fname)) owners.push(ownerId);
      }
      if (owners.length === 0) {
        if (fname.startsWith('intent-') || fname === 'route-choice.md') owners.push('n-intent');
        else if (fname.startsWith('spec-')) owners.push('n-spec');
        else if (fname.startsWith('kit-')) owners.push('n-kit');
        else if (fname.startsWith('run-')) owners.push('n-run');
        else if (fname.startsWith('core-')) owners.push('n-core');
        else owners.push('agents');
      }
      const isShared = owners.length > 1;
      const isRename = /route[48]\.md$/i.test(fname);
      if (isShared) sharedOnDemandCount++;
      if (isRename) renameCandidateCount++;

      const leafId = 'od-' + fname.replace(/\.md$/i, '');
      onDemandChildren.push({
        id: leafId,
        parent: 'g-ondemand',
        title: fname,
        sub: lines + ' lines' + (isShared ? ' | shared (' + owners.length + ')' : '') + (isRename ? ' | legacy name' : ''),
        lines,
        owners,
        shared: isShared,
        rename: isRename,
        path: rel,
        paths: [rel],
        pathLabel: rel
      });

      for (const ownerId of owners) {
        onDemandEdgeSpecs.push({
          from: ownerId,
          to: leafId,
          parentTo: 'g-ondemand',
          fname,
          shared: isShared
        });
      }
    }
  }

  // Native Rust/WASM forma-core
  const rustSrcDir = '.forma/protocol/native/forma-core/src';
  const rustFiles = existsRel(root, rustSrcDir)
    ? listDir(root, rustSrcDir).filter((e) => e.isFile() && e.name.endsWith('.rs')).map((e) => e.name)
    : [];
  let rustTotalLines = 0;
  const formaCoreChildren = [];
  for (const rf of rustFiles) {
    const rel = toPosix(path.join(rustSrcDir, rf));
    const lines = countFileLines(root, rel) || 0;
    rustTotalLines += lines;
    formaCoreChildren.push({
      id: 'rs-' + rf.replace(/\.rs$/i, ''),
      parent: 'g-forma-core',
      title: rf,
      sub: lines + ' lines (Rust)',
      lines,
      kind: 'rust',
      path: rel,
      paths: [rel],
      pathLabel: rel
    });
  }
  const wasmPath = firstExisting(root, ['.forma/bin/forma-core.wasm']);
  const wasmBytes = wasmPath ? fs.statSync(path.join(root, wasmPath)).size : 0;
  const wasmKb = Math.round(wasmBytes / 1024);
  if (wasmPath) {
    formaCoreChildren.push({
      id: 'bin-forma-core-wasm',
      parent: 'g-forma-core',
      title: 'forma-core.wasm',
      sub: wasmKb + ' KB WASM binary',
      bytes: wasmBytes,
      kind: 'wasm',
      path: wasmPath,
      paths: [wasmPath],
      pathLabel: wasmPath
    });
  }
  const runtimeWrapperPath = firstExisting(root, ['.forma/scripts/forma-core-runtime.cjs']);
  if (runtimeWrapperPath) {
    const rwLines = countFileLines(root, runtimeWrapperPath) || 0;
    formaCoreChildren.push({
      id: 'rt-forma-core-wrapper',
      parent: 'g-forma-core',
      title: 'forma-core-runtime.cjs',
      sub: rwLines + ' lines (Node bridge)',
      lines: rwLines,
      kind: 'runtime',
      path: runtimeWrapperPath,
      paths: [runtimeWrapperPath],
      pathLabel: runtimeWrapperPath
    });
  }

  // Defense layer (.forma/rules/ + forma-hook-core.cjs + per-engine hooks)
  const rulesDirFiles = listDir(root, '.forma/rules').filter((e) => e.isFile()).map((e) => e.name);
  const rulesWorking = rulesDirFiles.filter((f) => f.endsWith('.cjs') && !isTestFile(f));
  const rulesConfigs = rulesDirFiles.filter((f) => f.endsWith('.json'));
  const hookCorePath = firstExisting(root, ['.forma/scripts/forma-hook-core.cjs']);
  const defenseChildren = [];
  for (const rf of rulesWorking) {
    const rel = '.forma/rules/' + rf;
    defenseChildren.push({
      id: 'rule-' + rf.replace(/\.cjs$/i, ''),
      parent: 'g-defense',
      title: rf,
      sub: (countFileLines(root, rel) || 0) + ' lines (universal guard)',
      scope: 'universal',
      path: rel,
      paths: [rel],
      pathLabel: rel
    });
  }
  for (const cf of rulesConfigs) {
    const rel = '.forma/rules/' + cf;
    defenseChildren.push({
      id: 'rulecfg-' + cf.replace(/\.json$/i, ''),
      parent: 'g-defense',
      title: cf,
      sub: 'guard config JSON',
      scope: 'config',
      path: rel,
      paths: [rel],
      pathLabel: rel
    });
  }
  if (hookCorePath) {
    defenseChildren.push({
      id: 'def-hook-core',
      parent: 'g-defense',
      title: 'forma-hook-core.cjs',
      sub: (countFileLines(root, hookCorePath) || 0) + ' lines (shared hook core)',
      scope: 'universal',
      path: hookCorePath,
      paths: [hookCorePath],
      pathLabel: hookCorePath
    });
  }
  const claudeOnlyHooks = [
    '.claude/hooks/guard-run-boundaries.cjs',
    '.claude/hooks/guard-kit-scope.cjs',
    '.claude/hooks/check-credentials.sh',
    '.claude/hooks/check-clean-zone.sh'
  ];
  for (const ch of claudeOnlyHooks) {
    if (!existsRel(root, ch)) continue;
    defenseChildren.push({
      id: 'chook-' + path.basename(ch).replace(/\.[^.]+$/, ''),
      parent: 'g-defense',
      title: path.basename(ch),
      sub: 'Claude-only runtime hook',
      scope: 'claude-only',
      path: ch,
      paths: [ch],
      pathLabel: ch
    });
  }

  // Board constructive checks (.forma/board/checks/)
  const checkFilesAll = existsRel(root, '.forma/board/checks')
    ? walkFiles(root, '.forma/board/checks').filter((f) => f.endsWith('.cjs') && !isTestFile(path.basename(f)))
    : [];
  const checksChildren = checkFilesAll.map((rel) => ({
    id: 'chk-' + rel.replace(/^\.forma\/board\/checks\//, '').replace(/\.cjs$/i, '').replace(/\//g, '-'),
    parent: 'g-checks',
    title: path.basename(rel),
    sub: (countFileLines(root, rel) || 0) + ' lines (gate)',
    path: rel,
    paths: [rel],
    pathLabel: rel
  }));

  // Zero-token scripts & drivers
  const scriptsWorking = existsRel(root, '.forma/scripts')
    ? listDir(root, '.forma/scripts').filter((e) => e.isFile() && e.name.endsWith('.cjs') && !isTestFile(e.name)).map((e) => '.forma/scripts/' + e.name)
    : [];
  const boardScripts = existsRel(root, '.forma/board')
    ? listDir(root, '.forma/board').filter((e) => e.isFile() && e.name.endsWith('.cjs') && !isTestFile(e.name)).map((e) => '.forma/board/' + e.name)
    : [];
  const verifyScripts = existsRel(root, '.forma/verify')
    ? listDir(root, '.forma/verify').filter((e) => e.isFile() && e.name.endsWith('.cjs') && !isTestFile(e.name)).map((e) => '.forma/verify/' + e.name)
    : [];
  const plumbRunPath = firstExisting(root, ['.forma/plumb/plumb-run.cjs']);
  const i18nFiles = existsRel(root, '.forma/i18n')
    ? walkFiles(root, '.forma/i18n').filter((f) => !isTestFile(path.basename(f)))
    : [];
  const extFiles = existsRel(root, '.forma/extensions')
    ? listDir(root, '.forma/extensions').filter((e) => e.isFile()).map((e) => '.forma/extensions/' + e.name)
    : [];
  const installerBin = firstExisting(root, ['.forma/protocol/bin/forma.cjs']);
  const installerFiles = existsRel(root, '.forma/protocol/scripts/installer')
    ? walkFiles(root, '.forma/protocol/scripts/installer')
    : [];
  const protocolTests = existsRel(root, '.forma/protocol/test')
    ? walkFiles(root, '.forma/protocol/test').filter((f) => /\.test\.cjs$/i.test(f))
    : [];

  const scriptsChildren = filterExistingPaths(root, [
    '.forma/scripts',
    '.forma/board',
    plumbRunPath,
    '.forma/verify',
    '.claude/scripts/sync-engines.cjs',
    '.forma/install-manifest.json',
    '.forma/i18n',
    '.forma/extensions',
    installerBin,
    '.forma/protocol/scripts/installer',
    '.forma/protocol/test'
  ]).map((rel) => {
    const labelMap = {
      '.forma/scripts': scriptsWorking.length + ' working .cjs scripts',
      '.forma/board': boardScripts.length + ' board control .cjs scripts',
      '.forma/plumb/plumb-run.cjs': 'Plumb runtime driver',
      '.forma/verify': verifyScripts.length + ' verify .cjs scripts',
      '.claude/scripts/sync-engines.cjs': 'Mirror & clean-zone checker',
      '.forma/install-manifest.json': 'Installed file hash manifest',
      '.forma/i18n': i18nFiles.length + ' i18n files (keys & registers)',
      '.forma/extensions': extFiles.length + ' extension CLI drivers',
      '.forma/protocol/bin/forma.cjs': 'Protocol CLI installer entry',
      '.forma/protocol/scripts/installer': installerFiles.length + ' installer modules',
      '.forma/protocol/test': protocolTests.length + ' protocol test suites'
    };
    return {
      id: 'scr-' + rel.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase(),
      parent: 'g-scripts',
      title: path.basename(rel),
      sub: labelMap[rel] || 'CLI driver / module',
      path: rel,
      paths: [rel],
      pathLabel: rel
    };
  });

  // Two-layer Run role catalog (base + custom deduplicated by role name)
  const baseRolesDir = firstExisting(root, [canonDir + '/run', '.claude/agents/run']);
  const baseRoleMap = new Map();
  if (baseRolesDir) {
    for (const e of listDir(root, baseRolesDir)) {
      if (!e.isFile() || !e.name.endsWith('.md')) continue;
      const name = e.name.replace(/\.md$/i, '');
      const rel = toPosix(path.join(baseRolesDir, e.name));
      baseRoleMap.set(name, rel);
    }
  }
  const customRoleMap = new Map();
  if (existsRel(root, 'project/extensions')) {
    for (const rel of walkFiles(root, 'project/extensions')) {
      if (!/\/agents\/run\/[^/]+\.md$/i.test(rel)) continue;
      const name = path.basename(rel).replace(/\.md$/i, '');
      if (!baseRoleMap.has(name) && !customRoleMap.has(name)) {
        customRoleMap.set(name, rel);
      }
    }
  }
  const runRoleChildren = [];
  for (const [name, rel] of [...baseRoleMap.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    runRoleChildren.push({
      id: 'role-base-' + name,
      parent: 'g-runroles',
      title: name,
      sub: extractRoleSummary(root, rel) || 'base protocol role',
      layer: 'base',
      path: rel,
      paths: [rel],
      pathLabel: rel
    });
  }
  for (const [name, rel] of [...customRoleMap.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    runRoleChildren.push({
      id: 'role-custom-' + name,
      parent: 'g-runroles',
      title: name,
      sub: extractRoleSummary(root, rel) || 'project custom role',
      layer: 'custom',
      path: rel,
      paths: [rel],
      pathLabel: rel
    });
  }

  // Repository skills (core .forma/skills + project/skills + project/extensions/**/skills)
  const coreSkillDirs = listDir(root, '.forma/skills').filter((e) => e.isDirectory()).map((e) => e.name);
  const projectSkillPaths = [];
  if (existsRel(root, 'project/skills')) {
    for (const e of listDir(root, 'project/skills')) {
      if (e.isDirectory()) projectSkillPaths.push('project/skills/' + e.name);
    }
  }
  if (existsRel(root, 'project/extensions')) {
    for (const rel of walkFiles(root, 'project/extensions')) {
      if (/\/skills\/[^/]+\/SKILL\.md$/i.test(rel)) {
        projectSkillPaths.push(toPosix(path.dirname(rel)));
      }
    }
  }
  const skillChildren = [];
  for (const sd of coreSkillDirs) {
    const rel = '.forma/skills/' + sd;
    const fc = walkFiles(root, rel).length;
    skillChildren.push({
      id: 'sk-core-' + sd,
      parent: 'g-skills',
      title: sd,
      sub: 'core skill (' + fc + ' files)',
      layer: 'core',
      fileCount: fc,
      path: rel,
      paths: [rel],
      pathLabel: rel
    });
  }
  for (const sp of projectSkillPaths) {
    const name = path.basename(sp);
    const fc = walkFiles(root, sp).length;
    skillChildren.push({
      id: 'sk-proj-' + name,
      parent: 'g-skills',
      title: name,
      sub: 'project skill (' + fc + ' files)',
      layer: 'project',
      fileCount: fc,
      path: sp,
      paths: [sp],
      pathLabel: sp
    });
  }

  // Manual EN/RU counts
  const manualEnCount = existsRel(root, '.forma/manual/en') ? walkFiles(root, '.forma/manual/en').length : 0;
  const manualRuCount = existsRel(root, '.forma/manual/ru') ? walkFiles(root, '.forma/manual/ru').length : 0;

  // Living telemetry graphs count
  const livingGraphs = existsRel(root, '.forma/living/graphs')
    ? listDir(root, '.forma/living/graphs').filter((e) => e.isDirectory()).map((e) => e.name)
    : [];

  // Project memory, board & telemetry children
  const memoryCandidates = [
    { id: 'mem-config', title: 'project/config/', sub: 'PROJECT, RULES, models, HYGIENE, TEMPLATE, ROUTE, RELEASE, ROLE-CARDS', path: 'project/config' },
    { id: 'mem-goals', title: 'project/goals/', sub: 'GOAL.md umbrella targets', path: 'project/goals' },
    { id: 'mem-ops', title: 'project/ops/', sub: 'ROADMAP, JOURNAL, GLOSSARY, VALUE', path: 'project/ops' },
    { id: 'mem-vars', title: 'project/VARS/', sub: 'credentials status & project vars', path: 'project/VARS' },
    { id: 'mem-experience', title: 'project/experience/', sub: 'recorded lessons & anti-patterns', path: 'project/experience' },
    { id: 'mem-brief', title: 'project/brief/', sub: 'frozen human brief (prohibition 8)', path: 'project/brief' },
    { id: 'mem-board', title: '.devtool/features/', sub: 'active board + done/ archive', path: '.devtool/features' },
    { id: 'mem-living', title: '.forma/living/', sub: 'runtime telemetry & ' + livingGraphs.length + ' graphs', path: '.forma/living' },
    { id: 'mem-ledger-agents', title: '.agents/.ledger/calls.jsonl', sub: 'Gemini call spend ledger', path: '.agents/.ledger/calls.jsonl' },
    { id: 'mem-ledger-opencode', title: '.opencode/.ledger/calls.jsonl', sub: 'OpenCode call spend ledger', path: '.opencode/.ledger/calls.jsonl' },
    { id: 'mem-ledger-dsh', title: '.dsh/.ledger/calls.jsonl', sub: 'DSH call spend ledger', path: '.dsh/.ledger/calls.jsonl' },
    { id: 'mem-manual', title: '.forma/manual/', sub: 'EN (' + manualEnCount + ') + RU (' + manualRuCount + ') docs', path: '.forma/manual' },
    { id: 'mem-templates', title: '.forma/templates/', sub: 'exportable project templates', path: '.forma/templates' },
    { id: 'mem-dashboard', title: '.forma/dashboard/', sub: 'live dashboard UI, API & graph data', path: '.forma/dashboard' }
  ];
  const memoryChildren = memoryCandidates
    .filter((m) => existsRel(root, m.path))
    .map((m) => ({
      id: m.id,
      parent: 'g-project-memory',
      title: m.title,
      sub: m.sub,
      path: m.path,
      paths: [m.path],
      pathLabel: m.path
    }));

  // Control node & helper builder
  function makeCuratorItem(opts2) {
    const b = boardsByOwner[opts2.ownerKey] || {};
    const rel = firstExisting(root, opts2.canonCandidates);
    const lines = rel ? (countFileLines(root, rel) || 0) : 0;
    const epicCode = b.code || opts2.defaultCode || '';
    const epicName = projectInfo.epics[epicCode] || (b.number ? 'Epic ' + b.number + ' ' + epicCode : epicCode);
    const activeModel = opts2.class === 'node' ? (modelsInfo.nodeModels[opts2.ownerKey] || null) : null;
    const paths = filterExistingPaths(root, [rel, ...(opts2.extraPaths || [])]);
    return {
      id: opts2.id,
      type: opts2.class,
      class: opts2.class,
      group: opts2.class,
      layer: 1,
      title: opts2.title,
      titleEn: opts2.title,
      sub: epicName + ' | ' + (opts2.class === 'helper' ? 'JSON' : 'reads law'),
      x: opts2.x,
      y: opts2.y,
      startup: Boolean(opts2.startup),
      solo: Boolean(opts2.solo),
      flow: Boolean(opts2.flow),
      readsLaw: opts2.class === 'node',
      omitClaudeMd: opts2.class === 'helper',
      output: opts2.output,
      lines,
      epicNumber: b.number || null,
      epicCode,
      epicName,
      laneClass: b.lane_class || null,
      monoFunction: b.mono_function || '',
      stageChain: Array.isArray(b.stage_chain) ? b.stage_chain : [],
      conditionalStages: Array.isArray(b.conditional_stages) ? b.conditional_stages : [],
      approvalMode: b.approval_mode || null,
      exitGate: b.exit_gate || null,
      returnTarget: b.return_target !== undefined ? b.return_target : null,
      feeds: Array.isArray(b.feeds) ? b.feeds : [],
      sideHelpers: Array.isArray(b.side_helpers) ? b.side_helpers : [],
      triggers: Array.isArray(b.triggers) ? b.triggers : [],
      activeModel,
      prohibitions: prohibitionsByNode[opts2.id] || [],
      path: rel || '.forma/board/boards.json',
      paths,
      pathLabel: paths.join(', ')
    };
  }

  // Assemble flat L0 items
  const items = [];

  // Trunk
  const agentsPaths = filterExistingPaths(root, [agentsInfo.path]);
  items.push({
    id: 'agents',
    type: 'trunk',
    class: 'trunk',
    group: 'trunk',
    layer: 1,
    title: 'AGENTS.md',
    titleEn: 'AGENTS.md',
    sub: agentsInfo.totalLines + ' lines | 5 nodes + 5 helpers',
    x: 1120,
    y: 850,
    startup: true,
    solo: true,
    flow: true,
    lines: agentsInfo.totalLines,
    path: agentsInfo.path || 'AGENTS.md',
    paths: agentsPaths,
    pathLabel: agentsInfo.path || 'AGENTS.md'
  });

  // AGENTS.md sections as root items
  const secCoords = {
    'r-preamble': [120, 1210],
    'r-orient': [260, 1255],
    'r-s1': [480, 1300],
    'r-s2': [720, 1345],
    'r-s34': [980, 1365],
    'r-s5': [1240, 1365],
    'r-s67': [1500, 1345]
  };
  for (const sec of agentsInfo.sections) {
    const [sx, sy] = secCoords[sec.id] || [800, 1345];
    items.push({
      id: sec.id,
      type: 'root',
      class: 'root',
      group: 'root',
      layer: 1,
      title: sec.title,
      titleEn: sec.title,
      sub: 'L' + sec.start + '..' + sec.end + ' (' + sec.lines + ' lines)',
      x: sx,
      y: sy,
      startLine: sec.start,
      endLine: sec.end,
      lines: sec.lines,
      path: sec.path,
      paths: [sec.path],
      pathLabel: sec.path + ':' + sec.start + '-' + sec.end
    });
  }

  // RULES.md, boards.json, PROJECT.md, active engine §8
  if (rulesPath) {
    items.push({
      id: 'r-rules',
      type: 'root',
      class: 'root',
      group: 'root',
      layer: 3,
      title: 'RULES.md',
      titleEn: 'RULES.md',
      sub: rulesLines + ' lines | project rules',
      x: 1620,
      y: 1215,
      startup: true,
      solo: true,
      lines: rulesLines,
      path: rulesPath,
      paths: [rulesPath],
      pathLabel: rulesPath
    });
  }
  const boardsRel = firstExisting(root, ['.forma/board/boards.json']);
  items.push({
    id: 'r-boards',
    type: 'root',
    class: 'root',
    group: 'root',
    layer: 1,
    title: 'boards.json (v' + (boardsData.contract_version || '2.0') + ')',
    titleEn: 'boards.json (v' + (boardsData.contract_version || '2.0') + ')',
    sub: (boardsData.boards || []).length + ' epics | ' + (boardsData.vectors || []).length + ' KPI vectors',
    x: 1780,
    y: 1295,
    lines: boardsRel ? (countFileLines(root, boardsRel) || 0) : 0,
    path: boardsRel || '.forma/board/boards.json',
    paths: filterExistingPaths(root, [boardsRel]),
    pathLabel: boardsRel || '.forma/board/boards.json'
  });
  if (projectInfo.path) {
    items.push({
      id: 'r-project',
      type: 'root',
      class: 'root',
      group: 'root',
      layer: 3,
      title: 'PROJECT.md',
      titleEn: 'PROJECT.md',
      sub: projectInfo.lines + ' lines | ' + projectInfo.activeHarnessCount + ' active harnesses',
      x: 2000,
      y: 1235,
      lines: projectInfo.lines,
      activeHarnessCount: projectInfo.activeHarnessCount,
      path: projectInfo.path,
      paths: [projectInfo.path],
      pathLabel: projectInfo.path
    });
  }
  if (activeRule8Path) {
    items.push({
      id: 'r-engine8',
      type: 'root',
      class: 'root',
      group: 'root',
      layer: 2,
      title: path.basename(activeRule8Path),
      titleEn: path.basename(activeRule8Path),
      sub: activeRule8Lines + ' lines | active engine §8',
      x: 1120,
      y: 1030,
      startup: true,
      solo: true,
      lines: activeRule8Lines,
      path: activeRule8Path,
      paths: [activeRule8Path],
      pathLabel: activeRule8Path
    });
  }

  // 5 Control Nodes
  items.push(
    makeCuratorItem({
      id: 'n-intent', ownerKey: 'intent', class: 'node', title: 'Intent', defaultCode: 'results',
      canonCandidates: [canonDir + '/intent.md', '.claude/agents/intent.md'],
      output: 'Dialogue & acceptance', x: 260, y: 530, startup: true, solo: true, flow: true
    }),
    makeCuratorItem({
      id: 'n-spec', ownerKey: 'spec', class: 'node', title: 'Spec', defaultCode: 'discussion',
      canonCandidates: [canonDir + '/spec.md', '.claude/agents/spec.md'],
      output: 'Cards & waves', x: 640, y: 500, flow: true
    }),
    makeCuratorItem({
      id: 'n-kit', ownerKey: 'kit', class: 'node', title: 'Kit', defaultCode: 'protocol',
      canonCandidates: [canonDir + '/kit.md', '.claude/agents/kit.md'],
      output: 'Run roles + 6 Kit units', x: 1020, y: 480, flow: true
    }),
    makeCuratorItem({
      id: 'n-run', ownerKey: 'run', class: 'node', title: 'Run', defaultCode: 'channels',
      canonCandidates: [canonDir + '/run.md', '.claude/agents/run.md'],
      output: 'Facts in ## Result', x: 1380, y: 500, flow: true
    }),
    makeCuratorItem({
      id: 'n-core', ownerKey: 'core', class: 'node', title: 'Core', defaultCode: 'balance',
      canonCandidates: [canonDir + '/core.md', '.claude/agents/core.md'],
      output: 'Cycle verdict', x: 1700, y: 530, flow: true
    })
  );

  // Sovereign Actor: Human
  const humanPaths = filterExistingPaths(root, ['.forma/board/boards.json', agentsInfo.path]);
  items.push({
    id: 'a-human',
    type: 'actor',
    class: 'actor',
    group: 'actor',
    layer: 1,
    title: 'Human',
    titleEn: 'Human',
    sub: 'Mandatory: Epics 1, 5, 7, 9 | Alert: 2, 4',
    x: 980,
    y: 295,
    startup: true,
    solo: true,
    flow: true,
    mandatoryEpics: [1, 5, 7, 9],
    alertEpics: [2, 4],
    output: 'Approval / decision / reopen',
    lines: 0,
    path: humanPaths[0] || '.forma/board/boards.json',
    paths: humanPaths,
    pathLabel: '.forma/board/boards.json (human:human)'
  });

  // 5 Workshop Helpers
  items.push(
    makeCuratorItem({
      id: 'h-broker', ownerKey: 'broker', class: 'helper', title: 'Broker', defaultCode: 'analytics',
      canonCandidates: [canonDir + '/broker.md', '.claude/agents/broker.md'],
      extraPaths: ['project/config/models.json', '.forma/living/broker-index.json'],
      output: 'Strict JSON', x: 2060, y: 510, flow: true
    }),
    makeCuratorItem({
      id: 'h-plumb', ownerKey: 'plumb', class: 'helper', title: 'Plumb', defaultCode: 'competencies',
      canonCandidates: [canonDir + '/plumb.md', '.claude/agents/plumb.md'],
      extraPaths: ['.forma/plumb/plumb-run.cjs', '.forma/scripts/plumb-scrub.cjs'],
      output: 'Strict JSON', x: 2060, y: 635, flow: true
    }),
    makeCuratorItem({
      id: 'h-archivist', ownerKey: 'archivist', class: 'helper', title: 'Archivist', defaultCode: 'structure',
      canonCandidates: [canonDir + '/archivist.md', '.claude/agents/archivist.md'],
      extraPaths: ['.forma/scripts/archivist-sync.cjs'],
      output: 'Strict JSON', x: 2060, y: 760
    }),
    makeCuratorItem({
      id: 'h-describer', ownerKey: 'describer', class: 'helper', title: 'Describer', defaultCode: 'resources',
      canonCandidates: [canonDir + '/asset-describer.md', '.claude/agents/asset-describer.md'],
      extraPaths: ['.forma/scripts/resources.cjs'],
      output: 'Strict JSON v2', x: 2060, y: 885
    }),
    makeCuratorItem({
      id: 'h-executor', ownerKey: 'executor', class: 'helper', title: 'Executor', defaultCode: 'template',
      canonCandidates: [canonDir + '/executor.md', '.claude/agents/executor.md'],
      extraPaths: ['.forma/scripts/executor-run.cjs', 'project/config/HYGIENE.json', 'project/config/TEMPLATE.json'],
      output: 'Strict JSON', x: 2060, y: 1010
    })
  );

  // L0 Collapsed Subsystem Groups (9 groups with children[])
  function makeGroup(g) {
    const validPaths = filterExistingPaths(root, g.paths);
    return {
      id: g.id,
      type: 'lazy',
      class: 'group',
      group: 'lazy',
      layer: g.layer,
      title: g.title,
      titleEn: g.titleEn,
      sub: g.sub,
      x: g.x,
      y: g.y,
      lazy: true,
      count: g.count,
      lines: g.lines !== undefined ? g.lines : g.count,
      children: g.children,
      path: validPaths[0] || '',
      paths: validPaths,
      pathLabel: g.pathLabel || validPaths.join(', ')
    };
  }

  const groupItems = [
    makeGroup({
      id: 'g-ondemand', layer: 1, title: 'On-Demand Leaves', titleEn: 'On-Demand Leaves',
      sub: onDemandChildren.length + ' files (' + sharedOnDemandCount + ' shared)',
      x: 980, y: 140, count: onDemandChildren.length,
      children: onDemandChildren,
      paths: [onDemandDir],
      pathLabel: (onDemandDir || 'agents-canon/on-demand') + ' (' + onDemandChildren.length + ' md)'
    }),
    makeGroup({
      id: 'g-engines', layer: 2, title: 'Engines & Adapters', titleEn: 'Engines & Adapters',
      sub: engineDefs.length + ' engines | ' + adapterDirs.length + ' adapters | ' + projectInfo.activeHarnessCount + ' active cols',
      x: 1120, y: 1125, count: engineDefs.length,
      children: engineChildren,
      paths: ['.forma/engines.json', adapterBase],
      pathLabel: '.forma/engines.json & adapters/ (' + engineDefs.length + '/' + adapterDirs.length + ')'
    }),
    makeGroup({
      id: 'g-forma-core', layer: 1, title: 'forma-core (Rust/WASM)', titleEn: 'forma-core (Rust/WASM)',
      sub: rustFiles.length + ' .rs (' + rustTotalLines + ' lines) | ' + wasmKb + ' KB wasm',
      x: 240, y: 1060, count: formaCoreChildren.length, lines: rustTotalLines,
      children: formaCoreChildren,
      paths: [rustSrcDir, wasmPath, runtimeWrapperPath],
      pathLabel: rustSrcDir + ' + ' + (wasmPath || 'forma-core.wasm')
    }),
    makeGroup({
      id: 'g-defense', layer: 1, title: 'Guards & Engine Hooks', titleEn: 'Guards & Engine Hooks',
      sub: rulesWorking.length + ' rules + ' + rulesConfigs.length + ' JSON + zone hooks',
      x: 240, y: 955, count: defenseChildren.length, lines: rulesWorking.length,
      children: defenseChildren,
      paths: ['.forma/rules', hookCorePath, '.claude/hooks'],
      pathLabel: '.forma/rules/ (' + rulesWorking.length + ' working .cjs)'
    }),
    makeGroup({
      id: 'g-checks', layer: 1, title: 'Board Gates (checks/)', titleEn: 'Board Gates (checks/)',
      sub: checksChildren.length + ' working .cjs gates',
      x: 520, y: 955, count: checksChildren.length,
      children: checksChildren,
      paths: ['.forma/board/checks'],
      pathLabel: '.forma/board/checks/ (' + checksChildren.length + ' .cjs)'
    }),
    makeGroup({
      id: 'g-scripts', layer: 1, title: 'Zero-Token Scripts & Drivers', titleEn: 'Zero-Token Scripts & Drivers',
      sub: scriptsWorking.length + ' scripts | ' + boardScripts.length + ' board | ' + protocolTests.length + ' tests',
      x: 520, y: 840, count: scriptsWorking.length + boardScripts.length + verifyScripts.length + (plumbRunPath ? 1 : 0),
      children: scriptsChildren,
      paths: ['.forma/scripts', '.forma/board', plumbRunPath, '.forma/verify', '.forma/i18n', '.forma/extensions', installerBin],
      pathLabel: '.forma/scripts/ + .forma/board/ + drivers'
    }),
    makeGroup({
      id: 'g-runroles', layer: 4, title: 'Run Role Catalog', titleEn: 'Run Role Catalog',
      sub: baseRoleMap.size + ' base + ' + customRoleMap.size + ' custom = ' + (baseRoleMap.size + customRoleMap.size),
      x: 800, y: 955, count: baseRoleMap.size + customRoleMap.size,
      children: runRoleChildren,
      paths: [baseRolesDir, 'project/extensions'],
      pathLabel: (baseRolesDir || 'agents-canon/run') + ' + project/extensions/'
    }),
    makeGroup({
      id: 'g-skills', layer: 4, title: 'Repository Skills', titleEn: 'Repository Skills',
      sub: coreSkillDirs.length + ' core + ' + projectSkillPaths.length + ' project = ' + (coreSkillDirs.length + projectSkillPaths.length),
      x: 240, y: 840, count: coreSkillDirs.length + projectSkillPaths.length,
      children: skillChildren,
      paths: ['.forma/skills', 'project/skills'],
      pathLabel: '.forma/skills/ + project/skills/ (excludes ~/)'
    }),
    makeGroup({
      id: 'g-project-memory', layer: 3, title: 'Project Memory & Telemetry', titleEn: 'Project Memory & Telemetry',
      sub: 'goals, ops, VARS, board, ' + livingGraphs.length + ' graphs, ledgers',
      x: 1700, y: 955, count: memoryChildren.length,
      children: memoryChildren,
      paths: ['project/config', 'project/goals', 'project/ops', '.devtool/features', '.forma/living', '.forma/templates', '.forma/dashboard'],
      pathLabel: 'project/ + .devtool/features/ + .forma/living/'
    })
  ];

  for (const g of groupItems) items.push(g);

  const itemIds = new Set(items.map((i) => i.id));

  // Build typed directed edges (flow | return | data | hook)
  // Strictly NO direct n-intent -> n-core flow edge!
  const rawEdges = [
    // Root / Trunk structure (data)
    { from: 'r-preamble', to: 'agents', type: 'data', label: 'law section', labelEn: 'law section', sourceRef: 'AGENTS.md', l0: false },
    { from: 'r-orient', to: 'agents', type: 'data', label: '5+5 orientation', labelEn: '5+5 orientation', sourceRef: 'AGENTS.md', l0: false },
    { from: 'r-s1', to: 'agents', type: 'data', label: '5 pairs', labelEn: '5 pairs', sourceRef: 'AGENTS.md', l0: false },
    { from: 'r-s2', to: 'agents', type: 'data', label: 'route table', labelEn: 'route table', sourceRef: 'AGENTS.md', l0: false },
    { from: 'r-s34', to: 'agents', type: 'data', label: 'thresholds', labelEn: 'thresholds', sourceRef: 'AGENTS.md', l0: false },
    { from: 'r-s5', to: 'agents', type: 'data', label: 'prohibitions', labelEn: 'prohibitions', sourceRef: 'AGENTS.md', l0: false },
    { from: 'r-s67', to: 'agents', type: 'data', label: 'card & board', labelEn: 'card & board', sourceRef: 'AGENTS.md', l0: false },
    { from: 'r-boards', to: 'agents', type: 'data', label: 'epic contract', labelEn: 'epic contract', sourceRef: '.forma/board/boards.json', l0: true },
    { from: 'r-project', to: 'agents', type: 'data', label: 'project defaults', labelEn: 'project defaults', sourceRef: 'project/config/PROJECT.md', l0: true },
    { from: 'r-engine8', to: 'agents', type: 'data', label: 'engine §8', labelEn: 'engine §8', sourceRef: activeRule8Path || 'engines.json', l0: true },
    { from: 'agents', to: 'n-intent', type: 'data', label: 'loads law', labelEn: 'loads law', sourceRef: 'AGENTS.md', l0: true },
    { from: 'agents', to: 'n-spec', type: 'data', label: 'loads law', labelEn: 'loads law', sourceRef: 'AGENTS.md', l0: true },
    { from: 'agents', to: 'n-kit', type: 'data', label: 'loads law', labelEn: 'loads law', sourceRef: 'AGENTS.md', l0: true },
    { from: 'agents', to: 'n-run', type: 'data', label: 'loads law', labelEn: 'loads law', sourceRef: 'AGENTS.md', l0: true },
    { from: 'agents', to: 'n-core', type: 'data', label: 'loads law', labelEn: 'loads law', sourceRef: 'AGENTS.md', l0: true },
    { from: 'r-rules', to: 'n-intent', type: 'data', label: 'project rules', labelEn: 'project rules', sourceRef: 'project/config/RULES.md', l0: true },
    { from: 'r-rules', to: 'n-spec', type: 'data', label: 'project rules', labelEn: 'project rules', sourceRef: 'project/config/RULES.md', l0: true },
    { from: 'r-rules', to: 'n-kit', type: 'data', label: 'project rules', labelEn: 'project rules', sourceRef: 'project/config/RULES.md', l0: true },
    { from: 'r-rules', to: 'n-run', type: 'data', label: 'project rules', labelEn: 'project rules', sourceRef: 'project/config/RULES.md', l0: true },
    { from: 'r-rules', to: 'n-core', type: 'data', label: 'project rules', labelEn: 'project rules', sourceRef: 'project/config/RULES.md', l0: true },

    // FLOW edges (strictly routed through Human for Epics 1, 5, 7, 9)
    { from: 'n-intent', to: 'a-human', type: 'flow', label: 'accept / decide', labelEn: 'accept / decide', sourceRef: 'boards.json (epics 1,7,9)', l0: true },
    { from: 'a-human', to: 'n-core', type: 'flow', label: 'confirmed', labelEn: 'confirmed', sourceRef: 'boards.json (human:human -> core:core)', l0: true },
    { from: 'n-core', to: 'a-human', type: 'flow', label: 'verdict / stop', labelEn: 'verdict / stop', sourceRef: 'boards.json (epic 5)', l0: true },
    { from: 'h-broker', to: 'n-intent', type: 'flow', label: 'registry approval', labelEn: 'registry approval', sourceRef: 'boards.json (epic 1)', l0: true },
    { from: 'n-intent', to: 'n-spec', type: 'flow', label: 'goal to slice', labelEn: 'goal to slice', sourceRef: 'boards.json (epic 6)', l0: true },
    { from: 'n-intent', to: 'h-plumb', type: 'flow', label: 'direct package', labelEn: 'direct package', sourceRef: 'boards.json (epic 8)', l0: true },
    { from: 'n-spec', to: 'h-plumb', type: 'flow', label: 'role match', labelEn: 'role match', sourceRef: 'boards.json (epic 8)', l0: true },
    { from: 'n-spec', to: 'n-run', type: 'flow', label: 'direct kit (skip Kit)', labelEn: 'direct kit (skip Kit)', sourceRef: 'boards.json (feeds 7)', l0: true },
    { from: 'h-plumb', to: 'n-run', type: 'flow', label: 'matched role', labelEn: 'matched role', sourceRef: 'boards.json (epic 8 -> 7)', l0: true },
    { from: 'h-plumb', to: 'n-kit', type: 'flow', label: 'role missing', labelEn: 'role missing', sourceRef: 'boards.json (epic 8 -> 3)', l0: true },
    { from: 'n-kit', to: 'h-plumb', type: 'flow', label: 'role quality gate', labelEn: 'role quality gate', sourceRef: 'boards.json (epic 3 -> 8)', l0: true },
    { from: 'n-run', to: 'n-intent', type: 'flow', label: 'result handoff', labelEn: 'result handoff', sourceRef: 'boards.json (epic 7)', l0: true },
    { from: 'n-core', to: 'h-archivist', type: 'flow', label: 'supervise', labelEn: 'supervise', sourceRef: 'boards.json (side_helpers)', l0: true },
    { from: 'n-core', to: 'h-describer', type: 'flow', label: 'supervise', labelEn: 'supervise', sourceRef: 'boards.json (side_helpers)', l0: true },
    { from: 'n-core', to: 'h-executor', type: 'flow', label: 'spec:core & supervise', labelEn: 'spec:core & supervise', sourceRef: 'boards.json (epic 10)', l0: true },
    { from: 'h-broker', to: 'h-executor', type: 'flow', label: 'side_helper', labelEn: 'side_helper', sourceRef: 'boards.json (epic 1)', l0: false },
    { from: 'n-spec', to: 'h-executor', type: 'flow', label: 'side_helper', labelEn: 'side_helper', sourceRef: 'boards.json (epic 6)', l0: false },
    { from: 'n-run', to: 'h-executor', type: 'flow', label: 'side_helper', labelEn: 'side_helper', sourceRef: 'boards.json (epic 7)', l0: false },
    { from: 'n-intent', to: 'h-executor', type: 'flow', label: 'side_helper', labelEn: 'side_helper', sourceRef: 'boards.json (epic 9)', l0: false },
    { from: 'g-scripts', to: 'g-engines', type: 'flow', label: 'mirror sync', labelEn: 'mirror sync', sourceRef: 'sync-engines.cjs', l0: true },

    // RETURN edges (no direct return to Run!)
    { from: 'n-run', to: 'h-plumb', type: 'return', label: 'role/form defect', labelEn: 'role/form defect', sourceRef: 'AGENTS.md §2', l0: true },
    { from: 'n-intent', to: 'h-plumb', type: 'return', label: 'role defect on check', labelEn: 'role defect on check', sourceRef: 'AGENTS.md §2', l0: true },
    { from: 'n-run', to: 'n-spec', type: 'return', label: 'slicing/budget defect', labelEn: 'slicing/budget defect', sourceRef: 'boards.json (epic 7)', l0: true },
    { from: 'n-intent', to: 'n-spec', type: 'return', label: 'unmet end-image', labelEn: 'unmet end-image', sourceRef: 'boards.json (epic 9)', l0: true },
    { from: 'h-plumb', to: 'n-spec', type: 'return', label: 'low clarity', labelEn: 'low clarity', sourceRef: 'boards.json (epic 8 -> 6)', l0: true },
    { from: 'n-spec', to: 'n-intent', type: 'return', label: 'ambiguous goal', labelEn: 'ambiguous goal', sourceRef: 'boards.json (epic 6 -> 9)', l0: true },
    { from: 'n-kit', to: 'n-spec', type: 'return', label: 'card defect', labelEn: 'card defect', sourceRef: 'AGENTS.md §2', l0: true },
    { from: 'h-archivist', to: 'n-core', type: 'return', label: 'core:core / alert 5', labelEn: 'core:core / alert 5', sourceRef: 'boards.json (epic 2)', l0: true },
    { from: 'h-describer', to: 'n-core', type: 'return', label: 'core:core / alert 5', labelEn: 'core:core / alert 5', sourceRef: 'boards.json (epic 4)', l0: true },
    { from: 'h-executor', to: 'n-core', type: 'return', label: 'core:core / return 5', labelEn: 'core:core / return 5', sourceRef: 'boards.json (epic 10)', l0: true },
    { from: 'n-core', to: 'h-plumb', type: 'return', label: 'verdict prescription', labelEn: 'verdict prescription', sourceRef: 'AGENTS.md §2', l0: true },
    { from: 'n-core', to: 'n-spec', type: 'return', label: 'reslice verdict', labelEn: 'reslice verdict', sourceRef: 'AGENTS.md §2', l0: true },

    // DATA edges
    { from: 'h-broker', to: 'g-project-memory', type: 'data', label: 'models.json / index', labelEn: 'models.json / index', sourceRef: 'broker-sync.cjs', l0: true },
    { from: 'g-project-memory', to: 'n-spec', type: 'data', label: 'models & graphs', labelEn: 'models & graphs', sourceRef: 'broker-preset.cjs', l0: true },
    { from: 'g-project-memory', to: 'n-kit', type: 'data', label: 'experience & graphs', labelEn: 'experience & graphs', sourceRef: 'kit-arsenal-and-graphs.md', l0: true },
    { from: 'g-project-memory', to: 'n-run', type: 'data', label: 'VARS & resources', labelEn: 'VARS & resources', sourceRef: 'graph-query.cjs', l0: true },
    { from: 'h-broker', to: 'n-spec', type: 'data', label: 'model candidates', labelEn: 'model candidates', sourceRef: 'boards.json (feeds 6)', l0: true },
    { from: 'h-broker', to: 'n-run', type: 'data', label: 'model assignment', labelEn: 'model assignment', sourceRef: 'boards.json (feeds 7)', l0: true },
    { from: 'h-describer', to: 'n-intent', type: 'data', label: 'resource index', labelEn: 'resource index', sourceRef: 'boards.json (vector)', l0: true },
    { from: 'h-describer', to: 'n-spec', type: 'data', label: 'resource index', labelEn: 'resource index', sourceRef: 'boards.json (vector)', l0: true },
    { from: 'h-describer', to: 'n-run', type: 'data', label: 'resource graph', labelEn: 'resource graph', sourceRef: 'boards.json (vector)', l0: true },
    { from: 'n-core', to: 'g-project-memory', type: 'data', label: 'GOAL / JOURNAL', labelEn: 'GOAL / JOURNAL', sourceRef: 'core-close-cycle.cjs', l0: true },
    { from: 'n-run', to: 'g-project-memory', type: 'data', label: '.ledger/calls.jsonl', labelEn: '.ledger/calls.jsonl', sourceRef: 'ledger-recorder.cjs', l0: true },
    { from: 'g-runroles', to: 'h-plumb', type: 'data', label: 'role catalog', labelEn: 'role catalog', sourceRef: 'plumb-run.cjs', l0: true },
    { from: 'g-runroles', to: 'n-run', type: 'data', label: '1 selected role', labelEn: '1 selected role', sourceRef: 'run.md', l0: true },
    { from: 'g-skills', to: 'n-intent', type: 'data', label: 'on-demand skill', labelEn: 'on-demand skill', sourceRef: '.forma/skills/', l0: true },
    { from: 'g-skills', to: 'n-kit', type: 'data', label: 'on-demand skill', labelEn: 'on-demand skill', sourceRef: '.forma/skills/', l0: true },
    { from: 'g-scripts', to: 'n-intent', type: 'data', label: '0-token CLI', labelEn: '0-token CLI', sourceRef: '.forma/scripts/', l0: true },
    { from: 'g-scripts', to: 'h-executor', type: 'data', label: '0-token CLI', labelEn: '0-token CLI', sourceRef: 'executor-run.cjs', l0: true },
    { from: 'g-engines', to: 'r-engine8', type: 'data', label: 'active rules', labelEn: 'active rules', sourceRef: '.forma/engines.json', l0: false },

    // HOOK / GUARD edges
    { from: 'g-forma-core', to: 'g-defense', type: 'hook', label: 'WASM guard engine', labelEn: 'WASM guard engine', sourceRef: 'forma-core-runtime.cjs', l0: true },
    { from: 'g-defense', to: 'g-forma-core', type: 'hook', label: 'check payload', labelEn: 'check payload', sourceRef: 'forma-hook-core.cjs', l0: true },
    { from: 'g-defense', to: 'g-project-memory', type: 'hook', label: 'guard-events.jsonl', labelEn: 'guard-events.jsonl', sourceRef: 'guard-events.cjs', l0: true },
    { from: 'g-defense', to: 'n-intent', type: 'hook', label: 'runtime guard', labelEn: 'runtime guard', sourceRef: '.forma/rules/', l0: true },
    { from: 'g-defense', to: 'n-spec', type: 'hook', label: 'runtime guard', labelEn: 'runtime guard', sourceRef: '.forma/rules/', l0: true },
    { from: 'g-defense', to: 'n-kit', type: 'hook', label: 'runtime guard', labelEn: 'runtime guard', sourceRef: '.forma/rules/', l0: true },
    { from: 'g-defense', to: 'n-run', type: 'hook', label: 'runtime guard', labelEn: 'runtime guard', sourceRef: '.forma/rules/', l0: true },
    { from: 'g-defense', to: 'n-core', type: 'hook', label: 'runtime guard', labelEn: 'runtime guard', sourceRef: '.forma/rules/', l0: true },
    { from: 'g-checks', to: 'n-intent', type: 'hook', label: 'board gate', labelEn: 'board gate', sourceRef: 'check-board.cjs', l0: true },
    { from: 'g-checks', to: 'n-run', type: 'hook', label: 'check-ready gate', labelEn: 'check-ready gate', sourceRef: 'check-ready.cjs', l0: true },
    { from: 'g-checks', to: 'n-core', type: 'hook', label: 'cycle close gate', labelEn: 'cycle close gate', sourceRef: 'core-closing.cjs', l0: true }
  ];

  // Add aggregated owner -> g-ondemand edges (including multi-owner shared leaves!)
  const ownerOdMap = new Map();
  for (const spec of onDemandEdgeSpecs) {
    if (!ownerOdMap.has(spec.from)) ownerOdMap.set(spec.from, { count: 0, shared: [] });
    const entry = ownerOdMap.get(spec.from);
    entry.count++;
    if (spec.shared) entry.shared.push(spec.fname);
  }
  for (const [ownerId, info] of ownerOdMap.entries()) {
    rawEdges.push({
      from: ownerId,
      to: 'g-ondemand',
      type: 'data',
      label: info.count + ' on-demand' + (info.shared.length ? ' (' + info.shared.length + ' shared)' : ''),
      labelEn: info.count + ' on-demand' + (info.shared.length ? ' (' + info.shared.length + ' shared)' : ''),
      sourceRef: onDemandDir || 'agents-canon/on-demand',
      sharedLeaves: info.shared.sort(),
      l0: true
    });
  }

  // Filter edges to existing items and compute pairOffset for opposing pairs
  const filteredEdges = rawEdges.filter((e) => itemIds.has(e.from) && itemIds.has(e.to));
  const dirSet = new Set(filteredEdges.map((e) => e.from + '->' + e.to));
  const edges = filteredEdges.map((e, idx) => {
    const revKey = e.to + '->' + e.from;
    const hasReverse = dirSet.has(revKey);
    let pairOffset = 0;
    if (hasReverse) {
      pairOffset = e.from < e.to ? -1 : 1;
    }
    return {
      id: 'e-' + idx + '-' + e.from + '-' + e.to + '-' + e.type,
      from: e.from,
      to: e.to,
      type: e.type,
      label: e.label,
      labelEn: e.labelEn,
      sourceRef: e.sourceRef,
      l0: Boolean(e.l0),
      pairOffset,
      sharedLeaves: e.sharedLeaves || undefined
    };
  });

  // 4 Architectural Layers
  const layers = [
    {
      id: 'layer-1',
      num: 1,
      title: 'Layer I: Protocol Core',
      titleEn: 'Layer I: Protocol Core',
      sub: 'Clean zone law, 5+5 curators, Human, guards, board gates, scripts',
      subEn: 'Clean zone law, 5+5 curators, Human, guards, board gates, scripts',
      itemIds: items.filter((i) => i.layer === 1).map((i) => i.id)
    },
    {
      id: 'layer-2',
      num: 2,
      title: 'Layer II: Engines & Adapters',
      titleEn: 'Layer II: Engines & Adapters',
      sub: engineDefs.length + ' engines, ' + adapterDirs.length + ' adapters, *-8.md, hooks & ledgers',
      subEn: engineDefs.length + ' engines, ' + adapterDirs.length + ' adapters, *-8.md, hooks & ledgers',
      itemIds: items.filter((i) => i.layer === 2).map((i) => i.id)
    },
    {
      id: 'layer-3',
      num: 3,
      title: 'Layer III: Project Config, Memory & Telemetry',
      titleEn: 'Layer III: Project Config, Memory & Telemetry',
      sub: 'PROJECT, RULES, goals, ops, VARS, board, living graphs, manuals',
      subEn: 'PROJECT, RULES, goals, ops, VARS, board, living graphs, manuals',
      itemIds: items.filter((i) => i.layer === 3).map((i) => i.id)
    },
    {
      id: 'layer-4',
      num: 4,
      title: 'Layer IV: Extensions & Template Factory',
      titleEn: 'Layer IV: Extensions & Template Factory',
      sub: 'Two-layer Run roles, repo skills, HYGIENE -> TEMPLATE export',
      subEn: 'Two-layer Run roles, repo skills, HYGIENE -> TEMPLATE export',
      itemIds: items.filter((i) => i.layer === 4).map((i) => i.id)
    }
  ];

  // 25 Canonical Subsystems
  const subsystems = [
    { num: 1, id: 'sub-law', layer: 1, itemId: 'agents', title: 'AGENTS.md Law', paths: filterExistingPaths(root, [agentsInfo.path]), counts: { lines: agentsInfo.totalLines, sections: agentsInfo.sections.length } },
    { num: 2, id: 'sub-boards', layer: 1, itemId: 'r-boards', title: 'boards.json Contract v2.0', paths: filterExistingPaths(root, [boardsRel]), counts: { boards: (boardsData.boards || []).length, vectors: (boardsData.vectors || []).length } },
    { num: 3, id: 'sub-intent', layer: 1, itemId: 'n-intent', title: 'Intent (Epic 9)', paths: filterExistingPaths(root, [canonDir + '/intent.md']), counts: { lines: countFileLines(root, canonDir + '/intent.md') || 0 } },
    { num: 4, id: 'sub-spec', layer: 1, itemId: 'n-spec', title: 'Spec (Epic 6)', paths: filterExistingPaths(root, [canonDir + '/spec.md']), counts: { lines: countFileLines(root, canonDir + '/spec.md') || 0 } },
    { num: 5, id: 'sub-kit', layer: 1, itemId: 'n-kit', title: 'Kit (Epic 3)', paths: filterExistingPaths(root, [canonDir + '/kit.md']), counts: { lines: countFileLines(root, canonDir + '/kit.md') || 0 } },
    { num: 6, id: 'sub-run', layer: 1, itemId: 'n-run', title: 'Run (Epic 7)', paths: filterExistingPaths(root, [canonDir + '/run.md']), counts: { lines: countFileLines(root, canonDir + '/run.md') || 0 } },
    { num: 7, id: 'sub-core', layer: 1, itemId: 'n-core', title: 'Core (Epic 5)', paths: filterExistingPaths(root, [canonDir + '/core.md']), counts: { lines: countFileLines(root, canonDir + '/core.md') || 0 } },
    { num: 8, id: 'sub-human', layer: 1, itemId: 'a-human', title: 'Human Actor', paths: filterExistingPaths(root, [boardsRel]), counts: { mandatoryEpics: 4, alertEpics: 2 } },
    { num: 9, id: 'sub-broker', layer: 1, itemId: 'h-broker', title: 'Broker (Epic 1)', paths: filterExistingPaths(root, [canonDir + '/broker.md']), counts: { lines: countFileLines(root, canonDir + '/broker.md') || 0 } },
    { num: 10, id: 'sub-archivist', layer: 1, itemId: 'h-archivist', title: 'Archivist (Epic 2)', paths: filterExistingPaths(root, [canonDir + '/archivist.md']), counts: { lines: countFileLines(root, canonDir + '/archivist.md') || 0 } },
    { num: 11, id: 'sub-describer', layer: 1, itemId: 'h-describer', title: 'Describer (Epic 4)', paths: filterExistingPaths(root, [canonDir + '/asset-describer.md']), counts: { lines: countFileLines(root, canonDir + '/asset-describer.md') || 0 } },
    { num: 12, id: 'sub-plumb', layer: 1, itemId: 'h-plumb', title: 'Plumb (Epic 8)', paths: filterExistingPaths(root, [canonDir + '/plumb.md', plumbRunPath]), counts: { lines: countFileLines(root, canonDir + '/plumb.md') || 0 } },
    { num: 13, id: 'sub-executor', layer: 1, itemId: 'h-executor', title: 'Executor (Epic 10)', paths: filterExistingPaths(root, [canonDir + '/executor.md']), counts: { lines: countFileLines(root, canonDir + '/executor.md') || 0 } },
    { num: 14, id: 'sub-ondemand', layer: 1, itemId: 'g-ondemand', title: 'On-Demand Procedural Leaves', paths: filterExistingPaths(root, [onDemandDir]), counts: { total: onDemandChildren.length, shared: sharedOnDemandCount, renameCandidates: renameCandidateCount } },
    { num: 15, id: 'sub-forma-core', layer: 1, itemId: 'g-forma-core', title: 'Native Rust/WASM forma-core', paths: filterExistingPaths(root, [rustSrcDir, wasmPath]), counts: { rustModules: rustFiles.length, rustLines: rustTotalLines, wasmKb } },
    { num: 16, id: 'sub-defense', layer: 1, itemId: 'g-defense', title: 'Guards & Zone Hooks', paths: filterExistingPaths(root, ['.forma/rules', hookCorePath]), counts: { workingRules: rulesWorking.length, jsonConfigs: rulesConfigs.length } },
    { num: 17, id: 'sub-checks', layer: 1, itemId: 'g-checks', title: 'Board Constructive Gates', paths: filterExistingPaths(root, ['.forma/board/checks']), counts: { gates: checksChildren.length } },
    { num: 18, id: 'sub-scripts', layer: 1, itemId: 'g-scripts', title: 'Zero-Token Scripts & Drivers', paths: filterExistingPaths(root, ['.forma/scripts', '.forma/board', '.forma/verify']), counts: { scripts: scriptsWorking.length, board: boardScripts.length, verify: verifyScripts.length } },
    { num: 19, id: 'sub-engines', layer: 2, itemId: 'g-engines', title: 'Engines & Adapters Registry', paths: filterExistingPaths(root, ['.forma/engines.json', adapterBase]), counts: { engines: engineDefs.length, adapters: adapterDirs.length, activeColumns: projectInfo.activeHarnessCount } },
    { num: 20, id: 'sub-project-config', layer: 3, itemId: 'r-project', title: 'Project Config (PROJECT & RULES)', paths: filterExistingPaths(root, [projectInfo.path, rulesPath]), counts: { projectLines: projectInfo.lines, rulesLines } },
    { num: 21, id: 'sub-memory', layer: 3, itemId: 'g-project-memory', title: 'Project Memory (goals/ops/VARS/brief)', paths: filterExistingPaths(root, ['project/goals', 'project/ops', 'project/VARS', 'project/brief']), counts: { entries: memoryChildren.length } },
    { num: 22, id: 'sub-living', layer: 3, itemId: 'g-project-memory', title: 'Board & Living Telemetry', paths: filterExistingPaths(root, ['.devtool/features', '.forma/living']), counts: { graphs: livingGraphs.length } },
    { num: 23, id: 'sub-manual-i18n', layer: 3, itemId: 'g-project-memory', title: 'Manuals EN/RU & i18n', paths: filterExistingPaths(root, ['.forma/manual', '.forma/i18n']), counts: { manualEn: manualEnCount, manualRu: manualRuCount, i18nFiles: i18nFiles.length } },
    { num: 24, id: 'sub-runroles', layer: 4, itemId: 'g-runroles', title: 'Two-Layer Run Role Catalog', paths: filterExistingPaths(root, [baseRolesDir, 'project/extensions']), counts: { base: baseRoleMap.size, custom: customRoleMap.size, total: baseRoleMap.size + customRoleMap.size } },
    { num: 25, id: 'sub-skills-templates', layer: 4, itemId: 'g-skills', title: 'Skills & Template Factory', paths: filterExistingPaths(root, ['.forma/skills', '.forma/templates']), counts: { coreSkills: coreSkillDirs.length, projectSkills: projectSkillPaths.length } }
  ];

  const meta = {
    protocolVersion: versions.protocolVersion,
    manifestVersion: versions.manifestVersion,
    versionDrift: versions.versionDrift,
    contractVersion: String(boardsData.contract_version || '2.0'),
    schemaVersion: boardsData.version || 1,
    agentsMdLines: agentsInfo.totalLines,
    agentsSections: agentsInfo.sections,
    intentLines: intentCanonLines,
    sessionStartDocLines,
    startupMin,
    startupMax,
    firstSessionMin,
    firstSessionMax,
    installedStartupByEngine,
    projectRulesLines: rulesLines,
    projectMdLines: projectInfo.lines,
    activeHarnessCount: projectInfo.activeHarnessCount,
    activeHarnesses: projectInfo.activeHarnesses,
    enginesCount: engineDefs.length,
    adaptersCount: adapterDirs.length,
    adapterModulesCount: Object.values(adapterInfoMap).filter((a) => a.hasAdapterModule).length
  };

  const stats = {
    subsystems: subsystems.length,
    layers: layers.length,
    items: items.length,
    groups: groupItems.length,
    edges: edges.length,
    edgesByType: {
      flow: edges.filter((e) => e.type === 'flow').length,
      return: edges.filter((e) => e.type === 'return').length,
      data: edges.filter((e) => e.type === 'data').length,
      hook: edges.filter((e) => e.type === 'hook').length
    },
    onDemandCount: onDemandChildren.length,
    sharedOnDemandCount,
    renameCandidateCount,
    baseRolesCount: baseRoleMap.size,
    customRolesCount: customRoleMap.size,
    totalRolesCount: baseRoleMap.size + customRoleMap.size,
    coreSkillsCount: coreSkillDirs.length,
    projectSkillsCount: projectSkillPaths.length,
    totalSkillsCount: coreSkillDirs.length + projectSkillPaths.length,
    rulesWorkingCount: rulesWorking.length,
    rulesConfigsCount: rulesConfigs.length,
    boardChecksCount: checksChildren.length,
    scriptsWorkingCount: scriptsWorking.length,
    boardScriptsCount: boardScripts.length,
    verifyScriptsCount: verifyScripts.length,
    protocolTestsCount: protocolTests.length,
    rustModulesCount: rustFiles.length,
    rustTotalLines,
    wasmBytes,
    wasmKb,
    manualEnCount,
    manualRuCount,
    livingGraphsCount: livingGraphs.length
  };

  const groups = groupItems.map((g) => ({
    id: g.id,
    title: g.title,
    titleEn: g.titleEn,
    layer: g.layer,
    count: g.count,
    childrenCount: g.children.length
  }));

  const vectors = Array.isArray(boardsData.vectors) ? boardsData.vectors : [];

  return {
    meta,
    stats,
    vectors,
    layers,
    subsystems,
    items,
    groups,
    edges,
    prohibitions
  };
}

module.exports = { buildFormaTreeModel };
