// check: oneoff owner=t42-4-header retire-after=never
// T42-4 (H1): record the current header (.topbar) height and row wrapping at two window widths. Run: node planning/app/checks/t42-4-header.mjs
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

let app
try {
  app = await startFresh({ port: 9374 })
  for (const w of [1920, 1280]) {
    await app.ev(`window.resizeTo(${w}, 1000); return 1`)
    await wait(800)
    const m = await app.ev(`
const t = document.querySelector('.topbar');
if (!t) return { error: 'no .topbar', body: document.body.innerText.slice(0, 120) };
const r = t.getBoundingClientRect();
const kids = [...t.children].map((c) => Math.round(c.getBoundingClientRect().top));
return { innerWidth: window.innerWidth, innerHeight: window.innerHeight, zoom: window.devicePixelRatio, topbarHeight: r.height, topbarWidth: r.width, scrollWidth: t.scrollWidth, rows: [...new Set(kids)].length, buttons: [...t.querySelectorAll('button')].map((b) => b.textContent.trim()).filter(Boolean).slice(0, 30) }`)
    console.log(w, JSON.stringify(m))
    await app.shot(path.join(shotsDir, `t42-4-header-${w}.png`))
  }
} finally {
  if (app) await app.stop()
}
