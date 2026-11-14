// check: oneoff owner=daw-e2-plugins retire-after=never
// DAW-E2 in-app check (isolated test instance): Music Studio -> Tools > Plugins..., Scan a test folder holding a stub
// plugin that crashes on scan, a file that is not a plugin and (when installed and MM_REAL_PLUGIN_TESTS=1) one real free plugin. The crashing stub
// must be listed as Quarantined with its reason, and the app must stay responsive during and after the scan.
// FIX-DAW-E2 additions: the test folder lives under %PUBLIC%\Documents (no Windows user name in the help shot), "Found" status,
// "Try again" row action with per-file accessible names, real Tab order (CDP Input.dispatchKeyEvent), selected Quarantined count
// contrast in all 7 themes, and a 40-file run at 1366x768 where only the plugin list scrolls.
// Needs: npm run build, npm run build:native. Run: npm run harness:plugins
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const repo = process.cwd()
const stubs = path.join(repo, 'native', 'audio-service', 'build', 'Release', 'scan-stubs')
// Neutral location: no user name in any path shown in the dialog (help screenshot). Never a stable data folder.
const publicDocs = process.env.PUBLIC ? path.join(process.env.PUBLIC, 'Documents') : os.tmpdir()
const folder = path.join(publicDocs, 'MM Test VST3')
rmSync(folder, { recursive: true, force: true })
mkdirSync(folder, { recursive: true })
copyFileSync(path.join(stubs, 'StubCRASH.vst3'), path.join(folder, 'Crashes On Scan.vst3'))
writeFileSync(path.join(folder, 'Not A Plugin.vst3'), 'text, not a plugin')
const real = path.join(process.env.CommonProgramFiles ?? '', 'VST3', 'MeldaProduction', 'Tools', 'MUtility.vst3')
const includeRealPlugin = process.env.MM_REAL_PLUGIN_TESTS === '1' && existsSync(real)
if (includeRealPlugin) copyFileSync(real, path.join(folder, 'MUtility.vst3'))
else console.log('SKIP real installed plugin check; enable with MM_REAL_PLUGIN_TESTS=1 (manager scheduled with owner OK; plugin must be installed)')

