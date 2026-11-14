// check: oneoff owner=t42-12-run retire-after=never
// UI plan task 12 (H5): the new Header in the real app. Run: node planning/app/checks/t42-12-run.mjs  (after npm run build)
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 500)}`) }
let app
try {
  app = await startFresh({ port: 9372 })
  rec('fresh instance', true, app.setupLog)
  const shot = (n) => app.shot(path.join(shotsDir, `t42-12-${n}.png`))

  const info = await app.ev(`
const h = document.querySelector('header.header');
const r1 = h?.querySelector('.header-row1'), r2 = h?.querySelector('.header-row2');
return {
  present: !!h, rows: h?.dataset.rows, h1: r1?.offsetHeight, h2: r2?.offsetHeight, total: h?.offsetHeight, w: h?.clientWidth,
  menus: [...document.querySelectorAll('.menubar-btn')].map((b) => b.textContent.trim()),
  tabs: [...document.querySelectorAll('.view-tabs button')].map((b) => b.textContent.trim()),
  oldDropdowns: [...h.querySelectorAll('button')].map((b) => b.textContent.trim()).filter((t) => /^(Project|View|Settings) ▾|Tutorial|Mixer/.test(t)),
  dev: !!h?.querySelector('.dev-badge'), lock: !!h?.querySelector('.lock-btn'), undo: !!h?.querySelector('[aria-label^="Undo"]'), export: !!h?.querySelector('.export-btn')
}`)
  rec('header present, two rows, menus + tabs', info.present && info.rows === '2' && info.menus.includes('File') && info.tabs.length === 6, info)
  rec('old Project/View/Settings dropdowns, Tutorial and Mixer buttons are gone', info.oldDropdowns.length === 0, info.oldDropdowns)
  rec('height budget rows 1+2 <= 70 px at this width', info.total <= 70, { total: info.total, h1: info.h1, h2: info.h2 })
  await shot('header')

  const file = await app.ev(`
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.trim() === 'File');
b.click(); await wait(400);
const items = [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map((i) => i.textContent.trim());
const m = document.querySelector('[role="menu"]');
const rect = m?.getBoundingClientRect(); const br = b.getBoundingClientRect();
return { open: !!m, items: items.slice(0, 12), below: rect ? rect.top >= br.bottom - 1 : null, inBody: !!m && !document.querySelector('header.header').contains(m) };`)
  rec('File menu opens below the bar (portal outside the header), with project items', file.open && file.below && file.inBody && file.items.some((t) => t.startsWith('Save')), file)
  await shot('file-menu')
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 1`)

  const tabs = await app.ev(`
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const out = [];
for (const label of ['Library', 'Jobs', 'Montage']) {
  [...document.querySelectorAll('.view-tabs button')].find((b) => b.textContent.trim().startsWith(label)).click(); await wait(500);
  out.push([label, document.querySelector('.view-tabs button.active')?.textContent.trim(), !!document.querySelector('.export-btn'), document.querySelector('header.header').offsetHeight]);
}
return out;`)
  rec('workspace tabs switch; Export only in Montage', tabs[0][1].startsWith('Library') && !tabs[0][2] && tabs[2][2], tabs)

  const alt = await app.ev(`
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', altKey: true, bubbles: true }));
await wait(400);
const open = !!document.querySelector('[role="menu"]');
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(200);
return { open, focus: document.activeElement?.className };`)
  rec('Alt+F opens the File menu', alt.open, alt)
  await app.ev(`document.activeElement?.blur?.(); return 1`)

  // Narrow window: emulate with the header's own width via a CDP-free trick (resize the window contents).
  await app.ev(`window.resizeTo(900, 700); await new Promise((r) => setTimeout(r, 800)); return window.innerWidth`)
  const narrow = await app.ev(`
const h = document.querySelector('header.header');
return { w: h.clientWidth, rows: h.dataset.rows, menus: document.querySelectorAll('.menubar-btn').length, more: !!h.querySelector('.more-btn'), name: !!h.querySelector('.save-status'), over: h.scrollWidth > h.clientWidth + 1, total: h.offsetHeight }`)
  rec('narrow window: no horizontal overflow of the header', !narrow.over, narrow)
  await shot('narrow')
} catch (e) {
  rec('run', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
}
console.log(JSON.stringify({ passed: results.filter((r) => r.pass).length, failed: results.filter((r) => !r.pass).length }))
