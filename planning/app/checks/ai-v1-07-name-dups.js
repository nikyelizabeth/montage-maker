const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const setVal = (el, v) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}
const res = {}
const nameIn = [...document.querySelectorAll('input[type=text]')].find((i) => i.placeholder === 'For example Sam')
if (nameIn) { setVal(nameIn, 'Test'); await wait(300); [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Continue')?.click(); await wait(1000) }
res.nameDialogGone = !document.body.innerText.includes('What should we call you')
const dlg = () => [...document.querySelectorAll('[role=dialog], .modal, .dialog')].map((d) => d.innerText).join('\n---\n')
res.dlg0 = dlg().slice(0, 600)
// start the search in the duplicates dialog
const run = [...document.querySelectorAll('button')].find((b) => /^(Find|Search|Start|Look)/.test(b.textContent.trim()) && b.textContent.trim() !== 'Find duplicates…')
res.runBtn = run?.textContent.trim()
run?.click()
await wait(6000)
res.dlg1 = dlg().slice(0, 1500)
return res
