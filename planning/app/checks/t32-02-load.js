const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const FILE = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t32\\t32.montage.json'
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, ui: { ...settings.ui, recent: [FILE, ...settings.ui.recent.filter((f) => f !== FILE)] } })
await wait(500)
const menu = [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Project'))
menu.click()
await wait(400)
const items = [...document.querySelectorAll('[role="menuitem"], .menu-item, .dropdown button, li')].map((e) => ({ t: e.textContent.trim().slice(0, 40), title: e.title }))
return { items: items.slice(0, 40) }
