// check: oneoff owner=ax-run retire-after=never
// AX: transparent PNG / WebP in a panel: Preview vs export, over the project colour, a per-panel colour and an overlapped panel.
// Run: node planning/app/checks/ax-run.mjs   (after npm run build)
import { mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 400)}`) }

const media = path.join(tmpdir(), 'mm-ax')
mkdirSync(media, { recursive: true })
const W = 320, H = 240
const grad = () => {
  const buf = Buffer.alloc(W * H * 4)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4
    buf[i] = (x * 255) / W; buf[i + 1] = (y * 255) / H; buf[i + 2] = 160; buf[i + 3] = x < W / 2 ? 255 : y < H / 2 ? 90 : 0
  }
  return sharp(buf, { raw: { width: W, height: H, channels: 4 } })
}
const png = path.join(media, 'alpha.png'), webp = path.join(media, 'alpha.webp')
await grad().png().toFile(png)
await grad().webp({ lossless: true }).toFile(webp)

let app
try {
  app = await startFresh({ port: 9374 })
  rec('fresh instance', true, app.setupLog)
  const file = await app.makeProject({ name: 'ax', background: '#224466', panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 0.5 }, media: png, mediaInfo: { width: W, height: H, alpha: true } },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 0.5 }, media: webp, mediaInfo: { width: W, height: H, alpha: true }, bg: { color: '#aa3322', a: 1 } },
    { rect: { x: 0, y: 0.5, w: 0.5, h: 0.5 }, media: 'images/photo01.png' },
    { rect: { x: 0.25, y: 0.5, w: 0.5, h: 0.5 }, media: png, mediaInfo: { width: W, height: H, alpha: true } }
  ] })
  await app.open(file)
  for (const [tag, perf] of [['cpu', { mode: 'custom', encoder: 'cpu', hardwareSegments: false }], ['auto', { mode: 'custom', encoder: 'auto', hardwareSegments: true }]]) {
    const set = await app.ev(`const s = await window.api.getSettings(); await window.api.setSettings({ ...s, performance: { ...s.performance, ...${JSON.stringify(perf)} } }); return (await window.api.getSettings()).performance.encoder;`)
    try {
      const boxes = { 'PNG over project colour': [0.02, 0.02, 0.48, 0.48], 'WebP over panel colour': [0.52, 0.02, 0.98, 0.48], 'PNG over overlapped panel': [0.27, 0.52, 0.73, 0.98] }
      for (const [name, box] of Object.entries(boxes)) {
        const r = await app.compare({ t: 0.5, region: { x: box[0], y: box[1], w: box[2] - box[0], h: box[3] - box[1] }, tag: `ax-${tag}-${name.split(' ')[0].toLowerCase()}-${Math.round(box[0] * 100)}` })
        rec(`${tag} encoder (${set}): ${name}`, r.meanAbsDiff < 3, { mean: r.meanAbsDiff, max: r.maxDiff, over8: r.pixelsOver8, preview: path.basename(r.previewPng), export: path.basename(r.exportPng) })
      }
    } catch (e) {
      rec(`${tag} encoder`, false, String(e?.message ?? e))
    }
  }
  await app.shot(path.join(shotsDir, 'ax-final.png'))
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'ax-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
