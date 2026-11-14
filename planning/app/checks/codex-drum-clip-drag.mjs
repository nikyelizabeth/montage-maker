// check: oneoff owner=codex-drum-clip-drag retire-after=never
// DAW-D14c cp2 in-app check: a drum MIDI clip is dragged in the arrangement; reports the start tick before/after and the undo label.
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
  out.before = await app.ev(`return Number(document.querySelector('[data-testid="arr-midi-clip"]')?.getAttribute('data-start-tick'))`)
  out.after = await app.ev(`
    const el = document.querySelector('[data-testid="arr-midi-clip"]')
    const r = el.getBoundingClientRect()
    const fire = (type, x) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 7, clientX: x, clientY: r.top + r.height / 2 }))
    fire('pointerdown', r.left + 10)
    fire('pointermove', r.left + 60)
    fire('pointermove', r.left + 160)
    fire('pointerup', r.left + 160)
    await new Promise((r) => setTimeout(r, 600))
    return Number(document.querySelector('[data-testid="arr-midi-clip"]')?.getAttribute('data-start-tick'))`)
  await app.shot(path.join(shotsDir, 'codex-drum-clip-drag.png'))
  out.ok = Number.isFinite(out.before) && Number.isFinite(out.after) && out.after > out.before
} catch (e) {
  out.error = String(e)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
