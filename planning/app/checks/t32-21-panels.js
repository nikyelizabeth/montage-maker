const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
document.querySelector('.sbo-sec')?.click(); await wait(600)
out.rows = document.querySelectorAll('.sbo-panel').length
out.empty = document.querySelectorAll('.sbo-panel.empty').length
out.samples = [...document.querySelectorAll('.sbo-panel')].slice(0, 4).map((p) => p.textContent.trim().slice(0, 90))
out.emptySamples = [...document.querySelectorAll('.sbo-panel.empty')].slice(0, 2).map((p) => p.textContent.trim().slice(0, 90))
out.clipTiles = document.querySelectorAll('.sbo-clips .sb-clip').length
return out
