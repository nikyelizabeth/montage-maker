// check: oneoff owner=k1d-color retire-after=never
// K1d diagnosis: where does the keyed export lose ~3 levels? Run: node planning/app/checks/k1d-color.mjs
import { spawnSync } from 'node:child_process'
import path from 'node:path'

const ffmpeg = path.join(process.cwd(), 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')
const px = (graph, extra = []) => {
  const r = spawnSync(ffmpeg, ['-v', 'error', '-f', 'lavfi', '-i', 'color=c=0x2a6f4f:s=64x64:r=30,format=rgb24', '-filter_complex', graph, ...extra, '-frames:v', '1', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-f', 'mp4', '-movflags', '+faststart', '-y', path.join(process.env.TEMP, 'k1d-c.mp4')], { encoding: 'utf8' })
  if (r.status !== 0) return 'ERR ' + r.stderr.slice(0, 200)
  const d = spawnSync(ffmpeg, ['-v', 'error', '-i', path.join(process.env.TEMP, 'k1d-c.mp4'), '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 24 })
  return [...d.stdout.subarray(0, 3)]
}
const col = 'color=c=0x2a6f4f:s=64x64:r=30,format=rgba'
console.log(JSON.stringify({
  plain: px('[0:v]format=yuv420p[o]', ['-map', '[o]']),
  viaRgba: px('[0:v]format=yuv420p,format=rgba,format=yuv420p[o]', ['-map', '[o]']),
  overlayAuto: px(`[0:v]format=rgba[kp];${col}[kc];[kc][kp]overlay=format=auto:shortest=1,format=yuv420p[o]`, ['-map', '[o]']),
  overlayAutoYuvPic: px(`[0:v]format=yuv420p,format=rgba[kp];${col}[kc];[kc][kp]overlay=format=auto:shortest=1,format=yuv420p[o]`, ['-map', '[o]']),
  overlayRgb: px(`[0:v]format=rgba[kp];${col}[kc];[kc][kp]overlay=format=rgb:shortest=1,format=yuv420p[o]`, ['-map', '[o]'])
}))
