// F1: undo the Add panel from the Preview toolbar (Ctrl+Z): one step takes it back to 4 panels and the built-in layout.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = window.__mmPreview
const sc = () => eng.project.arrangement.scenes[0]
const before = { layout: eng.project.render.layout, panels: sc().panels.length, kind: sc().layout.kind }
const undoBtns = [...document.querySelectorAll('button')].filter((b) => /undo/i.test(b.title + b.getAttribute('aria-label')))
document.activeElement?.blur?.()
document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true, cancelable: true }))
await wait(700)
const after = { layout: eng.project.render.layout, panels: sc().panels.length, kind: sc().layout.kind, edited: eng.project.arrangement.edited }
return { undoBtns: undoBtns.map((b) => b.title || b.getAttribute('aria-label')), before, after, timelineRows: document.body.innerText.match(/Panels \(\d+\)/)?.[0] ?? null }
