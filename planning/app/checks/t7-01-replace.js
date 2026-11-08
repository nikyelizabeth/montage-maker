// Drag a Media card over panel 1 (top-left), check highlight + label, drop: the clip there gets the item, timing kept, one undo step.
const H = window.__t7
await H.seek(1)
const idOf = (card) => H.proj().media[Number(card.querySelector('.index').textContent) - 1].id
const lane0 = () => H.lanes()[0].panels[0]
const at1 = (l) => l.clips.find((c) => c.start <= 1 && c.start + c.dur > 1)
const before = at1(lane0())
const card = H.cards().find((c) => idOf(c) !== before.src)
const want = idOf(card)
const allBefore = JSON.stringify(H.lanes())
const undoBefore = H.undoLabel()
const dt = H.startDrag(card)
const o = await H.over(dt, 0.2, 0.2)
const shown = { label: H.label(), highlight: H.highlight(), refused: H.labelRefused(), ...o }
await H.drop(dt, 0.2, 0.2)
H.end(card, dt)
const after = lane0().clips.find((c) => c.id === before.id)
const others = JSON.stringify(H.lanes().map((s) => s.panels.slice(1)))
const res = {
  shown,
  labelGone: H.label() === null,
  before, after, want,
  timingKept: after.start === before.start && after.dur === before.dur && after.hold === before.hold,
  srcChanged: after.src === want,
  othersUnchanged: others === JSON.stringify(JSON.parse(allBefore).map((s) => s.panels.slice(1))),
  playing: H.eng().getState().playing,
  undo: H.undoLabel(), undoBefore
}
await H.undo()
res.undone = JSON.stringify(H.lanes()) === allBefore
res.pass = !!shown.highlight && !shown.refused && /Replace clip in panel 1/.test(shown.label) && res.timingKept && res.srcChanged && res.othersUnchanged && res.undone && /dropped/.test(res.undo ?? '')
return res
