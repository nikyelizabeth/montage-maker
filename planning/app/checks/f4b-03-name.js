const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const inp = [...document.querySelectorAll('input')].find((i) => /Sam/.test(i.placeholder))
if (inp) {
  inp.focus()
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'Tester')
  inp.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(200)
  ;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Continue')?.click()
}
await wait(800)
return { hadName: !!inp, dialogs: document.querySelectorAll('[role=dialog], .modal').length }
