// B5: put the test file first in the recent list and reload the window so the Project menu shows it.
const OUT = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-2\\t16-5-bgsound.montage.json'
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, ui: { ...settings.ui, recent: [OUT, ...settings.ui.recent.filter((f) => f !== OUT)] } })
setTimeout(() => location.reload(), 100)
return { ok: true }
