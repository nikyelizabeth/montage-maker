// check: oneoff owner=ux-home-jobs-shot retire-after=never
// UX-home-jobs-progress CP2: Home Jobs card with one real running picture-convert job (name, %, bar).
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-home-jobs-shot.mjs   (after npm run build)
import { mkdirSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const log = (name, pass, detail) => console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
const dest = path.join(tmpdir(), `mm-home-jobs-${Date.now()}`)
mkdirSync(dest, { recursive: true })
const many = path.join(process.cwd(), 'planning', 'spikes', 'tm', 'many')
const files = readdirSync(many).filter((f) => /\.png$/i.test(f)).slice(0, 3000).map((f) => ({ path: path.join(many, f), kind: 'image', naturalDuration: null, width: 640, height: 480 }))
const settings = {
  op: 'imageConvert', quality: 90, imageFormat: 'jpeg', resizeFormat: 'keep', maxWidth: null, maxHeight: null, allowUpscale: false,
  videoQuality: 'standard', crf: 20, gifWidth: 480, gifFps: 12, gifMaxDuration: 10, trimStart: 0, trimDuration: null,
  audioFormat: 'm4a', audioCopy: true, destination: dest, keepFolders: false
}
const app = await startFresh({ port: 9396, data: path.join(tmpdir(), `mm-home-jobs-data-${Date.now()}`), env: { MM_TEST_WINDOW_SIZE: '1440x900' } })
try {
  await wait(1800)
  const job = await app.ev(`return await window.api.jobs.addConvert(${JSON.stringify(files)}, ${JSON.stringify(settings)}, null, null)`).catch((e) => ({ error: String(e.message) }))
  log('job queued', !job?.error, job?.error)
  await wait(2500)
  const r = await app.ev(`const rows = [...document.querySelectorAll('[data-hub="side-job-row"]')]; const bar = document.querySelector('.hub-job-bar'); return { rows: rows.length, text: rows[0]?.textContent ?? null, now: bar?.getAttribute('aria-valuenow') ?? null, fillW: bar?.firstElementChild?.style.width ?? null }`)
  log('Home Jobs row shows name, % and bar', r.rows > 0 && /%/.test(r.text ?? '') && r.now !== null, r)
  const f = path.join(shotsDir, 'fixtures', 'home-jobs-progress.png')
  mkdirSync(path.dirname(f), { recursive: true })
  await app.shot(f)
  log('shot', true, f)
} catch (e) { console.log('FAIL', String(e?.stack ?? e)) }
await app.stop()
process.exit(0)
