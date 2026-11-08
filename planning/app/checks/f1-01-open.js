// F1: open the generated test project (8 pictures, 2x2, 1280x720): add it to recent, open it, accept "Discard and open".
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const FILE = 'C:/Users/nickh/Projects/montage-maker-dev/planning/spikes/tm/f1.montage.json'
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, ui: { ...settings.ui, recent: [FILE, ...(settings.ui.recent ?? []).filter((f) => f !== FILE)] } })
const opened = await window.api.openRecent(FILE)
await wait(3000);
[...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Discard and open'))?.click()
await wait(2500)
const p = window.__mmPreview?.project
return { opened: opened && ('error' in opened ? opened.error : Object.keys(opened)), resolution: p?.render?.resolution, layout: p?.render?.layout, media: p?.media?.length,
  scenes: p?.arrangement?.scenes?.map((s) => ({ id: s.id, start: s.start, dur: s.duration, panels: s.panels.length })), file: document.body.innerText.slice(0, 160) }
