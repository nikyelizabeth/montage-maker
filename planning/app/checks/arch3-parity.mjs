// check: oneoff owner=arch3-parity retire-after=never
// ARCH-3 Preview/Export parity (in-app). Run after `npm run build`:  node planning/app/checks/arch3-parity.mjs
// Uses the H1 helper (checks/lib/fresh.mjs): Preview frame at t vs the exported file's frame at t, on the isolated test instance.
// Criterion (H1, unchanged): meanAbsDiff < 3 (0..255) over the compared region. maxDiff and pixelsOver8 are recorded, not gated.
// Audio parity is NOT checked here (see docs/benchmarks/parity-results.md).
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const require = createRequire(import.meta.url)
const ffprobe = require('ffprobe-static').path
const tm = path.join(process.cwd(), 'planning', 'spikes', 'tm')

const probe = (file) => {
  const out = execFileSync(ffprobe, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', file], { encoding: 'utf8' })
  const j = JSON.parse(out)
  return { width: j.streams[0].width, height: j.streams[0].height, naturalDuration: Number(j.format.duration) }
}

const results = []
const rec = (name, pass, detail) => {
  results.push({ name, pass, detail })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 400)}`)
}
const small = (r) => ({ t: r.t, mean: r.meanAbsDiff, max: r.maxDiff, over8: r.pixelsOver8 })
const photos = ['images/photo01.png', 'images/photo02.png', 'images/photo03.png']
const clip = 'videos/clip01.mp4'
const videoInfo = probe(path.join(tm, clip))

let app
try {
  app = await startFresh({ port: 9371 })
  rec('fresh instance', true, 'ok')

  // P1: photos with an empty panel on top (H1 A)
  const p1 = await app.makeProject({ name: 'arch3-p1-empty', background: '#2a6f4f', panels: [
    { rect: { x: 0, y: 0, w: 0.6, h: 0.6 }, media: photos[0] },
    { rect: { x: 0.4, y: 0.4, w: 0.6, h: 0.6 }, media: photos[1] },
    { rect: { x: 0.3, y: 0.3, w: 0.4, h: 0.4 } }
  ] })
  await app.open(p1)
  const r1 = await app.compare({ t: 1, tag: 'arch3-p1' })
  rec('P1 photos + empty panel, whole frame', r1.meanAbsDiff < 3, small(r1))

  // P2: overlapping photos, second panel on top
  const p2 = await app.makeProject({ name: 'arch3-p2-overlap', panels: [
    { rect: { x: 0, y: 0, w: 0.6, h: 0.6 }, media: photos[0] },
    { rect: { x: 0.4, y: 0.4, w: 0.6, h: 0.6 }, media: photos[1] }
  ] })
  await app.open(p2)
  const r2 = await app.compare({ t: 1, tag: 'arch3-p2', region: { x: 0.4, y: 0.4, w: 0.2, h: 0.2 } })
  rec('P2 overlap region', r2.meanAbsDiff < 3, small(r2))

  // P3: duplicate panel with filter and opacity (H1 C)
  const p3 = await app.makeProject({ name: 'arch3-p3-filter', panels: [
    { rect: { x: 0, y: 0, w: 0.6, h: 0.6 }, media: photos[0] },
    { rect: { x: 0.35, y: 0.35, w: 0.5, h: 0.5 }, media: photos[2], filter: 'sepia', opacity: 0.6 }
  ] })
  await app.open(p3)
  const r3 = await app.compare({ t: 1, tag: 'arch3-p3' })
  rec('P3 sepia + opacity 0.6, whole frame', r3.meanAbsDiff < 3, small(r3))

  // P4: one video clip at 1.0 s (video frame parity; natural size from ffprobe)
  const p4 = await app.makeProject({ name: 'arch3-p4-video', resolution: '1280x720', fps: 30, sceneLength: 3, panels: [
    { rect: { x: 0, y: 0, w: 1, h: 1 }, media: clip, mediaInfo: { ...videoInfo, kind: 'video' } }
  ] })
  await app.open(p4)
  // `ffmpeg -ss` at a frame's middle returns the NEXT frame (KP-keyframe-parity), so the export is grabbed half a frame earlier
  // (exportShift) to hit the same frame number as the Preview. The unshifted grab (the old harness) is recorded for information only.
  const r4 = await app.compare({ t: 1, tag: 'arch3-p4', exportShift: -0.5 / 30 })
  rec('P4 video clip frame at 1.0 s, whole frame (same frame number)', r4.meanAbsDiff < 3, { ...small(r4), mediaInfo: videoInfo })
  const r4late = await app.compare({ t: 1, tag: 'arch3-p4-late', exportFile: r4.exportFile })
  rec('P4b same export grabbed one frame late (information: the old harness grab)', r4late.meanAbsDiff < 3, small(r4late))
  // VOR fixtures (docs/benchmarks/parity-fixtures.json): one photo with the registered look; 'needs-harness' ones are listed as open.
  const vor = JSON.parse(readFileSync(path.join(process.cwd(), 'docs', 'benchmarks', 'parity-fixtures.json'), 'utf8'))
  for (const [id, f] of Object.entries(vor.fixtures)) {
    if (f.harness !== 'ready' || f.existing || !f.filter) continue
    const pv = await app.makeProject({ name: `arch3-vor-${id}`, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: vor.photo, filter: f.filter }] })
    await app.open(pv)
    const rv = await app.compare({ t: 1, tag: `arch3-vor-${id}` })
    rec(`VOR ${id}`, rv.meanAbsDiff < 3, small(rv))
  }
  const open = Object.entries(vor.fixtures).filter(([, f]) => f.harness !== 'ready').map(([id]) => id)
  rec('VOR fixtures still needing harness support (information)', true, { count: open.length, ids: open })
  await app.shot(path.join(shotsDir, 'arch3-parity-final.png'))
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'arch3-parity-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
