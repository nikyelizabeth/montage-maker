// G2: open the f1 test project through Project > recent, accept the discard prompt.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const starts = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(t))
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
const FILE = 'C:/Users/nickh/Projects/montage-maker-dev/planning/spikes/tm/f1.montage.json'
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, ui: { ...settings.ui, recent: [FILE] } })
await wait(500)
const b = starts('Project')
for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 }))
await wait(600)
const items = () => [...document.querySelectorAll('[role="menuitem"], .menu button, [role="menu"] button')]
let rec = items().find((e) => /f1\.montage|f1/.test(e.textContent))
const names = items().map((e) => e.textContent.trim().slice(0, 50))
rec?.click()
await wait(3000)
starts('Discard and open')?.click()
await wait(2500)
const p = window.__mmPreview?.project
return { names, clicked: !!rec, media: p?.media?.length, layout: p?.render?.layout, scenes: p?.arrangement?.scenes?.length }
