// B10: drags in the Overlays band. Rows: 0 = L2 (scene 2, panel 1; top layer), 1 = L1 (whole frame).
// L1: trim its end 5 → 2 s, move +1 s (1–3 s), push past the end (clamped at 3–5 s); one undo step per drag.
// L2: trim its end to 4 s, push it right (clamped at the scene end: 4–5 s), drag its start before the
// scene (clamped at the scene start, 3 s). Tips and cursors on hover.
const H = window.__t16
const g = H.tl()
const ovH = 2 * 16 + 2
const rowY = (r) => g.r.top + g.s.clientHeight - ovH + 1 + r * 16 + 8
const drag = async (r, from, to, extra = {}) => {
  H.react('PointerMove', g.x(from), rowY(r), { buttons: 0 })
  H.react('PointerDown', g.x(from), rowY(r), extra)
  const steps = 5
  for (let i = 1; i <= steps; i++) {
    H.react('PointerMove', g.x(from + ((to - from) * i) / steps), rowY(r), extra)
    await H.wait(60)
  }
  H.react('PointerUp', g.x(to), rowY(r), extra)
  await H.wait(300)
}
const L = (id) => H.layers().find((l) => l.id === id)
const res = {}
H.react('PointerMove', g.x(4.98), rowY(1), { buttons: 0 })
res.edgeTip = { cursor: g.s.style.cursor, tip: g.s.title }
H.react('PointerMove', g.x(1), rowY(1), { buttons: 0 })
res.barTip = { cursor: g.s.style.cursor, tip: g.s.title }
// Alt: no snapping, so the times are exact frames of the pointer.
await drag(1, 5, 2, { altKey: true })
res.trimEnd = { l: L('L1'), undo: H.undoLabel() }
await drag(1, 0.5, 1.5, { altKey: true })
res.move = { l: L('L1'), undo: H.undoLabel() }
await drag(1, 1.5, 9, { altKey: true })
res.pushed = L('L1')
await H.undo()
res.undone = L('L1')
await drag(0, 4.995, 4, { altKey: true })
res.l2trim = L('L2')
await drag(0, 3.5, 6, { altKey: true })
res.l2pushed = L('L2')
H.react('PointerMove', g.x(4.5), rowY(0), { buttons: 0 })
res.l2tip = g.s.title
await drag(0, 4, 1, { altKey: true })
res.l2start = L('L2')
const near = (a, b) => Math.abs(a - b) < 0.05
res.pass =
  // At first L1 fills the whole montage: it can't move (pointer), only be trimmed.
  res.edgeTip.cursor === 'ew-resize' && res.barTip.cursor === 'pointer' && /Overlay: Rectangle/.test(res.barTip.tip) && /drag to move it/.test(res.l2tip) &&
  near(res.trimEnd.l.start, 0) && near(res.trimEnd.l.duration, 2) && /Trim overlay/.test(res.trimEnd.undo ?? '') &&
  near(res.move.l.start, 1) && near(res.move.l.duration, 2) && /Move overlay/.test(res.move.undo ?? '') &&
  near(res.pushed.start, 3) && near(res.pushed.duration, 2) &&
  near(res.undone.start, 1) &&
  near(res.l2trim.start, 0) && near(res.l2trim.duration, 1) &&
  near(res.l2pushed.start, 1) && near(res.l2pushed.duration, 1) && /stays inside it/.test(res.l2tip) &&
  near(res.l2start.start, 0) && near(res.l2start.duration, 2)
return res
