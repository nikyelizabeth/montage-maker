// check: oneoff owner=ux-player-fidelity-shot retire-after=never
// UX-player-fidelity-shots: Player shots (Mirage + Light + High-contrast) at several sizes/scales with a 4-item playlist.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-player-fidelity-shot.mjs [WxH[@dpr] ...]   (after npm run build)
// No arguments = 1366x768, 2560x1440, 3440x1440 and 1920x1080@1.5 (150 %). PLAYER_SIZE env is still accepted as one size.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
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
const args = process.argv.slice(2)
const configs = (args.length ? args : process.env.PLAYER_SIZE ? [process.env.PLAYER_SIZE] : ['1366x768', '2560x1440', '3440x1440', '1920x1080@1.5']).map((a) => {
  const [size, dpr] = a.split('@')
  return { size, dpr: dpr || '', sfx: '-' + size + (dpr ? `@${dpr}` : '') }
})
const clk = `const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const clk = (e) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) e.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true })) };`
let port = 9397
for (const cfg of configs) {
  const tag = cfg.sfx
  const env = { MM_TEST_WINDOW_SIZE: cfg.size }
  if (cfg.dpr) env.MM_TEST_DPR = cfg.dpr
  const app = await startFresh({ port: port++, data: path.join(root, 'profile' + tag.replace(/[^\w]/g, '_')), env })
  try {
    await wait(1500)
    log(tag + ' library', true, await app.makeLibrary(clips))
    await app.open(path.join(root, 'projects', 'Demo Video.montage.json'))
    await wait(1500)
    await app.ev(`${clk} const m = [...document.querySelectorAll('button, [role="menuitem"]')].find((x) => x.textContent.trim() === 'Player'); if (m) clk(m); await sleep(500); return !!m`)
    await app.ev(`${clk} const m = [...document.querySelectorAll('[role="menuitem"]')].find((x) => /^Open (the )?(Media )?Player/i.test(x.textContent.trim()) || /Media Player/i.test(x.textContent)); if (m) clk(m); await sleep(1000); return !!m`)
    await app.ev(`${clk} const b = document.querySelector('[data-player="open-library"]'); if (b) clk(b); await sleep(1200); return !!b`)
    const opened = await app.ev(`${clk} const cards = [...document.querySelectorAll('.lib-picker-modal .lib-card .thumb')].slice(0, 4); cards.forEach((c) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) c.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, ctrlKey: true })) }); await sleep(500); const go = [...document.querySelectorAll('.lib-picker-modal button.primary')].find((x) => x.textContent.trim().startsWith('Open in the player')); if (go && !go.disabled) clk(go); await sleep(2000); return { player: !!document.querySelector('.player'), picked: cards.length }`)
    log(tag + ' open-player', !!opened?.player, opened)
    // Queue + Info panels open (PlayerV5 shows both).
    await app.ev(`const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const click = (t) => { const b = [...document.querySelectorAll('.player button')].find((x) => x.textContent.trim().includes(t)); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); return !!b }; click('Queue'); await sleep(500); click('Info'); await sleep(900); return true`)
    // Measured header height vs the fixed --player-top (72px) so a wrong value at 150 % shows up.
    const metrics = `const q = (s) => document.querySelector(s)?.getBoundingClientRect(); const r = (b) => b && [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; const hdr = [...document.querySelectorAll('header, .topbar, .menu-row, [role="menubar"]')].map((e) => Math.round(e.getBoundingClientRect().bottom)); return { theme: document.documentElement.dataset.theme, contrast: document.documentElement.dataset.contrast ?? null, dock: r(q('.player-dock')), queue: r(q('.player-queue')), queueHead: (document.querySelector('.player-queue')?.textContent ?? '').slice(0, 24), rows: document.querySelectorAll('.player-queue li, .player-queue [role="listitem"], .player-queue button').length, hdrBottoms: hdr, sw: document.documentElement.scrollWidth, w: innerWidth, overflowX: document.documentElement.scrollWidth > innerWidth }`
    for (const [name, theme, hc] of [['mirage', null, false], ['light', 'light', false], ['hc', 'dark', true]]) {
      if (theme) await app.ev(`const d = document.documentElement.dataset; d.theme = ${JSON.stringify(theme)}; d.skin = ${JSON.stringify(theme)}; if (${hc}) d.contrast = 'high'; else delete d.contrast; await new Promise((r) => setTimeout(r, 900)); return true`)
      const m = await app.ev(metrics)
      log(tag + ' metrics-' + name, !m.overflowX, m)
      const f = path.join(dir, `player-${name}${tag}.png`)
      await app.shot(f)
      log(tag + ' shot ' + name, existsSync(f), f)
      // Side-by-side vs PlayerV3 for the first (Mirage) shot of the 1366x768 run.
      if (name === 'mirage' && (cfg.size === '1366x768' || cfg.size === '1440x900') && !cfg.dpr) {
        const b64 = (p) => 'data:image/png;base64,' + readFileSync(p).toString('base64')
        const board = b64(path.join(process.cwd(), 'planning', 'designs', 'concept', 'PlayerV3.png'))
        const live = b64(f)
        await app.ev(`const o = document.createElement('div'); o.id = 'sbs';
          o.style.cssText = 'position:fixed;inset:0;z-index:999999;background:#000;display:flex;gap:8px;padding:8px;align-items:flex-start';
          const mk = (src, label) => { const w = document.createElement('div'); w.style.cssText = 'flex:1;min-width:0;color:#ddd;font:12px sans-serif'; const i = new Image(); i.src = src; i.style.cssText = 'width:100%;height:auto'; w.append(label, document.createElement('br'), i); o.append(w); return i };
          const imgs = [mk(${JSON.stringify(board)}, 'Board: PlayerV3.png'), mk(${JSON.stringify(live)}, 'Live app 1366x768 Mirage')];
          document.body.append(o);
          await Promise.all(imgs.map((i) => i.decode().catch(() => null)));
          return true`)
        await wait(300)
        const sbs = path.join(dir, cfg.size === '1440x900' ? 'player.png' : 'player-vs-playerv3-side-by-side.png')
        await app.shot(sbs)
        log(tag + ' side-by-side', existsSync(sbs), sbs)
        await app.ev(`document.getElementById('sbs')?.remove(); return true`)
      }
    }
  } catch (e) { console.log('FAIL', tag, String(e?.stack ?? e)) }
  await app.stop()
}
process.exit(0)
