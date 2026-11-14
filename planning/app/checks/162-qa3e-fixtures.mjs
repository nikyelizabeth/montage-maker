// check: oneoff owner=162-qa3e-fixtures retire-after=1.6.2
// QA3e: makes the audio-only fixture (10 s sine MP3) next to the F6c fixtures. Run: node planning/app/checks/162-qa3e-fixtures.mjs
import { existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

const dir = path.join(tmpdir(), 'mm-f6c')
mkdirSync(dir, { recursive: true })
const ffmpeg = path.join(process.cwd(), 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')
const out = path.join(dir, 'sine10.mp3')
const r = spawnSync(ffmpeg, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=10', '-c:a', 'libmp3lame', '-b:a', '96k', out], { encoding: 'utf8' })
console.log(r.status === 0 && existsSync(out) ? `OK ${out}` : `FAIL ${r.stderr}`)
console.log('animalpha.webp', existsSync(path.join(dir, 'animalpha.webp')))
