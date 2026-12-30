'use strict'
// Interactive installer wizard built on scripts/lib/tui-prompt.cjs.
// Uses raw-mode checkboxes/select/confirm with Esc-back navigation on real TTYs,
// and falls back to plain line reading on piped stdin / non-TTY / --yes.
// Interactive input validates inline (never process.exit(2) losing prior steps).

const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const verifyInstall = require('../../skills/forma/core/verify/verify-install.cjs')
const adoptExisting = require('../layout/adopt-existing.cjs')
const tui = require('../lib/tui-prompt.cjs')
const { ENGINE_ROWS, DORMANT, ACTIVE_ENGINES } = require('./args.cjs')
const { isFirstInstall, scaffoldLangs, langName } = require('./core.cjs')
const templateCli = require('../../skills/forma/core/extensions/template-cli.cjs')

const COMPACT_KEY = 'CLAUDE_CODE_AUTO_COMPACT_WINDOW'
const COMPACT_DEFAULT = '250000'
const COMPACT_OURS = ['200000', COMPACT_DEFAULT]

function envValue(file) {
  try { return (JSON.parse(fs.readFileSync(file, 'utf8')).env || {})[COMPACT_KEY] || null } catch { return null }
}

function ownCompact(root) {
  if (process.env[COMPACT_KEY]) return { value: process.env[COMPACT_KEY], where: 'environment variable' }
  const places = [
    [path.join(os.homedir(), '.claude', 'settings.json'), '~/.claude/settings.json'],
    [path.join(root, '.claude', 'settings.local.json'), '.claude/settings.local.json'],
  ]
  for (const [file, where] of places) {
    const value = envValue(file)
    if (value) return { value, where }
  }
  const project = envValue(path.join(root, '.claude', 'settings.json'))
  if (project && !COMPACT_OURS.includes(String(project))) return { value: project, where: '.claude/settings.json' }
  return null
}

function applyCompact(env, compact) {
  const ours = COMPACT_OURS.includes(String(env[COMPACT_KEY]))
  if (compact.own) {
    if (ours && compact.own.where !== '.claude/settings.json') delete env[COMPACT_KEY]
    return `auto-compact window: your ${compact.own.value} (${compact.own.where}) \u2014 left as is`
  }
  if (compact === 'leave') {
    return 'auto-compact window: not set by the installer \u2014 project-setup offers it (or --compact <n|off>)'
  }
  if (compact === 'off') {
    delete env[COMPACT_KEY]
    return 'auto-compact window: Claude Code default (not set by Forma)'
  }
  env[COMPACT_KEY] = compact
  return `auto-compact window: ${compact} (.claude/settings.json; change it with --compact <n|off>)`
}

function chooseCompact(o, root, engines) {
  if (!engines.includes('claude')) return 'off'
  const flag = o.compact ? String(o.compact).trim().toLowerCase() : null
  if (flag && flag !== 'off' && !/^[1-9]\d{4,6}$/.test(flag)) {
    console.error(`--compact: a number of tokens (for example ${COMPACT_DEFAULT}) or off, got: ${o.compact}`)
    process.exit(2)
  }
  const own = ownCompact(root)
  if (own && !(flag && own.where === '.claude/settings.json')) return { own }
  if (flag) return flag
  return 'leave'
}

function makeAsk() {
  return tui.createLineReader(process.stdin, process.stdout)
}

function manifestEngines(root, all) {
  let ids = []
  try { ids = (verifyInstall.readManifest(root).engines || []).map((e) => e && e.id).filter(Boolean) } catch { /* first install */ }
  if (!ids.length) {
    return all
      ? { engines: ACTIVE_ENGINES.map((e) => e.id).join(','), fromManifest: false, notes: ['--all: no install manifest \u2014 every active engine of this release'] }
      : { engines: null, fromManifest: false, notes: [] }
  }
  const notes = []
  const kept = ids.filter((id) => {
    if (DORMANT.includes(id)) { notes.push(`engine ${id}: recorded in the manifest, dormant in this release \u2014 skipped (wake it in core/engines.json)`); return false }
    if (!ENGINE_ROWS.some((x) => x.id === id)) { notes.push(`engine ${id}: recorded in the manifest, unknown to this installer \u2014 skipped`); return false }
    return true
  })
  return { engines: kept.length ? kept.join(',') : null, fromManifest: true, notes }
}

