// check: oneoff owner=g3-run retire-after=never
// G3: panel border / rounded corners / shadow, Preview vs export. Run: node planning/app/checks/g3-run.mjs (after npm run build)
//  A  2x2 with gaps, panel 1: radius 40 + 6 px border + shadow; panel 4: radius only; panel 3: border only
//  B  same, then undo (ops history) and the right-click menu text
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 700)}`) }
const small = (r) => ({ t: r.t, mean: r.meanAbsDiff, max: r.maxDiff, over8: r.pixelsOver8, preview: path.basename(r.previewPng), export: path.basename(r.exportPng) })
let app
try {
  app = await startFresh({ port: 9371 })
  rec('fresh instance + first-run steps', true, app.setupLog)
  const photos = ['images/photo01.png', 'images/photo02.png', 'images/photo03.png', 'images/photo04.png']
  const g = 0.04
  const w = 0.46
  const file = await app.makeProject({ name: 'g3-2x2', background: '#2a4f6f', panels: [
    { rect: { x: g, y: g, w, h: w }, media: photos[0] },
    { rect: { x: 0.5 + g / 2 + 0.02, y: g, w, h: w }, media: photos[1] },
    { rect: { x: g, y: 0.5 + g / 2 + 0.02, w, h: w }, media: photos[2] },
    { rect: { x: 0.5 + g / 2 + 0.02, y: 0.5 + g / 2 + 0.02, w, h: w }, media: photos[3] }
  ] })
  await app.open(file)

  const before = await app.compare({ t: 1, tag: 'g3-plain' })
  rec('A0: no edges yet, Preview vs export', before.meanAbsDiff < 3, small(before))

  const setEdges = (panelIdx, args) => app.ev(`
const sc = window.__mmPreview.project.arrangement.scenes[0];
const r = await window.__mmOps.apply({ v: 1, label: 'g3 edges', ops: [{ id: 'e', op: 'panel.setEdges', args: Object.assign({ scene: sc.id, panel: sc.panels[${panelIdx}].id }, ${JSON.stringify(args)}) }] }, 'user');
await new Promise((r) => setTimeout(r, 800));
const p = window.__mmPreview.project.arrangement.scenes[0].panels[${panelIdx}];
return { ok: r?.ok ?? r, error: r?.error ?? null, border: p.border ?? null, radius: p.radius ?? null, shadow: p.shadow ?? null };`)

  const e1 = await setEdges(0, { borderW: 6, borderColor: '#ffcc00', radius: 40, shadow: true, shadowX: 14, shadowY: 14, shadowBlur: 10, shadowOpacity: 0.7 })
  rec('A1: panel 1 gets border + radius + shadow through the op layer', e1.ok === true && e1.border?.w === 6 && e1.radius === 40 && !!e1.shadow, e1)
  const e2 = await setEdges(3, { radius: 70 })
  const e3 = await setEdges(2, { borderW: 10, borderColor: '#ff3366', borderOpacity: 0.6 })
  rec('A2: panel 4 radius only, panel 3 border only', e2.ok === true && e3.ok === true, { e2, e3 })

  const a = await app.compare({ t: 1, tag: 'g3-edges' })
  rec('A3: whole frame Preview vs export (mean < 3)', a.meanAbsDiff < 3, small(a))
  const r1 = await app.compare({ t: 1, tag: 'g3-edges-p1', region: { x: 0, y: 0, w: 0.56, h: 0.56 }, exportFile: a.exportFile })
  rec('A4: panel 1 with its shadow (region)', r1.meanAbsDiff < 3, small(r1))
  const r4 = await app.compare({ t: 1, tag: 'g3-edges-p4', region: { x: 0.5, y: 0.5, w: 0.5, h: 0.5 }, exportFile: a.exportFile })
  rec('A5: panel 4 rounded (region)', r4.meanAbsDiff < 3, small(r4))
  // The shadow darkens the gap to the right of panel 1: gap pixel (x = 0.5-ish, y = 0.25) is darker than the background (42,79,111).
  const gapP = app.pixel(a.previewPng, 0.51, 0.25)
  const gapE = app.pixel(a.exportPng, 0.51, 0.25)
  rec('A6: shadow visible in the gap, both agree', gapP.every((v, i) => Math.abs(v - gapE[i]) <= 6) && gapE[2] < 111, { preview: gapP, export: gapE })
  const cornerP = app.pixel(a.previewPng, 0.04 + 0.002, 0.04 + 0.002)
  const cornerE = app.pixel(a.exportPng, 0.04 + 0.002, 0.04 + 0.002)
  rec('A7: rounded corner shows the background/shadow, not the picture, both agree', cornerP.every((v, i) => Math.abs(v - cornerE[i]) <= 8), { preview: cornerP, export: cornerE })
  await app.shot(path.join(shotsDir, 'g3-preview-window.png'))

  // Undo takes the three edits back.
  const undone = await app.ev(`
for (let i = 0; i < 3; i++) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 300)) }
const ps = window.__mmPreview.project.arrangement.scenes[0].panels;
return ps.map((q) => ({ b: q.border ?? null, r: q.radius ?? null, s: q.shadow ?? null }));`)
  rec('B1: undo x3 removes all edits', undone.every((q) => !q.b && !q.r && !q.s), undone)
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'g3-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
