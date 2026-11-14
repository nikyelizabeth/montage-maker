// check: oneoff owner=ux-audit-shots retire-after=never
// UX-AUDIT-organisation-map-and-usability step 2: real-screen usability pass.
// Drives the built app (isolated data under %TEMP%, dark Mirage theme = default) through the beginner / intermediate / pro
// journeys of every studio and page at one window size, saves a screenshot per stop and records DOM facts the audit needs
// (visible bar controls, menu items per studio, which key opens Command Search, unnamed buttons).
// Run (after npm run build): node planning/app/checks/ux-audit-shots.mjs 1366x768   (and again with 1920x1080)
// Writes planning/app/shots/ux-audit-<size>-<stop>.png and planning/app/shots/ux-audit-<size>.json.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const size = process.argv[2] ?? '1366x768'
const out = { size, at: new Date().toISOString(), stops: {}, notes: [] }
const shot = async (app, stop) => { const f = path.join(shotsDir, `ux-audit-${size}-${stop}.png`); await app.shot(f); return path.relative(process.cwd(), f) }

// In-page helpers, prepended to every script.
const H = `
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const press = (el) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); };
const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth; };
const name = (el) => (el.getAttribute('aria-label') || el.textContent || el.title || '').replace(/\\s+/g, ' ').trim();
const closeAll = async () => { for (let i = 0; i < 3; i++) { document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(150); } };
const pill = async (label) => {
  const p = document.querySelector('.studio-bar .studio-pill, .studio-pill'); if (!p) return 'no-pill';
  press(p); p.click(); await wait(400);
  const it = [...document.querySelectorAll('[role="menuitemradio"], [role="menuitem"]')].find((e) => e.textContent.trim().replace(/^[●•✓\\s]+/, '') === label);
  if (!it) { await closeAll(); return 'no-item:' + label; }
  it.click(); await wait(1500); return 'ok';
};
// Visible controls of the top bar and studio bar, and names that appear twice there.
const bars = () => {
  const els = [...document.querySelectorAll('.header-row1 button, .studio-bar button, .studio-bar [role="radio"], .hub-top button, header button')].filter(vis);
  const names = els.map(name).filter(Boolean);
  const dup = [...new Set(names.filter((n, i) => names.indexOf(n) !== i))];
  const unnamed = els.filter((e) => !name(e)).length;
  return { controls: [...new Set(names)], duplicates: dup, unnamed };
};
// Opens a top-level menu of the menu row and returns its visible item labels (submenus listed by name only).
const menu = async (label) => {
  await closeAll();
  let b = [...document.querySelectorAll('.menu-bar button, [role="menubar"] button, [role="menubar"] [role="menuitem"]')].find((x) => x.textContent.replace('&', '').trim() === label);
  if (!b) {
    const burger = document.querySelector('button[aria-label="Menu"]'); if (!burger) return { err: 'no-menu-row' };
    press(burger); await wait(400);
    b = [...document.querySelectorAll('[role="menuitem"]')].find((x) => x.textContent.trim().startsWith(label));
  }
  if (!b) return { err: 'no-menu:' + label };
  press(b); await wait(500);
  const items = [...document.querySelectorAll('[role="menu"] [role="menuitem"], [role="menu"] [role="menuitemcheckbox"], [role="menu"] [role="menuitemradio"]')].filter(vis).map((e) => ({ t: name(e).replace(/(Ctrl|Alt|Shift|F\\d+)[+\\w]*$/, '').trim(), off: e.getAttribute('aria-disabled') === 'true' || e.disabled }));
  return { items };
};
const searchOpen = () => !![...document.querySelectorAll('[role="dialog"], .command-search, [data-testid="command-search"]')].find((d) => vis(d) && /command|search/i.test(d.getAttribute('aria-label') ?? d.className ?? ''));
const key = async (k, mods) => { const o = { key: k, code: 'Key' + k.toUpperCase(), bubbles: true, cancelable: true, ...mods }; (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', o)); window.dispatchEvent(new KeyboardEvent('keydown', o)); await wait(500); };
`
const run = (app, body, ms = 30000) => app.ev(H + body, ms)

