'use strict'
// Unit tests for scripts/lib/tui-prompt.cjs and scripts/installer/adapters.cjs (mergeGeminiHooks).
const test = require('node:test')
const assert = require('node:assert/strict')
const EventEmitter = require('node:events')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const tui = require('../scripts/lib/tui-prompt.cjs')
const { mergeGeminiHooks } = require('../scripts/installer/adapters.cjs')

function makeMockTTY(columns = 80) {
  const stdin = new EventEmitter()
  stdin.isTTY = true
  stdin.isRaw = false
  stdin.rawHistory = []
  stdin.paused = false
  stdin.setRawMode = (flag) => { stdin.isRaw = Boolean(flag); stdin.rawHistory.push(Boolean(flag)) }
  stdin.resume = () => { stdin.paused = false }
  stdin.pause = () => { stdin.paused = true }

  const writes = []
  const stdout = new EventEmitter()
  stdout.isTTY = true
  stdout.columns = columns
  stdout.write = (chunk) => { writes.push(String(chunk)); return true }

  const send = (str) => stdin.emit('data', Buffer.from(str, 'utf8'))
  const sendDelayed = (str, ms = 10) => new Promise((r) => setTimeout(() => { send(str); r() }, ms))
  const fullOutput = () => writes.join('')
  return { stdin, stdout, writes, send, sendDelayed, fullOutput }
}

test('parseKeypress handles arrows, SS3, nav keys, control keys, and swallows unknown CSI/mouse/F-keys', () => {
  assert.deepEqual(tui.parseKeypress('\x1b[A').map((k) => k.name), ['up'])
  assert.deepEqual(tui.parseKeypress('\x1b[B').map((k) => k.name), ['down'])
  assert.deepEqual(tui.parseKeypress('\x1b[C').map((k) => k.name), ['right'])
  assert.deepEqual(tui.parseKeypress('\x1b[D').map((k) => k.name), ['left'])
  assert.deepEqual(tui.parseKeypress('\x1bOA\x1bOB\x1bOC\x1bOD').map((k) => k.name), ['up', 'down', 'right', 'left'])
  assert.deepEqual(tui.parseKeypress('\x1b[1;5A\x1b[1;2B').map((k) => k.name), ['up', 'down'])
  assert.deepEqual(tui.parseKeypress('\x1b[H\x1b[F\x1b[3~\x1b[5~\x1b[6~\x1b[2~\x1b[Z').map((k) => k.name),
    ['home', 'end', 'delete', 'pageup', 'pagedown', 'insert', 'shift-tab'])
  assert.deepEqual(tui.parseKeypress('\x1b[15~').map((k) => [k.name, k.sequence]), [['unknown', true]])
  assert.deepEqual(tui.parseKeypress('\x1b[<35;10;20M').map((k) => [k.name, k.sequence]), [['unknown', true]])
  assert.deepEqual(tui.parseKeypress('\x1b[Mabc').map((k) => [k.name, k.sequence]), [['unknown', true]])
  assert.deepEqual(tui.parseKeypress('\x1b[').map((k) => [k.name, k.sequence]), [['unknown', true]])
  assert.deepEqual(tui.parseKeypress('\x1bx').map((k) => [k.name, k.sequence]), [['unknown', true]])
  assert.deepEqual(tui.parseKeypress('\x1b').map((k) => k.name), ['escape'])
  assert.deepEqual(tui.parseKeypress('\x03\r\n \x7f\t').map((k) => k.name), ['ctrl-c', 'enter', 'space', 'backspace', 'tab'])

  // Russian YCUKEN physical mapping.
  const ruKeys = tui.parseKeypress('\u043e\u043b\u0444\u0438\u043d\u0442')
  assert.deepEqual(ruKeys.map((k) => k.mapped), ['j', 'k', 'a', 'b', 'y', 'n'])
})

