// check: oneoff owner=kp-shift retire-after=never
// KP: which export frame matches the Preview frame for a Ken Burns photo? Run: node planning/app/checks/kp-shift.mjs
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (name, detail) => { results.push({ name, detail }); console.log(`${name}  ${JSON.stringify(detail).slice(0, 400)}`) }
let app
try {
  app = await startFresh({ port: 9376 })
  const file = await app.makeProject({ name: 'kpshift', sceneLength: 3, background: '#2a6f4f', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  await app.open(file)
  await app.ev(`
const sc = window.__mmPreview.project.arrangement.scenes[0];
const pn = sc.panels[0];
await window.__mmOps.apply({ v: 1, label: 'kb', ops: [{ id: 'kb1', op: 'kenburns.set', args: { scene: sc.id, panel: pn.id, id: pn.clips[0].id, x0: 0, y0: 0, w0: 1, h0: 1, x1: 0.3, y1: 0.2, w1: 0.5, h1: 0.5, easing: 'linear' } }] }, 'user');
await new Promise((r) => setTimeout(r, 800));
return 1;`)
  const exp = await app.exportClip('kpshift')
  for (const t of [0.2, 1.0]) {
    for (const k of [0, -1, -2, -3]) {
      const r = await app.compare({ t, tag: `kpshift-${String(t).replace('.', '_')}-${-k}`, exportFile: exp, exportShift: k / 30 })
      rec(`t=${t} shiftFrames=${k}`, { mean: r.meanAbsDiff, over8: r.pixelsOver8 })
    }
  }
} catch (e) {
  rec('script error', String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'kp-shift-results.json'), JSON.stringify(results, null, 1))
  process.exit(0)
}
