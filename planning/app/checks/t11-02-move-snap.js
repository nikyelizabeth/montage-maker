// Move panel 1 (shrunk by t11-01) right and down: snapping lines it up (guides show while held);
// it stops against panel 2 and never overlaps. The screenshot is taken with the drag still held.
const H = window.__t11
const si = H.proj().arrangement.scenes.findIndex((s) => s.id === 's2')
const r0 = H.rects(si)[0]
const box = document.querySelector('.layout-box[data-panel="0"]')
// Press inside panel 1, move by (+0.1, +0.05) of the picture, hold.
const el = await H.drag([0.15, 0.15], [0.25, 0.2], {}, 8, false, box)
const held = { guides: document.querySelectorAll('.layout-edit-layer .snap-guide').length, rect: H.rects(si)[0], undo: H.undoLabel() }
window.__t11.release = () => { const r = el.getBoundingClientRect(); H.ptr(el, 'pointerup', r.left + 5, r.top + 5, { buttons: 0 }) }
const rects = H.rects(si)
const over = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3]
const res = { r0, held, overlaps: rects.slice(1).some((b) => over(rects[0], b)) }
// Snapped to something: x or y on a twelfth of the frame (1280/12, 720/12, evened), the centre or another panel's edge.
const lines = (n, W) => [...Array(13).keys()].map((k) => Math.round((k * W) / 12 / 2) * 2).concat([W / 2])
const r = held.rect
res.snappedX = [r[0], r[0] + r[2], r[0] + r[2] / 2].some((v) => lines(12, 1280).includes(v))
res.snappedY = [r[1], r[1] + r[3], r[1] + r[3] / 2].some((v) => lines(12, 720).includes(v))
res.pass = held.guides > 0 && (res.snappedX || res.snappedY) && !res.overlaps && r[0] > r0[0] && r[1] > r0[1] && /Move panel/.test(held.undo ?? '')
return res
