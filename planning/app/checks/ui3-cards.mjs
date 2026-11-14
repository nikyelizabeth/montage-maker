// check: oneoff owner=ui3-cards retire-after=never
// UI-3 in-app checks: Media cards (views, size slider, no filter dropdown on the card, filter via menu and Inspector).
//   node planning/app/checks/ui3-cards.mjs   (after npm run build)
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = []
const log = (name, pass, detail) => {
  out.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}
let app
try {
  app = await startFresh({ port: 9386 })
  const panels = ['images/photo01.png', 'videos/clip01.mp4', 'images/photo02.png', 'videos/clip02.mp4'].map((media, i) => ({
    rect: { x: (i % 2) * 0.5, y: Math.floor(i / 2) * 0.5, w: 0.5, h: 0.5 },
    media
  }))
  const file = await app.makeProject({ name: 'ui3', resolution: '1280x720', fps: 30, sceneLength: 3, panels })
  await app.open(file)
  await wait(2500)
  const sizeTo = async (w, h) => {
    await app.ev(`window.resizeTo(${w}, ${h}); return 1`)
    await wait(900)
  }
  const click = (sel, text) =>
    app.ev(`const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => x.textContent.trim().startsWith(${JSON.stringify(text)}) || x.getAttribute('aria-label')?.startsWith(${JSON.stringify(text)})); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  await click('.view-tabs button', 'Montage')
  await click('.mode-switch button', 'Advanced')
  await wait(900)

  const setView = (v) =>
    app.ev(`const s = document.querySelector('select[aria-label="Media view"]'); if (!s) return false; const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, ${JSON.stringify(v)}); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return true`)

  for (const [w, h] of [[1280, 720], [1920, 1080]]) {
    await sizeTo(w, h)
    for (const v of ['comfortable', 'compact', 'detailed', 'list']) {
      const ok = await setView(v)
      const s = await app.ev(`
const cards = [...document.querySelectorAll('.library .card')];
const c = cards[0];
const r = c?.getBoundingClientRect();
return { n: cards.length, selects: document.querySelectorAll('.library .card select').length, w: Math.round(r?.width ?? 0), h: Math.round(r?.height ?? 0), name: c?.querySelector('.name')?.innerText, overflow: c ? c.scrollHeight > c.clientHeight + 1 : null, badges: !!c?.querySelector('.dur-badge') && !!c?.querySelector('.st-used') }`)
      log(`${v} at ${w}: cards render, no dropdown on the face, badges present, no overflow`, ok && s.n > 0 && s.selects === 0 && s.badges && !s.overflow, s)
      await app.shot(path.join(shotsDir, `162-ui3-${v}-${w}.png`))
    }
  }

  // Selection -> Inspector Media item -> change filter -> Detailed card shows it.
  await sizeTo(1920, 1080)
  await setView('detailed')
  await app.ev(`document.querySelector('.library .card .thumb').click(); await new Promise((r) => setTimeout(r, 700)); return 1`)
  await click('.inspector-tabs [role=tab]', 'Media')
  const insp = await app.ev(`const i = document.querySelector('.inspector'); const sec = i?.querySelector('[data-section=mediaItem]'); return { kind: i?.dataset.kind, has: !!sec, filter: !!sec?.querySelector('select[aria-label=Filter]'), len: !!sec?.querySelector('input[aria-label="Length in seconds"]') }`)
  log('Inspector shows Media item with Filter and Length for the selected card', insp.has && insp.filter && insp.len, insp)
  await app.shot(path.join(shotsDir, '162-ui3-inspector-1920.png'))
  await app.ev(`const s = document.querySelector('[data-section=mediaItem] select[aria-label=Filter]'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, 'sepia'); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return 1`)
  const after = await app.ev(`return document.querySelector('.library .card .meta')?.innerText`)
  log('Filter set in the Inspector shows on the card (same store field)', /Sepia/.test(after ?? ''), after)

  // Right-click menu: Filter submenu exists.
  await app.ev(`const c = document.querySelector('.library .card'); c.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 400, clientY: 300 })); await new Promise((r) => setTimeout(r, 600)); return 1`)
  const menu = await app.ev(`const t = document.body.innerText; return { filter: t.includes('Filter…'), natural: t.includes('Use natural length'), remove: t.includes('Remove from project') }`)
  log('Right-click menu holds Filter…, Use natural length, Remove from project', menu.filter && menu.natural && menu.remove, menu)
  await app.shot(path.join(shotsDir, '162-ui3-menu-1920.png'))
} catch (e) {
  log('script', false, String(e))
} finally {
  if (app) await app.stop()
}
console.log(JSON.stringify({ failed: out.filter((o) => !o.pass).map((o) => o.name) }))
