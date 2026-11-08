// AI-V3: select all in the open From Library dialog and add to the project.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const dlg = document.querySelector('[role=dialog]')
const b = (t) => [...dlg.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith(t))
b('select all')?.click()
await wait(500)
b('Add to project')?.click()
await wait(3000)
const p = window.__mmPreview?.project
return { dialogOpen: !!document.querySelector('[role=dialog]'), scenes: p?.arrangement?.scenes?.length, media: document.querySelectorAll('.panel.library .card').length }
