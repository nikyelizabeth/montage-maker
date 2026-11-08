// Leaving: Esc (no drag held) closes the mode and keeps the edit; no boxes, handles or guides are
// left in the page. The handles are page elements over the canvas: the drawn picture is the same
// pixels with the mode open and closed (what the canvas draws is what the export composes).
const H = window.__t11
const c = document.querySelector('.preview-canvas')
const grab = () => c.getContext('2d')?.getImageData(0, 0, c.width, c.height).data ?? null
const diff = (a, b) => { if (!a || !b || a.length !== b.length) return null; let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n }
const open = !!H.layer()
const layout = JSON.stringify(H.proj().arrangement.scenes[0].layout)
await H.wait(300)
const withMode = grab()
H.key(H.layer(), 'Escape')
await H.wait(400)
const withoutMode = grab()
const left = { layer: !!H.layer(), boxes: H.boxes(), handles: H.handles(), guides: document.querySelectorAll('.layout-edit-layer .snap-guide').length }
const kept = JSON.stringify(H.proj().arrangement.scenes[0].layout) === layout
const res = { open, left, kept, custom: H.proj().arrangement.scenes[0].layout.kind, canvasDiff: diff(withMode, withoutMode), canvas: [c.width, c.height] }
res.pass = open && !left.layer && left.boxes === 0 && left.handles === 0 && kept && res.custom === 'custom' && res.canvasDiff === 0
return res