function validateEngineList(list) {
  const invalid = []
  const dormantHit = []
  for (const e of list) {
    if (DORMANT.includes(e)) dormantHit.push(e)
    else if (!ENGINE_ROWS.some((x) => x.id === e)) invalid.push(e)
  }
  return { invalid, dormantHit }
}

async function chooseEngines(o, ask, root, { useRawTui = false, allowBack = false } = {}) {
  let engines = o.engines
  if (engines && o.all) console.error('! --engines and --all together \u2014 --engines wins')
  let recorded = null
  if (!engines && (o.all || !ask)) recorded = manifestEngines(root, o.all)
  else if (ask && !engines) recorded = manifestEngines(root, false)
  if (recorded) {
    recorded.notes.forEach((n) => console.log('! ' + n))
    engines = recorded.engines
    if (engines && recorded.fromManifest && (o.all || !ask)) {
      console.log(`Engines: ${engines.split(',').join(', ')} \u2014 the set recorded in .forma/install-manifest.json (--engines to change)`)
    }
  }

  if (o.engines) {
    const parsed = String(o.engines).split(',').map((x) => x.trim().toLowerCase()).filter(Boolean)
    if (!parsed.includes('claude')) parsed.unshift('claude')
    const { invalid, dormantHit } = validateEngineList(parsed)
    if (dormantHit.length) { console.error(`Engine ${dormantHit[0]} is dormant in this protocol version and is not installed (core/engines.json)`); process.exit(2) }
    if (invalid.length) { console.error(`Unknown engine: ${invalid[0]}`); process.exit(2) }
    return { value: parsed, back: false }
  }

  if (!engines && ask) {
    const recordedIds = recorded && recorded.engines ? recorded.engines.split(',').map((x) => x.trim()).filter(Boolean) : []
    const installedSet = new Set(recordedIds)
    if (useRawTui && tui.isInteractiveTTY()) {
      const items = ACTIVE_ENGINES.map((e) => ({
        id: e.id,
        label: e.label,
        locked: e.id === 'claude',
        installed: installedSet.has(e.id) && e.id !== 'claude',
      }))
      const initial = ['claude', ...recordedIds.filter((id) => id !== 'claude')]
      const res = await tui.multiSelect({
        title: '[1/4] Engines (Claude Code is the core \u2014 selected by default):',
        items,
        initialSelected: initial,
        allowBack,
      })
      if (res.back) return { value: null, back: true }
      const chosen = res.value.includes('claude') ? res.value : ['claude', ...res.value]
      return { value: chosen, back: false }
    }

    console.log('\n[1/4] Engines (Claude Code is the core \u2014 selected by default):')
    ACTIVE_ENGINES.forEach((e, i) => {
      if (e.id === 'claude') {
        console.log(`  ${i + 1}. ${e.label}  ${verifyInstall.colorMark(true)} default \u2014 the core, always installed`)
      } else {
        const mark = installedSet.has(e.id) ? `  (${verifyInstall.colorMark(true)} installed)` : ''
        console.log(`  ${i + 1}. ${e.label}${mark}`)
      }
    })
    const def = recorded && recorded.engines ? recorded.engines : '1'
    for (let attempt = 0; attempt < 5; attempt++) {
      const raw = await ask(`Numbers to add, comma-separated (Enter \u2014 ${def === '1' ? 'Claude Code only' : def.split(',').join(', ') + ' (the recorded set)'}): `)
      const tokens = (raw.trim() || def).split(/[\s,;]+/).filter(Boolean)
      const mapped = tokens.map((x) => {
        const idx = Number(x) - 1
        return (Number.isInteger(idx) && ACTIVE_ENGINES[idx]) ? ACTIVE_ENGINES[idx].id : tui.normalizeLayout(x).toLowerCase()
      })
      if (!mapped.includes('claude')) mapped.unshift('claude')
      const { invalid, dormantHit } = validateEngineList(mapped)
      if (!invalid.length && !dormantHit.length) return { value: mapped, back: false }
      const msg = dormantHit.length
        ? `Engine ${dormantHit[0]} is dormant in this release`
        : `Unknown engine "${invalid[0]}" \u2014 enter numbers 1-${ACTIVE_ENGINES.length} separated by commas`
      console.log(`  ! ${msg}`)
    }
    return { value: ['claude', ...recordedIds.filter((id) => id !== 'claude')], back: false }
  }

  const fallback = (engines || 'claude').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean)
  if (!fallback.includes('claude')) fallback.unshift('claude')
  const { invalid, dormantHit } = validateEngineList(fallback)
  if (dormantHit.length) { console.error(`Engine ${dormantHit[0]} is dormant in this protocol version and is not installed (core/engines.json)`); process.exit(2) }
  if (invalid.length) { console.error(`Unknown engine: ${invalid[0]}`); process.exit(2) }
  return { value: fallback, back: false }
}

