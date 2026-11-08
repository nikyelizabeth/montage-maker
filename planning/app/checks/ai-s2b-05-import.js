// S2b: name dialog, Smart on, import scenes + images + quality (copy), wait for embeddings.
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
btn(/^Storage and cache/)?.click()
await wait(1200)
const box = [...document.querySelectorAll('label')].find((l) => /Search by meaning \(smart/.test(l.textContent))?.querySelector('input')
out.boxFound = !!box
if (box && !box.checked) box.click()
await wait(1500)
out.smart = box?.checked
btn(/^(Close|Done|OK)/)?.click()
await wait(500)
const base = 'C:\\Users\\nickh\\Projects\\montage-maker-dev\\planning\\spikes\\tm\\'
for (const d of ['scenes', 'images', 'quality']) {
  try { out['imp-' + d] = await window.api.library.import([base + d], 'copy', null, true, 'keep') } catch (e) { out['imp-' + d] = 'ERR ' + e.message }
}
for (let i = 0; i < 50; i++) {
  await wait(5000)
  out.status = await window.api.library.indexStatus()
  if (i > 2 && JSON.stringify(out.status).match(/"waiting":0/)) { await wait(4000); out.status = await window.api.library.indexStatus(); break }
}
return out
