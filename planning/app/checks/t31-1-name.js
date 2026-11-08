const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const inp = document.querySelector('input[placeholder="For example Sam"]')
if (inp) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
  set.call(inp, 'Tester'); inp.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(200)
  ;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Continue')?.click()
  await wait(1200)
}
const dialogs = [...document.querySelectorAll('[role=dialog]')].map((d) => d.innerText.slice(0, 80))
return { hadInput: !!inp, dialogs, buttons: [...document.querySelectorAll('[role=dialog] button')].map((b) => b.textContent.trim()) }
