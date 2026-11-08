// B5: open t16-5-bgsound.montage.json the way a user would: Project menu → recent file.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const OUT = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-2\\t16-5-bgsound.montage.json'
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, ui: { ...settings.ui, recent: [OUT, ...settings.ui.recent.filter((f) => f !== OUT)] } })
const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(t))
btn('Project')?.click()
await wait(400)
let item = [...document.querySelectorAll('[title]')].find((el) => el.getAttribute('title') === OUT)
if (!item) {
  // The recent list may be a submenu.
  const sub = [...document.querySelectorAll('button, [role="menuitem"]')].find((b) => /recent/i.test(b.textContent))
  sub?.click()
  sub?.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
  await wait(400)
  item = [...document.querySelectorAll('[title]')].find((el) => el.getAttribute('title') === OUT)
}
if (!item) return { pass: false, why: 'recent item not found', menu: [...document.querySelectorAll('[role="menuitem"], .menu button')].map((b) => b.textContent.trim()).slice(0, 30) }
item.click()
await wait(2500)
const e = window.__mmPreview
return { pass: !!e?.project?.render?.effects?.background?.value?.sound, bg: e?.project?.render?.effects?.background ?? null }
