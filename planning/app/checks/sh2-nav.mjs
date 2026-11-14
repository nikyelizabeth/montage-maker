// check: oneoff owner=sh2-nav retire-after=never
// SH-2 in-app checks: studio switcher, nav follows the studio, notices, shortcuts, per-studio layout. After `npm run build`:
//   node planning/app/checks/sh2-nav.mjs
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = []
const log = (name, pass, detail) => {
  out.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}
let app
try {
  app = await startFresh({ port: 9384 })
  const file = await app.makeProject({
    name: 'sh2',
    resolution: '1280x720',
    fps: 30,
    sceneLength: 3,
    panels: [
      { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' },
      { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
    ]
  })
  await app.open(file)
  await wait(2500)
  const sizeTo = async (w, h) => {
    await app.ev(`if (document.body.innerText.includes('Exit fullscreen')) await window.api.window.toggleFullscreen(); return 1`).catch(() => {})
    await wait(1200)
    await app.ev(`window.resizeTo(${w}, ${h}); return 1`)
    await wait(900)
  }
  const head = () =>
    app.ev(`
const h = document.querySelector('header.header'); const r = h.getBoundingClientRect();
const sw = document.querySelector('.studio-switch'); const row1 = h.querySelector('.header-row1');
const dd = !!document.querySelector('[aria-label="Studio"]:not(.studio-switch)'); const menubar = document.querySelectorAll('.menubar-btn').length;
const btns = [...document.querySelectorAll('.studio-switch button')].map((b) => ({ t: b.textContent.trim(), on: b.getAttribute('aria-checked') }));
const tabs = [...document.querySelectorAll('.view-tabs button')].map((b) => b.textContent.trim().split(' ')[0]);
const swr = sw && sw.getBoundingClientRect();
return { dd, menubar, w: innerWidth, height: Math.round(r.height), scrollW: h.scrollWidth, clientW: h.clientWidth, row1Over: row1.scrollWidth > row1.clientWidth, btns, tabs, swVisible: dd || (!!swr && swr.width > 0 && swr.right <= innerWidth) }`)
  const click = (sel, text) =>
    app.ev(`const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => x.textContent.trim().startsWith(${JSON.stringify(text)})); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  // Pick a studio the way a user does: the segmented control when it is drawn, else the one-button dropdown.
  const pick = async (name) => {
    if (await click('.studio-switch button', name)) return true
    return app.ev(`const m = document.querySelector('[aria-label="Studio"]'); if (!m) return false; m.click(); await new Promise((r) => setTimeout(r, 300));
const it = [...document.querySelectorAll('[role="menuitemradio"]')].find((x) => x.textContent.includes(${JSON.stringify(name)})); if (!it) return false; it.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  }
  const key = (k, mods = {}) =>
    app.ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, ctrlKey: ${!!mods.ctrl}, altKey: ${!!mods.alt}, bubbles: true })); await new Promise((r) => setTimeout(r, 600)); return 1`)
  const notice = () => app.ev(`const n = document.querySelector('[data-testid="studio-notice"]'); return n ? { text: n.textContent, buttons: n.querySelectorAll('button').length } : null`)
  const checked = () =>
    app.ev(`return [...document.querySelectorAll('.studio-switch button')].find((b) => b.getAttribute('aria-checked') === 'true')?.textContent.trim() ?? document.querySelector('[aria-label="Studio"]:not(.studio-switch)')?.textContent.replace(/[^A-Za-z]/g, '')`)

  for (const [w, h] of [[1280, 720], [1920, 1080]]) {
    await sizeTo(w, h)
    const m = await head()
    log(`header fits, full menu bar kept, switcher visible @${w}`, m.height <= 56 && m.scrollW <= m.clientW && !m.row1Over && m.swVisible && m.menubar >= 10 && (m.dd || (m.btns.length === 3 && m.btns[0].on === 'true')), m)
    log(`video tabs unchanged @${w}`, m.tabs.join(',') === 'Montage,Library,Convert,Split,Jobs,Browser', m.tabs)
    await app.shot(path.join(shotsDir, `162-SH2-video-${w}.png`))
  }

  await sizeTo(1280, 720)
  // Music Studio: honest notice, no controls, no project data in it; the tab of the shown view stays; universal tabs remain.
  await pick('Music')
  const n = await notice()
  log('Music shows the "arrives in 1.6.5" notice without controls', !!n && n.text.includes('arrives in 1.6.5') && n.buttons === 0 && (await checked()) === 'Music', n)
  const exp = await app.ev(`return { export: !!document.querySelector('.export-btn'), quickAdv: !!document.querySelector('[aria-label="Editor mode"]') }`)
  log('Music notice offers no video Export or Quick/Advanced', !exp.export && !exp.quickAdv, exp)
  const mt = await head()
  log('Music: universal places still in the bar', ['Library', 'Convert', 'Jobs', 'Browser'].every((x) => mt.tabs.includes(x)), mt.tabs)
  await app.shot(path.join(shotsDir, '162-SH2-music-1280.png'))
  await click('.view-tabs button', 'Library')
  const lib = await app.ev(`return { notice: !!document.querySelector('[data-testid="studio-notice"]'), tab: document.querySelector('.view-tabs button.active')?.textContent.trim() }`)
  log('Library is reachable from Music Studio', lib.tab === 'Library' && !lib.notice, lib)
  await pick('Combined')
  await click('.view-tabs button', 'Montage')
  const c = await notice()
  log('Combined shows the notice too', !!c && c.text.includes('arrives in 1.6.5') && c.buttons === 0, c)
  await app.shot(path.join(shotsDir, '162-SH2-combined-1280.png'))

  // Back to Video by shortcut (Ctrl+Alt+1): the montage is back exactly as it was.
  await click('.view-tabs button', 'Montage')
  await key('1', { ctrl: true, alt: true })
  const v = await app.ev(`return { sel: [...document.querySelectorAll('.studio-switch button')].find((b) => b.getAttribute('aria-checked') === 'true')?.textContent.trim() ?? document.querySelector('[aria-label="Studio"]:not(.studio-switch)')?.textContent.replace(/[^A-Za-z]/g, ''), notice: !!document.querySelector('[data-testid="studio-notice"]'), panels: document.querySelectorAll('.preview, [data-panel], canvas').length > 0, tab: document.querySelector('.view-tabs button.active')?.textContent.trim() }`)
  log('Ctrl+Alt+1 returns to Video Studio with the montage shown', v.sel === 'Video' && !v.notice && v.panels && v.tab === 'Montage', v)
  await key('2', { ctrl: true, alt: true })
  log('Ctrl+Alt+2 switches to Music', (await checked()) === 'Music')
  await key('1', { ctrl: true, alt: true })

  // View menu has the three studios as a radio group.
  const menu = await app.ev(`
