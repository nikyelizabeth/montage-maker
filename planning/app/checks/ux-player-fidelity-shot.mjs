// UX-fidelity-docs-browser-player cp4: Player shot (Mirage 1440x900) with a populated queue from the demo video fixture.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-player-fidelity-shot.mjs   (after npm run build)
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'

const log = (name, pass, detail) => console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
const root = path.join(tmpdir(), `mm-player-fid-${Date.now()}`)
const gen = spawnSync('npm run fixture:demo -- --kind video --out "' + root + '"', { shell: true, cwd: process.cwd(), encoding: 'utf8', maxBuffer: 1 << 24 })
if (gen.status !== 0) { console.log('FAIL fixture:demo', gen.stderr); process.exit(1) }
const dir = path.join(process.cwd(), 'planning', 'reports', 'fidelity')
mkdirSync(dir, { recursive: true })
const clips = [1, 2, 3].map((i) => path.join(root, 'media', `clip${i}.mp4`)).filter(existsSync)
const app = await startFresh({ port: 9397, data: path.join(root, 'profile'), env: { MM_TEST_WINDOW_SIZE: '1440x900' } })
try {
  await wait(1500)
  log('library', true, await app.makeLibrary(clips))
  await app.open(path.join(root, 'projects', 'Demo Video.montage.json'))
  await wait(1500)
  await app.ev(`const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const b = [...document.querySelectorAll('button')].find((x) => (x.closest('.view-tabs') || x.closest('[role="tablist"]') || x.closest('nav')) && x.textContent.trim().startsWith('Library')); if (b) b.click(); await sleep(900); return !!b`)
  const opened = await app.ev(`const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const c = document.querySelector('.lib-card'); if (!c) return false; c.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })); await sleep(2000); return true`)
  log('open-player', opened)
  log('metrics', true, await app.ev(`const q = (s) => document.querySelector(s)?.getBoundingClientRect(); const r = (b) => b && [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; return { player: !!document.querySelector('.player'), main: r(q('.player-main')), info: r(q('dl.player-info')), counter: r(q('.player-counter')), seek: r(q('.player [aria-label="Seek"]')), thumbs: document.querySelectorAll('.player-queue img, .player-queue canvas').length, sw: document.documentElement.scrollWidth, w: innerWidth }`))
  const f = path.join(dir, 'player-app.png')
  await app.shot(f)
  log('shot player-app.png', existsSync(f))
  // Second shot with the Queue and Info panels open (PlayerV5 shows both).
  log('open-panels', true, await app.ev(`const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const click = (t) => { const b = [...document.querySelectorAll('.player button')].find((x) => x.textContent.trim().includes(t)); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); return !!b }; const q = click('Queue'); await sleep(500); const i = click('Info'); await sleep(900); return { q, i, queue: !!document.querySelector('.player-queue'), info: !!document.querySelector('dl.player-info'), thumbs: document.querySelectorAll('.player-queue img, .player-queue canvas').length, sw: document.documentElement.scrollWidth, w: innerWidth }`))
  const f2 = path.join(dir, 'player-app-panels.png')
  await app.shot(f2)
  log('shot player-app-panels.png', existsSync(f2))
  // Light and High-contrast variants (panels open), overflow check each.
  for (const [name, theme, hc] of [['light', 'light', false], ['hc', 'dark', true]]) {
    await app.ev(`const d = document.documentElement.dataset; d.theme = ${JSON.stringify(theme)}; d.skin = ${JSON.stringify(theme)}; if (${hc}) d.contrast = 'high'; else delete d.contrast; await new Promise((r) => setTimeout(r, 900)); return true`)
    log('metrics-' + name, true, await app.ev(`return { theme: document.documentElement.dataset.theme, contrast: document.documentElement.dataset.contrast ?? null, player: !!document.querySelector('.player'), bg: getComputedStyle(document.body).backgroundColor, sw: document.documentElement.scrollWidth, w: innerWidth }`))
    const fx = path.join(dir, `player-app-${name}.png`)
    await app.shot(fx)
    log('shot ' + name, existsSync(fx))
  }
} catch (e) { console.log('FAIL', String(e?.stack ?? e)) }
await app.stop()
process.exit(0)
