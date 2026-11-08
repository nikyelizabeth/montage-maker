// F4: answer the name prompt, then use the Preview "Add panel" button and check the panel count and the storyboard.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const input = document.querySelector('input[placeholder="For example Sam"]')
if (input) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Tester')
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(200)
  ;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Continue')?.click()
  await wait(800)
}
const e = window.__mmPreview
e.pause()
const panels = () => e.project.arrangement.scenes[0].panels.length
const before = panels()
const add = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '+ Add panel')
add?.click()
await wait(1200)
const after = panels()
const sb = [...document.querySelectorAll('button')].find((b) => b.getAttribute('title')?.startsWith('Storyboard') || b.textContent.trim() === 'Storyboard')
sb?.click()
await wait(4000)
return {
  named: !input || !document.querySelector('input[placeholder="For example Sam"]'),
  addBtn: !!add,
  panelsBefore: before,
  panelsAfter: after,
  shots: [...document.querySelectorAll('img.scene-shot')].map((i) => ({ w: i.naturalWidth, ok: i.complete })),
  tiles: document.querySelectorAll('.sb-tile').length
}
