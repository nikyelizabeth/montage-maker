// T40: put both saved projects in the recent list (as opening them would).
const T = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\'
const files = [T + 'fresh-20261103-003632\\Inside project.montage.json', T + 't40-outside.montage.json']
const s = await window.api.getSettings()
await window.api.setSettings({ ...s, ui: { ...s.ui, recent: files } })
const r = await window.api.getSettings()
return r.ui.recent
