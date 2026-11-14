// check: oneoff owner=f6d-2 retire-after=never
// F6d: Save/Undo with a real edit, Command Search effect, timeline undock zoom/scroll. node planning/app/checks/f6d-2.mjs
import path from 'node:path'
import { statSync } from 'node:fs'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = {}
const app = await startFresh({ port: 9383 })
const shot = (n) => app.shot(path.join(shotsDir, `f6d-${n}.png`))
const menu = (top, item) => app.ev(`
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const t = [...document.querySelectorAll('[role="menubar"] [role="menuitem"]')].find((e) => e.textContent.trim() === ${JSON.stringify(top)})
  if (!t) return 'no top menu'
  t.click(); await wait(250)
  const it = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((e) => e.textContent.trim().startsWith(${JSON.stringify(item)}))
  if (!it) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 'no item' }
  it.click(); await wait(600)
  return 'clicked'`, 15000)
const st = () => app.ev(`const h = document.querySelector('header').innerText; return { saved: /\\bSaved\\b/.test(h), unsaved: (h.match(/Unsaved|Not saved|Edited|Saving/i) ?? [null])[0], panels: window.__mmPreview.project.arrangement.scenes[0].panels.length, layout: JSON.stringify(window.__mmPreview.project.arrangement.scenes[0].layout).length }`)
try {
  const file = await app.makeProject({
    name: 'f6d', resolution: '1280x720', fps: 30, sceneLength: 3,
    panels: [
      { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' },
      { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
    ]
  })
  await app.open(file)
  await menu('View', 'Advanced mode')
  await wait(800)
  out.s0 = await st()
  out.edit = await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === '+ Add panel'); b?.click(); await new Promise((r) => setTimeout(r, 800)); return !!b`)
  out.s1 = await st()
  out.m0 = statSync(file).mtimeMs
  out.save = await menu('File', 'Save')
  await wait(1500)
  out.s2 = await st()
  out.m1 = statSync(file).mtimeMs
  out.undo = await menu('Edit', 'Undo')
  out.s3 = await st()
  out.redo = await menu('Edit', 'Redo')
  out.s4 = await st()
  await shot('1b-undo-redo')
  // zoom via Command Search, then timeline undock
  const sc = `[...document.querySelectorAll('.tl-editor *')].find((e) => e.scrollWidth > e.clientWidth + 5 && /auto|scroll/.test(getComputedStyle(e).overflowX))`
  out.zoomBefore = await app.ev(`return { scroller: !!(${sc}), sw: (${sc})?.scrollWidth }`)
  for (const q of ['Zoom in', 'Zoom in', 'Zoom in']) {
    await app.ev(`
      const wait = (ms) => new Promise((r) => setTimeout(r, ms))
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true }))
      await wait(400)
      const inp = document.querySelector('[role="dialog"][aria-label="Command Search"] input')
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, ${JSON.stringify(q)})
      inp.dispatchEvent(new Event('input', { bubbles: true })); await wait(300)
      inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait(400); return 1`, 10000)
  }
  out.zoomAfter = await app.ev(`return { scroller: !!(${sc}), sw: (${sc})?.scrollWidth, cw: (${sc})?.clientWidth }`)
  await app.ev(`const s = ${sc}; if (s) s.scrollLeft = 300; await new Promise((r) => setTimeout(r, 500)); return s?.scrollLeft`)
  const tl = () => app.ev(`const s = ${sc}; return { sw: s?.scrollWidth, left: s?.scrollLeft, pv: Math.round(document.querySelector('canvas').getBoundingClientRect().height), rail: document.querySelector('.detached-rail')?.innerText.replace(/\\n/g, ' | ') ?? null, tlH: document.querySelector('.tl-editor')?.getBoundingClientRect().height ?? null }`)
  out.docked = await tl()
  await shot('2b-docked')
  await app.ev(`return await window.api.workspace.popOut('timeline')`)
  await wait(1500)
  out.undocked = await tl()
  await shot('2b-undocked')
  await app.ev(`return await window.api.workspace.dock('timeline')`)
  await wait(1800)
  out.redocked = await tl()
} catch (e) {
  out.error = String(e?.message ?? e)
} finally {
  await app.stop()
}
console.log(JSON.stringify(out, null, 1))
