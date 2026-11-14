// check: oneoff owner=f7-make-gifs retire-after=never
// F7: makes the GIF test media in planning/spikes/tm/gif/ with the project's ffmpeg.
// Run: node planning/app/checks/f7-make-gifs.mjs
import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'

const ff = 'node_modules/ffmpeg-static/ffmpeg.exe'
const dir = 'planning/spikes/tm/gif'
mkdirSync(dir, { recursive: true })

const run = (name, src, extra) => {
  const r = spawnSync(ff, ['-v', 'error', '-y', '-f', 'lavfi', '-i', src, ...extra, `${dir}/${name}`], { encoding: 'utf8' })
  console.log(name, r.status === 0 ? 'ok' : `FAILED ${r.stderr}`)
}

// 1 frame, a test card
run('still.gif', 'testsrc2=s=320x240:r=10', ['-frames:v', '1'])
// animated: 20 frames at 10 fps (2 s)
run('animated.gif', 'testsrc2=s=320x240:r=10', ['-frames:v', '20'])
// 2 frames at an extreme rate so the stored frame delays are 0
run('zero-delay.gif', 'testsrc2=s=320x240:r=1000', ['-frames:v', '2', '-r', '1000', '-final_delay', '0'])
