// "Apply to all scenes using 2×2" gives scenes 4 and 10 (also 2×2) scene 2's edited layout in one step;
// Undo takes it back. Then panel 3 is shrunk to its right half: its panel text ("Credits line one",
// placed in panel 3) is drawn inside the smaller panel (see screenshot). The mode stays open.
const H = window.__t11
const sc = () => H.proj().arrangement.scenes
const idx = (id) => sc().findIndex((s) => s.id === id)
const L = (id) => JSON.stringify(sc()[idx(id)].layout)
const before = { s4: L('s4'), s10: L('s10'), s1: L('s1') }
const btn = H.barBtn('Apply to all 2×2 scenes')
btn?.click()
await H.wait(300)
const applied = { s4: L('s4') === L('s2'), s10: L('s10') === L('s2'), s1same: L('s1') === before.s1, undo: H.undoLabel(), note: H.badge() }
await H.undo()
const undone = { s4: L('s4') === before.s4, s10: L('s10') === before.s10 }
// Panel 3 (index 2): pick it where the bar doesn't cover it (the bar then moves to the top), drag
// its left edge to the middle of its cell.
await H.clickPic(0.08, 0.6)
const barTop = !!document.querySelector('.layout-edit-bar.top')
const l = document.querySelector('.layout-box.sel .layout-handle.l')
await H.drag([0, 0.75], [0.25, 0.75], {}, 8, true, l)
const r3 = H.rects(idx('s2'))[2]
const res = { btn: !!btn, applied, undone, sel: document.querySelector('.layout-box.sel')?.dataset.panel, barTop, r3, undo: H.undoLabel() }
// Scenes 2, 4, 7 and 10 use 2×2.
res.pass = !!btn && applied.s4 && applied.s10 && applied.s1same && /Apply layout to 4 scenes/.test(applied.undo ?? '') && undone.s4 && undone.s10 && barTop && r3[0] >= 300 && /Resize panel/.test(res.undo ?? '')
return res
