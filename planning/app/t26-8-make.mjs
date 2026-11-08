// Makes the HDR export in-app check project: an HLG clip, a PQ clip (with HDR10 data), an SDR clip and a photo.
// Output: %TEMP%\mm-hdr-b4\proj.json (HDR export on: HLG, MP4 HEVC). Isolated test data only.
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'

const ffmpeg = createRequire(import.meta.url)('ffmpeg-static')
const dir = path.join(tmpdir(), 'mm-hdr-b4')
mkdirSync(dir, { recursive: true })
const run = (args) => {
  const r = spawnSync(ffmpeg, ['-v', 'error', '-y', ...args], { encoding: 'utf8' })
  if (r.status !== 0) throw new Error(r.stderr)
}
const hdrClip = (name, trc, extra) => {
  const out = path.join(dir, name)
  run([
    '-f', 'lavfi', '-i', 'testsrc2=s=640x360:r=25:d=4,format=yuv420p',
    '-vf', `zscale=rin=tv:pin=709:tin=709:min=709:p=2020:t=${trc}:m=2020_ncl:r=tv:npl=203,format=yuv420p10le`,
    '-c:v', 'libx265', '-x265-params', `log-level=error${extra}`, '-pix_fmt', 'yuv420p10le',
    '-color_primaries', 'bt2020', '-color_trc', trc, '-colorspace', 'bt2020nc', out
  ])
  return out
}
const media = []
const add = (id, file, kind, w, h, dur) =>
  media.push({ id, path: file, name: path.basename(file), kind, naturalDuration: dur, width: w, height: h, durationOverride: null, filter: 'inherit', panels: [], hasAudio: false })
add('hlg', hdrClip('hlg.mp4', 'arib-std-b67', ''), 'video', 640, 360, 4)
add('pq', hdrClip('pq.mp4', 'smpte2084', ':hdr10=1:hdr10-opt=1:repeat-headers=1:master-display=G(8500,39850)B(6550,2300)R(35400,14600)WP(15635,16450)L(10000000,1):max-cll=1000,400'), 'video', 640, 360, 4)
const sdr = path.join(dir, 'sdr.mp4')
run(['-f', 'lavfi', '-i', 'testsrc2=s=640x360:r=25:d=4', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', sdr])
add('sdr', sdr, 'video', 640, 360, 4)
const pic = path.join(dir, 'pic.jpg')
run(['-f', 'lavfi', '-i', 'color=c=0x808080:s=320x180', '-frames:v', '1', pic])
media.push({ id: 'pic', path: pic, name: 'pic.jpg', kind: 'image', naturalDuration: null, width: 320, height: 180, durationOverride: null, filter: 'inherit', panels: [], orientation: 1, hasAudio: false })
const project = {
  media,
  audio: [],
  render: { layout: 2, resolution: '1280x720', fps: 25, photoDuration: 2, videoUseNatural: true, format: 'mp4-hevc', hdr: { transfer: 'hlg', refWhite: 203 }, quality: 'standard' },
  seed: 3
}
writeFileSync(path.join(dir, 'proj.json'), JSON.stringify(project))
console.log(path.join(dir, 'proj.json'))
