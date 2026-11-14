// check: oneoff owner=t42-24-final retire-after=never
// T42-24 (S2 final): performance + visual pass. Run after `npm run build`: node planning/app/checks/t42-24-final.mjs
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = {}
const app = await startFresh({ port: 9374 })
const shot = (n) => app.shot(path.join(shotsDir, `t42-24-${n}.png`))
try {
  const pages = async () => (await (await fetch('http://127.0.0.1:9374/json')).json()).filter((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('#text-worker')).length
  out.pagesStart = await pages()
  out.fullscreenAtStart = await app.ev(`return (await window.api.window.info())`)
  await shot('fullscreen-start')
  out.toggled = await app.ev(`return await window.api.window.toggleFullscreen()`)
  await wait(1200)
  out.header = await app.ev(`const h = document.querySelector('header, .topbar, .header'); const r = h?.getBoundingClientRect(); return { tag: h?.tagName, cls: h?.className, h: r && Math.round(r.height), w: innerWidth, menubar: !!document.querySelector('[role="menubar"]') }`)
  await shot('header-default')
  // header at several widths (window.resizeTo may be ignored; report actual innerWidth)
  out.widths = []
  for (const w of [1920, 1280, 900, 700]) {
    await app.ev(`window.resizeTo(${w}, 800); return 1`)
    await wait(600)
    const m = await app.ev(`const h = document.querySelector('header, .topbar, .header'); return { iw: innerWidth, hh: h && Math.round(h.getBoundingClientRect().height), overflowX: document.documentElement.scrollWidth > innerWidth }`)
    out.widths.push(m)
    await shot(`header-${w}`)
  }
  await app.ev(`window.resizeTo(1280, 800); return 1`)
  await wait(500)
  // menus
  out.menus = await app.ev(`
    const wait = (ms) => new Promise((r) => setTimeout(r, ms))
    const bar = document.querySelector('[role="menubar"]'); const res = []
    for (const t of [...bar.querySelectorAll('[role="menuitem"]')]) {
      t.click(); await wait(150)
      const items = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].filter((e) => e.getClientRects().length)
      res.push({ menu: t.textContent.trim(), items: items.length })
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(100)
    }
    return res`, 20000)
  await app.ev(`document.querySelector('[role="menubar"] [role="menuitem"]').click(); return 1`)
  await wait(300)
  await shot('menu-file')
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 1`)
  // command search open time
  out.cmdSearch = await app.ev(`
    const wait = (ms) => new Promise((r) => setTimeout(r, ms))
    const t0 = performance.now()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true }))
    let el = null
    while (!el && performance.now() - t0 < 2000) { el = document.querySelector('[role="dialog"][aria-label="Command Search"]'); if (!el) await wait(5) }
    return { openMs: Math.round(performance.now() - t0), opened: !!el }`, 8000)
  await shot('command-search')
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 1`)
  // Advanced view and 20 dock cycles
  out.advanced = await app.ev(`
    const wait = (ms) => new Promise((r) => setTimeout(r, ms))
    const t = [...document.querySelectorAll('[role="menubar"] [role="menuitem"]')].find((e) => e.textContent.trim().startsWith('View'))
    t.click(); await wait(250)
    const it = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((e) => e.textContent.trim().startsWith('Advanced'))
    if (!it) return { error: 'no Advanced item' }
    it.click(); await wait(800)
    const s = await window.api.getSettings(); return { mode: s.ui.mode }`, 10000)
  await wait(500)
  await shot('advanced')
  const dom = () => app.ev(`return { dom: document.querySelectorAll('*').length, canvas: document.querySelectorAll('canvas').length, heap: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6) }`)
  out.domStart = await dom()
  const samples = []
  for (let i = 0; i < 20; i++) {
    await app.ev(`return await window.api.workspace.popOut('timeline')`)
    await wait(500)
    await app.ev(`await window.api.workspace.dockAll(); return 1`)
    await wait(500)
    if (i % 5 === 4) samples.push({ i: i + 1, ...(await dom()), pages: await pages() })
  }
  out.cycles = samples
  await shot('after-cycles')
  out.pagesEnd = await pages()
} catch (e) {
  out.error = String(e?.message ?? e)
} finally {
  await app.stop()
}
console.log(JSON.stringify(out, null, 1))
