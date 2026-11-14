// check: oneoff owner=ux-home-fidelity-shot retire-after=never
// UX-home-fidelity-rebuild CP4: Home shots (Mirage 1440x900, Light, High contrast) with fixture data.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-home-fidelity-shot.mjs   (after npm run build)
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const log = (name, pass, detail) => console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
const root = path.join(tmpdir(), `mm-home-fid-${Date.now()}`)
const gen = spawnSync('npm run fixture:demo -- --kind all --out "' + root + '"', { shell: true, cwd: process.cwd(), encoding: 'utf8', maxBuffer: 1 << 24 })
if (gen.status !== 0) { console.log('FAIL fixture:demo', gen.stderr); process.exit(1) }
const dir = path.join(shotsDir, 'fixtures')
mkdirSync(dir, { recursive: true })
const app = await startFresh({ port: 9395, data: path.join(root, 'profile'), env: { MM_TEST_WINDOW_SIZE: '1440x900', MM_FLAG_MUSIC_STUDIO: '1' } })
try {
  await wait(1800)
  const m = await app.ev(`return { w: innerWidth, h: innerHeight, sw: document.documentElement.scrollWidth, cards: document.querySelectorAll('.hub-recent-thumb').length, blank: document.querySelectorAll('.hub-recent-blank').length }`)
  log('metrics', true, m)
  const shot = async (name) => { const f = path.join(dir, name); await app.shot(f); log('shot ' + name, existsSync(f)) }
  await shot('home-fidelity-mirage.png')
  await app.ev(`document.documentElement.dataset.theme = 'light'; return true`)
  await wait(500)
  await shot('home-fidelity-light.png')
  await app.ev(`document.documentElement.dataset.theme = 'dark'; document.documentElement.dataset.contrast = 'high'; return true`)
  await wait(500)
  await shot('home-fidelity-hc.png')
  // Continue card: open a fixture project, return Home (Home button by its title), shoot the card with the saved cover.
  await app.ev(`document.documentElement.dataset.contrast = 'normal'; delete document.documentElement.dataset.contrast; return true`)
  await app.open(path.join(root, 'projects', 'Home 1 Summer Trip.montage.json'), { music: true })
  await wait(3500)
  const home = await app.ev(`const sl = (ms) => new Promise((r) => setTimeout(r, ms));
    const f = [...document.querySelectorAll('button, [role="menuitem"]')].find((x) => x.textContent.trim() === 'File'); if (!f) return 'no File menu';
    f.click(); await sl(400);
    const it = [...document.querySelectorAll('[role="menuitem"]')].find((x) => /^Home\\b/.test(x.textContent.trim())); if (!it) return 'no Home item';
    it.click(); await sl(1500); return true`)
  log('back to Home', home === true, home)
  const c = await app.ev(`const card = document.querySelector('.hub-continue-card'); const cov = document.querySelector('.hub-continue-cover'); const r = cov?.getBoundingClientRect(); return { card: !!card, img: cov?.tagName === 'IMG', strip: cov?.classList.contains('hub-continue-strip') ?? null, w: Math.round(r?.width ?? 0), h: Math.round(r?.height ?? 0) }`)
  log('diag', true, await app.ev(`return { cont: document.querySelector('.hub-continue-name')?.textContent, recents: [...document.querySelectorAll('.hub-recent-card')].map((x) => x.title + ' | ' + (x.querySelector('img') ? 'img' : 'blank')) }`))
  log('continue card has a real cover (not a strip)', c.card && c.img && !c.strip, c)
  await shot('home-fidelity-continue.png')
} catch (e) { console.log('FAIL', String(e?.stack ?? e)) }
await app.stop()
process.exit(0)
