// B3 spike: cost and picture of background-slice padding (plan §2.3). A 1920x1080 5 s video
// background; N lanes (4x4 = 16, 8x8 = 64) each one 4:3 contain clip for the whole scene. Times
// (a) today's segments padded with a colour and (b) segments padded with the cropped background
// slice, one process at a time with 1 thread (relative cost), then composes the slice-padded scene
// and compares a bar region with the background itself (PSNR).
import { execFileSync, spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import path from 'node:path'

const require = createRequire(import.meta.url)
const ffmpeg = require('ffmpeg-static')
const D = path.join(process.env.TEMP, 'mm-c', 't16-3', 'spike')
mkdirSync(D, { recursive: true })
const run = (args) => execFileSync(ffmpeg, ['-v', 'error', '-y', ...args], { maxBuffer: 1 << 26 })
const W = 1920, H = 1080, F = 30, N = 150
const enc = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-threads', '1', '-r', String(F), '-video_track_timescale', '90000']
const bg = path.join(D, 'bg.mp4')
const clip = path.join(D, 'clip.mp4')
run(['-f', 'lavfi', '-i', `testsrc2=s=${W}x${H}:r=${F}`, '-t', String(N / F), '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-video_track_timescale', '90000', bg])
run(['-f', 'lavfi', '-i', `mandelbrot=s=1280x960:r=${F}`, '-t', String(N / F), '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', clip])

const result = {}
for (const side of [4, 8]) {
  const cw = Math.floor(W / side / 2) * 2, ch = Math.floor(H / side / 2) * 2
  const fh = ch, fw = Math.floor((ch * 4) / 3 / 2) * 2
  const fitted = `scale=${cw}:${ch}:force_original_aspect_ratio=decrease:force_divisible_by=2,format=yuv420p`
  const t = { colour: 0, slice: 0 }
  const files = []
  for (let i = 0; i < side * side; i++) {
    const x = (i % side) * cw, y = Math.floor(i / side) * ch
    const a = path.join(D, `c${side}_${i}.mp4`), b = path.join(D, `s${side}_${i}.mp4`)
    let t0 = Date.now()
    run(['-i', clip, '-filter_complex', `[0:v]${fitted},pad=${cw}:${ch}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,fps=${F},trim=end_frame=${N}[v]`, '-map', '[v]', '-frames:v', String(N), ...enc, a])
    t.colour += Date.now() - t0
    t0 = Date.now()
    run([
      '-i', clip, '-i', bg,
      '-filter_complex',
      `[1:v]setpts=PTS-STARTPTS,crop=${cw}:${ch}:${x}:${y},setsar=1[bs];[0:v]${fitted},setsar=1,fps=${F},trim=end_frame=${N},setpts=PTS-STARTPTS[fg];[bs][fg]overlay=x='floor((W-w)/4)*2':y='floor((H-h)/4)*2':eof_action=repeat,format=yuv420p[v]`,
      '-map', '[v]', '-frames:v', String(N), ...enc, b
    ])
    t.slice += Date.now() - t0
    files.push({ file: b, x, y })
  }
  // Compose the slice-padded lanes over the background (as sceneGraphRaw does).
  const comp = path.join(D, `comp${side}.mp4`)
  const inputs = files.flatMap((f) => ['-i', f.file])
  let g = `[${files.length}:v]setpts=PTS-STARTPTS[b0]`
  files.forEach((f, i) => (g += `;[b${i}][${i}:v]overlay=x=${f.x}:y=${f.y}:eof_action=pass:repeatlast=0[b${i + 1}]`))
  g += `;[b${files.length}]format=yuv420p[v]`
  let t0 = Date.now()
  run([...inputs, '-i', bg, '-filter_complex', g, '-map', '[v]', '-frames:v', String(N), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', '-pix_fmt', 'yuv420p', comp])
  const composeMs = Date.now() - t0
  // A bar of the first cell (left of the centred picture), composite vs the background itself.
  const bar = `crop=${Math.max(2, Math.floor((cw - fw) / 2 / 2) * 2 - 2)}:${ch}:0:0`
  const out = spawnSync(ffmpeg, ['-hide_banner', '-nostats', '-i', comp, '-i', bg, '-filter_complex', `[0:v]${bar}[a];[1:v]${bar}[b];[a][b]psnr`, '-f', 'null', '-'], { encoding: 'utf8' })
  const psnr = (/average:(\S+)/.exec(out.stderr) || [])[1] ?? out.stderr.slice(-300)
  result[side * side] = { cell: `${cw}x${ch}`, colourMs: t.colour, sliceMs: t.slice, ratio: +(t.slice / t.colour).toFixed(2), perLaneExtraMs: Math.round((t.slice - t.colour) / (side * side)), composeMs, barPsnr: psnr }
}
console.log(JSON.stringify(result, null, 1))
