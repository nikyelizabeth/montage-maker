// Refused drop: the item already in the clip. The panel shows the muted "refused" outline, the label says why, and dropping changes nothing.
const H = window.__t7
await H.seek(1)
const idOf = (card) => H.proj().media[Number(card.querySelector('.index').textContent) - 1].id
const cur = H.lanes()[0].panels[0].clips.find((c) => c.start <= 1 && c.start + c.dur > 1)
const card = H.cards().find((c) => idOf(c) === cur.src)
if (!card) return { pass: false, why: 'card of the current item not visible' }
const lanesBefore = JSON.stringify(H.lanes())
const undoBefore = H.undoLabel()
const dt = H.startDrag(card)
await H.over(dt, 0.2, 0.2)
const shown = { label: H.label(), refused: H.labelRefused(), highlight: H.highlight() }
await H.drop(dt, 0.2, 0.2)
const unchanged = JSON.stringify(H.lanes()) === lanesBefore && H.undoLabel() === undoBefore
// Leave the refused hover showing for the screenshot.
const dt2 = H.startDrag(card)
await H.over(dt2, 0.2, 0.2)
return { shown, unchanged, pass: shown.refused && shown.highlight?.refused && /Already in this clip/.test(shown.label ?? '') && unchanged }
