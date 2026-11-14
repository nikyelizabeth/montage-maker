// check: oneoff owner=ux-home-compact-shot retire-after=never
// UX-fidelity-home-b CP4: shot of Home at 1366x768 (HomeCompact).
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-home-compact-shot.mjs   (after npm run build)
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const log = (name, pass, detail) => console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
const root = path.join(tmpdir(), `mm-home-compact-${Date.now()}`)
const gen = spawnSync('npm run fixture:demo -- --kind all --out "' + root + '"', { shell: true, cwd: process.cwd(), encoding: 'utf8', maxBuffer: 1 << 24 })
if (gen.status !== 0) { console.log('FAIL fixture:demo', gen.stderr); process.exit(1) }
const dir = path.join(shotsDir, 'fixtures')
mkdirSync(dir, { recursive: true })
const app = await startFresh({ port: 9394, data: path.join(root, 'profile'), env: { MM_TEST_WINDOW_SIZE: '1366x768', MM_FLAG_MUSIC_STUDIO: '1' } })
try {
  await wait(1500)
  const m = await app.ev(`return { w: innerWidth, h: innerHeight, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight }`)
  log('viewport', true, m)
  log('no horizontal overflow', m.sw <= m.w + 1, m)
  const f = path.join(dir, 'home-compact.png')
  await app.shot(f)
  log('shot home-compact', existsSync(f))
} catch (e) { console.log('FAIL', String(e?.stack ?? e)) }
await app.stop()
process.exit(0)
