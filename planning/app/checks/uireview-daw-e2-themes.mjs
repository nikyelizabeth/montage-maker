// check: oneoff owner=uireview-daw-e2-themes retire-after=never
// UIREVIEW-DAW-E2 (review only, no product change): the Plugins dialog in every theme at 1366x768 and 1440x900,
// a scanning state (hanging stub keeps the scan running), a long user-like folder path, keyboard focus walk and
// layout measurements (dialog inside the window, no horizontal overflow, clipped text). Copy of daw-e2-plugins.mjs.
// Needs: npm run build, npm run build:native. Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e2-themes.mjs
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const repo = process.cwd()
const stubs = path.join(repo, 'native', 'audio-service', 'build', 'Release', 'scan-stubs')
const folder = mkdtempSync(path.join(os.tmpdir(), 'mm-rv-vst3-'))
copyFileSync(path.join(stubs, 'StubCRASH.vst3'), path.join(folder, 'Crashes On Scan.vst3'))
writeFileSync(path.join(folder, 'Not A Plugin.vst3'), 'text, not a plugin')
const real = path.join(process.env.CommonProgramFiles ?? '', 'VST3', 'MeldaProduction', 'Tools', 'MUtility.vst3')
const includeRealPlugin = process.env.MM_REAL_PLUGIN_TESTS === '1' && existsSync(real)
if (includeRealPlugin) copyFileSync(real, path.join(folder, 'MUtility.vst3'))
else console.log('SKIP real installed plugin check; enable with MM_REAL_PLUGIN_TESTS=1 (manager scheduled with owner OK; plugin must be installed)')
// A long second folder (like a sample-library drive path) to see wrapping; also holds a hanging stub for the scanning state.
const longDir = path.join(folder, 'Very Long Producer Library Folder Name', 'Third Party Instruments And Effects 2026', 'VST3 Plug-ins (64-bit)')
mkdirSync(longDir, { recursive: true })
copyFileSync(path.join(stubs, 'StubHANG.vst3'), path.join(longDir, 'Hangs While Scanning With A Very Long Plugin File Name.vst3'))

const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' }, { id: 'light', skin: 'light' },
  { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }, { id: 'hc', skin: 'mirage', contrast: true },
]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`
const MEASURE = `const d = document.querySelector('[data-testid="plugin-browser"]'); const dlg = d?.closest('[role="dialog"]') ?? d;
  const r = dlg.getBoundingClientRect();
  const over = [...dlg.querySelectorAll('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible' && e.clientWidth > 0).map((e) => e.className || e.tagName).slice(0, 8);
  const clipped = [...dlg.querySelectorAll('button, td, th, span')].filter((e) => { const cs = getComputedStyle(e); return cs.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1 }).map((e) => e.textContent.trim()).slice(0, 8);
  const btn = [...dlg.querySelectorAll('button')].map((b) => ({ t: b.textContent.trim() || b.getAttribute('aria-label'), w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height) }));
  const badges = [...dlg.querySelectorAll('[class*="badge"]')].map((b) => { const cs = getComputedStyle(b); return { t: b.textContent.trim(), c: cs.color, bg: cs.backgroundColor, bc: cs.borderColor } });
  return { vw: innerWidth, vh: innerHeight, dlg: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, scrollH: dlg.scrollHeight > dlg.clientHeight + 1, over, clipped, btn, badges }`

const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const menu = (app, top, item) => app.ev(`
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const t = [...document.querySelectorAll('[role="menubar"] [role="menuitem"]')].find((e) => e.textContent.trim() === ${JSON.stringify(top)})
  if (!t) return 'no top menu'
  t.click(); await wait(300)
  const it = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((e) => e.textContent.trim().startsWith(${JSON.stringify(item)}))
  if (!it) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 'no item' }
  it.click(); await wait(500)
  return 'clicked'`, 15000)

for (const size of ['1366x768', '1440x900']) {
  const app = await startFresh({ port: 9441, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_PLUGIN_FOLDERS: `${folder};${longDir}` } })
  const poll = async (body, n = 80) => { for (let i = 0; i < n; i++) { const v = await app.ev(body); if (v) return v; await wait(200) } return null }
  try {
    await app.ev(`document.querySelector('[data-hub="new-music"]').click();return true`); await wait(400)
    await app.ev(`document.querySelector('[data-testid="nm-create"]').click();return true`); await wait(1500)
    check(`${size} Tools > Plugins... opens`, (await menu(app, 'Tools', 'Plugins')) === 'clicked' && await poll(`return !!document.querySelector('[data-testid="plugin-browser"]')`))
    await app.shot(path.join(shotsDir, `uireview-daw-e2-empty-${size}.png`))
    await app.ev(`document.querySelector('[data-testid="plugin-scan"]').click();return true`)
    if (size === '1366x768') {
      const sc = await poll(`return !!document.querySelector('[data-testid="plugin-scan-stop"]')`, 30)
      await wait(600)
      check('scanning state shows Stop', sc)
      await app.shot(path.join(shotsDir, `uireview-daw-e2-scanning-${size}.png`))
    }
    const listed = await poll(`return document.querySelectorAll('[data-testid="plugin-row-quarantined"]').length >= 3`, 300)
    check(`${size} scan finished with the hanging stub quarantined`, listed)
    for (const t of THEMES) {
      await app.ev(look(t))
      await app.shot(path.join(shotsDir, `uireview-daw-e2-${t.id}-${size}.png`))
      check(`${size} ${t.id} measurements`, true, await app.ev(MEASURE))
    }
    await app.ev(look(THEMES[0]))
    // Keyboard walk from the search field.
    const walk = await app.ev(`const out = []; document.querySelector('[data-testid="plugin-search"]').focus();
      for (let i = 0; i < 14; i++) { const a = document.activeElement; out.push((a.textContent || a.getAttribute('aria-label') || a.placeholder || a.tagName).trim().slice(0, 30) + ' fv=' + a.matches(':focus-visible'));
        a.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })); }
      return out`)
    check(`${size} focus walk (synthetic, first element only meaningful)`, true, walk)
    await app.ev(`document.querySelector('[data-testid="plugin-filter-quarantined"]')?.click();return true`); await wait(300)
    await app.shot(path.join(shotsDir, `uireview-daw-e2-quarantined-${size}.png`))
    await app.ev(`const i=document.querySelector('[data-testid="plugin-search"]');const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;s.call(i,'zzz');i.dispatchEvent(new Event('input',{bubbles:true}));return true`); await wait(300)
    await app.shot(path.join(shotsDir, `uireview-daw-e2-nomatch-${size}.png`))
    const cmd = await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 300));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 500));
      const inp = document.querySelector('[role="dialog"] input, [role="combobox"]'); if (!inp) return 'no search';
      const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(inp,'plugin'); inp.dispatchEvent(new Event('input',{bubbles:true})); await new Promise((r) => setTimeout(r, 400));
      return [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent.trim()).slice(0, 6)`)
    check(`${size} Ctrl K finds the Plugins command`, Array.isArray(cmd) && cmd.some((c) => /plugin/i.test(c)), cmd)
    if (size === '1366x768') await app.shot(path.join(shotsDir, `uireview-daw-e2-ctrlk-${size}.png`))
  } catch (error) {
    check(`${size} harness completed`, false, { error: String(error) })
    await app.shot(path.join(shotsDir, `uireview-daw-e2-failure-${size}.png`)).catch(() => {})
  } finally { await app.stop() }
}
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
