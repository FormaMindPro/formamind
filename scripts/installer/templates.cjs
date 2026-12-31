'use strict'
// Project template discovery, manifest (forma-template@1) file resolution, and installation.

const fs = require('node:fs')
const path = require('node:path')
const { walk, projectFile } = require('../../skills/forma/core/dashboard/lib/fs.cjs')
const i18n = require('../../skills/forma/core/i18n/index.cjs')
const extensions = require('../../skills/forma/core/extensions/extensions.cjs')
const templateCli = require('../../skills/forma/core/extensions/template-cli.cjs')
const { TEMPLATES } = require('./args.cjs')

function listTemplates() {
  if (!fs.existsSync(TEMPLATES)) return []
  return fs.readdirSync(TEMPLATES, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('_') && !e.name.startsWith('.'))
    .map((e) => {
      const tDir = path.join(TEMPLATES, e.name)
      let title = ''
      const mf = path.join(tDir, 'template.json')
      if (fs.existsSync(mf)) {
        try { title = String(JSON.parse(fs.readFileSync(mf, 'utf8')).description || '') } catch { /* ignore */ }
      }
      if (!title) {
        const readme = path.join(tDir, 'README.md')
        if (fs.existsSync(readme)) {
          title = (fs.readFileSync(readme, 'utf8').split(/\r?\n/).find((l) => l.trim() && !l.startsWith('#')) || '').trim()
        }
      }
      return { name: e.name, title: title.slice(0, 110) }
    })
}

function readProjectTemplate(root) {
  const f = projectFile(root, 'PROJECT.md')
  if (!fs.existsSync(f)) return null
  const name = i18n.rowValue(i18n.reader(fs.readFileSync(f, 'utf8')).table('template'), 'name')
  const value = name && name.trim()
  return value && value !== '\u2014' && value !== '\u043d\u0435\u0442' && value !== 'none' ? value : null
}

function isManifestTemplate(name) {
  return fs.existsSync(path.join(TEMPLATES, name, 'template.json'))
}

function assertManifestTemplate(name, root = process.cwd()) {
  const extSpec = templateCli.parseExternalTemplateSpec(name, root)
  if (extSpec) {
    const fetched = templateCli.fetchExternalTemplate(extSpec)
    const mf = path.join(fetched.dir, 'template.json')
    if (!fs.existsSync(mf)) {
      fetched.cleanup()
      throw new Error(
        `external template "${name}" is missing template.json (schema forma-template@1 required)`
      )
    }
    return { tDir: fetched.dir, mf, source: fetched.source, cleanup: fetched.cleanup }
  }
  const tDir = path.join(TEMPLATES, name)
  if (!fs.existsSync(tDir)) {
    throw new Error(`template "${name}" not found at ${tDir}`)
  }
  const mf = path.join(tDir, 'template.json')
  if (!fs.existsSync(mf)) {
    throw new Error(
      `template "${name}" is missing template.json (schema forma-template@1 required); legacy plugin template layout is no longer supported`
    )
  }
  return { tDir, mf, source: null, cleanup: () => {} }
}

function templateFilesFromDir(tDir) {
  const out = []
  const add = (src, dst) => {
    for (const rel of walk(src, { symlinks: true })) out.push([path.join(src, rel), path.join(dst, rel)])
  }
  if (fs.existsSync(path.join(tDir, 'ROUTE.md'))) out.push([path.join(tDir, 'ROUTE.md'), path.join('project', 'config', 'ROUTE.md')])
  if (fs.existsSync(path.join(tDir, 'project'))) add(path.join(tDir, 'project'), 'project')
  if (fs.existsSync(path.join(tDir, 'goals'))) add(path.join(tDir, 'goals'), path.join('project', 'goals'))
  if (fs.existsSync(path.join(tDir, 'config'))) add(path.join(tDir, 'config'), path.join('project', 'config'))
  if (fs.existsSync(path.join(tDir, 'mcp.json'))) out.push([path.join(tDir, 'mcp.json'), path.join('project', 'config', 'template-mcp.json')])
  if (fs.existsSync(path.join(tDir, 'extensions'))) add(path.join(tDir, 'extensions'), path.join(extensions.ROOT_DIR, 'template'))
  return out
}

