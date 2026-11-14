// check: oneoff owner=ux-ctrlk-groups-shot retire-after=never
// UX-fidelity-home-b CP3: shot of the Ctrl K dropdown with grouped results.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-ctrlk-groups-shot.mjs   (after npm run build)
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const log = (name, pass, detail) => console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
const root = path.join(tmpdir(), `mm-ctrlk-${Date.now()}`)
const gen = spawnSync('npm run fixture:demo -- --kind all --out "' + root + '"', { shell: true, cwd: process.cwd(), encoding: 'utf8', maxBuffer: 1 << 24 })
if (gen.status !== 0) { console.log('FAIL fixture:demo', gen.stderr); process.exit(1) }
const dir = path.join(shotsDir, 'fixtures')
mkdirSync(dir, { recursive: true })
const app = await startFresh({ port: 9393, data: path.join(root, 'profile'), env: { MM_TEST_WINDOW_SIZE: '1440x900', MM_FLAG_MUSIC_STUDIO: '1' } })
try {
  await wait(1500)
  await app.ev(`const b = document.querySelector('[data-testid="topbar-search"]'); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 500)); return true`)
  const open = await app.ev(`return !!document.querySelector('[data-testid="command-search-list"]')`)
  log('Ctrl K opens', open === true)
  const groups = await app.ev(`return [...document.querySelectorAll('[data-testid="command-search-group"]')].map((x) => x.textContent.trim())`)
  log('group headers shown', Array.isArray(groups) && groups.length > 0, groups)
  const f = path.join(dir, 'ctrlk-groups.png')
  await app.shot(f)
  log('shot ctrlk-groups', existsSync(f))
} catch (e) { console.log('FAIL', String(e?.stack ?? e)) }
await app.stop()
process.exit(0)
