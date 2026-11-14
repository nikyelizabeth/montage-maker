// check: oneoff owner=f6d-4 retire-after=never
// F6d checks 4 (per-profile window state, two isolated data folders) and 5 (menus/tooltips/labels at 1280 and 1920). node planning/app/checks/f6d-4.mjs
import path from 'node:path'
import { tmpdir } from 'node:os'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = { profiles: {}, sizes: {} }
const root = path.join(tmpdir(), 'mm-h1')
const info = (app) => app.ev(`const i = await window.api.window.info(); return { info: i, ow: outerWidth, oh: outerHeight, sx: screenX, sy: screenY }`)
const leaveFs = (app) => app.ev(`const i = await window.api.window.info(); if (i.fullscreen) { await window.api.window.toggleFullscreen(); await new Promise((r) => setTimeout(r, 1200)) } return 1`)

try {
  // ---- check 4: two data folders stand in for two profiles (each profile has its own userData and window-state.json)
  const stamp = Date.now()
  const want = { A: { w: 1100, h: 700, x: 120, y: 90 }, B: { w: 1500, h: 900, x: 400, y: 160 } }
  for (const k of ['A', 'B']) {
    const app = await startFresh({ port: 9385, data: path.join(root, `f6d-prof-${k}-${stamp}`) })
    await leaveFs(app)
    const w = want[k]
    await app.ev(`window.resizeTo(${w.w}, ${w.h}); window.moveTo(${w.x}, ${w.y}); return 1`)
    await wait(1000)
    out.profiles[k] = { set: await info(app) }
    await app.restart({ graceful: true })
    out.profiles[k].gracefulExit = app.lastGraceful
    out.profiles[k].restored = await info(app)
    await app.shot(path.join(shotsDir, `f6d-4-profile-${k}.png`))
    await app.stop()
    await wait(1500)
  }
  // profile A again must still have A's size (not B's)
  {
    const app = await startFresh({ port: 9385, data: path.join(root, `f6d-prof-A-${stamp}`) })
    out.profiles.A.again = await info(app)
    await app.stop()
  }
} catch (e) {
  out.error4 = String(e?.message ?? e)
}

const app = await startFresh({ port: 9386 })
try {
  const file = await app.makeProject({
    name: 'f6d1', resolution: '1280x720', fps: 30, sceneLength: 5,
    panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }]
  })
  await app.open(file)
  await leaveFs(app)
  await app.ev(`const t = [...document.querySelectorAll('[role="menubar"] [role="menuitem"]')].find((e) => e.textContent.trim() === 'View'); t.click(); await new Promise((r) => setTimeout(r, 250)); [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((e) => e.textContent.trim().startsWith('Advanced mode'))?.click(); return 1`)
  for (const w of [1280, 1920]) {
    await app.ev(`window.resizeTo(${w}, 900); window.moveTo(0, 0); return 1`)
    await wait(1200)
    const r = {}
    r.iw = await app.ev(`return innerWidth`)
    r.panelsText = await app.ev(`return [...document.querySelectorAll('*')].filter((e) => e.children.length === 0 && /\\b\\d+ panels?\\b/.test(e.textContent)).map((e) => e.textContent.trim() + ' @' + Math.round(e.getBoundingClientRect().height) + 'h')`)
    // menu highlight: open Window menu, hover the 3rd row, count focused/highlighted rows
    r.menu = await app.ev(`
      const wait = (ms) => new Promise((r) => setTimeout(r, ms))
      const t = [...document.querySelectorAll('[role="menubar"] [role="menuitem"]')].find((e) => e.textContent.trim() === 'Window')
      const titleClosed = t.getAttribute('title')
      t.click(); await wait(300)
      const rows = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].filter((e) => e.getClientRects().length)
      const target = rows[3]
      for (const ev of ['pointerover', 'mouseover', 'pointermove', 'mousemove', 'mouseenter']) target.dispatchEvent(new MouseEvent(ev, { bubbles: true }))
      await wait(200)
      const focused = rows.filter((e) => e.matches(':focus') || e === document.activeElement).length
      const hl = rows.filter((e) => { const b = getComputedStyle(e).backgroundColor; return b !== 'rgba(0, 0, 0, 0)' && b !== 'transparent' }).length
      return { rows: rows.length, focusedRows: focused, bgRows: hl, activeIsTarget: document.activeElement === target, titleClosed, titleOpen: t.getAttribute('title'), tipEls: document.querySelectorAll('[role="tooltip"], .tooltip').length }`, 15000)
    await app.shot(path.join(shotsDir, `f6d-5-menu-${w}.png`))
    await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 1`)
    // rail label: undock the timeline
    await app.ev(`return await window.api.workspace.popOut('timeline')`)
    await wait(1500)
    r.rail = await app.ev(`const l = document.querySelector('.detached-rail-label'); const b = l?.getBoundingClientRect(); return { text: l?.textContent, w: b && Math.round(b.width), h: b && Math.round(b.height), wrapsMidWord: l ? l.scrollWidth > l.clientWidth + 1 : null, lines: l ? Math.round(b.height / parseFloat(getComputedStyle(l).lineHeight || '16')) : null }`)
    await app.shot(path.join(shotsDir, `f6d-5-rail-${w}.png`))
    await app.ev(`return await window.api.workspace.dock('timeline')`)
    await wait(1200)
    out.sizes[w] = r
  }
  // Layout section text for one panel: open Properties Layout via the sections menu if present
  out.layoutText = await app.ev(`return [...document.querySelectorAll('*')].filter((e) => e.children.length === 0 && /(^|· )\\d+ panels?$/.test(e.textContent.trim())).map((e) => e.textContent.trim())`)
  await app.shot(path.join(shotsDir, 'f6d-5-final.png'))
} catch (e) {
  out.error5 = String(e?.message ?? e)
} finally {
  await app.stop()
}
console.log(JSON.stringify(out, null, 1))
