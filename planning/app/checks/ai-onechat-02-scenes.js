// AI-ONECHAT: answer the name dialog, go Advanced, add two empty inserted scenes (first and last) so "scene 1" can be lengthened.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const input = document.querySelector('[role=dialog] input, .modal input')
if (input) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Tester')
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(200)
  ;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Continue')?.click()
  await wait(800)
}
const proj = () => window.__mmPreview.project
const btn = (t, root = document) => [...root.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
const set = (el, value) => {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, String(value))
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
}
btn('Advanced')?.click()
await wait(800)
const head = document.querySelector('section[data-section="text"] .section-toggle')
if (head && head.getAttribute('aria-expanded') !== 'true') head.click()
await wait(400)
const sec = document.querySelector('section[data-section="text"]')
const out = { added: [] }
for (const where of ['first', 'last']) {
  btn('Add scene…', sec)?.click()
  await wait(300)
  const form = sec.querySelector('.text-card-form')
  if (!form) return { pass: false, why: 'no form', out }
  const sels = () => [...form.querySelectorAll('select')]
  set(sels()[0], 'empty')
  await wait(200)
  set(sels()[1], where === 'first' ? 0 : sels()[1].options[sels()[1].options.length - 1].value)
  await wait(150)
  btn('Add', form)?.click()
  await wait(600)
  out.added.push(where)
}
out.scenes = proj().arrangement.scenes.map((s, i) => `${i + 1} ${s.id} ${s.duration.toFixed(2)}s ${s.card ? 'inserted' : 'media'}`)
return out
