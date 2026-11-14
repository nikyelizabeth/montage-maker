// check: oneoff owner=f4b-34-frames retire-after=never
// F4b: decode the whole export (plays end to end) and save one frame from each GIF's part.
import { spawnSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'

const ff = 'node_modules/ffmpeg-static/ffmpeg.exe'
const src = path.join(os.tmpdir(), 'mm-c', 'f4bout', 'f4b.mp4')
const all = spawnSync(ff, ['-v', 'error', '-i', src, '-f', 'null', '-'], { encoding: 'utf8' })
console.log('full decode status', all.status, JSON.stringify(all.stderr.trim()))
for (const [name, t] of [['still', '0.6'], ['animated', '1.8'], ['zero', '3.0']]) {
  const r = spawnSync(ff, ['-v', 'error', '-y', '-ss', t, '-i', src, '-frames:v', '1', `planning/app/shots/f4b-34-${name}.png`], { encoding: 'utf8' })
  console.log(name, r.status, r.stderr.trim())
}
