const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(t))
btn('Finish later')?.click(); await wait(500)
const FILE = 'C:/Users/nickh/AppData/Local/Temp/mm-d9f/proj-auto.montage.json'
await window.api.openRecent(FILE); await wait(2500)
btn('Discard and open')?.click(); await wait(1500)
btn('Advanced')?.click(); await wait(1500)
btn('Storyboard')?.click(); await wait(2500)
const tiles = document.querySelectorAll('.sb-tile').length
const sel = document.querySelector('.timeline select')
return { scenes: window.__mmPreview?.project?.arrangement?.scenes?.length, tiles, hasBar: !!document.querySelector('.sb-bar'), nav: !!document.querySelector('.sb-nav'), vis: [...document.querySelectorAll('.timeline select option')].map(o=>o.textContent) }
