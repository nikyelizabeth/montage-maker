const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = window.__mmPreview
const sc = () => eng.project.arrangement.scenes[0]
const key = (shift = false) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: shift ? 'Z' : 'z', code: 'KeyZ', ctrlKey: true, shiftKey: shift, bubbles: true, cancelable: true }))
document.activeElement?.blur?.()
const btns = [...document.querySelectorAll('button')].filter((b) => /undo|redo|↶|↷/i.test(b.title + b.textContent + (b.getAttribute('aria-label') ?? ''))).map((b) => [b.title, b.textContent.trim(), b.disabled])
const out = { startPanels: sc().panels.length, btns }
const steps = []
for (let i = 0; i < 3; i++) {
  key()
  await wait(800)
  steps.push({ panels: sc().panels.length, projectPanels: eng.project.panels.length, layout: eng.project.render.layout, texts: (eng.project.arrangement.texts ?? []).length, layers: (eng.project.arrangement.layers ?? []).length })
}
out.steps = steps
return out
