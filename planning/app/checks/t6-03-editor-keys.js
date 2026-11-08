// Keys typed in the in-place editor (Space, arrows, Delete, Backspace, s, ',', '.') don't change the project or the playhead.
const H = window.__t6
const snap = () => JSON.stringify(H.proj())
H.key(H.root(), 'Enter')
await H.wait(250)
const ta = H.area()
if (!ta) return { pass: false, error: 'no editor' }
const p0 = snap()
const t0 = H.time()
const u0 = H.undoLabel()
const keys = [' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Delete', 'Backspace', 's', 'S', ',', '.', 'Home', 'End']
const results = {}
for (const k of keys) {
  // keyup too, for handlers listening there.
  H.key(ta, k, k === 'S' ? { shiftKey: true } : {})
  ta.dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true }))
  await H.wait(120)
  results[k] = { project: snap() === p0, time: H.time() === t0, playing: H.eng().getState().playing, editor: !!H.area() }
}
const bad = Object.entries(results).filter(([, r]) => !r.project || !r.time || r.playing || !r.editor).map(([k]) => k)
// The editor stays open for the screenshot; the next check cancels it with Esc.
return { bad, editorStayedOpen: !!H.area(), undoSame: H.undoLabel() === u0, projectSame: snap() === p0, pass: bad.length === 0 && H.undoLabel() === u0 && snap() === p0 }
