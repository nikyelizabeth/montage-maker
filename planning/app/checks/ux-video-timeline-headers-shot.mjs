// check: oneoff owner=ux-video-timeline-headers-shot retire-after=never
// UX-video-timeline-tracks-b CP1: Advanced timeline track headers (150 px, M/S) with the mixer drawer closed.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-video-timeline-headers-shot.mjs   (after npm run build)
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const log = (name, pass, detail) => console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
const root = path.join(tmpdir(), `mm-video-hdr-${Date.now()}`)
const gen = spawnSync('npm run fixture:demo -- --kind video --out "' + root + '"', { shell: true, cwd: process.cwd(), encoding: 'utf8', maxBuffer: 1 << 24 })
if (gen.status !== 0) { console.log('FAIL fixture:demo', gen.stderr); process.exit(1) }
const app = await startFresh({ port: 9397, data: path.join(root, 'profile'), env: { MM_TEST_WINDOW_SIZE: '1440x900' } })
try {
  await wait(1500)
  await app.open(path.join(root, 'projects', 'Demo Video.montage.json'))
  await wait(2500)
  await app.ev(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Advanced')?.click(); await new Promise((r) => setTimeout(r, 2500)); return 1`)
  await app.ev(`const t = document.querySelector('.mixer-drawer-toggle'); if (t && t.getAttribute('aria-expanded') === 'true') t.click(); await new Promise((r) => setTimeout(r, 800)); return 1`)
  const f = path.join(shotsDir, 'ux-video-timeline-headers.png')
  await app.shot(f)
  log('shot ' + f, existsSync(f))
} catch (e) { console.log('FAIL', String(e?.stack ?? e)) }
await app.stop()
process.exit(0)
