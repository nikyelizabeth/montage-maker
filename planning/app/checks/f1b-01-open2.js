// F1b: open the test project through the Project > Open recent menu (state refreshed after settings were written).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
await wait(300)
const s = await window.api.getSettings()
const recent = s.ui?.recent
const btn = () => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Project'))
btn()?.click()
await wait(400)
const items = () => [...document.querySelectorAll('[role="menu"] button, .menu button, [role="menuitem"]')]
const rec = items().find((e) => /f1\.montage/.test(e.textContent))
rec?.click()
await wait(3000);
[...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Discard and open'))?.click()
await wait(2500)
const p = window.__mmPreview?.project
return { recent, clicked: !!rec, media: p?.media?.length, layout: p?.render?.layout, scenes: p?.arrangement?.scenes?.length }
