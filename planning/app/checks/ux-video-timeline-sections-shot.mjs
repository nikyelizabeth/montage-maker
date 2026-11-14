// check: oneoff owner=ux-video-timeline-sections-shot retire-after=never
// UX-video-timeline-tracks-c CP4: section strip (Intro/Road/Coast range markers) above the time ruler.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-video-timeline-sections-shot.mjs   (after npm run build)
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const log = (name, pass, detail) => console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
const root = path.join(tmpdir(), `mm-video-sec-${Date.now()}`)
const gen = spawnSync('npm run fixture:demo -- --kind video --out "' + root + '"', { shell: true, cwd: process.cwd(), encoding: 'utf8', maxBuffer: 1 << 24 })
if (gen.status !== 0) { console.log('FAIL fixture:demo', gen.stderr); process.exit(1) }
const file = path.join(root, 'projects', 'Demo Video.montage.json')
const data = JSON.parse(readFileSync(file, 'utf8'))
const host = data.project?.arrangement ?? data.arrangement
if (!host) { console.log('FAIL no arrangement in project file', Object.keys(data)); process.exit(1) }
host.markers = [
  { id: 'sec1', t: 0, end: 8, name: 'Intro', color: '#4ea3ff' },
  { id: 'sec2', t: 8, end: 17, name: 'Road', color: '#ffb02e' },
  { id: 'sec3', t: 17, end: 24, name: 'Coast', color: '#3ddc97' }
]
writeFileSync(file, JSON.stringify(data))
const app = await startFresh({ port: 9398, data: path.join(root, 'profile'), env: { MM_TEST_WINDOW_SIZE: '1440x900' } })
try {
  await wait(1500)
  await app.open(file)
  await wait(2500)
  await app.ev(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Advanced')?.click(); await new Promise((r) => setTimeout(r, 2500)); return 1`)
  await app.ev(`const t = document.querySelector('.mixer-drawer-toggle'); if (t && t.getAttribute('aria-expanded') === 'true') t.click(); await new Promise((r) => setTimeout(r, 800)); return 1`)
  const f = path.join(shotsDir, 'ux-video-timeline-sections.png')
  await app.shot(f)
  log('shot ' + f, existsSync(f))
} catch (e) { console.log('FAIL', String(e?.stack ?? e)) }
await app.stop()
process.exit(0)
