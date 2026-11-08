// B7: Advanced → Titles & text → Add scene…: kind Empty scene, before scene 1, 2 panels (2 × 1), Add.
// The new scene has two empty panels, inherits the montage background, and is listed with its panels.
const H = window.__t16
H.btn('Advanced')?.click()
await H.wait(600)
const sec = await H.open('text')
if (!sec) return { pass: false, why: 'no Titles & text section' }
H.btn('Add scene…', sec)?.click()
await H.wait(300)
const form = sec.querySelector('.text-card-form')
if (!form) return { pass: false, why: 'no form' }
const selects = () => [...form.querySelectorAll('select')]
H.set(selects()[0], 'empty')
await H.wait(200)
const kinds = [...selects()[0].options].map((o) => o.textContent)
const s1 = H.scenes().findIndex((s) => s.id === 's1')
H.set(selects()[1], s1)
await H.wait(150)
const panels = form.querySelector('select[aria-label="Panels of the new scene"]')
H.set(panels, 1)
await H.wait(150)
const n0 = H.scenes().length
H.btn('Add', form)?.click()
await H.wait(500)
const after = H.scenes()
const made = after[s1]
const row = [...sec.querySelectorAll('.card-list li')].find((li) => li.textContent.startsWith('Inserted scene'))
const res = {
  kinds,
  made,
  count: [n0, after.length],
  undo: H.undoLabel(),
  rowPanels: row?.querySelector('select[aria-label="Panels of this scene"]')?.selectedOptions[0]?.textContent ?? null,
  arrange: !!row && !!H.btn('Arrange', row)
}
await H.seek(made.start + made.dur / 2)
res.pass =
  kinds.join() === 'Title card,Intro,Outro,Break,Empty scene' &&
  after.length === n0 + 1 && made.card?.inherit === true && !made.card?.template && made.panels.join() === '0,0' && made.dur === 3 &&
  res.rowPanels === '2 panels (2 × 1)' && res.arrange && /Add scene/.test(res.undo ?? '')
return res
