// B9: drag scene 1's end (0:03) in the scene strip to 0:04 (ripple): scene 1 is 4 s and fixed, scene 2
// starts at 4 s, its panels get more clips; the whole drag is one undo step "Stretch scene"; undo restores.
const H = window.__t16
const g = H.tl()
const res = {}
const before = H.scenes()
H.react('PointerMove', g.x(3), g.y, { buttons: 0 })
res.tip = g.s.title
res.cursor = g.s.style.cursor
const undoBefore = H.undoLabel()
H.react('PointerDown', g.x(3), g.y)
for (const t of [3.2, 3.5, 4.4, 3.8, 4.0]) {
  H.react('PointerMove', g.x(t), g.y)
  await H.wait(120)
}
H.react('PointerUp', g.x(4), g.y)
await H.wait(500)
res.after = H.scenes()
res.duration = H.proj().arrangement.duration
res.undo = H.undoLabel()
await H.undo()
res.afterUndo = { scenes: H.scenes(), undo: H.undoLabel(), same: JSON.stringify(H.scenes()) === JSON.stringify(before) }
await H.redo()
await H.wait(400)
const [a1, a2] = res.after
res.pass =
  res.cursor === 'ew-resize' && /^Drag to make this scene longer/.test(res.tip) &&
  a1.duration === 4 && a1.fixed && a2.start === 4 && Math.abs(res.duration - 6) < 1e-6 && a1.clips.every((n, i) => n > before[0].clips[i]) &&
  /Stretch scene/.test(res.undo ?? '') && res.afterUndo.same && res.afterUndo.undo === undoBefore
return res
