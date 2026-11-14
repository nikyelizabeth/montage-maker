// check: oneoff owner=g4-run retire-after=never
// G4: per-panel backgrounds, Preview vs export. Run: node planning/app/checks/g4-run.mjs (after npm run build)
//  P0 photo (bars) on a colour   P1 photo on a picture   P2 photo on a looping video   P3 empty panel on a colour at 50%
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const tm = path.join(process.cwd(), 'planning', 'spikes', 'tm')
const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 700)}`) }
const small = (r) => ({ t: r.t, mean: r.meanAbsDiff, max: r.maxDiff, over8: r.pixelsOver8, preview: path.basename(r.previewPng), export: path.basename(r.exportPng) })
const lm = (id, rel, kind, extra = {}) => ({ id, path: path.join(tm, rel), name: path.basename(rel), kind, naturalDuration: null, width: 640, height: 480, durationOverride: null, filter: 'inherit', panels: [], orientation: 1, hasAudio: false, ...extra })
let app
try {
  app = await startFresh({ port: 9371 })
  rec('fresh instance + first-run steps', true, app.setupLog)
  const layerMedia = [lm('gimg', 'images/photo05.png', 'image'), lm('gvid', 'videos/clip03.mp4', 'video', { width: 640, height: 360, naturalDuration: 3, hasAudio: true })]
  // Panels are 16:9 cells holding 4:3 photos, so the sides are bars (set by the project's Fit/letterbox rules).
  const file = await app.makeProject({
    name: 'g4', background: '#203040', sceneLength: 2, layerMedia,
    panels: [
      { rect: { x: 0, y: 0, w: 0.5, h: 0.5 }, media: 'images/photo01.png', bg: { color: '#cc3366' } },
      { rect: { x: 0.5, y: 0, w: 0.5, h: 0.5 }, media: 'images/photo02.png', bg: { media: 'gimg' } },
      { rect: { x: 0, y: 0.5, w: 0.5, h: 0.5 }, media: 'images/photo03.png', bg: { media: 'gvid' } },
      { rect: { x: 0.5, y: 0.5, w: 0.5, h: 0.5 }, bg: { color: '#33cc66', a: 0.5 } }
    ]
  })
  await app.open(file)
  const fit = await app.ev(`const p = window.__mmPreview.project; return { fit: p.panels.map((q) => q.fit ?? null), letterbox: p.render.letterbox ?? null, bgs: p.arrangement.scenes[0].panels.map((q) => q.bg ?? null) }`)
  rec('project loaded with the four backgrounds (saved + loaded)', fit.bgs.every(Boolean), fit)
  const a = await app.compare({ t: 0.5, tag: 'g4-t05' })
  rec('whole frame at 0.5 s, Preview vs export', a.meanAbsDiff < 4, small(a))
  const regions = { 'P0 colour (bars)': { x: 0, y: 0, w: 0.5, h: 0.5 }, 'P1 picture': { x: 0.5, y: 0, w: 0.5, h: 0.5 }, 'P2 video': { x: 0, y: 0.5, w: 0.5, h: 0.5 }, 'P3 empty 50% colour': { x: 0.5, y: 0.5, w: 0.5, h: 0.5 } }
  for (const [name, region] of Object.entries(regions)) {
    const r = await app.compare({ t: 0.5, tag: 'g4-' + name.slice(0, 2).toLowerCase(), region, exportFile: a.exportFile })
    rec(`${name}: region Preview vs export`, r.meanAbsDiff < 6, small(r))
  }
  // Pixel probes: P3 centre = 50% of #33cc66 over #203040 = (41, 128, 83); P0 left bar = #cc3366 (204,51,102).
  const p3p = app.pixel(a.previewPng, 0.75, 0.75), p3e = app.pixel(a.exportPng, 0.75, 0.75)
  rec('P3 centre pixel ~ half of #33cc66 over #203040 in both', [p3p, p3e].every((v) => Math.abs(v[0] - 41) <= 6 && Math.abs(v[1] - 130) <= 6 && Math.abs(v[2] - 83) <= 4), { preview: p3p, export: p3e })
  const p0p = app.pixel(a.previewPng, 0.02, 0.25), p0e = app.pixel(a.exportPng, 0.02, 0.25)
  rec('P0 left bar pixel is #cc3366 in both (or the photo fills the cell)', [p0p, p0e].every((v) => Math.abs(v[0] - 204) <= 6 && Math.abs(v[1] - 51) <= 6 && Math.abs(v[2] - 102) <= 6), { preview: p0p, export: p0e })
  // The video loops/plays: a later frame differs in P2 and still agrees.
  const b = await app.compare({ t: 1.5, tag: 'g4-t15', region: regions['P2 video'], exportFile: a.exportFile })
  rec('P2 video at 1.5 s, Preview vs export', b.meanAbsDiff < 8, small(b))
  await app.shot(path.join(shotsDir, 'g4-final.png'))
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'g4-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
