// Arrow nudge on the selected text: 1 output px, Shift 10 px, a burst is one undo step.
const H = window.__t6
const [W, Ht] = H.proj().render.resolution.split('x').map(Number)
const raw = () => { const t = H.proj().arrangement.texts.at(-1); return { x: t.x, y: t.y } }
const t0 = raw()
const u0 = H.undoLabel()
H.root().focus()
for (const k of ['ArrowRight', 'ArrowRight', 'ArrowRight']) { H.key(H.root(), k); await H.wait(40) }
const a = raw()
H.key(H.root(), 'ArrowDown', { shiftKey: true }); await H.wait(40)
H.key(H.root(), 'ArrowLeft', { shiftKey: true }); await H.wait(300)
const b = raw()
const out = {
  dx1px: +((a.x - t0.x) * W).toFixed(3), dy1px: +((a.y - t0.y) * Ht).toFixed(3),
  dxShiftpx: +((b.x - a.x) * W).toFixed(3), dyShiftpx: +((b.y - a.y) * Ht).toFixed(3),
  undo: H.undoLabel(), playhead: H.time()
}
await H.undo()
const c = raw()
out.oneStep = Math.abs(c.x - t0.x) < 1e-9 && Math.abs(c.y - t0.y) < 1e-9 && H.undoLabel() === u0
out.pass = out.dx1px === 3 && out.dy1px === 0 && out.dxShiftpx === -10 && out.dyShiftpx === 10 && /Nudge text/.test(out.undo ?? '') && out.oneStep
return out
