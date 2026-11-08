const wait = (ms) => new Promise((r) => setTimeout(r, ms))
// Change the in-memory state first so a successful reload is visible (undo the opacity -> then reopen from disk).
const menu = [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Project'))
const st = () => { const s = window.__mmPreview.project.arrangement.scenes[0]; return { layout: s.layout.kind, panels: s.panels.map((x) => `${x.index}:${x.opacity ?? '-'}`).join(' ') } }
const out = { before: st() }
document.querySelector('button[title^="Undo"]')?.click()
await wait(600)
out.afterUndo = st()
// Discard that change and reopen the saved file.
menu.click(); await wait(400)
const it = [...document.querySelectorAll('button, [role=menuitem], li')].find((e) => e.title && e.title.endsWith('t32.montage.json'))
it?.click()
await wait(1200)
const dont = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === "Don't save")
dont?.click()
await wait(3500)
out.reopened = st()
out.title = document.querySelector('.save-status')?.textContent
out.clickedRecent = !!it; out.dont = !!dont
return out
