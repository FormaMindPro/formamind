// Self-test for the forma-engine bundle.
//
// Runs the plugin against a fake Cordis context and a temporary project
// sandbox. Never touches the real project: every ledger row and rule file is
// created inside `os.tmpdir()`.
//
// Usage: node selftest.mjs   (exit code 0 = all checks passed)

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { apply, inject as pluginInject, name as pluginName, Config } from './index.js'
import { DEFAULT_UNLOCK_PHRASE, normalizeConfig } from './lib/config.mjs'
import { callIdOf } from './lib/ledger.mjs'
import { findProjectRoot } from './lib/root.mjs'
import { parseHookOutput } from './lib/util.mjs'

const checks = []
const failures = []

function check(label, condition) {
  const ok = Boolean(condition)
  checks.push(label)
  if (!ok) failures.push(label)
  console.log(`${ok ? 'ok' : 'not ok'} - ${label}`)
}

function writeFile(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, text, 'utf8')
}

function makeSandbox() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-engine-selftest-'))
  fs.mkdirSync(path.join(root, '.forma', 'rules'), { recursive: true })
  writeFile(
    path.join(root, '.forma', 'rules', 'protected-paths.json'),
    JSON.stringify({
      protectedRoots: ['.dsh', '.forma'],
      protectedFiles: ['AGENTS.md', 'GOAL.md'],
      protectedPatterns: [],
    }),
  )
  writeFile(
    path.join(root, '.forma', 'i18n', 'cli.cjs'),
    "process.stdout.write(JSON.stringify({hookSpecificOutput:{hookEventName:'SessionStart',additionalContext:'GATE-STUB gate context'}}))\n",
  )
  writeFile(
    path.join(root, '.claude', 'hooks', 'check-repo-update.cjs'),
    "process.stdout.write('Forma 0.0.99 is available\\n')\n",
  )
  writeFile(path.join(root, '.forma', 'install-manifest.json'), '{"version":"0.0.98"}\n')
  writeFile(path.join(root, '.dsh', 'rules', 'dsh-8.md'), '# DSH rules\nalpha-rule-line\n')
  writeFile(path.join(root, 'project', 'config', 'RULES.md'), 'project-rule-beta\n')
  writeFile(
    path.join(root, '.dsh', 'agents', 'intent.md'),
    '---\nname: intent\nmodel: test\n---\nintent-role-body\n',
  )
  writeFile(
    path.join(root, '.dsh', 'agents', 'on-demand', 'intent-session-start.md'),
    'intent-start-body\n',
  )
  writeFile(path.join(root, '.dsh', 'agents', 'on-demand', 'big-start.md'), 'x'.repeat(4096) + '\n')
  fs.mkdirSync(path.join(root, 'nested', 'deep', 'deeper'), { recursive: true })
  return root
}

function makeFakeCtx() {
  const listeners = new Map()
  const guards = []
  const contexts = []
  const effects = []

  const ctx = {
    on(type, handler) {
      const list = listeners.get(type) || []
      list.push(handler)
      listeners.set(type, list)
      return () => {
        const current = listeners.get(type) || []
        const index = current.indexOf(handler)
        if (index >= 0) current.splice(index, 1)
      }
    },
    effect(factory) {
      const dispose = factory()
      effects.push(dispose)
      return () => {}
    },
    tools: {
      guard(fn) {
        guards.push(fn)
        return () => {
          const index = guards.indexOf(fn)
          if (index >= 0) guards.splice(index, 1)
        }
      },
    },
    systemPrompt: {
      context(definition) {
        contexts.push(definition)
        return () => {
          const index = contexts.indexOf(definition)
          if (index >= 0) contexts.splice(index, 1)
        }
      },
    },
    sessions: {},
    emit(type, ...args) {
      for (const handler of [...(listeners.get(type) || [])]) handler(...args)
    },
    dispose() {
      for (const dispose of effects) {
        try {
          if (typeof dispose === 'function') dispose()
        } catch {
          // ignore
        }
      }
    },
    guards,
    contexts,
  }
  return ctx
}

