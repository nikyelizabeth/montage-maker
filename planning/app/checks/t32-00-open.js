const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const FILE = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t32\\t32.montage.json'
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, outputDir: 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t32\\out', ui: { ...settings.ui, recent: [FILE, ...settings.ui.recent.filter((f) => f !== FILE)] } })
const opened = await window.api.openRecent(FILE)
await wait(2500)
const discard = [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Discard and open'))
discard?.click()
await wait(2000)
const p = window.__mmPreview?.project
return {
  ok: !!opened?.project, err: opened?.error ?? null, hasEngine: !!window.__mmPreview,
  scenes: p?.arrangement?.scenes?.map((s) => ({ id: s.id, layout: s.layout.kind ?? JSON.stringify(s.layout), panels: s.panels.length })) ?? null,
  buttons: [...document.querySelectorAll('button')].map((b) => b.textContent.trim() || b.getAttribute('aria-label') || b.title).filter(Boolean).slice(0, 60)
}