const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' }, { id: 'light', skin: 'light' },
  { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }, { id: 'hc', skin: 'mirage', contrast: true },
]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`
// Contrast of the selected segment's count against the segment fill (WCAG ratio).
const BADGE_CONTRAST = `const tab = document.querySelector('[data-testid="plugin-filter-quarantined"]'); const b = tab?.querySelector('.ui-tab-badge'); if (!b) return null;
  const rgb = (s) => { const n = s.match(/[\\d.]+/g).map(Number); return s.startsWith('color(') ? n.slice(0, 3).map((v) => v * 255) : n.slice(0, 3) };
  const lum = (c) => { const [r, g, bl] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl };
  const fg = rgb(getComputedStyle(b).color), bg = rgb(getComputedStyle(tab).backgroundColor); const a = lum(fg), c = lum(bg);
  return { selected: tab.getAttribute('aria-selected'), count: b.textContent, fg: getComputedStyle(b).color, bg: getComputedStyle(tab).backgroundColor, ratio: +((Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05)).toFixed(2) }`
const LAYOUT = `const d = document.querySelector('[data-testid="plugin-browser"]'); const dlg = d.closest('[role="dialog"]'); const r = dlg.getBoundingClientRect();
  const sc = document.querySelector('[data-testid="plugin-list-scroll"]');
  const vis = (sel) => { const e = document.querySelector(sel); if (!e) return false; const q = e.getBoundingClientRect(); return q.top >= 0 && q.bottom <= innerHeight && q.height > 0 };
  const close = [...dlg.querySelectorAll('.ui-dialog-actions button')].find((b) => b.textContent.trim() === 'Close');
  const cr = close?.getBoundingClientRect();
  return { vh: innerHeight, dlg: { w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom) }, dialogScrolls: dlg.scrollHeight > dlg.clientHeight + 1,
    list: sc ? { h: sc.clientHeight, sh: sc.scrollHeight } : null, search: vis('[data-testid="plugin-search"]'), scan: vis('[data-testid="plugin-scan"]'), addFolder: vis('[data-testid="plugin-add-folder"]'),
    close: !!cr && cr.top >= 0 && cr.bottom <= innerHeight }`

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
const openDialog = async (app, poll) => {
  await app.ev(`document.querySelector('[data-hub="new-music"]').click();return true`); await wait(400)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click();return true`); await wait(1500)
  return (await menu(app, 'Tools', 'Plugins')) === 'clicked' && await poll(`return !!document.querySelector('[data-testid="plugin-browser"]')`)
}
/** Real key presses through DevTools (Input.dispatchKeyEvent): moves focus like a user's Tab, unlike synthetic DOM events. */
const realTabWalk = async (app, steps) => {
  const t = (await app.targets()).find((x) => !x.url.includes('view='))
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('DevTools connection failed')) })
  const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
  const describe = `(() => { const a = document.activeElement; const cs = getComputedStyle(a);
    const name = (a.getAttribute('aria-label') || a.getAttribute('placeholder') || a.textContent || a.tagName).replace(/\\s+/g, ' ').trim().slice(0, 40);
    const ring = a.matches(':focus-visible') && ((cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none');
    return name + (ring ? ' [ring]' : ' [no ring]') })()`
  try {
    if (process.env.MM_TEST_WINDOW_MODE === 'foreground') await send('Page.bringToFront')
    await send('Emulation.setFocusEmulationEnabled', { enabled: true })
    await send('Runtime.evaluate', { expression: `document.querySelector('[data-testid="plugin-search"]').focus()` })
    const out = []
    for (let i = 0; i < steps; i++) {
      out.push((await send('Runtime.evaluate', { expression: describe, returnByValue: true })).result.result.value)
      await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 })
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 })
      await wait(120)
    }
    return out
  } finally { ws.close() }
}

