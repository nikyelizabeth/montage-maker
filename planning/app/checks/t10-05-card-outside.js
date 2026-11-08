// Click panel 1 for its card, "Frame this clip", + twice zooms about the centre, a click outside the
// panel keeps the framing (one undo step); Undo takes it back.
const H = window.__t10
await H.seek(3)
await H.clickPic(0.025, 0.45)
const btn = H.cardBtn('Frame this clip')
const btnInfo = btn ? { disabled: btn.disabled, title: btn.title } : null
btn?.click()
await H.wait(300)
const open = !!H.layer()
const crop = () => H.clip0(H.eng().now()).crop ?? null
const start = crop() ?? { x: 0, y: 0, w: 1, h: 1 }
if (open) {
  H.key(H.layer(), '+')
  H.key(H.layer(), '=')
  await H.wait(200)
}
const zoomed = crop()
// Outside panel 1 (the right half is panel 2): on the framing layer, outside the cell.
if (open) await H.clickPic(0.75, 0.5)
const res = { btnInfo, open, start, zoomed, closed: !H.layer(), kept: crop(), card: !!H.card(), undo: H.undoLabel() }
await H.undo()
res.undone = crop()
res.pass = !!btnInfo && !btnInfo.disabled && open && !!zoomed && Math.abs(zoomed.w - start.w / 1.21) < 0.002 && Math.abs(zoomed.x + zoomed.w / 2 - (start.x + start.w / 2)) < 0.002 && res.closed && JSON.stringify(res.kept) === JSON.stringify(zoomed) && res.undo === 'Undo Frame clip (1 clip) (Ctrl+Z)' && JSON.stringify(res.undone ?? null) === JSON.stringify(start.w === 1 ? null : start)
return res
