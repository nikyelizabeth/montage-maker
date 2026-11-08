const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const q = (s) => document.querySelector(s)
const res = {}
const rect = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)] }
q('[aria-label="Zoom 100%"]').click(); await sleep(200); q('[aria-label="Zoom in"]').click(); await sleep(200); q('[aria-label="Zoom in"]').click(); await sleep(300)
const v = q('.preview-view')
v.scrollLeft = 400; v.scrollTop = 200; await sleep(200)
res.zoomed = { rd: q('.zoom-readout').textContent, sl: v.scrollLeft, st: v.scrollTop }
// Add text here
const before = document.querySelectorAll('h3,h4').length
const tplus = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'T+')
res.tplus = !!tplus
tplus && tplus.click(); await sleep(400)
res.addingUi = [...document.querySelectorAll('.preview-note,.preview-badge,[role=status]')].map((e) => e.textContent.trim().slice(0, 80))
const stage = q('.preview-stage'); const sb = stage.getBoundingClientRect(); const vb = v.getBoundingClientRect()
// click at a spot visible in the viewport; expected fraction computed from stage rect
const px = vb.left + vb.width * 0.6, py = vb.top + vb.height * 0.5
const fx = (px - sb.left) / sb.width, fy = (py - sb.top) / sb.height
res.expectFrac = [+fx.toFixed(3), +fy.toFixed(3)]
const target = document.elementFromPoint(px, py)
res.target = target && (target.className || target.tagName)
const ev = (type, x, y) => target.dispatchEvent(new PointerEvent(type, { pointerId: 2, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1 }))
ev('pointerdown', px, py); ev('pointerup', px, py); await sleep(600)
res.afterAdd = { panels: [...document.querySelectorAll('h3,h4,summary')].map((h) => h.textContent.trim()).filter((t) => /Panel|Text/.test(t)).slice(0, 10), project: window.__mmPreview?.project?.layers?.length ?? null }
res.layers = (window.__mmPreview?.project?.layers ?? []).map((l) => ({ k: l.kind ?? l.type, x: l.x, y: l.y, rect: l.rect }))
res.layersKeys = Object.keys(window.__mmPreview?.project ?? {}).slice(0, 30)
return res
