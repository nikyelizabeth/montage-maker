const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const OUT = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-3\\p16.montage.json'
let r
try { r = await window.api.openRecent(OUT) } catch (e) { r = 'ERR ' + e.message }
await wait(3500)
const e = window.__mmPreview
return { r: typeof r === 'object' ? Object.keys(r ?? {}) : r, scenes: e?.project?.arrangement?.scenes?.map((s) => s.panels.length), media: e?.project?.media?.length, title: document.title }
