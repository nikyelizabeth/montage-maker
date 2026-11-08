// B8: drag the boundary between the montage set's first two items (every 2 s: at 0:02) to 0:02.4 with
// Alt (no snapping): overrides.i1.shift = 0.4 s, the items follow, and the whole drag is one undo step.
// Hovering the edge of scene 2's own background (one per scene) explains that it follows the scene.
const H = window.__t16
const g = H.tl()
const fps = H.proj().render.fps
const res = {}
H.react('PointerMove', g.x(2.0), g.y, { buttons: 0 })
res.edgeTip = g.s.title
res.edgeCursor = g.s.style.cursor
const undoBefore = H.undoLabel()
try {
  H.react('PointerDown', g.x(2.0), g.y)
} catch (e) {
  res.downError = String(e)
}
for (const t of [2.1, 2.2, 2.3, 2.4]) {
  H.react('PointerMove', g.x(t), g.y, { altKey: true })
  await H.wait(120)
}
res.during = H.items().slice(0, 2)
await H.wait(300)
// Screenshot material: the moved boundary.
H.react('PointerUp', g.x(2.4), g.y, { altKey: true })
await H.wait(400)
res.shift = H.bg()?.value?.overrides?.i1?.shift
res.items = H.items().slice(0, 2).map((i) => [i.unit, i.f0, i.f1])
res.undo = H.undoLabel()
// One undo step brings the boundary back.
await H.undo()
res.afterUndo = { overrides: H.bg()?.value?.overrides ?? null, undo: H.undoLabel(), before: undoBefore }
const s2 = H.proj().arrangement.scenes[1]
H.react('PointerMove', g.x(s2.start), g.y, { buttons: 0 })
res.sceneEdgeTip = g.s.title
// Redo for the screenshot.
document.querySelector('button[title^="Redo"]')?.click()
await H.wait(400)
res.pass =
  res.edgeCursor === 'ew-resize' && /^Drag to move this change/.test(res.edgeTip) && !res.downError &&
  Math.abs((res.shift ?? 0) - 0.4) < 1e-9 && JSON.stringify(res.items) === JSON.stringify([['i0', 0, 72], ['i1', 72, 90]]) &&
  /Move background change/.test(res.undo ?? '') && res.afterUndo.overrides === null && res.afterUndo.undo === undoBefore &&
  /starts and ends with its scene/.test(res.sceneEdgeTip)
return res
