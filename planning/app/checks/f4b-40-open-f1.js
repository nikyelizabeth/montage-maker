const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const FILE = 'C:\\Users\\nickh\\Projects\\montage-maker-dev\\planning\\spikes\\tm\\f1.montage.json'
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, ui: { ...settings.ui, recent: [FILE, ...(settings.ui.recent ?? []).filter((f) => f !== FILE)] } })
const btn = (t) => [...document.querySelectorAll('button, [role=menuitem]')].find((b) => b.textContent.trim().startsWith(t))
btn('Montage')?.click()
await wait(500)
btn('Project')?.click()
await wait(500)
const rec = [...document.querySelectorAll('[role=menuitem], .menu button')].find((b) => /^f1\.montage/.test(b.textContent.trim()))
rec?.click()
await wait(1000)
btn("Don't save")?.click()
await wait(3500)
const p = window.__mmPreview?.project
return { rec: !!rec, media: p?.media?.length, scenes: p?.arrangement?.scenes?.length, panels: p?.arrangement?.scenes?.[0]?.panels?.length, layout: p?.render?.layout }
