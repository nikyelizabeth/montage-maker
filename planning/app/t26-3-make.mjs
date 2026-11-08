// Makes a tiny HLG test clip (SDR mid grey 0x808080 encoded as HLG, BT.2020) for the A3 in-app check.
import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'

const ffmpeg = createRequire(import.meta.url)('ffmpeg-static')
const dir = path.join(tmpdir(), 'mm-hdr-a3')
mkdirSync(dir, { recursive: true })
const out = path.join(dir, 'hlg-grey.mp4')
const r = spawnSync(
  ffmpeg,
  [
    '-v', 'error', '-f', 'lavfi', '-i', 'color=c=0x808080:s=640x360:r=25:d=2',
    '-vf', 'zscale=rin=pc:pin=709:tin=709:min=709:p=2020:t=arib-std-b67:m=2020_ncl:r=tv:npl=203,format=yuv420p10le',
    '-c:v', 'libx265', '-x265-params', 'log-level=error', '-pix_fmt', 'yuv420p10le',
    '-color_primaries', 'bt2020', '-color_trc', 'arib-std-b67', '-colorspace', 'bt2020nc', '-y', out
  ],
  { encoding: 'utf8' }
)
console.log(r.status === 0 ? out : `FAILED ${r.stderr}`)
