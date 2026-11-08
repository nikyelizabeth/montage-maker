const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const setVal = (el, v) => {
  const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v)
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }))
}
const sel = [...document.querySelectorAll('select')].find((s) => /How much the Library prepares/.test(s.title))
setVal(sel, 'editing')
await wait(40000)
const search = document.querySelector('input[type=search]')
const names = () => [...document.querySelectorAll('[class*=card], [class*=item], [class*=row], li')].map((e) => e.innerText.split('\n')[0]).filter((t) => /clip|photo/i.test(t)).slice(0, 12)
const count = () => (document.body.innerText.match(/All media (\d+) items?/) || document.body.innerText.match(/(\d+) items?/) || [])[0]
const res = { level: sel.value, all: count() }
for (const q of ['dark', 'blurry', 'bright', 'overexposed', 'silent', 'sharp']) {
  setVal(search, q)
  await wait(900)
  res[q] = { n: count(), names: names() }
}
setVal(search, 'blurry')
await wait(500)
return res
