// check: oneoff owner=ux-b3-shell-shots retire-after=never
// UX-app-wide-design-standard-b3 cp1: shell surfaces in Mirage and Light at 1280x800 and 3840x2160.
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-b3-shell-shots.mjs
// Surfaces: Home, Settings > Appearance, a dialog (About), a menu, a toast, Command Search, first-start/lock screen.
// The toast is the real .toast element rendered by the app CSS, inserted by the check (a real notice needs a missing-file project).
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const sizes = ['1280x800', '3840x2160']
const themes = ['mirage', 'light']
const out = { shots: [], notes: [] }
const note = (m) => { out.notes.push(m); console.log('NOTE', m) }

for (const [i, size] of sizes.entries()) {
  const app = await startFresh({ port: 9390 + i, env: { MM_TEST_WINDOW_SIZE: size } })
  const shot = async (theme, name) => {
    const f = path.join(shotsDir, `b3-${name}-${theme}-${size}.png`)
    await app.shot(f)
    out.shots.push(f)
  }
  const click = (sel, text) => app.ev(`
const els = [...document.querySelectorAll(${JSON.stringify(sel)})];
const el = ${text ? `els.find((b) => b.textContent.trim().startsWith(${JSON.stringify(text)}))` : 'els[0]'};
if (!el) return false; el.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  const esc = () => app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
  try {
    await wait(2000)
    for (const theme of themes) {
      // Choose the theme like a user: Edit > Preferences > Appearance theme card.
      if (await click('.menubar-btn', 'Edit')) {
        if (await click('[role="menuitem"]', 'Preferences')) {
          if (!(await click(`[data-theme-preview="${theme}"]`))) note(`no theme card ${theme} (${size})`)
          await wait(900)
          await app.ev(`document.querySelector('[data-testid="appearance-settings"]')?.scrollIntoView({ block: 'start' }); await new Promise((r) => setTimeout(r, 300)); return true`)
          await shot(theme, 'appearance')
          await click('.modal button, [role="dialog"] button, .modal-actions button', 'Close')
        } else note(`no Preferences item (${size}/${theme})`)
        await esc()
      } else note(`no Edit menu (${size}/${theme})`)
      const skin = await app.ev(`return document.documentElement.dataset.skin`)
      if (skin !== theme) note(`theme ${theme} requested, dataset.skin=${skin} (${size})`)
      await shot(theme, 'home')

      if (await click('.menubar-btn', 'Edit')) {
        await shot(theme, 'menu')
        await esc()
      }

      if (await click('.menubar-btn', 'Help')) {
        if (await click('[role="menuitem"]', 'About')) {
          await shot(theme, 'dialog')
          await click('.modal button, [role="dialog"] button, .modal-actions button', 'Close')
        } else note(`no About item (${size}/${theme})`)
        await esc()
      }

      await app.ev(`const d = document.createElement('div'); d.className = 'toast'; d.id = 'b3-toast'; d.textContent = '3 files are missing. Use “Relink missing…” to find them.'; document.body.appendChild(d); await new Promise((r) => setTimeout(r, 400)); return true`)
      await shot(theme, 'toast')
      await app.ev(`document.getElementById('b3-toast')?.remove(); return true`)

      await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return true`)
      await shot(theme, 'command-search')
      await esc()
    }
  } catch (e) {
    out.error = `${size}: ${String(e)}`
  }
  await app.stop()
}

// First-start / lock screen: a fresh isolated profile with the lock switched on.
for (const theme of themes) {
  const app = await startFresh({ port: 9395, env: { MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: '1280x800' } }).catch((e) => { note(`lock launch failed: ${e}`); return null })
  if (!app) break
  try {
    await wait(2500)
    // Settings are unreadable while locked, so the neutral default theme is shown (by design); both runs capture that.
    const f = path.join(shotsDir, `b3-lock-${theme}-1280x800.png`)
    await app.shot(f)
    out.shots.push(f)
  } catch (e) {
    note(`lock ${theme}: ${e}`)
  }
  await app.stop()
}
console.log(JSON.stringify(out, null, 1))
