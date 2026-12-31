#!/usr/bin/env node
'use strict'
// Thin CLI entry point for the Forma protocol installer: `npx formamind@latest init`.
// Implementation lives in scripts/installer/{args,tui,core,adapters,templates,plugins,verify}.cjs
// and scripts/lib/tui-prompt.cjs (dependency-free Node.js).

const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const i18n = require('../skills/forma/core/i18n/index.cjs')
const registers = require('../skills/forma/core/i18n/registers.cjs')
const { parseLong } = require('../skills/forma/core/dashboard/lib/cli.cjs')
const extensions = require('../skills/forma/core/extensions/extensions.cjs')
const templateCli = require('../skills/forma/core/extensions/template-cli.cjs')
const { cleanEngineFiles } = require('../scripts/layout/clean-engine-files.cjs')
const { findBash } = require('../skills/forma/adapters/claude/verify-profile.cjs')

const { VERSION, TEMPLATES, SCAFFOLD, parseArgs, HELP } = require('../scripts/installer/args.cjs')
const { createInstallState, gitBoundary, adoptStep, installCore, catalogLangs, langName, applyLanguage } = require('../scripts/installer/core.cjs')
const { listTemplates, readProjectTemplate, protectedTemplatePaths, installTemplateStep } = require('../scripts/installer/templates.cjs')
const { NO_BASH, installEngines, rebuildMirrors, board } = require('../scripts/installer/adapters.cjs')
const { installAntigravityPlugin, runPluginCommand } = require('../scripts/installer/plugins.cjs')
const { runWizard } = require('../scripts/installer/tui.cjs')
const { writeManifest, downgradeReason, versionLine, installedVersion, printDashboard, printVerify, printReport } = require('../scripts/installer/verify.cjs')

function install(root, choice, state) {
  const existingTemplate = readProjectTemplate(root)
  const protectedPaths = protectedTemplatePaths(root, existingTemplate)
  const core = installCore(root, protectedPaths, choice.lang, state)
  const report = []
  report.push(adoptStep(root, choice.adopt))
  report.push(`core: AGENTS.md, .forma/manual/, .forma/board/, .forma/skills/, .forma/dashboard/ synced; .forma/living/ \u2014 missing files added; board .devtool/features/ \u2014 ${core.boardState}; project/ \u2014 ${core.projectState}`)
  installEngines(root, choice, protectedPaths, report, state)
  const templateResult = installTemplateStep({ root, template: choice.template, existingTemplate }, core, report, state)
  report.push(...rebuildMirrors(root, templateResult && templateResult.runRoles.written.length
    ? `the template wrote ${templateResult.runRoles.written.length} run roles after the first rebuild`
    : null, state))

  if (choice.archiveForeign !== false) {
    const extensionPaths = new Set(extensions.sources(root).map((s) => path.resolve(root, s.dst)))
    const mirrors = [
      { target: '.zcode/agents', genScript: '.zcode/scripts/gen-roles.cjs' },
      { target: '.qoder/engine/agents', genScript: '.qoder/engine/scripts/gen-roles.cjs' },
      { target: '.dsh/agents', genScript: '.dsh/scripts/gen-roles.cjs' },
      { target: '.opencode/agents', genScript: '.opencode/scripts/gen-roles.cjs' },
    ]
    const writtenOrKept = new Set([...state.owned, ...state.keptFiles])
    const clean = cleanEngineFiles(root, { owned: writtenOrKept, extensionPaths, templatePaths: protectedPaths, mirrors })
    report.push(clean.report)
    if (clean.rollbackCmd) report.push(`  undo: ${clean.rollbackCmd}`)
    if (clean.deleted > 0 || clean.archived > 0) {
      report.push(...rebuildMirrors(root, 'stale engine files cleaned'))
    }
  }

  if (core.projectCreated) {
    const n = applyLanguage(root, choice.lang)
    const isBundled = choice.lang === 'en' || fs.existsSync(path.join(SCAFFOLD, choice.lang))
    report.push(isBundled
      ? (choice.lang === 'en' ? 'document language: English' : `document language: ${langName(choice.lang)} (bundled scaffold)`)
      : `document language: ${langName(choice.lang)} \u2014 translation awaits the agent: ${n} files (.forma/translation-pending.json; step in SKILL.md "Scaffold translation")${catalogLangs().includes(choice.lang) ? '' : `; no message catalog for "${choice.lang}": hook messages stay English (add core/i18n/messages/${choice.lang}.json)`}`)
  } else if (choice.lang !== 'en') {
    report.push('language: project/ already existed \u2014 not translated (language is chosen on first install only)')
  }

  if (i18n.projectMdPath(root)) registers.write(root)
  writeManifest(root, {
    engines: choice.engines,
    lang: choice.lang,
    template: choice.template === 'none' ? (existingTemplate || 'none') : choice.template,
    projectCreated: core.projectCreated,
    owned: state.owned,
  })
  return { report, boardLines: board(choice.boardMode) }
}

