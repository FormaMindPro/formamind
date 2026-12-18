// Configuration defaults and normalization for the forma-engine bundle.
// The exported Config implements the Standard Schema contract so the DSH
// plugin loader can validate the profile patch configuration synchronously.

/** Universal Forma unlock phrase, escaped to keep this file ASCII. */
export const DEFAULT_UNLOCK_PHRASE = '\u041e\u0442\u043a\u043b\u044e\u0447\u0438 \u0441\u0435\u043d\u0441\u043e\u0440\u0438\u043a\u0443'

const IS_WINDOWS = process.platform === 'win32'

export const DEFAULTS = Object.freeze({
  rulesFiles: Object.freeze(['.dsh/rules/dsh-8.md', 'project/config/RULES.md']),
  gates: true,
  guard: true,
  intent: true,
  ledger: true,
  dashboard: true,
  dashboardArgs: Object.freeze(['.forma/dashboard/ensure-running.js']),
  dashboardLogFile: '.dsh/.state/dashboard.log',
  ledgerFile: '.dsh/.ledger/calls.jsonl',
  unlockPhrase: DEFAULT_UNLOCK_PHRASE,
  intentFiles: Object.freeze(['.dsh/agents/intent.md', '.dsh/agents/on-demand/intent-session-start.md']),
  gateArgs: Object.freeze(['.forma/i18n/cli.cjs', 'gate', '--json']),
  backlogArgs: Object.freeze(['.forma/i18n/cli.cjs', 'backlog', '--json']),
  gateTimeoutMs: 10000,
  maxRulesBytes: 32768,
  maxStartBytes: 40960,
  rulesOrder: 100,
  notice: true,
  noticeCore: '.claude/hooks/check-repo-update.sh',
  noticeManifest: '.forma/install-manifest.json',
  noticeStateFile: '.claude/hooks/.repo-check-state',
  noticeRunner: '',
  noticeShell: '',
  noticeTimeoutMs: 5000,
  noticeMaxChars: 240,
  ramdisk: true,
  ramdiskPath: IS_WINDOWS ? 'R:\\forma-tmp' : '/dev/shm/forma-tmp',
  ramdiskFallback: '',
  ramdiskSetupCommand: IS_WINDOWS ? 'powershell.exe' : '',
  ramdiskSetupArgs: Object.freeze(IS_WINDOWS
    ? ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', '.forma/skills/vdisk-setup/scripts/setup-ramdisk.ps1']
    : []),
  ramdiskTimeoutMs: 20000,
  cardCheck: true,
  cardCheckArgs: Object.freeze(['.forma/board/check-board.cjs']),
  cardCheckTimeoutMs: 20000,
  cardCheckMaxChars: 400,
  cardCheckLogFile: '.dsh/.state/card-check.log',
  graphs: true,
  graphsArgs: Object.freeze(['.claude/scripts/auto-graphs.cjs', 'touch']),
  graphsLogFile: '.dsh/.state/graphs.log',
  graphsDebounceMs: 5000,
  extensionsSync: true,
  names: true,
  toolUsage: true,
  runBounds: true,
})

function asObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function toStringList(value, fallback) {
  if (!Array.isArray(value)) return fallback.slice()
  const items = []
  for (const item of value) {
    if (typeof item === 'string' && item.trim()) items.push(item.trim())
  }
  return items
}

function toStringValue(value, fallback) {
  return typeof value === 'string' ? value : fallback
}

function toBoolean(value, fallback) {
  return typeof value === 'boolean' ? value : fallback
}

function toInteger(value, fallback, min, max) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, Math.floor(value)))
}

function toArgs(value, fallback) {
  if (typeof value === 'string' && value.trim()) return value.trim().split(/\s+/)
  if (Array.isArray(value)) {
    const items = value.filter((item) => typeof item === 'string' && item.length > 0)
    if (items.length) return items
  }
  return fallback.slice()
}

/**
 * Merge raw bundle configuration with defaults, dropping invalid values.
 * Never throws: a broken configuration must not stop the plugin from loading.
 *
 * @param {unknown} raw - configuration object from the profile patch.
 * @returns {object} normalized configuration.
 */
