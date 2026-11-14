// check: oneoff owner=ux-menu-row-shots retire-after=never
// UX-menu-row-shots-and-baselines cp1: Media and File menus open at mirage 1440x900 (menu row merge, 1.6.9).
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-menu-row-shots.mjs
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const out = { shots: [], notes: [], menus: {} }
const note = (m) => { out.notes.push(m); console.log('NOTE', m) }
const app = await startFresh({ port: 9398, env: { MM_TEST_WINDOW_SIZE: '1440x900' } })
const openMenu = (name) => app.ev(`
const b = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.trim() === ${JSON.stringify(name)});
if (!b) return null; b.click(); await new Promise((r) => setTimeout(r, 600));
return [...document.querySelectorAll('[role="menuitem"]')].map((i) => i.textContent.trim())`)
const closeMenus = () => app.ev(`
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
await new Promise((r) => setTimeout(r, 400)); return document.querySelectorAll('[role="menuitem"]').length`)
try {
  await wait(2000)
  for (const menu of ['Media', 'File']) {
    const items = await openMenu(menu)
    if (!items) { note(`no menu button ${menu}`); continue }
    out.menus[menu] = items
    const f = path.join(shotsDir, `menu-${menu.toLowerCase()}-mirage-1440x900.png`)
    await app.shot(f)
    out.shots.push(f)
    await closeMenus()
  }
} catch (e) {
  out.error = String(e)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
