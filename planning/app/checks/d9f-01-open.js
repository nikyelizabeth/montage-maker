const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const FILE = 'C:/Users/nickh/AppData/Local/Temp/mm-d9f/proj.montage.json'
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, ui: { ...settings.ui, recent: [FILE, ...settings.ui.recent.filter((f) => f !== FILE)] } })
const opened = await window.api.openRecent(FILE)
await wait(3000);
[...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Discard and open'))?.click()
await wait(2000)
const p = window.__mmPreview?.project
return { ok: !!opened?.project, err: opened?.error ?? null, scenes: p?.arrangement?.scenes?.length, media: p?.media?.length,
  buttons: [...document.querySelectorAll('button')].map((b) => b.textContent.trim() || b.getAttribute('aria-label') || b.title).filter(Boolean).slice(0, 80) }
