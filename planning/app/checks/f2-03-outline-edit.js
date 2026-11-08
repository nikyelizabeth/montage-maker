const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = window.__mmPreview
const src = () => [...document.querySelectorAll('img.scene-shot')].map((i) => i.src.length + ':' + i.src.slice(-24))
const outBtn = [...document.querySelectorAll('.sb-mode button')].find((b) => b.textContent.trim() === 'Outline')
outBtn?.click()
await wait(4000)
const outline = { rows: document.querySelectorAll('.sbo-scene').length, shots: document.querySelectorAll('.sbo-pic img.scene-shot').length }
const before = src()
// Edit the scene: change the grid to 1×2 (its own content changes).
const lay = [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('1×2'))
lay?.click()
await wait(5000)
const after = src()
return { outline, before, after, changed: JSON.stringify(before) !== JSON.stringify(after), playhead: e.now(), layout: e.project.arrangement.scenes[0].panels.length }
