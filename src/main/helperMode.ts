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

const kind = helperKind(process.argv)
if (kind) {
  // The helper's timers keep the process alive; aborting module evaluation keeps the rest of main (profiles, windows) from running.
  process.on('uncaughtException', (e) => {
    if (!(e instanceof HelperStarted)) {
      process.stderr.write(String(e))
      process.exit(1)
    }
  })
  const src = kind === 'wipe' ? WIPE_HELPER_SCRIPT : WATCHDOG_SOURCE
  vm.runInThisContext(`(function (require, process) {${src}\n})`)(require, process)
  throw new HelperStarted('helper mode')
}
