// Put the 16-panel test project first in Recent, then reload the window so the menu shows it.
const OUT = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-3\\p16.montage.json'
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, ui: { ...settings.ui, recent: [OUT, ...(settings.ui.recent ?? []).filter((f) => f !== OUT)] } })
setTimeout(() => location.reload(), 100)
return 'reloading'
