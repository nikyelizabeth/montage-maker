const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const base = 'C:\\Users\\nickh\\Projects\\montage-maker-dev\\planning\\spikes\\tm\\'
const out = {}
for (const d of ['videos', 'images', 'dups']) {
  try { out[d] = await window.api.library.import([base + d], 'reference', null, true, 'keep') } catch (e) { out[d] = 'ERR ' + e.message }
}
await wait(15000)
const n = [...document.querySelectorAll('button')].find((b) => /^All media/.test(b.textContent.trim()))
out.count = n?.textContent
out.body = document.body.innerText.slice(0, 500)
return out
