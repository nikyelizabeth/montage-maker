// check: oneoff owner=ux-keyboard-modes retire-after=never
// UX-keyboard-pads-chords: Pads and Chords modes of the on-screen keyboard (shots + held/lit checks).
// Run via planning/hw.ps1 check planning/app/checks/ux-keyboard-modes.mjs after `npm run build`.
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'
const app = await startFresh({ port: 9399, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1920x1080' } })
const out = { checks: {} }
const dir = path.resolve('planning/reports/fidelity')
const click = (sel, ms = 500) => app.ev(`
  const deadline = Date.now() + 8000
  while (!document.querySelector(${JSON.stringify(sel)}) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200))
  const el = document.querySelector(${JSON.stringify(sel)})
  if (!el) throw new Error('missing ' + ${JSON.stringify(sel)})
  el.click(); await new Promise((r) => setTimeout(r, ${ms})); return true`)
try {
  await wait(1500)
  await click('[data-hub="new-music"]', 800)
  await click('[data-testid="nm-create"]', 2500)
  await click('[data-testid="lower-tab-keys"]', 700)
  await click('[data-testid="osk-mode-pads"]', 400)
  out.checks.padsRendered = await app.ev(`document.querySelectorAll('[data-testid^="osk-pad-"]').length === 12 && !document.querySelector('[data-testid="osk-keys"]')`)
  out.checks.padHeld = await app.ev(`
    const pad = document.querySelector('[data-testid="osk-pad-0"]')
    pad.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 5, clientY: pad.getBoundingClientRect().bottom - 2 }))
    await new Promise((r) => setTimeout(r, 200))
    return pad.className.includes('lit')`)
  await app.shot(path.join(dir, 'keyboard-modes-pads.png'))
  await app.ev(`document.querySelector('[data-testid="osk-pad-0"]').dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); return true`)
  await click('[data-testid="osk-mode-chords"]', 400)
  out.checks.chordsRendered = await app.ev(`document.querySelectorAll('[data-testid^="osk-chord-"]').length === 7`)
  out.checks.chordLabels = await app.ev(`[...document.querySelectorAll('[data-testid^="osk-chord-"]')].map((b) => b.getAttribute('aria-label')).join(' ')`)
  out.checks.chordLitKeys = await app.ev(`
    const b = document.querySelector('[data-testid="osk-chord-1"]')
    b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5 }))
    await new Promise((r) => setTimeout(r, 200))
    return document.querySelectorAll('.osk-key.lit').length`)
  await app.shot(path.join(dir, 'keyboard-modes-chords.png'))
  await app.ev(`document.querySelector('[data-testid="osk-chord-1"]').dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); return true`)
  out.checks.chordReleased = await app.ev(`await new Promise((r) => setTimeout(r, 150)); return document.querySelectorAll('.osk-key.lit').length === 0`)
} catch (e) {
  out.error = String(e)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
