const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = window.__mmPreview
const snap = () => ({ panels: eng.project.arrangement.scenes[0].panels.length, texts: (eng.project.arrangement.texts ?? []).length, layers: (eng.project.arrangement.layers ?? []).length, opacity: eng.project.arrangement.scenes[0].panels[1]?.opacity, name: eng.project.panels[1]?.name ?? null, active: document.activeElement?.tagName + '.' + document.activeElement?.className })
const key = (shift = false) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: shift ? 'Z' : 'z', code: 'KeyZ', ctrlKey: true, shiftKey: shift, bubbles: true, cancelable: true }))
const log = [snap()]
for (let i = 0; i < 6; i++) { key(); await wait(900); log.push(snap()) }
return log
