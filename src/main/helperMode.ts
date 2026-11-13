/**
 * Helper mode: the app's own executable started as a small headless helper (guest-data wipe, llama watchdog).
 *
 * Why: the release build turns the Electron RunAsNode fuse off (a planted ELECTRON_RUN_AS_NODE could otherwise turn the signed exe
 * into a general Node interpreter), so helpers run as `exe --mm-helper=<kind>` (see helperSpawn.ts) instead of `exe -e script`.
 *
 * Thread/process: main process only, at module-evaluation time. This module must be the FIRST import of main/index.ts so that no
 * profile, crash-marker or window code runs in helper mode.
 */
import vm from 'node:vm'
import { WIPE_HELPER_SCRIPT } from './guest'
import { WATCHDOG_SOURCE } from './ai/llamaServer'
import { helperKind } from './helperSpawn'

class HelperStarted extends Error {}

/**
 * cookie-probe (packaged-build security check, `npm run sec:cookie`): headless, no window. Env: MM_PROBE_DIR (isolated userData, must be
 * under the OS temp dir), MM_PROBE_MODE 'set'|'get', MM_PROBE_VALUE, MM_PROBE_OUT (result JSON path). 'set' stores a persistent cookie in a
 * throw-away partition and flushes it to disk; 'get' reads it back after a restart. Never touches real profiles.
 */
function runCookieProbe(): void {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { app, session } = require('electron') as typeof import('electron')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fs = require('node:fs') as typeof import('node:fs')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const path = require('node:path') as typeof import('node:path')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const os = require('node:os') as typeof import('node:os')
  const dir = path.resolve(process.env.MM_PROBE_DIR || '')
  const out = process.env.MM_PROBE_OUT || ''
  const tmp = path.resolve(os.tmpdir()).toLowerCase()
  if (!process.env.MM_PROBE_DIR || !out || !dir.toLowerCase().startsWith(tmp + path.sep)) {
    process.stderr.write('cookie-probe: MM_PROBE_DIR must be under the temp dir')
    process.exit(2)
  }
  app.setPath('userData', dir)
  void app.whenReady().then(async () => {
    const mode = process.env.MM_PROBE_MODE
    const value = process.env.MM_PROBE_VALUE || ''
    const ses = session.fromPartition('persist:mm-cookie-probe')
    const url = 'https://probe.invalid/'
    let result: Record<string, unknown>
    try {
      if (mode === 'set') {
        await ses.cookies.set({ url, name: 'mmprobe', value, expirationDate: Math.floor(Date.now() / 1000) + 3600 })
        await ses.cookies.flushStore()
        result = { ok: true, mode }
      } else {
        const found = await ses.cookies.get({ url, name: 'mmprobe' })
        result = { ok: true, mode, value: found[0]?.value ?? null }
      }
    } catch (e) {
      result = { ok: false, mode, error: String(e) }
    }
    fs.writeFileSync(out, JSON.stringify(result))
    app.exit(0)
  })
}

const kind = helperKind(process.argv)
if (kind) {
  // The helper's timers keep the process alive; aborting module evaluation keeps the rest of main (profiles, windows) from running.
  process.on('uncaughtException', (e) => {
    if (!(e instanceof HelperStarted)) {
      process.stderr.write(String(e))
      process.exit(1)
    }
  })
  if (kind === 'cookie-probe') {
    runCookieProbe()
  } else {
    const src = kind === 'wipe' ? WIPE_HELPER_SCRIPT : WATCHDOG_SOURCE
    vm.runInThisContext(`(function (require, process) {${src}\n})`)(require, process)
  }
  throw new HelperStarted('helper mode')
}
