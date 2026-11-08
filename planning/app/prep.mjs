// Usage: node planning/app/prep.mjs
// Makes small test media for the in-app checks in %TEMP%\mm-test-media (never touches user media):
// 6 coloured test photos (1920x1080 jpg, one vertical, one square) and 3 short test videos (3 s, with sound).
import { spawnSync } from 'node:child_process'
import { mkdirSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const ffmpeg = require('ffmpeg-static')
const dir = join(tmpdir(), 'mm-test-media')
mkdirSync(dir, { recursive: true })
const run = (args) => {
  const r = spawnSync(ffmpeg, ['-y', '-v', 'error', ...args], { stdio: 'inherit' })
  if (r.status !== 0) { console.error('ffmpeg failed:', args.join(' ')); process.exit(1) }
}
const photos = [['p1', '1920x1080', 'red'], ['p2', '1920x1080', 'green'], ['p3', '1920x1080', 'blue'], ['p4', '1080x1920', 'orange'], ['p5', '1080x1080', 'purple'], ['p6', '1920x1080', 'teal']]
for (const [name, size, colour] of photos) {
  const out = join(dir, `${name}.jpg`)
  if (!existsSync(out)) run(['-f', 'lavfi', '-i', `color=c=${colour}:s=${size},drawtext=text=${name}:fontsize=120:x=(w-tw)/2:y=(h-th)/2:fontcolor=white`, '-frames:v', '1', out])
}
for (const [name, rate] of [['v1', 25], ['v2', 30], ['v3', 24]]) {
  const out = join(dir, `${name}.mp4`)
  if (!existsSync(out)) run(['-f', 'lavfi', '-i', `testsrc2=s=1280x720:r=${rate}:d=3`, '-f', 'lavfi', '-i', 'sine=frequency=440:d=3', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', out])
}
console.log('Test media ready in', dir)
