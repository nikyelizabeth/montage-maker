// check: oneoff owner=ui8-export retire-after=never
// UI-8 in-app checks: Inspector Export = summary + link; export dialog holds Size/FPS/Quality/Several videos; Quick step 5 holds them too.
//   node planning/app/checks/ui8-export.mjs   (after npm run build)
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = []
const log = (name, pass, detail) => {
  out.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}
let app
try {
  app = await startFresh({ port: 9385 })
  const file = await app.makeProject({
    name: 'ui8',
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
  const click = (sel, text) =>
    app.ev(`const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => x.textContent.trim().startsWith(${JSON.stringify(text)}) || x.getAttribute('aria-label')?.startsWith(${JSON.stringify(text)})); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith('Montage')); b?.click(); await new Promise((r) => setTimeout(r, 500)); return 1`)
  await click('.mode-switch button', 'Advanced')
  await wait(900)

  for (const [w, h] of [[1280, 720], [1920, 1080]]) {
    await sizeTo(w, h)
    await click('.inspector-tabs [role=tab]', 'Export')
    const s = await app.ev(`
const i = document.querySelector('.inspector');
const b = i.querySelector('.inspector-body');
return { sections: [...i.querySelectorAll('[data-section]')].map((x) => x.dataset.section), selects: b.querySelectorAll('select').length, button: [...b.querySelectorAll('button')].some((x) => x.textContent.includes('Open export settings')), text: b.innerText.slice(0, 200) }`)
    log(`Inspector Export at ${w}: summary + link, no fps/quality selects`, s.sections.includes('exportSummary') && !s.sections.includes('output') && s.selects === 0 && s.button, s)
    await app.shot(path.join(shotsDir, `162-ui8-inspector-${w}.png`))
  }

  const opened = await click('.inspector-body button', 'Open export settings')
  await wait(800)
  const d = await app.ev(`
const t = document.body.innerText;
return { open: !!document.querySelector('[role=dialog]'), size: !!document.querySelector('select[aria-label=Size]'), fps: !!document.querySelector('select[aria-label="Frame rate"]'), batch: t.includes('Videos to make') && t.includes('Randomize order'), hdr: t.includes('HDR') }`)
  log('Link opens the export dialog with Size, Frame rate, Several videos (and HDR in Advanced)', opened && d.size && d.fps && d.batch && d.hdr, d)
  await app.shot(path.join(shotsDir, '162-ui8-dialog-1920.png'))
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return 1`)

  await click('.mode-switch button', 'Quick')
  await wait(900)
  await sizeTo(1280, 720)
  const q = await app.ev(`
const sec = document.querySelector('[data-section=output]');
const t = sec?.innerText ?? '';
const more = document.querySelector('[data-section=quickAdvanced]')?.innerText ?? '';
return { has: !!sec, size: t.includes('Size'), fps: t.includes('FPS'), quality: t.includes('Quality'), batch: t.includes('Videos to make'), moreHasBatch: more.includes('Videos to make') }`)
  log('Quick step 5 holds Size, FPS, Quality and Several videos; More options no longer does', q.has && q.size && q.fps && q.quality && q.batch && !q.moreHasBatch, q)
  await app.ev(`document.querySelector('[data-section=output]')?.scrollIntoView(); return 1`)
  await wait(300)
  await app.shot(path.join(shotsDir, '162-ui8-quick-1280.png'))
} catch (e) {
  log('script', false, String(e))
} finally {
  if (app) await app.stop()
}
console.log(JSON.stringify({ failed: out.filter((o) => !o.pass).map((o) => o.name) }))
