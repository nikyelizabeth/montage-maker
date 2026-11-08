// D5: edit from the Storyboard (layout select for the selected inserted scene), see it in the project and the outline; Show in Timeline.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (label, root = document) => [...root.querySelectorAll('button')].find((x) => x.textContent.trim().replace(/\s+/g, ' ').startsWith(label))
const sc = () => window.__mmPreview.project.arrangement.scenes.map((s) => ({ id: s.id, panels: s.panels.length }))
const out = { before: sc() }
const sel = [...document.querySelectorAll('select')].find((s) => s.selectedOptions[0]?.textContent === 'No panels' && s.closest('.sb-bar, [class*=sb]'))
out.selFound = !!sel
if (sel) {
  const opts = [...sel.options].map((o) => o.textContent)
  out.opts = opts
  const target = [...sel.options].find((o) => /^2 panels/.test(o.textContent))
  if (target) {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, target.value)
    sel.dispatchEvent(new Event('change', { bubbles: true }))
    await sleep(700)
  }
}
out.after = sc()
out.outlineSelected = document.querySelector('.sbo-scene.on')?.textContent.slice(0, 120) ?? null
btn('Show in Timeline')?.click()
await sleep(700)
out.undoTitle = document.querySelector('button[title^="Undo"]')?.title ?? null
return out
