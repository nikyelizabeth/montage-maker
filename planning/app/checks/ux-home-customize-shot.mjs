// check: oneoff owner=ux-home-customize-shot retire-after=never
// UX-fidelity-home-b CP2: shot of Home with the Customize panel open, then after hiding a section and reordering.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-home-customize-shot.mjs   (after npm run build)
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const out = { checks: [] }
const log = (name, pass, detail) => { out.checks.push({ name, pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const root = path.join(tmpdir(), `mm-home-custom-${Date.now()}`)
const gen = spawnSync('npm run fixture:demo -- --kind all --out "' + root + '"', { shell: true, cwd: process.cwd(), encoding: 'utf8', maxBuffer: 1 << 24 })
if (gen.status !== 0) { console.log('FAIL fixture:demo', gen.stderr); process.exit(1) }
const dir = path.join(shotsDir, 'fixtures')
mkdirSync(dir, { recursive: true })
const app = await startFresh({ port: 9392, data: path.join(root, 'profile'), env: { MM_TEST_WINDOW_SIZE: '1440x900', MM_FLAG_MUSIC_STUDIO: '1' } })
try {
  await wait(1500)
  const click = (sel) => app.ev(`const b = document.querySelector('${sel}'); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  log('open Customize', (await click('[data-hub="customize"]')) === true)
  const panel = await app.ev(`return !!document.querySelector('[data-hub="customize-panel"]')`)
  log('panel visible', panel === true)
  const f1 = path.join(dir, 'home-customize.png')
  await app.shot(f1)
  log('shot home-customize', existsSync(f1))
  // Apply the Focused preset and shoot the result.
  const preset = await app.ev(`const b = [...document.querySelectorAll('[aria-label="Presets"] button')].find((x) => x.textContent.includes('Focused')); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  log('Focused preset applied', preset === true)
  const f2 = path.join(dir, 'home-customize-focused.png')
  await app.shot(f2)
  log('shot home-customize-focused', existsSync(f2))
} catch (e) { console.log('FAIL', String(e?.stack ?? e)) }
await app.stop()
process.exit(0)
