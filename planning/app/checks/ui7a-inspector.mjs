// check: oneoff owner=ui7a-inspector retire-after=never
// UI-7a in-app checks: Inspector categories, search, pin, reveal of another category's section, state kept. After `npm run build`:
//   node planning/app/checks/ui7a-inspector.mjs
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
    name: 'ui7a',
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
    await app.ev(`window.resizeTo(${w}, ${h}); return 1`)
    await wait(900)
  }
  await app.ev(`const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith('Montage')); b?.click(); await new Promise((r) => setTimeout(r, 500)); return 1`)
  await app.ev(`const b = [...document.querySelectorAll('.mode-switch button')].find((x) => x.textContent.trim().startsWith('Advanced')); b?.click(); await new Promise((r) => setTimeout(r, 900)); return 1`)
  await sizeTo(1280, 720)

  const state = () =>
    app.ev(`
const i = document.querySelector('.inspector'); if (!i) return { present: false };
const tabs = [...i.querySelectorAll('[role=tab]')].map((t) => t.textContent.trim());
const active = i.querySelector('[role=tab][aria-selected=true]')?.textContent.trim();
const sections = [...i.querySelectorAll('[data-section]')].map((s) => s.dataset.section);
return { present: true, kind: i.dataset.kind, tabs, active, sections, search: i.querySelector('.inspector-search').value }`)
  const click = (sel, text) =>
    app.ev(`const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => x.textContent.trim().startsWith(${JSON.stringify(text)}) || x.getAttribute('aria-label')?.startsWith(${JSON.stringify(text)})); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 500)); return true`)

  let s = await state()
  log('Inspector shown with project categories when nothing is selected', s.present && s.kind === 'none' && s.tabs.includes('General') && s.tabs.includes('Export'), s)
  await app.shot(path.join(shotsDir, '162-UI7a-general-1280.png'))

  await click('.inspector-tabs [role=tab]', 'Audio')
  s = await state()
  log('Audio category shows the Sound section', s.active === 'Audio' && s.sections.includes('sound'), s)

  await click('.inspector-pin', 'Pin')
  s = await state()
  log('Pinning adds a Pinned tab', s.tabs[0] === '★ Pinned', s)

  await app.ev(`const e = document.querySelector('.inspector-search'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(e, 'fps'); e.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return 1`)
  s = await state()
  log('Search finds the Export settings section across categories', s.search === 'fps' && s.sections.includes('output'), s)
  await app.shot(path.join(shotsDir, '162-UI7a-search-1280.png'))

  await app.ev(`const e = document.querySelector('.inspector-search'); e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return 1`)
  await app.ev(`window.dispatchEvent(new CustomEvent('mm:inspector-show', { detail: { id: 'layout', handled: false } })); await new Promise((r) => setTimeout(r, 700)); return 1`)
  s = await state()
  log('Asking for the Layout section switches to its category', s.active === 'Layout' && s.sections.includes('layout'), s)

  await sizeTo(1920, 1080)
  s = await state()
  log('State kept after resize', s.active === 'Layout', s)
  await app.shot(path.join(shotsDir, '162-UI7a-layout-1920.png'))

  // Keyboard: arrow keys move between category tabs.
  await app.ev(`document.querySelector('.inspector-tabs [aria-selected=true]').focus(); document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return 1`)
  s = await state()
  log('ArrowRight moves to the next category', s.active !== 'Layout', s)
} catch (e) {
  log('script', false, String(e))
} finally {
  if (app) await app.stop()
}
console.log(JSON.stringify({ failed: out.filter((o) => !o.pass).map((o) => o.name) }))
