const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (re) => [...document.querySelectorAll('button')].find((b) => re.test(b.textContent.trim()))
btn(/^Close$/)?.click()
await wait(400)
const nameIn = [...document.querySelectorAll('input[type=text]')].find((i) => i.placeholder === 'For example Sam')
const res = { nameDialogStill: !!nameIn }
if (nameIn) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(nameIn, 'Test')
  nameIn.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(400)
  btn(/^Continue$/)?.click()
  await wait(800)
}
btn(/^Settings/)?.click()
await wait(600)
res.items = [...document.querySelectorAll('[role=menuitem], .menu button, .dropdown button')].map((b) => b.textContent.trim()).slice(0, 30)
res.body = document.body.innerText.slice(0, 300)
return res