async function chooseTemplate(o, ask, templates, { useRawTui = false, allowBack = false } = {}) {
  if (o.template) {
    if (o.template === 'default') return { value: 'none', back: false }
    if (o.template !== 'none' && !templates.some((t) => t.name === o.template) && !templateCli.isExternalTemplateSpec(o.template, o.dir)) {
      console.error(`No such template: ${o.template}. Built-in: none, ${templates.map((t) => t.name).join(', ') || '\u2014'}. Custom external: github:<owner>/<repo>[#ref][//subdir], git/https URL, or local path.`)
      process.exit(2)
    }
    return { value: o.template, back: false }
  }
  if (!ask) return { value: 'none', back: false }

  if (useRawTui && tui.isInteractiveTTY()) {
    const items = [
      { id: 'none', key: '0', label: 'no template', detail: 'the route is worked out in the interview (default)' },
      ...templates.map((t, i) => ({ id: t.name, key: String(i + 1), label: t.name, detail: t.title || '' })),
    ]
    const res = await tui.singleSelect({
      title: '[2/4] Project template:',
      items,
      initialIndex: 0,
      allowBack,
    })
    return { value: res.value, back: res.back }
  }

  console.log('\n[2/4] Project template:')
  console.log('  0. no template \u2014 the route is worked out in the interview (default)')
  templates.forEach((t, i) => console.log(`  ${i + 1}. ${t.name}${t.title ? ' \u2014 ' + t.title : ''}`))
  for (let attempt = 0; attempt < 5; attempt++) {
    const a = (await ask('Number [0]: ')).trim()
    if (!a || a === '0' || a.toLowerCase() === 'none') return { value: 'none', back: false }
    const picked = (templates[Number(a) - 1] || {}).name || a
    if (templates.some((t) => t.name === picked)) return { value: picked, back: false }
    console.log(`  ! No such template "${picked}". Enter 0-${templates.length} (${templates.map((t) => t.name).join(', ') || 'none'}).`)
  }
  return { value: 'none', back: false }
}

async function chooseBoard(o, ask, { useRawTui = false, allowBack = false } = {}) {
  if (o.board) return { value: o.board, back: false }
  if (!ask) return { value: 'auto', back: false }

  if (useRawTui && tui.isInteractiveTTY()) {
    const res = await tui.confirm({
      title: '[3/4] Kanban board \u2014 find editors and install Kanban Markdown?',
      defaultValue: true,
      yesLabel: 'auto',
      noLabel: 'skip',
      allowBack,
    })
    if (res.back) return { value: null, back: true }
    return { value: res.value ? 'auto' : 'skip', back: false }
  }

  console.log('\n[3/4] Kanban board \u2014 the Kanban Markdown editor extension:')
  for (let attempt = 0; attempt < 5; attempt++) {
    const a = await ask('Find editors and install it? [Y/n]: ')
    const parsed = tui.parseConfirmInput(a, true)
    if (parsed !== null) return { value: parsed ? 'auto' : 'skip', back: false }
    console.log('  ! Enter Y (yes) or N (no).')
  }
  return { value: 'auto', back: false }
}

