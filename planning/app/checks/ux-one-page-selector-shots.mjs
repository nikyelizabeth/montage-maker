// check: oneoff owner=ux-one-page-selector-shots retire-after=never
// UX-one-page-selector-left: one page selector (the left pill) on Video, Music, Library, Browser; Home keeps its tab row.
// Shots planning/app/shots/ops-<page>-<theme>-<size>.png at 1366x768 and 1440x900, mirage + light. Needs `npm run build`.
// Run: node planning/app/checks/ux-one-page-selector-shots.mjs   (isolated data under %TEMP% via lib/fresh.mjs)
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'

const PAGES = ['Home', 'Library', 'Player', 'Browser', 'Split', 'Convert', 'Jobs']
const STUDIOS = ['Video Studio', 'Music Studio', 'Music Video Studio']
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const setTheme = (skin) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(skin)}; r.dataset.theme = ${JSON.stringify(skin === 'light' ? 'light' : 'dark')}; delete r.dataset.contrast; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 400)); return true`
// Pick an item of the left pill's menu (text without the radio dot).
const pick = (label) => `const p = document.querySelector('.studio-bar .studio-pill'); if (!p) return 'no-pill'; p.click(); await new Promise((r) => setTimeout(r, 400));
  const it = [...document.querySelectorAll('[role="menuitemradio"]')].find((e) => e.textContent.trim().replace(/^[●•✓\\s]+/, '') === ${JSON.stringify(label)}); if (!it) return 'no-item'; it.click(); await new Promise((r) => setTimeout(r, 1500)); return true`
// What the bar shows: pills, a centred page menu (must be gone), pill label and the pill menu's items.
const inspect = `const bar = document.querySelector('.studio-bar'); const pills = document.querySelectorAll('.studio-bar .studio-pill'); const home = !!document.querySelector('[data-home-bar]');
  let items = []; const p = pills[0]; if (p) { p.click(); await new Promise((r) => setTimeout(r, 400)); items = [...document.querySelectorAll('[role="menuitemradio"]')].map((e) => e.textContent.trim().replace(/^[●•✓\\s]+/, '')); document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 300)) }
  const left = p ? p.getBoundingClientRect().left : null; const w = document.documentElement.clientWidth
  const clipped = bar ? [...bar.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right > w + 1).length : 0
  return { home, pills: pills.length, centred: document.querySelectorAll('.studio-bar-title, [title="Switch page"]').length, label: p?.textContent.trim() ?? null, aria: p?.getAttribute('aria-label') ?? null, left, tabbable: p ? p.tabIndex >= 0 && !p.disabled : null, items, tabs: !!document.querySelector('.studio-bar .studio-switch'), clipped,
    tabIds: [...document.querySelectorAll('.studio-bar .studio-switch [role="radio"]')].map((e) => e.dataset.studio),
    tabChecked: [...document.querySelectorAll('.studio-bar .studio-switch [role="radio"]')].filter((e) => e.getAttribute('aria-checked') === 'true' || e.classList.contains('active')).map((e) => e.dataset.studio),
    tabStop: [...document.querySelectorAll('.studio-bar .studio-switch [role="radio"]')].filter((e) => e.tabIndex === 0).map((e) => e.dataset.studio),
    mode: document.querySelector('[data-mode].active, [data-mode][aria-pressed="true"], [data-mode][aria-checked="true"]')?.dataset.mode ?? null }`
const once = (items, list) => list.every((x) => items.filter((y) => y === x).length === 1)

for (const size of ['1366x768', '1440x900']) {
  const app = await startFresh({ port: size === '1366x768' ? 9411 : 9412, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
  try {
    await wait(1500)
    const f = await app.makeProject({ name: 'one-page-selector', panels: [
      { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' },
      { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
    ], sceneLength: 4 })
    await app.open(f)
    await wait(1500)
    for (const theme of ['mirage', 'light']) {
      await app.ev(setTheme(theme))
      for (const [page, go] of [['video', 'Video Studio'], ['library', 'Library'], ['browser', 'Browser'], ['music', 'Music Studio'], ['musicvideo', 'Music Video Studio'], ['video2', 'Video Studio'], ['home', 'Home']]) {
        const r = await app.ev(pick(go), 20000)
        check(`${size} ${theme}: pill opens ${go}`, r === true, r)
        await app.ev(setTheme(theme))
        const s = await app.ev(inspect)
        if (page === 'home') check(`${size} ${theme} home: own tab row, no pill`, s.home && s.pills === 0, s)
        else {
          check(`${size} ${theme} ${page}: one page selector at the left, no centred page menu`, s.pills === 1 && s.centred === 0 && s.left !== null && s.left < 120, s)
          check(`${size} ${theme} ${page}: pill menu lists 3 studios + 7 pages, each once`, s.items.length === 10 && once(s.items, [...STUDIOS, ...PAGES]), s.items)
          check(`${size} ${theme} ${page}: pill reachable by Tab, bar not clipped`, s.tabbable && s.clipped === 0, { tabbable: s.tabbable, clipped: s.clipped })
          // D1: on a page bar no studio tab is checked (the pill names the page); the project's studio keeps the tab stop.
          if (page === 'library' || page === 'browser') check(`${size} ${theme} ${page}: no studio tab checked on a page`, s.tabChecked.length === 0 && (s.tabIds.length === 0 || s.tabStop.length === 1), { ids: s.tabIds, checked: s.tabChecked, stop: s.tabStop })
          // D2: Music Video Studio shows the three tabs with Music Video checked (where the width rule shows tabs at all), nothing clipped.
          if (page === 'musicvideo') check(`${size} ${theme} musicvideo: tabs Video|Music|Music Video, Music Video checked, nothing clipped`, s.clipped === 0 && (s.tabIds.length === 0 ? size === '1366x768' : s.tabIds.join() === 'video,music,combined' && s.tabChecked.join() === 'combined'), { ids: s.tabIds, checked: s.tabChecked, clipped: s.clipped, mode: s.mode })
        }
        await app.ev(`document.activeElement?.blur?.(); return true`)
        // Music Video Advanced (MainV3 studio bar with the transport slot): same three tabs, measured for clipping.
        if (page === 'musicvideo') {
          await app.ev(`document.querySelector('[data-mode="advanced"]')?.click(); await new Promise((r) => setTimeout(r, 1500)); return true`)
          const a = await app.ev(inspect)
          check(`${size} ${theme} musicvideo advanced: three tabs, Music Video checked, nothing clipped`, a.clipped === 0 && a.tabIds.join() === 'video,music,combined' && a.tabChecked.join() === 'combined', { ids: a.tabIds, checked: a.tabChecked, clipped: a.clipped })
          await app.ev(`document.activeElement?.blur?.(); return true`)
          await app.shot(path.join(shotsDir, `ops-musicvideo-advanced-${theme}-${size}.png`))
          await app.ev(`document.querySelector('[data-mode="quick"]')?.click(); await new Promise((r) => setTimeout(r, 1200)); return true`)
        }
        if (page !== 'video2') await app.shot(path.join(shotsDir, `ops-${page}-${theme}-${size}.png`))
        // Video Advanced (the VideoEditorV3 studio bar): same single pill.
        if (page === 'video2' && theme === 'mirage') {
          await app.ev(`document.querySelector('[data-mode="advanced"]')?.click(); await new Promise((r) => setTimeout(r, 1500)); return true`)
          const a = await app.ev(inspect)
          check(`${size} video advanced: one page selector, 10 items, not clipped`, a.pills === 1 && a.centred === 0 && a.items.length === 10 && a.clipped === 0, a)
          await app.ev(`document.activeElement?.blur?.(); return true`)
          await app.shot(path.join(shotsDir, `ops-video-advanced-${theme}-${size}.png`))
          await app.ev(`document.querySelector('[data-mode="quick"]')?.click(); await new Promise((r) => setTimeout(r, 1200)); return true`)
        }
      }
      // From Home back to the project: Library tab, then Video Studio from the pill.
      await app.ev(`[...document.querySelectorAll('nav[aria-label="Workspace"] button')].find((b) => b.textContent.trim() === 'Library')?.click(); await new Promise((r) => setTimeout(r, 1200)); return true`)
    }
    // Keyboard: the pill takes focus; ArrowDown opens its menu and moves through the items.
    const k = await app.ev(`const p = document.querySelector('.studio-bar .studio-pill'); p.focus(); const fire = (key) => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      fire('ArrowDown'); await new Promise((r) => setTimeout(r, 400)); const a = document.activeElement?.textContent.trim(); fire('ArrowDown'); await new Promise((r) => setTimeout(r, 200)); const b = document.activeElement?.textContent.trim(); const role = document.activeElement?.getAttribute('role');
      fire('Escape'); await new Promise((r) => setTimeout(r, 300)); return { focused: true, a, b, role }`)
    check(`${size}: arrows move through the pill menu`, k && /^menuitem/.test(k.role ?? '') && k.a !== k.b, k)
  } catch (error) { check(`${size}: check completed`, false, String(error?.stack ?? error)) }
  finally { await app.stop() }
}
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
