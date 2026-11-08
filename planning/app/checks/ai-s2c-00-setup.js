// S2c: fresh data folder: skip the first-run setup, create the Library.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
const later = [...document.querySelectorAll('button, a')].find((b) => /^Finish later$/.test(b.textContent.trim()))
later?.click()
await wait(800)
try { const s = await window.api.library.create(); out.created = !!s } catch (e) { out.created = 'ERR ' + e.message }
return out
