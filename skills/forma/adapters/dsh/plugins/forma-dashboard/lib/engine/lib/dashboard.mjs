// Dashboard raise: on the start of a main session the project dashboard is
// brought up once, by a detached child process that outlives the session.
//
// The chain belongs to the project: this module starts
// `.forma/dashboard/ensure-running.js`, that script spawns the `watch.js`
// supervisor, and the supervisor keeps `serve.js` alive. Detaching is what
// makes the chain survive - a child born attached dies together with the
// process that started it, so the raise is spawned detached and unreferenced.
//
// The raise is fail-quiet: the session start never waits for it, never asks
// and never fails because of it; a failed raise leaves one line in the state
// log and nothing reaches the human.

import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { nodeExecutable, safe } from './util.mjs'

const LOG_HEADER = '[forma-engine dashboard]'

/** True when the dashboard raise is switched on and has a script to run. */
export function dashboardEnabled(config) {
  return Boolean(
    config &&
      config.dashboard === true &&
      Array.isArray(config.dashboardArgs) &&
      config.dashboardArgs.length > 0,
  )
}

/** Append one failure line to the state log; never throws. */
export function noteDashboardFailure(root, config, reason) {
  safe(() => {
    const file = path.resolve(root, config.dashboardLogFile)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.appendFileSync(file, `${new Date().toISOString()} ${LOG_HEADER} ${reason}\n`)
  })
}

/**
 * Spawn the project raiser as a detached, unreferenced child process.
 *
 * @param {object} options
 * @param {string} options.root - project root, the child's working directory.
 * @param {object} options.config - normalized bundle configuration.
 * @param {Function} [options.spawnImpl] - spawn implementation (tests).
 * @returns {object|null} the child process, or null when nothing was started.
 */
export function startDashboard(options) {
  const { root, config, spawnImpl = spawn } = options || {}
  try {
    if (!root || !dashboardEnabled(config)) return null
    const script = path.resolve(root, config.dashboardArgs[0])
    if (!fs.existsSync(script)) return null
    const env = { ...process.env }
    if (process.versions && process.versions.electron) env.ELECTRON_RUN_AS_NODE = '1'
    const child = spawnImpl(nodeExecutable(), config.dashboardArgs.slice(), {
      cwd: root,
      env,
      detached: true,
      windowsHide: true,
      stdio: 'ignore',
    })
    if (!child) return null
    if (typeof child.on === 'function') {
      child.on('error', (error) => {
        noteDashboardFailure(root, config, `start failed: ${errorText(error)}`)
      })
      child.on('exit', (code, signal) => {
        if (code === 0) return
        const status = code === null || code === undefined ? 'none' : String(code)
        noteDashboardFailure(root, config, `start exited: code=${status} signal=${signal || 'none'}`)
      })
    }
    safe(() => child.unref())
    return child
  } catch (error) {
    noteDashboardFailure(root, config, `start threw: ${errorText(error)}`)
    return null
  }
}

/** Schedule the raise off the serial `agent/created` hook. */
export function scheduleDashboardStart(options) {
  safe(() => {
    setImmediate(() => {
      safe(() => startDashboard(options))
    })
  })
}

function errorText(error) {
  if (error && typeof error.message === 'string' && error.message) return error.message
  return 'unknown error'
}
