const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const setVal = (el, v) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}
setVal(document.querySelector('input[type=search]'), '')
await wait(500);
[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Find duplicates…').click()
await wait(3500)
return { dialog: document.body.innerText.slice(0, 1800) }
