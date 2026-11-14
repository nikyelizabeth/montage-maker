// check: smoke owner=test-window-desktop retire-after=never
// TEST-windows-background-and-desktop2: the default test window mode (desktop) moves the editor to another virtual desktop
// without activating it, and CDP screenshots of the cloaked window are not blank.
// Run: node planning/app/checks/test-window-desktop.mjs   (MM_TEST_WINDOW_MODE unset = desktop; MM_TEST_DESKTOP=<n> optional)
import { existsSync, readFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const focusLog = path.join(tmpdir(), `mm-focus-desktop-${Date.now()}.log`)
const mode = process.env.MM_TEST_WINDOW_MODE ?? '(unset = desktop)'
const app = await startFresh({ port: 9431, env: { MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_DPR: '1', MM_TEST_FOCUS_LOG: focusLog } })
const out = { mode, focusLog }
try {
  await wait(1500)
  const file = await app.shot(path.join(shotsDir, 'test-window-desktop-1366x768.png'))
  out.shot = file
  out.shotBytes = statSync(file).size
  out.page = await app.ev(`return { visibility: document.visibilityState, hidden: document.hidden, w: innerWidth, h: innerHeight, text: (document.body.innerText || '').trim().length }`)
  const log = existsSync(focusLog) ? readFileSync(focusLog, 'utf8').trim().split('\n').map((l) => l.split('\t')[1]) : []
  out.focus = log.reduce((m, k) => ((m[k] = (m[k] ?? 0) + 1), m), {})
  out.steal = log.filter((k) => k.startsWith('steal')).length
  out.moved = log.filter((k) => k.startsWith('desktop:moved')).length
  // A blank 1366x768 PNG is a few KB; the app's first screen is far larger.
  out.pass = out.shotBytes > 30000 && out.page.text > 0 && out.steal === 0 && (out.moved > 0 || log.includes('desktop:fallback-background'))
} catch (e) {
  out.error = String(e?.stack ?? e)
  out.pass = false
} finally {
  await app.stop().catch(() => {})
}
console.log(JSON.stringify(out, null, 2))
if (!out.pass) process.exitCode = 1
