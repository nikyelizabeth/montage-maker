// F2: dismiss first-run setup, put the F1 project into recent, reload so the menu sees it.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const FILE = 'C:\\Users\\nickh\\Projects\\montage-maker-dev\\planning\\spikes\\tm\\f1.montage.json'
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
const later = [...document.querySelectorAll('button, a')].find((b) => b.textContent.trim() === 'Finish later')
later?.click()
await wait(500)
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, ui: { ...settings.ui, recent: [FILE, ...(settings.ui.recent ?? []).filter((f) => f !== FILE)] } })
setTimeout(() => location.reload(), 100)
return { finishedLater: !!later }
