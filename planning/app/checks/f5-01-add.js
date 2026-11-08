// F5b: a video background, then a red colour layer at 40 % on top (the same operations the timeline menu runs).
const H = window.__f5
const r1 = await H.ops('background.addLayer', { scope: 'project', source: 'bgv' })
const r2 = await H.ops('background.addLayer', { scope: 'project', color: '#ff0000', opacity: 0.4 })
await H.wait(1500)
const rows = [...document.querySelectorAll('.tl-scroll')].length
const eng = window.__mmPreview
return { ok: [r1.ok, r2.ok], stack: H.stack(), undo: H.undoLabel(), rows, playing: !!eng?.playing }
