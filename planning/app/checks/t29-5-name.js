// Answer the "What should we call you?" dialog and report what is open afterwards.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const inp = document.querySelector('[role=dialog] input')
if (inp) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'Tester')
  inp.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(200)
  ;[...document.querySelectorAll('[role=dialog] button')].find((x) => x.textContent.trim() === 'Continue')?.click()
  await wait(1500)
}
return { dialogs: [...document.querySelectorAll('[role=dialog]')].map((d) => d.textContent.slice(0, 100)), title: document.title, media: window.__mmPreview?.project.media.length, panels: window.__mmPreview?.project.arrangement.scenes.map((s) => s.panels.length) }
