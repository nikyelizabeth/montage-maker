const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const vis = (sel) => [...document.querySelectorAll(sel)].filter((b) => b.offsetParent !== null)
const inp = vis('input').find((i) => /Sam/.test(i.placeholder))
if (inp) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
  set.call(inp, 'Tester'); inp.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(300)
}
vis('button').find((b) => b.textContent.trim() === 'Use the defaults')?.click()
await wait(1500)
const step = vis('button').map((b) => b.textContent.trim()).filter((t) => /Finish|Apply|Done|Close/.test(t))
for (const t of ['Finish', 'Apply', 'Done']) { vis('button').find((b) => b.textContent.trim().startsWith(t))?.click(); await wait(700) }
vis('button').find((b) => b.getAttribute('aria-label') === 'Close' || b.textContent.trim() === '✕')?.click()
await wait(500)
vis('button').find((b) => b.textContent.trim() === '4 Preview')?.click()
await wait(800)
window.__mmPreview.pause()
return { step, wizard: !!document.querySelector('.modal-backdrop'), title: document.title, bodyStart: document.body.innerText.slice(0, 200) }
