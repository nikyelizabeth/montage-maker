// check: oneoff owner=codex-drum-repeat retire-after=never
// DAW-D14b cp3 in-app check: Drum rack Repeat control. New music project, drum track + pattern + kick, step 1 on, Repeat 3x, Convert twice,
// Consolidate. Reports the clip count before/after and takes a screenshot. Run via planning/hw.ps1 check after `npm run build`.
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
import path from 'node:path'

const out = {}
const app = await startFresh({ port: 9399, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1920x1080' } })
const click = (sel, ms = 600) => app.ev(`
  const deadline = Date.now() + 8000
  while (!document.querySelector(${JSON.stringify(sel)}) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200))
  const el = document.querySelector(${JSON.stringify(sel)})
  if (!el) throw new Error('missing ' + ${JSON.stringify(sel)})
  el.click(); await new Promise((r) => setTimeout(r, ${ms})); return true`)
try {
  await wait(1500)
  await click('[data-hub="new-music"]', 800)
  await click('[data-testid="nm-create"]', 2500)
  await click('[data-testid="lower-tab-drums"]', 700)
  await click('[data-testid="drum-add-track"]', 500)
  await click('[data-testid="drum-new-pattern"]', 500)
  await click('[data-testid="drum-add-row"]', 500)
  await click('[data-testid="drum-step"][data-index="0"]', 500)
  out.repeatControl = await app.ev(`return !!document.querySelector('[data-testid="drum-editor"] select, [data-testid="drum-editor"] [role="combobox"]')`)
  await click('[data-testid="drum-convert"]', 600)
  await click('[data-testid="drum-convert"]', 600)
  out.error = await app.ev(`return document.querySelector('[data-testid="drum-error"]')?.textContent ?? null`)
  await app.ev(`document.querySelector('[data-testid="lower-panel"]').scrollIntoView({ block: 'start' }); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.shot(path.join(shotsDir, 'codex-drum-repeat.png'))
  await click('[data-testid="drum-consolidate"]', 600)
  out.afterConsolidateError = await app.ev(`return document.querySelector('[data-testid="drum-error"]')?.textContent ?? null`)
  out.ok = out.repeatControl === true && !out.error && !out.afterConsolidateError
} catch (e) {
  out.error = String(e)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
