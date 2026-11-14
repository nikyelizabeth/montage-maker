// check: oneoff owner=c8-run retire-after=never
// DAW-C8 in-app check: add an EQ insert to a mixer channel, bypass it, screenshot the insert strip at 1280x720.
// Run after `npm run build`:  node planning/app/checks/c8-run.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'

const size = '1280x720'
const out = { size }
const app = await startFresh({ port: 9379, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
const state = () =>
  app.ev(`return {
    inView: (() => { const m = document.querySelector('[data-testid="insert-strip"]'); if (!m) return false; const b = m.getBoundingClientRect(); return b.width > 0 && b.height > 0 })(),
    items: [...document.querySelectorAll('[data-testid="insert-item"]')].map((e) => ({ type: e.dataset.insertType, bypassed: e.classList.contains('bypassed'), pressed: e.querySelector('[data-testid="insert-bypass"]').getAttribute('aria-pressed') })),
    overflowX: document.documentElement.scrollWidth > window.innerWidth
  }`)
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  await app.ev(`document.querySelector('[data-testid="mixer-add-folder"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  out.before = await state()
  await app.ev(`const s = document.querySelector('[data-testid="insert-add"]'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, 'eq'); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 800)); return true`)
  out.added = await state()
  await app.ev(`document.querySelector('[data-testid="insert-bypass"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  out.bypassed = await state()
  out.pass = out.added.items.length === 1 && out.added.items[0].type === 'eq' && out.added.items[0].pressed === 'true' && out.bypassed.items[0].bypassed === true && out.bypassed.items[0].pressed === 'false' && out.bypassed.inView
  await app.shot(path.join(shotsDir, `c8-insert-strip-${size}.png`))
} catch (e) {
  out.error = String(e)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
