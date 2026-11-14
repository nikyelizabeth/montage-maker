// check: oneoff owner=f6c-wx retire-after=never
// F6c part 3: still WebP, animated WebP, animated alpha WebP, transparent GIF, still GIF: Preview vs export, CPU x264 and "auto" encoder.
// Records which encoder "auto" picks. Run: node planning/app/checks/f6c-wx.mjs (after npm run build)
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail)?.slice(0, 700)}`) }
const media = path.join(tmpdir(), 'mm-f6c')
mkdirSync(media, { recursive: true })
const W = 320, H = 240
const frameRaw = (rgb, alphaFn) => {
  const buf = Buffer.alloc(W * H * 4)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4
    buf[i] = rgb[0]; buf[i + 1] = rgb[1]; buf[i + 2] = rgb[2]; buf[i + 3] = alphaFn ? alphaFn(x, y) : 255
  }
  return sharp(buf, { raw: { width: W, height: H, channels: 4 } })
}
const grad = () => {
  const buf = Buffer.alloc(W * H * 4)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; buf[i] = (x * 255) / W; buf[i + 1] = (y * 255) / H; buf[i + 2] = 160; buf[i + 3] = 255 }
  return sharp(buf, { raw: { width: W, height: H, channels: 4 } })
}
const half = (x) => (x < W / 2 ? 255 : 0) // left opaque, right fully transparent
const cols = [[220, 50, 50], [50, 170, 50], [50, 50, 220], [220, 220, 50]]
const f = {
  stillWebp: path.join(media, 'still.webp'), animWebp: path.join(media, 'anim.webp'), animAlphaWebp: path.join(media, 'animalpha.webp'),
  alphaGif: path.join(media, 'alpha.gif'), stillGif: path.join(media, 'still.gif'), animGif: path.join(media, 'anim.gif')
}
await grad().webp({ quality: 70 }).toFile(f.stillWebp)
const solid = await Promise.all(cols.map((c) => frameRaw(c).png().toBuffer()))
writeFileSync(f.animWebp, await sharp(solid, { join: { animated: true } }).webp({ loop: 0, delay: cols.map(() => 250) }).toBuffer())
const withAlpha = await Promise.all(cols.map((c) => frameRaw(c, (x) => half(x)).png().toBuffer()))
writeFileSync(f.animAlphaWebp, await sharp(withAlpha, { join: { animated: true } }).webp({ loop: 0, delay: cols.map(() => 250), lossless: true }).toBuffer())
await frameRaw([230, 120, 30], (x) => half(x)).gif().toFile(f.alphaGif)
f.animAlphaGif = path.join(media, 'animalpha.gif')
writeFileSync(f.animAlphaGif, await sharp(withAlpha, { join: { animated: true } }).gif({ loop: 0, delay: cols.map(() => 250) }).toBuffer())
await grad().gif().toFile(f.stillGif)
writeFileSync(f.animGif, await sharp(solid, { join: { animated: true } }).gif({ loop: 0, delay: cols.map(() => 250) }).toBuffer())

const names = [['stillWebp', 'still WebP'], ['animWebp', 'animated WebP'], ['animAlphaWebp', 'animated alpha WebP'], ['alphaGif', 'transparent GIF'], ['stillGif', 'still GIF'], ['animGif', 'animated GIF'], ['animAlphaGif', 'animated transparent GIF']]
const info = (k) => (/^anim/.test(k) ? { kind: 'gif', width: W, height: H, naturalDuration: 1.0, ...(/Alpha/.test(k) ? { alpha: true } : {}) } :{ width: W, height: H, ...(k === 'alphaGif' ? { alpha: true } : {}) })
let app
try {
  app = await startFresh({ port: 9376 })
  rec('fresh instance', true, app.setupLog)
  const panels = names.map(([k], i) => ({ rect: { x: (i % 3) / 3, y: Math.floor(i / 3) / 3, w: 1 / 3, h: 1 / 3 }, media: f[k], mediaInfo: info(k) }))
  const file = await app.makeProject({ name: 'f6c-wx', background: '#224466', panels })
  await app.open(file)
  const hw = await app.ev(`const h = await window.api.perf.hardware(); return JSON.stringify(h).slice(0, 1500)`)
  rec('hardware snapshot (for the auto encoder)', true, hw)
  await new Promise((r) => setTimeout(r, 4000))
  const { readdirSync, statSync } = await import('node:fs')
  const prox = (() => { try { return readdirSync(path.join(app.data, 'proxies')).map((n) => `${n.slice(0, 8)}${path.extname(n)}:${statSync(path.join(app.data, 'proxies', n)).size}`) } catch { return [] } })()
  rec('proxy files after open', true, prox)
  for (const [tag, perf] of [['cpu', { mode: 'custom', encoder: 'cpu', hardwareSegments: false }], ['auto', { mode: 'custom', encoder: 'auto', hardwareSegments: true }]]) {
    await app.ev(`const s = await window.api.getSettings(); await window.api.setSettings({ ...s, performance: { ...s.performance, ...${JSON.stringify(perf)} } }); return true`)
    for (const t of [0.3, 0.8]) {
      try {
        const r = await app.compare({ t, tag: `f6c-${tag}-${t}` })
        const pa = await sharp(r.previewPng).removeAlpha().raw().toBuffer({ resolveWithObject: true })
        const pb = await sharp(r.exportPng).removeAlpha().raw().toBuffer({ resolveWithObject: true })
        const w = pa.info.width, h = pa.info.height
        const diff = (px0, py0, px1, py1) => { let sum = 0, n = 0; for (let y = Math.round(py0 * h); y < Math.round(py1 * h); y++) for (let x = Math.round(px0 * w); x < Math.round(px1 * w); x++) for (let c = 0; c < 3; c++) { sum += Math.abs(pa.data[(y * w + x) * 3 + c] - pb.data[(y * w + x) * 3 + c]); n++ } return +(sum / n).toFixed(2) }
        names.forEach(([, label], i) => {
          const cx = (i % 3) / 3, cy = Math.floor(i / 3) / 3
          const d = diff(cx + 0.02, cy + 0.02, cx + 1 / 3 - 0.02, cy + 1 / 3 - 0.02)
          rec(`${tag} t=${t}: ${label}: Preview vs export (mean abs diff)`, d < 6, { d })
        })
        if (t === 0.8) {
          // transparent halves show the background (#224466) in both Preview and export
          const gx = (i) => ({ x: (i % 3) / 3 + 0.3, y: Math.floor(i / 3) / 3 + 1 / 6 })
          for (const [i, label] of [[2, 'animated alpha WebP'], [3, 'transparent GIF'], [6, 'animated transparent GIF']]) {
            const p = gx(i)
            const pv = app.pixel(r.previewPng, p.x, p.y), ex = app.pixel(r.exportPng, p.x, p.y)
            const near = (a) => Math.abs(a[0] - 0x22) < 14 && Math.abs(a[1] - 0x44) < 14 && Math.abs(a[2] - 0x66) < 14
            rec(`${tag}: ${label}: transparent area shows the background in Preview and export`, near(pv) && near(ex), { preview: pv, export: ex })
          }
        }
        const job = await app.ev(`const l = await window.api.jobs.list(); const j = l[l.length - 1]; return { status: j?.status, stages: JSON.stringify(j?.stages ?? null).slice(0, 600) }`)
        rec(`${tag} t=${t}: export job finished`, job.status === 'done', job)
        if (t === 0.8) rec(`${tag}: encoder used by the export`, true, job)
      } catch (e) { rec(`${tag} t=${t}`, false, String(e?.message ?? e)) }
    }
  }
  await app.shot(path.join(shotsDir, 'f6c-wx-final.png'))
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'f6c-wx-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
