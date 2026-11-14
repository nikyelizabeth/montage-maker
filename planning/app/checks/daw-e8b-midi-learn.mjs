// check: oneoff owner=daw-e8b-midi-learn retire-after=never
// DAW-E8b in-app check: Mixer > Controller mapping... opens the learn dialog (no MIDI hardware: empty/no-input state).
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/daw-e8b-midi-learn.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'

const app = await startFresh({ port: 9383, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768' } })
const out = {}
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  await app.ev(`const b = document.querySelector('[data-testid="mixer-midi-map"]'); const d = b && b.closest('details'); if (d) d.open = true; await new Promise((r) => setTimeout(r, 300)); return !!d`)
  out.button = await app.ev(`const b = document.querySelector('[data-testid="mixer-midi-map"]'); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  out.dialog = await app.ev(`const d = document.querySelector('[role="dialog"]'); return d ? d.textContent.slice(0, 300) : null`)
  out.geom = await app.ev(`const d = document.querySelector('[role="dialog"]'); if (!d) return null; const r = d.getBoundingClientRect(); const cs = getComputedStyle(d); const p = d.parentElement; const pc = getComputedStyle(p); return { x: r.x, y: r.y, w: r.width, h: r.height, vis: cs.visibility, op: cs.opacity, disp: cs.display, z: cs.zIndex, pcls: p.className, ppos: pc.position, pz: pc.zIndex, pop: pc.opacity, top: document.elementFromPoint(683, 384)?.className }`)
  await wait(600)
  await app.shot(path.join(shotsDir, 'daw-e8b-midi-learn-1366x768.png'))
  console.log(JSON.stringify(out, null, 1))
} finally {
  await app.stop()
}
