// Makes a small mixed project (3 videos, 6 photos, 60 items) for the D9 follow-up in-app check.
// Output: %TEMP%\mm-d9f\proj.json. Isolated test data only.
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'

const ffmpeg = createRequire(import.meta.url)('ffmpeg-static')
const dir = path.join(tmpdir(), 'mm-d9f')
mkdirSync(dir, { recursive: true })
const media = []
for (let i = 0; i < 3; i++) {
  const out = path.join(dir, `vid_${i}.mp4`)
  spawnSync(ffmpeg, ['-v', 'error', '-f', 'lavfi', '-i', `testsrc2=s=640x360:r=25:d=10,hue=h=${i * 90}`, '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-y', out])
  media.push({ id: `v${i}`, path: out, name: `vid_${i}.mp4`, kind: 'video', naturalDuration: 10, width: 640, height: 360, durationOverride: null, filter: 'inherit', panels: [], hasAudio: false })
}
for (let i = 0; i < 6; i++) {
  const out = path.join(dir, `pic_${i}.jpg`)
  spawnSync(ffmpeg, ['-v', 'error', '-f', 'lavfi', '-i', `color=c=0x808080:s=320x180,hue=h=${i * 60}:s=3`, '-frames:v', '1', '-y', out])
  media.push({ id: `p${i}`, path: out, name: `pic_${i}.jpg`, kind: 'image', naturalDuration: null, width: 320, height: 180, durationOverride: null, filter: 'inherit', panels: [], orientation: 1, hasAudio: false })
}
const project = { media, audio: [], render: { layout: 4, resolution: '1280x720', fps: 30, photoDuration: 2 }, seed: 1 }
writeFileSync(path.join(dir, 'proj.json'), JSON.stringify(project))
console.log(path.join(dir, 'proj.json'), media.length)

// Full project file (version 4) with 6 hand-built scenes, from a saved-project template layout.
import { readFileSync } from 'node:fs'
const tpl = JSON.parse(readFileSync(path.join(tmpdir(), 'mm-c', 't32', 't32.montage.json'), 'utf8'))
const base = tpl.arrangement.scenes[0]
const scenes = []
for (let k = 0; k < 6; k++) {
  scenes.push({
    ...structuredClone(base),
    id: `s${k}`,
    start: k * 4,
    duration: 4,
    panels: base.panels.map((p) => ({ ...structuredClone(p), length: 4, passLength: 4, clips: [{ id: `${p.id}.${k}`, sourceId: media[(k + p.index) % media.length].id, start: 0, duration: 4, hold: 0, filter: 'none' }] }))
  })
}
const full = { ...tpl, media, arrangement: { ...tpl.arrangement, scenes, duration: 24, edited: true } }
writeFileSync(path.join(dir, 'proj.montage.json'), JSON.stringify(full))
console.log('full', path.join(dir, 'proj.montage.json'), scenes.length)

// Automatic-layout variant (scenes come from the generator): proj-auto.montage.json
const auto = { ...tpl, media, arrangement: { ...tpl.arrangement, generatedFrom: 'x', edited: false }, render: { ...tpl.render, autoLayout: { enabled: true, templates: [], minPanels: 1, maxPanels: 3, sceneLength: 3, orientation: 'any', geometry: 'changing', continueClips: false }, photoDuration: 3, videoUseNatural: false, videoDuration: 6 } }
writeFileSync(path.join(dir, 'proj-auto.montage.json'), JSON.stringify(auto))
