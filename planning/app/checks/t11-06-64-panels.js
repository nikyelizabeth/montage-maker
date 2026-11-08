// 64 panels: Layout → Fixed layout, custom grid 8×8, Use; the timeline's Rebuild makes one scene of 64
// panels. "Edit in preview" shows 64 boxes, no numbers or handles until one is picked (then its number
// and 8 handles); shrinking and moving a middle panel keeps 64 rectangles without overlap.
const H = window.__t11
H.barBtn('Done')?.click()
await H.wait(200)
const sec = document.querySelector('[data-section="layout"]')
const b = (t, root = document) => [...root.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith(t))
b('Fixed layout', sec)?.click()
await H.wait(300)
const set = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }
set(sec.querySelector('input[aria-label="Columns"]'), '8')
set(sec.querySelector('input[aria-label="Rows"]'), '8')
await H.wait(200)
b('Use', sec)?.click()
await H.wait(500)
;[...document.querySelectorAll('button')].find((x) => /Rebuild…/.test(x.textContent))?.click()
await H.wait(300)
document.querySelector('.tl-confirm button.danger')?.click()
await H.wait(2500)
await H.seek(1)
const scene = H.proj().arrangement.scenes[0]
b('Edit in preview', sec)?.click()
await H.wait(500)
const boxes = H.boxes()
const nums0 = document.querySelectorAll('.layout-box-no').length
const handles0 = H.handles()
// Panel in row 4, column 4 (index 27): its cell centre is at (3.5/8, 3.5/8).
await H.clickPic(3.5 / 8, 3.5 / 8)
const sel = document.querySelector('.layout-box.sel')?.dataset.panel
const nums1 = document.querySelectorAll('.layout-box-no').length
const handles1 = H.handles()
const br = document.querySelector('.layout-box.sel .layout-handle.br')
await H.drag([4 / 8, 4 / 8], [3.8 / 8, 3.8 / 8], {}, 6, true, br)
const box = document.querySelector('.layout-box.sel')
await H.drag([3.5 / 8, 3.5 / 8], [3.6 / 8, 3.6 / 8], { altKey: true }, 6, true, box)
const rects = H.rects(0)
const over = (a, c) => a[0] < c[0] + c[2] && c[0] < a[0] + a[2] && a[1] < c[1] + c[3] && c[1] < a[1] + a[3]
let overlaps = 0
for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) if (over(rects[i], rects[j])) overlaps++
const res = { panels: scene.panels.length, layout0: JSON.stringify(scene.layout), boxes, nums0, handles0, sel, nums1, handles1, r27: rects[27], count: rects.length, overlaps, undo: H.undoLabel() }
res.pass = res.panels === 64 && boxes === 64 && nums0 === 0 && handles0 === 0 && sel === '27' && nums1 === 1 && handles1 === 8 && rects.length === 64 && overlaps === 0 && rects[27][2] < 160 && /Move panel/.test(res.undo ?? '')
return res
