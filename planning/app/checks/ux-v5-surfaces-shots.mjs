// check: oneoff owner=ux-v5-surfaces-shots retire-after=never
// UX-visual-polish-v5-surfaces-shots: Home, Player (queue stripes + stage glow), Browser Private tab
// in every theme (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast) at 1440x900.
 // Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-v5-surfaces-shots.mjs
 // (after npm run build)
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'

const log = (name, pass, detail) => console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
const outDir = path.join(shotsDir, 'v5-surfaces')
mkdirSync(outDir, { recursive: true })

const THEMES = [
  { id: 'mirage', skin: 'mirage', theme: 'dark', hc: false },
  { id: 'studio', skin: 'studio', theme: 'dark', hc: false },
  { id: 'hardware', skin: 'hardware', theme: 'dark', hc: false },
  { id: 'light', skin: 'light', theme: 'light', hc: false },
  { id: 'gray', skin: 'gray', theme: 'dark', hc: false },
  { id: 'pink', skin: 'pink', theme: 'dark', hc: false },
  { id: 'hc', skin: 'mirage', theme: 'dark', hc: true }
]

const setThemeBody = (t) => `const r = document.documentElement;
  r.dataset.skin = ${JSON.stringify(t.skin)};
  r.dataset.theme = ${JSON.stringify(t.theme)};
  r.dataset.accent = r.dataset.accent || 'mirage';
  if (${t.hc}) r.dataset.contrast = 'high'; else delete r.dataset.contrast;
  window.dispatchEvent(new Event('mm-appearance'));
  await new Promise((x) => setTimeout(x, 500));
  return { skin: r.dataset.skin, theme: r.dataset.theme, contrast: r.dataset.contrast ?? null }`

const clickJs = `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const clk = (e) => { if (!e) return; for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) e.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); };`

const root = path.join(tmpdir(), `mm-v5-surf-${Date.now()}`)
const gen = spawnSync('npm run fixture:demo -- --kind all --out "' + root + '"', { shell: true, cwd: process.cwd(), encoding: 'utf8', maxBuffer: 1 << 24 })
if (gen.status !== 0) { console.log('FAIL fixture:demo', gen.stderr || gen.stdout); process.exit(1) }

const results = { themes: {}, shots: [], fails: 0 }
const fail = (name, detail) => { results.fails++; log(name, false, detail) }

const app = await startFresh({
  port: 9411,
  data: path.join(root, 'profile'),
  env: { MM_TEST_WINDOW_SIZE: '1440x900', MM_FLAG_MUSIC_STUDIO: '1' }
})

