// Fill the "What should we call you?" dialog with a test name and continue.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const input = [...document.querySelectorAll('[role=dialog] input')][0]
if (input) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
  set.call(input, 'Tester')
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(200)
  ;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Continue')?.click()
  await wait(1500)
}
const s = await window.api.getSettings()
return { had: !!input, settings: !!s, dialogs: [...document.querySelectorAll('[role=dialog]')].map((d) => d.textContent.slice(0, 80)) }