export function normalizeConfig(raw) {
  const source = asObject(raw)
  return {
    rulesFiles: toStringList(source.rulesFiles, DEFAULTS.rulesFiles),
    gates: toBoolean(source.gates, DEFAULTS.gates),
    guard: toBoolean(source.guard, DEFAULTS.guard),
    intent: toBoolean(source.intent, DEFAULTS.intent),
    ledger: toBoolean(source.ledger, DEFAULTS.ledger),
    dashboard: toBoolean(source.dashboard, DEFAULTS.dashboard),
    dashboardArgs: toArgs(source.dashboardArgs, DEFAULTS.dashboardArgs),
    dashboardLogFile: toStringValue(source.dashboardLogFile, DEFAULTS.dashboardLogFile) || DEFAULTS.dashboardLogFile,
    ledgerFile: toStringValue(source.ledgerFile, DEFAULTS.ledgerFile) || DEFAULTS.ledgerFile,
    unlockPhrase: toStringValue(source.unlockPhrase, DEFAULTS.unlockPhrase),
    intentFiles: toStringList(source.intentFiles, DEFAULTS.intentFiles),
    gateArgs: toArgs(source.gateArgs, DEFAULTS.gateArgs),
    backlogArgs: toArgs(source.backlogArgs, DEFAULTS.backlogArgs),
    gateTimeoutMs: toInteger(source.gateTimeoutMs, DEFAULTS.gateTimeoutMs, 1000, 60000),
    maxRulesBytes: toInteger(source.maxRulesBytes, DEFAULTS.maxRulesBytes, 1024, 262144),
    maxStartBytes: toInteger(source.maxStartBytes, DEFAULTS.maxStartBytes, 512, 262144),
    rulesOrder: toInteger(source.rulesOrder, DEFAULTS.rulesOrder, 0, 10000),
    notice: toBoolean(source.notice, DEFAULTS.notice),
    noticeCore: toStringValue(source.noticeCore, DEFAULTS.noticeCore) || DEFAULTS.noticeCore,
    noticeManifest: toStringValue(source.noticeManifest, DEFAULTS.noticeManifest) || DEFAULTS.noticeManifest,
    noticeStateFile: toStringValue(source.noticeStateFile, DEFAULTS.noticeStateFile) || DEFAULTS.noticeStateFile,
    noticeRunner: toStringValue(source.noticeRunner, DEFAULTS.noticeRunner),
    noticeShell: toStringValue(source.noticeShell, DEFAULTS.noticeShell),
    noticeTimeoutMs: toInteger(source.noticeTimeoutMs, DEFAULTS.noticeTimeoutMs, 200, 15000),
    noticeMaxChars: toInteger(source.noticeMaxChars, DEFAULTS.noticeMaxChars, 40, 1000),
    ramdisk: toBoolean(source.ramdisk, DEFAULTS.ramdisk),
    ramdiskPath: toStringValue(source.ramdiskPath, DEFAULTS.ramdiskPath) || DEFAULTS.ramdiskPath,
    ramdiskFallback: toStringValue(source.ramdiskFallback, DEFAULTS.ramdiskFallback),
    ramdiskSetupCommand: toStringValue(source.ramdiskSetupCommand, DEFAULTS.ramdiskSetupCommand),
    ramdiskSetupArgs: toArgs(source.ramdiskSetupArgs, DEFAULTS.ramdiskSetupArgs),
    ramdiskTimeoutMs: toInteger(source.ramdiskTimeoutMs, DEFAULTS.ramdiskTimeoutMs, 200, 120000),
    cardCheck: toBoolean(source.cardCheck, DEFAULTS.cardCheck),
    cardCheckArgs: toArgs(source.cardCheckArgs, DEFAULTS.cardCheckArgs),
    cardCheckTimeoutMs: toInteger(source.cardCheckTimeoutMs, DEFAULTS.cardCheckTimeoutMs, 1000, 120000),
    cardCheckMaxChars: toInteger(source.cardCheckMaxChars, DEFAULTS.cardCheckMaxChars, 40, 2000),
    cardCheckLogFile: source.cardCheckLogFile === null
      ? null
      : (toStringValue(source.cardCheckLogFile, DEFAULTS.cardCheckLogFile) || DEFAULTS.cardCheckLogFile),
    graphs: toBoolean(source.graphs, DEFAULTS.graphs),
    graphsArgs: toArgs(source.graphsArgs, DEFAULTS.graphsArgs),
    graphsLogFile: toStringValue(source.graphsLogFile, DEFAULTS.graphsLogFile) || DEFAULTS.graphsLogFile,
    graphsDebounceMs: toInteger(source.graphsDebounceMs, DEFAULTS.graphsDebounceMs, 0, 600000),
    extensionsSync: toBoolean(source.extensionsSync, DEFAULTS.extensionsSync),
    names: toBoolean(source.names, DEFAULTS.names),
    toolUsage: toBoolean(source.toolUsage, DEFAULTS.toolUsage),
    runBounds: toBoolean(source.runBounds, DEFAULTS.runBounds),
  }
}

/** Standard Schema config surface consumed by the DSH plugin loader. */
export const Config = Object.freeze({
  '~standard': Object.freeze({
    version: 1,
    vendor: 'formamindpro',
    validate(raw) {
      return { value: normalizeConfig(raw) }
    },
  }),
})
