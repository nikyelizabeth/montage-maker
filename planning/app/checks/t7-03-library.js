// Library item: start the drag on a Library card, come back to Montage, drop on panel 1: the item joins the project and replaces the clip in one undo step.
// Then a drop carrying an id the renderer can't see (as with an item of a locked area) is refused and changes nothing.
const H = window.__t7
const nav = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
nav('Library').click()
await H.wait(800)
const libCard = document.querySelector('.lib-card, .lib-row')
if (!libCard) return { pass: false, why: 'no Library card' }
const dt = new DataTransfer()
libCard.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }))
nav('Montage').click()
await H.wait(800)
await H.seek(1)
const lane0 = () => H.lanes()[0].panels[0]
const before = lane0().clips.find((c) => c.start <= 1 && c.start + c.dur > 1)
const mediaBefore = H.proj().media.length
const allBefore = JSON.stringify(H.lanes())
await H.over(dt, 0.2, 0.2)
const shown = { label: H.label(), highlight: H.highlight() }
await H.drop(dt, 0.2, 0.2)
const added = H.proj().media.slice(mediaBefore)
const after = lane0().clips.find((c) => c.id === before.id)
const res = {
  shown,
  addedCount: added.length,
  addedHasAsset: !!added[0]?.assetId,
  addedPathKind: added[0] ? (added[0].path.startsWith('mmlib:') ? 'mmlib' : 'file') : null,
  srcIsNew: after.src === added[0]?.id,
  timingKept: after.start === before.start && after.dur === before.dur,
  undo: H.undoLabel()
}
await H.undo()
res.undoneBoth = H.proj().media.length === mediaBefore && JSON.stringify(H.lanes()) === allBefore
// Refused: an id not in the renderer's Library view.
const bad = new DataTransfer()
bad.setData('application/x-mm-assets', JSON.stringify(['not-visible-locked']))
const undoBefore = H.undoLabel()
const lanesBefore = JSON.stringify(H.lanes())
await H.drop(bad, 0.2, 0.2)
res.refused = { unchanged: JSON.stringify(H.lanes()) === lanesBefore && H.proj().media.length === mediaBefore, undo: H.undoLabel() === undoBefore }
// Leave the accepted hover showing for the screenshot.
const dt2 = new DataTransfer()
nav('Library').click()
await H.wait(600)
document.querySelector('.lib-card, .lib-row').dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt2 }))
nav('Montage').click()
await H.wait(800)
await H.over(dt2, 0.2, 0.2)
res.hoverLabel = H.label()
res.pass = !!shown.highlight && /Replace clip in panel 1/.test(shown.label ?? '') && res.addedCount === 1 && res.addedHasAsset && res.srcIsNew && res.timingKept && res.undoneBoth && res.refused.unchanged && res.refused.undo
return res
