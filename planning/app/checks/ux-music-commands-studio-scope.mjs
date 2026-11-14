// check: oneoff owner=ux-music-commands-studio-scope retire-after=never
// UX-music-commands-studio-scope (F8): Video Ctrl K hides Clip gain / Pan law / Mix as audio;
// Music keeps them; Music View has no Montage; Media has Add audio + Import MIDI without video imports.
// After `npm run build` in lane B:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-music-commands-studio-scope.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const planningDir = path.resolve(here, '..', '..')
const repoGuess = path.resolve(planningDir, '..')
const laneb = path.resolve(repoGuess, '..', 'montage-maker-laneb')
// This worktree's build first (lane A fix); lane B's only when this one is not built.
if (fs.existsSync(path.join(repoGuess, 'out', 'renderer', 'index.html'))) process.chdir(repoGuess)
else if (fs.existsSync(path.join(laneb, 'out', 'renderer', 'index.html'))) process.chdir(laneb)
else process.chdir(repoGuess)

const { startFresh, shotsDir, wait } = await import('./lib/fresh.mjs')
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')

const fails = []
const size = '1366x768'
const log = (ok, n, d) => {
  console.log(ok ? 'PASS' : 'FAIL', n, d == null ? '' : JSON.stringify(d).slice(0, 600))
  if (!ok) fails.push(n)
}

const toStudio = (name) => `
let b = document.querySelector('[data-studio="${name}"]');
if (!b) {
  const t = [...document.querySelectorAll('button')].find((x) => /switch Studio/i.test(x.getAttribute('aria-label') || ''));
  if (t) {
    t.click();
    await new Promise((r) => setTimeout(r, 300));
    const label = ${JSON.stringify(name === 'music' ? 'Music' : name === 'combined' ? 'Music Video' : 'Video')};
    b = [...document.querySelectorAll('[role^="menuitem"]')].find((x) => x.textContent.trim().startsWith(label));
  }
}
if (!b) return false;
b.click();
await new Promise((r) => setTimeout(r, 1500));
return true;
`

const openSearch = `
const b = document.querySelector('[data-testid="topbar-search"]');
if (!b) return false;
b.click();
await new Promise((r) => setTimeout(r, 500));
return !!document.querySelector('[data-testid="command-search-list"]');
`

const typeQuery = (q) => `
const dlg = document.querySelector('[role="dialog"][aria-label="Command Search"]') || document.querySelector('[data-testid="command-search-list"]')?.closest('[role="dialog"]') || document.body;
const input = dlg.querySelector('input');
if (!input) return false;
input.focus();
const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
setter?.call(input, ${JSON.stringify(q)});
input.dispatchEvent(new Event('input', { bubbles: true }));
input.dispatchEvent(new Event('change', { bubbles: true }));
await new Promise((r) => setTimeout(r, 350));
return input.value === ${JSON.stringify(q)};
`

const searchTexts = `
const list = document.querySelector('[data-testid="command-search-list"]');
if (!list) return [];
return [...list.querySelectorAll('[role="option"]')].map((o) => (o.textContent || '').replace(/\\s+/g, ' ').trim());
`

// Escape on the palette's own input (where its key handler lives), then on the document; true once it is gone.
const closeSearch = `
for (let i = 0; i < 4; i++) {
  const list = document.querySelector('[data-testid="command-search-list"]');
  if (!list) return true;
  const dlg = list.closest('[role="dialog"]') || document;
  const input = dlg.querySelector('input') || document.activeElement || document.body;
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await new Promise((r) => setTimeout(r, 250));
}
return !document.querySelector('[data-testid="command-search-list"]');
`

