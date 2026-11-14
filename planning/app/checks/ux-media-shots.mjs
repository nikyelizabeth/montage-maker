// check: oneoff owner=ux-media-shots retire-after=never
// UX-app-wide-design-standard-c2 cp1: Library (grid), Browser (nav bar + Private badge), Jobs (progress + Pause/Cancel)
// and Media Player (transport + queue) in Mirage and Light at 1280x800. 8 PNGs under planning/app/shots/ux-media-<surface>-<theme>.png.
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-media-shots.mjs
// Isolated data under %TEMP%\mm-h1 (startFresh); the test convert writes only to %TEMP%; never touches stable data.
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = { shots: [], notes: [] }
const note = (k, v) => { out.notes.push([k, v]); console.log('NOTE', k, typeof v === 'string' ? v : JSON.stringify(v).slice(0, 500)) }
const shotFile = (surface, theme) => path.join(shotsDir, `ux-media-${surface}-${theme}.png`)
const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) };`
const pause = (ms) => `await new Promise((r) => setTimeout(r, ${ms}))`

// Test convert settings (the DEFAULT_CONVERT values from src/shared/convert.ts, with the photo op imageConvert (PNG -> JPEG) and a %TEMP% destination).
// A picture batch keeps the job running long enough to show progress with Pause and Cancel.
const convertSettings = {
  op: 'imageConvert', quality: 90, imageFormat: 'jpeg', resizeFormat: 'keep', maxWidth: null, maxHeight: null, allowUpscale: false,
  videoQuality: 'standard', crf: 20, gifWidth: 480, gifFps: 12, gifMaxDuration: 10, trimStart: 0, trimDuration: null,
  audioFormat: 'm4a', audioCopy: true, destination: path.join(tmpdir(), `mm-c2-convert-${Date.now()}`), keepFolders: false
}
mkdirSync(convertSettings.destination, { recursive: true })
const tm = path.join(process.cwd(), 'planning', 'spikes', 'tm')
const many = path.join(tm, 'many')
const jobFiles = readdirSync(many).filter((f) => /\.png$/i.test(f)).slice(0, 3000).map((f) => ({ path: path.join(many, f), kind: 'image', naturalDuration: null, width: 640, height: 480 }))

const app = await startFresh({ port: 9396, env: { MM_TEST_WINDOW_SIZE: '1280x800' } })
const shot = async (surface, theme) => {
  const f = shotFile(surface, theme)
  await app.shot(f)
  out.shots.push(f)
}
// Views are the header tabs (the user's click); returns false when the tab is not there.
const view = (label) => app.ev(`${clickJs} const b = [...document.querySelectorAll('.header-row2 button, .view-tabs button, [role="tablist"] button')].find((x) => x.textContent.trim().startsWith(${JSON.stringify(label)})); if (b) clk(b); ${pause(1200)}; return !!b`)
// A menu bar item, then one of its entries (e.g. Edit > Preferences). Reports the entries when the one asked for is missing.
const menu = (top, item) => app.ev(`${clickJs} const t = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.trim() === ${JSON.stringify(top)}); if (!t) return 'no menu'; clk(t); ${pause(400)}; const items = [...document.querySelectorAll('[role="menuitem"]')].map((x) => x.textContent.trim()); const m = [...document.querySelectorAll('[role="menuitem"]')].find((x) => x.textContent.trim().startsWith(${JSON.stringify(item)})); if (!m) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return { missing: true, items: items.slice(0, 40) } } clk(m); ${pause(800)}; return 'ok'`)
const esc = () => app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); ${pause(300)}; return true`)
const browserTargets = async () => (await app.targets()).filter((t) => t.url.includes('view=browser'))
const pickOf = (t) => (x) => x.webSocketDebuggerUrl === t.webSocketDebuggerUrl

