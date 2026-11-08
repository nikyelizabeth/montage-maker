// In the open Preferences: type the loopback dummy endpoint + a dummy key in the form, Save key, switch on. Reports state.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const setv = (el, v) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}
const sec = document.querySelector('[data-testid=online-assistant-settings]')
setv(sec.querySelector('input[aria-label="Provider address"]'), 'http://127.0.0.1:18777/v1')
setv(sec.querySelector('input[aria-label="Model name"]'), 'dummy-model')
setv(sec.querySelector('input[aria-label="Provider key"]'), 'dummy-key-12345678')
await wait(200)
;[...sec.querySelectorAll('button')].find((b) => /Save key|Replace key/.test(b.textContent)).click()
await wait(800)
const keyAfter = sec.querySelector('input[aria-label="Provider key"]')
const cb = sec.querySelector('input[type=checkbox]')
cb.click()
await wait(800)
sec.scrollIntoView({ block: 'center' })
return {
  keyFieldCleared: keyAfter.value === '',
  placeholder: keyAfter.placeholder,
  enabled: cb.checked,
  error: document.querySelector('[data-testid=online-assistant-error]')?.textContent ?? null,
  state: document.querySelector('[data-testid=online-assistant-state]')?.textContent,
  status: await window.api.cloud.status()
}