function makeAgent(ctx, cwd, options = {}) {
  const id = options.id || 'session-main'
  const agent = {
    id,
    session: {
      id,
      header: {
        version: 4,
        id,
        createdAt: Date.now(),
        cwd,
        origin: options.origin,
        delegationDepth: options.delegationDepth,
        parentSession: options.parentSession,
      },
    },
    ctx: {
      systemPrompt: ctx.systemPrompt,
      tools: ctx.tools,
    },
    injections: [],
    inject(message) {
      this.injections.push(message)
    },
  }
  return agent
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function readLedgerRows(root) {
  const file = path.join(root, '.dsh', '.ledger', 'calls.jsonl')
  if (!fs.existsSync(file)) return []
  return fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line))
}

const CONFIG = {
  unlockPhrase: 'unlock-sensorics',
  gateArgs: ['.forma/i18n/cli.cjs', 'gate', '--json'],
  backlogArgs: ['.forma/i18n/cli.cjs', 'backlog', '--json'],
  gateTimeoutMs: 5000,
  ramdisk: false,
  notice: true,
  noticeCore: '.claude/hooks/check-repo-update.cjs',
  noticeRunner: 'node',
}

async function main() {
  check('plugin name', pluginName === 'forma-engine')
  check('plugin inject list', Array.isArray(pluginInject) && pluginInject.includes('tools') && pluginInject.includes('systemPrompt') && pluginInject.includes('sessions'))
  check('Config standard schema', Boolean(Config['~standard']) && typeof Config['~standard'].validate === 'function')
  check('default unlock phrase escaped', normalizeConfig({}).unlockPhrase === DEFAULT_UNLOCK_PHRASE)
  check('default config flags', normalizeConfig({}).gates === true && normalizeConfig({}).guard === true)
  check(
    'default feature config',
    ['notice', 'ramdisk', 'cardCheck', 'graphs', 'extensionsSync', 'names', 'toolUsage', 'runBounds']
      .every((key) => normalizeConfig({})[key] === true) &&
      normalizeConfig({}).noticeMaxChars === 240 &&
      normalizeConfig({}).ramdiskTimeoutMs === 20000 &&
      normalizeConfig({}).graphsDebounceMs === 5000,
  )
  check(
    'default dashboard config',
    normalizeConfig({}).dashboard === true &&
      normalizeConfig({}).dashboardArgs.length === 1 &&
      normalizeConfig({}).dashboardArgs[0] === '.forma/dashboard/ensure-running.js' &&
      normalizeConfig({}).dashboardLogFile === '.dsh/.state/dashboard.log',
  )
  check(
    'hook output parser',
    parseHookOutput('{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"GATE-STUB gate context"}}') === 'GATE-STUB gate context',
  )
  check('hook output raw fallback', parseHookOutput('plain context text') === 'plain context text')
  const sampleId = callIdOf('a1b2c3d4-e5f6-7890-abcd-ef1234567890', 3, 0)
  check('call id shape', sampleId === 'dsh-a1b2c3d4-3-0')
  check('call id spend format', /^dsh-[a-z0-9]{8}-[0-9x]+-[0-9x]+$/.test(sampleId) && sampleId.length >= 10 && !/[ :]/.test(sampleId))

  const sandbox = makeSandbox()
  try {
    check('root detection from nested directory', findProjectRoot(path.join(sandbox, 'nested', 'deep', 'deeper')) === sandbox)
    check('root detection missing project', findProjectRoot(os.tmpdir()) !== sandbox)

    const ctx = makeFakeCtx()
    apply(ctx, CONFIG)

    const mainAgent = makeAgent(ctx, sandbox, { id: 'session-main' })
    ctx.emit('agent/created', { agent: mainAgent, source: 'startup' })

    check('guards registered', ctx.guards.length === 3)
    check('rules context registered', ctx.contexts.length === 1)
    const rulesDefinition = ctx.contexts[0]
    const rulesText = rulesDefinition && typeof rulesDefinition.text === 'function' ? rulesDefinition.text() : ''
    check('rules label dsh-8', rulesText.includes('Instructions from: .dsh/rules/dsh-8.md'))
    check('rules label project RULES', rulesText.includes('Instructions from: project/config/RULES.md'))
    check('rules body includes both files', rulesText.includes('alpha-rule-line') && rulesText.includes('project-rule-beta'))
    check('rules interpolation disabled', rulesDefinition && rulesDefinition.interpolate === false)

    await delay(700)
    const firstInjection = mainAgent.injections[0]
    const firstText = firstInjection && firstInjection.content && firstInjection.content[0] ? String(firstInjection.content[0].text || '') : ''
    check('start injection delivered once', mainAgent.injections.length === 1)
    check('start injection header', firstText.includes('[forma-engine session start]'))
    check('start injection intent role', firstText.includes('intent-role-body'))
    check('start injection strips frontmatter', !firstText.includes('name: intent'))
    check('start injection source kind', firstInjection && firstInjection.source && firstInjection.source.kind === 'forma-engine')
    check(
      'notice line before the start content',
      firstText.startsWith('[forma-engine session start]\n\nForma 0.0.99 is available') &&
        firstText.indexOf('Forma 0.0.99 is available') < firstText.indexOf('Instructions from:'),
    )

    ctx.emit('agent/created', { agent: mainAgent, source: 'startup' })
    await delay(150)
    check('start injection not duplicated', mainAgent.injections.length === 1)

    const budgetCtx = makeFakeCtx()
    apply(budgetCtx, {
      ...CONFIG,
      maxStartBytes: 512,
      intentFiles: ['.dsh/agents/on-demand/big-start.md'],
    })
    const budgetAgent = makeAgent(budgetCtx, sandbox, { id: 'session-budget' })
    budgetCtx.emit('agent/created', { agent: budgetAgent, source: 'startup' })
    await delay(700)
    const budgetInjection = budgetAgent.injections[0]
    const budgetText = budgetInjection && budgetInjection.content && budgetInjection.content[0]
      ? String(budgetInjection.content[0].text || '')
      : ''
    check(
      'notice line outside the start budget',
      budgetText.startsWith('[forma-engine session start]\n\nForma 0.0.99 is available') &&
        budgetText.includes('[... forma-engine: truncated]'),
    )
    budgetCtx.dispose()

    check(
      'dashboard raise is a no-op without a raiser',
      !fs.existsSync(path.join(sandbox, '.forma', 'dashboard', 'ensure-running.js')) &&
        !fs.existsSync(path.join(sandbox, '.dsh', '.state', 'dashboard.log')),
    )

    const subCtx = makeFakeCtx()
    const subAgent = makeAgent(subCtx, sandbox, {
      id: 'session-sub',
      origin: 'subagent',
      delegationDepth: 1,
      parentSession: 'session-main',
    })
    ctx.emit('agent/created', { agent: subAgent, source: 'startup' })
    await delay(150)
    check('subagent gets rules', subCtx.contexts.length === 1)
    check('subagent has no start injection', subAgent.injections.length === 0)

    const guard = ctx.guards[0]
    const session = { id: 'session-main', header: { cwd: sandbox } }
    const dangerous = { name: 'pwsh', arguments: { command: 'Remove-Item -Recurse .dsh' }, agent: mainAgent }
    const denial = guard(dangerous)
    check('guard blocks Remove-Item -Recurse .dsh', typeof denial === 'string' && denial.includes('Forma guard'))
    check('guard keeps blocking before unlock', typeof guard(dangerous) === 'string')

    const protectedWrite = {
      name: 'write',
      arguments: { file_path: path.join(sandbox, 'AGENTS.md'), content: 'x' },
      agent: mainAgent,
    }
    check('guard blocks protected file write', typeof guard(protectedWrite) === 'string')
    const projectWrite = {
      name: 'write',
      arguments: { file_path: path.join(sandbox, 'project', 'config', 'PROJECT.md'), content: 'x' },
      agent: mainAgent,
    }
    check('guard allows PROJECT.md write', guard(projectWrite) === undefined)
    const protocolRulesWrite = {
      name: 'write',
      arguments: { file_path: path.join(sandbox, '.dsh', 'rules', 'dsh-8.md'), content: 'x' },
      agent: mainAgent,
    }
    check('guard allows protocol rules write', guard(protocolRulesWrite) === undefined)
    const legitWrite = {
      name: 'write',
      arguments: { file_path: path.join(sandbox, '.dsh', 'agents', 'intent.md'), content: 'x' },
      agent: mainAgent,
    }
    check('guard allows role file write', guard(legitWrite) === undefined)
    const legitDelete = {
      name: 'pwsh',
      arguments: { command: 'Remove-Item .dsh/rules/old.md' },
      agent: mainAgent,
    }
    check('guard blocks own zone delete', typeof guard(legitDelete) === 'string')

    const gitClean = { name: 'bash', arguments: { command: 'git clean -xfd' }, agent: mainAgent }
    check('guard blocks git clean', typeof guard(gitClean) === 'string')

    ctx.emit('session/event', session, {
      type: 'user/message',
      seq: 1,
      time: Date.now(),
      data: {
        message: {
          id: 'm-1',
          role: 'user',
          content: [{ type: 'text', text: 'please unlock-sensorics now' }],
          source: { kind: 'user' },
        },
      },
    })
    check('unlock allows exactly one operation', guard(dangerous) === undefined)
    check('unlock is single use', typeof guard(dangerous) === 'string')

    ctx.emit('agent/disposed', { agent: mainAgent })

    const assistantEvent = (turn, step, usage, source) => ({
      type: 'assistant/message',
      seq: 10 + turn,
      time: Date.now(),
      data: {
        turn,
        step,
        message: {
          id: `a-${turn}-${step}`,
          role: 'assistant',
          content: [{ type: 'text', text: 'answer' }],
          source: source === undefined ? { kind: 'model', provider: 'prov-a', model: 'model-a' } : source,
        },
        usage,
      },
    })
    const usage = { inputTokens: 10, outputTokens: 5, cacheReadTokens: 3, cacheWriteTokens: 1 }
    ctx.emit('session/event', session, assistantEvent(1, 1, usage))
    check('ledger writes one row', readLedgerRows(sandbox).length === 1)
    const row = readLedgerRows(sandbox)[0]
    check('ledger row fields', row && row.session === 'session-main' && row.turn === 1 && row.step === 1 && row.provider === 'prov-a' && row.model === 'model-a' && row.usage.inputTokens === 10 && typeof row.time === 'string')
    check('ledger call id', row && row.id === 'dsh-sessionm-1-1')
    check('ledger call id spend shape', row && /^dsh-[a-z0-9]{8}-[0-9x]+-[0-9x]+$/.test(row.id) && row.id.length >= 10)
    ctx.emit('session/event', session, assistantEvent(1, 1, usage))
    check('ledger deduplicates turn/step', readLedgerRows(sandbox).length === 1)
    ctx.emit('session/event', session, assistantEvent(1, 2, undefined))
    check('ledger skips message without usage', readLedgerRows(sandbox).length === 1)
    ctx.emit('session/event', session, {
      type: 'request/context',
      seq: 20,
      time: Date.now(),
      data: { provider: 'prov-route', model: 'model-route' },
    })
    const noSource = assistantEvent(2, 1, { inputTokens: 4, outputTokens: 2 })
    delete noSource.data.message.source
    ctx.emit('session/event', session, noSource)
    const rows = readLedgerRows(sandbox)
    check('ledger route fallback', rows.length === 2 && rows[1].provider === 'prov-route' && rows[1].model === 'model-route')

    ctx.dispose()

    const emptySandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-engine-selftest-empty-'))
    try {
      fs.mkdirSync(path.join(emptySandbox, '.forma'), { recursive: true })
      const emptyCtx = makeFakeCtx()
      apply(emptyCtx, { rulesFiles: ['missing-rules.md'], intentFiles: [], ramdisk: false, notice: false })
      const emptyAgent = makeAgent(emptyCtx, emptySandbox, { id: 'session-empty' })
      emptyCtx.emit('agent/created', { agent: emptyAgent, source: 'startup' })
      const emptyDefinition = emptyCtx.contexts[0]
      const emptyText = emptyDefinition ? emptyDefinition.text() : 'oops'
      check('missing rules produce empty context', emptyText === '')
      check('no project files skip start injection', emptyAgent.injections.length === 0)
      emptyCtx.dispose()
    } finally {
      fs.rmSync(emptySandbox, { recursive: true, force: true })
    }
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true })
  }

  const failed = failures.length
  console.log(`selftest: ${checks.length - failed} passed, ${failed} failed`)
  process.exitCode = failed === 0 ? 0 : 1
}

main().catch((error) => {
  console.error(`selftest crashed: ${error && error.stack ? error.stack : error}`)
  process.exitCode = 1
})
