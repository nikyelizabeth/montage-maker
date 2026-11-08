// Answers the "What should we call you?" prompt, then shows the Online assistant section.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const input = document.querySelector('input[placeholder="For example Sam"]')
if (input) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
  set.call(input, 'Test')
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(200)
  ;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Continue')?.click()
  await wait(600)
}
const sec = document.querySelector('[data-testid=online-assistant-settings]')
sec?.scrollIntoView({ block: 'center' })
await wait(200)
return { prompted: !!input, prefsOpen: !!document.querySelector('#prefs-title'), found: !!sec, text: document.querySelector('.modal h2')?.textContent }
