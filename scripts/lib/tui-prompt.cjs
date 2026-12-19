'use strict'
// Zero-dependency terminal UI prompt helpers for the Forma installer.
// Provides raw-mode CSI/SS3 keypress parsing, atomic anchor-based redraw with
// visible-width clipping, RU/QWERTY physical-layout mapping, inline validation
// without process.exit(2), and automatic plain-text fallback when not a TTY.

const CSI_RE = /^\x1b\[[0-9;?<>]*[ -/]*[@-~]/
const SS3_RE = /^\x1bO[A-Za-z0-9]/
const MOUSE_X10_RE = /^\x1b\[M[\s\S]{3}/
const ANSI_STRIP_RE = /\x1b(?:\[[0-9;?<>]*[ -/]*[@-~]|O[A-Za-z0-9]|\][^\x07\x1b]*(?:\x07|\x1b\\)|[@-Z\\-_])/g

// Physical key map: Russian YCUKEN -> English QWERTY (lowercase).
const RU_TO_EN = Object.freeze({
  '\u0439': 'q', '\u0446': 'w', '\u0443': 'e', '\u043a': 'r', '\u0435': 't',
  '\u043d': 'y', '\u0433': 'u', '\u0448': 'i', '\u0449': 'o', '\u0437': 'p',
  '\u0444': 'a', '\u044b': 's', '\u0432': 'd', '\u0430': 'f', '\u043f': 'g',
  '\u0440': 'h', '\u043e': 'j', '\u043b': 'k', '\u0434': 'l',
  '\u044f': 'z', '\u0447': 'x', '\u0441': 'c', '\u043c': 'v', '\u0438': 'b',
  '\u0442': 'n', '\u044c': 'm',
})

function mapRuCharToEn(ch) {
  if (!ch) return ''
  const lower = ch.toLowerCase()
  return RU_TO_EN[lower] || lower
}

function normalizeLayout(str) {
  let out = ''
  for (const ch of String(str || '')) out += mapRuCharToEn(ch)
  return out
}

function stripAnsi(str) {
  return String(str || '').replace(ANSI_STRIP_RE, '')
}

function isWideCodePoint(cp) {
  // Basic East Asian wide / emoji range check without external deps.
  return (
    (cp >= 0x1100 && cp <= 0x115f) ||
    (cp >= 0x2e80 && cp <= 0x303e) ||
    (cp >= 0x3041 && cp <= 0x33ff) ||
    (cp >= 0x3400 && cp <= 0x4dbf) ||
    (cp >= 0x4e00 && cp <= 0x9fff) ||
    (cp >= 0xac00 && cp <= 0xd7a3) ||
    (cp >= 0xf900 && cp <= 0xfaff) ||
    (cp >= 0xfe10 && cp <= 0xfe6f) ||
    (cp >= 0xff01 && cp <= 0xff60) ||
    (cp >= 0xffe0 && cp <= 0xffe6) ||
    (cp >= 0x1f300 && cp <= 0x1f64f) ||
    (cp >= 0x1f900 && cp <= 0x1f9ff)
  )
}

function visibleWidth(str) {
  const clean = stripAnsi(str)
  let width = 0
  for (const ch of clean) {
    const cp = ch.codePointAt(0)
    if (cp === 0x200d || (cp >= 0x0300 && cp <= 0x036f)) continue
    width += isWideCodePoint(cp) ? 2 : 1
  }
  return width
}

// Clip a single line (preserving ANSI SGR sequences) so its visible width
// never exceeds maxWidth, preventing unintended terminal wrapping and drift.
function clipLine(str, maxWidth) {
  const limit = Math.max(10, Number(maxWidth) || 78)
  const input = String(str || '').replace(/[\r\n]+/g, ' ')
  if (visibleWidth(input) <= limit) return input
  let out = ''
  let width = 0
  let i = 0
  let hasAnsi = false
  const ell = limit > 3 ? '...' : ''
  const target = limit - ell.length
  while (i < input.length) {
    if (input[i] === '\x1b') {
      const rest = input.slice(i)
      const m = rest.match(/^\x1b(?:\[[0-9;?<>]*[ -/]*[@-~]|O[A-Za-z0-9]|\][^\x07\x1b]*(?:\x07|\x1b\\)|[@-Z\\-_])/)
      if (m) {
        out += m[0]
        hasAnsi = true
        i += m[0].length
        continue
      }
    }
    const cp = input.codePointAt(i)
    const ch = String.fromCodePoint(cp)
    const w = (cp === 0x200d || (cp >= 0x0300 && cp <= 0x036f)) ? 0 : (isWideCodePoint(cp) ? 2 : 1)
    if (width + w > target) break
    out += ch
    width += w
    i += ch.length
  }
  return out + ell + (hasAnsi ? '\x1b[0m' : '')
}

function maxCols(stdout) {
  const cols = stdout && Number(stdout.columns)
  return Math.max(40, (cols && Number.isFinite(cols) ? cols : 80) - 2)
}

function isInteractiveTTY(stdin = process.stdin, stdout = process.stdout) {
  return Boolean(
    stdin && stdout &&
    stdin.isTTY === true &&
    stdout.isTTY === true &&
    typeof stdin.setRawMode === 'function'
  )
}

// Parse a raw terminal chunk into structured key events.
// Unknown CSI/SS3/function/mouse sequences are returned with name: 'unknown'
// and sequence: true so callers silently swallow them without printing bytes.
function parseKeypress(input) {
  const s = Buffer.isBuffer(input) ? input.toString('utf8') : String(input || '')
  const keys = []
  let i = 0
  while (i < s.length) {
    const ch = s[i]
    if (ch === '\x1b') {
      const rest = s.slice(i)
      const x10 = rest.match(MOUSE_X10_RE)
      if (x10) {
        keys.push({ name: 'unknown', raw: x10[0], sequence: true })
        i += x10[0].length
        continue
      }
      const csi = rest.match(CSI_RE)
      if (csi) {
        const seq = csi[0]
        let name = 'unknown'
        if (seq === '\x1b[A' || /^\x1b\[1;\d+A$/.test(seq)) name = 'up'
        else if (seq === '\x1b[B' || /^\x1b\[1;\d+B$/.test(seq)) name = 'down'
        else if (seq === '\x1b[C' || /^\x1b\[1;\d+C$/.test(seq)) name = 'right'
        else if (seq === '\x1b[D' || /^\x1b\[1;\d+D$/.test(seq)) name = 'left'
        else if (seq === '\x1b[H' || seq === '\x1b[1~' || seq === '\x1b[7~') name = 'home'
        else if (seq === '\x1b[F' || seq === '\x1b[4~' || seq === '\x1b[8~') name = 'end'
        else if (seq === '\x1b[3~') name = 'delete'
        else if (seq === '\x1b[5~') name = 'pageup'
        else if (seq === '\x1b[6~') name = 'pagedown'
        else if (seq === '\x1b[2~') name = 'insert'
        else if (seq === '\x1b[Z') name = 'shift-tab'
        keys.push({ name, raw: seq, sequence: true })
        i += seq.length
        continue
      }
      const ss3 = rest.match(SS3_RE)
      if (ss3) {
        const seq = ss3[0]
        let name = 'unknown'
        if (seq === '\x1bOA') name = 'up'
        else if (seq === '\x1bOB') name = 'down'
        else if (seq === '\x1bOC') name = 'right'
        else if (seq === '\x1bOD') name = 'left'
        else if (seq === '\x1bOH') name = 'home'
        else if (seq === '\x1bOF') name = 'end'
        keys.push({ name, raw: seq, sequence: true })
        i += seq.length
        continue
      }
      // Incomplete escape sequence at end of chunk or lone Esc key.
      if (rest.length === 1) {
        keys.push({ name: 'escape', raw: '\x1b', sequence: true })
        i += 1
        continue
      }
      // Alt+key or unknown 2-byte escape sequence: swallow safely.
      const nextCode = rest.charCodeAt(1)
      if (nextCode === 0x5b || nextCode === 0x4f) {
        // Truncated CSI/SS3 tail: swallow rest of chunk.
        keys.push({ name: 'unknown', raw: rest, sequence: true })
        i += rest.length
        continue
      }
      keys.push({ name: 'unknown', raw: rest.slice(0, 2), sequence: true })
      i += 2
      continue
    }

    if (ch === '\x03') { keys.push({ name: 'ctrl-c', raw: ch, ctrl: true }); i += 1; continue }
    if (ch === '\x04') { keys.push({ name: 'ctrl-d', raw: ch, ctrl: true }); i += 1; continue }
    if (ch === '\x01') { keys.push({ name: 'ctrl-a', raw: ch, ctrl: true }); i += 1; continue }
    if (ch === '\r' || ch === '\n') {
      keys.push({ name: 'enter', raw: ch })
      // Swallow CRLF as a single enter event.
      if (ch === '\r' && s[i + 1] === '\n') i += 2
      else i += 1
      continue
    }
    if (ch === '\t') { keys.push({ name: 'tab', raw: ch }); i += 1; continue }
    if (ch === ' ') { keys.push({ name: 'space', raw: ch, ch: ' ', mapped: ' ' }); i += 1; continue }
    if (ch === '\x7f' || ch === '\x08') { keys.push({ name: 'backspace', raw: ch }); i += 1; continue }

    const cp = s.codePointAt(i)
    const full = String.fromCodePoint(cp)
    if (cp < 0x20 || cp === 0x7f) {
      keys.push({ name: 'unknown', raw: full, ctrl: true })
    } else {
      const lower = full.toLowerCase()
      const mapped = mapRuCharToEn(full)
      keys.push({ name: 'char', raw: full, ch: full, lower, mapped })
    }
    i += full.length
  }
  return keys
}

// Atomic anchor-based block redraw. Every line is clipped to maxCols(stdout)
// so no line ever wraps and cursor offset never drifts.
function renderBlock(stdout, lines, prevLineCount = 0) {
  const limit = maxCols(stdout)
  const clipped = lines.map((line) => clipLine(line, limit))
  let buf = ''
  if (prevLineCount > 0) {
    buf += `\x1b[${prevLineCount}A\r`
  }
  for (let i = 0; i < clipped.length; i++) {
    buf += `\x1b[2K${clipped[i]}\n`
  }
  if (prevLineCount > clipped.length) {
    buf += '\x1b[J'
  }
  if (stdout && typeof stdout.write === 'function') stdout.write(buf)
  return clipped.length
}

function parseConfirmInput(raw, defaultValue = true) {
  const trimmed = String(raw || '').trim().toLowerCase()
  if (!trimmed) return defaultValue
  // Explicit semantic Russian words first.
  if (trimmed === '\u043d\u0435\u0442') return false // "net"
  if (trimmed === '\u0434\u0430' || trimmed === '\u0434') return true // "da" / "d"
  // Physical layout mapping: in YCUKEN, physical Y emits '\u043d' and physical N emits '\u0442'.
  const norm = normalizeLayout(trimmed)
  if (norm === 'y' || norm === 'yes') return true
  if (norm === 'n' || norm === 'no') return false
  return null
}

function formatProgress(label, count) {
  return `\r  ${label}: ${count}\x1b[K`
}

function formatProgressDone(label, count) {
  return `\r  ${label}: ${count} \u2014 done\x1b[K\n`
}

function createLineReader(stdin = process.stdin, stdout = process.stdout) {
  const readline = require('node:readline')
  const rl = readline.createInterface({ input: stdin, output: stdout, terminal: false })
  const lines = []
  let waiter = null
  rl.on('line', (l) => {
    if (waiter) { const w = waiter; waiter = null; w(l) }
    else lines.push(l)
  })
  rl.on('close', () => {
    if (waiter) { const w = waiter; waiter = null; w('') }
  })
  const ask = (q) => new Promise((res) => {
    if (stdout && typeof stdout.write === 'function') stdout.write(q)
    if (lines.length) {
      const l = lines.shift()
      if (stdout && typeof stdout.write === 'function') stdout.write(l + '\n')
      res(l)
    } else {
      waiter = res
    }
  })
  ask.close = () => rl.close()
  return ask
}

// Run a raw-mode interactive session with guaranteed cleanup on exit/signal/error.
function runRawSession({ stdin = process.stdin, stdout = process.stdout, render, onKey, onCancel }) {
  return new Promise((resolve, reject) => {
    let rendered = 0
    let done = false
    let escTimer = null
    const wasRaw = Boolean(stdin.isRaw)

    const paint = () => {
      if (done) return
      try {
        const lines = render()
        rendered = renderBlock(stdout, lines, rendered)
      } catch (err) {
        finish(reject, err)
      }
    }

    const cleanup = () => {
      if (escTimer) { clearTimeout(escTimer); escTimer = null }
      if (stdin && typeof stdin.removeListener === 'function') stdin.removeListener('data', onData)
      if (stdout && typeof stdout.removeListener === 'function') stdout.removeListener('resize', onResize)
      process.removeListener('SIGINT', onSigint)
      process.removeListener('SIGTERM', onSigterm)
      try {
        if (stdin && typeof stdin.setRawMode === 'function') stdin.setRawMode(wasRaw)
      } catch { /* ignore */ }
      try {
        if (stdin && typeof stdin.pause === 'function') stdin.pause()
      } catch { /* ignore */ }
      if (stdout && typeof stdout.write === 'function') stdout.write('\x1b[?25h')
    }

    const finish = (cb, arg) => {
      if (done) return
      done = true
      cleanup()
      cb(arg)
    }

    const handleCancel = (code) => {
      finish(() => {
        if (typeof onCancel === 'function') {
          onCancel(code)
          resolve({ value: null, back: false, cancelled: true, exitCode: code })
        } else {
          if (stdout && typeof stdout.write === 'function') stdout.write('\nCancelled.\n')
          process.exit(code)
        }
      })
    }

    const onSigint = () => handleCancel(130)
    const onSigterm = () => handleCancel(143)
    const onResize = () => paint()

    const dispatchKey = (key) => {
      if (done) return
      if (key.name === 'ctrl-c') {
        handleCancel(130)
        return
      }
      const action = onKey(key)
      if (action && action.done) {
        // Final paint without changing hint unexpectedly if caller updated state.
        if (action.finalLines) {
          rendered = renderBlock(stdout, action.finalLines, rendered)
        } else {
          paint()
        }
        finish(resolve, action.result)
        return
      }
      paint()
    }

    const onData = (chunk) => {
      if (done) return
      if (escTimer) { clearTimeout(escTimer); escTimer = null }
      const raw = Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk || '')
      if (raw === '\x1b') {
        // Wait briefly in case a CSI/SS3 sequence arrives split across chunks.
        escTimer = setTimeout(() => {
          escTimer = null
          dispatchKey({ name: 'escape', raw: '\x1b', sequence: true })
        }, 35)
        if (typeof escTimer.unref === 'function') escTimer.unref()
        return
      }
      const keys = parseKeypress(raw)
      for (const k of keys) {
        if (done) break
        dispatchKey(k)
      }
    }

    try {
      if (stdout && typeof stdout.write === 'function') stdout.write('\x1b[?25l')
      if (stdin && typeof stdin.setRawMode === 'function') stdin.setRawMode(true)
      if (stdin && typeof stdin.resume === 'function') stdin.resume()
      if (stdin && typeof stdin.on === 'function') stdin.on('data', onData)
      if (stdout && typeof stdout.on === 'function') stdout.on('resize', onResize)
      process.on('SIGINT', onSigint)
      process.on('SIGTERM', onSigterm)
      paint()
    } catch (err) {
      finish(reject, err)
    }
  })
}

async function multiSelect({
  title,
  items = [],
  initialSelected = [],
  footer,
  allowBack = false,
  stdin = process.stdin,
  stdout = process.stdout,
  onCancel,
}) {
  if (!isInteractiveTTY(stdin, stdout)) {
    throw new Error('multiSelect requires an interactive TTY')
  }
  const selected = new Set(initialSelected)
  for (const it of items) {
    if (it.locked) selected.add(it.id)
  }
  let cursor = 0
  let status = ''

  const toggleItem = (idx) => {
    const it = items[idx]
    if (!it) {
      status = `! No item #${idx + 1} (available: 1-${items.length})`
      return
    }
    if (it.locked) {
      status = `! ${it.label} is locked (core engine, always installed)`
      return
    }
    if (it.disabled) {
      status = `! ${it.label} is unavailable`
      return
    }
    if (selected.has(it.id)) {
      selected.delete(it.id)
      status = ''
    } else {
      selected.add(it.id)
      status = ''
    }
  }

  const hintFooter = footer || (
    allowBack
      ? '  Up/Down move | Space/1-9 toggle | A all | Enter next | Esc back | Ctrl+C exit'
      : '  Up/Down move | Space/1-9 toggle | A all | Enter confirm | Ctrl+C exit'
  )

  return runRawSession({
    stdin,
    stdout,
    onCancel,
    render: () => {
      const lines = [title]
      for (let i = 0; i < items.length; i++) {
        const it = items[i]
        const active = i === cursor ? '>' : ' '
        const mark = selected.has(it.id) ? '[\u2713]' : '[ ]'
        const tags = []
        if (it.locked) tags.push('core \u2014 locked')
        else if (it.installed) tags.push('installed')
        if (it.detail) tags.push(it.detail)
        const suffix = tags.length ? `  (${tags.join(', ')})` : ''
        lines.push(`  ${active} ${mark} ${i + 1}. ${it.label}${suffix}`)
      }
      if (status) lines.push(`  ${status}`)
      lines.push(hintFooter)
      return lines
    },
    onKey: (key) => {
      if (key.name === 'up' || key.mapped === 'k') {
        cursor = (cursor - 1 + items.length) % Math.max(1, items.length)
        status = ''
        return
      }
      if (key.name === 'down' || key.mapped === 'j') {
        cursor = (cursor + 1) % Math.max(1, items.length)
        status = ''
        return
      }
      if (key.name === 'space') {
        toggleItem(cursor)
        return
      }
      if (key.name === 'char' && /^[1-9]$/.test(key.ch)) {
        const idx = Number(key.ch) - 1
        toggleItem(idx)
        if (idx >= 0 && idx < items.length) cursor = idx
        return
      }
      if (key.name === 'char' && key.mapped === 'a') {
        const toggleable = items.filter((it) => !it.locked && !it.disabled)
        const allOn = toggleable.every((it) => selected.has(it.id))
        for (const it of toggleable) {
          if (allOn) selected.delete(it.id)
          else selected.add(it.id)
        }
        status = allOn ? '  Optional engines cleared (core kept)' : '  All active engines selected'
        return
      }
      if (key.name === 'enter') {
        const ordered = items.filter((it) => selected.has(it.id)).map((it) => it.id)
        const summary = items.filter((it) => selected.has(it.id)).map((it) => it.label).join(', ')
        return {
          done: true,
          finalLines: [title, `  Selected: ${summary}`],
          result: { value: ordered, back: false },
        }
      }
      if (allowBack && (key.name === 'escape' || key.mapped === 'b')) {
        return {
          done: true,
          finalLines: [title, '  <- back'],
          result: { value: null, back: true },
        }
      }
      // Swallow unknown/CSI/invalid keys safely with a soft status hint.
      status = '! Unknown key \u2014 use Up/Down, Space/1-9, A, Enter' + (allowBack ? ', Esc' : '') + ', Ctrl+C'
    },
  })
}

async function singleSelect({
  title,
  items = [],
  initialIndex = 0,
  footer,
  allowBack = false,
  allowCustom = false,
  validateCustom,
  customPrompt = 'Code: ',
  stdin = process.stdin,
  stdout = process.stdout,
  onCancel,
}) {
  if (!isInteractiveTTY(stdin, stdout)) {
    throw new Error('singleSelect requires an interactive TTY')
  }
  let cursor = Math.min(Math.max(0, initialIndex), Math.max(0, items.length - 1))
  let typing = false
  let customBuf = ''
  let status = ''

  const hintFooter = footer || (
    allowBack
      ? '  Up/Down move | 0-9 pick | Enter next | Esc back | Ctrl+C exit'
      : '  Up/Down move | 0-9 pick | Enter confirm | Ctrl+C exit'
  )

  return runRawSession({
    stdin,
    stdout,
    onCancel,
    render: () => {
      const lines = [title]
      for (let i = 0; i < items.length; i++) {
        const it = items[i]
        const active = !typing && i === cursor ? '>' : ' '
        const keyLabel = it.key !== undefined ? it.key : String(i + 1)
        const suffix = it.detail ? ` \u2014 ${it.detail}` : ''
        lines.push(`  ${active} ${keyLabel}. ${it.label}${suffix}`)
      }
      if (allowCustom) {
        const active = typing ? '>' : ' '
        lines.push(`  ${active} ${customPrompt}${customBuf}${typing ? '_' : ''}`)
      }
      if (status) lines.push(`  ${status}`)
      lines.push(typing ? '  Type code (layout-safe) | Backspace erase | Enter confirm | Esc cancel' : hintFooter)
      return lines
    },
    onKey: (key) => {
      if (typing) {
        if (key.name === 'escape') {
          typing = false
          customBuf = ''
          status = ''
          return
        }
        if (key.name === 'backspace') {
          customBuf = customBuf.slice(0, -1)
          status = ''
          return
        }
        if (key.name === 'enter') {
          const normalized = normalizeLayout(customBuf.trim())
          if (!normalized) {
            typing = false
            customBuf = ''
            status = ''
            return
          }
          if (typeof validateCustom === 'function') {
            const err = validateCustom(normalized)
            if (err) {
              status = `! ${err}`
              return
            }
          }
          return {
            done: true,
            finalLines: [title, `  Selected: ${normalized}`],
            result: { value: normalized, back: false, custom: true },
          }
        }
        if (key.name === 'char' && /^[a-zA-Z\u0400-\u04ff-]$/.test(key.ch)) {
          customBuf += key.ch
          status = ''
          return
        }
        status = '! Use letters for the code, Backspace to erase, Enter to confirm, Esc to cancel'
        return
      }

      if (key.name === 'up' || key.mapped === 'k') {
        cursor = (cursor - 1 + items.length) % Math.max(1, items.length)
        status = ''
        return
      }
      if (key.name === 'down' || key.mapped === 'j') {
        cursor = (cursor + 1) % Math.max(1, items.length)
        status = ''
        return
      }
      if (key.name === 'char' && /^[0-9]$/.test(key.ch)) {
        const byKey = items.findIndex((it) => String(it.key) === key.ch)
        const idx = byKey >= 0 ? byKey : (Number(key.ch) - 1)
        if (idx >= 0 && idx < items.length) {
          cursor = idx
          status = ''
          return
        }
        status = `! No option ${key.ch}`
        return
      }
      if (allowCustom && key.name === 'char' && /^[a-zA-Z\u0400-\u04ff]$/.test(key.ch)) {
        // 'b'/'\u0438' goes back when allowBack is enabled and buffer is empty.
        if (allowBack && key.mapped === 'b') {
          return {
            done: true,
            finalLines: [title, '  <- back'],
            result: { value: null, back: true },
          }
        }
        typing = true
        customBuf = key.ch
        status = ''
        return
      }
      if (key.name === 'enter') {
        const it = items[cursor]
        if (!it) {
          status = '! Nothing selected'
          return
        }
        return {
          done: true,
          finalLines: [title, `  Selected: ${it.label}`],
          result: { value: it.id, back: false },
        }
      }
      if (allowBack && (key.name === 'escape' || key.mapped === 'b')) {
        return {
          done: true,
          finalLines: [title, '  <- back'],
          result: { value: null, back: true },
        }
      }
      status = '! Unknown key \u2014 use Up/Down, 0-9, Enter' + (allowBack ? ', Esc' : '') + ', Ctrl+C'
    },
  })
}

async function confirm({
  title,
  defaultValue = true,
  yesLabel = 'Yes',
  noLabel = 'No',
  footer,
  allowBack = false,
  stdin = process.stdin,
  stdout = process.stdout,
  onCancel,
}) {
  if (!isInteractiveTTY(stdin, stdout)) {
    throw new Error('confirm requires an interactive TTY')
  }
  let value = Boolean(defaultValue)
  let status = ''
  const tag = defaultValue ? '[Y/n]' : '[y/N]'
  const hintFooter = footer || (
    allowBack
      ? '  Y/N or Left/Right toggle | Enter next | Esc back | Ctrl+C exit'
      : '  Y/N or Left/Right toggle | Enter confirm | Ctrl+C exit'
  )

  return runRawSession({
    stdin,
    stdout,
    onCancel,
    render: () => {
      const yText = value ? `[${yesLabel}]` : ` ${yesLabel} `
      const nText = !value ? `[${noLabel}]` : ` ${noLabel} `
      const lines = [`${title} ${tag}  ${yText} / ${nText}`]
      if (status) lines.push(`  ${status}`)
      lines.push(hintFooter)
      return lines
    },
    onKey: (key) => {
      if (key.name === 'left' || key.name === 'right' || key.name === 'up' || key.name === 'down' || key.name === 'space' || key.name === 'tab') {
        value = !value
        status = ''
        return
      }
      if (key.name === 'char') {
        const parsed = parseConfirmInput(key.ch, null)
        if (parsed === true) { value = true; status = ''; return }
        if (parsed === false) { value = false; status = ''; return }
        if (allowBack && key.mapped === 'b') {
          return {
            done: true,
            finalLines: [`${title}  <- back`],
            result: { value: null, back: true },
          }
        }
      }
      if (key.name === 'enter') {
        return {
          done: true,
          finalLines: [`${title}  ${value ? yesLabel : noLabel}`],
          result: { value, back: false },
        }
      }
      if (allowBack && key.name === 'escape') {
        return {
          done: true,
          finalLines: [`${title}  <- back`],
          result: { value: null, back: true },
        }
      }
      status = '! Unknown key \u2014 press Y/N, Left/Right, Enter' + (allowBack ? ', Esc' : '') + ', Ctrl+C'
    },
  })
}

module.exports = {
  RU_TO_EN,
  mapRuCharToEn,
  normalizeLayout,
  stripAnsi,
  visibleWidth,
  clipLine,
  maxCols,
  isInteractiveTTY,
  parseKeypress,
  renderBlock,
  parseConfirmInput,
  formatProgress,
  formatProgressDone,
  createLineReader,
  multiSelect,
  singleSelect,
  confirm,
}
