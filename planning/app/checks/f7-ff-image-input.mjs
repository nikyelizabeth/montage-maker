// check: oneoff owner=f7-ff-image-input retire-after=never
// F7: does ffmpeg read a GIF through an image2-style still input?
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'

const ff = 'node_modules/ffmpeg-static/ffmpeg.exe'
const f = (n) => `planning/spikes/tm/gif/${n}.gif`
const out = path.join(tmpdir(), 'f7-out.mp4')
const tries = {
  'still via image2': ['-f', 'image2', '-framerate', '30', '-i', f('still')],
  'still via image2 + vcodec gif': ['-f', 'image2', '-c:v', 'gif', '-framerate', '30', '-i', f('still')],
  'still via image2 loop': ['-f', 'image2', '-loop', '1', '-framerate', '30', '-i', f('still')],
  'still plain': ['-i', f('still')],
  'still plain + loop filter': ['-i', f('still'), '-vf', 'loop=loop=-1:size=1,fps=30']
}
for (const [name, input] of Object.entries(tries)) {
  const r = spawnSync(ff, ['-v', 'error', '-y', ...input, '-frames:v', '30', out], { encoding: 'utf8', timeout: 20000 })
  console.log(name, JSON.stringify({ status: r.status, err: (r.stderr || '').trim().split('\n').slice(-2).join(' | ') }))
}
