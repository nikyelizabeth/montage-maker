// B11 setup: open t16-6.montage.json (saved by t16-6-setup.js, no background rule) through Project → recent.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const OUT = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-2\\t16-6.montage.json'
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, ui: { ...settings.ui, recent: [OUT, ...settings.ui.recent.filter((f) => f !== OUT)] } })
const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(t))
btn('Project')?.click()
await wait(400)
let item = [...document.querySelectorAll('[title]')].find((el) => el.getAttribute('title') === OUT)
if (!item) {
  const sub = [...document.querySelectorAll('button, [role="menuitem"]')].find((b) => /recent/i.test(b.textContent))
  sub?.click()
  sub?.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
  await wait(400)
  item = [...document.querySelectorAll('[title]')].find((el) => el.getAttribute('title') === OUT)
}
if (!item) return { pass: false, why: 'recent item not found' }
item.click()
await wait(2500)
const e = window.__mmPreview
return { pass: !e?.project?.render?.effects?.background && (e?.project?.layerMedia ?? []).length > 0, scenes: e?.project?.arrangement?.scenes?.length }
