// Dragging the selected whole-frame text near the centre snaps it there and shows the guide.
// The pointer stays down for the screenshot; t6-07 releases it.
const H = window.__t6
const t = H.proj().arrangement.texts.at(-1)
const cx = t.x + t.w / 2, cy = t.y + t.h / 2
// End 0.003 of the picture (about 2 screen px) right of the exact centre.
H.held = await H.drag([cx, cy], [0.5 + 0.003, cy], {}, 10, false)
H.heldAt = H.at(0.503, cy)
const live = H.proj().arrangement.texts.at(-1)
const guides = [...document.querySelectorAll('.snap-guide')].map((g) => `${g.className.replace('snap-guide ', '')}@${g.style.left || g.style.top}`)
const centre = live.x + live.w / 2
return { startCentreX: +cx.toFixed(4), centreX: +centre.toFixed(6), guides, pass: Math.abs(centre - 0.5) < 1e-9 && guides.includes('x@50%') }
