// D5: give the setup dialog a name and finish with the defaults.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const input = document.querySelector('input[placeholder^="For example"]')
if (input) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
  set.call(input, 'Tester')
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await sleep(300)
}
const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith('Use the defaults'))
b?.click()
await sleep(1500)
return { input: !!input, defaults: !!b, dialog: !!document.querySelector('[role=dialog]') }
