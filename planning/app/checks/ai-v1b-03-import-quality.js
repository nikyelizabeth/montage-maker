const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const base = 'C:\\Users\\nickh\\Projects\\montage-maker-dev\\planning\\spikes\\tm\\'
const out = {}
try { out.q = await window.api.library.import([base + 'quality'], 'reference', null, true, 'keep') } catch (e) { out.q = 'ERR ' + e.message }
await wait(8000)
const n = [...document.querySelectorAll('button')].find((b) => /^All media/.test(b.textContent.trim()))
out.count = n?.textContent
out.sel = [...document.querySelectorAll('select')].map((s) => ({ t: s.title.slice(0, 50), v: s.value, o: [...s.options].map((o) => o.value) }))
return out
