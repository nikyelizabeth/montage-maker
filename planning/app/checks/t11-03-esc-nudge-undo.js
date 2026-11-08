// Release t11-02's drag (one "Move panel" step). A new drag cancelled with Esc puts the panel back and
// leaves no step (the mode stays open). Three arrow presses (one Shift) nudge it 2+2+10 px right as one
// "Nudge panel" step. Undo takes the nudges back, then the move.
const H = window.__t11
const si = H.proj().arrangement.scenes.findIndex((s) => s.id === 's2')
H.release?.()
await H.wait(250)
const afterMove = H.rects(si)[0]
const undo0 = H.undoLabel()
const box = document.querySelector('.layout-box[data-panel="0"]')
await H.drag([0.2, 0.2], [0.05, 0.05], {}, 6, false, box)
const during = H.rects(si)[0]
H.key(H.layer(), 'Escape')
await H.wait(250)
const afterEsc = H.rects(si)[0]
const stillOpen = !!H.layer()
const undo1 = H.undoLabel()
// The pointer goes up later: no change.
H.ptr(box, 'pointerup', 0, 0, { buttons: 0 })
await H.wait(150)
H.key(H.layer(), 'ArrowRight')
H.key(H.layer(), 'ArrowRight')
H.key(H.layer(), 'ArrowRight', { shiftKey: true })
await H.wait(300)
const afterNudge = H.rects(si)[0]
const undo2 = H.undoLabel()
await H.undo()
const afterUndo1 = H.rects(si)[0]
const undo3 = H.undoLabel()
await H.undo()
const afterUndo2 = H.rects(si)[0]
const res = { afterMove, undo0, during, afterEsc, stillOpen, undo1, afterNudge, undo2, afterUndo1, undo3, afterUndo2 }
res.pass =
  /Move panel/.test(undo0 ?? '') && during.join() !== afterMove.join() && afterEsc.join() === afterMove.join() && stillOpen && undo1 === undo0 &&
  afterNudge[0] === afterMove[0] + 14 && /Nudge panel/.test(undo2 ?? '') && afterUndo1.join() === afterMove.join() && /Move panel/.test(undo3 ?? '') &&
  afterUndo2.join() === '0,0,384,216'
return res
