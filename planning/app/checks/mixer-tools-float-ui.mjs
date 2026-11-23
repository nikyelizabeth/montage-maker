// check: oneoff owner=FIX-mixer-tools-float-move-resize retire-after=none
// Undock Mixer tools, drag by header, resize by grip, dock + re-undock -> same rect remembered. Shots at 1366x768.
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mixer-tools-float-ui.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'

const app = await startFresh({ port: 9383, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768' } })
const click = (sel) => app.ev(`const e = document.querySelector('${sel}'); if (!e) return false; e.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
const rect = () => app.ev(`const e = document.querySelector('[data-testid="mixer-tools"][data-mode="undocked"]'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), vw: innerWidth, vh: innerHeight }`)
const center = (sel) => app.ev(`const e = document.querySelector('${sel}'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }`)
const drag = async (sel, dx, dy) => {
  const c = await center(sel)
  if (!c) return false
  await app.ev(`const e = document.querySelector('${sel}'); const o = (t, x, y) => e.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 1, clientX: x, clientY: y, button: 0, buttons: 1 }));
    o('pointerdown', ${c.x}, ${c.y}); o('pointermove', ${c.x + Math.round(dx / 2)}, ${c.y + Math.round(dy / 2)}); o('pointermove', ${c.x + dx}, ${c.y + dy}); o('pointerup', ${c.x + dx}, ${c.y + dy}); await new Promise((r) => setTimeout(r, 300)); return true`)
  return true
}
const out = {}
try {
  await wait(1500)
  await click('[data-hub="new-music"]')
  await wait(500)
  await click('[data-testid="nm-create"]')
  await wait(2200)
  out.undock = await click('[data-testid="mixer-tools-undock"]')
  await wait(500)
  out.initial = await rect()
  out.dragged = await drag('[data-testid="mixer-tools-head"] .mixer-tools-title', -300, 120)
  out.afterDrag = await rect()
  out.resized = await drag('[data-testid="mixer-tools-grip"]', 80, 60)
  out.afterResize = await rect()
  for (const t of [{ skin: 'mirage', theme: 'dark' }, { skin: 'light', theme: 'light' }]) {
    await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`)
    await app.shot(path.join(shotsDir, `mixer-tools-float-${t.skin}-1366x768.png`))
  }
  out.dockClicked = await click('[data-testid="mixer-tools-dock"]')
  out.reUndock = await click('[data-testid="mixer-tools-undock"]')
  await wait(500)
  out.reopened = await rect()
  const a = out.afterResize, b = out.reopened, i = out.initial
  out.pass = {
    moved: !!(i && out.afterDrag && (out.afterDrag.x !== i.x || out.afterDrag.y !== i.y)),
    resized: !!(a && out.afterDrag && (a.w > out.afterDrag.w || a.h > out.afterDrag.h)),
    onScreen: !!(a && a.x >= 0 && a.y >= 0 && a.x + a.w <= a.vw && a.y + a.h <= a.vh),
    remembered: !!(a && b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h)
  }
} catch (e) {
  out.error = String(e)
} finally {
  console.log(JSON.stringify(out, null, 1))
  await app.stop()
}
