const H = window.__t32
const wait = H.wait
const snap = () => {
  const s = H.eng().project.arrangement.scenes[0]
  return { layout: JSON.stringify(s.layout).slice(0, 400), panels: s.panels.map((x) => ({ i: x.index, o: x.opacity ?? null })) }
}
const before = snap()
await H.clickPic(0.75, 0.75)
const del = H.cardBtn('Delete panel')
del?.click()
await wait(600)
const dlg = document.querySelector('[role="dialog"], .modal, .dialog')
const dialog = dlg ? { text: dlg.textContent.slice(0, 600), buttons: [...dlg.querySelectorAll('button')].map((b) => b.textContent.trim()), radios: [...dlg.querySelectorAll('input')].map((i) => [i.type, i.checked, i.parentElement.textContent.trim().slice(0, 60)]) } : null
return { before, clickedDelete: !!del, dialog }
