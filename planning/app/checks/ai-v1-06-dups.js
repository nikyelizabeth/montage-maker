const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const setVal = (el, v) => {
  const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v)
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }))
}
setVal(document.querySelector('input[type=search]'), '')
await wait(500)
const res = {}
// Which items have analysis? Ask the main side through the app's API if present.
res.apiLib = Object.keys(window.api.library).slice(0, 60)
const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Find duplicates…')
btn.click()
await wait(3000)
res.dialog = document.body.innerText.slice(0, 1400)
return res
