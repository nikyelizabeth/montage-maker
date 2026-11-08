// T22: in the open dialog, tick anim.gif and photo3.jpg, choose "Rebuild this panel now", add.
// Panel 2 then plays only those; panel 1 keeps its clips; one undo step; Panel settings lists them.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const proj = () => window.__mmPreview.project
const lane = (p, i) => p.arrangement.scenes[0].panels[i].clips.map((c) => c.sourceId)
const B = window.__t22.before
const dlg = document.querySelector('.panel-add')
if (!dlg) return { pass: false, why: 'dialog not open' }
for (const name of ['anim.gif', 'photo3.jpg']) {
  const li = [...dlg.querySelectorAll('.panel-card-list li')].find((x) => x.textContent.includes(name))
  li?.querySelector('input[type="checkbox"]').click()
  await wait(100)
}
const rebuild = [...dlg.querySelectorAll('.mode')].find((m) => m.textContent.includes('Rebuild this panel now'))
rebuild.querySelector('input').click()
await wait(100)
const add = [...dlg.querySelectorAll('.modal-actions button')].find((b) => b.textContent.startsWith('Add'))
const addText = add.textContent.trim()
add.click()
await wait(800)
const p = proj()
const res = {
  addText,
  dialogClosed: !document.querySelector('.panel-add'),
  source2: p.panels[1].source,
  own2: p.media.filter((m) => m.panels.includes(1)).map((m) => m.name),
  p1: lane(p, 0),
  p2: lane(p, 1),
  len2: p.arrangement.scenes[0].panels[1].length,
  dur: p.arrangement.duration,
  undo: document.querySelector('button[title^="Undo"]')?.title
}
// Panel settings for panel 2 lists its own files.
const sec = document.querySelector('[data-section="layout"]')
if (sec?.classList.contains('closed')) sec.querySelector('.section-toggle')?.click()
await wait(300)
const cell = [...(sec?.querySelectorAll('.panel-cell') ?? [])][1]
cell?.click()
await wait(300)
const list = sec?.querySelector('[data-panel-media]')
res.list = list ? [...list.querySelectorAll('li')].map((li) => li.textContent.replace(/[↑↓✕]/g, '').trim()) : null
list?.scrollIntoView({ block: 'center' })
await wait(300)
res.pass =
  res.dialogClosed && res.source2 === 'assigned' && res.p2.length > 0 && res.p2.every((s) => s === 'g1' || s === 'a2') &&
  JSON.stringify(res.p1) === JSON.stringify(B.p1) && Math.abs(res.len2 - B.len2) < 1e-6 && Math.abs(res.dur - B.dur) < 1e-6 &&
  /Add files to panel 2/.test(res.undo ?? '') && res.list?.length === 2
return res