// Run 1: the help-page state (2 quarantined files under a neutral folder), wording, keyboard and all themes.
const size = '1366x768'
{
  const app = await startFresh({ port: 9431, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_PLUGIN_FOLDERS: folder } })
  const poll = async (body, n = 80) => { for (let i = 0; i < n; i++) { const v = await app.ev(body); if (v) return v; await wait(200) } return null }
  try {
    check('Tools > Plugins... opens the Plugin Browser', await openDialog(app, poll))
    check('nothing is listed before Scan (no scan at open)', await poll(`return !!document.querySelector('[data-testid="plugin-empty"]')`, 20))
    await app.ev(`document.querySelector('[data-testid="plugin-scan"]').click();return true`)
    // Responsive while scanning: the renderer answers and a timer keeps ticking.
    const t0 = Date.now()
    const ticks = await app.ev(`return await new Promise((r) => { let n = 0; const id = setInterval(() => { n++; if (n === 5) { clearInterval(id); r(n) } }, 50) })`, 5000)
    check('app responsive during the scan', ticks === 5 && Date.now() - t0 < 4000, { ms: Date.now() - t0 })
    const listed = await poll(`return document.querySelectorAll('[data-testid="plugin-row-quarantined"]').length >= 2`, 150)
    const rows = await app.ev(`return [...document.querySelectorAll('[data-testid="plugin-list"] tbody tr')].map((r) => r.innerText.replace(/\\s+/g, ' ').trim())`)
    check('crashing stub and non-plugin are listed as Quarantined', listed, rows)
    // Since the sandboxed scan (DAW-E2b) the LPAC refuses the module load before the stub can crash: known limit 3530b.
    check('crash (or known-limit 3530b sandbox refusal) reason is shown', rows.some((r) => /Crashes On Scan\.vst3/.test(r) && /The scanner crashed while reading this plugin|could not be read inside the plugin sandbox/.test(r)), rows)
    check('no-plugin reason is shown', rows.some((r) => /Not A Plugin\.vst3/.test(r) && /No plugin was found/.test(r)), rows)
    check('no row claims "Ready"', rows.every((r) => !/\bReady\b/.test(r)), rows)
    if (includeRealPlugin) check('a real plugin is listed as Found', rows.some((r) => /MUtility/.test(r) && /\bFound\b/.test(r)), rows)
    const labels = await app.ev(`return [...document.querySelectorAll('[data-testid="plugin-clear-quarantine"]')].map((b) => ({ text: b.textContent.trim(), aria: b.getAttribute('aria-label') }))`)
    check('row action reads "Try again" with a per-file accessible name', labels.length >= 2 && labels.every((l) => l.text === 'Try again' && /^Try again: .+\.vst3$/.test(l.aria)) && new Set(labels.map((l) => l.aria)).size === labels.length, labels)
    const paths = await app.ev(`return [...document.querySelectorAll('[data-testid="plugin-folders"] td:first-child')].map((t) => t.textContent)`)
    const user = os.userInfo().username
    check('no Windows user name in any shown folder path', paths.length > 0 && paths.every((p) => !p.toLowerCase().includes(`\\users\\${user.toLowerCase()}`)), paths)
    await app.shot(path.join(shotsDir, `daw-e2-plugins-${size}.png`))
    const walk = await realTabWalk(app, 12)
    const at = (re) => walk.findIndex((w) => re.test(w))
    const order = [at(/^Search plugins/), at(/^Scan/), at(/^(All|Instruments|Effects|Quarantined)/), at(/^Try again:/), at(/^Add folder/), at(/^Close \[/)]
    check('real Tab order: Search > Scan > filters > row actions > Add folder > Close, rings visible', order.every((v, i) => v >= 0 && (i === 0 || v > order[i - 1])) && walk.slice(0, order[5] + 1).every((w) => /\[ring\]$/.test(w)), { walk, order })
    await app.ev(`document.querySelector('[data-testid="plugin-filter-quarantined"]')?.click(); document.activeElement?.blur(); return true`); await wait(300)
    for (const t of THEMES) {
      await app.ev(look(t))
      await app.shot(path.join(shotsDir, `fix-daw-e2-quarantined-${t.id}-${size}.png`))
      const c = await app.ev(BADGE_CONTRAST)
      check(`${t.id}: selected Quarantined count readable (contrast >= 4.5)`, c && c.selected === 'true' && c.ratio >= 4.5, c)
    }
    await app.ev(look(THEMES[0]))
    await app.ev(`document.querySelector('[data-testid="plugin-filter-all"]')?.click();return true`); await wait(200)
    // DAW-E2c Trusted scan (threat model 5.2.1): offered only on the sandbox-refused row; main's warning in the shared
    // confirm dialog; Cancel changes nothing; OK runs the stub outside the LPAC, where it really crashes -> "crash".
    const trustedRows = await app.ev(`return [...document.querySelectorAll('[data-testid="plugin-scan-trusted"]')].map((b) => b.getAttribute('aria-label'))`)
    check('"Scan as Trusted..." only on the row the sandbox could not read', trustedRows.length === 1 && trustedRows[0] === 'Scan as Trusted: Crashes On Scan.vst3', trustedRows)
    const CONFIRM = `const d = [...document.querySelectorAll('[role="dialog"]')].find((x) => /Scan as Trusted\\?/.test(x.textContent)); if (!d) return null;
      return { text: d.innerText.replace(/\\s+/g, ' ').trim(), buttons: [...d.querySelectorAll('button')].map((b) => b.textContent.trim()) }`
    const openConfirm = async () => { await app.ev(`document.querySelector('[data-testid="plugin-scan-trusted"]').click();return true`); return poll(CONFIRM, 50) }
    const c1 = await openConfirm()
    check('confirmation names the plugin file, its SHA-256 prefix, the vendor claim and the risk', !!c1 && /Crashes On Scan\.vst3 \(SHA-256 [0-9a-f]{12}…\)/.test(c1.text) && /does not name its vendor|claims to be from/.test(c1.text) && /can read your files and use the network/.test(c1.text) && c1.buttons.includes('Cancel') && c1.buttons.includes('Scan as Trusted'), c1)
    await app.ev(`document.activeElement?.blur();return true`)
    for (const t of THEMES) {
      await app.ev(look(t))
      await app.shot(path.join(shotsDir, `daw-e2c-trusted-confirm-${t.id}-${size}.png`))
    }
    await app.ev(look(THEMES[0]))
    await app.ev(`[...document.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent.trim() === 'Cancel').click();return true`); await wait(400)
    check('Cancel closes the confirmation and launches nothing', !(await app.ev(CONFIRM)) && (await app.ev(`return document.querySelectorAll('[data-testid="plugin-scan-trusted"]').length`)) === 1)
    const c2 = await openConfirm()
    check('confirmation opens again', !!c2)
    await app.ev(`[...document.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent.trim() === 'Scan as Trusted').click();return true`)
    const crashed = await poll(`const r = [...document.querySelectorAll('[data-testid="plugin-list"] tbody tr')].map((x) => x.innerText.replace(/\\s+/g, ' ').trim()).find((x) => /Crashes On Scan/.test(x)); return r && /The scanner crashed while reading this plugin/.test(r) ? r : null`, 150)
    check('confirmed Trusted scan ran outside the sandbox: the stub crashed and is quarantined "crash"', !!crashed, crashed)
    check('no Trusted offer after a crash', (await app.ev(`return document.querySelectorAll('[data-testid="plugin-scan-trusted"]').length`)) === 0)
    await app.shot(path.join(shotsDir, `daw-e2c-trusted-after-${size}.png`))
    await app.ev(`const i=document.querySelector('[data-testid="plugin-search"]');const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;s.call(i,'crash');i.dispatchEvent(new Event('input',{bubbles:true}));return true`); await wait(300)
    const filtered = await app.ev(`return document.querySelectorAll('[data-testid="plugin-list"] tbody tr').length`)
    check('search filters the list', filtered === 1, { filtered })
    check('app still responsive after the scan', (await app.ev(`return 1+1`)) === 2)
  } catch (error) {
    check('harness completed', false, { error: String(error) })
    await app.shot(path.join(shotsDir, 'daw-e2-plugins-failure.png')).catch(() => {})
  } finally { await app.stop() }
}

