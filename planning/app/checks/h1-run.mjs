// check: oneoff owner=h1-run retire-after=never
// H1: Preview vs export with the shared helper. Run: node planning/app/checks/h1-run.mjs
//  A  empty panel over two photos (background colour set)   B  two overlapping photos: before/after Bring forward / Send backward
//  C  duplicate of a panel with media + filter + opacity
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 600)}`) }
const small = (r) => ({ t: r.t, mean: r.meanAbsDiff, max: r.maxDiff, over8: r.pixelsOver8, preview: path.basename(r.previewPng), export: path.basename(r.exportPng) })
let app
try {
  app = await startFresh({ port: 9371 })
  rec('fresh instance + first-run steps', true, app.setupLog)
  const photos = ['images/photo01.png', 'images/photo02.png', 'images/photo03.png']

  // ---- A: an empty panel on top of two photos
  const fa = await app.makeProject({ name: 'a-empty', background: '#2a6f4f', panels: [
    { rect: { x: 0, y: 0, w: 0.6, h: 0.6 }, media: photos[0] },
    { rect: { x: 0.4, y: 0.4, w: 0.6, h: 0.6 }, media: photos[1] },
    { rect: { x: 0.3, y: 0.3, w: 0.4, h: 0.4 } }
  ] })
  await app.open(fa)
  const a = await app.compare({ t: 1, tag: 'a-empty' })
  rec('A: empty panel, whole frame Preview vs export', a.meanAbsDiff < 3, small(a))
  const ar = await app.compare({ t: 1, tag: 'a-empty-region', region: { x: 0.3, y: 0.3, w: 0.4, h: 0.4 }, exportFile: a.exportFile })
  rec('A: empty panel region only', ar.meanAbsDiff < 3, small(ar))
  const pa = app.pixel(a.previewPng, 0.5, 0.5)
  const pe = app.pixel(a.exportPng, 0.5, 0.5)
  rec('A: centre pixel is the background (#2a6f4f = 42,111,79) in both, within encoder rounding', pa.every((v, i) => Math.abs(v - pe[i]) <= 4) && Math.abs(pa[0] - 42) <= 4 && Math.abs(pe[1] - 111) <= 4, { preview: pa, export: pe })

  // ---- B: two overlapping photos, reorder
  const fb = await app.makeProject({ name: 'b-overlap', panels: [
    { rect: { x: 0, y: 0, w: 0.6, h: 0.6 }, media: photos[0] },
    { rect: { x: 0.4, y: 0.4, w: 0.6, h: 0.6 }, media: photos[1] }
  ] })
  await app.open(fb)
  const restack = async (how) => app.ev(`
const sc = window.__mmPreview.project.arrangement.scenes[0];
const r = await window.__mmOps.apply({ v: 1, label: 'h1 restack', ops: [{ id: 'r', op: 'panel.restack', args: { scene: sc.id, panel: sc.panels[0].id, how: ${JSON.stringify(how)} } }] }, 'user');
await new Promise((r) => setTimeout(r, 800));
return { ok: r?.ok ?? r, z: window.__mmPreview.project.arrangement.scenes[0].panels.map((q) => q.z ?? null) };`)
  const b0 = await app.compare({ t: 1, tag: 'b-before', region: { x: 0.4, y: 0.4, w: 0.2, h: 0.2 } })
  rec('B: overlap, original order (overlap region)', b0.meanAbsDiff < 3, small(b0))
  const px0 = app.pixel(b0.previewPng, 0.5, 0.5)
  const fwd = await restack('forward')
  const b1 = await app.compare({ t: 1, tag: 'b-forward', region: { x: 0.4, y: 0.4, w: 0.2, h: 0.2 } })
  const px1 = app.pixel(b1.previewPng, 0.5, 0.5)
  rec('B: Bring forward (panel 1 over panel 2): Preview == export, and the overlap changed', b1.meanAbsDiff < 3 && JSON.stringify(px0) !== JSON.stringify(px1), { ...small(b1), fwd, before: px0, after: px1 })
  const bk = await restack('backward')
  const b2 = await app.compare({ t: 1, tag: 'b-backward', region: { x: 0.4, y: 0.4, w: 0.2, h: 0.2 } })
  rec('B: Send backward (back to the original): Preview == export', b2.meanAbsDiff < 3, { ...small(b2), bk })
  const b3 = await app.compare({ t: 1, tag: 'b-whole', exportFile: b2.exportFile })
  rec('B: whole frame', b3.meanAbsDiff < 3, small(b3))

  // ---- C: duplicate of a panel with media + filter + opacity
  const fc = await app.makeProject({ name: 'c-dup', panels: [
    { rect: { x: 0, y: 0, w: 0.6, h: 0.6 }, media: photos[0] },
    { rect: { x: 0.35, y: 0.35, w: 0.5, h: 0.5 }, media: photos[2], filter: 'sepia', opacity: 0.6 }
  ] })
  await app.open(fc)
  const c0 = await app.compare({ t: 1, tag: 'c-before' })
  rec('C: before duplicating', c0.meanAbsDiff < 3, small(c0))
  const dup = await app.ev(`
const r = await window.__mmOps.apply({ v: 1, label: 'h1 dup', ops: [{ id: 'd', op: 'panel.duplicate', args: { panel: 1 } }] }, 'user');
await new Promise((r) => setTimeout(r, 1200));
const sc = window.__mmPreview.project.arrangement.scenes[0];
return { ok: r?.ok ?? r, panels: sc.panels.map((q) => ({ i: q.index, o: q.opacity ?? null, z: q.z ?? null, clips: q.clips.length, src: q.clips[0]?.sourceId ?? null })), rects: sc.layout.rects ?? sc.layout };`)
  rec('C: duplicate panel made', dup.panels?.length === 3, dup)
  const c1 = await app.compare({ t: 1, tag: 'c-after' })
  rec('C: after duplicating, Preview vs export', c1.meanAbsDiff < 3, small(c1))
  await app.shot(path.join(shotsDir, 'h1-final.png'))
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'h1-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
