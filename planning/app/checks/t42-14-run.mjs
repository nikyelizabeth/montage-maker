// check: oneoff owner=t42-14-run retire-after=never
// UI plan task 14 (H7): menus part 2 in the real app. Run: node planning/app/checks/t42-14-run.mjs  (after npm run build)
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 700)}`) }
let app
try {
  app = await startFresh({ port: 9374 })
  rec('fresh instance', true, app.setupLog)
  const shot = (n) => app.shot(path.join(shotsDir, `t42-14-${n}.png`))
  const openMenu = (label) => `
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(150);
const b = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.trim() === ${JSON.stringify(label)});
if (!b) return { missing: true };
b.click(); await wait(350);
return { items: [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map((i) => ({ t: i.textContent.trim().replace(/\\s+/g, ' '), dis: i.getAttribute('aria-disabled') === 'true' || i.disabled === true })) };`

  const bar = await app.ev(`return [...document.querySelectorAll('.menubar-btn')].map((b) => b.textContent.trim())`)
  rec('bar lists Media, AI, Tools, Security, Window, Help', ['Media', 'AI', 'Tools', 'Security', 'Window', 'Help'].every((m) => bar.includes(m)), bar)

  for (const [m, must] of [['Media', 'Import files'], ['AI', 'Assistant'], ['Tools', 'Convert'], ['Security', 'Sign out'], ['Window', 'Dock all'], ['Help', 'Keyboard shortcuts']]) {
    const r = await app.ev(openMenu(m))
    rec(`${m} menu opens and has "${must}"`, !r.missing && r.items.some((i) => i.t.startsWith(must)), r)
    await shot(`menu-${m.toLowerCase()}`)
  }

  await app.ev(openMenu('Help'))
  await app.ev(`const i = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((x) => x.textContent.trim().startsWith('Keyboard shortcuts')); i.click(); await new Promise((r) => setTimeout(r, 500)); return 1`)
  const dlg = await app.ev(`const l = document.querySelector('[data-testid="shortcuts-list"]'); return { open: !!l, text: l ? l.textContent.slice(0, 400) : '' }`)
  rec('Keyboard shortcuts dialog lists the registry shortcuts', dlg.open && /Ctrl\+S/.test(dlg.text) && /Save/.test(dlg.text), dlg)
  await shot('shortcuts')
  await app.ev(`const d = document.querySelector('[role="dialog"]'); d.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return 1`)
  const closed = await app.ev(`return !document.querySelector('[data-testid="shortcuts-list"]')`)
  rec('Escape closes the dialog', closed, closed)
} catch (e) {
  rec('run', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
}
console.log(JSON.stringify({ passed: results.filter((r) => r.pass).length, failed: results.filter((r) => !r.pass).length }))