try {
  await wait(2000)
  // Library: 24 real pictures from the test media, so the grid shows cards with their status badges.
  const files = readdirSync(many).filter((f) => /\.png$/i.test(f)).slice(0, 24).map((f) => path.join(many, f))
  const imp = await app.ev(`await window.api.library.create(); const n = await window.api.library.import(${JSON.stringify(files)}, 'copy', null, false, 'keep'); for (let i = 0; i < 60; i++) { const s = await window.api.library.snapshot(); if ((s.assets ?? s.items ?? []).length >= ${files.length}) break; ${pause(1000)} } const s = await window.api.library.snapshot(); return { n, assets: (s.assets ?? s.items ?? []).length }`, 200000)
  note('import', imp)

  for (const theme of ['mirage', 'light']) {
    // Theme chosen like a user: Edit > Preferences > Appearance theme card.
    note(`theme-${theme}`, await menu('Edit', 'Preferences'))
    note(`theme-card-${theme}`, await app.ev(`${clickJs} const c = document.querySelector('[data-theme-preview="${theme}"]'); if (c) clk(c); ${pause(700)}; return !!c`))
    // Close the Preferences dialog with its own Close button (Escape does not close it), then check the skin applied.
    note('prefs-closed', await app.ev(`${clickJs} const c = [...document.querySelectorAll('.modal button, [role="dialog"] button')].find((x) => x.textContent.trim() === 'Close' || x.textContent.trim() === 'Done'); if (c) clk(c); ${pause(500)}; return !!c`))
    await esc()
    note(`skin-${theme}`, await app.ev(`return document.documentElement.dataset.skin`))

    note(`library-${theme}-view`, await view('Library'))
    await wait(800)
    note('library-cards', await app.ev(`return document.querySelectorAll('.lib-card').length`))
    await shot('library', theme)

    // Browser: the Private window (nav bar, tools bar and the Private Browsing badge) is the surface shot.
    note(`browser-${theme}-view`, await view('Browser'))
    note('private-toggle', await app.ev(`${clickJs} const b = document.querySelector('[data-testid="browser-private-toggle"]'); if (b) clk(b); ${pause(2500)}; return !!b`))
    const priv = []
    for (const t of await browserTargets()) {
      const badge = await app.evOn(pickOf(t), `return !!document.querySelector('[data-testid="browser-private-badge"]')`).catch((e) => `err ${e.message}`)
      if (badge === true) priv.push(t)
    }
    note('private-windows', priv.length)
    if (priv.length) {
      await app.shotOf(pickOf(priv[0]), shotFile('browser', theme))
      out.shots.push(shotFile('browser', theme))
      // Close the private window again (its own Private toggle), so the next steps start from the main window.
      await app.evOn(pickOf(priv[0]), `${clickJs} const b = document.querySelector('[data-testid="browser-private-toggle"]'); if (b) clk(b); ${pause(1200)}; return !!b`, 3000).catch(() => null)
    } else {
      await shot('browser', theme)
      note('browser-badge-missing', 'no private window with the badge; main browser window shot instead')
    }

    // Jobs: one real video-to-MP4 convert (into %TEMP%) so the row shows progress with Pause and Cancel.
    const job = await app.ev(`return await window.api.jobs.addConvert(${JSON.stringify(jobFiles)}, ${JSON.stringify(convertSettings)}, null, null)`).catch((e) => ({ error: String(e.message) }))
    note(`job-${theme}`, job)
    await wait(1200)
    note(`jobs-${theme}-view`, await view('Jobs'))
    await wait(800)
    note('jobs-state', await app.ev(`const t = document.body.innerText.replace(/\\s+/g, ' '); return { pause: /\\bPause\\b/.test(t), cancel: [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Cancel'), progress: document.querySelectorAll('[role="progressbar"]').length, rows: document.querySelectorAll('[data-job-id], .job-row, .jobs-row').length }`))
    await shot('jobs', theme)

    // Media Player: Media > Open Media Player > Open from Library… > pick pictures > Open in the player.
    // The Media Player is a tile on Home (File > Home), like the user's start screen.
    note(`home-${theme}`, await menu('File', 'Home'))
    note(`player-open-${theme}`, await app.ev(`${clickJs} const t = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith('Media Player')); if (t) clk(t); ${pause(1200)}; return !!t`))
    note('player-library', await app.ev(`${clickJs} const b = document.querySelector('[data-player="open-library"]'); if (b) clk(b); ${pause(1200)}; return !!b`))
    note('player-pick', await app.ev(`${clickJs} const cards = [...document.querySelectorAll('.lib-picker-modal .lib-card .thumb')].slice(0, 3); cards.forEach((c) => clk(c)); ${pause(500)}; const go = [...document.querySelectorAll('.lib-picker-modal button.primary')].find((x) => x.textContent.trim().startsWith('Open in the player')); if (go && !go.disabled) clk(go); ${pause(1500)}; return { cards: cards.length, selected: document.querySelectorAll('.lib-picker-modal .lib-card.selected').length, primary: [...document.querySelectorAll('.lib-picker-modal button.primary')].map((x) => x.textContent.trim() + (x.disabled ? ' (disabled)' : '')), opened: !!go && !go.disabled }`))
    // Show the queue rows (the Queue toggle in the player's transport row), like the user does.
    note('player-queue', await app.ev(`${clickJs} const q = [...document.querySelectorAll('.player button')].find((x) => x.textContent.includes('Queue')); if (q) clk(q); ${pause(700)}; return { toggled: !!q, rows: document.querySelectorAll('.player-queue li, .player li').length }`))
    await shot('player', theme)
    await app.ev(`${clickJs} const c = document.querySelector('[aria-label="Close the player"]'); if (c) clk(c); ${pause(500)}; return true`)
  }
} catch (e) {
  out.error = String(e?.message ?? e)
  console.log('ERROR', out.error)
} finally {
  writeFileSync(path.join(shotsDir, 'ux-media-shots-log.json'), JSON.stringify(out, null, 1))
  await app.stop()
}
console.log(JSON.stringify({ shots: out.shots.length, error: out.error ?? null }))
