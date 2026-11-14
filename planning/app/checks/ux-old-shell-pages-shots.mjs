// check: oneoff owner=ux-old-shell-pages-shots retire-after=never
// UX-old-shell-pages: studio bar on Video Quick, Library, Convert, Split/Trim, Jobs, Browser at 1440x900.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-old-shell-pages-shots.mjs
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'

const out = { shots: [], notes: [] }
const dir = path.resolve('planning/reports/fidelity')
const app = await startFresh({ port: 9378, env: { MM_TEST_WINDOW_SIZE: '1440x900' } })
try {
  await wait(1500)
  const f = await app.makeProject({ name: 'shell-pages', panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
  ], sceneLength: 4 })
  await app.open(f)
  await wait(1500)
  const shot = async (name) => { const p = path.join(dir, `shell-pages-${name}.png`); await app.shot(p); out.shots.push(p) }
  await shot('video-quick')
  out.quick = await app.ev(`return { bar: !!document.querySelector('[data-testid="studio-bar"]'), row2: !!document.querySelector('.header-row2'), tabs: !!document.querySelector('.view-tabs'), undo: !!document.querySelector('.studio-bar .undo-redo'), title: document.querySelector('.studio-bar-title')?.textContent }`)
  for (const [label, name] of [['Library', 'library'], ['Convert', 'convert'], ['Split / Trim', 'split'], ['Jobs', 'jobs'], ['Browser', 'browser']]) {
    out[name] = await app.ev(`
      document.querySelector('.studio-bar-title')?.click()
      await new Promise((r) => setTimeout(r, 400))
      const it = [...document.querySelectorAll('[role="menuitemradio"]')].find((e) => e.textContent.trim().startsWith(${JSON.stringify(label)}))
      it?.click()
      await new Promise((r) => setTimeout(r, 1200))
      return { found: !!it, bar: !!document.querySelector('[data-testid="studio-bar"]'), row2: !!document.querySelector('.header-row2'), title: document.querySelector('.studio-bar-title')?.textContent }`)
    await shot(name)
  }
} catch (e) { out.error = String(e?.stack ?? e) }
await app.stop()
console.log(JSON.stringify(out, null, 1))
process.exit(0)
