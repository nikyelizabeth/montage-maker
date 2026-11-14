// check: oneoff owner=f7-04-frames retire-after=never
// F7: one frame from the still GIF's part (1.5 s) and one from the animated GIF's part (4 s) of the export.
import { spawnSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'

const ff = 'node_modules/ffmpeg-static/ffmpeg.exe'
const src = path.join(os.tmpdir(), 'mm-c', 'f7out', 'f7.mp4')
for (const [name, t] of [['still', '1.5'], ['animated', '4.0']]) {
  const r = spawnSync(ff, ['-v', 'error', '-y', '-ss', t, '-i', src, '-frames:v', '1', `planning/app/shots/f7-04-${name}.png`], { encoding: 'utf8' })
  console.log(name, r.status, r.stderr.trim())
}
