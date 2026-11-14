// check: regression owner=qa163-kb retire-after=never
// QA-1.6.3: Ken Burns photo, Preview vs export. Run: node planning/app/checks/qa163-kb.mjs
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 500)}`) }
const small = (r) => ({ t: r.t, mean: r.meanAbsDiff, max: r.maxDiff, over8: r.pixelsOver8 })
let app
try {
  app = await startFresh({ port: 9375 })
  const file = await app.makeProject({ name: 'qakb', sceneLength: 3, background: '#2a6f4f', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  await app.open(file)
  const base = await app.compare({ t: 1, tag: 'qakb-base' })
  rec('baseline photo (control)', base.meanAbsDiff < 3, small(base))
  const add = await app.ev(`
const sc = window.__mmPreview.project.arrangement.scenes[0];
const pn = sc.panels[0];
const r = await window.__mmOps.apply({ v: 1, label: 'kb', ops: [{ id: 'kb1', op: 'kenburns.set', args: { scene: sc.id, panel: pn.id, id: pn.clips[0].id, x0: 0, y0: 0, w0: 1, h0: 1, x1: 0.3, y1: 0.2, w1: 0.5, h1: 0.5, easing: 'linear' } }] }, 'user');
await new Promise((r) => setTimeout(r, 800));
const c = window.__mmPreview.project.arrangement.scenes[0].panels[0].clips[0];
return { ok: r?.ok ?? r, err: r?.error ?? null, props: Object.keys(c.kf ?? {}) };`)
  rec('Ken Burns set through ops', (add.props?.length ?? 0) >= 4, add)
  for (const t of [0.2, 1.0, 1.8, 2.6]) {
    // exportShift: ffmpeg -ss at mid-frame returns the NEXT frame; ask for the frame's own start (KP).
    const r = await app.compare({ t, tag: `qakb-${String(t).replace('.', '_')}`, exportShift: -0.5 / 30 })
    rec(`Ken Burns Preview vs export at ${t}s`, r.meanAbsDiff < base.meanAbsDiff + 0.5, small(r))
  }
  await app.shot(path.join(shotsDir, 'qa163-kb-final.png'))
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'qa163-kb-results.json'), JSON.stringify(results, null, 1))
  process.exit(0)
}
