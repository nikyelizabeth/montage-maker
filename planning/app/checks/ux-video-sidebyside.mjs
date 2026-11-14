// check: oneoff owner=ux-video-sidebyside retire-after=never
// UX-fidelity-video-evidence CP1: side-by-side PNG (app left, board right) built in a scratch app window.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-video-sidebyside.mjs
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const b64 = (f) => 'data:image/png;base64,' + readFileSync(f).toString('base64')
const left = b64(path.join(process.cwd(), 'planning', 'reports', 'fidelity', 'video-advanced-app.png'))
const right = b64(path.join(process.cwd(), 'planning', 'designs', 'concept', 'VideoEditor.png'))
const app = await startFresh({ port: 9397, env: { MM_TEST_WINDOW_SIZE: '2900x1000' } })
try {
  await wait(1200)
  await app.ev(`document.body.innerHTML = '<div style="position:fixed;inset:0;display:flex;gap:10px;background:#000"><img style="width:1440px;height:900px" src="${left}"><img style="width:1440px;height:900px" src="${right}"></div>'; await new Promise((r) => setTimeout(r, 800)); return 1`)
  await app.shot(path.join(process.cwd(), 'planning', 'reports', 'fidelity', 'video-advanced.png'))
  console.log('PASS side-by-side written')
} catch (e) { console.log('FAIL', String(e?.stack ?? e)) }
await app.stop()
process.exit(0)
