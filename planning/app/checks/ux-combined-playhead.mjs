// check: oneoff owner=ux-combined-playhead retire-after=never
// UX-combined-unified-timeline-d cp2: ONE playhead in Combined, label widths match, scrub on the music ruler moves it.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-combined-playhead.mjs
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'

const root = path.join(tmpdir(), `mm-combined-ph-${Date.now()}`)
const gen = spawnSync('npm run fixture:demo -- --kind combined --out "' + root + '"', { shell: true, cwd: process.cwd(), encoding: 'utf8', maxBuffer: 1 << 24 })
if (gen.status !== 0) { console.log('FAIL fixture'); process.exit(1) }
const proj = path.join(root, 'projects', 'Demo Combined.montage.json')
const app = await startFresh({ port: 9399, data: path.join(root, 'profile'), env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1440x900' } })
let fails = 0
const log = (ok, name, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`) }
try {
  await wait(1500)
  await app.open(proj, { music: true })
  await wait(2500)
  const res = await app.ev(`
    const t = [...document.querySelectorAll('button')].find((x) => /^(Video|Music|Combined)\\s*▾?$/.test(x.textContent.trim()) && /switch Studio/i.test(x.getAttribute('aria-label') || ''))
    let b = document.querySelector('[data-studio="combined"]')
    if (!b && t) { t.click(); await new Promise((r) => setTimeout(r, 300)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^Combined/.test(x.textContent.trim())) }
    b?.click()
    await new Promise((r) => setTimeout(r, 800))
    ;[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced')?.click()
    await new Promise((r) => setTimeout(r, 2500))
    const root = document.querySelector('[data-testid=combined-timeline]')
    const ruler = document.querySelector('[data-testid=arr-ruler]')
    const rr = ruler.getBoundingClientRect()
    const head = document.querySelector('.arr-head')
    const before = document.querySelector('[data-testid=combined-playhead]')?.getBoundingClientRect().x ?? null
    const x = rr.x + 300
    ruler.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: x, clientY: rr.y + 4 }))
    window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 600))
    const after = document.querySelector('[data-testid=combined-playhead]')?.getBoundingClientRect().x ?? null
    return { phs: root ? root.querySelectorAll('.ph').length : -1, headW: head ? head.getBoundingClientRect().width : null, before, after, clickX: x }`)
  console.log(JSON.stringify(res))
  log(res.phs === 1, 'one .ph in combined-timeline', String(res.phs))
  log(res.headW > 0, 'music .arr-head width', String(res.headW))
  log(res.after !== null && Math.abs(res.after - res.clickX) < 14, 'ruler scrub moves the one playhead', `${res.before} -> ${res.after} (click ${res.clickX})`)
  await app.shot(path.join(process.cwd(), 'planning', 'reports', 'fidelity', 'combined-playhead.png'))
} catch (e) { log(false, 'harness', String(e?.stack ?? e)) }
await app.stop()
process.exit(fails ? 1 : 0)
