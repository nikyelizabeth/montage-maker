// check: oneoff owner=ui4-toolbar retire-after=never
// UI-4 in-app checks: Media toolbar groups and empty state.
//   node planning/app/checks/ui4-toolbar.mjs   (after npm run build)
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = []
const log = (name, pass, detail) => {
  out.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}
let app
try {
  app = await startFresh({ port: 9387 })
  const sizeTo = async (w, h) => {
    await app.ev(`window.resizeTo(${w}, ${h}); return 1`)
    await wait(900)
  }
  const click = (sel, text) =>
    app.ev(`const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => x.textContent.trim().startsWith(${JSON.stringify(text)}) || x.getAttribute('aria-label')?.startsWith(${JSON.stringify(text)})); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  const modes = async () => {
    await click('.view-tabs button', 'Montage')
    await click('.mode-switch button', 'Advanced')
    await wait(900)
  }
  const spec = (media) => ({
    name: 'ui4',
    resolution: '1280x720',
    fps: 30,
    sceneLength: 3,
    panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, ...(media ? { media } : {}) }]
  })

  // Populated
  await app.open(await app.makeProject(spec('images/photo01.png')))
  await wait(2500)
  await modes()
  for (const [w, h] of [[1280, 720], [1920, 1080]]) {
    await sizeTo(w, h)
    const s = await app.ev(`
const L = document.querySelector('.library');
const g = (n) => !!L?.querySelector('[role=group][aria-label="' + n + '"]');
const hdr = L?.querySelector('.panel-header');
return { groups: ['Import', 'Find', 'Manage'].map(g), hOverflow: hdr ? hdr.scrollWidth > hdr.clientWidth + 1 : null, btns: [...L.querySelectorAll('.media-toolbar button')].map((b) => b.textContent.trim()) }`)
    log(`toolbar groups at ${w}, no horizontal overflow`, s.groups.every(Boolean) && !s.hOverflow, s)
    await app.shot(path.join(shotsDir, `162-ui4-toolbar-${w}.png`))
  }

  // Empty
  await click('.library .media-toolbar button', 'Clear')
  await wait(900)
  for (const [w, h] of [[1280, 720], [1920, 1080]]) {
    await sizeTo(w, h)
    const s = await app.ev(`
const e = document.querySelector('.library .media-empty');
return { has: !!e, title: e?.querySelector('h3')?.innerText, btns: [...(e?.querySelectorAll('button') ?? [])].map((b) => b.textContent.trim()) }`)
    log(`empty state at ${w}`, s.has && /^start with your media$/i.test(s.title ?? '') && s.btns.includes('Import Media'), s)
    await app.shot(path.join(shotsDir, `162-ui4-empty-${w}.png`))
  }
} catch (e) {
  log('script', false, String(e))
} finally {
  if (app) await app.stop()
}
console.log(JSON.stringify({ failed: out.filter((o) => !o.pass).map((o) => o.name) }))
