'use strict'
// Installer constants, engine registry loading, CLI argument parsing, help text,
// and release version comparison helpers.

const fs = require('node:fs')
const path = require('node:path')
const { parseLong } = require('../../skills/forma/core/dashboard/lib/cli.cjs')

const PKG = path.resolve(__dirname, '..', '..')
const PKG_META = require('../../package.json')
const VERSION = PKG_META.version
// Protocol line: version numbering was once reset (0.4.x -> 0.0.x), so semver alone cannot tell newer from older.
// The line is compared first (a missing one is line 1), semver only within one line.
const LINE = Number(PKG_META.line) || 1
const SKILL = path.join(PKG, 'skills', 'forma')
const CORE = path.join(SKILL, 'core')
const ADAPTERS = path.join(SKILL, 'adapters')
const TEMPLATES = path.join(PKG, 'templates')
const SCAFFOLD = path.join(TEMPLATES, '_scaffold')
const EXT_ID = 'LachyFS.kanban-markdown'
const EDITOR_CLIS = ['code', 'antigravity-ide', 'antigravity']

// The engine rows of the one registry (core/engines.json): every engine the installer can lay down,
// its label and its dormant flag come from the rows (producers.installer) - no hand list here.
const ENGINE_ROWS = (() => {
  try {
    const doc = JSON.parse(fs.readFileSync(path.join(CORE, 'engines.json'), 'utf8'))
    const rows = Array.isArray(doc.engines) ? doc.engines : []
    return rows.filter((row) => row && row.producers && row.producers.installer === true)
  } catch { return [] }
})()

// An engine dormant in this release (a row's flag) is shipped as files, but not offered in the menu and
// not installed; waking it = flipping the flag in core/engines.json.
const DORMANT = ENGINE_ROWS.filter((row) => row.dormant === true).map((row) => row.id)
const ACTIVE_ENGINES = ENGINE_ROWS.filter((row) => row.dormant !== true)
const ACTIVE_MENU = 'claude[' + ACTIVE_ENGINES.filter((e) => e.id !== 'claude').map((e) => e.id).join(',') + ']'
// Alphabetic order keeps the human phrase stable ("codex and qoder are dormant") whichever registry order the rows take.
const DORMANT_WORDS = DORMANT.slice().sort().join(' and ')

const BOOL_FLAGS = [
  'help', 'yes', 'version', 'dashboard', 'no-dashboard',
  'adopt', 'no-adopt', 'archive-foreign', 'no-archive-foreign',
  'check', 'allow-downgrade', 'all', 'dry', 'selftest',
]

function parseArgs(argv) {
  const { opts, rest } = parseLong(argv, BOOL_FLAGS)
  const o = { cmd: 'init', dir: process.cwd(), ...opts }
  if (rest[0]) o.cmd = rest[0]
  o.dir = path.resolve(o.dir)
  return o
}

