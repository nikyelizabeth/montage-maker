// Add a rectangle overlay (whole frame) at 3 s, then on the preview: a drag ending near the centre
// snaps (guide x@50%), Alt drags freely, a far drag stays inside the frame, arrows nudge (one step
// per burst), Esc during a drag puts it back without leaving an undo step. Left selected.
const H = window.__t10
// Undo overlays left by an earlier run.
for (let i = 0; i < 30 && /layer|rectangle/i.test(H.undoLabel() ?? ''); i++) await H.undo()
if ((H.proj().arrangement.layers ?? []).length) return { pass: false, why: 'leftover layers' }
await H.seek(3)
const sec = [...document.querySelectorAll('.section')].find((s) => s.querySelector('.section-title')?.textContent?.trim() === 'Overlays')
if (sec?.classList.contains('closed')) sec.querySelector('.section-toggle').click()
await H.wait(300)
const sel = document.querySelector('select[aria-label="Add a shape"]')
if (!sel) return { pass: false, why: 'no Add a shape select' }
Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, 'rect')
sel.dispatchEvent(new Event('change', { bubbles: true }))
await H.wait(400)
const L = () => H.proj().arrangement.layers.at(-1)
const box = () => { const l = L(); return { x: +l.x.toFixed(5), y: +l.y.toFixed(5), w: +l.w.toFixed(5), h: +l.h.toFixed(5) } }
const res = { added: box(), name: L().name, undoAdd: H.undoLabel(), handle: !!document.querySelector('.layer-box:not(.text-box)') }
const guides = () => [...document.querySelectorAll('.snap-guide')].map((g) => `${g.className.replace('snap-guide ', '')}@${g.style.left || g.style.top}`)
// Away from the centre, then back to 2 screen px off it, held.
await H.drag([0.5, 0.45], [0.6, 0.45])
const away = box()
const el = await H.drag([0.6, 0.45], [0.503, 0.45], {}, 10, false)
res.snapGuides = guides()
res.snapCentre = +(L().x + L().w / 2).toFixed(6)
const q = H.at(0.503, 0.45)
H.ptr(el, 'pointerup', q.x, q.y, { buttons: 0 })
await H.wait(150)
const pa = H.at(0.5, 0.45)
res.afterHeld = { sel: !!document.querySelector('.layer-box'), under: document.elementFromPoint(pa.x, pa.y)?.className, card: H.card()?.querySelector('strong')?.textContent ?? null }
// Alt: no snapping.
{
  // Out to 0.54 and back to 0.503 in one Alt drag (a move under 3 px would be an Alt+click).
  const a = H.at(0.5, 0.45), b = H.at(0.54, 0.45), c = H.at(0.503, 0.45)
  const t = document.elementFromPoint(a.x, a.y)
  H.ptr(t, 'pointerdown', a.x, a.y, { altKey: true })
  for (const p of [b, c]) { H.ptr(t, 'pointermove', p.x, p.y, { altKey: true }); await H.wait(30) }
  H.ptr(t, 'pointerup', c.x, c.y, { altKey: true, buttons: 0 })
  await H.wait(150)
}
res.altCentre = +(L().x + L().w / 2).toFixed(4)
// Far right and down: stops at the frame's edges.
await H.drag([0.5, 0.45], [0.995, 0.995], {}, 12)
res.far = box()
// Nudge: Shift+Left then Left, one step.
H.root().focus()
H.key(H.root(), 'ArrowLeft', { shiftKey: true })
H.key(H.root(), 'ArrowLeft')
await H.wait(200)
res.nudged = box()
res.undoNudge = H.undoLabel()
// Esc during a drag.
const beforeEsc = box()
const undoBeforeEsc = H.undoLabel()
const cxy = [res.nudged.x + 0.15, res.nudged.y + 0.15]
const e2 = await H.drag(cxy, [cxy[0] - 0.2, cxy[1] - 0.2], {}, 6, false)
res.mid = box()
H.key(H.root(), 'Escape')
await H.wait(200)
H.ptr(e2, 'pointerup', H.at(cxy[0] - 0.2, cxy[1] - 0.2).x, H.at(cxy[0] - 0.2, cxy[1] - 0.2).y, { buttons: 0 })
await H.wait(150)
res.afterEsc = box()
res.undoAfterEsc = H.undoLabel()
res.away = away
const W = 1280
res.pass =
  res.handle && res.undoAdd === 'Undo Add rectangle (Ctrl+Z)' &&
  res.snapCentre === 0.5 && res.snapGuides.includes('x@50%') &&
  Math.abs(res.altCentre - 0.503) < 0.0015 &&
  res.far.x === 0.7 && res.far.y === 0.7 &&
  Math.abs(res.nudged.x - (0.7 - 11 / W)) < 1e-4 && res.undoNudge === 'Undo Nudge layer (Ctrl+Z)' &&
  JSON.stringify(res.mid) !== JSON.stringify(beforeEsc) && JSON.stringify(res.afterEsc) === JSON.stringify(beforeEsc) && res.undoAfterEsc === undoBeforeEsc
return res