// Run 2: 40 files at 1366x768 — only the plugin list scrolls; Search/Scan/Add folder/Close stay in view; one dialog width.
{
  const many = mkdtempSync(path.join(os.tmpdir(), 'mm-e2-many-'))
  for (let i = 1; i <= 40; i++) writeFileSync(path.join(many, `Library Item ${String(i).padStart(2, '0')}.vst3`), 'not a plugin')
  const app = await startFresh({ port: 9432, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_PLUGIN_FOLDERS: many } })
  const poll = async (body, n = 80) => { for (let i = 0; i < n; i++) { const v = await app.ev(body); if (v) return v; await wait(200) } return null }
  try {
    check('40 files: dialog opens', await openDialog(app, poll))
    const emptyW = (await app.ev(LAYOUT)).dlg.w
    await app.ev(`document.querySelector('[data-testid="plugin-scan"]').click();return true`)
    check('40 quarantined rows listed', await poll(`return document.querySelectorAll('[data-testid="plugin-row-quarantined"]').length >= 40`, 200))
    const m = await app.ev(LAYOUT)
    check('40 files: dialog has no own scrollbar, the list scrolls, Search/Scan/Add folder/Close in view, same width as empty',
      !m.dialogScrolls && m.list && m.list.sh > m.list.h && m.search && m.scan && m.addFolder && m.close && m.dlg.bottom <= m.vh && m.dlg.w === emptyW, { ...m, emptyW })
    await app.shot(path.join(shotsDir, `fix-daw-e2-many-${size}.png`))
  } catch (error) {
    check('40 files harness completed', false, { error: String(error) })
    await app.shot(path.join(shotsDir, `fix-daw-e2-many-failure-${size}.png`)).catch(() => {})
  } finally { await app.stop() }
}
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
