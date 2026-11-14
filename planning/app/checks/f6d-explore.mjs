// check: oneoff owner=f6d-explore retire-after=never
// F6d exploration: open a 3-panel project, list menus and header text. node planning/app/checks/f6d-explore.mjs
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = {}
const app = await startFresh({ port: 9381 })
try {
  const file = await app.makeProject({
    name: 'f6d', resolution: '1280x720', fps: 30, sceneLength: 3,
    panels: [
      { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' },
      { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
    ]
  })
  await app.open(file)
  out.file = file
  await app.shot(path.join(shotsDir, 'f6d-explore.png'))
  out.menubar = await app.ev(`
    const wait = (ms) => new Promise((r) => setTimeout(r, ms))
    const bar = document.querySelector('[role="menubar"]'); const res = {}
    for (const t of [...bar.querySelectorAll('[role="menuitem"]')]) {
      t.click(); await wait(200)
      res[t.textContent.trim()] = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].filter((e) => e.getClientRects().length).map((e) => e.textContent.trim().slice(0, 40))
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(150)
    }
    return res`, 30000)
  out.ui = await app.ev(`const s = await window.api.getSettings(); return { mode: s.ui?.mode, keys: Object.keys(s.ui ?? {}) , w: innerWidth, h: innerHeight, header: document.querySelector('header')?.innerText.slice(0, 300), timeline: [...document.querySelectorAll('[class*="imeline"]')].slice(0, 8).map((e) => e.className + ':' + (e.getAttribute('aria-label') ?? ''))}`)
} catch (e) {
  out.error = String(e?.message ?? e)
} finally {
  await app.stop()
}
console.log(JSON.stringify(out, null, 1))
