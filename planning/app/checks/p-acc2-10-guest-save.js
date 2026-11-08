const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
await sleep(300)
const s = await window.api.getSettings()
const info = await window.api.setup.info()
const proj = window.__mmPreview.project
const file = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\fresh-20261103-102236-profiles\\guest\\db6b130727127963\\guest-test.montage.json'
const saved = await window.api.saveProject(proj, { filePath: file, name: 'Guest test' })
return { folders: s?.folders ?? null, info, saved, media: proj.media.length }
