// check: oneoff owner=ux-video-inspector-tabs-shot retire-after=never
// UX-video-inspector-tabs: Advanced video editor with clips selected -> Inspector tabs + label/value rows.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-video-inspector-tabs-shot.mjs   (after npm run build)
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'

const log = (name, pass, detail) => console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
const root = path.join(tmpdir(), `mm-video-insp-${Date.now()}`)
const gen = spawnSync('npm run fixture:demo -- --kind video --out "' + root + '"', { shell: true, cwd: process.cwd(), encoding: 'utf8', maxBuffer: 1 << 24 })
if (gen.status !== 0) { console.log('FAIL fixture:demo', gen.stderr); process.exit(1) }
const dir = path.join(process.cwd(), 'planning', 'reports', 'fidelity')
mkdirSync(dir, { recursive: true })
const app = await startFresh({ port: 9397, data: path.join(root, 'profile'), env: { MM_TEST_WINDOW_SIZE: '1440x900' } })
try {
  await wait(1500)
  await app.open(path.join(root, 'projects', 'Demo Video.montage.json'))
  await wait(2500)
  await app.ev(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Advanced')?.click(); await new Promise((r) => setTimeout(r, 2500)); return 1`)
  const sel = await app.ev(`const c = document.querySelector('[role="application"][aria-label^="Timeline"]'); if (!c) return false; c.focus(); c.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', ctrlKey: true, bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 800)); return true`)
  log('selected', sel)
  log('tabs', true, await app.ev(`return { kind: document.querySelector('.inspector')?.dataset.kind, tabs: [...document.querySelectorAll('.inspector-tabs [role="tab"]')].map((t) => t.textContent) }`))
  log('rows', true, await app.ev(`const l = document.querySelector('.inspector-body .ui-section-body > label'); if (!l) return { found: false }; const s = l.querySelector('select,input'); const a = l.getBoundingClientRect(); const b = s.getBoundingClientRect(); return { found: true, display: getComputedStyle(l).display, labelLeft: Math.round(a.left), controlRight: Math.round(a.right - b.right), controlLeft: Math.round(b.left - a.left) }`))
  const f = path.join(dir, 'video-advanced.png')
  await app.shot(f)
  log('shot', existsSync(f))
} catch (e) { console.log('FAIL', String(e?.stack ?? e)) }
await app.stop()
process.exit(0)
