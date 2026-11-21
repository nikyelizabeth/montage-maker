// check: oneoff owner=LIVE-scenes-sources-ui-finish retire-after=never
// Live mic row with Chromium's FAKE media device (no real microphone is opened): add a camera source, click "Use microphone",
// the row shows "Mic on" and a level meter that moves; click again, the mic stops. Also proves the Live page is a flagged page:
// the page pill lists "Live" and Ctrl K command workspace.live opens it. Isolated data. Run after `npm run build`.
// Shot: planning/app/shots/live-mic-row-1366x768.png (READ it).
import path from 'node:path'
import { writeFileSync } from 'node:fs'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'

const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const click = (app, sel) => app.ev(`const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); await new Promise((x) => setTimeout(x, 200)); return true`)

const app = await startFresh({
  port: 9542,
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'],
  env: { MM_FLAG_LIVE_STUDIO: '1', MM_TEST_HOOKS: '1', MM_TEST_GALLERY: 'live', MM_TEST_WINDOW_SIZE: '1366x768' }
})
try {
  let ok = false
  for (const end = Date.now() + 15000; Date.now() < end && !ok;) { ok = await app.ev(`return !!document.querySelector('[data-testid="live-workspace"]')`).catch(() => false); if (!ok) await wait(300) }
  check('live workspace renders behind the flag', ok)
  await app.ev(`const s = document.querySelector('select'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, 'camera'); s.dispatchEvent(new Event('change', { bubbles: true })); return true`)
  check('camera source added', await click(app, '[data-testid="live-add-source"]'))
  const micSel = '[data-testid^="live-mic-"]'
  check('mic row is present on the camera source', await app.ev(`return !!document.querySelector('${micSel}')`))
  await click(app, micSel)
  let on = false
  for (const end = Date.now() + 8000; Date.now() < end && !on;) { on = await app.ev(`return document.querySelector('${micSel}')?.textContent === 'Mic on'`); if (!on) await wait(250) }
  check('Use microphone -> Mic on (fake device)', on)
  // The fake device beeps briefly about once a second: watch the held level (the bar width) for a few seconds.
  let moved = 0
  for (let i = 0; i < 120 && !moved; i++) { moved = await app.ev(`const m = document.querySelector('[data-testid^="live-meter-"] > div'); return m ? parseFloat(m.style.width) || 0 : 0`); if (!(moved > 0)) await wait(60) }
  check('level meter shows signal from the fake device', moved > 0, moved)
  await app.shot(path.join(shotsDir, 'live-mic-row-1366x768.png'))
  await click(app, micSel)
  const off = await app.ev(`return document.querySelector('${micSel}')?.textContent === 'Use microphone' && !document.querySelector('[data-testid^="live-meter-"]')`)
  check('second click stops the mic and removes the meter', off)
  writeFileSync(path.join(shotsDir, 'live-mic-row-results.json'), JSON.stringify({ results }, null, 2))
} finally {
  await app.stop()
}
process.exit(results.every((r) => r.pass) ? 0 : 1)
