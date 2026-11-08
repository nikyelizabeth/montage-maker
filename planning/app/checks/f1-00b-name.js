// F1: answer the first-run "What should we call you?" dialog.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const input = document.querySelector('[role="dialog"] input, .modal input, input[placeholder^="For example"]')
if (input) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
  set.call(input, 'Tester')
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(200)
}
const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Continue')
btn?.click()
await wait(800)
return { hadInput: !!input, clicked: !!btn, body: document.body.innerText.slice(0, 120) }
