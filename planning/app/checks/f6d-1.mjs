// check: oneoff owner=f6d-1 retire-after=never
// F6d checks 1+2: menu commands, Command Search, timeline undock/dock. node planning/app/checks/f6d-1.mjs
import path from 'node:path'
import { statSync } from 'node:fs'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = {}
const app = await startFresh({ port: 9382 })
const shot = (n) => app.shot(path.join(shotsDir, `f6d-${n}.png`))
const menu = (top, item) => app.ev(`
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const t = [...document.querySelectorAll('[role="menubar"] [role="menuitem"]')].find((e) => e.textContent.trim() === ${JSON.stringify(top)})
  if (!t) return 'no top menu'
  t.click(); await wait(250)
  const it = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((e) => e.textContent.trim().startsWith(${JSON.stringify(item)}))
  if (!it) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 'no item' }
  const dis = it.getAttribute('aria-disabled') === 'true' || it.disabled
  it.click(); await wait(500)
  return dis ? 'disabled' : 'clicked'`, 15000)
const status = () => app.ev(`const h = document.querySelector('header'); return { saved: /Saved/.test(h.innerText) ? 'Saved' : (h.innerText.match(/Unsaved|Saving|Edited|Not saved/i) ?? ['?'])[0], dialogs: [...document.querySelectorAll('[role="dialog"], .modal')].map((d) => (d.getAttribute('aria-label') ?? d.innerText.slice(0, 60))), clips: document.querySelectorAll('.tl-editor [class*="clip"]').length }`)
const esc = () => app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 1`)
try {
  const file = await app.makeProject({
    name: 'f6d', resolution: '1280x720', fps: 30, sceneLength: 3,
    panels: [
      { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' },
      { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
    ]
  })
  await app.open(file)
  out.s0 = await status()
  out.advanced = await menu('View', 'Advanced mode')
  await wait(800)
  out.s1 = await status()
  // Split at playhead -> edit
  out.splitSel = await app.ev(`const c = document.querySelector('.tl-editor [class*="clip"]'); if (c) c.dispatchEvent(new MouseEvent('click', { bubbles: true })); return !!c`)
  out.split = await menu('Trim', 'Split at playhead')
  out.s2 = await status()
  out.save = await menu('File', 'Save')
  await wait(1200)
  out.s3 = await status()
  out.mtime = statSync(file).mtimeMs
  out.split2 = await menu('Trim', 'Split at playhead')
  out.s4 = await status()
  out.undo = await menu('Edit', 'Undo')
  out.s5 = await status()
  await shot('1-after-undo')
  // AI > Assistant
  out.assistant = await menu('AI', 'Assistant')
  out.s6 = await status()
  await shot('1-assistant')
  await esc()
  await app.ev(`const b = [...document.querySelectorAll('[role="dialog"] button, .modal button')].find((x) => /^(Close|Cancel|OK|Done)/.test(x.textContent.trim())); b?.click(); return !!b`)
  await wait(400)
  // Security > Lock now
  out.lock = await menu('Security', 'Lock now')
  out.s7 = await status()
  await shot('1-lock')
  await esc()
  await app.ev(`const b = [...document.querySelectorAll('[role="dialog"] button, .modal button')].find((x) => /^(Close|Cancel|OK|Done|Skip)/.test(x.textContent.trim())); b?.click(); return !!b`)
  await wait(400)
  // Command Search runs a command: "Zoom in"
  const z0 = await app.ev(`return document.querySelector('.tl-editor [class*="scroll"], .tl-editor')?.scrollWidth`)
  out.search = await app.ev(`
    const wait = (ms) => new Promise((r) => setTimeout(r, ms))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true }))
    await wait(500)
    const dlg = document.querySelector('[role="dialog"][aria-label="Command Search"]')
    if (!dlg) return { opened: false }
    const inp = dlg.querySelector('input')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'Zoom in')
    inp.dispatchEvent(new Event('input', { bubbles: true })); await wait(400)
    const rows = [...dlg.querySelectorAll('[role="option"], li, [role^="menuitem"]')].map((e) => e.textContent.trim().slice(0, 40)).slice(0, 5)
    inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait(600)
    return { opened: true, rows, stillOpen: !!document.querySelector('[role="dialog"][aria-label="Command Search"]') }`, 15000)
  out.zoomWidth = { before: z0, after: await app.ev(`return document.querySelector('.tl-editor [class*="scroll"], .tl-editor')?.scrollWidth`) }
  await shot('1-search')

  // Check 2: undock the Timeline
  const tl = () => app.ev(`
    const el = document.querySelector('.tl-editor'); const sc = [...document.querySelectorAll('.tl-editor *')].find((e) => e.scrollWidth > e.clientWidth + 5 && /auto|scroll/.test(getComputedStyle(e).overflowX))
    const pv = document.querySelector('canvas'); const r = pv?.getBoundingClientRect()
    return { tlH: el && Math.round(el.getBoundingClientRect().height), scrollW: sc?.scrollWidth, scrollLeft: sc?.scrollLeft, previewH: r && Math.round(r.height), previewW: r && Math.round(r.width), rail: [...document.querySelectorAll('[class*="detached"], [class*="Detached"]')].map((e) => e.className + ' | ' + e.innerText.slice(0, 60)) }`)
  await app.ev(`const sc = [...document.querySelectorAll('.tl-editor *')].find((e) => e.scrollWidth > e.clientWidth + 5 && /auto|scroll/.test(getComputedStyle(e).overflowX)); if (sc) sc.scrollLeft = 200; return !!sc`)
  await wait(500)
  out.tlBefore = await tl()
  await shot('2-docked')
  out.pop = await app.ev(`return await window.api.workspace.popOut('timeline')`)
  await wait(1500)
  out.tlUndocked = await tl()
  await shot('2-undocked')
  out.state = await app.ev(`return await window.api.workspace.state()`)
  out.dock = await app.ev(`return await window.api.workspace.dock('timeline')`)
  await wait(1500)
  out.tlRedocked = await tl()
  await shot('2-redocked')
} catch (e) {
  out.error = String(e?.message ?? e)
} finally {
  await app.stop()
}
console.log(JSON.stringify(out, null, 1))
