const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (t) => [...document.querySelectorAll('button, [role=menuitem]')].find((b) => b.textContent.trim().startsWith(t))
btn('Montage')?.click()
await wait(500)
btn('Project')?.click()
await wait(500)
btn('New project')?.click()
await wait(1000)
document.querySelector('[role=dialog], .modal')
btn("Don't save")?.click()
await wait(2500)
const p = window.__mmPreview?.project
return { media: p?.media?.length, scenes: p?.arrangement?.scenes?.length }
