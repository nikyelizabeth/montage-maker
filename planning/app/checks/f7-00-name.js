// F7: answer the "What should we call you?" prompt of a fresh data folder.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button, a')].find((b) => b.textContent.trim() === 'Finish later')?.click()
await wait(500)
const input = document.querySelector('.name-prompt input')
if (input) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Tester')
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(200)
  ;[...document.querySelectorAll('.name-prompt button')].find((b) => b.textContent.trim() === 'Continue')?.click()
  await wait(800)
}
return { named: !!input, dialogs: document.querySelectorAll('.name-prompt, .setup-wizard').length }