async function main() {
  const rawArgv = process.argv.slice(2)
  if (rawArgv[0] === 'lab') {
    process.exitCode = require('../skills/forma/core/scripts/lab-home.cjs').main(rawArgv.slice(1))
    return
  }
  if (rawArgv[0] === 'create-adapter') {
    process.exitCode = require('../scripts/create-adapter.cjs').main(rawArgv.slice(1))
    return
  }
  const o = parseArgs(rawArgv)
  if (o.cmd === 'template') {
    const idx = rawArgv.indexOf('template')
    const sub = rawArgv.slice(idx + 1)
    const code = templateCli.main(sub, { templatesDir: TEMPLATES })
    if (sub[0] === 'apply' && code === 0) {
      const { opts: tOpts } = parseLong(sub.slice(1), ['yes', 'json'])
      const targetRoot = path.resolve(tOpts.root || tOpts.dir || process.cwd())
      if (fs.existsSync(targetRoot)) {
        for (const l of rebuildMirrors(targetRoot, 'template apply')) console.log(l)
      }
    }
    process.exitCode = code
    return
  }
  if (o.help || o.cmd === 'help') { process.stdout.write(HELP); return }
  if (o.version || o.cmd === 'version') { console.log(VERSION); return }
  if (o.cmd === 'extensions') { process.exitCode = extensions.main([o.check ? 'check' : 'sync', '--dir', o.dir]); return }
  if (o.cmd === 'antigravity-plugin') {
    const hasDir = rawArgv.includes('--dir') || rawArgv.some((a) => a.startsWith('--dir='))
    const targetDir = hasDir ? o.dir : path.join(os.homedir(), '.gemini', 'config', 'plugins', 'forma-dashboard')
    process.exitCode = installAntigravityPlugin(targetDir).code
    return
  }
  if (o.cmd === 'plugin') {
    const idx = rawArgv.indexOf('plugin')
    const sub = rawArgv.slice(idx + 1)
    process.exitCode = runPluginCommand(sub, { root: o.dir }).code
    return
  }
  if (o.cmd === 'uninstall') { process.exitCode = require('../scripts/uninstall.cjs').run({ dir: o.dir, yes: !!o.yes }); return }
  if (o.cmd !== 'init') { console.error(`Unknown command: ${o.cmd}\n\n${HELP}`); process.exit(2) }

  const root = o.dir
  const older = downgradeReason(root)
  if (older && !o['allow-downgrade']) {
    console.error(`Refusing to install: ${older}.\nA plugin cache or an old checkout is not a source of the version. Use the newer installer, or pass --allow-downgrade to roll back on purpose.`)
    process.exit(3)
  }
  if (older) console.log(`! --allow-downgrade: ${older}`)
  if (!fs.existsSync(root)) fs.mkdirSync(root, { recursive: true })

  const templates = listTemplates()
  const installedBefore = fs.existsSync(path.join(root, 'AGENTS.md'))
  const versionBefore = installedVersion(root)

  console.log(`Forma ${VERSION} \u2192 ${root}${installedBefore ? ' (update)' : ''}`)
  console.log(`Git: ${gitBoundary(root)}`)

  const choice = await runWizard(o, root, templates)
  choice.archiveForeign = !o['no-archive-foreign']

  console.log('Installing\u2026')
  const state = createInstallState()
  const result = install(root, choice, state)
  state.progressDone()
  printReport(result, state.stats)
  const ok = printVerify(root)
  if (choice.engines.includes('claude') && !findBash()) console.error('\n! ' + NO_BASH)
  if (!ok) { console.error('\nInstall is broken \u2014 fix the items above and rerun (rerunning is safe).'); process.exit(1) }
  console.log('\n' + versionLine(versionBefore, VERSION))
  printDashboard(root, o)
  if (!installedBefore) console.log('\nNext: open the folder in VSCode (Antigravity) or an agent harness \u2014 Intent will lead the setup per project/config/SETUP.md, starting with the interview.')
}

if (require.main === module) {
  main().catch((e) => { console.error(e.message || e); process.exit(1) })
}

module.exports = { main, install }
