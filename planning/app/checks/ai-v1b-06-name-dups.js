const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (re) => [...document.querySelectorAll('button')].find((b) => re.test(b.textContent.trim()))
const inp = [...document.querySelectorAll('input')].find((i) => i.placeholder === 'For example Sam')
if (inp) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'Tester')
  inp.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(300)
  btn(/^Continue$/)?.click()
  await wait(1000)
}
const res = { stillAsking: document.body.innerText.includes('What should we call you') }
res.buttons = [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter((t) => /dup|similar|Find|Search|Scan|Close/i.test(t))
res.selects = [...document.querySelectorAll('select')].map((s) => ({ v: s.value, o: [...s.options].map((o) => o.textContent.trim()) })).slice(-3)
res.dialogText = (document.querySelector('[role=dialog]') || document.body).innerText.slice(0, 1500)
return res
