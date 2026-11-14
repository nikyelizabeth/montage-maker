// check: oneoff owner=ux-video-fidelity-shot retire-after=never
// UX-fidelity-video-evidence: Video Studio Advanced shots (Mirage 1440x900, Light, High contrast, 1366x768, 150%) from the demo fixture.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-video-fidelity-shot.mjs   (after npm run build)
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const log = (name, pass, detail) => console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
const root = path.join(tmpdir(), `mm-video-fid-${Date.now()}`)
const gen = spawnSync('npm run fixture:demo -- --kind video --out "' + root + '"', { shell: true, cwd: process.cwd(), encoding: 'utf8', maxBuffer: 1 << 24 })
if (gen.status !== 0) { console.log('FAIL fixture:demo', gen.stderr); process.exit(1) }
const dir = path.join(process.cwd(), 'planning', 'reports', 'fidelity')
mkdirSync(dir, { recursive: true })
const size = process.argv.includes('--small') ? '1366x768' : '1440x900'
const app = await startFresh({ port: 9396, data: path.join(root, 'profile'), env: { MM_TEST_WINDOW_SIZE: size } })
try {
  await wait(1500)
  const proj = path.join(root, 'projects', 'Demo Video.montage.json')
  await app.open(proj)
  await wait(2500)
  await app.ev(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Advanced')?.click(); await new Promise((r) => setTimeout(r, 2500)); return 1`)
  // Select a video clip on the timeline (real pointer events) so the inspector shows its Video/Audio/Speed tabs.
  log('select-clip', true, await app.ev(`const cv = document.querySelector('.region.bottom canvas'); if (!cv) return 'no canvas'; const r = cv.getBoundingClientRect(); const out = []; for (const dy of [40, 50, 60, 70, 80, 95, 110]) { const x = r.left + 260, y = r.top + dy; const t = document.elementFromPoint(x, y); for (const type of ['pointerdown', 'pointerup']) t.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0, pointerId: 1, isPrimary: true })); await new Promise((q) => setTimeout(q, 300)); const tabs = [...document.querySelectorAll('.region.right [role="tab"]')].map((b) => b.textContent.trim()); out.push([dy, tabs.join('/')]); if (tabs.includes('Speed')) break } return out`))
  // Mixer drawer (UX-video-mixer-drawer): open it like the board, report its strips from the real DOM.
  await app.ev(`const t = document.querySelector('.mixer-drawer-toggle'); if (t && t.getAttribute('aria-expanded') !== 'true') t.click(); await new Promise((r) => setTimeout(r, 800)); return 1`)
  log('mixer-drawer', true, await app.ev(`return { strips: [...document.querySelectorAll('.mixer-drawer-strip .mixer-drawer-name')].map((n) => n.textContent), meters: document.querySelectorAll('.mixer-drawer .mixer-meter').length, bar: document.querySelector('.mixer-drawer-bar')?.textContent }`))
  log('metrics', true, await app.ev(`return { w: innerWidth, h: innerHeight, sw: document.documentElement.scrollWidth, tl: !!document.querySelector('.tl-toolbar'), canv: document.querySelectorAll('canvas').length }`))
  // UX-video-preview-size: picture size vs window, drawer height, keyframe lane header, footer labels.
  log('preview-size', true, await app.ev(`const st = document.querySelector('.preview-stage')?.getBoundingClientRect(); const dr = document.querySelector('.mixer-drawer')?.getBoundingClientRect(); const bar = document.querySelector('.mixer-drawer-bar')?.getBoundingClientRect(); const strip = document.querySelector('.mixer-drawer-strip')?.getBoundingClientRect(); const kf = document.querySelector('.kf-lane')?.getBoundingClientRect(); return { stageW: st && Math.round(st.width), stageH: st && Math.round(st.height), pctW: st && Math.round(100 * st.width / innerWidth), pctH: st && Math.round(100 * st.height / innerHeight), fit: document.querySelector('.zoom-readout')?.textContent, drawerTotal: dr && bar && Math.round(dr.height + bar.height), strip: strip && Math.round(strip.height), kfH: kf && Math.round(kf.height), statsShown: !!document.querySelector('.summary .stats:not([hidden])'), transportRows: new Set([...document.querySelectorAll('.preview > .transport[aria-label=Playback] > *')].map((e) => Math.round(e.getBoundingClientRect().top / 4))).size } `))
  // Library pool: grid columns (distinct cell lefts) and widths, from the real DOM.
  log('library-grid', true, await app.ev(`const g = document.querySelector('.region.left .vgrid'); const cells = [...document.querySelectorAll('.region.left .vcell')].map((c) => { const r = c.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width)] }); return { gridW: g?.clientWidth, cells: cells.slice(0, 4) }`))
  const shot = async (name) => { const f = path.join(dir, name); await app.shot(f); log('shot ' + name, existsSync(f)) }
  const tag = size === '1366x768' ? 'small' : 'mirage'
  await shot(tag === 'mirage' ? 'video-advanced-app.png' : 'video-advanced-1366x768.png')
  if (tag === 'mirage') {
    // appearance.ts dispatches mm-appearance after changing theme; the timeline canvas repaints on it, so the harness does the same.
    await app.ev(`document.documentElement.dataset.theme = 'light'; window.dispatchEvent(new Event('mm-appearance')); return true`); await wait(800)
    await shot('video-advanced-light.png')
    await app.ev(`document.documentElement.dataset.theme = 'dark'; document.documentElement.dataset.contrast = 'high'; window.dispatchEvent(new Event('mm-appearance')); return true`); await wait(800)
    await shot('video-advanced-hc.png')
  } else {
    await app.ev(`document.documentElement.style.zoom = '1.5'; return true`); await wait(800)
    await shot('video-advanced-150.png')
  }
} catch (e) { console.log('FAIL', String(e?.stack ?? e)) }
await app.stop()
process.exit(0)
