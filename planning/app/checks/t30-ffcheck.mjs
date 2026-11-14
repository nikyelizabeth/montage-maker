// check: oneoff owner=t30-ffcheck retire-after=never
// T30: the export's opacity filter (ffOpacity + overlay) blends as blendChannel says.
import { spawnSync } from 'node:child_process'

const ff = 'node_modules/ffmpeg-static/ffmpeg.exe'
const bg = [32, 64, 96]
const fg = [224, 192, 160]
const hex = (c) => '0x' + c.map((v) => v.toString(16).padStart(2, '0')).join('')
const out = {}
for (const op of [0.5, 0.25, 0.8]) {
  const a = Math.round(op * 255)
  const graph = `[1:v]format=yuv420p,trim=start_frame=0,setpts=PTS-STARTPTS,format=yuva420p,lut=a=${a}[p];[0:v]format=yuv420p[b0];[b0][p]overlay=x=16:y=16:eof_action=pass:repeatlast=0[o];[o]format=yuv420p,setsar=1,format=rgb24[v]`
  const r = spawnSync(ff, ['-v', 'error', '-f', 'lavfi', '-i', `color=c=${hex(bg)}:s=64x64:r=30`, '-f', 'lavfi', '-i', `color=c=${hex(fg)}:s=32x32:r=30`, '-filter_complex', graph, '-map', '[v]', '-frames:v', '1', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 24 })
  if (r.status !== 0) {
    out[op] = { error: r.stderr.toString() }
    continue
  }
  const px = (x, y) => Array.from(r.stdout.subarray((y * 64 + x) * 3, (y * 64 + x) * 3 + 3))
  const want = fg.map((f, i) => Math.round((a * f + (255 - a) * bg[i]) / 255))
  const got = px(32, 32)
  // Reference: the same two colours through yuv420p without blending (colour conversion error alone).
  const diff = Math.max(...got.map((v, i) => Math.abs(v - want[i])))
  out[op] = { want, got, behind: px(4, 4), diff, pass: diff <= 4 }
}
console.log(JSON.stringify(out))
