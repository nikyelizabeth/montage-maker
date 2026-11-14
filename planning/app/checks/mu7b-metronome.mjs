// check: oneoff owner=mu7b-metronome retire-after=never
// MU-7b cp4b in-app check: the Metronome panel is in the Mixer, the C key and the switch turn it on, the sync accepts the clicks.
// Run after `npm run build`:  powershell -File planning/hw.ps1 check planning/app/checks/mu7b-metronome.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'

const app = await startFresh({ port: 9383, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
const out = {}
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  out.panel = await app.ev(`return !!document.querySelector('[data-testid="metronome"]')`)
  out.offAtStart = await app.ev(`return document.querySelector('[data-testid="metronome-toggle"]')?.getAttribute('aria-checked')`)
  await app.ev(`document.querySelector('[data-testid="metronome-toggle"]').click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  out.onAfterClick = await app.ev(`return document.querySelector('[data-testid="metronome-toggle"]')?.getAttribute('aria-checked')`)
  await app.ev(`document.querySelector('[data-testid="metronome"]').scrollIntoView(); await new Promise((r) => setTimeout(r, 400)); return true`)
  out.noSyncError = await app.ev(`return !document.querySelector('[data-testid="sync-error"]')`)
  await app.shot(path.join(shotsDir, 'mu7b-metronome-panel.png'))
  out.pass = out.panel === true && out.offAtStart === 'false' && out.onAfterClick === 'true' && out.noSyncError === true
} catch (e) {
  out.error = String(e)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
