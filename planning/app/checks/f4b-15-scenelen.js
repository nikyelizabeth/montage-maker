const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const setv = (inp, v) => {
  inp.focus()
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, v)
  inp.dispatchEvent(new Event('input', { bubbles: true }))
  inp.dispatchEvent(new Event('change', { bubbles: true }))
  inp.blur()
}
const lab = [...document.querySelectorAll('label, div, span')].find((x) => x.childElementCount <= 3 && x.textContent.trim().startsWith('Panels') && x.parentElement?.querySelectorAll('input').length === 2)
const ins = lab?.parentElement?.querySelectorAll('input')
if (ins) setv(ins[1], '1')
await wait(1500)
const e = window.__mmPreview
return { found: !!ins, scenes: e.project.arrangement.scenes.map((s) => ({ id: s.id, start: s.start, dur: s.duration, panels: s.panels.length })) }
