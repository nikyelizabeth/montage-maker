const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const exact = (l) => [...document.querySelectorAll('button')].find((x) => x.textContent.trim().replace(/\s+/g, ' ') === l)
const out = {}
document.querySelector('.sbo-arrow-btn')?.click(); await wait(600)
out.rows = document.querySelectorAll('.sbo-panel').length
out.empty = document.querySelectorAll('.sbo-panel.empty').length
out.panelSamples = [...document.querySelectorAll('.sbo-panel')].slice(0, 5).map((p) => p.textContent.trim().slice(0, 80))
out.emptySamples = [...document.querySelectorAll('.sbo-panel.empty')].slice(0, 2).map((p) => p.textContent.trim().slice(0, 80))
out.clipTiles = document.querySelectorAll('.sbo-clips .sb-clip').length
out.sel = !!document.querySelector('.sbo-scene.on')
exact('Show in Timeline')?.click(); await wait(500)
out.time = window.__mmPreview.getState?.().time ?? null
out.musicRows = document.querySelector('.sbo')?.textContent.match(/music[^·]{0,80}/i)?.[0] ?? null
return out
