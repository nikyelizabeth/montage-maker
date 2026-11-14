// check: oneoff owner=k1d-run retire-after=never
// K1d: Preview vs export with picture keyframes (x, y, scale, rotation, opacity, crop). Run: node planning/app/checks/k1d-run.mjs
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 500)}`) }
const small = (r) => ({ t: r.t, mean: r.meanAbsDiff, max: r.maxDiff, over8: r.pixelsOver8 })
let app
try {
  app = await startFresh({ port: 9371 })
  const file = await app.makeProject({ name: 'k1d', sceneLength: 3, background: '#2a6f4f', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  await app.open(file)
  const keys = [
    ['x', 0, 0], ['x', 3, 0.15],
    ['y', 0, 0], ['y', 3, -0.1],
    ['scale', 0, 1], ['scale', 3, 0.6],
    ['rotation', 0, 0], ['rotation', 3, 20],
    ['opacity', 0, 1], ['opacity', 3, 0.7],
    ['cropX', 0, 0], ['cropX', 3, 0.1],
    ['cropW', 0, 1], ['cropW', 3, 0.8]
  ]
  const base = await app.compare({ t: 1, tag: 'k1d-base' })
  rec('baseline without keyframes', base.meanAbsDiff < 3, { ...small(base), px: [app.pixel(base.previewPng, 0.5, 0.5), app.pixel(base.exportPng, 0.5, 0.5)] })
  const add = await app.ev(`
const sc = window.__mmPreview.project.arrangement.scenes[0];
const pn = sc.panels[0];
const ops = ${JSON.stringify(keys)}.map(([prop, t, value], i) => ({ id: 'k' + i, op: 'keyframe.add', args: { kind: 'clip', scene: sc.id, panel: pn.id, id: pn.clips[0].id, prop, t, value, easing: 'linear' } }));
const r = await window.__mmOps.apply({ v: 1, label: 'k1d keys', ops }, 'user');
await new Promise((r) => setTimeout(r, 800));
const c = window.__mmPreview.project.arrangement.scenes[0].panels[0].clips[0];
return { ok: r?.ok ?? r, err: r?.error ?? null, props: Object.keys(c.kf ?? {}) };`)
  rec('keyframes added through ops', add.props?.length === 7, add)
  for (const t of [0.2, 0.7, 1.4, 2.0, 2.6]) {
    // exportShift: ffmpeg -ss at mid-frame returns the NEXT frame; ask for the frame's own start (KP).
    const r = await app.compare({ t, tag: `k1d-${String(t).replace('.', '_')}`, exportShift: -0.5 / 30 })
    rec(`Preview vs export at ${t}s`, r.meanAbsDiff < base.meanAbsDiff + 0.5, { ...small(r), px: [app.pixel(r.previewPng, 0.5, 0.5), app.pixel(r.exportPng, 0.5, 0.5)] })
  }
  await app.shot(path.join(shotsDir, '163-k1d-final.png'))
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, '163-k1d-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
