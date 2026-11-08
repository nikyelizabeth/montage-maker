// Shift+drop two selected Media items on panel 1: inserted in order before the clip there, later clips pushed by the time the label shows; one undo step.
const H = window.__t7
await H.seek(1)
const idOf = (card) => H.proj().media[Number(card.querySelector('.index').textContent) - 1].id
const lane0 = () => H.lanes()[0].panels[0]
const before = lane0()
const at = before.clips.findIndex((c) => c.start <= 1 && c.start + c.dur > 1)
const allBefore = JSON.stringify(H.lanes())
// Select cards 3 and 4 (click, Ctrl+click on their thumbs), then drag card 3.
const [c3, c4] = [H.cards()[2], H.cards()[3]]
c3.querySelector('.thumb').dispatchEvent(new MouseEvent('click', { bubbles: true }))
c4.querySelector('.thumb').dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }))
await H.wait(150)
const ids = [idOf(c3), idOf(c4)]
const dt = H.startDrag(c3)
await H.over(dt, 0.2, 0.2, { shiftKey: true })
const label = H.label()
const adds = Number(/adds ([\d.]+) s/.exec(label ?? '')?.[1])
await H.drop(dt, 0.2, 0.2, { shiftKey: true })
H.end(c3, dt)
const after = lane0()
const inserted = after.clips.slice(at, at + 2).map((c) => c.src)
const pushed = before.clips.slice(at).map((c, i) => +(after.clips[at + 2 + i].start - c.start).toFixed(3))
const undo = H.undoLabel()
await H.undo()
const undone = JSON.stringify(H.lanes()) === allBefore
// Leave a Shift hover showing for the screenshot.
const dt2 = H.startDrag(c3)
await H.over(dt2, 0.2, 0.2, { shiftKey: true })
return {
  label, adds, ids, inserted, pushed, sceneDur: [JSON.parse(allBefore)[0].dur, H.lanes()[0].dur], undo, undone,
  pass: /^Insert 2 items, in order, before this clip: adds/.test(label ?? '') && JSON.stringify(inserted) === JSON.stringify(ids) && pushed.length > 0 && pushed.every((d) => Math.abs(d - adds) < 0.05) && undone && /Insert 2 items \(dropped\)/.test(undo ?? '')
}
