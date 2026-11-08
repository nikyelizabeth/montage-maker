// F1b: add + draw a panel in the Preview; no "Library or settings changed" banner; both buttons inside the visible card.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = window.__mmPreview
eng.pause(); eng.seek(1); await wait(600)
const vis = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); const sc = el.closest('.preview')?.parentElement; let p = el.parentElement; let clip = window.innerHeight; while (p) { if (/(auto|scroll)/.test(getComputedStyle(p).overflowY)) { clip = Math.min(clip, p.getBoundingClientRect().bottom) } p = p.parentElement } return { top: Math.round(r.top), bottom: Math.round(r.bottom), clipBottom: Math.round(clip), fullyVisible: r.top >= 0 && r.bottom <= clip } }
const addBtn = document.querySelector('.preview-tools .add-panel button')
const drawBtn = [...document.querySelectorAll('.preview-tools button')].find((b) => b.textContent.trim() === 'Draw panel')
const buttons = { add: vis(addBtn), draw: vis(drawBtn) }
addBtn?.click()
await wait(900)
const afterAdd = { layout: eng.project.render.layout, panels: eng.project.arrangement.scenes[0].panels.length }
drawBtn?.click()
await wait(300)
const root = document.querySelector('.layer-handles')
const r = root.getBoundingClientRect()
const at = (fx, fy) => ({ x: r.left + fx * r.width, y: r.top + fy * r.height })
const ptr = (el, type, p, o = {}) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: p.x, clientY: p.y, ...o }))
const a = at(0.3, 0.3); const b = at(0.8, 0.75)
ptr(root, 'pointerdown', a)
for (let i = 1; i <= 8; i++) { ptr(root, 'pointermove', { x: a.x + ((b.x - a.x) * i) / 8, y: a.y + ((b.y - a.y) * i) / 8 }); await wait(16) }
ptr(root, 'pointerup', b, { buttons: 0 })
await wait(900)
const text = document.body.innerText
return { buttons, afterAdd, panels: eng.project.arrangement.scenes[0].panels.length, layout: eng.project.render.layout, banner: /Library or settings changed/.test(text), edited: !!document.body.innerText.match(/Edited by hand/) }
