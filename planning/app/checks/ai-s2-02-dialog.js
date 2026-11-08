// S2: dismiss the first-run name prompt, then show the Suggestions dialog and the Storage auto-sort switch.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
const name = document.querySelector('input[placeholder="For example Sam"]')
if (name) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
  set.call(name, 'Tester')
  name.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(300)
  ;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Continue')?.click()
  await wait(800)
}
out.namePromptGone = !document.body.innerText.includes('What should we call you?')
const close = [...document.querySelectorAll('[aria-labelledby="sug-title"] button')].find((b) => b.textContent.trim() === 'Close')
close?.click()
await wait(300)
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Suggestions…')?.click()
await wait(600)
out.dialogOpen = !!document.querySelector('[aria-labelledby="sug-title"]')
return out