const HELP = `forma ${VERSION} init \u2014 install/update the Forma protocol in the current folder

  npx formamind@latest init [flags]

  --engines  ${ACTIVE_MENU} engines (claude is always core; ${DORMANT_WORDS} are dormant: core/engines.json).
                                     On an update without the flag the recorded engines are reinstalled, not claude alone
  --all                              every component the project records, one run: the engines of its install manifest
                                     (no manifest yet \u2014 a first install: every active engine); --engines wins over --all
  --template <name|external>|none    built-in template (default/none, formastack) or custom external template
                                     (github:<owner>/<repo>[#ref][//subdir], git/https URL, or local path; default: none)
  --board    auto|skip               Kanban Markdown: find editor CLIs and install (default: auto)
  --lang     <code>                  project document language (default: en). Catalogs shipped: en, ru; any other code (fr, de, ...)
                                     works too: the agent translates the scaffold after install, hook messages stay English
  --dir      <path>                  project root (default: current folder)
  --compact  <n>|off                 Claude Code auto-compact window for this project, written only by this explicit
                                     flag \u2014 the installer asks nothing (project-setup offers it at setup). Your own value
                                     (env, ~/.claude, settings.local.json) is never changed
  --adopt / --no-adopt               first install only: move the folders and files already in the project root into
                                     project/source/; only the protocol's files, Git's and .env* stay in the
                                     root. Without either flag: asked in a terminal, skipped otherwise
  --archive-foreign / --no-archive-foreign
                                     after the install, files in the engine folders' managed subfolders that this
                                     pass did not write (a foreign framework's agents, hooks, scripts) move into
                                     project/source/engine-archive-<time>/; stale forma files (the previous manifest
                                     lists them, this release does not ship them) are removed; hook registrations in
                                     .claude/settings.json pointing at archived files are cleaned. A journal with a
                                     rollback command is written to .forma/living/migrations/ (default: on)
  --allow-downgrade                  install even if this installer is older than the installed version or than the .forma/protocol clone
  --yes                              no questions, defaults for anything missing
  --dashboard / --no-dashboard       start the dashboard at the end (default: start it when run in a terminal); print the link either way
  --version                          print the installer version and exit

  npx formamind@latest uninstall [--dir <path>] [--yes]
                                     remove the protocol from the project (engine folders, .forma, AGENTS.md, .env.example,
                                     installer lines in .gitignore). Dry run unless --yes. project/, .devtool/, .env, .mcp.json stay

  npx formamind@latest extensions [--check] [--dir <path>]
                                     copy project/extensions/<engine>/ into the engine folders (project wins on a name clash);
                                     --check only reports missing, stale and hand-edited copies

  npx formamind@latest template <list|check|pack|apply> [flags]
                                     list templates and current k:template status; check template readiness and privacy;
                                     pack an anonymized template package (template.json); apply a template to all active engines

  npx formamind@latest antigravity-plugin [--dir <path>]
                                     install or update the single global Antigravity FormaMind dashboard plugin into
                                     ~/.gemini/config/plugins/forma-dashboard (keeps existing config.json workspace;
                                     registers server.mjs in mcp_config.json without per-project duplicates)

  npx formamind@latest plugin <status|doctor|sync> [--dir <path>] [--antigravity-dir <path>] [--json]
                                     inspect, diagnose, or sync UI dashboard plugins across Antigravity, ZCode, and DSH
                                     (checks version, formaProtocolVersion, devLock, mcp_config.json, cordis.patch.yml)

  npx formamind@latest lab <create|teardown|status> [flags]
                                     create or tear down an isolated disposable polygon with .forma-lab-home marker
                                     and git/board scaffold for FORMA_LAB_GATE=1 isolated runs

  npx formamind@latest create-adapter <id> [--spec <path.json>] [--zone <dir>] [--label "<Name>"] [--hook-mode hooks|plugin] [--out <dir>] [--dry] [--selftest]
                                     scaffold a clean-zone engine adapter skeleton (forma-adapter.cjs, verify-profile.cjs,
                                     rules/<id>-8.md, hooks or plugin bridge, 68 canonical roles, test-<id>-adapter.cjs)
                                     and print all 7 protocol registration snippets

All four flags set (or --yes, or no terminal) \u2014 the menu is not shown.
`

function parseRelease(version, line) {
  const m = /^(\d+)\.(\d+)\.(\d+)(-.+)?$/.exec(String(version || '').trim())
  return {
    line: Number(line) || 1,
    nums: m ? [m[1], m[2], m[3]].map(Number) : [0, 0, 0],
    pre: m && m[4] ? 1 : 0,
    text: String(version || '?'),
  }
}

function compareRelease(a, b) {
  if (a.line !== b.line) return a.line < b.line ? -1 : 1
  for (let i = 0; i < 3; i++) if (a.nums[i] !== b.nums[i]) return a.nums[i] < b.nums[i] ? -1 : 1
  return a.pre === b.pre ? 0 : (a.pre ? -1 : 1)
}

module.exports = {
  PKG,
  VERSION,
  LINE,
  SKILL,
  CORE,
  ADAPTERS,
  TEMPLATES,
  SCAFFOLD,
  EXT_ID,
  EDITOR_CLIS,
  ENGINE_ROWS,
  DORMANT,
  ACTIVE_ENGINES,
  ACTIVE_MENU,
  DORMANT_WORDS,
  parseArgs,
  HELP,
  parseRelease,
  compareRelease,
}