async function chooseLang(o, ask, { useRawTui = false, allowBack = false } = {}) {
  const bundled = scaffoldLangs()
  if (o.lang) {
    const lang = tui.normalizeLayout(String(o.lang).trim()).toLowerCase()
    if (!/^[a-z]{2,3}$/.test(lang)) {
      console.error(`Language not supported: ${o.lang}. Use a language code such as ${bundled.join(', ')}, fr, de`)
      process.exit(2)
    }
    return { value: lang, back: false }
  }
  if (!ask) return { value: 'en', back: false }

  if (useRawTui && tui.isInteractiveTTY()) {
    const items = bundled.map((id, i) => ({
      id,
      key: String(i + 1),
      label: `${langName(id)} (${id})`,
      detail: id === 'en' ? 'default' : 'bundled scaffold',
    }))
    const res = await tui.singleSelect({
      title: '[4/4] Project document language:',
      items,
      initialIndex: 0,
      allowBack,
      allowCustom: true,
      customPrompt: 'Or type another code (fr, de, ...): ',
      validateCustom: (code) => (/^[a-z]{2,3}$/.test(code) ? null : `Use a 2-3 letter code (e.g. ${bundled.join(', ')}, fr, de)`),
    })
    return { value: res.value, back: res.back }
  }

  console.log('\n[4/4] Project document language:')
  bundled.forEach((id, i) => console.log(`  ${i + 1}. ${langName(id)}${id === 'en' ? ' (default)' : ' (bundled scaffold)'}`))
  console.log('  or type another language code (fr, de, ...): installs English scaffold, agent translates after install')
  for (let attempt = 0; attempt < 5; attempt++) {
    const a = (await ask('Number or code [1]: ')).trim()
    if (!a) return { value: 'en', back: false }
    const picked = bundled[Number(a) - 1] || tui.normalizeLayout(a).toLowerCase()
    if (/^[a-z]{2,3}$/.test(picked)) return { value: picked, back: false }
    console.log(`  ! Language code "${a}" is invalid \u2014 enter 1-${bundled.length} or a 2-3 letter code (e.g. ${bundled.join(', ')}, fr, de).`)
  }
  return { value: 'en', back: false }
}

async function chooseAdopt(o, root, ask, { useRawTui = false, allowBack = false } = {}) {
  if (o['no-adopt'] || !isFirstInstall(root)) return { value: { items: [], note: null }, back: false }
  const items = adoptExisting.plan(root)
  if (!items.length) return { value: { items, note: null }, back: false }
  const list = items.map((m) => `${m.name}${m.kind === 'dir' ? '/' : ''}`).join(', ')
  if (o.adopt) return { value: { items, note: null }, back: false }
  const live = ask || (o.yes || process.stdin.isTTY === false ? null : makeAsk())
  if (!live) {
    return {
      value: { items: [], note: `adopt: found ${items.length} item(s) in the root (${list}) \u2014 not moved; rerun with --adopt to move them into project/source/` },
      back: false,
    }
  }
  if (useRawTui && tui.isInteractiveTTY()) {
    console.log(`\nFound in the project root: ${list}`)
    console.log("      They can move into project/source/ \u2014 only the protocol's files, Git's and .env* stay in the root.")
    const res = await tui.confirm({
      title: 'Move them into project/source/?',
      defaultValue: false,
      yesLabel: 'yes',
      noLabel: 'no',
      allowBack,
    })
    if (res.back) return { value: null, back: true }
    return {
      value: res.value ? { items, note: null } : { items: [], note: 'adopt: declined \u2014 nothing moved' },
      back: false,
    }
  }
  console.log(`\nFound in the project root: ${list}`)
  console.log("      They can move into project/source/ \u2014 only the protocol's files, Git's and .env* stay in the root.")
  let confirmed = false
  for (let attempt = 0; attempt < 5; attempt++) {
    const a = await live('Move them? [y/N]: ')
    const parsed = tui.parseConfirmInput(a, false)
    if (parsed !== null) { confirmed = parsed; break }
    console.log('  ! Enter Y (yes) or N (no).')
  }
  if (!ask) live.close()
  return {
    value: confirmed ? { items, note: null } : { items: [], note: 'adopt: declined \u2014 nothing moved' },
    back: false,
  }
}

