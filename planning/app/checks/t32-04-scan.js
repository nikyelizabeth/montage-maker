// Add test videos + images by starting a scan directly (no file dialog).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const root = 'C:\\Users\\nickh\\Projects\\montage-maker-dev\\planning\\spikes\\tm\\'
const id = await window.api.startScan([root + 'videos', root + 'images'], false)
await wait(6000)
const e = window.__mmPreview
return { id, media: e?.project?.media?.length, dialogs: [...document.querySelectorAll('[role=dialog]')].map((d) => d.textContent.slice(0, 120)) }
