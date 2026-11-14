// check: oneoff owner=codex-drum-clip-drag-d14d retire-after=never
// DAW-D14d in-app check: Alt-drag duplicates a drum MIDI clip; a vertical drag onto an incompatible lane is refused (clip stays).
// Synthetic pointer events (no OS mouse). Run via planning/hw.ps1 check after `npm run build`.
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
const drag = (dx, dy, alt) => app.ev(`
  const el = document.querySelector('[data-testid="arr-midi-clip"]')
  const r = el.getBoundingClientRect()
  const fire = (type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 7, altKey: ${alt}, clientX: x, clientY: y }))
  const y0 = r.top + r.height / 2
  fire('pointerdown', r.left + 10, y0)
  fire('pointermove', r.left + 10 + ${dx} / 2, y0 + ${dy} / 2)
  fire('pointermove', r.left + 10 + ${dx}, y0 + ${dy})
  fire('pointerup', r.left + 10 + ${dx}, y0 + ${dy})
  await new Promise((r) => setTimeout(r, 600))
  return [...document.querySelectorAll('[data-testid="arr-midi-clip"]')].map((c) => ({ tick: Number(c.getAttribute('data-start-tick')), top: Math.round(c.getBoundingClientRect().top) }))`)
try {
  await wait(1500)
  await click('[data-hub="new-music"]', 800)
  await click('[data-testid="nm-create"]', 2500)
  await click('[data-testid="lower-tab-drums"]', 700)
  await click('[data-testid="drum-add-track"]', 500)
  await click('[data-testid="drum-new-pattern"]', 500)
  await click('[data-testid="drum-add-row"]', 500)
  await click('[data-testid="drum-step"][data-index="0"]', 500)
  await click('[data-testid="drum-convert"]', 800)
  out.start = await app.ev(`return [...document.querySelectorAll('[data-testid="arr-midi-clip"]')].map((c) => ({ tick: Number(c.getAttribute('data-start-tick')), top: Math.round(c.getBoundingClientRect().top) }))`)
  out.afterAltDrag = await drag(160, 0, true)
  out.afterVerticalRefused = await drag(0, 90, false)
  await app.shot(path.join(shotsDir, 'codex-drum-clip-drag-d14d.png'))
  out.ok = out.start.length === 1 && out.afterAltDrag.length === 2 && out.afterVerticalRefused.length === 2
    && out.afterVerticalRefused.every((c, i) => c.top === out.afterAltDrag[i].top)
} catch (e) {
  out.error = String(e)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
