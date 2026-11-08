// F1: "+ Add panel" in the Preview toolbar on the 2x2 scene: 5 panels (custom layout), the new panel's card opens; undo goes back to 4.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = window.__mmPreview
eng.pause(); eng.seek(1); await wait(600)
const proj = () => eng.project
const sc = () => proj().arrangement.scenes[0]
const before = { layout: proj().render.layout, panels: sc().panels.length, kind: sc().layout.kind }
const btn = [...document.querySelectorAll('.transport .add-panel button')][0]
const info = { found: !!btn, disabled: btn?.disabled, title: btn?.title }
btn?.click()
await wait(900)
const after = { layout: proj().render.layout, panels: sc().panels.length, kind: sc().layout.kind, base: !!sc().layout.base, rects: sc().layout.rects?.length, idx: sc().panels.map((q) => q.index), edited: proj().arrangement.edited }
const card = document.querySelector('.panel-card')?.innerText.slice(0, 160) ?? null
const undoBtn = document.querySelector('button[title^="Undo"]')
const undoLabel = undoBtn?.title ?? null
document.querySelector('.preview')?.scrollIntoView({ block: 'center' })
await wait(300)
window.__f1 = { redo: async () => { document.querySelector('button[title^="Redo"]')?.click(); await wait(400) } }
return { before, info, after, card, undoLabel, status: document.querySelector('.transport .add-panel [role="status"]')?.textContent ?? null }
