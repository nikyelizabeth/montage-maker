// Open the 16-panel test project through Project -> recent (isolated test data only).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const OUT = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-3\\p16.montage.json'
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, ui: { ...settings.ui, recent: [OUT, ...(settings.ui.recent ?? []).filter((f) => f !== OUT)] } })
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
if (!item) return { pass: false, why: 'recent item not found', menu: [...document.querySelectorAll('button, [role=menuitem]')].map((b) => b.textContent.trim()).slice(0, 30) }
item.click()
await wait(3000)
const e = window.__mmPreview
return { scenes: e?.project?.arrangement?.scenes?.map((s) => s.panels.length), duration: e?.project?.arrangement?.duration, media: e?.project?.media?.length, dialogs: [...document.querySelectorAll('[role=dialog]')].map((d) => d.textContent.slice(0, 100)) }