let app
try {
  app = await startFresh({ port: 9483, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
  const S = out.stops

  // --- Home, first run (beginner: what is the first action?) ---
  S.home = { shot: await shot(app, 'home'), ...(await run(app, `return { bars: bars(), tiles: [...document.querySelectorAll('[data-hub]')].filter(vis).map((e) => e.getAttribute('data-hub') + ':' + name(e).slice(0, 40)) }`)) }

  // --- Music beginner: New > Music gives a starter song ---
  S.musicNew = await run(app, `const c = document.querySelector('[data-hub="new-music"]'); if (!c) return { err: 'no new-music card' }; c.click(); await wait(700);
    const dlg = document.querySelector('[role="dialog"]'); const dialog = dlg ? { text: dlg.innerText.slice(0, 300), buttons: [...dlg.querySelectorAll('button')].map(name) } : null;
    return { dialog }`)
  S.musicNew.shotDialog = await shot(app, 'music-new-dialog')
  await run(app, `document.querySelector('[data-testid="nm-create"]')?.click(); await wait(2500); return true`)
  const music = await app.ev(`return (await window.api.getSession())?.project?.music ?? null`)
  if (!music) out.notes.push('no default song from New Music Project')
  for (const v of ['arrange', 'mix', 'edit']) {
    S[`music-${v}`] = await run(app, `document.querySelector('[data-testid="music-view-${v}"]')?.click(); await wait(1200); return { bars: bars() }`)
    S[`music-${v}`].shot = await shot(app, `music-${v}`)
  }
  await run(app, `document.querySelector('[data-testid="music-view-arrange"]')?.click(); await wait(600); return true`)
  S.musicMenus = {}
  for (const m of ['File', 'Edit', 'View', 'Media']) S.musicMenus[m] = await run(app, `return await menu(${JSON.stringify(m)})`)
  S.musicMenus.shotEdit = await (async () => { await run(app, `await menu('Edit'); return true`); return shot(app, 'music-menu-edit') })()
  // U2 (3490z1): the Music File menu, to read "Export video…" next to "Export ▸".
  S.musicMenus.shotFile = await (async () => { await run(app, `await closeAll(); await menu('File'); return true`); return shot(app, 'music-menu-file') })()
  await run(app, `await closeAll(); return true`)

  // --- Video: a small project with photos (intermediate) + the song merged so Music Video has both ---
  await run(app, `return await pill('Video Studio')`)
  await wait(1200)
  S.videoEmpty = { bars: (await run(app, `return bars()`)), shot: await shot(app, 'video-empty-or-current') }
  const file = await app.makeProject({
    name: 'ux-audit',
    panels: [
      { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' },
      { rect: { x: 0.5, y: 0, w: 0.5, h: 0.5 }, media: 'images/photo02.png' },
      { rect: { x: 0.5, y: 0.5, w: 0.5, h: 0.5 }, media: 'images/photo03.png' }
    ]
  })
  if (music) { const p = JSON.parse(readFileSync(file, 'utf8')); p.music = music; writeFileSync(file, JSON.stringify(p)) }
  await app.open(file, { music: !!music })
  await wait(3000)
  await run(app, `return await pill('Video Studio')`)
  // Quick mode (beginner) then Advanced (intermediate/pro).
  S.videoQuick = await run(app, `const q = document.querySelector('[data-mode="quick"]'); if (q) { q.click(); await wait(1500); } return { found: !!q, bars: bars() }`)
  S.videoQuick.shot = await shot(app, 'video-quick')
  S.videoAdvanced = await run(app, `document.querySelector('[data-mode="advanced"]')?.click(); await wait(2000); return { bars: bars(), timelineToolbar: [...document.querySelectorAll('.tl-toolbar button')].filter(vis).map(name), editTools: [...document.querySelectorAll('.edit-toolbar button, [aria-label="Edit tools"] button')].filter(vis).map(name) }`)
  S.videoAdvanced.shot = await shot(app, 'video-advanced')
  S.videoMenus = {}
  for (const m of ['File', 'Edit', 'View', 'Media', 'Tools', 'Window']) S.videoMenus[m] = await run(app, `return await menu(${JSON.stringify(m)})`)
  await run(app, `await menu('Edit'); return true`)
  S.videoMenus.shotEdit = await shot(app, 'video-menu-edit')
  await run(app, `await closeAll(); return true`)
  // Pro: the timeline clip context menu (right click on the first clip row).
  S.videoContext = await run(app, `const c = document.querySelector('.tl-scroll canvas, .timeline canvas'); if (!c) return { err: 'no timeline canvas' };
    const r = c.getBoundingClientRect(); const x = r.left + 150, y = r.top + 40;
    c.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: x, clientY: y, button: 0 })); c.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, clientX: x, clientY: y, button: 0 }));
    await wait(300); c.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 2 })); await wait(600);
    return { items: [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].filter(vis).map(name) }`)
  S.videoContext.shot = await shot(app, 'video-context-menu')
  await run(app, `await closeAll(); return true`)
  // Command Search: which key opens it (the UI advertises Ctrl K).
  S.searchKeys = await run(app, `await closeAll(); document.body.focus();
    await key('k', { ctrlKey: true }); const ctrlK = searchOpen(); await closeAll();
    await key('p', { ctrlKey: true, shiftKey: true }); const ctrlShiftP = searchOpen();
    return { ctrlK, ctrlShiftP }`)
  S.searchKeys.shot = await shot(app, 'command-search')
  await run(app, `await closeAll(); return true`)

  // --- Music Video (combined) ---
  S.combined = await run(app, `const r = await pill('Music Video Studio'); await wait(1500); return { r, bars: bars(), exportControls: [...document.querySelectorAll('.studio-bar button')].filter(vis).map(name).filter((n) => /export/i.test(n)) }`)
  S.combined.shot = await shot(app, 'combined')
  S.combinedMenus = { Edit: await run(app, `return await menu('Edit')`) }
  await run(app, `await closeAll(); return true`)

  // --- Music with content (pro) ---
  S.music = await run(app, `const r = await pill('Music Studio'); await wait(1500); return { r, bars: bars(), transport: [...document.querySelectorAll('.music-transport button, [data-testid="music-transport"] button, .transport button')].filter(vis).map(name) }`)
  S.music.shot = await shot(app, 'music-song')

  // --- Pages ---
  // L2 (3490z1): the Split page is listed as "Split / Trim" (registry shortLabel ?? label) and only in the Video / Music
  // Video pill (navModel), so that stop switches to Video Studio first.
  // The Browser stop runs last (after Home below): once the Browser page is shown, synthetic pill clicks no longer open
  // the pill menu (every later stop read "no-item"), see the 3490z1 report.
  for (const [k, label, from] of [['library', 'Library'], ['player', 'Player'], ['jobs', 'Jobs'], ['split', 'Split / Trim', 'Video Studio'], ['convert', 'Convert']]) {
    S[k] = await run(app, `${from ? `await pill(${JSON.stringify(from)}); await wait(1200);` : ''} const r = await pill(${JSON.stringify(label)}); await wait(1800); return { r, bars: bars(), buttons: [...document.querySelectorAll('main button, .page button, button')].filter(vis).map(name).filter(Boolean).slice(0, 60) }`)
    S[k].shot = await shot(app, k)
  }
  // Settings: Edit > Preferences…
  S.prefs = await run(app, `await pill('Video Studio'); await wait(1000); await menu('Edit'); const it = [...document.querySelectorAll('[role="menuitem"]')].find((e) => name(e).startsWith('Preferences')); it?.click(); await wait(1200);
    const d = [...document.querySelectorAll('[role="dialog"]')].find(vis); return { open: !!d, tabs: d ? [...d.querySelectorAll('[role="tab"], nav button')].map(name) : [] }`)
  S.prefs.shot = await shot(app, 'preferences')
  await run(app, `await closeAll(); return true`)
  // Home with a recent project (returning user).
  S.homeReturn = await run(app, `const r = await pill('Home'); await wait(1500); return { r, bars: bars() }`)
  S.homeReturn.shot = await shot(app, 'home-return')
  S.browser = await run(app, `await key('1', { ctrlKey: true, altKey: true, code: 'Digit1' }); await wait(1500); const r = await pill('Browser'); await wait(1800); return { r, bars: bars(), buttons: [...document.querySelectorAll('main button, .page button, button')].filter(vis).map(name).filter(Boolean).slice(0, 60) }`)
  S.browser.shot = await shot(app, 'browser')
  // Probe for the report: after the Browser page opens, does `app.ev` still reach the app window's studio pill?
  S.browserPillAfter = await run(app, `const p = document.querySelector('.studio-bar .studio-pill, .studio-pill'); if (!p) return { pill: false, url: location.href }; press(p); p.click(); await wait(400); const n = document.querySelectorAll('[role="menuitemradio"], [role="menuitem"]').length; await closeAll(); return { items: n }`)
} catch (e) {
  out.error = String(e?.stack ?? e)
} finally {
  await app?.stop()
}
const f = path.join(shotsDir, `ux-audit-${size}.json`)
writeFileSync(f, JSON.stringify(out, null, 2) + '\n')
console.log(JSON.stringify({ size, error: out.error ?? null, stops: Object.keys(out.stops), notes: out.notes }))
console.log('wrote', f)
process.exitCode = out.error ? 1 : 0
