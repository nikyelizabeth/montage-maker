// V2: name dialog, then open Storage and cache… and report the analysis section (the new "Search by meaning" switch).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (re) => [...document.querySelectorAll('button')].find((b) => re.test(b.textContent.trim()))
const nameIn = [...document.querySelectorAll('input[type=text]')].find((i) => i.placeholder === 'For example Sam')
if (nameIn) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(nameIn, 'Test')
  nameIn.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(400)
  btn(/^Continue$/)?.click()
  await wait(800)
}
btn(/^Library$/)?.click()
await wait(800)
btn(/^Settings/)?.click()
await wait(600)
btn(/^Storage and cache/)?.click()
await wait(1200)
const box = [...document.querySelectorAll('label')].find((l) => /Search by meaning \(smart/.test(l.textContent))?.querySelector('input')
const dlg = document.querySelector('[role=dialog]')
dlg?.querySelector('input[type=checkbox]')?.scrollIntoView?.()
return { checked: box?.checked, labels: [...document.querySelectorAll('[role=dialog] label')].map((l) => l.textContent.trim().slice(0, 90)) }
