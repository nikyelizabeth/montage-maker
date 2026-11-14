// check: oneoff owner=codex-drum-probe retire-after=never
// Temporary probe for DAW-D12b cp3 layout: where the Drum rack body sits and what is on top of it.
import { startFresh, wait } from './lib/fresh.mjs'
const app = await startFresh({ port: 9399, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1920x1080' } })
const click = (sel, ms = 600) => app.ev(`
  const deadline = Date.now() + 8000
  while (!document.querySelector(${JSON.stringify(sel)}) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200))
  const el = document.querySelector(${JSON.stringify(sel)})
  if (!el) throw new Error('missing ' + ${JSON.stringify(sel)})
  el.click(); await new Promise((r) => setTimeout(r, ${ms})); return true`)
const out = {}
try {
  await wait(1500)
  await click('[data-hub="new-music"]', 800)
  await click('[data-testid="nm-create"]', 2500)
  await click('[data-testid="lower-tab-drums"]', 700)
  await click('[data-testid="drum-add-track"]', 500)
  await click('[data-testid="drum-new-pattern"]', 500)
  out.rects = await app.ev(`
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), h: Math.round(b.height), w: Math.round(b.width) } }
    const body = document.querySelector('.lower-body')
    const drums = document.querySelector('[data-testid="drum-editor"]')
    const panel = document.querySelector('[data-testid="lower-panel"]')
    const mixer = document.querySelector('.mixer, [data-testid="mixer"]') || [...document.querySelectorAll('section, div')].find((e) => (e.textContent || '').trim().startsWith('MIXER') && e.children.length < 6)
    const center = drums ? drums.getBoundingClientRect() : null
    const topEl = center ? document.elementFromPoint(center.left + 20, center.top + 10) : null
    return { body: r(body), bodyHidden: body?.hidden, bodyDisplay: body ? getComputedStyle(body).display : null, panel: r(panel), drums: r(drums), mixer: r(mixer), topAtDrums: topEl ? (topEl.className || topEl.tagName) + ' ' + (topEl.getAttribute('data-testid') || '') : null, viewport: window.innerHeight }`)
} catch (e) {
  out.error = String(e)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
