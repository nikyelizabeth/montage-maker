// check: oneoff owner=ux-dialogs-shots retire-after=never
// UX-first-run-dialogs-and-splash cp5: migrated shared-Dialog screens in Mirage + one other theme, opened from the menu bar.
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-dialogs-shots.mjs
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const out = { shots: [], notes: [], menus: {} }
const note = (m) => { out.notes.push(m); console.log('NOTE', m) }
const app = await startFresh({ port: 9397, env: { MM_TEST_WINDOW_SIZE: '1280x800' } })
const THEMES = ['mirage', 'light']
const TARGETS = [/^About/i, /^Preferences/i, /^Keyboard shortcuts|^Shortcuts/i, /^Performance/i, /^Storage/i, /^Security|^Protect/i, /^Check for updates|^Updates/i]
const menuBar = () => app.ev(`return [...document.querySelectorAll('.menubar-btn')].map((b) => b.textContent.trim())`)
const openMenu = (name) => app.ev(`
const b = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.trim() === ${JSON.stringify(name)});
if (!b) return null; b.click(); await new Promise((r) => setTimeout(r, 500));
return [...document.querySelectorAll('[role="menuitem"]')].map((i) => i.textContent.trim())`)
const closeAll = () => app.ev(`
const w = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 4; i++) {
  const dlgs = document.querySelectorAll('[role="dialog"], .modal');
  if (!dlgs.length) break;
  const top = dlgs[dlgs.length - 1];
  const el = top.contains(document.activeElement) ? document.activeElement : top;
  el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
  await w(400);
  const still = [...document.querySelectorAll('[role="dialog"], .modal')];
  if (still.length === dlgs.length) { const b = [...still[still.length - 1].querySelectorAll('button')].find((x) => /^(Close|Cancel|Done)$/.test(x.textContent.trim())); if (b) { b.click(); await w(400) } }
}
return document.querySelectorAll('[role="dialog"], .modal').length`)
const clickItem = (menu, label) => app.ev(`
const b = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.trim() === ${JSON.stringify(menu)}); if (!b) return false;
b.click(); await new Promise((r) => setTimeout(r, 400));
const it = [...document.querySelectorAll('[role="menuitem"]')].find((i) => i.textContent.trim() === ${JSON.stringify(label)}); if (!it) return false;
it.click(); await new Promise((r) => setTimeout(r, 900));
return !!document.querySelector('[role="dialog"], .modal')`)
try {
  await wait(2000)
  const found = [['Edit', 'Preferences…'], ['Tools', 'Performance…'], ['Tools', 'Storage and cache…'], ['Security', 'Security…'], ['Security', 'Profile…'], ['Help', 'Keyboard shortcuts']]
  for (const theme of THEMES) {
    if (theme !== 'mirage') {
      await clickItem('Edit', 'Preferences…')
      await app.ev(`const c = document.querySelector('[data-theme-preview="${theme}"]'); if (c) c.click(); await new Promise((r) => setTimeout(r, 700)); return !!c`)
      await closeAll()
    }
    let n = 0
    for (const [m, it] of found.slice(0, 6)) {
      if (await clickItem(m, it)) {
        const f = path.join(shotsDir, `dlg-${theme}-${++n}-${it.replace(/\W+/g, '-').toLowerCase()}.png`)
        await app.shot(f)
        out.shots.push(f)
      } else note(`no dialog for ${m} > ${it}`)
      await closeAll()
    }
  }
} catch (e) {
  out.error = String(e)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
