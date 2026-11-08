// B7: right-click the timeline's Scenes row over "Scene 1": the menu offers Add scene before / after;
// Add scene after inserts a 3 s empty scene after it. Right-click that scene: "Remove this inserted
// scene" takes it out again.
const H = window.__t16
const scroller = document.querySelector('.tl-scroll')
if (!scroller) return { pass: false, why: 'no timeline' }
const sc = () => H.scenes()
const rect = scroller.getBoundingClientRect()
// The timeline is fitted to its width: times map linearly after the label column (LABEL_W = 46).
const xOf = (t, labelW) => rect.left + labelW + (t / H.proj().arrangement.duration) * (scroller.clientWidth - labelW - 24)
const rightClick = async (t, labelW) => {
  const x = xOf(t, labelW)
  const y = rect.top + 18 + 9
  scroller.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 2 }))
  await H.wait(300)
  return [...document.querySelectorAll('.context-menu button, [role="menu"] button, [role="menuitem"]')]
}
const labelW = 46
const s1 = sc().find((s) => s.id === 's1')
let items = await rightClick(s1.start + s1.dur / 2, labelW)
const labels = items.map((b) => b.textContent.trim())
const n0 = sc().length
items.find((b) => b.textContent.trim() === 'Add scene after')?.click()
await H.wait(500)
const list = sc()
const i1 = list.findIndex((s) => s.id === 's1')
const added = list[i1 + 1]
const res = { labels, count: [n0, list.length], added, undo: H.undoLabel() }
await H.seek(added.start + 1)
items = await rightClick(added.start + added.dur / 2, labelW)
res.labels2 = items.map((b) => b.textContent.trim())
items.find((b) => /^Remove this/.test(b.textContent.trim()))?.click()
await H.wait(500)
res.afterRemove = sc().length
res.pass =
  labels.includes('Add scene before') && labels.includes('Add scene after') && !labels.some((l) => /^Remove/.test(l)) &&
  list.length === n0 + 1 && added.card?.inherit === true && added.dur === 3 && added.panels.length === 0 &&
  res.labels2.includes('Remove this inserted scene') && res.afterRemove === n0
return res
