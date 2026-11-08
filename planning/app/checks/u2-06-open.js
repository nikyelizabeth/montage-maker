// Opens the copy of the spike project (a saved file), discarding the recovered session, then makes one change so it is dirty.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const FILE = 'C:/Users/nickh/AppData/Local/Temp/mm-c/u2-projects/u2-test.montage.json'
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, ui: { ...settings.ui, recent: [FILE, ...(settings.ui.recent ?? []).filter((f) => f !== FILE)] } })
const opened = await window.api.openRecent(FILE)
await wait(3000);
[...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Discard and open'))?.click()
await wait(2500)
const before = document.querySelector('header, .topbar')?.innerText ?? document.body.innerText.slice(0, 200)
return { opened: opened && ('error' in opened ? opened.error : Object.keys(opened)), head: before.slice(0, 200), media: window.__mmPreview?.project?.media?.length }
