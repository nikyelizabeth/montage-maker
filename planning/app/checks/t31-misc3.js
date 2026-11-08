const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const q = (s) => document.querySelector(s)
const res = {}
const v = q('.preview-view'), vb = v.getBoundingClientRect()
const lh = q('.layer-handles')
const sb = q('.preview-stage').getBoundingClientRect()
const a = [vb.left + vb.width * 0.3, vb.top + vb.height * 0.3], b = [vb.left + vb.width * 0.6, vb.top + vb.height * 0.6]
const frac = (p) => [+((p[0] - sb.left) / sb.width).toFixed(3), +((p[1] - sb.top) / sb.height).toFixed(3)]
res.expect = [frac(a), frac(b)]
const ev = (type, p, bt) => lh.dispatchEvent(new PointerEvent(type, { pointerId: 3, clientX: p[0], clientY: p[1], bubbles: true, cancelable: true, pointerType: 'mouse', button: 0, buttons: bt }))
res.panelsBefore = window.__mmPreview.project.panels.length
ev('pointerdown', a, 1); ev('pointermove', [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 1); ev('pointermove', b, 1); ev('pointerup', b, 0)
await sleep(700)
const pr = window.__mmPreview.project
res.panelsAfter = pr.panels.length
res.adding = !!q('.layer-handles.adding')
res.textsKeys = Object.keys(pr)
res.json = JSON.stringify(pr.panels.map((x) => x.texts ?? x.text ?? null)).slice(0, 500)
res.rd = q('.zoom-readout').textContent
return res
