// F8b: Cancel the Add files dialog; right-click panel 2 > Media > Clear media (clip removed, undo restores); resize panel 1 by a corner drag, then Arrange > Reset to layout.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = window.__mmPreview
const B = window.__b
const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(t))
btn('Cancel')?.click(); await wait(400)
const clips = () => eng.project.arrangement.scenes[0].panels[1].clips.length
const lay = () => eng.project.arrangement.scenes[0].layout.kind
const out = { clipsBefore: clips() }
out.clear = await window.__bmenu(['Media', 'Clear media'])
await wait(500)
out.clipsAfterClear = clips()
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true, cancelable: true })); await wait(500)
out.clipsAfterUndo = clips()
// Make the layout custom with the handles (panel 1 top-left corner dragged inwards), then Reset to layout from the menu.
await B.click(0.25, 0.25)
const h = document.querySelector('.pdirect-handle.tl')
if (h) {
  const r = h.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2
  B.ptr(h, 'pointerdown', x, y)
  for (let i = 1; i <= 6; i++) { window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: x + i * 8, clientY: y + i * 5, buttons: 1, bubbles: true })); await wait(30) }
  window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientX: x + 48, clientY: y + 30, bubbles: true })); await wait(400)
}
out.layoutAfterDrag = lay()
out.reset = await window.__bmenu(['Arrange', 'Reset to layout'])
await wait(500)
out.layoutAfterReset = lay()
return out
