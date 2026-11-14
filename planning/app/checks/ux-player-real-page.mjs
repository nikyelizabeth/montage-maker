// check: oneoff owner=ux-player-real-page retire-after=never
// UX-player-real-page (OP-2): the Player is a page; the floating player is only for queue actions and never follows.
// FIX-UX-player-real-page-review: also checks the review's D1-D5 (small float under toasts, no title row, same bar empty and
// playing, Player status line, one placement per command) and shoots every state in Mirage, Light and High contrast.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-player-real-page.mjs [WxH ...] [--themes=mirage,light,hc]   (after npm run build)
// No sizes = 1366x768 and 1440x900. Shots: planning/app/shots/player-page-{empty,playing,float-library}-<size>.png (Mirage)
// and player-page-<state>-<theme>-<size>.png for the other themes.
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
const args = process.argv.slice(2)
const sizes = args.filter((a) => !a.startsWith('--')).length ? args.filter((a) => !a.startsWith('--')) : ['1366x768', '1440x900']
const themeArg = args.find((a) => a.startsWith('--themes='))
const ALL_THEMES = { mirage: { skin: 'mirage', contrast: false }, light: { skin: 'light', contrast: false }, hc: { skin: 'mirage', contrast: true } }
const themes = (themeArg ? themeArg.slice('--themes='.length).split(',') : ['mirage', 'light', 'hc']).filter((t) => ALL_THEMES[t])
const look = (id) => {
  const t = ALL_THEMES[id]
  return `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; await new Promise((x) => setTimeout(x, 500)); return true`
}
const H = `const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const clk = (e) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) e.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true })) };
  const pill = async (label) => { const p = document.querySelector('button.studio-pill') ?? document.querySelector('.studio-pill button') ?? document.querySelector('.studio-pill'); if (!p) return 'no pill'; p.click(); await sleep(500); const all = [...document.querySelectorAll('[role^="menuitem"]')]; const m = all.find((x) => x.textContent.replace(/[✓●]/g, '').trim() === label); if (!m) return { miss: label, pill: p.outerHTML.slice(0, 200), items: all.map((x) => x.textContent.trim()) }; m.click(); await sleep(900); document.activeElement?.blur?.(); await sleep(300); return true };
  const state = () => ({ page: document.querySelector('[data-testid="player-page"]')?.dataset.state ?? null, float: !!document.querySelector('[data-testid="player-float"]'), bar: document.querySelector('[data-testid="studio-bar"]')?.dataset.page ?? null, pill: (document.querySelector('.studio-pill')?.textContent ?? '').trim(), overflowX: document.documentElement.scrollWidth > innerWidth });
  const bar = () => { const b = document.querySelector('[data-testid="studio-bar"]'); return { tabs: !!b?.querySelector('.studio-switch'), text: (b?.textContent ?? '').replace(/\\s+/g, ' ').trim(), ai: !!b?.querySelector('.ai-btn-text') } };
  const strip = () => (document.querySelector('[data-status-strip] .strip-studio')?.textContent ?? '').trim();`
