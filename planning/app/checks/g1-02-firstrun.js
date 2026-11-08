// G1: clear the first-run name dialog of the fresh instance.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
await wait(200)
const input = document.querySelector('input[placeholder^="For example"]')
if (input) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
  set.call(input, 'Test')
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(200)
  ;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Continue')?.click()
  await wait(800)
}
return { dialog: !!document.querySelector('[role="dialog"], .modal'), buttons: [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter(Boolean).slice(0, 14) }
