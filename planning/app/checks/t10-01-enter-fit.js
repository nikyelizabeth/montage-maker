// Double-click panel 1 (no text there): framing opens for its clip, playback paused, the bar names
// the clip; under Fit at zoom 1 a drag pans nothing and the hint explains. Left open for the screenshot.
const H = window.__t10
await H.seek(3)
H.eng().play?.()
await H.wait(200)
const wasPlaying = H.eng().getState().playing
const undoBefore = H.undoLabel()
const before = JSON.stringify(H.clip0(H.eng().now()).crop ?? null)
await H.dbl(0.025, 0.45)
const open = !!H.layer()
const focused = document.activeElement === H.layer()
// Only drag when framing is open (a drag on the picture otherwise moves a text).
if (open) await H.drag([0.2, 0.6], [0.3, 0.6])
const res = {
  wasPlaying, playing: H.eng().getState().playing, open, focused, bar: H.bar(), hint: H.badge(),
  cropBefore: before, cropAfter: JSON.stringify(H.clip0(H.eng().now()).crop ?? null), undoBefore, undo: H.undoLabel()
}
res.pass = open && !res.playing && /Framing/.test(res.bar ?? '') && /\(this clip\)/.test(res.bar ?? '') && res.hint.some((t) => /nothing to pan/.test(t)) && res.cropAfter === before && res.undo === undoBefore
return res