async function runWizard(o, root, templates) {
  const interactive = !o.yes && process.stdin.isTTY !== false && !(o.engines && o.template && o.board && o.lang)
  const menu = interactive && (!o.engines || !o.template || !o.board || !o.lang)
  const useRawTui = menu && tui.isInteractiveTTY()
  const ask = menu && !useRawTui ? makeAsk() : (useRawTui ? () => Promise.resolve('') : null)

  let engines = null
  let template = null
  let boardMode = null
  let lang = null
  let adopt = { items: [], note: null }

  const steps = []
  if (!o.engines) steps.push('engines')
  if (!o.template) steps.push('template')
  if (!o.board) steps.push('board')
  if (!o.lang) steps.push('lang')
  const firstAdopt = !o['no-adopt'] && !o.adopt && isFirstInstall(root) && adoptExisting.plan(root).length > 0
  if (firstAdopt && menu) steps.push('adopt')

  const go = async () => {
    let idx = 0
    while (idx < steps.length) {
      const step = steps[idx]
      const canBack = useRawTui && idx > 0
      if (step === 'engines') {
        const res = await chooseEngines(o, ask, root, { useRawTui, allowBack: canBack })
        if (res.back) { idx = Math.max(0, idx - 1); continue }
        engines = res.value
      } else if (step === 'template') {
        const res = await chooseTemplate(o, ask, templates, { useRawTui, allowBack: canBack })
        if (res.back) { idx = Math.max(0, idx - 1); continue }
        template = res.value
      } else if (step === 'board') {
        const res = await chooseBoard(o, ask, { useRawTui, allowBack: canBack })
        if (res.back) { idx = Math.max(0, idx - 1); continue }
        boardMode = res.value
      } else if (step === 'lang') {
        const res = await chooseLang(o, ask, { useRawTui, allowBack: canBack })
        if (res.back) { idx = Math.max(0, idx - 1); continue }
        lang = res.value
      } else if (step === 'adopt') {
        const res = await chooseAdopt(o, root, ask, { useRawTui, allowBack: canBack })
        if (res.back) { idx = Math.max(0, idx - 1); continue }
        adopt = res.value
      }
      idx++
    }
    if (!engines) engines = (await chooseEngines(o, null, root)).value
    if (!template) template = (await chooseTemplate(o, null, templates)).value
    if (!boardMode) boardMode = (await chooseBoard(o, null)).value
    if (!lang) lang = (await chooseLang(o, null)).value
    if (!(firstAdopt && menu)) adopt = (await chooseAdopt(o, root, null)).value
  }

  try {
    await go()
  } finally {
    if (ask && typeof ask.close === 'function') ask.close()
  }

  const compact = chooseCompact(o, root, engines)
  return { engines, template, boardMode, lang, compact, adopt }
}

module.exports = {
  COMPACT_KEY,
  COMPACT_DEFAULT,
  COMPACT_OURS,
  ownCompact,
  applyCompact,
  chooseCompact,
  makeAsk,
  manifestEngines,
  chooseEngines,
  chooseTemplate,
  chooseBoard,
  chooseLang,
  chooseAdopt,
  runWizard,
}
