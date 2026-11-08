// Scene 2 (2×2) at 6 s: click a panel, "Edit layout here" in the card opens the mode (paused, 4 boxes,
// no handles until a panel is picked); dragging panel 1's bottom-right corner up-left shrinks it,
// turns the grid into a custom layout for this scene only (with its base), one "Resize panel" step.
const H = window.__t11
await H.seek(6)
const si = H.proj().arrangement.scenes.findIndex((s) => s.id === 's2')
await H.clickPic(0.25, 0.25)
const btn = H.cardBtn('Edit layout here')
btn?.click()
await H.wait(300)
const open = !!H.layer()
const boxes = H.boxes()
const handles0 = H.handles()
const before = JSON.stringify(H.proj().arrangement.scenes[si].layout)
// Pick panel 1, then drag its bottom-right handle by -20%, -20% of the picture.
await H.clickPic(0.25, 0.25)
const handles1 = H.handles()
const br = document.querySelector('.layout-box.sel .layout-handle.br')
await H.drag([0.5, 0.5], [0.3, 0.3], {}, 8, true, br)
const l = H.proj().arrangement.scenes[si].layout
const others = H.proj().arrangement.scenes.filter((s, i) => i !== si && s.layout.kind === 'custom').length
const res = {
  btn: !!btn, open, playing: H.eng().getState().playing, focused: document.activeElement === H.layer(), boxes, handles0, handles1,
  before, kind: l.kind, base: l.base ?? null, rects: H.rects(si), othersCustom: others, undo: H.undoLabel(), bar: H.bar()
}
res.pass = open && boxes === 4 && handles0 === 0 && handles1 === 8 && l.kind === 'custom' && JSON.stringify(l.base) === before && res.rects[0][2] < 640 && res.rects[0][3] < 360 && others === 0 && /Resize panel/.test(res.undo ?? '') && /custom from 2×2, this scene only/.test(res.bar ?? '')
return res
