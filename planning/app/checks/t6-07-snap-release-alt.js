// Releases the held snap drag (stays centred, one "Move text" step), then drags the text to end
// about 5 px right of centre (inside the 6 px snap distance): without Alt it snaps to centre with a
// guide; with Alt it stays where it was dropped, with no guide.
const H = window.__t6
const out = {}
if (H.held) {
  H.ptr(H.held, 'pointerup', H.heldAt.x, H.heldAt.y, { buttons: 0 })
  H.held = null
  await H.wait(300)
}
const id = H.proj().arrangement.texts.at(-1).id
let t = H.proj().arrangement.texts.at(-1)
out.afterRelease = { centreX: +(t.x + t.w / 2).toFixed(6), guides: document.querySelectorAll('.snap-guide').length, undo: H.undoLabel() }
const cy = t.y + t.h / 2
const d = 5 / H.root().getBoundingClientRect().width
const move = async (alt) => {
  const c = H.proj().arrangement.texts.find((x) => x.id === id)
  const x0 = c.x + c.w / 2
  const a = H.at(x0, cy)
  const el = document.elementFromPoint(a.x, a.y)
  if (!el.classList.contains('text-box')) return { error: 'text not selected: ' + el.className }
  const o = { altKey: alt }
  H.ptr(el, 'pointerdown', a.x, a.y, o)
  // Away by 0.05, then back to centre + 5 px.
  const path = [x0 + 0.01, x0 + 0.03, x0 + 0.05, 0.53, 0.51, 0.5 + d]
  for (const fx of path) { const p = H.at(fx, cy); H.ptr(el, 'pointermove', p.x, p.y, o); await H.wait(20) }
  await H.wait(100)
  const guides = [...document.querySelectorAll('.snap-guide.x')].map((g) => g.style.left)
  const p = H.at(0.5 + d, cy)
  H.ptr(el, 'pointerup', p.x, p.y, { ...o, buttons: 0 })
  await H.wait(300)
  const e = H.proj().arrangement.texts.find((x) => x.id === id)
  return { xGuides: guides, centreX: +(e.x + e.w / 2).toFixed(5) }
}
out.plain = await move(false)
out.alt = await move(true)
out.expectedAlt = +(0.5 + d).toFixed(5)
out.pass = out.afterRelease.centreX === 0.5 && out.afterRelease.guides === 0 && /Move text/.test(out.afterRelease.undo ?? '') &&
  out.plain.centreX === 0.5 && out.plain.xGuides?.includes('50%') && out.alt.xGuides?.length === 0 && Math.abs(out.alt.centreX - (0.5 + d)) < 0.0005
return out
