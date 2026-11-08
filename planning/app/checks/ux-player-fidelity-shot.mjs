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
const clips = [1, 2, 3, 4, 5, 6].map((i) => path.join(root, 'media', `clip${i}.mp4`)).filter(existsSync)
const app = await startFresh({ port: 9397, data: path.join(root, 'profile'), env: { MM_TEST_WINDOW_SIZE: process.env.PLAYER_SIZE || '1440x900' } })
const sfx = process.env.PLAYER_SIZE ? `-${process.env.PLAYER_SIZE}` : ''
try {
  await wait(1500)
  log('library', true, await app.makeLibrary(clips))
  await app.open(path.join(root, 'projects', 'Demo Video.montage.json'))
  await wait(1500)
  // Player menu > open the launcher > Open from Library… > pick the three clips > Open in the player.
  const clk = `const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const clk = (e) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) e.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true })) };`
  log('menu', true, await app.ev(`${clk} const m = [...document.querySelectorAll('button, [role="menuitem"]')].find((x) => x.textContent.trim() === 'Player'); if (m) clk(m); await sleep(500); return { menu: !!m, items: [...document.querySelectorAll('[role="menuitem"]')].map((x) => x.textContent.trim()).slice(0, 12) }`))
  log('launcher', true, await app.ev(`${clk} const m = [...document.querySelectorAll('[role="menuitem"]')].find((x) => /^Open (the )?(Media )?Player/i.test(x.textContent.trim()) || /Media Player/i.test(x.textContent)); if (m) clk(m); await sleep(1000); return { clicked: !!m, text: m?.textContent.trim() ?? null }`))
  await app.ev(`${clk} const b = document.querySelector('[data-player="open-library"]'); if (b) clk(b); await sleep(1200); return !!b`)
  const opened = await app.ev(`${clk} const cards = [...document.querySelectorAll('.lib-picker-modal .lib-card .thumb')].slice(0, 3); cards.forEach((c) => clk(c)); await sleep(500); const go = [...document.querySelectorAll('.lib-picker-modal button.primary')].find((x) => x.textContent.trim().startsWith('Open in the player')); if (go && !go.disabled) clk(go); await sleep(2000); return !!document.querySelector('.player')`)
  log('open-player', opened)
  log('metrics', true, await app.ev(`const q = (s) => document.querySelector(s)?.getBoundingClientRect(); const r = (b) => b && [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; return { player: !!document.querySelector('.player'), dock: r(q('.player-dock')), queue: r(q('.player-queue')), bar: r(q('.player-bar')), main: r(q('.player-main')), info: r(q('dl.player-info')), counter: r(q('.player-counter')), seek: r(q('.player [aria-label="Seek"]')), thumbs: document.querySelectorAll('.player-queue img, .player-queue canvas').length, sw: document.documentElement.scrollWidth, w: innerWidth }`))
  const f = path.join(dir, `player-app${sfx}.png`)
  await app.shot(f)
  log('shot player-app.png', existsSync(f))
  // Second shot with the Queue and Info panels open (PlayerV5 shows both).
  log('open-panels', true, await app.ev(`const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const click = (t) => { const b = [...document.querySelectorAll('.player button')].find((x) => x.textContent.trim().includes(t)); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); return !!b }; const q = click('Queue'); await sleep(500); const i = click('Info'); await sleep(900); return { q, i, queue: !!document.querySelector('.player-queue'), info: !!document.querySelector('dl.player-info'), thumbs: document.querySelectorAll('.player-queue img, .player-queue canvas').length, sw: document.documentElement.scrollWidth, w: innerWidth }`))
  const f2 = path.join(dir, `player-app-panels${sfx}.png`)
  await app.shot(f2)
  log('shot player-app-panels.png', existsSync(f2))
  // Light and High-contrast variants (panels open), overflow check each.
  for (const [name, theme, hc] of [['light', 'light', false], ['hc', 'dark', true]]) {
    await app.ev(`const d = document.documentElement.dataset; d.theme = ${JSON.stringify(theme)}; d.skin = ${JSON.stringify(theme)}; if (${hc}) d.contrast = 'high'; else delete d.contrast; await new Promise((r) => setTimeout(r, 900)); return true`)
    log('metrics-' + name, true, await app.ev(`return { theme: document.documentElement.dataset.theme, contrast: document.documentElement.dataset.contrast ?? null, player: !!document.querySelector('.player'), bg: getComputedStyle(document.body).backgroundColor, sw: document.documentElement.scrollWidth, w: innerWidth }`))
    const fx = path.join(dir, `player-app-${name}${sfx}.png`)
    await app.shot(fx)
    log('shot ' + name, existsSync(fx))
  }
} catch (e) { console.log('FAIL', String(e?.stack ?? e)) }
await app.stop()
process.exit(0)
