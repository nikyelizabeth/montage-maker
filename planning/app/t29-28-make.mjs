// E6: small project with 12 media, including a file listed twice and an identical copy. Isolated temp data only.
// Output: %TEMP%\mm-t2928\proj.json
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'

const ffmpeg = createRequire(import.meta.url)('ffmpeg-static')
const dir = path.join(tmpdir(), 'mm-t2928')
mkdirSync(dir, { recursive: true })
const media = []
const vid = (id, file) => ({ id, path: file, name: path.basename(file), kind: 'video', naturalDuration: 6, width: 640, height: 360, durationOverride: null, filter: 'inherit', panels: [], hasAudio: false })
const pic = (id, file) => ({ id, path: file, name: path.basename(file), kind: 'image', naturalDuration: null, width: 320, height: 180, durationOverride: null, filter: 'inherit', panels: [], orientation: 1, hasAudio: false })
for (let i = 0; i < 3; i++) {
  const out = path.join(dir, `vid_${i}.mp4`)
  spawnSync(ffmpeg, ['-v', 'error', '-f', 'lavfi', '-i', `testsrc2=s=640x360:r=25:d=6,hue=h=${i * 90}`, '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-y', out])
  media.push(vid(`v${i}`, out))
}
for (let i = 0; i < 6; i++) {
  const out = path.join(dir, `pic_${i}.jpg`)
  spawnSync(ffmpeg, ['-v', 'error', '-f', 'lavfi', '-i', `color=c=0x808080:s=320x180,hue=h=${i * 60}:s=3`, '-frames:v', '1', '-y', out])
  media.push(pic(`p${i}`, out))
}
// Same file listed twice, and an identical copy under another name.
media.push(pic('p0dup', path.join(dir, 'pic_0.jpg')))
copyFileSync(path.join(dir, 'pic_1.jpg'), path.join(dir, 'pic_1_copy.jpg'))
media.push(pic('p1copy', path.join(dir, 'pic_1_copy.jpg')))
copyFileSync(path.join(dir, 'vid_2.mp4'), path.join(dir, 'vid_2_copy.mp4'))
media.push(vid('v2copy', path.join(dir, 'vid_2_copy.mp4')))
const project = { media, audio: [], render: { layout: 4, resolution: '1280x720', fps: 30, photoDuration: 2 }, seed: 1 }
writeFileSync(path.join(dir, 'proj.json'), JSON.stringify(project))
console.log(path.join(dir, 'proj.json'), media.length)
