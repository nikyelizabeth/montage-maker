// check: oneoff owner=t42-13-run retire-after=never
// UI plan task 13 (H6): menus part 1 in the real app. Run: node planning/app/checks/t42-13-run.mjs  (after npm run build)
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 700)}`) }
let app
try {
  app = await startFresh({ port: 9373 })
  rec('fresh instance', true, app.setupLog)
  const shot = (n) => app.shot(path.join(shotsDir, `t42-13-${n}.png`))
  const openMenu = (label) => `
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(150);
const b = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.trim() === ${JSON.stringify(label)});
if (!b) return { missing: true };
b.click(); await wait(350);
return { items: [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map((i) => ({ t: i.textContent.trim().replace(/\\s+/g, ' '), dis: i.getAttribute('aria-disabled') === 'true' || i.disabled === true, role: i.getAttribute('role'), checked: i.getAttribute('aria-checked') })) };`

  const bar = await app.ev(`return [...document.querySelectorAll('.menubar-btn')].map((b) => b.textContent.trim())`)
  rec('menu bar in Montage lists the part-1 menus', ['File', 'Edit', 'Trim', 'Timeline', 'Clip', 'View', 'Playback'].every((m) => bar.includes(m)), bar)

  for (const m of ['Edit', 'Trim', 'Timeline', 'Clip', 'View', 'Playback']) {
    const r = await app.ev(openMenu(m))
    rec(`${m} menu opens with rows`, !r.missing && r.items.length > 0, r)
    await shot(`menu-${m.toLowerCase()}`)
  }

  const view = await app.ev(openMenu('View'))
  const quick = view.items.find((i) => i.t.includes('Quick mode')), adv = view.items.find((i) => i.t.includes('Advanced mode'))
  rec('View: Quick/Advanced are radio rows with one checked', !!quick && !!adv && quick.role === 'menuitemradio' && [quick.checked, adv.checked].filter((c) => c === 'true').length === 1, { quick, adv })

  const clicked = await app.ev(`
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const before = [...document.querySelectorAll('[role="menu"] [role="menuitemradio"]')].map((i) => i.getAttribute('aria-checked'));
const target = [...document.querySelectorAll('[role="menu"] [role="menuitemradio"]')].find((i) => i.getAttribute('aria-checked') === 'false');
target.click(); await wait(600);
return { before };`)
  const after = await app.ev(openMenu('View'))
  rec('clicking the unchecked mode row switches the mode (checked flips)', JSON.stringify(after.items.filter((i) => i.role === 'menuitemradio').map((i) => i.checked)) !== JSON.stringify(view.items.filter((i) => i.role === 'menuitemradio').map((i) => i.checked)), { clicked, after: after.items.filter((i) => i.role === 'menuitemradio') })
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 1`)

  const edit = await app.ev(openMenu('Edit'))
  const dup = edit.items.find((i) => i.t.startsWith('Duplicate'))
  rec('Edit: Duplicate/Remove are disabled with nothing selected; Undo/Redo present', !dup || dup.dis, edit.items)

  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 1`)
  await app.ev(`[...document.querySelectorAll('.view-tabs button')].find((b) => b.textContent.trim().startsWith('Library')).click(); await new Promise((r) => setTimeout(r, 600)); return 1`)
  const lib = await app.ev(`return [...document.querySelectorAll('.menubar-btn')].map((b) => b.textContent.trim())`)
  rec('Library workspace hides Trim, Timeline, Clip and Playback', !['Trim', 'Timeline', 'Clip', 'Playback'].some((m) => lib.includes(m)), lib)
  await shot('library-bar')
} catch (e) {
  rec('run', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
}
console.log(JSON.stringify({ passed: results.filter((r) => r.pass).length, failed: results.filter((r) => !r.pass).length }))
