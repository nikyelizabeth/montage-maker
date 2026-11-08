// T32 parity helper: samples the exported range at the panel-1 and panel-2 points (same image, so the
// panel-2 pixel is the "full opacity" value) and prints the expected 50% blend over #2040c0.
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'

const require = createRequire(import.meta.url)
const ffmpeg = require('ffmpeg-static')
const file = path.join(process.env.TEMP, 'mm-c', 't32', 'out', 't32-half.mp4')
const pixel = (t, x, y) => {
  const buf = execFileSync(ffmpeg, ['-v', 'error', '-ss', String(t), '-i', file, '-frames:v', '1', '-vf', `crop=2:2:${x}:${y},scale=1:1:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'])
  return [buf[0], buf[1], buf[2]]
}
const bg = [32, 64, 192]
const out = {}
for (const t of [0.5, 1.0]) {
  const p1 = pixel(t, 320, 180)
  const p2 = pixel(t, 960, 180)
  const expect = p2.map((v, i) => Math.round((v + bg[i]) / 2))
  out[t] = { p1, p2, expect, maxDiff: Math.max(...p1.map((v, i) => Math.abs(v - expect[i]))), previewCanvas: [77, 108, 142] }
}
console.log(JSON.stringify(out))
