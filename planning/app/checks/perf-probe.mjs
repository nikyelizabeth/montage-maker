// check: oneoff owner=perf-probe retire-after=never
// PERF probe: build the heavy project, open it, report load facts and the timeline DOM. Run: node planning/app/checks/perf-probe.mjs
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'
import { buildHeavy } from './lib/heavy.mjs'

const app = await startFresh({ port: 9373 })
try {
  const t0 = Date.now()
  const h = await buildHeavy(app)
  console.log('built', JSON.stringify(h).slice(0, 200), Date.now() - t0, 'ms')
  const t1 = Date.now()
  await app.open(h.file)
  console.log('opened in', Date.now() - t1, 'ms')
  await new Promise((r) => setTimeout(r, 4000))
  const info = await app.ev(`
const e = window.__mmPreview;
const sc = document.querySelector('[tabindex]');
const cs = [...document.querySelectorAll('canvas')].map((c) => { const r = c.getBoundingClientRect(); return [c.width, c.height, Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height), c.className]; });
return { scenes: e.project.arrangement.scenes.length, dur: e.getState().duration, canvases: cs, keys: Object.keys(localStorage).filter((k) => /tl|time|mm-/i.test(k)).map((k) => k + '=' + localStorage.getItem(k).slice(0, 60)), title: document.title };`)
  console.log(JSON.stringify(info, null, 1))
  await app.shot(path.join(shotsDir, 'perf-probe.png'))
} catch (e) {
  console.log('ERR', String(e?.stack ?? e))
} finally {
  await app.stop()
  process.exit(0)
}
