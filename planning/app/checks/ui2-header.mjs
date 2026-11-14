// check: oneoff owner=ui2-header retire-after=never
// UI-2 in-app checks: header height <= 56 px, More menu holds what does not fit, active tab marking, menu look. After `npm run build`:
//   node planning/app/checks/ui2-header.mjs
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = []
const log = (name, pass, detail) => {
  out.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}
let app
try {
  app = await startFresh({ port: 9383 })
  const file = await app.makeProject({
    name: 'ui2',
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
const rows = [...h.children].map((c) => Math.round(c.getBoundingClientRect().height));
const more = !!h.querySelector('.more-btn');
const tools = [...h.querySelectorAll('[data-tool]')].map((b) => b.dataset.tool);
return { w: innerWidth, height: Math.round(r.height), rows, more, tools, scrollW: h.scrollWidth, clientW: h.clientWidth }`)
  const clickTab = (label) =>
    app.ev(`const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith(${JSON.stringify(label)})); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 700)); return true`)

  for (const [w, h] of [[1280, 720], [1920, 1080], [1000, 700]]) {
    await sizeTo(w, h)
    await clickTab('Montage')
    const m = await head()
    log(`header <= 56 px, montage @${w}`, m.height <= 56 && m.scrollW <= m.clientW, m)
    await app.shot(path.join(shotsDir, `162-UI2-montage-${w}.png`))
    await clickTab('Library')
    const l = await head()
    log(`header <= 56 px, library @${w}`, l.height <= 56 && l.scrollW <= l.clientW, l)
    await app.shot(path.join(shotsDir, `162-UI2-library-${w}.png`))
  }

  await sizeTo(1000, 700)
  await clickTab('Montage')
  const more = await app.ev(`
const b = document.querySelector('.more-btn'); if (!b) return { hasMore: false };
b.click(); await new Promise((r) => setTimeout(r, 400));
const items = [...document.querySelectorAll('[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]')].map((x) => x.textContent.trim());
return { hasMore: true, items }`)
  log('More menu opens with the items that did not fit', more.hasMore && more.items?.length > 0, more)
  await app.shot(path.join(shotsDir, '162-UI2-more-1000.png'))
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 1`)

  await sizeTo(1280, 720)
  const active = await app.ev(`
const t = document.querySelector('.view-tabs button.active'); const m = document.querySelector('.mode-switch button.active'); const i = document.querySelector('.mode-switch button:not(.active)');
const cs = (e) => e && { bg: getComputedStyle(e).backgroundColor, border: getComputedStyle(e).borderTopWidth, shadow: getComputedStyle(e).boxShadow !== 'none' };
return { tab: t?.textContent.trim(), tabCurrent: t?.getAttribute('aria-current'), tabStyle: cs(t), mode: m?.textContent.trim(), modeStyle: cs(m), inactiveMode: cs(i) }`)
  log('active tab and mode are marked', active.tabCurrent === 'page' && active.tabStyle?.shadow && active.modeStyle?.shadow && active.inactiveMode?.border === '1px', active)

  const menu = await app.ev(`
const b = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.trim().startsWith('Timeline')); if (!b) return { clip: false };
b.click(); await new Promise((r) => setTimeout(r, 400));
const items = [...document.querySelectorAll('.menu button')].map((x) => Math.round(x.getBoundingClientRect().height));
const dis = [...document.querySelectorAll('.menu button:disabled')].map((x) => getComputedStyle(x).opacity);
return { clip: true, minItem: Math.min(...items), disabledOpacity: dis[0] ?? null }`)
  log('menu items >= 28 px; disabled at 60%', menu.clip && menu.minItem >= 28 && (menu.disabledOpacity === null || menu.disabledOpacity === '0.6'), menu)
  await app.shot(path.join(shotsDir, '162-UI2-menu-clip.png'))
} catch (e) {
  log('script', false, String(e))
} finally {
  if (app) await app.stop()
}
console.log(JSON.stringify({ failed: out.filter((o) => !o.pass).map((o) => o.name) }))