const b = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.trim().startsWith('View')); if (!b) return null;
b.click(); await new Promise((r) => setTimeout(r, 400));
return [...document.querySelectorAll('[role="menuitemradio"]')].map((x) => x.textContent.trim().replace(/\\s+/g, ' '))`)
  log('View menu lists the studios', !!menu && ['Video Studio', 'Music Studio', 'Combined Studio'].every((s) => menu.some((t) => t.includes(s))), menu)
  await app.shot(path.join(shotsDir, '162-SH2-viewmenu-1280.png'))
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 1`)

  // Command Search finds the studios.
  await key('P', { ctrl: true })
  const s = await app.ev(`const i = document.querySelector('input[type="search"], .command-search input, [role="dialog"] input'); return !!i`)
  log('Command Search opens', s)
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 1`)

  // Narrow: the switcher turns into one dropdown rather than clipping.
  await sizeTo(760, 600)
  const nrw = await head()
  const dd = await app.ev(`return { menuBtn: !!document.querySelector('[aria-label="Studio"]'), over: document.querySelector('.header-row1').scrollWidth > document.querySelector('.header-row1').clientWidth }`)
  log('760 px: switcher present (segmented or dropdown), row 1 not clipped', (nrw.swVisible || dd.menuBtn) && !dd.over, { nrw, dd })
  await app.shot(path.join(shotsDir, '162-SH2-narrow-760.png'))
} catch (e) {
  log('script', false, String(e))
} finally {
  if (app) await app.stop()
}
console.log(JSON.stringify({ failed: out.filter((o) => !o.pass).map((o) => o.name) }))
