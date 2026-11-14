// check: oneoff owner=pq9b-video-only-no-services retire-after=never
// PQ-9b item 4 (PL-2): a video/photo-only session must not start the audio service (or any music/AI/Live helper process).
// Evidence: MM_TEST_SPAWN_LOG (written by src/main/audioIpc.ts on every audio-service spawn) stays absent/empty and no
// mm-audio-service process exists under the app's process tree. Run via planning/hw.ps1 check. Needs `npm run build` first.
// Output: planning/app/shots/pq9b-video-only-no-services.json
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const spawnLog = path.join(os.tmpdir(), `mm-pq9b-spawn-${process.pid}.log`)
rmSync(spawnLog, { force: true })
const out = { measuredAt: new Date().toISOString(), spawnLog: null, helperProcesses: [], pass: false }
let app
try {
  app = await startFresh({ port: 9463, env: { MM_TEST_SPAWN_LOG: spawnLog } })
  await app.makeLibrary(['images/photo01.png'])
  await wait(3000)
  // video-trim job: open a video project and export it (the real export job), still no audio service
  const file = await app.makeProject({ name: 'pq9bnosvc', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { width: 640, height: 360, naturalDuration: 6 } }] })
  await app.open(file)
  out.exportFile = (await app.exportClip('pq9bnosvc')) ?? null
  await wait(3000)
  out.spawnLog = existsSync(spawnLog) ? readFileSync(spawnLog, 'utf8') : ''
  const r = spawnSync('powershell', ['-NoProfile', '-Command', "Get-CimInstance Win32_Process | Where-Object { $_.Name -match 'mm-audio-service|onnx|ncnn|obs' } | ForEach-Object { $_.Name }"], { encoding: 'utf8' })
  out.helperProcesses = r.stdout.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
  out.pass = typeof out.exportFile === 'string' && out.exportFile !== '' && out.spawnLog === '' && out.helperProcesses.length === 0
} catch (e) { out.error = String(e.message ?? e) } finally {
  mkdirSync(shotsDir, { recursive: true })
  writeFileSync(path.join(shotsDir, 'pq9b-video-only-no-services.json'), JSON.stringify(out, null, 1))
  if (app) await app.stop()
  rmSync(spawnLog, { force: true })
  console.log(JSON.stringify(out))
}
