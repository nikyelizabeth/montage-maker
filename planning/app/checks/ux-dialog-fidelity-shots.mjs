// check: oneoff owner=ux-dialog-fidelity-shots retire-after=never
// FIX-shared-dialog-fidelity-evidence2 cp1: shared Dialog in 3 themes (mirage, light, high contrast):
// Discard (UnsavedDialog), New project protection (ProjectProtection 'protect'), and the nearest real Dialog for "Export failed" (About).
// JobsPanel shows export errors inline (ErrorNotice), there is no Dialog for them, so none is invented.
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-dialog-fidelity-shots.mjs
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const out = { shots: [], notes: [] }
const note = (m) => { out.notes.push(m); console.log('NOTE', m) }
const app = await startFresh({ port: 9398, env: { MM_TEST_WINDOW_SIZE: '1280x800' } })
const THEMES = ['mirage', 'light', 'hc']
const press = `const press = (el) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); };`
const clickItem = (menu, label) => app.ev(`${press}
const w = (ms) => new Promise((r) => setTimeout(r, ms));
const starts = (t) => [...document.querySelectorAll('button, [role="menuitem"]')].find((x) => x.textContent.trim().startsWith(t));
const bar = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.trim() === ${JSON.stringify(menu)});
if (bar) press(bar); else { press(document.querySelector('button[aria-label="Menu"]')); await w(500); press(starts(${JSON.stringify(menu)})); }
await w(500);
const it = starts(${JSON.stringify(label)}); if (!it) return 'no-item: ' + [...document.querySelectorAll('[role="menuitem"]')].map((i) => i.textContent.trim()).join(' | ');
it.click(); await w(900);
return !!document.querySelector('[role="dialog"], .modal')`)
const setTheme = async (t) => {
  // Same route as ux-dialogs-shots.mjs: Preferences has theme cards (data-theme-preview).
  const pick = t === 'hc' ? 'mirage' : t
  await clickItem('Edit', 'Preferences')
  await app.ev(`const c = document.querySelector('[data-theme-preview="${pick}"]'); if (c) c.click(); await new Promise((r) => setTimeout(r, 700)); return !!c`)
  await closeAll()
  return app.ev(`const root = document.documentElement;
if (${JSON.stringify(t)} === 'hc') root.dataset.contrast = 'high'; else delete root.dataset.contrast;
await new Promise((r) => setTimeout(r, 500)); return { theme: root.dataset.theme ?? null, contrast: root.dataset.contrast ?? null }`)
}
const closeAll = () => app.ev(`
const w = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 4; i++) {
  const d = [...document.querySelectorAll('[role="dialog"], .modal')]; if (!d.length) break;
  const b = [...d[d.length - 1].querySelectorAll('button')].find((x) => /^(Close|Cancel|Done|Keep editing|Not now|Skip)/i.test(x.textContent.trim() || x.getAttribute('aria-label') || ''));
  if (b) b.click(); else document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
  await w(400);
}
return document.querySelectorAll('[role="dialog"], .modal').length`)
const shot = async (name, theme) => {
  const f = path.join(shotsDir, `dlgfid-${name}-${theme}.png`)
  await app.shot(f)
  out.shots.push(f)
}
try {
  await wait(2000)
  // Project with media, opened from a file (clean), then made dirty through the UI.
  await app.makeProject({ name: 'dlgfid', sceneLength: 2, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  await app.open(app.path('dlgfid.montage.json'))
  await wait(1500)
  for (const theme of THEMES) {
    out.themeState = await setTheme(theme)
    note(`theme ${theme}: ${JSON.stringify(out.themeState)}`)
    // About (nearest real Dialog for the Export-failed slot)
    note(`about ${theme}: ${await clickItem('Help', 'About')}`)
    await shot('about', theme)
    await closeAll()
    // Discard: dirty project + New project
    await app.ev(`await window.api.setSettings({ ...(await window.api.getSettings()), protectNewProjects: true }); return true`)
    const dirtied = await app.ev(`
const w = (ms) => new Promise((r) => setTimeout(r, ms));
const pv = window.__mmPreview; return { hasPreview: !!pv, media: pv?.project?.media?.length ?? null }`)
    note(`pre-dirty ${theme}: ${JSON.stringify(dirtied)}`)
    // Dirty: Edit > any undoable action is not known here; try Delete on the selected panel.
    // "Clear" removes the media (undoable), which makes the project dirty; a confirm dialog may appear, accept it.
    await app.ev(`const w = (ms) => new Promise((r) => setTimeout(r, ms)); const c = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Clear'); c?.click(); await w(700);
const y = [...document.querySelectorAll('[role="dialog"] button, .modal button')].find((x) => /^(Clear|Remove|Yes|OK)/i.test(x.textContent.trim())); y?.click(); await w(700); return { clear: !!c, confirm: !!y, dirty: !/Saved/.test(document.body.innerText.slice(0, 600)) }`).then((r) => note(`dirty ${theme}: ${JSON.stringify(r)}`))
    const r1 = await clickItem('File', 'New project')
    note(`new project ${theme}: ${r1}`)
    const title = await app.ev(`return [...document.querySelectorAll('[role="dialog"] h2, .modal h2, [role="dialog"] [class*="title"]')].map((e) => e.textContent.trim()).join(' / ')`)
    note(`dialog title ${theme}: ${title}`)
    await shot('discard', theme)
    // Discard and continue to the protection dialog
    await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => /^(Discard|Don.t save)/i.test(x.textContent.trim())); b?.click(); await new Promise((r) => setTimeout(r, 1200)); return !!b`)
    await shot('protect', theme)
    await closeAll()
    await app.open(app.path('dlgfid.montage.json'))
    await wait(1200)
  }
} catch (e) {
  out.error = String(e)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
