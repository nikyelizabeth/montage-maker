// B7: Titles & text → Inserted scenes → Arrange on the 2-panel inserted scene opens §22c layout editing
// on it in the preview (two boxes, labelled for this inserted scene); Esc leaves.
const H = window.__t16
const sec = await H.open('text')
const row = [...sec.querySelectorAll('.card-list li')].find((li) => li.querySelector('select[aria-label="Panels of this scene"]')?.value === '1')
if (!row) return { pass: false, why: 'no 2-panel inserted scene row' }
H.btn('Arrange', row)?.click()
await H.wait(900)
const layer = document.querySelector('.layout-edit-layer')
const res = { open: !!layer, boxes: layer ? layer.querySelectorAll('.layout-box').length : 0, label: layer?.getAttribute('aria-label')?.slice(0, 60) ?? null, t: +H.eng().now().toFixed(2) }
await H.wait(200)
res.pass = res.open && res.boxes === 2 && /this inserted scene/.test(res.label ?? '')
return res
