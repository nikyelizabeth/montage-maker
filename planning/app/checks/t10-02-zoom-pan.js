// (Framing open from t10-01, no crop.) Wheel zooms in about the pointer, keeping the picture's shape
// under Fit; a small drag pans by exactly the pointer's move (in drawn-picture pixels); Shift+arrow
// nudges 10 output pixels; a big drag stops at the picture's edge. All one undo step. Left open.
const H = window.__t10
const now = () => H.clip0(H.eng().now())
if (!H.layer()) return { pass: false, why: 'framing not open' }
const undoBefore = H.undoLabel()
const c = () => now().crop ?? null
for (let i = 0; i < 3; i++) await H.wheel(0.25, 0.5, -100)
const zoomed = c()
const shape = zoomed ? +((zoomed.w * 800) / (zoomed.h * 600)).toFixed(3) : null
// Panel 1 is 640×720 output pixels; the 4:3 picture is drawn 640×480. Move 0.01 of the picture
// width right and down (12.8 and 7.2 output pixels).
await H.drag([0.25, 0.5], [0.26, 0.51])
const panned = c()
const exp = zoomed && { dx: (12.8 / 640) * zoomed.w, dy: (7.2 / 480) * zoomed.h }
H.key(H.layer(), 'ArrowLeft', { shiftKey: true })
await H.wait(150)
const nudged = c()
await H.drag([0.25, 0.5], [0.49, 0.95], {}, 12)
const edge = c()
const res = { zoomed, shape, panned, exp, nudged, edge, bar: H.bar(), undoBefore, undo: H.undoLabel(), open: !!H.layer() }
res.pass =
  !!zoomed && Math.abs(zoomed.w - 1 / 1.331) < 0.002 && Math.abs(shape - 800 / 600) < 0.01 &&
  !!panned && Math.abs(zoomed.x - panned.x - exp.dx) < 0.002 && Math.abs(zoomed.y - panned.y - exp.dy) < 0.002 &&
  !!nudged && Math.abs(nudged.x - panned.x - (10 / 640) * zoomed.w) < 0.001 &&
  !!edge && edge.x === 0 && edge.y === 0 && Math.abs(edge.w - zoomed.w) < 1e-3 &&
  res.undo === 'Undo Frame clip (1 clip) (Ctrl+Z)' && res.open && /1\.33×/.test(res.bar ?? '')
return res
