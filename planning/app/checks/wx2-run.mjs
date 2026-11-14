// check: oneoff owner=wx2-run retire-after=never
// WX2: lossy / lossless / alpha / animated WebP in Preview vs export, CPU x264 and auto (GPU if present).
// Run: node planning/app/checks/wx2-run.mjs   (after npm run build)
import { mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 500)}`) }
const small = (r) => ({ mean: r.meanAbsDiff, max: r.maxDiff, over8: r.pixelsOver8, preview: path.basename(r.previewPng), export: path.basename(r.exportPng) })

const media = path.join(tmpdir(), 'mm-wx2')
mkdirSync(media, { recursive: true })
const W = 320, H = 240
const grad = (alpha) => {
  const buf = Buffer.alloc(W * H * 4)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4
    buf[i] = (x * 255) / W; buf[i + 1] = (y * 255) / H; buf[i + 2] = 160; buf[i + 3] = alpha ? (x < W / 2 ? 255 : 90) : 255
  }
  return sharp(buf, { raw: { width: W, height: H, channels: 4 } })
}
const lossy = path.join(media, 'lossy.webp'), lossless = path.join(media, 'lossless.webp'), alpha = path.join(media, process.argv[2] === 'png' ? 'alpha.png' : 'alpha.webp'), anim = path.join(media, 'anim.webp')
await grad(false).webp({ quality: 70 }).toFile(lossy)
await grad(false).webp({ lossless: true }).toFile(lossless)
if (process.argv[2] === 'png') await grad(true).png().toFile(alpha); else await grad(true).webp({ lossless: true }).toFile(alpha)
const cols = ['#d33', '#3a3', '#33d', '#dd3', '#3dd', '#d3d']
const parts = await Promise.all(cols.map((c) => sharp({ create: { width: W, height: H, channels: 3, background: c } }).png().toBuffer()))
writeFileSync(anim, await sharp(parts, { join: { animated: true } }).webp({ loop: 0, delay: cols.map(() => 200) }).toBuffer())

let app
try {
  app = await startFresh({ port: 9373 })
  rec('fresh instance', true, app.setupLog)
  const file = await app.makeProject({ name: 'wx2', background: '#224466', panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 0.5 }, media: lossy, mediaInfo: { width: W, height: H } },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 0.5 }, media: lossless, mediaInfo: { width: W, height: H } },
    { rect: { x: 0, y: 0.5, w: 0.5, h: 0.5 }, media: alpha, mediaInfo: { width: W, height: H, alpha: true } },
    { rect: { x: 0.5, y: 0.5, w: 0.5, h: 0.5 }, media: anim, mediaInfo: { kind: 'gif', width: W, height: H, naturalDuration: 1.2 } }
  ] })
  await app.open(file)
  for (const [tag, perf] of [['cpu', { mode: 'custom', encoder: 'cpu', hardwareSegments: false }], ['auto', { mode: 'custom', encoder: 'auto', hardwareSegments: true }]]) {
    const set = await app.ev(`const s = await window.api.getSettings(); await window.api.setSettings({ ...s, performance: { ...s.performance, ...${JSON.stringify(perf)} } }); return (await window.api.getSettings()).performance.encoder;`)
    for (const t of [0.5, 0.9]) {
      try {
        const r = await app.compare({ t, tag: `wx2-${tag}-${t}` })
        const pa = await sharp(r.previewPng).removeAlpha().raw().toBuffer({ resolveWithObject: true })
        const pb = await sharp(r.exportPng).removeAlpha().raw().toBuffer({ resolveWithObject: true })
        const diff = (px0, py0, px1, py1) => {
          // fractions of the frame; mean absolute RGB difference over that box
          const w = pa.info.width, h = pa.info.height
          let sum = 0, n = 0
          for (let y = Math.round(py0 * h); y < Math.round(py1 * h); y++) for (let x = Math.round(px0 * w); x < Math.round(px1 * w); x++) for (let c = 0; c < 3; c++) { sum += Math.abs(pa.data[(y * w + x) * 3 + c] - pb.data[(y * w + x) * 3 + c]); n++ }
          return +(sum / n).toFixed(2)
        }
        const panels = { lossy: [0.07, 0.01, 0.43, 0.49], lossless: [0.57, 0.01, 0.93, 0.49], alpha: [0.07, 0.51, 0.43, 0.99], animated: [0.57, 0.51, 0.93, 0.99] }
        for (const [name, box] of Object.entries(panels)) {
          const d = diff(...box)
          rec(`${tag} encoder (${set}) t=${t}: ${name} panel Preview vs export (mean abs diff)`, d < 6, { d, size: [pa.info.width, pa.info.height], preview: path.basename(r.previewPng), export: path.basename(r.exportPng) })
        }
        if (tag === 'cpu' && t === 0.5) {
          const q = (fx, fy) => app.pixel(r.exportPng, fx, fy)
          const a = q(0.75, 0.75), b = q(0.75, 0.75)
          rec('animated panel is not black / not the background in the export', a.some((v) => v > 60), { px: a })
        }
      } catch (e) {
        rec(`${tag} encoder t=${t}`, false, String(e?.message ?? e))
      }
    }
  }
  await app.shot(path.join(shotsDir, 'wx2-final.png'))
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'wx2-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
