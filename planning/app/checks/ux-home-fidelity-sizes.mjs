// check: oneoff owner=ux-home-fidelity-sizes retire-after=never
// UX-home-thumbnails-and-evidence CP3: Home shots at 1366x768, 2560x1440, 3440x1440 and 150% (CSS zoom 1.5 at 1440x900 = 960x600 layout),
// plus a hover-actions shot. Fixture data with real covers. Run (after npm run build):
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-home-fidelity-sizes.mjs
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const log = (name, pass, detail) => console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
const stamp = Date.now()
const dir = path.join(shotsDir, 'fixtures')
mkdirSync(dir, { recursive: true })
const RUNS = [['1366x768', '1366x768', 1, 'home-fidelity-1366.png'], ['2560x1440', '2560x1440', 1, 'home-fidelity-2560.png'], ['3440x1440', '3440x1440', 1, 'home-fidelity-3440.png'], ['150%', '1440x900', 1.5, 'home-fidelity-150.png']]
for (const [label, size, zoom, file] of RUNS) {
  // A fresh fixture profile per run: a reused profile remembers the last view and would not open on Home.
  const root = path.join(tmpdir(), `mm-home-sizes-${stamp}-${file.replace(/\W/g, '')}`)
  const gen = spawnSync('npm run fixture:demo -- --kind all --out "' + root + '"', { shell: true, cwd: process.cwd(), encoding: 'utf8', maxBuffer: 1 << 24 })
  if (gen.status !== 0) { console.log('FAIL fixture:demo', gen.stderr); process.exit(1) }
  const app = await startFresh({ port: 9395, data: path.join(root, 'profile'), env: { MM_TEST_WINDOW_SIZE: size, MM_FLAG_MUSIC_STUDIO: '1' } })
  try {
    await wait(1800)
    if (zoom !== 1) { await app.ev(`document.documentElement.style.zoom = '${zoom}'; return true`); await wait(600) }
    const m = await app.ev(`return { w: innerWidth, h: innerHeight, sw: document.documentElement.scrollWidth, cards: document.querySelectorAll('.hub-recent-thumb').length, blank: document.querySelectorAll('.hub-recent-blank').length }`)
    log('metrics ' + label, m.blank === 0 && m.cards > 0, m)
    const f = path.join(dir, file)
    await app.shot(f)
    log('shot ' + file, existsSync(f))
    if (label === '1366x768') {
      // hover actions: they are display:none until the card is hovered/focused; focus the card button, which opens the row via :focus-within
      const r = await app.ev(`const b = document.querySelector('.hub-recent-card'); b.focus(); await new Promise((r) => setTimeout(r, 300)); const a = b.closest('.hub-recent-item').querySelector('.hub-recent-actions'); return { shown: !!a && getComputedStyle(a).display === 'flex', open: !!a?.querySelector('[data-hub="recent-open"]'), more: !!a?.querySelector('.hub-recent-more') }`)
      log('hover actions', r.shown && r.open && r.more, r)
      const h = path.join(dir, 'home-fidelity-hover.png')
      await app.shot(h)
      log('shot home-fidelity-hover.png', existsSync(h))
    }
  } catch (e) { console.log('FAIL', label, String(e?.stack ?? e)) }
  await app.stop()
}
process.exit(0)
