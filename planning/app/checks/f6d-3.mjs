// check: oneoff owner=f6d-3 retire-after=never
// F6d check 3 (workspace preset save/restore) and timeline zoom/scroll across undock. node planning/app/checks/f6d-3.mjs
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = {}
const app = await startFresh({ port: 9384 })
const shot = (n) => app.shot(path.join(shotsDir, `f6d-${n}.png`))
const menu = (top, item) => app.ev(`
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const t = [...document.querySelectorAll('[role="menubar"] [role="menuitem"]')].find((e) => e.textContent.trim() === ${JSON.stringify(top)})
  if (!t) return 'no top menu'
  t.click(); await wait(250)
  const it = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((e) => e.textContent.trim().startsWith(${JSON.stringify(item)}))
  if (!it) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 'no item' }
  it.click(); await wait(700)
  return 'clicked'`, 15000)
const sig = () => app.ev(`
  const r = (q) => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)] }
  const s = await window.api.getSettings()
  return { mode: s.ui.mode, canvas: r('canvas'), tl: r('.tl-editor'), quickTl: r('.quick-timeline'), assistant: !!document.querySelector('[aria-label="Assistant"], .assistant-panel') , assistantText: /Download assistant model|New chat/.test(document.body.innerText), mixer: /Mixer/.test(document.querySelector('.mixer, [class*="mixer"]')?.className ?? '') }`)
const typeInto = (sel, v) => app.ev(`const i = document.querySelector(${JSON.stringify(sel)}); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(v)}); i.dispatchEvent(new Event('input', { bubbles: true })); return !!i`)
try {
  const file = await app.makeProject({
    name: 'f6d', resolution: '1280x720', fps: 30, sceneLength: 120,
    panels: [
      { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' },
      { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
    ]
  })
  await app.open(file)
  out.adv = await menu('View', 'Advanced mode')
  await wait(800)
  out.base = await sig()
  // preset A = Advanced + Assistant open
  out.assistant = await menu('AI', 'Assistant')
  await wait(600)
  out.layoutA = await sig()
  out.saveOpen = await menu('Window', 'Save workspace layout')
  out.typed = await typeInto('input[aria-label="Layout name"]', 'F6d A')
  await wait(200)
  out.saved = await app.ev(`const b = [...document.querySelectorAll('[role="dialog"] button')].find((x) => x.textContent.trim() === 'Save'); b?.click(); await new Promise((r) => setTimeout(r, 900)); return { clicked: !!b, dialogLeft: !!document.querySelector('[role="dialog"]') }`)
  out.stored = await app.ev(`return (await window.api.workspace.presets()).map((p) => p.name)`)
  // change the layout: Quick mode, Assistant closed
  out.quick = await menu('View', 'Quick mode')
  out.assistantOff = await menu('AI', 'Assistant')
  await wait(700)
  out.layoutB = await sig()
  await shot('3-changed')
  out.manage = await menu('Window', 'Manage presets')
  await shot('3-manage')
  out.apply = await app.ev(`const row = [...document.querySelectorAll('.preset-row')].find((r) => r.querySelector('.preset-name')?.textContent === 'F6d A'); const b = row && [...row.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Apply'); b?.click(); await new Promise((r) => setTimeout(r, 1500)); return { found: !!row }`)
  await app.ev(`const b = [...document.querySelectorAll('[role="dialog"] button')].find((x) => x.textContent.trim() === 'Close'); b?.click(); return !!b`)
  await wait(700)
  out.layoutAfterApply = await sig()
  await shot('3-applied')
  // Restore default
  out.restoreDefault = await menu('Window', 'Restore default workspace')
  await wait(1200)
  out.layoutDefault = await sig()
  await shot('3-default')

  // Timeline zoom/scroll across undock (long project)
  await menu('View', 'Advanced mode')
  await wait(800)
  const sc = `[...document.querySelectorAll('.tl-editor *')].find((e) => e.scrollWidth > e.clientWidth + 5 && /auto|scroll/.test(getComputedStyle(e).overflowX))`
  for (let i = 0; i < 3; i++) await menu('Timeline', 'Zoom in')
  await wait(500)
  const tl = () => app.ev(`const s = ${sc}; return { sw: s?.scrollWidth, cw: s?.clientWidth, left: s?.scrollLeft }`)
  out.zoomed = await tl()
  await app.ev(`const s = ${sc}; if (s) s.scrollLeft = 400; await new Promise((r) => setTimeout(r, 600)); return 1`)
  out.scrolled = await tl()
  await app.ev(`return await window.api.workspace.popOut('timeline')`)
  await wait(1500)
  await shot('3-tl-undocked')
  await app.ev(`return await window.api.workspace.dock('timeline')`)
  await wait(2000)
  out.redocked = await tl()
  await shot('3-tl-redocked')
} catch (e) {
  out.error = String(e?.message ?? e)
} finally {
  await app.stop()
}
console.log(JSON.stringify(out, null, 1))
