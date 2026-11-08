// F8b: answer the "What should we call you?" prompt so it stops covering the app.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const input = document.querySelector('[role="dialog"] input, .modal input')
if (input) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
  set.call(input, 'Test')
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(200)
  ;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Continue')?.click()
  await wait(600)
}
return { hadPrompt: !!input, stillOpen: [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Continue') }