// FIX-UX-music-commands-studio-scope-review: open a menu for a clean shot. Opening focuses the first row, whose
// keyboard-focus tooltip would cover rows; wait for it, then hide it (tooltips hide on scroll; the menu stays).
const openMenuForShot = (name) => `
const b = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.trim() === ${JSON.stringify(name)});
if (!b) return { open: false };
b.click();
await new Promise((r) => setTimeout(r, 800));
window.dispatchEvent(new Event('scroll'));
await new Promise((r) => setTimeout(r, 150));
const pop = [...document.querySelectorAll('[role="menu"]')].find((m) => m.getBoundingClientRect().width > 0);
return {
  open: !!pop,
  items: pop ? [...pop.querySelectorAll('[role="menuitem"]')].map((x) => x.textContent.trim().replace(/\\s+/g, ' ')) : [],
  tip: !!document.querySelector('.tip-pop.open'),
  palette: !!document.querySelector('[data-testid="command-search-list"]')
};
`
const closeMenu = `
for (let i = 0; i < 3; i++) {
  const pop = [...document.querySelectorAll('[role="menu"]')].find((m) => m.getBoundingClientRect().width > 0);
  if (!pop) return true;
  const at = pop.contains(document.activeElement) ? document.activeElement : pop;
  at.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
  await new Promise((r) => setTimeout(r, 250));
}
return ![...document.querySelectorAll('[role="menu"]')].some((m) => m.getBoundingClientRect().width > 0);
`
const cleanMenu = (m, name) => log(m.open && !m.tip && !m.palette, `${name}-menu-shot-clean`, { tip: m.tip, palette: m.palette })

const menuItems = (name) => `
const b = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.trim() === ${JSON.stringify(name)});
if (!b) return { ok: false, why: 'no top', items: [] };
b.click();
await new Promise((r) => setTimeout(r, 350));
const pop = [...document.querySelectorAll('[role="menu"]')].find((m) => m.getBoundingClientRect().width > 0) || document.body;
const items = [...pop.querySelectorAll('[role="menuitem"]')].map((x) => x.textContent.trim().replace(/\\s+/g, ' '));
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
await new Promise((r) => setTimeout(r, 150));
return { ok: true, items };
`

const banned = [/Clip gain/i, /Pan law/i, /Mix as audio/i]
const hasBanned = (rows) => rows.filter((t) => banned.some((re) => re.test(t)))