test('normalizeLayout and parseConfirmInput handle RU YCUKEN safely (physical Y never means No)', () => {
  assert.equal(tui.normalizeLayout('\u043a\u0433'), 'ru')
  assert.equal(tui.normalizeLayout('\u0443\u0442'), 'en')
  assert.equal(tui.normalizeLayout('\u0410\u041a'), 'fr')

  assert.equal(tui.parseConfirmInput('', true), true)
  assert.equal(tui.parseConfirmInput('', false), false)
  assert.equal(tui.parseConfirmInput('y', false), true)
  assert.equal(tui.parseConfirmInput('yes', false), true)
  // Physical Y key in RU layout emits '\u043d' -> MUST be true, NOT false!
  assert.equal(tui.parseConfirmInput('\u043d', false), true)
  // Semantic Russian words.
  assert.equal(tui.parseConfirmInput('\u0434', false), true)
  assert.equal(tui.parseConfirmInput('\u0434\u0430', false), true)
  assert.equal(tui.parseConfirmInput('\u043d\u0435\u0442', true), false)
  // Physical N key in RU layout emits '\u0442' -> false.
  assert.equal(tui.parseConfirmInput('\u0442', true), false)
  assert.equal(tui.parseConfirmInput('n', true), false)
  assert.equal(tui.parseConfirmInput('no', true), false)
  assert.equal(tui.parseConfirmInput('xyz', true), null)
})

