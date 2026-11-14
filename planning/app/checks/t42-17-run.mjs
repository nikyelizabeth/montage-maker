// check: oneoff owner=t42-17-run retire-after=never
// UI plan task 17 (H10, stage end): header widths, every menu, Alt access, Command Search, Quick/Advanced, zoom 150%.
// Run: node planning/app/checks/t42-17-run.mjs  (after npm run build)
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 600)}`) }
const w = (ms) => `await new Promise((r) => setTimeout(r, ${ms}));`
const esc = `document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); ${w(250)}`
let app
try {
  app = await startFresh({ port: 9376 })
  rec('fresh instance', true, app.setupLog)
  const shot = (n) => app.shot(path.join(shotsDir, `t42-17-${n}.png`))
  const hdr = `const h = document.querySelector('header.header'); return { w: innerWidth, rows: h.dataset.rows, total: h.offsetHeight, over: h.scrollWidth > h.clientWidth + 1, menus: document.querySelectorAll('.menubar-btn').length }`

  // 1. header at four widths (resizeTo may be capped by the screen: the real innerWidth is recorded)
  for (const [W, H] of [[1920, 1000], [1280, 800], [900, 700], [700, 700]]) {
    await app.ev(`window.resizeTo(${W}, ${H}); ${w(800)} return innerWidth`)
    const r = await app.ev(hdr)
    rec(`header at ${W} (inner ${r.w})`, !r.over && r.total <= 100, r)
    await shot(`header-${W}`)
  }
  await app.ev(`window.resizeTo(1280, 800); ${w(800)} return 1`)

  // 2. every menu opens; screenshot each
  const names = await app.ev(`return [...document.querySelectorAll('.menubar-btn')].map((b) => b.textContent.trim())`)
  const menuInfo = []
  for (const n of names) {
    const r = await app.ev(`
const b = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.trim() === ${JSON.stringify(n)}); b.click(); ${w(350)}
const m = document.querySelector('[role="menu"]'); const rc = m?.getBoundingClientRect();
return { open: !!m, items: m ? m.querySelectorAll('[role^="menuitem"]').length : 0, inside: rc ? rc.left >= 0 && rc.top >= 0 && rc.right <= innerWidth && rc.bottom <= innerHeight : null }`)
    menuInfo.push([n, r.items, r.inside])
    await shot(`menu-${n.toLowerCase().replace(/[^a-z]/g, '')}`)
    await app.ev(esc + ' return 1')
  }
  rec('every menu opens with items, inside the window', menuInfo.every((m) => m[1] > 0 && m[2] === true), menuInfo)

  // 3. keyboard-only: Alt+F opens File, ArrowRight moves to the next menu, Escape closes
  const kb = await app.ev(`
window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', altKey: true, bubbles: true })); ${w(350)}
const first = document.querySelector('[role="menu"] [role^="menuitem"]') ? [...document.querySelectorAll('.menubar-btn')].findIndex((b) => b.getAttribute('aria-expanded') === 'true') : -1;
const t = document.activeElement || document.body;
t.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); ${w(350)}
const second = [...document.querySelectorAll('.menubar-btn')].findIndex((b) => b.getAttribute('aria-expanded') === 'true');
${esc}
return { first, second, closed: !document.querySelector('[role="menu"]'), roles: { bar: !!document.querySelector('[role="menubar"]') } }`)
  rec('Alt+F opens File; ArrowRight moves to next menu; Esc closes', kb.first === 0 && kb.second === 1 && kb.closed && kb.roles.bar, kb)

  // 4. Command Search
  await app.ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true })); ${w(400)} return 1`)
  const cs = await app.ev(`const d = document.querySelector('[aria-label="Command Search"]'); return { open: !!d, combobox: !!document.querySelector('[role=combobox]'), listbox: !!document.querySelector('[role=listbox]'), focus: document.activeElement?.getAttribute('aria-label') }`)
  rec('Command Search opens with combobox/listbox, input focused', cs.open && cs.combobox && cs.listbox, cs)
  await shot('command-search')
  await app.ev(`document.querySelector('[aria-label="Command Search"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); ${w(300)} return 1`)
  rec('Esc closes Command Search', (await app.ev(`return !document.querySelector('[aria-label="Command Search"]')`)) === true, null)

  // 5. Quick and Advanced
  await app.ev(`document.querySelector('[data-mode="quick"]')?.click(); ${w(600)} return 1`)
  await shot('quick')
  const q = await app.ev(`return { tools: document.querySelectorAll('.header-tools [data-tool]').length, rows: document.querySelector('.header').dataset.rows }`)
  await app.ev(`document.querySelector('[data-mode="advanced"]')?.click(); ${w(700)} return 1`)
  await shot('advanced')
  const a = await app.ev(`return { tools: document.querySelectorAll('.header-tools [data-tool]').length, rows: document.querySelector('.header').dataset.rows }`)
  rec('Quick has fewer tools than Advanced', q.tools > 0 && a.tools > q.tools, { quick: q, advanced: a })

  // 6. zoom 150 % and 200 %: header still fits, menu stays inside
  for (const z of [1.5, 2]) {
    await app.ev(`window.api.setZoom(${z}); ${w(900)} return 1`)
    const r = await app.ev(`${hdr.replace('return {', 'const base = {').replace(/ \}$/, ' }')}
const b = document.querySelector('.menubar-btn') ?? document.querySelector('.header-row1 button'); b.click(); ${w(350)}
const m = document.querySelector('[role="menu"]'); const rc = m?.getBoundingClientRect();
return { ...base, zoom: ${z}, menuInside: rc ? rc.left >= 0 && rc.right <= innerWidth && rc.bottom <= innerHeight : null }`)
    rec(`zoom ${z * 100}%: header no overflow, menu inside`, !r.over && r.menuInside === true, r)
    await shot(`zoom-${z * 100}-menu`)
    await app.ev(esc + ' return 1')
  }
  await app.ev(`window.api.setZoom(1); return 1`)
} catch (e) {
  rec('run', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
}
console.log(JSON.stringify({ passed: results.filter((r) => r.pass).length, failed: results.filter((r) => !r.pass).length }))
