// Makes a large generated project for the D9-2 in-app check: N photo items (default 40000) cycling
// through 24 small pictures, 16 panels. Output: %TEMP%\mm-d92\big.json. Isolated test data only.
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'

const ffmpeg = createRequire(import.meta.url)('ffmpeg-static')
const dir = path.join(tmpdir(), 'mm-d92')
mkdirSync(dir, { recursive: true })
const N = Number(process.argv[2] ?? 40000)
const FILES = 24
for (let i = 0; i < FILES; i++) {
  const hue = Math.round((i * 360) / FILES)
  const out = path.join(dir, `pic_${i}.jpg`)
  const r = spawnSync(ffmpeg, ['-v', 'error', '-f', 'lavfi', '-i', `color=c=0x808080:s=320x180,hue=h=${hue}:s=2,drawtext=text=${i}:fontsize=90:x=(w-tw)/2:y=(h-th)/2:fontcolor=white`, '-frames:v', '1', '-y', out], { encoding: 'utf8' })
  if (r.status !== 0) {
    // drawtext may be unavailable: plain colour fallback.
    spawnSync(ffmpeg, ['-v', 'error', '-f', 'lavfi', '-i', `color=c=0x808080:s=320x180,hue=h=${hue}:s=3`, '-frames:v', '1', '-y', out])
  }
}
const media = Array.from({ length: N }, (_, i) => {
  const name = `pic_${i % FILES}.jpg`
  return { id: `m${i}`, path: path.join(dir, name), name, kind: 'image', naturalDuration: null, width: 320, height: 180, durationOverride: null, filter: 'inherit', panels: [], orientation: 1, hasAudio: false }
})
const project = { media, audio: [], render: { layout: 16, resolution: '1280x720', fps: 30, photoDuration: 1 }, seed: 1 }
writeFileSync(path.join(dir, 'big.json'), JSON.stringify(project))
console.log(path.join(dir, 'big.json'), media.length)