try {
  await wait(1800)

  // ---- Home (every theme) ----
  const homeMetrics = `const cards = [...document.querySelectorAll('.hub-recent-card')];
    const imgs = [...document.querySelectorAll('.hub-recent-thumb img, img.hub-recent-thumb')];
    const blanks = document.querySelectorAll('.hub-recent-blank').length;
    return {
      hub: !!document.querySelector('.hub-view'),
      daypart: document.querySelector('.hub-view')?.dataset.daypart ?? null,
      cards: cards.length,
      thumbs: imgs.length,
      blanks,
      skin: document.documentElement.dataset.skin,
      contrast: document.documentElement.dataset.contrast ?? null
    }`
  for (const t of THEMES) {
    const applied = await app.ev(setThemeBody(t))
    const m = await app.ev(homeMetrics)
    const file = path.join(outDir, `home-${t.id}-1440x900.png`)
    await app.shot(file)
    const ok = existsSync(file) && m.hub && applied.skin === t.skin
    log(`home-${t.id}`, ok, { file: path.relative(process.cwd(), file), applied, ...m })
    if (!ok) fail(`home-${t.id}`, { applied, m })
    results.shots.push(file)
    results.themes[`home-${t.id}`] = { applied, ...m, file }
  }

  // ---- Player with a multi-item queue (stripes + stage glow) ----
  const clips = [1, 2, 3, 4, 5, 6].map((i) => path.join(root, 'media', `clip${i}.mp4`)).filter(existsSync)
  log('player-library', true, await app.makeLibrary(clips.length ? clips : ['videos/clip01.mp4', 'images/photo01.png', 'images/photo02.png', 'images/photo03.png']))
  await app.open(path.join(root, 'projects', 'Demo Video.montage.json'))
  await wait(1500)
  // Open docked Player via Tools/Media path used by other checks (no top-level Player menu).
  const openedMenu = await app.ev(`${clickJs}
    let m = [...document.querySelectorAll('button, [role="menuitem"]')].find((x) => x.textContent.trim() === 'Media');
    if (m) clk(m); await sleep(400);
    let it = [...document.querySelectorAll('[role="menuitem"]')].find((x) => /Open (the )?(Media )?Player/i.test(x.textContent.trim()) || /Media Player/i.test(x.textContent));
    if (!it) {
      m = [...document.querySelectorAll('button, [role="menuitem"]')].find((x) => x.textContent.trim() === 'Player');
      if (m) clk(m); await sleep(400);
      it = [...document.querySelectorAll('[role="menuitem"]')].find((x) => /Open (the )?(Media )?Player/i.test(x.textContent.trim()) || /Media Player/i.test(x.textContent));
    }
    if (it) clk(it); await sleep(900);
    return !!it`)
  log('player-menu', !!openedMenu, { openedMenu })
  await app.ev(`${clickJs} const b = document.querySelector('[data-player="open-library"]'); if (b) clk(b); await sleep(1200); return !!b`)
  const opened = await app.ev(`${clickJs}
    const cards = [...document.querySelectorAll('.lib-picker-modal .lib-card .thumb')].slice(0, 4);
    cards.forEach((c) => { for (const ev of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) c.dispatchEvent(new MouseEvent(ev, { bubbles: true, cancelable: true, ctrlKey: true })); });
    await sleep(400);
    const go = [...document.querySelectorAll('.lib-picker-modal button.primary')].find((x) => /Open in the player/i.test(x.textContent.trim()));
    if (go && !go.disabled) clk(go);
    await sleep(2000);
    return { player: !!document.querySelector('.player'), picked: cards.length }`)
  log('player-open', !!opened?.player, opened)
  await app.ev(`${clickJs}
    const click = (t) => { const b = [...document.querySelectorAll('.player button')].find((x) => x.textContent.trim().includes(t)); if (b && b.getAttribute('aria-pressed') !== 'true') clk(b); return !!b };
    click('Queue'); await sleep(500); return true`)

  const playerMetrics = `
    const rows = [...document.querySelectorAll('.player-queue li')];
    const colours = rows.slice(0, 4).map((li) => getComputedStyle(li).borderLeftColor);
    const uniq = new Set(colours).size;
    const stage = document.querySelector('.player-stage');
    const glow = stage ? getComputedStyle(stage).boxShadow : null;
    return {
      rows: rows.length,
      colours,
      stripeVariety: uniq,
      glow,
      glowOn: !!(glow && glow !== 'none'),
      skin: document.documentElement.dataset.skin,
      contrast: document.documentElement.dataset.contrast ?? null
    }`

  for (const t of THEMES) {
    const applied = await app.ev(setThemeBody(t))
    const m = await app.ev(playerMetrics)
    const file = path.join(outDir, `player-${t.id}-1440x900.png`)
    await app.shot(file)
    const ok = existsSync(file) && m.rows >= 2 && m.stripeVariety >= 2 && m.glowOn
    log(`player-${t.id}`, ok, { file: path.relative(process.cwd(), file), applied, ...m })
    if (!ok) fail(`player-${t.id}`, { applied, m })
    results.shots.push(file)
    results.themes[`player-${t.id}`] = { applied, ...m, file }
  }

  // ---- Browser Private tab (separate private window) ----
  // Return to a studio with Browser page, then open a Private window.
  await app.ev(`${clickJs}
    const home = [...document.querySelectorAll('button, [role="menuitem"]')].find((x) => /^Home\\b/.test(x.textContent.trim()) && x.closest('[role="menubar"], .menu-row, header'));
    // Prefer page selector → Browser
    const pill = document.querySelector('.studio-pill, [aria-label$="(switch Studio)"]');
    if (pill) { clk(pill); await sleep(400); }
    const br = [...document.querySelectorAll('[role="menuitemradio"], [role="menuitem"]')].find((x) => x.textContent.trim().startsWith('Browser'));
    if (br) { clk(br); await sleep(1200); }
    return { browserView: !!document.querySelector('.browser-view'), pill: !!pill, br: !!br }`)

  const privOpen = await app.ev(`return await window.api.browser.do('newPrivateWindow')`)
  log('private-window-api', !!privOpen?.ok, privOpen)
  await wait(2000)

  const privTargets = []
  for (const t of await app.targets()) {
    const badge = await app.evOn((x) => x.webSocketDebuggerUrl === t.webSocketDebuggerUrl, `return !!document.querySelector('[data-testid="browser-private-badge"], .browser-view.private')`).catch(() => false)
    if (badge) privTargets.push(t)
  }
  log('private-windows', privTargets.length > 0, { count: privTargets.length })

  if (!privTargets.length) {
    fail('private-window', 'no private window with badge')
  } else {
    const pick = (x) => x.webSocketDebuggerUrl === privTargets[0].webSocketDebuggerUrl
    const privateMetrics = `
      const tab = document.querySelector('.browser-view.private .browser-tab, .browser-tab');
      const cs = tab ? getComputedStyle(tab) : null;
      const shadow = cs?.boxShadow ?? null;
      const edge = !!(shadow && /inset/i.test(shadow) && shadow !== 'none');
      const strip = document.querySelector('.browser-view.private .browser-tabs');
      const stripBorder = strip ? getComputedStyle(strip).borderBottomColor : null;
      return {
        private: !!document.querySelector('.browser-view.private, [data-private="true"]'),
        tabs: document.querySelectorAll('.browser-tab').length,
        edge,
        shadow,
        stripBorder,
        skin: document.documentElement.dataset.skin,
        contrast: document.documentElement.dataset.contrast ?? null
      }`
    for (const t of THEMES) {
      await app.evOn(pick, setThemeBody(t))
      const m = await app.evOn(pick, privateMetrics)
      const file = path.join(outDir, `browser-private-${t.id}-1440x900.png`)
      await app.shotOf(pick, file)
      const ok = existsSync(file) && m.private && m.edge
      log(`browser-private-${t.id}`, ok, { file: path.relative(process.cwd(), file), ...m })
      if (!ok) fail(`browser-private-${t.id}`, m)
      results.shots.push(file)
      results.themes[`browser-private-${t.id}`] = { ...m, file }
    }
  }
} catch (e) {
  fail('exception', String(e?.stack ?? e))
  console.log('FAIL', String(e?.stack ?? e))
}

await app.stop()

const summary = path.join(outDir, 'summary.json')
writeFileSync(summary, JSON.stringify({ fails: results.fails, shotCount: results.shots.length, themes: results.themes }, null, 2))
console.log(JSON.stringify({ fails: results.fails, shotCount: results.shots.length, summary }, null, 2))
process.exit(results.fails ? 1 : 0)