test('clipLine and renderBlock clip every line to terminal width and redraw atomically', () => {
  const colored = '\x1b[32m' + 'A'.repeat(120) + '\x1b[0m'
  const clipped = tui.clipLine(colored, 50)
  assert.ok(tui.visibleWidth(clipped) <= 50, `expected <= 50, got ${tui.visibleWidth(clipped)}`)
  assert.ok(clipped.endsWith('\x1b[0m'))

  const { stdout, writes } = makeMockTTY(60)
  const longLine = 'X'.repeat(120)
  const n1 = tui.renderBlock(stdout, ['Title', longLine, 'Footer'], 0)
  assert.equal(n1, 3)
  assert.equal(writes.length, 1, 'first render is a single atomic write')
  const renderedLines = writes[0].split('\n').filter(Boolean)
  for (const l of renderedLines) {
    assert.ok(tui.visibleWidth(l) <= 58, `clipped line exceeded cols-2: ${tui.visibleWidth(l)}`)
  }

  const n2 = tui.renderBlock(stdout, ['Title', 'Done'], n1)
  assert.equal(n2, 2)
  assert.match(writes[1], /^\x1b\[3A\r/)
  assert.match(writes[1], /\x1b\[J$/)
})

test('formatProgress and formatProgressDone include ANSI \\x1b[K clear-to-EOL', () => {
  assert.equal(tui.formatProgress('installing files', 15), '\r  installing files: 15\x1b[K')
  assert.equal(tui.formatProgressDone('installing files', 42), '\r  installing files: 42 \u2014 done\x1b[K\n')
})

test('isInteractiveTTY returns false for non-TTY streams', async () => {
  assert.equal(tui.isInteractiveTTY({}, {}), false)
  assert.equal(tui.isInteractiveTTY({ isTTY: true }, { isTTY: true }), false)
  await assert.rejects(() => tui.multiSelect({ title: 'x', items: [], stdin: {}, stdout: {} }), /interactive TTY/)
  await assert.rejects(() => tui.singleSelect({ title: 'x', items: [], stdin: {}, stdout: {} }), /interactive TTY/)
  await assert.rejects(() => tui.confirm({ title: 'x', stdin: {}, stdout: {} }), /interactive TTY/)
})

test('multiSelect: locked core, installed marker, RU j/k/a, digits, unknown CSI, resize, cleanup', async () => {
  const tty = makeMockTTY(80)
  const p = tui.multiSelect({
    title: '[1/4] Engines:',
    items: [
      { id: 'claude', label: 'Claude Code', locked: true },
      { id: 'gemini', label: 'Gemini (Antigravity)', installed: true },
      { id: 'zcode', label: 'ZCode' },
      { id: 'dsh', label: 'DeepSeek Harness' },
    ],
    initialSelected: ['claude', 'gemini'],
    allowBack: true,
    stdin: tty.stdin,
    stdout: tty.stdout,
    onCancel: () => {},
  })

  // Locked item cannot be unchecked by Space.
  tty.send(' ')
  assert.match(tty.fullOutput(), /locked/)
  // Unknown CSI (F5) and mouse sequences are swallowed with soft hint, no garbage printed.
  tty.send('\x1b[15~\x1b[<35;10;20M')
  assert.doesNotMatch(tty.fullOutput(), /\[15~|\[<35/)
  assert.match(tty.fullOutput(), /Unknown key/)
  // Move down via RU '\u043e' (j) twice -> index 2 (zcode), toggle with Space.
  tty.send('\u043e\u043e ')
  // Toggle item 4 via digit '4'.
  tty.send('4')
  // Out-of-range digit '9' gives soft hint.
  tty.send('9')
  assert.match(tty.fullOutput(), /No item #9/)
  // Trigger resize to narrower terminal width.
  tty.stdout.columns = 44
  tty.stdout.emit('resize')
  // Confirm with Enter.
  tty.send('\r')

  const res = await p
  assert.deepEqual(res, { value: ['claude', 'gemini', 'zcode', 'dsh'], back: false })
  assert.equal(tty.stdin.isRaw, false, 'raw mode restored on exit')
  assert.ok(tty.fullOutput().endsWith('\x1b[?25h'), 'cursor shown on exit')
  assert.match(tty.fullOutput(), /installed/)
  assert.match(tty.fullOutput(), /Space\/1-9 toggle/)
})

test('multiSelect: select-all toggle via RU a, Esc/b back, and Ctrl+C cleanup', async () => {
  const tty1 = makeMockTTY(80)
  const p1 = tui.multiSelect({
    title: 'Engines',
    items: [
      { id: 'claude', label: 'Claude', locked: true },
      { id: 'gemini', label: 'Gemini' },
      { id: 'zcode', label: 'ZCode' },
    ],
    initialSelected: ['claude'],
    allowBack: true,
    stdin: tty1.stdin,
    stdout: tty1.stdout,
    onCancel: () => {},
  })
  tty1.send('\u0444\r') // RU 'f' -> physical 'a' (select all)
  assert.deepEqual((await p1).value, ['claude', 'gemini', 'zcode'])

  const tty2 = makeMockTTY(80)
  const p2 = tui.multiSelect({
    title: 'Engines',
    items: [{ id: 'claude', label: 'Claude', locked: true }],
    allowBack: true,
    stdin: tty2.stdin,
    stdout: tty2.stdout,
    onCancel: () => {},
  })
  tty2.send('\u0438') // RU 'i' -> physical 'b' (back)
  assert.deepEqual(await p2, { value: null, back: true })

  let cancelCode = null
  const tty3 = makeMockTTY(80)
  const p3 = tui.multiSelect({
    title: 'Engines',
    items: [{ id: 'claude', label: 'Claude', locked: true }],
    stdin: tty3.stdin,
    stdout: tty3.stdout,
    onCancel: (code) => { cancelCode = code },
  })
  tty3.send('\x03')
  const r3 = await p3
  assert.equal(cancelCode, 130)
  assert.equal(r3.cancelled, true)
  assert.equal(tty3.stdin.isRaw, false)
  assert.ok(tty3.fullOutput().endsWith('\x1b[?25h'))
})

test('singleSelect: custom code with RU layout, inline validation without exit, and Esc back', async () => {
  const tty = makeMockTTY(80)
  const p = tui.singleSelect({
    title: '[4/4] Language:',
    items: [
      { id: 'en', key: '1', label: 'English (en)' },
      { id: 'ru', key: '2', label: 'Russian (ru)' },
    ],
    allowBack: true,
    allowCustom: true,
    validateCustom: (code) => (/^[a-z]{2,3}$/.test(code) ? null : 'Invalid language code'),
    stdin: tty.stdin,
    stdout: tty.stdout,
    onCancel: () => {},
  })
  // Type invalid single char 'z', press Enter -> inline validation error (does NOT exit).
  tty.send('z\r')
  assert.match(tty.fullOutput(), /Invalid language code/)
  // Erase 'z' with Backspace, type RU '\u0430\u043a' (physical 'fr'), press Enter.
  tty.send('\x7f\u0430\u043a\r')
  const res = await p
  assert.deepEqual(res, { value: 'fr', back: false, custom: true })
  assert.equal(tty.stdin.isRaw, false)
})

test('confirm: physical Y in RU keeps Yes, physical N flips to No, unknown key shows hint', async () => {
  const tty = makeMockTTY(80)
  const p = tui.confirm({
    title: '[3/4] Install board?',
    defaultValue: false,
    allowBack: true,
    stdin: tty.stdin,
    stdout: tty.stdout,
    onCancel: () => {},
  })
  tty.send('\x1b[18~') // unknown F7
  assert.match(tty.fullOutput(), /Unknown key/)
  tty.send('\u043d') // physical Y in RU -> Yes (true)
  tty.send('\r')
  assert.deepEqual(await p, { value: true, back: false })

  const tty2 = makeMockTTY(80)
  const p2 = tui.confirm({
    title: '[3/4] Install board?',
    defaultValue: true,
    allowBack: true,
    stdin: tty2.stdin,
    stdout: tty2.stdout,
    onCancel: () => {},
  })
  tty2.send('\u0442\r') // physical N in RU -> No (false)
  assert.deepEqual(await p2, { value: false, back: false })
})

test('mergeGeminiHooks updates managed forma-* keys, removes stale forma-* keys, and preserves custom hooks', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-hooks-merge-'))
  try {
    const src = path.join(root, 'src-hooks.json')
    const dstDir = path.join(root, '.agents')
    const dst = path.join(dstDir, 'hooks.json')
    fs.mkdirSync(dstDir, { recursive: true })

    // Initial copy.
    const initialSrc = {
      'forma-guard-delete': { enabled: true, PreToolUse: [{ matcher: 'run_command', hooks: [{ type: 'command', command: 'node hooks/old.cjs' }] }] },
      'forma-obsolete-hook': { enabled: true, PreInvocation: [] },
    }
    fs.writeFileSync(src, JSON.stringify(initialSrc, null, 2) + '\n')
    const r1 = mergeGeminiHooks(root, src)
    assert.equal(r1.changed, true)
    assert.ok(fs.existsSync(dst))

    // Add a user custom hook in dst.
    const userDst = JSON.parse(fs.readFileSync(dst, 'utf8'))
    userDst['my-custom-hook'] = { enabled: true, PostInvocation: [{ type: 'command', command: 'echo hi' }] }
    fs.writeFileSync(dst, JSON.stringify(userDst, null, 2) + '\n')

    // Update src: migrate forma-guard-delete, remove forma-obsolete-hook, add forma-start-gate.
    const nextSrc = {
      'forma-guard-delete': { enabled: true, PreToolUse: [{ matcher: 'run_command', hooks: [{ type: 'command', command: 'node hooks/forma-hook.cjs PreToolUse' }] }] },
      'forma-start-gate': { enabled: true, PreInvocation: [{ type: 'command', command: 'node hooks/forma-hook.cjs PreInvocation' }] },
    }
    fs.writeFileSync(src, JSON.stringify(nextSrc, null, 2) + '\n')
    const r2 = mergeGeminiHooks(root, src)
    assert.equal(r2.changed, true)
    assert.deepEqual(r2.added, ['forma-start-gate'])
    assert.deepEqual(r2.updated, ['forma-guard-delete'])
    assert.deepEqual(r2.removed, ['forma-obsolete-hook'])
    assert.deepEqual(r2.kept, ['my-custom-hook'])

    const merged = JSON.parse(fs.readFileSync(dst, 'utf8'))
    assert.equal(merged['forma-guard-delete'].PreToolUse[0].hooks[0].command, 'node hooks/forma-hook.cjs PreToolUse')
    assert.equal(merged['forma-obsolete-hook'], undefined)
    assert.ok(merged['forma-start-gate'])
    assert.deepEqual(merged['my-custom-hook'], userDst['my-custom-hook'])

    // Idempotent second run.
    const r3 = mergeGeminiHooks(root, src)
    assert.equal(r3.changed, false)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
