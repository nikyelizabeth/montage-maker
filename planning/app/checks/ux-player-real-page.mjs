// UX-player-real-page (OP-2): the Player is a page; the floating player is only for queue actions and never follows.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-player-real-page.mjs [WxH ...]   (after npm run build)
// No arguments = 1366x768 and 1440x900. Shots: planning/app/shots/player-page-{empty,playing,float-library}-<size>.png
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'

let fails = 0
const log = (name, pass, detail) => {
  if (!pass) fails++
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}
const root = path.join(tmpdir(), `mm-player-page-${Date.now()}`)
const gen = spawnSync('npm run fixture:demo -- --kind video --out "' + root + '"', { shell: true, cwd: process.cwd(), encoding: 'utf8', maxBuffer: 1 << 24 })
if (gen.status !== 0) { console.log('FAIL fixture:demo', gen.stderr); process.exit(1) }
const shots = path.join(process.cwd(), 'planning', 'app', 'shots')
const clips = [1, 2, 3, 4].map((i) => path.join(root, 'media', `clip${i}.mp4`)).filter(existsSync)
const sizes = process.argv.slice(2).length ? process.argv.slice(2) : ['1366x768', '1440x900']
const H = `const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const clk = (e) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) e.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true })) };
  const pill = async (label) => { const p = document.querySelector('button.studio-pill') ?? document.querySelector('.studio-pill button') ?? document.querySelector('.studio-pill'); if (!p) return 'no pill'; p.click(); await sleep(500); const all = [...document.querySelectorAll('[role^="menuitem"]')]; const m = all.find((x) => x.textContent.replace(/[✓●]/g, '').trim() === label); if (!m) return { miss: label, pill: p.outerHTML.slice(0, 200), items: all.map((x) => x.textContent.trim()) }; m.click(); await sleep(900); return true };
  const state = () => ({ page: document.querySelector('[data-testid="player-page"]')?.dataset.state ?? null, float: !!document.querySelector('[data-testid="player-float"]'), bar: document.querySelector('[data-testid="studio-bar"]')?.dataset.page ?? null, pill: (document.querySelector('.studio-pill')?.textContent ?? '').trim(), overflowX: document.documentElement.scrollWidth > innerWidth });`
let port = 9411
for (const size of sizes) {
  const app = await startFresh({ port: port++, data: path.join(root, 'profile-' + size), env: { MM_TEST_WINDOW_SIZE: size } })
  try {
    await wait(1500)
    log(size + ' library', true, await app.makeLibrary(clips))
    await app.open(path.join(root, 'projects', 'Demo Video.montage.json'))
    await wait(1500)
    // 1. Page selector -> Player: the page with its own empty state, pill says Player, no floating player.
    const empty = await app.ev(`${H} const r = await pill('Player'); return { r, ...state(), buttons: [...document.querySelectorAll('[data-testid="player-page"] button')].map((b) => b.textContent.trim()) }`)
    log(size + ' selector opens the Player page (empty)', empty.r === true && empty.page === 'empty' && !empty.float && /Player/.test(empty.pill) && empty.buttons.includes('Open file…') && empty.buttons.includes('From Library…') && !empty.overflowX, empty)
    await app.shot(path.join(shots, `player-page-empty-${size}.png`))
    // 2. From Library -> playing on the page; the player's own bar names the page.
    const playing = await app.ev(`${H} clk(document.querySelector('[data-player="open-library"]')); await sleep(1200);
      const cards = [...document.querySelectorAll('.lib-picker-modal .lib-card .thumb')].slice(0, 3); cards.forEach((c) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) c.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, ctrlKey: true })) }); await sleep(500);
      const go = [...document.querySelectorAll('.lib-picker-modal button')].find((x) => x.textContent.trim().startsWith('Open in the player')); if (go && !go.disabled) clk(go); await sleep(2000); return { picked: cards.length, ...state() }`)
    log(size + ' playing on the Player page', playing.page === 'playing' && playing.bar === 'player' && !playing.float && /Player/.test(playing.pill), playing)
    await app.shot(path.join(shots, `player-page-playing-${size}.png`))
    // 3. Library page: the player does not follow; "Add to player queue" floats it on the Library page only.
    const lib = await app.ev(`${H} const r = await pill('Library'); const before = state(); const card = document.querySelector('.lib-card'); if (card) { const b = card.getBoundingClientRect(); card.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: b.left + 20, clientY: b.top + 20 })) } await sleep(500);
      const add = [...document.querySelectorAll('[role="menuitem"]')].find((x) => x.textContent.trim() === 'Add to player queue'); if (add) clk(add); await sleep(1500); return { r, before, add: !!add, ...state() }`)
    log(size + ' Library: player does not follow; Add to queue floats here', lib.r === true && !lib.before.float && lib.before.page === null && lib.add && lib.float && lib.page === null && !lib.overflowX, lib)
    await app.shot(path.join(shots, `player-page-float-library-${size}.png`))
    // 4. Jobs and Home: the float never follows by itself; the queue is kept for the Player page.
    const jobs = await app.ev(`${H} const r = await pill('Jobs'); return { r, ...state() }`)
    log(size + ' Jobs: no floating player', jobs.r === true && !jobs.float, jobs)
    const home = await app.ev(`${H} const r = await pill('Home'); await sleep(600); return { r, ...state() }`)
    log(size + ' Home: no floating player', home.r === true && !home.float, home)
    // 5. Home's Player tab opens the Player page, which still has the queue.
    const tab = await app.ev(`${H} const t = [...document.querySelectorAll('.home-tabs button, .home-tabs [role="tab"]')].find((x) => x.textContent.trim() === 'Player'); if (t) clk(t); await sleep(1200); return { tab: !!t, ...state() }`)
    log(size + ' Home Player tab opens the Player page with the queue', tab.tab && tab.page === 'playing' && !tab.float, tab)
    // 6. ✕ closes the player; the page shows its empty state again.
    const closed = await app.ev(`${H} const x = document.querySelector('[data-testid="player-page"] button[aria-label="Close player"]'); if (x) clk(x); await sleep(800); return { x: !!x, ...state() }`)
    log(size + ' close returns to the empty Player page', closed.x && closed.page === 'empty', closed)
  } catch (e) { fails++; console.log('FAIL', size, String(e?.stack ?? e)) }
  await app.stop()
}
console.log(fails ? `FAILED ${fails}` : 'ALL PASS')
process.exit(0)
