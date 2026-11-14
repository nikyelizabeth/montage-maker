// check: oneoff owner=baseline-refresh-pairs retire-after=never
// UX-baseline-refresh-after-ui-batch: for every failing qa:ui visual row in planning/app/shots/qa-ui/results.json,
// compose baseline (HEAD) | new shot | diff mask into planning/reports/fidelity/baseline-refresh/<row>.png
// and print the changed-pixel bbox + zone split (chrome y<10%, status bar bottom 4%, body).
// Usage (repo root): node planning/app/checks/baseline-refresh-pairs.mjs [substring filter]
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { decodePng, diffImages } from '../../../scripts/qa-ui/png.mjs'

const filter = process.argv[2] ?? ''
const results = JSON.parse(readFileSync('planning/app/shots/qa-ui/results.json', 'utf8'))
const rows = results.filter((r) => r.stage === 'visual' && r.status === 'fail' && r.id.includes(filter)).map((r) => r.id)
const outDir = join('planning', 'reports', 'fidelity', 'baseline-refresh')
mkdirSync(outDir, { recursive: true })
const lines = []
for (const row of rows) {
  const shot = join('planning', 'app', 'shots', 'qa-ui', `${row}.png`)
  if (!existsSync(shot)) { lines.push(`${row}\tMISSING shot`); continue }
  let before
  try { before = execFileSync('git', ['show', `HEAD:test/ui/baselines/${row}.png`], { maxBuffer: 1 << 28 }) } catch { lines.push(`${row}\tNO BASELINE`); continue }
  const afterBuf = readFileSync(shot)
  const a = decodePng(before)
  const b = decodePng(afterBuf)
  const d = diffImages(a, b, 8)
  if (d.sizeMismatch) { lines.push(`${row}\tSIZE MISMATCH ${a.width}x${a.height} vs ${b.width}x${b.height}`); continue }
  const W = a.width, H = a.height
  const chromeY = Math.round(H * 74 / 768), statusY = H - Math.round(H * 24 / 768)
  let chrome = 0, middle = 0, status = 0
  const mask = Buffer.alloc(W * H * 3)
  for (let i = 0; i < W * H; i++) {
    const o = i * 4
    const diff = Math.abs(a.data[o] - b.data[o]) > 8 || Math.abs(a.data[o + 1] - b.data[o + 1]) > 8 || Math.abs(a.data[o + 2] - b.data[o + 2]) > 8
    const g = Math.round((b.data[o] + b.data[o + 1] + b.data[o + 2]) / 12)
    if (diff) {
      mask[i * 3] = 255; mask[i * 3 + 1] = 0; mask[i * 3 + 2] = 0
      const y = Math.floor(i / W)
      if (y < chromeY) chrome++; else if (y >= statusY) status++; else middle++
    } else { mask[i * 3] = g; mask[i * 3 + 1] = g; mask[i * 3 + 2] = g }
  }
  const PH = 560
  const panel = (input, raw) => sharp(input, raw ? { raw: { width: W, height: H, channels: 3 } } : undefined).resize({ height: PH }).png().toBuffer({ resolveWithObject: true })
  const p1 = await panel(before)
  const p2 = await panel(afterBuf)
  const p3 = await panel(mask, true)
  const gap = 8, pw = p1.info.width
  await sharp({ create: { width: pw * 3 + gap * 2, height: PH, channels: 3, background: '#ff00ff' } })
    .composite([{ input: p1.data, left: 0, top: 0 }, { input: p2.data, left: pw + gap, top: 0 }, { input: p3.data, left: (pw + gap) * 2, top: 0 }])
    .png().toFile(join(outDir, `${row}.png`))
  const bb = d.bbox ? `${d.bbox.x0},${d.bbox.y0}-${d.bbox.x1},${d.bbox.y1}` : 'none'
  lines.push(`${row}\t${(d.ratio * 100).toFixed(2)}%\tbbox ${bb}\tchrome ${chrome}\tbody ${middle}\tstatus ${status}`)
}
writeFileSync(join(outDir, 'pairs.tsv'), lines.join('\n') + '\n')
console.log(lines.join('\n'))
console.log(`${rows.length} failing visual rows; pairs in ${outDir} (left HEAD baseline | middle new shot | right red = changed)`)
