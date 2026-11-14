// check: oneoff owner=h11-run retire-after=never
// H11: header never overflows. Run: node planning/app/checks/h11-run.mjs (after npm run build)
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

let app
const out = []
try {
  app = await startFresh({ port: 9373 })
  const cases = [
    ['z100-w1100', 1, 1100], ['z100-w1280', 1, 1280], ['z100-w1920', 1, 1920],
    ['z150-w1280', 1.5, 1280], ['z200-w1280', 2, 1280], ['z200-w1100', 2, 1100], ['z150-w1100', 1.5, 1100]
  ]
  for (const [tag, zoom, w] of cases) {
    // The test window is maximised and cannot be resized from the page: constrain the header's container to w/zoom CSS px instead.
    await app.ev(`window.api.setZoom(${zoom}); document.querySelector('header.header').parentElement.style.cssText += ';width:${Math.round(w / zoom)}px;max-width:${Math.round(w / zoom)}px;overflow:hidden'; return 1`)
    await wait(800)
    const r = await app.ev(`
const h = document.querySelector('header.header');
const rows = [...h.querySelectorAll('.header-row1,.header-row2,.header-row3')];
const bad = [];
for (const row of rows) for (const el of row.children) { const b = el.getBoundingClientRect(); if (b.width && b.right > row.getBoundingClientRect().right + 1) bad.push(el.className || el.tagName) }
return { cssWidth: document.documentElement.clientWidth, inner: innerWidth, zoom: ${zoom}, rows: h.dataset.rows, headerH: Math.round(h.getBoundingClientRect().height),
  hscroll: document.documentElement.scrollWidth > document.documentElement.clientWidth, rowScroll: rows.map((r) => r.scrollWidth - r.clientWidth), clipped: bad,
  export: !!h.querySelector('.export-btn'), more: !!h.querySelector('.more-btn') }`)
    await app.shot(path.join(shotsDir, `h11-${tag}.png`))
    out.push({ tag, ...r })
    console.log(JSON.stringify({ tag, ...r }))
  }
} catch (e) {
  console.log('ERROR', e?.message ?? e)
} finally {
  await app?.stop()
}
