// Dismiss first-run setup: type a name, then use the defaults.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const input = document.querySelector('[role=dialog] input[type=text], [role=dialog] input:not([type])')
if (input) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
  set.call(input, 'Tester')
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(300)
}
const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Use the defaults')
b?.click()
await wait(2000)
return { named: !!input, dialog: [...document.querySelectorAll('[role=dialog]')].map((d) => d.textContent.slice(0, 200)) }
