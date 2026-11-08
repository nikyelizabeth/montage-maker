// V2: import the meaning-search scenes (copy into the Library), switch the level to Smart, wait for embeddings.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const setVal = (el, v) => {
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, v)
  el.dispatchEvent(new Event('change', { bubbles: true }))
}
const out = {}
const sel = [...document.querySelectorAll('select')].find((s) => /How much the Library prepares/.test(s.title))
out.options = [...sel.options].map((o) => ({ v: o.value, t: o.textContent.trim() }))
const smart = out.options.find((o) => o.v === 'smart')
if (smart) setVal(sel, 'smart')
await wait(500)
out.level = sel.value
const base = 'C:\\Users\\nickh\\Projects\\montage-maker-dev\\planning\\spikes\\tm\\scenes'
try { out.imp = await window.api.library.import([base], 'copy', null, true, 'keep') } catch (e) { out.imp = 'ERR ' + e.message }
for (let i = 0; i < 40; i++) {
  await wait(5000)
  out.status = await window.api.library.indexStatus()
  if (out.status && JSON.stringify(out.status).match(/"waiting":0/)) { await wait(3000); out.status = await window.api.library.indexStatus(); break }
}
return out