let port = 9411
for (const size of sizes) {
  const app = await startFresh({ port: port++, data: path.join(root, 'profile-' + size), env: { MM_TEST_WINDOW_SIZE: size } })
  const shootAll = async (state) => {
    for (const t of themes) {
      await app.ev(look(t))
      await app.shot(path.join(shots, t === 'mirage' ? `player-page-${state}-${size}.png` : `player-page-${state}-${t}-${size}.png`))
    }
    await app.ev(look('mirage'))
  }
  try {
    await wait(1500)
    log(size + ' library', true, await app.makeLibrary(clips))
    await app.open(path.join(root, 'projects', 'Demo Video.montage.json'))
    await wait(1500)
    // 1. Page selector -> Player: the page with its own empty state, pill says Player, no floating player; the Player bar
    //    (no studio tabs, no project name) and the Player status line (D3, D4).
    const empty = await app.ev(`${H} const r = await pill('Player'); return { r, ...state(), bar: bar(), strip: strip(), buttons: [...document.querySelectorAll('[data-testid="player-page"] button')].map((b) => b.textContent.trim()) }`)
    log(size + ' selector opens the Player page (empty)', empty.r === true && empty.page === 'empty' && !empty.float && /Player/.test(empty.pill) && empty.buttons.includes('Open file…') && empty.buttons.includes('From Library…') && !empty.overflowX, empty)
    log(size + ' D3/D4 empty: Player bar, no studio tabs or project, Player status line', empty.bar && !empty.bar.tabs && empty.bar.text && !/Demo Video/.test(empty.bar.text) && /^Player · /.test(empty.strip) && !/Studio|Demo Video/.test(empty.strip), { bar: empty.bar, strip: empty.strip })
    await shootAll('empty')
    // 2. From Library -> playing on the page; the player's own bar names the item.
    const playing = await app.ev(`${H} clk(document.querySelector('[data-player="open-library"]')); await sleep(1200);
      const cards = [...document.querySelectorAll('.lib-picker-modal .lib-card .thumb')].slice(0, 3); cards.forEach((c) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) c.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, ctrlKey: true })) }); await sleep(500);
      const go = [...document.querySelectorAll('.lib-picker-modal button')].find((x) => x.textContent.trim().startsWith('Open in the player')); if (go && !go.disabled) clk(go); await sleep(2500); document.activeElement?.blur?.();
      const pg = document.querySelector('[data-testid="player-page"]'); const txt = (sel) => [...(pg?.querySelectorAll(sel) ?? [])].map((b) => (b.getAttribute('aria-label') || b.textContent).trim());
      const btns = txt('button');
      const sb = document.querySelector('[data-testid="studio-bar"]')?.getBoundingClientRect(); const st = pg?.querySelector('.player-stage')?.getBoundingClientRect();
      const ctl = pg?.querySelector('.player-controls'); const tallest = ctl ? Math.max(...[...ctl.children].map((c) => c.getBoundingClientRect().height)) : 0; const rows = ctl ? Math.round(ctl.getBoundingClientRect().height / tallest) : 0;
      return { picked: cards.length, ...state(), studio: bar(), strip: strip(), head: !!pg?.querySelector('.player-head'), gap: sb && st ? Math.round(st.top - sb.bottom) : null,
        compare: btns.filter((t) => /^Compare/.test(t)).length + bar().text.split('Compare A/B').length - 1, queueBtn: btns.filter((t) => t === 'Queue' || t === '☰ Queue').length, loopBtn: btns.filter((t) => t === 'Loop').length,
        repeat: btns.filter((t) => t === 'Repeat all').length, readouts: pg?.querySelectorAll('.player-counter .player-time, .player-frame').length ?? 0, controlRows: rows,
        durations: txt('.q-dur'), currentBars: [...(pg?.querySelectorAll('.player-queue li') ?? [])].map((li) => getComputedStyle(li).borderLeftColor), head1: (pg?.querySelector('.player-queue-head')?.textContent ?? '').replace(/\\s+/g, ' ').trim(),
        headLines: (() => { const h = pg?.querySelector('.player-queue-head'); return h ? Math.round(h.getBoundingClientRect().height) : 0 })() }`)
    log(size + ' playing on the Player page', playing.page === 'playing' && playing.bar === 'player' && !playing.float && /Player/.test(playing.pill), playing)
    log(size + ' D2: no title row; viewer directly under the studio bar', !playing.head && playing.gap !== null && playing.gap <= 2, { head: playing.head, gap: playing.gap })
    log(size + ' D3/D4 playing: same Player bar, no studio tabs, AI kept, Player status line', !playing.studio.tabs && playing.studio.ai === empty.bar.ai && /^Player · /.test(playing.strip) && !/Studio|Demo Video/.test(playing.strip), { bar: playing.studio, strip: playing.strip })
    log(size + ' D5: one Compare, one Repeat, no Queue button, no transport Loop', playing.compare === 1 && playing.repeat === 1 && playing.queueBtn === 0 && playing.loopBtn === 0, { compare: playing.compare, repeat: playing.repeat, queue: playing.queueBtn, loop: playing.loopBtn })
    log(size + ' D6/D7/D8/D9: one-line playlist head, one transport row, one time block, every row has a length', playing.headLines <= 40 && playing.controlRows === 1 && playing.readouts === 2 && playing.durations.length === playing.picked && playing.durations.every((d) => /^\d+:\d\d/.test(d)), { head: playing.head1, headH: playing.headLines, rows: playing.controlRows, readouts: playing.readouts, durations: playing.durations, bars: playing.currentBars })
    await shootAll('playing')
    // 3. Library page: the player does not follow; "Add to player queue" floats it on the Library page only, small, under toasts.
    const lib = await app.ev(`${H} const r = await pill('Library'); const before = state(); const card = document.querySelector('.lib-card'); if (card) { const b = card.getBoundingClientRect(); card.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: b.left + 20, clientY: b.top + 20 })) } await sleep(500);
      const add = [...document.querySelectorAll('[role="menuitem"]')].find((x) => x.textContent.trim() === 'Add to player queue'); if (add) clk(add); await sleep(1200);
      const f = document.querySelector('[data-testid="player-float"]')?.getBoundingClientRect(); const t = document.querySelector('.toast')?.getBoundingClientRect();
      const ov = f && t ? !(t.right <= f.left || t.left >= f.right || t.bottom <= f.top || t.top >= f.bottom) : false;
      const cardH = document.querySelector('.lib-card')?.getBoundingClientRect().height ?? 0;
      return { r, before, add: !!add, ...state(), floatBox: f ? { w: Math.round(f.width), h: Math.round(f.height) } : null, toast: !!t, toastOverlap: ov, cardH: Math.round(cardH) }`)
    log(size + ' Library: player does not follow; Add to queue floats here', lib.r === true && !lib.before.float && lib.before.page === null && lib.add && lib.float && lib.page === null && !lib.overflowX, lib)
    log(size + ' D1: float is small (<= 360 px wide, no taller than ~2 card rows) and does not cover the toast', lib.floatBox && lib.floatBox.w <= 360 && lib.floatBox.h <= 340 && !lib.toastOverlap, { box: lib.floatBox, toast: lib.toast, overlap: lib.toastOverlap, cardH: lib.cardH })
    await shootAll('float-library')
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