console.log('harness cwd', process.cwd())
const app = await startFresh({ port: 9521, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
const outDir = path.join(shotsDir, 'ux-music-commands-studio-scope')
fs.mkdirSync(outDir, { recursive: true })

try {
  await wait(1200)
  const file = app.path('f8-studio-scope.montage.json')
  const project = JSON.parse(fs.readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
  project.music = starterMusicSection({})
  fs.writeFileSync(file, JSON.stringify(project))
  try {
    await app.open(file)
  } catch (e) {
    console.log('WARN open', String(e).slice(0, 200))
  }
  await wait(2000)

  log(await app.ev(toStudio('video')), 'switch-video')
  log(await app.ev(openSearch), 'video-search-open')
  // Probe each banned label: empty palette is capped at 40 and may omit them even when visible.
  const videoHits = []
  for (const q of ['Clip gain', 'Pan law', 'Mix as audio']) {
    await app.ev(typeQuery(q))
    const rows = await app.ev(searchTexts)
    videoHits.push(...hasBanned(rows).map((t) => `${q}:${t}`))
  }
  log(videoHits.length === 0, 'video-ctrlk-no-music-edits', videoHits.slice(0, 8))
  await app.ev(typeQuery('Mix as audio'))
  await app.shot(path.join(outDir, 'video-command-search.png'))
  await app.ev(closeSearch)

  log(await app.ev(toStudio('music')), 'switch-music')
  await wait(500)
  const musicUi = await app.ev(`return { arrangement: !!document.querySelector('[data-testid="arrangement"]'), studio: document.querySelector('[data-studio][aria-pressed="true"], [data-studio][aria-selected="true"]')?.getAttribute('data-studio') || [...document.querySelectorAll('[data-studio]')].map((x) => x.getAttribute('data-studio') + ':' + x.getAttribute('aria-pressed')) }`)
  log(!!musicUi.arrangement || musicUi.studio === 'music' || String(musicUi.studio).includes('music'), 'music-ui', musicUi)

  log(await app.ev(openSearch), 'music-search-open')
  await app.ev(typeQuery('Clip gain'))
  const gainRows = await app.ev(searchTexts)
  log(gainRows.some((t) => /Clip gain/i.test(t)), 'music-ctrlk-has-clip-gain', gainRows.slice(0, 6))
  await app.ev(typeQuery('Pan law'))
  const panRows = await app.ev(searchTexts)
  log(panRows.some((t) => /Pan law/i.test(t)), 'music-ctrlk-has-pan-law', panRows.slice(0, 6))
  await app.ev(typeQuery('Mix as audio'))
  const mixRows = await app.ev(searchTexts)
  log(mixRows.some((t) => /Mix as audio/i.test(t)), 'music-ctrlk-has-mix', mixRows.slice(0, 6))
  await app.shot(path.join(outDir, 'music-command-search.png'))
  log(await app.ev(closeSearch), 'music-palette-closed-before-menus')
  await wait(300)

  const view = await app.ev(menuItems('View'))
  log(view.ok && !view.items.some((t) => /^Montage$/.test(t) || t === 'Montage'), 'music-view-no-montage', view.items?.filter((t) => /Montage|Music|Video|Library/.test(t)).slice(0, 16))
  // Re-open View for a clean shot (menuItems closes it).
  cleanMenu(await app.ev(openMenuForShot('View')), 'music-view')
  await app.shot(path.join(outDir, 'music-view-menu.png'))
  log(await app.ev(closeMenu), 'music-view-menu-closed')

  const media = await app.ev(menuItems('Media'))
  log(media.ok && media.items.some((t) => /Add audio/i.test(t)), 'music-media-add-audio', media.items?.slice(0, 16))
  const ai = media.items?.findIndex((t) => /^Add audio/i.test(t)) ?? -1
  log(ai >= 0 && /^Import MIDI/i.test(media.items[ai + 1] ?? ''), 'music-media-import-midi-after-add-audio', media.items?.slice(0, 8))
  log(media.ok && !media.items.some((t) => /Import files/i.test(t)), 'music-media-no-import-files')
  log(media.ok && !media.items.some((t) => /Import folder/i.test(t)), 'music-media-no-import-folder')
  const mediaShot = await app.ev(openMenuForShot('Media'))
  cleanMenu(mediaShot, 'music-media')
  log(mediaShot.items?.some((t) => /^Import MIDI/i.test(t)), 'music-media-shot-shows-import-midi', mediaShot.items?.slice(0, 8))
  await app.shot(path.join(outDir, 'music-media-menu.png'))
  log(await app.ev(closeMenu), 'music-media-menu-closed')

  const THEMES = [
    { id: 'mirage', skin: 'mirage', contrast: false },
    { id: 'studio', skin: 'studio', contrast: false },
    { id: 'hardware', skin: 'hardware', contrast: false },
    { id: 'light', skin: 'light', contrast: false },
    { id: 'gray', skin: 'gray', contrast: false },
    { id: 'pink', skin: 'pink', contrast: false },
    { id: 'hc', skin: 'mirage', contrast: true }
  ]
  for (const t of THEMES) {
    await app.ev(`
      const r = document.documentElement;
      r.dataset.skin = ${JSON.stringify(t.skin)};
      r.dataset.theme = ${JSON.stringify(t.skin === 'light' || t.skin === 'gray' || t.skin === 'pink' ? 'light' : 'dark')};
      ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'};
      window.dispatchEvent(new Event('mm-appearance'));
      await new Promise((x) => setTimeout(x, 350));
      return true;
    `)
    cleanMenu(await app.ev(openMenuForShot('Media')), `theme-${t.id}-media`)
    const shot = path.join(outDir, `music-media-${t.id}-1366.png`)
    await app.shot(shot)
    log(fs.existsSync(shot) && fs.statSync(shot).size > 1000, `theme-media-${t.id}`, shot)
    await app.ev(closeMenu)
  }

  log(await app.ev(toStudio('combined')), 'switch-combined')
  await wait(500)
  log(await app.ev(openSearch), 'combined-search-open')
  await app.ev(typeQuery('Mix as audio'))
  const combinedRows = await app.ev(searchTexts)
  log(combinedRows.some((t) => /Mix as audio/i.test(t)), 'combined-ctrlk-has-mix', combinedRows.slice(0, 6))
  await app.shot(path.join(outDir, 'combined-command-search.png'))
  await app.ev(closeSearch)
} catch (err) {
  log(false, 'harness', String(err?.stack ?? err))
}

await app.stop()
console.log(fails.length ? `DONE with ${fails.length} FAIL` : 'ALL PASS', outDir)
process.exit(fails.length ? 1 : 0)
