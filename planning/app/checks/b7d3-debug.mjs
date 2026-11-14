// check: oneoff owner=b7d3-debug retire-after=never
// DAW-B7d3 diagnostic: why a second ruler click does not move the playhead. Run: node planning/app/checks/b7d3-debug.mjs
import { startFresh, wait } from './lib/fresh.mjs'

const out = {}
const app = await startFresh({ port: 9375, env: { MM_FLAG_MUSIC_STUDIO: '1' } })
const pos = `document.querySelector('[data-testid="transport"]')?.getAttribute('data-position')`
const click = (x) => `const r = document.querySelector('[data-testid="transport-ruler"]'); const b = r.getBoundingClientRect(); r.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: b.left + b.width * ${x} })); await new Promise((q) => setTimeout(q, 1200)); return { left: b.left, width: b.width, pos: ${pos}, err: document.querySelector('[data-testid="transport-error"]')?.textContent ?? null }`
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  out.first = await app.ev(`return (async () => { ${click(0.5)} })()`)
  out.second = await app.ev(`return (async () => { ${click(0.75)} })()`)
  out.third = await app.ev(`return (async () => { ${click(0.25)} })()`)
} catch (e) {
  out.error = String(e)
} finally {
  await app.stop()
}
console.log(JSON.stringify(out, null, 1))
