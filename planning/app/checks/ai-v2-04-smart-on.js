// V2: name dialog, then switch Smart analysis on through the Storage dialog checkbox, wait for the embedding phase.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (re) => [...document.querySelectorAll('button')].find((b) => re.test(b.textContent.trim()))
const out = {}
const nameIn = [...document.querySelectorAll('input[type=text]')].find((i) => i.placeholder === 'For example Sam')
if (nameIn) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(nameIn, 'Test')
  nameIn.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(400)
  btn(/^Continue$/)?.click()
  await wait(800)
}
btn(/^Settings/)?.click()
await wait(600)
out.menu = [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter((t) => /torage|cache/i.test(t))
btn(/^Storage and cache/)?.click()
await wait(1200)
const box = [...document.querySelectorAll('label')].find((l) => /Search by meaning \(smart/.test(l.textContent))?.querySelector('input')
out.boxFound = !!box
out.before = box?.checked
box?.click()
await wait(1500)
out.after = box?.checked
for (let i = 0; i < 60; i++) {
  await wait(5000)
  out.status = await window.api.library.indexStatus()
  const r = await window.api.library.similar('sunset').catch((e) => 'ERR ' + e.message)
  out.probe = Array.isArray(r) ? r.length : r
  if (Array.isArray(r) && r.length > 0) break
}
return out