function templateFiles(name) {
  const { tDir, cleanup } = assertManifestTemplate(name)
  try {
    return templateFilesFromDir(tDir)
  } finally {
    cleanup()
  }
}

function protectedTemplatePaths(root, existingTemplate) {
  const protectedPaths = new Set()
  if (existingTemplate && isManifestTemplate(existingTemplate)) {
    for (const [, rel] of templateFiles(existingTemplate)) protectedPaths.add(path.resolve(root, rel))
  }
  return protectedPaths
}

function isRunRoleRel(rel) {
  const norm = rel.split(path.sep).join('/')
  return /(?:^|\/)agents\/run\/[^/]+\.md$/i.test(norm)
}

function installTemplate(root, name, projectCreated, state) {
  const { copyFile, writeExtFile, keptFiles } = state
  const { tDir, mf, source, cleanup } = assertManifestTemplate(name, root)
  try {
    const runRoles = { written: [], kept: [] }
    let written = 0
    let kept = 0
    const files = templateFilesFromDir(tDir)
    for (const [src, rel] of files) {
      const dst = path.join(root, rel)
      const inProject = rel.split(path.sep)[0] === 'project' && !rel.startsWith(path.join(extensions.ROOT_DIR) + path.sep)
      const isRunRole = isRunRoleRel(rel)
      if (!projectCreated && fs.existsSync(dst)) {
        keptFiles.add(dst)
        kept++
        if (isRunRole) runRoles.kept.push(path.basename(rel))
        continue
      }
      if (inProject) copyFile(src, dst)
      else writeExtFile(src, dst)
      written++
      if (isRunRole) runRoles.written.push(path.basename(rel))
    }
    extensions.sync(root)
    if (projectCreated) {
      let meta = {}
      try { meta = JSON.parse(fs.readFileSync(mf, 'utf8')) } catch { /* ignore */ }
      const tplName = meta.name || name
      const ver = meta.version || null
      const f = projectFile(root, 'PROJECT.md')
      let t = fs.readFileSync(f, 'utf8')
      t = i18n.setRow(t, 'name', `\`${tplName}\``)
      t = i18n.setRow(t, 'source', source ? `\`${source}\`` : (ver ? `\`${tplName}@${ver}\`` : `forma template, \`${tplName}\``))
      t = i18n.setRow(t, 'status', '`forming with the human`')
      fs.writeFileSync(f, t)
    }
    return { written, kept, runRoles }
  } finally {
    cleanup()
  }
}

function installTemplateStep({ root, template, existingTemplate }, core, report, state) {
  if (template === 'none') {
    report.push(`template: ${existingTemplate ? `kept the recorded \u00ab${existingTemplate}\u00bb (the core does not overwrite its files)` : 'none (project/config/PROJECT.md, "Project template" \u2014 can be changed any time)'}`)
    return null
  }
  if (existingTemplate && existingTemplate !== template) {
    report.push(`template: project/config/PROJECT.md already records \u00ab${existingTemplate}\u00bb \u2014 not installing \u00ab${template}\u00bb, project/ untouched`)
    return null
  }
  const t = installTemplate(root, template, core.projectCreated, state)
  let line = `template ${template}: written ${t.written}, left as is ${t.kept}${core.projectCreated ? '' : ' (project/ already existed \u2014 its template files are untouched)'}`
  if (t.runRoles.written.length) line += `; run roles written: ${t.runRoles.written.length}`
  if (t.runRoles.kept.length) line += `; run roles kept (an existing profile is not overwritten): ${t.runRoles.kept.join(', ')}`
  report.push(line)
  return t
}

module.exports = {
  listTemplates,
  readProjectTemplate,
  isManifestTemplate,
  templateFiles,
  protectedTemplatePaths,
  installTemplate,
  installTemplateStep,
}
